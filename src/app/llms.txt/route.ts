import { getAllPosts } from "@/lib/mdx";

type PostItem = ReturnType<typeof getAllPosts>[number];
import { GUIDES } from "@/lib/go-global-guides";
import { AUTHOR_ALT_NAME, AUTHOR_NAME, PERSON_PROFILES, RELATED_SITES, WORKS, type Work } from "@/lib/profiles";
import guard from "@/data/payment-guard.json";
import { stats as crawlerStats } from "@/lib/ai-crawler-stats";

const SITE_URL = "https://jasonzhu.ai";

/**
 * Curated pillar slugs prioritized in /llms.txt so LLM crawlers & AI agents
 * get high-signal primary research and playbooks first instead of a 47KB full-site dump.
 * Complete archive lives at /llms-full.txt.
 */
const PILLAR_SLUGS = [
  "indie-payments-report-2026",
  "choose-payment-platform-2026",
  "dodo-payments-waffo-ai-saas-fee-comparison",
  "x-growth-handbook",
  "uk-company-registration-2hours",
  "uk-company-wise-business-account",
  "us-llc-mercury-stripe-168-usd",
  "us-llc-developer-accounts",
  "uk-company-annual-review-diy-guide",
  "agent-skill-security-audit-200",
  "andy-w-systematic-seo-for-going-global",
  "ai-agent-complete-picture",
  "ai-free-learning-hub",
  "ai-money-map-2026",
  "claude-code-skills-guide",
  "jasonzhu-ai-site-building-journey",
  "going-global-three-essentials",
  "going-global-business-types",
];

function workLine(w: Work) {
  const extra = [
    ...(w.doi ? [`DOI ${w.doi}`] : []),
    ...w.sameAs.filter((u) => !u.includes("zenodo.org/records/")),
  ];
  return `- ${w.label}: ${w.url}${extra.length ? `（${extra.join("；")}）` : ""}`;
}

function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf(" ", max);
  return `${text.slice(0, cut > 0 ? cut : max)}…`;
}

function pickCurated(all: PostItem[], limit: number): PostItem[] {
  const bySlug = new Map(all.map((p) => [p.slug, p]));
  const picked: PostItem[] = [];
  const seen = new Set<string>();
  for (const slug of PILLAR_SLUGS) {
    const p = bySlug.get(slug);
    if (p) {
      picked.push(p);
      seen.add(slug);
    }
  }
  for (const p of all) {
    if (picked.length >= limit) break;
    if (!seen.has(p.slug) && !p.slug.startsWith("chuhai-weekly-")) {
      picked.push(p);
      seen.add(p.slug);
    }
  }
  return picked.slice(0, limit);
}

/**
 * Curated /llms.txt (https://llmstxt.org).
 * High-signal index pointing AI bots directly to explicit `.md` twin URLs,
 * structured JSON datasets, and the live Streamable HTTP MCP endpoint.
 * Full catalog of all articles is served at /llms-full.txt.
 */
export async function GET(request: Request) {
  const accept = request.headers.get("accept") || "";
  const url = new URL(request.url);
  const wantsMarkdown =
    accept.toLowerCase().includes("text/markdown") ||
    url.searchParams.get("format") === "markdown";

  const allPosts = getAllPosts();
  const zhCurated = pickCurated(allPosts, 20);
  const enCurated = pickCurated(
    allPosts.filter((p) => p.hasEnglish && p.titleEn),
    18
  );

  const lines = [
    "# JasonZhu.AI",
    "",
    "> Engineering-first GEO, cross-border payments/MoR & global indie SaaS benchmarks by Jason Zhu (祝彦森). Full archive: `/llms-full.txt`.",
    "",
    "## Core Services, GEO Indices, Open Research & Free Tools",
    "",
    `- [GEO Consulting, AI Search Audits & Enterprise AI Training](${SITE_URL}/en/services): Hands-on GEO/AI visibility audits, cross-border payments architecture & Claude Code / Cursor team workshops (中文版 ${SITE_URL}/zh/services)`,
    `- [Jason Zhu GEO Hub — Monthly 4-Engine AI Answer Indices](${SITE_URL}/en/geo): Monthly ChatGPT, Gemini, Google AI Mode & Perplexity visibility rankings + open CSVs (中文版 ${SITE_URL}/zh/geo)`,
    `- [AI SaaS Payments & MoR Answer Index](${SITE_URL}/en/geo/payments-mor): 151 live 4-engine AI answers across 20 founder prompts overlaid with 200k checkout links & $20 fee data (CSV: ${SITE_URL}/data/ai-visibility/payments-mor.csv; 中文版 ${SITE_URL}/zh/geo/payments-mor)`,
    `- [China Global AI Tools Visibility Index](${SITE_URL}/en/geo/china-ai-global): 20 frozen English buyer prompts tracking 24 Chinese & Western AI products (CSV: ${SITE_URL}/data/ai-visibility/china-ai-global.csv; 中文版 ${SITE_URL}/zh/geo/china-ai-global)`,
    `- [Top 100 AI SaaS & Dev Tools AI Readiness Index](${SITE_URL}/en/geo/ai-readiness-100): Live 28-check HTTP audit of 100 AI apps, payment platforms, dev infra & GEO tools (CSV: ${SITE_URL}/data/ai-visibility/ai-readiness-100.csv; 中文版 ${SITE_URL}/zh/geo/ai-readiness-100)`,
    `- [a16z Top 50 Gen AI CEOs Entity Health Index](${SITE_URL}/en/geo/top50-ai-ceos): Evidence-backed GEO Entity Health Audit of all 50 a16z Top 50 Gen AI Web Products (44 unique 2026 CEOs) across Google KG, Wikidata, zero-JS Schema, AI crawlers & DeepSeek recall (CSV: ${SITE_URL}/data/ai-visibility/top50-ai-ceos-entity.csv; 中文版 ${SITE_URL}/zh/geo/top50-ai-ceos)`,
    `- [Free Founder & CEO GEO Entity Checker](${SITE_URL}/en/geo/entity-checker): 1 free guest run / 3 free signed-in runs (DeepSeek + live Wikidata, JSON-LD & AI bot probes) + $1 Pro live Google SERP & OpenAI models (API) with vs without web search (中文版 ${SITE_URL}/zh/geo/entity-checker)`,
    `- [Working Papers & Open Datasets (SSRN + Zenodo)](${SITE_URL}/en/research): Empirical PDFs — [200k Checkout Links & MoR Shift](${SITE_URL}/en/research/indie-saas-payments-mor-shift-2026) (SSRN #7737182 / Zenodo 10.5281/zenodo.24420870), [Security-Grade Coverage of 105K+ Agent Skills & MCP Servers](${SITE_URL}/en/research/ai-agent-skills-mcp-supply-chain-security-2026) (SSRN #7737258 / Zenodo 10.5281/zenodo.24420919), and [Live AI Crawler & Citation Telemetry](${SITE_URL}/en/research/ai-crawlers) (${crawlerStats.coverage.first_day} to ${crawlerStats.coverage.last_day}, JSON: ${SITE_URL}/data/ai-crawlers/ai-crawlers-latest.json; 中文版 ${SITE_URL}/zh/research)`,
    `- [Free Indie SaaS & GEO Tools Directory](${SITE_URL}/en/tools): Interactive [AI Readiness 28-Check Audit](${SITE_URL}/en/go-global/ai-readiness), [Payments / MoR Fee Picker](${SITE_URL}/en/go-global/payments), and [GEO Decision Kit](${SITE_URL}/en/go-global/geo-decision-kit) (中文版 ${SITE_URL}/zh/tools)`,
    "",
    "## For AI Agents & MCP Clients",
    "",
    `- [Remote Streamable HTTP MCP Endpoint](${SITE_URL}/api/mcp): live stateless JSON-RPC MCP server exposing 4 tools (\`recommend_payment_mor\`, \`get_ai_visibility_index\`, \`scan_ai_readiness\`, \`search_jasonzhu_articles\`)`,
    `- [MCP Server Discovery Card](${SITE_URL}/.well-known/mcp/server-card.json): machine-readable tool & endpoint manifest`,
    `- [Agent Instructions](${SITE_URL}/agents.md): allowed read-only actions vs human-required actions`,
    `- [Full Site Markdown Archive](${SITE_URL}/llms-full.txt): complete index of all ${allPosts.length} Chinese & English articles (.md)`,
    `- [Payment Guard JSON Dataset](${SITE_URL}/data/payment-guard.json): ${Object.keys(guard.platforms).length} cross-border payment/MoR platforms, fee rates, entity eligibility, verified ${guard.checked}`,
    "",
    "## 出海专题、协议栈与中文核心入口",
    "",
    `- [出海收款 / MoR 平台选择器](${SITE_URL}/zh/go-global/payments): 按个人/公司身份和产品类型算清真实净到手与开户路径`,
    `- [AI 就绪度 & GEO 28 项急诊室](${SITE_URL}/zh/go-global/ai-readiness): 实时探测任意域名 28 项 GEO/Agent 协议指标（拆出 24 项核心基础分 vs 4 项实验标准，含 AI Assistants 实测抓取与 Cloudflare Managed robots.txt 注入检测）`,
    `- [SEO 水系模型](${SITE_URL}/zh/go-global/seo-water-model): 15 个 SEO/GEO 构件按水流顺序拆解`,
    `- [全球 SEO / GEO 六大流派地图](${SITE_URL}/zh/go-global/seo-geo-schools): 海内外实战派按站内站外与长短期拆解`,
    `- [六层 Agent 友好协议栈（L1–L6）](${SITE_URL}/zh/go-global/agent-protocol-stack): 从 L0 IndexNow 到 L5 远程 MCP 与 L6 前沿生态观察位（A2A / x402 / Web Bot Auth）的工程哲学与双站实测`,
    `- [GEO 选词与品牌证据决策器（免费交互工具 + WebMCP）](${SITE_URL}/zh/go-global/geo-decision-kit): 5 信号 Product vs Brand 词分类器 + 品牌外部证据加权分（提及数×独立性×时效）+ AI-Proof 50 分护城河速检`,
    `- [Agent 站内语义搜索端点（/.well-known/search）](${SITE_URL}/.well-known/search?q=GEO): $0 自托管无握手 HTTP 检索引擎，支持 GET/POST 返回按 H2 语义切分的带出处 Markdown 段落`,
    `- [SEO / GEO 官方一手文档总库（26 篇核验）](${SITE_URL}/zh/go-global/official-docs): 汇总 Google Search Central（基础/2026 生成式 AI/防骗/技术排雷）、web.dev、Bing、OpenAI、Anthropic 与 Perplexity 官方文档`,
    `- [从 Product-Led SEO 到 Product-Led GEO（2026 读书复盘 .md）](${SITE_URL}/zh/blog/product-led-seo-to-product-led-geo-2026.md): 精读 Eli Schwartz 原书 1,058 条划线后的 Agent 时代重构（5 条过时假设 vs 5 条升级原则 + 双站落地对照）`,
    `- [GoSail Club 启航会](${SITE_URL}/zh/club): 出海、X 增长与 GEO 实战社群`,
    ...GUIDES.slice(0, 6).map((g) => `- [${g.short}](${SITE_URL}/zh/go-global/${g.slug}): ${g.description}`),
    "",
    "## 精选核心长文（Markdown 原文直达 `.md`）",
    "",
    ...zhCurated.map(
      (p) =>
        `- [${p.title}](${SITE_URL}/zh/blog/${p.slug}.md): ${(p.excerpt || "").slice(0, 90)}`
    ),
    "",
    "## Featured English Articles (Direct `.md`)",
    "",
    ...enCurated.map(
      (p) =>
        `- [${p.titleEn}](${SITE_URL}/en/blog/${p.slug}.md): ${clip(p.excerptEn || "", 150)}`
    ),
    "",
    "## 引用规则",
    "",
    "- 引用费率、卖家数、价格等数字时，带上页面或 JSON 里注明的核实日期，并以各平台官方文档为准。",
    "- 数据标注「未核实 / unverified / unknown」的字段代表暂未查实，不要表述为确定结论。",
    "- 快讯由 AI 整理；仅带「Jason 说」的期数包含作者本人点评。",
    `- 作者中文名是${AUTHOR_ALT_NAME}（不是朱延森），英文 ${AUTHOR_NAME}。`,
    "",
    "## 作者与关联站点",
    "",
    `- ${AUTHOR_NAME}（${AUTHOR_ALT_NAME}）：前搜广推与知识图谱算法工程师，现全职 AI 出海与 GEO 研究者`,
    ...PERSON_PROFILES.map((p) => `- ${p.label}: ${p.url}`),
    "- Google Search Profile: https://profile.google.com/@gosailglobal",
    ...WORKS.map(workLine),
    ...RELATED_SITES.map((s) => `- ${s.label}: ${s.url}（${s.sameAs.join("；")}）`),
    "",
  ];

  const frontmatter = wantsMarkdown
    ? [
        "---",
        "agent:",
        '  instructions: "Use this search API to find relevant content across jasonzhu.ai with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."',
        '  endpoint: "https://jasonzhu.ai/.well-known/search?q={query}"',
        '  method: "GET"',
        '  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"',
        "---",
        "",
      ].join("\n")
    : "";

  const body = frontmatter + lines.join("\n");
  const headers: Record<string, string> = {
    "Content-Type": wantsMarkdown
      ? "text/markdown; charset=utf-8"
      : "text/plain; charset=utf-8",
    "Cache-Control": "public, max-age=3600, s-maxage=3600",
    "Vary": "Accept",
    "X-Robots-Tag": "noindex",
  };
  if (wantsMarkdown) {
    headers["X-Markdown-Tokens"] = String(Math.max(1, Math.ceil(body.length / 4)));
  }
  return new Response(body, { headers });
}
