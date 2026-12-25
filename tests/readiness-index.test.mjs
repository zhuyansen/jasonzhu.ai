import test from "node:test";
import assert from "node:assert/strict";
import { finalizeRows, historyEntry, publishable } from "../ops/geo/indexes/ai-readiness-100/run_readiness_100.mjs";

const ok = (domain, score = 50) => ({ status: "ok", domain, score, core_score: score, passed_checks: 10, signals: { bot_detection: "passed", no_js: "passed" }, failed_keys: [] });
const refusedUs = (domain) => ({ status: "error", domain, unreadable: true, score: 0, core_score: 0, passed_checks: 0, signals: {}, failed_keys: [] });
const timedOut = (domain) => ({ status: "error", domain, score: 0, core_score: 0, passed_checks: 0, signals: {}, failed_keys: [] });

test("a site that refused the scanner is listed as unreadable and gets no rank; a timeout is neither", () => {
  const { ranked, okRows, unreadable } = finalizeRows([refusedUs("b.com"), ok("low.com", 40), timedOut("c.com"), ok("high.com", 90)]);
  assert.deepEqual(unreadable, ["b.com"]);
  assert.deepEqual(okRows.map((r) => r.domain), ["high.com", "low.com"]);
  assert.deepEqual(
    ranked.map((r) => [r.domain, r.rank]),
    [
      ["high.com", 1],
      ["low.com", 2],
      ["b.com", null],
      ["c.com", null],
    ]
  );
});

test("an issue is published when sites refuse the scanner, but not when too few were scored", () => {
  // December 2026 on GitHub's servers: 89 scored, 11 refused the scanner.
  const december = [...Array.from({ length: 89 }, (_, i) => ok(`ok${i}.com`)), ...Array.from({ length: 11 }, (_, i) => refusedUs(`r${i}.com`))];
  assert.equal(publishable(december, 100).ok, true);
  // The runner itself is shut out almost everywhere: nothing to rank.
  const shutOut = [...Array.from({ length: 10 }, (_, i) => ok(`ok${i}.com`)), ...Array.from({ length: 90 }, (_, i) => refusedUs(`r${i}.com`))];
  assert.equal(publishable(shutOut, 100).ok, false);
  // The network is down: timeouts are not "reached".
  const down = [...Array.from({ length: 80 }, (_, i) => ok(`ok${i}.com`)), ...Array.from({ length: 20 }, (_, i) => timedOut(`t${i}.com`))];
  assert.equal(publishable(down, 100).ok, false);
});

test("each issue records which scoring it used", () => {
  const report = {
    issue: "2027-01",
    date: "2027-01-31",
    methodology: { checks_total: 28, core_checks: 24, experimental_checks: 4, total_sites_ok: 88, scoring_version: 2 },
    summary: { avg_score: 70, avg_core_score: 70, grade_a_count: 20, llms_txt_passed_pct: 70, ai_crawlers_blocked_pct: 3 },
  };
  assert.equal(historyEntry(report).scoring_version, 2);
  const older = { ...report, methodology: { ...report.methodology, scoring_version: undefined } };
  assert.equal(historyEntry(older).scoring_version, 1);
});
