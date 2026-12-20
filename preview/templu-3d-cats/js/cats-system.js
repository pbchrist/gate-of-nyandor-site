import * as THREE from '../vendor/three.module.js';

// =========================================================================
// ARTICULATED FELINE MAGE RIG + PURPLE ROBE + LOCOMOTION / CLIMBING SYSTEM
// =========================================================================
// Modular drop-in architecture:
//  - Right now builds an articulated multi-joint procedural cat rig dressed in
//    Nyandorian purple Guild robes (plain purple for Initiates/Catprentices,
//    gold-trimmed purple for Senior Instructors & High Council elders).
//  - Smoothly blends between:
//      1. QUADRUPED_WALK  — padding on all fours between waypoints ("We walk in the Templu")
//      2. BIPEDAL_ORB     — rising onto hind legs to trace pawsitions around a hovering Voreath orb
//      3. BIPEDAL_STACKS  — standing on hind legs searching shelves / reading scrolls
//      4. LADDER_CLIMB    — walking to an Archive ladder on all fours, climbing rung-by-rung,
//                           searching the high stacks, and climbing back down
//      5. MEDITATE / SEATED — Null-State meditation or High Council roundtable posture
//  - Ready for Meshy/Rodin/Blender rigged .glb swap: replace `buildProceduralCatRig`
//    with a GLTFLoader clip mixer mapped to the exact same 5 state names.

const COAT_PRESETS = {
  doye:      { fur: 0xc99648, accent: 0x3b2614, eyes: 0xf4c44e, goldTrim: false }, // Gold & ink-dark rosettes
  soryn:     { fur: 0x2a2433, accent: 0x453b54, eyes: 0xffb83d, goldTrim: false }, // Dark velvety coat, amber eyes
  leba:      { fur: 0x7a5c46, accent: 0xebe0d0, eyes: 0x7de0a8, goldTrim: false }, // Whitebelly brown tabby
  chartruel: { fur: 0x5c6478, accent: 0x373d4d, eyes: 0x6ecbff, goldTrim: false }, // Duskyfur blue-grey
  firetooth: { fur: 0xd9742b, accent: 0xf2e4d4, eyes: 0xffd066, goldTrim: true  }, // Orange & white striped Council
  kaelen:    { fur: 0x8a8294, accent: 0xd9d2e0, eyes: 0x99d6ff, goldTrim: true  }, // Silver-grey Senior Archivist
  silver:    { fur: 0x9aa0ad, accent: 0x545966, eyes: 0xf0c954, goldTrim: false }, // Silver tabby Initiate
  calico:    { fur: 0xc98344, accent: 0x2a2229, eyes: 0x8ce68c, goldTrim: false }, // Calico Initiate
  charcoal:  { fur: 0x2b2933, accent: 0x16141c, eyes: 0xffae42, goldTrim: true  }, // Charcoal Council elder
  cream:     { fur: 0xd8c39e, accent: 0x6b533b, eyes: 0x74c2ff, goldTrim: false }, // Cream Siamese acolyte
  elder:     { fur: 0xb8b2c2, accent: 0x6e6878, eyes: 0xf7d070, goldTrim: true  }, // Silver-maned elder
};

const matRobePurple = new THREE.MeshStandardMaterial({
  color: 0x3c186b,
  roughness: 0.76,
  metalness: 0.08,
  emissive: 0x150629,
  emissiveIntensity: 0.25,
  side: THREE.DoubleSide,
});

const matRobeSenior = new THREE.MeshStandardMaterial({
  color: 0x471b7f,
  roughness: 0.68,
  metalness: 0.14,
  emissive: 0x1d0938,
  emissiveIntensity: 0.30,
  side: THREE.DoubleSide,
});

const matGoldTrim = new THREE.MeshStandardMaterial({
  color: 0xebbf62,
  roughness: 0.32,
  metalness: 0.78,
  emissive: 0x3d2808,
  emissiveIntensity: 0.3,
});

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
// ARCHIVE ROLLING LADDER (FOR STACKS ON B1-B5)
// =========================================================================
export function addArchiveLadder(group, {
  x, z, rotY = 0, height = 4.2, tilt = 0.22, label = 'Rolling Archive Ladder',
}) {
  const g = new THREE.Group();
  const railW = 0.56;

  // Top brass rolling track bar mounted along the upper shelf
  const track = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.6, 8), matBrass);
  track.rotation.z = Math.PI / 2;
  track.position.set(0, height - 0.15, -Math.sin(tilt) * height * 0.5 - 0.12);
  g.add(track);

  // Tilted ladder assembly
  const lad = new THREE.Group();
  lad.rotation.x = -tilt;

  // Twin wooden side rails
  [-railW / 2, railW / 2].forEach(rx => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.065, height, 0.085), matLadderWood);
    rail.position.set(rx, height / 2, 0);
    lad.add(rail);

    // Brass top hook gripping the track
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12, Math.PI * 1.25), matBrass);
    hook.rotation.y = Math.PI / 2;
    hook.position.set(rx, height + 0.02, -0.05);
    lad.add(hook);

    // Brass caster wheel at base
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

  // Return climbing geometry metadata so cats can latch onto this exact ladder!
  // Base climb position sits right in front of the ladder (+Z in ladder local space)
  const localFoot = new THREE.Vector3(0, 0, 0.65).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const climbDir = new THREE.Vector3(0, Math.cos(tilt), -Math.sin(tilt)).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  return {
    group: g,
    basePos: new THREE.Vector3(x + localFoot.x, 0, z + localFoot.z),
    climbDir,
    facingYaw: rotY, // Cat's front (-Z) faces straight into the ladder rungs & shelf!
    maxClimb: height - 1.35,
  };
}

// =========================================================================
// BUILD ARTICULATED CAT MAGE IN NYANDORIAN PURPLE ROBES
// =========================================================================
function buildCatRig(coatKey = 'silver', goldTrimOverride = null) {
  const preset = COAT_PRESETS[coatKey] || COAT_PRESETS.silver;
  const hasGold = goldTrimOverride !== null ? goldTrimOverride : preset.goldTrim;

  const matFur = new THREE.MeshStandardMaterial({ color: preset.fur, roughness: 0.85, metalness: 0.02 });
  const matAccent = new THREE.MeshStandardMaterial({ color: preset.accent, roughness: 0.85 });
  const matEye = new THREE.MeshStandardMaterial({ color: preset.eyes, emissive: preset.eyes, emissiveIntensity: 1.5, roughness: 0.1 });
  const robeMat = hasGold ? matRobeSenior : matRobePurple;

  const root = new THREE.Group();

  // Main spine pivot (rotates from 0 = horizontal quadruped to +PI/2 = upright bipedal!)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.56;
  root.add(bodyPivot);

  // Torso (extends along -Z = forward in quadruped, +Y = upward when reared up)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.44, 6, 10), matFur);
  torso.rotation.x = Math.PI / 2;
  bodyPivot.add(torso);

  // === PURPLE GUILD ROBE ===
  // Upper cloak mantle draped over back & shoulders
  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.56, 10, 1, false), robeMat);
  cloak.rotation.x = Math.PI / 2;
  cloak.position.set(0, 0.01, 0.03);
  bodyPivot.add(cloak);

  // Hood / ceremonial collar around neck
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 7, 14), hasGold ? matGoldTrim : robeMat);
  collar.position.set(0, 0.04, -0.25);
  bodyPivot.add(collar);

  // Flowing lower robe skirt (smoothly unfurls downward when rising onto hind legs!)
  const skirtPivot = new THREE.Group();
  skirtPivot.position.set(0, -0.02, 0.24);
  bodyPivot.add(skirtPivot);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 10, 1, true), robeMat);
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.set(0, 0, 0.24);
  skirtPivot.add(skirt);

  if (hasGold) {
    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 6, 14), matGoldTrim);
    hemTrim.position.set(0, 0, 0.52);
    skirtPivot.add(hemTrim);
  }

  // === HEAD + POINTED CAT EARS + GLOWING EYES + MUZZLE ===
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.08, -0.36);
  bodyPivot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), matFur);
  headPivot.add(cranium);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), matAccent);
  muzzle.scale.set(1.1, 0.78, 1.0);
  muzzle.position.set(0, -0.04, -0.145);
  headPivot.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), new THREE.MeshStandardMaterial({ color: 0x241218, roughness: 0.4 }));
  nose.position.set(0, -0.02, -0.215);
  headPivot.add(nose);

  const ears = [];
  [-0.095, 0.095].forEach(ex => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.16, 4), matFur);
    ear.position.set(ex, 0.17, -0.01);
    ear.rotation.z = -ex * 2.2;
    headPivot.add(ear);
    ears.push(ear);
  });
  [-0.068, 0.068].forEach(ex => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), matEye);
    eye.scale.set(1.15, 0.82, 0.6);
    eye.position.set(ex, 0.035, -0.148);
    headPivot.add(eye);
  });

  // === ARTICULATED LEGS WITH PURPLE ROBE SLEEVES & PAWS ===
  function makeLimb(x, y, z, isFront) {
    const hip = new THREE.Group();
    hip.position.set(x, y, z);
    // Purple robe sleeve on upper limb
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.24, 8), robeMat);
    sleeve.position.y = -0.12;
    hip.add(sleeve);
    if (hasGold && isFront) {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.014, 6, 10), matGoldTrim);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.24;
      hip.add(cuff);
    }
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.26, 7), matFur);
    lower.position.y = -0.32;
    hip.add(lower);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), matAccent);
    paw.scale.set(1.0, 0.65, 1.35);
    paw.position.set(0, -0.46, -0.02);
    hip.add(paw);
    return hip;
  }

  const legFL = makeLimb(-0.15, -0.06, -0.22, true);
  const legFR = makeLimb( 0.15, -0.06, -0.22, true);
  const legBL = makeLimb(-0.15, -0.06,  0.22, false);
  const legBR = makeLimb( 0.15, -0.06,  0.22, false);
  bodyPivot.add(legFL, legFR, legBL, legBR);

  // === EXPRESSIVE CURVED FELINE TAIL ===
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.04, 0.34);
  bodyPivot.add(tailBase);
  const tailSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.36, 7), matFur);
  tailSeg1.rotation.x = Math.PI / 3;
  tailSeg1.position.set(0, 0.12, 0.14);
  tailBase.add(tailSeg1);
  const tailTip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.30, 7), matAccent);
  tailTip.rotation.x = Math.PI / 6;
  tailTip.position.set(0, 0.34, 0.28);
  tailBase.add(tailTip);

  // === OPTIONAL HELD PROPS (Voreath Orb when casting / Scroll when searching stacks) ===
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0x9b5eff,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const magicOrb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), orbMat);
  magicOrb.visible = false;
  root.add(magicOrb);

  const scrollProp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.32, 10),
    new THREE.MeshStandardMaterial({ color: 0xedd8ad, roughness: 0.8 })
  );
  scrollProp.rotation.z = Math.PI / 2;
  scrollProp.visible = false;
  root.add(scrollProp);

  return {
    root, bodyPivot, headPivot, skirtPivot, tailBase,
    legFL, legFR, legBL, legBR, ears,
    magicOrb, orbMat, scrollProp,
  };
}

// =========================================================================
// SPAWN & ANIMATE A LIVING CAT AGENT ON A FLOOR
// =========================================================================
export function spawnLivingCat(group, anims, cfg) {
  const rig = buildCatRig(cfg.coat || 'silver', cfg.goldTrim ?? null);
  const {
    root, bodyPivot, headPivot, skirtPivot, tailBase,
    legFL, legFR, legBL, legBR, magicOrb, orbMat, scrollProp,
  } = rig;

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

  const waypoints = (cfg.waypoints || []).map(w => new THREE.Vector3(w[0], 0, w[1]));
  const startPos = waypoints[0] ? waypoints[0].clone() : new THREE.Vector3(cfg.x || 0, 0, cfg.z || 0);
  root.position.copy(startPos);
  if (cfg.rotY !== undefined) root.rotation.y = cfg.rotY;

  if (cfg.orbColor) {
    orbMat.emissive.setHex(cfg.orbColor);
    orbMat.color.setHex(0xfff4d6);
  }

  group.add(root);

  // Per-cat state machine
  const ai = {
    role: cfg.role || 'patrol', // 'patrol' | 'orb_caster' | 'stack_searcher' | 'ladder_climber' | 'meditate' | 'seated'
    phase: cfg.phase ?? Math.random() * 12,
    posture: (cfg.role === 'orb_caster' || cfg.role === 'stack_searcher') ? 1.0 : 0.0, // 0 = quadruped, 1 = hind-leg bipedal
    wpIdx: 0,
    speed: cfg.speed || 1.55,
    pauseTimer: 0,
    // Ladder climb sub-state: 'approach' -> 'climb_up' -> 'search_top' -> 'climb_down' -> 'wander'
    ladderState: 'climb_up',
    climbHeight: Math.random() * 1.4,
    ladderTimer: 0,
    ladder: cfg.ladder || null,
    walkCycle: Math.random() * 10,
  };

  function applyPostureAndAnim(t, dt, isWalking, isClimbing) {
    const p = ai.posture; // 0 = all fours, 1 = upright on hind legs

    // Spine pitch & height seamlessly morph between quadruped and bipedal hind-leg stance!
    bodyPivot.rotation.x = THREE.MathUtils.lerp(0, Math.PI * 0.44, p);
    bodyPivot.position.y = THREE.MathUtils.lerp(0.56, 0.88, p);
    // Keep head level as spine rises upright!
    headPivot.rotation.x = THREE.MathUtils.lerp(0.05, -Math.PI * 0.40, p) + Math.sin(t * 1.4 + ai.phase) * 0.06;
    headPivot.rotation.y = Math.sin(t * 0.9 + ai.phase) * (ai.role === 'stack_searcher' ? 0.35 : 0.14);

    // Skirt unfurls downward around hind legs when standing upright
    skirtPivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.0, p);
    skirtPivot.scale.set(1, 1, THREE.MathUtils.lerp(0.65, 1.18, p));

    // Tail gracefully sways behind
    tailBase.rotation.x = THREE.MathUtils.lerp(0.0, -0.95, p);
    tailBase.rotation.y = Math.sin(t * 2.1 + ai.phase) * 0.34;

    if (isClimbing) {
      // Climbing rung-by-rung! Alternating forepaws & hindpaws pulling upward
      const c = ai.climbHeight * 4.8;
      legFL.rotation.x = -1.75 + Math.sin(c) * 0.55;
      legFR.rotation.x = -1.75 - Math.sin(c) * 0.55;
      legBL.rotation.x = -1.25 - Math.sin(c) * 0.50;
      legBR.rotation.x = -1.25 + Math.sin(c) * 0.50;
      legFL.rotation.z = 0.08;
      legFR.rotation.z = -0.08;
      magicOrb.visible = false;
      scrollProp.visible = false;
      return;
    }

    if (p < 0.35) {
      // QUADRUPED GAIT (diagonal feline trot/walk on all fours!)
      const stride = isWalking ? Math.sin(ai.walkCycle) * 0.52 : 0;
      legFL.rotation.x =  stride;
      legBR.rotation.x =  stride;
      legFR.rotation.x = -stride;
      legBL.rotation.x = -stride;
      legFL.rotation.z = 0;
      legFR.rotation.z = 0;
      if (isWalking) bodyPivot.position.y += Math.abs(Math.sin(ai.walkCycle)) * 0.035;
      magicOrb.visible = false;
      scrollProp.visible = false;
    } else {
      // HIND-LEG BIPEDAL STANCE (legs grounded, forepaws raised to manipulate orbs or search stacks!)
      const legStep = isWalking ? Math.sin(ai.walkCycle) * 0.34 : 0;
      legBL.rotation.x = -Math.PI * 0.44 + legStep;
      legBR.rotation.x = -Math.PI * 0.44 - legStep;

      if (ai.role === 'orb_caster' || cfg.castsOrbAtPause) {
        // Forepaws tracing slow circular Voreath pawsitions around a hovering glowing orb!
        const a = t * 1.9 + ai.phase;
        legFL.rotation.x = -Math.PI * 0.82 + Math.sin(a) * 0.24;
        legFR.rotation.x = -Math.PI * 0.82 + Math.cos(a) * 0.24;
        legFL.rotation.z =  0.22 + Math.cos(a) * 0.16;
        legFR.rotation.z = -0.22 - Math.sin(a) * 0.16;

        magicOrb.visible = true;
        scrollProp.visible = false;
        magicOrb.position.set(
          Math.sin(a * 0.8) * 0.08,
          1.12 + Math.sin(a * 1.4) * 0.09,
          -0.58 + Math.cos(a * 0.8) * 0.06
        );
        const s = 0.88 + Math.sin(t * 3.2 + ai.phase) * 0.14;
        magicOrb.scale.setScalar(s);
      } else {
        // Reaching up & inspecting scrolls in the stacks on hind legs!
        const reach = Math.sin(t * 1.5 + ai.phase) * 0.22;
        legFL.rotation.x = -Math.PI * 0.90 + reach;
        legFR.rotation.x = -Math.PI * 0.78 - reach * 0.5;
        legFL.rotation.z = 0.12;
        legFR.rotation.z = -0.12;

        magicOrb.visible = false;
        scrollProp.visible = true;
        scrollProp.position.set(0.05, 1.18 + reach * 0.12, -0.48);
      }
    }
  }

  anims.push((t, dt) => {
    if (ai.role === 'meditate') {
      ai.posture = 0.78;
      bodyPivot.rotation.x = 0.85;
      bodyPivot.position.y = 0.48 + Math.sin(t * 1.4 + ai.phase) * 0.02;
      headPivot.rotation.x = -0.72;
      legFL.rotation.x = -0.95;
      legFR.rotation.x = -0.95;
      legBL.rotation.x = -1.35;
      legBR.rotation.x = -1.35;
      tailBase.rotation.y = Math.sin(t * 1.1 + ai.phase) * 0.2;
      return;
    }

    if (ai.role === 'seated') {
      bodyPivot.rotation.x = 1.12;
      bodyPivot.position.y = 0.82;
      headPivot.rotation.x = -1.05;
      headPivot.rotation.y = Math.sin(t * 0.6 + ai.phase) * 0.22;
      legFL.rotation.x = -1.45;
      legFR.rotation.x = -1.45;
      legBL.rotation.x = -1.25;
      legBR.rotation.x = -1.25;
      tailBase.rotation.y = Math.sin(t * 0.8 + ai.phase) * 0.15;
      return;
    }

    if (ai.role === 'orb_caster' || ai.role === 'stack_searcher') {
      ai.posture = THREE.MathUtils.lerp(ai.posture, 1.0, dt * 4);
      applyPostureAndAnim(t, dt, false, false);
      return;
    }

    if (ai.role === 'ladder_climber' && ai.ladder) {
      const L = ai.ladder;
      if (ai.ladderState === 'approach') {
        const toBase = new THREE.Vector3().subVectors(L.basePos, root.position);
        toBase.y = 0;
        const dist = toBase.length();
        if (dist > 0.15) {
          ai.posture = THREE.MathUtils.lerp(ai.posture, 0.0, dt * 5);
          toBase.normalize();
          root.position.addScaledVector(toBase, ai.speed * dt);
          root.rotation.y = Math.atan2(-toBase.x, -toBase.z);
          ai.walkCycle += dt * 9.5;
          applyPostureAndAnim(t, dt, true, false);
        } else {
          root.position.copy(L.basePos);
          root.rotation.y = L.facingYaw;
          ai.ladderState = 'climb_up';
          ai.climbHeight = 0;
        }
      } else if (ai.ladderState === 'climb_up') {
        ai.posture = THREE.MathUtils.lerp(ai.posture, 1.0, dt * 5);
        ai.climbHeight += dt * 0.92;
        root.position.copy(L.basePos).addScaledVector(L.climbDir, ai.climbHeight);
        root.rotation.y = L.facingYaw;
        applyPostureAndAnim(t, dt, false, true);
        if (ai.climbHeight >= L.maxClimb) {
          ai.climbHeight = L.maxClimb;
          ai.ladderState = 'search_top';
          ai.ladderTimer = 3.6 + Math.random() * 2.5;
        }
      } else if (ai.ladderState === 'search_top') {
        ai.posture = 1.0;
        root.position.copy(L.basePos).addScaledVector(L.climbDir, ai.climbHeight);
        root.rotation.y = L.facingYaw;
        // One paw holds rail, one reaches into high scroll cubbies
        legFL.rotation.x = -1.85;
        legFR.rotation.x = -2.25 + Math.sin(t * 2.1 + ai.phase) * 0.25;
        legBL.rotation.x = -1.3;
        legBR.rotation.x = -1.3;
        headPivot.rotation.y = Math.sin(t * 1.4 + ai.phase) * 0.35;
        scrollProp.visible = true;
        scrollProp.position.set(0.18, 1.28, -0.45);
        ai.ladderTimer -= dt;
        if (ai.ladderTimer <= 0) {
          scrollProp.visible = false;
          ai.ladderState = 'climb_down';
        }
      } else if (ai.ladderState === 'climb_down') {
        ai.posture = 1.0;
        ai.climbHeight -= dt * 0.85;
        root.position.copy(L.basePos).addScaledVector(L.climbDir, Math.max(0, ai.climbHeight));
        root.rotation.y = L.facingYaw;
        applyPostureAndAnim(t, dt, false, true);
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
          ai.posture = THREE.MathUtils.lerp(ai.posture, 0.0, dt * 5);
          diff.normalize();
          root.position.addScaledVector(diff, ai.speed * dt);
          root.rotation.y = Math.atan2(-diff.x, -diff.z);
          ai.walkCycle += dt * 9.5;
          applyPostureAndAnim(t, dt, true, false);
        } else {
          ai.wpIdx++;
          if (ai.wpIdx >= waypoints.length) ai.ladderState = 'approach';
        }
      } else {
        // Brief pause on all fours at bottom before climbing again
        ai.posture = THREE.MathUtils.lerp(ai.posture, 0.0, dt * 4);
        ai.ladderTimer -= dt;
        applyPostureAndAnim(t, dt, false, false);
        if (ai.ladderTimer <= 0) ai.ladderState = 'climb_up';
      }
      return;
    }

    // Default: QUADRUPED PATROL along waypoints, optionally rising onto hind legs to cast/inspect at stops!
    if (waypoints.length > 1) {
      if (ai.pauseTimer > 0) {
        ai.pauseTimer -= dt;
        const wantUpright = !!(cfg.castsOrbAtPause || cfg.searchesAtPause);
        ai.posture = THREE.MathUtils.lerp(ai.posture, wantUpright ? 1.0 : 0.0, dt * 4.5);
        applyPostureAndAnim(t, dt, false, false);
        return;
      }
      const target = waypoints[ai.wpIdx];
      const diff = new THREE.Vector3().subVectors(target, root.position);
      diff.y = 0;
      const dist = diff.length();
      if (dist > 0.22) {
        ai.posture = THREE.MathUtils.lerp(ai.posture, 0.0, dt * 5.0);
        diff.normalize();
        root.position.addScaledVector(diff, ai.speed * dt);
        const wantYaw = Math.atan2(-diff.x, -diff.z);
        // Smooth angular turn
        let dy = wantYaw - root.rotation.y;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        root.rotation.y += dy * Math.min(1, dt * 6);
        ai.walkCycle += dt * (ai.speed * 5.8);
        applyPostureAndAnim(t, dt, true, false);
      } else {
        ai.wpIdx = (ai.wpIdx + 1) % waypoints.length;
        if (cfg.pauseDuration) ai.pauseTimer = cfg.pauseDuration;
      }
    }
  });

  return { root, ai };
}
