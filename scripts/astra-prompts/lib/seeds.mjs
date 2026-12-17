/**
 * 种子：Claude 5.5 库和 Gemini 4 库里，作者本人正文提到 GPT-6.3 Astra、作品确实有它参与的（2026-12-16 建库时导入）。
 *
 *   源    Claude 库：src/content/opus-prompts/cases.json + scripts/opus-prompts/data/candidates.json（原帖文字）
 *         Gemini 库：src/content/gemini-prompts/gemini-4.json 里它自己每日收录的那部分 + scripts/gemini-prompts/data/candidates.json
 *               （Gemini 库的种子本来就是 Claude 库的作品，不重复取；两个库都有的帖子用 Claude 库那条）
 *   范围  data/seed-curation.json 的 category 里列出的那些（题材人工逐条定）；dropSeed 是人工剔掉的及原因
 *         （只是提到 Astra 6.3、作品其实是别的模型做的，发布前的猜测，测评长视频…）
 *   用途  assemble.mjs 每次组装时调用，所以播放量跟着两个库的核验更新，两个库下架的这里也跟着消失；
 *         daily.mjs 用它跳过已经在种子里的帖子，不重复花钱判断
 *
 * strict（seed-from-libs.mjs 用）：两个库里出现了提到 Astra 6.3、但分类表里没有的作品时报错；
 * 非 strict 只跳过：这些作品每日收录通常也会自己收到。
 */
import fs from "node:fs";
import path from "node:path";
import { CATEGORIES, mentionsModel, effortsOf, rivalsOf, hasVideo } from "./profile.mjs";

const ROOT = path.join(import.meta.dirname, "../../..");
const CURATION = path.join(import.meta.dirname, "../data/seed-curation.json");
const read = (rel, fallback) => {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : fallback;
};

function sources() {
  const opus = read("src/content/opus-prompts/cases.json", { cases: [] });
  const opusText = new Map(read("scripts/opus-prompts/data/candidates.json", []).map((c) => [c.id, c.text || ""]));
  const gem = read("src/content/gemini-prompts/gemini-4.json", { cases: [] });
  const gemText = new Map(read("scripts/gemini-prompts/data/candidates.json", []).map((c) => [c.id, c.text || ""]));
  const out = [];
  for (const c of opus.cases) {
    const v = c.video;
    out.push({ from: "claude-library", text: opusText.get(c.id) || "", c,
      media: v ? [{ type: "video", url: v.mp4, poster: v.poster, width: v.width, height: v.height, durationSec: v.durationSec }] : [] });
  }
  for (const c of gem.cases) if (!c.evidence?.seed) out.push({ from: "gemini-library", text: gemText.get(c.id) || "", c, media: c.media || [] });
  return out;
}

export function buildSeeds({ strict = false } = {}) {
  const curation = JSON.parse(fs.readFileSync(CURATION, "utf8"));
  const unclassified = [], noVideo = [], seeds = [];
  const seen = new Set();
  for (const { from, text, c, media } of sources()) {
    if (seen.has(c.id) || !mentionsModel(text) || curation.dropSeed[c.id]) continue;
    seen.add(c.id);
    const category = curation.category[c.id];
    if (!CATEGORIES.includes(category)) { unclassified.push(c.id); continue; }
    if (!hasVideo(media)) { noVideo.push(c.id); continue; }
    const t = curation.title?.[c.id];
    seeds.push({
      id: c.id, url: c.url, author: c.author, postedAt: c.postedAt, addedAt: c.addedAt, lang: c.lang,
      efforts: effortsOf(text), rivals: rivalsOf(text), category,
      title: t ? { zh: t[0], en: t[1] } : c.title, summary: c.summary || null, prompt: c.prompt || null,
      referenceAssets: !!c.referenceAssets, tools: (c.tools || []).filter((t) => !mentionsModel(t)), resources: c.resources || [],
      stats: c.stats, media,
      evidence: { via: `seed-from-${from}`, seed: true, modelAttribution: "creator-stated, not independently reproduced" },
    });
  }
  const problems = [
    ...unclassified.map((id) => `${id} 没有题材分类（在 data/seed-curation.json 的 category 里补，或在 dropSeed 里写明不收的原因）`),
    ...noVideo.map((id) => `${id} 没有视频（这个库只收视频，放进 dropSeed）`),
  ];
  const gone = Object.keys(curation.category).filter((id) => !seeds.some((s) => s.id === id));
  if (strict && problems.length) throw new Error(`${problems.length} 个问题：\n  ${problems.join("\n  ")}`);
  return { seeds, unclassified: [...unclassified, ...noVideo], gone };
}
