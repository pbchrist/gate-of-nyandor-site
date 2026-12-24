// The camera's own moments: the opening, and the first sight of every floor.
// A shot is { from, to, look, toLook?, fov, dur }. A look of 'me' follows Leba. Shots drift for as long as the reader takes.
import * as THREE from '../vendor/three.module.js';
const V = (a) => new THREE.Vector3(...(a || [0, 0, 0]));
export const SHOTS = {
  hill: { from: [-15, 1.3, 17.5], to: [-11, 2.2, 16], look: [-3, 9, -22], toLook: [-3, 10.5, -22], fov: 50, dur: 14 },
  mountain: { from: [3, 1.3, 6], to: [-3, 1.8, 2], look: [-60, 24, -64], fov: 50, dur: 16 },
  friend: { from: [2.6, 2.6, 18.2], to: [1.6, 1.1, 16.4], look: 'me', fov: 46, dur: 9 },
  leba: { me: [1.5, .1, .55], to: [1.25, .05, .25], look: 'me', fov: 36, dur: 14 },
  leba3: { me: [1.1, -.1, .5], to: [1, -.05, .3], look: 'me', fov: 40, dur: 8 },
  guardian: { from: [-5.2, .5, -8.6], to: [-5.8, .6, -9.4], look: [-8.4, 5, -13.6], fov: 58, dur: 10 },
  guardian2: { from: [-6.2, 4.6, -9.2], to: [-6.7, 5.6, -10.2], look: [-8.3, 7.2, -15.6], fov: 42, dur: 7 },
  door: { from: [-1.8, 1.6, -12], to: [-.7, 3, -14.4], look: [0, 4.8, -22], toLook: [0, 4.5, -22], fov: 50, dur: 5 },
  pageface: { from: [1.75, 1.05, -2.1], to: [1.5, 1.0, -1.95], look: 'me', fov: 40, dur: 10 },
  pageface2: { from: [-1.5, 1.0, -1.9], to: [-1.25, .95, -1.75], look: 'me', fov: 36, dur: 10 },
  page: { from: [0, 2.3, -1.2], to: [0, 2.05, -1.45], look: [0, .5, -2.12], fov: 40, dur: 12 },
  vault: { from: [-3.6, 3.3, 3.6], to: [-2.6, 2.6, 2.9], look: [0, .7, -2], fov: 50, dur: 14 },
  vault2: { from: [2.4, 1.1, .8], to: [1.7, 1.2, 1.2], look: [0, .9, -2.4], fov: 48, dur: 14 },
  rise: { from: [0, 1.3, .9], to: [0, 3.3, 4.2], look: [0, .9, -2.2], toLook: [0, 1.9, -3], fov: 54, dur: 6 },
  doors: { from: [0, 1.5, 1.4], to: [0, 1.4, 0], look: [0, .75, -4.75], fov: 56, dur: 12 },
  leba2: { me: [1.7, .3, -.6], to: [1.9, .5, -.8], look: 'me', fov: 38, dur: 18 },
};
/** The first look at each floor. */
export const REVEAL = {
  F1: { from: [0, 6.2, 13.6], to: [0, 2.6, 6.5], look: [0, 3, -14], toLook: [0, 1.2, -12], fov: 62 },
  F2: { from: [-6.4, 4.6, 7.4], to: [-2.6, 2.2, 6.6], look: [2, 1, -3], toLook: [2.6, 1.2, -3], fov: 58 },
  F3: { from: [-1, 3.7, 11], to: [.4, 1.9, 7.6], look: [0, 1.6, -10], toLook: [0, 1.4, -10], fov: 60 },
  F4: { from: [0, 5.4, 7.2], to: [1.6, 2.2, 6.4], look: [0, .4, -1], toLook: [0, .8, -3], fov: 60 },
  F5: { from: [8.2, 3.7, 5.8], to: [5.5, 3, 5.6], look: [-3, .4, -2], toLook: [-4, .8, -2.4], fov: 60 },
  F6: { from: [2.4, 3.6, 8.6], to: [0, 2.3, 8.2], look: [0, 2.6, -10], toLook: [0, 1.4, -8], fov: 64 },
  B1: { from: [7.2, 4.6, 8.4], to: [3.6, 2.2, 7.4], look: [-2, .6, -2], toLook: [-1, .8, -1], fov: 58 },
  B2: { from: [-8, 4.6, 7.6], to: [-4.4, 2.4, 6.8], look: [1, .4, -1], toLook: [0, .7, -1], fov: 58 },
  B3: { from: [0, 5.6, 8.8], to: [0, 3, 7.4], look: [0, 0, -2], toLook: [0, .3, -1], fov: 62 },
  B4: { from: [1.4, 4, 9.4], to: [0, 2.6, 8.2], look: [0, .8, -4], toLook: [0, 1, -4], fov: 60 },
  B5: { from: [6.4, 4.6, 6.8], to: [3, 2, 6], look: [0, 1.2, -1], toLook: [0, 1.4, 0], fov: 54 },
  B6: { from: [3.4, 3.8, 11.8], to: [1.4, 1.9, 11.4], look: [-1, 1.2, 4], toLook: [0, 1.2, 2], fov: 58 },
};
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** Turns a shot into a function the camera can hold; `now` is the game's own clock. */
export function roll(s, me, now, W) {
  const t0 = now(), a = V(), b = V(), dur = s.dur || 5, h = V(); let swing = null;
  const ease = (k) => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, ALONG = (p, o) => { const y = me.yaw + (swing || 0); return p.set(h.x + Math.sin(y) * o[0] + Math.cos(y) * o[2], h.y + o[1], h.z + Math.cos(y) * o[0] - Math.sin(y) * o[2]); };
  return () => {
    const u = calm ? 1 : Math.min(1, (now() - t0) / dur), k = s.dur ? 1 - (1 - u) ** 2 : ease(u); me.head(h);
    if (s.me && swing === null) { let best = -1, pick = 0; for (const x of [0, .5, -.9, 1, -1.4, 1.5, -1.9]) { swing = x; const r = Math.min(W.ray(h, ALONG(a, s.me), .15, .5), W.ray(h, ALONG(a, s.to), .15, .5)); if (r > best + .05) { best = r; pick = x; } } swing = pick; } // if a wall is in the way, walk round her until there is room
    const pos = s.me ? ALONG(a, s.me).lerp(ALONG(b, s.to), k) : a.fromArray(s.from).lerp(b.fromArray(s.to), k); if (s.me) { const r = W.ray(h, pos, .15, .5); if (r < 1) pos.lerpVectors(h, pos.clone(), Math.max(.45, r - .06)); }
    const look = s.look === 'me' ? h.clone().add(V([0, s.dip || -.2, 0])) : V(s.look).lerp(V(s.toLook || s.look), k); return { pos, look, fov: s.fov };
  };
}
