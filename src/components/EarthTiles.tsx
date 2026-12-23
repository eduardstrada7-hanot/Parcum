import { useEffect, useRef, useState } from 'react';
import { googleEarthUrl } from '../../shared/earth.ts';

export function EarthTiles({ lat, lng, onAerial }: { lat: number; lng: number; onAerial: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const earth = googleEarthUrl(lat, lng);

  useEffect(() => {
    let stop = false;
    void fetch('/api/config/maps')
      .then((response) => response.json())
      .then((data: { google3dTilesEnabled?: boolean }) => {
        if (!stop) setEnabled(Boolean(data.google3dTilesEnabled));
      })
      .catch(() => {
        if (!stop) setEnabled(false);
      });
    return () => {
      stop = true;
    };
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !enabled) return;
    let disposed = false;
    let frame = 0;
    void (async () => {
      const THREE = await import('three');
      const { TilesRenderer, GlobeControls } = await import('3d-tiles-renderer');
      if (disposed) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(mount.clientWidth, mount.clientHeight);
      mount.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#060913');
      const camera = new THREE.PerspectiveCamera(55, mount.clientWidth / mount.clientHeight, 1, 16000000);
      const tiles = new TilesRenderer('/api/maps/3dtiles/root.json');
      const controls = new GlobeControls(scene, camera, renderer.domElement, tiles);
      controls.enableDamping = true;
      scene.add(tiles.group);
      const latRad = (lat * Math.PI) / 180;
      const lngRad = (lng * Math.PI) / 180;
      const center = new THREE.Vector3();
      const normal = new THREE.Vector3();
      tiles.ellipsoid.getCartographicToPosition(latRad, lngRad, 0, center);
      tiles.ellipsoid.getCartographicToNormal(latRad, lngRad, normal);
      camera.position.copy(center).addScaledVector(normal, 420);
      camera.up.copy(normal);
      camera.lookAt(center);
      tiles.setCamera(camera);
      tiles.setResolutionFromRenderer(camera, renderer);
      tiles.addEventListener('load-error', () => setError('The 3D Earth tiles did not load. Check that the Map Tiles API is enabled for this key.'));
      const loop = () => {
        controls.update();
        camera.updateMatrixWorld();
        tiles.update();
        renderer.render(scene, camera);
        frame = requestAnimationFrame(loop);
      };
      loop();
      const resize = () => {
        if (!mount) return;
        camera.aspect = mount.clientWidth / Math.max(1, mount.clientHeight);
        camera.updateProjectionMatrix();
        renderer.setSize(mount.clientWidth, mount.clientHeight);
        tiles.setResolutionFromRenderer(camera, renderer);
      };
      window.addEventListener('resize', resize);
      return () => {
        window.removeEventListener('resize', resize);
        tiles.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })().then((cleanup) => {
      if (disposed) cleanup?.();
      else disposer = cleanup;
    });
    let disposer: (() => void) | void;
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      disposer?.();
    };
  }, [enabled, lat, lng]);

  if (enabled === false) {
    return (
      <div className="earth-setup">
        <h3 className="display text-2xl">3D Earth is ready for a Google key</h3>
        <p className="mt-2 max-w-lg text-sm text-[var(--muted)]">
          Set GOOGLE_MAPS_API_KEY with the Google Map Tiles API enabled to turn on live Photorealistic 3D Tiles for this park.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="gold-btn" href={earth} target="_blank" rel="noreferrer">Open in Google Earth</a>
          <button className="ghost-btn" onClick={onAerial}>Aerial Live</button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      {error && <p className="panel absolute left-3 top-16 z-10 max-w-sm rounded-2xl p-3 text-sm">{error}</p>}
      <a className="ghost-btn absolute right-3 top-16 z-10 !px-3 !py-1 text-xs" href={earth} target="_blank" rel="noreferrer">Open in Google Earth</a>
    </div>
  );
}
