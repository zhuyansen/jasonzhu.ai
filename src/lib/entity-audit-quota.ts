/**
 * Quota & KV storage helper for the GEO Entity Audit tool:
 * - Unauthenticated visitor (未登录): 1 free DeepSeek-powered audit
 * - Visitor who left an email (留过邮箱，2026-12-05 起): 3 free audits, no sign-up.
 *   身份来自急诊室同一套解锁令牌（clinic-gate.ts，x-clinic-unlock 头），在急诊室或这里留过一次邮箱，两边都认。
 *   起因：12-05 唯一一个真实用户第二次查就被要求登录，然后走了。
 * - Authenticated user (已登录 Supabase Auth): 3 free DeepSeek-powered audits
 * - Paid Pro ($1 USD Stripe session): verified + cached in Vercel KV for 30 days
 */

import { createHash } from "crypto";
import type { NextRequest } from "next/server";
import { UNLOCK_HEADER, gateSecret, normalizeEmailForLimit, verifyUnlockToken } from "@/lib/clinic-gate";
import { createClient } from "@/lib/supabase-server";

export const ANON_FREE_LIMIT = 1;
export const EMAIL_FREE_LIMIT = 3;
export const AUTH_FREE_LIMIT = 3;

/** 留过邮箱的访客的额度键：邮箱归一（+标签、Gmail 的点算同一个）后取哈希，KV 里不放明文邮箱 */
export function emailQuotaKey(email: string): string {
  const h = createHash("sha256").update(`jasonzhu-entity-audit:${normalizeEmailForLimit(email)}`).digest("hex").slice(0, 20);
  return `entity_audit:quota:email:${h}`;
}

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";

// Local in-memory fallback when Vercel KV is not configured (e.g., local dev)
const memCounters = new Map<string, number>();
const memCache = new Map<string, string>();

async function kvPipeline(commands: (string | number)[][]): Promise<unknown[] | null> {
  if (!KV_URL || !KV_TOKEN) return null;
  try {
    const res = await fetch(`${KV_URL}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${KV_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    if (!Array.isArray(out)) return null;
    return out.map((x) => (x?.error ? null : x?.result ?? null));
  } catch {
    return null;
  }
}

export async function kvGetJson<T>(key: string): Promise<T | null> {
  if (KV_URL && KV_TOKEN) {
    const out = await kvPipeline([["GET", key]]);
    const raw = out?.[0];
    if (typeof raw === "string" && raw) {
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
  const mem = memCache.get(key);
  if (!mem) return null;
  try {
    return JSON.parse(mem) as T;
  } catch {
    return null;
  }
}

export async function kvSetJson(key: string, value: unknown, ttlSec = 60 * 60 * 24 * 30): Promise<void> {
  const serialized = JSON.stringify(value);
  if (KV_URL && KV_TOKEN) {
    await kvPipeline([["SET", key, serialized, "EX", ttlSec]]);
    return;
  }
  memCache.set(key, serialized);
}

export function getClientIpHash(request: NextRequest): string {
  const ip =
    (request.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  return createHash("sha256").update(`jasonzhu-entity-audit:${ip}`).digest("hex").slice(0, 20);
}

export interface QuotaIdentity {
  isLoggedIn: boolean;
  /** 额度从哪来：login = 已登录；email = 留过邮箱（带有效解锁令牌）；anon = 按 IP 算的游客 */
  via: "login" | "email" | "anon";
  userId: string | null;
  email: string | null;
  quotaKey: string;
  limit: number;
}

export async function resolveQuotaIdentity(request: NextRequest): Promise<QuotaIdentity> {
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.id) {
        return {
          isLoggedIn: true,
          via: "login",
          userId: user.id,
          email: user.email || null,
          quotaKey: `entity_audit:quota:user:${user.id}`,
          limit: AUTH_FREE_LIMIT,
        };
      }
    }
  } catch {
    // Fall back gracefully to anonymous quota if Supabase cookies/env unavailable
  }

  const tokenEmail = await verifyUnlockToken(request.headers.get(UNLOCK_HEADER), gateSecret());
  if (tokenEmail) {
    return {
      isLoggedIn: false,
      via: "email",
      userId: null,
      email: tokenEmail,
      quotaKey: emailQuotaKey(tokenEmail),
      limit: EMAIL_FREE_LIMIT,
    };
  }

  const ipHash = getClientIpHash(request);
  return {
    isLoggedIn: false,
    via: "anon",
    userId: null,
    email: null,
    quotaKey: `entity_audit:quota:anon:${ipHash}`,
    limit: ANON_FREE_LIMIT,
  };
}

export interface QuotaStatus {
  isLoggedIn: boolean;
  via: QuotaIdentity["via"];
  email: string | null;
  used: number;
  limit: number;
  remaining: number;
}

export async function getQuotaStatus(identity: QuotaIdentity): Promise<QuotaStatus> {
  let used = 0;
  if (KV_URL && KV_TOKEN) {
    const out = await kvPipeline([["GET", identity.quotaKey]]);
    used = Number(out?.[0] || 0) || 0;
  } else {
    used = memCounters.get(identity.quotaKey) || 0;
  }
  return {
    isLoggedIn: identity.isLoggedIn,
    via: identity.via,
    email: identity.email,
    used,
    limit: identity.limit,
    remaining: Math.max(0, identity.limit - used),
  };
}

export async function consumeQuota(identity: QuotaIdentity): Promise<{ allowed: boolean; status: QuotaStatus }> {
  const current = await getQuotaStatus(identity);
  if (current.used >= identity.limit) {
    return { allowed: false, status: current };
  }

  let newUsed = current.used + 1;
  if (KV_URL && KV_TOKEN) {
    const out = await kvPipeline([
      ["INCR", identity.quotaKey],
      ["EXPIRE", identity.quotaKey, 60 * 60 * 24 * 30],
    ]);
    if (typeof out?.[0] === "number") {
      newUsed = out[0];
    }
  } else {
    memCounters.set(identity.quotaKey, newUsed);
  }

  return {
    allowed: newUsed <= identity.limit,
    status: {
      isLoggedIn: identity.isLoggedIn,
      via: identity.via,
      email: identity.email,
      used: newUsed,
      limit: identity.limit,
      remaining: Math.max(0, identity.limit - newUsed),
    },
  };
}
