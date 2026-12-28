import type { Metadata } from "next";
import Link from "@/components/Link";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import rawLeaderboard from "@/generated/ai-visibility-leaderboard.json";
// 收款榜最新一期（每月任务覆盖 payments-mor-latest.json，按期存档的是 payments-mor-YYYY-MM.json）
import paymentsData from "@/data/indexes/payments-mor-latest.json";
// 可读性榜最新一期（run_readiness_100.mjs --latest-json 覆盖）
import readinessData from "@/data/indexes/ai-readiness-100-latest.json";
import { CLINIC_CHECKS, CLINIC_EXPERIMENTAL_CHECKS as CLINIC_EXPERIMENTAL } from "@/lib/check-counts";
import top50CeosData from "@/data/indexes/top50-ai-ceos-entity-2026-12.json";
import { fmt, stats as crawlerStats } from "@/lib/ai-crawler-stats";
import type { Lang, LeaderboardData } from "./LeaderboardClient";
import type { AnswerIndexData } from "./payments-mor/AnswerIndexView";
import type { ReadinessIndexData } from "./ai-readiness-100/ReadinessIndexView";
import type { Top50CeosIndexData } from "./top50-ai-ceos/Top50CeosView";

const PAGE_PATH = "/geo";


export async function generateStaticParams() {
  return [{ lang: "zh" }, { lang: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang: Lang = rawLang === "en" ? "en" : "zh";
  const isEn = lang === "en";
  return withSocialCards(
    {
      title: isEn
        ? "Jason Zhu GEO — Empirical AI Visibility Indices, Top 50 AI CEOs Entity Index & Audit Tools"
        : "Jason Zhu GEO — 实证 AI 搜索推荐榜、Top 50 AI CEO 实体榜与诊断工具",
      description: isEn
        ? `Jason Zhu GEO is an independent empirical GEO research hub: a16z Top 50 Gen AI CEOs Entity Health Index, 4-engine AI SaaS Payments & MoR Answer Index, China-Originated Global AI Tools Index, Top 100 AI Readiness Index, and free DeepSeek Entity & ${CLINIC_CHECKS}-check AI Readiness clinics (CC BY 4.0).`
        : `Jason Zhu GEO 是前搜广推算法工程师 Jason Zhu（祝彦森）维护的独立实证 GEO 中心：收录四大实证榜单（a16z Top 50 AI CEO 实体得分榜、收款/MoR 四引擎推荐榜、中国出海 AI 工具月榜、Top 100 AI 可读性实测）、免费 DeepSeek 实体体检与 ${CLINIC_CHECKS} 项 AI 网站诊断（CC BY 4.0）。`,
      alternates: {
        canonical: `${SITE_URL}/${lang}${PAGE_PATH}`,
        languages: {
          zh: `${SITE_URL}/zh${PAGE_PATH}`,
          en: `${SITE_URL}/en${PAGE_PATH}`,
          "x-default": `${SITE_URL}/en${PAGE_PATH}`,
        },
      },
    },
    lang
  );
}

export default async function JasonZhuGeoHubPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: Lang = rawLang === "en" ? "en" : "zh";
  const isEn = lang === "en";

  const pm = paymentsData as AnswerIndexData;
  const r100 = readinessData as ReadinessIndexData;
  const ceos50 = top50CeosData as Top50CeosIndexData;
  const chinaBoard = ((rawLeaderboard.boards || []) as LeaderboardData[]).find(
    (b) => b.id === "china-ai-global"
  );

  const pmTop3 = pm.rankings.slice(0, 3);
  const r100Top3 = r100.rankings.slice(0, 3);
  const ceos50Top3 = [...ceos50.rankings]
    .sort((a, b) => b.total_score - a.total_score || a.a16z_rank - b.a16z_rank)
    .slice(0, 3);
  const chinaTop3 = (chinaBoard?.rankings || []).slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/${lang}${PAGE_PATH}#collection`,
        name: isEn
          ? "Jason Zhu GEO — Empirical AI Visibility & Readiness Hub"
          : "Jason Zhu GEO — 实证 AI 推荐月榜与可读性研究中心",
        description: isEn
          ? "Independent monthly AI search recommendation indices, Top 50 AI CEOs Entity Index, Top 100 AI Readiness audits, free GEO clinics, and live AI crawler logs by Jason Zhu."
          : "由 Jason Zhu（祝彦森）独立维护的实证 GEO 中心，收录三张月度 AI 推荐/可读性榜单、一张不定期更新的 AI CEO 实体榜、免费实体与网站诊断工具与真实 AI 爬虫日志。",
        url: `${SITE_URL}/${lang}${PAGE_PATH}`,
        author: { "@type": "Person", "@id": PERSON_ID, name: AUTHOR_NAME },
        hasPart: [
          {
            "@type": "Dataset",
            name: ceos50.title[lang],
            url: `${SITE_URL}/${lang}/geo/top50-ai-ceos`,
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
          {
            "@type": "Dataset",
            name: pm.title[lang],
            url: `${SITE_URL}/${lang}/geo/payments-mor`,
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
          {
            "@type": "Dataset",
            name: r100.title[lang],
            url: `${SITE_URL}/${lang}/geo/ai-readiness-100`,
            license: "https://creativecommons.org/licenses/by/4.0/",
          },
          ...(chinaBoard
            ? [
                {
                  "@type": "Dataset",
                  name: isEn ? chinaBoard.title_en : chinaBoard.title_zh,
                  url: `${SITE_URL}/${lang}/geo/china-ai-global`,
                  license: "https://creativecommons.org/licenses/by/4.0/",
                },
              ]
            : []),
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: isEn ? "Home" : "首页",
            item: `${SITE_URL}/${lang}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Jason Zhu GEO",
            item: `${SITE_URL}/${lang}${PAGE_PATH}`,
          },
        ],
      },
    ],
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-gray-500 flex items-center gap-2">
        <Link href={`/${lang}`} className="hover:text-gray-900">
          {isEn ? "Home" : "首页"}
        </Link>
        <span>/</span>
        <span className="text-gray-700 font-medium">Jason Zhu GEO</span>
        <span>·</span>
        <span className="font-mono text-emerald-700">CC BY 4.0</span>
      </nav>

      {/* Header — targets "Jason Zhu GEO" in H1 + lead 50 words */}
      <header className="mb-10 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          {isEn ? "EMPIRICAL GEO BENCHMARKS & OPEN TOOLS" : "实证 GEO 月度榜单与开放诊断工具"}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900">
          Jason Zhu GEO
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-3xl">
          {isEn
            ? "Jason Zhu GEO is an independent, evidence-first Generative Engine Optimization (GEO) hub by Jason Zhu (former search, recommendation, and knowledge-graph engineer). No pay-to-play rankings and no self-ranking: every monthly index publishes frozen buyer prompts, live multi-engine samples, and downloadable CC BY 4.0 CSV datasets."
            : "Jason Zhu GEO 是由前搜广推与知识图谱算法工程师 Jason Zhu（祝彦森）独立维护的实证 GEO 研究中心：不卖上榜位、绝不把自家站点排进第三方榜单。每张月榜均公开冻结英文买方题库、真实多引擎采样数据与 CC BY 4.0 CSV 原始表。"}
        </p>

        {/* Quick jump links */}
        <div className="pt-2 flex flex-wrap gap-2.5 text-xs font-medium">
          <Link
            href={`/${lang}/geo/top50-ai-ceos#entity-checker`}
            className="rounded-lg bg-emerald-700 text-white px-3.5 py-2 hover:bg-emerald-800 transition-colors"
          >
            {isEn ? "Free GEO Entity Checker (DeepSeek + $1 Pro) →" : "免费测创始人 / CEO GEO 实体得分 →"}
          </Link>
          <Link
            href={`/${lang}/go-global/ai-readiness`}
            className="rounded-lg bg-gray-900 text-white px-3.5 py-2 hover:bg-gray-800 transition-colors"
          >
            {isEn ? `Run Free ${CLINIC_CHECKS}-Check AI Readiness Audit →` : `免费跑 ${CLINIC_CHECKS} 项 AI 网站诊断 →`}
          </Link>
          <Link
            href={`/${lang}/research/ai-crawlers`}
            className="rounded-lg border border-gray-200 bg-white text-gray-700 px-3.5 py-2 hover:border-gray-300 transition-colors"
          >
            {isEn
              ? `AI Crawler Logs (${fmt(crawlerStats.totals.ai_requests)} reqs)`
              : `真实 AI 爬虫日志（${fmt(crawlerStats.totals.ai_requests)} 次抓取）`}
          </Link>
          <Link
            href={`/${lang}/research`}
            className="rounded-lg border border-gray-200 bg-white text-gray-700 px-3.5 py-2 hover:border-gray-300 transition-colors"
          >
            {isEn ? "Working Papers & Zenodo DOIs" : "工作论文与 Zenodo DOI"}
          </Link>
        </div>
      </header>

      {/* Section 1: 3 monthly indices (GEO 月榜 workflow, month end) + the Top 50 CEOs index (no generator, updated occasionally) */}
      <section className="space-y-5 mb-12">
        <div className="flex items-baseline justify-between border-b border-gray-200 pb-2.5">
          <h2 className="text-lg font-bold text-gray-900">
            {isEn ? "Empirical Indices: 3 Monthly + 1 Updated Occasionally" : "实证榜单：三张月度榜 + 一张不定期更新"}
          </h2>
          <span className="text-xs font-mono text-gray-500">Issue {ceos50.issue}</span>
        </div>

        {/* Board 4 (Featured New): a16z Top 50 Gen AI CEOs Entity Health Index */}
        <article className="rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-50/40 via-white to-white p-6 hover:border-emerald-400 transition-colors">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-mono text-gray-500">
              {ceos50.issue} ·{" "}
              {isEn
                ? `${ceos50.summary.total_products} products · ${ceos50.summary.unique_ceos} unique CEOs · Avg ${ceos50.summary.avg_score_50_products}/100`
                : `${ceos50.summary.total_products} 款产品 · ${ceos50.summary.unique_ceos} 位独立 CEO · 均分 ${ceos50.summary.avg_score_50_products}/100`}
            </span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-emerald-700 text-white">
              {isEn ? "Index #4 · Updated occasionally + Free Tool" : "榜单 #4 · 不定期更新 + 免费实体体检"}
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
            <Link href={`/${lang}/geo/top50-ai-ceos`} className="hover:text-emerald-700 transition-colors">
              {ceos50.title[lang]}
            </Link>
          </h3>
          <p className="text-sm text-gray-600 leading-relaxed mb-2">
            {ceos50.subtitle[lang]}
          </p>
          <p className="text-xs text-gray-500 mb-4">
            {isEn
              ? `Published ${ceos50.date}${ceos50.modified ? `, corrected ${ceos50.modified}` : ""}. Updated occasionally, not re-run every month like the other three.`
              : `更新时间：${ceos50.date} 发布${ceos50.modified ? `，${ceos50.modified} 更正` : ""}。这张榜不定期更新，不像另外三张每月重跑。`}
          </p>
          <div className="flex flex-wrap gap-2 mb-4">
            {ceos50Top3.map((c) => (
              <span
                key={c.a16z_rank}
                className="text-xs font-mono px-2.5 py-1 rounded-md bg-white border border-gray-200 text-gray-800"
              >
                {c.product} ({c.ceo}) · {c.total_score}/100
              </span>
            ))}
            <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-700">
              US {ceos50.summary.us_origin_avg} vs CN {ceos50.summary.cn_origin_avg} · Person LD {ceos50.summary.person_schema_pct}%
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <Link href={`/${lang}/geo/top50-ai-ceos`} className="text-emerald-700 hover:underline font-semibold">
              {isEn ? "Open Top 50 CEOs Leaderboard & Live Entity Checker →" : "进入 Top 50 CEO 实体榜 & 免费实体体检 →"}
            </Link>
            <a
              href="/data/ai-visibility/top50-ai-ceos-entity.csv"
              download
              className="text-gray-500 hover:text-gray-900 font-mono"
            >
              CSV ↓
            </a>
          </div>
        </article>

        {/* Board 1: Payments & MoR */}
        <article className="rounded-2xl border border-gray-200 bg-white p-6 hover:border-emerald-300 transition-colors">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-mono text-gray-500">
              {pm.issue} ·{" "}
              {isEn
                ? `${pm.methodology.questions_count} prompts · 4 engines · ${pm.methodology.total_valid_answers} live answers`
                : `${pm.methodology.questions_count} 道买方题 · 4 大引擎 · ${pm.methodology.total_valid_answers} 份有效回答`}
            </span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              {isEn ? "Index #1 · Live" : "月榜 #1 · 已发布"}
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
            <Link href={`/${lang}/geo/payments-mor`} className="hover:text-emerald-700 transition-colors">
              {pm.title[lang]}
            </Link>
          </h3>
          <p className="text-sm text-gray-600 leading-relaxed mb-4">
            {pm.subtitle[lang]}
          </p>
          <div className="flex flex-wrap gap-2 mb-4">
            {pmTop3.map((b, i) => (
              <span
                key={b.id}
                className="text-xs font-mono px-2.5 py-1 rounded-md bg-gray-50 border border-gray-200 text-gray-800"
              >
                #{i + 1} {b.name} · {b.presence_pct}%
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <Link
              href={`/${lang}/geo/payments-mor`}
              className="text-emerald-700 hover:underline"
            >
              {isEn ? "Open full 4-engine matrix & 200k seller overlay →" : "查看 4 引擎题库矩阵与 20 万卖家对照 →"}
            </Link>
            <a
              href="/data/ai-visibility/payments-mor.csv"
              download
              className="text-gray-500 hover:text-gray-900 font-mono"
            >
              CSV ↓
            </a>
          </div>
        </article>

        {/* Board 2: Top 100 AI SaaS & Dev Tools Readiness */}
        <article className="rounded-2xl border border-gray-200 bg-white p-6 hover:border-emerald-300 transition-colors">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-mono text-gray-500">
              {r100.issue} ·{" "}
              {isEn
                ? `${r100.methodology.total_sites_ok} third-party domains · ${r100.methodology.checks_total} live HTTP checks · Avg ${r100.summary.avg_score}/100`
                : `${r100.methodology.total_sites_ok} 个第三方域名 · ${r100.methodology.checks_total} 项实时探测 · 均分 ${r100.summary.avg_score}/100`}
            </span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              {isEn ? "Index #2 · Live" : "月榜 #2 · 已发布"}
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
            <Link href={`/${lang}/geo/ai-readiness-100`} className="hover:text-emerald-700 transition-colors">
              {r100.title[lang]}
            </Link>
          </h3>
          <p className="text-sm text-gray-600 leading-relaxed mb-4">
            {r100.subtitle[lang]}
          </p>
          <div className="flex flex-wrap gap-2 mb-4">
            {r100Top3.map((s) => (
              <span
                key={s.domain}
                className="text-xs font-mono px-2.5 py-1 rounded-md bg-gray-50 border border-gray-200 text-gray-800"
              >
                #{s.rank} {s.name} · {s.score}/100
              </span>
            ))}
            <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-gray-50 border border-gray-200 text-gray-600">
              /llms.txt {r100.summary.llms_txt_passed_pct}% · Bots Blocked {r100.summary.ai_crawlers_blocked_pct}%
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <Link
              href={`/${lang}/geo/ai-readiness-100`}
              className="text-emerald-700 hover:underline"
            >
              {isEn ? "Inspect all 100 sites & category contrast →" : "查看 100 站完整排名与 6 大赛道反差 →"}
            </Link>
            <a
              href="/data/ai-visibility/ai-readiness-100.csv"
              download
              className="text-gray-500 hover:text-gray-900 font-mono"
            >
              CSV ↓
            </a>
          </div>
        </article>

        {/* Board 3: China-Originated Global AI Tools */}
        {chinaBoard && (
          <article className="rounded-2xl border border-gray-200 bg-white p-6 hover:border-emerald-300 transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-mono text-gray-500">
                {chinaBoard.period} ·{" "}
                {isEn
                  ? `${chinaBoard.methodology.frozen_questions} prompts · ${chinaBoard.rankings.length} brands · ${chinaBoard.methodology.total_answers} answers`
                  : `${chinaBoard.methodology.frozen_questions} 道题 · ${chinaBoard.rankings.length} 个品牌 · ${chinaBoard.methodology.total_answers} 条实测回答`}
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                {isEn ? "Index #3 · Live" : "月榜 #3 · 已发布"}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
              <Link href={`/${lang}/geo/china-ai-global`} className="hover:text-emerald-700 transition-colors">
                {isEn ? chinaBoard.title_en : chinaBoard.title_zh}
              </Link>
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-4">
              {isEn ? chinaBoard.subtitle_en : chinaBoard.subtitle_zh}
            </p>
            {chinaTop3.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {chinaTop3.map((r) => (
                  <span
                    key={r.brand_id}
                    className="text-xs font-mono px-2.5 py-1 rounded-md bg-gray-50 border border-gray-200 text-gray-800"
                  >
                    #{r.rank} {r.name} · {r.mention_rate_pct.toFixed(1)}%
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <Link
                href={`/${lang}/geo/china-ai-global`}
                className="text-emerald-700 hover:underline"
              >
                {isEn ? "Open full China-vs-Global leaderboard →" : "进入中国出海 AI 工具独立月榜 →"}
              </Link>
              <a
                href={chinaBoard.csv_path}
                download
                className="text-gray-500 hover:text-gray-900 font-mono"
              >
                CSV ↓
              </a>
            </div>
          </article>
        )}
      </section>

      {/* Section 2: Free Tools, Telemetry & Agent Access */}
      <section className="space-y-4 mb-10">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-200 pb-2.5">
          {isEn ? "Live GEO Diagnostics, Telemetry & Agent Access" : "在线 GEO 诊断、实测日志与 Agent 接入"}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href={`/${lang}/go-global/ai-readiness`}
            className="rounded-2xl border border-gray-200 bg-white p-5 hover:border-gray-300 transition-colors"
          >
            <p className="text-xs font-mono text-emerald-700 mb-1">{CLINIC_CHECKS} CHECKS · FREE</p>
            <h3 className="text-base font-bold text-gray-900 mb-1.5">
              {isEn ? "AI Readiness & GEO Audit Clinic" : "AI 网站可读性与 GEO 急诊室"}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              {isEn
                ? `Enter any domain for ${CLINIC_CHECKS} live HTTP checks (${CLINIC_CHECKS - CLINIC_EXPERIMENTAL} Core + ${CLINIC_EXPERIMENTAL} Experimental + L6 Watchlist), head-to-head competitor PK, permanent ?domain= report URLs, and Cursor/Claude Code fix prompts.`
                : `输入任意域名 3 秒实测 ${CLINIC_CHECKS} 项 AI 抓取与可读性指标，支持竞品同屏 PK、生成永久 ?domain= 分享链接和一键 Cursor / Claude Code 修复指令。`}
            </p>
          </Link>

          <Link
            href={`/${lang}/research/ai-crawlers`}
            className="rounded-2xl border border-gray-200 bg-white p-5 hover:border-gray-300 transition-colors"
          >
            <p className="text-xs font-mono text-emerald-700 mb-1">
              {fmt(crawlerStats.totals.ai_requests)} AI BOT REQUESTS
            </p>
            <h3 className="text-base font-bold text-gray-900 mb-1.5">
              {isEn ? "Live AI Crawler & Citation Telemetry" : "真实 AI 爬虫抓取与引用实测日志"}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              {isEn
                ? `${crawlerStats.coverage.days} days of verified GPTBot, OAI-SearchBot, ClaudeBot, and PerplexityBot traffic on jasonzhu.ai overlaid with 4-engine citation rates.`
                : `${crawlerStats.coverage.days} 天真实服务器日志：拆解 GPTBot、ClaudeBot、PerplexityBot 在独立站的抓取路径、IP 验真比例与四引擎实际引用率。`}
            </p>
          </Link>
        </div>
      </section>

      {/* Section 3: Methodology & Anti-Hype Guardrails */}
      <section className="rounded-2xl border border-gray-200 bg-gray-50/70 p-6 space-y-2.5 text-xs sm:text-sm text-gray-600 leading-relaxed">
        <h2 className="text-sm font-bold text-gray-900">
          {isEn ? "Jason Zhu GEO Principles & Open Data Policy" : "Jason Zhu GEO 方法论原则与开源协议"}
        </h2>
        <p>
          {isEn
            ? "1. Zero pay-to-play & zero self-ranking: author-owned domains (jasonzhu.ai, agentskillshub.top) are excluded from all third-party rankings. 2. Multi-engine, multi-run sampling: single-run AI answers fluctuate significantly, so we sample across ChatGPT, Perplexity, Gemini, and Google AI Mode and publish Wilson 95% CIs. 3. Machine-readable by default: every index ships a CC BY 4.0 CSV, Schema.org Dataset JSON-LD, /llms.txt index, and live MCP server at /api/mcp."
            : "1. 零付费上榜、绝不自排第一：作者名下站点（jasonzhu.ai、agentskillshub.top）严格排除在所有第三方榜单之外。2. 多引擎多轮采样抗噪：针对 ChatGPT、Perplexity、Gemini 与 Google AI Mode 执行固定英文买方题多轮实测并公开置信区间。3. 面向人与 Agent 双重开放：每张榜单均同步提供 CC BY 4.0 CSV、Dataset JSON-LD、/llms.txt 索引与 /api/mcp 远程接口。"}
        </p>
      </section>
    </div>
  );
}
