import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import "./NeuralObservatory.css";

const regions = [
  { id: "frontal", label: "FRONTAL", title: "Executive processing", desc: "A conceptual view of frontal networks involved in attention, planning and cognitive control.", metric: "COGNITIVE CONTROL", x: -0.58, y: 0.28, color: 0x70e5ee },
  { id: "parietal", label: "PARIETAL", title: "Sensory integration", desc: "A conceptual view of parietal networks associated with integrating sensory information and spatial attention.", metric: "INTEGRATION", x: 0.52, y: 0.25, color: 0x80baff },
  { id: "temporal", label: "TEMPORAL", title: "Memory networks", desc: "A conceptual view of temporal networks associated with auditory processing, memory and language.", metric: "MEMORY SYSTEMS", x: -0.48, y: -0.34, color: 0xc49aff },
  { id: "occipital", label: "OCCIPITAL", title: "Visual processing", desc: "A conceptual view of posterior networks involved in processing visual information.", metric: "VISUAL PROCESSING", x: 0.52, y: -0.34, color: 0xe3c47e },
];


const connectivityLayouts = {
  frontal: {
    nodes: [[12,12],[58,12],[104,12],[150,12],[196,12],[242,12],[12,38],[58,38],[104,38],[150,38],[196,38],[242,38],[12,64],[58,64],[104,64],[150,64],[196,64],[242,64]],
    edges: [[0,7],[0,8],[1,6],[1,8],[1,9],[2,7],[2,9],[2,10],[3,8],[3,10],[3,11],[4,9],[4,11],[5,10],[6,13],[7,12],[7,14],[8,13],[8,15],[9,14],[9,16],[10,15],[10,17],[11,16],[12,15],[13,16],[14,17]]
  },
  parietal: {
    nodes: [[12,8],[58,8],[104,8],[150,8],[196,8],[242,8],[12,38],[58,38],[104,38],[150,38],[196,38],[242,38],[12,68],[58,68],[104,68],[150,68],[196,68],[242,68]],
    edges: [[0,6],[0,7],[1,6],[1,8],[1,9],[2,7],[2,9],[2,10],[3,8],[3,10],[3,11],[4,9],[4,11],[5,10],[6,13],[6,14],[7,12],[7,14],[7,15],[8,13],[8,15],[8,16],[9,14],[9,16],[10,15],[10,17],[11,16],[12,15],[13,16],[14,17]]
  },
  temporal: {
    nodes: [[12,12],[58,12],[104,12],[150,12],[196,12],[242,12],[12,38],[58,38],[104,38],[150,38],[196,38],[242,38],[12,64],[58,64],[104,64],[150,64],[196,64],[242,64]],
    edges: [[0,6],[0,7],[1,7],[1,8],[2,8],[2,9],[3,9],[3,10],[4,10],[4,11],[5,11],[6,12],[6,13],[7,13],[7,14],[8,14],[8,15],[9,15],[9,16],[10,16],[10,17],[11,17],[12,13],[13,14],[14,15],[15,16],[16,17]]
  },
  occipital: {
    nodes: [[12,8],[58,8],[104,8],[150,8],[196,8],[242,8],[12,38],[58,38],[104,38],[150,38],[196,38],[242,38],[12,68],[58,68],[104,68],[150,68],[196,68],[242,68]],
    edges: [[0,6],[0,7],[1,6],[1,7],[1,8],[2,7],[2,8],[2,9],[3,8],[3,9],[3,10],[4,9],[4,10],[4,11],[5,10],[5,11],[6,12],[6,13],[7,12],[7,13],[7,14],[8,13],[8,14],[8,15],[9,14],[9,15],[9,16],[10,15],[10,16],[10,17],[11,16],[11,17],[12,13],[13,14],[14,15],[15,16],[16,17]]
  }
};

function brainPoint(u, v, side = 1) {
  const x = Math.cos(u) * Math.cos(v) * 1.65;
  const y = Math.sin(v) * 1.12;
  const z = Math.sin(u) * Math.cos(v) * 1.05;
  const fold = 0.045 * Math.sin(u * 13 + v * 7) + 0.025 * Math.sin(u * 21 - v * 11);
  const mid = Math.abs(x) < 0.13 ? 0.72 : 1;
  return new THREE.Vector3(x * (1 + fold) * mid, y * (1 + fold), z * (1 + fold));
}

export default function NeuralObservatory() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const [active, setActive] = useState("frontal");
  const [playing, setPlaying] = useState(true);
  const [links, setLinks] = useState(true);
  const [dragging, setDragging] = useState(false);
  const selected = regions.find(r => r.id === active) || regions[0];

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { host.classList.add("no-webgl"); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, host.clientWidth / host.clientHeight, 0.1, 100);
    camera.position.set(0, 0.15, 7.8);
    const root = new THREE.Group(); scene.add(root);
    const brain = new THREE.Group(); root.add(brain);

    const positions = [], colors = [], sizes = [];
    const pointColors = [new THREE.Color(0x4bd8e8), new THREE.Color(0x5c9fff), new THREE.Color(0xd7bd82), new THREE.Color(0xa58bff)];
    const rows = 31, cols = 62;
    for (let i = 0; i <= rows; i++) {
      const v = -Math.PI / 2 + (i / rows) * Math.PI;
      for (let j = 0; j < cols; j++) {
        const u = (j / cols) * Math.PI * 2;
        const p = brainPoint(u, v);
        positions.push(p.x, p.y, p.z);
        const c = pointColors[(j + i * 2) % pointColors.length].clone().lerp(new THREE.Color(0xe2d4ad), (Math.sin(j * .7 + i * .4) + 1) * .12);
        colors.push(c.r, c.g, c.b); sizes.push(1.2 + (Math.sin(i * 3 + j) + 1) * .9);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: .035, vertexColors: true, transparent: true, opacity: .95, sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    brain.add(points);

    const linePositions = [];
    for (let i = 0; i < positions.length / 3; i++) {
      const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
      for (let k = 1; k <= 3; k++) {
        const n = i + k * 2 + (i % cols === cols - 1 ? 1 : 0);
        if (n >= positions.length / 3 || Math.random() > .33) continue;
        const dx = positions[n * 3] - x, dy = positions[n * 3 + 1] - y, dz = positions[n * 3 + 2] - z;
        if (dx * dx + dy * dy + dz * dz < .12) linePositions.push(x, y, z, positions[n * 3], positions[n * 3 + 1], positions[n * 3 + 2]);
      }
    }
    const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x58cbdc, transparent: true, opacity: .16, blending: THREE.AdditiveBlending });
    const network = new THREE.LineSegments(lineGeo, lineMat); brain.add(network);

    const hemisphere = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ color: 0x50d6e8, wireframe: true, transparent: true, opacity: .045 }));
    hemisphere.scale.set(1.58, 1.05, 1); brain.add(hemisphere);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.05, .006, 4, 180), new THREE.MeshBasicMaterial({ color: 0x4bbdce, transparent: true, opacity: .32 }));
    halo.rotation.x = Math.PI / 2.2; root.add(halo);
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(2.3, .004, 4, 180), new THREE.MeshBasicMaterial({ color: 0xd4b779, transparent: true, opacity: .22 }));
    halo2.rotation.y = Math.PI / 2.7; root.add(halo2);

    const pulseCount = 85, pulsePos = new Float32Array(pulseCount * 3);
    for (let i = 0; i < pulseCount; i++) { const p = brainPoint(Math.random() * Math.PI * 2, (Math.random() - .5) * Math.PI); pulsePos.set([p.x, p.y, p.z], i * 3); }
    const pulseGeo = new THREE.BufferGeometry(); pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    const pulseMat = new THREE.PointsMaterial({ color: 0xe6c77f, size: .052, transparent: true, opacity: .9, blending: THREE.AdditiveBlending });
    const pulses = new THREE.Points(pulseGeo, pulseMat); brain.add(pulses);

    const starsGeo = new THREE.BufferGeometry(); const starPos = [];
    for (let i = 0; i < 260; i++) starPos.push((Math.random() - .5) * 9, (Math.random() - .5) * 5.5, (Math.random() - .5) * 3 - 1.5);
    starsGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0x72b9ce, size: .012, transparent: true, opacity: .45 })));

    const state = { down: false, x: 0, y: 0, rotY: -.28, rotX: .08, zoom: 7.8, playing: true, links: true };
    sceneRef.current = state;
    const onDown = e => { state.down = true; state.x = e.clientX; state.y = e.clientY; setDragging(true); renderer.domElement.setPointerCapture?.(e.pointerId); };
    const onMove = e => { if (!state.down) return; state.rotY += (e.clientX - state.x) * .006; state.rotX = THREE.MathUtils.clamp(state.rotX + (e.clientY - state.y) * .005, -.75, .75); state.x = e.clientX; state.y = e.clientY; };
    const onUp = () => { state.down = false; setDragging(false); };
    const onWheel = e => { e.preventDefault(); state.zoom = THREE.MathUtils.clamp(state.zoom + e.deltaY * .004, 5.2, 11); camera.position.z = state.zoom; };
    renderer.domElement.addEventListener("pointerdown", onDown); renderer.domElement.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    const resize = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(host);
    let frame = 0;
    const animate = () => { frame = requestAnimationFrame(animate); if (state.playing && !state.down) state.rotY += .0016; brain.rotation.y = state.rotY; brain.rotation.x = state.rotX; network.visible = state.links; pulses.rotation.y = -state.rotY * .55; points.material.opacity = .78 + Math.sin(Date.now() * .0014) * .13; renderer.render(scene, camera); };
    animate();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); renderer.domElement.removeEventListener("pointerdown", onDown); renderer.domElement.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); renderer.domElement.removeEventListener("wheel", onWheel); geo.dispose(); lineGeo.dispose(); starsGeo.dispose(); pulseGeo.dispose(); renderer.dispose(); host.removeChild(renderer.domElement); };
  }, []);

  useEffect(() => { if (sceneRef.current) { sceneRef.current.playing = playing; sceneRef.current.links = links; } }, [playing, links]);
  const reset = () => { if (sceneRef.current) { sceneRef.current.rotX = .08; sceneRef.current.rotY = -.28; sceneRef.current.zoom = 7.8; } };

  return <section className="neural-observatory" aria-label="Interactive neural observatory">
    <div className="no-heading"><div><span className="no-kicker"><i /> NEUROSENSE / NEURAL OBSERVATORY</span><h3>Explore the <em>living network.</em></h3><p>A spatial view of connected neural architecture. Drag to rotate, scroll to explore, and select a region to learn more.</p></div><div className="no-index">FIG. 01 <b>·</b> INTERACTIVE MODEL</div></div>
    <div className="no-workspace">
      <div className="no-stage-wrap">
        <div className="no-stage-top"><span>3D CORTICAL NETWORK</span><span className="no-live"><i /> PROCEDURAL VISUALIZATION</span></div>
        <div className="no-stage" ref={mountRef}>
          <div className="no-stage-vignette" />
          <div className="no-axis-label no-axis-left">LATERAL VIEW <b>↔</b></div>
          <div className="no-drag-hint">{dragging ? "ROTATING MODEL" : "DRAG TO ROTATE · SCROLL TO ZOOM"}</div>
          <div className="no-region-pin pin-frontal">01</div><div className="no-region-pin pin-parietal">02</div><div className="no-region-pin pin-temporal">03</div><div className="no-region-pin pin-occipital">04</div>
        </div>
        <div className="no-controls"><button type="button" onClick={reset}>↺ <span>RESET VIEW</span></button><button type="button" onClick={() => setPlaying(v => !v)}>{playing ? "Ⅱ" : "▶"} <span>{playing ? "PAUSE MOTION" : "RESUME MOTION"}</span></button><button type="button" className={links ? "is-on" : ""} onClick={() => setLinks(v => !v)}>⌘ <span>CONNECTIONS</span></button><span className="no-control-spacer"/><span className="no-zoom-note">SCROLL / ZOOM</span></div>
      </div>
      <aside className="no-inspector">
        <div className="no-inspector-head"><span>REGION INSPECTOR</span><span>04 ZONES</span></div>
        <div className="no-region-list">{regions.map((r, i) => <button key={r.id} type="button" className={active === r.id ? "no-region active" : "no-region"} onClick={() => setActive(r.id)}><span className="no-region-num">0{i + 1}</span><span className="no-region-label">{r.label}</span><i className="no-region-dot" /></button>)}</div>
        <div className="no-detail" key={selected.id}><span className="no-detail-kicker">SELECTED NETWORK / {selected.label}</span><h4>{selected.title}</h4><p>{selected.desc}</p><div className="no-metric"><span>FUNCTIONAL DOMAIN</span><strong>{selected.metric}</strong></div><div className="no-mini-network" key={`network-${selected.id}`}><svg className={`no-network-svg network-${selected.id}`} viewBox="0 0 260 76" role="img" aria-label={`${selected.label.toLowerCase()} conceptual connectivity pattern`}><g className="no-network-edges">{connectivityLayouts[selected.id].edges.map(([a,b],i)=>{const p=connectivityLayouts[selected.id].nodes[a],q=connectivityLayouts[selected.id].nodes[b];return <line key={`${a}-${b}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} style={{animationDelay:`${i*24}ms`}}/>})}</g><g className="no-network-nodes">{connectivityLayouts[selected.id].nodes.map(([x,y],i)=><circle key={`${x}-${y}`} cx={x} cy={y} r={i%5===0?2.8:1.9} style={{animationDelay:`${i*45}ms`}}/>)}</g></svg><span>CONCEPTUAL CONNECTIVITY MAP / {selected.label}</span></div></div>
        <div className="no-disclaimer">ILLUSTRATIVE MODEL · NOT A LIVE EEG MEASUREMENT</div>
      </aside>
    </div>
  </section>;
}
