import test from "node:test";
import assert from "node:assert/strict";
import { historyEntry, reachedCount, unreadableDomains } from "../ops/geo/indexes/ai-readiness-100/run_readiness_100.mjs";

const ok = (domain) => ({ status: "ok", domain, signals: { bot_detection: "passed", no_js: "passed" }, failed_keys: [] });
const refusedUs = (domain) => ({ status: "error", domain, unreadable: true, signals: {}, failed_keys: [] });
const timedOut = (domain) => ({ status: "error", domain, signals: {}, failed_keys: [] });

test("a site that refused the scanner is listed as unreadable, a timeout is not", () => {
  assert.deepEqual(unreadableDomains([ok("a.com"), refusedUs("b.com"), timedOut("c.com")]), ["b.com"]);
});

test("unreadable sites count as reached, so an issue is not dropped because sites refuse the scanner", () => {
  // 100 sites: 88 scored, 11 refused the scanner, 1 timed out.
  const rows = [
    ...Array.from({ length: 88 }, (_, i) => ok(`ok${i}.com`)),
    ...Array.from({ length: 11 }, (_, i) => refusedUs(`refused${i}.com`)),
    timedOut("slow.com"),
  ];
  assert.equal(reachedCount(rows), 99);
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
