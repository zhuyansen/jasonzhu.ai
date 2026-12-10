import data from "@/content/opus-prompts/noindex.json";
import { canonicalWorkId, makeNoindexLookup, type NoindexLists, type PromptLibrary } from "./prompt-indexing-rules";

/**
 * 提示词库详情页收不收录，只看这一个文件。详情页的 metadata 和 sitemap 都从这里引。
 *
 * 名单在 src/content/opus-prompts/noindex.json，由 ops/analytics/prompt_noindex.py 按 Search Console
 *「按页面」的点击生成：作品收进库里满 28 天、检查窗口内中英两个网址合计 0 点击，才进名单。
 * 不在名单里的一律可收录，包括新收录的作品。不要在这里另加白名单：2026-12-04 改成过只留 20 个作品的白名单，
 * 点击最高的详情页也被设成了 noindex（12-10 改回）。
 */
export type { PromptLibrary };

export const isPromptNoindexed = makeNoindexLookup((data as { libraries: NoindexLists }).libraries);

export const NOINDEX_ROBOTS = { index: false, follow: true } as const;

/** Claude 5.5 库详情页的 canonical 作品 id（同款提示词分组的规则见 prompt-indexing-rules.ts 的 canonicalWorkId）。 */
export function opusCanonicalId(
  work: { id: string; group?: { key: string } | null },
  hasDetailPage: (id: string) => boolean,
): string {
  return canonicalWorkId(work, (id) => isPromptNoindexed("claude-opus-5-5", id), hasDetailPage);
}
