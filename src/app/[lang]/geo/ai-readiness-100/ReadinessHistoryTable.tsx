import React from "react";

/** 往期文件里的一期（ops/geo/indexes/ai-readiness-100/run_readiness_100.mjs --history-json 写的） */
export interface ReadinessHistoryIssue {
  issue: string;
  date: string;
  checks_total: number;
  core_checks: number;
  experimental_checks: number;
  sites_ok: number;
  avg_score: number;
  avg_core_score: number;
  grade_a_count: number;
  llms_txt_passed_pct: number;
  ai_crawlers_blocked_pct: number;
  /** 在哪跑的：github = GitHub 的云服务器（2027-01 起），local = 本地电脑 */
  vantage?: "github" | "local";
  /** 1 或没有 = 7 关直接相加的旧算法；2 = 只算核心检查的新算法（2027-01 那期起） */
  scoring_version?: number;
  /** 跑榜的机器整站读不到的站 */
  unreadable_domains?: string[];
  /** 这一期 CSV 在公开仓库里的存档地址 */
  csv: string;
}

export interface ReadinessHistory {
  slug: string;
  issues: ReadinessHistoryIssue[];
}

/**
 * 可读性榜往期：每期的检查项数、均分、A 级站数、llms.txt 和封 AI 爬虫的比例。少于两期不显示。
 * 两期检查项数不一样（11 月 26 项，12 月起 28 项）时，总分不能直接比，表下面写明。
 */
export default function ReadinessHistoryTable({ history, lang }: { history: ReadinessHistory; lang: "zh" | "en" }) {
  const isZh = lang === "zh";
  const issues = history.issues;
  if (issues.length < 2) return null;
  // 第一期用新算法的（之前各期的总分和它不能直接比）
  const firstNewScoring = issues.find((i, idx) => i.scoring_version === 2 && idx > 0 && issues[idx - 1].scoring_version !== 2);
  const checkCounts = Array.from(new Set(issues.map((i) => i.checks_total)));
  // 第一期在 GitHub 云服务器上跑的（之前在本地电脑上）：只拦云服务器 IP 的站会变成读不到，均分跟着低一点
  const firstCloud = issues.find((i, idx) => idx > 0 && i.vantage === "github" && issues[idx - 1].vantage !== "github");
  const th = "py-3 px-3 whitespace-nowrap";
  const td = "py-3 px-3 font-mono text-gray-700 whitespace-nowrap";

  return (
    <section id="history" className="scroll-mt-24 space-y-3">
      <div>
        <h2 className="text-lg font-bold text-gray-900">
          {isZh
            ? `往期（${issues[0].issue} → ${issues[issues.length - 1].issue}）`
            : `Past issues (${issues[0].issue} → ${issues[issues.length - 1].issue})`}
        </h2>
        <p className="text-xs text-gray-500 mt-1 leading-relaxed max-w-3xl">
          {checkCounts.length > 1
            ? isZh
              ? `几期的检查项数不一样（${issues.map((i) => `${i.issue} ${i.checks_total} 项`).join("，")}），满分的构成变了，总分和核心分不能直接比；看同一项指标（${firstNewScoring ? "有 llms.txt 的比例" : "有 llms.txt、封 AI 爬虫的比例"}）更可靠。`
              : `The number of checks changed between issues (${issues.map((i) => `${i.issue}: ${i.checks_total}`).join(", ")}), so total and core scores are not directly comparable. Single-signal rates (${firstNewScoring ? "llms.txt" : "llms.txt, AI crawlers blocked"}) are.`
            : isZh
              ? "每期同一套检查、同一批 100 个网站。"
              : "Same checks and the same 100 sites every issue."}
          {firstNewScoring &&
            (isZh
              ? `${firstNewScoring.issue} 起体检换了算法：总分只算核心检查，没测出来的项不计分，训练类爬虫挡不挡不扣分，读不到页面的站不给分、不进均分。所以这一期起的均分、核心均分、A 级站数和「封 AI 爬虫」的比例（现在只看检索类和用户触发类爬虫）都不能和之前各期直接比。`
              : ` From ${firstNewScoring.issue} the scan scores differently: core checks only, untested checks left out, no penalty for keeping training crawlers out, and sites that could not be read get no score and are left out of the averages. So the averages, the Grade A count and the "blocks AI bots" rate (now search and user-triggered crawlers only) are not comparable with earlier issues.`)}
          {firstCloud &&
            (isZh
              ? `${firstCloud.issue} 起在 GitHub 的云服务器上跑（之前在本地电脑上）：只拦云服务器 IP 的站会变成读不到，均分会因此低一点。`
              : ` From ${firstCloud.issue} the index runs on GitHub's cloud servers (before: a local computer). Sites that block cloud IPs only become unreadable, which lowers the average a little.`)}
        </p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
              <th className={`${th} pl-5`}>{isZh ? "期数" : "Issue"}</th>
              <th className={th}>{isZh ? "检查项" : "Checks"}</th>
              <th className={th}>{isZh ? "均分" : "Avg score"}</th>
              <th className={th}>{isZh ? "核心均分" : "Core avg"}</th>
              <th className={th}>{isZh ? "A 级站" : "Grade A"}</th>
              <th className={th}>{isZh ? "有 llms.txt" : "Has llms.txt"}</th>
              <th className={th}>{isZh ? "封 AI 爬虫" : "Blocks AI bots"}</th>
              <th className={th}>{isZh ? "读不到" : "Unreadable"}</th>
              <th className={`${th} pr-5 text-right`}>{isZh ? "数据" : "Data"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {[...issues].reverse().map((i) => (
              <tr key={i.issue}>
                <td className={`${td} pl-5 font-medium text-gray-900`}>{i.issue}</td>
                <td className={td}>
                  {i.checks_total}
                  <span className="hidden sm:inline text-gray-400">
                    {isZh ? `（${i.core_checks} 核心 + ${i.experimental_checks} 实验）` : ` (${i.core_checks} core + ${i.experimental_checks})`}
                  </span>
                </td>
                <td className={td}>{i.avg_score.toFixed(1)}</td>
                <td className={td}>{i.avg_core_score.toFixed(1)}</td>
                <td className={td}>
                  {i.grade_a_count}/{i.sites_ok}
                </td>
                <td className={td}>{i.llms_txt_passed_pct}%</td>
                <td className={td}>{i.ai_crawlers_blocked_pct}%</td>
                <td className={td}>{i.unreadable_domains ? i.unreadable_domains.length : "—"}</td>
                <td className={`${td} pr-5 text-right`}>
                  <a href={i.csv} className="underline underline-offset-2 hover:text-gray-900" rel="noopener">
                    CSV
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
