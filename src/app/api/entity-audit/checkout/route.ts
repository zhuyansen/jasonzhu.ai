import { NextRequest, NextResponse } from "next/server";
import { SITE_URL } from "@/lib/profiles";
import { normalizeAndValidateDomain } from "@/lib/ai-readiness-scanner";
import { resolveQuotaIdentity } from "@/lib/entity-audit-quota";
import { recordEntityAuditEvent } from "@/lib/entity-audit-analytics";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const PRO_PRICE_CENTS = 100; // $1.00 USD

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, { limit: 10, windowMs: 60_000, prefix: "entity-pro-checkout" });
  if (limited) return limited;

  try {
    const body = await request.json();
    const lang = body?.lang === "en" ? "en" : "zh";
    const entityName = String(body?.entityName || "").trim().slice(0, 80);
    const companyName = String(body?.companyName || "").trim().slice(0, 80);
    const altName = String(body?.altName || "").trim().slice(0, 80);
    const rawDomain = String(body?.domain || "").trim().slice(0, 120);
    const returnPath = String(body?.returnPath || `/${lang}/geo/top50-ai-ceos`);
    const source = returnPath.includes("top50-ai-ceos") ? "top50-ai-ceos" : "entity-checker";

    if (!entityName || entityName.length < 2) {
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Please enter a founder or CEO name before unlocking the $1 Pro Audit."
              : "请先填写要检测的创始人 / CEO 姓名，再解锁 $1 高级版。",
        },
        { status: 400 }
      );
    }

    let domain = "";
    if (rawDomain) {
      domain = normalizeAndValidateDomain(rawDomain);
    }

    const stripeSecret = (process.env.STRIPE_SECRET_KEY || "").trim();
    const fallbackLink = (process.env.NEXT_PUBLIC_STRIPE_ENTITY_PRO_LINK || "").trim();

    if (!stripeSecret) {
      if (fallbackLink) {
        return NextResponse.json({ success: true, checkoutUrl: fallbackLink, mode: "payment_link" });
      }
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Stripe $1 checkout is being activated (STRIPE_SECRET_KEY pending on server). Try the free DeepSeek audit or install our open-source SKILL.md."
              : "$1 高级版 Stripe 结账正在激活中（服务端待配置 STRIPE_SECRET_KEY）。您可先使用免费 DeepSeek 版或开源 SKILL.md。",
        },
        { status: 503 }
      );
    }

    const safeReturnPath = returnPath.startsWith("/") ? returnPath : `/${lang}/geo/top50-ai-ceos`;
    const baseReturnUrl = `${SITE_URL}${safeReturnPath}`;
    const q = new URLSearchParams();
    q.set("name", entityName);
    if (companyName) q.set("company", companyName);
    if (domain) q.set("domain", domain);
    if (altName) q.set("alt", altName);

    const successUrl = `${baseReturnUrl}?${q.toString()}&pro_session={CHECKOUT_SESSION_ID}#entity-checker`;
    const cancelUrl = `${baseReturnUrl}?${q.toString()}#entity-checker`;

    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("success_url", successUrl);
    form.set("cancel_url", cancelUrl);
    form.set("line_items[0][price_data][currency]", "usd");
    form.set("line_items[0][price_data][unit_amount]", String(PRO_PRICE_CENTS));
    form.set(
      "line_items[0][price_data][product_data][name]",
      lang === "en"
        ? `Pro GEO Entity Audit — ${entityName}`
        : `GEO 实体高级深度体检 — ${entityName}`
    );
    form.set(
      "line_items[0][price_data][product_data][description]",
      lang === "en"
        ? "Live Google SERP Top-10 & Knowledge Panel + ChatGPT Live Web Search vs Parametric-Only Memory Delta + Google KG API"
        : "含实时 Google SERP 前10与知识面板 + ChatGPT 联网召回 vs 无联网参数记忆实测 + Google 知识图谱 API"
    );
    form.set("line_items[0][quantity]", "1");
    form.set("metadata[product]", "geo_entity_audit_pro_1usd");
    form.set("metadata[entityName]", entityName);
    form.set("metadata[companyName]", companyName);
    form.set("metadata[domain]", domain);
    form.set("metadata[altName]", altName);
    form.set("metadata[lang]", lang);
    form.set("metadata[source]", source);

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(10000),
    });

    const session = await res.json();
    if (!res.ok || !session?.url) {
      console.error("[entity-audit/checkout] Stripe error:", session?.error?.message || res.status);
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Failed to create Stripe $1 checkout session. Please try again."
              : "创建 Stripe $1 结账会话失败，请稍后重试。",
        },
        { status: 502 }
      );
    }

    const identity = await resolveQuotaIdentity(request);
    await recordEntityAuditEvent({
      eventType: "pro_checkout",
      tier: "pro_paid",
      entityName,
      companyName,
      domain,
      altName,
      stripeSessionId: String(session.id || ""),
      amountCents: 0,
      userId: identity.userId,
      userEmail: identity.email,
      isLoggedIn: identity.isLoggedIn,
      lang,
      source,
      request,
    });

    return NextResponse.json({
      success: true,
      sessionId: session.id,
      checkoutUrl: session.url,
      amountUsd: 1,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Checkout failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
