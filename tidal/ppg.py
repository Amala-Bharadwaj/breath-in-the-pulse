import numpy as np
from scipy.interpolate import interp1d
from scipy.signal import butter, filtfilt, find_peaks, welch

from .data import FS

RESAMPLE_HZ = 4.0
RR_BAND_HZ = (4 / 60, 45 / 60)
MODULATIONS = ("riiv", "riav", "rifv")


def _bandpass(x: np.ndarray, lo: float, hi: float, fs: float, order: int = 3) -> np.ndarray:
    b, a = butter(order, [lo, hi], btype="band", fs=fs)
    return filtfilt(b, a, x)


def detect_beats(ppg: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Return sample indices of pulse peaks and of the trough preceding each peak."""
    filtered = _bandpass(ppg, 0.5, 8.0, FS)
    prominence = 0.3 * np.std(filtered)
    peaks, _ = find_peaks(filtered, distance=int(0.33 * FS), prominence=prominence)
    peaks = peaks[1:]
    troughs = np.array([p0 + np.argmin(filtered[p0:p1]) for p0, p1 in zip(np.r_[0, peaks[:-1]], peaks)])
    return peaks, troughs


def modulation_series(ppg: np.ndarray) -> tuple[np.ndarray, dict[str, np.ndarray], float]:
    """Respiratory modulations of the PPG, resampled to a uniform grid.

    riiv: baseline intensity (peak value of the unfiltered signal)
    riav: pulse amplitude (peak minus preceding trough)
    rifv: pulse interval
    """
    peaks, troughs = detect_beats(ppg)
    lowpassed = filtfilt(*butter(3, 8.0, btype="low", fs=FS), ppg)
    t = peaks / FS
    raw = {
        "riiv": lowpassed[peaks],
        "riav": lowpassed[peaks] - lowpassed[troughs],
        "rifv": np.r_[np.nan, np.diff(t)],
    }
    grid = np.arange(t[1], t[-1], 1 / RESAMPLE_HZ)
    series = {}
    for name, values in raw.items():
        ok = np.isfinite(values)
        resampled = interp1d(t[ok], values[ok], kind="linear", bounds_error=False, fill_value="extrapolate")(grid)
        series[name] = _bandpass(resampled - resampled.mean(), *RR_BAND_HZ, RESAMPLE_HZ, order=2)
    heart_rate = 60.0 / np.median(np.diff(t))
    return grid, series, heart_rate


def spectral_rr(x: np.ndarray) -> tuple[float, float]:
    """Dominant breathing rate (breaths/min) and the share of in-band power at that peak."""
    f, p = welch(x, fs=RESAMPLE_HZ, nperseg=len(x), nfft=2048, window="hann")
    band = (f >= RR_BAND_HZ[0]) & (f <= RR_BAND_HZ[1])
    f, p = f[band], p[band]
    i = int(np.argmax(p))
    near = np.abs(f - f[i]) <= 0.02
    return 60.0 * f[i], float(p[near].sum() / p.sum())
