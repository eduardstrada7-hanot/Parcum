import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { catalogParks } from '../../shared/parks.ts';
import { useParcumStore } from '../store/useParcumStore.ts';

function paintEarth(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#0a2a28');
  ocean.addColorStop(0.5, '#0d3b34');
  ocean.addColorStop(1, '#08221f');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 1024, 512);

  const land = (pts: [number, number][], fill: string) => {
    ctx.beginPath();
    pts.forEach(([lng, lat], i) => {
      const x = ((lng + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  land(
    [
      [-168, 71], [-140, 70], [-125, 60], [-124, 48], [-124, 40], [-120, 34], [-117, 32],
      [-110, 31], [-97, 26], [-90, 29], [-81, 25], [-80, 32], [-75, 35], [-74, 40],
      [-70, 42], [-67, 45], [-60, 47], [-56, 52], [-64, 60], [-80, 63], [-95, 70],
      [-120, 74], [-150, 71],
    ],
    '#2f8a52',
  );
  land(
    [
      [-80, 12], [-70, 10], [-60, 5], [-50, -5], [-40, -15], [-38, -22], [-48, -28],
      [-55, -35], [-68, -55], [-75, -50], [-72, -40], [-70, -20], [-78, -5], [-80, 8],
    ],
    '#1b5c3c',
  );
  land(
    [
      [-10, 36], [0, 43], [10, 44], [20, 40], [28, 41], [30, 46], [24, 55], [12, 58],
      [5, 62], [-5, 58], [-10, 52], [-9, 43],
    ],
    '#246b48',
  );
  land(
    [
      [-17, 21], [-5, 32], [10, 32], [32, 31], [43, 12], [51, 12], [42, -5], [40, -15],
      [32, -26], [20, -35], [18, -34], [12, -18], [8, 4], [-5, 5], [-16, 12],
    ],
    '#2a7348',
  );
  land(
    [
      [40, 45], [60, 55], [80, 55], [100, 50], [120, 45], [130, 35], [122, 22], [110, 20],
      [100, 8], [95, 16], [80, 8], [72, 20], [60, 25], [50, 30], [44, 38],
    ],
    '#1f6844',
  );
  land(
    [
      [113, -22], [130, -12], [142, -11], [153, -25], [150, -37], [140, -38], [115, -34],
    ],
    '#2b7046',
  );

    ctx.fillStyle = 'rgba(243, 212, 138, 0.08)';
    ctx.fillRect(0, 0, 1024, 512);
    return canvas;
}

function placeOnGlobe(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lng + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

export function GlobeStage() {
  const mountRef = useRef<HTMLDivElement>(null);
  const enterUsa = useParcumStore((s) => s.enterUsa);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(0, 0.15, 3.15);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const texture = new THREE.CanvasTexture(paintEarth());
    texture.colorSpace = THREE.SRGBColorSpace;
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 64),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.62, metalness: 0.04 }),
    );
    scene.add(globe);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.045, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x3ecf8e, transparent: true, opacity: 0.12, side: THREE.BackSide }),
    );
    scene.add(atmosphere);

    const beaconGeo = new THREE.SphereGeometry(0.012, 10, 10);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    for (const park of catalogParks()) {
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.copy(placeOnGlobe(park.lat, park.lng, 1.025));
      globe.add(beacon);
    }

    scene.add(new THREE.AmbientLight(0xc8f0d8, 0.95));
    const sun = new THREE.DirectionalLight(0xffe6b0, 1.7);
    sun.position.set(4, 2, 3);
    scene.add(sun);

    let frame = 0;
    let zooming = false;
    let zoomStarted = 0;
    const start = performance.now();

    const onResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const t = (now - start) / 1000;
      if (!zooming) {
        globe.rotation.y = 0.18 + Math.sin(t * 0.35) * 0.12;
        globe.rotation.x = 0.38;
      } else {
        const zoomT = (now - zoomStarted) / 1000;
        globe.rotation.y += (0.22 - globe.rotation.y) * 0.1;
        globe.rotation.x += (0.48 - globe.rotation.x) * 0.1;
        camera.position.z += (1.48 - camera.position.z) * 0.07;
        if (zoomT > 1.6) enterUsa();
      }
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(tick);

    const auto = window.setTimeout(() => {
      zooming = true;
      zoomStarted = performance.now();
    }, 2800);

    const onClick = () => {
      if (!zooming) zoomStarted = performance.now();
      zooming = true;
    };
    mount.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(auto);
      window.removeEventListener('resize', onResize);
      mount.removeEventListener('click', onClick);
      renderer.dispose();
      texture.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [enterUsa]);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      <div className="pointer-events-none absolute inset-x-0 top-10 text-center">
        <p className="display text-sm tracking-[0.45em] text-[var(--gold)]">PARCUM</p>
        <h1 className="display mt-3 text-4xl text-[var(--ink)] md:text-6xl">Parks, live, private</h1>
        <p className="mx-auto mt-3 max-w-xl px-6 text-sm text-[var(--muted)]">
          A glowing Earth turns toward the United States. Tap to descend into the park map.
        </p>
      </div>
    </div>
  );
}
