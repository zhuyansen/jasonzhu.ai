#!/usr/bin/env node
/**
 * 对待审队列（data/pending.json）跑一次 Opus 终审：通过的并入正式数据，否决的丢弃，终审失败的留在队列。
 * 四个库都能用：--lib opus（默认）| gemini | astra | image；--dry 只判不写。
 * 本机用 Claude Code 判、不花 API 钱：ARBITER_TRANSPORT=claude-cli node scripts/opus-prompts/arbitrate-pending.mjs --lib gemini
 * 平时用 scripts/opus-prompts/arbitrate-local.sh：四个库一起判、组装、提交、推送。
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { arbitrate, applyDecision } from "./lib/arbitrate.mjs";
import { usage } from "./lib/llm.mjs";

const i = process.argv.indexOf("--lib");
const LIB = i > 0 ? process.argv[i + 1] : "opus";
if (!["opus", "gemini", "astra", "image"].includes(LIB)) throw new Error(`--lib 只能是 opus / gemini / astra / image，收到 ${LIB}`);
const ROOT = path.join(import.meta.dirname, "..", `${LIB}-prompts`);
const D = path.join(ROOT, "data");
const rd = (f, dflt) => (fs.existsSync(path.join(D, f)) ? JSON.parse(fs.readFileSync(path.join(D, f), "utf8")) : dflt);

// 和各库 daily.mjs 的终审一致：Claude 库用默认说明和分类表；别的库用自己的 prompts/arbitrate.md 和 lib/profile.mjs 的 CATEGORIES
const opts = {}, decideOpts = {};
if (LIB !== "opus") {
  opts.prompt = fs.readFileSync(path.join(ROOT, "prompts", "arbitrate.md"), "utf8");
  decideOpts.categories = (await import(pathToFileURL(path.join(ROOT, "lib", "profile.mjs")).href)).CATEGORIES;
}
// 图片库：终审模型看不到图，看图写的标题不让它改（同 image-prompts/daily.mjs）
const decide = (x, d) => {
  const k = x.classified, keep = LIB === "image" && k.titleFrom === "image" && [k.title_en, k.title_zh];
  const rec = applyDecision(x, d, decideOpts);
  if (keep) [k.title_en, k.title_zh] = keep;
  return rec;
};

const pending = rd("pending.json", []), candidates = rd("candidates.json", []), classified = rd("classified.json", {}), extracted = rd("extracted.json", []);
const dropCase = rd("curation.json", {}).dropCase || {};
const known = new Set(candidates.map((c) => c.id));
const todo = pending.filter((p) => !known.has(p.candidate.id) && !dropCase[p.candidate.id]);
console.log(`${LIB}：待审 ${todo.length} 个，交给 Opus 终审`);
if (!todo.length) process.exit(0);
const { decisions, failed } = await arbitrate(todo, console.log, opts);
const keep = [], rejected = [], today = new Date().toISOString().slice(0, 10);
let changed = 0;
for (const x of todo) {
  const d = decisions[x.candidate.id], line = `@${x.candidate.handle} ${x.candidate.views.toLocaleString("en-US")} · ${x.classified.title_zh}`;
  if (!d) { keep.push(x); console.log(`  ⏸ 留队列 ${line}（${failed[x.candidate.id]}）`); continue; }
  changed++;
  const rec = decide(x, d);
  if (!rec) {
    rejected.push({ id: x.candidate.id, url: x.candidate.url, handle: x.candidate.handle, views: x.candidate.views, title_zh: x.classified.title_zh,
      category: x.classified.category, reason: d.reason || "", via: d.via, date: today });
    console.log(`  ✗ 否决 ${line} — ${d.reason}`); continue;
  }
  candidates.push(x.candidate); classified[x.candidate.id] = x.classified; extracted.push(rec);
  console.log(`  ✓ 通过 ${line}${rec.prompt ? "（带提示词）" : ""} — ${d.reason}`);
}
console.log(`\n终审模型 ${usage.arbiter.model || "（未调用）"}，${usage.arbiter.calls} 次调用，输入 ${usage.arbiter.in} / 输出 ${usage.arbiter.out} tokens`);
if (process.argv.includes("--dry") || !changed) process.exit(0);
// 写法同各库 daily.mjs：一行一个作品
const wr = (f, s) => fs.writeFileSync(path.join(D, f), s);
wr("candidates.json", "[\n" + candidates.map((c) => JSON.stringify(c)).join(",\n") + "\n]\n");
wr("classified.json", "{\n" + Object.entries(classified).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n") + "\n}\n");
wr("extracted.json", "[\n" + extracted.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n");
wr("pending.json", JSON.stringify(keep, null, 1) + "\n");
// 否决的不进正式数据，记在 data/rejected.json 备查（2026-12-24 起）：一行一条，同一作品只留最近一次，后来收进库的删掉
const oldRej = rd("rejected.json", []), inLib = new Set(candidates.map((c) => c.id)), newIds = new Set(rejected.map((r) => r.id));
const rej = [...oldRej.filter((r) => !inLib.has(r.id) && !newIds.has(r.id)), ...rejected];
if (rejected.length || rej.length !== oldRej.length) {
  wr("rejected.json", "[\n" + rej.map((r) => JSON.stringify(r)).join(",\n") + (rej.length ? "\n" : "") + "]\n");
  console.log(`否决记录：这次 ${rejected.length} 个，scripts/${LIB}-prompts/data/rejected.json 共 ${rej.length} 个`);
}
