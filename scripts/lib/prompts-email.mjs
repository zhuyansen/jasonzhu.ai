/**
 * 英文提示词邮件：选哪些作品、邮件长什么样。纯函数，不读文件、不联网；发送在 scripts/send-prompts-email.mjs。
 *
 * 订阅框答应的是「有值得一试的新提示词才发」，所以每期只放最近入库、带提示词、浏览量最高的几个，
 * 第一个库凑不够 3 个就不发（enoughToSend）。标题、简介、作者名都来自 X 上的帖子，进 HTML 前一律转义。
 * 文案不用破折号和中间点（见 write-copy 规则），测试里有检查。
 */
import { UNSUBSCRIBE_PLACEHOLDER } from "./newsletter.mjs";

export const SITE = "https://jasonzhu.ai";
const DAY = 86400e3;
const SUMMARY_MAX = 160;
const day = (s) => Date.parse(`${String(s).slice(0, 10)}T00:00:00Z`);
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 4372721 → 4.4M，85321 → 85K */
export function formatViews(n) {
  const short = (v, unit) => `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}${unit}`;
  if (n >= 1e6) return short(n / 1e6, "M");
  if (n >= 1e3) return short(n / 1e3, "K");
  return String(n);
}

/**
 * 每个库挑出这一期的作品。libraries: [{ key, path, name, take, cases }]，cases 是库的源数据（src/content/…json 的 cases）。
 * 入选条件：有提示词（才有详情页）、有英文标题、addedAt 在 today 往前 days 天之内（含两端）；按浏览量取前 take 个。
 * exclude：这一期不放的作品编号（2027-01-02 起）。它们不占名额，后面的顺延；每个库返回的 excluded 是这次真被拿掉的候选。
 * isNew：这个库的第一个作品入库不到 30 天，邮件里当「新库」介绍。
 */
export function selectIssue({ libraries, today, days = 14, exclude = [] }) {
  const end = day(today);
  const start = end - days * DAY;
  const skip = new Set([...exclude].map(String));
  return libraries.map((lib) => {
    const withPrompt = lib.cases.filter((c) => c.prompt);
    const firstAdded = lib.cases.reduce((min, c) => (c.addedAt && day(c.addedAt) < min ? day(c.addedAt) : min), Infinity);
    const candidates = withPrompt
      .filter((c) => c.title?.en && c.addedAt && day(c.addedAt) >= start && day(c.addedAt) <= end)
      .sort((a, b) => (b.stats?.views || 0) - (a.stats?.views || 0));
    const excluded = candidates.filter((c) => skip.has(String(c.id))).map((c) => ({ id: String(c.id), title: c.title.en }));
    const items = candidates
      .filter((c) => !skip.has(String(c.id)))
      .slice(0, lib.take)
      .map((c) => ({
        id: String(c.id),
        title: c.title.en,
        summary: c.summary?.en || "",
        handle: c.author?.handle || "",
        views: c.stats?.views || 0,
        poster: c.video?.poster || (c.media || []).find((m) => m.poster)?.poster || "",
        url: `${SITE}/en/prompts/${lib.path}/${c.id}`,
      }));
    return { key: lib.key, path: lib.path, name: lib.name, items, excluded, works: lib.cases.length, withPrompt: withPrompt.length, isNew: end - firstAdded <= 30 * DAY };
  });
}

/**
 * EXCLUDE 的输入 → 作品编号。逗号或空白分隔；每一段是编号，或者以编号结尾的网址（站内详情页、X 原帖都行）。
 * bad 是认不出编号的片段：调用方要报错停住，不能当成没填照发。
 */
export function parseExclude(text) {
  const ids = [];
  const bad = [];
  for (const part of String(text ?? "").split(/[\s,，、]+/).filter(Boolean)) {
    const m = part.match(/^(?:https?:\/\/\S*\/)?(\d{6,25})(?:[/?#]\S*)?$/);
    if (m) ids.push(m[1]);
    else bad.push(part);
  }
  return { ids: [...new Set(ids)], bad };
}

/** 第一个库至少 3 个新提示词才值得发一封 */
export function enoughToSend(sections) {
  return sections.length > 0 && sections[0].items.length >= 3;
}

export function issueSubject(sections) {
  const [first, ...rest] = sections;
  const more = rest.filter((s) => s.items.length);
  let subject = `${first.items.length} new ${first.name} prompts worth trying`;
  if (more.length) subject += more[0].isNew ? `, plus a new ${more[0].name} library` : `, plus ${more[0].items.length} from ${more[0].name}`;
  return subject;
}

/** 简介太长就截到最后一个完整句子；一句都放不下才截到词边界 */
function trimSummary(text) {
  const t = String(text || "").trim();
  if (t.length <= SUMMARY_MAX) return t;
  const head = t.slice(0, SUMMARY_MAX + 1);
  const stop = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "));
  if (stop > 40) return head.slice(0, stop + 1);
  return `${head.slice(0, head.lastIndexOf(" "))}...`;
}

const LINK = "color:#2563eb;text-decoration:none";

function itemHtml(item, issue) {
  const href = esc(`${item.url}?utm_source=prompts_email&utm_medium=email&utm_campaign=${issue}`);
  const poster = item.poster
    ? // 竖图、拼图很高：外面套一层限高（只露出上面 280px），不然一封信要翻好几屏
      `<div style="max-height:280px;overflow:hidden;border-radius:10px;margin:0 0 10px"><a href="${href}"><img src="${esc(item.poster)}" alt="${esc(item.title)}" width="504" style="display:block;width:100%;max-width:504px;height:auto"></a></div>`
    : "";
  const by = [item.handle ? `by @${esc(item.handle)}` : "", `${formatViews(item.views)} views on X`].filter(Boolean).join(", ");
  const summary = trimSummary(item.summary);
  return `<div style="margin:0 0 26px">
${poster}<p style="margin:0 0 4px;font-size:16px;line-height:1.4;font-weight:600"><a href="${href}" style="color:#111827;text-decoration:none">${esc(item.title)}</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#6b7280">${by}</p>
${summary ? `<p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#374151">${esc(summary)}</p>\n` : ""}<p style="margin:0;font-size:14px"><a href="${href}" style="${LINK};font-weight:600">See the prompt &rarr;</a></p>
</div>`;
}

function sectionHtml(section, issue, days) {
  if (!section.items.length) return "";
  const n = section.items.length;
  const span = days === 14 ? "two weeks" : `${days} days`;
  const libraryHref = esc(`${SITE}/en/prompts/${section.path}?utm_source=prompts_email&utm_medium=email&utm_campaign=${issue}`);
  const heading = section.isNew ? `New library: ${esc(section.name)}` : `New in the ${esc(section.name)} library`;
  const lead = section.isNew
    ? `${section.works.toLocaleString("en-US")} works so far, ${section.withPrompt.toLocaleString("en-US")} of them with the prompt. Here are ${n} to start with.`
    : `The ${n} most-viewed prompts added in the last ${span}.`;
  return `<h2 style="margin:30px 0 4px;font-size:18px;line-height:1.3;color:#111827">${heading}</h2>
<p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#4b5563">${lead}</p>
${section.items.map((item) => itemHtml(item, issue)).join("\n")}
<p style="margin:0 0 8px;font-size:14px"><a href="${libraryHref}" style="${LINK}">Browse all ${esc(section.name)} prompts &rarr;</a></p>`;
}

/**
 * 整封邮件的 HTML。issue = 这一期的编号（日期），写进链接的 utm_campaign。
 * note = 可选的开头一段（比如第一期说明为什么会收到），纯文本，会转义。
 * 页脚的退订链接是占位符，发出前由 personalize() 换成每个收件人自己的。
 */
export function renderIssue({ sections, issue, days = 14, note = "" }) {
  return `<!doctype html><html lang="en"><body style="margin:0;background:#f5f7fb;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;color:#1f2937">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 28px 24px">
<p style="margin:0 0 12px;font-size:15px">Hi,</p>
${note ? `<p style="margin:0 0 4px;font-size:15px;line-height:1.7">${esc(note)}</p>\n` : ""}${sections.map((s) => sectionHtml(s, issue, days)).join("\n")}
<p style="margin:30px 0 20px;font-size:14px;line-height:1.7;color:#4b5563">Made something that belongs in the library? Reply with the link. I read every reply.</p>
<p style="margin:0;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.7;color:#9ca3af">Jason Zhu, <a href="${SITE}/en/prompts" style="color:#6b7280;text-decoration:none">JasonZhu.AI</a><br>You're getting this because you subscribed to the prompt library at jasonzhu.ai. <a href="${UNSUBSCRIBE_PLACEHOLDER}" style="color:#6b7280;text-decoration:underline">Unsubscribe</a></p>
</div></body></html>`;
}
