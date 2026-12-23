import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { CLINIC_CHECKS } from "@/lib/check-counts";
import { withSocialCards } from "@/lib/social";
import { AUTHOR_NAME, PERSON_ID, SITE_URL } from "@/lib/profiles";
import {
  GEO_SKILLS,
  GEO_SKILLS_GITHUB_REPO,
  GEO_SKILLS_GITHUB_URL,
  getGeoSkill,
  getGeoSkillGithubUrl,
} from "@/lib/geo-skills";
import CopyInstallBar from "./CopyInstallBar";

export async function generateStaticParams() {
  const params: { lang: string; slug: string }[] = [];
  for (const lang of ["zh", "en"]) {
    for (const s of GEO_SKILLS) {
      params.push({ lang, slug: s.slug });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang: rawLang, slug } = await params;
  const skill = getGeoSkill(slug);
  if (!skill) return {};
  const isZh = rawLang !== "en";
  const lang = isZh ? "zh" : "en";
  const path = `/skills/${skill.slug}`;

  return withSocialCards(
    {
      title: `${skill.title[lang]} (SKILL.md) — Jason Zhu`,
      description: skill.summary[lang],
      keywords: skill.keywords,
      alternates: {
        canonical: `${SITE_URL}/${lang}${path}`,
        languages: {
          zh: `${SITE_URL}/zh${path}`,
          en: `${SITE_URL}/en${path}`,
          "x-default": `${SITE_URL}/en${path}`,
        },
      },
    },
    rawLang
  );
}

export default async function GeoSkillDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang: rawLang, slug } = await params;
  const skill = getGeoSkill(slug);
  if (!skill) notFound();

  const lang: "zh" | "en" = rawLang === "en" ? "en" : "zh";
  const isZh = lang === "zh";
  const pageUrl = `${SITE_URL}/${lang}/skills/${skill.slug}`;
  const rawFullUrl = `${SITE_URL}${skill.rawPath}`;
  const githubFileUrl = getGeoSkillGithubUrl(skill.slug);
  const npxInstallCmd = `npx skills add ${GEO_SKILLS_GITHUB_REPO} --skill ${skill.slug}`;
  const curlInstallCmd = `mkdir -p .claude/skills/${skill.slug} && curl -fsSL ${rawFullUrl} -o .claude/skills/${skill.slug}/SKILL.md`;
  const otherSkills = GEO_SKILLS.filter((s) => s.slug !== skill.slug).slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        "@id": `${pageUrl}#skill`,
        name: skill.title[lang],
        alternateName: skill.name,
        description: skill.summary[lang],
        url: pageUrl,
        codeRepository: GEO_SKILLS_GITHUB_URL,
        sameAs: [githubFileUrl, rawFullUrl],
        version: skill.version,
        dateModified: skill.updated,
        programmingLanguage: "Markdown",
        runtimePlatform: skill.worksWith.join(", "),
        license: "https://opensource.org/licenses/MIT",
        keywords: skill.keywords.join(", "),
        author: {
          "@type": "Person",
          "@id": PERSON_ID,
          name: AUTHOR_NAME,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isZh ? "首页" : "Home", item: `${SITE_URL}/${lang}` },
          { "@type": "ListItem", position: 2, name: isZh ? "开源 GEO / SEO Skills" : "GEO & SEO Skills", item: `${SITE_URL}/${lang}/skills` },
          { "@type": "ListItem", position: 3, name: skill.name, item: pageUrl },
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
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-gray-500 flex items-center justify-between flex-wrap gap-2">
        <ol className="flex items-center gap-1.5 flex-wrap">
          <li>
            <Link href={`/${lang}`} className="hover:text-gray-900">
              {isZh ? "首页" : "Home"}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/${lang}/skills`} className="hover:text-gray-900">
              {isZh ? "开源 GEO / SEO Skills" : "GEO & SEO Skills"}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-gray-700 font-mono font-medium">{skill.slug}</li>
        </ol>
        <div className="flex items-center gap-2">
          <a
            href={githubFileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-mono font-medium text-gray-700 hover:border-gray-300"
          >
            GitHub ↗
          </a>
          <a
            href={skill.rawPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs font-mono font-medium text-gray-700 hover:border-gray-300"
          >
            {skill.rawPath} ↗
          </a>
        </div>
      </nav>

      {/* Header */}
      <header className="mb-6">
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
            {skill.category[lang]}
          </span>
          <span className="text-xs font-mono text-gray-500">
            v{skill.version} · MIT · {skill.updated}
          </span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gray-900 mb-3">
          {skill.title[lang]}
        </h1>
        <p className="text-base text-gray-600 leading-relaxed max-w-3xl">
          {skill.summary[lang]}
        </p>

        <div className="mt-4 flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-gray-500">
            {isZh ? "兼容环境：" : "Works with:"}
          </span>
          {skill.worksWith.map((env) => (
            <span
              key={env}
              className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-700"
            >
              {env}
            </span>
          ))}
        </div>
      </header>

      {/* One-command install bar */}
      <section className="mb-8 space-y-3">
        <CopyInstallBar
          command={npxInstallCmd}
          githubUrl={githubFileUrl}
          rawUrl={skill.rawPath}
          label={isZh ? "一键安装（skills CLI · 推荐）" : "One-command install (skills CLI · recommended)"}
          isZh={isZh}
        />
        <CopyInstallBar
          command={curlInstallCmd}
          label={isZh ? "或直接 curl 到 .claude/skills" : "Or curl directly into .claude/skills"}
          isZh={isZh}
        />
      </section>

      {/* Full SKILL.md Viewer */}
      <section className="mb-10">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-gray-900 font-mono">SKILL.md</h2>
          <span className="text-xs text-gray-500">
            {isZh ? "作者：Jason Zhu (Yansen Zhu)" : "Author: Jason Zhu (Yansen Zhu)"}
          </span>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-5 sm:p-6 overflow-x-auto">
          <pre className="text-xs sm:text-sm font-mono text-gray-800 leading-relaxed whitespace-pre-wrap">
            {skill.skillMd.trim()}
          </pre>
        </div>
      </section>

      {/* Contextual B2B & Live Tool Bridge */}
      <section className="mb-10 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800 mb-1">
          {isZh ? "实证落地与 B2B 诊断入口" : "Live Benchmarks & B2B Diagnostic Funnel"}
        </p>
        <h2 className="text-lg font-bold text-gray-900 mb-2">
          {isZh
            ? "用 OpenSEO MCP 自动化执行，或预约免费 1 页实体缺口体检"
            : "Automate This Skill with OpenSEO MCP — or Request a Free 1-Page Entity Gap Audit"}
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          {isZh
            ? "如果你的 SaaS / AI 产品团队正在推进 GEO、知识图谱实体消歧或 AI 搜索获客，可以先用免费扫描器测一下域名得分，或直接发域名预约 Jason Zhu (Yansen Zhu) 出具 1 页实体缺口诊断书。"
            : `If your SaaS or AI product team is investing in GEO, Knowledge Graph disambiguation, or AI search acquisition, run our live ${CLINIC_CHECKS}-check scanner first or send your domain for a 1-page Entity Gap Audit from Jason Zhu (Yansen Zhu).`}
        </p>
        <div className="flex flex-wrap gap-2.5">
          {skill.relatedLinks.map((lnk) => (
            <Link
              key={lnk.href[lang]}
              href={lnk.href[lang]}
              className="inline-flex items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              {lnk.label[lang]} →
            </Link>
          ))}
          <Link
            href={`/${lang}/contact`}
            className="inline-flex items-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-gray-800 hover:border-gray-400 transition-colors"
          >
            {isZh ? "预约免费 AEO / KG 诊断" : "Book Free AEO / KG Audit"}
          </Link>
          <a
            href="https://agentskillshub.top"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 hover:border-gray-300 transition-colors"
          >
            {isZh ? "逛 Agent Skills Hub 目录 ↗" : "Browse Agent Skills Hub ↗"}
          </a>
        </div>
      </section>

      {/* Related Skills */}
      <section className="pt-6 border-t border-gray-200">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          {isZh ? "其他开源 GEO / SEO Skills" : "More Open-Source GEO & SEO Skills"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {otherSkills.map((s) => (
            <Link
              key={s.slug}
              href={`/${lang}/skills/${s.slug}`}
              className="block rounded-xl border border-gray-200 bg-white p-4 hover:border-emerald-300 transition-colors"
            >
              <div className="font-mono text-xs text-emerald-700 font-semibold mb-1">{s.slug}</div>
              <div className="font-semibold text-sm text-gray-900">{s.title[lang]}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
