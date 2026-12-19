# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-19 06:33:18  
**Sample Period:** 2024-09-23 to 2026-12-19 (582 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,394.29
- **Mean:** ₹129,521.82
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹128,801.74

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 21.62%
- **Annualized Realized Volatility:** 24.72%
- **Skewness:** -0.931
- **Excess Kurtosis:** 4.93
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.557)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.982)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.761)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.408)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
