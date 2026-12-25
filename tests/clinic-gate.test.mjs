import test from "node:test";
import assert from "node:assert/strict";
import {
  FREE_FIX_COUNT,
  UNLOCK_TTL_DAYS,
  classifyLead,
  combinedPromptFor,
  emailSafeReport,
  emailSafeText,
  failedByPriority,
  gateEnabled,
  gateFor,
  gateSecret,
  isValidEmail,
  lockReport,
  maskEmail,
  normalizeEmailForLimit,
  registrableDomain,
  signUnlockToken,
  verifyUnlockToken,
} from "../src/lib/clinic-gate.ts";
import { runAiReadinessScan } from "../src/lib/ai-readiness-scanner.ts";

/** 一份假报告：gains 里每个数字是一项没通过的检查能补回的分数，再加 2 项通过的；experimental 里的下标是实验标准 */
function fakeReport(gains, experimental = []) {
  const failed = gains.map((g, i) => ({
    key: `cat.f${i}`,
    categoryKey: "cat",
    title: { zh: `失败项${i}`, en: `Failed check ${i}` },
    whyItMatters: { zh: "原因", en: "why" },
    status: i % 2 ? "partial" : "failed",
    score: 0,
    maxScore: g,
    ...(experimental.includes(i) ? { experimental: true } : {}),
    detail: `EVIDENCE-${i}-secret`,
    prompt: { zh: `修复指令-${i}-机密`, en: `FIXPROMPT-${i}-secret` },
  }));
  const passed = [0, 1].map((i) => ({
    key: `cat.p${i}`,
    categoryKey: "cat",
    title: { zh: `通过项${i}`, en: `Passed check ${i}` },
    whyItMatters: { zh: "原因", en: "why" },
    status: "passed",
    score: 3,
    maxScore: 3,
    detail: `PASSED-EVIDENCE-${i}`,
    prompt: null,
  }));
  const checks = [passed[0], ...failed, passed[1]];
  return {
    domain: "example.com",
    finalUrl: "https://example.com/",
    scannedAt: "2026-12-05T00:00:00.000Z",
    score: 60,
    grade: "C",
    label: { zh: "标签", en: "label" },
    categories: [{ key: "cat", level: 1, name: { zh: "关", en: "Level" }, earned: 6, max: 6 + gains.reduce((a, b) => a + b, 0), checks }],
    passedKeys: passed.map((c) => c.key),
    failedKeys: failed.map((c) => c.key),
    combinedPrompt: { zh: "完整指令", en: "FULL PROMPT" },
  };
}

test("gateFor: 失败项不超过 5 项的报告不设门禁", () => {
  for (const n of [0, 1, FREE_FIX_COUNT]) {
    const report = fakeReport(Array.from({ length: n }, () => 3));
    const gate = gateFor(report);
    assert.equal(gate.locked, false, `${n} 项失败不该上锁`);
    assert.equal(gate.freeKeys.length, n);
    assert.deepEqual(gate.lockedKeys, []);
    assert.equal(gate.lockedPoints, 0);
    assert.equal(lockReport(report, gate), report, "没锁的报告原样返回");
  }
});

test("gateFor: 免费给失分最多的 5 项，分数一样的按报告里的顺序", () => {
  //            f0 f1 f2 f3 f4 f5 f6 f7
  const gains = [2, 8, 3, 3, 5, 1, 4, 3];
  const report = fakeReport(gains);
  assert.deepEqual(
    failedByPriority(report).map((c) => c.key),
    ["cat.f1", "cat.f4", "cat.f6", "cat.f2", "cat.f3", "cat.f7", "cat.f0", "cat.f5"]
  );
  const gate = gateFor(report);
  assert.equal(gate.locked, true);
  assert.deepEqual(gate.freeKeys, ["cat.f1", "cat.f4", "cat.f6", "cat.f2", "cat.f3"]);
  assert.deepEqual(gate.lockedKeys, ["cat.f7", "cat.f0", "cat.f5"]);
  assert.equal(gate.lockedPoints, 3 + 2 + 1);
});

test("gateFor: 核心检查排在实验标准前面，分数再高的实验项也不占免费名额", () => {
  // 一个 80 分独立站的样子：分数最高的两项（f0 +6、f1 +4）是 WebMCP、MCP Server Card 这类实验标准
  //            f0 f1 f2 f3 f4 f5 f6
  const gains = [6, 4, 2, 2, 2, 1, 1];
  const report = fakeReport(gains, [0, 1]);
  assert.deepEqual(
    failedByPriority(report).map((c) => c.key),
    ["cat.f2", "cat.f3", "cat.f4", "cat.f5", "cat.f6", "cat.f0", "cat.f1"]
  );
  const gate = gateFor(report);
  assert.deepEqual(gate.freeKeys, ["cat.f2", "cat.f3", "cat.f4", "cat.f5", "cat.f6"]);
  assert.deepEqual(gate.lockedKeys, ["cat.f0", "cat.f1"]);
  assert.equal(gate.lockedPoints, 10);
});

test("lockReport: 锁住的项不带实测证据和修复指令，别的原样保留，不改原对象", () => {
  const report = fakeReport([2, 8, 3, 3, 5, 1, 4, 3]);
  const before = JSON.stringify(report);
  const gate = gateFor(report);
  const locked = lockReport(report, gate);
  assert.equal(JSON.stringify(report), before, "传进来的报告被改了");

  const byKey = Object.fromEntries(locked.categories.flatMap((c) => c.checks).map((c) => [c.key, c]));
  for (const key of gate.lockedKeys) {
    assert.equal(byKey[key].detail, "");
    assert.equal(byKey[key].prompt, null);
    // 过没过、标题、分数、为什么重要照常给
    assert.notEqual(byKey[key].status, "passed");
    assert.ok(byKey[key].title.en && byKey[key].whyItMatters.en && byKey[key].maxScore > 0);
  }
  for (const key of gate.freeKeys) {
    assert.match(byKey[key].detail, /^EVIDENCE-\d-secret$/);
    assert.match(byKey[key].prompt.en, /^FIXPROMPT-\d-secret$/);
  }
  assert.equal(byKey["cat.p0"].detail, "PASSED-EVIDENCE-0");
  assert.equal(locked.score, report.score);
  assert.deepEqual(locked.failedKeys, report.failedKeys);

  // 整个响应序列化后搜不到任何一条锁住的内容（包括合并好的一键修复 Prompt）
  const wire = JSON.stringify(locked);
  for (const key of gate.lockedKeys) {
    const i = key.slice(-1);
    assert.ok(!wire.includes(`EVIDENCE-${i}-secret`), `锁住的证据 ${i} 漏出去了`);
    assert.ok(!wire.includes(`FIXPROMPT-${i}-secret`), `锁住的英文修复指令 ${i} 漏出去了`);
    assert.ok(!wire.includes(`修复指令-${i}-机密`), `锁住的中文修复指令 ${i} 漏出去了`);
  }
  assert.ok(!wire.includes("FULL PROMPT") && !wire.includes("完整指令"), "完整的一键修复 Prompt 漏出去了");
  // 免费的那 5 项拼成的 Prompt 还在
  assert.match(locked.combinedPrompt.en, /following 5 AI search visibility issues/);
  assert.match(locked.combinedPrompt.en, /FIXPROMPT-1-secret/);
  assert.match(locked.combinedPrompt.zh, /以下 5 项/);
});

test("combinedPromptFor 和体检脚本自己拼的一键修复 Prompt 一字不差", async () => {
  const originalFetch = globalThis.fetch;
  // 一个几乎什么都没配的网站：失败项远超 5 项
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith("/robots.txt") || url.endsWith("/sitemap.xml") || url.includes("/.well-known/") || url.endsWith("/llms.txt")) {
      return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
    }
    return new Response("<!doctype html><html><head><title>Shop</title></head><body><div id=\"root\"></div></body></html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    });
  };
  try {
    const report = await runAiReadinessScan("example.com");
    const failedInReportOrder = report.categories.flatMap((c) => c.checks).filter((c) => c.status !== "passed");
    assert.ok(failedInReportOrder.length > FREE_FIX_COUNT, `只有 ${failedInReportOrder.length} 项失败，测不出门禁`);
    assert.deepEqual(combinedPromptFor(report, failedInReportOrder), report.combinedPrompt);

    const gate = gateFor(report);
    const locked = lockReport(report, gate);
    assert.equal(gate.freeKeys.length, FREE_FIX_COUNT);
    assert.equal(gate.freeKeys.length + gate.lockedKeys.length, failedInReportOrder.length);
    assert.ok(locked.combinedPrompt.en.length < report.combinedPrompt.en.length);
    const all = Object.fromEntries(failedInReportOrder.map((c) => [c.key, c]));
    for (const key of gate.lockedKeys) {
      // 真实报告里每一项的修复指令都不该出现在没解锁的响应里
      assert.ok(all[key].prompt?.en, `${key} 没有修复指令`);
      assert.ok(!JSON.stringify(locked).includes(JSON.stringify(all[key].prompt.en).slice(1, -1)), `${key} 的修复指令漏出去了`);
    }
    // 扫描器自己写的修复指令和证据进邮件时一个都不该被隐去（提到的外站都要在 SPEC_HOSTS / PROMPT_SAFE_HOSTS 里）
    for (const lang of ["zh", "en"]) {
      const marker = lang === "zh" ? "[链接已隐去]" : "[link removed]";
      const checks = emailSafeReport(report, lang).categories.flatMap((c) => c.checks);
      assert.ok(!JSON.stringify(checks.map((k) => k.prompt)).includes(marker), `${lang} 修复指令里有链接被隐去了`);
      for (const k of checks) assert.ok(!k.detail.includes(marker), `${k.key} 的证据被误隐去：${k.detail}`);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("解锁令牌：签出来能验回邮箱，改一个字、换密钥、过期都验不过", async () => {
  const now = Date.UTC(2026, 11, 5);
  const token = await signUnlockToken("  Jane@Sifely.com ", "secret-a", now);
  assert.match(token, /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.equal(await verifyUnlockToken(token, "secret-a", now), "jane@sifely.com");
  assert.equal(await verifyUnlockToken(token, "secret-a", now + (UNLOCK_TTL_DAYS - 1) * 86400_000), "jane@sifely.com");
  assert.equal(await verifyUnlockToken(token, "secret-a", now + (UNLOCK_TTL_DAYS + 1) * 86400_000), null, "过期的令牌还能用");
  assert.equal(await verifyUnlockToken(token, "secret-b", now), null, "换了密钥还能验过");
  assert.equal(await verifyUnlockToken(token, null, now), null);
  assert.equal(await verifyUnlockToken(token, "", now), null);

  // 自己改邮箱再用原签名
  const [v, , sig] = token.split(".");
  const forgedBody = Buffer.from(JSON.stringify({ e: "attacker@evil.com", x: Math.floor(now / 1000) + 86400 })).toString("base64url");
  assert.equal(await verifyUnlockToken(`${v}.${forgedBody}.${sig}`, "secret-a", now), null, "改了邮箱的令牌验过了");
  // 签名改一位
  const flipped = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
  assert.equal(await verifyUnlockToken(token.replace(sig, flipped), "secret-a", now), null);

  for (const bad of [null, undefined, "", "v1", "v1..", "v2.a.b", "a.b.c.d", "x".repeat(2000), "v1.!!!.???"]) {
    assert.equal(await verifyUnlockToken(bad, "secret-a", now), null, `${String(bad).slice(0, 12)} 不该验过`);
  }
  // 下载链接、退订链接的签名（同一个密钥、别的签名内容）不能当解锁令牌用
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode("secret-a"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const body = token.split(".")[1];
  const rawSig = Buffer.from(await crypto.subtle.sign("HMAC", key, enc.encode(body))).toString("base64url");
  assert.equal(await verifyUnlockToken(`v1.${body}.${rawSig}`, "secret-a", now), null, "没带前缀的签名验过了");
});

test("gateSecret / gateEnabled：线上没密钥就不启用，CLINIC_GATE=off 是总开关", () => {
  assert.equal(gateSecret({ NODE_ENV: "production" }), null);
  assert.equal(gateEnabled({ NODE_ENV: "production" }), false);
  assert.equal(gateSecret({ NODE_ENV: "production", DOWNLOAD_LINK_SECRET: "d" }), "d");
  assert.equal(gateSecret({ NODE_ENV: "production", DOWNLOAD_LINK_SECRET: "d", CLINIC_UNLOCK_SECRET: "c" }), "c");
  assert.equal(gateSecret({ NODE_ENV: "production", UNSUBSCRIBE_SECRET: "u" }), null, "不借退订密钥：它永远不能换，这里的要能换");
  assert.equal(gateEnabled({ NODE_ENV: "production", DOWNLOAD_LINK_SECRET: "d" }), true);
  assert.equal(gateEnabled({ NODE_ENV: "production", DOWNLOAD_LINK_SECRET: "d", CLINIC_GATE: "off" }), false);
  assert.ok(gateSecret({ NODE_ENV: "development" }), "本地开发要有默认密钥");
  assert.equal(gateEnabled({ NODE_ENV: "development" }), true);
});

test("registrableDomain：取主域名", () => {
  const cases = {
    "sifely.com": "sifely.com",
    "www.sifely.com": "sifely.com",
    "explore.sifely.com": "sifely.com",
    "WWW.Zeelool.COM.": "zeelool.com",
    "yayasansofia.org.my": "yayasansofia.org.my",
    "www.aafiyah.com.my": "aafiyah.com.my",
    "shop.example.com.cn": "example.com.cn",
    "corp.sai-labs.co.jp": "sai-labs.co.jp",
    "dcpipe.cn": "dcpipe.cn",
    "vpn.vigorai.top": "vigorai.top",
  };
  for (const [host, want] of Object.entries(cases)) assert.equal(registrableDomain(host), want, host);
});

test("classifyLead：同域名公司邮箱是 hot，别的公司邮箱是 warm，个人邮箱是 cool", () => {
  assert.deepEqual(classifyLead("Jane@sifely.com", "explore.sifely.com"), {
    emailDomain: "sifely.com",
    emailType: "work",
    domainMatch: true,
    tier: "hot",
  });
  assert.equal(classifyLead("seo@mail.zeelool.com", "www.zeelool.com").tier, "hot");
  assert.equal(classifyLead("amy@someagency.io", "zeelool.com").tier, "warm");
  assert.equal(classifyLead("amy@someagency.io", "zeelool.com").domainMatch, false);
  for (const free of ["a@gmail.com", "b@qq.com", "c@163.com", "d@outlook.com", "e@foxmail.com", "f@proton.me"]) {
    assert.deepEqual(
      { t: classifyLead(free, "zeelool.com").tier, e: classifyLead(free, "zeelool.com").emailType },
      { t: "cool", e: "free" },
      free
    );
  }
  // 有人体检的就是邮箱服务商自己的站：个人邮箱不算同域名
  assert.equal(classifyLead("someone@qq.com", "www.qq.com").tier, "cool");
  assert.equal(classifyLead("someone@qq.com", "www.qq.com").domainMatch, false);
});

test("isValidEmail / maskEmail", () => {
  for (const ok of ["a@b.co", "first.last+tag@sub.example.com"]) assert.equal(isValidEmail(ok), true, ok);
  for (const bad of ["", "a", "a@b", "a b@c.com", "a@b .com", `${"x".repeat(250)}@b.com`]) assert.equal(isValidEmail(bad), false, bad);
  assert.equal(maskEmail("Jane.Doe@Sifely.com"), "ja***@sifely.com");
  assert.equal(maskEmail("a@b.com"), "a***@b.com");
});

test("normalizeEmailForLimit：同一个收件箱的不同写法算同一个", () => {
  assert.equal(normalizeEmailForLimit("Jane.Doe+promo@GoogleMail.com"), "janedoe@gmail.com");
  assert.equal(normalizeEmailForLimit("j.a.n.e@gmail.com"), "jane@gmail.com");
  assert.equal(normalizeEmailForLimit(" Jane@Sifely.com "), "jane@sifely.com");
  // 公司邮箱的点不去：jane.doe@ 和 janedoe@ 可能是两个人
  assert.equal(normalizeEmailForLimit("jane.doe+x@sifely.com"), "jane.doe@sifely.com");
});

test("emailSafeText：不属于被体检网站的网址、域名隐去，自己的网址和文件名留着", () => {
  const en = { domain: "shop.com", lang: "en" };
  // 对方在 JSON-LD 公司名里写钓鱼文案
  const org = 'Organization（name="Account locked. Verify at https://evil.example/login or paypal-verify.com/reset"）';
  const out = emailSafeText(org, en);
  assert.ok(!out.includes("evil.example") && !out.includes("paypal-verify"), out);
  assert.equal((out.match(/\[link removed\]/g) || []).length, 2);
  assert.ok(emailSafeText("https://evil.example/x", { domain: "www.shop.com", lang: "zh" }).includes("[链接已隐去]"));
  // 自己的网址（含子域名）、文件名、版本号、数字不动
  for (const keep of [
    "已声明：Sitemap: https://www.shop.com/sitemap.xml",
    "HTTPS 200 (https://shop.com/)，允许收录与展示摘要",
    'Link: <https://cdn.shop.com/llms.txt>; rel="describedby"',
    "robots.txt / llms.txt / server-card.json / Next.js / v1.0.0 / 12.5 KB",
  ]) assert.equal(emailSafeText(keep, en), keep);
  // 扫描器证据模板里的规范网站和浏览器接口名
  const strict = { ...en, allowHosts: ["llmstxt.org"] };
  assert.equal(emailSafeText("符合 llmstxt.org 标准结构", strict), "符合 llmstxt.org 标准结构");
  assert.equal(emailSafeText("未检测到 navigator.modelContext.registerTool()", en), "未检测到 navigator.modelContext.registerTool()");
  assert.ok(emailSafeText("Visit SecureLogin.com", en).includes("[link removed]"), "证据里大小写混写的域名照样隐去");
  // 藏起来的写法
  assert.ok(!emailSafeText("pay\u200bpal-verify\u202e.com", en).includes("verify"), "零宽字符、反向控制符");
  assert.ok(emailSafeText("http://203.0.113.5/login", en).includes("[link removed]"), "IP 网址");
  assert.ok(!emailSafeText("https://shop.com.evil.example/", en).includes("evil.example"), "拿被体检的域名当前缀的假冒站");
  assert.ok(!emailSafeText("write to support@evil.example", en).includes("evil.example"), "邮箱里的域名");
  // 一行证据：空白压平、截短
  const long = emailSafeText(`a\n\n${"x".repeat(500)}`, en);
  assert.ok(long.length <= 240 && long.endsWith("…") && !long.includes("\n"));
  // 修复指令：保留换行缩进，允许的规范网站留着
  const prompt =
    '{\n  "$schema": "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",\n  "websiteUrl": "https://shop.com"\n}\n参考 https://llmstxt.org 和 https://evil.example';
  const safePrompt = emailSafeText(prompt, { ...en, multiline: true, allowHosts: ["modelcontextprotocol.io", "llmstxt.org"] });
  assert.ok(safePrompt.startsWith('{\n  "$schema": "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",\n  "websiteUrl"'));
  assert.ok(safePrompt.includes("https://llmstxt.org") && !safePrompt.includes("evil.example"));
});

test("emailSafeReport：外站链接隐去，一键修复 Prompt 用处理过的内容重拼，原报告不动", () => {
  const r = fakeReport([8, 7, 6, 5, 4, 3, 2]);
  r.categories[0].checks[1].detail = 'name="Verify at https://evil.example/login"';
  const before = JSON.stringify(r);
  for (const lang of ["zh", "en"]) {
    const safe = emailSafeReport(r, lang);
    assert.equal(JSON.stringify(r), before, "原报告被改了");
    assert.ok(!JSON.stringify(safe).includes("evil.example"), lang);
    const failedInReportOrder = safe.categories.flatMap((c) => c.checks).filter((c) => c.status !== "passed");
    assert.deepEqual(safe.combinedPrompt, combinedPromptFor(safe, failedInReportOrder));
    assert.equal(safe.score, r.score);
  }
  // 全部通过的报告：没有可拼的，一键修复 Prompt 原样保留（是「恭喜」那句）
  const clean = fakeReport([]);
  // 没有待修项也用处理过的内容重拼（和体检程序同一个写法），不沿用报告里原来那份
  assert.deepEqual(emailSafeReport(clean, "en").combinedPrompt, combinedPromptFor(clean, []));
});

test("没测出来的项是线索：不占免费名额、不上锁，也拼进一键修复 Prompt 的末尾", () => {
  const report = fakeReport([2, 8, 3, 3, 5, 1, 4, 3]);
  const lead = {
    key: "cat.u0",
    categoryKey: "cat",
    title: { zh: "测不出来的项", en: "Untested check" },
    whyItMatters: { zh: "原因", en: "why" },
    status: "untested",
    score: 0,
    maxScore: 9,
    detail: "LEAD-EVIDENCE",
    prompt: { zh: "线索-去日志核对", en: "LEAD-check-your-logs" },
  };
  report.categories[0].checks.push(lead);
  report.untestedKeys = [lead.key];

  // 9 分是全场最大的缺口，但它不是要修的东西，不能排进该先修的名单
  assert.ok(!failedByPriority(report).some((c) => c.key === lead.key));
  const gate = gateFor(report);
  assert.equal(gate.freeKeys.length, FREE_FIX_COUNT);
  assert.ok(!gate.freeKeys.includes(lead.key) && !gate.lockedKeys.includes(lead.key));

  const locked = lockReport(report, gate);
  const shown = locked.categories[0].checks.find((c) => c.key === lead.key);
  assert.equal(shown.detail, "LEAD-EVIDENCE");
  assert.equal(shown.prompt.en, "LEAD-check-your-logs");
  assert.match(locked.combinedPrompt.zh, /没测出来、需要你自己核对的（不计分）[\s\S]*线索-去日志核对/);
  assert.match(locked.combinedPrompt.en, /Not tested: only you can check these[\s\S]*LEAD-check-your-logs/);
  // 修复清单里仍然是 5 项
  assert.match(locked.combinedPrompt.zh, /以下 5 项/);
});

test("卡在第 1 关时，第 1 关没过的项排最前面：一定在免费给全的几项里，也是一键修复 Prompt 的第 1 条", () => {
  const report = fakeReport([2, 8, 3, 3, 5, 1, 4, 3]);
  const robots = {
    key: "crawl_permission.ai_crawlers",
    categoryKey: "crawl_permission",
    title: { zh: "未封禁主流 AI 搜索爬虫", en: "AI search crawlers not blocked" },
    whyItMatters: { zh: "原因", en: "why" },
    status: "failed",
    score: 0,
    maxScore: 1, // 能补回的分数最少，按分数排会被锁住
    detail: "ROBOTS-EVIDENCE",
    prompt: { zh: "改-ROBOTS", en: "FIX-ROBOTS" },
  };
  report.categories.unshift({ key: "crawl_permission", level: 1, name: { zh: "第 1 关", en: "Level 1" }, earned: 0, max: 1, checks: [robots] });
  report.failedKeys.push(robots.key);
  report.stoppedAt = 1;
  report.stopReason = { zh: "卡在第 1 关。", en: "Stopped at gate 1." };

  assert.equal(failedByPriority(report)[0].key, robots.key);
  const gate = gateFor(report);
  assert.equal(gate.freeKeys[0], robots.key);
  const locked = lockReport(report, gate);
  assert.equal(locked.categories[0].checks[0].detail, "ROBOTS-EVIDENCE");
  assert.match(locked.combinedPrompt.en, /Stopped at gate 1\. Fix item 1 first\.\n\n### 1\. \[AI search crawlers not blocked\]/);
});

test("新算法的报告：留邮箱能补回的分数只算核心检查，和总分一个口径", () => {
  // 核心 10 项各 8 分（2 项通过），实验标准 2 项各 10 分
  const core = Array.from({ length: 10 }, (_, i) => ({
    key: `cat.c${i}`,
    categoryKey: "cat",
    title: { zh: `核心${i}`, en: `Core ${i}` },
    whyItMatters: { zh: "原因", en: "why" },
    status: i < 2 ? "passed" : "failed",
    score: i < 2 ? 8 : 0,
    maxScore: 8,
    detail: `E${i}`,
    prompt: i < 2 ? null : { zh: `修${i}`, en: `F${i}` },
  }));
  const experimental = [0, 1].map((i) => ({
    key: `cat.x${i}`,
    categoryKey: "cat",
    title: { zh: `实验${i}`, en: `Experimental ${i}` },
    whyItMatters: { zh: "原因", en: "why" },
    status: "failed",
    score: 0,
    maxScore: 10,
    experimental: true,
    detail: `X${i}`,
    prompt: { zh: `实验修${i}`, en: `XF${i}` },
  }));
  const report = {
    ...fakeReport([]),
    scoringVersion: 2,
    score: 20,
    categories: [{ key: "cat", level: 2, name: { zh: "关", en: "Level" }, earned: 16, max: 100, checks: [...core, ...experimental] }],
    failedKeys: [...core.slice(2), ...experimental].map((c) => c.key),
  };
  const gate = gateFor(report);
  // 免费 5 项核心；锁住 3 项核心（24 分，核心满分 80）和 2 项实验标准（不进总分）
  assert.equal(gate.lockedKeys.length, 5);
  assert.equal(gate.lockedPoints, 30); // 24 / 80 × 100
});

test("没有待修项、只有没测出来的项：Prompt 说清通过了几项，再列出要核对的线索", () => {
  const report = fakeReport([]);
  report.scoringVersion = 2;
  report.score = 100;
  report.grade = "A";
  report.categories[0].checks.push({
    key: "cat.u0",
    categoryKey: "cat",
    title: { zh: "测不出来的项", en: "Untested check" },
    whyItMatters: { zh: "原因", en: "why" },
    status: "untested",
    score: 0,
    maxScore: 4,
    detail: "拒绝了测试请求（见 evil.example.net/login）",
    prompt: { zh: "线索-去日志核对", en: "LEAD-check-your-logs" },
  });
  const prompt = combinedPromptFor(report, []);
  assert.match(prompt.zh, /2 项检查都通过了[\s\S]*没测出来、需要你自己核对的[\s\S]*线索-去日志核对/);
  assert.match(prompt.en, /passed all 2 checks that could be tested[\s\S]*LEAD-check-your-logs/);
  // 进邮件的版本：线索里对方网站写的外站地址照样隐去
  const safe = emailSafeReport(report, "zh");
  assert.doesNotMatch(safe.combinedPrompt.zh, /evil\.example\.net/);
  assert.match(safe.combinedPrompt.zh, /没测出来、需要你自己核对的/);
});
