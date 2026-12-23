#!/usr/bin/env node
/**
 * 发布会员内容（增长视频课 + 闭门讨论会）到 Supabase 私有存储桶。仓库是公开的，原始文件和产物都不进仓库。
 *
 * 原始文件在本机 ~/content/jasonzhu-members/（可用 MEMBERS_CONTENT_DIR 换）：
 *   course-videos-final.txt（序号|文件名|标题）  course-videos-manifest.jsonl（Stream uid）  course-transcripts/*.srt
 *   sessions-final.txt（日期|主题|文件名|标题）   sessions-manifest.jsonl                    sessions-transcripts/*.srt
 *   sessions-summaries/<文件名>.md（可选，会议纪要）
 *
 * 用法：
 *   node scripts/publish-members-content.mjs --dry-run      只看要发什么，不联网写
 *   node scripts/publish-members-content.mjs                发布（线上 5 分钟内生效，不用部署）
 *   node scripts/publish-members-content.mjs --lock         给清单里所有视频开 requireSignedURLs（没签名就播不了）
 *   node scripts/publish-members-content.mjs --lock=<uid>   只锁一个
 *   node scripts/publish-members-content.mjs --check        逐个核对：没签名的地址必须打不开，桶对外必须读不到
 * 少了逐字稿会停下来（防止目录不全时把线上的冲掉），确实没有的加 --allow-missing。
 */
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

const ROOT = path.join(import.meta.dirname, "..");
const DIR = process.env.MEMBERS_CONTENT_DIR || path.join(os.homedir(), "content/jasonzhu-members");
const BUCKET = "members-content";
const STREAM_HOST = "https://customer-cnda9ycjoid8ngxv.cloudflarestream.com";
const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);

function loadEnv() {
  const file = process.env.ENV_FILE || path.join(ROOT, ".env.local");
  const env = { ...process.env };
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, "utf-8").split("\n")) {
    const m = line.match(/^([A-Z_0-9]+)=(.*)$/);
    if (m && !env[m[1]]) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return env;
}
const env = loadEnv();
function need(name) {
  if (!env[name]) throw new Error(`缺 ${name}（放在 .env.local，或用 ENV_FILE 指过去）`);
  return env[name];
}

function toSeconds(t) {
  const [h, m, sMs] = t.split(":");
  const [s, ms] = sMs.split(",");
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
}

function readSrt(file) {
  if (!fs.existsSync(file)) return [];
  const segments = [];
  for (const block of fs.readFileSync(file, "utf-8").trim().split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/).filter(Boolean);
    const timeLine = lines.find((l) => l.includes("-->"));
    if (lines.length < 2 || !timeLine) continue;
    const [start, end] = timeLine.split("-->").map((s) => s.trim());
    segments.push({ start: toSeconds(start), end: toSeconds(end), text: lines.slice(lines.indexOf(timeLine) + 1).join(" ").trim() });
  }
  return segments;
}

const readLines = (name) =>
  fs.readFileSync(path.join(DIR, name), "utf-8").split("\n").map((l) => l.trim()).filter(Boolean);

function readUids(name) {
  const file = [name, `${name}.tmp`].find((f) => fs.existsSync(path.join(DIR, f)));
  return file ? Object.fromEntries(readLines(file).map((l) => JSON.parse(l)).map((d) => [d.filename, d.uid])) : {};
}

const stemOf = (filename) => filename.replace(/\.[^.]+$/, "");
const durationOf = (transcript) => (transcript.length ? Math.round(transcript.at(-1).end) : null);

function buildCourse() {
  const uids = readUids("course-videos-manifest.jsonl");
  const episodes = readLines("course-videos-final.txt").map((line) => {
    const [order, filename, title] = line.split("|");
    const transcript = readSrt(path.join(DIR, "course-transcripts", `${stemOf(filename)}.srt`));
    return {
      order: Number(order), slug: `ep${order}`, title, uid: uids[filename] || null,
      durationSeconds: durationOf(transcript), transcript,
    };
  });
  return { episodes };
}

function buildSessions() {
  const uids = readUids("sessions-manifest.jsonl");
  const files = {};
  const sessions = readLines("sessions-final.txt")
    .map((line) => {
      const [date, topic, filename, title] = line.split("|");
      const stem = stemOf(filename);
      const slug = stem.replace(/[^a-zA-Z0-9一-龥]+/g, "-");
      const transcript = readSrt(path.join(DIR, "sessions-transcripts", `${stem}.srt`));
      const summaryFile = path.join(DIR, "sessions-summaries", `${stem}.md`);
      const summary = fs.existsSync(summaryFile) ? fs.readFileSync(summaryFile, "utf-8").trim() : "";
      // 存储路径不收中文，用 slug 的哈希
      const file = transcript.length || summary
        ? `sessions/${crypto.createHash("sha256").update(slug).digest("hex").slice(0, 24)}.json`
        : null;
      if (file) files[file] = { transcript, summary };
      return {
        slug, date, topic, title, uid: uids[filename] || null, durationSeconds: durationOf(transcript),
        hasTranscript: transcript.length > 0, hasSummary: !!summary, file,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  return { index: { sessions }, files };
}

const course = buildCourse();
const { index, files } = buildSessions();
const items = [
  ...course.episodes.map((e) => ({ name: `第 ${e.order} 集 ${e.title}`, uid: e.uid, lines: e.transcript.length })),
  ...index.sessions.map((s) => ({ name: `${s.date} ${s.title}`, uid: s.uid, lines: s.file ? files[s.file].transcript.length : 0 })),
];
const uids = items.map((i) => i.uid).filter(Boolean);

async function supabase(pathname, init = {}, key = need("SUPABASE_SERVICE_KEY")) {
  return fetch(`${need("NEXT_PUBLIC_SUPABASE_URL")}/storage/v1/${pathname}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...init.headers },
  });
}

async function publish() {
  const missing = items.filter((i) => !i.lines);
  if (missing.length && !has("--allow-missing")) {
    throw new Error(`这几条没有逐字稿，先不发：${missing.map((i) => i.name).join("；")}。确实没有就加 --allow-missing`);
  }
  const bucket = await supabase(`bucket/${BUCKET}`);
  if (bucket.ok) {
    if ((await bucket.json()).public) throw new Error(`存储桶 ${BUCKET} 是公开的，先改成私有`);
  } else {
    const r = await supabase("bucket", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
    });
    if (!r.ok) throw new Error(`建存储桶失败：${r.status} ${await r.text()}`);
    console.log(`建好私有存储桶 ${BUCKET}`);
  }
  // 先发逐字稿再发目录，目录里不会出现读不到的文件
  for (const [name, data] of [...Object.entries(files), ["course.json", course], ["sessions.json", index]]) {
    const r = await supabase(`object/${BUCKET}/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-upsert": "true", "cache-control": "no-store" },
      body: JSON.stringify(data),
    });
    if (!r.ok) throw new Error(`上传 ${name} 失败：${r.status} ${await r.text()}`);
    console.log(`已发布 ${name}`);
  }
}

async function lock(targets) {
  for (const uid of targets) {
    const r = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${need("CLOUDFLARE_STREAM_ACCOUNT_ID")}/stream/${uid}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${need("CLOUDFLARE_STREAM_API_TOKEN")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ uid, requireSignedURLs: true }),
      }
    );
    const j = await r.json();
    if (!j.success || !j.result.requireSignedURLs) throw new Error(`锁 ${uid} 失败：${r.status} ${JSON.stringify(j.errors)}`);
    console.log(`已上锁 ${uid.slice(0, 8)}… ${items.find((i) => i.uid === uid).name}`);
  }
}

async function check() {
  let bad = 0;
  for (const { uid, name } of items.filter((i) => i.uid)) {
    const codes = [];
    for (const p of ["manifest/video.m3u8", "manifest/video.mpd", "thumbnails/thumbnail.jpg", "downloads/default.mp4"]) {
      codes.push((await fetch(`${STREAM_HOST}/${uid}/${p}`)).status);
    }
    const open = codes.some((c) => c < 400);
    if (open) bad++;
    console.log(`${open ? "❌ 没签名也能打开" : "✅ 已锁"} ${codes.join("/")} ${name}`);
  }
  const anon = need("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  for (const name of ["course.json", "sessions.json", ...Object.keys(files)]) {
    const codes = [
      (await supabase(`object/${BUCKET}/${name}`, {}, anon)).status,
      (await supabase(`object/public/${BUCKET}/${name}`, {}, anon)).status,
    ];
    const open = codes.some((c) => c < 400);
    if (open) bad++;
    console.log(`${open ? "❌ 公开 key 读得到" : "✅ 对外读不到"} ${codes.join("/")} ${name}`);
  }
  if (bad) throw new Error(`${bad} 处没锁好`);
}

for (const i of items) console.log(`${i.uid ? "🎬" : "—"} ${String(i.lines).padStart(4)} 句  ${i.name}`);
const lockArg = args.find((a) => a === "--lock" || a.startsWith("--lock="));
if (has("--dry-run")) console.log("（dry-run，什么都没写）");
else if (has("--check")) await check();
else if (lockArg) {
  const only = lockArg.split("=")[1];
  if (only && !uids.includes(only)) throw new Error("这个 uid 不在清单里");
  await lock(only ? [only] : uids);
} else await publish();
