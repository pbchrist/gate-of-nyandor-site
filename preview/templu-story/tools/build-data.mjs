// Builds data/*.json for the game and its Index from what the site already publishes under /templu/.
// Run from this folder: node tools/build-data.mjs. Nothing here reads the manuscripts or any private file.
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), site = path.resolve(here, '../../../templu'), out = path.resolve(here, '../data');
const src = fs.readFileSync(`${site}/fractured/keeper-local.js`, 'utf8');
/** keeper-local.js is bundled, so its tables are found by what they hold, not by name. */
function table(marker) {
  const at = src.indexOf(marker); if (at < 0) throw new Error(`not found: ${marker}`); let i = at; while (!/[=]/.test(src[i - 1]) || src[i - 2] === '=') i--; let d = 0, q = null, j = i;
  for (; ; j++) { const c = src[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if ('"\'`'.includes(c)) { q = c; continue; } if ('[{('.includes(c)) d++; if (']})'.includes(c) && !--d) break; }
  return (0, eval)(`(${src.slice(i, j + 1)})`);
}
const find = (names) => { for (const n of names) try { const t = table(n); return t; } catch { /* next */ } throw new Error(names[0]); };
const leaves = find(['[{id:"faelspire"', '[{"id":"faelspire"']), questions = find(['{need:2', '{"need":2', '{need:', '{"need":']), reds = find(['{redactions:[{id:"soryn-house"', '{"redactions":[{"id":"soryn-house"']);
const fract = find(['{note:"Built by scripts/build-fractured', '{"note":"Built by scripts/build-fractured']);
const entries = JSON.parse(fs.readFileSync(`${site}/entries.json`, 'utf8')); const pub = await import(pathToFileURL(`${site}/fractured/data.js`).href);
const app = fs.readFileSync(`${site}/fractured/app.js`, 'utf8'), mi = app.indexOf('const MARGINS = '); const margins = (0, eval)(`(${app.slice(mi + 16, app.indexOf('};', mi) + 1)})`);
const leaf = new Map(leaves.map((l) => [l.id, l]));
const wiki = entries.map((e) => {
  const open = [], sealed = []; for (const s of leaf.get(e.leaf?.id)?.sections || []) { if (s.seal.type === 'none') continue; if (s.seal.type !== 'branch' || !s.blocks) continue; sealed.push({ h: s.heading, any: s.seal.any, all: s.seal.all, t: s.blocks.map((b) => [b.kind, b.text]), p: s.tags?.pages }); }
  return { id: e.id, cat: e.cat, group: e.group || null, title: e.title, text: e.text, by: e.tags?.knownBy, pages: e.tags?.pages, stream: e.tags?.stream, ties: (e.ties || []).map((t) => [t.label, t.id, t.family]), links: (e.links || []).map((l) => l.id).filter(Boolean), sealed, margin: margins[e.id] };
});
const have = new Set(wiki.map((w) => w.id)); for (const w of wiki) { w.ties = w.ties.filter((t) => have.has(t[1])); w.links = [...new Set(w.links)].filter((l) => have.has(l) && l !== w.id); }
// folios: the open floors' pages, minus the draft Edict, which is not approved text
const folios = {}; for (const f of pub.FLOORS) for (const a of f.artifacts || []) if (!a.draft && f.spoilerFree) folios[a.id] = { ...a, floor: f.id };
const sealedFolios = {}; for (const f of fract.floors) for (const a of f.artifacts) sealedFolios[a.id] = { ...a, floor: f.id };
const layers = fract.layers.map(({ art, key, telling, bead, layer }) => ({ art, key, telling, bead, layer }));
const cases = fract.links.map(({ id, floor, title, hint, a, b, verdict, ptaxxReact, gates }) => ({ id, floor, title, hint, a, b, verdict, ptaxx: ptaxxReact, gates }));
fs.mkdirSync(out, { recursive: true }); const w = (n, o) => { fs.writeFileSync(`${out}/${n}.json`, JSON.stringify(o)); console.log(n, (JSON.stringify(o).length / 1024 | 0) + ' KB'); };
w('index', wiki); w('watchwords', { need: questions.need, questions: questions.questions }); w('strikes', reds.redactions.map(({ id, record, phrase, kind, answers }) => ({ id, record, phrase, kind, answers }))); w('folios', { folios, cases, labels: { ...pub.CLAIM_LABELS, ...fract.labels } }); w('sealed', { folios: sealedFolios, layers });
console.log(wiki.length, 'records,', wiki.reduce((a, x) => a + x.sealed.length, 0), 'sealed sections,', questions.questions.length, 'questions,', reds.redactions.length, 'strikes');
