# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-29 08:30:07  
**Sample Period:** 2024-10-03 to 2026-12-29 (579 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,497.41
- **Mean:** ₹130,119.17
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹128,766.11

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 21.21%
- **Annualized Realized Volatility:** 24.8%
- **Skewness:** -0.924
- **Excess Kurtosis:** 4.861
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.558)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.877)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.743)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.383)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
