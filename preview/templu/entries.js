/**
 * The ledgers: each record shows the Guild's record (the open text) and, beneath it, the margins.
 * Each record's margins are shelved on a floor of the Archives (B2 the rolls, B3 the chronicles,
 * B4 the forbidden stacks). A margin opens when the reader has read that far (watchwords, asked
 * right there at the margin) AND has gone down to its floor (standing, shown on the side diagram).
 */
import {
  BEAD_ENDS, BOOK_TITLE, asset, clawScript, cleared, depth, desk, esc, floorAt, taught, getSide, glyphSvg, line, marginEarned, marksPayload,
  noteState, post, ready, remember, sideBooks, voice, walked,
} from "./desk.js?v=20261213h";

const root = document.getElementById("codex");
let cats = [];
let entries = [];
let cur = "";
let shown = null;
const leafCache = new Map();
const proof = new Map(); // margin id -> { id, prompt, skip, utter }
let wrongInARow = 0;
let keyCard = false;
let struckOpen = null;          // { id, kind, utter } while the reader is naming a struck word
const firstRedaction = "soryn-house";   // the teaching bar a new visitor meets first (private/redactions.json, first: true)
const writeNow = new Set();     // margins that have just opened: P'taxx writes them as the reader watches

/** Wrap each word of already-escaped HTML text so it can be drawn left to right, one after another,
 *  the whole note taking at most eight seconds however long it is. */
function quill(html) {
  const words = [];
  html.replace(/>([^<]+)</g, (_, text) => { text.replace(/\S+/g, (w) => { words.push(w); return w; }); return ""; });
  const base = words.map((w) => Math.min(0.9, 0.05 * w.length + 0.08));
  const total = base.reduce((a, b) => a + b * 0.85, 0) || 1;
  const k = Math.min(1, 8 / total);
  let i = 0;
  let t = 0;
  return html.replace(/>([^<]+)</g, (_, text) => ">" + text.replace(/\S+/g, (word) => {
    const d = base[i++] * k;
    const span = `<span class="w" style="--t:${t.toFixed(2)}s;--d:${d.toFixed(2)}s">${word}</span>`;
    t += d * 0.85;
    return span;
  }) + "<");
}

/** P'taxx writes a margin out the first time this reader ever sees it open (remembered in this browser). */
const WRITTEN_KEY = "templu-archives-written-v1";
function written() {
  try { return new Set(JSON.parse(localStorage.getItem(WRITTEN_KEY) || "[]")); } catch { return new Set(); }
}
function firstSight(key) {
  const seen = written();
  if (seen.has(key)) return false;
  seen.add(key);
  try { localStorage.setItem(WRITTEN_KEY, JSON.stringify([...seen].slice(-500))); } catch { /* private mode: write every time */ }
  writeNow.add(key);
  setTimeout(() => writeNow.delete(key), 9000);
  return true;
}

function pages(book, bead) {
  const ends = BEAD_ENDS[book];
  const start = bead === 1 ? 1 : ends[bead - 2] + 1;
  return `pages ${start} to ${ends[bead - 1]}`;
}

const TAGS = [["stream", "Timestream"], ["knownBy", "Known to"], ["pages", "Pages"]];
function tags(t) {
  if (!t) return "";
  const rows = TAGS.filter(([k]) => t[k]).map(([k, n]) => `<div><dt>${esc(n)}</dt><dd>${esc(t[k])}</dd></div>`);
  return rows.length ? `<dl class="tags">${rows.join("")}</dl>` : "";
}

function linksHtml(links) {
  const ledgers = (links || []).filter((l) => l.kind !== "leaf");
  if (!ledgers.length) return "";
  return `<div class="codex-links"><p class="kicker">Bound to</p>${ledgers.map((l) => `<button type="button" data-id="${esc(l.id)}">${esc(l.title)}</button>`).join("")}</div>`;
}

function tiesHtml(ties) {
  if (!ties || !ties.length) return "";
  const rows = ties.map((t) => `<li><span class="tie-label">${esc(t.label)}</span> <button type="button" data-id="${esc(t.id)}">${esc(t.title)}</button></li>`).join("");
  return `<div class="codex-ties"><p class="kicker">Ties</p><ul>${rows}</ul></div>`;
}

function blocksHtml(blocks) {
  return (blocks || []).map((b) => (b.kind === "tie"
    ? `<p class="margin-tie">${esc(b.text)}</p>`
    : b.kind === "quote" ? `<blockquote>${esc(b.text)}</blockquote>` : `<p>${esc(b.text)}</p>`)).join("");
}

function keyCardHtml() {
  if (!keyCard || !desk.marks) return "";
  const marks = desk.marks.glyphs.map((id) => `<li class="mark">${glyphSvg(id, true)}</li>`).join("");
  return `<div class="key-card" role="status"><p>${voice("yourKey", "margin")}</p><ol class="slate">${marks}</ol></div>`;
}

function wordLead(book) {
  const side = getSide();
  if (side === "none") return voice("wordNone", "margin");
  if (side === "both") return voice(book === "fv" ? "wordStray" : "wordMagician", "margin");
  return voice(side === "dp" ? "wordMagician" : "wordStray", "margin");
}

function askHtml(section) {
  const p = proof.get(section.id);
  const utter = p?.utter ? `<p class="utter" aria-live="polite">${esc(p.utter)}</p>` : `<p class="utter" aria-live="polite"></p>`;
  if (!p?.prompt) {
    return `<div class="margin-ask">
      <button type="button" class="margin-start" data-ask="${esc(section.id)}">${voice("giveWord", "margin")}</button>
      ${utter}
    </div>`;
  }
  return `<form class="margin-ask seek" data-answer="${esc(section.id)}">
      <p class="margin-lead">${wordLead(section.book)}</p>
      <label for="word-${esc(section.id)}" class="margin-prompt">${esc(p.prompt)}</label>
      <div class="seek-row">
        <input id="word-${esc(section.id)}" type="text" autocomplete="off" maxlength="120" enterkeyhint="send">
        <button type="submit">${esc(line("answerButton") || "Answer")}</button>
      </div>
      <div class="actions"><button type="button" data-other="${esc(section.id)}">${voice("anotherQuestion", "margin")}</button></div>
      ${utter}
    </form>`;
}

function marginHtml(entry, section) {
  const head = `<p class="margin-head"><span>${esc(BOOK_TITLE[section.book])}</span><span>${esc(pages(section.book, section.bead))}</span></p>`;
  const shelf = floorAt(section.floor);
  const shelfLine = shelf ? `<p class="margin-shelf">${voice("shelvedOn", "margin", { floor: shelf.title })}</p>` : "";
  if (walked(section.book) >= section.bead && !marginEarned(section)) {
    return `<div class="margin is-sealed" data-margin="${esc(section.id)}">
      ${head}
      ${seal(entry.id, section.id)}
      ${shelfLine}
      <div class="margin-ask"><button type="button" class="margin-start" data-prove>${esc(line("proveYourself"))}</button></div>
    </div>`;
  }
  if (marginEarned(section)) {
    const leaf = leafCache.get(entry.leaf.id);
    const open = leaf?.sections?.find((s) => s.id === section.id && !s.sealed);
    const p = proof.get(section.id);
    const opened = p?.utter ? `<p class="utter">${esc(p.utter)}</p>` : "";
    if (!open) return `<div class="margin is-earned" data-margin="${esc(section.id)}">${head}<p class="utter">…</p></div>`;
    const key = `${entry.id}/${section.id}`;
    if (!writeNow.has(key)) firstSight(key);
    const writing = writeNow.has(key);
    return `<div class="margin is-earned" data-margin="${esc(section.id)}">
      ${head}
      <p class="margin-hand">${voice("inTheMargin", "margin")}</p>
      ${opened}
      <div class="margin-written${writing ? " is-writing" : ""}">
        ${writing ? quill(blocksHtml(open.blocks)) : blocksHtml(open.blocks)}
        ${open.tags?.pages ? `<p class="margin-pages">${esc(open.tags.pages)}</p>` : ""}
      </div>
    </div>`;
  }
  const ends = BEAD_ENDS[section.book][section.bead - 1];
  const mine = sideBooks(getSide()).includes(section.book) || getSide() === "none";
  const why = mine
    ? voice("marginUntil", "margin", { end: ends, book: BOOK_TITLE[section.book] })
    : voice("otherTelling", "margin", { book: BOOK_TITLE[section.book] });
  if (!taught()) {
    return `<div class="margin is-sealed" data-margin="${esc(section.id)}">${head}${seal(entry.id, section.id)}</div>`;
  }
  const ptaxx = getSide() === "none" ? voice("ptaxxNoTale", "margin") : voice("ptaxxAsk", "margin");
  return `<div class="margin is-sealed" data-margin="${esc(section.id)}">
    ${head}
    ${seal(entry.id, section.id)}
    <p class="margin-ptaxx">${ptaxx}</p>
    <p class="margin-why">${why}</p>
    ${getSide() === "none" ? "" : askHtml(section)}
  </div>`;
}

function marginsHtml(entry) {
  const sealed = entry.leaf?.sealed || [];
  if (!sealed.length) return "";
  const mine = sideBooks(getSide());
  const first = sealed.filter((s) => !mine.length || mine.includes(s.book));
  const other = sealed.filter((s) => mine.length && !mine.includes(s.book));
  const block = (list) => list.map((s) => marginHtml(entry, s)).join("");
  return `<div class="margins">
    <p class="kicker">The margins</p>
    ${block(first)}
    ${other.length ? `<details class="other-telling"><summary>${esc(BOOK_TITLE[other[0].book])}: the other telling</summary>${block(other)}</details>` : ""}
  </div>`;
}

/** A paragraph of the Guild's record: struck words are black bars until the reader names them. */
function struckHtml(text) {
  return esc(text).replace(/⟦r:([a-z0-9-]+):([a-z]+)⟧/g, (_, id, kind) => {
    const phrase = cleared()[id];
    if (phrase) return `<span class="struck-cleared" data-cleared="${esc(id)}">${esc(phrase)}</span>`;
    // until the first lesson is learned, only the teaching bar can be pressed
    const first = !taught() && id === firstRedaction;
    const idle = !taught() && !first;
    const label = line("struckLabel") + (line(`struck_${kind}`) ? `: ${line(`struck_${kind}`)}` : "");
    return `<button type="button" class="struck${first ? " is-first" : ""}" data-struck="${esc(id)}" data-kind="${esc(kind)}" aria-label="${esc(label)}" title="${esc(label)}"${idle ? " disabled" : ""}><span aria-hidden="true">▇▇▇▇</span></button>`;
  });
}

function struckFormHtml() {
  if (!struckOpen) return "";
  const st = struckOpen;
  return `<form class="seek struck-form" data-struck-form="${esc(st.id)}">
    <label for="struck-word" class="margin-prompt">${esc(line(`struckAsk_${st.kind}`) || line("struckAsk"))}</label>
    <div class="seek-row">
      <input id="struck-word" type="text" autocomplete="off" maxlength="80" enterkeyhint="send">
      <button type="submit">${esc(line("answerButton") || "Answer")}</button>
    </div>
    <p class="utter" aria-live="polite">${esc(st.utter || "")}</p>
  </form>`;
}

function entryHtml(e) {
  const record = e.text.length
    ? e.text.map((t) => `<p>${struckHtml(t)}</p>${struckOpen && t.includes(`⟦r:${struckOpen.id}:`) ? struckFormHtml() : ""}`).join("")
    : `<p class="codex-shut">${voice("sealedByGuild", "acolyte")}</p>`;
  return `<p class="kicker">${esc(e.cat)}</p>
    <h3>${esc(e.title)}</h3>
    ${keyCardHtml()}
    <div class="guild-record">
      <p class="guild-head">${voice("guildRecord", "acolyte")}</p>
      ${record}
      ${tags(e.tags)}
    </div>
    ${tiesHtml(e.ties)}
    ${marginsHtml(e)}
    ${linksHtml(e.links)}`;
}

function render() {
  const list = entries.filter((e) => e.cat === cur);
  root.querySelector(".codex-tabs").innerHTML = cats.map((c) => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === cur}">${esc(c)}</button>`).join("");
  let group = null;
  root.querySelector(".codex-list").innerHTML = list.map((e) => {
    const head = e.group && e.group !== group ? `<li class="codex-group">${esc(e.group)}</li>` : "";
    group = e.group || group;
    return `${head}<li><button type="button" data-id="${esc(e.id)}" aria-current="${e.id === shown}">${esc(e.title)}</button></li>`;
  }).join("");
}

/** Fetch the record's leaf from the keeper when the reader has earned any of its margins. */
async function fetchLeaf(e) {
  if (!e.leaf) return;
  const earned = (e.leaf.sealed || []).some(marginEarned);
  if (!earned) return;
  const { data, away } = await post("api/leaf", { id: e.leaf.id, ...marksPayload() });
  if (away || !data.sections) return;
  leafCache.set(e.leaf.id, data);
  if (data.state) noteState(data.state);
}

async function show(id, { scroll = true } = {}) {
  const e = entries.find((x) => x.id === id);
  if (!e) return;
  shown = id;
  const art = root.querySelector(".codex-entry");
  art.hidden = false;
  art.innerHTML = entryHtml(e);
  render();
  markGlow();
  if (scroll) art.scrollIntoView({ behavior: "smooth", block: "start" });
  if (!leafCache.has(e.leaf?.id)) {
    await fetchLeaf(e);
    if (shown === id) { art.innerHTML = entryHtml(e); markGlow(); }
  }
}

function redraw() {
  const e = entries.find((x) => x.id === shown);
  if (e) root.querySelector(".codex-entry").innerHTML = entryHtml(e);
  markGlow();
}

function focusAnswer(sectionId) {
  root.querySelector(`#word-${CSS.escape(sectionId)}`)?.focus();
}

async function ask(sectionId) {
  const e = entries.find((x) => x.id === shown);
  const section = e?.leaf?.sealed?.find((s) => s.id === sectionId);
  if (!section) return;
  const p = proof.get(sectionId) || { skip: [] };
  const { data, away, status } = await post("api/question", { book: section.book, bead: section.bead, skip: p.skip, ...marksPayload() });
  if (away) {
    proof.set(sectionId, { ...p, utter: line("away") });
  } else if (data.prompt) {
    if (!p.skip.includes(data.id)) p.skip.push(data.id);
    proof.set(sectionId, { ...p, id: data.id, prompt: data.prompt, utter: p.utter || "" });
  } else {
    if (data.state) noteState(data.state);
    proof.set(sectionId, { ...p, prompt: null, utter: status === 429 ? line("kiton") : data.utterance || line("unheard") });
  }
  redraw();
  focusAnswer(sectionId);
}

async function answer(sectionId, typed) {
  const p = proof.get(sectionId);
  if (!p?.id || !typed.trim()) return;
  const { data, away, status } = await post("api/answer", { id: p.id, answer: typed, ...marksPayload() });
  if (away) {
    proof.set(sectionId, { ...p, utter: line("away") });
    redraw();
    return;
  }
  if (!data.right) {
    wrongInARow += 1;
    const early = depth() < 2;
    const said = status === 429 ? line("kiton") : early ? line("notQuite") : wrongInARow >= 3 ? `${data.utterance || ""} ${line("kitonNear")}` : data.utterance || line("unanswered");
    proof.set(sectionId, { ...p, utter: said.trim() });
    redraw();
    focusAnswer(sectionId);
    return;
  }
  wrongInARow = 0;
  if (data.issued) keyCard = true;
  if (data.glyphs && data.state) remember(data.version, data.glyphs, data.state);
  if (data.walked) {
    proof.set(sectionId, { skip: [], utter: data.deeper || marginEarned(entries.find((x) => x.id === shown)?.leaf?.sealed?.find((s) => s.id === sectionId) || {}) ? line("marginOpens") : "" });
    const e = entries.find((x) => x.id === shown);
    leafCache.delete(e.leaf.id);
    await fetchLeaf(e);
    redraw();
    root.querySelector(`[data-margin="${CSS.escape(sectionId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }
  proof.set(sectionId, { ...p, prompt: null, utter: line("oneMore") });
  await ask(sectionId);
  const next = proof.get(sectionId);
  proof.set(sectionId, { ...next, utter: line("oneMore") });
  redraw();
  focusAnswer(sectionId);
}

/** Name a struck word. Right: the ink lifts, the word stays for this reader, and standing rises. */
async function clearStruck(id, typed) {
  if (!typed.trim()) return;
  const { data, away, status } = await post("api/answer", { id, answer: typed, ...marksPayload() });
  const kind = struckOpen?.kind;
  if (away) { struckOpen = { id, kind, utter: line("away") }; redraw(); return; }
  if (!data.right) {
    wrongInARow += 1;
    const said = status === 429 ? line("kiton") : depth() < 2 ? line("notQuite") : data.utterance || line("inkHolds");
    struckOpen = { id, kind, utter: said };
    redraw();
    root.querySelector("#struck-word")?.focus();
    return;
  }
  wrongInARow = 0;
  struckOpen = null;
  if (data.issued) keyCard = true;
  if (data.glyphs && data.state) remember(data.version, data.glyphs, data.state);
  else if (data.state) noteState(data.state);
  redraw();
  const word = root.querySelector(`[data-cleared="${CSS.escape(id)}"]`);
  word?.classList.add("just-cleared");
}

root.addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.cat) { cur = b.dataset.cat; render(); }
  if (b.dataset.id) {
    const e = entries.find((x) => x.id === b.dataset.id);
    if (e && e.cat !== cur) { cur = e.cat; render(); }
    show(b.dataset.id);
  }
  if (b.dataset.struck) { struckOpen = { id: b.dataset.struck, kind: b.dataset.kind, utter: "" }; redraw(); root.querySelector("#struck-word")?.focus(); }
  if (b.dataset.ask) ask(b.dataset.ask);
  if (b.dataset.prove !== undefined) document.dispatchEvent(new CustomEvent("rail:prove"));
  if (b.dataset.other) ask(b.dataset.other);
});

root.addEventListener("submit", (ev) => {
  const struck = ev.target.closest("[data-struck-form]");
  if (struck) {
    ev.preventDefault();
    clearStruck(struck.dataset.struckForm, struck.querySelector("input")?.value || "");
    return;
  }
  const form = ev.target.closest("[data-answer]");
  if (!form) return;
  ev.preventDefault();
  answer(form.dataset.answer, form.querySelector("input")?.value || "");
});

document.addEventListener("codex:show", (ev) => {
  const e = entries.find((x) => x.id === ev.detail);
  if (!e) return;
  cur = e.cat;
  show(e.id);
});

document.addEventListener("desk:side", () => { proof.clear(); redraw(); });
document.addEventListener("desk:issued", () => { keyCard = true; redraw(); });
let glowFor = null;
document.addEventListener("ties:glow", (ev) => { glowFor = ev.detail; markGlow(); });
function markGlow() {
  root.querySelector(".codex-ties")?.classList.toggle("is-lit", !!glowFor && glowFor === shown);
}

/** When the reader's reach changes (marks offered on another panel, say), open what they have earned. */
let fetching = false;
document.addEventListener("desk:changed", async () => {
  const e = entries.find((x) => x.id === shown);
  if (!e || fetching) return;
  const cached = leafCache.get(e.leaf?.id);
  const missing = (e.leaf?.sealed || []).some((s) => marginEarned(s) && !cached?.sections?.some((x) => x.id === s.id && !x.sealed));
  if (missing) {
    fetching = true;
    leafCache.delete(e.leaf.id);
    await fetchLeaf(e);
    fetching = false;
  }
  redraw();
});

const loaded = fetch(asset("entries.json")).then((r) => r.json());
let sealBook = null;
fetch(asset("seals.json")).then((r) => r.json()).then((d) => { sealBook = d; redraw(); }).catch(() => {});

/** The seal over a sealed margin: a clue in First Era script, drawn from glyph shapes (public/seals.json, scripts/seals.py). */
function seal(entryId, sectionId) {
  const list = sealBook?.seals?.[`${entryId}/${sectionId}`];
  if (!list) return clawScript(sectionId, 18);
  let x = 0;
  const parts = list.map((g) => {
    if (typeof g === "number") { x += g; return ""; }
    const shape = sealBook.shapes[g];
    const out = `<path transform="translate(${x} 0)" d="${shape.d}"/>`;
    x += shape.w;
    return out;
  }).join("");
  const em = sealBook.em || 1024;
  return `<div class="sealed seal-first-era" role="img" aria-label="A line of First Era script."><svg viewBox="0 ${-Math.round(em * 0.05)} ${x} ${Math.round(em * 1.15)}" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${parts}</svg></div>`;
}
Promise.all([loaded, ready]).then(([d]) => {
  entries = d;
  cats = [...new Set(d.map((e) => e.cat))];
  cur = cats[0] || "";
  render();
  // A first-timer lands on a cat, not on machinery.
  show("soryn", { scroll: false });
});
