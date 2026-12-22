import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import * as SkeletonUtils from '../vendor/SkeletonUtils.js';
import { ART_MANIFEST } from '../config/art-manifest.js?v=15';
import {
  LEGACY_COAT_MAP,
  CANON_PRESETS,
  preloadAllCatMaps,
  synthesizeCatTexture,
  applyBreedMorphs,
} from './cat-coat-engine.js?v=15';

// =========================================================================
// REAL SCULPTED & RIGGED FELINE MAGE SYSTEM (v15 — BG3 COATS + CAT BEHAVIORS)
// =========================================================================
// Loads all 4 v15 Blender-finalized Meshy GLBs (unadorned canon purple robes,
// 20 3D whiskers, Skyrim/BG3 breed morphTargets, fixed non-moonwalking walk,
// CatLoaf, CatSitGroom, CatSitAlert, OrbCast, StackSearch, LadderClimb, Seated).
// Applies BG3 layered procedural coat, isolated heterochromia eyes, and
// High Council collar/cuff gold piping ONLY for Council ranks.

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
// GLOBAL GLB & BG3 MAP CACHE
// =========================================================================
const gltfLoader = new GLTFLoader();
let modelsPromise = null;

function loadCatModels() {
  if (modelsPromise) return modelsPromise;
  const bipedUrl = ART_MANIFEST.models?.cat_bipedal;
  const quadUrl = ART_MANIFEST.models?.cat_quadruped;
  const tunicBipedUrl = './assets/models/characters/cat-mage-tunic-bipedal.glb';
  const tunicQuadUrl = './assets/models/characters/cat-mage-tunic-quadruped.glb';
  const bust = '?v=15';

  const loadOne = (url) => new Promise((resolve) => {
    if (!url) return resolve(null);
    gltfLoader.load(
      url + bust,
      (gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m && m.map && !m.userData.origMap) m.userData.origMap = m.map;
            });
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

  modelsPromise = Promise.all([
    preloadAllCatMaps(),
    loadOne(bipedUrl),
    loadOne(quadUrl),
    loadOne(tunicBipedUrl),
    loadOne(tunicQuadUrl),
  ]).then(([, biped, quad, tunicBiped, tunicQuad]) => {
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

function resolveCatAppearance(coatKey, hasGold) {
  const base = LEGACY_COAT_MAP[coatKey] || CANON_PRESETS[coatKey] || LEGACY_COAT_MAP.silver;
  return {
    ...base,
    councilPiping: hasGold !== undefined && hasGold !== null ? !!hasGold : !!base.councilPiping,
  };
}

function applyCoatMaterial(sceneClone, tag, appearanceCfg) {
  sceneClone.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const cloned = mats.map((m) => {
      const nm = m.clone();
      const orig = m.userData.origMap || nm.map;
      if (orig && nm.name !== 'Mat_Whisker') {
        nm.userData.origMap = orig;
        nm.map = synthesizeCatTexture(orig, tag, appearanceCfg, 512);
      }
      nm.needsUpdate = true;
      return nm;
    });
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
  });
  applyBreedMorphs(sceneClone, appearanceCfg);
}

// =========================================================================
// ARCHIVE ROLLING LADDER (FOR STACKS ON B1-B5)
// =========================================================================
export function addArchiveLadder(group, {
  x, z, rotY = 0, height = 4.2, tilt = 0.22, label = 'Rolling Archive Ladder',
}) {
  const g = new THREE.Group();
  const railW = 0.56;

  const track = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.6, 8), matBrass);
  track.rotation.z = Math.PI / 2;
  track.position.set(0, height - 0.12, 0.06);
  g.add(track);

  const footZ = Math.sin(tilt) * height + 0.08;
  const lad = new THREE.Group();
  lad.position.set(0, 0, footZ);
  lad.rotation.x = -tilt;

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

  const rungCount = Math.floor((height - 0.45) / 0.34);
  for (let i = 0; i < rungCount; i++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, railW, 8), matLadderWood);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 0.34 + i * 0.34, 0);
    lad.add(rung);
  }

  g.add(lad);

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
    facingYaw: rotY,
    maxClimb: height - 1.65,
  };
}

// =========================================================================
// SPAWN & ANIMATE A LIVING RIGGED GLB CAT AGENT ON A FLOOR
// =========================================================================
export function spawnLivingCat(group, anims, cfg) {
  const coatKey = cfg.coat || 'silver';
  const appearanceCfg = resolveCatAppearance(coatKey, cfg.goldTrim);
  const hasGold = appearanceCfg.councilPiping;

  const root = new THREE.Group();

  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.35, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.72;
  hit.userData.interactive = {
    type: 'lore',
    title: cfg.name || 'Guild Magician',
    cite: cfg.cite || 'Aard Voreath Templu · Living Denizen',
    text: cfg.bio || 'A purple-robed Guild Magician of Voreath—padding on all fours through the halls, loafing or pausing to groom a paw, and rising onto hind legs whenever manipulating Voreath orbs or searching the Archive stacks.',
  };
  root.add(hit);

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({ color: 0x090412, transparent: true, opacity: 0.34, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  root.add(shadowDisc);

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

  const rigState = {
    ready: false,
    bipedRoot: null,
    bipedMixer: null,
    bipedActions: {},
    currentBipedClip: null,
    quadRoot: null,
    quadBaseY: 0,
    quadMixer: null,
    quadActions: {},
    currentQuadClip: null,
  };

  const useCowl = cfg.cowl !== undefined
    ? cfg.cowl
    : (hasGold || cfg.role === 'seated' || cfg.role === 'meditate' || ((cfg.name || '').length % 2 === 0));
  const wPrefix = useCowl ? 'cowl' : 'tunic';

  loadCatModels().then(({ biped, quad, tunicBiped, tunicQuad }) => {
    const chosenBiped = useCowl ? biped : tunicBiped;
    const chosenQuad = useCowl ? quad : tunicQuad;
    if (chosenBiped) {
      const bClone = SkeletonUtils.clone(chosenBiped.scene);
      bClone.scale.setScalar(1.04);
      bClone.rotation.y = Math.PI;
      applyCoatMaterial(bClone, `${wPrefix}-bipedal`, appearanceCfg);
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
      qClone.scale.setScalar(1.04);
      qClone.rotation.y = Math.PI;
      qClone.updateMatrixWorld(true);
      const qBox = new THREE.Box3().setFromObject(qClone);
      const baseY = (isFinite(qBox.min.y) && Math.abs(qBox.min.y) > 0.01) ? -qBox.min.y : 0;
      qClone.position.y = baseY;
      applyCoatMaterial(qClone, `${wPrefix}-quadruped`, appearanceCfg);
      const qMixer = new THREE.AnimationMixer(qClone);
      const qActions = {};
      for (const clip of chosenQuad.animations) {
        qActions[clip.name] = qMixer.clipAction(clip);
      }
      qClone.visible = false;
      root.add(qClone);
      rigState.quadRoot = qClone;
      rigState.quadBaseY = baseY;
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
    // Smooth ground offset for CatLoaf & CatSitGroom/CatSitAlert so belly/haunches sit flush on stone!
    let yOff = 0;
    if (name === 'CatLoaf') yOff = 0.085;
    else if (name === 'CatSitGroom' || name === 'CatSitAlert') yOff = 0.068;
    rigState.quadRoot.position.y = rigState.quadBaseY + yOff;

    const act = rigState.quadActions[name] || Object.values(rigState.quadActions)[0];
    if (!act) return;
    act.timeScale = speed;
    if (rigState.currentQuadClip !== name) {
      const prev = rigState.quadActions[rigState.currentQuadClip];
      act.reset().play();
      if (prev && prev !== act) {
        prev.crossFadeTo(act, 0.30, false);
      }
      rigState.currentQuadClip = name;
    }
  }

  // Per-cat AI state machine (with autonomous random Loaf / Groom / Sit behaviors!)
  const pickIdleBehavior = () => {
    const r = Math.random();
    if (r < 0.38) return 'CatSitGroom';
    if (r < 0.72) return 'CatLoaf';
    if (r < 0.90) return 'CatSitAlert';
    return 'QuadrupedIdle';
  };

  const ai = {
    role: cfg.role || 'patrol',
    phase: cfg.phase ?? Math.random() * 12,
    wpIdx: 0,
    // Natural feline stroll velocity matched to non-moonwalking QuadrupedWalk stride cycle!
    speed: cfg.speed ? Math.min(cfg.speed, 1.08) : (0.86 + Math.random() * 0.16),
    pauseTimer: 0,
    idleClip: pickIdleBehavior(),
    idleSwitchTimer: 6 + Math.random() * 10,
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
      if (rigState.bipedRoot) rigState.bipedRoot.position.y = 0.34;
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
    } else if (mode === 'loaf') {
      playQuad('CatLoaf', 0.85);
      shadowDisc.visible = true;
      orbGroup.visible = false;
      scrollProp.visible = false;
    } else if (mode === 'groom') {
      playQuad('CatSitGroom', 0.90);
      shadowDisc.visible = true;
      orbGroup.visible = false;
      scrollProp.visible = false;
    } else {
      // Quadruped walking (stride-matched to eliminate foot slip!) or autonomous feline idle/loaf/groom!
      if (isMoving) {
        playQuad('QuadrupedWalk', ai.speed * 1.18);
      } else {
        playQuad(ai.idleClip || 'QuadrupedIdle', 0.88);
      }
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

    if (ai.role === 'meditate') { updateVisual(t, safeDt, 'meditate', false); return; }
    if (ai.role === 'seated')   { updateVisual(t, safeDt, 'seated', false); return; }
    if (ai.role === 'orb_caster') { updateVisual(t, safeDt, 'orb', false); return; }
    if (ai.role === 'stack_searcher') { updateVisual(t, safeDt, 'stacks', false); return; }
    if (ai.role === 'loaf')     { updateVisual(t, safeDt, 'loaf', false); return; }
    if (ai.role === 'groom')    { updateVisual(t, safeDt, 'groom', false); return; }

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
        if (ai.ladderTimer <= 0) ai.ladderState = 'climb_down';
      } else if (ai.ladderState === 'climb_down') {
        ai.climbHeight -= safeDt * 0.80;
        root.position.copy(L.basePos).addScaledVector(L.climbDir, Math.max(0, ai.climbHeight));
        root.rotation.y = L.facingYaw;
        updateVisual(t, safeDt, 'climb', true);
        if (ai.climbHeight <= 0) {
          ai.climbHeight = 0;
          root.position.copy(L.basePos);
          ai.ladderState = waypoints.length > 1 ? 'wander' : 'pause_bottom';
          ai.ladderTimer = 3.5;
          ai.idleClip = pickIdleBehavior();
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

    // Default: QUADRUPED PATROL along waypoints, randomly pausing to Loaf, Sit & Groom Paw, or Cast Orb!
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
        root.rotation.y += dy * Math.min(1, safeDt * 6.0);
        updateVisual(t, safeDt, 'quad', true);
      } else {
        ai.wpIdx = (ai.wpIdx + 1) % waypoints.length;
        // Randomly pause at waypoints to loaf or sit back and groom paw (authentic cat life!)
        if (cfg.pauseDuration) {
          ai.pauseTimer = cfg.pauseDuration;
          ai.idleClip = pickIdleBehavior();
        } else if (Math.random() < 0.42) {
          ai.pauseTimer = 4.5 + Math.random() * 5.0;
          ai.idleClip = pickIdleBehavior();
        }
      }
    } else {
      // Stationary quadruped cat periodically cycles between Loafing, Sitting & Grooming, and Alert Sit!
      ai.idleSwitchTimer -= safeDt;
      if (ai.idleSwitchTimer <= 0) {
        ai.idleClip = pickIdleBehavior();
        ai.idleSwitchTimer = 7.0 + Math.random() * 9.0;
      }
      updateVisual(t, safeDt, 'quad', false);
    }
  });

  return { root, ai, rigState };
}
