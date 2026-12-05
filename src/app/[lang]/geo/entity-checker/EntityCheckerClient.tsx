"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "@/components/Link";
import type {
  CombinedProReport,
  EntityAuditReport,
  ProEntityAuditExtras,
} from "@/lib/geo-entity-auditor";

interface QuotaInfo {
  isLoggedIn: boolean;
  email: string | null;
  used: number;
  limit: number;
  remaining: number;
}

interface Props {
  lang: "zh" | "en";
  benchmarkAvg: number;
  returnPath?: string;
  initialQuery?: {
    name?: string;
    company?: string;
    domain?: string;
    alt?: string;
    proSession?: string;
  };
}

const PRESETS = [
  { name: "Dario Amodei", company: "Anthropic", domain: "anthropic.com", alt: "" },
  { name: "Mati Staniszewski", company: "ElevenLabs", domain: "elevenlabs.io", alt: "" },
  { name: "Red Xiao", company: "Manus", domain: "manus.im", alt: "Xiao Hong" },
  { name: "Jason Zhu", company: "JasonZhu.AI", domain: "jasonzhu.ai", alt: "Yansen Zhu" },
];

function gradeStyle(grade: string) {
  switch (grade) {
    case "A":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "B":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "C":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "D":
      return "bg-orange-50 text-orange-700 border-orange-200";
    default:
      return "bg-rose-50 text-rose-700 border-rose-200";
  }
}

function statusPill(status: "passed" | "partial" | "failed", isZh: boolean) {
  if (status === "passed") {
    return { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", text: isZh ? "健康" : "Healthy" };
  }
  if (status === "partial") {
    return { cls: "bg-amber-50 text-amber-700 border-amber-200", text: isZh ? "待补强" : "Partial" };
  }
  return { cls: "bg-rose-50 text-rose-700 border-rose-200", text: isZh ? "缺口" : "Gap" };
}

export default function EntityCheckerClient({
  lang,
  benchmarkAvg,
  returnPath,
  initialQuery,
}: Props) {
  const isZh = lang === "zh";
  const currentPath = returnPath || `/${lang}/geo/top50-ai-ceos`;

  const [entityName, setEntityName] = useState(initialQuery?.name || "");
  const [companyName, setCompanyName] = useState(initialQuery?.company || "");
  const [domain, setDomain] = useState(initialQuery?.domain || "");
  const [altName, setAltName] = useState(initialQuery?.alt || "");

  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [gateCode, setGateCode] = useState<"LOGIN_REQUIRED" | "UPGRADE_REQUIRED" | null>(null);

  const [loading, setLoading] = useState(false);
  const [proLoading, setProLoading] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [report, setReport] = useState<EntityAuditReport | null>(null);
  const [proData, setProData] = useState<ProEntityAuditExtras | null>(null);
  const [copiedJsonLd, setCopiedJsonLd] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Load current user's quota on mount
  useEffect(() => {
    fetch("/api/entity-audit")
      .then((r) => r.json())
      .then((d) => {
        if (d?.quota) setQuota(d.quota);
      })
      .catch(() => {});
  }, []);

  const runFreeAudit = useCallback(
    async (params: { entityName: string; companyName: string; domain: string; altName: string }) => {
      if (!params.entityName.trim()) {
        setError(isZh ? "请先输入创始人、CEO 或品牌名称" : "Please enter a founder, CEO, or brand name.");
        return;
      }
      setLoading(true);
      setError(null);
      setGateCode(null);
      try {
        const source = currentPath.includes("top50-ai-ceos") ? "top50-ai-ceos" : "entity-checker";
        const res = await fetch("/api/entity-audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...params, lang, source }),
        });
        const data = await res.json();
        if (data?.quota) setQuota(data.quota);
        if (!res.ok || !data.success) {
          if (data?.code === "LOGIN_REQUIRED" || data?.code === "UPGRADE_REQUIRED") {
            setGateCode(data.code);
          }
          setError(data?.error || (isZh ? "体检请求失败，请检查域名格式" : "Audit failed — check domain format."));
          return;
        }
        setReport(data.report);
        setProData(null);
      } catch {
        setError(isZh ? "网络超时，请稍后重试" : "Network error — please try again.");
      } finally {
        setLoading(false);
      }
    },
    [currentPath, isZh, lang]
  );

  // If returning from Stripe Checkout with ?pro_session=cs_..., unlock and load the Pro report automatically!
  useEffect(() => {
    const proSession = initialQuery?.proSession;
    if (!proSession) return;
    setProLoading(true);
    setError(null);
    const source = currentPath.includes("top50-ai-ceos") ? "top50-ai-ceos" : "entity-checker";
    fetch("/api/entity-audit/pro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: proSession,
        entityName: initialQuery?.name || "",
        companyName: initialQuery?.company || "",
        domain: initialQuery?.domain || "",
        altName: initialQuery?.alt || "",
        lang,
        source,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!data?.success || !data?.report) {
          setError(data?.error || (isZh ? "高级版验单失败，请稍后刷新" : "Failed to verify Pro session."));
          return;
        }
        const combined = data.report as CombinedProReport;
        setReport(combined.base);
        setProData(combined.pro);
        setEntityName(combined.base.entityName);
        setCompanyName(combined.base.companyName);
        setDomain(combined.base.domain || "");
        setAltName(combined.base.altName);
      })
      .catch(() => {
        setError(isZh ? "拉取高级版报告失败，请刷新重试" : "Failed to load Pro report.");
      })
      .finally(() => setProLoading(false));
  }, [initialQuery, isZh, lang]);

  async function startProCheckout() {
    if (!entityName.trim()) {
      setError(isZh ? "请先填写要检测的创始人 / CEO 姓名" : "Enter a founder/CEO name first.");
      return;
    }
    setCheckoutLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/entity-audit/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityName,
          companyName,
          domain,
          altName,
          lang,
          returnPath: currentPath,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.checkoutUrl) {
        setError(data?.error || (isZh ? "无法发起 $1 结账，请稍后重试" : "Could not start $1 checkout."));
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setError(isZh ? "网络错误，无法跳转结账页" : "Network error starting checkout.");
    } finally {
      setCheckoutLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runFreeAudit({ entityName, companyName, domain, altName });
  }

  function applyPreset(p: (typeof PRESETS)[number]) {
    setEntityName(p.name);
    setCompanyName(p.company);
    setDomain(p.domain);
    setAltName(p.alt);
    runFreeAudit({
      entityName: p.name,
      companyName: p.company,
      domain: p.domain,
      altName: p.alt,
    });
  }

  function copyText(text: string, which: "jsonld" | "prompt" | "share") {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard.writeText(text);
    if (which === "jsonld") {
      setCopiedJsonLd(true);
      setTimeout(() => setCopiedJsonLd(false), 2000);
    } else if (which === "prompt") {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } else {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  }

  const loginUrl = `/${lang}/login?next=${encodeURIComponent(`${currentPath}#entity-checker`)}`;

  return (
    <div id="entity-checker" className="space-y-8 scroll-mt-20">
      {/* 3-Tier Access Strip: Anon 1x Free | Login 3x Free | $1 Pro */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className={`rounded-xl border p-4 ${!quota?.isLoggedIn ? "border-emerald-300 bg-emerald-50/40" : "border-gray-200 bg-white"}`}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-900">
              {isZh ? "游客免费体验" : "Guest Free Trial"}
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
              {isZh ? "1 次免费" : "1 Free Run"}
            </span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            {isZh
              ? "免登录立测：DeepSeek 无联网盲测 + Wikidata/Wiki + 零 JS JSON-LD + AI 爬虫实测。"
              : "No login needed: DeepSeek blind recall + Wikidata/Wiki + zero-JS JSON-LD + live AI bot probes."}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${quota?.isLoggedIn ? "border-emerald-300 bg-emerald-50/40" : "border-gray-200 bg-white"}`}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-900">
              {isZh ? "登录用户免费版" : "Signed-In Free Tier"}
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {quota?.isLoggedIn
                ? isZh
                  ? `剩余 ${quota.remaining}/${quota.limit} 次`
                  : `${quota.remaining}/${quota.limit} Left`
                : isZh
                  ? "3 次免费"
                  : "3 Free Runs"}
            </span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            {quota?.isLoggedIn ? (
              isZh
                ? `已登录（${quota.email || "会员"}），享 3 次免费 DeepSeek 实体体检 + 一键 JSON-LD 补丁。`
                : `Signed in (${quota.email || "user"}) with 3 free DeepSeek entity audits + JSON-LD patches.`
            ) : (
              <>
                {isZh ? "免费注册/登录即可解锁 3 次 DeepSeek 体检额度。" : "Sign in free to unlock 3 DeepSeek-powered entity audits."}{" "}
                <Link href={loginUrl} className="font-semibold text-emerald-700 hover:underline">
                  {isZh ? "去登录 →" : "Sign in →"}
                </Link>
              </>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-white p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-900">
              {isZh ? "高级实测版（Pro）" : "Pro Multi-Engine Audit"}
            </span>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gray-900 text-white">
              $1 / {isZh ? "次" : "run"}
            </span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            {isZh
              ? "解锁实时 Google SERP 前10 & 知识面板 + ChatGPT 联网召回 vs 无联网参数记忆实测 + Google KG API。"
              : "Unlocks live Google SERP Top-10 & Knowledge Panel + ChatGPT Web Search vs No-Web Parametric Memory Delta + Google KG."}
          </p>
        </div>
      </div>

      {/* Interactive Audit Form Card */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {isZh ? "免费测一测你的创始人 / 品牌 GEO 实体得分" : "Audit Your Founder or Brand GEO Entity Score"}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isZh
                ? "免费版由 DeepSeek API + 实时 HTTP/Wikidata 驱动；高级版 $1 加测实时 Google SERP + ChatGPT 联网与参数记忆对照。"
                : "Free tier powered by DeepSeek API + live HTTP/Wikidata; $1 Pro adds live Google SERP + ChatGPT Web vs Parametric probes."}
            </p>
          </div>
          {quota && (
            <span className="text-xs font-mono px-2.5 py-1 rounded-full border border-gray-200 bg-gray-50 text-gray-700">
              {quota.isLoggedIn
                ? isZh
                  ? `已登录 · 免费剩余 ${quota.remaining}/${quota.limit}`
                  : `Signed In · ${quota.remaining}/${quota.limit} Free Left`
                : isZh
                  ? `未登录 · 免费剩余 ${quota.remaining}/${quota.limit}`
                  : `Guest · ${quota.remaining}/${quota.limit} Free Left`}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                {isZh ? "创始人 / CEO 姓名 *" : "Founder / CEO Name *"}
              </label>
              <input
                type="text"
                required
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
                placeholder={isZh ? "如：Jason Zhu / Sam Altman / 肖弘" : "e.g., Dario Amodei, Melanie Perkins"}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                {isZh ? "官网 / 实体主页域名（Entity Home）" : "Official / Entity Home Domain"}
              </label>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder={isZh ? "如：jasonzhu.ai / anthropic.com" : "e.g., anthropic.com or yoursite.com"}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                {isZh ? "公司 / 产品名（推荐，提升消歧精度）" : "Company / Product (recommended)"}
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder={isZh ? "如：OpenAI / Manus / ElevenLabs" : "e.g., Anthropic, Lovable"}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                {isZh ? "常用别名 / 中文名 / 拼音（可选）" : "Alternate / Native Name (optional)"}
              </label>
              <input
                type="text"
                value={altName}
                onChange={(e) => setAltName(e.target.value)}
                placeholder={isZh ? "如：Yansen Zhu / Xiao Hong" : "e.g., Yansen Zhu, Liang Wenfeng"}
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-gray-400">{isZh ? "一键试测：" : "Try:"}</span>
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  disabled={loading || proLoading}
                  onClick={() => applyPreset(p)}
                  className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-gray-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={loading || proLoading}
                className="inline-flex items-center justify-center rounded-xl bg-gray-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-gray-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? isZh
                    ? "正在运行 DeepSeek + 实时探测…"
                    : "Running DeepSeek + Live Probes…"
                  : isZh
                    ? "运行免费版体检（DeepSeek）→"
                    : "Run Free Audit (DeepSeek) →"}
              </button>

              <button
                type="button"
                disabled={checkoutLoading || loading || proLoading}
                onClick={startProCheckout}
                className="inline-flex items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                {checkoutLoading
                  ? isZh
                    ? "正在跳转 Stripe…"
                    : "Opening Stripe…"
                  : isZh
                    ? "$1 解锁高级版（SERP + ChatGPT）"
                    : "Unlock $1 Pro (SERP + ChatGPT)"}
              </button>
            </div>
          </div>
        </form>

        {/* Quota Gate or Error Banner */}
        {proLoading && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 font-medium">
            {isZh
              ? "已确认 Stripe $1 付款！正在实时并发跑 Google SERP 前10 + ChatGPT 联网召回 vs 无联网参数记忆 + Google KG…"
              : "Stripe $1 payment verified! Running live Google SERP Top-10 + ChatGPT Web Search vs Parametric Memory + Google KG…"}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 space-y-2.5">
            <p>{error}</p>
            {gateCode === "LOGIN_REQUIRED" && (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={loginUrl}
                  className="inline-flex items-center rounded-lg bg-gray-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                >
                  {isZh ? "免费登录解锁 3 次额度 →" : "Sign In Free for 3 Audits →"}
                </Link>
                <button
                  type="button"
                  onClick={startProCheckout}
                  className="inline-flex items-center rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  {isZh ? "或 $1 直接解锁高级版" : "Or Unlock $1 Pro Now"}
                </button>
              </div>
            )}
            {gateCode === "UPGRADE_REQUIRED" && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={startProCheckout}
                  className="inline-flex items-center rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  {isZh ? "$1 解锁高级版（含实时 SERP + ChatGPT 联网对照）→" : "Unlock $1 Pro (Live SERP + ChatGPT) →"}
                </button>
                <Link
                  href={`/${lang}/skills/geo-entity-gap-audit`}
                  className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-gray-400"
                >
                  {isZh ? "拿开源 SKILL.md 本地无限跑 ↗" : "Run Unlimited Locally via SKILL.md ↗"}
                </Link>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Live Report Results */}
      {report && (
        <div className="space-y-6">
          {/* Top Scorecard Banner */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-gray-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-xs font-mono text-gray-500">
                    {report.domain || (isZh ? "仅查公开图谱" : "Public KG Only")}
                  </span>
                  {proData ? (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-900 text-white">
                      {isZh ? "★ $1 高级实测版" : "★ $1 PRO REPORT"}
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {isZh ? "免费版 · DeepSeek 驱动" : "FREE · DeepSeek Powered"}
                    </span>
                  )}
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                      report.collisionRisk === "low"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : report.collisionRisk === "medium"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                    }`}
                  >
                    {isZh
                      ? `同名冲突：${report.collisionRisk === "low" ? "低" : report.collisionRisk === "medium" ? "中" : "高"}`
                      : `Collision: ${report.collisionRisk.toUpperCase()}`}
                  </span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900">
                  {report.entityName}
                  {report.altName ? <span className="text-base font-normal text-gray-500 ml-2">({report.altName})</span> : null}
                  {report.companyName ? <span className="text-base font-normal text-gray-400 ml-2">· {report.companyName}</span> : null}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-4xl font-bold tracking-tight text-gray-900 tabular-nums">
                    {report.totalScore}
                    <span className="text-base font-normal text-gray-400">/100</span>
                  </div>
                  <div className="text-xs text-gray-500">
                    {isZh
                      ? `vs a16z Top 50 均分 ${benchmarkAvg}（${report.totalScore >= benchmarkAvg ? "+" : ""}${Math.round(report.totalScore - benchmarkAvg)}）`
                      : `vs a16z Top 50 avg ${benchmarkAvg} (${report.totalScore >= benchmarkAvg ? "+" : ""}${Math.round(report.totalScore - benchmarkAvg)})`}
                  </div>
                </div>
                <span className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-bold ${gradeStyle(report.grade)}`}>
                  {report.grade}
                </span>
              </div>
            </div>

            {/* Key Evidence Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 text-xs">
              <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                <p className="text-gray-500 mb-1">Wikidata Q-ID</p>
                {report.knowledgeGraph.wikidataQid ? (
                  <a
                    href={`https://www.wikidata.org/wiki/${report.knowledgeGraph.wikidataQid}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-semibold text-emerald-700 hover:underline"
                  >
                    {report.knowledgeGraph.wikidataQid} ({report.knowledgeGraph.wikidataSitelinks}) ↗
                  </a>
                ) : (
                  <p className="font-mono font-semibold text-rose-600">{isZh ? "缺失" : "Missing"}</p>
                )}
              </div>

              <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                <p className="text-gray-500 mb-1">DeepSeek {isZh ? "无联网盲测" : "Blind Recall"}</p>
                <p className={`font-semibold ${report.deepseekRecall.ceoToCompanyOk ? "text-emerald-700" : "text-rose-600"}`}>
                  {!report.deepseekRecall.enabled
                    ? "—"
                    : report.deepseekRecall.ceoToCompanyOk
                      ? isZh ? "命中实体" : "Matched"
                      : isZh ? "未命中 / 混淆" : "Missed / Drift"}
                </p>
              </div>

              <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                <p className="text-gray-500 mb-1">Person JSON-LD</p>
                <p className={`font-semibold ${report.siteSignals.hasPersonSchema ? "text-emerald-700" : "text-rose-600"}`}>
                  {!report.domain
                    ? "—"
                    : report.siteSignals.hasPersonSchema
                      ? isZh ? "已声明" : "Detected"
                      : isZh ? "缺失" : "Missing"}
                </p>
              </div>

              <div className="rounded-xl bg-gray-50 p-3 border border-gray-100">
                <p className="text-gray-500 mb-1">AI Search Bots</p>
                <p className="font-mono font-semibold text-gray-800">
                  {!report.domain
                    ? "—"
                    : `${report.siteSignals.botProbes.filter((b) => !b.blocked).length} / ${report.siteSignals.botProbes.length} HTTP 200`}
                </p>
              </div>
            </div>

            {/* DeepSeek Parametric Snippet Box */}
            {report.deepseekRecall.enabled && report.deepseekRecall.entitySnippet && (
              <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50/80 p-3.5 text-xs">
                <p className="font-semibold text-gray-800 mb-1">
                  {isZh ? "DeepSeek 无联网纯参数记忆原文（免费版实测）：" : "DeepSeek No-Web Parametric Recall (Free Tier):"}
                </p>
                <p className="text-gray-600 leading-relaxed">&ldquo;{report.deepseekRecall.entitySnippet}&rdquo;</p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!proData && (
                <button
                  type="button"
                  onClick={startProCheckout}
                  disabled={checkoutLoading}
                  className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  {isZh
                    ? "升级 $1：加测实时 Google SERP + ChatGPT 联网 vs 参数记忆 →"
                    : "Upgrade $1: Add Live Google SERP + ChatGPT Web vs Parametric →"}
                </button>
              )}
              <button
                type="button"
                onClick={() => copyText(typeof window !== "undefined" ? window.location.href : "", "share")}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-gray-300 cursor-pointer"
              >
                {copiedShare ? (isZh ? "✓ 已复制链接" : "✓ URL Copied") : isZh ? "复制分享链接" : "Copy Share URL"}
              </button>
            </div>
          </section>

          {/* PRO TIER UNLOCKED SECTION: Live Google SERP + ChatGPT Web vs Parametric Delta */}
          {proData ? (
            <section className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50/40 via-white to-white p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-3">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-700 font-semibold">
                    ★ $1 PRO MULTI-ENGINE REPORT UNLOCKED
                  </span>
                  <h3 className="text-lg font-bold text-gray-900 mt-0.5">
                    {isZh
                      ? "实时 Google SERP + ChatGPT 联网召回 vs 无联网参数记忆实测"
                      : "Live Google SERP + ChatGPT Web Search vs Parametric Memory Delta"}
                  </h3>
                </div>
                <span className="text-xs font-mono text-gray-500">
                  {proData.generatedAt.slice(0, 19).replace("T", " ")} UTC
                </span>
              </div>

              {/* 1. ChatGPT Web Search vs No-Web Parametric Memory */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-gray-900">
                  {isZh ? "A. ChatGPT 联网召回 vs 纯参数记忆（无联网）双通道对照" : "A. ChatGPT Live Web Search vs No-Web Parametric Memory"}
                </h4>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900 font-medium">
                  {proData.chatgpt.recallGapDiagnosis[lang]}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-900">{proData.chatgpt.parametricModel}</span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                          proData.chatgpt.parametricMatched
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {proData.chatgpt.parametricMatched ? (isZh ? "参数命中" : "Matched") : isZh ? "缺失 / 漂移" : "Missed / Drift"}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-wrap">
                      {proData.chatgpt.parametricAnswer || proData.chatgpt.error || "—"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-900">{proData.chatgpt.webSearchModel}</span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                          proData.chatgpt.webSearchMatched
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {proData.chatgpt.webSearchMatched ? (isZh ? "联网命中" : "Grounded") : isZh ? "未命中" : "Missed"}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-wrap">
                      {proData.chatgpt.webSearchAnswer || proData.chatgpt.error || "—"}
                    </p>
                    {proData.chatgpt.webCitations.length > 0 && (
                      <div className="pt-2 border-t border-gray-100">
                        <p className="text-[11px] font-semibold text-gray-500 mb-1">
                          {isZh ? "ChatGPT 实时引用来源：" : "Live Cited URLs:"}
                        </p>
                        <ul className="space-y-1">
                          {proData.chatgpt.webCitations.map((c, idx) => (
                            <li key={idx} className="text-[11px] truncate">
                              <a
                                href={c.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-700 hover:underline"
                              >
                                {c.title} ↗
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. Live Google SERP Top-10 & Knowledge Panel (DataForSEO) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-gray-900">
                    {isZh
                      ? `B. 实时 Google SERP 前 10 占位实测（词："${proData.serp.bareQuery}"）`
                      : `B. Live Google SERP Top-10 Ownership ("${proData.serp.bareQuery}")`}
                  </h4>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-800">
                      {isZh ? "首页归属：" : "Page-1 Share: "}
                      {proData.serp.page1OwnershipCount}/{proData.serp.page1TotalCount}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        proData.serp.hasKnowledgePanel
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {proData.serp.hasKnowledgePanel
                        ? `Knowledge Panel: ${proData.serp.knowledgePanelTitle}`
                        : isZh ? "无 Google 知识面板" : "No Knowledge Panel"}
                    </span>
                  </div>
                </div>

                {proData.serp.bareTopResults.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 text-gray-500 border-b border-gray-200">
                        <tr>
                          <th className="py-2 px-3 w-10">#</th>
                          <th className="py-2 px-3">{isZh ? "SERP 结果" : "SERP Result"}</th>
                          <th className="py-2 px-3 w-28">{isZh ? "归属判定" : "Entity Match"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {proData.serp.bareTopResults.map((row) => (
                          <tr key={row.rank}>
                            <td className="py-2 px-3 font-mono text-gray-400">{row.rank}</td>
                            <td className="py-2 px-3">
                              <a
                                href={row.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-gray-900 hover:text-emerald-700 hover:underline"
                              >
                                {row.title}
                              </a>
                              <div className="text-[11px] font-mono text-gray-400">{row.domain}</div>
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  row.matchesEntity
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {row.matchesEntity ? (isZh ? "本人/本品牌" : "Yours") : isZh ? "同名/无关" : "Collision"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-gray-500">{proData.serp.error || "No SERP items returned."}</p>
                )}
              </div>

              {/* 3. Google KG Top-5 Candidates */}
              {proData.googleKgCandidates.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-gray-900">
                    {isZh ? "C. Google Knowledge Graph API 前 5 实体候选" : "C. Google Knowledge Graph Top-5 Candidates"}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {proData.googleKgCandidates.map((c) => (
                      <div key={`${c.rank}-${c.mid}`} className="rounded-lg border border-gray-200 bg-white p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-gray-900">
                            #{c.rank} {c.name}
                          </span>
                          <span className="font-mono text-[11px] text-gray-500">
                            {c.mid} · score {c.score}
                          </span>
                        </div>
                        <p className="text-gray-500 mt-0.5">{c.description || c.types.join(", ")}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : (
            /* Locked Pro Teaser Card */
            <section className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-mono font-bold text-amber-800 uppercase">
                  {isZh ? "🔒 升级高级版（仅 $1 / 次）" : "🔒 UNLOCK PRO ADD-ON ($1 / RUN)"}
                </p>
                <h4 className="text-sm font-bold text-gray-900">
                  {isZh
                    ? "想看实时 Google SERP 前 10 占位 + ChatGPT 联网召回 vs 无联网参数记忆对比？"
                    : "See Live Google SERP Top-10 + ChatGPT Web Search vs No-Web Parametric Memory Delta"}
                </h4>
                <p className="text-xs text-gray-600">
                  {isZh
                    ? "一次性 $1 通过 Stripe 即刻解锁 DataForSEO 实时 Google SERP、ChatGPT 双通道对照（含真实引用 URL）与 Google KG API 前 5 候选。"
                    : "One-time $1 Stripe unlock runs live DataForSEO Google SERP, side-by-side ChatGPT Web vs Parametric probes (with cited URLs), and Google KG Top-5."}
                </p>
              </div>
              <button
                type="button"
                onClick={startProCheckout}
                disabled={checkoutLoading}
                className="shrink-0 rounded-xl bg-gray-900 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-gray-800 cursor-pointer"
              >
                {checkoutLoading
                  ? isZh ? "跳转 Stripe 中…" : "Opening Stripe…"
                  : isZh ? "$1 立即解锁高级实测 →" : "Unlock $1 Pro Audit →"}
              </button>
            </section>
          )}

          {/* 5-Dimension Breakdown */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-gray-900">
              {isZh ? "5 维实体健康度拆解（每项 20 分）" : "5-Dimension Entity Health Breakdown (20 pts each)"}
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {report.dimensions.map((dim) => {
                const pill = statusPill(dim.status, isZh);
                const pct = Math.round((dim.score / dim.max) * 100);
                return (
                  <div key={dim.key} className="rounded-xl border border-gray-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-gray-900">{dim.label[lang]}</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${pill.cls}`}>
                          {pill.text}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-gray-900">
                        {dim.score}/{dim.max}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-gray-100 mb-3 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          dim.status === "passed"
                            ? "bg-emerald-500"
                            : dim.status === "partial"
                              ? "bg-amber-500"
                              : "bg-rose-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <ul className="space-y-1 text-xs text-gray-600">
                      {dim.findings.map((f, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-gray-400 mt-0.5">•</span>
                          <span>{f[lang]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Copy-Paste JSON-LD Patch + Claude Code / Cursor Prompt */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    {isZh ? "可直接粘贴的 Schema.org @graph 补丁" : "Copy-Paste Schema.org @graph Patch"}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {isZh ? "放入 /about 页面 <head>，Person 与 Organization 严格分离" : "Drop into /about <head> — clean split Person + Organization @id"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(`<script type="application/ld+json">\n${report.jsonLdPatch}\n</script>`, "jsonld")}
                  className="shrink-0 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 cursor-pointer"
                >
                  {copiedJsonLd ? (isZh ? "✓ 已复制" : "✓ Copied") : isZh ? "复制 JSON-LD" : "Copy JSON-LD"}
                </button>
              </div>
              <pre className="flex-1 overflow-x-auto rounded-xl bg-gray-950 p-3.5 text-[11px] leading-relaxed text-emerald-300 font-mono max-h-72">
                {report.jsonLdPatch}
              </pre>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">
                      {isZh ? "一键喂给 Claude Code / Cursor 修复" : "One-Click Prompt for Claude Code / Cursor"}
                    </h3>
                    <p className="text-xs text-gray-500">
                      {isZh ? "配合开源 geo-entity-gap-audit Skill 自动落地代码修复" : "Pairs with our open-source geo-entity-gap-audit SKILL.md"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(report.agentFixPrompt[lang], "prompt")}
                    className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    {copiedPrompt ? (isZh ? "✓ 已复制" : "✓ Copied") : isZh ? "复制修复指令" : "Copy Prompt"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-xl bg-gray-50 border border-gray-200 p-3.5 text-xs leading-relaxed text-gray-700 font-mono">
                  {report.agentFixPrompt[lang]}
                </pre>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-emerald-900">
                  <p className="font-semibold">
                    {isZh ? "开源技能库 + 30 天实体修复 Sprint" : "Open-Source SKILL.md + 30-Day Entity Sprint"}
                  </p>
                  <p className="text-emerald-700 mt-0.5">
                    {isZh ? "免费安装 MIT 开源 Skill，或直接预约 Jason Zhu 交付。" : "Install MIT SKILL.md free, or book a fixed-scope Sprint."}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/${lang}/skills/geo-entity-gap-audit`}
                    className="rounded-lg bg-white border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    SKILL.md ↗
                  </Link>
                  <Link
                    href={`/${lang}/services`}
                    className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                  >
                    {isZh ? "GEO 冲刺服务" : "GEO Sprint"}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
