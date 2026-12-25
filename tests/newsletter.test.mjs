import test from "node:test";
import assert from "node:assert/strict";
import * as newsletter from "../scripts/lib/newsletter.mjs";

// 用命名空间导入：还没实现的函数是 undefined，每个测试各自失败，而不是整个文件加载不了
const isFlood = (...a) => newsletter.isFlood(...a);
const pickRecipients = (...a) => newsletter.pickRecipients(...a);
const fetchAllPages = (...a) => newsletter.fetchAllPages(...a);

const row = (over = {}) => ({ id: "id-" + Math.random().toString(36).slice(2), email: "reader@gmail.com", source: "handbook-gate", subscribed_at: "2026-11-02T08:00:00+00:00", unsubscribed_at: null, ...over });

test("isFlood: a signup through one of the six flooded blog forms inside 04-29..05-03 UTC is flood", () => {
  assert.equal(isFlood(row({ source: "blog-x-growth-handbook", subscribed_at: "2026-05-01T17:20:00+00:00" })), true);
  assert.equal(isFlood(row({ source: "blog-openai-agents-sdk-evolution", subscribed_at: "2026-04-29T00:00:00+00:00" })), true);
  assert.equal(isFlood(row({ source: "blog-ai-proxy-services-recommendation", subscribed_at: "2026-05-03T23:59:59+00:00" })), true);
});

test("isFlood: the same forms outside the window, and other forms inside it, are real signups", () => {
  assert.equal(isFlood(row({ source: "blog-x-growth-handbook", subscribed_at: "2026-04-20T10:00:00+00:00" })), false);
  assert.equal(isFlood(row({ source: "blog-x-growth-handbook", subscribed_at: "2026-05-04T00:00:00+00:00" })), false);
  assert.equal(isFlood(row({ source: "handbook-gate", subscribed_at: "2026-05-01T10:00:00+00:00" })), false);
  assert.equal(isFlood(row({ source: null, subscribed_at: "2026-05-01T10:00:00+00:00" })), false);
  assert.equal(isFlood(row({ source: "blog-x-growth-handbook", subscribed_at: null })), false);
});

test("pickRecipients leaves flood addresses out and counts them", () => {
  const real = row();
  const flood = row({ source: "blog-uk-company-annual-review-diy-guide", subscribed_at: "2026-04-30T09:00:00+00:00", email: "x1@zoho.com" });
  const { recipients, skipped } = pickRecipients([real, flood]);
  assert.deepEqual(recipients, [real]);
  assert.equal(skipped.flood, 1);
});

test("pickRecipients still skips unsubscribed, test addresses and English prompt-library subscribers", () => {
  const real = row();
  const rows = [
    real,
    row({ unsubscribed_at: "2026-12-01T00:00:00+00:00" }),
    row({ email: "someone@example.com" }),
    row({ source: "prompts-en" }),
    row({ source: "prompts-en-images" }),
  ];
  const { recipients, skipped } = pickRecipients(rows);
  assert.deepEqual(recipients, [real]);
  assert.deepEqual({ unsubscribed: skipped.unsubscribed, test: skipped.test, english: skipped.english }, { unsubscribed: 1, test: 1, english: 2 });
});

test("fetchAllPages keeps asking for the next page until one comes back short", async () => {
  const all = Array.from({ length: 2300 }, (_, i) => ({ n: i }));
  const asked = [];
  const rows = await fetchAllPages(async (from, to) => { asked.push([from, to]); return all.slice(from, to + 1); }, 1000);
  assert.equal(rows.length, 2300);
  assert.deepEqual(asked, [[0, 999], [1000, 1999], [2000, 2999]]);
});

test("fetchAllPages stops after an exactly full last page followed by an empty one", async () => {
  const all = Array.from({ length: 2000 }, (_, i) => ({ n: i }));
  const asked = [];
  const rows = await fetchAllPages(async (from, to) => { asked.push(from); return all.slice(from, to + 1); }, 1000);
  assert.equal(rows.length, 2000);
  assert.deepEqual(asked, [0, 1000, 2000]);
});

const pickEnglishRecipients = (...a) => newsletter.pickEnglishRecipients(...a);

test("pickEnglishRecipients keeps only English prompt-library subscribers", () => {
  const en = row({ source: "prompts-en" });
  const images = row({ source: "prompts-en-images" });
  const { recipients, skipped } = pickEnglishRecipients([row(), en, row({ source: "handbook-gate" }), images, row({ source: null })]);
  assert.deepEqual(recipients, [en, images]);
  assert.equal(skipped.other, 3);
});

test("pickEnglishRecipients skips English subscribers who unsubscribed or used a test address", () => {
  const en = row({ source: "prompts-en" });
  const { recipients, skipped } = pickEnglishRecipients([
    en,
    row({ source: "prompts-en", unsubscribed_at: "2026-12-20T00:00:00+00:00" }),
    row({ source: "prompts-en", email: "qa@example.com" }),
  ]);
  assert.deepEqual(recipients, [en]);
  assert.deepEqual({ unsubscribed: skipped.unsubscribed, test: skipped.test }, { unsubscribed: 1, test: 1 });
});
