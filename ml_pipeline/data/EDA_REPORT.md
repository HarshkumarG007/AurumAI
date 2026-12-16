# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-16 21:54:00  
**Sample Period:** 2024-09-23 to 2026-12-16 (579 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,497.41
- **Mean:** ₹129,525.30
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹128,533.20

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 21.61%
- **Annualized Realized Volatility:** 24.65%
- **Skewness:** -0.941
- **Excess Kurtosis:** 5.018
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.552)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.678)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.72)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.399)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
