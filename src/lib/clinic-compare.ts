/**
 * 急诊室页面上几处「拿两份报告比」「把一份报告说成一句话」的算法（页面和页内的 Agent 工具共用）。
 *
 * 2026-12-25 起检查多了一种结果「没测出来」（status: "untested"，不计分）。它既不是通过也不是没通过：
 * - 三组百分比的分母要扣掉没测出来的项，不然测不到的项会被看成失分；
 * - 和对手比的时候，任何一边没测出来的项不算差距；
 * - 告诉 Agent 的「问题」只列测到了、没通过的项；
 * - 「全部通过」只能说测到的那些项。
 */
import { CHECK_CATALOG, type CheckResult, type ScanReport } from "./ai-readiness-scanner.ts";

/** 页面上的三组，各由哪几关组成 */
const PILLARS = {
  reachReadPct: ["crawl_permission", "readability"],
  searchSchemaPct: ["findability", "structured_meaning"],
  trustAgentPct: ["commercial_legibility", "agent_native", "agent_interaction"],
} as const;

type PillarKey = keyof typeof PILLARS;

export type PillarPercentages = Record<PillarKey, number | null>;

const categoryOf = (key: string) => key.split(".")[0];

/** 每一关的满分，从检查清单里加出来 */
const CATEGORY_MAX: Record<string, number> = {};
for (const item of Object.values(CHECK_CATALOG)) {
  const category = categoryOf(item.key);
  CATEGORY_MAX[category] = (CATEGORY_MAX[category] ?? 0) + item.maxScore;
}

/**
 * 三组各拿到百分之几。没测出来的项从分母里扣掉；一组一项都没测到时没有百分比（null）。
 * breakdown 是每一关拿到的分，untestedKeys 是这份报告没测出来的检查。
 */
export function pillarPercentages(
  breakdown: Record<string, number>,
  untestedKeys: readonly string[] = [],
): PillarPercentages {
  const untestedMax: Record<string, number> = {};
  for (const key of new Set(untestedKeys)) {
    const item = CHECK_CATALOG[key];
    if (!item) continue;
    const category = categoryOf(key);
    untestedMax[category] = (untestedMax[category] ?? 0) + item.maxScore;
  }
  const pct = (categories: readonly string[]) => {
    let earned = 0;
    let max = 0;
    for (const category of categories) {
      earned += breakdown[category] ?? 0;
      max += (CATEGORY_MAX[category] ?? 0) - (untestedMax[category] ?? 0);
    }
    return max > 0 ? Math.round((earned / max) * 100) : null;
  };
  return {
    reachReadPct: pct(PILLARS.reachReadPct),
    searchSchemaPct: pct(PILLARS.searchSchemaPct),
    trustAgentPct: pct(PILLARS.trustAgentPct),
  };
}

export interface PkGap {
  /** 对手通过了、我测到了却没通过 */
  trailingChecks: CheckResult[];
  /** 我通过了、对手测到了却没通过 */
  leadingChecks: CheckResult[];
  /** 有一边没测出来、所以没比的检查 */
  notCompared: string[];
}

const checksOf = (report: ScanReport) => report.categories.flatMap((c) => c.checks);

/** 两份报告逐项比。任何一边没测出来的项不算差距，单独列在 notCompared。 */
export function pkGap(mine: ScanReport, rival: ScanReport): PkGap {
  const myPassed = new Set(mine.passedKeys);
  const rivalPassed = new Set(rival.passedKeys);
  const myUntested = new Set(mine.untestedKeys ?? []);
  const rivalUntested = new Set(rival.untestedKeys ?? []);
  const skipped = (key: string) => myUntested.has(key) || rivalUntested.has(key);
  return {
    trailingChecks: checksOf(rival).filter(
      (chk) => chk.status === "passed" && !myPassed.has(chk.key) && !skipped(chk.key),
    ),
    leadingChecks: checksOf(mine).filter(
      (chk) => chk.status === "passed" && !rivalPassed.has(chk.key) && !skipped(chk.key),
    ),
    notCompared: [...new Set([...myUntested, ...rivalUntested])],
  };
}

export interface AgentIssues {
  passedChecks: number;
  totalChecks: number;
  /** 测到了、没通过，而且有实测证据的项（没解锁的报告里锁住的项没有证据） */
  topIssues: { key: string; status: CheckResult["status"]; detail: string }[];
  /** 我们的测试请求被拒或没回应的项：线索，不是问题 */
  untestedChecks: string[];
}

/** 页内 Agent 工具回给调用方的那几项 */
export function issuesForAgent(checks: readonly CheckResult[], limit = 5): AgentIssues {
  return {
    passedChecks: checks.filter((c) => c.status === "passed").length,
    totalChecks: checks.length,
    topIssues: checks
      .filter((c) => (c.status === "failed" || c.status === "partial") && c.detail)
      .slice(0, limit)
      .map((c) => ({ key: c.key, status: c.status, detail: c.detail })),
    untestedChecks: checks.filter((c) => c.status === "untested").map((c) => c.key),
  };
}

/** 没有待修复项时的那一行。total 是全部检查数，untested 是其中没测出来的。 */
export function allPassedLine(lang: "zh" | "en", total: number, untested: number): string {
  if (untested <= 0) {
    return lang === "zh"
      ? `${total} 项指标全部通过，无待修复缺口`
      : `All ${total} checks passed with zero missing signals`;
  }
  const tested = total - untested;
  return lang === "zh"
    ? `测到的 ${tested} 项全部通过；另有 ${untested} 项这次没测出来，不计分`
    : `All ${tested} checks that could be tested passed; ${untested} could not be tested this time and ${untested === 1 ? "is" : "are"} not scored`;
}
