import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { applyMagicWallShader } from './magic-shader.js?v=13';
import { getAmethystTexture, loadImageTexture } from './textures.js?v=13';
import { ART_MANIFEST } from '../config/art-manifest.js?v=13';

// =========================================================================
// MODULAR BLENDER SCULPTED ARCHITECTURE & PROP KIT LOADER ($0 / 0 MESHY)
// =========================================================================
// Loads all 13 Blender-sculpted GLBs once globally and binds our live
// cyclopean amethyst PBR + Himalayan salt-stone subsurface shader onto any
// Mat_Amethyst* materials so columns, gothic doorways, baseboards, and cornices
// seamlessly match the living backlit amethyst walls!

const BUST = '?v=13';
const ARCH_FILES = {
  columnTall:    './assets/models/arch/arch-column-tall.glb',
  columnMed:     './assets/models/arch/arch-column-med.glb',
  doorwayGothic: './assets/models/arch/arch-doorway-gothic.glb',
  trimBase:      './assets/models/arch/arch-trim-base.glb',
  trimCornice:   './assets/models/arch/arch-trim-cornice.glb',
  portraitFrame: './assets/models/arch/prop-portrait-frame.glb',
  friezeFrame:   './assets/models/arch/prop-frieze-frame.glb',
  clawBrazier:   './assets/models/arch/prop-claw-brazier.glb',
  wallSconce:    './assets/models/arch/prop-wall-sconce.glb',
  catTable:      './assets/models/arch/prop-cat-table.glb',
  catBench:      './assets/models/arch/prop-cat-bench.glb',
  hydroBasin:    './assets/models/arch/prop-hydro-basin.glb',
  nyandiAnvil:   './assets/models/arch/prop-nyandi-anvil.glb',
};

const loader = new GLTFLoader();
let kitPromise = null;
let sharedStoneMat = null;
let sharedDarkStoneMat = null;

function getArchStoneMaterials() {
  if (!sharedStoneMat) {
    const map = getAmethystTexture('polished');
    const nrm = loadImageTexture(ART_MANIFEST.surfaces.amethyst_normal, true, true);
    const rgh = loadImageTexture(ART_MANIFEST.surfaces.amethyst_rough, true, true);
    sharedStoneMat = applyMagicWallShader(new THREE.MeshStandardMaterial({
      map: map || undefined,
      normalMap: nrm || undefined,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: rgh || undefined,
      roughness: 0.40,
      metalness: 0.18,
      emissive: new THREE.Color(0x130824),
      emissiveIntensity: 0.16,
    }), 0.85);

    sharedDarkStoneMat = applyMagicWallShader(new THREE.MeshStandardMaterial({
      map: map || undefined,
      color: new THREE.Color(0x7c689c),
      normalMap: nrm || undefined,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: rgh || undefined,
      roughness: 0.48,
      metalness: 0.16,
      emissive: new THREE.Color(0x0c0518),
      emissiveIntensity: 0.12,
    }), 0.65);
  }
  return { stone: sharedStoneMat, darkStone: sharedDarkStoneMat };
}

export function loadArchKit() {
  if (kitPromise) return kitPromise;
  const { stone, darkStone } = getArchStoneMaterials();

  const entries = Object.entries(ARCH_FILES);
  kitPromise = Promise.all(
    entries.map(([key, url]) => new Promise((resolve) => {
      loader.load(
        url + BUST,
        (gltf) => {
          gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = false;
            o.receiveShadow = true;
            const mName = o.material?.name || '';
            if (mName === 'Mat_Amethyst_Stone') {
              o.material = stone;
            } else if (mName === 'Mat_Amethyst_Dark') {
              o.material = darkStone;
            } else if (mName === 'Mat_Antique_Gold') {
              o.material = new THREE.MeshStandardMaterial({
                color: 0xe3ba62, roughness: 0.30, metalness: 0.84,
                emissive: 0x332006, emissiveIntensity: 0.22,
              });
            } else if (mName === 'Mat_Dark_Bronze') {
              o.material = new THREE.MeshStandardMaterial({
                color: 0x5c4632, roughness: 0.42, metalness: 0.78,
                emissive: 0x160e06, emissiveIntensity: 0.12,
              });
            } else if (mName === 'Mat_Crystal_Glow') {
              o.material = new THREE.MeshStandardMaterial({
                color: 0xd0a2ff, emissive: 0x9b5eff, emissiveIntensity: 1.9, roughness: 0.14,
              });
            }
          });
          resolve([key, gltf.scene]);
        },
        undefined,
        (err) => {
          console.warn('[arch-kit] Failed to load', key, url, err);
          resolve([key, null]);
        }
      );
    }))
  ).then((pairs) => {
    const kit = Object.fromEntries(pairs);
    window.__TEMPLU_ARCH_KIT__ = Object.fromEntries(pairs.map(([k, v]) => [k, !!v]));
    return kit;
  });

  window.__TEMPLU_ARCH_READY__ = kitPromise;
  return kitPromise;
}

/**
 * Mounts a cloned Blender architectural asset asynchronously onto `parentGroup`.
 * Returns the anchor Group immediately so callers can position/rotate/scale/tag it synchronously!
 */
export function mountArchAsset(parentGroup, key, {
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  scale = [1, 1, 1],
  interactive = null,
} = {}) {
  const anchor = new THREE.Group();
  anchor.position.set(pos[0], pos[1], pos[2]);
  anchor.rotation.set(rot[0], rot[1], rot[2]);
  if (typeof scale === 'number') anchor.scale.setScalar(scale);
  else anchor.scale.set(scale[0], scale[1], scale[2]);
  parentGroup.add(anchor);

  loadArchKit().then((kit) => {
    const src = kit[key];
    if (!src) return;
    const clone = src.clone(true);
    if (interactive) {
      clone.traverse((o) => {
        if (o.isMesh) o.userData.interactive = interactive;
      });
    }
    anchor.add(clone);
  });

  return anchor;
}
