"""NeuroSense EEG Analysis API — optimized multi-channel backend."""
from __future__ import annotations

import hashlib
import threading
import time
from collections import OrderedDict
from pathlib import Path
from typing import Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from backend.eeg_processor import (
    BANDS,
    EXPECTED_CHANNELS,
    FS,
    NOTEBOOK_FEATURES,
    analyze_eeg as compute_eeg_analysis,
    read_eeg_file,
)

ROOT_DIR = Path(__file__).resolve().parent
MODEL_PATH = ROOT_DIR / "models" / "eeg_stress_model.pkl"
FEATURES_PATH = ROOT_DIR / "models" / "feature_columns.pkl"
MAX_UPLOAD_BYTES = 100 * 1024 * 1024
CACHE_TTL_SECONDS = 15 * 60
CACHE_MAX_RECORDINGS = 8
DEFAULT_WAVEFORM_POINTS = 1200
MAX_WAVEFORM_POINTS = 5000

model = None
feature_columns = None
model_error = None
try:
    model = joblib.load(MODEL_PATH)
    feature_columns = list(joblib.load(FEATURES_PATH))
    if feature_columns != NOTEBOOK_FEATURES:
        raise ValueError("Feature columns do not match the original 23-feature extraction order.")
    print(f"NeuroSense model loaded: {MODEL_PATH}")
except Exception as error:
    model_error = str(error)
    print(f"NeuroSense model loading error: {model_error}")

app = FastAPI(
    title="NeuroSense EEG Analysis API",
    description="32-channel EEG ingestion, signal processing, frequency analysis and cognitive stress research classification.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", "http://127.0.0.1:5173",
        "http://localhost:5174", "http://127.0.0.1:5174",
        "http://localhost:5175", "http://127.0.0.1:5175",
        "http://localhost:8000", "http://127.0.0.1:8000",
        "https://neuro-sense-one.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Small process-local TTL/LRU cache. A hash key prevents storing duplicate
# recordings repeatedly when several UI panels request the same upload.
_cache: OrderedDict[str, dict] = OrderedDict()
_cache_lock = threading.RLock()


def _cache_key(file_bytes: bytes, filename: str, sampling_rate_hz: Optional[float]) -> str:
    digest = hashlib.sha256(file_bytes).hexdigest()
    return f"{digest}:{Path(filename).suffix.lower()}:{sampling_rate_hz or 'auto'}"


def _get_recording(file_bytes: bytes, filename: str, sampling_rate_hz: Optional[float] = None) -> dict:
    key = _cache_key(file_bytes, filename, sampling_rate_hz)
    now = time.monotonic()
    with _cache_lock:
        stale = [k for k, v in _cache.items() if now - v["created_at"] > CACHE_TTL_SECONDS]
        for stale_key in stale:
            _cache.pop(stale_key, None)
        entry = _cache.get(key)
        if entry is not None:
            _cache.move_to_end(key)
            return entry

    eeg, metadata = read_eeg_file(file_bytes, filename, sampling_rate_hz)
    entry = {
        "created_at": now,
        "eeg": eeg,
        "metadata": metadata,
        "analysis": None,
        "analysis_lock": threading.Lock(),
    }
    with _cache_lock:
        _cache[key] = entry
        _cache.move_to_end(key)
        while len(_cache) > CACHE_MAX_RECORDINGS:
            _cache.popitem(last=False)
    return entry


def _get_analysis(entry: dict) -> tuple[dict, dict]:
    if entry["analysis"] is None:
        with entry["analysis_lock"]:
            if entry["analysis"] is None:
                entry["analysis"] = compute_eeg_analysis(entry["eeg"])
    return entry["analysis"]


async def _read_upload(file: UploadFile) -> bytes:
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"File exceeds the {MAX_UPLOAD_BYTES // (1024 * 1024)} MB upload limit.")
    if not file.filename:
        raise HTTPException(status_code=400, detail="Uploaded file must have a filename and supported extension.")
    return data


def _validate_channel_count(channel_count: int) -> int:
    if channel_count not in (4, 8, 16, 32):
        raise HTTPException(status_code=400, detail="channel_count must be one of 4, 8, 16 or 32.")
    return channel_count


def _downsample(signal: np.ndarray, max_points: int) -> np.ndarray:
    max_points = max(100, min(int(max_points), MAX_WAVEFORM_POINTS))
    if signal.size <= max_points:
        return signal
    indices = np.linspace(0, signal.size - 1, max_points, dtype=np.int64)
    return signal[indices]


def _channels_payload(entry: dict, channel_numbers: list[int], max_points: int) -> list[dict]:
    eeg = entry["eeg"]
    labels = entry["metadata"].get("channel_names") or [f"Channel {i:02d}" for i in range(1, 33)]
    result = []
    for number in channel_numbers:
        signal = eeg[number - 1]
        display = _downsample(signal, max_points)
        result.append({
            "channel_number": number,
            "channel_name": labels[number - 1] if number - 1 < len(labels) else f"Channel {number:02d}",
            "total_samples": int(signal.size),
            "returned_samples": int(display.size),
            "signal": np.round(display, 8).tolist(),
        })
    return result


def _prediction_payload(features: dict) -> dict:
    if model is None or feature_columns is None:
        raise HTTPException(status_code=503, detail=f"ML model is unavailable: {model_error}")
    frame = pd.DataFrame([[features[column] for column in feature_columns]], columns=feature_columns)
    prediction_code = int(model.predict(frame)[0])
    labels = {0: "Non-Stress", 1: "Task-Induced-Stress"}
    prediction = labels.get(prediction_code, f"Unknown class ({prediction_code})")
    probabilities = None
    if hasattr(model, "predict_proba"):
        values = model.predict_proba(frame)[0]
        probabilities = {
            labels.get(int(class_id), str(class_id)): round(float(probability) * 100, 2)
            for class_id, probability in zip(model.classes_, values)
        }
    return {"prediction_code": prediction_code, "prediction": prediction, "probabilities": probabilities}


def _round_frequency_result(result: dict) -> dict:
    rounded = {
        "bands": {},
        "total_power": round(float(result["total_power"]), 8),
        "channels": [],
        "spectrum": result["spectrum"],
    }
    for band, values in result["bands"].items():
        rounded["bands"][band] = {
            "low_hz": values["low_hz"],
            "high_hz": values["high_hz"],
            "absolute_power": round(float(values["absolute_power"]), 8),
            "relative_power": round(float(values["relative_power"]), 6),
        }
    for channel in result["channels"]:
        rounded["channels"].append({
            **{k: channel[k] for k in ("channel_number", "channel_name")},
            "total_power": round(float(channel["total_power"]), 8),
            "absolute_power": {k: round(float(v), 8) for k, v in channel["absolute_power"].items()},
            "relative_power": {k: round(float(v), 6) for k, v in channel["relative_power"].items()},
        })
    rounded["spectrum"] = {
        "frequencies_hz": [round(float(v), 4) for v in result["spectrum"]["frequencies_hz"]],
        "overall_psd": [round(float(v), 12) for v in result["spectrum"]["overall_psd"]],
        "channel_psd": [[round(float(v), 12) for v in row] for row in result["spectrum"]["channel_psd"]],
    }
    return rounded


@app.get("/")
def home():
    return {"message": "Welcome to NeuroSense EEG Analysis API", "status": "running", "version": "2.0.0"}


@app.get("/health")
def health_check():
    with _cache_lock:
        cache_size = len(_cache)
    return {
        "status": "healthy" if model is not None else "model_not_loaded",
        "model_loaded": model is not None,
        "model_error": model_error,
        "model_channels": EXPECTED_CHANNELS,
        "model_sampling_rate_hz": FS,
        "feature_count": len(feature_columns) if feature_columns else 0,
        "supported_formats": [".mat", ".edf", ".bdf", ".fif", ".set", ".csv", ".tsv"],
        "optional_mne_formats": "Install mne to enable EDF/BDF/FIF/SET",
        "recording_cache_entries": cache_size,
    }


@app.post("/channel-data")
async def get_channel_data(
    file: UploadFile = File(...),
    channel_number: int = Form(...),
    sampling_rate_hz: Optional[float] = Form(None),
):
    if not 1 <= channel_number <= EXPECTED_CHANNELS:
        raise HTTPException(status_code=400, detail="Channel number must be between 1 and 32.")
    try:
        data = await _read_upload(file)
        entry = await run_in_threadpool(_get_recording, data, file.filename, sampling_rate_hz)
        eeg, meta = entry["eeg"], entry["metadata"]
        signal = _downsample(eeg[channel_number - 1], DEFAULT_WAVEFORM_POINTS)
        labels = meta["channel_names"]
        return {
            "success": True,
            "filename": file.filename,
            "channel_number": channel_number,
            "channel_name": labels[channel_number - 1],
            "sampling_rate_hz": FS,
            "input_sampling_rate_hz": meta["input_sampling_rate_hz"],
            "total_samples": int(eeg.shape[1]),
            "returned_samples": int(signal.size),
            "duration_seconds": meta["duration_seconds"],
            "signal": np.round(signal, 8).tolist(),
            "metadata": meta,
            "disclaimer": "Recorded signal from the uploaded file; display may be downsampled.",
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    finally:
        await file.close()


@app.post("/channels-data")
async def get_channels_data(
    file: UploadFile = File(...),
    channel_count: int = Form(32),
    channel_numbers: Optional[str] = Form(None),
    max_points: int = Form(DEFAULT_WAVEFORM_POINTS),
    sampling_rate_hz: Optional[float] = Form(None),
):
    """Return 4, 8, 16 or all 32 waveforms from one uploaded recording."""
    _validate_channel_count(channel_count)
    try:
        data = await _read_upload(file)
        entry = await run_in_threadpool(_get_recording, data, file.filename, sampling_rate_hz)
        if channel_numbers:
            try:
                selected = [int(item.strip()) for item in channel_numbers.split(",") if item.strip()]
            except ValueError as exc:
                raise HTTPException(status_code=400, detail="channel_numbers must be comma-separated integers.") from exc
            if not selected or len(selected) > 32 or len(set(selected)) != len(selected) or any(n < 1 or n > 32 for n in selected):
                raise HTTPException(status_code=400, detail="Select between 1 and 32 unique channel numbers in the range 1–32.")
        else:
            selected = list(range(1, channel_count + 1))
        return {
            "success": True,
            "filename": file.filename,
            "channels_total": EXPECTED_CHANNELS,
            "channels_returned": len(selected),
            "selected_channels": selected,
            "sampling_rate_hz": FS,
            "input_sampling_rate_hz": entry["metadata"]["input_sampling_rate_hz"],
            "duration_seconds": entry["metadata"]["duration_seconds"],
            "downsampled": entry["eeg"].shape[1] > max_points,
            "channel_data": await run_in_threadpool(_channels_payload, entry, selected, max_points),
            "metadata": entry["metadata"],
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    finally:
        await file.close()


@app.post("/frequency-analysis")
async def frequency_analysis(
    file: UploadFile = File(...),
    sampling_rate_hz: Optional[float] = Form(None),
):
    try:
        data = await _read_upload(file)
        entry = await run_in_threadpool(_get_recording, data, file.filename, sampling_rate_hz)
        _, result = await run_in_threadpool(_get_analysis, entry)
        rounded = _round_frequency_result(result)
        return {
            "success": True,
            "filename": file.filename,
            "channels": EXPECTED_CHANNELS,
            "samples": entry["eeg"].shape[1],
            "sampling_rate_hz": FS,
            "input_sampling_rate_hz": entry["metadata"]["input_sampling_rate_hz"],
            "duration_seconds": entry["metadata"]["duration_seconds"],
            "frequency_bands": {name: {"low_hz": limits[0], "high_hz": limits[1]} for name, limits in BANDS.items()},
            "overall": {"bands": rounded["bands"], "total_power": rounded["total_power"]},
            "channel_results": rounded["channels"],
            "spectrum": rounded["spectrum"],
            "metadata": entry["metadata"],
            "disclaimer": "Welch PSD and band power are research measurements, not a clinical assessment.",
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    finally:
        await file.close()


@app.post("/analyze")
async def analyze_eeg(
    file: UploadFile = File(...),
    sampling_rate_hz: Optional[float] = Form(None),
):
    try:
        data = await _read_upload(file)
        entry = await run_in_threadpool(_get_recording, data, file.filename, sampling_rate_hz)
        features, _ = await run_in_threadpool(_get_analysis, entry)
        prediction = await run_in_threadpool(_prediction_payload, features)
        return {
            "success": True,
            "filename": file.filename,
            **prediction,
            "channels": EXPECTED_CHANNELS,
            "samples": entry["eeg"].shape[1],
            "sampling_rate_hz": FS,
            "input_sampling_rate_hz": entry["metadata"]["input_sampling_rate_hz"],
            "duration_seconds": entry["metadata"]["duration_seconds"],
            "features": {key: round(float(value), 6) for key, value in features.items()},
            "metadata": entry["metadata"],
            "disclaimer": "Research prototype only. This result is not a medical diagnosis.",
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    finally:
        await file.close()


@app.post("/recording-bundle")
async def recording_bundle(
    file: UploadFile = File(...),
    channel_count: int = Form(32),
    max_points: int = Form(DEFAULT_WAVEFORM_POINTS),
    include_prediction: bool = Form(True),
    sampling_rate_hz: Optional[float] = Form(None),
):
    """One-upload endpoint for waveforms + PSD/bands + optional ML prediction."""
    _validate_channel_count(channel_count)
    try:
        data = await _read_upload(file)
        entry = await run_in_threadpool(_get_recording, data, file.filename, sampling_rate_hz)
        features, frequency = await run_in_threadpool(_get_analysis, entry)
        prediction = await run_in_threadpool(_prediction_payload, features) if include_prediction else None
        selected = list(range(1, channel_count + 1))
        rounded = _round_frequency_result(frequency)
        return {
            "success": True,
            "filename": file.filename,
            "metadata": entry["metadata"],
            "channels_total": EXPECTED_CHANNELS,
            "channels_returned": len(selected),
            "selected_channels": selected,
            "channel_data": await run_in_threadpool(_channels_payload, entry, selected, max_points),
            "frequency_analysis": {
                "frequency_bands": {name: {"low_hz": limits[0], "high_hz": limits[1]} for name, limits in BANDS.items()},
                "overall": {"bands": rounded["bands"], "total_power": rounded["total_power"]},
                "channel_results": rounded["channels"],
                "spectrum": rounded["spectrum"],
            },
            "classification": prediction,
            "features": {key: round(float(value), 6) for key, value in features.items()} if include_prediction else None,
            "disclaimer": "Research prototype. Visualizations and model outputs are not a medical diagnosis.",
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    finally:
        await file.close()


@app.delete("/cache")
def clear_cache():
    """Clear process-local recording cache (useful after replacing datasets)."""
    with _cache_lock:
        removed = len(_cache)
        _cache.clear()
    return {"success": True, "cleared_recordings": removed}
