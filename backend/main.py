from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from eeg_processor import (
    read_eeg_mat,
    extract_features,
    calculate_frequency_analysis,
    BANDS,
    NOTEBOOK_FEATURES,
    FS,
)

# --------------------------------------------------
# PROJECT PATHS
# --------------------------------------------------
ROOT_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT_DIR / "models" / "eeg_stress_model.pkl"
FEATURES_PATH = ROOT_DIR / "models" / "feature_columns.pkl"

# --------------------------------------------------
# LOAD TRAINED MODEL
# --------------------------------------------------
model = None
feature_columns = None
model_error = None

try:
    model = joblib.load(MODEL_PATH)
    feature_columns = joblib.load(FEATURES_PATH)

    if list(feature_columns) != NOTEBOOK_FEATURES:
        raise ValueError(
            "Feature columns do not match the EEG feature extraction order."
        )

    print("EEG model loaded successfully!")

except Exception as error:
    model_error = str(error)
    print(f"Model loading error: {model_error}")

# --------------------------------------------------
# FASTAPI APPLICATION
# --------------------------------------------------
app = FastAPI(
    title="NeuroSense EEG Analysis API",
    description="Machine Learning-Based Cognitive Stress Detection",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://neuro-sense-one.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Welcome to NeuroSense EEG Analysis API",
        "status": "running",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy" if model is not None else "model_not_loaded",
        "model_loaded": model is not None,
        "model_error": model_error,
    }


# --------------------------------------------------
# REAL EEG CHANNEL DATA ENDPOINT
# --------------------------------------------------
@app.post("/channel-data")
async def get_channel_data(
    file: UploadFile = File(...),
    channel_number: int = Form(...),
):
    """Return a downsampled representation of one actual EEG channel."""

    if not file.filename or not file.filename.lower().endswith(".mat"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a MATLAB .mat EEG file.",
        )

    if not 1 <= channel_number <= 32:
        raise HTTPException(
            status_code=400,
            detail="Channel number must be between 1 and 32.",
        )

    try:
        file_bytes = await file.read()

        if not file_bytes:
            raise ValueError("Uploaded file is empty.")

        eeg = read_eeg_mat(file_bytes)
        channel_signal = eeg[channel_number - 1]

        max_points = 1200

        if channel_signal.size > max_points:
            indices = np.linspace(
                0,
                channel_signal.size - 1,
                max_points,
                dtype=np.int64,
            )
            displayed_signal = channel_signal[indices]
        else:
            displayed_signal = channel_signal

        return {
            "success": True,
            "filename": file.filename,
            "channel_number": channel_number,
            "channel_name": f"Channel {channel_number:02d}",
            "sampling_rate_hz": FS,
            "total_samples": int(channel_signal.size),
            "returned_samples": int(displayed_signal.size),
            "duration_seconds": round(channel_signal.size / FS, 2),
            "signal": [
                round(float(value), 8)
                for value in displayed_signal
            ],
            "disclaimer": (
                "Recorded signal values from the uploaded file. "
                "Display is downsampled when recordings exceed 1200 points."
            ),
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not retrieve EEG channel: {str(error)}",
        )

    finally:
        await file.close()


# --------------------------------------------------
# REAL EEG FREQUENCY ANALYSIS ENDPOINT
# --------------------------------------------------
@app.post("/frequency-analysis")
async def frequency_analysis(file: UploadFile = File(...)):
    """
    Calculate absolute and relative power in the five EEG frequency bands.
    Returns the 32 channel results plus an across-channel summary.
    """

    if not file.filename or not file.filename.lower().endswith(".mat"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a MATLAB .mat EEG file.",
        )

    try:
        file_bytes = await file.read()

        if not file_bytes:
            raise ValueError("Uploaded file is empty.")

        eeg = read_eeg_mat(file_bytes)
        result = calculate_frequency_analysis(eeg)

        # Round response values for a compact, readable API payload.
        for band_data in result["bands"].values():
            band_data["absolute_power"] = round(
                band_data["absolute_power"], 8
            )
            band_data["relative_power"] = round(
                band_data["relative_power"], 6
            )

        result["total_power"] = round(result["total_power"], 8)

        for channel in result["channels"]:
            channel["total_power"] = round(
                channel["total_power"], 8
            )

            channel["absolute_power"] = {
                key: round(value, 8)
                for key, value in channel["absolute_power"].items()
            }

            channel["relative_power"] = {
                key: round(value, 6)
                for key, value in channel["relative_power"].items()
            }

        return {
            "success": True,
            "filename": file.filename,
            "channels": eeg.shape[0],
            "samples": eeg.shape[1],
            "sampling_rate_hz": FS,
            "duration_seconds": round(eeg.shape[1] / FS, 2),

            "frequency_bands": {
                name: {
                    "low_hz": limits[0],
                    "high_hz": limits[1],
                }
                for name, limits in BANDS.items()
            },

            "overall": {
                "bands": result["bands"],
                "total_power": result["total_power"],
            },

            "channel_results": result["channels"],

            # Actual Welch PSD values for the 1–45 Hz spectrum graph.
            "spectrum": {
                "frequencies_hz": [
                    round(float(value), 4)
                    for value in result["spectrum"]["frequencies_hz"]
                ],

                "overall_psd": [
                    round(float(value), 12)
                    for value in result["spectrum"]["overall_psd"]
                ],

                "channel_psd": [
                    [
                        round(float(value), 12)
                        for value in channel_values
                    ]
                    for channel_values in result["spectrum"]["channel_psd"]
                ],
            },

            "disclaimer": (
                "Frequency-band power is calculated from the uploaded EEG "
                "recording using Welch PSD. These measurements are for "
                "research visualization and are not a clinical assessment."
            ),
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"EEG frequency analysis failed: {str(error)}",
        )

    finally:
        await file.close()


# --------------------------------------------------
# EEG ANALYSIS ENDPOINT (EXISTING MODEL FLOW)
# --------------------------------------------------
@app.post("/analyze")
async def analyze_eeg(file: UploadFile = File(...)):

    if model is None or feature_columns is None:
        raise HTTPException(
            status_code=500,
            detail=f"ML model is unavailable: {model_error}",
        )

    if not file.filename or not file.filename.lower().endswith(".mat"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a MATLAB .mat EEG file.",
        )

    try:
        file_bytes = await file.read()

        if not file_bytes:
            raise ValueError("Uploaded file is empty.")

        eeg = read_eeg_mat(file_bytes)
        features = extract_features(eeg)

        feature_frame = pd.DataFrame(
            [[features[column] for column in feature_columns]],
            columns=feature_columns,
        )

        prediction_code = int(model.predict(feature_frame)[0])

        labels = {
            0: "Non-Stress",
            1: "Task-Induced-Stress",
        }

        prediction = labels.get(
            prediction_code,
            f"Unknown class ({prediction_code})",
        )

        probabilities = None

        if hasattr(model, "predict_proba"):
            probability_values = model.predict_proba(feature_frame)[0]

            probabilities = {
                labels.get(int(class_id), str(class_id)):
                    round(float(probability) * 100, 2)

                for class_id, probability
                in zip(model.classes_, probability_values)
            }

        channels, samples = eeg.shape

        return {
            "success": True,
            "filename": file.filename,
            "prediction_code": prediction_code,
            "prediction": prediction,
            "channels": channels,
            "samples": samples,
            "sampling_rate_hz": FS,
            "duration_seconds": round(samples / FS, 2),

            "features": {
                key: round(float(value), 6)
                for key, value in features.items()
            },

            "probabilities": probabilities,

            "disclaimer": (
                "Research prototype only. "
                "This result is not a medical diagnosis."
            ),
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"EEG analysis failed: {str(error)}",
        )

    finally:
        await file.close()