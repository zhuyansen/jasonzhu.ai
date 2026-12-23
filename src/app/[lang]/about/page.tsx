import { isFrozenPath } from "@/lib/frozen-pages";
import type { Metadata } from "next";
import Image from "next/image";
import { serviceHighlight } from "@/lib/service-highlight";
import Link from "@/components/Link";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import { withSocialCards } from "@/lib/social";
import { ORCID_ID, ORCID_URL, PERSON_ID, SITE_URL } from "@/lib/profiles";
import { GRANTED_PATENTS } from "@/lib/research";

// 2026-12-23（A4）：英文关于页提前解冻，新开场白与元数据写在本文件内，不改共享字典 en.json（改字典会动到其余 26 个冻结页的 RSC 数据）。
// 2027-01-02 全站解冻合并时，若字典统一更新，可移除此处英文覆盖。
const EN_ABOUT_TITLE = "About Jason Zhu (Yansen Zhu, 祝彦森)";
const EN_ABOUT_INTRO =
  "Jason Zhu, also known as Yansen Zhu (祝彦森), is the founder of Agent Skills Hub and GoSailGlobal LLC, and a former big-tech algorithm engineer in search, ads, recommendation and knowledge graphs. He is a named inventor on six granted Chinese invention patents—including first-named inventor on a named-entity recognition patent (CN110826335B) and a session-based recommendation patent (CN113239276B).";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const dict = await getDictionary(lang);
  return withSocialCards({
    title: lang === "en" ? EN_ABOUT_TITLE : dict.about.title,
    description: lang === "en" ? EN_ABOUT_INTRO : dict.about.intro,
    alternates: {
      canonical: `https://jasonzhu.ai/${lang}/about`,
      languages: { zh: "https://jasonzhu.ai/zh/about", en: "https://jasonzhu.ai/en/about", "x-default": "https://jasonzhu.ai/zh/about" },
    },
  }, rawLang);
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const dict = await getDictionary(lang);

  const timeline = [
    {
      period: dict.about.now,
      title: dict.about.nowTitle,
      desc: dict.about.nowDesc,
    },
    {
      period: dict.about.before,
      title: dict.about.beforeTitle,
      desc: dict.about.beforeDesc,
    },
  ];

  const projects = [
    {
      name: "Agent Skills Hub",
      desc: dict.about.projectAgentSkills,
      url: "https://agentskillshub.top",
      emoji: "🧩",
    },
    {
      name: "GoSail Lab",
      desc: dict.about.projectGoSail,
      url: "https://gosaillab.com",
      emoji: "🚀",
    },
  ];

  const aboutFrozen = isFrozenPath(`/${lang}/about`);
  const projectList = (
    <div className="space-y-3">
      {projects.map((project) => (
      <a
        key={project.name}
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 p-4 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all"
      >
        <span className="text-2xl">{project.emoji}</span>
        <div>
          <p className="text-sm font-medium text-gray-900">
            {project.name}
          </p>
          <p className="text-xs text-gray-400">
            {project.desc}
          </p>
        </div>
      </a>
    ))}
  </div>
  );

  const socials = [
    ...(!isFrozenPath(`/${lang}/about`)
      ? [
          {
            name: "CV (Yansen Zhu)",
            handle: "yansenzhu.cv · Former Search & Recommendation Engineer",
            url: "https://yansenzhu.cv" as string | null,
            icon: (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            ),
          },
          {
            name: "Google Search Profile",
            handle: "@gosailglobal · profile.google.com/@gosailglobal",
            url: "https://profile.google.com/@gosailglobal" as string | null,
            icon: (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8c2.16 0 4.08.86 5.5 2.25l-2.25 2.16C14.35 7.56 13.25 7.1 12 7.1c-2.71 0-4.9 2.2-4.9 4.9s2.19 4.9 4.9 4.9c2.42 0 4.02-1.38 4.46-3.32H12v-2.73h7.36c.08.43.14.88.14 1.4 0 4.35-2.92 7.75-7.5 7.75z" />
              </svg>
            ),
          },
        ]
      : []),
    {
      name: "X / Twitter",
      handle: "@GoSailGlobal",
      url: "https://x.com/GoSailGlobal",
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
    {
      name: "WeChat / 微信",
      handle: "GoSail_AI",
      url: null as string | null,
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 01.213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 00.167-.054l1.903-1.114a.864.864 0 01.717-.098 10.16 10.16 0 002.837.403c.276 0 .543-.027.811-.05a6.127 6.127 0 01-.253-1.736c0-3.74 3.568-6.768 7.964-6.768.308 0 .608.019.908.044C17.701 4.648 13.558 2.188 8.691 2.188zm-2.15 4.03a1.12 1.12 0 110 2.24 1.12 1.12 0 010-2.24zm4.918 0a1.12 1.12 0 110 2.24 1.12 1.12 0 010-2.24zM16.213 8.78c-3.857 0-6.987 2.68-6.987 5.986 0 3.306 3.13 5.986 6.987 5.986.778 0 1.527-.118 2.228-.33a.716.716 0 01.592.08l1.486.872a.27.27 0 00.138.045c.133 0 .24-.108.24-.243 0-.06-.024-.118-.04-.176l-.305-1.158a.488.488 0 01.177-.55C22.337 18.147 23.2 16.48 23.2 14.766c0-3.306-3.13-5.986-6.987-5.986zm-2.07 3.39a.927.927 0 110 1.854.927.927 0 010-1.855zm4.14 0a.927.927 0 110 1.854.927.927 0 010-1.855z" />
        </svg>
      ),
    },
    {
      name: "GitHub",
      handle: "zhuyansen",
      url: "https://github.com/zhuyansen" as string | null,
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      {/* Intro */}
      <div className="mb-12">
        <Image
          src="/avatar.jpg"
          alt="Jason Zhu (Yansen Zhu, 祝彦森)"
          width={80}
          height={80}
          priority
          className="w-20 h-20 rounded-2xl object-cover border border-gray-200 mb-6"
        />
        <h1 className="text-3xl font-bold text-gray-900 mb-1">Jason Zhu</h1>
        <p className="text-sm font-medium text-gray-500 mb-3">
          {lang === "en" ? "Also known as Yansen Zhu · 祝彦森" : "祝彦森 · Yansen Zhu"}
        </p>
        <p className="text-lg text-gray-600 leading-relaxed">
          {lang === "en" ? EN_ABOUT_INTRO : dict.about.intro}
        </p>
        {!aboutFrozen && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <a
              href={ORCID_URL}
              target="_blank"
              rel="me noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              <span>ORCID:</span>
              <span className="font-mono">{ORCID_ID}</span>
            </a>
            <a
              href="https://yansenzhu.cv"
              target="_blank"
              rel="me noopener noreferrer"
              className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              CV · yansenzhu.cv
            </a>
            <a
              href="https://profile.google.com/@gosailglobal"
              target="_blank"
              rel="me noopener noreferrer"
              className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              Google Search Profile
            </a>
            <Link
              href={`/${lang}/research`}
              className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              {lang === "en" ? "Research & 6 Granted Patents →" : "研究与 6 件已授权发明专利 →"}
            </Link>
          </div>
        )}
      </div>

      {/* What I Do (+ Services & Collaboration on non-frozen About pages) */}
      {aboutFrozen ? (
        <section className="mb-12">
          <h2 className="text-xl font-bold text-gray-900 mb-4">{dict.about.whatIDo}</h2>
          <div className="space-y-4">
            <div className="flex gap-3">
              <span className="text-xl">✍️</span>
              <div>
                <h3 className="font-semibold text-gray-900">{dict.about.contentCreation}</h3>
                <p className="text-sm text-gray-500">
                  {dict.about.contentCreationDesc}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <span className="text-xl">🎓</span>
              <div>
                <h3 className="font-semibold text-gray-900">{dict.about.training}</h3>
                <p className="text-sm text-gray-500">
                  {dict.about.trainingDesc}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <span className="text-xl">📡</span>
              <div>
                <h3 className="font-semibold text-gray-900">{dict.about.mcn}</h3>
                <p className="text-sm text-gray-500">
                  {dict.about.mcnDesc}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <span className="text-xl">🛠️</span>
              <div>
                <h3 className="font-semibold text-gray-900">{dict.about.dev}</h3>
                <p className="text-sm text-gray-500">
                  {dict.about.devDesc}
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="mb-12">
            <h2 className="text-xl font-bold text-gray-900 mb-4">{dict.about.whatIDo}</h2>
            <div className="space-y-4">
              <div className="flex gap-3">
                <span className="text-xl">✍️</span>
                <div>
                  <h3 className="font-semibold text-gray-900">{dict.about.contentCreation}</h3>
                  <p className="text-sm text-gray-500">
                    {dict.about.contentCreationDesc}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="text-xl">🎓</span>
                <div>
                  <h3 className="font-semibold text-gray-900">{dict.about.training}</h3>
                  <p className="text-sm text-gray-500">
                    {dict.about.trainingDesc}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="text-xl">📡</span>
                <div>
                  <h3 className="font-semibold text-gray-900">{dict.about.mcn}</h3>
                  <p className="text-sm text-gray-500">
                    {dict.about.mcnDesc}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="text-xl">🛠️</span>
                <div>
                  <h3 className="font-semibold text-gray-900">{dict.about.dev}</h3>
                  <p className="text-sm text-gray-500">
                    {dict.about.devDesc}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Services — moved from top nav into About */}
          <section id="services" className="mb-12">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-xl font-bold text-gray-900">{dict.services.title}</h2>
              <Link
                href={`/${lang}/services`}
                className="text-sm font-medium text-[var(--primary)] hover:underline shrink-0"
              >
                {lang === "zh" ? "查看完整服务详情 →" : "Full services page →"}
              </Link>
            </div>
            <p className="text-sm text-gray-500 mb-5">{dict.services.desc}</p>
            <div className="space-y-3">
              {dict.services.items.map((service) => (
                <Link
                  key={service.title}
                  href={`/${lang}/services`}
                  className="group block p-5 rounded-xl border border-gray-100 bg-white hover:border-gray-200 hover:shadow-sm transition-all"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-2xl shrink-0">{service.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors">
                          {service.title}
                        </h3>
                        <span className="text-xs text-gray-400 group-hover:text-[var(--primary)] shrink-0">→</span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1 leading-relaxed">
                        {service.description}
                      </p>
                      <p className="text-xs font-medium text-[var(--primary)] mt-2">
                        {serviceHighlight(service.highlight)}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-xs text-gray-600">
              <span>
                {lang === "zh"
                  ? "企业培训 / GEO 咨询 / KOL 合作，工作日通常当天回复："
                  : "Training, GEO consulting, or partnerships:"}
              </span>
              <Link
                href={`/${lang}/services`}
                className="font-semibold text-[var(--primary)] hover:underline"
              >
                {lang === "zh" ? "服务详情与联系方式 →" : "Services & Contact →"}
              </Link>
              <Link
                href={`/${lang}/contact`}
                className="font-semibold text-gray-700 hover:text-gray-900 hover:underline"
              >
                {lang === "zh" ? "直接联系" : "Contact"}
              </Link>
            </div>
          </section>
        </>
      )}

      {/* Projects */}
      <section className="mb-12">
        <h2 className="text-xl font-bold text-gray-900 mb-4">{dict.about.myProjects}</h2>
        {/* 分工（2026-12-01，附录 D 第 18 条）：只写可见文字，不加 JSON-LD 节点（个人站不写公司节点，11-22 定）。
            /en/about 是冻结页：这一格只放原来的项目列表（写成 {!frozen && …} 会在 RSC 里多一个 false），解冻后自动出现 */}
        {aboutFrozen ? projectList : (
          <>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "ProfilePage",
                  "@id": `${SITE_URL}/${lang}/about#profilepage`,
                  url: `${SITE_URL}/${lang}/about`,
                  name: lang === "zh" ? "关于 Jason Zhu（祝彦森 / Yansen Zhu）" : "About Jason Zhu (Yansen Zhu, 祝彦森)",
                  mainEntity: { "@id": PERSON_ID },
                }),
              }}
            />
            {projectList}
            <p className="mt-4 text-sm text-gray-500 leading-relaxed">
              {lang === "zh" ? (
                <>
                  分工：Agent Skills Hub 由 GoSailGlobal LLC 运营；GoSail Lab 是 Jason 的 MCN 服务。Jason 的 ORCID：
                  <a href={ORCID_URL} target="_blank" rel="noopener noreferrer" className="text-[var(--primary)] hover:underline">{ORCID_ID}</a>。
                </>
              ) : (
                <>
                  Who runs what: Agent Skills Hub is operated by GoSailGlobal LLC; GoSail Lab is Jason&apos;s MCN service. Jason&apos;s ORCID iD:{" "}
                  <a href={ORCID_URL} target="_blank" rel="noopener noreferrer" className="text-[var(--primary)] hover:underline">{ORCID_ID}</a>.
                </>
              )}
            </p>
          </>
        )}
      </section>

      {/* Timeline */}
      <section className="mb-12">
        <h2 className="text-xl font-bold text-gray-900 mb-4">{dict.about.career}</h2>
        <div className="space-y-6">
          {timeline.map((item) => (
            <div key={item.period} className="flex gap-4">
              <div className="w-16 shrink-0">
                <span className="text-sm font-medium text-[var(--primary)]">
                  {item.period}
                </span>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{item.title}</h3>
                <p className="text-sm text-gray-500 mt-1">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Granted Invention Patents */}
      {!aboutFrozen && (
        <section id="patents" className="mb-12">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-xl font-bold text-gray-900">
              {lang === "zh" ? "已授权发明专利（中国）" : "Granted Invention Patents (China)"}
            </h2>
            <Link
              href={`/${lang}/research`}
              className="text-sm font-medium text-[var(--primary)] hover:underline shrink-0"
            >
              {lang === "zh" ? "全部研究与论文 →" : "Papers & datasets →"}
            </Link>
          </div>
          <p className="text-sm text-gray-500 mb-4 leading-relaxed">
            {lang === "zh"
              ? "祝彦森（Yansen Zhu）署名发明人的 6 件有效已授权中国发明专利（其中 2 件为第一发明人），来自此前做搜索、推荐与知识图谱算法工程师时的研发工作；专利权人为当时任职公司所属集团。"
              : "Named inventor (祝彦森 / Yansen Zhu) on six active granted Chinese invention patents (two as first-named inventor) from earlier work in search, recommendation and knowledge graphs. All six are assigned to the former employer's group."}
          </p>
          <div className="space-y-2.5">
            {GRANTED_PATENTS.map((patent) => (
              <a
                key={patent.number}
                href={`https://patents.google.com/patent/${patent.number}/${lang === "en" ? "en" : "zh"}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-4 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-gray-900 leading-snug">
                    {lang === "en" ? patent.titleEn : patent.titleZh}
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {patent.firstInventor && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                        {lang === "en" ? "First inventor" : "第一发明人"}
                      </span>
                    )}
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                      {patent.number}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  {lang === "en"
                    ? `Granted ${patent.granted} · Assignee: ${patent.assigneeEn}`
                    : `授权日 ${patent.granted} · 专利权人：${patent.assigneeZh}`}
                </p>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Skills */}
      <section className="mb-12">
        <h2 className="text-xl font-bold text-gray-900 mb-4">{dict.about.skills}</h2>
        <div className="flex flex-wrap gap-2">
          {dict.about.skillTags.map((skill) => (
            <span
              key={skill}
              className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-full text-sm"
            >
              {skill}
            </span>
          ))}
        </div>
      </section>

      {/* Social Links */}
      <section>
        <h2 className="text-xl font-bold text-gray-900 mb-4">{dict.about.findMe}</h2>
        <div className="space-y-3">
          {socials.map((social) => {
            const content = (
              <>
                <span className="text-gray-600">{social.icon}</span>
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {social.name}
                  </p>
                  <p className="text-xs text-gray-400">
                    {social.handle}
                    {!social.url && <span className="ml-1 text-gray-300">{dict.about.wechatNote}</span>}
                  </p>
                </div>
              </>
            );

            if (social.url) {
              return (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel={aboutFrozen ? "noopener noreferrer" : "me noopener noreferrer"}
                  className="flex items-center gap-3 p-4 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all"
                >
                  {content}
                </a>
              );
            }

            return (
              <div
                key={social.name}
                className="flex items-center gap-3 p-4 rounded-xl border border-gray-100 bg-gray-50"
              >
                {content}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
