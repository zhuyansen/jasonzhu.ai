import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { rateLimit } from "@/lib/rate-limit";
import { saveOrder } from "@/lib/checkout-orders";
import { getSupabase } from "@/lib/supabase";
import { normalizeRefCode, validateRefForBuyer } from "@/lib/referrals";
import { parseHeardFrom } from "@/lib/heard-from";
import { STRIPE_CLUB_PAYMENT_LINK, STRIPE_CLUB_USD_AMOUNT } from "@/lib/checkout-config";

export const dynamic = "force-dynamic";

function sanitizeToken(raw: string, maxLen = 40): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, maxLen);
}

/**
 * 国际卡 / Apple Pay（Stripe Payment Link）结账前置接口：
 * 1. 校验邮箱、可选 GitHub 用户名、防重复购买（member_codes 查重）；
 * 2. 在 KV 存一条预下单记录（保存微信号、GitHub、推荐码、heard_from 与语言）；
 * 3. 生成带 `gosailclub--<intentId>--<github>--<ref>__ph_<distinctId>` 的 Stripe Checkout URL，
 *    付款完成后由 ops/stripe/poll_stripe.py 回调 /api/checkout/stripe/fulfill 完成全套自动开通。
 */
export async function POST(request: NextRequest) {
  const rateLimited = rateLimit(request, { limit: 8, prefix: "stripe-prepare" });
  if (rateLimited) return rateLimited;

  try {
    const body = await request.json();
    const {
      email,
      wechat,
      github,
      website,
      ts,
      ref,
      lang,
      posthog_distinct_id,
      heard_from,
      heard_from_note,
      ai_prompt,
      aiPrompt: aiPromptCamel,
    } = body;
    const isEn = lang === "en";

    if (website && String(website).trim() !== "") {
      return NextResponse.json({ error: isEn ? "Failed to start checkout" : "创建订单失败" }, { status: 400 });
    }
    if (typeof ts !== "number" || Date.now() - ts < 1200) {
      return NextResponse.json(
        { error: isEn ? "Please wait a moment and try again" : "创建订单失败，请刷新重试" },
        { status: 400 }
      );
    }

    const emailStr = String(email || "").trim().toLowerCase();
    const wechatStr = String(wechat || "").trim().slice(0, 100);
    const ghUser = String(github || "").trim().replace(/^@/, "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr)) {
      return NextResponse.json(
        { error: isEn ? "Please enter a valid email address" : "请输入有效邮箱" },
        { status: 400 }
      );
    }
    if (ghUser && !/^[a-zA-Z0-9-]{1,39}$/.test(ghUser)) {
      return NextResponse.json(
        { error: isEn ? "Invalid GitHub username format" : "GitHub 用户名格式不正确" },
        { status: 400 }
      );
    }

    // 防重复购买：该邮箱已是激活会员时直接提醒去登录
    try {
      const supabase = getSupabase();
      const { data: existing } = await supabase
        .from("member_codes")
        .select("code")
        .eq("email", emailStr)
        .eq("status", "activated")
        .limit(1)
        .maybeSingle();
      if (existing) {
        return NextResponse.json(
          {
            error: isEn
              ? "This email already has an active GoSail Club membership."
              : "这个邮箱已经是 GoSail Club 会员了，去登录会员中心查看吧",
            alreadyMember: true,
          },
          { status: 409 }
        );
      }
    } catch {
      /* 查重尽力而为，查询异常不阻塞正常付款 */
    }

    const intentId = `sc${Date.now()}${crypto.randomBytes(4).toString("hex")}`;
    const refCode = normalizeRefCode(ref);
    const refEmail = refCode ? await validateRefForBuyer(refCode, emailStr) : null;
    const { heardFrom, heardFromNote, aiPrompt } = parseHeardFrom(
      heard_from,
      heard_from_note,
      ai_prompt ?? aiPromptCamel
    );

    // KV 预存（best-effort：即使 KV 不可用，client_reference_id 也会完整编码 github 与 refCode 兜底）
    await saveOrder({
      tradeOrderId: intentId,
      email: emailStr,
      wechat: wechatStr,
      github: ghUser,
      channel: "stripe",
      amount: STRIPE_CLUB_USD_AMOUNT,
      currency: "USD",
      lang: isEn ? "en" : "zh",
      status: "pending",
      ref: refEmail ? refCode : undefined,
      refEmail: refEmail ?? undefined,
      heardFrom: heardFrom ?? undefined,
      heardFromNote: heardFromNote ?? undefined,
      aiPrompt: aiPrompt ?? undefined,
      createdAt: new Date().toISOString(),
    });

    const ghSeg = ghUser ? sanitizeToken(ghUser, 39) : "nogh";
    const refSeg = refEmail && refCode ? sanitizeToken(refCode, 12) : "noref";
    const langSeg = isEn ? "en" : "zh";
    const baseRef = `gosailclub--${intentId}--${ghSeg}--${refSeg}--${langSeg}`;
    const phId = typeof posthog_distinct_id === "string" ? sanitizeToken(posthog_distinct_id, 64) : "";
    const clientReferenceId = phId ? `${baseRef}__ph_${phId}`.slice(0, 200) : baseRef.slice(0, 200);

    const params = new URLSearchParams({
      prefilled_email: emailStr,
      client_reference_id: clientReferenceId,
    });
    const sep = STRIPE_CLUB_PAYMENT_LINK.includes("?") ? "&" : "?";
    const checkoutUrl = `${STRIPE_CLUB_PAYMENT_LINK}${sep}${params.toString()}`;

    return NextResponse.json({
      success: true,
      intentId,
      amount: STRIPE_CLUB_USD_AMOUNT,
      currency: "USD",
      checkoutUrl,
      refApplied: Boolean(refEmail),
    });
  } catch {
    return NextResponse.json({ error: "Server error, please try again" }, { status: 500 });
  }
}
