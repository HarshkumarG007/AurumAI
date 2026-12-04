-- Migration: Add 18K Gold ('gold_18k') support across Aurum AI PostgreSQL tables
-- Run inside Supabase SQL Editor when upgrading an existing v2.0/v3.0 instance to v3.1

ALTER TABLE users
  DROP CONSTRAINT IF EXISTS users_preferred_metal_check,
  ADD CONSTRAINT users_preferred_metal_check
    CHECK (preferred_metal IN ('gold_24k', 'gold_22k', 'gold_18k', 'silver'));

ALTER TABLE market_data
  DROP CONSTRAINT IF EXISTS market_data_metal_check,
  ADD CONSTRAINT market_data_metal_check
    CHECK (metal IN ('gold_24k', 'gold_22k', 'gold_18k', 'silver'));

ALTER TABLE alert_history
  DROP CONSTRAINT IF EXISTS alert_history_metal_check,
  ADD CONSTRAINT alert_history_metal_check
    CHECK (metal IN ('gold_24k', 'gold_22k', 'gold_18k', 'silver'));
