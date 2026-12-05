/**
 * 实体检查器留邮箱的线索通知（发给 Jason）。发信和存线索在 entity-lead.ts，额度规则在 entity-audit-quota.ts。
 *
 * 表单里的名字、公司、网站、职位都是访客自己填的，一律转义：不转义就能往 Jason 的收件箱里塞链接和假按钮。
 * 这个文件不引任何模块（类型除外），node --test 能直接 import（tests/entity-lead-email.test.mjs）。
 */
import type { LeadSignals } from "./clinic-gate";

const SITE_URL = "https://jasonzhu.ai";

export interface EntityLead {
  email: string;
  /** 查的人或品牌（表单第一栏） */
  entityName: string;
  altName: string;
  companyName: string;
  /** 访客填的网站，已经去掉协议和路径；没填或不像域名的是空字符串 */
  domain: string;
  role: string;
  lang: "zh" | "en";
  /** 从哪个页面留的：entity-checker（工具页）/ top50-ai-ceos（CEO 实体榜页里嵌的那个） */
  source: string;
  signals: LeadSignals;
  country: string | null;
  ts: string;
}

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const TIER_LABEL: Record<LeadSignals["tier"], string> = {
  hot: "🔥 热：邮箱和填的公司网站同域名，多半就是本人或公司的人",
  warm: "🟡 温：公司邮箱，但和填的网站不是一个域名（或者没填网站）",
  cool: "⚪ 凉：个人邮箱",
};

/** 工具页带上这次查的内容，Jason 点开就能看到同一份体检（会用他自己的额度） */
export function entityCheckerUrl(lead: Pick<EntityLead, "lang" | "entityName" | "companyName" | "domain" | "altName">): string {
  const q = new URLSearchParams();
  if (lead.entityName) q.set("name", lead.entityName);
  if (lead.companyName) q.set("company", lead.companyName);
  if (lead.domain) q.set("domain", lead.domain);
  if (lead.altName) q.set("alt", lead.altName);
  return `${SITE_URL}/${lead.lang}/geo/entity-checker?${q.toString()}#entity-checker`;
}

export function renderEntityLeadNotification(lead: EntityLead, saved: { kv: boolean }): { subject: string; html: string } {
  const tierShort = { hot: "热", warm: "温", cool: "凉" }[lead.signals.tier];
  const label = "padding:5px 14px 5px 0;color:#888;white-space:nowrap;vertical-align:top";
  const row = (k: string, v: string) => `<tr><td style="${label}">${k}</td><td style="padding:5px 0">${v}</td></tr>`;
  const who = [lead.entityName, lead.altName && `（${lead.altName}）`].filter(Boolean).join("");
  const sourceLabel = lead.source === "top50-ai-ceos" ? "CEO 实体榜页里嵌的检查器" : lead.source === "entity-checker" ? "实体检查器页" : lead.source;
  const html = `<div style="font-family:-apple-system,'PingFang SC',sans-serif;max-width:600px;margin:0 auto;color:#111;font-size:14px;line-height:1.6">
<p style="margin:0 0 6px;font-size:16px"><b>🔎 实体检查器新线索 · ${esc(who || "（没填名字）")}</b></p>
<p style="margin:0 0 4px;color:#374151">${TIER_LABEL[lead.signals.tier]}</p>
<p style="margin:0 0 14px;font-size:12px;color:#9ca3af">邮箱没验证过：表单里谁都能填别人的邮箱。回信别默认对方主动要过什么，先问一句。</p>
<table style="border-collapse:collapse;font-size:14px;color:#1f2937">
${row("邮箱", `<a href="mailto:${esc(lead.email)}">${esc(lead.email)}</a>（${lead.signals.emailType === "work" ? "公司邮箱" : "个人邮箱"}）`)}
${row("查的人 / 品牌", esc(who || "—"))}
${row("公司", esc(lead.companyName || "—"))}
${row("网站", lead.domain ? `<a href="https://${esc(lead.domain)}">${esc(lead.domain)}</a>` : "—")}
${row("职位", esc(lead.role || "—"))}
${row("页面语言", lead.lang === "zh" ? "中文" : "英文")}
${row("国家 / 地区", esc(lead.country || "—"))}
${row("从哪留的", esc(sourceLabel))}
${row("时间", esc(lead.ts.replace("T", " ").slice(0, 16)) + " UTC")}
</table>
<p style="margin:18px 0 0;color:#374151">对方用完了 1 次游客额度，留邮箱换了 3 次免费体检。<a href="${esc(entityCheckerUrl(lead))}">打开同一份体检</a>（用你自己的额度）。直接回复这封邮件就是回给对方（回信地址是 ${esc(lead.email)}）。</p>
${saved.kv ? "" : `<p style="margin:10px 0 0;color:#b91c1c">⚠️ 这条线索没写进 KV，这封邮件是唯一的完整记录，请手动存一下。</p>`}
</div>`;
  const brief = [lead.entityName, lead.companyName || lead.domain].filter(Boolean).join(" · ");
  return { subject: `🔎 实体检查器线索［${tierShort}］${brief || "（没填名字）"} · ${lead.email}`, html };
}
