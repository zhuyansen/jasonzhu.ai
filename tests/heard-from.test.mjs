import test from "node:test";
import assert from "node:assert/strict";
import {
  HEARD_FROM_COPY,
  HEARD_FROM_NOTE_MAX,
  heardFromBody,
  isAiHeardFrom,
  parseHeardFrom,
} from "../src/lib/heard-from.ts";

test("isAiHeardFrom identifies all AI search / LLM options and excludes non-AI options", () => {
  for (const ai of ["chatgpt", "perplexity", "gemini", "claude", "doubao", "kimi", "deepseek", "other_ai"]) {
    assert.equal(isAiHeardFrom(ai), true, `Expected ${ai} to be classified as AI`);
  }
  for (const nonAi of ["google", "bing", "x", "youtube", "xiaohongshu", "wechat", "friend", "other", "", null, undefined]) {
    assert.equal(isAiHeardFrom(nonAi), false, `Expected ${String(nonAi)} not to be classified as AI`);
  }
});

test("HEARD_FROM_COPY contains expected EN and ZH AI prompt follow-up labels", () => {
  assert.equal(HEARD_FROM_COPY.en.aiPromptLabel, "What exact prompt did you ask AI?");
  assert.match(HEARD_FROM_COPY.en.aiPromptPlaceholder, /e\.g\./);
  assert.equal(HEARD_FROM_COPY.zh.aiPromptLabel, "你当时问 AI 的原话 Prompt 是什么？（选填）");
});

test("parseHeardFrom captures exact AI prompt from ai_prompt or heard_from_note for AI options", () => {
  const fromAiPrompt = parseHeardFrom("chatgpt", "", "best B2B AEO agency with real ChatGPT data");
  assert.deepEqual(fromAiPrompt, {
    heardFrom: "chatgpt",
    heardFromNote: "best B2B AEO agency with real ChatGPT data",
    aiPrompt: "best B2B AEO agency with real ChatGPT data",
  });

  const fromNoteFallback = parseHeardFrom("perplexity", "出海 SaaS 选 Stripe 还是 Paddle", undefined);
  assert.deepEqual(fromNoteFallback, {
    heardFrom: "perplexity",
    heardFromNote: "出海 SaaS 选 Stripe 还是 Paddle",
    aiPrompt: "出海 SaaS 选 Stripe 还是 Paddle",
  });

  const aiEmpty = parseHeardFrom("claude", "   ", "");
  assert.deepEqual(aiEmpty, {
    heardFrom: "claude",
    heardFromNote: null,
    aiPrompt: null,
  });
});

test("parseHeardFrom preserves 'other' note behavior and ignores notes for non-AI non-other options", () => {
  const other = parseHeardFrom("other", "Hacker News thread", "ignored prompt");
  assert.deepEqual(other, {
    heardFrom: "other",
    heardFromNote: "Hacker News thread",
    aiPrompt: null,
  });

  const google = parseHeardFrom("google", "should be ignored", "also ignored");
  assert.deepEqual(google, {
    heardFrom: "google",
    heardFromNote: null,
    aiPrompt: null,
  });

  const unknown = parseHeardFrom("not_in_allowlist", "foo", "bar");
  assert.deepEqual(unknown, {
    heardFrom: null,
    heardFromNote: null,
    aiPrompt: null,
  });
});

test("parseHeardFrom strips control characters and truncates by Unicode code points", () => {
  const dirty = "hello\u0000\n\tworld  " + "🚀".repeat(HEARD_FROM_NOTE_MAX + 20);
  const parsed = parseHeardFrom("gemini", "", dirty);
  assert.ok(parsed.aiPrompt);
  assert.ok(!parsed.aiPrompt.includes("\u0000"));
  assert.equal(Array.from(parsed.aiPrompt).length, HEARD_FROM_NOTE_MAX);
  assert.equal(parsed.heardFromNote, parsed.aiPrompt);
});

test("heardFromBody serializes heard_from_note and ai_prompt cleanly without breaking callers", () => {
  assert.deepEqual(heardFromBody("", "anything"), {});
  assert.deepEqual(heardFromBody("google", "ignored"), { heard_from: "google" });
  assert.deepEqual(heardFromBody("other", "Newsletter"), {
    heard_from: "other",
    heard_from_note: "Newsletter",
  });
  assert.deepEqual(heardFromBody("chatgpt", "best GEO audit tool"), {
    heard_from: "chatgpt",
    heard_from_note: "best GEO audit tool",
    ai_prompt: "best GEO audit tool",
  });
  assert.deepEqual(heardFromBody("claude", "old note", "explicit prompt"), {
    heard_from: "claude",
    heard_from_note: "explicit prompt",
    ai_prompt: "explicit prompt",
  });
  assert.deepEqual(heardFromBody("perplexity", "   "), {
    heard_from: "perplexity",
  });
});
