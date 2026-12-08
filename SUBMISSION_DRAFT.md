# Payment Reliability: Mock Assessment

**Candidate:** Fonguh Joy Akwi  
**Role:** Full-Stack, Payments, Data Analytics & AI Associate

## 1. Payment status endpoint

I would expose `GET /api/payments/:paymentId`. The example uses fictional in-memory records so it can be demonstrated without a database or payment provider. In a real service, the handler would query a database and require the caller to be authorized to view that payment.

The runnable implementation is in `src/server.js`. It returns `200` with the payment's ID, status, amount, currency, and creation time, or `404` for an unknown ID. The route does not accept or change payment state; payment status comes from the mock payment record. See `README.md` for setup and run instructions.
The runnable implementation is in `src/server.js`. Its fictional sample amounts use whole XAF units. It returns `200` with the payment's ID, status, amount, currency, and creation time, or `404` for an unknown ID. The route does not accept or change payment state; payment status comes from the mock payment record. See `README.md` for setup and run instructions.

A successful lookup returns `200` with the payment's ID, status, amount, and currency. An unknown ID returns `404`. The route does not accept or change payment state; payment status should come from the trusted payment record, not from caller-supplied values.

## 2. Webhook validation and duplicate events

The demo webhook handler in `src/server.js`:

1. Verifies an HMAC-SHA256 signature over the raw body and timestamp with a constant-time comparison.
2. Rejects timestamps more than five minutes old and validates the event shape and status.
3. Tracks event IDs in memory and acknowledges a repeated event without applying it twice.
4. Updates only a known payment and rejects a conflicting transition from a terminal status.

Providers commonly retry when they do not receive an acknowledgement. Signature verification helps establish that the event came from the provider; idempotency prevents the same valid event from being applied twice. This demo uses in-memory storage, so a production version would persist event IDs with a unique constraint and update the payment in a database transaction.

## 3. Daily payment success rate

The PostgreSQL schema, fictional sample transactions, and query are in `sql/daily_success_rate.sql`. The query groups by UTC day and counts all attempts, including pending ones, in the denominator.

For example, if a day has 8 successful attempts and 2 failed attempts, the rate is `8 / 10 * 100 = 80%`. Failed and pending attempts remain in the denominator; I would confirm that this matches the business definition before comparing reports.

## 4. Operational insight and security precaution

**Operational insight:** Track daily success rate alongside total attempt volume and failure reason. A sudden drop in success rate is worth investigating, but a percentage based on very few attempts can be misleading; compare the count and failure categories before escalating.

**Security precaution:** Never expose payment-provider secrets or accept payment status from an unauthenticated caller. Keep credentials in a secret manager or environment configuration, verify webhook signatures, and authorize access to payment records so one customer cannot retrieve another customer's payment.

## AI-tool disclosure

I used GitHub Copilot to help organize the response and draft example code and SQL. I ran the automated API tests and reviewed the logic against the assignment requirements. All sample payment data is fictional.
