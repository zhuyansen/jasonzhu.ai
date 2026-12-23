"use client";

import React, { useMemo, useState } from "react";
import Link from "@/components/Link";

export interface Top50CeoRow {
  a16z_rank: number;
  product: string;
  product_domain: string;
  company: string;
  company_domain: string;
  ceo: string;
  ceo_zh: string;
  origin: string;
  category: string;
  note: string;
  total_score: number;
  grade: string;
  scores: {
    entity_home: number;
    same_as_graph: number;
    knowledge_graph: number;
    ai_crawler_access: number;
    ai_recall_disambig: number;
  };
  collision_risk: "low" | "medium" | "high" | string;
  kg: {
    found: boolean;
    bare_rank: number | null;
    mid: string;
    description: string;
    result_score: number;
    top1_bare_collision: string;
  };
  wikidata: {
    qid: string;
    sitelinks: number;
    enwiki: string;
    zhwiki: string;
    authority_ids: string[];
    linked_to_org: boolean;
  };
  site: {
    audited_domain: string;
    home_status: number;
    home_readable: boolean;
    ceo_in_ssr_html: boolean;
    has_org_schema: boolean;
    has_person_ceo_schema: boolean;
    same_as_count: number;
    same_as_self_domain_count: number;
    llms_txt: boolean;
    robots_search_bots_allowed: number;
    oai_bot_blocked: boolean;
    perplexity_bot_blocked: boolean;
    claude_bot_blocked: boolean;
    /** 首测超时、后来重测过的站：重测日期 */
    retested?: string;
    oai_status: number;
    perplexity_status: number;
    claude_status: number;
  };
  llm: {
    ceo_to_company_ok: boolean;
    product_to_ceo_ok: boolean;
    ceo_snippet: string;
    product_snippet: string;
  };
  gaps: string[];
}

export interface Top50CeosIndexData {
  id: string;
  issue: string;
  date: string;
  /** 数据更正日期（有更正才有） */
  modified?: string;
  source_list: string;
  title: { zh: string; en: string };
  subtitle: { zh: string; en: string };
  summary: {
    total_products: number;
    unique_ceos: number;
    avg_score_50_products: number;
    avg_score_44_ceos: number;
    kg_mid_ceos: number;
    kg_mid_pct: number;
    wikidata_ceos: number;
    enwiki_ceos: number;
    person_schema_products: number;
    person_schema_pct: number;
    ceo_in_ssr_products: number;
    llms_txt_products: number;
    llms_txt_pct: number;
    ai_bots_blocked_products: number;
    ai_bots_blocked_pct: number;
    high_collision_ceos: number;
    llm_missed_ceo_products: number;
    cn_origin_avg: number;
    us_origin_avg: number;
    eu_other_avg: number;
    grade_counts_50: Record<string, number>;
  };
  rankings: Top50CeoRow[];
}

function gradeBadge(grade: string) {
  switch (grade) {
    case "A":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "B":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "C":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "D":
      return "bg-orange-50 text-orange-700 border-orange-200";
    default:
      return "bg-rose-50 text-rose-700 border-rose-200";
  }
}

function scoreTextColor(score: number) {
  if (score >= 80) return "text-emerald-600";
  if (score >= 65) return "text-sky-700";
  if (score >= 50) return "text-amber-600";
  return "text-rose-600";
}

export default function Top50CeosView({
  data,
  lang,
}: {
  data: Top50CeosIndexData;
  lang: "zh" | "en";
}) {
  const isZh = lang === "zh";
  const [originFilter, setOriginFilter] = useState<"all" | "US" | "CN" | "OTHER">("all");
  const [quickFilter, setQuickFilter] = useState<
    "all" | "grade_a" | "grade_f" | "high_collision" | "bots_blocked" | "no_kg" | "has_llms"
  >("all");
  const [sortBy, setSortBy] = useState<"score_desc" | "a16z_asc" | "score_asc">("score_desc");
  const [query, setQuery] = useState("");
  const [expandedRank, setExpandedRank] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.rankings
      .filter((r) => {
        if (originFilter === "US" && r.origin !== "US") return false;
        if (originFilter === "CN" && r.origin !== "CN") return false;
        if (originFilter === "OTHER" && (r.origin === "US" || r.origin === "CN")) return false;

        if (quickFilter === "grade_a" && r.grade !== "A") return false;
        if (quickFilter === "grade_f" && r.grade !== "F") return false;
        if (quickFilter === "high_collision" && r.collision_risk !== "high") return false;
        if (quickFilter === "bots_blocked" && !(r.site.oai_bot_blocked || r.site.perplexity_bot_blocked)) return false;
        if (quickFilter === "no_kg" && r.kg.found) return false;
        if (quickFilter === "has_llms" && !r.site.llms_txt) return false;

        if (q) {
          const hay = `${r.product} ${r.company} ${r.ceo} ${r.ceo_zh} ${r.product_domain} ${r.company_domain} ${r.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "a16z_asc") return a.a16z_rank - b.a16z_rank;
        if (sortBy === "score_asc") return a.total_score - b.total_score || a.a16z_rank - b.a16z_rank;
        return b.total_score - a.total_score || a.a16z_rank - b.a16z_rank;
      });
  }, [data.rankings, originFilter, quickFilter, sortBy, query]);

  const s = data.summary;

  return (
    <div className="space-y-10">
      {/* 1. 4 Executive KPI Cards */}
      <section className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 py-2">
          <div className="pr-4 border-r border-gray-200">
            <p className="text-xs font-medium text-gray-500 mb-1">
              {isZh ? "Top 50 实体均分" : "Avg Entity Score"}
            </p>
            <p className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 tabular-nums">
              {s.avg_score_50_products}
              <span className="text-base font-normal text-gray-400">/100</span>
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? `44 位独立 CEO 均分 ${s.avg_score_44_ceos}` : `44 unique CEOs avg ${s.avg_score_44_ceos}`}
            </p>
          </div>

          <div className="sm:pr-4 sm:border-r border-gray-200">
            <p className="text-xs font-medium text-gray-500 mb-1">
              {isZh ? "有 CEO Person JSON-LD" : "CEO Person JSON-LD"}
            </p>
            <p className="text-3xl sm:text-4xl font-bold tracking-tight text-rose-600 tabular-nums">
              {s.person_schema_pct}%
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? `仅 ${s.person_schema_products}/50 官网声明了 CEO 实体` : `Only ${s.person_schema_products} of 50 sites declare CEO`}
            </p>
          </div>

          <div className="pr-4 border-r border-gray-200">
            <p className="text-xs font-medium text-gray-500 mb-1">
              {isZh ? "Google KG 收录率" : "Google KG MID Rate"}
            </p>
            <p className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 tabular-nums">
              {s.kg_mid_pct}%
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? `${s.kg_mid_ceos}/44 CEO 有 MID · 英文维基 ${s.enwiki_ceos} 人` : `${s.kg_mid_ceos}/44 CEOs · EN Wiki ${s.enwiki_ceos}`}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-gray-500 mb-1">
              {isZh ? "拒绝 AI 爬虫测试请求" : "Refused AI-Bot Test Requests"}
            </p>
            <p className="text-3xl sm:text-4xl font-bold tracking-tight text-amber-600 tabular-nums">
              {s.ai_bots_blocked_pct}%
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? `${s.ai_bots_blocked_products}/50 个站拒绝 · /llms.txt ${s.llms_txt_pct}%` : `${s.ai_bots_blocked_products}/50 refused · /llms.txt ${s.llms_txt_pct}%`}
            </p>
          </div>
        </div>

        {/* Regional & Key Findings Contrast Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500 mb-1">
              {isZh ? "美国 AI 公司 CEO 均分" : "US AI CEOs Avg"}
            </p>
            <p className="text-2xl font-bold text-gray-900 tabular-nums">{s.us_origin_avg} / 100</p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "强在英文维基与 Google KG 早期占位，但官网同样普遍缺 Person Schema。" : "Strong Wikipedia/KG history, yet most still omit CEO Person JSON-LD."}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500 mb-1">
              {isZh ? "欧洲 / 澳 / 以 / 韩 CEO 均分" : "EU / AU / IL / KR CEOs Avg"}
            </p>
            <p className="text-2xl font-bold text-gray-900 tabular-nums">{s.eu_other_avg} / 100</p>
            <p className="text-xs text-gray-500 mt-1">
              {isZh ? "ElevenLabs（84分）成全场唯一零缺口标杆；Adot / Magnific 同名与转轨断层明显。" : "ElevenLabs (84) is the cleanest benchmark; Magnific & Adot lag on KG."}
            </p>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <p className="text-xs text-rose-700 font-semibold mb-1">
              {isZh ? "华人 / 中国背景出海 AI CEO 均分" : "China-Originated Global AI CEOs Avg"}
            </p>
            <p className="text-2xl font-bold text-rose-700 tabular-nums">
              {s.cn_origin_avg} / 100
              <span className="text-xs font-normal ml-2">
                ({(s.cn_origin_avg - s.us_origin_avg).toFixed(1)} vs US)
              </span>
            </p>
            <p className="text-xs text-rose-800/80 mt-1">
              {isZh
                ? "拼音同名碰撞惨重（如 Genspark 景鲲撞车蚂蚁井贤栋、Manus 肖弘无 MID），英文维基/Wikidata 严重空白。"
                : "Severe romanization collisions (e.g. Genspark's Eric Jing vs Ant Group's Eric Jing) and empty EN Wikidata/KG."}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Filter, Search & Sort Controls */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isZh ? "搜索产品、CEO 姓名、公司或域名…" : "Search product, CEO name, company, or domain…"}
              className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value as typeof originFilter)}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-gray-700"
            >
              <option value="all">{isZh ? "全部地区 (50)" : "All Regions (50)"}</option>
              <option value="US">{isZh ? "美国 (US)" : "United States"}</option>
              <option value="CN">{isZh ? "中国 / 华人出海 (CN)" : "China-Originated"}</option>
              <option value="OTHER">{isZh ? "欧洲 / 其他" : "EU / AU / IL / KR"}</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-gray-700"
            >
              <option value="score_desc">{isZh ? "按实体得分高→低" : "Sort: Entity Score ↓"}</option>
              <option value="a16z_asc">{isZh ? "按 a16z 流量榜 #1→#50" : "Sort: a16z Traffic Rank ↑"}</option>
              <option value="score_asc">{isZh ? "按实体得分低→高（看缺口）" : "Sort: Lowest Score First"}</option>
            </select>
          </div>
        </div>

        {/* Quick filter pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(
            [
              ["all", isZh ? `全部 (${data.rankings.length})` : `All (${data.rankings.length})`],
              ["grade_a", isZh ? `A 级标杆 (${s.grade_counts_50.A || 0})` : `Grade A (${s.grade_counts_50.A || 0})`],
              ["grade_f", isZh ? `F 级实体盲区 (${s.grade_counts_50.F || 0})` : `Grade F Ghosts (${s.grade_counts_50.F || 0})`],
              ["high_collision", isZh ? "高同名冲突风险" : "High Collision Risk"],
              ["bots_blocked", isZh ? `拒绝爬虫测试 (${s.ai_bots_blocked_products})` : `Refused Bot Test (${s.ai_bots_blocked_products})`],
              ["no_kg", isZh ? "缺 Google KG MID" : "No Google KG MID"],
              ["has_llms", isZh ? `已有 /llms.txt (${s.llms_txt_products})` : `Has /llms.txt (${s.llms_txt_products})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setQuickFilter(key)}
              className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer ${
                quickFilter === key
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 3. Main Leaderboard Table */}
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-[11px] uppercase tracking-wider text-gray-500">
              <tr>
                <th className="py-3 px-3 w-14">a16z</th>
                <th className="py-3 px-3">{isZh ? "AI 产品 & 公司" : "Product & Company"}</th>
                <th className="py-3 px-3">{isZh ? "2026 CEO" : "2026 CEO"}</th>
                <th className="py-3 px-3 text-right">{isZh ? "实体得分" : "Entity Score"}</th>
                <th className="py-3 px-3 hidden md:table-cell">KG / Wikidata</th>
                <th className="py-3 px-3 hidden lg:table-cell">{isZh ? "AI 爬虫 & Schema" : "Bots & Schema"}</th>
                <th className="py-3 px-3 text-right w-20">{isZh ? "详情" : "Inspect"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((r) => {
                const isOpen = expandedRank === r.a16z_rank;
                const botsBlocked = r.site.oai_bot_blocked || r.site.perplexity_bot_blocked;
                return (
                  <React.Fragment key={r.a16z_rank}>
                    <tr
                      onClick={() => setExpandedRank(isOpen ? null : r.a16z_rank)}
                      className="hover:bg-gray-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-3 font-mono text-xs text-gray-400">#{r.a16z_rank}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                          <span>{r.product}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                            {r.origin}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-500 font-mono">{r.product_domain}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-gray-900">
                          {r.ceo}
                          {isZh && r.ceo_zh && r.origin === "CN" ? (
                            <span className="text-xs text-gray-500 ml-1">({r.ceo_zh})</span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-gray-500">{r.company}</div>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span className={`font-mono font-bold text-base ${scoreTextColor(r.total_score)}`}>
                          {r.total_score}
                        </span>
                        <span
                          className={`ml-1.5 inline-flex items-center justify-center w-6 h-6 rounded-md border text-[11px] font-bold ${gradeBadge(
                            r.grade
                          )}`}
                        >
                          {r.grade}
                        </span>
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-xs">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] border ${
                              r.kg.found
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-gray-50 text-gray-400 border-gray-200"
                            }`}
                          >
                            {r.kg.found ? "KG ✓" : "KG ✗"}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] border ${
                              r.wikidata.qid
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-gray-50 text-gray-400 border-gray-200"
                            }`}
                          >
                            {r.wikidata.qid || "WD ✗"}
                          </span>
                          {r.collision_risk === "high" && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                              {isZh ? "高撞名" : "Collision"}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 hidden lg:table-cell text-xs">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] border ${
                              botsBlocked
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {botsBlocked ? (isZh ? "拒绝测试" : "Refused") : "Bots 200"}
                          </span>
                          {r.site.llms_txt && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-50 text-sky-700 border border-sky-200 font-mono">
                              llms.txt
                            </span>
                          )}
                          {r.site.has_person_ceo_schema && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                              Person LD
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span className="text-xs font-medium text-emerald-700">
                          {isOpen ? (isZh ? "收起 ▲" : "Hide ▲") : isZh ? "拆解 ▼" : "Detail ▼"}
                        </span>
                      </td>
                    </tr>

                    {isOpen && (
                      <tr className="bg-gray-50/70">
                        <td colSpan={7} className="p-4 sm:p-5">
                          <div className="space-y-4">
                            {/* 5-Dimension Score Bars */}
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                              {[
                                [isZh ? "1. 实体主页/Schema" : "1. Entity Home", r.scores.entity_home],
                                [isZh ? "2. sameAs 图谱" : "2. sameAs Graph", r.scores.same_as_graph],
                                [isZh ? "3. 知识图谱/维基" : "3. KG & Wiki", r.scores.knowledge_graph],
                                [isZh ? "4. AI 爬虫放行" : "4. AI Crawlers", r.scores.ai_crawler_access],
                                [isZh ? "5. DeepSeek 召回" : "5. AI Recall", r.scores.ai_recall_disambig],
                              ].map(([lbl, val]) => (
                                <div key={String(lbl)} className="rounded-lg bg-white border border-gray-200 p-2.5">
                                  <div className="text-[11px] text-gray-500">{lbl}</div>
                                  <div className="font-mono font-bold text-gray-900 mt-0.5">{val}/20</div>
                                </div>
                              ))}
                            </div>

                            {/* Real Evidence Details */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              <div className="rounded-lg bg-white border border-gray-200 p-3 space-y-1.5">
                                <p className="font-semibold text-gray-900">
                                  {isZh ? "知识图谱与站内信号实测" : "Knowledge Graph & Site Signals"}
                                </p>
                                <p className="text-gray-600">
                                  <strong>Google KG:</strong>{" "}
                                  {r.kg.found
                                    ? `${r.kg.mid} (${r.kg.description || "—"}, score ${r.kg.result_score})`
                                    : isZh ? "未收录" : "Not found"}
                                </p>
                                {r.kg.top1_bare_collision && (
                                  <p className="text-rose-700">
                                    <strong>{isZh ? "裸搜首位撞名：" : "Bare-Name Collision #1:"}</strong> {r.kg.top1_bare_collision}
                                  </p>
                                )}
                                <p className="text-gray-600">
                                  <strong>Wikidata / Wiki:</strong>{" "}
                                  {r.wikidata.qid ? `${r.wikidata.qid} (${r.wikidata.sitelinks} sitelinks)` : "—"}
                                  {r.wikidata.enwiki ? (
                                    <>
                                      {" · "}
                                      <a href={r.wikidata.enwiki} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline">
                                        EN Wiki ↗
                                      </a>
                                    </>
                                  ) : null}
                                </p>
                                <p className="text-gray-600 font-mono text-[11px]">
                                  <strong>Bots ({r.site.audited_domain}):</strong> OAI={r.site.oai_status || "err"} · PPLX={r.site.perplexity_status || "err"} · Claude={r.site.claude_status || "err"} · llms.txt={r.site.llms_txt ? "Yes" : "No"}{r.site.retested ? (isZh ? ` · ${r.site.retested} 重测` : ` · re-tested ${r.site.retested}`) : ""}
                                </p>
                                {r.note && <p className="text-gray-500 italic">{r.note}</p>}
                              </div>

                              <div className="rounded-lg bg-white border border-gray-200 p-3 space-y-1.5">
                                <p className="font-semibold text-gray-900">
                                  {isZh ? "DeepSeek 无联网盲测实录" : "DeepSeek Blind Parametric Probe"}
                                </p>
                                <p className="text-gray-600">
                                  <span className={r.llm.ceo_to_company_ok ? "text-emerald-700 font-semibold" : "text-rose-600 font-semibold"}>
                                    [{r.llm.ceo_to_company_ok ? "✓" : "✗"} CEO→Brand]
                                  </span>{" "}
                                  {r.llm.ceo_snippet || "—"}
                                </p>
                                <p className="text-gray-600">
                                  <span className={r.llm.product_to_ceo_ok ? "text-emerald-700 font-semibold" : "text-rose-600 font-semibold"}>
                                    [{r.llm.product_to_ceo_ok ? "✓" : "✗"} Brand→CEO]
                                  </span>{" "}
                                  {r.llm.product_snippet || "—"}
                                </p>
                                <div className="pt-2 flex flex-wrap items-center gap-2">
                                  <Link
                                    href={`/${lang}/geo/entity-checker?name=${encodeURIComponent(r.ceo)}&company=${encodeURIComponent(r.company)}&domain=${encodeURIComponent(r.company_domain)}`}
                                    className="inline-flex items-center rounded-lg bg-gray-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-gray-800"
                                  >
                                    {isZh ? "实时重测 / $1 查 SERP & ChatGPT →" : "Live Re-Audit / $1 Pro SERP →"}
                                  </Link>
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-400">
          {isZh
            ? `当前显示 ${filtered.length} / ${data.rankings.length} 款产品（对应 ${s.unique_ceos} 位独立 CEO）。点击任意一行可展开 5 维得分、撞名详情与 DeepSeek 盲测原文。`
            : `Showing ${filtered.length} of ${data.rankings.length} products (${s.unique_ceos} unique CEOs). Click any row to inspect 5-dimension evidence, collisions, and DeepSeek recall snippets.`}
        </p>
      </section>

      {/* 4. Methodology & Open-Source Skills Box */}
      <section className="rounded-2xl border border-gray-200 bg-gray-50/70 p-6 space-y-3 text-xs sm:text-sm text-gray-600 leading-relaxed">
        <h2 className="text-sm font-bold text-gray-900">
          {isZh ? "评分方法论与开源复现（零黑盒、全实测）" : "Transparent Scoring Rubric & Open-Source Skills"}
        </h2>
        <p>
          {isZh
            ? "榜单基于 a16z 第 7 期《Top 50 Gen AI Web Products》（Similarweb 2026 年 8 月独立月访问量）核验 2026 年底最新 CEO（含并购与更名：Superhuman=Grammarly、Magnific=Freepik、Character.AI=Colin Adams、Arena=LMArena、KlingAI=盖坤等），按开源技能 geo-entity-gap-audit & robots-ai-crawler-audit 实测 5 大维度（各 20 分，总分 100）：Entity Home 零 JS HTML/Schema（20）+ sameAs 与 Wikidata 权威标识（20）+ Google KG/Wikidata/Wikipedia 佐证（20）+ AI 搜索爬虫放行与 /llms.txt（20）+ DeepSeek 无联网参数召回与撞名安全度（20）。"
            : "Built on a16z's 7th Edition Top 50 Gen AI Web Products (Similarweb, Aug 2026) with verified late-2026 CEOs (accounting for M&A and rebrands: Superhuman/Grammarly, Magnific/Freepik, Character.AI/Colin Adams, Arena/LMArena, KlingAI/Gai Kun). Scored 0–100 across 5 live-measured 20-pt dimensions from our MIT-licensed geo-entity-gap-audit & robots-ai-crawler-audit skills: Entity Home & Schema (20), sameAs & Authority Graph (20), Google KG/Wikidata/Wikipedia (20), Live AI Crawler Access & /llms.txt (20), and DeepSeek Parametric Recall & Disambiguation Safety (20)."}
        </p>
        <p>
          {isZh
            ? "爬虫测试怎么看：我们从自己的网络，用 OAI-SearchBot、PerplexityBot、Claude-SearchBot 的标识去请求每个站。「拒绝」指对方拒绝了这次测试请求；真爬虫来自官方公布的 IP，有的站可能照样放行。"
            : "How to read the crawler test: we request each site from our own network, using the user agents of OAI-SearchBot, PerplexityBot and Claude-SearchBot. “Refused” means the site turned away that test request. The real bots come from published IP addresses, so some of these sites may still let them in."}
        </p>
        <p id="correction-2026-12-23">
          <strong className="text-gray-900">{isZh ? "更正（2026-12-23）：" : "Correction (Dec 23, 2026): "}</strong>
          {isZh
            ? "之前写的是 50 个站里 22 个（44%）拦截 AI 爬虫。其中 9 个只是请求超时，被误算成拦截。重测后这 9 个都正常返回，所以改为 13 个（26%）。相应有 9 个产品的得分上调 4 到 11 分，总均分从 54.2 变为 55.3。"
            : "an earlier version said 22 of 50 sites (44%) blocked AI bots. Nine of those had only timed out and were counted as blocks by mistake. All nine answered normally when we re-tested them, so the count is now 13 (26%). Nine product scores rose by 4 to 11 points, and the average moved from 54.2 to 55.3."}
        </p>
        <div className="flex flex-wrap gap-3 pt-1 text-xs font-medium">
          <a
            href="/data/ai-visibility/top50-ai-ceos-entity.csv"
            download
            className="text-emerald-700 hover:underline font-mono"
          >
            {isZh ? "下载完整 50 行 CSV（CC BY 4.0）↓" : "Download Full 50-Row CSV (CC BY 4.0) ↓"}
          </a>
          <Link href={`/${lang}/skills/geo-entity-gap-audit`} className="text-gray-700 hover:text-gray-900 underline">
            geo-entity-gap-audit SKILL.md ↗
          </Link>
          <Link href={`/${lang}/skills/robots-ai-crawler-audit`} className="text-gray-700 hover:text-gray-900 underline">
            robots-ai-crawler-audit SKILL.md ↗
          </Link>
        </div>
      </section>
    </div>
  );
}
