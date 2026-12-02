import { NextRequest, NextResponse } from "next/server";
import crypto, { randomUUID } from "crypto";
import { lockOrder, readOrder, saveOrder, unlockOrder, type CheckoutOrder } from "@/lib/checkout-orders";
import { inviteToTeam, GITHUB_ORG } from "@/lib/github-invite";
import { issueProKey } from "@/lib/agentskillshub";
import { sendActivationEmail, sendOpsAlert } from "@/lib/resend";
import { genClubCode, recordActivatedClubCode } from "@/lib/club-codes";
import { getSupabase } from "@/lib/supabase";
import { normalizeRefCode, recordReferral, validateRefForBuyer } from "@/lib/referrals";
import { STRIPE_CLUB_RMB_EQUIVALENT, STRIPE_CLUB_USD_AMOUNT } from "@/lib/checkout-config";
import { POSTHOG_KEY } from "@/lib/track";

export const dynamic = "force-dynamic";

const SHARED_SECRET = process.env.AGENTSKILLSHUB_ISSUE_SECRET || "";

function verifyBearer(authHeader: string | null): boolean {
  if (!SHARED_SECRET || !authHeader || !authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(SHARED_SECRET, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function capturePostHogCheckoutCompleted(params: {
  sessionId: string;
  distinctId: string;
  amountUsd: number;
  heardFrom?: string;
}) {
  if (!POSTHOG_KEY) return;
  try {
    await fetch("https://us.i.posthog.com/capture/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: POSTHOG_KEY,
        event: "checkout_completed",
        distinct_id: params.distinctId,
        properties: {
          channel: "stripe",
          currency: "USD",
          amount: params.amountUsd,
          ...(params.heardFrom ? { heard_from: params.heardFrom } : {}),
          $insert_id: `stripe_club_${params.sessionId}`,
        },
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    /* 统计上报失败不阻塞发货 */
  }
}

/**
 * Stripe GoSail Club 支付成功回调接口（由 ops/stripe/poll_stripe.py 鉴权调用）。
 * 幂等键为 Stripe Checkout Session ID (`cs_...`)：
 * 1. 自动发放 AgentSkillsHub Pro Key（`p_order_id = session_id`，后续续费/退订由 sync_member_key_expiry 同步）；
 * 2. 生成 GSC- 兑换码并写入 KV 与 Supabase `member_codes`（用户登录 /en/dashboard 时自动认领会员身份）；
 * 3. 可选邀请 GitHub 组织、记推荐返佣、发送英文/中文开通邮件。
 */
export async function POST(request: NextRequest) {
  if (!verifyBearer(request.headers.get("authorization"))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: {
    session_id?: string;
    email?: string;
    amount_cents?: number;
    intent_id?: string;
    github?: string;
    ref_code?: string;
    lang?: string;
    posthog_distinct_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const sessionId = String(body.session_id || "").trim();
  const buyerEmail = String(body.email || "").trim().toLowerCase();
  if (!sessionId.startsWith("cs_") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) {
    return NextResponse.json({ ok: false, error: "invalid_session_or_email" }, { status: 400 });
  }

  // 先检查是否已完整开通过（幂等）
  const existingSession = await readOrder(sessionId);
  if (existingSession.ok && existingSession.order?.status === "completed") {
    return NextResponse.json({
      ok: true,
      status: "already_completed",
      code: existingSession.order.code,
    });
  }

  const lockOwner = randomUUID();
  if (!(await lockOrder(sessionId, lockOwner))) {
    return NextResponse.json({ ok: false, error: "busy_retry" }, { status: 503 });
  }

  try {
    const fresh = await readOrder(sessionId);
    if (fresh.ok && fresh.order?.status === "completed") {
      return NextResponse.json({
        ok: true,
        status: "already_completed",
        code: fresh.order.code,
      });
    }

    // 合并预下单 intent（若存在）与 client_reference_id 兜底参数
    const intentId = String(body.intent_id || "").trim();
    const intentRes = intentId ? await readOrder(intentId) : null;
    const intentOrder = intentRes && intentRes.ok ? intentRes.order : null;

    const rawGh = (intentOrder?.github || String(body.github || "").trim()).replace(/^@/, "");
    const validGh = rawGh && rawGh !== "nogh" && /^[a-zA-Z0-9-]{1,39}$/.test(rawGh) ? rawGh : "";
    const wechat = intentOrder?.wechat || "";
    const lang: "zh" | "en" =
      intentOrder?.lang || (body.lang === "zh" ? "zh" : "en");

    let refCode = intentOrder?.ref || "";
    let refEmail = intentOrder?.refEmail || "";
    if (!refEmail && body.ref_code && body.ref_code !== "noref") {
      const normalized = normalizeRefCode(body.ref_code);
      const resolved = normalized ? await validateRefForBuyer(normalized, buyerEmail) : null;
      if (resolved) {
        refCode = normalized;
        refEmail = resolved;
      }
    }

    const amountUsd =
      typeof body.amount_cents === "number" && body.amount_cents > 0
        ? Math.round(body.amount_cents / 100)
        : STRIPE_CLUB_USD_AMOUNT;

    let github = validGh;
    let inviteError: string | undefined;
    if (github) {
      const invite = await inviteToTeam(github);
      if (!invite.ok) {
        inviteError = invite.error;
        github = "";
        console.error("[stripe-fulfill] github invite failed (non-fatal):", sessionId, invite.error);
      }
    }

    const issued = await issueProKey(buyerEmail, "gosailclub-usd-49", sessionId);
    if (!issued.ok) {
      console.error("[stripe-fulfill] issueProKey failed:", sessionId, issued.error);
      if (issued.alreadyIssued) {
        await sendOpsAlert({
          subject: `🚨 Stripe 已收款但重复发码需人工核实 ${sessionId}`,
          lines: [
            "Stripe GoSail Club 订单已收款，但 issue_pro_key 返回 already_issued（上次超时未拿到明文 Key）。",
            `Session：${sessionId}`,
            `邮箱：${buyerEmail} · GitHub：${validGh || "—"}`,
            "请去 agentskillshub member_keys 表按 order_id 作废旧 Key 并补发兑换码。",
          ],
        });
        return NextResponse.json({ ok: true, status: "already_issued_alerted" });
      }
      return NextResponse.json({ ok: false, error: issued.error }, { status: 502 });
    }

    const code = genClubCode();
    const activatedAt = new Date().toISOString();
    const expiresAtIso = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();
    const activation = {
      github: github || null,
      email: buyerEmail,
      wechat,
      hub_key: issued.key,
      activated_at: activatedAt,
      expires_at: expiresAtIso,
    };

    await recordActivatedClubCode(code, activation);
    try {
      const supabase = getSupabase();
      await supabase.from("member_codes").insert({
        code,
        github_username: github || null,
        email: buyerEmail,
        wechat: wechat || null,
        hub_key: issued.key,
        activated_at: activatedAt,
        expires_at: expiresAtIso,
        status: "activated",
      });
    } catch (e) {
      console.error("[stripe-fulfill] member_codes insert failed (non-fatal):", sessionId, e);
    }

    if (refCode && refEmail) {
      try {
        await recordReferral({
          orderId: sessionId,
          refCode,
          referrerEmail: refEmail,
          buyerEmail,
          amount: STRIPE_CLUB_RMB_EQUIVALENT,
        });
      } catch (e) {
        console.error("[stripe-fulfill] referral record failed (non-fatal):", sessionId, e);
      }
    }

    const emailResult = await sendActivationEmail({
      to: buyerEmail,
      code,
      github: github || null,
      hubKey: issued.key,
      org: GITHUB_ORG,
      expiresAt: expiresAtIso.slice(0, 10),
      lang,
    });
    if (!emailResult.ok) {
      console.error("[stripe-fulfill] activation email failed (non-fatal):", sessionId, emailResult.error);
    }

    const completed: CheckoutOrder = {
      tradeOrderId: sessionId,
      email: buyerEmail,
      wechat,
      github,
      channel: "stripe",
      amount: amountUsd,
      currency: "USD",
      lang,
      status: "completed",
      hubKey: issued.key,
      code,
      ref: refCode || undefined,
      refEmail: refEmail || undefined,
      heardFrom: intentOrder?.heardFrom,
      heardFromNote: intentOrder?.heardFromNote,
      aiPrompt: intentOrder?.aiPrompt,
      createdAt: intentOrder?.createdAt || activatedAt,
      paidAt: activatedAt,
      error: inviteError,
      emailError: emailResult.ok ? undefined : emailResult.error,
      resendId: emailResult.resendId,
    };

    await saveOrder(completed);
    if (intentOrder) {
      await saveOrder({ ...intentOrder, status: "completed", hubKey: issued.key, code, paidAt: activatedAt });
    }

    const phDistinct = String(body.posthog_distinct_id || "").trim() || `stripe_${sessionId.slice(-16)}`;
    await capturePostHogCheckoutCompleted({
      sessionId,
      distinctId: phDistinct,
      amountUsd,
      heardFrom: intentOrder?.heardFrom,
    });

    return NextResponse.json({
      ok: true,
      status: emailResult.ok ? "issued_and_emailed" : "issued_manual_email_needed",
      code,
    });
  } catch (err) {
    console.error("[stripe-fulfill] unexpected error:", sessionId, err);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  } finally {
    await unlockOrder(sessionId, lockOwner);
  }
}
