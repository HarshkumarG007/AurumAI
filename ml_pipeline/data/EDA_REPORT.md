# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-28 08:23:29  
**Sample Period:** 2024-10-01 to 2026-12-28 (580 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,486.62
- **Mean:** ₹129,968.99
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹128,183.67

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 21.22%
- **Annualized Realized Volatility:** 24.77%
- **Skewness:** -0.926
- **Excess Kurtosis:** 4.889
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.541)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.904)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.769)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.39)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
