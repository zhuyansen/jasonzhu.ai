import Link from "@/components/Link";
import { getAllPosts } from "@/lib/mdx";
import BlogCard from "@/components/BlogCard";
import SubscribeForm from "@/components/SubscribeForm";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import { heardFromProps, isFrozenPath } from "@/lib/frozen-pages";
import { GEO_SKILLS } from "@/lib/geo-skills";

function IconBox({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="w-9 h-9 rounded-lg bg-gray-50 border border-gray-200/70 text-gray-700 flex items-center justify-center shrink-0"
    >
      {children}
    </span>
  );
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const frozen = isFrozenPath(`/${lang}`);
  const dict = await getDictionary(lang);
  // Pinned posts shown first, then fill remaining slots with latest posts
  const pinnedSlugs = [
    "x-growth-handbook",
    "jasonzhu-ai-site-building-journey",
  ];
  const allPosts = getAllPosts();
  const pinned = pinnedSlugs
    .map((s) => allPosts.find((p) => p.slug === s))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const rest = allPosts
    .filter((p) => !pinnedSlugs.includes(p.slug))
    .slice(0, 6 - pinned.length);
  const posts = [...pinned, ...rest];

  return (
    <>
      {/* Hero — restrained craft: 1 primary CTA card + quiet free resource links */}
      <section className="border-b border-gray-100 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-16">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8">
            {/* Left: site identity */}
            <div className="max-w-xl">
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900">
                Jason<span className="text-[var(--primary)]">Zhu</span>.AI
              </h1>
              <p className="mt-3 text-gray-600 text-base leading-relaxed">
                {dict.home.siteDesc}
              </p>
              {frozen ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-gray-600">
                  <Link href={`/${lang}/go-global`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "出海专题路线图 →" : "Go Global Roadmap →"}
                  </Link>
                  <Link href={`/${lang}/research`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "论文与开源研究 →" : "Research & Datasets →"}
                  </Link>
                  <Link href={`/${lang}/geo`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "Jason Zhu GEO 月榜 →" : "Jason Zhu GEO Hub →"}
                  </Link>
                  <Link href={`/${lang}/go-global/ai-readiness`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "AI 网站诊断 →" : "AI Readiness Audit →"}
                  </Link>
                </div>
              ) : (
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-gray-600">
                  <Link href={`/${lang}/go-global`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "出海专题路线图 →" : "Go Global Roadmap →"}
                  </Link>
                  <Link href={`/${lang}/research`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "论文与开源研究 →" : "Research & Datasets →"}
                  </Link>
                  <Link href={`/${lang}/geo`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "Jason Zhu GEO 月榜 →" : "Jason Zhu GEO Hub →"}
                  </Link>
                  <Link href={`/${lang}/skills`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? `开源 GEO Skills (${GEO_SKILLS.length}) →` : `Open-Source GEO Skills (${GEO_SKILLS.length}) →`}
                  </Link>
                  <Link href={`/${lang}/go-global/ai-readiness`} className="hover:text-[var(--primary)] transition-colors">
                    {lang === "zh" ? "AI 网站诊断 →" : "AI Readiness Audit →"}
                  </Link>
                </div>
              )}
            </div>

            {/* Right: 1 primary CTA card + quiet text rows */}
            <div className="w-full md:w-[360px] shrink-0">
              <Link
                href={`/${lang}/club`}
                className="group block px-5 py-4 bg-gray-900 rounded-xl hover:bg-gray-800 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">
                      {lang === "zh" ? "GoSail Club 启航会" : "GoSail Club"}
                    </p>
                    <p className="text-xs text-gray-300 mt-1 truncate">
                      {lang === "zh"
                        ? "出海、X 增长与 GEO 实战社群 · ¥365/年"
                        : "AI going-global community · ¥365/yr"}
                    </p>
                  </div>
                  <span className="text-xs text-white font-medium whitespace-nowrap bg-white/15 px-3 py-1.5 rounded-lg group-hover:bg-white/25 transition-colors shrink-0">
                    {lang === "zh" ? "了解会员 →" : "Join →"}
                  </span>
                </div>
              </Link>

              {frozen ? (
                <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                  <Link
                    href={`/${lang}/handbook`}
                    className="group flex items-center justify-between gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <span className="text-xs text-gray-600 group-hover:text-gray-900 truncate">
                      {lang === "zh"
                        ? "免费领 · AIP 出海自媒体实战手册（14 天 X 增长闭环）"
                        : `${dict.home.handbookTitle} · ${dict.home.getHandbook}`}
                    </span>
                    <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                  </Link>
                  <Link
                    href={`/${lang}/ai-learning-guide`}
                    className="group flex items-center justify-between gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <span className="text-xs text-gray-600 group-hover:text-gray-900 truncate">
                      {lang === "zh"
                        ? "免费领 · 10 大平台 AI 免费学习全景图"
                        : "Free AI Learning Map · 10 Platforms"}
                    </span>
                    <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                  </Link>
                </div>
              ) : (
                <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                  <Link
                    href={`/${lang}/handbook`}
                    className="group flex items-center justify-between gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <span className="text-xs text-gray-600 group-hover:text-gray-900 truncate">
                      {lang === "zh"
                        ? "免费领 · AIP 出海自媒体实战手册（14 天 X 增长闭环）"
                        : `${dict.home.handbookTitle} · ${dict.home.getHandbook}`}
                    </span>
                    <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                  </Link>
                  <Link
                    href={`/${lang}/ai-learning-guide`}
                    className="group flex items-center justify-between gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <span className="text-xs text-gray-600 group-hover:text-gray-900 truncate">
                      {lang === "zh"
                        ? "免费领 · 10 大平台 AI 免费学习全景图"
                        : "Free AI Learning Map · 10 Platforms"}
                    </span>
                    <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                  </Link>
                  <Link
                    href={`/${lang}/skills`}
                    className="group flex items-center justify-between gap-3 px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <span className="text-xs text-gray-600 group-hover:text-gray-900 truncate">
                      {lang === "zh"
                        ? `免费开源 · ${GEO_SKILLS.length} 套 GEO / SEO Agent Skills（SKILL.md）`
                        : `Open-Source · ${GEO_SKILLS.length} GEO & SEO Agent Skills (SKILL.md)`}
                    </span>
                    <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Latest Posts — main content area */}
      {posts.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">{dict.home.latestPosts}</h2>
            <Link
              href={`/${lang}/blog`}
              className="text-sm text-[var(--primary)] hover:underline"
            >
              {dict.home.viewAll} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {posts.map((post) => (
              <BlogCard key={post.slug} post={post} lang={lang} categoryMap={dict.blog.categoryMap} />
            ))}
          </div>
        </section>
      )}

      {/* Subscribe */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
        <SubscribeForm source="homepage" lang={lang} dict={dict} {...heardFromProps(`/${lang}`)} />
      </section>

      {/* About — 站点导览 + E-E-A-T 作者信号 */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <h2 className="text-xl font-bold text-gray-900 mb-4">
          {lang === "zh" ? "关于这个站" : "About This Site"}
        </h2>
        {lang === "zh" ? (
          <div className="text-sm text-gray-600 leading-7 space-y-3">
            <p>
              我是 <strong className="text-gray-900">Jason Zhu（祝彦森）</strong>
              ，前搜广推与知识图谱算法工程师，现在全职做独立开发出海、X 增长和 GEO 实战研究。这个站上的每一份数据与教程都来自第一手实操——花了多少钱、踩了什么坑、真实转化与引用率是多少，全部透明写明。
            </p>
            <p>
              三条核心主线：
              <Link href="/zh/go-global" className="font-semibold text-gray-900 hover:text-[var(--primary)] hover:underline">
                独立开发者出海专题
              </Link>
              （
              <Link href="/zh/go-global/payments" className="text-[var(--primary)] hover:underline">
                9 家跨境收款/MoR 净到手实测
              </Link>
              、英国/美国公司注册与年审实录）、<strong className="text-gray-900">X 增长与自媒体变现</strong>
              （
              <Link href="/zh/handbook" className="text-[var(--primary)] hover:underline">
                14 天 X 平台写作与变现闭环手册
              </Link>
              、GoSail Lab 面向出海品牌的营销合作伙伴）、
              <Link href="/zh/geo" className="font-semibold text-gray-900 hover:text-[var(--primary)] hover:underline">
                Jason Zhu GEO 与 AI 可见度
              </Link>
              （
              <Link href="/zh/go-global/ai-readiness" className="text-[var(--primary)] hover:underline">
                26 项 AI 就绪度体检
              </Link>
              、
              <Link href="/zh/geo/payments-mor" className="text-[var(--primary)] hover:underline">
                月度 4 引擎 AI 推荐榜
              </Link>
              、
              <Link href="/zh/skills" className="text-[var(--primary)] hover:underline">
                开源 GEO / SEO Skills（{GEO_SKILLS.length} 套 SKILL.md）
              </Link>
              与{" "}
              <Link href="/zh/research" className="text-[var(--primary)] hover:underline">
                实证工作论文与开源数据集
              </Link>
              ）。每天另有一份{" "}
              <Link href="/zh/news" className="text-[var(--primary)] hover:underline">
                AI 快讯
              </Link>
              追踪行业关键动态。
            </p>
            <p>
              第一次来？想系统出海先看{" "}
              <Link href="/zh/go-global" className="text-[var(--primary)] hover:underline">
                出海专题路线图
              </Link>
              ；看原始数据和论文直接进{" "}
              <Link href="/zh/research" className="text-[var(--primary)] hover:underline">
                开源研究页
              </Link>
              ；想把 GEO / SEO 规范直接装进 Claude Code 或 Cursor，直接进{" "}
              <Link href="/zh/skills" className="text-[var(--primary)] hover:underline">
                开源 GEO Skills 技能库
              </Link>
              ；想测网站在 ChatGPT / Perplexity / Google AI 里的可见度，直接进{" "}
              <Link href="/zh/geo" className="text-[var(--primary)] hover:underline">
                Jason Zhu GEO 月榜
              </Link>
              或跑一次{" "}
              <Link href="/zh/go-global/ai-readiness" className="text-[var(--primary)] hover:underline">
                AI 就绪度体检
              </Link>
              。
            </p>
          </div>
        ) : (
          <div className="text-sm text-gray-600 leading-7 space-y-3">
            <p>
              I&apos;m <strong className="text-gray-900">Jason Zhu</strong>, a
              former search, recommendation, and knowledge-graph algorithm
              engineer, now writing about AI, going global, and GEO full-time.
              Every benchmark and tutorial here comes from first-hand practice —
              real costs, real pitfalls, and open datasets.
            </p>
            <p>
              Three tracks:{" "}
              <Link href={`/${lang}/go-global`} className="font-semibold text-gray-900 hover:text-[var(--primary)] hover:underline">
                indie founders going global
              </Link>{" "}
              (cross-border MoR payments, UK/US company setup, technical SEO),{" "}
              <Link href={`/${lang}/geo`} className="font-semibold text-gray-900 hover:text-[var(--primary)] hover:underline">
                Jason Zhu GEO &amp; AI visibility
              </Link>{" "}
              (monthly 4-engine AI Answer Indices, Top 100 AI Readiness audit,
              and a free{" "}
              <Link href={`/${lang}/go-global/ai-readiness`} className="text-[var(--primary)] hover:underline">
                26-check AI Readiness tool
              </Link>
              ), and{" "}
              <Link href={`/${lang}/research`} className="font-semibold text-gray-900 hover:text-[var(--primary)] hover:underline">
                open empirical research
              </Link>{" "}
              (working papers &amp; CC-BY-4.0 datasets on Zenodo and SSRN). Plus
              a daily{" "}
              <Link href={`/${lang}/news`} className="text-[var(--primary)] hover:underline">
                AI news digest
              </Link>
              .
            </p>
          </div>
        )}
      </section>

      {/* Projects & Core Hubs */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <h2 className="text-xl font-bold text-gray-900 mb-6">{dict.home.myProjects}</h2>
        {frozen ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 出海专题首页与开源研究页：站内两大旗舰内容枢纽，首页下方并排直达 */}
            <Link
              href={`/${lang}/go-global`}
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.5-2.5 4-5.5 4-9s-1.5-6.5-4-9m0 18c-2.5-2.5-4-5.5-4-9s1.5-6.5 4-9M3.5 9h17M3.5 15h17" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  {dict.home.goGlobalTitle}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.goGlobalDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </Link>
            <Link
              href={`/${lang}/research`}
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6M7 4h7l5 5v11a1 1 0 01-1 1H7a1 1 0 01-1-1V5a1 1 0 011-1z" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  {dict.home.researchTitle}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.researchDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </Link>
            <Link
              href={`/${lang}/geo`}
              className="group md:col-span-2 flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 15v-4m5 4V7m5 8v-6" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  {lang === "zh"
                    ? "Jason Zhu GEO · 月度 AI 推荐榜与 Top 100 AI 可读性实测"
                    : "Jason Zhu GEO · Monthly AI Answer Indices & Top 100 AI Readiness"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {lang === "zh"
                    ? "四大 AI 引擎收款/MoR 推荐月榜（151 份实测）、中国出海 AI 工具月榜与 Top 100 AI SaaS 可读性实测，全量公开 CSV。"
                    : "4-engine AI SaaS Payments & MoR Answer Index (151 live answers), China-Originated AI Tools Index, and Top 100 AI Readiness audit — open CC BY 4.0 CSVs."}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </Link>
            <a
              href="https://agentskillshub.top"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  Agent Skills Hub
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.agentSkillsDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </a>
            <a
              href="https://gosaillab.com"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8M14 7h7v7" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  GoSail Lab
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.goSailDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 出海专题首页与开源研究页：站内两大旗舰内容枢纽，首页下方并排直达 */}
            <Link
              href={`/${lang}/go-global`}
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.5-2.5 4-5.5 4-9s-1.5-6.5-4-9m0 18c-2.5-2.5-4-5.5-4-9s1.5-6.5 4-9M3.5 9h17M3.5 15h17" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  {dict.home.goGlobalTitle}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.goGlobalDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </Link>
            <Link
              href={`/${lang}/research`}
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6M7 4h7l5 5v11a1 1 0 01-1 1H7a1 1 0 01-1-1V5a1 1 0 011-1z" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  {dict.home.researchTitle}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.researchDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </Link>
            <Link
              href={`/${lang}/geo`}
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 15v-4m5 4V7m5 8v-6" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  {lang === "zh"
                    ? "Jason Zhu GEO · 月度 AI 推荐榜与 Top 100 实测"
                    : "Jason Zhu GEO · Monthly AI Answer Indices"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {lang === "zh"
                    ? "四大 AI 引擎收款/MoR 推荐月榜、中国出海 AI 工具月榜与 Top 100 AI 可读性，全量公开 CSV。"
                    : "4-engine AI Payments & MoR Answer Index, China AI Tools Index & Top 100 AI Readiness CSVs."}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </Link>
            <Link
              href={`/${lang}/skills`}
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  {lang === "zh"
                    ? `开源 GEO / SEO Skills（${GEO_SKILLS.length} 套 SKILL.md）`
                    : `Open-Source GEO & SEO Skills (${GEO_SKILLS.length} SKILL.md)`}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {lang === "zh"
                    ? "MIT 开源，一行命令装进 Claude Code / Cursor：实体诊断、llms.txt、AI 爬虫与 Schema 实战规范。"
                    : "MIT open-source SKILL.md playbooks for Claude Code & Cursor: entity audits, llms.txt, AI crawlers & Schema."}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </Link>
            <a
              href="https://agentskillshub.top"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  Agent Skills Hub
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.agentSkillsDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </a>
            <a
              href="https://gosaillab.com"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 bg-white rounded-xl border border-gray-200/70 p-5 hover:border-gray-300 transition-colors"
            >
              <IconBox>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8M14 7h7v7" />
                </svg>
              </IconBox>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                  GoSail Lab
                </h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {dict.home.goSailDesc}
                </p>
              </div>
              <span className="text-xs text-gray-400 shrink-0">→</span>
            </a>
          </div>
        )}
      </section>

      {/* Services — compact */}
      <section className="bg-gray-50/70 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <h2 className="text-xl font-bold text-gray-900 mb-6">{dict.home.myServices}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                title: dict.home.serviceTraining,
                desc: dict.home.serviceTrainingDesc,
                svg: (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0v6m-6-3v3c0 1.5 2.7 3 6 3s6-1.5 6-3v-3" />
                  </svg>
                ),
              },
              {
                title: dict.home.serviceMCN,
                desc: dict.home.serviceMCNDesc,
                svg: (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 14.5A5 5 0 0112 5a5 5 0 013.5 9.5M6 17a8.5 8.5 0 1112 0M12 12v8" />
                  </svg>
                ),
              },
              {
                title: dict.home.serviceDev,
                desc: dict.home.serviceDevDesc,
                svg: (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l-4 3 4 3m8-6l4 3-4 3M14 5l-4 14" />
                  </svg>
                ),
              },
            ].map((s) => (
              <Link
                key={s.title}
                href={`/${lang}/services`}
                className="bg-white rounded-xl p-5 border border-gray-200/70 hover:border-gray-300 transition-colors"
              >
                <div className="mb-3">
                  <IconBox>{s.svg}</IconBox>
                </div>
                <h3 className="text-sm font-semibold text-gray-900 mb-1">{s.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{s.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
