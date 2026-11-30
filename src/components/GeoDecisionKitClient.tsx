"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
type Lang = "zh" | "en";

interface SignalDef {
  id: string;
  zh: string;
  en: string;
  hintZh: string;
  hintEn: string;
}

const SIGNALS: SignalDef[] = [
  {
    id: "competitor",
    zh: "包含具体竞品品牌名",
    en: "Contains a specific competitor brand name",
    hintZh: "例：Stripe vs Dodo Payments、Cursor alternative。只要含竞品名，声誉权重就远大于单页文案。",
    hintEn: "e.g., 'Stripe vs Dodo Payments', 'Cursor alternative'. Strongest signal that reputation drives the result.",
  },
  {
    id: "modifier",
    zh: "包含评估修饰词（best / top / alternative / vs / review）",
    en: "Includes evaluation modifiers (best / top / alternative / vs / review)",
    hintZh: "搜索者已进入货比三家阶段，天然更信第三方测评而不是厂商自夸。",
    hintEn: "Signals evaluation mode where buyers trust independent validation over vendor copy.",
  },
  {
    id: "serp_third_party",
    zh: "当前搜索首页/AI 回答主要由第三方站霸屏",
    en: "SERP / AI citations dominated by third-party sites",
    hintZh: "首页大多是 Reddit、G2、媒体评测或独立对比站，而非品牌官网。",
    hintEn: "Page one is mostly Reddit, G2, editorial roundups, or aggregators rather than vendor pages.",
  },
  {
    id: "category_level",
    zh: "属于无品牌的品类级大词",
    en: "Category-level query (no brand implied)",
    hintZh: "例：best AI coding agent、出海 SaaS 收款平台推荐。",
    hintEn: "e.g., 'best AI coding agent', 'cross-border MoR payment platform'.",
  },
  {
    id: "honest_tradeoffs",
    zh: "想排上去必须诚实承认竞品优点与自家短板",
    en: "Ranking page must honestly acknowledge competitor strengths & own tradeoffs",
    hintZh: "如果你们市场部绝不敢批这种“大实话对比页”，说明靠官网硬顶几乎不可能。",
    hintEn: "If your marketing team would never approve the honest version of the page, brand proof is required.",
  },
];

const PRESETS = [
  {
    labelZh: "出海 SaaS 收款手续费计算器",
    labelEn: "Cross-border SaaS payment fee calculator",
    signals: { competitor: false, modifier: false, serps: false, category: false, honest: false },
    map: [false, false, false, false, false],
  },
  {
    labelZh: "Dodo Payments vs Lemon Squeezy",
    labelEn: "Dodo Payments vs Lemon Squeezy",
    map: [true, true, true, false, true],
  },
  {
    labelZh: "best AI agent skills directory",
    labelEn: "best AI agent skills directory",
    map: [false, true, true, true, true],
  },
  {
    labelZh: "how to check website WebMCP readiness",
    labelEn: "how to check website WebMCP readiness",
    map: [false, false, false, true, false],
  },
];

interface EvidenceRow {
  id: string;
  zh: string;
  en: string;
  count: number;
  independence: 1 | 3 | 5;
  recency: 1 | 0.8 | 0.5 | 0.25;
}

const INITIAL_EVIDENCE: EvidenceRow[] = [
  { id: "reviews", zh: "第三方评测站（G2 / Capterra / Trustpilot）", en: "Third-Party Reviews (G2 / Capterra)", count: 3, independence: 3, recency: 0.8 },
  { id: "community", zh: "社区与论坛讨论（Reddit / HN / GitHub）", en: "Community & Forums (Reddit / HN / GitHub)", count: 5, independence: 5, recency: 1 },
  { id: "press", zh: "独立媒体 / Newsletter / 专栏提及", en: "Press, Newsletters & Editorial Mentions", count: 2, independence: 5, recency: 0.8 },
  { id: "comparison", zh: "第三方写的对比页 / Top List 榜单", en: "Third-Party Comparison & Best-Of Lists", count: 2, independence: 3, recency: 0.8 },
  { id: "cases", zh: "别人主动写的客户案例 / 使用复盘", en: "Unprompted Case Studies Written by Others", count: 1, independence: 3, recency: 1 },
  { id: "ugc", zh: "真实用户社媒推荐（X / YouTube / LinkedIn）", en: "Organic User Advocacy (X / YouTube / LinkedIn)", count: 4, independence: 3, recency: 1 },
  { id: "research", zh: "行业报告 / 学术引用（Zenodo / OpenAlex / Wikidata）", en: "Industry Reports & Scholarly Citations (DOI / Wikidata)", count: 2, independence: 5, recency: 1 },
];

const AI_PROOF_ITEMS: { id: string; pillarZh: string; pillarEn: string; zh: string; en: string }[] = [
  { id: "p1", pillarZh: "独家数据", pillarEn: "Proprietary Data", zh: "拥有竞品/公开语料里没有的一手实测数据或开放数据集（含 CSV / DOI）", en: "Original benchmarks or downloadable datasets (CSV / Zenodo DOI) absent from public corpora" },
  { id: "p2", pillarZh: "独家数据", pillarEn: "Proprietary Data", zh: "拥有自有品牌的分级/评级体系（如 A–F 安全评级、L1–L6 协议栈）", en: "Branded scoring rubric or grading system (e.g., A–F grade, L1–L6 protocol stack)" },
  { id: "p3", pillarZh: "独家数据", pillarEn: "Proprietary Data", zh: "记录真实失败复盘与跨月/跨年历史趋势对比", en: "Documented failed case studies and longitudinal trend comparisons" },
  { id: "a1", pillarZh: "权威背书", pillarEn: "Authority", zh: "作者/品牌有清晰实体档案（About / Wikidata / ORCID / 同名档案一致）", en: "Named author/brand entity with consistent cross-web profiles (About / Wikidata / ORCID)" },
  { id: "a2", pillarZh: "权威背书", pillarEn: "Authority", zh: "亮出有数据支撑的反共识观点（而非“放之四海而皆准”的 AI 腔废话）", en: "Defensible non-consensus takes backed by numbers rather than generic AI filler" },
  { id: "a3", pillarZh: "权威背书", pillarEn: "Authority", zh: "明确写清“不适合谁（This isn't for you if...）”提升可信度", en: "Explicitly states 'who this is NOT for' to build model & buyer credibility" },
  { id: "w1", pillarZh: "实测证据", pillarEn: "Proof of Work", zh: "包含真实仪表盘/终端/报错截图（零廉价图库配图）", en: "Real dashboard/terminal screenshots with zero stock photography" },
  { id: "w2", pillarZh: "实测证据", pillarEn: "Proof of Work", zh: "透明公开采集方法论、工具清单与精确核实时间戳", en: "Transparent methodology, exact tooling list, and verification timestamps" },
  { id: "w3", pillarZh: "实测证据", pillarEn: "Proof of Work", zh: "保留动态更新日志（只因实质变更更新，绝不空改日期）", en: "Substantive update changelog (never faking dates without material edits)" },
  { id: "t1", pillarZh: "技术友好", pillarEn: "Technical", zh: "核心内容 SSR 直出且提供结构化表格 + 首段 50 词直答（BLUF）", en: "SSR HTML with structured tables and direct 50-word BLUF answer above the fold" },
  { id: "t2", pillarZh: "技术友好", pillarEn: "Technical", zh: "提供显式 `.md` 孪生或 `/llms.txt` 精选入口，消除爬虫解析噪声", en: "Explicit `.md` twins or curated `/llms.txt` reducing AI token noise" },
  { id: "t3", pillarZh: "技术友好", pillarEn: "Technical", zh: "承接「第二问/追问（Follow-up）」与点击后 90 秒无缝着陆桥接", en: "Answers likely follow-up questions with a friction-free 90-second post-click landing path" },
  { id: "u1", pillarZh: "交互效用", pillarEn: "Utility", zh: "页面本身就是可交互计算器、诊断工具或决策树（AI 摘要替代不了）", en: "Page ships an interactive calculator, clinic, or decision tree an LLM summary cannot replace" },
  { id: "u2", pillarZh: "交互效用", pillarEn: "Utility", zh: "同时支持 WebMCP / Remote MCP / CLI 让 Agent 直接调用并返回 `canonical_url`", en: "Exposes WebMCP / Remote MCP / CLI returning structured JSON with `canonical_url`" },
  { id: "u3", pillarZh: "交互效用", pillarEn: "Utility", zh: "具备直接 1:1 留资或 14 天复测闭环，而非看完就走的死胡同", en: "Offers a direct 1:1 relationship or 14-day re-check loop instead of a dead-end page" },
];

export default function GeoDecisionKitClient({ lang }: { lang: Lang }) {
  const isZh = lang === "zh";
  const [tab, setTab] = useState<"classifier" | "evidence">("classifier");

  // Tab 1 state: 5-Signal Product vs Brand Classifier
  const [queryText, setQueryText] = useState(
    isZh ? "Dodo Payments vs Lemon Squeezy" : "Dodo Payments vs Lemon Squeezy"
  );
  const [checkedSignals, setCheckedSignals] = useState<Record<string, boolean>>({
    competitor: true,
    modifier: true,
    serp_third_party: true,
    category_level: false,
    honest_tradeoffs: true,
  });

  // Tab 2 state: Brand Evidence Score + AI-Proof Moat
  const [evidence, setEvidence] = useState<EvidenceRow[]>(INITIAL_EVIDENCE);
  const [moatChecks, setMoatChecks] = useState<Record<string, boolean>>({
    p1: true,
    p2: true,
    a1: true,
    w2: true,
    t1: true,
    u1: true,
  });

  const signalScore = useMemo(
    () => SIGNALS.reduce((acc, s) => acc + (checkedSignals[s.id] ? 1 : 0), 0),
    [checkedSignals]
  );

  const classification = useMemo(() => {
    if (signalScore <= 1) {
      return {
        tier: isZh ? "Product Query（产品/功能词 · 0–1 分）" : "Product Query (Score 0–1)",
        owner: isZh ? "SEO / 产品工具团队可独立打赢" : "SEO / Product team can win directly",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
        actionZh:
          "立刻做成 Product-Led Action Page（可交互工具、实时数据表、透明文档或 MCP 端点），配齐 L1–L5 协议栈与首段 50 词直答，直接吃 Google 精准转化 + AI 直接调用。",
        actionEn:
          "Build a Product-Led Action Page (interactive tool, live data table, or MCP endpoint) backed by our L1–L5 stack and 50-word BLUF lead to capture high-intent conversions.",
      };
    }
    if (signalScore <= 3) {
      return {
        tier: isZh ? "Mixed Query（混合词 · 2–3 分）" : "Mixed Query (Score 2–3)",
        owner: isZh ? "产品/SEO + 品牌/PR 联合推进" : "Shared ownership: Product/SEO + Brand/PR",
        badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
        actionZh:
          "站内做「诚实对比页 + 可验证实测数据（含 Zenodo DOI）」，站外同步补 3–5 处高独立性共现（GitHub / Reddit 干货帖 / 第三方评测），单靠站内或单靠 PR 都不够。",
        actionEn:
          "Ship an honest, data-backed comparison page on-site (with verifiable dataset/DOI) AND build 3–5 independent off-site citations (GitHub / non-spam Reddit / reviews).",
      };
    }
    return {
      tier: isZh ? "Brand / Reputation Query（品牌声誉词 · 4–5 分）" : "Brand / Reputation Query (Score 4–5)",
      owner: isZh ? "品牌 / PR / 站外证据主攻（绝不只交 SEO 写文章）" : "Brand / PR / Off-Site Proof leads (never SEO copy alone)",
      badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
      actionZh:
        "停止只靠官网自写「Best X / X Alternative」硬顶！这类词由外部独立证据决定 AI 推荐谁：优先拉高「Brand Evidence Score」（第三方评测、真实用户社区讨论、权威媒体引用），并严格守住 Reddit ≤30 分反垃圾红线。",
      actionEn:
        "Stop trying to brute-force 'Best X / X Alternative' with self-serving blog posts. LLMs weigh independent off-site consensus here: raise your Brand Evidence Score via unbiased reviews, authentic community threads (Reddit spam score ≤30), and third-party press.",
    };
  }, [signalScore, isZh]);

  const evidenceStats = useMemo(() => {
    const scored = evidence.map((r) => ({
      ...r,
      weighted: Math.round(r.count * r.independence * r.recency * 10) / 10,
    }));
    const total = Math.round(scored.reduce((s, r) => s + r.weighted, 0) * 10) / 10;
    const weakest = [...scored].sort((a, b) => a.weighted - b.weighted)[0];
    let tierZh = "Weak（薄弱 · 0–50）";
    let tierEn = "Weak (0–50)";
    let descZh = "大模型几乎没有独立证据可依，默认只会推荐品类里声量最大的老玩家。";
    let descEn = "Models have almost no independent proof and default to the loudest incumbent.";
    let cls = "bg-rose-100 text-rose-800 border-rose-200";
    if (total > 350) {
      tierZh = "Dominant（主导 · 351+）";
      tierEn = "Dominant (351+)";
      descZh = "多类高独立性、高时效证据密集共现，你是大模型第一顺位默认答案。";
      descEn = "Dense, recent, independent proof across categories — you are the model's default answer.";
      cls = "bg-emerald-100 text-emerald-800 border-emerald-200";
    } else if (total > 150) {
      tierZh = "Strong（稳健 · 151–350）";
      tierEn = "Strong (151–350)";
      descZh = "跨多个证据桶具备真实第三方独立背书，已进入 AI 推荐候选名单（Shortlist）。";
      descEn = "Multi-category independent proof puts you reliably in AI recommendation shortlists.";
      cls = "bg-blue-100 text-blue-800 border-blue-200";
    } else if (total > 50) {
      tierZh = "Developing（成长 · 51–150）";
      tierEn = "Developing (51–150)";
      descZh = "模型知道你存在，但证据仍偏薄或集中在单一渠道，还不足以稳定首推你。";
      descEn = "Models know you exist, but proof is thin or concentrated in one channel.";
      cls = "bg-amber-100 text-amber-800 border-amber-200";
    }
    return { scored, total, weakest, tierZh, tierEn, descZh, descEn, cls };
  }, [evidence]);

  const moatScore = useMemo(() => {
    const checked = AI_PROOF_ITEMS.filter((i) => moatChecks[i.id]).length;
    const scaled50 = Math.round((checked / AI_PROOF_ITEMS.length) * 50);
    let label = isZh ? "高危商品化（0–9 / 50）" : "Commodity / At High Risk (0–9 / 50)";
    if (scaled50 >= 40) label = isZh ? "一手信源护城河（40+ / 50）" : "Primary Source Moat (40+ / 50)";
    else if (scaled50 >= 25) label = isZh ? "具备防御力但易被摘要截流（25–39 / 50）" : "Defensible, Partially Summarizable (25–39 / 50)";
    else if (scaled50 >= 10) label = isZh ? "危险信息桥（10–24 / 50）" : "At Risk Information Bridge (10–24 / 50)";
    return { checked, total: AI_PROOF_ITEMS.length, scaled50, label };
  }, [moatChecks, isZh]);

  const applyPreset = (idx: number) => {
    const p = PRESETS[idx];
    setQueryText(isZh ? p.labelZh : p.labelEn);
    setCheckedSignals({
      competitor: p.map[0],
      modifier: p.map[1],
      serp_third_party: p.map[2],
      category_level: p.map[3],
      honest_tradeoffs: p.map[4],
    });
  };

  const updateEvidence = (id: string, patch: Partial<EvidenceRow>) => {
    setEvidence((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-1.5">
        <button
          type="button"
          onClick={() => setTab("classifier")}
          className={`flex-1 min-w-[220px] rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            tab === "classifier"
              ? "bg-gray-900 text-white shadow-sm"
              : "text-gray-700 hover:bg-white"
          }`}
        >
          {isZh ? "1. 5 信号词分类器（Product vs Brand）" : "1. 5-Signal Classifier (Product vs Brand)"}
        </button>
        <button
          type="button"
          onClick={() => setTab("evidence")}
          className={`flex-1 min-w-[220px] rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            tab === "evidence"
              ? "bg-gray-900 text-white shadow-sm"
              : "text-gray-700 hover:bg-white"
          }`}
        >
          {isZh ? "2. 品牌外部证据加权分 & AI-Proof 速检" : "2. Brand Evidence Score & AI-Proof Moat"}
        </button>
      </div>

      {/* TAB 1: 5-Signal Product vs Brand Classifier */}
      {tab === "classifier" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
                {isZh ? "输入你要抢的搜索词 / AI 提问" : "Target search query or AI prompt"}
              </label>
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder={isZh ? "例如：best AI coding skills / Stripe vs Dodo Payments" : "e.g., best AI coding skills / Stripe vs Dodo Payments"}
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-gray-900 focus:outline-none"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-gray-500">{isZh ? "一键示例：" : "Presets:"}</span>
                {PRESETS.map((p, idx) => (
                  <button
                    key={p.labelEn}
                    type="button"
                    onClick={() => applyPreset(idx)}
                    className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs text-gray-700 hover:bg-gray-100"
                  >
                    {isZh ? p.labelZh : p.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                {isZh ? "逐项勾选（每命中 1 条 +1 分，满分 5 分）" : "Check every signal that applies (+1 each, max 5)"}
              </p>
              {SIGNALS.map((s, idx) => {
                const active = Boolean(checkedSignals[s.id]);
                return (
                  <label
                    key={s.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                      active ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) =>
                        setCheckedSignals((prev) => ({ ...prev, [s.id]: e.target.checked }))
                      }
                      className="mt-1 h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900">
                        {idx + 1}. {isZh ? s.zh : s.en}
                      </p>
                      <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">
                        {isZh ? s.hintZh : s.hintEn}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Live Diagnosis Result */}
          <div className="rounded-2xl border border-gray-900 bg-gray-900 text-white p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs uppercase tracking-wider text-gray-300">
                {isZh ? "诊断结果" : "Classification Result"} · {queryText || (isZh ? "未命名查询" : "Untitled query")}
              </span>
              <span className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold ${classification.badgeClass}`}>
                {signalScore} / 5 · {classification.tier}
              </span>
            </div>
            <p className="text-base font-bold">{classification.owner}</p>
            <p className="text-sm text-gray-200 leading-relaxed">
              {isZh ? classification.actionZh : classification.actionEn}
            </p>
            <div className="pt-2 flex flex-wrap gap-3 text-xs">
              <Link
                href={`/${lang}/go-global/ai-readiness`}
                className="rounded-lg bg-white px-3.5 py-2 font-semibold text-gray-900 hover:bg-gray-100"
              >
                {isZh ? "顺手测一下站点 L1–L6 协议栈 →" : "Probe L1–L6 Accessibility →"}
              </Link>
              <button
                type="button"
                onClick={() => setTab("evidence")}
                className="rounded-lg border border-gray-600 px-3.5 py-2 font-semibold text-white hover:bg-gray-800"
              >
                {isZh ? "测算你的品牌外部证据分 →" : "Calculate Brand Evidence Score →"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Brand Evidence Score + AI-Proof Moat */}
      {tab === "evidence" && (
        <div className="space-y-6">
          {/* Part A: Brand Evidence Weighted Formula */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  {isZh ? "A. 品牌外部证据加权评分（Brand Evidence Score）" : "A. Brand Evidence Weighted Score"}
                </h2>
                <p className="text-xs text-gray-600 mt-1">
                  {isZh
                    ? "公式：Σ（独立提及数 × 独立性权重 1–5 × 时效权重 0.25–1.0）。大模型推荐品牌看的是独立第三方共识，而不是官网自吹。"
                    : "Formula: Σ (Independent Mentions × Independence 1–5 × Recency Weight 0.25–1.0). LLMs weigh independent third-party proof."}
                </p>
              </div>
              <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${evidenceStats.cls}`}>
                {evidenceStats.total} · {isZh ? evidenceStats.tierZh : evidenceStats.tierEn}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500">
                    <th className="py-2 pr-3 font-semibold">{isZh ? "外部证据桶" : "Evidence Category"}</th>
                    <th className="py-2 px-2 font-semibold w-20">{isZh ? "提及数" : "Count"}</th>
                    <th className="py-2 px-2 font-semibold w-36">{isZh ? "独立性 (1–5)" : "Independence"}</th>
                    <th className="py-2 px-2 font-semibold w-32">{isZh ? "时效权重" : "Recency"}</th>
                    <th className="py-2 pl-2 text-right font-semibold w-16">{isZh ? "加权分" : "Score"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {evidenceStats.scored.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-3 font-medium text-gray-900">
                        {isZh ? row.zh : row.en}
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={row.count}
                          onChange={(e) =>
                            updateEvidence(row.id, { count: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-16 rounded-lg border border-gray-300 px-2 py-1 text-xs text-gray-900"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <select
                          value={row.independence}
                          onChange={(e) =>
                            updateEvidence(row.id, { independence: Number(e.target.value) as 1 | 3 | 5 })
                          }
                          className="w-full rounded-lg border border-gray-300 px-2 py-1 text-xs text-gray-900 bg-white"
                        >
                          <option value={5}>{isZh ? "5 · 完全无关第三方" : "5 · Fully independent"}</option>
                          <option value={3}>{isZh ? "3 · 真实未付费客户" : "3 · Unpaid customer"}</option>
                          <option value={1}>{isZh ? "1 · 赞助/软文" : "1 · Sponsored / paid"}</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-2">
                        <select
                          value={row.recency}
                          onChange={(e) =>
                            updateEvidence(row.id, { recency: Number(e.target.value) as 1 | 0.8 | 0.5 | 0.25 })
                          }
                          className="w-full rounded-lg border border-gray-300 px-2 py-1 text-xs text-gray-900 bg-white"
                        >
                          <option value={1}>{isZh ? "3 个月内 (×1.0)" : "< 3m (×1.0)"}</option>
                          <option value={0.8}>{isZh ? "3–12 月 (×0.8)" : "3–12m (×0.8)"}</option>
                          <option value={0.5}>{isZh ? "1–2 年 (×0.5)" : "1–2y (×0.5)"}</option>
                          <option value={0.25}>{isZh ? "2 年+ (×0.25)" : "2y+ (×0.25)"}</option>
                        </select>
                      </td>
                      <td className="py-2.5 pl-2 text-right font-bold text-gray-900">
                        {row.weighted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 text-xs text-gray-700 space-y-1">
              <p>
                <strong>{isZh ? "诊断：" : "Diagnosis: "}</strong>
                {isZh ? evidenceStats.descZh : evidenceStats.descEn}
              </p>
              {evidenceStats.weakest && (
                <p>
                  <strong>{isZh ? "当前最薄弱的证据桶（优先补齐）：" : "Weakest bucket (fix first): "}</strong>
                  {isZh ? evidenceStats.weakest.zh : evidenceStats.weakest.en}（{evidenceStats.weakest.weighted} {isZh ? "分" : "pts"}）
                </p>
              )}
            </div>
          </div>

          {/* Part B: AI-Proof Content Moat Quick Audit */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  {isZh ? "B. AI-Proof 防替代护城河 15 项速检（折算 50 分制）" : "B. AI-Proof Content Moat 15-Point Quick Audit (50-Pt Scale)"}
                </h2>
                <p className="text-xs text-gray-600 mt-1">
                  {isZh
                    ? "如果一个页面能被大模型一段话总结完，你做的不是生意，只是给模型提供免费语料。"
                    : "If an LLM can summarize your entire page in one paragraph, you are a free data source, not a moat."}
                </p>
              </div>
              <span className="inline-flex items-center rounded-full border border-gray-900 bg-gray-900 px-3 py-1 text-xs font-bold text-white">
                {moatScore.scaled50} / 50 · {moatScore.label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AI_PROOF_ITEMS.map((item) => {
                const checked = Boolean(moatChecks[item.id]);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer text-xs transition-colors ${
                      checked ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setMoatChecks((prev) => ({ ...prev, [item.id]: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-gray-900"
                    />
                    <div>
                      <span className="inline-block rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold text-gray-700 mr-1.5">
                        {isZh ? item.pillarZh : item.pillarEn}
                      </span>
                      <span className="text-gray-800 leading-relaxed">{isZh ? item.zh : item.en}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
