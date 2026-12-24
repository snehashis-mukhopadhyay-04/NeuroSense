"""NeuroSense EEG ingestion and signal-processing pipeline.

The 23-feature order is intentionally preserved for compatibility with the
existing trained Random Forest model. All model-facing signals are normalized
to 32 channels x samples at 128 Hz.
"""
from __future__ import annotations

import csv
import io
import os
import tempfile
from fractions import Fraction
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import scipy.io as sio
from scipy.signal import resample_poly, welch

try:  # Optional: enables MATLAB v7.3 files.
    import h5py  # type: ignore
except Exception:  # pragma: no cover - depends on installation
    h5py = None

FS = 128
EXPECTED_CHANNELS = 32

BANDS = {
    "delta": (1.0, 4.0),
    "theta": (4.0, 8.0),
    "alpha": (8.0, 13.0),
    "beta": (13.0, 30.0),
    "gamma": (30.0, 45.0),
}

# DO NOT reorder: this is the exact feature order used to train the model.
NOTEBOOK_FEATURES = [
    "delta_power", "delta_std",
    "theta_power", "theta_std",
    "alpha_power", "alpha_std",
    "beta_power", "beta_std",
    "gamma_power", "gamma_std",
    "total_power",
    "delta_relative_power",
    "theta_relative_power",
    "alpha_relative_power",
    "beta_relative_power",
    "gamma_relative_power",
    "theta_alpha_ratio",
    "beta_alpha_ratio",
    "theta_beta_ratio",
    "mean_amplitude",
    "std_amplitude",
    "min_amplitude",
    "max_amplitude",
]

_SIGNAL_KEYS = (
    "clean_data", "filtered_data", "filtered_eeg", "eeg_data",
    "data", "raw_eeg", "eeg_signal", "signal", "recording",
)
_FS_KEYS = ("fs", "srate", "sampling_rate", "sampling_rate_hz", "sfreq", "frequency")
_NAME_KEYS = ("channel_names", "chanlabels", "labels", "ch_names")
_SUPPORTED_EXTENSIONS = {".mat", ".edf", ".bdf", ".fif", ".set", ".csv", ".tsv"}


def _lookup(obj: Any, name: str) -> Any:
    """Read a field from dicts, scipy mat_structs, structured arrays or objects."""
    if isinstance(obj, dict):
        for key, value in obj.items():
            if str(key).lower() == name.lower():
                return value
    if isinstance(obj, np.ndarray) and obj.dtype.names:
        for key in obj.dtype.names:
            if key.lower() == name.lower():
                return obj[key]
    if hasattr(obj, "_fieldnames"):
        for key in getattr(obj, "_fieldnames", []) or []:
            if key.lower() == name.lower():
                return getattr(obj, key)
    if hasattr(obj, name):
        return getattr(obj, name)
    if isinstance(obj, np.ndarray) and obj.dtype == object and obj.size == 1:
        return _lookup(obj.item(), name)
    return None


def _unwrap(value: Any) -> Any:
    while isinstance(value, np.ndarray) and value.dtype == object and value.size == 1:
        value = value.item()
    return value


def _as_names(value: Any) -> list[str] | None:
    if value is None:
        return None
    value = _unwrap(value)
    try:
        arr = np.asarray(value).reshape(-1)
        names = []
        for item in arr:
            if isinstance(item, bytes):
                names.append(item.decode("utf-8", errors="replace").strip())
            else:
                names.append(str(item).strip())
        return names or None
    except Exception:
        return None


def _as_float_rate(value: Any) -> float | None:
    if value is None:
        return None
    try:
        array = np.asarray(_unwrap(value), dtype=float).reshape(-1)
        if array.size and np.isfinite(array[0]) and array[0] > 0:
            return float(array[0])
    except Exception:
        return None
    return None


def _orient_and_validate(data: Any) -> np.ndarray:
    """Normalize an EEG array to (32 channels, samples)."""
    try:
        eeg = np.asarray(data, dtype=np.float64)
    except Exception as exc:
        raise ValueError("The selected MATLAB variable is not numeric EEG data.") from exc

    eeg = np.squeeze(eeg)
    if eeg.ndim < 2 or eeg.ndim > 3:
        raise ValueError(f"Expected a 2D EEG matrix (or 3D epoched matrix), received shape {eeg.shape}.")

    possible_axes = [axis for axis, size in enumerate(eeg.shape) if size == EXPECTED_CHANNELS]
    if not possible_axes:
        raise ValueError(
            f"Expected exactly 32 EEG channels. Received shape {eeg.shape}; "
            "one dimension must contain 32 channels."
        )
    if len(possible_axes) > 1:
        raise ValueError(
            f"EEG channel orientation is ambiguous for shape {eeg.shape}. "
            "Please provide a matrix with only one dimension equal to 32."
        )

    channel_axis = possible_axes[0]
    eeg = np.moveaxis(eeg, channel_axis, 0).reshape(EXPECTED_CHANNELS, -1)

    if eeg.shape[1] < 128:
        raise ValueError(
            f"Recording is too short ({eeg.shape[1]} samples at the model rate). "
            "At least one second of data is required."
        )
    if not np.isfinite(eeg).all():
        raise ValueError("EEG data contains NaN or infinite values. Clean the recording before upload.")
    if np.max(np.abs(eeg)) == 0:
        raise ValueError("The uploaded EEG signal is all zeros.")
    return np.ascontiguousarray(eeg, dtype=np.float64)


def _extract_mat_signal(mat: dict[str, Any]) -> tuple[Any, float | None, list[str] | None, str]:
    clean = {key: value for key, value in mat.items() if not key.startswith("__")}
    lower_map = {key.lower(): key for key in clean}

    # First inspect the common EEGLAB-style EEG structure.
    eeg_struct = clean.get(lower_map.get("eeg", ""))
    if eeg_struct is not None:
        nested_data = _lookup(eeg_struct, "data")
        if nested_data is not None:
            rate = next((_as_float_rate(_lookup(eeg_struct, key)) for key in _FS_KEYS
                         if _as_float_rate(_lookup(eeg_struct, key)) is not None), None)
            names = next((_as_names(_lookup(eeg_struct, key)) for key in _NAME_KEYS
                          if _as_names(_lookup(eeg_struct, key))), None)
            return nested_data, rate, names, "EEG.data"

    # Prefer cleaned/filtered variables over raw data.
    for preferred in _SIGNAL_KEYS:
        actual = lower_map.get(preferred)
        if actual is not None:
            candidate = clean[actual]
            nested_data = _lookup(candidate, "data")
            if nested_data is not None:
                candidate = nested_data
            if np.asarray(_unwrap(candidate)).ndim >= 2:
                rate = next((_as_float_rate(clean[lower_map[key]]) for key in _FS_KEYS
                             if key in lower_map and _as_float_rate(clean[lower_map[key]]) is not None), None)
                names_value = next((clean[lower_map[key]] for key in _NAME_KEYS if key in lower_map), None)
                return candidate, rate, _as_names(names_value), actual

    # Fallback: identify a numeric variable whose dimensions contain 32.
    candidates = []
    for key, value in clean.items():
        try:
            arr = np.asarray(_unwrap(value))
            if arr.ndim in (2, 3) and EXPECTED_CHANNELS in arr.shape:
                candidates.append((key, value))
        except Exception:
            continue
    if len(candidates) == 1:
        key, value = candidates[0]
        rate = next((_as_float_rate(clean[lower_map[k]]) for k in _FS_KEYS
                     if k in lower_map and _as_float_rate(clean[lower_map[k]]) is not None), None)
        return value, rate, None, key
    available = list(clean.keys())
    if candidates:
        raise ValueError(f"Multiple possible 32-channel variables found: {[x[0] for x in candidates]}. Rename the intended signal to Clean_data.")
    raise ValueError(
        "No compatible 32-channel EEG matrix found. Supported names include "
        "Clean_data, clean_data, filtered_data, filtered_eeg, eeg_data, data and EEG.data. "
        f"Available variables: {available}"
    )


def _load_mat_v73(file_bytes: bytes) -> tuple[np.ndarray, dict[str, Any]]:
    if h5py is None:
        raise ValueError("This is a MATLAB v7.3 file. Install h5py with `py -m pip install h5py` to read it.")
    with h5py.File(io.BytesIO(file_bytes), "r") as handle:
        keys = [key for key in handle.keys() if not key.startswith("#")]
        lower = {key.lower(): key for key in keys}
        chosen = None
        variable_name = None
        for name in _SIGNAL_KEYS:
            if name in lower and isinstance(handle[lower[name]], h5py.Dataset):
                chosen, variable_name = handle[lower[name]][()], lower[name]
                break
        if chosen is None and "eeg" in lower:
            group = handle[lower["eeg"]]
            for nested in ("data", "Data"):
                if nested in group:
                    chosen, variable_name = group[nested][()], "EEG.data"
                    break
        if chosen is None:
            matches = []
            for key in keys:
                item = handle[key]
                if isinstance(item, h5py.Dataset) and item.ndim in (2, 3) and EXPECTED_CHANNELS in item.shape:
                    matches.append((key, item[()]))
            if len(matches) == 1:
                variable_name, chosen = matches[0]
            else:
                raise ValueError(f"Could not identify one 32-channel EEG matrix in MATLAB v7.3 file. Variables: {keys}")
        rate = None
        for name in _FS_KEYS:
            if name in lower:
                rate = _as_float_rate(handle[lower[name]][()])
                if rate:
                    break
        eeg = _orient_and_validate(np.asarray(chosen).T if np.asarray(chosen).ndim == 2 else np.asarray(chosen).transpose())
        return eeg, {"source_variable": variable_name, "input_sampling_rate_hz": rate, "channel_names": None}


def _read_mat(file_bytes: bytes) -> tuple[np.ndarray, dict[str, Any]]:
    try:
        mat = sio.loadmat(io.BytesIO(file_bytes), squeeze_me=True, struct_as_record=False)
        data, rate, names, variable = _extract_mat_signal(mat)
        eeg = _orient_and_validate(_unwrap(data))
        return eeg, {"source_variable": variable, "input_sampling_rate_hz": rate, "channel_names": names, "source_units": "as stored in MATLAB file"}
    except (NotImplementedError, ValueError) as exc:
        # Only fall back to HDF5 when the file is actually HDF5/MAT v7.3.
        if file_bytes[:8] == b"\x89HDF\r\n\x1a\n" or b"MATLAB 7.3 MAT-file" in file_bytes[:128]:
            eeg, meta = _load_mat_v73(file_bytes)
            meta["source_units"] = "as stored in MATLAB v7.3 file"
            return eeg, meta
        raise exc


def _read_csv(file_bytes: bytes, extension: str) -> tuple[np.ndarray, dict[str, Any]]:
    sep = "\t" if extension == ".tsv" else ","
    try:
        frame = pd.read_csv(io.BytesIO(file_bytes), sep=sep)
    except Exception as exc:
        raise ValueError(f"Could not parse {extension.upper()} file: {exc}") from exc
    if frame.empty:
        raise ValueError("The uploaded tabular EEG file is empty.")

    time_column = next((col for col in frame.columns if str(col).strip().lower() in {"time", "time_s", "time_seconds", "timestamp"}), None)
    detected_rate = None
    if time_column is not None:
        times = pd.to_numeric(frame[time_column], errors="coerce").dropna().to_numpy(dtype=float)
        if times.size > 2:
            diffs = np.diff(times)
            diffs = diffs[np.isfinite(diffs) & (diffs > 0)]
            if diffs.size:
                detected_rate = float(1.0 / np.median(diffs))
        frame = frame.drop(columns=[time_column])

    numeric = frame.apply(pd.to_numeric, errors="coerce")
    numeric = numeric.dropna(axis=1, how="all")
    numeric = numeric.dropna(axis=0, how="any")
    if numeric.empty:
        raise ValueError("No complete numeric EEG samples were found in the CSV/TSV file.")
    matrix = numeric.to_numpy(dtype=float)
    eeg = _orient_and_validate(matrix)
    names = [str(name) for name in numeric.columns]
    return eeg, {"source_variable": "tabular_numeric_columns", "input_sampling_rate_hz": detected_rate, "channel_names": names, "source_units": "CSV/TSV values are assumed to use the same units as model training"}


def _read_mne(file_bytes: bytes, filename: str, extension: str) -> tuple[np.ndarray, dict[str, Any]]:
    try:
        import mne  # type: ignore
    except ImportError as exc:
        raise ValueError(
            f"Reading {extension.upper()} files requires MNE. Install it with `py -m pip install mne`."
        ) from exc

    suffix = extension
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp:
            temp.write(file_bytes)
            temp_path = temp.name
        if extension == ".edf":
            raw = mne.io.read_raw_edf(temp_path, preload=True, verbose="ERROR")
        elif extension == ".bdf":
            raw = mne.io.read_raw_bdf(temp_path, preload=True, verbose="ERROR")
        elif extension == ".fif":
            raw = mne.io.read_raw_fif(temp_path, preload=True, verbose="ERROR")
        elif extension == ".set":
            raw = mne.io.read_raw_eeglab(temp_path, preload=True, verbose="ERROR")
        else:
            raise ValueError(f"Unsupported recording format: {extension}")

        picks = mne.pick_types(raw.info, eeg=True, exclude=[])
        if len(picks) != EXPECTED_CHANNELS:
            raise ValueError(f"Expected 32 EEG channels in {extension.upper()} file; found {len(picks)} EEG channels."
                             " Please exclude EOG/ECG channels or provide a 32-channel montage.")
        # MNE returns SI volts for EEG. Convert to microvolts, the common unit
        # for exported research EEG matrices, before applying the trained model.
        data = raw.get_data(picks=picks) * 1_000_000.0
        rate = float(raw.info["sfreq"])
        names = [raw.ch_names[index] for index in picks]
        return _orient_and_validate(data), {"source_variable": "MNE EEG channels", "input_sampling_rate_hz": rate,
                                            "channel_names": names, "source_units": "converted from volts to microvolts"}
    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


def _resample_to_model_rate(eeg: np.ndarray, source_rate: float) -> tuple[np.ndarray, bool]:
    if source_rate <= 90:
        raise ValueError(
            f"Sampling rate {source_rate:g} Hz is too low to preserve the 1–45 Hz model bands. "
            "Provide data recorded above 90 Hz."
        )
    if abs(source_rate - FS) < 1e-6:
        return eeg, False
    ratio = Fraction(FS / source_rate).limit_denominator(1000)
    converted = resample_poly(eeg, ratio.numerator, ratio.denominator, axis=1)
    return np.ascontiguousarray(converted, dtype=np.float64), True


def read_eeg_file(
    file_bytes: bytes,
    filename: str = "recording.mat",
    sampling_rate_hz: float | None = None,
) -> tuple[np.ndarray, dict[str, Any]]:
    """Load supported EEG file formats and return 32 x samples at 128 Hz."""
    if not file_bytes:
        raise ValueError("Uploaded file is empty.")
    extension = Path(filename or "recording.mat").suffix.lower()
    if extension not in _SUPPORTED_EXTENSIONS:
        raise ValueError(f"Unsupported file type {extension or '(no extension)'}. Supported: {', '.join(sorted(_SUPPORTED_EXTENSIONS))}.")

    if extension == ".mat":
        eeg, metadata = _read_mat(file_bytes)
    elif extension in {".csv", ".tsv"}:
        eeg, metadata = _read_csv(file_bytes, extension)
    else:
        eeg, metadata = _read_mne(file_bytes, filename, extension)

    detected_rate = metadata.get("input_sampling_rate_hz")
    source_rate = float(sampling_rate_hz or detected_rate or FS)
    if sampling_rate_hz is not None and sampling_rate_hz <= 0:
        raise ValueError("sampling_rate_hz must be greater than zero.")
    eeg, resampled = _resample_to_model_rate(eeg, source_rate)

    names = metadata.get("channel_names")
    if not names or len(names) != EXPECTED_CHANNELS:
        names = [f"Channel {index + 1:02d}" for index in range(EXPECTED_CHANNELS)]

    metadata.update({
        "filename": Path(filename).name,
        "channels": EXPECTED_CHANNELS,
        "samples": int(eeg.shape[1]),
        "input_sampling_rate_hz": round(source_rate, 6),
        "sampling_rate_hz": FS,
        "duration_seconds": round(eeg.shape[1] / FS, 4),
        "resampled_to_model_rate": bool(resampled),
        "channel_names": names,
        "model_input_shape": [EXPECTED_CHANNELS, int(eeg.shape[1])],
    })
    return eeg, metadata


def read_eeg_mat(file_bytes: bytes) -> np.ndarray:
    """Backward-compatible MATLAB loader used by older integrations."""
    eeg, _ = read_eeg_file(file_bytes, "recording.mat")
    return eeg


def _spectral_cache(eeg: np.ndarray) -> tuple[np.ndarray, np.ndarray, list[dict[str, float]]]:
    """Compute Welch once per channel; share it across PSD, band power and ML features."""
    if eeg.ndim != 2 or eeg.shape[0] != EXPECTED_CHANNELS:
        raise ValueError(f"Expected EEG shape (32, samples), received {eeg.shape}.")
    nperseg = min(256, eeg.shape[1])
    channel_spectra = []
    frequencies = None
    channel_powers: list[dict[str, float]] = []

    for channel_signal in eeg:
        freqs, psd = welch(channel_signal, fs=FS, nperseg=nperseg)
        if frequencies is None:
            frequencies = freqs
        channel_spectra.append(psd)
        powers = {}
        for band, (low, high) in BANDS.items():
            mask = (freqs >= low) & (freqs < high)
            if np.count_nonzero(mask) >= 2:
                powers[band] = float(np.trapezoid(psd[mask], freqs[mask]))
            elif np.count_nonzero(mask) == 1:
                powers[band] = float(psd[mask][0] * (high - low) / max(1, nperseg))
            else:
                powers[band] = 0.0
        channel_powers.append(powers)

    return np.asarray(frequencies), np.asarray(channel_spectra), channel_powers


def _features_from_channel_powers(eeg: np.ndarray, channel_powers: list[dict[str, float]]) -> dict[str, float]:
    features: dict[str, float] = {}
    band_means: dict[str, float] = {}
    for band in BANDS:
        values = np.asarray([channel[band] for channel in channel_powers], dtype=float)
        band_means[band] = float(np.mean(values))
        features[f"{band}_power"] = band_means[band]
        features[f"{band}_std"] = float(np.std(values))

    total = float(sum(band_means.values()))
    features["total_power"] = total
    for band in BANDS:
        features[f"{band}_relative_power"] = float(band_means[band] / (total + 1e-10))
    features["theta_alpha_ratio"] = float(features["theta_power"] / (features["alpha_power"] + 1e-10))
    features["beta_alpha_ratio"] = float(features["beta_power"] / (features["alpha_power"] + 1e-10))
    features["theta_beta_ratio"] = float(features["theta_power"] / (features["beta_power"] + 1e-10))
    features["mean_amplitude"] = float(np.mean(eeg))
    features["std_amplitude"] = float(np.std(eeg))
    features["min_amplitude"] = float(np.min(eeg))
    features["max_amplitude"] = float(np.max(eeg))

    # Guard against accidental feature drift.
    if list(features.keys()) != NOTEBOOK_FEATURES:
        raise RuntimeError("Internal feature order drift detected; model compatibility is not guaranteed.")
    return features


def analyze_eeg(eeg: np.ndarray) -> tuple[dict[str, float], dict[str, Any]]:
    """Return ML features and frequency analysis from a single Welch pass."""
    frequencies, spectra, channel_powers = _spectral_cache(eeg)
    features = _features_from_channel_powers(eeg, channel_powers)

    channel_results = []
    for index, powers in enumerate(channel_powers):
        total = float(sum(powers.values()))
        relative = {band: float(value / (total + 1e-10)) for band, value in powers.items()}
        channel_results.append({
            "channel_number": index + 1,
            "channel_name": f"Channel {index + 1:02d}",
            "absolute_power": powers,
            "relative_power": relative,
            "total_power": total,
        })

    mean_absolute = {band: float(np.mean([item["absolute_power"][band] for item in channel_results])) for band in BANDS}
    mean_total = float(sum(mean_absolute.values()))
    mean_relative = {band: float(value / (mean_total + 1e-10)) for band, value in mean_absolute.items()}
    mean_psd = np.mean(spectra, axis=0)

    frequency_result = {
        "bands": {
            band: {
                "low_hz": limits[0],
                "high_hz": limits[1],
                "absolute_power": mean_absolute[band],
                "relative_power": mean_relative[band],
            }
            for band, limits in BANDS.items()
        },
        "total_power": mean_total,
        "channels": channel_results,
        "spectrum": {
            "frequencies_hz": frequencies[(frequencies >= 1) & (frequencies <= 45)].tolist(),
            "overall_psd": mean_psd[(frequencies >= 1) & (frequencies <= 45)].tolist(),
            "channel_psd": spectra[:, (frequencies >= 1) & (frequencies <= 45)].tolist(),
        },
    }
    return features, frequency_result


def welch_spectrum(signal: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    frequencies, power = welch(signal, fs=FS, nperseg=min(256, len(signal)))
    mask = (frequencies >= 1) & (frequencies <= 45)
    return frequencies[mask], power[mask]


def band_power(signal: np.ndarray, low: float, high: float) -> float:
    frequencies, power = welch(signal, fs=FS, nperseg=min(256, len(signal)))
    mask = (frequencies >= low) & (frequencies < high)
    if not np.any(mask):
        return 0.0
    return float(np.trapezoid(power[mask], frequencies[mask]))


def calculate_channel_band_powers(signal: np.ndarray) -> dict[str, Any]:
    powers = {band: band_power(signal, low, high) for band, (low, high) in BANDS.items()}
    total = float(sum(powers.values()))
    relative = {band: float(value / (total + 1e-10)) for band, value in powers.items()}
    return {"absolute_power": powers, "relative_power": relative, "total_power": total}


def calculate_frequency_analysis(eeg: np.ndarray) -> dict[str, Any]:
    return analyze_eeg(eeg)[1]


def extract_features(eeg: np.ndarray) -> dict[str, float]:
    return analyze_eeg(eeg)[0]
