from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

FS = 125
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RECORD_IDS = [f"{i:02d}" for i in range(1, 54)]


@dataclass
class Record:
    rid: str
    ppg: np.ndarray
    breaths_ann1: np.ndarray
    breaths_ann2: np.ndarray
    monitor_rr: np.ndarray
    age: int | None
    location: str

    @property
    def duration(self) -> float:
        return len(self.ppg) / FS


def _meta(rid: str) -> tuple[int | None, str]:
    age, location = None, ""
    for line in (DATA_DIR / f"bidmc_{rid}_Fix.txt").read_text().splitlines():
        key, _, value = line.partition(":")
        if key == "Age" and value.strip().isdigit():
            age = int(value)
        elif key == "Location":
            location = value.strip()
    return age, location


def load(rid: str) -> Record:
    signals = pd.read_csv(DATA_DIR / f"bidmc_{rid}_Signals.csv", skipinitialspace=True)
    breaths = pd.read_csv(DATA_DIR / f"bidmc_{rid}_Breaths.csv", skipinitialspace=True)
    numerics = pd.read_csv(DATA_DIR / f"bidmc_{rid}_Numerics.csv", skipinitialspace=True)
    age, location = _meta(rid)
    return Record(
        rid=rid,
        ppg=signals["PLETH"].to_numpy(float),
        breaths_ann1=breaths.iloc[:, 0].dropna().to_numpy(float) / FS,
        breaths_ann2=breaths.iloc[:, 1].dropna().to_numpy(float) / FS,
        monitor_rr=numerics["RESP"].to_numpy(float),
        age=age,
        location=location,
    )


def reference_rr(breath_times: np.ndarray, start: float, end: float) -> float:
    """Breaths per minute from annotated breath onsets inside [start, end)."""
    t = breath_times[(breath_times >= start) & (breath_times < end)]
    if len(t) < 3:
        return np.nan
    return 60.0 * (len(t) - 1) / (t[-1] - t[0])
