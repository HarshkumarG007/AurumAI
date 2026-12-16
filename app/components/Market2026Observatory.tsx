"use client";

import React, { useMemo, useState } from "react";

export interface ExtremePoint {
  date: string;
  price_inr: number;
  spot_usd: number;
  fx_rate: number;
}

export interface MonthlyCycleItem {
  month_key: string;
  month_label: string;
  regime: string;
  catalyst: string;
  gold_close_inr: number;
  gold_22k_close_inr?: number;
  gold_18k_close_inr?: number;
  gold_high_inr: number;
  gold_low_inr: number;
  gold_close_usd: number;
  gold_high_usd: number;
  gold_low_usd: number;
  gold_change_pct: number;
  silver_close_1kg_inr: number;
  silver_high_1kg_inr: number;
  silver_low_1kg_inr: number;
  silver_close_usd: number;
  silver_change_pct: number;
}

export interface DayMoverItem {
  date: string;
  change_pct: number;
  gold_24k_inr: number;
  gold_22k_inr?: number;
  gold_18k_inr?: number;
  gold_usd: number;
  silver_1kg_inr: number;
  silver_usd: number;
}

export interface RecentSessionItem {
  date: string;
  gold_24k_inr: number;
  gold_22k_inr?: number;
  gold_18k_inr?: number;
  gold_usd: number;
  gold_1d_pct: number;
  silver_1kg_inr: number;
  silver_usd: number;
  silver_1d_pct: number;
  fx_rate: number;
}

export interface RecentCatalystItem {
  date: string;
  title: string;
  detail: string;
  type: string;
}

export interface FullYearSeriesPoint {
  date: string;
  gold_24k_inr: number;
  gold_22k_inr?: number;
  gold_18k_inr?: number;
  silver_1kg_inr: number;
  gold_usd: number;
  silver_usd: number;
}

export interface SuddenShockItem {
  date: string;
  asset: string;
  direction: "rise" | "drop";
  severity: string;
  gold_1d_pct: number;
  silver_1d_pct: number;
  gold_24k_inr: number;
  silver_1kg_inr: number;
  gold_usd: number;
  silver_usd: number;
}

export interface MarketRegimeInfo {
  latest_date: string;
  gold_1d_pct: number;
  silver_1d_pct: number;
  gold_7d_pct: number;
  silver_7d_pct: number;
  gold_shock_state: "SURGE" | "DROP" | "NORMAL";
  silver_shock_state: "SURGE" | "DROP" | "NORMAL";
  regime_label: string;
  thresholds?: {
    gold_1d_pct: number;
    silver_1d_pct: number;
  };
  total_sudden_rises_2026: number;
  total_sudden_drops_2026: number;
  total_shocks_2026: number;
}

export interface Yearly2026Data {
  metadata: {
    year: number;
    start_date: string;
    end_date: string;
    trading_days: number;
    latest_gold_24k_inr: number;
    latest_gold_22k_inr: number;
    latest_gold_18k_inr?: number;
    latest_silver_10g_inr: number;
    latest_silver_1kg_inr: number;
    latest_gold_usd: number;
    latest_silver_usd: number;
    latest_fx_rate: number;
    ytd_gold_pct: number;
    ytd_silver_pct: number;
  };
  market_regime?: MarketRegimeInfo;
  extremes: {
    gold_24k: {
      peak_close: ExtremePoint;
      peak_intraday: ExtremePoint;
      trough_close: ExtremePoint;
      trough_intraday: ExtremePoint;
      peak_to_trough_close_drop_pct: number;
      peak_to_trough_intraday_drop_pct: number;
      drawdown_from_peak_close_pct: number;
      recovery_from_trough_close_pct: number;
      recovery_from_trough_intraday_pct: number;
    };
    gold_22k: {
      peak_close_inr: number;
      peak_intraday_inr: number;
      trough_close_inr: number;
      trough_intraday_inr: number;
    };
    gold_18k?: {
      peak_close_inr: number;
      peak_intraday_inr: number;
      trough_close_inr: number;
      trough_intraday_inr: number;
    };
    silver_1kg: {
      peak_close: ExtremePoint;
      peak_intraday: ExtremePoint;
      trough_close: ExtremePoint;
      trough_intraday: ExtremePoint;
      peak_to_trough_close_drop_pct: number;
      peak_to_trough_intraday_drop_pct: number;
      drawdown_from_peak_close_pct: number;
      recovery_from_trough_close_pct: number;
    };
  };
  monthly_timeline: MonthlyCycleItem[];
  top_single_day_drops_gold: DayMoverItem[];
  top_single_day_rises_gold: DayMoverItem[];
  top_single_day_drops_silver: DayMoverItem[];
  top_single_day_rises_silver: DayMoverItem[];
  recent_rises_and_drops: RecentSessionItem[];
  sudden_shocks_2026?: SuddenShockItem[];
  recent_catalysts: RecentCatalystItem[];
  full_year_series: FullYearSeriesPoint[];
}

interface Market2026ObservatoryProps {
  data: Yearly2026Data;
  formatINR: (val: number | undefined | null) => string;
  lang?: "en" | "hi";
}

export default function Market2026Observatory({ data, formatINR, lang = "en" }: Market2026ObservatoryProps) {
  const [metalView, setMetalView] = useState<"gold_24k" | "gold_22k" | "gold_18k" | "silver_1kg">("gold_24k");
  const [activeTab, setActiveTab] = useState<"recent" | "extremes" | "monthly">("recent");
  const [sessionFilter, setSessionFilter] = useState<"recent15" | "shocks">("recent15");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const isSilver = metalView === "silver_1kg";
  const isGold = !isSilver;
  const meta = data.metadata;
  const gExt = data.extremes.gold_24k;
  const sExt = data.extremes.silver_1kg;

  const activeLabel =
    metalView === "gold_24k"
      ? "24K Gold (99.9% / 10g)"
      : metalView === "gold_22k"
      ? "22K Gold (916 / 10g)"
      : metalView === "gold_18k"
      ? "18K Gold (750 / 10g)"
      : "999 Silver (1 kg)";

  const goldScale = metalView === "gold_22k" ? 22 / 24 : metalView === "gold_18k" ? 18 / 24 : 1;

  const activeExt = useMemo(() => {
    if (isSilver) return sExt;
    if (metalView === "gold_24k") return gExt;
    const sub = metalView === "gold_22k" ? data.extremes.gold_22k : data.extremes.gold_18k;
    return {
      peak_close: {
        ...gExt.peak_close,
        price_inr: sub?.peak_close_inr ?? Math.round(gExt.peak_close.price_inr * goldScale * 100) / 100,
      },
      peak_intraday: {
        ...gExt.peak_intraday,
        price_inr: sub?.peak_intraday_inr ?? Math.round(gExt.peak_intraday.price_inr * goldScale * 100) / 100,
      },
      trough_close: {
        ...gExt.trough_close,
        price_inr: sub?.trough_close_inr ?? Math.round(gExt.trough_close.price_inr * goldScale * 100) / 100,
      },
      trough_intraday: {
        ...gExt.trough_intraday,
        price_inr: sub?.trough_intraday_inr ?? Math.round(gExt.trough_intraday.price_inr * goldScale * 100) / 100,
      },
      peak_to_trough_close_drop_pct: gExt.peak_to_trough_close_drop_pct,
      peak_to_trough_intraday_drop_pct: gExt.peak_to_trough_intraday_drop_pct,
      drawdown_from_peak_close_pct: gExt.drawdown_from_peak_close_pct,
      recovery_from_trough_close_pct: gExt.recovery_from_trough_close_pct,
      recovery_from_trough_intraday_pct: gExt.recovery_from_trough_intraday_pct,
    };
  }, [isSilver, metalView, goldScale, gExt, sExt, data.extremes.gold_22k, data.extremes.gold_18k]);

  const activeLatest =
    metalView === "silver_1kg"
      ? meta.latest_silver_1kg_inr
      : metalView === "gold_22k"
      ? meta.latest_gold_22k_inr
      : metalView === "gold_18k"
      ? meta.latest_gold_18k_inr ?? Math.round(meta.latest_gold_24k_inr * 0.75 * 100) / 100
      : meta.latest_gold_24k_inr;

  const activeLatestUsd = isGold ? meta.latest_gold_usd : meta.latest_silver_usd;
  const activeYtdPct = isGold ? meta.ytd_gold_pct : meta.ytd_silver_pct;

  const getPointInr = (p: FullYearSeriesPoint) => {
    if (metalView === "silver_1kg") return p.silver_1kg_inr;
    if (metalView === "gold_22k") return p.gold_22k_inr ?? Math.round(p.gold_24k_inr * (22 / 24) * 100) / 100;
    if (metalView === "gold_18k") return p.gold_18k_inr ?? Math.round(p.gold_24k_inr * (18 / 24) * 100) / 100;
    return p.gold_24k_inr;
  };

  // Build SVG path for full 2026 trajectory
  const chartGeometry = useMemo(() => {
    const pts = data.full_year_series || [];
    if (pts.length < 2) return null;

    const vals = pts.map((p) => {
      if (metalView === "silver_1kg") return p.silver_1kg_inr;
      if (metalView === "gold_22k") return p.gold_22k_inr ?? Math.round(p.gold_24k_inr * (22 / 24) * 100) / 100;
      if (metalView === "gold_18k") return p.gold_18k_inr ?? Math.round(p.gold_24k_inr * (18 / 24) * 100) / 100;
      return p.gold_24k_inr;
    });
    const minVal = Math.min(...vals) * 0.96;
    const maxVal = Math.max(...vals) * 1.04;
    const range = maxVal - minVal || 1;

    const width = 920;
    const height = 278;
    const padX = 18;
    const padY = 30;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;
    const stepX = innerW / (pts.length - 1);

    const toX = (i: number) => padX + i * stepX;
    const toY = (v: number) => height - padY - ((v - minVal) / range) * innerH;

    const linePath = vals
      .map((val, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(val).toFixed(1)}`)
      .join(" ");

    const areaPath = `${linePath} L ${toX(pts.length - 1).toFixed(1)} ${height - padY} L ${padX} ${height - padY} Z`;

    const peakVal = activeExt.peak_close.price_inr;
    const troughVal = activeExt.trough_close.price_inr;
    const peakY = toY(peakVal);
    const troughY = toY(troughVal);

    // Locate notable points for visual annotations
    const peakIdx = pts.findIndex((p) => p.date === activeExt.peak_close.date);
    const troughIdx = pts.findIndex((p) => p.date === activeExt.trough_close.date);
    const junCrashIdx = pts.findIndex((p) => p.date === "2026-06-05");
    const lastIdx = pts.length - 1;

    const markers = [
      peakIdx >= 0 ? { idx: peakIdx, label: "ATH Peak", color: "#F59E0B" } : null,
      junCrashIdx >= 0 ? { idx: junCrashIdx, label: "Jun NFP", color: "#94A3B8" } : null,
      troughIdx >= 0 ? { idx: troughIdx, label: "2026 Low", color: "#EF4444" } : null,
      { idx: lastIdx, label: meta.end_date.slice(5), color: "#10B981" },
    ].filter(Boolean) as Array<{ idx: number; label: string; color: string }>;

    return { width, height, padX, padY, linePath, areaPath, peakY, troughY, toX, toY, pts, vals, markers, minVal, maxVal };
  }, [data.full_year_series, metalView, activeExt]);

  const hoveredPoint = hoverIdx !== null && chartGeometry ? chartGeometry.pts[hoverIdx] : null;
  const topDrops = isGold ? data.top_single_day_drops_gold : data.top_single_day_drops_silver;
  const topRises = isGold ? data.top_single_day_rises_gold : data.top_single_day_rises_silver;

  return (
    <section className="card yearly-2026-card" id="market-2026" aria-label="2026 Full-Year Bullion Rises, Drops and Extremes">
      {/* Header & Asset Toggle */}
      <div className="card-header">
        <div className="card-title-group">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h3>
              {lang === "hi"
                ? "2026 बुुलियन सुपरसाइकल: उच्चतम, न्यूनतम और अचानक झटके"
                : "2026 Bullion Supercycle: Rises, Drops, Peaks & Troughs"}
            </h3>
            <span className="brand-badge" style={{ background: "rgba(212, 175, 55, 0.16)", borderColor: "var(--gold-primary)", color: "var(--gold-light)" }}>
              {lang === "hi" ? `पूरा 2026 डेटा (${meta.trading_days} दिन)` : `Full-Year 2026 Audit (${meta.trading_days} Sessions)`}
            </span>
          </div>
          <p>
            {lang === "hi"
              ? `${meta.start_date} से ${meta.end_date} तक 24K, 22K, 18K सोना और चांदी का प्रमाणित भारतीय इतिहास (1.18× टैक्स सहित)`
              : `Verified COMEX & Indian Landed (1.18×) Market History for 24K, 22K, 18K Gold & Silver from ${meta.start_date} through ${meta.end_date}`}
          </p>
        </div>

        <div className="chart-controls">
          <button
            type="button"
            className={`chart-btn ${metalView === "gold_24k" ? "active" : ""}`}
            onClick={() => {
              setMetalView("gold_24k");
              setHoverIdx(null);
            }}
            id="btn-2026-gold"
          >
            24K Gold (10g)
          </button>
          <button
            type="button"
            className={`chart-btn ${metalView === "gold_22k" ? "active" : ""}`}
            onClick={() => {
              setMetalView("gold_22k");
              setHoverIdx(null);
            }}
            id="btn-2026-gold-22k"
          >
            22K Gold (10g)
          </button>
          <button
            type="button"
            className={`chart-btn ${metalView === "gold_18k" ? "active" : ""}`}
            onClick={() => {
              setMetalView("gold_18k");
              setHoverIdx(null);
            }}
            id="btn-2026-gold-18k"
          >
            18K Gold (10g)
          </button>
          <button
            type="button"
            className={`chart-btn ${metalView === "silver_1kg" ? "active" : ""}`}
            onClick={() => {
              setMetalView("silver_1kg");
              setHoverIdx(null);
            }}
            id="btn-2026-silver"
          >
            999 Silver (1 kg)
          </button>
        </div>
      </div>

      {/* Top 4 Extremes Cards (Top-Most Peak, Lower-Most Trough, Peak-to-Trough Crash, Dec 4 Recovery/Status) */}
      <div className="extremes-2026-grid">
        <div className="extreme-stat-card peak-card">
          <div className="extreme-badge peak">2026 TOP-MOST PEAK (ATH)</div>
          <div className="extreme-val">{formatINR(activeExt.peak_intraday.price_inr)}</div>
          <div className="extreme-sub">
            <strong>Intraday High:</strong> ${activeExt.peak_intraday.spot_usd.toLocaleString("en-US")}/oz ({activeExt.peak_intraday.date})
          </div>
          <div className="extreme-detail">
            Peak Daily Close: {formatINR(activeExt.peak_close.price_inr)} (${activeExt.peak_close.spot_usd.toLocaleString("en-US")}/oz on {activeExt.peak_close.date})
          </div>
        </div>

        <div className="extreme-stat-card trough-card">
          <div className="extreme-badge trough">2026 LOWER-MOST BOTTOM</div>
          <div className="extreme-val">{formatINR(activeExt.trough_intraday.price_inr)}</div>
          <div className="extreme-sub">
            <strong>Intraday Bottom:</strong> ${activeExt.trough_intraday.spot_usd.toLocaleString("en-US")}/oz ({activeExt.trough_intraday.date})
          </div>
          <div className="extreme-detail">
            Lowest Daily Close: {formatINR(activeExt.trough_close.price_inr)} (${activeExt.trough_close.spot_usd.toLocaleString("en-US")}/oz on {activeExt.trough_close.date})
          </div>
        </div>

        <div className="extreme-stat-card crash-card">
          <div className="extreme-badge crash">PEAK-TO-TROUGH AMPLITUDE</div>
          <div className="extreme-val" style={{ color: "var(--ruby)" }}>
            {activeExt.peak_to_trough_close_drop_pct}%
          </div>
          <div className="extreme-sub">
            <strong>Intraday Peak-to-Floor:</strong> {activeExt.peak_to_trough_intraday_drop_pct}%
          </div>
          <div className="extreme-detail">
            INR Span Lost: -{formatINR(activeExt.peak_close.price_inr - activeExt.trough_close.price_inr)} from Jan climax to Nov floor
          </div>
        </div>

        <div className="extreme-stat-card current-card">
          <div className="extreme-badge recovery">LATEST CLOSE ({meta.end_date})</div>
          <div className="extreme-val" style={{ color: "var(--gold-light)" }}>
            {formatINR(activeLatest)}
          </div>
          <div className="extreme-sub">
            <strong>COMEX Spot:</strong> ${activeLatestUsd.toLocaleString("en-US")}/oz • YTD: <span style={{ color: "var(--ruby)" }}>{activeYtdPct}%</span>
          </div>
          <div className="extreme-detail">
            <span style={{ color: "var(--emerald)" }}>+{activeExt.recovery_from_trough_close_pct}% off Nov Close Low</span> •{" "}
            <span style={{ color: "var(--ruby)" }}>{activeExt.drawdown_from_peak_close_pct}% from Jan ATH</span>
          </div>
        </div>
      </div>

      {/* Interactive Full-Year 2026 Supercycle Trajectory Chart */}
      <div className="supercycle-chart-box">
        <div className="supercycle-chart-header">
          <div className="supercycle-legend">
            <span className="legend-dot" style={{ background: isGold ? "#D4AF37" : "#CBD5E1" }} />
            <span>
              {activeLabel} Landed INR — Jan to Dec 2026
            </span>
          </div>

          {hoveredPoint ? (
            <div className="hover-readout-pill">
              <strong>{hoveredPoint.date}:</strong>{" "}
              {formatINR(getPointInr(hoveredPoint))}{" "}
              <span style={{ opacity: 0.75 }}>
                (${(isGold ? hoveredPoint.gold_usd : hoveredPoint.silver_usd).toLocaleString("en-US")}/oz)
              </span>
            </div>
          ) : (
            <div className="hover-readout-hint">Hover chart curve to inspect any 2026 trading date</div>
          )}
        </div>

        <div className="supercycle-svg-wrap">
          {chartGeometry && (
            <svg
              viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
              preserveAspectRatio="none"
              className="supercycle-svg"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="supercycleFillGold" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="supercycleFillSilver" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#CBD5E1" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Ceiling (Top-Most Close) & Floor (Lower-Most Close) Reference Guides */}
              <line
                x1={chartGeometry.padX}
                x2={chartGeometry.width - chartGeometry.padX}
                y1={chartGeometry.peakY}
                y2={chartGeometry.peakY}
                stroke="rgba(245, 158, 11, 0.45)"
                strokeWidth="1"
                strokeDasharray="6 6"
              />
              <line
                x1={chartGeometry.padX}
                x2={chartGeometry.width - chartGeometry.padX}
                y1={chartGeometry.troughY}
                y2={chartGeometry.troughY}
                stroke="rgba(239, 68, 68, 0.45)"
                strokeWidth="1"
                strokeDasharray="6 6"
              />

              {/* Fill Area & Main Curve */}
              <path d={chartGeometry.areaPath} fill={isGold ? "url(#supercycleFillGold)" : "url(#supercycleFillSilver)"} />
              <path
                d={chartGeometry.linePath}
                fill="none"
                stroke={isGold ? "#D4AF37" : "#E2E8F0"}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />

              {/* Milestone Key Event Markers */}
              {chartGeometry.markers.map((m) => {
                const cx = chartGeometry.toX(m.idx);
                const cy = chartGeometry.toY(chartGeometry.vals[m.idx]);
                const placeBelow = m.label === "2026 Low" || cy < 48;
                const labelY = placeBelow ? Math.min(chartGeometry.height - 8, cy + 16) : cy - 13;
                return (
                  <g key={m.label}>
                    <circle cx={cx} cy={cy} r="5" fill={m.color} stroke="#080A0F" strokeWidth="2" />
                    <text
                      x={cx}
                      y={labelY}
                      textAnchor={m.idx > chartGeometry.pts.length - 10 ? "end" : m.idx < 8 ? "start" : "middle"}
                      fill={m.color}
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      {m.label}
                    </text>
                  </g>
                );
              })}

              {/* Hover Vertical Line & Interactive Hit Bands */}
              {hoverIdx !== null && chartGeometry.pts[hoverIdx] && (
                <line
                  x1={chartGeometry.toX(hoverIdx)}
                  x2={chartGeometry.toX(hoverIdx)}
                  y1={chartGeometry.padY}
                  y2={chartGeometry.height - chartGeometry.padY}
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {chartGeometry.pts.map((_, i) => (
                <rect
                  key={i}
                  x={chartGeometry.toX(i) - 5}
                  y={0}
                  width={10}
                  height={chartGeometry.height}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              ))}
            </svg>
          )}
        </div>
      </div>

      {/* Autonomous Shock & Market Regime Radar Banner */}
      {data.market_regime && (
        <div className="shock-radar-banner" aria-label="Autonomous Market Shock Radar">
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className={`shock-badge ${data.market_regime.gold_shock_state === "DROP" || data.market_regime.silver_shock_state === "DROP" ? "drop" : data.market_regime.gold_shock_state === "SURGE" || data.market_regime.silver_shock_state === "SURGE" ? "surge" : "steady"}`}>
              ⚡ RADAR: {data.market_regime.regime_label}
            </span>
            <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              Auto-monitoring Gold (±{data.market_regime.thresholds?.gold_1d_pct ?? 1.5}%/1D) &amp; Silver (±{data.market_regime.thresholds?.silver_1d_pct ?? 2.5}%/1D) surges &amp; drops
            </span>
          </div>
          <div className="shock-radar-metrics">
            <span className="radar-pill">Gold 7D: <strong style={{ color: data.market_regime.gold_7d_pct >= 0 ? "var(--emerald)" : "#F87171" }}>{data.market_regime.gold_7d_pct > 0 ? "+" : ""}{data.market_regime.gold_7d_pct}%</strong></span>
            <span className="radar-pill">Silver 7D: <strong style={{ color: data.market_regime.silver_7d_pct >= 0 ? "var(--emerald)" : "#F87171" }}>{data.market_regime.silver_7d_pct > 0 ? "+" : ""}{data.market_regime.silver_7d_pct}%</strong></span>
            <span className="radar-pill">2026 Surges: <strong style={{ color: "var(--emerald)" }}>{data.market_regime.total_sudden_rises_2026}</strong></span>
            <span className="radar-pill">2026 Drops: <strong style={{ color: "#F87171" }}>{data.market_regime.total_sudden_drops_2026}</strong></span>
          </div>
        </div>
      )}

      {/* Sub-Section Tab Switcher */}
      <div className="model-tab-bar" style={{ marginTop: 22 }}>
        <button
          type="button"
          className={`model-tab-btn ${activeTab === "recent" ? "active" : ""}`}
          onClick={() => setActiveTab("recent")}
          id="tab-2026-recent"
        >
          1. Most Recent Rises, Drops &amp; Shocks ({meta.end_date})
        </button>
        <button
          type="button"
          className={`model-tab-btn ${activeTab === "extremes" ? "active" : ""}`}
          onClick={() => setActiveTab("extremes")}
          id="tab-2026-extremes"
        >
          2. 2026 Top Single-Day Crashes &amp; Rallies
        </button>
        <button
          type="button"
          className={`model-tab-btn ${activeTab === "monthly" ? "active" : ""}`}
          onClick={() => setActiveTab("monthly")}
          id="tab-2026-monthly"
        >
          3. Full 12-Month 2026 Rise &amp; Drop Ledger
        </button>
      </div>

      {/* TAB 1: Most Recent Rises & Drops */}
      {activeTab === "recent" && (
        <div className="tab-panel-2026">
          <div className="catalysts-grid">
            {data.recent_catalysts.map((cat, idx) => (
              <div key={idx} className={`catalyst-card ${cat.type}`}>
                <div className="catalyst-header">
                  <span className={`status-badge ${cat.type === "rise" ? "pass" : "fail"}`}>
                    {cat.type === "rise" ? "▲ Recent Rise" : "▼ Recent Drop"}
                  </span>
                  <span className="catalyst-date">{cat.date}</span>
                </div>
                <h4 className="catalyst-title">{cat.title}</h4>
                <p className="catalyst-detail">{cat.detail}</p>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginTop: 22, marginBottom: 10 }}>
            <h4 style={{ fontFamily: "var(--font-heading)", fontSize: 14, color: "var(--gold-light)", margin: 0 }}>
              {sessionFilter === "shocks"
                ? `2026 Sudden Market Shocks Log (${data.sudden_shocks_2026?.length || 0} High-Volatility Days):`
                : `Last 15 Trading Sessions — Daily Rises & Drops (${meta.end_date} Reverse Chronological):`}
            </h4>
            <div className="chart-controls">
              <button
                type="button"
                className={`chart-btn ${sessionFilter === "recent15" ? "active" : ""}`}
                onClick={() => setSessionFilter("recent15")}
              >
                Recent 15 Days
              </button>
              <button
                type="button"
                className={`chart-btn ${sessionFilter === "shocks" ? "active" : ""}`}
                onClick={() => setSessionFilter("shocks")}
              >
                Sudden Shocks ({data.sudden_shocks_2026?.length || 0})
              </button>
            </div>
          </div>

          <div className="data-table-wrapper">
            {sessionFilter === "shocks" && data.sudden_shocks_2026 && data.sudden_shocks_2026.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Asset Trigger</th>
                    <th>Severity</th>
                    <th>24K Gold (10g)</th>
                    <th>Gold 1D %</th>
                    <th>999 Silver (1kg)</th>
                    <th>Silver 1D %</th>
                  </tr>
                </thead>
                <tbody>
                  {data.sudden_shocks_2026.map((s) => (
                    <tr key={`${s.date}-${s.asset}`}>
                      <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{s.date}</td>
                      <td style={{ fontWeight: 600 }}>{s.asset}</td>
                      <td>
                        <span className={`shock-badge ${s.direction === "rise" ? "surge" : "drop"}`}>
                          {s.direction === "rise" ? "▲" : "▼"} {s.severity}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, color: "var(--gold-light)" }}>{formatINR(s.gold_24k_inr)}</td>
                      <td>
                        <span className={`ma-dev-tag ${s.gold_1d_pct >= 0 ? "below" : "above"}`}>
                          {s.gold_1d_pct > 0 ? "+" : ""}
                          {s.gold_1d_pct}%
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatINR(s.silver_1kg_inr)}</td>
                      <td>
                        <span className={`ma-dev-tag ${s.silver_1d_pct >= 0 ? "below" : "above"}`}>
                          {s.silver_1d_pct > 0 ? "+" : ""}
                          {s.silver_1d_pct}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>24K Gold (10g)</th>
                    <th>22K Gold (10g)</th>
                    <th>18K Gold (10g)</th>
                    <th>Gold 1D Move</th>
                    <th>999 Silver (1kg)</th>
                    <th>Silver 1D Move</th>
                    <th>USD/INR</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_rises_and_drops.map((row) => (
                    <tr key={row.date}>
                      <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{row.date}</td>
                      <td style={{ fontWeight: 700, color: "var(--gold-light)" }}>{formatINR(row.gold_24k_inr)}</td>
                      <td style={{ fontWeight: 600 }}>{formatINR(row.gold_22k_inr ?? row.gold_24k_inr * (22 / 24))}</td>
                      <td style={{ fontWeight: 600, color: "#E5C158" }}>{formatINR(row.gold_18k_inr ?? row.gold_24k_inr * 0.75)}</td>
                      <td>
                        <span className={`ma-dev-tag ${row.gold_1d_pct >= 0 ? "below" : "above"}`}>
                          {row.gold_1d_pct > 0 ? "+" : ""}
                          {row.gold_1d_pct}%
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatINR(row.silver_1kg_inr)}</td>
                      <td>
                        <span className={`ma-dev-tag ${row.silver_1d_pct >= 0 ? "below" : "above"}`}>
                          {row.silver_1d_pct > 0 ? "+" : ""}
                          {row.silver_1d_pct}%
                        </span>
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>₹{row.fx_rate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Top Single-Day Drops & Rises */}
      {activeTab === "extremes" && (
        <div className="tab-panel-2026 movers-split-grid">
          <div className="movers-column">
            <h4 style={{ fontFamily: "var(--font-heading)", fontSize: 15, color: "#F87171", marginBottom: 10 }}>
              ▼ Top 5 Steepest 2026 Single-Day Crashes ({activeLabel})
            </h4>
            <div className="data-table-wrapper" style={{ marginTop: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>1-Day Drop</th>
                    <th>Landed Close</th>
                    <th>COMEX Close</th>
                  </tr>
                </thead>
                <tbody>
                  {topDrops.map((item) => (
                    <tr key={item.date}>
                      <td style={{ fontFamily: "var(--font-mono)" }}>{item.date}</td>
                      <td>
                        <span className="status-badge fail">{item.change_pct}%</span>
                      </td>
                      <td>
                        {formatINR(
                          metalView === "silver_1kg"
                            ? item.silver_1kg_inr
                            : metalView === "gold_22k"
                            ? item.gold_22k_inr ?? item.gold_24k_inr * (22 / 24)
                            : metalView === "gold_18k"
                            ? item.gold_18k_inr ?? item.gold_24k_inr * 0.75
                            : item.gold_24k_inr
                        )}
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)" }}>
                        ${(isGold ? item.gold_usd : item.silver_usd).toLocaleString("en-US")}/oz
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="movers-column">
            <h4 style={{ fontFamily: "var(--font-heading)", fontSize: 15, color: "var(--emerald)", marginBottom: 10 }}>
              ▲ Top 5 Strongest 2026 Single-Day Rallies ({activeLabel})
            </h4>
            <div className="data-table-wrapper" style={{ marginTop: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>1-Day Surge</th>
                    <th>Landed Close</th>
                    <th>COMEX Close</th>
                  </tr>
                </thead>
                <tbody>
                  {topRises.map((item) => (
                    <tr key={item.date}>
                      <td style={{ fontFamily: "var(--font-mono)" }}>{item.date}</td>
                      <td>
                        <span className="status-badge pass">+{item.change_pct}%</span>
                      </td>
                      <td>
                        {formatINR(
                          metalView === "silver_1kg"
                            ? item.silver_1kg_inr
                            : metalView === "gold_22k"
                            ? item.gold_22k_inr ?? item.gold_24k_inr * (22 / 24)
                            : metalView === "gold_18k"
                            ? item.gold_18k_inr ?? item.gold_24k_inr * 0.75
                            : item.gold_24k_inr
                        )}
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)" }}>
                        ${(isGold ? item.gold_usd : item.silver_usd).toLocaleString("en-US")}/oz
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Full 12-Month 2026 Chronology */}
      {activeTab === "monthly" && (
        <div className="tab-panel-2026">
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Market Regime</th>
                  <th>24K Close</th>
                  <th>22K Close</th>
                  <th>18K Close</th>
                  <th>Gold MoM %</th>
                  <th>Silver (1 kg)</th>
                  <th>Silver MoM %</th>
                  <th>Primary Macro Catalyst</th>
                </tr>
              </thead>
              <tbody>
                {data.monthly_timeline.map((m) => (
                  <tr key={m.month_key}>
                    <td style={{ fontWeight: 700, whiteSpace: "nowrap", color: "var(--gold-light)" }}>{m.month_label}</td>
                    <td style={{ fontSize: 12, color: "var(--text-muted)", whiteSpace: "nowrap" }}>{m.regime}</td>
                    <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{formatINR(m.gold_close_inr)}</td>
                    <td style={{ fontFamily: "var(--font-mono)" }}>{formatINR(m.gold_22k_close_inr ?? m.gold_close_inr * (22 / 24))}</td>
                    <td style={{ fontFamily: "var(--font-mono)", color: "#E5C158" }}>{formatINR(m.gold_18k_close_inr ?? m.gold_close_inr * 0.75)}</td>
                    <td>
                      <span className={`ma-dev-tag ${m.gold_change_pct >= 0 ? "below" : "above"}`}>
                        {m.gold_change_pct > 0 ? "+" : ""}
                        {m.gold_change_pct}%
                      </span>
                    </td>
                    <td style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{formatINR(m.silver_close_1kg_inr)}</td>
                    <td>
                      <span className={`ma-dev-tag ${m.silver_change_pct >= 0 ? "below" : "above"}`}>
                        {m.silver_change_pct > 0 ? "+" : ""}
                        {m.silver_change_pct}%
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: "var(--text-muted)", minWidth: 260, lineHeight: 1.45 }}>{m.catalyst}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
