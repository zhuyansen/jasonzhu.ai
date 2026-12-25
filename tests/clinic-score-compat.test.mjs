import test from "node:test";
import assert from "node:assert/strict";
import {
  comparableScore,
  isCurrentScoring,
  pickSample,
  previousScoreForDelta,
  untestedKeysOf,
} from "../src/lib/clinic-score-compat.ts";

const v2 = (score) => ({ score, scoring_version: 2, legacy_core: score });
const legacy = (score, core) => ({ score, scoring_version: null, legacy_core: core });

test("a score is only compared with an earlier one from the same scoring", () => {
  assert.equal(previousScoreForDelta(v2(71)), 71);
  // The old core score counted refused probes and training crawlers as failures: not the same measure.
  assert.equal(previousScoreForDelta(legacy(69, 83)), null);
  assert.equal(previousScoreForDelta({ score: "x" }), null);
});

test("old rows are listed by their old core score, and left out when they have none", () => {
  assert.equal(comparableScore(v2(88)), 88);
  assert.equal(comparableScore(legacy(69, 83)), 83);
  assert.equal(comparableScore(legacy(69, null)), null);
  assert.equal(isCurrentScoring(v2(1)), true);
  assert.equal(isCurrentScoring(legacy(1, 1)), false);
});

test("averages and percentiles use new-scoring rows only once there are enough of them", () => {
  const few = [v2(90), v2(80), legacy(50, 60)];
  assert.deepEqual(pickSample(few).map((r) => r.score), [90, 80, 50]);
  const enough = [...Array.from({ length: 10 }, () => v2(70)), legacy(50, 60)];
  assert.equal(pickSample(enough).length, 10);
});

test("a stored report's untested checks come back as a clean list of keys", () => {
  assert.deepEqual(untestedKeysOf({ untested_keys: ["a.one", 2, null, "b.two"] }), ["a.one", "b.two"]);
  // A row saved before untested checks existed, or a malformed value, has none.
  assert.deepEqual(untestedKeysOf({ untested_keys: "a.one" }), []);
  assert.deepEqual(untestedKeysOf({}), []);
});
