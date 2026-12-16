/**
 * GPT-6.3 Astra 合集的 X 数据：搜索词换成 Astra 6.3，媒体解析、FXTwitter 补媒体、候选归一化直接用图片库的（图片 / GIF / 视频都能解析，
 * 只收视频在 daily.mjs 里筛）。搜索、作者回复、mp4 选择都在 ../../opus-prompts/lib/x.mjs（本机设 OPUS_TRANSPORT=curl）。
 */
import { paged } from "../../opus-prompts/lib/x.mjs";
export { normalize, fillMediaFromFx } from "../../image-prompts/lib/media.mjs";

/**
 * 搜索词：帖子里 GPT-6.3 Astra、Astra 6.3、GPT 6.3、Astra6.3、#GPT63Astra 几种写法都有。SEARCH_TERMS 可覆盖。
 * 单搜「Astra」噪音太大（Google 的 Project Astra、汽车、公司名），不搜。
 */
export const TERMS = process.env.SEARCH_TERMS || '"GPT-6.3" OR "GPT 6.3" OR "Astra 6.3" OR "6.3 Astra" OR "Astra6.3" OR "GPT6.3" OR "GPT63Astra"';
/**
 * 按发布时间窗口搜，搜不全就接着往前搜（不设条数上限，Jason 2026-12-16「不要设置限制 400」）。
 * X 的 Latest 搜索从新到旧返回，一次只翻得到两三百条：12-12 一整天的窗口只回来 18 点以后的 245 条，白天的全丢了。
 * 所以只要最早一条比窗口起点晚 20 分钟以上，就把终点挪到这一条，接着搜更早的那段，直到搜到起点，或者再往前一条都没有。
 * 不按条数判断全不全：12-14 往前接着搜时接口只回来 98 条就停了，最早一条在 11:20，凌晨那段还在后面。
 * 按 id 去重；最早时间不再往前走就停，防止接口异常时死循环。
 */
const query = (a, b, minFaves) =>
  `(${TERMS}) filter:media -filter:replies -filter:retweets min_faves:${minFaves} since_time:${Math.floor(a / 1000)} until_time:${Math.floor(b / 1000)}`;
export async function searchWindow({ from, to, minFaves, maxTweets }) {
  const out = new Map();
  let end = to, prevOldest = Infinity;
  for (let round = 0; round < 60 && out.size < maxTweets; round++) {
    const rows = await paged(query(from, end, minFaves), maxTweets - out.size, Math.ceil((maxTweets - out.size) / 10) + 5);
    for (const t of rows) if (t?.id && !out.has(t.id)) out.set(t.id, t);
    const oldest = Math.min(...rows.map((t) => Date.parse(t.createdAt)).filter(Number.isFinite));
    if (!rows.length || !(oldest < prevOldest) || oldest - from <= 20 * 60e3) break;
    if (round === 0) console.log(`  搜索一次没翻到窗口起点（${rows.length} 条，最早 ${new Date(oldest).toISOString().slice(0, 16)}Z），接着往前搜`);
    prevOldest = oldest;
    end = oldest + 1000; // 含边界那一秒，重复的按 id 去掉
  }
  return [...out.values()];
}
