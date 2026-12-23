import type { Metadata } from "next";
import Link from "@/components/Link";
import { CLINIC_CHECKS } from "@/lib/check-counts";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import {
  GEO_SKILLS,
  GEO_SKILLS_GITHUB_REPO,
  GEO_SKILLS_GITHUB_URL,
  getGeoSkillGithubUrl,
} from "@/lib/geo-skills";
import CopyInstallBar from "./[slug]/CopyInstallBar";

const PATH = "/skills";

export async function generateStaticParams() {
  return [{ lang: "zh" }, { lang: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const isZh = rawLang !== "en";
  const lang = isZh ? "zh" : "en";

  return withSocialCards(
    {
      title: isZh
        ? "开源 GEO / SEO Agent Skills（SKILL.md 落地页）— Jason Zhu"
        : "Open-Source GEO & SEO Agent Skills (SKILL.md Library) — Jason Zhu",
      description: isZh
        ? "面向 Claude Code、Cursor 与 Codex 的开源 GEO / AEO / 知识图谱与技术 SEO SKILL.md 技能库：一行命令安装，提供 GitHub 仓库与 Raw /skill.md 直链，附实证方法论。"
        : "Open-source GEO, AEO, Knowledge Graph, and technical SEO SKILL.md playbooks for Claude Code, Cursor, and Codex. One-command install via GitHub or raw /skill.md endpoints.",
      alternates: {
        canonical: `${SITE_URL}/${lang}${PATH}`,
        languages: {
          zh: `${SITE_URL}/zh${PATH}`,
          en: `${SITE_URL}/en${PATH}`,
          "x-default": `${SITE_URL}/en${PATH}`,
        },
      },
    },
    rawLang
  );
}

export default async function GeoSkillsIndexPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: "zh" | "en" = rawLang === "en" ? "en" : "zh";
  const isZh = lang === "zh";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/${lang}${PATH}#collection`,
        name: isZh
          ? "Jason Zhu 开源 GEO / SEO Agent Skills 技能库"
          : "Jason Zhu Open-Source GEO & SEO Agent Skills Library",
        description: isZh
          ? "面向 Claude Code、Cursor 与 AI 编码 Agent 的开源 GEO、AEO、实体消歧与图片 SEO SKILL.md 技能合集。"
          : "Open-source GEO, AEO, entity disambiguation, and technical SEO SKILL.md playbooks for AI coding agents.",
        url: `${SITE_URL}/${lang}${PATH}`,
        sameAs: [GEO_SKILLS_GITHUB_URL],
        author: {
          "@type": "Person",
          "@id": PERSON_ID,
          name: AUTHOR_NAME,
        },
        hasPart: GEO_SKILLS.map((s) => ({
          "@type": "SoftwareSourceCode",
          name: s.title[lang],
          description: s.summary[lang],
          url: `${SITE_URL}/${lang}/skills/${s.slug}`,
          codeRepository: getGeoSkillGithubUrl(s.slug),
          license: "https://opensource.org/licenses/MIT",
          programmingLanguage: "Markdown",
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isZh ? "首页" : "Home", item: `${SITE_URL}/${lang}` },
          { "@type": "ListItem", position: 2, name: isZh ? "GEO / SEO 技能库" : "GEO & SEO Skills", item: `${SITE_URL}/${lang}${PATH}` },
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

      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href={`/${lang}`} className="hover:text-gray-900">
              {isZh ? "首页" : "Home"}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-gray-700 font-medium">
            {isZh ? "开源 GEO / SEO Skills" : "GEO & SEO Skills"}
          </li>
        </ol>
        <a
          href={GEO_SKILLS_GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-mono font-medium text-gray-800 hover:border-gray-400 transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
          </svg>
          {GEO_SKILLS_GITHUB_REPO} ↗
        </a>
      </nav>

      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-2">
          {isZh
            ? "MIT 开源 · GitHub 同步 · SKILL.md 标准 · 适配 Claude Code / Cursor / Codex"
            : "MIT Open-Source · GitHub Synced · Standard SKILL.md · Ready for Claude Code, Cursor & Codex"}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900 mb-3">
          {isZh
            ? "开源 GEO / SEO Agent Skills 技能库"
            : "Open-Source GEO & SEO Agent Skills"}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-2xl">
          {isZh
            ? `由 Jason Zhu (Yansen Zhu) 基于真实出海项目与 OpenSEO MCP 实战提炼的 ${GEO_SKILLS.length} 套可直接执行的 SKILL.md 规范：覆盖知识图谱实体缺口诊断、llms.txt 校验、AI 爬虫 robots.txt 审计、Schema.org @graph、多引擎 AEO 月榜、GA4 ChatGPT 流量与 GSC 品牌词归因、Reddit GEO、技术 SEO 与图片剪枝。`
            : `${GEO_SKILLS.length} production-tested SKILL.md playbooks distilled by Jason Zhu (Yansen Zhu) from live SaaS GEO audits and OpenSEO MCP workflows: Knowledge Graph entity gap audits, llms.txt & AI crawler audits, Schema.org @graph, multi-engine AEO Answer Indices, GA4 ChatGPT & GSC branded-halo attribution, Reddit GEO, and technical SEO.`}
        </p>
        <div className="mt-5">
          <CopyInstallBar
            command={`npx skills add ${GEO_SKILLS_GITHUB_REPO}`}
            githubUrl={GEO_SKILLS_GITHUB_URL}
            label={isZh ? `一键安装全部 ${GEO_SKILLS.length} 套 GEO Skills（skills CLI）` : `Install all ${GEO_SKILLS.length} GEO Skills (skills CLI)`}
            isZh={isZh}
          />
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {GEO_SKILLS.map((skill) => (
          <article
            key={skill.slug}
            className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-5 hover:border-emerald-300 transition-colors"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {skill.category[lang]}
                </span>
                <span className="text-[11px] font-mono text-gray-400">v{skill.version}</span>
              </div>

              <h2 className="text-lg font-bold text-gray-900 mb-2">
                <Link href={`/${lang}/skills/${skill.slug}`} className="hover:text-emerald-700 transition-colors">
                  {skill.title[lang]}
                </Link>
              </h2>

              <p className="text-sm text-gray-600 leading-relaxed mb-4">
                {skill.summary[lang]}
              </p>

              <div className="flex flex-wrap gap-1.5 mb-4">
                {skill.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 text-xs font-medium">
              <Link
                href={`/${lang}/skills/${skill.slug}`}
                className="text-emerald-700 hover:text-emerald-900 font-semibold"
              >
                {isZh ? "查看 SKILL.md 与安装命令 →" : "Open SKILL.md & install →"}
              </Link>
              <div className="flex items-center gap-2.5 shrink-0">
                <a
                  href={getGeoSkillGithubUrl(skill.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-gray-500 hover:text-gray-900"
                >
                  GitHub ↗
                </a>
                <a
                  href={skill.rawPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-gray-500 hover:text-gray-900"
                >
                  Raw .md ↗
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* B2B / Ecosystem Flywheel CTA */}
      <section className="mt-12 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800 mb-1">
              {isZh ? "想要跳过手动排查，直接拿到实测数据与修复方案？" : "Want live API diagnostics & hands-on GEO implementation?"}
            </p>
            <h2 className="text-xl font-bold text-gray-900 mb-1.5">
              {isZh
                ? `免费跑一次 ${CLINIC_CHECKS} 项 AI 可读性扫描，或预约 30 天 GEO / 实体建设 Sprint`
                : `Run a Free ${CLINIC_CHECKS}-Check AI Readiness Scan or Book a 30-Day GEO / Entity Sprint`}
            </h2>
            <p className="text-sm text-gray-600 max-w-2xl">
              {isZh
                ? `全部 ${GEO_SKILLS.length} 个开源 Skill 均已适配 OpenSEO MCP 与 Agent Skills Hub 安全评级体系。B2B SaaS / AI 工具团队可直接预约 Jason Zhu (Yansen Zhu) 做实体缺口体检与多引擎 AEO 增长落地。`
                : `${GEO_SKILLS.length} open-source skills pairing directly with OpenSEO MCP and Agent Skills Hub's security-graded directory. B2B SaaS and AI product teams can run a live diagnostic now or book Jason Zhu (Yansen Zhu) for a focused GEO & Knowledge Graph Sprint.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href={`/${lang}/go-global/ai-readiness`}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              {isZh ? "免费跑 AI 可读性体检 →" : "Run Free AI Scan →"}
            </Link>
            <Link
              href={`/${lang}/contact`}
              className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 hover:border-gray-400 transition-colors"
            >
              {isZh ? "预约 B2B GEO 诊断" : "Book B2B Audit"}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
