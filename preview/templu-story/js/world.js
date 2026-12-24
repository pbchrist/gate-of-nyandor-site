// One floor at a time: builds it, lights it, and answers "can I stand there?".
import * as THREE from '../vendor/three.module.js';
import { EffectComposer } from '../vendor/post/EffectComposer.js';
import { RenderPass } from '../vendor/post/RenderPass.js';
import { UnrealBloomPass } from '../vendor/post/UnrealBloomPass.js';
import { OutputPass } from '../vendor/post/OutputPass.js';
import { Builder, cut, AMETHYST, GLOW, pending, tex } from './kit.js';
import { FLOORS } from './floors.js';
import { bakeStatue, guardEyes, CAT_U } from './cats.js';
import { RIFT } from './rift.js';

export const QUALITY = { min: { px: .7, lights: 2, shadow: 0, bloom: false }, low: { px: 1, lights: 4, shadow: 0, bloom: false }, mid: { px: 1.5, lights: 6, shadow: 1024, bloom: false }, high: { px: 2, lights: 8, shadow: 2048, bloom: true } };
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

export class World {
  constructor(canvas, quality = 'mid') {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .22, 240);
    this.hemi = new THREE.HemisphereLight(); this.key = new THREE.DirectionalLight(); this.scene.add(this.hemi, this.key, this.key.target);
    const c = this.key.shadow.camera; c.left = c.bottom = -8; c.right = c.top = 8; c.near = 1; c.far = 26; this.key.shadow.bias = -.0004; this.key.shadow.normalBias = .03;
    this.pool = []; this.env(); this.setQuality(quality); this.floor = null; this.dyn = []; this.t = 0;
  }
  env() { // a small painted room, so gold has something to shine with
    const s = new THREE.Scene(), add = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
    s.background = new THREE.Color('#4a3370'); add('#8a68c8', 1, 0, 9, 0, 20, .2, 20); add('#4a3038', 1, 0, -5, 0, 20, .2, 20); for (const [x, z] of [[-7, -4], [7, 4], [4, -8], [-5, 7]]) add('#ffc070', 9, x, 3, z, 1.6, 2.6, 1.6); add('#c8a0ff', 5, 0, 5, -9, 4, 5, .3); add('#c8a0ff', 4, 9, 4, -1, .3, 5, 3);
    const p = new THREE.PMREMGenerator(this.r); this.scene.environment = p.fromScene(s, .03).texture; p.dispose();
  }
  setQuality(q) {
    this.q = q; const Q = QUALITY[q]; CAT_U.uHair.value = q === 'min' ? 0 : 1; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, Q.px)); this.r.shadowMap.enabled = !!Q.shadow; this.key.castShadow = !!Q.shadow; if (Q.shadow) { this.key.shadow.mapSize.set(Q.shadow, Q.shadow); this.key.shadow.map?.dispose(); this.key.shadow.map = null; }
    for (const p of this.pool) this.scene.remove(p.l); this.pool = Array.from({ length: Q.lights }, () => { const l = new THREE.PointLight('#fff', 0, 9, 1.6); this.scene.add(l); return { l, src: null, k: 0 }; });
    this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    this.comp = null; if (Q.bloom) { const s = this.r.getSize(new THREE.Vector2()), rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(this.r, rt); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), .32, .7, .88); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); }
    if (this.w) this.resize(this.w, this.h);
  }
  resize(w, h) { this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.comp?.setPixelRatio(this.r.getPixelRatio()); this.comp?.setSize(w, h); GLOW.uPx.value = h * this.r.getPixelRatio() / (2 * Math.tan(this.cam.fov * Math.PI / 360)); }
  statues() {
    if (this.sg) return this.sg; const m = (o) => new THREE.MeshStandardMaterial({ roughness: .42, metalness: .35, envMapIntensity: 1.2, ...o });
    const up = bakeStatue('Lick_Paw', .12, .0035, ['Lick_Paw', 1.35, /^(scapula|upperarm|forearm|hand|f_digit\w*|jnt_(wrist|elbow|shoulder))R?.*R_/]); const gem = m({ roughness: .26, metalness: .08, emissive: '#2c1458', emissiveIntensity: .5, envMapIntensity: 1.5 }); gem.onBeforeCompile = (s) => { // the same amethyst as the walls: clouded, cracked, and lit a little from within
      s.uniforms.uT = AMETHYST.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position*8.6;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vG; uniform float uT; float gh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float gn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z); }`).replace('#include <color_fragment>', `#include <color_fragment>
float g1=gn(vG*.9), g2=gn(vG*2.3+g1*2.), g3=gn(vG*vec3(9.,2.4,9.)); float ck=smoothstep(.93,1.,1.-abs(gn(vG*1.15+7.)*2.-1.))+.6*smoothstep(.95,1.,1.-abs(gn(vG*2.6+3.)*2.-1.)); diffuseColor.rgb*=mix(vec3(.42,.3,.62),vec3(1.18,1.05,1.2),g1*.55+g2*.45)*(.82+.3*g3);`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=.4+g2*1.3; totalEmissiveRadiance+=vec3(.42,.2,.8)*ck*(.5+.2*sin(uT*.8+vG.y*.6));'); };
    return this.sg = { eyes: { geometry: guardEyes(up.userData.at), material: new THREE.MeshBasicMaterial({ vertexColors: true }) }, sit: { geometry: bakeStatue('Lick_Paw', .12, .012), material: m({}) }, raise: { geometry: up, material: gem } };
  }
  async load(id) {
    this.unload(); const F = this.F = FLOORS[id], B = this.B = new Builder(hash(id)); F.build(B); this.floor = B.build(this.statues()); this.scene.add(this.floor);
    this.lights = B.lights.map((l) => ({ ...l, k: 0 })); this.boxes = B.boxes; this.rooms = F.bounds || B.rooms; this.spots = Object.fromEntries(Object.entries(B.spots).map(([k, s]) => [k, { x: s.p.x, y: s.p.y, z: s.p.z, ry: s.ry || 0 }])); this.doorMesh = this.floor.getObjectByName('door'); for (const p of this.pool) { p.src = null; p.k = 0; p.l.intensity = 0; }
    const m = F.mood; cut(m.cut, m.pave); this.hemi.color.set(m.hemi[0]); this.hemi.groundColor.set(m.hemi[1]); this.hemi.intensity = m.hemi[2]; this.key.color.set(m.key[0]); this.key.intensity = m.key[1]; this.keyDir = new THREE.Vector3(...m.key[2]).normalize(); this.scene.fog = new THREE.FogExp2(m.fog[0], m.fog[1]); this.scene.background = new THREE.Color(m.fog[0]); this.r.toneMappingExposure = m.exp || 1.1; if (m.sky || F.view) this.sky(m.sky || F.view);
    await Promise.all(pending.splice(0)); return B;
  }
  unload() { if (!this.floor) return; this.scene.remove(this.floor); this.floor.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); this.skyM?.removeFromParent(); this.skyM = null; this.floor = null; }
  sky(kind) {
    const night = kind === 'night', t = tex('./assets/art/pano-faelspire-360.webp'); const m = this.skyM = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: t }, uN: { value: night ? 1 : 0 }, uT: AMETHYST.uT },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D map; uniform float uN,uT; varying vec3 vD; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
void main(){ vec3 d=normalize(vD); vec2 uv=vec2(atan(d.z,d.x)/6.28318+.5,asin(d.y)/3.14159+.5); { vec2 q=(uv-vec2(.6562,.640))*vec2(2.,1.); float k=smoothstep(.034,.02,length(q)); uv.x+=k*.03*(q.x<0.?-1.:1.); } vec3 c=textureLod(map,uv,0.).rgb; c=pow(c,vec3(1.)); if(uN>.5){ c=mix(c*vec3(.5,.45,.85),c,.35); }
else { float hz=exp(-max(d.y,0.)*3.2); c=c*1.15+mix(vec3(.10,.07,.26),vec3(.62,.27,.24),hz)*.62*smoothstep(-.12,.06,d.y); }
for(int i=0;i<3;i++){ vec3 sd=normalize(i==0?vec3(.62,.30,-.72):i==1?vec3(.80,.21,-.56):vec3(.50,.17,-.85)); vec3 sc=i==0?vec3(1.,.40,.06):i==1?vec3(.93,.24,.30):vec3(.50,.58,1.); float a=acos(clamp(dot(d,sd),-1.,1.)), z=i==0?.062:i==1?.040:.027; if(uN<.5){ float in_=smoothstep(z,z*.93,a), r=clamp(a/z,0.,1.); c+=sc*exp(-a*8.)*.30*(1.-in_); c=mix(c,mix(mix(sc,vec3(1.,.95,.82),i==0?.16:.3),sc*.86,r*r),in_); } }
vec3 g=floor(d*150.); float s=step(.9975,h(g))*smoothstep(.12,.5,d.y); c+=s*(.5+.5*sin(uT*2.+h(g+1.)*40.))*vec3(1.,.93,.82)*(uN>.5?1.:.25); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); m.renderOrder = -10; m.frustumCulled = false; this.scene.add(m);
  }
  /** The oak sinks into the floor, grinding, or is simply gone if she has been this way before. */
  openGate(on = true, slow = false) { const d = this.doorMesh; if (d) { d.visible = !on || slow; d.position.y = 0; this.sink = on && slow ? 0 : null; } for (const b of this.boxes) if (b.tag?.startsWith('gate:')) b.off = on; }
  stream() { return RIFT.uRiftSide.value ? 'dp' : 'fv'; }
  /** Highest surface under a point that a cat at height y could be standing on. */
  ground(x, z, y, r = .1, step = .34) { let g = this.F.id === 'EXT' || true ? 0 : -9; for (const b of this.boxes) { if (b.off || !this.live(b, x, z)) continue; if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.y1 <= y + step && b.y1 > g) g = b.y1; } return g; }
  /** What a paw comes down on. */
  tread(p) { if (this.F.tread) { const k = this.F.tread(p); if (k) return k; } if (p.y < .2) for (const [x, z, w, d] of this.B.soft) if (Math.abs(p.x - x) < w && Math.abs(p.z - z) < d) return 'rug'; return p.y > .3 && this.F.climb || 'stone'; }
  live(b, x, z) { if (!b.stream) return true; const c = RIFT.uRiftC.value, inside = RIFT.uRiftR.value > .05 && Math.hypot(x - c.x, z - c.z) < RIFT.uRiftR.value; return (inside !== !!RIFT.uRiftSide.value ? 'dp' : 'fv') === b.stream; }
  /** Slide a circle out of everything taller than a step. */
  push(p, y, r, step = .34, tall = .4) { for (let it = 0; it < 3; it++) for (const b of this.boxes) { if (b.off || b.y1 <= y + step || b.y0 >= y + tall) continue; const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1)); let dx = p.x - cx, dz = p.z - cz, d = dx * dx + dz * dz; if (d >= r * r || !this.live(b, p.x, p.z)) continue; if (d > 1e-8) { d = Math.sqrt(d); p.x += dx / d * (r - d); p.z += dz / d * (r - d); } else { const o = [[p.x - b.x0 + r, -1, 0], [b.x1 - p.x + r, 1, 0], [p.z - b.z0 + r, 0, -1], [b.z1 - p.z + r, 0, 1]].sort((a, c) => a[0] - c[0])[0]; p.x += o[1] * o[0]; p.z += o[2] * o[0]; } } return this.keepIn(p); }
  /** The floor ends a pace past its doorways. */
  keepIn(p) { if (this.F.round) { const r = this.F.round, d = Math.hypot(p.x, p.z); if (d > r && Math.abs(p.x) > .85) { p.x *= r / d; p.z *= r / d; } p.z = Math.max(-r - 1, Math.min(r + 1, p.z)); return p; } let bd = 1e9, bx, bz; for (const [a, b, c, d] of this.rooms) { const m = this.F.bounds ? 0 : .3, x = Math.max(a - m, Math.min(p.x, b + m)), z = Math.max(c - m, Math.min(p.z, d + m)), q = (x - p.x) ** 2 + (z - p.z) ** 2; if (q < bd) { bd = q; bx = x; bz = z; } } if (bd > 1e-9) { p.x = bx; p.z = bz; } return p; }
  /** Distance along a segment before something solid, 0..1. */
  ray(a, b, pad = .12, minH = 0) { let best = 1; const d = [b.x - a.x, b.y - a.y, b.z - a.z], o = [a.x, a.y, a.z]; for (const q of this.boxes) { if (q.off || q.y1 - q.y0 < minH || !this.live(q, a.x, a.z)) continue; const lo = [q.x0 - pad, q.y0 - pad, q.z0 - pad], hi = [q.x1 + pad, q.y1 + pad, q.z1 + pad]; let t0 = 0, t1 = 1, ok = true; for (let i = 0; i < 3 && ok; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) ok = false; continue; } let u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) ok = false; } if (ok && t0 > 0 && t0 < best) best = t0; } return best; }
  update(dt, focus) {
    if (this.sink != null && this.doorMesh) { this.sink += dt / 2.4; const k = Math.min(1, this.sink); this.doorMesh.position.set(Math.sin(this.sink * 90) * .008 * (1 - k), -5.6 * k * k * (3 - 2 * k), 0); if (k >= 1) { this.doorMesh.visible = false; this.sink = null; } }
    this.t += dt; AMETHYST.uT.value = this.t; RIFT.uTimeR.value = this.t;
    if (focus) {
      const s = 16 / this.key.shadow.mapSize.x * 8; const fx = Math.round(focus.x / s) * s, fz = Math.round(focus.z / s) * s; this.key.target.position.set(fx, 0, fz); this.key.position.copy(this.keyDir).multiplyScalar(this.F.mood.sky ? 22 : 7.5).add(this.key.target.position); // indoors the key sits below the ceiling, so walls throw no shade
      const near = this.lights; for (const l of near) l.d = Math.hypot(l.p.x - focus.x, (l.p.y - focus.y) * .5, l.p.z - focus.z) - l.dist * .25 - (l.on ? .8 : 0); near.sort((a, b) => a.d - b.d); const want = new Set(near.slice(0, this.pool.length));
      for (const p of this.pool) { if (p.src && !want.has(p.src)) { p.k -= dt * 3; if (p.k <= 0) { p.src.on = false; p.src = null; } } }
      for (const l of want) { if (l.on) continue; const p = this.pool.find((q) => !q.src); if (!p) break; p.src = l; l.on = true; p.k = 0; p.l.color.copy(l.c); p.l.position.copy(l.p); p.l.distance = l.dist; }
      for (const p of this.pool) { if (!p.src) { p.l.intensity = 0; continue; } if (want.has(p.src)) p.k = Math.min(1, p.k + dt * 3); const f = p.src; p.l.intensity = Math.max(0, p.k) * f.i * (1 + f.flick * Math.sin(this.t * 9 + f.ph) * Math.sin(this.t * 5.3 + f.ph * 2)); }
    }
    this.skyM?.position.copy(this.cam.position);
  }
  render() { this.comp ? this.comp.render() : this.r.render(this.scene, this.cam); }
}
