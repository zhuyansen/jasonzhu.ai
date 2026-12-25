#!/usr/bin/env node
// Builds src/lib/ai-crawler-catalog.ts from one pinned commit of
// https://github.com/ai-robots-txt/ai.robots.txt (robots.json, MIT).
//
// The list gives names; the three classes are our own mapping:
//   search    crawlers that build an index AI search answers cite from
//   user      fetchers that run when a person asks an assistant something
//   training  crawlers that collect model training data
// Anything whose stated use is mixed or unclear stays "unclassified".
//
// To move the pin: download robots.json at the new commit into an empty
// folder, run this script, read the printed changes, then commit the result.
//
//   SHA=<commit>
//   curl -sS -o /tmp/airobots/robots.json \
//     https://raw.githubusercontent.com/ai-robots-txt/ai.robots.txt/$SHA/robots.json
//   node scripts/gen-ai-crawler-catalog.mjs --file /tmp/airobots/robots.json \
//     --commit $SHA --date <commit date, YYYY-MM-DD>

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const OUT_DEFAULT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/lib/ai-crawler-catalog.ts",
);

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? null : (process.argv[i + 1] ?? null);
}

const file = arg("file");
const commit = arg("commit");
const committedAt = arg("date");
const out = arg("out") ?? OUT_DEFAULT;
if (!file || !commit || !committedAt) {
  console.error(
    "usage: gen-ai-crawler-catalog.mjs --file robots.json --commit <40-hex sha> --date YYYY-MM-DD [--out path]",
  );
  process.exit(2);
}
if (!/^[0-9a-f]{40}$/.test(commit)) {
  console.error("--commit must be the full 40-character sha");
  process.exit(2);
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(committedAt)) {
  console.error("--date must be YYYY-MM-DD");
  process.exit(2);
}

// Vendor pages, read 2026-12-24. Each one states the use in its own words.
const OPENAI = "https://developers.openai.com/api/docs/bots";
const ANTHROPIC =
  "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler";
const PERPLEXITY = "https://docs.perplexity.ai/guides/bots";

const OFFICIAL = {
  "OAI-SearchBot": {
    crawlerClass: "search",
    operator: "OpenAI",
    source: OPENAI,
  },
  "ChatGPT-User": { crawlerClass: "user", operator: "OpenAI", source: OPENAI },
  GPTBot: { crawlerClass: "training", operator: "OpenAI", source: OPENAI },
  "Claude-SearchBot": {
    crawlerClass: "search",
    operator: "Anthropic",
    source: ANTHROPIC,
  },
  "Claude-User": {
    crawlerClass: "user",
    operator: "Anthropic",
    source: ANTHROPIC,
  },
  ClaudeBot: {
    crawlerClass: "training",
    operator: "Anthropic",
    source: ANTHROPIC,
  },
  PerplexityBot: {
    crawlerClass: "search",
    operator: "Perplexity",
    source: PERPLEXITY,
  },
  "Perplexity-User": {
    crawlerClass: "user",
    operator: "Perplexity",
    source: PERPLEXITY,
  },
};

// Names that only exist in robots.txt. No request ever carries them, so they
// are not crawlers and are kept out of the catalog.
const ROBOTS_TOKENS = [
  {
    token: "Google-Extended",
    operator: "Google",
    controls:
      "Whether pages Google already crawls may be used to train future Gemini models and to ground answers in Google's generative products outside Search. It does not change inclusion or ranking in Google Search.",
    source: "https://developers.google.com/crawling/docs/google-extended",
  },
  {
    token: "Applebot-Extended",
    operator: "Apple",
    controls:
      "Whether pages Applebot already crawls may be used to train Apple's foundation models. It crawls nothing itself, and pages that disallow it can still appear in Apple's search results.",
    source: "https://support.apple.com/en-us/119829",
  },
];

// The list's own category labels (they come from knownagents.com).
const LABEL_CLASS = {
  "ai search crawlers": "search",
  "ai assistants": "user",
  "ai agents": "user",
  "ai coding agents": "user",
  "ai data scrapers": "training",
};

// Free-text descriptions that state one use and nothing else. Compared after
// lowercasing and dropping the final full stop. A description that mixes uses
// ("for search engine and LLMs") is left out on purpose.
const TEXT_CLASS = {
  "llm training": "training",
  "llm/ai training": "training",
  "ai model training": "training",
  "ai data scraper": "training",
  "ai llm scraper": "training",
  "scrapes data to train anthropic's ai products": "training",
  "scrapes data to train openai's products": "training",
  "scrapes data to train machine learning models": "training",
  "scrapes data for use in training llms": "training",
  "scrapes data to train and support ai technologies": "training",
  "scrapes images for use in llms": "training",
  "training language models": "training",
  "training language models and improving ai products": "training",
  "content is used to train open language models": "training",
  "used to train models and improve products": "training",
  "hunyuan is a training crawler operated by tencent": "training",
  "moonshotbot is a training crawler": "training",
  // Common Crawl publishes an open dataset; model builders train on it.
  "provides open crawl dataset, used for many purposes, including machine learning/ai":
    "training",
  "search result generation": "search",
  "collects data for ai search": "search",
  "collects data for ai natural language search": "search",
  "search engine using generative ai, ai search assistant": "search",
  "indexes web content for mistral ai's search, used to answer questions in le chat. per mistral, not used for model training":
    "search",
  "takes action based on user prompts": "user",
  "retrieves data to provide responses to user-initiated prompts": "user",
};

function plain(raw) {
  return String(raw ?? "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanOperator(raw) {
  const text = plain(raw);
  if (
    !text ||
    /^https?:\/\//i.test(text) ||
    /^(unclear at this time|unknown|not applicable|no information)/i.test(text)
  ) {
    return null;
  }
  const head = text.split(/ that |, | \(| who |; /)[0].trim();
  return head.length > 40 ? null : head;
}

function classify(token, entry) {
  const official = OFFICIAL[token];
  if (official) {
    return {
      crawlerClass: official.crawlerClass,
      basis: "official",
      operator: official.operator,
    };
  }
  const fn = plain(entry.function).toLowerCase().replace(/\.$/, "");
  const operator = cleanOperator(entry.operator);
  if (LABEL_CLASS[fn]) {
    return { crawlerClass: LABEL_CLASS[fn], basis: "list-label", operator };
  }
  if (TEXT_CLASS[fn]) {
    return { crawlerClass: TEXT_CLASS[fn], basis: "list-text", operator };
  }
  return { crawlerClass: "unclassified", basis: "none", operator };
}

const list = JSON.parse(readFileSync(file, "utf8"));
const listEntries = Object.keys(list).length;
const robotsTokenNames = new Set(
  ROBOTS_TOKENS.map((t) => t.token.toLowerCase()),
);

for (const token of Object.keys(OFFICIAL)) {
  if (!list[token]) {
    console.error(
      `"${token}" is no longer on the list: check the vendor page.`,
    );
    process.exit(1);
  }
}

const byLower = new Map();
const conflicts = [];
for (const [token, entry] of Object.entries(list)) {
  // "__usage_ai-training" and its like are policy notes, not crawlers.
  if (token.startsWith("__")) continue;
  if (robotsTokenNames.has(token.toLowerCase())) continue;
  const row = { token, ...classify(token, entry) };
  const key = token.toLowerCase();
  const seen = byLower.get(key);
  if (!seen) {
    byLower.set(key, row);
    continue;
  }
  // robots.txt matches names without regard to case, so keep one entry.
  if (
    seen.crawlerClass === "unclassified" &&
    row.crawlerClass !== "unclassified"
  ) {
    byLower.set(key, {
      ...row,
      token: seen.token,
      operator: seen.operator ?? row.operator,
    });
  } else if (
    row.crawlerClass !== "unclassified" &&
    row.crawlerClass !== seen.crawlerClass
  ) {
    conflicts.push(
      `${seen.token} (${seen.crawlerClass}) vs ${token} (${row.crawlerClass})`,
    );
    byLower.set(key, { ...seen, crawlerClass: "unclassified", basis: "none" });
  } else if (!seen.operator && row.operator) {
    byLower.set(key, { ...seen, operator: row.operator });
  }
}

const rows = [...byLower.values()].sort((a, b) =>
  a.token.toLowerCase() < b.token.toLowerCase() ? -1 : 1,
);

const license = `// MIT License
//
// Copyright (c) 2024 ai.robots.txt
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.`;

const q = (value) => JSON.stringify(value);
const body = `// GENERATED by scripts/gen-ai-crawler-catalog.mjs. Do not edit by hand.
//
// Crawler names and operators: https://github.com/ai-robots-txt/ai.robots.txt
// robots.json at commit ${commit} (${committedAt}).
// The three classes are our mapping, not the list's: see the script.
//
${license}

export type AiCrawlerClass = "search" | "user" | "training" | "unclassified";

/** Where the class comes from: the vendor's own page, the list's category label, the list's description, or nowhere. */
type AiCrawlerClassBasis = "official" | "list-label" | "list-text" | "none";

interface AiCrawlerCatalogEntry {
  token: string;
  operator: string | null;
  crawlerClass: AiCrawlerClass;
  basis: AiCrawlerClassBasis;
}

export const AI_CRAWLER_LIST_SOURCE = {
  repo: "ai-robots-txt/ai.robots.txt",
  file: "robots.json",
  commit: ${q(commit)},
  committedAt: ${q(committedAt)},
  license: "MIT",
  listEntries: ${listEntries},
} as const;

/** robots.txt names that no request carries. They are controls, not crawlers. */
export const AI_ROBOTS_TOKENS: readonly {
  token: string;
  operator: string;
  controls: string;
  source: string;
}[] = [
${ROBOTS_TOKENS.map(
  (t) =>
    `  {\n    token: ${q(t.token)},\n    operator: ${q(t.operator)},\n    controls:\n      ${q(t.controls)},\n    source: ${q(t.source)},\n  },`,
).join("\n")}
];

export const AI_CRAWLER_CATALOG: readonly AiCrawlerCatalogEntry[] = [
${rows
  .map(
    (r) =>
      `  { token: ${q(r.token)}, operator: ${q(r.operator)}, crawlerClass: ${q(r.crawlerClass)}, basis: ${q(r.basis)} },`,
  )
  .join("\n")}
];

const CLASS_BY_TOKEN = new Map(
  AI_CRAWLER_CATALOG.map((c) => [c.token.toLowerCase(), c.crawlerClass]),
);

/** The class of a crawler name, or null when the name is not an AI crawler on the list. */
export function crawlerClassOf(token: string): AiCrawlerClass | null {
  return CLASS_BY_TOKEN.get(token.trim().toLowerCase()) ?? null;
}
`;

const before = existsSync(out) ? readFileSync(out, "utf8") : "";
writeFileSync(out, body);

const count = (cls) => rows.filter((r) => r.crawlerClass === cls).length;
console.log(`list entries: ${listEntries}; crawlers written: ${rows.length}`);
console.log(
  `search ${count("search")} | user ${count("user")} | training ${count("training")} | unclassified ${count("unclassified")}`,
);
if (conflicts.length > 0) {
  console.log(
    `same name, different class (left unclassified): ${conflicts.join("; ")}`,
  );
}
const unmapped = new Map();
for (const [token, entry] of Object.entries(list)) {
  if (token.startsWith("__") || robotsTokenNames.has(token.toLowerCase()))
    continue;
  if (byLower.get(token.toLowerCase())?.crawlerClass !== "unclassified")
    continue;
  const fn = plain(entry.function);
  unmapped.set(fn, [...(unmapped.get(fn) ?? []), token]);
}
console.log(
  `\nunclassified, by the list's own description (${unmapped.size}):`,
);
for (const [fn, tokens] of unmapped) {
  console.log(`  ${fn.slice(0, 110)} -> ${tokens.join(", ")}`);
}
if (before) {
  const old = new Map(
    [
      ...before.matchAll(
        /token: ("(?:[^"\\]|\\.)*"), operator: (?:null|"(?:[^"\\]|\\.)*"), crawlerClass: "([a-z]+)"/g,
      ),
    ].map((m) => [JSON.parse(m[1]), m[2]]),
  );
  const now = new Map(rows.map((r) => [r.token, r.crawlerClass]));
  const added = [...now.keys()].filter((t) => !old.has(t));
  const removed = [...old.keys()].filter((t) => !now.has(t));
  const moved = [...now].filter(([t, c]) => old.has(t) && old.get(t) !== c);
  console.log(
    `\nagainst the previous file: +${added.length} -${removed.length}, ${moved.length} changed class`,
  );
  if (added.length) console.log(`  added: ${added.join(", ")}`);
  if (removed.length) console.log(`  removed: ${removed.join(", ")}`);
  for (const [t, c] of moved) console.log(`  ${t}: ${old.get(t)} -> ${c}`);
}
