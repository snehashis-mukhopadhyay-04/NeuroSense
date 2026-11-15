import { useState, useEffect, useRef } from "react";

import {
  motion,
  AnimatePresence,
  useInView,
  useMotionValue,
  useTransform,
  animate
} from "framer-motion";

import "./App.css";

const navigation = [
  { name: "Home", id: "home" },
  { name: "About", id: "about" },
  { name: "Methodology", id: "methodology" },
  { name: "EEG Explorer", id: "signals" },
  { name: "AI Analysis", id: "analysis" },
  { name: "Research", id: "research" },
];

const bandOrder = ["delta", "theta", "alpha", "beta", "gamma"];
const bandLabels = {
  delta: "Delta",
  theta: "Theta",
  alpha: "Alpha",
  beta: "Beta",
  gamma: "Gamma",
};

const researchCards = [
  {
    number: "01",
    title: "EEG Signal Processing",
    description:
      "Exploring electrical brain activity through EEG signals and digital signal processing.",
    icon: "〰",
  },
  {
    number: "02",
    title: "Feature Extraction",
    description:
      "Studying frequency-domain and statistical features from neural recordings.",
    icon: "◈",
  },
  {
    number: "03",
    title: "Machine Learning",
    description:
      "Applying a trained Random Forest pipeline to explore cognitive stress classification.",
    icon: "✳",
  },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const fadeUp = {
  hidden: {
    opacity: 0,
    y: 42,
    scale: 0.985,
    filter: "blur(7px)",
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      duration: 0.85,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

function Reveal({ children, className = "" }) {
  return (
    <motion.div
      className={className}
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.18, margin: "0px 0px -55px 0px" }}
    >
      {children}
    </motion.div>
  );
}

function NeuralBackground() {
  const points = [
    [5, 20], [15, 65], [25, 35], [36, 75], [46, 20],
    [55, 52], [65, 15], [75, 68], [85, 30], [95, 60],
    [12, 90], [32, 10], [52, 90], [72, 12], [90, 88],
    [7, 48], [42, 48], [63, 82], [82, 52], [28, 88]
  ];

  // Build a stable set of nearby connections. Deterministic timing prevents
  // the network from restarting randomly whenever React re-renders.
  const edges = [];
  points.forEach((point, i) => {
    points.slice(i + 1).forEach((other, offset) => {
      const distance = Math.hypot(point[0] - other[0], point[1] - other[1]);
      if (distance <= 35) {
        edges.push({
          id: `${i}-${i + offset + 1}`,
          from: point,
          to: other,
          duration: 3.8 + ((i + offset) % 5) * 0.55,
          delay: ((i * 3 + offset) % 11) * 0.32
        });
      }
    });
  });

  return (
    <div className="neural-background" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <radialGradient id="neuralNodeGlow">
            <stop offset="0%" stopColor="#FFF1B8" stopOpacity="1" />
            <stop offset="45%" stopColor="#D4AF37" stopOpacity=".8" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </radialGradient>
        </defs>

        {edges.map((edge, index) => (
          <g key={edge.id}>
            <motion.line
              x1={edge.from[0]}
              y1={edge.from[1]}
              x2={edge.to[0]}
              y2={edge.to[1]}
              className="neural-line"
              initial={{ opacity: 0.08 }}
              animate={{ opacity: [0.08, 0.42, 0.12] }}
              transition={{
                duration: edge.duration,
                repeat: Infinity,
                delay: edge.delay,
                ease: "easeInOut"
              }}
            />
            <motion.circle
              cx={edge.from[0]}
              cy={edge.from[1]}
              r=".48"
              fill="#F4D675"
              initial={{ opacity: 0 }}
              animate={{
                cx: [edge.from[0], (edge.from[0] + edge.to[0]) / 2, edge.to[0]],
                cy: [edge.from[1], (edge.from[1] + edge.to[1]) / 2, edge.to[1]],
                opacity: [0, 0.95, 0]
              }}
              transition={{
                duration: edge.duration,
                repeat: Infinity,
                delay: edge.delay,
                ease: "linear",
                times: [0, 0.5, 1]
              }}
            />
          </g>
        ))}

        {points.map((point, i) => (
          <g key={`node-${i}`}>
            <motion.circle
              cx={point[0]}
              cy={point[1]}
              r="1.35"
              fill="url(#neuralNodeGlow)"
              animate={{ opacity: [0.12, 0.5, 0.12], scale: [0.75, 1.35, 0.75] }}
              transition={{
                duration: 2.6 + (i % 4) * 0.55,
                repeat: Infinity,
                delay: (i % 7) * 0.24,
                ease: "easeInOut"
              }}
            />
            <circle
              cx={point[0]}
              cy={point[1]}
              r=".34"
              fill="#F4D675"
              opacity=".85"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

function Waveform({
  compact = false,
  channel = "Channel 01",
  signalData = null,
  samplingRate = 128
}) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (signalData?.length) return undefined;

    const timer = window.setInterval(() => {
      setPhase((current) => (current + 0.16) % (Math.PI * 2));
    }, 50);

    return () => window.clearInterval(timer);
  }, [signalData]);

  const channelNumber = Number.parseInt(String(channel).replace(/\D/g, ""), 10) || 1;
  const plot = compact
    ? { left: 0, right: 1000, top: 0, bottom: 100 }
    : { left: 76, right: 985, top: 14, bottom: 112 };
  const plotWidth = plot.right - plot.left;
  const plotHeight = plot.bottom - plot.top;
  let points;

  if (signalData?.length > 1) {
    const values = signalData.map(Number);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const centered = values.map((value) => value - mean);
    const maxAbs = centered.reduce((max, value) => Math.max(max, Math.abs(value)), 1e-12);

    points = centered.map((value, i) => {
      const x = plot.left + (i / (centered.length - 1)) * plotWidth;
      const y = plot.top + plotHeight / 2 - (value / maxAbs) * (plotHeight * 0.43);
      return `${x},${y}`;
    }).join(" ");
  } else {
    // Illustrative waveform only; it is not a live hardware signal.
    const channelSeed = channelNumber * 0.37;
    const amplitude = 0.82 + (channelNumber % 5) * 0.09;
    const frequencyShift = 0.92 + (channelNumber % 7) * 0.035;

    points = Array.from({ length: 220 }, (_, i) => {
      const x = plot.left + (i / 219) * plotWidth;
      const t = i * 0.16;
      const y =
        plot.top + plotHeight / 2 +
        (
          Math.sin(t * 0.72 * frequencyShift + phase + channelSeed) * 11 * amplitude +
          Math.sin(t * 1.9 + channelSeed * 1.7 - phase * 0.72) * 7 * amplitude +
          Math.sin(t * 3.7 * frequencyShift + phase * 1.25 + channelSeed * 0.6) * 3.5 +
          Math.sin(t * 0.2 + phase * 0.35 + channelSeed * 2) * 5
        ) * (plotHeight / 100);
      return `${x},${y}`;
    }).join(" ");
  }

  const sampleCount = signalData?.length || 1200;
  const rate = Number(samplingRate) > 0 ? Number(samplingRate) : 128;
  const duration = sampleCount / rate;
  const timeTicks = [0, 1, 2, 3, 4].map((tick) => ({
    x: plot.left + (plotWidth * tick) / 4,
    label: (duration * tick / 4).toFixed(duration >= 10 ? 1 : 2)
  }));

  return (
    <svg
      className={`waveform ${compact ? "waveform-compact" : ""}`}
      viewBox={compact ? "0 0 1000 100" : "0 0 1000 150"}
      preserveAspectRatio="none"
      role="img"
      aria-label={`${signalData?.length ? "Recorded" : "Illustrative"} EEG waveform for ${channel}`}
    >
      <defs>
        <linearGradient id="waveGradient" x1="0" x2="1">
          <stop offset="0%" stopColor="#D4AF37" />
          <stop offset="50%" stopColor="#F4D675" />
          <stop offset="100%" stopColor="#E87524" />
        </linearGradient>
        <filter id="waveGlow" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {!compact && (
        <g className="waveform-axis" fill="currentColor" opacity="0.72">
          {[plot.top, plot.top + plotHeight / 2, plot.bottom].map((y, index) => (
            <g key={index}>
              <line
                x1={plot.left}
                y1={y}
                x2={plot.right}
                y2={y}
                stroke="currentColor"
                strokeOpacity={index === 1 ? "0.28" : "0.12"}
                strokeDasharray={index === 1 ? "0" : "3 7"}
              />
              <text x="63" y={y + 3} textAnchor="end" fontSize="10">
                {index === 0 ? "+1.0" : index === 1 ? "0" : "−1.0"}
              </text>
            </g>
          ))}
          {timeTicks.map((tick, index) => (
            <g key={index}>
              <line
                x1={tick.x}
                y1={plot.top}
                x2={tick.x}
                y2={plot.bottom}
                stroke="currentColor"
                strokeOpacity="0.12"
                strokeDasharray="3 7"
              />
              <text
                x={tick.x}
                y="137"
                textAnchor={index === 0 ? "start" : index === 4 ? "end" : "middle"}
                fontSize="10"
              >
                {tick.label}s
              </text>
            </g>
          ))}
          <text x="76" y="9" textAnchor="start" fontSize="8" letterSpacing="1">REL. AMPLITUDE</text>
          <text x="985" y="148" textAnchor="end" fontSize="9" letterSpacing="1.2">TIME</text>
        </g>
      )}

      <polyline
        points={points}
        fill="none"
        stroke="url(#waveGradient)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        filter="url(#waveGlow)"
      />
    </svg>
  );
}

function AnalysisScanner() {
  const stages = [
    "Reading EEG recording",
    "Extracting signal features",
    "Running Random Forest model",
    "Preparing classification result"
  ];

  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStage((current) => (current + 1) % stages.length);
    }, 1500);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <motion.div
      className="analysis-scanner"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      style={{
        width: "100%",
        margin: "22px 0 8px",
        padding: "18px",
        border: "1px solid rgba(212,175,55,.35)",
        borderRadius: "12px",
        background: "rgba(212,175,55,.045)",
        textAlign: "left"
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", marginBottom: "12px" }}>
        <span className="eyebrow">NEUROSENSE AI ENGINE</span>
        <motion.span
          aria-hidden="true"
          animate={{ opacity: [0.35, 1, 0.35] }}
          transition={{ duration: 1.1, repeat: Infinity }}
          style={{ color: "#F4D675", fontSize: "11px", letterSpacing: "2px" }}
        >
          SCANNING
        </motion.span>
      </div>

      <div style={{ position: "relative", height: "54px", overflow: "hidden", borderRadius: "8px", background: "rgba(255,255,255,.045)" }}>
        <div style={{
          position: "absolute", inset: "0",
          backgroundImage: "linear-gradient(rgba(212,175,55,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(212,175,55,.08) 1px, transparent 1px)",
          backgroundSize: "18px 18px"
        }} />
        <motion.div
          style={{
            position: "absolute", top: 0, bottom: 0, width: "34%",
            background: "linear-gradient(90deg, transparent, rgba(244,214,117,.22), transparent)",
            borderRight: "1px solid rgba(244,214,117,.8)"
          }}
          animate={{ x: ["-110%", "330%"] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
        />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: "7px" }}>
          {Array.from({ length: 22 }, (_, i) => (
            <motion.span
              key={i}
              style={{ width: "3px", borderRadius: "4px", background: "#D4AF37" }}
              animate={{ height: [5 + (i % 4) * 3, 12 + ((i * 7) % 25), 5 + (i % 4) * 3], opacity: [.35, 1, .35] }}
              transition={{ duration: .7 + (i % 5) * .13, repeat: Infinity, delay: i * .035 }}
            />
          ))}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "9px", marginTop: "13px", color: "#F4D675", fontSize: "12px" }}>
        <motion.span animate={{ rotate: 360 }} transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}>✳</motion.span>
        <AnimatePresence mode="wait">
          <motion.span
            key={stage}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: .2 }}
          >
            {stages[stage]}...
          </motion.span>
        </AnimatePresence>
      </div>
      <p style={{ margin: "9px 0 0", fontSize: "11px", opacity: .58 }}>
        Processing is underway. The final result will appear when the model responds.
      </p>
    </motion.div>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <Reveal className="section-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </Reveal>
  );
}
function AnimatedCounter({ value, suffix = "" }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const count = useMotionValue(0);

  const rounded = useTransform(count, (latest) =>
    Math.round(latest)
  );

  useEffect(() => {
    if (!isInView) return;

    const controls = animate(count, value, {
      duration: 2,
      ease: "easeOut",
    });

    return controls.stop;
  }, [isInView, value, count]);

  return (
    <span ref={ref}>
      {rounded.get()}{suffix}
    </span>
  );
}
function App() {
  const [activeSection, setActiveSection] = useState("home");
  const [selectedChannel, setSelectedChannel] = useState("Channel 01");
  const [signalFile, setSignalFile] = useState(null);
  const [realChannelData, setRealChannelData] = useState(null);
  const [isLoadingChannel, setIsLoadingChannel] = useState(false);
  const [channelError, setChannelError] = useState("");
  const [channelViewMode, setChannelViewMode] = useState("single");
  const [multiChannelCount, setMultiChannelCount] = useState(4);
  const [multiChannelData, setMultiChannelData] = useState({});
  const [isLoadingMulti, setIsLoadingMulti] = useState(false);
  const [multiChannelError, setMultiChannelError] = useState("");
  const [frequencyAnalysis, setFrequencyAnalysis] = useState(null);
  const [isLoadingFrequency, setIsLoadingFrequency] = useState(false);
  const [frequencyError, setFrequencyError] = useState("");
  const [powerMode, setPowerMode] = useState("relative");
  const [selectedFrequencyChannel, setSelectedFrequencyChannel] = useState("Channel 01");
  const [selectedSpectrumChannel, setSelectedSpectrumChannel] = useState("Overall");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadMessage, setUploadMessage] = useState("");
  const [analysisResult, setAnalysisResult] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (id) => {
    setActiveSection(id);
    setMenuOpen(false);

    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  useEffect(() => {
    const sections = navigation
      .map((item) => document.getElementById(item.id))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { threshold: 0.35 }
    );

    sections.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (channelViewMode !== "single") return undefined;

    if (!signalFile) {
      setRealChannelData(null);
      setChannelError("");
      return;
    }

    const controller = new AbortController();

    const loadChannel = async () => {
      setIsLoadingChannel(true);
      setChannelError("");

      try {
        const formData = new FormData();
        formData.append("file", signalFile);
        formData.append(
          "channel_number",
          String(Number.parseInt(selectedChannel.replace(/\D/g, ""), 10))
        );

        const response = await fetch("https://neurosense-r72x.onrender.com/channel-data", {
          method: "POST",
          body: formData,
          signal: controller.signal
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.detail || `Channel loading failed (HTTP ${response.status}).`);
        }

        setRealChannelData(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          setRealChannelData(null);
          setChannelError(error.message || "Could not load this EEG channel.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingChannel(false);
      }
    };

    loadChannel();
    return () => controller.abort();
  }, [signalFile, selectedChannel, channelViewMode]);

  useEffect(() => {
    if (channelViewMode !== "multi" || !signalFile) {
      setMultiChannelData({});
      setMultiChannelError("");
      setIsLoadingMulti(false);
      return undefined;
    }

    const controller = new AbortController();

    const loadMultipleChannels = async () => {
      setIsLoadingMulti(true);
      setMultiChannelError("");

      try {
        const channelNumbers = Array.from(
          { length: multiChannelCount },
          (_, index) => index + 1
        );

        const results = await Promise.all(
          channelNumbers.map(async (channelNumber) => {
            const formData = new FormData();
            formData.append("file", signalFile);
            formData.append("channel_number", String(channelNumber));

            const response = await fetch("https://neurosense-r72x.onrender.com/channel-data", {
              method: "POST",
              body: formData,
              signal: controller.signal
            });

            const data = await response.json();
            if (!response.ok) {
              throw new Error(
                data.detail || `Channel ${channelNumber} could not be loaded.`
              );
            }

            return [channelNumber, data];
          })
        );

        if (!controller.signal.aborted) {
          setMultiChannelData(Object.fromEntries(results));
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          setMultiChannelData({});
          setMultiChannelError(
            error.message || "Could not load the selected EEG channels."
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingMulti(false);
      }
    };

    loadMultipleChannels();
    return () => controller.abort();
  }, [signalFile, channelViewMode, multiChannelCount]);

  const handleSignalFile = (event) => {
    const file = event.target.files?.[0];
    setRealChannelData(null);
    setChannelError("");

    if (!file) {
      setSignalFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith(".mat")) {
      setSignalFile(null);
      setSelectedFile(null);
      setChannelError("Please choose a MATLAB .mat EEG recording.");
      return;
    }

    setSignalFile(file);
    setSelectedFile(file);
    setFrequencyAnalysis(null);
    setFrequencyError("");
    setAnalysisResult(null);
  };

  const handleFile = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setAnalysisResult(null);

    if (!file.name.toLowerCase().endsWith(".mat")) {
      setUploadMessage("Please select a MATLAB .mat EEG recording.");
      setSelectedFile(null);
      setSignalFile(null);
      return;
    }

    setSelectedFile(file);
    setSignalFile(file);
    setFrequencyAnalysis(null);
    setFrequencyError("");
    setUploadMessage("File selected. Click Analyze EEG to run the trained model.");
  };

  useEffect(() => {
    if (!signalFile) {
      setFrequencyAnalysis(null);
      setFrequencyError("");
      setIsLoadingFrequency(false);
      return undefined;
    }

    const controller = new AbortController();

    const loadFrequencyAnalysis = async () => {
      setIsLoadingFrequency(true);
      setFrequencyError("");

      try {
        const formData = new FormData();
        formData.append("file", signalFile);

        const response = await fetch(
          "https://neurosense-r72x.onrender.com/frequency-analysis",
          {
            method: "POST",
            body: formData,
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail || `Frequency analysis failed (HTTP ${response.status}).`
          );
        }

        setFrequencyAnalysis(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          setFrequencyAnalysis(null);
          setFrequencyError(
            error.message || "Could not calculate EEG frequency-band power."
          );
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingFrequency(false);
      }
    };

    loadFrequencyAnalysis();
    return () => controller.abort();
  }, [signalFile]);

  const downloadFrequencyCsv = () => {
    if (!frequencyAnalysis) return;

    const rows = [
      ["NeuroSense EEG Frequency Analysis Report"],
      ["Filename", frequencyAnalysis.filename || ""],
      ["Channels", frequencyAnalysis.channels ?? ""],
      ["Sampling rate (Hz)", frequencyAnalysis.sampling_rate_hz ?? ""],
      ["Duration (seconds)", frequencyAnalysis.duration_seconds ?? ""],
      [],
      ["OVERALL BAND POWER"],
      ["Band", "Low frequency (Hz)", "High frequency (Hz)", "Absolute power", "Relative power (%)"],
    ];

    bandOrder.forEach((band) => {
      const item = frequencyAnalysis.overall?.bands?.[band] || {};
      rows.push([
        bandLabels[band],
        item.low_hz ?? "",
        item.high_hz ?? "",
        item.absolute_power ?? "",
        item.relative_power == null ? "" : item.relative_power * 100,
      ]);
    });

    rows.push([], ["CHANNEL BAND POWER"], [
      "Channel", "Band", "Absolute power", "Relative power (%)", "Total band power"
    ]);

    (frequencyAnalysis.channel_results || []).forEach((channel) => {
      bandOrder.forEach((band) => {
        rows.push([
          channel.channel_name || `Channel ${channel.channel_number}`,
          bandLabels[band],
          channel.absolute_power?.[band] ?? "",
          channel.relative_power?.[band] == null
            ? "" : channel.relative_power[band] * 100,
          channel.total_power ?? "",
        ]);
      });
    });

    rows.push([], ["OVERALL POWER SPECTRAL DENSITY"], ["Frequency (Hz)", "Mean PSD"]);
    const frequencies = frequencyAnalysis.spectrum?.frequencies_hz || [];
    const psd = frequencyAnalysis.spectrum?.overall_psd || [];
    frequencies.forEach((frequency, index) => {
      rows.push([frequency, psd[index] ?? ""]);
    });

    const csv = rows.map((row) =>
      row.map((value) => {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}"`;
      }).join(",")
    ).join("\r\n");

    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `NeuroSense_Frequency_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const analyzeEEG = async () => {
    if (!selectedFile) {
      setUploadMessage("Please select an EEG .mat file first.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisResult(null);
    setUploadMessage("Uploading EEG recording and extracting features...");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("https://neurosense-r72x.onrender.com/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || `Analysis failed (HTTP ${response.status}).`);
      }

      setAnalysisResult(data);
      setUploadMessage("Analysis completed successfully.");
    } catch (error) {
      setUploadMessage(
        error.message ||
          "Could not connect to the NeuroSense backend. Make sure the FastAPI server is running on port 8001."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="app-shell">
      <NeuralBackground />

      {/* HEADER */}

      <header className="site-header">
        <button className="brand" onClick={() => navigate("home")}>
          <div className="brand-symbol">N<span>✳</span></div>

          <div>
            <div className="brand-name">
              Neuro<span>Sense</span>
            </div>
            <div className="brand-caption">COGNITIVE INTELLIGENCE</div>
          </div>
        </button>

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        <nav className={`main-navigation ${menuOpen ? "menu-open" : ""}`}>
          {navigation.map((item) => (
            <button
              key={item.id}
              className={activeSection === item.id ? "active" : ""}
              onClick={() => navigate(item.id)}
            >
              {item.name}
            </button>
          ))}
        </nav>

        <button
          className="header-cta"
          onClick={() => navigate("analysis")}
        >
          Explore AI <span>↗</span>
        </button>
      </header>

      <main>

        {/* ANNOUNCEMENT BAR */}

<div className="announcement-bar">
  <span className="announcement-label">
    <span className="announcement-dot"></span>
    RESEARCH UPDATE
  </span>

  <div className="announcement-text">
    Exploring cognitive stress and mental workload through EEG and AI.
  </div>

  <span className="announcement-year">NEUROSENSE 2026</span>
</div>

{/* HERO */}

        <section id="home" className="hero-section">
          <div className="hero-content">
            <motion.div
              className="hero-kicker"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
            >
              <span className="kicker-line" />
              EEG RESEARCH & MACHINE INTELLIGENCE
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.2 }}
            >
              Understanding
              <br />
              <span>the language</span>
              <br />
              of the human mind.
            </motion.h1>

            <motion.p
              className="hero-description"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.6 }}
            >
              An EEG-powered machine learning research platform exploring
              cognitive stress through neural signals, spectral features
              and intelligent classification.
            </motion.p>

            <motion.div
              className="hero-actions"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9 }}
            >
              <button
                className="primary-button"
                onClick={() => navigate("analysis")}
              >
                Explore AI Analysis <span>↗</span>
              </button>

              <button
                className="secondary-button"
                onClick={() => navigate("methodology")}
              >
                Discover Research <span>↓</span>
              </button>
            </motion.div>

            <motion.div
              className="hero-meta"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.2 }}
            >
              <span>EEG RESEARCH</span>
              <span>32 CHANNELS</span>
              <span>128 HZ SAMPLING</span>
            </motion.div>
          </div>

          <div className="hero-visual">
            <motion.div
              className="visual-orbit orbit-one"
              animate={{ rotate: 360 }}
              transition={{
                duration: 35,
                repeat: Infinity,
                ease: "linear",
              }}
            />

            <motion.div
              className="visual-orbit orbit-two"
              animate={{ rotate: -360 }}
              transition={{
                duration: 45,
                repeat: Infinity,
                ease: "linear",
              }}
            />

            <motion.div
              className="visual-orbit orbit-three"
              animate={{ rotate: 360 }}
              transition={{
                duration: 55,
                repeat: Infinity,
                ease: "linear",
              }}
            />

            <motion.div
              className="brain-core"
              animate={{
                scale: [1, 1.06, 1],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
              }}
            >
              <div className="brain-core-glow" />
              <div className="brain-icon">◉</div>
              <span>NEURAL<br />NETWORK</span>
            </motion.div>

            <div className="floating-label label-top">
              <span>01 / EEG</span>
              SIGNAL PROCESSING
            </div>

            <div className="floating-label label-bottom">
              <span>02 / AI</span>
              PATTERN RECOGNITION
            </div>

            <div className="orbit-point point-one" />
            <div className="orbit-point point-two" />
            <div className="orbit-point point-three" />
          </div>

          <div className="hero-bottom">
            <span>01 — NEUROSENSE</span>
            <span>SCROLL TO EXPLORE ↓</span>
          </div>
        </section>
                {/* SCIENTIFIC EEG BANNER */}

        <section className="eeg-banner">

          <div className="eeg-banner-content">
            <motion.span
              className="eyebrow"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              NEUROSCIENCE / SIGNAL INTELLIGENCE
            </motion.span>

            <motion.h2
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              Inside the
              <span> human brain.</span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
            >
              Exploring electrical brain activity through EEG signals,
              neural patterns and intelligent machine learning.
            </motion.p>

            <div className="eeg-banner-tags">
              <span>EEG SIGNALS</span>
              <span>NEURAL ACTIVITY</span>
              <span>AI RESEARCH</span>
            </div>
          </div>

          <motion.div
            className="eeg-brain-visual"
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1 }}
          >

            <div className="brain-glow"></div>

            <motion.div
              className="brain-ring ring-one"
              animate={{ rotate: 360 }}
              transition={{
                duration: 35,
                repeat: Infinity,
                ease: "linear"
              }}
            />

            <motion.div
              className="brain-ring ring-two"
              animate={{ rotate: -360 }}
              transition={{
                duration: 45,
                repeat: Infinity,
                ease: "linear"
              }}
            />

            <svg
              className="brain-svg"
              viewBox="0 0 400 320"
              fill="none"
            >
              <path
                d="M200 55
                C165 25 120 48 116 91
                C75 91 62 135 84 161
                C51 192 76 240 112 241
                C120 281 170 286 199 257
                C228 286 278 281 286 241
                C324 240 349 192 316 161
                C338 135 325 91 284 91
                C280 48 235 25 200 55Z"
                stroke="#D4AF37"
                strokeWidth="3"
                fill="rgba(212,175,55,0.07)"
              />

              <path
                d="M200 55 C190 100 210 130 200 160
                C190 195 210 220 199 257"
                stroke="#F4D675"
                strokeWidth="2"
              />

              <g
                stroke="#E87524"
                strokeWidth="2"
                opacity="0.9"
              >
                <path d="M116 91 L160 115 L145 165 L110 190" />
                <path d="M284 91 L240 115 L255 165 L290 190" />
                <path d="M84 161 L145 165 L160 220" />
                <path d="M316 161 L255 165 L240 220" />
                <path d="M160 115 L200 90 L240 115" />
                <path d="M145 165 L200 160 L255 165" />
              </g>

              {[
                [116, 91],
                [160, 115],
                [145, 165],
                [110, 190],
                [284, 91],
                [240, 115],
                [255, 165],
                [290, 190],
                [200, 90],
                [200, 160],
                [160, 220],
                [240, 220]
              ].map(([cx, cy], i) => (
                <motion.circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r="5"
                  fill="#F4D675"
                  animate={{
                    opacity: [0.3, 1, 0.3],
                    scale: [0.8, 1.3, 0.8]
                  }}
                  transition={{
                    duration: 2 + (i % 3),
                    repeat: Infinity,
                    delay: i * 0.15
                  }}
                />
              ))}
            </svg>

            <div className="brain-label">
              NEURAL ACTIVITY
            </div>

          </motion.div>

          <div className="eeg-banner-wave">
            <Waveform />
          </div>

          <span className="banner-index">
            NEUROSENSE / FIG. 02
          </span>

        </section>
        {/* RESEARCH HIGHLIGHTS */}

<section className="research-highlights" id="highlights">

  <div className="highlights-header">

    <motion.div
      initial={{ opacity: 0, y: 25 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7 }}
    >
      <span className="highlights-eyebrow">
        02 / RESEARCH AT A GLANCE
      </span>

      <h2>
        The science behind
        <span> NeuroSense.</span>
      </h2>

      <p>
        An overview of the EEG dataset characteristics and
        machine learning approach used in this research project.
      </p>
    </motion.div>

    <div className="highlights-side-label">
      RESEARCH<br />
      SPECIFICATIONS
    </div>

  </div>


  <div className="highlights-grid">

    <motion.div
      className="highlight-card"
      initial={{ opacity: 0, y: 35 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6 }}
      whileHover={{ y: -8 }}
    >
      <span className="highlight-number">01</span>

      <div className="highlight-value">
        32<span>CH</span>
      </div>

      <h3>EEG Channels</h3>

      <p>
        Multichannel EEG recordings used to study
        electrical brain activity.
      </p>

      <div className="highlight-line"></div>
    </motion.div>


    <motion.div
      className="highlight-card"
      initial={{ opacity: 0, y: 35 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: 0.12 }}
      whileHover={{ y: -8 }}
    >
      <span className="highlight-number">02</span>

      <div className="highlight-value">
        128<span>HZ</span>
      </div>

      <h3>Sampling Frequency</h3>

      <p>
        Sampling frequency used for the EEG
        recordings in the research pipeline.
      </p>

      <div className="highlight-line"></div>
    </motion.div>


    <motion.div
      className="highlight-card"
      initial={{ opacity: 0, y: 35 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: 0.24 }}
      whileHover={{ y: -8 }}
    >
      <span className="highlight-number">03</span>

      <div className="highlight-value">
        23<span>FEATURES</span>
      </div>

      <h3>Extracted Features</h3>

      <p>
        Signal statistics and frequency-domain
        features used for model prediction.
      </p>

      <div className="highlight-line"></div>
    </motion.div>


    <motion.div
      className="highlight-card"
      initial={{ opacity: 0, y: 35 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: 0.36 }}
      whileHover={{ y: -8 }}
    >
      <span className="highlight-number">04</span>

      <div className="highlight-model">
        RANDOM<br />
        <span>FOREST</span>
      </div>

      <h3>ML Classifier</h3>

      <p>
        A trained Random Forest pipeline used
        for cognitive stress classification.
      </p>

      <div className="highlight-line"></div>
    </motion.div>

  </div>


  <div className="highlights-footer">
    <span>NEUROSENSE / TECHNICAL OVERVIEW</span>
    <span>EEG × MACHINE LEARNING</span>
  </div>

</section>

        {/* PROJECT INTRODUCTION */}

        <section id="about" className="content-section">
          <SectionHeading
            eyebrow="01 / ABOUT NEUROSENSE"
            title="Where neuroscience meets intelligent technology."
            description="NeuroSense is an academic research project exploring the use of EEG signals and machine learning to study cognitive stress and mental workload."
          />

          <div className="about-grid">
            <Reveal className="about-main-card">
              <span className="eyebrow">THE PROJECT</span>

              <h3>
                Exploring the connection between
                <span> brain activity and cognitive stress.</span>
              </h3>

              <p>
                The project investigates whether patterns in EEG recordings
                can help distinguish non-stress from task-induced stress.
                It combines signal processing, feature extraction and
                machine learning in a research-oriented platform.
              </p>

              <button
                className="text-link"
                onClick={() => navigate("methodology")}
              >
                Explore methodology ↗
              </button>
            </Reveal>

            <Reveal className="about-side-card">
              <div className="about-symbol">✳</div>
              <span className="eyebrow">OUR OBJECTIVE</span>
              <h3>Making neural data easier to explore.</h3>
              <p>
                Bringing EEG visualization and machine learning research
                together in one interactive environment.
              </p>
            </Reveal>
          </div>

          <div className="institution-strip">
            <span>ACADEMIC RESEARCH PROJECT</span>
            <span>EEG SIGNAL PROCESSING</span>
            <span>MACHINE LEARNING</span>
            <span>COGNITIVE SCIENCE</span>
          </div>
        </section>

        {/* METHODOLOGY */}

        <section id="methodology" className="content-section dark-section">
          <SectionHeading
            eyebrow="02 / RESEARCH & METHODOLOGY"
            title="Decoding the signals behind the mind."
            description="The human brain communicates through electrical activity. EEG allows us to study these signals and explore patterns associated with cognitive workload."
          />

          <div className="science-grid">
            <Reveal className="science-main-card">
              <div className="card-topline">
                <span>NEURAL SIGNAL VISUALIZATION</span>
                <span className="card-index">FIG. 01</span>
              </div>

              <div className="science-wave">
                <Waveform />
              </div>

              <div className="wave-labels">
                <span>0.0 SEC</span>
                <span>12.5 SEC</span>
                <span>25.0 SEC</span>
              </div>

              <div className="card-footer">
                <span>ILLUSTRATIVE EEG WAVEFORM</span>
                <span>32 CHANNEL SYSTEM</span>
              </div>
            </Reveal>

            <Reveal className="science-side-card">
              <span className="large-symbol">⌁</span>
              <span className="eyebrow">THE RESEARCH QUESTION</span>

              <h3>
                Can neural patterns help us understand cognitive stress?
              </h3>

              <p>
                Our research explores machine learning approaches to
                distinguish non-stress from task-induced stress using
                EEG features.
              </p>

              <button
                className="text-link"
                onClick={() => navigate("research")}
              >
                Explore research ↗
              </button>
            </Reveal>
          </div>

          <motion.div
            className="methodology-strip"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.div variants={fadeUp}>
              <span className="eyebrow">DATASET APPROACH</span>
              <h3>SAM-40 EEG methodology</h3>
            </motion.div>

            <div className="methodology-stats">
              {[
                ["32", "CHANNELS"],
                ["128", "HZ"],
                ["23", "FEATURES"],
              ].map(([value, label]) => (
                <motion.div variants={fadeUp} key={label}>
                  <strong>{value}</strong>
                  <span>{label}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        {/* SIGNAL EXPLORER */}

        <section id="signals" className="content-section">
          <SectionHeading
            eyebrow="03 / SIGNAL EXPLORER"
            title="Every signal tells a story."
            description="Upload a filtered MATLAB EEG recording to inspect the actual recorded signal from any of its 32 channels. Without an upload, the display remains illustrative."
          />

          <Reveal className="explorer-panel">
            <div className="explorer-toolbar">
              <div>
                <span className="eyebrow">SIGNAL VIEWER</span>
                <h3>EEG waveform explorer</h3>
                <label className="signal-upload-control" style={{ display: "inline-flex", marginTop: "12px", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <span className="secondary-button" style={{ cursor: "pointer", padding: "10px 14px", fontSize: "12px" }}>
                    {signalFile ? "Change EEG recording" : "Upload EEG recording"}
                  </span>
                  <input type="file" accept=".mat" onChange={handleSignalFile} hidden />
                  <span style={{ fontSize: "11px", opacity: .65 }}>
                    {signalFile ? signalFile.name : "MATLAB .mat file"}
                  </span>
                </label>
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <select
                  aria-label="EEG display mode"
                  value={channelViewMode}
                  onChange={(event) => setChannelViewMode(event.target.value)}
                >
                  <option value="single">Single channel</option>
                  <option value="multi">Multi-channel view</option>
                </select>

                {channelViewMode === "single" ? (
                  <select
                    aria-label="Select EEG channel"
                    value={selectedChannel}
                    onChange={(event) => setSelectedChannel(event.target.value)}
                  >
                    {Array.from({ length: 32 }, (_, i) => (
                      <option key={i}>
                        Channel {String(i + 1).padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    aria-label="Number of EEG channels"
                    value={multiChannelCount}
                    onChange={(event) => setMultiChannelCount(Number(event.target.value))}
                  >
                    <option value={4}>4 channels</option>
                    <option value={8}>8 channels</option>
                    <option value={16}>16 channels</option>
                  </select>
                )}
              </div>
            </div>

            {channelViewMode === "single" ? (
              <>
                <div className="explorer-wave">
                  <div className="wave-grid" />
                  <Waveform
                    channel={selectedChannel}
                    signalData={realChannelData?.signal}
                    samplingRate={realChannelData?.sampling_rate_hz || 128}
                  />
                </div>

                {isLoadingChannel && (
                  <p className="upload-message" role="status">
                    Loading recorded EEG data for {selectedChannel}...
                  </p>
                )}
                {channelError && (
                  <p className="upload-message" role="alert">{channelError}</p>
                )}

                <div className="explorer-footer">
                  <span>SELECTED: {selectedChannel}</span>
                  <span>{realChannelData ? "RECORDED EEG SIGNAL" : "ILLUSTRATIVE SIGNAL — UPLOAD TO VIEW REAL DATA"}</span>
                  <span>{realChannelData ? `${realChannelData.sampling_rate_hz} HZ · ${realChannelData.returned_samples} POINTS` : "128 HZ REFERENCE"}</span>
                </div>
              </>
            ) : (
              <>
                {!signalFile && (
                  <div style={{
                    padding: "34px 20px",
                    border: "1px dashed rgba(212,175,55,.35)",
                    borderRadius: "10px",
                    textAlign: "center",
                    color: "rgba(244,240,230,.7)"
                  }}>
                    Upload a MATLAB EEG recording to display real signals from multiple channels.
                  </div>
                )}

                {isLoadingMulti && (
                  <p className="upload-message" role="status">
                    Loading {multiChannelCount} recorded EEG channels...
                  </p>
                )}
                {multiChannelError && (
                  <p className="upload-message" role="alert">{multiChannelError}</p>
                )}

                {signalFile && !isLoadingMulti && !multiChannelError && (
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: "12px",
                    marginTop: "22px"
                  }}>
                    {Array.from({ length: multiChannelCount }, (_, index) => {
                      const channelNumber = index + 1;
                      const channelData = multiChannelData[channelNumber];

                      return (
                        <div
                          key={channelNumber}
                          style={{
                            minWidth: 0,
                            padding: "13px 13px 9px",
                            border: "1px solid rgba(212,175,55,.24)",
                            borderRadius: "9px",
                            background: "rgba(255,255,255,.018)"
                          }}
                        >
                          <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            marginBottom: "8px"
                          }}>
                            <span style={{
                              color: "#F4D675",
                              fontSize: "11px",
                              letterSpacing: "1.3px"
                            }}>
                              CHANNEL {String(channelNumber).padStart(2, "0")}
                            </span>
                            <span style={{ fontSize: "9px", opacity: .55 }}>
                              {channelData ? `${channelData.sampling_rate_hz} HZ` : "EEG"}
                            </span>
                          </div>
                          <div style={{ height: "68px", overflow: "hidden" }}>
                            <Waveform
                              compact
                              channel={`Channel ${String(channelNumber).padStart(2, "0")}`}
                              signalData={channelData?.signal}
                              samplingRate={channelData?.sampling_rate_hz || 128}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="explorer-footer">
                  <span>{signalFile ? `${multiChannelCount} CHANNELS SELECTED` : "AWAITING EEG FILE"}</span>
                  <span>{signalFile && Object.keys(multiChannelData).length ? "RECORDED EEG SIGNALS" : "MULTI-CHANNEL VIEW"}</span>
                  <span>32 CHANNEL SYSTEM</span>
                </div>
              </>
            )}
          </Reveal>
        </section>

        {/* BRAIN ACTIVITY */}

        <section id="brain" className="content-section dark-section">
          <SectionHeading
            eyebrow="04 / BRAIN ACTIVITY"
            title="Five rhythms. One complex mind."
            description="Explore measured EEG frequency-band power from the recording loaded in the EEG Explorer or AI Analysis section."
          />

          <div className="bands-layout">
            <Reveal className="bands-list">
              <div style={{
                display: "flex", flexWrap: "wrap", alignItems: "center",
                justifyContent: "space-between", gap: "14px", marginBottom: "26px"
              }}>
                <div>
                  <span className="eyebrow">POWER METRIC</span>
                  <div style={{ display: "flex", gap: "8px", marginTop: "9px" }}>
                    {["relative", "absolute"].map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPowerMode(mode)}
                        aria-pressed={powerMode === mode}
                        style={{
                          border: powerMode === mode
                            ? "1px solid rgba(244,214,117,.85)"
                            : "1px solid rgba(212,175,55,.25)",
                          background: powerMode === mode
                            ? "rgba(212,175,55,.16)" : "rgba(255,255,255,.025)",
                          color: powerMode === mode ? "#F4D675" : "rgba(255,255,255,.65)",
                          borderRadius: "7px", padding: "9px 13px",
                          fontSize: "10px", letterSpacing: "1px",
                          textTransform: "uppercase", cursor: "pointer"
                        }}
                      >
                        {mode} power
                      </button>
                    ))}
                  </div>
                </div>

                {frequencyAnalysis?.channel_results?.length > 0 && (
                  <label style={{
                    display: "grid", gap: "7px", color: "rgba(255,255,255,.65)",
                    fontSize: "10px", letterSpacing: "1px"
                  }}>
                    CHANNEL COMPARISON
                    <select
                      value={selectedFrequencyChannel}
                      onChange={(event) => setSelectedFrequencyChannel(event.target.value)}
                      style={{
                        minWidth: "150px", padding: "9px 11px",
                        color: "#F4D675", background: "#17140F",
                        border: "1px solid rgba(212,175,55,.35)",
                        borderRadius: "7px"
                      }}
                    >
                      {frequencyAnalysis.channel_results.map((channel) => (
                        <option
                          key={channel.channel_number}
                          value={`Channel ${String(channel.channel_number).padStart(2, "0")}`}
                        >
                          {channel.channel_name || `Channel ${String(channel.channel_number).padStart(2, "0")}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {isLoadingFrequency && (
                <p className="small-note" role="status">
                  Calculating frequency-band power from your EEG recording...
                </p>
              )}

              {frequencyError && (
                <p className="small-note" role="alert" style={{ color: "#FF9B82" }}>
                  {frequencyError}
                </p>
              )}

              {!signalFile && !isLoadingFrequency && (
                <p className="small-note">
                  Upload a .mat EEG recording in the EEG Explorer or AI Analysis section
                  to view measured frequency-band power here.
                </p>
              )}

              {frequencyAnalysis && (() => {
                const overallBands = frequencyAnalysis.overall?.bands || {};
                const channelNumber = Number.parseInt(
                  selectedFrequencyChannel.replace(/\D/g, ""), 10
                ) || 1;
                const channel = frequencyAnalysis.channel_results?.find(
                  (item) => item.channel_number === channelNumber
                );
                const channelAbsolute = channel?.absolute_power || {};
                const channelRelative = channel?.relative_power || {};
                const values = bandOrder.map((key) => {
                  const overall = overallBands[key] || {};
                  const absolute = powerMode === "absolute"
                    ? (overall.absolute_power ?? 0)
                    : (overall.absolute_power ?? 0);
                  const selectedValue = powerMode === "absolute"
                    ? (channelAbsolute[key] ?? absolute)
                    : (channelRelative[key] ?? overall.relative_power ?? 0);
                  return { key, overall, selectedValue };
                });
                const maxValue = Math.max(...values.map((item) => item.selectedValue), 1e-12);

                return (
                  <>
                    <div style={{
                      display: "flex", flexWrap: "wrap", gap: "18px",
                      marginBottom: "22px", padding: "13px 15px",
                      border: "1px solid rgba(212,175,55,.2)",
                      borderRadius: "9px", background: "rgba(255,255,255,.02)"
                    }}>
                      <span className="small-note">
                        FILE: {frequencyAnalysis.filename}
                      </span>
                      <span className="small-note">
                        {frequencyAnalysis.channels} CHANNELS
                      </span>
                      <span className="small-note">
                        {frequencyAnalysis.sampling_rate_hz} HZ
                      </span>
                      <span className="small-note">
                        {Number(frequencyAnalysis.duration_seconds).toFixed(2)} SEC
                      </span>
                    </div>

                    {values.map((item, index) => {
                      const width = powerMode === "relative"
                        ? Math.max(0, Math.min(100, item.selectedValue * 100))
                        : Math.max(0, Math.min(100, (item.selectedValue / maxValue) * 100));
                      const displayed = powerMode === "relative"
                        ? `${(item.selectedValue * 100).toFixed(2)}%`
                        : item.selectedValue.toExponential(3);

                      return (
                        <div className="band-row" key={item.key}>
                          <div className="band-info">
                            <strong>{bandLabels[item.key]}</strong>
                            <span>
                              {item.overall.low_hz}–{item.overall.high_hz} Hz
                            </span>
                          </div>

                          <div className="band-track">
                            <motion.div
                              key={`${item.key}-${powerMode}-${selectedFrequencyChannel}-${item.selectedValue}`}
                              className="band-fill"
                              initial={{ width: 0 }}
                              animate={{ width: `${width}%` }}
                              transition={{
                                duration: 0.9,
                                delay: index * 0.08,
                                ease: [0.22, 1, 0.36, 1]
                              }}
                            />
                          </div>
                          <span style={{
                            minWidth: "86px", textAlign: "right",
                            color: "#F4D675", fontSize: "11px",
                            fontVariantNumeric: "tabular-nums"
                          }}>
                            {displayed}
                          </span>
                        </div>
                      );
                    })}

                    <p className="small-note" style={{ marginTop: "20px" }}>
                      {powerMode === "relative"
                        ? `Relative power for ${selectedFrequencyChannel} is normalized against the sum of the five displayed band powers.`
                        : `Absolute power for ${selectedFrequencyChannel}; bar lengths are scaled to the largest band in this channel.`}
                    </p>
                  </>
                );
              })()}
            </Reveal>

            <Reveal className="bands-feature">
              <motion.div
                className="feature-orb"
                animate={{ rotate: 360 }}
                transition={{
                  duration: 20,
                  repeat: Infinity,
                  ease: "linear",
                }}
              >
                ✳
              </motion.div>

              <span className="eyebrow">FREQUENCY ANALYSIS</span>
              <h3>From raw signals to meaningful features.</h3>

              <p>
                Welch power spectral density is used to estimate Delta, Theta,
                Alpha, Beta and Gamma band power for each EEG channel.
              </p>

              {frequencyAnalysis?.overall && (
                <div style={{
                  marginTop: "22px", paddingTop: "16px",
                  borderTop: "1px solid rgba(212,175,55,.22)"
                }}>
                  <span className="eyebrow">MEAN TOTAL BAND POWER</span>
                  <div style={{
                    color: "#F4D675", fontSize: "clamp(22px, 3vw, 34px)",
                    marginTop: "7px", fontVariantNumeric: "tabular-nums"
                  }}>
                    {Number(frequencyAnalysis.overall.total_power).toExponential(3)}
                  </div>
                  <span className="small-note">Mean across all recorded channels</span>
                </div>
              )}

              <p className="small-note" style={{ marginTop: "18px" }}>
                Research visualization only — not a clinical assessment.
              </p>
            </Reveal>
          </div>

          {frequencyAnalysis && (
            <Reveal className="spectrum-panel">
              <div className="spectrum-heading">
                <div>
                  <span className="eyebrow">WELCH POWER SPECTRAL DENSITY</span>
                  <h3>Frequency spectrum · 1–45 Hz</h3>
                  <p>Actual PSD estimated from the uploaded EEG recording.</p>
                </div>
                <div className="spectrum-actions">
                  <select
                    className="spectrum-channel-select"
                    value={selectedSpectrumChannel}
                    onChange={(event) => setSelectedSpectrumChannel(event.target.value)}
                    aria-label="Spectrum channel"
                  >
                    <option value="Overall">Overall average</option>
                    {(frequencyAnalysis.channel_results || []).map((channel) => (
                      <option key={channel.channel_number}
                        value={`Channel ${String(channel.channel_number).padStart(2, "0")}`}>
                        {channel.channel_name || `Channel ${channel.channel_number}`}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="spectrum-export-button"
                    onClick={downloadFrequencyCsv}
                  >
                    ↓ Export CSV
                  </button>
                </div>
              </div>

              {(() => {
                const frequencies = frequencyAnalysis.spectrum?.frequencies_hz || [];
                const overall = frequencyAnalysis.spectrum?.overall_psd || [];
                const channelNumber = Number.parseInt(
                  selectedSpectrumChannel.replace(/\D/g, ""), 10
                ) || 1;
                const selectedPsd = frequencyAnalysis.spectrum?.channel_psd?.[channelNumber - 1] || overall;
                const values = selectedSpectrumChannel === "Overall"
                  ? overall : selectedPsd;
                const valid = frequencies.map((frequency, index) => ({
                  frequency, power: Number(values[index] ?? 0)
                })).filter((point) => point.frequency >= 1 && point.frequency <= 45);
                const maxPower = Math.max(...valid.map((point) => point.power), 1e-15);
                const width = 900, height = 300, left = 58, right = 20, top = 18, bottom = 42;
                const plotWidth = width - left - right;
                const plotHeight = height - top - bottom;
                const points = valid.map((point) => {
                  const x = left + ((point.frequency - 1) / 44) * plotWidth;
                  const y = top + plotHeight - (point.power / maxPower) * plotHeight;
                  return `${x.toFixed(2)},${y.toFixed(2)}`;
                }).join(" ");
                const area = `${left},${top + plotHeight} ${points} ${left + plotWidth},${top + plotHeight}`;
                return (
                  <>
                    <div className="spectrum-chart-wrap">
                      <svg className="spectrum-chart" viewBox={`0 0 ${width} ${height}`} role="img"
                        aria-label={`Welch power spectral density from 1 to 45 hertz for ${selectedSpectrumChannel}`}>
                        {[0, 1, 2, 3, 4].map((tick) => {
                          const y = top + (plotHeight / 4) * tick;
                          return <g key={tick}>
                            <line x1={left} x2={width - right} y1={y} y2={y} className="spectrum-gridline" />
                            <text x={left - 10} y={y + 4} textAnchor="end" className="spectrum-axis-label">
                              {(maxPower * (1 - tick / 4)).toExponential(1)}
                            </text>
                          </g>;
                        })}
                        {[1, 5, 10, 15, 20, 25, 30, 35, 40, 45].map((tick) => {
                          const x = left + ((tick - 1) / 44) * plotWidth;
                          return <g key={tick}>
                            <line x1={x} x2={x} y1={top} y2={top + plotHeight} className="spectrum-gridline vertical" />
                            <text x={x} y={height - 13} textAnchor="middle" className="spectrum-axis-label">{tick}</text>
                          </g>;
                        })}
                        <polygon points={area} className="spectrum-area" />
                        <polyline points={points} className="spectrum-line" />
                        <text x={width / 2} y={height - 1} textAnchor="middle" className="spectrum-axis-title">Frequency (Hz)</text>
                        <text transform={`translate(15 ${height / 2}) rotate(-90)`} textAnchor="middle" className="spectrum-axis-title">PSD</text>
                      </svg>
                    </div>
                    <div className="spectrum-footer">
                      <span>{selectedSpectrumChannel === "Overall" ? "MEAN ACROSS 32 CHANNELS" : `CHANNEL ${String(channelNumber).padStart(2, "0")}`}</span>
                      <span>{valid.length} FREQUENCY BINS · 1–45 HZ</span>
                    </div>
                  </>
                );
              })()}
            </Reveal>
          )}
        </section>

        {/* AI ANALYSIS */}

        <section id="analysis" className="content-section analysis-section">
          <SectionHeading
            eyebrow="05 / INTELLIGENT ANALYSIS"
            title="Let the signals speak."
            description="Upload a filtered MATLAB EEG recording to prepare it for analysis through the NeuroSense machine learning pipeline."
          />

          <div className="analysis-panel">
            <Reveal className="analysis-intro">
              <span className="eyebrow">NEUROSENSE / AI ENGINE</span>
              <h3>EEG stress classification</h3>

              <p>
                Our research pipeline uses 32-channel EEG data,
                23 extracted features and a trained Random Forest classifier.
              </p>

              <div className="model-tags">
                <span>32 EEG CHANNELS</span>
                <span>23 FEATURES</span>
                <span>RANDOM FOREST</span>
              </div>
            </Reveal>

            <Reveal className="upload-box">
              <AnimatePresence>
                {isAnalyzing && <AnalysisScanner />}
              </AnimatePresence>
              <motion.div
                className="upload-icon"
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                ↑
              </motion.div>

              <h4>Upload your EEG recording</h4>
              <p>Choose a filtered MATLAB .mat file</p>

              <label className="upload-button">
                Select EEG file

                <input
                  type="file"
                  accept=".mat"
                  onChange={handleFile}
                  hidden
                />
              </label>

              <AnimatePresence mode="wait">
                {selectedFile && (
                  <motion.div
                    className="selected-file"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    ✓ {selectedFile.name}
                  </motion.div>
                )}
              </AnimatePresence>

              {uploadMessage && (
                <p className="upload-message">{uploadMessage}</p>
              )}

              <button
                type="button"
                className="primary-button"
                onClick={analyzeEEG}
                disabled={!selectedFile || isAnalyzing}
                style={{
                  marginTop: "18px",
                  opacity: !selectedFile || isAnalyzing ? 0.55 : 1,
                  cursor: !selectedFile || isAnalyzing ? "not-allowed" : "pointer",
                }}
              >
                {isAnalyzing ? "Analyzing EEG..." : "Analyze EEG"}
              </button>

              <span className="upload-note">
                CONNECTED TO NEUROSENSE AI BACKEND · LOCAL RESEARCH API
              </span>

              {analysisResult && (
                <div
                  className="analysis-results"
                  style={{
                    width: "100%",
                    marginTop: "28px",
                    padding: "24px",
                    textAlign: "left",
                    border: "1px solid rgba(212, 175, 55, 0.35)",
                    borderRadius: "14px",
                    background: "rgba(10, 10, 10, 0.55)",
                    color: "#f4f0e6",
                  }}
                >
                  <span className="eyebrow">ANALYSIS COMPLETE</span>
                  <h3 style={{ margin: "10px 0" }}>EEG classification result</h3>
                  <p style={{ overflowWrap: "anywhere" }}>
                    File: {analysisResult.filename}
                  </p>

                  <div style={{ margin: "18px 0" }}>
                    <div style={{ fontSize: "13px", opacity: 0.7 }}>
                      MODEL PREDICTION
                    </div>
                    <div
                      style={{
                        marginTop: "6px",
                        fontSize: "clamp(22px, 4vw, 32px)",
                        fontWeight: 700,
                        color: "#f4d675",
                      }}
                    >
                      {analysisResult.prediction}
                    </div>
                  </div>

                  {analysisResult.probabilities && (
                    <div style={{ display: "grid", gap: "14px", margin: "20px 0" }}>
                      {Object.entries(analysisResult.probabilities).map(
                        ([label, probability]) => (
                          <div key={label}>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: "12px",
                                marginBottom: "6px",
                                fontSize: "14px",
                              }}
                            >
                              <span>{label}</span>
                              <strong>{probability}%</strong>
                            </div>
                            <div
                              style={{
                                height: "8px",
                                borderRadius: "99px",
                                overflow: "hidden",
                                background: "rgba(255,255,255,0.12)",
                              }}
                            >
                              <div
                                style={{
                                  width: `${Math.max(0, Math.min(100, probability))}%`,
                                  height: "100%",
                                  borderRadius: "99px",
                                  background:
                                    "linear-gradient(90deg, #D4AF37, #E87524)",
                                }}
                              />
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  )}

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
                      gap: "12px",
                      margin: "22px 0",
                    }}
                  >
                    {[
                      ["EEG CHANNELS", analysisResult.channels],
                      ["SAMPLES", analysisResult.samples],
                      ["SAMPLING RATE", `${analysisResult.sampling_rate_hz} Hz`],
                      ["DURATION", `${analysisResult.duration_seconds} sec`],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        style={{
                          padding: "13px",
                          borderRadius: "9px",
                          background: "rgba(255,255,255,0.06)",
                        }}
                      >
                        <div style={{ fontSize: "10px", opacity: 0.65 }}>{label}</div>
                        <strong style={{ display: "block", marginTop: "5px" }}>
                          {value}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <details style={{ marginTop: "18px" }}>
                    <summary style={{ cursor: "pointer", color: "#f4d675" }}>
                      View extracted EEG features ({Object.keys(analysisResult.features || {}).length})
                    </summary>
                    <div style={{ marginTop: "12px", display: "grid", gap: "7px" }}>
                      {Object.entries(analysisResult.features || {}).map(
                        ([feature, value]) => (
                          <div
                            key={feature}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: "16px",
                              borderBottom: "1px solid rgba(255,255,255,0.08)",
                              padding: "6px 0",
                              fontSize: "13px",
                            }}
                          >
                            <span>{feature}</span>
                            <strong>{value}</strong>
                          </div>
                        )
                      )}
                    </div>
                  </details>

                  <p style={{ marginTop: "18px", fontSize: "12px", opacity: 0.7 }}>
                    {analysisResult.disclaimer}
                  </p>
                </div>
              )}
            </Reveal>
          </div>
        </section>

        {/* RESEARCH */}

        <section id="research" className="content-section dark-section">
          <SectionHeading
            eyebrow="06 / RESEARCH"
            title="Built on research. Driven by discovery."
            description="NeuroSense is a machine learning research prototype focused on cognitive stress and mental workload detection using EEG signals."
          />

          <motion.div
            className="research-grid"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
          >
            {researchCards.map((card) => (
              <motion.article
                className="research-card"
                key={card.number}
                variants={fadeUp}
                whileHover={{
                  y: -10,
                  transition: { duration: 0.25 },
                }}
              >
                <div className="research-card-top">
                  <span>{card.number} / 03</span>
                  <span className="research-icon">{card.icon}</span>
                </div>

                <h3>{card.title}</h3>
                <p>{card.description}</p>
                <span className="research-arrow">↗</span>
              </motion.article>
            ))}
          </motion.div>

          <Reveal className="research-note">
            <span className="eyebrow">RESEARCH STATUS</span>
            <h3>An academic research and demonstration prototype.</h3>
            <p>
              The platform is designed for research exploration and is not
              a medical device or clinical diagnostic system.
            </p>
          </Reveal>
        </section>

        {/* FOOTER */}

        <footer className="site-footer">
          <div className="footer-brand">
            Neuro<span>Sense</span>
            <small>COGNITIVE INTELLIGENCE</small>
          </div>

          <p>
            Exploring cognitive stress through EEG and machine learning.
          </p>

          <button
            className="back-to-top"
            onClick={() => navigate("home")}
          >
            Back to top ↑
          </button>

          <div className="footer-bottom">
            <span>© 2026 NEUROSENSE RESEARCH PROJECT</span>
            <span>BUILT FOR SCIENTIFIC EXPLORATION</span>
          </div>

          <p className="disclaimer">
            Research and demonstration prototype only. Not a medical
            device or clinical diagnostic system.
          </p>
        </footer>
      </main>
    </div>
  );
}

export default App;