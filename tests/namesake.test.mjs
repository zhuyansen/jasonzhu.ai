import test from "node:test";
import assert from "node:assert/strict";
import { companyTerms, matchEntry, unconfirmedFinding } from "../src/lib/namesake.ts";

test("公司名拆词", () => {
  assert.deepEqual(companyTerms("MainFunc (Genspark)", "genspark"), ["mainfunc", "genspark"]);
  assert.deepEqual(companyTerms("Learneo / QuillBot", null), ["learneo", "quillbot"]);
});

test("词条提到这家公司：确认", () => {
  assert.equal(matchEntry("CEO of Anthropic", "", ["anthropic"]), "confirmed");
  assert.equal(matchEntry("American entrepreneur", "He co-founded Lovable in 2023.", ["lovable"]), "confirmed");
  assert.equal(matchEntry("Co-Founder of Magnific", "", companyTerms("Magnific (ex-Freepik)")), "confirmed");
});

test("点名别的公司：确认不了", () => {
  assert.equal(matchEntry("CEO of Ant Financial Services Group", "", companyTerms("MainFunc (Genspark)")), "unconfirmed");
  assert.equal(matchEntry("Co-Founder of OpenSea", "", ["openrouter"]), "unconfirmed");
  assert.equal(matchEntry("Former CEO of the Course Hero", "", ["quillbot"]), "unconfirmed");
});

test("不是商业、技术领域的人：确认不了", () => {
  assert.equal(matchEntry("paranormal researcher", "", ["gatilab"]), "unconfirmed");
  assert.equal(matchEntry("paranormal researcher", "", []), "unconfirmed");
});

test("只写了身份，没点名公司：沿用原规则", () => {
  assert.equal(matchEntry("American entrepreneur", "", ["acme"]), "generic");
  assert.equal(matchEntry("CEO of Ant Financial Services Group", "", []), "generic");
  assert.equal(matchEntry("Industrialist and former Senior Advisor to the President of the United States", "", ["xai"]), "generic");
});

test("短词按整词比，不误伤", () => {
  assert.equal(matchEntry("CEO of Metadata Inc", "", ["meta"]), "unconfirmed");
  assert.equal(matchEntry("CEO of Meta Platforms", "", ["meta"]), "confirmed");
});

test("文案不断言是另一个人", () => {
  const f = unconfirmedFinding({ source: "Wikidata", name: "A B", description: "CEO of X" }, "Y");
  assert.match(f.en, /cannot confirm/);
  assert.match(f.zh, /没法确认/);
});
