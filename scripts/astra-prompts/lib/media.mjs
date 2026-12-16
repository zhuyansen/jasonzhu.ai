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
export const searchWindow = ({ from, to, minFaves, maxTweets }) =>
  paged(`(${TERMS}) filter:media -filter:replies -filter:retweets min_faves:${minFaves} since_time:${Math.floor(from / 1000)} until_time:${Math.floor(to / 1000)}`, maxTweets);
