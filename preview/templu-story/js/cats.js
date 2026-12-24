// The cats. Three bodies share one look: `four` (robed, on all fours), `stand` (robed, on hind legs) and `bare`.
// The four-legged bodies are skinned to the Sphynx Cat rig by animalanimator.com (CC BY 4.0), so gait, loafing and
// grooming are real cat motion. Fur is a painted coat per character; eyes are drawn in the shader so they stay sharp.
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { clone as cloneSkinned } from '../vendor/SkeletonUtils.js';
import { applyRift } from './rift.js';

// eye = iris colour, lid = eyelid fur. `book` marks coats the books describe; the rest are ours.
export const COATS = {
  leba: { name: 'Leba Whitebelly', eye: '#9be83a', lid: '#17161a', book: true, s: .97 },
  soryn: { name: "Sory'n a' Tol", eye: '#e9a52e', lid: '#5b3c26', book: true, s: .95 },
  doye: { name: 'Doye Spottedlegs', eye: '#c9d64a', lid: '#8a5a24', book: true, s: 1 },
  chartruel: { name: "Chartru'el Duskyfur", eye: '#e88b2c', lid: '#8f929b', book: true, s: 1.03 },
  orachys: { name: "Orachys a' Tol", eye: '#e4e08a', lid: '#0e0d11', book: true, s: 1.1 },
  mokto: { name: "M'okto Spottedlegs", eye: '#eba233', lid: '#1d1916', book: true, s: 1.12, stout: 1.12 },
  firetooth: { name: "L'friari Firetooth", eye: '#9fc95a', lid: '#c9793a', book: true, s: 1.05 },
  syrass: { name: 'Senior Instructor Syrass', eye: '#39d3c4', lid: '#5e5a5c', book: true, s: 1.04, stout: .93 },
  kaelen: { name: "Senior Archivist K'aelen", eye: '#6fb8ec', lid: '#a58a70', s: .98 },
  bushymane: { name: "U'tara Bushymane", eye: '#e6cc52', lid: '#9a9ba3', book: true, s: 1.05, stout: 1.16 },
  cat: { grey: true, name: 'C.A.T.', eye: '#ffb22e', lid: '#4c443e', book: true, s: 1.02, hat: true },
  axmar: { name: 'Professor Axmar', eye: '#d9b25a', lid: '#5a4a3c', s: 1.04 }, vella: { name: 'Senior Instructor Vella', eye: '#7fc06a', lid: '#7a5c3a', s: 1 }, vindra: { name: 'Senior Magician V’indra', eye: '#f0c84a', lid: '#1c2436', s: 1 },
  perran: { name: 'Perran Whitepeet', eye: '#8fc7e8', lid: '#a08f7c', s: 1.03, stout: .9 }, lyrell: { name: 'Lyrell', eye: '#e8b93a', lid: '#7a2a12', s: .95 }, blueye: { name: 'Trag’os Blueye', eye: '#4aa3ea', lid: '#b98a82', book: true, s: 1, stout: .92 },
  sablehook: { name: 'Sablehook', eye: '#c9c7b8', lid: '#1b1b20', book: true, s: 1.05 }, goldmuzzle: { name: 'Goldmuzzle', eye: '#c98d2e', lid: '#6a4c24', book: true, s: 1.08, stout: 1.14 }, shrikewhisker: { name: 'Shrikewhisker', eye: '#d8d04a', lid: '#4a3e38', book: true, s: 1.02, stout: .88 },
  palechant: { name: 'Palechant', eye: '#69b7b0', lid: '#d8c6a2', book: true, s: .93, stout: .92 }, cloudpelt: { name: 'Cloudpelt', eye: '#86a9d8', lid: '#a4a8b4', book: true, s: 1.03, stout: 1.14 }, ataxx: { name: 'Ataxx', eye: '#b7c4cc', lid: '#3a4550', book: true, s: 1 },
  ptaxx: { name: 'P’taxx of Tol', eye: '#8ed06a', lid: '#6a6c74', book: true, s: 1.04, stout: 1.1 }, vdath: { name: 'V’dath', eye: '#e3b23c', lid: '#33425a', book: true, s: .96 }, nonose: { name: 'No-Nose', eye: '#a7cf57', lid: '#1b1b22', s: .9 }, feryn: { name: 'Fery’n', eye: '#d6a03a', lid: '#53381f', book: true, s: .96 }, lyra: { name: 'Lyra', eye: '#e0dc6a', lid: '#2a2c34', book: true, s: .97, fold: true, tail: .9 },
  hort: { name: 'Hort', eye: '#b9a04a', lid: '#8f7040', book: true, s: 1, bare: true }, cattinson: { name: 'Art Cattinson', eye: '#c6d05a', lid: '#3a3533', s: 1.06, stout: .9, bare: true }, spur: { name: 'Maidencoat Spur', eye: '#8ecb5a', lid: '#8f4a16', book: true, s: .95, stout: .92, bare: true, specs: '#c9a04a' }, tuftwallow: { name: 'Arthur Tuftwallow', eye: '#d8a848', lid: '#6f6a64', s: 1.02, bare: true, specs: '#b8bcc8' },
};
const EYES = { four: [[.0335, .5305], [-.0375, .5305], [.0128, .0092]], bare: [[.0330, .5435], [-.0365, .5435], [.0126, .0092]], stand: [[.0262, 1.0482], [-.0365, 1.0482], [.0116, .0088]] };

export const CAT_U = { uHair: { value: 1 }, uTime: { value: 0 }, uRim: { value: new THREE.Color('#d9c4ff') } };
let base = 'assets/'; const body = {}, clips = {}, tex = new Map();
const TL = new THREE.TextureLoader();
function T(url, srgb) { if (!tex.has(url)) { const t = TL.load(base + url); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; tex.set(url, t); } return tex.get(url); }
/** Coats of cats left on other floors give their graphics memory back; they return by themselves when next drawn. */
export const restCoats = (keep) => { for (const [u, t] of tex) if (u.startsWith('coats/') && !u.endsWith('-normal.webp') && !keep.some((c) => u.endsWith(`-${c}.webp`))) t.dispose(); };
export const warmCoat = (coat, form = 'four') => new Promise((ok) => { const u = coatURL(coat, form); if (tex.get(u)?.image) return ok(); TL.load(base + u, (t) => { t.flipY = false; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; if (!tex.has(u)) tex.set(u, t); ok(); }, undefined, () => ok()); });
const coatURL = (coat, form) => `coats/${form}-${coat}.webp`;

export async function loadCats(root = 'assets/', forms = ['four', 'stand', 'bare']) {
  base = root; const L = new GLTFLoader();
  await Promise.all(forms.map(async (f) => { const g = await L.loadAsync(`${base}models/${f}.glb`); body[f] = g.scene; clips[f] = {}; for (const a of g.animations) clips[f][a.name.replace(/^Cat_/, '')] = a; }));
}

function furMaterial(form, coat, stream) {
  const m = new THREE.MeshStandardMaterial({ map: T(coatURL(coat, form), true), normalMap: T(`coats/${form}-normal.webp`), roughness: .82, metalness: 0 }); m.normalScale.set(.9, .9);
  const c = COATS[coat] || COATS.leba, e = EYES[form]; m.userData.stream = stream;
  const u = m.userData.u = { uEL: { value: new THREE.Vector2(...e[0]) }, uER: { value: new THREE.Vector2(...e[1]) }, uES: { value: new THREE.Vector2(...e[2]) }, uIris: { value: new THREE.Color(c.eye) }, uLid: { value: new THREE.Color(c.lid) }, uPupil: { value: .3 }, uBlink: { value: 0 }, uGaze: { value: new THREE.Vector2() }, uGlow: { value: 0 }, uZ: { value: form === 'stand' ? .05 : .36 }, uSway: { value: 0 }, uLay: { value: 0 }, uStep: { value: 0 }, uBrow: { value: form !== 'stand' && (coat === 'leba' || coat === 'sablehook') ? 1 : 0 }, ...CAT_U };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _cloth; varying float vCl; varying vec3 vBind,vBN; uniform float uSway,uStep,uLay;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\nif(uLay>.01&&_cloth.x>.5){ /* lying down, the skirts settle round the haunches */ float lw=uLay*smoothstep(.0,-.12,position.z); vec3 dr=vec3(position.x*(1.12+.25*smoothstep(.3,.12,position.y)),max(.006,(position.y-.125)*.6),position.z*1.02+.01); transformed=mix(transformed,dr,lw); }').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCl=_cloth.x; vBind=position; vBN=normal; if(_cloth.x>.5){ float hm=smoothstep(.34,.12,position.y)*uSway; transformed.x+=sin(uStep+position.z*7.)*.014*hm+sign(position.x)*.006*hm; transformed.z-=.02*hm*(.6+.4*sin(uStep*2.+position.x*9.)); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vCl; varying vec3 vBind,vBN; uniform vec2 uEL,uER,uES,uGaze; uniform vec3 uIris,uLid,uRim; uniform float uPupil,uBlink,uGlow,uZ,uBrow,uHair;
float gEye=0.; float gSpec=0.; float gFur=.5;
float fh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float fn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z); }
/* Hairs, combed down the sides and back along the crown. They fade out before they can shimmer. */
float hairs(vec3 b, vec3 n, float k){ vec3 w=b+vec3(sin(b.y*60.)*.002,0.,sin(b.x*70.)*.002); float a=fn(w*vec3(360.,54.,360.)*k)*.62+fn(w*vec3(760.,110.,760.)*k)*.38, t=fn(w*vec3(360.,360.,54.)*k)*.62+fn(w*vec3(760.,760.,110.)*k)*.38; float px=length(fwidth(b))*360.*k; return mix(.5,mix(a,t,smoothstep(.45,.8,n.y)),smoothstep(1.6,.4,px)); }
vec3 eyePaint(vec3 col){ vec2 c=vBind.x>0.?uEL:uER; float sd=vBind.x>0.?1.:-1.; vec2 p=vBind.xy-c; p.x*=sd; p.y-=p.x*.16; vec2 q=p/uES;
  float alm=length(vec2(q.x,q.y*(1.+.28*q.x*q.x))); if(vBind.z<uZ||alm>1.32) return col;
  float in_=smoothstep(1.03,.93,alm); vec2 g=q-vec2(uGaze.x*sd,uGaze.y)*.22; g.x*=uES.x/uES.y; float r=length(g);
  vec3 ir=uIris*(.55+.75*smoothstep(1.15,.2,r)); ir=mix(ir,uIris*vec3(.45,.4,.25),smoothstep(.78,1.18,r)); float an=atan(g.y,g.x); ir*=.86+.2*sin(an*23.+sin(an*7.)*2.)*smoothstep(.15,.6,r); ir+=uIris*.35*smoothstep(-.2,-.9,g.y)*smoothstep(1.1,.5,r);
  float w=mix(.10,.62,uPupil); float pu=smoothstep(1.05,.92,length(vec2(g.x/w,g.y/mix(.9,.8,uPupil)))); ir=mix(ir,vec3(.012,.01,.014),pu);
  ir*=1.-.55*smoothstep(.1,.95,q.y); gSpec=smoothstep(.2,.1,length(g-vec2(-.26,.34)))+.5*smoothstep(.12,.05,length(g-vec2(.3,-.28)));
  float lid=smoothstep(.03,-.03,q.y-(1.05-2.15*uBlink)); vec3 e=mix(uLid*(.9+.5*q.y*.3),ir,lid); gSpec*=lid; gEye=in_*lid; e+=vec3(1.)*gSpec*.9;
  vec3 o=mix(col*mix(1.,.16,smoothstep(1.32,1.02,alm)),e,in_); return o; }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nif(vCl<.5){ if(uHair>.5) gFur=hairs(vBind,normalize(vBN),uZ<.1?1.:.62); float lum=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb*=mix(1.,.42+gFur*1.16,(uZ<.1?.8:.4)*mix(.45,1.,smoothstep(.02,.16,lum))); diffuseColor.rgb+=vec3(.014,.011,.017)*(.35+smoothstep(.3,.9,gFur))*smoothstep(.12,.0,lum); }\nelse diffuseColor.rgb*=1.-.62*smoothstep(.35,.75,-normalize(vBN).y); // the underside of a robe is in its own shade\nif(uBrow>.5&&vBind.z>uZ-.06){ vec2 c=vBind.x>0.?uEL:uER, q=(vBind.xy-c)/uES; q.x*=vBind.x>0.?1.:-1.; float bw=smoothstep(-1.5,-1.1,q.x)*smoothstep(1.35,1.7,q.y)*smoothstep(4.6,4.,q.y); diffuseColor.rgb*=1.-.72*bw*smoothstep(.05,.3,diffuseColor.g); }\ndiffuseColor.rgb=eyePaint(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.74,vCl),.09,gEye);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float fk=(1.-gEye)*(1.-vCl)*.8; material.specularColor*=1.-fk; material.specularF90*=1.-fk; } // fur scatters; it does not shine like plastic')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(gEye>.0) normal=normalize(mix(normal,normalize(vNormal),gEye));\nif(vCl>.5&&uZ>.1){ /* the four-legged robe hangs in soft folds from the spine */  float dn=smoothstep(.44,.2,vBind.y), wv=fn(vec3(vBind.z*9.,vBind.y*5.,sign(vBind.x)*3.))*2.6; float hh=(sin(vBind.z*62.+wv*2.2+vBind.y*9.)*.007+sin(vBind.z*27.-wv*2.)*.009)*(.12+.88*dn);  vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px); float de=dot(px,r1); normal=normalize(abs(de)*normal-sign(de)*(dFdx(hh)*r1+dFdy(hh)*r2)); }')
      .replace('#include <opaque_fragment>', `float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
float hi=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),dye=smoothstep(.12,.4,(hi-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)))/max(hi,.001)); // undyed wool does not catch the purple
vec3 tint=mix(diffuseColor.rgb*1.2+.05,diffuseColor.rgb*2.6+vec3(.05,.015,.09)*dye,vCl);
outgoingLight+=tint*mix(uRim,mix(vec3(.72,.68,.62),uRim,dye),vCl)*fr*(vCl>.5?.55:.45+gFur*.3)*(1.-gEye); outgoingLight+=uIris*gEye*(.16+uGlow);
#include <opaque_fragment>`);
    applyRift(s, m);
  };
  m.customProgramCacheKey = () => `cat${stream ? 'R' : ''}`; return m;
}

const S = (x) => Math.sin(x), I = new THREE.Quaternion();
/** What a standing cat does with its forelegs. Every bone rests at identity, so angles are in cat space. */
const STANCE = {
  // three ways to stand about: paws folded at the waist, one paw on the sash, or weight on one hip
  rest: (t, v = 0) => { const b = S(t * 1.1) * .02, sh = S(t * .37) * .5 + .5; return v === 0 ? { aL: [-.2 + b, 0, -.2], aR: [-.24 + b, 0, .2], fL: [-1.05 - b, 0, -.95], fR: [-1.15 + b, 0, .9], sp: [0, 0, S(t * .3) * .02] } : v === 1 ? { aL: [.02 + b, 0, -.16], aR: [-.42 + b, 0, .22], fL: [-.38, 0, -.2], fR: [-1.6 + sh * .1, 0, 1.0], hL: [-.1, 0, 0], sp: [0, .05, .03] } : { aL: [-.12 + b, 0, -.3], aR: [.1 + b, 0, .12], fL: [-.95 + sh * .08, 0, -.8], fR: [-.34 - sh * .1, 0, .16], sp: [0, -.06, -.04] }; },
  talk: (t, v = 0) => { const L = { aL: [-.24 + S(t * 1.3) * .08, 0, -.2], fL: [-1.0 + S(t * 1.7) * .16, 0, -.55 + S(t * 1.1) * .2] }, g = S(t * .8 + v * 2) * .5 + .5; return { ...L, aR: [-.5 + S(t * 2.3) * .16 - g * .25, 0, .02 - g * .16], fR: [-1.2 + S(t * 3.1) * .26, 0, .1 + S(t * 2.1) * .3], hR: [-.3 + S(t * 4) * .25, 0, 0], hL: [-.2, 0, 0], sp: [.03, S(t * 1.2) * .07, S(t * .9) * .025] }; },
  cast: (t) => ({ aL: [-1.15 + S(t * 2) * .2, 0, .1 + S(t * 1.4) * .16], aR: [-1.15 + S(t * 2 + 1.4) * .2, 0, -.1 - S(t * 1.4 + .8) * .16], fL: [-.45 + S(t * 2.6) * .22, 0, -.35], fR: [-.45 + S(t * 2.6 + 1) * .22, 0, .35], hL: [-.4, 0, 0], hR: [-.4, 0, 0], sp: [-.05, S(t * .9) * .08, 0] }),
  read: (t) => ({ aL: [-.42, 0, -.18], aR: [-.42, 0, .18], fL: [-1.12 + S(t * .6) * .03, 0, -.5], fR: [-1.12 + S(t * .6 + 2) * .04, 0, .5], he: [.32 + S(t * .3) * .05, S(t * .45) * .16, 0] }),
  bow: () => ({ aL: [-.5, 0, -.3], aR: [-.5, 0, .3], fL: [-1, 0, -.6], fR: [-1, 0, .6], sp: [.32, 0, 0], he: [.3, 0, 0] }),
  point: (t) => ({ aL: [0, 0, -.2], aR: [-1.35 + S(t) * .03, 0, .05], fL: [-.3, 0, -.1], fR: [-.12, 0, .05] }),
  arms: () => ({ aL: [-.35, 0, -.3], aR: [-.35, 0, .3], fL: [-1.35, 0, -.95], fR: [-1.35, 0, .95] }),
};
/** Where each length of the tail points when a cat is lying down: off the rump, then forward along the floor. */
const LAID = [[.1, -.5, -.9], [.45, -1, -.6], [.9, -1, -.3], [1, -.8, .1], [.9, -.45, .6], [.5, -.1, 1], [.1, 0, 1], [-.15, 0, 1]];
/** Walking or waiting, a cat among friends carries the tail straight up with a crook at the tip. */
const FLAG = [[0, .12, -1], [.04, .5, -.86], [.1, .8, -.6], [.16, .95, -.3], [.16, 1, -.06], [.1, 1, .1], [-.1, .9, .3], [-.5, .5, .5]];
const SLOT = { aL: 'LeftArm', aR: 'RightArm', fL: 'LeftForeArm', fR: 'RightForeArm', hL: 'LeftHand', hR: 'RightHand', sp: 'Spine02', he: 'Head' };

class Body {
  constructor(cat, form) {
    this.form = form; this.model = cloneSkinned(body[form]); this.model.traverse((o) => { if (o.isSkinnedMesh) { this.mesh = o; } if (o.isBone) (this.bones ||= {})[o.name.replace(/_\d+$/, '')] = o; });
    // three strips dots from names: thigh.L_86 arrives as thighL
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.material = furMaterial(form, cat.coat, cat.stream); this.u = this.mesh.material.userData.u;
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {}; this.cur = null; this.head = this.bones.head || this.bones.Head;
    this.neck = form === 'stand' ? [[this.bones.neck, .35], [this.head, .65]] : [[this.bones.neck_01, .25], [this.bones.neck_02, .3], [this.head, .45]];
  }
  // the mixer skips bones whose clip value has not changed, so our own turns are undone by hand each frame
  keep() { this.clean ||= Object.values(this.bones).map((o) => [o, new THREE.Quaternion()]); for (const [o, q] of this.clean) q.copy(o.quaternion); }
  /** No joint turns faster than a cat could turn it: when three clips cross, a paw may not flick through itself. */
  ease(dt) { const top = Math.max(.12, dt * 46); for (const c of this.clean) { const [o, , last] = c; if (!last) { c[2] = o.quaternion.clone(); continue; } const a = last.angleTo(o.quaternion); if (a > top && dt < .2) o.quaternion.copy(last.rotateTowards(o.quaternion, top)); else last.copy(o.quaternion); } }
  unpose() { if (this.clean) for (const [o, q] of this.clean) o.quaternion.copy(q); }
  play(name, fade, { speed = 1, once = false, at = null, hold = false, phase = null } = {}) {
    const clip = clips[this.form][name]; if (!clip) return null; const a = (this.actions[name] ||= this.mixer.clipAction(clip));
    if (this.cur === a) { a.timeScale = hold ? 0 : speed; if (at !== null && (once || hold)) a.time = at; if (once && !a.isRunning()) { a.reset(); a.play(); } return a; }
    a.reset(); a.timeScale = hold ? 0 : speed; if (at !== null) a.time = at; else if (phase !== null) a.time = phase * clip.duration; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.fadeIn(fade).play(); this.cur?.fadeOut(fade); this.cur = a; return a;
  }
}

export class Cat {
  constructor({ coat = 'leba', form = 'four', scale = 1, stream = null } = {}) {
    this.coat = COATS[coat] ? coat : 'leba'; this.spec = COATS[this.coat]; this.stream = stream; this.root = new THREE.Group(); this.root.name = `cat:${coat}`; const k = scale * this.spec.s, st = this.spec.stout || 1; this.k = k; this.root.scale.set(k * st, k, k * (1 + (st - 1) * .5));
    this.B = {}; this.t = Math.random() * 20; this.look = null; this.lookW = 0; this.ly = this.lp = 0; this.blinkT = 1 + Math.random() * 4; this.blink = 0; this.talking = 0; this.pupil = .3; this.stance = 'rest'; this.w = {}; this.walk = 0; this.wph = 0; this.setForm(form);
    this.play(form === 'stand' ? 'Stand' : 'Idle', 0);
  }
  get bones() { return this.b.bones; } get head() { return this.b.head; } get upright() { return this.form === 'stand'; }
  setForm(f) {
    if (this.form === f) return; this.form = f; if (this.b) this.b.model.visible = false; this.b = this.B[f] ||= new Body(this, f); if (!this.b.model.parent) this.root.add(this.b.model); this.b.model.visible = true;
    if (f === 'stand') { this.b.play('Walk', 0, { hold: true, at: 0 }); if (this.spec.hat && !this.hat) this.hat = hat(this.head); }
    if (this.spec.specs && f === 'bare' && !this.specs) this.specs = spectacles(this.b, this.spec.specs); this.curName = null; if (f !== 'stand') this.play('Idle', 0);
  }
  /** four: Idle Walk Trot Gallop_Run Stalk_Hunt Leap_Jump Loaf Lick_Paw Sit Hiss_Defensive Pounce_Attack Climb_Tree. stand: Stand. */
  play(name, fade = .28, o = {}) {
    if (this.form === 'stand') return null;
    if (name === 'Sit') { o = { hold: true, at: .12 }; name = 'Lick_Paw'; if (this.curName === 'Sit') return this.b.cur; this.curName = 'Sit'; }
    else { if (this.curName === 'Sit' && name === 'Lick_Paw') { this.curName = name; this.b.cur.timeScale = o.speed || 1; return this.b.cur; } this.curName = name; }
    return this.b.play(name, fade, o);
  }
  lookAt(v) { this.look = v; }
  update(dt) {
    this.t += dt; const b = this.b; b.unpose(); b.mixer.update(dt); b.keep(); if (!this.upright) b.ease(dt); if (this.upright) this.standing(dt); else this.tail(dt); this.gaze(dt);
    if ((this.blinkT -= dt) < 0) { this.blinkT = 1.6 + Math.random() * 5; this.blink = this.sleepy ? 0 : 1; }
    this.blink = Math.max(0, this.blink - dt * 5); const lid = this.asleep ? 1 : S(Math.min(1, this.blink) * Math.PI); b.u.uBlink.value += ((this.asleep ? 1 : Math.max(lid, this.sleepy ? .55 : 0)) - b.u.uBlink.value) * Math.min(1, dt * 22);
    b.u.uPupil.value += (this.pupil - b.u.uPupil.value) * Math.min(1, dt * 4);
  }
  standing(dt) {
    const B = this.bones, t = this.t, k = Math.min(1, dt * 5), wk = Math.min(1, this.walk / .7), a = this.b.cur; if (a) a.time = (a.time + dt * this.walk * 1.35) % a.getClip().duration;
    for (const n of ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) B[n]?.quaternion.slerp(I, 1 - wk * .62);
    for (const n of ['Hips', 'Spine', 'Spine01', 'Spine02', 'LeftShoulder', 'RightShoulder', 'neck', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand']) B[n]?.quaternion.slerp(I, /Arm/.test(n) ? 1 : 1 - wk * .4);
    const st = this.talking > 0 && this.stance === 'rest' ? 'talk' : this.stance, tgt = STANCE[st](t, this.pose3 ??= [...this.coat].reduce((a, c) => a + c.charCodeAt(0), 0) % 3);
    for (const s in SLOT) { const g = tgt[s] || [0, 0, 0], c = (this.w[s] ||= [0, 0, 0]); for (let i = 0; i < 3; i++) c[i] += (g[i] - c[i]) * k; const sw = wk * S((a?.time || 0) / 1.0667 * 6.283 + (s === 'aL' ? 0 : 3.14)) * .22 * (s[0] === 'a' && (s === 'aL' || s === 'aR') ? 1 : 0); _q.setFromEuler(_e.set(c[0] + sw, c[1], c[2])); B[SLOT[s]].quaternion.premultiply(_q); }
    const br = S(t * 1.6) * .012; _q.setFromEuler(_e.set(br, 0, S(t * .5) * .012)); B.Spine01.quaternion.premultiply(_q);
    B.Tail1.rotation.set(S(t * .8) * .08 - .1, S(t * 1.1) * .28, 0); B.Tail2.rotation.set(-.15, S(t * 1.1 - .9) * .5, 0);
  }
  /** The clips leave the tail stiff. Laid round the haunch at rest, and alive to the tip on the move. */
  tail(dt) {
    const b0 = this.b.u, T = this.b.tail ||= [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => this.bones[`tail_0${i}`]).filter(Boolean); if (T.length < 9) return;
    if (!this.b.tapered) { this.b.tapered = true; const k = this.spec.tail || 1; T[0].scale.setScalar(.82); for (let i = 3; i < 9; i++) T[i].scale.setScalar(i === 8 ? .7 : .92); if (k !== 1) for (let i = 2; i < 9; i++) T[i].scale.multiplyScalar(k); }
    const down = /Loaf/.test(this.curName) ? 1 : 0; this.lay = (this.lay || 0) + (down - (this.lay || 0)) * Math.min(1, dt * 5); b0.uLay.value = this.lay; const t = this.t, still = /Idle|Loaf/.test(this.curName), U = b0.uSway, go = /Walk|Trot|Gallop/.test(this.curName) ? (/Walk/.test(this.curName) ? .55 : 1) : 0; U.value += (go - U.value) * Math.min(1, dt * 5); b0.uStep.value += dt * (go > .6 ? 13 : 8); const up = /Idle|Walk|Trot/.test(this.curName) ? 1 : 0; this.flag = (this.flag || 0) + (up - (this.flag || 0)) * Math.min(1, dt * 4);
    this.root.updateMatrixWorld(true); this.root.getWorldQuaternion(_q6).invert();
    if (this.lay < .98 && this.curName !== 'Sit' && this.curName !== 'Lick_Paw') for (let i = 1; i < 8; i++) { const w = (1 - this.lay) * (1 - this.flag) * (i / 8); this.worldTurn(T[i], _q3.setFromEuler(_e.set(w * (.2 + S(t * .7 + i * .4) * .06), w * S(t * (still ? 1.1 : 2.4) - i * .55) * (still ? .3 : .16), 0))); }
    if (this.flag > .02) for (let i = 0; i < 8; i++) { T[i].getWorldPosition(_a); T[i + 1].getWorldPosition(_b).sub(_a).applyQuaternion(_q6).normalize(); const L = FLAG[i]; _v.set(L[0] + S(t * (still ? 1.1 : 2.6) - i * .5) * (still ? .1 : .13) * (i / 3), L[1], L[2]); this.worldTurn(T[i], _q3.setFromUnitVectors(_b, _v.normalize()).slerp(I, 1 - this.flag)); }
    if (this.lay > .02) for (let i = 0; i < 8; i++) { T[i].getWorldPosition(_a); T[i + 1].getWorldPosition(_b).sub(_a).applyQuaternion(_q6).normalize(); const L = LAID[i]; _v.set(L[0], L[1], L[2]); if (i > 5) _v.y += .25 * Math.max(0, S(t * .8)) * (i - 5); this.worldTurn(T[i], _q3.setFromUnitVectors(_b, _v.normalize()).slerp(I, 1 - this.lay)); }
  }
  gaze(dt) {
    const b = this.b, H = b.head; this.lookW += ((this.look ? 1 : 0) - this.lookW) * Math.min(1, dt * 4);
    if (this.look) this._last = (this._last || new THREE.Vector3()).copy(this.look.isVector3 ? this.look : this.look.getWorldPosition(_v));
    if (this.lookW > .01 && this._last) {
      this.root.updateMatrixWorld(true); H.getWorldPosition(_a); _b.copy(this._last).sub(_a); this.root.getWorldQuaternion(_q); _b.applyQuaternion(_q2.copy(_q).invert()).normalize();
      let yaw = Math.atan2(_b.x, _b.z), pitch = Math.asin(THREE.MathUtils.clamp(_b.y, -1, 1)); const over = Math.abs(yaw) > 2; yaw = over ? 0 : THREE.MathUtils.clamp(yaw, -1.1, 1.1); pitch = over ? 0 : THREE.MathUtils.clamp(pitch, -.5, .7);
      this.ly += (yaw - this.ly) * Math.min(1, dt * 5); this.lp += (pitch - this.lp) * Math.min(1, dt * 5); b.u.uGaze.value.set(THREE.MathUtils.clamp((yaw - this.ly) * 1.4, -.8, .8), THREE.MathUtils.clamp((pitch - this.lp) * 1.4, -.6, .6));
      for (const [bone, w] of b.neck) if (bone) { _q3.setFromEuler(_e.set(-this.lp * w * this.lookW, this.ly * w * this.lookW, 0, 'YXZ')); this.worldTurn(bone, _q3); } _e.order = 'XYZ';
    }
    if (this.talking > 0) { this.talking -= dt; _q3.setFromEuler(_e.set(S(this.t * 9) * .035 + S(this.t * 5.3) * .03, S(this.t * 2.2) * .04, S(this.t * 3.1) * .03)); this.root.updateMatrixWorld(true); this.worldTurn(H, _q3); }
    const el = this.bones.ear_01L, er = this.bones.ear_01R; if (el) { const f = S(this.t * .9) * .05 + (S(this.t * .37) > .97 ? S(this.t * 40) * .14 : 0); el.rotateY(f); er.rotateY(-f * .7); if (this.spec.fold) { this.root.updateMatrixWorld(true); for (const [e, f2, d] of [[el, this.bones.ear_02L, 1], [er, this.bones.ear_02R, -1]]) { e.scale.setScalar(.82); this.worldTurn(e, _q3.setFromEuler(_e.set(.45, 0, -.2 * d))); this.worldTurn(f2, _q3.setFromEuler(_e.set(.9, 0, 0))); } } }
  }
  /** Rotate a bone by a rotation expressed in the cat's own space. */
  worldTurn(bone, q) { this.root.getWorldQuaternion(_q); bone.parent.getWorldQuaternion(_q2); const rel = _q4.copy(_q2).invert().multiply(_q), inv = _q5.copy(rel).invert(); bone.quaternion.premultiply(rel.multiply(q).multiply(inv)); bone.updateMatrixWorld(true); }
  headPos(v) { return this.head.getWorldPosition(v); }
  dispose() { for (const f in this.B) { this.B[f].mixer.stopAllAction(); this.B[f].mesh.material.dispose(); this.B[f].mesh.skeleton.dispose(); } this.root.removeFromParent(); }
}
/** Round wire spectacles, set on the bridge of the nose wherever the head goes. */
function spectacles(b, col) {
  const [L, R] = EYES.bare, P = b.mesh.geometry.attributes.position, zAt = (x, y) => { let z = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - x) < .008 && Math.abs(P.getY(i) - y) < .008) z = Math.max(z, P.getZ(i)); return z; }, z = Math.max(zAt(...L), zAt(...R)) + .009;
  const m = new THREE.MeshStandardMaterial({ color: col, metalness: .9, roughness: .3 }), glass = new THREE.MeshStandardMaterial({ color: '#dfeaff', transparent: true, opacity: .14, roughness: .05, metalness: .2, depthWrite: false }), g = new THREE.Group(), r = .0225, mid = (L[0] + R[0]) / 2;
  for (const [x, y] of [L, R]) { const s = Math.sign(x - mid), rim = new THREE.Mesh(new THREE.TorusGeometry(r, .0017, 8, 30), m), pane = new THREE.Mesh(new THREE.CircleGeometry(r, 24), glass); rim.position.set(x - mid + s * .002, y - L[1] - .001, 0); pane.position.copy(rim.position); rim.rotation.y = pane.rotation.y = s * .32; const arm = new THREE.Mesh(new THREE.CylinderGeometry(.0013, .0013, .07, 6), m); arm.rotation.x = Math.PI / 2; arm.position.set(rim.position.x + s * r * .95, .004, -.042); g.add(rim, pane, arm); }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(.012, .0017, 8, 14, Math.PI), m); bridge.position.set(0, .001, .004); g.add(bridge); const sk = b.mesh.skeleton, i = sk.bones.indexOf(b.head); g.applyMatrix4(new THREE.Matrix4().makeTranslation(mid, L[1], z).premultiply(sk.boneInverses[i])); b.head.add(g); return g;
}
/** C.A.T.'s battered leather traveler's hat, pierced for the ears. */
function hat(head) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#4b2f1e', roughness: .86, side: THREE.DoubleSide }), band = new THREE.MeshStandardMaterial({ color: '#2c1a10', roughness: .6 });
  const brim = new THREE.LatheGeometry([[.052, .012], [.085, .004], [.108, -.004], [.126, .002], [.127, .006]].map(([x, y]) => new THREE.Vector2(x, y)), 36), p = brim.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) - Math.max(0, r - .07) * .12 * Math.abs(Math.sin(a)) + Math.max(0, r - .08) * .3 * Math.cos(a) ** 2); } brim.computeVertexNormals();
  const crown = new THREE.LatheGeometry([[.056, 0], [.056, .03], [.05, .062], [.036, .076], [.018, .07], [0, .066]].map(([x, y]) => new THREE.Vector2(x, y)), 28); const bd = new THREE.CylinderGeometry(.058, .058, .014, 28, 1, true); bd.translate(0, .012, 0); g.add(new THREE.Mesh(brim, m), new THREE.Mesh(crown, m), new THREE.Mesh(bd, band)); g.traverse((o) => { o.castShadow = true; }); g.position.set(-.004, .112, .004); g.rotation.set(-.12, .3, .07); head.add(g); return g;
}

/** Freeze the bare cat in a pose and thin it out: statues and stone Guardians. */
export function bakeStatue(clip, t, cell = .011, paw = null) { // paw: [clip, time, bones] borrows one leg from another pose
  const m = cloneSkinned(body.bare); let me; m.traverse((o) => { if (o.isSkinnedMesh) me = o; }); const mx = new THREE.AnimationMixer(m); mx.clipAction(clips.bare[clip]).play(); mx.setTime(t); if (paw) { const q = []; m.traverse((o) => { if (o.isBone && !paw[2].test(o.name)) q.push([o, o.quaternion.clone(), o.position.clone()]); }); mx.stopAllAction(); mx.clipAction(clips.bare[paw[0]]).play(); mx.setTime(paw[1]); for (const [o, r, p] of q) { o.quaternion.copy(r); o.position.copy(p); } } m.updateMatrixWorld(true); me.skeleton.update();
  const at = {}; m.traverse((o) => { if (/^(eyeL|eyeR|head)_/.test(o.name)) at[o.name.split('_')[0]] = o.getWorldPosition(new THREE.Vector3()); });
  const g = me.geometry, n = g.attributes.position.count, key = new Map(), sum = [], id = new Int32Array(n), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { me.getVertexPosition(i, v); const k = `${Math.round(v.x / cell)},${Math.round(v.y / cell)},${Math.round(v.z / cell)}`; let j = key.get(k); if (j === undefined) { j = sum.length; key.set(k, j); sum.push([0, 0, 0, 0]); } const s = sum[j]; s[0] += v.x; s[1] += v.y; s[2] += v.z; s[3]++; id[i] = j; }
  const pos = new Float32Array(sum.length * 3); let lo = 9; sum.forEach((s, i) => { pos[i * 3] = s[0] / s[3]; pos[i * 3 + 1] = s[1] / s[3]; pos[i * 3 + 2] = s[2] / s[3]; lo = Math.min(lo, pos[i * 3 + 1]); }); for (let i = 1; i < pos.length; i += 3) pos[i] -= lo;
  const ix = [], seen = new Set(), a = g.index.array; for (let i = 0; i < a.length; i += 3) { const x = id[a[i]], y = id[a[i + 1]], z = id[a[i + 2]]; if (x === y || y === z || x === z) continue; const k = [x, y, z].sort((p, q) => p - q).join(); if (seen.has(k)) continue; seen.add(k); ix.push(x, y, z); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setIndex(ix); for (const k in at) at[k].y -= lo; o.userData.at = at; o.computeVertexNormals(); return o;
}
/** A stone Guardian's eyes: one wide open and burning, one shut. In the statue's own space. */
export function guardEyes(at) {
  const f = at.eyeL.clone().add(at.eyeR).multiplyScalar(.5).sub(at.head).setY(0).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), f), out = [], put = (g, c, p, d, sx, sy, sz) => { g.scale(sx, sy, sz); g.applyQuaternion(q); g.translate(p.x + f.x * d, p.y, p.z + f.z * d); const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); out.push(g.toNonIndexed()); };
  const mid = at.eyeL.clone().add(at.eyeR).multiplyScalar(.5), L = mid.clone().lerp(at.eyeL, .74), R = mid.clone().lerp(at.eyeR, .74); L.y -= .0125; R.y -= .0125;
  put(new THREE.SphereGeometry(.0155, 20, 14), '#ffb020', L, .007, 1.05, .92, 1); put(new THREE.SphereGeometry(.0155, 14, 12), '#1a0626', L, .0128, .2, .82, .72); put(new THREE.TorusGeometry(.012, .0011, 6, 16, Math.PI).rotateZ(Math.PI), '#3a1668', R, .0145, 1, .45, 1);
  const n = out.reduce((a, g) => a + g.attributes.position.count, 0), o = new THREE.BufferGeometry(); for (const [k, c] of [['position', 3], ['color', 3]]) { const a = new Float32Array(n * c); let i = 0; for (const g of out) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, c)); } return o;
}
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _q6 = new THREE.Quaternion(), _e = new THREE.Euler();
