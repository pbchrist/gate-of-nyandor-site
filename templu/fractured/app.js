import { CASE_COUNT, CLAIM_LABELS, CONTRADICTIONS, FLOORS, REDACTIONS } from "./data.js?v=20";
import {
  isSoundOn,
  mountCandleFlame,
  mountFractureSeam,
  mountLoomCanvas,
  mountSolSketch,
  playCandleWhoosh,
  playContradictionSeal,
  playDoorCreak,
  playInkBurn,
  playLanternThud,
  playRiftWhisper,
  playSnap,
  playStoneDescend,
  playWaxCrack,
  scratchHeading,
  setSound,
  startAtmosphere,
} from "./fx.js?v=20";

const STORE_KEY = "templu-fractured-v5";
// The author's tools (the Archivist's Keyring) show only with #draft or ?draft in the address.
const DRAFT = /(^|[#?&])draft\b/.test(location.hash + location.search);
// The keeper: a Cloudflare worker in production, or the in-page keeper in the author's test copy.
const API = new URL("../api/", location.href).href;
const $ = (id) => document.getElementById(id);

const DEFAULT_STATE = {
  entered: false,
  briefed: false,
  side: null,
  floor: "f1",
  unlocked: ["f1"],
  solved: {},
  proven: {},
  watchAlerts: 0,
  solBurned: false,
  counterTested: false,
  truthMode: "candle",
  sealBroken: false,
  locusFound: false,
  activeMapPin: "templu",
  cipherCracked: false,
  vaultAwake: false,
  diceCast: false,
  selectedLoomNode: "open-branch",
  writtenMargins: {},
  learned: {},
  reveals: {},
  verdicts: {},
  provenClaims: {},
  marks: null,
  tellings: [],
  reach: { fv: 0, dp: 0 },
  sealAsked: [],
  fractureSplit: { "b2-fracture-assessment": 50, "b4-tol-deed": 50, "b5-nekonomicon": 50 },
};

let state = loadState();
let activeArtifactId = null;
let openRedactionId = null;
let pinnedClaimId = null;
let floorWatch = 0;
let lastClaspMsg = null;
let sealBook = "fv";
let sealQIdx = 0;
let activeSketch = null;
let activeSeam = null;
let activeLoom = null;
let activeWeb = null;
// Draft folios (new canon awaiting Patrick's approval) show only with #draft in the address (DRAFT).
const folios = (floor) => {
  const list = (floor.artifacts || []).filter((a) => !a.draft || DRAFT);
  return [...list.filter((a) => !a.draft), ...list.filter((a) => a.draft)];
};
let activeFlame = null;
let indexEntries = [];
let indexCat = "Cats";
let indexShown = null;
let justUnlockedFloor = null;

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (!raw || typeof raw !== "object") return structuredClone(DEFAULT_STATE);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...raw,
      truthMode: "candle",
      unlocked: Array.isArray(raw.unlocked) && raw.unlocked.length ? raw.unlocked : ["f1"],
      solved: raw.solved || {},
      proven: raw.proven || {},
      writtenMargins: raw.writtenMargins || {},
      // Anyone who played before the room taught by doing already knows the tools.
      learned: raw.learned || (raw.entered || raw.briefed || Object.keys(raw.provenClaims || {}).length ? allLearned() : {}),
      reveals: raw.reveals || {},
      verdicts: raw.verdicts || {},
      webStage: raw.webStage || {},
      provenClaims: raw.provenClaims || {},
      tellings: Array.isArray(raw.tellings) ? raw.tellings : [],
      fractureSplit: { ...DEFAULT_STATE.fractureSplit, ...(raw.fractureSplit || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ------------------------------------------------------------------ The keeper (answers live there, not here) */
async function ask(path, body = {}) {
  const withMarks = state.marks ? { ...body, version: state.marks.version, glyphs: state.marks.glyphs } : body;
  try {
    const res = await fetch(API + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(withMarks),
    });
    const out = await res.json().catch(() => ({}));
    if (Array.isArray(out.glyphs) && out.glyphs.length && out.version) state.marks = { version: out.version, glyphs: out.glyphs };
    if (res.status === 429) out.quiet = true;
    return out;
  } catch {
    return { offline: true, utterance: "The stacks are silent. The keeper cannot be reached." };
  }
}

/** Fetch the sealed floors this reader's marks allow, and fold them into the page. */
async function loadSealed() {
  if (!state.marks) return false;
  const out = await ask("fractured/sealed");
  if (!Array.isArray(out.tellings)) return false;
  state.tellings = out.tellings;
  state.reach = out.reach || state.reach;
  for (const { art, key, layer } of out.layers || []) {
    for (const f of FLOORS) {
      const a = f.artifacts.find((x) => x.id === art);
      if (a) a[key] = layer;
    }
  }
  for (const sealedFloor of out.floors || []) {
    const at = FLOORS.findIndex((f) => f.id === sealedFloor.id);
    if (at >= 0) FLOORS[at] = { ...FLOORS[at], ...sealedFloor, sealed: false };
  }
  Object.assign(REDACTIONS, out.redactions || {});
  Object.assign(CLAIM_LABELS, out.labels || {});
  for (const c of out.cases || []) {
    const at = CONTRADICTIONS.findIndex((x) => x.id === c.id);
    if (at >= 0) CONTRADICTIONS[at] = c;
    else CONTRADICTIONS.push(c);
  }
  if (out.tellings.length) {
    state.sealBroken = true;
    unlockFloor("b4");
  }
  saveState();
  return out.tellings.length > 0 || (out.layers || []).length > 0;
}

const TELLING_NAME = { fv: "The Furbidden Voyd", dp: "The Divergent Path" };
const PART_NAME = { 1: "first Part", 2: "second Part", 3: "final Part" };
const hasTelling = (t) => t === "both" ? state.tellings.includes("fv") && state.tellings.includes("dp") : state.tellings.includes(t);

function floorById(id) {
  return FLOORS.find((f) => f.id === id) || FLOORS[0];
}

function isUnlocked(floorId) {
  return state.unlocked.includes(floorId);
}

function unlockFloor(floorId) {
  if (!floorId || state.unlocked.includes(floorId)) return false;
  state.unlocked.push(floorId);
  justUnlockedFloor = floorId;
  setTimeout(() => {
    justUnlockedFloor = null;
  }, 1800);
  saveState();
  return true;
}

function cleanupCanvases() {
  if (activeSketch) {
    activeSketch.destroy();
    activeSketch = null;
  }
  if (activeSeam) {
    activeSeam.destroy();
    activeSeam = null;
  }
  if (activeLoom) {
    activeLoom.destroy();
    activeLoom = null;
  }
  if (activeWeb) {
    activeWeb.destroy();
    activeWeb = null;
  }
  if (activeFlame) {
    activeFlame.destroy();
    activeFlame = null;
  }
}

/* ------------------------------------------------------------------ Atmosphere */
const atmo = startAtmosphere($("atmo-canvas"));

/* ------------------------------------------------------------------ Exterior Door & Gate */
const EXTERIOR = { w: 2400, h: 1350, door: { x: 1047, y: 836, w: 66, h: 167 } };

function layoutDoor() {
  const gate = $("gate");
  const paint = $("gate-paint");
  const door = $("enter-door");
  if (!gate || !paint || !door || gate.hidden) return;
  const r = gate.getBoundingClientRect();
  const scale = Math.max(r.width / EXTERIOR.w, r.height / EXTERIOR.h);
  const dispW = EXTERIOR.w * scale;
  const dispH = EXTERIOR.h * scale;
  const left = (r.width - dispW) / 2;
  const top = (r.height - dispH) / 2;
  paint.style.backgroundSize = `${dispW}px ${dispH}px`;
  paint.style.backgroundPosition = `${left}px ${top}px`;

  const x = left + EXTERIOR.door.x * scale;
  const y = top + EXTERIOR.door.y * scale;
  const w = Math.max(38, EXTERIOR.door.w * scale);
  const h = Math.max(54, EXTERIOR.door.h * scale);
  const pad = 16;
  door.style.left = `${x - pad}px`;
  door.style.top = `${y - pad}px`;
  door.style.width = `${w + pad * 2}px`;
  door.style.height = `${h + pad * 2}px`;
  gate.style.setProperty("--zoom-x", `${x + w / 2}px`);
  gate.style.setProperty("--zoom-y", `${y + h / 2}px`);
}

function enterInterior(instant = false) {
  const gate = $("gate");
  const veil = $("veil");
  const templu = $("templu");
  state.entered = true;
  saveState();
  if (instant) {
    gate.hidden = true;
    templu.hidden = false;
    renderAll();
    return;
  }
  playDoorCreak();
  gate.classList.add("is-zooming");
  veil.hidden = false;
  requestAnimationFrame(() => veil.classList.add("is-dark"));
  setTimeout(() => {
    gate.hidden = true;
    gate.classList.remove("is-zooming");
    templu.hidden = false;
    renderAll();
    setTimeout(() => {
      veil.classList.remove("is-dark");
      setTimeout(() => {
        veil.hidden = true;
      }, 420);
    }, 120);
  }, 540);
}

function openHelp() {
  $("help-modal").hidden = false;
  $("help-begin")?.focus();
}

function closeHelp() {
  $("help-modal").hidden = true;
  state.briefed = true;
  saveState();
}

function returnToDoor() {
  cleanupCanvases();
  state.entered = false;
  saveState();
  $("templu").hidden = true;
  $("gate").hidden = false;
  layoutDoor();
  syncToolDock();
}

/* ------------------------------------------------------------------ Cursive Margin Quill */
function quillWords(html) {
  const words = [];
  html.replace(/>([^<]+)</g, (_, text) => {
    text.replace(/\S+/g, (w) => {
      words.push(w);
      return w;
    });
    return "";
  });
  const step = Math.min(0.05, 2.0 / Math.max(1, words.length));
  let i = 0;
  return html.replace(/>([^<]+)</g, (_, text) => {
    const out = text.replace(/\S+/g, (w) => {
      const t = i * step;
      i += 1;
      return `<span class="w" style="--t:${t.toFixed(2)}s;--d:0.16s">${w}</span>`;
    });
    return `>${out}<`;
  });
}

/* ------------------------------------------------------------------ Teaching by doing
   Nobody reads a rules card. Floor One teaches the loop one move at a time, through P'taxx's margin,
   and every tool stays hidden until the room hands it over. Returning players get everything. */
function learnKeys() {
  return ["arrived", "candle", "key", "tabs", "footer", "modes", "index", "watch", "rift"];
}
function allLearned() {
  return Object.fromEntries(learnKeys().map((k) => [k, true]));
}
function learn(key, { pulse = null, toast = null } = {}) {
  if (state.learned[key]) return false;
  state.learned[key] = true;
  saveState();
  syncLearned();
  if (pulse) {
    const el = document.querySelector(pulse);
    if (el) {
      el.classList.add("just-arrived", "tut-target");
      el.addEventListener("click", () => el.classList.remove("tut-target"), { once: true });
      setTimeout(() => el.classList.remove("just-arrived"), 1200);
    }
  }
  if (toast) toolToast(toast);
  return true;
}
function syncLearned() {
  const b = document.body.classList;
  for (const k of learnKeys()) b.toggle(`no-${k}`, !state.learned[k]);
  b.toggle("tut-f1", !!tutStep());
}
// Where the newcomer stands on Floor One, read straight from what they have done.
function tutStep() {
  if (state.learned.footer || state.floor !== "f1") return null;
  if (!state.proven["f1-case-severing"]) return pinnedClaimId === "f1-blame" ? "heat" : "lie";
  if (!state.solved["sol-name"]) return "name";
  return "descend";
}
const TUT_LINES = {
  lie: [
    "Keep your voice down. K’aelen is still on the stair.",
    "This is the Guild’s record of the Severing. Every kitten in Nyand learns it by heart.",
    "One line in it is a lie. The glowing one. Touch it.",
  ],
  heat: [
    "Got it. You’re holding their lie.",
    "Now the candle. Move it over the page. My handwriting comes up under the heat.",
    "Find my line about where the Severing really started. Touch it.",
  ],
  name: [
    "Proven. Three thousand years of slander, broken by one candle.",
    "Now the name they struck out. The priests scrubbed it. The masons forgot to.",
    "Open their Survey. The tab above the page.",
  ],
  "name:f1-survey": [
    "Three claws cut in the stone. First Era script. Nobody reads it anymore.",
    "Except me. My Key is up top. The First Era Key. Three claws, three letters, one surname.",
    "Carry it back to the Vulgate and lift the black bar.",
  ],
  "name:back": [
    "You have the name. Click the black bar on the Vulgate and write it in.",
  ],
};
let tutSawSurvey = false;
let lastTutKey = null;
function tutorialMargin(art) {
  const step = tutStep();
  if (!step || step === "descend") return null;
  let key = step;
  if (step === "name" && art.id === "f1-survey") key = "name:f1-survey";
  else if (step === "name" && tutSawSurvey) key = "name:back";
  return { key: `tut:${key}`, lines: TUT_LINES[key] };
}
function tutorialMode(art) {
  const step = tutStep();
  if (step === "lie") return "guild";
  if (step === "heat") return "candle";
  if (step === "name") return art.id === "f1-vulgate" ? "guild" : state.truthMode;
  return null;
}
function markTutorial(art) {
  document.querySelectorAll(".tut-target:not(.just-arrived)").forEach((el) => {
    if (el.closest("#desk-stage, #folio-tabs, #descent-footer")) el.classList.remove("tut-target");
  });
  const step = tutStep();
  syncLearned();
  if (!step) return;
  if (step === "heat") {
    learn("candle", { pulse: '#tool-dock .is-candle' });
    scheduleGuide();
  }
  if (step === "name") {
    learn("tabs");
    if (art.id === "f1-survey") {
      tutSawSurvey = true;
      learn("key", { pulse: "#btn-cipher" });
    }
  }
  if (step === "descend") {
    learn("footer");
    learn("modes");
  }
  const sel = {
    lie: '[data-claim="f1-blame"]',
    heat: '[data-claim="f1-blast-heat"]',
    name: art.id === "f1-survey" ? '[data-artifact="f1-vulgate"]' : tutSawSurvey ? ".redaction-bar" : '[data-artifact="f1-survey"]',
    descend: "#descent-footer [data-go-floor]",
  }[step];
  // The descent footer renders after the folio, so mark on the next frame.
  requestAnimationFrame(() => {
    if (tutStep() === null && step !== "descend") return;
    document.querySelectorAll(sel).forEach((el) => el.classList.add("tut-target"));
    if (step !== "descend") document.querySelector("#desk-stage .ptaxx-margin")?.classList.add("is-tutor");
    // On a phone the margin sits above the page. Once P'taxx finishes writing, bring the target into view.
    const stepKey = `${step}:${art.id}`;
    if (stepKey !== lastTutKey && window.innerWidth <= 860) {
      setTimeout(() => {
        if (tutStep() === step) document.querySelector(sel)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 2800);
    }
    lastTutKey = stepKey;
  });
}

/* Show, then let them do it: the candle drifts to P'taxx's line by itself, holds there,
   and hands the flame back the moment the mouse moves. It comes back if they stall. */
let guideTimers = [];
function scheduleGuide() {
  guideTimers.forEach(clearTimeout);
  guideTimers = [setTimeout(guideCandle, 3000), setTimeout(guideCandle, 22000)];
}
function guideCandle() {
  if (tutStep() !== "heat" || !activeFlame) return;
  const stage = document.querySelector("#desk-stage .heat-stage");
  const tgt = stage?.querySelector('.heat-layer-stray [data-claim="f1-blast-heat"]');
  if (!stage || !tgt) return;
  const sr = stage.getBoundingClientRect();
  const tr = tgt.getBoundingClientRect();
  const to = { x: tr.left - sr.left + Math.min(tr.width / 2, 160), y: tr.top - sr.top + tr.height / 2 + 22 };
  const from = { x: sr.width * 0.15, y: sr.height * 0.7 };
  stage.scrollIntoView({ behavior: "smooth", block: "center" });
  const t0 = performance.now();
  let handed = false;
  const takeOver = () => { handed = true; };
  stage.addEventListener("pointermove", takeOver, { once: true });
  const step = (t) => {
    if (handed || tutStep() !== "heat") return;
    const k = Math.min(1, (t - t0) / 1600);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    activeFlame.setPointer(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    stage.classList.add("is-hovering");
    if (k < 1) requestAnimationFrame(step);
    else tgt.classList.add("is-lit", "tut-target");
  };
  requestAnimationFrame(step);
}

/* A proof lands like a stamp on the whole room. */
function proofStamp(title) {
  const el = document.createElement("div");
  el.className = "proof-stamp";
  el.innerHTML = `PROVEN<small>${esc(title || "")}</small>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

/* ------------------------------------------------------------------ Arrival
   The first walk into Floor One. The hall, the sconces, a lantern on the far stair, four lines. */
function playArrival(done) {
  const el = $("arrival");
  if (!el) return done();
  el.hidden = false;
  el.classList.remove("is-leaving");
  const lines = [...el.querySelectorAll(".arr-line")];
  const go = $("arr-go");
  const timers = [];
  const at = [700, 2600, 6200, 8600, 11000];
  lines.forEach((ln, i) =>
    timers.push(setTimeout(() => {
      lines.slice(0, i).forEach((p) => p.classList.add("is-past"));
      ln.classList.add("is-on");
    }, at[i] ?? 700 + i * 2400))
  );
  timers.push(setTimeout(() => go.classList.add("is-on"), 12400));
  const stopDust = arrivalDust($("arr-dust"));
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    learn("arrived");
    playCandleWhoosh();
    el.classList.add("is-leaving");
    done();
    setTimeout(() => {
      el.hidden = true;
      stopDust();
      lines.forEach((p) => p.classList.remove("is-on", "is-past"));
      go.classList.remove("is-on");
    }, 1150);
  };
  go.onclick = finish;
  $("arr-skip").onclick = finish;
}
function arrivalDust(canvas) {
  if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const c = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let w, h, raf = 0;
  const size = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  window.addEventListener("resize", size);
  const motes = Array.from({ length: 140 }, () => ({
    x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7,
    vx: (Math.random() - 0.3) * 0.00012, vy: -(0.00004 + Math.random() * 0.00016), p: Math.random() * 6.28,
    warm: Math.random() < 0.78,
  }));
  const t0 = performance.now();
  const frame = (t) => {
    const k = Math.min(1, (t - t0) / 3000);
    c.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.x += m.vx * 16 + Math.sin(t / 1900 + m.p) * 0.00008;
      m.y += m.vy * 16;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      if (m.x > 1.02) m.x = -0.02;
      // Brighter inside the shaft of light falling from the upper left.
      const shaft = Math.max(0, 1 - Math.abs(m.x - (0.36 + (m.y - 0.2) * 0.32)) / 0.16);
      const a = k * (0.12 + 0.5 * shaft) * (0.6 + 0.4 * Math.sin(t / 700 + m.p)) * m.z;
      const r = (0.6 + m.z * 1.9) * (1 + shaft * 0.5);
      c.fillStyle = m.warm ? `rgba(255,214,150,${a})` : `rgba(196,168,255,${a})`;
      c.beginPath();
      c.arc(m.x * w, m.y * h, r, 0, 6.283);
      c.fill();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
}

function ptaxxMarginHtml(marginKey, paragraphs) {
  const firstTime = !state.writtenMargins[marginKey];
  if (firstTime) {
    state.writtenMargins[marginKey] = true;
    saveState();
  }
  const inner = paragraphs.map((p) => `<p>${esc(p)}</p>`).join("");
  return `
    <aside class="ptaxx-margin${firstTime ? " is-writing" : ""}" aria-label="P’taxx’s contraband margin note">
      <p class="ptaxx-label">In the margin · P’taxx’s hand</p>
      <div class="ptaxx-hand">${firstTime ? quillWords(inner) : inner}</div>
      <p class="ptaxx-sign">— P’t.</p>
    </aside>`;
}

/* ------------------------------------------------------------------ Contradiction Engine & Floor Progression */
function casesForFloor(floorId) {
  return CONTRADICTIONS.filter((c) => c.floor === floorId);
}

function isClaimProven(claimId) {
  return !!state.provenClaims[claimId];
}

function floorSolved(floor) {
  if (floor.id === "f1") return !!state.proven["f1-case-severing"] && !!state.solved["sol-name"];
  if (floor.id === "b1") return !!state.proven["b1-case-heresy"] && !!state.proven["b1-case-mokto"];
  if (floor.id === "b2") return !!state.proven["b2-case-verdict"];
  if (floor.id === "b3") return state.locusFound;
  if (floor.id === "b4") return !!state.proven["b4-case-hort"] && !!state.solved["orachys-missing"];
  if (floor.id === "b5") return !!state.proven["b5-case-paws"] && !!state.proven["b5-case-censored"];
  if (floor.id === "b6") return state.vaultAwake;
  return false;
}

function checkFloorUnlocks() {
  if (state.proven["f1-case-severing"] && state.solved["sol-name"]) unlockFloor("b1");
  if (state.proven["b1-case-heresy"] && state.proven["b1-case-mokto"]) unlockFloor("b2");
  if (state.proven["b2-case-verdict"]) unlockFloor("b3");
  if (state.proven["b4-case-hort"] && state.solved["orachys-missing"]) unlockFloor("b5");
  if (state.proven["b5-case-paws"] && state.proven["b5-case-censored"]) unlockFloor("b6");
}

function triggerLanternSweep() {
  const el = document.createElement("div");
  el.className = "lantern-sweep";
  el.setAttribute("aria-hidden", "true");
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1700);
}

async function handleClaimClick(claimId) {
  if (!claimId) return;
  if (isClaimProven(claimId)) {
    lastClaspMsg = { text: "That evidence is already sealed into P’taxx’s ledger.", isError: false };
    renderChamber();
    return;
  }

  // Toggle unpin if clicking the already-pinned claim
  if (pinnedClaimId === claimId) {
    pinnedClaimId = null;
    lastClaspMsg = null;
    renderChamber();
    return;
  }

  // Pin Claim A if nothing pinned yet
  if (!pinnedClaimId) {
    pinnedClaimId = claimId;
    lastClaspMsg = null;
    playWaxCrack();
    renderChamber();
    return;
  }

  // Ask the keeper whether these two contradict each other. The pairings are not in this page.
  const a = pinnedClaimId;
  const b = claimId;
  pinnedClaimId = null;
  const res = await ask("fractured/link", { a, b });
  if (res.offline || res.quiet) {
    lastClaspMsg = { text: res.utterance || "The keeper is quiet. Try again in a moment.", isError: true };
    renderChamber();
    return;
  }
  const match = res.match ? res : null;

  if (match) {
    state.proven[match.id] = true;
    state.verdicts[match.id] = { verdict: match.verdict, ptaxxReact: match.ptaxxReact };
    for (const id of [...(match.claims || []), a, b]) state.provenClaims[id] = true;
    for (const [id, reveal] of Object.entries(match.cleared || {})) {
      state.solved[id] = true;
      state.reveals[id] = reveal;
    }
    floorWatch = Math.max(0, floorWatch - 1);
    lastClaspMsg = { text: `${match.verdict} — P’taxx: “${match.ptaxxReact}”`, isError: false };
    playContradictionSeal();
    proofStamp(casesForFloor(state.floor).find((c) => c.id === match.id)?.title);
    checkFloorUnlocks();
    saveState();
    renderAll();
    return;
  }

  // Mismatch -> Guild Watch tension!
  floorWatch += 1;
  state.watchAlerts += 1;
  state.learned.watch = true;
  playLanternThud();
  // On the first floor a miss keeps the lie in hand and the candle walks you back to the right line.
  if (state.floor === "f1" && !state.learned.footer && !state.proven["f1-case-severing"] && state.learned.candle) {
    pinnedClaimId = "f1-blame";
    toolToast("Wrong line. Still holding their lie. Look for my handwriting, the line about where it started.");
    setTimeout(guideCandle, 900);
  }
  const nextCase = casesForFloor(state.floor).find((c) => !state.proven[c.id]);
  if (floorWatch >= 3) {
    floorWatch = 0;
    triggerLanternSweep();
    lastClaspMsg = {
      text: `K’aelen’s lantern swept past the chamber door! Keep your paws steady. Hint: ${nextCase ? nextCase.hint : "Link a Guild claim directly with the fact that contradicts it."}`,
      isError: true,
    };
  } else {
    lastClaspMsg = {
      text: `Those two don’t contradict each other (Guild Watch ${floorWatch}/3). ${nextCase ? nextCase.hint : ""}`,
      isError: true,
    };
  }
  saveState();
  renderChamber();
}

function renderCaseLedger(floor) {
  const cases = casesForFloor(floor.id);
  if (!cases.length) return "";
  const pipsHtml = cases
    .map(
      (c) => `
      <span class="case-pip${state.proven[c.id] ? " is-proven" : ""}">
        <span class="case-pip-dot" aria-hidden="true"></span>
        <span>${esc(c.title)}${state.proven[c.id] ? " · Proven" : ""}</span>
      </span>`
    )
    .join("");

  const watchHtml = `
    <span class="watch-meter${floorWatch > 0 ? " is-alert" : ""}" title="Wrong links draw Archivist K’aelen’s lantern">
      <span>Guild Watch</span>
      <span class="watch-pips" aria-hidden="true">
        ${[1, 2, 3].map((i) => `<span class="watch-pip${floorWatch >= i ? " is-lit" : ""}"></span>`).join("")}
      </span>
    </span>`;

  const pinnedLabel = pinnedClaimId ? CLAIM_LABELS[pinnedClaimId] || pinnedClaimId : null;
  const allDone = cases.every((c) => state.proven[c.id]);
  const claspRow = pinnedLabel
    ? `<div class="clasp-row">
        <span>Pinned:</span>
        <span class="clasp-chip">${esc(pinnedLabel)} <button type="button" class="clasp-clear" data-clear-pin aria-label="Unpin evidence">×</button></span>
        <span>→ Now click the contradicting claim (${state.learned.rift ? "use the candle or the Voyd Rift" : "the candle brings up the hidden ink"}).</span>
      </div>`
    : !allDone
      ? `<div class="clasp-row is-idle"><span>Click any underlined claim below to pin it, then link it to the contradicting truth.</span></div>`
      : "";

  const fbHtml = lastClaspMsg
    ? `<p class="clasp-feedback${lastClaspMsg.isError ? " is-error" : ""}">${esc(lastClaspMsg.text)}</p>`
    : "";

  return `
    <div class="case-ledger" aria-live="polite">
      <div class="case-ledger-top">
        <div class="case-pips">${pipsHtml}</div>
        ${watchHtml}
      </div>
      ${claspRow}
      ${fbHtml}
    </div>`;
}

function renderRail() {
  const nav = $("floor-nav");
  nav.innerHTML = FLOORS.map((f) => {
    const unlocked = isUnlocked(f.id);
    const active = state.floor === f.id;
    const flash = justUnlockedFloor === f.id;
    const statusIcon = active ? "◆" : unlocked ? "○" : f.id === "b4" ? "✦" : "×";
    return `
      <button type="button"
        class="floor-btn${unlocked ? " is-unlocked" : " is-locked"}${active ? " is-active" : ""}${flash ? " is-just-unlocked" : ""}"
        data-floor-nav="${esc(f.id)}"
        aria-current="${active ? "step" : "false"}">
        <span class="floor-node" aria-hidden="true"></span>
        <span class="floor-code">${esc(f.code)}</span>
        <span class="floor-label">${esc(f.railName || f.name)}</span>
        <span class="floor-state" aria-hidden="true">${statusIcon}</span>
      </button>`;
  }).join("");

  const sideLabels = {
    newcomer: "Unaligned Visitor (Spoiler-Safe Upper Stacks)",
    fv: "Timestream I · The Furbidden Voyd",
    dp: "Timestream II · The Divergent Path",
    both: "Dual Witness · Both Tellings",
  };
  const provenCount = Object.keys(state.proven).length;
  $("rail-status").innerHTML = `
    <strong>Your Passage</strong>
    <div>${esc(state.tellings.length ? (state.tellings.length === 2 ? sideLabels.both : sideLabels[state.tellings[0]]) + " · proven" : sideLabels[state.side] || "Visitor at the Gate")}</div>
    <div style="margin-top:0.35rem;color:var(--gold-soft)">Depth: ${state.unlocked.length} / ${FLOORS.length} · ${provenCount} / ${CASE_COUNT} contradictions proven${state.cipherCracked ? " · First Era secret found" : ""}</div>
  `;
}

function renderChamber() {
  cleanupCanvases();

  const floor = floorById(state.floor);
  document.body.dataset.floor = floor.id;
  atmo.setFloor(floor.id);
  $("crumb-code").textContent = floor.code;
  $("crumb-name").textContent = floor.name;
  if (floor.sealed) {
    renderSealedFloor(floor);
    return;
  }

  const done = floorSolved(floor);
  $("chamber-head").innerHTML = `
    <p class="eyebrow">${esc(floor.subtitle)}</p>
    <h1 id="chamber-title">${esc(floor.name)}</h1>
    <p class="chamber-desc">${esc(floor.desc)}</p>
    <p class="chamber-goal${done ? " is-done" : ""}">${esc(done ? floor.goalDone : floor.goalOpen)}</p>
  `;
  scratchHeading($("chamber-title"));

  if (!folios(floor).some((a) => a.id === activeArtifactId)) {
    activeArtifactId = folios(floor)[0].id;
    openRedactionId = null;
  }

  $("folio-tabs").innerHTML = folios(floor)
    .map(
      (a) => `
      <button type="button" role="tab" class="folio-tab" data-artifact="${esc(a.id)}" aria-selected="${a.id === activeArtifactId}">
        <span>${esc(a.tab)}</span>
        ${a.badge ? `<span class="tab-badge ${a.badgeClass || ""}">${esc(a.badge)}</span>` : ""}
      </button>`
    )
    .join("");

  const art = folios(floor).find((a) => a.id === activeArtifactId) || folios(floor)[0];
  renderArtifact(floor, art);
  renderDescentFooter(floor);
}

function renderSealedFloor(floor) {
  $("chamber-head").innerHTML = `
    <p class="eyebrow">${esc(floor.subtitle)}</p>
    <h1 id="chamber-title">${esc(floor.name)}</h1>
    <p class="chamber-desc">The Edict of Concealment holds this floor shut. Its records come from the ends of the tellings, and the keeper opens a timestream only to a cat who has walked it.</p>`;
  scratchHeading($("chamber-title"));
  $("folio-tabs").innerHTML = floor.artifacts
    .map((a) => `<button type="button" role="tab" class="folio-tab is-sealed-tab" disabled aria-selected="false"><span>${esc(a.tab)}</span><span class="tab-badge">Sealed</span></button>`)
    .join("");
  $("desk-stage").innerHTML = `
    <div class="sealed-chamber">
      <div class="wax-seal-emblem" aria-hidden="true"><span data-mark="V"></span></div>
      <p class="eyebrow">Edict of Concealment</p>
      <h2>The crimson wax holds.</h2>
      <p>Name two moments from the final Part of a book you have walked, and its timestream opens on every floor below.</p>
      <button type="button" class="gold-btn" data-open-seal>Stand Before the Seal</button>
    </div>`;
  $("descent-footer").innerHTML = `<span class="descent-hint">The forbidden stacks wait behind the seal.</span>`;
}

function renderSealedArtifact(art) {
  const other = TELLING_NAME[art.sealedTelling] || "the other telling";
  return `
    <div class="sealed-chamber is-artifact">
      <p class="eyebrow">Sealed Timestream · ${esc(other)}</p>
      <h2>${esc(art.tab)}</h2>
      <p>This record was written in the timestream of <em>${esc(other)}</em>. Walk that telling to its end, then prove it at the seal, and the ink will hold still long enough to read.</p>
      <button type="button" class="ghost-btn" data-open-seal="${esc(art.sealedTelling)}:${art.bead || 3}">Prove ${esc(other)}</button>
    </div>`;
}

function renderRichText(text) {
  return esc(text)
    .replace(/\[\[redact:([a-z0-9-]+)\]\]/g, (_, id) => {
      const r = REDACTIONS[id];
      if (!r) return "████";
      if (state.solved[id]) {
        return `<span class="redaction-solved" title="Cleared redaction">${esc(state.reveals[id] || "████")}</span>`;
      }
      return `<button type="button" class="redaction-bar" data-open-redact="${esc(id)}" aria-label="Clear redacted text: ${esc(r.label)}">▇▇▇▇ · ${esc(r.label)}</button>`;
    })
    .replace(/\[\[claim:([a-z0-9-]+)\|([^\]]+)\]\]/g, (_, id, label) => {
      const proven = isClaimProven(id);
      const pinned = pinnedClaimId === id;
      const cls = ["claim-btn", pinned ? "is-pinned" : "", proven ? "is-proven" : ""].filter(Boolean).join(" ");
      return `<button type="button" class="${cls}" data-claim="${esc(id)}">${label}</button>`;
    });
}

function renderRedactionPrompt(redactionId) {
  const r = REDACTIONS[redactionId];
  if (!r || state.solved[redactionId]) return "";
  return `
    <form class="redaction-prompt-box" data-redact-form="${esc(r.id)}">
      <label for="redact-input">${esc(r.prompt)}</label>
      <div class="input-row">
        <input id="redact-input" type="text" autocomplete="off" maxlength="80" placeholder="Enter the struck word…">
        <button type="submit" class="gold-btn">Lift the Ink</button>
      </div>
      <p class="feedback" id="redact-feedback" aria-live="polite"></p>
    </form>`;
}

function renderArtifact(floor, art) {
  renderArtifactBody(floor, art);
  linkifyNames($("desk-stage"));
  markTutorial(art);
}

function renderArtifactBody(floor, art) {
  cleanupCanvases();
  const stage = $("desk-stage");
  if (art.sealedTelling) {
    stage.innerHTML = renderSealedArtifact(art);
    return;
  }

  if (art.kind === "dossier") {
    const bodyHtml = art.paragraphs
      .map((p) => {
        if (typeof p === "object" && p.quote) {
          return `<blockquote>${esc(p.quote)}<cite>${esc(p.cite)}</cite></blockquote>`;
        }
        const hasOpen = openRedactionId && String(p).includes(`[[redact:${openRedactionId}]]`);
        return `<p>${renderRichText(p)}</p>${hasOpen ? renderRedactionPrompt(openRedactionId) : ""}`;
      })
      .join("");

    const feHtml = art.firstEra
      ? `<div class="first-era-strip">
          <span class="fe-glyphs" aria-label="Three First Era claw marks">${esc(String.fromCharCode(...(art.firstEra.codes || [])))}</span>
          <span class="fe-hint">${esc(art.firstEra.hint)}</span>
        </div>`
      : "";

    const restricted = art.stamp.includes("RESTRICTED") || art.stamp.includes("COUNCIL");
    const solvedThisFloor = floorSolved(floor);
    const tutor = floor.id === "f1" ? tutorialMargin(art) : null;
    const marginLines = tutor ? tutor.lines : solvedThisFloor && art.ptaxxSolved ? art.ptaxxSolved : art.ptaxx;
    const marginKey = tutor ? tutor.key : `${art.id}:${solvedThisFloor ? "solved" : "open"}`;
    const tutMode = floor.id === "f1" ? tutorialMode(art) : null;
    if (tutMode) state.truthMode = tutMode;
    const hasUnsolvedRedaction = art.paragraphs.some((p) => {
      if (typeof p !== "string") return false;
      const m = p.match(/\[\[redact:([a-z0-9-]+)\]\]/g);
      return m && m.some((tok) => !state.solved[tok.slice(9, -2)]);
    });

    const folioInner = `
      <article class="folio-sheet">
        ${restricted ? `<div class="folio-wax-corner" data-mark="G" aria-hidden="true"></div>` : ""}
        <div class="folio-meta">
          <span class="folio-stamp${restricted ? " is-restricted" : ""}">${esc(art.stamp)}</span>
          <span class="folio-ref">${esc(art.ref)}</span>
        </div>
        <h2 class="folio-title">${esc(art.title)}</h2>
        ${bodyHtml}
        ${feHtml}
      </article>`;

    const mode = state.truthMode || "candle";
    const leftColumnHtml = art.contraband
      ? `
        <div>
          <div class="axis-bar" role="group" aria-label="Read the page as">
            <div class="axis-group">
              <span class="axis-tag">Read it as</span>
              <button type="button" class="axis-btn${mode === "guild" ? " is-active" : ""}" data-truth-mode="guild">Guild Doctrine</button>
              <button type="button" class="axis-btn is-candle${mode === "candle" ? " is-active" : ""}" data-truth-mode="candle">Candle Heat-Ink</button>
              <button type="button" class="axis-btn${mode === "stray" ? " is-active" : ""}" data-truth-mode="stray">Pin Stray Reality</button>
            </div>
            <span class="fe-hint">${mode === "candle" ? "Sweep cursor over parchment · Click black ink to lift redactions" : mode === "stray" ? "Contraband heat-ink pinned" : "Official Guild surface"}</span>
          </div>
          <div class="heat-stage mode-${esc(mode)}" id="heat-stage">
            ${folioInner}
            <div class="heat-layer-stray" aria-label="Stray and P’taxx contraband heat-ink">
              <span class="stray-stamp">${esc(art.contraband.stamp)}</span>
              <h3>${esc(art.contraband.title)}</h3>
              ${art.contraband.paragraphs
                .map(
                  (pair) => `
                  <div class="heat-pair">
                    <p class="lie-struck">${esc(pair.struck)}</p>
                    <p class="truth-ink">${renderRichText(pair.truth)}</p>
                  </div>`
                )
                .join("")}
              ${hasUnsolvedRedaction ? `<button type="button" class="heat-return-btn" data-truth-mode="guild">Return to Guild Surface to lift redactions →</button>` : ""}
            </div>
            <canvas id="flame-fx-canvas" class="flame-fx-canvas" aria-hidden="true"></canvas>
          </div>
        </div>`
      : folioInner;

    stage.innerHTML = `
      ${renderCaseLedger(floor)}
      <div class="spread">
        ${leftColumnHtml}
        ${ptaxxMarginHtml(marginKey, marginLines)}
      </div>`;

    if (art.contraband) bindHeatLens($("heat-stage"));
    if (openRedactionId) $("redact-input")?.focus();
    return;
  }

  if (art.kind === "quadrant") {
    const split = state.fractureSplit[art.id] ?? 50;
    const mode = state.truthMode || "candle";
    const pawSvg = (color) => `
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <ellipse cx="24" cy="31" rx="10" ry="8.5" fill="${color}" opacity="0.88"/>
        <ellipse cx="12" cy="20" rx="4.2" ry="6" transform="rotate(-18 12 20)" fill="${color}" opacity="0.88"/>
        <ellipse cx="20" cy="14" rx="4" ry="6.2" transform="rotate(-6 20 14)" fill="${color}" opacity="0.88"/>
        <ellipse cx="29" cy="14" rx="4" ry="6.2" transform="rotate(6 29 14)" fill="${color}" opacity="0.88"/>
        <ellipse cx="36.5" cy="20" rx="4.2" ry="6" transform="rotate(18 36.5 20)" fill="${color}" opacity="0.88"/>
      </svg>`;

    const layerHtml = (side, cls) => side.sealed ? `
      <div class="fracture-layer ${cls} is-sealed-stream">
        <div class="fracture-head">
          <span class="stream-tag">${esc(side.stream)}</span>
          <h2 class="folio-title">${esc(art.title)}</h2>
          <div class="verdict-stamp verdict-sealed">Sealed Timestream</div>
        </div>
        <p class="sealed-stream-note">The rift tears open onto smoke. You have not proven <em>${esc(TELLING_NAME[side.telling])}</em> through its ${PART_NAME[side.bead || 3]}, so this side of the record will not hold its shape for you.</p>
        <button type="button" class="ghost-btn sealed-stream-btn" data-open-seal="${esc(side.telling)}:${side.bead || 3}">Prove ${esc(TELLING_NAME[side.telling])}</button>
      </div>` : `
      <div class="fracture-layer ${cls}">
        <div class="fracture-head">
          <span class="stream-tag">${esc(side.stream)}</span>
          <h2 class="folio-title">${esc(art.title)}</h2>
          <div class="verdict-stamp ${side.verdictClass}">${esc(side.verdict)}</div>
        </div>
        ${side.body.map((b) => `<p>${renderRichText(b)}</p>`).join("")}
        ${side.pawOwner ? `<div class="paw-seal">${pawSvg(side.pawColor)}<span><strong>${esc(side.pawOwner)}</strong><br>${side.pawCaption ? `<small>${esc(side.pawCaption)}</small>` : ""}</span></div>` : ""}
        <p class="quad-note">${esc(side.note)}</p>
      </div>`;

    stage.innerHTML = `
      ${renderCaseLedger(floor)}
      <div class="fracture-wrap">
        <div class="axis-bar" role="group" aria-label="Two-Axis Core Loop Controls">
          <div class="axis-group">
            <span class="axis-tag">Read it as</span>
            <button type="button" class="axis-btn${mode === "guild" ? " is-active" : ""}" data-truth-mode="guild">Guild Doctrine</button>
            <button type="button" class="axis-btn is-candle${mode === "candle" ? " is-active" : ""}" data-truth-mode="candle">Candle Heat-Ink</button>
            <button type="button" class="axis-btn${mode === "stray" ? " is-active" : ""}" data-truth-mode="stray">Stray / P’taxx</button>
          </div>
          <div class="axis-group">
            <span class="axis-tag">Which telling</span>
            <button type="button" class="axis-btn is-fv${split >= 85 ? " is-active" : ""}" data-snap="96">Book I · Furbidden Voyd</button>
            <button type="button" class="axis-btn${split > 15 && split < 85 ? " is-active" : ""}" data-snap="50">50 / 50</button>
            <button type="button" class="axis-btn is-dp${split <= 15 ? " is-active" : ""}" data-snap="4">Book II · Divergent Path</button>
          </div>
        </div>

        <div class="fracture-stage mode-${esc(mode)}" id="fracture-stage" style="--split:${split}%">
          ${layerHtml(art.fvGuild, "layer-fv")}
          ${layerHtml(art.dpGuild, "layer-dp")}
          <div class="quad-stray-overlay" aria-hidden="true">
            ${layerHtml(art.fvStray, "layer-fv")}
            ${layerHtml(art.dpStray, "layer-dp")}
          </div>
          <canvas id="fracture-fx-canvas" class="fracture-fx-canvas" aria-hidden="true"></canvas>
          <canvas id="flame-fx-canvas" class="flame-fx-canvas" aria-hidden="true"></canvas>
          <div class="fracture-handle" aria-hidden="true">⇄</div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.8rem;flex-wrap:wrap">
          <span class="fe-hint">Candle: sweep it (or tap, on a phone) to warm the heat-ink · Rift: drag the seam to tear the timestreams · Click a lit claim to link it</span>
        </div>
        <input id="fracture-range" class="fracture-range" type="range" min="2" max="98" value="${split}" aria-label="Slide between Timestream I (The Furbidden Voyd) and Timestream II (The Divergent Path)">
      </div>`;

    bindQuadrant(art.id);
    return;
  }

  if (art.kind === "map-room") {
    const activePin = art.pins.find((p) => p.id === state.activeMapPin) || art.pins[0];
    const pinsHtml = art.pins
      .map((p) => {
        const cls = ["map-pin", p.isLocus ? "is-locus" : "", p.isLocus && state.locusFound ? "is-found" : "", p.id === activePin.id ? "is-active" : ""].filter(Boolean).join(" ");
        const label = p.isLocus && !state.locusFound ? "Unmarked Anomaly" : p.name;
        if (p.isLocus && !state.locusFound) {
          // Not on the Guild's map at all: only the candle's heat brings it up out of the vellum.
          return `<button type="button" class="${cls} is-heat-hidden" data-map-pin="${esc(p.id)}" style="left:${p.x}%;top:${p.y}%" aria-label="${esc(label)}"><span class="map-pin-label">${esc(label)}</span></button>`;
        }
        return `<button type="button" class="${cls}" data-map-pin="${esc(p.id)}" style="left:${p.x}%;top:${p.y}%" aria-label="${esc(label)}"><span class="map-pin-label">${esc(label)}</span></button>`;
      })
      .join("");

    stage.innerHTML = `
      <div class="spread">
        <div class="map-table">
          <div class="folio-meta">
            <span class="folio-stamp">FAELSPIRE CARTOGRAPHY · B3</span>
            <span class="folio-ref">Map by Chartru’el Duskyfur</span>
          </div>
          <h2 class="folio-title">${esc(art.title)}</h2>
          <div class="map-canvas-wrap" id="map-heat">
            <img class="map-img" src="./assets/faelspire-map.webp" alt="Illustrated map of the Royal City of Faelspire showing Aard Templu Voreath, Ebon Heights, the Royal Palace, Commerce District, and the Forest Primeval">
            ${pinsHtml}
            <canvas id="flame-fx-canvas" class="flame-fx-canvas" aria-hidden="true"></canvas>
          </div>
          <div class="map-readout" aria-live="polite">
            <p class="eyebrow">${esc(activePin.stamp)}</p>
            <h3>${esc(activePin.name)}</h3>
            <p>${esc(activePin.body)}</p>
          </div>
        </div>
        ${ptaxxMarginHtml(`b3-map:${activePin.id}`, [activePin.ptaxx, ...(state.locusFound ? [] : ["The Guild left something off this map. Hold the candle low over the woods outside the Southwest Gate, bottom left."])])}
      </div>`;

    bindMapCandle();
    stage.querySelectorAll("[data-map-pin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.dataset.mapPin;
        state.activeMapPin = pid;
        if (pid === "locus" && !state.locusFound) {
          state.locusFound = true;
          playInkBurn();
        }
        saveState();
        renderRail();
        renderArtifact(floor, art);
        renderDescentFooter(floor);
        // Update chamber goal bar if newly solved
        const goalEl = document.querySelector(".chamber-goal");
        if (goalEl && floorSolved(floor)) {
          goalEl.textContent = floor.goalDone;
          goalEl.classList.add("is-done");
        }
      });
    });
    return;
  }

  if (art.kind === "sol-sketch") {
    stage.innerHTML = `
      <div class="spread">
        <div class="sketch-card">
          <div class="folio-meta">
            <span class="folio-stamp is-restricted">CONTRABAND · UNSANCTIONED</span>
            <span class="folio-ref">Denidrata Sol · First Era Field Sketch</span>
          </div>
          <h2 class="folio-title">${esc(art.title)}</h2>
          <div class="sketch-heat" id="sketch-heat">
            <canvas id="sol-canvas" class="sketch-canvas" aria-label="Charcoal sketch of a perfect black Voyd disc hovering above a warped Ashai tree and twelve terrified robed feline mages"></canvas>
            <canvas id="flame-fx-canvas" class="flame-fx-canvas" aria-hidden="true"></canvas>
            <div class="hold-ring" id="hold-ring" aria-hidden="true"></div>
          </div>
          <div class="sketch-actions">
            <span class="fe-hint">${esc(art.hint || "")}</span>
            <button type="button" id="btn-ignite-sol" class="gold-btn"${state.solBurned ? " disabled" : ""}>${state.solBurned ? "The Voyd Circle Refuses to Burn" : "Hold the Candle Here"}</button>
          </div>
        </div>
        ${ptaxxMarginHtml("b4-sol", art.ptaxx)}
      </div>`;
    activeSketch = mountSolSketch($("sol-canvas"), "./assets/sol-sketch.webp");
    const heat = $("sketch-heat");
    activeFlame = mountCandleFlame($("flame-fx-canvas"), heat, null);
    const burn = () => {
      if (state.solBurned) return;
      activeSketch?.ignite();
      state.solBurned = true;
      saveState();
      const btn = $("btn-ignite-sol");
      if (btn) {
        btn.textContent = "The Voyd Circle Refuses to Burn";
        btn.disabled = true;
      }
    };
    // The candle is the tool here too: hold it still against the page and the charcoal catches.
    let holdTimer = 0;
    const ring = $("hold-ring");
    const at = (e) => {
      const r = heat.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    heat.addEventListener("pointermove", (e) => activeFlame?.setPointer(...at(e)));
    heat.addEventListener("pointerdown", (e) => {
      if (state.solBurned) return;
      const [x, y] = at(e);
      activeFlame?.setPointer(x, y);
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      ring.classList.add("is-holding");
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        ring.classList.remove("is-holding");
        burn();
      }, 900);
    });
    const release = () => {
      clearTimeout(holdTimer);
      ring.classList.remove("is-holding");
    };
    heat.addEventListener("pointerup", release);
    heat.addEventListener("pointercancel", release);
    heat.addEventListener("pointerleave", (e) => {
      release();
      if (e.pointerType === "mouse") activeFlame?.hide();
    });
    $("btn-ignite-sol")?.addEventListener("click", () => {
      const r = heat.getBoundingClientRect();
      activeFlame?.setPointer(r.width / 2, r.height / 2);
      setTimeout(burn, 600);
    });
    return;
  }

  if (art.kind === "counter") {
    const solved = !!state.solved[art.redactionId];
    const r = REDACTIONS[art.redactionId];
    stage.innerHTML = `
      ${renderCaseLedger(floor)}
      <div class="spread">
        <div class="counter-panel">
          <div class="folio-meta">
            <span class="folio-stamp is-restricted">TOL MANOR LAB · STOLEN LOG</span>
            <span class="folio-ref">Archmage Orachys · Empirical Voyd Trials</span>
          </div>
          <h2 class="folio-title">${esc(art.title)}</h2>
          <div class="odometer is-echo" id="odometer" aria-label="Attempt counter 694,473">
            ${"694473".split("").map((d) => `<span class="odo-digit">${d}</span>`).join("")}
          </div>
          <div class="singularity-stage">
            <div class="singularity-orb" id="singularity-orb"></div>
            <span class="fe-hint" id="singularity-note" style="position:absolute;bottom:0.55rem">${esc(art.labNote || "")}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.6rem;justify-content:center;margin-bottom:0.9rem">
            <button type="button" id="btn-attempt" class="gold-btn">Run Attempt #694,474</button>
            ${!solved && state.counterTested ? `<button type="button" id="btn-deduce" class="ghost-btn">${esc(art.deduce || "")}</button>` : ""}
          </div>
          <ul class="attempt-log">
            ${(art.log || [])
              .map(([num, text, hi]) => {
                const filled = esc(text).replace("{{reveal}}", solved ? `<span class="redaction-solved">${esc(state.reveals[art.redactionId] || "")}</span>` : "▇▇▇▇");
                return `<li${hi ? ' class="is-highlight"' : ""}><span class="attempt-num">${esc(num)}</span><span>${filled}</span></li>`;
              })
              .join("")}
          </ul>
          ${
            solved
              ? `<p class="feedback" style="margin-top:0.9rem">Cleared: <strong>${esc(state.reveals[art.redactionId] || "")}</strong> — the missing condition.${state.proven["b4-case-hort"] ? " B5 (The Nekonomicon) stands open below." : " Now prove the Tol Manor Deed contradiction (Tab 2) to unlock B5."}</p>`
              : `<form class="redaction-prompt-box" data-redact-form="${esc(r.id)}">
                  <label for="redact-input">${esc(r.prompt)}</label>
                  <div class="input-row">
                    <input id="redact-input" type="text" autocomplete="off" maxlength="80" placeholder="Run Attempt #694,474 above or type the missing condition…">
                    <button type="submit" class="gold-btn">Confirm Condition</button>
                  </div>
                  <p class="feedback" id="redact-feedback" aria-live="polite"></p>
                </form>`
          }
        </div>
        ${ptaxxMarginHtml("b4-counter", art.ptaxx)}
      </div>`;

    let count = 694473;
    const deduce = async () => {
      // The deduction is the label itself: the keeper reads its words like any typed answer.
      const res = await liftInk(art.redactionId, art.deduce || "");
      if (res.right) renderAll();
    };
    $("btn-deduce")?.addEventListener("click", deduce);
    $("btn-attempt")?.addEventListener("click", (ev) => {
      count += 1;
      state.counterTested = true;
      saveState();
      const orb = $("singularity-orb");
      const note = $("singularity-note");
      const odo = $("odometer");
      odo.classList.remove("is-echo");
      odo.innerHTML = String(count)
        .padStart(6, "0")
        .split("")
        .map((d) => `<span class="odo-digit">${d}</span>`)
        .join("");
      orb.classList.add("is-open");
      note.textContent = `Attempt #${count.toLocaleString()}: black singularity forming…`;
      setTimeout(() => {
        playSnap();
        orb.classList.remove("is-open");
        note.textContent = `Attempt #${count.toLocaleString()} collapsed with a sharp snap. Marked X. ${art.attemptNote || ""}`;
        ev.target.textContent = `Run Attempt #${(count + 1).toLocaleString()}`;
        if (!state.solved[art.redactionId] && !$("btn-deduce") && art.deduce) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.id = "btn-deduce";
          btn.className = "ghost-btn";
          btn.textContent = art.deduce;
          btn.addEventListener("click", deduce);
          ev.target.parentElement?.appendChild(btn);
        }
      }, 420);
    });
    return;
  }

  if (art.kind === "cipher-secret") {
    stage.innerHTML = `
      <div class="spread">
        <article class="folio-sheet">
          <div class="folio-wax-corner" data-mark="S" aria-hidden="true"></div>
          <div class="folio-meta">
            <span class="folio-stamp is-restricted">FIRST ERA GATHERING · UNTRANSLATED</span>
            <span class="folio-ref">Nekonomicon Spine · Tunic-Style Secret</span>
          </div>
          <h2 class="folio-title">${esc(art.title)}</h2>
          <p>Bound into the spine of the Nekonomicon sits a narrow leaf the Guild declares unreadable. It is not damaged—it is written in First Era claws.</p>
          <div class="first-era-strip">
            <span class="fe-glyphs" style="font-size:2rem">${esc(String.fromCharCode(...(art.cipherCodes || [])))}</span>
            <button type="button" class="pill-btn" data-open-cipher>Open First Era Key</button>
          </div>
          ${
            state.cipherCracked
              ? `<div class="vault-cat-whisper" style="margin-top:1rem">
                  <p class="eyebrow">${esc(state.decoded?.[art.id]?.eyebrow || "")}</p>
                  <blockquote>${esc(state.decoded?.[art.id]?.quote || "")}</blockquote>
                  <p style="margin:0;color:var(--muted)">${esc(state.decoded?.[art.id]?.after || "")}</p>
                </div>`
              : `<form class="redaction-prompt-box" id="cipher-secret-form">
                  <label for="cipher-secret-input">${esc(art.prompt)}</label>
                  <div class="input-row">
                    <input id="cipher-secret-input" type="text" autocomplete="off" maxlength="60" placeholder="Enter the decoded two words…">
                    <button type="submit" class="gold-btn">Speak the Words</button>
                  </div>
                  <p class="feedback" id="cipher-secret-feedback" aria-live="polite"></p>
                </form>`
          }
        </article>
        ${ptaxxMarginHtml("b5-secret", art.ptaxx)}
      </div>`;

    $("cipher-secret-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = $("cipher-secret-input")?.value || "";
      liftInk(art.id, val).then((res) => {
        if (res.right) {
          state.cipherCracked = true;
          saveState();
          renderRail();
          renderArtifact(floor, art);
          return;
        }
        const fb = $("cipher-secret-feedback");
        fb.textContent = "The claws stay still. Open the First Era Key (top right) and match the first word letter by letter.";
        fb.classList.add("is-error");
      });
    });
    return;
  }

  if (art.kind === "vault-loom") {
    renderVaultAndLoom(stage, art);
  }

  if (art.kind === "severing-web") {
    const at = Math.min(state.webStage?.[art.id] || 0, art.stages.length - 1);
    stage.innerHTML = `
      <section class="severing">
        <p class="eyebrow">${esc(art.cite || "")}</p>
        <h2 class="folio-title">${esc(art.title)}</h2>
        <div class="web-frame"><canvas id="web-canvas" aria-label="The web of timestreams"></canvas></div>
        <p class="web-line" id="web-line" aria-live="polite">${esc(art.stages[at])}</p>
        <div class="web-controls">
          <button type="button" class="gold-btn" id="btn-web-next">${at < art.stages.length - 1 ? "Follow the thread" : "Watch it again"}</button>
          <span class="fe-hint">Or press R: the rift takes you further.</span>
        </div>
      </section>`;
    activeWeb = mountSeveringWeb($("web-canvas"));
    activeWeb.setStage(at);
    $("btn-web-next").addEventListener("click", () => advanceWeb(art));
  }
}

function advanceWeb(art) {
  state.webStage = state.webStage || {};
  const now = state.webStage[art.id] || 0;
  const next = now >= art.stages.length - 1 ? 0 : now + 1;
  state.webStage[art.id] = next;
  saveState();
  $("web-line").textContent = art.stages[next];
  $("btn-web-next").textContent = next < art.stages.length - 1 ? "Follow the thread" : "Watch it again";
  activeWeb?.setStage(next);
}

/** The web of timestreams from Book One's climax, drawn the way the website draws a timestream:
 *  a helix of white light in four glow layers, with particles dancing around it. Six of them run to
 *  the cut of the Great Severing; one is followed; it bucks, and a crack runs through everything. */
function mountSeveringWeb(canvas) {
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, dpr = 1, raf = 0, stage = 0, cut = 1, cutGoal = 1, shake = 0, crack = 0, buck = 0, focusAmt = 0;
  const t0 = performance.now();
  let last = t0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sprite = (rgb, n, mid = 0.3) => {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d"), r = n / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(mid, `rgba(${rgb},.45)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
    return c;
  };
  const SW = sprite("255,255,255", 48), SO = sprite("255,214,150", 48), SG = sprite("255,196,110", 128, 0.22);
  const LAY = [[56, "255,160,60", 0.07], [28, "255,195,105", 0.15], [12, "255,232,190", 0.3], [3.6, "255,255,255", 0.95]];
  const BEAMS = 6, CHOSEN = 2;
  const beams = Array.from({ length: BEAMS }, (_, i) => ({
    y: (i + 0.5) / BEAMS, ph: rnd(0, 6.28), spin: rnd(0.35, 0.6) * (i % 2 ? 1 : -1), period: rnd(0.42, 0.62),
    p: Array.from({ length: 230 }, () => ({ f: Math.random(), o: (Math.random() + Math.random() + Math.random() - 1.5) / 1.5, v: 0.03 + Math.random() * 0.08, w: 0.8 + Math.random() * 1.6, ph: Math.random() * 6.28, z: 2.4 + Math.random() * 3.4, g: Math.random() < 0.35 })),
  }));
  const size = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  };
  requestAnimationFrame(size);
  const ro = new ResizeObserver(size); ro.observe(canvas);
  // y of strand s (0 or 1) of beam b at x: a twin helix that turns as time passes.
  const strandY = (b, x, s, t, sc, bk) => {
    const lane = H / BEAMS, A = lane * 0.24;
    const turn = (2 * Math.PI * x) / (W * b.period) + b.ph + t * b.spin;
    const kick = bk ? Math.sin((x / W) * 9 - t * 14) * bk * lane * 0.35 * Math.exp(-((x / W - 0.45) ** 2) * 6) : 0;
    return b.y * H + (s ? -1 : 1) * A * Math.cos(turn) + kick;
  };
  function frame(now) {
    const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!W) { raf = requestAnimationFrame(frame); return; }
    const sc = Math.max(0.45, Math.min(1, H / 640));
    cut += (cutGoal - cut) * Math.min(1, dt * 2.2);
    focusAmt += ((stage >= 2 ? 1 : 0) - focusAmt) * Math.min(1, dt * 2.5);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#05030c"; ctx.fillRect(0, 0, W, H);
    if (shake > 0) { ctx.translate(rnd(-1, 1) * shake * 10, rnd(-1, 1) * shake * 6); shake *= Math.exp(-dt * 3.2); if (shake < 0.02) shake = 0; }
    buck *= Math.exp(-dt * 1.4);
    const edge = W * cut;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    beams.forEach((b, bi) => {
      const lit = bi === CHOSEN ? 1 : 1 - 0.82 * focusAmt;
      const bk = bi === CHOSEN ? buck : buck * 0.35;
      for (let s = 0; s < 2; s++) {
        ctx.beginPath();
        for (let x = 0; x <= edge; x += 4) {
          const y = strandY(b, x, s, t, sc, bk);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        for (const [w, rgb, a] of LAY) { ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = w * 0.62 * sc; ctx.globalAlpha = a * lit; ctx.stroke(); }
      }
      // dancing particles around the helix
      for (const q of b.p) {
        q.f = (q.f + q.v * dt * 0.35) % 1;
        const x = q.f * W;
        if (x > edge) continue;
        const mid = (strandY(b, x, 0, t, sc, bk) + strandY(b, x, 1, t, sc, bk)) / 2;
        const spread = Math.abs(strandY(b, x, 0, t, sc, bk) - mid) + 16 * sc;
        const y = mid + q.o * spread + Math.sin(t * q.w + q.ph) * 3 * sc;
        const z = q.z * sc;
        ctx.globalAlpha = 0.8 * lit;
        ctx.drawImage(q.g ? SO : SW, x - z, y - z, z * 2, z * 2);
      }
      // where a strand ends at the cut, it burns
      if (cut < 0.995) {
        const pu = 0.85 + 0.15 * Math.sin(t * 3.2 + bi);
        for (let s = 0; s < 2; s++) {
          const hy = strandY(b, edge, s, t, sc, bk);
          ctx.globalAlpha = 0.9 * pu * lit; ctx.drawImage(SG, edge - 48 * sc, hy - 48 * sc, 96 * sc, 96 * sc);
          ctx.globalAlpha = lit; ctx.drawImage(SW, edge - 11 * sc, hy - 11 * sc, 22 * sc, 22 * sc);
        }
      }
    });
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    if (cut < 0.995) {
      // past the cut there is nothing at all
      ctx.fillStyle = "#000"; ctx.fillRect(edge + 2, -20, W - edge + 20, H + 40);
      const g = ctx.createLinearGradient(edge - 6, 0, edge + 14, 0);
      g.addColorStop(0, "rgba(255,240,210,0)"); g.addColorStop(0.3, "rgba(255,240,210,0.55)"); g.addColorStop(1, "rgba(255,240,210,0)");
      ctx.fillStyle = g; ctx.fillRect(edge - 6, 0, 20, H);
      ctx.fillStyle = `rgba(229,189,100,${0.85 * Math.min(1, (1 - cut) * 4)})`;
      ctx.font = `italic ${Math.round(16 * sc + 4)}px Georgia, serif`; ctx.textAlign = "center";
      ctx.fillText("the Great Severing", edge + (W - edge) / 2, H / 2);
    }
    if (crack > 0.03) {
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 2.4; ctx.strokeStyle = `rgba(255,255,255,${crack})`;
      ctx.shadowColor = "rgba(180,200,255,0.9)"; ctx.shadowBlur = reduce ? 0 : 16;
      ctx.beginPath();
      let x = W * 0.45; ctx.moveTo(x, 0);
      for (let y = 0; y <= H; y += 16) { x += rnd(-12, 12); ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.shadowBlur = 0; ctx.globalCompositeOperation = "source-over";
      crack *= Math.exp(-dt * 0.9);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    setStage(n) {
      stage = n;
      cutGoal = n >= 1 ? 0.72 : 1;
      if (n === 3) { shake = reduce ? 0 : 1; crack = 1; buck = reduce ? 0 : 1; }
      if (n === 0) { crack = 0; buck = 0; }
    },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); },
  };
}

function bindMapCandle() {
  const wrap = $("map-heat");
  if (!wrap) return;
  activeFlame = mountCandleFlame($("flame-fx-canvas"), wrap, null);
  const hidden = wrap.querySelector(".is-heat-hidden");
  let cool = 0;
  const warm = (e) => {
    if (state.truthMode !== "candle") return;
    const r = wrap.getBoundingClientRect();
    activeFlame?.setPointer(e.clientX - r.left, e.clientY - r.top);
    if (!hidden) return;
    const h = hidden.getBoundingClientRect();
    const d = Math.hypot(e.clientX - (h.left + h.width / 2), e.clientY - (h.top + h.height / 2));
    if (d < 110) {
      if (!hidden.classList.contains("is-warmed")) playCandleWhoosh();
      hidden.classList.add("is-warmed");
      clearTimeout(cool);
      cool = setTimeout(() => hidden.classList.remove("is-warmed"), 2600);
    }
  };
  wrap.addEventListener("pointermove", warm);
  wrap.addEventListener("pointerdown", warm);
  wrap.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") activeFlame?.hide();
  });
}

function applyTruthMode(container, newMode) {
  if (!["guild", "candle", "stray"].includes(newMode)) return;
  const changed = state.truthMode !== newMode;
  state.truthMode = newMode;
  saveState();
  if (changed && (newMode === "candle" || newMode === "stray")) {
    playCandleWhoosh();
  }
  if (newMode !== "candle") {
    activeFlame?.hide();
    activeFlame?.clearMask();
  }
  if (container) {
    container.classList.remove("mode-guild", "mode-candle", "mode-stray", "is-hovering");
    container.classList.add(`mode-${newMode}`);
  }
  document.querySelectorAll("[data-truth-mode]").forEach((btn) => {
    if (btn.classList.contains("axis-btn")) {
      btn.classList.toggle("is-active", btn.dataset.truthMode === newMode);
    }
  });
  syncToolDock();
}

function bindHeatLens(stageEl) {
  if (!stageEl) return;
  const overlayEl = stageEl.querySelector(".heat-layer-stray");
  activeFlame = mountCandleFlame($("flame-fx-canvas"), stageEl, overlayEl);

  // On a phone there is no hover: a tap sets the flame down, a drag paints heat across the ink.
  stageEl.addEventListener("pointerdown", (e) => {
    if (state.truthMode !== "candle" || e.pointerType === "mouse") return;
    if (e.target.closest(".redaction-prompt-box, .redaction-bar")) return;
    const r = stageEl.getBoundingClientRect();
    activeFlame?.setPointer(e.clientX - r.left, e.clientY - r.top);
    stageEl.classList.add("is-hovering");
  });
  stageEl.addEventListener("pointermove", (e) => {
    if (state.truthMode !== "candle") return;
    // Keep the candle aside when hovering interactive redaction controls
    if (e.target.closest(".redaction-prompt-box, .redaction-bar")) {
      stageEl.classList.remove("is-hovering");
      activeFlame?.hide();
      return;
    }
    const r = stageEl.getBoundingClientRect();
    activeFlame?.setPointer(e.clientX - r.left, e.clientY - r.top);
    stageEl.classList.add("is-hovering");
  });
  stageEl.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return; // a lifted finger leaves the flame where it was set down
    stageEl.classList.remove("is-hovering");
    activeFlame?.hide();
  });
  document.querySelectorAll("[data-truth-mode]").forEach((btn) => {
    btn.addEventListener("click", () => applyTruthMode(stageEl, btn.dataset.truthMode));
  });
}

function bindQuadrant(artifactId) {
  const box = $("fracture-stage");
  const range = $("fracture-range");
  const fxCanvas = $("fracture-fx-canvas");
  if (!box || !range) return;

  activeSeam = mountFractureSeam(fxCanvas, () => state.fractureSplit[artifactId] ?? 50);
  const overlayEl = box.querySelector(".quad-stray-overlay");
  activeFlame = mountCandleFlame($("flame-fx-canvas"), box, overlayEl);

  let lastPct = state.fractureSplit[artifactId] ?? 50;
  const setSplit = (pct, fromUser = false) => {
    const clamped = Math.max(2, Math.min(98, Math.round(pct)));
    const delta = Math.abs(clamped - lastPct);
    lastPct = clamped;
    state.fractureSplit[artifactId] = clamped;
    box.style.setProperty("--split", `${clamped}%`);
    range.value = String(clamped);
    if (fromUser && delta > 0) {
      activeSeam?.nudge(Math.min(1.4, delta * 0.14));
      playRiftWhisper(clamped);
    }
    document.querySelectorAll("[data-snap]").forEach((b) => {
      const s = Number(b.dataset.snap);
      const active = (s === 96 && clamped >= 85) || (s === 4 && clamped <= 15) || (s === 50 && clamped > 15 && clamped < 85);
      b.classList.toggle("is-active", active);
    });
  };

  let dragging = false;
  const fromClientX = (clientX) => {
    const r = box.getBoundingClientRect();
    return ((clientX - r.left) / r.width) * 100;
  };

  box.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".claim-btn, [data-open-seal]")) return;
    if (e.pointerType !== "mouse" && state.truthMode === "candle") {
      const r = box.getBoundingClientRect();
      const seamX = r.left + (r.width * (state.fractureSplit[artifactId] ?? 50)) / 100;
      if (Math.abs(e.clientX - seamX) > 36) {
        activeFlame?.setPointer(e.clientX - r.left, e.clientY - r.top);
        box.classList.add("is-hovering");
        return;
      }
    }
    dragging = true;
    box.setPointerCapture(e.pointerId);
    setSplit(fromClientX(e.clientX), true);
  });
  box.addEventListener("pointermove", (e) => {
    if (dragging) {
      setSplit(fromClientX(e.clientX), true);
    }
    if (state.truthMode === "candle" && (e.pointerType === "mouse" || !dragging)) {
      const r = box.getBoundingClientRect();
      activeFlame?.setPointer(e.clientX - r.left, e.clientY - r.top);
      box.classList.add("is-hovering");
    }
  });
  box.addEventListener("pointerup", () => {
    dragging = false;
    saveState();
  });
  box.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    if (!dragging) {
      box.classList.remove("is-hovering");
      activeFlame?.hide();
    }
  });

  range.addEventListener("input", () => setSplit(Number(range.value), true));
  range.addEventListener("change", () => saveState());
  document.querySelectorAll("[data-snap]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSplit(Number(btn.dataset.snap), true);
      activeSeam?.nudge(1.1);
      saveState();
    });
  });
  document.querySelectorAll("[data-truth-mode]").forEach((btn) => {
    btn.addEventListener("click", () => applyTruthMode(box, btn.dataset.truthMode));
  });
}

/* ------------------------------------------------------------------ B6: Blank Diary + 4 Dice + Animated Luminous Loom */

function renderVaultAndLoom(stage, art) {
  const TIMESTREAM_NODES = art.nodes || [];
  const TIMESTREAM_EDGES = art.edges || [];
  const FOUR_DICE = art.dice || [];
  if (activeLoom) {
    activeLoom.destroy();
    activeLoom = null;
  }
  const awake = state.vaultAwake;
  const selected = TIMESTREAM_NODES.find((n) => n.id === state.selectedLoomNode) || TIMESTREAM_NODES[TIMESTREAM_NODES.length - 1];

  const showDice = awake && (state.diceCast || state.cipherCracked);
  const diceHtml = showDice
    ? `<div class="vault-dice-row" aria-label="C.A.T.'s four carved dice">
        ${FOUR_DICE.map((d) => `<div class="vault-die">${d.svg}<small><strong>${esc(d.name)}</strong><br>${esc(d.sub)}</small></div>`).join("")}
      </div>`
    : awake
      ? `<div style="margin-top:0.85rem"><button type="button" id="btn-cast-dice" class="ghost-btn">Cast C.A.T.’s Four Dice onto the Blank Page</button></div>`
      : "";

  const provenTotal = Object.keys(state.proven).length;
  const stealthRank =
    state.watchAlerts <= 1 ? "Ghost in the Stacks" : state.watchAlerts <= 4 ? "Careful Trespasser" : "K’aelen Heard Your Claws";

  const diaryHtml = `
    <div class="vault-diary" id="vault-diary">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(74,48,22,0.28);padding-bottom:0.6rem">
        <span style="font:400 0.72rem/1 var(--caps);letter-spacing:0.18em;text-transform:uppercase;color:#6c4620">Archmages’ Vault · B6</span>
        <span style="font:400 0.72rem/1 var(--caps);letter-spacing:0.12em;color:#6c4620">Denidrata Sol · First Era</span>
      </div>
      <div class="vault-blank-note">
        ${(art.blank || []).map((line, i) => `<p${i === 0 ? ' style="font-size:1.15rem;color:#3d2814"' : ""}>${esc(line)}</p>`).join("")}
        ${
          !awake
            ? `<div style="margin-top:1.2rem"><button type="button" id="btn-wake-vault" class="gold-btn">Hold the Voyd to the Blank Page</button></div>`
            : `<div class="vault-cat-whisper">
                <p class="eyebrow">${esc(art.whisperEyebrow || "")}</p>
                ${(art.whisper || []).map((q) => `<blockquote>${esc(q)}</blockquote>`).join("")}
                <div class="vault-case-tally">
                  <span><strong>P’taxx’s Ledger:</strong> ${provenTotal} / ${CASE_COUNT} Contradictions Proven</span>
                  <span><strong>Stealth Rank:</strong> ${esc(stealthRank)} (${state.watchAlerts} Guild Watch ${state.watchAlerts === 1 ? "alert" : "alerts"})</span>
                </div>
                ${diceHtml}
              </div>`
        }
      </div>
      <div style="font:400 0.7rem/1 var(--caps);letter-spacing:0.16em;color:rgba(74,48,22,0.65)">GUARDS ON DUTY FIFTEEN/NINE · NO INK MAY LEAVE THE VAULT</div>
    </div>`;

  const nodesSvg = TIMESTREAM_NODES.map((n) => {
    const isSel = n.id === selected.id;
    return `
      <g class="loom-node${n.openBranch ? " is-open-branch" : ""}" data-loom-node="${esc(n.id)}" role="button" tabindex="0" aria-label="${esc(n.label)}: ${esc(n.sub)}" style="color:${n.color}">
        <circle cx="${n.x}" cy="${n.y}" r="${isSel ? 17 : 12}" fill="${n.openBranch ? "rgba(255,240,184,0.14)" : "#0b0816"}" stroke="${n.color}" stroke-width="${isSel ? 3.5 : 2.2}"/>
        ${n.openBranch ? `<text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="${n.color}" font-size="16" font-family="Cinzel, serif">+</text>` : `<circle cx="${n.x}" cy="${n.y}" r="4.5" fill="${n.color}"/>`}
        <text x="${n.x}" y="${n.y - 23}" text-anchor="middle" fill="#f7eedb" font-size="12" font-family="Cinzel, serif" letter-spacing="1.2">${esc(n.label)}</text>
        <text x="${n.x}" y="${n.y + 33}" text-anchor="middle" fill="#c8bcd8" font-size="11.5" font-style="italic" font-family="'IM Fell English', serif">${esc(n.sub)}</text>
      </g>`;
  }).join("");

  const scribeHtml = selected.openBranch
    ? `
      <div class="scribe-box">
        <p class="eyebrow">Draft a Dispatch from the Voyd · Up to 150 Words</p>
        <div class="scribe-grid">
          <div>
            <label for="scribe-fork">Choose your fork point</label>
            <select id="scribe-fork">
              ${(art.forks || []).map((f) => `<option value="${esc(f)}">${esc(f)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label for="scribe-name">Scribe name or handle</label>
            <input id="scribe-name" type="text" maxlength="40" placeholder="e.g. Archivist Wren">
          </div>
        </div>
        <div>
          <label for="scribe-text">Write the turning (how does this timestream split?)</label>
          <textarea id="scribe-text" placeholder="The moment the pawsition shifted, the amethyst walls stopped humming…"></textarea>
        </div>
        <div class="scribe-foot">
          <span class="word-count" id="scribe-wc">0 / 150 words</span>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
            <button type="button" id="btn-preview-dispatch" class="gold-btn">Inscribe Preview Leaf</button>
            <button type="button" id="btn-copy-dispatch" class="ghost-btn">Copy for Clowder</button>
          </div>
        </div>
        <div id="dispatch-preview"></div>
      </div>`
    : "";

  const detailBody = `
    <div>
      <p class="eyebrow">${esc(selected.status)}</p>
      <h3>${esc(selected.title)}</h3>
      <p style="margin:0;color:#e7dcc8">${esc(selected.body)}</p>
      ${scribeHtml}
      ${
        selected.ctas.length
          ? `<div class="loom-actions">${selected.ctas
              .map((c) => `<a class="${c.primary ? "gold-btn" : "ghost-btn"}" href="${esc(c.href)}" target="_blank" rel="noopener">${esc(c.label)}</a>`)
              .join("")}</div>`
          : ""
      }
    </div>`;

  const loomHtml = awake
    ? `
      <section class="loom-shell" aria-label="The Living Timestream Tree">
        <p class="eyebrow">The Loom of Timestreams · Prime Canon &amp; Open Branches</p>
        <h2 class="folio-title" style="margin-bottom:0.35rem">Every Choice Spawns a World. Write the Next Turning.</h2>
        <p style="margin:0;color:var(--muted);max-width:64ch">Click any node along the luminous filaments—inspect Books One through Four, explore canonical side-branches, or select <strong>Timestream +VII</strong> to draft a branch for the Digital Nekonomicon.</p>
        <div class="loom-stage">
          <div class="loom-canvas-layer">
            <canvas id="loom-canvas" class="loom-canvas" aria-hidden="true"></canvas>
            <svg class="loom-svg" viewBox="0 0 820 420" role="img" aria-label="Animated Timestream Tree from The Constant to Books One through Four and open branch Timestream +VII">
              ${nodesSvg}
            </svg>
          </div>
        </div>
        <div class="loom-detail">
          ${
            selected.cover
              ? `<div class="loom-detail-grid"><img class="loom-cover" src="${esc(selected.cover)}" alt="Cover of ${esc(selected.sub)}" width="132" height="210">${detailBody}</div>`
              : detailBody
          }
        </div>
      </section>`
    : "";

  stage.innerHTML = `${diaryHtml}${loomHtml}`;

  if (awake) {
    activeLoom = mountLoomCanvas($("loom-canvas"), TIMESTREAM_NODES, TIMESTREAM_EDGES);
  }

  const diary = $("vault-diary");
  diary?.addEventListener("pointermove", (e) => {
    const r = diary.getBoundingClientRect();
    diary.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    diary.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  });

  $("btn-wake-vault")?.addEventListener("click", () => {
    state.vaultAwake = true;
    saveState();
    playInkBurn();
    renderRail();
    renderChamber();
  });

  $("btn-cast-dice")?.addEventListener("click", () => {
    state.diceCast = true;
    saveState();
    playWaxCrack();
    renderVaultAndLoom(stage, art);
  });

  stage.querySelectorAll("[data-loom-node]").forEach((el) => {
    const select = () => {
      state.selectedLoomNode = el.dataset.loomNode;
      saveState();
      renderVaultAndLoom(stage, art);
    };
    el.addEventListener("click", select);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select();
      }
    });
  });

  const ta = $("scribe-text");
  const wc = $("scribe-wc");
  const updateWc = () => {
    const words = (ta?.value || "").trim().split(/\s+/).filter(Boolean).length;
    if (wc) {
      wc.textContent = `${words} / 150 words`;
      wc.classList.toggle("is-over", words > 150);
    }
    return words;
  };
  ta?.addEventListener("input", updateWc);

  $("btn-preview-dispatch")?.addEventListener("click", () => {
    const fork = $("scribe-fork")?.value || "";
    const scribe = $("scribe-name")?.value.trim() || "Anonymous Two-Legger";
    const body = (ta?.value || "").trim();
    if (!body) {
      $("dispatch-preview").innerHTML = `<p class="feedback is-error">Write at least a line before inscribing your leaf.</p>`;
      return;
    }
    playInkBurn();
    $("dispatch-preview").innerHTML = `
      <div class="dispatch-card">
        <p class="eyebrow" style="color:#7c2b22">Timestream +VII · Unofficial Draft</p>
        <h4>${esc(fork)}</h4>
        <p style="margin:0 0 0.6rem">${esc(body)}</p>
        <p style="margin:0;font-style:italic;font-size:0.9rem">— Inscribed by ${esc(scribe)} · Ready to submit in the Clowder Dispatches</p>
      </div>`;
  });

  $("btn-copy-dispatch")?.addEventListener("click", async (e) => {
    const fork = $("scribe-fork")?.value || "";
    const scribe = $("scribe-name")?.value.trim() || "Two-Legger";
    const body = (ta?.value || "").trim();
    const out = `[Timestream +VII · Fork: ${fork}]\n${body}\n— ${scribe}`;
    try {
      await navigator.clipboard.writeText(out);
      e.currentTarget.textContent = "Copied to Clipboard ✓";
    } catch {
      e.currentTarget.textContent = "Select & Copy Above";
    }
  });
}

function renderDescentFooter(floor) {
  const foot = $("descent-footer");
  if (!floor.nextId) {
    foot.innerHTML = `
      <span class="descent-hint">You have reached the bottom of the Aard Voreath Templu.</span>
      <a class="ghost-btn" href="https://www.thegateofnyandor.com/" target="_blank" rel="noopener">Return to The Gate of Nyandor →</a>`;
    return;
  }

  const nextUnlocked = isUnlocked(floor.nextId);
  if (floor.id === "b3" && !state.sealBroken) {
    if (!state.locusFound) {
      foot.innerHTML = `
        <span class="descent-hint">Locate the unmarked anomaly beyond the Southwest Gate on Chartru’el’s map to reach the B4 Wax Seal.</span>
        <span class="fe-hint">Look at the bottom-left woods outside the city wall.</span>`;
      return;
    }
    foot.innerHTML = `
      <span class="descent-hint">Below B3 sits the Edict of Concealment crimson wax seal (spoilers for both books).</span>
      <button type="button" class="gold-btn" data-open-seal>${esc(floor.nextCta)}</button>`;
    return;
  }
  if (nextUnlocked) {
    foot.innerHTML = `
      <span class="descent-hint">The spiral stair downward stands open.</span>
      <button type="button" class="gold-btn" data-go-floor="${esc(floor.nextId)}">${esc(floor.nextCta)}</button>`;
    return;
  }
  const unlifted = folios(floor).some((a) => [...JSON.stringify(a).matchAll(/\[\[redact:([a-z0-9-]+)\]\]/g)].some((m) => !state.solved[m[1]]));
  foot.innerHTML = `
    <span class="descent-hint">${unlifted ? "The stair downward is barred. Prove this floor’s cases and lift its black bars." : "The stair downward is barred until you prove this floor’s cases."}</span>
    ${folios(floor).length > 1 ? `<span class="fe-hint">Need a clue? Check the other folios above.</span>` : ""}`;
}

/* ------------------------------------------------------------------ Spiral-Stair Descent Drop */
let descending = false;
function goFloor(floorId, { instant = false } = {}) {
  if (!isUnlocked(floorId)) {
    if (floorId === "b4" && (isUnlocked("b3") || state.locusFound)) { openSealModal(); return; }
    const above = FLOORS[FLOORS.findIndex((f) => f.id === floorId) - 1];
    toolToast(floorId === "b4"
      ? "B4 sits behind the Edict’s wax seal. Reach B3 and find what the Guild left off its map first."
      : `${floorById(floorId)?.code || "That floor"} is locked. Prove the cases on ${above ? above.code : "the floor above"} to open the stair.`);
    return;
  }
  if (floorId === state.floor && !instant) return;
  const target = floorById(floorId);
  const prevIdx = FLOORS.findIndex((f) => f.id === state.floor);
  const nextIdx = FLOORS.findIndex((f) => f.id === floorId);

  playStoneDescend();
  if (instant || descending) {
    state.floor = floorId;
    activeArtifactId = null;
    openRedactionId = null;
    pinnedClaimId = null;
    floorWatch = 0;
    lastClaspMsg = null;
    saveState();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  descending = true;
  const dv = $("descent-veil");
  $("descent-kicker").textContent = nextIdx > prevIdx ? "Descending the Spiral Stair" : "Ascending the Amethyst Stair";
  $("descent-code").textContent = target.code;
  $("descent-title").textContent = target.name;
  dv.hidden = false;
  requestAnimationFrame(() => dv.classList.add("is-on"));

  setTimeout(() => {
    state.floor = floorId;
    activeArtifactId = null;
    openRedactionId = null;
    pinnedClaimId = null;
    floorWatch = 0;
    lastClaspMsg = null;
    saveState();
    renderAll();
    window.scrollTo({ top: 0 });
    setTimeout(() => {
      dv.classList.remove("is-on");
      setTimeout(() => {
        dv.hidden = true;
        descending = false;
      }, 280);
    }, 140);
  }, 340);
}

function renderAll() {
  renderRail();
  renderChamber();
  syncToolDock();
  teachFloor();
}

// Each new floor hands over one more tool, and says so once.
function teachFloor() {
  if (!state.entered) return;
  const at = FLOORS.findIndex((f) => f.id === state.floor);
  if (at >= 1) {
    learn("footer");
    learn("modes");
    learn("index", { pulse: "#btn-index", toast: "The Guild Index, top right. Every name in these pages is filed there. Click a name to open it." });
  }
  if (at >= 2) {
    learn("rift", { pulse: "#tool-dock .is-rift", toast: "The Voyd Rift. R, or the button. It tears the page into the other telling." });
  }
  syncLearned();
}

/* ------------------------------------------------------------------ Wax Seal Modal (B4 Gate) */
// The B4 seal asks the Templu's own watchwords (the main question bank on the keeper), drawn from the
// final Part of the chosen book. Two right answers walk that telling to its end, and the keeper then
// opens the sealed floors for that timestream. Nothing here can open them without the keeper.
let sealQuestionId = null;

async function renderSealQuestion() {
  const fb = $("seal-feedback");
  fb.textContent = "";
  fb.classList.remove("is-error");
  $("wax-emblem")?.classList.remove("is-cracking");
  document.querySelectorAll("[data-seal-book]").forEach((b) => b.classList.toggle("is-active", b.dataset.sealBook === sealBook));
  const walked = (state.reach?.[sealBook] || 0) >= sealBead;
  $("seal-question").textContent = walked ? `You have already proven ${TELLING_NAME[sealBook]} that far. It is open to you.` : "The Guardian considers you…";
  $("seal-answer").disabled = walked;
  $("seal-submit").disabled = walked;
  $("seal-progress").textContent = "";
  if (walked) return;
  const res = await ask("question", { book: sealBook, bead: sealBead, skip: state.sealAsked });
  if (res.id) {
    sealQuestionId = res.id;
    state.sealAsked = [...new Set([...state.sealAsked, res.id])].slice(-40);
    $("seal-question").textContent = res.prompt;
    if (res.remaining) $("seal-progress").textContent = res.remaining > 1 ? `${res.remaining} moments to name.` : "One more moment to name.";
    return;
  }
  if (res.utterance && res.state) {
    // The keeper says this Part is already walked: fetch the sealed floors.
    await loadSealed();
    renderSealQuestion();
    return;
  }
  $("seal-question").textContent = res.utterance || "The Guardian is silent. Try again in a moment.";
}

let sealBead = 3;
function openSealModal(spec) {
  const [book, bead] = String(spec || "").split(":");
  sealBook = book === "fv" || book === "dp" ? book : state.side === "dp" ? "dp" : state.tellings.includes("fv") ? "dp" : "fv";
  sealBead = [1, 2, 3].includes(Number(bead)) ? Number(bead) : 3;
  const forStair = sealBead === 3 && state.floor === "b3";
  $("seal-title").textContent = forStair ? "Beyond this stair lie the Forbidden Stacks." : "The ink will not rise for you yet.";
  document.querySelector("#seal-modal .seal-copy").innerHTML = forStair
    ? "Floors <strong>B4, B5, and B6</strong> hold contraband from the ends of both tellings. The keeper opens a timestream only to a cat who has walked it: name two moments from its final Part."
    : `This record spoils a telling through its <strong>${PART_NAME[sealBead]}</strong>. Name two moments from that Part of the book, and the keeper lets the ink rise for you.`;
  $("seal-cancel").textContent = forStair ? "Stay on B3 for now" : "Not yet";
  sealQIdx = 0;
  $("seal-modal").hidden = false;
  renderSealQuestion();
  $("seal-answer")?.focus();
}

function breakSealAndDescend() {
  playWaxCrack();
  $("wax-emblem")?.classList.add("is-cracking");
  setTimeout(() => {
    state.sealBroken = true;
    unlockFloor("b4");
    $("seal-modal").hidden = true;
    renderAll();
    goFloor("b4");
  }, 260);
}

async function answerSeal() {
  const val = ($("seal-answer")?.value || "").trim();
  if (!val || !sealQuestionId) return;
  $("seal-submit").disabled = true;
  const res = await ask("answer", { id: sealQuestionId, answer: val.slice(0, 160) });
  $("seal-submit").disabled = false;
  const fb = $("seal-feedback");
  if (!res.right) {
    fb.textContent = res.quiet ? res.utterance : "That isn’t how the telling goes. Try again, or ask for a different moment.";
    fb.classList.add("is-error");
    return;
  }
  $("seal-answer").value = "";
  saveState();
  if (res.walked) {
    await loadSealed();
    if (sealBead === 3 && !floorById(state.floor).sealed && state.floor === "b3") {
      breakSealAndDescend();
    } else {
      playWaxCrack();
      $("seal-modal").hidden = true;
      renderAll();
    }
    return;
  }
  fb.classList.remove("is-error");
  fb.textContent = "The Guardian nods. One more.";
  setTimeout(renderSealQuestion, 700);
}

/* ------------------------------------------------------------------ Drawers: First Era Key & Guild Index */
function openDrawer(id) {
  closeAllDrawers();
  $(id).hidden = false;
  $("drawer-backdrop").hidden = false;
}
function closeAllDrawers() {
  $("cipher-drawer").hidden = true;
  $("index-drawer").hidden = true;
  $("drawer-backdrop").hidden = true;
}

function initCipherDrawer() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  $("cipher-grid").innerHTML = letters
    .map((ch) => `<div class="cipher-cell"><span class="fe-char">${ch}</span><span class="lat-char">${ch}</span></div>`)
    .join("");
  const input = $("cipher-input");
  const prev = $("cipher-preview");
  prev.textContent = "TEMPLU";
  input.addEventListener("input", () => {
    const clean = input.value.toUpperCase().replace(/[^A-Z0-9 ]/g, "");
    prev.textContent = clean || "TEMPLU";
  });
}

async function loadGuildIndex() {
  try {
    const res = await fetch("../entries.json");
    if (!res.ok) return;
    indexEntries = await res.json();
    nameMatcher = null;
    renderIndexDrawer();
    linkifyNames($("desk-stage"));
  } catch {
    /* optional */
  }
}

function renderIndexDrawer() {
  if (!indexEntries.length) return;
  const cats = [...new Set(indexEntries.map((e) => e.cat))];
  if (!cats.includes(indexCat)) indexCat = cats[0];
  $("index-tabs").innerHTML = cats
    .map((c) => `<button type="button" role="tab" data-idx-cat="${esc(c)}" aria-selected="${c === indexCat}">${esc(c)}</button>`)
    .join("");

  const q = ($("index-search")?.value || "").trim().toLowerCase();
  const list = indexEntries.filter((e) => {
    if (q) return `${e.title} ${(e.text || []).join(" ")}`.toLowerCase().includes(q);
    return e.cat === indexCat;
  });

  $("index-list").innerHTML = list
    .map((e) => `<li><button type="button" data-idx-id="${esc(e.id)}" aria-current="${e.id === indexShown}">${esc(e.title)}</button></li>`)
    .join("");

  if (indexShown) {
    const entry = indexEntries.find((e) => e.id === indexShown);
    if (entry) {
      const cleanText = (entry.text || []).map(inkText);
      const ties = (entry.ties || []).length
        ? `<div class="index-ties">
            <p class="eyebrow">Named ties</p>
            <ul>${entry.ties.map((t) => `<li><em>${esc(t.label)}</em> <button type="button" data-idx-id="${esc(t.id)}">${esc(t.title)}</button></li>`).join("")}</ul>
          </div>`
        : "";
      const proven = provenFor(entry.id);
      const margin = MARGINS[entry.id];
      const links = linksOf(entry);
      $("index-detail").innerHTML = `
        <p class="eyebrow">${esc(entry.cat)}${entry.group ? ` · ${esc(entry.group)}` : ""}${entry.tags?.record ? ` · ${esc(entry.tags.record)}` : ""}</p>
        <h3>${esc(entry.title)}</h3>
        ${cleanText.length ? cleanText.map((p) => `<p>${p}</p>`).join("") : `<p class="muted-note">Sealed by order of the Guild.</p>`}
        ${proven.map((c) => `<div class="index-proven"><span class="proven-stamp">Proven in the Archive</span><strong>${esc(c.title)}.</strong> ${esc((c.verdict || "").replace(/^PROVEN:\s*/, ""))}</div>`).join("")}
        ${margin ? `<div class="index-margin${state.truthMode === "candle" ? " can-warm" : ""}" data-margin>
            <p class="eyebrow">In the margin</p>
            <p class="margin-ink">${esc(margin)} <span class="margin-sig">P.</span></p>
            <p class="margin-hint">${state.truthMode === "candle" ? "Heat-ink. Sweep the candle over it." : "Something is written here in heat-ink. Light the candle (C)."}</p>
          </div>` : ""}
        <div class="index-sealed" id="index-sealed">${sealedSmoke(entry)}</div>
        ${links.length ? `<div class="index-web">
            <p class="eyebrow">Ties · ${links.length}</p>
            ${constellation(entry, links)}
            <ul class="index-chips">${links.map((l) => `<li><button type="button" data-idx-id="${esc(l.id)}" class="${tieProven(entry.id, l.id) ? "is-proven" : ""}">${esc(l.title)}</button></li>`).join("")}</ul>
          </div>` : ""}
        ${ties}`;
      openSealedSections(entry);
    }
  }
}

/* ------------------------------------------------------------------ The playable Index
   The Guild's own ledgers, played against themselves. P'taxx corrected them in heat-ink, the
   reader's proven cases stamp them, sealed sections open to readers the keeper has seen walk a
   telling, and every name in a folio opens its ledger. */
const MARGINS = {
  "great-severing": "Not common cats. Not Leoran. Look up. It came from the top of the ziggurat.",
  "vulgate": "Eighteen thousand pages, and not one word about the places where the Nyand breathes. Ask why.",
  "edict-of-concealment": "Concealment. At least they named it honestly.",
  "felix-magistrae": "Chosen by Leoran. Chosen by their fathers, more like.",
  "guild": "The Guild didn’t save magic after the Severing. It hid it.",
  "voreath": "They took the energy of creation, gave it a new name, and sold it to the King as defense.",
  "nekonomicon": "Three thousand years of entries. Count what’s missing.",
  "leoran": "He took nothing back. We broke it ourselves.",
  "council": "Every vote in that chamber keeps one door shut.",
  "the-voyd": "The word they won’t say. Say it.",
  "common-spark": "Every cat. Every single one.",
  "denidrata-sol": "The Vulgate seals his name. Now you know why.",
  "archives": "I joined the Council for a library card. Worth it.",
  "the-assessment": "It doesn’t test what you can do. It tests where you break. Their words, not mine.",
  "wellsprings": "Magic was never in the Templu. It’s in the ground.",
  "strays": "Hunted for being living proof.",
  "aard-voreath-templu": "Purple, big, and built on top of the thing it was made to hide.",
};

/** Which proven cases each ledger carries. Keyed by ledger, so ids stay keys. */
const CASES_OF = {
  "great-severing": ["f1-case-severing"],
  "denidrata-sol": ["f1-case-severing"],
  "vulgate": ["f1-case-severing"],
  "aard-voreath-templu": ["f1-case-severing"],
  "ptaxx": ["b1-case-heresy"],
  "common-spark": ["b1-case-heresy"],
  "council": ["b1-case-heresy"],
  "mokto": ["b1-case-mokto"],
  "nekonomicon": ["b1-case-mokto", "b5-case-paws", "b5-case-censored"],
  "the-assessment": ["b2-case-verdict"],
  "soryn": ["b2-case-verdict", "b5-case-paws"],
  "orachys": ["b2-case-hand"],
  "the-voyd": ["b2-case-hand"],
  "hort": ["b4-case-hort"],
  "kolso": ["b4-case-hort"],
  "tol-manor": ["b4-case-hort"],
  "leba": ["b5-case-paws"],
  "wellsprings": ["b5-case-censored", "locus"],
  "warped-ashai": ["locus"],
};
const LOCUS_CASE = { id: "locus", title: "The Locus Off the Map", verdict: "The Guild’s survey leaves out the outcrop beyond the Southwest Gate. The candle found it." };

function caseProven(id) {
  return id === "locus" ? !!state.locusFound : !!state.proven[id];
}

function inkText(t) {
  return esc(t).replace(/⟦r:[a-z0-9-]+:[a-z]+⟧/g, '<span class="ink-bar" title="Struck by the Guild. It lifts as you prove you have read further.">████</span>');
}

function provenFor(id) {
  return (CASES_OF[id] || []).filter(caseProven).map((cid) => {
    if (cid === "locus") return LOCUS_CASE;
    const c = CONTRADICTIONS.find((x) => x.id === cid);
    return c ? { title: c.title, verdict: state.verdicts[cid]?.verdict || "" } : null;
  }).filter(Boolean);
}

function tieProven(a, b) {
  const theirs = CASES_OF[b] || [];
  return (CASES_OF[a] || []).some((cid) => theirs.includes(cid) && caseProven(cid));
}

function linksOf(entry) {
  const seen = new Set();
  return (entry.links || []).filter((l) => l.kind !== "leaf" && !seen.has(l.id) && seen.add(l.id) && indexEntries.some((x) => x.id === l.id));
}

function constellation(entry, links) {
  const W = 360, H = 236, cx = W / 2, cy = H / 2;
  const shown = links.slice(0, 12);
  const nodes = shown.map((l, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / shown.length;
    return { ...l, x: cx + Math.cos(a) * 138, y: cy + Math.sin(a) * 86 };
  });
  const label = (t) => (t.length > 22 ? `${t.slice(0, 21)}…` : t);
  return `<svg class="constellation" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ties of ${esc(entry.title)}">
    ${nodes.map((n) => `<line x1="${cx}" y1="${cy}" x2="${n.x.toFixed(1)}" y2="${n.y.toFixed(1)}" class="${tieProven(entry.id, n.id) ? "tie is-proven" : "tie"}"/>`).join("")}
    <circle cx="${cx}" cy="${cy}" r="7" class="node is-here"/>
    <text x="${cx}" y="${cy + 22}" class="node-label is-here" text-anchor="middle">${esc(label(entry.title))}</text>
    ${nodes.map((n) => `<g class="node-g" data-idx-id="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.title)}">
        <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="10" class="hit"/>
        <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="4.5" class="node${tieProven(entry.id, n.id) ? " is-proven" : ""}"/>
        <text x="${n.x.toFixed(1)}" y="${(n.y + (n.y < cy ? -9 : 15)).toFixed(1)}" class="node-label" text-anchor="middle">${esc(label(n.title))}</text>
      </g>`).join("")}
    ${links.length > shown.length ? `<text x="${W - 6}" y="${H - 6}" class="node-more" text-anchor="end">+${links.length - shown.length} more below</text>` : ""}
  </svg>`;
}

const TELLING = { fv: "The Furbidden Voyd", dp: "The Divergent Path" };

function sealedSmoke(entry) {
  const sealed = entry.leaf?.sealed || [];
  if (!sealed.length) return "";
  return `<p class="eyebrow">Sealed sections · ${sealed.length}</p>` + sealed.map((s) => `
    <div class="sealed-row" data-section="${esc(s.id)}">
      <span class="smoke-bars" aria-hidden="true">████ ██ ███████ ████ ██</span>
      <small>${esc(s.heading || "Sealed")}. Opens to a reader who has walked ${esc(TELLING[s.book] || "that telling")}.</small>
    </div>`).join("");
}

async function openSealedSections(entry) {
  if (!entry.leaf?.id || !(entry.leaf.sealed || []).length || !state.marks) return;
  const res = await ask("leaf", { id: entry.leaf.id });
  if (indexShown !== entry.id || !Array.isArray(res.sections)) return;
  const box = $("index-sealed");
  if (!box) return;
  for (const sec of res.sections) {
    if (sec.id === "open") continue;
    const row = box.querySelector(`[data-section="${CSS.escape(sec.id)}"]`);
    if (!row) continue;
    if (sec.sealed === false) {
      row.classList.add("is-open");
      row.innerHTML = `<p class="eyebrow">${esc(sec.heading || "")}</p>${(sec.blocks || []).map((b) => `<p>${inkText(b.text || "")}</p>`).join("")}${sec.tags?.pages ? `<small class="pages">${esc(sec.tags.pages)}</small>` : ""}`;
    } else if (sec.why === "floor") {
      row.querySelector("small").textContent = `${row.querySelector("small").textContent.split(".")[0]}. You have walked it. Go deeper into the Archive to open it.`;
    }
  }
}

/* Names in the folios open their ledgers. */
let nameMatcher = null;
const HONORIFIC = /^(The|Esteemed|Archmage|Archivist|Mother|Father|King|Queen|Professor|Commander|Uncle|Captain|Lord|Lady|Brother|Sister|Arcane)\s+/;

function buildNameMatcher() {
  const names = new Map();
  const add = (name, id) => {
    const n = name.trim();
    if (n.length < 4) return;
    names.set(n, names.has(n) && names.get(n) !== id ? null : id);
  };
  for (const e of indexEntries) {
    const t = e.title.replace(/'/g, "’");
    add(t, e.id);
    let core = t;
    while (HONORIFIC.test(core)) core = core.replace(HONORIFIC, "");
    add(core, e.id);
    const head = core.split(/,| of | a’ |\(/)[0].trim();
    add(head, e.id);
    if (e.cat === "Cats") add(head.split(" ")[0], e.id);
  }
  for (const generic of ["Guild", "Royal", "Great", "Council", "Strays", "Ember", "City"]) names.delete(generic);
  const list = [...names].filter(([, id]) => id).sort((a, b) => b[0].length - a[0].length);
  if (!list.length) return null;
  const rx = new RegExp(`(?<![\\p{L}’'])(${list.map(([n]) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/’/g, "['’]")).join("|")})(?![\\p{L}’'])`, "gu");
  const byName = new Map(list.map(([n, id]) => [n.toLowerCase(), id]));
  return { rx, idOf: (m) => byName.get(m.replace(/'/g, "’").toLowerCase()) };
}

function linkifyNames(root) {
  if (!root || !indexEntries.length) return;
  if (!nameMatcher) nameMatcher = buildNameMatcher();
  if (!nameMatcher) return;
  const done = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const el = node.parentElement;
      if (!el || el.closest("button, a, input, textarea, svg, canvas, script, style, [data-claim], [data-open-redact], .redaction, .heat-layer, .heat-layer-stray, .name-link, .fe-hint, .eyebrow, .folio-title, .case-ledger, h1, h2, h3")) return NodeFilter.FILTER_REJECT;
      return node.nodeValue.trim().length > 3 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const nodes = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
  for (const node of nodes) {
    const text = node.nodeValue;
    nameMatcher.rx.lastIndex = 0;
    let m, last = 0, frag = null;
    while ((m = nameMatcher.rx.exec(text))) {
      const id = nameMatcher.idOf(m[1]);
      if (!id || done.has(id)) continue;
      done.add(id);
      frag ||= document.createDocumentFragment();
      frag.append(text.slice(last, m.index));
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "name-link";
      btn.dataset.idxOpen = id;
      const known = indexEntries.find((x) => x.id === id);
      const gloss = (known?.text?.[0] || "").replace(/⟦r:[a-z0-9-]+:[a-z]+⟧/g, "████");
      btn.title = gloss ? `${known.title}: ${gloss.length > 150 ? `${gloss.slice(0, 149)}…` : gloss} (click for the full ledger)` : "Open in the Guild Index";
      btn.dataset.gloss = gloss ? "1" : "";
      btn.textContent = m[1];
      frag.append(btn);
      last = m.index + m[1].length;
    }
    if (frag) {
      frag.append(text.slice(last));
      node.replaceWith(frag);
    }
  }
}

function openIndexAt(id) {
  const found = indexEntries.find((x) => x.id === id);
  if (!found) return;
  learn("index");
  indexShown = id;
  indexCat = found.cat;
  $("index-search").value = "";
  renderIndexDrawer();
  openDrawer("index-drawer");
  $("index-list").querySelector(`[aria-current="true"]`)?.scrollIntoView({ block: "nearest" });
}

/* ------------------------------------------------------------------ Global Event Wiring */
function closeKeyring() {
  $("keyring-menu").hidden = true;
  $("btn-keyring")?.setAttribute("aria-expanded", "false");
}

/** Ask the keeper to lift one struck word. On a right answer it sends back what the ink hid. */
async function liftInk(id, typed) {
  const res = await ask("fractured/redact", { id, answer: typed.slice(0, 160) });
  if (res.right) {
    state.solved[id] = true;
    state.reveals[id] = res.reveal;
    if (res.decoded) state.decoded = { ...(state.decoded || {}), [id]: res.decoded };
    if (res.unlocksFloor) unlockFloor(res.unlocksFloor);
    playInkBurn();
    checkFloorUnlocks();
    saveState();
  }
  return res;
}

function bindEvents() {
  window.addEventListener("resize", layoutDoor);
  $("enter-door")?.addEventListener("click", () => {
    $("guardian-modal").hidden = false;
  });
  $("guardian-cancel")?.addEventListener("click", () => {
    $("guardian-modal").hidden = true;
  });
  $("guardian-modal")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-side]");
    if (!btn) return;
    state.side = btn.dataset.side;
    saveState();
    $("guardian-modal").hidden = true;
    enterInterior(false);
    if (!state.learned.arrived) setTimeout(() => playArrival(() => {}), 380);
  });
  $("btn-help")?.addEventListener("click", openHelp);
  // The newcomer's door at the seal: the run ends here, with what they proved and the way into the books.
  $("seal-modal")?.addEventListener("click", (e) => {
    if (!e.target.closest("[data-seal-newcomer]")) return;
    $("seal-modal").hidden = true;
    const proven = Object.keys(state.proven || {}).filter((k) => state.proven[k]).length;
    $("ending-tally").textContent = `${proven} ${proven === 1 ? "contradiction" : "contradictions"} proven.${state.locusFound ? " One place the Guild left off its map, found." : ""}`;
    state.endingSeen = true;
    saveState();
    $("ending-modal").hidden = false;
    $("ending-stay")?.focus();
  });
  $("ending-stay")?.addEventListener("click", () => { $("ending-modal").hidden = true; });
  $("ending-index")?.addEventListener("click", () => { $("ending-modal").hidden = true; openDrawer("index-drawer"); });
  $("help-begin")?.addEventListener("click", closeHelp);
  $("help-modal")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeHelp();
  });

  $("btn-door")?.addEventListener("click", returnToDoor);
  $("btn-cipher")?.addEventListener("click", () => {
    $("btn-cipher").classList.remove("tut-target");
    openDrawer("cipher-drawer");
  });
  $("btn-index")?.addEventListener("click", () => openDrawer("index-drawer"));
  $("btn-sound")?.addEventListener("click", (e) => {
    setSound(!isSoundOn());
    e.currentTarget.setAttribute("aria-pressed", String(isSoundOn()));
    $("sound-icon").textContent = isSoundOn() ? "♪" : "✕";
  });

  // Discreet Archivist Keyring menu
  $("btn-keyring")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = $("keyring-menu").hidden;
    $("keyring-menu").hidden = !open;
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });

  $("kr-unlock-all")?.addEventListener("click", () => {
    closeKeyring();
    if (!state.entered) enterInterior(true);
    for (const f of FLOORS) unlockFloor(f.id);
    state.sealBroken = true;
    saveState();
    playInkBurn();
    renderAll();
  });

  $("kr-reset")?.addEventListener("click", () => {
    closeKeyring();
    state = structuredClone(DEFAULT_STATE);
    activeArtifactId = null;
    openRedactionId = null;
    pinnedClaimId = null;
    floorWatch = 0;
    lastClaspMsg = null;
    saveState();
    returnToDoor();
    scratchHeading(document.querySelector(".gate-title"));
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".keyring-wrap")) closeKeyring();

    const jumpBtn = e.target.closest("[data-jump-floor]");
    if (jumpBtn) {
      const id = jumpBtn.dataset.jumpFloor;
      closeKeyring();
      if (!state.entered) enterInterior(true);
      for (const f of FLOORS) {
        unlockFloor(f.id);
        if (f.id === id) break;
      }
      if (["b4", "b5", "b6"].includes(id)) state.sealBroken = true;
      saveState();
      goFloor(id);
      return;
    }

    const closeBtn = e.target.closest("[data-close-drawer]");
    if (closeBtn) closeAllDrawers();
    if (e.target.closest("[data-open-cipher]")) openDrawer("cipher-drawer");

    const floorNav = e.target.closest("[data-floor-nav]");
    if (floorNav) goFloor(floorNav.dataset.floorNav);

    const goBtn = e.target.closest("[data-go-floor]");
    if (goBtn) goFloor(goBtn.dataset.goFloor);

    const sealBtn = e.target.closest("[data-open-seal]");
    if (sealBtn) openSealModal(sealBtn.dataset.openSeal);

    const tab = e.target.closest("[data-artifact]");
    if (tab) {
      activeArtifactId = tab.dataset.artifact;
      openRedactionId = null;
      renderChamber();
    }

    const redactBtn = e.target.closest("[data-open-redact]");
    if (redactBtn) {
      openRedactionId = redactBtn.dataset.openRedact;
      renderChamber();
    }

    const claimBtn = e.target.closest("[data-claim]");
    if (claimBtn) {
      e.stopPropagation();
      handleClaimClick(claimBtn.dataset.claim);
    }

    if (e.target.closest("[data-clear-pin]")) {
      pinnedClaimId = null;
      lastClaspMsg = null;
      renderChamber();
    }

    const idxCat = e.target.closest("[data-idx-cat]");
    if (idxCat) {
      indexCat = idxCat.dataset.idxCat;
      $("index-search").value = "";
      renderIndexDrawer();
    }

    const nameLink = e.target.closest("[data-idx-open]");
    if (nameLink) {
      e.preventDefault();
      e.stopPropagation();
      openIndexAt(nameLink.dataset.idxOpen);
      return;
    }

    const idxId = e.target.closest("[data-idx-id]");
    if (idxId) {
      indexShown = idxId.dataset.idxId;
      const found = indexEntries.find((x) => x.id === indexShown);
      if (found) indexCat = found.cat;
      renderIndexDrawer();
    }
  });

  $("drawer-backdrop")?.addEventListener("click", closeAllDrawers);
  // The Index's heat-ink: in candle mode the margin warms where the pointer passes, then cools.
  const warm = (e) => {
    const m = e.target.closest?.("[data-margin]");
    if (!m || state.truthMode !== "candle") return;
    const r = m.getBoundingClientRect();
    m.style.setProperty("--mx", `${e.clientX - r.left}px`);
    m.style.setProperty("--my", `${e.clientY - r.top}px`);
    m.classList.add("is-warm");
    clearTimeout(m._cool);
    m._cool = setTimeout(() => m.classList.remove("is-warm"), 2600);
  };
  $("index-detail")?.addEventListener("pointermove", warm);
  $("index-detail")?.addEventListener("pointerdown", warm);
  $("index-detail")?.addEventListener("keydown", (e) => {
    const g = e.target.closest?.(".node-g");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); g.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllDrawers();
      closeKeyring();
      $("guardian-modal").hidden = true;
      $("seal-modal").hidden = true;
      if (!$("help-modal").hidden) closeHelp();
      $("ending-modal").hidden = true;
    }
  });

  $("desk-stage")?.addEventListener("submit", (e) => {
    const form = e.target.closest("[data-redact-form]");
    if (!form) return;
    e.preventDefault();
    const id = form.dataset.redactForm;
    const r = REDACTIONS[id];
    const typed = form.querySelector("input")?.value || "";
    if (!r || !typed.trim()) return;
    const btn = form.querySelector("button[type=submit]");
    if (btn) btn.disabled = true;
    liftInk(id, typed).then((res) => {
      if (btn) btn.disabled = false;
      if (res.right) {
        openRedactionId = null;
        renderAll();
        return;
      }
      const fb = form.querySelector(".feedback");
      if (fb) {
        fb.textContent = res.utterance && (res.quiet || res.offline) ? res.utterance : "The ink holds. Check the other folio in this chamber (or the First Era Key) for the exact clue.";
        fb.classList.add("is-error");
      }
    });
  });

  document.querySelectorAll("[data-seal-book]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sealBook = btn.dataset.sealBook;
      renderSealQuestion();
    });
  });
  $("seal-other")?.addEventListener("click", () => {
    renderSealQuestion();
    $("seal-answer")?.focus();
  });
  $("seal-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    answerSeal();
  });
  $("seal-cancel")?.addEventListener("click", () => {
    $("seal-modal").hidden = true;
  });

  $("index-search")?.addEventListener("input", renderIndexDrawer);
}

/* ------------------------------------------------------------------ The two tools: Candle and Rift */
// Every floor answers to the same two tools. The candle warms what the Guild inked over; the rift
// tears the record between the two tellings. Keys: C for the candle, R for the rift.
const CANDLE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c1.9 2.3 2.6 3.9 2.6 5.2a2.6 2.6 0 0 1-5.2 0c0-1.3.7-2.9 2.6-5.2Z" fill="#ffc86b"/><rect x="9" y="11" width="6" height="9.5" rx="1" fill="#efe2c4"/><path d="M7 21h10" stroke="#e5bd64" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const RIFT_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 10.6 7l2.6 3-2.9 4 2.4 3.4L11.4 22" fill="none" stroke="#f3d79a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 12h4M17 12h4" stroke="#7fb0ff" stroke-width="1.4" stroke-linecap="round"/><path d="M17 12h4" stroke="#f08258" stroke-width="1.4" stroke-linecap="round"/></svg>`;

function mountToolDock() {
  if ($("tool-dock")) return;
  const dock = document.createElement("div");
  dock.id = "tool-dock";
  dock.className = "tool-dock";
  dock.setAttribute("role", "toolbar");
  dock.setAttribute("aria-label", "Your two tools");
  dock.innerHTML = `
    <button type="button" class="tool-btn is-candle" data-tool="candle" aria-pressed="false">${CANDLE_SVG}<span>Candle</span><kbd data-mark="C"></kbd></button>
    <button type="button" class="tool-btn is-rift" data-tool="rift">${RIFT_SVG}<span>Voyd Rift</span><kbd data-mark="R"></kbd></button>
    <p class="tool-toast" id="tool-toast" aria-live="polite"></p>`;
  document.body.appendChild(dock);
  dock.hidden = !state.entered;
  dock.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tool]");
    if (b) useTool(b.dataset.tool);
  });
  document.addEventListener("keydown", (e) => {
    if (!state.entered || e.metaKey || e.ctrlKey || e.altKey || !$("help-modal").hidden) return;
    if (e.target.closest("input, textarea, select, [contenteditable]")) return;
    const k = e.key.toLowerCase();
    if (k === "c" && state.learned.candle) useTool("candle");
    if (k === "r" && state.learned.rift) useTool("rift");
  });
}

function syncToolDock() {
  const dock = $("tool-dock");
  if (!dock) return;
  dock.hidden = !state.entered;
  const candleOn = state.truthMode === "candle";
  const c = dock.querySelector('[data-tool="candle"]');
  c.classList.toggle("is-on", candleOn);
  c.setAttribute("aria-pressed", String(candleOn));
}

let toastTimer = 0;
function toolToast(text) {
  const t = $("tool-toast");
  if (!t) return;
  t.textContent = text;
  t.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-on"), 4200);
}

function currentArtifact() {
  const floor = floorById(state.floor);
  return { floor, art: folios(floor).find((a) => a.id === activeArtifactId) || folios(floor)[0] };
}

function useTool(tool) {
  const { floor, art } = currentArtifact();
  if (floor.sealed || art?.sealedTelling) {
    toolToast("The seal smothers the flame and the rift alike. Prove a telling first.");
    return;
  }
  if (tool === "candle") {
    const next = state.truthMode === "candle" ? "guild" : "candle";
    applyTruthMode($("heat-stage") || $("fracture-stage"), next);
    if (next === "candle") {
      const where = {
        dossier: art.contraband ? "Sweep it over the parchment. Heat-ink rises where it passes." : "No heat-ink on this folio. Try the other tab.",
        quadrant: "Sweep it across either side of the rift.",
        "map-room": "Hold it low over the vellum. The Guild left something off this map.",
        "sol-sketch": "Hold it against the charcoal.",
        counter: "The lab log is plain ink. Its secret is in the numbers.",
        "cipher-secret": "These claws are cut, not inked. Open the First Era Key.",
        "vault-loom": "The diary is blank to the flame. Try the rift.",
      }[art.kind];
      toolToast(`Candle lit. ${where || ""}`);
    } else {
      toolToast("Candle out. The Guild’s surface again.");
    }
    syncToolDock();
    return;
  }
  // The rift
  if (art.kind === "quadrant") {
    const order = [50, 96, 4];
    const now = state.fractureSplit[art.id] ?? 50;
    const nearest = order.reduce((best, v) => (Math.abs(v - now) < Math.abs(best - now) ? v : best), 50);
    const next = order[(order.indexOf(nearest) + 1) % order.length];
    document.querySelector(`[data-snap="${next}"]`)?.click();
    $("fracture-stage")?.scrollIntoView({ behavior: "smooth", block: "center" });
    toolToast(next === 96 ? "Rift torn toward Book One: the reality where she fails." : next === 4 ? "Rift torn toward Book Two: the reality where she succeeds." : "The rift sits open between both tellings.");
    return;
  }
  if (art.kind === "severing-web") {
    advanceWeb(art);
    toolToast("The rift pulls you further along the thread.");
    return;
  }
  if (art.kind === "vault-loom") {
    if (!state.vaultAwake) {
      $("btn-wake-vault")?.click();
      toolToast("You hold the Voyd to the blank page.");
    } else {
      toolToast("The loom is already awake. Choose a strand.");
    }
    return;
  }
  // Floors above the fork: the rift finds nothing to tear, and says so. That is the lesson.
  const stage = $("heat-stage") || $("desk-stage");
  stage.classList.remove("is-rift-refused");
  void stage.offsetWidth;
  stage.classList.add("is-rift-refused");
  playRiftWhisper(50);
  toolToast(
    floor.spoilerFree
      ? "The rift will not open here. This record is the same in both tellings: it was written before the fork. Go deeper."
      : "Nothing on this record differs between the tellings. Find the one that does."
  );
}

/* ------------------------------------------------------------------ Boot */
initCipherDrawer();
loadGuildIndex();
bindEvents();
mountToolDock();
if (DRAFT) $("keyring-wrap").hidden = false;
loadSealed().then((opened) => {
  if (opened && state.entered) renderAll();
});

if (state.entered) {
  enterInterior(true);
  if (!state.learned.arrived) playArrival(() => {});
} else {
  layoutDoor();
  scratchHeading(document.querySelector(".gate-title"));
}
