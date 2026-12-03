"""Held-out evaluation of PPG respiratory-rate estimators.

Usage: python -m tidal.evaluate
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.model_selection import GroupKFold

from .data import RECORD_IDS
from .features import EXTRA, add_agreement, build_table, demo_trace
from .ppg import MODULATIONS

SEED = 0
N_TEST_SUBJECTS = 13
AGREEMENT_BPM = 4.0
TARGET_COVERAGE = 0.8
TACHYPNOEA_BPM = 21
ROOT = Path(__file__).resolve().parent.parent
EST_COLS = [f"rr_{m}" for m in MODULATIONS]
FEATURES = EST_COLS + [f"q_{m}" for m in MODULATIONS] + ["hr"]


def regressor():
    return GradientBoostingRegressor(n_estimators=200, max_depth=3, learning_rate=0.05, subsample=0.8, random_state=SEED)


def fit_tidal(train):
    """Rate model, error model trained on out-of-fold residuals, and the abstention threshold."""
    cols = FEATURES + EXTRA
    oof = np.zeros(len(train))
    for a, b in GroupKFold(5).split(train, groups=train["rid"]):
        oof[b] = regressor().fit(train.iloc[a][cols], train.iloc[a]["ref"]).predict(train.iloc[b][cols])
    error_model = regressor().fit(train[cols], np.abs(oof - train["ref"]))
    oof_err = np.zeros(len(train))
    for a, b in GroupKFold(5).split(train, groups=train["rid"]):
        oof_err[b] = regressor().fit(train.iloc[a][cols], np.abs(oof - train["ref"]).iloc[a]).predict(train.iloc[b][cols])
    rate_model = regressor().fit(train[cols], train["ref"])
    return rate_model, error_model, float(np.quantile(oof_err, TARGET_COVERAGE)), oof_err


def split_subjects(ids=RECORD_IDS, n_test=N_TEST_SUBJECTS, seed=SEED):
    order = np.random.default_rng(seed).permutation(ids)
    return sorted(order[n_test:]), sorted(order[:n_test])


def news2_band(rr):
    return np.digitize(rr, [8.5, 11.5, 20.5, 24.5])


def subject_bootstrap_mae(err, rid, n=2000, seed=SEED):
    per_subject = pd.Series(np.abs(err)).groupby(np.asarray(rid)).agg(["sum", "count"])
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(per_subject), size=(n, len(per_subject)))
    sums, counts = per_subject["sum"].to_numpy()[idx].sum(1), per_subject["count"].to_numpy()[idx].sum(1)
    return np.percentile(sums / counts, [2.5, 97.5]).round(2).tolist()


def score(pred, ref, rid, accepted=None):
    accepted = np.ones(len(ref), bool) if accepted is None else np.asarray(accepted)
    ok = accepted & np.isfinite(pred)
    p, r, ids = np.asarray(pred)[ok], np.asarray(ref)[ok], np.asarray(rid)[ok]
    err = p - r
    tachy = r >= TACHYPNOEA_BPM
    flagged = p >= TACHYPNOEA_BPM
    return {
        "coverage": round(float(ok.mean()), 3),
        "n_windows": int(ok.sum()),
        "mae_bpm": round(float(np.abs(err).mean()), 2),
        "mae_95ci_subject_bootstrap": subject_bootstrap_mae(err, ids),
        "within_2bpm": round(float((np.abs(err) <= 2).mean()), 3),
        "bias_bpm": round(float(err.mean()), 2),
        "loa_95_bpm": [round(float(err.mean() - 1.96 * err.std()), 2), round(float(err.mean() + 1.96 * err.std()), 2)],
        "news2_band_agreement": round(float((news2_band(p) == news2_band(r)).mean()), 3),
        "tachypnoea_sensitivity": round(float(flagged[tachy].mean()), 3) if tachy.any() else None,
        "tachypnoea_specificity": round(float((~flagged[~tachy]).mean()), 3) if (~tachy).any() else None,
        "n_tachypnoea_windows": int(tachy.sum()),
    }


def risk_coverage(pred, ref, score, thresholds):
    rows = []
    for t in thresholds:
        keep = score <= t
        if keep.sum():
            rows.append({"threshold": float(t), "coverage": float(keep.mean()), "mae_bpm": float(np.abs(pred[keep] - ref[keep]).mean())})
    return rows


def main():
    table = add_agreement(build_table())
    train_ids, test_ids = split_subjects()
    train, test = table[table.rid.isin(train_ids)].reset_index(drop=True), table[table.rid.isin(test_ids)].copy()

    rate_model, error_model, threshold, train_err_scores = fit_tidal(train)
    cols = FEATURES + EXTRA
    plain = regressor().fit(train[FEATURES], train["ref"])

    test["constant"] = train["ref"].median()
    test["mean_fusion"] = test[EST_COLS].mean(axis=1)
    test["learned_fusion"] = plain.predict(test[FEATURES])
    test["tidal"] = rate_model.predict(test[cols])
    test["predicted_error"] = error_model.predict(test[cols])
    test["answered"] = test["predicted_error"] <= threshold
    spread_gate = test["spread"] <= AGREEMENT_BPM

    ref, rid = test["ref"].to_numpy(), test["rid"].to_numpy()
    results = {
        "Constant (training median)": score(test["constant"], ref, rid),
        "Bedside monitor (impedance, not PPG)": score(test["monitor"], ref, rid),
        **{f"Single modulation: {m.upper()}": score(test[f"rr_{m}"], ref, rid) for m in MODULATIONS},
        "Mean of three modulations": score(test["mean_fusion"], ref, rid),
        f"Mean fusion + abstain if spread > {AGREEMENT_BPM:g} bpm": score(test["mean_fusion"], ref, rid, spread_gate),
        "Learned fusion (gradient boosting)": score(test["learned_fusion"], ref, rid),
        "Tidal, always answers": score(test["tidal"], ref, rid),
        "Tidal, abstains on high predicted error": score(test["tidal"], ref, rid, test["answered"]),
        "Second human annotator (reference noise floor)": score(test["ref_ann2"], ref, rid),
    }

    by_band = {}
    for name, mask in {
        "under 12 bpm": test["ref"] < 12,
        "12 to 20 bpm": test["ref"].between(12, 20.99),
        "21 bpm and over (tachypnoea)": test["ref"] >= TACHYPNOEA_BPM,
    }.items():
        if mask.any():
            by_band[name] = {
                "n_windows": int(mask.sum()),
                "always": score(test.loc[mask, "tidal"], ref[mask], rid[mask]),
                "abstaining": score(test.loc[mask, "tidal"], ref[mask], rid[mask], test.loc[mask, "answered"].to_numpy()),
            }

    per_subject = (
        test.assign(abs_err=(test["tidal"] - test["ref"]).abs(), monitor_err=(test["monitor"] - test["ref"]).abs())
        .groupby("rid")
        .agg(mae_tidal=("abs_err", "mean"), mae_monitor=("monitor_err", "mean"), answered=("answered", "mean"), ref_median=("ref", "median"))
        .round(2)
        .reset_index()
        .to_dict("records")
    )

    out = {
        "config": {
            "seed": SEED, "window_s": 32, "step_s": 16, "target_coverage_on_train": TARGET_COVERAGE,
            "abstain_threshold_bpm": round(threshold, 3), "agreement_bpm": AGREEMENT_BPM,
            "train_subjects": list(train_ids), "test_subjects": list(test_ids),
            "n_train_windows": int(len(train)), "n_test_windows": int(len(test)),
        },
        "results": results,
        "by_rate_band": by_band,
        "per_subject": per_subject,
        "risk_coverage": risk_coverage(test["tidal"].to_numpy(), ref, test["predicted_error"].to_numpy(), np.quantile(train_err_scores, np.linspace(0.1, 1, 19))),
        "feature_importance": dict(zip(cols, np.round(rate_model.feature_importances_, 3).tolist())),
    }
    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "results" / "metrics.json").write_text(json.dumps(out, indent=2))
    test.round(3).to_csv(ROOT / "results" / "test_windows.csv", index=False)

    demo = {"metrics": out, "records": {}}
    for r in test_ids:
        w = test[test.rid == r]
        demo["records"][r] = {
            **demo_trace(r),
            "windows": w[["start", "ref", "tidal", "predicted_error", "answered", "spread", "monitor"] + EST_COLS].round(2).to_dict("records"),
        }
    (ROOT / "docs" / "data.json").write_text(json.dumps(demo))

    width = max(map(len, results))
    print(f"{'method':<{width}}  cover   MAE  [95% CI]        ±2bpm  NEWS2")
    for name, s in results.items():
        print(f"{name:<{width}}  {s['coverage']:.2f}  {s['mae_bpm']:5.2f}  {s['mae_95ci_subject_bootstrap']}  {s['within_2bpm']:.2f}   {s['news2_band_agreement']:.2f}")


if __name__ == "__main__":
    main()
