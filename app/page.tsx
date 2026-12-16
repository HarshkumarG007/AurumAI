"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import JournalManuscript from "./components/JournalManuscript";
import Market2026Observatory, { Yearly2026Data } from "./components/Market2026Observatory";
import initialYearly2026 from "../ml_pipeline/data/yearly_2026_cycles.json";
import { UI_COPY, UI_LANG_STORAGE_KEY, type UiLang } from "./lib/i18n";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Types
interface MetalData {
  name: string;
  unit: string;
  price_inr: number;
  ex_gst_price_inr?: number;
  ex_gst_per_gram?: number;
  est_city_ex_gst_inr?: number;
  est_city_per_gram?: number;
  prev_close_inr?: number | null;
  change_1d_pct?: number | null;
  price_per_gram: number;
  price_per_kg?: number;
  ma7: number | null;
  ma15: number | null;
  ma30: number | null;
  dev_ma7: number;
  dev_ma15: number;
  dev_ma30: number;
  price_usd?: number | null;
  fx_rate?: number | null;
  shock_status?: "SURGE" | "DROP" | "NORMAL";
  shock_reason?: string | null;
  trend_validated: boolean;
  source: string;
  fetched_at: string;
}

interface MarketPayload {
  timestamp: string;
  metals: {
    gold_24k: MetalData;
    gold_22k: MetalData;
    gold_18k: MetalData;
    silver: MetalData;
  };
  market_pulse?: {
    status_label: string;
    active_shocks: Array<{
      metal: string;
      direction: string;
      change_1d_pct: number | null;
      dev_ma15: number;
      reason: string | null;
    }>;
    last_synced_at: string;
    auto_refresh_seconds: number;
    stale_self_heal_minutes?: number;
    force_synced?: boolean;
    thresholds: { gold_1d_pct: number; silver_1d_pct: number };
  };
  spot_reference?: {
    gold_usd_oz: number | null;
    silver_usd_oz: number | null;
    fx_rate_inr: number | null;
    ex_gst_duty_multiplier: number;
    est_city_spread_pct: number;
  };
  taxes: {
    import_duty_pct: number;
    gst_pct: number;
    combined_multiplier: number;
  };
  system_health: {
    database: string;
    bot_username: string;
    cron_cadence: string;
  };
}

interface HistoryPayload {
  chart_series: Array<{
    metal: string;
    price_inr: number;
    ma7: number;
    ma15: number;
    ma30: number;
    fetched_at: string;
  }>;
  backtest: {
    ticker: string;
    methodology: string;
    total_folds: number;
    evaluation_window_days: number;
    metrics: {
      model_accuracy: number;
      naive_majority_baseline: number;
      statistical_edge: number;
      severe_drawdown_fold: { fold_number: number; accuracy: number };
    };
    gating_status: {
      trend_signal_validated: boolean;
      status_label: string;
      reason: string;
    };
    folds_detail: Array<{ fold: number; accuracy: number; baseline: number; status: string }>;
    multi_model_benchmark?: {
      naive_majority: ModelBenchmarkMetric;
      regularized_logistic: ModelBenchmarkMetric;
      random_forest: ModelBenchmarkMetric;
      hist_gradient_boosting: ModelBenchmarkMetric;
    };
  };
  eda: {
    assets: string[];
    matrix: number[][];
    insights: string[];
    stationarity_tests?: Array<{
      series: string;
      t_stat: number;
      is_stationary: boolean;
      p_value_desc: string;
      verdict: string;
    }>;
    feature_correlations?: {
      top_positive: Array<{ feature: string; correlation: number }>;
      top_negative: Array<{ feature: string; correlation: number }>;
    };
    distribution?: {
      annualized_mean_return_pct: number;
      annualized_volatility_pct: number;
      skewness: number;
      kurtosis: number;
      fat_tails: string;
    };
  };
  yearly_2026?: Yearly2026Data | null;
}

interface ModelBenchmarkMetric {
  name: string;
  accuracy_pct: number;
  precision_pct: number;
  recall_pct: number;
  brier_score: number;
  worst_fold_accuracy_pct: number;
  status: string;
}

// Institutional Anchor Defaults (instantaneous initial paint, zero-flash — synced Dec 10, 2026)
const DEFAULT_MARKET_DATA: MarketPayload = {
  timestamp: "2026-12-10T17:40:00Z",
  metals: {
    gold_24k: {
      name: "24K Fine Gold (99.9% Pure)",
      unit: "10 Grams",
      price_inr: 131472.38,
      ex_gst_price_inr: 128129.86,
      ex_gst_per_gram: 12812.99,
      est_city_ex_gst_inr: 130051.81,
      est_city_per_gram: 13005.18,
      prev_close_inr: 133475.83,
      change_1d_pct: -1.5,
      price_per_gram: 13147.24,
      ma7: 132373.35,
      ma15: 129497.77,
      ma30: 135612.35,
      dev_ma7: -0.68,
      dev_ma15: 1.52,
      dev_ma30: -3.05,
      shock_status: "DROP",
      shock_reason: "sudden_drop",
      trend_validated: false,
      source: "cached_landed_anchor",
      fetched_at: "2026-12-10T17:40:00Z",
    },
    gold_22k: {
      name: "22K Standard Gold (Jewelry 91.6%)",
      unit: "10 Grams",
      price_inr: 120516.35,
      ex_gst_price_inr: 117452.38,
      ex_gst_per_gram: 11745.24,
      est_city_ex_gst_inr: 119214.17,
      est_city_per_gram: 11921.42,
      prev_close_inr: 122352.84,
      change_1d_pct: -1.5,
      price_per_gram: 12051.64,
      ma7: 121342.24,
      ma15: 118706.29,
      ma30: 124311.32,
      dev_ma7: -0.68,
      dev_ma15: 1.52,
      dev_ma30: -3.05,
      shock_status: "DROP",
      shock_reason: "sudden_drop",
      trend_validated: false,
      source: "cached_landed_anchor",
      fetched_at: "2026-12-10T17:40:00Z",
    },
    gold_18k: {
      name: "18K Jewelry Gold (75.0% Pure / 750)",
      unit: "10 Grams",
      price_inr: 98604.29,
      ex_gst_price_inr: 96097.4,
      ex_gst_per_gram: 9609.74,
      est_city_ex_gst_inr: 97538.86,
      est_city_per_gram: 9753.89,
      prev_close_inr: 100106.87,
      change_1d_pct: -1.5,
      price_per_gram: 9860.43,
      ma7: 99280.01,
      ma15: 97123.33,
      ma30: 101709.26,
      dev_ma7: -0.68,
      dev_ma15: 1.52,
      dev_ma30: -3.05,
      shock_status: "DROP",
      shock_reason: "sudden_drop",
      trend_validated: false,
      source: "cached_landed_anchor",
      fetched_at: "2026-12-10T17:40:00Z",
    },
    silver: {
      name: "999 Fine Silver (99.9% Pure)",
      unit: "10 Grams (Scalable to 1 KG)",
      price_inr: 1559.35,
      ex_gst_price_inr: 1519.71,
      ex_gst_per_gram: 151.97,
      est_city_ex_gst_inr: 1542.51,
      est_city_per_gram: 154.25,
      prev_close_inr: 1596.28,
      change_1d_pct: -2.31,
      price_per_gram: 155.94,
      price_per_kg: 155935.0,
      ma7: 1583.15,
      ma15: 1531.81,
      ma30: 1661.16,
      dev_ma7: -1.5,
      dev_ma15: 1.8,
      dev_ma30: -6.13,
      shock_status: "NORMAL",
      shock_reason: null,
      trend_validated: false,
      source: "cached_landed_anchor",
      fetched_at: "2026-12-10T17:40:00Z",
    },
  },
  market_pulse: {
    status_label: "Sudden Drop Detected",
    active_shocks: [
      { metal: "gold_24k", direction: "drop", change_1d_pct: -1.5, dev_ma15: 1.52, reason: "sudden_drop" },
    ],
    last_synced_at: "2026-12-10T17:40:00Z",
    auto_refresh_seconds: 300,
    stale_self_heal_minutes: 15,
    thresholds: { gold_1d_pct: 1.5, silver_1d_pct: 2.5 },
  },
  spot_reference: {
    gold_usd_oz: 3698.9,
    silver_usd_oz: 42.49,
    fx_rate_inr: 92.0125,
    ex_gst_duty_multiplier: 1.15,
    est_city_spread_pct: 1.5,
  },
  taxes: {
    import_duty_pct: 15.0,
    gst_pct: 3.0,
    combined_multiplier: 1.18,
  },
  system_health: {
    database: "Connected (Supabase PostgreSQL)",
    bot_username: "@Aurum_AI_Family_Bot",
    cron_cadence: "Hourly Quotes + Twice-Daily Repo Rebuild",
  },
};

const DEFAULT_HISTORY_DATA: HistoryPayload = {
  chart_series: [
    { metal: "gold_24k", price_inr: 146578.27, ma7: 145100.0, ma15: 145900.0, ma30: 147900.0, fetched_at: "2026-11-09" },
    { metal: "gold_24k", price_inr: 138641.54, ma7: 142500.0, ma15: 144100.0, ma30: 146500.0, fetched_at: "2026-11-13" },
    { metal: "gold_24k", price_inr: 132696.31, ma7: 137800.0, ma15: 141200.0, ma30: 144800.0, fetched_at: "2026-11-18" },
    { metal: "gold_24k", price_inr: 124424.58, ma7: 133200.0, ma15: 138500.0, ma30: 143100.0, fetched_at: "2026-11-20" },
    { metal: "gold_24k", price_inr: 123728.22, ma7: 128100.0, ma15: 134400.0, ma30: 140900.0, fetched_at: "2026-11-26" },
    { metal: "gold_24k", price_inr: 129320.91, ma7: 127200.0, ma15: 131900.0, ma30: 139100.0, fetched_at: "2026-11-30" },
    { metal: "gold_24k", price_inr: 133025.58, ma7: 128100.0, ma15: 130600.0, ma30: 137800.0, fetched_at: "2026-12-03" },
    { metal: "gold_24k", price_inr: 132406.78, ma7: 129200.0, ma15: 130400.0, ma30: 137100.0, fetched_at: "2026-12-04" },
    { metal: "gold_24k", price_inr: 133577.32, ma7: 131100.0, ma15: 129800.0, ma30: 136400.0, fetched_at: "2026-12-08" },
    { metal: "gold_24k", price_inr: 133475.83, ma7: 131900.0, ma15: 129580.0, ma30: 136000.0, fetched_at: "2026-12-09" },
    { metal: "gold_24k", price_inr: 131472.38, ma7: 132373.35, ma15: 129497.77, ma30: 135612.35, fetched_at: "2026-12-10" },
  ],
  backtest: {
    ticker: "GC=F (Gold Futures)",
    methodology: "Rolling Walk-Forward Backtesting (252-day train, 42-day test)",
    total_folds: 7,
    evaluation_window_days: 294,
    metrics: {
      model_accuracy: 47.96,
      naive_majority_baseline: 54.76,
      statistical_edge: -6.8,
      severe_drawdown_fold: { fold_number: 7, accuracy: 28.57 },
    },
    gating_status: {
      trend_signal_validated: false,
      status_label: "GATED (Feature Does Not Ship per RULE-016)",
      reason: "Negative empirical edge (-6.80%) vs naive baseline across 7-fold Dec 2026 walk-forward benchmark. Physical 4% friction yields -9.11 Sharpe.",
    },
    folds_detail: [],
    multi_model_benchmark: {
      naive_majority: {
        name: "Naive Majority Class Baseline",
        accuracy_pct: 54.76,
        precision_pct: 54.76,
        recall_pct: 100.0,
        brier_score: 0.4524,
        worst_fold_accuracy_pct: 28.57,
        status: "BENCHMARK_ANCHOR",
      },
      regularized_logistic: {
        name: "ElasticNet / L2 Regularized Logistic",
        accuracy_pct: 42.86,
        precision_pct: 55.41,
        recall_pct: 58.76,
        brier_score: 0.3584,
        worst_fold_accuracy_pct: 28.57,
        status: "FAILED_EDGE (-11.90%)",
      },
      random_forest: {
        name: "Random Forest (100 Trees, Depth 6)",
        accuracy_pct: 47.96,
        precision_pct: 61.07,
        recall_pct: 73.3,
        brier_score: 0.2861,
        worst_fold_accuracy_pct: 28.57,
        status: "FAILED_EDGE (-6.80%)",
      },
      hist_gradient_boosting: {
        name: "HistGradientBoosting (LightGBM type)",
        accuracy_pct: 41.84,
        precision_pct: 56.71,
        recall_pct: 61.58,
        brier_score: 0.3845,
        worst_fold_accuracy_pct: 30.95,
        status: "FAILED_EDGE (-12.92%)",
      },
    },
  },
  eda: {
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
      "Gold and Silver exhibited extreme 2026 supercycle volatility (fat-tail crash on Jan 30: -11.03% Gold / -31.54% Silver).",
      "US Dollar Index (DXY > 105) & Fed hawkishness drove a -33.38% peak-to-trough close drawdown in Gold through Nov 26.",
      "Dec 2026 whipsaws lifted Gold off Nov lows before a -1.50% pullback to ₹1,31,493.46/10g on Dec 10.",
      "Silver lost over 60% peak-to-trough due to dual industrial demand sensitivity alongside margin liquidations.",
    ],
    stationarity_tests: [
      { series: "Raw Gold Landed Price (INR)", t_stat: -1.552, is_stationary: false, p_value_desc: "> 0.10 (Unit Root)", verdict: "Non-Stationary (Random Walk)" },
      { series: "Daily Log Returns (Gold)", t_stat: -25.625, is_stationary: true, p_value_desc: "< 0.001 (Stationary)", verdict: "Stationary (Mean-Reverting)" },
      { series: "Gold / Silver Ratio", t_stat: -1.408, is_stationary: false, p_value_desc: "> 0.10 (Unit Root)", verdict: "Non-Stationary (Persistent Trend)" },
      { series: "RSI-14 Momentum Oscillator", t_stat: -4.732, is_stationary: true, p_value_desc: "< 0.001 (Stationary)", verdict: "Stationary (Bounded Oscillations)" },
    ],
    distribution: {
      annualized_mean_return_pct: 22.97,
      annualized_volatility_pct: 24.58,
      skewness: -0.953,
      kurtosis: 5.11,
      fat_tails: "Leptokurtic Fat-Tailed Risk Distribution (5.11 Excess Kurtosis)",
    },
  },
  yearly_2026: initialYearly2026 as Yearly2026Data,
};

export default function AurumDashboard() {
  const [liveData, setLiveData] = useState<MarketPayload>(DEFAULT_MARKET_DATA);
  const [historyData, setHistoryData] = useState<HistoryPayload>(DEFAULT_HISTORY_DATA);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const lastSyncAttemptRef = useRef<number>(0);

  // Journal Manuscript Modal State
  const [isJournalOpen, setIsJournalOpen] = useState(false);

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsJournalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Prevent background scroll when journal modal is open
  useEffect(() => {
    if (isJournalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isJournalOpen]);

  // Calculator State
  const [calcBudget, setCalcBudget] = useState<number>(50000);
  const [calcMetal, setCalcMetal] = useState<"gold_24k" | "gold_22k" | "gold_18k" | "silver">("gold_24k");
  const [calcTaxMode, setCalcTaxMode] = useState<"tax_inclusive" | "ex_gst">("tax_inclusive");
  const [makingChargePct, setMakingChargePct] = useState<number>(0);

  // Chart Controls
  const [showMA7, setShowMA7] = useState(true);
  const [showMA15, setShowMA15] = useState(true);
  const [showMA30, setShowMA30] = useState(false);

  // Model Benchmark Selector
  const [selectedModel, setSelectedModel] = useState<
    "naive_majority" | "regularized_logistic" | "random_forest" | "hist_gradient_boosting"
  >("naive_majority");

  // Custom Alert Trigger & PWA Web Push State
  const [alertMetal, setAlertMetal] = useState<"gold_24k" | "gold_22k" | "gold_18k" | "silver">("gold_24k");
  const [alertTargetPrice, setAlertTargetPrice] = useState<number>(125000);
  const [alertChatId, setAlertChatId] = useState<string>("87654321");
  const [alertOtpCode, setAlertOtpCode] = useState<string>("");
  const [shockAlertsEnabled, setShockAlertsEnabled] = useState<boolean>(true);
  const [customShockPct, setCustomShockPct] = useState<string>("1.5");
  const [alertLoading, setAlertLoading] = useState(false);
  const [alertResponse, setAlertResponse] = useState<any>(null);

  const [pushSupported, setPushSupported] = useState(false);
  const [pushVapidPublicKey, setPushVapidPublicKey] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Audio Voice Preview, Bilingual EN/HI Toggle, PWA Install & Offline Rate Vault State
  const [uiLang, setUiLang] = useState<UiLang>("en");
  const t = UI_COPY[uiLang];
  const [studioBriefingMeta, setStudioBriefingMeta] = useState<{
    fetched_at?: string;
    generated_at?: string;
    gold_24k_inr?: number;
  } | null>(null);

  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [showVoiceTranscript, setShowVoiceTranscript] = useState(false);
  const [voiceEngineLabel, setVoiceEngineLabel] = useState<string>("SwaraNeural Studio / Offline Hindi");
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const [isOnline, setIsOnline] = useState(true);
  const [hasMounted, setHasMounted] = useState(false);
  const [usingCachedRates, setUsingCachedRates] = useState(false);
  const [lastOfflineSyncAt, setLastOfflineSyncAt] = useState<string | null>(null);
  const [elderMode, setElderMode] = useState(false);

  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [isStandalonePwa, setIsStandalonePwa] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  const OFFLINE_LIVE_KEY = "aurum_offline_live_v1";
  const OFFLINE_HIST_KEY = "aurum_offline_hist_v1";
  const ELDER_MODE_KEY = "aurum_elder_mode_v1";

  // Sandbox Chat State
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "bot"; text: string; disclaimer?: boolean }>>([
    {
      role: "bot",
      text: "Namaste! Main Aurum AI hoon. Main aapke parivaar ke liye sona aur chandi ke taaza bhav aur pichle dino ke daam ka factual hisaab laata hoon. Aap mujhse koi bhi sawaal pooch sakte hain!",
      disclaimer: false,
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // Hydrate last-known offline snapshots & PWA listeners on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    setHasMounted(true);

    try {
      const savedElder = window.localStorage.getItem(ELDER_MODE_KEY);
      if (savedElder === "1") setElderMode(true);

      const savedLang = window.localStorage.getItem(UI_LANG_STORAGE_KEY);
      if (savedLang === "hi" || savedLang === "en") {
        setUiLang(savedLang);
      } else if (savedElder === "1") {
        setUiLang("hi");
      }

      const savedLiveRaw = window.localStorage.getItem(OFFLINE_LIVE_KEY);
      if (savedLiveRaw) {
        const parsed = JSON.parse(savedLiveRaw);
        if (parsed?.data?.metals) {
          setLiveData(parsed.data);
          if (parsed.savedAt) setLastOfflineSyncAt(parsed.savedAt);
        }
      }

      const savedHistRaw = window.localStorage.getItem(OFFLINE_HIST_KEY);
      if (savedHistRaw) {
        const parsedH = JSON.parse(savedHistRaw);
        if (parsedH?.data?.chart_series) {
          setHistoryData(parsedH.data);
        }
      }
    } catch {
      // Ignore corrupt localStorage payload
    }

    setIsOnline(navigator.onLine);
    if (!navigator.onLine) setUsingCachedRates(true);

    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches || Boolean((window.navigator as any).standalone);
    setIsStandalonePwa(standalone);
    setIsIosSafari(/iphone|ipad|ipod/i.test(window.navigator.userAgent) && !standalone);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    fetch("/audio/briefing_meta.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((meta) => {
        if (meta) setStudioBriefingMeta(meta);
      })
      .catch(() => undefined);

    if ("Notification" in window && "PushManager" in window && "serviceWorker" in navigator) {
      setPushSupported(true);
      fetch("/api/push/vapid-key")
        .then((r) => (r.ok ? r.json() : null))
        .then((vk) => {
          if (vk?.enabled && vk?.publicKey) {
            setPushVapidPublicKey(vk.publicKey);
          }
        })
        .catch(() => undefined);

      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => {
          if (sub) {
            setPushSubscribed(true);
            setPushEndpoint(sub.endpoint);
          }
        })
        .catch(() => undefined);
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsStandalonePwa(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    if (window.location.search.includes("action=voice")) {
      setTimeout(() => {
        document.getElementById("elder-voice-bar")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 350);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = uiLang;
    }
  }, [uiLang]);

  const toggleUiLang = () => {
    const next: UiLang = uiLang === "en" ? "hi" : "en";
    setUiLang(next);
    try {
      window.localStorage.setItem(UI_LANG_STORAGE_KEY, next);
    } catch {
      // Non-blocking
    }
  };

  const toggleElderMode = () => {
    const next = !elderMode;
    setElderMode(next);
    try {
      window.localStorage.setItem(ELDER_MODE_KEY, next ? "1" : "0");
      if (next && !window.localStorage.getItem(UI_LANG_STORAGE_KEY)) {
        setUiLang("hi");
      }
    } catch {
      // Non-blocking
    }
  };

  const handleEnableOrUpdatePush = async () => {
    if (typeof window === "undefined" || !pushSupported) return;
    if (!pushVapidPublicKey) {
      setPushFeedback({ ok: false, msg: "Push server key unavailable offline or unconfigured." });
      return;
    }
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushFeedback({ ok: false, msg: "Notification permission blocked in browser settings." });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pushVapidPublicKey),
        });
      }
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          preferred_metal: alertMetal,
          target_price_inr: Number(alertTargetPrice) || null,
          shock_alerts_enabled: shockAlertsEnabled,
          custom_shock_pct: customShockPct ? Number(customShockPct) : 1.5,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setPushSubscribed(true);
        setPushEndpoint(sub.endpoint);
        setPushFeedback({ ok: true, msg: json.message });
      } else {
        setPushFeedback({ ok: false, msg: json.error || "Failed to register push alert." });
      }
    } catch (err: any) {
      setPushFeedback({ ok: false, msg: err?.message || "Push subscription failed." });
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    if (typeof window === "undefined" || !pushSupported) return;
    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const ep = sub?.endpoint || pushEndpoint;
      if (sub) await sub.unsubscribe();
      if (ep) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: ep }),
        }).catch(() => undefined);
      }
      setPushSubscribed(false);
      setPushEndpoint(null);
      setPushFeedback({ ok: true, msg: "Phone push alerts turned off for this device." });
    } catch {
      setPushFeedback({ ok: false, msg: "Unable to unsubscribe cleanly." });
    } finally {
      setPushBusy(false);
    }
  };

  const handleInstallPwaClick = async () => {
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === "accepted") {
          setDeferredInstallPrompt(null);
        }
      } catch {
        setShowIosGuide(true);
      }
      return;
    }
    setShowIosGuide(!showIosGuide);
  };

  // Resilient Autonomous Fetching: initial load + 5-min auto-polling + tab visibility + online recovery
  const loadAllData = useCallback(async (isManual = false) => {
    const now = Date.now();
    if (!isManual && now - lastSyncAttemptRef.current < 15000) return;
    lastSyncAttemptRef.current = now;
    if (isManual) setIsRefreshing(true);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      setUsingCachedRates(true);
      if (isManual) setIsRefreshing(false);
      return;
    }

    let gotFreshLive = false;
    try {
      const [liveRes, histRes] = await Promise.allSettled([
        fetch("/api/market/live", {
          cache: "no-store",
          headers: isManual ? { "X-Aurum-Force-Sync": "1" } : undefined,
        }),
        fetch("/api/market/history", { cache: "no-store" }),
      ]);

      if (liveRes.status === "fulfilled" && liveRes.value.ok) {
        const isSwOffline = liveRes.value.headers.get("X-Aurum-Offline-Cache") === "1";
        const liveJson = await liveRes.value.json();
        if (liveJson.ok && liveJson.data) {
          setLiveData(liveJson.data);
          gotFreshLive = !isSwOffline;
          setUsingCachedRates(isSwOffline);
          if (!isSwOffline && typeof window !== "undefined") {
            const savedAt = new Date().toISOString();
            setLastOfflineSyncAt(savedAt);
            try {
              window.localStorage.setItem(OFFLINE_LIVE_KEY, JSON.stringify({ data: liveJson.data, savedAt }));
            } catch {
              // Ignore quota errors
            }
          }
        }
      }

      if (histRes.status === "fulfilled" && histRes.value.ok) {
        const isHistSwOffline = histRes.value.headers.get("X-Aurum-Offline-Cache") === "1";
        const histJson = await histRes.value.json();
        if (histJson.ok && histJson.data) {
          setHistoryData(histJson.data);
          if (!isHistSwOffline && typeof window !== "undefined") {
            try {
              window.localStorage.setItem(
                OFFLINE_HIST_KEY,
                JSON.stringify({ data: histJson.data, savedAt: new Date().toISOString() })
              );
            } catch {
              // Ignore quota errors
            }
          }
        }
      }

      if (!gotFreshLive) {
        setUsingCachedRates(true);
      }
    } catch (err) {
      console.warn("Offline fallback active; keeping last-saved local rates:", err);
      setUsingCachedRates(true);
    } finally {
      if (isManual) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAllData(false);
    const intervalId = window.setInterval(() => {
      loadAllData(false);
    }, 5 * 60 * 1000); // Auto-refresh every 5 minutes

    const handleOnline = () => {
      setIsOnline(true);
      setUsingCachedRates(false);
      loadAllData(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setUsingCachedRates(true);
    };
    const handleRevalidate = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        loadAllData(false);
      }
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("focus", handleRevalidate);
    document.addEventListener("visibilitychange", handleRevalidate);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("focus", handleRevalidate);
      document.removeEventListener("visibilitychange", handleRevalidate);
    };
  }, [loadAllData]);

  // Format INR Currency (Indian numbering system)
  const formatINR = (val: number | undefined | null) => {
    if (val === undefined || val === null || isNaN(val)) return "₹0.00";
    return "₹" + val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Calculator Computations (Pure Deterministic Math - RULE-001)
  const calcResults = useMemo(() => {
    if (!liveData) {
      return { grams: 0, tolas: 0, pavans: 0, ounces: 0, base: 0, duty: 0, making: 0, gst: 0 };
    }
    const clampedMaking = Number.isFinite(makingChargePct) ? Math.min(35, Math.max(0, makingChargePct)) : 0;
    const makingMult = 1 + clampedMaking / 100;
    const metalObj = liveData.metals[calcMetal];
    const exGst10g = metalObj.ex_gst_price_inr ?? Math.round(((metalObj.price_inr / 1.18) * 1.15) * 100) / 100;
    const pricePer10g = calcTaxMode === "ex_gst" ? exGst10g : metalObj.price_inr;

    const effectivePerGram = (pricePer10g / 10.0) * makingMult;
    const grams = calcBudget > 0 && effectivePerGram > 0 ? calcBudget / effectivePerGram : 0;
    const tolas = grams / 11.6638;
    const pavans = grams / 8.0;
    const ounces = grams / 31.1035;

    const goldOutlay = calcBudget / makingMult;
    if (calcTaxMode === "ex_gst") {
      const baseMetal = goldOutlay / 1.15;
      const duty = baseMetal * 0.15;
      const makingNet = calcBudget - goldOutlay;
      return {
        grams: Math.round(grams * 1000) / 1000,
        tolas: Math.round(tolas * 100) / 100,
        pavans: Math.round(pavans * 100) / 100,
        ounces: Math.round(ounces * 1000) / 1000,
        base: Math.round(baseMetal * 100) / 100,
        duty: Math.round(duty * 100) / 100,
        making: Math.round(makingNet * 100) / 100,
        gst: 0,
      };
    }

    // Statutory Tax-Inclusive breakdown (15% Duty + 3% GST + optional retail making breakdown)
    const baseMetal = goldOutlay / 1.18;
    const duty = baseMetal * 0.15;
    const makingGross = calcBudget - goldOutlay;
    const makingPreGst = makingGross / 1.03;
    const gst = baseMetal * 0.03 + (makingGross - makingPreGst);

    return {
      grams: Math.round(grams * 1000) / 1000,
      tolas: Math.round(tolas * 100) / 100,
      pavans: Math.round(pavans * 100) / 100,
      ounces: Math.round(ounces * 1000) / 1000,
      base: Math.round(baseMetal * 100) / 100,
      duty: Math.round(duty * 100) / 100,
      making: Math.round(makingPreGst * 100) / 100,
      gst: Math.round(gst * 100) / 100,
    };
  }, [liveData, calcBudget, calcMetal, calcTaxMode, makingChargePct]);

  // Handle Simulator Query
  const handleSendChat = (presetText?: string) => {
    const textToSend = presetText || chatInput;
    if (!textToSend.trim() || chatLoading) return;

    const newMsgs = [...chatMessages, { role: "user" as const, text: textToSend }];
    setChatMessages(newMsgs);
    if (!presetText) setChatInput("");
    setChatLoading(true);

    setTimeout(() => {
      const lower = textToSend.toLowerCase();
      let botReply = "";

      if (
        lower.includes("2026") ||
        lower.includes("peak") ||
        lower.includes("high") ||
        lower.includes("low") ||
        lower.includes("shock") ||
        lower.includes("achanak") ||
        lower.includes("gira") ||
        lower.includes("badha")
      ) {
        const y26 = historyData?.yearly_2026;
        const gExt = y26?.extremes?.gold_24k;
        const gLive = liveData?.metals?.gold_24k;
        const dPct = gLive?.change_1d_pct;
        const pctNote = dPct !== undefined && dPct !== null ? `${dPct > 0 ? "+" : ""}${dPct.toFixed(2)}% (1D)` : "steady";
        botReply = `Namaste! 2026 Gold 24K snapshot (${y26?.metadata?.end_date || "2026-12-10"}): Live rate ${formatINR(gLive?.price_inr)} [${pctNote}, ${gLive?.shock_status || "NORMAL"}]. 2026 Highest Close ${formatINR(gExt?.peak_close?.price_inr)} (${gExt?.peak_close?.date}) aur Lowest Close ${formatINR(gExt?.trough_close?.price_inr)} (${gExt?.trough_close?.date}) raha hai.`;
      } else if (lower.includes("18k") || lower.includes("18 carat") || lower.includes("750")) {
        const p = liveData ? liveData.metals.gold_18k.price_inr : 98604.29;
        const ma15 = liveData ? liveData.metals.gold_18k.ma15 : 97123.33;
        botReply = `Namaste! Aaj 18K (750 hallmarked) jewelry gold ka bhav ${formatINR(p)} prati 10 gram hai. Pichle 15 dino ke average (${formatINR(ma15)}) se current comparison darj hai.`;
      } else if (lower.includes("22k") || lower.includes("22 carat") || lower.includes("916")) {
        const p = liveData ? liveData.metals.gold_22k.price_inr : 120516.35;
        const ma15 = liveData ? liveData.metals.gold_22k.ma15 : 118706.29;
        botReply = `Namaste! Aaj 22K (916 hallmarked) gold ka bhav ${formatINR(p)} prati 10 gram hai. Pichle 15 dino ke average (${formatINR(ma15)}) se current comparison darj hai.`;
      } else if (lower.includes("sone") || lower.includes("gold") || lower.includes("bhav") || lower.includes("rate")) {
        const p = liveData ? liveData.metals.gold_24k.price_inr : 131472.38;
        const ma15 = liveData ? liveData.metals.gold_24k.ma15 : 129497.77;
        botReply = `Namaste! Aaj 24K gold ka bhav ${formatINR(p)} prati 10 gram hai. Pichle 15 dino ke average (${formatINR(ma15)}) se current comparison darj hai.`;
      } else if (lower.includes("chandi") || lower.includes("silver")) {
        const p = liveData ? liveData.metals.silver.price_inr : 1559.35;
        botReply = `Namaste! Aaj chandi ka bhav ${formatINR(p)} prati 10 gram hai (lagbhag ${formatINR(p * 100)} prati kilogram).`;
      } else if (lower.includes("khareed") || lower.includes("buy") || lower.includes("bech") || lower.includes("chahiye")) {
        botReply = `Namaste! Sona khareedna ya bechna aapka apna niji faisla hai. Main koi financial advisor nahi hoon. Main aapko sirf taaza bhav aur pichle dino ka factual hisaab bata sakta hoon, taaki aap sahi jaankaari ke saath faisla le sakein.`;
      } else if (lower.includes("50,000") || lower.includes("kitna") || lower.includes("budget")) {
        const g = calcResults.grams;
        const activeMetalLabel =
          calcMetal === "gold_24k"
            ? "24K sona"
            : calcMetal === "gold_22k"
            ? "22K sona"
            : calcMetal === "gold_18k"
            ? "18K sona"
            : "chandi";
          makingChargePct > 0
            ? (botReply = `Namaste! ₹${calcBudget.toLocaleString("en-IN")} mein (${makingChargePct}% making charge samet) aapko lagbhag ${g} gram ${activeMetalLabel} mil sakta hai (making ${formatINR(calcResults.making)} + 3% GST samet).`)
            : (botReply = `Namaste! ₹${calcBudget.toLocaleString("en-IN")} mein aapko lagbhag ${g} gram ${activeMetalLabel} mil sakta hai (taxes milakar). Yeh pure landed cost ka anumaan hai.`);
      } else {
        botReply = `Namaste! Aap mujhse sona ya chandi ke taaza bhav, 2026 highs/lows, 1D shocks, ya budget ke hisaab se quantity ke baare mein pooch sakte hain.`;
      }

      setChatMessages([
        ...newMsgs,
        {
          role: "bot",
          text: botReply,
          disclaimer: true,
        },
      ]);
      setChatLoading(false);
    }, 600);
  };

  // Handle Setting an Alert via API
  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setAlertResponse({
        ok: false,
        error: "You are currently offline. Viewing saved rates works offline, while saving alerts requires internet connectivity.",
      });
      return;
    }
    setAlertLoading(true);
    setAlertResponse(null);
    try {
      const res = await fetch("/api/alerts/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: alertChatId,
          preferred_metal: alertMetal,
          target_price_inr: Number(alertTargetPrice),
          shock_alerts_enabled: shockAlertsEnabled,
          custom_shock_pct: customShockPct ? Number(customShockPct) : null,
          otp_code: alertOtpCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      setAlertResponse(data);
    } catch (err: any) {
      setAlertResponse({ ok: false, error: err.message || "Failed to connect to alert engine." });
    } finally {
      setAlertLoading(false);
    }
  };

  // Deterministic Hindi Voice Script (24K, 22K, 18K Gold + Silver + MA15 context + RULE-012 disclaimer)
  const elderVoiceScript = useMemo(() => {
    const g24Val = Math.round(liveData?.metals?.gold_24k?.price_inr || 131262).toLocaleString("en-IN");
    const g22Val = Math.round(liveData?.metals?.gold_22k?.price_inr || 120324).toLocaleString("en-IN");
    const g18Val = Math.round(liveData?.metals?.gold_18k?.price_inr || 98447).toLocaleString("en-IN");
    const s10Val = Math.round(liveData?.metals?.silver?.price_inr || 1518).toLocaleString("en-IN");
    const sKgVal = Math.round((liveData?.metals?.silver?.price_inr || 1518) * 100).toLocaleString("en-IN");
    const ma15 = liveData?.metals?.gold_24k?.ma15;
    const maText = ma15
      ? ` यह पिछले 15 दिन के औसत ${(Math.round(ma15)).toLocaleString("en-IN")} रुपये से ${(liveData?.metals?.gold_24k?.price_inr || 0) < ma15 ? "थोड़ा कम" : "थोड़ा ज्यादा"} है।`
      : "";
    const offlinePrefix = !isOnline || usingCachedRates ? "ऑफलाइन मोड: यह पिछली बार ऑनलाइन सेव किए गए भाव हैं। " : "";
    return `नमस्ते! मैं औरम एआई हूँ। ${offlinePrefix}ताजा अनुमानित भाव: 24 कैरेट सोना ${g24Val} रुपये प्रति 10 ग्राम, 22 कैरेट सोना ${g22Val} रुपये, 18 कैरेट सोना ${g18Val} रुपये, और चांदी ${s10Val} रुपये प्रति 10 ग्राम या ${sKgVal} रुपये प्रति किलो है।${maText} यह अनुमानित कीमत है, स्थानीय दुकानदार से अलग हो सकती है, यह सलाह नहीं है।`;
  }, [liveData, isOnline, usingCachedRates]);

  const stopAllAudio = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
  };

  const speakViaBrowserSpeech = (scriptText: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setIsPlayingAudio(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scriptText);
    const voices = window.speechSynthesis.getVoices();
    const hindiVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith("hi") && /swara|google|lekha/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
    if (hindiVoice) utterance.voice = hindiVoice;
    utterance.lang = "hi-IN";
    utterance.rate = 0.88; // Clearer, slower pace for elders
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);
    setVoiceEngineLabel(hindiVoice ? `OS Hindi Voice (${hindiVoice.name.split(" ")[0]})` : "OS Offline Hindi Voice");
    setIsPlayingAudio(true);
    window.speechSynthesis.speak(utterance);
  };

  // Dual-Engine One-Tap Elder Voice Playback: cached Studio SwaraNeural MP3 (if synced within ₹250) -> OS hi-IN fallback
  const handlePlayVoicePreview = async () => {
    if (typeof window === "undefined") return;
    if (isPlayingAudio) {
      stopAllAudio();
      return;
    }

    setShowVoiceTranscript(true);
    setIsPlayingAudio(true);

    try {
      const metaRes = await fetch("/audio/briefing_meta.json").catch(() => null);
      if (metaRes && metaRes.ok) {
        const meta = await metaRes.json();
        const currentG24 = liveData?.metals?.gold_24k?.price_inr || 0;
        const delta = Math.abs(currentG24 - Number(meta.gold_24k_inr || 0));
        if (delta <= 250) {
          const audio = audioPlayerRef.current || new Audio("/audio/daily_briefing.mp3");
          audioPlayerRef.current = audio;
          audio.onended = () => setIsPlayingAudio(false);
          audio.onerror = () => speakViaBrowserSpeech(elderVoiceScript);
          setVoiceEngineLabel("SwaraNeural Studio Hindi Voice (Offline Ready)");
          await audio.play();
          return;
        }
      }
    } catch {
      // Fall back cleanly per RULE-011
    }

    speakViaBrowserSpeech(elderVoiceScript);
  };

  // Render SVG Chart Points
  const chartPoints = useMemo(() => {
    if (!historyData || !historyData.chart_series || historyData.chart_series.length === 0) return null;
    const series = historyData.chart_series;

    const prices = series.map((s) => s.price_inr);
    const ma7s = series.map((s) => s.ma7 || s.price_inr);
    const ma15s = series.map((s) => s.ma15 || s.price_inr);
    const ma30s = series.map((s) => s.ma30 || s.price_inr);

    const allValues = [...prices, ...ma7s, ...ma15s, ...ma30s];
    const minVal = Math.min(...allValues) * 0.995;
    const maxVal = Math.max(...allValues) * 1.005;
    const range = maxVal - minVal || 1;

    const width = 800;
    const height = 260;
    const stepX = width / (series.length - 1);

    const toY = (v: number) => height - ((v - minVal) / range) * (height - 40) - 20;

    const pricePath = series
      .map((s, i) => `${i === 0 ? "M" : "L"} ${i * stepX} ${toY(s.price_inr)}`)
      .join(" ");

    const ma7Path = series
      .map((s, i) => `${i === 0 ? "M" : "L"} ${i * stepX} ${toY(s.ma7 || s.price_inr)}`)
      .join(" ");

    const ma15Path = series
      .map((s, i) => `${i === 0 ? "M" : "L"} ${i * stepX} ${toY(s.ma15 || s.price_inr)}`)
      .join(" ");

    const ma30Path = series
      .map((s, i) => `${i === 0 ? "M" : "L"} ${i * stepX} ${toY(s.ma30 || s.price_inr)}`)
      .join(" ");

    const areaPath = `${pricePath} L ${width} ${height} L 0 ${height} Z`;

    return { width, height, pricePath, ma7Path, ma15Path, ma30Path, areaPath, minVal, maxVal, series };
  }, [historyData]);

  // Selected ML model benchmark stats
  const activeModelStats: ModelBenchmarkMetric = useMemo(() => {
    const defaultStats: Record<string, ModelBenchmarkMetric> = {
      naive_majority: {
        name: "Naive Majority Class Baseline",
        accuracy_pct: 54.76,
        precision_pct: 54.76,
        recall_pct: 100.0,
        brier_score: 0.4524,
        worst_fold_accuracy_pct: 28.57,
        status: "BENCHMARK_ANCHOR",
      },
      regularized_logistic: {
        name: "ElasticNet / L2 Regularized Logistic",
        accuracy_pct: 42.86,
        precision_pct: 55.41,
        recall_pct: 58.76,
        brier_score: 0.3584,
        worst_fold_accuracy_pct: 28.57,
        status: "FAILED_EDGE (-11.90%)",
      },
      random_forest: {
        name: "Random Forest (100 Trees, Depth 6)",
        accuracy_pct: 47.96,
        precision_pct: 61.07,
        recall_pct: 73.3,
        brier_score: 0.2861,
        worst_fold_accuracy_pct: 28.57,
        status: "FAILED_EDGE (-6.80%)",
      },
      hist_gradient_boosting: {
        name: "HistGradientBoosting (LightGBM type)",
        accuracy_pct: 41.84,
        precision_pct: 56.71,
        recall_pct: 61.58,
        brier_score: 0.3845,
        worst_fold_accuracy_pct: 30.95,
        status: "FAILED_EDGE (-12.92%)",
      },
    };

    if (historyData?.backtest?.multi_model_benchmark) {
      return historyData.backtest.multi_model_benchmark[selectedModel] || defaultStats[selectedModel];
    }
    return defaultStats[selectedModel];
  }, [historyData, selectedModel]);

  const resolveExGst = (m?: MetalData) => {
    if (!m) return { exGst: 0, estCity: 0 };
    const exGst = m.ex_gst_price_inr ?? Math.round(((m.price_inr / 1.18) * 1.15) * 100) / 100;
    const estCity = m.est_city_ex_gst_inr ?? Math.round(exGst * 1.015 * 100) / 100;
    return { exGst, estCity };
  };

  const renderParityLine = (m?: MetalData, isSilver = false) => {
    if (!m) return null;
    const { exGst, estCity } = resolveExGst(m);
    if (isSilver) {
      return (
        <div className="ticker-parity-pill" title="Compare Ex-GST MCX wholesale (1.15x) vs ~1.5% city dealer spread (no 3% GST)">
          <span>{t.exGstLabel}: {formatINR(exGst)}/10g</span>
          <span>{t.estCityLabel}: ~{formatINR(estCity)}/10g</span>
        </div>
      );
    }
    return (
      <div className="ticker-parity-pill" title="Ex-GST MCX Wholesale (1.15x Duty Only) vs Est. Domestic City Portal Ex-GST (+~1.5%)">
        <span>{t.exGstLabel}: {formatINR(exGst)}</span>
        <span>{t.estCityLabel}: ~{formatINR(estCity)}</span>
      </div>
    );
  };

  const renderShockBadge = (metal?: MetalData) => {
    if (!metal) return null;
    const pct = metal.change_1d_pct;
    const status = metal.shock_status || "NORMAL";
    const pctLabel = pct !== undefined && pct !== null ? `${pct > 0 ? "+" : ""}${pct.toFixed(2)}% (1D)` : "1D Sync";
    return (
      <div className="ticker-shock-row">
        <span className={`shock-badge ${status === "SURGE" ? "surge" : status === "DROP" ? "drop" : "steady"}`}>
          {status === "SURGE" ? t.shockSurge : status === "DROP" ? t.shockDrop : t.shockSteady}
        </span>
        <span className={`ma-dev-tag ${(pct ?? 0) >= 0 ? "below" : "above"}`}>
          {pctLabel}
        </span>
      </div>
    );
  };

  const studioDeltaRs = studioBriefingMeta?.gold_24k_inr
    ? Math.abs((liveData?.metals?.gold_24k?.price_inr || 0) - Number(studioBriefingMeta.gold_24k_inr))
    : 0;
  const voiceFreshnessBadge =
    hasMounted && studioBriefingMeta?.fetched_at && studioDeltaRs <= 250
      ? `${t.studioSyncLabel}: ${new Date(studioBriefingMeta.fetched_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
      : t.liveSpeechLabel;

  return (
    <div className={`app-container ${elderMode ? "elder-mode" : ""}`}>
      {/* Top Navigation */}
      <nav className="navbar">
        <a href="/" className="brand">
          <div className="brand-icon">Au</div>
          <div className="brand-info">
            <h1>
              Aurum AI <span className="brand-badge">औरम एआई</span>
            </h1>
            <p>{t.brandTagline}</p>
          </div>
        </a>

        <div className="nav-links">
          <button
            type="button"
            id="btn-lang-toggle"
            className={`lang-toggle-pill ${uiLang === "hi" ? "active" : ""}`}
            onClick={toggleUiLang}
            title={t.langToggleTitle}
          >
            {t.langToggleBtn}
          </button>
          <button
            type="button"
            id="btn-elder-mode"
            className={`elder-toggle-pill ${elderMode ? "active" : ""}`}
            onClick={toggleElderMode}
            title="Switch between Elder Simple View and Full Quant View"
          >
            {elderMode ? t.elderBtnActive : t.elderBtnInactive}
          </button>
          <a href="#market-2026" className="nav-link">{t.navCycles}</a>
          <a href="#calculator" className="nav-link">{t.navCalc}</a>
          <a href="#alerts" className="nav-link">{t.navAlerts}</a>
          <a href="#analytics" className="nav-link">{t.navAnalytics}</a>
          <a href="#ml-lab" className="nav-link">{t.navMlLab}</a>
          <a
            href="https://t.me/Aurum_AI_Family_Bot"
            target="_blank"
            rel="noopener noreferrer"
            className="nav-btn-tg"
            id="btn-telegram-live"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.52 2.77-1.18 3.35-1.38 3.73-1.39.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
            </svg>
            {t.navTelegram}
          </a>
        </div>
      </nav>

      {/* Offline Honesty & Last-Saved Rates Notice */}
      {(!isOnline || usingCachedRates) && (
        <div className="offline-honesty-banner" id="offline-status-banner" role="status">
          <div>
            <strong>{!isOnline ? "📡 Offline Mode Active:" : "📦 Offline Cached Vault:"}</strong>{" "}
            Showing last synced rates
            {lastOfflineSyncAt ? ` (${new Date(lastOfflineSyncAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })})` : ""}.{" "}
            Hearing Hindi voice rates &amp; affordability math works offline; live updates resume automatically when online.
          </div>
          {isOnline && (
            <button type="button" className="sync-refresh-btn" onClick={() => loadAllData(true)}>
              ⟳ Refresh Online Now
            </button>
          )}
        </div>
      )}

      {/* iOS Safari / Manual Home-Screen Install Instructions */}
      {showIosGuide && (
        <div className="ios-install-guide" role="region" aria-label="Install Shortcut Guide">
          <div>
            <strong>📲 Home Screen App Installation:</strong>{" "}
            {isIosSafari
              ? "In Safari, tap Share (□↑) at bottom bar → 'Add to Home Screen' for 1-tap access."
              : "In Chrome, click the Install icon (⊕) in the address bar or menu → 'Install Aurum AI' to launch offline anytime."}
          </div>
          <button type="button" className="sync-refresh-btn" onClick={() => setShowIosGuide(false)}>
            Dismiss
          </button>
        </div>
      )}

      {/* Telemetry Status Bar */}
      <section className="telemetry-bar" aria-label="System Status Telemetry">
        <div className="telemetry-item">
          <span className="telemetry-dot" style={!isOnline ? { background: "var(--gold-bright)" } : undefined} />
          <span>{t.telemetryPulse} <strong className="telemetry-val">{!isOnline ? t.telemetryPulseOffline : liveData?.market_pulse?.status_label || "Autonomous Steady Tracking"}</strong></span>
        </div>
        <div className="telemetry-item">
          <span>{t.telemetryAuto} <strong className="telemetry-val">{t.telemetryAutoVal}</strong></span>
        </div>
        <div className="telemetry-item">
          <span>{t.telemetryFormula} <strong className="telemetry-val">{t.telemetryFormulaVal}</strong></span>
        </div>
        <div className="telemetry-item">
          <span>{t.telemetrySynced} <strong className="telemetry-val">{hasMounted ? new Date(lastOfflineSyncAt || liveData?.metals?.gold_24k?.fetched_at || liveData?.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "--:--"} {isOnline ? `(${liveData?.market_pulse?.stale_self_heal_minutes || 15}m Self-Heal)` : "(Cached Offline)"}</strong></span>
        </div>
        <div className="telemetry-item">
          <button
            type="button"
            id="btn-manual-refresh"
            className="sync-refresh-btn"
            onClick={() => loadAllData(true)}
            disabled={isRefreshing || !isOnline}
          >
            {isRefreshing ? t.syncBtnBusy : isOnline ? t.syncBtnIdle : t.syncBtnOffline}
          </button>
        </div>
      </section>

      {/* Hero Title */}
      <header className="hero-header">
        <div className="hero-subtitle">{t.heroSub}</div>
        <h2 className="hero-title">
          {t.heroTitlePrefix}<span>{t.heroTitleAccent}</span>
        </h2>
        <p className="hero-desc">{t.heroDesc}</p>
      </header>

      {/* Prominent One-Tap Elder Voice Briefing Bar (Works Online & Offline) */}
      <section className="elder-voice-hero-card" id="elder-voice-bar" aria-label="One-Tap Hindi Voice Briefing">
        <div className="elder-voice-hero-row">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--gold-primary)", marginBottom: 4 }}>
              {t.elderBarKicker} • {voiceEngineLabel} • {voiceFreshnessBadge}
            </div>
            <h3 style={{ fontFamily: "var(--font-heading)", fontSize: "clamp(18px, 2.2vw, 22px)", color: "var(--text-main)", marginBottom: 4 }}>
              {t.elderBarHeading}
            </h3>
            <p style={{ fontSize: 13.5, color: "var(--text-muted)" }}>
              24K ({formatINR(liveData?.metals?.gold_24k?.price_inr)}) • 22K ({formatINR(liveData?.metals?.gold_22k?.price_inr)}) • 18K ({formatINR(liveData?.metals?.gold_18k?.price_inr)}) • {t.metals.short_silver} ({formatINR((liveData?.metals?.silver?.price_inr || 0) * 100)}/kg)
            </p>
          </div>

          <div className="elder-control-strip">
            <button
              type="button"
              id="btn-elder-voice-hero"
              className={`elder-voice-cta-btn ${isPlayingAudio ? "playing" : ""}`}
              onClick={handlePlayVoicePreview}
            >
              {isPlayingAudio ? t.voiceStopBtn : t.voiceListenBtn}
            </button>
            <button
              type="button"
              className="sync-refresh-btn"
              style={{ padding: "10px 14px", fontSize: 12 }}
              onClick={() => setShowVoiceTranscript(!showVoiceTranscript)}
            >
              {showVoiceTranscript ? t.voiceHideBtn : t.voiceReadBtn}
            </button>
            {!isStandalonePwa && (
              <button
                type="button"
                id="btn-install-pwa"
                className="pwa-install-pill"
                onClick={handleInstallPwaClick}
              >
                {t.installPwaBtn}
              </button>
            )}
          </div>
        </div>

        {showVoiceTranscript && (
          <div className="elder-transcript-box" aria-live="polite">
            <strong style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--gold-primary)", marginBottom: 4 }}>
              Spoken Hindi Summary (Auto-Synced Script):
            </strong>
            {elderVoiceScript}
          </div>
        )}
      </section>

      {/* Main Grid */}
      <div className="dashboard-grid">
        {/* Top Ticker 1: 24K Gold */}
        <div className="card ticker-card" id="card-gold-24k">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.metals.gold_24k_title}</h3>
              <p>{t.metals.gold_24k_sub}</p>
            </div>
            <span className="brand-badge">{t.per10g}</span>
          </div>

          <div className="ticker-price-hero">
            {loading ? "Loading..." : formatINR(liveData?.metals.gold_24k.price_inr)}
          </div>
          <div className="ticker-subtext">
            <span>{t.perGram}: {formatINR(liveData?.metals.gold_24k.price_per_gram)}</span>
            <span>•</span>
            <span>{t.taxInclusive}</span>
          </div>
          {renderParityLine(liveData?.metals.gold_24k)}
          {renderShockBadge(liveData?.metals.gold_24k)}

          <div className="ma-meters">
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma7}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_24k.ma7)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_24k.dev_ma7 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_24k.dev_ma7 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_24k.dev_ma7 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma15}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_24k.ma15)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_24k.dev_ma15 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_24k.dev_ma15 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_24k.dev_ma15 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma30}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_24k.ma30)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_24k.dev_ma30 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_24k.dev_ma30 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_24k.dev_ma30 || 0}%
              </span>
            </div>
          </div>
        </div>

        {/* Top Ticker 2: 22K Gold */}
        <div className="card ticker-card" id="card-gold-22k">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.metals.gold_22k_title}</h3>
              <p>{t.metals.gold_22k_sub}</p>
            </div>
            <span className="brand-badge">{t.per10g}</span>
          </div>

          <div className="ticker-price-hero">
            {loading ? "Loading..." : formatINR(liveData?.metals.gold_22k.price_inr)}
          </div>
          <div className="ticker-subtext">
            <span>{t.perGram}: {formatINR(liveData?.metals.gold_22k.price_per_gram)}</span>
            <span>•</span>
            <span>{t.factor22k}</span>
          </div>
          {renderParityLine(liveData?.metals.gold_22k)}
          {renderShockBadge(liveData?.metals.gold_22k)}

          <div className="ma-meters">
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma7}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_22k.ma7)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_22k.dev_ma7 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_22k.dev_ma7 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_22k.dev_ma7 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma15}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_22k.ma15)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_22k.dev_ma15 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_22k.dev_ma15 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_22k.dev_ma15 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma30}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_22k.ma30)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_22k.dev_ma30 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_22k.dev_ma30 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_22k.dev_ma30 || 0}%
              </span>
            </div>
          </div>
        </div>

        {/* Top Ticker 3: 18K Gold */}
        <div className="card ticker-card" id="card-gold-18k">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.metals.gold_18k_title}</h3>
              <p>{t.metals.gold_18k_sub}</p>
            </div>
            <span className="brand-badge">{t.per10g}</span>
          </div>

          <div className="ticker-price-hero">
            {loading ? "Loading..." : formatINR(liveData?.metals.gold_18k.price_inr)}
          </div>
          <div className="ticker-subtext">
            <span>{t.perGram}: {formatINR(liveData?.metals.gold_18k.price_per_gram)}</span>
            <span>•</span>
            <span>{t.factor18k}</span>
          </div>
          {renderParityLine(liveData?.metals.gold_18k)}
          {renderShockBadge(liveData?.metals.gold_18k)}

          <div className="ma-meters">
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma7}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_18k.ma7)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_18k.dev_ma7 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_18k.dev_ma7 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_18k.dev_ma7 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma15}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_18k.ma15)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_18k.dev_ma15 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_18k.dev_ma15 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_18k.dev_ma15 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma30}</span>
              <span className="ma-val">{formatINR(liveData?.metals.gold_18k.ma30)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.gold_18k.dev_ma30 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.gold_18k.dev_ma30 || 0) > 0 ? "+" : ""}
                {liveData?.metals.gold_18k.dev_ma30 || 0}%
              </span>
            </div>
          </div>
        </div>

        {/* Top Ticker 4: Fine Silver */}
        <div className="card ticker-card" id="card-silver">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.metals.silver_title}</h3>
              <p>{t.metals.silver_sub}</p>
            </div>
            <span className="brand-badge">{t.per10g}</span>
          </div>

          <div className="ticker-price-hero">
            {loading ? "Loading..." : formatINR(liveData?.metals.silver.price_inr)}
          </div>
          <div className="ticker-subtext">
            <span>{t.perKg}: {formatINR(liveData?.metals.silver.price_per_kg)}</span>
            <span>•</span>
            <span>{t.landedInr}</span>
          </div>
          {renderParityLine(liveData?.metals.silver, true)}
          {renderShockBadge(liveData?.metals.silver)}

          <div className="ma-meters">
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma7}</span>
              <span className="ma-val">{formatINR(liveData?.metals.silver.ma7)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.silver.dev_ma7 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.silver.dev_ma7 || 0) > 0 ? "+" : ""}
                {liveData?.metals.silver.dev_ma7 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma15}</span>
              <span className="ma-val">{formatINR(liveData?.metals.silver.ma15)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.silver.dev_ma15 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.silver.dev_ma15 || 0) > 0 ? "+" : ""}
                {liveData?.metals.silver.dev_ma15 || 0}%
              </span>
            </div>
            <div className="ma-meter-row">
              <span className="ma-label">{t.ma30}</span>
              <span className="ma-val">{formatINR(liveData?.metals.silver.ma30)}</span>
              <span className={`ma-dev-tag ${(liveData?.metals.silver.dev_ma30 || 0) < 0 ? "below" : "above"}`}>
                {(liveData?.metals.silver.dev_ma30 || 0) > 0 ? "+" : ""}
                {liveData?.metals.silver.dev_ma30 || 0}%
              </span>
            </div>
          </div>
        </div>

        {/* Main Historical Chart (8 cols) */}
        <div className="card main-chart-card" id="analytics">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.chartTitle}</h3>
              <p>{t.chartSub}</p>
            </div>
            <div className="chart-controls">
              <button
                className={`chart-btn ${showMA7 ? "active" : ""}`}
                onClick={() => setShowMA7(!showMA7)}
              >
                MA7 (Gold)
              </button>
              <button
                className={`chart-btn ${showMA15 ? "active" : ""}`}
                onClick={() => setShowMA15(!showMA15)}
              >
                MA15 (Cyan)
              </button>
              <button
                className={`chart-btn ${showMA30 ? "active" : ""}`}
                onClick={() => setShowMA30(!showMA30)}
              >
                MA30 (Purple)
              </button>
            </div>
          </div>

          <div className="chart-svg-container">
            {chartPoints ? (
              <svg viewBox={`0 0 ${chartPoints.width} ${chartPoints.height}`} preserveAspectRatio="none" style={{ width: "100%", height: "100%" }}>
                <defs>
                  <linearGradient id="chartGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path d={chartPoints.areaPath} fill="url(#chartGradient)" />
                {showMA30 && (
                  <path d={chartPoints.ma30Path} fill="none" stroke="#A855F7" strokeWidth="1.5" strokeDasharray="4 4" />
                )}
                {showMA15 && (
                  <path d={chartPoints.ma15Path} fill="none" stroke="#06B6D4" strokeWidth="2" />
                )}
                {showMA7 && (
                  <path d={chartPoints.ma7Path} fill="none" stroke="#F59E0B" strokeWidth="2" />
                )}
                <path d={chartPoints.pricePath} fill="none" stroke="#D4AF37" strokeWidth="3" />
              </svg>
            ) : (
              <p style={{ color: "var(--text-muted)", textAlign: "center", paddingTop: 80 }}>Loading chart analytics...</p>
            )}
          </div>
        </div>

        {/* Deterministic Affordability Calculator (4 cols) */}
        <div className="card calculator-card" id="calculator">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.calcTitle}</h3>
              <p>{t.calcSub}</p>
            </div>
            <span className="brand-badge">{t.calcBadge}</span>
          </div>

          <div className="calc-field">
            <label htmlFor="budget-input">{t.calcBudgetLabel}</label>
            <div className="calc-input-wrapper">
              <span className="calc-prefix">₹</span>
              <input
                id="budget-input"
                type="number"
                step="5000"
                className="calc-input"
                value={calcBudget}
                onChange={(e) => setCalcBudget(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="calc-field">
            <label>{t.calcMetalLabel}</label>
            <div className="metal-selector-grid">
              <button
                type="button"
                className={`chart-btn ${calcMetal === "gold_24k" ? "active" : ""}`}
                onClick={() => setCalcMetal("gold_24k")}
              >
                {t.metals.short_24k}
              </button>
              <button
                type="button"
                className={`chart-btn ${calcMetal === "gold_22k" ? "active" : ""}`}
                onClick={() => setCalcMetal("gold_22k")}
              >
                {t.metals.short_22k}
              </button>
              <button
                type="button"
                className={`chart-btn ${calcMetal === "gold_18k" ? "active" : ""}`}
                onClick={() => setCalcMetal("gold_18k")}
              >
                {t.metals.short_18k}
              </button>
              <button
                type="button"
                className={`chart-btn ${calcMetal === "silver" ? "active" : ""}`}
                onClick={() => setCalcMetal("silver")}
              >
                {t.metals.short_silver}
              </button>
            </div>
          </div>

          <div className="calc-field">
            <label>{t.calcTaxModeLabel}</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              <button
                type="button"
                id="btn-calc-tax-inc"
                className={`chart-btn ${calcTaxMode === "tax_inclusive" ? "active" : ""}`}
                onClick={() => setCalcTaxMode("tax_inclusive")}
              >
                {t.calcTaxModeInc}
              </button>
              <button
                type="button"
                id="btn-calc-ex-gst"
                className={`chart-btn ${calcTaxMode === "ex_gst" ? "active" : ""}`}
                onClick={() => setCalcTaxMode("ex_gst")}
              >
                {t.calcTaxModeExGst}
              </button>
            </div>
          </div>

          <div className="calc-field">
            <label htmlFor="making-charge-input">{t.calcMakingLabel}</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
              {[0, 8, 12, 18].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className={`chart-btn ${makingChargePct === pct ? "active" : ""}`}
                  style={{ padding: "8px 4px", fontSize: 12 }}
                  onClick={() => setMakingChargePct(pct)}
                >
                  {pct === 0 ? "0% Coin" : `${pct}%`}
                </button>
              ))}
              <input
                id="making-charge-input"
                type="number"
                min="0"
                max="35"
                step="0.5"
                className="chat-input-field"
                style={{ padding: "6px 8px", textAlign: "center", fontSize: 12 }}
                value={makingChargePct}
                onChange={(e) => setMakingChargePct(Math.min(35, Math.max(0, Number(e.target.value) || 0)))}
                title="Custom making charge percentage (0-35%)"
              />
            </div>
          </div>

          {/* Unit Conversion Results */}
          <div className="calc-units-grid">
            <div className="unit-box">
              <h4>{t.calcUnitGrams}</h4>
              <div className="unit-value">{calcResults.grams} g</div>
            </div>
            <div className="unit-box">
              <h4>{t.calcUnitTolas}</h4>
              <div className="unit-value">{calcResults.tolas} Tola</div>
            </div>
            <div className="unit-box">
              <h4>{t.calcUnitPavans}</h4>
              <div className="unit-value">{calcResults.pavans} Pav</div>
            </div>
            <div className="unit-box">
              <h4>{t.calcUnitOunces}</h4>
              <div className="unit-value">{calcResults.ounces} oz</div>
            </div>
          </div>

          {/* Landed Cost Breakdown */}
          <div className="tax-breakdown-box">
            <div className="tax-row">
              <span>{t.calcPureMetal}</span>
              <span>{formatINR(calcResults.base)}</span>
            </div>
            <div className="tax-row">
              <span>{t.calcDuty}</span>
              <span>{formatINR(calcResults.duty)}</span>
            </div>
            {makingChargePct > 0 && (
              <div className="tax-row">
                <span>{t.calcMaking} ({makingChargePct}%):</span>
                <span>{formatINR(calcResults.making)}</span>
              </div>
            )}
            <div className="tax-row">
              <span>{calcTaxMode === "ex_gst" ? t.calcGstExempt : t.calcGst}</span>
              <span>{formatINR(calcResults.gst)}</span>
            </div>
            <div className="tax-row total">
              <span>
                {calcTaxMode === "ex_gst"
                  ? t.calcTotalExGst
                  : makingChargePct > 0
                  ? t.calcTotalRetail
                  : t.calcTotalLanded}
              </span>
              <span>{formatINR(calcBudget)}</span>
            </div>
          </div>
        </div>

        {/* 2026 Bullion Supercycle Observatory & Recent Rises / Drops (12 cols) */}
        <Market2026Observatory
          data={historyData.yearly_2026 || (initialYearly2026 as Yearly2026Data)}
          formatINR={formatINR}
          lang={uiLang}
        />

        {/* Machine Learning Lab & Multi-Model Benchmark Suite (12 cols) */}
        <div className="card ml-lab-card" id="ml-lab">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.mlLabTitle}</h3>
              <p>{t.mlLabSub}</p>
            </div>
            <span className="brand-badge" style={{ borderColor: "rgba(239, 68, 68, 0.4)", color: "#F87171" }}>
              Gated Invariant
            </span>
          </div>

          {/* Strict Gating Banner */}
          <div className="gating-banner">
            <span className="gating-badge">NEGATIVE RESULT HONORED</span>
            <div className="gating-text">
              <strong>RULE-016 Gating Invariant Active:</strong> Aurum AI strictly forbids deploying price prediction models that fail to demonstrate an out-of-sample edge &gt; 3.0% over baseline. Evaluated across 4 model families over {historyData?.backtest?.total_folds || 7} walk-forward folds through {historyData?.yearly_2026?.metadata?.end_date || "2026-12-10"}, the best candidate ({activeModelStats.name}) achieved <strong>{activeModelStats.accuracy_pct}%</strong> out-of-sample accuracy, failing to beat the <strong>{historyData?.backtest?.metrics?.naive_majority_baseline || 54.76}%</strong> naive baseline (best edge: {historyData?.backtest?.metrics?.statistical_edge ?? -6.8}%). Per engineering invariants, the prediction engine remains completely silent on future price direction.
            </div>
          </div>

          {/* Model Selector Tabs */}
          <div className="model-tab-bar">
            <button
              className={`model-tab-btn ${selectedModel === "naive_majority" ? "active" : ""}`}
              onClick={() => setSelectedModel("naive_majority")}
            >
              1. Naive Baseline ({historyData?.backtest?.multi_model_benchmark?.naive_majority?.accuracy_pct ?? 54.76}%)
            </button>
            <button
              className={`model-tab-btn ${selectedModel === "regularized_logistic" ? "active" : ""}`}
              onClick={() => setSelectedModel("regularized_logistic")}
            >
              2. Regularized Logistic ({historyData?.backtest?.multi_model_benchmark?.regularized_logistic?.accuracy_pct ?? 42.86}%)
            </button>
            <button
              className={`model-tab-btn ${selectedModel === "random_forest" ? "active" : ""}`}
              onClick={() => setSelectedModel("random_forest")}
            >
              3. Random Forest ({historyData?.backtest?.multi_model_benchmark?.random_forest?.accuracy_pct ?? 47.96}%)
            </button>
            <button
              className={`model-tab-btn ${selectedModel === "hist_gradient_boosting" ? "active" : ""}`}
              onClick={() => setSelectedModel("hist_gradient_boosting")}
            >
              4. HistGradientBoosting ({historyData?.backtest?.multi_model_benchmark?.hist_gradient_boosting?.accuracy_pct ?? 41.84}%)
            </button>
          </div>

          {/* 4 Strip Metrics for Selected Model */}
          <div className="ml-metrics-strip">
            <div className="ml-stat-card">
              <div className="label">Evaluated Architecture</div>
              <div className="val" style={{ fontSize: 16 }}>{activeModelStats.name}</div>
              <div className="sub">7 Rolling Walk-Forward Folds</div>
            </div>
            <div className="ml-stat-card">
              <div className="label">Out-of-Sample Accuracy</div>
              <div className="val">{activeModelStats.accuracy_pct}%</div>
              <div className="sub">Precision: {activeModelStats.precision_pct}% • Recall: {activeModelStats.recall_pct}%</div>
            </div>
            <div className="ml-stat-card">
              <div className="label">Brier Score (Loss)</div>
              <div className="val">{activeModelStats.brier_score}</div>
              <div className="sub">Worst Fold: {activeModelStats.worst_fold_accuracy_pct}%</div>
            </div>
            <div className="ml-stat-card">
              <div className="label">Empirical Edge vs Baseline</div>
              <div className="val" style={{ color: "var(--ruby)" }}>
                {Math.round((activeModelStats.accuracy_pct - 56.12) * 100) / 100}%
              </div>
              <div className="sub">Status: {activeModelStats.status}</div>
            </div>
          </div>

          {/* Econometric Stationarity & ADF Tests Table */}
          <div style={{ marginTop: 24 }}>
            <h4 style={{ fontFamily: "var(--font-heading)", fontSize: 15, marginBottom: 8, color: "var(--gold-light)" }}>
              Econometric Stationarity Diagnostics (Augmented Dickey-Fuller Tests):
            </h4>
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Time Series Feature</th>
                    <th>ADF t-Statistic</th>
                    <th>p-Value Range</th>
                    <th>Stationarity Verdict</th>
                    <th>Econometric Implication</th>
                  </tr>
                </thead>
                <tbody>
                  {historyData?.eda?.stationarity_tests?.map((st, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600 }}>{st.series}</td>
                      <td style={{ fontFamily: "var(--font-mono)" }}>{st.t_stat}</td>
                      <td>{st.p_value_desc}</td>
                      <td>
                        <span className={`status-badge ${st.is_stationary ? "pass" : "fail"}`}>
                          {st.is_stationary ? "Stationary (I(0))" : "Non-Stationary (I(1))"}
                        </span>
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>{st.verdict}</td>
                    </tr>
                  )) || (
                    <>
                      <tr>
                        <td>Raw Gold Landed Price (INR)</td>
                        <td>-1.593</td>
                        <td>&gt; 0.10</td>
                        <td><span className="status-badge fail">Non-Stationary</span></td>
                        <td>Unit root present; direct price forecasting produces spurious regressions.</td>
                      </tr>
                      <tr>
                        <td>Daily Log Returns</td>
                        <td>-25.692</td>
                        <td>&lt; 0.001</td>
                        <td><span className="status-badge pass">Stationary</span></td>
                        <td>Mean-reverting; essential transformation for ML features.</td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Predictive Correlation Drivers */}
          <div style={{ marginTop: 24 }}>
            <h4 style={{ fontFamily: "var(--font-heading)", fontSize: 15, marginBottom: 10, color: "var(--gold-light)" }}>
              Cross-Asset Exploratory Data Analysis (EDA) Insights &amp; 5-Day Target Correlations:
            </h4>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
              {historyData?.eda.insights.map((ins, i) => (
                <div key={i} style={{ padding: 12, background: "rgba(8,10,15,0.4)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontSize: 13, color: "var(--text-muted)" }}>
                  💡 {ins}
                </div>
              ))}
              <div style={{ padding: 12, background: "rgba(8,10,15,0.4)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontSize: 13, color: "var(--text-muted)" }}>
                📊 <strong>Fat-Tailed Risk:</strong> Return distribution exhibits excess kurtosis of {historyData?.eda?.distribution?.kurtosis?.toFixed(2) ?? "5.14"} (negative skew {historyData?.eda?.distribution?.skewness?.toFixed(3) ?? "-0.961"}), proving gold returns have heavy tails with violent discontinuous shocks like Jan 30 (-11.03%) and Dec 4 (-2.48%).
              </div>
            </div>
          </div>
        </div>

        {/* Live Target Alert Console & Trigger Simulator (span 6) */}
        <div className="card alert-config-card" id="alerts">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.alertsTitle}</h3>
              <p>{t.alertsSub}</p>
            </div>
            <span className="brand-badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--emerald)", borderColor: "rgba(16, 185, 129, 0.3)" }}>
              Supabase + VAPID Push
            </span>
          </div>

          <form onSubmit={handleCreateAlert} style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 6 }}>
            <div className="calc-field">
              <label>{t.alertsWatchMetal}</label>
              <div className="metal-selector-grid">
                <button
                  type="button"
                  className={`chart-btn ${alertMetal === "gold_24k" ? "active" : ""}`}
                  onClick={() => {
                    setAlertMetal("gold_24k");
                    setAlertTargetPrice(125000);
                  }}
                >
                  {t.metals.short_24k}
                </button>
                <button
                  type="button"
                  className={`chart-btn ${alertMetal === "gold_22k" ? "active" : ""}`}
                  onClick={() => {
                    setAlertMetal("gold_22k");
                    setAlertTargetPrice(115000);
                  }}
                >
                  {t.metals.short_22k}
                </button>
                <button
                  type="button"
                  className={`chart-btn ${alertMetal === "gold_18k" ? "active" : ""}`}
                  onClick={() => {
                    setAlertMetal("gold_18k");
                    setAlertTargetPrice(94000);
                  }}
                >
                  {t.metals.short_18k}
                </button>
                <button
                  type="button"
                  className={`chart-btn ${alertMetal === "silver" ? "active" : ""}`}
                  onClick={() => {
                    setAlertMetal("silver");
                    setAlertTargetPrice(1500);
                  }}
                >
                  {t.metals.short_silver}
                </button>
              </div>
            </div>

            <div className="calc-field">
              <label htmlFor="alert-target-input">{t.alertsTargetLabel}</label>
              <div className="calc-input-wrapper">
                <span className="calc-prefix">₹</span>
                <input
                  id="alert-target-input"
                  type="number"
                  step="100"
                  className="calc-input"
                  value={alertTargetPrice}
                  onChange={(e) => setAlertTargetPrice(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="calc-field">
                <label htmlFor="alert-chat-input">{t.alertsChatIdLabel}</label>
                <input
                  id="alert-chat-input"
                  type="text"
                  className="chat-input-field"
                  value={alertChatId}
                  onChange={(e) => setAlertChatId(e.target.value)}
                  placeholder="e.g. 87654321"
                  required
                />
              </div>
              <div className="calc-field">
                <label htmlFor="alert-otp-input">{t.alertsOtpLabel}</label>
                <input
                  id="alert-otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="chat-input-field"
                  value={alertOtpCode}
                  onChange={(e) => setAlertOtpCode(e.target.value)}
                  placeholder="Optional 6-digit OTP"
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="calc-field">
                <label htmlFor="alert-shock-toggle">{t.alertsShockToggleLabel}</label>
                <button
                  id="alert-shock-toggle"
                  type="button"
                  className={`chart-btn ${shockAlertsEnabled ? "active" : ""}`}
                  style={{ width: "100%", padding: "10px 12px" }}
                  onClick={() => setShockAlertsEnabled(!shockAlertsEnabled)}
                >
                  {shockAlertsEnabled ? t.alertsShockOn : t.alertsShockOff}
                </button>
              </div>
              <div className="calc-field">
                <label htmlFor="alert-shock-pct">{t.alertsThresholdLabel}</label>
                <input
                  id="alert-shock-pct"
                  type="number"
                  min="0.5"
                  max="15.0"
                  step="0.25"
                  className="chat-input-field"
                  value={customShockPct}
                  onChange={(e) => setCustomShockPct(e.target.value)}
                  disabled={!shockAlertsEnabled}
                  placeholder="1.5"
                />
              </div>
            </div>

            <button type="submit" className="chat-send-btn" style={{ padding: "12px", width: "100%" }} disabled={alertLoading || !isOnline}>
              {!isOnline
                ? t.alertsSubmitOffline
                : alertLoading
                ? t.alertsSubmitBusy
                : t.alertsSubmitBtn}
            </button>
          </form>

          {alertResponse && (
            <div style={{ marginTop: 14, padding: 14, background: alertResponse.ok ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)", border: `1px solid ${alertResponse.ok ? "var(--emerald)" : "var(--ruby)"}`, borderRadius: "var(--radius-md)" }}>
              <div style={{ fontWeight: 700, color: alertResponse.ok ? "var(--emerald)" : "var(--ruby)", marginBottom: 4 }}>
                {alertResponse.ok ? "✓ Alert Registered Successfully" : "✗ Registration Error"}
              </div>
              <p style={{ fontSize: 13, color: "var(--text-main)" }}>{alertResponse.message || alertResponse.error}</p>
              {alertResponse.alert_config && (
                <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
                  <div>Metal: <strong>{alertResponse.alert_config.metal}</strong> • Target: <strong>{formatINR(alertResponse.alert_config.target_price_inr)}</strong> • Shock Radar: <strong>{alertResponse.alert_config.shock_alerts_enabled ? `±${alertResponse.alert_config.custom_shock_pct ?? 1.5}% Active` : "Muted"}</strong></div>
                  <div>Current Market: <strong>{formatINR(alertResponse.alert_config.current_market_price)}</strong> • Status: <strong style={{ color: alertResponse.alert_config.is_triggered_now ? "var(--ruby)" : "var(--emerald)" }}>{alertResponse.alert_config.status}</strong> ({alertResponse.alert_config.mode})</div>
                  <div>Cooldown Policy: <em>{alertResponse.alert_config.state_machine}</em></div>
                </div>
              )}
            </div>
          )}

          {/* Phone Lock-Screen PWA Push Alerts (Zero Telegram Needed) */}
          <div className="push-alert-panel" id="pwa-push-panel">
            <div className="push-alert-header">
              <div>
                <h4 style={{ fontSize: 14, color: "var(--text-main)", marginBottom: 2 }}>{t.pushBoxTitle}</h4>
                <p style={{ fontSize: 12, color: "var(--text-muted)" }}>{t.pushBoxSub}</p>
              </div>
              {pushSubscribed && (
                <span className="brand-badge" style={{ background: "rgba(16, 185, 129, 0.18)", color: "var(--emerald)", borderColor: "rgba(16, 185, 129, 0.4)" }}>
                  {t.pushEnabledBadge}
                </span>
              )}
            </div>

            {pushSupported ? (
              <div className="push-alert-actions">
                <button
                  type="button"
                  id="btn-enable-web-push"
                  className="pwa-install-pill"
                  onClick={handleEnableOrUpdatePush}
                  disabled={pushBusy || !isOnline || !pushVapidPublicKey}
                >
                  {pushBusy ? "..." : pushSubscribed ? t.pushUpdateBtn : t.pushEnableBtn}
                </button>
                {pushSubscribed && (
                  <button
                    type="button"
                    id="btn-disable-web-push"
                    className="sync-refresh-btn"
                    onClick={handleDisablePush}
                    disabled={pushBusy}
                  >
                    {t.pushDisableBtn}
                  </button>
                )}
              </div>
            ) : (
              <p style={{ fontSize: 12, color: "var(--text-muted)" }}>{t.pushUnsupportedMsg}</p>
            )}

            {pushFeedback && (
              <p style={{ fontSize: 12, color: pushFeedback.ok ? "var(--emerald)" : "var(--ruby)" }}>
                {pushFeedback.msg}
              </p>
            )}
          </div>
        </div>

        {/* Landed Bullion Arbitrage & Customs Breakdown (span 6) */}
        <div className="card arbitrage-card">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.arbitrageTitle}</h3>
              <p>{t.arbitrageSub}</p>
            </div>
            <span className="brand-badge">{t.arbitrageBadge}</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 4 }}>
            <p style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.5 }}>{t.arbitrageIntro}</p>

            <div className="tax-breakdown-box">
              <div className="tax-row">
                <span>1. International COMEX Spot (Per Troy Oz):</span>
                <span style={{ fontFamily: "var(--font-mono)" }}>
                  ${(
                    liveData?.spot_reference?.gold_usd_oz ??
                    liveData?.metals?.gold_24k?.price_usd ??
                    3698.9
                  ).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="tax-row">
                <span>2. USD to INR Reference Rate:</span>
                <span style={{ fontFamily: "var(--font-mono)" }}>
                  ₹{(
                    liveData?.spot_reference?.fx_rate_inr ??
                    liveData?.metals?.gold_24k?.fx_rate ??
                    92.0125
                  ).toFixed(2)} / USD
                </span>
              </div>
              <div className="tax-row">
                <span>3. Pure Unrefined Bullion CIF (Per 10g):</span>
                <span>{formatINR((liveData ? liveData.metals.gold_24k.price_inr : 129119.69) / 1.18)}</span>
              </div>
              <div className="tax-row">
                <span>4. Indian Customs Import Duty (15%):</span>
                <span style={{ color: "var(--gold-bright)" }}>
                  + {formatINR(((liveData ? liveData.metals.gold_24k.price_inr : 129119.69) / 1.18) * 0.15)}
                </span>
              </div>
              <div className="tax-row" style={{ color: "var(--text-main)", fontWeight: 600 }}>
                <span>Ex-GST Wholesale MCX Parity (1.15x Duty Only):</span>
                <span style={{ fontFamily: "var(--font-mono)" }}>
                  {formatINR(resolveExGst(liveData?.metals.gold_24k).exGst || 125836.99)}
                </span>
              </div>
              <div className="tax-row" style={{ color: "var(--silver-muted)", fontSize: 11.5 }}>
                <span>Est. City Retail Ex-GST (~+1.5% Dealer Spread):</span>
                <span style={{ fontFamily: "var(--font-mono)" }}>
                  ~{formatINR(resolveExGst(liveData?.metals.gold_24k).estCity || 127724.54)}
                </span>
              </div>
              <div className="tax-row">
                <span>5. Physical Bullion GST (3%):</span>
                <span style={{ color: "var(--gold-bright)" }}>
                  + {formatINR(((liveData ? liveData.metals.gold_24k.price_inr : 129119.69) / 1.18) * 0.03)}
                </span>
              </div>
              <div className="tax-row total">
                <span>Domestic Landed Tax-Inclusive 24K (1.18x):</span>
                <span style={{ color: "var(--gold-light)" }}>
                  {formatINR(liveData ? liveData.metals.gold_24k.price_inr : 129119.69)}
                </span>
              </div>
              <div className="tax-row" style={{ fontSize: 12, color: "var(--text-muted)", borderTop: "1px dashed var(--border-subtle)", paddingTop: 6, marginTop: 4 }}>
                <span>Derived Hallmarked Benchmarks (22K 916 / 18K 750):</span>
                <span style={{ fontFamily: "var(--font-mono)" }}>
                  {formatINR(liveData ? liveData.metals.gold_22k.price_inr : 118359.72)} / {formatINR(liveData ? liveData.metals.gold_18k.price_inr : 96839.77)}
                </span>
              </div>
            </div>

            <div className="audio-preview-box">
              <div>
                <h4 style={{ fontSize: 14, color: "var(--gold-light)", marginBottom: 2 }}>
                  Hindi Voice Companion Briefing
                </h4>
                <p style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Edge-TTS <code>hi-IN-SwaraNeural</code> synthesized preview
                </p>
              </div>
              <button
                type="button"
                className="audio-play-btn"
                onClick={handlePlayVoicePreview}
                title="Listen to Hindi voice briefing"
                aria-label="Listen to Hindi voice briefing"
                id="btn-play-voice-demo"
              >
                {isPlayingAudio ? "⏸" : "▶"}
              </button>
            </div>
          </div>
        </div>

        {/* AI Voice & Agent Simulator (6 cols) */}
        <div className="card sandbox-card" id="chat-sandbox">
          <div className="card-header">
            <div className="card-title-group">
              <h3>{t.sandboxTitle}</h3>
              <p>{t.sandboxSub}</p>
            </div>
            <span className="brand-badge">Gemini 3.8 Flash</span>
          </div>

          <div className="chat-simulator-box" aria-live="polite">
            {chatMessages.map((msg, idx) => (
              <div key={idx} className={`chat-bubble ${msg.role}`}>
                <div>{msg.text}</div>
                {msg.disclaimer && (
                  <span className="disclaimer-tag">
                    Yeh anumaanit keemat hai — sthaniya dukaandaar se alag ho sakti hai. Yeh salaah nahi hai.
                  </span>
                )}
              </div>
            ))}
            {chatLoading && (
              <div className="chat-bubble bot" style={{ opacity: 0.6 }}>
                <em>Aurum AI is computing live market context...</em>
              </div>
            )}
          </div>

          {/* Quick preset chips */}
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 10, marginBottom: 10 }}>
            <button className="chart-btn" onClick={() => handleSendChat("Aaj sone ka kya bhav hai?")}>
              Aaj 24K rate?
            </button>
            <button className="chart-btn" onClick={() => handleSendChat("Aaj 18k gold ka kya bhav hai?")}>
              18K gold rate?
            </button>
            <button className="chart-btn" onClick={() => handleSendChat("50,000 rupaye mein kitna sona aayega?")}>
              ₹50,000 mein sona?
            </button>
            <button className="chart-btn" onClick={() => handleSendChat("2026 gold high low aur aaj 1D shock batao")}>
              2026 High/Low &amp; Shock
            </button>
            <button className="chart-btn" onClick={() => handleSendChat("Kya mujhe aaj sona khareedna chahiye?")}>
              Should I buy today? (Test)
            </button>
          </div>

          <form
            className="chat-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
          >
            <input
              type="text"
              className="chat-input-field"
              placeholder="Poochiye: 'Aaj sone ka rate kya chal raha hai?'"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
            />
            <button type="submit" className="chat-send-btn">Send</button>
          </form>
        </div>

        {/* Live Telegram Bridge & Alerts Monitor (6 cols) */}
        <div className="card alerts-console-card">
          <div className="card-header">
            <div className="card-title-group">
              <h3>Automated Telegram Companion Bridge</h3>
              <p>Connected via Webhook with 48h Anti-Spam State Machine</p>
            </div>
            <span className="brand-badge" style={{ background: "rgba(16, 185, 129, 0.15)", color: "var(--emerald)", borderColor: "rgba(16, 185, 129, 0.3)" }}>
              Active 24/7
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 4 }}>
            <div style={{ padding: 14, background: "rgba(8,10,15,0.4)", borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)" }}>
              <h4 style={{ fontSize: 13, color: "var(--gold-light)", marginBottom: 6 }}>Voice Synthesis Engine:</h4>
              <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Edge-TTS (<strong>hi-IN-SwaraNeural</strong>) + FFmpeg libopus (<strong>48,000 Hz Mono</strong>) containerized into native OGG voice bubbles for Telegram clients.
              </p>
            </div>

            <div style={{ padding: 14, background: "rgba(8,10,15,0.4)", borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)" }}>
              <h4 style={{ fontSize: 13, color: "var(--gold-light)", marginBottom: 6 }}>Alert Trigger Rules:</h4>
              <ul style={{ fontSize: 13, color: "var(--text-muted)", paddingLeft: 18, lineHeight: 1.6 }}>
                <li><strong>Target Hit:</strong> Fires when market price reaches user target, then enters 48h cooldown.</li>
                <li><strong>MA Deviation:</strong> Fires if price drops more than 1.5% below the 15-day moving average.</li>
                <li><strong>Bidirectional Shocks &amp; Tap UX:</strong> Alerts all users on ±1.5% Gold / ±2.5% Silver 1D swings, inline tap buttons, <code>/web_link</code> OTP sync, plus ephemeral Voice STT.</li>
              </ul>
            </div>

            <a
              href="https://t.me/Aurum_AI_Family_Bot"
              target="_blank"
              rel="noopener noreferrer"
              className="nav-btn-tg"
              style={{ justifyContent: "center", padding: 14, marginTop: 6 }}
            >
              Open Telegram Voice Bot (@Aurum_AI_Family_Bot)
            </a>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="app-footer">
        <div className="footer-glow-aura" />
        
        {/* Interactive Project Story & Author's Journal Card */}
        <div className="footer-story-card">
          <div className="footer-story-info">
            <div className="footer-story-icon">📜</div>
            <div className="footer-story-text">
              <h4>{t.footerChronicleTitle}</h4>
              <p>
                An engineering memoir &amp; econometric whitepaper by Lead AI/ML Engineer Harsh Kumar Gupta. Experience the full story from a kitchen table household dilemma to 781-day cross-asset econometrics, full-year 2026 supercycle analysis, and the physical bullion friction invariant.
              </p>
            </div>
          </div>
          <div className="footer-story-btn-group">
            <button
              type="button"
              className="footer-story-popup-btn"
              onClick={() => setIsJournalOpen(true)}
              id="btn-open-journal-popup"
            >
              <span>{t.footerStoryPopupBtn}</span>
            </button>
            <a
              href="/journal"
              className="footer-story-page-link"
              title="Open dedicated standalone story page"
              id="link-journal-standalone-page"
            >
              <span>{t.footerStoryPageBtn}</span>
            </a>
          </div>
        </div>

        <div className="footer-top-grid">
          {/* Brand Identity & Mission */}
          <div className="footer-brand-col">
            <div className="footer-brand-title">
              <span className="aurum-symbol">Au</span>
              <span className="aurum-text-gold-silver">Aurum AI</span>
              <span className="aurum-hindi-badge">औरम एआई</span>
            </div>
            <p className="footer-brand-desc">
              India&apos;s First Zero-Directive Bullion Intelligence Platform &amp; Native Spoken Hindi Voice Companion. Combining pure deterministic landed arithmetic with rigorous econometric machine learning gating.
            </p>
          </div>

          {/* Connect & Professional Profiles */}
          <div className="footer-connect-col">
            <h4 className="footer-section-title">Connect &amp; Developer Network</h4>
            <div className="footer-social-links">
              <a
                href="https://in.linkedin.com/in/harshkumarg"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-badge linkedin-badge"
                id="link-linkedin-profile"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9h2.77v8.37H6.46v-8.37M7.84 6.2a1.62 1.62 0 1 0 0 3.24 1.62 1.62 0 0 0 0-3.24z"/>
                </svg>
                <span>LinkedIn • Harsh Kumar Gupta</span>
              </a>

              <a
                href="https://github.com/HarshkumarG007"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-badge github-badge"
                id="link-github-profile"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
                </svg>
                <span>GitHub • HarshkumarG007</span>
              </a>

              <a
                href="https://t.me/Aurum_AI_Family_Bot"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-badge telegram-badge"
                id="link-telegram-bot"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.52 2.77-1.18 3.35-1.38 3.73-1.39.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
                </svg>
                <span>Telegram Voice Companion</span>
              </a>
            </div>
          </div>
        </div>

        {/* Regulatory & Stat Disclosure */}
        <div className="footer-disclaimer-box">
          <div className="footer-disclaimer-icon">⚠️</div>
          <div className="footer-disclaimer-text">
            <strong>Mandatory Statutory Disclosure (SEBI &amp; Indian Bullion Norms):</strong> Aurum AI provides mathematical estimates computed strictly from international COMEX quotes, USD/INR currency exchange rates, Indian Customs Import Duty (10% BCD + 5% AIDC = 15%), and 3% Precious Metals GST. Physical retail jeweler quotes, hallmark certification charges, and local making charges may vary. Aurum AI strictly enforces <strong>RULE-003</strong> and never provides financial advice, price targets, or directive buy/sell instructions under any circumstances.
          </div>
        </div>

        {/* Bottom Attribution Line */}
        <div className="footer-bottom-bar">
          <div className="footer-attribution">
            <span>&copy; CC AurumAI 2026 All Rights Reserved</span>
            <span className="footer-divider">•</span>
            <span className="footer-creator-text">
              Crafted with <span className="pulsing-heart">❤️</span> by{" "}
              <a
                href="https://in.linkedin.com/in/harshkumarg"
                target="_blank"
                rel="noopener noreferrer"
                className="creator-name-link"
              >
                Harsh Kumar Gupta
              </a>
              , AI/ML Engineer
            </span>
          </div>

          <div className="footer-meta-links">
            <span className="footer-version-tag">Release v3.7 (EN/हिंदी Toggle, VAPID Push Alerts &amp; Ex-GST Parity)</span>
            <a
              href="https://github.com/HarshkumarG007/AurumAI"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-repo-link"
            >
              GitHub Repository ↗
            </a>
          </div>
        </div>
      </footer>

      {/* Vintage Parchment Journal Pop-up Modal with Deep Blur Backdrop */}
      {isJournalOpen && (
        <div
          className="vintage-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsJournalOpen(false);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-label="The Chronicle of Aurum AI Journal Manuscript"
        >
          <div className="vintage-modal-container">
            <JournalManuscript onClose={() => setIsJournalOpen(false)} isModal={true} />
          </div>
        </div>
      )}
      {/* Sticky Mobile Elder Voice Bar (1-Tap Thumb Accessible < 768px) */}
      <div className="mobile-elder-dock" id="mobile-voice-dock" role="region" aria-label="Quick Voice Companion Dock">
        <button
          type="button"
          id="btn-mobile-voice"
          className={`elder-voice-cta-btn ${isPlayingAudio ? "playing" : ""}`}
          onClick={handlePlayVoicePreview}
        >
          {isPlayingAudio ? t.mobileVoicePlaying : t.mobileVoiceIdle}
        </button>
        <button
          type="button"
          className={`lang-toggle-pill ${uiLang === "hi" ? "active" : ""}`}
          onClick={toggleUiLang}
          aria-label="Toggle Language English or Hindi"
        >
          {uiLang === "hi" ? "EN" : "हिंदी"}
        </button>
        <button
          type="button"
          className={`elder-toggle-pill ${elderMode ? "active" : ""}`}
          onClick={toggleElderMode}
          aria-label="Toggle Simple Elder View"
        >
          {elderMode ? t.mobileElderOn : t.mobileElderOff}
        </button>
      </div>
    </div>
  );
}
