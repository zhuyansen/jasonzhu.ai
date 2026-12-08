import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MCP_CAPABILITIES, MCP_TOOLS, buildMcpServerCard } from "../src/lib/mcp-tools.ts";

// 给 Agent 读的清单都要和远程 MCP（POST /api/mcp）tools/list 返回的工具一致（2026-12-05 起）。
const toolNames = MCP_TOOLS.map((t) => t.name);
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("MCP server card lists exactly the tools that tools/list returns", () => {
  const card = buildMcpServerCard();
  assert.deepEqual(card.tools, MCP_TOOLS);
  assert.deepEqual(card.capabilities, MCP_CAPABILITIES);
  assert.ok(!toolNames.includes("classify_geo_keyword"), "browser-only WebMCP tools are not server tools");
  // isitagentready.com 的 mcpServerCard 检查看这几项（name、version、transport、capabilities、tools、description）
  for (const key of ["name", "version", "description", "transport", "capabilities", "tools"]) {
    assert.ok(card[key], `server card is missing ${key}`);
  }
  assert.equal(card.transport.endpoint, "https://jasonzhu.ai/api/mcp");
});

test("A2A agent card skills map one-to-one to the MCP tools, in order", () => {
  const card = JSON.parse(read("public/.well-known/agent-card.json"));
  assert.deepEqual(
    card.skills.map((s) => s.id.replaceAll("-", "_")),
    toolNames
  );
  const titles = new Map(MCP_TOOLS.map((t) => [t.name, t.title]));
  for (const skill of card.skills) {
    assert.equal(skill.name, titles.get(skill.id.replaceAll("-", "_")), `skill ${skill.id} name should match the tool title`);
  }
  // isitagentready.com 的 a2aAgentCard 检查要 name、version、supportedInterfaces
  for (const key of ["name", "version", "supportedInterfaces"]) {
    assert.ok(card[key], `agent card is missing ${key}`);
  }
});

test("auth.md and llms.txt name exactly the MCP tools", () => {
  const authLine = read("public/auth.md")
    .split("\n")
    .find((line) => line.includes("Remote MCP Server") && line.includes("/api/mcp"));
  assert.ok(authLine, "auth.md has a Remote MCP Server line");
  assert.deepEqual([...authLine.matchAll(/`([a-z0-9_]+)`/g)].map((m) => m[1]), toolNames);

  const llmsLine = read("src/app/llms.txt/route.ts")
    .split("\n")
    .find((line) => line.includes("Remote Streamable HTTP MCP Endpoint"));
  assert.ok(llmsLine, "llms.txt has a Remote MCP line");
  assert.match(llmsLine, new RegExp(`exposing ${toolNames.length} tools`));
  assert.deepEqual([...llmsLine.matchAll(/\\`([a-z0-9_]+)\\`/g)].map((m) => m[1]), toolNames);
});
