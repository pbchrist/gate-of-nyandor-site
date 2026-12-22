import * as THREE from '../vendor/three.module.js';
import { FLOORS, FLOOR_BY_ID } from './floors-data.js?v=13';
import { buildFloorScene, buildDiamondOverview } from './room-builder.js?v=15';
import { MAGIC_UNIFORMS, FLOOR_MAGIC_LEVEL } from './magic-shader.js?v=13';
import { ART_MANIFEST } from '../config/art-manifest.js?v=13';

// =========================================================================
// RENDERER & SCENE SETUP
// =========================================================================
const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.12, 300);

// Glowing Voreath floor walk-target ring (follows mouse cursor on walkable floor)
const ringGroup = new THREE.Group();
const outerRing = new THREE.Mesh(
  new THREE.RingGeometry(0.28, 0.38, 28),
  new THREE.MeshBasicMaterial({ color: 0xf2ca72, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
);
outerRing.rotation.x = -Math.PI / 2;
const innerRing = new THREE.Mesh(
  new THREE.RingGeometry(0.08, 0.14, 20),
  new THREE.MeshBasicMaterial({ color: 0xb784ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
);
innerRing.rotation.x = -Math.PI / 2;
ringGroup.add(outerRing, innerRing);
ringGroup.visible = false;
scene.add(ringGroup);

// =========================================================================
// STATE
// =========================================================================
const state = {
  mode: 'pov', // 'pov' | 'diamond'
  floorId: 'F1',
  built: null,
  diamondBuilt: null,
  pos: new THREE.Vector3(0, 1.20, 12),
  targetPos: null,
  crouched: false,
  eyeY: 1.20,
  yaw: 0,
  pitch: 0,
  targetYaw: 0,
  targetPitch: 0,
  // Diamond orbit camera
  orbitYaw: 0.62,
  orbitPitch: 0.24,
  orbitDist: 42,
  // Input
  dragging: false,
  dragMoved: false,
  downX: 0,
  downY: 0,
  lastX: 0,
  lastY: 0,
  keys: new Set(),
  bobPhase: 0,
  hovered: null,
  transitioning: false,
  audioOn: false,
  audioCtx: null,
  audioNodes: null,
};

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

// =========================================================================
// HUD ELEMENTS
// =========================================================================
const elFloorBadge = document.getElementById('floor-badge');
const elFloorName = document.getElementById('floor-name');
const elFloorSub = document.getElementById('floor-sub');
const elFloorCite = document.getElementById('floor-cite');
const elTooltip = document.getElementById('hover-tooltip');
const elFade = document.getElementById('fade-veil');
const elLoreModal = document.getElementById('lore-card');
const elLoreTitle = document.getElementById('lore-title');
const elLoreCite = document.getElementById('lore-cite');
const elLoreBody = document.getElementById('lore-body');
const elRail = document.getElementById('diamond-rail');
const btnDiamond = document.getElementById('btn-diamond');
const btnAudio = document.getElementById('btn-audio');
const btnUp = document.getElementById('btn-step-up');
const btnDown = document.getElementById('btn-step-down');

// =========================================================================
// BUILD RIGHT-EDGE STEPPED AMETHYST DIAMOND RAIL
// =========================================================================
const RAIL_ORDER = ['F6', 'F5', 'F4', 'F3', 'F2', 'F1', 'EXT', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6'];

function buildDiamondRail() {
  elRail.innerHTML = '';
  const topLabel = document.createElement('div');
  topLabel.className = 'rail-cap';
  topLabel.textContent = 'ABOVE GROUND';
  elRail.appendChild(topLabel);

  RAIL_ORDER.forEach((id) => {
    const f = FLOOR_BY_ID[id];
    if (id === 'B1') {
      const div = document.createElement('div');
      div.className = 'rail-ground-line';
      div.innerHTML = '<span>THE ARCHIVES BELOW</span>';
      elRail.appendChild(div);
    }
    const btn = document.createElement('button');
    btn.className = `rail-tier ${f.tier < 0 ? 'below' : f.id === 'EXT' ? 'ext' : 'above'}`;
    btn.dataset.floor = id;
    // Proportional diamond bar width!
    const pct = id === 'EXT' ? 100 : Math.round((f.diamondWidth / 38) * 100);
    btn.style.setProperty('--tier-w', `${pct}%`);
    btn.title = `${f.short} · ${f.name} (${f.cite})`;
    btn.innerHTML = `<span class="tier-bar"></span><span class="tier-code">${f.short}</span><span class="tier-lbl">${shortLabel(f)}</span>`;
    btn.addEventListener('click', () => {
      if (state.mode === 'diamond') setMode('pov', id);
      else goToFloor(id);
    });
    elRail.appendChild(btn);
  });
}

function shortLabel(f) {
  const map = {
    F6: 'High Council Apex',
    F5: 'Antechamber & Watch',
    F4: 'Cloisters & Study',
    F3: 'Battle Gallery & Hall',
    F2: 'Classrooms & Labs',
    F1: 'Great Hall, Portraits & Bays',
    EXT: 'Door Guardians',
    B1: 'K’aelen & Catprentices',
    B2: 'Empty Plinth & Rolls',
    B3: 'Atlas & Chronicles',
    B4: 'Forbidden Stacks',
    B5: 'Nekonomicon & Stacks',
    B6: 'Vestibule & Diary Vault',
  };
  return map[f.id] || f.name;
}

function updateRailUI() {
  elRail.querySelectorAll('.rail-tier').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.floor === state.floorId && state.mode === 'pov');
  });
  const f = FLOOR_BY_ID[state.floorId];
  MAGIC_UNIFORMS.uMagicLevel.value = state.mode === 'diamond' ? 0.72 : (FLOOR_MAGIC_LEVEL[state.floorId] ?? 0.45);
  MAGIC_UNIFORMS.uNekoBoost.value = state.mode === 'diamond' ? 0.25 : (state.floorId === 'B5' ? 1.0 : state.floorId === 'B6' ? 0.45 : state.floorId === 'B4' ? 0.30 : 0.0);

  const elResBar = document.getElementById('resonance-fill');
  const elResLbl = document.getElementById('resonance-label');
  if (elResBar && elResLbl) {
    const pct = Math.min(100, Math.round((MAGIC_UNIFORMS.uMagicLevel.value / 0.92) * 100));
    elResBar.style.width = `${pct}%`;
    elResLbl.textContent = state.floorId === 'B5'
      ? 'WALL VOREATH · PEAK (NEKONOMICON)'
      : state.floorId === 'B6'
      ? 'WALL VOREATH · DEEP VAULT ECHO'
      : `WALL VOREATH · ${pct}%`;
  }

  elFloorBadge.textContent = state.mode === 'diamond' ? 'DIAMOND CUTAWAY' : `${f.short} · ${f.tier > 0 ? (f.tier === 1 ? 'GROUND TIER' : `+${f.tier - 1} ABOVE`) : f.id === 'EXT' ? 'EXTERIOR' : `${Math.abs(f.tier)} BELOW`}`;
  elFloorName.textContent = state.mode === 'diamond' ? 'The Aard Voreath Templu — Full Amethyst Diamond' : f.name;
  elFloorSub.textContent = state.mode === 'diamond'
    ? '“It’s not a ziggurat, not really. The temple goes down just as far into the mountain as it rises above. So technically, it’s a diamond.” — Doye Spottedlegs'
    : f.desc;
  elFloorCite.textContent = state.mode === 'diamond' ? 'The Divergent Path, p. 110 · Click any glowing tier to enter in 1st-Person POV' : f.cite;

  btnUp.disabled = state.mode === 'diamond' || !f.upTo;
  btnDown.disabled = state.mode === 'diamond' || !f.downTo;
  btnUp.textContent = f.upTo ? `▲ ${f.upTo}` : '▲ Peak';
  btnDown.textContent = f.downTo ? `▼ ${f.downTo}` : '▼ Vault';
  btnDiamond.classList.toggle('active', state.mode === 'diamond');
}

// =========================================================================
// LOAD FLOOR OR DIAMOND OVERVIEW
// =========================================================================
function clearBuilt(obj) {
  if (!obj) return;
  scene.remove(obj.group);
}

function mountFloor(floorId) {
  if (state.diamondBuilt) {
    clearBuilt(state.diamondBuilt);
    state.diamondBuilt = null;
  }
  if (state.built) clearBuilt(state.built);

  state.floorId = floorId;
  state.mode = 'pov';
  const f = FLOOR_BY_ID[floorId];
  scene.background = new THREE.Color(f.fogColor);
  scene.fog = new THREE.FogExp2(f.fogColor, f.fogDensity);

  state.built = buildFloorScene(floorId);
  scene.add(state.built.group);

  const sp = state.built.spawn;
  const baseEye = ART_MANIFEST.navigation?.eyeHeight || 1.20;
  state.crouched = false;
  state.eyeY = baseEye;
  state.pos.set(sp.x, baseEye, sp.z);
  state.targetPos = null;
  state.yaw = sp.yaw || 0;
  state.targetYaw = state.yaw;
  state.pitch = floorId === 'EXT' ? 0.14 : 0.0;
  state.targetPitch = state.pitch;

  hideLore();
  updateRailUI();
  updateAudioPitch();
}

function mountDiamond() {
  if (state.built) {
    clearBuilt(state.built);
    state.built = null;
  }
  if (state.diamondBuilt) clearBuilt(state.diamondBuilt);

  state.mode = 'diamond';
  ringGroup.visible = false;
  scene.background = new THREE.Color(0x0b0618);
  scene.fog = new THREE.FogExp2(0x0b0618, 0.006);

  state.diamondBuilt = buildDiamondOverview();
  scene.add(state.diamondBuilt.group);
  hideLore();
  updateRailUI();
}

async function goToFloor(floorId) {
  if (state.transitioning || (floorId === state.floorId && state.mode === 'pov')) return;
  state.transitioning = true;
  elFade.classList.add('on');
  await new Promise(r => setTimeout(r, 220));
  mountFloor(floorId);
  await new Promise(r => setTimeout(r, 70));
  elFade.classList.remove('on');
  state.transitioning = false;
}

async function setMode(mode, floorId = state.floorId) {
  if (state.transitioning) return;
  state.transitioning = true;
  elFade.classList.add('on');
  await new Promise(r => setTimeout(r, 200));
  if (mode === 'diamond') mountDiamond();
  else mountFloor(floorId);
  await new Promise(r => setTimeout(r, 60));
  elFade.classList.remove('on');
  state.transitioning = false;
}

// =========================================================================
// LORE INSPECTION MODAL
// =========================================================================
function showLore(info) {
  elLoreTitle.textContent = info.title || 'Templu Record';
  elLoreCite.textContent = info.cite || '';
  elLoreBody.textContent = info.text || '';
  elLoreModal.classList.add('open');
}

function hideLore() {
  elLoreModal.classList.remove('open');
}

document.getElementById('lore-close').addEventListener('click', hideLore);

// =========================================================================
// WALKABILITY & COLLISION CLAMP
// =========================================================================
function clampToWalkBounds(pos) {
  if (!state.built || !state.built.walkBounds.length) return;
  // Find best matching bound or project to nearest valid bound
  let inside = false;
  let groundY = 0;

  for (const b of state.built.walkBounds) {
    if (b.type === 'rect') {
      if (pos.x >= b.minX && pos.x <= b.maxX && pos.z >= b.minZ && pos.z <= b.maxZ) {
        inside = true;
        if (b.ramp) {
          const t = THREE.MathUtils.clamp((pos.z - b.ramp.zStart) / (b.ramp.zEnd - b.ramp.zStart), 0, 1);
          groundY = Math.max(groundY, THREE.MathUtils.lerp(b.ramp.yStart, b.ramp.yEnd, t));
        } else {
          groundY = Math.max(groundY, b.y || 0);
        }
      }
    } else if (b.type === 'circle') {
      const dx = pos.x - b.cx, dz = pos.z - b.cz;
      if (dx * dx + dz * dz <= b.r * b.r) {
        inside = true;
        groundY = Math.max(groundY, b.y || 0);
      }
    }
  }

  if (!inside) {
    // Project to nearest bound
    let bestDist = Infinity;
    let bestX = pos.x, bestZ = pos.z, bestY = 0;
    for (const b of state.built.walkBounds) {
      let cx, cz, cy = b.y || 0;
      if (b.type === 'rect') {
        cx = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
        cz = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
        if (b.ramp) {
          const t = THREE.MathUtils.clamp((cz - b.ramp.zStart) / (b.ramp.zEnd - b.ramp.zStart), 0, 1);
          cy = THREE.MathUtils.lerp(b.ramp.yStart, b.ramp.yEnd, t);
        }
      } else {
        const dx = pos.x - b.cx, dz = pos.z - b.cz;
        const len = Math.hypot(dx, dz) || 1;
        cx = b.cx + (dx / len) * b.r;
        cz = b.cz + (dz / len) * b.r;
      }
      const d = (pos.x - cx) ** 2 + (pos.z - cz) ** 2;
      if (d < bestDist) {
        bestDist = d;
        bestX = cx; bestZ = cz; bestY = cy;
      }
    }
    pos.x = bestX;
    pos.z = bestZ;
    groundY = bestY;
  }

  pos.y = THREE.MathUtils.lerp(pos.y, groundY + 1.65, 0.22);
}

// =========================================================================
// RAYCASTING (HOVER & CLICK)
// =========================================================================
function updatePointer(e) {
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

function getInteractiveHit() {
  const root = state.mode === 'diamond' ? state.diamondBuilt?.group : state.built?.group;
  if (!root) return null;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(root.children, true);
  for (const h of hits) {
    let o = h.object;
    while (o) {
      if (o.userData && o.userData.interactive) {
        return { hit: h, info: o.userData.interactive };
      }
      o = o.parent;
    }
    // Stop at solid occluder if walkable floor wasn't hit first
    if (h.object.userData && h.object.userData.walkable) {
      return { hit: h, walkable: true };
    }
  }
  return null;
}

// =========================================================================
// MOUSE-FIRST CONTROLS + OPTIONAL WASD/ARROWS
// =========================================================================
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  state.dragging = true;
  state.dragMoved = false;
  state.downX = state.lastX = e.clientX;
  state.downY = state.lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  updatePointer(e);

  if (state.dragging) {
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    if (Math.hypot(e.clientX - state.downX, e.clientY - state.downY) > 5) {
      state.dragMoved = true;
    }

    if (state.mode === 'diamond') {
      state.orbitYaw -= dx * 0.006;
      state.orbitPitch = THREE.MathUtils.clamp(state.orbitPitch + dy * 0.005, -0.75, 0.95);
    } else {
      state.targetYaw += dx * 0.0042;
      state.targetPitch = THREE.MathUtils.clamp(state.targetPitch + dy * 0.0036, -0.82, 0.92);
    }
    elTooltip.classList.remove('show');
    return;
  }

  // Hover detection
  const res = getInteractiveHit();
  if (res && res.info) {
    state.hovered = res.info;
    ringGroup.visible = false;
    canvas.style.cursor = 'pointer';
    elTooltip.textContent = res.info.type === 'portal' ? res.info.label : `Inspect · ${res.info.title}`;
    elTooltip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 16)}px`;
    elTooltip.style.top = `${Math.max(16, e.clientY - 12)}px`;
    elTooltip.classList.add('show');
  } else if (res && res.walkable && state.mode === 'pov') {
    state.hovered = null;
    canvas.style.cursor = 'grab';
    elTooltip.classList.remove('show');
    ringGroup.visible = true;
    ringGroup.position.set(res.hit.point.x, res.hit.point.y + 0.04, res.hit.point.z);
  } else {
    state.hovered = null;
    ringGroup.visible = false;
    canvas.style.cursor = 'grab';
    elTooltip.classList.remove('show');
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!state.dragging) return;
  state.dragging = false;
  try { canvas.releasePointerCapture(e.pointerId); } catch {}
  if (state.dragMoved) return;

  updatePointer(e);
  const res = getInteractiveHit();
  if (!res) return;

  if (res.info) {
    if (res.info.type === 'portal') {
      if (state.mode === 'diamond') setMode('pov', res.info.targetFloor);
      else goToFloor(res.info.targetFloor);
    } else if (res.info.type === 'lore') {
      showLore(res.info);
    }
  } else if (res.walkable && state.mode === 'pov') {
    hideLore();
    state.targetPos = new THREE.Vector3(res.hit.point.x, state.pos.y, res.hit.point.z);
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (state.mode === 'diamond') {
    state.orbitDist = THREE.MathUtils.clamp(state.orbitDist + e.deltaY * 0.025, 18, 72);
  } else {
    state.targetPos = null;
    const step = -Math.sign(e.deltaY) * 1.15;
    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    state.pos.addScaledVector(fwd, step);
    clampToWalkBounds(state.pos);

    // Walking right up to the front double doors on EXT smoothly enters F1
    if (state.floorId === 'EXT' && !state.transitioning && state.pos.z < -4.6 && Math.abs(state.pos.x) < 3.0) {
      goToFloor('F1');
    }
  }
}, { passive: false });

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'escape') { hideLore(); return; }
  if (k === 'm') { setMode(state.mode === 'diamond' ? 'pov' : 'diamond'); return; }
  if (k === 'c' && state.mode === 'pov') { state.crouched = !state.crouched; return; }
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    state.keys.add(k);
    state.targetPos = null;
  }
});
window.addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));

btnDiamond.addEventListener('click', () => setMode(state.mode === 'diamond' ? 'pov' : 'diamond'));
btnUp.addEventListener('click', () => {
  const f = FLOOR_BY_ID[state.floorId];
  if (f?.upTo) goToFloor(f.upTo);
});
btnDown.addEventListener('click', () => {
  const f = FLOOR_BY_ID[state.floorId];
  if (f?.downTo) goToFloor(f.downTo);
});

// =========================================================================
// SUBTLE PROCEDURAL WEB AUDIO GNOTIC-WELL HUM (OPT-IN)
// =========================================================================
function toggleAudio() {
  if (!state.audioOn) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!state.audioCtx) state.audioCtx = new AC();
    if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
    const osc1 = state.audioCtx.createOscillator();
    const osc2 = state.audioCtx.createOscillator();
    const gain = state.audioCtx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    gain.gain.value = 0.035;
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(state.audioCtx.destination);
    osc1.start();
    osc2.start();
    state.audioNodes = { osc1, osc2, gain };
    state.audioOn = true;
    btnAudio.classList.add('active');
    btnAudio.textContent = '♪ Hum On';
    updateAudioPitch();
  } else {
    if (state.audioNodes) {
      try { state.audioNodes.osc1.stop(); state.audioNodes.osc2.stop(); } catch {}
      state.audioNodes = null;
    }
    state.audioOn = false;
    btnAudio.classList.remove('active');
    btnAudio.textContent = '♪ Gnotic Hum';
  }
}

function updateAudioPitch() {
  if (!state.audioOn || !state.audioNodes) return;
  const f = FLOOR_BY_ID[state.floorId];
  // Deeper resonant drone as you descend into the Archives (B6 = deepest, F6 = airy high)
  const baseHz = 78 + (f.tier + 6) * 6.5;
  state.audioNodes.osc1.frequency.setTargetAtTime(baseHz, state.audioCtx.currentTime, 0.4);
  state.audioNodes.osc2.frequency.setTargetAtTime(baseHz * 1.5, state.audioCtx.currentTime, 0.4);
}
btnAudio.addEventListener('click', toggleAudio);

// =========================================================================
// ANIMATION LOOP
// =========================================================================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let prevTime = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  const t = now / 1000;

  // Drive live GLSL translucent amethyst wall magic shader!
  MAGIC_UNIFORMS.uTime.value = t;
  MAGIC_UNIFORMS.uPlayerPos.value.copy(camera.position);
  if (state.mode === 'pov' && state.floorId === 'B5') {
    // Dynamically ramp internal wall magic even hotter the closer you stand to the Nekonomicon pedestal!
    const distToNeko = Math.hypot(state.pos.x, state.pos.z);
    const prox = THREE.MathUtils.clamp(1.0 - distToNeko / 16.0, 0, 1);
    MAGIC_UNIFORMS.uNekoBoost.value = 0.75 + prox * 0.95;
  }

  if (state.mode === 'diamond') {
    if (!state.dragging) state.orbitYaw += dt * 0.14;
    const cx = Math.sin(state.orbitYaw) * Math.cos(state.orbitPitch) * state.orbitDist;
    const cy = Math.sin(state.orbitPitch) * state.orbitDist - 1.0;
    const cz = Math.cos(state.orbitYaw) * Math.cos(state.orbitPitch) * state.orbitDist;
    camera.position.set(cx, cy, cz);
    camera.lookAt(0, -1.0, 0);
    if (state.diamondBuilt) state.diamondBuilt.anims.forEach(fn => fn(t, dt));
  } else {
    // Smooth first-person look damping
    state.yaw = THREE.MathUtils.lerp(state.yaw, state.targetYaw, 0.22);
    state.pitch = THREE.MathUtils.lerp(state.pitch, state.targetPitch, 0.22);

    let moving = false;
    // Click-to-walk smooth glide
    if (state.targetPos) {
      const dx = state.targetPos.x - state.pos.x;
      const dz = state.targetPos.z - state.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.14) {
        const speed = Math.min(dist * 4.5, 5.4);
        state.pos.x += (dx / dist) * speed * dt;
        state.pos.z += (dz / dist) * speed * dt;
        moving = true;
      } else {
        state.targetPos = null;
      }
    }

    // Arrow keys: Up/Down = forward/back, Left/Right = turn camera!
    // WASD: W/S = forward/back, A/D = strafe left/right.
    const turnSpeed = 2.0 * dt;
    if (state.keys.has('arrowleft')) { state.targetYaw += turnSpeed; }
    if (state.keys.has('arrowright')) { state.targetYaw -= turnSpeed; }

    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const moveSpeed = 5.4 * dt;
    if (state.keys.has('w') || state.keys.has('arrowup')) { state.pos.addScaledVector(fwd, moveSpeed); moving = true; }
    if (state.keys.has('s') || state.keys.has('arrowdown')) { state.pos.addScaledVector(fwd, -moveSpeed); moving = true; }
    if (state.keys.has('a')) { state.pos.addScaledVector(right, -moveSpeed); moving = true; }
    if (state.keys.has('d')) { state.pos.addScaledVector(right, moveSpeed); moving = true; }

    clampToWalkBounds(state.pos);

    // Walking right up to the front double doors on EXT smoothly enters F1
    if (state.floorId === 'EXT' && !state.transitioning && state.pos.z < -4.6 && Math.abs(state.pos.x) < 3.0) {
      goToFloor('F1');
    }

    if (moving) state.bobPhase += dt * 9.5;
    const bob = moving ? Math.sin(state.bobPhase) * 0.04 : Math.sin(t * 1.4) * 0.008;
    const targetEye = state.crouched
      ? (ART_MANIFEST.navigation?.crouchEyeHeight || 0.68)
      : (ART_MANIFEST.navigation?.eyeHeight || 1.20);
    state.eyeY += (targetEye - state.eyeY) * Math.min(1, dt * 8.0);
    const floorBaseY = Math.max(0, state.pos.y - (ART_MANIFEST.navigation?.eyeHeight || 1.20));

    camera.position.set(state.pos.x, floorBaseY + state.eyeY + bob, state.pos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = state.yaw;
    camera.rotation.x = state.pitch;

    if (ringGroup.visible) {
      outerRing.rotation.z = t * 1.2;
      const s = 0.92 + Math.sin(t * 4) * 0.08;
      ringGroup.scale.set(s, 1, s);
    }

    if (state.built) state.built.anims.forEach(fn => fn(t, dt));
  }

  renderer.render(scene, camera);
}

// =========================================================================
// BOOT
// =========================================================================
buildDiamondRail();
const params = new URLSearchParams(window.location.search);
const startMode = params.get('mode');
const startFloor = FLOOR_BY_ID[params.get('floor')?.toUpperCase()] ? params.get('floor').toUpperCase() : 'EXT';
if (startMode === 'diamond') mountDiamond();
else mountFloor(startFloor);

// Expose clean hook for debugging / Playwright verification
window.__TEMPLU_3D__ = { goToFloor, setMode, state, FLOORS };
requestAnimationFrame(tick);
