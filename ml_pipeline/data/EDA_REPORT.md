# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-04 17:12:20  
**Sample Period:** 2024-09-09 to 2026-12-04 (581 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹80,694.90
- **Median:** ₹133,025.58
- **Mean:** ₹128,680.43
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹129,726.18

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 23.79%
- **Annualized Realized Volatility:** 24.61%
- **Skewness:** -0.958
- **Excess Kurtosis:** 5.069
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.593)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.692)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.662)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.496)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
