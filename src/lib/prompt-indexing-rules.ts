/**
 * 提示词库详情页收录规则里的纯函数。不读文件、不引别的模块，tests/prompt-indexing.test.mjs 直接跑它。
 * 名单绑在 prompt-indexing.ts；页面和 sitemap 都从那边引，不要直接引这个文件。
 */
// gpt-6-3-astra（2026-12-16）还不在 noindex.json 里（名单 2027-01 中旬以后才重算），没有名单 = 全部可收录
export type PromptLibrary = "claude-opus-5-5" | "chatgpt-images-2-6" | "gemini-4" | "claude-animation" | "gpt-6-3-astra";

/** noindex.json 的 libraries：库 → 不收录的作品 id */
export type NoindexLists = Record<string, { noindex: string[] }>;

// Claude 动画库详情页的 canonical 指向 Claude 5.5 库的同一个 id，所以跟着 Claude 5.5 库的名单走：
// 那页不收录时，这页也不收录，免得 canonical 指向一个 noindex 页、Google 反过来把动画库那页收进去。
const listKey = (library: PromptLibrary) => (library === "claude-animation" ? "claude-opus-5-5" : library);

/** 作品在名单里才是 noindex。不在名单里的一律可收录，新收录的作品也是。 */
export function makeNoindexLookup(lists: NoindexLists) {
  const sets = new Map(Object.entries(lists).map(([library, entry]) => [library, new Set(entry.noindex)]));
  return (library: PromptLibrary, id: string): boolean => sets.get(listKey(library))?.has(id) ?? false;
}

/**
 * Claude 库同款提示词分组里，一个作品的 canonical 该指向谁。
 * 非主案例只有在自己和主案例都可收录、主案例也有详情页时才指向主案例；其余情况指向自己。
 * canonical 指向一个 noindex 页，等于同时说「合并到那页」和「那页不要」。
 */
export function canonicalWorkId(
  work: { id: string; group?: { key: string } | null },
  isNoindexed: (id: string) => boolean,
  hasDetailPage: (id: string) => boolean,
): string {
  const key = work.group?.key;
  if (!key || key === work.id) return work.id;
  if (isNoindexed(work.id) || isNoindexed(key) || !hasDetailPage(key)) return work.id;
  return key;
}
