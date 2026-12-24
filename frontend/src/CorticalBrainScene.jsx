import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const ELECTRODE_RINGS = [
  { theta: 0.28, count: 4, offset: Math.PI / 4 },
  { theta: 0.73, count: 8, offset: 0 },
  { theta: 1.13, count: 10, offset: Math.PI / 10 },
  { theta: 1.49, count: 10, offset: 0 },
];

function corticalPoint(theta, phi, hemisphere, lift = 0) {
  const side = hemisphere >= 0 ? 1 : -1;
  const direction = new THREE.Vector3(
    -Math.sin(theta) * Math.cos(phi),
    Math.cos(theta),
    Math.sin(theta) * Math.sin(phi)
  );

  // Keep the medial electrodes on their respective hemispheres instead of
  // placing them in the interhemispheric fissure.
  if (Math.abs(direction.x) < 0.09) direction.x = side * 0.09;
  direction.normalize();

  const fold =
    0.018 * Math.sin(phi * 13 + Math.sin(theta * 6.1) * 1.1) *
      Math.cos(theta * 18 + Math.sin(phi * 4.2) * 0.8) +
    0.006 * Math.sin(phi * 27 + theta * 16);
  const radius = 1 + fold + lift;
  return new THREE.Vector3(
    direction.x * 0.79 * radius,
    direction.y * 0.83 * radius,
    direction.z * 0.67 * radius
  );
}

function makeHemisphere(side) {
  const phiStart = side > 0 ? Math.PI / 2 : (Math.PI * 3) / 2;
  const geometry = new THREE.SphereGeometry(1, 112, 80, phiStart, Math.PI, 0, Math.PI);
  const position = geometry.attributes.position;
  const colors = [];
  const base = new THREE.Color(side > 0 ? "#4a7c80" : "#386970");
  const highlight = new THREE.Color("#c6b78b");
  const cyan = new THREE.Color("#82d8d7");

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const theta = Math.acos(THREE.MathUtils.clamp(y, -1, 1));
    const phi = Math.atan2(z, x);

    const broadFold =
      Math.sin(phi * 15 + Math.sin(theta * 5.4) * 1.35 + side * 0.24) *
      Math.cos(theta * 19 + Math.sin(phi * 4.5) * 1.15);
    const fineFold =
      Math.sin(phi * 28 + Math.sin(theta * 11) * 1.7) *
      Math.sin(theta * 31 + Math.sin(phi * 7) * 1.2);
    const secondaryFold = Math.sin(phi * 7.5 + theta * 10.5 + side) * 0.34;
    const displacement = 0.038 * broadFold + 0.012 * fineFold + 0.008 * secondaryFold;

    // A slightly flattened underside and tapered frontal pole make the
    // silhouette read more like a cerebral hemisphere than a sphere.
    const frontalTaper = 1 - 0.075 * Math.max(0, z) * Math.max(0, y);
    const px = x * 0.79 * frontalTaper;
    const py = y * 0.83 + 0.025 * Math.sin(phi * 3.2) * (1 - Math.abs(y));
    const pz = z * 0.67;
    const scale = 1 + displacement;
    position.setXYZ(i, px * scale, py * scale, pz * scale);

    const foldShade = THREE.MathUtils.clamp(0.5 + broadFold * 0.17 + fineFold * 0.06, 0.18, 0.86);
    const color = base.clone().lerp(cyan, Math.max(0, y * 0.16 + 0.07));
    color.lerp(highlight, foldShade * 0.16 + Math.max(0, z) * 0.035);
    colors.push(color.r, color.g, color.b);
  }

  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeFoldRidges(group) {
  const ridgeMaterial = new THREE.MeshBasicMaterial({
    color: "#83c9c9",
    transparent: true,
    opacity: 0.115,
    depthWrite: false,
  });
  const goldMaterial = new THREE.MeshBasicMaterial({
    color: "#d7bb83",
    transparent: true,
    opacity: 0.095,
    depthWrite: false,
  });

  [-1, 1].forEach((side) => {
    for (let index = 0; index < 8; index += 1) {
      const points = [];
      const latitude = 0.43 + index * 0.14;
      const start = side > 0 ? Math.PI / 2 + 0.045 : (Math.PI * 3) / 2 + 0.045;
      for (let step = 0; step <= 42; step += 1) {
        const t = step / 42;
        const phi = start + t * (Math.PI - 0.09);
        const theta = latitude + Math.sin(t * Math.PI * 2 + index * 0.57) * 0.085;
        points.push(corticalPoint(theta, phi, side, 0.014));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const tube = new THREE.TubeGeometry(curve, 48, index % 4 === 0 ? 0.006 : 0.0034, 5, false);
      group.add(new THREE.Mesh(tube, index % 4 === 0 ? goldMaterial : ridgeMaterial));
    }
  });
}

function makeElectrodes(group, analyzed) {
  const positions = [];
  let number = 0;
  ELECTRODE_RINGS.forEach(({ theta, count, offset }) => {
    for (let i = 0; i < count; i += 1) {
      const phi = offset + (i / count) * Math.PI * 2;
      const side = Math.cos(phi) < 0 ? 1 : -1;
      const point = corticalPoint(theta, phi, side, 0.042);
      positions.push(point);
      number += 1;

      const gold = number % 4 === 0;
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(gold ? 0.026 : 0.021, 18, 14),
        new THREE.MeshPhysicalMaterial({
          color: gold ? "#f0d59a" : "#94eeee",
          emissive: gold ? "#ad7737" : "#187b83",
          emissiveIntensity: analyzed ? 1.35 : 0.8,
          roughness: 0.22,
          metalness: 0.2,
          clearcoat: 0.8,
        })
      );
      core.position.copy(point);
      core.userData.electrodeIndex = number;
      group.add(core);

      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.047, 14, 10),
        new THREE.MeshBasicMaterial({
          color: gold ? "#e0c58c" : "#67dce0",
          transparent: true,
          opacity: analyzed ? 0.17 : 0.105,
          depthWrite: false,
        })
      );
      halo.position.copy(point);
      group.add(halo);
    }
  });

  // Build a restrained nearest-neighbour connectome instead of a dense web.
  const links = [];
  const keys = new Set();
  positions.forEach((point, index) => {
    positions
      .map((other, otherIndex) => ({ other, otherIndex, distance: point.distanceTo(other) }))
      .filter((item) => item.otherIndex !== index)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 2)
      .forEach(({ other, otherIndex }) => {
        const a = Math.min(index, otherIndex);
        const b = Math.max(index, otherIndex);
        const key = `${a}-${b}`;
        if (keys.has(key)) return;
        keys.add(key);
        const midpoint = positions[a].clone().add(positions[b]).multiplyScalar(0.5);
        midpoint.y += 0.075 + Math.abs(midpoint.x) * 0.025;
        midpoint.z += 0.045;
        const curve = new THREE.QuadraticBezierCurve3(positions[a], midpoint, positions[b]);
        const line = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 18, 0.0031, 4, false),
          new THREE.MeshBasicMaterial({
            color: (a + b) % 3 === 0 ? "#d7bb83" : "#65cbd1",
            transparent: true,
            opacity: analyzed ? 0.26 : 0.17,
            depthWrite: false,
          })
        );
        group.add(line);
        links.push(curve);
      });
  });

  const pulseMaterial = new THREE.MeshBasicMaterial({ color: "#b2f3ed" });
  const pulseGeometry = new THREE.SphereGeometry(0.012, 10, 8);
  const pulses = Array.from({ length: Math.min(8, links.length) }, (_, index) => {
    const pulse = new THREE.Mesh(pulseGeometry, pulseMaterial);
    group.add(pulse);
    return { mesh: pulse, curve: links[(index * 3) % links.length], offset: index / 8 };
  });

  return { pulses };
}

function makeOrbit(group) {
  const orbitMaterial = new THREE.MeshBasicMaterial({
    color: "#6ebec6",
    transparent: true,
    opacity: 0.23,
    depthWrite: false,
  });
  const goldOrbitMaterial = new THREE.MeshBasicMaterial({
    color: "#d6b879",
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  [
    { radius: 1.28, tube: 0.003, rotation: [0.94, 0.16, 0.2], material: orbitMaterial },
    { radius: 1.42, tube: 0.0022, rotation: [1.14, -0.35, -0.18], material: goldOrbitMaterial },
    { radius: 1.55, tube: 0.0018, rotation: [0.62, 0.6, 0.1], material: orbitMaterial },
  ].forEach(({ radius, tube, rotation, material }) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 120), material);
    ring.rotation.set(...rotation);
    group.add(ring);
  });
}

function makeAtmosphere(scene) {
  const starCount = 110;
  const positions = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  for (let i = 0; i < starCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 5.8;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 3.6;
    positions[i * 3 + 2] = -1.4 - Math.random() * 2.2;
    sizes[i] = 0.4 + Math.random() * 1.2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: "#9bd9d7", size: 0.012, transparent: true, opacity: 0.42, sizeAttenuation: true, depthWrite: false })
  );
  scene.add(points);
  return points;
}

export default function CorticalBrainScene({ analysisResult = null }) {
  const mountRef = useRef(null);
  const analyzed = Boolean(analysisResult);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    let renderer;
    let controls;
    let frameId = 0;
    let resizeObserver;
    let intersectionObserver;
    let onVisibilityChange;
    let stopAnimation = () => {};
    let disposed = false;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
      camera.position.set(0, 0.12, 4.15);

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.22;
      renderer.setClearColor(0x06111a, 0);
      renderer.domElement.className = "cortical-brain-canvas";
      renderer.domElement.setAttribute("aria-hidden", "true");
      mount.appendChild(renderer.domElement);

      scene.add(new THREE.HemisphereLight("#d9f4ee", "#07111a", 1.35));
      scene.add(new THREE.AmbientLight("#6d9da4", 0.48));
      const key = new THREE.DirectionalLight("#f1dfb7", 2.5);
      key.position.set(-3.5, 4.2, 4.4);
      scene.add(key);
      const cyanRim = new THREE.PointLight("#54d3df", 15, 7, 2);
      cyanRim.position.set(2.2, 0.7, 2.1);
      scene.add(cyanRim);
      const goldRim = new THREE.PointLight("#d8b779", 9, 7, 2);
      goldRim.position.set(-2.4, -1.1, -1.6);
      scene.add(goldRim);

      const brainRoot = new THREE.Group();
      brainRoot.rotation.x = -0.08;
      scene.add(brainRoot);

      [-1, 1].forEach((side) => {
        const geometry = makeHemisphere(side);
        const material = new THREE.MeshPhysicalMaterial({
          color: "#ffffff",
          vertexColors: true,
          roughness: 0.43,
          metalness: 0.18,
          clearcoat: 0.62,
          clearcoatRoughness: 0.36,
          emissive: new THREE.Color("#0d3036"),
          emissiveIntensity: 0.27,
          side: THREE.DoubleSide,
        });
        const hemisphere = new THREE.Mesh(geometry, material);
        hemisphere.position.x = side * 0.075;
        hemisphere.castShadow = true;
        hemisphere.receiveShadow = true;
        brainRoot.add(hemisphere);
      });

      // Small posterior cerebellum and tapered brainstem establish a fuller silhouette.
      const cerebellum = new THREE.Mesh(
        new THREE.SphereGeometry(1, 64, 44),
        new THREE.MeshPhysicalMaterial({ color: "#557c7c", roughness: 0.58, metalness: 0.12, clearcoat: 0.35, emissive: "#102a30", emissiveIntensity: 0.18 })
      );
      cerebellum.scale.set(0.43, 0.24, 0.34);
      cerebellum.position.set(0, -0.61, -0.24);
      brainRoot.add(cerebellum);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.16, 0.57, 32, 10),
        new THREE.MeshPhysicalMaterial({ color: "#5a8584", roughness: 0.48, metalness: 0.16, clearcoat: 0.42, emissive: "#102d32", emissiveIntensity: 0.15 })
      );
      stem.position.set(0, -0.91, -0.04);
      stem.rotation.x = -0.13;
      brainRoot.add(stem);

      makeFoldRidges(brainRoot);
      const { pulses } = makeElectrodes(brainRoot, false);
      makeOrbit(brainRoot);
      const stars = makeAtmosphere(scene);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.enablePan = false;
      controls.enableZoom = true;
      controls.zoomSpeed = 0.62;
      controls.rotateSpeed = 0.58;
      controls.minDistance = 3.05;
      controls.maxDistance = 5.3;
      controls.target.set(0, -0.03, 0);
      controls.update();

      let pauseAutoRotateUntil = 0;
      controls.addEventListener("start", () => {
        pauseAutoRotateUntil = performance.now() + 6500;
      });

      const resize = () => {
        if (disposed) return;
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(mount);
      resize();

      const clock = new THREE.Clock();
      let activeInViewport = false;
      let lastFrameAt = 0;
      const frameInterval = 1000 / 30;

      const renderOnce = () => {
        controls.update();
        renderer.render(scene, camera);
      };

      stopAnimation = () => {
        if (frameId) window.cancelAnimationFrame(frameId);
        frameId = 0;
      };

      const animate = (time) => {
        frameId = 0;
        if (disposed || !activeInViewport || document.visibilityState === "hidden") return;
        if (time - lastFrameAt >= frameInterval) {
          lastFrameAt = time;
          const elapsed = clock.getElapsedTime();
          const now = performance.now();
          if (!reduceMotion) {
            if (now > pauseAutoRotateUntil) brainRoot.rotation.y += 0.00145;
            brainRoot.position.y = Math.sin(elapsed * 0.72) * 0.025;
            cyanRim.intensity = 13.5 + Math.sin(elapsed * 1.2) * 1.4;
            pulses.forEach(({ mesh, curve, offset }) => {
              const t = (elapsed * 0.075 + offset) % 1;
              mesh.position.copy(curve.getPointAt(t));
            });
            stars.rotation.y = Math.sin(elapsed * 0.06) * 0.035;
          }
          renderOnce();
        }
        frameId = window.requestAnimationFrame(animate);
      };

      const updateActivity = () => {
        const shouldAnimate = activeInViewport && document.visibilityState !== "hidden";
        if (shouldAnimate && !frameId) {
          clock.start();
          frameId = window.requestAnimationFrame(animate);
        } else if (!shouldAnimate) {
          stopAnimation();
          renderOnce();
        }
      };

      intersectionObserver = new IntersectionObserver((entries) => {
        activeInViewport = Boolean(entries[0]?.isIntersecting);
        updateActivity();
      }, { rootMargin: "100px 0px", threshold: 0.05 });
      intersectionObserver.observe(mount);
      onVisibilityChange = () => updateActivity();
      document.addEventListener("visibilitychange", onVisibilityChange);
      renderOnce();

      return () => {
        disposed = true;
        stopAnimation();
        intersectionObserver?.disconnect();
        if (onVisibilityChange) document.removeEventListener("visibilitychange", onVisibilityChange);
        resizeObserver?.disconnect();
        controls?.dispose();
        scene.traverse((object) => {
          if (object.geometry) object.geometry.dispose();
          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => material.dispose());
          }
        });
        renderer?.dispose();
        renderer?.domElement?.remove();
      };
    } catch (error) {
      console.error("NeuroSense 3D cortical scene could not initialize:", error);
      mount.classList.add("cortical-scene-fallback-active");
      return () => {
        disposed = true;
        stopAnimation();
        intersectionObserver?.disconnect();
        if (onVisibilityChange) document.removeEventListener("visibilitychange", onVisibilityChange);
        resizeObserver?.disconnect();
        controls?.dispose();
        renderer?.dispose();
        renderer?.domElement?.remove();
      };
    }
  }, []);

  return (
    <div className={`analysis-visual analysis-visual--cortical${analyzed ? " is-analyzed" : ""}`}>
      <div className="cortical-scene-header">
        <span><i className="cortical-status-dot" /> CORTICAL OBSERVATORY / 3D</span>
        <span>{analyzed ? "RECORDING ANALYZED" : "ILLUSTRATIVE MODEL"}</span>
      </div>
      <div className="cortical-scene-stage" ref={mountRef} aria-label="Interactive three-dimensional cortical brain with 32 illustrative EEG electrode locations. Drag to rotate and scroll to zoom." role="img">
        <div className="cortical-scene-vignette" />
        <div className="cortical-scene-crosshair cortical-scene-crosshair--left" />
        <div className="cortical-scene-crosshair cortical-scene-crosshair--right" />
        <span className="cortical-scene-coordinate cortical-scene-coordinate--a">32 NODE FIELD</span>
        <span className="cortical-scene-coordinate cortical-scene-coordinate--b">CORTICAL NETWORK</span>
      </div>
      <div className="cortical-scene-footer">
        <div className="cortical-scene-stats">
          <div><strong>32</strong><span>ELECTRODE NODES</span></div>
          <div><strong>02</strong><span>CORTICAL HEMISPHERES</span></div>
          <div><strong>360°</strong><span>ORBITAL VIEW</span></div>
        </div>
        <div className="cortical-scene-hint"><span>DRAG TO ROTATE</span><i /> <span>SCROLL TO ZOOM</span></div>
      </div>
      <p className="cortical-scene-disclaimer">CONCEPTUAL 3D ANATOMY · ELECTRODE LOCATIONS ARE ILLUSTRATIVE, NOT A LIVE BRAIN SCAN</p>
    </div>
  );
}
