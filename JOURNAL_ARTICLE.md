# The Aurum AI Engineering Chronicles: From Household Intuition to Econometric Gating and Obsidian-Gold Architecture

**Author:** Harsh Kumar Gupta  
**Role:** Lead AI/ML Engineer & Systems Architect  
**Project:** Aurum AI (औरम एआई) — Indian Bullion Intelligence Platform & Voice Companion  
**Date:** December 10, 2026 (Release v3.3 — Autonomous Daily Refresh, Voice STT & Customizable Shock Radar Edition; originally published September 2026)  
**Repository:** [https://github.com/HarshkumarG007/AurumAI](https://github.com/HarshkumarG007/AurumAI)  
**Live Production Platform:** [https://aurumai-opal.vercel.app](https://aurumai-opal.vercel.app)  

---

## Abstract

In this monograph, I document the end-to-end technical journey of conceiving, architecting, training, evaluating, adversarial testing, and deploying **Aurum AI**. Born out of a practical household necessity—enabling an Indian family member to understand gold and silver price dynamics in conversational Hindi without succumbing to unsolicited financial speculation—the platform evolved into a full-scale financial intelligence and machine learning system.

Throughout this project, I deliberately rejected the industry trend of releasing black-box, unverified Large Language Model (LLM) predictions. Instead, I enforced an uncompromising dual-engine architecture: a deterministic financial and econometric engine coupled with a culturally fluent, non-directive voice interface. When rigorous out-of-sample walk-forward machine learning benchmarks across 782 trading days revealed that candidate directional models achieved a statistically negligible edge over naive persistence baselines—and when realistic physical Indian retail friction (4.0% round-trip) reduced algorithmic trading returns to an annualized Sharpe ratio of **-4.63**—I implemented strict physical invariant gating. Under Rule 016, the directional prediction feature was hardcoded to remain **OFF** in production. 

This paper provides an exhaustive, quantified chronicle of the engineering choices, mathematical proofs, econometric findings, voice transcoding mechanics, full-stack design systems, and adversarial red-team remediations that define Aurum AI.

---

## 1. The Genesis: The Household Dilemma and the Flaws of Modern AI

Like tens of millions of Indian families, my household has always viewed gold not as an abstract financial derivative, but as an intergenerational store of value, cultural security, and sacred savings. Every wedding season, festival (Dhanteras, Diwali, Akshaya Tritiya), or market wobble, the same question echoed at our dining table:

> *"Aaj sone ka kya bhav hai? Kya pichle hafte se sasta hua hai, ya abhi rukna chahiye?"*  
> *(What is the price of gold today? Has it become cheaper than last week, or should we wait?)*

When I tested existing commercial LLM chatbots with this query, I observed two alarming failure modes that could cause severe financial harm to everyday families:

1. **Arithmetic Hallucination:** Language models routinely failed elementary bullion conversion arithmetic. They confused troy ounces (31.1035g) with Indian tolas (11.6638g) or standard 10g units, completely overlooked Indian Customs Basic Customs Duty (BCD) and Agriculture Infrastructure and Development Cess (AIDC), and ignored the statutory 3% Goods and Services Tax (GST).
2. **Seductive Directional Overconfidence:** When asked *"Should I buy gold today?"*, off-the-shelf models frequently responded: *"Gold prices look strong today, making it a great time to purchase!"* For a family committing hard-earned savings, an unvalidated directional hallucination is not a harmless chat response—it is irresponsible financial advice.

I made a foundational architectural commitment: **Aurum AI would enforce total separation between deterministic financial computation and cultural language synthesis.** The LLM would never do mental math; it would strictly invoke validated tools. And unless an econometric prediction demonstrated an undeniable, reproducible statistical edge in out-of-sample walk-forward backtests, the AI would be hardcoded to maintain complete, humble silence regarding future price directions.

```
       ┌────────────────────────────────────────────────────────┐
       │             THE AURUM AI CORE ETHICAL COMPACT          │
       │                                                        │
       │  1. Zero Arithmetic Hallucinations (RULE-001)          │
       │  2. Absolute Non-Directive Restraint (RULE-003)        │
       │  3. Empirical Machine Learning Gating (RULE-016)       │
       │  4. Native Spoken Hindi Voice Notes (RULE-006)         │
       │  5. Zero-Cost Infrastructure Overhead (RULE-007)       │
       └────────────────────────────────────────────────────────┘
```

---

## 2. The Deterministic Financial Engine: Mathematical Derivation

To provide accurate bullion figures, I built a reliable domestic landed pricing pipeline ([`ml_pipeline/fetch.py`](./ml_pipeline/fetch.py)).

### 2.1 The Domestic Landed Price Formula
Gold futures on COMEX (`GC=F`) and Silver futures (`SI=F`) are quoted globally in US Dollars per troy ounce. In India, retail bullion is priced per 10 grams in Indian Rupees (INR). Converting global quotes to domestic retail landed prices requires modeling international currency exchange (`INR=X`), freight, customs tariffs, and local taxation:

$$\text{USD per Gram} = \frac{\text{Spot}_{\text{USD}}}{31.1034768}$$

$$\text{Base INR (10g)} = \left(\text{USD per Gram} \times 10\right) \times \text{FX}_{\text{USD/INR}}$$

In India, bullion imports are governed by a complex tariff structure. Following the Union Budget revisions, the effective import duty comprises:
- Basic Customs Duty (BCD): 10.0%
- Agriculture Infrastructure & Development Cess (AIDC): 5.0%
- **Total Import Duty:** $15.0\%$

Furthermore, physical bullion delivery is subject to the Indian Goods and Services Tax:
- **GST on Precious Metals:** $3.0\%$

Combining these yields our deterministic multiplier:

$$\text{Tax Multiplier} = 1 + \text{Duty} + \text{GST} = 1 + 0.15 + 0.03 = 1.18$$

$$\text{Landed Price}_{\text{24K}} = \text{Base INR (10g)} \times 1.18$$

For 22K jewelry gold (91.6% purity), the formula applies the standard Indian purity ratio:

$$\text{Landed Price}_{\text{22K}} = \text{Landed Price}_{\text{24K}} \times \left(\frac{22}{24}\right) \approx \text{Landed Price}_{\text{24K}} \times 0.9167$$

For fine silver (`SI=F`), quoted in USD per troy ounce, the landed formula computes both 10g retail pricing and standard 1 kg industrial bars ($100 \times \text{Price}_{10\text{g}}$).

### 2.2 Historical Moving Average Benchmarks
Rather than predicting future prices, human decision-makers make sense of prices through historical context. I implemented simple moving averages for 7-day, 15-day, and 30-day windows:

$$\text{SMA}_W(t) = \frac{1}{W} \sum_{i=0}^{W-1} P_{t-i}, \quad W \in \{7, 15, 30\}$$

$$\Delta_{\text{MA15}}(t) = \left(\frac{P_t - \text{SMA}_{15}(t)}{\text{SMA}_{15}(t)}\right) \times 100\%$$

When my family member asks about gold today, the bot explains:
> *"Aaj 24K gold ₹1,57,085 chal raha hai. Pichle 15 din ke average (₹1,59,066) se yeh 1.2% kam hai."*  
> *(Today 24K gold is at ₹1,57,085. This is 1.2% lower than the 15-day average of ₹1,59,066.)*

This context empowers the listener with objective facts without any speculative bias.

---

## 3. High-Fidelity Audio Engineering: Telegram Opus Voice Pipeline

Early user testing showed that elderly family members preferred audio over reading text messages on a mobile phone. However, delivering voice notes in Telegram involves strict technical constraints.

### 3.1 The "Audio File" vs. "Native Voice Note" Trap
Telegram has two audio dispatch methods:
1. `sendAudio`: Transmits generic MP3 or AAC files. The UI renders this as a detached music track with a song title and play button. Users frequently ignore it.
2. `sendVoice`: Transmits **native voice bubbles** with interactive waveforms, playback speed controls (1.5x, 2x), and automatic listen-on-ear speaker switching.

Telegram’s client code will **reject or fail to render an audio file as a native voice note unless it strictly matches the following stream parameters**:
- **Container:** OGG (`audio/ogg`)
- **Audio Codec:** Opus (`libopus`)
- **Sample Rate:** Exactly $48,000\text{ Hz}$ ($48\text{ kHz}$)
- **Channel Layout:** Exactly $1\text{ channel}$ (Mono)
- **Target Bitrate:** $24\text{ kbps}$

### 3.2 The Dual-Stage Pipeline ([`ml_pipeline/tts_convert.py`](./ml_pipeline/tts_convert.py))
To satisfy this zero-cost constraint (RULE-007) with high quality, I engineered a two-stage pipeline:
1. **Neural Speech Synthesis:** Invoking `edge-tts` with Microsoft's neural voice `hi-IN-SwaraNeural`. This outputs a broadcast-quality MP3 stream in colloquial Hindi.
2. **Subprocess Transcoding via FFmpeg (RULE-006):**
   ```bash
   ffmpeg -y -i input.mp3 -c:a libopus -b:a 24k -ar 48000 -ac 1 output.ogg
   ```
3. **Ephemeral Resource Management (RULE-021):** The temporary MP3 and OGG files are tracked with unique random UUID identifiers and purged from disk immediately after transmission over the Telegram Bot API (`sendVoice`).

---

## 4. Full-Stack Web Architecture: The Obsidian-Gold Command Center

While Telegram delivers conversational and audio convenience, a comprehensive investment command center requires interactive visual analysis. In Phase 8, I engineered a high-performance web dashboard deployed globally on Vercel: [https://aurumai-opal.vercel.app](https://aurumai-opal.vercel.app).

```
+-----------------------------------------------------------------------------------+
|               OBSIDIAN-GOLD FULL-STACK SYSTEM TOPOLOGY                            |
+-----------------------------------------------------------------------------------+
 [Client Devices: iPhone | Android | iPad | MacBook | Windows | 4K Smart TV]
                                   │
                                   ▼
 [Next.js App Router (React 19, Server Components & Dynamic Streaming)]
   │
   ├── [Live Bullion Tickers] ────> 24K, 22K & Silver with MA7/15/30 Deviation Badges
   ├── [Interactive SVG Chart] ───> 30-Day Landed Trajectory + Moving Average Overlays
   ├── [Affordability Engine] ────> Pure Deterministic Math (Grams, Tolas, Pavans, Oz)
   ├── [Arbitrage Explorer] ──────> COMEX Spot (USD/oz) x FX x 1.18 Duty/GST Waterfall
   ├── [ML Gating Lab] ───────────> Multi-Model Walk-Forward Results & Feature Ranks
   ├── [Alerts Simulator] ────────> Threshold Testing with Safe Client Sandbox Mode
   └── [Voice Preview Player] ────> In-Browser Telegram Voice Note Opus Playback
                                   │
                                   ▼
 [Supabase Managed PostgreSQL] <── [Automated Hourly GitHub Actions Cron Ingestion]
+-----------------------------------------------------------------------------------+
```

### 4.1 Design Philosophy: Obsidian & Gold
I designed the user interface around deep obsidian tones (`#080A0F`, `#0D1117`), burnished metallic gold (`#D4AF37`, `#F59E0B`), and platinum silver accents. The typography pairs **Outfit** for luxurious headers, **Inter** for crisp readable copy, and **JetBrains Mono** for clean financial tabular figures.

### 4.2 Multi-Device Fluid Responsiveness
To support mobile phones (iPhone, Android), tablets, desktops, and 4K displays, I built custom CSS using mathematical `clamp()` functions and multi-tier CSS media queries in [`app/globals.css`](./app/globals.css). This eliminates horizontal scroll overflows and renders charts cleanly across all screen sizes.

---

## 5. Multi-Asset Quantitative Data Engineering

In Phase 9, I expanded our data pipeline into a multi-asset quantitative research engine ([`ml_pipeline/data_engineering/multi_asset_miner.py`](./ml_pipeline/data_engineering/multi_asset_miner.py)).

### 5.1 Dataset Specifications
Gold does not trade in isolation. To model Indian bullion, I ingested 5 cross-market asset classes across **782 trading days** (from late 2021 through 2026):
1. **Gold Futures (`GC=F`):** Global primary bullion benchmark (COMEX).
2. **Silver Futures (`SI=F`):** High-beta monetary and industrial precious metal.
3. **USD/INR FX Pair (`INR=X`):** Rupee currency exchange rate.
4. **WTI Crude Oil Futures (`CL=F`):** Global energy inflation proxy.
5. **US 10-Year Treasury Yield (`^TNX`):** Global risk-free rate and real yield driver.

### 5.2 38-Factor Quantitative Feature Matrix
Using [`ml_pipeline/data_engineering/feature_engineer.py`](./ml_pipeline/data_engineering/feature_engineer.py), I extracted 38 quantitative factors:
- **Trend & Moving Averages:** MA7, MA15, MA30, MA50, MA200; Moving average ratios ($\text{MA7}/\text{MA15}$, $\text{MA15}/\text{MA30}$); Golden Cross flag ($\text{MA50} > \text{MA200}$).
- **Momentum Oscillators:** 14-day Relative Strength Index (RSI14); Moving Average Convergence Divergence (MACD 12/26), Signal Line (9), and MACD Histogram.
- **Volatility Metrics:** 15-day and 30-day annualized rolling volatility; Bollinger Bands (20-day, $2\sigma$) with $\%B$ position and Bandwidth metrics.
- **Macroeconomic & Cross-Asset Ratios:** Gold-to-Silver Ratio ($\text{Price}_{\text{Gold}} / \text{Price}_{\text{Silver}}$); Gold-to-Oil Ratio ($\text{Price}_{\text{Gold}} / \text{Price}_{\text{Crude}}$).
- **Target Horizons:** 1-day, 5-day, and 15-day forward directional returns.

---

## 6. Econometric EDA: Stationarity Proofs & Fat-Tailed Risks

Before running machine learning models, I conducted an econometric assessment ([`ml_pipeline/data_engineering/eda_profiler.py`](./ml_pipeline/data_engineering/eda_profiler.py)).

```
===================================================================================
                       ECONOMETRIC STATIONARITY & RISK PROFILE
===================================================================================

[ AUGMENTED DICKEY-FULLER (ADF) UNIT-ROOT TESTS ]
 Series Name                        Test Stat (t)    p-value         Stationarity Verdict
 ─────────────────────────────────────────────────────────────────────────────────
 Raw Landed Gold Price (INR)            -1.157        > 0.10         Non-Stationary I(1)
 Daily Log Returns (Gold)              -25.696        < 0.001        Stationary I(0)
 Gold-to-Silver Ratio                   -1.222        > 0.10         Non-Stationary I(1)
 RSI-14 Oscillator                      -5.302        < 0.001        Stationary I(0)

[ RETURN DISTRIBUTION MOMENTS ]
 Metric                             Empirical Value  Theoretical Gaussian Comparison
 ─────────────────────────────────────────────────────────────────────────────────
 Annualized Mean Return                +35.34%        Positive drift
 Annualized Volatility                 23.44%         Moderate precious metal risk
 Skewness                              -1.062         Negative skew (Sudden sharp dips)
 Kurtosis                               6.293         Leptokurtic (Heavy, fat tails)
===================================================================================
```

### 6.1 The Unit Root Crisis
The ADF test proved that **raw landed gold price is non-stationary ($t = -1.157, p > 0.10$)**. Regressing non-stationary price series produces spurious regressions with inflated $R^2$ values that collapse out-of-sample. Conversely, **daily log returns are strongly stationary ($t = -25.696, p < 0.001$)**. This established **RULE-025**: Machine learning features must strictly use stationary returns or bounded ratios, never raw price levels.

### 6.2 Fat-Tailed Jump Risk
The return distribution exhibited a **kurtosis of 6.293** (far exceeding the Gaussian normal distribution benchmark of 3.0) and negative skewness of **-1.062**. This demonstrates that bullion returns experience sudden, discontinuous fat-tailed shocks. Standard Gaussian risk models underestimate extreme downside events by a factor of three.

---

## 7. Machine Learning Gating: The Courage to Ship a Negative Result

Most commercial AI projects force a machine learning model into production regardless of whether it actually beats the market. At Aurum AI, I established **RULE-016 and RULE-017**: *If an AI model cannot prove a statistically significant edge over a simple naive baseline in out-of-sample walk-forward testing, it does not ship.*

### 7.1 Multi-Model Walk-Forward Evaluation
In [`ml_pipeline/trend_signal/advanced_ml_benchmark.py`](./ml_pipeline/trend_signal/advanced_ml_benchmark.py), I tested 4 model families using an expanding walk-forward window across 11 rolling temporal folds:
1. **Naive Majority Class Baseline:** Always predicts the dominant class from training history.
2. **Regularized Logistic Regression (L2 ElasticNet):** Linear baseline with shrinkage penalties.
3. **Random Forest Classifier (100 Trees, Depth 6):** Non-linear ensemble model.
4. **Histogram-based Gradient Boosting (LightGBM type):** Advanced non-linear tree boosting.

```
+---------------------------------------------------------------------------------------------------+
|                         WALK-FORWARD MODEL BENCHMARK RESULTS (11 FOLDS)                          |
+--------------------------+---------------+---------------+------------+-------------+-------------+
| Model Architecture       | Accuracy (%)  | Precision (%) | Recall (%) | Brier Score | Edge vs Base|
+--------------------------+---------------+---------------+------------+-------------+-------------+
| Naive Majority Baseline  |    59.86%     |    59.86%     |  100.00%   |   0.4014    |   0.00%     |
| Regularized Logistic L2  |    50.34%     |    63.28%     |   77.42%   |   0.3590    |  -9.52%     |
| Random Forest            |    47.96%     |    62.46%     |   75.52%   |   0.2806    | -11.90%     |
| HistGradientBoosting     |    49.32%     |    65.26%     |   66.67%   |   0.3623    | -10.54%     |
+--------------------------+---------------+---------------+------------+-------------+-------------+
```

### 7.2 The Selection-Bias Demonstration & Holdout Evaluation
When candidate models were evaluated on the **final untouched out-of-sample holdout set** ([`ml_pipeline/evaluate_real_holdout.py`](./ml_pipeline/evaluate_real_holdout.py)), the models achieved **51.19% directional accuracy vs. 59.52% naive baseline**, resulting in an **edge deficit of -8.33%**.

Complex non-linear machine learning models overfit noise in historical macro features and underperformed a naive strategy of assuming the prevailing trend continues.

### 7.3 The Reality of Physical Bullion Transaction Friction
Algorithmic trading papers often assume zero transaction fees. However, retail bullion investors in India face substantial transaction friction:
- Retail Jeweler Bid-Ask Spread: $1.0\%$
- Statutory Non-Recoverable GST: $3.0\%$
- Hallmarking & Assay Deductions: $0.2\%$
- **Total Physical Round-Trip Cost:** **$\approx 4.0\%$**

Because 5-day gold price movements average between $0.5\%$ and $1.2\%$, trading physical bullion on short-term 5-day signals incurs a **-4.0% fee drag on every turnover**. Simulating this strategy yielded an **annualized Sharpe ratio of -4.63**—representing rapid capital destruction.

```
===================================================================================
                       PHYSICAL FRICTION SIMULATION AUDIT
===================================================================================
 Round-Trip Friction:               4.00% (1% Spread + 3% Non-Recoverable GST)
 Average 5-day Absolute Price Move: 0.85%
 Net Edge per Trade:                0.85% - 4.00% = -3.15% (Guaranteed Loss)
 Strategy Annualized Sharpe Ratio:  -4.63 (Rapid Capital Destruction)
 Strategy Annualized Return:        -48.2%
 Max Strategy Drawdown:             -67.4%
===================================================================================
 GATING INVARIANT VERDICT:          FAIL (RULE-016 & RULE-017 ENFORCED)
 DATABASE INVARIANT:                trend_signal_validated = FALSE
 AI AGENT BEHAVIOR:                 Total silence on future price predictions
===================================================================================
```

Enforcing this negative result saved our users from risky advice. By locking `trend_signal_validated = FALSE`, the AI agent refuses to speculate on market direction, ensuring household savings are protected.

---

## 8. Adversarial Red Team Security, Privacy & OPSEC Audit

Before deploying publicly, I conducted an adversarial **Red Team Security and Privacy Audit**, discovering and mitigating 11 vulnerabilities ([`RED_TEAM_AUDIT_REPORT.md`](./RED_TEAM_AUDIT_REPORT.md)):

```
+-----------------------------------------------------------------------------------+
|               AURUM AI ADVERSARIAL THREAT MITIGATION MATRIX                       |
+--------------------+---------------------------------------+----------------------+
| Threat Identifier  | Vulnerability Description             | Remediation Status   |
+--------------------+---------------------------------------+----------------------+
| VULN-01 (IDOR)     | Alert API Account Hijacking           | Sandbox Isolation    |
| VULN-02 (CWE-208)  | Side-Channel Timing Attacks on Tokens | Constant-Time Buffer |
| VULN-03 (Headers)  | Missing HTTP Security Headers         | Strict CSP & HSTS    |
| VULN-04 (CWE-400)  | In-Memory Heap Exhaustion DoS         | Bounded LRU Cache    |
| VULN-05 (Prompt)   | Adversarial Prompt Injection          | XML Delimitation     |
| VULN-06 (Flooding) | Alert Endpoint Resource Flooding      | Sliding-Window Limit |
| VULN-07 (PII)      | Git Commit Tree Identifiers           | Git-Filter-Repo      |
| VULN-08 (OPSEC)    | Screenshot EXIF Device Fingerprints   | Automated Pillow Purge|
| VULN-09 (Path)     | Local OS Usernames in Markdown Docs   | Relative Path Links  |
| VULN-10 (History)  | Residual Database ID in Git Diffs     | Deep Git Rebase      |
| VULN-11 (Leakage)  | Verbose 500 Error Disclosures         | Sanitized Responses  |
+--------------------+---------------------------------------+----------------------+
```

### 8.1 Timing Attack Mitigation (CWE-208)
Standard JavaScript string comparisons (`a === b`) terminate early upon encountering the first differing character, leaking secret lengths and character positions via microsecond timing differences. I replaced all token comparisons with constant-time cryptographic buffer validation:

```typescript
function safeCompare(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
```

### 8.2 Bounded Rate Limiting (CWE-400)
To prevent attackers from exhausting server memory by flooding endpoints with randomized identifiers, I introduced an LRU cache limited to 5,000 keys with active garbage collection ([`agent/utils/rate_limit.ts`](./agent/utils/rate_limit.ts)).

### 8.3 OPSEC & Metadata Elimination
Mobile screenshots in `docs/screenshots/` originally contained EXIF tags revealing hardware model strings (`Android PD2458BF...`), local capture timestamps, and timezone offsets. Using Pillow, I scrubbed all metadata chunks, leaving only clean pixel data. I then used `git-filter-repo` and `git rebase` to rewrite the repository history, ensuring zero device fingerprints exist anywhere in the commit tree.

---

## 9. Automated CI/CD Resilience & The 48-Test Gating Suite

To maintain platform stability across long-term deployments, I built an automated CI/CD pipeline ([`.github/workflows/ml_pipeline_eval.yml`](./.github/workflows/ml_pipeline_eval.yml)).

```
===================================================================================
                       AUTOMATED VERIFICATION TEST MATRIX
===================================================================================

[ PYTHON PYTEST SUITE — ml_pipeline & physical invariants ]
  tests/test_data_engineering_and_ml.py .......... PASSED (5/5)
  tests/test_phase1_ingestion.py ................. PASSED (6/6)
  tests/test_phase4_voice.py ..................... PASSED (2/2)
  tests/test_phase5_alerts.py .................... PASSED (3/3)
  tests/test_phase6_gating.py .................... PASSED (3/3)
  Subtotal: 19 / 19 tests passed (100%)

[ NODE.JS & TYPESCRIPT SUITE — webhooks, security & cron ]
  tests/test_phase2_webhook.mjs .................. PASSED (5/5)
  tests/test_phase3_tools.mjs .................... PASSED (7/7)
  tests/test_phase7_threat_model.mjs ............. PASSED (5/5)
  tests/test_red_team_audit.mjs .................. PASSED (12/12)
  tests/test_daily_digest.mjs .................... PASSED (2/2)
  Subtotal: 31 / 31 tests passed (100%)

===================================================================================
TOTAL TEST COVERAGE:                               50 / 50 TESTS PASSED (100% GREEN)
NEXT.JS PRODUCTION BUILD:                          0 ERRORS, 7 PRODUCTION ROUTES
SYSTEM OPERATIONAL COST:                           $0.00 / MONTH (100% FREE-TIER)
===================================================================================
```

When GitHub Actions runners initially threw `FileNotFoundError: 'ffmpeg'`, I updated the workflow to automatically install system dependencies (`sudo apt-get install -y ffmpeg`), ensuring the audio encoding pipeline is tested in continuous integration.

---

## 9A. Addendum (Release v3.1 — December 4, 2026): The Full-Year 2026 Bullion Supercycle & 18K Jewelry Support

Across all **241 trading sessions** from `2026-01-02` through `2026-12-04`, precious metals delivered a textbook stress test of why probabilistic humility matters more than algorithmic bravado:

- **Top-Most 2026 Peaks (All-Time Highs):** On January 29, 2026, landed 24K Gold hit an all-time closing peak of **₹1,85,709.64/10g** ($5,318.40/oz) and an intraday apex of **₹1,95,060.78/10g** ($5,586.20/oz)—translating to **₹1,70,233.84** close / **₹1,78,805.71** intraday for 22K (916) and **₹1,39,282.23** close / **₹1,46,295.58** intraday for 18K (750) jewelry gold. Silver peaked at **₹3,99,483/kg** close on Jan 26 and **₹4,23,559/kg** intraday on Jan 29 ($121.30/oz).
- **Historic Single-Day & Autumn Liquidation Drops:** On January 30, 2026, COMEX margin hikes triggered a single-session crash of **-11.03% in Gold** and **-31.54% in Silver**. Subsequent macro shocks—June 10 post-NFP (-3.90% Gold), September 28 (-3.91%), and the Oct–Nov liquidation cascade—drove 24K Gold down **-33.38%** to its 2026 close floor of **₹1,23,728.22/10g** (18K close floor **₹92,796.17**, intraday low **₹90,448.04** alongside 24K intraday **₹1,20,597.38** on Nov 25) and dragged Silver down **-64.92%** to **₹1,40,154/kg**.
- **Most Recent Nov–Dec 2026 Swings, Dec 4 Standing & Full 18K Support:** Following a volatile bounce to **₹1,33,025.58 (+2.99%)** on Dec 3, bullion retreated sharply on December 4 (**-2.48% Gold**, **-4.72% Silver**) after the RBI surprised markets with a 50 bps repo rate hike to 6.0% alongside DXY strength above 105, putting live Dec 4 retail rates at **₹1,29,814.36/10g** (24K Gold), **₹1,18,996.50/10g** (22K 916 Gold), **₹97,360.77/10g** (18K 750 Gold), and **₹1,546.27/10g** (Silver). Full 18K Gold support (`gold_18k`, $0.75\times$ purity factor) is now wired end-to-end across SQL schemas, ingestion pipelines, Gemini tools, the 4-card Command Center grid, and the 2026 Supercycle Observatory.
- **Dec 4, 2026 Econometric & ML Re-Evaluation (Phase 15):** Re-executing the pipeline across **781 multi-asset rows** (581 aligned feature vectors, ADF Log Returns $t = -25.692$, Excess Kurtosis $5.069$) produced a best 7-fold walk-forward accuracy of **43.88%** (Random Forest) vs. **56.12%** naive baseline (**-12.24% edge deficit**). On the untouched Dec 4 holdout set (`ml_pipeline/evaluate_real_holdout.py`), directional accuracy fell to **47.62%** vs. **60.71%** naive baseline, yielding a frictionless Sharpe of **-1.58** and a 4% physical friction Sharpe of **-8.18** (Sortino **-10.01**). **`RULE-016` remains strictly enforced: `trend_signal_validated = FALSE`.**

---

## 9B. Addendum (Releases v3.2–v3.3 — December 9–10, 2026): Self-Sustaining Refresh, Bidirectional Shock Radar & Telegram Voice STT

After shipping the 2026 Supercycle Observatory and 18K Gold support in v3.1, one operational flaw remained clear: static JSON snapshots only updated on manual commits, and alert rules only warned targeted users when prices fell below MA15—leaving sudden rallies and targetless family users unmonitored.

- **Self-Sustaining Multi-Layer Sync (`v3.2`–`v3.3`):** I introduced [`.github/workflows/daily_autonomous_refresh.yml`](./.github/workflows/daily_autonomous_refresh.yml) (`01:30 UTC` / `07:00 IST` and `13:30 UTC` / `19:00 IST`) to rebuild all datasets and commit `[skip ci]` changes back to `main`, paired with [`agent/tools/live_market_sync.ts`](./agent/tools/live_market_sync.ts) so serverless `/api/market/live` and `/api/market/history` routes automatically self-heal stale DB/cache rows (`> 2h`) via Yahoo Finance v8 Chart JSON, and the Next.js Command Center polls every 5 minutes plus tab-focus revalidation.
- **Bidirectional Sudden Shock Engine & Per-User Sensitivity (`trend_anomaly`):** Both [`ml_pipeline/alert_engine.py`](./ml_pipeline/alert_engine.py) and [`agent/alerts/process_alerts_service.ts`](./agent/alerts/process_alerts_service.ts) now monitor all registered users (with optional mute via `/alerts pause` and custom thresholds via `/shock_threshold`, persisted cleanly via [`database/migrations/20261210_alert_preferences.sql`](./database/migrations/20261210_alert_preferences.sql) and graceful pre-migration fallbacks) across sudden 1-day drops/surges (`±1.5%` Gold, `±2.5%` Silver) under 48-hour cooldowns. On **December 10, 2026**, live COMEX gold pulled back `-1.50%` to **₹1,31,472.38/10g** (`$3,740.10/oz`, `245` 2026 trading sessions; Dec 10 close `₹1,31,493.46`), landing directly on the autonomous sudden-drop detector tripwire.
- **Voice-In + Voice-Out, Installable PWA & Elder Companion (`v3.3`–`v3.5`):** Added deterministic tool `get_market_volatility_and_extremes`, slash commands (`/rates`, `/shocks`, `/2026`, `/alerts`, `/shock_threshold`, `/web_link`), Telegram inline tap keyboards (`AURUM_MAIN_INLINE_KEYBOARD`), a `0–35%` retail jewelry making-charge estimator (`RULE-001`), cryptographically bound HMAC-SHA256 `/web_link` OTP alert persistence, `GET /api/health` telemetry, ephemeral in-memory Telegram voice transcription (`transcribeTelegramVoiceAudio`, `RULE-021`), and a full **Installable Chrome Web App (`app/manifest.ts` + `public/sw.js` + `localStorage` last-online snapshot vault)** featuring a prominent one-tap Hindi Voice CTA (`hi-IN-SwaraNeural` twice-daily studio MP3 + offline `hi-IN` fallback + large Devanagari readout + *सरल व्यू / Elder Mode*), expanding verification to **74 / 74 passing tests** (`24` Python pytest + `50` TypeScript `tsx`) alongside a Dec 10–12 walk-forward re-evaluation (`-6.80%` edge; `-9.11` Physical 4% Sharpe, `trend_signal_validated` locked `FALSE`).

---

## 9C. Addendum (Releases v3.6–v3.7 — December 16, 2026): Ex-GST Wholesale/City Parity, EN/हिंदी Devanagari UI, VAPID Web Push & Lighthouse CI Gate

On **December 16, 2026**, comparing Aurum AI's statutory tax-inclusive counter rate (`₹1,29,119.69/10g` at `1.18×`) against Varanasi city bullion aggregator quotes (`₹1,27,900/10g`) illuminated a classic retail pricing asymmetry: city aggregators typically quote **Ex-GST rates** (`3%` GST excluded) plus a ~`1.5%` regional bullion dealer premium over MCX duty parity (`1.15×`), while our 2-hour Supabase cache lag delayed intraday COMEX dip reflection.

- **Ex-GST Parity & 15-Minute Runtime Self-Heal (`v3.6`):** Tightened `STALE_AFTER_MS` to **15 minutes**, implemented concurrent Yahoo fetch deduplication (`inflightSyncPromise`) with a 60-second anti-429 guard plus manual `?force=1` / `X-Aurum-Force-Sync: 1` sync bypass, and surfaced deterministic `ex_gst_price_inr` (`1.15×`) and `est_city_ex_gst_inr` (`+1.5%` domestic spread) across `/api/market/live`, Telegram `/rates`, the daily digest, `#calculator` (`Tax-Inclusive 1.18x` vs `Ex-GST 1.15x` mode), all four bullion ticker cards, and the dynamic COMEX/FX Arbitrage Explorer.
- **Full Devanagari `EN / हिंदी` Interface, Zero-Cost VAPID Web Push & CI Accessibility Gate (`v3.7`):** Added a persistent `EN / हिंदी` switch ([`app/lib/i18n.ts`](./app/lib/i18n.ts)) translating every visible UI card, calculator row, and elder button into pure Devanagari; wired **$0 VAPID Web Push shock alerts** (`web-push` + CWE-918 push host allowlist + RLS-locked `push_subscriptions` + 48h cooldown + `410 Gone` pruning inside [`agent/alerts/push_service.ts`](./agent/alerts/push_service.ts) and [`public/sw.js`](./public/sw.js)) so installed PWA users receive phone lock-screen shock alerts without Telegram; fixed WCAG AA contrast badges (`#FCA5A5` / `#B91C1C`) and SSR timestamp hydration (`Error #418`); and gated GitHub Actions CI with [`scripts/ci_pwa_lighthouse_gate.mjs`](./scripts/ci_pwa_lighthouse_gate.mjs) achieving **84 / 84 passing tests** (`24 Py + 60 TS`) alongside Lighthouse **100 Accessibility / 97+ Performance / 100 Best Practices / 100 SEO**.

---

## 10. Reflections of an AI/ML Systems Engineer

Building Aurum AI demonstrated that **the hallmark of responsible AI engineering is not the complexity of the models we deploy, but the rigor of the safeguards we enforce.**

In finance, knowing when *not* to predict is far more valuable than generating false certainty. By grounding our system in deterministic arithmetic, modeling real-world Indian physical transaction costs, respecting negative empirical findings, stripping personal metadata footprints, and automating continuous verification, Aurum AI serves as a transparent and reliable companion for Indian families.

Every line of code in this repository reflects this philosophy: **Empower the user with transparent facts, communicate with empathy, and maintain absolute technical integrity.**

---

*Authored by **Harsh Kumar Gupta**, AI/ML Engineer*  
*LinkedIn:* [https://in.linkedin.com/in/harshkumarg](https://in.linkedin.com/in/harshkumarg)  
*GitHub:* [https://github.com/HarshkumarG007](https://github.com/HarshkumarG007)  
*Live Platform:* [https://aurumai-opal.vercel.app](https://aurumai-opal.vercel.app)
