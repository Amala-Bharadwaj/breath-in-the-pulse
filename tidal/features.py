import numpy as np
import pandas as pd

from .data import RECORD_IDS, Record, load, reference_rr
from .ppg import MODULATIONS, RESAMPLE_HZ, modulation_series, spectral_rr

WINDOW_S = 32.0
STEP_S = 16.0


def record_windows(rec: Record) -> pd.DataFrame:
    grid, series, heart_rate = modulation_series(rec.ppg)
    rows = []
    start = np.ceil(grid[0])
    while start + WINDOW_S <= grid[-1]:
        end = start + WINDOW_S
        in_window = (grid >= start) & (grid < end)
        row = {
            "rid": rec.rid,
            "start": start,
            "ref": reference_rr(rec.breaths_ann1, start, end),
            "ref_ann2": reference_rr(rec.breaths_ann2, start, end),
            "monitor": float(np.nanmedian(rec.monitor_rr[int(start):int(end)])),
            "hr": heart_rate,
        }
        for name in MODULATIONS:
            row[f"rr_{name}"], row[f"q_{name}"] = spectral_rr(series[name][in_window])
        rows.append(row)
        start += STEP_S
    return pd.DataFrame(rows)


def build_table(record_ids=RECORD_IDS) -> pd.DataFrame:
    table = pd.concat([record_windows(load(rid)) for rid in record_ids], ignore_index=True)
    return table.dropna(subset=["ref"]).reset_index(drop=True)


def demo_trace(rid: str, seconds: float = 60.0) -> dict:
    rec = load(rid)
    grid, series, _ = modulation_series(rec.ppg)
    n = int(seconds * 125)
    keep = grid < seconds
    return {
        "ppg": np.round(rec.ppg[:n:5], 4).tolist(),
        "ppg_hz": 25,
        "mod_hz": RESAMPLE_HZ,
        "mod_t0": round(float(grid[0]), 3),
        "mods": {k: np.round(v[keep] / (np.std(v) or 1), 3).tolist() for k, v in series.items()},
        "breaths": np.round(rec.breaths_ann1[rec.breaths_ann1 < seconds], 2).tolist(),
        "age": rec.age,
        "location": rec.location,
    }


EXTRA = ["spread", "min_pair_diff", "riiv_riav_diff"]


def add_agreement(df: pd.DataFrame) -> pd.DataFrame:
    est = df[[f"rr_{m}" for m in MODULATIONS]].to_numpy()
    pair = np.abs(est[:, :, None] - est[:, None, :]).reshape(len(df), -1)
    df = df.copy()
    df["spread"] = est.std(axis=1)
    df["min_pair_diff"] = np.sort(pair, axis=1)[:, 3]
    df["riiv_riav_diff"] = np.abs(df["rr_riiv"] - df["rr_riav"])
    return df
