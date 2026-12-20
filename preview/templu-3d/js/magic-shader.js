import * as THREE from '../vendor/three.module.js';

// Shared live shader uniforms driving the Translucent Gnotic-Well Amethyst Wall Magic.
// Keeps the stone DEEP, DARK, ROYAL AMETHYST while razor-thin luminous violet, cobalt,
// and molten-gold Voreath currents zip *inside* the translucent crystal behind the surface—
// escalating progressively as you descend toward B5 (The Nekonomicon Chamber).
export const MAGIC_UNIFORMS = {
  uTime: { value: 0 },
  uMagicLevel: { value: 0.35 },
  uNekoBoost: { value: 0.0 },
  uPlayerPos: { value: new THREE.Vector3() },
  uFocalPos: { value: new THREE.Vector3(0, 1.8, 0) },
};

// Carefully calibrated resonance curve (0.18 exterior -> 1.0 peak at B5 Nekonomicon)
export const FLOOR_MAGIC_LEVEL = {
  EXT: 0.16,
  F6: 0.20,
  F5: 0.24,
  F4: 0.46,  // Gnotic Cloisters resonance tier
  F3: 0.26,
  F2: 0.30,
  F1: 0.34,  // Ground floor training hall — subtle dark-crystal magic beneath the stone
  B1: 0.44,  // Entering the geode Archives
  B2: 0.56,
  B3: 0.68,
  B4: 0.82,  // Forbidden Stacks directly above the Nekonomicon
  B5: 1.08,  // PEAK RESONANCE — The Nekonomicon Chamber!
  B6: 0.72,  // Deep Vault echo directly beneath the Nekonomicon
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
varying vec3 vWorldPos;
varying vec3 vWorldNorm;

float mHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float mNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(mHash(i + vec3(0,0,0)), mHash(i + vec3(1,0,0)), f.x),
        mix(mHash(i + vec3(0,1,0)), mHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(mHash(i + vec3(0,0,1)), mHash(i + vec3(1,0,1)), f.x),
        mix(mHash(i + vec3(0,1,1)), mHash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

// Razor-thin luminous filaments zooming through dark translucent crystal veins
float mThinVein(vec3 p, float spd) {
  vec3 q = p;
  q.x += sin(p.y * 1.6 + uTime * spd * 1.4) * 0.45;
  q.z += cos(p.y * 1.5 - uTime * spd * 1.2) * 0.45;
  float n1 = mNoise(q * 0.85 + vec3(uTime * spd * 0.9, -uTime * spd * 0.7, uTime * spd * 0.6));
  float n2 = mNoise(q * 1.75 - vec3(uTime * spd * 1.5, uTime * spd * 1.1, -uTime * spd * 0.9));
  float r1 = pow(max(0.0, 1.0 - abs(n1 * 2.0 - 1.0)), 14.0);
  float r2 = pow(max(0.0, 1.0 - abs(n2 * 2.0 - 1.0)), 18.0);
  return r1 * 0.85 + r2 * 1.15;
}
`;

const FRAG_EMISSIVE = `
// === DARK TRANSLUCENT AMETHYST DEPTH + ZOOMING INTERNAL VOREATH CURRENTS ===
{
  vec3 viewDir = normalize(uPlayerPos - vWorldPos);
  vec3 nrm = normalize(vWorldNorm);
  float fresnel = pow(1.0 - abs(dot(viewDir, nrm)), 2.8);

  // Two parallax-offset crystal depth planes *behind* the dark masonry surface
  vec3 innerP1 = vWorldPos - viewDir * 0.45;
  vec3 innerP2 = vWorldPos - viewDir * 1.05;

  // Dynamic proximity surge near the Nekonomicon pedestal on B5
  float distFocal = length(vWorldPos - uFocalPos);
  float nekoProx = uNekoBoost * (0.22 + 0.48 * exp(-distFocal * 0.095));
  float lvl = clamp(uMagicLevel + nekoProx, 0.12, 1.55);

  // Speed escalates dramatically as you descend toward the Nekonomicon
  float spd = mix(0.65, 2.6, clamp(lvl / 1.35, 0.0, 1.0));

  // Crisp, narrow, fast-moving energy filaments inside the translucent stone
  float veinA = mThinVein(innerP1 * 0.65, spd);
  float veinB = mThinVein(innerP2 * 1.05 + vec3(5.3, 2.1, 8.7), spd * 1.55);

  // Darting localized energy sparks ("magic zooming around in there")
  float packetWave = sin(innerP1.x * 2.4 + innerP1.z * 2.2 - uTime * (3.2 + lvl * 3.0) + mNoise(innerP1 * 1.2) * 6.0);
  float packetMask = smoothstep(0.62, 0.92, mNoise(innerP2 * 1.4 + vec3(0.0, uTime * 1.9, 0.0)));
  float zoomSpark = pow(max(0.0, packetWave), 18.0) * packetMask;

  // Deep saturated royal-violet subsurface glow (never washes to white!)
  float deepCrystal = (0.04 + 0.12 * fresnel) * (0.55 + 0.45 * mNoise(innerP2 * 0.75 + vec3(0.0, uTime * 0.25, 0.0))) * lvl;

  vec3 colDeepViolet = vec3(0.36, 0.08, 0.78);
  vec3 colArcViolet  = vec3(0.58, 0.24, 1.00);
  vec3 colCobalt     = vec3(0.28, 0.62, 1.00);
  vec3 colGold       = vec3(1.00, 0.76, 0.30);

  vec3 rawMagic =
      colDeepViolet * deepCrystal
    + mix(colArcViolet, colCobalt, 0.42) * veinA * (0.28 + lvl * 0.55)
    + mix(colGold, colArcViolet, 0.45) * veinB * (0.20 + lvl * 0.45)
    + colGold * zoomSpark * (0.45 + lvl * 0.95);

  // Smooth jewel tone-compression so peaks stay rich violet/gold & NEVER blow out to white!
  vec3 magicCol = rawMagic / (vec3(1.0) + rawMagic * 1.65);

  float pulse = 0.86 + 0.14 * sin(uTime * (1.3 + lvl * 0.9) + vWorldPos.y * 0.45);
  totalEmissiveRadiance += magicCol * pulse;
}
`;

export function applyMagicWallShader(material, strengthScale = 1.0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = MAGIC_UNIFORMS.uTime;
    shader.uniforms.uMagicLevel = MAGIC_UNIFORMS.uMagicLevel;
    shader.uniforms.uNekoBoost = MAGIC_UNIFORMS.uNekoBoost;
    shader.uniforms.uPlayerPos = MAGIC_UNIFORMS.uPlayerPos;
    shader.uniforms.uFocalPos = MAGIC_UNIFORMS.uFocalPos;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);

    const scaledEmissive = FRAG_EMISSIVE.replace(
      'totalEmissiveRadiance += magicCol * pulse;',
      `totalEmissiveRadiance += magicCol * pulse * ${strengthScale.toFixed(2)};`
    );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${scaledEmissive}`);
  };
  material.customProgramCacheKey = () => `nyandor_magic_wall_v2_${strengthScale.toFixed(2)}`;
  return material;
}
