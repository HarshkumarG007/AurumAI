# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-29 20:56:23  
**Sample Period:** 2024-10-04 to 2026-12-29 (578 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,537.37
- **Mean:** ₹130,192.42
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹126,285.33

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 20.21%
- **Annualized Realized Volatility:** 24.81%
- **Skewness:** -0.919
- **Excess Kurtosis:** 4.856
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.565)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.822)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.669)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.361)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
