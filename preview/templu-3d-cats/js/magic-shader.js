import * as THREE from '../vendor/three.module.js';

// =========================================================================
// HIMALAYAN SALT-STONE TRANSLUCENT AMETHYST SUBSURFACE SHADER (BG3 SHAR MOOD)
// =========================================================================
// Inspired by backlit Himalayan salt-stone lamps & Baldur's Gate 3 Temple of Shar:
//  - Massive dark amethyst-obsidian slabs look like genuine semi-translucent
//    polished quartz crystal blocks lit from WITHIN.
//  - Reacts to up to 8 real room light sources (hanging braziers, wall sconces,
//    Voreath orbs) via uRoomLights[8] (xyz = pos, w = warmth/strength):
//      * Light penetrates into the translucent amethyst block near every brazier,
//        illuminating internal cloudy lavender quartz veins & thin beveled crystal edges!
//      * Zero sharp pool caustics, zero neon scribbles, zero washing out stone relief!
//  - Upper halls (F1-F6): calm, glassy, mineral backlit warmth near braziers + quiet
//    intermittent crystal depth.
//  - Deep Archives (B4-B5 Nekonomicon): swells into continuous, rich deep-violet &
//    warm-amber internal salt-stone radiance!

const MAX_ROOM_LIGHTS = 8;
const defaultLights = Array.from({ length: MAX_ROOM_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 0));

export const MAGIC_UNIFORMS = {
  uTime: { value: 0 },
  uMagicLevel: { value: 0.14 },
  uNekoBoost: { value: 0.0 },
  uPlayerPos: { value: new THREE.Vector3() },
  uFocalPos: { value: new THREE.Vector3(0, 1.8, 0) },
  uRoomLights: { value: defaultLights },
};

/**
 * Registers up to 8 key brazier/sconce/orb world positions for the current floor
 * so the salt-stone amethyst walls glow authentically from within near every real light!
 */
export function setSaltStoneRoomLights(lightsArray) {
  const arr = MAGIC_UNIFORMS.uRoomLights.value;
  for (let i = 0; i < MAX_ROOM_LIGHTS; i++) {
    if (i < lightsArray.length) {
      const l = lightsArray[i];
      arr[i].set(l.x, l.y, l.z, l.strength ?? 1.0);
    } else {
      arr[i].set(0, -999, 0, 0);
    }
  }
}

export const FLOOR_MAGIC_LEVEL = {
  EXT: 0.10,
  F6: 0.14,
  F5: 0.14,
  F4: 0.30, // Gnotic Cloisters — warm steady subsurface breath
  F3: 0.15,
  F2: 0.15,
  F1: 0.18, // Great Training Hall — calm backlit salt-stone near braziers & quiet moments
  B1: 0.24,
  B2: 0.30,
  B3: 0.38,
  B4: 0.54,
  B5: 0.94, // Nekonomicon Chamber — deep continuous translucent crystal radiance!
  B6: 0.46,
};

const VERT_PARS = `
varying vec3 vWorldPos;
varying vec3 vWorldNorm;
`;

const VERT_MAIN = `
vec4 wpMagic = modelMatrix * vec4(transformed, 1.0);
vWorldPos = wpMagic.xyz;
vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
`;

const FRAG_PARS = `
uniform float uTime;
uniform float uMagicLevel;
uniform float uNekoBoost;
uniform vec3 uPlayerPos;
uniform vec3 uFocalPos;
uniform vec4 uRoomLights[8];
varying vec3 vWorldPos;
varying vec3 vWorldNorm;

float sssHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.19, 0.29));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float sssNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(sssHash(i + vec3(0,0,0)), sssHash(i + vec3(1,0,0)), f.x),
        mix(sssHash(i + vec3(0,1,0)), sssHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(sssHash(i + vec3(0,0,1)), sssHash(i + vec3(1,0,1)), f.x),
        mix(sssHash(i + vec3(0,1,1)), sssHash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

// Deep cloudy crystalline quartz interior density (Himalayan salt-stone feel)
float saltCrystalDepth(vec3 p) {
  float c1 = sssNoise(p * 0.42);
  float c2 = sssNoise(p * 1.15 + vec3(4.3, 2.1, 6.7));
  return c1 * 0.62 + c2 * 0.38;
}
`;

const FRAG_EMISSIVE = `
// === HIMALAYAN SALT-STONE TRANSLUCENT AMETHYST SUBSURFACE GLOW ===
{
  vec3 viewDir = normalize(uPlayerPos - vWorldPos);
  vec3 nrm = normalize(vWorldNorm);

  // Sample actual painted stone luminance so translucent quartz veins glow from inside
  // while dark chiseled mortar seams stay deep and crisp!
  float stoneLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  float veinMask = smoothstep(0.06, 0.34, stoneLum); // dark mortar stays dark; crystalline stone transmits light!
  float brightQuartz = smoothstep(0.20, 0.48, stoneLum);

  // Parallax ray stepping slightly INSIDE the translucent stone block
  vec3 innerP = vWorldPos - viewDir * 0.28;
  float mineralCloud = saltCrystalDepth(innerP + vec3(uTime * 0.015, -uTime * 0.01, uTime * 0.012));

  // Soft grazing crystal translucency (salt-lamp rim refraction)
  float fresnel = pow(1.0 - abs(dot(viewDir, nrm)), 2.8);

  // 1. REAL BACKLIT SUBSURFACE SCATTER FROM NEARBY ROOM BRAZIERS & SCONCES
  float sssWarm = 0.0;
  float sssViolet = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 rl = uRoomLights[i];
    if (rl.w <= 0.001) continue;
    vec3 toL = rl.xyz - vWorldPos;
    float d = length(toL);
    // Smooth wide inverse-square subsurface glow penetrating 5-12m into the translucent blocks
    float atten = rl.w / (1.0 + d * d * 0.042);
    // Warm amber salt-lamp scatter right next to firelight, cooling to rich violet-plum deeper in the block!
    sssWarm   += atten * exp(-d * 0.16);
    sssViolet += atten * (0.55 + 0.45 * mineralCloud);
  }
  sssWarm = clamp(sssWarm, 0.0, 1.35);
  sssViolet = clamp(sssViolet, 0.0, 1.45);

  // 2. INTERNAL VOREATH MAGIC DEPTH (calm intermittent breath on F1 -> continuous radiance on B5!)
  float distFocal = length(vWorldPos - uFocalPos);
  float nekoProx = uNekoBoost * (0.22 + 0.42 * exp(-distFocal * 0.08));
  float lvl = clamp(uMagicLevel + nekoProx, 0.0, 1.30);

  float continuity = smoothstep(0.24, 0.85, lvl);
  float slowBreath = 0.5 + 0.5 * sin(uTime * 0.38 + vWorldPos.x * 0.11 + vWorldPos.z * 0.13);
  float internalPulse = mix(smoothstep(0.62, 0.98, slowBreath * mineralCloud) * 0.45, 0.35 + 0.65 * mineralCloud, continuity);

  // Himalayan salt-amethyst palette: deep royal plum core, warm rose-amber fire transmission, pale lavender quartz veins
  vec3 colDeepPlum   = vec3(0.32, 0.09, 0.56);
  vec3 colSaltRose   = vec3(0.68, 0.34, 0.48); // Warm backlit rose-amber salt-stone glow!
  vec3 colQuartzVein = vec3(0.66, 0.44, 0.92);

  // Combine physically grounded backlit salt-stone glow + internal Voreath breath
  vec3 saltLight =
      colDeepPlum   * (sssViolet * 0.34 + internalPulse * 0.26 * lvl + fresnel * 0.07) * veinMask
    + colSaltRose   * (sssWarm * 0.30 * (0.45 + 0.55 * mineralCloud)) * veinMask
    + colQuartzVein * (brightQuartz * (sssViolet * 0.20 + internalPulse * 0.24 * lvl));

  totalEmissiveRadiance += saltLight;
}
`;

export function applyMagicWallShader(material, strengthScale = 1.0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = MAGIC_UNIFORMS.uTime;
    shader.uniforms.uMagicLevel = MAGIC_UNIFORMS.uMagicLevel;
    shader.uniforms.uNekoBoost = MAGIC_UNIFORMS.uNekoBoost;
    shader.uniforms.uPlayerPos = MAGIC_UNIFORMS.uPlayerPos;
    shader.uniforms.uFocalPos = MAGIC_UNIFORMS.uFocalPos;
    shader.uniforms.uRoomLights = MAGIC_UNIFORMS.uRoomLights;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);

    const scaledEmissive = FRAG_EMISSIVE.replace(
      'totalEmissiveRadiance += saltLight;',
      `totalEmissiveRadiance += saltLight * ${strengthScale.toFixed(2)};`
    );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${scaledEmissive}`);
  };
  material.customProgramCacheKey = () => `nyandor_saltstone_amethyst_v4_${strengthScale.toFixed(2)}`;
  return material;
}
