/**
 * The rest of Floor One: search of the Guild's record, the Templu floor by floor, its leaves, and the vault.
 * Shared state (marks, reach, words, glyphs) lives in desk.js. The claw-marks are given at the door (gate.js).
 */
import { asset, clawScript, cleared, depth, desk, esc, glyphSvg, line, marksPayload, noteState, post, ready, standing } from "./desk.js?v=20261213h";

/** A few claw-marks scratched faintly into something, in plain sight (private/secrets.json). */
function scratch(where) {
  const marks = desk.floors?.scratches?.[where];
  return marks ? `<p class="scratch" aria-hidden="true">${marks.map((g) => glyphSvg(g)).join("")}</p>` : "";
}

const $ = (id) => document.getElementById(id);

const local = {
  leaves: [],
  floors: { levels: [] },
  vaultTries: 0,
};

let ledgerIndex = null;
async function load() {
  fetch(asset("entries.json")).then((res) => res.json()).then((e) => { ledgerIndex = e; renderFloor(); }).catch(() => {});
  const [leaves, floors] = await Promise.all([
    fetch(asset("leaves/index.json")).then((res) => res.json()),
    fetch(asset("floors.json")).then((res) => res.json()),
  ]);
  local.leaves = leaves;
  local.floors = floors;
}

/* ------------------------------------------------------------------ the floor, its leaves, and the vault */

function doorHtml(leaf) {
  return `
    <button type="button" class="door" data-leaf="${esc(leaf.id)}" data-enter="${esc(leaf.enter)}">
      <span class="kind" aria-hidden="true"></span>
      <span><strong>${esc(leaf.title)}</strong><br><small>${esc(leaf.place || "")}</small></span>
    </button>`;
}

/** The Templu top to bottom (public/floors.json). Floors deeper than the reader's standing reaches are locked. */
function renderFloor() {
  const here = depth();
  const room = (r) => {
    const leaf = r.leaf && local.leaves.find((l) => l.id === r.leaf);
    if (leaf) return doorHtml(leaf);
    if (r.record) {
      const e = (ledgerIndex || []).find((x) => x.id === r.record);
      return `<button type="button" class="room-record" data-record="${esc(r.record)}"><strong>${esc(e?.title || r.record)}</strong><br><small>${esc(line("openRecord"))}</small></button>`;
    }
    return `<div class="room-still"><strong>${esc(r.name || "")}</strong>${r.text ? `<br><small>${esc(r.text)}</small>` : ""}</div>`;
  };
  const above = local.floors.above;
  $("floor").innerHTML = (above ? `<div class="level is-locked"><p class="level-title">${esc(above.title)} <span class="lock" aria-hidden="true"></span></p><p class="level-note">${esc(above.text)}</p></div>` : "")
    + local.floors.levels.map((level) => {
      const locked = level.depth > here;
      return `<div class="level${level.depth === here ? " is-here" : ""}${locked ? " is-locked" : ""}" data-level-id="${esc(level.id)}">
        <p class="level-title">${esc(level.title)}${locked ? ` <span class="lock" aria-hidden="true"></span>` : ""}</p>
        <p class="level-note">${esc(level.text)}</p>
        ${locked ? `<p class="level-need">${esc(line("nextFloor", { need: Math.max(0, level.standing - standing()), floor: level.short }))}</p>`
          : (level.rooms || []).length ? `<div class="alcoves">${level.rooms.map(room).join("")}</div>` : ""}
      </div>`;
    }).join("");
}

const TAG_NAMES = [["record", "Record"], ["stream", "Timestream"], ["earned", "Earned"], ["knownBy", "Known to"], ["pages", "Pages"]];
function tagsHtml(tags) {
  if (!tags) return "";
  const rows = TAG_NAMES.filter(([key]) => tags[key]).map(([key, name]) => `<div><dt>${esc(name)}</dt><dd>${esc(tags[key])}</dd></div>`);
  return rows.length ? `<dl class="tags">${rows.join("")}</dl>` : "";
}

function blocksHtml(blocks) {
  return (blocks || []).map((block) => {
    if (block.kind === "quote") return `<blockquote class="quote">${esc(block.text)}</blockquote>`;
    if (block.kind === "flavor") return `<p class="flavor"><span class="ph">PLACEHOLDER for Patrick.</span> ${esc(block.text)}</p>`;
    if (block.kind === "tie") return `<p class="fact tie">${esc(block.text)}</p>`;
    return `<p class="fact">${esc(block.text)}</p>`;
  }).join("");
}

function placeLeaf(origin) {
  const article = $("leaf");
  const panel = origin?.closest?.(".panel");
  if (panel && panel.nextElementSibling !== article) panel.after(article);
}

function closeLeaf() {
  const article = $("leaf");
  article.hidden = true;
  article.innerHTML = "";
}

const CLOSE = `<button type="button" class="leaf-close" data-close-leaf>Close the leaf</button>`;

/** Sol's diary: a lock and a slot for a watchword. Nothing opens it, and it says so. */
function vaultHtml(leaf) {
  const tries = local.vaultTries;
  const refusal = tries === 0 ? "" : line(tries === 1 ? "vaultRefuse1" : tries === 2 ? "vaultRefuse2" : "vaultRefuse3");
  return `
    <div class="vault-chamber">
      <p class="kicker">${esc(line("vaultTitle"))}</p>
      <div class="vault-face" aria-hidden="true"></div>
      <h2>${esc(leaf.title)}</h2>
      ${scratch("vault")}
      <p class="place">${esc(leaf.place || "")}</p>
      <p>${esc(line("vault"))}</p>
      <form class="seek vault-lock" data-vault>
        <label for="vault-word">${esc(line("vaultAsk"))}</label>
        <div class="seek-row">
          <input id="vault-word" type="text" autocomplete="off" maxlength="80">
          <button type="submit">Try it</button>
        </div>
      </form>
      <p class="utter" aria-live="polite">${esc(refusal)}</p>
      ${CLOSE}
    </div>`;
}

function renderLeaf(leaf) {
  const article = $("leaf");
  article.hidden = false;
  article.classList.remove("is-open", "is-shut", "is-vault");
  if (leaf.enter === "vault") {
    article.classList.add("is-vault");
    article.dataset.vault = leaf.id;
    article.innerHTML = vaultHtml(leaf);
    article.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return;
  }
  if (leaf.enter === "closed") {
    article.classList.add("is-shut");
    article.innerHTML = `
      <div class="shut">
        <p class="kicker">Aard Voreath Templu</p>
        <h2>${esc(leaf.title)}</h2>
        <p>${esc(leaf.utterance || line("unwalked") || line("timestream"))}</p>
        ${CLOSE}
      </div>`;
    article.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return;
  }
  article.classList.add("is-open");
  const sections = (leaf.sections || []).map((section) => {
    if (section.sealed) return `<section>${clawScript(section.id)}</section>`;
    return `<section>
      ${section.heading ? `<h3>${esc(section.heading)}</h3>` : ""}
      ${tagsHtml(section.tags)}
      ${blocksHtml(section.blocks)}
    </section>`;
  }).join("");
  article.innerHTML = `
    <p class="kicker">Aard Voreath Templu</p>
    <h2>${esc(leaf.title)}</h2>
    <p class="place">${esc(leaf.place || "")}</p>
    ${sections}
    ${CLOSE}`;
  article.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

async function openLeaf(id, origin) {
  const known = local.leaves.find((leaf) => leaf.id === id);
  if (!known) return;
  placeLeaf(origin);
  if (known.enter === "vault") {
    local.vaultTries = 0;
    renderLeaf(known);
    return;
  }
  const { data, away } = await post("api/leaf", { id, ...marksPayload() });
  if (!away && data.state) noteState(data.state);
  if (!away && data.title) {
    renderLeaf(data);
    return;
  }
  if (known.enter === "open") {
    renderLeaf(await fetch(asset(`leaves/${id}.json`)).then((res) => res.json()));
    return;
  }
  renderLeaf({ ...known, enter: "closed", utterance: line("unwalked") });
}

/* ------------------------------------------------------------------ search */

function words(query) {
  return query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
}

function clip(text, word) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  const at = clean.toLowerCase().indexOf(word);
  if (at < 0) return clean.slice(0, 140);
  const start = Math.max(0, at - 40);
  const end = Math.min(clean.length, at + 100);
  return `${start > 0 ? "…" : ""}${clean.slice(start, end)}${end < clean.length ? "…" : ""}`;
}

let ledgerCache = null;
async function seekLedgers(query) {
  const ws = words(query);
  if (!ws.length) return [];
  try {
    ledgerCache ||= await fetch(asset("entries.json")).then((res) => res.json());
  } catch {
    return [];
  }
  // struck words read as bars in search too (unless this reader has cleared them)
  const shown = (entry) => entry.text.join(" ").replace(/⟦r:([a-z0-9-]+):[a-z]+⟧/g, (_, id) => cleared()[id] || "▇▇▇");
  return ledgerCache
    .filter((entry) => ws.every((w) => `${entry.title} ${shown(entry)}`.toLowerCase().includes(w)))
    .slice(0, 8)
    .map((entry) => ({ id: entry.id, title: entry.title, snippet: clip(shown(entry) || entry.cat, ws[0]) }));
}

async function search(event) {
  event.preventDefault();
  const q = $("seek-q").value.trim();
  const out = $("seek-out");
  if (!q) {
    out.innerHTML = `<p>${esc(line("seekEmpty"))}</p>`;
    return;
  }
  const hits = await seekLedgers(q);
  out.innerHTML = hits.length
    ? hits.map((hit) => `<button type="button" data-entry="${esc(hit.id)}"><strong>${esc(hit.title)}</strong><p>${esc(hit.snippet)}</p></button>`).join("")
    : `<p>${esc(line("seekEmpty"))}</p>`;
}

/* ------------------------------------------------------------------ wiring */

function bind() {
  $("floor").addEventListener("click", (event) => {
    const door = event.target.closest("[data-leaf]");
    if (door) openLeaf(door.dataset.leaf, door);
    const rec = event.target.closest("[data-record]");
    if (rec) document.dispatchEvent(new CustomEvent("codex:show", { detail: rec.dataset.record }));
  });
  $("seek-form").addEventListener("submit", search);
  $("seek-out").addEventListener("click", (event) => {
    const entry = event.target.closest("[data-entry]");
    if (entry) document.dispatchEvent(new CustomEvent("codex:show", { detail: entry.dataset.entry }));
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-leaf]")) closeLeaf();
  });
  document.addEventListener("submit", (event) => {
    const lock = event.target.closest("[data-vault]");
    if (!lock) return;
    event.preventDefault();
    local.vaultTries += 1;
    const leaf = local.leaves.find((l) => l.id === $("leaf").dataset.vault);
    if (leaf) $("leaf").innerHTML = vaultHtml(leaf);
    $("vault-word")?.focus();
  });
}

await Promise.all([load(), ready]);
renderFloor();
bind();
document.addEventListener("desk:changed", () => renderFloor());
