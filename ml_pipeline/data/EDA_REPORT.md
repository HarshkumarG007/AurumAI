# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-15 20:28:45  
**Sample Period:** 2024-09-20 to 2026-12-15 (579 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,497.41
- **Mean:** ₹129,447.69
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹130,386.15

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 22.71%
- **Annualized Realized Volatility:** 24.63%
- **Skewness:** -0.95
- **Excess Kurtosis:** 5.056
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.548)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.669)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.739)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.383)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
