/**
 * X 数据（搜索、作者回复）+ 归一化。本机设 OPUS_TRANSPORT=curl。
 *
 * 三通道容灾（2026-12-05 起）：
 * 1. 主通道：twitterapi.io 直连（TWITTERAPI_IO_KEY，每条 15 credits ≈ $0.00015）
 * 2. 备用 1：xdataapi.io 直连（XDATAAPI_IO_KEY，独立上游，每条 1 credit，空结果/失败免费；受 1 QPS 节流保护）
 * 3. 备用 2：AIsa tool router（AISA_API_KEY，底层同样是 twitterapi.io）
 * 设 X_PROVIDER=xdataapi 可临时将 xdataapi.io 切为优先通道。任一通道遇到余额不足（402）、鉴权失败（401/403）、
 * 限流或连续失败，自动在本次运行中无感降级到下一可用通道。
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const CURL = process.env.OPUS_TRANSPORT === "curl" || process.env.CLAUDE_TRANSPORT === "curl";
const KEY = process.env.TWITTERAPI_IO_KEY;
const XDATA_KEY = process.env.XDATAAPI_IO_KEY;
const AISA_KEY = process.env.AISA_API_KEY;
const X_PROVIDER = (process.env.X_PROVIDER || "").trim().toLowerCase();
const AISA_URL = `${(process.env.AISA_ROUTER_BASE_URL || "https://tools.aisa.one").replace(/\/+$/, "")}/v1/tool-router/aisa-batch-use`;
const XDATA_BASE = (process.env.XDATAAPI_BASE_URL || "https://api.xdataapi.io").replace(/\/+$/, "");
// twitterapi.io 的接口路径 → AIsa 上对应的工具
const AISA_TOOLS = { "/twitter/tweet/advanced_search": "get_twitter_tweet_advanced_search" };

/** 用量，三个通道分开记。*Down 记录通道未能命中的原因 */
export const cost = {
  direct: { tweets: 0 },
  xdata: { tweets: 0, credits: 0, balance: null },
  aisa: { tweets: 0, usd: 0 },
  directDown: "",
  xdataDown: "",
  aisaDown: "",
};
/** 运行摘要里的三行用量（三个提示词库共用） */
export const costRows = () => [
  `| X 数据：twitterapi.io 直连（主） | ${cost.direct.tweets} 条 ≈ ${(cost.direct.tweets * 15).toLocaleString("en-US")} credits${cost.directDown ? `（异常：${cost.directDown.slice(0, 100)}）` : ""} |`,
  `| X 数据：xdataapi.io（备 1） | ${cost.xdata.tweets} 条 · ${cost.xdata.credits.toLocaleString("en-US")} credits${cost.xdata.balance !== null ? `（剩 ${cost.xdata.balance.toLocaleString("en-US")}）` : ""}${cost.xdataDown ? `（异常：${cost.xdataDown.slice(0, 100)}）` : ""} |`,
  `| X 数据：AIsa（备 2） | ${cost.aisa.tweets} 条 · $${cost.aisa.usd.toFixed(4)}${cost.aisaDown ? `（异常：${cost.aisaDown.slice(0, 100)}）` : ""} |`,
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 401 / 402 / 403：key 不对、余额不足、没权限，重试没用（twitterapi.io / xdataapi.io 遇到 402 均应停用）
const fatal = (status) => status === 401 || status === 402 || status === 403;
const fail = (msg, status) => Object.assign(new Error(msg), { fatal: fatal(status) });
// 报错原文取出人话：twitterapi.io 是 {"error":"Unauthorized","message":"Credits is not enough…"}，
// AIsa 常在 message 里再套一段 JSON（{"message":"{\"code\":…,\"error\":\"…\"}"}）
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

/** 发一个请求，返回 { status, text }。key 只放在请求头里：curl 模式从 stdin 传配置，不进命令行（execFile 失败时命令行会被写进报错） */
async function http(url, { header, body }) {
  if (CURL) {
    const args = ["-sS", "-m", "60", "-K", "-", "-w", "\n%{http_code}"];
    if (body) args.push("-X", "POST", "-H", "Content-Type: application/json", "--data-binary", body);
    const p = run("curl", [...args, url], { maxBuffer: 64e6 });
    p.child.stdin.end(`header = "${header}"\n`);
    let out;
    try { ({ stdout: out } = await p); } catch (e) { throw new Error(`curl failed (exit ${e.code ?? "?"}): ${String(e.stderr || "").trim().slice(0, 160)}`); }
    const i = out.lastIndexOf("\n");
    return { status: Number(out.slice(i + 1)), text: out.slice(0, i) };
  }
  const i = header.indexOf(": ");
  const headers = { [header.slice(0, i)]: header.slice(i + 2), ...(body ? { "Content-Type": "application/json" } : {}) };
  const r = await fetch(url, { method: body ? "POST" : "GET", headers, body, signal: AbortSignal.timeout(60000) });
  return { status: r.status, text: await r.text() };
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
          variants: m.url ? [{ url: m.url, bitrate: 0, content_type: "video/mp4" }] : [],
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
const XDATA_MIN_INTERVAL_MS = 1100; // 当前 key rate_limit_qps=1，保守留 1.1s 间隔防 429

/** xdataapi.io 直连（GET /v1/tweets/search） */
async function viaXData(pathname, params) {
  if (pathname !== "/twitter/tweet/advanced_search") {
    throw fail(`xdataapi.io 暂未映射路径 ${pathname}`, 400);
  }
  const q = new URLSearchParams({
    q: params.query,
    product: params.queryType || "Latest",
    count: String(params.count || 50),
    ...(params.cursor ? { cursor: params.cursor } : {}),
  });
  const url = `${XDATA_BASE}/v1/tweets/search?${q}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const wait = XDATA_MIN_INTERVAL_MS - (Date.now() - lastXDataAt);
      if (wait > 0) await sleep(wait);
      lastXDataAt = Date.now();
      const { status, text } = await http(url, { header: `x-api-key: ${XDATA_KEY}` });
      if (status !== 200) throw fail(`HTTP ${status}：${reason(text)}`, status);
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
    } catch (e) { if (e.fatal || attempt >= 3) throw e; await sleep(2000 * attempt); }
  }
}

/** AIsa tool router：一次调一个工具，data 就是 twitterapi.io 原样的返回 */
async function viaAisa(tool, params) {
  const body = JSON.stringify({ calls: [{ call_id: "x", tool, arguments: params }] });
  for (let attempt = 1; ; attempt++) {
    try {
      const { status, text } = await http(AISA_URL, { header: `Authorization: Bearer ${AISA_KEY}`, body });
      if (status !== 200) throw fail(`HTTP ${status}：${reason(text)}`, status);
      const r = JSON.parse(text).results?.[0];
      if (!r?.successful || !Array.isArray(r.data?.tweets)) {
        throw fail(`HTTP ${r?.upstream_status ?? "?"}：${reason(r?.error ?? r?.data ?? r ?? text)}`, r?.upstream_status);
      }
      cost.aisa.tweets += r.data.tweets.length;
      cost.aisa.usd += (r.customer_cost_micros_usd || 0) / 1e6;
      return r.data;
    } catch (e) { if (e.fatal || attempt >= 3) throw e; await sleep(2000 * attempt); }
  }
}

async function viaDirect(pathname, params) {
  const url = `https://api.twitterapi.io${pathname}?${new URLSearchParams(params)}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const { status, text } = await http(url, { header: `X-API-Key: ${KEY}` });
      if (status !== 200) throw fail(`HTTP ${status}：${reason(text)}`, status);
      const j = JSON.parse(text);
      if (Array.isArray(j.tweets)) cost.direct.tweets += j.tweets.length;
      return j;
    } catch (e) {
      // 翻页深的时候常连着返回几次 503「This search couldn't be completed right now. Please retry in a few seconds. You were not charged.」
      // （2026-12-16 Astra 库补跑）。原来 3 次、共等约 6 秒就放弃，整次运行里这个主通道就不再用了，备用通道又不可用时整窗失败。
      // 现在最多 6 次，等 3、6、12、24、30 秒（共约 75 秒）；401/402/403 照旧不重试。
      if (e.fatal || attempt >= 6) throw e;
      await sleep(Math.min(3000 * 2 ** (attempt - 1), 30000));
    }
  }
}

async function api(pathname, params) {
  const tool = AISA_TOOLS[pathname];
  const order = X_PROVIDER === "xdataapi" ? ["xdata", "direct", "aisa"] : ["direct", "xdata", "aisa"];
  const providers = {
    direct: {
      label: "twitterapi.io 直连",
      ready: () => Boolean(KEY),
      missing: "没配 TWITTERAPI_IO_KEY",
      downKey: "directDown",
      call: (p) => viaDirect(pathname, p),
    },
    xdata: {
      label: "xdataapi.io",
      ready: () => Boolean(XDATA_KEY && pathname === "/twitter/tweet/advanced_search"),
      missing: "没配 XDATAAPI_IO_KEY",
      downKey: "xdataDown",
      call: (p) => viaXData(pathname, p),
    },
    aisa: {
      label: "AIsa",
      ready: () => Boolean(AISA_KEY && tool),
      missing: "没配 AISA_API_KEY",
      downKey: "aisaDown",
      call: (p) => viaAisa(tool, p),
    },
  };

  let switched = false;
  for (const name of order) {
    const pv = providers[name];
    if (!pv.ready()) {
      cost[pv.downKey] ||= pv.missing;
      continue;
    }
    if (cost[pv.downKey]) continue;
    // 若翻页中途切换了通道，丢弃上一通道的 cursor（不同上游的 cursor 不互通）
    const reqParams = switched && params.cursor ? { ...params, cursor: undefined } : params;
    if (reqParams.cursor === undefined) delete reqParams.cursor;
    try {
      const res = await pv.call(reqParams);
      return { ...res, _provider: name };
    } catch (e) {
      cost[pv.downKey] = String(e.message).slice(0, 200);
      switched = true;
      console.log(`::warning::X 数据：${pv.label} 出错（${cost[pv.downKey].slice(0, 120)}），尝试下一备用通道`);
    }
  }
  throw new Error(
    `全部 X 数据通道均不可用（twitterapi.io: ${cost.directDown || "未知"}；xdataapi.io: ${cost.xdataDown || "未知"}；AIsa: ${cost.aisaDown || "未知"}）`
  );
}

export async function paged(query, maxTweets, maxPages = 25) {
  const out = [];
  const seenIds = new Set();
  let cursor = "";
  let prevProvider = "";
  for (let p = 0; p < maxPages && out.length < maxTweets; p++) {
    const j = await api("/twitter/tweet/advanced_search", { query, queryType: "Latest", ...(cursor ? { cursor } : {}) });
    // 接口出错（限流、余额、参数）时返回的 JSON 没有 tweets 数组。以前把它当成「0 条」静默继续，
    // 调用方会照常推进时间窗口，那段时间就被永久跳过了（2026-09-30 差点发生）。
    if (!Array.isArray(j.tweets)) throw new Error(`search API error: ${JSON.stringify(j).slice(0, 200)}`);
    if (prevProvider && j._provider && j._provider !== prevProvider) cursor = "";
    prevProvider = j._provider || prevProvider;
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
