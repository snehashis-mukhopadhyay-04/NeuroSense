import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import "./NeuralConnectomeExperience.css";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const gaussian = () => {
  const u = Math.max(Math.random(), 1e-8);
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const CLUSTERS = [
  {
    id: "ATTENTION",
    number: "01",
    title: "Attention",
    short: "FOCUS & EXECUTIVE CONTROL",
    domain: "EXECUTIVE CONTROL",
    description:
      "An illustrative field for selective attention, sustained focus and goal-directed cognitive control.",
    color: "#6FE5E8",
    colorHex: 0x6fe5e8,
    center: [-1.52, 0.78, 0.42],
    spread: [0.78, 0.56, 0.54],
  },
  {
    id: "MEMORY",
    number: "02",
    title: "Memory",
    short: "ENCODING & RECALL",
    domain: "MEMORY PROCESSING",
    description:
      "An illustrative field for memory encoding, retrieval and the coordination of stored information.",
    color: "#D9BD83",
    colorHex: 0xd9bd83,
    center: [0.78, 1.02, -0.28],
    spread: [0.82, 0.52, 0.62],
  },
  {
    id: "SENSORY",
    number: "03",
    title: "Sensory",
    short: "PERCEPTION & INTEGRATION",
    domain: "SENSORY PROCESSING",
    description:
      "An illustrative field for incoming sensory information and the organization of perceptual signals.",
    color: "#829FFF",
    colorHex: 0x829fff,
    center: [-0.94, -0.86, 0.48],
    spread: [0.88, 0.58, 0.54],
  },
  {
    id: "INTEGRATION",
    number: "04",
    title: "Integration",
    short: "DISTRIBUTED COORDINATION",
    domain: "NETWORK INTEGRATION",
    description:
      "An illustrative field for distributed neural populations coordinating information across the network.",
    color: "#AE91F2",
    colorHex: 0xae91f2,
    center: [1.36, -0.34, -0.12],
    spread: [0.72, 0.78, 0.62],
  },
];

function makeLineSegments(points, neighbours = 4, maxDistance = 1.18) {
  const pairs = [];
  points.forEach((point, index) => {
    const nearest = [];
    for (let other = 0; other < points.length; other += 1) {
      if (other === index) continue;
      const distance = point.distanceToSquared(points[other]);
      nearest.push({ other, distance });
    }
    nearest.sort((a, b) => a.distance - b.distance);
    nearest.slice(0, neighbours).forEach(({ other, distance }) => {
      if (other > index && distance < maxDistance * maxDistance) {
        pairs.push(point, points[other]);
      }
    });
  });
  return pairs;
}

function addPointCloud(parent, positions, color, size, opacity) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions.flatMap((point) => point.toArray()), 3)
  );
  const material = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  parent.add(points);
  return points;
}

function buildNeuralField(root) {
  const clusterObjects = [];
  const clusterPoints = [];
  const nodeCount = 96;

  CLUSTERS.forEach((definition, clusterIndex) => {
    const center = new THREE.Vector3(...definition.center);
    const points = [];
    for (let i = 0; i < nodeCount; i += 1) {
      const x = gaussian() * definition.spread[0];
      const y = gaussian() * definition.spread[1];
      const z = gaussian() * definition.spread[2];
      const point = new THREE.Vector3(
        center.x + x + 0.12 * Math.sin(y * 1.8 + clusterIndex),
        center.y + y + 0.10 * Math.sin(x * 1.45 - z),
        center.z + z + 0.10 * Math.cos(x * 1.6 + y)
      );
      points.push(point);
    }
    clusterPoints.push(points);

    const group = new THREE.Group();
    group.name = `${definition.title} node field`;
    root.add(group);

    const nodes = addPointCloud(group, points, definition.colorHex, 0.047, 0.92);
    const edgePoints = makeLineSegments(points, 4, 1.12);
    const edgeGeometry = new THREE.BufferGeometry().setFromPoints(edgePoints);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: definition.colorHex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    group.add(edges);

    const haloGeometry = new THREE.IcosahedronGeometry(0.42, 2);
    const haloMaterial = new THREE.MeshBasicMaterial({
      color: definition.colorHex,
      wireframe: true,
      transparent: true,
      opacity: 0.095,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeometry, haloMaterial);
    halo.position.copy(center);
    group.add(halo);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 18, 18),
      new THREE.MeshBasicMaterial({
        color: definition.colorHex,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
      })
    );
    core.position.copy(center);
    group.add(core);

    const pulsePaths = [];
    for (let i = 0; i < 12; i += 1) {
      const a = points[Math.floor(Math.random() * points.length)];
      let b = points[Math.floor(Math.random() * points.length)];
      if (a === b) b = points[(points.indexOf(a) + 7) % points.length];
      pulsePaths.push({ a, b, t: Math.random(), speed: 0.0016 + Math.random() * 0.0025 });
    }
    const pulsePoints = addPointCloud(
      group,
      pulsePaths.map((path) => path.a.clone()),
      definition.colorHex,
      0.075,
      0.95
    );

    clusterObjects.push({ definition, group, nodes, edges, halo, core, pulsePoints, pulsePaths });
  });

  // Curved inter-cluster fibres make the field read as one connected system.
  const crossPairs = [
    [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3],
  ];
  const crossConnections = crossPairs.map(([aIndex, bIndex], index) => {
    const a = new THREE.Vector3(...CLUSTERS[aIndex].center);
    const b = new THREE.Vector3(...CLUSTERS[bIndex].center);
    const mid = a.clone().lerp(b, 0.5);
    mid.z += index % 2 === 0 ? 0.68 : -0.62;
    mid.y += (index % 3 - 1) * 0.28;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(54));
    const material = new THREE.LineBasicMaterial({
      color: index % 2 === 0 ? 0x6ddbe5 : 0xd4bb84,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geometry, material);
    root.add(line);
    return { aIndex, bIndex, curve, line };
  });

  // Fine atmospheric particles add depth without competing with the node field.
  const dustPositions = [];
  for (let i = 0; i < 560; i += 1) {
    dustPositions.push(
      new THREE.Vector3(
        (Math.random() - 0.5) * 8.8,
        (Math.random() - 0.5) * 5.2,
        (Math.random() - 0.5) * 4.2
      )
    );
  }
  const dust = addPointCloud(root, dustPositions, 0x8ebfc5, 0.012, 0.24);

  return { clusters: clusterObjects, crossConnections, dust, clusterPoints, nodeCount: nodeCount * CLUSTERS.length };
}

export default function NeuralConnectomeExperience() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const [active, setActive] = useState("ALL NETWORKS");
  const [paused, setPaused] = useState(false);
  const [connections, setConnections] = useState(true);
  const [autoRotate, setAutoRotate] = useState(() =>
    typeof window !== "undefined" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return undefined;

    let renderer;
    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        39,
        Math.max(host.clientWidth, 1) / Math.max(host.clientHeight, 1),
        0.1,
        100
      );
      camera.position.set(0, 0, 9.35);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      renderer.setSize(Math.max(host.clientWidth, 1), Math.max(host.clientHeight, 1));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.domElement.setAttribute("aria-label", "Interactive three-dimensional conceptual neural network. Drag to rotate and scroll to zoom.");
      host.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0x9acbd1, 1.0));
      const cyanLight = new THREE.PointLight(0x45d7e6, 19, 18);
      cyanLight.position.set(-3.4, 2.7, 4.2);
      scene.add(cyanLight);
      const goldLight = new THREE.PointLight(0xd8bd83, 12, 16);
      goldLight.position.set(3.6, -2.3, 2.8);
      scene.add(goldLight);

      const root = new THREE.Group();
      scene.add(root);
      const field = buildNeuralField(root);

      let dragging = false;
      let previousX = 0;
      let previousY = 0;
      const onPointerDown = (event) => {
        dragging = true;
        previousX = event.clientX;
        previousY = event.clientY;
        renderer.domElement.classList.add("is-dragging");
        renderer.domElement.setPointerCapture?.(event.pointerId);
      };
      const onPointerMove = (event) => {
        if (!dragging) return;
        const dx = event.clientX - previousX;
        const dy = event.clientY - previousY;
        root.rotation.y += dx * 0.0055;
        root.rotation.x = clamp(root.rotation.x + dy * 0.0045, -0.82, 0.82);
        previousX = event.clientX;
        previousY = event.clientY;
      };
      const onPointerUp = () => {
        dragging = false;
        renderer.domElement.classList.remove("is-dragging");
      };
      const onWheel = (event) => {
        event.preventDefault();
        camera.position.z = clamp(camera.position.z + event.deltaY * 0.005, 6.5, 12.4);
        setZoom(Math.round((9.35 / camera.position.z) * 100));
      };

      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointermove", onPointerMove);
      renderer.domElement.addEventListener("pointerup", onPointerUp);
      renderer.domElement.addEventListener("pointercancel", onPointerUp);
      renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

      const resize = () => {
        const width = host.clientWidth;
        const height = host.clientHeight;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      };
      const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
      resizeObserver?.observe(host);
      if (!resizeObserver) window.addEventListener("resize", resize);

      const clock = new THREE.Clock();
      const pausedRef = { current: false };
      const autoRotateRef = { current: true };
      let animationFrame = 0;
      const animate = () => {
        animationFrame = window.requestAnimationFrame(animate);
        const elapsed = clock.getElapsedTime();
        if (!pausedRef.current) {
          if (autoRotateRef.current && !dragging) root.rotation.y += 0.00062;
          root.rotation.z = Math.sin(elapsed * 0.18) * 0.018;
          field.clusters.forEach((cluster, index) => {
            const pulse = 1 + Math.sin(elapsed * 1.55 + index * 1.3) * 0.055;
            cluster.halo.scale.setScalar(pulse);
            cluster.core.scale.setScalar(0.86 + (pulse - 1) * 1.6);
            const attribute = cluster.pulsePoints.geometry.attributes.position;
            cluster.pulsePaths.forEach((path, pointIndex) => {
              path.t += path.speed;
              if (path.t > 1) path.t = 0;
              const position = path.a.clone().lerp(path.b, path.t);
              attribute.setXYZ(pointIndex, position.x, position.y, position.z);
            });
            attribute.needsUpdate = true;
          });
          field.dust.rotation.y -= 0.00012;
        }
        renderer.render(scene, camera);
      };

      sceneRef.current = { scene, camera, root, field, renderer, pausedRef, autoRotateRef };
      animate();

      return () => {
        window.cancelAnimationFrame(animationFrame);
        resizeObserver?.disconnect();
        if (!resizeObserver) window.removeEventListener("resize", resize);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        renderer.domElement.removeEventListener("pointercancel", onPointerUp);
        renderer.domElement.removeEventListener("wheel", onWheel);
        scene.traverse((object) => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
          else object.material?.dispose?.();
        });
        renderer.dispose();
        if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
        sceneRef.current = null;
      };
    } catch (error) {
      if (renderer) renderer.dispose();
      host.classList.add("ns-webgl-unavailable");
      host.setAttribute("data-error", "WebGL unavailable in this browser");
      return () => {
        host.classList.remove("ns-webgl-unavailable");
        host.removeAttribute("data-error");
      };
    }
  }, []);

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const current = sceneRef.current;
    if (!current) return;
    current.field.clusters.forEach((cluster) => {
      const selected = active === "ALL NETWORKS" || active === cluster.definition.id;
      cluster.nodes.material.opacity = selected ? 0.94 : 0.13;
      cluster.edges.material.opacity = selected ? 0.34 : 0.035;
      cluster.halo.material.opacity = selected ? 0.105 : 0.018;
      cluster.core.material.opacity = selected ? 0.96 : 0.15;
      cluster.pulsePoints.material.opacity = selected ? 0.96 : 0.025;
    });
    current.field.crossConnections.forEach((connection) => {
      const selected =
        active === "ALL NETWORKS" ||
        connection.aIndex === CLUSTERS.findIndex((cluster) => cluster.id === active) ||
        connection.bIndex === CLUSTERS.findIndex((cluster) => cluster.id === active);
      connection.line.material.opacity = selected ? 0.2 : 0.035;
    });
  }, [active]);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.field.clusters.forEach((cluster) => {
      cluster.edges.visible = connections;
    });
    sceneRef.current.field.crossConnections.forEach((connection) => {
      connection.line.visible = connections;
    });
  }, [connections]);

  const changeZoom = (direction) => {
    const current = sceneRef.current;
    if (!current) return;
    current.camera.position.z = clamp(current.camera.position.z + direction * 0.48, 6.5, 12.4);
    setZoom(Math.round((9.35 / current.camera.position.z) * 100));
  };

  const resetView = () => {
    const current = sceneRef.current;
    if (!current) return;
    current.root.rotation.set(0, 0, 0);
    current.camera.position.set(0, 0, 9.35);
    setZoom(100);
  };

  const selectedCluster = CLUSTERS.find((cluster) => cluster.id === active);
  const selectedTitle = selectedCluster?.title ?? "Distributed connectome";
  const selectedDescription = selectedCluster?.description ??
    "Explore how conceptual neural populations form a distributed field. Choose a functional cluster to emphasize its local node population and connections.";
  const selectedDomain = selectedCluster?.domain ?? "DISTRIBUTED NETWORK";

  return (
    <section className="ns-observatory" aria-label="Interactive conceptual neural connectome">
      <div className="ns-observatory-heading">
        <div className="ns-observatory-title-block">
          <div className="ns-observatory-eyebrow">
            <span>NEUROSENSE / NEURAL SYSTEMS LAB</span>
            <span>FIG. 05 — NETWORK EXPLORER</span>
          </div>
          <h3>Explore the <em>neural field.</em></h3>
          <p>A three-dimensional study of distributed neural populations and their conceptual relationships.</p>
        </div>
        <div className="ns-observatory-status"><i /><span>SIMULATION ENGINE</span><b>RUNNING</b></div>
      </div>

      <div className="ns-observatory-grid">
        <div className="ns-field-card">
          <div className="ns-field-card-top">
            <div><span className="ns-mini-index">01</span><span>3D NEURAL FIELD</span></div>
            <div className="ns-field-axis">X <b>+12.4°</b><span>Y <b>−03.8°</b></span></div>
          </div>
          <div className="ns-field-viewport">
            <div className="ns-field-canvas" ref={mountRef} />
            <div className="ns-field-grid-overlay" />
            <div className="ns-field-reticle ns-field-reticle-a" />
            <div className="ns-field-reticle ns-field-reticle-b" />
            <div className="ns-field-coordinate ns-coordinate-top">NEURAL SPACE / XYZ</div>
            <div className="ns-field-coordinate ns-coordinate-side">SIMULATED SIGNAL FLOW</div>
            <div className="ns-field-legend"><i className="cyan" /> NEURAL NODES <i className="gold" /> SIGNAL PATHS</div>
            <div className="ns-field-caption"><span>CONNECTOME FIELD</span><b>ILLUSTRATIVE MODEL</b></div>
          </div>
          <div className="ns-field-toolbar">
            <div className="ns-field-hint"><span className="ns-hint-pulse" /> DRAG TO ORBIT <span>·</span> SCROLL TO SCALE</div>
            <div className="ns-field-actions">
              <button type="button" className={connections ? "is-active" : ""} onClick={() => setConnections((value) => !value)} aria-pressed={connections}>
                PATHWAYS {connections ? "ON" : "OFF"}
              </button>
              <button type="button" onClick={() => setPaused((value) => !value)}>{paused ? "RESUME" : "PAUSE"}</button>
              <button type="button" className={autoRotate ? "is-active" : ""} onClick={() => setAutoRotate((value) => !value)} aria-pressed={autoRotate}>AUTO {autoRotate ? "ON" : "OFF"}</button>
              <button type="button" onClick={resetView}>RESET VIEW</button>
              <div className="ns-zoom-control">
                <button type="button" onClick={() => changeZoom(1)} aria-label="Zoom in">+</button>
                <span>{zoom}%</span>
                <button type="button" onClick={() => changeZoom(-1)} aria-label="Zoom out">−</button>
              </div>
            </div>
          </div>
        </div>

        <aside className="ns-network-inspector">
          <div className="ns-inspector-heading">
            <div><span className="ns-mini-index">02</span><span>FUNCTIONAL NETWORKS</span></div>
            <span>04 CLUSTERS</span>
          </div>
          <p className="ns-inspector-intro">Select a network to isolate its node field and emphasize its pathways.</p>

          <button
            type="button"
            className={`ns-all-network-button ${active === "ALL NETWORKS" ? "selected" : ""}`}
            onClick={() => setActive("ALL NETWORKS")}
            aria-pressed={active === "ALL NETWORKS"}
          >
            <span className="ns-network-dot" style={{ "--network-color": "#d9bd83" }} />
            <span><b>ALL NETWORKS</b><small>Full distributed field</small></span>
            <span className="ns-network-arrow">↗</span>
          </button>

          <div className="ns-network-options">
            {CLUSTERS.map((cluster) => (
              <button
                type="button"
                key={cluster.id}
                className={`ns-network-option ${active === cluster.id ? "selected" : ""}`}
                onClick={() => setActive(cluster.id)}
                aria-pressed={active === cluster.id}
                style={{ "--network-color": cluster.color }}
              >
                <span className="ns-network-option-top"><span>{cluster.number}</span><i /></span>
                <b>{cluster.title}</b>
                <small>{cluster.short}</small>
              </button>
            ))}
          </div>

          <div className="ns-network-readout" aria-live="polite">
            <div className="ns-readout-label"><span>SELECTED NETWORK</span><span className="ns-readout-live"><i /> FOCUS</span></div>
            <h4>{selectedTitle}</h4>
            <p>{selectedDescription}</p>
            <div className="ns-domain-card"><span>FUNCTIONAL DOMAIN</span><b>{selectedDomain}</b></div>
          </div>

          <div className="ns-inspector-stats">
            <div><span>FIELD NODES</span><b>384</b></div>
            <div><span>CLUSTERS</span><b>04</b></div>
            <div><span>VIEW SCALE</span><b>{zoom}%</b></div>
          </div>
          <p className="ns-inspector-disclaimer">CONCEPTUAL SIMULATION · NOT A MEASURED EEG CONNECTIVITY RESULT</p>
        </aside>
      </div>

      <div className="ns-observatory-footer">
        <div className="ns-footer-data"><span>SIMULATION MODE</span><b>CONCEPTUAL CONNECTOME</b></div>
        <div className="ns-footer-data"><span>FIELD POPULATION</span><b>384 PROCEDURAL NODES</b></div>
        <div className="ns-footer-data"><span>FUNCTIONAL GROUPS</span><b>04 NETWORK CLUSTERS</b></div>
        <div className="ns-footer-trace">
          <div><span>REFERENCE SIGNAL TRACE</span><small>ILLUSTRATIVE</small></div>
          <svg viewBox="0 0 220 42" role="img" aria-label="Decorative illustrative waveform">
            <path d="M0 22 L10 22 L15 19 L20 25 L26 22 L34 22 L39 10 L44 33 L50 22 L61 22 L67 17 L72 25 L79 22 L87 22 L92 5 L97 36 L103 22 L114 22 L120 18 L126 24 L133 22 L141 22 L147 12 L152 31 L158 22 L170 22 L176 19 L182 24 L188 22 L198 22 L204 8 L209 34 L214 22 L220 22" />
          </svg>
        </div>
      </div>
    </section>
  );
}
