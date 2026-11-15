import io
import joblib
import numpy as np
import pandas as pd
import scipy.io as sio
import streamlit as st
import plotly.graph_objects as go
from plotly.subplots import make_subplots
from scipy.signal import welch

# ============================================================
# NeuroSense 2.0 | EEG Cognitive Stress Analysis
# Research prototype: one full recording -> 23 features -> one prediction
# ============================================================

st.set_page_config(
    page_title="NeuroSense | Cognitive Stress Intelligence",
    page_icon="🧠",
    layout="wide",
    initial_sidebar_state="expanded",
)

MODEL_PATH = "models/eeg_stress_model.pkl"
FEATURES_PATH = "models/feature_columns.pkl"
FS = 128
EXPECTED_CHANNELS = 32

BANDS = {
    "Delta": (1, 4),
    "Theta": (4, 8),
    "Alpha": (8, 13),
    "Beta": (13, 30),
    "Gamma": (30, 45),
}
LABELS = {0: "Non-Stress", 1: "Task-Induced-Stress"}

NOTEBOOK_FEATURES = [
    "delta_power", "delta_std",
    "theta_power", "theta_std",
    "alpha_power", "alpha_std",
    "beta_power", "beta_std",
    "gamma_power", "gamma_std",
    "total_power",
    "delta_relative_power", "theta_relative_power",
    "alpha_relative_power", "beta_relative_power",
    "gamma_relative_power",
    "theta_alpha_ratio", "beta_alpha_ratio", "theta_beta_ratio",
    "mean_amplitude", "std_amplitude", "min_amplitude", "max_amplitude",
]

# ----------------------------- STYLE -----------------------------

st.markdown("""
<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');

:root {
    --bg: #080d1a;
    --panel: rgba(17, 27, 49, .78);
    --panel-2: rgba(21, 34, 61, .78);
    --line: rgba(124, 163, 220, .17);
    --text: #edf4ff;
    --muted: #9aacc8;
    --cyan: #42d9f5;
    --blue: #648cff;
    --violet: #a77bff;
    --pink: #f08bd5;
    --mono: 'IBM Plex Mono', monospace;
}
html, body, [class*="css"] {
    font-family: 'DM Sans', sans-serif;
}
.stApp {
    background:
      radial-gradient(ellipse at 8% 8%, rgba(35, 110, 190, .24), transparent 34%),
      radial-gradient(ellipse at 92% 18%, rgba(125, 75, 205, .20), transparent 32%),
      radial-gradient(ellipse at 50% 95%, rgba(28, 190, 190, .08), transparent 38%),
      linear-gradient(145deg, #050914 0%, #0a1224 52%, #080b18 100%);
    background-size: 140% 140%;
    animation: ambientShift 18s ease-in-out infinite alternate;
    color: var(--text);
}
@keyframes ambientShift {
    0% { background-position: 0% 0%; }
    100% { background-position: 100% 80%; }
}
@keyframes riseIn {
    from { opacity: 0; transform: translateY(16px); }
    to { opacity: 1; transform: translateY(0); }
}
@keyframes pulseGlow {
    0%, 100% { opacity: .55; transform: scaleX(.96); }
    50% { opacity: 1; transform: scaleX(1); }
}
@keyframes signalFlow {
    from { stroke-dashoffset: 0; }
    to { stroke-dashoffset: -220; }
}
@keyframes floatBrain {
    0%, 100% { transform: translateY(0) rotate(-3deg); }
    50% { transform: translateY(-12px) rotate(3deg); }
}
[data-testid="stHeader"] { background: rgba(7, 12, 25, .72); }
[data-testid="stSidebar"] {
    background: linear-gradient(180deg, rgba(11, 19, 37, .98), rgba(12, 15, 32, .98));
    border-right: 1px solid var(--line);
}
[data-testid="stSidebar"] > div:first-child { padding-top: 1.1rem; }
.block-container {
    padding-top: 1.5rem;
    padding-bottom: 3.5rem;
    max-width: 1500px;
    animation: riseIn .55s ease both;
}
[data-testid="stVerticalBlock"] > [data-testid="stElementContainer"] {
    min-width: 0;
}
[data-testid="stHorizontalBlock"] { gap: 1rem; }
[data-testid="stSidebar"] .stButton > button {
    min-height: 48px;
    text-align: left;
    border-radius: 13px;
    letter-spacing: .01em;
}
[data-testid="stSidebar"] .stButton > button[kind="primary"] {
    box-shadow: 0 8px 24px rgba(49, 132, 235, .22);
}
[data-testid="stSidebar"] [data-testid="stMarkdownContainer"] p {
    line-height: 1.55;
}
h1, h2, h3, h4 { font-family: 'Space Grotesk', sans-serif !important; color: #f2f7ff; }
code, pre, .mono { font-family: 'IBM Plex Mono', monospace !important; }
h1 { letter-spacing: -1.5px; }
p, label, .stMarkdown { color: #d9e5f8; }
div[data-testid="stMetric"] {
    background: linear-gradient(145deg, rgba(22, 39, 69, .82), rgba(14, 24, 45, .88));
    border: 1px solid var(--line);
    padding: 18px 20px;
    border-radius: 17px;
    box-shadow: 0 10px 35px rgba(0,0,0,.12);
    min-width: 0;
    transition: transform .2s ease, border-color .2s ease;
}
div[data-testid="stMetric"]:hover {
    transform: translateY(-2px);
    border-color: rgba(85,223,245,.38);
}
div[data-testid="stMetricLabel"] { color: #9fb4d3; }
div[data-testid="stMetricValue"] { color: #f5f9ff; font-family: 'Space Grotesk', sans-serif; }
.ns-card {
    background: linear-gradient(145deg, rgba(22, 38, 68, .78), rgba(13, 23, 43, .84));
    border: 1px solid rgba(116, 161, 222, .22);
    border-radius: 20px;
    padding: 22px 24px;
    box-shadow: 0 14px 42px rgba(0,0,0,.18);
    margin-bottom: 14px;
    transition: transform .22s ease, border-color .22s ease, background .22s ease;
    animation: riseIn .5s ease both;
}
.ns-card:hover {
    transform: translateY(-3px);
    border-color: rgba(85,223,245,.42);
    background: linear-gradient(145deg, rgba(25, 45, 79, .88), rgba(15, 27, 51, .92));
}
.ns-hero {
    position: relative;
    overflow: hidden;
    isolation: isolate;
    background:
      radial-gradient(circle at 82% 24%, rgba(83, 116, 255, .30), transparent 30%),
      radial-gradient(circle at 72% 100%, rgba(54, 217, 245, .12), transparent 36%),
      linear-gradient(120deg, rgba(13, 34, 65, .97), rgba(24, 20, 59, .96));
    border: 1px solid rgba(109, 163, 255, .30);
    border-radius: 28px;
    padding: clamp(28px, 4vw, 54px);
    margin-bottom: 24px;
    box-shadow: 0 24px 75px rgba(0,0,0,.30);
    animation: riseIn .7s ease both;
}
.ns-hero:after {
    content: "";
    position: absolute;
    z-index: -1;
    width: 440px; height: 440px;
    right: -110px; top: -190px;
    border: 1px solid rgba(95,226,246,.18);
    border-radius: 50%;
    box-shadow: 0 0 0 34px rgba(95,226,246,.025), 0 0 0 70px rgba(167,123,255,.025);
}
.hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(230px, .65fr);
    align-items: center;
    gap: 22px;
}
.hero-visual {
    min-height: 210px;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
}
.brain-orbit {
    width: min(100%, 300px);
    aspect-ratio: 1;
    border: 1px solid rgba(95,226,246,.22);
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: radial-gradient(circle, rgba(77,120,210,.16), rgba(8,15,32,.10) 65%);
    box-shadow: inset 0 0 50px rgba(73,184,245,.08), 0 0 65px rgba(78,132,255,.12);
    animation: floatBrain 7s ease-in-out infinite;
}
.brain-symbol {
    font-size: clamp(5rem, 10vw, 8rem);
    filter: drop-shadow(0 0 22px rgba(88,218,255,.45));
}
.hero-signal {
    position: absolute;
    width: 112%;
    height: 70px;
    left: -6%;
    bottom: 8px;
    opacity: .9;
}
.hero-signal path {
    fill: none;
    stroke: #55dff5;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-dasharray: 12 8;
    animation: signalFlow 8s linear infinite;
}
@media (max-width: 760px) {
    .hero-grid { grid-template-columns: 1fr; }
    .hero-visual { min-height: 180px; }
    .brain-orbit { width: 190px; }
}
.eyebrow {
    color: #69e2f7; text-transform: uppercase; letter-spacing: 2.2px;
    font-size: .76rem; font-weight: 700;
}
.hero-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: clamp(2.2rem, 5vw, 4rem);
    font-weight: 700; line-height: 1.02; letter-spacing: -2px;
    color: #f5f8ff; margin: 12px 0;
}
.hero-copy { color: #bdcce4; font-size: 1.05rem; max-width: 760px; line-height: 1.7; }
.pill {
    display: inline-block; padding: 7px 12px; border-radius: 100px;
    color: #a8efff; background: rgba(54, 196, 230, .1);
    border: 1px solid rgba(54, 196, 230, .28); font-size: .8rem; margin: 5px 6px 0 0;
}
.section-kicker { color: #69dff5; font-weight: 700; letter-spacing: 1.5px; font-size: .76rem; text-transform: uppercase; }
.muted { color: #9aacc8; }
.result-stress {
    border: 1px solid rgba(255, 178, 91, .35);
    background: linear-gradient(120deg, rgba(115, 65, 29, .28), rgba(65, 38, 36, .36));
    border-radius: 18px; padding: 22px;
}
.result-calm {
    border: 1px solid rgba(66, 217, 180, .32);
    background: linear-gradient(120deg, rgba(24, 105, 91, .22), rgba(20, 63, 69, .3));
    border-radius: 18px; padding: 22px;
}
div.stButton > button, div.stDownloadButton > button {
    border-radius: 12px; border: 1px solid rgba(102, 176, 255, .4);
    background: linear-gradient(100deg, #287fd6, #6559d9);
    color: white; font-weight: 700; padding: .65rem 1.1rem;
    transition: all .2s ease;
}
div.stButton > button:hover, div.stDownloadButton > button:hover {
    border-color: #75e8ff; color: white; filter: brightness(1.12);
    transform: translateY(-1px);
}
.stSelectbox > div > div, .stTextInput > div > div {
    background: rgba(17, 29, 52, .85);
}
hr { border-color: var(--line); }
[data-testid="stFileUploader"] {
    background: rgba(19, 34, 60, .52); border: 1px dashed rgba(95, 179, 240, .48);
    border-radius: 18px; padding: 12px;
}
[data-testid="stDataFrame"] { border: 1px solid var(--line); border-radius: 12px; }
[data-testid="stPlotlyChart"] { min-width: 0; overflow: hidden; }
[data-testid="stFileUploader"] section { min-width: 0; }
@media (prefers-reduced-motion: reduce) {
    *, *:before, *:after {
        animation-duration: .01ms !important;
        animation-iteration-count: 1 !important;
        scroll-behavior: auto !important;
        transition-duration: .01ms !important;
    }
}
footer { visibility: hidden; }
#MainMenu { visibility: hidden; }
</style>
""", unsafe_allow_html=True)

# ----------------------------- MODEL / EEG HELPERS -----------------------------

@st.cache_resource
def load_artifacts():
    model = joblib.load(MODEL_PATH)
    feature_columns = joblib.load(FEATURES_PATH)
    if list(feature_columns) != NOTEBOOK_FEATURES:
        raise ValueError(
            "feature_columns.pkl does not match the 23-feature order expected by this app."
        )
    return model, list(feature_columns)


def band_power(signal, fs, low_freq, high_freq):
    frequencies, power_spectrum = welch(
        signal, fs=fs, nperseg=min(256, len(signal))
    )
    mask = (frequencies >= low_freq) & (frequencies < high_freq)
    if not np.any(mask):
        return 0.0
    return float(np.trapezoid(power_spectrum[mask], frequencies[mask]))


def extract_features(eeg):
    """Extract the same 23 full-recording features as the existing prototype."""
    features = {}
    band_values = {}
    for band_name, (low, high) in BANDS.items():
        channel_powers = [
            band_power(eeg[channel], FS, low, high)
            for channel in range(eeg.shape[0])
        ]
        band_values[band_name] = np.asarray(channel_powers)
        key = band_name.lower()
        features[f"{key}_power"] = float(np.mean(band_values[band_name]))
        features[f"{key}_std"] = float(np.std(band_values[band_name]))

    total_power = sum(features[f"{band.lower()}_power"] for band in BANDS)
    features["total_power"] = float(total_power)
    for band in BANDS:
        key = band.lower()
        features[f"{key}_relative_power"] = (
            features[f"{key}_power"] / (total_power + 1e-10)
        )
    features["theta_alpha_ratio"] = features["theta_power"] / (features["alpha_power"] + 1e-10)
    features["beta_alpha_ratio"] = features["beta_power"] / (features["alpha_power"] + 1e-10)
    features["theta_beta_ratio"] = features["theta_power"] / (features["beta_power"] + 1e-10)
    features["mean_amplitude"] = float(np.mean(eeg))
    features["std_amplitude"] = float(np.std(eeg))
    features["min_amplitude"] = float(np.min(eeg))
    features["max_amplitude"] = float(np.max(eeg))
    return features


def read_eeg_mat(uploaded_file):
    mat = sio.loadmat(io.BytesIO(uploaded_file.getvalue()))
    if "Clean_data" not in mat:
        available = [key for key in mat.keys() if not key.startswith("__")]
        raise ValueError(
            "The required MATLAB variable 'Clean_data' was not found. "
            f"Variables present: {available or 'none'}"
        )
    eeg = np.asarray(mat["Clean_data"], dtype=np.float64)
    eeg = np.squeeze(eeg)
    if eeg.ndim != 2:
        raise ValueError(f"Expected a 2D EEG array; received shape {eeg.shape}.")
    if eeg.shape[0] != EXPECTED_CHANNELS and eeg.shape[1] == EXPECTED_CHANNELS:
        eeg = eeg.T
    if eeg.shape[0] != EXPECTED_CHANNELS:
        raise ValueError(f"Expected 32 EEG channels. Received array shape {eeg.shape}.")
    if eeg.shape[1] < 2:
        raise ValueError("The EEG recording contains too few samples.")
    if not np.isfinite(eeg).all():
        raise ValueError("The EEG recording contains NaN or infinite values.")
    return eeg


def plot_theme(fig, height=380):
    fig.update_layout(
        template="plotly_dark",
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(10,18,34,.35)",
        font=dict(color="#c9d8ee", family="DM Sans"),
        height=height,
        margin=dict(l=20, r=20, t=35, b=25),
        legend=dict(orientation="h", y=1.12, yanchor="bottom"),
        autosize=True,
    )
    fig.update_xaxes(gridcolor="rgba(130,160,205,.12)", zerolinecolor="rgba(130,160,205,.15)")
    fig.update_yaxes(gridcolor="rgba(130,160,205,.12)", zerolinecolor="rgba(130,160,205,.15)")
    return fig


def clear_analysis():
    for key in ["eeg", "filename", "feature_frame", "feature_dict",
                "prediction", "prediction_label", "probabilities", "duration"]:
        st.session_state.pop(key, None)


# ----------------------------- SESSION STATE -----------------------------

if "page" not in st.session_state:
    st.session_state.page = "Home"
if "eeg" not in st.session_state:
    st.session_state.eeg = None

# ----------------------------- SIDEBAR -----------------------------

with st.sidebar:
    st.markdown("""
    <div style="padding:8px 4px 22px 4px">
      <div style="font-size:2rem">🧠</div>
      <div style="font-family:Space Grotesk;font-size:1.55rem;font-weight:700;color:#f3f7ff">Neuro<span style="color:#55dff5">Sense</span></div>
      <div style="font-size:.72rem;color:#8fa8c9;letter-spacing:1.7px">COGNITIVE INTELLIGENCE</div>
    </div>
    """, unsafe_allow_html=True)
    st.markdown('<div class="section-kicker">Workspace</div>', unsafe_allow_html=True)
    pages = ["Home", "EEG Analysis", "Signal Explorer", "Brain Activity", "AI Prediction", "Reports", "About"]
    icons = ["⌂", "↥", "〰", "◉", "✧", "▤", "ⓘ"]
    for page, icon in zip(pages, icons):
        if st.button(f"{icon}   {page}", key=f"nav_{page}", use_container_width=True,
                     type="primary" if st.session_state.page == page else "secondary"):
            st.session_state.page = page
            st.rerun()
    st.markdown("---")
    st.markdown('<div class="section-kicker">System status</div>', unsafe_allow_html=True)
    st.markdown(
        '<div class="ns-card" style="padding:14px;margin-top:10px">'
        '<div style="color:#63e6be;font-weight:700">● Prototype interface ready</div>'
        '<div class="muted" style="font-size:.82rem;margin-top:8px">SAM-40 format · 128 Hz · 32 channels</div>'
        '</div>', unsafe_allow_html=True
    )
    st.caption("Research demonstration only. Not a medical diagnostic device.")

# ----------------------------- SHARED HEADER -----------------------------

st.markdown(
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px">'
    '<div><div class="section-kicker">EEG • MACHINE LEARNING • RESEARCH</div>'
    '<div style="color:#8fa5c5;font-size:.86rem">NeuroSense 2.0 / Cognitive stress analysis platform</div></div>'
    '<div class="pill">● LOCAL SESSION</div></div>',
    unsafe_allow_html=True
)
st.write("")

page = st.session_state.page

# ----------------------------- HOME -----------------------------

if page == "Home":
    st.markdown("""
    <div class="ns-hero">
      <div class="hero-grid">
        <div>
          <div class="eyebrow">Neuroscience × Machine Learning × EEG</div>
          <div class="hero-title">Decode the<br><span style="color:#5fe2f6">human mind.</span></div>
          <div class="hero-copy">Explore the signals behind cognitive stress. NeuroSense transforms EEG recordings
          into spectral features and interpretable machine-learning predictions.</div>
          <div style="margin-top:20px">
            <span class="pill">32 EEG channels</span><span class="pill">23 extracted features</span>
            <span class="pill">Random Forest pipeline</span>
          </div>
        </div>
        <div class="hero-visual" aria-label="Animated neuroscience-inspired visual">
          <div class="brain-orbit"><div class="brain-symbol">🧠</div></div>
          <svg class="hero-signal" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 52 L65 52 L82 48 L94 57 L108 50 L124 52 L145 52 L158 12 L174 88 L190 34 L205 52 L250 52 L270 48 L285 56 L300 52 L330 52 L345 20 L360 82 L376 42 L390 52 L430 52 L448 48 L462 56 L478 52 L520 52 L535 14 L550 88 L566 50 L600 52"/>
          </svg>
        </div>
      </div>
    </div>
    """, unsafe_allow_html=True)

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("EEG channels", "32", "Expected input")
    c2.metric("Sampling rate", "128 Hz", "Configured")
    c3.metric("Feature set", "23", "Full-recording features")
    c4.metric("Classifier", "Random Forest", "Saved pipeline")

    st.write("")
    st.markdown('<div class="section-kicker">Explore the workspace</div>', unsafe_allow_html=True)
    st.markdown("## One platform. Multiple ways to understand EEG.")
    left, right = st.columns([1.08, .92], gap="large")
    with left:
        st.markdown("""
        <div class="ns-card"><div class="section-kicker">01 / Laboratory</div>
        <h3>EEG Analysis</h3><p class="muted">Upload a filtered MATLAB recording, validate its structure, inspect the signal and run the trained classifier.</p></div>
        <div class="ns-card"><div class="section-kicker">02 / Signal intelligence</div>
        <h3>Signal Explorer</h3><p class="muted">Move through the 32 channels, inspect waveform shapes and use interactive zoom and pan controls.</p></div>
        <div class="ns-card"><div class="section-kicker">03 / Spectral view</div>
        <h3>Brain Activity</h3><p class="muted">Explore Delta, Theta, Alpha, Beta and Gamma band-power summaries from the uploaded recording.</p></div>
        """, unsafe_allow_html=True)
    with right:
        st.markdown("""
        <div class="ns-card">
          <div class="section-kicker">Analysis pipeline</div>
          <h3>From raw signal to insight</h3>
          <div style="display:flex;gap:14px;align-items:center;margin:22px 0">
            <div style="font-size:1.8rem">📁</div><div><b>01 · Upload</b><div class="muted">MATLAB .mat / Clean_data</div></div>
          </div><div style="height:1px;background:rgba(124,163,220,.18)"></div>
          <div style="display:flex;gap:14px;align-items:center;margin:22px 0">
            <div style="font-size:1.8rem">〰️</div><div><b>02 · Explore</b><div class="muted">32 channels · 128 Hz</div></div>
          </div><div style="height:1px;background:rgba(124,163,220,.18)"></div>
          <div style="display:flex;gap:14px;align-items:center;margin:22px 0">
            <div style="font-size:1.8rem">⚙️</div><div><b>03 · Extract</b><div class="muted">23 spectral and amplitude features</div></div>
          </div><div style="height:1px;background:rgba(124,163,220,.18)"></div>
          <div style="display:flex;gap:14px;align-items:center;margin:22px 0 8px">
            <div style="font-size:1.8rem">✧</div><div><b>04 · Predict</b><div class="muted">Non-Stress / Task-Induced-Stress</div></div>
          </div>
        </div>
        """, unsafe_allow_html=True)
        st.markdown('<div class="ns-card"><div class="section-kicker">Research mode</div><h3>Upload-based analysis</h3><p class="muted">This prototype analyses one complete recording per prediction. It does not perform live EEG monitoring.</p></div>', unsafe_allow_html=True)

    if st.button("Launch EEG laboratory  →", type="primary"):
        st.session_state.page = "EEG Analysis"
        st.rerun()

# ----------------------------- EEG ANALYSIS -----------------------------

elif page == "EEG Analysis":
    st.markdown('<div class="section-kicker">01 / Upload and process</div>', unsafe_allow_html=True)
    st.title("EEG Laboratory")
    st.markdown('<p class="muted">Upload one filtered SAM-40 MATLAB recording to begin the analysis workflow.</p>', unsafe_allow_html=True)
    uploaded = st.file_uploader("Drop your EEG recording here or browse files", type=["mat"], key="eeg_upload")
    if uploaded is not None:
        try:
            eeg = read_eeg_mat(uploaded)
            model, feature_columns = load_artifacts()
            st.session_state.eeg = eeg
            st.session_state.filename = uploaded.name
            st.session_state.duration = eeg.shape[1] / FS
            st.success("Recording loaded and validated successfully.")
            a, b, c, d = st.columns(4)
            a.metric("Channels", f"{eeg.shape[0]}")
            b.metric("Samples", f"{eeg.shape[1]:,}")
            c.metric("Duration", f"{st.session_state.duration:.2f} s")
            d.metric("Sampling rate", f"{FS} Hz")
            st.markdown("### Signal preview")
            channel = st.selectbox("Preview channel", range(1, eeg.shape[0] + 1), key="analysis_channel")
            t = np.arange(eeg.shape[1]) / FS
            fig = go.Figure()
            fig.add_trace(go.Scatter(x=t, y=eeg[channel - 1], mode="lines",
                                     name=f"Channel {channel}", line=dict(color="#55dff5", width=1)))
            fig.update_layout(title=f"EEG Channel {channel}", xaxis_title="Time (seconds)",
                              yaxis_title="Amplitude")
            st.plotly_chart(plot_theme(fig, 390), use_container_width=True)
            st.markdown("### Run classification")
            st.markdown('<div class="muted">The model processes the complete uploaded recording as one feature row.</div>', unsafe_allow_html=True)
            if st.button("✧  Analyze EEG and predict stress", type="primary", key="run_prediction"):
                with st.spinner("Extracting EEG features and running the classifier..."):
                    feature_dict = extract_features(eeg)
                    feature_frame = pd.DataFrame(
                        [[feature_dict[col] for col in feature_columns]], columns=feature_columns
                    )
                    prediction = int(model.predict(feature_frame)[0])
                    probabilities = model.predict_proba(feature_frame)[0] if hasattr(model, "predict_proba") else None
                    st.session_state.feature_dict = feature_dict
                    st.session_state.feature_frame = feature_frame
                    st.session_state.prediction = prediction
                    st.session_state.prediction_label = LABELS.get(prediction, str(prediction))
                    st.session_state.probabilities = probabilities
                st.success("Analysis complete. Open AI Prediction or Reports to review the result.")
                st.session_state.page = "AI Prediction"
                st.rerun()
        except FileNotFoundError as exc:
            st.error("Model files were not found. Check that both .pkl files are inside the models folder.")
            st.code(str(exc))
        except Exception as exc:
            st.error(f"Could not process this recording: {exc}")
    else:
        st.markdown("""
        <div class="ns-card">
        <div style="font-size:2rem">📂</div><h3>Ready for your EEG file</h3>
        <p class="muted">Supported input: filtered MATLAB .mat file containing a two-dimensional
        <code>Clean_data</code> array with 32 channels.</p>
        </div>
        """, unsafe_allow_html=True)
    if st.session_state.eeg is not None:
        st.caption(f"Current session recording: {st.session_state.get('filename', 'EEG file')}")

# ----------------------------- SIGNAL EXPLORER -----------------------------

elif page == "Signal Explorer":
    st.markdown('<div class="section-kicker">02 / Inspect the waveform</div>', unsafe_allow_html=True)
    st.title("Signal Explorer")
    eeg = st.session_state.get("eeg")
    if eeg is None:
        st.info("Upload an EEG recording first in **EEG Analysis**.")
        if st.button("Go to EEG Analysis"):
            st.session_state.page = "EEG Analysis"
            st.rerun()
    else:
        ch = st.selectbox("Select EEG channel", range(1, eeg.shape[0] + 1), key="explorer_channel")
        t = np.arange(eeg.shape[1]) / FS
        fig = go.Figure()
        fig.add_trace(go.Scatter(x=t, y=eeg[ch - 1], mode="lines",
                                 line=dict(color="#55dff5", width=1.15), name=f"Channel {ch}"))
        fig.update_layout(title=f"Channel {ch} waveform", xaxis_title="Time (seconds)",
                          yaxis_title="Amplitude")
        st.plotly_chart(plot_theme(fig, 500), use_container_width=True)
        x, y, z = st.columns(3)
        x.metric("Samples", f"{eeg.shape[1]:,}")
        y.metric("Duration", f"{eeg.shape[1] / FS:.2f} s")
        z.metric("Amplitude range", f"{np.ptp(eeg[ch-1]):.3f}")
        st.caption("Use the chart toolbar to zoom, pan, reset axes, or save the plot.")

# ----------------------------- BRAIN ACTIVITY -----------------------------

elif page == "Brain Activity":
    st.markdown('<div class="section-kicker">03 / Spectral intelligence</div>', unsafe_allow_html=True)
    st.title("Brain Activity")
    eeg = st.session_state.get("eeg")
    features = st.session_state.get("feature_dict")
    if eeg is None:
        st.info("Upload an EEG recording first in **EEG Analysis**.")
    else:
        if features is None:
            st.info("Run **Analyze EEG and predict stress** to calculate the spectral features.")
        else:
            st.markdown('<p class="muted">Band-power summaries derived from the current full recording.</p>', unsafe_allow_html=True)
            band_names = list(BANDS.keys())
            power_values = [features[f"{b.lower()}_power"] for b in band_names]
            relative_values = [features[f"{b.lower()}_relative_power"] * 100 for b in band_names]
            fig = go.Figure()
            fig.add_trace(go.Bar(x=band_names, y=power_values, name="Mean band power",
                                 marker_color=["#5a9cff", "#48c8e8", "#9b83ff", "#4ed6b0", "#e4a65b"]))
            fig.update_layout(title="EEG frequency-band power", xaxis_title="Frequency band",
                              yaxis_title="Power")
            st.plotly_chart(plot_theme(fig, 360), use_container_width=True)
            fig2 = go.Figure(go.Pie(labels=band_names, values=relative_values, hole=.62,
                                    marker=dict(colors=["#5a9cff", "#48c8e8", "#9b83ff", "#4ed6b0", "#e4a65b"])))
            fig2.update_layout(title="Relative band-power distribution")
            st.plotly_chart(plot_theme(fig2, 390), use_container_width=True)
            cards = st.columns(5)
            for col, name, value in zip(cards, band_names, relative_values):
                col.metric(f"{name} relative", f"{value:.1f}%")

# ----------------------------- AI PREDICTION -----------------------------

elif page == "AI Prediction":
    st.markdown('<div class="section-kicker">04 / Model output</div>', unsafe_allow_html=True)
    st.title("AI Prediction")
    prediction = st.session_state.get("prediction")
    if prediction is None:
        st.info("No prediction is available yet. Upload an EEG file and run the analysis.")
        if st.button("Start analysis"):
            st.session_state.page = "EEG Analysis"
            st.rerun()
    else:
        label = st.session_state.prediction_label
        filename = st.session_state.get("filename", "EEG recording")
        st.markdown(f'<div class="{"result-stress" if prediction == 1 else "result-calm"}">'
                    f'<div class="section-kicker">MODEL CLASSIFICATION</div>'
                    f'<div style="font-family:Space Grotesk;font-size:2rem;font-weight:700;margin:8px 0">{label}</div>'
                    f'<div class="muted">Source recording: {filename}</div></div>', unsafe_allow_html=True)
        probs = st.session_state.get("probabilities")
        if probs is not None:
            model, _ = load_artifacts()
            classes = list(model.classes_)
            names = [LABELS.get(int(c), str(c)) for c in classes]
            prob_df = pd.DataFrame({"Class": names, "Estimated probability": np.asarray(probs, dtype=float)})
            fig = go.Figure(go.Bar(
                x=prob_df["Class"], y=prob_df["Estimated probability"] * 100,
                text=[f"{p*100:.1f}%" for p in probs], textposition="outside",
                marker_color=["#4ed6b0" if n == "Non-Stress" else "#a77bff" for n in names]
            ))
            fig.update_layout(title="Model probability estimates", yaxis_title="Probability (%)",
                              yaxis=dict(range=[0, 110]))
            st.plotly_chart(plot_theme(fig, 390), use_container_width=True)
            st.caption("These values are model outputs, not calibrated clinical certainty.")
        st.markdown("### Extracted feature vector")
        frame = st.session_state.get("feature_frame")
        if frame is not None:
            st.dataframe(frame, use_container_width=True)
            st.download_button("Download feature vector (CSV)",
                               frame.to_csv(index=False).encode("utf-8"),
                               "neurosense_features.csv", "text/csv")

# ----------------------------- REPORTS -----------------------------

elif page == "Reports":
    st.markdown('<div class="section-kicker">05 / Research outputs</div>', unsafe_allow_html=True)
    st.title("Reports & Export")
    frame = st.session_state.get("feature_frame")
    prediction = st.session_state.get("prediction")
    if frame is None or prediction is None:
        st.info("Complete an EEG analysis to generate downloadable reports.")
    else:
        feature_dict = st.session_state.feature_dict
        eeg = st.session_state.eeg
        report = pd.DataFrame([{
            "EEG_File": st.session_state.get("filename", ""),
            "Prediction_Code": prediction,
            "Prediction": st.session_state.prediction_label,
            "Channels": eeg.shape[0],
            "Samples": eeg.shape[1],
            "Sampling_Rate_Hz": FS,
            "Duration_Seconds": eeg.shape[1] / FS,
            **feature_dict,
        }])
        st.markdown("""
        <div class="ns-card"><div class="section-kicker">EXPORT CENTER</div>
        <h3>Your analysis is ready to export</h3>
        <p class="muted">Download the extracted feature vector or a summary row containing
        the prediction, recording metadata, and all 23 features.</p></div>
        """, unsafe_allow_html=True)
        c1, c2 = st.columns(2)
        with c1:
            st.download_button("↓  Download features CSV", frame.to_csv(index=False).encode("utf-8"),
                               "neurosense_extracted_features.csv", "text/csv", use_container_width=True)
        with c2:
            st.download_button("↓  Download analysis report CSV", report.to_csv(index=False).encode("utf-8"),
                               "neurosense_analysis_report.csv", "text/csv", use_container_width=True)
        st.dataframe(report, use_container_width=True)

# ----------------------------- ABOUT -----------------------------

elif page == "About":
    st.title("About NeuroSense")
    st.markdown("""
    <div class="ns-hero">
      <div class="eyebrow">Research prototype</div>
      <div class="hero-title" style="font-size:2.7rem">Machine Learning-Based<br><span style="color:#5fe2f6">Cognitive Stress Detection</span></div>
      <div class="hero-copy">NeuroSense explores EEG signal characteristics for distinguishing
      Non-Stress and Task-Induced-Stress using a saved machine learning classification pipeline.</div>
    </div>
    """, unsafe_allow_html=True)
    c1, c2 = st.columns(2)
    with c1:
        st.markdown("### Processing configuration")
        st.markdown("""
        - Input format: MATLAB `.mat`
        - Required variable: `Clean_data`
        - Expected channels: 32
        - Sampling frequency: 128 Hz
        - Frequency bands: Delta, Theta, Alpha, Beta, Gamma
        - Features: 23 full-recording features
        """)
    with c2:
        st.markdown("### Classification")
        st.markdown("""
        - Saved model: scikit-learn Pipeline
        - Classifier: Random Forest pipeline
        - Output classes: Non-Stress / Task-Induced-Stress
        - Analysis mode: Upload-based, one recording per prediction
        """)
    st.warning("NeuroSense is a research and demonstration prototype. It is not a medical device, does not diagnose a condition, and its probability estimates are not calibrated clinical certainty.")
    st.caption("The application currently processes one complete recording into one 23-feature row and one prediction. It does not perform real-time EEG monitoring.")

# ----------------------------- FOOTER -----------------------------

st.markdown("<hr>", unsafe_allow_html=True)
st.markdown(
    '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;color:#8297b5;font-size:.78rem">'
    '<span>🧠 NeuroSense 2.0 · Cognitive Intelligence</span>'
    '<span>Research prototype · EEG upload-based analysis</span></div>',
    unsafe_allow_html=True
)
