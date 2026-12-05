// 远程 MCP 服务（POST /api/mcp）的工具定义：唯一来源（2026-12-05 起）。
// /api/mcp 的 initialize / tools/list 和 /.well-known/mcp/server-card.json（src/app/api/well-known-mcp-server-card）
// 都从这里取，改工具只改这里。以前卡片是手写的 JSON：11-30 把只在浏览器里运行的 WebMCP 工具 classify_geo_keyword
// 也写进了卡片，tools/list 里却没有它。浏览器端 WebMCP 工具（WebMcpRegister.tsx、页脚搜索表单）不属于这个服务，别加到这里。
// 这个文件不要 import 别的模块：tests/agent-manifests.test.mjs 用 node 直接加载它（node 不认 @/ 路径别名）。

const SITE_URL = "https://jasonzhu.ai";
const MCP_ENDPOINT = `${SITE_URL}/api/mcp`;

export const MCP_PROTOCOL_VERSION = "2025-06-18";

export const MCP_SERVER_INFO = {
  name: "jasonzhu-ai",
  title: "JasonZhu.AI MCP Server",
  version: "1.0.0",
};

// initialize 返回的 capabilities：只有 tools，没有 resources / prompts。
export const MCP_CAPABILITIES = {
  tools: { listChanged: false },
};

export const MCP_TOOLS = [
  {
    name: "recommend_payment_mor",
    title: "Recommend SaaS Payment / MoR Platforms & Net Payouts",
    description:
      "Compare cross-border payment and Merchant of Record (MoR) platforms (Stripe, Paddle, Creem, Dodo Payments, Polar, Waffo, PayPal, Gumroad, Lemon Squeezy) for a founder's entity and product type, returning deterministic $20 net take-home figures, eligibility, exclusions, and official sources.",
    inputSchema: {
      type: "object",
      properties: {
        who: {
          type: "string",
          enum: ["cn-individual", "cn-company", "hk-company", "us-company", "uk-company"],
          description: "Founder entity holding the payout account.",
        },
        sell: {
          type: "string",
          enum: [
            "saas",
            "software",
            "ai-app",
            "ai-media",
            "template",
            "course",
            "ebook",
            "service",
            "physical",
            "donation",
          ],
          description: "Type of product being sold.",
        },
        lang: {
          type: "string",
          enum: ["zh", "en"],
          description: "Language for notes and interactive URLs (default: en).",
        },
      },
      required: ["who", "sell"],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_ai_visibility_index",
    title: "Get Monthly AI Visibility Index (Payments/MoR or China AI Tools)",
    description:
      "Return the latest monthly empirical AI Visibility Index from jasonzhu.ai ('payments-mor' or 'china-ai-global'), including mention rates, Wilson 95% confidence intervals, official domain citation rates, first-mention rates, methodology, and open CC-BY-4.0 CSV URL.",
    inputSchema: {
      type: "object",
      properties: {
        board: {
          type: "string",
          enum: ["payments-mor", "china-ai-global"],
          description: "Which standalone monthly leaderboard to inspect.",
        },
        origin: {
          type: "string",
          enum: ["all", "cn_global", "challenger", "global_incumbent"],
          description: "Optional filter by brand origin cohort.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          description: "Maximum number of ranked brands to return (default: 20).",
        },
      },
      required: ["board"],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "scan_ai_readiness",
    title: "Run Live 28-Check AI Readiness & GEO Audit",
    description:
      "Probe 28 live HTTP, crawl-access (including live AI Assistants fetch & Cloudflare Managed robots.txt trap), structured-data, Markdown, and WebMCP signals on any public domain and return a 100-point AI Readiness score, grade, passed/failed check keys, and report link.",
    inputSchema: {
      type: "object",
      properties: {
        domain: {
          type: "string",
          description: "Public website domain or URL to audit (e.g. 'stripe.com' or 'jasonzhu.ai').",
        },
        lang: {
          type: "string",
          enum: ["zh", "en"],
          description: "Language preference for the returned report link (default: en).",
        },
      },
      required: ["domain"],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: "search_jasonzhu_articles",
    title: "Search JasonZhu.AI Research, Guides & Playbooks",
    description:
      "Search Jason Zhu's published research reports, AI coding tutorials, going-global payment/company guides, and SEO/GEO playbooks by keyword or tag.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Keyword or topic (e.g. 'MoR', 'UK company', 'GEO', 'Claude Code').",
        },
        lang: {
          type: "string",
          enum: ["zh", "en"],
          description: "Preferred output language ('zh' or 'en', default: zh).",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 20,
          description: "Maximum articles to return (default: 10).",
        },
      },
      required: ["query"],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
];

// 服务卡片上的更新日期：改了工具或卡片内容就跟着改。
const SERVER_CARD_UPDATED = "2026-12-05";

const SERVER_DESCRIPTION =
  "JasonZhu.AI is an engineering-first playbook for global indie hackers—combining original benchmarks, free interactive tools, and the L1–L6 Agent Protocol Stack for cross-border payments and GEO.";

/** /.well-known/mcp/server-card.json 的内容。tools 就是 tools/list 返回的那份 MCP_TOOLS。 */
export function buildMcpServerCard() {
  return {
    version: "1.0",
    protocolVersion: MCP_PROTOCOL_VERSION,
    name: MCP_SERVER_INFO.name,
    title: MCP_SERVER_INFO.title,
    description: SERVER_DESCRIPTION,
    endpoint: MCP_ENDPOINT,
    documentationUrl: `${SITE_URL}/agents.md`,
    iconUrl: `${SITE_URL}/favicon.ico`,
    updated: SERVER_CARD_UPDATED,
    serverInfo: { ...MCP_SERVER_INFO, description: SERVER_DESCRIPTION },
    transport: { type: "streamable-http", endpoint: MCP_ENDPOINT },
    capabilities: MCP_CAPABILITIES,
    authentication: { required: false, schemes: [] },
    instructions:
      `Connect directly via MCP Streamable HTTP at ${MCP_ENDPOINT} (no authentication required; e.g. ` +
      `\`claude mcp add --transport http ${MCP_SERVER_INFO.name} ${MCP_ENDPOINT}\`). ` +
      "The tools listed here are exactly what tools/list returns. " +
      "In Chrome 149+, pages also register browser-side WebMCP tools via document.modelContext; those run in the page and are not part of this server. " +
      `Plain HTTPS endpoints: ${SITE_URL}/llms.txt, ${SITE_URL}/agents.md, ${SITE_URL}/en/geo, ${SITE_URL}/data/payment-guard.json, ` +
      `${SITE_URL}/data/ai-visibility/payments-mor.csv, ${SITE_URL}/data/ai-visibility/china-ai-global.csv, and ${SITE_URL}/data/ai-visibility/ai-readiness-100.csv.`,
    tools: MCP_TOOLS,
  };
}
