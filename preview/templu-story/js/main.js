// The Templu: ties the floors, the cats, the tale and the Index together.
import * as THREE from '../vendor/three.module.js';
import { S, save, wipe, data, bead, watchwords, BOOK } from './save.js';
import * as UI from './ui.js';
import { SFX, wake, ambience, tick as hum, setSound } from './audio.js';
import { openIndex, loadIndex, titleOf, recordOf, isOpen, terms, brief } from './wiki.js';
import { paper, satchel, proof, loadPapers } from './folio.js';
import { STORY, ORDER, INK, WHO, interactables } from './story.js';
import { TALK } from './cast.js';
import { SHOTS, REVEAL, roll } from './film.js';
let echoes = {}; // what a reader can blurt out to a cat, once they've proven they know it
let arrived = null; // the doorway is safe: nobody hunts her until she steps out of it

const { $, touch } = UI, V = () => new THREE.Vector3(), Q = new URLSearchParams(location.search), wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
// [root note, minor?, what the air is doing, [what happens in it, about every so many seconds]]
const AMB = {
  EXT: [98, 0, ['wind', 'water'], [['bird', 14], ['leaf', 6]]], F1: [110, 0, ['fire', 'hush'], [['spit', .8], ['paws', 24], ['leaf', 17]]], F2: [123.5, 0, ['fire'], [['ring', 5], ['glass', 6], ['spit', 2]]], F3: [92.5, 1, ['draft', 'fire'], [['spit', 1.2], ['scrape', 19]]], F4: [130.8, 0, ['water'], [['drip', 2.6], ['tock', 3], ['glass', 15]]], F5: [87.3, 1, ['wind'], [['creak', 9], ['spit', 3]]], F6: [116.5, 0, ['wind', 'draft'], [['glass', 7]]],
  B1: [82.4, 1, ['hush', 'draft'], [['leaf', 4], ['creak', 9], ['spit', 2.5]]], B2: [77.8, 1, ['draft'], [['leaf', 8], ['tock', 9]]], B3: [98, 0, ['hush'], [['leaf', 6], ['glass', 9], ['spit', 2.5]]], B4: [73.4, 1, ['deep', 'draft'], [['scrape', 13], ['creak', 11], ['drip', 9]]], B5: [65.4, 0, ['breath', 'deep'], [['ring', 12], ['spit', 4]]], B6: [61.7, 1, ['deep'], [['groan', 13], ['drip', 7]]],
};
/** What opens the way on from each floor. */
const DONE = { F3: 'F3done', F4: 'F4done', F5: 'writ', F2: 'F2done', B1: 'B1done', B2: 'B2done', B3: 'locus', B4: 'B4done', B5: 'B5done', F1: 'writ', EXT: 'gate' };
let W, me, rig, motes, candle, shell, RIFT, Actors, FX, COATS, npcs = [], items = [], doors = {}, near = null, talkNow = null, started = false, travelling = false, riftWant = false, riftR = 0, catching = false, time = 0;

/* ------------------------------------------------------------ the hands the story works with */
const at = (spot) => { if (Array.isArray(spot)) return { x: spot[0], y: spot[1], z: spot[2] }; const n = npcs.find((k) => k.key === spot); if (n) return n.p; const o = items.find((k) => k.key === spot && k.at !== spot); return doors[spot] || (o ? at(o.at) : W.spots[spot]); };
export const g = {
  s: S, get f() { return S.f; }, lastPlinth: 0,
  set(k) { S.f[k] = 1; save(); goal(); }, save, wait,
  say: (l) => UI.say(l), ask: (p, o) => UI.ask(p, o), toast: UI.toast, tip: UI.tip,
  async doc(id, o = {}) { const won = await paper(id, { lit: g.candleOn, dp: g.riftIsOn, ...o }); goal(); if (won) queueMicrotask(() => STORY[S.floor].proven?.(g)); return won; },
  find(id) { if (!id || S.found[id]) return; S.found[id] = 1; save(); loadIndex().then(() => { UI.toast(titleOf(id), 'New in the Index', () => index(id)); SFX.find(); }); },
  item(k) { const n = { candle: 'A heat-ink candle', writ: 'A blank writ', writ2: 'A stamped writ', rift: 'The Rift' }[k]; S.items[k] = 1; save(); UI.toast(n, 'Yours now'); tools(); },
  sound: (k) => SFX[k]?.(), chime: (n = 1) => SFX.chime(n),
  open() { W.openGate(true, true); SFX.gong(); UI.toast(S.floor[0] === 'F' && S.floor !== 'F1' ? 'The stair up is open' : 'The stair down is open'); }, travel,
  face(spot) { const p = at(spot), t = V().set(p.x, p.y + 1.5, p.z); hold(() => ({ pos: V().set(me.p.x + (me.p.x - p.x) * .5 + .5, me.p.y + .8, me.p.z + (me.p.z - p.z) * .5 + .4), look: t, fov: 48 })); },
  async pawsitions(name, n, id) { stand(true, 'cast'); const p = at(id); me.yaw = Math.atan2(p.x - me.p.x, p.z - me.p.z) || me.yaw;
    // from the side, so the cat and the stone she is waking are both in the picture above the pads
    const L = V().set(p.x, p.y, p.z); if (W.F.id === 'F2') { const b = W.boxes.filter((q) => q.y1 > 2 && q.y1 < 2.6 && Math.hypot((q.x0 + q.x1) / 2 - p.x, (q.z0 + q.z1) / 2 - p.z) < 1.9)[0]; if (b) L.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2); } me.yaw = Math.atan2(L.x - me.p.x, L.z - me.p.z) || me.yaw;
    const m = me.p.clone().lerp(L, .5), d = L.clone().sub(me.p).setY(0).normalize(), far = 3.1; let sd = 1, bk = 0; for (const [q, t] of [[1, .5], [-1, .5], [1, 0], [-1, 0], [1, 1], [-1, 1]]) { const c = V().set(m.x + d.z * far * q - d.x * t * 1.6, 1.3, m.z - d.x * far * q - d.z * t * 1.6), k = Math.min(1, W.ray(me.head(V()), c, .15)) - (npcs.some((n) => Math.hypot(n.p.x - c.x, n.p.z - c.z) < 1.1) ? .5 : 0); if (k > bk + .02) { bk = k; sd = [q, t]; } }
    rig.cut = true; hold(() => ({ pos: V().set(m.x + d.z * far * sd[0] - d.x * sd[1] * 1.6, me.p.y + 1.35, m.z - d.x * far * sd[0] - d.z * sd[1] * 1.6), look: V().set(m.x, me.p.y + .4, m.z), fov: 48 }));
    UI.hooks.pad = (i, no) => { const c = ['#7fd08a', '#ffb25a', '#6fb4ff', '#d6b0ff'][i]; if (no) return motes.burst(V().set(L.x, 1.2, L.z), '#6a4a90', 14, .8, .7); motes.burst(me.head(V()).addScaledVector(d, .35).setY(me.p.y + .75), c, 16, .7, .8); motes.burst(V().set(L.x, me.p.y + .5 + i * .45, L.z), c, 34, 1.3, 1.1); };
    const ok = await UI.pawsitions(name, n); UI.hooks.pad = () => {}; stand(false); release(); return ok; },
  async stillness() { me.pose = 'Loaf'; me.cat.play('Loaf'); let a = 0; hold(() => { a += .002; return { pos: V().set(me.p.x + Math.sin(a) * 2.6, me.p.y + 1.5, me.p.z + Math.cos(a) * 2.6), look: V().set(me.p.x, me.p.y + .2, me.p.z), fov: 46 }; }); const ok = await UI.stillness(); release(); return ok; },
  lock: UI.lock, write: UI.writeName, book: UI.book, sealed: async (id) => { await paper(id, {}); return !!(S.pages?.[id]); },
  lingam(id) { lingam(id); SFX.win(); motes.burst(V().copy(at(id)).setY(1.4), '#ffe0a0', 90, 2, 1.8); }, burst(spot) { const p = at(spot); motes.burst(V().set(p.x, p.y + .2, p.z), '#ffd070', 70, 1.8, 1.6); },
  on: (spot, r, h) => { const p = at(spot); return p && Math.hypot(me.p.x - p.x, me.p.z - p.z) < r && me.p.y >= p.y - .12 && (p.y > .2 || me.p.y > (h || 0) - .3); }, grounded: () => me.grounded, onMap: () => S.floor === 'B3' && me.grounded && me.p.y > .3 && me.p.y < .6 && Math.hypot(me.p.x, me.p.z) < 5,
  proven: (id) => !!S.cases[id], get candleOn() { return !!candle?.on; }, get riftIsOn() { return riftWant; },
  riftOn(v) { riftWant = v; UI.H.rift.classList.toggle('on', v); },
  async finale(shot, n = 3) { UI.hush(true); revealing = true; film(SHOTS[shot]); for (let i = 0; i < 9; i++) setTimeout(() => motes.burst(V().set((Math.random() - .5) * 3, .6, -2 + Math.random()), ['#ffd070', '#7db0ff', '#ff9d68'][i % 3], 60, 2.6, 2.6), i * 260); glowUp = 1; await wait(n); revealing = false; UI.hush(false); },
  async gate(shot, n = 2.8) { UI.hush(true); film(SHOTS[shot]); revealing = true; W.openGate(true, true); SFX.gong(); await wait(n); revealing = false; UI.hush(false); film(null); },
  async doors() { S.f.ended = 1; portals(); await cast(); goal(); },
};
let glowUp = 0, beat = 0;
/* A steady camera shot, until released. */
const hold = (f) => { rig.shot = f; }, release = () => { rig.shot = null; rig.back = .7; };
const film = (s) => { document.body.classList.toggle('film', !!s); if (!s) return release(); rig.cut = true; hold(roll(s, me, () => time, W)); };
UI.hooks.cam = (k) => { if (k) film(SHOTS[k]); }; const filming = () => rig.shot && document.body.classList.contains('film');
/** The first sight of a floor, which any key or tap cuts short. */
async function reveal(s) { film(s); revealing = true; await new Promise((r) => { const end = () => { clearTimeout(t); removeEventListener('keydown', end, true); removeEventListener('pointerdown', end, true); r(); }, t = setTimeout(end, 5200); addEventListener('keydown', end, true); addEventListener('pointerdown', end, true); }); revealing = false; film(null); }
let revealing = false;
const front = (d) => hold(() => { const a = me.yaw + .62; const h = me.head(V()), p = V().set(h.x + Math.sin(a) * d, h.y + .12, h.z + Math.cos(a) * d), k = W.ray(h, p, .15, .6); return { pos: h.clone().lerp(p, Math.max(.4, k - .06)), look: V().set(h.x, h.y - .34, h.z), fov: 44 }; });
const stand = (v, stance = 'rest') => { me.cat.setForm(v ? 'stand' : 'four'); me.cat.stance = stance; me.speed = 0; me.lean = 0; me.sync(.016); };
const index = async (id) => { const r = await openIndex(id, { go: started }); if (r?.go) travel(r.go); };

/* ------------------------------------------------------------ floors */
function lingam(id) { const p = W.spots[id]; if (!p || doors[`l:${id}`]) return; const s = new THREE.PointLight('#ffe0a0', 0); s.visible = false; const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: motes.m.material.map, color: { nyandimancy: '#e0a060', aeromancy: '#e6ecff', pyromancy: '#ff8a5a', hydromancy: '#7fc8ff' }[id], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); h.scale.setScalar(2.4); h.position.set(p.x, 1.5, p.z); W.floor.add(h); doors[`l:${id}`] = h; }
function portals() { if (doors.doorFV) return; for (const [k, x] of [['fv', -1.25], ['dp', 1.25]]) { const d = FX.doorway(k, W_T); d.position.set(x, .02, -4.75); W.floor.add(d); doors[k === 'fv' ? 'doorFV' : 'doorDP'] = { x, y: 0, z: -4 }; } W.boxes = W.boxes.filter((b) => !(b.z1 < -3.9 && b.z0 > -5.4 && b.y1 < 3 && Math.abs((b.x0 + b.x1) / 2) < 2.2)); }
const W_T = { value: 0 };
async function cast() { const L = STORY[S.floor].cast(g); for (const n of npcs) n.dispose(); npcs = []; await Promise.all(L.map((d) => Actors.warm(d.coat, d.form || 'four'))); npcs = L.map((d) => new Actors.Npc(W, d)); for (const d of L) FX.portrait(d.coat); }
async function travel(id, spot) {
  if (travelling) return; travelling = true; UI.hush(true); UI.prompt(null); near = null; const from = S.floor; const { FLOORS } = Actors; await UI.card(FLOORS[id], ORDER); if (riftWant) g.riftOn(false);
  S.floor = id; doors = {}; for (const n of npcs) n.dispose(); npcs = []; Actors.rest(['leba']); rig.shot = null; await wait(.05); await W.load(id); S.been[id] = 1; save(); await cast(); candle.ink(INK[id] || []); items = interactables(id); W.openGate(!!S.f[DONE[id]]); if (id === 'F2') for (const l of S.ling || []) lingam(l); if (id === 'B6' && S.f.ended) portals();
  const first = !S.been[id + '!'] && !S.f.ended && REVEAL[id]; const p = W.spots[spot] || W.spots[`from:${from}`] || W.spots.start || W.spots[Object.keys(W.spots).find((k) => k.startsWith('from:'))]; me.place(p.x, p.y, p.z, p.ry || 0); rig.yaw = me.yaw + Math.PI; rig.pitch = id === 'EXT' ? .1 : .3; rig.snap(me); arrived = { x: p.x, z: p.z }; ambience(AMB[id]); glowUp = S.f.ended && id === 'B6' ? .4 : 0; for (let i = 0; i < 3; i++) step(.05); goal(); tools(); await wait(.55); UI.uncard(); if (first) { S.been[id + '!'] = 1; save(); travelling = false; await reveal(REVEAL[id]); } else await wait(.3); UI.hush(false); travelling = false; await STORY[id].enter?.(g); goal();
}
function goal() { const q = started && STORY[S.floor]?.goal(g); g.goal = q || null; UI.quest(q ? q[0] : '', q ? 'Now' : ''); UI.H.bag?.classList.toggle('nudge', q?.[1] === 'casebook'); }
function tools() { UI.H.candle.hidden = !S.f.candle; UI.H.rift.hidden = !S.f.rift; }

/* ------------------------------------------------------------ talking */
const _h = V(), UP = new THREE.Vector3(0, 1, 0);
function frameTalk(n) { // over the listener's shoulder, whichever side is clear
  let side = 1, turn = 0, lift = 0, sp = n; const of = (who, other) => { const a = who.head(V()), b = other.head(V()), d = b.clone().sub(a).setY(0).normalize().applyAxisAngle(UP, turn * (who === n ? 1 : -1)), s = V().set(d.z, 0, -d.x).multiplyScalar(side), far = who.cat.k * .1; const pos = b.clone().addScaledVector(d, .62 + far).addScaledVector(s, .62); pos.y = Math.max(a.y, b.y) + .1 + lift; const look = a.clone(); look.y -= .2; look.addScaledVector(s, .06); return { a, pos, look, fov: 40 }; };
  // the plain over-the-shoulder first, then further round, until nothing stands in the way of either of them
  let best = 0; for (const [t, q, u = 0] of [[0, 1], [0, -1], [.45, 1], [-.45, -1], [.9, 1], [-.9, -1], [1.35, 1], [-1.35, -1], [0, 1, .55], [0, -1, .55], [.9, 1, .55], [-.9, -1, .55]]) { turn = t; side = q; lift = u; const s = of(n, me), r = of(me, n), k = Math.min(1, W.ray(s.a, s.pos, .12)) + .4 * Math.min(1, W.ray(r.a, r.pos, .12)) - Math.abs(t) * .12 - u * .25; if (k > best + .02) { best = k; frameTalk.t = t; frameTalk.q = q; frameTalk.u = u; } } turn = frameTalk.t || 0; side = frameTalk.q || 1; lift = frameTalk.u || 0; rig.cut = true;
  hold(() => { const s = of(sp, sp === n ? me : n), k = W.ray(s.a, s.pos, .12); if (k < 1) s.pos.lerpVectors(s.a, s.pos, Math.max(.42, k - .05)); return s; }); return (w) => { if (w !== sp) rig.cut = true; sp = w; };
}
async function talk(n) {
  if (talkNow) return; talkNow = n; UI.setNpc(n); SFX.pin(); const d = V().subVectors(me.p, n.p).setY(0); if (d.length() < .01) d.set(0, 0, 1); const want = n.cat.upright ? 1.02 : 1.12; d.normalize().multiplyScalar(want).add(n.p); const y = W.ground(d.x, d.z, me.p.y, .1); const t = V().set(d.x, y, d.z); W.push(t, y, .16); if (Math.abs(y - me.p.y) < .35) { me.p.copy(t); } me.yaw = Math.atan2(n.p.x - me.p.x, n.p.z - me.p.z); me.y = me.p.y; stand(n.cat.upright); if (!n.cat.upright) me.cat.play('Sit', .2); me.cat.lookAt(n.head(_h)); n.speakTo = frameTalk(n);
  const key = n.lines || n.coat, T = TALK[key], rec = recordOf(n.coat); const first = !S.faces[n.coat]; S.faces[n.coat] = rec || (S.floor === 'F2' ? 'acatdemy' : 'council'); save();
  try {
    if (n.talk) await n.talk(g); else { const seen = S.rounds[`t:${key}`]; S.rounds[`t:${key}`] = 1; save(); await UI.say(seen && T.again ? T.again : T.hello); } if (first && rec) g.find(rec); goal();
    const E = echoes[key] || null, hint = E && (bead(...E.needs) || S.reader === 'both' || S.reader === E.needs[0]);
    while ((T?.ask?.length || hint) && talkNow === n) {
      const topics = T?.ask || [], open = E && bead(...E.needs), o = topics.map(([q], i) => ({ t: q, did: S.topics[`${key}:${i}`] })); if (hint) o.push({ t: open ? 'Say something you shouldn’t know.' : `Say something from ${BOOK[E.needs[0]]}, part ${['one', 'two', 'three'][E.needs[1] - 1]}.`, did: S.echoes[key], echo: true });
      const i = await UI.ask('', [...o, 'I should go.'], { esc: o.length }); if (i >= o.length) break;
      if (o[i].echo) { if (!open && !(await watchwords(...E.needs))) continue; SFX.rift(); motes.burst(me.head(V()), '#ffd070', 60, 1.2, 1.8); await UI.say(E.lines); if (!S.echoes[key]) { S.echoes[key] = 1; save(); const all = Object.keys(echoes).length, had = Object.keys(S.echoes).length; UI.toast(had === all ? 'Every one of them heard you' : `${had} of ${all}`, 'Told a cat what you’ve read'); if (had === all) motes.burst(me.head(V()), '#ffe9b0', 160, 2.4, 3); } continue; }
      await UI.say(topics[i][1]); S.topics[`${key}:${i}`] = 1; save(); g.find(topics[i][2]); }
  } finally { talkNow = null; UI.setNpc(null); me.cat.lookAt(null); me.cat.talking = 0; stand(false); release(); goal(); }
}
UI.hooks.terms = terms; UI.hooks.brief = brief;
UI.hooks.speak = (k, coat, dur) => { for (const n of npcs) n.cat.talking = 0; if (!me) return; me.cat.talking = 0; if (!k) return; if (k === 'L') { me.cat.talking = dur; talkNow?.speakTo?.(me); return; } const n = k === '#' ? talkNow : npcs.find((x) => x.coat === WHO[k]?.[1]); if (n) { n.cat.talking = dur; if (n === talkNow || (talkNow && n.p.distanceTo(me.p) < 4)) talkNow.speakTo?.(n); } };

/* ------------------------------------------------------------ using things */
async function use() {
  const o = near; if (!o || UI.busy() || travelling) return; if (o.npc) return talk(o.npc); UI.hush(true); near = null; UI.prompt(null); const p = at(o.at); if (p && !String(o.at).startsWith('to:')) me.yaw = Math.atan2(p.x - me.p.x, p.z - me.p.z) || me.yaw; UI.hush(false);
  if (o.look) { SFX.pin(); S.topics[`l:${o.rec}`] = 1; await UI.say([['L', o.line]]); g.find(o.rec); return; }
  if (o.folio) { await g.doc(o.folio); await o.after?.(g); if (o.at === 'neko') g.find('nekonomicon'); } else await o.act?.(g); goal();
}
function scan() {
  let best = null, bd = 1e9; const consider = (o, p, r, bias = 0) => { const dx = p.x - me.p.x, dz = p.z - me.p.z, d = Math.hypot(dx, dz); if (d > r || Math.abs(p.y - me.p.y) > 1.1) return; const f = d < .35 ? 1 : (dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw)) / d, sc = d - f * .55 + bias; if (sc < bd) { bd = sc; best = o; } };
  for (const n of npcs) if (n.here) consider(n.pr ||= { npc: n, label: `Talk to ${n.name.replace(/, in the other telling/, '')}` }, n.p, 1.75, -.25);
  for (const o of items) { if (o.when && !o.when(g)) continue; const p = at(o.at); if (p) consider(o, p, o.r || (o.look ? 1.7 : 1.55), o.look ? (S.topics[`l:${o.rec}`] ? .8 : .25) : 0); } near = best; if (best) UI.prompt(best.label || 'Look closer', best.npc && !S.faces[best.npc.coat] ? 'You haven’t met' : best.look && !S.topics[`l:${best.rec}`] ? 'Something Leba’s noticed' : ''); else UI.prompt(null);
}

/* ------------------------------------------------------------ hands on the keys */
const key = {}, stick = { x: 0, y: 0 }; let jumpQ = false, stalkHeld = false;
function act(k) {
  if (UI.busy() || travelling || !started) return; wake();
  if (k === 'use') use(); if (k === 'satchel') bag(); if (k === 'index') index(near?.npc ? recordOf(near.npc.coat) : null); if (k === 'settings') UI.settings(act);
  if (k === 'candle' && S.f.candle) { candle.set(!candle.on); SFX.candle(); UI.H.candle.classList.toggle('on', candle.on); goal(); } if (k === 'rift' && S.f.rift) { g.riftOn(!riftWant); SFX[riftWant ? 'rift' : 'unrift'](); }
  if (k === 'where' && g.goal) { const p = at(g.goal[1]); if (p) { rig.yaw = Math.atan2(me.p.x - p.x, me.p.z - p.z); rig.idle = 0; } else if (g.goal[1] === 'casebook') bag(); }
}
let CATS; async function bag(tab) {
  CATS ||= (() => { const o = [], seen = new Set(); for (const f of ORDER) for (const c of STORY[f].cast({ f: { writ: f === 'B1' ? 0 : 0, ended: 1 }, s: {} })) if (!seen.has(c.coat)) { seen.add(c.coat); o.push([c.coat, COATS[c.coat].name, f]); } return o; })();
  const r = await satchel({ tab: tab || (g.goal?.[1] === 'casebook' ? 'cases' : S.f.candle ? 'papers' : 'way'), order: ORDER, cats: CATS, here: S.floor }); goal(); if (!r) return; if (r.won) return STORY[S.floor].proven?.(g); if (r.index) return index(r.index); if (r.go) travel(r.go);
}
addEventListener('keydown', (e) => { if (!started || UI.busy() || e.target.closest?.('input')) return; const k = e.key.toLowerCase(); if (['tab', 'i', 'e', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if ((e.ctrlKey && k !== 'control') || e.metaKey) { if ('wasd'.includes(k)) e.preventDefault(); } key[k] = true; if (e.repeat) return; if (k === ' ') jumpQ = true; else if (k === 'e' || k === 'enter') act('use'); else if (k === 'tab') act('satchel'); else if (k === 'i') act('index'); else if (k === 'c') act('candle'); else if (k === 'r') act('rift'); else if (k === 'x') me.cycle(); else if (k === 'escape' || k === 'o') act('settings'); });
addEventListener('keyup', (e) => { key[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; });
function pointers() {
  const c = $('#view'); let id = null, x, y; const pinch = new Map(); c.addEventListener('pointerdown', (e) => { wake(); pinch.set(e.pointerId, e); if (id === null) { id = e.pointerId; x = e.clientX; y = e.clientY; c.setPointerCapture(id); } }); c.addEventListener('pointermove', (e) => { if (e.pointerId !== id || UI.busy()) return; rig.drag((e.clientX - x) * (touch ? 1.3 : 1), (e.clientY - y) * (touch ? 1.3 : 1)); x = e.clientX; y = e.clientY; }); const up = (e) => { pinch.delete(e.pointerId); if (e.pointerId === id) id = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', (e) => { e.preventDefault(); if (!UI.busy()) rig.zoom = Math.max(.6, Math.min(1.8, rig.zoom * (1 + Math.sign(e.deltaY) * .08))); }, { passive: false });
  const s = $('#stick'), knob = $('i', s); let sid = null; const mv = (e) => { const r = s.getBoundingClientRect(); let a = (e.clientX - r.left - r.width / 2) / (r.width / 2), b = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(a, b); if (l > 1) { a /= l; b /= l; } stick.x = a; stick.y = b; stick.run = l > 1.25; knob.style.transform = `translate(${a * 40}px,${b * 40}px)`; }; s.addEventListener('pointerdown', (e) => { wake(); sid = e.pointerId; s.setPointerCapture(sid); mv(e); }); s.addEventListener('pointermove', (e) => { if (e.pointerId === sid) mv(e); }); const off = () => { sid = null; stick.x = stick.y = 0; stick.run = false; knob.style.transform = ''; }; s.addEventListener('pointerup', off); s.addEventListener('pointercancel', off);
  $('#p-jump').addEventListener('pointerdown', () => { jumpQ = true; }); const st = $('#p-stalk'); st.addEventListener('pointerdown', () => { stalkHeld = true; st.classList.add('on'); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) st.addEventListener(k, () => { stalkHeld = false; st.classList.remove('on'); });
}

/* ------------------------------------------------------------ the night watch */
const CAUGHT = { goldmuzzle: [['#', 'Hoy! Who’s that? Magician Whitebelly? It’s past the bell, there’s a good cat. Down you go.']], cloudpelt: [['#', 'Halt! Oh, it’s you. I’m meant to walk you back. I’m so sorry. I’m sure it’s nothing personal.']], palechant: [['#', 'Tail.'], ['#', 'Back to the stair, Magician. You were doing so well.']] };
const mercy = () => 1 + .35 * Math.min(4, S.f.caught || 0); // each time she's walked back, they look a little less hard
async function caught(n) { if (travelling || catching) return; S.f.caught = (S.f.caught || 0) + 1; save(); catching = true; SFX.seen(); talkNow = n; UI.setNpc(n); n.speakTo = frameTalk(n); await UI.say(CAUGHT[n.coat]); talkNow = null; UI.setNpc(null); UI.hush(true); $('#fade').innerHTML = ''; $('#fade').classList.add('on'); await wait(.5); const p = W.spots[S.floor === 'F5' ? 'from:F4' : 'from:B3']; me.place(p.x, p.y, p.z, p.ry); arrived = { x: p.x, z: p.z }; rig.shot = null; rig.yaw = me.yaw + Math.PI; rig.snap(me); npcs.forEach((k) => { k.alert = 0; }); await wait(.3); UI.uncard(); UI.hush(false); catching = false; UI.tip('stalk'); }
const hunted = () => { if (arrived && Math.hypot(me.p.x - arrived.x, me.p.z - arrived.z) > 1) arrived = null; return !arrived && ((S.floor === 'F5' && !S.f.writ) || (S.floor === 'B4' && !S.f.deed)); };

/* ------------------------------------------------------------ every frame */
const wish = V(), _p = V();
function step(dt) {
  time += dt; W_T.value = time; if (!revealing && filming() && !UI.busy()) film(null); const free = started && !UI.busy() && !travelling && !catching; let x = 0, z = 0; if (free) { x = (key.d || key.arrowright ? 1 : 0) - (key.a || key.arrowleft ? 1 : 0) + stick.x; z = (key.s || key.arrowdown ? 1 : 0) - (key.w || key.arrowup ? 1 : 0) + stick.y; } const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } const c = Math.cos(rig.yaw), s = Math.sin(rig.yaw); wish.set(x * c + z * s, 0, -x * s + z * c);
  const stalk = free && (key.q || key.control || stalkHeld), pose = me.pose; if (!travelling && (free || !talkNow)) me.update(dt, wish, { run: key.shift || stick.run, stalk, jump: free && jumpQ, npcs }); else me.sync(dt); if (!free) me.pose = pose; jumpQ = false;
  const hunt = hunted(); for (const n of npcs) { n.hunting = n.watch && hunt; n.update(dt, me, n === talkNow); if (n.hunting && free && !catching) { const v = n.sees(me, W); n.alert = Math.max(0, n.alert + (v === 2 ? dt * (n.d < 1.4 ? 4 : 1.5) / mercy() : v === 1 ? dt * 1.6 : -dt * 1.2)); if (n.eye) { n.eye.material.uniforms.k.value = .3 + n.alert * .7; n.eye.material.uniforms.c.value.set(n.alert > .35 ? '#ff5a3a' : '#ffb45a'); } if (n.alert > .3 && v) n.yaw = Actors.turn(n.yaw, Math.atan2(me.p.x - n.p.x, me.p.z - n.p.z), dt * 3); if (n.alert >= 1) caught(n); } }
  riftR += ((riftWant ? 3.4 : 0) - riftR) * Math.min(1, dt * 4); if (riftR < .02) riftR = 0; RIFT.uRiftR.value = riftR; RIFT.uRiftC.value.set(me.p.x, me.p.y + .7, me.p.z); shell.update(RIFT.uRiftC.value, riftR); candle.update(dt, me); motes.update(dt); rig.update(dt, me); W.update(dt, me.p); if (glowUp) W.r.toneMappingExposure += (((W.F.mood.exp || 1.1) + glowUp * .28) - W.r.toneMappingExposure) * dt;
  if (free) { STORY[S.floor].tick?.(g); if (!UI.busy()) scan(); if ((beat = (beat + 1) % 15) === 0) goal(); mark(); }
  hum(dt, candle?.on, riftWant);
}
function mark() { const m = UI.H.mark, q = g.goal, p = q && at(q[1]); if (!p) { m.hidden = true; return; } const d = Math.hypot(p.x - me.p.x, p.z - me.p.z); m.hidden = d < 1.5 && Math.abs(p.y - me.p.y) < 1; if (m.hidden) return; _p.set(p.x, p.y + 1.55, p.z).project(W.cam); let { x, y } = _p; const back = _p.z > 1; if (back) { x = -x; y = -1; } const ex = 1 - 60 / innerWidth, ey = 1 - 110 / innerHeight; x = Math.max(-ex, Math.min(ex, x)); y = Math.max(-ey * .8, Math.min(1 - 2 * 130 / innerHeight, y)); if (back) x = x > 0 ? ex : -ex; m.style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px)`; $('b', m).textContent = d > 4 ? `${Math.round(d)}` : ''; }
let last = 0, slow = 0, fast = 0, frames = 0; function loop(t) {
  requestAnimationFrame(loop); if (window.__paused || !W?.floor) return; const raw = (t - last) / 1000, dt = Math.min(.05, raw); last = t; if (document.hidden || document.querySelector('.pane')) return; if (!travelling) { if (started) step(dt); else idleTitle(dt); } W.render();
  if (S.opts.q === 'auto' && started && !travelling && raw < .5 && ++frames > 60) { if (raw > 1 / 34) { slow++; fast = 0; } else { slow = Math.max(0, slow - .5); if (raw < 1 / 55) fast++; } if (slow > 45 && W.q !== 'min') { W.setQuality({ high: 'mid', mid: 'low', low: 'min' }[W.q]); slow = 0; frames = -240; noHigh = true; } else if (fast > 500 && W.q === 'mid' && !noHigh && !touch) { W.setQuality('high'); fast = 0; frames = -120; } }
}
let noHigh = false; let ta = 0; function idleTitle(dt) { ta += dt; time += dt; W_T.value = time; for (const n of npcs) n.update(dt, me, false); me.cat.play('Sit'); me.sync(dt); motes.update(dt); candle.update(dt, me); const a = -.42 + Math.sin(ta * .06) * .1; W.cam.position.set(me.p.x - 1.05 + Math.sin(a) * .4, me.p.y + .62, me.p.z + 2.35); W.cam.lookAt(me.p.x - .5, me.p.y + 1.08, me.p.z - 2); W.update(dt, me.p); }
const size = () => W?.resize(innerWidth, innerHeight); addEventListener('resize', size);

/* ------------------------------------------------------------ opening the doors */
async function boot() {
  UI.hud(act); setSound(S.opts.sound); $('#toindex').onclick = () => { wake(); index(); }; if (/^#index/.test(location.hash)) index(location.hash.split('/')[1]); loadIndex(); loadPapers(); data('echoes').then((e) => { echoes = e; });
  const go = $('#go'); try {
    const [w, c, f, a, r, fl] = await Promise.all([import('./world.js'), import('./cats.js'), import('./fx.js'), import('./actors.js'), import('./rift.js'), import('./floors.js'), document.fonts.load('40px "First Era"'), document.fonts.load('40px "Homemade Apple"'), document.fonts.load('40px "Cinzel"')]); RIFT = r.RIFT; FX = f; COATS = c.COATS; Actors = { ...a, warm: c.warmCoat, rest: c.restCoats, FLOORS: fl.FLOORS }; await c.loadCats('assets/'); await Promise.all([c.warmCoat('leba', 'four'), c.warmCoat('leba', 'stand')]);
    W = new w.World($('#view'), S.opts.q === 'auto' ? (touch ? 'low' : 'mid') : S.opts.q); size(); motes = new f.Motes(W.scene); candle = new f.Candle(W.scene); shell = new f.Shell(W.scene, W_T); me = new a.Player(W); rig = new a.Rig(W); pointers(); UI.hooks.portrait = f.portrait; UI.hooks.live = true; UI.hooks.quality = (q) => { W.setQuality(q === 'auto' ? 'mid' : q); size(); }; const inv = {}; loadIndex().then(() => { for (const k in COATS) { const id = recordOf(k); if (id) inv[id] ||= k; } }); UI.hooks.coatOf = (id) => inv[id]; for (const k of ['leba', 'cat', 'soryn', 'doye', 'chartruel']) f.portrait(k);
    const keep = S.floor; S.floor = 'EXT'; await W.load('EXT'); await cast(); const p = W.spots.start; me.place(p.x, p.y, p.z, p.ry); S.floor = keep; requestAnimationFrame(loop); await wait(.1); $('#poster').classList.add('off'); const had = !!S.floor && S.f.intro; go.textContent = had ? 'Continue' : 'Begin'; $('#again').hidden = !had; go.disabled = false; if (!UI.busy()) go.focus();
    const start = async () => { wake(); ambience(AMB.EXT); started = true; $('#title').classList.add('off'); document.body.classList.remove('pre'); go.blur(); const to = S.floor || 'EXT'; S.floor = null; await travel(to); }; go.onclick = start; $('#again').onclick = () => { wipe(); start(); }; if (Q.has('floor')) start();
  } catch (e) { console.error(e); go.hidden = true; $('.lede').textContent = 'The halls need WebGL, and this browser won’t lend it. The whole Index is still open to you, every cat, place and thing.'; $('#toindex').classList.add('gold'); }
}
window.__TEMPLU__ = { g, S, UI, step, scan, get W() { return W; }, get me() { return me; }, get rig() { return rig; }, get npcs() { return npcs; }, get items() { return items; }, get near() { return near; }, use, travel, at, get busy() { return UI.busy() || travelling; } };
boot();
