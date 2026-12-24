import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function ThreeBrainHero() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer;
    let animationId;
    let disposed = false;

    try {
      const scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(
        38,
        1,
        0.1,
        100
      );
      camera.position.set(0, 0, 7.4);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.35;

      mount.appendChild(renderer.domElement);

      const brainGroup = new THREE.Group();
      scene.add(brainGroup);

      scene.add(new THREE.AmbientLight(0x83cbd2, 1.8));

      const cyanLight = new THREE.PointLight(0x43e5dc, 24, 12);
      cyanLight.position.set(-3, 2, 4);
      scene.add(cyanLight);

      const goldLight = new THREE.PointLight(0xd7b77a, 16, 10);
      goldLight.position.set(3, -2, 3);
      scene.add(goldLight);

      const frontLight = new THREE.DirectionalLight(0xc6faff, 2.2);
      frontLight.position.set(0, 3, 5);
      scene.add(frontLight);

      // Procedural brain-inspired hemispheres.
      // This is a stylized visualization, not an anatomical scan.
      function createHemisphere(side) {
        const geometry = new THREE.SphereGeometry(1, 112, 88);
        const position = geometry.attributes.position;

        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i);
          const y = position.getY(i);
          const z = position.getZ(i);

          const theta = Math.acos(
            THREE.MathUtils.clamp(y, -1, 1)
          );
          const phi = Math.atan2(z, x);

          const folds =
            Math.sin(phi * 13 + Math.sin(theta * 7) * 2.4) * 0.022 +
            Math.sin(phi * 21 - theta * 9) * 0.012 +
            Math.sin(theta * 25 + phi * 4) * 0.009;

          const factor = 1 + folds;

          position.setXYZ(
            i,
            x * factor * 0.79,
            y * factor,
            z * factor * 0.76
          );
        }

        geometry.computeVertexNormals();

        const material = new THREE.MeshPhysicalMaterial({
          color: side === 1 ? 0x72cbd0 : 0x9aafbb,
          metalness: 0.24,
          roughness: 0.31,
          clearcoat: 0.85,
          clearcoatRoughness: 0.2,
          emissive: side === 1 ? 0x123f48 : 0x182c3b,
          emissiveIntensity: 0.55
        });

        const hemisphere = new THREE.Mesh(geometry, material);
        hemisphere.position.x = side * 0.47;
        hemisphere.scale.set(1, 1, 1);
        hemisphere.userData.side = side;

        brainGroup.add(hemisphere);

        // Fine neural pathways over the surface.
        const pathMaterial = new THREE.MeshBasicMaterial({
          color: side === 1 ? 0x62e8df : 0xd7b77a,
          transparent: true,
          opacity: 0.48
        });

        for (let j = 0; j < 17; j++) {
          const points = [];
          const startPhi = Math.random() * Math.PI * 2;
          const startTheta = 0.35 + Math.random() * 2.1;

          for (let k = 0; k <= 32; k++) {
            const t = k / 32;
            const phi = startPhi + t * (0.5 + Math.random() * 0.08);
            const theta = startTheta + Math.sin(t * Math.PI) * 0.25;

            const r = 1.018;
            const wave =
              Math.sin(phi * 13 + Math.sin(theta * 7) * 2.4) * 0.022 +
              Math.sin(phi * 21 - theta * 9) * 0.012 +
              Math.sin(theta * 25 + phi * 4) * 0.009;

            const radius = r * (1 + wave);

            points.push(
              new THREE.Vector3(
                side * 0.47 + Math.sin(theta) * Math.cos(phi) * radius * 0.79,
                Math.cos(theta) * radius,
                Math.sin(theta) * Math.sin(phi) * radius * 0.76
              )
            );
          }

          const curve = new THREE.CatmullRomCurve3(points);
          const tube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 48, 0.0045, 5, false),
            pathMaterial
          );

          brainGroup.add(tube);
        }

        return hemisphere;
      }

      createHemisphere(-1);
      createHemisphere(1);

      // Central longitudinal fissure.
      const centerLine = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0.92, 0.08),
            new THREE.Vector3(0, 0.48, 0.39),
            new THREE.Vector3(0, 0, 0.51),
            new THREE.Vector3(0, -0.48, 0.37),
            new THREE.Vector3(0, -0.88, 0.08)
          ]),
          48,
          0.012,
          8,
          false
        ),
        new THREE.MeshBasicMaterial({
          color: 0xd7b77a,
          transparent: true,
          opacity: 0.65
        })
      );
      brainGroup.add(centerLine);

      // Orbital rings.
      const orbitGroup = new THREE.Group();
      scene.add(orbitGroup);

      [
        { radius: 2.0, color: 0x49d9dc, tilt: 0.28 },
        { radius: 2.25, color: 0xd7b77a, tilt: -0.46 },
        { radius: 2.48, color: 0x397e9e, tilt: 0.75 }
      ].forEach((ring, index) => {
        const geometry = new THREE.TorusGeometry(
          ring.radius,
          0.004,
          8,
          180
        );

        const material = new THREE.MeshBasicMaterial({
          color: ring.color,
          transparent: true,
          opacity: 0.48
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = Math.PI / 2 + ring.tilt;
        mesh.rotation.y = index * 0.42;
        orbitGroup.add(mesh);
      });

      // Floating neural particles.
      const particleCount = 650;
      const particlePositions = new Float32Array(particleCount * 3);
      const particleSpeeds = [];

      for (let i = 0; i < particleCount; i++) {
        const radius = 1.5 + Math.random() * 2.0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        particlePositions[i * 3] =
          radius * Math.sin(phi) * Math.cos(theta);

        particlePositions[i * 3 + 1] =
          radius * Math.cos(phi);

        particlePositions[i * 3 + 2] =
          radius * Math.sin(phi) * Math.sin(theta);

        particleSpeeds.push(0.3 + Math.random() * 0.8);
      }

      const particleGeometry = new THREE.BufferGeometry();
      particleGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(particlePositions, 3)
      );

      const particleMaterial = new THREE.PointsMaterial({
        color: 0x73e8e2,
        size: 0.018,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const particles = new THREE.Points(
        particleGeometry,
        particleMaterial
      );
      scene.add(particles);

      // Neural impulse points.
      const impulseGroup = new THREE.Group();
      brainGroup.add(impulseGroup);

      for (let i = 0; i < 22; i++) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.023, 12, 12),
          new THREE.MeshBasicMaterial({
            color: i % 4 === 0 ? 0xd7b77a : 0x6bf4ed
          })
        );

        dot.userData.phase = Math.random() * Math.PI * 2;
        dot.userData.radius = 0.45 + Math.random() * 0.95;
        dot.userData.speed = 0.4 + Math.random() * 0.7;

        impulseGroup.add(dot);
      }

      const pointer = { x: 0, y: 0 };
      const target = { x: 0, y: 0 };

      const onPointerMove = (event) => {
        const rect = mount.getBoundingClientRect();
        target.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        target.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      };

      const onPointerLeave = () => {
        target.x = 0;
        target.y = 0;
      };

      mount.addEventListener("pointermove", onPointerMove);
      mount.addEventListener("pointerleave", onPointerLeave);

      const resize = () => {
        if (!mount || !renderer) return;

        const width = Math.max(mount.clientWidth, 1);
        const height = Math.max(mount.clientHeight, 1);

        camera.aspect = width / height;
        camera.position.z = width < 520 ? 8.3 : 7.4;
        camera.updateProjectionMatrix();

        renderer.setSize(width, height, false);
      };

      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(mount);
      resize();

      const clock = new THREE.Clock();

      const animate = () => {
        if (disposed) return;

        animationId = requestAnimationFrame(animate);
        const time = clock.getElapsedTime();

        pointer.x += (target.x - pointer.x) * 0.035;
        pointer.y += (target.y - pointer.y) * 0.035;

        brainGroup.rotation.y = Math.sin(time * 0.25) * 0.15 + pointer.x * 0.19;
        brainGroup.rotation.x = Math.sin(time * 0.2) * 0.045 + pointer.y * 0.1;
        brainGroup.position.y = Math.sin(time * 0.65) * 0.055;

        orbitGroup.rotation.z = time * 0.045;
        orbitGroup.rotation.x = Math.sin(time * 0.12) * 0.08;

        particles.rotation.y = time * 0.018;
        particles.rotation.x = Math.sin(time * 0.1) * 0.04;

        impulseGroup.children.forEach((dot) => {
          const p = dot.userData.phase + time * dot.userData.speed;
          const r = dot.userData.radius;

          dot.position.set(
            Math.sin(p * 1.4) * r * 0.72,
            Math.sin(p * 0.8) * r,
            Math.cos(p * 1.1) * r * 0.55 + 0.35
          );

          const pulse = 0.75 + Math.sin(p * 3) * 0.25;
          dot.scale.setScalar(pulse);
        });

        cyanLight.position.x = Math.sin(time * 0.35) * 3;
        goldLight.position.y = Math.cos(time * 0.3) * 2;

        renderer.render(scene, camera);
      };

      animate();

      return () => {
        disposed = true;
        cancelAnimationFrame(animationId);
        resizeObserver.disconnect();

        mount.removeEventListener("pointermove", onPointerMove);
        mount.removeEventListener("pointerleave", onPointerLeave);

        scene.traverse((object) => {
          if (object.geometry) object.geometry.dispose();

          if (object.material) {
            const materials = Array.isArray(object.material)
              ? object.material
              : [object.material];

            materials.forEach((material) => material.dispose());
          }
        });

        renderer.dispose();

        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
      };
    } catch (error) {
      console.error("NeuroSense 3D brain initialization failed:", error);
      if (renderer) renderer.dispose();
    }
  }, []);

  return (
    <div
      ref={mountRef}
      className="three-brain-hero"
      aria-label="Animated three-dimensional neural brain visualization"
    />
  );
}
