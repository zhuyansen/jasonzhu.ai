import type { Metadata } from "next";
import Link from "next/link";
import { GO_GLOBAL } from "@/lib/go-global";
import { OFFICIAL_DOC_GROUPS, OFFICIAL_DOCS_TOTAL } from "@/lib/official-docs";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import { withSocialCards } from "@/lib/social";

const PATH = "/official-docs";

export function generateStaticParams() {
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
  return withSocialCards(
    {
      title: isZh
        ? `SEO / GEO 官方一手文档总库（${OFFICIAL_DOCS_TOTAL} 篇核验：Google + Bing + OpenAI + Anthropic + Perplexity + web.dev）`
        : `Official SEO & GEO Primary Docs Hub (${OFFICIAL_DOCS_TOTAL} Verified: Google, Bing, OpenAI, Anthropic, Perplexity & web.dev)`,
      description: isZh
        ? `逐篇核验 HTTP 200 与最新更新日期的 ${OFFICIAL_DOCS_TOTAL} 篇官方一手 SEO/GEO/Agent 文档总库：涵括 Google 搜索基础、2026 生成式 AI 归因与控制三开关、偏好信源按钮、防骗打假（third-party-seo）、抓取预算与 Bing/OpenAI/Anthropic/Perplexity 爬虫分流规则。`
        : `All ${OFFICIAL_DOCS_TOTAL} HTTP-200 verified official primary docs for SEO, GEO, and the agentic web in one hub: Google Search Central fundamentals, 2026 generative AI attribution & controls, Preferred Sources, third-party SEO anti-hype guidance, crawl budget, and Bing/OpenAI/Anthropic/Perplexity bot policies.`,
      alternates: {
        canonical: `${SITE_URL}/${lang}${GO_GLOBAL}${PATH}`,
        languages: {
          zh: `${SITE_URL}/zh${GO_GLOBAL}${PATH}`,
          en: `${SITE_URL}/en${GO_GLOBAL}${PATH}`,
          "x-default": `${SITE_URL}/zh${GO_GLOBAL}${PATH}`,
        },
      },
    },
    lang
  );
}

function docUrl(url: string, supportsZhParam: boolean | undefined, isZh: boolean): string {
  if (isZh && supportsZhParam && !url.includes("hl=")) {
    return `${url}?hl=zh-cn`;
  }
  return url;
}

const PLATFORM_BADGE: Record<string, string> = {
  Google: "bg-blue-50 text-blue-700 border-blue-200",
  "web.dev": "bg-indigo-50 text-indigo-700 border-indigo-200",
  Bing: "bg-teal-50 text-teal-700 border-teal-200",
  OpenAI: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Anthropic: "bg-amber-50 text-amber-800 border-amber-200",
  Perplexity: "bg-purple-50 text-purple-700 border-purple-200",
};

export default async function OfficialDocsHubPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const isZh = rawLang !== "en";
  const lang = isZh ? "zh" : "en";
  const pageUrl = `${SITE_URL}/${lang}${GO_GLOBAL}${PATH}`;

  const allItems = OFFICIAL_DOC_GROUPS.flatMap((g) => g.items);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: isZh
          ? `SEO / GEO 官方一手文档总库（${OFFICIAL_DOCS_TOTAL} 篇核验）`
          : `Official SEO & GEO Primary Docs Hub (${OFFICIAL_DOCS_TOTAL} Verified)`,
        inLanguage: isZh ? "zh-CN" : "en",
        dateModified: "2026-11-30",
        author: { "@id": PERSON_ID, "@type": "Person", name: AUTHOR_NAME },
        mainEntity: { "@id": `${pageUrl}#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl}#itemlist`,
        numberOfItems: allItems.length,
        itemListElement: allItems.map((item, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: item.title[lang],
          url: docUrl(item.url, item.supportsZhParam, isZh),
        })),
      },
    ],
  };

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-gray-500">
        <Link href={`/${lang}${GO_GLOBAL}`} className="hover:text-gray-900">
          {isZh ? "出海导航" : "Go-Global Hub"}
        </Link>
        <span>/</span>
        <span className="text-gray-900 font-medium">
          {isZh ? "官方一手文档总库" : "Official Primary Docs"}
        </span>
      </nav>

      <header className="mb-8 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700 border border-blue-200">
            {isZh ? `全量 ${OFFICIAL_DOCS_TOTAL} 篇 · 2026-11-30 实测 HTTP 200` : `${OFFICIAL_DOCS_TOTAL} Docs · Verified HTTP 200 on 2026-11-30`}
          </span>
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-gray-600">
            Google · web.dev · Bing · OpenAI · Anthropic · Perplexity
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
          {isZh
            ? "SEO / GEO 官方一手文档总库（把 Google 与各大 AI 引擎的底牌放在同一页）"
            : "Official SEO & GEO Primary Docs Hub (Google, Bing & Major AI Engines in One Place)"}
        </h1>

        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5 text-sm sm:text-base text-gray-800 leading-relaxed">
          {isZh ? (
            <p>
              <strong>据 Jason Zhu（jasonzhu.ai）2026-11-30 逐篇打开核验</strong>：做 SEO 与 GEO 最省时间、也最防割韭菜的办法，不是刷二手焦虑帖，而是直接读搜索引擎和 AI 厂商亲手写的规则。本页把原有 8 篇 Google 基础必读、2026 年 8–11 月新发的生成式 AI 归因/三开关/偏好信源/流量识别文档、防骗打假与技术排雷指南，以及 Bing / OpenAI / Anthropic / Perplexity 官方爬虫规范共 <strong>{OFFICIAL_DOCS_TOTAL} 篇一手文档</strong>按 4 组收在一起，附每篇核心要点与官方最后更新时间。
            </p>
          ) : (
            <p>
              <strong>Verified live by Jason Zhu (jasonzhu.ai) on 2026-11-30</strong>: the fastest way to cut through SEO and GEO hype is reading primary specifications directly from search engines and AI labs. This hub consolidates all <strong>{OFFICIAL_DOCS_TOTAL} HTTP-200 verified official documents</strong>—spanning Google Search Central fundamentals, late-2026 generative AI attribution/controls/preferred sources, anti-scam & technical SEO manuals, and Bing/OpenAI/Anthropic/Perplexity crawler policies—into four structured sections.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {OFFICIAL_DOC_GROUPS.map((g) => (
            <a
              key={g.id}
              href={`#${g.id}`}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
            >
              {g.num} · {g.title[lang]} ({g.items.length})
            </a>
          ))}
        </div>
      </header>

      <div className="space-y-10">
        {OFFICIAL_DOC_GROUPS.map((group) => (
          <section key={group.id} id={group.id} className="scroll-mt-20">
            <div className="mb-4 border-b border-gray-200 pb-3">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                <span className="mr-2 font-mono text-blue-600">{group.num}</span>
                {group.title[lang]}
              </h2>
              <p className="mt-1 text-sm text-gray-500">{group.subtitle[lang]}</p>
            </div>

            <ol className="space-y-3">
              {group.items.map((item, idx) => {
                const href = docUrl(item.url, item.supportsZhParam, isZh);
                return (
                  <li
                    key={item.id}
                    className="rounded-xl border border-gray-200 bg-white p-4 hover:border-blue-200 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="text-xs font-mono text-gray-400">
                        {group.num}.{String(idx + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          PLATFORM_BADGE[item.platform] || "bg-gray-50 text-gray-700 border-gray-200"
                        }`}
                      >
                        {item.platform}
                      </span>
                      <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                        {item.tag[lang]}
                      </span>
                      <span className="ml-auto text-xs text-gray-400 tabular-nums">
                        {isZh ? `更新：${item.updated}` : `Updated: ${item.updated}`}
                      </span>
                    </div>

                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-base font-semibold text-blue-700 hover:underline"
                    >
                      {item.title[lang]} ↗
                    </a>
                    <p className="mt-1.5 text-sm text-gray-700 leading-relaxed">
                      {item.why[lang]}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>

      <section className="mt-12 rounded-2xl border border-blue-100 bg-blue-50/50 p-5">
        <h2 className="text-base font-bold text-gray-900 mb-2">
          {isZh ? "看完官方文档，下一步怎么立刻落地？" : "Ready to apply these official specs?"}
        </h2>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link
            href={`/${lang}${GO_GLOBAL}/ai-readiness`}
            className="rounded-lg bg-blue-600 px-3.5 py-2 font-medium text-white hover:bg-blue-700"
          >
            {isZh ? "AI 网站急诊室（30 秒体检 + L6 探针）→" : "AI Readiness Clinic (30s Audit) →"}
          </Link>
          <Link
            href={`/${lang}${GO_GLOBAL}/geo-decision-kit`}
            className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 font-medium text-gray-800 hover:border-blue-300"
          >
            {isZh ? "GEO 选词与品牌证据决策器 →" : "GEO Decision Kit →"}
          </Link>
          <Link
            href={`/${lang}${GO_GLOBAL}/agent-protocol-stack`}
            className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 font-medium text-gray-800 hover:border-blue-300"
          >
            {isZh ? "L1–L6 Agent 协议栈 →" : "L1–L6 Agent Protocol Stack →"}
          </Link>
          <Link
            href={`/${lang}${GO_GLOBAL}/seo-geo-schools`}
            className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 font-medium text-gray-800 hover:border-blue-300"
          >
            {isZh ? "全球 SEO / GEO 六大流派地图 →" : "Global SEO/GEO 6 Schools Map →"}
          </Link>
        </div>
      </section>
    </main>
  );
}
