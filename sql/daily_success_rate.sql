CREATE TABLE payments (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
    amount INTEGER NOT NULL,
    currency CHAR(3) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

-- Amounts are whole XAF units.
INSERT INTO payments (id, status, amount, currency, created_at) VALUES
    ('pay_demo_001', 'succeeded', 2500, 'XAF', '2026-12-01T10:15:00Z'),
    ('pay_demo_002', 'failed',    1800, 'XAF', '2026-12-01T11:30:00Z'),
    ('pay_demo_003', 'succeeded', 3200, 'XAF', '2026-12-02T09:00:00Z'),
    ('pay_demo_004', 'pending',   1200, 'XAF', '2026-12-02T09:30:00Z');

-- Assumption: every attempt, including pending attempts, is in the denominator.
SELECT
    DATE(created_at AT TIME ZONE 'UTC') AS payment_day,
    COUNT(*) AS total_attempts,
    COUNT(*) FILTER (WHERE status = 'succeeded') AS successful_payments,
    ROUND(
        100.0 * COUNT(*) FILTER (WHERE status = 'succeeded')
        / NULLIF(COUNT(*), 0),
        2
    ) AS success_rate_pct
FROM payments
GROUP BY DATE(created_at AT TIME ZONE 'UTC')
ORDER BY payment_day;
