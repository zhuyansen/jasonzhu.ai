import { notFound } from "next/navigation";
import Link from "@/components/Link";
import Image from "next/image";
import { getAllPosts, getPostBySlug, getWeeklyIssues, WEEKLY_SERIES, type BlogPostMeta } from "@/lib/mdx";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import SubscribeForm from "@/components/SubscribeForm";
import TrackedLink from "@/components/TrackedLink";
import PromptsSubscribe from "@/app/[lang]/prompts/claude-opus-5-5/PromptsSubscribe";
import { heardFromProps, isFrozenPath } from "@/lib/frozen-pages";
import { personBio } from "@/lib/bio";
import ArticleActions from "@/components/ArticleActions";
import ArticleImage from "@/components/ArticleImage";
import CoverImageZoom from "@/components/CoverImageZoom";
import ViewCounter from "@/components/ViewCounter";
import LikeButton from "@/components/LikeButton";
import GiscusComments from "@/components/GiscusComments";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import { extractFaq, faqJsonLd } from "@/lib/faq";
import { tagLabel } from "@/lib/tag-labels";
import { AUTHOR_NAME, PERSON_ID, workNode, workRef, worksCitedIn } from "@/lib/profiles";
import { fitTitle, fitDescription } from "@/lib/social";
import GeoCoreLinksCard from "@/components/GeoCoreLinksCard";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ lang: string; slug: string }>;
}

// 所有 slug 都在 generateStaticParams 里；未知 slug 直接按未匹配路由 404（走 global-not-found，完整 SSR）
export const dynamicParams = false;

export async function generateStaticParams() {
  const posts = getAllPosts();
  return posts.flatMap((post) => [
    { lang: "zh", slug: post.slug },
    { lang: "en", slug: post.slug },
  ]);
}

const SITE_URL = "https://jasonzhu.ai";

/** 核心英文 GEO 落地页的精简 <title>（≤60 字符，避免截断核心词，页面 H1 仍保持完整标题） */
const EN_SEO_TITLES: Record<string, string> = {
  "indie-payments-report-2026": "2026 Indie Payments Report: 200,000 Checkout Links Analyzed",
  "choose-payment-platform-2026": "Best Indie Payment Platforms (2026): 8 Compared + 200K Data",
  "agent-skill-security-audit-200": "AI Agent Skills Security: 97.8% Had No Grade (June 2026)",
};

/**
 * 冻结页的「相关文章」里照旧显示改名前的标题，页面 HTML 才不会变（冻结期到 2027-01-01，规则见 lib/frozen-pages.ts）。
 * 解冻时连同这个表一起删：旧标题说过头了（97.8% 是没有我们的评级，不是没人审过），2026-12-23 已更正。
 */
const FROZEN_RELATED_TITLES_EN: Record<string, string> = {
  "agent-skill-security-audit-200": "I Audited 200+ Open-Source AI Agent Skills: In June 2026, 97.8% Had Never Had a Security Review",
};

/** 撰稿人主页是 X 账号时取出 @handle，给 twitter:creator 用 */
function xHandle(url?: string) {
  const m = url?.match(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]+)\/?$/);
  return m ? `@${m[1]}` : undefined;
}

/** 显示宽度：中日韩文字和全角标点算 2（一个汉字在搜索结果里约占两个英文字母宽），其余算 1 */
function displayWidth(s: string) {
  let w = 0;
  for (const ch of s) w += /[⺀-鿿豈-﫿＀-￯]/.test(ch) ? 2 : 1;
  return w;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const post = getPostBySlug(slug, lang === "en" ? "en" : "zh");
  if (!post) return {};

  // 投稿文的作者是撰稿人（post.author），其余是站点作者
  const isEn = lang === "en";
  const byline = isEn
    ? post.author ? `guest article by ${post.author.name}` : `article by ${AUTHOR_NAME}`
    : post.author ? `${post.author.name} 的投稿文章` : `${AUTHOR_NAME} 的博客文章`;
  const fallbackDesc = isEn
    ? `${post.title} — ${byline}, with hands-on analysis and practical takeaways on ${post.category}.`
    : `${post.title} - ${byline}，涵盖${post.category}领域的深度分析与实战经验分享。`;
  // 摘要够长就用摘要。中文按显示宽度判断：以前一律要求 50 个字符，55 篇 24–49 字的中文手写摘要被换成了上面的套话（2026-11-26 改）
  const excerptLongEnough = !!post.excerpt && (isEn ? post.excerpt.length >= 50 : displayWidth(post.excerpt) >= 40);
  const description = fitDescription(excerptLongEnough ? post.excerpt : fallbackDesc);

  const seoTitle = lang === "en" && EN_SEO_TITLES[slug] ? EN_SEO_TITLES[slug] : post.title;

  return {
    title: fitTitle(seoTitle),
    description,
    // <meta name="author">：根布局默认是 Jason Zhu，投稿文换成撰稿人
    ...(post.author ? { authors: [{ name: post.author.name, url: post.author.url }] } : {}),
    alternates: {
      // 未翻译的 en 页是中文内容的复制，canonical 指回 zh 版，
      // 避免 GSC「重复网页，Google 选择的规范网页与用户指定的不同」
      canonical:
        lang === "en" && !post.hasEnglish
          ? `${SITE_URL}/zh/blog/${slug}`
          : `${SITE_URL}/${lang}/blog/${slug}`,
      languages: post.hasEnglish
        ? {
            zh: `${SITE_URL}/zh/blog/${slug}`,
            en: `${SITE_URL}/en/blog/${slug}`,
            "x-default": `${SITE_URL}/zh/blog/${slug}`,
          }
        : {
            zh: `${SITE_URL}/zh/blog/${slug}`,
            "x-default": `${SITE_URL}/zh/blog/${slug}`,
          },
      types: {
        "text/markdown": `${SITE_URL}/api/md/${lang}/blog/${slug}`,
      },
    },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      url: `${SITE_URL}/${lang}/blog/${slug}`,
      publishedTime: post.date,
      modifiedTime: post.updated || post.date,
      authors: [post.author?.name ?? AUTHOR_NAME],
      tags: post.tags.map((t) => tagLabel(t, lang)),
      ...(post.coverImage
        ? { images: [{ url: `${SITE_URL}${post.coverImage}`, width: 1536, height: 1024, alt: post.title }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      creator: post.author ? xHandle(post.author.url) : "@GoSailGlobal",
      ...(post.coverImage ? { images: [`${SITE_URL}${post.coverImage}`] } : {}),
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { lang: rawLang, slug } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const dict = await getDictionary(lang);
  const post = getPostBySlug(slug, lang);
  if (!post) notFound();

  // 出海选品周报的文章属于出海专题下的周报板块：面包屑是 首页 / 出海专题 / 选品周报，返回链接和期数导航指向周报目录
  const isWeekly = post.series === WEEKLY_SERIES;
  const issues = isWeekly ? getWeeklyIssues() : [];
  const trail = isWeekly
    ? [
        { name: lang === "zh" ? "出海专题" : "Going global", href: `/${lang}/go-global` },
        { name: lang === "zh" ? "选品周报" : "Weekly", href: `/${lang}/go-global/weekly` },
      ]
    : [{ name: lang === "zh" ? "博客" : "Blog", href: `/${lang}/blog` }];
  const section = trail[trail.length - 1];
  // 英文页：分类显示英文名；相关文章有英文版的显示英文标题
  const categoryMap = (dict.blog.categoryMap ?? {}) as Record<string, string>;
  const catLabel = (c: string) => categoryMap[c] || c;

  // Related posts: shared tags weighted highest, then same category, newest first
  const relatedPosts = getAllPosts()
    .filter((p) => p.slug !== slug)
    .map((p) => {
      const sharedTags = p.tags.filter((t) => post.tags.includes(t)).length;
      const sameCategory = p.category === post.category ? 1 : 0;
      return { ...p, score: sharedTags * 2 + sameCategory };
    })
    .filter((p) => p.score > 0)
    .sort(
      (a, b) => b.score - a.score || (a.date < b.date ? 1 : -1)
    )
    .slice(0, 3);

  // Breadcrumb JSON-LD
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: lang === "zh" ? "首页" : "Home",
        item: `${SITE_URL}/${lang}`,
      },
      ...trail.map((t, i) => ({
        "@type": "ListItem",
        position: i + 2,
        name: t.name,
        item: `${SITE_URL}${t.href}`,
      })),
      {
        "@type": "ListItem",
        position: trail.length + 2,
        name: post.title,
        item: `${SITE_URL}/${lang}/blog/${slug}`,
      },
    ],
  };

  // 文中引用的作品（frontmatter 的 doi，以及正文里出现的 DOI、GitHub 仓库、PyPI 页）。
  // 文章只用 citation 指向它们：文章不是数据集，不写 DOI 当自己的 identifier / sameAs。
  const citedWorks = worksCitedIn(`${post.doi ?? ""}\n${post.content}`);

  const frozen = isFrozenPath(`/${lang}/blog/${slug}`);
  const partnerOf = (href?: string) => {
    try {
      return href ? new URL(href).hostname.replace(/^www\./, "") : slug;
    } catch {
      return slug;
    }
  };

  // Article JSON-LD structured data
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt || post.title,
    ...(!frozen ? { inLanguage: lang === "zh" ? "zh-CN" : "en", articleSection: catLabel(post.category) } : {}),
    datePublished: post.date,
    dateModified: post.updated || post.date,
    // 投稿文的作者是撰稿人（主页未知就没有 url）；publisher 始终链接到 Entity Home @id
    author: post.author
      ? { "@type": "Person", name: post.author.name, url: post.author.url }
      : { "@type": "Person", "@id": PERSON_ID, name: AUTHOR_NAME, url: SITE_URL },
    publisher: {
      "@type": "Person",
      "@id": PERSON_ID,
      name: AUTHOR_NAME,
      url: SITE_URL,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}/${lang}/blog/${slug}`,
    },
    image: post.coverImage
      ? `${SITE_URL}${post.coverImage}`
      : `${SITE_URL}/${lang}/blog/${slug}/opengraph-image`,
    keywords: post.tags.map((t) => tagLabel(t, lang)).join(", "),
    ...(citedWorks.length ? { citation: citedWorks.map(workRef) } : {}),
  };

  // 文中引用的作品各自一个节点（数据集、论文、开源工具），作者指向 #person。
  // 节点和 /research、/backlink-spam-list 上的同一个作品完全一样（src/lib/profiles.ts 的 WORKS）。
  const worksJsonLd = citedWorks.length
    ? { "@context": "https://schema.org", "@graph": citedWorks.map(workNode) }
    : null;

  // FAQPage JSON-LD：文章含「## 常见问题」段落时自动生成
  const faqItems = extractFaq(post.content);

  // 文末作者卡：投稿文是撰稿人（链到撰稿人主页），不显示 Jason 的
  const authorCard = post.author
    ? {
        name: post.author.name,
        title: lang === "zh" ? "投稿作者" : "Guest author",
        href: post.author.url,
        cta: lang === "zh" ? "作者主页" : "Author's profile",
      }
    : {
        name: AUTHOR_NAME,
        // 非冻结页用本人标准简介（ops/geo/entity-bios.json，2026-12-01）；冻结页保持原来的头衔，解冻后自动换
        title: frozen ? dict.blog.authorTitle : personBio(lang),
        href: "https://x.com/GoSailGlobal",
        cta: dict.blog.followOnX,
      };

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleJsonLd),
        }}
      />
      {worksJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(worksJsonLd),
          }}
        />
      )}
      {faqItems.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqJsonLd(faqItems)),
          }}
        />
      )}
      {/* Breadcrumb navigation */}
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-400">
        <ol className="flex items-center gap-1">
          <li>
            <Link href={`/${lang}`} className="hover:text-gray-600">
              {lang === "zh" ? "首页" : "Home"}
            </Link>
          </li>
          {trail.map((t) => (
            <li key={t.href} className="flex items-center gap-1">
              <span>/</span>
              <Link href={t.href} className="hover:text-gray-600">
                {t.name}
              </Link>
            </li>
          ))}
          <li>/</li>
          <li className="text-gray-600 truncate max-w-[200px]">{post.title}</li>
        </ol>
      </nav>
      {/* Back link */}
      <Link
        href={section.href}
        className="inline-flex items-center text-sm text-gray-400 hover:text-gray-600 mb-8"
      >
        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        {isWeekly ? (lang === "zh" ? "返回全部周报" : "All issues") : dict.blog.backToBlog}
      </Link>

      {/* Header */}
      <header className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
            {catLabel(post.category)}
          </span>
          <span className="text-sm text-gray-400">{post.date}</span>
          {post.updated && post.updated !== post.date && (
            <span className="text-sm text-gray-400">
              · {lang === "zh" ? "更新于" : "Updated"} {post.updated}
            </span>
          )}
          <ViewCounter slug={slug} />
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
          {post.title}
        </h1>
        {/* 投稿文：标题下写明撰稿人（Jason 自己的文章不加这行，作者卡在文末） */}
        {post.author && (
          <p className="mt-3 text-sm text-gray-500">
            {lang === "zh" ? "撰稿人：" : "Author: "}
            {post.author.url ? (
              <a
                href={post.author.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-gray-700 hover:text-gray-900 hover:underline"
              >
                {post.author.name}
              </a>
            ) : (
              <span className="font-medium text-gray-700">{post.author.name}</span>
            )}
          </p>
        )}
        {post.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 bg-gray-100 text-gray-500 rounded-full text-xs"
              >
                #{tagLabel(tag, lang)}
              </span>
            ))}
          </div>
        )}

        {/* 设为 Google 首选来源、用 AI 总结：冻结页不显示 */}
        {!frozen && (
          <div className="mt-5">
            <ArticleActions lang={lang} url={`${SITE_URL}/${lang}/blog/${slug}`} />
          </div>
        )}

        {/* Tweet link */}
        {post.tweetUrl && (
          <div className="mt-5">
            <a
              href={post.tweetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              {lang === "zh" ? "在 X 上讨论本文" : "Discuss on X"}
              <span className="text-gray-300 text-xs">↗</span>
            </a>
          </div>
        )}
      </header>

      {isWeekly && <WeeklyNav issue={post.issue ?? 0} issues={issues} lang={lang} />}

      {/* Cover image (hero) — next/image: 自动 AVIF/WebP + srcset，priority 保 LCP；非冻结页支持点击灯箱放大防 DeadClick */}
      {post.coverImage &&
        (frozen ? (
          <div className="mb-8 rounded-2xl overflow-hidden border border-gray-100 bg-gray-50">
            <Image
              src={post.coverImage}
              alt={post.title}
              width={1536}
              height={1024}
              priority
              sizes="(max-width: 768px) 100vw, 768px"
              className="w-full h-auto block"
            />
          </div>
        ) : (
          <CoverImageZoom src={post.coverImage} alt={post.title} lang={lang}>
            <Image
              src={post.coverImage}
              alt={post.title}
              width={1536}
              height={1024}
              priority
              sizes="(max-width: 768px) 100vw, 768px"
              className="w-full h-auto block"
            />
          </CoverImageZoom>
        ))}

      {/* Content */}
      <div className="prose">
        <MDXRemote
          source={post.content}
          options={{
            mdxOptions: {
              remarkPlugins: [remarkGfm],
              rehypePlugins: [rehypeHighlight, rehypeSlug],
            },
          }}
          components={{
            // 页面标题已经是 H1；正文里的「# 标题」（12 篇文章开头重复了一遍标题）降为 H2，一页只有一个 H1
            // （OpenSEO 2026-11-19 报 12 页多个 H1）
            h1: (props) => <h2 {...props} />,
            // 推广链接（带邀请码、有返佣）在 md 里写成 [文字](网址 "sponsored")：渲染成 rel="sponsored"，不显示这个 title。
            // 非冻结页同时记 GA4 referral_click 转化事件（2026-11-26 起），外链默认新标签打开以免打断长文阅读
            a: ({ title, ...props }) => {
              if (title === "sponsored") {
                return !frozen && props.href ? (
                  <TrackedLink
                    {...props}
                    href={props.href}
                    target="_blank"
                    rel="sponsored noopener noreferrer"
                    event="referral_click"
                    params={{ partner: partnerOf(props.href), slug }}
                  />
                ) : (
                  <a {...props} rel="sponsored" />
                );
              }
              if (!frozen && props.href && /^https?:\/\//i.test(props.href)) {
                return (
                  <TrackedLink
                    title={title}
                    {...props}
                    href={props.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                );
              }
              return <a title={title} {...props} />;
            },
            img: (props) => {
              const src = props.src?.replace(/^public\//, "/") || "";
              const alt = props.alt || "";
              if (frozen) {
                // 正文图原图直出（不走 next/image），懒加载：滚到附近才下载，长文不再一打开就下全部图片
                // eslint-disable-next-line @next/next/no-img-element
                return <img {...props} alt={alt} src={src} loading="lazy" decoding="async" />;
              }
              return <ArticleImage {...props} alt={alt} src={src} lang={lang} />;
            },
          }}
        />
      </div>

      {isWeekly && (
        <div className="mt-10">
          <WeeklyNav issue={post.issue ?? 0} issues={issues} lang={lang} />
        </div>
      )}

      {/* Like Button */}
      <div className="mt-10 flex justify-center">
        <LikeButton slug={slug} />
      </div>

      {/* Subscribe CTA：未冻结英文博客改用英文 Top 50 提示词订阅框（替代中文手册），冻结页保持原组件不变 */}
      <div className="mt-12">
        {lang === "en" && !frozen ? (
          <div id="subscribe-cta" className="scroll-mt-24">
            <PromptsSubscribe lang="en" where={`blog-${slug}`} {...heardFromProps(`/${lang}/blog/${slug}`)} />
          </div>
        ) : (
          <SubscribeForm source={`blog-${slug}`} lang={lang} dict={dict} {...heardFromProps(`/${lang}/blog/${slug}`)} />
        )}
      </div>

      {/* Related Posts */}
      {relatedPosts.length > 0 && (
        <div className="mt-12">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {lang === "zh" ? "相关文章" : "Related Posts"}
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {relatedPosts.map((rp) => (
              <Link
                key={rp.slug}
                href={`/${lang}/blog/${rp.slug}`}
                className="block p-4 rounded-lg border border-gray-200 hover:border-[var(--primary)] hover:shadow-sm transition-all"
              >
                <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full mb-2">
                  {catLabel(rp.category)}
                </span>
                <p className="text-sm font-medium text-gray-900 line-clamp-2 leading-snug">
                  {lang === "en" && rp.titleEn ? (frozen && FROZEN_RELATED_TITLES_EN[rp.slug]) || rp.titleEn : rp.title}
                </p>
                <p className="text-xs text-gray-400 mt-2">{rp.date}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 核心 GEO 月榜、开源研究与服务/工具直达（仅非冻结页显示，严守 GEO 实验冻结边界） */}
      {!frozen && <GeoCoreLinksCard lang={lang} compact />}

      {/* Comments */}
      <div className="mt-12">
        <GiscusComments lang={lang} />
      </div>

      {/* Footer */}
      <div className="mt-8 pt-8 border-t border-gray-100">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-900">{authorCard.name}</p>
            <p className="text-sm text-gray-500">{authorCard.title}</p>
          </div>
          {authorCard.href && (
            <a
              href={authorCard.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[var(--primary)] hover:underline"
            >
              {authorCard.cta}
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

/** 出海选品周报的期数导航：第几期、上一期、全部周报、下一期 */
function WeeklyNav({ issue, issues, lang }: { issue: number; issues: BlogPostMeta[]; lang: Locale }) {
  const isZh = lang === "zh";
  const older = issues.find((p) => p.issue === issue - 1);
  const newer = issues.find((p) => p.issue === issue + 1);
  return (
    <nav
      aria-label={isZh ? "周报期数" : "Issues"}
      className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/50 px-4 py-3 text-sm"
    >
      <span className="font-medium text-blue-700">{isZh ? `出海选品周报 · 第 ${issue} 期` : `Weekly · Issue ${issue}`}</span>
      <span className="flex items-center gap-4 text-gray-500">
        {older && (
          <Link href={`/${lang}/blog/${older.slug}`} className="hover:text-gray-900">
            {isZh ? "← 上一期" : "← Previous"}
          </Link>
        )}
        <Link href={`/${lang}/go-global/weekly`} className="hover:text-gray-900">
          {isZh ? "全部周报" : "All issues"}
        </Link>
        {newer && (
          <Link href={`/${lang}/blog/${newer.slug}`} className="hover:text-gray-900">
            {isZh ? "下一期 →" : "Next →"}
          </Link>
        )}
      </span>
    </nav>
  );
}
