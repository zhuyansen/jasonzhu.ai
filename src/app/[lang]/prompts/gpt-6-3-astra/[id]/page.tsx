import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/dictionaries";
import {
  getAstraCase, getAstraLibrary, ASTRA_LIBRARY_PATH, ASTRA_RIVALS, astraCategoryLabel, astraCaseHref, astraModelLabel, coverOf, formatCount,
} from "@/lib/astra-prompts";
import fullData from "@/generated/astra-prompts-full.json";
import { withSocialCards, fitDescription } from "@/lib/social";
import CopyPrompt from "../../claude-opus-5-5/CopyPrompt";
import PromptsSubscribe from "../../claude-opus-5-5/PromptsSubscribe";
import PostCopySubscribeToast from "../../claude-opus-5-5/PostCopySubscribeToast";
import { heardFromProps } from "@/lib/frozen-pages";
import CaseMedia from "../../chatgpt-images-2-6/CaseMedia";
import { isPromptNoindexed, NOINDEX_ROBOTS } from "@/lib/prompt-indexing";
import GeoCoreLinksCard from "@/components/GeoCoreLinksCard";
import PromptLibraryLinks from "@/components/PromptLibraryLinks";

const SITE_URL = "https://jasonzhu.ai";
// 照抄 ../../gemini-4/[id]/page.tsx。英文订阅框用 Claude 库那份（理由见列表页 page.tsx 顶部）
const PATH = ASTRA_LIBRARY_PATH.slice(1);
const full = fullData as Record<string, { prompt: string; summary: { zh: string; en: string } | null }>;
const RIVAL_LABEL = Object.fromEntries(ASTRA_RIVALS.map((r) => [r.key, r.label]));

// 只有带提示词的作品有详情页（没有提示词的卡片直接链到原帖，不产生 noindex 页面）；未知 id 404
export const dynamicParams = false;

export function generateStaticParams() {
  return getAstraLibrary().cases.filter((c) => c.prompt).flatMap((c) => [
    { lang: "zh", id: c.id },
    { lang: "en", id: c.id },
  ]);
}

const SOURCE_LABEL = {
  post: { zh: "原帖正文", en: "the original post" },
  author_reply: { zh: "作者本人的回复", en: "the creator's own reply" },
  image: { zh: "作者回复里的截图（人工转写）", en: "a screenshot in the creator's reply (transcribed)" },
  link: { zh: "作者给的链接", en: "a link the creator shared" },
} as const;

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }): Promise<Metadata> {
  const { lang: rawLang, id } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const c = getAstraCase(id);
  if (!c || !c.prompt) return {};
  const isZh = lang === "zh";
  const model = astraModelLabel();
  const title = isZh ? `${c.title.zh} · ${model} 提示词` : `${c.title.en} · ${model} Prompt`;
  const summary = full[id]?.summary;
  const description = fitDescription((isZh ? summary?.zh : summary?.en) || c.prompt.excerpt.slice(0, 150));
  const image = coverOf(c.media[0]);
  return withSocialCards({
    title,
    description,
    // 收进库里满 28 天、零点击的详情页不收录；其余（包括新收录的）可收录。名单见 src/content/opus-prompts/noindex.json
    ...(isPromptNoindexed("gpt-6-3-astra", id) ? { robots: NOINDEX_ROBOTS } : {}),
    alternates: {
      canonical: `${SITE_URL}/${lang}/${PATH}/${id}`,
      languages: { zh: `${SITE_URL}/zh/${PATH}/${id}`, en: `${SITE_URL}/en/${PATH}/${id}`, "x-default": `${SITE_URL}/en/${PATH}/${id}` },
    },
    openGraph: { type: "article", title, description, url: `${SITE_URL}/${lang}/${PATH}/${id}`, images: image ? [{ url: image }] : undefined },
  }, rawLang);
}

export default async function AstraCasePage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: rawLang, id } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";
  const c = getAstraCase(id);
  if (!c || !c.prompt) notFound();
  const prompt = full[id]?.prompt || c.prompt.excerpt;
  const summary = full[id]?.summary;
  const title = isZh ? c.title.zh : c.title.en;
  const lib = getAstraLibrary();
  const related = lib.cases.filter((x) => x.id !== id && x.prompt && x.category === c.category).slice(0, 6);
  const src = SOURCE_LABEL[c.prompt.source];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: title,
      url: `${SITE_URL}/${lang}/${PATH}/${id}`,
      inLanguage: isZh ? "zh-CN" : "en",
      dateCreated: c.postedAt,
      author: { "@type": "Person", name: c.author.name, url: `https://x.com/${c.author.handle}` },
      isBasedOn: c.url,
      image: coverOf(c.media[0]),
      text: prompt,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: isZh ? "提示词库" : "Prompt libraries", item: `${SITE_URL}/${lang}/prompts` },
        { "@type": "ListItem", position: 2, name: "GPT-6.3 Astra", item: `${SITE_URL}/${lang}/${PATH}` },
        { "@type": "ListItem", position: 3, name: title, item: `${SITE_URL}/${lang}/${PATH}/${id}` },
      ],
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="text-xs text-gray-400 mb-6">
        <Link href={`/${lang}/prompts`} className="hover:text-gray-700">{isZh ? "提示词库" : "Prompt libraries"}</Link>
        <span className="mx-1.5">/</span>
        <Link href={`/${lang}/${PATH}`} className="hover:text-gray-700">GPT-6.3 Astra</Link>
        <span className="mx-1.5">/</span>
        <span className="text-gray-600">{astraCategoryLabel(c.category, lang)}</span>
      </nav>

      <div className="grid lg:grid-cols-2 gap-8">
        <CaseMedia media={c.media} postUrl={c.url} label={title} isZh={isZh} variant="detail" />

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 leading-snug mb-3">{title}</h1>
          <p className="text-sm text-gray-500 mb-3">
            <a href={`https://x.com/${c.author.handle}`} target="_blank" rel="noopener noreferrer" className="hover:text-gray-900">{c.author.name} @{c.author.handle}</a>
            {" · "}{c.postedAt.slice(0, 10)}
            {" · "}{formatCount(c.stats.views, lang)} {isZh ? "播放" : "views"}
            {" · ♥ "}{formatCount(c.stats.likes, lang)}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs mb-4">
            {(c.efforts.length ? c.efforts : [undefined]).map((m) => <span key={m || "astra"} className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium">{astraModelLabel(m)}</span>)}
            {c.rivals.length > 0 && <span className="text-gray-500">{isZh ? "对比" : "vs"} {c.rivals.map((r) => RIVAL_LABEL[r]).join(" · ")}</span>}
          </div>
          {summary && <p className="text-gray-700 leading-relaxed mb-5">{isZh ? summary.zh : summary.en}</p>}

          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-sm font-semibold text-gray-900">
                {isZh ? (c.prompt.kind === "full" ? "完整提示词" : "一句话提示词") : c.prompt.kind === "full" ? "Full prompt" : "One-line prompt"}
              </h2>
              <CopyPrompt text={prompt} id={c.id} isZh={isZh} />
            </div>
            <pre className="text-sm text-gray-800 whitespace-pre-wrap break-words font-sans leading-relaxed max-h-[32rem] overflow-y-auto">{prompt}</pre>
            <p className="text-xs text-gray-400 mt-3">
              {isZh ? "出处：" : "Source: "}
              <a href={c.prompt.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-700">{isZh ? src.zh : src.en}</a>
              {isZh ? "，原文照录。" : ", copied verbatim."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 mt-4 text-xs">
            {c.referenceAssets && <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">{isZh ? "需自备素材：作者还给了模型参考图或文件" : "Needs your own assets: the creator also gave the model reference files"}</span>}
            {c.group && <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">{isZh ? `同款提示词 · ${c.group.size} 个作品` : `Same prompt · ${c.group.size} works`}</span>}
            {c.tools.map((t) => <span key={t} className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">{t}</span>)}
          </div>

          <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-block mt-6 text-sm text-[var(--primary)] hover:underline">
            {isZh ? "去 X 看原帖 ↗" : "View the original post on X ↗"}
          </a>
          <p className="text-xs text-gray-400 mt-2">
            {isZh ? "模型和推理档位以作者自述为准。作品版权归原作者，要更正署名或下架请私信 @GoSailGlobal。" : "Model and reasoning effort are as stated by the creator. The work belongs to its creator; DM @GoSailGlobal to fix credit or remove it."}
          </p>

          {!isZh && (
            <div className="mt-6">
              <PromptsSubscribe lang={lang} where="detail" library="claude" {...heardFromProps(`/${lang}/${PATH}/${id}`)} />
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="text-lg font-bold text-gray-900 mb-4">{isZh ? `更多「${astraCategoryLabel(c.category, lang)}」提示词` : `More ${astraCategoryLabel(c.category, lang).toLowerCase()} prompts`}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {related.map((x) => (
              <Link key={x.id} href={astraCaseHref(x, lang)} className="group block rounded-xl overflow-hidden border border-gray-100 hover:shadow-md transition-shadow">
                <div className="relative aspect-video bg-gray-100">
                  {/* eslint-disable-next-line @next/next/no-img-element -- X 的图片 CDN 外链 */}
                  <img src={coverOf(x.media[0])} alt={isZh ? x.title.zh : x.title.en} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                </div>
                <p className="p-2.5 text-sm text-gray-800 line-clamp-2 group-hover:text-[var(--primary)]">{isZh ? x.title.zh : x.title.en}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 text-sm">
        <Link href={`/${lang}/${PATH}`} className="text-[var(--primary)] hover:underline">← {isZh ? "回到 GPT-6.3 Astra 提示词合集" : "Back to the GPT-6.3 Astra library"}</Link>
      </p>
      <PromptLibraryLinks lang={lang} current="astra" />
      <GeoCoreLinksCard lang={lang} compact />
      <PostCopySubscribeToast lang={lang} library="claude" where="astra-detail" />
    </div>
  );
}
