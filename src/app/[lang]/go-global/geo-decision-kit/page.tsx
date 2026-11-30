import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
type Lang = "zh" | "en";
function isValidLang(v: string): v is Lang { return v === "zh" || v === "en"; }
const SITE_URL = "https://jasonzhu.ai";
import { GO_GLOBAL } from "@/lib/go-global";
import GeoDecisionKitClient from "@/components/GeoDecisionKitClient";
import Community from "../Community";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isValidLang(lang)) return {};
  const isZh = lang === "zh";
  const path = `/${lang}${GO_GLOBAL}/geo-decision-kit`;
  return {
    title: isZh
      ? "GEO 选词与品牌证据决策器：5 信号词分类 + 品牌证据加权 + AI-Proof 自测"
      : "GEO Decision Kit: 5-Signal Product vs Brand Classifier & Brand Evidence Score",
    description: isZh
      ? "1 分钟免费交互自测：用 5 信号词分类器判断该靠 SEO 工具页还是站外 PR 共现，用「提及数 × 独立性 × 时效」量化你的品牌外部证据分，并完成 AI-Proof 防替代护城河速检。"
      : "Free 1-minute interactive GEO diagnostic: classify Product vs Brand queries with 5 signals, compute your weighted Brand Evidence Score, and run a 50-point AI-Proof content moat check.",
    alternates: {
      canonical: `${SITE_URL}${path}`,
      languages: {
        zh: `${SITE_URL}/zh${GO_GLOBAL}/geo-decision-kit`,
        en: `${SITE_URL}/en${GO_GLOBAL}/geo-decision-kit`,
      },
    },
  };
}

export default async function GeoDecisionKitPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLang(lang)) notFound();
  const l: Lang = lang;
  const isZh = l === "zh";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: isZh
      ? "GEO 选词与品牌证据决策器"
      : "GEO Decision Kit: Product vs Brand Classifier & Brand Evidence Score",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any",
    url: `${SITE_URL}/${l}${GO_GLOBAL}/geo-decision-kit`,
    isAccessibleForFree: true,
    creator: { "@id": `${SITE_URL}/#person` },
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="text-xs text-gray-500 mb-6 flex flex-wrap items-center gap-1.5">
        <Link href={`/${l}${GO_GLOBAL}`} className="hover:underline">
          {isZh ? "出海路线图" : "Going Global"}
        </Link>
        <span>/</span>
        <Link href={`/${l}${GO_GLOBAL}/agent-protocol-stack`} className="hover:underline">
          {isZh ? "六层 Agent 协议栈" : "6-Layer Agent Stack"}
        </Link>
        <span>/</span>
        <span className="text-gray-900 font-medium">
          {isZh ? "GEO 选词与品牌证据决策器" : "GEO Decision Kit"}
        </span>
      </nav>

      <header className="mb-8 space-y-3">
        <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
          {isZh ? "免费交互自测 · 支持 WebMCP 浏览器 Agent 直接调用" : "Free Interactive Tool · WebMCP-Ready"}
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
          {isZh
            ? "GEO 选词与品牌证据决策器"
            : "GEO Decision Kit: Product vs Brand Classifier & Brand Evidence Score"}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
          {isZh
            ? "技术协议栈（L0–L6）解决的是「可访问性（Accessibility）」，而决定大模型推不推荐你的另一半是「选对战场」和「站外独立证据（Authority）」。用下面两个 1 分钟交互工具，把 Eli Schwartz《Product-Led SEO / AEO》与我们的出海 GEO 体系直接变成可算分的行动指令。"
            : "The L0–L6 protocol stack solves Accessibility; winning AI recommendations also requires picking the right battlefield and building off-site Authority. Score your queries, third-party evidence, and AI-proof moat in 60 seconds."}
        </p>
      </header>

      <GeoDecisionKitClient lang={l} />

      {/* 90-Second Post-Click Bridge + Reddit Guardrail Summary */}
      <section className="mt-10 rounded-2xl border border-gray-200 bg-gray-50 p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-gray-900">
          {isZh
            ? "闭环最后一块拼图：点击后 90 秒承接 & Reddit 反垃圾红线"
            : "Closing the Loop: 90-Second Landing Continuity & Reddit Anti-Spam Guardrail"}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-gray-700 leading-relaxed">
          <div className="rounded-xl bg-white border border-gray-200 p-4 space-y-1.5">
            <p className="font-bold text-gray-900">
              {isZh ? "1. 90 秒着陆连续性（Landing Continuity）" : "1. 90-Second Landing Continuity"}
            </p>
            <p>
              {isZh
                ? "AI 给你带进来的访客刚读完一半答案：绝不要把人丢进泛泛的首页或强弹注册墙，而是在首屏直接给出数据表/计算器/下一问（Follow-up）桥接，90 秒内让访客完成验证或试用。"
                : "Visitors arriving from an AI citation already have context: skip generic brochure homepages and forced demo gates—deliver the table, calculator, or follow-up answer within 90 seconds."}
            </p>
          </div>
          <div className="rounded-xl bg-white border border-gray-200 p-4 space-y-1.5">
            <p className="font-bold text-gray-900">
              {isZh ? "2. 站外社区红线（Reddit 风险分 ≤ 30）" : "2. Community Guardrail (Reddit Spam Score ≤ 30)"}
            </p>
            <p>
              {isZh
                ? "做站外共现时，绝不用新号（<90 天）发硬广、绝不贴带 UTM 销售页直链、绝不 1 小时群发 >3 个板块、绝不找小号互赞——否则不仅封号，还会在 LLM 训练语料里留下负向信任标签。"
                : "When building off-site co-citation, avoid new accounts (<90d), tracked sales links, posting to >3 subreddits/hour, or upvote rings—getting called out poisons both community trust and LLM sentiment."}
            </p>
          </div>
        </div>
      </section>

      <div className="mt-8">
        <Community lang={l} />
      </div>

      <p className="mt-6 text-sm text-gray-600 flex flex-wrap gap-4">
        <Link href={`/${l}${GO_GLOBAL}/agent-protocol-stack`} className="text-blue-600 hover:underline">
          {isZh ? "← 六层 Agent 友好协议栈" : "← 6-Layer Agent Protocol Stack"}
        </Link>
        <Link href={`/${l}${GO_GLOBAL}/ai-readiness`} className="text-blue-600 hover:underline">
          {isZh ? "AI 网站急诊室 →" : "AI Readiness Clinic →"}
        </Link>
        <Link href={`/${l}/blog/product-led-seo-to-product-led-geo-2026`} className="text-blue-600 hover:underline">
          {isZh ? "《Product-Led SEO → Product-Led GEO》完整复盘 →" : "Product-Led SEO → Product-Led GEO Review →"}
        </Link>
      </p>
    </div>
  );
}
