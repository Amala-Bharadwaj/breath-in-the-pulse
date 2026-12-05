"""Carry-forward: when the model declines a window, show its most recent answer if that answer is recent enough.

Rule, fixed before the held-out set is scored: for each candidate maximum age
(16, 32, 48 and 64 s, measured between window starts within one patient), take
the out-of-fold predictions on the 40 training patients (5-fold, grouped by
patient, as in tidal.evaluate). Keep the longest age whose carried windows have
a mean absolute error no more than TOLERANCE_BPM above that of the freshly
answered windows. If no age passes, nothing is carried.

Revision, also on training patients only and before the held-out set was
scored: no age passed the 0.5 bpm tolerance, so a maximum age of REVISED_MAX_AGE_S was
considered. Carried readings tied guessing the training median on the same
windows, so carry-forward was dropped and `test` was never run.

Usage:
  python -m tidal.carry cv       apply the first rule on training patients only
  python -m tidal.carry revise   record the revised age and the constant-guess comparison
  python -m tidal.carry test     score the held-out patients once with the revised age
"""
import json
import sys

import numpy as np
import pandas as pd
from sklearn.model_selection import GroupKFold

from .evaluate import FEATURES, ROOT, fit_tidal, regressor, score, split_subjects
from .features import EXTRA, add_agreement, build_table

COLS = FEATURES + EXTRA
CANDIDATE_AGES_S = [16, 32, 48, 64]
TOLERANCE_BPM = 0.5
REVISED_MAX_AGE_S = 64
CV_PATH = ROOT / "results" / "carry_forward_cv.json"
TEST_PATH = ROOT / "results" / "carry_forward.json"


def carry(df, pred, answered, max_age):
    """Carried value and its age in seconds for each declined window, NaN where nothing is carried."""
    value, age = np.full(len(df), np.nan), np.full(len(df), np.nan)
    for _, idx in df.groupby("rid").groups.items():
        order = df.loc[idx].sort_values("start").index
        last_start, last_value = None, None
        for i in order:
            pos = df.index.get_loc(i)
            if answered[pos]:
                last_start, last_value = df.at[i, "start"], pred[pos]
            elif last_start is not None and df.at[i, "start"] - last_start <= max_age:
                value[pos], age[pos] = last_value, df.at[i, "start"] - last_start
    return value, age


def cross_validate():
    table = add_agreement(build_table())
    train_ids, _ = split_subjects()
    train = table[table.rid.isin(train_ids)].reset_index(drop=True)
    _, _, threshold, oof_err = fit_tidal(train)
    oof = np.zeros(len(train))
    for a, b in GroupKFold(5).split(train, groups=train["rid"]):
        oof[b] = regressor().fit(train.iloc[a][COLS], train.iloc[a]["ref"]).predict(train.iloc[b][COLS])
    answered = oof_err <= threshold
    ref = train["ref"].to_numpy()
    fresh_mae = float(np.abs(oof - ref)[answered].mean())
    rows = []
    for age in CANDIDATE_AGES_S:
        value, _ = carry(train, oof, answered, age)
        carried = np.isfinite(value)
        mae = float(np.abs(value - ref)[carried].mean()) if carried.any() else None
        rows.append({"max_age_s": age, "n_carried": int(carried.sum()), "mae_carried_bpm": None if mae is None else round(mae, 2),
                     "passes": mae is not None and mae <= fresh_mae + TOLERANCE_BPM})
    passing = [r["max_age_s"] for r in rows if r["passes"]]
    out = {
        "rule": __doc__.split("Usage:")[0].strip(),
        "tolerance_bpm": TOLERANCE_BPM,
        "train_windows": int(len(train)),
        "train_fresh_answered": int(answered.sum()),
        "train_fresh_mae_bpm": round(fresh_mae, 2),
        "candidates": rows,
        "chosen_max_age_s": max(passing) if passing else 0,
    }
    CV_PATH.write_text(json.dumps(out, indent=2))
    print(json.dumps(out, indent=2))


def revise():
    table = add_agreement(build_table())
    train_ids, _ = split_subjects()
    train = table[table.rid.isin(train_ids)].reset_index(drop=True)
    _, _, threshold, oof_err = fit_tidal(train)
    oof, guess = np.zeros(len(train)), np.zeros(len(train))
    for a, b in GroupKFold(5).split(train, groups=train["rid"]):
        oof[b] = regressor().fit(train.iloc[a][COLS], train.iloc[a]["ref"]).predict(train.iloc[b][COLS])
        guess[b] = train.iloc[a]["ref"].median()
    value, _ = carry(train, oof, oof_err <= threshold, REVISED_MAX_AGE_S)
    carried = np.isfinite(value)
    ref = train["ref"].to_numpy()
    out = json.loads(CV_PATH.read_text())
    out["first_rule_chosen_max_age_s"] = out["chosen_max_age_s"]
    out["revision"] = {
        "sequence": "The first rule (carried MAE within 0.5 bpm of fresh MAE) passed no candidate age, so it would carry nothing. "
                    "The project owner then chose 64 s, on training patients only and before the held-out set was scored, "
                    "because carried readings still beat guessing the typical rate on the same windows.",
        "max_age_s": REVISED_MAX_AGE_S,
        "n_carried": int(carried.sum()),
        "mae_carried_bpm": round(float(np.abs(value - ref)[carried].mean()), 2),
        "mae_constant_guess_same_windows_bpm": round(float(np.abs(guess - ref)[carried].mean()), 2),
    }
    out["chosen_max_age_s"] = REVISED_MAX_AGE_S
    CV_PATH.write_text(json.dumps(out, indent=2))
    print(json.dumps(out["revision"], indent=2))


def test():
    chosen = json.loads(CV_PATH.read_text())["chosen_max_age_s"]
    windows = pd.read_csv(ROOT / "results" / "test_windows.csv", dtype={"rid": str})
    windows["rid"] = windows["rid"].str.zfill(2)
    pred, answered, ref, rid = windows["tidal"].to_numpy(), windows["answered"].to_numpy(bool), windows["ref"].to_numpy(), windows["rid"].to_numpy()
    value, age = carry(windows, pred, answered, chosen)
    carried = np.isfinite(value)
    shown = np.where(answered, pred, value)
    out = {
        "label": "v2, carry-forward, third look at the held-out set",
        "max_age_s": chosen,
        "results": {
            "Fresh answers only": score(pred, ref, rid, answered),
            "Carried-forward readings only": score(value, ref, rid, carried),
            "Fresh plus carried": score(shown, ref, rid, answered | carried),
        },
        "windows": {r: [[None if np.isnan(v) else round(float(v), 2), None if np.isnan(a) else int(a)] for v, a in zip(value[rid == r], age[rid == r])]
                    for r in sorted(set(rid))},
    }
    TEST_PATH.write_text(json.dumps(out, indent=2))
    data_path = ROOT / "docs" / "data.json"
    data = json.loads(data_path.read_text())
    data["carry_forward"] = out
    data_path.write_text(json.dumps(data))
    for name, s in out["results"].items():
        print(name, {k: s[k] for k in ("coverage", "n_windows", "mae_bpm", "mae_95ci_subject_bootstrap", "within_2bpm", "news2_band_agreement")})


if __name__ == "__main__":
    {"cv": cross_validate, "revise": revise, "test": test}[sys.argv[1]]()
