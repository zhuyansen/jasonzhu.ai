import { NextRequest, NextResponse } from "next/server";
import { getGuardData } from "@/lib/payment-guard";
import { pickTable, type Lang } from "@/lib/payment-guard-types";
import { getAllPosts } from "@/lib/mdx";
import { runAiReadinessScan } from "@/lib/ai-readiness-scanner";
import { rateLimit } from "@/lib/rate-limit";
import rawLeaderboard from "@/generated/ai-visibility-leaderboard.json";
import type { LeaderboardData } from "@/app/[lang]/geo/LeaderboardClient";
// 工具定义和 /.well-known/mcp/server-card.json 共用一份（src/lib/mcp-tools.ts），两边不会再对不上。
import {
  MCP_CAPABILITIES,
  MCP_PROTOCOL_VERSION as PROTOCOL_VERSION,
  MCP_SERVER_INFO as SERVER_INFO,
  MCP_TOOLS as TOOLS,
} from "@/lib/mcp-tools";

export const dynamic = "force-dynamic";

const SITE_URL = "https://jasonzhu.ai";

const ALL_BOARDS = (rawLeaderboard.boards || []) as LeaderboardData[];

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

async function executeTool(
  name: string,
  args: Record<string, unknown>
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; error: string }> {
  switch (name) {
    case "recommend_payment_mor": {
      const who = typeof args.who === "string" ? args.who.trim() : "";
      const sell = typeof args.sell === "string" ? args.sell.trim() : "";
      const lang: Lang = args.lang === "zh" ? "zh" : "en";
      const guard = getGuardData();
      const table = pickTable(guard, who, sell);
      if (!table) {
        return {
          ok: false,
          error: `Unsupported who='${who}' or sell='${sell}'. Valid entities: ${Object.keys(guard.entities).join(", ")}; valid products: ${Object.keys(guard.products).join(", ")}.`,
        };
      }
      const eligiblePlatforms = table.rows.map((row) => {
        const pf = guard.platforms[row.platform];
        return {
          id: row.platform,
          name: pf?.name || row.platform,
          isMoR: Boolean(pf?.mor),
          canOpen: row.open,
          productFit: row.fit,
          netKeptFromSaleUsd: row.keep,
          saleBasisUsd: guard.sale,
          feeSummary: pf?.fee?.[lang] || "",
          payoutSummary: pf?.payout?.[lang] || "",
          warning: pf?.warning ? pf.warning[lang] : null,
          signupUrl: pf?.opening?.signup || pf?.review_doc || "",
        };
      });
      return {
        ok: true,
        data: {
          checkedAt: guard.checked,
          saleBasisUsd: guard.sale,
          who,
          sell,
          topPick: eligiblePlatforms[0] || null,
          eligiblePlatforms,
          leftOut: table.excluded.map((ex) => ({
            id: ex.platform,
            name: guard.platforms[ex.platform]?.name || ex.platform,
            reason: ex.why[lang],
            source: ex.source,
          })),
          categoryNote: table.category_note[lang],
          interactiveUrl: `${SITE_URL}/${lang}/go-global/payments?who=${encodeURIComponent(who)}&sell=${encodeURIComponent(sell)}`,
          monthlyAiVisibilityUrl: `${SITE_URL}/${lang}/geo/payments-mor`,
        },
      };
    }

    case "get_ai_visibility_index": {
      const boardId = typeof args.board === "string" ? args.board.trim() : "";
      const origin = typeof args.origin === "string" ? args.origin.trim() : "all";
      const rawLimit = typeof args.limit === "number" ? Math.trunc(args.limit) : 20;
      const limit = Math.min(Math.max(rawLimit, 1), 50);

      const board = ALL_BOARDS.find((b) => b.id === boardId);
      if (!board) {
        return {
          ok: false,
          error: `Unknown board '${boardId}'. Available boards: ${ALL_BOARDS.map((b) => b.id).join(", ")}.`,
        };
      }
      const filtered =
        origin && origin !== "all"
          ? board.rankings.filter((r) => r.origin === origin)
          : board.rankings;

      return {
        ok: true,
        data: {
          id: board.id,
          status: board.status,
          period: board.period,
          title: board.title_en,
          titleZh: board.title_zh,
          methodology: board.methodology,
          totalRankedBrands: filtered.length,
          rankings: filtered.slice(0, limit).map((r) => ({
            rank: r.rank,
            name: r.name,
            origin: r.origin,
            category: r.category,
            mentionRatePct: r.mention_rate_pct,
            ci95: [r.ci95_low, r.ci95_high],
            roundRangePct: [r.round_min_pct, r.round_max_pct],
            // null = 那一期没有统计（payments-mor 2026-11 那一列原来误填的是推荐率，已改成空）
            officialDomainCitedPct: r.cited_rate_pct ?? null,
            firstMentionPct: r.first_mention_rate_pct,
            byEngine: r.by_engine,
          })),
          pageUrlEn: `${SITE_URL}/en/geo/${board.id}`,
          pageUrlZh: `${SITE_URL}/zh/geo/${board.id}`,
          csvUrl: `${SITE_URL}${board.csv_path}`,
        },
      };
    }

    case "scan_ai_readiness": {
      const domain = typeof args.domain === "string" ? args.domain.trim() : "";
      const lang: Lang = args.lang === "zh" ? "zh" : "en";
      if (!domain) {
        return { ok: false, error: "Parameter 'domain' is required." };
      }
      try {
        const report = await runAiReadinessScan(domain);
        return {
          ok: true,
          data: {
            domain: report.domain,
            finalUrl: report.finalUrl,
            score: report.score,
            coreScore: report.coreScore,
            grade: report.grade,
            label: report.label[lang],
            // 2026-12-25 起：总分只算 24 项核心检查；没测出来的不计分；训练类爬虫挡不挡不扣分
            scoring:
              lang === "zh"
                ? "总分只算 24 项核心检查，折算成 100。没测出来的项不计分。4 项实验标准单列，不计入总分。训练类爬虫挡不挡不扣分。"
                : "The score counts the 24 core checks only, scaled to 100. Untested checks are left out. The 4 experimental standards are reported apart. Keeping training crawlers out costs nothing.",
            experimental: { earned: report.experimentalEarned ?? 0, max: report.experimentalMax ?? 17 },
            stoppedAtGate: report.stoppedAt ?? null,
            stopReason: report.stopReason ? report.stopReason[lang] : null,
            passedCount: report.passedKeys.length,
            failedCount: report.failedKeys.length,
            failedKeys: report.failedKeys,
            // 我们的测试请求被拒或没回应：只是线索，不是结论
            untestedKeys: report.untestedKeys ?? [],
            scannedAt: report.scannedAt,
            reportUrl: `${SITE_URL}/${lang}/go-global/ai-readiness`,
          },
        };
      } catch (err) {
        // 「没测出来」这类消息是「中文 ｜ English」，按调用方要的语言只回一半
        const [zh, en] = (err instanceof Error ? err.message : "Failed to scan domain.").split(" ｜ ");
        return {
          ok: false,
          error: lang === "zh" || !en ? zh : en,
        };
      }
    }

    case "search_jasonzhu_articles": {
      const query = typeof args.query === "string" ? args.query.trim().toLowerCase() : "";
      const lang: Lang = args.lang === "en" ? "en" : "zh";
      const rawLimit = typeof args.limit === "number" ? Math.trunc(args.limit) : 10;
      const limit = Math.min(Math.max(rawLimit, 1), 20);
      const tokens = query.split(/\s+/).filter(Boolean);

      const posts = getAllPosts();
      const scored = posts
        .map((post) => {
          const hay = [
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
          let score = 0;
          if (tokens.length === 0) {
            score = 1;
          } else {
            for (const t of tokens) {
              if (hay.includes(t)) score += 1;
            }
          }
          return { post, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || b.post.date.localeCompare(a.post.date))
        .slice(0, limit);

      return {
        ok: true,
        data: {
          query,
          totalMatches: scored.length,
          results: scored.map(({ post }) => ({
            slug: post.slug,
            title: lang === "en" && post.titleEn ? post.titleEn : post.title,
            excerpt: lang === "en" && post.excerptEn ? post.excerptEn : post.excerpt,
            date: post.date,
            updated: post.updated || null,
            category: post.category,
            tags: post.tags,
            doi: post.doi || null,
            url: `${SITE_URL}/${lang === "en" && post.hasEnglish ? "en" : "zh"}/blog/${post.slug}`,
          })),
        },
      };
    }

    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}

async function handleJsonRpc(msg: JsonRpcRequest): Promise<Record<string, unknown> | null> {
  const id = msg.id ?? null;
  const method = typeof msg.method === "string" ? msg.method : "";
  const params = (msg.params && typeof msg.params === "object" ? msg.params : {}) as Record<string, unknown>;

  // JSON-RPC notifications have no id and require no response payload
  if (method.startsWith("notifications/")) {
    return null;
  }

  switch (method) {
    case "initialize": {
      const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : PROTOCOL_VERSION;
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: requested || PROTOCOL_VERSION,
          capabilities: MCP_CAPABILITIES,
          serverInfo: SERVER_INFO,
          instructions:
            "JasonZhu.AI stateless remote MCP server. Use recommend_payment_mor for deterministic SaaS payment/MoR comparisons, get_ai_visibility_index for monthly AI visibility benchmarks, scan_ai_readiness for live 28-check GEO audits, and search_jasonzhu_articles to locate guides.",
        },
      };
    }

    case "ping":
      return { jsonrpc: "2.0", id, result: {} };

    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: TOOLS } };

    case "tools/call": {
      const toolName = typeof params.name === "string" ? params.name : "";
      const toolArgs =
        params.arguments && typeof params.arguments === "object"
          ? (params.arguments as Record<string, unknown>)
          : {};
      if (!toolName) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Missing tool name in params.name" },
        };
      }
      const outcome = await executeTool(toolName, toolArgs);
      if (!outcome.ok) {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: outcome.error }],
          },
        };
      }
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(outcome.data, null, 2) }],
          structuredContent: outcome.data,
        },
      };
    }

    default:
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      };
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      ...SERVER_INFO,
      protocolVersion: PROTOCOL_VERSION,
      transport: "streamable-http",
      endpoint: `${SITE_URL}/api/mcp`,
      serverCard: `${SITE_URL}/.well-known/mcp/server-card.json`,
      install: {
        claude_code: `claude mcp add --transport http jasonzhu-ai ${SITE_URL}/api/mcp`,
        url: `${SITE_URL}/api/mcp`,
      },
      usage: "Send MCP JSON-RPC 2.0 POST requests (initialize, tools/list, tools/call) to this endpoint.",
      tools: TOOLS.map((t) => ({ name: t.name, title: t.title })),
    },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, { limit: 30, windowMs: 60_000, prefix: "mcp" });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON" } },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (Array.isArray(body)) {
    const responses = (
      await Promise.all(body.map((item) => handleJsonRpc(item as JsonRpcRequest)))
    ).filter((r): r is Record<string, unknown> => r !== null);
    if (responses.length === 0) {
      return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
    }
    return NextResponse.json(responses, { status: 200, headers: CORS_HEADERS });
  }

  const response = await handleJsonRpc(body as JsonRpcRequest);
  if (response === null) {
    return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
  }
  return NextResponse.json(response, { status: 200, headers: CORS_HEADERS });
}
