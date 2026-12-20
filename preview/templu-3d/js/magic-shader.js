import * as THREE from '../vendor/three.module.js';

// =========================================================================
// SUBTLE TRANSLUCENT AMETHYST INNER-GLOW SHADER (NO POOL CAUSTICS!)
// =========================================================================
// "Soft light glowed from within the amethyst walls." — DP p. 92
//  - Upper/normal rooms (EXT, F1-F6, B1-B3): walls look like rich dark-veined
//    amethyst stone most of the time; in quiet, intermittent moments a soft,
//    barely-perceptible violet-gold warmth blooms gently from deep inside a patch
//    of crystal and fades back into shadow.
//  - Deep Archives & B5 Nekonomicon Chamber: the soft internal radiance becomes
//    more continuous and contiguous, glowing gently from within the translucent walls
//    with no sharp lines or caustic webs.

export const MAGIC_UNIFORMS = {
  uTime: { value: 0 },
  uMagicLevel: { value: 0.12 },
  uNekoBoost: { value: 0.0 },
  uPlayerPos: { value: new THREE.Vector3() },
  uFocalPos: { value: new THREE.Vector3(0, 1.8, 0) },
};

// Gentle escalation toward B5 (The Nekonomicon)
export const FLOOR_MAGIC_LEVEL = {
  EXT: 0.08,
  F6: 0.10,
  F5: 0.10,
  F4: 0.28, // Gnotic Cloisters — slight continuous breath
  F3: 0.12,
  F2: 0.12,
  F1: 0.15, // Great Training Hall — barely perceptible, intermittent moments
  B1: 0.20,
  B2: 0.26,
  B3: 0.34,
  B4: 0.48,
  B5: 0.92, // Nekonomicon Chamber — continuous soft inner radiance!
  B6: 0.42, // Deep Vault echo directly beneath B5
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

// Smooth, ultra-soft 2-octave volumetric cloud (zero sharp lines / zero pool caustics!)
float mSoftCloud(vec3 p) {
  return mNoise(p) * 0.65 + mNoise(p * 2.05 + vec3(3.1, 1.7, 5.4)) * 0.35;
}
`;

const FRAG_EMISSIVE = `
// === SOFT, DIFFUSE TRANSLUCENT AMETHYST SUBSURFACE BREATH ===
{
  vec3 viewDir = normalize(uPlayerPos - vWorldPos);
  vec3 nrm = normalize(vWorldNorm);
  // Subtle grazing crystal depth (real translucent mineral feel)
  float fresnel = pow(1.0 - abs(dot(viewDir, nrm)), 3.2);

  // Soft parallax offset *behind* the stone surface
  vec3 deepP = vWorldPos * 0.18 - viewDir * 0.35;

  // Dynamic proximity boost near the Nekonomicon pedestal on B5
  float distFocal = length(vWorldPos - uFocalPos);
  float nekoProx = uNekoBoost * (0.20 + 0.35 * exp(-distFocal * 0.08));
  float lvl = clamp(uMagicLevel + nekoProx, 0.0, 1.25);

  // Broad, very slow drifting cloud of internal crystal glow
  float drift = mSoftCloud(deepP + vec3(uTime * 0.08, -uTime * 0.05, uTime * 0.06));
  float drift2 = mSoftCloud(deepP * 1.45 - vec3(uTime * 0.14, uTime * 0.09, -uTime * 0.07));

  // INTERMITTENT MOMENTS in normal rooms -> CONTINUOUS / CONTIGUOUS in B5 Nekonomicon!
  // When lvl is low (~0.15 on F1), slow wave threshold makes glow appear only occasionally in soft fleeting patches.
  // When lvl approaches 1.0 (B5 Nekonomicon), continuity rises to 1.0 so the walls breathe continuously.
  float continuity = smoothstep(0.22, 0.85, lvl);
  float momentWave = 0.5 + 0.5 * sin(uTime * 0.42 + vWorldPos.x * 0.14 + vWorldPos.z * 0.14);
  float intermittent = smoothstep(0.68, 0.98, momentWave * drift);
  float activeField = mix(intermittent * 0.42, 0.32 + 0.68 * drift, continuity);

  // Very soft internal wisp (diffuse, NEVER hard-edged)
  float softWisp = smoothstep(0.56, 0.92, drift2) * (0.25 + 0.75 * continuity);

  // Rich deep amethyst & warm amber-gold tints (kept low-volume so real stone texture leads!)
  vec3 colAmethyst = vec3(0.38, 0.12, 0.72);
  vec3 colWarmGlow = vec3(0.76, 0.46, 0.88);
  vec3 colHintGold = vec3(0.95, 0.72, 0.34);

  vec3 magicCol =
      colAmethyst * (activeField * 0.24 + fresnel * 0.06) * lvl
    + colWarmGlow * (softWisp * 0.14) * lvl
    + colHintGold * (smoothstep(0.76, 0.98, drift * drift2) * 0.16) * lvl;

  totalEmissiveRadiance += magicCol;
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
      'totalEmissiveRadiance += magicCol;',
      `totalEmissiveRadiance += magicCol * ${strengthScale.toFixed(2)};`
    );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${scaledEmissive}`);
  };
  material.customProgramCacheKey = () => `nyandor_soft_amethyst_v3_${strengthScale.toFixed(2)}`;
  return material;
}
