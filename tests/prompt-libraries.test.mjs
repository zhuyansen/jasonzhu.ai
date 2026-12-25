import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as libs from "../src/lib/prompt-libraries.ts";

test("every prompt library points at a list page that exists", () => {
  assert.equal(libs.PROMPT_LIBRARIES.length, 5);
  for (const l of libs.PROMPT_LIBRARIES) {
    assert.ok(fs.existsSync(`src/app/[lang]/prompts/${l.slug}/page.tsx`), `no list page for ${l.slug}`);
  }
});

test("otherPromptLibraries lists the other four libraries, newest (Astra) first, in the page's language", () => {
  const zh = libs.otherPromptLibraries("claude", "zh");
  assert.deepEqual(zh.map((l) => l.href), ["/zh/prompts/gpt-6-3-astra", "/zh/prompts/claude-animation", "/zh/prompts/chatgpt-images-2-6", "/zh/prompts/gemini-4"]);
  assert.equal(zh[1].name, "Claude 动画");
  const en = libs.otherPromptLibraries("astra", "en");
  assert.deepEqual(en.map((l) => l.href), ["/en/prompts/claude-opus-5-5", "/en/prompts/claude-animation", "/en/prompts/chatgpt-images-2-6", "/en/prompts/gemini-4"]);
  assert.equal(en[1].name, "Claude Animation");
  assert.ok(en.every((l) => l.desc && !/[一-鿿]/.test(l.desc)), "English descriptions carry no Chinese");
});

test("otherPromptLibraries leaves out list pages the caller says are frozen", () => {
  const frozen = new Set(["/en/prompts/claude-opus-5-5", "/en/prompts/chatgpt-images-2-6", "/en/prompts/gemini-4"]);
  const links = libs.otherPromptLibraries("claude", "en", (path) => frozen.has(path));
  assert.deepEqual(links.map((l) => l.href), ["/en/prompts/gpt-6-3-astra", "/en/prompts/claude-animation"]);
  const fromAstra = libs.otherPromptLibraries("astra", "en", (path) => frozen.has(path));
  assert.deepEqual(fromAstra.map((l) => l.href), ["/en/prompts/claude-animation"]);
});
