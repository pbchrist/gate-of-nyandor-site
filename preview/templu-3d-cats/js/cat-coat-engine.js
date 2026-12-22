import * as THREE from '../vendor/three.module.js';

// =========================================================================
// BALDUR'S GATE 3–INSPIRED LAYERED PROCEDURAL FELINE COAT, EYE & BREED ENGINE
// =========================================================================
// Uses Blender-baked 512x512 UV maps per GLB variant:
//   - <tag>_msk.png  : R=Fur/Skin, G=Robe Velvet, B=High Council Collar/Cuff/Hem Gold Piping
//   - <tag>_face.png : R=Left Eye Iris, G=Right Eye Iris (Heterochromia!), B=Nose Leather
//   - <tag>_pos.png  : Unified 3D anatomical coordinates (R=AnatX, G=AnatZone, B=AnatVentral)
//
// Guarantees:
//   1. Fur recoloring NEVER bleeds into eyes or robes.
//   2. Independent Left & Right eye colors (Mother Ertree: viridian + blue!).
//   3. Seamless 3D procedural patterns across every UV seam (identical on biped & quadruped!).
//   4. Canon Guild robes: unadorned deep purple by default; crisp gold piping ONLY for High Council.
//   5. Real Blender morphTargets driving Hairless Sphynx <-> Shorthair <-> Fluffy Maine Coon + Build!

const MAP_BASE = './assets/models/characters/maps/';
const MAP_BUST = '?v=15';

export const EYE_PALETTE = {
  amber:    { name: 'Amber Gold',      hex: '#e8a228' },
  lime:     { name: 'Lime Green',      hex: '#8ae82e' },
  viridian: { name: 'Viridian',        hex: '#19c27a' },
  sapphire: { name: 'Sapphire Blue',   hex: '#46a4ff' },
  copper:   { name: 'Burnished Copper',hex: '#d9641e' },
  hazel:    { name: 'Warm Hazel',      hex: '#b59a38' },
  emerald:  { name: 'Emerald',         hex: '#28c44e' },
  violet:   { name: 'Voreath Violet',  hex: '#9d5cff' },
};

export const COAT_SWATCHES = [
  { name: 'Mocha Brown',  hex: '#7a5236' },
  { name: 'Obsidian',     hex: '#1c1b22' },
  { name: 'Ginger',       hex: '#d4742a' },
  { name: 'Silver Grey',  hex: '#8c94a3' },
  { name: 'Sphynx Slate', hex: '#7b7882' },
  { name: 'Warm Gold',    hex: '#cfa052' },
  { name: 'Cream Ivory',  hex: '#e5d4b7' },
  { name: 'Cinnamon',     hex: '#9e532b' },
  { name: 'Dusky Blue',   hex: '#5d6b80' },
  { name: 'Snow White',   hex: '#ece8e1' },
];

export const PATTERN_TYPES = [
  { id: 'solid',           label: 'Solid' },
  { id: 'mackerel',        label: 'Mackerel Tabby' },
  { id: 'classic_swirl',   label: 'Mocha Swirl' },
  { id: 'bengal_rosettes', label: 'Bengal Rosettes' },
  { id: 'calico',          label: 'Calico / Tortie' },
  { id: 'tuxedo',          label: 'Tuxedo / Bicolor' },
  { id: 'colorpoint',      label: 'Colorpoint Siamese' },
  { id: 'spotted',         label: 'Spotted' },
];

// 100% Canon Nyandor Character Presets (verified directly against FV & DP manuscripts)
export const CANON_PRESETS = {
  soryn: {
    label: "Sory'n of Tol",
    note: 'Canon: brown fur with mocha swirls & white muzzle (not black!). Unadorned Guild purple.',
    breed: 0.46, stout: 0.08,
    baseColor: '#7a5438', pattern: 'classic_swirl', patternColor: '#361f12', patternIntensity: 0.84,
    whiteMuzzle: true, whiteFaceSplotch: false, whiteBib: false, whiteBelly: false, whitePaws: false,
    leftEye: '#e5a42c', rightEye: '#e5a42c', heterochromia: false,
    councilPiping: false,
  },
  leba: {
    label: 'Leba Whitebelly',
    note: 'Canon: black-and-white shorthair, white belly, white facial splotch & lime-green eyes.',
    breed: 0.34, stout: 0.12,
    baseColor: '#1b1a20', pattern: 'tuxedo', patternColor: '#f0ece4', patternIntensity: 0.90,
    whiteMuzzle: false, whiteFaceSplotch: true, whiteBib: true, whiteBelly: true, whitePaws: true,
    leftEye: '#8ae82e', rightEye: '#8ae82e', heterochromia: false,
    councilPiping: false,
  },
  chartruel: {
    label: "Chartru'el Duskyfur",
    note: 'Canon: philosophical silver-grey tom with a white bib & golden eyes.',
    breed: 0.50, stout: 0.45,
    baseColor: '#7d8696', pattern: 'solid', patternColor: '#565e6d', patternIntensity: 0.25,
    whiteMuzzle: false, whiteFaceSplotch: false, whiteBib: true, whiteBelly: false, whitePaws: false,
    leftEye: '#ebb031', rightEye: '#ebb031', heterochromia: false,
    councilPiping: false,
  },
  doye: {
    label: 'Doye Spottedlegs',
    note: 'Canon: expressive golden-brown tabby tom with spotted legs & tail.',
    breed: 0.38, stout: 0.10,
    baseColor: '#b98746', pattern: 'spotted', patternColor: '#452b14', patternIntensity: 0.85,
    whiteMuzzle: false, whiteFaceSplotch: false, whiteBib: false, whiteBelly: false, whitePaws: false,
    leftEye: '#c7a436', rightEye: '#c7a436', heterochromia: false,
    councilPiping: false,
  },
  iatris: {
    label: 'Iatris (Sphynx)',
    note: 'Canon (FV p.110 / DP p.230): hairless grey female Sphynx with lean build & slit eyes.',
    breed: 0.00, stout: 0.00,
    baseColor: '#827e88', pattern: 'solid', patternColor: '#635f69', patternIntensity: 0.18,
    whiteMuzzle: false, whiteFaceSplotch: false, whiteBib: false, whiteBelly: false, whitePaws: false,
    leftEye: '#d4bc52', rightEye: '#d4bc52', heterochromia: false,
    councilPiping: false,
  },
  ertree: {
    label: 'Mother Ertree',
    note: 'Canon (DP p.230): marbled gold-and-black Bengal rosettes, shaggy white muzzle, one viridian & one blue eye!',
    breed: 0.72, stout: 0.18,
    baseColor: '#c98e3d', pattern: 'bengal_rosettes', patternColor: '#1b140e', patternIntensity: 0.94,
    whiteMuzzle: true, whiteFaceSplotch: false, whiteBib: true, whiteBelly: false, whitePaws: false,
    leftEye: '#19c47c', rightEye: '#42a2ff', heterochromia: true,
    councilPiping: false,
  },
  firetooth: {
    label: "L'Friari Firetooth",
    note: 'Canon High Council: orange & white striped tabby, purple robe with gold piping at collar & cuffs.',
    breed: 0.52, stout: 0.22,
    baseColor: '#d97627', pattern: 'mackerel', patternColor: '#7a2f0b', patternIntensity: 0.86,
    whiteMuzzle: true, whiteFaceSplotch: false, whiteBib: true, whiteBelly: true, whitePaws: true,
    leftEye: '#e8a228', rightEye: '#e8a228', heterochromia: false,
    councilPiping: true,
  },
  bushymane: {
    label: "U'tara Bushymane",
    note: 'Canon High Council (DP p.88): stout elder with wild full silver Maine Coon mane & gold collar/cuff piping.',
    breed: 1.00, stout: 0.55,
    baseColor: '#9fa4b0', pattern: 'mackerel', patternColor: '#565a66', patternIntensity: 0.45,
    whiteMuzzle: true, whiteFaceSplotch: false, whiteBib: true, whiteBelly: true, whitePaws: false,
    leftEye: '#e5b842', rightEye: '#e5b842', heterochromia: false,
    councilPiping: true,
  },
  bengal: {
    label: 'Bengal Mage',
    note: 'Sleek athletic Bengal shorthair with crisp dark-rimmed leopard rosettes & emerald eyes.',
    breed: 0.24, stout: 0.05,
    baseColor: '#cf8e3c', pattern: 'bengal_rosettes', patternColor: '#2a1609', patternIntensity: 0.92,
    whiteMuzzle: false, whiteFaceSplotch: false, whiteBib: false, whiteBelly: true, whitePaws: false,
    leftEye: '#2ec954', rightEye: '#2ec954', heterochromia: false,
    councilPiping: false,
  },
  siamese: {
    label: 'Colorpoint Siamese',
    note: 'Cream-ivory shorthair with dark seal-chocolate mask, ears, paws & tail, sapphire blue eyes.',
    breed: 0.22, stout: 0.00,
    baseColor: '#e6d7be', pattern: 'colorpoint', patternColor: '#36261d', patternIntensity: 0.92,
    whiteMuzzle: false, whiteFaceSplotch: false, whiteBib: false, whiteBelly: false, whitePaws: false,
    leftEye: '#52b2ff', rightEye: '#52b2ff', heterochromia: false,
    councilPiping: false,
  },
  calico: {
    label: "T'resor (Calico)",
    note: 'Cream-white base with bold tortoiseshell black & ginger patches, copper-amber eyes.',
    breed: 0.54, stout: 0.30,
    baseColor: '#efe9df', pattern: 'calico', patternColor: '#1f1c1b', patternIntensity: 0.92,
    whiteMuzzle: true, whiteFaceSplotch: false, whiteBib: true, whiteBelly: true, whitePaws: true,
    leftEye: '#df7a26', rightEye: '#df7a26', heterochromia: false,
    councilPiping: false,
  },
};

// Map legacy Templu coat keys cleanly onto BG3 configs
export const LEGACY_COAT_MAP = {
  soryn:     CANON_PRESETS.soryn,
  leba:      CANON_PRESETS.leba,
  chartruel: CANON_PRESETS.chartruel,
  doye:      CANON_PRESETS.doye,
  firetooth: CANON_PRESETS.firetooth,
  elder:     CANON_PRESETS.bushymane,
  kaelen:    { ...CANON_PRESETS.chartruel, baseColor: '#8d929e', councilPiping: true, breed: 0.65 },
  silver:    { ...CANON_PRESETS.chartruel, pattern: 'mackerel', patternColor: '#4c5260', patternIntensity: 0.62, whiteBib: false, stout: 0.12 },
  calico:    CANON_PRESETS.calico,
  charcoal:  { ...CANON_PRESETS.leba, pattern: 'solid', whiteFaceSplotch: false, whiteBelly: false, whiteBib: false, whitePaws: false, leftEye: '#e8a228', rightEye: '#e8a228', councilPiping: true, breed: 0.58 },
  cream:     CANON_PRESETS.siamese,
  iatris:    CANON_PRESETS.iatris,
  ertree:    CANON_PRESETS.ertree,
  bengal:    CANON_PRESETS.bengal,
};

// =========================================================================
// MAP LOADER & CACHE (512x512 RGB pixel arrays per variant tag)
// =========================================================================
const mapBundlePromises = new Map();
const mapBundles = new Map();
const textureCache = new Map();

function loadImagePixels(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 512;
      c.height = img.naturalHeight || 512;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      resolve({ w: c.width, h: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data });
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function preloadCatMaps(tag) {
  if (mapBundles.has(tag)) return Promise.resolve(mapBundles.get(tag));
  if (mapBundlePromises.has(tag)) return mapBundlePromises.get(tag);
  const p = Promise.all([
    loadImagePixels(`${MAP_BASE}${tag}_msk.png${MAP_BUST}`),
    loadImagePixels(`${MAP_BASE}${tag}_face.png${MAP_BUST}`),
    loadImagePixels(`${MAP_BASE}${tag}_pos.png${MAP_BUST}`),
  ]).then(([msk, face, pos]) => {
    const bundle = (msk && face && pos) ? { msk, face, pos } : null;
    mapBundles.set(tag, bundle);
    return bundle;
  });
  mapBundlePromises.set(tag, p);
  return p;
}

export function preloadAllCatMaps() {
  return Promise.all([
    preloadCatMaps('tunic-bipedal'),
    preloadCatMaps('tunic-quadruped'),
    preloadCatMaps('cowl-bipedal'),
    preloadCatMaps('cowl-quadruped'),
  ]);
}

// =========================================================================
// FAST 3D PROCEDURAL NOISE & FELINE PATTERN KERNELS
// =========================================================================
function hexToRgb(hex) {
  const s = (hex || '#888888').replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// Deterministic fast 3D value noise (zero allocations, silky smooth!)
function hash3(ix, iy, iz) {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz),     n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3(x, y, z) {
  return (
    0.58 * noise3(x, y, z) +
    0.28 * noise3(x * 2.03 + 11.3, y * 2.03 + 5.7, z * 2.03 + 2.1) +
    0.14 * noise3(x * 4.07 + 23.1, y * 4.07 + 17.9, z * 4.07 + 9.4)
  );
}

// Cellular Worley distance for crisp leopard/Bengal rosettes & spots!
function worley3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let minD = 9.0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cy = iy + dy, cz = iz + dz;
        const px = cx + 0.15 + 0.70 * hash3(cx, cy, cz);
        const py = cy + 0.15 + 0.70 * hash3(cx + 19, cy + 7, cz + 3);
        const pz = cz + 0.15 + 0.70 * hash3(cx + 31, cy + 13, cz + 11);
        const ddx = x - px, ddy = y - py, ddz = z - pz;
        const d = ddx * ddx + ddy * ddy + ddz * ddz;
        if (d < minD) minD = d;
      }
    }
  }
  return Math.sqrt(minD);
}

// =========================================================================
// CACHE BASE ALBEDO PIXELS (512x512 OR 1024x1024) + LOCAL MICRO-DETAIL EXTRACTION
// =========================================================================
const baseCache = new Map();

function getBaseBuffer(baseTex, outSize) {
  const key = `${baseTex.uuid}_${outSize}`;
  if (baseCache.has(key)) return baseCache.get(key);

  const img = baseTex.image;
  const c = document.createElement('canvas');
  c.width = outSize;
  c.height = outSize;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, outSize, outSize);
  const srcData = ctx.getImageData(0, 0, outSize, outSize).data;

  // Compute low-pass luminance via a small 64x64 downsample -> smooth upsample
  // so we can separate Meshy's crisp high-frequency hair-strand detail from its original orange tabby stripes!
  const small = document.createElement('canvas');
  small.width = 48;
  small.height = 48;
  const sctx = small.getContext('2d');
  sctx.drawImage(c, 0, 0, 48, 48);
  const blurC = document.createElement('canvas');
  blurC.width = outSize;
  blurC.height = outSize;
  const bctx = blurC.getContext('2d', { willReadFrequently: true });
  bctx.imageSmoothingEnabled = true;
  bctx.drawImage(small, 0, 0, outSize, outSize);
  const lowData = bctx.getImageData(0, 0, outSize, outSize).data;

  const entry = { srcData, lowData, size: outSize };
  baseCache.set(key, entry);
  return entry;
}

// =========================================================================
// MAIN BG3 COAT + EYE + CANON PIPING TEXTURE SYNTHESIZER
// =========================================================================
export function synthesizeCatTexture(baseTex, tag, cfg, resolution = 512) {
  if (!baseTex || !baseTex.image) return baseTex;
  const bundle = mapBundles.get(tag);
  if (!bundle) return baseTex;

  const cacheKey = `${baseTex.uuid}_${tag}_${resolution}_${JSON.stringify(cfg)}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey);

  // Limit texture cache cleanly to avoid GPU memory bloat during interactive slider drags
  if (textureCache.size > 28) {
    const oldestKey = textureCache.keys().next().value;
    const oldTex = textureCache.get(oldestKey);
    if (oldTex && oldTex.dispose) oldTex.dispose();
    textureCache.delete(oldestKey);
  }

  const S = resolution;
  const { srcData, lowData } = getBaseBuffer(baseTex, S);
  const mskData  = bundle.msk.data;
  const faceData = bundle.face.data;
  const posData  = bundle.pos.data;
  const mW = bundle.msk.w;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = S;
  outCanvas.height = S;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(S, S);
  const dst = outImg.data;

  const baseRGB   = hexToRgb(cfg.baseColor || '#7a5438');
  const patRGB    = hexToRgb(cfg.patternColor || '#361f12');
  const leftEye   = hexToRgb(cfg.leftEye || '#e5a42c');
  const rightEye  = hexToRgb(cfg.heterochromia ? (cfg.rightEye || '#42a2ff') : (cfg.leftEye || '#e5a42c'));
  const gingerCal = [0.84, 0.44, 0.14]; // classic tortoiseshell/calico ginger patch color
  const whiteFur  = [0.95, 0.93, 0.89];
  const goldPipe  = [0.89, 0.72, 0.30]; // crisp tailored High Council gold piping

  const pattern = cfg.pattern || 'solid';
  const patInt  = clamp01(cfg.patternIntensity ?? 0.8);
  const breed   = clamp01(cfg.breed ?? 0.48);
  const sphynxW = clamp01((0.28 - breed) / 0.28); // 1.0 when hairless Sphynx!
  const councilPiping = !!cfg.councilPiping;
  const wantMuzzle = !!cfg.whiteMuzzle;
  const wantSplotch = !!cfg.whiteFaceSplotch;
  const wantBib = !!cfg.whiteBib;
  const wantBelly = !!cfg.whiteBelly;
  const wantPaws = !!cfg.whitePaws;

  // Nose leather color: rosy pink on light/white-muzzle cats, soft charcoal on dark solid cats
  const baseLum = 0.299 * baseRGB[0] + 0.587 * baseRGB[1] + 0.114 * baseRGB[2];
  const noseRGB = (wantMuzzle || wantSplotch || baseLum > 0.38)
    ? [0.76, 0.48, 0.50]
    : [0.22, 0.18, 0.20];

  const scaleToMap = mW / S;

  for (let py = 0; py < S; py++) {
    const my = Math.min(mW - 1, (py * scaleToMap) | 0);
    const mRow = my * mW;
    const pRow = py * S;

    for (let px = 0; px < S; px++) {
      const mx = Math.min(mW - 1, (px * scaleToMap) | 0);
      const mi = (mRow + mx) * 4;
      const pi = (pRow + px) * 4;

      const sr = srcData[pi] / 255;
      const sg = srcData[pi + 1] / 255;
      const sb = srcData[pi + 2] / 255;

      const furW    = mskData[mi] / 255;
      const robeW   = mskData[mi + 1] / 255;
      const pipeW   = mskData[mi + 2] / 255;

      const eyeLW   = faceData[mi] / 255;
      const eyeRW   = faceData[mi + 1] / 255;
      const noseW   = faceData[mi + 2] / 255;

      let outR = sr, outG = sg, outB = sb;

      // -----------------------------------------------------------------
      // LAYER 1: FUR / SKIN (BG3 Layered Procedural Coat Engine)
      // -----------------------------------------------------------------
      if (furW > 0.02) {
        // Unified 3D anatomical coordinates (0..1) -> ZERO UV seam breaks!
        const ax = posData[mi] / 255;       // 0.5 = centerline
        const az = posData[mi + 1] / 255;   // 0.0 = nose tip -> 1.0 = tail tip
        const av = posData[mi + 2] / 255;   // 0.0 = belly/bib/paws -> 1.0 = spine/crown

        // Extract high-frequency micro-fur strand detail + gentle 3D AO from Meshy's texture,
        // neutralizing original orange tabby stripes cleanly!
        const sLum = 0.299 * sr + 0.587 * sg + 0.114 * sb;
        const lLum = Math.max(0.18, (0.299 * lowData[pi] + 0.587 * lowData[pi + 1] + 0.114 * lowData[pi + 2]) / 255);
        // Micro-fur grain ratio centered at ~1.0 (damped on Hairless Sphynx for silky skin!)
        const hiDetail = clamp01(0.5 + (sLum / lLum - 1.0) * (0.85 - 0.58 * sphynxW));
        // Soft natural 3D ambient occlusion (keeps eye rims, ear insides & fold shadows rich!)
        const aoShade = clamp01(0.45 + 0.72 * Math.sqrt(clamp01(sLum * 1.15)));
        const furShade = aoShade * (0.76 + 0.48 * hiDetail);

        let cr = baseRGB[0], cg = baseRGB[1], cb = baseRGB[2];

        // --- Procedural Pattern Layer (evaluated in 3D anatomical space!) ---
        if (pattern !== 'solid' && patInt > 0.01) {
          const sx = (ax - 0.5) * 2.0; // -1..+1 symmetric lateral
          const absX = Math.abs(sx);

          if (pattern === 'mackerel') {
            // Classic mackerel tiger stripes: vertical ribs + dorsal spine stripe + ringed tail + forehead 'M'!
            const warp = (fbm3(sx * 4.5, az * 5.0, av * 4.0) - 0.5) * 0.24;
            const ribWave = Math.sin((az * 34.0 + warp * 14.0) + absX * 2.4);
            let stripe = smoothstep(0.28, 0.78, ribWave) * smoothstep(0.22, 0.45, av);
            // Dorsal spine stripe along back
            const spineBand = (1.0 - smoothstep(0.06, 0.18, absX)) * smoothstep(0.68, 0.88, av);
            // Tail rings
            const tailRing = az > 0.76 ? smoothstep(0.15, 0.65, Math.sin(az * 72.0)) : 0.0;
            const w = clamp01(Math.max(stripe, spineBand * 0.85, tailRing)) * patInt;
            cr = cr * (1 - w) + patRGB[0] * w;
            cg = cg * (1 - w) + patRGB[1] * w;
            cb = cb * (1 - w) + patRGB[2] * w;

          } else if (pattern === 'classic_swirl') {
            // Sory'n of Tol: lush flowing mocha bullseye/marbled swirls across flanks & cheeks!
            const n1 = fbm3(sx * 3.8 + 1.4, az * 4.6 + 2.1, av * 3.8);
            const n2 = fbm3(sx * 3.8 + n1 * 2.2, az * 4.6 + n1 * 2.4, av * 3.8 + 5.1);
            const swirl = smoothstep(0.46, 0.68, Math.sin(n2 * 10.5) * 0.5 + 0.5) * smoothstep(0.15, 0.42, av);
            const spine = (1.0 - smoothstep(0.08, 0.22, absX)) * smoothstep(0.72, 0.90, av) * 0.8;
            const w = clamp01(Math.max(swirl, spine)) * patInt;
            cr = cr * (1 - w) + patRGB[0] * w;
            cg = cg * (1 - w) + patRGB[1] * w;
            cb = cb * (1 - w) + patRGB[2] * w;

          } else if (pattern === 'bengal_rosettes') {
            // Two-tone Bengal leopard rosettes (dark outer rim + rich warm amber/cinnamon center!)
            const wWarp = (noise3(sx * 5.0, az * 5.0, av * 5.0) - 0.5) * 0.35;
            const d = worley3(sx * 6.5 + wWarp, az * 10.5 + wWarp, av * 6.5);
            // Outer dark rosette ring (d in 0.24..0.42) + slightly darker interior core (d < 0.24)
            const ring = smoothstep(0.18, 0.28, d) * (1.0 - smoothstep(0.35, 0.46, d));
            const core = (1.0 - smoothstep(0.18, 0.26, d)) * 0.42;
            const dorsal = smoothstep(0.20, 0.42, av);
            const wRim = clamp01(ring * dorsal) * patInt;
            const wCore = clamp01(core * dorsal) * patInt;
            // Warm cinnamon interior, crisp dark chocolate/black outer rosette rim!
            const midR = baseRGB[0] * 0.68 + patRGB[0] * 0.32;
            const midG = baseRGB[1] * 0.62 + patRGB[1] * 0.38;
            const midB = baseRGB[2] * 0.55 + patRGB[2] * 0.45;
            cr = cr * (1 - wCore) + midR * wCore;
            cg = cg * (1 - wCore) + midG * wCore;
            cb = cb * (1 - wCore) + midB * wCore;
            cr = cr * (1 - wRim) + patRGB[0] * wRim;
            cg = cg * (1 - wRim) + patRGB[1] * wRim;
            cb = cb * (1 - wRim) + patRGB[2] * wRim;

          } else if (pattern === 'spotted') {
            // Doye Spottedlegs: crisp Ocicat / Mau spots on flanks & legs!
            const d = worley3(sx * 8.5, az * 13.5, av * 8.5);
            const spot = (1.0 - smoothstep(0.22, 0.36, d)) * smoothstep(0.14, 0.35, av + 0.12);
            const w = clamp01(spot) * patInt;
            cr = cr * (1 - w) + patRGB[0] * w;
            cg = cg * (1 - w) + patRGB[1] * w;
            cb = cb * (1 - w) + patRGB[2] * w;

          } else if (pattern === 'calico') {
            // Bold organic multi-color patches (base cream + dark patches + warm ginger patches!)
            const pDark = fbm3(sx * 3.0 + 3.1, az * 3.6 + 1.2, av * 3.0 + 7.4);
            const pGing = fbm3(sx * 3.2 + 17.5, az * 3.8 + 9.3, av * 3.2 + 2.8);
            const wDark = smoothstep(0.50, 0.58, pDark) * patInt;
            const wGing = smoothstep(0.51, 0.59, pGing) * (1.0 - wDark * 0.85) * patInt;
            cr = cr * (1 - wGing) + gingerCal[0] * wGing;
            cg = cg * (1 - wGing) + gingerCal[1] * wGing;
            cb = cb * (1 - wGing) + gingerCal[2] * wGing;
            cr = cr * (1 - wDark) + patRGB[0] * wDark;
            cg = cg * (1 - wDark) + patRGB[1] * wDark;
            cb = cb * (1 - wDark) + patRGB[2] * wDark;

          } else if (pattern === 'tuxedo') {
            // Clean tuxedo/bicolor mantle + soft white underside & lower cheeks
            const edgeN = (fbm3(sx * 5.0, az * 5.0, av * 5.0) - 0.5) * 0.14;
            const underW = (1.0 - smoothstep(0.24 + edgeN, 0.42 + edgeN, av)) * patInt;
            cr = cr * (1 - underW) + patRGB[0] * underW;
            cg = cg * (1 - underW) + patRGB[1] * underW;
            cb = cb * (1 - underW) + patRGB[2] * underW;

          } else if (pattern === 'colorpoint') {
            // Authentic Siamese Colorpoint: dark points on face mask, ears, tail, and lower paws!
            const faceMask = 1.0 - smoothstep(0.06, 0.15, az);
            const earMask  = smoothstep(0.76, 0.92, av) * (1.0 - smoothstep(0.14, 0.22, az));
            const tailMask = smoothstep(0.72, 0.86, az);
            const pawMask  = 1.0 - smoothstep(0.06, 0.15, av);
            const w = clamp01(Math.max(faceMask, earMask, tailMask, pawMask)) * patInt;
            cr = cr * (1 - w) + patRGB[0] * w;
            cg = cg * (1 - w) + patRGB[1] * w;
            cb = cb * (1 - w) + patRGB[2] * w;
          }
        }

        // --- Independent Anatomical White Markings (BG3 Mix & Match!) ---
        let whiteW = 0.0;
        const wEdge = (noise3(ax * 14.0, az * 14.0, av * 14.0) - 0.5) * 0.045;

        if (wantMuzzle) {
          // Sory'n & Mother Ertree: crisp white muzzle & chin right around nose/whisker pads
          const mDist = az + Math.abs(ax - 0.5) * 0.45 + Math.max(0, av - 0.46) * 0.55;
          whiteW = Math.max(whiteW, 1.0 - smoothstep(0.072 + wEdge, 0.112 + wEdge, mDist));
        }
        if (wantSplotch) {
          // Leba Whitebelly: iconic asymmetric splash of white on the left side of her face & muzzle!
          const dxS = (ax - 0.57) * 2.6;
          const dzS = (az - 0.075) * 5.2;
          const dvS = (av - 0.42) * 1.9;
          const dS = Math.sqrt(dxS * dxS + dzS * dzS + dvS * dvS) + wEdge * 1.6;
          whiteW = Math.max(whiteW, 1.0 - smoothstep(0.28, 0.44, dS));
        }
        if (wantBib) {
          // Chartru'el Duskyfur: noble white chest bib under throat!
          const inZ = smoothstep(0.14, 0.21, az) * (1.0 - smoothstep(0.36, 0.44, az));
          const inX = 1.0 - smoothstep(0.14 + wEdge, 0.24 + wEdge, Math.abs(ax - 0.5));
          const inV = 1.0 - smoothstep(0.28 + wEdge, 0.44 + wEdge, av);
          whiteW = Math.max(whiteW, inZ * inX * inV);
        }
        if (wantBelly) {
          // Leba Whitebelly: clean white belly & chest underside ONLY along ventral midline (NOT outer legs!)
          const inX = 1.0 - smoothstep(0.16 + wEdge, 0.25 + wEdge, Math.abs(ax - 0.5));
          const inB = inX * (1.0 - smoothstep(0.24 + wEdge, 0.38 + wEdge, av)) * smoothstep(0.15, 0.26, az) * (1.0 - smoothstep(0.72, 0.82, az));
          whiteW = Math.max(whiteW, inB);
        }
        if (wantPaws) {
          // Cute white socks/paws right at lower paw tips!
          const inP = (1.0 - smoothstep(0.05 + wEdge, 0.10 + wEdge, av)) * smoothstep(0.14, 0.22, az);
          whiteW = Math.max(whiteW, inP);
        }

        if (whiteW > 0.01) {
          cr = cr * (1 - whiteW) + whiteFur[0] * whiteW;
          cg = cg * (1 - whiteW) + whiteFur[1] * whiteW;
          cb = cb * (1 - whiteW) + whiteFur[2] * whiteW;
        }

        // Apply preserved micro-fur strand texture & natural 3D AO shading
        const fr = clamp01(cr * furShade);
        const fg = clamp01(cg * furShade);
        const fb = clamp01(cb * furShade);

        outR = outR * (1 - furW) + fr * furW;
        outG = outG * (1 - furW) + fg * furW;
        outB = outB * (1 - furW) + fb * furW;
      }

      // -----------------------------------------------------------------
      // LAYER 2: CANON ROBE + HIGH COUNCIL GOLD PIPING (ZERO FILIGREE!)
      // -----------------------------------------------------------------
      if (councilPiping && pipeW > 0.04) {
        // Subtle metallic shading along collar/cuff/hem piping
        const pLum = Math.max(0.55, Math.min(1.15, (0.299 * sr + 0.587 * sg + 0.114 * sb) * 6.5));
        const pr = clamp01(goldPipe[0] * pLum);
        const pg = clamp01(goldPipe[1] * pLum);
        const pb = clamp01(goldPipe[2] * pLum);
        outR = outR * (1 - pipeW) + pr * pipeW;
        outG = outG * (1 - pipeW) + pg * pipeW;
        outB = outB * (1 - pipeW) + pb * pipeW;
      }

      // -----------------------------------------------------------------
      // LAYER 3: 100% ISOLATED LEFT & RIGHT EYES (HETEROCHROMIA!) + NOSE
      // -----------------------------------------------------------------
      if (noseW > 0.05) {
        const nLum = 0.55 + 0.65 * (0.299 * sr + 0.587 * sg + 0.114 * sb);
        outR = outR * (1 - noseW) + clamp01(noseRGB[0] * nLum) * noseW;
        outG = outG * (1 - noseW) + clamp01(noseRGB[1] * nLum) * noseW;
        outB = outB * (1 - noseW) + clamp01(noseRGB[2] * nLum) * noseW;
      }

      if (eyeLW > 0.04 || eyeRW > 0.04) {
        const ew = Math.max(eyeLW, eyeRW);
        const eyeRGB = eyeLW >= eyeRW ? leftEye : rightEye;
        const eLum = 0.299 * sr + 0.587 * sg + 0.114 * sb;
        // Preserve crisp black vertical slit pupil (eLum < 0.16) & bright glossy specular glint (eLum > 0.88)!
        const glint = smoothstep(0.84, 0.96, eLum);
        const irisBright = clamp01(0.45 + eLum * 0.95);
        const er = clamp01(eyeRGB[0] * irisBright * (1 - glint) + glint);
        const eg = clamp01(eyeRGB[1] * irisBright * (1 - glint) + glint);
        const eb = clamp01(eyeRGB[2] * irisBright * (1 - glint) + glint);
        outR = outR * (1 - ew) + er * ew;
        outG = outG * (1 - ew) + eg * ew;
        outB = outB * (1 - ew) + eb * ew;
      }

      dst[pi]     = (outR * 255) | 0;
      dst[pi + 1] = (outG * 255) | 0;
      dst[pi + 2] = (outB * 255) | 0;
      dst[pi + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.flipY = baseTex.flipY;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = baseTex.wrapS;
  tex.wrapT = baseTex.wrapT;
  tex.needsUpdate = true;
  textureCache.set(cacheKey, tex);
  return tex;
}

// =========================================================================
// APPLY SKYRIM / BG3 BREED & BUILD SHAPE KEYS + WHISKER SCALING TO A RIG
// =========================================================================
export function applyBreedMorphs(root, { breed = 0.48, stout = 0.10 } = {}) {
  const b = clamp01(breed);
  const st = clamp01(stout);
  const sphynxWeight = b < 0.45 ? (0.45 - b) / 0.45 : 0.0;
  const fluffyWeight = b > 0.50 ? (b - 0.50) / 0.50 : 0.0;

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
      const dict = obj.morphTargetDictionary;
      if (dict.Breed_Sphynx !== undefined) obj.morphTargetInfluences[dict.Breed_Sphynx] = sphynxWeight;
      if (dict.Breed_Fluffy !== undefined) obj.morphTargetInfluences[dict.Breed_Fluffy] = fluffyWeight;
      if (dict.Breed_Stout  !== undefined) obj.morphTargetInfluences[dict.Breed_Stout]  = st;
    }
    // Hairless Sphynx cats have very short/sparse whiskers; normal & fluffy cats have proud full whiskers!
    if (obj.name === 'Whiskers' || (obj.material && obj.material.name === 'Mat_Whisker')) {
      obj.visible = b > 0.08;
    }
    // Subtle skin/fur roughness adjustment for Sphynx vs Maine Coon
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (m && m.name !== 'Mat_Whisker' && typeof m.roughness === 'number') {
        m.roughness = 0.58 + b * 0.24; // 0.58 sleek velvety Sphynx skin -> 0.82 plush Maine Coon fur
      }
    });
  });
}

export function clearCoatTextureCache() {
  for (const tex of textureCache.values()) {
    if (tex && tex.dispose) tex.dispose();
  }
  textureCache.clear();
}
