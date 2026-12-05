import Link from "@/components/Link";
import { CLINIC_CHECKS } from "@/lib/check-counts";

interface Props {
  lang: "zh" | "en";
  indexLabel: { zh: string; en: string };
}

/**
 * High-intent B2B conversion bar modeled on the Answer Index -> Free AEO Audit -> Strategy Call funnel.
 * Mounted ONLY on non-frozen /[lang]/geo/* index pages.
 */
export default function AnswerIndexB2BBar({ lang, indexLabel }: Props) {
  const isZh = lang === "zh";

  return (
    <section
      aria-label={isZh ? "免费 AEO 与知识图谱实体缺口诊断" : "Free AEO & Knowledge Graph Entity Gap Audit"}
      className="mb-8 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-white to-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              {isZh ? "免费 AEO / KG 实体缺口诊断" : "Free AEO & KG Entity Gap Check"}
            </span>
            <span className="text-xs text-gray-500">
              {isZh
                ? `基于 ${indexLabel.zh} 同套实测探针`
                : `Powered by the same live probes behind ${indexLabel.en}`}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1">
            {isZh
              ? "查查你的品牌在 ChatGPT / Perplexity / Google KG 里排第几？"
              : "See Where Your Brand Stands in ChatGPT, Perplexity & Google Knowledge Graph"}
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            {isZh
              ? `输入域名立即跑 ${CLINIC_CHECKS} 项零 JS AI 可读性扫描；或直接预约 Jason Zhu (Yansen Zhu) 获取 1 页实体缺口 + 品牌词归因诊断书，也可直接拿走开源 SKILL.md 自己跑。`
              : `Run an instant ${CLINIC_CHECKS}-check zero-JS AI Readiness scan on your domain, grab our open-source GEO SKILL.md playbooks, or book a 1-page Entity Gap & AEO Sprint diagnostic with Jason Zhu (Yansen Zhu).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href={`/${lang}/go-global/ai-readiness`}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
          >
            {isZh ? "跑免费 AI 可读性诊断 →" : "Run Free AEO Scan →"}
          </Link>
          <Link
            href={`/${lang}/contact`}
            className="inline-flex items-center justify-center rounded-lg bg-gray-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-gray-800 transition-colors"
          >
            {isZh ? "预约实体缺口咨询" : "Book Strategy Call"}
          </Link>
          <Link
            href={`/${lang}/skills`}
            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-700 hover:border-emerald-400 hover:text-emerald-800 transition-colors"
          >
            {isZh ? "开源 SKILL.md ↗" : "Free SKILL.md Hub"}
          </Link>
        </div>
      </div>
    </section>
  );
}
