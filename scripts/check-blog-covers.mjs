#!/usr/bin/env node
/**
 * Discover Large-Image Cover Gate for jasonzhu.ai blog posts.
 *
 * Google Discover requires `max-image-preview:large` + high-res cover >= 1200px wide
 * (otherwise posts fall into "Small Thumbnail: ↓ CTR").
 *
 * Usage:
 *   node scripts/check-blog-covers.mjs --report              # Print sitewide coverage summary
 *   node scripts/check-blog-covers.mjs file1.md file2.en.md  # Enforce >= 1200px coverImage on specified files
 *   node scripts/check-blog-covers.mjs --diff origin/main    # Enforce on new/modified blog files vs ref
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const MIN_WIDTH = 1200;
const BLOG_DIR = "src/content/blog";

function readPngDimensions(buf) {
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function readJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 8 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    const len = buf.readUInt16BE(offset + 2);
    if (len < 2) break;
    offset += 2 + len;
  }
  return null;
}

function readWebpDimensions(buf) {
  if (buf.length < 30 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    return null;
  }
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X" && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === "VP8 " && buf.length >= 30) {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

function readImageDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  return readPngDimensions(buf) || readJpegDimensions(buf) || readWebpDimensions(buf);
}

function extractCoverImage(mdPath) {
  const txt = fs.readFileSync(mdPath, "utf8");
  const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const line = m[1].match(/^coverImage:\s*["']?([^"'\r\n]+)["']?\s*$/m);
  return line ? line[1].trim() : null;
}

function checkFile(mdPath, { requireCover = true } = {}) {
  const cover = extractCoverImage(mdPath);
  if (!cover) {
    if (!requireCover) return { ok: true, warn: true, file: mdPath, reason: "legacy post modified without coverImage" };
    return { ok: false, file: mdPath, reason: "missing coverImage in frontmatter" };
  }
  if (/^https?:\/\//i.test(cover)) return { ok: true, file: mdPath, cover, note: "external URL" };
  const abs = path.join("public", cover.replace(/^\/+/, ""));
  if (!fs.existsSync(abs)) return { ok: false, file: mdPath, reason: `cover file not found: ${abs}` };
  const dim = readImageDimensions(abs);
  if (!dim) return { ok: false, file: mdPath, reason: `unable to read image dimensions: ${abs}` };
  if (dim.width < MIN_WIDTH) {
    return { ok: false, file: mdPath, reason: `width ${dim.width}px < ${MIN_WIDTH}px (${abs})` };
  }
  return { ok: true, file: mdPath, cover, width: dim.width, height: dim.height };
}

function gitDiffMd(filter, ref) {
  const out = execSync(`git diff --name-only --diff-filter=${filter} ${ref} -- ${BLOG_DIR}`, { encoding: "utf8" });
  return out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.endsWith(".md") && fs.existsSync(s));
}

const args = process.argv.slice(2);
if (args.includes("--report") || args.length === 0) {
  const all = fs
    .readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => path.join(BLOG_DIR, f));
  const results = all.map((f) => checkFile(f));
  const ok = results.filter((r) => r.ok);
  const bad = results.filter((r) => !r.ok);
  const pct = ((ok.length / all.length) * 100).toFixed(1);
  console.log(`Discover coverImage (>=${MIN_WIDTH}px): ${ok.length}/${all.length} (${pct}%) passed; ${bad.length} missing/invalid.`);
  process.exit(0);
}

const ciDiffIdx = args.indexOf("--ci-diff");
if (ciDiffIdx !== -1) {
  const ref = args[ciDiffIdx + 1] || "origin/main...HEAD";
  const added = gitDiffMd("A", ref);
  const modified = gitDiffMd("M", ref);
  const failures = [];
  const warnings = [];

  for (const f of added) {
    const res = checkFile(f, { requireCover: true });
    if (!res.ok) failures.push(res);
  }
  for (const f of modified) {
    const res = checkFile(f, { requireCover: false });
    if (!res.ok) failures.push(res);
    else if (res.warn) warnings.push(res);
  }

  for (const w of warnings) {
    console.warn(`⚠️  ${w.file}: ${w.reason} (non-blocking for legacy edits; add a 1536x1024 cover when refreshing)`);
  }
  if (failures.length > 0) {
    console.error(`❌ Discover cover CI gate FAILED (${failures.length} error(s)):`);
    for (const fail of failures) {
      console.error(`   - ${fail.file}: ${fail.reason}`);
    }
    console.error(`   Tip: generate a 1536x1024 cover with scripts/render-blog-cover.py and set coverImage in frontmatter.`);
    process.exit(1);
  }
  console.log(
    `✅ Discover cover CI gate PASS: ${added.length} added (strict), ${modified.length} modified verified (>=${MIN_WIDTH}px).`
  );
  process.exit(0);
}

let targets = [];
const diffIdx = args.indexOf("--diff");
if (diffIdx !== -1) {
  const ref = args[diffIdx + 1] || "origin/main";
  targets = gitDiffMd("AM", ref);
} else {
  targets = args.filter((s) => s.endsWith(".md"));
}

const failures = [];
for (const f of targets) {
  const res = checkFile(f);
  if (!res.ok) failures.push(res);
}

if (failures.length > 0) {
  console.error(`❌ Discover cover gate FAILED (${failures.length}/${targets.length}):`);
  for (const fail of failures) {
    console.error(`   - ${fail.file}: ${fail.reason}`);
  }
  console.error(`   Tip: generate a 1536x1024 cover with scripts/render-blog-cover.py and set coverImage in frontmatter.`);
  process.exit(1);
}

console.log(`✅ Discover cover gate PASS: ${targets.length} blog file(s) verified (>=${MIN_WIDTH}px).`);
