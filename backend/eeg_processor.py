import io

import numpy as np
import scipy.io as sio

from scipy.signal import welch


# --------------------------------------------------
# EEG CONFIGURATION
# --------------------------------------------------
FS = 128
EXPECTED_CHANNELS = 32


# --------------------------------------------------
# EEG FREQUENCY BANDS
# --------------------------------------------------
BANDS = {
    "delta": (1, 4),
    "theta": (4, 8),
    "alpha": (8, 13),
    "beta": (13, 30),
    "gamma": (30, 45),
}


# --------------------------------------------------
# ORIGINAL NOTEBOOK FEATURE ORDER
# --------------------------------------------------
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


# --------------------------------------------------
# READ EEG MATLAB FILE
# --------------------------------------------------
def read_eeg_mat(file_bytes):

    mat = sio.loadmat(io.BytesIO(file_bytes))

    if "Clean_data" not in mat:
        available = [
            key for key in mat.keys()
            if not key.startswith("__")
        ]

        raise ValueError(
            f"Clean_data variable not found. Available: {available}"
        )

    eeg = np.asarray(
        mat["Clean_data"],
        dtype=np.float64,
    )

    eeg = np.squeeze(eeg)

    if eeg.ndim != 2:
        raise ValueError(
            f"Expected 2D EEG data, received shape {eeg.shape}"
        )

    # Ensure the data shape is (32 channels, samples).
    if eeg.shape[0] != EXPECTED_CHANNELS:

        if eeg.shape[1] == EXPECTED_CHANNELS:
            eeg = eeg.T

        else:
            raise ValueError(
                f"Expected 32 channels, received shape {eeg.shape}"
            )

    if eeg.shape[1] < 2:
        raise ValueError("Recording contains too few samples.")

    if not np.isfinite(eeg).all():
        raise ValueError("EEG data contains invalid values.")

    return eeg


# --------------------------------------------------
# WELCH POWER SPECTRAL DENSITY
# --------------------------------------------------
def welch_spectrum(signal):
    """
    Calculate actual Welch Power Spectral Density.

    Returns frequency bins between 1 Hz and 45 Hz.
    """

    frequencies, power = welch(
        signal,
        fs=FS,
        nperseg=min(256, len(signal)),
    )

    mask = (
        (frequencies >= 1)
        & (frequencies <= 45)
    )

    return frequencies[mask], power[mask]


# --------------------------------------------------
# CALCULATE POWER IN A FREQUENCY BAND
# --------------------------------------------------
def band_power(signal, low, high):

    frequencies, power = welch(
        signal,
        fs=FS,
        nperseg=min(256, len(signal)),
    )

    mask = (
        (frequencies >= low)
        & (frequencies < high)
    )

    if not np.any(mask):
        return 0.0

    return float(
        np.trapezoid(
            power[mask],
            frequencies[mask],
        )
    )


# --------------------------------------------------
# CALCULATE ONE CHANNEL'S FREQUENCY BAND POWERS
# --------------------------------------------------
def calculate_channel_band_powers(signal):

    powers = {
        band: band_power(signal, low, high)
        for band, (low, high) in BANDS.items()
    }

    total_power = float(sum(powers.values()))

    relative = {
        band: float(
            value / (total_power + 1e-10)
        )
        for band, value in powers.items()
    }

    return {
        "absolute_power": powers,
        "relative_power": relative,
        "total_power": total_power,
    }


# --------------------------------------------------
# COMPLETE FREQUENCY ANALYSIS
# --------------------------------------------------
def calculate_frequency_analysis(eeg):
    """
    Calculate frequency-band powers for all EEG channels.

    Also returns actual Welch PSD values for the spectrum graph.
    """

    channel_results = []
    channel_spectra = []

    common_frequencies = None

    for index in range(eeg.shape[0]):

        signal = eeg[index]

        # Calculate frequency band powers.
        result = calculate_channel_band_powers(signal)

        channel_results.append({
            "channel_number": index + 1,
            "channel_name": f"Channel {index + 1:02d}",
            **result,
        })

        # Calculate actual PSD spectrum.
        frequencies, psd = welch_spectrum(signal)

        if common_frequencies is None:
            common_frequencies = frequencies

        channel_spectra.append(psd)

    # Convert channel spectra into NumPy array.
    spectra = np.asarray(channel_spectra)

    # Average PSD across all channels.
    mean_spectrum = np.mean(
        spectra,
        axis=0,
    )

    # Calculate average absolute band powers.
    mean_absolute = {
        band: float(
            np.mean([
                item["absolute_power"][band]
                for item in channel_results
            ])
        )
        for band in BANDS
    }

    mean_total = float(
        sum(mean_absolute.values())
    )

    # Calculate relative band powers.
    mean_relative = {
        band: float(
            value / (mean_total + 1e-10)
        )
        for band, value in mean_absolute.items()
    }

    return {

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

        # Actual spectrum data for frontend visualization.
        "spectrum": {
            "frequencies_hz": common_frequencies.tolist(),

            "overall_psd": mean_spectrum.tolist(),

            "channel_psd": spectra.tolist(),
        },
    }


# --------------------------------------------------
# ORIGINAL 23 ML FEATURES
# --------------------------------------------------
def extract_features(eeg):

    features = {}
    band_values = {}

    # Calculate band powers and standard deviations.
    for band, (low, high) in BANDS.items():

        channel_powers = [
            band_power(
                eeg[channel],
                low,
                high,
            )
            for channel in range(eeg.shape[0])
        ]

        band_values[band] = np.asarray(
            channel_powers
        )

        features[f"{band}_power"] = float(
            np.mean(band_values[band])
        )

        features[f"{band}_std"] = float(
            np.std(band_values[band])
        )

    # Total power.
    total_power = sum(
        features[f"{band}_power"]
        for band in BANDS
    )

    features["total_power"] = float(
        total_power
    )

    # Relative band powers.
    for band in BANDS:

        features[f"{band}_relative_power"] = (
            features[f"{band}_power"]
            / (total_power + 1e-10)
        )

    # Frequency ratios.
    features["theta_alpha_ratio"] = (
        features["theta_power"]
        / (features["alpha_power"] + 1e-10)
    )

    features["beta_alpha_ratio"] = (
        features["beta_power"]
        / (features["alpha_power"] + 1e-10)
    )

    features["theta_beta_ratio"] = (
        features["theta_power"]
        / (features["beta_power"] + 1e-10)
    )

    # Amplitude-based features.
    features["mean_amplitude"] = float(
        np.mean(eeg)
    )

    features["std_amplitude"] = float(
        np.std(eeg)
    )

    features["min_amplitude"] = float(
        np.min(eeg)
    )

    features["max_amplitude"] = float(
        np.max(eeg)
    )

    return features