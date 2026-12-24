import { useState, useEffect, useRef, useId } from "react";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

import "./App.css";
import CorticalBrainScene from "./CorticalBrainScene";
import NeuralObservatory from "./NeuralObservatory";
import ThreeBrainHero from "./ThreeBrainHero";
import NeuralConnectomeExperience from "./NeuralConnectomeExperience";
import CorticalSignalExperience from "./CorticalSignalExperience";

const navigation = [
  { name: "Home", id: "home" },
  { name: "About", id: "about" },
  { name: "Methodology", id: "methodology" },
  { name: "EEG Explorer", id: "signals" },
  { name: "Brain Activity", id: "brain" },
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

// One API origin for local development and hosted deployment.
const API_BASE_URL = String(
  import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV ? "http://127.0.0.1:8001" : "https://neurosense-r72x.onrender.com")
).replace(/\/+$/, "");

const SUPPORTED_EEG_EXTENSIONS = new Set([".mat", ".edf", ".bdf", ".fif", ".set", ".csv", ".tsv"]);
const MAX_EEG_UPLOAD_BYTES = 100 * 1024 * 1024;

function getEEGFileExtension(filename = "") {
  const dot = String(filename).lastIndexOf(".");
  return dot >= 0 ? String(filename).slice(dot).toLowerCase() : "";
}

function isSupportedEEGFile(file) {
  return Boolean(file && SUPPORTED_EEG_EXTENSIONS.has(getEEGFileExtension(file.name)));
}


const researchCards = [
  {
    number: "01",
    title: "EEG Signal Processing",
    description:
      "Exploring electrical brain activity through EEG signals and digital signal processing.",
    icon: "ã€°",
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
    icon: "✦",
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


function GmailMark({ className = "gmail-mark" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Gmail"
      focusable="false"
    >
      <path fill="#4285F4" d="M5 12.6v23.1c0 1.5 1.2 2.7 2.7 2.7h5.1V18.1L5 12.6Z" />
      <path fill="#34A853" d="M35.2 18.1v20.3h5.1c1.5 0 2.7-1.2 2.7-2.7V12.6l-7.8 5.5Z" />
      <path fill="#FBBC04" d="M35.2 18.1 43 12.6v-1.1c0-3-3.4-4.7-5.8-2.8l-2 1.6v7.8Z" />
      <path fill="#EA4335" d="M5 12.6 24 26.4 43 12.6v-1.1c0-3-3.4-4.7-5.8-2.8L24 18.2 10.8 8.7C8.4 6.8 5 8.5 5 11.5v1.1Z" />
    </svg>
  );
}

function NeuralBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return undefined;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: 0, y: 0, active: false };
    let width = 0;
    let height = 0;
    let dpr = 1;
    let frame = 0;
    let lastFrame = 0;
    let nodes = [];
    let edges = [];
    let ridges = [];
    let stars = [];

    const random = (min, max) => min + Math.random() * (max - min);

    // A paired-hemisphere connectome, stored in 3D and projected every frame.
    // It is an artistic research motif, not a scan or anatomical measurement.
    const createConnectome = () => {
      nodes = [];
      edges = [];
      ridges = [];
      const countPerHemisphere = width < 700 ? 78 : 142;
      [-1, 1].forEach((side) => {
        for (let index = 0; index < countPerHemisphere; index += 1) {
          const angle = Math.random() * Math.PI * 2;
          const radius = Math.sqrt(Math.random());
          const shape = 1 - 0.10 * Math.cos(angle * 3) + 0.05 * Math.sin(angle * 5);
          nodes.push({
            x: side * (0.38 + Math.cos(angle) * 0.36 * radius * shape),
            y: Math.sin(angle) * 0.30 * radius * (1 + 0.07 * Math.sin(angle * 4)),
            z: random(-0.17, 0.17) * (1 - radius * 0.16),
            phase: random(0, Math.PI * 2),
            size: random(0.65, 1.9),
            side,
            id: nodes.length
          });
        }
      });

      // Link each node to its nearest neighbours; this creates a coherent mesh,
      // unlike the generic random-particle background used in the earlier pass.
      const edgeKeys = new Set();
      nodes.forEach((node, index) => {
        const nearest = nodes
          .map((other, otherIndex) => ({
            otherIndex,
            distance: Math.hypot(node.x - other.x, node.y - other.y, (node.z - other.z) * 1.25)
          }))
          .filter((entry) => entry.otherIndex !== index && entry.distance < 0.32)
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 4);
        nearest.forEach(({ otherIndex, distance }) => {
          const a = Math.min(index, otherIndex);
          const b = Math.max(index, otherIndex);
          const key = `${a}:${b}`;
          if (!edgeKeys.has(key)) {
            edgeKeys.add(key);
            edges.push({ a, b, distance, phase: Math.random(), gold: Math.random() > 0.83 });
          }
        });
      });

      // Curved gyri-like paths add structure and depth to each hemisphere.
      [-1, 1].forEach((side) => {
        for (let band = 0; band < 8; band += 1) {
          const points = [];
          const phase = band * 0.74;
          for (let step = 0; step <= 90; step += 1) {
            const t = step / 90;
            const x = side * (0.38 + Math.cos((t - 0.5) * Math.PI * 1.48) * (0.285 - band * 0.008));
            const y = (t - 0.5) * 0.49 + Math.sin(t * Math.PI * 3.2 + phase) * 0.025;
            const z = Math.sin(t * Math.PI * 2 + phase) * 0.075 + (band - 3.5) * 0.009;
            points.push({ x, y, z });
          }
          ridges.push({ points, side, gold: band % 4 === 0 });
        }
      });

      const starCount = Math.min(72, Math.max(28, Math.floor((width * height) / 25000)));
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random(), y: Math.random(), r: random(0.35, 1.2),
        phase: random(0, Math.PI * 2), speed: random(0.2, 0.7)
      }));
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.8);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createConnectome();
    };

    const onPointerMove = (event) => {
      pointer.x = event.clientX / Math.max(width, 1) - 0.5;
      pointer.y = event.clientY / Math.max(height, 1) - 0.5;
      pointer.active = true;
    };
    const onPointerLeave = () => { pointer.active = false; };

    const project = (point, cx, cy, scale, rotY, rotX) => {
      const cY = Math.cos(rotY);
      const sY = Math.sin(rotY);
      const cX = Math.cos(rotX);
      const sX = Math.sin(rotX);
      const x1 = point.x * cY - point.z * sY;
      const z1 = point.x * sY + point.z * cY;
      const y2 = point.y * cX - z1 * sX;
      const z2 = point.y * sX + z1 * cX;
      const perspective = 1 / (1 + z2 * 0.50);
      const parallaxX = pointer.active && !motionQuery.matches ? pointer.x * 18 : 0;
      const parallaxY = pointer.active && !motionQuery.matches ? pointer.y * 12 : 0;
      return {
        x: cx + x1 * scale * perspective + parallaxX,
        y: cy + y2 * scale * perspective + parallaxY,
        depth: z2,
        perspective
      };
    };

    const draw = (time) => {
      const reducedMotion = motionQuery.matches;
      const interval = reducedMotion ? 120 : 28;
      if (time - lastFrame < interval) {
        frame = requestAnimationFrame(draw);
        return;
      }
      lastFrame = time;
      ctx.clearRect(0, 0, width, height);

      const t = reducedMotion ? 0 : time * 0.001;
      const cx = width * (width < 700 ? 0.73 : 0.76);
      const cy = height * 0.49;
      const scale = Math.min(width * (width < 700 ? 0.43 : 0.355), height * 0.78, 520);
      const rotY = (reducedMotion ? -0.13 : Math.sin(t * 0.20) * 0.25 - 0.13) + (pointer.active ? pointer.x * 0.18 : 0);
      const rotX = (reducedMotion ? 0.07 : Math.cos(t * 0.15) * 0.10) + (pointer.active ? pointer.y * 0.10 : 0);

      // Large, restrained light wells give content negative space a sense of depth.
      const wells = [
        { x: cx, y: cy, r: scale * 1.7, color: "rgba(48, 178, 197, .16)" },
        { x: width * 0.19, y: height * 0.75, r: Math.min(width, height) * 0.36, color: "rgba(211, 172, 101, .075)" }
      ];
      wells.forEach((well) => {
        const pulse = reducedMotion ? 1 : 0.96 + Math.sin(t * 0.7) * 0.035;
        const glow = ctx.createRadialGradient(well.x, well.y, 0, well.x, well.y, well.r * pulse);
        glow.addColorStop(0, well.color);
        glow.addColorStop(0.48, "rgba(24, 102, 121, .035)");
        glow.addColorStop(1, "rgba(5, 11, 18, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(well.x - well.r, well.y - well.r, well.r * 2, well.r * 2);
      });

      // Fine coordinate field, softly tilted like a scientific instrument plane.
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(-0.075);
      ctx.strokeStyle = "rgba(103, 183, 196, .045)";
      ctx.lineWidth = 0.65;
      const grid = width < 700 ? 58 : 76;
      for (let x = -width; x <= width; x += grid) {
        ctx.beginPath(); ctx.moveTo(x, -height); ctx.lineTo(x + height * 0.12, height); ctx.stroke();
      }
      for (let y = -height; y <= height; y += grid) {
        ctx.beginPath(); ctx.moveTo(-width, y); ctx.lineTo(width, y); ctx.stroke();
      }
      ctx.restore();

      // Orbital rings are projected in 3D around the connectome.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.23 + (reducedMotion ? 0 : Math.sin(t * 0.11) * 0.06));
      [1.27, 1.10, 0.93].forEach((factor, index) => {
        ctx.beginPath();
        ctx.ellipse(0, 0, scale * factor, scale * factor * 0.57, 0.17 + index * 0.12, 0, Math.PI * 2);
        ctx.strokeStyle = index === 1 ? "rgba(96, 213, 224, .22)" : "rgba(216, 188, 121, .13)";
        ctx.lineWidth = index === 1 ? 1.05 : 0.72;
        ctx.setLineDash(index === 0 ? [2, 12] : index === 1 ? [] : [4, 9]);
        ctx.lineDashOffset = reducedMotion ? 0 : -time * (0.009 + index * 0.003);
        ctx.stroke();
      });
      ctx.restore();

      const projected = nodes.map((node) => project(node, time, cx, cy, scale, rotY, rotX));

      // Draw the curved cortical ridges before the connectome mesh.
      ridges.forEach((ridge) => {
        ctx.beginPath();
        ridge.points.forEach((point, index) => {
          const p = project(point, cx, cy, scale, rotY, rotX);
          if (index === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        });
        ctx.strokeStyle = ridge.gold ? "rgba(229, 199, 137, .18)" : "rgba(113, 222, 227, .19)";
        ctx.lineWidth = ridge.gold ? 1.05 : 0.78;
        ctx.shadowBlur = 8;
        ctx.shadowColor = ridge.gold ? "rgba(222, 185, 115, .20)" : "rgba(73, 208, 219, .26)";
        ctx.stroke();
        ctx.shadowBlur = 0;
      });

      // The connectome mesh forms a recognisable paired cerebral silhouette.
      edges.forEach((edge) => {
        const a = projected[edge.a];
        const b = projected[edge.b];
        const depth = (a.depth + b.depth) * 0.5;
        const alpha = Math.max(0.035, (0.20 - Math.abs(depth) * 0.12) * (1 - edge.distance * 1.4));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = edge.gold
          ? `rgba(224, 194, 129, ${alpha * 0.72})`
          : `rgba(100, 211, 221, ${alpha})`;
        ctx.lineWidth = 0.55 + Math.max(0, depth) * 0.18;
        ctx.stroke();

        if (!reducedMotion) {
          const pulse = (t * 0.075 + edge.phase) % 1;
          if (pulse < 0.085) {
            const q = pulse / 0.085;
            const px = a.x + (b.x - a.x) * q;
            const py = a.y + (b.y - a.y) * q;
            ctx.beginPath();
            ctx.arc(px, py, 1.45 + (1 - q) * 0.55, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(239, 226, 190, .92)";
            ctx.shadowBlur = 13;
            ctx.shadowColor = "rgba(87, 226, 232, .95)";
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
      });

      // Project and glow the individual synaptic points.
      projected.forEach((point, index) => {
        const node = nodes[index];
        const pulse = reducedMotion ? 0.62 : 0.50 + Math.sin(t * 1.3 + node.phase) * 0.20;
        const radius = node.size * point.perspective * (0.92 + pulse * 0.20);
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius * 3.5, 0, Math.PI * 2);
        ctx.fillStyle = node.side < 0 ? "rgba(88, 205, 219, .035)" : "rgba(222, 187, 119, .035)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = node.side < 0 ? `rgba(119, 226, 231, ${pulse + 0.18})` : `rgba(232, 208, 157, ${pulse + 0.15})`;
        ctx.shadowBlur = 9 + pulse * 7;
        ctx.shadowColor = node.side < 0 ? "rgba(73, 212, 223, .78)" : "rgba(220, 181, 111, .72)";
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // A slim midline fissure and a small central corpus-callosum arc.
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy - scale * 0.44);
      ctx.bezierCurveTo(cx - scale * 0.035, cy - scale * 0.18, cx + scale * 0.025, cy + scale * 0.17, cx, cy + scale * 0.43);
      ctx.strokeStyle = "rgba(226, 210, 169, .27)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 7]);
      ctx.stroke();
      ctx.restore();

      // Full-width EEG ribbons: the environment reads as signal science, not just particles.
      [0.23, 0.78].forEach((level, ribbonIndex) => {
        const baseY = height * level;
        ctx.beginPath();
        for (let i = 0; i <= 260; i += 1) {
          const x = (i / 260) * width;
          const u = i * 0.074;
          const wave = Math.sin(u * (ribbonIndex ? 1.3 : 0.78) + t * (reducedMotion ? 0 : 0.7)) * 7
            + Math.sin(u * 2.2 - t * (reducedMotion ? 0 : 0.42)) * 2.7
            + Math.sin(u * 0.31 + t * (reducedMotion ? 0 : 0.22)) * 5;
          const burst = Math.exp(-Math.pow((i - (105 + Math.sin(t * 0.25) * 28)) / 9, 2)) * Math.sin(u * 4.4 + t) * 12;
          const y = baseY + wave + burst;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = ribbonIndex ? "rgba(106, 210, 220, .12)" : "rgba(220, 188, 125, .10)";
        ctx.lineWidth = ribbonIndex ? 1.15 : 0.85;
        ctx.stroke();
      });

      // Sparse field particles provide scale and subtle motion outside the brain form.
      stars.forEach((star) => {
        const alpha = reducedMotion ? 0.22 : 0.11 + (Math.sin(t * star.speed + star.phase) + 1) * 0.13;
        const x = star.x * width;
        const y = star.y * height;
        ctx.beginPath();
        ctx.arc(x, y, star.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(220, 211, 177, ${alpha})`;
        ctx.fill();
      });

      if (pointer.active && !reducedMotion) {
        const px = pointer.x * width + width / 2;
        const py = pointer.y * height + height / 2;
        const halo = ctx.createRadialGradient(px, py, 0, px, py, 145);
        halo.addColorStop(0, "rgba(77, 207, 218, .095)");
        halo.addColorStop(1, "rgba(77, 207, 218, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(px - 145, py - 145, 290, 290);
      }

      frame = requestAnimationFrame(draw);
    };

    resize();
    frame = requestAnimationFrame(draw);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <>
      <div className="neuro-atmosphere" aria-hidden="true">
        <div className="neuro-atmosphere__grid" />
        <div className="neuro-atmosphere__orbit neuro-atmosphere__orbit--one" />
        <div className="neuro-atmosphere__orbit neuro-atmosphere__orbit--two" />
        <div className="neuro-atmosphere__orbit neuro-atmosphere__orbit--three" />
        <div className="neuro-atmosphere__scan" />
        <div className="neuro-atmosphere__reticle neuro-atmosphere__reticle--top">CONNECTOME FIELD / 01</div>
        <div className="neuro-atmosphere__reticle neuro-atmosphere__reticle--bottom">EEG · SIGNAL · COGNITION</div>
      </div>
      <canvas ref={canvasRef} className="higgs-field" aria-hidden="true" />
    </>
  );
}

function Waveform({
  compact = false,
  channel = "Channel 01",
  signalData = null,
  samplingRate = 128
}) {
  const [phase, setPhase] = useState(0);
  const reduceMotion = useReducedMotion();
  const waveformId = useId().replace(/:/g, "");

  useEffect(() => {
    if (signalData?.length || reduceMotion) return undefined;

    const timer = window.setInterval(() => {
      setPhase((current) => (current + 0.16) % (Math.PI * 2));
    }, 50);

    return () => window.clearInterval(timer);
  }, [signalData, reduceMotion]);

  const channelNumber = Number.parseInt(String(channel).replace(/\D/g, ""), 10) || 1;
  const plot = compact
    ? { left: 0, right: 1000, top: 0, bottom: 100 }
    : { left: 76, right: 985, top: 14, bottom: 112 };
  const plotWidth = plot.right - plot.left;
  const plotHeight = plot.bottom - plot.top;
  const centerY = plot.top + plotHeight / 2;
  const sampleCount = signalData?.length || 1200;
  const rate = Number(samplingRate) > 0 ? Number(samplingRate) : 128;
  const duration = sampleCount / rate;
  const timeTicks = [0, 1, 2, 3, 4].map((tick) => ({
    x: plot.left + (plotWidth * tick) / 4,
    label: (duration * tick / 4).toFixed(duration >= 10 ? 1 : 2)
  }));

  let primaryCoords;
  let secondaryCoords = [];
  let tertiaryCoords = [];
  let quaternaryCoords = [];
  let quinaryCoords = [];

  if (signalData?.length > 1) {
    const values = signalData.map((value) => Number(value)).filter(Number.isFinite);
    const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
    const centered = values.map((value) => value - mean);
    const maxAbs = Math.max(centered.reduce((max, value) => Math.max(max, Math.abs(value)), 0), 1e-12);
    primaryCoords = centered.map((value, index) => ({
      x: plot.left + (index / Math.max(1, centered.length - 1)) * plotWidth,
      y: centerY - (value / maxAbs) * (plotHeight * 0.43)
    }));
  } else {
    // Illustrative only: the synthetic trace is labelled and never presented as measured EEG.
    const channelSeed = channelNumber * 0.37;
    const amplitude = 0.82 + (channelNumber % 5) * 0.09;
    const frequencyShift = 0.92 + (channelNumber % 7) * 0.035;
    const makeCoords = (kind) => Array.from({ length: 260 }, (_, index) => {
      const x = plot.left + (index / 259) * plotWidth;
      const t = index * 0.14;
      const slow = Math.sin(t * 0.19 + channelSeed * 2.1 + phase * 0.31) * 5.8;
      const alpha = Math.sin(t * 0.69 * frequencyShift + phase + channelSeed) * 10.2;
      const beta = Math.sin(t * 1.95 + channelSeed * 1.7 - phase * 0.72) * 5.5;
      const gamma = Math.sin(t * 4.35 * frequencyShift + phase * 1.22 + channelSeed * 0.6) * 2.25;
      const theta = Math.sin(t * 0.42 - phase * 0.54 + channelSeed) * 3.1;
      const transientA = Math.exp(-Math.pow((index - (78 + channelNumber % 17)) / 5.4, 2)) * 9;
      const transientB = Math.exp(-Math.pow((index - (184 - channelNumber % 13)) / 7.2, 2)) * -7;
      let value = alpha + beta + gamma + slow + theta + transientA + transientB;
      if (kind === 1) value = Math.sin(t * 0.51 + phase * 0.7 + channelSeed * 0.8) * 8 + Math.sin(t * 2.4 + phase) * 2.4;
      if (kind === 2) value = Math.sin(t * 1.3 - phase * 0.4 + channelSeed) * 4 + Math.sin(t * 3.6 + phase * 0.8) * 1.4;
      if (kind === 3) value = Math.sin(t * 0.27 + phase * 0.45 + channelSeed) * 7 + Math.sin(t * 1.06 + phase * 0.8) * 2.1;
      if (kind === 4) value = Math.sin(t * 3.9 + phase * 1.1 + channelSeed) * 2.1 + Math.sin(t * 6.4 - phase) * 0.95;
      const scale = kind === 0 ? amplitude : kind === 1 ? 0.36 : kind === 2 ? 0.22 : kind === 3 ? 0.24 : 0.14;
      const y = centerY + value * scale * (plotHeight / 100) * (kind === 0 ? 1 : 1.35);
      return { x, y };
    });
    primaryCoords = makeCoords(0);
    secondaryCoords = makeCoords(1);
    tertiaryCoords = makeCoords(2);
    quaternaryCoords = makeCoords(3);
    quinaryCoords = makeCoords(4);
  }

  const toPoints = (coords) => coords.map(({ x, y }) => `${x},${y}`).join(" ");
  const points = toPoints(primaryCoords);
  const secondaryPoints = secondaryCoords.length ? toPoints(secondaryCoords) : "";
  const tertiaryPoints = tertiaryCoords.length ? toPoints(tertiaryCoords) : "";
  const quaternaryPoints = quaternaryCoords.length ? toPoints(quaternaryCoords) : "";
  const quinaryPoints = quinaryCoords.length ? toPoints(quinaryCoords) : "";
  const areaPath = primaryCoords.length
    ? `M ${primaryCoords[0].x} ${centerY} L ${primaryCoords.map(({ x, y }) => `${x} ${y}`).join(" L ")} L ${primaryCoords[primaryCoords.length - 1].x} ${centerY} Z`
    : "";
  const eventMarkers = signalData?.length ? [] : [0.17, 0.39, 0.63, 0.84].map((ratio, index) => {
    const point = primaryCoords[Math.min(primaryCoords.length - 1, Math.floor(primaryCoords.length * ratio))] || { x: 0, y: centerY };
    return { ...point, index };
  });

  return (
    <svg
      className={`waveform ${compact ? "waveform-compact" : ""}`}
      viewBox={compact ? "0 0 1000 100" : "0 0 1000 150"}
      preserveAspectRatio="none"
      role="img"
      aria-label={`${signalData?.length ? "Recorded" : "Illustrative"} EEG waveform for ${channel}`}
    >
      <defs>
        <linearGradient id={`${waveformId}-waveGradient`} x1="0" x2="1">
          <stop offset="0%" stopColor="#D4AF37" />
          <stop offset="45%" stopColor="#F4D675" />
          <stop offset="75%" stopColor="#70D8E2" />
          <stop offset="100%" stopColor="#E87524" />
        </linearGradient>
        <linearGradient id={`${waveformId}-waveFill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#69D3DF" stopOpacity=".18" />
          <stop offset="100%" stopColor="#69D3DF" stopOpacity="0" />
        </linearGradient>
        <filter id={`${waveformId}-waveGlow`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0.08  0 1 0 0 0.42  0 0 1 0 0.48  0 0 0 .72 0" result="tint" />
          <feMerge><feMergeNode in="tint" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <clipPath id={`${waveformId}-plotClip`}>
          <rect x={plot.left} y={plot.top} width={plotWidth} height={plotHeight} />
        </clipPath>
      </defs>

      {!compact && (
        <g className="waveform-axis" fill="currentColor" opacity="0.72">
          {[plot.top, centerY, plot.bottom].map((y, index) => (
            <g key={index}>
              <line x1={plot.left} y1={y} x2={plot.right} y2={y}
                stroke="currentColor" strokeOpacity={index === 1 ? "0.28" : "0.12"}
                strokeDasharray={index === 1 ? "0" : "3 7"} />
              <text x="63" y={y + 3} textAnchor="end" fontSize="10">
                {index === 0 ? "+1.0" : index === 1 ? "0" : "−1.0"}
              </text>
            </g>
          ))}
          {timeTicks.map((tick, index) => (
            <g key={index}>
              <line x1={tick.x} y1={plot.top} x2={tick.x} y2={plot.bottom}
                stroke="currentColor" strokeOpacity="0.12" strokeDasharray="3 7" />
              <text x={tick.x} y="137"
                textAnchor={index === 0 ? "start" : index === 4 ? "end" : "middle"} fontSize="10">
                {tick.label}s
              </text>
            </g>
          ))}
          <text x="76" y="9" textAnchor="start" fontSize="8" letterSpacing="1">REL. AMPLITUDE</text>
          <text x="985" y="148" textAnchor="end" fontSize="9" letterSpacing="1.2">TIME</text>
        </g>
      )}

      <g clipPath={`url(#${waveformId}-plotClip)`}>
        {!compact && <path d={areaPath} fill={`url(#${waveformId}-waveFill)`} className="waveform-area" />}
        {quinaryPoints && <polyline points={quinaryPoints} className="waveform-ghost waveform-ghost--violet" />}
        {quaternaryPoints && <polyline points={quaternaryPoints} className="waveform-ghost waveform-ghost--gold" />}
        {tertiaryPoints && <polyline points={tertiaryPoints} className="waveform-ghost waveform-ghost--deep" />}
        {secondaryPoints && <polyline points={secondaryPoints} className="waveform-ghost waveform-ghost--cyan" />}
        <polyline points={points} fill="none" stroke={`url(#${waveformId}-waveGradient)`}
          strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          vectorEffect="non-scaling-stroke" filter={`url(#${waveformId}-waveGlow)`} />
        {eventMarkers.map((marker) => (
          <g key={marker.index} className="waveform-event-marker">
            <circle cx={marker.x} cy={marker.y} r="7" />
            <circle cx={marker.x} cy={marker.y} r="2.1" />
          </g>
        ))}
        {!reduceMotion && (
          <motion.line className="waveform-scanline" x1={plot.left} x2={plot.left}
            y1={plot.top} y2={plot.bottom} stroke="#65D7E3" strokeOpacity=".78"
            strokeWidth="1.15" strokeDasharray="3 4"
            animate={{ x1: [plot.left, plot.right], x2: [plot.left, plot.right] }}
            transition={{ duration: signalData?.length ? 7.5 : 5.2, repeat: Infinity, ease: "linear" }} />
        )}
        {!reduceMotion && (
          <motion.circle className="waveform-cursor" cy={centerY} r="4.2"
            animate={{ cx: [plot.left, plot.right], opacity: [0, 1, 1, 0] }}
            transition={{ duration: signalData?.length ? 7.5 : 5.2, repeat: Infinity, ease: "linear" }} />
        )}
      </g>
      {!compact && (
        <g className="waveform-readout" aria-hidden="true">
          <text x="78" y="17">SIGNAL TRACE / {String(channelNumber).padStart(2, "0")}</text>
          <text x="983" y="17" textAnchor="end">{signalData?.length ? "RECORDED DATA" : "MODELLED PREVIEW"}</text>
        </g>
      )}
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
        <motion.span animate={{ rotate: 360 }} transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}>✦</motion.span>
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

function AnimatedNumber({ value, duration = 1450 }) {
  const target = Number(value) || 0;
  const nodeRef = useRef(null);
  const [displayValue, setDisplayValue] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return undefined;
    let frame = 0;
    let startedAt = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (reduceMotion) {
        setDisplayValue(target);
        return;
      }
      const tick = (now) => {
        if (!startedAt) startedAt = now;
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = 1 - Math.pow(1 - progress, 4);
        setDisplayValue(target * eased);
        if (progress < 1) frame = requestAnimationFrame(tick);
        else setDisplayValue(target);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.55 });
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target, duration, reduceMotion]);

  return <span ref={nodeRef} className="animated-number">{Math.round(displayValue)}</span>;
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <motion.div
      className="section-heading"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="eyebrow">{eyebrow}</span>

      <motion.h2
        initial={{ opacity: 0, y: 22, filter: "blur(8px)" }}
        whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
      >
        {title}
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.7, delay: 0.25 }}
      >
        {description}
      </motion.p>
    </motion.div>
  );
}

/* Topic-specific scientific scenes. Animated previews are explicitly illustrative. */
function AboutAtlas() {
  const reduceMotion = useReducedMotion();
  const principles = [
    ["01", "Observe", "Start with the recorded EEG signal."],
    ["02", "Transform", "Reveal structure across time and frequency."],
    ["03", "Learn", "Evaluate patterns across subjects."],
  ];
  return (
    <Reveal className="about-atlas about-atlas-v2 about-atlas-observatory">
      <div className="atlas-copy atlas-copy-v2">
        <span className="eyebrow">THE NEUROSENSE FRAMEWORK / 01—04</span>
        <h3>Four disciplines.<br /><em>One connected intelligence.</em></h3>
        <p>
          NeuroSense brings neural signal processing, cognitive workload research,
          statistical feature design and machine learning into one exploratory workflow.
          Explore the neural network, inspect its conceptual regions and discover how
          each discipline contributes to the research pipeline.
        </p>
        <div className="atlas-principles">
          {principles.map(([number, title, copy], index) => (
            <motion.div
              className="atlas-principle" key={number}
              initial={{ opacity: 0, x: -18 }} whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ delay: reduceMotion ? 0 : index * 0.12, duration: reduceMotion ? 0 : 0.65 }}
            >
              <span>{number}</span><strong>{title}</strong><small>{copy}</small>
            </motion.div>
          ))}
        </div>
        <div className="atlas-footnote atlas-footnote-v2">RESEARCH FRAMEWORK · INTERACTIVE CONCEPTUAL VISUALIZATION</div>
      </div>
      <div className="about-atlas-observatory-main"><NeuralObservatory /></div>
    </Reveal>
  );
}

function MethodologyFlow() {
  const reduceMotion = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);
  const steps = [
    { n: "01", title: "RAW EEG", desc: "Multi-channel neural recordings form the input to the workflow.", tag: "SIGNAL INPUT", kind: "raw", glyph: "∿" },
    { n: "02", title: "SIGNAL CONDITIONING", desc: "Band-pass filtering and artifact handling prepare the signal.", tag: "PREPROCESSING", kind: "filter", glyph: "⌁" },
    { n: "03", title: "23 FEATURES", desc: "Time-domain and frequency-domain descriptors represent each segment.", tag: "FEATURE SPACE", kind: "features", glyph: "◉" },
    { n: "04", title: "SELECT + CLASSIFY", desc: "ANOVA SelectKBest and a trained Random Forest form the model path.", tag: "MACHINE LEARNING", kind: "forest", glyph: "❷" },
    { n: "05", title: "SUBJECT-WISE EVALUATION", desc: "GroupKFold evaluates generalization across held-out subjects.", tag: "VALIDATION", kind: "evaluate", glyph: "◉" },
  ];

  useEffect(() => {
    if (reduceMotion) return undefined;
    const timer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % steps.length);
    }, 2850);
    return () => window.clearInterval(timer);
  }, [reduceMotion, steps.length]);

  return (
    <Reveal className="method-flow-wrap method-flow-v2">
      <div className="visual-header-line">
        <span className="eyebrow">FROM RAW SIGNAL TO RESEARCH RESULT</span>
        <span>NEUROSENSE PIPELINE / 05 STAGES</span>
      </div>
      <div className="method-orchestration">
        <div><span>ACTIVE STAGE</span><strong>{String(activeStep + 1).padStart(2, "0")} <i>/ 05</i></strong></div>
        <div className="method-run-track"><motion.span initial={{ scaleX: 0 }} animate={{ scaleX: (activeStep + 1) / steps.length }} transition={{ duration: .7, ease: [0.22, 1, .36, 1] }} /></div>
        <span className="method-current-stage"><i />{steps[activeStep].tag}</span>
      </div>
      <div className="method-flow method-flow-v2-grid">
        {steps.map((step, index) => (
          <motion.div
            className={`method-step method-step-v2 method-${step.kind}${activeStep === index ? " is-active" : ""}`}
            key={step.n}
            role="button"
            tabIndex={0}
            aria-pressed={activeStep === index}
            onClick={() => setActiveStep(index)}
            onFocus={() => setActiveStep(index)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setActiveStep(index);
              }
            }}
            initial={{ opacity: 0, y: 28, rotateX: -7 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, amount: 0.22 }}
            whileHover={reduceMotion ? undefined : { y: -9, rotateX: 2, rotateY: index % 2 ? 2 : -2, borderColor: "rgba(101,215,227,.72)", boxShadow: "0 22px 55px rgba(0,0,0,.34)" }}
            whileTap={reduceMotion ? undefined : { scale: .985 }}
            transition={{ duration: reduceMotion ? 0 : .72, delay: reduceMotion ? 0 : index * .1, ease: [0.22, 1, .36, 1] }}
          >
            <div className="method-step-top"><span>{step.n} / 05</span><i>{step.glyph}</i></div>
            <div className={`method-visual method-visual-${step.kind}`} aria-hidden="true">
              {step.kind === "raw" && (
                <>
                  <div className="method-grid-lines" />
                  <svg viewBox="0 0 210 70"><path className="method-wave method-wave-a" d="M0 37 C10 8 22 64 34 36 S58 11 70 37 S94 62 106 36 S130 8 142 36 S166 61 178 36 S198 12 210 36" /><path className="method-wave method-wave-b" d="M0 23 C15 47 25 5 40 24 S66 49 80 23 S106 2 120 24 S146 48 160 23 S190 3 210 24" /></svg>
                </>
              )}
              {step.kind === "filter" && (
                <div className="method-filter-visual">
                  {Array.from({ length: 19 }, (_, i) => <motion.i key={i} animate={reduceMotion ? undefined : { scaleY: [.28, .7 + ((i * 7) % 10) / 14, .38] }} transition={{ duration: 1.6 + (i % 4) * .22, repeat: Infinity, repeatType: "mirror", delay: i * .025 }} />)}
                  <span className="method-filter-sweep" />
                </div>
              )}
              {step.kind === "features" && (
                <div className="method-feature-visual">
                  {Array.from({ length: 9 }, (_, i) => <motion.i key={i} animate={reduceMotion ? undefined : { height: [`${18 + (i * 7) % 25}%`, `${43 + (i * 11) % 50}%`, `${24 + (i * 9) % 38}%`] }} transition={{ duration: 2.2 + (i % 3) * .3, repeat: Infinity, repeatType: "mirror", delay: i * .06 }} />)}
                </div>
              )}
              {step.kind === "forest" && (
                <svg className="method-tree-visual" viewBox="0 0 210 80">
                  <g className="method-tree-branches"><path d="M105 9 L53 38 M105 9 L157 38 M53 38 L25 70 M53 38 L78 70 M157 38 L132 70 M157 38 L185 70" /></g>
                  <g className="method-tree-nodes"><circle cx="105" cy="9" r="6"/><circle cx="53" cy="38" r="5"/><circle cx="157" cy="38" r="5"/><circle cx="25" cy="70" r="4"/><circle cx="78" cy="70" r="4"/><circle cx="132" cy="70" r="4"/><circle cx="185" cy="70" r="4"/></g>
                </svg>
              )}
              {step.kind === "evaluate" && (
                <div className="method-fold-visual">
                  {Array.from({ length: 5 }, (_, i) => <motion.span key={i} animate={reduceMotion ? undefined : { opacity: [.35, 1, .35], scaleY: [1, 1.15, 1] }} transition={{ duration: 2, repeat: Infinity, delay: i * .18 }}><i>{`S${i + 1}`}</i></motion.span>)}
                  <b>GROUP K-FOLD</b>
                </div>
              )}
            </div>
            <div className="method-stage-tag">{step.tag}</div>
            <strong>{step.title}</strong>
            <p>{step.desc}</p>
            {index < steps.length - 1 && (
              <div className="method-connector-v2" aria-hidden="true">
                <motion.i animate={reduceMotion ? undefined : { x: [0, 18, 0], opacity: [.25, 1, .25] }} transition={{ duration: 2.1, repeat: Infinity, delay: index * .22 }} />
              </div>
            )}
          </motion.div>
        ))}
      </div>
      <div className="method-flow-foot method-flow-v2-foot">
        <span>RAW RECORDING</span><span>FILTER + CLEAN</span><span>23-D FEATURE VECTOR</span><span>RANDOM FOREST</span><span>GROUPKFOLD</span>
      </div>
      <div className="method-equation-line">
        <span>32-CHANNEL EEG</span><i>×</i><span>TIME + FREQUENCY FEATURES</span><i>→</i><strong>COGNITIVE STRESS EXPLORATION</strong>
      </div>
    </Reveal>
  );
}

function SignalStory() {
  const reduceMotion = useReducedMotion();
  const traces = [
    { label: "CH 01", channel: "Channel 01", tone: "gold", delay: 0 },
    { label: "CH 08", channel: "Channel 08", tone: "cyan", delay: .12 },
    { label: "CH 16", channel: "Channel 16", tone: "violet", delay: .24 },
  ];
  return (
    <Reveal className="signal-story signal-story-v2">
      <div className="signal-story-copy">
        <span className="eyebrow">SIGNAL ATLAS / MULTI-CHANNEL</span>
        <h3>Read the rhythm.<br /><em>Watch the signal move.</em></h3>
        <p>Explore several EEG channels as continuously moving traces. Upload a MATLAB recording in the viewer below to replace the illustrative preview with measured samples.</p>
        <div className="signal-status-pills"><span><i /> OSCILLATING DEMO</span><span>32-CHANNEL RESEARCH VIEW</span></div>
        <span className="signal-story-note">ILLUSTRATIVE WAVEFORMS · NOT A LIVE HARDWARE STREAM</span>
      </div>
      <div className="signal-stack signal-stack-v2">
        <div className="signal-stack-top"><span>NEURAL TRACE MONITOR</span><span className="signal-live-label"><i /> MOTION ACTIVE</span></div>
        {traces.map((trace) => (
          <div className={`signal-trace-row signal-trace-${trace.tone}`} key={trace.label}>
            <span>{trace.label}</span>
            <div className="signal-mini-plot"><Waveform compact channel={trace.channel} /></div>
            <motion.i animate={reduceMotion ? undefined : { opacity: [.3, 1, .3], scale: [.8, 1.25, .8] }} transition={{ duration: 1.8, repeat: Infinity, delay: trace.delay }} />
          </div>
        ))}
        <div className="signal-stack-bottom"><span>RELATIVE AMPLITUDE</span><span>TIME →</span></div>
        <div className="signal-stack-readouts"><div><small>CHANNELS</small><strong>32</strong></div><div><small>SAMPLE RATE</small><strong>128 <em>Hz</em></strong></div><div><small>DISPLAY</small><strong>CONTINUOUS</strong></div></div>
      </div>
    </Reveal>
  );
}

function FrequencyPreview() {
  const reduceMotion = useReducedMotion();
  const bands = [
    { name: "DELTA", color: "#8B9DFF", values: [18, 28, 43, 62, 76, 58, 42, 31, 20, 16, 29, 48] },
    { name: "THETA", color: "#70C7E8", values: [22, 42, 70, 82, 58, 35, 22, 40, 64, 76, 54, 31] },
    { name: "ALPHA", color: "#8CD9BC", values: [26, 52, 78, 62, 34, 21, 38, 67, 84, 60, 36, 24] },
    { name: "BETA", color: "#D7B77A", values: [24, 38, 29, 62, 43, 76, 48, 86, 62, 36, 54, 72] },
    { name: "GAMMA", color: "#D59BE4", values: [32, 55, 40, 74, 51, 83, 58, 92, 68, 45, 62, 80] },
  ];
  return (
    <div className="frequency-preview" role="img" aria-label="Illustrative animated preview of five EEG frequency bands. Not measured data.">
      <div className="frequency-preview-head"><span><i /> SIGNAL PREVIEW</span><b>DEMO MODE / NO FILE LOADED</b></div>
      <div className="frequency-preview-grid">
        {bands.map((band, bandIndex) => (
          <div className="frequency-preview-row" key={band.name} style={{ "--preview-tone": band.color }}>
            <strong>{band.name}</strong>
            <div className="frequency-preview-bars">
              {band.values.map((height, index) => (
                <motion.i
                  key={index}
                  style={{ height: `${height}%` }}
                  animate={reduceMotion ? { scaleY: 1, opacity: .76 } : { scaleY: [.48, 1.08, .62, .92, .48], opacity: [.5, 1, .7, .92, .5] }}
                  transition={{ duration: 2.15 + (index % 4) * .31, delay: bandIndex * .14 + index * .045, repeat: reduceMotion ? 0 : Infinity, ease: "easeInOut" }}
                />
              ))}
            </div>
            <small>{bandIndex === 0 ? "0.5–4" : bandIndex === 1 ? "4–8" : bandIndex === 2 ? "8–13" : bandIndex === 3 ? "13–30" : "30–45"} Hz</small>
          </div>
        ))}
      </div>
      <div className="frequency-preview-foot"><span>AMPLITUDE / CONCEPTUAL</span><span>UPLOAD EEG TO REPLACE WITH MEASURED POWER →</span></div>
    </div>
  );
}


function FrequencyWaveArtwork() {
  const reduceMotion = useReducedMotion();
  const ribbons = [
    "M22 122 C88 29 129 38 178 105 S269 198 322 108 S415 27 490 106",
    "M18 157 C93 67 131 71 181 133 S271 220 323 143 S416 61 492 140",
    "M27 190 C99 105 139 105 187 162 S270 246 326 177 S418 98 485 171",
    "M39 217 C101 151 145 139 195 191 S274 263 331 211 S423 143 476 202",
    "M58 239 C112 192 155 173 202 213 S280 276 339 236 S421 181 458 225",
  ];
  return (
    <div className="frequency-ribbon-art" aria-hidden="true">
      <div className="frequency-ribbon-glow" />
      <motion.div className="frequency-ribbon-orbit" animate={reduceMotion ? undefined : { rotate: 360 }} transition={{ duration: 38, repeat: Infinity, ease: "linear" }} />
      <svg viewBox="0 0 520 280" className="frequency-ribbon-svg">
        <defs>
          <linearGradient id="frequencyRibbonGradient" x1="0" y1="0" x2="1" y2=".3">
            <stop offset="0" stopColor="#d6b879" stopOpacity=".1"/>
            <stop offset=".36" stopColor="#75dce3" stopOpacity=".95"/>
            <stop offset=".72" stopColor="#e6c98f" stopOpacity=".78"/>
            <stop offset="1" stopColor="#73cbd4" stopOpacity=".14"/>
          </linearGradient>
          <filter id="frequencyRibbonBlur" x="-40%" y="-50%" width="180%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <ellipse cx="260" cy="151" rx="235" ry="105" fill="rgba(75,191,203,.06)" />
        <g className="frequency-ribbon-guides"><path d="M25 77 H495"/><path d="M25 142 H495"/><path d="M25 207 H495"/></g>
        {ribbons.map((d,i)=>(
          <g key={i}>
            <motion.path d={d} className="frequency-ribbon-under" style={{ strokeWidth: 16-i*1.5 }} animate={reduceMotion ? undefined : { y:[0,-4,0], opacity:[.12,.27,.12] }} transition={{ duration:5.8+i*.7, repeat:Infinity, ease:"easeInOut", delay:i*.18 }}/>
            <motion.path d={d} className="frequency-ribbon-line" style={{ strokeWidth: 2.5-i*.18 }} animate={reduceMotion ? undefined : { strokeDashoffset:[0,-140], opacity:[.5,1,.5] }} transition={{ duration:7+i*.8, repeat:Infinity, ease:"linear", delay:i*.3 }}/>
          </g>
        ))}
        {[0,1,2,3,4,5,6,7,8].map((i)=>(
          <motion.circle key={i} cx={40+i*55} cy={130+Math.sin(i*1.12)*67} r={i%3===0?3:1.8} fill={i%2===0?"#e7cb91":"#83e5e7"} animate={reduceMotion ? undefined : { opacity:[.2,1,.2], scale:[.65,1.6,.65], cy:[130+Math.sin(i*1.12)*67,117+Math.sin(i*1.12)*55,130+Math.sin(i*1.12)*67] }} transition={{ duration:2.7+(i%4)*.4, repeat:Infinity, ease:"easeInOut", delay:i*.19 }}/>
        ))}
      </svg>
      <span className="frequency-ribbon-caption">PHASE / AMPLITUDE / RHYTHM</span>
    </div>
  );
}

function SpectralStory() {
  const reduceMotion = useReducedMotion();
  const bands = [
    { name: "DELTA", hint: "SLOW RHYTHM", range: "LOW", color: "#8B9DFF", bars: [9, 14, 23, 31, 42, 52, 46, 38, 28, 20, 13] },
    { name: "THETA", hint: "TRANSITION", range: "LOW–MID", color: "#70C7E8", bars: [12, 24, 40, 52, 42, 24, 14, 22, 37, 48, 34] },
    { name: "ALPHA", hint: "IDLE RHYTHM", range: "MID", color: "#8CD9BC", bars: [17, 32, 48, 39, 20, 12, 21, 40, 51, 34, 18] },
    { name: "BETA", hint: "ACTIVE RHYTHM", range: "MID–HIGH", color: "#D7B77A", bars: [11, 24, 18, 34, 20, 43, 28, 48, 31, 18, 38] },
    { name: "GAMMA", hint: "FAST RHYTHM", range: "HIGH", color: "#D59BE4", bars: [13, 29, 17, 39, 25, 46, 33, 51, 41, 22, 35] },
  ];
  return (
    <Reveal className="spectral-story spectral-story-v2">
      <div className="spectral-story-head">
        <div><span className="eyebrow">SPECTRAL LANDSCAPE / LIVE MOTION STUDY</span><h3>Five frequency families.<br /><em>One evolving signal.</em></h3><p className="spectral-deck">A moving visual study of how frequency families occupy different parts of the EEG spectrum.</p></div>
        <div className="spectral-head-art">
          <FrequencyWaveArtwork />
          <div className="spectral-live-chip"><span><i /> OSCILLATING</span><small>ILLUSTRATIVE DEMO</small></div>
        </div>
      </div>
      <div className="spectral-bands spectral-bands-v2">
        {bands.map((band, index) => (
          <motion.div
            className="spectral-band spectral-band-v2"
            key={band.name}
            initial={{ opacity: 0, y: 24, rotateX: -8 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, amount: .3 }}
            whileHover={reduceMotion ? undefined : { y: -7, borderColor: `${band.color}88`, boxShadow: `0 18px 40px ${band.color}18` }}
            transition={{ duration: reduceMotion ? 0 : .65, delay: reduceMotion ? 0 : index * .09 }}
          >
            <div className="spectral-band-top"><span>{`0${index + 1}`}</span><small>{band.range}</small></div>
            <div className="spectral-bars spectral-bars-v2" aria-hidden="true">
              {band.bars.map((height, barIndex) => {
                const base = Math.max(.18, height / 56);
                const wave = [base * .58, base, Math.min(1.14, base * 1.25), base * .76, Math.min(1.08, base * .94)];
                return (
                  <motion.i
                    key={barIndex}
                    style={{ background: band.color, height: `${height}%` }}
                    animate={reduceMotion ? { scaleY: base } : { scaleY: wave }}
                    transition={{ duration: 1.25 + (barIndex % 4) * .27 + index * .1, repeat: reduceMotion ? 0 : Infinity, repeatType: "mirror", ease: "easeInOut", delay: barIndex * .045 + index * .14 }}
                  />
                );
              })}
              <motion.span className="spectral-scanline" animate={reduceMotion ? undefined : { x: ["-10%", "110%"] }} transition={{ duration: 3.2 + index * .25, repeat: Infinity, ease: "linear", delay: index * .35 }} />
            </div>
            <div className="spectral-band-bottom"><strong style={{ color: band.color }}>{band.name}</strong><span>{band.hint}</span></div>
          </motion.div>
        ))}
      </div>
      <div className="spectral-frequency-ruler"><span>LOWER FREQUENCY</span><div><i /><i /><i /><i /><i /></div><span>INCREASING FREQUENCY →</span></div>
      <div className="spectral-story-footer"><span>5 BAND FAMILIES</span><span>CONTINUOUS VISUAL OSCILLATION</span><span>DEMO VALUES ARE NOT MEASUREMENTS</span></div>
      <p className="spectral-disclaimer">This animated landscape is a conceptual demonstration, not live EEG acquisition or measured power. Upload a recording to view its actual Welch PSD and band-power values in the analysis panels below.</p>
    </Reveal>
  );
}

function ModelArchitecture() {
  return (
    <div className="model-architecture" aria-label="Illustration of the NeuroSense machine learning pipeline">
      <div className="model-architecture-top"><span className="eyebrow">MODEL ARCHITECTURE</span><span>INFERENCE PATH / CONCEPTUAL</span></div>
      <div className="model-architecture-flow">
        <div className="model-input-node"><span>EEG</span><small>32 CHANNELS</small></div>
        <div className="model-flow-line"><i /></div>
        <div className="model-feature-node"><span>23</span><small>FEATURES</small></div>
        <div className="model-flow-line"><i /></div>
        <div className="forest-graphic">
          <svg viewBox="0 0 190 110" role="img" aria-label="Stylised random forest tree nodes">
            <g stroke="rgba(90,210,220,.55)" strokeWidth="1.4" fill="none"><path d="M95 15 L47 49 M95 15 L143 49 M47 49 L23 83 M47 49 L70 83 M143 49 L120 83 M143 49 L167 83" /></g>
            <g fill="#D7B77A" stroke="#F0D9A3" strokeWidth="1"><circle cx="95" cy="15" r="7"/><circle cx="47" cy="49" r="6"/><circle cx="143" cy="49" r="6"/></g>
            <g fill="#53D7E8" stroke="#B0F5F7" strokeWidth="1"><circle cx="23" cy="83" r="5"/><circle cx="70" cy="83" r="5"/><circle cx="120" cy="83" r="5"/><circle cx="167" cy="83" r="5"/></g>
            <g stroke="rgba(215,183,122,.6)" strokeDasharray="2 4"><path d="M95 22 L95 99" /></g>
          </svg>
          <small>RANDOM FOREST</small>
        </div>
      </div>
      <div className="model-architecture-bottom"><span>FEATURE VECTOR</span><span>ENSEMBLE CLASSIFIER</span><span>MODEL OUTPUT</span></div>
    </div>
  );
}

function ResearchRoadmap() {
  const phases = [
    { n: "01", title: "Observe", text: "Explore electrical activity through EEG recordings." },
    { n: "02", title: "Transform", text: "Prepare signals and derive useful descriptors." },
    { n: "03", title: "Evaluate", text: "Study patterns through machine-learning methods." },
    { n: "04", title: "Explore", text: "Bring the workflow into an interactive research interface." },
  ];
  return (
    <Reveal className="research-roadmap">
      <div className="research-roadmap-head"><span className="eyebrow">RESEARCH JOURNEY</span><span>FROM DATA TO EXPLORATION</span></div>
      <div className="research-roadmap-track">
        {phases.map((phase, index) => (
          <motion.div className="roadmap-phase" key={phase.n} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * .12 }}>
            <span className="roadmap-number">{phase.n}</span><span className="roadmap-node" /><h4>{phase.title}</h4><p>{phase.text}</p>
          </motion.div>
        ))}
      </div>
    </Reveal>
  );
}



function CortexInstallation() {
  const reduceMotion = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const shell = "M333 83 C309 61 277 63 257 82 C231 66 199 74 184 96 C153 85 126 102 123 131 C93 143 82 173 96 198 C75 222 88 255 111 268 C112 298 140 316 168 305 C190 329 222 320 239 299 C258 321 291 322 309 300 C339 315 371 297 372 269 C402 257 415 226 395 202 C414 177 401 144 374 132 C373 103 348 84 333 83 Z";
  const folds = [
    "M166 112 C194 94 224 108 221 131 C218 151 190 156 185 174 C180 194 206 201 226 187 C248 172 268 180 266 202 C264 221 241 229 235 248 C229 268 247 279 266 273",
    "M126 160 C148 139 174 147 177 165 C181 186 157 198 146 208 C132 223 142 244 165 243 C185 242 197 257 190 274",
    "M143 273 C159 252 187 251 199 269 C209 286 196 300 184 305",
    "M209 89 C225 100 244 118 239 136 C234 153 216 157 207 168",
    "M283 91 C260 105 252 126 263 145 C274 163 299 155 308 176 C318 197 295 211 282 220 C263 234 274 257 293 264 C312 271 318 286 309 300",
    "M365 157 C344 137 318 146 315 166 C312 184 336 197 348 209 C363 225 352 246 329 244 C309 242 296 257 303 275",
    "M355 274 C339 252 311 252 299 270 C289 286 302 300 315 306",
    "M331 93 C313 108 300 126 306 141 C313 158 334 159 342 174",
    "M102 204 C119 190 138 190 149 205",
    "M382 205 C365 190 346 190 335 205",
    "M198 212 C213 201 229 205 233 219 C238 233 224 242 212 248",
    "M302 212 C287 201 271 205 267 219 C262 233 276 242 288 248",
    "M164 127 C179 118 194 120 200 132",
    "M352 127 C337 118 322 120 316 132",
  ];
  const connections = [
    "M145 163 C180 144 203 151 225 177 C248 204 272 205 297 176 C322 147 348 149 374 171",
    "M118 231 C157 207 190 215 218 241 C246 267 273 264 300 238 C327 211 357 211 385 231",
    "M175 104 C201 125 223 131 248 128 C274 125 297 115 324 99",
    "M149 284 C180 263 210 264 235 281 C260 298 292 294 324 276",
    "M211 90 C231 111 238 144 253 167 C269 191 291 202 313 209",
  ];
  const nodes = [
    [145,163],[183,151],[225,177],[253,199],[297,176],[337,153],[374,171],
    [118,231],[157,216],[218,241],[247,258],[300,238],[344,215],[385,231],
    [175,104],[218,128],[248,128],[286,122],[324,99],[149,284],[190,266],[235,281],[276,294],[324,276],
    [253,167],[313,209],[201,197],[353,262]
  ];

  return (
    <div className="cortex-installation" role="img" aria-label="Conceptual three-dimensional cortical sculpture with layered neural pathways and pulsing synaptic connections">
      <div className="cortex-aura" />
      <motion.div
        className="cortex-orbit cortex-orbit-a"
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 46, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className="cortex-orbit cortex-orbit-b"
        animate={reduceMotion ? undefined : { rotate: -360 }}
        transition={{ duration: 63, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className="cortex-orbit cortex-orbit-c"
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 82, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className="cortex-art-object"
        animate={reduceMotion ? undefined : { y: [0, -9, 0], rotateZ: [-1.2, .8, -1.2], rotateY: [-3, 3, -3] }}
        transition={{ duration: 9.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg viewBox="0 0 500 390" className="cortex-svg" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-cortexSurface`} x1=".1" y1=".05" x2=".94" y2=".92">
              <stop offset="0" stopColor="#fff0c8" stopOpacity=".88" />
              <stop offset=".26" stopColor="#8ad9dc" stopOpacity=".48" />
              <stop offset=".62" stopColor="#183d4b" stopOpacity=".76" />
              <stop offset="1" stopColor="#d2aa69" stopOpacity=".74" />
            </linearGradient>
            <linearGradient id={`${uid}-cortexEdge`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe9b6" />
              <stop offset=".48" stopColor="#82e2e3" />
              <stop offset="1" stopColor="#c99a5e" />
            </linearGradient>
            <linearGradient id={`${uid}-cortexFiber`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#e8c98b" stopOpacity=".15" />
              <stop offset=".46" stopColor="#8de9e8" stopOpacity=".95" />
              <stop offset="1" stopColor="#e9c886" stopOpacity=".28" />
            </linearGradient>
            <radialGradient id={`${uid}-cortexCore`}>
              <stop offset="0" stopColor="#77e0e5" stopOpacity=".28" />
              <stop offset="1" stopColor="#77e0e5" stopOpacity="0" />
            </radialGradient>
            <filter id={`${uid}-cortexGlow`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="3.4" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <clipPath id={`${uid}-cortexClip`}><path d={shell} /></clipPath>
          </defs>
          <ellipse cx="250" cy="195" rx="196" ry="152" fill={`url(#${uid}-cortexCore)`} />
          <path d={shell} transform="translate(11 10)" fill="#050d14" opacity=".7" stroke="#6bcbd4" strokeOpacity=".18" strokeWidth="12" />
          <path d={shell} transform="translate(6 5)" fill="#1c3943" fillOpacity=".38" stroke="#d8b779" strokeOpacity=".32" strokeWidth="3" />
          <path d={shell} fill={`url(#${uid}-cortexSurface)`} fillOpacity=".19" stroke={`url(#${uid}-cortexEdge)`} strokeWidth="2.7" filter={`url(#${uid}-cortexGlow)`} />
          <g clipPath={`url(#${uid}-cortexClip)`}>
            <path d="M115 165 C167 82 228 69 267 102 C303 131 343 99 399 136" fill="none" stroke="#e9d3a0" strokeOpacity=".18" strokeWidth="24" />
            <path d="M103 240 C154 198 186 187 220 209 C263 236 296 216 337 185 C364 165 385 171 405 194" fill="none" stroke="#4bb6c3" strokeOpacity=".14" strokeWidth="36" />
            <g className="cortex-folds">
              {folds.map((d, i) => <path key={i} d={d} stroke={`url(#${uid}-cortexEdge)`} style={{ opacity: .43 + (i % 3) * .12 }} />)}
            </g>
            <g className="cortex-contours">
              <path d="M94 190 C116 112 186 72 249 83 C314 94 381 116 408 183 C428 235 385 292 332 310" />
              <path d="M106 207 C131 142 190 105 249 113 C308 120 362 143 390 203 C411 249 367 283 323 294" />
              <path d="M127 226 C154 174 198 145 249 145 C300 145 345 170 367 216 C386 257 345 278 309 280" />
              <path d="M157 246 C183 204 214 184 251 181 C289 179 324 199 342 229 C360 260 323 271 294 267" />
            </g>
            <g className="cortex-connectome">
              {connections.map((d, i) => <motion.path key={i} d={d} stroke={`url(#${uid}-cortexFiber)`} animate={reduceMotion ? undefined : { strokeDashoffset: [0, -110], opacity: [.45, .98, .45] }} transition={{ duration: 6 + i * .8, repeat: Infinity, ease: "linear", delay: i * .32 }} />)}
            </g>
            <path d="M250 83 C236 126 262 151 249 190 C239 225 258 253 250 306" className="cortex-fissure" />
            <g className="cortex-electrodes">
              {nodes.map(([cx, cy], i) => (
                <motion.circle key={i} cx={cx} cy={cy} r={i % 5 === 0 ? 3.6 : 2.3}
                  animate={reduceMotion ? undefined : { opacity: [.28, 1, .4], scale: [.78, 1.5, .78] }}
                  transition={{ duration: 2.3 + (i % 4) * .45, repeat: Infinity, ease: "easeInOut", delay: i * .075 }} />
              ))}
            </g>
            <g className="cortex-grain-lines">
              {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${90 + i * 27} ${96 + (i % 3) * 6} Q${160 + i * 17} ${70 + (i % 4) * 9} ${390 - i * 9} ${110 + (i % 5) * 11}`} />)}
            </g>
          </g>
          <path d="M251 300 C240 316 241 338 252 355 C265 339 267 317 259 300" fill="none" stroke={`url(#${uid}-cortexEdge)`} strokeWidth="4" strokeLinecap="round" opacity=".7" />
          <path d="M140 322 C179 348 220 356 252 356 C287 356 327 347 361 322" fill="none" stroke="#7bd9df" strokeOpacity=".2" strokeWidth="1" strokeDasharray="3 7" />
        </svg>
      </motion.div>
      <motion.div className="cortex-scan-beam" animate={reduceMotion ? undefined : { y: [0, 230], opacity: [0, .65, .1, 0] }} transition={{ duration: 7.2, repeat: Infinity, ease: "easeInOut" }} />
      <span className="cortex-coordinate cortex-coordinate-a">CORTEX / LAYER 03</span>
      <span className="cortex-coordinate cortex-coordinate-b">SYNAPTIC FIELD / ACTIVE</span>
      <span className="cortex-object-caption">VOLUMETRIC CONNECTOME STUDY</span>
      <i className="cortex-orbit-point point-a" /><i className="cortex-orbit-point point-b" /><i className="cortex-orbit-point point-c" />
    </div>
  );
}


function NeuralBrainVisual() {
  const reduceMotion = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const nodeSet = [
    [102,142],[126,111],[155,91],[191,76],[225,89],[252,116],[286,91],[321,83],[355,103],[384,133],
    [91,180],[124,174],[156,152],[190,143],[224,159],[255,184],[291,158],[326,149],[363,170],[396,184],
    [110,220],[144,214],[177,202],[212,214],[247,229],[282,210],[318,214],[354,224],[385,235],
    [145,257],[183,250],[220,270],[255,264],[293,259],[331,265],[365,253]
  ];
  const links = [
    "M102 142 Q148 55 191 76 T286 91 T384 133",
    "M91 180 Q147 120 190 143 T291 158 T396 184",
    "M110 220 Q151 177 177 202 T255 229 T354 224 T385 235",
    "M145 257 Q185 224 220 270 T293 259 T365 253",
    "M126 111 Q163 155 156 214", "M191 76 Q205 127 212 214",
    "M252 116 Q255 149 255 184 Q252 224 255 264",
    "M321 83 Q301 132 318 214", "M355 103 Q354 164 365 253",
    "M126 174 Q216 190 291 158", "M156 152 Q240 106 326 149",
    "M177 202 Q244 175 318 214", "M183 250 Q256 232 331 265",
  ];
  return (
    <div className="analysis-visual analysis-visual-field" aria-label="Animated conceptual neural field with electrode nodes and signal pathways">
      <div className="analysis-visual-topline">
        <span><i /> CORTICAL FIELD / LIVE VISUAL</span>
        <span>NS–02</span>
      </div>
      <div className="neural-field-stage">
        <div className="neural-field-halo" />
        <motion.div className="neural-field-orbit orbit-one" animate={reduceMotion ? undefined : { rotate: 360 }} transition={{ duration: 48, repeat: Infinity, ease: "linear" }} />
        <motion.div className="neural-field-orbit orbit-two" animate={reduceMotion ? undefined : { rotate: -360 }} transition={{ duration: 58, repeat: Infinity, ease: "linear" }} />
        <motion.div className="neural-field-object" animate={reduceMotion ? undefined : { y: [0, -7, 0], rotateZ: [-.7, .7, -.7] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}>
          <svg viewBox="0 0 500 330" className="neural-field-svg" aria-hidden="true">
            <defs>
              <radialGradient id={`${uid}-fieldGlow`}><stop offset="0" stopColor="#71dce3" stopOpacity=".24"/><stop offset="1" stopColor="#71dce3" stopOpacity="0"/></radialGradient>
              <linearGradient id={`${uid}-fieldLine`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9bd82"/><stop offset=".5" stopColor="#67dbe4"/><stop offset="1" stopColor="#d9bd82"/></linearGradient>
              <filter id={`${uid}-fieldBlur`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            </defs>
            <ellipse cx="250" cy="165" rx="210" ry="140" fill={`url(#${uid}-fieldGlow)`}/>
            <path d="M250 36 C165 24 91 85 85 157 C78 229 141 285 230 291 C332 300 414 244 414 162 C414 91 337 36 250 36Z" fill="rgba(77,172,185,.045)" stroke={`url(#${uid}-fieldLine)`} strokeOpacity=".42" strokeWidth="1.4"/>
            <path d="M250 36 C188 77 163 117 170 162 C179 214 213 250 250 291 C287 250 321 214 330 162 C337 117 312 77 250 36Z" fill="none" stroke="#8bdde2" strokeOpacity=".25" strokeWidth="1.1" strokeDasharray="3 6"/>
            <g className="neural-field-latitudes"><path d="M102 126 Q250 46 398 126"/><path d="M88 159 Q250 89 412 159"/><path d="M96 204 Q250 132 404 204"/><path d="M132 247 Q250 190 368 247"/></g>
            <g className="neural-field-links" filter={`url(#${uid}-fieldBlur)`}>
              {links.map((d,i)=>(
                <motion.path
                  key={i}
                  d={d}
                  stroke={`url(#${uid}-fieldLine)`}
                  animate={reduceMotion ? undefined : { strokeDashoffset:[0,-95], opacity:[.28,.92,.28] }}
                  transition={{ duration:6+i*.31, repeat:Infinity, ease:"linear", delay:i*.12 }}
                />
              ))}
            </g>
            <g className="neural-field-nodes">
              {nodeSet.map(([cx,cy],i)=>(
                <motion.circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={i%6===0?4:2.4}
                  animate={reduceMotion ? undefined : { opacity:[.24,1,.38], scale:[.75,1.55,.75] }}
                  transition={{ duration:2.2+(i%5)*.25, repeat:Infinity, delay:i*.055, ease:"easeInOut" }}
                />
              ))}
            </g>
            <path d="M250 40 L250 293" stroke="#efd49c" strokeOpacity=".2" strokeDasharray="2 6"/>
            <circle cx="250" cy="164" r="8" fill="#e9cb8b" opacity=".16"/>
          </svg>
        </motion.div>
        <motion.div className="neural-field-scan" animate={reduceMotion ? undefined : { x:["-42%","42%"], opacity:[0,.72,0] }} transition={{ duration:7, repeat:Infinity, ease:"easeInOut" }}/>
        <span className="neural-field-label label-a">32 NODE FIELD</span>
        <span className="neural-field-label label-b">SIGNAL CONVERGENCE</span>
        <span className="neural-field-caption">CONCEPTUAL CORTICAL TOPOLOGY</span>
      </div>
      <div className="analysis-visual-meta">
        <div><strong>32</strong><span>EEG CHANNELS</span></div>
        <div><strong>23</strong><span>EXTRACTED FEATURES</span></div>
        <div><strong>05</strong><span>FREQUENCY BANDS</span></div>
      </div>
    </div>
  );
}

function App() {
  const reduceMotion = useReducedMotion();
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
  const [recordingBundle, setRecordingBundle] = useState(null);
  const [samplingRateOverride, setSamplingRateOverride] = useState("");
  const analysisAbortRef = useRef(null);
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

  // Cancel any in-flight analysis when the component unmounts.
  useEffect(() => () => analysisAbortRef.current?.abort(), []);

  // All 32 traces arrive in the single /recording-bundle response. Channel
  // selection and 4/8/16/32 layouts are local-only; changing a selector never
  // uploads the same recording again.
  useEffect(() => {
    if (!recordingBundle) {
      setRealChannelData(null);
      setMultiChannelData({});
      return;
    }

    const sampleRate = Number(recordingBundle.metadata?.sampling_rate_hz) || 128;
    const channels = Array.isArray(recordingBundle.channel_data) ? recordingBundle.channel_data : [];
    const channelMap = Object.fromEntries(
      channels.map((channel) => [
        Number(channel.channel_number),
        { ...channel, sampling_rate_hz: sampleRate },
      ])
    );
    setMultiChannelData(channelMap);

    const selectedNumber = Number.parseInt(String(selectedChannel).replace(/\D/g, ""), 10) || 1;
    setRealChannelData(channelMap[selectedNumber] || null);
    setChannelError("");
    setMultiChannelError("");
  }, [recordingBundle, selectedChannel]);

  const selectEEGFile = (file) => {
    if (!file) return;

    analysisAbortRef.current?.abort();
    setIsAnalyzing(false);
    setIsLoadingChannel(false);
    setIsLoadingMulti(false);
    setIsLoadingFrequency(false);
    if (!isSupportedEEGFile(file)) {
      const supported = ".mat, .edf, .bdf, .fif, .set, .csv and .tsv";
      setUploadMessage(`Unsupported file type. Please choose ${supported}.`);
      setChannelError(`Unsupported file type. Please choose ${supported}.`);
      setSelectedFile(null);
      setSignalFile(null);
      setRecordingBundle(null);
      setAnalysisResult(null);
      setFrequencyAnalysis(null);
      return;
    }

    if (file.size > MAX_EEG_UPLOAD_BYTES) {
      const message = "The selected file exceeds the 100 MB upload limit.";
      setUploadMessage(message);
      setChannelError(message);
      setSelectedFile(null);
      setSignalFile(null);
      setRecordingBundle(null);
      setAnalysisResult(null);
      setFrequencyAnalysis(null);
      return;
    }

    setSelectedFile(file);
    setSignalFile(file);
    setRecordingBundle(null);
    setRealChannelData(null);
    setMultiChannelData({});
    setAnalysisResult(null);
    setFrequencyAnalysis(null);
    setSamplingRateOverride("");
    setUploadMessage("File selected. Click Analyze EEG to process the recording.");
    setChannelError("");
    setMultiChannelError("");
    setFrequencyError("");
    setIsLoadingChannel(false);
    setIsLoadingMulti(false);
    setIsLoadingFrequency(false);
  };

  const handleSignalFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    selectEEGFile(file);
  };

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    selectEEGFile(file);
  };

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
      setUploadMessage("Please select a supported EEG recording first.");
      return;
    }

    const extension = getEEGFileExtension(selectedFile.name);
    const override = samplingRateOverride.trim();
    if (override) {
      const parsedRate = Number(override);
      if (!Number.isFinite(parsedRate) || parsedRate <= 90) {
        setUploadMessage("Enter a valid sampling-rate override greater than 90 Hz.");
        return;
      }
    }

    analysisAbortRef.current?.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    setIsAnalyzing(true);
    setIsLoadingChannel(true);
    setIsLoadingMulti(true);
    setIsLoadingFrequency(true);
    setAnalysisResult(null);
    setRecordingBundle(null);
    setFrequencyAnalysis(null);
    setChannelError("");
    setMultiChannelError("");
    setFrequencyError("");
    setUploadMessage("Uploading once · processing 32 channels · calculating PSD and 23 features...");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      // Always request all 32 traces once. 4/8/16/32 are presentation choices
      // handled locally after the response, so no selector causes re-upload.
      formData.append("channel_count", "32");
      formData.append("max_points", "1200");
      formData.append("include_prediction", "true");
      if (override) formData.append("sampling_rate_hz", override);

      const response = await fetch(`${API_BASE_URL}/recording-bundle`, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || `EEG analysis failed (HTTP ${response.status}).`);
      }
      if (!data.success || !Array.isArray(data.channel_data) || data.channel_data.length !== 32) {
        throw new Error("The API response did not contain all 32 EEG channels. Check the backend version and try again.");
      }

      const metadata = data.metadata || {};
      const sampleRate = Number(metadata.sampling_rate_hz) || 128;
      const frequency = {
        ...(data.frequency_analysis || {}),
        filename: data.filename || selectedFile.name,
        channels: Number(data.channels_total) || 32,
        samples: Number(metadata.samples) || 0,
        sampling_rate_hz: sampleRate,
        duration_seconds: Number(metadata.duration_seconds) || 0,
      };
      const classification = data.classification || {};
      const normalizedResult = {
        ...classification,
        success: true,
        filename: data.filename || selectedFile.name,
        channels: Number(data.channels_total) || 32,
        samples: Number(metadata.samples) || 0,
        sampling_rate_hz: sampleRate,
        duration_seconds: Number(metadata.duration_seconds) || 0,
        features: data.features || {},
        metadata,
        disclaimer: data.disclaimer || "Research prototype only. Not a medical diagnosis.",
      };

      setRecordingBundle(data);
      setFrequencyAnalysis(frequency);
      setAnalysisResult(normalizedResult);
      setSelectedSpectrumChannel("Overall");
      setUploadMessage(`Analysis complete · 32 channels · ${Object.keys(data.features || {}).length} features · ${sampleRate} Hz.`);
    } catch (error) {
      if (error.name !== "AbortError") {
        const message = error.message || "Could not connect to the NeuroSense EEG backend.";
        setUploadMessage(message);
        setChannelError(message);
        setMultiChannelError(message);
        setFrequencyError(message);
      }
    } finally {
      if (analysisAbortRef.current === controller) analysisAbortRef.current = null;
      if (!controller.signal.aborted) {
        setIsAnalyzing(false);
        setIsLoadingChannel(false);
        setIsLoadingMulti(false);
        setIsLoadingFrequency(false);
      }
    }
  };

  return (
    <div className="app-shell">
      <NeuralBackground />

      {/* HEADER */}

      <header className="site-header">
        <button className="brand" onClick={() => navigate("home")}>
          <div className="brand-symbol">N<span>✦</span></div>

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
          {menuOpen ? "×" : "☰"}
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

        <div className="header-actions">
          <a
            className="header-linkedin"
            href="https://www.linkedin.com/in/snehashis-mukhopadhyay/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Connect with Snehashis Mukhopadhyay on LinkedIn"
          >
            <span className="linkedin-mark">in</span>
            <span>LinkedIn</span>
            <i aria-hidden="true">↗</i>
          </a>
          <a
            className="header-email"
            href="https://mail.google.com/mail/?view=cm&fs=1&to=mukhopadhyaysnehashis@gmail.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Email Snehashis Mukhopadhyay"
          >
            <GmailMark className="email-mark" />
            <span>Email</span>
          </a>
          <button
            className="header-cta"
            onClick={() => navigate("analysis")}
          >
            Explore AI <span aria-hidden="true">↗</span>
          </button>
        </div>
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
              Decode the signal.
              <br />
              <span>Understand</span>
              <br />
              the mind.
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
              <span>40 RESEARCH SUBJECTS</span>
              <span>480 EEG RECORDINGS</span>
              <span>23 SIGNAL FEATURES</span>
            </motion.div>
          </div>

          <div className="hero-visual" aria-label="Animated scientific illustration of neural activity">
            <ThreeBrainHero />
            <div className="hero-visual-aura" />
            <div className="hero-orbit hero-orbit-a" />
            <div className="hero-orbit hero-orbit-b" />
            <div className="hero-orbit hero-orbit-c" />
            <svg className="brain-illustration" viewBox="0 0 620 540" role="img" aria-labelledby="brainTitle brainDesc">
              <title id="brainTitle">Neural signal visualization</title>
              <desc id="brainDesc">A luminous scientific brain illustration with animated signal pathways and data nodes.</desc>
              <defs>
                <linearGradient id="brainFill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#e9d4a1" stopOpacity=".22" />
                  <stop offset=".48" stopColor="#4dc8d4" stopOpacity=".16" />
                  <stop offset="1" stopColor="#397e9e" stopOpacity=".08" />
                </linearGradient>
                <linearGradient id="brainStroke" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f2d99d" />
                  <stop offset=".5" stopColor="#75dce3" />
                  <stop offset="1" stopColor="#4e9db9" />
                </linearGradient>
                <radialGradient id="brainLight">
                  <stop offset="0" stopColor="#5ed9e4" stopOpacity=".36" />
                  <stop offset="1" stopColor="#5ed9e4" stopOpacity="0" />
                </radialGradient>
                <filter id="brainGlow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="5" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
                <clipPath id="brainClip">
                  <path d="M309 91 C282 61 240 55 208 75 C174 67 139 89 130 123 C92 133 76 170 91 204 C65 229 76 270 101 290 C85 322 101 360 134 372 C134 408 169 431 201 416 C218 448 258 456 287 433 C297 427 304 416 309 402 C314 416 321 427 331 433 C360 456 400 448 417 416 C449 431 484 408 484 372 C517 360 533 322 507 290 C532 270 543 229 517 204 C532 170 516 133 478 123 C469 89 434 67 400 75 C368 55 326 61 309 91 Z" />
                </clipPath>
              </defs>
              <ellipse cx="310" cy="270" rx="220" ry="200" fill="url(#brainLight)" />
              <path className="brain-silhouette" d="M309 91 C282 61 240 55 208 75 C174 67 139 89 130 123 C92 133 76 170 91 204 C65 229 76 270 101 290 C85 322 101 360 134 372 C134 408 169 431 201 416 C218 448 258 456 287 433 C297 427 304 416 309 402 C314 416 321 427 331 433 C360 456 400 448 417 416 C449 431 484 408 484 372 C517 360 533 322 507 290 C532 270 543 229 517 204 C532 170 516 133 478 123 C469 89 434 67 400 75 C368 55 326 61 309 91 Z" />
              <g clipPath="url(#brainClip)" className="brain-folds">
                <path d="M309 92 C276 121 276 153 296 174 C317 195 316 220 292 243 C267 266 274 296 301 317 C326 337 321 373 309 402" />
                <path d="M170 111 C204 111 225 129 219 154 C213 179 181 183 163 204 C142 229 156 252 184 263 C214 274 220 299 199 321 C181 341 181 370 205 400" />
                <path d="M128 164 C151 151 171 160 174 179 C178 198 157 208 136 215" />
                <path d="M111 246 C139 225 166 229 175 247 C185 268 164 287 139 290" />
                <path d="M146 332 C174 311 204 316 211 340 C218 363 198 380 176 383" />
                <path d="M205 83 C235 99 250 121 239 145 C229 165 201 168 193 191" />
                <path d="M449 111 C415 111 394 129 400 154 C406 179 438 183 456 204 C477 229 463 252 435 263 C405 274 399 299 420 321 C438 341 438 370 414 400" />
                <path d="M491 164 C468 151 448 160 445 179 C441 198 462 208 483 215" />
                <path d="M508 246 C480 225 453 229 444 247 C434 268 455 287 480 290" />
                <path d="M473 332 C445 311 415 316 408 340 C401 363 421 380 443 383" />
                <path d="M414 83 C384 99 369 121 380 145 C390 165 418 168 426 191" />
                <path d="M244 202 C261 183 283 187 291 205 C300 224 281 237 265 247" />
                <path d="M377 202 C360 183 338 187 330 205 C321 224 340 237 356 247" />
                <path d="M232 300 C258 281 282 287 289 309 C295 330 278 345 259 354" />
                <path d="M386 300 C360 281 336 287 329 309 C323 330 340 345 359 354" />
                <path d="M248 388 C268 369 289 373 301 392" />
                <path d="M370 388 C350 369 329 373 317 392" />
              </g>
              <path className="brain-midline" d="M309 93 C303 160 316 198 309 253 C302 306 316 359 309 412" />
              <g className="brain-signals" filter="url(#brainGlow)">
                <path d="M118 230 C166 206 196 221 228 249 S283 278 307 262 S361 226 391 245 S449 272 501 235" />
                <path d="M151 344 C194 320 220 334 249 352 S294 372 310 355 S358 320 391 338 S440 363 473 344" />
                <path d="M190 151 C224 171 243 187 263 182 S292 155 314 171 S355 208 383 183 S419 154 442 164" />
              </g>
              <g className="brain-nodes">
                <circle cx="118" cy="230" r="4" /><circle cx="228" cy="249" r="3" /><circle cx="307" cy="262" r="5" />
                <circle cx="391" cy="245" r="3" /><circle cx="501" cy="235" r="4" /><circle cx="151" cy="344" r="3" />
                <circle cx="249" cy="352" r="4" /><circle cx="391" cy="338" r="4" /><circle cx="473" cy="344" r="3" />
              </g>
              <circle className="brain-scan" cx="310" cy="270" r="194" />
            </svg>
            <div className="hero-data-chip chip-top"><span className="chip-pulse" /> EEG / LIVE SIGNAL</div>
            <div className="hero-data-chip chip-side"><span className="chip-value">23</span><span>EXTRACTED FEATURES</span></div>
            <div className="hero-data-chip chip-bottom"><span className="chip-wave">∿∿∿</span><span>NEURAL ACTIVITY</span></div>
            <div className="hero-visual-caption"><span>FIG. 01</span> NEURAL SIGNAL MAPPING <i /></div>
          </div>

          <div className="hero-bottom">
            <span>01 — NEUROSENSE</span>
            <span>SCROLL TO EXPLORE ↓</span>
          </div>
        </section>
                {/* SCIENTIFIC EEG BANNER */}

        <section className="eeg-banner eeg-banner--observatory" aria-labelledby="eeg-observatory-title">
          <div className="eeg-observatory-atmosphere" aria-hidden="true">
            <span className="eeg-orbit-line orbit-line-a" />
            <span className="eeg-orbit-line orbit-line-b" />
            <span className="eeg-coordinate-mark coordinate-mark-a">NEUROSENSE / CORTEX STUDY</span>
            <span className="eeg-coordinate-mark coordinate-mark-b">SIGNAL FIELD 02—04</span>
          </div>

          <motion.div
            className="eeg-banner-content eeg-observatory-copy"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: .28 }}
            transition={{ duration: .85, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="eeg-observatory-kicker">
              <i /> NEUROSCIENCE / SIGNAL INTELLIGENCE
            </div>
            <span className="eeg-observatory-index">02 — A WINDOW INTO CORTICAL ACTIVITY</span>
            <h2 id="eeg-observatory-title">
              Inside the
              <span>human brain.</span>
            </h2>
            <p className="eeg-observatory-description">
              Explore the electrical patterns behind cognition. NeuroSense brings
              EEG signal processing, spectral features and machine learning into
              one immersive research environment.
            </p>

            <div className="eeg-observatory-metrics" aria-label="Research dataset overview">
              <div><strong>40</strong><span>SUBJECTS</span></div>
              <div><strong>480</strong><span>EEG RECORDINGS</span></div>
              <div><strong>23</strong><span>FEATURES</span></div>
            </div>

            <div className="eeg-observatory-actions">
              <button className="eeg-observatory-primary" onClick={() => navigate("signals")}>
                Explore EEG signals <span>↗</span>
              </button>
              <button className="eeg-observatory-secondary" onClick={() => navigate("methodology")}>
                Research methodology <span>↓</span>
              </button>
            </div>

            <div className="eeg-observatory-process" aria-label="Research workflow">
              <div><span>01</span><strong>OBSERVE</strong><small>EEG signal</small></div>
              <i />
              <div><span>02</span><strong>TRANSFORM</strong><small>23 descriptors</small></div>
              <i />
              <div><span>03</span><strong>INTERPRET</strong><small>ML output</small></div>
            </div>
          </motion.div>

          <motion.div
            className="eeg-observatory-visual"
            initial={{ opacity: 0, y: 24, scale: .985 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: .2 }}
            transition={{ duration: 1, delay: .12, ease: [0.22, 1, 0.36, 1] }}
          >
            <CorticalSignalExperience />
            <div className="eeg-visual-note"><span>FIG. 02</span> CONCEPTUAL CORTICAL FIELD <i /></div>
          </motion.div>

          <div className="eeg-observatory-bottomline">
            <span>NEUROSENSE / RESEARCH INTERFACE</span>
            <span>SCALP EEG <b>→</b> SIGNAL FEATURES <b>→</b> MODEL EXPLORATION</span>
            <span>ILLUSTRATIVE VISUALIZATION</span>
          </div>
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
        <AnimatedNumber value={32} /><span>CH</span>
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
        <AnimatedNumber value={128} /><span>HZ</span>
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
        <AnimatedNumber value={23} /><span>FEATURES</span>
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

        <section id="about" className="content-section about-section">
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
              <motion.div
                className="about-symbol about-symbol-animated"
                animate={{ rotate: 360, scale: [1, 1.08, 1] }}
                transition={{ rotate: { duration: 26, repeat: Infinity, ease: "linear" }, scale: { duration: 3.8, repeat: Infinity, ease: "easeInOut" } }}
              >✦<i /><b /></motion.div>
              <span className="eyebrow">OUR OBJECTIVE</span>
              <h3>Making neural data easier to explore.</h3>
              <p>
                Bringing EEG visualization and machine learning research
                together in one interactive environment.
              </p>
              <div className="about-objective-rail" aria-hidden="true">
                <span><i /> SIGNAL</span><b /><span><i /> FEATURES</span><b /><span><i /> INSIGHT</span>
              </div>
            </Reveal>
          </div>

          <AboutAtlas />

          <div className="institution-strip">
            <span>ACADEMIC RESEARCH PROJECT</span>
            <span>EEG SIGNAL PROCESSING</span>
            <span>MACHINE LEARNING</span>
            <span>COGNITIVE SCIENCE</span>
          </div>
        </section>

        {/* METHODOLOGY */}

        <section id="methodology" className="content-section dark-section methodology-section">
          <SectionHeading
            eyebrow="02 / RESEARCH & METHODOLOGY"
            title="Decoding the signals behind the mind."
            description="The human brain communicates through electrical activity. EEG allows us to study these signals and explore patterns associated with cognitive workload."
          />

          <div className="science-grid">
            <Reveal className="science-main-card">
              <div className="card-topline">
                <span><i className="signal-status-dot" /> NEURAL SIGNAL VISUALIZATION</span>
                <span className="card-index">FIG. 01 / EEG TRACE</span>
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

          <MethodologyFlow />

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
                  <strong><AnimatedNumber value={Number(value)} /></strong>
                  <span>{label}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        {/* SIGNAL EXPLORER */}

        <section id="signals" className="content-section signals-section">
          <SectionHeading
            eyebrow="03 / SIGNAL EXPLORER"
            title="Every signal tells a story."
            description="Upload a supported 32-channel EEG recording to inspect actual recorded signals. MAT, EDF, BDF, FIF, SET, CSV and TSV formats are supported by the backend."
          />

          <SignalStory />

          <Reveal className="explorer-panel">
            <div className="explorer-toolbar">
              <div>
                <span className="eyebrow">SIGNAL VIEWER</span>
                <h3>EEG waveform explorer</h3>
                <label className="signal-upload-control" style={{ display: "inline-flex", marginTop: "12px", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <span className="secondary-button" style={{ cursor: "pointer", padding: "10px 14px", fontSize: "12px" }}>
                    {signalFile ? "Change EEG recording" : "Upload EEG recording"}
                  </span>
                  <input type="file" accept=".mat,.edf,.bdf,.fif,.set,.csv,.tsv" onChange={handleSignalFile} hidden />
                  <span style={{ fontSize: "11px", opacity: .65 }}>
                    {signalFile ? signalFile.name : "MAT, EDF, BDF, FIF, SET, CSV or TSV"}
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
                    <option value={32}>32 channels</option>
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
                  <span>{realChannelData ? "RECORDED EEG SIGNAL" : signalFile ? "FILE SELECTED · RUN ANALYSIS TO VIEW RECORDED DATA" : "ILLUSTRATIVE SIGNAL — UPLOAD TO VIEW REAL DATA"}</span>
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
                    Upload a supported EEG recording, then click Analyze EEG to load the 32 channel traces.
                  </div>
                )}

                {isLoadingMulti && (
                  <p className="upload-message" role="status">
                    Processing the recording once and preparing all 32 EEG channels...
                  </p>
                )}

                {signalFile && !recordingBundle && !isLoadingMulti && (
                  <div className="upload-message" role="status">
                    File selected. Run Analyze EEG in the AI Analysis section to load measured waveforms.
                  </div>
                )}
                {multiChannelError && (
                  <p className="upload-message" role="alert">{multiChannelError}</p>
                )}

                {signalFile && recordingBundle && !isLoadingMulti && !multiChannelError && (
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

        <section id="brain" className="content-section dark-section brain-section">
          <SectionHeading
            eyebrow="04 / BRAIN ACTIVITY"
            title="Five rhythms. One complex mind."
            description="Explore measured EEG frequency-band power from the recording loaded in the EEG Explorer or AI Analysis section."
          />

          <SpectralStory />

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

              {signalFile && !frequencyAnalysis && !isLoadingFrequency && !frequencyError && (
                <p className="small-note" role="status">
                  File selected. Run Analyze EEG in the AI Analysis section to calculate measured frequency-band power.
                </p>
              )}

              {!signalFile && !isLoadingFrequency && (
                <>
                  <FrequencyPreview />
                  <p className="small-note frequency-empty-note">
                    Preview only. Upload a supported EEG recording in the EEG Explorer or AI Analysis section
                    to replace this motion study with measured frequency-band power.
                  </p>
                </>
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
                ✦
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
                        {!reduceMotion && <motion.line
                          x1={left} x2={left} y1={top} y2={top + plotHeight}
                          className="spectrum-scanline"
                          animate={{ x1: [left, left + plotWidth], x2: [left, left + plotWidth] }}
                          transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                        />}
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

        <section id="analysis" className="content-section analysis-section ai-analysis-section">
          <SectionHeading
            eyebrow="05 / INTELLIGENT ANALYSIS"
            title="Let the signals speak."
            description="Upload a supported 32-channel EEG recording for signal processing, frequency analysis and Random Forest research classification."
          />

          <div className="analysis-panel">
            <div className="analysis-intro analysis-intro-v5">
              <CorticalBrainScene analysisResult={analysisResult} />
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
              <ModelArchitecture />
            </div>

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
              <p>MAT · EDF · BDF · FIF · SET · CSV · TSV</p>

              <label className="upload-button">
                Select EEG file

                <input
                  type="file"
                  accept=".mat,.edf,.bdf,.fif,.set,.csv,.tsv"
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

              {(getEEGFileExtension(selectedFile?.name) === ".csv" || getEEGFileExtension(selectedFile?.name) === ".tsv") && (
                <label style={{ display: "grid", gap: "7px", maxWidth: "280px", margin: "16px auto 4px", textAlign: "left" }}>
                  <span className="eyebrow" style={{ marginBottom: 0 }}>SAMPLING RATE OVERRIDE (OPTIONAL)</span>
                  <input
                    type="number"
                    min="90.001"
                    step="any"
                    value={samplingRateOverride}
                    onChange={(event) => setSamplingRateOverride(event.target.value)}
                    placeholder="Auto-detect from time column / default 128 Hz"
                    aria-label="Optional CSV or TSV sampling-rate override in hertz"
                    style={{ width: "100%", minHeight: "42px", padding: "10px 12px", border: "1px solid rgba(215,183,122,.35)", borderRadius: "7px", background: "rgba(4,12,19,.7)", color: "#edf3f4" }}
                  />
                  <small style={{ color: "#9eacb6", lineHeight: 1.5 }}>Leave blank to detect a time column automatically; otherwise the backend assumes 128 Hz.</small>
                </label>
              )}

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

          <NeuralConnectomeExperience />
        </section>

        {/* RESEARCH */}

        <section id="research" className="content-section dark-section research-section">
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
                whileHover={reduceMotion ? undefined : {
                  y: -11, rotateX: 2.5, rotateY: -2.5, scale: 1.012,
                  boxShadow: "0 28px 60px rgba(0,0,0,.28)",
                  transition: { duration: 0.32, ease: [0.22, 1, .36, 1] },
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

          <ResearchRoadmap />

          <Reveal className="research-next-step">
            <div className="research-next-mark"><span>↗</span></div>
            <div className="research-next-copy">
              <span className="eyebrow">WHAT WE'RE BUILDING NEXT</span>
              <h3>NeuroSense is still evolving.</h3>
              <p>
                We're actively exploring a stronger, better-generalising model and a complementary
                image-supported research pathway. These upgrades are in development and are not
                available in the current release; they will be introduced only after further testing
                and validation.
              </p>
              <div className="research-next-tags">
                <span>MODEL REFINEMENT</span><span>IMAGE SUPPORT</span><span>VALIDATION FIRST</span>
              </div>
            </div>
          </Reveal>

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
            Exploring cognitive stress through EEG and machine learning. For research collaboration or project enquiries, connect by email or LinkedIn.
          </p>

          <div className="footer-developer">
            <span className="footer-developer-label">DESIGNED &amp; DEVELOPED BY</span>

            <div className="developer-signature-row developer-signature-row--fixed">
              <div className="developer-signature-copy">
                <a
                  className="developer-signature"
                  href="https://www.linkedin.com/in/snehashis-mukhopadhyay/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Snehashis Mukhopadhyay on LinkedIn"
                >
                  <span className="developer-name">Snehashis Mukhopadhyay</span>
                  <span className="developer-link-cue">
                    <span className="linkedin-mark">in</span>
                    CONNECT ON LINKEDIN
                    <span className="developer-external-arrow" aria-hidden="true">↗</span>
                  </span>
                </a>

                <a
                  className="footer-email-link footer-email-link--inline"
                  href="https://mail.google.com/mail/?view=cm&fs=1&to=mukhopadhyaysnehashis@gmail.com"
            target="_blank"
            rel="noopener noreferrer"
                  aria-label="Send an email to mukhopadhyaysnehashis@gmail.com"
                  title="Email Snehashis Mukhopadhyay"
                >
                  <GmailMark className="gmail-mark" />
                  <span>mukhopadhyaysnehashis@gmail.com</span>
                </a>
              </div>

              <div className="developer-emblem-stage developer-emblem-stage--fixed" role="img" aria-label="A continuously rotating three-dimensional Balidaan emblem">
                <div className="developer-emblem-rotor developer-emblem-rotor--fixed" aria-hidden="true">
                  <img
                    className="developer-emblem-face developer-emblem-face-front"
                    src="/balidaan-emblem.png"
                    alt=""
                    draggable="false"
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "block",
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "translateZ(5px)",
                    }}
                  />
                  <img
                    className="developer-emblem-face developer-emblem-face-back"
                    src="/balidaan-emblem.png"
                    alt=""
                    draggable="false"
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "block",
                      width: "100%",
                      height: "100%",
                      objectFit: "contain",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(180deg) translateZ(5px)",
                    }}
                  />
                </div>
                <span className="developer-emblem-orbit" aria-hidden="true" />
              </div>
            </div>

          </div>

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
