import * as THREE from '../vendor/three.module.js';
import { ART_MANIFEST } from '../config/art-manifest.js?v=11';

// =========================================================================
// 360° FAELSPIRE & MOUNT SYLVEST PANORAMIC SKYBOX
// =========================================================================
// Mounted on EXT (stepped amethyst courtyard) and F6 (High Council Peak Balcony):
//  - Seamless 4096x2048 cinema-grade equirectangular 360° dome (fog: false) aligned to canon bearings:
//      NORTH (-Z): Colossal snow-crowned Mount Sylvest (icy K'otan summit towering like the Matterhorn)
//      EAST  (+X): Ebon Heights & Tol Manor on the high wooded crag sloping into Northclaw / Eastclaw
//      SOUTH (+Z): Sprawling Royal City of Faelspire (Acatdemy domes, Royal Palace, Corpus,
//                  City Walls, Forest Primeval) beneath Nyandor's glowing twilight suns
//      WEST  (-X): Commerce District gables, lantern avenues & ancient Ebonwood meeting the foothills
//  - Warm sunset directional rim-lighting matching the southern-western golden-violet dusk horizon.

const texLoader = new THREE.TextureLoader();
let cachedPanoTex = null;

function getPanoramaTexture() {
  if (cachedPanoTex) return cachedPanoTex;
  const url = ART_MANIFEST.artwork?.panorama_faelspire || './assets/pano-faelspire-360.webp';
  const tex = texLoader.load(url + '?v=11');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  cachedPanoTex = tex;
  return tex;
}

/**
 * Mounts the full 360-degree Faelspire & Mount Sylvest panorama + twilight sunlight.
 * @param {THREE.Group} group - Floor scene group
 * @param {Array} anims - Floor animation callbacks
 * @param {{ isApex?: boolean }} opts - isApex=true for F6 (elevated peak balcony), false for EXT
 */
export function addFaelspirePanorama(group, anims, { isApex = false } = {}) {
  const panoRoot = new THREE.Group();

  // 1. 360° Equirectangular Skybox Dome (radius 195m, fog-exempt so the cinema vista stays crisp & rich)
  //    SphereGeometry.scale(-1, 1, 1) flips winding inward with un-mirrored clockwise N -> E -> S -> W UV flow.
  const domeGeo = new THREE.SphereGeometry(195, 72, 40);
  domeGeo.scale(-1, 1, 1);
  const domeMat = new THREE.MeshBasicMaterial({
    map: getPanoramaTexture(),
    fog: false,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  // Exact bearing alignment:
  //   u = 0.125 (North / Mount Sylvest)     -> -Z (Due North)
  //   u = 0.375 (East  / Ebon Heights)      -> +X (Due East)
  //   u = 0.625 (South / Royal Faelspire)   -> +Z (Due South)
  //   u = 0.875 (West  / Commerce District) -> -X (Due West)
  dome.rotation.y = Math.PI * 0.75;
  // On EXT, raise dome slightly so Mount Sylvest towers dramatically above the ziggurat;
  // on F6 Apex, lower horizon slightly so Faelspire spreads far beneath the peak balcony while the peak still rises high!
  dome.position.y = isApex ? -6 : 12;
  panoRoot.add(dome);

  // 2. Warm twilight sunset directional light from the southern-western suns + subtle cool mountain bounce
  const sunDir = new THREE.DirectionalLight(0xffcb8c, isApex ? 1.45 : 1.35);
  sunDir.position.set(-38, 48, 72);
  panoRoot.add(sunDir);

  const northBounce = new THREE.DirectionalLight(0x8e72d8, 0.45);
  northBounce.position.set(12, 34, -68);
  panoRoot.add(northBounce);

  group.add(panoRoot);
  return panoRoot;
}
