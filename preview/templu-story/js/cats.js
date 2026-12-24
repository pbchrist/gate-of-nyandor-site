// Every cat in the Templu: one sculpted shorthair, shell fur, a coat painted from a recipe,
// a fitted Guild robe, real gait clips, and a procedural layer (gaze, breath, ears, tail, upright poses).
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { clone as cloneSkinned } from '../vendor/SkeletonUtils.js';
import { applyRift } from './rift.js';

export const CAT_SCALE = 1.0; // metres in rig space: 0.5 m at the shoulder
const EYE_L = new THREE.Vector3(0.0334, 0.5636, 0.4301), EYE_R = new THREE.Vector3(-0.038, 0.5636, 0.4302);

/* ------------------------------------------------------------------ noise */
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let f = x - i, g = y - j, h = z - k;
  f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); h = h * h * (3 - 2 * h);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(i, j, k), h3(i + 1, j, k), f), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), f), g),
    l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), f), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), f), g), h);
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.12;
function worley(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9;
  for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) {
    const u = i + p, v = j + q, w = k + r;
    const d = Math.hypot(u + h3(u, v, w) - x, v + h3(v, w, u) - y, w + h3(w, u, v) - z);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return [a, b];
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ markings
   Returns [marking field, white field, shade]. 0.5 is the edge; the shader sharpens it. */
const PATTERNS = {
  solid: (x, y, z) => 0.25 + 0.1 * fbm(x * 9, y * 9, z * 9),
  mackerel(x, y, z) {
    const n = fbm(x * 7, y * 7, z * 7) - 0.5;
    if (z > 0.35) { // the M, cheek bars
      const f = Math.sin((Math.abs(x + 0.002) * 260) + n * 5) * ss(0.565, 0.6, y);
      const c = Math.sin((y * 230) - Math.abs(x) * 90 + n * 4) * ss(0.028, 0.05, Math.abs(x));
      return 0.5 + 0.3 * Math.max(f, c * 0.8) - 0.06;
    }
    if (y < 0.3) return 0.5 + 0.3 * Math.sin(y * 150 + n * 5) - 0.05;
    if (z < -0.19) return 0.5 + 0.34 * Math.sin(z * 135 + n * 3);
    const spine = ss(0.03, 0.0, Math.abs(x)) * ss(0.44, 0.5, y) * 0.35;
    return 0.46 + 0.32 * Math.sin(z * 145 + (0.5 - y) * 26 + n * 7) + spine;
  },
  marbled(x, y, z) {
    const n = fbm(x * 5 + 3, y * 5, z * 5), m = fbm(x * 9, y * 9 + 7, z * 9);
    return 0.5 + 0.38 * Math.sin((n * 17 + z * 22 + y * 16) + m * 3);
  },
  swirl(x, y, z) {
    const n = fbm(x * 4, y * 4, z * 4), a = Math.atan2(y - 0.4, z - 0.05), r = Math.hypot(y - 0.4, z - 0.05);
    return 0.45 + 0.3 * Math.sin(a * 2 + r * 60 + n * 9);
  },
  rosette(x, y, z) {
    const f = z > 0.33 ? 46 : 23, [a, b] = worley(x * f, y * f, z * f);
    return z > 0.35 ? 0.72 - a * 0.75 : 0.5 + 0.42 * (1 - Math.abs(a - 0.4) * 5.2) * ss(0.02, 0.22, b - a + 0.12);
  },
  ticked: (x, y, z) => 0.38 + 0.28 * vnoise(x * 60, y * 60, z * 40),
  pointed: (x, y, z) => Math.max(ss(0.42, 0.52, z) * 0.9, ss(0.22, 0.08, y) * 0.8, ss(-0.16, -0.28, z) * 0.9, ss(0.605, 0.64, y) * 0.9),
  patched: (x, y, z) => 0.5 + (fbm(x * 6 + 9, y * 6, z * 6) - 0.52) * 3,
};
const WHITES = {
  none: () => 0,
  bib: (x, y, z) => Math.max(
    1.5 * ss(0.075, 0.0, Math.abs(x + 0.002)) * ss(0.44, 0.36, y) * ss(0.12, 0.22, z),
    1.35 * ss(0.05, 0.0, Math.hypot(x + 0.002, y - 0.495, (z - 0.47) * 0.8)),
    1.4 * ss(0.05, 0.0, Math.abs(x)) * ss(0.33, 0.29, y) * ss(0.2, 0.05, z) * (y > 0.2 ? 1 : 0)),
  muzzle: (x, y, z) => 1.7 * ss(0.072, 0.0, Math.hypot(x + 0.002, y - 0.5, (z - 0.475) * 0.8)) + 1.2 * ss(0.05, 0, Math.abs(x)) * ss(0.42, 0.36, y) * ss(0.16, 0.24, z),
  socks: (x, y) => 1.3 * ss(0.12, 0.05, y),
  foresocks: (x, y, z) => (z > 0.1 ? 1.3 * ss(0.15, 0.07, y) : 0),
  tailtip: (x, y, z) => 1.4 * ss(-0.36, -0.43, z),
  splotch: (x, y, z) => { // Leba's: off-centre, brow to nose
    const d = Math.hypot((x - 0.012) * 1.25, (y - 0.545) * 0.62, (z - 0.47) * 0.45) + (vnoise(x * 60, y * 60, z * 60) - 0.5) * 0.012;
    return 1.5 * ss(0.04, 0.008, d);
  },
  belly: (x, y, z) => 1.5 * ss(0.34, 0.29, y) * ss(0.085, 0.03, Math.abs(x)) * (z < 0.24 && z > -0.13 && y > 0.21 ? 1 : 0),
};

/* ------------------------------------------------------------------ who is who. Coats from the books. */
const c = (h) => new THREE.Color(h);
export const COATS = {
  leba:      { base: '#0f0e13', mark: '#1b1a22', pat: 'solid', white: ['splotch', 'bib', 'belly', 'socks'], eye: ['#a8f03c', '#4f9a16'], nose: '#c9747c' },
  soryn:     { base: '#6b4329', mark: '#3a2113', pat: 'swirl', white: ['muzzle', 'foresocks'], eye: ['#f0a238', '#a35b12'], nose: '#b9666a' },
  doye:      { base: '#c98f3f', mark: '#1f1510', pat: 'rosette', white: [], eye: ['#e8c13e', '#93701a'], nose: '#8c4a42' },
  chartruel: { base: '#7e8491', mark: '#6b717f', pat: 'solid', white: ['bib'], eye: ['#f2b632', '#a8640f'], nose: '#5d5a66', stout: 1.14 },
  orachys:   { base: '#09080c', mark: '#121118', pat: 'solid', white: [], eye: ['#f1d06a', '#96702a'], nose: '#1d1a20', gold: true },
  mokto:     { base: '#2c2521', mark: '#0f0c0b', pat: 'rosette', white: [], eye: ['#d59a34', '#7a4a10'], nose: '#2a1e1c', stout: 1.12, gold: true },
  firetooth: { base: '#cf7830', mark: '#f0dcc0', pat: 'mackerel', white: ['muzzle'], eye: ['#cfe05a', '#6f8a1e'], nose: '#c57468', gold: true },
  bushymane: { base: '#b9bcc4', mark: '#8d919c', pat: 'ticked', white: ['bib'], eye: ['#8fc7d8', '#3f7d96'], nose: '#8d7078', stout: 1.2, fluff: 1.7, gold: true },
  cloudpelt: { base: '#c9c8cc', mark: '#a9a8b0', pat: 'patched', white: ['bib', 'belly'], eye: ['#e2d06a', '#8d7a22'], nose: '#b98288', fluff: 1.6, gold: true },
  shrike:    { base: '#6e5d4d', mark: '#3c2f26', pat: 'mackerel', white: [], eye: ['#e0b04a', '#84591a'], nose: '#5a3f38', stout: 0.9, gold: true },
  palechant: { base: '#e6d3b0', mark: '#d8bd90', pat: 'solid', white: ['bib'], eye: ['#7fc5de', '#2f7291'], nose: '#d6989a', stout: 0.92, gold: true },
  sablehook: { base: '#1b191c', mark: '#2a272b', pat: 'solid', white: [], eye: ['#b9bcc0', '#8b8f96'], nose: '#1f1a1c', gold: true },
  goldmuzzle:{ base: '#8c6a48', mark: '#e2b04c', pat: 'pointed', white: [], eye: ['#e8c13e', '#93701a'], nose: '#7a4f44', gold: true },
  kaelen:    { base: '#8a7a63', mark: '#5a4b3b', pat: 'ticked', white: ['muzzle'], eye: ['#a9c86a', '#5a7a26'], nose: '#a86f68' },
  syrass:    { base: '#77767a', mark: '#5c5b61', pat: 'ticked', white: [], eye: ['#3fc7bd', '#157a78'], nose: '#5c5058' },
  ptaxx:     { base: '#8f9097', mark: '#a9aab2', pat: 'ticked', white: ['bib'], eye: ['#e0c257', '#8a6a1c'], nose: '#95737a', fluff: 1.9, stout: 1.1, gold: true },
  ertree:    { base: '#a97a3c', mark: '#17110d', pat: 'marbled', white: ['muzzle'], eye: ['#3f9d7d', '#17604a'], eyeR: ['#3d6fc4', '#1a3777'], nose: '#8a5049', robe: 'sack' },
  cat:       { base: '#77706a', mark: '#4f4943', pat: 'mackerel', white: ['muzzle'], eye: ['#ffd27a', '#b7772a'], nose: '#8a5f58', robe: 'grey', fluff: 1.3 },
  orange:    { base: '#d07a2c', mark: '#a4541a', pat: 'mackerel', white: ['bib', 'socks', 'tailtip'], eye: ['#c8d85a', '#6f8a1e'], nose: '#cc7c74' },
  white:     { base: '#ebe6dd', mark: '#e2dccf', pat: 'solid', white: [], eye: ['#8fc7e8', '#326f9c'], nose: '#dba0a0' },
  calico:    { base: '#efe6d8', mark: '#c0702c', pat: 'patched', white: ['bib'], eye: ['#d6b84a', '#86681c'], nose: '#d09a90' },
  brown:     { base: '#7d5b3c', mark: '#3a271a', pat: 'mackerel', white: ['muzzle'], eye: ['#bcd45c', '#66841f'], nose: '#a8675c' },
  slate:     { base: '#4d5462', mark: '#3c4250', pat: 'solid', white: [], eye: ['#f0b440', '#a0661a'], nose: '#3a3d48' },
  cream:     { base: '#dfc59a', mark: '#b98a54', pat: 'pointed', white: [], eye: ['#7ac0e4', '#2a6c98'], nose: '#9a6a5e' },
};

/* ------------------------------------------------------------------ materials */
export const CAT_UNIFORMS = { uTime: { value: 0 }, uFurLOD: { value: 1 } };

const FUR_COMMON = /* glsl */`
varying vec3 vRest; varying vec4 vMask; varying vec3 vCoat; varying float vShell;
uniform vec3 uBase, uMark, uNose, uWhite; uniform float uRobed;
float fh(vec3 p){ p=fract(p*.3183099+vec3(.1,.2,.3)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float fn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

function coatMaterial(spec, shells) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, envMapIntensity: 0.55 });
  const u = {
    uBase: { value: c(spec.base) }, uMark: { value: c(spec.mark) }, uNose: { value: c(spec.nose) },
    uWhite: { value: c('#ece6dc') }, uRobed: { value: 0 }, uFluff: { value: spec.fluff || 1 }, uShells: { value: shells },
  };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, CAT_UNIFORMS);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 furmask; attribute vec4 comb; attribute vec3 coat;
varying vec3 vRest; varying vec4 vMask; varying vec3 vCoat; varying float vShell;
uniform float uRobed,uFluff,uShells,uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest=position; vMask=furmask; vCoat=coat;
${shells ? 'vShell=(float(gl_InstanceID)+1.)/uShells;' : 'vShell=0.;'}
float fl=furmask.r*.018*uFluff*(1.-.92*furmask.a*uRobed);
vMask.r=fl;
vec3 cb=normalize(comb.xyz+1e-4);
float sway=sin(uTime*1.7+position.z*14.+position.x*9.)*.10;
transformed+=normal*fl*vShell*.78+(cb*(.95+sway))*fl*vShell*vShell;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FUR_COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 q=vRest*430.;
float strand=fn(q), clump=fn(vRest*95.), soft=fn(vRest*30.);
${shells ? `
float need=mix(.24,.86,pow(vShell,.8));
if(vMask.r<.0012||strand*.86+clump*.2<need) discard;` : ''}
float mk=smoothstep(.44,.56,vCoat.x+(strand-.5)*.13+(clump-.5)*.12);
float wh=smoothstep(.42,.58,vCoat.y+(strand-.5)*.2+(clump-.5)*.14);
vec3 col=mix(uBase,uMark,mk);
col*=vCoat.z*(.86+.28*clump)*(.92+.16*soft);
col=mix(col,uWhite*(.9+.12*clump),wh);
col=mix(col,col*1.22+.012,vShell*.6);
float pinkEar=vMask.b; col=mix(col,mix(uNose,vec3(.62,.36,.34),.55)*(.75+.3*clump),pinkEar*.85);
col=mix(col,uNose*(.8+.3*strand),smoothstep(.35,.8,vMask.g));
float dl=min(distance(vRest,vec3(${EYE_L.x},${EYE_L.y},${EYE_L.z})),distance(vRest,vec3(${EYE_R.x},${EYE_R.y},${EYE_R.z})));
col=mix(col,vec3(.018,.014,.016),smoothstep(.0205,.0178,dl)*.94);
float ao=${shells ? 'mix(.5,1.12,vShell)' : 'mix(1.,.42,smoothstep(.0015,.006,vMask.r))'};
diffuseColor.rgb=col*ao;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(roughness,.34,smoothstep(.4,.9,vMask.g));`)
      .replace('#include <opaque_fragment>', `float rimF=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.6);
outgoingLight+=(diffuseColor.rgb*.9+.018)*rimF*(.35+.5*dot(irradiance_rim,vec3(.33)));
#include <opaque_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nvec3 irradiance_rim=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;`);
    applyRift(s, m);
  };
  m.customProgramCacheKey = () => `coat${shells ? 1 : 0}`;
  return m;
}

const ROBES = {
  guild: { cloth: '#5a2a86', deep: '#2a1144', trim: '#8250b8' },
  gold:  { cloth: '#54237c', deep: '#260e3e', trim: '#e2b04a' },
  sack:  { cloth: '#8a7350', deep: '#4c3d28', trim: '#6b573a' },
  grey:  { cloth: '#6d6a70', deep: '#37353a', trim: '#8a8378' },
  white: { cloth: '#d9d2c4', deep: '#948b7c', trim: '#6a35b4' },
};
function robeMaterial(kind) {
  const r = ROBES[kind] || ROBES.guild;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  const u = { uCloth: { value: c(r.cloth) }, uDeep: { value: c(r.deep) }, uTrim: { value: c(r.trim) }, uGold: { value: kind === 'gold' ? 1 : 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, CAT_UNIFORMS);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 hem; varying vec3 vRest; varying float vHem; uniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position; vHem=hem.r; transformed+=normal*sin(uTime*2.+position.z*22.+position.x*17.)*.0022*vHem;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; varying float vHem; uniform vec3 uCloth,uDeep,uTrim; uniform float uGold;
float ch(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float cn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `
float weave=.5+.5*sin(vRest.z*2600.)*sin((vRest.y+vRest.x)*2600.);
float folds=cn(vec3(vRest.x*16.,vRest.y*7.,vRest.z*42.));
vec3 cl=mix(uDeep,uCloth,smoothstep(.12,.8,folds))*(.9+.2*cn(vRest*300.))*(.94+.06*weave);
float band=smoothstep(.62,.70,vHem)*(1.-smoothstep(.97,1.,vHem)*.3);
float line2=smoothstep(.36,.40,vHem)*(1.-smoothstep(.46,.50,vHem));
cl=mix(cl,uTrim,max(band,line2*uGold)*mix(.55,1.,uGold));
if(!gl_FrontFacing) cl*=.38;
diffuseColor.rgb=cl; float goldA=max(band,line2)*uGold;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.3,goldA);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=goldA*.75;')
      .replace('#include <opaque_fragment>', `float sh=pow(1.-saturate(abs(dot(normalize(vViewPosition),normal))),2.2);
outgoingLight+=uTrim*sh*.16*(1.-goldA);
#include <opaque_fragment>`);
    applyRift(s, m);
  };
  m.customProgramCacheKey = () => 'robe';
  return m;
}
function eyeMaterial(spec) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 });
  const R = spec.eyeR || spec.eye;
  const u = { eA: { value: c(spec.eye[0]) }, eB: { value: c(spec.eye[1]) }, fA: { value: c(R[0]) }, fB: { value: c(R[1]) }, uPupil: { value: 0.35 }, uGlow: { value: 0.28 } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec3 eA,eB,fA,fB; uniform float uPupil,uGlow;')
      .replace('#include <color_fragment>', `
float sd=vRest.x>0.?1.:-1.; vec3 ce=sd>0.?vec3(${EYE_L.x},${EYE_L.y},${EYE_L.z}):vec3(${EYE_R.x},${EYE_R.y},${EYE_R.z});
vec3 d=normalize(vRest-ce); vec3 ax=normalize(vec3(sd*.44,-.02,.9)); vec3 rx=normalize(cross(vec3(0,1,0),ax)); vec3 uy=cross(ax,rx);
vec2 e=vec2(dot(d,rx),dot(d,uy)); float r=length(e); if(dot(d,ax)<0.) r=1.;
vec3 A=sd>0.?eA:fA, B=sd>0.?eB:fB; float an=atan(e.y,e.x);
float fib=.5+.5*sin(an*46.+sin(an*17.)*2.); vec3 ir=mix(A,B,smoothstep(.2,.78,r))*(.82+.26*fib*smoothstep(.1,.5,r));
ir=mix(ir,A*1.25,smoothstep(.34,.16,r)*.4);
ir*=mix(1.,.62,smoothstep(.05,.5,e.y));
float px=e.x/mix(.055,.42,uPupil), py=e.y/mix(.56,.5,uPupil); float pu=smoothstep(1.06,.94,sqrt(px*px+py*py));
vec3 ec=mix(ir,vec3(.004),pu); ec=mix(ec,vec3(.012,.01,.012),smoothstep(.74,.86,r));
diffuseColor.rgb=ec;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uGlow;');
    applyRift(s, m);
  };
  m.customProgramCacheKey = () => 'eye';
  return m;
}

/* ------------------------------------------------------------------ loading */
let base = null;
export async function loadCats(url = './assets/models/cat-base.glb') {
  if (base) return base;
  const g = await new GLTFLoader().loadAsync(url);
  g.scene.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  const meshes = {}; g.scene.traverse((o) => { if (o.isMesh) meshes[o.name] = o; });
  const gb = meshes.Body.geometry;
  gb.setAttribute('furmask', gb.getAttribute('_furmask')); gb.setAttribute('comb', gb.getAttribute('_comb'));
  gb.deleteAttribute('_furmask'); gb.deleteAttribute('_comb');
  const gr = meshes.Robe.geometry; gr.setAttribute('hem', gr.getAttribute('_hem')); gr.deleteAttribute('_hem');
  const clips = {}; for (const a of g.animations) clips[a.name.replace('Cat_', '')] = a;
  base = { scene: g.scene, clips, coats: new Map() };
  return base;
}

function coatAttribute(name, spec) {
  if (base.coats.has(name)) return base.coats.get(name);
  let geo; base.scene.traverse((o) => { if (o.name === 'Body') geo = o.geometry; });
  const p = geo.attributes.position, out = new Float32Array(p.count * 3), pat = PATTERNS[spec.pat];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    out[i * 3] = pat(x, y, z);
    let w = 0; for (const k of spec.white) w = Math.max(w, WHITES[k](x, y, z)); out[i * 3 + 1] = w;
    out[i * 3 + 2] = 1.0 + 0.28 * ss(0.36, 0.28, y) * ss(0.15, 0.25, y) + 0.12 * ss(0.5, 0.42, y) - 0.12 * ss(0.03, 0, Math.abs(x)) * ss(0.45, 0.5, y);
  }
  const a = new THREE.BufferAttribute(out, 3); base.coats.set(name, a); return a;
}
const mats = new Map();
const shared = {};

export class Cat {
  constructor({ coat = 'brown', robe, shells = 10, scale = 1, stream = null } = {}) {
    const spec = COATS[coat]; this.spec = spec; this.coat = coat; this.stream = stream;
    this.root = new THREE.Group(); this.root.name = `cat:${coat}`;
    const s = cloneSkinned(base.scene); this.model = s; this.root.add(s);
    const st = spec.stout || 1; this.root.scale.set(scale * (0.5 + st * 0.5), scale, scale);
    const m = {}; s.traverse((o) => { if (o.isSkinnedMesh) { m[o.name] = o; o.frustumCulled = false; } if (o.isBone) (this.bones ||= {})[o.name.replace(/_\d+$/, '')] = o; });
    this.mesh = m; const B = this.bones; this.head = B.head || B['head']; 
    const robeKind = robe === undefined ? (spec.robe || (spec.gold ? 'gold' : 'guild')) : robe;
    const key = `${coat}|${stream}`;
    if (!mats.has(key)) { const pack = { solid: coatMaterial(spec, 0), shell: coatMaterial(spec, 10), eye: eyeMaterial(spec) }; for (const q of Object.values(pack)) q.userData.stream = stream; mats.set(key, pack); }
    const M = mats.get(key); this.M = M;
    const geo = new THREE.BufferGeometry(); const bg = m.Body.geometry;
    for (const k of Object.keys(bg.attributes)) geo.setAttribute(k, bg.attributes[k]); geo.setIndex(bg.index); geo.setAttribute('coat', coatAttribute(coat, spec));
    m.Body.geometry = geo; m.Body.material = M.solid; m.Body.castShadow = true;
    const ig = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(geo.attributes)) ig.setAttribute(k, geo.attributes[k]); ig.setIndex(geo.index); ig.instanceCount = shells;
    ig.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .3, 0), 1.2);
    const fur = new THREE.SkinnedMesh(ig, M.shell); fur.bind(m.Body.skeleton, m.Body.bindMatrix); fur.frustumCulled = false; m.Body.parent.add(fur); this.fur = fur; this.maxShells = 10; this.setShells(shells);
    const rk = `robe:${robeKind}|${stream}`; if (robeKind && !mats.has(rk)) { const q = robeMaterial(robeKind); q.userData.stream = stream; mats.set(rk, q); }
    if (robeKind) { m.Robe.material = mats.get(rk); m.Robe.castShadow = true; } else m.Robe.visible = false;
    // robed cats keep their coat short under the cloth
    for (const q of [M.solid, M.shell]) q.userData.u.uRobed.value = robeKind ? 1 : 0;
    m.Eyes.material = M.eye; m.Cornea.visible = false;
    const sk = `flat|${stream}`;
    if (!shared[sk]) { const mk = (o) => { const q = new THREE.MeshStandardMaterial(o); q.userData.stream = stream; q.onBeforeCompile = (x) => applyRift(x, q); return q; };
      shared[sk] = { teeth: mk({ color: '#efe6d2', roughness: .3 }), pink: mk({ color: '#a2545a', roughness: .45 }), whisk: mk({ color: '#f4efe6', roughness: .4, emissive: '#5a564e' }) }; }
    m.Teeth.material = shared[sk].teeth; m.Tongue.material = m.Mouth.material = shared[sk].pink; m.Whiskers.material = shared[sk].whisk;
    this.mixer = new THREE.AnimationMixer(s); this.actions = {}; this.cur = null; this.t = Math.random() * 20;
    this.look = null; this.lookW = 0; this.lookQ = new THREE.Quaternion(); this.blinkT = 2 + Math.random() * 5; this.talking = 0; this.pose = null; this.poseW = 0;
    this.play('Idle', 0);
  }
  setShells(n) { this.fur.visible = n > 0; this.fur.geometry.instanceCount = Math.max(1, n); this.fur.onBeforeRender = () => { this.M.shell.userData.u.uShells.value = n; }; }
  action(name) { return (this.actions[name] ||= this.mixer.clipAction(base.clips[name])); }
  play(name, fade = 0.28, { speed = 1, once = false, at = null, hold = false } = {}) {
    const a = this.action(name); a.timeScale = hold ? 0 : speed;
    if (this.cur === a) { if (at !== null) a.time = at; return a; }
    a.reset(); a.timeScale = hold ? 0 : speed; if (at !== null) a.time = at;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once;
    a.fadeIn(fade).play(); if (this.cur) this.cur.fadeOut(fade); this.cur = a; this.curName = name; return a;
  }
  lookAt(v) { this.look = v; }
  update(dt) {
    this.t += dt; this.mixer.update(dt);
    if (this.pose) this.pose(this, dt);
    this.gaze(dt);
  }
  gaze(dt) {
    const H = this.head; if (!H) return;
    const want = this.look ? 1 : 0; this.lookW += (want - this.lookW) * Math.min(1, dt * 4);
    const B = this.bones;
    if (this.look) this._last = (this._last || new THREE.Vector3()).copy(this.look.isVector3 ? this.look : this.look.getWorldPosition(_v));
    if (this.lookW > 0.01 && this._last) {
      this.root.updateMatrixWorld(true);
      H.getWorldPosition(_a); _b.copy(this._last).sub(_a);
      // rest facing of the skull in its own space, measured once
      if (!this.faceL) { const q = H.getWorldQuaternion(_q).invert(); this.faceL = null; }
      this.root.getWorldQuaternion(_q); const inv = _q2.copy(_q).invert(); _b.applyQuaternion(inv).normalize();
      let yaw = Math.atan2(_b.x, _b.z), pitch = Math.asin(THREE.MathUtils.clamp(_b.y, -1, 1));
      const over = Math.abs(yaw) > 1.9; yaw = THREE.MathUtils.clamp(yaw, -1.15, 1.15) * (over ? 0 : 1); pitch = THREE.MathUtils.clamp(pitch, -0.6, 0.75) * (over ? 0 : 1);
      this.ly = (this.ly || 0) + (yaw - (this.ly || 0)) * Math.min(1, dt * 5); this.lp = (this.lp || 0) + (pitch - (this.lp || 0)) * Math.min(1, dt * 5);
      // current head yaw/pitch in root space, then push the difference down the neck
      for (const [bone, w] of [[B.neck_01, .25], [B.neck_02, .3], [H, .45]]) {
        if (!bone) continue; _e.set(-this.lp * w * this.lookW, this.ly * w * this.lookW, 0, 'YXZ'); _q3.setFromEuler(_e);
        this.worldTurn(bone, _q3);
      }
    }
    // ears, and the jaw when talking
    const ear = Math.sin(this.t * 0.9) * 0.04 + (Math.sin(this.t * 0.37) > 0.97 ? Math.sin(this.t * 40) * 0.12 : 0);
    if (B['ear_01L'] || B['ear_01.L']) { const l = B['ear_01L'] || B['ear_01.L'], r = B['ear_01R'] || B['ear_01.R']; l.rotateY(ear); r.rotateY(-ear * .7); }
    if (this.talking > 0) { this.talking -= dt; const j = B.jaw; if (j) j.rotateX(Math.max(0, Math.sin(this.t * 13) * .5 + Math.sin(this.t * 7.3) * .5) * 0.22); }
    const pu = this.M.eye.userData.u.uPupil; if (this.pupil !== undefined) pu.value += (this.pupil - pu.value) * Math.min(1, dt * 3);
  }
  /** Rotate a bone by a rotation expressed in the cat's own space. */
  worldTurn(bone, q) {
    this.root.getWorldQuaternion(_q); bone.parent.getWorldQuaternion(_q2);
    const rel = _q4.copy(_q2).invert().multiply(_q); // root -> parent
    const relInv = _q5.copy(rel).invert();
    bone.quaternion.premultiply(rel.multiply(q).multiply(relInv)); bone.updateMatrixWorld(true);
  }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); }
}
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _e = new THREE.Euler();
