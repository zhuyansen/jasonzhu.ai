import type { Metadata } from "next";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
// 最新一期（run_readiness_100.mjs --latest-json 覆盖），按期存档的是 ai-readiness-100-YYYY-MM.json；往期表读 -history.json
import indexData from "@/data/indexes/ai-readiness-100-latest.json";
import historyData from "@/data/indexes/ai-readiness-100-history.json";
import ReadinessIndexView, { type ReadinessIndexData } from "./ReadinessIndexView";
import type { ReadinessHistory } from "./ReadinessHistoryTable";
import AnswerIndexB2BBar from "@/components/AnswerIndexB2BBar";

const PATH = "/geo/ai-readiness-100";
const CSV_PATH = "/data/ai-visibility/ai-readiness-100.csv";

export async function generateStaticParams() {
  return [{ lang: "zh" }, { lang: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const isZh = rawLang !== "en";
  const lang = isZh ? "zh" : "en";
  const data = indexData as ReadinessIndexData;

  return withSocialCards(
    {
      title: isZh
        ? `Top 100 AI SaaS 与开发工具「AI 可读性」月榜（${data.issue}）— Jason Zhu GEO`
        : `Top 100 AI SaaS & Dev Tools AI Readiness Index (${data.issue}) — Jason Zhu GEO`,
      description: isZh
        ? `${data.methodology.checks_total} 项真实 HTTP 探测 ${data.methodology.total_sites_ok} 个第三方知名 AI 产品、MoR 收款、开发基建、MCP 目录与 GEO 工具站：平均总分 ${data.summary.avg_score}/100，${data.summary.llms_txt_passed_pct}% 已上线 /llms.txt，${data.summary.ai_crawlers_blocked_pct}% ${data.methodology.scoring_version === 2 ? "在 robots.txt 里挡了 AI 搜索爬虫" : "封禁 AI 爬虫"}。`
        : `Live ${data.methodology.checks_total}-check HTTP audit of ${data.methodology.total_sites_ok} third-party AI apps, payment platforms, dev infra, MCP directories, and GEO tools: ${data.summary.avg_score}/100 avg score, ${data.summary.llms_txt_passed_pct}% shipping /llms.txt, ${data.summary.ai_crawlers_blocked_pct}% ${data.methodology.scoring_version === 2 ? "keeping AI search crawlers out in robots.txt" : "blocking AI bots"}.`,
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

export default async function AiReadiness100GeoPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: "zh" | "en" = rawLang === "en" ? "en" : "zh";
  const isZh = lang === "zh";
  const data = indexData as ReadinessIndexData;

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
        dateModified: data.date,
        license: "https://creativecommons.org/licenses/by/4.0/",
        creator: {
          "@type": "Person",
          "@id": PERSON_ID,
          name: AUTHOR_NAME,
        },
        distribution: [
          {
            "@type": "DataDownload",
            encodingFormat: "text/csv",
            contentUrl: `${SITE_URL}${CSV_PATH}`,
            name: isZh
              ? `Top 100 AI SaaS 可读性月榜（${data.issue} CSV）`
              : `Top 100 AI SaaS Readiness Index (${data.issue} CSV)`,
          },
        ],
        variableMeasured: [
          `Total AI Readiness Score (0–100 across ${data.methodology.checks_total} live HTTP checks)`,
          `Core AI Search Score (0–100 across ${data.methodology.core_checks} core checks)`,
          "Experimental Agent Protocol Score (0–17 across llms.txt, WebMCP, MCP Server Card)",
          "AI Crawler Access & WAF Bot Detection",
          "Zero-JS HTML Readability & Schema.org JSON-LD",
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: isZh ? "首页" : "Home",
            item: `${SITE_URL}/${lang}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Jason Zhu GEO",
            item: `${SITE_URL}/${lang}/geo`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: isZh ? "Top 100 AI 可读性月榜" : "AI Readiness 100",
            item: `${SITE_URL}/${lang}${PATH}`,
          },
        ],
      },
    ],
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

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
          <li className="text-gray-700 font-medium">AI Readiness 100 · {data.issue}</li>
        </ol>
        <a
          href={CSV_PATH}
          download
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-300"
        >
          {isZh ? "下载原始 CSV (CC BY 4.0) ↓" : "Download CSV (CC BY 4.0) ↓"}
        </a>
      </nav>

      <header className="mb-10">
        <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 mb-2">
          {isZh
            ? `Jason Zhu GEO · 月榜 #2（${data.issue}）`
            : `Jason Zhu GEO · Index #2 (${data.issue})`}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900 mb-3">
          {data.title[lang]}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-2xl">
          {data.subtitle[lang]}
        </p>
      </header>

      <AnswerIndexB2BBar lang={lang} indexLabel={{ zh: "Top 100 AI SaaS 可读性月榜", en: "AI Readiness 100 Index" }} />

      <ReadinessIndexView data={data} lang={lang} history={historyData as ReadinessHistory} />

      {/* Sibling GEO Indices */}
      <section className="mt-12 pt-6 border-t border-gray-200">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          {isZh ? "Jason Zhu GEO 其他月度实证榜单" : "More Jason Zhu GEO Monthly Indices"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            href={`/${lang}/geo/payments-mor`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isZh ? "月榜 #1：AI 收款与 MoR 四引擎推荐榜" : "Index #1: AI SaaS Payments & MoR Answer Index"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isZh ? "20 题 × 4 引擎 · 151 份实时回答 + 20 万卖家对照" : "20 prompts × 4 engines · 151 live answers + 200k seller overlay"}
            </div>
          </Link>
          <Link
            href={`/${lang}/geo/china-ai-global`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isZh ? "月榜 #3：中国出海 AI 工具英文推荐榜" : "Index #3: China-Originated Global AI Tools"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isZh ? "20 道英文买方题 · 24 款中外 AI 产品对照" : "20 English prompts · 24 Chinese vs Western AI tools"}
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
