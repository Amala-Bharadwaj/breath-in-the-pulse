#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../data"
base=https://physionet.org/files/bidmc/1.0.0/bidmc_csv
for i in $(seq -w 1 53); do
  for f in Signals.csv Breaths.csv Numerics.csv Fix.txt; do
    [ -s "bidmc_${i}_$f" ] || curl -sfO "$base/bidmc_${i}_$f"
  done
done
