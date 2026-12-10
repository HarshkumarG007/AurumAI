-- Migration: Add customizable per-user sudden shock preferences (v3.3 - Dec 10, 2026)
-- Run inside Supabase SQL Editor (or via psycopg2) alongside 20261204_add_gold_18k.sql

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS shock_alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS custom_shock_pct NUMERIC(5, 2);

ALTER TABLE users
  DROP CONSTRAINT IF EXISTS users_custom_shock_pct_check,
  ADD CONSTRAINT users_custom_shock_pct_check
    CHECK (custom_shock_pct IS NULL OR (custom_shock_pct >= 0.5 AND custom_shock_pct <= 15.0));
