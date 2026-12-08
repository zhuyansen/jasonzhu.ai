/**
 * 急诊室线索（2026-12-05 起）：留邮箱解锁完整报告的人。存哪、发哪两封邮件都在这里，门禁规则在 clinic-gate.ts。
 *
 * 一条线索做三件事，互不拖累（一件失败不影响另外两件，也不影响页面解锁）：
 *   1. 存：KV list `ai_clinic_leads`（最新 2000 条，独立于 Supabase）+ Supabase `ai_readiness_monitors`（域名 + 邮箱一行）。
 *      分级、国家、来源这些附加字段单独再写一次：表还没加列（supabase/add-clinic-lead-columns.sql）时这一步报错，只记日志。
 *   2. 给对方发完整报告（Resend，回信地址是 Jason 的邮箱）。是对方自己要的一封事务邮件，不把人加进任何邮件列表：
 *      中文快讯每天发给 subscribers 最新的 1000 人，英文访客解锁一份报告就开始天天收中文快讯是不对的。
 *   3. 给 Jason 发即时线索通知（回信地址是线索的邮箱，直接点「回复」就是在联系对方）。
 *
 * 两封邮件的内容在 clinic-lead-email.ts（HTML 转义在那里做）。进邮件前报告先过 emailSafeReport（clinic-gate.ts）：
 * 实测证据里有对方网站自己写的文字，不属于那个网站的网址和域名隐去、证据截短，免得有人借我们的发信域名发钓鱼链接。
 * 完整邮箱只进数据库、KV 和给 Jason 的那封邮件；日志只打掩码后的。数据日报的输出在公开仓库的 Actions 里人人可见，只放数量。
 */
import type { ScanReport } from "@/lib/ai-readiness-scanner";
import { emailSafeReport, failedByPriority, maskEmail } from "@/lib/clinic-gate";
import { renderClinicLeadNotification, renderClinicReportEmail, type ClinicLead } from "@/lib/clinic-lead-email";
import { kvCommand } from "@/lib/lead-backup";
import { ADMIN_EMAIL } from "@/lib/resend";
import { getSupabase } from "@/lib/supabase";

export type { ClinicLead };

const FROM = "JasonZhu.AI <news@jasonzhu.ai>";

/** 存线索。返回每一处写没写进；两处都没写进时调用方照样解锁、照样发通知（通知邮件本身就是最后一份记录）。 */
export async function saveClinicLead(lead: ClinicLead): Promise<{ kv: boolean; supabase: boolean }> {
  const kv = await kvCommand([
    "LPUSH",
    "ai_clinic_leads",
    JSON.stringify({
      email: lead.email,
      domain: lead.domain,
      score: lead.score,
      grade: lead.grade,
      failedCount: lead.failedCount,
      lang: lead.lang,
      source: lead.source,
      tier: lead.signals.tier,
      emailType: lead.signals.emailType,
      domainMatch: lead.signals.domainMatch,
      country: lead.country,
      referrer: lead.referrer,
      utmSource: lead.utmSource,
      scannedAt: lead.scannedAt,
      ts: lead.ts,
    }),
  ]);
  if (kv) await kvCommand(["LTRIM", "ai_clinic_leads", "0", "1999"]);

  let supabase = false;
  try {
    const db = getSupabase();
    const { error } = await db
      .from("ai_readiness_monitors")
      .upsert(
        {
          domain: lead.domain,
          email: lead.email,
          baseline_score: lead.score,
          baseline_grade: lead.grade,
          lang: lead.lang,
          active: true,
          updated_at: lead.ts,
        },
        { onConflict: "domain,email" }
      )
      .abortSignal(AbortSignal.timeout(4000));
    if (error) {
      console.warn("[clinic-lead] 线索没写进 ai_readiness_monitors", { lead: maskEmail(lead.email), domain: lead.domain, error: error.message });
    } else {
      supabase = true;
      // 附加字段单独写：没加列时只有这一步失败，上面那一行已经存下了
      const { error: extraError } = await db
        .from("ai_readiness_monitors")
        .update({
          lead_tier: lead.signals.tier,
          email_type: lead.signals.emailType,
          domain_match: lead.signals.domainMatch,
          country: lead.country,
          referrer: lead.referrer,
          utm_source: lead.utmSource,
          source: lead.source,
        })
        .eq("domain", lead.domain)
        .eq("email", lead.email)
        .abortSignal(AbortSignal.timeout(3000));
      if (extraError) {
        console.warn("[clinic-lead] 线索附加字段没写进（先跑 supabase/add-clinic-lead-columns.sql）", { error: extraError.message });
      }
      // 解锁的是库里哪一次体检，就在那一行记上这个邮箱（看得出「这个人扫了哪些站」）。
      // 只记这一行：同一个域名别人扫的记录不能算到这个人头上。现扫的报告没有对应的行，不记
      if (lead.scannedAt) {
        await db
          .from("ai_readiness_scans")
          .update({ notify_email: lead.email, monitor_enabled: true })
          .eq("domain", lead.domain)
          .eq("results->>scannedAt", lead.scannedAt)
          .is("notify_email", null)
          .abortSignal(AbortSignal.timeout(3000));
      }
    }
  } catch (e) {
    console.warn("[clinic-lead] Supabase 不可用", { lead: maskEmail(lead.email), error: e instanceof Error ? e.message : String(e) });
  }
  return { kv, supabase };
}

/** 用 Resend 发一封信（实体检查器的线索通知也用它） */
export async function resendSend(payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY 未配置" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** 给对方发完整报告，回信地址是 Jason 的邮箱 */
export function sendClinicReportEmail(lead: ClinicLead, report: ScanReport): Promise<{ ok: boolean; error?: string }> {
  const safe = emailSafeReport(report, lead.lang);
  const { subject, html, text } = renderClinicReportEmail(lead, safe, failedByPriority(safe));
  return resendSend({ from: FROM, reply_to: ADMIN_EMAIL, to: [lead.email], subject, html, text });
}

/** 给 Jason 发即时线索通知，回信地址是线索的邮箱（点「回复」就是在联系对方） */
export function notifyClinicLead(
  lead: ClinicLead,
  report: ScanReport,
  saved: { kv: boolean; supabase: boolean },
  reportEmailed: boolean
): Promise<{ ok: boolean; error?: string }> {
  const safe = emailSafeReport(report, "zh");
  const { subject, html } = renderClinicLeadNotification(lead, safe, failedByPriority(safe), saved, reportEmailed);
  return resendSend({ from: FROM, reply_to: lead.email, to: [ADMIN_EMAIL], subject, html });
}
