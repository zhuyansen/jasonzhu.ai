import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import { MODEL_LABEL, categoryLabel, formatCount, formatDuration, getOpusCase, getOpusLibrary } from "@/lib/opus-prompts";
import { relatedEnglishArticles } from "@/lib/related-articles";
import { fitTitle } from "@/lib/social";
import fullData from "@/generated/opus-prompts-full.json";
import CaseVideo from "../CaseVideo";
import { isPromptNoindexed, NOINDEX_ROBOTS, opusCanonicalId } from "@/lib/prompt-indexing";
import PromptsSubscribe from "../PromptsSubscribe";
import PostCopySubscribeToast from "../PostCopySubscribeToast";
import SubscribeForm from "@/components/SubscribeForm";
import { heardFromProps } from "@/lib/frozen-pages";
import { libraryByline } from "@/lib/bio";
import { PERSON_ID } from "@/lib/profiles";
import CopyPrompt, { PromptTextBox, TryInClaude } from "../CopyPrompt";
import GeoCoreLinksCard from "@/components/GeoCoreLinksCard";
import PromptLibraryLinks from "@/components/PromptLibraryLinks";

const SITE_URL = "https://jasonzhu.ai";
const PATH = "prompts/claude-opus-5-5";
const full = fullData as Record<string, { prompt: string | null; summary: { zh: string; en: string } | null }>;

interface Props {
  params: Promise<{ lang: string; id: string }>;
}

// 只有带提示词的作品有详情页（没有提示词的卡片直链 X 原帖，不产生 noindex 页面，见图片库与 Gemini 库）；未知 id 404
export const dynamicParams = false;

export function generateStaticParams() {
  return getOpusLibrary().cases.filter((c) => c.prompt).flatMap((c) => [
    { lang: "zh", id: c.id },
    { lang: "en", id: c.id },
  ]);
}

// 结尾那句放得下才带：英文标题长的作品整句会超过 160 个字符（OpenSEO 2026-11-20：这个库 114 页描述过长）
const describe = (isZh: boolean, title: string, handle: string, views: number, kind: string | undefined, model: string) => {
  const base = isZh
    ? `${title}：@${handle} 用 Claude ${model} 做的作品，原帖播放 ${formatCount(views, "zh")}。`
    : `${title} — made with Claude ${model} by @${handle}, ${formatCount(views, "en")} views on the original post.`;
  const tail = isZh
    ? (kind === "full" ? "附完整提示词原文，可复制改写。" : kind ? "附作者公开的指令与出处。" : "附原帖链接，去 X 看原视频。")
    : (kind === "full" ? " Full original prompt included." : kind ? " Includes the creator's brief and source." : " Links to the original video on X.");
  return (base + tail).length <= 160 ? base + tail : base;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang: rawLang, id } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const c = getOpusCase(id);
  if (!c || !c.prompt) return {};
  const isZh = lang === "zh";
  const modelName = (c.models || ["opus-5.5"]).map((m) => MODEL_LABEL[m]).join(" / ");
  const title = `${isZh ? c.title.zh : c.title.en}${isZh ? `｜${modelName} 提示词` : ` | ${modelName} Prompt`}`;
  const description = describe(isZh, isZh ? c.title.zh : c.title.en, c.author.handle, c.stats.views, c.prompt.kind, modelName);
  const noindexed = isPromptNoindexed("claude-opus-5-5", id);
  // 同款提示词分组：自己和主案例都可收录时，canonical 指向播放最高的主案例 group.key；
  // 有一边是 noindex 就指向自己，免得 canonical 指向一个 noindex 页。
  const canonicalId = opusCanonicalId(c, (key) => Boolean(getOpusCase(key)?.prompt));
  return {
    title: fitTitle(title),
    description,
    // 收进库里满 28 天、零点击的详情页 noindex, follow；其余（包括新收录的）可收录。名单见 src/content/opus-prompts/noindex.json
    ...(noindexed ? { robots: NOINDEX_ROBOTS } : {}),
    alternates: {
      canonical: `${SITE_URL}/${lang}/${PATH}/${canonicalId}`,
      languages: {
        zh: `${SITE_URL}/zh/${PATH}/${canonicalId}`,
        en: `${SITE_URL}/en/${PATH}/${canonicalId}`,
        "x-default": `${SITE_URL}/en/${PATH}/${canonicalId}`,
      },
    },
    openGraph: { type: "article", title, description, url: `${SITE_URL}/${lang}/${PATH}/${id}`, images: [{ url: c.video.poster }] },
    twitter: { card: "summary_large_image", title, description, images: [c.video.poster] },
  };
}

export default async function OpusCasePage({ params }: Props) {
  const { lang: rawLang, id } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const c = getOpusCase(id);
  if (!c || !c.prompt) notFound();
  const dict = isZh ? await getDictionary("zh") : undefined;
  const modelName = (c.models || ["opus-5.5"]).map((m) => MODEL_LABEL[m]).join(" / ");
  const lib = getOpusLibrary();
  const prompt = full[id]?.prompt ?? null;
  const summary = full[id]?.summary ?? null;
  const title = isZh ? c.title.zh : c.title.en;
  const primaryCase = c.group && c.group.key !== id ? getOpusCase(c.group.key) : undefined;
  const isFable = (c.models || []).includes("fable-5.5");

  const related = lib.cases
    .filter((x) => x.id !== id && x.prompt && x.category === c.category)
    .sort((a, b) => b.stats.views - a.stats.views)
    .slice(0, 6);
  const articles = isZh ? [] : relatedEnglishArticles(c);

  const sourceLabel: Record<string, string> = isZh
    ? { post: "原帖正文", author_reply: "作者在原帖下的回复", image: "作者回复里的截图（人工转写）", link: "作者给出的链接" }
    : { post: "the original post", author_reply: "the creator's reply under the post", image: "a screenshot in the creator's reply (transcribed)", link: "a link shared by the creator" };

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: title,
      description: describe(isZh, title, c.author.handle, c.stats.views, c.prompt?.kind, modelName),
      url: `${SITE_URL}/${lang}/${PATH}/${id}`,
      inLanguage: isZh ? "zh-CN" : "en",
      datePublished: c.postedAt,
      isBasedOn: c.url,
      creator: { "@type": "Person", name: c.author.name, url: `https://x.com/${c.author.handle}` },
      thumbnailUrl: c.video.poster,
      interactionStatistic: [
        { "@type": "InteractionCounter", interactionType: "https://schema.org/WatchAction", userInteractionCount: c.stats.views },
        { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: c.stats.likes },
      ],
    },
    // 页面本身是 Jason Zhu 整理的（作品的 creator 是 X 上的作者，所以作者写在网页节点上，不写在作品节点上）
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      url: `${SITE_URL}/${lang}/${PATH}/${id}`,
      name: title,
      author: { "@id": PERSON_ID },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "JasonZhu.AI", item: `${SITE_URL}/${lang}` },
        { "@type": "ListItem", position: 2, name: isZh ? "Claude 5.5 提示词库" : "Claude Opus 5.5 Prompts Library", item: `${SITE_URL}/${lang}/${PATH}` },
        { "@type": "ListItem", position: 3, name: title, item: `${SITE_URL}/${lang}/${PATH}/${id}` },
      ],
    },
  ];

  const stats: [string, number][] = [
    [isZh ? "播放" : "Views", c.stats.views],
    [isZh ? "点赞" : "Likes", c.stats.likes],
    [isZh ? "评论" : "Replies", c.stats.replies],
    [isZh ? "收藏" : "Saves", c.stats.bookmarks],
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400 mb-5">
        <Link href={`/${lang}/${PATH}`} className="hover:text-[var(--primary)]">
          ← {isZh ? "Claude 5.5 提示词库" : "Claude Opus 5.5 Prompts Library"}
        </Link>
        {isFable && (
          <Link href={`/${lang}/${PATH}/fable-5-5`} className="text-[var(--primary)] hover:underline">
            {isZh ? "查看全部 Fable 5.5 案例与发布状态 →" : "See all Fable 5.5 examples & release status →"}
          </Link>
        )}
      </nav>

      <div className="flex items-center gap-2 text-xs text-gray-400 mb-2 flex-wrap">
        <Link
          href={`/${lang}/${PATH}?category=${c.category}`}
          className="px-2 py-0.5 rounded-full bg-blue-50 text-[var(--primary)] font-medium hover:bg-blue-100 transition-colors"
        >
          {categoryLabel(c.category, lang)}
        </Link>
        <a href={c.url} target="_blank" rel="noopener noreferrer" className="hover:text-gray-700">
          {c.author.name} @{c.author.handle}
        </a>
        <span>{c.postedAt.slice(0, 10)}</span>
        <span className="tabular-nums">{formatDuration(c.video.durationSec)}</span>
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">{title}</h1>
      <p className="text-sm text-gray-500 leading-relaxed mb-4">{libraryByline("claude", "part", lang)}</p>

      {prompt && c.prompt && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <CopyPrompt text={prompt} isZh={isZh} />
          <TryInClaude text={prompt} isZh={isZh} />
          <a
            href="#full-prompt"
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
          >
            {isZh ? "查看完整提示词 ↓" : "Read prompt ↓"}
          </a>
        </div>
      )}

      {primaryCase?.prompt && (
        <p className="mb-4 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-lg px-3.5 py-2">
          {isZh ? "本作品与站内另一高播放案例使用同款提示词：" : "Same prompt as our primary featured showcase: "}
          <Link href={`/${lang}/${PATH}/${primaryCase.id}`} className="text-[var(--primary)] font-medium hover:underline">
            {isZh ? primaryCase.title.zh : primaryCase.title.en} →
          </Link>
        </p>
      )}

      <div className="relative aspect-video bg-black rounded-xl overflow-hidden">
        <CaseVideo poster={c.video.poster} postUrl={c.url} label={`${title} · @${c.author.handle}`} isZh={isZh} eager />
      </div>

      <dl className="grid grid-cols-4 mt-4 text-center border border-gray-100 rounded-xl py-3">
        {stats.map(([k, v]) => (
          <div key={k} className="border-l first:border-l-0 border-gray-100">
            <dt className="text-xs text-gray-500">{k}</dt>
            <dd className="text-base font-semibold text-gray-800 tabular-nums">{formatCount(v, lang)}</dd>
          </div>
        ))}
      </dl>

      {!isZh && prompt && (
        <div className="mt-5">
          <PromptsSubscribe lang={lang} compact where="detail-top" {...heardFromProps(`/${lang}/prompts/claude-opus-5-5/${id}`)} />
        </div>
      )}

      {summary && <p className="mt-6 text-gray-600 leading-relaxed">{isZh ? summary.zh : summary.en}</p>}

      {prompt && c.prompt && (
        <section id="full-prompt" className="mt-8 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-bold text-gray-900">
              {c.prompt.kind === "full" ? (isZh ? "完整提示词" : "Full prompt") : isZh ? "作者公开的指令" : "Creator's brief"}
              <span className="ml-2 text-xs font-normal text-gray-400 tabular-nums">
                {prompt.length.toLocaleString("en-US")} {isZh ? "字符" : "chars"}
              </span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <CopyPrompt text={prompt} id={id} isZh={isZh} />
              <TryInClaude text={prompt} id={id} isZh={isZh} />
            </div>
          </div>
          <PromptTextBox prompt={prompt} id={id} isZh={isZh} />
          <p className="mt-2 text-xs text-gray-400">
            {isZh ? "出处：" : "Source: "}
            <a href={c.prompt.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-gray-600">
              {sourceLabel[c.prompt.source]}
            </a>
            {isZh ? "。提示词保留原文语言，未做改写。" : ". Kept in its original language, unedited."}
          </p>
        </section>
      )}
      {!isZh && prompt && (
        <div className="mt-6">
          <PromptsSubscribe lang={lang} where="detail" {...heardFromProps(`/${lang}/prompts/claude-opus-5-5/${id}`)} />
        </div>
      )}
      {isZh && prompt && (
        <div className="mt-6">
          <SubscribeForm source={`prompts-detail-${id}`} lang="zh" dict={dict} {...heardFromProps(`/${lang}/prompts/claude-opus-5-5/${id}`)} />
        </div>
      )}

      {c.referenceAssets && (
        <p className="mt-6 text-sm text-amber-800 bg-amber-50 border-l-2 border-amber-300 px-4 py-3 rounded-r">
          {isZh
            ? "需自备参考素材：原作除了文字提示词，还用了图片、视频、音频、文档或代码库作为输入，本站未收录这些素材。只复制提示词得不到同样的结果。"
            : "Needs your own reference assets: besides the text prompt, the creator supplied images, video, audio, documents or a codebase, which are not hosted here. The prompt alone will not reproduce the result."}
        </p>
      )}

      {c.tools.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-2">{isZh ? "作者提到的工具" : "Tools the creator mentioned"}</h2>
          <div className="flex flex-wrap gap-2">
            {c.tools.map((t) => (
              <Link
                key={t}
                href={`/${lang}/${PATH}?q=${encodeURIComponent(t)}`}
                className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs hover:bg-gray-200 hover:text-gray-900 transition-colors"
              >
                {t}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8 text-sm text-gray-500 border border-gray-100 rounded-xl p-5 leading-relaxed">
        <p>
          {isZh ? "原帖：" : "Original post: "}
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-[var(--primary)] hover:underline break-all">{c.url}</a>
        </p>
        <p className="mt-1.5">
          {isZh ? "全部作品数据开源在 " : "All works are open data at "}
          <a href="https://github.com/zhuyansen/awesome-opus-5.5-video" target="_blank" rel="noopener noreferrer" className="text-[var(--primary)] hover:underline">
            GitHub · awesome-opus-5.5-video
          </a>
          {isZh ? "。" : "."}
        </p>
        <p className="mt-1.5">
          {isZh
            ? `模型归属以作者自述为准，本站未独立复现。播放量为 ${lib.statsCheckedAt.slice(0, 10)} 的快照。作品版权归原作者，修改署名或下架请在 X 私信 @GoSailGlobal。`
            : `Model attribution is as stated by the creator and was not independently reproduced. View counts are a snapshot from ${lib.statsCheckedAt.slice(0, 10)}. The work belongs to its creator; DM @GoSailGlobal on X for corrections or removal.`}
        </p>
      </section>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-bold text-gray-900 mb-4">
            {isZh ? `更多${categoryLabel(c.category, lang)}案例` : `More ${categoryLabel(c.category, lang).toLowerCase()}`}
          </h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {related.map((r) => (
              <li key={r.id}>
                <Link href={`/${lang}/${PATH}/${r.id}`} className="group block">
                  <div className="relative aspect-video bg-gray-900 rounded-lg overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- X 封面外链，不走 next/image 域名白名单 */}
                    <img src={r.video.poster} alt={isZh ? r.title.zh : r.title.en} loading="lazy" className="w-full h-full object-cover group-hover:opacity-90 transition-opacity" />
                    <span className="absolute bottom-1 right-1 px-1 rounded bg-black/70 text-white text-[10px] tabular-nums">{formatDuration(r.video.durationSec)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-gray-700 group-hover:text-[var(--primary)] leading-snug line-clamp-2">{isZh ? r.title.zh : r.title.en}</p>
                  <p className="text-xs text-gray-400 tabular-nums">{formatCount(r.stats.views, lang)} {isZh ? "播放" : "views"}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {articles.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Related articles</h2>
          <ul className="space-y-4">
            {articles.map((a) => (
              <li key={a.slug}>
                <Link href={`/en/blog/${a.slug}`} className="group block">
                  <p className="text-sm font-medium text-gray-800 group-hover:text-[var(--primary)] leading-snug">{a.titleEn}</p>
                  {a.excerptEn && <p className="mt-1 text-xs text-gray-500 leading-relaxed line-clamp-2">{a.excerptEn}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PromptLibraryLinks lang={lang} current="claude" />
      <GeoCoreLinksCard lang={lang} compact />
      <PostCopySubscribeToast lang={lang} library="claude" where="opus-detail" />
    </div>
  );
}
