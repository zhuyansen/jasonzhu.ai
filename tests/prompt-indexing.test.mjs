import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { canonicalWorkId, makeNoindexLookup } from "../src/lib/prompt-indexing-rules.ts";

const isNoindexed = makeNoindexLookup({
  "claude-opus-5-5": { noindex: ["old-zero"] },
  "chatgpt-images-2-6": { noindex: ["img-zero"] },
  "gemini-4": { noindex: [] },
});

test("a work is indexable unless its id is on its own library's noindex list", () => {
  assert.equal(isNoindexed("claude-opus-5-5", "old-zero"), true);
  assert.equal(isNoindexed("claude-opus-5-5", "brand-new-work"), false, "new works are indexable by default");
  assert.equal(isNoindexed("chatgpt-images-2-6", "old-zero"), false, "lists are per library");
  assert.equal(isNoindexed("chatgpt-images-2-6", "img-zero"), true);
  assert.equal(isNoindexed("gemini-4", "anything"), false);
  assert.equal(isNoindexed("gpt-6-3-astra", "anything"), false, "a library with no list yet is fully indexable");
});

test("claude-animation follows the claude-opus-5-5 list", () => {
  assert.equal(isNoindexed("claude-animation", "old-zero"), true);
  assert.equal(isNoindexed("claude-animation", "brand-new-work"), false);
});

test("canonicalWorkId points a duplicate at its primary only when both are indexable and the primary has a page", () => {
  const opus = (id) => isNoindexed("claude-opus-5-5", id);
  const hasDetailPage = (id) => id !== "no-page";
  assert.equal(canonicalWorkId({ id: "dup", group: { key: "primary" } }, opus, hasDetailPage), "primary");
  assert.equal(canonicalWorkId({ id: "primary", group: { key: "primary" } }, opus, hasDetailPage), "primary");
  assert.equal(canonicalWorkId({ id: "solo", group: null }, opus, hasDetailPage), "solo");
  assert.equal(canonicalWorkId({ id: "solo" }, opus, hasDetailPage), "solo");
  assert.equal(canonicalWorkId({ id: "dup", group: { key: "old-zero" } }, opus, hasDetailPage), "dup", "primary is noindex");
  assert.equal(canonicalWorkId({ id: "old-zero", group: { key: "primary" } }, opus, hasDetailPage), "old-zero", "the page itself is noindex");
  assert.equal(canonicalWorkId({ id: "dup", group: { key: "no-page" } }, opus, hasDetailPage), "dup", "primary has no detail page");
});

// 下面查的是仓库里那份名单本身（src/content/opus-prompts/noindex.json）。
// 点击数这里查不了（要连 Search Console），那一半由 ops/analytics/prompt_noindex.py 在写文件前自检。
const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), "utf8"));
const data = readJson("../src/content/opus-prompts/noindex.json");
const SOURCES = {
  "claude-opus-5-5": "../src/generated/opus-prompts.json",
  "chatgpt-images-2-6": "../src/generated/image-prompts.json",
  "gemini-4": "../src/generated/gemini-prompts.json",
};

test("noindex.json covers the three libraries and never lists an id twice", () => {
  assert.deepEqual(Object.keys(data.libraries).sort(), Object.keys(SOURCES).sort());
  assert.ok(Number.isInteger(data.minAgeDays) && data.minAgeDays >= 28, "minAgeDays must be at least 28");
  assert.ok(
    Number.isInteger(data.maxImpressions) && data.maxImpressions >= 0,
    "maxImpressions must be recorded: a list is only valid for the thresholds it was built with",
  );
  for (const [lib, { noindex, recheck }] of Object.entries(data.libraries)) {
    assert.equal(new Set(noindex).size, noindex.length, `${lib}: duplicate ids in noindex`);
    assert.deepEqual(noindex.filter((id) => recheck.includes(id)), [], `${lib}: an id is in both noindex and recheck`);
  }
});

test("every noindexed work had been in its library for minAgeDays when the list was built", () => {
  const windowEnd = Date.parse(`${data.gscWindow[1]}T00:00:00Z`);
  for (const [lib, rel] of Object.entries(SOURCES)) {
    const works = new Map(readJson(rel).cases.filter((c) => c.prompt).map((c) => [c.id, c]));
    for (const id of data.libraries[lib].noindex) {
      const work = works.get(id);
      if (!work) continue; // 名单生成之后下架的作品：没有详情页了，留在名单里无害
      const added = Date.parse(`${String(work.addedAt || work.postedAt).slice(0, 10)}T00:00:00Z`);
      const days = Math.round((windowEnd - added) / 86_400_000);
      assert.ok(days >= data.minAgeDays, `${lib}/${id} was only ${days} days old on ${data.gscWindow[1]}`);
    }
  }
});

test("no GEO panel question targets a noindexed detail page", () => {
  const dir = new URL("../ops/geo/", import.meta.url);
  for (const name of fs.readdirSync(dir).filter((n) => /^questions.*\.json$/.test(n))) {
    const file = JSON.parse(fs.readFileSync(new URL(name, dir), "utf8"));
    for (const question of Array.isArray(file) ? file : file.questions ?? []) {
      const m = /\/(?:zh|en)\/prompts\/([a-z0-9-]+)\/(\d{15,})\/?$/.exec(question.target_url ?? "");
      if (!m || !data.libraries[m[1]]) continue;
      assert.ok(
        !data.libraries[m[1]].noindex.includes(m[2]),
        `${name}: ${question.id} targets ${m[1]}/${m[2]}, which is on the noindex list`,
      );
    }
  }
});
