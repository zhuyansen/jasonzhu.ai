"use client";

import React, { useState } from "react";

/** 往期文件里的一期（ops/geo/indexes/run_answer_index.py --history-json 写的，每月任务自动追加） */
export interface HistoryBrand {
  id: string;
  name: string;
  presence_pct: number;
  recommended_pct: number;
  first_pick_pct: number;
}

export interface HistoryIssue {
  issue: string;
  date: string;
  total_valid_answers: number;
  engines: string[];
  /** 这一期 CSV 在公开仓库里的存档地址 */
  csv: string;
  brands: HistoryBrand[];
}

export interface IndexHistory {
  slug: string;
  issues: HistoryIssue[];
}

type Metric = "presence_pct" | "recommended_pct" | "first_pick_pct";

/** 每期约 150 条回答，单家的比例差不到这么多个百分点都在抽样误差里（95% 区间半宽约 8 个百分点），不当成趋势 */
const NOISE_PTS = 10;

const METRICS: Array<{ key: Metric; zh: string; en: string }> = [
  { key: "presence_pct", zh: "出现率", en: "Presence" },
  { key: "recommended_pct", zh: "进推荐名单", en: "Shortlisted" },
  { key: "first_pick_pct", zh: "首推", en: "First pick" },
];

function signed(delta: number): string {
  if (delta > 0) return `+${delta.toFixed(1)}`;
  if (delta < 0) return `−${Math.abs(delta).toFixed(1)}`;
  return "0.0";
}

/**
 * 往期对比：每家在每一期的出现率 / 进推荐名单 / 首推，最后一列是最新一期比上一期变了多少个百分点。
 * 品牌按最新一期的排名排（order）；少于两期不显示。
 */
export default function IndexHistoryTable({
  history,
  order,
  lang,
}: {
  history: IndexHistory;
  order: string[];
  lang: "zh" | "en";
}) {
  const isZh = lang === "zh";
  const [metric, setMetric] = useState<Metric>("presence_pct");
  const issues = history.issues;
  if (issues.length < 2) return null;

  const latest = issues[issues.length - 1];
  const prev = issues[issues.length - 2];
  const valueOf = (issue: HistoryIssue, id: string) => issue.brands.find((b) => b.id === id)?.[metric];
  const ids = [...order, ...latest.brands.map((b) => b.id).filter((id) => !order.includes(id))];
  const nameOf = (id: string) =>
    latest.brands.find((b) => b.id === id)?.name ?? issues.flatMap((i) => i.brands).find((b) => b.id === id)?.name ?? id;

  return (
    <section id="history" className="scroll-mt-24 space-y-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-gray-900">
            {isZh ? `往期对比（${prev.issue} → ${latest.issue}）` : `Month over month (${prev.issue} → ${latest.issue})`}
          </h2>
          <p className="mt-1 text-sm text-gray-500 max-w-2xl leading-relaxed">
            {isZh
              ? `每期同一套题：20 道买方问题 × 4 个 AI × 每题 2 次，每期约 150 条有效回答。单家变化小于约 ${NOISE_PTS} 个百分点在抽样误差内（灰色），别当成趋势。`
              : `Same questions every month: 20 buyer questions × 4 assistants × 2 runs, about 150 valid answers per issue. Changes under about ${NOISE_PTS} points are within sampling noise (grey), so don't read them as trends.`}
          </p>
        </div>
        <div className="inline-flex flex-wrap rounded-xl border border-gray-200 bg-white p-1 text-xs font-medium">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMetric(m.key)}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                metric === m.key ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {isZh ? m.zh : m.en}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
              <th className="py-3.5 pl-4 sm:pl-5 pr-2 sm:pr-3">{isZh ? "平台" : "Platform"}</th>
              {issues.map((i) => (
                <th key={i.issue} className="py-3.5 px-2 sm:px-3 whitespace-nowrap">
                  {i.issue}
                  <span className="ml-1 hidden sm:inline font-normal text-gray-400">
                    {isZh ? `（${i.total_valid_answers} 条）` : `(n=${i.total_valid_answers})`}
                  </span>
                </th>
              ))}
              <th className="py-3.5 pl-2 sm:pl-3 pr-4 sm:pr-5 text-right whitespace-nowrap">
                {isZh ? "变化" : "Change"}
                <span className="hidden sm:inline">{isZh ? "（百分点）" : " (pts)"}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {ids.map((id) => {
              const now = valueOf(latest, id);
              const before = valueOf(prev, id);
              const delta = now != null && before != null ? Math.round((now - before) * 10) / 10 : null;
              const real = delta != null && Math.abs(delta) >= NOISE_PTS;
              const deltaCls = delta == null || !real ? "text-gray-400" : delta > 0 ? "text-emerald-700 font-semibold" : "text-rose-700 font-semibold";
              return (
                <tr key={id} className="hover:bg-gray-50/60">
                  <td className="py-3 pl-4 sm:pl-5 pr-2 sm:pr-3 font-medium text-gray-900 sm:whitespace-nowrap">{nameOf(id)}</td>
                  {issues.map((i) => {
                    const v = valueOf(i, id);
                    return (
                      <td key={i.issue} className="py-3 px-2 sm:px-3 font-mono text-gray-700 whitespace-nowrap">
                        {v == null ? "—" : `${v.toFixed(1)}%`}
                      </td>
                    );
                  })}
                  <td className={`py-3 pl-2 sm:pl-3 pr-4 sm:pr-5 text-right font-mono whitespace-nowrap ${deltaCls}`}>
                    {delta == null ? "—" : `${real ? "" : "≈ "}${signed(delta)}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-gray-400 leading-relaxed">
        {isZh ? "每期的完整数据存档：" : "Full data for each issue: "}
        {issues.map((i, idx) => (
          <React.Fragment key={i.issue}>
            {idx > 0 && " · "}
            <a href={i.csv} className="underline underline-offset-2 hover:text-gray-700" rel="noopener">
              {i.issue} CSV
            </a>
          </React.Fragment>
        ))}
      </p>
    </section>
  );
}
