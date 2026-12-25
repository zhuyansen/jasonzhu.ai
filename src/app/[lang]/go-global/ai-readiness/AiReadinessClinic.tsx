"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import { track } from "@/lib/track";
import {
  BENCHMARK_HALL_OF_FAME,
  CATEGORIES,
  scoreToGrade,
  type BenchmarkEntry,
  type CheckResult,
  type ScanReport,
} from "@/lib/ai-readiness-scanner";
import { FREE_FIX_COUNT, UNLOCK_HEADER } from "@/lib/clinic-gate";
import ClinicUnlockForm, { type GateState, type UnlockResult } from "./ClinicUnlockForm";

const SITE_ORIGIN = "https://jasonzhu.ai";
/** 解锁令牌和当时留的邮箱存在访客自己的浏览器里，下次来不用再填 */
const UNLOCK_STORAGE_KEY = "clinic_unlock_v1";

interface RecentScanRow {
  domain: string;
  score: number;
  grade: string;
  score_delta?: number | null;
  failed_count?: number;
  created_at: string;
}

interface TopFailedCheck {
  key: string;
  level: number;
  maxScore: number;
  title: { zh: string; en: string };
  failCount: number;
  failRatePct: number;
}

interface ClinicInsights {
  analyzedDomainsCount: number;
  avgScore: number;
  gradeARate: number;
  scoresSample?: number[];
  topFailedChecks: TopFailedCheck[];
}

interface CompetitorEntry {
  domain: string;
  tag: { zh: string; en: string };
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  categoryBreakdown: Record<string, number>;
  isCustom?: boolean;
  report?: ScanReport;
}

interface SandboxUpgradeItem {
  id: string;
  level: number;
  /** 核心检查的分数（满分 83），总分按它折算；实验标准的分数不计入总分 */
  pts: number;
  /** 这一项里属于实验标准的分数：只显示，不计入总分 */
  experimentalPts?: number;
  title: { zh: string; en: string };
  symptom: { zh: string; en: string };
  fixCode: string;
}

const SANDBOX_UPGRADES: SandboxUpgradeItem[] = [
  {
    id: "robots_signal",
    level: 1,
    pts: 10,
    title: {
      zh: "放行 AI 搜索爬虫 + 声明 Content-Signal",
      en: "Allow AI search crawlers + declare Content-Signal in robots.txt",
    },
    symptom: {
      zh: "robots.txt 挡了 AI 搜索的检索爬虫（OAI-SearchBot、Claude-SearchBot、PerplexityBot），且没有 Content-Signal（-10 分）。训练类爬虫挡不挡不扣分",
      en: "robots.txt kept out the AI search crawlers (OAI-SearchBot, Claude-SearchBot, PerplexityBot) and had no Content-Signal (-10 pts). Training crawlers are not counted",
    },
    fixCode: `User-agent: *\nAllow: /\nContent-Signal: search=yes, ai-input=yes\n# ai-train=yes 还是 no 由你决定，不影响得分\nSitemap: https://example.com/sitemap.xml`,
  },
  {
    id: "ssr_no_js",
    level: 2,
    pts: 12,
    title: {
      zh: "改为 SSR 服务端直出 HTML + Canonical",
      en: "Switch from blank CSR to SSR HTML + Canonical tag",
    },
    symptom: {
      zh: "不执行 JS 时页面只剩空 <div id=\"root\"></div>，AI 看到白纸（-12 分）",
      en: "Page rendered empty <div id=\"root\"> without JS (-12 pts)",
    },
    fixCode: `<head>\n  <title>Brand — Clear Value Prop</title>\n  <meta name="description" content="Direct summary..." />\n  <link rel="canonical" href="https://example.com/" />\n</head>`,
  },
  {
    id: "sitemap_404",
    level: 3,
    pts: 11,
    title: {
      zh: "补齐带 lastmod 的 Sitemap + 修复软 404",
      en: "Publish sitemap.xml with fresh lastmod + real HTTP 404",
    },
    symptom: {
      zh: "缺少 sitemap.xml，且无效路径返回 200 软 404（-11 分）",
      en: "Missing sitemap.xml and soft-404 on unknown routes (-11 pts)",
    },
    fixCode: `<url>\n  <loc>https://example.com/</loc>\n  <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n</url>`,
  },
  {
    id: "jsonld_graph",
    level: 4,
    pts: 14,
    title: {
      zh: "注入 @graph JSON-LD（Organization + sameAs + WebSite）",
      en: "Inject @graph JSON-LD (Organization + sameAs + WebSite)",
    },
    symptom: {
      zh: "首页没有任何 Schema.org 品牌身份声明（-14 分）",
      en: "Zero JSON-LD structured data on homepage (-14 pts)",
    },
    fixCode: `{\n  "@context": "https://schema.org",\n  "@graph": [\n    { "@type": "Organization", "name": "Brand", "url": "https://example.com", "sameAs": ["https://github.com/brand"] },\n    { "@type": "WebSite", "name": "Brand", "url": "https://example.com" }\n  ]\n}`,
  },
  {
    id: "commercial_trust",
    level: 5,
    pts: 8,
    title: {
      zh: "补齐 /about /contact /privacy + 公开价格说明",
      en: "Footer trust links + machine-readable email & public pricing",
    },
    symptom: {
      zh: "缺少机器可读邮箱与免登录价格，AI 比价时容易跳过（-8 分）",
      en: "Missing contactPoint email and static pricing tiers (-8 pts)",
    },
    fixCode: `<a href="mailto:founder@example.com">founder@example.com</a>\n<!-- JSON-LD Offer: price: "0", priceCurrency: "USD" -->`,
  },
  {
    id: "llms_markdown",
    level: 6,
    pts: 3,
    experimentalPts: 7,
    title: {
      zh: "提供 /llms.txt + Markdown 内容协商 + Link 头",
      en: "Serve /llms.txt + Markdown content negotiation + Link header",
    },
    symptom: {
      zh: "没有 Markdown 内容协商和 Link 头（-3 分）；/llms.txt 是实验标准（7 分，不计入总分）",
      en: "No Markdown content negotiation or Link header (-3 pts); /llms.txt is experimental (7 pts, not in the score)",
    },
    fixCode: `# Brand\n> One-line summary for AI assistants\n\n## Core Pages\n- [Home](https://example.com/): Product overview`,
  },
  {
    id: "webmcp_card",
    level: 7,
    pts: 0,
    experimentalPts: 10,
    title: {
      zh: "暴露 WebMCP 工具 + /.well-known/mcp/server-card.json",
      en: "Expose WebMCP tools + publish MCP Server Card",
    },
    symptom: {
      zh: "没有把页面功能暴露成 Agent 能调用的接口。两项都是实验标准（10 分，不计入总分）",
      en: "No WebMCP tools or MCP Server Card. Both are experimental (10 pts, not in the score)",
    },
    fixCode: `<form toolname="search_docs" tooldescription="Search documentation" toolautosubmit="true">\n  <input name="q" />\n</form>\n// + /.well-known/mcp/server-card.json`,
  },
];

function extractBreakdown(report: ScanReport): Record<string, number> {
  return Object.fromEntries(report.categories.map((c) => [c.key, c.earned]));
}

/** reachReadMax：第 1、2 关的满分 38，减去这次没测出来、没计分的项 */
function pillarPercentages(breakdown: Record<string, number>, reachReadMax = 38) {
  const reachRead = (breakdown.crawl_permission ?? 0) + (breakdown.readability ?? 0);
  const searchSchema = (breakdown.findability ?? 0) + (breakdown.structured_meaning ?? 0); // max 30
  const trustAgent =
    (breakdown.commercial_legibility ?? 0) +
    (breakdown.agent_native ?? 0) +
    (breakdown.agent_interaction ?? 0); // max 32
  return {
    reachReadPct: Math.round((reachRead / reachReadMax) * 100),
    searchSchemaPct: Math.round((searchSchema / 30) * 100),
    trustAgentPct: Math.round((trustAgent / 32) * 100),
  };
}

function statusPillClasses(status: CheckResult["status"]) {
  if (status === "passed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "partial") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "untested") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }
  return "border-gray-200 bg-gray-50 text-gray-500";
}

function scoreColorClass(score: number) {
  if (score >= 85) return "text-emerald-600";
  if (score >= 65) return "text-gray-900";
  return "text-amber-600";
}

function cleanCategoryTitle(name: string) {
  return name.replace(/^第 \d 关：|^Level \d: /, "");
}

function formatDateShort(iso: string, isZh: boolean) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(isZh ? "zh-CN" : "en-US", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export default function AiReadinessClinic({ lang }: { lang: "zh" | "en" }) {
  const isZh = lang === "zh";

  // 视图切换：report（主诊断）/ directory（已测站点库）/ sandbox（7 关沙盒）
  const [view, setView] = useState<"report" | "directory" | "sandbox">("report");

  // 主扫描状态
  const [domainInput, setDomainInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [scanStepIdx, setScanStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ScanReport | null>(null);
  // 报告出在表单下面，手机上首屏看不见，点完「免费诊断」像没反应：出结果后把报告顶部滚进视野（已在视野里就不动）
  const revealReportRef = useRef(false);
  useEffect(() => {
    if (!report || !revealReportRef.current) return;
    revealReportRef.current = false;
    const el = document.getElementById("clinic-report");
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (top >= 0 && top <= window.innerHeight * 0.6) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [report]);
  const [isCachedReport, setIsCachedReport] = useState(false);
  const [previousScore, setPreviousScore] = useState<number | null>(null);
  const [scoreDelta, setScoreDelta] = useState<number | null>(null);

  // 竞品 PK 状态（P1）
  const [pkInput, setPkInput] = useState("");
  const [pkLoading, setPkLoading] = useState(false);
  const [pkError, setPkError] = useState<string | null>(null);
  const [customCompetitors, setCustomCompetitors] = useState<CompetitorEntry[]>([]);

  // 26 项明细筛选与折叠状态
  const [statusFilter, setStatusFilter] = useState<"all" | "failed" | "passed" | "untested">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [expandedChecks, setExpandedChecks] = useState<Record<string, boolean>>({});
  const [showFullPrompt, setShowFullPrompt] = useState(false);
  const [showBadgeBox, setShowBadgeBox] = useState(false);

  // 剪贴板提示
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 公开站点库 & 隐藏域名弹窗
  const [publicSearchQuery, setPublicSearchQuery] = useState("");
  const [hideModalDomain, setHideModalDomain] = useState<string | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarkEntry[]>(BENCHMARK_HALL_OF_FAME);
  const [recentScans, setRecentScans] = useState<RecentScanRow[]>([]);
  const [totalScans, setTotalScans] = useState<number>(BENCHMARK_HALL_OF_FAME.length);
  const [insights, setInsights] = useState<ClinicInsights>({
    analyzedDomainsCount: BENCHMARK_HALL_OF_FAME.length,
    avgScore: 80,
    gradeARate: 50,
    scoresSample: BENCHMARK_HALL_OF_FAME.map((b) => b.score),
    topFailedChecks: [],
  });

  // 邮箱门禁（规则见 src/lib/clinic-gate.ts）：gate 是当前这份报告的门禁状态；
  // 解锁令牌放 ref 里，请求时带在 x-clinic-unlock 头上（不进网址，网址会被统计记下来）
  const [gate, setGate] = useState<GateState | null>(null);
  // 以前留过的邮箱（输入框预填用）；hasToken = 手上有解锁令牌。令牌过期或作废时只扔令牌、邮箱留着
  const [unlockedEmail, setUnlockedEmail] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);
  // 这次打开页面后，已经留邮箱记过基线的域名（页底那一栏据此显示「已记录」）
  const [recheckSavedDomain, setRecheckSavedDomain] = useState<string | null>(null);
  // 门禁开没开，以接口说的为准（CLINIC_GATE=off 时不显示「留邮箱解锁」的说明）
  const [gateOn, setGateOn] = useState(true);
  const unlockTokenRef = useRef<string | null>(null);
  // 访客进站时的来源域名和 utm_source，留邮箱时一起记进线索
  const attributionRef = useRef<{ ref: string | null; utmSource: string | null }>({ ref: null, utmSource: null });

  // 7 关互动沙盒
  const [sandboxChecked, setSandboxChecked] = useState<Record<string, boolean>>({
    robots_signal: false,
    ssr_no_js: false,
    sitemap_404: false,
    jsonld_graph: false,
    commercial_trust: false,
    llms_markdown: false,
    webmcp_card: false,
  });

  // 和体检同一个算法：只算核心检查（满分 83），折算成 100。示例站起步拿到 25 分核心分
  const sandboxBaseScore = 25;
  const sandboxCoreMax = 83;
  const sandboxEarned = Math.round(
    (SANDBOX_UPGRADES.reduce((sum, item) => sum + (sandboxChecked[item.id] ? item.pts : 0), sandboxBaseScore) / sandboxCoreMax) * 100
  );
  const sandboxGradeInfo = scoreToGrade(sandboxEarned);
  const sandboxClearedCount = Object.values(sandboxChecked).filter(Boolean).length;

  const scanSteps = useMemo(
    () =>
      isZh
        ? [
            "检查 robots.txt 与 AI 爬虫放行权限...",
            "关闭 JS 抓取首页正文与可读性...",
            "检查 Sitemap 地图与 404 状态码...",
            "解析 JSON-LD 品牌身份与 Schema...",
            "核验联系信息与公开价格可见性...",
            "检测 /llms.txt 与 Markdown 直出...",
            "检测 WebMCP 与 Agent 接口并生成报告...",
          ]
        : [
            "Checking robots.txt & AI bot permissions...",
            "Reading page content without JavaScript...",
            "Verifying sitemap.xml & HTTP 404 hygiene...",
            "Parsing JSON-LD brand & Schema markup...",
            "Checking contact details & public pricing...",
            "Probing /llms.txt & Markdown negotiation...",
            "Checking WebMCP tools & building report...",
          ],
    [isZh]
  );

  // 同步浏览器地址栏的 ?domain= 和 &vs= 参数（不触发页面刷新）
  const syncUrlParams = useCallback((primaryDomain: string | null, vsDomains: string[]) => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (primaryDomain) {
        url.searchParams.set("domain", primaryDomain);
      } else {
        url.searchParams.delete("domain");
      }
      const cleanVs = vsDomains.filter(Boolean).slice(0, 3);
      if (cleanVs.length > 0 && primaryDomain) {
        url.searchParams.set("vs", cleanVs.join(","));
      } else {
        url.searchParams.delete("vs");
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    } catch {
      // Ignore history/URL restrictions in sandboxed webviews
    }
  }, []);

  const refreshDashboard = useCallback((q = "") => {
    const url = q ? `/api/ai-readiness?q=${encodeURIComponent(q)}` : "/api/ai-readiness";
    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.benchmarks)) setBenchmarks(d.benchmarks);
        if (Array.isArray(d?.recentScans)) setRecentScans(d.recentScans);
        if (typeof d?.totalScans === "number") setTotalScans(d.totalScans);
        if (d?.insights) setInsights(d.insights);
        if (typeof d?.gateEnabled === "boolean") setGateOn(d.gateEnabled);
      })
      .catch(() => {});
  }, []);

  // 解锁令牌不管用了（过期，或者换了密钥）：扔掉令牌，邮箱留着给解锁卡的输入框预填
  const forgetToken = useCallback(() => {
    unlockTokenRef.current = null;
    setHasToken(false);
    try {
      const saved = JSON.parse(window.localStorage.getItem(UNLOCK_STORAGE_KEY) || "null") as { email?: unknown } | null;
      if (saved && typeof saved.email === "string") {
        window.localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify({ email: saved.email }));
      } else {
        window.localStorage.removeItem(UNLOCK_STORAGE_KEY);
      }
    } catch {
      // 读写不了 localStorage 就只在这次打开的页面里生效
    }
  }, []);

  // 拉取单个域名的报告：优先读缓存（用于 ?domain= 直达 & 竞品 PK），否则实时扫描
  const fetchDomainReport = useCallback(
    async (
      targetDomain: string,
      opts: { preferCache: boolean; source: string }
    ): Promise<{
      report: ScanReport;
      gate: GateState | null;
      cached: boolean;
      previousScore: number | null;
      scoreDelta: number | null;
    }> => {
      // 留过邮箱的访客带上解锁令牌，接口返回完整报告；没带的拿到的是按门禁裁剪过的
      const sentToken = unlockTokenRef.current;
      const unlockHeaders: Record<string, string> = sentToken ? { [UNLOCK_HEADER]: sentToken } : {};
      const gateOf = (d: { gate?: GateState }) => {
        const g = d?.gate && typeof d.gate === "object" ? d.gate : null;
        // 带了令牌、接口却说没解锁 = 令牌不管用了。比对一下 ref，免得把这期间刚换上的新令牌也扔了
        if (sentToken && g?.enabled && !g.unlocked && unlockTokenRef.current === sentToken) forgetToken();
        return g;
      };
      if (opts.preferCache) {
        try {
          const cacheRes = await fetch(
            `/api/ai-readiness?domain=${encodeURIComponent(targetDomain)}`,
            { headers: unlockHeaders }
          );
          if (cacheRes.ok) {
            const cacheData = await cacheRes.json();
            if (cacheData?.found && cacheData?.report) {
              return {
                report: cacheData.report as ScanReport,
                gate: gateOf(cacheData),
                cached: true,
                previousScore:
                  typeof cacheData.previousScore === "number" ? cacheData.previousScore : null,
                scoreDelta: typeof cacheData.scoreDelta === "number" ? cacheData.scoreDelta : null,
              };
            }
          }
        } catch {
          // fall through to live scan
        }
      }

      const res = await fetch("/api/ai-readiness", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...unlockHeaders },
        body: JSON.stringify({ domain: targetDomain, lang, source: opts.source }),
      });
      const data = await res.json();
      if (!res.ok || data?.error || !data?.report) {
        throw new Error(
          data?.error || (isZh ? "检测失败，请检查域名是否可正常访问" : "Audit failed. Please check the domain.")
        );
      }
      return {
        report: data.report as ScanReport,
        gate: gateOf(data),
        cached: false,
        previousScore: typeof data.previousScore === "number" ? data.previousScore : null,
        scoreDelta: typeof data.scoreDelta === "number" ? data.scoreDelta : null,
      };
    },
    [forgetToken, isZh, lang]
  );

  // 执行主域名诊断（preferCache=true 用于分享链接直达或点已测列表）
  const runPrimaryAudit = useCallback(
    async (targetDomain?: string, preferCache = false): Promise<ScanReport | null> => {
      const target = (targetDomain ?? domainInput).trim();
      if (!target) return null;

      setDomainInput(target);
      setView("report");
      setLoading(true);
      setError(null);
      setUnlockNotice(null);
      setScanStepIdx(0);

      const timer = setInterval(() => {
        setScanStepIdx((prev) => (prev + 1) % 7);
      }, 480);

      try {
        const result = await fetchDomainReport(target, {
          preferCache,
          source: "ai-clinic-page",
        });
        revealReportRef.current = true;
        // 输入框前面固定显示「https://」，用户粘贴整条网址时会变成两个 https://；出结果后换成规整的域名
        setDomainInput(result.report.domain);
        setReport(result.report);
        setGate(result.gate);
        setIsCachedReport(result.cached);
        setPreviousScore(result.previousScore);
        setScoreDelta(result.scoreDelta);
        setStatusFilter("all");
        setCategoryFilter("all");
        setExpandedChecks({});
        setShowFullPrompt(false);

        if (!result.cached) {
          track("ai_readiness_scan", {
            domain: result.report.domain,
            score: result.report.score,
            grade: result.report.grade,
            failed_count: result.report.failedKeys.length,
          });
          refreshDashboard(publicSearchQuery);
        }

        // 若新扫的域名恰好已在自定义 PK 列表里，去重
        setCustomCompetitors((prev) => {
          const next = prev.filter((c) => c.domain !== result.report.domain);
          syncUrlParams(
            result.report.domain,
            next.map((c) => c.domain)
          );
          return next;
        });
        return result.report;
      } catch (e) {
        setError(e instanceof Error ? e.message : isZh ? "网络请求异常" : "Network error");
        return null;
      } finally {
        clearInterval(timer);
        setLoading(false);
      }
    },
    [domainInput, fetchDomainReport, isZh, publicSearchQuery, refreshDashboard, syncUrlParams]
  );

  // 添加竞品 PK（P1）
  const addCompetitorPk = useCallback(
    async (rawTarget?: string, silentUrlSync = false) => {
      const target = (rawTarget ?? pkInput).trim();
      if (!target) return;
      if (customCompetitors.length >= 3) {
        setPkError(isZh ? "最多同时对比 3 个自定义竞品" : "Up to 3 custom competitors at a time");
        return;
      }

      setPkLoading(true);
      setPkError(null);
      try {
        const result = await fetchDomainReport(target, {
          preferCache: true,
          source: "ai-clinic-pk",
        });
        const compReport = result.report;

        if (report && compReport.domain === report.domain) {
          setPkError(isZh ? "这正是当前正在诊断的网站" : "That is already the active site");
          return;
        }

        const entry: CompetitorEntry = {
          domain: compReport.domain,
          tag: { zh: "自定义竞品", en: "Custom rival" },
          score: compReport.score,
          grade: compReport.grade,
          categoryBreakdown: extractBreakdown(compReport),
          isCustom: true,
          report: compReport,
        };

        setCustomCompetitors((prev) => {
          const deduped = prev.filter((c) => c.domain !== entry.domain);
          const next = [entry, ...deduped].slice(0, 3);
          if (!silentUrlSync && report) {
            syncUrlParams(
              report.domain,
              next.map((c) => c.domain)
            );
          }
          return next;
        });
        setPkInput("");
      } catch (e) {
        setPkError(
          e instanceof Error
            ? e.message
            : isZh
            ? "竞品检测失败，请确认域名可访问"
            : "Could not audit competitor domain"
        );
      } finally {
        setPkLoading(false);
      }
    },
    [customCompetitors.length, fetchDomainReport, isZh, pkInput, report, syncUrlParams]
  );

  function removeCompetitorPk(domainToRemove: string) {
    setCustomCompetitors((prev) => {
      const next = prev.filter((c) => c.domain !== domainToRemove);
      if (report) {
        syncUrlParams(
          report.domain,
          next.map((c) => c.domain)
        );
      }
      return next;
    });
  }

  // 初始化：拉取大盘数据 + 解析 ?domain= & ?vs= 永久分享链接
  useEffect(() => {
    refreshDashboard();

    if (typeof window === "undefined") return;
    // 以前留过邮箱：取出解锁令牌，下面读报告时带上（要赶在第一次请求之前）
    try {
      const saved = JSON.parse(window.localStorage.getItem(UNLOCK_STORAGE_KEY) || "null") as { token?: unknown; email?: unknown } | null;
      if (saved && typeof saved.email === "string") {
        setUnlockedEmail(saved.email);
        if (typeof saved.token === "string") {
          unlockTokenRef.current = saved.token;
          setHasToken(true);
        }
      }
    } catch {
      // 读不了 localStorage（隐私模式、沙盒 webview）就当没留过
    }
    const params = new URLSearchParams(window.location.search);
    try {
      const refHost = document.referrer ? new URL(document.referrer).hostname : "";
      attributionRef.current = {
        ref: refHost && refHost !== window.location.hostname ? refHost : null,
        utmSource: params.get("utm_source"),
      };
    } catch {
      // 来源解析不了就不记
    }
    const initialDomain = (params.get("domain") || "").trim();
    const initialVs = (params.get("vs") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);

    if (initialDomain) {
      setDomainInput(initialDomain);
      (async () => {
        setLoading(true);
        setError(null);
        try {
          const res = await fetchDomainReport(initialDomain, {
            preferCache: true,
            source: "ai-clinic-share-link",
          });
          setReport(res.report);
          setGate(res.gate);
          setIsCachedReport(res.cached);
          setPreviousScore(res.previousScore);
          setScoreDelta(res.scoreDelta);

          // 若 URL 带了 &vs= 竞品，自动并发回填 PK 表
          if (initialVs.length > 0) {
            const loadedCompetitors: CompetitorEntry[] = [];
            for (const vsDomain of initialVs) {
              if (vsDomain.toLowerCase() === res.report.domain.toLowerCase()) continue;
              try {
                const compRes = await fetchDomainReport(vsDomain, {
                  preferCache: true,
                  source: "ai-clinic-pk-link",
                });
                loadedCompetitors.push({
                  domain: compRes.report.domain,
                  tag: { zh: "自定义竞品", en: "Custom rival" },
                  score: compRes.report.score,
                  grade: compRes.report.grade,
                  categoryBreakdown: extractBreakdown(compRes.report),
                  isCustom: true,
                  report: compRes.report,
                });
              } catch {
                // ignore individual failed vs domain on initial URL load
              }
            }
            if (loadedCompetitors.length > 0) {
              setCustomCompetitors(loadedCompetitors);
            }
          }
        } catch (e) {
          setError(e instanceof Error ? e.message : isZh ? "加载报告失败" : "Failed to load report");
        } finally {
          setLoading(false);
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 留邮箱成功：换成完整报告，记住令牌（下次来、换个域名体检都不用再填）
  function handleUnlocked(result: UnlockResult, placement: string) {
    setReport(result.report);
    setGate(result.gate);
    setUnlockedEmail(result.email);
    setUnlockNotice(result.message);
    setRecheckSavedDomain(result.report.domain);
    if (result.token) {
      unlockTokenRef.current = result.token;
      setHasToken(true);
      try {
        window.localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify({ token: result.token, email: result.email }));
      } catch {
        // 存不了就只在这次打开的页面里有效
      }
    }
    // 统计里不带邮箱，只记是哪类邮箱、和体检的网站是不是同一个域名
    track("ai_readiness_unlock", {
      domain: result.report.domain,
      score: result.report.score,
      grade: result.report.grade,
      failed_count: result.report.failedKeys.length,
      email_type: result.emailType,
      domain_match: result.domainMatch,
      placement,
    });
  }

  function scrollToUnlock() {
    const card = document.getElementById("clinic-unlock");
    card?.scrollIntoView({ behavior: "smooth", block: "center" });
    card?.querySelector<HTMLInputElement>('input[type="email"]')?.focus({ preventScroll: true });
  }

  function copyText(key: string, text: string) {
    const fallbackCopy = () => {
      try {
        const el = document.createElement("textarea");
        el.value = text;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      } catch {
        // Ignore copy restrictions in sandboxed webviews
      }
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  }

  // 计算报告的核心高管指标
  const reportStats = useMemo(() => {
    if (!report) return null;

    const allChecks = report.categories.flatMap((cat) =>
      cat.checks.map((chk) => ({
        ...chk,
        level: cat.level,
        categoryName: cleanCategoryTitle(cat.name[lang]),
      }))
    );
    // 没测出来的项不是要修的东西，不排进待修复
    const failedChecks = allChecks
      .filter((c) => c.status === "failed" || c.status === "partial")
      .sort((a, b) => b.maxScore - b.score - (a.maxScore - a.score));
    const untestedChecks = allChecks.filter((c) => c.status === "untested");
    // 补齐失分最多的 3 项核心检查能把总分提多少：和总分同一个口径（只算核心检查，折算成 100）。
    // 旧报告（没有 scoringVersion）照旧按原始分相加。
    const coreChecksTested = allChecks.filter((c) => !c.experimental && c.status !== "untested");
    const countedMax = coreChecksTested.reduce((sum, c) => sum + c.maxScore, 0);
    const top3Raw = failedChecks
      .filter((c) => report.scoringVersion !== 2 || !c.experimental)
      .slice(0, 3)
      .reduce((sum, c) => sum + (c.maxScore - c.score), 0);
    const top3Gain = report.scoringVersion === 2 && countedMax > 0 ? Math.round((top3Raw / countedMax) * 100) : top3Raw;

    const breakdown = extractBreakdown(report);
    const untestedReachReadMax = untestedChecks
      .filter((c) => c.categoryKey === "crawl_permission" || c.categoryKey === "readability")
      .reduce((sum, c) => sum + c.maxScore, 0);
    const pillars = pillarPercentages(breakdown, 38 - untestedReachReadMax);

    // 百分位计算
    const sample =
      insights.scoresSample && insights.scoresSample.length > 0
        ? insights.scoresSample
        : benchmarks.map((b) => b.score);
    const belowOrEqual = sample.filter((s) => s <= report.score).length;
    const percentile = Math.max(
      5,
      Math.min(99, Math.round((belowOrEqual / Math.max(1, sample.length)) * 100))
    );

    // 合并竞品表行：自定义 PK + 标杆（去重且不含当前站点）
    const customDomainSet = new Set(customCompetitors.map((c) => c.domain));
    const rivalRows: CompetitorEntry[] = [
      ...customCompetitors,
      ...benchmarks
        .filter((b) => b.domain !== report.domain && !customDomainSet.has(b.domain))
        .map((b) => ({
          domain: b.domain,
          tag: b.tag,
          score: b.score,
          grade: b.grade,
          categoryBreakdown: b.categoryBreakdown,
          isCustom: false,
        })),
    ].sort((a, b) => {
      // 自定义 PK 置顶，其次按分值降序
      if (a.isCustom && !b.isCustom) return -1;
      if (!a.isCustom && b.isCustom) return 1;
      return b.score - a.score;
    });

    // 找出最值得对比的领先对手（优先自定义 PK 里分更高的，其次最高标杆）
    const topRival =
      customCompetitors.slice().sort((a, b) => b.score - a.score)[0] ||
      rivalRows.find((r) => r.score > report.score) ||
      rivalRows[0] ||
      null;

    return {
      allChecks,
      failedChecks,
      passedCount: report.passedKeys.length,
      failedCount: failedChecks.length,
      untestedCount: untestedChecks.length,
      top3Gain,
      breakdown,
      pillars,
      percentile,
      rivalRows,
      topRival,
    };
  }, [benchmarks, customCompetitors, insights.scoresSample, lang, report]);

  // 永久分享链接
  const shareUrl = useMemo(() => {
    if (!report) return "";
    const base = `${SITE_ORIGIN}/${lang}/go-global/ai-readiness?domain=${encodeURIComponent(
      report.domain
    )}`;
    if (customCompetitors.length > 0) {
      return `${base}&vs=${encodeURIComponent(customCompetitors.map((c) => c.domain).join(","))}`;
    }
    return base;
  }, [customCompetitors, lang, report]);

  // 26 项过滤后的列表
  const filteredChecks = useMemo(() => {
    if (!reportStats) return [];
    return reportStats.allChecks.filter((chk) => {
      if (statusFilter === "failed" && chk.status !== "failed" && chk.status !== "partial") return false;
      if (statusFilter === "passed" && chk.status !== "passed") return false;
      if (statusFilter === "untested" && chk.status !== "untested") return false;
      if (categoryFilter !== "all" && chk.categoryKey !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, reportStats, statusFilter]);

  // 自定义 PK 头对头差异：对手过了但我没过的项
  const pkGapSummary = useMemo(() => {
    if (!report || customCompetitors.length === 0) return null;
    const primaryPk = customCompetitors[0];
    if (!primaryPk.report) return null;

    const myPassed = new Set(report.passedKeys);
    const pkChecks = primaryPk.report.categories.flatMap((c) => c.checks);
    const pkPassedKeys = new Set(primaryPk.report.passedKeys);
    const myChecks = report.categories.flatMap((c) => c.checks);

    const trailingChecks = pkChecks.filter(
      (chk) => chk.status === "passed" && !myPassed.has(chk.key)
    );
    const leadingChecks = myChecks.filter(
      (chk) => chk.status === "passed" && !pkPassedKeys.has(chk.key)
    );

    return {
      rivalDomain: primaryPk.domain,
      rivalScore: primaryPk.score,
      trailingChecks,
      leadingChecks,
    };
  }, [customCompetitors, report]);

  // 门禁：这份报告还有没给全的失败项时，lockedKeys 里的项只有标题和状态，没有实测证据和修复指令
  const isLocked = Boolean(report && gate?.locked);
  const lockedKeys = useMemo(() => new Set(isLocked ? gate?.lockedKeys ?? [] : []), [gate, isLocked]);
  const lockedCount = lockedKeys.size;
  const lockedPoints = isLocked ? gate?.lockedPoints ?? 0 : 0;
  // 免费给全的那几项，按该先修的顺序（接口排好的）。只在有门禁时单独列出来，免得混在 28 行里找不到
  const freeChecks = useMemo(() => {
    if (!isLocked || !reportStats) return [];
    const byKey = new Map(reportStats.allChecks.map((c) => [c.key, c]));
    return (gate?.freeKeys ?? []).flatMap((k) => byKey.get(k) ?? []);
  }, [gate, isLocked, reportStats]);
  const freeKeys = useMemo(() => new Set(freeChecks.map((c) => c.key)), [freeChecks]);

  function openCheck(key: string) {
    setStatusFilter("all");
    setCategoryFilter("all");
    setExpandedChecks((prev) => ({ ...prev, [key]: true }));
    // 等筛选条件生效、这一行渲染出来再滚过去
    window.setTimeout(() => document.getElementById(`check-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }

  return (
    <div className="space-y-10">
      {/* 申请隐藏域名 / 隐私保护轻量弹窗 */}
      {hideModalDomain && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setHideModalDomain(null)}
              aria-label="Close"
              className="absolute top-4 right-4 rounded-lg px-2 py-1 text-sm text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
            >
              ✕
            </button>
            <p className="text-xs font-medium text-emerald-700 mb-1">
              {isZh ? "隐私保护" : "Privacy"}
            </p>
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              {isZh
                ? `隐藏 ${hideModalDomain} 的公开记录`
                : `Hide ${hideModalDomain} from the public directory`}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-5">
              {isZh
                ? "免费检测的站点会收录在公开目录中供开发者参考。如不希望同行看到你的新站域名或技术细节，加入 GoSail Club 或预约 1v1 诊断即可永久设为私密。"
                : "Free audits appear in our public directory. Join GoSail Club or book a 1-on-1 audit to permanently delist your domain."}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setHideModalDomain(null)}
                className="rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {isZh ? "暂不需要" : "Keep public"}
              </button>
              <Link
                href={`/${lang}/services`}
                className="rounded-xl border border-gray-300 px-3.5 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
              >
                {isZh ? "预约 1v1 诊断" : "Book 1-on-1"}
              </Link>
              <Link
                href={`/${lang}/club`}
                className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800"
              >
                {isZh ? "了解 GoSail Club →" : "Join GoSail Club →"}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          1. 极简顶部输入区 + 轻量视图切换
          ═══════════════════════════════════════════════════════════════════════ */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="inline-flex rounded-xl bg-gray-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setView("report")}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                view === "report"
                  ? "bg-white text-gray-900 shadow-2xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {isZh ? "网站诊断" : "Site Audit"}
            </button>
            <button
              type="button"
              onClick={() => setView("directory")}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                view === "directory"
                  ? "bg-white text-gray-900 shadow-2xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {isZh ? `已测站点库 (${totalScans})` : `Directory (${totalScans})`}
            </button>
            <button
              type="button"
              onClick={() => setView("sandbox")}
              className={`rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                view === "sandbox"
                  ? "bg-white text-gray-900 shadow-2xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {isZh ? "7 关模拟器" : "7-Level Sandbox"}
            </button>
          </div>

          <span className="text-xs text-gray-400">
            {isZh
              ? `28 项实时探测 · 行业平均 ${insights.avgScore}%`
              : `28 live checks · Avg ${insights.avgScore}%`}
          </span>
        </div>

        {/* 域名输入框（WebMCP 声明式表单，遵循 Chrome 149+ Declarative API） */}
        <form
          {...({
            toolname: "scan_ai_readiness",
            tooldescription:
              "Run a live 28-check, 100-point AI Readiness and GEO visibility diagnosis on a domain name.",
            toolautosubmit: "true",
          } as React.FormHTMLAttributes<HTMLFormElement>)}
          aria-label={isZh ? "AI 就绪度网站体检表单" : "AI readiness domain scan form"}
          onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            const submittedDomain = String(formData.get("domain") || domainInput).trim();
            const scanPromise = runPrimaryAudit(submittedDomain, false);
            const nativeEvt = e.nativeEvent as Event & {
              agentInvoked?: boolean;
              respondWith?: (p: Promise<unknown>) => void;
            };
            if (nativeEvt.agentInvoked && typeof nativeEvt.respondWith === "function") {
              nativeEvt.respondWith(
                scanPromise.then((res) => {
                  if (!res) return { error: "Scan failed or domain was empty." };
                  const allChecks = res.categories.flatMap((cat) => cat.checks);
                  return {
                    domain: res.domain,
                    score: res.score,
                    coreScore: res.coreScore ?? res.score,
                    grade: res.grade,
                    passedChecks: allChecks.filter((c) => c.status === "passed").length,
                    totalChecks: allChecks.length,
                    // 没解锁的报告里，锁住的项没有 detail；只回给得出实测结果的那几项
                    topIssues: allChecks
                      .filter((c) => c.status !== "passed" && c.detail)
                      .slice(0, 5)
                      .map((c) => ({ key: c.key, status: c.status, detail: c.detail })),
                    reportUrl: `https://jasonzhu.ai/${lang}/go-global/ai-readiness?domain=${encodeURIComponent(res.domain)}`,
                  };
                })
              );
            }
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="flex-1 flex items-center rounded-xl border border-gray-300 bg-white focus-within:border-gray-900 focus-within:ring-1 focus-within:ring-gray-900 transition-all">
            <label htmlFor="clinic-domain-input" className="sr-only">
              {isZh ? "输入要体检的网站域名" : "Website domain to scan"}
            </label>
            <span className="pl-3.5 pr-1.5 text-sm font-mono text-gray-400 select-none" aria-hidden="true">
              https://
            </span>
            <input
              id="clinic-domain-input"
              type="text"
              name="domain"
              aria-label={isZh ? "网站域名" : "Website domain"}
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder={isZh ? "输入你的域名，例如 jasonzhu.ai" : "Enter a domain, e.g. jasonzhu.ai"}
              className="w-full bg-transparent py-3 pr-3.5 text-sm md:text-base text-gray-900 placeholder:text-gray-400 focus:outline-none"
              disabled={loading}
            />
          </div>
          <button
            type="submit"
            disabled={loading || !domainInput.trim()}
            className="rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading
              ? isZh
                ? "检测中..."
                : "Auditing..."
              : isZh
              ? "免费诊断"
              : "Run free audit"}
          </button>
        </form>

        {/* 示例快捷入口 */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-500">
          <span>{isZh ? "试试示例：" : "Try an example:"}</span>
          {benchmarks.slice(0, 4).map((b) => (
            <button
              key={b.domain}
              type="button"
              onClick={() => runPrimaryAudit(b.domain, true)}
              disabled={loading}
              className="text-gray-700 hover:text-emerald-700 underline underline-offset-4 decoration-gray-300 hover:decoration-emerald-500 transition-colors cursor-pointer"
            >
              {b.domain}
            </button>
          ))}
        </div>

        {/* 免费给什么、留邮箱给什么，体检前就写明白（不搞查完才发现要留邮箱） */}
        {gateOn && !hasToken && (
          <p className="mt-2 text-xs text-gray-400 leading-relaxed">
            {isZh
              ? `免费：总分、28 项逐项结果、竞品对比和最该先修的 ${FREE_FIX_COUNT} 项修法。其余修法和一键修复 Prompt 填邮箱解锁，完整报告同时发到邮箱。`
              : `Free: your score, all 28 check results, competitor comparison and your top ${FREE_FIX_COUNT} fixes. The remaining fixes and the one-click fix prompt unlock with your email, and the full report is sent to your inbox.`}
          </p>
        )}

        {/* 极简扫描进度条 */}
        {loading && (
          <div className="mt-5 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between text-xs text-gray-600 mb-2">
              <span className="flex items-center gap-2">
                <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
                {scanSteps[scanStepIdx]}
              </span>
              <span className="font-mono text-gray-400">{scanStepIdx + 1} / 7</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${Math.round(((scanStepIdx + 1) / 7) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          2A. 主报告视图（对标 aeoengine.ai 的极简咨询报告体验）
          ═══════════════════════════════════════════════════════════════════════ */}
      {view === "report" && report && reportStats && (
        <article id="clinic-report" className="space-y-10 scroll-mt-20">
          {/* 1. 报告标题 + 顶部轻操作栏 */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8 space-y-8">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-gray-500">
                  {isZh ? "你的诊断结果" : "Your results"}
                  {isCachedReport && report.scannedAt
                    ? isZh
                      ? ` · 记录于 ${formatDateShort(report.scannedAt, true)}`
                      : ` · Recorded ${formatDateShort(report.scannedAt, false)}`
                    : isZh
                    ? " · 刚刚实时检测"
                    : " · Live audit"}
                </span>
                <div className="flex items-center gap-3 text-xs">
                  {isCachedReport && (
                    <button
                      type="button"
                      onClick={() => runPrimaryAudit(report.domain, false)}
                      disabled={loading}
                      className="text-gray-500 hover:text-gray-900 underline underline-offset-4 cursor-pointer"
                    >
                      {isZh ? "重新实测" : "Re-scan live"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copyText("top-share", shareUrl)}
                    className="font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    {copiedKey === "top-share"
                      ? isZh
                        ? "✓ 已复制报告链接"
                        : "✓ Report link copied"
                      : isZh
                      ? "复制报告链接"
                      : "Copy report link"}
                  </button>
                </div>
              </div>

              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">
                {isZh
                  ? `AI 眼里的 ${report.domain}`
                  : `Here is how AI sees ${report.domain}`}
              </h2>
              <p className="mt-2 text-sm md:text-base text-gray-600 leading-relaxed">
                {report.label[lang]}
                {scoreDelta !== null && scoreDelta !== 0 && (
                  <span
                    className={`ml-2 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                      scoreDelta > 0
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {scoreDelta > 0
                      ? isZh
                        ? `较上次 +${scoreDelta} 分${previousScore !== null ? `（上次 ${previousScore}%）` : ""}`
                        : `+${scoreDelta} since last scan${previousScore !== null ? ` (was ${previousScore}%)` : ""}`
                      : isZh
                      ? `较上次 ${scoreDelta} 分${previousScore !== null ? `（上次 ${previousScore}%）` : ""}`
                      : `${scoreDelta} vs last scan${previousScore !== null ? ` (was ${previousScore}%)` : ""}`}
                  </span>
                )}
              </p>

              {report.stopReason && (
                <p
                  data-clinic-stop
                  className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm leading-relaxed text-amber-900"
                >
                  {report.stopReason[lang]}
                </p>
              )}
              <p data-clinic-method className="mt-3 text-xs leading-relaxed text-gray-500">
                {report.scoringVersion === 2
                  ? isZh
                    ? `总分怎么算：只算 24 项核心检查，折算成 100。${
                        reportStats.untestedCount > 0 ? `这次有 ${reportStats.untestedCount} 项没测出来，不计分也不扣分。` : "没测出来的项不计分也不扣分。"
                      }4 项实验标准单列（这次 ${report.experimentalEarned ?? 0}/${report.experimentalMax ?? 17} 分），不计入总分。训练类爬虫挡不挡不扣分。`
                    : `How the score is counted: the 24 core checks only, scaled to 100. ${
                        reportStats.untestedCount > 0
                          ? `${reportStats.untestedCount} ${reportStats.untestedCount === 1 ? "check" : "checks"} could not be tested this time and ${reportStats.untestedCount === 1 ? "is" : "are"} neither counted nor deducted. `
                          : "A check that cannot be tested is neither counted nor deducted. "
                      }The 4 experimental standards are shown apart (${report.experimentalEarned ?? 0}/${report.experimentalMax ?? 17} this time) and are not in the score. Keeping training crawlers out costs nothing.`
                  : isZh
                  ? "这份是 2026-12-25 之前的旧报告，按旧算法计分（7 关 28 项直接相加，含实验标准）。重新体检会按新算法出分。"
                  : "This report predates 2026-12-25 and uses the old scoring (all 28 checks added up, experimental ones included). Run the scan again for the current scoring."}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                {reportStats.failedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => copyText("hero-prompt", report.combinedPrompt[lang])}
                    className="font-medium text-gray-900 hover:text-emerald-700 underline underline-offset-4 decoration-gray-300 hover:decoration-emerald-500 cursor-pointer"
                  >
                    {copiedKey === "hero-prompt"
                      ? isZh
                        ? isLocked
                          ? `✓ 已复制前 ${FREE_FIX_COUNT} 项修复指令`
                          : "✓ 已复制全套 AI 修复指令"
                        : "✓ Fix prompt copied"
                      : isLocked
                      ? isZh
                        ? `复制前 ${FREE_FIX_COUNT} 项修复指令 →`
                        : `Copy top-${FREE_FIX_COUNT} fix prompt →`
                      : isZh
                      ? "复制一键修复指令 →"
                      : "Copy AI fix prompt →"}
                  </button>
                )}
                {isLocked && (
                  <button
                    type="button"
                    onClick={scrollToUnlock}
                    className="font-medium text-emerald-700 hover:text-emerald-800 underline underline-offset-4 decoration-emerald-300 cursor-pointer"
                  >
                    {isZh ? `解锁其余 ${lockedCount} 项修法 ↓` : `Unlock ${lockedCount} more ${lockedCount === 1 ? "fix" : "fixes"} ↓`}
                  </button>
                )}
                <Link
                  href={`/${lang}/services`}
                  className="text-gray-500 hover:text-gray-900 transition-colors"
                >
                  {isZh ? "预约 1v1 诊断 →" : "Book a strategy call →"}
                </Link>
              </div>
            </div>

            {/* 2. 四宫格高管摘要（对标 aeoengine.ai 第 1 页） */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-0 sm:divide-x divide-gray-200 py-2">
              <div className="sm:pr-8">
                <p className="text-xs font-medium text-gray-500">
                  {isZh ? "AI 就绪度" : "AI readiness"}
                </p>
                <p className={`mt-1 text-4xl md:text-5xl font-bold tracking-tight ${scoreColorClass(report.score)}`}>
                  {report.score}%
                </p>
                <p className="mt-1.5 text-xs text-gray-500">
                  {isZh
                    ? `评级 Grade ${report.grade} · 超过 ${reportStats.percentile}% 的已测网站`
                    : `Grade ${report.grade} · ahead of ${reportStats.percentile}% of audited sites`}
                </p>
              </div>

              <div className="sm:pl-8">
                <p className="text-xs font-medium text-gray-500">
                  {isZh ? "AI 访问与可读性" : "AI access & readability"}
                </p>
                <p
                  className={`mt-1 text-4xl md:text-5xl font-bold tracking-tight ${scoreColorClass(
                    reportStats.pillars.reachReadPct
                  )}`}
                >
                  {reportStats.pillars.reachReadPct}%
                </p>
                <p className="mt-1.5 text-xs text-gray-500">
                  {isZh
                    ? "AI 爬虫放行权限与无 JS 正文直出能力"
                    : "Crawler access and zero-JS content extraction"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 divide-y divide-gray-200">
              <div className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-gray-500">
                    {customCompetitors.length > 0
                      ? isZh
                        ? "当前 PK 竞品 · AI 就绪度对比"
                        : "Active competitor · AI readiness"
                      : isZh
                      ? "领先标杆 · AI 就绪度表现"
                      : "Top benchmark · AI readiness"}
                  </p>
                  <p className="mt-1 text-lg font-bold text-gray-900">
                    {reportStats.topRival
                      ? reportStats.topRival.domain
                      : report.domain}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {reportStats.topRival
                      ? reportStats.topRival.score > report.score
                        ? isZh
                          ? `对方得分 ${reportStats.topRival.score}%，目前领先你 ${reportStats.topRival.score - report.score} 分`
                          : `Scores ${reportStats.topRival.score}%, currently ${reportStats.topRival.score - report.score} pts ahead of you`
                        : reportStats.topRival.score < report.score
                        ? isZh
                          ? `对方得分 ${reportStats.topRival.score}%，你目前领先 ${report.score - reportStats.topRival.score} 分`
                          : `Scores ${reportStats.topRival.score}%, you lead by ${report.score - reportStats.topRival.score} pts`
                        : isZh
                        ? `与你同为 ${reportStats.topRival.score}%`
                        : `Tied with you at ${reportStats.topRival.score}%`
                      : isZh
                      ? "已达到满分标杆水准"
                      : "Top benchmark achieved"}
                  </p>
                </div>
                <a
                  href="#competitor-pk"
                  className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
                >
                  {isZh ? "添加竞品同屏 PK ↓" : "Compare with a rival ↓"}
                </a>
              </div>

              <div className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-gray-500">
                    {isZh ? "待修复检查项" : "Checks missed"}
                  </p>
                  <p className="mt-1 text-lg font-bold text-gray-900">
                    {reportStats.failedCount} / {reportStats.allChecks.length}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {reportStats.failedCount > 0
                      ? isZh
                        ? report.stoppedAt
                          ? "先修第 1 关：robots.txt 放行 AI 搜索的检索爬虫之后，后面各关才计分"
                          : `优先补齐失分最多的 3 项，预计可直接提分 +${reportStats.top3Gain} 分`
                        : report.stoppedAt
                        ? "Fix gate 1 first: once robots.txt lets the AI search crawlers in, the later gates count"
                        : `Fixing your top 3 gaps alone recovers +${reportStats.top3Gain} pts`
                      : isZh
                      ? `${reportStats.allChecks.length} 项指标全部通过，无待修复缺口`
                      : `All ${reportStats.allChecks.length} checks passed with zero missing signals`}
                  </p>
                </div>
                {reportStats.failedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("failed");
                      document.getElementById("checks-matrix")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="text-xs font-medium text-gray-700 hover:text-gray-900 underline underline-offset-4 whitespace-nowrap cursor-pointer"
                  >
                    {isZh ? "只看这几项 ↓" : "View missed checks ↓"}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
              3. 你的网站 vs 竞品与标杆（P1 核心：同屏竞品 PK 表）
              ═══════════════════════════════════════════════════════════════════ */}
          <section id="competitor-pk" className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  {isZh ? "你的网站 vs 竞品与行业标杆" : "Your site vs competitors & benchmarks"}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {isZh
                    ? "直观对比 AI 爬虫可读性、索引身份和 Agent 协议差距。输入任意竞品域名即可加入同屏对比："
                    : "See how your site stacks up across AI crawlability, schema identity, and agent readiness. Add any competitor below:"}
                </p>
              </div>

              {/* 添加竞品 PK 输入框 */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addCompetitorPk();
                }}
                className="flex items-center gap-2 sm:min-w-[300px]"
              >
                <input
                  type="text"
                  value={pkInput}
                  onChange={(e) => {
                    setPkInput(e.target.value);
                    if (pkError) setPkError(null);
                  }}
                  placeholder={isZh ? "输入竞品域名 PK（如 stripe.com）" : "Add competitor (e.g. stripe.com)"}
                  disabled={pkLoading}
                  className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={pkLoading || !pkInput.trim()}
                  className="rounded-xl border border-gray-900 bg-gray-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {pkLoading ? (isZh ? "对比中..." : "Adding...") : isZh ? "+ 竞品 PK" : "+ Compare"}
                </button>
              </form>
            </div>

            {pkError && (
              <p className="text-xs text-rose-600">{pkError}</p>
            )}

            {/* 极简对比表格（对标 aeoengine.ai 第 2 页） */}
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                    <th className="py-3.5 pl-5 pr-3">{isZh ? "网站" : "Site"}</th>
                    <th className="py-3.5 px-3">{isZh ? "AI 就绪度" : "Readiness"}</th>
                    <th className="py-3.5 px-3">{isZh ? "可访问 & 可读" : "Reach & Read"}</th>
                    <th className="py-3.5 px-3">{isZh ? "索引 & 身份" : "Search & Schema"}</th>
                    <th className="py-3.5 px-3">{isZh ? "信任 & Agent" : "Trust & Agent"}</th>
                    <th className="py-3.5 pl-3 pr-5 text-right">{isZh ? "相对你" : "vs You"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {/* 当前用户网站（置顶绿色高亮） */}
                  <tr className="bg-emerald-50/35">
                    <td className="py-4 pl-5 pr-3">
                      <span className="font-semibold text-emerald-700">
                        {report.domain} ({isZh ? "你" : "you"})
                      </span>
                    </td>
                    <td className="py-4 px-3 font-semibold text-gray-900 whitespace-nowrap">
                      {report.score}%{" "}
                      <span className="text-xs font-normal text-gray-500">· {report.grade}</span>
                    </td>
                    <td className="py-4 px-3 text-gray-700">
                      {reportStats.pillars.reachReadPct}%
                    </td>
                    <td className="py-4 px-3 text-gray-700">
                      {reportStats.pillars.searchSchemaPct}%
                    </td>
                    <td className="py-4 px-3 text-gray-700">
                      {reportStats.pillars.trustAgentPct}%
                    </td>
                    <td className="py-4 pl-3 pr-5 text-right text-gray-400">—</td>
                  </tr>

                  {/* 自定义 PK 对手 + 标杆行 */}
                  {reportStats.rivalRows.map((rival) => {
                    const p = pillarPercentages(rival.categoryBreakdown);
                    const diff = rival.score - report.score;
                    return (
                      <tr key={rival.domain} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => runPrimaryAudit(rival.domain, true)}
                              className="font-medium text-gray-900 hover:text-emerald-700 hover:underline text-left cursor-pointer"
                            >
                              {rival.domain}
                            </button>
                            {rival.isCustom && (
                              <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">
                                PK
                              </span>
                            )}
                          </div>
                          <span className="block text-xs text-gray-400">{rival.tag[lang]}</span>
                        </td>
                        <td className="py-3.5 px-3 font-medium text-gray-900 whitespace-nowrap">
                          {rival.score}%{" "}
                          <span className="text-xs font-normal text-gray-400">· {rival.grade}</span>
                        </td>
                        <td className="py-3.5 px-3 text-gray-600">{p.reachReadPct}%</td>
                        <td className="py-3.5 px-3 text-gray-600">{p.searchSchemaPct}%</td>
                        <td className="py-3.5 px-3 text-gray-600">{p.trustAgentPct}%</td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={`text-xs font-medium ${
                                diff > 0
                                  ? "text-amber-700"
                                  : diff < 0
                                  ? "text-emerald-700"
                                  : "text-gray-400"
                              }`}
                            >
                              {diff > 0
                                ? isZh
                                  ? `领先你 +${diff}`
                                  : `+${diff} ahead`
                                : diff < 0
                                ? isZh
                                  ? `落后你 ${diff}`
                                  : `${diff} behind`
                                : isZh
                                ? "持平"
                                : "Tied"}
                            </span>
                            {rival.isCustom && (
                              <button
                                type="button"
                                onClick={() => removeCompetitorPk(rival.domain)}
                                title={isZh ? "移除对比" : "Remove"}
                                className="text-gray-400 hover:text-gray-700 px-1 cursor-pointer"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 自定义竞品头对头差异拆解（明确指出：对手过了但我没过的项） */}
            {pkGapSummary && (
              <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 md:p-5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <p className="font-semibold text-gray-900">
                    {pkGapSummary.trailingChecks.length > 0
                      ? isZh
                        ? `相比 ${pkGapSummary.rivalDomain}，以下 ${pkGapSummary.trailingChecks.length} 项对手已达标而你缺失：`
                        : `${pkGapSummary.rivalDomain} passes ${pkGapSummary.trailingChecks.length} check(s) that your site currently misses:`
                      : isZh
                      ? `对照 ${pkGapSummary.rivalDomain}，对方通过的项目你已全部覆盖（并在 ${pkGapSummary.leadingChecks.length} 项上领先对方）`
                      : `You match or beat ${pkGapSummary.rivalDomain} across every check they pass (leading on ${pkGapSummary.leadingChecks.length} items).`}
                  </p>
                </div>
                {pkGapSummary.trailingChecks.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {pkGapSummary.trailingChecks.map((chk) => (
                      <button
                        key={chk.key}
                        type="button"
                        onClick={() => {
                          setStatusFilter("all");
                          setCategoryFilter("all");
                          setExpandedChecks((prev) => ({ ...prev, [chk.key]: true }));
                          document.getElementById("checks-matrix")?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs text-gray-800 hover:border-amber-400 cursor-pointer"
                      >
                        {chk.title[lang]}{" "}
                        <span className="text-amber-700 font-medium">+{chk.maxScore}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
              3.5 邮箱门禁：最该先修的 5 项免费给全，其余修法留邮箱解锁（规则见 src/lib/clinic-gate.ts）
              ═══════════════════════════════════════════════════════════════════ */}
          {isLocked && freeChecks.length > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  {isZh ? `先修这 ${freeChecks.length} 项` : `Fix these ${freeChecks.length} first`}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {isZh
                    ? "核心检查里失分最多的几项，实测证据和修复指令都已给全，点开就能看。"
                    : "Your highest-impact core checks. Evidence and the fix prompt are open for each one."}
                </p>
              </div>
              <ol className="divide-y divide-gray-100">
                {freeChecks.map((chk, idx) => (
                  <li key={chk.key} className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0 flex items-baseline gap-3">
                      <span className="font-mono text-xs text-gray-400">{idx + 1}</span>
                      <span className="text-sm font-medium text-gray-900">{chk.title[lang]}</span>
                    </div>
                    <div className="flex items-center gap-4 flex-none">
                      <span className="font-mono text-xs text-emerald-700">
                        +{chk.maxScore - chk.score} {isZh ? "分" : "pts"}
                      </span>
                      <button
                        type="button"
                        onClick={() => openCheck(chk.key)}
                        className="text-xs font-medium text-gray-700 underline underline-offset-4 hover:text-gray-900 cursor-pointer whitespace-nowrap"
                      >
                        {isZh ? "看修法 ↓" : "View fix ↓"}
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {isLocked && (
            <ClinicUnlockForm
              key={`unlock-${report.domain}-${unlockedEmail ?? ""}`}
              lang={lang}
              domain={report.domain}
              scannedAt={report.scannedAt}
              source="matrix"
              attribution={attributionRef.current}
              variant="card"
              lockedCount={lockedCount}
              lockedPoints={lockedPoints}
              defaultEmail={unlockedEmail ?? ""}
              onUnlocked={(r) => handleUnlocked(r, "matrix")}
            />
          )}
          {unlockNotice && !isLocked && (
            <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
              ✓ {unlockNotice}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              4. 28 项检查明细矩阵（对标 aeoengine.ai 第 3–5 页的极简胶囊行，点击展开证据与修法）
              ═══════════════════════════════════════════════════════════════════ */}
          <section id="checks-matrix" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  {isZh
                    ? `${reportStats.allChecks.length} 项检查明细`
                    : `All ${reportStats.allChecks.length} AI readiness checks`}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {isZh
                    ? "点击任意一行可展开查看实测证据、影响原因和单条修复指令。"
                    : "Click any row to inspect live evidence, impact, and the single-item fix."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="inline-flex rounded-xl border border-gray-200 bg-white p-0.5">
                  {(
                    [
                      { id: "all", label: isZh ? `全部 (${reportStats.allChecks.length})` : `All (${reportStats.allChecks.length})` },
                      { id: "failed", label: isZh ? `待修复 (${reportStats.failedCount})` : `Missed (${reportStats.failedCount})` },
                      { id: "passed", label: isZh ? `已通过 (${reportStats.passedCount})` : `Passed (${reportStats.passedCount})` },
                      ...(reportStats.untestedCount > 0
                        ? [{ id: "untested", label: isZh ? `没测出来 (${reportStats.untestedCount})` : `Not tested (${reportStats.untestedCount})` } as const]
                        : []),
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                        statusFilter === tab.id
                          ? "bg-gray-900 text-white"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label={isZh ? "按分类筛选" : "Filter by category"}
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 focus:border-gray-900 focus:outline-none"
                >
                  <option value="all">{isZh ? "全部 7 个维度" : "All 7 categories"}</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat.key} value={cat.key}>
                      {cat.level}. {cleanCategoryTitle(cat.name[lang])}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white divide-y divide-gray-100 overflow-hidden">
              {filteredChecks.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  {isZh ? "当前筛选条件下没有检查项。" : "No checks match the current filter."}
                </div>
              ) : (
                filteredChecks.map((chk) => {
                  const isOpen = Boolean(expandedChecks[chk.key]);
                  const statusLabel =
                    chk.status === "passed"
                      ? isZh
                        ? "已通过"
                        : "Passed"
                      : chk.status === "partial"
                      ? isZh
                        ? "部分通过"
                        : "Partial"
                      : chk.status === "untested"
                      ? isZh
                        ? "没测出来"
                        : "Not tested"
                      : isZh
                      ? "缺失"
                      : "Missing";

                  return (
                    <div key={chk.key} id={`check-${chk.key}`} className="scroll-mt-24">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedChecks((prev) => ({ ...prev, [chk.key]: !prev[chk.key] }))
                        }
                        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-gray-50/70 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900">
                            {chk.title[lang]}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {isZh ? `第 ${chk.level} 维 · ${chk.categoryName}` : `${chk.level}. ${chk.categoryName}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 flex-none">
                          {lockedKeys.has(chk.key) && (
                            <span className="hidden sm:inline rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-500 whitespace-nowrap">
                              {isZh ? "修法在完整报告里" : "Fix in full report"}
                            </span>
                          )}
                          {freeKeys.has(chk.key) && (
                            <span className="hidden sm:inline rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 whitespace-nowrap">
                              {isZh ? "先修这项" : "Fix first"}
                            </span>
                          )}
                          <span className="hidden sm:inline font-mono text-xs text-gray-400">
                            {chk.status === "untested" ? (isZh ? "不计分" : "not scored") : `${chk.score}/${chk.maxScore}`}
                          </span>
                          <span
                            className={`inline-flex items-center justify-center min-w-[76px] rounded-full border px-3 py-1 text-xs font-medium ${statusPillClasses(
                              chk.status
                            )}`}
                          >
                            {statusLabel}
                          </span>
                          <span className="text-xs text-gray-400 w-3 text-center">
                            {isOpen ? "−" : "+"}
                          </span>
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-5 pt-1 bg-gray-50/60 border-t border-gray-100 space-y-3">
                          <p className="text-xs text-gray-600 leading-relaxed">
                            {chk.whyItMatters[lang]}
                          </p>
                          {lockedKeys.has(chk.key) ? (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-white px-3 py-2.5">
                              <p className="text-xs text-gray-600">
                                {isZh
                                  ? "这一项的实测结果和修复指令在完整报告里，填邮箱即可解锁。"
                                  : "The evidence and fix prompt for this check are in the full report. Unlock it with your email."}
                              </p>
                              <button
                                type="button"
                                onClick={scrollToUnlock}
                                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
                              >
                                {isZh ? "解锁完整报告 ↑" : "Unlock full report ↑"}
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs font-mono text-gray-700 bg-white border border-gray-200 rounded-lg px-3 py-2">
                              {isZh ? "实测结果：" : "Evidence: "}
                              {chk.detail}
                            </p>
                          )}
                          {chk.prompt && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-gray-600">
                                  {chk.status === "untested"
                                    ? isZh
                                      ? "核对步骤（这一项要你自己去日志里查）"
                                      : "What to check (only your own logs can settle this)"
                                    : isZh
                                    ? "修复指令（可直接发给 Cursor / Claude Code）"
                                    : "Fix prompt"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyText(chk.key, chk.prompt?.[lang] || "")}
                                  className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                                >
                                  {copiedKey === chk.key
                                    ? isZh
                                      ? "✓ 已复制"
                                      : "✓ Copied"
                                    : isZh
                                    ? "复制指令"
                                    : "Copy prompt"}
                                </button>
                              </div>
                              <pre className="rounded-xl bg-gray-900 p-3 text-[11px] text-gray-100 font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed">
                                {chk.prompt[lang]}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════════
              4.5 L6 前沿生态观察位（0 分 · 不计入总分，生态成熟后再接入）
              ═══════════════════════════════════════════════════════════════════ */}
          {report.l6FrontierSignals && report.l6FrontierSignals.length > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-gray-900">
                    {isZh
                      ? "L6 前沿生态观察位（A2A / x402 / Web Bot Auth）"
                      : "L6 Frontier Watchlist (A2A / x402 / Web Bot Auth)"}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    {isZh
                      ? "以下 3 项为未来第 6 层（协作、微支付与加密身份）演进协议：已接入实时探针追踪，当前均记 0 分、不扣核心基础分，待生态成熟后再按需接入。"
                      : "Emerging Layer-6 standards for agent collaboration, micropayments, and cryptographic bot auth. Probed live at 0 pts (never penalizes your score); adopt once ecosystem demand matures."}
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600">
                  {isZh ? "0 分 · 观察期不扣分" : "0 pts · Watchlist Only"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {report.l6FrontierSignals.map((sig) => (
                  <div
                    key={sig.id}
                    className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-gray-900 leading-snug">
                          {sig.name[lang]}
                        </p>
                        <span
                          className={`flex-none rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            sig.detected
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-gray-200 bg-white text-gray-500"
                          }`}
                        >
                          {sig.detected
                            ? isZh
                              ? "已检测到"
                              : "Detected"
                            : isZh
                            ? "观察期"
                            : "Watchlist"}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-gray-400">{sig.spec}</p>
                      <p className="text-xs font-mono text-gray-700 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5">
                        {sig.evidence[lang]}
                      </p>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed border-t border-gray-200/80 pt-2.5">
                      {sig.whenToAdopt[lang]}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              5. AI 实际读到的首页首段内容（直观呈现，零黑话）
              ═══════════════════════════════════════════════════════════════════ */}
          {report.leadChunkPreview && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-gray-900">
                  {isZh
                    ? "AI 不运行 JS 时从你首页读到的第一段内容"
                    : "First passage AI reads from your homepage (without JS)"}
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-medium ${
                      report.leadChunkPreview.brandNamedInLead
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {report.leadChunkPreview.brandNamedInLead
                      ? isZh
                        ? "首段已含品牌名"
                        : "Brand named in lead"
                      : isZh
                      ? "首段未出现品牌名"
                      : "Brand missing in lead"}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-medium ${
                      report.leadChunkPreview.hasStructuredTable
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-gray-200 bg-gray-50 text-gray-500"
                    }`}
                  >
                    {report.leadChunkPreview.hasStructuredTable
                      ? isZh
                        ? "含表格 / FAQ"
                        : "Has table / FAQ"
                      : isZh
                      ? "无结构化对比表"
                      : "No comparison table"}
                  </span>
                </div>
              </div>
              <p className="rounded-xl bg-gray-50 border border-gray-100 p-4 text-xs font-mono text-gray-700 leading-relaxed">
                &ldquo;{report.leadChunkPreview.excerpt}...&rdquo;
              </p>
              <p className="text-xs text-gray-400">
                {isZh
                  ? "约 1/3 的 AI 引用来自页面前 50 词；确保首段直接说明“你是谁、解决什么问题”，能显著降低被引用却不点名的风险。"
                  : "Roughly a third of AI citations pull from the first 50 words. Naming your brand and core offering up front improves attribution."}
              </p>
            </section>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              6. 一键修复工作台（本站相比纯报告工具的核心差异化优势）
              ═══════════════════════════════════════════════════════════════════ */}
          {reportStats.failedCount > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 md:p-7 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-emerald-700 mb-1">
                    {isZh ? "直接开始修复" : "Fix it automatically"}
                  </p>
                  <h3 className="text-lg font-bold text-gray-900">
                    {isLocked
                      ? isZh
                        ? `把最该先修的 ${FREE_FIX_COUNT} 项交给 Cursor 或 Claude Code`
                        : `Hand your top ${FREE_FIX_COUNT} fixes to Cursor or Claude Code`
                      : isZh
                      ? `把这 ${reportStats.failedCount} 项缺口打包交给 Cursor 或 Claude Code`
                      : `Hand all ${reportStats.failedCount} fixes to Cursor or Claude Code`}
                  </h3>
                  <p className="text-sm text-gray-500 mt-0.5">
                    {isLocked
                      ? isZh
                        ? `下面的指令包含最该先修的 ${FREE_FIX_COUNT} 项。`
                        : `The prompt below covers your top ${FREE_FIX_COUNT} fixes. `
                      : isZh
                      ? "已根据本次实测结果自动生成完整修改指令，复制后直接粘贴执行即可。"
                      : "Pre-filled with your exact audit results. Paste directly into your AI coding assistant."}
                    {isLocked && (
                      <button
                        type="button"
                        onClick={scrollToUnlock}
                        className="font-medium text-emerald-700 hover:underline cursor-pointer"
                      >
                        {isZh
                          ? `解锁包含全部 ${reportStats.failedCount} 项的完整指令 ↑`
                          : `Unlock the full prompt for all ${reportStats.failedCount} ↑`}
                      </button>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 flex-none">
                  <button
                    type="button"
                    onClick={() => copyText("master-prompt", report.combinedPrompt[lang])}
                    className="rounded-xl bg-gray-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-gray-800 cursor-pointer"
                  >
                    {copiedKey === "master-prompt"
                      ? isZh
                        ? "✓ 已复制指令"
                        : "✓ Prompt copied"
                      : isLocked
                      ? isZh
                        ? `复制前 ${FREE_FIX_COUNT} 项修复 Prompt`
                        : `Copy top-${FREE_FIX_COUNT} fix prompt`
                      : isZh
                      ? "复制完整修复 Prompt"
                      : "Copy full fix prompt"}
                  </button>
                  <a
                    href={`https://cursor.com/link/prompt?text=${encodeURIComponent(
                      report.combinedPrompt[lang].slice(0, 1800)
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                  >
                    {isZh ? "在 Cursor 中打开" : "Open in Cursor"}
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        "claude-cli",
                        `claude ${JSON.stringify(report.combinedPrompt[lang])}`
                      )
                    }
                    className="rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 cursor-pointer"
                  >
                    {copiedKey === "claude-cli"
                      ? isZh
                        ? "✓ 已复制命令"
                        : "✓ Copied CLI"
                      : isZh
                      ? "复制 Claude Code 命令"
                      : "Copy Claude CLI"}
                  </button>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowFullPrompt((v) => !v)}
                  className="text-xs text-gray-500 hover:text-gray-900 underline underline-offset-4 cursor-pointer"
                >
                  {showFullPrompt
                    ? isZh
                      ? "收起指令预览"
                      : "Hide prompt preview"
                    : isLocked
                    ? isZh
                      ? `展开查看这 ${FREE_FIX_COUNT} 项的修复指令`
                      : `Preview the top-${FREE_FIX_COUNT} fix prompt`
                    : isZh
                    ? "展开查看完整修复指令内容"
                    : "Preview full fix prompt"}
                </button>
                {showFullPrompt && (
                  <pre className="mt-3 max-h-64 overflow-y-auto rounded-xl bg-gray-900 p-4 text-xs text-gray-100 font-mono whitespace-pre-wrap leading-relaxed">
                    {report.combinedPrompt[lang]}
                  </pre>
                )}
              </div>
            </section>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              7. 克制的单转化区 + 永久分享链接卡（对标 aeoengine.ai 第 5 页）
              ═══════════════════════════════════════════════════════════════════ */}
          <section className="pt-4 space-y-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-emerald-700 mb-2">
                {isZh ? "让报告真正落地" : "Put your report to work"}
              </p>
              <h3 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">
                {isZh
                  ? "看清差距后，拿一套能落地的改造方案。"
                  : "Know what to change. Get a plan to make it happen."}
              </h3>
              <p className="mt-3 text-sm md:text-base text-gray-600 leading-relaxed">
                {isZh
                  ? "技术底座只是第一步。如果你希望系统提升产品在 ChatGPT、Perplexity 和 Google AI 中的真实推荐率，可以带上这份报告预约 1v1 诊断，或加入 GoSail Club 获取完整 GEO 实战方法论。"
                  : "Technical readiness is step one. Bring this report to a 1-on-1 strategy session to prioritize the changes that move your real AI citations, or explore GoSail Club."}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <Link
                  href={`/${lang}/services`}
                  className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 transition-colors"
                >
                  {isZh ? "预约 1v1 深度诊断 →" : "Book a 1-on-1 audit →"}
                </Link>
                <Link
                  href={`/${lang}/club`}
                  className="text-sm font-medium text-gray-600 hover:text-gray-900 underline underline-offset-4"
                >
                  {isZh ? "了解 GoSail Club" : "Explore GoSail Club"}
                </Link>
              </div>
            </div>

            {/* 永久链接 + 掉分提醒 + 徽章/隐私（单卡收敛，极简呼吸感） */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-5">
              <div>
                <p className="text-xs font-semibold text-gray-900">
                  {isZh ? "你的永久报告链接" : "Your report link"}
                </p>
                <p className="mt-1 text-sm font-mono text-emerald-700 break-all">
                  {shareUrl}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  {isZh
                    ? "此链接长期有效，方便直接发给团队成员或稍后复查对照。"
                    : "This link stays live. Share it with your team or revisit it anytime."}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => copyText("footer-share", shareUrl)}
                    className="text-gray-900 underline underline-offset-4 hover:text-emerald-700 cursor-pointer"
                  >
                    {copiedKey === "footer-share"
                      ? isZh
                        ? "✓ 已复制报告链接"
                        : "✓ Link copied"
                      : isZh
                      ? "复制报告链接"
                      : "Copy report link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBadgeBox((v) => !v)}
                    className="text-gray-600 underline underline-offset-4 hover:text-gray-900 cursor-pointer"
                  >
                    {isZh ? "获取认证徽章代码" : "Embed score badge"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHideModalDomain(report.domain)}
                    className="text-gray-500 underline underline-offset-4 hover:text-gray-900 cursor-pointer"
                  >
                    {isZh ? "申请隐藏此站公开记录" : "Request domain delisting"}
                  </button>
                </div>
              </div>

              {showBadgeBox && (
                <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center overflow-hidden rounded-md border border-gray-200 text-xs font-mono">
                    <span className="bg-gray-900 px-2 py-0.5 text-white">AI Readiness</span>
                    <span className="bg-emerald-600 px-2 py-0.5 font-semibold text-white">
                      {report.score}% · Grade {report.grade}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          "badge-md",
                          `[![AI Readiness: ${report.score}/100 (Grade ${report.grade})](https://img.shields.io/badge/AI_Readiness-${report.score}%2F100_Grade_${report.grade}-10b981?style=flat-square)](${shareUrl})`
                        )
                      }
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      {copiedKey === "badge-md"
                        ? isZh
                          ? "✓ 已复制 Markdown"
                          : "✓ Copied Markdown"
                        : isZh
                        ? "复制 Markdown 徽章"
                        : "Copy Markdown"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          "badge-html",
                          `<a href="${shareUrl}" target="_blank" rel="noopener noreferrer">AI Readiness: ${report.score}/100 (Grade ${report.grade})</a>`
                        )
                      }
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      {copiedKey === "badge-html"
                        ? isZh
                          ? "✓ 已复制 HTML"
                          : "✓ Copied HTML"
                        : isZh
                        ? "复制页脚 HTML"
                        : "Copy HTML"}
                    </button>
                  </div>
                </div>
              )}

              {/* 体检 → 定向修复 → 14 天复测闭环 */}
              <div className="pt-5 border-t border-gray-100 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-gray-900">
                      {isZh
                        ? "14 天复测闭环（体检 → 定向修复 → 复诊看涨分）"
                        : "14-Day Re-Check Loop (Audit → Targeted Fix → Verify Delta)"}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {isZh
                        ? "按 Google 官方原则，改完已有页面后留出 14 天抓取与重排周期，再用同一域名复诊即可自动对比前后分差。"
                        : "After updating existing URLs (without faking dates), allow 14 days for recrawl and re-run this exact check to measure real score gains."}
                    </p>
                  </div>
                  <a
                    href={(() => {
                      const d = new Date(Date.now() + 14 * 86400_000);
                      const ymd = d.toISOString().slice(0, 10).replace(/-/g, "");
                      const ics = [
                        "BEGIN:VCALENDAR",
                        "VERSION:2.0",
                        "BEGIN:VEVENT",
                        `DTSTART;VALUE=DATE:${ymd}`,
                        `DTEND;VALUE=DATE:${ymd}`,
                        `SUMMARY:AI Readiness 14-Day Re-check: ${report.domain} (Baseline ${report.score}/100)`,
                        `DESCRIPTION:Re-scan ${report.domain} at ${shareUrl} to verify score improvement after fixes.`,
                        `URL:${shareUrl}`,
                        "END:VEVENT",
                        "END:VCALENDAR",
                      ].join("\r\n");
                      return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
                    })()}
                    download={`ai-readiness-14d-recheck-${report.domain}.ics`}
                    className="text-xs font-medium text-gray-700 underline underline-offset-4 hover:text-gray-900 whitespace-nowrap"
                  >
                    {isZh ? "下载 14 天日历提醒 (.ics)" : "Add 14-day calendar reminder (.ics)"}
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5">
                    <span className="font-mono text-[11px] text-gray-400">STEP 1</span>
                    <p className="font-semibold text-gray-900 mt-0.5">
                      {isZh ? `今日基线：${report.score} 分` : `Today's baseline: ${report.score}/100`}
                    </p>
                    <p className="text-gray-500 mt-0.5">
                      {isZh
                        ? `已记录 ${reportStats.failedCount} 项待修缺口`
                        : `${reportStats.failedCount} open gaps logged`}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5">
                    <span className="font-mono text-[11px] text-gray-400">STEP 2</span>
                    <p className="font-semibold text-gray-900 mt-0.5">
                      {isZh ? "定向修已有页面" : "Patch existing URLs"}
                    </p>
                    <p className="text-gray-500 mt-0.5">
                      {isZh
                        ? "复制上方修复 Prompt，不造重复页"
                        : "Use the fix prompt above, no spam pages"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5">
                    <span className="font-mono text-[11px] text-gray-400">STEP 3</span>
                    <p className="font-semibold text-gray-900 mt-0.5">
                      {isZh ? "14 天后自动对比分差" : "Verify 14-day score delta"}
                    </p>
                    <p className="text-gray-500 mt-0.5">
                      {isZh
                        ? "复诊直接显示 +X 分与已修项"
                        : "Re-scan shows +pts delta & fixed checks"}
                    </p>
                  </div>
                </div>

                {/* 留邮箱：记下当前基线、把完整报告发过去（和上面的解锁是同一个接口，留过一次两处都生效） */}
                {recheckSavedDomain === report.domain ? (
                  <p className="text-xs text-emerald-700">
                    ✓{" "}
                    {unlockNotice || (isZh ? "当前基线已记录。" : "Baseline saved.")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-600">
                      {isZh ? "把当前基线和完整报告发到邮箱，14 天后回来对比：" : "Email me this baseline and the full report to compare in 14 days:"}
                    </p>
                    <ClinicUnlockForm
                      key={`recheck-${report.domain}-${unlockedEmail ?? ""}`}
                      lang={lang}
                      domain={report.domain}
                      scannedAt={report.scannedAt}
                      source="recheck"
                      attribution={attributionRef.current}
                      variant="inline"
                      defaultEmail={unlockedEmail ?? ""}
                      onUnlocked={(r) => handleUnlocked(r, "recheck")}
                    />
                  </div>
                )}
              </div>
            </div>
          </section>
        </article>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          2B. 未发起检测时的首屏示例概览（干净标杆表 + 常见失分项，零压迫感）
          ═══════════════════════════════════════════════════════════════════════ */}
      {view === "report" && !report && !loading && (
        <section className="space-y-8">
          {/* 标杆快速预览表 */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {isZh ? "参考标杆：不同网站的 AI 就绪度差距" : "Benchmark examples"}
                </h2>
                <p className="text-sm text-gray-500">
                  {isZh
                    ? "点击任意域名，立即查看完整诊断报告，或直接在上方输入你的网站。"
                    : "Click any site to view its full report, or enter your own domain above."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setView("directory")}
                className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
              >
                {isZh ? `查看全部 ${totalScans} 个已测站点 →` : `Browse all ${totalScans} sites →`}
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-xs font-medium text-gray-500">
                    <th className="py-3 pl-5 pr-3">{isZh ? "网站" : "Site"}</th>
                    <th className="py-3 px-3">{isZh ? "AI 就绪度" : "Readiness"}</th>
                    <th className="py-3 px-3">{isZh ? "可访问 & 可读" : "Reach & Read"}</th>
                    <th className="py-3 px-3">{isZh ? "索引 & 身份" : "Search & Schema"}</th>
                    <th className="py-3 px-3">{isZh ? "信任 & Agent" : "Trust & Agent"}</th>
                    <th className="py-3 pl-3 pr-5 text-right">{isZh ? "报告" : "Report"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {benchmarks.map((b) => {
                    const p = pillarPercentages(b.categoryBreakdown);
                    return (
                      <tr key={b.domain} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3.5 pl-5 pr-3">
                          <span className="font-medium text-gray-900 block">{b.domain}</span>
                          <span className="text-xs text-gray-400">{b.tag[lang]}</span>
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-gray-900 whitespace-nowrap">
                          <span className={scoreColorClass(b.score)}>{b.score}%</span>{" "}
                          <span className="text-xs font-normal text-gray-400">· {b.grade}</span>
                        </td>
                        <td className="py-3.5 px-3 text-gray-600">{p.reachReadPct}%</td>
                        <td className="py-3.5 px-3 text-gray-600">{p.searchSchemaPct}%</td>
                        <td className="py-3.5 px-3 text-gray-600">{p.trustAgentPct}%</td>
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          <button
                            type="button"
                            onClick={() => runPrimaryAudit(b.domain, true)}
                            className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                          >
                            {isZh ? "查看报告 →" : "View →"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3 步说明：简洁明了 */}
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                num: "01",
                title: isZh ? "3 秒实时体检" : "3-second live audit",
                desc: isZh
                  ? "真实探测 robots.txt、AI 聊天助手实时抓取、Cloudflare 隐藏拦截、无 JS 可读性、Sitemap、JSON-LD、llms.txt 与 WebMCP 共 28 项。"
                  : "Probes 28 real signals across crawl rules, live AI Assistants fetch, Cloudflare managed robots.txt, zero-JS reading, sitemap, Schema, llms.txt & WebMCP.",
              },
              {
                num: "02",
                title: isZh ? "输入竞品同屏 PK" : "Compare with competitors",
                desc: isZh
                  ? "直接对照同行得分，一眼看清哪些关键项对手已配齐而你缺失。"
                  : "Benchmark against rivals side by side and spot the exact checks they pass that you miss.",
              },
              {
                num: "03",
                title: isZh ? "一键修复 & 分享链接" : "Fix & share permanently",
                desc: isZh
                  ? "生成永久报告链接发给团队，或直接把修复 Prompt 粘贴给 Cursor / Claude Code。"
                  : "Share a permanent ?domain= report link or hand the generated fix prompt straight to Cursor.",
              },
            ].map((item) => (
              <div
                key={item.num}
                className="rounded-2xl border border-gray-200 bg-white p-5 space-y-1.5"
              >
                <span className="text-xs font-mono text-gray-400">{item.num}</span>
                <h3 className="text-sm font-bold text-gray-900">{item.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          3. 已测站点库视图（独立标签页，不再和报告抢焦点）
          ═══════════════════════════════════════════════════════════════════════ */}
      {view === "directory" && (
        <section className="space-y-8">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-gray-100">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {isZh ? "已测站点公开目录" : "Public audited sites directory"}
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  {isZh
                    ? `共收录 ${totalScans} 次检测，平均分 ${insights.avgScore}%，Grade A 占比 ${insights.gradeARate}%。点击任意站点直达完整报告。`
                    : `${totalScans} audits indexed · Avg ${insights.avgScore}% · ${insights.gradeARate}% Grade A. Click any site to open its report.`}
                </p>
              </div>
              <div className="flex gap-2 sm:w-72">
                <input
                  type="text"
                  value={publicSearchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPublicSearchQuery(val);
                    refreshDashboard(val);
                  }}
                  placeholder={isZh ? "搜索域名..." : "Filter domains..."}
                  className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-gray-900 focus:outline-none"
                />
                {publicSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setPublicSearchQuery("");
                      refreshDashboard("");
                    }}
                    className="rounded-xl border border-gray-200 px-2.5 py-2 text-xs text-gray-500 hover:text-gray-900 cursor-pointer"
                  >
                    {isZh ? "清空" : "Clear"}
                  </button>
                )}
              </div>
            </div>

            {recentScans.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {recentScans.map((r, idx) => (
                  <div
                    key={`${r.domain}-${idx}`}
                    className="rounded-xl border border-gray-200 p-3.5 flex items-center justify-between gap-2 hover:border-gray-400 transition-colors"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => runPrimaryAudit(r.domain, true)}
                        className="font-medium text-sm text-gray-900 hover:text-emerald-700 truncate block text-left cursor-pointer"
                      >
                        {r.domain}
                      </button>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {typeof r.failed_count === "number"
                          ? isZh
                            ? `${r.failed_count} 项待修复`
                            : `${r.failed_count} missed`
                          : isZh
                          ? "公开记录"
                          : "Public"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-none">
                      <span className={`text-sm font-bold ${scoreColorClass(r.score)}`}>
                        {r.score}%
                      </span>
                      <button
                        type="button"
                        onClick={() => runPrimaryAudit(r.domain, true)}
                        className="text-xs text-gray-500 hover:text-gray-900 underline underline-offset-4 cursor-pointer"
                      >
                        {isZh ? "查看" : "Open"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500 space-y-3">
                <p>
                  {isZh
                    ? `未搜到「${publicSearchQuery}」的公开记录。`
                    : `No public record for "${publicSearchQuery}" yet.`}
                </p>
                {publicSearchQuery && (
                  <button
                    type="button"
                    onClick={() => runPrimaryAudit(publicSearchQuery, false)}
                    className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 cursor-pointer"
                  >
                    {isZh ? `立即检测 ${publicSearchQuery}` : `Audit ${publicSearchQuery} now`}
                  </button>
                )}
              </div>
            )}

            {/* Top 6 高频失分原因 */}
            {insights.topFailedChecks.length > 0 && (
              <div className="pt-6 border-t border-gray-100 space-y-3">
                <h3 className="text-sm font-bold text-gray-900">
                  {isZh ? "独立站最常见的 6 项失分原因" : "Top 6 most common missing checks"}
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {insights.topFailedChecks.map((item, idx) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-gray-100 bg-gray-50/70 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-gray-900">
                          {idx + 1}. {item.title[lang]}
                        </span>
                        <span className="font-mono text-gray-500 whitespace-nowrap">
                          {item.failRatePct}% {isZh ? "未通过" : "fail"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gray-800"
                          style={{ width: `${Math.max(12, item.failRatePct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          4. 7 关互动模拟器（极简白底重绘）
          ═══════════════════════════════════════════════════════════════════════ */}
      {view === "sandbox" && (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-emerald-700 mb-1">
                {isZh
                  ? `互动沙盒 · 已应用 ${sandboxClearedCount} / 7 项改造`
                  : `Interactive Sandbox · ${sandboxClearedCount} / 7 applied`}
              </p>
              <h2 className="text-xl md:text-2xl font-bold text-gray-900">
                {isZh
                  ? "把一个 30 分的纯前端网站改造到 100 分"
                  : "Upgrade a 30% SPA site to 100%"}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {isZh
                  ? "勾选下方 7 项改造动作，看每一项对分值的影响。总分只算核心检查（满分 83，折算成 100），最后两张卡里的实验标准不计入总分。"
                  : "Toggle each fix to see how it moves the score. The score counts core checks only (83 points, scaled to 100); the experimental standards in the last two cards are not counted."}
              </p>
            </div>

            <div className="flex items-center gap-4 flex-none">
              <div className="text-right">
                <p className={`text-4xl font-bold tracking-tight ${scoreColorClass(sandboxEarned)}`}>
                  {sandboxEarned}%
                </p>
                <p className="text-xs text-gray-500">Grade {sandboxGradeInfo.grade}</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSandboxChecked({
                      robots_signal: true,
                      ssr_no_js: true,
                      sitemap_404: true,
                      jsonld_graph: true,
                      commercial_trust: true,
                      llms_markdown: true,
                      webmcp_card: true,
                    })
                  }
                  className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800 cursor-pointer"
                >
                  {isZh ? "全部勾选" : "Apply all"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSandboxChecked({
                      robots_signal: false,
                      ssr_no_js: false,
                      sitemap_404: false,
                      jsonld_graph: false,
                      commercial_trust: false,
                      llms_markdown: false,
                      webmcp_card: false,
                    })
                  }
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  {isZh ? "重置" : "Reset"}
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-3.5 md:grid-cols-2">
            {SANDBOX_UPGRADES.map((item) => {
              const active = Boolean(sandboxChecked[item.id]);
              return (
                <div
                  key={item.id}
                  onClick={() =>
                    setSandboxChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                    active
                      ? "border-emerald-300 bg-emerald-50/40"
                      : "border-gray-200 bg-white hover:border-gray-400"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold flex-none ${
                          active
                            ? "bg-emerald-600 text-white"
                            : "border border-gray-300 text-gray-500"
                        }`}
                      >
                        {active ? "✓" : item.level}
                      </span>
                      <span className="font-semibold text-sm text-gray-900">
                        {item.title[lang]}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${
                        active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {item.pts > 0 ? `+${item.pts}` : isZh ? "实验项" : "Experimental"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2.5 pl-7">{item.symptom[lang]}</p>
                  <pre className="rounded-lg bg-gray-900 text-gray-100 p-2.5 text-[11px] overflow-x-auto font-mono leading-relaxed">
                    {item.fixCode}
                  </pre>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
