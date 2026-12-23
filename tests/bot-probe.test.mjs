import test from "node:test";
import assert from "node:assert/strict";
import { crawlerFindings, scoreCrawlerAccess, toBotProbe } from "../src/lib/bot-probe.ts";

const BOTS = ["OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"];
const probes = (...statuses) =>
  statuses.map((s, i) => toBotProbe(BOTS[i], { status: s, challenge: [0, 401, 403, 429, 503].includes(s), cfMitigated: false }));
const score = (p, robotsAllowed = 4, llmsTxt = false) => scoreCrawlerAccess({ robotsAllowed, llmsTxt, probes: p });
const text = (p) => crawlerFindings(p, 4).map((f) => `${f.zh} ${f.en}`).join("\n");

test("超时不算拒绝", () => {
  const [a, b, c] = probes(0, 200, 403);
  assert.deepEqual([a.blocked, a.untested], [false, true]);
  assert.deepEqual([b.blocked, b.untested], [false, undefined]);
  assert.deepEqual([c.blocked, c.untested], [true, undefined]);
});

test("人机验证页即使返回 200 也算拒绝", () => {
  assert.equal(toBotProbe(BOTS[0], { status: 200, challenge: true, cfMitigated: true }).blocked, true);
});

test("都测出来时分数和原规则一样", () => {
  assert.equal(score(probes(200, 200, 200), 4, true), 20);
  assert.equal(score(probes(200, 200, 200)), 17);
  assert.equal(score(probes(403, 403, 403)), 6);
  assert.equal(score(probes(403, 403, 200)), 9);
  assert.equal(score(probes(200, 200, 200), 3, true), 17);
});

test("部分超时：按测出来的部分折算，不扣分也不白给分", () => {
  assert.equal(score(probes(0, 200, 200), 4, true), 20);
  assert.equal(score(probes(0, 200, 200)), 16); // 13/16
  assert.equal(score(probes(0, 403, 403)), 8); // 6/16
});

test("三个都超时：不折算，打不开的站拿不到高分", () => {
  assert.equal(score(probes(0, 0, 0)), 6);
});

test("文案：超时写没测出来，拒绝写拒绝测试请求", () => {
  assert.match(text(probes(0, 200, 200)), /没测出来/);
  assert.doesNotMatch(text(probes(0, 200, 200)), /拒绝了|Refused|HTTP 0/);
  assert.match(text(probes(403, 200, 200)), /拒绝了测试请求：OAI-SearchBot \(HTTP 403\)/);
  assert.match(text(probes(200, 200, 200)), /全部返回 HTTP 200/);
});
