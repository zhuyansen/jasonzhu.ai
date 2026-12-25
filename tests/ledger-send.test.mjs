import test from "node:test";
import assert from "node:assert/strict";
import { sendWithLedger } from "../scripts/lib/ledger-send.mjs";
import { UNSUBSCRIBE_PLACEHOLDER, pickEnglishRecipients } from "../scripts/lib/newsletter.mjs";

process.env.UNSUBSCRIBE_SECRET = "test-only-secret";

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n, over = {}) => ({ id: uuid(n), email: `reader${n}@gmail.com`, source: "handbook-gate", subscribed_at: "2026-11-02T08:00:00+00:00", unsubscribed_at: null, ...over });

function fakes(rows) {
  const state = { ledger: [], batches: [] };
  return {
    state,
    deps: {
      readLedger: async () => null,
      writeLedger: async (id, record) => { state.ledger.push({ id, ...record }); },
      fetchSubscribers: async () => rows,
      sendBatch: async (emails, key) => { state.batches.push({ key, emails }); return { ok: true }; },
    },
  };
}
const job = (over = {}) => ({ id: "weekly:test-issue", keyPrefix: "test/issue", html: `<p>hi</p><a href="${UNSUBSCRIBE_PLACEHOLDER}">u</a>`, subject: "s", from: "A <a@jasonzhu.ai>", resendKey: "k", run: "test", ...over });
const quiet = async (fn) => { const { log, error } = console; console.log = console.error = () => {}; try { return await fn(); } finally { console.log = log; console.error = error; } };

test("sendWithLedger sends the Chinese list by default, with Chinese unsubscribe links", async () => {
  const { state, deps } = fakes([row(1), row(2, { source: "prompts-en" }), row(3)]);
  const code = await quiet(() => sendWithLedger(job(), deps));
  assert.equal(code, 0);
  const emails = state.batches.flatMap((b) => b.emails);
  assert.deepEqual(emails.map((e) => e.to), ["reader1@gmail.com", "reader3@gmail.com"]);
  assert.ok(emails.every((e) => e.html.includes("/zh/unsubscribe") && !("reply_to" in e)));
  assert.equal(state.ledger.at(-1).status, "sent");
  assert.equal(state.ledger.at(-1).sent, 2);
});

test("sendWithLedger uses the job's audience, language and reply-to when given", async () => {
  const { state, deps } = fakes([row(1), row(2, { source: "prompts-en" }), row(3, { source: "prompts-en-images" }), row(4, { source: "prompts-en", unsubscribed_at: "2026-12-01T00:00:00+00:00" })]);
  const code = await quiet(() => sendWithLedger(job({ pick: pickEnglishRecipients, lang: "en", replyTo: "jason@jasonzhu.ai" }), deps));
  assert.equal(code, 0);
  const emails = state.batches.flatMap((b) => b.emails);
  assert.deepEqual(emails.map((e) => e.to), ["reader2@gmail.com", "reader3@gmail.com"]);
  assert.ok(emails.every((e) => e.html.includes("/en/unsubscribe") && e.reply_to === "jason@jasonzhu.ai"));
  assert.ok(emails.every((e) => /^<https:\/\/jasonzhu\.ai\/api\/unsubscribe\?/.test(e.headers["List-Unsubscribe"])));
  assert.equal(state.ledger.at(-1).sent, 2);
});

test("sendWithLedger records a failure instead of sending when the audience comes back empty", async () => {
  const { state, deps } = fakes([row(1)]);
  const code = await quiet(() => sendWithLedger(job({ pick: pickEnglishRecipients, lang: "en" }), deps));
  assert.equal(code, 1);
  assert.equal(state.batches.length, 0);
  assert.equal(state.ledger.at(-1).status, "failed");
});
