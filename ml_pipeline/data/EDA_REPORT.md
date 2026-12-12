# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-12 06:43:03  
**Sample Period:** 2024-09-16 to 2026-12-12 (582 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,394.29
- **Mean:** ₹129,128.71
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹131,262.31

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 22.82%
- **Annualized Realized Volatility:** 24.54%
- **Skewness:** -0.953
- **Excess Kurtosis:** 5.133
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.555)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.692)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.732)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.381)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
