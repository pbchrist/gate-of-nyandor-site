import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import * as SkeletonUtils from '../vendor/SkeletonUtils.js';
import { ART_MANIFEST } from '../config/art-manifest.js?v=12';

// =========================================================================
// REAL SCULPTED & RIGGED FELINE MAGE SYSTEM (GLB + ANIMATION MIXER)
// =========================================================================
// Loads two Blender-rigged Hunyuan3D-2 .glb character assets once globally:
//   1. cat-mage-quadruped.glb — All-fours walking house cat wearing draped purple Guild mantle
//      Clips: QuadrupedWalk, QuadrupedIdle
//   2. cat-mage-bipedal.glb   — Upright hind-leg cat mage in purple velvet robe & cowl
//      Clips: OrbCast (forward arms, paws orbiting Voreath orb!), StackSearch,
//             LadderClimb, Meditate, Seated
// Applies smart fur-only canon coat tinting (preserving the deep royal-purple robe pixels)
// so every named Nyandor cat has its distinct coat while sharing lightweight GPU assets.

const COAT_PRESETS = {
  // targetFur RGB (0..1) + saturation/value blend; purple robe pixels stay untouched!
  doye:      { fur: [0.85, 0.62, 0.28], dark: 1.00, goldTrim: false }, // Warm golden tabby rosettes
  soryn:     { fur: [0.22, 0.20, 0.26], dark: 0.36, goldTrim: false }, // Dark velvety night coat
  leba:      { fur: [0.56, 0.42, 0.32], dark: 0.78, goldTrim: false }, // Warm brown tabby
  chartruel: { fur: [0.44, 0.49, 0.59], dark: 0.72, goldTrim: false }, // Dusky blue-grey
  firetooth: { fur: [0.92, 0.48, 0.18], dark: 1.02, goldTrim: true  }, // Bright ginger-orange Council
  kaelen:    { fur: [0.64, 0.62, 0.68], dark: 0.85, goldTrim: true  }, // Silver-grey Senior Archivist
  silver:    { fur: [0.68, 0.71, 0.77], dark: 0.88, goldTrim: false }, // Silver tabby Initiate
  calico:    { fur: [0.80, 0.54, 0.30], dark: 0.92, goldTrim: false }, // Calico Initiate
  charcoal:  { fur: [0.24, 0.23, 0.28], dark: 0.38, goldTrim: true  }, // Charcoal Council elder
  cream:     { fur: [0.88, 0.79, 0.64], dark: 1.06, goldTrim: false }, // Cream Siamese acolyte
  elder:     { fur: [0.78, 0.76, 0.82], dark: 0.96, goldTrim: true  }, // Silver-maned elder
};

const matLadderWood = new THREE.MeshStandardMaterial({
  color: 0x4c2c18,
  roughness: 0.68,
  metalness: 0.06,
});

const matBrass = new THREE.MeshStandardMaterial({
  color: 0xdcb35c,
  roughness: 0.3,
  metalness: 0.82,
});

// =========================================================================
// GLOBAL GLB ASSET CACHE + SMART FUR-ONLY COAT TEXTURE VARIANTS
// =========================================================================
const gltfLoader = new GLTFLoader();
let modelsPromise = null;
const tintedTextureCache = new Map();

function loadCatModels() {
  if (modelsPromise) return modelsPromise;
  const bipedUrl = ART_MANIFEST.models?.cat_bipedal;
  const quadUrl = ART_MANIFEST.models?.cat_quadruped;
  const tunicBipedUrl = './assets/models/characters/cat-mage-tunic-bipedal.glb';
  const tunicQuadUrl = './assets/models/characters/cat-mage-tunic-quadruped.glb';
  const bust = '?v=12';

  const loadOne = (url) => new Promise((resolve) => {
    if (!url) return resolve(null);
    gltfLoader.load(
      url + bust,
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false; // prevent skinned-mesh culling pop
          }
        });
        resolve(gltf);
      },
      undefined,
      (err) => {
        console.warn('[cats-system] Failed to load model:', url, err);
        resolve(null);
      }
    );
  });

  modelsPromise = Promise.all([loadOne(bipedUrl), loadOne(quadUrl), loadOne(tunicBipedUrl), loadOne(tunicQuadUrl)]).then(([biped, quad, tunicBiped, tunicQuad]) => {
    const bundle = { biped, quad, tunicBiped: tunicBiped || biped, tunicQuad: tunicQuad || quad };
    window.__TEMPLU_CAT_MODELS__ = {
      bipedLoaded: !!biped,
      quadLoaded: !!quad,
      tunicBipedLoaded: !!tunicBiped,
      tunicQuadLoaded: !!tunicQuad,
      bipedClips: biped ? biped.animations.map((a) => a.name) : [],
      quadClips: quad ? quad.animations.map((a) => a.name) : [],
    };
    return bundle;
  });
  window.__TEMPLU_CATS_READY__ = modelsPromise;
  return modelsPromise;
}

/**
 * Generates a cached CanvasTexture derived from the GLB's original diffuse map:
 * - Preserves royal-purple velvet robe pixels untouched (with optional warm gold sash accent for Seniors).
 * - Smoothly shifts orange/tabby fur pixels to match each character's canon coat color.
 */
function getCoatVariantTexture(baseTex, coatKey, hasGold) {
  if (!baseTex || !baseTex.image) return baseTex;
  // Firetooth & Doye keep near-original rich warm tabby unless tinted
  const key = `${baseTex.uuid}_${coatKey}_${hasGold ? 'g' : 'p'}`;
  if (tintedTextureCache.has(key)) return tintedTextureCache.get(key);

  const preset = COAT_PRESETS[coatKey] || COAT_PRESETS.silver;
  const img = baseTex.image;
  const w = img.width || img.naturalWidth || 512;
  const h = img.height || img.naturalHeight || 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const [tr, tg, tb] = preset.fur;
    const dark = preset.dark;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255;
      const g = d[i + 1] / 255;
      const b = d[i + 2] / 255;

      // Smooth continuous mask for Nyandorian royal-purple robe pixels (keeps velvet folds silky!)
      const purpleExcess = Math.min(b - g, (r - g * 0.78));
      const robeWeight = Math.max(0, Math.min(1, (purpleExcess - 0.02) / 0.10));

      if (robeWeight > 0.85) {
        if (hasGold) {
          d[i]     = Math.min(255, Math.round(r * 1.06 * 255));
          d[i + 1] = Math.min(255, Math.round(g * 0.96 * 255));
          d[i + 2] = Math.min(255, Math.round(b * 1.10 * 255));
        }
        continue;
      }

      // Preserve bright yellow-gold eye irises, white muzzle pads, and dark eye pupils cleanly
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const isGoldenEye = (r > 0.74 && g > 0.58 && b < 0.22 && (g / Math.max(r, 0.01)) > 0.72);
      if (isGoldenEye) continue;

      // Smooth fur-only re-tint with ZERO hard blotchy threshold cutoff!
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
    ctx.putImageData(imgData, 0, 0);
  } catch (e) {
    console.warn('[cats-system] Coat tint fallback:', e);
    return baseTex;
  }

  const outTex = new THREE.CanvasTexture(canvas);
  outTex.flipY = baseTex.flipY;
  outTex.colorSpace = THREE.SRGBColorSpace;
  outTex.wrapS = baseTex.wrapS;
  outTex.wrapT = baseTex.wrapT;
  outTex.needsUpdate = true;
  tintedTextureCache.set(key, outTex);
  return outTex;
}

function applyCoatMaterial(sceneClone, coatKey, hasGold) {
  sceneClone.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const cloned = mats.map((m) => {
      const nm = m.clone();
      if (nm.map && !/^Mat_(Eye|Nose|Whisker|Gold|Sash|Robe|Cowl)/.test(nm.name || '')) {
        nm.map = getCoatVariantTexture(nm.map, coatKey, hasGold);
      }
      nm.needsUpdate = true;
      return nm;
    });
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
  });
}

// =========================================================================
// ARCHIVE ROLLING LADDER (FOR STACKS ON B1-B5)
// =========================================================================
export function addArchiveLadder(group, {
  x, z, rotY = 0, height = 4.2, tilt = 0.22, label = 'Rolling Archive Ladder',
}) {
  const g = new THREE.Group();
  const railW = 0.56;

  // Top brass rolling track bar mounted cleanly along the front face of the upper shelf
  const track = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.6, 8), matBrass);
  track.rotation.z = Math.PI / 2;
  track.position.set(0, height - 0.12, 0.06);
  g.add(track);

  // Tilted ladder assembly: foot rests out in the aisle (+Z) and top hooks lean back onto the brass track (+0.06)
  const footZ = Math.sin(tilt) * height + 0.08;
  const lad = new THREE.Group();
  lad.position.set(0, 0, footZ);
  lad.rotation.x = -tilt;

  // Twin wooden side rails
  [-railW / 2, railW / 2].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.065, height, 0.085), matLadderWood);
    rail.position.set(rx, height / 2, 0);
    lad.add(rail);

    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12, Math.PI * 1.25), matBrass);
    hook.rotation.y = Math.PI / 2;
    hook.position.set(rx, height + 0.02, -0.05);
    lad.add(hook);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), matBrass);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(rx, 0.05, 0.04);
    lad.add(wheel);
  });

  // Wooden rungs spaced every 0.34m
  const rungCount = Math.floor((height - 0.45) / 0.34);
  for (let i = 0; i < rungCount; i++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, railW, 8), matLadderWood);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 0.34 + i * 0.34, 0);
    lad.add(rung);
  }

  g.add(lad);

  // Clickable lore hitbox on ladder
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.85, height, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, height / 2, 0);
  hit.userData.interactive = {
    type: 'lore',
    title: label,
    cite: 'The Archives · B1–B5 Stacks',
    text: 'Tall brass-hooked rolling oak ladder mounted on upper shelf tracks. Arcane Hisstory catprentices pad up on all fours, then climb rung-by-rung on hind legs and forepaws to reach the highest pre-Severing scroll cubbies.',
  };
  g.add(hit);

  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  group.add(g);

  const localFoot = new THREE.Vector3(0, 0, footZ + 0.24).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const climbDir = new THREE.Vector3(0, Math.cos(tilt), -Math.sin(tilt)).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  return {
    group: g,
    basePos: new THREE.Vector3(x + localFoot.x, 0, z + localFoot.z),
    climbDir,
    facingYaw: rotY, // Cat's front (-Z) faces straight into the ladder rungs & shelf!
    maxClimb: height - 1.65,
  };
}

// =========================================================================
// SPAWN & ANIMATE A LIVING RIGGED GLB CAT AGENT ON A FLOOR
// =========================================================================
export function spawnLivingCat(group, anims, cfg) {
  const coatKey = cfg.coat || 'silver';
  const preset = COAT_PRESETS[coatKey] || COAT_PRESETS.silver;
  const hasGold = cfg.goldTrim !== undefined && cfg.goldTrim !== null ? cfg.goldTrim : preset.goldTrim;

  const root = new THREE.Group();

  // Interactive click lore hitbox
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.35, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.72;
  hit.userData.interactive = {
    type: 'lore',
    title: cfg.name || 'Guild Magician',
    cite: cfg.cite || 'Aard Voreath Templu · Living Denizen',
    text: cfg.bio || 'A purple-robed Guild Magician of Voreath—padding on all fours through the halls and rising onto hind legs whenever manipulating Voreath orbs or searching the Archive stacks.',
  };
  root.add(hit);

  // Subtle ambient ground shadow disc so cats feel grounded on the amethyst stone
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: 0x090412, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);

  // === HELD / FLOATING PROPS (Voreath Orb right between forward paws / Scroll when searching stacks) ===
  const orbGroup = new THREE.Group();
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: cfg.orbColor || 0x9b5eff,
    emissiveIntensity: 2.3,
    roughness: 0.12,
  });
  const magicOrb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), orbMat);
  orbGroup.add(magicOrb);
  const orbHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 14, 10),
    new THREE.MeshBasicMaterial({
      color: cfg.orbColor || 0xb57dff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  orbGroup.add(orbHalo);
  orbGroup.visible = false;
  root.add(orbGroup);

  const scrollProp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: 0xedd8ad, roughness: 0.8 })
  );
  scrollProp.rotation.z = Math.PI / 2;
  scrollProp.visible = false;
  root.add(scrollProp);

  const waypoints = (cfg.waypoints || []).map((w) => new THREE.Vector3(w[0], 0, w[1]));
  const startPos = waypoints[0] ? waypoints[0].clone() : new THREE.Vector3(cfg.x || 0, 0, cfg.z || 0);
  root.position.copy(startPos);
  if (cfg.rotY !== undefined) root.rotation.y = cfg.rotY;

  group.add(root);

  // Container for rigged GLB instances (populated asynchronously once GLBs finish loading)
  const rigState = {
    ready: false,
    bipedRoot: null,
    bipedMixer: null,
    bipedActions: {},
    currentBipedClip: null,
    quadRoot: null,
    quadMixer: null,
    quadActions: {},
    currentQuadClip: null,
  };

  // Senior Council, Archivist & patrolling wardens wear Robe + Cowl; apprentices/practitioners mix Tunic Only & Cowl!
  const useCowl = cfg.cowl !== undefined
    ? cfg.cowl
    : (hasGold || cfg.role === 'seated' || cfg.role === 'meditate' || ((cfg.name || '').length % 2 === 0));

  loadCatModels().then(({ biped, quad, tunicBiped, tunicQuad }) => {
    const chosenBiped = useCowl ? biped : tunicBiped;
    const chosenQuad = useCowl ? quad : tunicQuad;
    if (chosenBiped) {
      const bClone = SkeletonUtils.clone(chosenBiped.scene);
      bClone.scale.setScalar(1.08);
      bClone.rotation.y = Math.PI; // Meshy GLB faces +Z -> rotate 180 deg to face -Z (Templu forward!)
      applyCoatMaterial(bClone, coatKey, hasGold);
      const bMixer = new THREE.AnimationMixer(bClone);
      const bActions = {};
      for (const clip of chosenBiped.animations) {
        bActions[clip.name] = bMixer.clipAction(clip);
      }
      bClone.visible = false;
      root.add(bClone);
      rigState.bipedRoot = bClone;
      rigState.bipedMixer = bMixer;
      rigState.bipedActions = bActions;
    }

    if (chosenQuad) {
      const qClone = SkeletonUtils.clone(chosenQuad.scene);
      qClone.scale.setScalar(1.06);
      qClone.rotation.y = Math.PI; // Meshy GLB faces +Z -> rotate 180 deg to face -Z (Templu forward!)
      qClone.updateMatrixWorld(true);
      const qBox = new THREE.Box3().setFromObject(qClone);
      if (isFinite(qBox.min.y) && Math.abs(qBox.min.y) > 0.01) {
        qClone.position.y -= qBox.min.y;
      }
      applyCoatMaterial(qClone, coatKey, hasGold);
      const qMixer = new THREE.AnimationMixer(qClone);
      const qActions = {};
      for (const clip of chosenQuad.animations) {
        qActions[clip.name] = qMixer.clipAction(clip);
      }
      qClone.visible = false;
      root.add(qClone);
      rigState.quadRoot = qClone;
      rigState.quadMixer = qMixer;
      rigState.quadActions = qActions;
    }

    rigState.ready = !!(rigState.bipedRoot || rigState.quadRoot);
  });

  function playBiped(name, speed = 1.0) {
    if (!rigState.bipedRoot) return;
    rigState.bipedRoot.visible = true;
    if (rigState.quadRoot) rigState.quadRoot.visible = false;
    const act = rigState.bipedActions[name] || Object.values(rigState.bipedActions)[0];
    if (!act) return;
    act.timeScale = speed;
    if (rigState.currentBipedClip !== name) {
      const prev = rigState.bipedActions[rigState.currentBipedClip];
      act.reset().play();
      if (prev && prev !== act) {
        prev.crossFadeTo(act, 0.25, false);
      }
      rigState.currentBipedClip = name;
    }
  }

  function playQuad(name, speed = 1.0) {
    if (!rigState.quadRoot) return;
    rigState.quadRoot.visible = true;
    if (rigState.bipedRoot) rigState.bipedRoot.visible = false;
    const act = rigState.quadActions[name] || Object.values(rigState.quadActions)[0];
    if (!act) return;
    act.timeScale = speed;
    if (rigState.currentQuadClip !== name) {
      const prev = rigState.quadActions[rigState.currentQuadClip];
      act.reset().play();
      if (prev && prev !== act) {
        prev.crossFadeTo(act, 0.22, false);
      }
      rigState.currentQuadClip = name;
    }
  }

  // Per-cat AI state machine
  const ai = {
    role: cfg.role || 'patrol', // 'patrol' | 'orb_caster' | 'stack_searcher' | 'ladder_climber' | 'meditate' | 'seated'
    phase: cfg.phase ?? Math.random() * 12,
    posture: (cfg.role === 'orb_caster' || cfg.role === 'stack_searcher' || cfg.role === 'meditate' || cfg.role === 'seated') ? 1.0 : 0.0,
    wpIdx: 0,
    speed: cfg.speed || 1.48,
    pauseTimer: 0,
    ladderState: 'climb_up',
    climbHeight: Math.random() * 1.4,
    ladderTimer: 0,
    ladder: cfg.ladder || null,
  };

  function updateVisual(t, dt, mode, isMoving) {
    if (!rigState.ready) return;

    if (mode === 'meditate') {
      playBiped('Meditate', 0.85);
      orbGroup.visible = false;
      scrollProp.visible = false;
    } else if (mode === 'seated') {
      playBiped('Seated', 0.8);
      // Elevate seated Council elders onto their stone throne cushions so chest & paws clear the roundtable
      if (rigState.bipedRoot) rigState.bipedRoot.position.y = 0.38;
      orbGroup.visible = false;
      scrollProp.visible = false;
    } else if (mode === 'climb') {
      playBiped('LadderClimb', isMoving ? 1.35 : 0.2);
      shadowDisc.visible = false;
      orbGroup.visible = false;
      scrollProp.visible = false;
    } else if (mode === 'search_top') {
      playBiped('StackSearch', 1.0);
      shadowDisc.visible = false;
      orbGroup.visible = false;
      scrollProp.visible = true;
      scrollProp.position.set(-0.10, 0.78, -0.34);
    } else if (mode === 'orb') {
      playBiped('OrbCast', 0.95);
      shadowDisc.visible = true;
      orbGroup.visible = true;
      scrollProp.visible = false;
      // Positioned cleanly in front of the bipedal cat's chest right between its forward-reaching orbiting paws!
      const a = t * 1.8 + ai.phase;
      orbGroup.position.set(
        Math.sin(a * 0.7) * 0.03,
        0.84 + Math.sin(a * 1.3) * 0.035,
        -0.44 + Math.cos(a * 0.7) * 0.02
      );
      const s = 0.92 + Math.sin(t * 3.1 + ai.phase) * 0.12;
      orbGroup.scale.setScalar(s);
    } else if (mode === 'stacks') {
      playBiped('StackSearch', 0.95);
      shadowDisc.visible = true;
      orbGroup.visible = false;
      scrollProp.visible = true;
      scrollProp.position.set(-0.11, 0.76, -0.34);
    } else {
      // Quadruped walking or idling on all four paws!
      playQuad(isMoving ? 'QuadrupedWalk' : 'QuadrupedIdle', isMoving ? (ai.speed * 0.95) : 0.85);
      shadowDisc.visible = true;
      orbGroup.visible = false;
      scrollProp.visible = false;
    }

    if (rigState.bipedMixer && rigState.bipedRoot?.visible) {
      rigState.bipedMixer.update(dt);
    }
    if (rigState.quadMixer && rigState.quadRoot?.visible) {
      rigState.quadMixer.update(dt);
    }
  }

  anims.push((t, dt) => {
    const safeDt = Math.min(dt, 0.08);

    if (ai.role === 'meditate') {
      updateVisual(t, safeDt, 'meditate', false);
      return;
    }
    if (ai.role === 'seated') {
      updateVisual(t, safeDt, 'seated', false);
      return;
    }
    if (ai.role === 'orb_caster') {
      updateVisual(t, safeDt, 'orb', false);
      return;
    }
    if (ai.role === 'stack_searcher') {
      updateVisual(t, safeDt, 'stacks', false);
      return;
    }

    if (ai.role === 'ladder_climber' && ai.ladder) {
      const L = ai.ladder;
      if (ai.ladderState === 'approach') {
        const toBase = new THREE.Vector3().subVectors(L.basePos, root.position);
        toBase.y = 0;
        const dist = toBase.length();
        if (dist > 0.15) {
          toBase.normalize();
          root.position.addScaledVector(toBase, ai.speed * safeDt);
          root.rotation.y = Math.atan2(-toBase.x, -toBase.z);
          updateVisual(t, safeDt, 'quad', true);
        } else {
          root.position.copy(L.basePos);
          root.rotation.y = L.facingYaw;
          ai.ladderState = 'climb_up';
          ai.climbHeight = 0;
        }
      } else if (ai.ladderState === 'climb_up') {
        ai.climbHeight += safeDt * 0.85;
        root.position.copy(L.basePos).addScaledVector(L.climbDir, ai.climbHeight);
        root.rotation.y = L.facingYaw;
        updateVisual(t, safeDt, 'climb', true);
        if (ai.climbHeight >= L.maxClimb) {
          ai.climbHeight = L.maxClimb;
          ai.ladderState = 'search_top';
          ai.ladderTimer = 3.6 + Math.random() * 2.5;
        }
      } else if (ai.ladderState === 'search_top') {
        root.position.copy(L.basePos).addScaledVector(L.climbDir, ai.climbHeight);
        root.rotation.y = L.facingYaw;
        updateVisual(t, safeDt, 'search_top', false);
        ai.ladderTimer -= safeDt;
        if (ai.ladderTimer <= 0) {
          ai.ladderState = 'climb_down';
        }
      } else if (ai.ladderState === 'climb_down') {
        ai.climbHeight -= safeDt * 0.80;
        root.position.copy(L.basePos).addScaledVector(L.climbDir, Math.max(0, ai.climbHeight));
        root.rotation.y = L.facingYaw;
        updateVisual(t, safeDt, 'climb', true);
        if (ai.climbHeight <= 0) {
          ai.climbHeight = 0;
          root.position.copy(L.basePos);
          ai.ladderState = waypoints.length > 1 ? 'wander' : 'pause_bottom';
          ai.ladderTimer = 2.2;
          ai.wpIdx = 0;
        }
      } else if (ai.ladderState === 'wander' && waypoints.length > 0) {
        const target = waypoints[ai.wpIdx];
        const diff = new THREE.Vector3().subVectors(target, root.position);
        diff.y = 0;
        const dist = diff.length();
        if (dist > 0.2) {
          diff.normalize();
          root.position.addScaledVector(diff, ai.speed * safeDt);
          root.rotation.y = Math.atan2(-diff.x, -diff.z);
          updateVisual(t, safeDt, 'quad', true);
        } else {
          ai.wpIdx++;
          if (ai.wpIdx >= waypoints.length) ai.ladderState = 'approach';
        }
      } else {
        ai.ladderTimer -= safeDt;
        updateVisual(t, safeDt, 'quad', false);
        if (ai.ladderTimer <= 0) ai.ladderState = 'climb_up';
      }
      return;
    }

    // Default: QUADRUPED PATROL along waypoints, rising onto hind legs at stops to cast/search!
    if (waypoints.length > 1) {
      if (ai.pauseTimer > 0) {
        ai.pauseTimer -= safeDt;
        if (cfg.castsOrbAtPause) {
          updateVisual(t, safeDt, 'orb', false);
        } else if (cfg.searchesAtPause) {
          updateVisual(t, safeDt, 'stacks', false);
        } else {
          updateVisual(t, safeDt, 'quad', false);
        }
        return;
      }
      const target = waypoints[ai.wpIdx];
      const diff = new THREE.Vector3().subVectors(target, root.position);
      diff.y = 0;
      const dist = diff.length();
      if (dist > 0.22) {
        diff.normalize();
        root.position.addScaledVector(diff, ai.speed * safeDt);
        const wantYaw = Math.atan2(-diff.x, -diff.z);
        let dy = wantYaw - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, safeDt * 6.5);
        updateVisual(t, safeDt, 'quad', true);
      } else {
        ai.wpIdx = (ai.wpIdx + 1) % waypoints.length;
        if (cfg.pauseDuration) ai.pauseTimer = cfg.pauseDuration;
      }
    } else {
      updateVisual(t, safeDt, 'quad', false);
    }
  });

  return { root, ai, rigState };
}
