import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

const MODEL_URL = './assets/models/characters/leba-hero.glb?v=16';

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1726);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.03, 40);
camera.position.set(0.86, 0.56, -0.96);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 0.22;
controls.maxDistance = 4.5;
controls.target.set(0, 0.34, -0.05);
controls.update();

// =========================================================================
// 3-POINT HERO STUDIO LIGHTING (TAILORED FOR SILKY BLACK FUR + GLASS EYES!)
// =========================================================================
const studioLights = new THREE.Group();
const hemiStudio = new THREE.HemisphereLight(0xf6f4ff, 0x3b314d, 1.35);
const keyStudio = new THREE.DirectionalLight(0xfffaf2, 2.2);
keyStudio.position.set(2.0, 3.2, -2.5);
keyStudio.castShadow = true;
keyStudio.shadow.mapSize.set(1024, 1024);
const fillStudio = new THREE.DirectionalLight(0xd9e8ff, 1.15);
fillStudio.position.set(-2.4, 1.8, -1.6);
// Strong cool-lavender rim light makes obsidian-black shorthair fur silhouette & whiskers POP!
const rimStudio = new THREE.DirectionalLight(0xeae0ff, 1.85);
rimStudio.position.set(-0.4, 2.2, 2.8);
// Subtle eye-catchlight point near front camera angle so glass cornea sparkles!
const catchLight = new THREE.PointLight(0xffffff, 0.65, 3.0);
catchLight.position.set(0.35, 0.72, -1.05);
studioLights.add(hemiStudio, keyStudio, fillStudio, rimStudio, catchLight);
scene.add(studioLights);

const templuLights = new THREE.Group();
const hemiTemplu = new THREE.HemisphereLight(0x7c53c8, 0x1a0e2e, 0.95);
const torchL = new THREE.PointLight(0xffa448, 7.5, 10);
torchL.position.set(1.6, 1.8, -1.5);
const torchR = new THREE.PointLight(0xa36aff, 6.0, 10);
torchR.position.set(-1.7, 1.5, 1.4);
templuLights.add(hemiTemplu, torchL, torchR);
templuLights.visible = false;
scene.add(templuLights);

// =========================================================================
// TURNTABLE PEDESTAL
// =========================================================================
const pedestal = new THREE.Group();
const disc = new THREE.Mesh(
  new THREE.CylinderGeometry(0.76, 0.82, 0.05, 48),
  new THREE.MeshStandardMaterial({ color: 0x261f33, roughness: 0.68, metalness: 0.16 })
);
disc.position.y = -0.025;
disc.receiveShadow = true;
pedestal.add(disc);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.77, 0.010, 10, 64),
  new THREE.MeshStandardMaterial({ color: 0xd9b25f, roughness: 0.35, metalness: 0.8 })
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.002;
pedestal.add(ring);

const grid = new THREE.GridHelper(8, 16, 0x45365e, 0x2a213b);
grid.position.y = -0.052;
pedestal.add(grid);
scene.add(pedestal);

// =========================================================================
// STATE & LOADER
// =========================================================================
const state = {
  wardrobe: 'magician', // 'magician' | 'council' | 'bare'
  clipName: 'Cat_Walk',
  paused: false,
  speed: 1.0,
  autoSpin: false,
  studioLight: true,
  root: null,
  tunicObj: null,
  pipingObj: null,
  mixer: null,
  actions: {},
  activeAction: null,
  camLerp: null,
};

function setActiveGroup(attr, value) {
  document.querySelectorAll(`button[data-${attr}]`).forEach((b) => {
    b.classList.toggle('active', b.dataset[attr] === value);
  });
}

function applyWardrobe(mode) {
  state.wardrobe = mode;
  setActiveGroup('wardrobe', mode);
  if (state.tunicObj) state.tunicObj.visible = mode !== 'bare';
  if (state.pipingObj) state.pipingObj.visible = mode === 'council';
}

function playClip(name) {
  const act = state.actions[name];
  if (!act) return;
  state.clipName = name;
  setActiveGroup('clip', name);
  if (state.activeAction && state.activeAction !== act) {
    state.activeAction.fadeOut(0.22);
  }
  act.reset().fadeIn(0.22).play();
  act.timeScale = state.paused ? 0 : state.speed;
  state.activeAction = act;
}

function focusCamera(preset) {
  let pos, tgt;
  if (preset === 'face') {
    tgt = new THREE.Vector3(0.0, 0.54, -0.42);
    pos = new THREE.Vector3(0.14, 0.57, -0.84);
  } else if (preset === 'splotch') {
    tgt = new THREE.Vector3(0.02, 0.53, -0.43);
    pos = new THREE.Vector3(-0.24, 0.56, -0.78);
  } else if (preset === 'side') {
    tgt = new THREE.Vector3(0.0, 0.34, -0.04);
    pos = new THREE.Vector3(1.18, 0.42, -0.04);
  } else if (preset === 'belly') {
    tgt = new THREE.Vector3(0.0, 0.24, -0.10);
    pos = new THREE.Vector3(0.72, 0.22, -0.72);
  } else if (preset === 'back') {
    tgt = new THREE.Vector3(0.0, 0.34, 0.08);
    pos = new THREE.Vector3(0.54, 0.54, 1.15);
  } else {
    // Full Body 3/4
    tgt = new THREE.Vector3(0.0, 0.34, -0.06);
    pos = new THREE.Vector3(0.86, 0.56, -0.96);
  }
  state.camLerp = { pos, tgt, alpha: 0 };
}

const loader = new GLTFLoader();
const readyPromise = new Promise((resolve) => {
  loader.load(
    MODEL_URL,
    (gltf) => {
      const root = gltf.scene;
      // Check orientation: in Blender cat faced -Y, which exports to glTF +Z -> rotate 180 deg around Y so front faces -Z!
      root.rotation.y = Math.PI;

      let verts = 0, tris = 0;
      const meshNames = [];
      root.traverse((o) => {
        if (o.isMesh) {
          meshNames.push(o.name);
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
          if (o.geometry?.attributes?.position) verts += o.geometry.attributes.position.count;
          if (o.geometry?.index) tris += Math.round(o.geometry.index.count / 3);

          if (o.name === 'Guild_Tunic') state.tunicObj = o;
          if (o.name === 'Council_Piping') state.pipingObj = o;

          // Upgrade glass cornea to crystal-clear physical glossy catchlight!
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          const nextMats = mats.map((m) => {
            if (!m) return m;
            if (m.name === 'Eye_Cornea_GLB') {
              return new THREE.MeshPhysicalMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.14,
                roughness: 0.02,
                metalness: 0.0,
                clearcoat: 1.0,
                clearcoatRoughness: 0.02,
                ior: 1.5,
                depthWrite: false,
              });
            }
            if (m.name === 'Eye_Sclera_Iris_GLB') {
              m.roughness = 0.16;
              m.metalness = 0.0;
              m.emissive = new THREE.Color(0x1a3808);
              m.emissiveIntensity = 0.28; // subtle living feline tapetum glow!
            }
            return m;
          });
          o.material = Array.isArray(o.material) ? nextMats : nextMats[0];
        }
      });

      scene.add(root);
      state.root = root;

      const mixer = new THREE.AnimationMixer(root);
      state.mixer = mixer;
      const clipNames = [];
      for (const clip of gltf.animations) {
        state.actions[clip.name] = mixer.clipAction(clip);
        clipNames.push(clip.name);
      }

      applyWardrobe('magician');
      playClip(state.actions['Cat_Walk'] ? 'Cat_Walk' : clipNames[0]);

      document.getElementById('loading-badge').style.display = 'none';
      document.getElementById('mesh-stats').innerHTML =
        `Character: <b>Leba Whitebelly (2K PBR Shorthair)</b><br/>` +
        `Skeleton: <b>108 anatomical bones (jaw + tongue + eyes)</b><br/>` +
        `Meshes: <b>${meshNames.length}</b> (${verts.toLocaleString()} verts · ${tris.toLocaleString()} tris)<br/>` +
        `Animations: <b>${clipNames.length} clips</b>`;

      resolve({ ok: true, meshNames, clipNames, verts, tris });
    },
    undefined,
    (err) => {
      console.error('Failed loading leba-hero.glb:', err);
      document.getElementById('loading-badge').textContent = 'Error loading leba-hero.glb';
      resolve({ ok: false, error: String(err) });
    }
  );
});

// UI Wiring
document.querySelectorAll('button[data-wardrobe]').forEach((btn) => {
  btn.addEventListener('click', () => applyWardrobe(btn.dataset.wardrobe));
});
document.querySelectorAll('button[data-clip]').forEach((btn) => {
  btn.addEventListener('click', () => playClip(btn.dataset.clip));
});
document.querySelectorAll('button[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setActiveGroup('cam', btn.dataset.cam);
    focusCamera(btn.dataset.cam);
  });
});

document.getElementById('btn-pause').addEventListener('click', (e) => {
  state.paused = !state.paused;
  e.target.textContent = state.paused ? 'Resume Motion' : 'Pause Motion';
  e.target.classList.toggle('active', state.paused);
  if (state.activeAction) state.activeAction.timeScale = state.paused ? 0 : state.speed;
});
document.getElementById('speed-slider').addEventListener('input', (e) => {
  state.speed = parseFloat(e.target.value);
  if (state.activeAction && !state.paused) state.activeAction.timeScale = state.speed;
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
  scene.background = new THREE.Color(state.studioLight ? 0x1b1726 : 0x0b0614);
  e.target.textContent = state.studioLight ? 'Light: Studio' : 'Light: Templu';
});

controls.addEventListener('start', () => { state.camLerp = null; });
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.mixer) state.mixer.update(dt);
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

window.__LEBA_VIEWER__ = {
  ready: readyPromise,
  applyWardrobe,
  playClip,
  setAnimTime: (sec) => {
    if (state.mixer && state.activeAction) {
      state.paused = true;
      state.activeAction.timeScale = 0;
      state.activeAction.time = sec;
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
};

tick();
