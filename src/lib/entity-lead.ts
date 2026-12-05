/**
 * 实体检查器留邮箱的线索（2026-12-05 起）：游客 1 次额度用完后，留邮箱换 3 次免费体检，不用注册。
 * 存（KV list `entity_audit_leads`，最新 2000 条）+ 给 Jason 发即时通知（回信地址是线索的邮箱）。
 * Supabase 那份记在 entity_audit_logs（event_type = email_unlock，要先跑 supabase/entity-audit-email-unlock.sql；
 * 没跑时那一行写不进去，只记日志，KV 和通知照样有）。
 * 不发报告邮件：体检结果已经在页面上了；也不把人加进 subscribers（对方只同意了用邮箱换次数）。
 */
import { maskEmail } from "@/lib/clinic-gate";
import { resendSend } from "@/lib/clinic-lead";
import { renderEntityLeadNotification, type EntityLead } from "@/lib/entity-lead-email";
import { kvCommand } from "@/lib/lead-backup";
import { ADMIN_EMAIL } from "@/lib/resend";

export type { EntityLead };

const FROM = "JasonZhu.AI <news@jasonzhu.ai>";

export async function saveEntityLead(lead: EntityLead): Promise<{ kv: boolean }> {
  const kv = await kvCommand([
    "LPUSH",
    "entity_audit_leads",
    JSON.stringify({
      email: lead.email,
      entityName: lead.entityName,
      altName: lead.altName,
      companyName: lead.companyName,
      domain: lead.domain,
      role: lead.role,
      lang: lead.lang,
      source: lead.source,
      tier: lead.signals.tier,
      emailType: lead.signals.emailType,
      domainMatch: lead.signals.domainMatch,
      country: lead.country,
      ts: lead.ts,
    }),
  ]);
  if (kv) await kvCommand(["LTRIM", "entity_audit_leads", "0", "1999"]);
  else console.warn("[entity-lead] 线索没写进 KV", { lead: maskEmail(lead.email) });
  return { kv };
}

/** 给 Jason 发即时线索通知，回信地址是线索的邮箱 */
export function notifyEntityLead(lead: EntityLead, saved: { kv: boolean }): Promise<{ ok: boolean; error?: string }> {
  const { subject, html } = renderEntityLeadNotification(lead, saved);
  return resendSend({ from: FROM, reply_to: lead.email, to: [ADMIN_EMAIL], subject, html });
}
