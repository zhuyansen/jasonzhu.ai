import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_ASSISTANT_PROBE_UAS,
  CHECK_CATALOG,
  EXPERIMENTAL_CHECK_KEYS,
  analyzeCloudflareRobotsInjection,
  evaluateAiAssistantsFetch,
  parseRobotsBlockedAi,
  runAiReadinessScan,
} from "../src/lib/ai-readiness-scanner.ts";

const okRes = (status = 200, headers = {}, text = "<html>ok</html>") => ({
  status,
  headers,
  text,
});

test("CHECK_CATALOG has 28 checks totaling 100 points (24 core / 83 pts + 4 experimental / 17 pts)", () => {
  const items = Object.values(CHECK_CATALOG);
  assert.equal(items.length, 28);

  const totalMax = items.reduce((s, c) => s + c.maxScore, 0);
  assert.equal(totalMax, 100);

  const level1 = items.filter((c) => c.level === 1);
  assert.equal(level1.length, 6);
  assert.equal(
    level1.reduce((s, c) => s + c.maxScore, 0),
    20
  );

  const experimental = items.filter((c) => EXPERIMENTAL_CHECK_KEYS.has(c.key));
  const core = items.filter((c) => !EXPERIMENTAL_CHECK_KEYS.has(c.key));
  assert.equal(experimental.length, 4);
  assert.equal(core.length, 24);
  assert.equal(
    core.reduce((s, c) => s + c.maxScore, 0),
    83
  );
  assert.equal(
    experimental.reduce((s, c) => s + c.maxScore, 0),
    17
  );

  assert.match(AI_ASSISTANT_PROBE_UAS.chatgptUser, /ChatGPT-User\/1\.0/);
  assert.match(AI_ASSISTANT_PROBE_UAS.claudeUser, /Claude-User\/1\.0/);
  assert.match(AI_ASSISTANT_PROBE_UAS.perplexityUser, /Perplexity-User\/1\.0/);
  assert.match(AI_ASSISTANT_PROBE_UAS.oaiSearchBot, /OAI-SearchBot\/1\.0/);
});

test("evaluateAiAssistantsFetch passes when all live AI assistants return 200", () => {
  const res = evaluateAiAssistantsFetch({
    chatgptUser: okRes(200),
    claudeUser: okRes(200),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.equal(res.status, "passed");
  assert.equal(res.score, 4);
  assert.equal(res.cfAssistantTrap, false);
  assert.equal(res.blockedAgents.length, 0);
});

test("evaluateAiAssistantsFetch flags deadly Cloudflare trap: OAI-SearchBot 200 but ChatGPT-User 403", () => {
  const res = evaluateAiAssistantsFetch({
    chatgptUser: okRes(403),
    claudeUser: okRes(200),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.equal(res.status, "failed");
  assert.equal(res.score, 0);
  assert.equal(res.cfAssistantTrap, true);
  assert.match(res.detail, /OAI-SearchBot/);
  assert.match(res.detail, /ChatGPT-User/);
});

test("evaluateAiAssistantsFetch flags Cloudflare cf-mitigated: challenge and HTTP 429 traps", () => {
  const mitigated = evaluateAiAssistantsFetch({
    chatgptUser: okRes(200, { "cf-mitigated": "challenge" }),
    claudeUser: okRes(200),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.equal(mitigated.status, "failed");
  assert.equal(mitigated.cfAssistantTrap, true);
  assert.match(mitigated.detail, /cf-mitigated: challenge/);

  const rateLimited = evaluateAiAssistantsFetch({
    chatgptUser: okRes(429),
    claudeUser: okRes(200),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.equal(rateLimited.status, "failed");
  assert.equal(rateLimited.cfAssistantTrap, true);
});

test("evaluateAiAssistantsFetch scores partial when only Claude-User or Perplexity-User is blocked", () => {
  const res = evaluateAiAssistantsFetch({
    chatgptUser: okRes(200),
    claudeUser: okRes(403),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.equal(res.status, "partial");
  assert.equal(res.score, 2);
  assert.equal(res.cfAssistantTrap, false);
  assert.deepEqual(
    res.blockedAgents.map((a) => a.name),
    ["Claude-User"]
  );
});

test("analyzeCloudflareRobotsInjection passes SAFE Content-Signal: search=yes, ai-input=yes", () => {
  const safeRobots = [
    "User-Agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    "Allow: /",
  ].join("\n");
  const res = analyzeCloudflareRobotsInjection(safeRobots);
  assert.equal(res.safe, true);
  assert.equal(res.hasCfManagedBlock, false);
  assert.deepEqual(res.hostileSignals, []);
  assert.ok(res.safeSignals.includes("search=yes"));
  assert.ok(res.safeSignals.includes("ai-input=yes"));

  const safeNoTrain = [
    "# BEGIN Cloudflare Managed Content",
    "User-agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    "Allow: /",
    "# END Cloudflare Managed Content",
  ].join("\n");
  const res2 = analyzeCloudflareRobotsInjection(safeNoTrain);
  assert.equal(res2.safe, true);
  assert.equal(res2.hasCfManagedBlock, true);
});

test("analyzeCloudflareRobotsInjection fails hostile Cloudflare Managed Disallow injection", () => {
  const hostileCf = [
    "# BEGIN Cloudflare Managed Content",
    "User-agent: GPTBot",
    "Disallow: /",
    "",
    "User-agent: ClaudeBot",
    "Disallow: /",
    "# END Cloudflare Managed Content",
    "",
    "User-agent: *",
    "Allow: /",
  ].join("\n");
  const res = analyzeCloudflareRobotsInjection(hostileCf);
  assert.equal(res.safe, false);
  assert.equal(res.hasCfManagedBlock, true);
  assert.ok(res.blockedAiBotsInManaged.includes("gptbot"));
  assert.ok(res.blockedAiBotsInManaged.includes("claudebot"));
});

test("analyzeCloudflareRobotsInjection fails hostile Content-Signal ai-input=no / search=no", () => {
  const hostileSignal = [
    "# BEGIN Cloudflare Managed Content",
    "User-Agent: *",
    "Content-Signal: search=yes, ai-input=no, ai-train=no",
    "# END Cloudflare Managed Content",
  ].join("\n");
  const res = analyzeCloudflareRobotsInjection(hostileSignal);
  assert.equal(res.safe, false);
  assert.deepEqual(res.hostileSignals, ["ai-input=no"]);

  const hostileSearch = "User-agent: *\nContent-Signal: search=no, ai-input=yes\n";
  const res2 = analyzeCloudflareRobotsInjection(hostileSearch);
  assert.equal(res2.safe, false);
  assert.deepEqual(res2.hostileSignals, ["search=no"]);
});

test("parseRobotsBlockedAi respects RFC 9309 User-agent group boundaries", () => {
  const robots = [
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: SomeRandomBot",
    "Disallow: /",
  ].join("\n");
  assert.deepEqual(parseRobotsBlockedAi(robots), []);
});

test("runAiReadinessScan returns 28 checks and flags Cloudflare traps end-to-end", async () => {
  const originalFetch = globalThis.fetch;
  const seenUserAgents = [];

  const html = `<!doctype html><html lang="en"><head>
    <title>Example AI Platform</title>
    <meta name="description" content="Example AI Platform helps teams measure AI visibility." />
    <link rel="canonical" href="https://example.com/" />
    <script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization",
          name: "Example",
          url: "https://example.com",
          logo: "https://example.com/logo.png",
          description: "Example platform",
          email: "hi@example.com",
          sameAs: ["https://github.com/example", "https://x.com/example"],
        },
        {
          "@type": "WebApplication",
          name: "Example",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        },
      ],
    })}</script>
  </head><body>
    <main>
      <h1>Example Platform</h1>
      <h2>Overview</h2>
      <p>${"Example is an open-source free forever platform for AI visibility auditing. ".repeat(12)}</p>
      <table><tr><th>Plan</th><th>Price</th></tr><tr><td>Free</td><td>$0 / month</td></tr></table>
      <form toolname="search" tooldescription="Search docs"></form>
    </main>
    <footer>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
      <a href="/privacy">Privacy</a>
      <a href="/pricing">Pricing</a>
      <a href="mailto:hi@example.com">Email</a>
    </footer>
  </body></html>`;

  const hostileRobots = [
    "# BEGIN Cloudflare Managed Content",
    "User-agent: GPTBot",
    "Disallow: /",
    "User-agent: *",
    "Content-Signal: search=yes, ai-input=no",
    "# END Cloudflare Managed Content",
    "Sitemap: https://example.com/sitemap.xml",
  ].join("\n");

  const sitemap = `<?xml version="1.0"?><urlset><url><loc>https://example.com/</loc><lastmod>2026-12-01</lastmod></url></urlset>`;
  const llms = "# Example\n> Example AI visibility tool\n\n## Docs\n- [Home](https://example.com/)\n- [About](https://example.com/about)\n";
  const mcpCard = JSON.stringify({ name: "com.example/mcp", remotes: [{ url: "https://example.com/mcp" }] });

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers || {});
    const ua = headers.get("user-agent") || "";
    const accept = headers.get("accept") || "";
    seenUserAgents.push(ua);

    if (url.endsWith("/robots.txt")) {
      return new Response(hostileRobots, { status: 200, headers: { "content-type": "text/plain" } });
    }
    if (url.endsWith("/sitemap.xml")) {
      return new Response(sitemap, { status: 200, headers: { "content-type": "application/xml" } });
    }
    if (url.includes("__ai_clinic_404_")) {
      return new Response("Not found", { status: 404 });
    }
    if (url.endsWith("/llms.txt")) {
      return new Response(llms, { status: 200, headers: { "content-type": "text/plain" } });
    }
    if (url.endsWith("/.well-known/mcp/server-card.json")) {
      return new Response(mcpCard, { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.includes("/.well-known/")) {
      return new Response("Not found", { status: 404 });
    }
    if (ua.includes("ChatGPT-User/1.0")) {
      return new Response("Just a moment...", {
        status: 403,
        headers: { "content-type": "text/html", "cf-mitigated": "challenge" },
      });
    }
    if (accept.includes("text/markdown")) {
      return new Response(llms, { status: 200, headers: { "content-type": "text/markdown" } });
    }
    return new Response(html, {
      status: 200,
      headers: {
        "content-type": "text/html",
        link: '<https://example.com/llms.txt>; rel="llms-txt"; type="text/markdown"',
      },
    });
  };

  try {
    const report = await runAiReadinessScan("example.com");
    const allChecks = report.categories.flatMap((c) => c.checks);
    assert.equal(allChecks.length, 28);
    assert.equal(report.coreMax, 83);
    assert.equal(report.experimentalMax, 17);

    assert.ok(seenUserAgents.some((ua) => ua.includes("ChatGPT-User/1.0")));
    assert.ok(seenUserAgents.some((ua) => ua.includes("Claude-User/1.0")));
    assert.ok(seenUserAgents.some((ua) => ua.includes("Perplexity-User/1.0")));
    assert.ok(seenUserAgents.some((ua) => ua.includes("OAI-SearchBot/1.0")));

    const assistantCheck = allChecks.find((c) => c.key === "crawl_permission.ai_assistants_fetch");
    assert.ok(assistantCheck);
    assert.equal(assistantCheck.status, "failed");
    assert.equal(assistantCheck.score, 0);
    assert.match(assistantCheck.detail, /Cloudflare AI Assistants/);
    assert.match(assistantCheck.prompt?.en || "", /AI Assistants/);

    const cfRobotsCheck = allChecks.find((c) => c.key === "crawl_permission.cf_managed_robots");
    assert.ok(cfRobotsCheck);
    assert.equal(cfRobotsCheck.status, "failed");
    assert.equal(cfRobotsCheck.score, 0);
    assert.match(cfRobotsCheck.prompt?.en || "", /Security > AI Crawler and Agent access policies/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
