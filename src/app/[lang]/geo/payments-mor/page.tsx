import type { Metadata } from "next";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
// 最新一期（每月任务覆盖 payments-mor-latest.json，按期存档的是 payments-mor-YYYY-MM.json）
import indexData from "@/data/indexes/payments-mor-latest.json";
// 往期（每月任务往里追加一期），页面上的「往期对比」用它
import historyData from "@/data/indexes/payments-mor-history.json";
import AnswerIndexView, { type AnswerIndexData } from "./AnswerIndexView";
import type { IndexHistory } from "./IndexHistoryTable";
import AnswerIndexB2BBar from "@/components/AnswerIndexB2BBar";
import { CLINIC_CHECKS, READINESS_LATEST } from "@/lib/check-counts";

const PATH = "/geo/payments-mor";
const CSV_PATH = "/data/ai-visibility/payments-mor.csv";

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
  const data = indexData as AnswerIndexData;

  return withSocialCards(
    {
      title: isZh
        ? `独立开发 / AI SaaS 收款与 MoR 平台英文 AI 推荐月榜（${data.issue}）— Jason Zhu GEO`
        : `AI SaaS Payments & MoR Answer Index (${data.issue}) — Jason Zhu GEO`,
      description: isZh
        ? `${data.methodology.total_valid_answers} 份实时英文 AI 回答实测：Stripe、Paddle、Lemon Squeezy、Polar、Creem、Dodo Payments 在四大 AI 中的推荐率，叠加 20 万条真实收款链接与 $20 实测费率对比。`
        : `${data.methodology.total_valid_answers} live AI answers across ChatGPT, Perplexity, Gemini, and Google AI Mode ranking Stripe, Paddle, Lemon Squeezy, Polar, Creem, and Dodo Payments — compared with 200k real checkout links and $20 subscription fees.`,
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

export default async function PaymentsMorGeoPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: "zh" | "en" = rawLang === "en" ? "en" : "zh";
  const isZh = lang === "zh";
  const data = indexData as AnswerIndexData;
  const history = historyData as IndexHistory;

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
              ? `AI SaaS 收款与 MoR 推荐月榜（${data.issue} CSV）`
              : `AI SaaS Payments & MoR Answer Index (${data.issue} CSV)`,
          },
        ],
        variableMeasured: [
          "AI Presence % across ChatGPT, Perplexity, Gemini, and Google AI Mode",
          "AI Shortlisted Recommendation %",
          "Share of Voice %",
          "Real Indie Seller Checkout Adoption (200k checkout links)",
          "Itemized Fee on $20 Cross-Border SaaS Subscription",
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
            name: isZh ? "AI 收款与 MoR 推荐月榜" : "Payments & MoR Answer Index",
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

      {/* Breadcrumb */}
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
          <li className="text-gray-700 font-medium">
            {isZh ? `收款与 MoR 月榜 · ${data.issue}` : `Payments & MoR · ${data.issue}`}
          </li>
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          {history.issues.length > 1 && (
            <a
              href="#history"
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-300"
            >
              {isZh
                ? `往期对比（${history.issues.map((i) => i.issue).join(" / ")}）↓`
                : `Past issues (${history.issues.map((i) => i.issue).join(" / ")}) ↓`}
            </a>
          )}
          <a
            href={CSV_PATH}
            download
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-300"
          >
            {isZh ? "下载原始 CSV (CC BY 4.0) ↓" : "Download CSV (CC BY 4.0) ↓"}
          </a>
        </div>
      </nav>

      {/* Header */}
      <header className="mb-10">
        <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 mb-2">
          {isZh
            ? `Jason Zhu GEO · 月榜 #1（${data.issue}）`
            : `Jason Zhu GEO · Index #1 (${data.issue})`}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900 mb-3">
          {data.title[lang]}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-2xl">
          {data.subtitle[lang]}
        </p>
      </header>

      <AnswerIndexB2BBar lang={lang} indexLabel={{ zh: "收款与 MoR 四引擎月榜", en: "Payments & MoR Answer Index" }} />

      <AnswerIndexView data={data} lang={lang} history={history} clinicChecks={CLINIC_CHECKS} />

      {/* Sibling GEO Indices */}
      <section className="mt-12 pt-6 border-t border-gray-200">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          {isZh ? "Jason Zhu GEO 其他月度实证榜单" : "More Jason Zhu GEO Monthly Indices"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            href={`/${lang}/geo/ai-readiness-100`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isZh ? "月榜 #2：Top 100 AI SaaS 可读性实测" : "Index #2: Top 100 AI SaaS Readiness"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isZh ? `100 个第三方知名域名 · ${READINESS_LATEST.checks} 项真实 HTTP 探测` : `100 third-party domains · ${READINESS_LATEST.checks} live HTTP checks`}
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
