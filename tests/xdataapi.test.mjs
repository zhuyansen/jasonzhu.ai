import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

let serial = 0;
async function setup(t, responses) {
  const previous = { ...process.env };
  Object.assign(process.env, { XDATAAPI_IO_KEY: "test-key", TWITTERAPI_IO_KEY: "retired-key", AISA_API_KEY: "retired-key" });
  for (const key of ["OPUS_TRANSPORT", "CLAUDE_TRANSPORT", "XDATAAPI_BASE_URL", "X_PROVIDER"]) delete process.env[key];
  t.after(() => {
    for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
    Object.assign(process.env, previous);
  });
  let now = Date.parse("2026-12-21T00:00:00Z");
  const calls = [], delays = [];
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "setTimeout", (fn, ms) => {
    delays.push(ms);
    now += ms;
    queueMicrotask(fn);
  });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url: new URL(url), options, at: now });
    assert.equal(new URL(url).hostname, "api.xdataapi.io", "must not call a retired provider");
    const r = responses.shift();
    assert.ok(r, "unexpected extra request");
    if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r.body), { status: r.status || 200, headers: r.headers });
  });
  const mod = await import(`../scripts/opus-prompts/lib/x.mjs?test=${++serial}`);
  return { mod, calls, delays };
}

const page = (data, next_cursor = "") => ({ data, next_cursor, credits_charged: data.length, balance_remaining: 9000 });
const tweet = (id) => ({ id, text: "original prompt", author: { handle: "artist" }, created_at: "2026-12-18T00:00:00Z", views: 8000, likes: 200 });

test("xdata is the only provider; pagination preserves cursors, deduplicates and accounts for credits", async (t) => {
  const { mod, calls } = await setup(t, [
    { body: page([tweet("1"), tweet("2")], "next-page") },
    { body: page([tweet("2"), tweet("3")]) },
  ]);
  const rows = await mod.paged("from:artist", 100);
  assert.deepEqual(rows.map((r) => r.id), ["1", "2", "3"]);
  assert.equal(calls[0].url.searchParams.get("q"), "from:artist");
  assert.equal(calls[0].options.headers["x-api-key"], "test-key");
  assert.equal(calls[1].url.searchParams.get("cursor"), "next-page");
  assert.ok(calls[1].at - calls[0].at >= 7000, "space search requests to fit the separate search limit");
  assert.equal(mod.cost.xdata.credits, 4);
  assert.equal(mod.cost.xdata.balance, 9000);
  assert.match(mod.costRows().join("\n"), /xdataapi.io.*主/);
  assert.doesNotMatch(mod.costRows().join("\n"), /twitterapi.io|AIsa/);
});

test("429 respects Retry-After before retrying the same search", async (t) => {
  const { mod, calls } = await setup(t, [
    { status: 429, headers: { "Retry-After": "21" }, body: { error: { code: "rate_limited", message: "busy" } } },
    { body: page([tweet("1")]) },
  ]);
  assert.equal((await mod.paged("test", 10)).length, 1);
  assert.ok(calls[1].at - calls[0].at >= 21000);
  assert.equal(calls[0].url.href, calls[1].url.href);
});

test("503 accepts an HTTP-date Retry-After", async (t) => {
  const { mod, calls } = await setup(t, [
    { status: 503, headers: { "Retry-After": "Mon, 21 Dec 2026 00:00:30 GMT" }, body: { error: { code: "busy" } } },
    { body: page([]) },
  ]);
  assert.deepEqual(await mod.paged("test", 10), []);
  assert.ok(calls[1].at - calls[0].at >= 30000);
});

for (const status of [400, 401, 402, 403, 404, 410]) {
  test(`HTTP ${status} fails immediately instead of returning an empty collection`, async (t) => {
    const { mod, calls } = await setup(t, [{ status, body: { error: { code: "denied", message: "unavailable" } } }]);
    await assert.rejects(mod.paged("test", 10), new RegExp(`HTTP ${status}`));
    assert.equal(calls.length, 1);
    assert.equal(mod.cost.xdata.credits, 0);
  });
}

test("persistent upstream failure has bounded retries and throws, including after a successful page", async (t) => {
  const { mod, calls } = await setup(t, [
    { body: page([tweet("1")], "page2") },
    ...Array.from({ length: 6 }, () => ({ status: 429, headers: { "Retry-After": "6" }, body: { error: { message: "busy" } } })),
  ]);
  await assert.rejects(mod.paged("test", 100), /HTTP 429/);
  assert.ok(calls.length >= 4 && calls.length <= 7);
  assert.ok(calls.slice(1).every((c) => c.url.searchParams.get("cursor") === "page2"));
});

test("a long account limit fails without retrying early", async (t) => {
  const { mod, calls } = await setup(t, [{ status: 429, headers: { "Retry-After": "3600" }, body: { error: { message: "hourly limit" } } }]);
  await assert.rejects(mod.paged("test", 10), /3600|3600000/);
  assert.equal(calls.length, 1);
});

test("malformed success cannot silently become zero results", async (t) => {
  const { mod } = await setup(t, Array.from({ length: 6 }, () => ({ body: { balance_remaining: 9000 } })));
  await assert.rejects(mod.paged("test", 10), /data/);
});

test("missing key fails before any network call", async (t) => {
  const { calls } = await setup(t, []);
  delete process.env.XDATAAPI_IO_KEY;
  const mod = await import(`../scripts/opus-prompts/lib/x.mjs?test=${++serial}`);
  await assert.rejects(mod.paged("test", 10), /XDATAAPI_IO_KEY/);
  assert.equal(calls.length, 0);
});

test("adapter retains media variants, author, counts, reply links and quoted text", async (t) => {
  const { mod } = await setup(t, []);
  const raw = { ...tweet("1"), in_reply_to_id: "parent", conversation_id: "root", urls: ["https://example.org/prompt"],
    media: [{ type: "video", url: "https://video.twimg.com/1280x720/high.mp4", preview_image_url: "https://pbs.twimg.com/cover.jpg", width: 1280, height: 720, duration_ms: 8000,
      variants: [{ url: "https://video.twimg.com/640x360/low.mp4", bitrate: 1000, content_type: "video/mp4" }, { url: "https://video.twimg.com/1280x720/high.mp4", bitrate: 2000, content_type: "video/mp4" }] }],
    quoted_tweet: tweet("quote") };
  const got = mod.fromXDataTweet(raw);
  assert.equal(got.author.userName, "artist");
  assert.equal(got.viewCount, 8000);
  assert.equal(got.inReplyToId, "parent");
  assert.equal(got.conversationId, "root");
  assert.equal(got.entities.urls[0].expanded_url, "https://example.org/prompt");
  assert.equal(got.extendedEntities.media[0].video_info.variants.length, 2);
  assert.equal(got.quoted_tweet.text, "original prompt");
});

test("curl transport reads Retry-After from headers without mixing headers into JSON", async (t) => {
  await setup(t, []);
  const requests = [];
  const server = createServer((req, res) => {
    requests.push({ at: Date.now(), key: req.headers["x-api-key"] });
    res.setHeader("Content-Type", "application/json");
    if (requests.length === 1) {
      res.writeHead(429, { "Retry-After": "21" });
      res.end(JSON.stringify({ error: { message: "busy" } }));
    } else {
      res.end(JSON.stringify(page([tweet("1")])));
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  process.env.XDATAAPI_BASE_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.OPUS_TRANSPORT = "curl";
  const mod = await import(`../scripts/opus-prompts/lib/x.mjs?test=${++serial}`);
  assert.equal((await mod.paged("test", 10)).length, 1);
  assert.equal(requests.length, 2);
  assert.ok(requests[1].at - requests[0].at >= 21000);
  assert.ok(requests.every((r) => r.key === "test-key"));
});

test("manual inclusions use batches of at most 100 IDs and the same normalization", async (t) => {
  const ids = Array.from({ length: 101 }, (_, i) => String(i + 1));
  const { mod, calls } = await setup(t, [{ body: page(ids.slice(0, 100).map(tweet)) }, { body: page([tweet("101")]) }]);
  const rows = await mod.tweetsByIds(ids);
  assert.equal(rows.length, 101);
  assert.equal(rows[0].author.userName, "artist");
  assert.ok(calls.every((c) => c.url.pathname === "/v1/tweets/batch" && c.options.method === "POST"));
  assert.deepEqual(JSON.parse(calls[0].options.body), { ids: ids.slice(0, 100) });
  assert.deepEqual(JSON.parse(calls[1].options.body), { ids: ["101"] });
});

test("a missing manual inclusion fails before the caller can write partial data", async (t) => {
  const { mod } = await setup(t, [{ body: { ...page([tweet("1")]), errors: [{ id: "2", code: "not_found" }] } }]);
  await assert.rejects(mod.tweetsByIds(["1", "2"]), /2/);
});
