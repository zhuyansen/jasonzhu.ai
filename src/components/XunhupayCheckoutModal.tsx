"use client";

import { useEffect, useRef, useState } from "react";
import { promoteGuestProfile, track } from "@/lib/track";
import { ALIPAY_ENABLED, STRIPE_CLUB_USD_AMOUNT } from "@/lib/checkout-config";
import { heardFromBody, heardFromTrackParam } from "@/lib/heard-from";
import HeardFromField from "@/components/HeardFromField";

interface Props {
  lang: "zh" | "en";
  onClose: () => void;
  initialEmail?: string;
  initialGithub?: string;
  isLoggedIn?: boolean;
  initialRef?: string;
}

type Step = "form" | "qr" | "expired" | "done" | "error";
type CheckoutChannel = "wechat" | "alipay" | "stripe";

export default function XunhupayCheckoutModal({ lang, onClose, initialEmail = "", initialGithub = "", isLoggedIn = false, initialRef = "" }: Props) {
  const isZh = lang === "zh";
  const [step, setStep] = useState<Step>("form");
  const [channel, setChannel] = useState<CheckoutChannel>(isZh ? "wechat" : "stripe");
  const [email, setEmail] = useState(initialEmail);
  const [wechat, setWechat] = useState("");
  const [github, setGithub] = useState(initialGithub);
  // 弹窗只在用户点击后于客户端挂载，这里读 cookie 不会有 SSR 水合问题
  const [ref, setRef] = useState(() => {
    if (initialRef) return initialRef;
    if (typeof document === "undefined") return "";
    const m = document.cookie.match(/(?:^|;\s*)gsc_ref=([A-Z0-9]+)/);
    return m ? m[1] : "";
  });
  // 「从哪知道这里」（选填，2026-11-26）：记在 KV 订单上，看付费的人有多少是 AI 助手带来的
  const [heardFrom, setHeardFrom] = useState("");
  const [heardFromNote, setHeardFromNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [alreadyMember, setAlreadyMember] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [payUrl, setPayUrl] = useState("");
  const [tradeOrderId, setTradeOrderId] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [processingPaid, setProcessingPaid] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusHint, setStatusHint] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [result, setResult] = useState<{ github: string; hubKey: string } | null>(null);
  const mountedAt = useRef<number>(0);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const expireTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visibilityHandler = useRef<(() => void) | null>(null);
  const checkStatusRef = useRef<(() => Promise<boolean>) | null>(null);

  function clearTimers() {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
    if (expireTimer.current) {
      clearTimeout(expireTimer.current);
      expireTimer.current = null;
    }
    if (visibilityHandler.current) {
      document.removeEventListener("visibilitychange", visibilityHandler.current);
      visibilityHandler.current = null;
    }
    checkStatusRef.current = null;
  }

  useEffect(() => {
    mountedAt.current = Date.now();
    return clearTimers;
  }, []);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setAlreadyMember(false);
    setProcessingPaid(false);
    setStatusHint("");

    if (channel === "stripe") {
      try {
        const phDistinctId = typeof window !== "undefined" ? window.posthog?.get_distinct_id?.() || "" : "";
        const res = await fetch("/api/checkout/stripe/prepare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            wechat,
            github,
            ref,
            lang,
            posthog_distinct_id: phDistinctId,
            ts: mountedAt.current,
            ...heardFromBody(heardFrom, heardFromNote),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.checkoutUrl) {
          setErrorMsg(data.error || (isZh ? "创建订单失败" : "Failed to start Stripe checkout"));
          setAlreadyMember(Boolean(data.alreadyMember));
          setSubmitting(false);
          return;
        }
        track("checkout_order_created", {
          channel: "stripe",
          currency: "USD",
          amount: data.amount || STRIPE_CLUB_USD_AMOUNT,
          ...heardFromTrackParam(heardFrom),
        });
        promoteGuestProfile({ checkout_started: true, checkout_channel: "stripe" });
        window.location.href = data.checkoutUrl;
      } catch {
        setErrorMsg(isZh ? "网络错误，请稍后重试" : "Network error, please try again");
        setSubmitting(false);
      }
      return;
    }

    try {
      const res = await fetch("/api/checkout/xunhupay/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, wechat, github, channel, ref, ts: mountedAt.current, ...heardFromBody(heardFrom, heardFromNote) }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || (isZh ? "创建订单失败" : "Failed to create order"));
        setAlreadyMember(Boolean(data.alreadyMember));
        setSubmitting(false);
        return;
      }
      track("checkout_order_created", { channel, currency: "CNY", amount: data.amount, ...heardFromTrackParam(heardFrom) });
      promoteGuestProfile({ checkout_started: true, checkout_channel: channel });
      setQrUrl(data.qrUrl);
      setPayUrl(data.payUrl);
      setTradeOrderId(data.tradeOrderId);
      setAmount(data.amount);
      setStep("qr");
      setSubmitting(false);

      // 支付宝手机端体验更好：直接跳转，不用扫码
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (channel === "alipay" && isMobile && data.payUrl) {
        window.location.href = data.payUrl;
      }

      clearTimers();
      const checkStatus = async (): Promise<boolean> => {
        try {
          const r = await fetch(`/api/checkout/xunhupay/status?order=${encodeURIComponent(data.tradeOrderId)}`, { cache: "no-store" });
          if (!r.ok) return false;
          const s = await r.json();
          if (s.status === "processing") {
            setProcessingPaid(true);
            setStatusHint("");
            if (expireTimer.current) {
              clearTimeout(expireTimer.current);
              expireTimer.current = null;
            }
            return true;
          } else if (s.status === "completed") {
            clearTimers();
            promoteGuestProfile({ member_role: "member", paid_member: true });
            window.posthog?.capture?.("checkout_completed", { channel, currency: "CNY", amount: data.amount, ...heardFromTrackParam(heardFrom) });
            setResult({ github: s.github, hubKey: s.hubKey });
            setStep("done");
            return true;
          }
          return false;
        } catch {
          // 手机切到微信再切回浏览器时偶发断网，静默等下次轮询，避免抛未捕获异常
          return false;
        }
      };
      checkStatusRef.current = checkStatus;
      pollTimer.current = setInterval(checkStatus, 3000);
      visibilityHandler.current = () => {
        if (document.visibilityState === "visible") void checkStatus();
      };
      document.addEventListener("visibilitychange", visibilityHandler.current);
      // 二维码 5 分钟有效期，到点就提示重新生成，别让用户对着失效码干扫
      expireTimer.current = setTimeout(() => {
        clearTimers();
        setStep("expired");
      }, 5 * 60 * 1000);
    } catch {
      setErrorMsg(isZh ? "网络错误，请稍后重试" : "Network error");
      setSubmitting(false);
    }
  }

  const handleManualCheck = async () => {
    if (!checkStatusRef.current || checkingStatus) return;
    setCheckingStatus(true);
    setStatusHint("");
    const paid = await checkStatusRef.current();
    setCheckingStatus(false);
    if (!paid) {
      setStatusHint(
        isZh
          ? "暂未收到支付回调，如刚完成付款请等 3–5 秒后再点一次"
          : "Payment not confirmed yet — if you just paid, wait 3–5 seconds and check again"
      );
    }
  };

  const switchToStripeFromQr = () => {
    clearTimers();
    setStatusHint("");
    setChannel("stripe");
    setStep("form");
  };

  const copyKey = () => {
    if (!result?.hubKey) return;
    const onCopied = () => {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    };
    const fallbackCopy = () => {
      try {
        const el = document.createElement("textarea");
        el.value = result.hubKey;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        if (document.execCommand("copy")) onCopied();
        document.body.removeChild(el);
      } catch {
        // Ignore clipboard restrictions
      }
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(result.hubKey).then(onCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50"
      onClick={step === "qr" ? undefined : onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-md p-7 relative max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-sm cursor-pointer"
          aria-label="close"
        >
          ✕
        </button>

        {step === "form" && (
          <form onSubmit={handleCreate} className="space-y-4">
            <h3 className="text-lg font-bold text-gray-900">
              {isZh ? "加入 GoSail Club 启航版" : "Join GoSail Club Starter"}
            </h3>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">{isZh ? "支付方式" : "Payment method"}</label>
              <div className={`grid gap-2.5 ${ALIPAY_ENABLED ? "grid-cols-3" : "grid-cols-2"}`}>
                {isZh ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setChannel("wechat")}
                      className={`py-2.5 px-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                        channel === "wechat" ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      微信支付 · ¥365
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel("stripe")}
                      className={`py-2.5 px-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                        channel === "stripe" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      国际卡 / Apple Pay · ${STRIPE_CLUB_USD_AMOUNT}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setChannel("stripe")}
                      className={`py-2.5 px-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                        channel === "stripe" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      Card / Apple Pay · ${STRIPE_CLUB_USD_AMOUNT}/yr
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel("wechat")}
                      className={`py-2.5 px-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                        channel === "wechat" ? "border-green-500 bg-green-50 text-green-700" : "border-gray-200 text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      WeChat Pay · ¥365/yr
                    </button>
                  </>
                )}
                {ALIPAY_ENABLED && (
                  <button
                    type="button"
                    onClick={() => setChannel("alipay")}
                    className={`py-2.5 px-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                      channel === "alipay" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600"
                    }`}
                  >
                    {isZh ? "支付宝" : "Alipay"}
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">{isZh ? "邮箱" : "Email"}</label>
              <input
                type="email"
                required
                readOnly={isLoggedIn}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none ${isLoggedIn ? "bg-gray-50 text-gray-500" : ""}`}
              />
              {isLoggedIn && (
                <p className="text-xs text-gray-400 mt-1">{isZh ? "已登录账号的邮箱，直接绑定到当前账号" : "Locked to your logged-in account's email"}</p>
              )}
            </div>
            {channel !== "stripe" && (
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">
                  {isZh ? "微信号" : "WeChat ID"}
                </label>
                <input
                  required
                  value={wechat}
                  onChange={(e) => setWechat(e.target.value)}
                  placeholder={isZh ? "拉你进会员群用" : "So we can add you to the member group"}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
            )}
            <details
              open={Boolean(initialGithub || ref)}
              className="rounded-lg border border-gray-100 bg-gray-50/60 px-3.5 py-2.5"
            >
              <summary className="cursor-pointer text-xs font-medium text-gray-500 hover:text-gray-800 select-none">
                {channel === "stripe"
                  ? isZh
                    ? "选填：微信号 / GitHub / 推荐码 / 来源"
                    : "Optional: WeChat, GitHub, referral code & source"
                  : isZh
                    ? "选填：GitHub 用户名 / 推荐码 / 来源"
                    : "Optional: GitHub username, referral code & source"}
                {ref ? (isZh ? ` · 已带推荐码 ${ref}` : ` · Ref ${ref}`) : ""}
              </summary>
              <div className="space-y-3 pt-3">
                {channel === "stripe" && (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      {isZh ? "微信号（可选，拉会员群用）" : "WeChat ID (optional — only for WeChat group)"}
                    </label>
                    <input
                      value={wechat}
                      onChange={(e) => setWechat(e.target.value)}
                      placeholder={isZh ? "海外没有微信可留空" : "Skip if you don't use WeChat"}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    {isZh ? "GitHub 用户名（可选）" : "GitHub username (optional)"}
                  </label>
                  <input
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    placeholder={isZh ? "没有就先跳过，之后在会员中心补填" : "Skip if you don't have one — add it later"}
                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    {isZh ? "推荐码（选填）" : "Referral code (optional)"}
                  </label>
                  <input
                    value={ref}
                    onChange={(e) => setRef(e.target.value.toUpperCase())}
                    placeholder={isZh ? "朋友推荐的话填 TA 的推荐码" : "If a member referred you"}
                    className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm font-mono uppercase focus:border-[var(--primary)] focus:outline-none"
                  />
                  {ref && (
                    <p className="text-xs text-green-600 mt-1">{isZh ? "✓ 已带上推荐关系" : "✓ Referral applied"}</p>
                  )}
                </div>
                <HeardFromField
                  lang={lang}
                  labeled
                  value={heardFrom}
                  note={heardFromNote}
                  onValueChange={setHeardFrom}
                  onNoteChange={setHeardFromNote}
                  controlClassName="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
            </details>
            {errorMsg && (
              <p className="text-sm text-red-500">
                {errorMsg}
                {alreadyMember && (
                  <>
                    {" "}
                    <a href={`/${lang}/login`} className="text-[var(--primary)] hover:underline font-medium">
                      {isZh ? "去登录 →" : "Sign in →"}
                    </a>
                  </>
                )}
              </p>
            )}
            {!alreadyMember && (
              <>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-[var(--primary)] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? isZh
                      ? "正在跳转…"
                      : "Redirecting…"
                    : channel === "stripe"
                      ? isZh
                        ? `前往 Stripe 刷卡付款 ($${STRIPE_CLUB_USD_AMOUNT}/年) →`
                        : `Continue to Stripe ($${STRIPE_CLUB_USD_AMOUNT}/yr) →`
                      : isZh
                        ? "生成收款二维码 →"
                        : "Generate WeChat QR →"}
                </button>
                {channel === "stripe" && (
                  <p className="text-xs text-gray-400 text-center leading-relaxed">
                    {isZh
                      ? "支持 Visa / Mastercard / Apple Pay。付款后数分钟内自动向邮箱发送 SkillsHub Pro Key、GitHub 邀请与会员中心开通凭证。"
                      : "Supports Visa, Mastercard, Apple Pay & Google Pay. Your SkillsHub Pro Key, GitHub repo invite, and Dashboard access are emailed automatically after payment."}
                  </p>
                )}
              </>
            )}
          </form>
        )}

        {step === "qr" && (
          <div className="text-center">
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              {isZh ? `用${channel === "wechat" ? "微信" : "支付宝"}扫码支付` : "Scan to pay"}
            </h3>
            <p className="text-sm text-gray-400 mb-5">¥{amount}</p>
            {qrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- 虎皮椒直接返回二维码图片地址，不走 next/image 域名白名单
              <img
                src={qrUrl}
                alt="QR code"
                className="mx-auto rounded-xl border border-gray-100"
                width={240}
                height={240}
              />
            ) : (
              <div className="w-60 h-60 mx-auto flex items-center justify-center text-sm text-gray-400 border border-gray-100 rounded-xl">
                {isZh ? "二维码生成中…" : "Generating…"}
              </div>
            )}
            {processingPaid ? (
              <p className="text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 mt-4">
                {isZh ? "已收到付款，正在自动开通并生成 Pro Key，请稍候几秒…" : "Payment received — activating your membership and Pro Key…"}
              </p>
            ) : (
              <p className="text-xs text-gray-500 mt-4">
                {isZh ? "支付完成后页面会自动跳转，请保持当前窗口打开" : "This page updates automatically once paid — please keep it open"}
              </p>
            )}
            {channel === "wechat" && !processingPaid && (
              <p className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 mt-3">
                {isZh ? "手机端支付：长按保存或截图二维码，打开微信「扫一扫 → 相册」识别" : "On mobile: save/screenshot the QR code and scan from album in WeChat"}
              </p>
            )}
            {!processingPaid && (
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleManualCheck}
                  disabled={checkingStatus}
                  className="w-full py-2 px-3 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:border-gray-400 hover:text-gray-900 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {checkingStatus
                    ? isZh
                      ? "正在检查支付状态…"
                      : "Checking payment status…"
                    : isZh
                      ? "我已完成支付，立即检查状态"
                      : "I've paid — check status now"}
                </button>
                {statusHint && <p className="text-[11px] text-amber-600">{statusHint}</p>}
                {channel === "wechat" && (
                  <button
                    type="button"
                    onClick={switchToStripeFromQr}
                    className="text-xs text-blue-600 hover:underline py-1 cursor-pointer"
                  >
                    {isZh
                      ? `手机扫码不便？改用国际卡 / Apple Pay ($${STRIPE_CLUB_USD_AMOUNT}) →`
                      : `Trouble scanning? Switch to Card / Apple Pay ($${STRIPE_CLUB_USD_AMOUNT}) →`}
                  </button>
                )}
              </div>
            )}
            {/* 微信"唤醒跳转支付"官方已关闭（2025-11-06 起），这个跳转链接对微信渠道点了没反应，只有支付宝还能用 */}
            {channel === "alipay" && payUrl && (
              <a href={payUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-[var(--primary)] hover:underline mt-3 inline-block">
                {isZh ? "手机上？点这里直接打开" : "On mobile? Tap to open"}
              </a>
            )}
            {tradeOrderId && (
              <p className="text-[11px] text-gray-400 mt-3 font-mono">
                {isZh ? `订单号：${tradeOrderId}` : `Order: ${tradeOrderId}`}
              </p>
            )}
          </div>
        )}

        {step === "expired" && (
          <div className="text-center">
            <span className="text-3xl">⏱️</span>
            <h3 className="text-lg font-bold text-gray-900 mt-3 mb-1">{isZh ? "二维码已过期" : "QR code expired"}</h3>
            <p className="text-sm text-gray-400 mb-5">{isZh ? "5 分钟内没扫码，重新生成一个" : "Not scanned within 5 minutes"}</p>
            <button
              onClick={() => setStep("form")}
              className="w-full py-3 bg-[var(--primary)] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
            >
              {isZh ? "重新生成 →" : "Regenerate →"}
            </button>
          </div>
        )}

        {step === "done" && result && (
          <div className="text-center">
            <span className="text-4xl">🎉</span>
            <h3 className="text-lg font-bold text-gray-900 mt-3 mb-1">{isZh ? "开通成功！" : "You're in!"}</h3>
            <p className="text-sm text-gray-500 mb-5">
              {result.github
                ? (isZh ? "GitHub 邀请和确认邮件都发出去了" : "GitHub invite and confirmation email are on the way")
                : (isZh ? "确认邮件发出去了，想要 GitHub 仓库权限可以去会员中心补填用户名" : "Confirmation email is on the way — add a GitHub username in Dashboard later for repo access")}
            </p>
            <div className="text-left bg-gray-900 rounded-lg p-3 mb-4">
              <div className="text-[10px] text-gray-400 mb-1">Agent Skills Hub Pro Key</div>
              <code className="text-green-400 text-xs break-all">{result.hubKey}</code>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={copyKey}
                className="flex-1 py-2.5 border border-gray-200 rounded-lg text-sm hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
              >
                {copiedKey ? (isZh ? "已复制 ✓" : "Copied ✓") : isZh ? "复制 Key" : "Copy key"}
              </button>
              <a
                href={isLoggedIn ? `/${lang}/dashboard` : `/${lang}/login?mode=signup&email=${encodeURIComponent(email)}`}
                className="flex-1 py-2.5 bg-[var(--primary)] text-white rounded-lg text-sm text-center hover:opacity-90"
              >
                {isZh ? "去会员中心" : "Dashboard"}
              </a>
            </div>
            {!isLoggedIn && (
              <p className="text-xs text-gray-300 mt-3">
                {isZh ? "第一次去？用这个邮箱设个密码注册一下就能登录了" : "First time? Set a password for this email to sign up"}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
