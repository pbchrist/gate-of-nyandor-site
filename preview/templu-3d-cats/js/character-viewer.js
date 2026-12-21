import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import * as SkeletonUtils from '../vendor/SkeletonUtils.js';

const BUST = '?v=13';

const MODEL_PATHS = {
  tunic: {
    bipedal: './assets/models/characters/cat-mage-tunic-bipedal.glb' + BUST,
    quadruped: './assets/models/characters/cat-mage-tunic-quadruped.glb' + BUST,
  },
  cowl: {
    bipedal: './assets/models/characters/cat-mage-bipedal.glb' + BUST,
    quadruped: './assets/models/characters/cat-mage-quadruped.glb' + BUST,
  },
};

const COAT_PRESETS = {
  firetooth: { original: true },
  doye:      { fur: [0.88, 0.65, 0.28], dark: 1.00 },
  silver:    { fur: [0.70, 0.73, 0.80], dark: 0.90 },
  soryn:     { fur: [0.22, 0.20, 0.27], dark: 0.38 },
  leba:      { fur: [0.56, 0.42, 0.32], dark: 0.80 },
  chartruel: { fur: [0.46, 0.52, 0.62], dark: 0.76 },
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

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.05, 50);
camera.position.set(0.0, 1.05, -2.35);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 0.32;
controls.maxDistance = 5.5;
controls.target.set(0, 0.72, 0);
controls.update();

// =========================================================================
// STUDIO LIGHTING (NEUTRAL 3-POINT vs TEMPLU TORCHLIGHT)
// =========================================================================
const studioLights = new THREE.Group();
const hemiStudio = new THREE.HemisphereLight(0xf6f3ff, 0x3b3248, 1.35);
const keyStudio = new THREE.DirectionalLight(0xfffaf0, 1.9);
keyStudio.position.set(2.2, 3.4, -2.6);
keyStudio.castShadow = true;
keyStudio.shadow.mapSize.set(1024, 1024);
const fillStudio = new THREE.DirectionalLight(0xd9e6ff, 0.95);
fillStudio.position.set(-2.6, 2.0, -1.5);
const rimStudio = new THREE.DirectionalLight(0xe5d4ff, 1.1);
rimStudio.position.set(0.4, 2.5, 3.0);
studioLights.add(hemiStudio, keyStudio, fillStudio, rimStudio);
scene.add(studioLights);

const templuLights = new THREE.Group();
const hemiTemplu = new THREE.HemisphereLight(0x6c43b8, 0x1a0e2e, 0.85);
const torchL = new THREE.PointLight(0xffa042, 7.5, 10);
torchL.position.set(1.8, 2.0, -1.6);
const torchR = new THREE.PointLight(0x9b5eff, 5.5, 10);
torchR.position.set(-1.9, 1.6, 1.5);
templuLights.add(hemiTemplu, torchL, torchR);
templuLights.visible = false;
scene.add(templuLights);

// =========================================================================
// STUDIO TURNTABLE PEDESTAL & OPTIONAL PROPS (ORB, SCROLL, LADDER)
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

// Subtle grid floor below pedestal
const grid = new THREE.GridHelper(10, 20, 0x45365e, 0x2a213b);
grid.position.y = -0.062;
pedestal.add(grid);
scene.add(pedestal);

// Floating Voreath Orb prop (for OrbCast posture)
const orbGroup = new THREE.Group();
const orbCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.10, 20, 14),
  new THREE.MeshStandardMaterial({ color: 0xfff5d9, emissive: 0xa66cff, emissiveIntensity: 2.2, roughness: 0.1 })
);
const orbHalo = new THREE.Mesh(
  new THREE.SphereGeometry(0.15, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0xb784ff, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending })
);
const orbLight = new THREE.PointLight(0xb784ff, 0.75, 2.4);
orbGroup.add(orbCore, orbHalo, orbLight);
orbGroup.position.set(0, 0.86, -0.44);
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

// Reference wooden ladder rungs (for LadderClimb posture)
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
// MODEL LOADER + FUR-ONLY COAT VARIANT GENERATOR
// =========================================================================
const loader = new GLTFLoader();
const loadedGLTF = { tunic: {}, cowl: {} };
const texCache = new Map();

function getCoatTexture(baseTex, coatKey) {
  const preset = COAT_PRESETS[coatKey];
  if (!baseTex || !baseTex.image || !preset || preset.original) return baseTex;
  const key = `${baseTex.uuid}_${coatKey}`;
  if (texCache.has(key)) return texCache.get(key);

  const img = baseTex.image;
  const w = img.width || img.naturalWidth || 512;
  const h = img.height || img.naturalHeight || 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  try {
    const data = ctx.getImageData(0, 0, w, h);
    const d = data.data;
    const [tr, tg, tb] = preset.fur;
    const dark = preset.dark;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const purpleExcess = Math.min(b - g, r - g * 0.78);
      const robeWeight = Math.max(0, Math.min(1, (purpleExcess - 0.02) / 0.10));
      if (robeWeight > 0.85) continue;

      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const isGoldenEye = (r > 0.74 && g > 0.58 && b < 0.22 && (g / Math.max(r, 0.01)) > 0.72);
      if (isGoldenEye) continue;

      const warmFurScore = Math.max(0, Math.min(1, ((r - b) + 0.06) / 0.22));
      const furWeight = (1.0 - robeWeight) * warmFurScore * (lum < 0.86 ? 1.0 : Math.max(0, (0.96 - lum) / 0.10));
      if (furWeight > 0.01) {
        const nr = lum * (0.24 + tr * 1.08) * dark;
        const ng = lum * (0.24 + tg * 1.08) * dark;
        const nb = lum * (0.24 + tb * 1.08) * dark;
        d[i]     = Math.min(255, Math.max(0, Math.round((r * (1 - furWeight) + nr * furWeight) * 255)));
        d[i + 1] = Math.min(255, Math.max(0, Math.round((g * (1 - furWeight) + ng * furWeight) * 255)));
        d[i + 2] = Math.min(255, Math.max(0, Math.round((b * (1 - furWeight) + nb * furWeight) * 255)));
      }
    }
    ctx.putImageData(data, 0, 0);
  } catch (e) {
    return baseTex;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.flipY = baseTex.flipY;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = baseTex.wrapS;
  tex.wrapT = baseTex.wrapT;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

const state = {
  wardrobe: 'tunic',
  posture: 'orb_cast',
  coat: 'firetooth',
  paused: false,
  speed: 1.0,
  autoSpin: false,
  studioLight: true,
  activeRoot: null,
  mixer: null,
  action: null,
  camLerp: null,
};

const holder = new THREE.Group();
scene.add(holder);

function loadAll() {
  const jobs = [];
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
                  // Keep reference to original diffuse map for coat switching
                  const mats = Array.isArray(o.material) ? o.material : [o.material];
                  mats.forEach((m) => { if (m && m.map && !m.userData.origMap) m.userData.origMap = m.map; });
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

function mountCurrent() {
  // Clear previous
  if (state.activeRoot) {
    holder.remove(state.activeRoot);
    state.activeRoot = null;
  }
  state.mixer = null;
  state.action = null;

  const isQuad = state.posture === 'quad_walk' || state.posture === 'quad_idle';
  const form = isQuad ? 'quadruped' : 'bipedal';
  const gltf = loadedGLTF[state.wardrobe][form] || loadedGLTF.cowl[form];
  if (!gltf) return;

  const clone = SkeletonUtils.clone(gltf.scene);
  // Apply selected coat
  let verts = 0, tris = 0;
  clone.traverse((o) => {
    if (o.isMesh) {
      const geo = o.geometry;
      if (geo?.attributes?.position) verts += geo.attributes.position.count;
      if (geo?.index) tris += Math.round(geo.index.count / 3);
      else if (geo?.attributes?.position) tris += Math.round(geo.attributes.position.count / 3);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        const nm = m.clone();
        const orig = m.userData.origMap || m.map;
        nm.userData.origMap = orig;
        // Smart fur-only re-tint preserves royal-purple velvet, antique-gold embroidery & amber eyes!
        if (orig && !/^Mat_(Eye|Nose|Whisker|Gold|Sash|Robe|Cowl)/.test(nm.name || '')) {
          nm.map = getCoatTexture(orig, state.coat);
        }
        nm.needsUpdate = true;
        return nm;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    }
  });

  // Meshy GLBs face +Z natively; rotate 180 deg around Y so front faces -Z (camera & orb!)
  clone.rotation.y = Math.PI;
  // Auto-ground paws cleanly onto y=0 pedestal (eliminates any rig root Y offset on quadrupeds)
  clone.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(clone);
  if (isFinite(bbox.min.y) && Math.abs(bbox.min.y) > 0.01) {
    clone.position.y -= bbox.min.y;
  }
  holder.add(clone);
  state.activeRoot = clone;

  const clipMap = {
    quad_walk: 'QuadrupedWalk',
    quad_idle: 'QuadrupedIdle',
    orb_cast: 'OrbCast',
    stack_search: 'StackSearch',
    ladder_climb: 'LadderClimb',
    meditate: 'Meditate',
    seated: 'Seated',
  };
  const wantClip = clipMap[state.posture];
  const mixer = new THREE.AnimationMixer(clone);
  const clip = gltf.animations.find((c) => c.name === wantClip) || gltf.animations[0];
  if (clip) {
    const act = mixer.clipAction(clip);
    act.play();
    act.timeScale = state.paused ? 0 : state.speed;
    state.action = act;
  }
  state.mixer = mixer;

  // Toggle contextual props
  orbGroup.visible = state.posture === 'orb_cast';
  scrollProp.visible = state.posture === 'stack_search';
  ladderRef.visible = state.posture === 'ladder_climb';

  document.getElementById('mesh-stats').innerHTML =
    `Wardrobe: <b>${state.wardrobe === 'tunic' ? 'Purple Tunic (No Cowl)' : 'Purple Robe + Cowl'}</b><br/>` +
    `Form: <b>${isQuad ? 'Quadruped (All Fours)' : 'Bipedal (Hind Legs)'}</b><br/>` +
    `Clip: <b>${clip ? clip.name : 'None'}</b><br/>` +
    `Mesh: ${verts.toLocaleString()} verts · ${tris.toLocaleString()} tris`;
}

function focusCamera(preset) {
  const isQuad = state.posture === 'quad_walk' || state.posture === 'quad_idle';
  let pos, tgt;
  if (preset === 'face') {
    if (isQuad) {
      tgt = new THREE.Vector3(0.0, 0.48, -0.28);
      pos = new THREE.Vector3(0.26, 0.54, -0.88);
    } else {
      tgt = new THREE.Vector3(0.0, 0.98, -0.04);
      pos = new THREE.Vector3(0.18, 1.02, -0.78);
    }
  } else if (preset === 'paws') {
    if (isQuad) {
      tgt = new THREE.Vector3(0.0, 0.20, -0.15);
      pos = new THREE.Vector3(0.95, 0.35, -0.65);
    } else {
      tgt = new THREE.Vector3(0.0, 0.84, -0.32);
      pos = new THREE.Vector3(0.68, 0.94, -1.05);
    }
  } else if (preset === 'back') {
    tgt = isQuad ? new THREE.Vector3(0, 0.32, 0) : new THREE.Vector3(0, 0.66, 0);
    pos = isQuad ? new THREE.Vector3(0.55, 0.62, 1.45) : new THREE.Vector3(0.55, 1.05, 2.15);
  } else {
    // Full body 3/4 view
    tgt = isQuad ? new THREE.Vector3(0, 0.34, 0) : new THREE.Vector3(0, 0.66, 0);
    pos = isQuad ? new THREE.Vector3(1.15, 0.68, -1.25) : new THREE.Vector3(0.95, 1.05, -2.15);
  }
  state.camLerp = { pos, tgt, alpha: 0 };
}

// =========================================================================
// UI WIRING
// =========================================================================
function setActiveGroup(attr, value) {
  document.querySelectorAll(`button[data-${attr}]`).forEach((b) => {
    b.classList.toggle('active', b.dataset[attr] === value);
  });
}

document.querySelectorAll('button[data-wardrobe]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.wardrobe = btn.dataset.wardrobe;
    setActiveGroup('wardrobe', state.wardrobe);
    mountCurrent();
  });
});

document.querySelectorAll('button[data-posture]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const wasQuad = state.posture.startsWith('quad_');
    state.posture = btn.dataset.posture;
    const isQuad = state.posture.startsWith('quad_');
    setActiveGroup('posture', state.posture);
    mountCurrent();
    if (wasQuad !== isQuad) {
      focusCamera('full');
      setActiveGroup('cam', 'full');
    }
  });
});

document.querySelectorAll('button[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setActiveGroup('cam', btn.dataset.cam);
    focusCamera(btn.dataset.cam);
  });
});

document.querySelectorAll('button[data-coat]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.coat = btn.dataset.coat;
    setActiveGroup('coat', state.coat);
    mountCurrent();
  });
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

// Stop camera preset lerp immediately if user drags/zooms manually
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

// Expose Playwright/debug hook
window.__CAT_VIEWER__ = {
  state,
  setWardrobe: (w) => { state.wardrobe = w; setActiveGroup('wardrobe', w); mountCurrent(); },
  setPosture: (p) => { state.posture = p; setActiveGroup('posture', p); mountCurrent(); },
  setCoat: (c) => { state.coat = c; setActiveGroup('coat', c); mountCurrent(); },
  focusCamera: (preset) => {
    focusCamera(preset);
    if (state.camLerp) {
      camera.position.copy(state.camLerp.pos);
      controls.target.copy(state.camLerp.tgt);
      state.camLerp = null;
      controls.update();
    }
  },
  ready: null,
};

window.__CAT_VIEWER__.ready = loadAll().then(() => {
  document.getElementById('loading-badge').style.display = 'none';
  mountCurrent();
  focusCamera('full');
  return {
    tunicBiped: !!loadedGLTF.tunic.bipedal,
    tunicQuad: !!loadedGLTF.tunic.quadruped,
    cowlBiped: !!loadedGLTF.cowl.bipedal,
    cowlQuad: !!loadedGLTF.cowl.quadruped,
  };
});

tick();
