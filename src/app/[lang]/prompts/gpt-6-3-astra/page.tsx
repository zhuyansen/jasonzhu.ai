import type { Metadata } from "next";
import Link from "@/components/Link";
import SubscribeForm from "@/components/SubscribeForm";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import { getAstraLibrary, ASTRA_LIBRARY_PATH, coverOf, formatCount } from "@/lib/astra-prompts";
import { withSocialCards } from "@/lib/social";
import PromptsSubscribe from "../claude-opus-5-5/PromptsSubscribe";
import PostCopySubscribeToast from "../claude-opus-5-5/PostCopySubscribeToast";
import { heardFromProps } from "@/lib/frozen-pages";
import AstraLibraryClient from "./AstraLibraryClient";

// 第五个提示词库（2026-12-16），照抄 ../gemini-4/page.tsx。GitHub 公开合集 awesome-astra6-3-videos（名字 Jason 12-16 定）。
// 英文订阅框用 Claude 库那份（library="claude"，奖励是 Claude 库 Top 50）：给它加自己的来源要改 claude-opus-5-5/ 下的组件，
// 那个目录对应冻结页，等 2027-01-01 解冻再加 prompts-en-astra。
const SITE_URL = "https://jasonzhu.ai";
const PATH = ASTRA_LIBRARY_PATH.slice(1);
const FIRST_PAGE = 24;
const REPO = "https://github.com/zhuyansen/awesome-astra6-3-videos";

const copy = (isZh: boolean, n: number, withPrompt: number, threshold: number) => ({
  title: isZh ? "GPT-6.3 Astra 提示词合集：Astra 6.3 做的 3D、动画、游戏和剪辑视频，附原始提示词" : "GPT-6.3 Astra Prompts: 3D Scenes, Animation, Games and Video Edits Made with Astra 6.3",
  desc: isZh
    ? `收录 ${n} 个 X 创作者用 GPT-6.3 Astra（OpenAI 12 月 11 日发布，也叫 Astra 6.3）做的视频作品：写代码做的 3D 场景、动画、游戏，和它剪出来的视频，大多是和 Claude、Gemini 的同题对比，原帖播放均过 ${threshold.toLocaleString("en-US")}，点封面去 X 看原视频。${withPrompt ? `其中 ${withPrompt} 个附作者公开的提示词` : "作者公开的提示词"}，原文照录、注明出处，可直接复制。`
    : `${n} videos made with GPT-6.3 Astra (OpenAI's model released December 11, 2026, also called Astra 6.3) by creators on X: 3D scenes, animation and games it built in code, plus videos it edited, mostly same-prompt comparisons against Claude and Gemini, each with ${threshold.toLocaleString("en-US")}+ views; click a cover to watch it on X. ${withPrompt ? `${withPrompt} include the prompt the creator shared, kept verbatim with its source.` : "Prompts the creators share are kept verbatim with their source."}`,
});

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const lib = getAstraLibrary();
  const c = copy(lang === "zh", lib.cases.length, lib.withPrompt, lib.threshold);
  const cover = lib.cases[0] && coverOf(lib.cases[0].media[0]);
  return withSocialCards({
    title: c.title,
    description: c.desc,
    alternates: {
      canonical: `${SITE_URL}/${lang}/${PATH}`,
      languages: { zh: `${SITE_URL}/zh/${PATH}`, en: `${SITE_URL}/en/${PATH}`, "x-default": `${SITE_URL}/en/${PATH}` },
    },
    openGraph: { type: "website", title: c.title, description: c.desc, url: `${SITE_URL}/${lang}/${PATH}`, ...(cover ? { images: [{ url: cover }] } : {}) },
  }, rawLang);
}

export default async function AstraPromptsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const dict = await getDictionary(lang);
  const lib = getAstraLibrary();
  const cases = lib.cases;
  const c = copy(isZh, cases.length, lib.withPrompt, lib.threshold);
  const initial = cases.slice(0, FIRST_PAGE);
  const refDay = (lib.updatedAt || new Date(0).toISOString()).slice(0, 10);
  const recentStart = new Date(Date.parse(refDay + "T00:00:00Z") - 2 * 864e5).toISOString().slice(0, 10);
  const totalViews = cases.reduce((s, x) => s + x.stats.views, 0);
  const creators = new Set(cases.map((x) => x.author.handle)).size;
  const versus = cases.filter((x) => x.rivals.length).length;

  const faqs = isZh
    ? [
        ["这里收的是什么作品？", "创作者让 GPT-6.3 Astra 写代码（Three.js、WebGL、Blender 脚本、网页）做出来的 3D 场景、动画、游戏和物理模拟，以及让它剪辑实拍素材或录屏做成的视频。视频是代码运行时的录屏或剪好的成片，不是视频生成模型直接出的片。只收带视频的帖子。"],
        ["GPT-6.3 Astra 是什么？", "OpenAI 2026 年 12 月 11 日发布的模型，ChatGPT、Codex 和 API 里都能用，帖子里也写作 Astra 6.3、GPT 6.3。它是 Astra 系列里第一个能直接看懂音频和视频的，所以除了写代码做 3D 和动画，也有人拿它剪视频。xhigh、Max 是作者写的推理档位，本库照作者的写法标注，没写的不标。模型和档位以作者自述为准，本站没有逐条复现。"],
        ["为什么大多是对比？", `Astra 6.3 发布后，创作者最常做的是同一条提示词交给它和 Claude、Gemini 等模型各跑一遍，并排比效果、耗时和花费。${cases.length} 个作品里有 ${versus} 个是这类对比，可以按「对比」筛选看和哪个模型比的。`],
        ["每个作品都有提示词吗？", `没有。${lib.withPrompt ? `${cases.length} 个作品里有 ${lib.withPrompt} 个附提示词，` : ""}提示词只收作者本人公开的：原帖正文、作者自己的回复、回复里的截图或作者给的链接，原文照录。没公开提示词的作品也收录，方便看效果，卡片直接链到原帖。`],
        ["收录标准是什么？", `原帖播放不低于 ${lib.threshold.toLocaleString("en-US")}；视频是原帖自带的；作者自己写的帖子正文里说用了 GPT-6.3 Astra（只在引用别人帖子里提到的不算，Astra 6.3 只做了一小部分的也不算）。转发、官方演示、只有截图的不收。`],
        ["我是作者，想修改署名或下架怎么办？", "在 X 上私信 @GoSailGlobal 即可，会尽快处理。所有作品版权归原作者，收录不代表获得任何授权。"],
        ["数据可以拿去用吗？", `可以。全部作品的结构化数据（原帖链接、创作者、分类、推理档位、对比对象、播放量、提示词出处）开源在 GitHub：${REPO}，每天自动同步。`],
      ]
    : [
        ["What is collected here?", "Things creators had GPT-6.3 Astra build in code (Three.js, WebGL, Blender scripts, web pages): 3D scenes, animation, games and physics sims, plus videos it edited from real footage or screen recordings. The clips are screen recordings of the running code or the finished edit, not output from a video model. Only posts with a video are included."],
        ["What is GPT-6.3 Astra?", "OpenAI's model released on December 11, 2026, available in ChatGPT, Codex and the API; creators also write Astra 6.3 or GPT 6.3. It is the first Astra model that takes audio and video input directly, so besides building 3D scenes and animation in code, people use it to edit video. xhigh and Max are the reasoning efforts creators name, and each work is labeled the way its creator wrote it. Model and effort are as stated by the creator, not independently reproduced."],
        ["Why are most of these comparisons?", `Since Astra 6.3 came out, the most common post is one prompt run on it and on Claude, Gemini and others, side by side with time and cost. ${versus} of the ${cases.length} works are comparisons like this; use the Versus filter to pick the rival model.`],
        ["Does every work come with a prompt?", `No. ${lib.withPrompt ? `${lib.withPrompt} of the ${cases.length} works include a prompt. ` : ""}Prompts come only from the creator: the post itself, their own reply, a screenshot in a reply, or a link they shared, kept verbatim. Works without a published prompt are listed too and link straight to the original post.`],
        ["What gets included?", `The original post has ${lib.threshold.toLocaleString("en-US")}+ views, the video is attached to that post, and the creator's own text says it was made with GPT-6.3 Astra (a mention only inside a quoted post doesn't count, nor does Astra 6.3 doing a small part of the work). Reposts, official demos and screenshot-only posts are left out.`],
        ["I'm a creator and want my credit fixed or a work removed.", "Send a DM to @GoSailGlobal on X and it will be handled quickly. All works belong to their creators; listing them here does not imply any license."],
        ["Can I use the data?", `Yes. Structured data for every work (post link, creator, category, reasoning effort, rival models, views, prompt source) is open on GitHub at ${REPO} and synced daily.`],
      ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: c.title,
      description: c.desc,
      url: `${SITE_URL}/${lang}/${PATH}`,
      inLanguage: isZh ? "zh-CN" : "en",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: cases.length,
        itemListElement: cases.filter((x) => x.prompt).slice(0, 20).map((x, i) => ({
          "@type": "ListItem", position: i + 1, url: `${SITE_URL}/${lang}/${PATH}/${x.id}`, name: isZh ? x.title.zh : x.title.en,
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="text-xs text-gray-400 mb-6">
        <Link href={`/${lang}/prompts`} className="hover:text-gray-700">{isZh ? "提示词库" : "Prompt libraries"}</Link>
        <span className="mx-1.5">/</span>
        <span className="text-gray-600">GPT-6.3 Astra</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-3">{isZh ? "GPT-6.3 Astra 提示词合集" : "GPT-6.3 Astra Prompt Library"}</h1>
        <p className="text-gray-500 max-w-3xl leading-relaxed">{c.desc}</p>
        <div className="flex flex-wrap gap-6 mt-5 text-sm">
          {[
            [formatCount(cases.length, lang), isZh ? "个作品" : "works"],
            ...(lib.withPrompt ? [[formatCount(lib.withPrompt, lang), isZh ? "个带提示词" : "with prompts"]] : []),
            [formatCount(versus, lang), isZh ? "个同题对比" : "comparisons"],
            [formatCount(creators, lang), isZh ? "位创作者" : "creators"],
            [formatCount(totalViews, lang), isZh ? "总播放" : "total views"],
          ].map(([n, label]) => (
            <div key={label}><span className="text-xl font-bold text-gray-900">{n}</span> <span className="text-gray-500">{label}</span></div>
          ))}
        </div>
        {lib.updatedAt && (
          <p className="text-xs text-gray-400 mt-3">
            {isZh ? `更新于 ${lib.updatedAt.slice(0, 10)} · 播放量快照 ${(lib.statsCheckedAt || lib.updatedAt).slice(0, 10)}` : `Last update ${lib.updatedAt.slice(0, 10)} · view counts as of ${(lib.statsCheckedAt || lib.updatedAt).slice(0, 10)}`}
          </p>
        )}
      </header>

      {!isZh && (
        <div className="mb-6">
          <PromptsSubscribe lang={lang} compact where="library" library="claude" {...heardFromProps(`/${lang}/${PATH}`)} />
        </div>
      )}

      {cases.length ? (
        <AstraLibraryClient
          lang={lang} initial={initial} total={cases.length} withPrompt={lib.withPrompt}
          categoryCounts={lib.categoryCounts} effortCounts={lib.effortCounts} rivalCounts={lib.rivalCounts} recentStart={recentStart}
        />
      ) : (
        <p className="text-center text-gray-400 py-20">{isZh ? "首批作品整理中，很快上线。" : "The first works are being curated."}</p>
      )}

      <section className="mt-16 max-w-3xl">
        <h2 className="text-xl font-bold text-gray-900 mb-4">{isZh ? "常见问题" : "FAQ"}</h2>
        <div className="space-y-4">
          {faqs.map(([q, a]) => (
            <details key={q} className="rounded-xl border border-gray-100 p-4 group">
              <summary className="font-medium text-gray-900 cursor-pointer">{q}</summary>
              <p className="text-sm text-gray-600 leading-relaxed mt-2">{a}</p>
            </details>
          ))}
        </div>
        <p className="text-sm text-gray-500 mt-6">
          {isZh ? "也看看：" : "See also: "}
          <Link href={`/${lang}/prompts/claude-opus-5-5`} className="text-[var(--primary)] hover:underline">{isZh ? "Claude 5.5 提示词库" : "Claude 5.5 Prompt Library"}</Link>
          {" · "}
          <Link href={`/${lang}/prompts/gemini-4`} className="text-[var(--primary)] hover:underline">{isZh ? "Gemini 4 提示词合集" : "Gemini 4 Prompts"}</Link>
          {" · "}
          <Link href={`/${lang}/prompts/claude-animation`} className="text-[var(--primary)] hover:underline">{isZh ? "Claude 动画提示词库" : "Claude Animation Prompts"}</Link>
          {" · "}
          <a href={REPO} target="_blank" rel="noopener noreferrer" className="text-[var(--primary)] hover:underline">GitHub</a>
        </p>
      </section>

      <section className="mt-12 max-w-2xl">
        {isZh ? (
          <>
            <SubscribeForm source="gpt-6-3-astra" lang={lang} dict={dict} {...heardFromProps(`/${lang}/${PATH}`)} />
            <PostCopySubscribeToast lang="zh" library="claude" where="astra-library" />
          </>
        ) : (
          <PromptsSubscribe lang={lang} where="bottom" library="claude" {...heardFromProps(`/${lang}/${PATH}`)} />
        )}
      </section>
    </div>
  );
}
