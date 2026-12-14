/**
 * The reader's desk, shared by every script on the page: the visitor's side (which tale they brought),
 * their six marks, how far they have walked each telling, the stacks' words, and the claw glyphs.
 * Nothing here is secret; sealed text only ever arrives from the keeper (the worker).
 */
export const MARKS_STORE = "templu-archives-marks-v1";
export const SIDE_STORE = "templu-archives-side-v1";

const ROOT = new URL("./", import.meta.url);
const VERSION = new URL(import.meta.url).searchParams.get("v") || "";

/** Resolve a file next to this module, carrying the page version so a fix is never stuck in a cache. */
export function asset(path) {
  const url = new URL(String(path).replace(/^\//, ""), ROOT);
  if (VERSION && url.pathname.endsWith(".json")) url.searchParams.set("v", VERSION);
  return url.href;
}

export const desk = {
  say: {},
  glyphs: [],
  byId: new Map(),
  markLength: 6,
  codeLengths: [4, 5],
  marks: null,
  state: null,
  away: false,
};

/** Draft mode (?draft or #draft in the address) shows which lines are draft copy for the author to rewrite. */
export const draft = new URLSearchParams(location.search).has("draft") || location.hash === "#draft";
if (draft) document.documentElement.classList.add("is-draft");

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

/** A line of the stacks' words, in a speaker's voice: the Door Guardian ("guardian"), the acolyte ("acolyte"), or the margins ("margin"). */
export function voice(key, who, fill = {}) {
  let text = desk.say[key] || "";
  for (const [k, v] of Object.entries(fill)) text = text.replace(`{${k}}`, v);
  return `<span class="voice voice-${who}" data-say="${esc(key)}">${esc(text)}</span>`;
}

export function line(key, fill = {}) {
  let text = desk.say[key] || "";
  for (const [k, v] of Object.entries(fill)) text = text.replace(`{${k}}`, v);
  return text;
}

function storeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storeSet(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* storage may be unavailable */ }
}

/** none | fv | dp | both, or null before the visitor has answered the clerk. */
export function getSide() {
  const side = storeGet(SIDE_STORE);
  return ["none", "fv", "dp", "both"].includes(side) ? side : null;
}
export function setSide(side) {
  storeSet(SIDE_STORE, side);
  document.dispatchEvent(new CustomEvent("desk:side", { detail: side }));
}

/** Which telling's questions a visitor on this side meets first. */
export function sideBooks(side) {
  if (side === "fv") return ["fv"];
  if (side === "dp") return ["dp"];
  if (side === "both") return ["fv", "dp"];
  return [];
}

export const BOOK_TITLE = { fv: "The Furbidden Voyd", dp: "The Divergent Path" };
export const BEAD_ENDS = { fv: [116, 254, 363], dp: [146, 252, 383] };   // the books' own Parts i, ii, iii (private/graph.json)

export function walked(book) {
  return desk.state?.branches?.[book] || 0;
}

/** The reader's standing with the Templu, and the deepest floor it reaches (public/floors.json). */
export function standing() {
  return desk.state?.standing || 0;
}
export function depth() {
  const parts = walked("fv") + walked("dp");
  let d = 0;
  for (const level of desk.floors?.levels || []) {
    if (standing() < level.standing || parts < (level.parts || 0)) break;
    d = level.depth;
  }
  return d;
}
export function floorAt(n) {
  return (desk.floors?.levels || []).find((l) => l.depth === n) || null;
}
/** Redactions this reader has cleared: { id: phrase }. */
export function cleared() {
  return desk.state?.cleared || {};
}
/** Has the reader done their first deed? Until then the page teaches one thing only: the first redaction. */
export function taught() {
  return standing() > 0 || Object.keys(cleared()).length > 0;
}
/** A margin is earned when the reader has read that far AND gone down to the floor it is shelved on. */
export function marginEarned(section) {
  return walked(section.book) >= section.bead && depth() >= (section.floor || 0);
}

/** POST to the keeper. Never throws: with no keeper behind the desk, it answers "away". */
export async function post(path, payload) {
  if (desk.away) return { status: 0, data: {}, away: true };
  try {
    const res = await fetch(asset(path), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const type = res.headers.get("content-type") || "";
    if (!type.includes("application/json")) {
      desk.away = true;
      return { status: res.status, data: {}, away: true };
    }
    return { status: res.status, data: await res.json(), away: false };
  } catch {
    desk.away = true;
    return { status: 0, data: {}, away: true };
  }
}

export function marksPayload() {
  return desk.marks ? { version: desk.marks.version, glyphs: desk.marks.glyphs } : {};
}

function changed() {
  document.dispatchEvent(new CustomEvent("desk:changed"));
}

export function remember(version, glyphs, state) {
  desk.marks = { version, glyphs };
  if (state) desk.state = state;
  storeSet(MARKS_STORE, JSON.stringify(desk.marks));
  changed();
}

export function noteState(state) {
  if (!state) return;
  desk.state = state;
  changed();
}

export function glyphSvg(id, label) {
  const glyph = desk.byId.get(id);
  if (!glyph) return "";
  return label ? glyph.svg.replace("aria-hidden=\"true\"", `role="img" aria-label="${esc(glyph.label)}"`) : glyph.svg;
}

/** A stretch of unreadable claw-script, the same every time for the same seed. */
export function clawScript(seed, count = 24) {
  let hash = 2166136261;
  for (const ch of `seal:${seed}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  const out = [];
  for (let i = 0; i < count && desk.glyphs.length; i += 1) {
    hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    out.push(desk.glyphs[(hash >>> 0) % desk.glyphs.length].svg);
  }
  return `<div class="sealed" role="img" aria-label="A stretch of claw-script. It cannot be read.">${out.join("")}</div>`;
}

async function load() {
  const [glyphsFile, say, floors] = await Promise.all([
    fetch(asset("glyphs.json")).then((res) => res.json()),
    fetch(asset("utterances.json")).then((res) => res.json()),
    fetch(asset("floors.json")).then((res) => res.json()),
  ]);
  desk.floors = floors;
  desk.say = say;
  desk.glyphs = glyphsFile.glyphs;
  desk.byId = new Map(glyphsFile.glyphs.map((g) => [g.id, g]));
  desk.markLength = glyphsFile.markLength;
  desk.codeLengths = glyphsFile.codeLengths;
  try {
    const saved = JSON.parse(storeGet(MARKS_STORE) || "null");
    if (saved && Array.isArray(saved.glyphs) && saved.glyphs.every((id) => desk.byId.has(id))) desk.marks = saved;
  } catch { desk.marks = null; }
  if (desk.marks) {
    const { data } = await post("api/marks/read", desk.marks);
    if (data.state) desk.state = data.state;
  }
}

/** Resolves once the words, the glyphs and the reader's marks are on the desk. */
export const ready = load();
