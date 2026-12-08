# Mock Payment Reliability API

A small Express project for the Mastercard Foundation Associates Program assessment. It uses fictional in-memory payments only; it does not connect to a payment provider or production system.
A small Express project for the Mastercard Foundation Associates Program assessment. It uses fictional in-memory payments only; it does not connect to a payment provider or production system. Sample amounts are whole XAF units.

## Run locally

Requires Node.js 18 or newer.

```powershell
npm install
$env:WEBHOOK_SECRET = "local-demo-secret"
npm start
```

The API listens on `http://localhost:3000`. In another terminal, retrieve a sample payment:

```powershell
Invoke-RestMethod http://localhost:3000/api/payments/pay_demo_001
```

Try an unknown ID to see the `404` response:

```powershell
Invoke-RestMethod http://localhost:3000/api/payments/not-a-payment
```

Run the automated tests with:

```powershell
npm test
```

## What is included

- `GET /api/payments/:paymentId` returns a mock payment or `404`.
- `POST /api/webhooks/payments` verifies an HMAC-SHA256 signature over the raw body and timestamp, rejects timestamps older than five minutes, and acknowledges repeated event IDs without applying them twice.
- `sql/daily_success_rate.sql` creates fictional PostgreSQL sample data and calculates success rate by UTC day. Pending attempts are included in the denominator.

The webhook secret used by the server must be set in `WEBHOOK_SECRET`. The automated tests use a separate test-only secret. This demo stores payments and processed event IDs in memory, so state is reset when the server restarts. A production service would use durable storage with a unique event-ID constraint and a transaction, and would authenticate and authorize payment lookups. Do not use this mock service with real payment data.

## AI disclosure

GitHub Copilot assisted with organizing the assessment and drafting code and SQL. The candidate should review and run the examples, verify the assumptions, and be prepared to explain the implementation before submission.
