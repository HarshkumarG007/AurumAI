# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-11 16:38:00  
**Sample Period:** 2024-09-16 to 2026-12-11 (581 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,475.83
- **Mean:** ₹129,123.89
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹131,057.91

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 22.79%
- **Annualized Realized Volatility:** 24.56%
- **Skewness:** -0.952
- **Excess Kurtosis:** 5.119
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.554)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.654)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.727)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.386)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
