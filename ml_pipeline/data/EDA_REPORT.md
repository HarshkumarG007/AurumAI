# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-21 21:48:52  
**Sample Period:** 2024-09-26 to 2026-12-21 (579 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,497.41
- **Mean:** ₹129,751.63
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹127,284.23

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 20.62%
- **Annualized Realized Volatility:** 24.78%
- **Skewness:** -0.922
- **Excess Kurtosis:** 4.873
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.526)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.879)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.837)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.37)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
