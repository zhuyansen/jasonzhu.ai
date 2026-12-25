import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_ASSISTANT_PROBE_UAS,
  CHECK_CATALOG,
  EXPERIMENTAL_CHECK_KEYS,
  analyzeCloudflareRobotsInjection,
  evaluateAiAssistantsFetch,
  parseRobotsBlockedAi,
  robotsAccessByClass,
  runAiReadinessScan,
  scoreToGrade,
} from "../src/lib/ai-readiness-scanner.ts";
import { AI_ROBOTS_TOKENS, crawlerClassOf } from "../src/lib/ai-crawler-catalog.ts";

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
  assert.equal(res.refusedAgents.length, 0);
  assert.equal(res.unansweredAgents.length, 0);
});

test("a refused test request is a lead to check in the logs: not scored, never called blocked", () => {
  const res = evaluateAiAssistantsFetch({
    chatgptUser: okRes(403),
    claudeUser: okRes(200),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.equal(res.status, "untested");
  assert.equal(res.score, 0);
  assert.deepEqual(res.refusedAgents.map((a) => a.name), ["ChatGPT-User"]);
  assert.deepEqual(res.unansweredAgents, []);
  assert.equal(res.cfAssistantTrap, true);
  assert.match(res.detail, /拒绝了测试请求/);
  assert.match(res.detail, /ChatGPT-User/);
  assert.doesNotMatch(res.detail, /被拦|拦截陷阱|全部.*拦截/);
});

test("cf-mitigated and 429 are refusals of our request too", () => {
  for (const probe of [okRes(200, { "cf-mitigated": "challenge" }), okRes(429)]) {
    const res = evaluateAiAssistantsFetch({
      chatgptUser: probe,
      claudeUser: okRes(200),
      perplexityUser: okRes(200),
      oaiSearchBot: okRes(200),
    });
    assert.equal(res.status, "untested");
    assert.deepEqual(res.refusedAgents.map((a) => a.name), ["ChatGPT-User"]);
  }
});

test("a timeout is written 没测出来, not refused and not blocked", () => {
  const res = evaluateAiAssistantsFetch({
    chatgptUser: okRes(200),
    claudeUser: okRes(0),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.equal(res.status, "untested");
  assert.deepEqual(res.unansweredAgents, ["Claude-User"]);
  assert.deepEqual(res.refusedAgents, []);
  assert.match(res.detail, /没测出来/);
  assert.doesNotMatch(res.detail, /被拦|拒绝了测试请求|HTTP 0/);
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

test("a Cloudflare managed block that keeps out training crawlers only is not hostile", () => {
  const trainingOnly = [
    "# BEGIN Cloudflare Managed Content",
    "User-agent: *",
    "Content-Signal: search=yes,ai-train=no",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Disallow: /",
    "",
    "User-agent: ClaudeBot",
    "Disallow: /",
    "",
    "User-agent: Google-Extended",
    "Disallow: /",
    "# END Cloudflare Managed Content",
  ].join("\n");
  const res = analyzeCloudflareRobotsInjection(trainingOnly);
  assert.equal(res.safe, true);
  assert.equal(res.hasCfManagedBlock, true);
  assert.deepEqual(res.blockedAiBotsInManaged, []);
  assert.match(res.detail, /训练/);
});

test("a Cloudflare managed block that keeps out a search crawler is hostile", () => {
  const hostileCf = [
    "# BEGIN Cloudflare Managed Content",
    "User-agent: GPTBot",
    "Disallow: /",
    "",
    "User-agent: OAI-SearchBot",
    "Disallow: /",
    "# END Cloudflare Managed Content",
    "",
    "User-agent: *",
    "Allow: /",
  ].join("\n");
  const res = analyzeCloudflareRobotsInjection(hostileCf);
  assert.equal(res.safe, false);
  assert.equal(res.hasCfManagedBlock, true);
  assert.deepEqual(res.blockedAiBotsInManaged, ["OAI-SearchBot"]);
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

test("the crawler catalog puts ClaudeBot in training and Claude-SearchBot in search", () => {
  assert.equal(crawlerClassOf("ClaudeBot"), "training");
  assert.equal(crawlerClassOf("GPTBot"), "training");
  assert.equal(crawlerClassOf("Claude-SearchBot"), "search");
  assert.equal(crawlerClassOf("OAI-SearchBot"), "search");
  assert.equal(crawlerClassOf("ChatGPT-User"), "user");
  // A robots.txt control token is not a crawler.
  assert.equal(crawlerClassOf("Google-Extended"), null);
  assert.ok(AI_ROBOTS_TOKENS.some((t) => t.token === "Google-Extended"));
});

test("robotsAccessByClass separates search and user-triggered crawlers from training ones", () => {
  const trainingOnly = robotsAccessByClass(
    "User-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: CCBot\nUser-agent: Google-Extended\nDisallow: /\n\nUser-agent: *\nAllow: /"
  );
  assert.deepEqual(trainingOnly.retrievalDisallowed, []);
  assert.equal(trainingOnly.retrievalAllowed.length, 6);
  assert.deepEqual(trainingOnly.trainingDisallowed, ["GPTBot", "ClaudeBot", "CCBot"]);
  assert.deepEqual(trainingOnly.tokensDisallowed, ["Google-Extended"]);

  const everyone = robotsAccessByClass("User-agent: *\nDisallow: /");
  assert.equal(everyone.retrievalDisallowed.length, 6);
  assert.equal(everyone.allSearchDisallowed, true);

  const oneLetIn = robotsAccessByClass("User-agent: *\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /");
  assert.deepEqual(oneLetIn.retrievalAllowed, ["OAI-SearchBot"]);
  assert.equal(oneLetIn.allSearchDisallowed, false);

  const onePath = robotsAccessByClass("User-agent: PerplexityBot\nDisallow: /private/");
  assert.deepEqual(onePath.retrievalDisallowed, []);
});

test("robots rules are matched the RFC 9309 way: the longest match wins, * and $ are understood", () => {
  // The homepage is let in by a longer rule than the one that shuts everything.
  const homeAllowed = robotsAccessByClass("User-agent: *\nDisallow: /\nAllow: /$\nAllow: /blog/");
  assert.deepEqual(homeAllowed.retrievalDisallowed, []);
  assert.equal(homeAllowed.allSearchDisallowed, false);
  assert.deepEqual(robotsAccessByClass("User-agent: *\nAllow: /*\nDisallow: /").retrievalDisallowed, []);
  assert.equal(robotsAccessByClass("User-agent: *\nAllow: /\nDisallow: /*").retrievalDisallowed.length, 6);
  assert.equal(robotsAccessByClass("User-agent: *\nDisallow: *").retrievalDisallowed.length, 6);
  // A version after the name is not part of the name.
  assert.deepEqual(robotsAccessByClass("User-agent: PerplexityBot/1.0\nDisallow: /").retrievalDisallowed, ["PerplexityBot"]);
});

test("a site that shuts the homepage but lets crawlers into some paths is not stopped at gate 1", () => {
  const partlyOpen = robotsAccessByClass("User-agent: *\nDisallow: /\nAllow: /blog/");
  assert.equal(partlyOpen.retrievalDisallowed.length, 6);
  assert.equal(partlyOpen.allSearchDisallowed, false);
  assert.equal(robotsAccessByClass("User-agent: *\nDisallow: /").allSearchDisallowed, true);
});

test("a Content-Signal aimed at a training crawler does not fail check 1.6", () => {
  const res = analyzeCloudflareRobotsInjection(
    "User-agent: Bytespider\nContent-Signal: search=no, ai-input=no\nDisallow: /\n\nUser-agent: *\nContent-Signal: search=yes, ai-input=yes\nAllow: /"
  );
  assert.equal(res.safe, true);
  assert.deepEqual(res.hostileSignals, []);
  // Aimed at a search crawler, it does.
  const aimed = analyzeCloudflareRobotsInjection("User-agent: OAI-SearchBot\nContent-Signal: search=no\nAllow: /");
  assert.equal(aimed.safe, false);
});

test("a header value from the scanned site is not copied into our text", () => {
  const res = evaluateAiAssistantsFetch({
    chatgptUser: okRes(403, { "cf-mitigated": "challenge; see Evil-Login.NET/claim" }),
    claudeUser: okRes(200),
    perplexityUser: okRes(200),
    oaiSearchBot: okRes(200),
  });
  assert.match(res.detail, /cf-mitigated: challenge/);
  assert.doesNotMatch(res.detail, /Evil|Login|claim/);
});

test("grade labels describe the checks, not what AI will do", () => {
  assert.equal(scoreToGrade(100).grade, "A");
  assert.doesNotMatch(scoreToGrade(100).label.zh, /Agent 就绪|无障碍|满分毕业/);
  assert.doesNotMatch(scoreToGrade(75).label.zh, /MCP 接口|AI 原生协议/);
});

test("runAiReadinessScan returns 28 checks and reads Cloudflare's signals end-to-end", async () => {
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
    // The challenge page answered our own request: a lead, left out of the score.
    assert.equal(assistantCheck.status, "untested");
    assert.equal(assistantCheck.score, 0);
    assert.match(assistantCheck.detail, /拒绝了测试请求/);
    assert.match(assistantCheck.prompt?.en || "", /logs/);
    assert.ok(report.untestedKeys.includes("crawl_permission.ai_assistants_fetch"));
    assert.ok(!report.failedKeys.includes("crawl_permission.ai_assistants_fetch"));

    const cfRobotsCheck = allChecks.find((c) => c.key === "crawl_permission.cf_managed_robots");
    assert.ok(cfRobotsCheck);
    assert.equal(cfRobotsCheck.status, "failed");
    assert.equal(cfRobotsCheck.score, 0);
    assert.match(cfRobotsCheck.prompt?.en || "", /Security > AI Crawler and Agent access policies/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// A site that passes most checks; each test changes one thing about it.
const SITE_HTML = `<!doctype html><html lang="en"><head>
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
      { "@type": "WebApplication", name: "Example", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } },
    ],
  })}</script>
</head><body><main>
  <h1>Example Platform</h1><h2>Overview</h2>
  <p>${"Example is an open-source free forever platform for AI visibility auditing. ".repeat(12)}</p>
  <table><tr><th>Plan</th><th>Price</th></tr><tr><td>Free</td><td>$0 / month</td></tr></table>
</main><footer>
  <a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a>
  <a href="/pricing">Pricing</a><a href="mailto:hi@example.com">Email</a>
</footer></body></html>`;
const OPEN_ROBOTS = "User-agent: *\nAllow: /\nContent-Signal: search=yes, ai-input=yes\nSitemap: https://example.com/sitemap.xml";
const SITEMAP = `<?xml version="1.0"?><urlset><url><loc>https://example.com/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url></urlset>`;

/** robots: the robots.txt body. respond(ua, url): return a Response to override the default, or throw to time out. */
async function scanMockSite({ robots = OPEN_ROBOTS, respond = () => null, withExperimental = false } = {}) {
  const originalFetch = globalThis.fetch;
  const llms = "# Example\n> Example AI visibility tool\n\n## Docs\n- [Home](https://example.com/)\n";
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers || {});
    const ua = headers.get("user-agent") || "";
    const override = respond(ua, url);
    if (override) return override;
    if (url.endsWith("/robots.txt")) return new Response(robots, { status: 200, headers: { "content-type": "text/plain" } });
    if (url.endsWith("/sitemap.xml")) return new Response(SITEMAP, { status: 200, headers: { "content-type": "application/xml" } });
    if (url.includes("__ai_clinic_404_")) return new Response("Not found", { status: 404 });
    if (url.endsWith("/llms.txt"))
      return withExperimental
        ? new Response(llms, { status: 200, headers: { "content-type": "text/plain" } })
        : new Response("Not found", { status: 404 });
    if (url.endsWith("/.well-known/mcp/server-card.json"))
      return withExperimental
        ? new Response(JSON.stringify({ name: "com.example/mcp", remotes: [{ url: "https://example.com/mcp" }] }), {
            status: 200,
            headers: { "content-type": "application/json" },
          })
        : new Response("Not found", { status: 404 });
    if (url.includes("/.well-known/")) return new Response("Not found", { status: 404 });
    const body = withExperimental
      ? SITE_HTML.replace("</main>", '<form toolname="search" tooldescription="Search docs"></form></main>')
      : SITE_HTML;
    return new Response(body, { status: 200, headers: { "content-type": "text/html" } });
  };
  try {
    return await runAiReadinessScan("example.com");
  } finally {
    globalThis.fetch = originalFetch;
  }
}

const checksOf = (report) => report.categories.flatMap((c) => c.checks);
const checkOf = (report, key) => checksOf(report).find((c) => c.key === key);
/** The headline as the rule states it: core checks only, untested ones left out, as a share of 100. */
function expectedScore(report, { gateOneOnly = false } = {}) {
  const core = checksOf(report).filter((c) => !c.experimental && c.status !== "untested");
  const max = core.reduce((sum, c) => sum + c.maxScore, 0);
  const earned = core
    .filter((c) => !gateOneOnly || c.categoryKey === "crawl_permission")
    .reduce((sum, c) => sum + c.score, 0);
  return Math.round((earned / max) * 100);
}

test("keeping training crawlers out costs nothing", async () => {
  const report = await scanMockSite({
    robots:
      "User-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: CCBot\nUser-agent: Google-Extended\nDisallow: /\n\n" +
      "User-agent: *\nAllow: /\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nSitemap: https://example.com/sitemap.xml",
  });
  const crawlers = checkOf(report, "crawl_permission.ai_crawlers");
  assert.equal(crawlers.status, "passed");
  assert.equal(crawlers.score, 5);
  assert.match(crawlers.detail, /训练/);
  assert.match(crawlers.detail, /GPTBot/);
  assert.equal(checkOf(report, "crawl_permission.cf_managed_robots").status, "passed");
  assert.equal(report.stoppedAt, null);
});

test("no fix we hand out asks a site to allow model training", async () => {
  // No robots.txt at all: every robots prompt is produced.
  const report = await scanMockSite({
    respond: (ua, url) => (url.endsWith("/robots.txt") ? new Response("Not found", { status: 404 }) : null),
  });
  const text = JSON.stringify(report);
  assert.doesNotMatch(text, /ai-train=yes/);
  assert.match(text, /Content-Signal: search=yes, ai-input=yes/);
});

test("a search crawler kept out by robots.txt lowers check 1.2 without stopping the scan", async () => {
  const report = await scanMockSite({
    robots: "User-agent: PerplexityBot\nDisallow: /\n\n" + OPEN_ROBOTS,
  });
  const crawlers = checkOf(report, "crawl_permission.ai_crawlers");
  assert.equal(crawlers.status, "partial");
  assert.equal(crawlers.score, 4);
  assert.match(crawlers.detail, /PerplexityBot/);
  assert.equal(report.stoppedAt, null);
  assert.equal(report.score, expectedScore(report));
});

test("when robots.txt keeps every AI search crawler out, the gates after the first are not counted", async () => {
  const report = await scanMockSite({ robots: "User-agent: *\nDisallow: /\nSitemap: https://example.com/sitemap.xml" });
  assert.equal(report.stoppedAt, 1);
  assert.match(report.stopReason.zh, /第 1 关/);
  assert.equal(checkOf(report, "crawl_permission.ai_crawlers").status, "failed");
  assert.equal(report.score, expectedScore(report, { gateOneOnly: true }));
  assert.ok(report.score < expectedScore(report));
  assert.equal(report.grade, "F");
});

test("a timed-out assistant probe is left out of the score, after one retry", async () => {
  const calls = { "ChatGPT-User": 0, "Claude-User": 0 };
  const report = await scanMockSite({
    respond: (ua) => {
      if (ua.includes("ChatGPT-User")) {
        calls["ChatGPT-User"] += 1;
        throw new Error("timeout"); // never answers
      }
      if (ua.includes("Claude-User")) {
        calls["Claude-User"] += 1;
        if (calls["Claude-User"] === 1) throw new Error("timeout"); // answers the second time
      }
      return null;
    },
  });
  assert.equal(calls["ChatGPT-User"], 2);
  assert.equal(calls["Claude-User"], 2);
  const assistants = checkOf(report, "crawl_permission.ai_assistants_fetch");
  assert.equal(assistants.status, "untested");
  assert.match(assistants.detail, /没测出来[^。]*ChatGPT-User/);
  // Claude-User answered on the retry: it is listed among those that answered, not among the untested.
  assert.doesNotMatch(assistants.detail, /没测出来[^。]*Claude-User/);
  assert.match(assistants.detail, /正常返回：[^。]*Claude-User/);
  assert.deepEqual(report.untestedKeys, ["crawl_permission.ai_assistants_fetch"]);
  assert.ok(!report.failedKeys.includes("crawl_permission.ai_assistants_fetch"));
  assert.equal(report.score, expectedScore(report));
});

test("the four experimental checks do not move the score or the grade", async () => {
  const plain = await scanMockSite();
  const withAll = await scanMockSite({ withExperimental: true });
  assert.ok(withAll.experimentalEarned > plain.experimentalEarned);
  assert.ok(withAll.legacyScore > plain.legacyScore);
  assert.equal(withAll.score, plain.score);
  assert.equal(withAll.grade, plain.grade);
  assert.equal(plain.score, expectedScore(plain));
  assert.equal(plain.scoringVersion, 2);
});

test("a homepage that refuses our request is 没测出来, not a low score", async () => {
  await assert.rejects(
    scanMockSite({
      respond: (ua, url) =>
        url.endsWith("/robots.txt") ? null : new Response("Forbidden", { status: 403, headers: { "cf-mitigated": "challenge" } }),
    }),
    (err) => {
      assert.match(err.message, /没测出来/);
      assert.match(err.message, /HTTP 403/);
      assert.doesNotMatch(err.message, /被拦|拦截了/);
      return true;
    }
  );
});

test("a robots.txt or 404 probe that never answers is 没测出来, not a failed check", async () => {
  const report = await scanMockSite({
    respond: (ua, url) => {
      if (url.endsWith("/robots.txt") || url.includes("__ai_clinic_404_")) throw new Error("timeout");
      return null;
    },
  });
  for (const key of [
    "crawl_permission.robots_txt",
    "crawl_permission.ai_crawlers",
    "crawl_permission.content_signals",
    "crawl_permission.cf_managed_robots",
    "findability.sitemap_in_robots",
    "findability.real_404",
  ]) {
    assert.equal(checkOf(report, key).status, "untested", key);
    assert.match(checkOf(report, key).detail, /没测出来/, key);
  }
  assert.doesNotMatch(JSON.stringify(report), /HTTP 0\b/);
  assert.equal(report.stoppedAt, null);
  assert.equal(report.score, expectedScore(report));
});

test("a sitemap that never answers leaves the sitemap checks untested", async () => {
  const report = await scanMockSite({
    respond: (ua, url) => {
      if (url.endsWith("/sitemap.xml")) throw new Error("timeout");
      return null;
    },
  });
  assert.equal(checkOf(report, "findability.sitemap_urls").status, "untested");
  assert.equal(checkOf(report, "findability.lastmod").status, "untested");
  assert.equal(report.score, expectedScore(report));
});

test("a homepage that answers with a server error is a failed check, without talk of a firewall", async () => {
  const report = await scanMockSite({
    respond: (ua, url) => (new URL(url).pathname === "/" ? new Response("oops", { status: 500 }) : null),
  });
  const check = checkOf(report, "crawl_permission.bot_detection");
  assert.equal(check.status, "failed");
  assert.match(check.detail, /HTTP 500/);
  assert.doesNotMatch(`${check.detail} ${check.prompt.zh} ${check.prompt.en}`, /拦截|WAF|GPTBot|ClaudeBot/);
});

test("one retrieval crawler let in out of six is a partial pass with a point, not 0 of 5", async () => {
  const report = await scanMockSite({
    robots: "User-agent: *\nDisallow: /\nAllow: /blog/\n\nUser-agent: OAI-SearchBot\nAllow: /\nSitemap: https://example.com/sitemap.xml",
  });
  const crawlers = checkOf(report, "crawl_permission.ai_crawlers");
  assert.equal(crawlers.status, "partial");
  assert.equal(crawlers.score, 1);
  assert.equal(report.stoppedAt, null);
});

test("the one-click prompt comes from one place: the scanner's and the gate's are the same text", async () => {
  const { combinedPromptFor, failedByPriority } = await import("../src/lib/clinic-gate.ts");
  // With failed checks, a stop and an untested check.
  const stopped = await scanMockSite({
    robots: "User-agent: *\nDisallow: /\nSitemap: https://example.com/sitemap.xml",
    respond: (ua) => {
      if (ua.includes("Claude-User")) throw new Error("timeout");
      return null;
    },
  });
  assert.equal(stopped.stoppedAt, 1);
  const inReportOrder = checksOf(stopped).filter((c) => c.status === "failed" || c.status === "partial");
  assert.deepEqual(stopped.combinedPrompt, combinedPromptFor(stopped, inReportOrder));
  assert.match(stopped.combinedPrompt.zh, /没测出来、需要你自己核对的/);
  assert.ok(failedByPriority(stopped).length > 0);
});
