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

// 2026-12-25 的事故，两条路都要挡住：第一次发，和账本里那批没发出去的补发
test("sendWithLedger never hands the mail service a malformed address", async () => {
  const { state, deps } = fakes([row(1), row(2, { email: "ab@c.d" }), row(3)]);
  const code = await quiet(() => sendWithLedger(job(), deps));
  assert.equal(code, 0);
  assert.deepEqual(state.batches.flatMap((b) => b.emails).map((e) => e.to), ["reader1@gmail.com", "reader3@gmail.com"]);
  assert.equal(state.ledger.at(-1).total, 2);
});

test("a batch the mail service refused is retried without the malformed address", async () => {
  const rows = [row(1), row(2, { email: "ab@c.d" }), row(3)];
  const refused = { status: "failed", attempts: 1, total: 3, sent: 0, pending: [{ key: "test/issue/batch-01", ids: rows.map((r) => r.id) }], error: "batch-01: 422 validation_error Invalid `to` field." };
  const { state, deps } = fakes(rows);
  deps.readLedger = async () => refused;
  const code = await quiet(() => sendWithLedger(job(), deps));
  assert.equal(code, 0);
  assert.deepEqual(state.batches.map((b) => [b.key, b.emails.map((e) => e.to)]), [["test/issue/batch-01", ["reader1@gmail.com", "reader3@gmail.com"]]]);
  const last = state.ledger.at(-1);
  assert.deepEqual({ status: last.status, sent: last.sent, dropped: last.dropped }, { status: "sent", sent: 2, dropped: 1 });
});

// 2026-12-27：被 Resend 整批拒掉的批次一封都没发出去。补发时人数变了（坏地址被剔掉），
// 如果还用原来的编号，Resend 可能回 409 invalid_idempotent_request，代码会当成「已经发过」，这批人照样收不到。
const refused = { ok: false, status: 422, error: "422 validation_error Invalid `to` field.", stop: false };

test("a batch the mail service refused waits for its retry under a new key", async () => {
  const { state, deps } = fakes([row(1), row(2)]);
  deps.sendBatch = async () => refused;
  const code = await quiet(() => sendWithLedger(job(), deps));
  assert.equal(code, 1);
  const last = state.ledger.at(-1);
  assert.equal(last.status, "failed");
  assert.deepEqual(last.pending, [{ key: "test/issue/batch-01-r1", ids: [row(1).id, row(2).id] }]);
});

test("a batch that got no answer keeps its key, because it may have gone out", async () => {
  const { state, deps } = fakes([row(1), row(2)]);
  deps.sendBatch = async () => ({ ok: false, error: "no response: The operation was aborted due to timeout", stop: true });
  await quiet(() => sendWithLedger(job(), deps));
  assert.equal(state.ledger.at(-1).pending[0].key, "test/issue/batch-01");
});

test("a batch refused again gets the next key, not a longer one", async () => {
  const rows = [row(1), row(2)];
  const { state, deps } = fakes(rows);
  deps.readLedger = async () => ({ status: "failed", attempts: 1, total: 2, sent: 0, pending: [{ key: "test/issue/batch-01-r1", ids: rows.map((r) => r.id) }] });
  deps.sendBatch = async () => refused;
  await quiet(() => sendWithLedger(job(), deps));
  assert.equal(state.ledger.at(-1).pending[0].key, "test/issue/batch-01-r2");
});
