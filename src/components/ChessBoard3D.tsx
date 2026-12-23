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

function woodTexture(light: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = light ? '#e4c89a' : '#5a3820';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 28; i += 1) {
    ctx.strokeStyle = light ? `rgba(168, 122, 72, ${0.12 + (i % 3) * 0.05})` : `rgba(32, 18, 10, ${0.18 + (i % 4) * 0.05})`;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, i * 5);
    ctx.bezierCurveTo(40, i * 5 + 6, 80, i * 5 - 4, 128, i * 5 + 2);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function coordTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#f6e7b2';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 32, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function lathe(points: Array<[number, number]>, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 36);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function pieceMaterial(light: boolean): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: light ? 0xfff6e4 : 0x1a100c,
    roughness: light ? 0.38 : 0.32,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    sheen: 0.2,
  });
}

function addBase(group: THREE.Group, material: THREE.Material) {
  group.add(lathe([[0.02, 0], [0.30, 0], [0.32, 0.04], [0.28, 0.08], [0.22, 0.11], [0.24, 0.15], [0.18, 0.18]], material));
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.015, 24), new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9 }));
  felt.position.y = 0.008;
  felt.receiveShadow = true;
  group.add(felt);
}

function knightHead(material: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, 0.02);
  shape.lineTo(-0.10, 0.22);
  shape.quadraticCurveTo(-0.16, 0.40, -0.06, 0.52);
    shape.lineTo(-0.12, 0.74);
    shape.lineTo(-0.02, 0.58);
    shape.lineTo(0.06, 0.78);
    shape.lineTo(0.14, 0.56);
    shape.quadraticCurveTo(0.34, 0.60, 0.50, 0.48);
    shape.lineTo(0.56, 0.38);
    shape.lineTo(0.40, 0.32);
  shape.quadraticCurveTo(0.22, 0.30, 0.16, 0.22);
  shape.lineTo(0.12, 0.02);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
  geometry.translate(0, 0, -0.08);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  return mesh;
}

function pieceMesh(piece: ChessPiece): THREE.Group {
  const group = new THREE.Group();
  const material = pieceMaterial(piece.color === 'w');
  addBase(group, material);
  if (piece.type === 'p') {
    group.add(lathe([[0.16, 0.18], [0.12, 0.24], [0.08, 0.34], [0.07, 0.42], [0.11, 0.46], [0.04, 0.50]], material));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), material);
    head.position.y = 0.60;
    head.castShadow = true;
    group.add(head);
  } else if (piece.type === 'r') {
    group.add(lathe([[0.18, 0.18], [0.16, 0.28], [0.15, 0.52], [0.18, 0.58], [0.18, 0.64]], material));
    for (let i = 0; i < 6; i += 1) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.07), material);
      const angle = (i / 6) * Math.PI * 2;
      tooth.position.set(Math.cos(angle) * 0.14, 0.70, Math.sin(angle) * 0.14);
      tooth.castShadow = true;
      group.add(tooth);
    }
  } else if (piece.type === 'n') {
    const neck = lathe([[0.14, 0.18], [0.12, 0.28], [0.10, 0.36]], material);
    group.add(neck);
    const head = knightHead(material);
    head.position.set(-0.08, 0.30, 0);
    head.rotation.y = piece.color === 'w' ? 0 : Math.PI;
    group.add(head);
  } else if (piece.type === 'b') {
    group.add(lathe([[0.16, 0.18], [0.11, 0.30], [0.08, 0.46], [0.13, 0.54], [0.10, 0.62], [0.04, 0.78], [0.02, 0.84]], material));
    const cleft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.12), new THREE.MeshStandardMaterial({ color: piece.color === 'w' ? 0xc4a574 : 0x1a100c }));
    cleft.position.set(0.04, 0.68, 0);
    cleft.rotation.z = -0.5;
    group.add(cleft);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), material);
    tip.position.y = 0.88;
    tip.castShadow = true;
    group.add(tip);
  } else if (piece.type === 'q') {
    group.add(lathe([[0.17, 0.18], [0.12, 0.32], [0.09, 0.52], [0.14, 0.60], [0.12, 0.68]], material));
    for (let i = 0; i < 8; i += 1) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), material);
      const angle = (i / 8) * Math.PI * 2;
      bead.position.set(Math.cos(angle) * 0.12, 0.74, Math.sin(angle) * 0.12);
      bead.castShadow = true;
      group.add(bead);
    }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), material);
    orb.position.y = 0.82;
    orb.castShadow = true;
    group.add(orb);
  } else {
    group.add(lathe([[0.18, 0.18], [0.13, 0.34], [0.10, 0.56], [0.16, 0.66], [0.12, 0.74], [0.08, 0.80]], material));
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.08, 20), material);
    crown.position.y = 0.84;
    crown.castShadow = true;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), material);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), material);
    crossV.position.y = 1.02;
    crossH.position.y = 1.08;
    crossV.castShadow = true;
    crossH.castShadow = true;
    group.add(crown, crossV, crossH);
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
    scene.background = new THREE.Color('#1a120c');
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0xfff1d6, 0.42));
    const key = new THREE.DirectionalLight(0xffe2b0, 1.55);
    key.position.set(5, 9, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 24;
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    const rim = new THREE.DirectionalLight(0xb9d7ff, 0.45);
    rim.position.set(-6, 4, -4);
    scene.add(key, rim);
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.4, 0.18, 48),
      new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.7 }),
    );
    table.position.y = -0.22;
    table.receiveShadow = true;
    scene.add(table);
    const maple = woodTexture(true);
    const walnut = woodTexture(false);
    const board = new THREE.Group();
    for (let square = 0; square < 64; square += 1) {
      const dark = (fileOf(square) + rankOf(square)) % 2 === 0;
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.08, 0.98),
        new THREE.MeshStandardMaterial({ map: dark ? walnut : maple, roughness: 0.55 }),
      );
      const pos = squarePosition(square, false);
      tile.position.set(pos.x, 0, pos.z);
      tile.userData.square = square;
      tile.receiveShadow = true;
      board.add(tile);
    }
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(9.3, 0.16, 9.3),
      new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.48 }),
    );
    frame.position.y = -0.06;
    frame.receiveShadow = true;
    board.add(frame);
    const files = 'abcdefgh';
    for (let i = 0; i < 8; i += 1) {
      const fileLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: coordTexture(files[i]), transparent: true }));
      fileLabel.rotation.x = -Math.PI / 2;
      fileLabel.position.set(i - 3.5, 0.03, 4.35);
      board.add(fileLabel);
      const rankLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: coordTexture(String(i + 1)), transparent: true }));
      rankLabel.rotation.x = -Math.PI / 2;
      rankLabel.position.set(-4.35, 0.03, 3.5 - i);
      board.add(rankLabel);
    }
    scene.add(board);
    const pieces = new THREE.Group();
    const marks = new THREE.Group();
    scene.add(pieces, marks);
    const view = { renderer, scene, camera, pieces, marks, frame: 0, theta: 0.2, phi: 0.72, radius: 16.4, shake: 0 };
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
      camera.lookAt(0, 0.3, 0);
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
      if (!piece) return;
      const mesh = pieceMesh(piece);
      const tilePos = squarePosition(square, flipped);
      mesh.position.copy(tilePos);
      mesh.position.y = 0.05;
      if (state.mode === 'power' && piece.type === 'r' && ((piece.color === 'w' && state.whiteShield) || (piece.color === 'b' && state.blackShield))) {
        const shield = new THREE.Mesh(
          new THREE.TorusGeometry(0.40, 0.025, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xf6e7b2, transparent: true, opacity: 0.85 }),
        );
        shield.rotation.x = Math.PI / 2;
        shield.position.y = 0.22;
        mesh.add(shield);
      }
      if (piece.type === 'k' && piece.color === state.turn) {
        const glow = new THREE.PointLight(0xf6e7b2, 0.8, 1.8);
        glow.position.y = 0.7;
        mesh.add(glow);
      }
      view.pieces.add(mesh);
    });
    const mark = (square: number, color: number) => {
      const disc = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.32, 24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
      );
      const pos = squarePosition(square, flipped);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(pos.x, 0.06, pos.z);
      view.marks.add(disc);
    };
    if (selected != null) mark(selected, 0xf6e7b2);
    targets.forEach((square) => mark(square, 0xd9f99d));
    if (lastMove) {
      mark(lastMove.from, 0xfbbf24);
      mark(lastMove.to, 0xfde68a);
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
    view.shake = effect.captured || effect.shielded || effect.check ? 0.12 : 0.03;
    const origin = squarePosition(effect.to, flipped);
    const color = effect.piece === 'n' ? 0xf6e7b2 : effect.piece === 'b' ? 0xbbf7d0 : 0xfbbf24;
    const burst = new THREE.Group();
    for (let i = 0; i < 14; i += 1) {
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color }));
      spark.position.copy(origin);
      spark.position.y = 0.45;
      spark.userData.velocity = new THREE.Vector3((Math.random() - 0.5) * 0.12, Math.random() * 0.12, (Math.random() - 0.5) * 0.12);
      burst.add(spark);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(origin);
    ring.position.y = 0.1;
    burst.add(ring);
    view.scene.add(burst);
    const started = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      const t = (now - started) / 700;
      burst.children.forEach((child) => {
        if (child.userData.velocity) child.position.add(child.userData.velocity);
      });
      ring.scale.setScalar(1 + t * 3);
      if (t < 1) frame = requestAnimationFrame(animate);
      else view.scene.remove(burst);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [effect, flipped]);

  return <div ref={mountRef} className="chess-canvas" />;
}
