import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import * as SkeletonUtils from '../vendor/SkeletonUtils.js';
import {
  CANON_PRESETS,
  COAT_SWATCHES,
  EYE_PALETTE,
  preloadAllCatMaps,
  synthesizeCatTexture,
  applyBreedMorphs,
} from './cat-coat-engine.js?v=15';

const BUST = '?v=15';

const MODEL_PATHS = {
  tunic: {
    bipedal:   './assets/models/characters/cat-mage-tunic-bipedal.glb' + BUST,
    quadruped: './assets/models/characters/cat-mage-tunic-quadruped.glb' + BUST,
  },
  cowl: {
    bipedal:   './assets/models/characters/cat-mage-bipedal.glb' + BUST,
    quadruped: './assets/models/characters/cat-mage-quadruped.glb' + BUST,
  },
};

const QUAD_POSTURES = new Set(['quad_walk', 'quad_idle', 'cat_loaf', 'cat_groom', 'cat_sit']);

const CLIP_MAP = {
  quad_walk:    'QuadrupedWalk',
  quad_idle:    'QuadrupedIdle',
  cat_loaf:     'CatLoaf',
  cat_groom:    'CatSitGroom',
  cat_sit:      'CatSitAlert',
  orb_cast:     'OrbCast',
  stack_search: 'StackSearch',
  ladder_climb: 'LadderClimb',
  meditate:     'Meditate',
  seated:       'Seated',
};

// =========================================================================
// SCENE, RENDERER & ORBIT CONTROLS
// =========================================================================
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1724);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.04, 50);
camera.position.set(1.08, 0.66, -1.24);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 0.28;
controls.maxDistance = 5.5;
controls.target.set(0, 0.34, 0);
controls.update();

// =========================================================================
// STUDIO LIGHTING (NEUTRAL 3-POINT vs TEMPLU TORCHLIGHT)
// =========================================================================
const studioLights = new THREE.Group();
const hemiStudio = new THREE.HemisphereLight(0xf6f3ff, 0x3b3248, 1.38);
const keyStudio = new THREE.DirectionalLight(0xfffaf0, 1.95);
keyStudio.position.set(2.2, 3.4, -2.6);
keyStudio.castShadow = true;
keyStudio.shadow.mapSize.set(1024, 1024);
const fillStudio = new THREE.DirectionalLight(0xd9e6ff, 0.98);
fillStudio.position.set(-2.6, 2.0, -1.5);
const rimStudio = new THREE.DirectionalLight(0xe5d4ff, 1.15);
rimStudio.position.set(0.4, 2.5, 3.0);
studioLights.add(hemiStudio, keyStudio, fillStudio, rimStudio);
scene.add(studioLights);

const templuLights = new THREE.Group();
const hemiTemplu = new THREE.HemisphereLight(0x6c43b8, 0x1a0e2e, 0.88);
const torchL = new THREE.PointLight(0xffa042, 7.5, 10);
torchL.position.set(1.8, 2.0, -1.6);
const torchR = new THREE.PointLight(0x9b5eff, 5.5, 10);
torchR.position.set(-1.9, 1.6, 1.5);
templuLights.add(hemiTemplu, torchL, torchR);
templuLights.visible = false;
scene.add(templuLights);

// =========================================================================
// TURNTABLE PEDESTAL & CONTEXTUAL PROPS
// =========================================================================
const pedestal = new THREE.Group();
const disc = new THREE.Mesh(
  new THREE.CylinderGeometry(0.95, 1.02, 0.06, 48),
  new THREE.MeshStandardMaterial({ color: 0x261f33, roughness: 0.7, metalness: 0.15 })
);
disc.position.y = -0.03;
disc.receiveShadow = true;
pedestal.add(disc);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.96, 0.012, 10, 64),
  new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.35, metalness: 0.8 })
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.002;
pedestal.add(ring);

const grid = new THREE.GridHelper(10, 20, 0x45365e, 0x2a213b);
grid.position.y = -0.062;
pedestal.add(grid);
scene.add(pedestal);

// Floating Voreath Orb prop (for OrbCast — gentle luminous glow so face stays crisp!)
const orbGroup = new THREE.Group();
const orbCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.082, 20, 14),
  new THREE.MeshStandardMaterial({ color: 0xfff5d9, emissive: 0x9b5eff, emissiveIntensity: 1.45, roughness: 0.15 })
);
const orbHalo = new THREE.Mesh(
  new THREE.SphereGeometry(0.12, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0xb784ff, transparent: true, opacity: 0.20, depthWrite: false, blending: THREE.AdditiveBlending })
);
const orbLight = new THREE.PointLight(0xb784ff, 0.55, 2.2);
orbGroup.add(orbCore, orbHalo, orbLight);
orbGroup.position.set(0, 0.82, -0.44);
orbGroup.visible = false;
scene.add(orbGroup);

// Scroll prop (for StackSearch)
const scrollProp = new THREE.Mesh(
  new THREE.CylinderGeometry(0.032, 0.032, 0.28, 12),
  new THREE.MeshStandardMaterial({ color: 0xedd8ad, roughness: 0.8 })
);
scrollProp.rotation.z = Math.PI / 2;
scrollProp.position.set(-0.11, 0.78, -0.34);
scrollProp.visible = false;
scene.add(scrollProp);

// Reference wooden ladder rungs (for LadderClimb)
const ladderRef = new THREE.Group();
const lWood = new THREE.MeshStandardMaterial({ color: 0x56321b, roughness: 0.7 });
[-0.27, 0.27].forEach((x) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.2, 0.07), lWood);
  rail.position.set(x, 1.1, -0.34);
  ladderRef.add(rail);
});
for (let i = 0; i < 6; i++) {
  const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.54, 8), lWood);
  rung.rotation.z = Math.PI / 2;
  rung.position.set(0, 0.25 + i * 0.34, -0.34);
  ladderRef.add(rung);
}
ladderRef.visible = false;
scene.add(ladderRef);

// =========================================================================
// STATE & LOADER
// =========================================================================
const loader = new GLTFLoader();
const loadedGLTF = { tunic: {}, cowl: {} };

const state = {
  wardrobe: 'tunic',
  posture: 'quad_walk',
  presetKey: 'soryn',
  config: { ...CANON_PRESETS.soryn },
  paused: false,
  speed: 1.0,
  autoSpin: false,
  studioLight: true,
  activeRoot: null,
  activeTag: 'tunic-quadruped',
  mixer: null,
  action: null,
  camLerp: null,
  retexTimer: null,
};

const holder = new THREE.Group();
scene.add(holder);

function loadAll() {
  const jobs = [preloadAllCatMaps()];
  for (const w of ['tunic', 'cowl']) {
    for (const form of ['bipedal', 'quadruped']) {
      jobs.push(
        new Promise((resolve) => {
          loader.load(
            MODEL_PATHS[w][form],
            (gltf) => {
              gltf.scene.traverse((o) => {
                if (o.isMesh) {
                  o.castShadow = true;
                  o.receiveShadow = true;
                  o.frustumCulled = false;
                  const mats = Array.isArray(o.material) ? o.material : [o.material];
                  mats.forEach((m) => {
                    if (m && m.map && !m.userData.origMap) m.userData.origMap = m.map;
                  });
                }
              });
              loadedGLTF[w][form] = gltf;
              resolve();
            },
            undefined,
            (err) => {
              console.warn('Failed to load', w, form, err);
              resolve();
            }
          );
        })
      );
    }
  }
  return Promise.all(jobs);
}

function getBreedLabel(b) {
  if (b <= 0.14) return 'Hairless Sphynx';
  if (b <= 0.32) return 'Sleek Bengal / Oriental';
  if (b <= 0.56) return 'Domestic Shorthair';
  if (b <= 0.78) return 'Plush Semi-Longhair';
  return 'Fluffy Maine Coon';
}

function applyAppearanceToActive(resolution = 512) {
  if (!state.activeRoot) return;
  const tag = state.activeTag;
  state.activeRoot.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (!m || m.name === 'Mat_Whisker') return;
      const orig = m.userData.origMap || m.map;
      if (orig) {
        m.userData.origMap = orig;
        m.map = synthesizeCatTexture(orig, tag, state.config, resolution);
        m.needsUpdate = true;
      }
    });
  });
  applyBreedMorphs(state.activeRoot, state.config);
}

function scheduleAppearanceUpdate() {
  if (state.retexTimer) clearTimeout(state.retexTimer);
  state.retexTimer = setTimeout(() => {
    applyAppearanceToActive(512);
  }, 35);
}

function mountCurrent() {
  if (state.activeRoot) {
    holder.remove(state.activeRoot);
    state.activeRoot = null;
  }
  state.mixer = null;
  state.action = null;

  const isQuad = QUAD_POSTURES.has(state.posture);
  const form = isQuad ? 'quadruped' : 'bipedal';
  const gltf = loadedGLTF[state.wardrobe][form] || loadedGLTF.cowl[form];
  if (!gltf) return;

  state.activeTag = `${state.wardrobe}-${form}`;

  const clone = SkeletonUtils.clone(gltf.scene);
  let verts = 0, tris = 0, morphCount = 0, hasWhiskers = false;
  clone.traverse((o) => {
    if (o.isMesh) {
      const geo = o.geometry;
      if (geo?.attributes?.position) verts += geo.attributes.position.count;
      if (geo?.index) tris += Math.round(geo.index.count / 3);
      else if (geo?.attributes?.position) tris += Math.round(geo.attributes.position.count / 3);
      if (o.morphTargetDictionary) morphCount = Math.max(morphCount, Object.keys(o.morphTargetDictionary).length);
      if (o.name === 'Whiskers' || o.material?.name === 'Mat_Whisker') hasWhiskers = true;

      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        const nm = m.clone();
        nm.userData.origMap = m.userData.origMap || m.map;
        return nm;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    }
  });

  // Meshy GLBs face +Z natively -> rotate 180 deg so front faces -Z (toward camera & orb!)
  clone.rotation.y = Math.PI;
  holder.add(clone);
  state.activeRoot = clone;

  // Bind animation FIRST so grounding accounts for rest/standing vs loafing/sitting height cleanly!
  const wantClip = CLIP_MAP[state.posture] || 'QuadrupedWalk';
  const mixer = new THREE.AnimationMixer(clone);
  const clip = gltf.animations.find((c) => c.name === wantClip) || gltf.animations[0];
  if (clip) {
    const act = mixer.clipAction(clip);
    act.play();
    act.timeScale = state.paused ? 0 : state.speed;
    state.action = act;
  }
  state.mixer = mixer;

  // Ground paws cleanly on pedestal (standing paws flush at y=0; loaf & sit settled flush on stone!)
  clone.updateMatrixWorld(true);
  const restBox = new THREE.Box3().setFromObject(clone);
  if (isFinite(restBox.min.y)) {
    let baseShift = -restBox.min.y;
    if (state.posture === 'cat_loaf') baseShift += 0.085;
    else if (state.posture === 'cat_groom' || state.posture === 'cat_sit') baseShift += 0.068;
    clone.position.y = baseShift;
  }

  // Apply BG3 coat + eyes + canon piping + breed morphs immediately
  applyAppearanceToActive(512);

  // Contextual props
  orbGroup.visible = state.posture === 'orb_cast';
  scrollProp.visible = state.posture === 'stack_search';
  ladderRef.visible = state.posture === 'ladder_climb';

  const rankStr = state.config.councilPiping ? 'High Council (Gold Collar/Cuff Piping)' : 'Guild Magician (Unadorned Purple)';
  document.getElementById('mesh-stats').innerHTML =
    `Wardrobe: <b>${state.wardrobe === 'tunic' ? 'Tunic Only' : 'Robe + Cowl'}</b> · ${rankStr}<br/>` +
    `Form: <b>${isQuad ? 'Quadruped' : 'Bipedal'}</b> · Clip: <b>${clip ? clip.name : 'None'}</b><br/>` +
    `3D Whiskers: <b>${hasWhiskers ? 'Yes (20 tapered)' : 'No'}</b> · Morphs: <b>${morphCount}</b><br/>` +
    `Geometry: ${verts.toLocaleString()} verts · ${tris.toLocaleString()} tris`;
}

function focusCamera(preset) {
  const isQuad = QUAD_POSTURES.has(state.posture);
  const isLoaf = state.posture === 'cat_loaf';
  const isSit  = state.posture === 'cat_groom' || state.posture === 'cat_sit';
  let pos, tgt;
  if (preset === 'face') {
    if (isQuad) {
      const fy = isLoaf ? 0.34 : (isSit ? 0.56 : 0.48);
      const fz = isSit ? -0.18 : -0.32;
      tgt = new THREE.Vector3(0.0, fy, fz);
      pos = new THREE.Vector3(0.22, fy + 0.05, fz - 0.56);
    } else {
      tgt = new THREE.Vector3(0.0, 0.98, -0.06);
      pos = new THREE.Vector3(0.18, 1.02, -0.74);
    }
  } else if (preset === 'paws') {
    if (isQuad) {
      tgt = new THREE.Vector3(0.0, isLoaf ? 0.16 : 0.24, -0.04);
      pos = new THREE.Vector3(1.18, 0.36, -0.22);
    } else {
      tgt = new THREE.Vector3(0.0, 0.84, -0.32);
      pos = new THREE.Vector3(0.68, 0.94, -1.05);
    }
  } else if (preset === 'back') {
    tgt = isQuad ? new THREE.Vector3(0, 0.30, 0.05) : new THREE.Vector3(0, 0.64, 0);
    pos = isQuad ? new THREE.Vector3(0.62, 0.58, 1.38) : new THREE.Vector3(0.55, 1.05, 2.10);
  } else {
    tgt = isQuad ? new THREE.Vector3(0, isLoaf ? 0.22 : 0.34, 0) : new THREE.Vector3(0, 0.64, 0);
    pos = isQuad ? new THREE.Vector3(1.08, 0.64, -1.18) : new THREE.Vector3(0.95, 1.02, -2.10);
  }
  state.camLerp = { pos, tgt, alpha: 0 };
}

// =========================================================================
// UI SYNCHRONIZATION & WIRING
// =========================================================================
function setActiveGroup(attr, value) {
  document.querySelectorAll(`button[data-${attr}]`).forEach((b) => {
    b.classList.toggle('active', b.dataset[attr] === value);
  });
}

function syncUIFromConfig() {
  const c = state.config;
  document.getElementById('breed-slider').value = c.breed;
  document.getElementById('breed-label').textContent = getBreedLabel(c.breed);
  document.getElementById('stout-slider').value = c.stout;
  document.getElementById('pattern-select').value = c.pattern;
  document.getElementById('base-color').value = c.baseColor;
  document.getElementById('pattern-color').value = c.patternColor;
  document.getElementById('pattern-intensity').value = c.patternIntensity;
  document.getElementById('chk-muzzle').checked = !!c.whiteMuzzle;
  document.getElementById('chk-splotch').checked = !!c.whiteFaceSplotch;
  document.getElementById('chk-bib').checked = !!c.whiteBib;
  document.getElementById('chk-belly').checked = !!c.whiteBelly;
  document.getElementById('chk-paws').checked = !!c.whitePaws;
  document.getElementById('chk-hetero').checked = !!c.heterochromia;
  document.getElementById('left-eye-color').value = c.leftEye;
  document.getElementById('right-eye-color').value = c.rightEye;
  document.getElementById('lbl-left-eye').textContent = c.heterochromia ? 'Left Eye' : 'Eye Color';
  document.getElementById('lbl-right-eye').style.display = c.heterochromia ? 'inline' : 'none';
  document.getElementById('right-eye-color').style.display = c.heterochromia ? 'inline-block' : 'none';
  setActiveGroup('rank', c.councilPiping ? 'council' : 'magician');
}

// Populate curated swatches
const baseSwatchEl = document.getElementById('base-swatches');
COAT_SWATCHES.forEach((sw) => {
  const btn = document.createElement('button');
  btn.className = 'swatch';
  btn.style.background = sw.hex;
  btn.title = sw.name;
  btn.addEventListener('click', () => {
    state.config.baseColor = sw.hex;
    document.getElementById('base-color').value = sw.hex;
    scheduleAppearanceUpdate();
  });
  baseSwatchEl.appendChild(btn);
});

const eyeSwatchEl = document.getElementById('eye-swatches');
Object.values(EYE_PALETTE).forEach((ew) => {
  const btn = document.createElement('button');
  btn.className = 'swatch';
  btn.style.background = ew.hex;
  btn.title = ew.name;
  btn.addEventListener('click', () => {
    state.config.leftEye = ew.hex;
    if (!state.config.heterochromia) state.config.rightEye = ew.hex;
    syncUIFromConfig();
    scheduleAppearanceUpdate();
  });
  eyeSwatchEl.appendChild(btn);
});

// Canon preset buttons
document.querySelectorAll('button[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const k = btn.dataset.preset;
    const p = CANON_PRESETS[k];
    if (!p) return;
    state.presetKey = k;
    state.config = { ...p };
    setActiveGroup('preset', k);
    document.getElementById('canon-note').textContent = p.note || '';
    syncUIFromConfig();
    applyAppearanceToActive(512);
    // Refresh stats line (rank might have changed!)
    const rankStr = state.config.councilPiping ? 'High Council (Gold Collar/Cuff Piping)' : 'Guild Magician (Unadorned Purple)';
    const st = document.getElementById('mesh-stats');
    if (st && st.innerHTML.includes('Wardrobe:')) {
      st.innerHTML = st.innerHTML.replace(/· (High Council[^<]*|Guild Magician[^<]*)/, `· ${rankStr}`);
    }
  });
});

// Breed & Build morph sliders (instant 60fps morph + debounced Sphynx skin texture update!)
document.getElementById('breed-slider').addEventListener('input', (e) => {
  state.config.breed = parseFloat(e.target.value);
  document.getElementById('breed-label').textContent = getBreedLabel(state.config.breed);
  if (state.activeRoot) applyBreedMorphs(state.activeRoot, state.config);
  scheduleAppearanceUpdate();
});

document.getElementById('stout-slider').addEventListener('input', (e) => {
  state.config.stout = parseFloat(e.target.value);
  if (state.activeRoot) applyBreedMorphs(state.activeRoot, state.config);
});

// Coat & Pattern controls
document.getElementById('pattern-select').addEventListener('change', (e) => {
  state.config.pattern = e.target.value;
  scheduleAppearanceUpdate();
});
document.getElementById('base-color').addEventListener('input', (e) => {
  state.config.baseColor = e.target.value;
  scheduleAppearanceUpdate();
});
document.getElementById('pattern-color').addEventListener('input', (e) => {
  state.config.patternColor = e.target.value;
  scheduleAppearanceUpdate();
});
document.getElementById('pattern-intensity').addEventListener('input', (e) => {
  state.config.patternIntensity = parseFloat(e.target.value);
  scheduleAppearanceUpdate();
});

[
  ['chk-muzzle', 'whiteMuzzle'],
  ['chk-splotch', 'whiteFaceSplotch'],
  ['chk-bib', 'whiteBib'],
  ['chk-belly', 'whiteBelly'],
  ['chk-paws', 'whitePaws'],
].forEach(([id, prop]) => {
  document.getElementById(id).addEventListener('change', (e) => {
    state.config[prop] = e.target.checked;
    scheduleAppearanceUpdate();
  });
});

// Eyes & Heterochromia
document.getElementById('chk-hetero').addEventListener('change', (e) => {
  state.config.heterochromia = e.target.checked;
  if (!e.target.checked) state.config.rightEye = state.config.leftEye;
  syncUIFromConfig();
  scheduleAppearanceUpdate();
});
document.getElementById('left-eye-color').addEventListener('input', (e) => {
  state.config.leftEye = e.target.value;
  if (!state.config.heterochromia) {
    state.config.rightEye = e.target.value;
    document.getElementById('right-eye-color').value = e.target.value;
  }
  scheduleAppearanceUpdate();
});
document.getElementById('right-eye-color').addEventListener('input', (e) => {
  state.config.rightEye = e.target.value;
  scheduleAppearanceUpdate();
});

// Canon Wardrobe & Rank
document.querySelectorAll('button[data-wardrobe]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.wardrobe = btn.dataset.wardrobe;
    setActiveGroup('wardrobe', state.wardrobe);
    mountCurrent();
  });
});
document.querySelectorAll('button[data-rank]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.config.councilPiping = btn.dataset.rank === 'council';
    setActiveGroup('rank', btn.dataset.rank);
    applyAppearanceToActive(512);
  });
});

// Postures
document.querySelectorAll('button[data-posture]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const wasQuad = QUAD_POSTURES.has(state.posture);
    state.posture = btn.dataset.posture;
    const isQuad = QUAD_POSTURES.has(state.posture);
    setActiveGroup('posture', state.posture);
    mountCurrent();
    if (wasQuad !== isQuad || state.posture === 'cat_loaf' || state.posture === 'cat_groom') {
      focusCamera('full');
      setActiveGroup('cam', 'full');
    }
  });
});

// Camera focus
document.querySelectorAll('button[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setActiveGroup('cam', btn.dataset.cam);
    focusCamera(btn.dataset.cam);
  });
});

// Randomize Cat!
document.getElementById('btn-randomize').addEventListener('click', () => {
  const pats = ['solid', 'mackerel', 'classic_swirl', 'bengal_rosettes', 'spotted', 'calico', 'tuxedo', 'colorpoint'];
  const eyeList = Object.values(EYE_PALETTE);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const hetero = Math.random() < 0.25;
  const le = pick(eyeList).hex;
  const re = hetero ? pick(eyeList).hex : le;
  state.config = {
    label: 'Custom Nyandorian',
    note: 'Randomized BG3 procedural feline mage.',
    breed: Math.round(Math.random() * 50) / 50,
    stout: Math.round(Math.random() * 35) / 50,
    baseColor: pick(COAT_SWATCHES).hex,
    pattern: pick(pats),
    patternColor: pick(COAT_SWATCHES).hex,
    patternIntensity: 0.65 + Math.random() * 0.30,
    whiteMuzzle: Math.random() < 0.4,
    whiteFaceSplotch: Math.random() < 0.25,
    whiteBib: Math.random() < 0.45,
    whiteBelly: Math.random() < 0.45,
    whitePaws: Math.random() < 0.45,
    leftEye: le,
    rightEye: re,
    heterochromia: hetero,
    councilPiping: Math.random() < 0.3,
  };
  document.querySelectorAll('button[data-preset]').forEach((b) => b.classList.remove('active'));
  document.getElementById('canon-note').textContent = state.config.note;
  syncUIFromConfig();
  applyAppearanceToActive(512);
});

document.getElementById('btn-pause').addEventListener('click', (e) => {
  state.paused = !state.paused;
  e.target.textContent = state.paused ? 'Resume Motion' : 'Pause Motion';
  e.target.classList.toggle('active', state.paused);
  if (state.action) state.action.timeScale = state.paused ? 0 : state.speed;
});

document.getElementById('speed-slider').addEventListener('input', (e) => {
  state.speed = parseFloat(e.target.value);
  if (state.action && !state.paused) state.action.timeScale = state.speed;
});

document.getElementById('btn-spin').addEventListener('click', (e) => {
  state.autoSpin = !state.autoSpin;
  controls.autoRotate = state.autoSpin;
  controls.autoRotateSpeed = 2.0;
  e.target.textContent = state.autoSpin ? 'Auto-Spin: On' : 'Auto-Spin: Off';
  e.target.classList.toggle('active', state.autoSpin);
});

document.getElementById('btn-light').addEventListener('click', (e) => {
  state.studioLight = !state.studioLight;
  studioLights.visible = state.studioLight;
  templuLights.visible = !state.studioLight;
  scene.background = new THREE.Color(state.studioLight ? 0x1b1724 : 0x0b0614);
  e.target.textContent = state.studioLight ? 'Light: Studio' : 'Light: Templu';
});

controls.addEventListener('start', () => { state.camLerp = null; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// =========================================================================
// MAIN LOOP
// =========================================================================
const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (state.mixer) state.mixer.update(dt);

  if (orbGroup.visible) {
    orbGroup.position.set(
      Math.sin(t * 1.4) * 0.025,
      0.86 + Math.sin(t * 2.2) * 0.03,
      -0.44 + Math.cos(t * 1.4) * 0.02
    );
    orbGroup.scale.setScalar(0.92 + Math.sin(t * 3.0) * 0.09);
  }

  if (state.camLerp) {
    state.camLerp.alpha = Math.min(1, state.camLerp.alpha + dt * 4.5);
    const k = 1 - Math.pow(1 - state.camLerp.alpha, 3);
    camera.position.lerp(state.camLerp.pos, k);
    controls.target.lerp(state.camLerp.tgt, k);
    if (state.camLerp.alpha >= 1) state.camLerp = null;
  }

  controls.update();
  renderer.render(scene, camera);
}

// =========================================================================
// PLAYWRIGHT / VERIFICATION API
// =========================================================================
window.__CAT_VIEWER__ = {
  state,
  setWardrobe: (w) => { state.wardrobe = w; setActiveGroup('wardrobe', w); mountCurrent(); },
  setPosture: (p) => { state.posture = p; setActiveGroup('posture', p); mountCurrent(); },
  setPreset: (k) => {
    const p = CANON_PRESETS[k];
    if (!p) return;
    state.presetKey = k;
    state.config = { ...p };
    setActiveGroup('preset', k);
    document.getElementById('canon-note').textContent = p.note || '';
    syncUIFromConfig();
    applyAppearanceToActive(512);
  },
  setConfig: (patch) => {
    Object.assign(state.config, patch);
    syncUIFromConfig();
    applyAppearanceToActive(512);
  },
  setAnimTime: (sec) => {
    if (state.mixer && state.action) {
      state.paused = true;
      state.action.timeScale = 0;
      state.action.time = sec;
      state.mixer.update(0);
    }
  },
  focusCamera: (preset) => {
    focusCamera(preset);
    if (state.camLerp) {
      camera.position.copy(state.camLerp.pos);
      controls.target.copy(state.camLerp.tgt);
      state.camLerp = null;
      controls.update();
    }
  },
  setCamera: (pos, tgt) => {
    state.camLerp = null;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(tgt[0], tgt[1], tgt[2]);
    controls.update();
  },
  ready: null,
};

window.__CAT_VIEWER__.ready = loadAll().then(() => {
  document.getElementById('loading-badge').style.display = 'none';
  syncUIFromConfig();
  mountCurrent();
  focusCamera('full');
  return {
    tunicBiped: !!loadedGLTF.tunic.bipedal,
    tunicQuad: !!loadedGLTF.tunic.quadruped,
    cowlBiped: !!loadedGLTF.cowl.bipedal,
    cowlQuad: !!loadedGLTF.cowl.quadruped,
    quadClips: loadedGLTF.tunic.quadruped?.animations.map((a) => a.name) || [],
    bipedClips: loadedGLTF.tunic.bipedal?.animations.map((a) => a.name) || [],
  };
});

tick();
