import type { Metadata } from "next";
import Link from "@/components/Link";
import type { Locale } from "@/lib/dictionaries";
import { getOpusLibrary, formatCount } from "@/lib/opus-prompts";
import { getImageLibrary, IMAGE_LIBRARY_PATH, coverOf } from "@/lib/image-prompts";
import { getGeminiLibrary, GEMINI_LIBRARY_PATH } from "@/lib/gemini-prompts";
import { getAnimationLibrary, ANIMATION_LIBRARY_PATH } from "@/lib/animation-prompts";
import { getAstraLibrary, ASTRA_LIBRARY_PATH } from "@/lib/astra-prompts";
import { withSocialCards } from "@/lib/social";

const SITE_URL = "https://jasonzhu.ai";

// 提示词库总览（2026-11-05 有了第二个库之后建；以前 /prompts 直接跳 Claude 库）
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const title = isZh ? "AI 提示词库：Claude 5.5、Gemini 4 作品与 ChatGPT Images 2.6 图片提示词" : "AI Prompt Libraries: Claude 5.5 and Gemini 4 Works, ChatGPT Images 2.6 Prompts";
  const description = isZh
    ? "X 上创作者公开的 AI 作品和原始提示词，原文照录、注明出处：Claude 5.5 做的视频、动效、3D 和游戏，Gemini 4 写代码做的 3D、物理模拟和同题对比，ChatGPT Images 2.6 做的 GIF、人像、海报和表情包。"
    : "AI works and the original prompts creators shared on X, verbatim with sources: video, motion, 3D and games made with Claude 5.5, 3D scenes, physics sims and head-to-head comparisons built by Gemini 4, and GIFs, portraits, posters and stickers made with ChatGPT Images 2.6.";
  return withSocialCards({
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${lang}/prompts`,
      languages: { zh: `${SITE_URL}/zh/prompts`, en: `${SITE_URL}/en/prompts`, "x-default": `${SITE_URL}/en/prompts` },
    },
  }, rawLang);
}

export default async function PromptsIndexPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const opus = getOpusLibrary();
  const images = getImageLibrary();
  const gemini = getGeminiLibrary();
  const animation = getAnimationLibrary();
  const astra = getAstraLibrary();
  const libraries = [
    {
      // 2026-12-16：第五个库，OpenAI 12-11 发布的 GPT-6.3 Astra，种子来自 Claude 库和 Gemini 库，之后每天收录
      href: `/${lang}${ASTRA_LIBRARY_PATH}`,
      name: "GPT-6.3 Astra",
      badge: "New",
      desc: isZh ? "Astra 6.3 写代码做的 3D 场景、动画、游戏，和它剪出来的视频。OpenAI 12 月 11 日发布，大多是和 Claude、Gemini 的同题对比。" : "3D scenes, animation and games built in code by Astra 6.3, plus videos it edited. Released by OpenAI on December 11, mostly same-prompt comparisons against Claude and Gemini.",
      works: astra.cases.length,
      prompts: astra.withPrompt,
      cover: astra.cases[0] ? coverOf(astra.cases[0].media[0]) : null,
    },
    {
      href: `/${lang}${IMAGE_LIBRARY_PATH}`,
      name: "ChatGPT Images 2.6",
      badge: "New",
      desc: isZh ? "GIF、人像、海报、产品图、表情包。OpenAI 11 月 4 日发布的图像模型，发布当天起每天收录。" : "GIFs, portraits, posters, product shots and stickers from OpenAI's image model released on November 4, collected daily since launch.",
      works: images.cases.length,
      prompts: images.withPrompt,
      cover: images.cases[0] ? coverOf(images.cases[0].media[0]) : null,
    },
    {
      href: `/${lang}/prompts/claude-opus-5-5`,
      name: "Claude 5.5",
      badge: null,
      desc: isZh ? "Opus 5.5、Sonnet 5.5、Haiku 5.5、Fable 5.5 写代码做出来的视频、动效、3D 场景和游戏，每个作品都附 X 原帖链接。" : "Video, motion graphics, 3D scenes and games built with code by Opus 5.5, Sonnet 5.5, Haiku 5.5 and Fable 5.5, each linked to its original post on X.",
      works: opus.cases.length,
      prompts: opus.withPrompt,
      cover: opus.cases[0]?.video.poster || null,
    },
    {
      href: `/${lang}${GEMINI_LIBRARY_PATH}`,
      name: "Gemini 4",
      badge: "New",
      desc: isZh ? "Gemini 4（Argon、Carbon）写代码做的 3D 场景、物理模拟、机械动画和游戏，大多是和 Claude、GPT 的同题对比。" : "3D scenes, physics sims, machine cutaways and games built in code by Gemini 4 (Argon, Carbon), mostly same-prompt comparisons against Claude and GPT.",
      works: gemini.cases.length,
      prompts: gemini.withPrompt,
      cover: gemini.cases[0] ? coverOf(gemini.cases[0].media[0]) : null,
    },
    {
      // 2026-11-21：从 Claude 库里挑出来的动画作品，按动画类型分
      href: `/${lang}${ANIMATION_LIBRARY_PATH}`,
      name: isZh ? "Claude 动画" : "Claude Animation",
      badge: "New",
      desc: isZh ? "Claude 做的动效与宣传片、科普动画、卡通故事、3D 动画和网页动效，按动画类型分，附作者的原始提示词。" : "Motion graphics, animated explainers, cartoon stories, 3D animation and UI motion made with Claude, sorted by type, with the creators' prompts.",
      works: animation.cases.length,
      prompts: animation.withPrompt,
      cover: animation.cases[0] ? coverOf(animation.cases[0].media[0]) : null,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-3">{isZh ? "AI 提示词库" : "AI Prompt Libraries"}</h1>
      <p className="text-gray-500 max-w-2xl mb-10 leading-relaxed">
        {isZh
          ? "收录 X 上播放或浏览过 5000 的作品和创作者本人公开的提示词，原文照录、注明出处，每天自动更新。"
          : "Works with 5,000+ views on X and the prompts their creators shared, verbatim with sources, updated daily."}
      </p>
      <div className="grid sm:grid-cols-2 gap-6">
        {libraries.map((l) => (
          <Link key={l.href} href={l.href} className="group rounded-2xl border border-gray-100 overflow-hidden bg-white shadow-sm hover:shadow-lg transition-shadow">
            <div className="relative aspect-[16/10] bg-gray-100">
              {/* eslint-disable-next-line @next/next/no-img-element -- X 的图片 CDN 外链 */}
              {l.cover && <img src={l.cover} alt={l.name} loading="eager" decoding="async" className="absolute inset-0 w-full h-full object-cover" />}
              {l.badge && <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-red-500 text-white text-xs font-bold">{l.badge}</span>}
            </div>
            <div className="p-5">
              <h2 className="text-xl font-bold text-gray-900 group-hover:text-[var(--primary)]">{l.name}</h2>
              <p className="text-sm text-gray-500 mt-2 leading-relaxed">{l.desc}</p>
              <p className="text-sm text-gray-700 mt-4">
                <span className="font-semibold">{formatCount(l.works, lang)}</span> {isZh ? "个作品" : "works"}
                {l.prompts > 0 && (
                  <>
                    {" · "}
                    <span className="font-semibold">{formatCount(l.prompts, lang)}</span> {isZh ? "个带提示词" : "with prompts"}
                  </>
                )}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
