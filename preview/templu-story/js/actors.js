// Leba under the reader's paws, the cats who live here, and the camera that follows.
import * as THREE from '../vendor/three.module.js';
import { Cat, COATS } from './cats.js';
import { SFX } from './audio.js';

const V = () => new THREE.Vector3(), clamp = THREE.MathUtils.clamp, _a = V(), _b = V(), _c = V();
export const turn = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; };
const NAT = { Walk: .53, Trot: .95, Gallop_Run: 2.6, Stalk_Hunt: .19 }; // metres a second at which each clip's paws grip the floor
const gait = (cat, sp, stalk) => { const n = stalk ? 'Stalk_Hunt' : sp < 1.15 ? 'Walk' : sp < 2.7 ? 'Trot' : 'Gallop_Run'; const was = cat.b.cur, from = /Walk|Trot|Gallop/.test(cat.curName) && cat.curName !== n && was ? (was.time / was.getClip().duration) % 1 : null; cat.play(n, .26, { phase: from, speed: clamp(sp / NAT[n] / cat.k, .5, stalk ? 3.2 : 2.4) }); };

export class Player {
  constructor(world) { this.w = world; this.cat = new Cat({ coat: 'leba', form: 'four' }); this.p = V(); this.v = V(); this.vy = 0; this.yaw = Math.PI; this.air = 0; this.still = 0; this.lean = 0; this.pose = null; this.stepT = 0; this.speed = 0; world.scene.add(this.cat.root); }
  place(x, y, z, ry = 0) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.vy = 0; this.yaw = ry; this.y = y; this.still = 0; this.pose = null; this.speed = 0; this.air = 0; this.sync(0); }
  get grounded() { return this.air <= 0; }
  head(v) { return this.cat.headPos(v); }
  /** wish: direction on the ground (length 0..1), and what the paws are doing. */
  update(dt, wish, { run, stalk, jump, npcs }) {
    const c = this.cat; if (c.upright) { this.sync(dt); return; }
    const mag = Math.min(1, wish.length()), top = stalk ? .62 : run ? 4.4 : mag < .6 ? 1.05 : 1.9, want = mag > .08 ? top * (mag < .6 ? Math.max(.5, mag / .6) : 1) : 0;
    if (want) { const to = Math.atan2(wish.x, wish.z); const before = this.yaw; this.yaw = turn(this.yaw, to, 1 - Math.exp(-dt * (this.speed > 3 ? 7 : 11))); this.lean += (clamp(Math.atan2(Math.sin(before - this.yaw), Math.cos(before - this.yaw)) / Math.max(dt, .001) * .035 * this.speed / 3, -.22, .22) - this.lean) * Math.min(1, dt * 8); this.pose = null; } else this.lean *= 1 - Math.min(1, dt * 8);
    const k = 1 - Math.exp(-dt * (this.air > 0 ? 2.2 : want > this.speed ? 7 : 12)); this.speed += (want - this.speed) * k; if (this.speed < .04 && !want) this.speed = 0; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); this.v.set(fx * this.speed, 0, fz * this.speed);
    if (jump && this.air <= 0) { this.vy = 5.5; this.air = .001; this.hung = false; this.speed = Math.max(this.speed, want * .9); c.play('Leap_Jump', .08, { once: true, speed: 1.35, at: .12 }); SFX.jump(); }
    const steps = Math.max(1, Math.ceil(this.speed * dt / .09)); for (let i = 0; i < steps; i++) { this.p.x += this.v.x * dt / steps; this.p.z += this.v.z * dt / steps; this.w.push(this.p, this.p.y, .2, this.air > 0 ? .12 : .34, .42); for (const n of npcs) { if (!n.here) continue; const dx = this.p.x - n.p.x, dz = this.p.z - n.p.z, d = Math.hypot(dx, dz); if (d < .4 && d > 1e-4 && Math.abs(this.p.y - n.p.y) < .8) { this.p.x += dx / d * (.4 - d); this.p.z += dz / d * (.4 - d); } } }
    const g = this.w.ground(this.p.x, this.p.z, this.p.y, .1, this.air > 0 ? .06 : .34);
    if (this.air > .08 && !this.hung && this.vy < 2.2 && want) { // paws over the edge: a leap that falls just short still gets there
      const f = .42, ax = this.p.x + Math.sin(this.yaw) * f, az = this.p.z + Math.cos(this.yaw) * f, top = this.w.ground(ax, az, this.p.y + .62, .04, 0), up = top - this.p.y; if (up > .04 && up < .6) { this.hung = true; this.vy = Math.sqrt(2 * 13 * (up + .1)); this.speed = Math.max(this.speed, 1.5); c.play('Climb_Tree', .08, { speed: 1.6 }); } }
    if (this.air > 0) { this.air += dt; this.vy -= 13 * dt; this.p.y += this.vy * dt; if (this.p.y <= g && this.vy <= 0) { this.p.y = g; this.air = 0; this.vy = 0; this.hung = false; SFX.land(); this.landed = .16; } }
    else if (g < this.p.y - .3) { this.air = .02; this.vy = 0; } else this.p.y = g;
    if (this.air <= 0) {
      this.landed = Math.max(0, (this.landed || 0) - dt); if (this.speed > .05) { gait(c, this.speed, stalk); this.still = 0; this.stepT += this.speed * dt; if (this.stepT > (this.speed > 3 ? .9 : .34)) { this.stepT = 0; SFX.step(stalk ? .15 : this.speed > 3 ? 1.6 : .8, this.w.tread(this.p)); } }
      else { this.still += dt; const s = this.still; c.play(this.pose || (stalk ? 'Stalk_Hunt' : s > 34 ? 'Loaf' : s > 22 ? 'Lick_Paw' : s > 9 ? 'Sit' : 'Idle'), .4, stalk && !this.pose ? { hold: true, at: .2 } : {}); }
    }
    this.sync(dt);
  }
  sync(dt) { this.y = this.y === undefined || !dt ? this.p.y : this.air > 0 ? this.p.y : this.y + (this.p.y - this.y) * Math.min(1, dt * 14); const r = this.cat.root; r.position.set(this.p.x, this.y, this.p.z); r.rotation.set(0, this.yaw, this.lean); this.cat.update(dt); }
  cycle() { const o = ['Sit', 'Loaf', 'Lick_Paw']; this.pose = o[(o.indexOf(this.pose) + 1) % 3]; if (this.pose === 'Lick_Paw') SFX.purr(); }
}

export class Npc {
  constructor(world, d) {
    this.w = world; Object.assign(this, d); const s = Array.isArray(d.spot) ? { x: d.spot[0], y: d.spot[1], z: d.spot[2], ry: d.ry || 0 } : world.spots[d.spot]; this.key = Array.isArray(d.spot) ? d.coat : d.spot; this.cat = new Cat({ coat: d.coat, form: d.form || 'four', stream: d.stream || null }); this.name = d.name || COATS[d.coat].name; this.p = V().set(s.x, s.y, s.z); this.yaw = this.home = d.ry ?? s.ry ?? 0; this.i = 0; this.t = Math.random() * 9; this.alert = 0;
    if (d.stance) this.cat.stance = d.stance; if (d.sleepy) this.cat.sleepy = true; if (!this.cat.upright && d.act !== 'walk') this.cat.play(d.act || 'Idle', 0); world.scene.add(this.cat.root); if (d.watch) this.cone(); this.sync(0);
  }
  cone() { const g = new THREE.CircleGeometry(3.3, 24, Math.PI / 2 - .5, 1); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1); this.eye = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffb45a') }, k: { value: .3 } }, vertexShader: 'varying vec3 q; void main(){ q=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 q; uniform vec3 c; uniform float k; void main(){ float d=length(q.xz)/3.3; float a=abs(atan(q.x,q.z))/.5; gl_FragColor=vec4(c*k*(1.-d*.75)*smoothstep(1.,.8,a),1.); }' })); this.eye.position.y = .05; this.cat.root.add(this.eye); this.eye.scale.setScalar(1 / this.cat.k); }
  get here() { return !this.stream || this.w.live(this, this.p.x, this.p.z); }
  head(v) { return this.cat.headPos(v); }
  update(dt, me, talking) {
    const c = this.cat, d = Math.hypot(me.p.x - this.p.x, me.p.z - this.p.z); this.d = d; this.t += dt;
    if (talking) { const to = Math.atan2(me.p.x - this.p.x, me.p.z - this.p.z), off = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)); this.yaw += clamp(off, -dt * 3.4, dt * 3.4) * Math.min(1, .25 + Math.abs(off)); const step = Math.abs(off) > .22; if (c.upright) c.walk = step ? .32 : 0; else if (step && !/Loaf|Sit|Lick/.test(this.act || '')) gait(c, .3, false); else if (this.act === 'walk' || !this.act) c.play('Idle'); }
    else if (this.path) {
      const [tx, tz] = this.path[this.i], dx = tx - this.p.x, dz = tz - this.p.z, l = Math.hypot(dx, dz), sp = this.speed || .75, hold = !this.watch && d < .75 || this.pause > 0; this.pause = Math.max(0, (this.pause || 0) - dt);
      if (l < .15) { this.i = (this.i + 1) % this.path.length; if (Math.random() < .5) this.pause = .6 + Math.random() * 1.2; } else if (!hold) { const a = Math.atan2(dx, dz); this.yaw = turn(this.yaw, a, 1 - Math.exp(-dt * 5)); const f = Math.max(.15, Math.cos(a - this.yaw)); this.p.x += Math.sin(this.yaw) * sp * f * dt; this.p.z += Math.cos(this.yaw) * sp * f * dt; this.p.y = this.w.ground(this.p.x, this.p.z, this.p.y, .1); if (c.upright) c.walk = sp; else gait(c, sp * f, false); if (d < 7 && (this.trod = (this.trod || 0) + sp * f * dt) > .36) { this.trod = 0; SFX.step((this.watch ? 1.5 : .8) * (1 - d / 7) ** 1.5, this.w.tread(this.p)); } } if (hold && l >= .15) { if (c.upright) c.walk = 0; else c.play('Idle'); }
    } else { const off = Math.abs(Math.atan2(Math.sin(this.home - this.yaw), Math.cos(this.home - this.yaw))); this.yaw = turn(this.yaw, this.home, Math.min(1, dt * 2)); if (c.upright) c.walk = off > .22 ? .32 : 0; if (!c.upright) c.play(this.act || 'Idle'); }
    c.lookAt(this.here && (talking || (d < 3.2 && !this.watch && !this.sleepy && this.stance !== 'read' && this.stance !== 'cast')) ? me.head(this.lk ||= V()) : null); if (this.sleepy) c.sleepy = !talking && d > 2; if (this.eye) this.eye.visible = this.hunting && !talking; this.sync(dt);
  }
  /** Can this watch see (or hear) her? */
  sees(me, w) { if (this.d > 3.3) return 0; const a = Math.atan2(me.p.x - this.p.x, me.p.z - this.p.z), off = Math.abs(Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw))); _a.set(this.p.x, .5, this.p.z); _b.set(me.p.x, me.p.y + .3, me.p.z); if (w.ray(_a, _b, 0, .55) < 1) return 0; if (off < .5) return 2; return me.speed > 1.2 && this.d < 2.2 ? 1 : 0; }
  sync(dt) { const r = this.cat.root; r.position.copy(this.p); r.rotation.y = this.yaw; this.cat.update(dt); }
  dispose() { this.cat.dispose(); }
}

/** Follows, or frames a conversation. */
const SLIDE = [[0, .35], [.4, .1], [-.4, .1], [.8, .15], [-.8, .15], [0, .75], [.6, .6], [-.6, .6], [1.2, .2], [-1.2, .2], [1.2, .7], [-1.2, .7], [1.8, .4], [-1.8, .4]];
export class Rig {
  constructor(world) { this.w = world; this.yaw = 0; this.pitch = .3; this.dist = 2.35; this.zoom = 1; this.at = V(); this.pos = V(); this.look = V(); this.shot = null; this.idle = 9; this.fov = 56; this.d = 2.7; }
  snap(me) { this.at.copy(me.p); this.d = this.dist; this.fresh = true; }
  drag(dx, dy) { this.yaw -= dx * .0052; this.pitch = clamp(this.pitch + dy * .0042, -.22, 1.15); this.idle = 0; }
  update(dt, me) {
    const cam = this.w.cam; this.idle += dt; const k = this.fresh ? 1 : 1 - Math.exp(-dt * 9);
    if (this.shot) { const s = this.shot(); if (s) { const q = this.fresh || this.cut ? 1 : 1 - Math.exp(-dt * 4.5); this.pos.lerp(s.pos, q); this.look.lerp(s.look, q); this.fov += ((s.fov || 38) * (this.w.w < this.w.h ? 1.4 : 1) - this.fov) * q; this.cut = this.fresh = false; cam.position.copy(this.pos); cam.lookAt(this.look); if (Math.abs(cam.fov - this.fov) > .01) { cam.fov = this.fov; this.w.resize(this.w.w, this.w.h); } return; } }
    this.at.lerp(_a.set(me.p.x, me.y ?? me.p.y, me.p.z), k); if (me.speed > .3 && this.idle > 1.1) { const back = me.yaw + Math.PI, off = Math.atan2(Math.sin(back - this.yaw), Math.cos(back - this.yaw)); if (Math.abs(off) < 2.5) this.yaw += off * Math.min(1, dt * .85 * Math.min(1, me.speed / 2)); }
    const want = this.dist * this.zoom * (me.speed > 3 ? 1.12 : 1); _b.copy(this.at); _b.y += .74;
    const reach = (yaw, pitch) => { const cp = Math.cos(pitch); _c.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).multiplyScalar(want).add(_b); if (_c.y < .16) _c.y = .16; return want * this.w.ray(_b, _c, .16, .55) - .04; };
    // With her back to a wall the camera would be squeezed into the stone, so it slides round and up to the nearest open view.
    let oy = 0, op = 0, best = reach(this.yaw, this.pitch); const ok = Math.min(1.35, want * .8);
    if (best < ok) for (const [y, p] of SLIDE) { const pt = Math.min(1.3, this.pitch + p), r = reach(this.yaw + y, pt); if (r > best + .12) { best = r; oy = y; op = pt - this.pitch; if (r >= ok) break; } }
    const e = this.fresh ? 1 : 1 - Math.exp(-dt * 6); this.oy = (this.oy || 0) + (oy - (this.oy || 0)) * e; this.op = (this.op || 0) + (op - (this.op || 0)) * e;
    const far = Math.max(.28, reach(this.yaw + this.oy, this.pitch + this.op));
    this.d = this.fresh || far < this.d ? Math.min(far, this.fresh ? far : this.d + (far - this.d) * Math.min(1, dt * 18)) : this.d + (far - this.d) * Math.min(1, dt * 3); _c.sub(_b).normalize().multiplyScalar(this.d).add(_b); const q = this.fresh ? 1 : this.back > 0 ? 1 - Math.exp(-dt * 7) : 1; this.back = Math.max(0, (this.back || 0) - dt); this.pos.lerp(_c, q); this.look.lerp(_b, q); this.fresh = false; const f = (this.w.w < this.w.h ? 70 : 56) + (me.speed > 3 ? 5 : 0); this.fov += (f - this.fov) * Math.min(1, dt * 4); cam.position.copy(this.pos); cam.lookAt(this.look); if (Math.abs(cam.fov - this.fov) > .02) { cam.fov = this.fov; this.w.resize(this.w.w, this.w.h); }
  }
}
