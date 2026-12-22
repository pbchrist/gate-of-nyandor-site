import * as THREE from '../vendor/three.module.js';
import { FLOORS } from './floors-data.js?v=13';
import { ART_MANIFEST } from '../config/art-manifest.js?v=13';
import { applyMagicWallShader, setSaltStoneRoomLights } from './magic-shader.js?v=13';
import { spawnLivingCat, addArchiveLadder } from './cats-system.js?v=15';
import { addFaelspirePanorama } from './panorama-system.js?v=14';
import { mountArchAsset } from './arch-kit.js?v=13';
import {
  getAmethystTexture,
  getFloorTileTexture,
  getScrollStackTexture,
  getReliefTexture,
  getOakDoorTexture,
  getFirstEraRuneTexture,
  getGlowParticleTexture,
  loadImageTexture,
} from './textures.js?v=13';

function cloneRepeat(tex, rx, ry) {
  if (!tex) return null;
  const c = tex.clone();
  c.needsUpdate = true;
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(rx, ry);
  return c;
}

function matAmethyst(variant = 'polished', rx = 2, ry = 1, emissive = 0x160a2a, emissiveInt = 0.22) {
  const tex = cloneRepeat(getAmethystTexture(variant), rx, ry);
  const nrm = cloneRepeat(loadImageTexture(ART_MANIFEST.surfaces.amethyst_normal, true, true), rx, ry);
  const rgh = cloneRepeat(loadImageTexture(ART_MANIFEST.surfaces.amethyst_rough, true, true), rx, ry);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    normalMap: nrm || undefined,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: rgh || undefined,
    roughness: variant === 'geode' ? 0.30 : variant === 'scorched' ? 0.82 : 0.44,
    metalness: variant === 'geode' ? 0.24 : 0.18,
    emissive: new THREE.Color(emissive),
    emissiveIntensity: emissiveInt,
  });
  // Inject live translucent subsurface + zooming internal Voreath magic shader!
  const magicScale = variant === 'scorched' ? 0.25 : variant === 'geode' ? 1.15 : variant === 'ancient' ? 0.72 : 0.85;
  return applyMagicWallShader(mat, magicScale);
}

function matFloor(variant = 'amethyst', rx = 4, ry = 4) {
  const tex = cloneRepeat(getFloorTileTexture(variant), rx, ry);
  const isStone = variant !== 'wood';
  const nrm = isStone ? cloneRepeat(loadImageTexture(ART_MANIFEST.surfaces.floor_normal, true, true), rx, ry) : null;
  const rgh = isStone ? cloneRepeat(loadImageTexture(ART_MANIFEST.surfaces.floor_rough, true, true), rx, ry) : null;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    normalMap: nrm || undefined,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: rgh || undefined,
    roughness: variant === 'wood' ? 0.56 : 0.34,
    metalness: variant === 'wood' ? 0.06 : 0.24,
  });
  // Pure crisp PBR flagstones on floors (no wall-magic shader washing over floors)
  return mat;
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
  const l = new THREE.PointLight(color, intensity, distance, 1.45);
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

// Builds a wall along X (width W at zPos) with an optional centered or offset archway opening
function addWallWithOpeningX(group, W, H, thick, cx, zPos, mat, openOffset = null, openW = 4.2, openH = 3.8) {
  if (openOffset === null) {
    addWall(group, W, H, thick, cx, H / 2, zPos, mat);
    return;
  }
  const leftEdge = cx - W / 2;
  const rightEdge = cx + W / 2;
  const oLeft = cx + openOffset - openW / 2;
  const oRight = cx + openOffset + openW / 2;
  if (oLeft > leftEdge + 0.1) {
    const segW = oLeft - leftEdge;
    addWall(group, segW, H, thick, leftEdge + segW / 2, H / 2, zPos, mat);
  }
  if (rightEdge > oRight + 0.1) {
    const segW = rightEdge - oRight;
    addWall(group, segW, H, thick, oRight + segW / 2, H / 2, zPos, mat);
  }
  if (H > openH + 0.1) {
    addWall(group, openW, H - openH, thick, cx + openOffset, openH + (H - openH) / 2, zPos, mat);
  }
  // Sculpted Blender gothic-cyclopean beveled stone doorway surround + glowing keystone!
  mountArchAsset(group, 'doorwayGothic', {
    pos: [cx + openOffset, 0, zPos],
    rot: [0, 0, 0],
    scale: [openW / 4.2, openH / 3.8, 1.0],
  });
}

// Builds a wall along Z (depth D at xPos) with an optional archway opening
function addWallWithOpeningZ(group, D, H, thick, xPos, cz, mat, openOffset = null, openW = 4.2, openH = 3.8) {
  if (openOffset === null) {
    addWall(group, thick, H, D, xPos, H / 2, cz, mat);
    return;
  }
  const topEdge = cz - D / 2;
  const botEdge = cz + D / 2;
  const oTop = cz + openOffset - openW / 2;
  const oBot = cz + openOffset + openW / 2;
  if (oTop > topEdge + 0.1) {
    const segD = oTop - topEdge;
    addWall(group, thick, H, segD, xPos, H / 2, topEdge + segD / 2, mat);
  }
  if (botEdge > oBot + 0.1) {
    const segD = botEdge - oBot;
    addWall(group, thick, H, segD, xPos, H / 2, oBot + segD / 2, mat);
  }
  if (H > openH + 0.1) {
    addWall(group, thick, H - openH, openW, xPos, openH + (H - openH) / 2, cz + openOffset, mat);
  }
  mountArchAsset(group, 'doorwayGothic', {
    pos: [xPos, 0, cz + openOffset],
    rot: [0, Math.PI / 2, 0],
    scale: [openW / 4.2, openH / 3.8, 1.0],
  });
}

// Builds a complete rectangular room with ceiling, walkable floor, and optional arched doorways
function buildBoxRoom(group, walkBounds, {
  cx, cz, w, d, h,
  wallVariant = 'polished',
  floorVariant = 'amethyst',
  ceilVariant = 'ancient',
  emissive = 0x160a2a,
  emissiveInt = 0.22,
  openings = {}, // { north: {offset, w, h}, south, east, west }
  skipWalls = {},
}) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    matFloor(floorVariant, Math.max(1.5, w / 6.5), Math.max(1.5, d / 6.5))
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.userData.walkable = true;
  floor.userData.walkY = 0;
  group.add(floor);
  walkBounds.push({
    type: 'rect',
    minX: cx - w / 2 + 0.78,
    maxX: cx + w / 2 - 0.78,
    minZ: cz - d / 2 + 0.78,
    maxZ: cz + d / 2 - 0.78,
    y: 0,
  });

  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    matAmethyst(ceilVariant, Math.max(1.5, w / 7.5), Math.max(1.5, d / 7.5))
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, h, cz);
  group.add(ceil);

  // Monumental BG3 cyclopean slab scale (~2.3m wide x ~1.8m tall monolithic amethyst blocks!)
  const wMatX = matAmethyst(wallVariant, Math.max(1.2, w / 6.8), Math.max(1.0, h / 5.4), emissive, emissiveInt);
  const wMatZ = matAmethyst(wallVariant, Math.max(1.2, d / 6.8), Math.max(1.0, h / 5.4), emissive, emissiveInt);
  const thick = 0.55;

  if (!skipWalls.north) {
    const o = openings.north;
    addWallWithOpeningX(group, w, h, thick, cx, cz - d / 2, wMatX, o ? (o.offset || 0) : null, o?.w || 4.0, o?.h || 3.8);
  }
  if (!skipWalls.south) {
    const o = openings.south;
    addWallWithOpeningX(group, w, h, thick, cx, cz + d / 2, wMatX, o ? (o.offset || 0) : null, o?.w || 4.0, o?.h || 3.8);
  }
  if (!skipWalls.west) {
    const o = openings.west;
    addWallWithOpeningZ(group, d, h, thick, cx - w / 2, cz, wMatZ, o ? (o.offset || 0) : null, o?.w || 4.0, o?.h || 3.8);
  }
  if (!skipWalls.east) {
    const o = openings.east;
    addWallWithOpeningZ(group, d, h, thick, cx + w / 2, cz, wMatZ, o ? (o.offset || 0) : null, o?.w || 4.0, o?.h || 3.8);
  }
}

// Adds a walkable bridge strip through an archway between two adjacent rooms
function addArchBridge(group, walkBounds, cx, cz, w, d, floorVariant = 'amethyst') {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), matFloor(floorVariant, 1, 1));
  m.rotation.x = -Math.PI / 2;
  m.position.set(cx, 0.005, cz);
  m.userData.walkable = true;
  m.userData.walkY = 0;
  group.add(m);
  walkBounds.push({
    type: 'rect',
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    y: 0,
  });
}

function addPillar(group, x, z, h, r = 0.52, variant = 'polished') {
  // Real Blender-sculpted 16-flute tapered amethyst column with double molded gold rings,
  // stepped stone plinth, mid-shaft collar, and volute capital!
  const useTall = h >= 7.0;
  const baseH = useTall ? 8.2 : 6.2;
  const baseR = useTall ? 0.52 : 0.36;
  return mountArchAsset(group, useTall ? 'columnTall' : 'columnMed', {
    pos: [x, 0, z],
    scale: [r / baseR, h / baseH, r / baseR],
  });
}

function addRoomMoldings(group, cx, cz, w, d, h, skip = {}) {
  // Wraps walls with Blender sculpted stepped baseboards & cantilevered dentil crown cornices
  const wallIn = 0.27;
  if (!skip.north) {
    mountArchAsset(group, 'trimBase', { pos: [cx, 0, cz - d / 2 + wallIn], rot: [0, 0, 0], scale: [w, 1, 1] });
    mountArchAsset(group, 'trimCornice', { pos: [cx, h, cz - d / 2 + wallIn], rot: [0, 0, 0], scale: [w, 1, 1] });
  }
  if (!skip.south) {
    mountArchAsset(group, 'trimBase', { pos: [cx, 0, cz + d / 2 - wallIn], rot: [0, Math.PI, 0], scale: [w, 1, 1] });
    mountArchAsset(group, 'trimCornice', { pos: [cx, h, cz + d / 2 - wallIn], rot: [0, Math.PI, 0], scale: [w, 1, 1] });
  }
  if (!skip.west) {
    mountArchAsset(group, 'trimBase', { pos: [cx - w / 2 + wallIn, 0, cz], rot: [0, Math.PI / 2, 0], scale: [d, 1, 1] });
    mountArchAsset(group, 'trimCornice', { pos: [cx - w / 2 + wallIn, h, cz], rot: [0, Math.PI / 2, 0], scale: [d, 1, 1] });
  }
  if (!skip.east) {
    mountArchAsset(group, 'trimBase', { pos: [cx + w / 2 - wallIn, 0, cz], rot: [0, -Math.PI / 2, 0], scale: [d, 1, 1] });
    mountArchAsset(group, 'trimCornice', { pos: [cx + w / 2 - wallIn, h, cz], rot: [0, -Math.PI / 2, 0], scale: [d, 1, 1] });
  }
}

function addInvertedClawBrazier(group, anims, x, y, z, scale = 1) {
  const g = new THREE.Group();
  // Real Blender-sculpted curved 4-claw inverted feline chandelier + link chain!
  mountArchAsset(g, 'clawBrazier', { scale: scale });

  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xffd896,
    emissive: 0xff8a2b,
    emissiveIntensity: 2.6,
    roughness: 0.12,
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 18, 14), orbMat);
  orb.position.y = -0.32 * scale;
  g.add(orb);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.46 * scale, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xff9f45, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  halo.position.y = -0.32 * scale;
  g.add(halo);

  g.position.set(x, y, z);
  group.add(g);

  const phase = x * 0.37 + z * 0.23;
  anims.push((t) => {
    const pulse = 0.88 + Math.sin(t * 1.4 + phase) * 0.16;
    orb.position.y = (-0.32 + Math.sin(t * 1.8 + phase) * 0.035) * scale;
    halo.position.y = orb.position.y;
    orbMat.emissiveIntensity = 2.2 * pulse;
    halo.scale.setScalar(0.95 + Math.sin(t * 1.4 + phase) * 0.10);
  });
  return g;
}

function addWallSconce(group, anims, x, y, z, color = 0xffa64d, withLight = false, rotY = 0) {
  const g = new THREE.Group();
  // Real Blender-sculpted Gothic bronze backplate, wrought arm & 4-prong claw orb cradle!
  mountArchAsset(g, 'wallSconce', { scale: 1.0 });

  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: color,
    emissiveIntensity: 2.5,
    roughness: 0.10,
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), orbMat);
  orb.position.set(0, 0.27, -0.28);
  g.add(orb);
  if (withLight) {
    const l = new THREE.PointLight(color, 4.6, 11.5, 1.55);
    l.position.set(0, 0.30, -0.32);
    g.add(l);
  }
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  group.add(g);
  const phase = x * 0.6 + z * 0.4 + y;
  anims.push((t) => {
    orb.position.y = 0.27 + Math.sin(t * 2.2 + phase) * 0.025;
    orbMat.emissiveIntensity = 2.1 + Math.sin(t * 2.5 + phase) * 0.35;
  });
}

// =========================================================================
// ABOVE-GROUND STAIRS: SQUARE-ORIENTED STAIRCASE WITH LANDINGS (F1 <-> F6)
// =========================================================================
// Supports EITHER single-direction ('up'/'down') OR unified two-way stairwell ({ up: {id, label}, down: {id, label} })
function addSquareLandingStaircase(group, anims, x, z, rotY, dirOrOpts, targetFloorId, label) {
  const g = new THREE.Group();
  const twoWay = typeof dirOrOpts === 'object' && dirOrOpts !== null;
  const upOpt = twoWay ? dirOrOpts.up : (dirOrOpts === 'up' ? { id: targetFloorId, label } : null);
  const downOpt = twoWay ? dirOrOpts.down : (dirOrOpts === 'down' ? { id: targetFloorId, label } : null);
  const stepMat = matAmethyst('polished', 1, 1, 0x2a1452, 0.25);

  // Square central stairwell newel pier
  const core = new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.6, 1.05), matAmethyst('polished', 1, 2, 0x221042, 0.25));
  core.position.set(0, 2.3, 0);
  g.add(core);
  const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), matGold);
  leftPost.position.set(-2.35, 1.9, 2.2);
  g.add(leftPost);
  const rightPost = leftPost.clone();
  rightPost.position.x = 2.35;
  g.add(rightPost);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.34, 0.45), matGold);
  lintel.position.set(0, 3.85, 2.2);
  g.add(lintel);

  // Ascending flight on LEFT (-X) when upOpt is present
  if (upOpt) {
    for (let i = 0; i < 7; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.48), stepMat);
      st.position.set(-1.38, 0.14 + i * 0.24, 1.65 - i * 0.46);
      g.add(st);
    }
    const landUp = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 1.7), stepMat);
    landUp.position.set(-1.1, 1.82, -1.85);
    g.add(landUp);
    const mUp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0xc08cff, emissiveIntensity: 2.0 })
    );
    mUp.position.set(twoWay ? -1.35 : 0, 2.75, 2.28);
    g.add(mUp);
    anims.push((t) => { mUp.rotation.y = t * 1.1; mUp.position.y = 2.75 + Math.sin(t * 2.1) * 0.08; });

    const hitUp = new THREE.Mesh(new THREE.BoxGeometry(twoWay ? 2.35 : 4.7, 3.8, 4.8), new THREE.MeshBasicMaterial({ visible: false }));
    hitUp.position.set(twoWay ? -1.2 : 0, 1.9, 0);
    tagInteractive(hitUp, { type: 'portal', targetFloor: upOpt.id, label: upOpt.label, direction: 'up' });
    g.add(hitUp);
  }

  // Descending flight on RIGHT (+X) when downOpt is present
  if (downOpt) {
    for (let i = 0; i < 7; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.48), stepMat);
      st.position.set(1.38, -0.12 - i * 0.22, 1.65 - i * 0.46);
      g.add(st);
    }
    const landDown = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 1.7), stepMat);
    landDown.position.set(1.1, -1.66, -1.85);
    g.add(landDown);
    const mDown = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0xffaa44, emissiveIntensity: 2.0 })
    );
    mDown.position.set(twoWay ? 1.35 : 0, 2.25, 2.28);
    g.add(mDown);
    anims.push((t) => { mDown.rotation.y = -t * 1.1; mDown.position.y = 2.25 + Math.sin(t * 2.1 + 1.5) * 0.08; });

    const hitDown = new THREE.Mesh(new THREE.BoxGeometry(twoWay ? 2.35 : 4.7, 3.8, 4.8), new THREE.MeshBasicMaterial({ visible: false }));
    hitDown.position.set(twoWay ? 1.2 : 0, 1.9, 0);
    tagInteractive(hitDown, { type: 'portal', targetFloor: downOpt.id, label: downOpt.label, direction: 'down' });
    g.add(hitDown);
  }

  // Side balustrade walls & back wall framing the square stairwell
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 4.7), matAmethyst('polished', 2, 2));
  sideL.position.set(-2.35, 1.9, 0);
  g.add(sideL);
  const sideR = sideL.clone();
  sideR.position.x = 2.35;
  g.add(sideR);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(4.94, 4.6, 0.28), matAmethyst('polished', 2, 2));
  backW.position.set(0, 2.3, -2.7);
  g.add(backW);

  addWallSconce(g, anims, -2.12, 2.4, 0.8, 0xffbe68, false);
  addWallSconce(g, anims, 2.12, 2.4, 0.8, 0xffbe68, false);
  addWallSconce(g, anims, 0, 2.9, -2.46, 0xd9a8ff, true);

  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  group.add(g);
  return g;
}

// =========================================================================
// BELOW-GROUND STAIRS: AMETHYST GEODE SPIRAL STAIRCASE WITH FLOATING-ORB SCONCES
// "Sconces housed floating infusibles which cast pools of amber light that caught
//  the violet facets, turning the descent into a walk through a geode." — DP p. 92
// =========================================================================
function addGeodeSpiralStair(group, anims, x, z, rotY, dirOrOpts, targetFloorId, label, pyromantic = false) {
  const g = new THREE.Group();
  const twoWay = typeof dirOrOpts === 'object' && dirOrOpts !== null;
  const upOpt = twoWay ? dirOrOpts.up : (dirOrOpts === 'up' ? { id: targetFloorId, label } : null);
  const downOpt = twoWay ? dirOrOpts.down : (dirOrOpts === 'down' ? { id: targetFloorId, label } : null);
  const radius = pyromantic ? 1.85 : 2.45;
  const wellH = 4.6;
  const sconceCol = pyromantic ? 0xff6b26 : 0xffaa3d;

  // Curved amethyst geode stairwell drum (open arch facing +Z)
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, wellH, 18, 1, true, Math.PI * 0.22, Math.PI * 1.56),
    matAmethyst('geode', 5, 2, pyromantic ? 0x2b1024 : 0x3b1875, 0.42)
  );
  drum.material.side = THREE.DoubleSide;
  drum.position.y = wellH / 2;
  g.add(drum);

  // Faceted central amethyst spiral column continuing straight through floor & ceiling
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.42, wellH + 2.4, 8),
    matAmethyst('geode', 1, 3, 0x3b1a7a, 0.35)
  );
  col.position.y = wellH / 2 - 0.6;
  g.add(col);

  const stepW = radius - 0.56;
  const stepMat = matAmethyst('geode', 1, 1, 0x35186e, 0.28);

  // Spiraling steps going UP (curving upward around left/back)
  if (upOpt) {
    for (let i = 0; i < 14; i++) {
      const a = 0.75 + (i / 14) * Math.PI * 1.95;
      const st = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.16, 0.50), stepMat);
      st.position.set(Math.cos(a) * (0.38 + stepW / 2), 0.18 + i * 0.24, Math.sin(a) * (0.38 + stepW / 2));
      st.rotation.y = -a;
      g.add(st);
    }
  }
  // Spiraling steps going DOWN (curving downward around right/back)
  if (downOpt) {
    for (let i = 0; i < 14; i++) {
      const a = 0.25 - (i / 14) * Math.PI * 1.95;
      const st = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.16, 0.50), stepMat);
      st.position.set(Math.cos(a) * (0.38 + stepW / 2), -0.08 - i * 0.19, Math.sin(a) * (0.38 + stepW / 2));
      st.rotation.y = -a;
      g.add(st);
    }
  }

  // Sconces with hovering glowing infusible orbs lining the curved geode stairwell wall! (DP p.92)
  const sconceAngles = [-Math.PI * 0.5, -Math.PI * 0.85, -Math.PI * 0.15, Math.PI * 0.72, -Math.PI * 1.28];
  sconceAngles.forEach((sa, idx) => {
    const sx = Math.cos(sa) * (radius - 0.22);
    const sz = Math.sin(sa) * (radius - 0.22);
    const sy = 1.45 + idx * 0.45;
    addWallSconce(g, anims, sx, sy, sz, sconceCol, idx < 2);
  });

  // Heavy stone doorway arch frame at the spiral threshold
  const archW = radius * 1.32;
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.6, 0.62), matAmethyst('ancient', 1, 2));
  jambL.position.set(-archW / 2, 1.8, radius * 0.88);
  g.add(jambL);
  const jambR = jambL.clone();
  jambR.position.x = archW / 2;
  g.add(jambR);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(archW + 0.85, 0.46, 0.72), matGold);
  lintel.position.set(0, 3.7, radius * 0.88);
  g.add(lintel);

  // Two-way split hitboxes (left/upper orb = UP, right/lower orb = DOWN) OR single hitbox
  if (upOpt) {
    const orbUp = new THREE.Mesh(
      new THREE.SphereGeometry(0.20, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xc28cff, emissiveIntensity: 2.2, roughness: 0.1 })
    );
    orbUp.position.set(twoWay ? -0.9 : 0, 2.95, radius * 0.96);
    g.add(orbUp);
    anims.push((t) => { orbUp.position.y = 2.95 + Math.sin(t * 2.1 + x) * 0.08; });

    const hitUp = new THREE.Mesh(new THREE.BoxGeometry(twoWay ? radius * 1.15 : radius * 2.1, 3.8, radius * 2.2), new THREE.MeshBasicMaterial({ visible: false }));
    hitUp.position.set(twoWay ? -radius * 0.55 : 0, 1.9, 0.2);
    tagInteractive(hitUp, { type: 'portal', targetFloor: upOpt.id, label: upOpt.label, direction: 'up' });
    g.add(hitUp);
  }
  if (downOpt) {
    const orbDown = new THREE.Mesh(
      new THREE.SphereGeometry(0.20, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: sconceCol, emissiveIntensity: 2.3, roughness: 0.1 })
    );
    orbDown.position.set(twoWay ? 0.9 : 0, twoWay ? 2.35 : 2.85, radius * 0.96);
    g.add(orbDown);
    anims.push((t) => { orbDown.position.y = (twoWay ? 2.35 : 2.85) + Math.sin(t * 2.1 + x + 1.5) * 0.08; });

    const hitDown = new THREE.Mesh(new THREE.BoxGeometry(twoWay ? radius * 1.15 : radius * 2.1, 3.8, radius * 2.2), new THREE.MeshBasicMaterial({ visible: false }));
    hitDown.position.set(twoWay ? radius * 0.55 : 0, 1.9, 0.2);
    tagInteractive(hitDown, { type: 'portal', targetFloor: downOpt.id, label: downOpt.label, direction: 'down' });
    g.add(hitDown);
  }

  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  group.add(g);
  return g;
}

function addReliefPanel(group, x, y, z, rotY, w, h, reliefType, lore) {
  const g = new THREE.Group();
  // Real Blender-sculpted beveled antique-gold filigree frame (corner bosses, top crystal crest & nameplate!)
  const isPortrait = reliefType.startsWith('portrait') || (h > w);
  mountArchAsset(g, isPortrait ? 'portraitFrame' : 'friezeFrame', {
    pos: [0, 0, 0],
    rot: [0, Math.PI, 0],
    scale: isPortrait ? [w / 1.35, h / 1.82, 1.0] : [w / 8.60, h / 3.80, 1.0],
  });
  const backing = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), matDarkStone);
  g.add(backing);
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: getReliefTexture(reliefType),
      roughness: 0.44,
      metalness: 0.22,
      emissive: 0x1c0f30,
      emissiveIntensity: 0.28,
    })
  );
  art.position.z = 0.04;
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
  const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.08 });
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
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 2.8), stone);
  plinth.position.y = 0.65;
  g.add(plinth);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.15, 2.8, 7), stone);
  body.position.set(0, 2.7, -0.15);
  g.add(body);
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 0), stone);
  head.position.set(0, 4.45, 0.15);
  g.add(head);
  [-0.48, 0.48].forEach(ex => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 4), stone);
    ear.position.set(ex, 5.25, 0.08);
    ear.rotation.z = -ex * 0.22;
    g.add(ear);
  });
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
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 2.2), stone);
  arm.position.set(-side * 0.55, 3.65, 1.15);
  arm.rotation.y = side * 0.25;
  g.add(arm);
  const paw = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 1.05), stone);
  paw.position.set(-side * 0.85, 3.6, 2.15);
  g.add(paw);
  anims.push((t) => { eyeMat.emissiveIntensity = 1.85 + Math.sin(t * 1.3 + side) * 0.45; });
  tagInteractive(body, {
    type: 'lore',
    title: 'Cyclopean Door Guardians',
    cite: 'The Divergent Path, pp. 86–87; The Furbidden Voyd, p. 204',
    text: 'Colossal one-eyed cat statues hewn from the same dark-veined amethyst as the ziggurat itself. Each keeps one eye open and one massive paw raised like a suspended balcony over the threshold.',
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

function addFloatingMotes(group, anims, radius, height, color = 0xc59aff, count = 110, cx = 0, cz = 0) {
  const pos = new Float32Array(count * 3);
  const baseY = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    pos[i * 3] = cx + Math.cos(a) * r;
    pos[i * 3 + 1] = 0.4 + Math.random() * (height - 0.8);
    pos[i * 3 + 2] = cz + Math.sin(a) * r;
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
    for (let i = 0; i < count; i++) p[i * 3 + 1] = baseY[i] + Math.sin(t * 0.7 + i) * 0.28;
    geo.attributes.position.needsUpdate = true;
  });
}

function buildSkyAndLandscape(group, anims, floorYOffset = 0, isApex = false) {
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
  for (let i = 0; i < 160; i++) {
    sctx.fillStyle = `rgba(255, 240, 215, ${0.3 + Math.random() * 0.7})`;
    sctx.fillRect(Math.random() * 512, Math.random() * 145, 1.5, 1.5);
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  group.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })));

  // Three Suns: Sauriat, Megolon, Nartai
  [
    { pos: [0, 62, 125], r: 7.5, col: 0xffe4a8 },
    { pos: [-92, 24, 98], r: 5.2, col: 0xffb36b },
    { pos: [96, 20, 90], r: 4.8, col: 0xf4a8ff },
  ].forEach(s => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s.r, 16, 12), new THREE.MeshBasicMaterial({ color: s.col }));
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

  // Golden Stairway ribbon on Mount Sylvest's south face (FV p.44)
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
    text: 'Seven thousand steps carved like a jagged golden ribbon into the south face of Mount Sylvest behind the Templu. Initiates climb on all fours; a bell rings every ninth step; every riser is carved with First Era claw marks.',
  });
  group.add(stairRibbon);

  // Tiered Faelspire cityscape (South & East)
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x1a132c, roughness: 0.85 });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0x4b2a7d, emissive: 0x261247, emissiveIntensity: 0.45 });
  for (let i = 0; i < 65; i++) {
    const a = (Math.random() * 1.15 - 0.15) * Math.PI;
    const dist = (isApex ? 30 : 38) + Math.random() * 68;
    const bw = 2.5 + Math.random() * 5;
    const bh = 3 + Math.random() * 14;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), i % 6 === 0 ? spireMat : cityMat);
    b.position.set(Math.cos(a) * dist, bh / 2 - 26 - floorYOffset, Math.sin(a) * dist);
    group.add(b);
  }
  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 85),
    new THREE.MeshBasicMaterial({ color: 0x9c62ff, transparent: true, opacity: 0.42 })
  );
  street.rotation.x = -Math.PI / 2;
  street.rotation.z = -0.22;
  street.position.set(16, -24.5 - floorYOffset, 62);
  group.add(street);

  // Forest Primeval (West)
  const forestMat = new THREE.MeshStandardMaterial({ color: 0x10241b, roughness: 0.95, flatShading: true });
  for (let i = 0; i < 42; i++) {
    const tx = -36 - Math.random() * 75;
    const tz = -20 + Math.random() * 95;
    const h = 7 + Math.random() * 11;
    const tree = new THREE.Mesh(new THREE.ConeGeometry(4.2, h, 5), forestMat);
    tree.position.set(tx, h / 2 - 26 - floorYOffset, tz);
    group.add(tree);
  }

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
  const walkBounds = [];
  let spawn = { x: 0, y: 1.65, z: 8, yaw: 0 };

  const addWalkRect = (w, d, cx, cz, y = 0, variant = 'amethyst', rx = 4, ry = 4) => {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), matFloor(variant, rx, ry));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, y, cz);
    floor.userData.walkable = true;
    floor.userData.walkY = y;
    group.add(floor);
    walkBounds.push({ type: 'rect', minX: cx - w / 2 + 0.8, maxX: cx + w / 2 - 0.8, minZ: cz - d / 2 + 0.8, maxZ: cz + d / 2 - 0.8, y });
    return floor;
  };

  const addWalkCircle = (r, cx, cz, y = 0, variant = 'amethyst') => {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 36), matFloor(variant, 4, 4));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, y, cz);
    floor.userData.walkable = true;
    floor.userData.walkY = y;
    group.add(floor);
    walkBounds.push({ type: 'circle', cx, cz, r: r - 0.95, y });
    return floor;
  };

  // Moody BG3 Temple-of-Shar chiaroscuro baseline on F1 benchmark; richer ambient on deep vaults
  const isSharMood = floorId === 'F1';
  group.add(new THREE.AmbientLight(isSharMood ? 0x3b2569 : 0x4b3578, isSharMood ? 0.36 : (floorId === 'B6' ? 0.68 : 0.88)));
  group.add(new THREE.HemisphereLight(isSharMood ? 0x623fa0 : 0x8a64d6, 0x10071c, isSharMood ? 0.44 : 0.68));
  setSaltStoneRoomLights([
    { x: 0, y: 4.5, z: 0, strength: 1.0 },
    { x: -8, y: 4.2, z: -6, strength: 0.9 },
    { x: 8, y: 4.2, z: 6, strength: 0.9 },
  ]);

  // -----------------------------------------------------------------------
  // EXTERIOR THRESHOLD & CYCLOPEAN DOOR GUARDIANS
  // -----------------------------------------------------------------------
  if (floorId === 'EXT') {
    spawn = { x: 0, y: 1.65, z: 19.5, yaw: 0 };

    addWalkRect(22, 16, 0, 14, 0, 'amethyst', 6, 4);
    const stepMat = matAmethyst('exterior', 3, 1);
    for (let s = 0; s < 8; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.34, 1.15), stepMat);
      st.position.set(0, s * 0.34 + 0.17, 5.5 - s * 0.92);
      st.userData.walkable = true;
      st.userData.walkY = (s + 1) * 0.34;
      group.add(st);
    }
    addWalkRect(12, 5.5, 0, -3.5, 2.72, 'amethyst', 3, 2);
    walkBounds.push({ type: 'rect', minX: -4.6, maxX: 4.6, minZ: -5.5, maxZ: 7.0, y: 1.4, ramp: { zStart: 6.0, zEnd: -1.6, yStart: 0, yEnd: 2.72 } });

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
    addLight(group, 0xffb95e, 14, 28, 0, 12.5, -5.2);

    addCyclopeanGuardian(group, anims, -4.4, 2.72, -1.6, -1);
    addCyclopeanGuardian(group, anims, 4.4, 2.72, -1.6, 1);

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
    addLight(group, 0xd99aff, 6.5, 16, 0, 5.5, -4.0);
    spawnLivingCat(group, anims, {
      coat: 'silver', role: 'patrol', speed: 1.45,
      name: 'Guild Initiate (Arriving)',
      cite: 'The Divergent Path, p. 86',
      bio: 'Padding across the Templu threshold on all fours in fresh deep-purple Guild robes beneath the gaze of the Cyclopean Door Guardians.',
      waypoints: [[-6, 13], [-2.5, 8.5], [2.5, 8.5], [6, 13]],
    });
    spawnLivingCat(group, anims, {
      coat: 'cream', role: 'patrol', speed: 1.35,
      name: 'Templu Acolyte',
      cite: 'The Divergent Path, p. 110',
      bio: 'Crossing the broad amethyst courtyard between weathered monuments and ancient cypresses.',
      waypoints: [[7, 15.5], [1, 11.5], [-5.5, 15.5]],
    });
    addFloatingMotes(group, anims, 18, 12, 0xd4a8ff, 90);
    // 360° Faelspire & Mount Sylvest Panorama + 3D parallax mountain peak & city horizon!
    addFaelspirePanorama(group, anims, { isApex: false });
  }

  // -----------------------------------------------------------------------
  // FLOOR 1 — MASSIVE GREAT TRAINING HALL + LONG ARCHMAGE PORTRAIT HALLWAY +
  //           4 ELEMENTAL PRACTICE ROOMS + EAST REFECTORY + PUBLIC READING ROOM
  // -----------------------------------------------------------------------
  else if (floorId === 'F1') {
    spawn = { x: 0, y: 1.20, z: 14.5, yaw: 0 };
    const W = 40, D = 34, H = 10.6;

    // 1. MASSIVE MAIN TRAINING & MEDITATION CHAMBER (40m x 34m x 10.6m — BG3 Temple of Shar Benchmark!)
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: W, d: D, h: H,
      wallVariant: 'polished',
      openings: {
        west: { offset: 0, w: 5.2, h: 4.8 },      // Opens into Long Archmage Portrait Hallway!
        east: { offset: -4.0, w: 5.2, h: 4.6 },   // Opens into East Wing Refectory!
      },
    });
    // Sculpted Blender baseboard plinths & cantilevered dentil crown cornices around the Great Hall
    addRoomMoldings(group, 0, 0, W, D, H);

    // Soaring 16-flute sculpted colonnade rows (with double gold rings, plinths & volute capitals!)
    [-13.5, 13.5].forEach(px => {
      [-11, -3.5, 4, 11].forEach(pz => addPillar(group, px, pz, H, 0.72, 'polished'));
    });

    // Monumental vaulted coffered ceiling rib beams spanning across the Great Hall between colonnades!
    const beamStone = matAmethyst('ancient', 4, 1, 0x150826, 0.14);
    [-11, -3.5, 4, 11].forEach((bz) => {
      addWall(group, W - 0.6, 0.78, 0.95, 0, H - 0.39, bz, beamStone);
      addWall(group, W - 0.6, 0.10, 1.06, 0, H - 0.80, bz, matGold);
    });
    [-13.5, 13.5].forEach((bx) => {
      addWall(group, 0.92, 0.72, D - 0.6, bx, H - 0.36, 0, beamStone);
      addWall(group, 1.02, 0.09, D - 0.6, bx, H - 0.74, 0, matGold);
    });

    // 9 Hanging Sculpted Inverted-Claw Braziers pulsing in unison (DP p.88) + Himalayan salt-stone wall illumination!
    const f1Braziers = [
      [-9, -9], [0, -9], [9, -9],
      [-9, 0],  [0, 0],  [9, 0],
      [-9, 9],  [0, 9],  [9, 9],
    ];
    f1Braziers.forEach(([bx, bz]) => {
      addInvertedClawBrazier(group, anims, bx, H - 1.5, bz, 1.42);
      addLight(group, 0xff9f43, 14.5, 28, bx, H - 2.6, bz);
    });
    // Drive real backlit Himalayan salt-stone subsurface glow from F1's braziers + portrait corridor!
    setSaltStoneRoomLights([
      { x: -13, y: 5.5, z: -9,  strength: 1.25 },
      { x:  13, y: 5.5, z: -9,  strength: 1.25 },
      { x: -13, y: 5.5, z:  9,  strength: 1.25 },
      { x:  13, y: 5.5, z:  9,  strength: 1.25 },
      { x:   0, y: 6.2, z:  0,  strength: 1.35 },
      { x: -28, y: 3.4, z:  0,  strength: 1.15 },
      { x: -42, y: 3.4, z:  0,  strength: 1.15 },
      { x:  29, y: 3.8, z: -4,  strength: 1.15 },
    ]);

    // Central cat-proportioned stepped amethyst dais ringed in firelight (DP p.89)
    const daisBase = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 5.05, 0.22, 12), matAmethyst('ancient', 2, 1));
    daisBase.position.set(0, 0.11, -1.5);
    group.add(daisBase);
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.05, 4.35, 0.24, 12), matAmethyst('polished', 2, 1));
    dais.position.set(0, 0.34, -1.5);
    tagInteractive(dais, {
      type: 'lore',
      title: 'The Great Hall Dais',
      cite: 'The Divergent Path, pp. 89–91',
      text: 'At the center of the vast ground-floor training hall, ringed in firelight beneath nine pulsing fire-orb braziers. Here Firetooth, Bushymane, and Spottedlegs welcome new Initiates to the Four Pillars: Vigilance, Restraint, Stewardship, and Silence.',
    });
    group.add(dais);
    const daisRim = new THREE.Mesh(new THREE.TorusGeometry(4.12, 0.085, 10, 40), matGold);
    daisRim.rotation.x = Math.PI / 2;
    daisRim.position.set(0, 0.465, -1.5);
    group.add(daisRim);
    const daisRimLow = new THREE.Mesh(new THREE.TorusGeometry(4.72, 0.07, 10, 40), matGold);
    daisRimLow.rotation.x = Math.PI / 2;
    daisRimLow.position.set(0, 0.225, -1.5);
    group.add(daisRimLow);

    // Floating practice amethyst dodecahedrons (Sory'n's affinity test, DP pp.96-100)
    [[-6.8, 3.2], [6.8, 3.2]].forEach(([dx, dz], idx) => {
      const dodec = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({ color: 0x5c24a8, emissive: 0x3a1072, emissiveIntensity: 0.85, roughness: 0.12, metalness: 0.38 })
      );
      dodec.position.set(dx, 1.32, dz);
      tagInteractive(dodec, {
        type: 'lore',
        title: idx === 0 ? 'Infusible Amethyst Dodecahedron (Affinity Test)' : 'Gnotic Well Training Orb',
        cite: 'The Divergent Path, pp. 96–100',
        text: 'Used by Senior Instructor Syrass to draw out each Magician’s true elemental Affinity. During Sory’n’s test, one dodecahedron liquefied like heated glass and exploded a ceiling brazier into obsidian shards.',
      });
      group.add(dodec);
      anims.push((t) => {
        dodec.rotation.y = t * 0.7 + idx;
        dodec.rotation.x = t * 0.4;
        dodec.position.y = 1.32 + Math.sin(t * 2.0 + idx) * 0.14;
      });
    });

    // Three colossal gold-leaf friezes in sculpted 3D gilded filigree frames high on the Great Hall walls (DP p.88)
    addReliefPanel(group, -W / 2 + 0.45, 6.6, -8.5, Math.PI / 2, 8.6, 3.8, 'illumination', {
      title: 'Frieze I · The Illumination of the First Magicians',
      cite: 'The Divergent Path, p. 88',
      text: 'Nine figures stand in a ring, paws upraised beneath Leoran the Creator—an enormous celestial cat parting the clouds, breath of light igniting First Era glyphs in the ground.',
    });
    addReliefPanel(group, -W / 2 + 0.45, 6.6, 8.5, Math.PI / 2, 8.6, 3.8, 'binding', {
      title: 'Frieze II · The Binding of Crown and Guild',
      cite: 'The Divergent Path, p. 88',
      text: 'A king and an archmagus stand side by side on a raised dais, paws pressed to a crystal orb radiating Voreath over every caste of Nyandor.',
    });
    addReliefPanel(group, W / 2 - 0.45, 6.6, -4.0, -Math.PI / 2, 8.6, 3.8, 'pact', {
      title: 'Frieze III · The Pact of the Nine',
      cite: 'The Divergent Path, pp. 88, 120',
      text: 'Nine mages beneath a rifted sky, tails braided in a closed loop around a jagged hovering Voreath glyph. Directly beneath its tapestry opens the passage to the East Wing Refectory.',
    });

    // 2. LONG ARCHMAGE PORTRAIT HALLWAY (WEST WING: x = -20 to -48, 28m long! DP p.172)
    addArchBridge(group, walkBounds, -20, 0, 2.2, 4.6);
    buildBoxRoom(group, walkBounds, {
      cx: -34, cz: 0, w: 28, d: 6.0, h: 5.4,
      wallVariant: 'polished',
      skipWalls: { east: true },
      openings: {
        north: { offset: -6.5, w: 3.4, h: 3.6 },  // Opens to Pyromancy Room (NW)
        south: { offset: -6.5, w: 3.4, h: 3.6 },  // Opens to Aeromancy Room (SW)
        west:  { offset: 0,    w: 4.0, h: 3.8 },  // Opens to Hydromancy & Nyandimancy Annex!
      },
    });
    addRoomMoldings(group, -34, 0, 28, 6.0, 5.4, { east: true });
    // Sculpted ceiling ribs along the 28m Portrait Gallery
    [-24, -29, -34, -39, -44].forEach((rx) => {
      addWall(group, 0.42, 0.36, 5.8, rx, 5.22, 0, beamStone);
      addWall(group, 0.48, 0.06, 5.8, rx, 5.02, 0, matGold);
    });
    // 10 solemn Archmage portraits using ALL 6 baroque oil paintings inside sculpted 3D gilded filigree frames!
    const archmagePlaceholders = [
      'Archmage Vaelor Greytail · Early Second Era',
      'Archmage Syrina Nightpaw · Reconstruction Era',
      'Archmage K’vorn Silvermane · Second War of Accession',
      'Archmage M’irra Shadowcowl · Keeper of the Pact',
      'Archmage T’elani Patchfur · House of Tol Lineage',
      'Archmage L’saan Pale-Eye · First Era Elder',
      'Archmage R’kael Ambercrest · Keeper of the Rolls',
      'Archmage N’yara Velvetcloak · Master of the Four',
      'Archmage D’oren Ashwhisker · Predecessor to Orachys',
      'Archmage Denidrata Sol · Struck from Record (First Era)',
    ];
    const portraitTypes = ['portrait', 'portrait2', 'portrait3', 'portrait4', 'portrait5', 'portrait6'];
    [-23.5, -27.5, -31.5, -35.5, -44.5].forEach((px, i) => {
      const pN = portraitTypes[(i * 2) % portraitTypes.length];
      const pS = portraitTypes[(i * 2 + 1) % portraitTypes.length];
      addReliefPanel(group, px, 2.35, -2.68, 0, 1.72, 2.28, pN, {
        title: archmagePlaceholders[i * 2],
        cite: 'The Divergent Path, p. 172 · Archmage Gallery',
        text: 'Long side hall lined with doors and portraits of former Archmages in Nyandorian purple and gold-trimmed robes, faces set in withering solemnity.',
      });
      addReliefPanel(group, px, 2.35, 2.68, Math.PI, 1.72, 2.28, pS, {
        title: archmagePlaceholders[i * 2 + 1],
        cite: 'The Divergent Path, p. 172 · Archmage Gallery',
        text: 'Solemn former Archmage portrait along the West Portrait Corridor, framed in gilded filigree beneath glowing orb sconces.',
      });
      addWallSconce(group, anims, px, 3.88, -2.68, 0xffb054, i % 2 === 0, Math.PI);
      addWallSconce(group, anims, px, 3.88, 2.68, 0xffb054, false, 0);
    });
    addLight(group, 0xffb05c, 9.5, 20, -26, 4.3, 0);
    addLight(group, 0xffb05c, 9.5, 20, -40, 4.3, 0);

    // 3. ELEMENTAL PRACTICE ROOM A (NORTH-WEST OFF PORTRAIT HALL): PYROMANCY CHAMBER (DP p.119)
    addArchBridge(group, walkBounds, -40.5, -3.0, 3.0, 2.0);
    buildBoxRoom(group, walkBounds, {
      cx: -40.5, cz: -8.5, w: 11, d: 11, h: 5.4,
      wallVariant: 'scorched',
      emissive: 0x260b06,
      emissiveInt: 0.25,
      openings: { south: { offset: 0, w: 3.4, h: 3.6 } },
    });
    const pyroCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xff5a1f, emissiveIntensity: 2.8 })
    );
    pyroCore.position.set(-40.5, 1.55, -9.2);
    tagInteractive(pyroCore, {
      type: 'lore',
      title: 'Pyromancy Practice Chamber (Blackened Amethyst)',
      cite: 'The Divergent Path, p. 119',
      text: 'A corner chamber whose amethyst walls are blackened from centuries of Pyromancy. “We do not seek a wildfire. We seek the compressed heart of a star, a pinpoint of impossible heat that can turn steel to slag.”',
    });
    group.add(pyroCore);
    addLight(group, 0xff6b26, 12, 17, -40.5, 2.6, -9.2);
    anims.push((t) => { pyroCore.scale.setScalar(0.9 + Math.sin(t * 4.5) * 0.13); });

    // 4. ELEMENTAL PRACTICE ROOM B (WEST END OF PORTRAIT HALL): HYDROMANCY BAY (DP p.172)
    addArchBridge(group, walkBounds, -48.0, 0, 2.2, 4.2);
    buildBoxRoom(group, walkBounds, {
      cx: -54.5, cz: -4.5, w: 13, d: 15, h: 5.6,
      wallVariant: 'polished',
      openings: { east: { offset: 4.5, w: 4.2, h: 3.8 }, south: { offset: 0, w: 4.0, h: 3.8 } },
    });
    addRoomMoldings(group, -54.5, -4.5, 13, 15, 5.6);
    mountArchAsset(group, 'hydroBasin', {
      pos: [-55.0, 0, -6.5],
      scale: 1.0,
      interactive: {
        type: 'lore',
        title: 'Hydromancy Practice Bay · Ornate Brass Basin',
        cite: 'The Divergent Path, p. 172',
        text: 'Through an open door off the Archmage Portrait Hall, Chartru’el Duskyfur stands heel-hock deep in water before a brass basin, drawing a coiling stream of water arcing toward the ceiling.',
      },
    });
    const waterArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.13, 12, 32, Math.PI * 1.45),
      new THREE.MeshStandardMaterial({ color: 0x6ecbff, emissive: 0x298cff, emissiveIntensity: 1.8, transparent: true, opacity: 0.85, roughness: 0.08 })
    );
    waterArc.position.set(-55.0, 2.05, -6.5);
    group.add(waterArc);
    addLight(group, 0x52b6ff, 11, 17, -55.0, 2.8, -6.5);
    anims.push((t) => { waterArc.rotation.y = t * 1.6; waterArc.rotation.z = Math.sin(t * 1.2) * 0.35; });

    // 5. ELEMENTAL PRACTICE ROOM C (SOUTH OF HYDROMANCY BAY): NYANDIMANCY FORGE BAY (DP p.172)
    addArchBridge(group, walkBounds, -54.5, 3.0, 3.6, 2.0);
    buildBoxRoom(group, walkBounds, {
      cx: -54.5, cz: 9.0, w: 13, d: 12, h: 5.6,
      wallVariant: 'ancient',
      openings: { north: { offset: 0, w: 4.0, h: 3.8 } },
    });
    addRoomMoldings(group, -54.5, 9.0, 13, 12, 5.6);
    mountArchAsset(group, 'nyandiAnvil', {
      pos: [-54.5, 0, 9.5],
      scale: 1.0,
      interactive: {
        type: 'lore',
        title: 'Nyandimancy Training Bay · Blacksteel Anvil & Cracked Hammer',
        cite: 'The Divergent Path, p. 172',
        text: 'Across from the Hydromancy basin in a separate training bay, Leba Whitebelly hovers over a block of blacksteel and a cracked hammer, guiding a glimmer of Nyandimantic energy into its haft.',
      },
    });
    addLight(group, 0xe5b85c, 10.5, 17, -54.5, 2.8, 9.5);

    // 6. ELEMENTAL PRACTICE ROOM D (SOUTH-WEST OFF PORTRAIT HALL): AEROMANCY CHAMBER
    addArchBridge(group, walkBounds, -40.5, 3.0, 3.0, 2.0);
    buildBoxRoom(group, walkBounds, {
      cx: -40.5, cz: 8.5, w: 11, d: 11, h: 5.4,
      wallVariant: 'polished',
      openings: { north: { offset: 0, w: 3.4, h: 3.6 } },
    });
    const windRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.075, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.65 })
    );
    windRing.position.set(-40.5, 1.95, 8.8);
    tagInteractive(windRing, {
      type: 'lore',
      title: 'Aeromancy Practice Chamber',
      cite: 'The Divergent Path, p. 96',
      text: 'High-draft stone chamber for shaping stray air currents without snuffing neighboring flames. “Wind is an escape artist, Magician Whitepeet. Again.”',
    });
    group.add(windRing);
    addLight(group, 0xb8dcff, 9.5, 16, -40.5, 3.2, 8.8);
    anims.push((t) => { windRing.rotation.x = Math.PI / 2 + Math.sin(t * 1.6) * 0.4; windRing.rotation.z = t * 1.4; });

    // 7. EAST WING REFECTORY (DP p.120: windowless chamber w/ cat-scaled carved oak tables & velvet benches!)
    addArchBridge(group, walkBounds, 20.0, -4.0, 2.4, 4.6);
    buildBoxRoom(group, walkBounds, {
      cx: 30.0, cz: -4.0, w: 20, d: 15, h: 5.8,
      wallVariant: 'ancient',
      skipWalls: { west: true },
      openings: { south: { offset: -4.0, w: 4.0, h: 3.8 } },
    });
    addRoomMoldings(group, 30.0, -4.0, 20, 15, 5.8, { west: true });
    const refLore = {
      type: 'lore',
      title: 'East Wing Refectory Tables',
      cite: 'The Divergent Path, p. 120',
      text: 'Windowless east-wing dining hall lit by Voreathic baubles in bronze sconces. Cat-proportioned carved oak tables & velvet benches polished smooth by generations of purple robes.',
    };
    [-7.4, -0.6].forEach((tz) => {
      [24.8, 28.2, 31.6].forEach((tx) => {
        mountArchAsset(group, 'catTable', { pos: [tx, 0, tz], interactive: refLore });
        mountArchAsset(group, 'catBench', { pos: [tx, 0, tz - 0.92] });
        mountArchAsset(group, 'catBench', { pos: [tx, 0, tz + 0.92] });
      });
    });
    const refDais = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.36, 12.5), matAmethyst('polished', 1, 3));
    refDais.position.set(37.6, 0.18, -4.0);
    group.add(refDais);
    addReliefPanel(group, 39.65, 3.15, -4.0, -Math.PI / 2, 9.2, 3.6, 'ascension', {
      title: 'The Ascension Fresco',
      cite: 'The Divergent Path, p. 120',
      text: 'Above the senior instructors’ platform in the Refectory: Leoran’s paw stretched skyward, fur like fire, Voreath swirling in fractal ribbons shedding First Era script.',
    });
    addLight(group, 0xffaa52, 12, 24, 30.0, 4.6, -4.0);
    [[24, -11.2, Math.PI], [34, -11.2, Math.PI], [24, 3.2, 0], [34, 3.2, 0]].forEach(([sx, sz, r]) => addWallSconce(group, anims, sx, 3.2, sz, 0xffaa44, true, r));

    // 8. PUBLIC READING ROOM (SOUTH-EAST WING, cat-scaled oak study tables & benches)
    addArchBridge(group, walkBounds, 26.0, 3.5, 3.6, 2.0);
    buildBoxRoom(group, walkBounds, {
      cx: 28.0, cz: 10.0, w: 15, d: 13, h: 5.4,
      wallVariant: 'polished',
      openings: { north: { offset: -2.0, w: 4.0, h: 3.8 } },
    });
    addRoomMoldings(group, 28.0, 10.0, 15, 13, 5.4);
    const readLore = {
      type: 'lore',
      title: 'Floor One · The Public Reading Room',
      cite: 'templu-archives/OPEN.md (B3)',
      text: 'Where the Magical Guild of Voreath lays out its sanitized public record—Unified Vulgate decrees, masonry ledgers, and heavily redacted folios—while hiding the deeper Archives beneath the stone door.',
    };
    [26.2, 29.6].forEach((tx) => {
      mountArchAsset(group, 'catTable', { pos: [tx, 0, 10.0], interactive: readLore });
      mountArchAsset(group, 'catBench', { pos: [tx, 0, 9.08] });
      mountArchAsset(group, 'catBench', { pos: [tx, 0, 10.92] });
    });
    addScrollStackUnit(group, 34.4, 10.0, -Math.PI / 2, 9.5, 4.4, 1.1, 'scrolls');
    addLight(group, 0xffc675, 10.5, 18, 28.0, 4.2, 10.0);

    // STAIRS ON F1:
    //  - ABOVE-GROUND: Square-Oriented Staircase with Landings (NW corner of Great Hall -> F2!)
    addSquareLandingStaircase(group, anims, -15.5, -13.6, 0, 'up', 'F2', '▲ Ascend Square Landing Staircase to F2 · Classrooms & Labs');
    //  - BELOW-GROUND: Heavy Stone Door at far North end -> Geode Spiral Staircase with Glowing Orb Sconces -> B1!
    addGeodeSpiralStair(group, anims, 0, -14.2, 0, 'down', 'B1', '▼ Descend Geode Spiral Staircase to B1 · Archivist K’aelen’s Desk', false);
    //  - SOUTH EXIT: Massive Double Doors -> EXT
    const exitDoor = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 5.6, 0.55),
      new THREE.MeshStandardMaterial({ map: getOakDoorTexture(), color: 0x8e6ec2, roughness: 0.45 })
    );
    exitDoor.position.set(0, 2.8, D / 2 - 0.42);
    tagInteractive(exitDoor, { type: 'portal', targetFloor: 'EXT', label: 'Step Outside → Threshold & Cyclopean Door Guardians', direction: 'out' });
    group.add(exitDoor);

    // === LIVING PURPLE-ROBED CATS ON FLOOR 1 ===
    // Quadruped patrols across Great Hall & down the Archmage Portrait Hallway (DP p.95: "We walk in the Templu")
    spawnLivingCat(group, anims, {
      coat: 'silver', role: 'patrol', speed: 1.55, pauseDuration: 3.5, castsOrbAtPause: true, orbColor: 0x9b5eff,
      name: 'Guild Initiate · Great Hall Patrol',
      cite: 'The Divergent Path, pp. 95–96',
      bio: 'Pads on all fours across the massive training hall, pausing periodically to rise onto hind legs and practice hovering a Voreath orb.',
      waypoints: [[-10, 8], [8, 8], [10, -7], [-10, -7]],
    });
    spawnLivingCat(group, anims, {
      coat: 'cream', role: 'patrol', speed: 1.50, pauseDuration: 2.8, searchesAtPause: true,
      name: 'Templu Acolyte · Portrait Hallway',
      cite: 'The Divergent Path, p. 172',
      bio: 'Hurrying on all fours down the long corridor lined with portraits of former Archmages, rising onto hind legs to check open practice bays.',
      waypoints: [[-18, 0], [-30, 0], [-45, 0], [-30, 0]],
    });
    spawnLivingCat(group, anims, {
      coat: 'calico', role: 'patrol', speed: 1.4,
      name: 'Refectory Steward Apprentice',
      cite: 'The Divergent Path, p. 120',
      bio: 'Padding on all fours between the Great Training Hall and the windowless East Wing Refectory.',
      waypoints: [[14, -4], [25, -4], [32, -4], [25, -4]],
    });
    // Hind-leg Orb Casters in Great Hall & Elemental Practice Rooms!
    spawnLivingCat(group, anims, {
      coat: 'soryn', role: 'orb_caster', x: -5.4, z: 3.8, rotY: 0.4, orbColor: 0xff6b26,
      name: 'Sory’n of Tol · Affinity Practice (Pyromancy)',
      cite: 'The Divergent Path, pp. 96–100',
      bio: 'Standing on hind legs in the Great Hall, forepaws tracing slow arcs as intense Pyromantic heat shimmers between her claws.',
    });
    spawnLivingCat(group, anims, {
      coat: 'firetooth', role: 'orb_caster', x: 5.8, z: 4.0, rotY: -0.5, orbColor: 0xffc857, goldTrim: true,
      name: 'Senior Instructor Syrass · Demonstration',
      cite: 'The Divergent Path, pp. 94–96',
      bio: 'Standing upright in gold-trimmed purple robes, demonstrating controlled Voreath orb suspension to the new graduating class.',
    });
    spawnLivingCat(group, anims, {
      coat: 'soryn', role: 'orb_caster', x: -40.5, z: -7.2, rotY: 0, orbColor: 0xff5a1f,
      name: 'Pyromancy Apprentice · Blackened Chamber',
      cite: 'The Divergent Path, p. 119',
      bio: 'Compressing a pinpoint of star-hot Pyromantic Voreath between forepaws inside the soot-blackened corner chamber.',
    });
    spawnLivingCat(group, anims, {
      coat: 'chartruel', role: 'orb_caster', x: -53.2, z: -6.5, rotY: Math.PI / 2, orbColor: 0x52b6ff,
      name: 'Chartru’el Duskyfur · Hydromancy Bay',
      cite: 'The Divergent Path, p. 172',
      bio: 'Standing on hind legs before the brass basin, drawing a luminous stream of water skyward.',
    });
    spawnLivingCat(group, anims, {
      coat: 'leba', role: 'orb_caster', x: -52.8, z: 9.5, rotY: Math.PI / 2, orbColor: 0xe8b954,
      name: 'Leba Whitebelly · Nyandimancy Forge',
      cite: 'The Divergent Path, p. 172',
      bio: 'Upright on hind legs above the blacksteel block and cracked hammer, guiding golden Nyandimantic resonance into the haft.',
    });
    // Meditating Initiates in Null-State rows
    [[-11.5, 4.5], [-11.5, 1.5], [11.5, 4.5]].forEach(([mx, mz], i) => {
      spawnLivingCat(group, anims, {
        coat: i === 0 ? 'calico' : i === 1 ? 'silver' : 'cream',
        role: 'meditate', x: mx, z: mz, rotY: mx < 0 ? -Math.PI / 2 : Math.PI / 2,
        name: 'Initiates in Null-State Meditation',
        cite: 'The Divergent Path, pp. 95, 172, 363',
        bio: 'Seated in calm meditative rows, soft chitters rippling through the hall as their breath anchors into the Gnotic Well.',
      });
    });
    addFloatingMotes(group, anims, 18, H, 0xe8c47a, 135);
  }

  // -----------------------------------------------------------------------
  // FLOOR 2 — MULTI-ROOM: LECTURE HALL + INFUSION LAB (W) + INITIATES' QUARTERS (E) + SYRASS OFFICE (N)
  // -----------------------------------------------------------------------
  else if (floorId === 'F2') {
    spawn = { x: 0, y: 1.65, z: 7.2, yaw: 0 };
    const H = 5.8;
    // Central Hardwood Lecture Hall (FV p.43)
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 18, d: 18, h: H,
      wallVariant: 'polished',
      floorVariant: 'wood',
      openings: {
        west: { offset: 0, w: 4.2, h: 3.8 },
        east: { offset: 0, w: 4.2, h: 3.8 },
        north: { offset: 0, w: 4.2, h: 3.8 },
      },
    });
    const axmarDais = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.5, 2.4), matWood);
    axmarDais.position.set(0, 0.25, -4.5);
    tagInteractive(axmarDais, {
      type: 'lore',
      title: 'Second-Floor Lecture Hall & Professor’s Dais',
      cite: 'The Furbidden Voyd, p. 43; The Divergent Path, p. 110',
      text: 'Polished hardwood classroom floor beneath violet-tinted windows, where Second-Year lectures teach that “the realm itself is an infusible object, and every spell cast alters its nature.”',
    });
    group.add(axmarDais);
    addInvertedClawBrazier(group, anims, 0, H - 1.1, 0, 1.0);
    addLight(group, 0xffbe68, 8.5, 20, 0, H - 2.0, 0);

    // West Wing: Infusibles & Gnotic Calibration Lab
    addArchBridge(group, walkBounds, -9, 0, 2.2, 3.8, 'amethyst');
    buildBoxRoom(group, walkBounds, {
      cx: -16.5, cz: 0, w: 15, d: 14, h: H,
      wallVariant: 'geode',
      openings: { east: { offset: 0, w: 4.2, h: 3.8 } },
    });
    const labTbl = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.95, 2.2), matAmethyst('polished', 2, 1));
    labTbl.position.set(-16.5, 0.475, 0);
    tagInteractive(labTbl, {
      type: 'lore',
      title: 'Infusibles & Gnotic Calibration Lab',
      cite: 'The Divergent Path, pp. 109–110',
      text: 'Bench racks of raw amethyst dodecahedrons, crystalline resonators, and weapon-grade blacksteel pike tips awaiting elemental infusion at scale.',
    });
    group.add(labTbl);
    [-19, -16.5, -14].forEach((lx, i) => {
      const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ color: 0xc58cff, emissive: 0x7d36e0, emissiveIntensity: 1.6 }));
      orb.position.set(lx, 1.45, 0);
      group.add(orb);
      anims.push((t) => { orb.rotation.y = t + i; orb.position.y = 1.45 + Math.sin(t * 2 + i) * 0.1; });
    });
    addLight(group, 0xb275ff, 8, 16, -16.5, 3.8, 0);

    // East Wing: Initiates' Study & Robing Wing
    addArchBridge(group, walkBounds, 9, 0, 2.2, 3.8, 'wood');
    buildBoxRoom(group, walkBounds, {
      cx: 16.5, cz: 0, w: 15, d: 14, h: H,
      wallVariant: 'polished',
      floorVariant: 'wood',
      openings: { west: { offset: 0, w: 4.2, h: 3.8 } },
    });
    [-3.2, 3.2].forEach(dz => {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.85, 1.6), matWood);
      desk.position.set(16.5, 0.425, dz);
      tagInteractive(desk, {
        type: 'lore',
        title: 'Initiates’ Study & Robing Wing',
        cite: 'The Divergent Path, p. 114',
        text: 'Rows of study tables and wardrobe alcoves stocked with deep-purple Guild robes, training scrolls, and elemental pawsition primers.',
      });
      group.add(desk);
    });
    addLight(group, 0xffbe70, 7.5, 16, 16.5, 3.8, 0);

    // North Room: Senior Instructor Syrass's Office & Briefing Room
    addArchBridge(group, walkBounds, 0, -9, 3.8, 2.2, 'amethyst');
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: -14.5, w: 12, d: 11, h: H,
      wallVariant: 'polished',
      openings: { south: { offset: 0, w: 4.2, h: 3.8 } },
    });
    const syrDesk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 1.6), matWood);
    syrDesk.position.set(0, 0.45, -16.2);
    tagInteractive(syrDesk, {
      type: 'lore',
      title: 'Senior Instructor Syrass’s Office',
      cite: 'The Divergent Path, pp. 94–100',
      text: 'Private study of Senior Instructor Syrass—ash-furred master of Affinity discovery. On his desk rests a cooled shard of black obsidian pocketed from Sory’n’s shattered dodecahedron.',
    });
    group.add(syrDesk);
    addLight(group, 0xffb862, 6.5, 14, 0, 3.8, -14.5);

    // ONE unified Square-Oriented Landing Stairwell (Left flight ▲ F3, Right flight ▼ F1)
    addSquareLandingStaircase(group, anims, -5.8, 6.2, Math.PI, {
      up:   { id: 'F3', label: '▲ Ascend Square Staircase to F3 · Battle Gallery' },
      down: { id: 'F1', label: '▼ Descend Square Staircase to F1 · Great Training Hall' },
    });
    spawnLivingCat(group, anims, {
      coat: 'silver', role: 'patrol', speed: 1.5,
      name: 'Second-Year Initiate · F2 Hall',
      waypoints: [[-12, 0], [0, 3], [12, 0], [0, -5]],
    });
    spawnLivingCat(group, anims, {
      coat: 'calico', role: 'orb_caster', x: -16.5, z: 2.4, rotY: 0, orbColor: 0xb275ff,
      name: 'Infusion Lab Apprentice',
      cite: 'The Divergent Path, p. 109',
      bio: 'Standing on hind legs calibrating an infusible amethyst dodecahedron at the West Lab bench.',
    });
    spawnLivingCat(group, anims, {
      coat: 'cream', role: 'stack_searcher', x: 16.5, z: 1.8, rotY: Math.PI,
      name: 'Studying Initiate · East Wing',
      bio: 'Standing on hind legs reviewing Second-Year pawsition scrolls in the Initiates’ study wing.',
    });
    addFloatingMotes(group, anims, 14, H, 0xdcb8ff, 90);
  }

  // -----------------------------------------------------------------------
  // FLOOR 3 — MULTI-ROOM: BATTLE GALLERY + WAR OF ACCESSION ROOM (W) + INSTRUCTORS' LOUNGE (E)
  // -----------------------------------------------------------------------
  else if (floorId === 'F3') {
    spawn = { x: 0, y: 1.65, z: 6.5, yaw: 0 };
    const H = 6.0;
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 17, d: 17, h: H,
      wallVariant: 'polished',
      openings: { west: { offset: 0, w: 4.0, h: 3.8 }, east: { offset: 0, w: 4.0, h: 3.8 } },
    });
    addReliefPanel(group, 0, 3.2, -8.1, 0, 7.6, 3.4, 'battles', {
      title: 'Grand Frieze of Ancient Battles',
      cite: 'The Divergent Path, p. 363',
      text: 'Friezes of ancient battles and tapestries of forgotten Archmages line this gallery along the polished amethyst staircases rising toward the Council peak.',
    });
    [-4.2, 4.2].forEach(px => {
      addReliefPanel(group, px, 2.8, 8.1, Math.PI, 2.3, 3.0, 'portrait', {
        title: 'Tapestry of a Forgotten Archmage',
        cite: 'The Divergent Path, p. 363',
        text: 'Woven in deep violet and gold thread—an Archmage whose full deeds now sleep six floors below in the Vault.',
      });
    });
    addInvertedClawBrazier(group, anims, 0, H - 1.1, 0, 1.0);
    addLight(group, 0xffb562, 8.5, 20, 0, H - 2.0, 0);

    // West Room: Hall of the Second War of Accession
    addArchBridge(group, walkBounds, -8.5, 0, 2.2, 3.8);
    buildBoxRoom(group, walkBounds, {
      cx: -15.0, cz: 0, w: 13, d: 13, h: H,
      wallVariant: 'ancient',
      openings: { east: { offset: 0, w: 4.0, h: 3.8 } },
    });
    const warTbl = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.9, 3.2), matAmethyst('polished', 2, 1));
    warTbl.position.set(-15.0, 0.45, 0);
    tagInteractive(warTbl, {
      type: 'lore',
      title: 'Hall of the Second War of Accession',
      cite: 'The Divergent Path, p. 173',
      text: 'Campaign tables, Voreath-tipped ceremonial pikes, and Guild battle charts documenting the decisive victory over Irlandia at Shavetail Gorge.',
    });
    group.add(warTbl);
    addLight(group, 0xd48cff, 7, 15, -15.0, 3.8, 0);

    // East Room: Senior Instructors' Lounge & Council Archive Study
    addArchBridge(group, walkBounds, 8.5, 0, 2.2, 3.8);
    buildBoxRoom(group, walkBounds, {
      cx: 15.0, cz: 0, w: 13, d: 13, h: H,
      wallVariant: 'polished',
      floorVariant: 'wood',
      openings: { west: { offset: 0, w: 4.0, h: 3.8 } },
    });
    addScrollStackUnit(group, 20.4, 0, -Math.PI / 2, 9.5, 4.6, 1.1, 'scrolls', {
      title: 'Senior Instructors’ Study & Treatise Shelves',
      cite: 'The Divergent Path, p. 120',
      text: 'Private reference volumes and cushions reserved for Senior Instructors between lectures and training drills.',
    });
    addLight(group, 0xffbe6b, 7.5, 15, 15.0, 3.8, 0);

    // ONE unified Square-Oriented Landing Stairwell (Left flight ▲ F4, Right flight ▼ F2)
    addSquareLandingStaircase(group, anims, -5.2, -5.8, 0, {
      up:   { id: 'F4', label: '▲ Ascend Square Staircase to F4 · Gnotic Cloisters' },
      down: { id: 'F2', label: '▼ Descend Square Staircase to F2 · Classrooms & Labs' },
    });
    spawnLivingCat(group, anims, {
      coat: 'elder', role: 'patrol', speed: 1.35, goldTrim: true,
      name: 'Senior Guild Historian',
      waypoints: [[-12, 0], [0, 2], [12, 0], [0, -2]],
    });
    addFloatingMotes(group, anims, 11, H, 0xe8c47a, 80);
  }

  // -----------------------------------------------------------------------
  // FLOOR 4 — MULTI-ROOM: GNOTIC RESONANCE HALL + MEDITATION CELLS (W) + ORACHYS STUDY (E)
  // -----------------------------------------------------------------------
  else if (floorId === 'F4') {
    spawn = { x: 0, y: 1.65, z: 6.2, yaw: 0 };
    const H = 5.8;
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 16, d: 16, h: H,
      wallVariant: 'geode',
      emissive: 0x3b1b78,
      emissiveInt: 0.36,
      openings: { west: { offset: 0, w: 3.8, h: 3.6 }, east: { offset: 0, w: 3.8, h: 3.6 } },
    });
    [2.0, 3.6, 5.2].forEach(r => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 8, 48), matGold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      group.add(ring);
    });
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.92, 0),
      new THREE.MeshStandardMaterial({ color: 0xd9b0ff, emissive: 0x9b4dff, emissiveIntensity: 2.0, roughness: 0.1 })
    );
    core.position.set(0, 2.35, 0);
    tagInteractive(core, {
      type: 'lore',
      title: 'The Gnotic Well · Three-Thousand-Year Reservoir',
      cite: 'The Divergent Path, pp. 96, 109–110',
      text: '“It’s not the suns powering this place. It’s us. The temple is a gnotic well, built to hold Voreath.” Every spell ever cast within these amethyst walls charges the crystal core.',
    });
    group.add(core);
    anims.push((t) => { core.rotation.y = t * 0.6; core.position.y = 2.35 + Math.sin(t * 1.6) * 0.16; });
    addLight(group, 0xb270ff, 11, 20, 0, 3.4, 0);

    // West Room: Silent Null-State Meditation Cells
    addArchBridge(group, walkBounds, -8, 0, 2.2, 3.6);
    buildBoxRoom(group, walkBounds, {
      cx: -13.5, cz: 0, w: 11, d: 12, h: H,
      wallVariant: 'geode',
      emissive: 0x26104d,
      emissiveInt: 0.28,
      openings: { east: { offset: 0, w: 3.8, h: 3.6 } },
    });
    [-3.2, 0, 3.2].forEach(mz => {
      const matCushion = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.22, 16), matRobe);
      matCushion.position.set(-15.5, 0.11, mz);
      tagInteractive(matCushion, {
        type: 'lore',
        title: 'Null-State Meditation Cell',
        cite: 'The Divergent Path, pp. 95–96, 172',
        text: 'Quiet alcoves where Magicians anchor to their breath until spontaneous chitters signal the Null State—charging the amethyst diamond in silence.',
      });
      group.add(matCushion);
    });
    addLight(group, 0x9f64ff, 6.5, 14, -13.5, 3.4, 0);

    // East Room: Archmage Orachys's Private Templu Study
    addArchBridge(group, walkBounds, 8, 0, 2.2, 3.6);
    buildBoxRoom(group, walkBounds, {
      cx: 13.5, cz: 0, w: 11, d: 12, h: H,
      wallVariant: 'ancient',
      floorVariant: 'wood',
      openings: { west: { offset: 0, w: 3.8, h: 3.6 } },
    });
    const orachysDesk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.92, 1.6), matWood);
    orachysDesk.position.set(14.8, 0.46, 0);
    tagInteractive(orachysDesk, {
      type: 'lore',
      title: 'Archmage Orachys’s Private Study (Abandoned)',
      cite: 'The Divergent Path, pp. 173, 178',
      text: 'Left untouched since Orachys vanished into the Forest Primeval. Scattered charcoal notes calculate inverse-square field decay and Voydic polarity—evidence of his forbidden work with Sol’s missing leaves.',
    });
    group.add(orachysDesk);
    addLight(group, 0xffaa4d, 7, 14, 13.5, 3.4, 0);

    // ONE unified Square-Oriented Landing Stairwell (Left flight ▲ F5, Right flight ▼ F3)
    addSquareLandingStaircase(group, anims, -4.8, -5.4, 0, {
      up:   { id: 'F5', label: '▲ Ascend Square Staircase to F5 · Council Antechamber' },
      down: { id: 'F3', label: '▼ Descend Square Staircase to F3 · Battle Gallery' },
    });
    spawnLivingCat(group, anims, {
      coat: 'elder', role: 'orb_caster', x: 0, z: 3.0, rotY: 0, orbColor: 0xb270ff, goldTrim: true,
      name: 'Gnotic Keeper · Resonance Sanctum',
      cite: 'The Divergent Path, p. 109',
      bio: 'Channeling Voreath on hind legs into the central Gnotic Well core.',
    });
    spawnLivingCat(group, anims, {
      coat: 'silver', role: 'meditate', x: -14.0, z: 0, rotY: -Math.PI / 2,
      name: 'Meditating Magician · West Cell',
    });
    addFloatingMotes(group, anims, 9, H, 0xc996ff, 110);
  }

  // -----------------------------------------------------------------------
  // FLOOR 5 — MULTI-ROOM: SEEING FELINE EYE ANTECHAMBER + WATCH CASEMENT (W) + SPOTTEDLEGS OFFICE (E)
  // -----------------------------------------------------------------------
  else if (floorId === 'F5') {
    spawn = { x: 0, y: 1.65, z: 5.0, yaw: 0 };
    const H = 5.4;
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 14, d: 14, h: H,
      wallVariant: 'polished',
      openings: { west: { offset: 0, w: 3.6, h: 3.6 }, east: { offset: 0, w: 3.6, h: 3.6 } },
    });
    addReliefPanel(group, 0, 2.8, 6.6, Math.PI, 4.2, 2.8, 'eye_banner', {
      title: 'Banner of the Seeing Feline Eye',
      cite: 'The Divergent Path, pp. 174, 286',
      text: 'The crest of the High Council of Magic hung directly beneath the Apex chamber.',
    });
    addInvertedClawBrazier(group, anims, 0, H - 1.0, 0, 0.95);
    addLight(group, 0xffbe68, 8, 18, 0, H - 2.0, 0);

    // West Room: Acolyte's Watch Casement & Dispatch Room (DP p.172)
    addArchBridge(group, walkBounds, -7, 0, 2.0, 3.4);
    buildBoxRoom(group, walkBounds, {
      cx: -11.5, cz: 0, w: 9, d: 10, h: H,
      wallVariant: 'polished',
      openings: { east: { offset: 0, w: 3.6, h: 3.6 } },
    });
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.45, 6), matGold);
    leg.position.set(-13.5, 0.72, 1.2);
    group.add(leg);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.75, 10), matGold);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(-13.5, 1.5, 1.2);
    tagInteractive(scope, {
      type: 'lore',
      title: 'Watch Casement · Brass Field Glasses',
      cite: 'The Divergent Path, p. 172',
      text: 'Aimed down West High Street toward the Southwest Gate. Here the tabby acolyte spotted King Greytail’s palanquin returning from the Forest Primeval with four Kiton missing.',
    });
    group.add(scope);
    addLight(group, 0xffcb7a, 6.5, 12, -11.5, 3.5, 0);

    // East Room: Guild Guardian M'okto Spottedlegs's Security Office
    addArchBridge(group, walkBounds, 7, 0, 2.0, 3.4);
    buildBoxRoom(group, walkBounds, {
      cx: 11.5, cz: 0, w: 9, d: 10, h: H,
      wallVariant: 'ancient',
      openings: { west: { offset: 0, w: 3.6, h: 3.6 } },
    });
    const secDesk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 1.5), matWood);
    secDesk.position.set(12.2, 0.46, 0);
    tagInteractive(secDesk, {
      type: 'lore',
      title: 'Guild Guardian M’okto Spottedlegs’s Office',
      cite: 'The Divergent Path, pp. 169–174',
      text: 'Office of the Guild Guardian of Arcane Secrets. Stacked with Vault access logs, Lower City heresy memoranda, and Councilmember Shrikewhisker’s ignored petitions to station soldiers on the Vault door.',
    });
    group.add(secDesk);
    addLight(group, 0xd888ff, 6.5, 12, 11.5, 3.5, 0);

    // ONE unified Square-Oriented Landing Stairwell (Left flight ▲ F6 APEX, Right flight ▼ F4)
    addSquareLandingStaircase(group, anims, -4.2, -4.4, 0, {
      up:   { id: 'F6', label: '▲ Ascend Final Square Staircase to F6 APEX · High Council Chamber' },
      down: { id: 'F4', label: '▼ Descend Square Staircase to F4 · Gnotic Cloisters' },
    });
    spawnLivingCat(group, anims, {
      coat: 'cream', role: 'stack_searcher', x: -12.6, z: 1.2, rotY: Math.PI / 2,
      name: 'Tabby Watch Acolyte',
      cite: 'The Divergent Path, p. 172',
      bio: 'Standing on hind legs at the West Watch Casement, scanning West High Street and the Southwest Gate through brass field glasses.',
    });
    spawnLivingCat(group, anims, {
      coat: 'charcoal', role: 'patrol', speed: 1.3, goldTrim: true,
      name: 'Council Messenger',
      waypoints: [[-3, 2], [4, 2], [10, 0], [4, -1]],
    });
    addFloatingMotes(group, anims, 8, H, 0xf2cf7e, 65);
  }

  // -----------------------------------------------------------------------
  // FLOOR 6 (APEX) — THE ONLY SINGLE-ROOM FLOOR + WRAP-AROUND PEAK BALCONY
  // -----------------------------------------------------------------------
  else if (floorId === 'F6') {
    spawn = { x: 0, y: 1.65, z: 6.2, yaw: 0 };
    addWalkRect(22, 22, 0, 0, 0, 'amethyst', 6, 6);
    const H = 6.2;

    // Cat-proportioned 0.68m amethyst balustrade capped with antique-gold coping rail
    // so standing at 1.20m feline eye height gives an unobstructed sweeping view over all of Faelspire!
    const railMat = matAmethyst('exterior', 5, 1, 0x26124a, 0.20);
    addWall(group, 22.4, 0.64, 0.42, 0, 0.32, -11, railMat);
    addWall(group, 22.4, 0.64, 0.42, 0, 0.32, 11, railMat);
    addWall(group, 0.42, 0.64, 22.4, -11, 0.32, 0, railMat);
    addWall(group, 0.42, 0.64, 22.4, 11, 0.32, 0, railMat);
    addWall(group, 22.6, 0.08, 0.50, 0, 0.68, -11, matGold);
    addWall(group, 22.6, 0.08, 0.50, 0, 0.68, 11, matGold);
    addWall(group, 0.50, 0.08, 22.6, -11, 0.68, 0, matGold);
    addWall(group, 0.50, 0.08, 22.6, 11, 0.68, 0, matGold);

    [
      [-6.8, -6.8], [-2.4, -6.8], [2.4, -6.8], [6.8, -6.8],
      [-6.8, 6.8], [-2.4, 6.8], [2.4, 6.8], [6.8, 6.8],
      [-6.8, -2.4], [-6.8, 2.4], [6.8, -2.4], [6.8, 2.4],
    ].forEach(([cx, cz]) => addPillar(group, cx, cz, H, 0.34, 'polished'));

    addWall(group, 14.4, 0.65, 0.7, 0, H - 0.32, -6.8, matGold);
    addWall(group, 14.4, 0.65, 0.7, 0, H - 0.32, 6.8, matGold);
    addWall(group, 0.7, 0.65, 14.4, -6.8, H - 0.32, 0, matGold);
    addWall(group, 0.7, 0.65, 14.4, 6.8, H - 0.32, 0, matGold);

    const shaveMat = applyMagicWallShader(new THREE.MeshStandardMaterial({
      map: getReliefTexture('shavetail'),
      normalMap: loadImageTexture(ART_MANIFEST.artwork.ceiling_shavetail_normal, false, true) || undefined,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.30,
      metalness: 0.34,
      emissive: 0x2e1458,
      emissiveIntensity: 0.45,
    }), 0.42);
    const ceilingPanel = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 13.6), shaveMat);
    ceilingPanel.rotation.x = Math.PI / 2;
    ceilingPanel.position.y = H - 0.08;
    tagInteractive(ceilingPanel, {
      type: 'lore',
      title: 'Carved Amethyst Ceiling · The Battle of Shavetail Gorge',
      cite: 'The Divergent Path, pp. 173, 371',
      text: 'Massive panel of carved amethyst crowning the flat summit—Irlandian cats twisted beneath Guild Voreath pikes. When the Event hits, the defeated Irlandians crack first.',
    });
    group.add(ceilingPanel);

    const table = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.85, 0.95, 24), matAmethyst('polished', 2, 1, 0x261248, 0.25));
    table.position.set(0, 0.475, 0);
    tagInteractive(table, {
      type: 'lore',
      title: 'The High Council Roundtable',
      cite: 'The Divergent Path, pp. 173–174; The Furbidden Voyd, p. 336',
      text: 'Wide stone roundtable of the High Council of Magic—eight elder cats in gold-trimmed purple, and one empty central chair reserved for the missing Archmage.',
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
          text: '“The central chair, as ever, remained empty.”',
        });
      }
      group.add(chair);
    }

    const lookout = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.3, 1.2), matGold);
    lookout.position.set(-10.5, 0.9, 0);
    tagInteractive(lookout, {
      type: 'lore',
      title: 'The High Balcony · Overlooking the Forest Primeval',
      cite: 'The Divergent Path, p. 363',
      text: '“From the high balcony of the Aard Voreath Templu’s peak, the Council of Magic stared in collective silence as the forest came undone.”',
    });
    group.add(lookout);

    addLight(group, 0xffcf82, 8.5, 24, 0, 4.4, 0);
    addLight(group, 0x9b62ff, 6.5, 20, 0, 5.2, 0);

    addSquareLandingStaircase(group, anims, 4.4, -4.4, 0, 'down', 'F5', '▼ Descend Square Landing Staircase to F5 · Council Antechamber');
    // Eight High Council Elders seated in gold-trimmed purple (central Archmage chair i=0 stays EMPTY! DP p.173)
    const councilRoster = [
      null,
      { name: 'Esteemed Councilmember L’Friari Firetooth', coat: 'firetooth' },
      { name: 'Esteemed Councilmember U’tara Bushymane', coat: 'elder' },
      { name: 'Guild Guardian M’okto Spottedlegs', coat: 'doye' },
      { name: 'Esteemed Councilmember Cloudpelt', coat: 'elder' },
      { name: 'Esteemed Councilmember Goldmuzzle', coat: 'doye' },
      { name: 'Esteemed Councilmember Sablehook', coat: 'charcoal' },
      { name: 'Esteemed Councilmember Shrikewhisker', coat: 'silver' },
      { name: 'Esteemed Councilmember Palechant', coat: 'cream' },
    ];
    for (let i = 1; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
      const cm = councilRoster[i];
      spawnLivingCat(group, anims, {
        coat: cm.coat, goldTrim: true, role: 'seated',
        x: Math.cos(a) * 3.95, z: Math.sin(a) * 3.95,
        rotY: Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI,
        name: cm.name,
        cite: 'The Divergent Path, pp. 173–178',
        bio: 'Seated around the wide stone roundtable beneath the carved amethyst Battle of Shavetail Gorge ceiling. The ninth chair—Archmage Orachys’s seat—stands ominously empty.',
      });
    }
    addFloatingMotes(group, anims, 11, H, 0xffe09c, 85);
    // 360° Faelspire & Mount Sylvest Panoramic View out all 4 tall columned windows (DP p.172)!
    addFaelspirePanorama(group, anims, { isApex: true });
  }

  // -----------------------------------------------------------------------
  // B1 — MULTI-ROOM: K'AELEN'S DESK ATRIUM + CATPRENTICES' HALL (W) + SCROLL RECEIVING (E)
  // -----------------------------------------------------------------------
  else if (floorId === 'B1') {
    spawn = { x: 0, y: 1.65, z: 5.5, yaw: 0 };
    const H = 5.6;
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 18, d: 20, h: H,
      wallVariant: 'geode',
      emissive: 0x220f42,
      emissiveInt: 0.28,
      openings: { west: { offset: 0, w: 4.0, h: 3.8 }, east: { offset: 0, w: 4.0, h: 3.8 } },
    });
    // Towering stacks flanking K'aelen's desk (DP p.169)
    addScrollStackUnit(group, -4.8, -1.2, Math.PI / 2, 6.2, 4.8, 1.2, 'scrolls');
    addScrollStackUnit(group, 4.8, -1.2, -Math.PI / 2, 6.2, 4.8, 1.2, 'scrolls');
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 1.65), matWood);
    desk.position.set(0, 0.475, -1.2);
    tagInteractive(desk, {
      type: 'lore',
      title: 'Senior Archivist K’aelen’s Desk',
      cite: 'The Divergent Path, pp. 95, 169; floors.json',
      text: 'Wedged between two towering scroll stacks, buried under requisition slips, inkwells, and Vault logs. Here M’okto Spottedlegs dropped his voice and ordered: “Take me to the Vault.”',
    });
    group.add(desk);
    addLight(group, 0xffa447, 8, 16, 0, 2.8, -1.2);

    // West Room: Arcane Hisstory Catprentices' Hall (Doye's worktables)
    addArchBridge(group, walkBounds, -9, 0, 2.2, 3.6);
    buildBoxRoom(group, walkBounds, {
      cx: -16.0, cz: 0, w: 14, d: 14, h: H,
      wallVariant: 'geode',
      openings: { east: { offset: 0, w: 4.0, h: 3.8 } },
    });
    [-3.0, 3.0].forEach(tz => {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.85, 1.6), matWood);
      tbl.position.set(-16.0, 0.425, tz);
      tagInteractive(tbl, {
        type: 'lore',
        title: 'Catprentices’ Worktables & Ebonincense Censers',
        cite: 'The Furbidden Voyd, p. 160; The Divergent Path, p. 121',
        text: 'Doye Spottedlegs’s daily post in the Arcane Hisstory catprenticeship—cataloguing scrolls through drifting ribbons of Ebonincense.',
      });
      group.add(tbl);
    });
    addLight(group, 0xffaa44, 7.5, 16, -16.0, 3.6, 0);

    // East Room: Tapestry & Scroll Receiving Vault
    addArchBridge(group, walkBounds, 9, 0, 2.2, 3.6);
    buildBoxRoom(group, walkBounds, {
      cx: 16.0, cz: 0, w: 14, d: 14, h: H,
      wallVariant: 'ancient',
      openings: { west: { offset: 0, w: 4.0, h: 3.8 } },
    });
    addScrollStackUnit(group, 21.8, 0, -Math.PI / 2, 10.5, 4.6, 1.2, 'scrolls', {
      title: 'Scroll & Tapestry Receiving Stacks',
      cite: 'places.json · The Archives',
      text: 'Incoming Guild records, House rolls, and tapestries awaiting sorting into the Lower Lexicon floors below.',
    });
    addLight(group, 0x9b64ff, 7, 15, 16.0, 3.6, 0);

    // ONE continuous Geode Spiral Stairwell shaft (Left/Upper orb ▲ F1, Right/Lower orb ▼ B2)
    addGeodeSpiralStair(group, anims, 0, -7.2, 0, {
      up:   { id: 'F1', label: '▲ Ascend Geode Spiral Staircase to F1 · Great Training Hall' },
      down: { id: 'B2', label: '▼ Descend Geode Spiral Staircase to B2 · Empty Plinth & Rolls' },
    }, null, null, false);
    // === ROLLING ARCHIVE LADDERS & LIVING ARCHIVISTS ON B1 ===
    const ladB1W = addArchiveLadder(group, { x: -3.95, z: -0.2, rotY: Math.PI / 2, height: 4.5, label: 'Rolling Archive Ladder · K’aelen’s West Stack' });
    const ladB1E = addArchiveLadder(group, { x: 20.9, z: 1.5, rotY: -Math.PI / 2, height: 4.4, label: 'Rolling Archive Ladder · Scroll Receiving Stack' });

    // Doye Spottedlegs actively climbing the B1 rolling ladder, searching top shelves, climbing down & padding on all fours!
    spawnLivingCat(group, anims, {
      coat: 'doye', role: 'ladder_climber', ladder: ladB1W, speed: 1.55,
      name: 'Doye Spottedlegs · Arcane Hisstory Catprentice',
      cite: 'The Divergent Path, pp. 95, 169; The Furbidden Voyd, p. 160',
      bio: 'Gold-furred with ink-dark rosettes in his purple Guild robe. Pads on all fours between stacks, then climbs the rolling oak ladder rung-by-rung to file scrolls in the highest cubbies.',
      waypoints: [[-2.5, 2.5], [-10.5, 0], [-2.5, 1.0]],
    });
    // Senior Archivist K'aelen standing on hind legs behind his desk!
    spawnLivingCat(group, anims, {
      coat: 'kaelen', goldTrim: true, role: 'stack_searcher', x: 0, z: -2.45, rotY: Math.PI,
      name: 'Senior Archivist K’aelen',
      cite: 'The Divergent Path, pp. 95, 169',
      bio: 'Standing upright on hind legs behind his desk between towering scroll stacks, sorting requisition slips with the Vault key resting against his chest.',
    });
    spawnLivingCat(group, anims, {
      coat: 'cream', role: 'ladder_climber', ladder: ladB1E, speed: 1.4,
      name: 'Archive Catprentice · East Receiving',
      bio: 'Climbing the brass-tracked rolling ladder in the Scroll Receiving room to shelve incoming Guild records.',
      waypoints: [[14, 0], [18, 2]],
    });
    spawnLivingCat(group, anims, {
      coat: 'silver', role: 'patrol', speed: 1.45, pauseDuration: 3.0, searchesAtPause: true,
      name: 'Arcane Hisstory Catprentice',
      waypoints: [[-13, 0], [-19, 1.5], [-13, -1.5]],
    });
    addFloatingMotes(group, anims, 11, H, 0xc9a3ff, 110);
  }

  // -----------------------------------------------------------------------
  // B2 — MULTI-ROOM: EMPTY PLINTH VESTIBULE + ROLLS OF CATS (RIGHT/EAST) + LOWER LEXICON (LEFT/WEST)
  // -----------------------------------------------------------------------
  else if (floorId === 'B2') {
    spawn = { x: 0, y: 1.65, z: 5.2, yaw: 0 };
    const H = 5.4;
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 14, d: 16, h: H,
      wallVariant: 'geode',
      emissive: 0x1e0d3d,
      emissiveInt: 0.28,
      openings: { east: { offset: 0, w: 4.2, h: 3.8 }, west: { offset: 0, w: 4.2, h: 3.8 } },
    });
    // THE EMPTY PLINTH right at the center of the landing ("Turn right at the empty plinth...", DP p.95)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 1.35, 8), matAmethyst('polished', 1, 1, 0x2c1458, 0.35));
    plinth.position.set(0, 0.675, 0);
    tagInteractive(plinth, {
      type: 'lore',
      title: 'The Empty Plinth',
      cite: 'The Divergent Path, p. 95',
      text: '“Two flights down instead of five. Turn right at the empty plinth, then enter the stacks. Follow the smell of Eboninscence.”',
    });
    group.add(plinth);
    const plinthTop = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 24), matGold);
    plinthTop.rotation.x = Math.PI / 2;
    plinthTop.position.set(0, 1.37, 0);
    group.add(plinthTop);
    addLight(group, 0xffb454, 8, 15, 0, 3.6, 0);

    // East Hall (Turn RIGHT at the empty plinth!): Rolls of CATS & First Fracture
    addArchBridge(group, walkBounds, 7, 0, 2.2, 3.8);
    buildBoxRoom(group, walkBounds, {
      cx: 15.0, cz: 0, w: 16, d: 15, h: H,
      wallVariant: 'geode',
      openings: { west: { offset: 0, w: 4.2, h: 3.8 } },
    });
    [-4.8, 4.8].forEach(sz => addScrollStackUnit(group, 15.0, sz, 0, 11.5, 4.5, 1.1, 'scrolls', {
      title: 'The Guild’s Rolls of CATS',
      cite: 'floors.json; templu-archives/fractured',
      text: 'Houses, Initiates, Assessment verdicts—who passed, who failed, and where the two timestreams split.',
    }));
    const riftTex = loadImageTexture(ART_MANIFEST.artwork.voyd_rift);
    if (riftTex) {
      const riftDisc = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 3.0),
        new THREE.MeshBasicMaterial({ map: riftTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
      );
      riftDisc.position.set(17.5, 2.3, 0);
      riftDisc.rotation.y = -Math.PI / 2;
      tagInteractive(riftDisc, {
        type: 'lore',
        title: 'B2 · The First Timestream Fracture',
        cite: 'templu-archives/fractured · B2 The Rolls',
        text: 'Where the Assessment Roll splits between Timestream I (The Furbidden Voyd) and Timestream II (The Divergent Path).',
      });
      group.add(riftDisc);
      anims.push((t) => { riftDisc.rotation.z = t * 0.25; });
    }
    addLight(group, 0x9b5eff, 8, 16, 15.0, 3.8, 0);

    // West Hall: Eight-Tier Lower Lexicon Stacks (DP p.121)
    addArchBridge(group, walkBounds, -7, 0, 2.2, 3.8);
    buildBoxRoom(group, walkBounds, {
      cx: -15.0, cz: 0, w: 16, d: 15, h: H,
      wallVariant: 'ancient',
      openings: { east: { offset: 0, w: 4.2, h: 3.8 } },
    });
    [-4.8, 0, 4.8].forEach((sz, idx) => {
      if (idx === 1) return;
      addScrollStackUnit(group, -15.0, sz, 0, 11.5, 4.5, 1.1, 'scrolls', {
        title: 'Lower Lexicon Classification Stacks (8 Levels)',
        cite: 'The Divergent Path, p. 121',
        text: 'Foundations of the Arcanum · Practical Arcana · Pyrotheurgy · Aquanatura · Geomateria · Aerothurgy · Fulgarcana · Hybridity & Elemental Alchemy.',
      });
    });
    addLight(group, 0xffaa44, 7.5, 16, -15.0, 3.8, 0);

    // ONE continuous Geode Spiral Stairwell shaft (Left/Upper orb ▲ B1, Right/Lower orb ▼ B3)
    addGeodeSpiralStair(group, anims, 0, -5.4, 0, {
      up:   { id: 'B1', label: '▲ Ascend Geode Spiral Staircase to B1 · K’aelen’s Desk' },
      down: { id: 'B3', label: '▼ Descend Geode Spiral Staircase to B3 · Chronicles & Atlas' },
    }, null, null, false);
    // === ROLLING ARCHIVE LADDERS & CATPRENTICES ON B2 (ROLLS & LOWER LEXICON) ===
    const ladB2E = addArchiveLadder(group, { x: 14.5, z: -4.0, rotY: 0, height: 4.3, label: 'Rolling Archive Ladder · Rolls of CATS' });
    const ladB2W = addArchiveLadder(group, { x: -14.5, z: -4.0, rotY: 0, height: 4.3, label: 'Rolling Archive Ladder · Lower Lexicon Stacks' });
    addArchiveLadder(group, { x: 13.0, z: 4.0, rotY: Math.PI, height: 4.3, label: 'Rolling Archive Ladder · Assessment Ledgers' });

    spawnLivingCat(group, anims, {
      coat: 'doye', role: 'ladder_climber', ladder: ladB2E, speed: 1.5,
      name: 'Catprentice · Searching the Rolls of CATS',
      cite: 'The Divergent Path, pp. 95, 121',
      bio: 'Climbing the rolling ladder in the Rolls hall past the Empty Plinth to pull House and Assessment ledgers from the upper shelves.',
      waypoints: [[11, 0], [15, 1.5]],
    });
    spawnLivingCat(group, anims, {
      coat: 'calico', role: 'ladder_climber', ladder: ladB2W, speed: 1.45,
      name: 'Lower Lexicon Catprentice',
      cite: 'The Divergent Path, p. 121',
      bio: 'Scaling the Lower Lexicon stacks through all eight tiers of Guild arcane classification.',
      waypoints: [[-11, 0], [-15, 1.5]],
    });
    spawnLivingCat(group, anims, {
      coat: 'silver', role: 'patrol', speed: 1.4,
      name: 'Archive Runner · Empty Plinth Landing',
      waypoints: [[-11, 0], [0, 2.5], [11, 0], [0, -2.5]],
    });
    addFloatingMotes(group, anims, 12, H, 0xc49aff, 100);
  }

  // -----------------------------------------------------------------------
  // B3 — MULTI-ROOM: CARTOGRAPHY ROTUNDA + TREATIES ROOM (W) + HOUSE CHRONICLES (E)
  // -----------------------------------------------------------------------
  else if (floorId === 'B3') {
    spawn = { x: 0, y: 1.65, z: 5.5, yaw: 0 };
    const H = 5.4;
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 15, d: 16, h: H,
      wallVariant: 'ancient',
      emissive: 0x1b0c36,
      emissiveInt: 0.28,
      openings: { west: { offset: 0, w: 3.8, h: 3.6 }, east: { offset: 0, w: 3.8, h: 3.6 } },
    });
    const mapBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.92, 3.8), matAmethyst('polished', 2, 1));
    mapBase.position.set(0, 0.46, 0);
    group.add(mapBase);
    const mapTex = loadImageTexture(ART_MANIFEST.artwork.faelspire_map);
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
      text: 'The Guild’s master map of Faelspire: Mount Sylvest and the Aard Voreath Templu to the north, the Royal Palace at Centerline, Ebon Heights, Lower Commerce, and the Southwest Gate.',
    });
    group.add(mapTop);
    addLight(group, 0xffcb78, 8.5, 16, 0, 3.5, 0);

    // West Room: Treaties & Severing Archive
    addArchBridge(group, walkBounds, -7.5, 0, 2.2, 3.6);
    buildBoxRoom(group, walkBounds, {
      cx: -13.5, cz: 0, w: 12, d: 12, h: H,
      wallVariant: 'ancient',
      openings: { east: { offset: 0, w: 3.8, h: 3.6 } },
    });
    addScrollStackUnit(group, -18.4, 0, Math.PI / 2, 9.2, 4.4, 1.1, 'scrolls', {
      title: 'Treaties & Second Era Reconstruction Records',
      cite: 'floors.json; DP p. 61',
      text: 'Treaties since the Great Severing (“The Upheaval”), including the contested Irlandian accords and Immolet Headwaters records.',
    });
    addLight(group, 0xffb35c, 6.5, 14, -13.5, 3.5, 0);

    // East Room: Royal & House Chronicles
    addArchBridge(group, walkBounds, 7.5, 0, 2.2, 3.6);
    buildBoxRoom(group, walkBounds, {
      cx: 13.5, cz: 0, w: 12, d: 12, h: H,
      wallVariant: 'ancient',
      openings: { west: { offset: 0, w: 3.8, h: 3.6 } },
    });
    addScrollStackUnit(group, 18.4, 0, -Math.PI / 2, 9.2, 4.4, 1.1, 'scrolls', {
      title: 'Chronicles of Faelspire & the Greytail Line',
      cite: 'floors.json',
      text: 'Official Guild histories of the Realm, Crown alliances, and Noble Houses—strictly as the Council approves them.',
    });
    addLight(group, 0x9b64ff, 6.5, 14, 13.5, 3.5, 0);

    // ONE continuous Geode Spiral Stairwell shaft (Left/Upper orb ▲ B2, Right/Lower orb ▼ B4)
    addGeodeSpiralStair(group, anims, 0, -5.6, 0, {
      up:   { id: 'B2', label: '▲ Ascend Geode Spiral Staircase to B2 · Empty Plinth & Rolls' },
      down: { id: 'B4', label: '▼ Descend Geode Spiral Staircase to B4 · The Forbidden Stacks' },
    }, null, null, false);
    // === ROLLING LADDERS & CHRONICLE ARCHIVISTS ON B3 ===
    const ladB3W = addArchiveLadder(group, { x: -17.5, z: -1.5, rotY: Math.PI / 2, height: 4.2, label: 'Rolling Archive Ladder · Treaties Vault' });
    addArchiveLadder(group, { x: 17.5, z: 1.5, rotY: -Math.PI / 2, height: 4.2, label: 'Rolling Archive Ladder · House Chronicles' });

    spawnLivingCat(group, anims, {
      coat: 'cream', role: 'ladder_climber', ladder: ladB3W, speed: 1.4,
      name: 'Chronicle Archivist · Treaties Wing',
      waypoints: [[-13, 0], [-15, 2]],
    });
    spawnLivingCat(group, anims, {
      coat: 'kaelen', role: 'stack_searcher', x: 0, z: 2.6, rotY: 0, goldTrim: true,
      name: 'Guild Cartographer · Faelspire Atlas',
      bio: 'Standing upright on hind legs over the illuminated Faelspire relief table.',
    });
    addFloatingMotes(group, anims, 9, H, 0xe8c47a, 80);
  }

  // -----------------------------------------------------------------------
  // B4 — MULTI-ROOM: WARDED ROTUNDA + STRAY DOSSIERS (W) + SCRUBBED NYANDIC LORE (E)
  // -----------------------------------------------------------------------
  else if (floorId === 'B4') {
    spawn = { x: 0, y: 1.65, z: 5.0, yaw: 0 };
    const H = 5.2;
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 0, w: 13.5, d: 15, h: H,
      wallVariant: 'ancient',
      floorVariant: 'vault',
      emissive: 0x1e092b,
      emissiveInt: 0.28,
      openings: { west: { offset: 0, w: 3.6, h: 3.5 }, east: { offset: 0, w: 3.6, h: 3.5 } },
    });
    const runeMat = new THREE.MeshBasicMaterial({ map: getFirstEraRuneTexture(), transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    [-3.2, 3.2].forEach(px => {
      addPillar(group, px, 0, H, 0.44, 'ancient');
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.62, 16, 1, true), runeMat);
      band.position.set(px, 2.3, 0);
      group.add(band);
      anims.push((t) => { band.rotation.y = t * 0.25 * (px > 0 ? 1 : -1); });
    });
    const lect = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 0.9), matDarkStone);
    lect.position.set(0, 0.575, 0);
    tagInteractive(lect, {
      type: 'lore',
      title: 'The Edict of Concealment & First Era Wards',
      cite: 'floors.json; templu-archives/fractured',
      text: 'Sealed beneath First Era ward glyphs: names the Guild tried to erase and laws forbidding any cat outside the Guild from seeking the common spark.',
    });
    group.add(lect);
    addLight(group, 0x9b3dff, 8, 15, 0, 3.6, 0);

    // West Barred Chamber: Strays & Rebel Dossiers
    addArchBridge(group, walkBounds, -6.75, 0, 2.2, 3.4, 'vault');
    buildBoxRoom(group, walkBounds, {
      cx: -12.2, cz: 0, w: 11, d: 11, h: H,
      wallVariant: 'ancient',
      floorVariant: 'vault',
      openings: { east: { offset: 0, w: 3.6, h: 3.5 } },
    });
    addScrollStackUnit(group, -16.8, 0, Math.PI / 2, 8.6, 4.4, 1.1, 'forbidden', {
      title: 'Iron-Barred Alcove · Strays & Ferals',
      cite: 'OPEN.md; FV p. 134',
      text: 'Names of rebel Strays, Ferals, and P’taxx’s forbidden renderings—locked behind iron grilles four floors underground.',
    });
    addLight(group, 0xd94b5e, 6, 13, -12.2, 3.2, 0);

    // East Barred Chamber: Scrubbed Nyandic Currents & Aenima Transcendence
    addArchBridge(group, walkBounds, 6.75, 0, 2.2, 3.4, 'vault');
    buildBoxRoom(group, walkBounds, {
      cx: 12.2, cz: 0, w: 11, d: 11, h: H,
      wallVariant: 'ancient',
      floorVariant: 'vault',
      openings: { west: { offset: 0, w: 3.6, h: 3.5 } },
    });
    addScrollStackUnit(group, 16.8, 0, -Math.PI / 2, 8.6, 4.4, 1.1, 'forbidden', {
      title: 'Furbidden Lore & Aenima Transcendence',
      cite: 'The Divergent Path, pp. 121, 178',
      text: 'Volumes razor-scraped of every reference to Nyandic currents and Voyd workings so no Magician could stumble toward another Great Severing.',
    });
    addLight(group, 0xd94b5e, 6, 13, 12.2, 3.2, 0);

    // ONE continuous Geode Spiral Stairwell shaft (Left/Upper orb ▲ B3, Right/Lower orb ▼ B5)
    addGeodeSpiralStair(group, anims, 0, -5.2, 0, {
      up:   { id: 'B3', label: '▲ Ascend Geode Spiral Staircase to B3 · Chronicles & Atlas' },
      down: { id: 'B5', label: '▼ Descend Geode Spiral Staircase to B5 · The Nekonomicon Chamber' },
    }, null, null, false);
    // === ROLLING LADDERS & KEEPERS ON B4 (FORBIDDEN STACKS) ===
    const ladB4E = addArchiveLadder(group, { x: 15.9, z: -1.2, rotY: -Math.PI / 2, height: 4.2, label: 'Rolling Archive Ladder · Forbidden Stacks' });
    addArchiveLadder(group, { x: -15.9, z: 1.2, rotY: Math.PI / 2, height: 4.2, label: 'Rolling Archive Ladder · Stray Dossiers' });

    spawnLivingCat(group, anims, {
      coat: 'charcoal', goldTrim: true, role: 'patrol', speed: 1.35,
      name: 'Keeper of the Forbidden Stacks',
      cite: 'OPEN.md; The Divergent Path, p. 178',
      bio: 'Patrolling on all fours past the First Era ward pillars and iron-barred alcoves four floors beneath the training hall.',
      waypoints: [[-10, 0], [0, 2.8], [10, 0], [0, -2.8]],
    });
    spawnLivingCat(group, anims, {
      coat: 'silver', role: 'ladder_climber', ladder: ladB4E, speed: 1.35,
      name: 'Sealed-Stacks Archivist',
      waypoints: [[11, 0], [13.5, 1.8]],
    });
    addFloatingMotes(group, anims, 8, H, 0xd46cff, 90);
  }

  // -----------------------------------------------------------------------
  // B5 — CIRCULAR NEKONOMICON CHAMBER + SURROUNDING ARCHIVE STACK CORRIDORS (DP pp.92, 371)
  // -----------------------------------------------------------------------
  else if (floorId === 'B5') {
    spawn = { x: 0, y: 1.65, z: 6.4, yaw: 0 };
    const R = 10.2, H = 7.0;
    addWalkCircle(R, 0, 0, 0, 'amethyst');

    // Circular glowing amethyst wall with east/west arch openings into surrounding stack corridors (DP p.371)
    const wallMat = matAmethyst('geode', 10, 2, 0x4c2196, 0.52);
    wallMat.side = THREE.BackSide;
    // Split cylinder into North arc and South arc leaving clean East & West corridor openings
    const arcN = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76), wallMat);
    arcN.position.y = H / 2;
    group.add(arcN);
    const arcS = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76), wallMat);
    arcS.position.y = H / 2;
    group.add(arcS);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      matAmethyst('geode', 8, 3, 0x3b1878, 0.38)
    );
    dome.material.side = THREE.BackSide;
    dome.scale.y = 0.42;
    dome.position.y = H - 0.2;
    group.add(dome);

    // Relic niches ringing the circular walls (DP p.92)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) > 0.88 || Math.abs(Math.cos(a)) > 0.88) continue;
      const nx = Math.cos(a) * (R - 0.52);
      const nz = Math.sin(a) * (R - 0.52);
      const niche = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.7, 0.5), matGold);
      frame.position.y = 1.95;
      niche.add(frame);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.4, 0.55), matDarkStone);
      back.position.y = 1.95;
      niche.add(back);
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
        text: '“Niches ringed the room, each holding ancient scrolls, relics, and artifacts half-seen in the violet dimness.”',
      });
      niche.add(relic);
      niche.position.set(nx, 0, nz);
      niche.lookAt(0, 0, 0);
      group.add(niche);
    }

    // Centerpiece: Carved Stone Pedestal + The Nekonomicon under its Glass Bell Jar + Ink Dish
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

    const bookCover = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.36, 1.05), new THREE.MeshStandardMaterial({ color: 0x3d2415, roughness: 0.72 }));
    bookCover.position.set(0, 1.78, 0);
    pedGroup.add(bookCover);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.31, 0.96), new THREE.MeshStandardMaterial({ color: 0xf0e1bc, roughness: 0.85 }));
    pages.position.set(0, 1.81, 0);
    pedGroup.add(pages);
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xcfd6e6, metalness: 0.88, roughness: 0.25 });
    [-0.45, 0.45].forEach(cx => {
      const clasp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), silverMat);
      clasp.position.set(cx, 1.86, 0.54);
      clasp.rotation.x = Math.PI / 2;
      pedGroup.add(clasp);
    });

    const bellMat = new THREE.MeshPhysicalMaterial({ color: 0xdceeff, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide });
    const bellJar = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 1.35, 24, 1, true), bellMat);
    bellJar.position.y = 2.25;
    pedGroup.add(bellJar);
    const bellCap = new THREE.Mesh(new THREE.SphereGeometry(1.08, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), bellMat);
    bellCap.position.y = 2.92;
    pedGroup.add(bellCap);

    const nekoHit = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 12), new THREE.MeshBasicMaterial({ visible: false }));
    nekoHit.position.y = 2.1;
    tagInteractive(nekoHit, {
      type: 'lore',
      title: 'The Nekonomicon (Beneath Its Glass Bell Jar)',
      cite: 'The Divergent Path, pp. 92–93, 169, 371',
      text: 'Colossal bark-brown leather grimoire bound with tarnished silver cat-claw clasps—predating the Great Severing, sheltered beneath its glass bell jar five floors below the training hall.',
    });
    pedGroup.add(nekoHit);

    const inkStand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.1, 8), matGold);
    inkStand.position.set(2.15, 0.55, 0.8);
    pedGroup.add(inkStand);
    const inkDish = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.09, 14), new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.08, metalness: 0.4 }));
    inkDish.position.set(2.15, 1.14, 0.8);
    tagInteractive(inkDish, {
      type: 'lore',
      title: 'The Induction Ink Dish',
      cite: 'The Divergent Path, pp. 92–93',
      text: 'Shallow dish of black ink for Initiates swearing the Sanctity Oath and pressing their pawprint onto the Nekonomicon’s final vellum page.',
    });
    pedGroup.add(inkDish);
    group.add(pedGroup);

    // West & East Surrounding Archive Scroll Corridors (DP p.371)
    [-1, 1].forEach(side => {
      addArchBridge(group, walkBounds, side * 10.2, 0, 2.6, 5.4);
      buildBoxRoom(group, walkBounds, {
        cx: side * 15.6, cz: 0, w: 10, d: 13, h: 5.4,
        wallVariant: 'geode',
        skipWalls: side < 0 ? { east: true } : { west: true },
      });
      addScrollStackUnit(group, side * 19.6, 0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 10.5, 4.6, 1.1, 'scrolls', {
        title: 'Surrounding Nekonomicon Archive Corridors',
        cite: 'The Divergent Path, p. 371',
        text: '“Ancient scrolls tumbled from the towering stacks in the surrounding corridors” as the Templu trembled above and the High Council huddled around K’aelen and the bell jar.',
      });
      addLight(group, 0xffaa44, 6.5, 14, side * 15.6, 3.6, 0);
    });

    addLight(group, 0xffe6b3, 11, 18, 0, 5.4, 0);
    addLight(group, 0x9b5eff, 9, 22, 0, 3.2, 0);

    addGeodeSpiralStair(group, anims, 0, 8.0, Math.PI, 'up', 'B4', '▲ Ascend Geode Spiral Staircase to B4 · The Forbidden Stacks', false);
    addGeodeSpiralStair(group, anims, 0, -8.0, 0, 'down', 'B6', '▼ Descend Narrower Pyromantic Spiral Stair to B6 · The Vault', true);
    // === ROLLING LADDERS & NEKONOMICON GUARDIANS ON B5 ===
    const ladB5W = addArchiveLadder(group, { x: -18.7, z: -1.2, rotY: Math.PI / 2, height: 4.3, label: 'Rolling Archive Ladder · West Nekonomicon Stacks' });
    addArchiveLadder(group, { x: 18.7, z: 1.2, rotY: -Math.PI / 2, height: 4.3, label: 'Rolling Archive Ladder · East Nekonomicon Stacks' });

    spawnLivingCat(group, anims, {
      coat: 'doye', role: 'ladder_climber', ladder: ladB5W, speed: 1.4,
      name: 'Catprentice · Nekonomicon Corridor Stacks',
      cite: 'The Divergent Path, p. 371',
      bio: 'Climbing the rolling ladder in the surrounding archive corridors circling the circular Nekonomicon chamber.',
      waypoints: [[-13, 0], [-15.5, 2]],
    });
    spawnLivingCat(group, anims, {
      coat: 'kaelen', goldTrim: true, role: 'stack_searcher', x: -2.2, z: 2.2, rotY: -Math.PI * 0.75,
      name: 'Keeper of the Nekonomicon',
      cite: 'The Divergent Path, pp. 92, 371',
      bio: 'Standing upright on hind legs beside the carved stone pedestal, tending the glass bell jar and checking the living record.',
    });
    spawnLivingCat(group, anims, {
      coat: 'elder', goldTrim: true, role: 'patrol', speed: 1.2,
      name: 'Senior Magician · Sanctum Vigil',
      waypoints: [[-4.8, 4.2], [4.8, 4.2], [4.8, -4.2], [-4.8, -4.2]],
    });
    addFloatingMotes(group, anims, R - 1, H, 0xd8b5ff, 140);
  }

  // -----------------------------------------------------------------------
  // B6 — TWO ROOMS: GUARDED OAK-DOOR VESTIBULE (SOUTH) + WALL-TO-WALL ARCHMAGES' VAULT (NORTH)
  // CANON FIX: Denidrata Sol's diary is SHELVE-BOUND LOW ON THE BOTTOM SHELF among all other
  // Archmage diaries (First Era cat-scratch on spine) — NEVER on a central pedestal! (DP p.170)
  // -----------------------------------------------------------------------
  else if (floorId === 'B6') {
    spawn = { x: 0, y: 1.65, z: 9.2, yaw: 0 };
    const H = 4.9;

    // ROOM 1 (SOUTH): Guarded Entry Vestibule at the foot of the narrower Pyromantic-sconce spiral stair (DP p.169)
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: 7.5, w: 10, d: 9, h: H,
      wallVariant: 'ancient',
      floorVariant: 'vault',
      emissive: 0x160926,
      emissiveInt: 0.25,
      openings: { north: { offset: 0, w: 3.4, h: 3.6 } },
    });
    // Narrower Pyromantic-sconce spiral stair rising back up to B5 (DP p.169)
    addGeodeSpiralStair(group, anims, 0, 10.6, Math.PI, 'up', 'B5', '▲ Ascend Narrower Pyromantic Spiral Stair to B5 · Nekonomicon', true);

    // Parted Heavy Double Oak Doors + Two Silent Robed Archivists flanking the Vault threshold (DP p.169)
    const oakMat = new THREE.MeshStandardMaterial({ map: getOakDoorTexture(), normalMap: loadImageTexture(ART_MANIFEST.surfaces.oak_door_normal, false, true) || undefined, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.58, metalness: 0.22 });
    const leftOak = new THREE.Mesh(new THREE.BoxGeometry(1.65, 3.55, 0.24), oakMat);
    leftOak.position.set(-2.05, 1.78, 2.3);
    leftOak.rotation.y = 0.85;
    group.add(leftOak);
    const rightOak = new THREE.Mesh(new THREE.BoxGeometry(1.65, 3.55, 0.24), oakMat);
    rightOak.position.set(2.05, 1.78, 2.3);
    rightOak.rotation.y = -0.85;
    group.add(rightOak);
    spawnLivingCat(group, anims, {
      coat: 'charcoal', goldTrim: true, role: 'stack_searcher', x: -2.7, z: 3.6, rotY: Math.PI,
      name: 'Silent Vault Archivist (West Guard)',
      cite: 'The Divergent Path, p. 169; The Furbidden Voyd, p. 160',
      bio: 'Standing silent vigil on hind legs in heavy purple robes beside the parted double oak doors of the Vault—guarded fifteen/nine.',
    });
    spawnLivingCat(group, anims, {
      coat: 'silver', goldTrim: true, role: 'stack_searcher', x: 2.7, z: 3.6, rotY: Math.PI,
      name: 'Silent Vault Archivist (East Guard)',
      cite: 'The Divergent Path, p. 169; The Furbidden Voyd, p. 160',
      bio: 'Standing silent vigil on hind legs flanking the heavy double oak doors. Bows only at the sight of the Guild Guardian and K’aelen’s key.',
    });

    // Stone bench with silk booties beside the Vault door (DP p.169: "Spottedlegs had already drawn silk booties over his paws")
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.85), matDarkStone);
    bench.position.set(-3.6, 0.275, 6.2);
    tagInteractive(bench, {
      type: 'lore',
      title: 'Vault Threshold · Silk Booties',
      cite: 'The Divergent Path, p. 169',
      text: 'At the foot of the narrower Pyromantic-sconce stair, visitors slip silk booties over their paws before the two silent robed archivists part the heavy double oak doors.',
    });
    group.add(bench);
    addLight(group, 0xff7b2e, 6.5, 12, 0, 3.4, 6.5);

    // ROOM 2 (NORTH): THE INNER VAULT OF ARCHMAGES' DIARIES (Wall-to-Wall Shelves, NO Central Display!)
    addArchBridge(group, walkBounds, 0, 3.0, 3.2, 2.2, 'vault');
    buildBoxRoom(group, walkBounds, {
      cx: 0, cz: -3.5, w: 13.5, d: 13, h: H,
      wallVariant: 'ancient',
      floorVariant: 'vault',
      emissive: 0x12071f,
      emissiveInt: 0.22,
      openings: { south: { offset: 0, w: 3.4, h: 3.6 } },
    });

    // Mathematically grounded Archmage Diary Shelves (~3,000 yrs S.E. + surviving First Era = ~165 total volumes,
    // NOT thousands! Spaced carved amethyst archival bays with individual 3D leather volumes & reserved empty shelves)
    const leatherPalette = [0x3d1c14, 0x4f2618, 0x2f1814, 0x462028, 0x352216, 0x271722, 0x54301c];
    const leatherMats = leatherPalette.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0.08 }));

    function buildEraBookcase(bx, bz, rotY, width, tiers, volsPerTier, eraTitle, eraDesc, includeSol = false) {
      const bay = new THREE.Group();
      const bayH = 3.6;
      const depth = 0.68;
      // Carved amethyst frame + recessed dark backing
      const back = new THREE.Mesh(new THREE.BoxGeometry(width, bayH, 0.12), matDarkStone);
      back.position.set(0, bayH / 2, -depth / 2 + 0.06);
      bay.add(back);
      [-width / 2 + 0.14, width / 2 - 0.14].forEach(sx => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.26, bayH, depth), matAmethyst('ancient', 1, 2));
        side.position.set(sx, bayH / 2, 0);
        bay.add(side);
      });
      const crown = new THREE.Mesh(new THREE.BoxGeometry(width + 0.24, 0.24, depth + 0.14), matGold);
      crown.position.set(0, bayH + 0.12, 0.04);
      bay.add(crown);

      // Clickable bay lore hitbox
      const bayHit = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, bayH, 0.2), new THREE.MeshBasicMaterial({ visible: false }));
      bayHit.position.set(0, bayH / 2, -depth / 2 + 0.18);
      tagInteractive(bayHit, {
        type: 'lore',
        title: eraTitle,
        cite: 'The Furbidden Voyd, pp. 160–161; The Divergent Path, p. 170',
        text: eraDesc,
      });
      bay.add(bayHit);

      // Shelves & individually scaled, weighty 3D Archmage diary volumes
      const shelfYs = [0.22, 1.05, 1.88, 2.72];
      let seed = Math.round(Math.abs(bx * 17 + bz * 31) + 7);
      const nextR = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

      for (let t = 0; t < tiers; t++) {
        const sy = shelfYs[t];
        const plank = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.10, depth - 0.04), matWood);
        plank.position.set(0, sy, 0);
        bay.add(plank);

        const count = volsPerTier[t] || 0;
        let curX = -width / 2 + 0.42;
        for (let v = 0; v < count; v++) {
          const bw = 0.11 + nextR() * 0.055; // Weighty leather diary spine (11-16cm)
          const bh = 0.44 + nextR() * 0.14;
          const bd = 0.38 + nextR() * 0.08;
          const isSolHere = includeSol && t === 0 && v === Math.floor(count / 2);

          const bMat = isSolHere
            ? new THREE.MeshStandardMaterial({ color: 0x24120c, roughness: 0.72, emissive: 0x6b3410, emissiveIntensity: 0.42 })
            : leatherMats[Math.floor(nextR() * leatherMats.length)];
          const book = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
          const zProud = isSolHere ? 0.12 : (nextR() * 0.04);
          book.position.set(curX + bw / 2, sy + 0.05 + bh / 2, zProud);
          bay.add(book);

          // Gold spine band
          const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.005, 0.024, 0.015), matGold);
          band.position.set(curX + bw / 2, sy + 0.05 + bh * 0.78, zProud + bd / 2 + 0.006);
          bay.add(band);

          if (isSolHere) {
            const solMark = new THREE.Mesh(
              new THREE.PlaneGeometry(bw * 0.9, bh * 0.65),
              new THREE.MeshBasicMaterial({ map: getFirstEraRuneTexture(), transparent: true, opacity: 0.95 })
            );
            solMark.position.set(curX + bw / 2, sy + 0.05 + bh * 0.46, zProud + bd / 2 + 0.012);
            bay.add(solMark);
            const solHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.65), new THREE.MeshBasicMaterial({ visible: false }));
            solHit.position.set(curX + bw / 2, sy + 0.05 + bh / 2, zProud + 0.1);
            tagInteractive(solHit, {
              type: 'lore',
              title: 'Bottom Shelf · Denidrata Sol’s Diary (First Era Spine)',
              cite: 'The Divergent Path, p. 170; The Furbidden Voyd, pp. 160–162',
              text: 'Tucked low on the sparse bottom shelf of surviving First Era volumes: an ancient leather-bound diary scored with First Era cat-scratch on its spine. Pull it out and open the covers—every single leaf is fresh, blank parchment trimmed to the exact thickness.',
            });
            bay.add(solHit);
          }
          curX += bw + 0.03 + nextR() * 0.04;
          if (curX > width / 2 - 0.45) break;
        }
      }

      bay.position.set(bx, 0, bz);
      bay.rotation.y = rotY;
      group.add(bay);
    }

    // Total ~155 Archmage diaries across 5,000 years (First Era survivors + ~3,000 years of Second Era Archmages!)
    // 1. North Bay — FIRST ERA SURVIVORS (sparse: only ~16 surviving pre-Severing volumes, Sol on the bottom shelf!)
    buildEraBookcase(0, -9.2, 0, 5.6, 4, [11, 6, 0, 0],
      'First Era Alcove · Surviving Pre-Severing Archmage Diaries',
      'Only a sparse handful of First Era Archmage diaries survived the Great Severing—resting on the lowest shelves beneath upper ledges left empty by three millennia of purged history. Scan the bottom shelf for First Era cat-scratch.',
      true
    );
    // 2. West Wall — EARLY SECOND ERA (S.E. 1–1000 · ~48 volumes)
    buildEraBookcase(-6.05, -6.2, Math.PI / 2, 4.6, 4, [14, 13, 12, 9],
      'Early Second Era Bay (S.E. 1–1000)',
      'Roughly forty-five to fifty leather-bound Archmage diaries spanning the first millennium after the Reconstruction—each labeled with House name and S.E. dates.',
      false
    );
    // 3. West Wall — MID SECOND ERA (S.E. 1001–2000 · ~48 volumes)
    buildEraBookcase(-6.05, -0.8, Math.PI / 2, 4.6, 4, [13, 13, 12, 10],
      'Middle Second Era Bay (S.E. 1001–2000)',
      'A thousand years of High Council stewardship chronicled in dark oxblood and chestnut leather volumes.',
      false
    );
    // 4. East Wall — LATE SECOND ERA (S.E. 2001–PRESENT · ~42 volumes + open space for future Archmages)
    buildEraBookcase(6.05, -3.5, -Math.PI / 2, 5.2, 4, [15, 14, 12, 4],
      'Late Second Era Bay (S.E. 2001–Present)',
      'The most recent thousand years of Archmages’ diaries leading up to the present day—with open shelf space still reserved at the end for Archmage Orachys of Tol and those who follow.',
      false
    );

    // Warm Pyromantic sconces inside the Vault (DP p.169)
    [[-6.3, -6.5], [6.3, -6.5], [-6.3, -0.5], [6.3, -0.5]].forEach(([sx, sz]) => addWallSconce(group, anims, sx, 2.9, sz, 0xff6b26));
    addLight(group, 0xff7b2e, 7.5, 14, 0, 3.6, -5.0);
    addLight(group, 0xff8438, 5.5, 12, 0, 2.2, -8.0);
    addFloatingMotes(group, anims, 7.5, H, 0xff9a4d, 75, 0, -3.5);
  }

  return { group, anims, walkBounds, spawn };
}

// =========================================================================
// FULL 3D STEPPED AMETHYST DIAMOND CUTAWAY (ALL 13 TIERS)
// =========================================================================
export function buildDiamondOverview() {
  const group = new THREE.Group();
  const anims = [];

  group.add(new THREE.AmbientLight(0x5a428f, 1.1));
  const sun = new THREE.DirectionalLight(0xffd299, 1.5);
  sun.position.set(30, 45, 35);
  group.add(sun);
  addLight(group, 0x9b5cff, 16, 90, -22, -10, 24);

  const groundPlane = new THREE.Mesh(
    new THREE.RingGeometry(18.5, 48, 36),
    new THREE.MeshStandardMaterial({ color: 0x261d3a, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.8;
  group.add(groundPlane);

  const bedrock = new THREE.Mesh(
    new THREE.ConeGeometry(34, 28, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x4e3282, wireframe: true, transparent: true, opacity: 0.16 })
  );
  bedrock.rotation.x = Math.PI;
  bedrock.position.y = -15.5;
  group.add(bedrock);

  const interiorFloors = FLOORS.filter(f => f.id !== 'EXT');
  const tierH = 2.65;

  interiorFloors.forEach((f) => {
    const y = (f.tier > 0 ? (f.tier - 1) : f.tier) * tierH;
    const sz = f.diamondWidth * 0.44;
    const isBelow = f.tier < 0;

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

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(sz + 0.04, tierH - 0.16, sz + 0.04)),
      new THREE.LineBasicMaterial({ color: f.id === 'F1' ? 0xffd578 : isBelow ? 0xaa75ff : 0xe0b868, transparent: true, opacity: 0.62 })
    );
    edges.position.y = y;
    group.add(edges);
  });

  // Square stair shaft above ground (F1..F6) + Geode Spiral shaft below ground (F1..B6)
  const sqShaft = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 15.5, 1.1),
    new THREE.MeshBasicMaterial({ color: 0xffd578, transparent: true, opacity: 0.48 })
  );
  sqShaft.position.set(-2.2, 6.8, -1.6);
  group.add(sqShaft);

  const spiralShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.32, 16.5, 10),
    new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.58 })
  );
  spiralShaft.position.set(0, -8.8, 0);
  group.add(spiralShaft);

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
