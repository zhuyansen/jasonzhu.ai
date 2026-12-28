import type { Metadata } from "next";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import rawData from "@/data/indexes/top50-ai-ceos-entity-2026-12.json";
import Top50CeosView, { type Top50CeosIndexData } from "./Top50CeosView";
import EntityCheckerClient from "../entity-checker/EntityCheckerClient";
import { READINESS_LATEST } from "@/lib/check-counts";

const PATH = "/geo/top50-ai-ceos";
const CSV_PATH = "/data/ai-visibility/top50-ai-ceos-entity.csv";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const isZh = rawLang !== "en";
  const lang = isZh ? "zh" : "en";
  const data = rawData as Top50CeosIndexData;

  return withSocialCards(
    {
      title: isZh
        ? `a16z Top 50 AI 公司 CEO 实体得分榜（${data.issue}）+ 免费 GEO 实体体检 — Jason Zhu GEO`
        : `a16z Top 50 Gen AI CEOs Entity Health Index (${data.issue}) + Free GEO Entity Checker — Jason Zhu GEO`,
      description: isZh
        ? `实测 a16z 全球前 50 生成式 AI 产品的 44 位 CEO 实体健康度：平均 ${data.summary.avg_score_50_products}/100，仅 ${data.summary.person_schema_pct}% 官网有 CEO Person JSON-LD，中国出海 AI CEO 均分比美国低 ${(data.summary.us_origin_avg - data.summary.cn_origin_avg).toFixed(1)} 分。内嵌 DeepSeek 免费实体体检（游客 1 次 / 登录 3 次）与 $1 实时 SERP + OpenAI 模型高级版。`
        : `Empirical GEO Entity Health Audit of all 50 a16z Top 50 Gen AI Web Products (44 unique CEOs): ${data.summary.avg_score_50_products}/100 avg, only ${data.summary.person_schema_pct}% ship CEO Person JSON-LD, ${data.summary.ai_bots_blocked_pct}% refused our AI-bot test requests. Includes live free DeepSeek Entity Checker + $1 Pro Google SERP & OpenAI model audit.`,
      alternates: {
        canonical: `${SITE_URL}/${lang}${PATH}`,
        languages: {
          zh: `${SITE_URL}/zh${PATH}`,
          en: `${SITE_URL}/en${PATH}`,
          "x-default": `${SITE_URL}/en${PATH}`,
        },
      },
    },
    rawLang
  );
}

export default async function Top50AiCeosGeoPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang: rawLang } = await params;
  const sp = await searchParams;
  const lang: "zh" | "en" = rawLang === "en" ? "en" : "zh";
  const isZh = lang === "zh";
  const data = rawData as Top50CeosIndexData;

  const getStr = (k: string) => {
    const v = sp?.[k];
    return typeof v === "string" ? v : undefined;
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Dataset",
        "@id": `${SITE_URL}/${lang}${PATH}#dataset`,
        name: data.title[lang],
        description: data.subtitle[lang],
        url: `${SITE_URL}/${lang}${PATH}`,
        datePublished: data.date,
        dateModified: data.modified ?? data.date,
        license: "https://creativecommons.org/licenses/by/4.0/",
        creator: { "@type": "Person", "@id": PERSON_ID, name: AUTHOR_NAME },
        distribution: [
          {
            "@type": "DataDownload",
            encodingFormat: "text/csv",
            contentUrl: `${SITE_URL}${CSV_PATH}`,
            name: isZh
              ? `a16z Top 50 AI 公司 CEO 实体健康度榜（${data.issue} CSV）`
              : `a16z Top 50 Gen AI CEOs Entity Health Index (${data.issue} CSV)`,
          },
        ],
        variableMeasured: [
          "Total GEO Entity Health Score (0–100 across 5 live dimensions)",
          "Entity Home Zero-JS HTML & Schema.org Person JSON-LD",
          "Google Knowledge Graph MID & Namesake Collision Risk",
          "Wikidata Q-ID, Sitelinks & Wikipedia Coverage",
          "Live AI Search Bot Access (OAI-SearchBot, PerplexityBot, Claude-SearchBot)",
          "DeepSeek Blind Parametric Entity Recall",
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isZh ? "首页" : "Home", item: `${SITE_URL}/${lang}` },
          { "@type": "ListItem", position: 2, name: "Jason Zhu GEO", item: `${SITE_URL}/${lang}/geo` },
          { "@type": "ListItem", position: 3, name: isZh ? "Top 50 AI CEO 实体榜" : "Top 50 AI CEOs Entity Index", item: `${SITE_URL}/${lang}${PATH}` },
        ],
      },
    ],
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
        <ol className="flex items-center gap-1.5 flex-wrap">
          <li>
            <Link href={`/${lang}`} className="hover:text-gray-900">
              {isZh ? "首页" : "Home"}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/${lang}/geo`} className="hover:text-gray-900">
              Jason Zhu GEO
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-gray-700 font-medium">Top 50 AI CEOs · {data.issue}</li>
        </ol>
        <div className="flex items-center gap-2">
          <a
            href="#leaderboard"
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-300"
          >
            {isZh ? "直达 Top 50 榜单 ↓" : "Jump to Top 50 Table ↓"}
          </a>
          <a
            href={CSV_PATH}
            download
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-300"
          >
            {isZh ? "下载原始 CSV ↓" : "Download CSV ↓"}
          </a>
        </div>
      </nav>

      <header className="mb-8 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          {isZh
            ? `Jason Zhu GEO · 榜单 #4（${data.issue}，不定期更新）+ 在线免费实体体检工具`
            : `Jason Zhu GEO · Index #4 (${data.issue}, updated occasionally) + Free Live Entity Checker`}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900">
          {data.title[lang]}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-3xl">
          {data.subtitle[lang]}
        </p>
        <p className="text-sm text-gray-500 max-w-3xl">
          {isZh
            ? `更新时间：${data.date} 发布${data.modified ? `，${data.modified} 更正` : ""}。这张榜不定期更新，不像另外三张榜每月重跑；下次更新会写在这里。`
            : `Updated: published ${data.date}${data.modified ? `, corrected ${data.modified}` : ""}. This index is updated occasionally, not re-run every month like the other three; the next update will be noted here.`}
        </p>
      </header>

      {/* PART 1: Interactive Free (1x Guest / 3x Logged-in DeepSeek) + $1 Pro Entity Checker */}
      <section className="mb-14">
        <EntityCheckerClient
          lang={lang}
          benchmarkAvg={data.summary.avg_score_50_products}
          returnPath={`/${lang}${PATH}`}
          initialQuery={{
            name: getStr("name"),
            company: getStr("company"),
            domain: getStr("domain"),
            alt: getStr("alt"),
            proSession: getStr("pro_session"),
          }}
        />
      </section>

      {/* PART 2: Full a16z Top 50 Gen AI Web Products CEO Entity Health Leaderboard */}
      <section id="leaderboard" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gray-200 pb-3">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
            {isZh
              ? "海外 a16z Top 50 AI 公司 CEO 实体得分完整榜单"
              : "a16z Top 50 Gen AI Web Products: Full CEO Entity Leaderboard"}
          </h2>
          <span className="text-xs font-mono text-gray-500">
            Source: {data.source_list} · Audited {data.date}
            {data.modified ? (isZh ? ` · 更正于 ${data.modified}` : ` · Corrected ${data.modified}`) : ""}
          </span>
        </div>

        <Top50CeosView data={data} lang={lang} />
      </section>

      {/* Sibling GEO Indices */}
      <section className="mt-12 pt-6 border-t border-gray-200">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          {isZh ? "Jason Zhu GEO 月度实证榜单" : "Jason Zhu GEO Monthly Indices"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href={`/${lang}/geo/payments-mor`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isZh ? "月榜 #1：AI 收款与 MoR 推荐榜" : "Index #1: AI Payments & MoR"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isZh ? "20 题 × 4 引擎 + 20 万卖家对照" : "20 prompts × 4 engines + 200k sellers"}
            </div>
          </Link>
          <Link
            href={`/${lang}/geo/ai-readiness-100`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isZh ? "月榜 #2：Top 100 AI 可读性榜" : "Index #2: AI Readiness 100"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isZh ? `100 站 × ${READINESS_LATEST.checks} 项实时 HTTP 探测` : `100 sites × ${READINESS_LATEST.checks} live HTTP probes`}
            </div>
          </Link>
          <Link
            href={`/${lang}/geo/china-ai-global`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isZh ? "月榜 #3：中国出海 AI 工具榜" : "Index #3: China Global AI Tools"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isZh ? "24 款中外 AI 产品英文推荐对照" : "24 Chinese vs Western AI tools"}
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
