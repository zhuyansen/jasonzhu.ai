import Link from "@/components/Link";
import type { Locale } from "@/lib/dictionaries";

interface Props {
  lang: Locale;
  compact?: boolean;
}

/**
 * 核心 GEO 月榜、开源实证研究与服务/工具直达内链卡片（仅用于非冻结页面）。
 * 用于把首页与高流提示词/博客页的抓取权重直接导入 16 个核心商业与研究路由。
 */
export default function GeoCoreLinksCard({ lang, compact = false }: Props) {
  const isZh = lang === "zh";

  const geoLinks = [
    {
      href: `/${lang}/geo`,
      title: isZh ? "Jason Zhu GEO 月榜总览" : "Jason Zhu GEO Hub",
      desc: isZh ? "4 引擎 AI 推荐月榜与开源 CSV" : "4-engine monthly AI Answer Indices",
    },
    {
      href: `/${lang}/geo/payments-mor`,
      title: isZh ? "AI 收款与 MoR 推荐月榜" : "AI SaaS Payments & MoR Index",
      desc: isZh ? "Stripe / Paddle / Creem / Dodo AI 推荐实测" : "Live ChatGPT, Gemini & Perplexity rankings",
    },
    {
      href: `/${lang}/geo/china-ai-global`,
      title: isZh ? "中国出海 AI 工具推荐月榜" : "China Global AI Tools Index",
      desc: isZh ? "英文 AI 搜索里的中国出海产品可见度" : "English AI search visibility for China AI tools",
    },
    {
      href: `/${lang}/geo/ai-readiness-100`,
      title: isZh ? "Top 100 AI 可读性实测榜" : "Top 100 AI Readiness Index",
      desc: isZh ? "100 家 AI SaaS 的 26 项爬虫与 Schema 实测" : "26-check crawler & Schema audit of 100 AI SaaS",
    },
  ];

  const researchLinks = [
    {
      href: `/${lang}/research`,
      title: isZh ? "开源论文与数据集总览" : "Open Research & Datasets",
      desc: isZh ? "SSRN 工作论文 + Zenodo CC-BY-4.0" : "SSRN working papers & Zenodo CC-BY-4.0",
    },
    {
      href: `/${lang}/research/ai-crawlers`,
      title: isZh ? "AI 爬虫与引用公开数据" : "AI Crawlers & Citation Data",
      desc: isZh ? "Googlebot vs AI Bot 月度抓取与引用实录" : "Monthly Googlebot vs AI Bot crawl & citation logs",
    },
    {
      href: `/${lang}/research/indie-saas-payments-mor-shift-2026`,
      title: isZh ? "20 万卖家 MoR 迁移实证论文" : "200K Sellers MoR Shift Paper (2026)",
      desc: isZh ? "Stripe、Polar、Dodo、Creem 真实占比" : "Empirical shift across Stripe, Polar, Dodo & Creem",
    },
    {
      href: `/${lang}/research/ai-agent-skills-mcp-supply-chain-security-2026`,
      title: isZh ? "13 万 Agent Skills 安全审计论文" : "130K Agent Skills & MCP Security Paper",
      desc: isZh ? "MCP / Agent Skills 供应链安全实证数据" : "Empirical supply-chain audit of MCP & Agent Skills",
    },
  ];

  return (
    <section
      aria-label={isZh ? "GEO 月榜与开源研究直达" : "GEO Indices & Open Research"}
      className={
        compact
          ? "mt-10 rounded-xl border border-gray-200/80 bg-gray-50/70 p-5"
          : "mt-12 rounded-2xl border border-gray-200/80 bg-gray-50/70 p-6"
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
            {isZh ? "核心 GEO 数据与开源研究" : "Core GEO Indices & Open Research"}
          </p>
          <h2 className="text-base font-bold text-gray-900 mt-0.5">
            {isZh
              ? "出海独立开发者的 AI 搜索实证榜、论文与诊断工具"
              : "Live AI Search Benchmarks, Empirical Papers & Free Tools"}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          <Link href={`/${lang}/go-global/ai-readiness`} className="text-[var(--primary)] hover:underline">
            {isZh ? "免费 AI 网站体检 →" : "Free AI Readiness Audit →"}
          </Link>
          <Link href={`/${lang}/tools`} className="text-gray-600 hover:text-[var(--primary)] hover:underline">
            {isZh ? "出海工具箱" : "Free Tools"}
          </Link>
          <Link href={`/${lang}/services`} className="text-gray-600 hover:text-[var(--primary)] hover:underline">
            {isZh ? "GEO 咨询服务" : "GEO Services"}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            {isZh ? "月度 GEO 榜单（4 大 AI 引擎实测）" : "Monthly GEO Indices (4 AI Engines)"}
          </h3>
          <ul className="space-y-1.5">
            {geoLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex items-baseline justify-between gap-3 rounded-lg bg-white px-3.5 py-2 border border-gray-200/70 hover:border-gray-300 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-gray-900 group-hover:text-[var(--primary)]">
                      {item.title}
                    </span>
                    <p className="text-xs text-gray-500 truncate">{item.desc}</p>
                  </div>
                  <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            {isZh ? "开源实证研究与公开数据集" : "Open Empirical Papers & Datasets"}
          </h3>
          <ul className="space-y-1.5">
            {researchLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex items-baseline justify-between gap-3 rounded-lg bg-white px-3.5 py-2 border border-gray-200/70 hover:border-gray-300 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-gray-900 group-hover:text-[var(--primary)]">
                      {item.title}
                    </span>
                    <p className="text-xs text-gray-500 truncate">{item.desc}</p>
                  </div>
                  <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
