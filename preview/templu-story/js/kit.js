// Everything the rooms are made of. A Builder collects thousands of small pieces and merges them
// into one mesh per material, so a crowded library still costs about twenty draw calls.
import * as THREE from '../vendor/three.module.js';
import { applyRift, gradeRift } from './rift.js';

const PI = Math.PI, TAU = PI * 2;
export const rng = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/* ================================================================== textures */
const TL = new THREE.TextureLoader(); const texCache = new Map();
export const pending = [];
export function tex(url, { srgb = true, repeat = true } = {}) {
  const k = url + srgb; if (texCache.has(k)) return texCache.get(k);
  let done; pending.push(new Promise((r) => { done = r; }));
  const t = TL.load(url, done, undefined, done); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; texCache.set(k, t); return t;
}
export function canvasTex(key, w, h, draw, repeat = false) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; texCache.set(key, t); return t;
}
const pal = { gold: '#e0b356', deep: '#2b1450', plum: '#5c2a86', wine: '#7a2440', teal: '#1f6d72', ink: '#1b1430', cream: '#eadfc4', blue: '#2c4c94', green: '#2f5f43', rust: '#a2532a' };
function paw(g, x, y, r) { g.beginPath(); g.ellipse(x, y + r * .35, r * .62, r * .5, 0, 0, TAU); g.fill(); for (const [a, b] of [[-.72, -.18], [-.27, -.62], [.27, -.62], [.72, -.18]]) { g.beginPath(); g.ellipse(x + a * r, y + b * r, r * .22, r * .3, a * .4, 0, TAU); g.fill(); } }
function eye(g, x, y, r, a, b) { g.fillStyle = a; g.beginPath(); g.moveTo(x - r * 1.5, y); g.quadraticCurveTo(x, y - r * 1.5, x + r * 1.5, y); g.quadraticCurveTo(x, y + r * 1.5, x - r * 1.5, y); g.fill(); g.fillStyle = b; g.beginPath(); g.ellipse(x, y, r * .17, r * .66, 0, 0, TAU); g.fill(); }
function star(g, x, y, r, n = 8) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * .38 : r, a = i * PI / n - PI / 2; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
/** Knotted pile: thousands of short tufts, a little lighter or darker than the dye. */
function pile(g, w, h) { for (let i = 0; i < 26000; i++) { const x = Math.random() * w, y = Math.random() * h, l = 3 + Math.random() * 5; g.fillStyle = Math.random() < .52 ? `rgba(0,0,0,${.05 + Math.random() * .13})` : `rgba(255,240,214,${.03 + Math.random() * .1})`; g.fillRect(x, y, 1.5, l); } g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); }
function weaveOver(g, w, h, a = .1) { g.globalAlpha = a; for (let y = 0; y < h; y += 3) { g.fillStyle = y % 6 ? '#000' : '#fff'; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 3) { g.fillStyle = x % 6 ? '#000' : '#fff'; g.fillRect(x, 0, 1, h); } g.globalAlpha = 1; }

export const T = {
  wood: () => canvasTex('wood', 512, 512, (g, w, h) => { const r = rng(4); g.fillStyle = '#8a5a36'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${r() > .5 ? '40,20,8' : '190,130,80'},${.05 + r() * .14})`; g.lineWidth = .5 + r() * 2; const y = r() * h, a = r() * 12; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + a, w * .6, y - a, w, y); g.stroke(); } for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(25,10,4,.55)'; g.fillRect(0, i * h / 4, w, 3); } }, true),
  book: () => canvasTex('book', 64, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); g.fillStyle = '#ffd98a'; for (const y of [10, 16, 96, 112]) g.fillRect(4, y, w - 8, 3); g.fillRect(18, 38, 28, 4); g.fillRect(22, 48, 20, 3); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 26, w, 2); g.fillRect(0, 88, w, 2); }),
  paper: () => canvasTex('paper', 256, 256, (g, w, h) => { const r = rng(8); g.fillStyle = '#e8d8b2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(120,80,30,${r() * .07})`; g.beginPath(); g.arc(r() * w, r() * h, r() * 26, 0, TAU); g.fill(); } g.fillStyle = 'rgba(50,28,14,.75)'; for (let y = 34; y < h - 24; y += 13) { let x = 26; while (x < w - 34) { const l = 6 + r() * 24; g.fillRect(x, y + r() * 1.5, l, 2.2); x += l + 6; } } }),
  scrollEnd: () => canvasTex('scrollEnd', 64, 64, (g, w) => { g.fillStyle = '#d9c391'; g.fillRect(0, 0, w, w); g.strokeStyle = '#7c5a2c'; g.lineWidth = 2; g.beginPath(); for (let a = 0; a < 26; a += .2) g.lineTo(32 + Math.cos(a) * a * 1.15, 32 + Math.sin(a) * a * 1.15); g.stroke(); }),
  rug: (k = 0) => canvasTex(`rug${k}`, 1024, 1536, (g, W, H) => { const w = 512, h = 768; g.save(); g.scale(2, 2);
    const P = [[pal.wine, pal.gold, pal.deep], [pal.deep, pal.gold, pal.teal], [pal.blue, pal.cream, pal.wine], [pal.green, pal.gold, pal.ink]][k % 4];
    g.fillStyle = P[0]; g.fillRect(0, 0, w, h); g.fillStyle = P[2]; g.fillRect(26, 26, w - 52, h - 52); g.fillStyle = P[1]; g.fillRect(40, 40, w - 80, h - 80); g.fillStyle = P[0]; g.fillRect(46, 46, w - 92, h - 92);
    g.fillStyle = P[1]; for (let x = 62; x < w - 50; x += 34) { paw(g, x, 68, 11); paw(g, x, h - 68, 11); } for (let y = 104; y < h - 90; y += 34) { paw(g, 68, y, 11); paw(g, w - 68, y, 11); }
    g.fillStyle = P[2]; g.fillRect(94, 94, w - 188, h - 188); g.strokeStyle = P[1]; g.lineWidth = 5; g.strokeRect(100, 100, w - 200, h - 200);
    for (let q = 6; q > 0; q--) { g.fillStyle = [P[1], P[0], P[2]][q % 3]; g.beginPath(); const s = q * 26; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rr = s * (i % 2 ? .78 : 1); g.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr * 1.35); } g.fill(); }
    eye(g, w / 2, h / 2, 26, P[1], '#120a1c'); g.fillStyle = P[1]; for (const [x, y] of [[150, 160], [w - 150, 160], [150, h - 160], [w - 150, h - 160]]) star(g, x, y, 26); g.restore(); pile(g, W, H);
  }),
  /** Round floors of cut stone: a star, the eye, the three suns, a ring of paws. One colouring for each element, and one for the Guild. */
  inlay: (k = 0) => canvasTex(`inlay${k}`, 1024, 1024, (g, w) => {
    const P = [['#a8542c', '#f0d2a0', '#5a2a1c'], ['#8fa6c4', '#f6f0e2', '#33425e'], ['#a62c38', '#ffd08a', '#4a1424'], ['#1f7f86', '#d8f0e6', '#123c50'], ['#e6d3b0', '#7a3f9e', '#3a2350']][k % 5], c = w / 2, r = rng(60 + k), R = c - 4;
    const disc = (q, col) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, q, 0, TAU); g.fill(); }, line = (q, lw, col = pal.gold) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(c, c, q, 0, TAU); g.stroke(); };
    disc(R, P[2]); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU; g.fillStyle = i % 2 ? P[0] : P[1]; g.beginPath(); g.arc(c, c, R - 10, a, b); g.arc(c, c, R - 46, b, a, true); g.fill(); } line(R - 6, 8); line(R - 50, 7);
    g.fillStyle = P[1]; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.save(); g.translate(c + Math.cos(a) * (R - 92), c + Math.sin(a) * (R - 92)); g.rotate(a + PI / 2); i % 2 ? star(g, 0, 0, 20, 4) : paw(g, 0, 0, 25); g.restore(); } line(R - 134, 7);
    disc(R - 140, P[0]); for (let q = 0; q < 2; q++) { g.fillStyle = q ? P[1] : P[2]; g.save(); g.translate(c, c); g.rotate(q ? 0 : PI / 8); star(g, 0, 0, R - 146 - q * 24, 8); g.restore(); }
    disc(168, P[2]); line(168, 7); for (let i = 0; i < 3; i++) { const a = -PI / 2 + (i - 1) * .62; g.fillStyle = P[1]; g.beginPath(); g.arc(c + Math.cos(a) * 118, c + Math.sin(a) * 118, i === 1 ? 26 : 18, 0, TAU); g.fill(); } eye(g, c, c + 24, 58, P[1], '#140a1e');
    for (let i = 0; i < 700; i++) { g.fillStyle = r() > .5 ? `rgba(255,245,225,${r() * .06})` : `rgba(10,0,20,${r() * .1})`; g.beginPath(); g.arc(r() * w, r() * w, 6 + r() * 34, 0, TAU); g.globalCompositeOperation = 'source-atop'; g.fill(); }
    g.strokeStyle = 'rgba(20,8,26,.5)'; for (let i = 0; i < 26; i++) { let x = r() * w, y = r() * w; g.lineWidth = .8 + r() * 1.6; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) g.lineTo(x += (r() - .5) * 90, y += (r() - .5) * 90); g.stroke(); } g.globalCompositeOperation = 'source-over';
  }),
  tap: (k = 0) => canvasTex(`tap${k}`, 384, 768, (g, w, h) => {
    const P = [[pal.plum, pal.gold], [pal.wine, pal.cream], [pal.teal, pal.gold], [pal.blue, pal.gold], [pal.ink, '#b88df0'], [pal.rust, pal.cream]][k % 6]; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P[0]); gr.addColorStop(1, '#180c28'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = P[1]; g.lineWidth = 7; g.strokeRect(20, 20, w - 40, h - 40); g.lineWidth = 2; g.strokeRect(32, 32, w - 64, h - 64); g.fillStyle = P[1];
    const c = w / 2; if (k % 6 === 0) { eye(g, c, 270, 74, P[1], '#1a0c2c'); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.save(); g.translate(c, 270); g.rotate(a); g.fillRect(-3, -168, 6, 34); g.restore(); } }
    if (k % 6 === 1) { g.lineWidth = 16; g.strokeStyle = P[1]; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(c - d * 100, 160); g.quadraticCurveTo(c + d * 40, 260, c + d * 90, 400); g.stroke(); } paw(g, c, 480, 54); }
    if (k % 6 === 2) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU - PI / 2; star(g, c + Math.cos(a) * 104, 290 + Math.sin(a) * 104, 24, 5); } paw(g, c, 290, 56); }
    if (k % 6 === 3) { for (const [x, y, r] of [[c - 74, 240, 32], [c, 200, 44], [c + 74, 240, 32]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.beginPath(); g.moveTo(50, 470); g.lineTo(150, 320); g.lineTo(200, 390); g.lineTo(260, 300); g.lineTo(w - 50, 470); g.fill(); }
    if (k % 6 === 4) { for (let i = 0; i < 6; i++) { g.lineWidth = 9 - i; g.strokeStyle = P[1]; g.beginPath(); g.arc(c, 280, 26 + i * 20, i, i + 4.6); g.stroke(); } }
    if (k % 6 === 5) { for (let i = 0; i < 4; i++) { g.save(); g.translate(c - 78 + i * 52, 200); g.rotate(.16); g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(0, 130, 5, 250); g.quadraticCurveTo(16, 130, 9, 0); g.fill(); g.restore(); } }
    for (let i = 0; i < 5; i++) star(g, 74 + i * 59, h - 120 + (i % 2) * 22, 16); g.fillRect(60, h - 170, w - 120, 4); weaveOver(g, w, h, .13);
  }),
  /** Leaded windows. 0: three suns over Mount Sylvest. 1: the Eye. 2: a cat who has been sitting there for three thousand years. */
  glass: (k = 0) => canvasTex(`glass${k}`, 384, 768, (g, w, h) => {
    const r = rng(31 + k), lead = '#160c1e', cx = w / 2, fy = [h * .5, h * .4, h * .3][k];
    const shade = (hex, d) => { const c = new THREE.Color(hex), o = { h: 0, s: 0, l: 0 }; c.getHSL(o, THREE.SRGBColorSpace); return `#${c.setHSL(o.h + (r() - .5) * .03, o.s, Math.max(.06, Math.min(.93, o.l + d)), THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace)}`; };
    const piece = (pts, col, lw = 5) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); const x0 = pts[0][0], y0 = pts[0][1], gr = g.createLinearGradient(x0, y0, x0 + 60, y0 + 90); gr.addColorStop(0, shade(col, .07)); gr.addColorStop(1, shade(col, -.06)); g.fillStyle = gr; g.fill(); g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = lead; g.stroke(); };
    const disc = (x, y, q, col, n = 1) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, p = n > 1 ? [[x, y]] : []; for (let t = 0; t <= 12; t++) p.push([x + Math.cos(a + (b - a) * t / 12) * q, y + Math.sin(a + (b - a) * t / 12) * q]); piece(p, col, 5); } };
    const sky = [['#ffb347', '#ff8f6b', '#e0628a', '#9a4fc4', '#5a3aa8', '#33327e'], ['#ffd27a', '#c77dff', '#8a45e0', '#5b2fb8', '#2f6f9c', '#2a2466'], ['#fff0c0', '#ffc46b', '#5fb3c9', '#3a78b8', '#3c4aa6', '#2c2a72']][k];
    const rays = 18, rings = [0, 74, 138, 212, 300, 400, 620]; for (let q = rings.length - 2; q >= 0; q--) for (let i = 0; i < rays; i++) { const o = q % 2 * .5, a = (i + o) / rays * TAU, b = (i + 1 + o) / rays * TAU, R0 = rings[q], R1 = rings[q + 1] + (i % 2 ? 14 : -8), pt = (R, t) => [cx + Math.cos(t) * R, fy + Math.sin(t) * R * 1.12]; piece([pt(R0, a), pt(R1, a), pt(R1 * 1.03, (a + b) / 2), pt(R1, b), pt(R0, b)], sky[Math.min(5, q + (i % 3 === 0 && q > 1 ? -1 : 0))], 4); }
    if (k === 0) { disc(cx, fy - 6, 58, '#ffcf5c', 8); disc(cx, fy - 6, 34, '#fff0b8'); disc(cx + 98, fy - 88, 30, '#ff7468'); disc(cx - 92, fy - 118, 21, '#8fc6ff');
      const M = [[-10, h], [0, h * .72], [70, h * .6], [120, h * .66], [cx - 6, h * .43], [cx + 46, h * .53], [cx + 80, h * .5], [w - 40, h * .64], [w + 10, h * .7], [w + 10, h]]; for (let i = 0; i < M.length - 1; i++) { const [x0, y0] = M[i], [x1, y1] = M[i + 1], m = (x0 + x1) / 2; piece([[x0, y0], [x1, y1], [x1 + 6, h * .8], [m, h * .84], [x0 - 4, h * .8]], i % 2 ? '#6a4bb0' : '#4a3490'); } for (const [x, y, q] of [[cx - 6, h * .43, 34], [70, h * .6, 18], [cx + 80, h * .5, 20]]) piece([[x, y], [x + q, y + q * 1.35], [x + q * .3, y + q], [x - q * .2, y + q * 1.6], [x - q * .9, y + q * 1.3]], '#eef0ff');
      for (let y = 0; y < 4; y++) for (let x = -1; x < 5; x++) { const u = w / 4, X = x * u + y % 2 * u / 2, Y = h * .8 + y * h * .055; piece([[X, Y + 14], [X + u / 2, Y], [X + u, Y + 14], [X + u, Y + h * .055 + 14], [X + u / 2, Y + h * .055], [X, Y + h * .055 + 14]], ['#3f8f7a', '#2f6fa0', '#57a886', '#2c5490'][(x + y + 8) % 4]); } }
    if (k === 1) { const E = (q, col) => { const n = 24, p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([cx - q * 1.55 + t * q * 3.1, fy - Math.sin(t * PI) * q]); } for (let i = 1; i < n; i++) { const t = 1 - i / n; p.push([cx - q * 1.55 + t * q * 3.1, fy + Math.sin(t * PI) * q]); } piece(p, col, 6); }; E(104, '#ffd98a'); E(84, '#fff1cf'); disc(cx, fy, 60, '#8a3fe0', 10); disc(cx, fy, 42, '#b06bff', 10); piece([[cx, fy - 56], [cx + 12, fy], [cx, fy + 56], [cx - 12, fy]], '#1a0a2a');
      for (const [x, y, a, b] of [[cx, h * .79, 34, 28], [cx - 48, h * .74, 14, 19], [cx - 17, h * .7, 14, 19], [cx + 17, h * .7, 14, 19], [cx + 48, h * .74, 14, 19]]) { const p = []; for (let t = 0; t < 14; t++) p.push([x + Math.cos(t / 14 * TAU) * a, y + Math.sin(t / 14 * TAU) * b]); piece(p, '#ffd27a'); } }
    if (k === 2) { disc(cx, fy, 96, '#fff3cf', 12); disc(cx, fy, 58, '#ffffff', 1); const C = '#5a2f9a', D = '#7b49c4', b = h * .9;
      piece([[cx + 60, b], [cx + 128, b - 14], [cx + 142, b - 74], [cx + 112, b - 110], [cx + 100, b - 92], [cx + 116, b - 66], [cx + 104, b - 36], [cx + 50, b - 34]], D); piece([[cx, h * .44], [cx + 46, h * .52], [cx + 78, h * .68], [cx + 84, b], [cx, b]], C); piece([[cx, h * .44], [cx - 46, h * .52], [cx - 70, h * .68], [cx - 66, b], [cx, b]], D); piece([[cx - 28, h * .62], [cx + 24, h * .62], [cx + 14, b], [cx - 26, b]], '#8f63d6'); piece([[cx - 52, h * .4], [cx - 58, h * .25], [cx - 22, h * .31], [cx + 22, h * .31], [cx + 58, h * .25], [cx + 52, h * .4], [cx + 26, h * .465], [cx - 26, h * .465]], C); for (const q of [-1, 1]) piece([[cx + q * 10, h * .385], [cx + q * 26, h * .365], [cx + q * 42, h * .378], [cx + q * 26, h * .398]], '#ffd75c', 3);
      for (let x = -1; x < 5; x++) piece([[x * 86 + 20, b], [x * 86 + 106, b], [x * 86 + 90, h], [x * 86 + 4, h]], x % 2 ? '#c8563e' : '#e09a3c'); }
    g.lineWidth = 12; g.strokeStyle = lead; g.strokeRect(4, 4, w - 8, h - 8); g.globalAlpha = .1; for (let i = 0; i < 260; i++) { g.fillStyle = r() > .5 ? '#fff' : '#201030'; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 26, 2 + r() * 7, r() * 3, 0, TAU); g.fill(); } g.globalAlpha = 1; const v = g.createRadialGradient(cx, fy, 40, cx, fy, h * .62); v.addColorStop(0, 'rgba(255,240,205,.2)'); v.addColorStop(.4, 'rgba(255,240,205,0)'); v.addColorStop(1, 'rgba(18,6,40,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  }),
  lawn: () => canvasTex('lawn', 512, 512, (g, w, h) => { const r = rng(77); g.fillStyle = '#3d6b45'; g.fillRect(0, 0, w, h); for (let i = 0; i < 15000; i++) { const x = r() * w, y = r() * h, l = 5 + r() * 12, a = (r() - .5) * 1.1; g.strokeStyle = ['#2c5236', '#4f8650', '#6fa85c', '#355f4c', '#86b868', '#48407a'][(r() * 5.25) | 0]; g.globalAlpha = .35 + r() * .5; g.lineWidth = .8 + r() * 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke(); } g.globalAlpha = .9; for (let i = 0; i < 150; i++) { g.fillStyle = ['#e6d4ff', '#ffd6ea', '#ffe9a8'][i % 3]; const x = r() * w, y = r() * h; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257) * 2.1, y + Math.sin(q * 1.257) * 2.1, 1.5, 0, TAU); g.fill(); } } g.globalAlpha = 1; }, true),
  coffer: () => canvasTex('coffer', 512, 512, (g, w) => { const r = rng(11); g.fillStyle = '#39206a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,226,160,${.3 + r() * .7})`; star(g, 40 + r() * 432, 40 + r() * 432, 1.5 + r() * 6, 4); } g.strokeStyle = '#d9a94c'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, w - 28); g.lineWidth = 3; g.strokeRect(32, 32, w - 64, w - 64); g.fillStyle = '#d9a94c'; star(g, 256, 256, 92, 12); g.fillStyle = '#39206a'; g.beginPath(); g.arc(256, 256, 46, 0, TAU); g.fill(); eye(g, 256, 256, 26, '#f3d48a', '#1a0c2c'); }, true),
  board: () => canvasTex('board', 512, 320, (g, w, h) => { g.fillStyle = '#24382f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(240,240,225,.85)'; g.lineWidth = 2.4; for (const [x, k] of [[90, 3], [200, 4], [310, 5], [420, 6]]) { g.beginPath(); for (let i = 0; i <= k; i++) g.lineTo(x + Math.cos(i / k * TAU - PI / 2) * 34, 90 + Math.sin(i / k * TAU - PI / 2) * 34); g.stroke(); } g.beginPath(); for (let i = 0; i < 200; i++) g.lineTo(40 + i * 2.1, 210 + Math.sin(i * .11) * 26 * Math.exp(-i * .006)); g.stroke(); g.fillStyle = 'rgba(240,240,225,.8)'; const r = rng(3); for (let y = 262; y < 300; y += 14) { let x = 50; while (x < 440) { const l = 8 + r() * 26; g.fillRect(x, y, l, 2.4); x += l + 7; } } }),
  marble: () => canvasTex('marble', 1024, 1024, (g, w) => { // dressed amethyst: cloudy, veined, with fine tooling marks
    const r = rng(61); g.fillStyle = '#d9d2e4'; g.fillRect(0, 0, w, w); const wrap = (x, y, R, f) => { for (const a of [0, -w, w]) for (const b of [0, -w, w]) if (x + a > -R && x + a < w + R && y + b > -R && y + b < w + R) f(x + a, y + b); };
    for (let i = 0; i < 190; i++) { const x = r() * w, y = r() * w, R = 30 + r() * 150, d = r() > .5; wrap(x, y, R, (X, Y) => { const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, d ? 'rgba(255,248,255,.2)' : 'rgba(92,62,130,.17)'); q.addColorStop(1, 'rgba(120,90,150,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, R * 2, R * 2); }); }
    for (let i = 0; i < 34; i++) { let x = r() * w, y = r() * w, a = r() * TAU; const lt = r() > .45, pts = [[x, y]]; for (let k = 0; k < 40; k++) { a += (r() - .5) * .75; x += Math.cos(a) * 15; y += Math.sin(a) * 15; pts.push([x, y]); } for (const [c, l] of [[lt ? 'rgba(255,250,255,.16)' : 'rgba(70,40,110,.12)', 7], [lt ? 'rgba(255,252,255,.6)' : 'rgba(74,44,112,.42)', 1.5]]) for (const X of [0, -w, w]) for (const Y of [0, -w, w]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); pts.forEach(([p, q]) => g.lineTo(p + X, q + Y)); g.stroke(); } }
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() > .5 ? 'rgba(255,255,255,.13)' : 'rgba(50,30,80,.13)'; g.fillRect(r() * w, r() * w, 1 + r() * 2, 1 + r() * 2); }
  }, true),
  spray: () => canvasTex('spray', 256, 256, (g, w) => { // one spray of leaves, painted pale so the tree can dye it
    const r = rng(77); g.lineCap = 'round'; for (let k = 0; k < 7; k++) { const a = -PI / 2 + (k - 3) * .62 + (r() - .5) * .2, L = 96 + r() * 22; let x = w / 2, y = w / 2 + 22; for (let i = 0; i < 9; i++) { const t = i / 9, nx = w / 2 + Math.cos(a + t * .25) * L * t, ny = w / 2 + 22 + Math.sin(a + t * .25) * L * t; g.strokeStyle = '#6a5248'; g.lineWidth = 3 - t * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny;
      for (const d of [-1, 1]) { const q = a + d * (.75 + r() * .4), l = 20 + r() * 13, v = 150 + r() * 105 | 0; g.save(); g.translate(x, y); g.rotate(q); const f = g.createLinearGradient(0, -6, 0, 6); f.addColorStop(0, `rgb(${v},${v},${v})`); f.addColorStop(.5, `rgb(${v * .72 | 0},${v * .72 | 0},${v * .72 | 0})`); f.addColorStop(.52, `rgb(${v * .9 | 0},${v * .9 | 0},${v * .9 | 0})`); g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -8, l, 0); g.quadraticCurveTo(l * .45, 8, 0, 0); g.fill(); g.restore(); } } } }),
  glow: () => canvasTex('glow', 128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.42)'); q.addColorStop(.6, 'rgba(255,255,255,.1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }),
  blob: () => canvasTex('blob', 128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 18, 64, 64, 64); q.addColorStop(0, 'rgba(0,0,0,.9)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }),
};
/** Text painted on a canvas: signs, folios, claw-script. */
export function textTex(key, lines, { w = 512, h = 512, font = '"IM Fell English"', size = 30, color = '#2a1608', bg = null, align = 'center', lh = 1.25, pad = 30 } = {}) {
  return canvasTex(`txt:${key}`, w, h, (g) => {
    if (bg === 'paper') g.drawImage(blankPaper(), 0, 0, w, h); else if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = color; g.font = `${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
    const out = []; for (const L of [].concat(lines)) { let cur = ''; for (const wd of String(L).split(' ')) { const t = cur ? `${cur} ${wd}` : wd; if (g.measureText(t).width > w - pad * 2 && cur) { out.push(cur); cur = wd; } else cur = t; } out.push(cur); }
    const y0 = h / 2 - (out.length - 1) * size * lh / 2; out.forEach((t, i) => g.fillText(t, align === 'center' ? w / 2 : pad, y0 + i * size * lh));
  });
}
let _bp; function blankPaper() { if (_bp) return _bp; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(9); g.fillStyle = '#e9dab6'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,80,30,${r() * .06})`; g.beginPath(); g.arc(r() * 256, r() * 256, r() * 30, 0, TAU); g.fill(); } const q = g.createRadialGradient(128, 128, 80, 128, 128, 190); q.addColorStop(0, 'rgba(90,50,10,0)'); q.addColorStop(1, 'rgba(90,50,10,.45)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); return _bp = c; }

/* ================================================================== materials */
export const AMETHYST = { uT: { value: 0 }, uHum: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uPave: { value: new THREE.Color(1, 1, 1) } };
function crystalWall(m, boost, glow, pave = false) { // stone that is lit from behind
  const rift = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, AMETHYST, { uBoost: { value: boost }, uBack: { value: new THREE.Color(glow) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; uniform float uT,uHum,uBoost; uniform vec3 uBack,uTint,uPave;
float wh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float wn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <map_fragment>', pave ? `#include <map_fragment>
{ float lm=dot(diffuseColor.rgb,vec3(.34,.4,.26)), gd=smoothstep(.0,.09,diffuseColor.r-diffuseColor.b); diffuseColor.rgb=mix(mix(vec3(lm),diffuseColor.rgb,.22)*uPave,diffuseColor.rgb*1.25,gd)*uBoost; } // paving is a plainer stone than the walls, with its gold left alone` : '#include <map_fragment>\ndiffuseColor.rgb*=uBoost*uTint;')
      .replace('#include <emissivemap_fragment>', `
float n1=wn(vWp*.55+vec3(0.,uT*.05,0.)), n2=wn(vWp*1.7-vec3(uT*.04)); float vein=pow(1.-abs(n1*2.-1.),5.)*.8+pow(1.-abs(n2*2.-1.),9.)*.6;
totalEmissiveRadiance+=uBack*uTint*(.25+vein*uHum)*(.35+diffuseColor.r*2.4);`);
    if (rift) rift(s);
  };
}
const M = new Map();
/** Every floor is cut from its own amethyst: wine-dark for the battles, moonwater for the Cloister, garnet where the books are locked up. */
export function cut(t = [1, 1, 1], pave = [1.15, 1.02, .9]) { AMETHYST.uTint.value.setRGB(...t); AMETHYST.uPave.value.setRGB(...pave); const pale = new THREE.Color('#f6e6d6'); for (const [k, m] of M) if (k.startsWith('stone')) m.color.copy(pale).multiply(new THREE.Color(...t.map((v) => 1 + (v - 1) * .6))); }
export function mat(key) {
  if (M.has(key)) return M.get(key);
  const [name, stream] = key.split('@'); let m; const S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const [kind, arg] = name.split(':');
  const nm = (k, s) => { const t = tex(`./assets/tex/${k}.webp`, { srgb: false }); return { normalMap: t, normalScale: new THREE.Vector2(s, s) }; };
  switch (kind) {
    case 'wall': m = S({ map: tex('./assets/tex/tex-amethyst-geode.webp'), ...nm('tex-amethyst-wall-normal', 1), roughnessMap: tex('./assets/tex/tex-amethyst-wall-rough.webp', { srgb: false }), roughness: .75, metalness: .05, envMapIntensity: .6 }); break;
    case 'floor': m = S({ map: tex('./assets/tex/tex-amethyst-floor.webp'), ...nm('tex-amethyst-floor-normal', .7), roughnessMap: tex('./assets/tex/tex-amethyst-floor-rough.webp', { srgb: false }), roughness: .55, metalness: .1, envMapIntensity: .9 }); break;
    case 'stone': m = S({ map: T.marble(), color: '#e8dcf8', roughness: .62, metalness: .04, ...nm('tex-amethyst-wall-normal', .6) }); break;
    case 'gold': m = S({ roughness: .32, metalness: .82, envMapIntensity: 1.5 }); break;
    case 'iron': m = S({ roughness: .48, metalness: .7 }); break;
    case 'wood': m = S({ map: T.wood(), roughness: .6, metalness: 0 }); break;
    case 'book': m = S({ map: T.book(), roughness: .62 }); break;
    case 'plain': m = S({ roughness: .8 }); break;
    case 'gloss': m = S({ roughness: .22, metalness: .02, envMapIntensity: 1.2 }); break;
    case 'cloth': m = S({ roughness: .95, side: THREE.DoubleSide }); break;
    case 'paper': m = S({ map: T.paper(), roughness: .9, side: THREE.DoubleSide }); break;
    case 'scrollEnd': m = S({ map: T.scrollEnd(), roughness: .9 }); break;
    case 'rug': m = S({ map: T.rug(+arg), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }); break;
    case 'inlay': m = S({ map: T.inlay(+arg), color: '#c9bdb6', roughness: .5, metalness: .06, envMapIntensity: .8, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1 }); break;
    case 'tap': m = S({ map: T.tap(+arg), roughness: .95, side: THREE.DoubleSide }); break;
    case 'coffer': m = S({ map: T.coffer(), roughness: .8, emissive: '#ffffff', emissiveMap: T.coffer(), emissiveIntensity: .16 }); break;
    case 'board': m = S({ map: T.board(), roughness: .9 }); break;
    case 'door': m = S({ map: tex('./assets/tex/tex-oak-door.webp'), roughness: .7 }); break;
    case 'art': { const t = tex(`./assets/art/${arg}.webp`, { repeat: false }); m = S({ map: t, roughness: .6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .3 }); break; }
    case 'lawn': m = S({ map: T.lawn(), roughness: 1, envMapIntensity: .3 }); break;
    case 'glass': m = new THREE.MeshBasicMaterial({ map: T.glass(+arg), vertexColors: true }); break;
    case 'crystal': m = S({ roughness: .12, metalness: .05, emissive: '#7a3ce0', emissiveIntensity: .75, flatShading: true, envMapIntensity: 1.6 }); break;
    case 'jar': m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .05, metalness: 0, transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2 }); break;
    case 'glow': m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }); break;
    case 'pool': m = new THREE.MeshBasicMaterial({ map: T.glow(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false }); break;
    case 'shade': m = new THREE.MeshBasicMaterial({ map: T.blob(), color: '#0a0414', transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); break;
    case 'foliage': m = S({ map: T.spray(), alphaTest: .42, roughness: .85, side: THREE.DoubleSide, envMapIntensity: .7 }); break;
    case 'leaf': m = S({ roughness: .8, side: THREE.DoubleSide }); break;
    case 'txt': m = S({ map: texCache.get(name), transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }); break;
    case 'runes': m = new THREE.MeshBasicMaterial({ map: texCache.get(`txt:${arg}`), transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); break;
    default: throw new Error(`no material ${key}`);
  }
  if (stream) { m.userData.stream = stream; m.onBeforeCompile = (s) => applyRift(s, m); }
  if (kind === 'wall') crystalWall(m, 2.1, '#5a2aa8'); if (kind === 'floor') crystalWall(m, 2.5, '#120a1c', true);
  if (!stream && !/^(pool|shade|glow|runes|jar)$/.test(kind)) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was?.call(m, s, r); gradeRift(s); }; }
  m.customProgramCacheKey = () => `${kind}${stream ? 'R' : ''}`; m.name = key; M.set(key, m); return m;
}

/* ================================================================== prototypes */
const G = new Map(); const geo = (k, f) => { if (!G.has(k)) { let g = f(); if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); G.set(k, g); } return G.get(k); };
export const P = {
  box: () => geo('box', () => new THREE.BoxGeometry(1, 1, 1)),
  bev: () => geo('bev', () => { const s = new THREE.Shape(), b = .04; s.moveTo(-.5 + b, -.5); s.lineTo(.5 - b, -.5); s.lineTo(.5, -.5 + b); s.lineTo(.5, .5 - b); s.lineTo(.5 - b, .5); s.lineTo(-.5 + b, .5); s.lineTo(-.5, .5 - b); s.lineTo(-.5, -.5 + b); const g = new THREE.ExtrudeGeometry(s, { depth: 1 - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0, bevelSegments: 1 }); g.translate(0, 0, -.5 + b); return g; }),
  plane: () => geo('plane', () => new THREE.PlaneGeometry(1, 1)),
  cyl: (n = 14) => geo(`cyl${n}`, () => new THREE.CylinderGeometry(.5, .5, 1, n)),
  cone: (n = 12) => geo(`cone${n}`, () => new THREE.ConeGeometry(.5, 1, n)),
  sph: () => geo('sph', () => new THREE.SphereGeometry(.5, 16, 12)),
  tor: (t = .08) => geo(`tor${t}`, () => new THREE.TorusGeometry(.5, t, 8, 28)),
  poly: (k) => geo(`poly${k}`, () => [new THREE.TetrahedronGeometry(.5), new THREE.OctahedronGeometry(.5), new THREE.DodecahedronGeometry(.5), new THREE.IcosahedronGeometry(.5), new THREE.BoxGeometry(.7, .7, .7)][k % 5]),
  lathe: (k, pts, n = 20) => geo(`lathe${k}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n)),
  shard: () => geo('shard', () => { const g = new THREE.CylinderGeometry(.32, .5, .72, 6); g.translate(0, .36, 0); const c = new THREE.ConeGeometry(.32, .34, 6); c.translate(0, .89, 0); return merge([g, c]); }),
  /** A block whose walls lean in: a and b are how much of its width and depth are left at the top. */
  batter: (a, b) => geo(`batter${a}:${b}`, () => { const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * a); p.setZ(i, p.getZ(i) * b); } g.computeVertexNormals(); return g; }),
  arch: () => geo('arch', () => { // pointed arch band, opening 1 wide, springing at 0, apex .95
    const s = new THREE.Shape(); s.moveTo(-.62, 0); s.bezierCurveTo(-.62, .5, -.3, .9, 0, 1.12); s.bezierCurveTo(.3, .9, .62, .5, .62, 0); s.lineTo(.5, 0); s.bezierCurveTo(.5, .42, .24, .76, 0, .95); s.bezierCurveTo(-.24, .76, -.5, .42, -.5, 0); s.lineTo(-.62, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -.5); }),
  archfill: () => geo('archfill', () => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.bezierCurveTo(-.5, .42, -.24, .76, 0, .95); s.bezierCurveTo(.24, .76, .5, .42, .5, 0); s.lineTo(-.5, 0); const g = new THREE.ShapeGeometry(s, 14); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) + .5, .62 + u.getY(i) * .4); return g; }),
  /** A window in two parts that share one picture: the straight light, and the point above it. */
  light: () => geo('light', () => { const g = new THREE.PlaneGeometry(1, 1), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * .73); return g; }),
  lightTop: () => geo('lightTop', () => { const g = P.archfill().clone(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, .73 + (u.getY(i) - .62) / .38 * .27); return g; }),
  tuft: () => geo('tuft', () => { const r = rng(64), out = []; for (let i = 0; i < 7; i++) { const g = new THREE.PlaneGeometry(.05, 1, 1, 2).translate(0, .5, 0), p = g.attributes.position, a = i * .9 + r(), H = .6 + r() * .5; for (let j = 0; j < p.count; j++) { const y = p.getY(j); p.setX(j, p.getX(j) * (1.05 - y)); p.setZ(j, y * y * (.25 + r() * .1)); p.setY(j, y * H); } g.rotateY(a); g.translate(Math.cos(a) * .12, 0, Math.sin(a) * .12); g.computeVertexNormals(); out.push(g); } return merge(out); }),
  spandrel: () => geo('spandrel', () => { const s = new THREE.Shape(); s.moveTo(-.62, 0); s.lineTo(-.62, 1.2); s.lineTo(.62, 1.2); s.lineTo(.62, 0); s.bezierCurveTo(.62, .5, .3, .9, 0, 1.12); s.bezierCurveTo(-.3, .9, -.62, .5, -.62, 0); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -.5); }),
  cloth: () => geo('cloth', () => { const g = new THREE.PlaneGeometry(1, 1, 14, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * .028 * (.6 - p.getY(i) * .8)); g.computeVertexNormals(); return g; }),
  /** A loose ball of leaf sprays. Its normals point out from the middle, so it shades like one soft mass. */
  crown: (k = 0) => geo(`crown${k}`, () => { const r = rng(500 + k), N = 46, out = []; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 1.75, a = i * 2.39996 + r(), q = Math.sqrt(Math.max(0, 1 - y * y)), d = .3 + r() * .2, n = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), g = new THREE.PlaneGeometry(.62, .62); const u = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().add(new THREE.Vector3(r() - .5, r() * .7, r() - .5)).normalize()); g.rotateZ(r() * TAU).applyQuaternion(u).translate(n.x * d, n.y * d, n.z * d); const p = g.attributes.position, m = g.attributes.normal; for (let j = 0; j < 4; j++) { const v = new THREE.Vector3(p.getX(j), p.getY(j) + .12, p.getZ(j)).normalize(); m.setXYZ(j, v.x, v.y, v.z); } out.push(g); } return merge(out); }),
  /** A trunk that leans and tapers, with roots, five limbs and bark ridges. */
  trunk: (k = 0) => geo(`trunk${k}`, () => { const r = rng(900 + k), out = [], limb = (pts, r0, r1, n) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 14, 1, n, false), p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i <= 14; i++) { const t = i / 14, o = c.getPointAt(t), w = (r0 + (r1 - r0) * Math.pow(t, .7)) * (1 + (r0 > .03 ? Math.pow(1 - t, 9) * 1.1 : 0)); for (let j = 0; j <= n; j++) { const q = i * (n + 1) + j, e = w * (1 + (r0 > .03 ? .13 * Math.sin(j / n * TAU * 5 + t * 4) : 0)); p.setXYZ(q, o.x + m.getX(q) * e, o.y + m.getY(q) * e, o.z + m.getZ(q) * e); } } g.computeVertexNormals(); out.push(g); return c; };
    const V = (x, y, z) => new THREE.Vector3(x, y, z), b = (r() - .5) * .12, c = limb([V(0, -.01, 0), V(b, .2, .02), V(-b * .7, .42, -.03), V(b * .5, .66, .02), V(0, .86, 0)], .036, .01, 15); for (let i = 0; i < 6; i++) { const t = .42 + i * .075, o = c.getPointAt(t), a = i * 2.4 + k, L = .24 - i * .02; limb([o, V(o.x + Math.cos(a) * L * .5, o.y + .06, o.z + Math.sin(a) * L * .5), V(o.x + Math.cos(a) * L, o.y + .16, o.z + Math.sin(a) * L)], .014, .004, 6); } return merge(out); }),
  leaf: () => geo('leaf', () => { const g = new THREE.PlaneGeometry(.22, 1, 1, 5).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * Math.sin(Math.min(1, y * .9 + .12) * PI)); p.setZ(i, y * y * .7); p.setY(i, y - y * y * .35); } g.computeVertexNormals(); return g; }),
  open: () => geo('open', () => { const n = 10, pos = [], uv = []; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = (t) => Math.sin(t * PI * .55) * .09 * (1 - t * .55); const q = [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]; for (const [t, v] of s > 0 ? q.map((_, k) => q[5 - k]) : q) { pos.push(s * t * .5, f(t), v - .5); uv.push(s > 0 ? .5 + t * .5 : .5 - t * .5, 1 - v); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }),
};
function merge(list) { list = list.map((g) => g.index ? g.toNonIndexed() : g); const n = list.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const [k, c] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * c); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, c)); } return out; }

/* ================================================================== builder */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Matrix3();
export class Builder {
  constructor(seed = 1) { this.batch = new Map(); this.stack = [new THREE.Matrix4()]; this.boxes = []; this.lights = []; this.glows = []; this.anims = []; this.extra = new THREE.Group(); this.insts = new Map(); this.r = rng(seed); this.stream = null; this.spots = {}; this.zones = []; this.soft = []; }
  get M() { return this.stack[this.stack.length - 1]; }
  at(x, y, z, ry, f) { const m = new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z); this.stack.push(this.M.clone().multiply(m)); f(this); this.stack.pop(); return this; }
  w(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.M); }
  add(m, g, x, y, z, sx = 1, sy = 1, sz = 1, col = '#ffffff', rx = 0, ry = 0, rz = 0, uvs = null) {
    _q.setFromEuler(_e.set(rx, ry, rz)); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); const k = this.stream ? `${m}@${this.stream}` : m;
    if (!this.batch.has(k)) this.batch.set(k, []); this.batch.get(k).push({ g, m: this.M.clone().multiply(_m), c: _c.set(col).clone(), uvs }); return this;
  }
  box(m, x, y, z, w, h, d, col, ry = 0, rx = 0, rz = 0) { // y is the bottom
    const uvs = /^(wall|floor|wood|stone|door)/.test(m) ? 'world' : null; return this.add(m, m === 'wood' || m === 'gold' || m === 'stone' ? P.bev() : P.box(), x, y + h / 2, z, w, h, d, col, rx, ry, rz, uvs); }
  /** Solid for the player. y0 bottom, h height. */
  solid(x, z, w, d, h, y0 = 0, tag) { const c = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.push(this.w(x + a * w / 2, y0, z + b * d / 2)); const X = c.map((p) => p.x), Z = c.map((p) => p.z); const b = { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z), y0: c[0].y, y1: c[0].y + h, stream: this.stream, tag }; this.boxes.push(b); return b; }
  light(x, y, z, col = '#ffb45e', i = 9, dist = 9, flick = .12) { const p = this.w(x, y, z); this.lights.push({ p, c: new THREE.Color(col), i, dist, flick, ph: this.r() * 9 }); return this; }
  glow(x, y, z, size, col = '#ffb45e', a = .8) { this.glows.push({ p: this.w(x, y, z), size, c: new THREE.Color(col).multiplyScalar(a), ph: this.r() * 9 }); return this; }
  pool(x, y, z, r, col = '#ff9a3c', a = .4, rx = -PI / 2, ry = 0) { _c.set(col).multiplyScalar(a); const k = `#${_c.getHexString()}`; return this.add('pool', P.plane(), x, y, z, r * 2, r * 2, 1, k, rx, ry, 0); }
  shade(x, z, w, d, y = .012) { return this.add('shade', P.plane(), x, y, z, w * 1.45, d * 1.45, 1, '#fff', -PI / 2); }
  spot(name, x, y, z, ry = 0) { const p = this.w(x, y, z); const f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).transformDirection(this.M); this.spots[name] = { p, ry: Math.atan2(f.x, f.z) }; return this; }
  mesh(o, x = 0, y = 0, z = 0, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; o.updateMatrix(); o.applyMatrix4(this.M); this.extra.add(o); return o; }
  inst(key, x, y, z, s, ry, col = '#fff') { _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(x, y, z), _q, _s.set(s, s, s)); if (!this.insts.has(key)) this.insts.set(key, []); this.insts.get(key).push({ m: this.M.clone().multiply(_m), c: new THREE.Color(col) }); }
  build(instGeo = {}) {
    const root = new THREE.Group();
    for (const [k, list] of this.batch) {
      let n = 0; for (const e of list) n += e.g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3); let o = 0;
      for (const { g, m, c, uvs } of list) {
        const a = g.attributes, cnt = a.position.count, E = m.elements; _n.getNormalMatrix(m); const N = _n.elements; const flip = m.determinant() < 0;
        const sx = Math.hypot(E[0], E[1], E[2]), sy = Math.hypot(E[4], E[5], E[6]), sz = Math.hypot(E[8], E[9], E[10]);
        for (let i = 0; i < cnt; i++) {
          const j = o + (flip ? i - (i % 3) + (2 - i % 3) : i);
          const x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), X = E[0] * x + E[4] * y + E[8] * z + E[12], Y = E[1] * x + E[5] * y + E[9] * z + E[13], Z = E[2] * x + E[6] * y + E[10] * z + E[14];
          pos[j * 3] = X; pos[j * 3 + 1] = Y; pos[j * 3 + 2] = Z;
          const nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i); let A = N[0] * nx + N[3] * ny + N[6] * nz, B = N[1] * nx + N[4] * ny + N[7] * nz, C = N[2] * nx + N[5] * ny + N[8] * nz; const L = Math.hypot(A, B, C) || 1; A /= L; B /= L; C /= L;
          nor[j * 3] = A; nor[j * 3 + 1] = B; nor[j * 3 + 2] = C;
          if (uvs === 'world') { const f = k.startsWith('wood') ? .9 : k.startsWith('floor') ? .22 : .3; if (k.startsWith('door')) { uv[j * 2] = a.uv.getX(i); uv[j * 2 + 1] = a.uv.getY(i); } else { const lx = Math.abs(nx), ly = Math.abs(ny), lz = Math.abs(nz); let U, V; if (ly > lx && ly > lz) { U = x * sx; V = z * sz; } else if (lx > lz) { U = z * sz; V = y * sy; } else { U = x * sx; V = y * sy; } if (k.startsWith('wood') && sy > sx && sy > sz) [U, V] = [V, U]; uv[j * 2] = (U + (k.startsWith('floor') ? E[12] : E[12] + E[14])) * f; uv[j * 2 + 1] = (V + (k.startsWith('floor') ? E[14] : E[13])) * f; } }
          else { uv[j * 2] = a.uv.getX(i); uv[j * 2 + 1] = a.uv.getY(i); }
          col[j * 3] = c.r; col[j * 3 + 1] = c.g; col[j * 3 + 2] = c.b;
        }
        o += cnt;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const me = new THREE.Mesh(g, mat(k)); const kd = k.split(/[:@]/)[0]; me.castShadow = !['pool', 'shade', 'glow', 'floor', 'lawn', 'rug', 'inlay', 'jar', 'coffer', 'runes', 'txt', 'glass'].includes(kd); me.receiveShadow = !['pool', 'shade', 'glow', 'jar', 'runes'].includes(kd); if (['pool', 'shade', 'runes'].includes(kd)) me.renderOrder = kd === 'shade' ? 1 : 2; if (kd === 'jar') me.renderOrder = 3; me.name = k; root.add(me);
    }
    for (const [k, l] of this.insts) { const g = instGeo[k]; if (!g) continue; const im = new THREE.InstancedMesh(g.geometry, g.material, l.length); l.forEach((e, i) => { im.setMatrixAt(i, e.m); im.setColorAt(i, e.c); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; root.add(im); }
    root.add(this.extra);
    if (this.glows.length) {
      const g = new THREE.BufferGeometry(), n = this.glows.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2); this.glows.forEach((q, i) => { q.p.toArray(p, i * 3); q.c.toArray(c, i * 3); s[i * 2] = q.size; s[i * 2 + 1] = q.ph; });
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('sz', new THREE.BufferAttribute(s, 2));
      const pt = new THREE.Points(g, glowMat()); pt.frustumCulled = false; pt.renderOrder = 5; root.add(pt);
    }
    return root;
  }
}
let _gm; export const GLOW = { uT: AMETHYST.uT, uPx: { value: 700 } };
function glowMat() { return _gm ||= new THREE.ShaderMaterial({ uniforms: { map: { value: T.glow() }, uT: AMETHYST.uT, uPx: GLOW.uPx }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  vertexShader: 'attribute vec2 sz; varying vec3 vC; uniform float uT,uPx; void main(){ vC=color*(.86+.14*sin(uT*5.+sz.y*7.)*sin(uT*3.1+sz.y)); vec4 p=modelViewMatrix*vec4(position,1.); p.z+=.12; gl_Position=projectionMatrix*p; gl_PointSize=min(sz.x*uPx/-p.z,420.); }',
  fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(vC*a*a,1.); }' }); }
export { PI, TAU, pal };
