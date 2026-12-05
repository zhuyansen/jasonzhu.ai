/**
 * AI 网站急诊室的邮箱门禁（2026-12-05 起）。
 *
 * 起因：上线 16 天 358 次体检、210 个域名，页底那个「14 天复测」邮箱框一个邮箱都没收到——
 * 所有修复指令在留邮箱之前已经给完了。
 *
 * 免费给：总分、等级、28 项每一项过没过、各关得分、竞品对比，以及最该先修的 5 项的实测证据和修复指令。
 * 留邮箱才给：其余失败项的实测证据和修复指令、合并好的一键修复 Prompt、发到邮箱的完整报告。
 * 失败项不超过 5 项的报告没有可锁的内容，不设门禁。
 *
 * 「最该先修」= 核心检查排在实验标准前面，同一类里按能补回的分数从高到低。
 * 只按分数排的话，一个 80 分的独立站免费拿到的会是 WebMCP（6 分）、MCP Server Card（4 分）这些页面上自己写着「选做」的实验项，
 * 真正影响被抓取和引用的价格可读性、Schema 反而被锁住——既没用，也像拿次要内容当诱饵。
 *
 * 裁剪在服务端做：没带有效解锁令牌的请求，接口返回的报告里就没有那些内容，不是前端盖一层
 *（手册 PDF 以前用过 ?unlocked=true 这种前端解锁，直链一传就没用了）。
 * 令牌 = "v1.<base64url(JSON{e: 邮箱, x: 过期秒})>.<HMAC-SHA256>"，存在访客自己的 localStorage，请求时放 x-clinic-unlock 头。
 * 不放进网址：网址会进访问日志和统计（GA4 / PostHog 记页面地址），邮箱不能出现在那里。
 *
 * 这个文件不引任何模块（类型除外）：接口、页面、node --test 都能直接 import。
 */
import type { CheckResult, ScanReport } from "./ai-readiness-scanner";

/** 不留邮箱也给全的失败项个数 */
export const FREE_FIX_COUNT = 5;
/** 解锁令牌的有效期：过期后重新填一次邮箱 */
export const UNLOCK_TTL_DAYS = 180;
export const UNLOCK_HEADER = "x-clinic-unlock";

export interface GateInfo {
  /** 这份报告里有没有没给全的失败项 */
  locked: boolean;
  /** 给全的失败项，按该先修的顺序（核心在前，再按能补回的分数） */
  freeKeys: string[];
  /** 留邮箱才给的失败项 */
  lockedKeys: string[];
  /** lockedKeys 合计能补回的分数 */
  lockedPoints: number;
}

const gain = (c: CheckResult) => c.maxScore - c.score;

/**
 * 没通过的检查项（缺失和部分通过都算），按该先修的顺序：核心检查在前、实验标准在后，
 * 同一类里按能补回的分数从高到低，分数一样的保持报告里的顺序。
 */
export function failedByPriority(report: ScanReport): CheckResult[] {
  return report.categories
    .flatMap((cat) => cat.checks)
    .filter((c) => c.status !== "passed")
    .map((c, i) => ({ c, i }))
    .sort((a, b) => Number(Boolean(a.c.experimental)) - Number(Boolean(b.c.experimental)) || gain(b.c) - gain(a.c) || a.i - b.i)
    .map((x) => x.c);
}

/** 这份报告哪些失败项免费给全、哪些要留邮箱 */
export function gateFor(report: ScanReport, freeCount = FREE_FIX_COUNT): GateInfo {
  const failed = failedByPriority(report);
  const free = failed.slice(0, freeCount);
  const locked = failed.slice(freeCount);
  return {
    locked: locked.length > 0,
    freeKeys: free.map((c) => c.key),
    lockedKeys: locked.map((c) => c.key),
    lockedPoints: locked.reduce((s, c) => s + gain(c), 0),
  };
}

/**
 * 把若干失败项拼成一份修复 Prompt。格式和 ai-readiness-scanner.ts 里的 combinedPrompt 一样
 *（tests/clinic-gate.test.mjs 拿整份报告对过），改那边的格式时这里一起改。
 */
export function combinedPromptFor(report: ScanReport, checks: CheckResult[]): { zh: string; en: string } {
  const url = `https://${report.domain}`;
  return {
    zh:
      `请帮我修复 ${url} 的 AI 搜索可见度与 Agent 就绪度问题（当前得分 ${report.score}/100，等级 ${report.grade}）。请按以下 ${checks.length} 项具体处方逐条修改代码：\n\n` +
      checks
        .map((c, idx) => `### ${idx + 1}. [${c.title.zh}]（当前 ${c.score}/${c.maxScore} 分 · 诊断：${c.detail}）\n${c.prompt?.zh || ""}`)
        .join("\n\n"),
    en:
      `Please fix the following ${checks.length} AI Readiness & GEO issues on ${url} (Current Score: ${report.score}/100, Grade ${report.grade}):\n\n` +
      checks
        .map((c, idx) => `### ${idx + 1}. [${c.title.en}] (${c.score}/${c.maxScore} pts — ${c.detail})\n${c.prompt?.en || ""}`)
        .join("\n\n"),
  };
}

/**
 * 没解锁的访客拿到的报告：锁住的失败项去掉实测证据和修复指令，一键修复 Prompt 只含免费的那几项。
 * 分数、每项过没过、标题、为什么重要都还在。返回新对象，不改传进来的报告。
 */
export function lockReport(report: ScanReport, gate: GateInfo = gateFor(report)): ScanReport {
  if (!gate.locked) return report;
  const lockedKeys = new Set(gate.lockedKeys);
  const freeKeys = new Set(gate.freeKeys);
  const freeChecks = failedByPriority(report).filter((c) => freeKeys.has(c.key));
  return {
    ...report,
    categories: report.categories.map((cat) => ({
      ...cat,
      checks: cat.checks.map((c) => (lockedKeys.has(c.key) ? { ...c, detail: "", prompt: null } : c)),
    })),
    combinedPrompt: combinedPromptFor(report, freeChecks),
  };
}

// ─── 解锁令牌 ───────────────────────────────────────────────────────────────

type Env = Record<string, string | undefined>;

/**
 * 签令牌的密钥。没单独配 CLINIC_UNLOCK_SECRET 时借用线上已有的 DOWNLOAD_LINK_SECRET / UNSUBSCRIBE_SECRET：
 * 签名内容带 "clinic-unlock:v1:" 前缀，和下载链接、退订链接的签名互不通用。
 * 本地开发（非 production）没配任何密钥时用固定值，方便调页面；线上没有密钥就返回 null，门禁整个不启用。
 */
export function gateSecret(env: Env = process.env): string | null {
  return (
    env.CLINIC_UNLOCK_SECRET ||
    env.DOWNLOAD_LINK_SECRET ||
    env.UNSUBSCRIBE_SECRET ||
    (env.NODE_ENV !== "production" ? "dev-only-clinic-unlock-secret" : null)
  );
}

/** 门禁开没开：CLINIC_GATE=off 是不用改代码的总开关；线上没有密钥（签不了令牌，谁都解不了锁）时也当成没开 */
export function gateEnabled(env: Env = process.env): boolean {
  return env.CLINIC_GATE !== "off" && Boolean(gateSecret(env));
}

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmac(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`clinic-unlock:v1:${payload}`))));
}

export async function signUnlockToken(email: string, secret: string, now = Date.now()): Promise<string> {
  const body = b64url(
    new TextEncoder().encode(JSON.stringify({ e: email.trim().toLowerCase(), x: Math.floor(now / 1000) + UNLOCK_TTL_DAYS * 86400 }))
  );
  return `v1.${body}.${await hmac(body, secret)}`;
}

/** 令牌有效返回当初留的邮箱；格式不对、签名不对、过期、没有密钥都返回 null */
export async function verifyUnlockToken(
  token: string | null | undefined,
  secret: string | null | undefined,
  now = Date.now()
): Promise<string | null> {
  if (!token || !secret || token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return null;
  const [, body, sig] = parts;
  const expected = await hmac(body, secret);
  // 长度相同才逐位比，比较时间和第几位不同无关
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromB64url(body))) as { e?: unknown; x?: unknown };
    if (typeof data.e !== "string" || typeof data.x !== "number") return null;
    if (data.x * 1000 < now) return null;
    return isValidEmail(data.e) ? data.e : null;
  } catch {
    return null;
  }
}

// ─── 线索分级 ───────────────────────────────────────────────────────────────

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** 个人邮箱服务商：留这些邮箱的人多半不是在用公司身份 */
const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "yahoo.co.jp", "ymail.com",
  "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "pm.me", "gmx.com", "gmx.de", "mail.com",
  "yandex.com", "yandex.ru", "zoho.com", "hey.com", "duck.com", "tutanota.com", "tuta.io", "fastmail.com",
  "qq.com", "vip.qq.com", "foxmail.com", "163.com", "vip.163.com", "126.com", "yeah.net", "sina.com", "sina.cn", "sohu.com",
  "139.com", "189.cn", "aliyun.com", "88.com", "naver.com", "daum.net", "hanmail.net",
]);

/** 两段式后缀：example.com.cn 的主域名是后三段。只列体检里实际出现过和常见的，不求全 */
const TWO_PART_SUFFIX = new Set([
  "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn", "com.hk", "com.tw", "com.sg", "com.my", "org.my", "com.au", "net.au", "org.au",
  "co.uk", "org.uk", "ac.uk", "co.jp", "ne.jp", "or.jp", "co.kr", "co.in", "co.nz", "com.br", "com.mx", "com.tr", "co.id", "com.vn",
  "co.th", "com.ph", "co.za", "com.ar",
]);

/** 主域名：www.sifely.com、explore.sifely.com → sifely.com；shop.example.com.cn → example.com.cn */
export function registrableDomain(host: string): string {
  const labels = host.trim().toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const keep = TWO_PART_SUFFIX.has(labels.slice(-2).join(".")) ? 3 : 2;
  return labels.slice(-keep).join(".");
}

export type LeadTier = "hot" | "warm" | "cool";

export interface LeadSignals {
  emailDomain: string;
  /** work = 公司邮箱（不在个人邮箱服务商名单里） */
  emailType: "work" | "free";
  /** 邮箱的主域名和体检的网站是同一个：这人多半就是这个站的人 */
  domainMatch: boolean;
  /** hot = 邮箱和网站同域名；warm = 别的公司邮箱（代运营、同行、多品牌集团）；cool = 个人邮箱 */
  tier: LeadTier;
}

export function classifyLead(email: string, scannedDomain: string): LeadSignals {
  const emailDomain = email.trim().toLowerCase().split("@").pop() || "";
  const emailType = FREE_MAIL.has(emailDomain) ? "free" : "work";
  const domainMatch = emailType === "work" && registrableDomain(emailDomain) === registrableDomain(scannedDomain);
  return { emailDomain, emailType, domainMatch, tier: domainMatch ? "hot" : emailType === "work" ? "warm" : "cool" };
}

/** 写日志、进公开日报用：ja***@zeelool.com。完整邮箱只进给 Jason 的即时邮件和数据库 */
export function maskEmail(email: string): string {
  const [name, domain = ""] = email.trim().toLowerCase().split("@");
  return `${name.slice(0, 2)}***@${domain}`;
}
