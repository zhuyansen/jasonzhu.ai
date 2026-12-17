/**
 * 手动收录（破例）：data/curation.json 的 include —— {推文ID: {category, title: [中文, 英文], summary: [中文, 英文], prompt?, reason}}。
 * 收录规则拦下、但 Jason 点名要收的作品。2026-12-17「都收」：@zhouluobo 精选里的 OpenAI 官方发布片（官方账号）、
 * Higgsfield 的镜头（平台账号）、nayuengin 的雨夜都市（66 个赞，不到 100），加上分类器误判成「官方演示」的 Dimillian 巴黎地铁。
 *
 * 这里按 ID 取帖子，写进 candidates / classified / extracted（via = "manual"），assemble.mjs 照常组装；
 * 每日收录看到已经在 candidates 里的就不再判，所以这几条不会被自动流程再筛掉。
 * 提示词只能是帖子正文里的原文：逐字核对，对不上就报错（同 curation.json 的 promptText）。
 * 重跑会刷新播放量。帖子删了或取不到就报错停住，不写任何文件。
 *
 * 用法：TWITTERAPI_IO_KEY=… node scripts/astra-prompts/include.mjs
 *       然后 node scripts/astra-prompts/assemble.mjs --write && node scripts/generate-astra-prompts.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { normalize, fillMediaFromFx } from "./lib/media.mjs";
import { CATEGORIES, hasVideo } from "./lib/profile.mjs";

const D = path.join(import.meta.dirname, "data");
const rd = (f, fb) => (fs.existsSync(path.join(D, f)) ? JSON.parse(fs.readFileSync(path.join(D, f), "utf8")) : fb);
const INC = rd("curation.json", {}).include || {};
const ids = Object.keys(INC);
if (!ids.length) { console.log("curation.json 没有 include，不用做什么"); process.exit(0); }

for (const [id, x] of Object.entries(INC)) {
  if (!CATEGORIES.includes(x.category)) throw new Error(`include ${id}: 题材 ${x.category} 不在 ${CATEGORIES.join("/")} 里`);
  if (!Array.isArray(x.title) || x.title.length !== 2 || !Array.isArray(x.summary) || x.summary.length !== 2) throw new Error(`include ${id}: title、summary 都要 [中文, 英文]`);
  if (!x.reason) throw new Error(`include ${id}: 要写为什么破例（reason）`);
}

const key = process.env.TWITTERAPI_IO_KEY;
if (!key) { console.error("需要 TWITTERAPI_IO_KEY"); process.exit(1); }
const res = await fetch(`https://api.twitterapi.io/twitter/tweets?tweet_ids=${ids.join(",")}`, { headers: { "X-API-Key": key } });
if (!res.ok) throw new Error(`twitterapi.io 返回 ${res.status}`);
const byId = new Map(((await res.json()).tweets || []).map((t) => [String(t.id), t]));

const now = new Date().toISOString();
// 按 ID 取回来的帖子常缺视频地址（搜索接口才带），和每日收录一样用 FXTwitter 补
const isVideoPost = (t) => { const c = normalize(t, now); return !!c && hasVideo(c.media); };
const needFx = [...byId.values()].filter((t) => !isVideoPost(t));
if (needFx.length) { const r = await fillMediaFromFx(needFx); console.log(`FXTwitter 补媒体 ${needFx.length} 条：补回 ${r.filled} · 没媒体 ${r.noMedia} · 失败 ${r.failed}`); }
const rows = [];
for (const id of ids) {
  const t = byId.get(id);
  if (!t) throw new Error(`取不到 ${id}（删帖或接口出错），没写任何文件`);
  const c = normalize(t, now);
  if (!c || !hasVideo(c.media)) throw new Error(`${id} 解析不出视频，这个库只收视频`);
  const x = INC[id];
  let prompt = null;
  if (x.prompt) {
    if (!c.text.replace(/\s+/g, " ").includes(x.prompt.replace(/\s+/g, " "))) throw new Error(`${id} 的 prompt 不是帖子正文里的原文`);
    prompt = { kind: x.prompt.length < 200 ? "brief" : "full", source: "post", sourceUrl: c.url, text: x.prompt };
  }
  rows.push({
    candidate: { ...c, seed: false, via: "manual", checkedAt: now },
    classified: { id, kind: "work", keep: true, original: "creator", category: x.category, prompt_signal: prompt ? "full_in_text" : "none",
      reference_assets: false, tools: x.tools || [], title_en: x.title[1], title_zh: x.title[0], confidence: "manual", note: x.reason },
    extracted: { id, prompt, reference_assets: false, tools: x.tools || [], summary_en: x.summary[1], summary_zh: x.summary[0], note: `手动收录：${x.reason}` },
  });
}

// 全部取到、核对通过才写：已有的同 ID 记录换成新的（刷新播放量），其余不动
const candidates = rd("candidates.json", []).filter((c) => !INC[c.id]);
const classified = rd("classified.json", {});
const extracted = rd("extracted.json", []).filter((e) => !INC[e.id]);
for (const r of rows) { candidates.push(r.candidate); classified[r.candidate.id] = r.classified; extracted.push(r.extracted); }
const wr = (f, s) => fs.writeFileSync(path.join(D, f), s);
wr("candidates.json", "[\n" + candidates.map((c) => JSON.stringify(c)).join(",\n") + "\n]\n");
wr("classified.json", "{\n" + Object.entries(classified).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n") + "\n}\n");
wr("extracted.json", "[\n" + extracted.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n");
for (const r of rows) console.log(`✅ ${r.candidate.id} @${r.candidate.handle} ${r.candidate.views.toLocaleString("en-US")} 浏览 · ${r.classified.title_zh}${r.extracted.prompt ? "（带提示词）" : ""}`);
