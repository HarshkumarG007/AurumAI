# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-24 19:38:49  
**Sample Period:** 2024-09-30 to 2026-12-24 (580 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,486.62
- **Mean:** ₹129,893.56
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹128,424.37

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 21.21%
- **Annualized Realized Volatility:** 24.77%
- **Skewness:** -0.926
- **Excess Kurtosis:** 4.89
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.567)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.889)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.726)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.401)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
