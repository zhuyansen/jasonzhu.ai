import type { Metadata } from "next";
import Link from "@/components/Link";
import TrackedLink from "@/components/TrackedLink";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import { findWork, PERSON_REF, workNode } from "@/lib/profiles";
import { GEO_SKILLS } from "@/lib/geo-skills";
import { withSocialCards } from "@/lib/social";
import ToolsClient from "./ToolsClient";
import CopyCommandButton from "./CopyCommandButton";

const SITE_URL = "https://jasonzhu.ai";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const dict = await getDictionary(lang);
  return withSocialCards(
    {
      title: dict.tools.title,
      description: dict.tools.desc,
      alternates: {
        canonical: `${SITE_URL}/${lang}/tools`,
        languages: {
          zh: `${SITE_URL}/zh/tools`,
          en: `${SITE_URL}/en/tools`,
          "x-default": `${SITE_URL}/en/tools`,
        },
      },
    },
    rawLang
  );
}

interface SelfBuiltTool {
  id: string;
  workId: string;
  name: { zh: string; en: string };
  badge: { zh: string; en: string };
  tagline: { zh: string; en: string };
  useCase: { zh: string; en: string };
  installCmd?: string;
  livePath?: string;
  liveLabel?: { zh: string; en: string };
  githubUrl: string;
  pypiUrl?: string;
}

interface LiveWebTool {
  id: string;
  href: string;
  badge: { zh: string; en: string };
  name: { zh: string; en: string };
  summary: { zh: string; en: string };
  cta: { zh: string; en: string };
}

const LIVE_WEB_TOOLS: LiveWebTool[] = [
  {
    id: "ai-readiness",
    href: "/go-global/ai-readiness",
    badge: { zh: "免费在线体检", en: "Free Live Scan" },
    name: { zh: "AI 网站急诊室", en: "AI Website Clinic" },
    summary: {
      zh: "输入网址跑 28 项真实 HTTP 探测，查清 Google / ChatGPT / Perplexity 抓取与引用瓶颈。",
      en: "Paste any URL for 28 live HTTP probes covering crawlability, SSR, schema & AI bot traps.",
    },
    cta: { zh: "立即查站 →", en: "Scan a URL →" },
  },
  {
    id: "geo-entity-checker",
    href: "/geo/top50-ai-ceos",
    badge: { zh: "免费 + $1 深度版", en: "Free + $1 Pro" },
    name: { zh: "创始人 / CEO GEO 实体体检 + Top 50 榜", en: "GEO Entity Checker + Top 50 AI CEOs" },
    summary: {
      zh: "游客 1 次 / 登录 3 次免费 DeepSeek 实体体检，$1 解锁实时 Google SERP 与 OpenAI 模型联网对照，附 a16z Top 50 AI CEO 实体得分榜。",
      en: "Free DeepSeek entity audit (1x guest / 3x signed-in) + $1 Pro live Google SERP & OpenAI models with vs without web search, plus the a16z Top 50 AI CEOs Index.",
    },
    cta: { zh: "测实体 / 看榜单 →", en: "Audit Entity →" },
  },
  {
    id: "payment-picker",
    href: "/go-global/payments",
    badge: { zh: "交互选择器", en: "Interactive Picker" },
    name: { zh: "海外收款平台选择器", en: "Payment Platform Picker" },
    summary: {
      zh: "按大陆/香港/美国/英国主体秒配 Stripe、Paddle、Creem、Dodo 与 Waffo 费率及审核清单。",
      en: "Match Stripe, Paddle, Creem, Dodo & Waffo by entity type with live fee & compliance checks.",
    },
    cta: { zh: "匹配收款方案 →", en: "Pick a Gateway →" },
  },
  {
    id: "backlink-spam",
    href: "/backlink-spam-list",
    badge: { zh: "580+ 黑名单", en: "580+ Domains" },
    name: { zh: "垃圾外链站群速查", en: "Backlink Spam Lookup" },
    summary: {
      zh: "提交导航站或买外链前先查一眼，避开已证实的站群、卖链与降权域名。",
      en: "Check directory and guest-post domains against 580+ verified doorway and link-seller sites.",
    },
    cta: { zh: "查外链黑名单 →", en: "Check Domains →" },
  },
  {
    id: "geo-skills",
    href: "/skills",
    badge: { zh: "11 套 MIT 开源", en: "11 MIT Skills" },
    name: { zh: "开源 GEO / SEO Skills", en: "Open-Source GEO / SEO Skills" },
    summary: {
      zh: "适配 Claude Code / Cursor / Codex，一行命令装齐实体审计、AI 爬虫与归因工作流。",
      en: "Install 11 production SKILL.md playbooks into Claude Code, Cursor & Codex with one command.",
    },
    cta: { zh: "浏览技能库 →", en: "Browse Skills →" },
  },
];

const SELF_BUILT_TOOLS: SelfBuiltTool[] = [
  {
    id: "ai-readiness",
    workId: "https://github.com/zhuyansen/ai-visibility-checker",
    name: { zh: "AI 网站急诊室（ai-visibility-checker）", en: "AI Website Clinic (ai-visibility-checker)" },
    badge: { zh: "GEO 28 项实时体检 · 在线免费", en: "28-Check GEO Clinic · Free Web App" },
    tagline: {
      zh: "服务端实时并发探测 28 项真实 HTTP 指标（含 Cloudflare AI 拦截陷阱），拆出核心抓取/SSR/Schema 基础分与实验标准，并生成一键贴进 Cursor / Claude Code 的修复处方。",
      en: "Runs 28 live server-side HTTP probes (including Cloudflare AI bot traps) separating core crawl/SSR/sitemap/schema signals from optional agent standards, with one-click Cursor / Claude Code fix prompts.",
    },
    useCase: {
      zh: "适合：排查新站为什么不被 Google / ChatGPT / Perplexity 抓取或引用。",
      en: "Best for: Diagnosing why Google, ChatGPT, or Perplexity can't crawl or cite your site.",
    },
    livePath: "/go-global/ai-readiness",
    liveLabel: { zh: "打开 AI 网站急诊室 →", en: "Open AI Website Clinic →" },
    githubUrl: "https://github.com/zhuyansen/ai-visibility-checker",
  },
  {
    id: "payment-guard",
    workId: "https://github.com/zhuyansen/payment-guard",
    name: { zh: "payment-guard", en: "payment-guard" },
    badge: { zh: "海外收款预检 · 在线工具 / CLI", en: "Payment Pre-Check · Web / CLI" },
    tagline: {
      zh: "按你的注册主体（大陆/香港/美国/英国个人或公司）匹配可开户收款平台，并在提交审核前逐条核对 Stripe、Paddle、Creem、Dodo Payments、Waffo 与 PayPal 公开审核清单，降低拒审和封号风险。",
      en: "Matches eligible payment gateways & MoRs by entity type (CN/HK/US/UK individual or company) and checks your site line-by-line against Stripe, Paddle, Creem, Dodo Payments, Waffo, and PayPal published review checklists before you apply.",
    },
    useCase: {
      zh: "适合：独立 SaaS 申请海外收款前自查定价页、退款政策与实体信息。",
      en: "Best for: Passing Stripe/Paddle/Creem/Dodo onboarding on the first try.",
    },
    installCmd: "pip install payment-guard",
    livePath: "/go-global/payments",
    liveLabel: { zh: "打开收款平台选择器 →", en: "Open Payment Picker →" },
    githubUrl: "https://github.com/zhuyansen/payment-guard",
    pypiUrl: "https://pypi.org/project/payment-guard/",
  },
  {
    id: "backlink-guard",
    workId: "https://github.com/zhuyansen/backlink-guard",
    name: { zh: "backlink-guard", en: "backlink-guard" },
    badge: { zh: "外链风控 & AI 引用 · CLI / MCP", en: "Backlink & GEO Audit · CLI / MCP" },
    tagline: {
      zh: "12 个命令打通外链与引用闭环：提交前查站群/卖链/降权（vet）、查 AI 爬虫可读性（ai-access）、扒竞品上线前 90 天首发目录（competitors --early）、挽回带外链 404（lost）及 5 引擎 AI 引用探测（cited / asked --rank）。",
      en: "12 CLI/MCP commands: vet PBNs and link sellers before submitting (vet), check AI crawler readability (ai-access), uncover competitors' first-90-day launch directories (competitors --early), recover backlinked 404s (lost), and probe 5-engine AI citations.",
    },
    useCase: {
      zh: "适合：新站冷启动做高质量目录外链，避开 580+ 垃圾站群与假外链坑。",
      en: "Best for: Building clean launch backlinks while avoiding 580+ doorway/link-seller domains.",
    },
    installCmd: "pip install backlink-guard",
    livePath: "/backlink-spam-list",
    liveLabel: { zh: "打开垃圾外链证据库 →", en: "Open Backlink Spam List →" },
    githubUrl: "https://github.com/zhuyansen/backlink-guard",
    pypiUrl: "https://pypi.org/project/backlink-guard/",
  },
  {
    id: "new-term-radar",
    workId: "https://github.com/zhuyansen/new-term-radar",
    name: { zh: "new-term-radar", en: "new-term-radar" },
    badge: { zh: "选品找新词 · CLI / Skill / MCP", en: "New-Term Radar · CLI / Skill / MCP" },
    tagline: {
      zh: "每天扫描 10 路早筛信号（X 实验室、HF、GitHub 爆发仓、90 天内起量新域名、GSC 3d vs 60d 新词、TrustMRR 收入榜、Reddit 求工具帖、8 家收款新卖家等），并用 14 天后 Google Trends 自动复盘命中率。",
      en: "Scans 10 daily early-signal channels (X labs, Hugging Face, GitHub breakouts, <90d rising domains, GSC 3d vs 60d queries, TrustMRR revenue leaders, Reddit tool requests, and 8-gateway new sellers) with 14-day Google Trends hit-rate verification.",
    },
    useCase: {
      zh: "适合：独立站找低竞争爆发新词，在 Ahrefs / Semrush 还没录词前抢先上页。",
      en: "Best for: Spotting breakout AI keywords before Ahrefs/Semrush index them.",
    },
    installCmd: "pip install new-term-radar",
    githubUrl: "https://github.com/zhuyansen/new-term-radar",
    pypiUrl: "https://pypi.org/project/new-term-radar/",
  },
];

const TOOLS_FAQ = [
  {
    q: {
      zh: "上面 4 个自研出海工具收费吗？数据从哪来？",
      en: "Are Jason's 4 self-built tools free and open source? Where does the data come from?",
    },
    a: {
      zh: "4 个工具全部采用 MIT 协议开源免费，其中 new-term-radar、backlink-guard、payment-guard 可直接通过 pip / GitHub 安装并作为 Agent Skill 或 MCP Server 调用；AI 网站急诊室与收款平台选择器可直接在本站网页免费使用。数据全部来自公开 HTTP 探测、各平台官方文档与实证研究，不收厂商赞助费。",
      en: "All 4 tools are MIT-licensed and free. new-term-radar, backlink-guard, and payment-guard install via PyPI/GitHub and work as CLIs, Agent Skills, or MCP servers; AI Website Clinic and Payment Picker run live in your browser. All data comes from live HTTP probes, official platform docs, and our published empirical studies.",
    },
  },
  {
    q: {
      zh: "下面精选的 40+ 第三方工具是怎么筛选的？有付费软广吗？",
      en: "How are the 40+ curated third-party tools below selected? Are any sponsored?",
    },
    a: {
      // 2026-12-11 加后半句（Jason 定）：3 个 AI 中转站的链接带邀请码，和 ToolsClient 里按网址参数标的 rel="sponsored" 对应。列表里再加带邀请码的工具，这里的名字要跟着补。
      zh: "没有付费软广。列表里的工具都是我们在做独立出海产品、GEO/SEO 增长、跨境收款与 AI 工程实战里真实长期在用、且经得起对比的效率工具，按场景分类方便直接查找。其中 APIMart、云雾 AI、PipeLLM 这 3 个 AI 中转站用的是带邀请码的推荐链接：通过它注册，推荐方可能获得返佣。这 3 条链接在代码里都标了 sponsored。",
      en: "No paid placements. Every third-party tool listed below is something we have actively used in shipping indie global products, SEO/GEO growth, cross-border payments, or AI engineering workflows. Three AI proxy services (APIMart, Yunwu AI and PipeLLM) are listed with referral links that carry an invite code: if you sign up through one, the referrer may earn a commission. Those three links are marked as sponsored in the page code.",
    },
  },
  {
    q: {
      zh: "刚做第一个出海独立站，这 4 个自研工具应该按什么顺序用？",
      en: "In what order should a first-time indie founder use these 4 self-built tools?",
    },
    a: {
      zh: "推荐闭环顺序：① 先用 new-term-radar 找低竞争新词验证选题；② 网站上线当天用 AI 网站急诊室跑一遍 28 项真实 HTTP/SSR/Schema 体检；③ 接海外收款前用 payment-guard 选平台并预检网站合规项；④ 冷启动做目录与外链时用 backlink-guard 过滤垃圾站并追踪 AI 引用。",
      en: "Recommended sequence: (1) Find low-competition breakout keywords with new-term-radar; (2) Run AI Website Clinic on launch day to clear all 28 live HTTP/crawl/SSR/schema checks; (3) Use payment-guard before applying for Stripe/Paddle/Creem/Dodo; (4) Use backlink-guard to vet directories and track AI citations.",
    },
  },
  {
    q: {
      zh: "这些工具支持接入 Claude Code、Cursor 或其他 AI Agent 吗？",
      en: "Can these tools be called directly from Claude Code, Cursor, or other AI agents?",
    },
    a: {
      zh: "支持。new-term-radar、backlink-guard 和 payment-guard 均原生提供 CLI + Agent Skill / MCP 接口，可以在 Claude Code / Cursor 里直接让 Agent 自动找新词、查外链站群或预检收款页；AI 网站急诊室网页版则直接输出可一键打开 Cursor 的修复 Prompt。",
      en: "Yes. new-term-radar, backlink-guard, and payment-guard ship as CLIs and Agent Skills / MCP servers for Claude Code and Cursor, while AI Website Clinic generates one-click Cursor and Claude CLI fix prompts.",
    },
  },
];

export default async function ToolsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const dict = await getDictionary(lang);

  const softwareNodes = SELF_BUILT_TOOLS.map((t) => findWork(t.workId))
    .filter((w): w is NonNullable<typeof w> => Boolean(w))
    .map((w) => workNode(w));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: dict.tools.title,
        description: dict.tools.desc,
        url: `${SITE_URL}/${lang}/tools`,
        author: PERSON_REF,
        hasPart: softwareNodes.map((n) => ({
          "@type": n["@type"],
          "@id": n["@id"],
          name: n.name,
        })),
      },
      ...softwareNodes,
      {
        "@type": "FAQPage",
        mainEntity: TOOLS_FAQ.map((item) => ({
          "@type": "Question",
          name: item.q[lang],
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a[lang],
          },
        })),
      },
    ],
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">{dict.tools.title}</h1>
        <p className="text-gray-500 max-w-3xl leading-relaxed">{dict.tools.desc}</p>
        <nav aria-label={isZh ? "页面快速跳转" : "Jump to section"} className="flex flex-wrap gap-2 mt-4 text-xs font-medium">
          <a href="#live-tools" className="px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors">
            {isZh ? `站内即用工具 (${LIVE_WEB_TOOLS.length})` : `Live Web Tools (${LIVE_WEB_TOOLS.length})`}
          </a>
          <a href="#curated-tools" className="px-3 py-1.5 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors">
            {isZh ? `AI 与出海工具目录 (${dict.tools.items.length})` : `AI Tools Directory (${dict.tools.items.length})`}
          </a>
          <a href="#open-source-tools" className="px-3 py-1.5 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors">
            {isZh ? `开源 CLI / MCP (${SELF_BUILT_TOOLS.length})` : `Open-Source CLI / MCP (${SELF_BUILT_TOOLS.length})`}
          </a>
          <a href="#geo-skills" className="px-3 py-1.5 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors">
            {isZh ? `GEO Skills (${GEO_SKILLS.length})` : `GEO Skills (${GEO_SKILLS.length})`}
          </a>
          <a href="#faq" className="px-3 py-1.5 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors">
            FAQ
          </a>
          <Link
            href={`/${lang}/prompts`}
            className="px-3 py-1.5 rounded-full border border-blue-200 bg-white text-blue-700 hover:bg-blue-50 transition-colors"
          >
            {isZh ? "AI 提示词库 (3,300+) →" : "Prompt Library (3,300+) →"}
          </Link>
        </nav>
      </header>

      {/* 首屏置顶：浏览器打开即用的 5 个站内交互工具（桌面端一行 5 列，不再出现 4+1 孤行） */}
      <section id="live-tools" className="mb-12 scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-xl font-bold text-gray-900">
            {isZh ? "浏览器直接用 · 站内免费交互工具" : "Try Live in Your Browser · Free On-Site Tools"}
          </h2>
          <span className="text-xs text-gray-400">
            {isZh ? "无需安装，点开即用" : "No signup or CLI install required"}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {LIVE_WEB_TOOLS.map((item) => (
            <Link
              key={item.id}
              href={`/${lang}${item.href}`}
              className="group rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/40 p-4 flex flex-col justify-between hover:border-blue-400 hover:shadow-md transition-all"
            >
              <div>
                <span className="inline-block rounded-full bg-blue-100/80 text-blue-800 px-2.5 py-0.5 text-[11px] font-semibold mb-2">
                  {item.badge[lang]}
                </span>
                <h3 className="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors mb-1.5">
                  {item.name[lang]}
                </h3>
                <p className="text-xs text-gray-600 leading-relaxed mb-3.5">
                  {item.summary[lang]}
                </p>
              </div>
              <span className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white group-hover:bg-blue-700 transition-colors w-fit">
                {item.cta[lang]}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 精选第三方出海与 AI 工具库（紧跟首屏即用工具，匹配顶部导航「AI Tools」点击预期，降低 Quickback） */}
      <section id="curated-tools" className="mb-14 scroll-mt-20">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {isZh ? "实战精选第三方 AI 与出海效率工具" : "Curated Third-Party AI & Indie Hacker Tools"}
        </h2>
        <p className="text-sm text-gray-500 mb-6">
          {isZh
            ? "按分类筛选我们在出海研发、内容增长与 AI 工程中长期实测好用的工具。"
            : "Filter by category across tools we actively use for shipping global products, SEO/GEO, and AI workflows."}
        </p>

        <ToolsClient
          tools={dict.tools.items}
          categories={dict.tools.categories}
          lang={lang}
        />
      </section>

      {/* 自研开源出海工具矩阵（4 个核心开源 / 在线工具） */}
      <section id="open-source-tools" className="mb-14 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <span className="inline-block rounded-full bg-blue-100 text-blue-800 px-3 py-0.5 text-xs font-bold mb-2">
              {isZh ? "开源自研 · MIT License" : "Built by Jason Zhu · MIT Open Source"}
            </span>
            <h2 className="text-2xl font-bold text-gray-900">
              {isZh
                ? "我自研的 4 个出海 SEO / GEO & 收款工具"
                : "4 Open-Source Tools I Built for SEO, GEO & Cross-Border Payments"}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {isZh
                ? "覆盖「网站 GEO 体检 → 海外收款预检 → 外链风控与引用监控 → 选品找新词」完整闭环，全部免费开源，支持 CLI / Agent Skill / MCP。"
                : "Covering the full indie go-global loop: live GEO site diagnostics, payment onboarding pre-checks, backlink/citation auditing, and new-term discovery."}
            </p>
          </div>
          <TrackedLink
            href="https://github.com/zhuyansen"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            {isZh ? "全部 GitHub 仓库 →" : "All GitHub repos →"}
          </TrackedLink>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SELF_BUILT_TOOLS.map((tool) => (
            <article
              key={tool.id}
              className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/30 p-6 flex flex-col justify-between hover:border-blue-300 transition-colors"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <h3 className="text-lg font-bold text-gray-900">
                    {tool.livePath ? (
                      <Link
                        href={`/${lang}${tool.livePath}`}
                        className="hover:text-blue-600 transition-colors"
                      >
                        {tool.name[lang]}
                      </Link>
                    ) : (
                      <TrackedLink
                        href={tool.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-blue-600 transition-colors"
                      >
                        {tool.name[lang]}
                      </TrackedLink>
                    )}
                  </h3>
                  <span className="rounded-full bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    {tool.badge[lang]}
                  </span>
                </div>
                <p className="text-sm text-gray-600 leading-relaxed mb-3">
                  {tool.tagline[lang]}
                </p>
                <p className="text-xs font-medium text-emerald-800 bg-emerald-50/80 border border-emerald-200/70 rounded-lg px-3 py-2 mb-3">
                  {tool.useCase[lang]}
                </p>
                {tool.installCmd && <CopyCommandButton command={tool.installCmd} lang={lang} />}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-gray-100 text-sm font-medium">
                {tool.livePath && tool.liveLabel && (
                  <Link
                    href={`/${lang}${tool.livePath}`}
                    className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                  >
                    {tool.liveLabel[lang]}
                  </Link>
                )}
                <TrackedLink
                  href={tool.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-700 hover:text-gray-900 hover:underline"
                >
                  GitHub ↗
                </TrackedLink>
                {tool.pypiUrl && (
                  <a
                    href={tool.pypiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-500 hover:text-gray-900 hover:underline"
                  >
                    PyPI ↗
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 开源 GEO / SEO Skills：每个详情页一条直达链接（2026-12-11：新页要有内链才容易被抓取和收录） */}
      <section id="geo-skills" className="mb-14 scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-xl font-bold text-gray-900">
            {isZh
              ? `${GEO_SKILLS.length} 套开源 GEO / SEO Agent Skills`
              : `${GEO_SKILLS.length} Open-Source GEO / SEO Agent Skills`}
          </h2>
          <Link href={`/${lang}/skills`} className="text-sm font-medium text-blue-600 hover:underline">
            {isZh ? "全部 Skills 与安装方法 →" : "All skills & install guide →"}
          </Link>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5">
          {GEO_SKILLS.map((skill) => (
            <li key={skill.slug} className="text-sm leading-relaxed">
              <Link
                href={`/${lang}/skills/${skill.slug}`}
                className="font-medium text-gray-900 hover:text-blue-600 hover:underline"
              >
                {skill.title[lang]}
              </Link>
              <span className="text-gray-400"> · {skill.category[lang]}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 常见问题 FAQ（与 FAQPage JSON-LD 一致） */}
      <section id="faq" className="mb-12 rounded-2xl border border-gray-200 bg-white p-6 md:p-8">
        <h2 className="text-xl font-bold text-gray-900 mb-4">
          {isZh ? "常见问题" : "Frequently Asked Questions"}
        </h2>
        <div className="divide-y divide-gray-200">
          {TOOLS_FAQ.map((item) => (
            <details key={item.q.en} className="group py-4">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 font-semibold text-gray-900 text-sm md:text-base">
                <span>{item.q[lang]}</span>
                <span className="text-gray-400 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
              </summary>
              <p className="mt-2.5 text-sm text-gray-600 leading-relaxed pr-6">
                {item.a[lang]}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* 上下文内链 */}
      <section className="rounded-2xl border border-gray-200 bg-gray-50 p-5 md:p-6">
        <h2 className="text-base font-bold text-gray-900 mb-3">
          {isZh ? "延伸阅读与配套指南" : "Related Guides & Empirical Research"}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <Link
            href={`/${lang}/go-global`}
            className="rounded-xl border border-gray-200 bg-white p-3.5 hover:border-blue-300 transition-colors"
          >
            <p className="font-semibold text-gray-900">
              {isZh ? "独立开发出海总指南" : "Go-Global Master Guide"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "选品、建站、SEO/GEO、收款与公司注册全路线" : "Full playbook from idea and SEO/GEO to payments & LLCs"}
            </p>
          </Link>
          <Link
            href={`/${lang}/research`}
            className="rounded-xl border border-gray-200 bg-white p-3.5 hover:border-blue-300 transition-colors"
          >
            <p className="font-semibold text-gray-900">
              {isZh ? "实证研究论文与数据集" : "Working Papers & Datasets"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "20 万结账链接支付研究、10 万+ Agent Skill 安全报告" : "200k-link MoR payments study & 105k+ agent skill security-grade data"}
            </p>
          </Link>
          <Link
            href={`/${lang}/blog`}
            className="rounded-xl border border-gray-200 bg-white p-3.5 hover:border-blue-300 transition-colors"
          >
            <p className="font-semibold text-gray-900">
              {isZh ? "全部出海实战文章" : "All Blog Articles"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "GEO 实验复盘、支付对比、英国/美国公司注册实操" : "GEO experiments, payment breakdowns, and company setup guides"}
            </p>
          </Link>
        </div>
      </section>
    </div>
  );
}
