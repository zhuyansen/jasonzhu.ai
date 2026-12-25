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

/** 没通过 = 缺失或部分通过。「没测出来」不算：那不是要修的东西，是要站长自己去日志里核对的线索 */
const notPassed = (c: CheckResult) => c.status === "failed" || c.status === "partial";

/**
 * 没通过的检查项（缺失和部分通过都算），按该先修的顺序：核心检查在前、实验标准在后，
 * 同一类里按能补回的分数从高到低，分数一样的保持报告里的顺序。
 * 没测出来的项不在里面：它们不占免费的名额，也不上锁，报告里照常给全。
 */
export function failedByPriority(report: ScanReport): CheckResult[] {
  // 卡在第 1 关时，第 1 关没过的项排最前面：不先修它，后面各关都不计分。
  // 不这样排的话，那条 robots.txt 的修法可能因为「能补回的分数少」被锁住，而免费给的全是不计分的关卡。
  const gateOneFirst = (c: CheckResult) => (report.stoppedAt === 1 && c.categoryKey === "crawl_permission" ? 0 : 1);
  return report.categories
    .flatMap((cat) => cat.checks)
    .filter(notPassed)
    .map((c, i) => ({ c, i }))
    .sort(
      (a, b) =>
        gateOneFirst(a.c) - gateOneFirst(b.c) ||
        Number(Boolean(a.c.experimental)) - Number(Boolean(b.c.experimental)) ||
        gain(b.c) - gain(a.c) ||
        a.i - b.i
    )
    .map((x) => x.c);
}

/** 这份报告哪些失败项免费给全、哪些要留邮箱 */
export function gateFor(report: ScanReport, freeCount = FREE_FIX_COUNT): GateInfo {
  const failed = failedByPriority(report);
  const free = failed.slice(0, freeCount);
  const locked = failed.slice(freeCount);
  // 「能补回的分数」和总分一个口径：新算法只算核心检查，折算成 100（实验标准补上也不涨总分）。旧报告照旧按原始分相加。
  const coreTestedMax = report.categories
    .flatMap((cat) => cat.checks)
    .filter((c) => !c.experimental && c.status !== "untested")
    .reduce((s, c) => s + c.maxScore, 0);
  const lockedPoints =
    report.scoringVersion === 2 && coreTestedMax > 0
      ? Math.round((locked.filter((c) => !c.experimental).reduce((s, c) => s + gain(c), 0) / coreTestedMax) * 100)
      : locked.reduce((s, c) => s + gain(c), 0);
  return {
    locked: locked.length > 0,
    freeKeys: free.map((c) => c.key),
    lockedKeys: locked.map((c) => c.key),
    lockedPoints,
  };
}

/**
 * 把若干失败项拼成一份修复 Prompt。体检程序（ai-readiness-scanner.ts）的 combinedPrompt 也是调这个函数拼的，写法只有这一处。
 * checks 为空 = 没有待修项：说清通过了几项。没测出来的项（线索）总是附在最后，它们从报告里取，不用传。
 */
export function combinedPromptFor(report: ScanReport, checks: CheckResult[]): { zh: string; en: string } {
  const url = `https://${report.domain}`;
  const untested = report.categories.flatMap((cat) => cat.checks).filter((c) => c.status === "untested");
  const leadsZh =
    untested.length > 0
      ? `\n\n### 没测出来、需要你自己核对的（不计分）\n` + untested.map((c) => `- [${c.title.zh}] ${c.detail}\n${c.prompt?.zh || ""}`).join("\n")
      : "";
  const leadsEn =
    untested.length > 0
      ? `\n\n### Not tested: only you can check these (not scored)\n` + untested.map((c) => `- [${c.title.en}]\n${c.prompt?.en || ""}`).join("\n")
      : "";
  if (checks.length === 0) {
    const tested = report.categories.reduce((n, cat) => n + cat.checks.length, 0) - untested.length;
    return {
      zh: `${url} 的 ${tested} 项检查都通过了（核心分 ${report.score}/100，等级 ${report.grade}）。${leadsZh}`,
      en: `${url} passed all ${tested} checks that could be tested (core score ${report.score}/100, Grade ${report.grade}).${leadsEn}`,
    };
  }
  return {
    zh:
      `请帮我修复 ${url} 的 AI 搜索可见度问题（当前核心分 ${report.score}/100，等级 ${report.grade}）。${report.stopReason ? `${report.stopReason.zh}先修第 1 项。` : ""}请按以下 ${checks.length} 项具体处方逐条修改代码：\n\n` +
      checks
        .map((c, idx) => `### ${idx + 1}. [${c.title.zh}]（当前 ${c.score}/${c.maxScore} 分 · 诊断：${c.detail}）\n${c.prompt?.zh || ""}`)
        .join("\n\n") +
      leadsZh,
    en:
      `Please fix the following ${checks.length} AI search visibility issues on ${url} (core score: ${report.score}/100, Grade ${report.grade}).${report.stopReason ? ` ${report.stopReason.en} Fix item 1 first.` : ""}\n\n` +
      checks
        .map((c, idx) => `### ${idx + 1}. [${c.title.en}] (${c.score}/${c.maxScore} pts — ${c.detail})\n${c.prompt?.en || ""}`)
        .join("\n\n") +
      leadsEn,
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
 * 签令牌的密钥。没单独配 CLINIC_UNLOCK_SECRET 时借用线上已有的 DOWNLOAD_LINK_SECRET：
 * 签名内容带 "clinic-unlock:v1:" 前缀，和下载链接的签名互不通用。不借 UNSUBSCRIBE_SECRET：那个永远不能换，
 * 这里的密钥要能换（换了所有解锁令牌作废，访客重新填一次邮箱，输入框会预填上次的邮箱）。
 * 本地开发（非 production）没配任何密钥时用固定值，方便调页面；线上没有密钥就返回 null，门禁整个不启用。
 */
export function gateSecret(env: Env = process.env): string | null {
  return (
    env.CLINIC_UNLOCK_SECRET ||
    env.DOWNLOAD_LINK_SECRET ||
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

/**
 * 发信计数用的邮箱：小写、去掉 +标签，Gmail 再去掉点（googlemail.com 算 gmail.com）。
 * 这些写法收件箱是同一个，不归一的话「同一个邮箱一天 3 封」能被 a+1@、a.b@ 这样绕过去。只用来计数，存和发信都用原邮箱。
 */
export function normalizeEmailForLimit(email: string): string {
  const [rawName, rawDomain = ""] = email.trim().toLowerCase().split("@");
  const domain = rawDomain === "googlemail.com" ? "gmail.com" : rawDomain;
  let name = rawName.split("+")[0];
  if (domain === "gmail.com") name = name.replace(/\./g, "");
  return `${name}@${domain}`;
}

/** 写日志、进公开日报用：ja***@zeelool.com。完整邮箱只进给 Jason 的即时邮件和数据库 */
export function maskEmail(email: string): string {
  const [name, domain = ""] = email.trim().toLowerCase().split("@");
  return `${name.slice(0, 2)}***@${domain}`;
}

// ─── 邮件里来自被体检网站的文字 ─────────────────────────────────────────────

/*
 * 报告邮件发到访客填的邮箱，而邮箱没验证过：谁都能填别人的邮箱，体检的网站也是他自己选的。
 * 实测证据里有对方网站自己写的东西（JSON-LD 的公司名和 @type、robots.txt 里的 Sitemap 地址、Link 头、MCP / A2A 卡片的名字、
 * 跳转后的网址），不处理的话，有人可以在自己网站上写一句钓鱼文案加链接，再借我们的发信域名发给任何人。
 * 所以进邮件前：不属于被体检网站的网址和域名一律隐去，实测证据截短。页面上不用处理（只给扫的人自己看）。
 */

/** 规范网站和本站：扫描器写的实测证据里会提到（「符合 llmstxt.org 标准结构」） */
const SPEC_HOSTS = ["jasonzhu.ai", "llmstxt.org", "schema.org", "modelcontextprotocol.io"];
/** 修复指令里还会提到的官方文档和目录站。进邮件时只保留这些和被体检网站自己的链接 */
const PROMPT_SAFE_HOSTS = [...SPEC_HOSTS, "github.com", "openai.com", "anthropic.com", "perplexity.ai", "smithery.ai", "skills.sh", "glama.ai", "hostinger.com"];
/** 扫描器文案里长得像域名的浏览器接口名（实测证据「未检测到 … navigator.modelContext.registerTool()」） */
const CODE_TOKENS = ["navigator.modelContext"];
/** 长得像域名、其实是文件名（robots.txt、server-card.json、Next.js）：没有这些顶级域名，不用隐去 */
const FILE_EXT = new Set(["txt", "xml", "json", "html", "htm", "js", "mjs", "css", "ics", "png", "jpg", "jpeg", "webp", "svg", "gif", "pdf", "ico", "yaml", "yml"]);
const WITH_SCHEME = /\bhttps?:\/\/[^\s"'<>()（），。；、]+/gi;
const BARE_HOST = /\b((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62})\b(?::\d{1,5})?(?:\/[^\s"'<>()（），。；、]*)?/gi;
/** 零宽字符和改变文字方向的控制符：能把网址藏起来或倒着显示 */
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/**
 * 一段要进邮件的文字：隐去不属于被体检网站（和 allowHosts）的网址、域名，去掉零宽字符和控制字符。
 * multiline = 修复指令（保留换行和缩进，只限总长）；否则是一行实测证据（空白压成一个空格，截到 max 个字）。
 * 修复指令是扫描器的模板写的，里面有代码，所以多放过两类：大小写混写的（navigator.modelContext 是代码不是域名）、
 * 反写的被体检域名（MCP 卡片名 com.example/mcp）。实测证据里是对方网站的原文，不放过。
 * 只处理文字本身，HTML 转义还是渲染邮件时做。
 */
export function emailSafeText(
  text: string,
  opts: { domain: string; lang: "zh" | "en"; multiline?: boolean; max?: number; allowHosts?: string[] }
): string {
  const own = registrableDomain(opts.domain);
  const allowed = [own, ...(opts.allowHosts ?? [])];
  const isAllowed = (host: string) => {
    const h = host.toLowerCase().replace(/\.$/, "");
    return allowed.some((d) => h === d || h.endsWith(`.${d}`));
  };
  const hidden = opts.lang === "zh" ? "[链接已隐去]" : "[link removed]";
  let t = String(text ?? "").replace(INVISIBLE, "").replace(CONTROL, " ");
  t = opts.multiline ? t.replace(/\r\n?/g, "\n") : t.replace(/\s+/g, " ").trim();
  t = t.replace(WITH_SCHEME, (m) => {
    // 「https://...」这种占位写法没有主机名，不是链接
    if (!/[a-z0-9]/i.test(m.replace(/^https?:\/\//i, "").split(/[/?#]/)[0])) return m;
    try {
      return isAllowed(new URL(m).hostname) ? m : hidden;
    } catch {
      return hidden;
    }
  });
  t = t.replace(BARE_HOST, (m, host: string) => {
    const tld = host.slice(host.lastIndexOf(".") + 1).toLowerCase();
    if (FILE_EXT.has(tld) || isAllowed(host) || CODE_TOKENS.some((c) => host.startsWith(c))) return m;
    if (opts.multiline && (/[A-Z]/.test(host) || isAllowed(host.split(".").reverse().join(".")))) return m;
    return hidden;
  });
  const max = opts.max ?? (opts.multiline ? 4000 : 240);
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/**
 * 要进邮件的报告：每项实测证据和修复指令按 emailSafeText 处理过，一键修复 Prompt 用处理过的内容重新拼（顺序同扫描器）。
 * 返回新对象，不改传进来的报告。
 */
export function emailSafeReport(report: ScanReport, lang: "zh" | "en"): ScanReport {
  const domain = report.domain;
  const safePrompt = (p: string, l: "zh" | "en") =>
    emailSafeText(p, { domain, lang: l, multiline: true, allowHosts: PROMPT_SAFE_HOSTS });
  const categories = report.categories.map((cat) => ({
    ...cat,
    checks: cat.checks.map((c) => ({
      ...c,
      detail: emailSafeText(c.detail || "", { domain, lang, allowHosts: SPEC_HOSTS }),
      prompt: c.prompt ? { zh: safePrompt(c.prompt.zh || "", "zh"), en: safePrompt(c.prompt.en || "", "en") } : c.prompt,
    })),
  }));
  const safe = { ...report, categories };
  const failedInReportOrder = categories.flatMap((cat) => cat.checks).filter(notPassed);
  // 总是用处理过的内容重拼：没有待修项时，Prompt 末尾也可能带着没测出来的线索（里面有对方网站的文字）
  return { ...safe, combinedPrompt: combinedPromptFor(safe, failedInReportOrder) };
}
