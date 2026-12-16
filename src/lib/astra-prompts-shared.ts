/**
 * GPT-6.3 Astra 合集：类型、分类、推理档位、对比对象。不导入数据，客户端组件可以放心引用。
 * 数据访问在 astra-prompts.ts（导入整份 JSON，只能在服务端组件里用）。
 * 媒体结构和 ChatGPT Images 2.6 库相同（media[]），页面复用它的 CaseMedia。照抄 gemini-prompts-shared.ts。
 */
import type { OpusPromptMeta } from "./opus-prompts-shared";
import type { ImageMedia } from "./image-prompts-shared";

export { formatCount } from "./opus-prompts-shared";
export { coverOf, pbsSized } from "./image-prompts-shared";

export const ASTRA_LIBRARY_PATH = "/prompts/gpt-6-3-astra";

// 三处一起改：scripts/astra-prompts/lib/profile.mjs、scripts/generate-astra-prompts.mjs、这里
export type AstraCategory = "scene3d" | "physics" | "mechanics" | "game" | "sim" | "ui" | "svg" | "motion" | "video";
export type AstraEffort = "max" | "xhigh" | "high" | "medium" | "low";
export type AstraRival = "claude" | "gemini" | "gpt" | "kimi" | "deepseek" | "grok" | "qwen" | "minimax" | "muse";

export interface AstraCaseSlim {
  id: string;
  url: string;
  author: { handle: string; name: string };
  postedAt: string;
  /** 收录日期 YYYY-MM-DD（第一次进库；种子沿用它进 Claude 库 / Gemini 库的日期） */
  addedAt?: string;
  lang: string;
  /** 作者在模型名旁边写的推理档位（xhigh、Max…）；没写的是空数组 */
  efforts: AstraEffort[];
  /** 同一帖子里一起比的模型（按厂商归组），不是对比帖就是空的 */
  rivals: AstraRival[];
  category: AstraCategory;
  title: { zh: string; en: string };
  prompt: OpusPromptMeta | null;
  group: { key: string; size: number } | null;
  referenceAssets: boolean;
  tools: string[];
  stats: { views: number; likes: number; replies: number; bookmarks: number };
  media: ImageMedia[];
}

export interface AstraLibrary {
  library: string;
  model: string;
  released: string | null;
  threshold: number;
  updatedAt: string | null;
  statsCheckedAt: string | null;
  distinctPrompts: number;
  withPrompt: number;
  categoryCounts: Record<AstraCategory, number>;
  effortCounts: Record<AstraEffort, number>;
  rivalCounts: Record<AstraRival, number>;
  cases: AstraCaseSlim[];
}

export const ASTRA_CATEGORIES: { key: AstraCategory; zh: string; en: string; icon: string }[] = [
  { key: "scene3d", zh: "3D 场景", en: "3D scenes", icon: "🌍" },
  { key: "motion", zh: "动画与动效", en: "Animation & motion", icon: "🎬" },
  { key: "video", zh: "视频剪辑", en: "Video editing", icon: "✂️" },
  { key: "game", zh: "游戏", en: "Games", icon: "🎮" },
  { key: "physics", zh: "物理与材质", en: "Physics & materials", icon: "🧪" },
  { key: "mechanics", zh: "机械原理", en: "Machines & cutaways", icon: "⚙️" },
  { key: "sim", zh: "模拟系统", en: "Simulations", icon: "🛰️" },
  { key: "ui", zh: "网页与界面", en: "Websites & UI", icon: "🖥️" },
  { key: "svg", zh: "矢量绘图", en: "Vector drawings", icon: "✏️" },
];

export const ASTRA_EFFORTS: { key: AstraEffort; label: string }[] = [
  { key: "max", label: "Max" },
  { key: "xhigh", label: "xhigh" },
  { key: "high", label: "high" },
  { key: "medium", label: "medium" },
  { key: "low", label: "low" },
];

export const ASTRA_RIVALS: { key: AstraRival; label: string }[] = [
  { key: "claude", label: "Claude" },
  { key: "gemini", label: "Gemini" },
  { key: "gpt", label: "GPT-6.2 / GPT-6" },
  { key: "deepseek", label: "DeepSeek" },
  { key: "grok", label: "Grok" },
  { key: "kimi", label: "Kimi" },
  { key: "muse", label: "Meta Muse" },
  { key: "minimax", label: "MiniMax" },
  { key: "qwen", label: "Qwen" },
];

export const ASTRA_NAME = "GPT-6.3 Astra";

export const astraCategoryLabel = (key: string, lang: string) => {
  const c = ASTRA_CATEGORIES.find((x) => x.key === key);
  return c ? (lang === "en" ? c.en : c.zh) : key;
};

/** 卡片和详情页上的模型名：「GPT-6.3 Astra」，作者写了档位的是「GPT-6.3 Astra · xhigh」 */
export const astraModelLabel = (effort?: AstraEffort) =>
  effort ? `${ASTRA_NAME} · ${ASTRA_EFFORTS.find((e) => e.key === effort)?.label || effort}` : ASTRA_NAME;

/** 有提示词的作品才有站内详情页；没有的卡片直接链到原帖（不产生 noindex 页面） */
export const astraCaseHref = (c: Pick<AstraCaseSlim, "id" | "url" | "prompt">, lang: string) =>
  c.prompt ? `/${lang}${ASTRA_LIBRARY_PATH}/${c.id}` : c.url;
