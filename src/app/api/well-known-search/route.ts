import { NextResponse } from "next/server";
import { getAllPosts, getPostBySlug } from "@/lib/mdx";

const SITE_URL = "https://jasonzhu.ai";

interface SearchHit {
  title: string;
  section: string;
  url: string;
  markdownUrl: string | null;
  date: string | null;
  score: number;
  passage: string;
}

const CORE_TOOLS: {
  titleZh: string;
  titleEn: string;
  urlZh: string;
  urlEn: string;
  keywords: string;
  passageZh: string;
  passageEn: string;
}[] = [
  {
    titleZh: "AI 网站急诊室（26 项 AI 就绪度 + L6 前沿探针 + 14 天复测）",
    titleEn: "AI Readiness Clinic (26-Check GEO Audit + L6 Watchlist + 14-Day Re-Check)",
    urlZh: `${SITE_URL}/zh/go-global/ai-readiness`,
    urlEn: `${SITE_URL}/en/go-global/ai-readiness`,
    keywords: "ai readiness clinic geo audit mcp webmcp llms.txt schema robots.txt a2a x402 well-known search 急诊室 体检 就绪度",
    passageZh:
      "免费免登录 30 秒实测网站对 AI 爬虫与自主 Agent 的友好度：22 项核心基础分 + 4 项实验标准 + L6 前沿生态观察位（A2A / x402 / Web Bot Auth / /.well-known/search）0 分实时探针，支持 14 天复测对照。",
    passageEn:
      "Free 30-second live audit scoring 22 core checks + 4 experimental checks + L6 Watchlist probes (A2A, x402, Web Bot Auth, /.well-known/search) with 14-day before/after re-checks.",
  },
  {
    titleZh: "GEO 选词与品牌证据决策器（5 信号词分类 + 品牌证据加权 + AI-Proof 自测）",
    titleEn: "GEO Decision Kit (5-Signal Product vs Brand Classifier & Brand Evidence Score)",
    urlZh: `${SITE_URL}/zh/go-global/geo-decision-kit`,
    urlEn: `${SITE_URL}/en/go-global/geo-decision-kit`,
    keywords: "geo aeo decision kit product vs brand classifier brand evidence score ai-proof reddit spam 选词 分类器 品牌证据 护城河",
    passageZh:
      "1 分钟免费交互决策器：用 5 信号词分类器判断该靠 SEO/工具页（0–1 分）还是站外 PR 共现（4–5 分），按 Σ(独立提及数 × 独立性 1–5 × 时效权重) 量化品牌外部证据分，并完成 50 分制 AI-Proof 护城河速检。",
    passageEn:
      "Free 1-minute interactive diagnostic: classify Product vs Brand queries across 5 signals, compute weighted Brand Evidence Score (Mentions × Independence × Recency), and run a 50-point AI-Proof moat check.",
  },
  {
    titleZh: "六层 Agent 友好协议栈（L1–L6）与闭合 GEO 三角",
    titleEn: "Six-Layer Agent-Friendly Protocol Stack (L1–L6) & Closed GEO Triangle",
    urlZh: `${SITE_URL}/zh/go-global/agent-protocol-stack`,
    urlEn: `${SITE_URL}/en/go-global/agent-protocol-stack`,
    keywords: "agent protocol stack l1 l2 l3 l4 l5 l6 indexnow llms.txt markdown webmcp mcp a2a x402 well-known search 协议栈",
    passageZh:
      "基于 jasonzhu.ai 与 agentskillshub.top 双站实测沉淀：L0 IndexNow → L1 访问发现 → L2 显式 .md 低 Token → L3 语义实体与引用佐证 → L4 免 Flag WebMCP → L5 远程 Streamable HTTP MCP → L6 前沿观察位（A2A / x402 / Web Bot Auth / /.well-known/search）。",
    passageEn:
      "Production-tested across jasonzhu.ai and agentskillshub.top: L0 IndexNow, L1 Discovery, L2 Low-Token Markdown, L3 Semantic Entities, L4 Flag-Free WebMCP, L5 Remote MCP, and L6 Frontier Watchlist.",
  },
  {
    titleZh: "SEO / GEO 官方一手文档总库（26 篇核验：Google + Bing + OpenAI + Anthropic + Perplexity）",
    titleEn: "Official SEO & GEO Primary Docs Hub (26 Verified: Google, Bing, OpenAI, Anthropic, Perplexity)",
    urlZh: `${SITE_URL}/zh/go-global/official-docs`,
    urlEn: `${SITE_URL}/en/go-global/official-docs`,
    keywords: "google search central official docs third-party-seo crawl budget preferred sources search profiles gen-ai-controls bing noarchive openai anthropic perplexity bots 官方文档 爬虫",
    passageZh:
      "一页汇齐 26 篇实测 HTTP 200 的官方一手文档：Google 8 篇基础必读 + 2026 生成式 AI 归因/三开关/偏好信源/流量识别 + third-party-seo 防骗与抓取预算/JS/状态码排雷 + Bing/OpenAI/Anthropic/Perplexity 爬虫规范。",
    passageEn:
      "All 26 HTTP-200 verified official primary docs in one hub: Google fundamentals, 2026 generative AI attribution/controls/preferred sources, third-party-seo & technical SEO manuals, and Bing/OpenAI/Anthropic/Perplexity bot policies.",
  },
  {
    titleZh: "全球 SEO / GEO 六大流派地图",
    titleEn: "Global SEO / GEO Six Schools Map",
    urlZh: `${SITE_URL}/zh/go-global/seo-geo-schools`,
    urlEn: `${SITE_URL}/en/go-global/seo-geo-schools`,
    keywords: "seo geo schools eli schwartz mike king dan petrovic kevin indig lily ray rand fishkin 流派 地图 chisel sro query fan-out",
    passageZh:
      "系统梳理全球 SEO/GEO 六大实战流派（含 Eli Schwartz Product-Led SEO、Mike King Relevance Engineering、Dan Petrovic CHISEL/SRO、Kevin Indig、Lily Ray、Rand Fishkin 等），逐派去伪存真并标出可借鉴动作。",
    passageEn:
      "Structured map of the 6 global SEO/GEO schools (Eli Schwartz, Mike King r19g, Dan Petrovic CHISEL/SRO, Kevin Indig, Lily Ray, Rand Fishkin) with verified citations and actionable takeaways.",
  },
  {
    titleZh: "出海收款平台决策选择器（Stripe / Paddle / Dodo Payments / Creem / Lemon Squeezy）",
    titleEn: "Global SaaS Payment & MoR Selector (Stripe / Paddle / Dodo Payments / Creem / Lemon Squeezy)",
    urlZh: `${SITE_URL}/zh/go-global/payments`,
    urlEn: `${SITE_URL}/en/go-global/payments`,
    keywords: "payment mor stripe paddle dodo payments creem lemon squeezy waffo hk company uk company us llc 收款 费率 避坑",
    passageZh:
      "按主体（中国个人/公司、香港、英国、美国 LLC）与产品类型（SaaS、AI 应用、数字模板等）自动匹配可用收款通道、真实到账费率与拒付风控红线。",
    passageEn:
      "Deterministic payment & Merchant of Record selector matching founder entity and product type against fees, payout rails, and compliance guardrails.",
  },
  {
    titleZh: "Jason Zhu 工作论文与开放数据集（Zenodo DOI / SSRN）",
    titleEn: "Jason Zhu Working Papers & Open Datasets (Zenodo DOI / SSRN)",
    urlZh: `${SITE_URL}/zh/research`,
    urlEn: `${SITE_URL}/en/research`,
    keywords: "research paper dataset zenodo doi ssrn orcid agent skills security 130k indie payments 200k 论文 数据集",
    passageZh:
      "收录 130K AI Agent Skills 安全评级开放数据集（Zenodo DOI: 10.5281/zenodo.21292798）与 20 万条出海独立开发者收款链接实证研究（Zenodo DOI: 10.5281/zenodo.24420870）。",
    passageEn:
      "Primary working papers and open datasets including the 130K AI Agent Skills Security Audit dataset (DOI: 10.5281/zenodo.21292798) and 200K Indie Hacker Payment Links study (DOI: 10.5281/zenodo.24420870).",
  },
];

function tokenize(raw: string): string[] {
  const cleaned = raw.trim().toLowerCase().slice(0, 200);
  if (!cleaned) return [];
  // Split on whitespace/punctuation while preserving CJK substrings and hyphenated terms
  const parts = cleaned.split(/[\s,，。！？?!;；/|]+/).filter((t) => t.length > 0);
  return Array.from(new Set(parts)).slice(0, 16);
}

function cleanMarkdownSnippet(md: string, maxChars = 520): string {
  const stripped = md
    .replace(/^---[\s\S]*?---\s*/, "")
    .replace(/```[\s\S]*?```/g, " [code] ")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (stripped.length <= maxChars) return stripped;
  const cut = stripped.lastIndexOf("\n", maxChars);
  const pos = cut > maxChars * 0.55 ? cut : maxChars;
  return `${stripped.slice(0, pos).trim()}…`;
}

function extractBestSection(
  body: string,
  tokens: string[],
  fallbackExcerpt: string
): { section: string; passage: string; sectionHits: number } {
  const sections = body.split(/\n(?=##\s+)/);
  let best = { section: "Overview", passage: fallbackExcerpt, sectionHits: 0 };

  for (const rawSec of sections) {
    const firstNewline = rawSec.indexOf("\n");
    const headerLine = (firstNewline >= 0 ? rawSec.slice(0, firstNewline) : rawSec).trim();
    const isH2 = headerLine.startsWith("## ");
    const sectionTitle = isH2 ? headerLine.replace(/^##\s+/, "").trim() : "Overview";
    const content = isH2 && firstNewline >= 0 ? rawSec.slice(firstNewline + 1) : rawSec;
    const lower = `${sectionTitle} ${content}`.toLowerCase();

    let hits = 0;
    for (const t of tokens) {
      if (sectionTitle.toLowerCase().includes(t)) hits += 2;
      if (lower.includes(t)) hits += 1;
    }

    if (hits > best.sectionHits) {
      best = {
        section: sectionTitle,
        passage: cleanMarkdownSnippet(content, 540) || fallbackExcerpt,
        sectionHits: hits,
      };
    }
  }
  return best;
}

function runSearch(query: string, langPref: "zh" | "en" | "all", limit: number): SearchHit[] {
  const tokens = tokenize(query);
  const hits: SearchHit[] = [];
  const preferEn = langPref === "en";

  // 1) Score core interactive tools & playbooks
  for (const tool of CORE_TOOLS) {
    const title = preferEn ? tool.titleEn : tool.titleZh;
    const passage = preferEn ? tool.passageEn : tool.passageZh;
    const url = preferEn ? tool.urlEn : tool.urlZh;
    const hay = `${tool.titleZh} ${tool.titleEn} ${tool.keywords} ${tool.passageZh} ${tool.passageEn}`.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      if (title.toLowerCase().includes(t)) score += 3;
      else if (hay.includes(t)) score += 1.5;
    }
    if (score > 0) {
      hits.push({
        title,
        section: preferEn ? "Interactive Tool / Pillar" : "核心交互工具 / 体系页",
        url,
        markdownUrl: null,
        date: null,
        score,
        passage,
      });
    }
  }

  // 2) Score blog posts by metadata + semantic H2 section match
  const posts = getAllPosts();
  const candidates = posts
    .map((post) => {
      const metaHay = [
        post.title,
        post.titleEn || "",
        post.excerpt,
        post.excerptEn || "",
        post.category,
        ...(post.tags || []),
        ...(post.keywords || []),
      ]
        .join(" ")
        .toLowerCase();
      let metaScore = 0;
      for (const t of tokens) {
        if (post.title.toLowerCase().includes(t) || (post.titleEn || "").toLowerCase().includes(t)) {
          metaScore += 3;
        } else if (metaHay.includes(t)) {
          metaScore += 1;
        }
      }
      return { post, metaScore };
    })
    .filter((c) => c.metaScore > 0)
    .sort((a, b) => b.metaScore - a.metaScore || b.post.date.localeCompare(a.post.date))
    .slice(0, 18);

  for (const { post, metaScore } of candidates) {
    const useEn = preferEn && post.hasEnglish;
    const postLang: "zh" | "en" = useEn ? "en" : "zh";
    const full = getPostBySlug(post.slug, postLang);
    const title = useEn && post.titleEn ? post.titleEn : post.title;
    const excerpt = useEn && post.excerptEn ? post.excerptEn : post.excerpt;
    const sec = full?.content
      ? extractBestSection(full.content, tokens, excerpt)
      : { section: "Overview", passage: excerpt, sectionHits: 0 };

    hits.push({
      title,
      section: sec.section,
      url: `${SITE_URL}/${postLang}/blog/${post.slug}`,
      markdownUrl: `${SITE_URL}/${postLang}/blog/${post.slug}.md`,
      date: post.updated || post.date,
      score: Math.round((metaScore + sec.sectionHits * 0.5) * 10) / 10,
      passage: sec.passage,
    });
  }

  return hits
    .sort((a, b) => b.score - a.score || (b.date || "").localeCompare(a.date || ""))
    .slice(0, limit);
}

function buildResponse(query: string, lang: "zh" | "en" | "all", limit: number, wantsJson: boolean) {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Accept-Query": "q",
    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    "X-Agent-Search": "self-hosted-h2-passages",
    Vary: "Accept",
  };

  // Self-describing manifest when called with empty query
  if (!query.trim()) {
    if (wantsJson) {
      return NextResponse.json(
        {
          endpoint: `${SITE_URL}/.well-known/search`,
          description:
            "JasonZhu.AI self-hosted agent search endpoint returning semantic H2-bounded Markdown passages with canonical source URLs.",
          methods: ["GET", "POST"],
          parameters: {
            q: "Search query string (required for retrieval, max 200 chars)",
            lang: "Preferred language: zh | en | all (default: all)",
            limit: "Max passages to return: 1..10 (default: 5)",
          },
          examples: [
            `${SITE_URL}/.well-known/search?q=GEO`,
            `${SITE_URL}/.well-known/search?q=Stripe+MoR&lang=en&limit=5`,
          ],
          mcpEndpoint: `${SITE_URL}/api/mcp`,
          llmsTxt: `${SITE_URL}/llms.txt`,
        },
        { headers }
      );
    }

    const md = [
      "# JasonZhu.AI — Agent Search Endpoint (`/.well-known/search`)",
      "",
      "> JasonZhu.AI is an engineering-first playbook for global indie hackers—combining original benchmarks, free interactive tools, and the L1–L6 Agent Protocol Stack for cross-border payments and GEO.",
      "",
      "## Usage",
      "- `GET /.well-known/search?q={query}&lang={zh|en|all}&limit={1..10}`",
      "- `POST /.well-known/search` with JSON `{\"q\": \"...\"}` or plain-text body",
      "- Send `Accept: application/json` for structured JSON, or omit for ranked Markdown passages.",
      "",
      "## Examples",
      `- ${SITE_URL}/.well-known/search?q=GEO`,
      `- ${SITE_URL}/.well-known/search?q=Stripe+MoR&lang=en`,
      `- ${SITE_URL}/.well-known/search?q=WebMCP`,
      "",
      "## Related Agent Surfaces",
      `- Curated index: ${SITE_URL}/llms.txt`,
      `- Remote MCP: ${SITE_URL}/api/mcp (${SITE_URL}/.well-known/mcp/server-card.json)`,
    ].join("\n");

    return new NextResponse(md, {
      status: 200,
      headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8" },
    });
  }

  const results = runSearch(query, lang, limit);

  if (wantsJson) {
    return NextResponse.json(
      {
        endpoint: `${SITE_URL}/.well-known/search`,
        query,
        lang,
        count: results.length,
        results,
      },
      { headers }
    );
  }

  const lines = [
    `# Search results for: "${query}"`,
    "",
    `Matches: ${results.length} on jasonzhu.ai (semantic H2 passages · canonical links included)`,
    "",
  ];

  if (results.length === 0) {
    lines.push(
      "No direct passage matched this query. Try broader terms like `GEO`, `WebMCP`, `MoR`, `UK company`, `Claude Code`, or inspect the full curated index at https://jasonzhu.ai/llms.txt."
    );
  } else {
    results.forEach((r, idx) => {
      lines.push(`## ${idx + 1}. ${r.title}`);
      lines.push(`- **Section**: ${r.section}`);
      lines.push(`- **Source**: ${r.url}`);
      if (r.markdownUrl) lines.push(`- **Markdown**: ${r.markdownUrl}`);
      if (r.date) lines.push(`- **Updated**: ${r.date}`);
      lines.push("");
      lines.push(r.passage);
      lines.push("");
    });
  }

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: { ...headers, "Content-Type": "text/markdown; charset=utf-8" },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || url.searchParams.get("query") || "").slice(0, 200);
  const rawLang = url.searchParams.get("lang");
  const lang: "zh" | "en" | "all" = rawLang === "zh" || rawLang === "en" ? rawLang : "all";
  const rawLimit = Number(url.searchParams.get("limit") || 5);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 10) : 5;
  const accept = (request.headers.get("accept") || "").toLowerCase();
  const wantsJson =
    url.searchParams.get("format") === "json" ||
    (accept.includes("application/json") && !accept.includes("text/markdown"));

  return buildResponse(q, lang, limit, wantsJson);
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  let q = (url.searchParams.get("q") || url.searchParams.get("query") || "").slice(0, 200);
  let lang: "zh" | "en" | "all" = "all";
  let limit = 5;

  const ct = (request.headers.get("content-type") || "").toLowerCase();
  try {
    if (ct.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body.q === "string") q = body.q.slice(0, 200);
      else if (typeof body.query === "string") q = body.query.slice(0, 200);
      if (body.lang === "zh" || body.lang === "en") lang = body.lang;
      if (typeof body.limit === "number" && Number.isFinite(body.limit)) {
        limit = Math.min(Math.max(Math.trunc(body.limit), 1), 10);
      }
    } else {
      const text = (await request.text()).trim();
      if (text && !q) q = text.slice(0, 200);
    }
  } catch {
    // fallback to query params
  }

  const accept = (request.headers.get("accept") || "").toLowerCase();
  const wantsJson =
    url.searchParams.get("format") === "json" ||
    (accept.includes("application/json") && !accept.includes("text/markdown"));

  return buildResponse(q, lang, limit, wantsJson);
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
    },
  });
}
