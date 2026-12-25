import test from "node:test";
import assert from "node:assert/strict";
import { allPassedLine, issuesForAgent, pillarPercentages, pkGap } from "../src/lib/clinic-compare.ts";

// Every category at its maximum (the sums of maxScore in CHECK_CATALOG): 38 + 30 + 32.
const FULL = {
  crawl_permission: 20,
  readability: 18,
  findability: 16,
  structured_meaning: 14,
  commercial_legibility: 12,
  agent_native: 10,
  agent_interaction: 10,
};

const check = (key, status, extra = {}) => ({
  key,
  categoryKey: key.split(".")[0],
  status,
  score: status === "passed" ? 1 : 0,
  maxScore: 1,
  detail: `${key} detail`,
  title: { zh: key, en: key },
  ...extra,
});

/** A report holding just these checks, with the key lists the scanner writes. */
const report = (domain, checks) => ({
  domain,
  categories: [{ key: "all", checks }],
  passedKeys: checks.filter((c) => c.status === "passed").map((c) => c.key),
  failedKeys: checks.filter((c) => c.status === "failed" || c.status === "partial").map((c) => c.key),
  untestedKeys: checks.filter((c) => c.status === "untested").map((c) => c.key),
});

test("a site with every point shows 100% in all three groups", () => {
  assert.deepEqual(pillarPercentages(FULL), { reachReadPct: 100, searchSchemaPct: 100, trustAgentPct: 100 });
});

test("an untested check leaves its group's maximum, so the rest can still reach 100%", () => {
  // The live-fetch probe (4 points) got no answer: 34 earned of the 34 that were tested.
  const p = pillarPercentages({ ...FULL, crawl_permission: 16 }, ["crawl_permission.ai_assistants_fetch"]);
  assert.equal(p.reachReadPct, 100);
  // Without telling it, the same numbers read as a shortfall.
  assert.equal(pillarPercentages({ ...FULL, crawl_permission: 16 }).reachReadPct, 89);
});

test("untested sitemap checks leave the second group's maximum too", () => {
  // Sitemap URLs (5) and lastmod (3) could not be read: 22 earned of the 22 that were tested.
  const p = pillarPercentages({ ...FULL, findability: 8 }, ["findability.sitemap_urls", "findability.lastmod"]);
  assert.equal(p.searchSchemaPct, 100);
});

test("a group with nothing tested has no percentage", () => {
  const gateOneAndTwo = [
    "crawl_permission.robots_txt",
    "crawl_permission.ai_crawlers",
    "crawl_permission.bot_detection",
    "crawl_permission.content_signals",
    "crawl_permission.ai_assistants_fetch",
    "crawl_permission.cf_managed_robots",
    "readability.no_js",
    "readability.token_budget",
    "readability.meta_tags",
    "readability.headings",
  ];
  const p = pillarPercentages({ ...FULL, crawl_permission: 0, readability: 0 }, gateOneAndTwo);
  assert.equal(p.reachReadPct, null);
  assert.equal(p.searchSchemaPct, 100);
});

test("an unknown key in the untested list is ignored", () => {
  assert.equal(pillarPercentages(FULL, ["no.such_check"]).reachReadPct, 100);
});

test("a check I could not test is not listed as one the rival beats me on", () => {
  const mine = report("mine.example", [check("a.one", "untested"), check("a.two", "failed"), check("a.three", "passed")]);
  const rival = report("rival.example", [check("a.one", "passed"), check("a.two", "passed"), check("a.three", "passed")]);
  const gap = pkGap(mine, rival);
  assert.deepEqual(gap.trailingChecks.map((c) => c.key), ["a.two"]);
  assert.deepEqual(gap.notCompared, ["a.one"]);
});

test("a check the rival could not be tested on is not listed as one I lead on", () => {
  const mine = report("mine.example", [check("a.one", "passed"), check("a.two", "passed")]);
  const rival = report("rival.example", [check("a.one", "untested"), check("a.two", "failed")]);
  const gap = pkGap(mine, rival);
  assert.deepEqual(gap.leadingChecks.map((c) => c.key), ["a.two"]);
  assert.deepEqual(gap.notCompared, ["a.one"]);
});

test("a report saved before untested checks existed still compares", () => {
  const mine = report("mine.example", [check("a.one", "failed"), check("a.two", "passed")]);
  const rival = report("rival.example", [check("a.one", "passed"), check("a.two", "failed")]);
  delete mine.untestedKeys;
  delete rival.untestedKeys;
  const gap = pkGap(mine, rival);
  assert.deepEqual(gap.trailingChecks.map((c) => c.key), ["a.one"]);
  assert.deepEqual(gap.leadingChecks.map((c) => c.key), ["a.two"]);
  assert.deepEqual(gap.notCompared, []);
});

test("an agent is told about failed checks as issues and untested ones apart", () => {
  const checks = [
    check("a.one", "passed"),
    check("a.two", "untested"),
    check("a.three", "failed"),
    check("a.four", "partial"),
    check("a.five", "failed", { detail: "" }),
  ];
  const out = issuesForAgent(checks);
  assert.deepEqual(out.topIssues.map((i) => i.key), ["a.three", "a.four"]);
  assert.deepEqual(out.topIssues[0], { key: "a.three", status: "failed", detail: "a.three detail" });
  assert.deepEqual(out.untestedChecks, ["a.two"]);
  assert.equal(out.passedChecks, 1);
  assert.equal(out.totalChecks, 5);
});

test("an agent gets at most five issues", () => {
  const checks = Array.from({ length: 8 }, (_, i) => check(`a.c${i}`, "failed"));
  assert.equal(issuesForAgent(checks).topIssues.length, 5);
});

test("'all passed' is only said about the checks that were tested", () => {
  assert.equal(allPassedLine("zh", 28, 0), "28 项指标全部通过，无待修复缺口");
  assert.equal(allPassedLine("en", 28, 0), "All 28 checks passed with zero missing signals");
  const zh = allPassedLine("zh", 28, 2);
  assert.match(zh, /26 项/);
  assert.match(zh, /2 项这次没测出来/);
  assert.doesNotMatch(zh, /28 项指标全部通过/);
  const en = allPassedLine("en", 28, 1);
  assert.match(en, /27 checks/);
  assert.match(en, /1 could not be tested/);
});
