/**
 * Flagship visual & sonic craft for Aard Voreath Templu — The Fractured Archive:
 *  - Per-floor ambient canvas (brazier embers -> violet geode dust -> crimson Voyd drift -> star-drain)
 *  - Living Voyd Reality-Tear canvas along the draggable Fracture Seam (B2 & B5)
 *  - Interactive flame-burn simulation over Denidrata Sol's charcoal sketch (B4)
 *  - Animated luminous Timestream Loom constellation canvas (B6)
 *  - First Era claw-scratch heading typer & subtle Web Audio foley
 */

const reduceMotion = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ Web Audio Foley */
let soundOn = true;
let audioCtx = null;

function ctx() {
  if (!soundOn || reduceMotion()) return null;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

export function setSound(on) {
  soundOn = !!on;
}
export function isSoundOn() {
  return soundOn;
}

export function playDoorCreak() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const dur = 0.85;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
    const env = Math.sin((i / d.length) * Math.PI) ** 1.25;
    d[i] = (last * 0.75 + Math.sin(i * 0.014) * 0.25) * env * 0.45;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 390;
  f.Q.value = 1.1;
  const g = c.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.42, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(now);
}

export function playStoneDescend() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(114, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.65);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.24, now + 0.07);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
  osc.connect(g).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.7);
}

export function playInkBurn() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const dur = 0.45;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const env = (1 - i / d.length) ** 1.7;
    d[i] = (Math.random() * 2 - 1) * env * 0.4;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 1100;
  const g = c.createGain();
  g.gain.setValueAtTime(0.26, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(now);

  const chime = c.createOscillator();
  const cg = c.createGain();
  chime.type = "sine";
  chime.frequency.setValueAtTime(440, now);
  chime.frequency.exponentialRampToValueAtTime(660, now + 0.38);
  cg.gain.setValueAtTime(0.001, now);
  cg.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
  cg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  chime.connect(cg).connect(c.destination);
  chime.start(now);
  chime.stop(now + 0.5);
}

export function playWaxCrack() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const dur = 0.22;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const env = (1 - i / d.length) ** 3;
    d[i] = (Math.random() * 2 - 1) * env * 0.65;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1900;
  f.Q.value = 1.4;
  const g = c.createGain();
  g.gain.setValueAtTime(0.35, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(now);
}

export function playSnap() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(680, now);
  osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
  g.gain.setValueAtTime(0.24, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(g).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

export function playContradictionSeal() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  // Crisp wax thump + warm resonant fifth chord
  [293.66, 440, 587.33].forEach((freq, idx) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = idx === 0 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.045);
    g.gain.setValueAtTime(0.001, now + idx * 0.045);
    g.gain.exponentialRampToValueAtTime(idx === 0 ? 0.16 : 0.09, now + idx * 0.045 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.65);
    osc.connect(g).connect(c.destination);
    osc.start(now + idx * 0.045);
    osc.stop(now + idx * 0.045 + 0.68);
  });
}

export function playLanternThud() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(92, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.26, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  osc.connect(g).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.28);
}

export function playCandleWhoosh() {
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const dur = 0.34;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = last * 0.92 + (Math.random() * 2 - 1) * 0.08;
    const env = Math.sin((i / d.length) * Math.PI);
    d[i] = last * env * 0.55;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(520, now);
  f.frequency.exponentialRampToValueAtTime(1250, now + 0.16);
  f.frequency.exponentialRampToValueAtTime(420, now + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.26, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(now);
}

let lastRiftPing = 0;
export function playRiftWhisper(pct) {
  const nowMs = performance.now();
  if (nowMs - lastRiftPing < 120) return;
  lastRiftPing = nowMs;
  const c = ctx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(160 + (pct / 100) * 180, now);
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.035, now + 0.03);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(g).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

/* ------------------------------------------------------------------ First Era Claw-Scratch Typer */
const FE_CHAR = /[A-Za-z0-9.,/!?:\-]/;

export function scratchHeading(el) {
  if (!el || reduceMotion()) return;
  const original = el.innerHTML;
  const text = el.textContent || "";
  el.setAttribute("aria-label", text);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let n;
  while ((n = walker.nextNode())) nodes.push(n);
  const spans = [];
  for (const tn of nodes) {
    const frag = document.createDocumentFragment();
    let ws = "";
    for (const ch of tn.nodeValue) {
      if (/\s/.test(ch)) {
        ws += ch;
        continue;
      }
      if (ws) {
        frag.appendChild(document.createTextNode(ws));
        ws = "";
      }
      const sp = document.createElement("span");
      sp.className = "tc gh";
      sp.setAttribute("aria-hidden", "true");
      sp.setAttribute("data-c", ch);
      sp.textContent = ch;
      frag.appendChild(sp);
      spans.push(sp);
    }
    if (ws) frag.appendChild(document.createTextNode(ws));
    tn.parentNode.replaceChild(frag, tn);
  }
  const per = Math.min(44, 1050 / Math.max(1, spans.length));
  const clawMs = 165;
  const state = spans.map(() => 0);
  const t0 = performance.now();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    el.innerHTML = original;
    el.removeAttribute("aria-label");
  };
  const tick = (now) => {
    if (done) return;
    const t = now - t0;
    let left = 0;
    for (let i = 0; i < spans.length; i++) {
      const land = i * per;
      const v = t >= land + clawMs ? 2 : t >= land ? 1 : 0;
      if (v < 2) left++;
      if (v !== state[i]) {
        state[i] = v;
        spans[i].className = v === 2 ? "tc" : v === 1 && FE_CHAR.test(spans[i].dataset.c) ? "tc cl" : "tc";
      }
    }
    if (left) requestAnimationFrame(tick);
    else finish();
  };
  requestAnimationFrame(tick);
  setTimeout(finish, spans.length * per + clawMs + 500);
}

/* ------------------------------------------------------------------ Ambient Per-Floor Canvas */
export function startAtmosphere(canvas) {
  if (!canvas || reduceMotion()) return { setFloor() {} };
  const c = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  let dpr = 1;
  let floor = "f1";
  let parts = [];

  function seed() {
    parts = [];
    const count = Math.min(130, Math.max(55, Math.round((w * h) / 14500)));
    for (let i = 0; i < count; i++) {
      parts.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.7 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -(0.14 + Math.random() * 0.44),
        a: 0.16 + Math.random() * 0.56,
        p: Math.random() * Math.PI * 2,
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    seed();
  }
  resize();
  window.addEventListener("resize", resize);

  const PALETTES = {
    f1: ["#ffb966", "#f4d799"],
    b1: ["#c5a3f5", "#e7d4ff"],
    b2: ["#6aa8ff", "#ef8658"],
    b3: ["#e5bd64", "#d6b2ff"],
    b4: ["#e87058", "#d892f0"],
    b5: ["#5ea2ff", "#ec7c54"],
    b6: ["#f6e7c2", "#a8caff"],
  };

  let last = performance.now();
  function frame(now) {
    if (document.hidden) {
      last = now;
      return requestAnimationFrame(frame);
    }
    const dt = Math.min(48, now - last) / 16.67;
    last = now;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    const pal = PALETTES[floor] || PALETTES.f1;
    const cx = w * 0.56;
    const cy = h * 0.44;
    const drain = floor === "b6" || floor === "b5";

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (drain) {
        const dx = cx - p.x;
        const dy = cy - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const pull = floor === "b6" ? 0.38 : 0.18;
        p.x += (dx / dist) * pull * dt - (dy / dist) * (0.28 + 18 / Math.max(dist, 60)) * dt;
        p.y += (dy / dist) * pull * dt + (dx / dist) * (0.28 + 18 / Math.max(dist, 60)) * dt;
        if (dist < 26) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.hypot(w, h) * 0.55;
          p.x = cx + Math.cos(ang) * rad;
          p.y = cy + Math.sin(ang) * rad;
        }
      } else {
        p.x += (p.vx + Math.sin(now * 0.0008 + p.p) * 0.2) * dt;
        p.y += p.vy * dt;
        if (p.y < -12) {
          p.y = h + 12;
          p.x = Math.random() * w;
        }
        if (p.x < -12) p.x = w + 12;
        if (p.x > w + 12) p.x = -12;
      }
      const alpha = p.a * (0.62 + 0.38 * Math.sin(now * 0.002 + p.p));
      c.globalAlpha = alpha;
      c.fillStyle = i % 2 === 0 ? pal[0] : pal[1];
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    setFloor(id) {
      floor = id;
    },
  };
}

/* ------------------------------------------------------------------ Living Voyd Fracture Seam Canvas (B2 & B5) */
export function mountFractureSeam(canvas, getSplit) {
  if (!canvas || reduceMotion()) return { nudge() {}, destroy() {} };
  const c = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let energy = 0.2;
  const CLAWS = "SOLVOYDNYANDORCAT";

  const motes = [];
  function spawnMote(side) {
    return {
      side, // -1 left (amber), +1 right (silver)
      off: 16 + Math.random() * 140,
      y: Math.random(),
      vy: (Math.random() - 0.5) * 0.0014,
      speed: 0.45 + Math.random() * 1.15,
      r: 0.9 + Math.random() * 2.1,
      a: 0.35 + Math.random() * 0.65,
    };
  }
  for (let i = 0; i < 68; i++) motes.push(spawnMote(i % 2 === 0 ? -1 : 1));

  function fit() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = Math.round(r.width * dpr);
    const nh = Math.round(r.height * dpr);
    if (nw !== canvas.width || nh !== canvas.height) {
      w = r.width;
      h = r.height;
      canvas.width = nw;
      canvas.height = nh;
    }
  }
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);

  let t = 0;
  function draw() {
    t += 0.032;
    energy = Math.max(0.18, energy * 0.94);
    if (!w || !h) {
      fit();
      raf = requestAnimationFrame(draw);
      return;
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    const sx = (getSplit() / 100) * w;

    // Dark Voyd fog halo bleeding across the seam
    const fogW = 48 + energy * 38;
    const fog = c.createLinearGradient(sx - fogW, 0, sx + fogW, 0);
    fog.addColorStop(0, "rgba(0,0,0,0)");
    fog.addColorStop(0.36, "rgba(18, 10, 32, 0.52)");
    fog.addColorStop(0.5, "rgba(0, 0, 0, 0.92)");
    fog.addColorStop(0.64, "rgba(12, 16, 36, 0.52)");
    fog.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = fog;
    c.fillRect(sx - fogW, 0, fogW * 2, h);

    // Jagged living crack down the center
    c.save();
    c.beginPath();
    c.moveTo(sx, 0);
    for (let y = 0; y <= h; y += 16) {
      const wob = Math.sin(y * 0.045 + t * 2.1) * (2.5 + energy * 4) + Math.cos(y * 0.11 - t * 1.4) * 1.6;
      c.lineTo(sx + wob, y);
    }
    c.strokeStyle = "#000";
    c.lineWidth = 7 + energy * 4;
    c.stroke();

    c.strokeStyle = "rgba(245, 223, 176, 0.72)";
    c.shadowColor = "#e5bd64";
    c.shadowBlur = 14 + energy * 16;
    c.lineWidth = 1.6;
    c.stroke();
    c.restore();

    // Motes draining INTO the seam from both timestreams
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.off -= m.speed * (1 + energy * 1.8) * (1 + 26 / Math.max(m.off, 10));
      m.y += m.vy;
      if (m.off < 2 || m.y < 0 || m.y > 1) {
        motes[i] = spawnMote(m.side);
        continue;
      }
      const px = sx + m.side * m.off;
      const py = m.y * h;
      const fade = Math.min(1, m.off / 24) * Math.min(1, (150 - m.off) / 45);
      c.globalAlpha = Math.max(0, m.a * fade);
      // Left = Book 1 (The Furbidden Voyd cobalt blue); Right = Book 2 (The Divergent Path rose-copper)
      c.fillStyle = m.side < 0 ? "#6eb0ff" : "#f28456";
      c.beginPath();
      c.arc(px, py, m.r, 0, Math.PI * 2);
      c.fill();
    }

    // Subtle First Era claw-glint flickering near the seam when dragged
    if (energy > 0.35) {
      c.font = "22px 'Nyandor First Era', serif";
      c.fillStyle = `rgba(245, 220, 160, ${Math.min(0.65, (energy - 0.3) * 0.9)})`;
      for (let k = 0; k < 3; k++) {
        const ch = CLAWS[(Math.floor(t * 9) + k * 5) % CLAWS.length];
        const cy = ((Math.sin(t * 1.7 + k * 2.3) * 0.38 + 0.5) * h);
        c.fillText(ch, sx + (k % 2 ? 14 : -28), cy);
      }
    }

    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);

  return {
    nudge(vel = 0.6) {
      energy = Math.min(1.1, energy + Math.abs(vel) * 0.45);
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}

/* ------------------------------------------------------------------ Interactive Sol Sketch + Live Flame Burn (B4) */
export function mountSolSketch(canvas, imageUrl) {
  if (!canvas) return { ignite() {}, destroy() {} };
  const ctx2 = canvas.getContext("2d");
  const W = (canvas.width = 960);
  const H = (canvas.height = 540);
  let burn = 0;
  let burning = false;
  let t = 0;
  let raf = 0;

  const img = new Image();
  let imgReady = false;
  img.onload = () => {
    imgReady = true;
  };
  img.src = imageUrl;

  const embers = [];
  for (let i = 0; i < 65; i++) {
    embers.push({
      a: Math.random() * Math.PI * 2,
      r: 0.7 + Math.random() * 0.9,
      v: 0.003 + Math.random() * 0.008,
      sz: 1.2 + Math.random() * 2.6,
    });
  }

  function draw() {
    t += 0.03;
    if (burning && burn < 1) burn = Math.min(1, burn + 0.013);

    if (imgReady) {
      // Draw real painted charcoal sketch filling the 16:10 canvas
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx2.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      ctx2.fillStyle = "#d9c6a3";
      ctx2.fillRect(0, 0, W, H);
    }

    // Center of the Voyd portal in sol-sketch.webp (exact measured coordinates)
    const px = W * 0.500;
    const py = H * 0.318;
    const pr = W * 0.113;

    // Live advancing fire & charred parchment edges — stopping dead at the Voyd circle!
    if (burn > 0) {
      const innerR = pr + 18 + (1 - burn) * (W * 0.42);
      const cg = ctx2.createRadialGradient(px, py, innerR * 0.82, px, py, W * 0.72);
      cg.addColorStop(0, "rgba(0,0,0,0)");
      cg.addColorStop(0.28, `rgba(255, 118, 32, ${0.38 * burn * (1 - burn * 0.55)})`);
      cg.addColorStop(0.45, `rgba(68, 24, 6, ${0.72 * burn})`);
      cg.addColorStop(0.78, `rgba(16, 8, 5, ${0.93 * burn})`);
      cg.addColorStop(1, `rgba(5, 3, 4, ${0.98 * burn})`);
      ctx2.fillStyle = cg;
      ctx2.fillRect(0, 0, W, H);

      // Glowing ember-orange ring that refuses to burn
      ctx2.save();
      ctx2.globalCompositeOperation = "lighter";
      ctx2.shadowColor = "#ff6a18";
      ctx2.shadowBlur = 32 * burn;
      ctx2.strokeStyle = `rgba(255, 146, 56, ${0.92 * burn})`;
      ctx2.lineWidth = 4.2;
      ctx2.beginPath();
      ctx2.arc(px, py, pr + Math.sin(t * 2.5) * 1.4, 0, Math.PI * 2);
      ctx2.stroke();

      // Flying flame sparks curling off the resisting circle
      for (const e of embers) {
        e.a += e.v;
        const rad = pr + 6 + ((e.r * 55 + t * 22) % 70);
        const ex = px + Math.cos(e.a) * rad;
        const ey = py + Math.sin(e.a) * rad - (rad - pr) * 0.35;
        ctx2.globalAlpha = burn * (1 - (rad - pr) / 80) * 0.85;
        ctx2.fillStyle = "#ffae54";
        ctx2.beginPath();
        ctx2.arc(ex, ey, e.sz, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.restore();
    }

    // Subtle dark vignette caption strip at bottom
    const capG = ctx2.createLinearGradient(0, H - 56, 0, H);
    capG.addColorStop(0, "rgba(8,5,12,0)");
    capG.addColorStop(1, "rgba(8,5,12,0.85)");
    ctx2.fillStyle = capG;
    ctx2.fillRect(0, H - 56, W, 56);
    ctx2.fillStyle = burn > 0.35 ? "#ffbe7a" : "#e8d8bc";
    ctx2.font = "italic 18px 'IM Fell English', Georgia, serif";
    ctx2.fillText(
      burn > 0.4
        ? "“The charcoal circle refused to burn. An orange scar stayed behind. So we remember.”"
        : "Copy of a copy · Denidrata Sol, First Era · Outcropping beyond the Southwest Gate",
      24,
      H - 18
    );

    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);

  return {
    ignite() {
      burning = true;
      playInkBurn();
    },
    destroy() {
      cancelAnimationFrame(raf);
    },
  };
}

/* ------------------------------------------------------------------ Animated Luminous Timestream Loom Canvas (B6) */
export function mountLoomCanvas(canvas, nodes, edges) {
  if (!canvas || reduceMotion()) return { destroy() {} };
  const c = canvas.getContext("2d");
  const W = (canvas.width = 820);
  const H = (canvas.height = 420);
  let raf = 0;

  const byId = new Map(nodes.map((n) => [n.id, n]));

  function bezierPt(a, b, u) {
    const mx = (a.x + b.x) / 2;
    const inv = 1 - u;
    const x = inv * inv * inv * a.x + 3 * inv * inv * u * mx + 3 * inv * u * u * mx + u * u * u * b.x;
    const y = inv * inv * inv * a.y + 3 * inv * inv * u * a.y + 3 * inv * u * u * b.y + u * u * u * b.y;
    return [x, y];
  }

  // Flowing light sparks along every timestream edge
  const sparks = [];
  for (const [aId, bId, color] of edges) {
    const a = byId.get(aId);
    const b = byId.get(bId);
    for (let k = 0; k < 14; k++) {
      sparks.push({
        a,
        b,
        color,
        u: Math.random(),
        v: 0.0022 + Math.random() * 0.0036,
        r: 1.4 + Math.random() * 2.2,
      });
    }
  }

  // Faint deep-sky stars
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, r: 0.5 + Math.random() * 1.1, p: Math.random() * 6.28 });
  }

  let t = 0;
  function draw() {
    t += 0.025;
    c.clearRect(0, 0, W, H);

    // Background stars
    for (const s of stars) {
      c.globalAlpha = 0.25 + 0.35 * Math.sin(t + s.p);
      c.fillStyle = "#e8e4ff";
      c.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6);
    }

    c.globalCompositeOperation = "lighter";

    // Luminous glowing ribbon edges
    for (const [aId, bId, color] of edges) {
      const a = byId.get(aId);
      const b = byId.get(bId);
      const mx = (a.x + b.x) / 2;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.bezierCurveTo(mx, a.y, mx, b.y, b.x, b.y);
      c.strokeStyle = color;
      c.globalAlpha = 0.14;
      c.lineWidth = 10;
      c.stroke();

      c.globalAlpha = 0.42;
      c.lineWidth = 2.6;
      c.stroke();
    }

    // Flowing light beads along every filament
    for (const sp of sparks) {
      sp.u = (sp.u + sp.v) % 1;
      const [x, y] = bezierPt(sp.a, sp.b, sp.u);
      const alpha = Math.sin(sp.u * Math.PI) * 0.92;
      c.globalAlpha = alpha * 0.35;
      c.fillStyle = sp.color;
      c.beginPath();
      c.arc(x, y, sp.r * 3.1, 0, Math.PI * 2);
      c.fill();

      c.globalAlpha = alpha;
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(x, y, sp.r * 0.9, 0, Math.PI * 2);
      c.fill();
    }

    // Breathing halo around Timestream +VII (the unwritten branch)
    const open = byId.get("open-branch");
    if (open) {
      const pulse = 24 + Math.sin(t * 2.2) * 8;
      const g = c.createRadialGradient(open.x, open.y, 4, open.x, open.y, pulse * 1.8);
      g.addColorStop(0, "rgba(255, 240, 184, 0.48)");
      g.addColorStop(0.5, "rgba(229, 189, 100, 0.14)");
      g.addColorStop(1, "rgba(229, 189, 100, 0)");
      c.globalAlpha = 1;
      c.fillStyle = g;
      c.beginPath();
      c.arc(open.x, open.y, pulse * 1.8, 0, Math.PI * 2);
      c.fill();
    }

    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);

  return {
    destroy() {
      cancelAnimationFrame(raf);
    },
  };
}

/* ------------------------------------------------------------------ Living Flickering Candle Flame & Organic Heat-Bloom (Axis I) */
export function mountCandleFlame(canvas, stageEl, overlayEl, lensClass = "mode-candle") {
  if (!canvas || !stageEl) return { setPointer() {}, hide() {}, clearMask() {}, destroy() {}, isWarm() { return false; } };
  const MAX_TRAIL = 22;
  const COOL = 0.009;
  const trail = [];
  let warm = false;
  const c = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;

  let active = false;
  let intensity = 0;
  let targetX = 0;
  let targetY = 0;
  let px = 0;
  let py = 0;
  let vx = 0;
  let vy = 0;
  let sway = 0;

  const embers = [];

  function fit() {
    const r = stageEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = Math.round(r.width * dpr);
    const nh = Math.round(r.height * dpr);
    if (nw !== canvas.width || nh !== canvas.height) {
      w = r.width;
      h = r.height;
      canvas.width = nw;
      canvas.height = nh;
    }
  }
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(stageEl);

  let t = Math.random() * 100;
  function draw() {
    t += 0.055;
    if (!w || !h) fit();

    // Smooth intensity ramp in/out so flame lights up & dies organically
    const goal = active ? 1 : 0;
    intensity += (goal - intensity) * (active ? 0.24 : 0.16);

    // Smooth pointer follow + air-drag velocity for natural flame bending
    const dx = targetX - px;
    const dy = targetY - py;
    vx = vx * 0.72 + dx * 0.28;
    vy = vy * 0.72 + dy * 0.28;
    px += dx * 0.44;
    py += dy * 0.44;

    // Multi-harmonic organic flicker
    const flickA = Math.sin(t * 3.1) * 0.5 + Math.sin(t * 7.4 + 1.1) * 0.3 + Math.sin(t * 13.2) * 0.2;
    const flickB = Math.cos(t * 4.7 + 0.4) * 0.6 + Math.sin(t * 11.3) * 0.4;
    sway = sway * 0.78 + (-Math.max(-24, Math.min(24, vx * 1.35)) + flickA * 5.2) * 0.22;

    // Heat lingers: every place the flame passes stays warm for a moment and cools, so the ink can be
    // painted open with a finger or a sweep of the mouse, not only read inside one moving circle.
    const rx = (210 + flickA * 18 + flickB * 9) * (0.45 + 0.55 * intensity);
    const ry = (185 + flickB * 18 - flickA * 8) * (0.45 + 0.55 * intensity);
    const mx = px + sway * 0.5;
    const my = py - 22;
    if (active && intensity > 0.3) {
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(last.x - mx, last.y - my) > 18) trail.push({ x: mx, y: my, life: 1 });
      if (trail.length > MAX_TRAIL) trail.shift();
    }
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= active ? COOL : COOL * 1.6;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }

    if (overlayEl && stageEl.classList.contains(lensClass)) {
      const spots = [];
      if (intensity > 0.015) spots.push({ x: mx, y: my, rx, ry, a: 1 });
      for (const tp of trail) {
        const k = Math.min(1, tp.life * 1.25);
        spots.push({ x: tp.x, y: tp.y, rx: 150 * (0.55 + 0.45 * k), ry: 130 * (0.55 + 0.45 * k), a: k });
      }
      if (spots.length) {
        const grad = spots
          .map(
            (sp) =>
              `radial-gradient(ellipse ${sp.rx.toFixed(1)}px ${sp.ry.toFixed(1)}px at ${sp.x.toFixed(1)}px ${sp.y.toFixed(1)}px, rgba(0,0,0,${sp.a.toFixed(2)}) 0%, rgba(0,0,0,${sp.a.toFixed(2)}) 44%, rgba(0,0,0,${(0.84 * sp.a).toFixed(2)}) 64%, rgba(0,0,0,${(0.24 * sp.a).toFixed(2)}) 84%, transparent 100%)`
          )
          .join(", ");
        overlayEl.style.webkitMaskImage = grad;
        overlayEl.style.maskImage = grad;
        overlayEl.style.opacity = "1";

        // Only claims that are lit, under the flame or in still-warm ink, can be clicked.
        const sr = stageEl.getBoundingClientRect();
        const claims = overlayEl.querySelectorAll(".claim-btn");
        for (let i = 0; i < claims.length; i++) {
          const btn = claims[i];
          const br = btn.getBoundingClientRect();
          const cxBtn = br.left - sr.left + br.width * 0.5;
          const cyBtn = br.top - sr.top + br.height * 0.5;
          let near = false;
          for (const sp of spots) {
            if (sp.a < 0.35) continue;
            const nx = (cxBtn - sp.x) / Math.max(80, sp.rx * 0.85);
            const ny = (cyBtn - sp.y) / Math.max(80, sp.ry * 0.85);
            if (nx * nx + ny * ny <= 1.25) {
              near = true;
              break;
            }
          }
          btn.classList.toggle("is-lit", near);
        }
        warm = true;
      } else if (warm) {
        warm = false;
        overlayEl.style.opacity = "0";
        overlayEl.querySelectorAll(".claim-btn.is-lit").forEach((b) => b.classList.remove("is-lit"));
      }
    }

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    if (intensity > 0.01) {
      const gx = px + sway * 0.45;
      const gy = py - 14;

      // 1. Soft flickering firelight bloom warming the paper (no drawn candle, no hard circle)
      c.save();
      c.globalCompositeOperation = "lighter";
      const glowR = 235 + flickA * 22 + flickB * 10;
      const halo = c.createRadialGradient(gx, gy, 10, gx, gy, glowR);
      halo.addColorStop(0, `rgba(255, 206, 118, ${0.18 * intensity})`);
      halo.addColorStop(0.36, `rgba(255, 134, 42, ${0.11 * intensity})`);
      halo.addColorStop(0.7, `rgba(186, 56, 16, ${0.04 * intensity})`);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = halo;
      c.fillRect(0, 0, w, h);

      // 2. Subtle tiny rising ember motes drifting off the warmed parchment
      if (active && Math.random() < 0.28) {
        embers.push({
          x: gx + (Math.random() - 0.5) * 90,
          y: gy + (Math.random() - 0.5) * 60,
          vx: (Math.random() - 0.5) * 0.5 + sway * 0.025,
          vy: -(0.55 + Math.random() * 1.1),
          life: 1,
          r: 0.8 + Math.random() * 1.4,
        });
      }
      for (let i = embers.length - 1; i >= 0; i--) {
        const em = embers[i];
        em.x += em.vx + Math.sin(t * 2 + i) * 0.22;
        em.y += em.vy;
        em.life -= 0.022;
        if (em.life <= 0) {
          embers.splice(i, 1);
          continue;
        }
        c.globalAlpha = em.life * 0.72;
        c.fillStyle = em.life > 0.5 ? "#ffe39c" : "#ff7e2b";
        c.beginPath();
        c.arc(em.x, em.y, em.r * em.life, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw);

  return {
    setPointer(x, y) {
      if (!active) {
        px = x;
        py = y;
      }
      targetX = x;
      targetY = y;
      active = true;
    },
    hide() {
      active = false;
    },
    isWarm() {
      return active || trail.length > 0;
    },
    clearMask() {
      trail.length = 0;
      warm = false;
      if (overlayEl) {
        overlayEl.style.webkitMaskImage = "";
        overlayEl.style.maskImage = "";
        overlayEl.style.opacity = "";
      }
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
