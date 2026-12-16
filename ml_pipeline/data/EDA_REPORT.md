# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-16 06:45:54  
**Sample Period:** 2024-09-20 to 2026-12-16 (580 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,486.62
- **Mean:** ₹129,447.70
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹129,109.16

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 22.25%
- **Annualized Realized Volatility:** 24.63%
- **Skewness:** -0.945
- **Excess Kurtosis:** 5.04
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.55)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.713)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.722)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.37)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
