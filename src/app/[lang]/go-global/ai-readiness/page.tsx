import type { Metadata } from "next";
import Link from "@/components/Link";
import { PERSON_REF } from "@/lib/profiles";
import { withSocialCards } from "@/lib/social";
import GoGlobalBreadcrumb from "../Breadcrumb";
import Community from "../Community";
import AiReadinessClinic from "./AiReadinessClinic";

const SITE_URL = "https://jasonzhu.ai";
const PATH = "/go-global/ai-readiness";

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
        ? "AI 网站急诊室 & 第 1 课 7 关通关小游戏：Reach → Search → Cite → Describe → Measure 五阶段体检（100 分制）"
        : "AI Website Clinic & Course 1 Game: 100-Point GEO 5-Stage & AI Readiness Checker",
      description: isZh
        ? "免费公开体检任意网站（或付费隐藏自家网站记录）：7 关 28 项真实 HTTP 检查。总分只算 24 项核心检查、折算成 100，4 项实验标准单列；测不出来的项不计分。读 robots.txt 里对 AI 搜索爬虫的规则和 Cloudflare 托管段，并生成 Cursor / Claude Code 修复处方。"
        : "Free check of any site: 28 live HTTP checks in 7 levels. The score counts 24 core checks scaled to 100; untested checks are not scored. Fix prompts included.",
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

const USE_CASES = [
  {
    role: { zh: "独立开发者 / AI SaaS 创始人", en: "Indie Hacker / AI SaaS Founder" },
    scenario: {
      zh: "用 Next.js / React / Vercel 刚上线新站，GSC 收录慢、问 ChatGPT / Perplexity 完全搜不到自家产品。",
      en: "Launching a new Next.js, React, or Vercel site that indexes slowly and never shows up in ChatGPT or Perplexity answers.",
    },
    output: {
      zh: "30 秒查出 robots.txt 有没有把 AI 搜索爬虫挡在外面、是否因纯 CSR 渲染导致无 JS 正文为空，并直接复制一份 Cursor / Claude Code 修复 Prompt。防火墙拒绝我们测试请求的，会标成线索让你去日志里核对。",
      en: "In 30 seconds, see whether robots.txt keeps AI search crawlers out, whether the HTML is empty without JavaScript, or whether Organization JSON-LD is missing, and copy a ready-to-run Cursor / Claude Code patch prompt. A firewall that refuses our test requests is flagged as a lead to check in your logs.",
    },
  },
  {
    role: { zh: "技术 SEO / GEO 负责人", en: "Technical SEO / GEO Engineer" },
    scenario: {
      zh: "接手客户或公司独立站做技术体检，需要把「真影响抓取引用的必做项」和「llms.txt / WebMCP 这类实验标准」拆开排优先级。",
      en: "Auditing a production or client domain and separating real crawl/indexing blockers from experimental checkboxes like llms.txt or WebMCP.",
    },
    output: {
      zh: "直接输出两层口径：24 项核心基础分（/100）决定先修哪些阻断项，4 项实验标准（/17）单独标记为选做，避免团队在低收益项上空转。",
      en: "Get a two-tier breakdown: 24 Core checks (0–100 Core Score) for P0 engineering tickets plus 4 clearly badged Experimental checks (/17) so teams never waste sprints on low-ROI items.",
    },
  },
  {
    role: { zh: "出海内容站 / 目录站站长", en: "Directory & Content Site Operator" },
    scenario: {
      zh: "想横向对比自己网站和行业头部竞品（如 glama.ai、skills.sh）在抓取放行、Schema 实体与首段切片上的差距。",
      en: "Benchmarking your site against niche leaders on bot access, Schema.org entities, sitemap hygiene, and lead passage chunks.",
    },
    output: {
      zh: "一键对比 7 关分项得分、查看 AI 无 JS 提取到的首段 260 字符切片是否自带品牌名，改完代码后复诊核验涨分幅度（Score Delta）。",
      en: "Compare 7-level category scores side-by-side, inspect the exact 260-char no-JS lead chunk AI extracts for brand attribution, and verify score delta after deploying fixes.",
    },
  },
];

const HOW_TO_STEPS = [
  {
    step: "01",
    title: { zh: "输入域名，服务端实时并发探测 28 项 HTTP 指标", en: "Enter any domain for 28 live server-side HTTP checks" },
    desc: {
      zh: "直接向目标域名的 robots.txt（含 Cloudflare Managed 注入检测）、AI Assistants 实时抓取（ChatGPT-User / Claude-User / Perplexity-User）、首页无 JS HTML、sitemap.xml、随机 404 路径、/llms.txt 与 /.well-known/mcp/server-card.json 发起真实请求，不依赖第三方估算分。",
      en: "Probes robots.txt (including Cloudflare Managed injection), live AI Assistants fetch (ChatGPT-User / Claude-User / Perplexity-User), raw no-JS HTML, sitemap.xml, a random 404 URL, /llms.txt, and /.well-known/mcp/server-card.json directly — no third-party authority guesses.",
    },
  },
  {
    step: "02",
    title: { zh: "先看「核心基础分 /100」，再决定要不要做 4 项实验标准", en: "Prioritize the 24 Core checks before the 4 Experimental protocols" },
    desc: {
      zh: "先清掉第 1–5 关的红灯（AI 爬虫与聊天助手放行、SSR 正文可读、Sitemap/404 卫生、JSON-LD 实体与公开价格）；llms.txt、WebMCP 等 4 项带「实验标准」标签，按需选做即可。",
      en: "Fix Level 1–5 blockers first (crawler & AI Assistant access, SSR text, sitemap/404 hygiene, JSON-LD entities, public pricing). Treat the 4 Experimental badges as optional forward-looking upgrades.",
    },
  },
  {
    step: "03",
    title: { zh: "一键复制修复处方交给 Cursor / Claude Code，上线后复诊验分", en: "Paste the generated fix prompt into Cursor / Claude Code & re-scan" },
    desc: {
      zh: "最该先修的 5 项直接给出实测证据和可执行的代码修改指令；其余扣分项的修法和合并好的一键修复 Prompt 填邮箱解锁，完整报告同时发到邮箱。部署后回到本页重新体检，自动对比上次得分显示复诊涨分（+X 分）。",
      en: "Your top 5 fixes come with live evidence and a ready-to-run code-change prompt. The remaining fixes and the combined one-click prompt unlock with your email, and the full report is sent to your inbox. Re-scan after deploying to measure your score delta.",
    },
  },
];

const CLINIC_FAQ = [
  {
    q: {
      zh: "为什么总分只算 24 项核心检查，4 项实验标准单列？",
      en: "Why does the score count only the 24 core checks, with the 4 experimental standards shown apart?",
    },
    a: {
      zh: "24 项核心检查查的是被抓到、被读懂的前提：爬虫进得来、不执行 JS 也读得到正文、Sitemap 和状态码干净、JSON-LD 说清你是谁。它们过了不等于会被引用，那还要看内容本身和站外有没有人提到你；但这些没过，后面都谈不上。/llms.txt、WebMCP 和 MCP Server Card 还是早期的实验标准，我们没见到它们影响引用的证据。所以从 2026-12-25 起，总分只算这 24 项（折算成 100），4 项实验标准单列、不计入总分，也不决定等级；之前的旧报告是 28 项直接相加，页面上会标明。",
      en: "The 24 core checks cover the preconditions for being crawled and understood: crawlers can get in, the text is readable without JavaScript, the sitemap and status codes are clean, and JSON-LD says who you are. Passing them does not mean you will be cited, which also depends on the content itself and on who else mentions you; failing them means the rest does not matter yet. /llms.txt, WebMCP and MCP Server Card are still early experimental specs, and we have seen no evidence that they affect citations. So from 2026-12-25 the score counts these 24 checks only (scaled to 100); the 4 experimental standards are shown apart, are not in the score and do not decide the grade. Older reports added up all 28 checks, and the page says so on them.",
    },
  },
  {
    q: {
      zh: "没有配 /llms.txt 或 WebMCP，会影响被 ChatGPT 或 Perplexity 引用吗？",
      en: "Will skipping /llms.txt or WebMCP hurt my citations in ChatGPT or Perplexity?",
    },
    a: {
      zh: "我们没见到会影响的证据：Google 说它不用 llms.txt，我们自己网站的爬虫日志里，AI 爬虫也很少来取它；WebMCP 和 MCP Server Card 更新。所以这 4 项单列、不计入总分。先把核心检查过了（AI 搜索爬虫放行、无 JS 可读正文、干净 Sitemap、完整 JSON-LD），再考虑要不要做它们。",
      en: "We have seen no evidence that it does: Google says it does not use llms.txt, and in our own sites' crawler logs AI crawlers rarely fetch it; WebMCP and MCP Server Card are newer still. That is why these 4 checks are shown apart and are not in the score. Get the core checks to pass first (AI search crawlers allowed, text readable without JavaScript, a clean sitemap, complete JSON-LD), then decide whether to add them.",
    },
  },
  {
    q: {
      zh: "为什么很多 React / Vite / Next.js 网站在「第 2 关：无 JS 可读」直接拿 0 分？",
      en: "Why do many React / Vite / SPA websites score 0 on Level 2 (Content readable without JS)?",
    },
    a: {
      zh: "OpenAI 的 GPTBot / OAI-SearchBot、Anthropic 的 ClaudeBot 和 PerplexityBot 大多只抓取服务端首次返回的原始 HTML，不执行客户端 JavaScript。如果页面初始 HTML 里只有空的 <div id=\"root\"></div>，AI 爬虫看到的几乎是空白页。改为 SSR / SSG 预渲染即可直接拿满这 8 分。",
      en: "GPTBot, OAI-SearchBot, ClaudeBot, and PerplexityBot fetch raw server HTML without executing client-side JavaScript. If your initial response is an empty <div id=\"root\"></div>, AI crawlers see nothing. Switching key landing pages to SSR or static pre-rendering immediately recovers those 8 points.",
    },
  },
  {
    q: {
      zh: "网站接入了 Cloudflare，第 1 关为什么写「拒绝了测试请求」或「没测出来」？",
      en: "My site uses Cloudflare. Why does Level 1 say a test request was refused, or could not be tested?",
    },
    a: {
      zh: "我们是从自己的服务器、带着 ChatGPT-User 这类名字去请求你的首页，不是真的 AI 爬虫。Cloudflare 的 Bot Fight Mode、「屏蔽 AI 爬虫」或质询页会拒绝这种请求（403 或 Just a moment 页面），但它对来自 OpenAI、Anthropic 真实 IP 的请求可能照常放行。所以这一项只写「拒绝了测试请求」，不计分，当成线索：去 Cloudflare 的 Security → Events 或服务器日志里，看真实的 ChatGPT-User、OAI-SearchBot、PerplexityBot 拿到的是不是 200。超时或没有回应的写「没测出来」，同样不计分。",
      en: "We send the request from our own server with a name such as ChatGPT-User; we are not the real AI crawler. Cloudflare Bot Fight Mode, 'Block AI Bots' or a challenge page will refuse such a request (HTTP 403 or a 'Just a moment' page), yet may still let requests from OpenAI's or Anthropic's real IP addresses through. So the check only says that a test request was refused, is not scored, and is a lead: in Cloudflare Security → Events or your server logs, see whether the real ChatGPT-User, OAI-SearchBot and PerplexityBot get HTTP 200. A timeout or no answer is reported as not tested, also unscored.",
    },
  },
  {
    q: {
      zh: "体检是免费的吗？为什么看完整整改清单要填邮箱？",
      en: "Is the audit free? Why does the full fix list ask for my email?",
    },
    a: {
      zh: "体检本身免费、不用注册：总分、28 项逐项结果、竞品对比，以及最该先修的 5 项的实测证据和修复指令，都直接给。其余扣分项的修法和合并好的一键修复 Prompt 需要填一个邮箱解锁，完整报告会同时发到这个邮箱，方便转给开发同事。邮箱只用来发这份报告，Jason 可能就体检结果给你回一封邮件；不会把你加进任何邮件列表。",
      en: "The audit is free with no sign-up: your score, all 28 check results, the competitor comparison, and the evidence and fix prompt for your 5 highest-priority issues are shown right away. The fixes for the remaining issues and the combined one-click fix prompt unlock when you enter an email address, and the full report is sent to that address so you can forward it to your developer. The email is used to send this report, and Jason may follow up personally about your results. You are not added to any mailing list.",
    },
  },
  {
    q: {
      zh: "免费体检记录会公开吗？如果不想让同行看到我的新站域名怎么办？",
      en: "Are free scans public? How do I keep an unreleased domain private?",
    },
    a: {
      zh: "免费体检默认会收录进下方的公开病历库（方便社区横向学习）。如果你的新站正处于保密测试期、不想被同行查到域名或体检短板，可以点击报告右上角「隐藏此站公开记录」申请榜单隐身。",
      en: "Free scans are listed in the public directory below so founders can learn from real benchmarks. If you are auditing a stealth domain, click 'Hide Public Record' on the report header to delist it from public rankings.",
    },
  },
  {
    q: {
      zh: "这个在线急诊室和开源的 ai-visibility-checker CLI 有什么区别？",
      en: "How does this live clinic relate to the open-source ai-visibility-checker CLI?",
    },
    a: {
      zh: "两者同源，均由 Jason Zhu 维护。原 GitHub 命令行工具（zhuyansen/ai-visibility-checker）已完成归档，最新口径（拆出核心分 vs 实验标准、GEO 五阶段漏斗、首段切片预览和一键 Cursor / Claude Code 处方）统一在当前在线版持续更新。",
      en: "Both were built by Jason Zhu. The standalone CLI repo (zhuyansen/ai-visibility-checker) has been archived, and this live clinic is now the actively maintained version with unified Core vs. Experimental scoring, 5-stage funnel diagnosis, lead-chunk preview, and one-click fix prompts.",
    },
  },
];

const L1_TO_L4_CURRICULUM = [
  {
    layer: "L1",
    stage: "1. Reach → 2. Search",
    title: {
      zh: "L1：抓取与入库 (Crawl & Pretrain)",
      en: "L1: Crawl & Pretrain",
    },
    jargon: {
      zh: "收录、蜘蛛池、外链权重、pSEO 批量铺页",
      en: "Indexing, spider pools, link juice, pSEO mass pages",
    },
    irMotherTongue: {
      zh: "候选集准入 (Candidate Admission) + 图中心性配额 + 预训练近重复去重",
      en: "Candidate Admission + Graph Centrality Quota + Near-Duplicate Dedup",
    },
    lockedSecret: {
      zh: "🔒 内部实验闭环（第 1 周）：新域名抓取配额安全红线与防模板折叠实验（会员专享，不对外公开）",
      en: "🔒 Week 1 Closed-Loop Lab: Domain crawl quota thresholds & anti-folding rules (Members Only)",
    },
  },
  {
    layer: "L2",
    stage: "4. Describe",
    title: {
      zh: "L2：实体与本体 (Entity & Ontology)",
      en: "L2: Entity & Ontology",
    },
    jargon: {
      zh: "品牌词、Schema、E-E-A-T、知识面板",
      en: "Brand keywords, Schema, E-E-A-T, Knowledge Panel",
    },
    irMotherTongue: {
      zh: "知识图谱实体对齐 (Entity Resolution) + EAV 三元组 (Entity-Attribute-Value) 唯一性校验",
      en: "Knowledge Graph Entity Resolution + EAV Triple Uniqueness Verification",
    },
    lockedSecret: {
      zh: "🔒 内部实验闭环（第 2 周）：公域无唯一 item_id 下的跨源实体对齐与防分裂实验（会员专享，不对外公开）",
      en: "🔒 Week 2 Closed-Loop Lab: Cross-source entity alignment & split prevention (Members Only)",
    },
  },
  {
    layer: "L3",
    stage: "2. Search",
    title: {
      zh: "L3：召回与扇出 (Retrieval & Fan-out)",
      en: "L3: Retrieval & Fan-out",
    },
    jargon: {
      zh: "关键词密度、长尾词、Query Fan-out",
      en: "Keyword density, long-tail keywords, Query Fan-out",
    },
    irMotherTongue: {
      zh: "Query Rewriting / Expansion (Suggest 下拉框与多路召回) + 双塔向量 / BM25 混合召回",
      en: "Query Rewriting / Expansion + Dual-Tower Vector / BM25 Hybrid Retrieval",
    },
    lockedSecret: {
      zh: "🔒 内部实验闭环（第 3 周）：AI 后台多路改写扇出规律与跨语种高召回词槽实验（会员专享，不对外公开）",
      en: "🔒 Week 3 Closed-Loop Lab: Background query fan-out patterns & cross-lingual retrieval slots (Members Only)",
    },
  },
  {
    layer: "L4",
    stage: "3. Cite → 4. Describe",
    title: {
      zh: "L4：切片重排与生成 (Chunking & Synthesis)",
      en: "L4: Chunking & Synthesis",
    },
    jargon: {
      zh: "BLUF、Listicle 排名、被引用 vs 被点名",
      en: "BLUF, Listicle ranking, Cited vs Named",
    },
    irMotherTongue: {
      zh: "Passage Chunking (首段核心词窗) + Cross-Encoder 重排 + 生成归因 (Citation vs Naming)",
      en: "Passage Chunking + Cross-Encoder Reranking + Generation Attribution",
    },
    lockedSecret: {
      zh: "🔒 内部实验闭环（第 4 周）：黄金切片词窗参数、结构化重排矩阵与防白嫖品牌绑定实验（会员专享，不对外公开）",
      en: "🔒 Week 4 Closed-Loop Lab: Golden chunk window formula & brand self-attribution matrix (Members Only)",
    },
  },
];

export default async function AiReadinessPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: "zh" | "en" = rawLang === "en" ? "en" : "zh";
  const isZh = lang === "zh";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: isZh
          ? "AI 网站急诊室 & GEO 五阶段 × 7 关通关小游戏"
          : "AI Website Clinic & GEO 5-Stage 7-Level Readiness Game",
        url: `${SITE_URL}/${lang}${PATH}`,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "All",
        creator: PERSON_REF,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        description: isZh
          ? "7 关 28 项真实 HTTP 检查：总分只算 24 项核心检查、折算成 100，4 项实验标准单列，测不出来的项不计分。公开检查任意网站具不具备被 Google、ChatGPT、Claude、Perplexity 抓取和读懂的前提。"
          : "28 live HTTP checks in 7 levels. The score counts 24 core checks scaled to 100, 4 experimental agent standards are shown apart, and checks that could not be tested are not scored. It checks whether a site meets the preconditions for being crawled and understood by Google, ChatGPT, Claude and Perplexity.",
      },
      {
        "@type": "FAQPage",
        mainEntity: CLINIC_FAQ.map((item) => ({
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
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 月榜入口：手机上不放这里（会折成三行、行尾挂着「·」，还把输入框往下挤），挪到体检工具下面 */}
      <div className="mb-6 hidden sm:flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-gray-500">
        <Link
          href={`/${lang}/geo`}
          className="inline-flex items-center gap-1 hover:text-gray-900 transition-colors"
        >
          <span>{isZh ? "Jason Zhu GEO 实证月榜" : "Jason Zhu GEO"}</span>
          <span aria-hidden="true">→</span>
        </Link>
        <span className="text-gray-300" aria-hidden="true">·</span>
        <Link
          href={`/${lang}/geo/payments-mor`}
          className="inline-flex items-center gap-1 hover:text-gray-900 transition-colors"
        >
          <span>
            {isZh
              ? "月榜 #1：AI 收款与 MoR 推荐榜"
              : "Index #1: Payments & MoR Answer Index"}
          </span>
          <span aria-hidden="true">→</span>
        </Link>
        <span className="text-gray-300" aria-hidden="true">·</span>
        <Link
          href={`/${lang}/geo/ai-readiness-100`}
          className="inline-flex items-center gap-1 hover:text-gray-900 transition-colors"
        >
          <span>
            {isZh
              ? "月榜 #2：Top 100 AI SaaS 可读性实测"
              : "Index #2: Top 100 AI SaaS Readiness"}
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      <GoGlobalBreadcrumb
        lang={lang}
        here={isZh ? "AI 网站诊断" : "AI Readiness Audit"}
        path="/ai-readiness"
      />

      {/* 极简结果导向标题区 */}
      <header className="mb-8">
        <p className="text-xs font-medium uppercase tracking-wider text-gray-500 mb-2">
          {isZh
            ? "免费 AI 网站诊断 · 24 项核心基础 + 4 项实验标准 · 3 秒出结果"
            : "Free AI Readiness Audit · 24 Core + 4 Experimental Checks · Live in 3s"}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900 mb-3">
          {isZh ? "看看 AI 是如何读取你的网站的" : "See how AI reads your website"}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-2xl">
          {isZh
            ? "输入域名，实时检测 ChatGPT、Perplexity、Gemini 等 AI 爬虫能否访问、读懂并引用你的网站，支持竞品同屏 PK、生成永久报告链接和 Cursor / Claude Code 修复指令。"
            : "Check whether ChatGPT, Perplexity, and Gemini crawlers can reach, read, and cite your site — compare with competitors, share a permanent report link, and copy a ready-to-paste fix prompt."}
        </p>
      </header>

      <AiReadinessClinic lang={lang} />

      {/* 手机上的月榜入口（电脑上在页面最上面） */}
      <nav
        aria-label={isZh ? "GEO 月榜" : "GEO indices"}
        className="sm:hidden mt-6 rounded-xl border border-gray-200 divide-y divide-gray-100 text-sm"
      >
        {[
          { href: `/${lang}/geo`, label: isZh ? "Jason Zhu GEO 实证月榜" : "Jason Zhu GEO" },
          {
            href: `/${lang}/geo/payments-mor`,
            label: isZh ? "月榜 #1：AI 收款与 MoR 推荐榜" : "Index #1: Payments & MoR Answer Index",
          },
          {
            href: `/${lang}/geo/ai-readiness-100`,
            label: isZh ? "月榜 #2：Top 100 AI SaaS 可读性实测" : "Index #2: Top 100 AI SaaS Readiness",
          },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex items-center justify-between gap-3 px-4 py-3 text-gray-700 hover:text-gray-900 transition-colors"
          >
            <span>{l.label}</span>
            <span aria-hidden="true" className="text-gray-400">→</span>
          </Link>
        ))}
      </nav>

      {/* 进阶技术参考：默认折叠，不打断主阅读流 */}
      <details className="mt-12 group rounded-2xl border border-gray-200 bg-white">
        <summary className="flex items-center justify-between gap-4 px-6 py-4 cursor-pointer list-none select-none">
          <div>
            <p className="text-sm font-semibold text-gray-900">
              {isZh
                ? "进阶原理：这 28 项检测如何对应检索（IR）、图谱（KG）与 RAG 底层架构？"
                : "Under the hood: How these 28 checks map to IR, Knowledge Graph & RAG"}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              {isZh
                ? "适合想深入了解 GEO L1–L4 底层机制与适用场景的开发者展开查阅"
                : "Expand for the L1–L4 technical architecture & 3-step workflow"}
            </p>
          </div>
          <span className="text-xs font-medium text-gray-500 group-open:hidden whitespace-nowrap">
            {isZh ? "展开 +" : "Expand +"}
          </span>
          <span className="text-xs font-medium text-gray-500 hidden group-open:inline whitespace-nowrap">
            {isZh ? "收起 −" : "Collapse −"}
          </span>
        </summary>

        <div className="px-6 pb-6 pt-3 border-t border-gray-100 space-y-6">
          <div className="grid gap-3 md:grid-cols-3">
            {USE_CASES.map((uc) => (
              <div key={uc.role.en} className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                <p className="text-xs font-semibold text-gray-900 mb-1">{uc.role[lang]}</p>
                <p className="text-xs text-gray-600 leading-relaxed">{uc.output[lang]}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {HOW_TO_STEPS.map((s) => (
              <div key={s.step} className="rounded-xl border border-gray-200 bg-white p-4">
                <p className="text-xs font-mono font-semibold text-emerald-700 mb-1">
                  STEP {s.step}
                </p>
                <p className="text-xs font-semibold text-gray-900 mb-1">{s.title[lang]}</p>
                <p className="text-xs text-gray-500 leading-relaxed">{s.desc[lang]}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                  <th className="py-3 pr-4">{isZh ? "层级" : "Layer"}</th>
                  <th className="py-3 px-3">{isZh ? "常见说法" : "Common Terms"}</th>
                  <th className="py-3 px-3">{isZh ? "底层机制（IR / KG / RAG）" : "Underlying Mechanism"}</th>
                  <th className="py-3 pl-3">{isZh ? "进阶实战" : "Deep Dive"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {L1_TO_L4_CURRICULUM.map((row) => (
                  <tr key={row.layer}>
                    <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                      <span className="font-semibold text-gray-900">{row.layer}</span>
                      <span className="block text-xs text-gray-500">{row.stage}</span>
                    </td>
                    <td className="py-3.5 px-3 align-top text-xs text-gray-600 leading-relaxed">
                      {row.jargon[lang]}
                    </td>
                    <td className="py-3.5 px-3 align-top text-xs text-gray-800 leading-relaxed">
                      {row.irMotherTongue[lang]}
                    </td>
                    <td className="py-3.5 pl-3 align-top">
                      <Link
                        href={`/${lang}/club`}
                        className="text-xs text-emerald-700 hover:underline leading-relaxed"
                      >
                        {row.lockedSecret[lang]} →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-400 leading-relaxed">
            {isZh
              ? "评分维度基于 7 类 100 分制（拆出 24 项核心基础分与 4 项实验标准，共 28 项，含 AI Assistants 实测抓取与 Cloudflare Managed robots.txt 注入检测）；检测引擎与文案为本站独立实现，CLI 版开源在 GitHub（zhuyansen/ai-visibility-checker）。"
              : "The 7-category, 28-check rubric (100 pts, separating 24 core checks from 4 experimental standards, including live AI Assistants fetch and Cloudflare Managed robots.txt detection) extends the Hostinger AI Visibility Checker framework; scanner and copy are independently built, with the archived CLI at github.com/zhuyansen/ai-visibility-checker."}
          </p>
        </div>
      </details>

      {/* 常见问题 FAQ（与上方 FAQPage JSON-LD 一致，极简白底折叠） */}
      <section id="faq" className="mt-8 rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="text-base font-bold text-gray-900 mb-3">
          {isZh ? "常见问题" : "Frequently Asked Questions"}
        </h2>
        <div className="divide-y divide-gray-100">
          {CLINIC_FAQ.map((item) => (
            <details key={item.q.en} className="group py-3.5">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 font-medium text-gray-900 text-sm">
                <span>{item.q[lang]}</span>
                <span className="text-gray-400 group-open:rotate-45 transition-transform text-base leading-none">
                  +
                </span>
              </summary>
              <p className="mt-2 text-xs text-gray-600 leading-relaxed pr-6">
                {item.a[lang]}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* 相关出海工具与实证研究内链 */}
      <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-gray-900 mb-3">
          {isZh ? "相关研究与免费工具" : "Related Research & Free Tools"}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <Link
            href={`/${lang}/geo/payments-mor`}
            className="rounded-xl border border-gray-200 bg-gray-50/40 p-3.5 hover:border-emerald-300 transition-colors"
          >
            <p className="font-semibold text-gray-900 text-xs">
              {isZh ? "AI 收款与 MoR 推荐月榜" : "Payments & MoR Answer Index"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "四大 AI 实时推荐率 × 20 万真实卖家" : "4-engine AI picks vs. 200k real sellers"}
            </p>
          </Link>
          <Link
            href={`/${lang}/research/ai-crawlers`}
            className="rounded-xl border border-gray-200 bg-gray-50/40 p-3.5 hover:border-gray-300 transition-colors"
          >
            <p className="font-semibold text-gray-900 text-xs">
              {isZh ? "AI 爬虫实测数据" : "AI Crawler Empirical Data"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "看各大 AI 爬虫真实抓取与引用行为" : "Real crawl vs. citation logs across AI bots"}
            </p>
          </Link>
          <Link
            href={`/${lang}/go-global/payments`}
            className="rounded-xl border border-gray-200 bg-gray-50/40 p-3.5 hover:border-gray-300 transition-colors"
          >
            <p className="font-semibold text-gray-900 text-xs">
              {isZh ? "海外收款平台选择器" : "Payment Platform Picker"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "按主体与费率对比 Stripe / Paddle / Creem / Dodo" : "Compare MoR & gateway fees and rules"}
            </p>
          </Link>
          <Link
            href={`/${lang}/go-global`}
            className="rounded-xl border border-gray-200 bg-gray-50/40 p-3.5 hover:border-gray-300 transition-colors"
          >
            <p className="font-semibold text-gray-900 text-xs">
              {isZh ? "独立开发出海总指南" : "Go-Global Master Guide"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "从选品、建站、SEO/GEO 到收款开户全路线" : "End-to-end roadmap from SEO/GEO to payments"}
            </p>
          </Link>
        </div>
      </section>

      <div className="mt-10">
        <Community lang={lang} />
      </div>
    </div>
  );
}
