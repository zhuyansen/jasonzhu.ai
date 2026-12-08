import { buildMcpServerCard } from "@/lib/mcp-tools";

// /.well-known/mcp/server-card.json（next.config.ts 的 beforeFiles rewrite 到这里，2026-12-05 起）。
// 以前是 public/ 里手写的 JSON，和 /api/mcp 的 tools/list 对不上；现在两边都用 src/lib/mcp-tools.ts 的 MCP_TOOLS。
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(buildMcpServerCard(), null, 2) + "\n", {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
