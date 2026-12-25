#!/usr/bin/env node
/**
 * Top 100 AI SaaS & Dev Tools AI Readiness Index Runner (0 LLM cost).
 * Reuses src/lib/ai-readiness-scanner.ts directly via Node 25 native TypeScript stripping.
 *
 * Usage:
 *   node ops/geo/indexes/ai-readiness-100/run_readiness_100.mjs \
 *     --config ops/geo/indexes/ai-readiness-100/sites.json \
 *     --issue 2026-11 \
 *     --concurrency 8 \
 *     --out-json src/data/indexes/ai-readiness-100-2026-11.json \
 *     --out-csv ops/geo/indexes/ai-readiness-100/ai-readiness-100-2026-11.csv
 *
 * 不给 --issue 就用当前北京时间的年月，--out-json / --out-csv 不给就按期数命名；--latest-json 再写一份给页面 import
 * （/geo 和 /geo/ai-readiness-100 读 src/data/indexes/ai-readiness-100-latest.json）。--history-json 往往期文件里加一期，
 * --public-csv 再写一份页面上「下载 CSV」那个文件。测到的站不到九成（--min-ok 可改）就以 2 退出、不写文件。
 * 2027-01 起由 .github/workflows/ai-visibility-monthly.yml 每月最后一天自动跑；手动跑一期的完整命令：
 *   node ops/geo/indexes/ai-readiness-100/run_readiness_100.mjs --latest-json src/data/indexes/ai-readiness-100-latest.json \
 *     --history-json src/data/indexes/ai-readiness-100-history.json --public-csv public/data/ai-visibility/ai-readiness-100.csv
 * 检查项数从体检程序的 CHECK_CATALOG 里数（2026-12 起 28 项 = 24 核心 + 4 实验；11 月那期是 26 = 22 + 4，分数不能直接比）。
 *
 * 2027-01 那期起体检程序换了算法（scoringVersion 2，2026-12-25 改）：总分只算 24 项核心检查；没测出来的项不计分；
 * 训练类爬虫挡不挡不扣分；robots.txt 把 AI 搜索的检索爬虫全挡住时后面各关不计分。所以 2027-01 起的总分和之前两期不能直接比，
 * 「核心均分」一列口径接近。拒绝跑榜机器请求的站（以前给一个只反映被拒的低分）现在体检直接报「没测出来」：
 * 这里记成 status "error" + unreadable: true，不给分、不排名，照样列进「读不到页面」，并算进「测到的站」。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runAiReadinessScan, CHECK_CATALOG } from "../../../../src/lib/ai-readiness-scanner.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// 检查项数以体检程序为准（以前写死 26 / 22 / 4，体检加到 28 项后就对不上了）
const CHECK_TOTAL = Object.keys(CHECK_CATALOG).length;
const CHECK_EXPERIMENTAL = Object.values(CHECK_CATALOG).filter((c) => c.experimental).length;

/** { en, zh } 文案里的 {checks} {core} {experimental} 换成这一期的检查项数 */
export function fillCounts(text, total = CHECK_TOTAL, experimental = CHECK_EXPERIMENTAL) {
  const fill = (s) =>
    String(s ?? "")
      .replaceAll("{checks}", String(total))
      .replaceAll("{core}", String(total - experimental))
      .replaceAll("{experimental}", String(experimental));
  return Object.fromEntries(Object.entries(text ?? {}).map(([k, v]) => [k, fill(v)]));
}
const REPO_ROOT = path.resolve(__dirname, "../../../..");

function parseArgs(argv) {
  const args = {
    config: "ops/geo/indexes/ai-readiness-100/sites.json",
    issue: new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 7),
    concurrency: 8,
    limit: 0,
    outJson: "",
    outCsv: "",
    latestJson: "",
    historyJson: "",
    publicCsv: "",
    minOk: 0,
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === "--config" && v) { args.config = v; i++; }
    else if (k === "--issue" && v) { args.issue = v; i++; }
    else if (k === "--concurrency" && v) { args.concurrency = Math.max(1, Number(v) || 8); i++; }
    else if (k === "--limit" && v) { args.limit = Math.max(0, Number(v) || 0); i++; }
    else if (k === "--out-json" && v) { args.outJson = v; i++; }
    else if (k === "--out-csv" && v) { args.outCsv = v; i++; }
    else if (k === "--latest-json" && v) { args.latestJson = v; i++; }
    else if (k === "--history-json" && v) { args.historyJson = v; i++; }
    else if (k === "--public-csv" && v) { args.publicCsv = v; i++; }
    else if (k === "--min-ok" && v) { args.minOk = Math.max(0, Number(v) || 0); i++; }
  }
  args.outJson ||= `src/data/indexes/ai-readiness-100-${args.issue}.json`;
  args.outCsv ||= `ops/geo/indexes/ai-readiness-100/ai-readiness-100-${args.issue}.csv`;
  return args;
}

function getCheckStatus(report, key) {
  for (const cat of report.categories || []) {
    for (const chk of cat.checks || []) {
      if (chk.key === key) return chk.status;
    }
  }
  return "failed";
}

function getCatScore(report, key) {
  const cat = (report.categories || []).find((c) => c.key === key);
  return cat ? cat.earned : 0;
}

async function scanOneWithRetry(site, idx, total) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const report = await Promise.race([
        runAiReadinessScan(site.domain),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Global site scan timeout (28s)")), 28_000)
        ),
      ]);
      const allChecks = report.categories.flatMap((c) => c.checks);
      const passedCount = allChecks.filter((c) => c.status === "passed").length;
      const partialCount = allChecks.filter((c) => c.status === "partial").length;
      const failedCount = allChecks.filter((c) => c.status === "failed").length;

      const aiCrawlersStatus = getCheckStatus(report, "crawl_permission.ai_crawlers");
      const botDetectionStatus = getCheckStatus(report, "crawl_permission.bot_detection");
      const noJsStatus = getCheckStatus(report, "readability.no_js");
      const jsonLdStatus = getCheckStatus(report, "structured_meaning.json_ld");
      const llmsStatus = getCheckStatus(report, "agent_native.llms_txt");
      const mdNegStatus = getCheckStatus(report, "agent_native.markdown_negotiation");
      const webmcpStatus = getCheckStatus(report, "agent_interaction.webmcp_tools");
      const mcpCardStatus = getCheckStatus(report, "agent_interaction.mcp_server_card");

      const row = {
        name: site.name,
        domain: report.domain || site.domain,
        category: site.category,
        x: site.x || "",
        status: "ok",
        score: report.score,
        core_score: report.coreScore ?? report.score,
        core_earned: report.coreEarned ?? 0,
        core_max: report.coreMax ?? 83,
        experimental_earned: report.experimentalEarned ?? 0,
        experimental_max: report.experimentalMax ?? 17,
        grade: report.grade,
        passed_checks: passedCount,
        partial_checks: partialCount,
        failed_checks: failedCount,
        failed_keys: report.failedKeys || [],
        categories: {
          crawl_permission: getCatScore(report, "crawl_permission"),
          readability: getCatScore(report, "readability"),
          findability: getCatScore(report, "findability"),
          structured_meaning: getCatScore(report, "structured_meaning"),
          commercial_legibility: getCatScore(report, "commercial_legibility"),
          agent_native: getCatScore(report, "agent_native"),
          agent_interaction: getCatScore(report, "agent_interaction"),
        },
        signals: {
          ai_crawlers: aiCrawlersStatus,
          bot_detection: botDetectionStatus,
          no_js: noJsStatus,
          json_ld: jsonLdStatus,
          llms_txt: llmsStatus,
          markdown_negotiation: mdNegStatus,
          webmcp_tools: webmcpStatus,
          mcp_server_card: mcpCardStatus,
        },
      };
      console.error(
        `[${String(idx + 1).padStart(3)}/${total}] ${row.domain.padEnd(24)} total=${String(row.score).padStart(3)} core=${String(row.core_score).padStart(3)} exp=${String(row.experimental_earned).padStart(2)}/17 (${row.grade}) bots=${aiCrawlersStatus} llms=${llmsStatus} webmcp=${webmcpStatus}`
      );
      return row;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      if (attempt === 1) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  // 「没测出来」= 网站回了话，但拒绝了跑榜机器的请求（验证页或 403）。和超时、连不上分开记
  const unreadable = String(lastErr || "").includes("没测出来");
  console.error(`[${String(idx + 1).padStart(3)}/${total}] ${site.domain.padEnd(24)} ${unreadable ? "UNREADABLE" : "FAILED"}: ${lastErr}`);
  return {
    name: site.name,
    domain: site.domain,
    category: site.category,
    x: site.x || "",
    status: "error",
    ...(unreadable ? { unreadable: true } : {}),
    error: lastErr || "Scan failed",
    score: 0,
    core_score: 0,
    core_earned: 0,
    core_max: 83,
    experimental_earned: 0,
    experimental_max: 17,
    grade: "F",
    passed_checks: 0,
    partial_checks: 0,
    failed_checks: 26,
    failed_keys: [],
    categories: {
      crawl_permission: 0,
      readability: 0,
      findability: 0,
      structured_meaning: 0,
      commercial_legibility: 0,
      agent_native: 0,
      agent_interaction: 0,
    },
    signals: {
      ai_crawlers: "failed",
      bot_detection: "failed",
      no_js: "failed",
      json_ld: "failed",
      llms_txt: "failed",
      markdown_negotiation: "failed",
      webmcp_tools: "failed",
      mcp_server_card: "failed",
    },
  };
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await fn(items[idx], idx, items.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

function csvEscape(val) {
  const s = String(val ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 往期文件里的一期：页面「往期」表要用的汇总数和这期 CSV 的存档地址 */
/**
 * 跑榜的机器整站读不到的站：防火墙拦截 + 不带 JS 读不到正文 + 标题和 meta 都读不到（拿到的是验证页或 403），
 * 分数只反映「被拦」。在本地电脑上跑的 11、12 月是同样 9 个站；在 GitHub 的云服务器上跑多出 futurepedia.io、mcp.so
 * （它们只拦云服务器 IP，2026-12-05 试跑对比）。页面把这些站列出来、表格里标「读不到页面」。
 */
export function unreadableDomains(rows) {
  return rows
    .filter(
      (r) =>
        // 新算法：体检直接报「没测出来」，这里标了 unreadable
        r.unreadable === true ||
        // 旧算法（2026-12 及之前）：照样出了一个低分，靠这几个信号认出来
        (r.status === "ok" &&
          r.signals?.bot_detection === "failed" &&
          r.signals?.no_js === "failed" &&
          ["readability.meta_tags", "readability.headings"].every((k) => (r.failed_keys || []).includes(k)))
    )
    .map((r) => r.domain)
    .sort();
}

/** 测到的站 = 出了分的 + 回了话但拒绝我们的（读不到页面）。超时、连不上的不算 */
export function reachedCount(rows) {
  return rows.filter((r) => r.status === "ok" || r.unreadable === true).length;
}

/**
 * 这一期能不能发布。两道线都要过：
 * - 测到的站（出分的 + 拒绝跑榜机器的）不少于九成：不到说明跑的机器网络有问题；
 * - 出了分的站不少于七成：再少就是跑榜的机器被大面积挡在外面，剩下几个站排不成榜。
 * 12 月那期：本地 91 个出分、9 个被拒；GitHub 云服务器上 89 个出分、11 个被拒，都能发。
 */
export function publishable(rows, total, minReached = Math.ceil(total * 0.9), minScored = Math.ceil(total * 0.7)) {
  const scored = rows.filter((r) => r.status === "ok").length;
  const reached = reachedCount(rows);
  if (reached < minReached) {
    return { ok: false, scored, reached, reason: `只测到 ${reached}/${total} 个站（其中 ${scored} 个出了分），至少要测到 ${minReached} 个才发布` };
  }
  if (scored < minScored) {
    return { ok: false, scored, reached, reason: `${total} 个站里只有 ${scored} 个出了分（${reached - scored} 个拒绝了跑榜的机器），至少要 ${minScored} 个出分才发布` };
  }
  return { ok: true, scored, reached, reason: "" };
}

/**
 * 排名：只给出了分的站排，按总分、核心分、通过项数、域名排。
 * 没出分的站（拒绝跑榜机器的、超时的）排在后面，rank 是 null：不给名次。
 * unreadable 从全部行里找，不只在出了分的行里找（新算法下被拒的站本来就没有分）。
 */
export function finalizeRows(rows) {
  const sorted = [...rows].sort((a, b) => {
    if (a.status !== b.status) return a.status === "ok" ? -1 : 1;
    return (
      b.score - a.score ||
      b.core_score - a.core_score ||
      b.passed_checks - a.passed_checks ||
      a.domain.localeCompare(b.domain)
    );
  });
  let next = 0;
  const ranked = sorted.map((r) => ({ rank: r.status === "ok" ? ++next : null, ...r }));
  return { ranked, okRows: sorted.filter((r) => r.status === "ok"), unreadable: unreadableDomains(sorted) };
}

/** 在哪跑的：GitHub Actions 上是 github（云服务器 IP），否则 local（2026-11、12 两期是 Jason 的电脑，住宅网络） */
export const VANTAGE = process.env.GITHUB_ACTIONS === "true" ? "github" : "local";

export function historyEntry(report) {
  const m = report.methodology;
  const s = report.summary;
  return {
    issue: report.issue,
    date: report.date,
    checks_total: m.checks_total,
    core_checks: m.core_checks,
    experimental_checks: m.experimental_checks,
    /** 1 = 7 关 28 项直接相加（2026-12 及之前）；2 = 只算核心检查的新算法 */
    scoring_version: m.scoring_version ?? 1,
    sites_ok: m.total_sites_ok,
    avg_score: s.avg_score,
    avg_core_score: s.avg_core_score,
    grade_a_count: s.grade_a_count,
    llms_txt_passed_pct: s.llms_txt_passed_pct,
    ai_crawlers_blocked_pct: s.ai_crawlers_blocked_pct,
    vantage: m.vantage ?? "local",
    unreadable_domains: s.unreadable_domains ?? [],
    csv: `https://github.com/zhuyansen/jasonzhu.ai/blob/main/ops/geo/indexes/ai-readiness-100/ai-readiness-100-${report.issue}.csv`,
  };
}

/** 把这一期写进往期文件：同一期重跑就替换，按期数排序 */
export function upsertHistory(file, report) {
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { slug: report.slug, issues: [] };
  const issues = (data.issues || []).filter((i) => i.issue !== report.issue).concat(historyEntry(report));
  data.issues = issues.sort((a, b) => a.issue.localeCompare(b.issue));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cfgPath = path.resolve(REPO_ROOT, args.config);
  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  const sites = args.limit > 0 ? cfg.sites.slice(0, args.limit) : cfg.sites;

  const startedAt = Date.now();
  console.error(`Scanning ${sites.length} sites with concurrency=${args.concurrency} (0 LLM cost)...`);
  const rows = await runPool(sites, args.concurrency, scanOneWithRetry);

  // 测到的站不到九成、或出了分的站不到七成，就不发布：以 2 退出、一个文件都不写，线上保留上一期。
  // 和 AI 推荐月榜（leaderboard_build.py）同一个约定，月榜工作流按退出码 2 记成「没发布」并发告警
  const verdict = publishable(rows, sites.length, args.minOk || undefined);
  if (!verdict.ok) {
    console.error(`${verdict.reason}；这一期不写文件`);
    process.exit(2);
  }
  const { ranked, okRows, unreadable } = finalizeRows(rows);
  const n = okRows.length || 1;

  const avgTotal = Number((okRows.reduce((s, r) => s + r.score, 0) / n).toFixed(1));
  const avgCore = Number((okRows.reduce((s, r) => s + r.core_score, 0) / n).toFixed(1));
  const avgExp = Number((okRows.reduce((s, r) => s + r.experimental_earned, 0) / n).toFixed(1));
  const gradeACount = okRows.filter((r) => r.score >= 85).length;

  const pct = (count) => Number(((count / n) * 100).toFixed(1));
  const signalStats = {
    ai_crawlers_blocked_count: okRows.filter((r) => r.signals.ai_crawlers === "failed").length,
    ai_crawlers_partial_count: okRows.filter((r) => r.signals.ai_crawlers === "partial").length,
    waf_blocked_count: okRows.filter((r) => r.signals.bot_detection === "failed").length,
    no_js_failed_count: okRows.filter((r) => r.signals.no_js === "failed").length,
    json_ld_passed_count: okRows.filter((r) => r.signals.json_ld === "passed").length,
    llms_txt_passed_count: okRows.filter((r) => r.signals.llms_txt === "passed").length,
    markdown_neg_passed_count: okRows.filter((r) => r.signals.markdown_negotiation === "passed").length,
    webmcp_passed_count: okRows.filter((r) => r.signals.webmcp_tools === "passed").length,
    mcp_card_passed_count: okRows.filter((r) => r.signals.mcp_server_card === "passed").length,
  };

  // Top failed checks across okRows
  const failCounter = {};
  for (const r of okRows) {
    for (const k of r.failed_keys) {
      failCounter[k] = (failCounter[k] || 0) + 1;
    }
  }
  const topFailedChecks = Object.entries(failCounter)
    .map(([key, count]) => {
      const meta = CHECK_CATALOG[key];
      return {
        key,
        level: meta?.level ?? 0,
        max_score: meta?.maxScore ?? 0,
        title: meta?.title ?? { en: key, zh: key },
        fail_count: count,
        fail_pct: pct(count),
      };
    })
    .sort((a, b) => b.fail_count - a.fail_count || b.max_score - a.max_score)
    .slice(0, 10);

  // Per-category summary
  const categorySummary = cfg.categories.map((cat) => {
    const sub = okRows.filter((r) => r.category === cat.id);
    const sn = sub.length || 1;
    const topSite = [...sub].sort((a, b) => b.score - a.score || b.core_score - a.core_score)[0];
    return {
      id: cat.id,
      label: cat.label,
      count: sub.length,
      avg_score: Number((sub.reduce((s, r) => s + r.score, 0) / sn).toFixed(1)),
      avg_core_score: Number((sub.reduce((s, r) => s + r.core_score, 0) / sn).toFixed(1)),
      llms_txt_pct: Number(((sub.filter((r) => r.signals.llms_txt === "passed").length / sn) * 100).toFixed(1)),
      ai_bots_blocked_pct: Number(((sub.filter((r) => r.signals.ai_crawlers === "failed").length / sn) * 100).toFixed(1)),
      top_domain: topSite?.domain ?? "",
      top_score: topSite?.score ?? 0,
    };
  });

  const now = new Date();
  const cstDate = new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);

  const report = {
    slug: cfg.slug,
    issue: args.issue,
    date: cstDate,
    title: cfg.title,
    // sites.json 里的 {checks} {core} {experimental} 按这一期实际跑的检查项数填（急诊室加了检查项，副标题跟着变）
    subtitle: fillCounts(cfg.subtitle),
    methodology: {
      total_sites_attempted: sites.length,
      total_sites_ok: okRows.length,
      errors: rows.length - okRows.length,
      checks_total: CHECK_TOTAL,
      core_checks: CHECK_TOTAL - CHECK_EXPERIMENTAL,
      experimental_checks: CHECK_EXPERIMENTAL,
      scoring_version: 2,
      elapsed_sec: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
      llm_cost_usd: 0,
      vantage: VANTAGE,
    },
    summary: {
      avg_score: avgTotal,
      avg_core_score: avgCore,
      avg_experimental: avgExp,
      grade_a_count: gradeACount,
      grade_a_pct: pct(gradeACount),
      ai_crawlers_blocked_pct: pct(signalStats.ai_crawlers_blocked_count),
      waf_blocked_pct: pct(signalStats.waf_blocked_count),
      no_js_failed_pct: pct(signalStats.no_js_failed_count),
      json_ld_passed_pct: pct(signalStats.json_ld_passed_count),
      llms_txt_passed_pct: pct(signalStats.llms_txt_passed_count),
      markdown_neg_passed_pct: pct(signalStats.markdown_neg_passed_count),
      webmcp_passed_pct: pct(signalStats.webmcp_passed_count),
      mcp_card_passed_pct: pct(signalStats.mcp_card_passed_count),
      unreadable_domains: unreadable,
      counts: signalStats,
    },
    categories: categorySummary,
    top_failed_checks: topFailedChecks,
    rankings: ranked,
  };

  const outJsonPath = path.resolve(REPO_ROOT, args.outJson);
  fs.mkdirSync(path.dirname(outJsonPath), { recursive: true });
  fs.writeFileSync(outJsonPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  if (args.latestJson) {
    const latestPath = path.resolve(REPO_ROOT, args.latestJson);
    fs.mkdirSync(path.dirname(latestPath), { recursive: true });
    fs.writeFileSync(latestPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  }
  if (args.historyJson) upsertHistory(path.resolve(REPO_ROOT, args.historyJson), report);

  const outCsvPath = path.resolve(REPO_ROOT, args.outCsv);
  fs.mkdirSync(path.dirname(outCsvPath), { recursive: true });
  const headers = [
    "rank", "name", "domain", "category", "status", "total_score", "core_score",
    "experimental_earned", "grade", "passed_checks", "partial_checks", "failed_checks",
    "crawl_permission", "readability", "findability", "structured_meaning",
    "commercial_legibility", "agent_native", "agent_interaction",
    "ai_crawlers", "bot_detection", "no_js", "json_ld", "llms_txt",
    "markdown_negotiation", "webmcp_tools", "mcp_server_card"
  ];
  const csvLines = [headers.join(",")];
  for (const r of ranked) {
    // 没出分的站（拒绝跑榜机器的、超时的）：名次、分数、等级、各项结果都留空，status 写 unreadable 或 error
    if (r.status !== "ok") {
      csvLines.push(
        ["", r.name, r.domain, r.category, r.unreadable ? "unreadable" : "error", ...Array(headers.length - 5).fill("")].map(csvEscape).join(",")
      );
      continue;
    }
    csvLines.push([
      r.rank, r.name, r.domain, r.category, r.status, r.score, r.core_score,
      r.experimental_earned, r.grade, r.passed_checks, r.partial_checks, r.failed_checks,
      r.categories.crawl_permission, r.categories.readability, r.categories.findability,
      r.categories.structured_meaning, r.categories.commercial_legibility,
      r.categories.agent_native, r.categories.agent_interaction,
      r.signals.ai_crawlers, r.signals.bot_detection, r.signals.no_js, r.signals.json_ld,
      r.signals.llms_txt, r.signals.markdown_negotiation, r.signals.webmcp_tools,
      r.signals.mcp_server_card
    ].map(csvEscape).join(","));
  }
  fs.writeFileSync(outCsvPath, csvLines.join("\n") + "\n", "utf8");
  if (args.publicCsv) {
    const publicPath = path.resolve(REPO_ROOT, args.publicCsv);
    fs.mkdirSync(path.dirname(publicPath), { recursive: true });
    fs.writeFileSync(publicPath, csvLines.join("\n") + "\n", "utf8");
  }

  console.log(`\n=== ${cfg.slug} (${args.issue}) ===`);
  console.log(`Scanned: ${okRows.length}/${sites.length} OK in ${report.methodology.elapsed_sec}s (LLM cost: $0.00)`);
  console.log(`Avg Total: ${avgTotal}/100 | Avg Core: ${avgCore}/100 | Grade A (>=85): ${gradeACount}/${okRows.length} (${pct(gradeACount)}%)`);
  console.log(`llms.txt: ${signalStats.llms_txt_passed_count} (${pct(signalStats.llms_txt_passed_count)}%) | WebMCP: ${signalStats.webmcp_passed_count} (${pct(signalStats.webmcp_passed_count)}%) | MCP Card: ${signalStats.mcp_card_passed_count} (${pct(signalStats.mcp_card_passed_count)}%)`);
  console.log(`AI Bots Blocked: ${signalStats.ai_crawlers_blocked_count} (${pct(signalStats.ai_crawlers_blocked_count)}%) | WAF Blocked: ${signalStats.waf_blocked_count} (${pct(signalStats.waf_blocked_count)}%) | No-JS Fail: ${signalStats.no_js_failed_count} (${pct(signalStats.no_js_failed_count)}%)`);
  console.log("\nTop 15:");
  for (const r of ranked.slice(0, 15)) {
    console.log(`  #${String(r.rank).padStart(2)} ${r.name.padEnd(22)} ${r.domain.padEnd(24)} total=${String(r.score).padStart(3)} core=${String(r.core_score).padStart(3)} exp=${String(r.experimental_earned).padStart(2)}/17 (${r.grade})`);
  }
  console.log("\nBottom 10 (OK scans):");
  const okRanked = ranked.filter((r) => r.status === "ok");
  for (const r of okRanked.slice(-10)) {
    console.log(`  #${String(r.rank).padStart(2)} ${r.name.padEnd(22)} ${r.domain.padEnd(24)} total=${String(r.score).padStart(3)} core=${String(r.core_score).padStart(3)} bots=${r.signals.ai_crawlers} waf=${r.signals.bot_detection} nojs=${r.signals.no_js}`);
  }
}

// 直接运行才开跑；被别的脚本 import（比如只用 upsertHistory 补往期文件）时不扫描
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
