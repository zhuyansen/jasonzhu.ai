import "server-only";
import crypto from "node:crypto";
import { getSupabase } from "@/lib/supabase";

/**
 * 会员内容（增长视频课、闭门讨论会）。仓库是公开的，所以逐字稿、纪要和视频编号都不进仓库：
 * - 数据放 Supabase 私有存储桶 members-content，只有 service key 读得到；
 *   由 scripts/publish-members-content.mjs 从本机 ~/content/jasonzhu-members/ 发布。
 * - 视频在 Cloudflare Stream，开了 requireSignedURLs，要用这里签出来的限时链接才能播。
 *
 * 这里只管取数据和签名，不判断身份：调用前必须先用 isPaidRole 确认是会员。
 */
const BUCKET = "members-content";
const STREAM_HOST = "https://customer-cnda9ycjoid8ngxv.cloudflarestream.com";
/** 最长一场 84 分钟，12 小时够看完也够隔一会儿接着看；过期后刷新页面就有新的 */
const TOKEN_TTL_SECONDS = 12 * 60 * 60;
const CACHE_TTL_MS = 5 * 60 * 1000;

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

interface StoredEpisode {
  order: number;
  slug: string;
  title: string;
  uid: string | null;
  durationSeconds: number | null;
  transcript: TranscriptSegment[];
}

interface StoredSession {
  slug: string;
  date: string;
  topic: string;
  title: string;
  uid: string | null;
  durationSeconds: number | null;
  hasTranscript: boolean;
  hasSummary: boolean;
  /** 逐字稿 + 纪要在桶里的路径（中文 slug 不能当存储路径） */
  file: string | null;
}

interface PlayerUrls {
  iframeUrl: string | null;
  thumbnailUrl: string | null;
}

export type Episode = Omit<StoredEpisode, "uid"> & PlayerUrls;
export type SessionMeta = Omit<StoredSession, "uid" | "file"> & PlayerUrls;

const cache = new Map<string, { at: number; data: unknown }>();

async function readJson<T>(file: string): Promise<T> {
  const hit = cache.get(file);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data as T;
  const { data, error } = await getSupabase().storage.from(BUCKET).download(file);
  if (error || !data) throw new Error(`[members-content] 读不到 ${file}: ${error?.message ?? "空文件"}`);
  const parsed = JSON.parse(await data.text()) as T;
  cache.set(file, { at: Date.now(), data: parsed });
  return parsed;
}

function signStreamToken(uid: string): string | null {
  const kid = process.env.CLOUDFLARE_STREAM_KEY_ID;
  const jwk = process.env.CLOUDFLARE_STREAM_KEY_JWK;
  if (!kid || !jwk) {
    console.error("[members-content] 缺 CLOUDFLARE_STREAM_KEY_ID / CLOUDFLARE_STREAM_KEY_JWK，视频放不出来");
    return null;
  }
  const key = crypto.createPrivateKey({
    key: JSON.parse(Buffer.from(jwk, "base64").toString("utf-8")),
    format: "jwk",
  });
  const encode = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${encode({ alg: "RS256", kid })}.${encode({
    sub: uid,
    kid,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  })}`;
  return `${body}.${crypto.sign("RSA-SHA256", Buffer.from(body), key).toString("base64url")}`;
}

function playerUrls(uid: string | null): PlayerUrls {
  const token = uid ? signStreamToken(uid) : null;
  return {
    iframeUrl: token ? `${STREAM_HOST}/${token}/iframe` : null,
    thumbnailUrl: token ? `${STREAM_HOST}/${token}/thumbnails/thumbnail.jpg` : null,
  };
}

export async function getCourseEpisodes(): Promise<Episode[]> {
  const { episodes } = await readJson<{ episodes: StoredEpisode[] }>("course.json");
  return episodes.map(({ uid, ...ep }) => ({ ...ep, ...playerUrls(uid) }));
}

export async function getSessions(): Promise<SessionMeta[]> {
  const { sessions } = await readJson<{ sessions: StoredSession[] }>("sessions.json");
  return sessions.map(({ slug, date, topic, title, uid, durationSeconds, hasTranscript, hasSummary }) => ({
    slug,
    date,
    topic,
    title,
    durationSeconds,
    hasTranscript,
    hasSummary,
    ...playerUrls(uid),
  }));
}

/** 没有这一场，或这一场没有逐字稿和纪要时返回 null */
export async function getSessionTranscript(
  slug: string
): Promise<{ transcript: TranscriptSegment[]; summary: string } | null> {
  const { sessions } = await readJson<{ sessions: StoredSession[] }>("sessions.json");
  const file = sessions.find((s) => s.slug === slug)?.file;
  return file ? readJson(file) : null;
}
