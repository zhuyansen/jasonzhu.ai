/**
 * X 数据（搜索、作者回复）+ 归一化。本机设 OPUS_TRANSPORT=curl。
 *
 * 2026-12-21 起使用 xdataapi.io（XDATAAPI_IO_KEY）。twitterapi.io 已于 12-19 停服，
 * AIsa 的 X 工具依赖同一上游，不再作为备用。搜索和作者回复共用此适配。
 * 每条 1 credit；按搜索限额节流，429/503 遵守 Retry-After，持续失败抛错、不推进采集窗口。
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const CURL = process.env.OPUS_TRANSPORT === "curl" || process.env.CLAUDE_TRANSPORT === "curl";
const XDATA_KEY = process.env.XDATAAPI_IO_KEY;
const XDATA_BASE = (process.env.XDATAAPI_BASE_URL || "https://api.xdataapi.io").replace(/\/+$/, "");
/** 保留旧通道的零计数，兼容各库 state.json 的历史用量字段；实际请求只走 xdata。 */
export const cost = {
  direct: { tweets: 0 },
  xdata: { tweets: 0, credits: 0, balance: null },
  aisa: { tweets: 0, usd: 0 },
  directDown: "",
  xdataDown: "",
  aisaDown: "",
};
/** 四个采集库共用的实际用量。 */
export const costRows = () => [
  `| X 数据：xdataapi.io（主） | ${cost.xdata.tweets} 条 · ${cost.xdata.credits.toLocaleString("en-US")} credits${cost.xdata.balance !== null ? `（剩 ${cost.xdata.balance.toLocaleString("en-US")}）` : ""}${cost.xdataDown ? `（异常：${cost.xdataDown.slice(0, 100)}）` : ""} |`,
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg, status, retryAfterMs = 0) => Object.assign(new Error(msg), {
  fatal: status >= 400 && status < 500 && status !== 408 && status !== 429,
  retryAfterMs,
});
const retryDelay = (value) => {
  if (!value?.trim()) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
};
// 报错只摘取简短原因，认证头不写日志。
const reason = (v) => {
  let s = typeof v === "string" ? v : JSON.stringify(v ?? "");
  for (let i = 0; i < 2; i++) {
    let j; try { j = JSON.parse(s); } catch { break; }
    const err = typeof j?.error === "string" ? j.error : j?.error?.message;
    const msg = typeof j?.message === "string" ? j.message : j?.msg;
    if (typeof msg === "string" && /^\s*\{/.test(msg)) { s = msg; continue; }
    const parts = [err, msg].filter((x) => typeof x === "string" && x);
    if (parts.length) s = parts.join("：");
    break;
  }
  return s.slice(0, 160);
};

/** 发一个请求，返回 { status, text, retryAfter }。key 只放在请求头里：curl 模式从 stdin 传配置，不进命令行（execFile 失败时命令行会被写进报错） */
async function http(url, { header, body }) {
  if (CURL) {
    const args = ["-sS", "-m", "60", "-K", "-", "-D", "-", "-w", "\n%{http_code}"];
    if (body) args.push("-X", "POST", "-H", "Content-Type: application/json", "--data-binary", body);
    const p = run("curl", [...args, url], { maxBuffer: 64e6 });
    p.child.stdin.end(`header = "${header}"\n`);
    let out;
    try { ({ stdout: out } = await p); } catch (e) { throw new Error(`curl failed (exit ${e.code ?? "?"}): ${String(e.stderr || "").trim().slice(0, 160)}`); }
    const i = out.lastIndexOf("\n");
    let text = out.slice(0, i), retryAfter = null;
    // curl 的代理 CONNECT / 100 Continue 可能带多个头块，只取最终响应头。
    while (/^HTTP\/\S+ \d{3}/.test(text)) {
      const end = text.search(/\r?\n\r?\n/);
      if (end < 0) throw new Error("curl response headers incomplete");
      retryAfter = text.slice(0, end).match(/^retry-after:\s*([^\r\n]+)/im)?.[1]?.trim() || null;
      text = text.slice(end).replace(/^\r?\n\r?\n/, "");
    }
    return { status: Number(out.slice(i + 1)), text, retryAfter };
  }
  const i = header.indexOf(": ");
  const headers = { [header.slice(0, i)]: header.slice(i + 2), ...(body ? { "Content-Type": "application/json" } : {}) };
  const r = await fetch(url, { method: body ? "POST" : "GET", headers, body, signal: AbortSignal.timeout(60000) });
  return { status: r.status, text: await r.text(), retryAfter: r.headers.get("retry-after") };
}

/** 将 xdataapi.io 扁平 Tweet 对象转为与 twitterapi.io 同构的字段（供 Opus/Images/Gemini 三库无感复用） */
export function fromXDataTweet(t) {
  if (!t || typeof t !== "object") return t;
  const media = (t.media || []).map((m) => {
    if (!m || !m.type) return null;
    const original_info = { width: m.width || 0, height: m.height || 0 };
    if (m.type === "photo") {
      return { type: "photo", media_url_https: m.url || "", original_info };
    }
    if (m.type === "video" || m.type === "animated_gif") {
      return {
        type: m.type,
        media_url_https: m.preview_image_url || "",
        original_info,
        video_info: {
          duration_millis: m.duration_ms || 0,
          aspect_ratio: [m.width || 0, m.height || 0],
          variants: m.variants?.length ? m.variants : (m.url ? [{ url: m.url, bitrate: 0, content_type: "video/mp4" }] : []),
        },
      };
    }
    return null;
  }).filter(Boolean);
  return {
    id: t.id,
    text: t.text || "",
    lang: t.lang || "",
    createdAt: t.created_at,
    conversationId: t.conversation_id || t.id,
    inReplyToId: t.in_reply_to_id || null,
    viewCount: t.views || 0,
    likeCount: t.likes || 0,
    replyCount: t.replies || 0,
    retweetCount: t.retweets || 0,
    quoteCount: t.quotes || 0,
    bookmarkCount: t.bookmarks || 0,
    author: {
      userName: t.author?.handle || "",
      name: t.author?.name || "",
      followers: t.author?.followers || 0,
      isBlueVerified: !!t.author?.verified,
    },
    entities: {
      urls: (t.urls || []).map((u) => (typeof u === "string" ? { expanded_url: u } : u)),
    },
    extendedEntities: media.length ? { media } : undefined,
    quoted_tweet: t.quoted_tweet ? fromXDataTweet(t.quoted_tweet) : null,
  };
}

let lastXDataAt = 0;
const XDATA_MIN_INTERVAL_MS = 7000; // 搜索另有 9 次/分钟限制；也满足当前 key 的 1 QPS
const MAX_RETRY_AFTER_MS = 60_000; // 超长账户限流直接报错，不能提前重试

/** 搜索 / 按 ID 读取共用传输、节流、重试、用量与字段归一化。 */
async function viaXData(pathname, { params, body } = {}) {
  if (!XDATA_KEY) throw new Error("没配 XDATAAPI_IO_KEY，无法采集 X 数据");
  const url = `${XDATA_BASE}${pathname}${params ? `?${new URLSearchParams(params)}` : ""}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const wait = XDATA_MIN_INTERVAL_MS - (Date.now() - lastXDataAt);
      if (wait > 0) await sleep(wait);
      lastXDataAt = Date.now();
      const { status, text, retryAfter } = await http(url, { header: `x-api-key: ${XDATA_KEY}`, body });
      if (status !== 200) throw fail(`HTTP ${status}：${reason(text)}`, status, retryDelay(retryAfter));
      const j = JSON.parse(text);
      if (!Array.isArray(j.data)) throw fail(`响应缺少 data 数组：${reason(text)}`, 502);
      cost.xdata.tweets += j.data.length;
      cost.xdata.credits += Number(j.credits_charged || 0);
      if (typeof j.balance_remaining === "number") cost.xdata.balance = j.balance_remaining;
      return {
        tweets: j.data.map(fromXDataTweet),
        has_next_page: Boolean(j.next_cursor),
        next_cursor: j.next_cursor || "",
      };
    } catch (e) {
      if (e.retryAfterMs > MAX_RETRY_AFTER_MS) {
        throw new Error(`${e.message}；服务端要求 ${Math.ceil(e.retryAfterMs / 1000)} 秒后重试，本次停止`);
      }
      if (e.fatal || attempt >= 6) throw e;
      const delay = Math.max(e.retryAfterMs || 0, Math.min(3000 * 2 ** (attempt - 1), 30000));
      console.log(`::warning::X 数据：${e.message}；${Math.ceil(delay / 1000)} 秒后重试（${attempt}/6）`);
      await sleep(delay);
    }
  }
}

/** 供自动采集和手动发现脚本共用；失败必须抛出，不能被当成空结果。 */
export async function searchPage(query, queryType = "Latest", cursor = "") {
  try {
    return await viaXData("/v1/tweets/search", {
      params: { q: query, product: queryType, count: "50", ...(cursor ? { cursor } : {}) },
    });
  } catch (e) {
    cost.xdataDown = String(e.message).slice(0, 200);
    throw new Error(`xdataapi.io 搜索失败：${cost.xdataDown}`, { cause: e });
  }
}

/** 手动破例收录：全部 ID 都取到才交给调用方，防止部分成功覆盖原数据。 */
export async function tweetsByIds(ids) {
  const wanted = [...new Set(ids.map(String))];
  const rows = [];
  for (let i = 0; i < wanted.length; i += 100) {
    const batch = wanted.slice(i, i + 100);
    const { tweets } = await viaXData("/v1/tweets/batch", { body: JSON.stringify({ ids: batch }) });
    const found = new Set(tweets.map((t) => String(t.id)));
    const missing = batch.filter((id) => !found.has(id));
    if (missing.length) throw new Error(`xdataapi.io 取不到 ${missing.join(",")}，未返回部分结果`);
    rows.push(...tweets);
  }
  return rows;
}

export async function paged(query, maxTweets, maxPages = 25) {
  const out = [];
  const seenIds = new Set();
  let cursor = "";
  for (let p = 0; p < maxPages && out.length < maxTweets; p++) {
    const j = await searchPage(query, "Latest", cursor);
    // 接口出错（限流、余额、参数）时返回的 JSON 没有 tweets 数组。以前把它当成「0 条」静默继续，
    // 调用方会照常推进时间窗口，那段时间就被永久跳过了（2026-09-30 差点发生）。
    if (!Array.isArray(j.tweets)) throw new Error(`search API error: ${JSON.stringify(j).slice(0, 200)}`);
    const ts = j.tweets;
    for (const t of ts) {
      if (t?.id && seenIds.has(t.id)) continue;
      if (t?.id) seenIds.add(t.id);
      out.push(t);
    }
    if (!j.has_next_page || !j.next_cursor || !ts.length) break;
    cursor = j.next_cursor;
  }
  return out;
}

/** 按发布时间窗口搜：每条帖子只会落在一个窗口里，只付一次钱 */
/** 搜索词：Opus 5.5 + Sonnet 5.5（9/28 发布）+ Haiku 5.5（10/7 发布）+ Fable 5.5（10/1 起内测，未官宣）。SEARCH_TERMS 可覆盖（补跑单个模型时用） */
export const TERMS = process.env.SEARCH_TERMS || '"Opus 5.5" OR "Opus5.5" OR "Sonnet 5.5" OR "Sonnet5.5" OR "Haiku 5.5" OR "Haiku5.5" OR "Fable 5.5" OR "Fable5.5"';
export const searchWindow = ({ from, to, minFaves, maxTweets }) =>
  paged(`(${TERMS}) filter:native_video min_faves:${minFaves} -filter:replies since_time:${Math.floor(from / 1000)} until_time:${Math.floor(to / 1000)}`, maxTweets);

export async function authorThread(c) {
  const ts = await paged(`conversation_id:${c.conversationId} from:${c.handle}`, 60, 3);
  const seen = new Set([c.id]);
  return ts.filter((t) => !seen.has(t.id) && seen.add(t.id)).map((t) => ({
    id: t.id, inReplyToId: t.inReplyToId, createdAt: t.createdAt, text: t.text,
    urls: (t.entities?.urls || []).map((u) => u.expanded_url).filter(Boolean),
    photos: (t.extendedEntities?.media || []).filter((m) => m.type === "photo").map((m) => m.media_url_https),
  })).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

// 选 ≤720p 里码率最高的 mp4（图片库 scripts/image-prompts 也用）
export function pickMp4(variants) {
  const v = (variants || []).filter((x) => /mp4/.test(x.content_type || "") || /\.mp4/.test(x.url || ""))
    .map((x) => { const m = x.url.match(/\/(\d+)x(\d+)\//); return { url: x.url, bitrate: x.bitrate || 0, w: Number(m?.[1] || 0), h: Number(m?.[2] || 0) }; })
    .filter((x) => /^https:\/\/video\.twimg\.com\//.test(x.url));
  if (!v.length) return null;
  return v.filter((x) => x.w && Math.min(x.w, x.h) <= 720).sort((a, b) => b.bitrate - a.bitrate)[0] || v.sort((a, b) => a.bitrate - b.bitrate)[0];
}

export const hasVideo = (t) => (t.extendedEntities?.media || []).some((x) => x.type === "video");

/**
 * 搜索结果缺视频字段时，用 FXTwitter（免费、免登录）补回 extendedEntities。
 * 2026-10-13～14 twitterapi.io 有 3 次整批返回不带 extendedEntities，normalize 全判成「没视频」，
 * 那几段时间的作品全漏了（包括 @Saccc_c 290 万播放的《小王子》3D 游戏）。
 * 返回 { filled, noVideo, failed }：failed = FXTwitter 也没拿到结果的条数（据此判断是不是接口异常）。
 */
export async function fillMediaFromFx(tweets) {
  const out = { filled: 0, noVideo: 0, failed: 0 };
  for (const t of tweets) {
    try {
      const url = `https://api.fxtwitter.com/status/${t.id}`;
      let text;
      if (CURL) ({ stdout: text } = await run("curl", ["-sS", "-m", "30", "--retry", "2", "-A", "jasonzhu.ai-collector/1.0", url], { maxBuffer: 32e6 }));
      else { const r = await fetch(url, { headers: { "User-Agent": "jasonzhu.ai-collector/1.0" }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); text = await r.text(); }
      const media = JSON.parse(text).tweet?.media?.all || [];
      const v = media.find((m) => m.type === "video");
      if (!v) { out.noVideo++; continue; }
      t.extendedEntities = { media: [{
        type: "video", media_url_https: v.thumbnail_url,
        video_info: { duration_millis: Math.round((v.duration || 0) * 1000), aspect_ratio: [v.width, v.height],
          variants: (v.variants || []).filter((x) => /\.mp4/.test(x.url || "")).map((x) => ({ url: x.url, bitrate: x.bitrate || 0, content_type: "video/mp4" })) },
      }] };
      out.filled++;
    } catch { out.failed++; }
    await new Promise((r) => setTimeout(r, 300));
  }
  return out;
}

/** twitterapi.io 的推文 → 候选记录（与 data/candidates.json 同构）；没有原生视频返回 null */
export function normalize(t, now = new Date().toISOString()) {
  const m = (t.extendedEntities?.media || []).find((x) => x.type === "video");
  const mp4 = m && pickMp4(m.video_info?.variants);
  if (!mp4 || !/^https:\/\/pbs\.twimg\.com\//.test(m.media_url_https || "")) return null;
  return {
    id: t.id, url: `https://x.com/${t.author.userName}/status/${t.id}`, handle: t.author.userName, name: t.author.name, followers: t.author.followers, verified: !!t.author.isBlueVerified,
    createdAt: new Date(t.createdAt).toISOString(), lang: t.lang, text: t.text,
    links: (t.entities?.urls || []).map((u) => u.expanded_url).filter((u) => u && !/\/\/(x|twitter)\.com\/[^/]+\/status\/\d+\/(video|photo)/.test(u)),
    views: t.viewCount || 0, likes: t.likeCount || 0, replies: t.replyCount || 0, reposts: t.retweetCount || 0, quotes: t.quoteCount || 0, bookmarks: t.bookmarkCount || 0,
    conversationId: t.conversationId || t.id, quoted: t.quoted_tweet ? { id: t.quoted_tweet.id, handle: t.quoted_tweet.author?.userName, text: t.quoted_tweet.text } : null,
    video: { poster: m.media_url_https, mp4: mp4.url, width: mp4.w, height: mp4.h, durationSec: Math.round((m.video_info.duration_millis || 0) / 1000), aspect: m.video_info.aspect_ratio },
    seed: false, via: "daily", checkedAt: now,
  };
}
