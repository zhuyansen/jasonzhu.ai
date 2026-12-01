/**
 * 支付宝渠道开关。2026-10-11 关闭：支付宝把商户「彦森小店」的收款额度调成 0（要补全商家资料），
 * 所有支付宝付款都在最后一步失败（"该商家收款额度已暂调整为0"）。
 * 支付宝 / 虎皮椒那边审核通过、用别的支付宝账号实际付成功一笔之后，改回 true 即可（结账弹窗和下单接口都读这里）。
 */
export const ALIPAY_ENABLED = false;

/**
 * GoSail Club 启航版国际卡 / Apple Pay（Stripe Payment Link，$49/yr ≈ ¥355/年）。
 * 默认复用现有 Stripe 账号的 $49/yr 订阅链接，通过 client_reference_id 的 gosailclub-- 前缀
 * 在 ops/stripe/poll_stripe.py 中识别并回调 /api/checkout/stripe/fulfill 自动发 Pro Key + 写 member_codes。
 */
export const STRIPE_CLUB_USD_AMOUNT = 49;
export const STRIPE_CLUB_RMB_EQUIVALENT = 365;
export const STRIPE_CLUB_PAYMENT_LINK =
  process.env.NEXT_PUBLIC_STRIPE_CLUB_PAYMENT_LINK || "https://buy.stripe.com/14AcN4dCTdsFcMj5Pu2VG09";
