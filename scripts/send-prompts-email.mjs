/**
 * 英文提示词邮件（手动触发：.github/workflows/prompts-email.yml，2026-12-24 起）
 *
 * 收件人只有英文提示词库的订阅者（来源 prompts-en 开头，规则在 scripts/lib/newsletter.mjs 的 pickEnglishRecipients）。
 * 他们订阅时看到的承诺是「有值得一试的新提示词才发」，所以：
 *   - 每期只放最近 DAYS 天入库、带提示词、浏览量最高的几个（Claude 库 5 个 + Astra 库 3 个，选法在 scripts/lib/prompts-email.mjs）；
 *   - Claude 库凑不够 3 个新提示词就不发；
 *   - 没有定时，每一期都要人来决定发不发。
 *
 * 模式（MODE）：
 *   preview - 只把邮件 HTML 写到 PREVIEW_OUT（默认 /tmp/prompts-email.html），不读名单、不发送、不需要任何密钥
 *   test    - 只发给 ALERT_EMAIL 一封（默认），可以反复发
 *   all     - 发给全部英文订阅者；必须同时设置 CONFIRM=SEND。发之前检查每个链接都能打开。
 *             走发信账本（KV weekly-email:prompts-en-<期号>，和周报同一套）：一期只发一次，没发完再跑只补没发出的批次，KV 不通就不发。
 * 每封都带收件人自己的退订链接（邮件头一键退订 + 页脚链接，英文确认页）。
 *
 * 环境变量：
 *   ISSUE                     - 期号 = 截止日期 YYYY-MM-DD（默认今天，UTC），也是链接里的 utm_campaign
 *   DAYS                      - 往前看几天入库的作品（默认 14）
 *   NOTE                      - 可选，开头多写一段话（纯文本）。第一期用它说明为什么会收到
 *   EXCLUDE                   - 可选，这一期不放的作品：编号或详情页网址，逗号分隔，后面的顺延（2027-01-02 起）。
 *                               认不出来、或者哪个库都没有这个编号，就报错不发：敲错了不能当成没填
 *   RESEND_API_KEY / UNSUBSCRIBE_SECRET / ALERT_EMAIL / NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_KEY /
 *   KV_REST_API_URL / KV_REST_API_TOKEN - 同 send-weekly-email.mjs
 *   RESEND_FROM_EMAIL         - 发件人（默认 JasonZhu.AI <news@jasonzhu.ai>，和欢迎信一样）
 *   PROMPTS_EMAIL_REPLY_TO    - 回信地址（默认 jason@jasonzhu.ai）
 */
import { randomUUID } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { acquireLock, releaseLock } from "./lib/digest-email-ledger.mjs";
import { sendWithLedger } from "./lib/ledger-send.mjs";
import { PREVIEW_RECIPIENT, personalize, pickEnglishRecipients, requireUnsubscribeSecret } from "./lib/newsletter.mjs";
import { enoughToSend, formatViews, issueSubject, parseExclude, renderIssue, selectIssue } from "./lib/prompts-email.mjs";
import { sendBatch } from "./lib/resend-batch.mjs";

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "JasonZhu.AI <news@jasonzhu.ai>";
const REPLY_TO = process.env.PROMPTS_EMAIL_REPLY_TO || "jason@jasonzhu.ai";
const MODE = process.env.MODE || "test";
const ISSUE = process.env.ISSUE || new Date().toISOString().slice(0, 10);
const DAYS = Number(process.env.DAYS || 14);
const NOTE = (process.env.NOTE || "").trim();
const EXCLUDE = parseExclude(process.env.EXCLUDE);
// 第一个库决定这一期发不发；顺序就是邮件里的顺序
const LIBRARIES = [
  { key: "claude", path: "claude-opus-5-5", name: "Claude 5.5", take: 5, file: "src/content/opus-prompts/cases.json" },
  { key: "astra", path: "gpt-6-3-astra", name: "GPT-6.3 Astra", take: 3, file: "src/content/astra-prompts/gpt-6-3-astra.json" },
];

function fail(message) {
  console.error(`❌ ${message}`);
  process.exit(1);
}

function loadSections() {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ISSUE)) fail(`ISSUE "${ISSUE}" is not a date (YYYY-MM-DD)`);
  if (!(DAYS >= 1 && DAYS <= 60)) fail(`DAYS "${process.env.DAYS}" should be between 1 and 60`);
  if (EXCLUDE.bad.length) fail(`EXCLUDE: these aren't a work id or a link ending in one, not sending: ${EXCLUDE.bad.join(", ")}`);
  const libraries = LIBRARIES.map((lib) => {
    const data = JSON.parse(fs.readFileSync(path.join(process.cwd(), lib.file), "utf-8"));
    return { ...lib, cases: Array.isArray(data) ? data : data.cases };
  });
  const known = new Set(libraries.flatMap((lib) => lib.cases.map((c) => String(c.id))));
  const unknown = EXCLUDE.ids.filter((id) => !known.has(id));
  if (unknown.length) fail(`EXCLUDE: no work with id ${unknown.join(", ")} in any library (typo?), not sending`);
  return selectIssue({ libraries, today: ISSUE, days: DAYS, exclude: EXCLUDE.ids });
}

/** 发出去之前每个作品的链接都要能打开：数据里有、线上还没部署的详情页会是 404 */
async function checkLinks(sections) {
  const bad = [];
  for (const item of sections.flatMap((s) => s.items)) {
    let status = 0;
    try {
      status = (await fetch(item.url, { redirect: "manual", signal: AbortSignal.timeout(20_000) })).status;
    } catch {
      // 留 0
    }
    if (status !== 200) bad.push(`${item.url} → ${status || "no response"}`);
  }
  if (bad.length) fail(`these links don't open, not sending:\n   ${bad.join("\n   ")}`);
  console.log("🔗 every link in the email returns 200");
}

// test 模式：退订链接用 ALERT_EMAIL 自己那一行；不在表里（或没配 Supabase）就用假 id，点开显示「链接无效」
async function testRecipient(email) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY;
  if (supabaseUrl && supabaseKey) {
    const { createClient } = await import("@supabase/supabase-js");
    const { data } = await createClient(supabaseUrl, supabaseKey).from("subscribers").select("id, email").eq("email", email.trim().toLowerCase()).maybeSingle();
    if (data) return data;
  }
  console.log("⚠️  ALERT_EMAIL isn't in the subscribers table (or Supabase isn't configured): the unsubscribe link uses a placeholder id");
  return { id: PREVIEW_RECIPIENT.id, email };
}

/** test：只发给 ALERT_EMAIL 一封，不记账本（可以反复发） */
async function sendTest(subject, html) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) fail("RESEND_API_KEY not set");
  if (!process.env.ALERT_EMAIL) fail("ALERT_EMAIL not set: test mode has nobody to send to");
  const row = await testRecipient(process.env.ALERT_EMAIL);
  const own = await personalize(html, row, { lang: "en" });
  const result = await sendBatch(
    [{ from: FROM_EMAIL, to: row.email, subject, html: own.html, headers: own.headers, reply_to: REPLY_TO }],
    `prompts-email-test/${ISSUE}/${randomUUID()}`,
    "test",
    resendKey
  );
  if (!result.ok) fail(`test email not sent: ${result.error}`);
  console.log("\n✅ 1/1 sent to ALERT_EMAIL");
}

/** all：按账本发给全部英文订阅者。返回退出码 */
async function sendAll(subject, html) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) fail("RESEND_API_KEY not set");
  if (process.env.CONFIRM !== "SEND") fail("MODE=all sends to every English prompt-library subscriber: set CONFIRM=SEND to go ahead");
  // 借周报那一类账本（留 180 天）：id 是 weekly:<slug>，这里的 slug 是 prompts-en-<期号>
  const id = `weekly:prompts-en-${ISSUE}`;
  const owner = `${process.env.GITHUB_RUN_ID ? `run ${process.env.GITHUB_RUN_ID}.${process.env.GITHUB_RUN_ATTEMPT || 1}` : os.hostname()} ${randomUUID()}`;
  try {
    if (!(await acquireLock(id, owner))) {
      console.error(`❌ Another process is sending issue ${ISSUE} right now, not sending`);
      return 1;
    }
  } catch (err) {
    console.error(`❌ Send ledger unavailable, not sending (can't tell whether this issue already went out): ${err.message}`);
    return 1;
  }
  try {
    return await sendWithLedger({
      id,
      keyPrefix: `prompts-email/${ISSUE}`,
      html,
      subject,
      from: FROM_EMAIL,
      resendKey,
      run: process.env.GH_RUN_URL || `local (${os.hostname()})`,
      pick: pickEnglishRecipients,
      lang: "en",
      replyTo: REPLY_TO,
    });
  } finally {
    await releaseLock(id, owner).catch((err) => console.error(`⚠️  Couldn't release the send lock (it expires by itself in 30 minutes): ${err.message}`));
  }
}

async function main() {
  const sections = loadSections();
  const subject = issueSubject(sections);
  console.log(`\n📧 Prompts email, issue ${ISSUE} (works added in the last ${DAYS} days), mode ${MODE}`);
  console.log(`   Subject: ${subject}`);
  for (const s of sections) {
    console.log(`   ${s.name}: ${s.items.length} picked (library has ${s.works} works, ${s.withPrompt} with a prompt${s.isNew ? ", new library" : ""})`);
    for (const item of s.items) console.log(`     ${formatViews(item.views).padStart(5)}  ${item.id}  ${item.title}`);
    for (const x of s.excluded) console.log(`     left out (EXCLUDE)  ${x.id}  ${x.title}`);
  }
  const leftOut = new Set(sections.flatMap((s) => s.excluded.map((x) => x.id)));
  for (const id of EXCLUDE.ids.filter((x) => !leftOut.has(x))) {
    console.log(`⚠️  EXCLUDE ${id} isn't a candidate for this issue (no prompt, no English title, or added outside the window): it changes nothing`);
  }
  const html = renderIssue({ sections, issue: ISSUE, days: DAYS, note: NOTE });

  if (MODE === "preview") {
    const out = process.env.PREVIEW_OUT || "/tmp/prompts-email.html";
    const sample = await personalize(html, PREVIEW_RECIPIENT, { lang: "en", secret: process.env.UNSUBSCRIBE_SECRET || "preview-only" });
    fs.writeFileSync(out, sample.html);
    console.log(`📝 preview written: ${out}${enoughToSend(sections) ? "" : "  (not enough new prompts: test / all would refuse to send this issue)"}`);
    return;
  }
  if (!enoughToSend(sections)) fail(`only ${sections[0]?.items.length || 0} new ${LIBRARIES[0].name} prompts in the last ${DAYS} days: not worth an email, not sending`);
  // 发出去的邮件必须带能用的退订链接：缺 secret 就不发
  try {
    requireUnsubscribeSecret();
  } catch (err) {
    fail(err.message);
  }
  await checkLinks(sections);
  if (MODE === "test") return sendTest(subject, html);
  if (MODE !== "all") fail(`unknown MODE: ${MODE}`);
  process.exitCode = await sendAll(subject, html);
}

main().catch((err) => fail(`fatal: ${err.message}`));
