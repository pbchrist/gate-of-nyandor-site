import * as THREE from '../vendor/three.module.js';
import { FLOORS } from './floors-data.js';
import { ART_MANIFEST } from '../config/art-manifest.js';
import {
  getAmethystTexture,
  getFloorTileTexture,
  getScrollStackTexture,
  getReliefTexture,
  getOakDoorTexture,
  getFirstEraRuneTexture,
  getGlowParticleTexture,
  loadImageTexture,
} from './textures.js';

const mapLoader = new THREE.TextureLoader();

function matAmethyst(variant = 'polished', rx = 2, ry = 1, emissive = 0x160a2a, emissiveInt = 0.22) {
  const tex = getAmethystTexture(variant).clone();
  tex.needsUpdate = true;
  tex.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: variant === 'geode' ? 0.34 : variant === 'scorched' ? 0.85 : 0.46,
    metalness: 0.18,
    emissive: new THREE.Color(emissive),
    emissiveIntensity: emissiveInt,
  });
}

function matFloor(variant = 'amethyst', rx = 4, ry = 4) {
  const tex = getFloorTileTexture(variant).clone();
  tex.needsUpdate = true;
  tex.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: variant === 'wood' ? 0.55 : 0.38,
    metalness: 0.15,
  });
}

const matGold = new THREE.MeshStandardMaterial({
  color: 0xe6be68,
  roughness: 0.32,
  metalness: 0.78,
  emissive: 0x3a2608,
  emissiveIntensity: 0.25,
});

const matDarkStone = new THREE.MeshStandardMaterial({
  color: 0x1e1530,
  roughness: 0.72,
  metalness: 0.12,
});

const matWood = new THREE.MeshStandardMaterial({
  color: 0x3f2416,
  roughness: 0.62,
  metalness: 0.08,
});

const matRobe = new THREE.MeshStandardMaterial({
  color: 0x381961,
  roughness: 0.82,
  metalness: 0.06,
});

function tagInteractive(mesh, info) {
  mesh.userData.interactive = info;
  return mesh;
}

function addLight(group, color, intensity, distance, x, y, z) {
  const l = new THREE.PointLight(color, intensity, distance, 1.5);
  l.position.set(x, y, z);
  group.add(l);
  return l;
}

function addWall(group, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function addPillar(group, x, z, h, r = 0.52, variant = 'polished') {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.88, r, h, 8),
    matAmethyst(variant, 1, 2, 0x200e3d, 0.26)
  );
  shaft.position.y = h / 2;
  g.add(shaft);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.35, 0.36, 8), matGold);
  base.position.y = 0.18;
  g.add(base);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.3, r * 0.95, 0.38, 8), matGold);
  cap.position.y = h - 0.19;
  g.add(cap);
  g.position.set(x, 0, z);
  group.add(g);
  return g;
}

function addInvertedClawBrazier(group, anims, x, y, z, scale = 1) {
  const g = new THREE.Group();
  // Suspension chain
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3 * scale, 6), matGold);
  chain.position.y = 0.65 * scale;
  g.add(chain);
  // Inverted claw prongs curving downward around hovering fire-orb (DP p.88)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08 * scale, 0.82 * scale, 5), matGold);
    claw.position.set(Math.cos(a) * 0.28 * scale, -0.18 * scale, Math.sin(a) * 0.28 * scale);
    claw.rotation.z = Math.cos(a) * 0.42;
    claw.rotation.x = -Math.sin(a) * 0.42;
    claw.rotation.y = a;
    claw.scale.y = -1;
    g.add(claw);
  }
  // Hovering infusible fire-orb
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xffd088,
    emissive: 0xff8a2b,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 16, 12), orbMat);
  orb.position.y = -0.32 * scale;
  g.add(orb);

  // Halo glow
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.42 * scale, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xff9f45, transparent: true, opacity: 0.22 })
  );
  halo.position.y = -0.32 * scale;
  g.add(halo);

  g.position.set(x, y, z);
  group.add(g);

  const phase = (x * 0.37 + z * 0.23);
  anims.push((t) => {
    const pulse = 0.85 + Math.sin(t * 1.4 + phase) * 0.18;
    orb.position.y = (-0.32 + Math.sin(t * 1.8 + phase) * 0.04) * scale;
    halo.position.y = orb.position.y;
    orbMat.emissiveIntensity = 1.9 * pulse;
    halo.scale.setScalar(0.95 + Math.sin(t * 1.4 + phase) * 0.12);
  });
  return g;
}

function addWallSconce(group, anims, x, y, z, color = 0xffa64d) {
  const g = new THREE.Group();
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), matGold);
  g.add(bracket);
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: color,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), orbMat);
  orb.position.y = 0.24;
  g.add(orb);
  g.position.set(x, y, z);
  group.add(g);
  const phase = x + z;
  anims.push((t) => {
    orb.rotation.y = t * 0.8 + phase;
    orb.position.y = 0.24 + Math.sin(t * 2.1 + phase) * 0.03;
    orbMat.emissiveIntensity = 1.7 + Math.sin(t * 2.4 + phase) * 0.35;
  });
}

function addGeodeSpiralStair(group, anims, x, z, dir, targetFloorId, label, style = 'geode') {
  const g = new THREE.Group();
  const isDown = dir === 'down';
  const rOuter = 2.05;
  const wellH = 3.8;

  // Curved amethyst stairwell enclosure (half-open arch facing room)
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.42, wellH, 8),
    matAmethyst(style === 'polished' ? 'polished' : 'geode', 1, 2, 0x2e155c, 0.32)
  );
  col.position.y = wellH / 2;
  g.add(col);

  // Spiraling steps
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 1.85 * (isDown ? 1 : -1);
    const sy = isDown ? (0.08 - i * 0.16) : (0.14 + i * 0.24);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.16, 0.52),
      matAmethyst(style === 'polished' ? 'polished' : 'geode', 1, 1, 0x311863, 0.24)
    );
    step.position.set(Math.cos(a) * 1.05, sy, Math.sin(a) * 1.05);
    step.rotation.y = -a;
    g.add(step);
  }

  // Carved amethyst arch frame over stair entry
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.3, 0.55), matAmethyst('geode', 1, 2));
  archLeft.position.set(-1.35, 1.65, 1.45);
  g.add(archLeft);
  const archRight = archLeft.clone();
  archRight.position.x = 1.35;
  g.add(archRight);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.65), matGold);
  lintel.position.set(0, 3.45, 1.45);
  g.add(lintel);

  // Glowing floating infusible sconce (amber for geode Archives, warm orange for Pyromantic B5->B6, violet-gold for upper)
  const sconceColor = style === 'pyro' ? 0xff6b26 : style === 'polished' ? 0xc08cff : 0xffaa44;
  const light = new THREE.PointLight(sconceColor, 4.5, 10, 1.6);
  light.position.set(0, 2.35, 1.0);
  g.add(light);

  // Floating directional glyph crystal
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: sconceColor,
      emissiveIntensity: 1.9,
      roughness: 0.1,
    })
  );
  crystal.position.set(0, 2.25, 1.55);
  g.add(crystal);

  anims.push((t) => {
    crystal.rotation.y = t * 1.1;
    crystal.position.y = 2.25 + Math.sin(t * 2.2) * 0.1;
  });

  // Generous clickable portal hitbox
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.6, 3.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(0, 1.8, 0.3);
  tagInteractive(hitbox, {
    type: 'portal',
    targetFloor: targetFloorId,
    label,
    direction: dir,
  });
  g.add(hitbox);

  g.position.set(x, 0, z);
  group.add(g);
  return g;
}

function addReliefPanel(group, x, y, z, rotY, w, h, reliefType, lore) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.18), matGold);
  g.add(frame);
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: getReliefTexture(reliefType),
      roughness: 0.42,
      metalness: 0.35,
      emissive: 0x26143d,
      emissiveIntensity: 0.35,
    })
  );
  art.position.z = 0.1;
  tagInteractive(art, { type: 'lore', ...lore });
  g.add(art);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  group.add(g);
  return g;
}

function addScrollStackUnit(group, x, z, rotY, w, h, d, kind, lore) {
  const g = new THREE.Group();
  const tex = getScrollStackTexture(kind).clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(1, Math.round(w / 2.2)), Math.max(1, Math.round(h / 3.2)));
  const frontMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const sideMat = matAmethyst('ancient', 1, 2);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat]
  );
  mesh.position.y = h / 2;
  if (lore) tagInteractive(mesh, { type: 'lore', ...lore });
  g.add(mesh);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  group.add(g);
  return g;
}

function addCyclopeanGuardian(group, anims, x, y, z, side = 1) {
  const g = new THREE.Group();
  const stone = matAmethyst('exterior', 1, 2, 0x2a1454, 0.25);

  // Pedestal plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 2.8), stone);
  plinth.position.y = 0.65;
  g.add(plinth);

  // Seated colossal feline torso
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.15, 2.8, 7), stone);
  body.position.set(0, 2.7, -0.15);
  g.add(body);

  // Head
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 0), stone);
  head.position.set(0, 4.45, 0.15);
  g.add(head);

  // Pointed cat ears
  [-0.48, 0.48].forEach(ex => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 4), stone);
    ear.position.set(ex, 5.25, 0.08);
    ear.rotation.z = -ex * 0.22;
    g.add(ear);
  });

  // Single cyclopean glowing eye scrutinizing the threshold (DP p.86)
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xffdf8e,
    emissive: 0xffaa38,
    emissiveIntensity: 2.3,
    roughness: 0.1,
  });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), eyeMat);
  eye.scale.set(1.25, 0.82, 0.55);
  eye.position.set(0, 4.48, 0.88);
  g.add(eye);

  // Massive raised paw hovering like a suspended balcony over the threshold (DP p.87)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 2.2), stone);
  arm.position.set(-side * 0.55, 3.65, 1.15);
  arm.rotation.y = side * 0.25;
  g.add(arm);
  const paw = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 1.05), stone);
  paw.position.set(-side * 0.85, 3.6, 2.15);
  g.add(paw);

  anims.push((t) => {
    eyeMat.emissiveIntensity = 1.85 + Math.sin(t * 1.3 + side) * 0.45;
  });

  tagInteractive(body, {
    type: 'lore',
    title: 'Cyclopean Door Guardians',
    cite: 'The Divergent Path, pp. 86–87; The Furbidden Voyd, p. 204',
    text: 'Colossal one-eyed cat statues hewn from the same dark-veined amethyst as the ziggurat itself. Each keeps one eye open and one massive paw raised like a suspended balcony over the threshold, scrutinizing every cat who crosses.',
  });

  g.position.set(x, y, z);
  group.add(g);
  return g;
}

function addRobedSentry(group, x, z, rotY) {
  const g = new THREE.Group();
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.05, 8), matRobe);
  cloak.position.y = 1.02;
  g.add(cloak);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), matRobe);
  hood.position.y = 2.02;
  g.add(hood);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 6, 12), matGold);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 1.75;
  g.add(trim);
  tagInteractive(cloak, {
    type: 'lore',
    title: 'Silent Vault Archivists',
    cite: 'The Divergent Path, p. 169; The Furbidden Voyd, p. 160',
    text: 'Two silent purple-robed archivists stand vigil beside the heavy double oak doors of the Vault—guarded fifteen/nine beneath the Nekonomicon. Only Senior Archivist K’aelen’s key and the Guild Guardian’s silk-bootied tread normally pass.',
  });
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  group.add(g);
}

function addFloatingMotes(group, anims, radius, height, color = 0xc59aff, count = 110) {
  const pos = new Float32Array(count * 3);
  const baseY = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.4 + Math.random() * (height - 0.8);
    pos[i * 3 + 2] = Math.sin(a) * r;
    baseY[i] = pos[i * 3 + 1];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color,
    map: getGlowParticleTexture(),
    size: 0.24,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  group.add(pts);

  anims.push((t) => {
    const p = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      p[i * 3 + 1] = baseY[i] + Math.sin(t * 0.7 + i) * 0.28;
    }
    geo.attributes.position.needsUpdate = true;
    pts.rotation.y = t * 0.025;
  });
}

function buildSkyAndLandscape(group, anims, floorYOffset = 0, isApex = false) {
  // Twilight Nyandor sky dome with Three Suns (Sauriat, Megolon, Nartai)
  const skyGeo = new THREE.SphereGeometry(190, 24, 16);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512; skyCanvas.height = 256;
  const sctx = skyCanvas.getContext('2d');
  const sg = sctx.createLinearGradient(0, 0, 0, 256);
  sg.addColorStop(0, '#09071a');
  sg.addColorStop(0.42, '#1f1542');
  sg.addColorStop(0.72, '#4a2b61');
  sg.addColorStop(0.88, '#9e6256');
  sg.addColorStop(1, '#26142e');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 512, 256);
  // Stars
  for (let i = 0; i < 160; i++) {
    sctx.fillStyle = `rgba(255, 240, 215, ${0.3 + Math.random() * 0.7})`;
    sctx.fillRect(Math.random() * 512, Math.random() * 145, 1.5, 1.5);
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }));
  group.add(sky);

  // Three Suns: Sauriat (overhead-south), Megolon & Nartai (horizon flanks)
  const sunPositions = [
    { pos: [0, 62, 125], r: 7.5, col: 0xffe4a8 },
    { pos: [-92, 24, 98], r: 5.2, col: 0xffb36b },
    { pos: [96, 20, 90], r: 4.8, col: 0xf4a8ff },
  ];
  sunPositions.forEach(s => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(s.r, 16, 12),
      new THREE.MeshBasicMaterial({ color: s.col })
    );
    m.position.set(s.pos[0], s.pos[1] - floorYOffset, s.pos[2]);
    group.add(m);
  });

  // Towering Mount Sylvest to the North (-Z)
  const mt = new THREE.Mesh(
    new THREE.ConeGeometry(72, 118, 7),
    new THREE.MeshStandardMaterial({ color: 0x1e1830, roughness: 0.92, flatShading: true })
  );
  mt.position.set(8, 36 - floorYOffset, -98);
  group.add(mt);

  // Golden Stairway ribbon glinting up Mount Sylvest's south face (FV p.44)
  const stairRibbon = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 56, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xf3cc76, emissive: 0x9b6e1d, emissiveIntensity: 0.65 })
  );
  stairRibbon.position.set(-14, 16 - floorYOffset, -68);
  stairRibbon.rotation.x = 0.56;
  stairRibbon.rotation.z = 0.14;
  tagInteractive(stairRibbon, {
    type: 'lore',
    title: 'The Golden Stairway',
    cite: 'The Furbidden Voyd, p. 44',
    text: 'Seven thousand steps carved like a jagged golden ribbon into the south face of Mount Sylvest behind the Templu. Initiates climb it on all fours toward the Proving Ground; a bell rings every ninth step, and every riser is scored with First Era claw marks.',
  });
  group.add(stairRibbon);

  // Tiered Faelspire cityscape to the South & East (+Z / +X)
  const cityGroup = new THREE.Group();
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x1a132c, roughness: 0.85 });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0x4b2a7d, emissive: 0x261247, emissiveIntensity: 0.45 });
  for (let i = 0; i < 65; i++) {
    const a = (Math.random() * 1.15 - 0.15) * Math.PI; // South/East arc
    const dist = (isApex ? 30 : 38) + Math.random() * 68;
    const bw = 2.5 + Math.random() * 5;
    const bh = 3 + Math.random() * 14;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), i % 6 === 0 ? spireMat : cityMat);
    b.position.set(Math.cos(a) * dist, bh / 2 - 26 - floorYOffset, Math.sin(a) * dist);
    cityGroup.add(b);
  }
  // Glowing violet Centerline vein through Faelspire
  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 85),
    new THREE.MeshBasicMaterial({ color: 0x9c62ff, transparent: true, opacity: 0.42 })
  );
  street.rotation.x = -Math.PI / 2;
  street.rotation.z = -0.22;
  street.position.set(16, -24.5 - floorYOffset, 62);
  cityGroup.add(street);
  group.add(cityGroup);

  // Endless Forest Primeval to the West (-X / +Z)
  const forestMat = new THREE.MeshStandardMaterial({ color: 0x10241b, roughness: 0.95, flatShading: true });
  for (let i = 0; i < 42; i++) {
    const tx = -36 - Math.random() * 75;
    const tz = -20 + Math.random() * 95;
    const h = 7 + Math.random() * 11;
    const tree = new THREE.Mesh(new THREE.ConeGeometry(4.2, h, 5), forestMat);
    tree.position.set(tx, h / 2 - 26 - floorYOffset, tz);
    group.add(tree);
  }

  // Subtle ambient twilight directional sun
  const dirLight = new THREE.DirectionalLight(0xffcf96, 1.35);
  dirLight.position.set(-40, 55, 65);
  group.add(dirLight);
}

// =========================================================================
// BUILD INDIVIDUAL FLOOR SCENE
// =========================================================================
export function buildFloorScene(floorId) {
  const group = new THREE.Group();
  const anims = [];
  const walkBounds = []; // Array of { minX, maxX, minZ, maxZ } or { cx, cz, r }
  let spawn = { x: 0, y: 1.65, z: 8, yaw: 0 };

  const addWalkRect = (w, d, cx, cz, y = 0, variant = 'amethyst', rx = 4, ry = 4) => {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), matFloor(variant, rx, ry));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, y, cz);
    floor.userData.walkable = true;
    floor.userData.walkY = y;
    group.add(floor);
    walkBounds.push({ type: 'rect', minX: cx - w / 2 + 0.85, maxX: cx + w / 2 - 0.85, minZ: cz - d / 2 + 0.85, maxZ: cz + d / 2 - 0.85, y });
    return floor;
  };

  const addWalkCircle = (r, cx, cz, y = 0, variant = 'amethyst') => {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 36), matFloor(variant, 4, 4));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, y, cz);
    floor.userData.walkable = true;
    floor.userData.walkY = y;
    group.add(floor);
    walkBounds.push({ type: 'circle', cx, cz, r: r - 1.0, y });
    return floor;
  };

  // Base soft ambient light
  group.add(new THREE.AmbientLight(0x4b3578, floorId === 'B6' ? 0.65 : 0.95));
  group.add(new THREE.HemisphereLight(0x8a64d6, 0x1a0e2e, 0.72));

  // -----------------------------------------------------------------------
  // EXTERIOR THRESHOLD & CYCLOPEAN DOOR GUARDIANS
  // -----------------------------------------------------------------------
  if (floorId === 'EXT') {
    buildSkyAndLandscape(group, anims, 0, false);
    spawn = { x: 0, y: 1.65, z: 19.5, yaw: 0 };

    // Courtyard & broad approach steps climbing toward the massive ziggurat
    addWalkRect(22, 16, 0, 14, 0, 'amethyst', 6, 4);
    const stepMat = matAmethyst('exterior', 3, 1);
    for (let s = 0; s < 8; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.34, 1.15), stepMat);
      st.position.set(0, s * 0.34 + 0.17, 5.5 - s * 0.92);
      st.userData.walkable = true;
      st.userData.walkY = (s + 1) * 0.34;
      group.add(st);
    }
    // Upper threshold terrace right between the Guardians
    addWalkRect(12, 5.5, 0, -3.5, 2.72, 'amethyst', 3, 2);
    walkBounds.push({ type: 'rect', minX: -4.6, maxX: 4.6, minZ: -5.5, maxZ: 7.0, y: 1.4, ramp: { zStart: 6.0, zEnd: -1.6, yStart: 0, yEnd: 2.72 } });

    // Colossal stepped amethyst ziggurat facade rising 6 tiers into the twilight sky!
    const tierSizes = [36, 30, 24, 19, 14.5, 10.5, 7.2];
    let curY = 0;
    tierSizes.forEach((sz, idx) => {
      const th = idx === 0 ? 5.6 : 4.2;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(sz, th, sz),
        matAmethyst('exterior', Math.max(2, Math.round(sz / 6)), 1, 0x2a1454, 0.24)
      );
      tier.position.set(0, curY + th / 2, -6 - sz / 2);
      group.add(tier);
      curY += th;
    });
    // Glowing golden-violet core pulse on the upper facade (matches official painting!)
    const coreGlow = new THREE.PointLight(0xffb95e, 14, 28, 1.3);
    coreGlow.position.set(0, 12.5, -5.2);
    group.add(coreGlow);

    // Two Cyclopean Amethyst Door Guardians flanking the threshold (DP pp.86-87)
    addCyclopeanGuardian(group, anims, -4.4, 2.72, -1.6, -1);
    addCyclopeanGuardian(group, anims, 4.4, 2.72, -1.6, 1);

    // Massive Double Amethyst Doors with Brass Rings -> Enter Floor One!
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.2, 1.2), matGold);
    doorFrame.position.set(0, 5.8, -6.1);
    group.add(doorFrame);
    const doors = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 5.6, 1.35),
      new THREE.MeshStandardMaterial({ map: getOakDoorTexture(), color: 0x8e6ec2, roughness: 0.42, metalness: 0.35 })
    );
    doors.position.set(0, 5.5, -6.05);
    tagInteractive(doors, {
      type: 'portal',
      targetFloor: 'F1',
      label: 'Enter Aard Voreath Templu → Floor 1 · The Great Training Hall',
      direction: 'enter',
    });
    group.add(doors);

    const doorLight = new THREE.PointLight(0xd99aff, 6, 16);
    doorLight.position.set(0, 5.5, -4.0);
    group.add(doorLight);
    addFloatingMotes(group, anims, 18, 12, 0xd4a8ff, 90);
  }

  // -----------------------------------------------------------------------
  // FLOOR 1 — THE GREAT TRAINING HALL & EAST WING REFECTORY
  // -----------------------------------------------------------------------
  else if (floorId === 'F1') {
    spawn = { x: 0, y: 1.65, z: 12.2, yaw: 0 };
    const W = 28, D = 28, H = 8.6;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 7, 7);

    const wallMat = matAmethyst('polished', 5, 2, 0x1b0d38, 0.22);
    // North, South, West walls
    addWall(group, W, H, 0.7, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.7, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.7, H, D, -W / 2, H / 2, 0, wallMat);
    // East wall split with wide arched opening into the East Wing Refectory (DP p.120)
    addWall(group, 0.7, H, 10, W / 2, H / 2, -9, wallMat);
    addWall(group, 0.7, H, 10, W / 2, H / 2, 9, wallMat);
    addWall(group, 0.7, H - 4.4, 8, W / 2, 4.4 + (H - 4.4) / 2, 0, wallMat);

    // Ceiling
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 5, 5));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = H;
    group.add(ceil);

    // Soaring colonnade pillars
    [-9.5, 9.5].forEach(px => {
      [-8.5, 0, 8.5].forEach(pz => addPillar(group, px, pz, H, 0.65, 'polished'));
    });

    // Hanging inverted-claw braziers with pulsing infusible fire-orbs (DP p.88)
    const brazierCoords = [[-6, -6], [6, -6], [-6, 6], [6, 6], [0, 0]];
    brazierCoords.forEach(([bx, bz]) => {
      addInvertedClawBrazier(group, anims, bx, H - 1.4, bz, 1.25);
      const pl = new THREE.PointLight(0xffa447, 7.5, 20, 1.5);
      pl.position.set(bx, H - 2.2, bz);
      group.add(pl);
    });

    // Central raised stone dais ringed in firelight (DP p.89)
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.9, 0.55, 8), matAmethyst('polished', 2, 1));
    dais.position.set(0, 0.275, -1.5);
    tagInteractive(dais, {
      type: 'lore',
      title: 'The Great Hall Dais',
      cite: 'The Divergent Path, pp. 89–91',
      text: 'Ringed in firelight at the heart of the ground-floor training hall. Here Councilmembers L’Friari Firetooth, U’tara Bushymane, and M’okto Spottedlegs welcome new Initiates into the four pillars: Vigilance, Restraint, Stewardship, and Silence.',
    });
    group.add(dais);
    const daisRim = new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.09, 8, 32), matGold);
    daisRim.rotation.x = Math.PI / 2;
    daisRim.position.set(0, 0.56, -1.5);
    group.add(daisRim);

    // Floating amethyst infusible dodecahedron + cooled obsidian shards (Sory'n's affinity test, DP pp.99-100)
    const dodec = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: 0xba7aff, emissive: 0x7b33d6, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.2 })
    );
    dodec.position.set(-5.2, 1.55, 2.2);
    tagInteractive(dodec, {
      type: 'lore',
      title: 'Infusible Amethyst Dodecahedron & Obsidian Shards',
      cite: 'The Divergent Path, pp. 96–100',
      text: 'Practice gnotic wells used by Senior Instructor Syrass to reveal elemental affinities. During Sory’n of Tol’s affinity test, one dodecahedron liquefied like heated glass and exploded a ceiling brazier into a shower of cooled obsidian shards.',
    });
    group.add(dodec);
    anims.push((t) => {
      dodec.rotation.y = t * 0.7;
      dodec.rotation.x = t * 0.4;
      dodec.position.y = 1.55 + Math.sin(t * 2.0) * 0.15;
    });

    // Three colossal gold-leaf carved friezes lining the upper walls (DP p.88)
    addReliefPanel(group, -W / 2 + 0.45, 5.2, -5.5, Math.PI / 2, 7.6, 3.4, 'illumination', {
      title: 'Frieze I · The Illumination of the First Magicians',
      cite: 'The Divergent Path, p. 88',
      text: 'Nine figures stand in a ring, paws upraised beneath Leoran the Creator—an enormous celestial cat parting the clouds. Light streams from His breath, igniting the cat-scratch First Era glyphs etched into the ground.',
    });
    addReliefPanel(group, -W / 2 + 0.45, 5.2, 5.5, Math.PI / 2, 7.6, 3.4, 'binding', {
      title: 'Frieze II · The Binding of Crown and Guild',
      cite: 'The Divergent Path, p. 88',
      text: 'A king and an archmagus stand side by side on a raised dais, each pressing a paw to a crystal orb as a corona of Voreath-energy spirals outward over kits, tradescats, dockworkers, fishercats, and scribes.',
    });
    addReliefPanel(group, W / 2 - 0.45, 5.2, -8.5, -Math.PI / 2, 7.6, 3.4, 'pact', {
      title: 'Frieze III · The Pact of the Nine',
      cite: 'The Divergent Path, p. 88 & p. 120',
      text: 'Nine mages from across Nyandor stand in a circle beneath a rifted sky, tails braided in a closed loop around a jagged hovering Voreath glyph—ordinary cats, mortal and afraid, choosing to bear an epic responsibility. Beside its tapestry lies the passage to the East Wing Refectory.',
    });

    // === ATTACHED WALKABLE EAST WING REFECTORY (DP p.120) ===
    const refX = 22.5, refW = 16, refD = 14, refH = 5.6;
    addWalkRect(refW, refD, refX, 0, 0, 'amethyst', 4, 3);
    // Bridge floor connecting Main Hall to Refectory
    addWalkRect(4, 6.8, 14.5, 0, 0, 'amethyst', 1, 2);
    const refWall = matAmethyst('ancient', 3, 2);
    addWall(group, refW, refH, 0.6, refX, refH / 2, -refD / 2, refWall);
    addWall(group, refW, refH, 0.6, refX, refH / 2, refD / 2, refWall);
    addWall(group, 0.6, refH, refD, refX + refW / 2, refH / 2, 0, refWall);
    const refCeil = new THREE.Mesh(new THREE.PlaneGeometry(refW, refD), matAmethyst('ancient', 3, 3));
    refCeil.rotation.x = Math.PI / 2;
    refCeil.position.set(refX, refH, 0);
    group.add(refCeil);

    // Long polished dining benches & tables
    [-3.4, 3.4].forEach(tz => {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.82, 1.35), matWood);
      tbl.position.set(refX - 1.2, 0.41, tz);
      tagInteractive(tbl, {
        type: 'lore',
        title: 'East Wing Refectory Tables',
        cite: 'The Divergent Path, p. 120',
        text: 'A windowless chamber in the Templu’s east wing, lit by Voreathic baubles in iron sconces. Long wooden benches polished by generations of purple robes, where stewards serve pressed fish, wilted greens, and “pre-disappointed” Templu root pucks.',
      });
      group.add(tbl);
    });
    // Raised senior instructors' platform + Ascension Fresco (DP p.120)
    const refDais = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 11.5), matAmethyst('polished', 1, 3));
    refDais.position.set(refX + 5.6, 0.225, 0);
    group.add(refDais);
    addReliefPanel(group, refX + refW / 2 - 0.4, 3.1, 0, -Math.PI / 2, 8.6, 3.5, 'ascension', {
      title: 'The Ascension Fresco',
      cite: 'The Divergent Path, p. 120',
      text: 'Hung above the senior instructors’ raised platform in the Refectory: Leoran’s paw stretched skyward, fur like fire, Voreath swirling in fractal ribbons around him and shedding First Era script.',
    });
    const refLight = new THREE.PointLight(0xffb05c, 6.5, 18, 1.5);
    refLight.position.set(refX, 4.4, 0);
    group.add(refLight);
    addWallSconce(group, anims, refX - 4, 3.2, -refD / 2 + 0.4, 0xffaa44);
    addWallSconce(group, anims, refX + 3, 3.2, -refD / 2 + 0.4, 0xffaa44);
    addWallSconce(group, anims, refX - 4, 3.2, refD / 2 - 0.4, 0xffaa44);
    addWallSconce(group, anims, refX + 3, 3.2, refD / 2 - 0.4, 0xffaa44);

    // Heavy Stone Door at far North End -> Descending Spiral Stair to B1 Archives (DP p.91, 169)
    addGeodeSpiralStair(group, anims, 0, -11.6, 'down', 'B1', '▼ Descend Spiral Geode Stair to B1 · Archivist K’aelen’s Desk', 'geode');

    // Polished Amethyst Staircase (North-West corner) -> Ascend to F2 Discipline Chambers (DP p.172, 363)
    addGeodeSpiralStair(group, anims, -10.6, -10.8, 'up', 'F2', '▲ Ascend Polished Amethyst Stair to F2 · Discipline Chambers', 'polished');

    // South Entrance Double Doors -> Step outside to Threshold & Cyclopean Guardians
    const exitDoor = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 5.2, 0.5),
      new THREE.MeshStandardMaterial({ map: getOakDoorTexture(), color: 0x8e6ec2, roughness: 0.45 })
    );
    exitDoor.position.set(0, 2.6, D / 2 - 0.45);
    tagInteractive(exitDoor, {
      type: 'portal',
      targetFloor: 'EXT',
      label: 'Step Outside → Threshold & Cyclopean Door Guardians',
      direction: 'out',
    });
    group.add(exitDoor);

    addFloatingMotes(group, anims, 14, H, 0xe8c47a, 120);
  }

  // -----------------------------------------------------------------------
  // FLOOR 2 — ELEMENTAL DISCIPLINE CHAMBERS & ARCHMAGE PORTRAIT HALL
  // -----------------------------------------------------------------------
  else if (floorId === 'F2') {
    spawn = { x: 0, y: 1.65, z: 9.5, yaw: 0 };
    const W = 24, D = 24, H = 6.2;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 6, 6);
    const wallMat = matAmethyst('polished', 4, 2);
    addWall(group, W, H, 0.6, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.6, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.6, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.6, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 4, 4));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Partial bay dividers forming the 4 elemental corner training bays
    addWall(group, 6.2, H, 0.45, -8.8, H / 2, 0, matAmethyst('scorched', 2, 2));
    addWall(group, 6.2, H, 0.45, 8.8, H / 2, 0, wallMat);
    addPillar(group, -4.6, -4.6, H, 0.48);
    addPillar(group, 4.6, -4.6, H, 0.48);
    addPillar(group, -4.6, 4.6, H, 0.48);
    addPillar(group, 4.6, 4.6, H, 0.48);

    // Portrait Hall lining central corridor (DP p.172: former Archmages in purple & gold)
    [-3.2, 3.2].forEach((pz, i) => {
      addReliefPanel(group, -4.1, 2.7, pz, Math.PI / 2, 1.9, 2.4, 'portrait', {
        title: i === 0 ? 'Portrait of a Former Archmage' : 'Hall of Former Archmages',
        cite: 'The Divergent Path, p. 172',
        text: 'A side hall lined with doors and solemn portraits of former Archmages in Nyandorian purple and gold-trimmed robes, their faces set in withering solemnity.',
      });
    });

    // BAY 1 (NW): Pyromancy Corner Chamber — blackened amethyst walls (DP p.119)
    addWall(group, 9.5, H, 0.5, -7.2, H / 2, -D / 2 + 0.35, matAmethyst('scorched', 3, 2, 0x240b06, 0.25));
    const pyroOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xff5a1f, emissiveIntensity: 2.8 })
    );
    pyroOrb.position.set(-8.2, 1.7, -6.5);
    tagInteractive(pyroOrb, {
      type: 'lore',
      title: 'Pyromancy Chamber (Blackened Amethyst)',
      cite: 'The Divergent Path, p. 119',
      text: 'A corner chamber whose amethyst walls are blackened from centuries of Pyromancy. “We do not seek a wildfire. We seek the compressed heart of a star, a pinpoint of impossible heat that can turn steel to slag.”',
    });
    group.add(pyroOrb);
    const pyroLight = new THREE.PointLight(0xff6a24, 9, 15);
    pyroLight.position.set(-8.2, 2.4, -6.5);
    group.add(pyroLight);
    anims.push((t) => {
      pyroOrb.scale.setScalar(0.92 + Math.sin(t * 4.2) * 0.12);
    });

    // BAY 2 (NE): Hydromancy Bay — Chartru'el's brass basin & coiling water arc (DP p.172)
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.15, 0.72, 16), matGold);
    basin.position.set(8.2, 0.36, -6.5);
    tagInteractive(basin, {
      type: 'lore',
      title: 'Hydromancy Brass Basin',
      cite: 'The Divergent Path, p. 172',
      text: 'Inside this open training bay, Chartru’el Duskyfur stands heel-hock deep in water before a gleaming brass basin, pulling a coiling stream of liquid light arcing toward the ceiling.',
    });
    group.add(basin);
    const waterArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.13, 10, 28, Math.PI * 1.45),
      new THREE.MeshStandardMaterial({ color: 0x6ecbff, emissive: 0x298cff, emissiveIntensity: 1.5, transparent: true, opacity: 0.85, roughness: 0.08 })
    );
    waterArc.position.set(8.2, 2.1, -6.5);
    group.add(waterArc);
    const hydroLight = new THREE.PointLight(0x52b6ff, 8, 15);
    hydroLight.position.set(8.2, 2.5, -6.5);
    group.add(hydroLight);
    anims.push((t) => {
      waterArc.rotation.y = t * 1.6;
      waterArc.rotation.z = Math.sin(t * 1.2) * 0.35;
    });

    // BAY 3 (SE): Nyandimancy Forge Bay — Leba's blacksteel block & cracked hammer (DP p.172)
    const anvil = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.05, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x181924, metalness: 0.88, roughness: 0.25, emissive: 0x3b2a10, emissiveIntensity: 0.4 })
    );
    anvil.position.set(8.2, 0.52, 6.2);
    tagInteractive(anvil, {
      type: 'lore',
      title: 'Nyandimancy Blacksteel Block & Cracked Hammer',
      cite: 'The Divergent Path, p. 172',
      text: 'In this earthen bay, Leba Whitebelly hovers over a heavy block of blacksteel and a cracked hammer, guiding glimmers of Nyandimantic energy deep into its haft.',
    });
    group.add(anvil);
    const nyandLight = new THREE.PointLight(0xe5b85c, 7, 14);
    nyandLight.position.set(8.2, 2.4, 6.2);
    group.add(nyandLight);

    // BAY 4 (SW): Aeromancy & Lecture Dais (hardwood patch + instructor dais, FV p.43)
    const woodPatch = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), matFloor('wood', 3, 3));
    woodPatch.rotation.x = -Math.PI / 2;
    woodPatch.position.set(-8.0, 0.02, 6.2);
    woodPatch.userData.walkable = true;
    woodPatch.userData.walkY = 0.02;
    group.add(woodPatch);
    const dais = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.8), matWood);
    dais.position.set(-9.5, 0.25, 6.2);
    tagInteractive(dais, {
      type: 'lore',
      title: 'Aeromancy & Lecture Classroom',
      cite: 'The Furbidden Voyd, pp. 26, 43',
      text: 'Polished hardwood floorboards beneath violet-tinted windows, where Professor Axmar lectures from his raised dais and initiates bend air currents without shattering nearby flames.',
    });
    group.add(dais);
    const aeroLight = new THREE.PointLight(0xb8d9ff, 6.5, 14);
    aeroLight.position.set(-8.0, 3.2, 6.2);
    group.add(aeroLight);

    addInvertedClawBrazier(group, anims, 0, H - 1.2, 0, 1.0);
    addLight(group, 0xffb45c, 7, 18, 0, H - 2.0, 0);

    addGeodeSpiralStair(group, anims, -1.8, -9.8, 'down', 'F1', '▼ Descend Amethyst Stair to F1 · The Great Training Hall', 'polished');
    addGeodeSpiralStair(group, anims, 2.6, -9.8, 'up', 'F3', '▲ Ascend Amethyst Stair to F3 · Gallery of Ancient Battles', 'polished');
    addFloatingMotes(group, anims, 12, H, 0xd9b3ff, 95);
  }

  // -----------------------------------------------------------------------
  // FLOOR 3 — GALLERY OF ANCIENT BATTLES & FORGOTTEN ARCHMAGES
  // -----------------------------------------------------------------------
  else if (floorId === 'F3') {
    spawn = { x: 0, y: 1.65, z: 8.4, yaw: 0 };
    const W = 21, D = 21, H = 6.0;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 5, 5);
    const wallMat = matAmethyst('polished', 4, 2);
    addWall(group, W, H, 0.6, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.6, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.6, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.6, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 4, 4));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Central gallery colonnade
    [-5.8, 5.8].forEach(px => [-4.5, 4.5].forEach(pz => addPillar(group, px, pz, H, 0.5)));

    // Friezes of ancient battles & tapestries of forgotten Archmages (DP p.363)
    addReliefPanel(group, -W / 2 + 0.45, 3.1, -3.5, Math.PI / 2, 6.2, 3.0, 'battles', {
      title: 'Friezes of Ancient Battles',
      cite: 'The Divergent Path, p. 363',
      text: 'As the Forest Primeval came undone, an acolyte bounded down these polished amethyst stairs past friezes of ancient battles and tapestries of forgotten Archmages—reduced in panic to smears of violet and gold.',
    });
    addReliefPanel(group, W / 2 - 0.45, 3.1, -3.5, -Math.PI / 2, 6.2, 3.0, 'pact', {
      title: 'Tapestries of the Early Guild',
      cite: 'The Divergent Path, p. 363',
      text: 'Woven chronicles of forgotten Archmages who guarded the Pact of the Nine across three millennia of the Second Era.',
    });
    [-4.5, 0, 4.5].forEach((px, idx) => {
      addReliefPanel(group, px, 2.9, D / 2 - 0.45, Math.PI, 2.4, 3.1, 'portrait', {
        title: `Forgotten Archmage Tapestry #${idx + 1}`,
        cite: 'The Divergent Path, pp. 172, 363',
        text: 'Gold-trimmed Nyandorian purple robes and eyes narrowed in centuries-old vigilance. Even their names survive only in the Vault diaries six floors beneath your paws.',
      });
    });

    addInvertedClawBrazier(group, anims, 0, H - 1.1, -1.5, 1.05);
    addInvertedClawBrazier(group, anims, 0, H - 1.1, 4.5, 0.95);
    addLight(group, 0xffb562, 8, 20, 0, H - 2.0, 1.5);
    addLight(group, 0x9a64ff, 6, 18, -7, 3.5, 0);
    addLight(group, 0x9a64ff, 6, 18, 7, 3.5, 0);

    addGeodeSpiralStair(group, anims, -5.8, -8.2, 'down', 'F2', '▼ Descend Amethyst Stair to F2 · Discipline Chambers', 'polished');
    addGeodeSpiralStair(group, anims, 5.8, -8.2, 'up', 'F4', '▲ Ascend Amethyst Stair to F4 · The Gnotic Cloisters', 'polished');
    addFloatingMotes(group, anims, 10, H, 0xe8c47a, 85);
  }

  // -----------------------------------------------------------------------
  // FLOOR 4 — THE GNOTIC CLOISTERS & MEDITATION SANCTUM
  // -----------------------------------------------------------------------
  else if (floorId === 'F4') {
    spawn = { x: 0, y: 1.65, z: 7.2, yaw: 0 };
    const W = 18, D = 18, H = 5.8;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 5, 5);
    const wallMat = matAmethyst('geode', 4, 2, 0x3b1b78, 0.36);
    addWall(group, W, H, 0.6, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.6, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.6, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.6, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('geode', 4, 4, 0x26104d, 0.25));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Concentric golden Null-State meditation rings on floor
    [2.2, 4.0, 5.8].forEach(r => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 8, 48), matGold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      group.add(ring);
    });

    // Central hovering Gnotic Well Crystal Core (DP pp.96, 109-110)
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: 0xd9b0ff, emissive: 0x9b4dff, emissiveIntensity: 2.0, roughness: 0.1, metalness: 0.25 })
    );
    core.position.set(0, 2.35, 0);
    tagInteractive(core, {
      type: 'lore',
      title: 'The Gnotic Well — Three Thousand Years of Charge',
      cite: 'The Divergent Path, pp. 96, 109–110',
      text: '“It’s not the suns powering this place. It’s us. The temple is a gnotic well, built to hold Voreath. Every Guild Magician who’s ever practiced within these halls left something behind.” Doye asks what that makes them: students honing a craft, or a living fuel source?',
    });
    group.add(core);
    // Orbiting dodecahedrons
    const orbiters = [];
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({ color: 0xffe4a8, emissive: 0xc27aff, emissiveIntensity: 1.5 })
      );
      group.add(d);
      orbiters.push(d);
    }
    anims.push((t) => {
      core.rotation.y = t * 0.6;
      core.position.y = 2.35 + Math.sin(t * 1.6) * 0.18;
      orbiters.forEach((o, i) => {
        const a = t * 0.65 + (i / 6) * Math.PI * 2;
        o.position.set(Math.cos(a) * 2.8, 2.2 + Math.sin(t * 1.8 + i) * 0.35, Math.sin(a) * 2.8);
        o.rotation.x = t + i;
      });
    });

    addLight(group, 0xb270ff, 11, 20, 0, 3.2, 0);
    addGeodeSpiralStair(group, anims, -5.8, -6.5, 'down', 'F3', '▼ Descend Amethyst Stair to F3 · Gallery of Ancient Battles', 'polished');
    addGeodeSpiralStair(group, anims, 5.8, -6.5, 'up', 'F5', '▲ Ascend Amethyst Stair to F5 · Council Antechamber', 'polished');
    addFloatingMotes(group, anims, 8.5, H, 0xc996ff, 130);
  }

  // -----------------------------------------------------------------------
  // FLOOR 5 — HIGH COUNCIL ANTECHAMBER & WATCH LANDING
  // -----------------------------------------------------------------------
  else if (floorId === 'F5') {
    spawn = { x: 0, y: 1.65, z: 5.5, yaw: 0 };
    const W = 15, D = 15, H = 5.4;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 4, 4);
    const wallMat = matAmethyst('polished', 3, 2);
    addWall(group, W, H, 0.55, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.55, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.55, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.55, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 3, 3));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Seeing Feline Eye Banners (DP p.174)
    [-W / 2 + 0.4, W / 2 - 0.4].forEach((bx, idx) => {
      addReliefPanel(group, bx, 2.8, 0.6, idx === 0 ? Math.PI / 2 : -Math.PI / 2, 3.6, 2.6, 'eye_banner', {
        title: 'Banner of the Seeing Feline Eye',
        cite: 'The Divergent Path, pp. 174, 286',
        text: 'The lacquered crest of the High Council of Magic—the same Seeing Feline Eye Art Cattinson spotted through his field glasses on the three purple palanquins gliding down Acatdemy Road.',
      });
    });

    // Brass Field Glasses on tripod aimed toward Southwest Gate (DP p.172)
    const tripod = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.45, 6), matGold);
    leg.position.y = 0.72;
    tripod.add(leg);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.75, 10), matGold);
    scope.rotation.x = Math.PI / 2;
    scope.position.y = 1.5;
    tagInteractive(scope, {
      type: 'lore',
      title: 'Acolyte’s Brass Field Glasses',
      cite: 'The Divergent Path, p. 172',
      text: 'Trained down West High Street toward the Southwest Gate. From this vantage, a young tabby acolyte watched King Greytail’s palanquin return from the Forest Primeval with four of his eight Kiton missing—and sprinted up these final stairs to warn the High Council.',
    });
    tripod.add(scope);
    tripod.position.set(-4.2, 0, 4.4);
    group.add(tripod);

    addInvertedClawBrazier(group, anims, 0, H - 1.0, 0.5, 0.95);
    addLight(group, 0xffbe68, 7.5, 16, 0, H - 1.9, 0.5);

    addGeodeSpiralStair(group, anims, -4.4, -5.0, 'down', 'F4', '▼ Descend Amethyst Stair to F4 · The Gnotic Cloisters', 'polished');
    addGeodeSpiralStair(group, anims, 4.4, -5.0, 'up', 'F6', '▲ Ascend to F6 APEX · The High Council Chamber & Peak Balcony', 'polished');
    addFloatingMotes(group, anims, 7, H, 0xf2cf7e, 65);
  }

  // -----------------------------------------------------------------------
  // FLOOR 6 (APEX) — HIGH COUNCIL CHAMBER & WRAP-AROUND HIGH BALCONY
  // -----------------------------------------------------------------------
  else if (floorId === 'F6') {
    buildSkyAndLandscape(group, anims, 22, true);
    spawn = { x: 0, y: 1.65, z: 6.2, yaw: 0 };

    // Inner High Council Chamber (14x14) + outer walkable High Balcony (22x22)
    addWalkRect(22, 22, 0, 0, 0, 'amethyst', 6, 6);
    const H = 6.2;

    // Low parapet railing around the wrap-around High Balcony (DP p.363)
    const railMat = matAmethyst('exterior', 5, 1, 0x26124a, 0.25);
    addWall(group, 22.4, 1.05, 0.45, 0, 0.52, -11, railMat);
    addWall(group, 22.4, 1.05, 0.45, 0, 0.52, 11, railMat);
    addWall(group, 0.45, 1.05, 22.4, -11, 0.52, 0, railMat);
    addWall(group, 0.45, 1.05, 22.4, 11, 0.52, 0, railMat);

    // Tall rectangular open-view windows framed by slender amethyst columns on ALL FOUR SIDES (DP p.172)
    const colCoords = [
      [-6.8, -6.8], [-2.4, -6.8], [2.4, -6.8], [6.8, -6.8],
      [-6.8, 6.8], [-2.4, 6.8], [2.4, 6.8], [6.8, 6.8],
      [-6.8, -2.4], [-6.8, 2.4], [6.8, -2.4], [6.8, 2.4],
    ];
    colCoords.forEach(([cx, cz]) => addPillar(group, cx, cz, H, 0.34, 'polished'));

    // Upper cornice beam supporting the ceiling
    addWall(group, 14.4, 0.65, 0.7, 0, H - 0.32, -6.8, matGold);
    addWall(group, 14.4, 0.65, 0.7, 0, H - 0.32, 6.8, matGold);
    addWall(group, 0.7, 0.65, 14.4, -6.8, H - 0.32, 0, matGold);
    addWall(group, 0.7, 0.65, 14.4, 6.8, H - 0.32, 0, matGold);

    // MASSIVE CARVED AMETHYST CEILING PANEL: THE BATTLE OF SHAVETAIL GORGE (DP pp.173, 371)
    const ceilingPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(13.6, 13.6),
      new THREE.MeshStandardMaterial({
        map: getReliefTexture('shavetail'),
        roughness: 0.32,
        metalness: 0.28,
        emissive: 0x3b1c70,
        emissiveIntensity: 0.62,
      })
    );
    ceilingPanel.rotation.x = Math.PI / 2;
    ceilingPanel.position.y = H - 0.08;
    tagInteractive(ceilingPanel, {
      type: 'lore',
      title: 'Carved Amethyst Ceiling · The Battle of Shavetail Gorge',
      cite: 'The Divergent Path, pp. 173, 371',
      text: 'Crowning the flat summit of the Templu: a massive panel of carved amethyst depicting the deciding clash of the Second War of Accession—Irlandian cats reeling beneath Guild Voreath pikes. When the Event tears Faelspire apart, the defeated Irlandians split first.',
    });
    group.add(ceilingPanel);

    // WIDE STONE ROUNDTABLE + 9 CHAIRS (8 Councilmembers + Empty Central Archmage Chair, DP p.173)
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 2.85, 0.95, 24),
      matAmethyst('polished', 2, 1, 0x261248, 0.25)
    );
    table.position.set(0, 0.475, 0);
    tagInteractive(table, {
      type: 'lore',
      title: 'The High Council Roundtable',
      cite: 'The Divergent Path, pp. 173–174; The Furbidden Voyd, p. 336',
      text: 'Around this wide stone roundtable sit eight elders in gold-trimmed purple: Firetooth, Bushymane, Spottedlegs, Cloudpelt, Goldmuzzle, Sablehook, Shrikewhisker, and their fellow Councilmembers. The ninth—the central Archmage’s chair—stands ominously empty.',
    });
    group.add(table);
    const tableRim = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.08, 8, 36), matGold);
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = 0.96;
    group.add(tableRim);

    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
      const isArchmage = i === 0;
      const chair = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.85), isArchmage ? matGold : matAmethyst('ancient', 1, 1));
      seat.position.y = 0.28;
      chair.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, isArchmage ? 1.75 : 1.35, 0.16), isArchmage ? matGold : matRobe);
      back.position.set(0, isArchmage ? 1.05 : 0.88, -0.36);
      chair.add(back);
      chair.position.set(Math.cos(a) * 4.15, 0, Math.sin(a) * 4.15);
      chair.lookAt(0, 0, 0);
      if (isArchmage) {
        tagInteractive(back, {
          type: 'lore',
          title: 'The Empty Chair of the Esteemed Archmage',
          cite: 'The Divergent Path, p. 173',
          text: '“The central chair, as ever, remained empty.” Orachys of Tol has vanished into the Forest Primeval with Denidrata Sol’s stolen diary—forcing the Council to summon their palanquins and ride to witness his heresy firsthand.',
        });
      }
      group.add(chair);
    }

    // Balcony lookout plaque on the Western rail facing the Forest Primeval (DP p.363)
    const lookout = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.3, 1.2), matGold);
    lookout.position.set(-10.5, 0.9, 0);
    tagInteractive(lookout, {
      type: 'lore',
      title: 'The High Balcony · Overlooking the Forest Primeval',
      cite: 'The Divergent Path, p. 363',
      text: '“From the high balcony of the Aard Voreath Templu’s peak, the Council of Magic stared in collective silence as the forest came undone.” Look west across the canopy, south over Faelspire’s violet spires, and north to Mount Sylvest’s towering peak.',
    });
    group.add(lookout);

    addLight(group, 0xffcf82, 8, 22, 0, 4.4, 0);
    addLight(group, 0x9b62ff, 6, 18, 0, 5.2, 0);

    addGeodeSpiralStair(group, anims, 4.6, -4.6, 'down', 'F5', '▼ Descend Polished Amethyst Stair to F5 · Council Antechamber', 'polished');
    addFloatingMotes(group, anims, 11, H, 0xffe09c, 85);
  }

  // -----------------------------------------------------------------------
  // B1 — ARCHIVIST K'AELEN'S DESK & CATPRENTICES' TABLES (1 FLOOR BELOW)
  // -----------------------------------------------------------------------
  else if (floorId === 'B1') {
    spawn = { x: 0, y: 1.65, z: 9.2, yaw: 0 };
    const W = 24, D = 24, H = 5.8;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 6, 6);
    const wallMat = matAmethyst('geode', 4, 2, 0x220f42, 0.25);
    addWall(group, W, H, 0.6, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.6, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.6, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.6, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 5, 5));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Towering scroll stacks flanking Archivist K'aelen's Desk (DP p.169)
    addScrollStackUnit(group, -7.8, -4.0, Math.PI / 2, 7.5, 4.8, 1.3, 'scrolls', {
      title: 'Upper Archives Scroll Stacks',
      cite: 'The Divergent Path, p. 169; The Furbidden Voyd, p. 160',
      text: 'Floor-to-ceiling stacks of Guild scrolls, tapestries, and requisition ledgers. Doye Spottedlegs spends every day down here for his Arcane Hisstory catprenticeship.',
    });
    addScrollStackUnit(group, 7.8, -4.0, -Math.PI / 2, 7.5, 4.8, 1.3, 'scrolls');
    addScrollStackUnit(group, -7.8, 4.8, Math.PI / 2, 6.5, 4.8, 1.3, 'scrolls');
    addScrollStackUnit(group, 7.8, 4.8, -Math.PI / 2, 6.5, 4.8, 1.3, 'scrolls');

    // Archivist K'aelen's Desk wedged between two towering stacks (DP p.169)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 1.65), matWood);
    desk.position.set(0, 0.475, -2.0);
    tagInteractive(desk, {
      type: 'lore',
      title: 'Senior Archivist K’aelen’s Desk',
      cite: 'The Divergent Path, pp. 95, 169; floors.json',
      text: 'Wedged between two towering scroll stacks and piled high with requisition slips, inkwells, and Vault logbooks. A thin ribbon of Ebonincense curls above the blotter; it was here M’okto Spottedlegs leaned low and ordered: “Take me to the Vault.”',
    });
    group.add(desk);
    // Glowing amber lamp + Ebonincense censer on K'aelen's desk
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffe4aa, emissive: 0xff9e3b, emissiveIntensity: 2.3 })
    );
    lamp.position.set(1.1, 1.25, -2.0);
    group.add(lamp);
    addLight(group, 0xffa447, 7.5, 15, 0, 2.5, -2.0);

    // Catprentices' reading tables
    [-3.2, 3.2].forEach(tx => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 4.2), matWood);
      t.position.set(tx, 0.425, 3.4);
      tagInteractive(t, {
        type: 'lore',
        title: 'Catprentices’ Study Tables',
        cite: 'The Furbidden Voyd, p. 160; floors.json',
        text: 'Long tables where catprentices of Arcane Hisstory cross-reference scrolls and learn the Guild’s eight-tier classification schema—while older Magicians pretend not to watch.',
      });
      group.add(t);
    });

    // Amber geode sconces
    [[-11.4, -5], [-11.4, 5], [11.4, -5], [11.4, 5]].forEach(([sx, sz]) => addWallSconce(group, anims, sx, 3.2, sz, 0xffaa44));
    addLight(group, 0x8c52e8, 5, 22, 0, 4.6, 4.5);

    addGeodeSpiralStair(group, anims, 0, 9.6, 'up', 'F1', '▲ Ascend Geode Spiral Stair to F1 · The Great Training Hall', 'geode');
    addGeodeSpiralStair(group, anims, 0, -9.6, 'down', 'B2', '▼ Descend Geode Spiral Stair to B2 · The Rolls & Empty Plinth', 'geode');
    addFloatingMotes(group, anims, 11, H, 0xc9a3ff, 110);
  }

  // -----------------------------------------------------------------------
  // B2 — THE ROLLS & THE EMPTY PLINTH (2 FLOORS BELOW, DP p.95)
  // -----------------------------------------------------------------------
  else if (floorId === 'B2') {
    spawn = { x: 0, y: 1.65, z: 8.2, yaw: 0 };
    const W = 21, D = 21, H = 5.5;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 5, 5);
    const wallMat = matAmethyst('geode', 4, 2, 0x1e0d3d, 0.25);
    addWall(group, W, H, 0.6, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.6, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.6, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.6, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 4, 4));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // THE EMPTY PLINTH right off the stair landing ("Two flights down instead of five. Turn right at the empty plinth...", DP p.95)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 1.35, 8), matAmethyst('polished', 1, 1, 0x2c1458, 0.35));
    plinth.position.set(0, 0.675, 1.6);
    tagInteractive(plinth, {
      type: 'lore',
      title: 'The Empty Plinth',
      cite: 'The Divergent Path, p. 95',
      text: '“Two flights down instead of five. Turn right at the empty plinth, then enter the stacks. Follow the smell of Eboninscence.” Whatever statue or relic once stood atop this carved amethyst base was removed long ago—leaving only a pale dust ring.',
    });
    group.add(plinth);
    const plinthTop = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 24), matGold);
    plinthTop.rotation.x = Math.PI / 2;
    plinthTop.position.set(0, 1.37, 1.6);
    group.add(plinthTop);
    addLight(group, 0xffb454, 7, 14, 0, 3.6, 1.6);
    const riftTex = loadImageTexture(ART_MANIFEST.artwork.voyd_rift);
    if (riftTex) {
      const riftDisc = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 2.8),
        new THREE.MeshBasicMaterial({ map: riftTex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
      );
      riftDisc.position.set(0, 2.45, 1.6);
      tagInteractive(riftDisc, {
        type: 'lore',
        title: 'B2 · The First Timestream Fracture',
        cite: 'templu-archives/fractured · B2 The Guild Rolls',
        text: 'In the Templu Archive, B2 is where the Voyd Rift wakes—splitting the Assessment Roll between two mutually exclusive realities: Timestream I (The Furbidden Voyd, where Sory’n fails) and Timestream II (The Divergent Path, where she passes).',
      });
      group.add(riftDisc);
      anims.push((t) => { riftDisc.rotation.z = t * 0.25; });
    }

    // Lower Lexicon & Rolls of CATS stacks (DP p.121)
    const stackLore = {
      title: 'The Rolls of CATS & Lower Lexicon Stacks',
      cite: 'The Divergent Path, p. 121; floors.json',
      text: 'Eight levels of Guild subcategorization: Foundations of the Arcanum, Practical Arcana, Pyrotheurgy, Aquanatura, Geomateria, Aerothurgy, Fulgarcana, Hybridity & Elemental Alchemy—plus the rolls of every House and Assessment.',
    };
    [-7.2, -3.6, 3.6, 7.2].forEach((sx, idx) => {
      addScrollStackUnit(group, sx, -2.5, Math.PI / 2, 6.2, 4.6, 1.1, 'scrolls', idx === 2 ? stackLore : null);
    });
    [-7.2, 7.2].forEach(sx => addScrollStackUnit(group, sx, 4.6, Math.PI / 2, 5.2, 4.6, 1.1, 'scrolls'));

    [[-9.8, -3], [9.8, -3], [-9.8, 4], [9.8, 4]].forEach(([sx, sz]) => addWallSconce(group, anims, sx, 3.0, sz, 0xffaa44));
    addLight(group, 0x8048d6, 5.5, 20, 0, 4.4, -3.5);

    addGeodeSpiralStair(group, anims, -5.6, 8.0, 'up', 'B1', '▲ Ascend Geode Spiral Stair to B1 · Archivist K’aelen’s Desk', 'geode');
    addGeodeSpiralStair(group, anims, 5.6, -8.0, 'down', 'B3', '▼ Descend Geode Spiral Stair to B3 · The Chronicles', 'geode');
    addFloatingMotes(group, anims, 10, H, 0xc49aff, 100);
  }

  // -----------------------------------------------------------------------
  // B3 — THE CHRONICLES & CARTOGRAPHY CHAMBER (3 FLOORS BELOW)
  // -----------------------------------------------------------------------
  else if (floorId === 'B3') {
    spawn = { x: 0, y: 1.65, z: 7.2, yaw: 0 };
    const W = 18, D = 18, H = 5.4;
    addWalkRect(W, D, 0, 0, 0, 'amethyst', 4, 4);
    const wallMat = matAmethyst('ancient', 4, 2, 0x1b0c36, 0.25);
    addWall(group, W, H, 0.6, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.6, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.6, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.6, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 4, 4));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Central Illuminated Atlas Table bearing the REAL official Faelspire Map!
    const mapBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.92, 3.8), matAmethyst('polished', 2, 1));
    mapBase.position.set(0, 0.46, 0);
    group.add(mapBase);
    const mapTex = loadImageTexture(ART_MANIFEST.artwork.faelspire_map);
    mapTex.colorSpace = THREE.SRGBColorSpace;
    const mapTop = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 3.4),
      new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.55, emissive: 0x261a0c, emissiveIntensity: 0.35 })
    );
    mapTop.rotation.x = -Math.PI / 2;
    mapTop.position.set(0, 0.935, 0);
    tagInteractive(mapTop, {
      type: 'lore',
      title: 'Guild Atlas of the Royal City of Faelspire',
      cite: 'floors.json; places.json',
      text: 'The chronicles of Nyandor since the Great Severing, anchored by the Guild’s master map of Faelspire: Mount Sylvest and the Aard Voreath Templu to the north, the Royal Palace at Centerline, Ebon Heights, Lower Commerce, and the Southwest Gate opening onto the Forest Primeval.',
    });
    group.add(mapTop);
    addLight(group, 0xffcb78, 8, 14, 0, 3.4, 0);

    addScrollStackUnit(group, -7.8, 0, Math.PI / 2, 11, 4.5, 1.2, 'scrolls', {
      title: 'The Second Era Chronicles',
      cite: 'floors.json',
      text: 'Places, treaties, and the years since the Great Severing—strictly as the Magical Guild of Voreath chooses to tell them.',
    });
    addScrollStackUnit(group, 7.8, 0, -Math.PI / 2, 11, 4.5, 1.2, 'scrolls');

    addGeodeSpiralStair(group, anims, -5.4, 6.6, 'up', 'B2', '▲ Ascend Geode Spiral Stair to B2 · The Rolls & Empty Plinth', 'geode');
    addGeodeSpiralStair(group, anims, 5.4, -6.6, 'down', 'B4', '▼ Descend Geode Spiral Stair to B4 · The Forbidden Stacks', 'geode');
    addFloatingMotes(group, anims, 8.5, H, 0xe8c47a, 80);
  }

  // -----------------------------------------------------------------------
  // B4 — THE FORBIDDEN STACKS (4 FLOORS BELOW, UNDER GUILD SEAL)
  // -----------------------------------------------------------------------
  else if (floorId === 'B4') {
    spawn = { x: 0, y: 1.65, z: 5.8, yaw: 0 };
    const W = 15.5, D = 15.5, H = 5.2;
    addWalkRect(W, D, 0, 0, 0, 'vault', 4, 4);
    const wallMat = matAmethyst('ancient', 3, 2, 0x1e092b, 0.25);
    addWall(group, W, H, 0.6, 0, H / 2, -D / 2, wallMat);
    addWall(group, W, H, 0.6, 0, H / 2, D / 2, wallMat);
    addWall(group, 0.6, H, D, -W / 2, H / 2, 0, wallMat);
    addWall(group, 0.6, H, D, W / 2, H / 2, 0, wallMat);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAmethyst('ancient', 3, 3));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Iron-barred Forbidden Alcoves (DP p.121: Furbidden Lore & Aenima Transcendence)
    const forbLore = {
      title: 'Furbidden Lore & Aenima Transcendence',
      cite: 'The Divergent Path, pp. 121, 178; floors.json',
      text: 'Locked behind iron grilles and First Era wards: treatises on Strays, Ferals, the Edict of Concealment, and the Nyandic currents scrubbed from open Guild texts so no Magician would stumble toward another Great Severing.',
    };
    addScrollStackUnit(group, -6.6, 0, Math.PI / 2, 10.5, 4.4, 1.2, 'forbidden', forbLore);
    addScrollStackUnit(group, 6.6, 0, -Math.PI / 2, 10.5, 4.4, 1.2, 'forbidden', forbLore);

    // Glowing First Era ward frieze bands along the pillars
    const runeMat = new THREE.MeshBasicMaterial({ map: getFirstEraRuneTexture(), transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    [-3.4, 3.4].forEach(px => {
      addPillar(group, px, 0, H, 0.45, 'ancient');
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.65, 16, 1, true), runeMat);
      band.position.set(px, 2.3, 0);
      group.add(band);
      anims.push((t) => { band.rotation.y = t * 0.25 * (px > 0 ? 1 : -1); });
    });

    // Sealed lectern at center
    const lect = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 0.9), matDarkStone);
    lect.position.set(0, 0.575, -0.4);
    tagInteractive(lect, {
      type: 'lore',
      title: 'The Edict of Concealment & Scrubbed Records',
      cite: 'floors.json; The Furbidden Voyd, p. 257',
      text: 'Names the Guild tried to erase. Sealed beneath wax and First Era claws—and directly above the circular chamber where every Initiate swears silence before the Nekonomicon.',
    });
    group.add(lect);

    addLight(group, 0x9b3dff, 7, 15, 0, 3.6, 0);
    addLight(group, 0xd94b5e, 4.5, 12, -4.5, 2.5, 0);
    addLight(group, 0xd94b5e, 4.5, 12, 4.5, 2.5, 0);

    addGeodeSpiralStair(group, anims, -4.4, 5.2, 'up', 'B3', '▲ Ascend Geode Spiral Stair to B3 · The Chronicles', 'geode');
    addGeodeSpiralStair(group, anims, 4.4, -5.2, 'down', 'B5', '▼ Descend to B5 (Five Floors Below) · The Nekonomicon Chamber', 'geode');
    addFloatingMotes(group, anims, 7, H, 0xd46cff, 90);
  }

  // -----------------------------------------------------------------------
  // B5 — THE NEKONOMICON CHAMBER (5 FLOORS BELOW · VAST CIRCULAR AMETHYST CHAMBER)
  // -----------------------------------------------------------------------
  else if (floorId === 'B5') {
    spawn = { x: 0, y: 1.65, z: 7.2, yaw: 0 };
    const R = 10.2, H = 7.0;
    addWalkCircle(R, 0, 0, 0, 'amethyst');

    // Circular self-luminous amethyst geode wall ("Soft light glowed from within the amethyst walls", DP p.92)
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H, 24, 1, true),
      matAmethyst('geode', 10, 2, 0x4c2196, 0.52)
    );
    wall.material.side = THREE.BackSide;
    wall.position.y = H / 2;
    group.add(wall);

    // Domed faceted amethyst ceiling
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      matAmethyst('geode', 8, 3, 0x3b1878, 0.38)
    );
    dome.material.side = THREE.BackSide;
    dome.scale.y = 0.42;
    dome.position.y = H - 0.2;
    group.add(dome);

    // 12 Arched Relic Niches ringing the circular chamber (DP p.92)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      // Leave room at north (a~ -PI/2) and south (a~ PI/2) for the stairs
      if (Math.abs(Math.sin(a)) > 0.92) continue;
      const nx = Math.cos(a) * (R - 0.55);
      const nz = Math.sin(a) * (R - 0.55);
      const niche = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.7, 0.5), matGold);
      frame.position.y = 1.95;
      niche.add(frame);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.4, 0.55), matDarkStone);
      back.position.y = 1.95;
      niche.add(back);
      // Half-seen ancient relic / scroll inside each niche
      const relic = new THREE.Mesh(
        i % 2 === 0 ? new THREE.OctahedronGeometry(0.26, 0) : new THREE.CylinderGeometry(0.14, 0.14, 0.72, 10),
        new THREE.MeshStandardMaterial({ color: 0xe8d09e, emissive: 0x8c54e8, emissiveIntensity: 0.75, roughness: 0.3 })
      );
      relic.position.set(0, 1.85, 0.18);
      if (i % 2 !== 0) relic.rotation.z = Math.PI / 2;
      tagInteractive(relic, {
        type: 'lore',
        title: 'Pre-Severing Relic Niche',
        cite: 'The Divergent Path, p. 92',
        text: '“Niches ringed the room, each holding ancient scrolls, relics, and artifacts half-seen in the violet dimness.” Surrounding archive corridors wind beyond the circular walls.',
      });
      niche.add(relic);
      niche.position.set(nx, 0, nz);
      niche.lookAt(0, 0, 0);
      group.add(niche);
    }

    // === CENTERPIECE: MASSIVE CARVED STONE PEDESTAL + THE NEKONOMICON BENEATH ITS GLASS BELL JAR (DP pp.92, 169, 371) ===
    const pedGroup = new THREE.Group();
    const stepBase = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, 0.35, 12), matAmethyst('polished', 2, 1));
    stepBase.position.y = 0.175;
    pedGroup.add(stepBase);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.65, 1.25, 10), matAmethyst('polished', 2, 1, 0x2a1452, 0.3));
    ped.position.y = 0.95;
    pedGroup.add(ped);
    const pedTrim = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.07, 8, 24), matGold);
    pedTrim.rotation.x = Math.PI / 2;
    pedTrim.position.y = 1.58;
    pedGroup.add(pedTrim);

    // Colossal bark-brown leather Nekonomicon tome with silver cat-claw clasps (DP p.92)
    const bookCover = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.36, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x3d2415, roughness: 0.72, metalness: 0.12 })
    );
    bookCover.position.set(0, 1.78, 0);
    pedGroup.add(bookCover);
    // Creamy vellum pages
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(1.34, 0.31, 0.96),
      new THREE.MeshStandardMaterial({ color: 0xf0e1bc, roughness: 0.85 })
    );
    pages.position.set(0, 1.81, 0);
    pedGroup.add(pages);
    // Tarnished silver cat-claw clasps
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xcfd6e6, metalness: 0.88, roughness: 0.25 });
    [-0.45, 0.45].forEach(cx => {
      const clasp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), silverMat);
      clasp.position.set(cx, 1.86, 0.54);
      clasp.rotation.x = Math.PI / 2;
      pedGroup.add(clasp);
    });

    // Translucent Glass Bell Jar dome sheltering the Nekonomicon (DP p.169, 371)
    const bellJar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.08, 1.35, 24, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0xdceeff,
        transparent: true,
        opacity: 0.24,
        roughness: 0.05,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    bellJar.position.y = 2.25;
    pedGroup.add(bellJar);
    const bellCap = new THREE.Mesh(
      new THREE.SphereGeometry(1.08, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      bellJar.material
    );
    bellCap.position.y = 2.92;
    pedGroup.add(bellCap);

    // Clickable hitbox for the Nekonomicon
    const nekoHit = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 12), new THREE.MeshBasicMaterial({ visible: false }));
    nekoHit.position.y = 2.1;
    tagInteractive(nekoHit, {
      type: 'lore',
      title: 'The Nekonomicon (Beneath Its Glass Bell Jar)',
      cite: 'The Divergent Path, pp. 92–93, 169, 371',
      text: 'A colossal tome bound in bark-brown leather with tarnished silver clasps shaped like unsheathed cat claws—a foreleg’s length thick, its vellum pages predating the Great Severing. Every Guild Initiate descends five floors to press their inked forepaw onto its final page and swear absolute loyalty to Voreath.',
    });
    pedGroup.add(nekoHit);

    // Shallow black ink dish on side stand (DP p.92)
    const inkStand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.1, 8), matGold);
    inkStand.position.set(2.15, 0.55, 0.8);
    pedGroup.add(inkStand);
    const inkDish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.22, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.08, metalness: 0.4 })
    );
    inkDish.position.set(2.15, 1.14, 0.8);
    tagInteractive(inkDish, {
      type: 'lore',
      title: 'The Induction Ink Dish',
      cite: 'The Divergent Path, pp. 92–93',
      text: '“Before the Endless One, and by the sacred Nyand that sustains, I lend my pawprint to the Nekonomicon, living record of our watchful charge.” Each pawprint stands solitary, precisely aligned, never overlapping.',
    });
    pedGroup.add(inkDish);

    group.add(pedGroup);

    // Spotlight + inner violet glow
    const spot = new THREE.PointLight(0xffe6b3, 11, 16);
    spot.position.set(0, 5.4, 0);
    group.add(spot);
    addLight(group, 0x9b5eff, 9, 22, 0, 3.2, 0);

    // Stairs UP to B4 (South) and NARROWER PYROMANTIC STAIR DOWN to B6 Vault (North, DP p.169)
    addGeodeSpiralStair(group, anims, 0, 8.2, 'up', 'B4', '▲ Ascend Geode Spiral Stair to B4 · The Forbidden Stacks', 'geode');
    addGeodeSpiralStair(group, anims, 0, -8.2, 'down', 'B6', '▼ Descend Narrower Pyromantic Stair to B6 · The Vault of Archmages', 'pyro');
    addFloatingMotes(group, anims, R - 1, H, 0xd8b5ff, 150);
  }

  // -----------------------------------------------------------------------
  // B6 — THE VAULT OF ARCHMAGES' DIARIES (6 FLOORS BELOW · INVERTED TIP OF THE DIAMOND)
  // -----------------------------------------------------------------------
  else if (floorId === 'B6') {
    spawn = { x: 0, y: 1.65, z: 4.5, yaw: 0 };
    const R = 6.8, H = 4.9;
    addWalkCircle(R, 0, 0, 0, 'vault');

    // Intimate octagonal amethyst-hewn vault walls
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H, 8, 1, true),
      matAmethyst('ancient', 6, 2, 0x160926, 0.25)
    );
    wall.material.side = THREE.BackSide;
    wall.position.y = H / 2;
    group.add(wall);
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 8), matAmethyst('ancient', 3, 3));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; group.add(ceil);

    // Heavy Double Oak Door flanked by TWO SILENT ROBED ARCHIVISTS (DP p.169)
    const oakDoors = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.6, 0.35),
      new THREE.MeshStandardMaterial({ map: getOakDoorTexture(), roughness: 0.65 })
    );
    oakDoors.position.set(0, 1.8, R - 0.55);
    tagInteractive(oakDoors, {
      type: 'portal',
      targetFloor: 'B5',
      label: '▲ Exit Heavy Oak Doors → Ascend Pyromantic Stair to B5 · Nekonomicon',
      direction: 'up',
    });
    group.add(oakDoors);
    addRobedSentry(group, -2.25, R - 1.25, Math.PI);
    addRobedSentry(group, 2.25, R - 1.25, Math.PI);

    // Wall-to-wall shelves packed with EVERY ARCHMAGE'S DIARY marked S.E. (FV p.160, DP p.170)
    const diaryLore = {
      title: 'The Diaries of Every Archmage',
      cite: 'The Furbidden Voyd, pp. 160–161; The Divergent Path, p. 170',
      text: 'Shelves stretch wall to wall, filled with leather-bound diaries bearing family names and dates—most marked S.E. for Second Era—chronicled and categorized all the way back to the First Era. Half the High Council barely whispers that this room exists.',
    };
    const angles = [-Math.PI / 2, -Math.PI / 4, Math.PI / 4, -Math.PI * 0.75, Math.PI * 0.75];
    angles.forEach((a, idx) => {
      const sx = Math.cos(a) * (R - 1.15);
      const sz = Math.sin(a) * (R - 1.15);
      addScrollStackUnit(group, sx, sz, -a + Math.PI / 2, 3.8, 4.1, 0.85, 'diaries', idx === 0 ? diaryLore : null);
    });

    // === CENTERPIECE: DENIDRATA SOL'S GUTTED BLANK DIARY WITH FIRST ERA SPINE (DP p.170) ===
    const lectern = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.1, 1.05), matAmethyst('ancient', 1, 1));
    lectern.position.set(0, 0.55, -0.8);
    group.add(lectern);
    // Open leather diary showing chillingly BLANK trimmed parchment pages!
    const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.72), new THREE.MeshStandardMaterial({ color: 0xf7efd8, roughness: 0.9 }));
    leftPage.position.set(-0.3, 1.16, -0.8);
    leftPage.rotation.z = 0.08;
    group.add(leftPage);
    const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.72), new THREE.MeshStandardMaterial({ color: 0xf7efd8, roughness: 0.9 }));
    rightPage.position.set(0.3, 1.16, -0.8);
    rightPage.rotation.z = -0.08;
    group.add(rightPage);
    const diaryHit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 1.2), new THREE.MeshBasicMaterial({ visible: false }));
    diaryHit.position.set(0, 1.2, -0.8);
    tagInteractive(diaryHit, {
      type: 'lore',
      title: 'Denidrata Sol’s Diary — Gutted to Blank Parchment',
      cite: 'The Divergent Path, p. 170; The Furbidden Voyd, p. 160',
      text: 'An ancient leather-bound volume bearing First Era cat-scratch on its spine. When M’okto Spottedlegs pulled it from the bottom shelf and opened it, every single leaf was fresh, blank parchment—trimmed to the exact thickness. Orachys had already taken the forbidden Voyd pages.',
    });
    group.add(diaryHit);

    // Official Archival Sketch of Denidrata Sol mounted beside the Vault shelves (from templu-archives/fractured/assets/sol-sketch.webp)
    const solTex = loadImageTexture(ART_MANIFEST.artwork.sol_sketch);
    if (solTex) {
      const solFrame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 0.14), matGold);
      solFrame.position.set(-4.35, 2.45, -3.55);
      solFrame.rotation.y = Math.PI / 4;
      group.add(solFrame);
      const solImg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.78, 2.28),
        new THREE.MeshStandardMaterial({ map: solTex, roughness: 0.55, emissive: 0x24130a, emissiveIntensity: 0.28 })
      );
      solImg.position.set(-4.28, 2.45, -3.48);
      solImg.rotation.y = Math.PI / 4;
      tagInteractive(solImg, {
        type: 'lore',
        title: 'Denidrata Sol — Last Archmage of the First Era',
        cite: 'templu-archives · B6 Vault & F1 Masonry Survey',
        text: 'The erased final Archmage of the First Era whose name was struck from the Unified Vulgate. Three First Era claws chiselled into the shattered plinth rim spell S-O-L; his diary below holds the Voyd working Orachys pursued.',
      });
      group.add(solImg);
    }

    // Subtle Voyd-black shimmer directly beneath the center floor at the bottom tip of the Diamond
    const voydRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 1.65, 32),
      new THREE.MeshBasicMaterial({ color: 0x05020a, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    voydRing.rotation.x = -Math.PI / 2;
    voydRing.position.set(0, 0.02, -0.8);
    group.add(voydRing);

    // Warm orange-gold Pyromantic sconces (DP p.169)
    [[-4.8, -2.5], [4.8, -2.5], [-4.8, 2.5], [4.8, 2.5]].forEach(([sx, sz]) => addWallSconce(group, anims, sx, 2.8, sz, 0xff6b26));
    addLight(group, 0xff7b2e, 8, 13, 0, 3.4, -0.8);
    addLight(group, 0xff8438, 4.5, 10, 0, 2.8, 4.5);
    addFloatingMotes(group, anims, R - 1.2, H, 0xff9a4d, 75);
  }

  return { group, anims, walkBounds, spawn };
}

// =========================================================================
// BUILD FULL 3D STEPPED AMETHYST DIAMOND CUTAWAY (ALL 13 FLOORS AT ONCE!)
// "The temple goes down just as far into the mountain as it rises above.
//  So technically, it's a diamond." — Doye Spottedlegs, DP p. 110
// =========================================================================
export function buildDiamondOverview() {
  const group = new THREE.Group();
  const anims = [];

  group.add(new THREE.AmbientLight(0x5a428f, 1.1));
  const sun = new THREE.DirectionalLight(0xffd299, 1.5);
  sun.position.set(30, 45, 35);
  group.add(sun);
  const rim = new THREE.PointLight(0x9b5cff, 16, 90);
  rim.position.set(-22, -10, 24);
  group.add(rim);

  // Translucent ground plane dividing ABOVE GROUND (sky) vs BELOW GROUND (Mount Sylvest rock)
  const groundPlane = new THREE.Mesh(
    new THREE.RingGeometry(18.5, 48, 36),
    new THREE.MeshStandardMaterial({ color: 0x261d3a, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.8;
  group.add(groundPlane);

  // Wireframe mountain subterranean bedrock silhouette enclosing B1..B6
  const bedrock = new THREE.Mesh(
    new THREE.ConeGeometry(34, 28, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x4e3282, wireframe: true, transparent: true, opacity: 0.16 })
  );
  bedrock.rotation.x = Math.PI;
  bedrock.position.y = -15.5;
  group.add(bedrock);

  // Stack ALL 12 interior floors (F6 down to B6) as a true symmetrical stepped Amethyst Diamond!
  const interiorFloors = FLOORS.filter(f => f.id !== 'EXT');
  const tierH = 2.65;

  interiorFloors.forEach((f) => {
    const y = (f.tier > 0 ? (f.tier - 1) : f.tier) * tierH;
    const sz = f.diamondWidth * 0.44;
    const isBelow = f.tier < 0;

    // Translucent stepped amethyst shell
    const tierMat = new THREE.MeshStandardMaterial({
      map: getAmethystTexture(isBelow ? 'geode' : 'exterior'),
      color: f.id === 'B5' ? 0x9b5cff : f.id === 'B6' ? 0x5c266e : f.id === 'F6' ? 0x9e72e6 : 0x7446b8,
      emissive: f.id === 'B5' ? 0x5e24b8 : f.id === 'F1' ? 0x593014 : 0x220d42,
      emissiveIntensity: f.id === 'B5' || f.id === 'F1' ? 0.65 : 0.35,
      transparent: true,
      opacity: 0.78,
      roughness: 0.32,
      metalness: 0.22,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(sz, tierH - 0.18, sz), tierMat);
    slab.position.y = y;
    tagInteractive(slab, {
      type: 'portal',
      targetFloor: f.id,
      label: `${f.short} · ${f.name} — Click to enter in 1st-Person POV`,
      direction: 'jump',
    });
    group.add(slab);

    // Gold edge trim around each tier
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(sz + 0.04, tierH - 0.16, sz + 0.04)),
      new THREE.LineBasicMaterial({ color: f.id === 'F1' ? 0xffd578 : isBelow ? 0xaa75ff : 0xe0b868, transparent: true, opacity: 0.62 })
    );
    edges.position.y = y;
    group.add(edges);
  });

  // Glowing central spiral staircase spine piercing the entire diamond from F6 down to B6!
  const spine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 34, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc86b, transparent: true, opacity: 0.52 })
  );
  spine.position.y = -1.3;
  group.add(spine);

  // Exterior steps stub on +Z side of F1
  const extStub = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.4, 4.8),
    matAmethyst('exterior', 1, 1, 0x3b1d70, 0.4)
  );
  extStub.position.set(0, -0.5, 9.8);
  tagInteractive(extStub, {
    type: 'portal',
    targetFloor: 'EXT',
    label: 'EXT · Threshold & Cyclopean Door Guardians — Click to stand outside',
    direction: 'jump',
  });
  group.add(extStub);

  addFloatingMotes(group, anims, 26, 36, 0xd8b5ff, 180);

  return { group, anims };
}
