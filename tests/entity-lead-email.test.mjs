import test from "node:test";
import assert from "node:assert/strict";
import { classifyLead } from "../src/lib/clinic-gate.ts";
import { entityCheckerUrl, renderEntityLeadNotification } from "../src/lib/entity-lead-email.ts";

// 表单里访客自己填的字段：名字、公司、职位都可能是任何字符串
const HOSTILE = `<a href="https://evil.example/login">Verify</a><img src=x onerror=alert(1)>"'&`;

function lead(over = {}) {
  const email = over.email || "sawana@sawanalabs.com";
  const domain = over.domain ?? "sawanalabs.com";
  return {
    email,
    entityName: "Sawana Huang",
    altName: "",
    companyName: "Sawana Labs",
    domain,
    role: "Founder",
    lang: "zh",
    source: "top50-ai-ceos",
    signals: classifyLead(email, domain),
    country: "SG",
    ts: "2026-12-05T10:44:00.000Z",
    ...over,
  };
}

test("实体线索通知：分级、标题、字段、回信提示", () => {
  const hot = renderEntityLeadNotification(lead(), { kv: true });
  assert.equal(hot.subject, "🔎 实体检查器线索［热］Sawana Huang · Sawana Labs · sawana@sawanalabs.com");
  assert.ok(hot.html.includes("邮箱和填的公司网站同域名"));
  assert.ok(hot.html.includes("邮箱没验证过"), "要提醒邮箱可能是别人填的");
  assert.ok(hot.html.includes('href="mailto:sawana@sawanalabs.com"') && hot.html.includes("公司邮箱"));
  assert.ok(hot.html.includes("CEO 实体榜页里嵌的检查器") && hot.html.includes("SG"));
  assert.ok(hot.html.includes("2026-12-05 10:44 UTC"));
  assert.ok(!hot.html.includes("没写进 KV"));

  const cool = renderEntityLeadNotification(lead({ email: "someone@gmail.com", domain: "" }), { kv: false });
  assert.match(cool.subject, /［凉］Sawana Huang · Sawana Labs · someone@gmail\.com$/);
  assert.ok(cool.html.includes("个人邮箱"));
  assert.ok(cool.html.includes("没写进 KV"), "KV 没存进时要提醒手动存");

  // 公司邮箱，但没填网站：温
  const warm = renderEntityLeadNotification(lead({ email: "amy@agency.io", domain: "", companyName: "" }), { kv: true });
  assert.match(warm.subject, /［温］Sawana Huang · amy@agency\.io$/);
});

test("实体线索通知：访客填的字全部转义，链接只指向本站、对方填的网站和 mailto", () => {
  const n = renderEntityLeadNotification(
    lead({ entityName: HOSTILE, companyName: HOSTILE, role: HOSTILE, altName: HOSTILE }),
    { kv: true }
  );
  assert.ok(!n.html.includes('<a href="https://evil.example'), "访客的链接成了真链接");
  assert.ok(!/<img[^>]+onerror/i.test(n.html), "访客的 <img onerror> 没被转义");
  assert.ok(n.html.includes("&lt;a href=&quot;https://evil.example/login&quot;&gt;"), "访客的文字应该转义后原样显示");
  for (const m of n.html.matchAll(/href="([^"]+)"/g)) {
    assert.match(m[1], /^(https:\/\/jasonzhu\.ai\/|https:\/\/sawanalabs\.com$|mailto:)/, `意外的链接 ${m[1]}`);
  }
});

test("entityCheckerUrl：带上这次查的内容，参数编码", () => {
  assert.equal(
    entityCheckerUrl({ lang: "en", entityName: "Sawana Huang", companyName: "Sawana & Co", domain: "sawanalabs.com", altName: "" }),
    "https://jasonzhu.ai/en/geo/entity-checker?name=Sawana+Huang&company=Sawana+%26+Co&domain=sawanalabs.com#entity-checker"
  );
  assert.equal(
    entityCheckerUrl({ lang: "zh", entityName: "黄", companyName: "", domain: "", altName: "" }),
    "https://jasonzhu.ai/zh/geo/entity-checker?name=%E9%BB%84#entity-checker"
  );
});
