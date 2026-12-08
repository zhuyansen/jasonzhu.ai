import { CHECK_CATALOG } from "@/lib/ai-readiness-scanner";
import readinessHistory from "@/data/indexes/ai-readiness-100-history.json";

/**
 * 检查项数，页面文案别写死（12-02 急诊室从 26 项加到 28 项，全站写着「26 项」的地方都没跟着变）。
 * 只在服务端组件里引：扫描器很大，进了客户端组件会整个打进浏览器包。客户端组件从页面把数字传进去。
 */

/** 急诊室（/go-global/ai-readiness）现在跑几项检查，其中几项是实验标准 */
export const CLINIC_CHECKS = Object.keys(CHECK_CATALOG).length;
export const CLINIC_EXPERIMENTAL_CHECKS = Object.values(CHECK_CATALOG).filter((c) => c.experimental).length;

/** 可读性月榜最新一期（往期文件的最后一期）：期数、这一期跑了几项检查。月榜卡片上的说明用它 */
const latestReadiness = readinessHistory.issues[readinessHistory.issues.length - 1];
export const READINESS_LATEST = { issue: latestReadiness.issue, checks: latestReadiness.checks_total };
