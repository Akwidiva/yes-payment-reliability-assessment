const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { test } = require("node:test");
const { createApp } = require("../src/server");

const webhookSecret = "test-only-secret";

async function startTestServer(t) {
  const server = createApp({ webhookSecret }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

function signedHeaders(body, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${body}`)
    .digest("hex");

  return {
    "content-type": "application/json",
    "x-webhook-timestamp": String(timestamp),
    "x-webhook-signature": signature,
  };
}

test("returns a mock payment and a not-found response for an unknown ID", async (t) => {
  const baseUrl = await startTestServer(t);
  const foundResponse = await fetch(`${baseUrl}/api/payments/pay_demo_001`);
  const foundPayment = await foundResponse.json();

  assert.equal(foundResponse.status, 200);
  assert.equal(foundPayment.status, "succeeded");
  assert.equal(foundPayment.amount, 2500);
  assert.equal(foundPayment.currency, "XAF");

  const missingResponse = await fetch(`${baseUrl}/api/payments/pay_missing`);
  assert.equal(missingResponse.status, 404);
  assert.deepEqual(await missingResponse.json(), { error: "payment_not_found" });
});

test("verifies a webhook and acknowledges a repeated event without applying it twice", async (t) => {
  const baseUrl = await startTestServer(t);
  const body = JSON.stringify({
    id: "evt_demo_001",
    type: "payment.updated",
    data: { paymentId: "pay_demo_003", status: "succeeded" },
  });
  const headers = signedHeaders(body);

  const firstResponse = await fetch(`${baseUrl}/api/webhooks/payments`, {
    method: "POST",
    headers,
    body,
  });
  const duplicateResponse = await fetch(`${baseUrl}/api/webhooks/payments`, {
    method: "POST",
    headers,
    body,
  });

  assert.equal(firstResponse.status, 200);
  assert.deepEqual(await firstResponse.json(), { received: true, duplicate: false });
  assert.equal(duplicateResponse.status, 200);
  assert.deepEqual(await duplicateResponse.json(), { received: true, duplicate: true });

  const paymentResponse = await fetch(`${baseUrl}/api/payments/pay_demo_003`);
  assert.equal((await paymentResponse.json()).status, "succeeded");
});

test("rejects a webhook with an invalid signature", async (t) => {
  const baseUrl = await startTestServer(t);
  const body = JSON.stringify({
    id: "evt_demo_002",
    type: "payment.updated",
    data: { paymentId: "pay_demo_003", status: "failed" },
  });
  const headers = signedHeaders(body);
  headers["x-webhook-signature"] = "0".repeat(64);

  const response = await fetch(`${baseUrl}/api/webhooks/payments`, {
    method: "POST",
    headers,
    body,
  });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_signature" });
});

test("rejects stale webhook timestamps", async (t) => {
  const baseUrl = await startTestServer(t);
  const body = JSON.stringify({
    id: "evt_demo_003",
    type: "payment.updated",
    data: { paymentId: "pay_demo_003", status: "failed" },
  });
  const headers = signedHeaders(body, Math.floor(Date.now() / 1000) - 301);

  const response = await fetch(`${baseUrl}/api/webhooks/payments`, {
    method: "POST",
    headers,
    body,
  });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "stale_webhook" });
});
