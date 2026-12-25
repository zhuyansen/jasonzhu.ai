/**
 * 急诊室两封邮件的内容：给对方的完整报告、给 Jason 的即时线索通知。发信和存线索在 clinic-lead.ts。
 *
 * 邮件里所有来自被体检网站的文字（实测证据、修复指令里会带对方的标题、robots.txt 片段、JSON-LD 里的公司名）
 * 都当不可信内容转义：对方完全控制这些字符串，不转义就能往收件箱里塞链接和假按钮。
 * 传进来的报告要先过 clinic-gate.ts 的 emailSafeReport（隐去不属于那个网站的网址、截短证据），clinic-lead.ts 发信前做了。
 * 这个文件不引任何模块（类型除外），node --test 能直接 import（tests/clinic-lead-email.test.mjs）。
 */
import type { CheckResult, ScanReport } from "./ai-readiness-scanner";
import type { LeadSignals } from "./clinic-gate";

const SITE_URL = "https://jasonzhu.ai";

/**
 * 报告邮件结尾的种子案例邀请：在找 3 个品牌做首批案例、按成本价收多少、怎么报名。
 * 价格一次写清（2026-12-05 Jason 定的：首批按成本价 $500–$1,000 换公开署名案例）：不写的话对方会当成免费，
 * 回信再报价就像先免费后收费；付过钱的客户才会安排人改站，没人改站就没有「改造后」那次测量。
 * 要改说法、或者名额满了要撤掉，改这里（设成 null 就不出现）。
 */
const SEED_CASE_INVITE: { zh: string; en: string } | null = {
  zh: "这份体检只看技术底座：AI 爬虫和助手能不能进来、读不读得懂。它不回答「买家问 ChatGPT、Perplexity、Google AI 时会不会推荐你」，那要拿你这个品类的真实问题去实测。我正在找 3 个出海品牌做首批 GEO 案例：30 天，改造前后各测一次，结果经你同意后署名公开。首批按成本价收 $500–$1,000（覆盖测量接口费用和工时），正式的 30 天冲刺是 $3,500 起。想让 {domain} 进来的话，直接回这封邮件，告诉我 3 个你的买家会问 AI 的问题。",
  en: "This audit covers the technical base: whether AI crawlers and assistants can get in and read the site. It does not tell you whether ChatGPT, Perplexity or Google AI recommend you when buyers ask. That takes a prompt panel run on real questions from your category. I am looking for 3 brands to work with as founding GEO case studies: 30 days, measured before and after, published under your brand name only with your permission. Founding cases are priced at cost, $500–$1,000 (measurement API fees and working hours); the regular 30-day sprint starts at $3,500. If you would like {domain} considered, reply to this email with 3 questions your buyers ask AI.",
};

export interface ClinicLead {
  email: string;
  domain: string;
  score: number;
  grade: string;
  failedCount: number;
  lang: "zh" | "en";
  /** 从哪个入口留的邮箱：matrix（明细上方的解锁卡）/ workbench（一键修复区）/ recheck（页底 14 天复测）/ monitor（旧接口） */
  source: string;
  signals: LeadSignals;
  country: string | null;
  /** 访客进站时的来源域名（t.co、chatgpt.com…），页面传过来的 */
  referrer: string | null;
  utmSource: string | null;
  /** 解锁的是库里哪一次体检（报告的 scannedAt）；现扫、库里没有对应记录的是 null */
  scannedAt: string | null;
  ts: string;
}

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const TIER_LABEL: Record<LeadSignals["tier"], string> = {
  hot: "🔥 热：邮箱和网站同域名，多半就是这个站的人",
  warm: "🟡 温：别的公司邮箱（代运营 / 同行 / 集团）",
  cool: "⚪ 凉：个人邮箱",
};

const reportUrl = (lead: Pick<ClinicLead, "lang" | "domain">) =>
  `${SITE_URL}/${lead.lang}/go-global/ai-readiness?domain=${encodeURIComponent(lead.domain)}`;

/** 给对方的完整报告：全部失败项（按该先修的顺序）的实测证据 + 合并好的修复 Prompt。 */
export function renderClinicReportEmail(
  lead: ClinicLead,
  report: ScanReport,
  /** 没通过的检查项，按该先修的顺序（clinic-gate.ts 的 failedByPriority） */
  failed: CheckResult[]
): { subject: string; html: string; text: string } {
  const zh = lead.lang === "zh";
  const total = report.categories.reduce((n, c) => n + c.checks.length, 0);
  // 没测出来的项（我们的测试请求被拒或没回应）：不算通过，也不算待修，单独列出来让对方自己去日志里核对
  const untested = report.categories.flatMap((c) => c.checks).filter((c) => c.status === "untested");
  const passedCount = total - failed.length - untested.length;
  const url = reportUrl(lead);
  const invite = SEED_CASE_INVITE?.[lead.lang].replace("{domain}", lead.domain) ?? null;
  const s = zh
    ? {
        subject: `${lead.domain} 的 AI 可读性体检：${report.score} 分，完整整改清单在这里`,
        hi: "你好，",
        intro: `这是你在 JasonZhu.AI 解锁的 ${lead.domain} 完整体检报告。`,
        summary: `得分 ${report.score}/100（${report.grade} 级）· ${total} 项检查通过 ${passedCount} 项 · 待修 ${failed.length} 项${untested.length ? ` · 没测出来 ${untested.length} 项` : ""}`,
        open: "打开在线报告",
        fixTitle: "先修哪几项（核心检查在前，按能补回的分数排）",
        cols: ["#", "检查项", "能补回", "实测结果"],
        optional: "实验标准 · 选做",
        promptTitle: "把整份清单交给 Cursor 或 Claude Code",
        promptHint: "下面这段是按本次实测结果生成的完整修复指令，整段复制给你的 AI 编程助手即可。",
        allPassed: untested.length ? "能测的检查都通过了，没有待修项。" : "全部检查都通过了，没有待修项。",
        leadsTitle: "没测出来、需要你自己核对的（不计分）",
        leadsHint: "这几项是我们从自己的服务器发测试请求时被拒或没回应。它说明不了真实爬虫的情况，要看你自己的 CDN / 防火墙日志。",
        why: `你收到这封邮件，是因为有人在 jasonzhu.ai 用这个邮箱解锁了 ${lead.domain} 的报告。如果不是你，忽略即可：我们不会因此给你发任何别的邮件，也没有把你加进任何邮件列表。`,
        sign: "Jason Zhu（祝彦森）",
      }
    : {
        subject: `${lead.domain}: ${report.score}/100 on AI readiness, with your full fix list`,
        hi: "Hi,",
        intro: `Here is the full AI readiness report you unlocked for ${lead.domain} on JasonZhu.AI.`,
        summary: `Score ${report.score}/100 (Grade ${report.grade}) · ${passedCount} of ${total} checks passed · ${failed.length} to fix${untested.length ? ` · ${untested.length} not tested` : ""}`,
        open: "Open the live report",
        fixTitle: "What to fix first (core checks first, then by points you get back)",
        cols: ["#", "Check", "Points back", "What we found"],
        optional: "Experimental · optional",
        promptTitle: "Hand the whole list to Cursor or Claude Code",
        promptHint: "This prompt was generated from your audit results. Paste it into your AI coding assistant as is.",
        allPassed: untested.length ? "Every check we could test passed. Nothing to fix." : "Every check passed. Nothing to fix.",
        leadsTitle: "Not tested: only you can check these (not scored)",
        leadsHint: "Our test requests for these were refused or got no answer. That says nothing certain about the real crawlers; your own CDN or firewall logs do.",
        why: `You are receiving this because someone used this address at jasonzhu.ai to unlock the report for ${lead.domain}. If that was not you, ignore it: you will not receive anything else from us and you have not been added to any mailing list.`,
        sign: "Jason Zhu",
      };

  const th = "padding:8px 10px;text-align:left;font-size:12px;color:#6b7280;border-bottom:1px solid #e5e7eb";
  const td = "padding:8px 10px;font-size:13px;line-height:1.5;color:#1f2937;border-bottom:1px solid #f3f4f6;vertical-align:top";
  const rows = failed
    .map(
      (c, i) =>
        `<tr><td style="${td};color:#9ca3af">${i + 1}</td><td style="${td}"><b>${esc(c.title[lead.lang])}</b>${
          c.experimental ? `<br><span style="font-size:11px;color:#9ca3af">${s.optional}</span>` : ""
        }</td><td style="${td};white-space:nowrap">+${c.maxScore - c.score}</td><td style="${td};color:#4b5563;word-break:break-word">${esc(c.detail)}</td></tr>`
    )
    .join("");
  const leadRows = untested
    .map(
      (c) =>
        `<tr><td style="${td}"><b>${esc(c.title[lead.lang])}</b></td><td style="${td};color:#4b5563;word-break:break-word">${esc(c.detail)}${
          c.prompt ? `<br><span style="color:#374151">${esc(c.prompt[lead.lang]).replace(/\n/g, "<br>")}</span>` : ""
        }</td></tr>`
    )
    .join("");
  const p = "margin:0 0 16px;font-size:15px;line-height:1.7";
  const h = "margin:28px 0 10px;font-size:15px;font-weight:700;color:#111827";
  const html = `<!doctype html><html><body style="margin:0;background:#f5f7fb;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Helvetica Neue',Arial,sans-serif;color:#1f2937">
<div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px 28px">
<p style="${p}">${s.hi}</p>
<p style="${p}">${esc(s.intro)}</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.7;font-weight:600">${esc(s.summary)}</p>
<p style="margin:0 0 8px"><a href="${esc(url)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 22px;border-radius:10px">${s.open}</a></p>
${
  failed.length
    ? `<p style="${h}">${s.fixTitle}</p>
<table style="width:100%;border-collapse:collapse"><tr>${s.cols.map((c) => `<th style="${th}">${c}</th>`).join("")}</tr>${rows}</table>
<p style="${h}">${s.promptTitle}</p>
<p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#6b7280">${s.promptHint}</p>
<pre style="margin:0;background:#111827;color:#f3f4f6;border-radius:10px;padding:14px;font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(report.combinedPrompt[lead.lang])}</pre>`
    : `<p style="${p}">${s.allPassed}</p>`
}
${
  untested.length
    ? `<p style="${h}">${s.leadsTitle}</p>
<p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#6b7280">${s.leadsHint}</p>
<table style="width:100%;border-collapse:collapse">${leadRows}</table>`
    : ""
}
${invite ? `<p style="margin:28px 0 16px;font-size:14px;line-height:1.7;color:#374151;border-top:1px solid #e5e7eb;padding-top:20px">${esc(invite)}</p>` : ""}
<p style="margin:20px 0 0;font-size:14px;color:#374151">${s.sign} · <a href="${SITE_URL}/${lead.lang}" style="color:#2563eb;text-decoration:none">jasonzhu.ai</a></p>
<p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#9ca3af">${esc(s.why)}</p>
</div></body></html>`;

  const text = [
    s.hi,
    s.intro,
    s.summary,
    `${s.open}: ${url}`,
    ...(failed.length
      ? [
          s.fixTitle,
          failed.map((c, i) => `${i + 1}. ${c.title[lead.lang]} (+${c.maxScore - c.score}) — ${c.detail}`).join("\n"),
          s.promptTitle,
          report.combinedPrompt[lead.lang],
        ]
      : [s.allPassed]),
    ...(untested.length
      ? [
          s.leadsTitle,
          s.leadsHint,
          untested.map((c) => `- ${c.title[lead.lang]}: ${c.detail}${c.prompt ? `\n  ${c.prompt[lead.lang]}` : ""}`).join("\n"),
        ]
      : []),
    ...(invite ? [invite] : []),
    `${s.sign} · jasonzhu.ai`,
    s.why,
  ].join("\n\n");
  return { subject: s.subject, html, text };
}

/** 给 Jason 的即时线索通知。回信地址由发信方设成线索的邮箱。 */
export function renderClinicLeadNotification(
  lead: ClinicLead,
  report: ScanReport,
  /** 没通过的检查项，按该先修的顺序 */
  failed: CheckResult[],
  saved: { kv: boolean; supabase: boolean },
  reportEmailed: boolean
): { subject: string; html: string } {
  const top = failed.slice(0, 5);
  const tierShort = { hot: "热", warm: "温", cool: "凉" }[lead.signals.tier];
  const label = "padding:5px 14px 5px 0;color:#888;white-space:nowrap;vertical-align:top";
  const row = (k: string, v: string) => `<tr><td style="${label}">${k}</td><td style="padding:5px 0">${v}</td></tr>`;
  const url = reportUrl({ lang: "zh", domain: lead.domain });
  const notSaved = !saved.kv && !saved.supabase;
  const html = `<div style="font-family:-apple-system,'PingFang SC',sans-serif;max-width:600px;margin:0 auto;color:#111;font-size:14px;line-height:1.6">
<p style="margin:0 0 6px;font-size:16px"><b>🩺 急诊室新线索 · ${esc(lead.domain)}</b></p>
<p style="margin:0 0 4px;color:#374151">${TIER_LABEL[lead.signals.tier]}</p>
<p style="margin:0 0 14px;font-size:12px;color:#9ca3af">邮箱没验证过：表单里谁都能填别人的邮箱。回信别默认对方主动要过这份报告，先问一句。</p>
<table style="border-collapse:collapse;font-size:14px;color:#1f2937">
${row("邮箱", `<a href="mailto:${esc(lead.email)}">${esc(lead.email)}</a>（${lead.signals.emailType === "work" ? "公司邮箱" : "个人邮箱"}）`)}
${row("体检的网站", `<a href="https://${esc(lead.domain)}">${esc(lead.domain)}</a> · <a href="${esc(url)}">看报告</a>`)}
${row("得分", `${lead.score} 分 / ${esc(lead.grade)} 级 · 待修 ${lead.failedCount} 项`)}
${row("页面语言", lead.lang === "zh" ? "中文" : "英文")}
${row("国家 / 地区", esc(lead.country || "—"))}
${row("从哪来", esc([lead.referrer, lead.utmSource && `utm_source=${lead.utmSource}`].filter(Boolean).join(" · ") || "—"))}
${row("留邮箱的位置", esc(lead.source))}
${row("时间", esc(lead.ts.replace("T", " ").slice(0, 16)) + " UTC")}
</table>
${
  top.length
    ? `<p style="margin:18px 0 6px;color:#374151"><b>最该先修的 ${top.length} 项</b>（回信时可以直接引用）</p>
<ol style="margin:0;padding-left:20px;color:#374151">${top
        .map((c) => `<li style="margin:0 0 4px">${esc(c.title.zh)}（+${c.maxScore - c.score} 分）：${esc(c.detail)}</li>`)
        .join("")}</ol>`
    : ""
}
<p style="margin:18px 0 0;color:#374151">直接回复这封邮件就是回给对方（回信地址是 ${esc(lead.email)}）。${
    reportEmailed ? "完整报告已经发到对方邮箱。" : "⚠️ 完整报告邮件没发出去（发信失败或这个邮箱今天已经发过 3 次），对方页面上已经解锁。"
  }</p>
${notSaved ? `<p style="margin:10px 0 0;color:#b91c1c">⚠️ 这条线索没写进 Supabase 也没写进 KV，这封邮件是唯一的记录，请手动存一下。</p>` : ""}
</div>`;
  return { subject: `🩺 急诊室线索［${tierShort}］${lead.domain} ${lead.score} 分 · ${lead.email}`, html };
}
