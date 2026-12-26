/**
 * GPT-6.3 Astra 合集的配置：分类表、推理档位和对比对象识别。seeds.mjs、daily.mjs、assemble.mjs 共用。
 *
 * 和 Gemini 4 库一样收「模型写代码做出来的视觉作品」（Three.js / WebGL / Blender 脚本 / 网页 / 动效），
 * 另收它剪出来的视频（Astra 6.3 能直接看懂视频，创作者拿它剪实拍、录屏）。大多是和 Claude、Gemini 的同题对比，
 * 所以分类按作品题材分，另外记推理档位（作者在模型名旁边写了 xhigh、Max 才有）和对比对象。
 * 这是视频库：帖子要带视频或 GIF，只有截图的不收。
 */

export const LIBRARY = { id: "gpt-6-3-astra", name: "GPT-6.3 Astra", released: "2026-12-11T00:00:00Z" };

/** 题材分类（和 src/lib/astra-prompts-shared.ts 的 ASTRA_CATEGORIES、generate-astra-prompts.mjs 的 CATS 保持一致） */
export const CATEGORIES = ["scene3d", "physics", "mechanics", "game", "sim", "ui", "svg", "motion", "video"];

/** 推理档位（帖子里写在模型名旁边的）；没写的是空数组 */
export const EFFORTS = ["max", "xhigh", "high", "medium", "low"];

// 帖子里的写法：GPT-6.3 Astra、GPT 6.3 Astra、Astra 6.3、Astra6.3、6.3 Astra、#GPT63Astra。
// 只写「GPT-6.3」也算（OpenAI 的 6.3 只有 Astra），后面跟 Sol / Terra / mini / nano 的不算。
// 先用 NFKC 把「𝗚𝗣𝗧-𝟲.𝟯 𝗔𝘀𝘁𝗿𝗮」这种花体字还原成普通字母再认。
const ASTRA = /(?:\bgpt[\s-]?6\.3(?!\d)(?![\s-]*(?:sol|terra|mini|nano)\b)(?:[\s-]*astra\b)?|\bastra[\s-]?6\.3(?!\d)|\b6\.3[\s-]?astra\b|gpt-?63-?astra)/gi;
const norm = (text) => String(text || "").normalize("NFKC");

/** 作者本人文字里有没有说是 GPT-6.3 Astra（只看作者自己写的，不看引用的别人帖子） */
export const mentionsModel = (text) => new RegExp(ASTRA.source, "i").test(norm(text));

// 档位紧跟在模型名后面：「GPT-6.3 Astra (Max)」「Astra 6.3（xhigh）」「6.3 Astra xhigh@codex」「GPT-6.3 Astra(medium)」
const EFFORT_AFTER = /^\s*[([（]?\s*(max|x-?high|extra[\s-]?high|high|medium|med|low)\b/i;
const EFFORT_KEY = { max: "max", xhigh: "xhigh", extrahigh: "xhigh", high: "high", medium: "medium", med: "medium", low: "low" };
export function effortsOf(text) {
  const t = norm(text);
  const out = new Set();
  for (const m of t.matchAll(ASTRA)) {
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 24).match(EFFORT_AFTER);
    if (after) out.add(EFFORT_KEY[after[1].toLowerCase().replace(/[\s-]/g, "")]);
  }
  return EFFORTS.filter((k) => out.has(k));
}

/** 同一帖子里和 Astra 6.3 一起比的模型，按厂商归组。「gpt」是 OpenAI 的旧模型（GPT-6.2 Astra、GPT-6 Astra、GPT-5.x…） */
const RIVALS = [
  ["claude", /\b(?:claude|opus|sonnet|haiku|fable)\b/i],
  ["gemini", /\bgemini\b|\b4\s?(?:neon|carbon|argon|krypton|hydrogen)\b|\b(?:neon|carbon|argon|krypton|hydrogen)[\s-]?(?:x-?high|high|max|medium|low|pro)\b/i],
  ["gpt", /\bgpt[\s-]?6\.[0-2](?!\d)|\bastra[\s-]?6\.[0-2](?!\d)|\b6\.[0-2][\s-]?astra\b|\bgpt[\s-]?6(?![.\d])|\bastra[\s-]?6(?![.\d])|\bgpt[\s-]?5(?:\.\d)?(?!\d)|\bsol[\s-]?6|\bterra\b/i],
  ["kimi", /\bkimi\b/i],
  ["deepseek", /\bdeepseek\b/i],
  ["grok", /\bgrok\b/i],
  ["qwen", /\bqwen\b/i],
  ["minimax", /\bminimax\b/i],
  ["muse", /\bmuse\s?(?:wonder|spark)/i],
];
export const rivalsOf = (text) => RIVALS.filter(([, re]) => re.test(norm(text))).map(([k]) => k);

/** 这个库只收视频（含 GIF）作品 */
export const hasVideo = (media) => (media || []).some((m) => m.type === "video" || m.type === "gif");

/**
 * Jev 审核用语（../../opus-prompts/lib/jev.mjs）。键名和 Claude 库一致（阈值逻辑按键名算），只换说明文字：
 * 同题对比是这个库的主体；图片 / 视频模型直接出的片不是「代码做的」，归进 non_visual。
 */
export const JEV_PROFILE = {
  intro: "Posts on X that mention GPT-6.3 Astra (OpenAI's model released on December 11, 2026; also written Astra 6.3 or GPT 6.3) and have a video attached. The library collects things the model built in code (3D scenes, physics sims, games, websites, motion graphics) and videos it edited from real footage or screen recordings. Judge each post on its own.",
  kind: {
    own_work: "The poster shows something they had the AI build in code (3D scene, simulation, game, website, code-driven animation) or a video the AI edited for them, as a screen recording or the finished clip",
    own_comparison: "The poster gave the same prompt to GPT-6.3 Astra and other AI models themselves and shows the outputs side by side",
    repost: "The poster showcases somebody else's result (aggregator, fan or news account, 'someone made this', 'credit: @…')",
    tutorial_or_talk: "A tutorial, walkthrough, long review video, course promo, talking head, podcast or interview clip",
    news: "A launch announcement, official OpenAI demo, feature news, pricing, benchmark chart or leaderboard",
    commentary: "Commentary, opinion, a joke or meme, a reaction, or 'Astra' meaning something else (Google's Project Astra, a car, a company)",
    non_visual: "Media made directly by an image or video model (Sora, Veo, Seedance, Nano Banana…), a reading or recognition test with nothing built, or a non-visual tool where the video is just a screen demo of software",
  },
  prompt: {
    usable: "A self-contained instruction someone could paste to a coding model to get a comparable result",
    followup: "A follow-up message from the middle of a longer session (refers to earlier work: 'now add', 'continue', 'fix that')",
    fragment: "Only part of an instruction, cut off or clearly incomplete",
    commentary: "The creator's commentary, scores, timings or prices, not the instruction itself",
    for_other_model: "An instruction written for a different tool (an image or video generator), not the creator's instruction to the coding model",
    empty: "Has no real content about what to make ('have fun', 'make no mistakes', 'show off')",
    needs_attachment: "Meaningless without an attachment or reference the reader cannot see ('make a similar one', 'recreate it')",
  },
};

/** 官方和平台账号：发的是官方演示或平台推广，按收录标准不收 */
const PLATFORM_HANDLES = new Set(["openai", "openaidevs", "chatgptapp", "openainewsroom", "sama", "gdb", "lmarena_ai", "higgsfield_ai", "fal", "replicate", "openrouterai", "vercel", "github", "sumusgame"]);
export const isPlatformAccount = (handle) => PLATFORM_HANDLES.has(String(handle || "").toLowerCase());
