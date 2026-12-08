import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/dictionaries";
import { getAllDigests, getDigestBySlug, digestTitle, digestJasonSays, digestHumanComment, isDigestIndexable } from "@/lib/news";
import { findCrossLinks } from "@/lib/cross-links";
import { AUTHOR_NAME, PERSON_ID } from "@/lib/profiles";
import { fitDescription, fitTitle } from "@/lib/social";
import ShareButtons from "@/components/ShareButtons";
import ArticleActions from "@/components/ArticleActions";

const SITE_URL = "https://jasonzhu.ai";
const SITE_NAME = "JasonZhu.AI";

/**
 * 快讯里的 Jason 本人：带上全站同一个 @id（#person），不然是一个只有名字的孤立 Person，
 * 机器分不清和别的「Jason Zhu」是不是同一个人（2026-12-08，Jason 定，总文档 5.2 第 9 条）。
 */
const JASON = { "@type": "Person", "@id": PERSON_ID, name: AUTHOR_NAME, url: SITE_URL };

/**
 * 快讯的作者：AI 整理的部分署站点（Organization），Jason 点评过的那期再加上他本人（Person）。
 * JSON-LD、<meta name="author">、article:author 都按这个输出，日期后的署名行和它对应；publisher 始终是 Jason
 */
function digestAuthors(hasComment: boolean) {
  const site = { "@type": "Organization", name: SITE_NAME, url: SITE_URL };
  return hasComment ? [site, JASON] : [site];
}

const categoryConfig: Record<string, { color: string; icon: string; en: string }> = {
  "Skills 生态": { color: "bg-purple-50 text-purple-700", icon: "🔥", en: "Skills" },
  "出海实战": { color: "bg-orange-50 text-orange-700", icon: "🚀", en: "Going Global" },
  "AI 工具动态": { color: "bg-blue-50 text-blue-700", icon: "🛠️", en: "AI Tools" },
  "变现案例": { color: "bg-green-50 text-green-700", icon: "💰", en: "Monetization" },
  "AI 论文": { color: "bg-indigo-50 text-indigo-700", icon: "📚", en: "AI Papers" },
};

// 所有 slug 都在 generateStaticParams 里；未知 slug 直接按未匹配路由 404（走 global-not-found，完整 SSR）
export const dynamicParams = false;

export async function generateStaticParams() {
  const digests = getAllDigests();
  const params: { lang: string; slug: string }[] = [];
  for (const d of digests) {
    params.push({ lang: "zh", slug: d.slug });
    params.push({ lang: "en", slug: d.slug });
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang: rawLang, slug } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const digest = getDigestBySlug(slug);
  if (!digest) return { title: "Not Found" };

  const mTitle = digestTitle(digest, lang);
  const cover = lang === "en" ? digest.coverImageEn : digest.coverImage;
  const ogImages = cover
    ? [{ url: `${SITE_URL}${cover}`, width: 1024, height: 1536, alt: mTitle }]
    : undefined;

  // 无英文字段的期数：en 页是中文复制，canonical 指回 zh，
  // 避免 GSC「重复网页，Google 选择的规范网页与用户指定的不同」
  const hasEn = digest.items.some((i) => i.summaryEn);
  const comment = digestHumanComment(digest, lang);
  const authorNames = digestAuthors(Boolean(comment)).map((a) => a.name);

  const rawDescription =
    comment ||
    digestJasonSays(digest, lang) ||
    (lang === "en" ? `AI News ${digest.date}` : `AI 快讯 ${digest.date}`);

  return {
    title: fitTitle(mTitle),
    description: fitDescription(rawDescription),
    // <meta name="author">：根布局默认是 Jason Zhu，快讯换成站点（点评期加上 Jason）
    authors: authorNames.map((name) => ({ name })),
    alternates: {
      canonical:
        lang === "en" && !hasEn
          ? `${SITE_URL}/zh/news/${slug}`
          : `${SITE_URL}/${lang}/news/${slug}`,
      languages: hasEn
        ? {
            zh: `${SITE_URL}/zh/news/${slug}`,
            en: `${SITE_URL}/en/news/${slug}`,
            "x-default": `${SITE_URL}/en/news/${slug}`,
          }
        : {
            zh: `${SITE_URL}/zh/news/${slug}`,
            "x-default": `${SITE_URL}/zh/news/${slug}`,
          },
    },
    // 不写 images 时用同目录 opengraph-image 生成的图
    openGraph: { type: "article", authors: authorNames, ...(ogImages ? { images: ogImages } : {}) },
    twitter: ogImages ? { card: "summary_large_image", images: ogImages } : undefined,
    // 未经 Jason 点评的期数不让搜索引擎收录（AI 每日生成的内容），链接照常可跟
    ...(isDigestIndexable(digest) ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang: rawLang, slug } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const isZh = lang === "zh";

  const digest = getDigestBySlug(slug);
  if (!digest) notFound();

  const dTitle = digestTitle(digest, lang);
  const dJasonSays = digestJasonSays(digest, lang); // AI 摘要
  const dComment = digestHumanComment(digest, lang); // Jason 本人点评
  // 英文页只用英文封面，没有就不放（不拿中文封面凑）
  const cover = isZh ? digest.coverImage : digest.coverImageEn;
  // 页面显示 WebP（约 150KB，PNG 约 1.2MB：Ahrefs 2026-11-19 报 123 张图片过大），点开是 PNG 原图；
  // 没有 WebP 的退回 PNG。是否存在由 generate-news.mjs 记进 news.json，页面不读文件（见那里的注释）
  const coverShown = (isZh ? digest.coverWebp : digest.coverWebpEn) || cover;

  // Find prev/next digests for navigation
  const allDigests = getAllDigests();
  const currentIndex = allDigests.findIndex((d) => d.slug === slug);
  const prevDigest = currentIndex < allDigests.length - 1 ? allDigests[currentIndex + 1] : null;
  const nextDigest = currentIndex > 0 ? allDigests[currentIndex - 1] : null;

  const authors = digestAuthors(Boolean(dComment));
  // Jason 加点评那天页面变了。reviewedAt 是 UTC 日期，清早点评会比期号早一天，所以取较晚的
  const modified =
    dComment && digest.reviewedAt && digest.reviewedAt > digest.date ? digest.reviewedAt : digest.date;
  const newsArticleJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: dTitle,
    datePublished: digest.date,
    dateModified: modified,
    // 点评期两位作者各占一项（Google 要求多作者分开写）
    author: authors.length > 1 ? authors : authors[0],
    publisher: JASON,
    mainEntityOfPage: `${SITE_URL}/${lang}/news/${slug}`,
    // 和页面上的封面一致；没封面的期用同目录 opengraph-image 生成的图
    image: cover ? `${SITE_URL}${cover}` : `${SITE_URL}/${lang}/news/${slug}/opengraph-image`,
    description: dComment || dJasonSays || (isZh ? `AI 快讯 ${digest.date}` : `AI News ${digest.date}`),
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(newsArticleJsonLd) }}
      />
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-gray-400 mb-8">
        <Link href={`/${lang}/news`} className="hover:text-blue-600 transition-colors">
          {isZh ? "AI 快讯" : "AI News"}
        </Link>
        <span>/</span>
        <span className="text-gray-600">{dTitle}</span>
      </nav>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
              {dTitle}
            </h1>
            {/* 署名行，和结构化数据的 author 对应。每段不拆开，手机上只在 · 处换行 */}
            <p className="text-sm text-gray-400">
              <time className="whitespace-nowrap">{digest.date}</time>
              {" · "}
              <span className="whitespace-nowrap">{SITE_NAME}</span>
              {" · "}
              <span className="whitespace-nowrap">{isZh ? "AI 整理" : "Compiled by AI"}</span>
              {dComment && (
                <>
                  {" · "}
                  <span className="whitespace-nowrap">
                    {!isZh && "Comment by "}
                    <Link href={`/${lang}/about`} className="text-gray-600 hover:text-blue-600 transition-colors">
                      {AUTHOR_NAME}
                    </Link>
                    {isZh && " 点评"}
                  </span>
                </>
              )}
            </p>
          </div>
          <ShareButtons
            url={`${SITE_URL}/${lang}/news/${slug}`}
            title={dTitle}
            summary={dJasonSays}
            lang={lang}
          />
        </div>
        {/* 单独一行：和分享按钮挤在同一行的话，窄屏上会把页面撑宽 */}
        <div className="mt-3">
          <ArticleActions lang={lang} url={`${SITE_URL}/${lang}/news/${slug}`} />
        </div>
      </div>

      {/* Cover image */}
      {cover && (
        <div className="mb-8 rounded-2xl overflow-hidden border border-gray-100 bg-gray-50">
          <a href={cover} target="_blank" rel="noopener" title={isZh ? "查看原图" : "View full image"}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverShown}
              alt={dTitle}
              className="w-full h-auto block"
              loading="lazy"
            />
          </a>
        </div>
      )}

      {/* Tweet link */}
      {digest.tweetUrl && (
        <div className="mb-8">
          <a
            href={digest.tweetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            {isZh ? "在 X 上查看本期推文" : "View on X"}
            <span className="text-gray-300 text-xs">↗</span>
          </a>
        </div>
      )}

      {/* Jason 本人点评（有才显示）——这是人写的，放最上面 */}
      {dComment && (
        <div className="mb-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-5 border border-blue-100">
          <div className="flex items-start gap-3">
            <span className="text-xl">💡</span>
            <div>
              <p className="text-xs font-semibold text-blue-700 mb-1.5">Jason {isZh ? "说" : "Says"}</p>
              <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">{dComment}</p>
            </div>
          </div>
        </div>
      )}

      {/* AI 摘要：AI 生成，明确标注，不署 Jason 的名 */}
      {dJasonSays && (
        <div className="mb-8 rounded-xl p-4 border border-gray-200 bg-gray-50">
          <p className="text-xs font-semibold text-gray-500 mb-1">
            {isZh ? "AI 摘要" : "AI summary"}
            <span className="font-normal text-gray-400">
              {isZh ? " · 本期快讯由 AI 整理" : " · this digest is compiled by AI"}
              {dComment ? "" : isZh ? "，尚未经 Jason 点评" : ", not yet reviewed by Jason"}
            </span>
          </p>
          <p className="text-sm text-gray-600 leading-relaxed">{dJasonSays}</p>
        </div>
      )}

      {/* News items */}
      <div className="space-y-4">
        {digest.items.map((item, idx) => {
          const cfg = categoryConfig[item.category] || {
            color: "bg-gray-50 text-gray-700",
            icon: "📌",
            en: item.category,
          };
          const displayTitle =
            lang === "en" && item.titleEn ? item.titleEn : item.title;
          const displaySummary =
            lang === "en" && item.summaryEn ? item.summaryEn : item.summary;
          return (
            <article
              key={idx}
              className="group border border-gray-100 rounded-xl p-5 hover:border-gray-200 hover:shadow-sm transition-all"
            >
              <div className="flex items-start gap-3">
                <span className="text-lg mt-0.5 shrink-0">{cfg.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${cfg.color}`}
                    >
                      {isZh ? item.category : cfg.en || item.category}
                    </span>
                    <span className="text-xs text-gray-400">{item.source}</span>
                  </div>
                  <h2 className="text-base font-semibold text-gray-900 mb-1.5">
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-blue-600 transition-colors"
                      >
                        {displayTitle}
                        <span className="text-gray-300 ml-1 text-sm">↗</span>
                      </a>
                    ) : (
                      displayTitle
                    )}
                  </h2>
                  <p className="text-sm text-gray-500 leading-relaxed">
                    {displaySummary}
                  </p>
                  {(() => {
                    const crossLinks = findCrossLinks(
                      `${item.title} ${item.summary}`,
                      lang
                    );
                    return crossLinks.length > 0 ? (
                      <div className="flex items-center gap-2 mt-2">
                        {crossLinks.map((cl) => (
                          <Link
                            key={cl.href}
                            href={cl.href}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-gray-50 text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <span>📎</span> {cl.label}
                          </Link>
                        ))}
                      </div>
                    ) : null;
                  })()}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* 💰 AI 融资速递 */}
      {digest.funding && digest.funding.length > 0 && (
        <div className="mt-8">
          <h2 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span>💰</span>
            {isZh ? "AI 融资速递" : "AI Funding Roundup"}
          </h2>
          <div className="space-y-3">
            {digest.funding.map((card, i) => {
              // 英文页用英文版字段（缺哪个回退中文）
              const f = !isZh && card.en ? { ...card, ...Object.fromEntries(Object.entries(card.en).filter(([, v]) => v)) } : card;
              return (
              <div
                key={i}
                className="border border-gray-100 rounded-xl p-4 bg-gradient-to-br from-amber-50/40 to-white"
              >
                <div className="flex items-baseline justify-between gap-3 flex-wrap mb-1.5">
                  <h3 className="text-sm font-semibold text-gray-900">
                    {f.url ? (
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-blue-600 transition-colors"
                      >
                        {f.company}
                        <span className="text-gray-300 ml-1 text-xs">↗</span>
                      </a>
                    ) : (
                      f.company
                    )}
                  </h3>
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    {f.round && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                        {f.round}
                      </span>
                    )}
                    {f.amount && (
                      <span className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 font-semibold">
                        {f.amount}
                      </span>
                    )}
                    {f.valuation && (
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        {isZh ? "估值 " : "Val. "}
                        {f.valuation}
                      </span>
                    )}
                  </div>
                </div>
                {f.investors && (
                  <p className="text-xs text-gray-400 mb-1">
                    {isZh ? "投资方：" : "Investors: "}
                    {f.investors}
                  </p>
                )}
                {f.pitch && (
                  <p className="text-sm text-gray-600 leading-relaxed">{f.pitch}</p>
                )}
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Prev / Next navigation */}
      <div className="mt-12 flex items-center justify-between border-t border-gray-100 pt-6">
        {prevDigest ? (
          <Link
            href={`/${lang}/news/${prevDigest.slug}`}
            className="group flex items-center gap-2 text-sm text-gray-500 hover:text-blue-600 transition-colors"
          >
            <span className="text-lg group-hover:-translate-x-0.5 transition-transform">&larr;</span>
            <div>
              <p className="text-xs text-gray-400">{isZh ? "上一期" : "Previous"}</p>
              <p className="font-medium">{digestTitle(prevDigest, lang)}</p>
            </div>
          </Link>
        ) : (
          <div />
        )}
        {nextDigest ? (
          <Link
            href={`/${lang}/news/${nextDigest.slug}`}
            className="group flex items-center gap-2 text-sm text-gray-500 hover:text-blue-600 transition-colors text-right"
          >
            <div>
              <p className="text-xs text-gray-400">{isZh ? "下一期" : "Next"}</p>
              <p className="font-medium">{digestTitle(nextDigest, lang)}</p>
            </div>
            <span className="text-lg group-hover:translate-x-0.5 transition-transform">&rarr;</span>
          </Link>
        ) : (
          <div />
        )}
      </div>

      {/* Subscribe CTA */}
      <div className="mt-12 text-center border-t border-gray-100 pt-10">
        <p className="text-sm text-gray-500 mb-3">
          {isZh
            ? "订阅获取每日 AI 快讯推送 + 免费出海手册"
            : "Subscribe for daily AI updates + free playbook"}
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
