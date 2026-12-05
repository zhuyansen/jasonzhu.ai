import { NextRequest, NextResponse } from "next/server";
import { runLiveEntityAudit } from "@/lib/geo-entity-auditor";
import {
  EMAIL_FREE_LIMIT,
  consumeQuota,
  emailQuotaKey,
  getQuotaStatus,
  resolveQuotaIdentity,
} from "@/lib/entity-audit-quota";
import { recordEntityAuditEvent } from "@/lib/entity-audit-analytics";
import { classifyLead, gateSecret, isValidEmail, maskEmail, normalizeEmailForLimit, signUnlockToken } from "@/lib/clinic-gate";
import { notifyEntityLead, saveEntityLead, type EntityLead } from "@/lib/entity-lead";
import { overLimit } from "@/lib/lead-magnet-email";
import { rateLimit } from "@/lib/rate-limit";
import { fromOwnPage } from "@/lib/request-origin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const identity = await resolveQuotaIdentity(request);
  const quota = await getQuotaStatus(identity);
  return NextResponse.json({ success: true, quota });
}

/** 表单里访客自己填的一行字：去掉换行和控制字符（会进通知邮件的标题），截短 */
const oneLine = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);

/** 访客填的网站：去掉协议、路径、端口，像域名才要 */
function cleanDomain(v: unknown): string {
  const host = oneLine(v, 200).toLowerCase().replace(/^https?:\/\//, "").split(/[/?#]/)[0].replace(/:\d+$/, "");
  return /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(host) ? host : "";
}

/**
 * 留邮箱换 3 次免费体检（action = "email_unlock"，2026-12-05 起）。游客 1 次额度用完时页面弹这个表单。
 * 存线索、给 Jason 发通知、返回解锁令牌（和急诊室同一套：令牌存访客 localStorage 的 clinic_unlock_v1，请求时放 x-clinic-unlock 头）。
 * 反 bot 同急诊室：只收本站页面、看不见的 website 输入框、页面传来的 elapsed 不到 1.5 秒算脚本；同一 IP 每小时 10 次。
 */
async function handleEmailUnlock(request: NextRequest, body: Record<string, unknown>, lang: "zh" | "en") {
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const email = oneLine(body?.email, 254).toLowerCase();
  const elapsed = typeof body?.elapsed === "number" ? body.elapsed : NaN;
  const botReason = !fromOwnPage(request)
    ? "origin"
    : oneLine(body?.website, 200) !== ""
    ? "honeypot"
    : !(Number.isFinite(elapsed) && elapsed >= 1500)
    ? "timetrap"
    : null;
  if (botReason) {
    console.warn("[entity-audit] email unlock blocked", { reason: botReason, lead: maskEmail(email) });
    return NextResponse.json(
      { error: t("请求没通过校验，请稍等几秒再点一次", "We could not verify this request. Please wait a few seconds and try again.") },
      { status: 400 }
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: t("请输入有效的邮箱地址", "Please enter a valid email address.") }, { status: 400 });
  }
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
  if (await overLimit(`el:ip:${ip}`, 10, 3600)) {
    return NextResponse.json({ error: t("请求太频繁了，请稍后再试", "Too many requests. Please try again later.") }, { status: 429 });
  }
  const secret = gateSecret();
  if (!secret) {
    // 线上没有签令牌的密钥：解锁存不住，别让人白填邮箱
    return NextResponse.json(
      { error: t("暂时不能用邮箱解锁，请先免费登录", "Email unlock is unavailable right now. Please sign in instead.") },
      { status: 503 }
    );
  }

  const domain = cleanDomain(body?.domain);
  const source = oneLine(body?.source || "entity-checker", 60).replace(/[^a-z0-9_-]/gi, "") || "entity-checker";
  const lead: EntityLead = {
    email,
    entityName: oneLine(body?.entityName, 80),
    altName: oneLine(body?.altName, 80),
    companyName: oneLine(body?.companyName, 80),
    domain,
    role: oneLine(body?.role, 80),
    lang,
    source,
    signals: classifyLead(email, domain),
    country: oneLine(request.headers.get("x-vercel-ip-country"), 8) || null,
    ts: new Date().toISOString(),
  };

  const [saved] = await Promise.all([
    saveEntityLead(lead),
    recordEntityAuditEvent({
      eventType: "email_unlock",
      tier: "anon_free",
      entityName: lead.entityName,
      companyName: lead.companyName,
      domain: lead.domain,
      altName: lead.altName,
      role: lead.role,
      userEmail: email,
      isLoggedIn: false,
      lang,
      source,
      request,
    }),
  ]);

  // 给 Jason 的通知：同一个邮箱一天一封（反复留不刷屏），全站一小时最多 20 封；KV 不通时照发
  let notified = false;
  if (
    !(await overLimit(`el:n:${normalizeEmailForLimit(email)}`, 1, 86400)) &&
    !(await overLimit(`el:n:h:${new Date().toISOString().slice(0, 13)}`, 20, 7200))
  ) {
    const sent = await notifyEntityLead(lead, saved);
    notified = sent.ok;
    if (!sent.ok) console.error("[entity-audit] 线索通知没发出去", { lead: maskEmail(email), error: sent.error });
  }
  // KV 没存进、通知也没发：把完整线索打进服务端日志（只有自己看得到），这是最后一份记录
  if (!notified && !saved.kv) console.error("[entity-audit] LEAD_NOT_SAVED", JSON.stringify(lead));

  const token = await signUnlockToken(email, secret);
  const quota = await getQuotaStatus({
    isLoggedIn: false,
    via: "email",
    userId: null,
    email,
    quotaKey: emailQuotaKey(email),
    limit: EMAIL_FREE_LIMIT,
  });
  return NextResponse.json({
    success: true,
    token,
    quota,
    emailType: lead.signals.emailType,
    domainMatch: lead.signals.domainMatch,
    // 不写邮箱：这段话显示在页面上，会话录屏会录下页面文字
    message:
      quota.remaining > 0
        ? t(`已解锁：还可以免费查 ${quota.remaining} 次，不用注册。`, `Unlocked: ${quota.remaining} more free ${quota.remaining === 1 ? "audit" : "audits"}, no sign-up needed.`)
        : t("这个邮箱的 3 次免费额度已经用完了，可以免费登录再查 3 次，或者 $1 解锁高级版。", "This email has used its 3 free audits. Sign in free for 3 more, or unlock $1 Pro."),
  });
}

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, { limit: 15, windowMs: 60_000, prefix: "entity-audit" });
  if (limited) return limited;

  try {
    const body = await request.json();
    const lang = body?.lang === "en" ? "en" : "zh";
    if (body?.action === "email_unlock") return await handleEmailUnlock(request, body, lang);
    const entityName = String(body?.entityName || "").trim();
    const companyName = String(body?.companyName || "").trim();
    const domain = String(body?.domain || "").trim();
    const altName = String(body?.altName || "").trim();
    const role = String(body?.role || "").trim();
    const source = String(body?.source || "entity-checker").trim().slice(0, 60);

    if (!entityName || entityName.length < 2 || entityName.length > 80) {
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Please enter a valid founder or brand entity name (2–80 characters)."
              : "请输入有效的创始人或品牌实体名称（2–80 字）",
        },
        { status: 400 }
      );
    }

    const identity = await resolveQuotaIdentity(request);
    const quotaResult = await consumeQuota(identity);
    const tier = identity.isLoggedIn ? "auth_free" : "anon_free";

    if (!quotaResult.allowed) {
      // 游客（按 IP）用完：页面弹留邮箱表单（码沿用 LOGIN_REQUIRED，旧页面照样显示登录按钮）；留过邮箱或登录过的用完：去 $1 高级版
      const code = identity.via === "anon" ? "LOGIN_REQUIRED" : "UPGRADE_REQUIRED";
      await recordEntityAuditEvent({
        eventType: "quota_hit",
        tier,
        entityName,
        companyName: companyName.slice(0, 80),
        domain: domain.slice(0, 120),
        altName: altName.slice(0, 80),
        role: role.slice(0, 80),
        quotaCode: code,
        userId: identity.userId,
        userEmail: identity.email,
        isLoggedIn: identity.isLoggedIn,
        lang,
        source,
        request,
      });
      return NextResponse.json(
        {
          success: false,
          code,
          quota: quotaResult.status,
          error:
            identity.via === "login"
              ? lang === "en"
                ? "You've used all 3 free DeepSeek entity audits. Upgrade for $1 to unlock Live Google SERP + ChatGPT Web vs Parametric Memory probes."
                : "你的 3 次免费 DeepSeek 实体体检额度已用完。升级 $1 高级版即可解锁实时 Google SERP + ChatGPT 联网 vs 参数记忆实测。"
              : identity.via === "email"
              ? lang === "en"
                ? "This email has used its 3 free audits. Sign in free for 3 more, or upgrade for $1 to unlock Live Google SERP + ChatGPT."
                : "留邮箱解锁的 3 次免费体检已用完：免费登录可以再查 3 次，或者 $1 解锁高级版（含实时 Google SERP + ChatGPT 联网实测）。"
              : lang === "en"
              ? "Your free guest audit has been used. Enter your email for 3 more free audits (no sign-up), sign in free, or unlock $1 Pro."
              : "游客的 1 次免费体检已用完：留个邮箱就能再查 3 次，不用注册；也可以免费登录，或 $1 直接解锁高级版。",
        },
        { status: 429 }
      );
    }

    const report = await runLiveEntityAudit({
      entityName,
      companyName: companyName.slice(0, 80),
      domain: domain.slice(0, 120),
      altName: altName.slice(0, 80),
      role: role.slice(0, 80),
    });

    await recordEntityAuditEvent({
      eventType: "free_audit",
      tier,
      entityName,
      companyName: companyName.slice(0, 80),
      domain: domain.slice(0, 120),
      altName: altName.slice(0, 80),
      role: role.slice(0, 80),
      report,
      userId: identity.userId,
      userEmail: identity.email,
      isLoggedIn: identity.isLoggedIn,
      lang,
      source,
      request,
    });

    return NextResponse.json({
      success: true,
      report,
      quota: quotaResult.status,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Entity audit failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
