import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { fileOf, rankOf, type ChessPiece, type ChessState, type PieceType } from '../../shared/chess/engine.ts';

export interface ChessEffect {
  from: number;
  to: number;
  piece: PieceType;
  captured: boolean;
  shielded: boolean;
  check: boolean;
  promoted: boolean;
}

interface Props {
  state: ChessState;
  selected: number | null;
  targets: number[];
  lastMove: { from: number; to: number } | null;
  effect: ChessEffect | null;
  flipped: boolean;
  onSquare: (square: number) => void;
}

function squarePosition(square: number, flipped: boolean): THREE.Vector3 {
  const file = flipped ? 7 - fileOf(square) : fileOf(square);
  const rank = flipped ? 7 - rankOf(square) : rankOf(square);
  return new THREE.Vector3(file - 3.5, 0, 3.5 - rank);
}

function pieceMesh(piece: ChessPiece): THREE.Group {
  const group = new THREE.Group();
  const light = piece.color === 'w';
  const material = new THREE.MeshStandardMaterial({
    color: light ? 0xf8e7b0 : 0x0f172a,
    emissive: light ? 0xf59e0b : 0x22d3ee,
    emissiveIntensity: light ? 0.18 : 0.28,
    metalness: 0.35,
    roughness: 0.32,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 20), material);
  base.position.y = 0.08;
  group.add(base);
  if (piece.type === 'p') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.28, 16), material);
    body.position.y = 0.28;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), material);
    head.position.y = 0.5;
    group.add(body, head);
  } else if (piece.type === 'r') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.42, 16), material);
    body.position.y = 0.34;
    group.add(body);
    for (const x of [-0.12, 0, 0.12]) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), material);
      tooth.position.set(x, 0.6, 0);
      group.add(tooth);
    }
  } else if (piece.type === 'n') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.22), material);
    body.position.y = 0.32;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.34), material);
    head.position.set(0, 0.52, 0.08);
    head.rotation.x = -0.4;
    group.add(body, head);
  } else if (piece.type === 'b') {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 16), material);
    body.position.y = 0.4;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), material);
    tip.position.y = 0.7;
    group.add(body, tip);
  } else if (piece.type === 'q') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.5, 16), material);
    body.position.y = 0.38;
    group.add(body);
    for (let i = 0; i < 5; i += 1) {
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), material);
      const angle = (i / 5) * Math.PI * 2;
      point.position.set(Math.cos(angle) * 0.12, 0.72, Math.sin(angle) * 0.12);
      group.add(point);
    }
  } else {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.55, 16), material);
    body.position.y = 0.4;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), material);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), material);
    crossV.position.y = 0.82;
    crossH.position.y = 0.86;
    group.add(body, crossV, crossH);
  }
  group.userData.piece = piece;
  return group;
}

export function ChessBoard3D({ state, selected, targets, lastMove, effect, flipped, onSquare }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const onSquareRef = useRef(onSquare);
  onSquareRef.current = onSquare;
  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    pieces: THREE.Group;
    marks: THREE.Group;
    frame: number;
    theta: number;
    phi: number;
    radius: number;
    shake: number;
  } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060913');
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.7));
    const key = new THREE.DirectionalLight(0xfde68a, 1.1);
    key.position.set(4, 8, 3);
    const rim = new THREE.DirectionalLight(0x22d3ee, 0.7);
    rim.position.set(-5, 4, -3);
    scene.add(key, rim);
    const board = new THREE.Group();
    for (let square = 0; square < 64; square += 1) {
      const dark = (fileOf(square) + rankOf(square)) % 2 === 0;
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.08, 0.98),
        new THREE.MeshStandardMaterial({ color: dark ? 0x064e3b : 0x1e293b, roughness: 0.45 }),
      );
      const pos = squarePosition(square, false);
      tile.position.set(pos.x, 0, pos.z);
      tile.userData.square = square;
      board.add(tile);
    }
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 0.12, 8.4),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.4, roughness: 0.35 }),
    );
    frame.position.y = -0.08;
    board.add(frame);
    scene.add(board);
    const pieces = new THREE.Group();
    const marks = new THREE.Group();
    scene.add(pieces, marks);
    const view = { renderer, scene, camera, pieces, marks, frame: 0, theta: 0.7, phi: 0.85, radius: 11, shake: 0 };
    sceneRef.current = view;

    const resize = () => {
      const width = mount.clientWidth || 640;
      const height = mount.clientHeight || 420;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let downX = 0;
    let downY = 0;
    const down = (event: PointerEvent) => {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      downX = event.clientX;
      downY = event.clientY;
    };
    const move = (event: PointerEvent) => {
      if (!dragging) return;
      view.theta -= (event.clientX - lastX) * 0.008;
      view.phi = Math.max(0.35, Math.min(1.25, view.phi + (event.clientY - lastY) * 0.008));
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const up = (event: PointerEvent) => {
      const dx = Math.abs(event.clientX - downX);
      const dy = Math.abs(event.clientY - downY);
      dragging = false;
      if (dx + dy > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const pointer = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(pointer, camera);
      const hits = ray.intersectObjects(board.children, false);
      const hit = hits.find((item) => typeof item.object.userData.square === 'number');
      if (hit) onSquareRef.current(hit.object.userData.square as number);
    };
    renderer.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);

    const tick = () => {
      view.frame = requestAnimationFrame(tick);
      const shake = view.shake > 0 ? (Math.random() - 0.5) * view.shake : 0;
      view.shake *= 0.86;
      camera.position.set(
        Math.sin(view.theta) * Math.cos(view.phi) * view.radius + shake,
        Math.sin(view.phi) * view.radius,
        Math.cos(view.theta) * Math.cos(view.phi) * view.radius,
      );
      camera.lookAt(0, 0.2, 0);
      renderer.render(scene, camera);
    };
    tick();
    return () => {
      cancelAnimationFrame(view.frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const view = sceneRef.current;
    if (!view) return;
    view.pieces.clear();
    view.marks.clear();
    state.board.forEach((piece, square) => {
      const tilePos = squarePosition(square, flipped);
      const tile = view.scene.children.find((child) => child instanceof THREE.Group && child.children.some((item) => item.userData.square === square));
      void tile;
      if (!piece) return;
      const mesh = pieceMesh(piece);
      mesh.position.copy(tilePos);
      mesh.position.y = 0.06;
      if (state.mode === 'power' && piece.type === 'r' && ((piece.color === 'w' && state.whiteShield) || (piece.color === 'b' && state.blackShield))) {
        const shield = new THREE.Mesh(
          new THREE.TorusGeometry(0.38, 0.03, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
        );
        shield.rotation.x = Math.PI / 2;
        shield.position.y = 0.2;
        mesh.add(shield);
      }
      const kingInCheck = piece.type === 'k' && piece.color === state.turn;
      if (kingInCheck) {
        const glow = new THREE.PointLight(0xfbbf24, 1.4, 2.2);
        glow.position.y = 0.6;
        mesh.add(glow);
      }
      view.pieces.add(mesh);
    });
    const mark = (square: number, color: number, y = 0.06) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 }));
      const pos = squarePosition(square, flipped);
      disc.position.set(pos.x, y, pos.z);
      view.marks.add(disc);
    };
    if (selected != null) mark(selected, 0x22d3ee, 0.07);
    targets.forEach((square) => mark(square, 0x34d399, 0.065));
    if (lastMove) {
      mark(lastMove.from, 0xfbbf24, 0.055);
      mark(lastMove.to, 0xfde68a, 0.055);
    }
    view.scene.traverse((object) => {
      if (object.userData.square != null) {
        const pos = squarePosition(object.userData.square as number, flipped);
        object.position.x = pos.x;
        object.position.z = pos.z;
      }
    });
  }, [state, selected, targets, lastMove, flipped]);

  useEffect(() => {
    const view = sceneRef.current;
    if (!view || !effect) return;
    view.shake = effect.captured || effect.shielded || effect.check ? 0.18 : 0.04;
    const origin = squarePosition(effect.to, flipped);
    const color = effect.piece === 'n' ? 0x22d3ee : effect.piece === 'b' ? 0xa78bfa : effect.piece === 'q' ? 0xfbbf24 : effect.piece === 'p' ? 0xfb7185 : 0x34d399;
    const burst = new THREE.Group();
    for (let i = 0; i < 18; i += 1) {
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color }));
      spark.position.copy(origin);
      spark.position.y = 0.4;
      spark.userData.velocity = new THREE.Vector3((Math.random() - 0.5) * 0.18, Math.random() * 0.16, (Math.random() - 0.5) * 0.18);
      burst.add(spark);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24), new THREE.MeshBasicMaterial({ color }));
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(origin);
    ring.position.y = 0.12;
    burst.add(ring);
    if (effect.piece === 'b' || effect.piece === 'n') {
      const start = squarePosition(effect.from, flipped);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, start.distanceTo(origin), 8),
        new THREE.MeshBasicMaterial({ color }),
      );
      beam.position.copy(start.clone().add(origin).multiplyScalar(0.5));
      beam.position.y = effect.piece === 'n' ? 0.9 : 0.45;
      beam.lookAt(origin.x, beam.position.y, origin.z);
      beam.rotateX(Math.PI / 2);
      burst.add(beam);
    }
    view.scene.add(burst);
    const started = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      const t = (now - started) / 700;
      burst.children.forEach((child) => {
        if (child.userData.velocity) child.position.add(child.userData.velocity);
      });
      ring.scale.setScalar(1 + t * 4);
      if (t < 1) frame = requestAnimationFrame(animate);
      else view.scene.remove(burst);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [effect, flipped]);

  return <div ref={mountRef} className="chess-canvas" />;
}
