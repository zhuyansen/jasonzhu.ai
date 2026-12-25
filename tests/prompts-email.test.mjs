import test from "node:test";
import assert from "node:assert/strict";
import * as lib from "../scripts/lib/prompts-email.mjs";
import { UNSUBSCRIBE_PLACEHOLDER } from "../scripts/lib/newsletter.mjs";

const work = (over = {}) => ({
  id: "2131870709098107222",
  title: { zh: "蜘蛛侠游戏", en: "Spider-Verse style swinging game" },
  summary: { zh: "…", en: "Built a 2.5D game with Blender and Three.js. It took 68 prompts over 23 hours." },
  author: { handle: "earthtojake", name: "Jake" },
  stats: { views: 4372721 },
  prompt: { kind: "brief", text: "make a game" },
  addedAt: "2026-12-17",
  video: { poster: "https://pbs.twimg.com/amplify_video_thumb/1/img/a.jpg" },
  ...over,
});
const lib1 = (cases, over = {}) => ({ key: "claude", path: "claude-opus-5-5", name: "Claude 5.5", take: 5, cases, ...over });

test("formatViews shortens view counts the way the site does", () => {
  assert.equal(lib.formatViews(4372721), "4.4M");
  assert.equal(lib.formatViews(20308377), "20M");
  assert.equal(lib.formatViews(85321), "85K");
  assert.equal(lib.formatViews(1500), "1.5K");
  assert.equal(lib.formatViews(950), "950");
});

test("selectIssue takes the most-viewed works with a prompt that were added inside the window", () => {
  const cases = [
    work({ id: "1", stats: { views: 100 }, addedAt: "2026-12-20" }),
    work({ id: "2", stats: { views: 900 }, addedAt: "2026-12-12" }),
    work({ id: "3", stats: { views: 500 }, addedAt: "2026-12-24" }),
    work({ id: "4", stats: { views: 9999 }, addedAt: "2026-12-09" }), // one day before the window
    work({ id: "5", stats: { views: 9999 }, addedAt: "2026-12-20", prompt: null }), // no prompt, so no detail page
    work({ id: "6", stats: { views: 9999 }, addedAt: "2026-12-20", title: { zh: "只有中文" } }), // no English title
  ];
  const [section] = lib.selectIssue({ libraries: [lib1(cases, { take: 2 })], today: "2026-12-24", days: 14 });
  assert.deepEqual(section.items.map((i) => i.id), ["2", "3"]);
  assert.equal(section.items[0].url, "https://jasonzhu.ai/en/prompts/claude-opus-5-5/2");
  assert.equal(section.items[0].handle, "earthtojake");
  assert.equal(section.items[0].views, 900);
});

test("selectIssue reads the poster from either library's media shape and reports library totals", () => {
  const cases = [
    work({ id: "1", video: undefined, media: [{ type: "video", poster: "https://pbs.twimg.com/b.jpg" }] }),
    work({ id: "2", video: undefined, media: [], prompt: null }),
  ];
  const [section] = lib.selectIssue({ libraries: [lib1(cases, { key: "astra", path: "gpt-6-3-astra" })], today: "2026-12-24" });
  assert.equal(section.items[0].poster, "https://pbs.twimg.com/b.jpg");
  assert.deepEqual({ works: section.works, withPrompt: section.withPrompt }, { works: 2, withPrompt: 1 });
});

test("selectIssue marks a library whose first work arrived within 30 days as new", () => {
  const old = lib.selectIssue({ libraries: [lib1([work({ addedAt: "2026-10-02" }), work({ id: "2", addedAt: "2026-12-20" })])], today: "2026-12-24" })[0];
  const fresh = lib.selectIssue({ libraries: [lib1([work({ addedAt: "2026-12-14" })])], today: "2026-12-24" })[0];
  assert.equal(old.isNew, false);
  assert.equal(fresh.isNew, true);
});

test("enoughToSend needs at least three new prompts in the first library", () => {
  const sections = (n) => lib.selectIssue({ libraries: [lib1(Array.from({ length: n }, (_, i) => work({ id: String(i + 1) })))], today: "2026-12-24" });
  assert.equal(lib.enoughToSend(sections(3)), true);
  assert.equal(lib.enoughToSend(sections(2)), false);
  assert.equal(lib.enoughToSend([]), false);
});

test("issueSubject names how many prompts each library brings", () => {
  const sections = lib.selectIssue({
    libraries: [
      lib1(Array.from({ length: 6 }, (_, i) => work({ id: String(i + 1) }))),
      lib1([work({ id: "9", addedAt: "2026-12-17" })], { key: "astra", path: "gpt-6-3-astra", name: "GPT-6.3 Astra", take: 3 }),
    ],
    today: "2026-12-24",
  });
  assert.equal(lib.issueSubject(sections), "5 new Claude 5.5 prompts worth trying, plus a new GPT-6.3 Astra library");
});

test("renderIssue links every item with campaign tags and carries the unsubscribe placeholder", () => {
  const sections = lib.selectIssue({ libraries: [lib1([work({ id: "1" }), work({ id: "2" }), work({ id: "3" })])], today: "2026-12-24" });
  const html = lib.renderIssue({ sections, issue: "2026-12-24" });
  for (const id of ["1", "2", "3"]) {
    assert.ok(html.includes(`https://jasonzhu.ai/en/prompts/claude-opus-5-5/${id}?utm_source=prompts_email&amp;utm_medium=email&amp;utm_campaign=2026-12-24`), `link for ${id}`);
  }
  assert.equal(html.split(UNSUBSCRIBE_PLACEHOLDER).length - 1, 1);
  assert.match(html, /4\.4M views/);
  assert.match(html, /@earthtojake/);
});

test("renderIssue escapes text that came from X posts", () => {
  const evil = work({ id: "1", title: { en: 'Tom & Jerry <script>alert(1)</script> "remake"' }, summary: { en: "a < b && c > d" }, author: { handle: 'x"onmouseover="1' } });
  const sections = lib.selectIssue({ libraries: [lib1([evil, work({ id: "2" }), work({ id: "3" })])], today: "2026-12-24" });
  const html = lib.renderIssue({ sections, issue: "2026-12-24", note: "5 < 6 & <b>bold</b>" });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("Tom &amp; Jerry &lt;script&gt;"));
  assert.ok(html.includes("a &lt; b &amp;&amp; c &gt; d"));
  assert.ok(!html.includes('x"onmouseover'));
  assert.ok(html.includes("5 &lt; 6 &amp; &lt;b&gt;bold&lt;/b&gt;"));
});

test("renderIssue trims a long summary at a sentence end and uses no dashes as punctuation", () => {
  const long = work({ id: "1", summary: { en: "First sentence about the build. " + "Second sentence that keeps going on and on with detail after detail. ".repeat(4) } });
  const sections = lib.selectIssue({ libraries: [lib1([long, work({ id: "2" }), work({ id: "3" })])], today: "2026-12-24" });
  const html = lib.renderIssue({ sections, issue: "2026-12-24" });
  assert.ok(html.includes("First sentence about the build."));
  assert.ok(!html.includes("detail after detail. Second sentence that keeps going on and on with detail after detail. Second sentence that keeps going on and on with detail after detail."));
  assert.doesNotMatch(html, /[—–]/);
});

test("renderIssue caps the height of a poster so tall images don't stretch the email", () => {
  const sections = lib.selectIssue({ libraries: [lib1([work({ id: "1" }), work({ id: "2" }), work({ id: "3", video: undefined })])], today: "2026-12-24" });
  const html = lib.renderIssue({ sections, issue: "2026-12-24" });
  assert.equal(html.split("max-height:280px;overflow:hidden").length - 1, 2); // two items have a poster, the third has none
});
