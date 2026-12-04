import type { Metadata } from "next";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import top50Data from "@/data/indexes/top50-ai-ceos-entity-2026-12.json";
import EntityCheckerClient from "./EntityCheckerClient";

const PATH = "/geo/entity-checker";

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
        ? "免费创始人与品牌 GEO 实体体检工具（DeepSeek 免费版 + $1 实时 SERP / ChatGPT 深度版）— Jason Zhu GEO"
        : "Free Founder & Brand GEO Entity Checker (DeepSeek Free + $1 Live SERP & ChatGPT Pro) — Jason Zhu GEO",
      description: isZh
        ? "未登录免费体验 1 次、登录立享 3 次免费 DeepSeek 实体体检（含零 JS JSON-LD、Wikidata、AI 爬虫与一键补丁）；$1 升级高级版解锁实时 Google SERP 前10、知识面板与 ChatGPT 联网 vs 无联网参数记忆实测。"
        : "1 free guest run or 3 free signed-in runs powered by DeepSeek + live Wikidata, zero-JS JSON-LD & AI bot probes. Upgrade for $1 to unlock live Google SERP Top-10, Knowledge Panel, and ChatGPT Web Search vs Parametric Memory delta.",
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

export default async function GeoEntityCheckerPage({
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

  const getStr = (k: string) => {
    const v = sp?.[k];
    return typeof v === "string" ? v : undefined;
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/${lang}${PATH}#app`,
        name: isZh ? "Jason Zhu GEO 实体健康度体检工具" : "Jason Zhu GEO Entity Health Checker",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: `${SITE_URL}/${lang}${PATH}`,
        author: { "@type": "Person", "@id": PERSON_ID, name: AUTHOR_NAME },
        offers: [
          { "@type": "Offer", price: "0", priceCurrency: "USD", name: "Free Tier (DeepSeek + Live HTTP/Wikidata)" },
          { "@type": "Offer", price: "1.00", priceCurrency: "USD", name: "Pro Multi-Engine Audit (Live Google SERP + ChatGPT Web vs Parametric)" },
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isZh ? "首页" : "Home", item: `${SITE_URL}/${lang}` },
          { "@type": "ListItem", position: 2, name: "Jason Zhu GEO", item: `${SITE_URL}/${lang}/geo` },
          { "@type": "ListItem", position: 3, name: isZh ? "GEO 实体体检工具" : "GEO Entity Checker", item: `${SITE_URL}/${lang}${PATH}` },
        ],
      },
    ],
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 md:py-14">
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
          <li className="text-gray-700 font-medium">{isZh ? "GEO 实体体检工具" : "GEO Entity Checker"}</li>
        </ol>
        <Link
          href={`/${lang}/geo/top50-ai-ceos`}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
        >
          {isZh ? "查看 a16z Top 50 AI CEO 实体得分榜 →" : "View a16z Top 50 AI CEOs Index →"}
        </Link>
      </nav>

      <header className="mb-8 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          {isZh ? "FREE DEEPSEEK TIER · $1 PRO LIVE SERP + CHATGPT" : "FREE DEEPSEEK TIER · $1 PRO LIVE SERP + CHATGPT"}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900">
          {isZh ? "创始人与品牌 GEO 实体健康度体检" : "Founder & Brand GEO Entity Health Checker"}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-3xl">
          {isZh
            ? "基于开源 geo-entity-gap-audit 技能：未登录可免费体验 1 次、登录后免费体验 3 次（DeepSeek 无联网盲测 + Wikidata + 零 JS JSON-LD + AI 爬虫实测 + 一键 JSON-LD 补丁）；升级 $1 解锁实时 Google SERP 前10、知识面板与 ChatGPT 联网召回 vs 无联网参数记忆双通道实测。"
            : "Powered by our open-source geo-entity-gap-audit skill: 1 free guest audit or 3 free signed-in audits (DeepSeek blind recall + Wikidata + zero-JS JSON-LD + AI bot probes + copy-paste patch). Unlock $1 Pro for live Google SERP Top-10, Knowledge Panel, and ChatGPT Web Search vs No-Web Parametric Memory."}
        </p>
      </header>

      <EntityCheckerClient
        lang={lang}
        benchmarkAvg={top50Data.summary.avg_score_50_products}
        returnPath={`/${lang}${PATH}`}
        initialQuery={{
          name: getStr("name"),
          company: getStr("company"),
          domain: getStr("domain"),
          alt: getStr("alt"),
          proSession: getStr("pro_session"),
        }}
      />
    </div>
  );
}
