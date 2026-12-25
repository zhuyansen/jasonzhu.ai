import test from "node:test";
import assert from "node:assert/strict";
import { classifyLead, emailSafeReport, failedByPriority } from "../src/lib/clinic-gate.ts";
import { renderClinicLeadNotification, renderClinicReportEmail } from "../src/lib/clinic-lead-email.ts";

// 被体检的网站能控制的字符串：标题、JSON-LD 里的公司名、robots.txt 片段都会进 detail 和修复指令
const HOSTILE = `<a href="https://evil.example/login">Click to verify</a><img src=x onerror=alert(1)>"'&`;

function report(failedCount = 7) {
  const failed = Array.from({ length: failedCount }, (_, i) => ({
    key: `cat.f${i}`,
    categoryKey: "cat",
    title: { zh: `失败项${i}`, en: `Failed check ${i}` },
    whyItMatters: { zh: "原因", en: "why" },
    status: "failed",
    score: 0,
    maxScore: 8 - i,
    ...(i === 6 ? { experimental: true } : {}),
    detail: `detail-${i} ${HOSTILE}`,
    prompt: { zh: `修复-${i} ${HOSTILE}`, en: `fix-${i} ${HOSTILE}` },
  }));
  const passed = { ...failed[0], key: "cat.p0", status: "passed", score: 3, maxScore: 3, detail: "ok", prompt: null };
  return {
    domain: "sifely.com",
    finalUrl: "https://sifely.com/",
    scannedAt: "2026-12-05T00:00:00.000Z",
    score: 70,
    grade: "B",
    label: { zh: "标签", en: "label" },
    categories: [{ key: "cat", level: 1, name: { zh: "关", en: "Level" }, earned: 3, max: 40, checks: [passed, ...failed] }],
    passedKeys: ["cat.p0"],
    failedKeys: failed.map((c) => c.key),
    combinedPrompt: { zh: `完整指令 ${HOSTILE}`, en: `FULL PROMPT ${HOSTILE}` },
  };
}

function lead(over = {}) {
  const email = over.email || "jane@sifely.com";
  return {
    email,
    domain: "sifely.com",
    score: 70,
    grade: "B",
    failedCount: 7,
    lang: "en",
    source: "matrix",
    signals: classifyLead(email, "sifely.com"),
    country: "US",
    referrer: "t.co",
    utmSource: null,
    scannedAt: "2026-12-05T00:00:00.000Z",
    ts: "2026-12-05T08:30:00.000Z",
    ...over,
  };
}

/** 邮件 HTML 里不该出现任何来自对方网站的活标签 */
function assertNoInjectedMarkup(html) {
  assert.ok(!html.includes("<a href=\"https://evil.example"), "对方的链接成了真链接");
  assert.ok(!/<img[^>]+onerror/i.test(html), "对方的 <img onerror> 没被转义");
  assert.ok(html.includes("&lt;a href=&quot;https://evil.example/login&quot;&gt;"), "对方的文字应该转义后原样显示");
  // 邮件里所有链接只指向本站、被体检的域名和 mailto
  for (const m of html.matchAll(/href="([^"]+)"/g)) {
    assert.match(m[1], /^(https:\/\/jasonzhu\.ai\/|https:\/\/sifely\.com$|mailto:)/, `意外的链接 ${m[1]}`);
  }
}

test("报告邮件：英文版列全部失败项、带完整修复 Prompt，对方网站的文字全部转义", () => {
  const r = report();
  const { subject, html, text } = renderClinicReportEmail(lead(), r, failedByPriority(r));
  assert.equal(subject, "sifely.com: 70/100 on AI readiness, with your full fix list");
  assert.match(html, /Score 70\/100 \(Grade B\) · 1 of 8 checks passed · 7 to fix/);
  for (let i = 0; i < 7; i++) assert.ok(html.includes(`Failed check ${i}`), `缺第 ${i} 项`);
  assert.ok(html.includes("Experimental · optional"), "实验标准没标出来");
  assert.ok(html.indexOf("Failed check 6") > html.indexOf("Failed check 5"), "实验标准应该排在核心检查后面");
  assert.ok(html.includes("FULL PROMPT"), "缺合并好的修复 Prompt");
  assert.ok(html.includes("https://jasonzhu.ai/en/go-global/ai-readiness?domain=sifely.com"));
  assert.ok(html.includes("founding GEO case studies") && html.includes("sifely.com considered"), "缺种子案例邀请");
  assert.ok(html.includes("$500–$1,000") && text.includes("$500–$1,000"), "种子案例的成本价要一次写清");
  assert.ok(html.includes("you have not been added to any mailing list"));
  assert.ok(!html.includes("{domain}"), "占位符没替换");
  assertNoInjectedMarkup(html);
  // 纯文本版是给不渲染 HTML 的客户端看的，内容同样齐全
  assert.ok(text.includes("FULL PROMPT") && text.includes("1. Failed check 0 (+8)"));
});

test("报告邮件：中文版、全部通过的报告", () => {
  const r = report();
  const zh = renderClinicReportEmail(lead({ lang: "zh" }), r, failedByPriority(r));
  assert.equal(zh.subject, "sifely.com 的 AI 可读性体检：70 分，完整整改清单在这里");
  assert.ok(zh.html.includes("得分 70/100（B 级）· 8 项检查通过 1 项 · 待修 7 项"));
  assert.ok(zh.html.includes("完整指令") && zh.html.includes("首批 GEO 案例") && zh.html.includes("成本价收 $500–$1,000"));
  assert.ok(zh.html.includes("https://jasonzhu.ai/zh/go-global/ai-readiness?domain=sifely.com"));
  assertNoInjectedMarkup(zh.html);

  const clean = { ...report(0), score: 100, grade: "A" };
  const ok = renderClinicReportEmail(lead({ score: 100, grade: "A", failedCount: 0 }), clean, []);
  assert.ok(ok.html.includes("Every check passed. Nothing to fix."));
  assert.ok(!ok.html.includes("<table"), "没有失败项时不该有表格");
});

test("线索通知：分级、邮箱、最该先修的 5 项，回信提示；对方网站的文字全部转义", () => {
  const r = report();
  const hot = renderClinicLeadNotification(lead(), r, failedByPriority(r), { kv: true, supabase: true }, true);
  assert.equal(hot.subject, "🩺 急诊室线索［热］sifely.com 70 分 · jane@sifely.com");
  assert.ok(hot.html.includes("邮箱和网站同域名"));
  assert.ok(hot.html.includes("邮箱没验证过"), "要提醒邮箱可能是别人填的");
  assert.ok(hot.html.includes('href="mailto:jane@sifely.com"') && hot.html.includes("公司邮箱"));
  assert.ok(hot.html.includes("70 分 / B 级 · 待修 7 项"));
  assert.ok(hot.html.includes("t.co") && hot.html.includes("US"));
  assert.equal((hot.html.match(/<li /g) || []).length, 5, "只列最该先修的 5 项");
  assert.ok(hot.html.includes("完整报告已经发到对方邮箱"));
  assert.ok(!hot.html.includes("唯一的记录"));
  assertNoInjectedMarkup(hot.html);

  const cool = renderClinicLeadNotification(lead({ email: "someone@gmail.com" }), r, failedByPriority(r), { kv: false, supabase: false }, false);
  assert.match(cool.subject, /［凉］/);
  assert.ok(cool.html.includes("个人邮箱"));
  assert.ok(cool.html.includes("完整报告邮件没发出去"));
  assert.ok(cool.html.includes("这封邮件是唯一的记录"), "两处都没存下时要提醒手动存");

  const warm = renderClinicLeadNotification(lead({ email: "amy@agency.io" }), r, failedByPriority(r), { kv: true, supabase: false }, true);
  assert.match(warm.subject, /［温］/);
});

test("线索通知：邮箱本身带特殊字符也转义", () => {
  const r = report();
  const weird = `"><img src=x onerror=1>@sifely.com`;
  const n = renderClinicLeadNotification(lead({ email: weird }), r, failedByPriority(r), { kv: true, supabase: true }, true);
  assert.ok(!/<img[^>]+onerror=1/.test(n.html));
});

test("发信前过 emailSafeReport：对方网站写的外站链接连文字都不出现在邮件里", () => {
  for (const lang of ["en", "zh"]) {
    const safe = emailSafeReport(report(), lang);
    const { html, text } = renderClinicReportEmail(lead({ lang }), safe, failedByPriority(safe));
    assert.ok(!html.includes("evil.example") && !text.includes("evil.example"), lang);
    assert.ok(!/<img[^>]+onerror/i.test(html), "转义还在");
  }
  const safeZh = emailSafeReport(report(), "zh");
  const n = renderClinicLeadNotification(lead(), safeZh, failedByPriority(safeZh), { kv: true, supabase: true }, true);
  assert.ok(!n.html.includes("evil.example"));
});

test("报告邮件：没测出来的项不算通过，也不说「全部通过」，单独列出来让对方自己核对", () => {
  const r = report(0);
  r.categories[0].checks.push({
    key: "cat.u0",
    categoryKey: "cat",
    title: { zh: "AI 聊天助手实时抓取放行", en: "Live AI Assistants fetch allowed" },
    whyItMatters: { zh: "原因", en: "why" },
    status: "untested",
    score: 0,
    maxScore: 4,
    detail: "拒绝了测试请求：ChatGPT-User（HTTP 403）。这一项不计分。",
    prompt: { zh: "这是一条线索，先去日志里核对。", en: "This is a lead. Check your logs first." },
  });
  r.untestedKeys = ["cat.u0"];
  const safe = emailSafeReport(r, "zh");
  const zh = renderClinicReportEmail(lead({ lang: "zh" }), safe, failedByPriority(safe));
  // 2 项里 1 项通过、0 项待修、1 项没测出来
  assert.match(zh.text, /2 项检查通过 1 项 · 待修 0 项 · 没测出来 1 项/);
  assert.doesNotMatch(zh.text, /全部检查都通过了/);
  assert.match(zh.text, /没测出来、需要你自己核对/);
  assert.match(zh.text, /拒绝了测试请求：ChatGPT-User/);
  assert.match(zh.html, /AI 聊天助手实时抓取放行/);
  const en = renderClinicReportEmail(lead({ lang: "en" }), emailSafeReport(r, "en"), []);
  assert.match(en.text, /1 of 2 checks passed · 0 to fix · 1 not tested/);
  assert.doesNotMatch(en.text, /Every check passed/);
  assert.match(en.text, /Check your logs first/);
});
