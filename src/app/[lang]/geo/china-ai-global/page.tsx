import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import rawLeaderboard from "@/generated/ai-visibility-leaderboard.json";
import LeaderboardClient, { type Lang, type LeaderboardData } from "../LeaderboardClient";
import { CLINIC_CHECKS, READINESS_LATEST } from "@/lib/check-counts";

const PATH = "/geo/china-ai-global";
const ALL_BOARDS = (rawLeaderboard.boards || []) as LeaderboardData[];

export async function generateStaticParams() {
  return [{ lang: "zh" }, { lang: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang: Lang = rawLang === "en" ? "en" : "zh";
  const isEn = lang === "en";
  const board = ALL_BOARDS.find((b) => b.id === "china-ai-global");
  if (!board) return {};
  const title = isEn
    ? `${board.title_en} (${board.period}) — Jason Zhu GEO`
    : `${board.title_zh}（${board.period}）— Jason Zhu GEO`;
  const desc = isEn ? board.subtitle_en : board.subtitle_zh;

  return withSocialCards(
    {
      title,
      description: desc,
      alternates: {
        canonical: `${SITE_URL}/${lang}${PATH}`,
        languages: {
          zh: `${SITE_URL}/zh${PATH}`,
          en: `${SITE_URL}/en${PATH}`,
          "x-default": `${SITE_URL}/en${PATH}`,
        },
      },
    },
    lang
  );
}

export default async function ChinaAiGlobalGeoPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: Lang = rawLang === "en" ? "en" : "zh";
  const isEn = lang === "en";
  const board = ALL_BOARDS.find((b) => b.id === "china-ai-global");
  if (!board) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Dataset",
        "@id": `${SITE_URL}/${lang}${PATH}#dataset`,
        name: isEn ? board.title_en : board.title_zh,
        description: isEn ? board.subtitle_en : board.subtitle_zh,
        url: `${SITE_URL}/${lang}${PATH}`,
        license: "https://creativecommons.org/licenses/by/4.0/",
        creator: { "@type": "Person", "@id": PERSON_ID, name: AUTHOR_NAME },
        // generated_at 是哪张榜一更新就变；另一张榜发布时这页的数据没变，不能跟着改日期
        dateModified: board.updated_at || rawLeaderboard.generated_at,
        distribution: [
          {
            "@type": "DataDownload",
            encodingFormat: "text/csv",
            contentUrl: `${SITE_URL}${board.csv_path}`,
            name: isEn
              ? `${board.title_en} (${board.period} CSV)`
              : `${board.title_zh}（${board.period} CSV）`,
          },
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: isEn ? "Home" : "首页",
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
            name: isEn ? "China-Originated Global AI Tools" : "中国出海 AI 工具月榜",
            item: `${SITE_URL}/${lang}${PATH}`,
          },
        ],
      },
    ],
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-6 flex flex-wrap items-center gap-1.5">
        <Link href={`/${lang}`} className="hover:text-gray-900">
          {isEn ? "Home" : "首页"}
        </Link>
        <span>/</span>
        <Link href={`/${lang}/geo`} className="hover:text-gray-900">
          Jason Zhu GEO
        </Link>
        <span>/</span>
        <span className="text-gray-700 font-medium">
          {isEn ? `China AI Global · ${board.period}` : `中国出海 AI 工具 · ${board.period}`}
        </span>
        <span>·</span>
        <span className="font-mono text-emerald-700">CC BY 4.0</span>
      </nav>

      {/* Header */}
      <header className="mb-8 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          {isEn ? `Jason Zhu GEO · Index #3 (${board.period})` : `Jason Zhu GEO · 月榜 #3（${board.period}）`}
        </p>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-gray-900">
          {isEn ? board.title_en : board.title_zh}
        </h1>
        <p className="text-gray-600 leading-relaxed max-w-3xl">
          {isEn ? board.subtitle_en : board.subtitle_zh}
        </p>
      </header>

      <LeaderboardClient board={board} lang={lang} clinicChecks={CLINIC_CHECKS} />

      {/* Methodology & Restraint Guardrails */}
      <section className="mt-10 rounded-xl border border-gray-200 bg-gray-50 p-6 space-y-3 text-xs sm:text-sm text-gray-600 leading-relaxed">
        <h2 className="text-base font-bold text-gray-900">
          {isEn ? "Methodology & Anti-Hype Guardrails" : "统计口径与反忽悠护栏"}
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-gray-900">
              {isEn ? "Multi-Round Aggregation:" : "多轮合并抗噪："}
            </strong>{" "}
            {isEn
              ? "Single-run AI answers can shift 50–60% between runs. We repeat the same frozen buyer prompts across multiple rounds and publish Wilson 95% CI alongside min–max round spread."
              : "单次问 AI 波动高达 50%–60%。本榜对同一批冻结买方题做多轮重复采样，同时公开 Wilson 95% 置信区间与跨轮最小–最大区间。"}
          </li>
          <li>
            <strong className="text-gray-900">
              {isEn ? "Strict Entity & Domain Matching:" : "严格实体与官网直引统计："}
            </strong>{" "}
            {isEn
              ? "Brand mentions use strict token boundaries, and direct official-domain citations are tracked separately from third-party listicle mentions."
              : "品牌提及采用严格词边界匹配，并将「文本提及率」「首位推荐率」与「官网直引率」分开统计。"}
          </li>
          <li>
            <strong className="text-gray-900">
              {isEn ? "Zero Paid Placements:" : "零付费位与克制原则："}
            </strong>{" "}
            {isEn
              ? "No vendor can pay to be added, boosted, or removed; affiliated properties are explicitly disclosed and excluded from #1 self-ranking."
              : "不接受任何付费上榜或加权；任何关联站点均明示披露，绝不把自己排第一。"}
          </li>
        </ul>
      </section>

      {/* Sibling GEO Indices */}
      <section className="mt-8 pt-6 border-t border-gray-200">
        <div className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          {isEn ? "More Jason Zhu GEO Monthly Indices" : "Jason Zhu GEO 其他月度实证榜单"}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            href={`/${lang}/geo/payments-mor`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isEn ? "Index #1: AI SaaS Payments & MoR Answer Index" : "月榜 #1：AI 收款与 MoR 四引擎推荐榜"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isEn ? "20 prompts × 4 engines · 151 live answers + 200k seller overlay" : "20 题 × 4 引擎 · 151 份实时回答 + 20 万卖家对照"}
            </div>
          </Link>
          <Link
            href={`/${lang}/geo/ai-readiness-100`}
            className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
          >
            <div className="font-semibold text-sm text-gray-900">
              {isEn ? "Index #2: Top 100 AI SaaS Readiness" : "月榜 #2：Top 100 AI SaaS 可读性实测"}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {isEn ? `100 third-party domains · ${READINESS_LATEST.checks} live HTTP checks` : `100 个第三方知名域名 · ${READINESS_LATEST.checks} 项真实 HTTP 探测`}
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
