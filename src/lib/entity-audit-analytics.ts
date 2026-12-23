/**
 * Analytics & usage persistence for the GEO Entity Health Checker:
 * Dual-writes every free_audit, quota_hit, pro_checkout, and pro_audit event to:
 *   1) Supabase `entity_audit_logs` (structured SQL analysis, funnel conversion, top queried entities & gaps)
 *   2) Vercel KV / Upstash (`entity_audit_logs_list` rolling 2,000 log + `entity_audit:funnel_stats` hash)
 *
 * Best-effort: logging failures never block or fail a user's live audit or paid Pro report.
 */

import type { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { kvCommand } from "@/lib/lead-backup";
import { getClientIpHash } from "@/lib/entity-audit-quota";
import type { EntityAuditReport, ProEntityAuditExtras } from "@/lib/geo-entity-auditor";

/** email_unlock（2026-12-05 起）：游客额度用完后留邮箱换 3 次。Supabase 要先跑 supabase/entity-audit-email-unlock.sql 放开约束，
 *  没跑时这一种写不进 entity_audit_logs（只记日志），KV 的滚动日志照样有 */
export type EntityAuditEventType = "free_audit" | "quota_hit" | "pro_checkout" | "pro_audit" | "email_unlock";
export type EntityAuditTier = "anon_free" | "auth_free" | "pro_paid";

export interface EntityAuditLogInput {
  eventType: EntityAuditEventType;
  tier: EntityAuditTier;
  entityName: string;
  companyName?: string;
  altName?: string;
  role?: string;
  domain?: string;
  report?: EntityAuditReport | null;
  proExtras?: ProEntityAuditExtras | null;
  stripeSessionId?: string | null;
  amountCents?: number;
  quotaCode?: string | null;
  userId?: string | null;
  userEmail?: string | null;
  isLoggedIn?: boolean;
  lang?: "zh" | "en";
  source?: string;
  request: NextRequest;
}

export interface CompactEntityAuditLogRow {
  event_type: EntityAuditEventType;
  tier: EntityAuditTier;
  entity_name: string;
  company_name: string;
  alt_name: string;
  role: string;
  domain: string;
  total_score: number | null;
  grade: string | null;
  collision_risk: string | null;
  google_kg_found: boolean | null;
  google_kg_mid: string;
  wikidata_qid: string;
  has_person_schema: boolean | null;
  ai_bots_blocked: boolean | null;
  deepseek_ceo_ok: boolean | null;
  deepseek_co_ok: boolean | null;
  pro_serp_top10_hits: number | null;
  pro_chatgpt_web_ok: boolean | null;
  pro_chatgpt_param_ok: boolean | null;
  gaps: string[];
  stripe_session_id: string | null;
  amount_cents: number;
  quota_code: string | null;
  user_id: string | null;
  user_email: string | null;
  is_logged_in: boolean;
  lang: string;
  source: string;
  ip_hash: string;
  country: string;
  referrer: string;
  user_agent: string;
  created_at: string;
}

function extractRequestMeta(request: NextRequest) {
  const ipHash = getClientIpHash(request);
  const country = (
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    ""
  )
    .trim()
    .slice(0, 12);
  const referrer = (request.headers.get("referer") || "").trim().slice(0, 300);
  const userAgent = (request.headers.get("user-agent") || "").trim().slice(0, 250);
  return { ipHash, country, referrer, userAgent };
}

function deriveGaps(report: EntityAuditReport | null | undefined): string[] {
  if (!report) return [];
  const gaps: string[] = [];
  if (!report.knowledgeGraph.googleKgFound) gaps.push("No Google KG MID");
  if (!report.knowledgeGraph.wikidataQid) gaps.push("No Wikidata Q-ID");
  if (!report.knowledgeGraph.enwikiUrl) gaps.push("No EN Wikipedia");
  if (report.siteSignals.auditedDomain) {
    if (!report.siteSignals.hasPersonSchema) gaps.push("No CEO Person JSON-LD");
    if (!report.siteSignals.entityInSsrHtml) gaps.push("Entity absent in SSR HTML");
    if (report.siteSignals.botProbes.some((b) => b.blocked)) gaps.push("Refused AI-Bot Test Request");
    if (!report.siteSignals.llmsTxt) gaps.push("No /llms.txt");
  }
  if (report.deepseekRecall.enabled && !report.deepseekRecall.ceoToCompanyOk) {
    gaps.push("DeepSeek Missed Entity");
  }
  if (report.collisionRisk === "high") {
    gaps.push("High Name Collision");
  }
  return gaps;
}

export async function recordEntityAuditEvent(
  input: EntityAuditLogInput
): Promise<{ savedToSupabase: boolean; savedToKv: boolean }> {
  const meta = extractRequestMeta(input.request);
  const report = input.report ?? null;
  const pro = input.proExtras ?? null;
  const nowIso = new Date().toISOString();

  const aiBotsBlocked = report
    ? report.siteSignals.botProbes.some((b) => b.blocked)
    : null;

  const dimensionScores = report
    ? Object.fromEntries(
        report.dimensions.map((d) => [d.key, { score: d.score, max: d.max }])
      )
    : {};

  const gaps = deriveGaps(report);
  const cleanDomain = (
    report?.siteSignals.auditedDomain ||
    input.domain ||
    ""
  )
    .trim()
    .slice(0, 120);

  const compactRow: CompactEntityAuditLogRow = {
    event_type: input.eventType,
    tier: input.tier,
    entity_name: input.entityName.trim().slice(0, 100),
    company_name: (input.companyName || "").trim().slice(0, 100),
    alt_name: (input.altName || "").trim().slice(0, 100),
    role: (input.role || "").trim().slice(0, 100),
    domain: cleanDomain,
    total_score: report ? report.totalScore : null,
    grade: report ? report.grade : null,
    collision_risk: report ? report.collisionRisk : null,
    google_kg_found: report ? report.knowledgeGraph.googleKgFound : null,
    google_kg_mid: report?.knowledgeGraph.googleKgMid || "",
    wikidata_qid: report?.knowledgeGraph.wikidataQid || "",
    has_person_schema: report ? report.siteSignals.hasPersonSchema : null,
    ai_bots_blocked: aiBotsBlocked,
    deepseek_ceo_ok: report?.deepseekRecall.enabled ? report.deepseekRecall.ceoToCompanyOk : null,
    deepseek_co_ok: report?.deepseekRecall.enabled ? report.deepseekRecall.companyToCeoOk : null,
    pro_serp_top10_hits: pro?.serp.enabled ? pro.serp.page1OwnershipCount : null,
    pro_chatgpt_web_ok: pro?.chatgpt.enabled ? pro.chatgpt.webSearchMatched : null,
    pro_chatgpt_param_ok: pro?.chatgpt.enabled ? pro.chatgpt.parametricMatched : null,
    gaps,
    stripe_session_id: input.stripeSessionId || null,
    amount_cents: input.amountCents ?? 0,
    quota_code: input.quotaCode || null,
    user_id: input.userId || null,
    user_email: input.userEmail || null,
    is_logged_in: Boolean(input.isLoggedIn),
    lang: input.lang === "en" ? "en" : "zh",
    source: (input.source || "entity-checker").trim().slice(0, 60),
    ip_hash: meta.ipHash,
    country: meta.country,
    referrer: meta.referrer,
    user_agent: meta.userAgent,
    created_at: nowIso,
  };

  // 1. Write compact log + funnel stats to Vercel KV (fast & resilient)
  let savedToKv = false;
  try {
    const pushed = await kvCommand([
      "LPUSH",
      "entity_audit_logs_list",
      JSON.stringify(compactRow),
    ]);
    if (pushed) {
      savedToKv = true;
      await Promise.all([
        kvCommand(["LTRIM", "entity_audit_logs_list", "0", "1999"]),
        kvCommand(["HINCRBY", "entity_audit:funnel_stats", input.eventType, "1"]),
        kvCommand(["HINCRBY", "entity_audit:funnel_stats", `tier:${input.tier}`, "1"]),
        ...(input.amountCents
          ? [kvCommand(["HINCRBY", "entity_audit:funnel_stats", "revenue_cents", String(input.amountCents)])]
          : []),
      ]);
    }
  } catch (e) {
    console.warn("[entity-audit-analytics] KV write warning:", e instanceof Error ? e.message : String(e));
  }

  // 2. Write full structured record to Supabase `entity_audit_logs`
  let savedToSupabase = false;
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("entity_audit_logs").insert({
      ...compactRow,
      dimension_scores: dimensionScores,
      report_json: report
        ? {
            base: {
              totalScore: report.totalScore,
              grade: report.grade,
              collisionRisk: report.collisionRisk,
              knowledgeGraph: report.knowledgeGraph,
              deepseekRecall: report.deepseekRecall,
              siteSignals: {
                auditedDomain: report.siteSignals.auditedDomain,
                homeStatus: report.siteSignals.homeStatus,
                hasOrgSchema: report.siteSignals.hasOrgSchema,
                hasPersonSchema: report.siteSignals.hasPersonSchema,
                entityInSsrHtml: report.siteSignals.entityInSsrHtml,
                llmsTxt: report.siteSignals.llmsTxt,
                botProbes: report.siteSignals.botProbes,
              },
            },
            ...(pro
              ? {
                  pro: {
                    serp: {
                      enabled: pro.serp.enabled,
                      hasKnowledgePanel: pro.serp.hasKnowledgePanel,
                      page1OwnershipCount: pro.serp.page1OwnershipCount,
                      page1TotalCount: pro.serp.page1TotalCount,
                    },
                    chatgpt: {
                      enabled: pro.chatgpt.enabled,
                      parametricMatched: pro.chatgpt.parametricMatched,
                      webSearchMatched: pro.chatgpt.webSearchMatched,
                      webCitationsCount: pro.chatgpt.webCitations.length,
                    },
                  },
                }
              : {}),
          }
        : {},
    });
    if (error) {
      console.warn("[entity-audit-analytics] Supabase insert warning:", error.message);
    } else {
      savedToSupabase = true;
    }
  } catch (e) {
    console.warn("[entity-audit-analytics] Supabase unavailable:", e instanceof Error ? e.message : String(e));
  }

  return { savedToSupabase, savedToKv };
}
