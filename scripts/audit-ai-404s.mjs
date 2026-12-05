#!/usr/bin/env node
/**
 * Bi-weekly AI 404 Hallucination Audit Script (jasonzhu.ai & agentskillshub.top).
 *
 * Industry data shows AI assistants send users to 404 URLs at 2.87x the rate of Google Search
 * (~1% of ChatGPT outbound clicks hit hallucinated paths like /pricing, /plans, /top50, /mcp).
 *
 * Usage:
 *   node scripts/audit-ai-404s.mjs
 *   node scripts/audit-ai-404s.mjs --base https://jasonzhu.ai
 *   node scripts/audit-ai-404s.mjs --base https://agentskillshub.top
 */

const DEFAULT_TARGETS = [
  {
    base: "https://jasonzhu.ai",
    paths: [
      "/pricing",
      "/en/pricing",
      "/zh/pricing",
      "/plans",
      "/entity-checker",
      "/en/entity-checker",
      "/checker",
      "/top50",
      "/top-50",
      "/leaderboard",
      "/about-us",
      "/contact",
      "/contact-us",
      "/ai-readiness",
      "/payments",
      "/mcp",
      "/.well-known/search?q=GEO",
      "/.well-known/agent-skills/index.json",
      "/.well-known/api-catalog",
      "/openapi.json",
    ],
  },
  {
    base: "https://agentskillshub.top",
    paths: [
      "/pricing",
      "/top",
      "/leaderboard",
      "/submit-skill",
      "/about-us",
      "/mcp",
      "/.well-known/agent-skills/index.json",
      "/.well-known/api-catalog",
      "/.well-known/search?q=browser",
      "/openapi.json",
    ],
  },
];

const argIdx = process.argv.indexOf("--base");
const filterBase = argIdx >= 0 ? process.argv[argIdx + 1] : null;
const targets = filterBase
  ? DEFAULT_TARGETS.filter((t) => t.base.includes(filterBase))
  : DEFAULT_TARGETS;

let unresolved404s = 0;

for (const target of targets) {
  console.log(`\n=== AI 404 & Agent Discovery Audit: ${target.base} ===`);
  for (const path of target.paths) {
    const url = `${target.base}${path}`;
    try {
      const res = await fetch(url, {
        redirect: "manual",
        headers: { "User-Agent": "ChatGPT-User/1.0 (+https://openai.com/bot)" },
      });
      const loc = res.headers.get("location") || "";
      const status = res.status;
      const badge =
        status === 200
          ? "OK 200"
          : status === 301 || status === 308
            ? `301 -> ${loc}`
            : status === 404
              ? "FAIL 404 (ADD 301!)"
              : `HTTP ${status}${loc ? ` -> ${loc}` : ""}`;
      if (status === 404) unresolved404s++;
      console.log(`  ${path.padEnd(40)} ${badge}`);
    } catch (err) {
      console.log(`  ${path.padEnd(40)} ERR ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

console.log(`\nSummary: ${unresolved404s} unresolved 404 hallucination path(s).`);
if (unresolved404s > 0) {
  process.exitCode = 1;
}
