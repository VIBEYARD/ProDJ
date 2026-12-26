import * as THREE from 'three';
import { CRATES, RECORDS, recordsInCrate } from './records.js';
import { sleeveCanvas } from './sleeves.js';
import {
  bagTexture,
  brickMaps,
  cardboardMaps,
  chalkboardTexture,
  contactShadowTexture,
  dividerTexture,
  floorMaps,
  flyerWallTexture,
  glassMaps,
  leatherTexture,
  metalMaps,
  plywoodMaps,
  signTexture,
  spineTexture,
  stickerSheet,
  streetTexture,
  strobeTexture,
  vinylMaps,
} from './textures.js';

function tex(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 8;
  return texture;
}

function pbr(maps, repeatX, repeatY, extras = {}) {
  return new THREE.MeshStandardMaterial({
    map: tex(maps.map, repeatX, repeatY),
    normalMap: maps.normal ? tex(maps.normal, repeatX, repeatY, false) : null,
    bumpMap: maps.normal ? tex(maps.normal, repeatX, repeatY, false) : null,
    bumpScale: 0.035,
    roughnessMap: maps.roughness ? tex(maps.roughness, repeatX, repeatY, false) : null,
    roughness: extras.roughness ?? 0.85,
    metalness: extras.metalness ?? 0.02,
    normalScale: new THREE.Vector2(extras.normalScale ?? 1, extras.normalScale ?? 1),
  });
}

function box(w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function contact(x, z, sx, sz, material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.015, z);
  return mesh;
}

export const INTERACTABLES = [
  { id: 'house', kind: 'crate', crateId: 'house', position: new THREE.Vector3(1.55, 0, 1.7), radius: 1.45, prompt: '△  Dig Crate' },
  { id: 'ukg', kind: 'crate', crateId: 'ukg', position: new THREE.Vector3(1.55, 0, 0.15), radius: 1.45, prompt: '△  Dig Crate' },
  { id: 'techno', kind: 'crate', crateId: 'techno', position: new THREE.Vector3(1.55, 0, -1.4), radius: 1.45, prompt: '△  Dig Crate' },
  { id: 'white', kind: 'crate', crateId: 'white', position: new THREE.Vector3(1.55, 0, -2.95), radius: 1.45, prompt: '△  Dig Crate' },
  { id: 'listen', kind: 'listen', position: new THREE.Vector3(-1.85, 0, -3.55), radius: 1.55, prompt: '△  Listening Deck' },
  { id: 'checkout', kind: 'checkout', position: new THREE.Vector3(-1.9, 0, 3.35), radius: 1.5, prompt: '△  Checkout' },
];

export const COLLIDERS = [
  { minX: -4.0, maxX: 4.0, minZ: -5.3, maxZ: -4.85 },
  { minX: -4.0, maxX: 4.0, minZ: 4.85, maxZ: 5.3 },
  { minX: -4.0, maxX: -3.35, minZ: -5.3, maxZ: 5.3 },
  { minX: 3.35, maxX: 4.0, minZ: -5.3, maxZ: 5.3 },
  { minX: 0.85, maxX: 2.35, minZ: 1.15, maxZ: 2.25 },
  { minX: 0.85, maxX: 2.35, minZ: -0.4, maxZ: 0.7 },
  { minX: 0.85, maxX: 2.35, minZ: -1.95, maxZ: -0.85 },
  { minX: 0.85, maxX: 2.35, minZ: -3.5, maxZ: -2.4 },
  { minX: -2.7, maxX: -1.0, minZ: -4.2, maxZ: -2.9 },
  { minX: -2.8, maxX: -1.0, minZ: 2.85, maxZ: 3.9 },
];

export function createShop(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c4a57a');
  scene.fog = new THREE.Fog('#d2b892', 12, 26);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.08, 40);

  scene.add(new THREE.HemisphereLight('#ffe7c4', '#3a281c', 0.62));
  const sun = new THREE.DirectionalLight('#ffd2a0', 3.6);
  sun.position.set(-6.2, 6.4, 1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 22;
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const fill = new THREE.PointLight('#ffcc88', 10, 12, 2);
  fill.position.set(-1.4, 2.4, 0.4);
  scene.add(fill);
  const windowGlow = new THREE.PointLight('#ffe1b0', 18, 9, 2);
  windowGlow.position.set(-2.8, 2.0, 0.2);
  scene.add(windowGlow);

  const brick = pbr(brickMaps(), 2.4, 1.8, { roughness: 0.92, normalScale: 1.25 });
  const floor = pbr(floorMaps(), 2.2, 3.6, { roughness: 0.64, normalScale: 0.85 });
  const ply = pbr(plywoodMaps(), 1.5, 1.1, { roughness: 0.8, normalScale: 0.75 });
  const plyDark = pbr(plywoodMaps(), 1.3, 1.0, { roughness: 0.84, normalScale: 0.75 });
  const cardboard = new THREE.MeshStandardMaterial({ map: tex(cardboardMaps().map), roughness: 0.92 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: '#5c4636', roughness: 0.95 });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex(contactShadowTexture()),
    transparent: true,
    depthWrite: false,
  });
  const flyerMat = new THREE.MeshStandardMaterial({
    map: tex(flyerWallTexture(), 1.4, 1.1),
    roughness: 0.88,
  });

  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 10.4), floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 10.4), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.25;
  scene.add(ceiling);

  scene.add(box(7.4, 3.25, 0.18, brick, 0, 1.62, -5.15));
  scene.add(box(2.3, 3.25, 0.18, brick, -2.45, 1.62, 5.15));
  scene.add(box(2.3, 3.25, 0.18, brick, 2.45, 1.62, 5.15));
  scene.add(box(2.6, 0.55, 0.18, brick, 0, 2.98, 5.15));
  scene.add(box(0.12, 2.45, 0.14, plyDark, -1.15, 1.22, 5.05));
  scene.add(box(0.12, 2.45, 0.14, plyDark, 1.15, 1.22, 5.05));
  scene.add(box(2.4, 0.12, 0.14, plyDark, 0, 2.48, 5.05));
  const doorSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 0.28),
    new THREE.MeshStandardMaterial({ map: tex(signTexture('TIB STREET RECORDS', '#1a1410', '#f3e6c8')), roughness: 0.7 }),
  );
  doorSign.position.set(0, 2.74, 5.02);
  doorSign.rotation.y = Math.PI;
  scene.add(doorSign);

  scene.add(box(0.18, 3.25, 10.4, brick, 3.55, 1.62, 0));
  const rightFlyers = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.7), flyerMat);
  rightFlyers.position.set(3.44, 1.7, 0);
  rightFlyers.rotation.y = -Math.PI / 2;
  scene.add(rightFlyers);

  scene.add(box(0.18, 3.25, 10.4, brick, -3.55, 1.62, 0));
  const leftFlyers = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.15),
    new THREE.MeshStandardMaterial({ map: tex(flyerWallTexture(), 1, 1), roughness: 0.9 }),
  );
  leftFlyers.position.set(-3.44, 2.55, 2.4);
  leftFlyers.rotation.y = Math.PI / 2;
  scene.add(leftFlyers);

  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 3.4),
    new THREE.MeshBasicMaterial({ map: tex(streetTexture()) }),
  );
  street.position.set(-4.15, 1.7, 0.2);
  street.rotation.y = Math.PI / 2;
  scene.add(street);

  const glassMapsData = glassMaps();
  const glass = new THREE.MeshPhysicalMaterial({
    map: tex(glassMapsData.map),
    roughnessMap: tex(glassMapsData.roughness, 1, 1, false),
    color: '#e7eef2',
    transparent: true,
    opacity: 0.2,
    roughness: 0.22,
    metalness: 0.04,
    transmission: 0.42,
    thickness: 0.02,
  });
  for (let i = -2; i <= 2; i += 1) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.15), glass);
    pane.position.set(-3.42, 1.62, i * 1.85);
    pane.rotation.y = Math.PI / 2;
    scene.add(pane);
    scene.add(box(0.08, 2.28, 0.08, plyDark, -3.4, 1.62, i * 1.85 - 0.88));
  }
  scene.add(box(0.1, 0.08, 9.4, plyDark, -3.4, 2.74, 0));
  scene.add(box(0.1, 0.1, 9.4, plyDark, -3.4, 0.5, 0));

  const shaftMat = new THREE.MeshBasicMaterial({
    color: '#ffd7a4',
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i += 1) {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 5.4), shaftMat);
    shaft.position.set(-1.7, 1.45, -2.4 + i * 1.5);
    shaft.rotation.y = Math.PI / 2;
    shaft.rotation.z = -0.55;
    scene.add(shaft);
  }

  const stickers = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.3),
    new THREE.MeshStandardMaterial({ map: tex(stickerSheet()), transparent: true, roughness: 0.7 }),
  );
  stickers.position.set(3.42, 1.15, -3.4);
  stickers.rotation.y = -Math.PI / 2;
  scene.add(stickers);

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.84),
    new THREE.MeshStandardMaterial({ map: tex(chalkboardTexture()), roughness: 0.88 }),
  );
  board.position.set(-3.42, 1.7, 3.5);
  board.rotation.y = Math.PI / 2;
  scene.add(board);

  const spineMats = Array.from({ length: 8 }, (_, i) => new THREE.MeshStandardMaterial({
    map: tex(spineTexture(i + 3)),
    roughness: 0.62,
  }));
  const sleeveGeo = new THREE.BoxGeometry(0.014, 0.31, 0.31);
  const dummy = new THREE.Object3D();

  function packInstanced(parent, count, y, z, width, yaw = 0) {
    spineMats.forEach((material, matIndex) => {
      const slice = [];
      for (let i = matIndex; i < count; i += spineMats.length) slice.push(i);
      const mesh = new THREE.InstancedMesh(sleeveGeo, material, slice.length);
      mesh.castShadow = true;
      slice.forEach((i, index) => {
        dummy.position.set(-width / 2 + (i + 0.5) * (width / count), y, z);
        dummy.rotation.set(0, yaw, ((i % 7) - 3) * 0.012);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
      });
      parent.add(mesh);
    });
  }

  function addShelf(x, z, rotY, width, rows, yaw = 0) {
    const wall = new THREE.Group();
    wall.position.set(x, 0, z);
    wall.rotation.y = rotY;
    for (let row = 0; row < rows; row += 1) {
      wall.add(box(0.32, 0.04, width, plyDark, 0, 0.52 + row * 0.42, 0));
      packInstanced(wall, Math.floor(width / 0.048), 0.7 + row * 0.42, 0, width - 0.12, yaw);
    }
    scene.add(wall);
  }
  addShelf(-3.15, -1.6, Math.PI / 2, 3.4, 5, 0);
  addShelf(0, -4.85, 0, 4.6, 5, Math.PI / 2);

  CRATES.forEach((crate) => {
    const spot = INTERACTABLES.find((item) => item.crateId === crate.id);
    const group = new THREE.Group();
    group.position.copy(spot.position);
    group.add(box(1.35, 0.5, 1.05, ply, 0, 0.28, 0));
    group.add(box(0.05, 0.54, 1.0, plyDark, -0.66, 0.42, 0));
    group.add(box(0.05, 0.54, 1.0, plyDark, 0.66, 0.42, 0));
    group.add(box(1.28, 0.36, 0.04, plyDark, 0, 0.38, 0.52));
    group.add(box(1.28, 0.42, 0.04, plyDark, 0, 0.42, -0.52));

    const records = recordsInCrate(crate.id);
    records.forEach((record, recordIndex) => {
      const sleeve = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.32, 0.012),
        new THREE.MeshStandardMaterial({
          map: tex(sleeveCanvas(record, 256)),
          roughness: 0.36,
          metalness: 0.04,
        }),
      );
      sleeve.position.set(-0.28 + recordIndex * 0.07, 0.74, 0.02);
      sleeve.rotation.x = -0.22;
      sleeve.castShadow = true;
      group.add(sleeve);
    });
    packInstanced(group, 22, 0.7, -0.12, 1.05);

    const divider = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.14),
      new THREE.MeshStandardMaterial({ map: tex(dividerTexture(crate.short.toUpperCase())), roughness: 0.85 }),
    );
    divider.position.set(0.28, 0.96, -0.22);
    divider.rotation.x = -0.15;
    group.add(divider);

    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.18),
      new THREE.MeshStandardMaterial({ map: tex(signTexture(crate.short.toUpperCase(), '#efe2bc', '#24180f')), roughness: 0.8 }),
    );
    label.position.set(0, 0.58, 0.55);
    group.add(label);

    const sticker = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 0.24),
      new THREE.MeshStandardMaterial({ map: tex(stickerSheet()), transparent: true, roughness: 0.65 }),
    );
    sticker.position.set(0, 0.28, 0.54);
    group.add(sticker);

    group.add(box(0.62, 0.26, 0.46, cardboard, -0.22, 0.13, 0.78));
    group.add(box(0.5, 0.2, 0.4, cardboard, 0.32, 0.1, 0.82));
    scene.add(group);
    scene.add(contact(spot.position.x, spot.position.z, 1.8, 1.5, shadowMat));
  });

  const metal = metalMaps();
  const vinylTex = vinylMaps();
  const deck = new THREE.Group();
  deck.position.set(-1.85, 0, -3.55);
  deck.add(box(1.7, 0.78, 1.05, ply, 0, 0.39, 0));
  const chassis = box(1.15, 0.08, 0.92, new THREE.MeshStandardMaterial({
    map: tex(metal.map),
    roughnessMap: tex(metal.roughness, 1, 1, false),
    metalness: 0.78,
    roughness: 0.28,
  }), -0.12, 0.84, 0);
  deck.add(chassis);

  const platter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.028, 48),
    new THREE.MeshStandardMaterial({ map: tex(strobeTexture()), metalness: 0.7, roughness: 0.26 }),
  );
  platter.position.set(-0.22, 0.9, 0.02);
  deck.add(platter);

  const spin = new THREE.Group();
  spin.name = 'deckVinyl';
  spin.position.set(-0.22, 0.925, 0.02);
  const vinyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.01, 48),
    new THREE.MeshStandardMaterial({
      map: tex(vinylTex.map),
      roughnessMap: tex(vinylTex.roughness, 1, 1, false),
      metalness: 0.18,
      roughness: 0.24,
    }),
  );
  spin.add(vinyl);
  deck.add(spin);

  const strobe = new THREE.PointLight('#ff3b2f', 1.6, 0.7, 2);
  strobe.position.set(-0.52, 0.96, 0.28);
  deck.add(strobe);

  const armMat = new THREE.MeshStandardMaterial({ color: '#d5d1c8', metalness: 0.82, roughness: 0.2 });
  const tonearm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10), armMat);
  tonearm.position.set(0.16, 0.96, -0.02);
  tonearm.rotation.z = Math.PI / 2.4;
  tonearm.rotation.y = 0.5;
  deck.add(tonearm);

  const stationPhones = new THREE.Group();
  const stationBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.012, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 }),
  );
  stationBand.rotation.x = Math.PI / 2;
  stationPhones.add(stationBand);
  stationPhones.position.set(0.55, 0.9, 0.22);
  deck.add(stationPhones);

  const deckStickers = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.3),
    new THREE.MeshStandardMaterial({ map: tex(stickerSheet()), transparent: true, roughness: 0.7 }),
  );
  deckStickers.position.set(0, 0.42, 0.54);
  deck.add(deckStickers);
  scene.add(deck);
  scene.add(contact(-1.85, -3.55, 2.1, 1.5, shadowMat));

  const counter = new THREE.Group();
  counter.position.set(-1.9, 0, 3.35);
  counter.add(box(1.7, 0.95, 0.72, ply, 0, 0.48, 0));
  const till = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.22),
    new THREE.MeshStandardMaterial({ map: tex(signTexture('CHECKOUT', '#2a2118', '#f3e6c8')) }),
  );
  till.position.set(0, 1.1, 0.37);
  counter.add(till);
  scene.add(counter);
  scene.add(contact(-1.9, 3.35, 2.1, 1.2, shadowMat));

  const dustGeo = new THREE.BufferGeometry();
  const dustCount = 280;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPos[i * 3] = -2.6 + Math.random() * 3.2;
    dustPos[i * 3 + 1] = Math.random() * 2.8;
    dustPos[i * 3 + 2] = -3.5 + Math.random() * 6;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: '#ffe7c2', size: 0.02, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  scene.add(dust);

  const character = createDj();
  scene.add(character.root);
  const carry = new THREE.Group();
  character.bag.add(carry);

  const player = {
    position: new THREE.Vector3(0, 0, 4.15),
    yaw: 0,
    pitch: -0.12,
    radius: 0.3,
    facing: Math.PI,
  };

  let viewMode = 'title';
  let viewCrate = 'house';
  let phoneWear = 0;
  let phoneTarget = 0;
  let walkPhase = 0;
  let moving = false;
  const camPos = new THREE.Vector3(-0.35, 1.72, 6.4);
  const camLook = new THREE.Vector3(0, 1.35, 3.2);
  camera.position.copy(camPos);

  const keys = new Set();
  const pointer = { locked: false, dx: 0, dy: 0, orbit: false };
  let walkTarget = null;
  const touch = { x: 0, z: 0 };

  function blocked(x, z) {
    if (x < -3.15 || x > 3.15 || z < -4.55 || z > 4.55) return true;
    return COLLIDERS.some((item) => x > item.minX - player.radius && x < item.maxX + player.radius && z > item.minZ - player.radius && z < item.maxZ + player.radius);
  }

  function tryMove(nx, nz) {
    if (!blocked(nx, player.position.z)) player.position.x = nx;
    if (!blocked(player.position.x, nz)) player.position.z = nz;
  }

  function nearestInteractable() {
    let best = null;
    let bestDist = Infinity;
    for (const item of INTERACTABLES) {
      const dist = Math.hypot(player.position.x - item.position.x, player.position.z - item.position.z);
      if (dist < item.radius && dist < bestDist) {
        best = item;
        bestDist = dist;
      }
    }
    return best;
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function update(dt, exploring) {
    if (exploring) {
      const speed = 2.55;
      let mx = 0;
      let mz = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      mx += touch.x;
      mz += touch.z;

      if (keys.has('KeyQ')) player.yaw -= dt * 1.7;
      if (keys.has('KeyE') && !nearestInteractable()) player.yaw += dt * 1.7;

      const pad = navigator.getGamepads?.()[0];
      if (pad) {
        if (Math.abs(pad.axes[0]) > 0.18) mx += pad.axes[0];
        if (Math.abs(pad.axes[1]) > 0.18) mz += pad.axes[1];
        if (Math.abs(pad.axes[2]) > 0.18) player.yaw -= pad.axes[2] * dt * 1.9;
        if (Math.abs(pad.axes[3]) > 0.18) player.pitch -= pad.axes[3] * dt * 1.3;
      }

      if (pointer.dx || pointer.dy) {
        player.yaw -= pointer.dx * 0.005;
        player.pitch -= pointer.dy * 0.0035;
        pointer.dx = 0;
        pointer.dy = 0;
      }
      player.pitch = Math.max(-0.45, Math.min(0.28, player.pitch));

      moving = false;
      if (mx || mz) {
        walkTarget = null;
        const len = Math.hypot(mx, mz) || 1;
        mx /= len;
        mz /= len;
        const sin = Math.sin(player.yaw);
        const cos = Math.cos(player.yaw);
        const dx = (mx * cos + mz * sin) * speed * dt;
        const dz = (-mx * sin + mz * cos) * speed * dt;
        tryMove(player.position.x + dx, player.position.z + dz);
        player.facing = Math.atan2(dx, dz);
        moving = true;
      } else if (walkTarget) {
        const dx = walkTarget.x - player.position.x;
        const dz = walkTarget.z - player.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.12) walkTarget = null;
        else {
          player.facing = Math.atan2(dx, dz);
          tryMove(player.position.x + (dx / dist) * speed * dt, player.position.z + (dz / dist) * speed * dt);
          moving = true;
        }
      }
    } else {
      moving = false;
    }

    character.root.position.set(player.position.x, 0, player.position.z);
    character.root.rotation.y = player.facing;
    if (moving) walkPhase += dt * 8.5;
    const swing = moving ? Math.sin(walkPhase) : 0;
    character.leftLeg.rotation.x = swing * 0.62;
    character.rightLeg.rotation.x = -swing * 0.62;
    character.leftArm.rotation.x = -swing * 0.42;
    character.rightArm.rotation.x = swing * 0.28;
    character.root.position.y = moving ? Math.abs(Math.sin(walkPhase)) * 0.025 : 0;

    phoneWear += (phoneTarget - phoneWear) * (1 - Math.exp(-Math.max(0, dt) * 5.5));
    character.phones.position.set(0, 1.46 + phoneWear * 0.26, -0.02);
    character.phones.rotation.x = Math.PI / 2.15 - phoneWear * (Math.PI / 2.15 - 0.12);
    const lifting = Math.abs(phoneTarget - phoneWear) > 0.04;
    if (lifting) {
      character.leftArm.rotation.x = -1.55;
      character.rightArm.rotation.x = -1.55;
      character.leftArm.rotation.z = 0.45;
      character.rightArm.rotation.z = -0.45;
    } else {
      character.leftArm.rotation.z = 0;
      character.rightArm.rotation.z = 0;
    }
    stationPhones.visible = phoneTarget < 0.5;

    const desired = cameraGoal();
    const blend = 1 - Math.exp(-Math.max(0, dt) * 5.2);
    camPos.lerp(desired.position, blend);
    camLook.lerp(desired.look, blend);
    if (![camPos.x, camPos.y, camPos.z, camLook.x, camLook.y, camLook.z].every(Number.isFinite)) {
      camPos.copy(desired.position);
      camLook.copy(desired.look);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    const platterMesh = deck.getObjectByName('deckVinyl');
    if (platterMesh) platterMesh.rotation.y += dt * 2.6;

    const positions = dust.geometry.attributes.position;
    for (let i = 0; i < dustCount; i += 1) {
      positions.array[i * 3 + 1] += dt * 0.06;
      if (positions.array[i * 3 + 1] > 2.9) positions.array[i * 3 + 1] = 0.3;
    }
    positions.needsUpdate = true;

    renderer.render(scene, camera);
  }

  function setWalkTargetFromClick(event) {
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    if (raycaster.ray.intersectPlane(plane, hit)) walkTarget = { x: hit.x, z: hit.z };
  }

  window.addEventListener('resize', resize);

  function cameraGoal() {
    if (viewMode === 'dig') {
      const spot = INTERACTABLES.find((item) => item.crateId === viewCrate) || INTERACTABLES[0];
      return {
        position: new THREE.Vector3(spot.position.x - 0.85, 1.35, spot.position.z + 0.15),
        look: new THREE.Vector3(spot.position.x, 0.72, spot.position.z),
      };
    }
    if (viewMode === 'listen') {
      return {
        position: new THREE.Vector3(-1.85, 1.45, -2.35),
        look: new THREE.Vector3(-1.85, 0.95, -3.55),
      };
    }
    if (viewMode === 'checkout') {
      return {
        position: new THREE.Vector3(-0.7, 1.65, 2.35),
        look: new THREE.Vector3(-1.9, 1.05, 3.35),
      };
    }
    const dist = 4.05;
    const shoulder = 0.55;
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    const position = new THREE.Vector3(
      player.position.x + sin * dist + cos * shoulder,
      1.62 - player.pitch * 1.15,
      player.position.z + cos * dist - sin * shoulder,
    );
    position.x = THREE.MathUtils.clamp(position.x, -3.05, 3.05);
    position.z = THREE.MathUtils.clamp(position.z, -4.45, 4.85);
    position.y = THREE.MathUtils.clamp(position.y, 0.85, 2.55);
    return {
      position,
      look: new THREE.Vector3(player.position.x, 1.28, player.position.z),
    };
  }

  return {
    renderer,
    scene,
    camera,
    player,
    keys,
    pointer,
    touch,
    update,
    nearestInteractable,
    setWalkTargetFromClick,
    resize,
    teleport(x, z, yaw = player.yaw) {
      player.position.x = x;
      player.position.z = z;
      player.yaw = yaw;
      player.facing = yaw + Math.PI;
      walkTarget = null;
    },
    setView(mode, crateId = viewCrate) {
      viewMode = mode;
      if (crateId) viewCrate = crateId;
    },
    setHeadphones(on) {
      phoneTarget = on ? 1 : 0;
    },
    headphonesSettled() {
      return Math.abs(phoneTarget - phoneWear) < 0.04;
    },
    setCarry(ids) {
      carry.clear();
      ids.slice(0, 8).forEach((id, index) => {
        const record = RECORDS.find((item) => item.id === id);
        const sleeve = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.22, 0.01),
          new THREE.MeshStandardMaterial({ map: tex(sleeveCanvas(record, 128)), roughness: 0.4 }),
        );
        sleeve.position.set(0.02, 0.16 + index * 0.012, 0.08);
        sleeve.rotation.x = -0.2;
        carry.add(sleeve);
      });
    },
    beginWalkIn() {
      player.position.set(0, 0, 4.25);
      player.yaw = 0;
      player.facing = Math.PI;
      player.pitch = -0.08;
      walkTarget = { x: -0.15, z: 1.15 };
      camPos.set(-0.55, 1.78, 7.15);
      camLook.set(0, 1.25, 3.2);
    },
    mapState() {
      return {
        x: player.position.x,
        z: player.position.z,
        yaw: player.yaw,
        facing: player.facing,
      };
    },
  };
}

function createDj() {
  const root = new THREE.Group();
  const leatherMap = tex(leatherTexture());
  const leather = new THREE.MeshStandardMaterial({ color: '#8a4e32', roughness: 0.48, metalness: 0.04 });
  const jacketBack = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.38),
    new THREE.MeshStandardMaterial({ map: leatherMap, roughness: 0.5 }),
  );
  const denim = new THREE.MeshStandardMaterial({ color: '#2a3c58', roughness: 0.86 });
  const skin = new THREE.MeshStandardMaterial({ color: '#c99572', roughness: 0.62 });
  const hair = new THREE.MeshStandardMaterial({ color: '#1a120e', roughness: 0.72 });
  const shoe = new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.7 });
  const sole = new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 0.8 });
  const shirt = new THREE.MeshStandardMaterial({ color: '#d8cfc2', roughness: 0.75 });
  const bagMat = new THREE.MeshStandardMaterial({ map: tex(bagTexture()), roughness: 0.78 });

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.22), denim);
  hips.position.y = 0.9;
  root.add(hips);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), leather);
  torso.position.y = 1.26;
  torso.castShadow = true;
  root.add(torso);
  jacketBack.position.set(0, 1.28, -0.145);
  jacketBack.rotation.y = Math.PI;
  root.add(jacketBack);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.18), shirt);
  collar.position.set(0, 1.52, 0.02);
  root.add(collar);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 16), skin);
  head.position.y = 1.68;
  head.castShadow = true;
  root.add(head);
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hair);
  hairMesh.position.y = 1.72;
  root.add(hairMesh);

  const phones = new THREE.Group();
  const phoneMat = new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.38 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 18, Math.PI), phoneMat);
  band.rotation.z = Math.PI;
  phones.add(band);
  [-0.13, 0.13].forEach((x) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 12), phoneMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(x * 1.15, -0.02, 0);
    phones.add(cup);
  });
  phones.position.set(0, 1.46, -0.02);
  phones.rotation.x = Math.PI / 2.15;
  root.add(phones);

  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.12), bagMat);
  bag.position.set(-0.24, 1.0, -0.18);
  bag.rotation.z = 0.08;
  bag.castShadow = true;
  root.add(bag);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.03), bagMat);
  strap.position.set(-0.1, 1.32, -0.12);
  strap.rotation.z = -0.45;
  root.add(strap);

  function limb(material, w, h, d) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.y = -h / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    root.add(pivot);
    return pivot;
  }

  const leftArm = limb(leather, 0.12, 0.54, 0.12);
  leftArm.position.set(-0.3, 1.48, 0);
  const rightArm = limb(leather, 0.12, 0.54, 0.12);
  rightArm.position.set(0.3, 1.48, 0);
  const leftLeg = limb(denim, 0.15, 0.78, 0.16);
  leftLeg.position.set(-0.11, 0.84, 0);
  const rightLeg = limb(denim, 0.15, 0.78, 0.16);
  rightLeg.position.set(0.11, 0.84, 0);
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.26), shoe);
  leftShoe.position.set(0, -0.8, 0.04);
  leftLeg.add(leftShoe);
  const leftSole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.27), sole);
  leftSole.position.set(0, -0.85, 0.04);
  leftLeg.add(leftSole);
  const rightShoe = leftShoe.clone();
  const rightSole = leftSole.clone();
  rightLeg.add(rightShoe);
  rightLeg.add(rightSole);

  root.traverse((node) => {
    if (node.isMesh) node.castShadow = true;
  });

  return { root, leftArm, rightArm, leftLeg, rightLeg, bag, phones };
}
