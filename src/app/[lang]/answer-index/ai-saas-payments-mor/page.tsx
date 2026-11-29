import type { Metadata } from "next";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import indexData from "@/data/indexes/payments-mor-2026-11.json";
import AnswerIndexView, { type AnswerIndexData } from "./AnswerIndexView";

const PATH = "/answer-index/ai-saas-payments-mor";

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
        ? `独立开发 / AI SaaS 收款与 MoR 平台英文 AI 推荐月榜（${data.issue}）`
        : `AI SaaS Payments & MoR Answer Index (${data.issue}) — ChatGPT, Perplexity, Gemini & AI Mode`,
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

export default async function PaymentsMorAnswerIndexPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: "zh" | "en" = rawLang === "en" ? "en" : "zh";
  const isZh = lang === "zh";
  const data = indexData as AnswerIndexData;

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
            name: isZh ? "出海专题" : "Going Global",
            item: `${SITE_URL}/${lang}/go-global`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: isZh ? "AI 收款与 MoR 推荐月榜" : "AI SaaS Payments & MoR Answer Index",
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

      {/* 极简面包屑 */}
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-400">
        <ol className="flex items-center gap-1 flex-wrap">
          <li>
            <Link href={`/${lang}`} className="hover:text-gray-600">
              {isZh ? "首页" : "Home"}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/${lang}/go-global`} className="hover:text-gray-600">
              {isZh ? "出海专题" : "Going global"}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-gray-600">
            {isZh ? `Answer Index · ${data.issue}` : `Answer Index · ${data.issue}`}
          </li>
        </ol>
      </nav>

      {/* 极简标题区 */}
      <header className="mb-10">
        <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 mb-2">
          {isZh
            ? `AI 推荐月榜 · 第 1 期（${data.issue}）`
            : `Monthly Answer Index · Issue #1 (${data.issue})`}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900 mb-3">
          {data.title[lang]}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-2xl">
          {data.subtitle[lang]}
        </p>
      </header>

      <AnswerIndexView data={data} lang={lang} />
    </div>
  );
}
