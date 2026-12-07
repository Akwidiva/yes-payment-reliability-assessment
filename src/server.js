const crypto = require("node:crypto");
const express = require("express");

const initialPayments = [
  {
    id: "pay_demo_001",
    status: "succeeded",
    amount: 2500,
    currency: "USD",
    createdAt: "2026-12-01T10:15:00.000Z",
  },
  {
    id: "pay_demo_002",
    status: "failed",
    amount: 1800,
    currency: "USD",
    createdAt: "2026-12-01T11:30:00.000Z",
  },
  {
    id: "pay_demo_003",
    status: "pending",
    amount: 3200,
    currency: "USD",
    createdAt: "2026-12-02T09:00:00.000Z",
  },
];

const allowedStatuses = new Set(["pending", "succeeded", "failed"]);
const eventIdPattern = /^[A-Za-z0-9_-]{1,100}$/;

function createApp({ webhookSecret, payments = initialPayments, now = Date.now } = {}) {
  if (!webhookSecret) {
    throw new Error("A webhook secret is required");
  }

  const paymentStore = new Map(payments.map((payment) => [payment.id, { ...payment }]));
  const processedEventIds = new Set();
  const app = express();

  app.get("/health", (request, response) => {
    response.json({ status: "ok" });
  });

  app.get("/api/payments/:paymentId", (request, response) => {
    const payment = paymentStore.get(request.params.paymentId);

    if (!payment) {
      return response.status(404).json({ error: "payment_not_found" });
    }

    return response.json(payment);
  });

  app.post(
    "/api/webhooks/payments",
    express.raw({ type: "application/json", limit: "64kb" }),
    (request, response) => {
      if (!Buffer.isBuffer(request.body)) {
        return response.status(400).json({ error: "invalid_body" });
      }

      const timestampHeader = request.get("x-webhook-timestamp");
      const signature = request.get("x-webhook-signature");
      const timestamp = Number(timestampHeader);

      if (!Number.isInteger(timestamp) || !signature || !/^[a-f0-9]{64}$/i.test(signature)) {
        return response.status(401).json({ error: "invalid_signature" });
      }

      if (Math.abs(Math.floor(now() / 1000) - timestamp) > 300) {
        return response.status(401).json({ error: "stale_webhook" });
      }

      const signedPayload = Buffer.concat([
        Buffer.from(`${timestampHeader}.`, "utf8"),
        request.body,
      ]);
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(signedPayload)
        .digest();
      const receivedSignature = Buffer.from(signature, "hex");

      if (
        receivedSignature.length !== expectedSignature.length ||
        !crypto.timingSafeEqual(receivedSignature, expectedSignature)
      ) {
        return response.status(401).json({ error: "invalid_signature" });
      }

      let event;
      try {
        event = JSON.parse(request.body.toString("utf8"));
      } catch {
        return response.status(400).json({ error: "invalid_json" });
      }

      if (
        !event ||
        typeof event.id !== "string" ||
        !eventIdPattern.test(event.id) ||
        event.type !== "payment.updated" ||
        !event.data ||
        typeof event.data.paymentId !== "string" ||
        !allowedStatuses.has(event.data.status)
      ) {
        return response.status(400).json({ error: "invalid_event" });
      }

      if (processedEventIds.has(event.id)) {
        return response.json({ received: true, duplicate: true });
      }

      const payment = paymentStore.get(event.data.paymentId);
      if (!payment) {
        return response.status(404).json({ error: "payment_not_found" });
      }

      if (payment.status !== "pending" && payment.status !== event.data.status) {
        return response.status(409).json({ error: "invalid_payment_transition" });
      }

      payment.status = event.data.status;
      processedEventIds.add(event.id);
      return response.json({ received: true, duplicate: false });
    },
  );

  return app;
}

if (require.main === module) {
  const webhookSecret = process.env.WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error("Set WEBHOOK_SECRET before starting the server");
  }

  const port = Number(process.env.PORT) || 3000;
  createApp({ webhookSecret }).listen(port, () => {
    console.log(`Mock payments API listening on http://localhost:${port}`);
  });
}

module.exports = { createApp };
