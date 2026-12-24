/**
 * 五个提示词库的名单，给详情页底部的「其他提示词库」互链用（src/components/PromptLibraryLinks.tsx）。
 * 不引任何模块：tests/prompt-libraries.test.mjs 直接用 node 跑。顺序就是显示顺序，新库在前。
 * 加新库：这里加一行，再在它的详情页底部放 <PromptLibraryLinks current="…" />。
 */
export type PromptLibraryKey = "astra" | "claude" | "animation" | "images" | "gemini";
type Lang = "zh" | "en";

export const PROMPT_LIBRARIES: ReadonlyArray<{
  key: PromptLibraryKey;
  slug: string;
  name: Record<Lang, string>;
  desc: Record<Lang, string>;
}> = [
  {
    key: "astra",
    slug: "gpt-6-3-astra",
    name: { zh: "GPT-6.3 Astra", en: "GPT-6.3 Astra" },
    desc: { zh: "Astra 6.3 写代码做的 3D 场景、动画、游戏，和它剪出来的视频", en: "3D scenes, animation and games built in code by Astra 6.3, plus videos it edited" },
  },
  {
    key: "claude",
    slug: "claude-opus-5-5",
    name: { zh: "Claude 5.5", en: "Claude 5.5" },
    desc: { zh: "Opus 5.5、Sonnet 5.5 写代码做出来的视频、动效、3D 场景和游戏", en: "Video, motion graphics, 3D scenes and games built with code by Opus 5.5 and Sonnet 5.5" },
  },
  {
    key: "animation",
    slug: "claude-animation",
    name: { zh: "Claude 动画", en: "Claude Animation" },
    desc: { zh: "Claude 做的动效与宣传片、科普动画、卡通故事和 3D 动画，按类型分", en: "Motion graphics, animated explainers, cartoon stories and 3D animation made with Claude, sorted by type" },
  },
  {
    key: "images",
    slug: "chatgpt-images-2-6",
    name: { zh: "ChatGPT Images 2.6", en: "ChatGPT Images 2.6" },
    desc: { zh: "GIF、人像、海报、产品图和表情包，附作者的提示词", en: "GIFs, portraits, posters, product shots and stickers, with the creators' prompts" },
  },
  {
    key: "gemini",
    slug: "gemini-4",
    name: { zh: "Gemini 4", en: "Gemini 4" },
    desc: { zh: "Gemini 4 写代码做的 3D 场景、物理模拟、机械动画和游戏", en: "3D scenes, physics sims, machine cutaways and games built in code by Gemini 4" },
  },
];

/**
 * 除了 current 之外的库，各自的列表页链接。isFrozen 由调用方传（组件里传 isFrozenPath）：
 * 冻结中的列表页不出现，免得给 GEO 实验的目标页加站内入链；解冻后自动出现。
 */
export function otherPromptLibraries(
  current: PromptLibraryKey,
  lang: Lang,
  isFrozen: (path: string) => boolean = () => false
): Array<{ key: PromptLibraryKey; href: string; name: string; desc: string }> {
  return PROMPT_LIBRARIES.filter((l) => l.key !== current)
    .map((l) => ({ key: l.key, href: `/${lang}/prompts/${l.slug}`, name: l.name[lang], desc: l.desc[lang] }))
    .filter((l) => !isFrozen(l.href));
}
