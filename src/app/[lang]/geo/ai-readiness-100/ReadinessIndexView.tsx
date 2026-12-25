"use client";

import React, { useMemo, useState } from "react";
import Link from "@/components/Link";
import ReadinessHistoryTable, { type ReadinessHistory } from "./ReadinessHistoryTable";

export type SignalState = "passed" | "partial" | "failed";

export interface SiteRankingRow {
  /** 没出分的站（拒绝跑榜机器的、超时的）没有名次 */
  rank: number | null;
  name: string;
  domain: string;
  category: string;
  x?: string;
  status: "ok" | "error";
  error?: string;
  score: number;
  core_score: number;
  core_earned: number;
  core_max: number;
  experimental_earned: number;
  experimental_max: number;
  grade: string;
  passed_checks: number;
  partial_checks: number;
  failed_checks: number;
  failed_keys: string[];
  categories: {
    crawl_permission: number;
    readability: number;
    findability: number;
    structured_meaning: number;
    commercial_legibility: number;
    agent_native: number;
    agent_interaction: number;
  };
  signals: {
    ai_crawlers: SignalState;
    bot_detection: SignalState;
    no_js: SignalState;
    json_ld: SignalState;
    llms_txt: SignalState;
    markdown_negotiation: SignalState;
    webmcp_tools: SignalState;
    mcp_server_card: SignalState;
  };
}

export interface CategorySummaryRow {
  id: string;
  label: { en: string; zh: string };
  count: number;
  avg_score: number;
  avg_core_score: number;
  llms_txt_pct: number;
  ai_bots_blocked_pct: number;
  top_domain: string;
  top_score: number;
}

export interface TopFailedCheckRow {
  key: string;
  level: number;
  max_score: number;
  title: { en: string; zh: string };
  fail_count: number;
  fail_pct: number;
}

export interface ReadinessIndexData {
  slug: string;
  issue: string;
  date: string;
  title: { en: string; zh: string };
  subtitle: { en: string; zh: string };
  methodology: {
    total_sites_attempted: number;
    total_sites_ok: number;
    errors: number;
    checks_total: number;
    core_checks: number;
    experimental_checks: number;
    elapsed_sec: number;
    llm_cost_usd: number;
    /** 在哪跑的：github = GitHub 的云服务器（2027-01 起），local = 本地电脑（2026-11、12） */
    vantage?: "github" | "local";
    /** 2 = 体检的新算法（2027-01 那期起）：读不到页面的站不给分、不排名。没有这个字段的是旧算法 */
    scoring_version?: number;
  };
  summary: {
    avg_score: number;
    avg_core_score: number;
    avg_experimental: number;
    grade_a_count: number;
    grade_a_pct: number;
    ai_crawlers_blocked_pct: number;
    waf_blocked_pct: number;
    no_js_failed_pct: number;
    json_ld_passed_pct: number;
    llms_txt_passed_pct: number;
    markdown_neg_passed_pct: number;
    webmcp_passed_pct: number;
    mcp_card_passed_pct: number;
    /** 跑榜的机器整站读不到的站（被拦，分数只反映「被拦」），run_readiness_100.mjs 的 unreadableDomains() */
    unreadable_domains?: string[];
    counts: {
      ai_crawlers_blocked_count: number;
      ai_crawlers_partial_count: number;
      waf_blocked_count: number;
      no_js_failed_count: number;
      json_ld_passed_count: number;
      llms_txt_passed_count: number;
      markdown_neg_passed_count: number;
      webmcp_passed_count: number;
      mcp_card_passed_count: number;
    };
  };
  categories: CategorySummaryRow[];
  top_failed_checks: TopFailedCheckRow[];
  rankings: SiteRankingRow[];
}

function signalBadge(state: SignalState, isZh: boolean) {
  if (state === "passed") {
    return {
      cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
      text: isZh ? "通过" : "Pass",
    };
  }
  if (state === "partial") {
    return {
      cls: "border-amber-200 bg-amber-50 text-amber-700",
      text: isZh ? "部分" : "Part",
    };
  }
  return {
    cls: "border-gray-200 bg-white text-gray-400",
    text: isZh ? "缺失" : "Miss",
  };
}

function scoreColor(score: number) {
  if (score >= 85) return "text-emerald-600";
  if (score >= 70) return "text-gray-900";
  if (score >= 55) return "text-amber-600";
  return "text-rose-600";
}

export default function ReadinessIndexView({
  data,
  lang,
  history,
}: {
  data: ReadinessIndexData;
  lang: "zh" | "en";
  /** 往期（run_readiness_100.mjs --history-json 追加）；两期以上才显示 */
  history?: ReadinessHistory;
}) {
  const isZh = lang === "zh";
  // 检查项数以这一期的数据为准（11 月 26 项 = 22 + 4，12 月起 28 项 = 24 + 4），别在文案里写死
  const { checks_total: checksTotal, core_checks: coreChecks, experimental_checks: expChecks } = data.methodology;
  // 整站读不到的站：表格里标出来，表格下面说明。上一期还能读到的单独点名；换了跑榜的机器（本地电脑 → GitHub 云服务器）时说清原因
  const unreadableList = data.summary.unreadable_domains ?? [];
  const unreadable = new Set(unreadableList);
  const prevIssue = history?.issues.filter((i) => i.issue < data.issue).at(-1);
  const newlyUnreadable = prevIssue?.unreadable_domains
    ? unreadableList.filter((d) => !prevIssue.unreadable_domains!.includes(d))
    : [];
  const movedToCloud = (data.methodology.vantage ?? "local") === "github" && (prevIssue?.vantage ?? "local") !== "github";
  // 新算法的那几期（scoring_version 2）：这两个数量的是 robots.txt 有没有挡 AI 搜索爬虫、首页对普通请求是不是 200，
  // 不再叫「封禁」「WAF 拦截」；拒绝跑榜机器的站不在这两个数里，单列在「读不到页面」。
  const newScoring = data.methodology.scoring_version === 2;
  const blockedLabel = newScoring
    ? isZh
      ? "robots.txt 挡了 AI 搜索爬虫"
      : "robots.txt keeps AI search crawlers out"
    : isZh
    ? "封禁 AI 爬虫 / WAF"
    : "AI Bots / WAF Blocked";
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [quickFilter, setQuickFilter] = useState<
    "all" | "grade_a" | "bots_blocked" | "has_llms" | "nojs_fail" | "has_webmcp"
  >("all");
  const [sortBy, setSortBy] = useState<"score" | "core_score" | "experimental_earned">("score");
  const [query, setQuery] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const catLabelMap = useMemo(() => {
    const m: Record<string, { en: string; zh: string }> = {};
    for (const c of data.categories) m[c.id] = c.label;
    return m;
  }, [data.categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.rankings
      .filter((r) => {
        if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
        if (q && !r.name.toLowerCase().includes(q) && !r.domain.toLowerCase().includes(q)) {
          return false;
        }
        if (quickFilter === "grade_a") return r.status === "ok" && r.score >= 85;
        if (quickFilter === "bots_blocked") {
          return (
            r.status === "ok" &&
            (r.signals.ai_crawlers === "failed" || r.signals.bot_detection === "failed")
          );
        }
        if (quickFilter === "has_llms") return r.status === "ok" && r.signals.llms_txt === "passed";
        if (quickFilter === "nojs_fail") return r.status === "ok" && r.signals.no_js === "failed";
        if (quickFilter === "has_webmcp") {
          return (
            r.status === "ok" &&
            (r.signals.webmcp_tools === "passed" || r.signals.mcp_server_card === "passed")
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "ok" ? -1 : 1;
        return (
          b[sortBy] - a[sortBy] ||
          b.score - a.score ||
          b.core_score - a.core_score ||
          a.domain.localeCompare(b.domain)
        );
      });
  }, [data.rankings, categoryFilter, quickFilter, query, sortBy]);

  function copyShareLink() {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="space-y-12">
      {/* 1. 4-KPI 极简执行摘要 */}
      <section className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-2">
          <div className="pr-4 border-r border-gray-200">
            <p className="text-xs font-medium text-gray-500 mb-1.5">
              {isZh ? "100 站平均总分" : "Avg AI Readiness"}
            </p>
            <p className="text-4xl font-bold tracking-tight text-gray-900">
              {data.summary.avg_score}
              <span className="text-base font-normal text-gray-400">/100</span>
            </p>
            <p className="text-xs text-gray-500 mt-1.5">
              {isZh
                ? `${coreChecks} 项核心基础均分 ${data.summary.avg_core_score}`
                : `Core ${coreChecks}-check avg ${data.summary.avg_core_score}/100`}
            </p>
          </div>

          <div className="sm:pr-4 sm:border-r border-gray-200">
            <p className="text-xs font-medium text-gray-500 mb-1.5">
              {isZh ? "A 级站点（≥85）" : "Grade A (≥85)"}
            </p>
            <p className="text-4xl font-bold tracking-tight text-emerald-600">
              {data.summary.grade_a_pct}%
            </p>
            <p className="text-xs text-gray-500 mt-1.5">
              {isZh
                ? `${data.summary.grade_a_count} / ${data.methodology.total_sites_ok} 站达标`
                : `${data.summary.grade_a_count} of ${data.methodology.total_sites_ok} sites`}
            </p>
          </div>

          <div className="pr-4 border-r border-gray-200">
            <p className="text-xs font-medium text-gray-500 mb-1.5">
              {isZh ? "上线 /llms.txt" : "Has /llms.txt"}
            </p>
            <p className="text-4xl font-bold tracking-tight text-gray-900">
              {data.summary.llms_txt_passed_pct}%
            </p>
            <p className="text-xs text-gray-500 mt-1.5">
              {isZh
                ? `WebMCP ${data.summary.webmcp_passed_pct}% · MCP Card ${data.summary.mcp_card_passed_pct}%`
                : `WebMCP ${data.summary.webmcp_passed_pct}% · MCP Card ${data.summary.mcp_card_passed_pct}%`}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-gray-500 mb-1.5">
              {blockedLabel}
            </p>
            <p className="text-4xl font-bold tracking-tight text-rose-600">
              {data.summary.ai_crawlers_blocked_pct}%
            </p>
            <p className="text-xs text-gray-500 mt-1.5">
              {newScoring
                ? isZh
                  ? `首页对普通请求不是 200：${data.summary.waf_blocked_pct}% · 无 JS 失败 ${data.summary.no_js_failed_pct}%`
                  : `Homepage not 200 for an ordinary request ${data.summary.waf_blocked_pct}% · No-JS fail ${data.summary.no_js_failed_pct}%`
                : isZh
                ? `WAF 拦截 ${data.summary.waf_blocked_pct}% · 无 JS 失败 ${data.summary.no_js_failed_pct}%`
                : `WAF block ${data.summary.waf_blocked_pct}% · No-JS fail ${data.summary.no_js_failed_pct}%`}
            </p>
          </div>
        </div>

        {/* 元信息细条 */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-5 py-3.5 text-xs text-gray-500">
          <span>
            {isZh
              ? `实测日期 ${data.date} · 有效探测 ${data.methodology.total_sites_ok}/${data.methodology.total_sites_attempted} 站 · ${checksTotal} 项真实 HTTP 检查 · 点击任意站点直达完整诊断报告`
              : `Audited ${data.date} · ${data.methodology.total_sites_ok}/${data.methodology.total_sites_attempted} sites reached · ${checksTotal} live HTTP checks · Click any site for its full report`}
          </span>
          <button
            type="button"
            onClick={copyShareLink}
            className="font-medium text-gray-700 hover:text-gray-900 underline underline-offset-4 cursor-pointer"
          >
            {copiedLink ? (isZh ? "已复制榜单链接" : "Link copied") : isZh ? "复制榜单链接" : "Copy link"}
          </button>
        </div>
      </section>

      {/* 1.5 往期：每期的检查项数、均分、A 级站数、单项比例 */}
      {history && <ReadinessHistoryTable history={history} lang={lang} />}

      {/* 2. 六大细分赛道横向对比 */}
      <section>
        <div className="mb-4">
          <h2 className="text-xl font-bold tracking-tight text-gray-900">
            {isZh ? "六大细分赛道 AI 可读性均分" : "AI Readiness by Category"}
          </h2>
          <p className="text-sm text-gray-600 mt-1">
            {isZh
              ? "点击任意赛道卡片，筛选下方 100 站总榜。"
              : "Click any category card to filter the 100-site leaderboard below."}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.categories.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(active ? "all" : cat.id)}
                className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? "border-gray-900 bg-gray-50"
                    : "border-gray-200 bg-white hover:border-gray-300"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <p className="text-sm font-semibold text-gray-900">{cat.label[lang]}</p>
                  <span className={`text-lg font-bold tabular-nums ${scoreColor(cat.avg_score)}`}>
                    {cat.avg_score}
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  {isZh
                    ? `${cat.count} 站 · 核心均分 ${cat.avg_core_score} · llms.txt ${cat.llms_txt_pct}%`
                    : `${cat.count} sites · Core ${cat.avg_core_score} · llms.txt ${cat.llms_txt_pct}%`}
                </p>
                <p className="text-xs text-gray-400 mt-1.5 truncate">
                  {isZh ? "赛道第一：" : "Leader: "}
                  <span className="font-mono text-gray-700">{cat.top_domain}</span> ({cat.top_score})
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Top 100 完整榜单 */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-gray-900">
              {isZh ? "Top 100 实测总榜" : "Full 100-Site Leaderboard"}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              {isZh
                ? `每行同时列出 100 分总分、${coreChecks} 项核心基础分（/100）与 ${expChecks} 项实验标准（/17），支持一键进入实时诊断或与你的网站 PK。`
                : `Total score (/100), Core ${coreChecks}-check score (/100), and Experimental agent protocols (/17). Open any site's full report or compare against yours.`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isZh ? "搜产品名或域名..." : "Filter name or domain..."}
              className="w-48 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
            />
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "score" | "core_score" | "experimental_earned")
              }
              aria-label={isZh ? "排序方式" : "Sort by"}
              className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 focus:border-gray-900 focus:outline-none"
            >
              <option value="score">{isZh ? "按总分排序" : "Sort: Total"}</option>
              <option value="core_score">{isZh ? "按核心基础分" : `Sort: Core ${coreChecks}`}</option>
              <option value="experimental_earned">{isZh ? "按实验标准 (/17)" : "Sort: Agent (/17)"}</option>
            </select>
          </div>
        </div>

        {/* 快捷反差筛选胶囊 */}
        <div className="flex flex-wrap items-center gap-2 mb-4 text-xs">
          {(
            [
              ["all", isZh ? `全部 (${data.rankings.length})` : `All (${data.rankings.length})`],
              ["grade_a", isZh ? `A 级 ≥85 (${data.summary.grade_a_count})` : `Grade A ≥85 (${data.summary.grade_a_count})`],
              [
                "bots_blocked",
                newScoring
                  ? isZh
                    ? "挡了 AI 搜索爬虫 / 首页不是 200"
                    : "Keeps AI search crawlers out / homepage not 200"
                  : isZh
                  ? "封禁 AI 爬虫 / WAF"
                  : "Blocks AI Bots / WAF",
              ],
              ["has_llms", isZh ? `有 /llms.txt (${data.summary.counts.llms_txt_passed_count})` : `Has /llms.txt (${data.summary.counts.llms_txt_passed_count})`],
              ["nojs_fail", isZh ? `无 JS 正文缺失 (${data.summary.counts.no_js_failed_count})` : `No-JS Broken (${data.summary.counts.no_js_failed_count})`],
              ["has_webmcp", isZh ? "支持 WebMCP / MCP Card" : "Has WebMCP / MCP Card"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setQuickFilter(id)}
              className={`rounded-full border px-3 py-1 transition-colors cursor-pointer ${
                quickFilter === id
                  ? "border-gray-900 bg-gray-900 text-white"
                  : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
              }`}
            >
              {label}
            </button>
          ))}
          {categoryFilter !== "all" && (
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700 cursor-pointer"
            >
              {catLabelMap[categoryFilter]?.[lang]} ✕
            </button>
          )}
        </div>

        {/* 表格 */}
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                <th className="py-3 pl-4 pr-2">#</th>
                <th className="py-3 px-2">{isZh ? "产品 / 域名" : "Product"}</th>
                <th className="py-3 px-2 text-right">{isZh ? "总分" : "Total"}</th>
                <th className="py-3 px-2 text-right">{isZh ? `核心${coreChecks}` : "Core"}</th>
                <th className="py-3 px-2 text-right">{isZh ? "实验/17" : "Exp/17"}</th>
                <th className="py-3 px-2 text-center">{isZh ? "AI爬虫" : "Bots"}</th>
                <th className="py-3 px-2 text-center">{isZh ? "无JS" : "No-JS"}</th>
                <th className="py-3 px-2 text-center">Schema</th>
                <th className="py-3 px-2 text-center">llms.txt</th>
                <th className="py-3 pl-2 pr-4 text-right">{isZh ? "报告" : "Audit"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((row, idx) => {
                const bots = signalBadge(row.signals.ai_crawlers, isZh);
                const nojs = signalBadge(row.signals.no_js, isZh);
                const schema = signalBadge(row.signals.json_ld, isZh);
                const llms = signalBadge(row.signals.llms_txt, isZh);
                return (
                  <tr key={row.domain} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 pl-4 pr-2 text-xs font-mono text-gray-400">
                      {row.status === "error" ? "—" : idx + 1}
                    </td>
                    <td className="py-3 px-2">
                      <div className="font-semibold text-gray-900 leading-tight">{row.name}</div>
                      <div className="text-xs text-gray-400 font-mono mt-0.5">
                        {row.domain}
                        <span className="font-sans text-gray-300 mx-1.5">·</span>
                        <span className="font-sans text-gray-400">
                          {catLabelMap[row.category]?.[lang] || row.category}
                        </span>
                        {unreadable.has(row.domain) && (
                          <span
                            className="ml-1.5 inline-block rounded border border-amber-200 bg-amber-50 px-1.5 py-px font-sans text-[10px] font-medium text-amber-800"
                            title={
                              data.methodology.scoring_version === 2
                                ? isZh
                                  ? "拒绝了跑榜机器的请求，读不到页面，所以不给分、不排名。这说明不了 AI 爬虫进不进得去"
                                  : "The site refused the scanner's request, so no score or rank is given. That says nothing about AI crawlers"
                                : isZh
                                  ? "整站拦截了跑榜的机器，读不到页面，分数只反映「被拦」"
                                  : "The site blocked the scanner entirely, so the score only reflects the block"
                            }
                          >
                            {isZh ? "读不到页面" : "Unreadable"}
                          </span>
                        )}
                      </div>
                    </td>
                    {row.status === "error" ? (
                      <td colSpan={7} className="py-3 px-2 text-xs text-gray-400 italic">
                        {unreadable.has(row.domain)
                          ? isZh
                            ? "拒绝了跑榜机器的请求：没测出来，不给分、不排名"
                            : "Refused the scanner's request: not tested, so no score or rank"
                          : isZh
                            ? "本次探测超时或连不上：没测出来"
                            : "Timed out or could not connect: not tested"}
                      </td>
                    ) : (
                      <>
                        <td className={`py-3 px-2 text-right font-bold tabular-nums ${scoreColor(row.score)}`}>
                          {row.score}
                        </td>
                        <td className="py-3 px-2 text-right text-xs text-gray-700 tabular-nums">
                          {row.core_score}
                        </td>
                        <td className="py-3 px-2 text-right text-xs text-gray-500 tabular-nums">
                          {row.experimental_earned}
                        </td>
                        <td className="py-3 px-2 text-center">
                          <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${bots.cls}`}>
                            {bots.text}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-center">
                          <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${nojs.cls}`}>
                            {nojs.text}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-center">
                          <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${schema.cls}`}>
                            {schema.text}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-center">
                          <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${llms.cls}`}>
                            {llms.text}
                          </span>
                        </td>
                      </>
                    )}
                    <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                      <Link
                        href={`/${lang}/go-global/ai-readiness?domain=${encodeURIComponent(row.domain)}`}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        {isZh ? "实测详情 →" : "Audit →"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-sm text-gray-400">
                    {isZh ? "没有匹配的站点" : "No matching sites"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {unreadableList.length > 0 && (
          <p className="mt-3 text-xs text-gray-500 leading-relaxed">
            {data.methodology.scoring_version === 2
              ? isZh
                ? `「读不到页面」：这 ${unreadableList.length} 个站拒绝了跑榜机器的请求（返回验证页或 403），拿不到页面内容，所以不给分、不排名。这只说明跑榜的机器进不去，说明不了 AI 爬虫进不进得去：${unreadableList.join("、")}。`
                : `"Unreadable": these ${unreadableList.length} sites refused the request of the machine that ran the index (a challenge page or 403), so their pages could not be read and they get no score or rank. That only shows our machine could not get in; it says nothing about AI crawlers: ${unreadableList.join(", ")}.`
              : isZh
              ? `「读不到页面」：这 ${unreadableList.length} 个站整站拦截了跑榜的机器（返回验证页或 403），拿不到页面内容，分数只说明「被拦」，不说明页面本身做得怎么样：${unreadableList.join("、")}。`
              : `"Unreadable": these ${unreadableList.length} sites blocked the machine that ran the index entirely (a challenge page or 403), so their pages could not be read. Their scores only reflect the block, not the pages themselves: ${unreadableList.join(", ")}.`}
            {newlyUnreadable.length > 0 &&
              (isZh
                ? `其中 ${newlyUnreadable.join("、")} 上一期还能读到。`
                : ` ${newlyUnreadable.join(", ")} could still be read last issue.`)}
            {newlyUnreadable.length > 0 &&
              movedToCloud &&
              (newScoring
                ? isZh
                  ? "这一期起改在 GitHub 的云服务器上跑（之前在本地电脑上），它们可能只拒绝云服务器的 IP。"
                  : " From this issue the index runs on GitHub's cloud servers (before: a local computer), so they may refuse cloud IPs only."
                : isZh
                ? "这一期起改在 GitHub 的云服务器上跑（之前在本地电脑上），它们可能只拦云服务器 IP；ChatGPT、Perplexity 这些 AI 助手抓网页也是从云服务器发出的，同样可能被拦。"
                : " From this issue the index runs on GitHub's cloud servers (before: a local computer), so they may block cloud IPs only. AI assistants such as ChatGPT and Perplexity also fetch pages from cloud servers and may be blocked the same way.")}
          </p>
        )}
      </section>

      {/* 4. 100 站最常见失分项 Top 10 */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-1">
          {isZh ? "Top 100 网站最容易丢分的 10 项指标" : "Top 10 Most Failed Checks Across the 100 Sites"}
        </h2>
        <p className="text-xs text-gray-500 mb-5">
          {isZh
            ? `基于本次实际可达站点的 ${checksTotal} 项 HTTP 探测统计。`
            : "Failure rate across all reachable domains in this issue."}
        </p>
        <div className="space-y-3">
          {data.top_failed_checks.map((chk) => (
            <div key={chk.key} className="flex items-center gap-3 text-xs">
              <span className="w-10 font-mono text-gray-400 shrink-0">L{chk.level}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-medium text-gray-800 truncate">{chk.title[lang]}</span>
                  <span className="font-mono text-gray-600 shrink-0">
                    {chk.fail_pct}% ({chk.fail_count})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gray-900"
                    style={{ width: `${Math.min(100, chk.fail_pct)}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. 方法论 + 双月榜互链 + 测自家站 CTA */}
      <section className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 mb-1.5">
            {isZh ? "测测你的网站排第几" : "Benchmark your own domain"}
          </p>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            {isZh
              ? "3 秒测你的网站 AI 可读性，并和榜单里任意竞品同屏 PK"
              : "Audit your site in 3 seconds & compare head-to-head with anyone on this list"}
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            {isZh
              ? "输入域名立即生成永久分享报告链接和 Cursor / Claude Code 修复指令，还可顺手查看第 1 期《AI 收款与 MoR 四大引擎推荐月榜》。"
              : "Get a permanent ?domain= report link, live competitor PK, and copy-paste Cursor / Claude Code fix prompt — or explore Issue #1: AI SaaS Payments & MoR Answer Index."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            href={`/${lang}/go-global/ai-readiness`}
            className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 transition-colors"
          >
            {isZh ? "免费测我的网站 →" : "Audit my site →"}
          </Link>
          <Link
            href={`/${lang}/geo/payments-mor`}
            className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors"
          >
            {isZh ? "看第 1 期收款月榜" : "See Issue #1 (Payments)"}
          </Link>
        </div>
      </section>
    </div>
  );
}
