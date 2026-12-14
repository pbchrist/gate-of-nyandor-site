/**
 * The side diagram: the Templu in cross-section, from the peak to the Vault, with the reader's place on it.
 * Floors they have reached are lit; the deepest is "you are here". Below it, standing and what the next floor needs,
 * and "Prove yourself": a watchword about the tale they brought, or (from B1 down) a catprentice's test of ties.
 * On a phone the diagram folds into a bar at the top of the page that opens on a tap.
 */
import { desk, depth, esc, glyphSvg, floorAt, getSide, line, marksPayload, noteState, post, ready, remember, sideBooks, standing, taught, walked } from "./desk.js?v=20261213h";

const rail = document.getElementById("rail");
const state = { open: false, ask: null, utter: "", skip: [], lastDepth: null };

function nextBook() {
  for (const book of sideBooks(getSide())) if (walked(book) < 3) return { book, bead: walked(book) + 1 };
  return null;
}

function levelHtml(level, here) {
  const reached = level.depth <= here;
  const cls = ["rail-level", reached ? "is-reached" : "is-locked", level.depth === here ? "is-here" : ""].join(" ");
  return `<li class="${cls}">
    <button type="button" data-level="${esc(level.id)}" aria-label="${esc(level.title)}${level.depth === here ? `, ${esc(line("youAreHere"))}` : ""}">
      <span class="rail-dot" aria-hidden="true"></span>
      <span class="rail-name">${esc(level.short)}</span>
      <span class="rail-sub">${esc(level.title.replace(/^B\d · /, "").replace(/^Floor One$/, "the practice hall"))}</span>
    </button>
  </li>`;
}

function askHtml() {
  const a = state.ask;
  const utter = `<p class="utter" aria-live="polite">${esc(state.utter)}</p>`;
  if (!a) {
    const tale = nextBook();
    const ties = depth() >= 1;
    return `<div class="rail-prove">
      ${tale ? `<button type="button" data-prove="tale">${esc(line("askTale"))}</button>` : ""}
      ${ties ? `<button type="button" data-prove="ties">${esc(line("askTies"))}</button>` : ""}
      ${ties ? `<button type="button" data-prove="task">${esc(line("askTask"))}</button>` : ""}
      ${utter}
    </div>`;
  }
  return `<form class="rail-prove seek" data-rail-answer>
    <label for="rail-word" class="margin-prompt">${esc(a.prompt)}</label>
    <div class="seek-row">
      <input id="rail-word" type="text" autocomplete="off" maxlength="120" enterkeyhint="send">
      <button type="submit">${esc(line("answerButton") || "Answer")}</button>
    </div>
    <div class="actions"><button type="button" data-prove="${esc(a.kind)}">${esc(line("anotherQuestion"))}</button></div>
    ${utter}
  </form>`;
}

function render() {
  if (!desk.floors) return;
  const here = depth();
  const levels = desk.floors.levels;
  const next = floorAt(here + 1);
  const need = next ? next.standing - standing() : 0;
  const cur = floorAt(here);
  rail.innerHTML = `
    <button type="button" class="rail-bar" aria-expanded="${state.open}" data-toggle>
      <span class="rail-bar-here">${esc(cur?.title || "")}</span>
      <span class="rail-bar-standing">${esc(line("standingLabel"))} ${standing()}</span>
    </button>
    <div class="rail-body${state.open ? " is-open" : ""}">
      <p class="rail-above">${esc(desk.floors.above?.title || "")}</p>
      <div class="rail-ziggurat" aria-hidden="true"><span></span><span></span><span></span></div>
      ${(desk.floors.scratches?.peak || []).length ? `<p class="scratch scratch-peak" aria-hidden="true">${desk.floors.scratches.peak.map((g) => glyphSvg(g)).join("")}</p>` : ""}
      <p class="rail-ground" aria-hidden="true"></p>
      <ol class="rail-levels">${levels.map((l) => levelHtml(l, here)).join("")}</ol>
      <p class="rail-standing"><strong>${esc(line("standingLabel"))}</strong> ${standing()}</p>
      <p class="rail-next">${!next ? esc(line("deepestReached"))
        : need > 0 ? esc(line("nextFloor", { need, floor: next.short }))
        : esc(line("nextFloorRead", { floor: next.short }))}</p>
      ${taught() ? `<p class="kicker">${esc(line("proveYourself"))}</p>${askHtml()}` : ""}
    </div>`;
}

async function prove(kind) {
  state.utter = "";
  if (kind === "tale") {
    const at = nextBook();
    if (!at) return render();
    const { data, away, status } = await post("api/question", { ...at, skip: state.skip, ...marksPayload() });
    if (away) state.utter = line("away");
    else if (data.prompt) { state.skip.push(data.id); state.ask = { kind, id: data.id, prompt: data.prompt }; }
    else state.utter = status === 429 ? line("kiton") : data.utterance || line("unheard");
  } else {
    const { data, away, status } = await post("api/deed", { kind: kind === "task" ? "task" : "tie", skip: state.skip, ...marksPayload() });
    if (away) state.utter = line("away");
    else if (data.prompt) {
      state.skip.push(data.id);
      state.ask = { kind, id: data.id, prompt: data.prompt };
      if (data.show) document.dispatchEvent(new CustomEvent("codex:show", { detail: data.show, }));
      if (data.show) document.dispatchEvent(new CustomEvent("ties:glow", { detail: data.show }));
    }
    else { state.ask = null; state.utter = status === 429 ? line("kiton") : data.utterance || line("unheard"); }
  }
  render();
  rail.querySelector("#rail-word")?.focus();
}

async function answer(typed) {
  const a = state.ask;
  if (!a || !typed.trim()) return;
  const { data, away, status } = await post("api/answer", { id: a.id, answer: typed, ...marksPayload() });
  if (away) { state.utter = line("away"); return render(); }
  if (!data.right) {
    state.utter = status === 429 ? line("kiton") : depth() < 2 ? line("notQuite") : data.utterance || line("unanswered");
    render();
    return rail.querySelector("#rail-word")?.focus();
  }
  state.ask = null;
  state.utter = data.utterance || "";
  document.dispatchEvent(new CustomEvent("ties:glow", { detail: null }));
  if (data.issued) document.dispatchEvent(new CustomEvent("desk:issued"));
  if (data.glyphs && data.state) remember(data.version, data.glyphs, data.state);
  else noteState(data.state);
}

rail.addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  if (b.dataset.toggle !== undefined) { state.open = !state.open; render(); }
  if (b.dataset.prove) prove(b.dataset.prove);
  if (b.dataset.level) document.querySelector(`[data-level-id="${CSS.escape(b.dataset.level)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
});
rail.addEventListener("submit", (ev) => {
  if (!ev.target.matches("[data-rail-answer]")) return;
  ev.preventDefault();
  answer(ev.target.querySelector("input")?.value || "");
});

/** A floor gained: light it up, wherever the answer was given. */
document.addEventListener("desk:changed", () => {
  const now = depth();
  if (state.lastDepth !== null && now > state.lastDepth) {
    state.utter = line("deeper");
    rail.classList.remove("just-deeper");
    void rail.offsetWidth;
    rail.classList.add("just-deeper");
  }
  state.lastDepth = now;
  render();
});
document.addEventListener("desk:side", () => { state.ask = null; state.skip = []; render(); });
document.addEventListener("rail:prove", () => { state.open = true; render(); rail.scrollIntoView({ behavior: "smooth", block: "nearest" }); });

ready.then(() => { state.lastDepth = depth(); render(); });
