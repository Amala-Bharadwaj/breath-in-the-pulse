"""Error-model explanations and a noise stress test for the demo page.

Rebuilds the seeded models from tidal.evaluate, checks that they reproduce the
held-out windows already in docs/data.json, then adds two keys to that file:
"why" (per-window contributions of each input to the predicted error) and
"stress" (estimates on held-out PPG with added white noise). Existing values
are left untouched.

Usage: python -m tidal.extras
"""
import json
from dataclasses import replace

import numpy as np

from .data import load
from .evaluate import FEATURES, ROOT, SEED, fit_tidal, split_subjects
from .features import EXTRA, add_agreement, build_table, record_windows

COLS = FEATURES + EXTRA
NOISE_LEVELS = [0, 0.25, 0.5, 1, 2, 4]


def contributions(model, X):
    """Per-row tree-path contributions of a GradientBoostingRegressor; each row sums to prediction minus the initial value."""
    X = np.asarray(X, np.float32)
    rows = np.arange(len(X))
    out = np.zeros(X.shape)
    for tree in model.estimators_[:, 0]:
        t = tree.tree_
        node = np.zeros(len(X), int)
        while True:
            inner = t.children_left[node] != -1
            if not inner.any():
                break
            f = np.where(inner, t.feature[node], 0)
            left = X[rows, f] <= t.threshold[node]
            child = np.where(inner, np.where(left, t.children_left[node], t.children_right[node]), node)
            delta = (t.value[child, 0, 0] - t.value[node, 0, 0]) * model.learning_rate
            np.add.at(out, (rows[inner], f[inner]), delta[inner])
            node = child
    return out


def predict(rate_model, error_model, windows):
    w = add_agreement(windows).dropna(subset=["ref"]).reset_index(drop=True)
    return w, rate_model.predict(w[COLS]), error_model.predict(w[COLS])


def main():
    data_path = ROOT / "docs" / "data.json"
    data = json.loads(data_path.read_text())
    table = add_agreement(build_table())
    train_ids, test_ids = split_subjects()
    train = table[table.rid.isin(train_ids)].reset_index(drop=True)
    rate_model, error_model, threshold, _ = fit_tidal(train)
    assert round(threshold, 3) == data["metrics"]["config"]["abstain_threshold_bpm"]

    why = {
        "features": COLS,
        "base": round(float(error_model.init_.constant_[0][0]), 2),
        "typical": {c: round(float(train[c].median()), 2) for c in COLS},
        "records": {},
    }
    for rid in test_ids:
        test = table[table.rid == rid].reset_index(drop=True)
        shown = data["records"][rid]["windows"]
        tidal, err = rate_model.predict(test[COLS]), error_model.predict(test[COLS])
        assert len(shown) == len(test)
        for w, t, e, s in zip(shown, tidal, err, test["start"]):
            assert w["start"] == s and abs(w["tidal"] - t) < 0.006 and abs(w["predicted_error"] - e) < 0.006
        contrib = contributions(error_model, test[COLS])
        assert np.allclose(contrib.sum(1) + why["base"], err, atol=0.02)
        why["records"][rid] = [
            {"inputs": [round(float(v), 3) for v in row], "contrib": [round(float(v), 2) for v in c]}
            for row, c in zip(test[COLS].to_numpy(), contrib)
        ]

    rng = np.random.default_rng(SEED)
    per_level = {rid: [] for rid in test_ids}
    summary = []
    for level in NOISE_LEVELS:
        est, ref, ok = [], [], []
        for rid in test_ids:
            rec = load(rid)
            noisy = replace(rec, ppg=rec.ppg + rng.normal(0, level * rec.ppg.std(), len(rec.ppg)))
            w, tidal, err = predict(rate_model, error_model, record_windows(noisy))
            per_level[rid].append([[float(s), round(float(r), 2), round(float(a), 2), round(float(b), 2)] for s, r, a, b in zip(w["start"], w["ref"], tidal, err)])
            est.append(tidal); ref.append(w["ref"].to_numpy()); ok.append(err <= threshold)
        est, ref, ok = map(np.concatenate, (est, ref, ok))
        summary.append({
            "noise": level,
            "n_windows": int(len(est)),
            "answered": round(float(ok.mean()), 3),
            "mae_always_bpm": round(float(np.abs(est - ref).mean()), 2),
            "mae_answered_bpm": round(float(np.abs(est - ref)[ok].mean()), 2) if ok.any() else None,
        })
        print(summary[-1])

    data["why"] = why
    data["stress"] = {
        "noise": "white Gaussian noise added to the raw 125 Hz PPG; level is its standard deviation as a multiple of the patient's PPG standard deviation",
        "levels": NOISE_LEVELS,
        "summary": summary,
        "columns": ["start", "ref", "tidal", "predicted_error"],
        "records": per_level,
    }
    data_path.write_text(json.dumps(data))


if __name__ == "__main__":
    main()
