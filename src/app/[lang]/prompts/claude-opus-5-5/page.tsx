import type { Metadata } from "next";
import Link from "@/components/Link";
import type { Locale } from "@/lib/dictionaries";
import { OPUS_CATEGORIES, getOpusLibrary } from "@/lib/opus-prompts";
import PromptsSubscribe from "./PromptsSubscribe";
import PostCopySubscribeToast from "./PostCopySubscribeToast";
import { heardFromProps, isFrozenPath } from "@/lib/frozen-pages";
import { libraryByline } from "@/lib/bio";
import { PERSON_ID } from "@/lib/profiles";
import PromptLibraryClient from "./PromptLibraryClient";
import InsightsSection from "./InsightsSection";
import { computeInsights } from "@/lib/opus-insights";
import { withSocialCards } from "@/lib/social";

const SITE_URL = "https://jasonzhu.ai";
const PATH = "prompts/claude-opus-5-5";
const FIRST_PAGE = 24;
const REPO = "https://github.com/zhuyansen/awesome-opus-5.5-video";

const copy = (isZh: boolean, n: number, full: number, threshold: number, withPrompt: number) => ({
  title: isZh ? "Claude 5.5 视频提示词库（Opus · Sonnet · Haiku · Fable）：动效、3D 与游戏" : "Claude 5.5 Prompt Library (Opus · Sonnet · Haiku · Fable): Video, Motion, 3D & Games",
  desc: isZh
    ? `收录 ${n} 个来自 X 创作者的 Claude Opus 5.5、Sonnet 5.5、Haiku 5.5 与 Fable 5.5（内测中）作品，原帖播放量均过 ${threshold.toLocaleString("en-US")}，点封面去 X 看原视频。其中 ${withPrompt} 个附作者公开的提示词（${full} 条完整提示词），保留原文与出处，可直接复制改写。`
    : `${n} Claude Opus 5.5, Sonnet 5.5, Haiku 5.5 and Fable 5.5 (preview) works from creators on X, each with ${threshold.toLocaleString("en-US")}+ views on the original post; click a cover to watch it on X. ${withPrompt} include the prompt the creator shared (${full} full prompts), kept verbatim with its source.`,
});

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const lib = getOpusLibrary();
  const c = copy(lang === "zh", lib.cases.length, lib.cases.filter((x) => x.prompt?.kind === "full").length, lib.threshold, lib.withPrompt);
  return withSocialCards({
    title: c.title,
    description: c.desc,
    alternates: {
      canonical: `${SITE_URL}/${lang}/${PATH}`,
      languages: { zh: `${SITE_URL}/zh/${PATH}`, en: `${SITE_URL}/en/${PATH}`, "x-default": `${SITE_URL}/en/${PATH}` },
    },
    openGraph: { type: "website", title: c.title, description: c.desc, url: `${SITE_URL}/${lang}/${PATH}` },
  }, rawLang);
}

export default async function OpusPromptsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const lib = getOpusLibrary();
  // 署名句和页面级 author（2026-12-01）：/en 这页是冻结页，不加
  const frozen = isFrozenPath(`/${lang}/${PATH}`);
  const cases = lib.cases;
  const fullCount = cases.filter((x) => x.prompt?.kind === "full").length;
  const c = copy(isZh, cases.length, fullCount, lib.threshold, lib.withPrompt);
  const counts: Record<string, number> = {};
  for (const x of cases) counts[x.category] = (counts[x.category] || 0) + 1;
  const initial = [...cases].sort((a, b) => b.stats.views - a.stats.views).slice(0, FIRST_PAGE);
  // 新作品口径：按收录日期，相对库的更新日期（不是访客时钟），最近 7 天 = 本周新增，最近 3 天 = NEW 角标
  const refDay = new Date(lib.updatedAt.slice(0, 10) + "T00:00:00Z");
  const dayOffset = (n: number) => new Date(refDay.getTime() - n * 864e5).toISOString().slice(0, 10);
  const fresh = {
    weekStart: dayOffset(6),
    recentStart: dayOffset(2),
    weekCount: cases.filter((c) => (c.addedAt || "") >= dayOffset(6)).length,
  };
  // 顶部原来是「本周最火」Top 3，2026-11-08 换成提示词宇宙（PromptLibraryClient 的 universe），见 UniverseFrame.tsx
  const insights = computeInsights(cases);
  const totalViews = cases.reduce((s, x) => s + x.stats.views, 0);
  const creators = new Set(cases.map((x) => x.author.handle)).size;

  const faqs = isZh
    ? [
        ["Claude Opus 5.5 和 Sonnet 5.5 能直接生成视频吗？", "不能直接出视频文件。这里的作品都是模型写代码做出来的：用 HTML/Canvas、Three.js、Remotion、HyperFrames 渲染画面，或者通过 MCP 操作 Blender、After Effects 这类软件，最后录屏或导出成视频。它们不是 Sora、Seedance 那种视频生成模型。"],
        ["每个作品都有提示词吗？", `没有。${cases.length} 个作品里有 ${lib.withPrompt} 个附提示词，都来自作者本人：原帖正文、作者自己的回复、回复里的截图，或作者给的链接。${fullCount} 条是完整提示词，其余是一句话指令。作者没公开指令的作品也收录，方便看效果，可以勾选「只看有提示词」过滤。`],
        ["收录标准是什么？", `原帖播放量不低于 ${lib.threshold.toLocaleString("en-US")}；视频是原帖自带的；帖子明确说作品是用 Opus 5.5、Sonnet 5.5、Haiku 5.5 或 Fable 5.5 做的。Fable 5.5 截至 10 月初只在内测、Anthropic 还没官宣，作者自己写「可能是」「据说」的不收，收进来的也标了「内测·未官宣」。每个作品标了作者说的模型，对比帖可能两个都标。播放量快照取自 ${lib.statsCheckedAt.slice(0, 10)}。模型归属以作者自述为准，本站没有逐条复现。`],
        ["标了「需自备参考素材」是什么意思？", "原作者除了文字提示词，还给了模型图片、视频、音频、文档或代码库作为输入。只复制提示词得不到同样结果，需要准备自己的素材。"],
        ["我是作者，想修改署名或下架怎么办？", "在 X 上私信 @GoSailGlobal 即可，会尽快处理。所有作品版权归原作者，收录不代表获得任何授权。"],
        ["数据可以拿去用吗？", `可以。全部作品的结构化数据（原帖链接、创作者、分类、时长、播放量、提示词出处）开源在 GitHub：${REPO}，每天自动同步，也欢迎在那里提交新作品或更正。`],
      ]
    : [
        ["Can Claude Opus 5.5 or Sonnet 5.5 generate video directly?", "Not as a video file. Every work here was produced by code it wrote: rendering with HTML/Canvas, Three.js, Remotion or HyperFrames, or driving tools such as Blender and After Effects through MCP, then recording or exporting. They are not video generation models like Sora or Seedance."],
        ["Does every work include a prompt?", `No. ${lib.withPrompt} of the ${cases.length} works include one, always from the creator: the post itself, their own replies, a screenshot in those replies, or a link they shared. ${fullCount} are full prompts; the rest are one-line briefs. Works whose creator never shared an instruction are still listed so you can see the result; tick "With prompt only" to filter them out.`],
        ["What is the inclusion rule?", `At least ${lib.threshold.toLocaleString("en-US")} views on the original post, a native video attached to that post, and an explicit statement that it was made with Opus 5.5, Sonnet 5.5, Haiku 5.5 or Fable 5.5. As of early October Fable 5.5 is in limited preview and not yet announced; posts where the creator is unsure ("maybe") are excluded and the rest are marked as preview. Each work is tagged with the model the creator named; comparisons may carry both. View counts were snapshotted on ${lib.statsCheckedAt.slice(0, 10)}. Model attribution is as stated by each creator and was not independently reproduced.`],
        ["What does “needs reference assets” mean?", "Besides the text prompt, the creator gave the model images, video, audio, documents or a codebase. Copying the prompt alone will not reproduce the result; bring your own assets."],
        ["I am the creator. How do I correct attribution or remove my work?", "Send a DM to @GoSailGlobal on X and it will be handled promptly. All works remain the property of their creators; inclusion grants no license."],
        ["Can I use the data?", `Yes. Structured data for every work (original post, creator, category, length, views, prompt source) is open on GitHub at ${REPO}, synced daily. New works and corrections are welcome there.`],
      ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: c.title,
      description: c.desc,
      url: `${SITE_URL}/${lang}/${PATH}`,
      inLanguage: isZh ? "zh-CN" : "en",
      dateModified: lib.updatedAt,
      ...(!frozen ? { author: { "@id": PERSON_ID } } : {}),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: cases.length,
        itemListElement: cases.filter((x) => x.prompt).slice(0, 20).map((x, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_URL}/${lang}/${PATH}/${x.id}`,
          name: isZh ? x.title.zh : x.title.en,
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "JasonZhu.AI", item: `${SITE_URL}/${lang}` },
        { "@type": "ListItem", position: 2, name: c.title, item: `${SITE_URL}/${lang}/${PATH}` },
      ],
    },
  ];

  const steps = isZh
    ? [
        ["先看视频，再看提示词", "挑一个效果接近你目标的案例。提示词的长短和结构差异很大，先确认成品是你想要的方向。"],
        ["保留结构，替换主题", "完整提示词通常包含画面规格、分镜、验收标准。这些骨架留着，只换题材、品牌和文案。"],
        ["让它自己检查成品", "效果好的提示词几乎都要求模型渲染后逐帧检查、对齐节拍、验证首尾帧。这一步别删。"],
      ]
    : [
        ["Watch first, then read", "Pick a case whose result is close to your goal. Prompts vary a lot in length and structure, so confirm the output is the direction you want."],
        ["Keep the structure, swap the subject", "Full prompts usually carry canvas specs, a shot list and acceptance checks. Keep that skeleton; change the topic, brand and copy."],
        ["Make it verify its own output", "Most prompts that work ask the model to render, inspect frames, align to beats and check the loop. Do not delete that part."],
      ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--primary)] mb-2">
          {isZh ? "提示词库" : "Prompt library"}
        </p>
        <h1 className="text-3xl font-bold text-gray-900 mb-3">
          {isZh ? "Claude 5.5 视频提示词库" : "Claude 5.5 Prompt Library"}
        </h1>
        {/* 冻结页这一格只放原来那段描述（写成 {!frozen && …} 会在 RSC 里多一个 false，冻结页就变了） */}
        {frozen ? (
          <p className="text-gray-500 max-w-3xl leading-relaxed">{c.desc}</p>
        ) : (
          <>
            <p className="text-sm text-gray-500 max-w-3xl leading-relaxed mb-2">{libraryByline("claude", "library", lang)}</p>
            <p className="text-gray-500 max-w-3xl leading-relaxed">{c.desc}</p>
          </>
        )}
        <dl className="flex flex-wrap gap-x-8 gap-y-2 mt-5 text-sm">
          {[
            [isZh ? "作品" : "Works", cases.length.toLocaleString("en-US")],
            ["Opus 5.5", lib.modelCounts["opus-5.5"].toLocaleString("en-US")],
            ["Sonnet 5.5", lib.modelCounts["sonnet-5.5"].toLocaleString("en-US")],
            ...(lib.modelCounts["haiku-5.5"] ? [["Haiku 5.5", lib.modelCounts["haiku-5.5"].toLocaleString("en-US")]] : []), // 10/7 发布，有作品了才显示
            [isZh ? "Fable 5.5（内测）" : "Fable 5.5 (preview)", (lib.modelCounts["fable-5.5"] || 0).toLocaleString("en-US")],
            [isZh ? "带提示词" : "With prompt", lib.withPrompt.toLocaleString("en-US")],
            [isZh ? "完整提示词" : "Full prompts", fullCount.toLocaleString("en-US")],
            [isZh ? "创作者" : "Creators", creators.toLocaleString("en-US")],
            [isZh ? "累计播放" : "Total views", isZh ? `${(totalViews / 1e8).toFixed(2)} 亿` : `${(totalViews / 1e6).toFixed(1)}M`],
            [isZh ? "数据更新" : "Updated", lib.statsCheckedAt.slice(0, 10)],
          ].map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-1.5">
              <dt className="text-gray-400">{k}</dt>
              <dd className="font-semibold text-gray-900 tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <a
          href={REPO}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 mt-5 px-3.5 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:border-gray-300 hover:bg-gray-50 transition-colors"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
          {isZh ? "GitHub 开源合集：awesome-opus-5.5-video" : "Open collection on GitHub: awesome-opus-5.5-video"}
          <span className="text-gray-400">↗</span>
        </a>
      </header>

      {/* 英文页的订阅入口：访客以英语和韩国用户为主，中文手册对他们没用（2026-10-27） */}
      {!isZh && (
        <div className="mb-6">
          <PromptsSubscribe lang={lang} compact where="library" {...heardFromProps(`/${lang}/prompts/claude-opus-5-5`)} />
        </div>
      )}
      <PromptLibraryClient initial={initial} total={cases.length} counts={counts} modelCounts={lib.modelCounts} lang={lang} fresh={fresh} universe />

      <InsightsSection ins={insights} lang={lang} scopeZh="全库" scopeEn="works in the library" />

      <p className="mt-6 text-sm">
        <Link href={`/${lang}/${PATH}/motion-graphics`} className="text-[var(--primary)] hover:underline">
          {isZh ? "→ 只看动效：Claude 动效提示词精选" : "→ Motion graphics only: Claude motion graphics prompts"}
        </Link>
      </p>
      <p className="mt-2 text-sm">
        <Link href={`/${lang}/${PATH}/fable-5-5`} className="text-[var(--primary)] hover:underline">
          {isZh ? "→ 只看 Fable 5.5：作品、提示词和发布状态" : "→ Fable 5.5 only: examples, prompts and release status"}
        </Link>
      </p>

      {/* 用法 */}
      <section className="mt-16">
        <h2 className="text-xl font-bold text-gray-900 mb-5">{isZh ? "怎么用这些提示词" : "How to use these prompts"}</h2>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {steps.map(([t, d], i) => (
            <li key={t} className="border border-gray-100 rounded-xl p-5">
              <span className="text-xs font-semibold text-gray-300 tabular-nums">0{i + 1}</span>
              <h3 className="text-base font-semibold text-gray-900 mt-1 mb-1.5">{t}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ */}
      <section className="mt-14">
        <h2 className="text-xl font-bold text-gray-900 mb-5">{isZh ? "常见问题" : "FAQ"}</h2>
        <div className="divide-y divide-gray-100 border-y border-gray-100">
          {faqs.map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="flex items-center justify-between cursor-pointer select-none text-base font-medium text-gray-900">
                <h3 className="text-base font-medium">{q}</h3>
                <span className="text-gray-300 group-open:rotate-45 transition-transform text-xl leading-none ml-4">+</span>
              </summary>
              <p className="mt-2 text-sm text-gray-600 leading-relaxed max-w-3xl">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 全部带提示词案例的真实链接：/en 处于 GEO 实验冻结期保留原样；/zh 改为按分类+精选 20 条，避免 SSR 吐出 680 条跨领域标题导致无关长尾误匹配（2026-11-26） */}
      {isFrozenPath(`/${lang}/${PATH}`) ? (
        <section className="mt-14">
          <details className="border-t border-gray-100 pt-5">
            <summary className="text-sm text-gray-500 cursor-pointer select-none hover:text-gray-700">
              {isZh ? `按分类浏览全部 ${lib.withPrompt} 个带提示词案例` : `Browse all ${lib.withPrompt} cases with prompts by category`}
            </summary>
            <nav aria-label={isZh ? "全部带提示词案例" : "All cases with prompts"} className="mt-5 space-y-6">
              {OPUS_CATEGORIES.filter((k) => cases.some((x) => x.prompt && x.category === k.key)).map((k) => (
                <div key={k.key}>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">
                    {k.icon} {isZh ? k.zh : k.en}
                  </h3>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5">
                    {cases
                      .filter((x) => x.prompt && x.category === k.key)
                      .map((x) => (
                        <li key={x.id} className="text-sm truncate">
                          <Link href={`/${lang}/${PATH}/${x.id}`} className="text-gray-500 hover:text-[var(--primary)]">
                            {isZh ? x.title.zh : x.title.en}
                          </Link>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </nav>
          </details>
        </section>
      ) : (
        <section className="mt-14 border-t border-gray-100 pt-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">
            {isZh ? "按分类与专题浏览" : "Browse by category & collection"}
          </h2>
          <nav aria-label={isZh ? "分类与专题导航" : "Categories and collections"} className="flex flex-wrap gap-2 mb-5">
            {OPUS_CATEGORIES.filter((k) => counts[k.key]).map((k) => (
              <Link
                key={k.key}
                href={`/${lang}/${PATH}?category=${k.key}`}
                className="px-3 py-1 rounded-full border border-gray-200 text-xs text-gray-600 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
              >
                {k.icon} {isZh ? k.zh : k.en} ({counts[k.key]})
              </Link>
            ))}
            <Link
              href={`/${lang}/${PATH}/universe`}
              className="px-3 py-1 rounded-full border border-gray-200 text-xs text-gray-600 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              {isZh ? "提示词宇宙" : "Prompt Universe"}
            </Link>
            <Link
              href={`/${lang}/prompts/claude-animation`}
              className="px-3 py-1 rounded-full border border-gray-200 text-xs text-gray-600 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              {isZh ? "Claude 动画提示词库" : "Claude Animation Prompts"}
            </Link>
            <Link
              href={`/${lang}/sitemap-html`}
              className="px-3 py-1 rounded-full border border-gray-200 text-xs text-gray-600 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              {isZh ? "全站目录索引" : "Full HTML Sitemap"}
            </Link>
          </nav>
          <h3 className="text-sm font-semibold text-gray-700 mb-2">
            {isZh ? "热门带提示词案例（Top 20）" : "Top 20 cases with prompts"}
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5">
            {cases
              .filter((x) => x.prompt)
              .sort((a, b) => b.stats.views - a.stats.views)
              .slice(0, 20)
              .map((x) => (
                <li key={x.id} className="text-sm truncate">
                  <Link href={`/${lang}/${PATH}/${x.id}`} className="text-gray-500 hover:text-[var(--primary)]">
                    {isZh ? x.title.zh : x.title.en}
                  </Link>
                </li>
              ))}
          </ul>
          <PostCopySubscribeToast lang={lang} library="claude" where="claude-library" />
        </section>
      )}

      {/* 订阅 */}
      <div className="mt-16 text-center border-t border-gray-100 pt-10">
        <p className="text-sm text-gray-500 mb-3">
          {isZh ? "每天一期 AI 快讯 + 免费出海手册，新提示词上架也会在这里说" : "Daily AI digest + free playbook. New prompts are announced here too."}
        </p>
        <Link
          href={`/${lang}/handbook`}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          {isZh ? "📘 免费订阅" : "📘 Subscribe Free"}
        </Link>
      </div>
    </div>
  );
}
