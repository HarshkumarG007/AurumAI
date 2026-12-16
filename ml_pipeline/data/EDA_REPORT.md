# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-16 12:35:20  
**Sample Period:** 2024-09-20 to 2026-12-16 (580 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,486.62
- **Mean:** ₹129,446.47
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹128,396.98

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 22.02%
- **Annualized Realized Volatility:** 24.64%
- **Skewness:** -0.944
- **Excess Kurtosis:** 5.021
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.55)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.707)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.711)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.373)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
