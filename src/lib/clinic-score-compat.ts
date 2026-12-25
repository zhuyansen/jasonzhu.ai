/**
 * 急诊室新旧算法的分数怎么放到一起（接口 /api/ai-readiness 用）。
 *
 * 2026-12-25 起的记录，报告里 scoringVersion = 2：总分只算核心检查，没测出来的不计，训练类爬虫挡不挡不扣分。
 * 之前的记录存的是 7 关 28 项直接相加的总分，报告里另有一个「核心分」。旧核心分和新总分也不是一回事：
 * 旧算法把被拒的测试请求、被挡的训练爬虫都算成没通过。所以：
 * - 「较上次涨了几分」只在两次都是新算法时才算（previousScoreForDelta）；
 * - 列表、均分、百分位先只用新算法的记录，攒够 MIN_CURRENT_ROWS 条之前，用旧核心分垫一下（pickSample）。
 *
 * 这个文件不引任何模块：接口和 node --test 都能直接 import。
 */

/** 库里一行记录里和分数有关的三项：score 列，以及从 results 里取出来的 scoringVersion、coreScore */
export interface ScoreRow {
  score?: unknown;
  scoring_version?: unknown;
  legacy_core?: unknown;
}

/** 新算法的记录攒到这个数，统计就不再掺旧记录 */
export const MIN_CURRENT_ROWS = 10;

/** PostgREST 的列写法：从 results（jsonb）里取出算法版本和旧核心分 */
export const SCORE_VERSION_COLUMNS = "scoring_version:results->scoringVersion, legacy_core:results->coreScore";

/** PostgREST 的列写法：从 results 里取出这份报告没测出来的检查（标杆榜算三组百分比时要扣掉） */
export const UNTESTED_KEYS_COLUMN = "untested_keys:results->untestedKeys";

/** 一行记录里没测出来的检查。旧记录没有这一项，或者存的不是数组，都当成没有 */
export function untestedKeysOf(row: { untested_keys?: unknown }): string[] {
  return Array.isArray(row.untested_keys)
    ? row.untested_keys.filter((key): key is string => typeof key === "string")
    : [];
}

export function isCurrentScoring(row: ScoreRow): boolean {
  return row.scoring_version === 2 && typeof row.score === "number";
}

/** 上一次的分数，只在它也是新算法时返回：不显示一个只是算法变了造成的涨跌 */
export function previousScoreForDelta(row: ScoreRow): number | null {
  return isCurrentScoring(row) ? (row.score as number) : null;
}

/** 列表里显示的分数：新记录用 score，旧记录用当时的核心分；更早的报告没有核心分，返回 null（不列） */
export function comparableScore(row: ScoreRow): number | null {
  if (isCurrentScoring(row)) return row.score as number;
  if (typeof row.score !== "number") return null;
  return typeof row.legacy_core === "number" ? row.legacy_core : null;
}

/** 算均分、百分位、最常见失分项用哪些记录：新算法的够数就只用它们，不够就全用 */
export function pickSample<T extends ScoreRow>(rows: T[]): T[] {
  const current = rows.filter(isCurrentScoring);
  return current.length >= MIN_CURRENT_ROWS ? current : rows;
}
