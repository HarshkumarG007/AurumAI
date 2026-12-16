-- Migration: PWA Web Push shock & target subscriptions (v3.7 - Dec 16, 2026)
-- Stores VAPID browser endpoints strictly via server-side SERVICE_ROLE_KEY (RLS locked)

CREATE TABLE IF NOT EXISTS push_subscriptions (
    endpoint_hash TEXT PRIMARY KEY,
    endpoint TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    preferred_metal TEXT NOT NULL DEFAULT 'gold_24k' CHECK (preferred_metal IN ('gold_24k', 'gold_22k', 'gold_18k', 'silver')),
    target_price_inr NUMERIC(12, 2),
    shock_alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    custom_shock_pct NUMERIC(5, 2) CHECK (custom_shock_pct IS NULL OR (custom_shock_pct >= 0.5 AND custom_shock_pct <= 15.0)),
    last_notified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_metal ON push_subscriptions (preferred_metal);
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
