"use client";

import { useState, useRef } from "react";
import Link from "@/components/Link";
import { track } from "@/lib/track";

interface GeoSprintOfferProps {
  lang: "zh" | "en";
}

const REVENUE_TIERS = [
  { value: "$10K–$50K/mo", zh: "月营收 $10K–$50K（出海产品 / 独立 SaaS）", en: "$10K–$50K/mo (Indie / Early SaaS)" },
  { value: "$50K–$250K/mo", zh: "月营收 $50K–$250K（成长期 B2B / 融资团队）", en: "$50K–$250K/mo (Growth-Stage B2B)" },
  { value: "$250K+/mo", zh: "月营收 $250K+ / 正在招聘 SEO·AEO 负责人", en: "$250K+/mo or Actively Hiring SEO/AEO Lead" },
];

export default function GeoSprintOffer({ lang }: GeoSprintOfferProps) {
  const isZh = lang === "zh";
  const mountTs = useRef<number>(Date.now());

  const [offerTier, setOfferTier] = useState<"geo-audit-pdf" | "geo-sprint">("geo-audit-pdf");
  const [domain, setDomain] = useState("");
  const [promptTarget, setPromptTarget] = useState("");
  const [revenue, setRevenue] = useState("$50K–$250K/mo");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const domainInputRef = useRef<HTMLInputElement>(null);

  function selectOfferTier(tier: "geo-audit-pdf" | "geo-sprint") {
    setOfferTier(tier);
    setSubmitted(false);
    domainInputRef.current?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const cleanDomain = domain.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
    if (!cleanDomain || !cleanDomain.includes(".")) {
      setError(isZh ? "请输入你的官网域名，例如 yoursite.com" : "Please enter your website domain, e.g. yoursite.com");
      return;
    }
    if (!promptTarget.trim()) {
      setError(
        isZh
          ? "请填一句你想让 AI 推荐你的核心场景（例如：面向 SaaS 的 Merchant of Record）"
          : "Add what buyers should ask AI when you want to be recommended"
      );
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(isZh ? "请输入有效的工作邮箱" : "Please enter a valid work email");
      return;
    }

    setSubmitting(true);
    try {
      const elapsed = Date.now() - mountTs.current;
      const safeTs = elapsed < 3100 ? Date.now() - 3500 : mountTs.current;
      const tierLabel =
        offerTier === "geo-audit-pdf"
          ? "One-Time Deep GEO Audit PDF + 14-Day Checklist"
          : "30-Day Fixed B2B AEO/GEO Sprint ($3,500–$6,000)";
      const res = await fetch("/api/club-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: (name.trim() || cleanDomain).slice(0, 100),
          email: email.trim(),
          wechat: "—",
          role: revenue,
          project: `Domain: ${cleanDomain} | Target AI Prompt: ${promptTarget.trim()}`,
          tier: offerTier,
          needs: `${tierLabel} intake from /${lang}/services`,
          referral: "services-frontshelf-card",
          website: "",
          ts: safeTs,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error || (isZh ? "提交失败，请直接发邮件到 jason@jasonzhu.ai" : "Submission failed — please email jason@jasonzhu.ai directly."));
      } else {
        setSubmitted(true);
        track("club_apply_submit", { tier: offerTier, revenue });
      }
    } catch {
      setError(isZh ? "网络异常，请直接发邮件到 jason@jasonzhu.ai" : "Network error — please email jason@jasonzhu.ai directly.");
    } finally {
      setSubmitting(false);
    }
  }

  const cleanScannerDomain = domain.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");

  return (
    <section className="mb-14 space-y-6">
      {/* Low-Friction 3-Step Entry Ladder: Free 28-Check Clinic -> One-Time Deep PDF Audit -> 30-Day Fixed Sprint */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                {isZh ? "Step 1 · 免费自助" : "Step 1 · Free Self-Serve"}
              </span>
              <span className="text-sm font-bold text-emerald-700">$0</span>
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {isZh ? "AI Website Clinic 28 项实时扫描" : "AI Website Clinic (28-Check Live Scan)"}
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              {isZh
                ? "15 秒实测你的官网：AI 爬虫放行状态、JSON-LD 实体完整度、/llms.txt 卫生度与首字节速度。"
                : "15-second live scan of AI crawler access, JSON-LD entity graph, /llms.txt hygiene, and edge TTFB."}
            </p>
          </div>
          <Link
            href={`/${lang}/go-global/ai-readiness`}
            className="mt-4 w-full inline-flex justify-center items-center px-3.5 py-2 rounded-lg border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors"
          >
            {isZh ? "立即免费跑 28 项扫描 →" : "Run Free 28-Check Scan →"}
          </Link>
        </div>

        <div className="rounded-2xl border-2 border-indigo-500 bg-indigo-50/40 p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-600 text-white">
                {isZh ? "Step 2 · 一次性入门（易报销）" : "Step 2 · One-Time Entry (No Retainer)"}
              </span>
              <span className="text-xs font-bold text-indigo-700">
                {isZh ? "单次交付" : "One-Time Pack"}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {isZh ? "一次性深度 GEO 诊断 PDF + 14 天整改清单" : "One-Time Deep GEO Audit PDF + 14-Day Checklist"}
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
              {isZh
                ? "人工实测 + 真实爬虫/Sitemap/KG 诊断，交付可直接转给研发或建站团队执行的 PDF 体检报告与 P0/P1 14 天排期，零月费绑定。"
                : "Hands-on AI crawler, Sitemap, KG entity & buyer-prompt diagnostic delivered as an executive PDF + prioritized 14-day engineering checklist. Single invoice, zero retainer."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => selectOfferTier("geo-audit-pdf")}
            className="mt-4 w-full inline-flex justify-center items-center px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            {isZh ? "预约一次性深度 PDF 体检 →" : "Request One-Time Audit PDF →"}
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-950 text-white p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {isZh ? "Step 3 · 30 天全托管交付" : "Step 3 · Done-For-You Sprint"}
              </span>
              <span className="text-sm font-bold text-white">$3.5K–$6K</span>
            </div>
            <h2 className="text-base font-bold text-white">
              {isZh ? "30 天 B2B AEO & GEO 固定冲刺" : "30-Day B2B AEO & GEO Fixed Sprint"}
            </h2>
            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
              {isZh
                ? "直接上手帮你修完 WAF/AI 爬虫、统一 @id Schema、/llms.txt 与 5 篇高证据竞品对比页，附 30 天交付兜底承诺。"
                : "Hands-on technical fixes, unified @id JSON-LD, /llms.txt cleanup, 5 evidence-backed comparison pages, and 30-day delivery guarantee."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => selectOfferTier("geo-sprint")}
            className="mt-4 w-full inline-flex justify-center items-center px-3.5 py-2 rounded-lg bg-white text-slate-950 text-xs font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {isZh ? "锁定 30 天冲刺席位 →" : "Apply for 30-Day Sprint →"}
          </button>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-slate-950 text-white overflow-hidden shadow-xl">
      {/* Top Banner */}
      <div className="px-6 sm:px-10 pt-8 sm:pt-10 pb-8 border-b border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {isZh ? "限量 3 个 B2B 冲刺席位 · 24h 内人工回复" : "3 B2B Sprint Spots Open · Personal Reply Within 24h"}
          </span>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-slate-200">
            {isZh ? "ChatGPT · Claude · Perplexity · Gemini · Google" : "ChatGPT · Claude · Perplexity · Gemini · Google"}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Pitch */}
          <div className="lg:col-span-7">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight text-white">
              {isZh
                ? "当买家问 ChatGPT、Claude 或 Google 该选谁时，把你的品牌做成答案。"
                : "When buyers ask ChatGPT, Claude, or Google what to buy, make your brand the answer."}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              {isZh
                ? "前搜索与知识图谱工程师亲手交付：不卖玄学 SaaS 报表，直接帮你修完 WAF/AI 爬虫拦截、Google 知识图谱实体消歧、Common Crawl 脏参数与 Top-20 对比页——专为正在招聘全职 SEO/AEO 负责人的 B2B 团队设计的 30 天过渡冲刺。"
                : "Done-for-you technical AEO & Entity GEO by an ex-search & knowledge graph engineer. We unblock WAF/AI crawlers, fix Google KG entity ambiguity, clean Common Crawl UTM bloat, and ship evidence-backed comparison pages — built for B2B teams bridging an SEO/AEO hiring gap."}
            </p>

            {/* Pricing Anchor */}
            <div className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm">
              <span className="text-slate-400 line-through">
                {isZh ? "传统 Agency $10,000/月" : "Agency $10,000/mo"}
              </span>
              <span className="text-2xl font-extrabold text-white">
                {isZh ? "$3,500–$6,000" : "$3,500–$6,000"}
                <span className="text-xs font-normal text-slate-300 ml-1.5">
                  {isZh ? "/ 30 天固定交付冲刺（或先购一次性深度 PDF 体检包）" : "/ 30-day fixed sprint (or start with the one-time Deep Audit PDF)"}
                </span>
              </span>
            </div>

            {/* 4-step Rhythm */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <div className="font-semibold text-emerald-300 mb-1">
                  {isZh ? "Week 1 · 50 买家问句 + 全站遥测审计" : "Week 1 · 50 Buyer Prompts + Live Telemetry"}
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {isZh
                    ? "实测 ChatGPT / Claude / Perplexity / Gemini 提及率，查清 9 大 AI 爬虫、KG 实体与 16 个月 GSC 缺口。"
                    : "Audit 50 real buyer prompts across 4 AI engines plus 9 AI crawlers, Google KG resolution, and 16 months of GSC data."}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <div className="font-semibold text-sky-300 mb-1">
                  {isZh ? "Week 2 · 实体图谱与抓取卫生彻底修复" : "Week 2 · Entity Graph & Crawl Hygiene"}
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {isZh
                    ? "部署统一 @id JSON-LD + sameAs 权威锚点、精简 /llms.txt、修复 WAF 误杀与 Common Crawl 脏参数。"
                    : "Ship unified @id JSON-LD + verified sameAs, trim bloated /llms.txt, unblock WAF rules, and fix Common Crawl UTM bloat."}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <div className="font-semibold text-amber-300 mb-1">
                  {isZh ? "Weeks 3–4 · 对比页 & Slack 一键审批上线" : "Weeks 3–4 · Comparison Pages (Draft-Only)"}
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {isZh
                    ? "交付 5 篇高证据「品牌 vs 核心竞品」AI 扇出页（Slack/PR 审完即发，绝不私自改线上营收页）。"
                    : "Deliver 5 evidence-backed 'You vs Competitor' fan-out pages via Slack/PR approval — zero unapproved live edits."}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <div className="font-semibold text-violet-300 mb-1">
                  {isZh ? "每周一 09:00 · 《Rival Notes》竞品周报" : "Every Monday · Rival Notes Digest"}
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {isZh
                    ? "每周一推送前 3 大竞品刚上线了哪些对比页、哪篇新页面刚被 Perplexity / Gemini 引用。"
                    : "5-bullet weekly Slack/email note tracking what comparison pages your top 3 rivals shipped and which earned AI citations."}
                </p>
              </div>
            </div>
          </div>

          {/* Right Interactive Intake Card (Frontshelf style) */}
          <div className="lg:col-span-5 rounded-2xl bg-white text-slate-900 p-5 sm:p-6 shadow-lg">
            {submitted ? (
              <div className="py-4 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-3 text-xl font-bold">
                  ✓
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isZh ? "已收到！24 小时内发出你的 1 页诊断" : "Received — 1-Page Audit Within 24h"}
                </h3>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  {isZh
                    ? `我会亲自跑完 ${cleanScannerDomain} 的实时 AI 爬虫、Google KG 与 Common Crawl 诊断，并在 24 小时内发到 ${email} 告诉你值不值得做。`
                    : `Jason will personally run a live AI crawler, Google KG, and Common Crawl diagnostic on ${cleanScannerDomain} and reply to ${email} within 24h with a clear yes/no fit.`}
                </p>
                <div className="mt-5 flex flex-col gap-2">
                  <Link
                    href={`/${lang}/go-global/ai-readiness`}
                    className="w-full inline-flex justify-center items-center px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                  >
                    {isZh ? "现在先跑免费 28 项 AI 可读性自检 →" : "Run the Free 28-Check Live Scanner Now →"}
                  </Link>
                  <a
                    href="mailto:jason@jasonzhu.ai"
                    className="text-xs text-slate-500 hover:text-slate-700 underline mt-1"
                  >
                    {isZh ? "或直接发邮件至 jason@jasonzhu.ai" : "Or email jason@jasonzhu.ai directly"}
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 mb-3">
                    <button
                      type="button"
                      onClick={() => setOfferTier("geo-audit-pdf")}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        offerTier === "geo-audit-pdf"
                          ? "bg-white text-indigo-700 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {isZh ? "一次性 PDF 体检包" : "One-Time Audit PDF"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfferTier("geo-sprint")}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        offerTier === "geo-sprint"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {isZh ? "30 天全托管冲刺" : "30-Day Fixed Sprint"}
                    </button>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {offerTier === "geo-audit-pdf"
                      ? isZh
                        ? "预约一次性深度 GEO 诊断 PDF + 14 天整改清单"
                        : "Request Your Deep GEO Audit PDF + 14-Day Plan"
                      : isZh
                        ? "获取你的 1 页实测 AEO/GEO Tear-Sheet"
                        : "See If ChatGPT & Google KG Know You Yet"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {offerTier === "geo-audit-pdf"
                      ? isZh
                        ? "先收免费 1 页初诊，再按需升级完整 PDF 报告与 14 天整改排期（支持公司报销单次开票）。"
                        : "Starts with a free 1-page live tear-sheet within 24h, then optional single-invoice full PDF + 14-day fix list."
                      : isZh
                        ? "填 4 项即可，24 小时内回复免费 1 页 PDF 诊断 + 是否适配建议。"
                        : "4 quick answers — within 24h Jason sends a live 1-page PDF tear-sheet and a plain yes/no."}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isZh ? "1. 你的网站域名 *" : "1. Your website *"}
                  </label>
                  <input
                    ref={domainInputRef}
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="yoursite.com"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isZh ? "2. 想让 AI 在什么买家问题里推荐你？*" : "2. What should AI recommend you for? *"}
                  </label>
                  <input
                    type="text"
                    value={promptTarget}
                    onChange={(e) => setPromptTarget(e.target.value)}
                    placeholder={
                      isZh
                        ? "例如：最适合出海 SaaS 的 Merchant of Record / Voice AI API"
                        : "e.g. Best Merchant of Record for SaaS / Voice AI API"
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isZh ? "3. 当前阶段 / 月营收 *" : "3. Monthly revenue / stage *"}
                  </label>
                  <select
                    value={revenue}
                    onChange={(e) => setRevenue(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {REVENUE_TIERS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {isZh ? t.zh : t.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isZh ? "4. 你的称呼" : "4. Your name"}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={isZh ? "Alex" : "Alex"}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isZh ? "工作邮箱 *" : "Work email *"}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
                      required
                    />
                  </div>
                </div>

                {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting
                    ? isZh
                      ? "提交中..."
                      : "Sending..."
                    : isZh
                      ? "免费领取 1 页实测诊断 PDF →"
                      : "Request Free 1-Page Diagnostic PDF →"}
                </button>

                <p className="text-[11px] text-slate-400 text-center">
                  {isZh
                    ? "纯白帽工程交付 · 绝不承诺玄学排名 · 24 小时内由 Jason 本人回复"
                    : "100% white-hat engineering · No fake ranking promises · Jason replies personally"}
                </p>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Double Execution Guarantee Strip */}
      <div className="px-6 sm:px-10 py-5 bg-slate-900/90 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="flex items-start gap-3">
          <span className="shrink-0 mt-0.5 w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold">
            1
          </span>
          <div>
            <div className="font-semibold text-white">
              {isZh ? "30 天交付兜底承诺（不玩文字游戏）" : "30-Day Delivery Guarantee (Zero Ranking Hype)"}
            </div>
            <p className="text-slate-400 mt-0.5 leading-relaxed">
              {isZh
                ? "没人能控制 LLM 输出或 Google 排名，所以我们只对确定性交付兜底：若 30 天内未按期交付完整审计、已验证技术修复与首批待审对比页，第 2 个月免费或退还 50% 冲刺费。"
                : "Nobody controls LLM outputs or Google rankings — so we guarantee execution: if your full audit, verified technical fixes, and first batch of approval-ready comparison pages aren't delivered within 30 days, month two is free (or 50% of your sprint fee is refunded)."}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="shrink-0 mt-0.5 w-6 h-6 rounded-full bg-sky-500/20 text-sky-300 flex items-center justify-center font-bold">
            2
          </span>
          <div>
            <div className="font-semibold text-white">
              {isZh ? "100% 资产归你 · 无缝交接给新入职 Lead" : "100% Client Ownership · Seamless Handoff"}
            </div>
            <p className="text-slate-400 mt-0.5 leading-relaxed">
              {isZh
                ? "交付的每一篇对比页、JSON-LD 实体规范、/llms.txt 与 GSC/Bing AI 基线全部沉淀在你的仓库里，随时停掉合作，新招的 SEO/AEO 负责人入职第一天即可直接接盘。"
                : "Every comparison page, JSON-LD entity graph, /llms.txt, and GSC/Bing AI baseline lives in your own repo. Cancel anytime — your incoming SEO/AEO Lead inherits a clean, measurable foundation on Day 1."}
            </p>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
