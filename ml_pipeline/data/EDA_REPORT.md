# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-09 15:28:33  
**Sample Period:** 2024-09-13 to 2026-12-09 (580 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,537.37
- **Mean:** ₹129,037.49
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹133,614.21

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 24.14%
- **Annualized Realized Volatility:** 24.56%
- **Skewness:** -0.961
- **Excess Kurtosis:** 5.138
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.538)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.665)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.762)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.415)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
