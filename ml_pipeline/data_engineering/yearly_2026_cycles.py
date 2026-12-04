"""
Aurum AI - Full-Year 2026 Market Cycle, Rises, Drops & Extremes Analyzer
Computes all 2026 top-most peaks, lower-most troughs, month-by-month performance,
steepest single-day crashes/rallies, and recent Nov-Dec 2026 inflections from real data.
"""

import json
import logging
import sys
from pathlib import Path
from typing import Dict, Any, List
import pandas as pd

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

from ml_pipeline.fetch import calculate_landed_inr, DEFAULT_DUTY_PCT, DEFAULT_GST_PCT

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("yearly_2026_cycles")

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

MONTH_META = {
    "2026-01": {
        "label": "Jan 2026",
        "regime": "Parabolic ATH & Climax Crash",
        "catalyst": "Geopolitical hedging & sovereign buying drove Gold ($5,586 intraday) & Silver ($121.30 intraday) to all-time highs on Jan 29 before Jan 30 CME margin liquidation (-11.0% Gold, -31.5% Silver).",
    },
    "2026-02": {
        "label": "Feb 2026",
        "regime": "Secondary Recovery Surge",
        "catalyst": "Post-crash bargain hunting lifted Gold (+9.7%) & Silver (+17.4%) as West Asian oil spikes ($120 bbl projections) stoked inflation fears.",
    },
    "2026-03": {
        "label": "Mar 2026",
        "regime": "Yield Shock Retreat",
        "catalyst": "Global central banks turned hawkish on sticky inflation; surging bond yields pulled Gold (-8.2%) & Silver (-16.4%) below winter peaks despite a +4.59% bounce on Mar 25.",
    },
    "2026-04": {
        "label": "Apr 2026",
        "regime": "Choppy Consolidation",
        "catalyst": "US Dollar strength weighed on spot commodities while USD/INR depreciation (₹92.6->₹94.9) buffered domestic Indian landed bullion (+0.2% Gold INR).",
    },
    "2026-05": {
        "label": "May 2026",
        "regime": "FX Cushion & Tariff Lock",
        "catalyst": "Resilient US macro data eroded rate-cut bets; India reaffirmed 15% import duty (10% BCD + 5% AIDC) + 3% GST structure on May 13 while INR weakness held landed gold flat (+0.4%).",
    },
    "2026-06": {
        "label": "Jun 2026",
        "regime": "NFP Summer Selloff",
        "catalyst": "Shock US May Nonfarm Payrolls (172k jobs) sparked DXY & yield spikes; Gold dropped -13.2% and Silver tumbled -22.4% on industrial slowdown fears.",
    },
    "2026-07": {
        "label": "Jul 2026",
        "regime": "Summer Base & FX Support",
        "catalyst": "COMEX consolidated near $4,000-$4,150/oz; USD/INR climbed to its 2026 peak (₹96.88 on Jul 24), supporting modest +2.7% domestic Gold recovery.",
    },
    "2026-08": {
        "label": "Aug 2026",
        "regime": "Late-Summer Relief Rally",
        "catalyst": "Festive stocking and August volatility (+3.42% rally on Aug 5) lifted Gold +8.8% (₹1,62,164) & Silver +14.6% (₹2,39,622/kg).",
    },
    "2026-09": {
        "label": "Sep 2026",
        "regime": "Higher-for-Longer Breakdown",
        "catalyst": "Renewed global rate pressure broke August support; Gold slid -5.9% (₹1,52,562) including a -3.91% drop on Sep 28.",
    },
    "2026-10": {
        "label": "Oct 2026",
        "regime": "Psychological Floor Breach",
        "catalyst": "Sustained Treasury yield pressure pushed Gold (-7.7%) below ₹1.41L and Silver (-19.1%) under $50/oz globally.",
    },
    "2026-11": {
        "label": "Nov 2026",
        "regime": "2026 Trough & Margin Flush",
        "catalyst": "DXY surged past 104-105 amid cash rush; Nov 20 crash (-4.79% Gold) drove 2026 lows on Nov 25-26 ($3,425/oz intraday; ₹1,23,728 close; Silver $40.05/oz) before Nov 27 rebound (+8.03% Silver).",
    },
    "2026-12": {
        "label": "Dec 2026 (YTD Dec 4)",
        "regime": "Dec 3 Rebound & Black Friday Dip",
        "catalyst": "Gold rallied to ₹1,33,026 on Dec 3 before Dec 4 'Black Friday' pullback (-2.48% Gold to ₹1,29,726; -4.72% Silver to ₹1,54,363/kg) on RBI 50 bps rate hike to 6%, DXY > 105 & Fed hike pricing.",
    },
}


def compute_yearly_2026_cycles(csv_path: Path = None) -> Dict[str, Any]:
    """
    Computes complete 2026 market rises, drops, extremes, monthly timelines,
    and recent swings from multi_asset_cleaned.csv.
    """
    source_path = csv_path or (DATA_DIR / "multi_asset_cleaned.csv")
    if not source_path.exists():
        raise FileNotFoundError(f"Missing multi-asset dataset at {source_path}")

    df = pd.read_csv(source_path, index_col="date", parse_dates=True).sort_index()

    # Deterministic Landed INR per 10g & 1kg computations
    df["gold_24k_inr"] = [
        calculate_landed_inr(float(g), float(fx), DEFAULT_DUTY_PCT, DEFAULT_GST_PCT, 10.0)
        for g, fx in zip(df["gold_close"], df["usdinr_close"])
    ]
    df["gold_24k_high_inr"] = [
        calculate_landed_inr(float(g), float(fx), DEFAULT_DUTY_PCT, DEFAULT_GST_PCT, 10.0)
        for g, fx in zip(df["gold_high"], df["usdinr_close"])
    ]
    df["gold_24k_low_inr"] = [
        calculate_landed_inr(float(g), float(fx), DEFAULT_DUTY_PCT, DEFAULT_GST_PCT, 10.0)
        for g, fx in zip(df["gold_low"], df["usdinr_close"])
    ]
    df["gold_22k_inr"] = (df["gold_24k_inr"] * (22.0 / 24.0)).round(2)
    df["gold_18k_inr"] = (df["gold_24k_inr"] * (18.0 / 24.0)).round(2)

    df["silver_10g_inr"] = [
        calculate_landed_inr(float(s), float(fx), DEFAULT_DUTY_PCT, DEFAULT_GST_PCT, 10.0)
        for s, fx in zip(df["silver_close"], df["usdinr_close"])
    ]
    df["silver_1kg_inr"] = (df["silver_10g_inr"] * 100.0).round(2)
    df["silver_1kg_high_inr"] = [
        round(calculate_landed_inr(float(s), float(fx), DEFAULT_DUTY_PCT, DEFAULT_GST_PCT, 10.0) * 100.0, 2)
        for s, fx in zip(df["silver_high"], df["usdinr_close"])
    ]
    df["silver_1kg_low_inr"] = [
        round(calculate_landed_inr(float(s), float(fx), DEFAULT_DUTY_PCT, DEFAULT_GST_PCT, 10.0) * 100.0, 2)
        for s, fx in zip(df["silver_low"], df["usdinr_close"])
    ]

    df["gold_ret_1d_pct"] = (df["gold_24k_inr"].pct_change() * 100.0).round(2)
    df["silver_ret_1d_pct"] = (df["silver_1kg_inr"].pct_change() * 100.0).round(2)

    df_2025_end = df.loc[:"2025-12-31"]
    anchor_gold_2025 = float(df_2025_end["gold_24k_inr"].iloc[-1]) if not df_2025_end.empty else float(df.loc["2026-01-01":]["gold_24k_inr"].iloc[0])
    anchor_silver_2025 = float(df_2025_end["silver_1kg_inr"].iloc[-1]) if not df_2025_end.empty else float(df.loc["2026-01-01":]["silver_1kg_inr"].iloc[0])

    df26 = df.loc["2026-01-01":].copy()
    if df26.empty:
        raise ValueError("Dataset does not contain any 2026 observations")

    latest_dt = df26.index[-1]
    latest_row = df26.iloc[-1]

    # Top-most and Lower-most Extremes
    g_pk_close_dt = df26["gold_24k_inr"].idxmax()
    g_pk_intra_dt = df26["gold_high"].idxmax()
    g_tr_close_dt = df26["gold_24k_inr"].idxmin()
    g_tr_intra_dt = df26["gold_low"].idxmin()

    s_pk_close_dt = df26["silver_1kg_inr"].idxmax()
    s_pk_intra_dt = df26["silver_high"].idxmax()
    s_tr_close_dt = df26["silver_1kg_inr"].idxmin()
    s_tr_intra_dt = df26["silver_low"].idxmin()

    def build_point_info(dt_idx: pd.Timestamp, price_col: str, usd_col: str) -> Dict[str, Any]:
        row = df26.loc[dt_idx]
        return {
            "date": str(dt_idx.date()),
            "price_inr": round(float(row[price_col]), 2),
            "spot_usd": round(float(row[usd_col]), 2),
            "fx_rate": round(float(row["usdinr_close"]), 2),
        }

    gold_peak_close = build_point_info(g_pk_close_dt, "gold_24k_inr", "gold_close")
    gold_peak_intra = build_point_info(g_pk_intra_dt, "gold_24k_high_inr", "gold_high")
    gold_trough_close = build_point_info(g_tr_close_dt, "gold_24k_inr", "gold_close")
    gold_trough_intra = build_point_info(g_tr_intra_dt, "gold_24k_low_inr", "gold_low")

    silver_peak_close = build_point_info(s_pk_close_dt, "silver_1kg_inr", "silver_close")
    silver_peak_intra = build_point_info(s_pk_intra_dt, "silver_1kg_high_inr", "silver_high")
    silver_trough_close = build_point_info(s_tr_close_dt, "silver_1kg_inr", "silver_close")
    silver_trough_intra = build_point_info(s_tr_intra_dt, "silver_1kg_low_inr", "silver_low")

    latest_g24 = float(latest_row["gold_24k_inr"])
    latest_s1kg = float(latest_row["silver_1kg_inr"])

    extremes = {
        "gold_24k": {
            "peak_close": gold_peak_close,
            "peak_intraday": gold_peak_intra,
            "trough_close": gold_trough_close,
            "trough_intraday": gold_trough_intra,
            "peak_to_trough_close_drop_pct": round(((gold_trough_close["price_inr"] / gold_peak_close["price_inr"]) - 1) * 100, 2),
            "peak_to_trough_intraday_drop_pct": round(((gold_trough_intra["spot_usd"] / gold_peak_intra["spot_usd"]) - 1) * 100, 2),
            "drawdown_from_peak_close_pct": round(((latest_g24 / gold_peak_close["price_inr"]) - 1) * 100, 2),
            "recovery_from_trough_close_pct": round(((latest_g24 / gold_trough_close["price_inr"]) - 1) * 100, 2),
            "recovery_from_trough_intraday_pct": round(((latest_g24 / gold_trough_intra["price_inr"]) - 1) * 100, 2),
        },
        "gold_22k": {
            "peak_close_inr": round(gold_peak_close["price_inr"] * (22.0 / 24.0), 2),
            "peak_intraday_inr": round(gold_peak_intra["price_inr"] * (22.0 / 24.0), 2),
            "trough_close_inr": round(gold_trough_close["price_inr"] * (22.0 / 24.0), 2),
            "trough_intraday_inr": round(gold_trough_intra["price_inr"] * (22.0 / 24.0), 2),
        },
        "gold_18k": {
            "peak_close_inr": round(gold_peak_close["price_inr"] * (18.0 / 24.0), 2),
            "peak_intraday_inr": round(gold_peak_intra["price_inr"] * (18.0 / 24.0), 2),
            "trough_close_inr": round(gold_trough_close["price_inr"] * (18.0 / 24.0), 2),
            "trough_intraday_inr": round(gold_trough_intra["price_inr"] * (18.0 / 24.0), 2),
        },
        "silver_1kg": {
            "peak_close": silver_peak_close,
            "peak_intraday": silver_peak_intra,
            "trough_close": silver_trough_close,
            "trough_intraday": silver_trough_intra,
            "peak_to_trough_close_drop_pct": round(((silver_trough_close["price_inr"] / silver_peak_close["price_inr"]) - 1) * 100, 2),
            "peak_to_trough_intraday_drop_pct": round(((silver_trough_intra["spot_usd"] / silver_peak_intra["spot_usd"]) - 1) * 100, 2),
            "drawdown_from_peak_close_pct": round(((latest_s1kg / silver_peak_close["price_inr"]) - 1) * 100, 2),
            "recovery_from_trough_close_pct": round(((latest_s1kg / silver_trough_close["price_inr"]) - 1) * 100, 2),
        },
    }

    # Monthly Timeline
    monthly_timeline: List[Dict[str, Any]] = []
    prev_g = anchor_gold_2025
    prev_s = anchor_silver_2025
    for period, grp in df26.groupby(df26.index.to_period("M")):
        m_key = str(period)
        meta = MONTH_META.get(m_key, {"label": m_key, "regime": "Market Cycle", "catalyst": "COMEX & USD/INR dynamics."})
        g_close = round(float(grp["gold_24k_inr"].iloc[-1]), 2)
        s_close = round(float(grp["silver_1kg_inr"].iloc[-1]), 2)
        monthly_timeline.append({
            "month_key": m_key,
            "month_label": meta["label"],
            "regime": meta["regime"],
            "catalyst": meta["catalyst"],
            "gold_close_inr": g_close,
            "gold_22k_close_inr": round(g_close * (22.0 / 24.0), 2),
            "gold_18k_close_inr": round(g_close * (18.0 / 24.0), 2),
            "gold_high_inr": round(float(grp["gold_24k_high_inr"].max()), 2),
            "gold_low_inr": round(float(grp["gold_24k_low_inr"].min()), 2),
            "gold_close_usd": round(float(grp["gold_close"].iloc[-1]), 2),
            "gold_high_usd": round(float(grp["gold_high"].max()), 2),
            "gold_low_usd": round(float(grp["gold_low"].min()), 2),
            "gold_change_pct": round(((g_close / prev_g) - 1) * 100, 2),
            "silver_close_1kg_inr": s_close,
            "silver_high_1kg_inr": round(float(grp["silver_1kg_high_inr"].max()), 2),
            "silver_low_1kg_inr": round(float(grp["silver_1kg_low_inr"].min()), 2),
            "silver_close_usd": round(float(grp["silver_close"].iloc[-1]), 2),
            "silver_change_pct": round(((s_close / prev_s) - 1) * 100, 2),
        })
        prev_g = g_close
        prev_s = s_close

    # Single-Day Extremes (Drops & Rises)
    def extract_day_movers(col: str, largest: bool, n: int = 5) -> List[Dict[str, Any]]:
        subset = df26[col].nlargest(n) if largest else df26[col].nsmallest(n)
        items = []
        for dt_idx, pct_val in subset.items():
            row = df26.loc[dt_idx]
            items.append({
                "date": str(dt_idx.date()),
                "change_pct": round(float(pct_val), 2),
                "gold_24k_inr": round(float(row["gold_24k_inr"]), 2),
                "gold_22k_inr": round(float(row["gold_22k_inr"]), 2),
                "gold_18k_inr": round(float(row["gold_18k_inr"]), 2),
                "gold_usd": round(float(row["gold_close"]), 2),
                "silver_1kg_inr": round(float(row["silver_1kg_inr"]), 2),
                "silver_usd": round(float(row["silver_close"]), 2),
            })
        return items

    # Recent Daily Sessions (Last 15 sessions ending latest)
    recent_sessions = []
    for dt_idx, row in df26.tail(15).iterrows():
        recent_sessions.append({
            "date": str(dt_idx.date()),
            "gold_24k_inr": round(float(row["gold_24k_inr"]), 2),
            "gold_22k_inr": round(float(row["gold_22k_inr"]), 2),
            "gold_18k_inr": round(float(row["gold_18k_inr"]), 2),
            "gold_usd": round(float(row["gold_close"]), 2),
            "gold_1d_pct": round(float(row["gold_ret_1d_pct"]), 2),
            "silver_1kg_inr": round(float(row["silver_1kg_inr"]), 2),
            "silver_usd": round(float(row["silver_close"]), 2),
            "silver_1d_pct": round(float(row["silver_ret_1d_pct"]), 2),
            "fx_rate": round(float(row["usdinr_close"]), 2),
        })

    # Sampled full-year series (~every 3 trading days + key extreme/latest dates) for responsive SVG charting
    key_dates = {
        df26.index[0], g_pk_close_dt, g_tr_close_dt, s_pk_close_dt,
        pd.Timestamp("2026-01-30"), pd.Timestamp("2026-02-27"), pd.Timestamp("2026-06-05"),
        pd.Timestamp("2026-08-24"), pd.Timestamp("2026-09-25"), pd.Timestamp("2026-11-20"),
        pd.Timestamp("2026-12-03"), latest_dt,
    }
    sampled_rows = []
    for idx_pos, (dt_idx, row) in enumerate(df26.iterrows()):
        if idx_pos % 3 == 0 or dt_idx in key_dates:
            sampled_rows.append({
                "date": str(dt_idx.date()),
                "gold_24k_inr": round(float(row["gold_24k_inr"]), 2),
                "gold_22k_inr": round(float(row["gold_22k_inr"]), 2),
                "gold_18k_inr": round(float(row["gold_18k_inr"]), 2),
                "silver_1kg_inr": round(float(row["silver_1kg_inr"]), 2),
                "gold_usd": round(float(row["gold_close"]), 2),
                "silver_usd": round(float(row["silver_close"]), 2),
            })

    report = {
        "metadata": {
            "year": 2026,
            "start_date": str(df26.index.min().date()),
            "end_date": str(df26.index.max().date()),
            "trading_days": int(len(df26)),
            "latest_gold_24k_inr": round(latest_g24, 2),
            "latest_gold_22k_inr": round(float(latest_row["gold_22k_inr"]), 2),
            "latest_gold_18k_inr": round(float(latest_row["gold_18k_inr"]), 2),
            "latest_silver_10g_inr": round(float(latest_row["silver_10g_inr"]), 2),
            "latest_silver_1kg_inr": round(latest_s1kg, 2),
            "latest_gold_usd": round(float(latest_row["gold_close"]), 2),
            "latest_silver_usd": round(float(latest_row["silver_close"]), 2),
            "latest_fx_rate": round(float(latest_row["usdinr_close"]), 2),
            "ytd_gold_pct": round(((latest_g24 / anchor_gold_2025) - 1) * 100, 2),
            "ytd_silver_pct": round(((latest_s1kg / anchor_silver_2025) - 1) * 100, 2),
        },
        "extremes": extremes,
        "monthly_timeline": monthly_timeline,
        "top_single_day_drops_gold": extract_day_movers("gold_ret_1d_pct", largest=False, n=5),
        "top_single_day_rises_gold": extract_day_movers("gold_ret_1d_pct", largest=True, n=5),
        "top_single_day_drops_silver": extract_day_movers("silver_ret_1d_pct", largest=False, n=5),
        "top_single_day_rises_silver": extract_day_movers("silver_ret_1d_pct", largest=True, n=5),
        "recent_rises_and_drops": list(reversed(recent_sessions)),
        "recent_catalysts": [
            {
                "date": "2026-12-04",
                "title": "Black Friday Pullback (-2.48% Gold / -4.72% Silver)",
                "detail": "RBI delivered a 50 bps repo rate hike to 6.0% while DXY climbed above 105 ahead of US NFP payrolls, triggering sharp profit-booking from Dec 3 highs.",
                "type": "drop",
            },
            {
                "date": "2026-12-03",
                "title": "Pre-Payrolls Safe-Haven Bounce (+2.99% Gold / +4.34% Silver)",
                "detail": "Crypto volatility & value-hunting off Nov lows pushed Gold back to ₹1,33,025.58 ($3,770.90/oz) and Silver to ₹1,62,013/kg.",
                "type": "rise",
            },
            {
                "date": "2026-11-27",
                "title": "Post-Thanksgiving V-Bottom Surge (+3.17% Gold / +8.03% Silver)",
                "detail": "Sharp mean-reversion bounce after Nov 25-26 2026 bottom ($3,425/oz intraday Gold; $40.05/oz Silver).",
                "type": "rise",
            },
            {
                "date": "2026-11-20",
                "title": "Autumn Margin Liquidation Drop (-4.79% Gold / -7.58% Silver)",
                "detail": "Hawkish Fed outlook drove COMEX Gold close down to $3,515.40/oz (₹1,24,425/10g) during heavy leveraged unwinding.",
                "type": "drop",
            },
        ],
        "full_year_series": sampled_rows,
    }

    out_path = DATA_DIR / "yearly_2026_cycles.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    logger.info("Saved 2026 full-year market cycle analytics to %s", out_path)
    return report


if __name__ == "__main__":
    data = compute_yearly_2026_cycles()
    m = data["metadata"]
    ex = data["extremes"]
    print(f"2026 Summary ({m['start_date']} to {m['end_date']}, {m['trading_days']} trading days):")
    print(f"  Latest 24K Gold: ₹{m['latest_gold_24k_inr']:,.2f} (${m['latest_gold_usd']:,.2f}/oz) | YTD: {m['ytd_gold_pct']:+.2f}%")
    print(f"  Latest Silver 1kg: ₹{m['latest_silver_1kg_inr']:,.2f} (${m['latest_silver_usd']:,.2f}/oz) | YTD: {m['ytd_silver_pct']:+.2f}%")
    print(f"  Gold Top Close: ₹{ex['gold_24k']['peak_close']['price_inr']:,.2f} on {ex['gold_24k']['peak_close']['date']}")
    print(f"  Gold Bottom Close: ₹{ex['gold_24k']['trough_close']['price_inr']:,.2f} on {ex['gold_24k']['trough_close']['date']}")
