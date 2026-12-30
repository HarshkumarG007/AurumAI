# Aurum AI — Exploratory Data Analysis (EDA) Report

**Generated:** 2026-12-30 08:04:19  
**Sample Period:** 2024-10-04 to 2026-12-30 (579 trading days)

---

## 1. Domestic Gold Price Summary (Landed INR / 10g)
- **Minimum Observed:** ₹82,365.46
- **Median:** ₹133,497.41
- **Mean:** ₹130,186.92
- **Maximum Observed:** ₹185,709.64
- **Latest Close:** ₹126,865.33

## 2. Return Distribution & Risk Characteristics
- **Annualized Return:** 20.38%
- **Annualized Realized Volatility:** 24.78%
- **Skewness:** -0.921
- **Excess Kurtosis:** 4.872
- **Worst 1-Day Drawdown:** -11.03%
- **Best 1-Day Rally:** +4.59%

## 3. Stationarity & Econometric Regime Checks
- **Raw Price Level:** Non-Stationary (random walk / unit root) (t-stat: -1.568)
- **Daily Returns:** Stationary (mean-reverting) (t-stat: -25.851)
- **RSI 14-Day:** Stationary (mean-reverting) (t-stat: -4.683)
- **Gold-to-Silver Ratio:** Non-Stationary (random walk / unit root) (t-stat: -1.363)

## 4. Key Predictive Finding
Linear correlations between technical features and 5-day forward return are very weak (|r| < 0.15), empirically corroborating why unconstrained linear forecasting fails to outperform a naive majority baseline.
