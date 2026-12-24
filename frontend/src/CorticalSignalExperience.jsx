import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useReducedMotion } from "framer-motion";
import "./CorticalSignalExperience.css";

const MODES = [
  { id: "network", label: "CONNECTOME", index: "01" },
  { id: "signal", label: "EEG TRACE", index: "02" },
  { id: "spectrum", label: "SPECTRUM", index: "03" },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function buildCorticalSurface(side, tint) {
  const geometry = new THREE.SphereGeometry(1, 54, 38);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const ox = position.getX(i);
    const oy = position.getY(i);
    const oz = position.getZ(i);
    const fold = 1
      + 0.035 * Math.sin(oy * 17 + oz * 12 + side * 0.5)
      + 0.022 * Math.sin(ox * 21 - oy * 13)
      + 0.012 * Math.cos(oz * 29 + oy * 9);
    position.setXYZ(
      i,
      side * (0.13 + Math.abs(ox) * 0.79 * fold),
      oy * 0.91 * fold,
      oz * 0.66 * fold,
    );
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0.34,
    roughness: 0.43,
    transparent: true,
    opacity: 0.105,
    side: THREE.DoubleSide,
    clearcoat: 0.8,
    clearcoatRoughness: 0.3,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  return mesh;
}

function makeCorticalNodes() {
  const nodes = [];
  const countPerHemisphere = 270;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  [-1, 1].forEach((side) => {
    for (let i = 0; i < countPerHemisphere; i += 1) {
      const y = 1 - 2 * ((i + 0.5) / countPerHemisphere);
      const radius = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = i * goldenAngle + (side < 0 ? 0.12 : 0);
      const u = Math.cos(angle) * radius;
      const v = Math.sin(angle) * radius;
      const fold = 1
        + 0.045 * Math.sin(angle * 5.4 + y * 11)
        + 0.022 * Math.cos(angle * 9.1 - y * 15);
      const x = side * (0.14 + Math.abs(u) * 0.78 * fold);
      const py = y * 0.9 * fold;
      const z = v * 0.65 * fold;
      const accent = (i % 17 === 0) || (i % 31 === 0);
      nodes.push({
        x,
        y: py,
        z,
        side,
        accent,
        phase: (i * 0.61803398875) % 1,
        size: 0.65 + ((i * 37) % 100) / 100 * 0.75,
      });
    }
  });
  return nodes;
}

function buildConnections(nodes) {
  const edges = [];
  const used = new Set();
  nodes.forEach((node, index) => {
    const nearest = [];
    for (let j = 0; j < nodes.length; j += 1) {
      if (index === j) continue;
      const other = nodes[j];
      const dx = node.x - other.x;
      const dy = node.y - other.y;
      const dz = (node.z - other.z) * 1.18;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (distance < 0.31) nearest.push({ j, distance });
    }
    nearest.sort((a, b) => a.distance - b.distance).slice(0, 3).forEach(({ j, distance }) => {
      const a = Math.min(index, j);
      const b = Math.max(index, j);
      const key = `${a}:${b}`;
      if (!used.has(key)) {
        used.add(key);
        edges.push({ a, b, distance, phase: (a * 0.17 + b * 0.071) % 1 });
      }
    });
  });
  return edges;
}

function makeRidgeLines(group) {
  const materialA = new THREE.LineBasicMaterial({ color: 0x64cbd4, transparent: true, opacity: 0.22 });
  const materialB = new THREE.LineBasicMaterial({ color: 0xd9bd82, transparent: true, opacity: 0.19 });
  [-1, 1].forEach((side) => {
    for (let band = 0; band < 9; band += 1) {
      const zBase = -0.48 + band * 0.12;
      const points = [];
      for (let step = 0; step <= 84; step += 1) {
        const t = step / 84;
        const y = -0.76 + t * 1.52;
        const width = Math.sqrt(Math.max(0.05, 1 - Math.pow(y / 0.94, 2) - Math.pow(zBase / 0.73, 2)));
        const wave = Math.sin(t * Math.PI * 3.1 + band * 0.83) * 0.055;
        const x = side * (0.17 + width * (0.60 + wave));
        const z = zBase + Math.sin(t * Math.PI * 4.2 + band * 0.7) * 0.035;
        points.push(new THREE.Vector3(x, y, z));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const lineGeometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(100));
      const line = new THREE.Line(lineGeometry, band % 4 === 0 ? materialB : materialA);
      line.renderOrder = 3;
      group.add(line);
    }
  });
}

function SignalReadout({ mode }) {
  if (mode === "spectrum") {
    const bands = [
      { label: "DELTA", height: 31 },
      { label: "THETA", height: 48 },
      { label: "ALPHA", height: 73 },
      { label: "BETA", height: 56 },
      { label: "GAMMA", height: 39 },
    ];
    return (
      <div className="cortical-spectrum" aria-label="Illustrative EEG frequency band visualization">
        {bands.map((band, index) => (
          <div className="cortical-spectrum__band" key={band.label}>
            <div className="cortical-spectrum__track"><i style={{ height: `${band.height}%`, animationDelay: `${index * -0.35}s` }} /></div>
            <span>{band.label}</span>
          </div>
        ))}
      </div>
    );
  }

  if (mode === "signal") {
    const points = Array.from({ length: 180 }, (_, index) => {
      const x = (index / 179) * 920;
      const t = index * 0.12;
      const y = 48
        + Math.sin(t * 1.32) * 11
        + Math.sin(t * 3.1 + 0.8) * 5
        + Math.sin(t * 6.8 + 1.2) * 2.2
        + Math.exp(-Math.pow((index - 53) / 5.5, 2)) * 14
        - Math.exp(-Math.pow((index - 132) / 8, 2)) * 10;
      return `${x},${y}`;
    }).join(" ");
    return (
      <svg className="cortical-signal" viewBox="0 0 920 96" preserveAspectRatio="none" role="img" aria-label="Illustrative EEG waveform">
        <defs>
          <linearGradient id="corticalSignalGradient" x1="0" x2="1">
            <stop offset="0" stopColor="#d9bd82" />
            <stop offset=".5" stopColor="#72dce1" />
            <stop offset="1" stopColor="#6aa3b9" />
          </linearGradient>
        </defs>
        <path className="cortical-signal__grid" d="M0 24H920 M0 48H920 M0 72H920 M115 0V96 M230 0V96 M345 0V96 M460 0V96 M575 0V96 M690 0V96 M805 0V96" />
        <polyline className="cortical-signal__line" points={points} />
        <polyline className="cortical-signal__line cortical-signal__line--glow" points={points} />
      </svg>
    );
  }

  return (
    <div className="cortical-network-legend">
      <span><i className="legend-dot legend-dot--cyan" /> CORTICAL NODES</span>
      <span><i className="legend-dot legend-dot--gold" /> SIGNAL EVENTS</span>
      <span><i className="legend-line" /> CONNECTIVE PATHWAYS</span>
    </div>
  );
}

export default function CorticalSignalExperience() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [mode, setMode] = useState("network");
  const [paused, setPaused] = useState(false);
  const [connectionsOn, setConnectionsOn] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    camera.position.set(0, 0, 5.35);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    host.appendChild(renderer.domElement);

    const ambient = new THREE.HemisphereLight(0x9cecf0, 0x08141d, 1.05);
    scene.add(ambient);
    const keyLight = new THREE.PointLight(0x66dce4, 2.3, 10);
    keyLight.position.set(-2.8, 2.2, 3.1);
    scene.add(keyLight);
    const goldLight = new THREE.PointLight(0xd9bd82, 1.55, 9);
    goldLight.position.set(2.5, -1.1, 1.8);
    scene.add(goldLight);

    const brainGroup = new THREE.Group();
    brainGroup.rotation.set(-0.08, -0.18, -0.025);
    scene.add(brainGroup);

    const shellLeft = buildCorticalSurface(-1, 0x4e9fae);
    const shellRight = buildCorticalSurface(1, 0x75c9cc);
    brainGroup.add(shellLeft, shellRight);

    const nodes = makeCorticalNodes();
    const edges = buildConnections(nodes);
    const nodePositions = new Float32Array(nodes.length * 3);
    const nodeColors = new Float32Array(nodes.length * 3);
    nodes.forEach((node, index) => {
      nodePositions[index * 3] = node.x;
      nodePositions[index * 3 + 1] = node.y;
      nodePositions[index * 3 + 2] = node.z;
      const color = new THREE.Color(node.accent ? 0xe7c98c : (node.side < 0 ? 0x65d8e1 : 0x70c6d3));
      nodeColors[index * 3] = color.r;
      nodeColors[index * 3 + 1] = color.g;
      nodeColors[index * 3 + 2] = color.b;
    });
    const nodeGeometry = new THREE.BufferGeometry();
    nodeGeometry.setAttribute("position", new THREE.BufferAttribute(nodePositions, 3));
    nodeGeometry.setAttribute("color", new THREE.BufferAttribute(nodeColors, 3));
    const nodeMaterial = new THREE.PointsMaterial({
      size: 0.025,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      sizeAttenuation: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const nodeCloud = new THREE.Points(nodeGeometry, nodeMaterial);
    nodeCloud.renderOrder = 4;
    brainGroup.add(nodeCloud);

    const edgePositions = new Float32Array(edges.length * 6);
    const edgeColors = new Float32Array(edges.length * 6);
    edges.forEach((edge, index) => {
      const a = nodes[edge.a];
      const b = nodes[edge.b];
      edgePositions.set([a.x, a.y, a.z, b.x, b.y, b.z], index * 6);
      const color = new THREE.Color(edge.a % 11 === 0 ? 0xd8bd83 : 0x63cbd6);
      edgeColors.set([color.r, color.g, color.b, color.r, color.g, color.b], index * 6);
    });
    const edgeGeometry = new THREE.BufferGeometry();
    edgeGeometry.setAttribute("position", new THREE.BufferAttribute(edgePositions, 3));
    edgeGeometry.setAttribute("color", new THREE.BufferAttribute(edgeColors, 3));
    const edgeMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.24, depthWrite: false });
    const edgeLines = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    edgeLines.renderOrder = 2;
    brainGroup.add(edgeLines);

    makeRidgeLines(brainGroup);

    // The central fissure gives the two hemispheres a readable anatomical orientation.
    const fissurePoints = [];
    for (let i = 0; i <= 45; i += 1) {
      const y = -0.8 + (i / 45) * 1.6;
      fissurePoints.push(new THREE.Vector3(0, y, 0.67 * Math.sqrt(Math.max(0.04, 1 - Math.pow(y / 0.94, 2)))));
    }
    const fissureGeometry = new THREE.BufferGeometry().setFromPoints(fissurePoints);
    const fissure = new THREE.Line(fissureGeometry, new THREE.LineDashedMaterial({ color: 0xe4c98e, dashSize: 0.035, gapSize: 0.055, transparent: true, opacity: 0.68 }));
    fissure.computeLineDistances();
    brainGroup.add(fissure);

    // Sparse particles in the surrounding chamber provide scale and depth.
    const starPositions = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i += 1) {
      starPositions[i * 3] = (Math.random() - 0.5) * 5.9;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 3.6;
      starPositions[i * 3 + 2] = -1.6 - Math.random() * 2.2;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMaterial = new THREE.PointsMaterial({ color: 0xa4d7d9, size: 0.012, transparent: true, opacity: 0.5, depthWrite: false });
    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    // Fine instrument rings sit behind the cortical form rather than competing with it.
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x5eabb5, transparent: true, opacity: 0.13, side: THREE.DoubleSide });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.002, 4, 150), ringMaterial);
    ringA.rotation.set(0.72, 0.1, -0.24);
    ringA.position.z = -0.9;
    brainGroup.add(ringA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.0015, 4, 150), new THREE.MeshBasicMaterial({ color: 0xd5b77e, transparent: true, opacity: 0.10 }));
    ringB.rotation.set(1.08, 0.35, 0.18);
    ringB.position.z = -1.12;
    brainGroup.add(ringB);

    // A small number of light impulses move along selected network edges.
    const pulseEdges = edges.filter((edge, index) => index % 19 === 0).slice(0, 38);
    const pulsePositions = new Float32Array(pulseEdges.length * 3);
    const pulseColors = new Float32Array(pulseEdges.length * 3);
    pulseEdges.forEach((edge, index) => {
      const color = new THREE.Color(index % 5 === 0 ? 0xf0d69a : 0x9af5f0);
      pulseColors.set([color.r, color.g, color.b], index * 3);
    });
    const pulseGeometry = new THREE.BufferGeometry();
    pulseGeometry.setAttribute("position", new THREE.BufferAttribute(pulsePositions, 3));
    pulseGeometry.setAttribute("color", new THREE.BufferAttribute(pulseColors, 3));
    const pulseMaterial = new THREE.PointsMaterial({ size: 0.052, vertexColors: true, transparent: true, opacity: 0.96, sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pulsePoints = new THREE.Points(pulseGeometry, pulseMaterial);
    pulsePoints.renderOrder = 5;
    brainGroup.add(pulsePoints);

    const state = {
      paused: false,
      connectionsOn: true,
      autoRotate: !reducedMotion,
      dragging: false,
      pointerX: 0,
      pointerY: 0,
      rotationX: -0.08,
      rotationY: -0.18,
      lastTime: 0,
    };
    sceneRef.current = { state, camera, brainGroup, edgeLines, pulsePoints, renderer, host };

    let frameId = 0;
    const clock = new THREE.Clock();
    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    const canvas = renderer.domElement;
    const onPointerDown = (event) => {
      if (event.button !== undefined && event.button !== 0) return;
      state.dragging = true;
      state.pointerX = event.clientX;
      state.pointerY = event.clientY;
      canvas.setPointerCapture?.(event.pointerId);
      canvas.classList.add("is-dragging");
    };
    const onPointerMove = (event) => {
      if (!state.dragging) return;
      const dx = event.clientX - state.pointerX;
      const dy = event.clientY - state.pointerY;
      state.pointerX = event.clientX;
      state.pointerY = event.clientY;
      state.rotationY += dx * 0.006;
      state.rotationX = clamp(state.rotationX + dy * 0.004, -0.78, 0.78);
      brainGroup.rotation.y = state.rotationY;
      brainGroup.rotation.x = state.rotationX;
    };
    const onPointerUp = (event) => {
      state.dragging = false;
      canvas.classList.remove("is-dragging");
      if (event?.pointerId !== undefined) canvas.releasePointerCapture?.(event.pointerId);
    };
    const onWheel = (event) => {
      event.preventDefault();
      camera.position.z = clamp(camera.position.z + event.deltaY * 0.0028, 4.0, 7.9);
      setZoom(Math.round(((7.9 - camera.position.z) / (7.9 - 4.0)) * 100));
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      if (!state.paused) {
        if (state.autoRotate && !state.dragging) {
          state.rotationY += 0.0015;
          state.rotationX += (Math.sin(elapsed * 0.17) * 0.105 - state.rotationX) * 0.0012;
          brainGroup.rotation.y = state.rotationY;
          brainGroup.rotation.x = state.rotationX;
        }
        stars.rotation.y = Math.sin(elapsed * 0.045) * 0.035;
        ringA.rotation.z += 0.00035;
        ringB.rotation.x += 0.00022;
        const positions = pulseGeometry.attributes.position.array;
        pulseEdges.forEach((edge, index) => {
          const a = nodes[edge.a];
          const b = nodes[edge.b];
          const t = (elapsed * 0.19 + edge.phase) % 1;
          const pulse = t < 0.5 ? t * 2 : (1 - t) * 2;
          positions[index * 3] = a.x + (b.x - a.x) * pulse;
          positions[index * 3 + 1] = a.y + (b.y - a.y) * pulse;
          positions[index * 3 + 2] = a.z + (b.z - a.z) * pulse;
        });
        pulseGeometry.attributes.position.needsUpdate = true;
        pulsePoints.visible = state.connectionsOn;
      }
      edgeLines.visible = state.connectionsOn;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.state.paused = paused;
    sceneRef.current.state.connectionsOn = connectionsOn;
    sceneRef.current.state.autoRotate = autoRotate;
    sceneRef.current.edgeLines.visible = connectionsOn;
    sceneRef.current.pulsePoints.visible = connectionsOn;
  }, [paused, connectionsOn, autoRotate]);

  const resetView = () => {
    const current = sceneRef.current;
    if (!current) return;
    current.state.rotationX = -0.08;
    current.state.rotationY = -0.18;
    current.brainGroup.rotation.set(-0.08, -0.18, -0.025);
    current.camera.position.set(0, 0, 5.35);
    setZoom(65);
  };

  return (
    <div className="cortical-experience" aria-label="Interactive conceptual cortical neural visualization">
      <div className="cortical-experience__topline">
        <div className="cortical-experience__identity">
          <span className="cortical-experience__figure">FIG. 02</span>
          <span className="cortical-experience__title">CORTICAL SIGNAL ENVIRONMENT</span>
        </div>
        <span className="cortical-experience__status"><i /> INTERACTIVE MODEL</span>
      </div>

      <div className="cortical-experience__toolbar">
        <div className="cortical-mode-tabs" role="tablist" aria-label="Visualization mode">
          {MODES.map((item) => (
            <button
              className={`cortical-mode-tab ${mode === item.id ? "is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              key={item.id}
              onClick={() => setMode(item.id)}
            >
              <small>{item.index}</small>{item.label}
            </button>
          ))}
        </div>
        <div className="cortical-view-tools">
          <button type="button" className={connectionsOn ? "is-active" : ""} onClick={() => setConnectionsOn((value) => !value)} aria-pressed={connectionsOn} title="Toggle neural connections">LINKS</button>
          <button type="button" className={autoRotate ? "is-active" : ""} onClick={() => setAutoRotate((value) => !value)} aria-pressed={autoRotate} title="Toggle automatic rotation">AUTO</button>
          <button type="button" onClick={() => setPaused((value) => !value)} title={paused ? "Resume animation" : "Pause animation"}>{paused ? "PLAY" : "PAUSE"}</button>
          <button type="button" onClick={resetView} title="Reset view">RESET</button>
        </div>
      </div>

      <div className="cortical-experience__viewport">
        <div ref={mountRef} className="cortical-canvas-host" aria-label="Drag to rotate the cortical model; scroll to zoom" />
        <div className="cortical-viewport-grid" aria-hidden="true" />
        <span className="cortical-coordinate cortical-coordinate--tl">X / +12.4°</span>
        <span className="cortical-coordinate cortical-coordinate--tr">CORTEX / SURFACE FIELD</span>
        <span className="cortical-coordinate cortical-coordinate--bl">DRAG TO ROTATE&nbsp;&nbsp;·&nbsp;&nbsp;SCROLL TO ZOOM</span>
        <span className="cortical-coordinate cortical-coordinate--br">ZOOM&nbsp;{zoom}%</span>
        <div className="cortical-region-pins" aria-hidden="true">
          <span className="cortical-region-pin pin-frontal">FRONTAL</span>
          <span className="cortical-region-pin pin-parietal">PARIETAL</span>
          <span className="cortical-region-pin pin-temporal">TEMPORAL</span>
          <span className="cortical-region-pin pin-occipital">OCCIPITAL</span>
        </div>
      </div>

      <div className="cortical-experience__readout">
        <div className="cortical-readout-head">
          <span>{mode === "network" ? "NETWORK TOPOLOGY" : mode === "signal" ? "TIME-DOMAIN SIGNAL" : "FREQUENCY-DOMAIN VIEW"}</span>
          <span>ILLUSTRATIVE / NOT MEASURED</span>
        </div>
        <div className="cortical-readout-chart">
          <SignalReadout mode={mode} />
        </div>
        <div className="cortical-readout-foot">
          <span>{mode === "network" ? "SYNAPTIC PATHWAYS" : mode === "signal" ? "AMPLITUDE / TIME" : "FIVE EEG RHYTHM FAMILIES"}</span>
          <span>SIMULATED VISUAL FIELD</span>
        </div>
      </div>
    </div>
  );
}
