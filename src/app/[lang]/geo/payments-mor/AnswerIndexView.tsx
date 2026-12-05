"use client";

import React, { useMemo, useState } from "react";
import Link from "@/components/Link";
import IndexHistoryTable, { type IndexHistory } from "./IndexHistoryTable";

export interface EngineBrandMetric {
  presence_count: number;
  valid_answers: number;
  presence_pct: number;
  recommended_pct: number;
}

export interface BrandRealWorld {
  new_sellers_since_2025: number | null;
  ai_product_share_pct: number | null;
  fee_20usd_taken: string | null;
  fee_20usd_note?: string;
}

export interface BrandRanking {
  id: string;
  name: string;
  domain: string;
  is_mor: string;
  presence_count: number;
  presence_pct: number;
  recommended_count: number;
  recommended_pct: number;
  first_pick_count: number;
  first_pick_pct: number;
  share_of_voice_pct: number;
  questions_covered: number;
  questions_total: number;
  by_engine: Record<string, EngineBrandMetric>;
  real_world: BrandRealWorld | null;
}

export interface QuestionEngineCell {
  valid_answers: number;
  top_brands: string[];
  brand_states: Record<string, "recommended" | "mentioned" | "absent">;
}

export interface QuestionRow {
  id: string;
  category: string;
  category_label: { en: string; zh: string };
  question: string;
  engines: Record<string, QuestionEngineCell>;
}

export interface AnswerIndexData {
  slug: string;
  issue: string;
  date: string;
  title: { en: string; zh: string };
  subtitle: { en: string; zh: string };
  datasets: {
    adoption_doi?: string;
    fees_doi?: string;
    paper_doi?: string;
  };
  methodology: {
    questions_count: number;
    engines: Array<{
      id: string;
      label: string;
      samples_per_question: number;
      valid_answers: number;
    }>;
    total_answers_attempted: number;
    total_valid_answers: number;
    errors: number;
    left_out: number;
    cost_usd: number;
    location: string;
    jasonzhu_cited_answers: number;
    jasonzhu_named_answers: number;
  };
  rankings: BrandRanking[];
  questions: QuestionRow[];
}

function pillStyle(state: "recommended" | "mentioned" | "absent") {
  if (state === "recommended") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (state === "mentioned") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-gray-200 bg-white text-gray-400";
}

function formatNum(n: number | null | undefined) {
  if (typeof n !== "number") return "—";
  return n.toLocaleString("en-US");
}

export default function AnswerIndexView({
  data,
  lang,
  history,
  clinicChecks,
}: {
  data: AnswerIndexData;
  lang: "zh" | "en";
  /** 往期（每月任务往 payments-mor-history.json 里追加）；两期以上才显示「往期对比」 */
  history?: IndexHistory;
  /** 急诊室现在跑几项检查（页面从 @/lib/check-counts 传进来；这里是客户端组件，不能直接引扫描器） */
  clinicChecks: number;
}) {
  const isZh = lang === "zh";
  const [engineTab, setEngineTab] = useState<string>("all");
  const [selectedBrandId, setSelectedBrandId] = useState<string>(
    data.rankings[0]?.id || "paddle"
  );
  const [matrixMode, setMatrixMode] = useState<"brand" | "top">("brand");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [copiedLink, setCopiedLink] = useState(false);

  const engines = data.methodology.engines;

  // Sort rankings dynamically when an individual engine tab is selected
  const sortedRankings = useMemo(() => {
    if (engineTab === "all") return data.rankings;
    return [...data.rankings].sort((a, b) => {
      const ae = a.by_engine[engineTab];
      const be = b.by_engine[engineTab];
      const ap = ae?.presence_pct ?? 0;
      const bp = be?.presence_pct ?? 0;
      if (bp !== ap) return bp - ap;
      return (be?.recommended_pct ?? 0) - (ae?.recommended_pct ?? 0);
    });
  }, [data.rankings, engineTab]);

  const selectedBrand = useMemo(
    () => data.rankings.find((b) => b.id === selectedBrandId) || data.rankings[0],
    [data.rankings, selectedBrandId]
  );

  // Extract unique question categories
  const categories = useMemo(() => {
    const map = new Map<string, { en: string; zh: string }>();
    for (const q of data.questions) {
      if (!map.has(q.category)) {
        map.set(q.category, q.category_label);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [data.questions]);

  const filteredQuestions = useMemo(() => {
    if (categoryFilter === "all") return data.questions;
    return data.questions.filter((q) => q.category === categoryFilter);
  }, [categoryFilter, data.questions]);

  // Top KPI highlights derived purely from live dataset
  const topOverall = data.rankings[0];
  const topMor = data.rankings.find((b) => b.is_mor === "Yes") || topOverall;
  const highestAiShareBrand = useMemo(() => {
    return data.rankings
      .filter((b) => typeof b.real_world?.ai_product_share_pct === "number")
      .sort(
        (a, b) =>
          (b.real_world?.ai_product_share_pct ?? 0) -
          (a.real_world?.ai_product_share_pct ?? 0)
      )[0];
  }, [data.rankings]);

  function copyPageUrl() {
    const url = `https://jasonzhu.ai/${lang}/geo/payments-mor`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="space-y-12">
      {/* 1. 顶部 4 宫格高管结论 */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-0 sm:divide-x divide-gray-200">
          <div className="sm:pr-8">
            <p className="text-xs font-medium text-gray-500">
              {isZh ? "总有效 AI 回答样本" : "Live AI answers analyzed"}
            </p>
            <p className="mt-1 text-4xl md:text-5xl font-bold tracking-tight text-emerald-600">
              {data.methodology.total_valid_answers}
            </p>
            <p className="mt-1.5 text-xs text-gray-500">
              {isZh
                ? `${data.methodology.questions_count} 道真实英文买方问题 × ${engines.length} 大 AI 引擎（每题多轮采样）`
                : `${data.methodology.questions_count} real buyer prompts × ${engines.length} AI engines (multi-run)`}
            </p>
          </div>

          <div className="sm:pl-8">
            <p className="text-xs font-medium text-gray-500">
              {isZh ? "AI 推荐率第 1 名（MoR）" : "#1 recommended Merchant of Record"}
            </p>
            <p className="mt-1 text-4xl md:text-5xl font-bold tracking-tight text-gray-900">
              {topMor?.name || "—"}
            </p>
            <p className="mt-1.5 text-xs text-gray-500">
              {topMor
                ? isZh
                  ? `出现在 ${topMor.presence_pct}% 的回答中 · ${topMor.recommended_pct}% 列为核心推荐`
                  : `Present in ${topMor.presence_pct}% of answers · shortlisted in ${topMor.recommended_pct}%`
                : ""}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 divide-y divide-gray-200">
          <div className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs text-gray-500">
                {isZh ? "AI 总曝光最高平台" : "Highest overall AI presence"}
              </p>
              <p className="mt-1 text-lg font-bold text-gray-900">
                {topOverall?.name} · {topOverall?.presence_pct}%
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                {topOverall
                  ? isZh
                    ? `占所有被追踪平台声量份额 ${topOverall.share_of_voice_pct}%，覆盖 ${topOverall.questions_covered} / ${topOverall.questions_total} 个问题`
                    : `${topOverall.share_of_voice_pct}% share of voice across ${topOverall.questions_covered} of ${topOverall.questions_total} buyer questions`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={copyPageUrl}
              className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
            >
              {copiedLink
                ? isZh
                  ? "✓ 已复制榜单链接"
                  : "✓ Link copied"
                : isZh
                ? "复制本期榜单链接"
                : "Copy index link"}
            </button>
          </div>

          {highestAiShareBrand && (
            <div className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs text-gray-500">
                  {isZh
                    ? "真实世界反差 · AI 产品占比最高的 MoR（20 万条收款链接实测）"
                    : "Real-world contrast · Highest AI-product share (200k checkout links)"}
                </p>
                <p className="mt-1 text-lg font-bold text-gray-900">
                  {highestAiShareBrand.name} ·{" "}
                  {highestAiShareBrand.real_world?.ai_product_share_pct}%{" "}
                  <span className="text-sm font-normal text-gray-500">
                    {isZh ? "新卖家在做 AI 产品" : "of new sellers build AI products"}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {isZh
                    ? `但在当前 AI 回答里的出现率仅为 ${highestAiShareBrand.presence_pct}%（\$20 跨国订阅实测扣费 ${highestAiShareBrand.real_world?.fee_20usd_taken || "—"}）`
                    : `Yet appears in ${highestAiShareBrand.presence_pct}% of AI answers ($20 cross-border sub fee: ${highestAiShareBrand.real_world?.fee_20usd_taken || "—"})`}
                </p>
              </div>
              <Link
                href={`/${lang}/go-global/payments`}
                className="text-xs font-medium text-gray-700 hover:text-gray-900 underline underline-offset-4 whitespace-nowrap"
              >
                {isZh ? "打开收款费率选择器 →" : "Compare real fees →"}
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* 2. 主榜单：AI 推荐率 vs 真实 20 万卖家占比 & $20 实测费率 */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-gray-900">
              {isZh
                ? "AI 推荐总榜 vs 真实独立开发者选用与费率"
                : "AI recommendation rankings vs real adoption & fees"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {isZh
                ? "点击任意一行，即可在下方 20 题矩阵里高亮该平台在四大 AI 中的逐题表现。"
                : "Click any platform row to inspect its question-by-question visibility across all 4 engines below."}
            </p>
          </div>

          {/* 引擎切换胶囊 */}
          <div className="inline-flex flex-wrap rounded-xl border border-gray-200 bg-white p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setEngineTab("all")}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                engineTab === "all"
                  ? "bg-gray-900 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {isZh ? "全部 4 引擎" : "All 4 engines"}
            </button>
            {engines.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setEngineTab(e.id)}
                className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                  engineTab === e.id
                    ? "bg-gray-900 text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                <th className="py-3.5 pl-5 pr-2">#</th>
                <th className="py-3.5 px-3">{isZh ? "平台" : "Platform"}</th>
                <th className="py-3.5 px-3">
                  {isZh ? "AI 出现率" : "AI Presence"}
                </th>
                <th className="py-3.5 px-3">
                  {isZh ? "核心推荐率" : "Shortlisted"}
                </th>
                <th className="py-3.5 px-3">
                  {isZh ? "声量份额" : "Share of Voice"}
                </th>
                <th className="py-3.5 px-3">
                  {isZh ? "真实新增卖家 (2025+)" : "New Sellers (2025+)"}
                </th>
                <th className="py-3.5 px-3">
                  {isZh ? "AI 产品占比" : "AI Product Share"}
                </th>
                <th className="py-3.5 pl-3 pr-5 text-right">
                  {isZh ? "$20 订阅实扣" : "$20 Sub Fee"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sortedRankings.map((b, idx) => {
                const isSelected = b.id === selectedBrandId;
                const engMetric = engineTab === "all" ? null : b.by_engine[engineTab];
                const presPct = engMetric ? engMetric.presence_pct : b.presence_pct;
                const recPct = engMetric ? engMetric.recommended_pct : b.recommended_pct;
                const presCount = engMetric ? engMetric.presence_count : b.presence_count;
                const totalAns = engMetric
                  ? engMetric.valid_answers
                  : data.methodology.total_valid_answers;

                return (
                  <tr
                    key={b.id}
                    onClick={() => {
                      setSelectedBrandId(b.id);
                      setMatrixMode("brand");
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-emerald-50/45" : "hover:bg-gray-50/70"
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-2 text-xs font-mono text-gray-400">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold ${
                            isSelected ? "text-emerald-700" : "text-gray-900"
                          }`}
                        >
                          {b.name}
                        </span>
                        {b.is_mor === "Yes" && (
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                            MoR
                          </span>
                        )}
                      </div>
                      <span className="block text-xs text-gray-400">{b.domain}</span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-semibold text-gray-900">{presPct}%</span>
                      <span className="ml-1.5 text-xs text-gray-400">
                        ({presCount}/{totalAns})
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-gray-700">
                      {recPct}%
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-gray-600">
                      {engineTab === "all" ? `${b.share_of_voice_pct}%` : "—"}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-gray-700 font-mono text-xs">
                      {formatNum(b.real_world?.new_sellers_since_2025)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-gray-700">
                      {typeof b.real_world?.ai_product_share_pct === "number"
                        ? `${b.real_world.ai_product_share_pct}%`
                        : "—"}
                    </td>
                    <td
                      className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap font-mono text-xs text-gray-700"
                      title={b.real_world?.fee_20usd_note || ""}
                    >
                      {b.real_world?.fee_20usd_taken || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-gray-400 leading-relaxed">
          {isZh
            ? "口径说明：「AI 出现率」指回答正文提到该平台或引用其官网的比例；「核心推荐率」指被列为加粗要点/首要候选选项的比例；「真实新增卖家」与「AI 产品占比」来自本站 20 万条托管结账链接数据集（DOI: 10.5281/zenodo.24386242），「$20 订阅实扣」来自跨国 AI SaaS 实测费率数据集（DOI: 10.5281/zenodo.24387071）。"
            : "Definitions: AI Presence counts answers naming the platform or citing its domain; Shortlisted counts answers presenting it as a primary bolded option. Real-world adoption comes from our 200k hosted checkout links dataset (DOI: 10.5281/zenodo.24386242); $20 fees come from our itemized cross-border benchmark (DOI: 10.5281/zenodo.24387071)."}
        </p>
      </section>

      {/* 2.5 往期对比：每家每期的出现率 / 推荐名单 / 首推，和上一期比变了多少 */}
      {history && <IndexHistoryTable history={history} order={data.rankings.map((r) => r.id)} lang={lang} />}

      {/* 3. 四大引擎横向对比小表（看不同大模型的偏好差异） */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            {isZh ? "四大 AI 引擎偏好拆解（Top 10 平台）" : "Engine-by-engine breakdown (Top 10)"}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {isZh
              ? "同一套 20 个问题，ChatGPT、Perplexity、Gemini 与 Google AI Mode 的推荐偏好存在明显分化。"
              : "The same 20 prompts reveal sharp differences across ChatGPT, Perplexity, Gemini, and Google AI Mode."}
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                <th className="py-3 pl-5 pr-3">{isZh ? "平台" : "Platform"}</th>
                {engines.map((e) => (
                  <th key={e.id} className="py-3 px-3 text-right">
                    {e.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.rankings.slice(0, 10).map((b) => (
                <tr key={b.id} className="hover:bg-gray-50/70">
                  <td className="py-3 pl-5 pr-3 font-medium text-gray-900">{b.name}</td>
                  {engines.map((e) => {
                    const val = b.by_engine[e.id]?.presence_pct ?? 0;
                    return (
                      <td
                        key={e.id}
                        className={`py-3 px-3 text-right font-mono text-xs ${
                          val >= 60
                            ? "font-semibold text-emerald-700"
                            : val >= 25
                            ? "text-gray-800"
                            : "text-gray-400"
                        }`}
                      >
                        {val}%
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. 20 题 × 4 引擎矩阵（对标 aeoengine.ai 第 3–5 页，且支持切换任意品牌或看各题冠军） */}
      <section id="prompt-matrix" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-gray-900">
              {matrixMode === "brand" && selectedBrand
                ? isZh
                  ? `20 道买方问题逐题矩阵：${selectedBrand.name}`
                  : `20 buyer prompts × 4 engines: ${selectedBrand.name}`
                : isZh
                ? "20 道买方问题逐题矩阵：各引擎高频推荐"
                : "20 buyer prompts × 4 engines: Top picks"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {isZh
                ? "切换不同平台查看它在每道真实问题中的「推荐 / 提及 / 缺席」状态，或切到「各题首选」纵览全局。"
                : "Switch platforms to inspect Shortlisted / Mentioned / Absent pills, or view Top picks per engine."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex rounded-xl border border-gray-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setMatrixMode("brand")}
                className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                  matrixMode === "brand"
                    ? "bg-gray-900 text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {isZh ? "按单个平台看" : "By platform"}
              </button>
              <button
                type="button"
                onClick={() => setMatrixMode("top")}
                className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                  matrixMode === "top"
                    ? "bg-gray-900 text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {isZh ? "看各题首选" : "Top picks"}
              </button>
            </div>

            <select
              aria-label={isZh ? "按场景筛选" : "Filter by category"}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 focus:border-gray-900 focus:outline-none"
            >
              <option value="all">
                {isZh ? `全部 ${data.questions.length} 题` : `All ${data.questions.length} prompts`}
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label[lang]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 平台快捷选择条 */}
        {matrixMode === "brand" && (
          <div className="flex flex-wrap gap-1.5">
            {data.rankings.slice(0, 12).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBrandId(b.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  b.id === selectedBrandId
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
                }`}
              >
                {b.name}{" "}
                <span className={b.id === selectedBrandId ? "text-emerald-100" : "text-gray-400"}>
                  {b.presence_pct}%
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                <th className="py-3.5 pl-5 pr-4 min-w-[260px]">
                  {isZh ? "英文买方问题（Prompt）" : "Buyer Prompt"}
                </th>
                {engines.map((e) => (
                  <th key={e.id} className="py-3.5 px-3 text-center whitespace-nowrap">
                    {e.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredQuestions.map((q) => (
                <tr key={q.id} className="hover:bg-gray-50/50">
                  <td className="py-4 pl-5 pr-4 align-top">
                    <p className="text-sm text-gray-900 leading-snug">{q.question}</p>
                    <span className="mt-1 inline-block text-[11px] text-gray-400">
                      {q.category_label[lang]}
                    </span>
                  </td>
                  {engines.map((e) => {
                    const cell = q.engines[e.id];
                    if (!cell) {
                      return (
                        <td key={e.id} className="py-4 px-3 text-center text-xs text-gray-300">
                          —
                        </td>
                      );
                    }

                    if (matrixMode === "top") {
                      return (
                        <td key={e.id} className="py-4 px-3 align-top text-center">
                          <div className="flex flex-col items-center gap-1">
                            {cell.top_brands.length > 0 ? (
                              cell.top_brands.map((name) => (
                                <span
                                  key={name}
                                  className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-700 whitespace-nowrap"
                                >
                                  {name}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-gray-300">—</span>
                            )}
                          </div>
                        </td>
                      );
                    }

                    const st =
                      (selectedBrand && cell.brand_states[selectedBrand.id]) || "absent";
                    const label =
                      st === "recommended"
                        ? isZh
                          ? "核心推荐"
                          : "Shortlisted"
                        : st === "mentioned"
                        ? isZh
                          ? "提及"
                          : "Mentioned"
                        : isZh
                        ? "缺席"
                        : "Absent";

                    return (
                      <td key={e.id} className="py-4 px-3 text-center align-middle">
                        <span
                          className={`inline-flex items-center justify-center min-w-[80px] rounded-full border px-3 py-1 text-xs font-medium ${pillStyle(
                            st
                          )}`}
                        >
                          {label}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. 方法论 + 底部克制转化区 */}
      <section className="pt-2 space-y-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-emerald-700 mb-2">
            {isZh ? "测测你自己的网站" : "Check your own site"}
          </p>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">
            {isZh
              ? "想知道 AI 能不能顺利读懂并引用你的网站？"
              : "Want to see how AI reads your own website?"}
          </h2>
          <p className="mt-3 text-sm md:text-base text-gray-600 leading-relaxed">
            {isZh
              ? `用我们的免费 AI 网站诊断工具，3 秒检测 ${clinicChecks} 项 AI 抓取、可读性、Schema 与 Agent 协议指标，并支持输入竞品域名同屏 PK。`
              : `Run our free 3-second AI Readiness Audit across ${clinicChecks} crawl, readability, Schema & agent signals — with live competitor comparison and a ready-to-paste fix prompt.`}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Link
              href={`/${lang}/go-global/ai-readiness`}
              className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 transition-colors"
            >
              {isZh ? "免费检测我的网站 →" : "Audit my website free →"}
            </Link>
            <Link
              href={`/${lang}/go-global/payments`}
              className="text-sm font-medium text-gray-600 hover:text-gray-900 underline underline-offset-4"
            >
              {isZh ? "收款平台费率选择器" : "Payment platform picker"}
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3 text-xs text-gray-500 leading-relaxed">
          <p className="font-semibold text-gray-900">
            {isZh ? "方法论与开放数据说明" : "Methodology & Open Data"}
          </p>
          <p>
            {isZh
              ? `本期采样日期 ${data.date}，采样环境：${data.methodology.location}（未登录、无历史记忆），共采集 ${data.methodology.total_valid_answers} 份有效回答（每道题在各引擎均执行多轮独立采样以平滑随机波动）。`
              : `Sampled on ${data.date} (${data.methodology.location}, no login or chat history). Total ${data.methodology.total_valid_answers} valid live answers across multiple independent runs per prompt to reduce single-run variance.`}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1">
            <Link
              href={`/${lang}/research/indie-saas-payments-mor-shift-2026`}
              className="text-emerald-700 hover:underline"
            >
              {isZh
                ? "关联工作论文：20 万条独立开发收款链接与 MoR 迁移"
                : "Working Paper: 200k Indie Payments & MoR Shift (DOI 10.5281/zenodo.24420870)"}
            </Link>
            <Link
              href={`/${lang}/go-global/weekly`}
              className="text-gray-700 hover:underline"
            >
              {isZh ? "出海选品与新卖家周报" : "Weekly New Sellers Report"}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
