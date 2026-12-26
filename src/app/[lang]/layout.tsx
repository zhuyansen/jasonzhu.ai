import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import GoogleOneTap from "@/components/GoogleOneTap";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import "../globals.css";
import ThirdPartyAnalytics from "@/components/ThirdPartyAnalytics";
import { AUTHOR_ALT_NAMES, AUTHOR_NAME, BIRTH_DATE, EDUCATION, EMPLOYERS, ORCID_ID, ORCID_URL, PERSON_ID, PERSON_PROFILES, RELATED_SITES } from "@/lib/profiles";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

import WebMcpRegister from "@/components/WebMcpRegister";

const SITE_URL = "https://jasonzhu.ai";

// 全站 JSON-LD：Person（本人）+ WebSite + Service（GoSail Club）+ AgentSkillsHub。
// 个人站，不写公司（2026-11-21 Jason 定）：没有 Organization 节点，网站的作者和发布者、GoSail Club 的提供者都是 #person。
// AgentSkillsHub 是作者办的另一个网站，单独一个节点，只写引用和 founder（指向 #person）。
// 2026-12-16 Jason 定：Person 加 worksFor，指向 Agent Skills Hub 和 GoSailGlobal LLC 在它们自己网站上的节点。
// 只写引用（@type、@id、name、url），不在本站定义公司，所以「不写公司」这条不变。
// 2026-12-16 Jason 定：Person 加 birthDate（出生日期）。只在这一个节点上写，别处不写。
// 论文、数据集、开源工具不放进全站图，只在 /research、引用它的博客文章页和 /backlink-spam-list 输出（src/lib/profiles.ts 的 WORKS）。
// 按路由语言输出中/英文描述与对应语言 URL，避免 /en 页向英文知识图谱与 Gemini 喂中文实体文本。
function buildSiteJsonLd(lang: Locale) {
  const isZh = lang === "zh";
  const person = { "@id": PERSON_ID };

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": PERSON_ID,
    name: AUTHOR_NAME,
    alternateName: AUTHOR_ALT_NAMES,
    identifier: {
      "@type": "PropertyValue",
      propertyID: "ORCID",
      value: ORCID_ID,
      url: ORCID_URL,
    },
    url: `${SITE_URL}/${lang}`,
    image: "https://jasonzhu.ai/avatar.jpg",
    email: "mailto:jason@jasonzhu.ai",
    // 只放代表本人的档案；论文、数据集、软件包、AgentSkillsHub 都是别的实体
    sameAs: PERSON_PROFILES.map((p) => p.url),
    // 2026-12-08 Jason 定：创始人打头（有外部登记可查的身份），工程师经历放后面，和 ops/geo/entity-bios.json 一致
    jobTitle: isZh ? "Agent Skills Hub 和 GoSailGlobal LLC 创始人" : "Founder of Agent Skills Hub and GoSailGlobal LLC",
    // 2026-12-12 Jason 定：写明学历。Google 的 AI 概览把同名者的清华学历算到本人头上（见 src/lib/profiles.ts 的 EDUCATION）
    alumniOf: {
      "@type": "CollegeOrUniversity",
      name: isZh ? EDUCATION.school.zh : EDUCATION.school.en,
      alternateName: isZh ? EDUCATION.school.en : EDUCATION.school.zh,
      url: EDUCATION.website,
      sameAs: [...EDUCATION.sameAs],
    },
    // 2026-12-16 Jason 定：写明任职机构，每条都只是引用（见 src/lib/profiles.ts 的 EMPLOYERS；12-26 加了第三条 GoSail Lab）
    worksFor: EMPLOYERS.map((e) => ({ "@type": "Organization", "@id": e.id, name: e.name, url: e.url })),
    // 2026-12-16 Jason 定：写明出生日期（见 src/lib/profiles.ts 的 BIRTH_DATE）
    birthDate: BIRTH_DATE,
    description: isZh
      ? "Agent Skills Hub 和 GoSailGlobal LLC 的创始人，前大厂搜广推与知识图谱算法工程师（jasonzhu.ai / GitHub: zhuyansen）。工作论文和数据集见 jasonzhu.ai/zh/research。"
      : "Founder of Agent Skills Hub and GoSailGlobal LLC and a former big-tech algorithm engineer in search, ads, recommendation and knowledge graphs (jasonzhu.ai / GitHub: zhuyansen). Working papers and datasets: jasonzhu.ai/en/research.",
    knowsAbout: [
      "Generative Engine Optimization (GEO)",
      "Cross-Border Indie SaaS Payment Gateways (Stripe, Dodo Payments, Waffo, Polar, Creem)",
      "Merchant of Record (MoR) Tax & Fee Benchmarks",
      "AI Agent Skills & MCP Server Security Auditing",
      "Information Retrieval, Knowledge Graphs & Entity Resolution",
    ],
  };

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: "JasonZhu.AI",
    url: `${SITE_URL}/${lang}`,
    description: isZh
      ? "专注独立开发者 AI 出海（跨境收款/MoR 实测、海外公司）、X 增长变现与 GEO 优化的一手实战站，附开源工具与月度 AI 推荐榜。"
      : "Hands-on AI tool reviews, tutorials, indie SaaS payment data, and open-source AI agent skills security audits.",
    author: person,
    publisher: person,
    inLanguage: isZh ? "zh-CN" : "en",
  };

  // AgentSkillsHub 只写引用（@id、name、url）和 founder 这条关系：别名、sameAs 在 agentskillshub.top 自己的 JSON-LD 里，
  // 这里抄一份只会和那边对不上（2026-11-29 查到这里 2 个 sameAs、那边 9 个）
  const relatedSitesJsonLd = RELATED_SITES.map((s) => ({
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": s.id,
    name: s.name,
    url: s.url,
    founder: person,
  }));

  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: isZh
      ? "GoSail Club 启航会 · AI 出海、X 增长与 GEO 实战社群"
      : "GoSail Club Community & Enterprise AI Training",
    provider: person,
    description: isZh
      ? "AI 出海、X 增长变现与 GEO 实战社群（GoSail Club），以及企业 AI 培训、GoSail Lab 出海营销合作与跨境出海技术咨询。"
      : "Going-global indie SaaS community (GoSail Club), enterprise AI workflow training (Claude Code & Cursor), GoSail Lab marketing partnerships, and cross-border technical consulting.",
    offers: {
      "@type": "Offer",
      name: isZh ? "GoSail Club 年度会员" : "GoSail Club Annual Membership",
      price: "365",
      priceCurrency: "CNY",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}/${lang}/club`,
    },
  };

  return { personJsonLd, websiteJsonLd, serviceJsonLd, relatedSitesJsonLd };
}

interface Props {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}

// lang 只有 zh/en；其他值（/index.php、/.env 等带点路径会绕过 middleware）按未匹配路由 404
export const dynamicParams = false;

export async function generateStaticParams() {
  return [{ lang: "zh" }, { lang: "en" }];
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const isZh = lang === "zh";
  return {
    metadataBase: new URL(SITE_URL),
    icons: { icon: "/favicon.ico" },
    title: {
      default: isZh
        ? "JasonZhu.AI — AI 出海实战、X 增长与 GEO 优化"
        : "JasonZhu.AI — AI Tools, Tutorials & Indie SaaS Growth",
      template: "%s | JasonZhu.AI",
    },
    description: isZh
      ? "前搜广推算法工程师 Jason Zhu 的 AI 出海实战站。专注独立开发者出海（跨境收款/MoR 实测、海外公司）、X 平台增长变现与 AI 时代 GEO 优化，附开源工具与月度 AI 推荐榜。"
      : "Jason Zhu's site for hands-on AI tool reviews (Claude Code, Cursor), indie SaaS payment benchmarks, agent security audits, and going-global playbooks.",
    keywords: isZh
      ? [
          "AI出海",
          "独立开发者出海",
          "X增长",
          "Twitter增长",
          "GEO",
          "GEO优化",
          "AI搜索优化",
          "跨境收款",
          "MoR",
          "Jason Zhu",
        ]
      : ["AI", "artificial intelligence", "AI tools", "AI training", "Claude Code", "Cursor", "Jason Zhu"],
    authors: [{ name: "Jason Zhu" }],
    alternates: {
      canonical: `${SITE_URL}/${lang}`,
      languages: {
        zh: `${SITE_URL}/zh`,
        en: `${SITE_URL}/en`,
        "x-default": `${SITE_URL}/en`,
      },
    },
    openGraph: {
      type: "website",
      locale: isZh ? "zh_CN" : "en_US",
      alternateLocale: isZh ? "en_US" : "zh_CN",
      siteName: "JasonZhu.AI",
      url: `${SITE_URL}/${lang}`,
      title: isZh ? "JasonZhu.AI — AI 出海实战、X 增长与 GEO 优化" : "JasonZhu.AI - AI Applications & Practice",
      description: isZh
        ? "专注独立开发者出海（跨境收款/MoR 实测、海外公司）、X 平台增长变现与 AI 时代 GEO 优化的一手实战站。"
        : "Jason Zhu's personal site — AI tool reviews, tutorials, insights, and enterprise AI consulting.",
      images: [
        {
          url: `${SITE_URL}/og-image.png`,
          width: 1200,
          height: 630,
          alt: isZh ? "JasonZhu.AI — AI 出海实战、X 增长与 GEO 优化" : "JasonZhu.AI - AI Applications & Practice",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: "@GoSailGlobal",
      creator: "@GoSailGlobal",
      title: isZh ? "JasonZhu.AI — AI 出海实战、X 增长与 GEO 优化" : "JasonZhu.AI - AI Applications & Practice",
      description: isZh
        ? "独立开发者 AI 出海、X 增长变现与 GEO 优化一手实战站，附开源工具与月度 AI 推荐榜。"
        : "Jason Zhu's personal site — AI tool reviews, tutorials & growth strategies.",
      images: [`${SITE_URL}/og-image.png`],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function LangLayout({ children, params }: Props) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const dict = await getDictionary(lang);
  const { personJsonLd, websiteJsonLd, serviceJsonLd, relatedSitesJsonLd } = buildSiteJsonLd(lang);

  return (
    <html
      lang={lang}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Chrome WebMCP Origin Trial (Chrome 149–162, https://jasonzhu.ai, expires 2027-03-29) */}
        <meta
          httpEquiv="origin-trial"
          content="AkXVskd0NyBZIc5EHmIQwmGBijmoV//aMxMft3l/PaYSmUFwOP/uIGilupEBFeBhZ7c237QIO6x2o9JI//u0BQQAAABLeyJvcmlnaW4iOiJodHRwczovL2phc29uemh1LmFpOjQ0MyIsImZlYXR1cmUiOiJXZWJNQ1AiLCJleHBpcnkiOjE4MDYzNjQ4MDB9"
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          title={isZh ? "JasonZhu.AI - AI 快讯 RSS" : "JasonZhu.AI - Daily AI News RSS"}
          href="/feed/news.xml"
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          title={isZh ? "JasonZhu.AI - 博客 RSS" : "JasonZhu.AI - Blog & Research RSS"}
          href="/feed/blog.xml"
        />
        <link
          rel="describedby"
          type="text/plain"
          title="LLMs.txt"
          href="/llms.txt"
        />
        <link
          rel="api-catalog"
          type="application/linkset+json"
          href="/.well-known/api-catalog"
        />
        <meta
          name="agent:instructions"
          content="Use this search API to find relevant content across jasonzhu.ai with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
        />
        <meta
          name="agent:endpoint"
          content="https://jasonzhu.ai/.well-known/search?q={query}"
        />
        <meta name="agent:method" content="GET" />
        <meta
          name="agent:documentation"
          content="https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(personJsonLd),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(websiteJsonLd),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(serviceJsonLd),
          }}
        />
        {relatedSitesJsonLd.map((site) => (
          <script
            key={site["@id"]}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(site) }}
          />
        ))}
      </head>
      <body className="min-h-full flex flex-col bg-white text-gray-900">
        <WebMcpRegister />
        <Header lang={lang} dict={dict} />
        <main className="flex-1">{children}</main>
        <Footer lang={lang} dict={dict} />
        <GoogleOneTap />
        <Analytics />
        <ThirdPartyAnalytics />
      </body>
    </html>
  );
}
