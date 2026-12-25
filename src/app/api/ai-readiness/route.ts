import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  BENCHMARK_HALL_OF_FAME,
  CHECK_CATALOG,
  normalizeAndValidateDomain,
  runAiReadinessScan,
  scoreToGrade,
  type ScanReport,
} from "@/lib/ai-readiness-scanner";
import {
  UNLOCK_HEADER,
  classifyLead,
  gateEnabled,
  gateFor,
  gateSecret,
  isValidEmail,
  lockReport,
  maskEmail,
  normalizeEmailForLimit,
  registrableDomain,
  signUnlockToken,
  verifyUnlockToken,
  type GateInfo,
} from "@/lib/clinic-gate";
import { notifyClinicLead, saveClinicLead, sendClinicReportEmail, type ClinicLead } from "@/lib/clinic-lead";
import {
  SCORE_VERSION_COLUMNS,
  UNTESTED_KEYS_COLUMN,
  comparableScore,
  isCurrentScoring,
  pickSample,
  previousScoreForDelta,
  untestedKeysOf,
  type ScoreRow,
} from "@/lib/clinic-score-compat";
import { kvCommand, kvHit } from "@/lib/lead-backup";
import { overLimit } from "@/lib/lead-magnet-email";
import { rateLimit } from "@/lib/rate-limit";
import { fromOwnPage } from "@/lib/request-origin";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
// 一次体检要发二十多个请求，没回应的还要重试一次：给足时间，别在半路被平台掐断
export const maxDuration = 60;

function hashIp(ip: string): string {
  return createHash("sha256").update(`jasonzhu-ai-clinic:${ip}`).digest("hex").slice(0, 16);
}

// ─── 邮箱门禁（规则见 src/lib/clinic-gate.ts）──────────────────────────────────

type GateState = GateInfo & { enabled: boolean; unlocked: boolean };

/** 这次请求带没带有效的解锁令牌（x-clinic-unlock 头）；有就返回当初留的邮箱 */
async function unlockedEmail(request: NextRequest): Promise<string | null> {
  if (!gateEnabled()) return null;
  return verifyUnlockToken(request.headers.get(UNLOCK_HEADER), gateSecret());
}

/** 按门禁裁剪要返回的报告。门禁没开、请求已解锁、失败项不超过 5 项时原样返回 */
function gated(report: ScanReport, unlocked: boolean): { report: ScanReport; gate: GateState } {
  const gate = gateFor(report);
  if (!gateEnabled()) return { report, gate: { ...gate, locked: false, enabled: false, unlocked: false } };
  if (unlocked || !gate.locked) return { report, gate: { ...gate, locked: false, enabled: true, unlocked } };
  return { report: lockReport(report, gate), gate: { ...gate, enabled: true, unlocked: false } };
}

// 只认新算法存下来的报告：旧的不再发给人（分数不是一个口径，文字里还有「被拦」和 ai-train=yes），找不到就现扫一份
const isFullReport = (r: unknown): r is ScanReport =>
  Boolean(
    r &&
      typeof r === "object" &&
      Array.isArray((r as ScanReport).categories) &&
      (r as ScanReport).categories.length > 0 &&
      (r as ScanReport).scoringVersion === 2
  );

/** 页面传来的 scannedAt（报告里记的扫描时间，ISO 格式）。不像的当没传 */
const cleanScannedAt = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(v) ? v : null;

/**
 * 解锁时给哪份报告，依次找：
 *   1. 页面上正显示的那份（按 scannedAt 对上）。隐藏的记录也算：那次的 scannedAt 只有自己扫的人拿得到，公开接口不返回隐藏记录。
 *   2. 这个域名一小时内最近一份公开记录（页面没传 scannedAt，或者那次没存进库）。
 *   3. 都没有就现扫。
 * fromDb = 报告是库里的某一行（线索记到那一行上）；现扫的是 false。
 */
async function reportForUnlock(domain: string, scannedAt: string | null): Promise<{ report: ScanReport; fromDb: boolean }> {
  try {
    const db = getSupabase();
    if (scannedAt) {
      const { data, error } = await db
        .from("ai_readiness_scans")
        .select("results")
        .eq("domain", domain)
        .eq("results->>scannedAt", scannedAt)
        .order("created_at", { ascending: false })
        .limit(1)
        .abortSignal(AbortSignal.timeout(4000));
      const saved = !error && Array.isArray(data) ? data[0]?.results : null;
      if (isFullReport(saved)) return { report: saved, fromDb: true };
    }
    const { data, error } = await db
      .from("ai_readiness_scans")
      .select("results")
      .eq("domain", domain)
      .or("is_hidden.is.null,is_hidden.eq.false")
      .gte("created_at", new Date(Date.now() - 3600_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .abortSignal(AbortSignal.timeout(4000));
    const recent = !error && Array.isArray(data) ? data[0]?.results : null;
    if (isFullReport(recent)) return { report: recent, fromDb: true };
  } catch {
    // 读不到就现扫
  }
  return { report: await runAiReadinessScan(domain), fromDb: false };
}

/** 只留像域名、像 utm 值的短字符串，别的当没传 */
const cleanHost = (v: unknown) => (typeof v === "string" && /^[a-z0-9.-]{1,80}$/i.test(v) ? v.toLowerCase() : null);
const cleanTag = (v: unknown) => (typeof v === "string" && /^[\w.-]{1,60}$/.test(v) ? v : null);

/**
 * 发信上限（KV 计数，跨实例有效）。超了照样解锁，只是不发信。
 * 报告邮件发到没验证过的邮箱（谁都能填别人的邮箱），内容里还有对方网站自己写的东西（进邮件前已按 emailSafeReport 处理），
 * 所以 KV 数不了就不发。给 Jason 的通知收件人固定，KV 不通时照发：库和 KV 都没存进时，它是这条线索唯一的记录。
 */
const MAIL_CAPS = {
  /** 同一个邮箱一天几封（a+1@、Gmail 加点的写法算同一个） */
  reportPerEmail: 3,
  /** 同一个被体检网站一天发给几个人：防有人拿自己控制的站往很多邮箱群发 */
  reportPerSite: 10,
  /** 全站一天最多几封报告邮件 */
  reportPerDay: 150,
  /** 给 Jason 的线索通知一小时最多几封 */
  notifyPerHour: 20,
};

/** 这封报告邮件能不能发：三道上限依次数，任何一道数不了（KV 不通）或超了都不发 */
async function reportMailAllowed(email: string, domain: string): Promise<boolean> {
  const within = async (key: string, max: number, windowSec: number) => {
    const n = await kvHit(key, windowSec);
    return n !== null && n <= max;
  };
  return (
    (await within(`cl:mail:e:${normalizeEmailForLimit(email)}`, MAIL_CAPS.reportPerEmail, 86400)) &&
    (await within(`cl:mail:s:${registrableDomain(domain)}`, MAIL_CAPS.reportPerSite, 86400)) &&
    (await within(`cl:mail:d:${new Date().toISOString().slice(0, 10)}`, MAIL_CAPS.reportPerDay, 2 * 86400))
  );
}

/**
 * 留邮箱：解锁完整报告（action=unlock），旧页面的「14 天复测」表单（action=monitor）也走这里。
 * 存线索 → 给对方发完整报告（只有 unlock）→ 给 Jason 发即时通知 → 返回解锁令牌和完整报告。三件事互不拖累，哪件失败都照样解锁。
 * 不把人加进 subscribers：对方只同意了收这份报告（以前 monitor 会顺手订阅，中文快讯会发给英文访客）。
 */
async function handleEmailCapture(request: NextRequest, body: Record<string, unknown>, lang: "zh" | "en", action: "unlock" | "monitor") {
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const email = String(body?.email || "").trim().toLowerCase();

  let domain: string;
  try {
    domain = normalizeAndValidateDomain(String(body?.domain || ""));
  } catch {
    return NextResponse.json({ error: t("域名不合法，请重新体检后再试", "Invalid domain. Please run the audit again.") }, { status: 400 });
  }

  // 反 bot。Origin 两种都查：只收本站页面发出的请求（别的网站能让访客的浏览器悄悄往这里提交表单）。
  // 新表单另有 honeypot（真人看不见 website 这个输入框）和 time-trap（表单出现不到 1.5 秒就提交的是脚本；
  // 用页面自己算的经过时间，不拿两边的时钟比，访客电脑时间不准也不会被误拦）。旧页面的 monitor 请求不带这两个字段。
  const elapsed = typeof body?.elapsed === "number" ? body.elapsed : NaN;
  const botReason = !fromOwnPage(request)
    ? "origin"
    : action === "unlock" && String(body?.website || "").trim() !== ""
    ? "honeypot"
    : action === "unlock" && !(Number.isFinite(elapsed) && elapsed >= 1500)
    ? "timetrap"
    : null;
  if (botReason) {
    console.warn("[ai-readiness] email capture blocked", { action, reason: botReason, lead: maskEmail(email), domain });
    return NextResponse.json(
      { error: t("请求没通过校验，请稍等几秒再点一次", "We could not verify this request. Please wait a few seconds and try again.") },
      { status: 400 }
    );
  }

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: t("请输入有效的邮箱地址", "Please enter a valid email address.") }, { status: 400 });
  }

  // 同一 IP 每小时 10 次（计数在 KV，跨实例有效）
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
  if (await overLimit(`cl:ip:${ip}`, 10, 3600)) {
    return NextResponse.json({ error: t("请求太频繁了，请稍后再试", "Too many requests. Please try again later.") }, { status: 429 });
  }

  // 完整报告以服务端为准（分数、等级不信页面传来的）
  let picked: { report: ScanReport; fromDb: boolean };
  try {
    picked = await reportForUnlock(domain, cleanScannedAt(body?.scannedAt));
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? errorForLang(e.message, lang) : t("没取到这份报告，请重新体检后再试", "Could not load this report. Please run the audit again.") },
      { status: 400 }
    );
  }
  const { report, fromDb } = picked;

  const signals = classifyLead(email, domain);
  const lead: ClinicLead = {
    email,
    domain,
    score: report.score,
    grade: report.grade,
    failedCount: report.failedKeys.length,
    lang,
    source: action === "monitor" ? "monitor" : String(body?.source || "matrix").replace(/[^a-z0-9_-]/gi, "").slice(0, 24) || "matrix",
    signals,
    country: cleanTag(request.headers.get("x-vercel-ip-country")),
    referrer: cleanHost(body?.ref),
    utmSource: cleanTag(body?.utm_source),
    scannedAt: fromDb ? report.scannedAt : null,
    ts: new Date().toISOString(),
  };

  // 14 天复测档案（沿用原来的 KV 结构，复测提醒任务以后读它）
  const recheckDate = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
  const [saved, , reportEmailed] = await Promise.all([
    saveClinicLead(lead),
    kvCommand([
      "HSET",
      "ai_clinic_monitors",
      `${domain}:${email}`,
      JSON.stringify({ domain, email, score: lead.score, grade: lead.grade, lang, recheckDueAt: `${recheckDate}T00:00:00.000Z`, ts: lead.ts }),
    ]),
    // 报告邮件只给新表单发：旧页面的 monitor 表单没有 honeypot / time-trap，也没说过会发邮件
    (async () => {
      if (action !== "unlock" || !(await reportMailAllowed(email, domain))) return false;
      const sent = await sendClinicReportEmail(lead, report);
      if (!sent.ok) console.error("[ai-readiness] 报告邮件没发出去", { lead: maskEmail(email), domain, error: sent.error });
      return sent.ok;
    })(),
  ]);

  // 给 Jason 的即时通知：同一个邮箱 + 域名 24 小时一次（对方反复点不刷屏），全站一小时最多 notifyPerHour 封
  let notified = false;
  if (
    !(await overLimit(`cl:n:${normalizeEmailForLimit(email)}:${domain}`, 1, 86400)) &&
    !(await overLimit(`cl:n:h:${new Date().toISOString().slice(0, 13)}`, MAIL_CAPS.notifyPerHour, 7200))
  ) {
    const sent = await notifyClinicLead(lead, report, saved, reportEmailed);
    notified = sent.ok;
    if (!sent.ok) console.error("[ai-readiness] 线索通知没发出去", { lead: maskEmail(email), domain, saved, error: sent.error });
  }
  // 库、KV 都没存进，通知也没发：把完整邮箱打进服务端日志（只有自己看得到），这是最后一份记录
  if (!notified && !saved.kv && !saved.supabase) console.error("[ai-readiness] LEAD_NOT_SAVED", JSON.stringify(lead));

  const secret = gateSecret();
  const token = gateEnabled() && secret ? await signUnlockToken(email, secret) : null;
  const baseline = t(
    `${domain} 当前基线 ${lead.score} 分已记录（建议 ${recheckDate} 复测）。`,
    `Baseline ${lead.score}/100 saved for ${domain} (suggested re-check: ${recheckDate}).`
  );
  return NextResponse.json({
    success: true,
    token,
    report,
    gate: { ...gateFor(report), locked: false, enabled: gateEnabled(), unlocked: true } satisfies GateState,
    emailed: reportEmailed,
    emailType: signals.emailType,
    domainMatch: signals.domainMatch,
    recheckDate,
    // 不写邮箱：这段话会显示在页面上，会话录屏（Clarity）会把页面文字录下来
    message:
      action === "monitor"
        ? baseline
        : reportEmailed
        ? t(`完整报告已发到你的邮箱。${baseline}`, `The full report is on its way to your inbox. ${baseline}`)
        : t(
            `已解锁完整报告（这次没能发邮件，页面上就是完整内容）。${baseline}`,
            `Full report unlocked (we could not email it this time; everything is on this page). ${baseline}`
          ),
  });
}

/**
 * 查询该域名上一次的体检分数（用于计算「复诊进步幅度 +X 分」）。
 * 只认新算法的记录：上一次是旧算法时返回 null，不显示一个只是算法变了造成的涨跌（规则在 clinic-score-compat.ts）。
 */
async function getPreviousDomainScore(domain: string): Promise<number | null> {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("ai_readiness_scans")
      .select(`score, ${SCORE_VERSION_COLUMNS}`)
      .eq("domain", domain)
      .order("created_at", { ascending: false })
      .limit(1);
    if (!error && Array.isArray(data) && data.length > 0) {
      return previousScoreForDelta(data[0] as ScoreRow);
    }
  } catch {
    // ignore
  }
  return null;
}

/** 体检程序的「没测出来」是「中文 ｜ English」一句话写两遍，按页面语言只回一半 */
function errorForLang(message: string, lang: "zh" | "en"): string {
  const [zh, en] = message.split(" ｜ ");
  return lang === "en" && en ? en : zh;
}

/**
 * 把用户的每一次域名体检结果持久化到：
 * 1) Supabase 主表 `ai_readiness_scans`（结构化分析：查哪些独立站来测过、得了多少分、复诊涨了多少分、卡在哪一关）
 * 2) Vercel KV / Upstash 兜底队列 `ai_readiness_scans_log`（保留最新 1000 条）
 */
async function persistScanRecord(
  report: ScanReport,
  meta: {
    lang: string;
    source: string;
    ipHash: string;
    userAgent: string;
    previousScore: number | null;
    scoreDelta: number | null;
    /** 这次请求带了有效的解锁令牌时，令牌里的邮箱（看得出「这个人还扫了哪些站」） */
    notifyEmail: string | null;
  }
): Promise<{ savedToSupabase: boolean; savedToKv: boolean }> {
  const categoryScores = Object.fromEntries(
    report.categories.map((c) => [c.key, { earned: c.earned, max: c.max }])
  );

  // 1. 写 KV 兜底列表（best-effort）
  const kvPayload = JSON.stringify({
    domain: report.domain,
    score: report.score,
    grade: report.grade,
    previousScore: meta.previousScore,
    scoreDelta: meta.scoreDelta,
    categoryScores,
    failedKeys: report.failedKeys,
    lang: meta.lang,
    source: meta.source,
    ts: report.scannedAt,
  });
  const savedToKv = await kvCommand(["LPUSH", "ai_readiness_scans_log", kvPayload]);
  if (savedToKv) {
    await kvCommand(["LTRIM", "ai_readiness_scans_log", "0", "999"]);
  }

  // 2. 写 Supabase `ai_readiness_scans` 表
  let savedToSupabase = false;
  try {
    const supabase = getSupabase();
    const { error } = await supabase.from("ai_readiness_scans").insert({
      domain: report.domain,
      final_url: report.finalUrl,
      score: report.score,
      grade: report.grade,
      label: report.label.zh,
      previous_score: meta.previousScore,
      score_delta: meta.scoreDelta,
      category_scores: categoryScores,
      failed_checks: report.failedKeys,
      passed_checks: report.passedKeys,
      results: report,
      source: meta.source,
      lang: meta.lang,
      ip_hash: meta.ipHash,
      user_agent: meta.userAgent.slice(0, 250),
      ...(meta.notifyEmail ? { notify_email: meta.notifyEmail } : {}),
    });
    if (error) {
      console.warn("[ai-readiness] Supabase insert warning:", error.message);
    } else {
      savedToSupabase = true;
    }
  } catch (e) {
    console.warn("[ai-readiness] Supabase unavailable:", e instanceof Error ? e.message : String(e));
  }

  return { savedToSupabase, savedToKv };
}

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, { limit: 20, windowMs: 60_000, prefix: "ai-readiness" });
  if (limited) return limited;

  let lang: "zh" | "en" = "zh";
  try {
    const body = await request.json();
    const action = String(body?.action || "scan");
    lang = body?.lang === "en" ? "en" : "zh";

    // ─────────────────────────────────────────────────────────────────────
    // 分支 A：留邮箱。unlock = 解锁完整报告（门禁）；monitor = 旧页面的「14 天复测」表单，同一套处理
    // ─────────────────────────────────────────────────────────────────────
    if (action === "unlock" || action === "monitor") {
      return await handleEmailCapture(request, body, lang, action);
    }

    // ─────────────────────────────────────────────────────────────────────
    // 分支 B：实时 7 关 28 项域名体检
    // ─────────────────────────────────────────────────────────────────────
    const rawDomain = String(body?.domain || "").trim();
    const source = String(body?.source || "ai-clinic-game").slice(0, 64);

    if (!rawDomain) {
      return NextResponse.json(
        { error: lang === "en" ? "Please enter a domain name." : "请输入要诊断的域名（如 jasonzhu.ai）" },
        { status: 400 }
      );
    }

    const normalizedDomain = normalizeAndValidateDomain(rawDomain);
    const [previousScore, report] = await Promise.all([
      getPreviousDomainScore(normalizedDomain),
      runAiReadinessScan(normalizedDomain),
    ]);

    const scoreDelta = previousScore !== null ? report.score - previousScore : null;

    const ip =
      (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "";

    const leadEmail = await unlockedEmail(request);
    const persistence = await persistScanRecord(report, {
      lang,
      source,
      ipHash: hashIp(ip),
      userAgent,
      previousScore,
      scoreDelta,
      notifyEmail: leadEmail,
    });

    const out = gated(report, Boolean(leadEmail));
    return NextResponse.json({
      success: true,
      report: out.report,
      gate: out.gate,
      previousScore,
      scoreDelta,
      persistence,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "诊断失败，请稍后重试";
    return NextResponse.json({ error: errorForLang(msg, lang) }, { status: 400 });
  }
}

export async function GET(request: NextRequest) {
  const rawDomain = (request.nextUrl.searchParams.get("domain") || "").trim();

  // ─────────────────────────────────────────────────────────────────────────
  // 分支 1：按 ?domain= 读取最新公开缓存报告（用于永久分享链接 & 竞品 PK 极速回显）
  // ─────────────────────────────────────────────────────────────────────────
  if (rawDomain) {
    let normalizedDomain: string;
    try {
      normalizedDomain = normalizeAndValidateDomain(rawDomain);
    } catch (e) {
      return NextResponse.json(
        { found: false, error: e instanceof Error ? e.message : "Invalid domain" },
        { status: 400 }
      );
    }

    try {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from("ai_readiness_scans")
        .select("domain, score, grade, previous_score, score_delta, results, is_hidden, created_at")
        .eq("domain", normalizedDomain)
        .or("is_hidden.is.null,is_hidden.eq.false")
        .order("created_at", { ascending: false })
        .limit(1);

      if (!error && Array.isArray(data) && data.length > 0) {
        const row = data[0];
        const savedReport = row.results as ScanReport | null;
        if (
          !row.is_hidden &&
          savedReport &&
          typeof savedReport === "object" &&
          Array.isArray(savedReport.categories) &&
          savedReport.categories.length > 0 &&
          // 旧算法存下来的报告不再调出来：里面的分数和新报告不能比，文字里还有「被拦」和 ai-train=yes。
          // 回 found: false，页面会当场重新体检一次。
          savedReport.scoringVersion === 2
        ) {
          const out = gated(savedReport, Boolean(await unlockedEmail(request)));
          return NextResponse.json({
            found: true,
            cached: true,
            report: out.report,
            gate: out.gate,
            previousScore: typeof row.previous_score === "number" ? row.previous_score : null,
            scoreDelta: typeof row.score_delta === "number" ? row.score_delta : null,
            scannedAt: row.created_at || savedReport.scannedAt,
          });
        }
      }
    } catch {
      // fall through to found: false so client triggers live scan
    }

    return NextResponse.json({ found: false, domain: normalizedDomain });
  }

  const q = (request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

  let recentScans: Array<{
    domain: string;
    score: number;
    grade: string;
    score_delta: number | null;
    failed_count: number;
    created_at: string;
  }> = [];
  let totalScans = BENCHMARK_HALL_OF_FAME.length;
  let avgScore = 78;
  let gradeARate = 50;
  let scoresSample: number[] = BENCHMARK_HALL_OF_FAME.map((b) => b.score);

  const failCounter: Record<string, number> = {};
  let analyzedDomainsCount = 0;

  let benchmarks = BENCHMARK_HALL_OF_FAME;

  try {
    const supabase = getSupabase();
    const benchmarkDomains = BENCHMARK_HALL_OF_FAME.map((b) => b.domain);

    const [scansRes, benchRes] = await Promise.all([
      (() => {
        let query = supabase
          .from("ai_readiness_scans")
          .select(`domain, score, grade, score_delta, failed_checks, is_hidden, created_at, ${SCORE_VERSION_COLUMNS}`, { count: "exact" })
          .or("is_hidden.is.null,is_hidden.eq.false")
          .order("created_at", { ascending: false })
          .limit(120);
        if (q) {
          query = query.ilike("domain", `%${q}%`);
        }
        return query;
      })(),
      supabase
        .from("ai_readiness_scans")
        .select(`domain, score, grade, category_scores, created_at, ${SCORE_VERSION_COLUMNS}, ${UNTESTED_KEYS_COLUMN}`)
        .in("domain", benchmarkDomains)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    const { data, count, error } = scansRes;

    if (!benchRes.error && Array.isArray(benchRes.data) && benchRes.data.length > 0) {
      const latestBench = new Map<string, (typeof benchRes.data)[number]>();
      for (const row of benchRes.data) {
        if (!latestBench.has(row.domain)) {
          latestBench.set(row.domain, row);
        }
      }
      benchmarks = BENCHMARK_HALL_OF_FAME.map((b) => {
        const live = latestBench.get(b.domain);
        // 只用新算法的记录覆盖榜上的分：旧记录的各关得分是旧规则算的，和榜上的新分对不上
        if (!live || !isCurrentScoring(live as ScoreRow)) return b;
        const nextBreakdown = { ...b.categoryBreakdown };
        if (live.category_scores && typeof live.category_scores === "object") {
          for (const [k, v] of Object.entries(live.category_scores as Record<string, { earned?: number } | number>)) {
            if (typeof v === "number") nextBreakdown[k] = v;
            else if (v && typeof v.earned === "number") nextBreakdown[k] = v.earned;
          }
        }
        return {
          ...b,
          score: live.score,
          grade: (live.grade as typeof b.grade) || b.grade,
          categoryBreakdown: nextBreakdown,
          untestedKeys: untestedKeysOf(live as { untested_keys?: unknown }),
        };
      });
    }

    if (!error && Array.isArray(data) && data.length > 0) {
      if (typeof count === "number") {
        totalScans = Math.max(count, data.length);
      }

      // 按域名去重取最新一条公开记录
      const latestByDomain = new Map<string, (typeof data)[number]>();
      for (const row of data) {
        if (row.is_hidden) continue;
        if (!latestByDomain.has(row.domain)) {
          latestByDomain.set(row.domain, row);
        }
      }

      // 列表：新记录用它的分数，旧记录用当时的核心分垫着（点开会当场重新体检）；换算不了的很早的记录不列
      const listed = Array.from(latestByDomain.values())
        .map((r) => ({ row: r, comparable: comparableScore(r as ScoreRow) }))
        .filter((x): x is { row: (typeof data)[number]; comparable: number } => x.comparable !== null);
      recentScans = listed.slice(0, 24).map(({ row: r, comparable }) => ({
        domain: r.domain,
        score: comparable,
        grade: scoreToGrade(comparable).grade,
        // 旧记录的涨跌是旧算法下两次相减，不再显示
        score_delta: isCurrentScoring(r as ScoreRow) ? (r.score_delta ?? null) : null,
        failed_count: Array.isArray(r.failed_checks) ? r.failed_checks.length : 0,
        created_at: r.created_at,
      }));

      // 均分、A 级占比、百分位、最常见失分项：新算法的记录够 10 条就只用它们（旧记录把被拒的测试请求、被挡的训练爬虫都算成了失分）
      const sample = pickSample(listed.map((x) => ({ ...(x.row as ScoreRow), ...x })));
      if (sample.length > 0) {
        analyzedDomainsCount = sample.length;
        scoresSample = sample.map((x) => x.comparable);
        const sumScore = scoresSample.reduce((s, n) => s + n, 0);
        avgScore = Math.round(sumScore / analyzedDomainsCount);
        const gradeACount = scoresSample.filter((s) => s >= 85).length;
        gradeARate = Math.round((gradeACount / analyzedDomainsCount) * 100);
      }

      for (const { row: r } of sample) {
        if (Array.isArray(r.failed_checks)) {
          for (const fk of r.failed_checks) {
            failCounter[fk] = (failCounter[fk] || 0) + 1;
          }
        }
      }
    }
  } catch {
    // fallback if needed
  }

  const topFailedChecks = Object.entries(failCounter)
    .map(([key, failCount]) => {
      const meta = CHECK_CATALOG[key];
      if (!meta) return null;
      const failRatePct =
        analyzedDomainsCount > 0 ? Math.round((failCount / analyzedDomainsCount) * 100) : 0;
      return {
        key,
        level: meta.level,
        maxScore: meta.maxScore,
        title: meta.title,
        failCount,
        failRatePct,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.failCount - a.failCount || b.maxScore - a.maxScore)
    .slice(0, 6);

  return NextResponse.json({
    benchmarks,
    recentScans,
    totalScans,
    gateEnabled: gateEnabled(),
    insights: {
      analyzedDomainsCount,
      avgScore,
      gradeARate,
      scoresSample,
      topFailedChecks,
    },
  });
}
