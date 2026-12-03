"""Design comparisons by grouped cross-validation on training subjects only.

Usage: python -m tidal.develop
"""
import json

import numpy as np
from sklearn.model_selection import GroupKFold

from .evaluate import FEATURES, ROOT, regressor, split_subjects
from .features import EXTRA, add_agreement, build_table

TARGET_COVERAGE = (1.0, 0.8, 0.6)


def mae_at_coverage(err, score, coverage):
    keep = score <= np.quantile(score, coverage)
    return float(np.abs(err[keep]).mean())


def main():
    table = add_agreement(build_table())
    train_ids, _ = split_subjects()
    train = table[table.rid.isin(train_ids)].reset_index(drop=True)
    y, groups = train["ref"].to_numpy(), train["rid"].to_numpy()

    oof = {k: np.zeros(len(train)) for k in ("base", "extra", "err_model")}
    for fit_idx, val_idx in GroupKFold(5).split(train, y, groups):
        fit, val = train.iloc[fit_idx], train.iloc[val_idx]
        oof["base"][val_idx] = regressor().fit(fit[FEATURES], fit["ref"]).predict(val[FEATURES])
        oof["extra"][val_idx] = regressor().fit(fit[FEATURES + EXTRA], fit["ref"]).predict(val[FEATURES + EXTRA])

        inner = np.zeros(len(fit))
        for a, b in GroupKFold(4).split(fit, groups=fit["rid"]):
            inner[b] = regressor().fit(fit.iloc[a][FEATURES + EXTRA], fit.iloc[a]["ref"]).predict(fit.iloc[b][FEATURES + EXTRA])
        err_model = regressor().fit(fit[FEATURES + EXTRA], np.abs(inner - fit["ref"]))
        oof["err_model"][val_idx] = err_model.predict(val[FEATURES + EXTRA])

    rows = {}
    for pred_name in ("base", "extra"):
        err = oof[pred_name] - y
        for gate_name, score in {
            "spread of 3": train["spread"].to_numpy(),
            "closest pair": train["min_pair_diff"].to_numpy(),
            "RIIV vs RIAV": train["riiv_riav_diff"].to_numpy(),
            "predicted error": oof["err_model"],
        }.items():
            rows[f"{pred_name} / {gate_name}"] = {f"{int(c * 100)}%": round(mae_at_coverage(err, score, c), 2) for c in TARGET_COVERAGE}

    width = max(map(len, rows))
    print(f"{'predictor / abstention score':<{width}}  " + "  ".join(f"MAE@{int(c * 100)}%" for c in TARGET_COVERAGE))
    for name, r in rows.items():
        print(f"{name:<{width}}  " + "  ".join(f"{v:7.2f}" for v in r.values()))
    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "results" / "development_cv.json").write_text(json.dumps(rows, indent=2))


if __name__ == "__main__":
    main()
