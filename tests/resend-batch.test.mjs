import test from "node:test";
import assert from "node:assert/strict";
import { sendBatch } from "../scripts/lib/resend-batch.mjs";

// sendBatch 要把 Resend 的状态码交回去：调用方据此判断这批是「一封没发」（4xx，可以换编号重发）还是「不知道发没发」
test("sendBatch reports the status code when Resend refuses a batch", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ name: "validation_error", message: "Invalid `to` field." }), { status: 422, headers: { "content-type": "application/json" } });
  try {
    const result = await sendBatch([{ to: "ab@c.d" }], "test/key", "batch-01", "k");
    assert.equal(result.ok, false);
    assert.equal(result.status, 422);
    assert.equal(result.stop, false);
  } finally {
    globalThis.fetch = real;
  }
});
