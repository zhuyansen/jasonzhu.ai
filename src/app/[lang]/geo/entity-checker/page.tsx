import type { Metadata } from "next";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import top50Data from "@/data/indexes/top50-ai-ceos-entity-2026-12.json";
import YouTubeFacade from "@/components/YouTubeFacade";
import { ENTITY_AUDIT_VIDEO, clock, videoObjectLd, watchUrl } from "@/lib/videos";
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
        ? "免费创始人 / CEO GEO 实体体检工具（DeepSeek 免费版 + $1 实时 SERP / OpenAI 模型深度版）— Jason Zhu GEO"
        : "Free Founder & CEO GEO Entity Checker (DeepSeek Free + $1 Live SERP & OpenAI Pro) — Jason Zhu GEO",
      description: isZh
        ? "未登录免费体验 1 次，留邮箱或登录再享 3 次免费 DeepSeek 实体体检（含零 JS JSON-LD、Wikidata、AI 爬虫与一键补丁）；$1 升级高级版解锁实时 Google SERP 前10、知识面板与 OpenAI 模型联网 vs 不联网实测。"
        : "1 free guest run, then 3 more with just an email or a free sign-in, powered by DeepSeek + live Wikidata, zero-JS JSON-LD & AI bot probes. Upgrade for $1 to unlock live Google SERP Top-10, Knowledge Panel, and OpenAI models with vs without web search.",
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

  const faqs = isZh
    ? [
        {
          q: "GEO 实体体检工具是免费的吗？免费版与 $1 高级版有什么区别？",
          a: "免费版无需订阅：未登录访客可免费体验 1 次实时体检，之后留个邮箱（不用注册）或登录账号，再免费体验 3 次；页面首屏还提供 4 个不扣额度的预设 Demo（Dario Amodei、Mati Staniszewski、Liang Wenfeng、Red Xiao）。免费版由 DeepSeek 驱动无联网参数盲测，并实时核验 Wikidata、官网零 JS JSON-LD、AI 爬虫放行情况与一键修复补丁。$1 为单次付费解锁（非自动续费订阅），额外解锁实时 Google SERP 前 10 名、Google 知识面板核验，以及 OpenAI 模型（API，联网用 gpt-4o-mini，不联网用 gpt-4.1-mini；不是 ChatGPT 应用本身）的双通道对比实测。",
        },
        {
          q: "评分和底层实测数据来自哪里？什么时候发布的？",
          a: "本工具与 a16z Top 50 Gen AI 产品 CEO 实体健康度榜于 2026 年 12 月发布，基于开源技能 geo-entity-gap-audit。所有得分均由实时 HTTP/API 探针计算，不编造数据：包括官方域名零 JS HTML 解析（Person/Organization/sameAs JSON-LD）、Wikidata 实体 QID 与 Wikipedia 词条核验、robots.txt AI 爬虫策略探测、DeepSeek 无联网盲测，以及（Pro 版）实时 Google SERP 与 OpenAI 模型（API）联网/不联网对照实测。",
        },
        {
          q: "这个工具适合谁？有哪些明确不做的边界？",
          a: "适合独立开发者、SaaS 创始人、出海 AI 产品团队，以及想知道「AI 会不会把创始人认错」的 B2B 团队。它查的是人，不支持直接查品牌名：请填创始人或 CEO 的姓名，公司名填在单独一栏。AI 爬虫这一项是从我们的服务器带爬虫 UA 发的测试请求，超时会写「没测出来」，被拒也不等于真爬虫进不去。本工具明确不做黑帽外链群发、不保证立即修改第三方模型权重、也不会在未经授权时替你注册账号或提交 Wikidata 词条；它提供可验证的差距诊断与可复制的 JSON-LD / 同义消歧修复代码。",
        },
        {
          q: "为什么我的品牌在 Google 能搜到，但 ChatGPT / DeepSeek 仍然答错或张冠李戴？",
          a: "因为传统搜索依赖页面关键词匹配，而大模型在无联网参数记忆与 RAG 检索中高度依赖「实体锚点」（Wikidata QID、跨平台 sameAs 图谱、中英文译名一致性与官网零 JS 结构化 Schema）。缺少这些锚点时，模型容易把同名人物或相近品牌混为一谈。",
        },
      ]
    : [
        {
          q: "Is the GEO Entity Checker free? What is the exact boundary between Free and $1 Pro?",
          a: "Yes — no subscription is required. Guests get 1 free live audit, then 3 more with just an email (no sign-up) or a free sign-in, and anyone can click 4 instant zero-quota demo snapshots (Dario Amodei, Mati Staniszewski, Liang Wenfeng, Red Xiao) right above the fold. The Free tier runs DeepSeek blind parametric recall plus live Wikidata, zero-JS JSON-LD, and AI crawler probes with copy-paste fix patches. The $1 Pro upgrade is a one-time payment (not recurring) that unlocks live Google SERP Top-10, Knowledge Panel checks, and a side-by-side test of OpenAI models through the API, with web search (gpt-4o-mini) and without it (gpt-4.1-mini). It does not query the ChatGPT app itself.",
        },
        {
          q: "What live data sources power the score, and when was this benchmark published?",
          a: "Released in December 2026 alongside the a16z Top 50 Gen AI Web Product CEOs Entity Health Index and powered by the open-source geo-entity-gap-audit skill. Every score is computed from live checks: zero-JS HTML inspection of Person/Organization/sameAs JSON-LD, live Wikidata QID and Wikipedia lookup, robots.txt AI crawler access checks, DeepSeek no-web recall, and (in Pro) live Google SERP plus OpenAI model probes (API) with and without web search.",
        },
        {
          q: "Who is this tool built for, and what does it explicitly NOT do?",
          a: "It is built for indie founders, SaaS CEOs, global AI product teams, and marketers who want to know whether AI answers mix up a founder with someone else. It checks people, not brand names: enter a founder or CEO, and put the company in its own field. The crawler check sends test requests with AI bot user agents from our server; a timeout is reported as untested, and a refusal does not prove the real bots are shut out. It explicitly does NOT sell backlink spam, does NOT promise instant changes to frozen LLM weights, and does NOT auto-submit Wikipedia/Wikidata edits on your behalf; it outputs verifiable gap evidence and copy-ready JSON-LD and disambiguation patches.",
        },
        {
          q: "Why does Google rank my site while ChatGPT or DeepSeek still misidentifies my brand or founder?",
          a: "Traditional search matches keywords on pages, whereas LLMs rely heavily on canonical entity anchors (Wikidata QIDs, cross-platform sameAs graphs, bilingual alias consistency, and zero-JS structured Schema). When those anchors are missing or fragmented, models merge homonyms or attribute products to the wrong founder.",
        },
      ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/${lang}${PATH}#app`,
        name: isZh ? "Jason Zhu GEO 实体健康度体检工具" : "Jason Zhu GEO Entity Health Checker",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        datePublished: "2026-12-04",
        url: `${SITE_URL}/${lang}${PATH}`,
        author: { "@type": "Person", "@id": PERSON_ID, name: AUTHOR_NAME },
        offers: [
          { "@type": "Offer", price: "0", priceCurrency: "USD", name: "Free Tier (1 guest run, then 3 with email or sign-in; DeepSeek + Live HTTP/Wikidata)" },
          { "@type": "Offer", price: "1.00", priceCurrency: "USD", name: "Pro One-Time Audit (Live Google SERP + OpenAI models with vs without web search)" },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/${lang}${PATH}#faq`,
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a,
          },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isZh ? "首页" : "Home", item: `${SITE_URL}/${lang}` },
          { "@type": "ListItem", position: 2, name: "Jason Zhu GEO", item: `${SITE_URL}/${lang}/geo` },
          { "@type": "ListItem", position: 3, name: isZh ? "GEO 实体体检工具" : "GEO Entity Checker", item: `${SITE_URL}/${lang}${PATH}` },
        ],
      },
      // The walkthrough video is English, so only the English page shows it.
      ...(isZh ? [] : [videoObjectLd(ENTITY_AUDIT_VIDEO, `${SITE_URL}/${lang}${PATH}`)]),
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
          {isZh ? "FREE DEEPSEEK TIER · $1 PRO LIVE SERP + OPENAI MODELS" : "FREE DEEPSEEK TIER · $1 PRO LIVE SERP + OPENAI MODELS"}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900">
          {isZh ? "创始人 / CEO GEO 实体健康度体检" : "Founder & CEO GEO Entity Health Checker"}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-3xl">
          {isZh
            ? "基于开源 geo-entity-gap-audit 技能：未登录可免费体验 1 次，留邮箱或登录再体验 3 次（DeepSeek 无联网盲测 + Wikidata + 零 JS JSON-LD + AI 爬虫实测 + 一键 JSON-LD 补丁）；升级 $1 解锁实时 Google SERP 前10、知识面板与 OpenAI 模型（API）联网 vs 不联网双通道实测。"
            : "Powered by our open-source geo-entity-gap-audit skill: 1 free guest audit, then 3 more with an email or a free sign-in (DeepSeek blind recall + Wikidata + zero-JS JSON-LD + AI bot probes + copy-paste patch). Unlock $1 Pro for live Google SERP Top-10, Knowledge Panel, and OpenAI models (API) with vs without web search."}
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

      {!isZh && (
        <section aria-labelledby="entity-checker-video-heading" className="mt-14 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
              Video walkthrough · {clock(ENTITY_AUDIT_VIDEO.durationSeconds)}
            </p>
            <h2 id="entity-checker-video-heading" className="text-xl md:text-2xl font-bold text-gray-900">
              {ENTITY_AUDIT_VIDEO.title}
            </h2>
            <p className="text-sm text-gray-600 leading-relaxed max-w-3xl">{ENTITY_AUDIT_VIDEO.description}</p>
          </div>
          <YouTubeFacade id={ENTITY_AUDIT_VIDEO.id} title={ENTITY_AUDIT_VIDEO.title} lang="en" />
          <ol className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 text-sm">
            {ENTITY_AUDIT_VIDEO.chapters.map((chapter) => (
              <li key={chapter.start}>
                <a
                  href={watchUrl(ENTITY_AUDIT_VIDEO.id, chapter.start)}
                  target="_blank"
                  rel="noopener"
                  className="text-gray-700 hover:text-emerald-700"
                >
                  <span className="font-mono text-gray-500 mr-2">{clock(chapter.start)}</span>
                  {chapter.title}
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section
        aria-labelledby="entity-checker-faq-heading"
        className="mt-14 pt-10 border-t border-gray-200 space-y-6"
      >
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
            {isZh ? "官方事实与边界说明 · 2026-12 更新" : "OFFICIAL FACTS & SCOPE · UPDATED DEC 2026"}
          </p>
          <h2 id="entity-checker-faq-heading" className="text-xl md:text-2xl font-bold text-gray-900">
            {isZh ? "常见问题（定价、实测数据源与适用边界）" : "Frequently Asked Questions (Pricing, Live Data Sources & Scope)"}
          </h2>
        </div>
        <dl className="space-y-4">
          {faqs.map((item) => (
            <div key={item.q} className="rounded-xl border border-gray-200 bg-white p-5">
              <dt className="text-sm md:text-base font-semibold text-gray-900">{item.q}</dt>
              <dd className="mt-2 text-sm text-gray-600 leading-relaxed">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
