/**
 * 群发邮件共用：谁能收、每封带收件人自己的退订链接（2026-11-06 起）。
 * 快讯 send-digest-email.mjs 和周报 send-weekly-email.mjs 都从这里取人；以后新加的群发（包括英文邮件）也走这里，
 * 别再各写一份过滤规则。退订链接的签名见 src/lib/unsubscribe-token.ts（Node 22.18+ 能直接 import .ts）。
 */
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { unsubscribeUrls } from "../../src/lib/unsubscribe-token.ts";

// 2026-04-29 到 05-03 灌进来的假订阅（3,957 行，经过和数字见 subscriber-flood.json）：不发信，日报也不算。
// 规则 = 这几天 + 那六个博客订阅框；同一时间段从别的入口来的、这六个订阅框在别的日子收到的都是真订阅。
const FLOOD = JSON.parse(fs.readFileSync(new URL("./subscriber-flood.json", import.meta.url), "utf8"));
const FLOOD_SOURCES = new Set(FLOOD.sources);
export function isFlood(row) {
  const day = String(row.subscribed_at || "").slice(0, 10); // UTC 日期
  return day >= FLOOD.from && day <= FLOOD.to && FLOOD_SOURCES.has(row.source);
}

// 测试订阅留下的保留域名地址（example.com 之类）。Resend 会把含它们的整批 50 封一起拒掉（422），
// 以前每天第 4、5 批共 100 个真订阅者因此收不到。
export const TEST_ADDRESS = /@(([^@]+\.)?example\.(com|net|org)|[^@]+\.(test|example|invalid|localhost))$/i;

// 英文提示词库的订阅者（来源以 prompts-en 开头）：订阅时只答应「有值得一试的新提示词才发」，不发中文快讯和周报。
// 2026-10-27 到 11-06 这批人（83 个）每天都收到了中文快讯，11-06 起剔除。
export const ENGLISH_LIST = /^prompts-en/;

// 收件地址的基本形状（2026-12-26 起）。Resend 遇到不合格式的地址，会把含它的整批 50 封一起拒掉（422 Invalid `to` field）：
// 12-25 改成读全表后，名单里带进来一个 4 月的坏地址（6 个字符，域名后缀不足两个字母），当晚第 13 批 50 人没收到快讯。
// 规则照常见校验库的写法，比 RFC 严：宁可少发一个写法古怪的地址，也不让它连累同批的 49 个人。
export const SENDABLE_ADDRESS = /^(?!\.)(?!.*\.\.)[A-Za-z0-9_'+\-.]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

/** 页脚退订链接的占位符：邮件 HTML 先整封生成一次，发出前每封换成收件人自己的链接 */
export const UNSUBSCRIBE_PLACEHOLDER = "%%UNSUBSCRIBE_URL%%";

/** MODE=preview 用的假收件人：链接格式和真的一样，但库里没有这个 id，点开是「链接无效」 */
export const PREVIEW_RECIPIENT = { id: "00000000-0000-4000-8000-000000000000", email: "preview@example.com" };

/** 一页一页读到底：fetchPage(from, to) 返回这一段的行，读到不满一页为止（Supabase 一次最多给 1000 行） */
export async function fetchAllPages(fetchPage, pageSize = 1000) {
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

/**
 * 读全部订阅者（id、邮箱、来源、订阅时间、退订时间），按订阅时间从新到旧，分页读到底。
 * 2026-12-24 以前这里没分页，只读得到最新的 1000 个（Supabase max-rows）；那 1000 个里有 163 个是 4 月底灌水的假邮箱，
 * 而 4 月 13–28 日的 317 个真订阅者排在 1000 个之外、一直收不到。Jason 12-24 同意改成：读全表，灌水那批不发。
 * 还没跑 supabase/add-unsubscribed-at.sql 时这里报错：宁可不发，也不给退订的人发。
 */
export async function fetchSubscribers() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error("Supabase not configured");
  const client = createClient(url, key, { auth: { persistSession: false } });
  return fetchAllPages(async (from, to) => {
    const { data, error } = await client
      .from("subscribers")
      .select("id, email, source, subscribed_at, unsubscribed_at")
      .order("subscribed_at", { ascending: false })
      .order("id", { ascending: true }) // 同一时刻订阅的行要有固定顺序，不然翻页会重或漏
      .range(from, to);
    if (error) throw new Error(`failed to fetch subscribers: ${error.message}`);
    return data || [];
  });
}

/** 从读到的订阅者里挑收件人：跳过已退订、测试地址、英文库订阅者、4 月底灌水那批、地址不合格式的 */
export function pickRecipients(rows) {
  const skipped = { unsubscribed: 0, test: 0, english: 0, flood: 0, invalid: 0 };
  const recipients = [];
  for (const row of rows) {
    if (row.unsubscribed_at) skipped.unsubscribed++;
    else if (TEST_ADDRESS.test(row.email || "")) skipped.test++;
    else if (ENGLISH_LIST.test(row.source || "")) skipped.english++;
    else if (isFlood(row)) skipped.flood++;
    else if (!SENDABLE_ADDRESS.test(row.email || "")) skipped.invalid++;
    else recipients.push(row);
  }
  return { recipients, skipped };
}

/**
 * 英文提示词邮件（scripts/send-prompts-email.mjs）的收件人：只要英文库订阅者（来源 prompts-en 开头），
 * 跳过已退订、测试地址和地址不合格式的。别的来源一律不发：他们订的是中文快讯。
 */
export function pickEnglishRecipients(rows) {
  const skipped = { unsubscribed: 0, test: 0, invalid: 0, other: 0 };
  const recipients = [];
  for (const row of rows) {
    if (!ENGLISH_LIST.test(row.source || "")) skipped.other++;
    else if (row.unsubscribed_at) skipped.unsubscribed++;
    else if (TEST_ADDRESS.test(row.email || "")) skipped.test++;
    else if (!SENDABLE_ADDRESS.test(row.email || "")) skipped.invalid++;
    else recipients.push(row);
  }
  return { recipients, skipped };
}

/** 没有 UNSUBSCRIBE_SECRET 就不发：发出去的邮件里不会有能用的退订链接 */
export function requireUnsubscribeSecret() {
  if (!process.env.UNSUBSCRIBE_SECRET) {
    throw new Error("UNSUBSCRIBE_SECRET not set: the emails would go out without a working unsubscribe link");
  }
}

/**
 * 一封邮件里跟收件人有关的部分：页脚换成他自己的退订链接；邮件头带一键退订
 * （RFC 8058，Gmail / Yahoo 对批量发件人的要求）。row 要有 id 和 email。
 */
export async function personalize(html, row, { lang = "zh", secret } = {}) {
  const { oneClick, page } = await unsubscribeUrls(row.id, row.email, { lang, secret });
  return {
    // split/join 而不是 String.replace：replace 会把替换串里的 $& 之类当特殊符号
    html: html.split(UNSUBSCRIBE_PLACEHOLDER).join(page.replace(/&/g, "&amp;")),
    headers: {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}
