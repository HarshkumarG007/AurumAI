# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-17 18:35:57  
**Sample Period:** 2024-09-23 to 2026-12-17 (580 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,486.62
- **Mean:** ₹129,524.99
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹130,857.67

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 22.39%
- **Annualized Realized Volatility:** 24.76%
- **Skewness:** -0.931
- **Excess Kurtosis:** 4.92
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.554)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.82)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.786)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.417)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
