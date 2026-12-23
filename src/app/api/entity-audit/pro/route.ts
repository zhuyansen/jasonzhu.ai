import { NextRequest, NextResponse } from "next/server";
import {
  runLiveEntityAudit,
  runProEntityAudit,
  type CombinedProReport,
} from "@/lib/geo-entity-auditor";
import { kvGetJson, kvSetJson, resolveQuotaIdentity } from "@/lib/entity-audit-quota";
import { recordEntityAuditEvent } from "@/lib/entity-audit-analytics";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, { limit: 10, windowMs: 60_000, prefix: "entity-pro-run" });
  if (limited) return limited;

  try {
    const body = await request.json();
    const lang = body?.lang === "en" ? "en" : "zh";
    const sessionId = String(body?.sessionId || "").trim();

    if (!sessionId || !sessionId.startsWith("cs_")) {
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Invalid Stripe payment session ID."
              : "无效的 Stripe 支付会话凭证（session_id）。",
        },
        { status: 400 }
      );
    }

    // 1. Check KV cache first so revisiting/reloading never re-bills paid SERP/OpenAI APIs
    const cacheKey = `entity_pro_report:${sessionId}`;
    const cached = await kvGetJson<CombinedProReport>(cacheKey);
    if (cached) {
      return NextResponse.json({ success: true, cached: true, report: cached });
    }

    // 2. Verify Stripe Checkout Session directly with Stripe API
    const stripeSecret = (process.env.STRIPE_SECRET_KEY || "").trim();
    if (!stripeSecret) {
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Stripe verification unavailable on server."
              : "服务端未配置 STRIPE_SECRET_KEY，暂无法验单。",
        },
        { status: 503 }
      );
    }

    const stripeRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        headers: { Authorization: `Bearer ${stripeSecret}` },
        signal: AbortSignal.timeout(8000),
      }
    );
    const session = await stripeRes.json();

    if (
      !stripeRes.ok ||
      session?.payment_status !== "paid" ||
      Number(session?.amount_total || 0) < 100
    ) {
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Payment not confirmed yet. If you just paid, refresh in a few seconds."
              : "未检测到该订单的已支付状态，如刚完成付款请稍等几秒重试。",
        },
        { status: 402 }
      );
    }

    const meta = session.metadata || {};
    const entityName = String(meta.entityName || body?.entityName || "").trim();
    const companyName = String(meta.companyName || body?.companyName || "").trim();
    const domain = String(meta.domain || body?.domain || "").trim();
    const altName = String(meta.altName || body?.altName || "").trim();
    const source = String(meta.source || body?.source || "entity-checker").trim().slice(0, 60);

    if (!entityName) {
      return NextResponse.json(
        { error: lang === "en" ? "Missing entity name in paid order." : "订单缺少实体名称参数。" },
        { status: 400 }
      );
    }

    // 3. Run Base (Zero-JS + Wikidata + AI Bots + DeepSeek) + Pro (DataForSEO SERP + OpenAI models web vs no-web + Google KG) in parallel
    const [base, pro] = await Promise.all([
      runLiveEntityAudit({ entityName, companyName, domain, altName }),
      runProEntityAudit({ entityName, companyName, domain, altName }),
    ]);

    const combined: CombinedProReport = { sessionId, base, pro };
    await kvSetJson(cacheKey, combined, 60 * 60 * 24 * 30);

    const identity = await resolveQuotaIdentity(request);
    const customerEmail =
      String(session?.customer_details?.email || session?.customer_email || "").trim() ||
      identity.email;

    await recordEntityAuditEvent({
      eventType: "pro_audit",
      tier: "pro_paid",
      entityName,
      companyName,
      domain,
      altName,
      report: base,
      proExtras: pro,
      stripeSessionId: sessionId,
      amountCents: Number(session?.amount_total || 100),
      userId: identity.userId,
      userEmail: customerEmail || null,
      isLoggedIn: identity.isLoggedIn,
      lang,
      source,
      request,
    });

    return NextResponse.json({ success: true, cached: false, report: combined });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Pro audit failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
