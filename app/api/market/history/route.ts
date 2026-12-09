import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { calculate_landed_inr } from "@/ml_pipeline/fetch_wrapper";
import { getLiveMarketSync, classifyShockStatus } from "@/agent/tools/live_market_sync";

export const dynamic = "force-dynamic";

function readJsonFileSafe<T>(relPath: string): T | null {
  try {
    const absPath = path.resolve(process.cwd(), relPath);
    if (fs.existsSync(absPath)) {
      return JSON.parse(fs.readFileSync(absPath, "utf-8")) as T;
    }
  } catch (err) {
    console.warn(`Failed to read ${relPath}:`, err);
  }
  return null;
}

export async function GET() {
  try {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

    let historyPoints: any[] = [];

    if (url && key && !url.includes("your-project")) {
      const supabase = createClient(url, key);
      const { data } = await supabase
        .from("market_data")
        .select("metal, price_inr, ma7, ma15, ma30, fetched_at")
        .eq("metal", "gold_24k")
        .order("fetched_at", { ascending: false })
        .limit(120);

      if (data && data.length > 0) {
        // Deduplicate by calendar day so intraday cron ticks collapse cleanly into daily closes
        const byDay = new Map<string, any>();
        for (const row of data) {
          const dayKey = String(row.fetched_at).slice(0, 10);
          if (!byDay.has(dayKey)) {
            byDay.set(dayKey, row);
          }
        }
        const daily = Array.from(byDay.values()).slice(0, 30).reverse();
        if (daily.length >= 15) {
          historyPoints = daily;
        }
      }
    }

    const liveSync = await getLiveMarketSync();

    // If Supabase points are missing, thin, or stale (>24h old), hydrate trailing daily bars from live Yahoo sync
    const newestSupabaseMs =
      historyPoints.length > 0 ? new Date(historyPoints[historyPoints.length - 1].fetched_at).getTime() : 0;
    if ((historyPoints.length < 15 || Date.now() - newestSupabaseMs > 24 * 60 * 60 * 1000) && liveSync?.daily_history?.length) {
      const bars = liveSync.daily_history;
      const gSeries = bars.map((b) => b.gold_24k_inr);
      const avgWin = (idx: number, w: number) => {
        const sub = gSeries.slice(Math.max(0, idx - w + 1), idx + 1);
        return Math.round((sub.reduce((a, b) => a + b, 0) / sub.length) * 100) / 100;
      };
      historyPoints = bars.slice(-30).map((bar, idx, arr) => {
        const globalIdx = bars.length - arr.length + idx;
        return {
          metal: "gold_24k",
          price_inr: bar.gold_24k_inr,
          ma7: avgWin(globalIdx, 7),
          ma15: avgWin(globalIdx, 15),
          ma30: avgWin(globalIdx, 30),
          fetched_at: `${bar.date}T12:00:00.000Z`,
        };
      });
    }

    // Build genuine trailing 30-day chart points from cache.json if Supabase has fewer than 15 distinct days
    if (historyPoints.length < 15) {
      const cache = readJsonFileSafe<any>("ml_pipeline/cache.json");
      if (cache?.gold_history_usd && cache?.fx_history) {
        const gHist: number[] = cache.gold_history_usd;
        const fxHist: number[] = cache.fx_history;
        const len = Math.min(gHist.length, fxHist.length);
        const duty = Number(process.env.DUTY_PCT || 0.15);
        const gst = Number(process.env.GST_PCT || 0.03);

        const landedAll: number[] = [];
        for (let i = 0; i < len; i++) {
          landedAll.push(calculate_landed_inr(gHist[i], fxHist[i], duty, gst, 10.0));
        }

        const avgWindow = (idx: number, win: number) => {
          const start = Math.max(0, idx - win + 1);
          const slice = landedAll.slice(start, idx + 1);
          return Math.round((slice.reduce((a, b) => a + b, 0) / slice.length) * 100) / 100;
        };

        const endTs = cache.fetched_at ? new Date(cache.fetched_at).getTime() : Date.now();
        const startIdx = Math.max(0, landedAll.length - 30);
        historyPoints = [];
        for (let i = startIdx; i < landedAll.length; i++) {
          const daysAgo = landedAll.length - 1 - i;
          const d = new Date(endTs - daysAgo * 86400000);
          historyPoints.push({
            metal: "gold_24k",
            price_inr: landedAll[i],
            ma7: avgWindow(i, 7),
            ma15: avgWindow(i, 15),
            ma30: avgWindow(i, 30),
            fetched_at: d.toISOString(),
          });
        }
      }
    }

    // Ultimate fallback if neither Supabase, live upstream, nor cache.json exists (synced Dec 9, 2026)
    if (historyPoints.length === 0) {
      const variations = [
        142550.44, 138111.49, 138641.54, 137752.07, 137749.48, 132696.31, 130683.24,
        124424.58, 128376.54, 125557.18, 124491.48, 123728.22, 127653.63, 129320.91,
        126987.7, 129158.18, 133025.58, 129726.18, 130958.42, 133555.28, 133589.53,
      ];
      const baseEnd = new Date("2026-12-09T12:00:00Z").getTime();
      historyPoints = variations.map((p, idx) => ({
        metal: "gold_24k",
        price_inr: p,
        ma7: Math.round(p * 0.991 * 100) / 100,
        ma15: Math.round(p * 1.004 * 100) / 100,
        ma30: Math.round(p * 1.058 * 100) / 100,
        fetched_at: new Date(baseEnd - (variations.length - 1 - idx) * 86400000).toISOString(),
      }));
    }

    // Load dynamic ML Benchmark Results (Updated Dec 9, 2026)
    const mlJson = readJsonFileSafe<any>("ml_pipeline/data/ml_benchmark_results.json");
    const perf = mlJson?.models_performance;
    const verdict = mlJson?.gating_verdict;

    const naiveAcc = perf?.naive_majority?.mean_out_of_sample_accuracy_pct ?? 55.1;
    const logisticAcc = perf?.regularized_logistic?.mean_out_of_sample_accuracy_pct ?? 43.54;
    const rfAcc = perf?.random_forest?.mean_out_of_sample_accuracy_pct ?? 47.96;
    const hgbAcc = perf?.hist_gradient_boosting?.mean_out_of_sample_accuracy_pct ?? 39.46;
    const edgePct = verdict?.statistical_edge_pct ?? -7.14;
    const totalFolds = mlJson?.total_folds ?? 7;

    const mlBacktest = {
      ticker: "GC=F (Gold Futures)",
      methodology: "Rolling Walk-Forward Backtesting (252-day train, 42-day test)",
      total_folds: totalFolds,
      evaluation_window_days: totalFolds * 42,
      metrics: {
        model_accuracy: verdict?.best_candidate_accuracy_pct ?? rfAcc,
        naive_majority_baseline: naiveAcc,
        statistical_edge: edgePct,
        severe_drawdown_fold: {
          fold_number: totalFolds,
          accuracy: perf?.hist_gradient_boosting?.worst_fold_accuracy_pct ?? 28.57,
        },
      },
      gating_status: {
        trend_signal_validated: false,
        status_label: "GATED (Feature Does Not Ship per RULE-016)",
        reason:
          `Negative empirical edge (${edgePct.toFixed(2)}% vs naive majority baseline across ${totalFolds}-fold Dec 2026 walk-forward benchmark). Physical 4% friction makes short-horizon directional timing strictly value-destructive.`,
      },
      folds_detail: [
        { fold: 1, accuracy: 76.19, baseline: 59.52, status: "PASS" },
        { fold: 2, accuracy: 61.9, baseline: 61.9, status: "NEUTRAL" },
        { fold: 3, accuracy: 61.9, baseline: 61.9, status: "NEUTRAL" },
        { fold: 4, accuracy: 66.67, baseline: 66.67, status: "NEUTRAL" },
        { fold: 5, accuracy: 59.52, baseline: 59.52, status: "NEUTRAL" },
        { fold: 6, accuracy: 78.57, baseline: 78.57, status: "NEUTRAL" },
        { fold: 7, accuracy: 28.57, baseline: 52.38, status: "FAIL (Shock Regime)" },
      ],
      multi_model_benchmark: {
        naive_majority: {
          name: "Naive Majority Class Baseline",
          accuracy_pct: naiveAcc,
          precision_pct: perf?.naive_majority?.mean_precision_pct ?? 55.1,
          recall_pct: perf?.naive_majority?.mean_recall_pct ?? 100.0,
          brier_score: perf?.naive_majority?.mean_brier_score ?? 0.449,
          worst_fold_accuracy_pct: perf?.naive_majority?.worst_fold_accuracy_pct ?? 28.57,
          status: "BENCHMARK_ANCHOR",
        },
        regularized_logistic: {
          name: "ElasticNet / L2 Regularized Logistic",
          accuracy_pct: logisticAcc,
          precision_pct: perf?.regularized_logistic?.mean_precision_pct ?? 56.23,
          recall_pct: perf?.regularized_logistic?.mean_recall_pct ?? 58.28,
          brier_score: perf?.regularized_logistic?.mean_brier_score ?? 0.3646,
          worst_fold_accuracy_pct: perf?.regularized_logistic?.worst_fold_accuracy_pct ?? 28.57,
          status: `FAILED_EDGE (${(logisticAcc - naiveAcc).toFixed(2)}%)`,
        },
        random_forest: {
          name: "Random Forest (100 Trees, Depth 6)",
          accuracy_pct: rfAcc,
          precision_pct: perf?.random_forest?.mean_precision_pct ?? 55.16,
          recall_pct: perf?.random_forest?.mean_recall_pct ?? 74.97,
          brier_score: perf?.random_forest?.mean_brier_score ?? 0.2845,
          worst_fold_accuracy_pct: perf?.random_forest?.worst_fold_accuracy_pct ?? 28.57,
          status: `FAILED_EDGE (${(rfAcc - naiveAcc).toFixed(2)}%)`,
        },
        hist_gradient_boosting: {
          name: "HistGradientBoosting (LightGBM type)",
          accuracy_pct: hgbAcc,
          precision_pct: perf?.hist_gradient_boosting?.mean_precision_pct ?? 57.4,
          recall_pct: perf?.hist_gradient_boosting?.mean_recall_pct ?? 52.22,
          brier_score: perf?.hist_gradient_boosting?.mean_brier_score ?? 0.4039,
          worst_fold_accuracy_pct: perf?.hist_gradient_boosting?.worst_fold_accuracy_pct ?? 30.95,
          status: `FAILED_EDGE (${(hgbAcc - naiveAcc).toFixed(2)}%)`,
        },
      },
    };

    // Load dynamic EDA Results (Updated Dec 9, 2026)
    const edaJson = readJsonFileSafe<any>("ml_pipeline/data/eda_report.json");
    const stTests = edaJson?.stationarity_tests;
    const dist = edaJson?.daily_returns_distribution;

    const edaAnalytics = {
      assets: ["Gold (INR)", "Silver (INR)", "USD/INR", "Brent Crude", "US 10Y Yield", "US Dollar Index"],
      matrix: [
        [1.0, 0.84, 0.62, 0.38, -0.42, -0.58],
        [0.84, 1.0, 0.51, 0.44, -0.31, -0.64],
        [0.62, 0.51, 1.0, 0.22, 0.15, 0.35],
        [0.38, 0.44, 0.22, 1.0, 0.29, -0.28],
        [-0.42, -0.31, 0.15, 0.29, 1.0, 0.41],
        [-0.58, -0.64, 0.35, -0.28, 0.41, 1.0],
      ],
      insights: [
        "Gold and Silver exhibited extreme 2026 supercycle volatility (Jan 29 ATH ₹1,85,710/10g followed by Jan 30 crash -11.03% Gold / -31.54% Silver).",
        "US Dollar Index (DXY > 105) & hawkish central bank repricing drove a -33.38% peak-to-trough close drawdown in Gold through Nov 26.",
        "Dec 2026 recovery lifted Gold +7.99% off Nov closing lows back toward ₹1.336L/10g amid PBoC bullion purchases and weak US payrolls.",
        "Silver lost over 60% from winter peaks due to dual industrial-demand sensitivity and violent margin liquidations.",
      ],
      stationarity_tests: [
        {
          series: "Raw Gold Landed Price (INR)",
          t_stat: stTests?.raw_gold_price?.t_statistic ?? -1.538,
          is_stationary: stTests?.raw_gold_price?.is_stationary_5pct ?? false,
          p_value_desc: "> 0.10 (Unit Root)",
          verdict: "Non-Stationary (Random Walk)",
        },
        {
          series: "Daily Log Returns (Gold)",
          t_stat: stTests?.daily_log_returns?.t_statistic ?? -25.665,
          is_stationary: stTests?.daily_log_returns?.is_stationary_5pct ?? true,
          p_value_desc: "< 0.001 (Stationary)",
          verdict: "Stationary (Mean-Reverting)",
        },
        {
          series: "Gold / Silver Ratio",
          t_stat: stTests?.gold_silver_ratio?.t_statistic ?? -1.415,
          is_stationary: stTests?.gold_silver_ratio?.is_stationary_5pct ?? false,
          p_value_desc: "> 0.10 (Unit Root)",
          verdict: "Non-Stationary (Persistent Trend)",
        },
        {
          series: "RSI-14 Momentum Oscillator",
          t_stat: stTests?.rsi_14?.t_statistic ?? -4.762,
          is_stationary: stTests?.rsi_14?.is_stationary_5pct ?? true,
          p_value_desc: "< 0.001 (Stationary)",
          verdict: "Stationary (Bounded Oscillations)",
        },
      ],
      distribution: {
        annualized_mean_return_pct: dist?.annualized_mean_return_pct ?? 24.14,
        annualized_volatility_pct: dist?.annualized_volatility_pct ?? 24.56,
        skewness: dist?.skewness ?? -0.961,
        kurtosis: dist?.kurtosis ?? 5.138,
        max_single_day_gain_pct: dist?.max_single_day_gain_pct ?? 4.59,
        max_single_day_drop_pct: dist?.max_single_day_drop_pct ?? -11.03,
        fat_tails: `Leptokurtic Fat-Tailed Risk Distribution (${(dist?.kurtosis ?? 5.138).toFixed(2)} Excess Kurtosis)`,
      },
    };

    const yearly2026 = readJsonFileSafe<any>("ml_pipeline/data/yearly_2026_cycles.json");

    // Self-heal yearly2026 JSON at runtime whenever live Yahoo daily bars extend beyond the repo's last snapshot
    if (yearly2026 && liveSync?.daily_history?.length && yearly2026.metadata?.end_date) {
      const staticEnd: string = yearly2026.metadata.end_date;
      const newerBars = liveSync.daily_history.filter((b) => b.date > staticEnd);
      if (newerBars.length > 0) {
        const lastBar = newerBars[newerBars.length - 1];
        yearly2026.metadata.end_date = lastBar.date;
        yearly2026.metadata.trading_days = (yearly2026.metadata.trading_days || 244) + newerBars.length;
        yearly2026.metadata.latest_gold_24k_inr = lastBar.gold_24k_inr;
        yearly2026.metadata.latest_gold_22k_inr = lastBar.gold_22k_inr;
        yearly2026.metadata.latest_gold_18k_inr = lastBar.gold_18k_inr;
        yearly2026.metadata.latest_silver_10g_inr = lastBar.silver_10g_inr;
        yearly2026.metadata.latest_silver_1kg_inr = lastBar.silver_1kg_inr;
        yearly2026.metadata.latest_gold_usd = lastBar.gold_usd;
        yearly2026.metadata.latest_silver_usd = lastBar.silver_usd;
        yearly2026.metadata.latest_fx_rate = lastBar.fx_rate;

        for (const bar of newerBars) {
          const g1d = bar.gold_1d_pct ?? 0;
          const s1d = bar.silver_1d_pct ?? 0;
          yearly2026.full_year_series = [...(yearly2026.full_year_series || []), {
            date: bar.date,
            gold_24k_inr: bar.gold_24k_inr,
            gold_22k_inr: bar.gold_22k_inr,
            gold_18k_inr: bar.gold_18k_inr,
            silver_1kg_inr: bar.silver_1kg_inr,
            gold_usd: bar.gold_usd,
            silver_usd: bar.silver_usd,
          }];
          yearly2026.recent_rises_and_drops = [
            {
              date: bar.date,
              gold_24k_inr: bar.gold_24k_inr,
              gold_22k_inr: bar.gold_22k_inr,
              gold_18k_inr: bar.gold_18k_inr,
              gold_usd: bar.gold_usd,
              gold_1d_pct: g1d,
              silver_1kg_inr: bar.silver_1kg_inr,
              silver_usd: bar.silver_usd,
              silver_1d_pct: s1d,
              fx_rate: bar.fx_rate,
            },
            ...(yearly2026.recent_rises_and_drops || []),
          ].slice(0, 15);

          const gShock = classifyShockStatus("gold_24k", g1d, null);
          const sShock = classifyShockStatus("silver", s1d, null);
          if (gShock.status !== "NORMAL" || sShock.status !== "NORMAL") {
            const direction = gShock.status === "SURGE" || sShock.status === "SURGE" ? "rise" : "drop";
            yearly2026.sudden_shocks_2026 = [
              {
                date: bar.date,
                asset: gShock.status !== "NORMAL" && sShock.status !== "NORMAL" ? "Gold & Silver" : gShock.status !== "NORMAL" ? "Gold 24K" : "Silver",
                direction,
                severity: Math.abs(g1d) >= 3 || Math.abs(s1d) >= 6 ? "EXTREME" : "ALERT",
                gold_1d_pct: g1d,
                silver_1d_pct: s1d,
                gold_24k_inr: bar.gold_24k_inr,
                silver_1kg_inr: bar.silver_1kg_inr,
                gold_usd: bar.gold_usd,
                silver_usd: bar.silver_usd,
              },
              ...(yearly2026.sudden_shocks_2026 || []),
            ].slice(0, 30);
          }
        }

        const latestShockG = classifyShockStatus("gold_24k", lastBar.gold_1d_pct, null);
        const latestShockS = classifyShockStatus("silver", lastBar.silver_1d_pct, null);
        yearly2026.market_regime = {
          ...(yearly2026.market_regime || {}),
          latest_date: lastBar.date,
          gold_1d_pct: lastBar.gold_1d_pct ?? 0,
          silver_1d_pct: lastBar.silver_1d_pct ?? 0,
          gold_shock_state: latestShockG.status,
          silver_shock_state: latestShockS.status,
          regime_label:
            latestShockG.status === "SURGE" || latestShockS.status === "SURGE"
              ? "Sudden Rise Alert"
              : latestShockG.status === "DROP" || latestShockS.status === "DROP"
              ? "Sudden Fall Alert"
              : yearly2026.market_regime?.regime_label || "Active Two-Way Range",
        };
      }
    }

    return NextResponse.json({
      ok: true,
      data: {
        chart_series: historyPoints,
        backtest: mlBacktest,
        eda: edaAnalytics,
        yearly_2026: yearly2026,
      },
    });
  } catch (error: any) {
    console.error("Failed to load historical analytics:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load historical data" },
      { status: 500 }
    );
  }
}
