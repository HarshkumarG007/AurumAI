# task.md — Task Breakdown

**Version:** 3.7 — 2026-12-16
**Status:** Phases 1–21 Built & Verified; EN/हिंदी Devanagari UI, VAPID PWA Push Alerts, Ex-GST Parity, 15m Live Self-Heal & Lighthouse 100/100/100/97+ CI Gate Active (Run SQL Migrations on Supabase Optional)

---

## Phase 0 — Setup
- [x] Confirm current best free, non-preview Gemini model in Google AI Studio; record model name + rate limits + verification date in `memory.md` (Gemini Flash free tier verified 2026-09-27: 15 RPM, 1500 RPD)
- [x] Telegram bot configuration via environment variables (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_SECRET_TOKEN`)
- [x] Supabase project configuration; applied schema from `database/schema.sql`
- [x] GitHub repo with Actions enabled (`hourly_fetch.yml`, `keepalive_check.yml`)

## Phase 1 — Price Fetch Pipeline
- [x] Write fetch script: `yfinance` pull for `GC=F`, `SI=F`, `INR=X` (`ml_pipeline/fetch.py`)
- [x] Implement price calculator (spot × fx × (1 + duty (15%) + GST (3%))); verified 1.18 multiplier
- [x] Write to `market_data` table with parameterized SQL (`RULE-010`)
- [x] Implement last-known-good cache fallback (`ml_pipeline/cache.json`) for when `yfinance` fails (`RULE-011`)
- [x] Wire the fetch script into GitHub Actions hourly schedule (`.github/workflows/hourly_fetch.yml`)
- [x] Verified via `tests/test_phase1_ingestion.py` (6/6 tests passed)

## Phase 2 — Historical Context Engine
- [x] Implement MA7, MA15, MA30 and deviation calculations (`ml_pipeline/moving_averages.py`)
- [x] Hand-compute expected moving averages for synthetic 7-day, 15-day, 30-day sequences; verified exact cent match
- [x] Confirm output is a factual, non-predictive comparison statement

## Phase 3 — Telegram Webhook + Agent
- [x] Set up webhook handler in Next.js App Router (`app/api/telegram/webhook/route.ts`)
- [x] Webhook secret token validation returning silent 200 OK on mismatch (`RULE-004`)
- [x] Instant 200 OK acknowledgment with background async execution via `after()` (`RULE-005`)
- [x] Per-chat sliding window rate limiter: 15 req/min, 60 req/hr (`RULE-020`)
- [x] Gemini Flash agent integration with 4 deterministic tools (`agent/gemini_agent.ts`, `agent/tools/market_tools.ts`)
- [x] Server-side `chat_id` isolation: LLM cannot query or modify other users' targets (`RULE-009`)
- [x] Canned-template deterministic fallback when Gemini API key missing/rate-limited
- [x] Response Formatter that appends mandatory disclaimer in 100% of price outputs (`agent/utils/disclaimer.ts`, `RULE-012`)
- [x] Verified via `tests/test_phase2_webhook.mjs` and `tests/test_phase3_tools.mjs`

## Phase 4 — Voice
- [x] Wire Edge-TTS with `hi-IN-SwaraNeural` (`ml_pipeline/tts_convert.py`)
- [x] Transcode to Telegram native voice note format via FFmpeg: libopus, 48kHz, mono, 24kbps in OGG container (`RULE-006`)
- [x] Implement text fallback when TTS/FFmpeg raises an exception (`RULE-011`)
- [x] Enforce ephemeral audio lifecycle: delete audio files immediately after dispatch (`RULE-021`)
- [x] Verified via `tests/test_phase4_voice.py` and `scripts/test_live_telegram_voice.py`

## Phase 5 — Alerts + State Machine
- [x] Implement alert checking logic inside hourly fetch job (`ml_pipeline/alert_engine.py`)
- [x] Target-hit crossing detection with 48h suppression
- [x] MA-deviation trigger (>1.5% drop below 15-day MA) with 48h suppression
- [x] Secure internal cron endpoint (`app/api/cron/process-alerts/route.ts`)
- [x] Verified via `tests/test_phase5_alerts.py` (3/3 tests passed)

## Phase 6 — Trend Prediction Gating (Honest Negative Result)
- [x] Walk-forward backtest framework across 462 trading days / 11 folds (`ml_pipeline/trend_signal/backtest.py`)
- [x] Honest out-of-sample reporting: 61.04% model accuracy equals 61.04% majority baseline (0.00% edge)
- [x] Enforce `RULE-016` & `RULE-017`: Feature does NOT ship; `trend_signal_validated` strictly remains `FALSE`
- [x] Verified via `tests/test_phase6_gating.py` (3/3 tests passed)

## Phase 7 — Wrap-up & Deployment Hardening
- [x] Confirm zero recurring cost across all services (Vercel, Supabase, GitHub Actions, Google AI Studio) (`RULE-007`)
- [x] Automated threat model test suite covering all 5 attack vectors (`tests/test_phase7_threat_model.mjs`)
- [x] Monthly keepalive workflow to prevent 60-day GitHub Actions auto-disablement (`.github/workflows/keepalive_check.yml`, `RULE-023`)
- [x] Final review of every message template and prompt for strict non-directive language (`RULE-003`, `RULE-022`)
- [x] Repository pushed to remote `origin/main` (`https://github.com/HarshkumarG007/AurumAI`)
- [x] Explicit human confirmation received and live public production deployment complete
- [x] Native/fluent Hindi speaker tone check complete with polished conversational copy (`RULE-018`)

## Phase 8 — Full-Stack Command Center (Obsidian-Gold Design System)
- [x] Luxury glassmorphic dark UI with Outfit, Inter, and JetBrains Mono fonts (`app/globals.css`, `app/layout.tsx`)
- [x] Live bullion tickers (24K, 22K, Silver) with moving average benchmark deviation tags (MA7, MA15, MA30)
- [x] Interactive SVG price trajectory chart with toggleable moving average overlays
- [x] Pure deterministic Affordability Calculator (Grams, Tolas, Pavans, Troy Ounces + 15% Duty + 3% GST breakdown per `RULE-001`)
- [x] International Spot vs Domestic Landed Arbitrage Explorer (COMEX -> FX -> Duty -> GST)
- [x] Interactive Target Alert Creator & Simulator (`app/api/alerts/create/route.ts`)
- [x] Web conversation sandbox & in-browser Hindi audio preview
- [x] Instantaneous first paint with institutional anchor defaults; zero blank loading flashes
- [x] Verified via Next.js App Router production build: `npm run build` completed with 0 errors across 6 static/dynamic routes
- [x] Live on Vercel: `https://aurumai-opal.vercel.app`

## Phase 9 — Multi-Asset Data Mining & Econometric EDA
- [x] Multi-asset data mining pipeline (`ml_pipeline/data_engineering/multi_asset_miner.py`) ingesting Gold (`GC=F`), Silver (`SI=F`), USD/INR (`INR=X`), Crude Oil (`CL=F`), US 10Y Yields (`^TNX`) (782 trading days, 20 clean columns)
- [x] 38-factor quantitative feature engineering matrix (`ml_pipeline/data_engineering/feature_engineer.py`)
- [x] Augmented Dickey-Fuller (ADF) stationarity profiling: Proved raw gold price contains unit root (non-stationary, $t = -1.157$, $p > 0.10$) while daily log returns are stationary ($t = -25.696$, $p < 0.001$)
- [x] Return distribution analysis: Documented high kurtosis of 6.293 (fat-tailed jump risk) and negative skewness (-1.062)
- [x] Predictive linear correlation scan: Confirmed weak correlation ($|r| < 0.18$) between technical factors and 5-day forward return

## Phase 10 — Advanced ML Benchmark, Untouched Holdout & Physical Transaction Costs
- [x] Walk-forward evaluation across 4 model families: Naive Majority, Regularized Logistic L2, Random Forest, HistGradientBoosting
- [x] Selection-bias demonstration: Reference pipeline (`ml_pipeline/trend_signal_research_pipeline.py`) proved in-sample winning models overfit and collapse on untouched holdouts (-5.33% edge)
- [x] Real market data evaluation (`ml_pipeline/evaluate_real_holdout.py`): Models achieved 51.19% on final untouched holdout vs 59.52% naive baseline (-8.33% edge deficit)
- [x] Physical bullion transaction cost modeling (4% round-trip friction): Strategy produces deeply negative annualized Sharpe ratio (-4.63)
- [x] `RULE-016` & `RULE-017` physical invariant gating: Rejection of directional predictions; `trend_signal_validated` strictly locked to `FALSE`
- [x] Automated weekly retraining and invariant testing CI/CD workflow (`.github/workflows/ml_pipeline_eval.yml`)

## Phase 11 — Red Team Privacy & Security Audit
- [x] VULN-01 (IDOR on `/api/alerts/create`): Whitelisted sandbox IDs, isolated unauthenticated requests to simulation mode, closed account hijacking
- [x] VULN-02 (Timing Attacks): Implemented constant-time cryptographic buffer comparisons (`crypto.timingSafeEqual`) for webhook and cron secret tokens
- [x] VULN-03 (HTTP Security Headers): Injected strict `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, and `Referrer-Policy` in `next.config.mjs`
- [x] VULN-04 (In-Memory Heap DoS): Added active key-reclamation and bounded LRU storage (`MAX_TRACKED_IDENTIFIERS = 5000`) in `agent/utils/rate_limit.ts`
- [x] VULN-05 (Prompt Injection): Capped user inputs at 500 characters and encapsulated within `<user_query>` XML boundaries
- [x] VULN-06 (Alert API Flooding): Added sliding-window IP rate limiting (10 req/min) on `/api/alerts/create`
- [x] VULN-07 (PII Sanitization): Scrubbed all hardcoded test chat IDs and database references from test scripts and documentation
- [x] Verified via dedicated automated Red Team test suite (`tests/test_red_team_audit.mjs`): 12/12 tests passed
- [x] Total automated test suite: 18 Python tests + 28 TypeScript/Red Team tests = 46/46 passed (100%)

## Phase 12 — Daily Morning Digest & Operational Reliability
- [x] Configured Vercel Cron via `vercel.json` (`30 3 * * *`, 09:00 AM IST daily morning digest per Spec §8)
- [x] Implemented `/api/cron/daily-digest` with timing-safe `CRON_SECRET` validation (CWE-208)
- [x] Cultural morning greeting with landed price and 15-day MA contextual comparison (Spec §2)
- [x] Spec §7: 90-day retention cleanup for `chat_log` running during daily digest execution
- [x] Auto-enrollment of users in `users` table on `/start` command for automated delivery
- [x] Fixed step-level secret conditional evaluation in `.github/workflows/hourly_fetch.yml`
- [x] Automated test suite: `tests/test_daily_digest.mjs` (2/2 tests passed)
- [x] Total automated test suite: 18 Python tests + 30 TypeScript tests = **48/48 passed (100%)**

## Phase 13 — CI/CD Pipeline Resilience & FFmpeg Runner Integration
- [x] Diagnosed GitHub Actions workflow failure on `ml_pipeline_eval.yml` (run `36310305236`): runner `ubuntu-latest` lacked system `ffmpeg` binary
- [x] Added `Install System Dependencies (FFmpeg)` (`sudo apt-get install -y ffmpeg`) prior to running pytest suite
- [x] Integrated `tests/test_daily_digest.mjs` into GitHub Actions TypeScript test execution suite
- [x] Implemented defensive `shutil.which("ffmpeg")` skip guard in `tests/test_phase4_voice.py` for headless local development environments
- [x] Verified full local test suite passing (18/18 Python + 30/30 TypeScript = 48/48 tests, 100% green)

## Phase 14 — Vintage Manuscript Monograph & Interactive Journal Modal
- [x] First-Person Technical Monograph & Whitepaper authored: `JOURNAL_ARTICLE.md` (15 chapters, 782 trading days, econometric proofs, physical friction math, and developer attribution)
- [x] Master Build Prompt upgraded to v3.0: `Aurum_AI_Build_Rules_and_Prompt.md` (30 strict engineering rules codified)
- [x] Interactive Documentation Ecosystem Link Tree created in `README.md` (12 documents across 5 context domains)
- [x] Reusable Vintage Manuscript component built: `app/components/JournalManuscript.tsx` with burned-edge vignettes, glowing ember breathing animation, ink & feather aesthetics, illuminated calligraphic drop caps, crimson wax seal, and chapter quick-nav
- [x] Dedicated Standalone Monograph page implemented: `app/journal/page.tsx` with frosted-glass navigation, SEO metadata, and responsive layout
- [x] Interactive Modal Pop-Up with Ultra-Deep Backdrop Blur (`backdrop-filter: blur(22px) saturate(190%)`) wired to the footer story trigger card in `app/page.tsx`, featuring Escape key listener, backdrop click dismiss, and background scroll lock
- [x] Updated statutory footer attribution: `CC AurumAI 2026 All Rights Reserved • Crafted with ❤️ by Harsh Kumar Gupta, AI/ML Engineer` with live LinkedIn and GitHub profiles
- [x] Next.js production build verified: `npm run build` completed with 0 errors across all 8 static/dynamic routes in 1758ms
- [x] Browser subagent visual verification completed with live screenshots

## Phase 15 — 2026 Bullion Supercycle Observatory & Release v3.0 Synchronization (Dec 4, 2026)
- [x] Researched real 2026 market catalysts (Jan 29 ATH & Jan 30 CME shock, May 13 15%+3% customs duty confirmation, Jun 5 NFP, Oct–Nov liquidation washout, Dec 4 RBI 50 bps rate hike pullback)
- [x] Refreshed live Supabase `market_data` & `ml_pipeline/cache.json` (`2026-12-04`: 24K `₹129,697.96`, 22K `₹118,889.80`, Silver `₹1,543.28/10g`)
- [x] Re-executed full 3-year pipeline (`multi_asset_miner.py`: 781 rows, `feature_engineer.py`: 581x38, `eda_profiler.py`, `advanced_ml_benchmark.py`: -12.24% edge FAIL, `backtest.py`, `evaluate_real_holdout.py` NaN fix: 47.62% vs 60.71% baseline, -8.18 physical Sharpe)
- [x] Built `ml_pipeline/data_engineering/yearly_2026_cycles.py` -> `ml_pipeline/data/yearly_2026_cycles.json` (241 trading sessions `2026-01-02` to `2026-12-04`)
- [x] Built responsive `app/components/Market2026Observatory.tsx`, wired dynamic backend readers in `/api/market/history` & `/api/alerts/create`, bumped `package.json` to `3.1.0`, and updated Vintage Journal (`JournalManuscript.tsx`, `JOURNAL_ARTICLE.md`) & CI/tests/docs
- [x] Added full **18K Jewelry Gold (`gold_18k`, 75% purity)** across `database/schema.sql`, `database/migrations/20261204_add_gold_18k.sql`, `ml_pipeline/fetch.py` (with graceful per-row Postgres fallback), `yearly_2026_cycles.py`, Gemini tool schemas, `/api/market/live`, `/api/alerts/create`, `/api/cron/daily-digest`, 4-card top UI, affordability calculator, and 4-metal 2026 Supercycle Observatory
- [x] Upgraded `edge-tts>=7.4.2` in `requirements.txt` to resolve Microsoft DRM handshake `403`, added `test_yearly_2026_cycles_integrity` & 18K unit tests, and verified 50/50 tests passing (19 Python + 31 TypeScript) and clean `npm run build` (`3.1.0`)
- [x] Resolved visual QA typography & SVG findings (`JournalManuscript.tsx` raw math delimiters converted to semantic HTML, `globals.css` `nowrap` badge/MA rows, `Market2026Observatory.tsx` `"2026 Low"` marker offset below trough)
- [x] Captured 9 high-DPI Playwright screenshots (`2880×1800` desktop + `780×1688` mobile `390×844` with `0px` horizontal overflow), scrubbed 100% of PNG ancillary metadata via Pillow (`RULE-027`), and expanded `README.md` with new screenshots & engineering `"Why & How"` justifications across Phases 14–15 and Release Progression (`v1.0 → v3.1`)

## Phase 16 — Autonomous Daily Self-Refresh & Bidirectional Sudden Shock Monitor (Release v3.2, Dec 9, 2026)
- [x] Refreshed live & 3-year bullion datasets through `2026-12-09` (`244` 2026 trading sessions; 24K `₹1,33,589.53` live / `₹1,33,614.21` settled close; Silver `₹1,593.18/10g` live; `multi_asset_cleaned.csv` 780 rows; `features_matrix.csv` 580×38; `ml_benchmark_results.json` `-7.14%` best edge; `evaluate_real_holdout.py` `-9.37` physical Sharpe)
- [x] Upgraded `ml_pipeline/fetch.py` (`prev_close_inr` & `change_1d_pct` tracking + strict Postgres column whitelist) and `ml_pipeline/alert_engine.py` (`check_sudden_market_move` bidirectional 1D spike/crash & MA15 upside surge alerts mapped to `trend_anomaly` with 48h suppression & `RULE-003`/`RULE-012` compliance)
- [x] Refactored `ml_pipeline/data_engineering/yearly_2026_cycles.py` to be completely date-agnostic with live current-month labels, auto-detected `recent_catalysts`, `market_regime`, and `sudden_shocks_2026` (`64` surges & `60` drops tracked)
- [x] Built runtime serverless self-healing layer `agent/tools/live_market_sync.ts` (Yahoo v8 Chart JSON auto-sync with 5m TTL cache when DB/cache exceeds 2h), wired into `agent/tools/market_tools.ts`, `/api/market/live` (`market_pulse`, `change_1d_pct`, `shock_status`), `/api/market/history` (runtime merge of newer trading days), and `/api/cron/process-alerts` (monitors ALL registered users cleanly)
- [x] Created `.github/workflows/daily_autonomous_refresh.yml` (twice daily `01:30 UTC` & `13:30 UTC` full rebuild + `[skip ci]` repo auto-commit + alert trigger) and upgraded `.github/workflows/hourly_fetch.yml`
- [x] Upgraded UI (`app/page.tsx`, `app/components/Market2026Observatory.tsx`, `app/globals.css`) with 5-minute auto-polling + visibility-change revalidation + `⟳ Sync Live Rates` button, live `1D %` & `SUDDEN SURGE / DROP` badges across all 4 bullion cards, and Market Shock & Volatility Radar (`Recent 15 Days` / `Sudden Shocks (30)` filter)
- [x] Verified **54/54 automated tests passing** (`22/22` Python pytest + `32/32` TypeScript `tsx`), clean Next.js `3.2.0` build (`0` errors), recaptured & Pillow-scrubbed screenshots (`0px` overflow)

## Phase 17 — Voice STT, Telegram Extremes Tooling & Custom Shock Preferences (Release v3.3, Dec 10, 2026)
- [x] Diagnosed live Dec 10 GitHub Actions runs via API: fixed `.github/workflows/daily_autonomous_refresh.yml` script path (`ml_pipeline/trend_signal/advanced_ml_benchmark.py` + `git pull --rebase`) so twice-daily `[skip ci]` auto-commits execute cleanly
- [x] Created `database/migrations/20261210_alert_preferences.sql` and updated `database/schema.sql` (`shock_alerts_enabled`, `custom_shock_pct` `0.5–15.0%`) with graceful pre-migration query fallbacks across `agent/tools/market_tools.ts` & `agent/alerts/process_alerts_service.ts`
- [x] Extended `agent/gemini_agent.ts` & `agent/tools/market_tools.ts` with deterministic `get_market_volatility_and_extremes` & `update_shock_preferences` tools plus `transcribeTelegramVoiceAudio` (ephemeral in-memory Gemini STT per `RULE-021`, zero disk persistence)
- [x] Added Telegram slash commands (`/rates`, `/shocks`, `/2026`, `/alerts pause|resume`, `/shock_threshold <pct>`) and spoken voice-note handling in `app/api/telegram/webhook/handler.ts`
- [x] Extended `/api/alerts/create` and Web Alert Console/Sandbox (`app/page.tsx`) with custom shock sensitivity (`shock_alerts_enabled`, `custom_shock_pct`) + live voice rate speech synthesis; synchronized `Aurum_AI_Specification.md` & `architecture.md` to `v3.3`, added alert-bounds + Hinglish volatility tests (`63/63` tests green: `23` Python + `40` TypeScript)

## Phase 18 — Inline Bot UX, Jewelry Making Estimator, Telegram OTP Linking & System Health (Release v3.4, Dec 13, 2026)
- [x] Added Telegram inline tap keyboards (`AURUM_MAIN_INLINE_KEYBOARD`, `buildAlertControlsKeyboard`) and `callback_query` dispatch (`cmd:rates`, `cmd:shocks`, `cmd:voice`, `cmd:alerts`, `cmd:alerts_pause`, `cmd:alerts_resume`, `cmd:thresh_*`, `cmd:weblink`) with `answerCallbackQuery` across `agent/telegram/sender.ts` & `app/api/telegram/webhook/handler.ts`
- [x] Extended deterministic `calculate_affordability` (`agent/tools/market_tools.ts`), Gemini schema/canned fallback (`agent/gemini_agent.ts`), and `#calculator` (`app/page.tsx`) with optional `0–35%` jeweler making charges + composite 3% GST breakdown (`RULE-001`)
- [x] Implemented stateless + replay-guarded HMAC-SHA256 one-time Telegram `/web_link` OTP utility (`agent/utils/web_link_otp.ts`) wired into `/api/alerts/create` and Web Alert Console (`#alert-otp-input`) with timing-safe equality, brute-force lockouts, and single-use consumption
- [x] Created `GET /api/health` readiness endpoint (`app/api/health/route.ts`) reporting Supabase reachability, schema migration status (`gold_18k_rows_detected`, `alert_preferences_ready`), market feed age, and locked `trend_signal_validated: false` (`RULE-017`)

## Phase 19 — Installable Chrome PWA, Offline Rate Vault & Elder Voice Companion (Release v3.5, Dec 13, 2026)
- [x] Created native Next.js 15 PWA manifest (`app/manifest.ts`), scrubbed Obsidian-Gold PNG icons (`public/icons/*.png`), Apple/PWA meta tags (`app/layout.tsx`), and `/sw.js` headers (`next.config.mjs`)
- [x] Implemented `public/sw.js` offline app-shell & `/api/market/*` `Network-First` caching while strictly excluding `POST`, `/api/alerts/*`, `/api/telegram/*`, and `/api/cron/*` (`RULE-027`)
- [x] Extended `ml_pipeline/tts_convert.py` & `.github/workflows/daily_autonomous_refresh.yml` to synthesize and commit twice-daily studio `hi-IN-SwaraNeural` MP3 audio (`public/audio/daily_briefing.mp3` + `briefing_meta.json`)
- [x] Added browser `localStorage` last-online snapshot vault, auto-sync on reconnection, transparent Offline Honesty Banner (`#offline-status-banner`), prominent Hero + Mobile Sticky One-Press Hindi Voice Companion (`🔊 आज का भाव सुनें` with live Devanagari readout & OS `hi-IN` fallback), `👵 सरल व्यू (Elder Mode)`, and Chrome `beforeinstallprompt` / iOS Home Screen installer (`74/74` tests: `24 Py + 50 TS`)

## Phase 20 — Ex-GST Wholesale/City Parity & 15m Self-Heal Live Sync (Release v3.6, Dec 16, 2026)
- [x] Tightened `STALE_AFTER_MS` in `agent/tools/market_tools.ts` from 2 hours to 15 minutes (`15 * 60 * 1000`) and added `forceLive` / `getLiveMarketSync(forceRefresh)` with 60s Yahoo `HTTP 429` burst guard and concurrent `inflightSyncPromise` deduplication (`agent/tools/live_market_sync.ts`)
- [x] Added `?force=1` / `X-Aurum-Force-Sync: 1` bypass in `app/api/market/live/route.ts` and wired `⟳ Sync Live Rates` in `app/page.tsx` to send `X-Aurum-Force-Sync: 1` (keeping `/api/market/live` URL normalized for `public/sw.js` `aurum-market-data-v36` caching)
- [x] Implemented deterministic `computeExGstBreakdown` (`RULE-001`) returning `ex_gst_price_inr` (`1.15×` Duty Only) and `est_city_ex_gst_inr` (`+1.5%` domestic bullion spread reference) plus `spot_reference` (`gold_usd_oz`, `fx_rate_inr`) across `/api/market/live`, all 4 ticker cards (`.ticker-parity-pill`), and dynamic Arbitrage Explorer waterfall (`app/page.tsx`)
- [x] Added `tests/test_v36_parity_and_sync.mjs` (4 tests) and registered it in `.github/workflows/ml_pipeline_eval.yml`; verified **78/78 tests passing** (`24 Py + 54 TS`), clean `npx tsc --noEmit`, `npm run build`, and Playwright `0px` desktop/mobile overflow

## Phase 21 — Devanagari EN/हिंदी Toggle, VAPID Web Push Alerts & Lighthouse CI Gate (Release v3.7, Dec 16, 2026)
- [x] Extended Ex-GST (`1.15×`) + Est. City (`+1.5%`) parity into Telegram `/rates` ([`handler.ts`](./app/api/telegram/webhook/handler.ts)), 09:00 IST Daily Digest ([`daily-digest`](./app/api/cron/daily-digest/route.ts)), and `#calculator` toggle mode (`Tax-Inclusive 1.18x` vs `Ex-GST 1.15x`) plus studio MP3 sync freshness badge ([`page.tsx`](./app/page.tsx), [`tts_convert.py`](./ml_pipeline/tts_convert.py))
- [x] Implemented full bilingual **Devanagari Hindi / English (`EN / हिंदी`) interface toggle** ([`app/lib/i18n.ts`](./app/lib/i18n.ts)) across navbar, telemetry, hero, voice dock, 4 metal ticker cards (`24K शुद्ध सोना`, `22K गहना सोना`, `18K हीरा-गहना सोना`, `999 शुद्ध चांदी`), calculator, Observatory (`Market2026Observatory.tsx`), alerts console, and mobile dock
- [x] Built zero-cost **VAPID Phone Lock-Screen Web Push Alerts (No Telegram Required)**: generated keys cleanly into `.env`, created RLS-locked SQL schema ([`20261216_push_subscriptions.sql`](./database/migrations/20261216_push_subscriptions.sql) + `schema.sql`), CWE-918 push gateway allowlisting + SHA-256 endpoint hashing + 48h cooldown + `410` endpoint pruning ([`agent/alerts/push_service.ts`](./agent/alerts/push_service.ts)), `/api/push/vapid-key` & `/api/push/subscribe`, `public/sw.js` `push`/`notificationclick` handlers (`v37` cache), and `/api/health` readiness flag (`push_alerts_ready`)
- [x] Hardened contrast badges (`.ma-dev-tag.above`, `.gating-badge`, `.status-badge.fail`) & SSR timestamp hydration (`Error #418` eliminated), wired automated **Lighthouse & PWA Gate** ([`scripts/ci_pwa_lighthouse_gate.mjs`](./scripts/ci_pwa_lighthouse_gate.mjs)) into `.github/workflows/ml_pipeline_eval.yml`, and achieved **Accessibility 100 / Performance 97+ / Best Practices 100 / SEO 100** with **84/84 tests green** (`24 Py + 60 TS`) & metadata-scrubbed screenshots




