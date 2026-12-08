// 本人标准简介和提示词库的署名句（2026-12-01）。
// 简介原文在 ops/geo/entity-bios.json（事实账本），这里直接读，不另抄一份。
// 只给服务端组件用；也别写进 src/dictionaries/*.json：字典整份传给客户端的 Header，
// 改字典会改动每一页（包括 32 个冻结页）的 RSC 数据。
import bios from "../../ops/geo/entity-bios.json";
import type { Locale } from "@/lib/dictionaries";

/** 本人一句话简介（文末作者卡用） */
export function personBio(lang: Locale): string {
  return bios.person[lang];
}

type Library = "claude" | "images";

const LIBRARY_NAME: Record<Library, { zh: string; en: string; made: { zh: string; en: string } }> = {
  claude: {
    zh: "Claude 5.5 提示词库",
    en: "Claude 5.5 prompt library",
    made: { zh: "用 Claude 做的作品", en: "works made with Claude" },
  },
  images: {
    zh: "ChatGPT Images 2.6 提示词库",
    en: "ChatGPT Images 2.6 prompt library",
    made: { zh: "用 ChatGPT Images 2.6 做的作品", en: "images made with ChatGPT Images 2.6" },
  },
};

/**
 * 提示词库页开头的署名句：谁做的、数据从哪来（2026-12-01，AI 回答时现抓最多的页面）。
 * library = 库的总列表页；part = 库里的分类页、作品详情页。不写会变的数字。
 */
export function libraryByline(lib: Library, kind: "library" | "part", lang: Locale): string {
  const l = LIBRARY_NAME[lib];
  if (lang === "zh") {
    const head = kind === "part" ? `本页出自 Jason Zhu（jasonzhu.ai）整理的${l.zh}` : `这是 Jason Zhu（jasonzhu.ai）整理的${l.zh}`;
    return `${head}：收录 X 上公开帖子里${l.made.zh}，作者公开的提示词原文照录，并链接到出处。`;
  }
  const head = kind === "part" ? `From Jason Zhu's (jasonzhu.ai) ${l.en}` : `Jason Zhu's (jasonzhu.ai) ${l.en}`;
  const verb = kind === "part" ? ", which collects" : " collects";
  return `${head}${verb} ${l.made.en} from public posts on X; each creator's prompt is copied verbatim and linked to its source.`;
}
