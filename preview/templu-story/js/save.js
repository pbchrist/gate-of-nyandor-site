// What the reader has done and proven. Kept only in this browser.
const KEY = 'nyandor-templu-story-1', blank = () => ({ f: {}, found: {}, reader: null, rounds: {}, ling: [], contra: [], pins: [], cases: {}, words: {}, strikes: {}, faces: {}, topics: {}, echoes: {}, told: {}, items: {}, floor: null, been: {}, opts: { q: 'auto', sound: true, big: false } });
export let S = blank(); try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) S = Object.assign(S, o, { opts: Object.assign(S.opts, o.opts) }); } catch { /* private mode: play on, unsaved */ }
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* as above */ } };
export const wipe = () => { const o = S.opts, w = S.words; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, blank(), { opts: o, words: w }); save(); };

/* Watchwords: two right answers for a part of a book open what that part seals. Only hashes of answers are kept in the file. */
const DROP = new Set(['a', 'an', 'the']);
const fold = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && !DROP.has(w)).map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)).join(' ');
const oneOff = (f) => { if (f.replace(/ /g, '').length < 6) return []; const o = new Set(); for (let i = 0; i < f.length; i++) if (f[i] !== ' ') o.add(f.slice(0, i) + f.slice(i + 1)); return [...o]; };
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function answers(q, typed) {
  const w = fold(typed).split(' ').filter(Boolean).slice(0, 12); if (!w.length) return false; const want = new Set(q.answers), tries = [];
  for (let i = 0; i < w.length; i++) for (let n = 1; n <= 6 && i + n <= w.length; n++) { const run = w.slice(i, i + n).join(' '); tries.push(run); if (oneOff(run).length) tries.push(`~${run}`, ...oneOff(run).map((v) => `~${v}`)); }
  for (const t of tries) if (want.has(await sha(`${q.id}\n${t}`))) return true; return false;
}
/** A later part of a book proves the earlier ones too. */
export const bead = (book, n) => { for (let i = n; i <= 3; i++) if ((S.words[`${book}:${i}`] || []).length >= 2) return true; return false; };
export const unsealed = (s) => (s.any ? s.any.some((b) => bead(b.branch, b.chunk)) : true) && (s.all ? s.all.every((b) => bead(b.branch, b.chunk)) : true);
const clear = (t) => { const b = Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); for (let i = 0; i < b.length; i++) b[i] ^= 'nyandor'.charCodeAt(i % 7) ^ (i * 31 & 255); return JSON.parse(new TextDecoder().decode(b)); };
const D = {}; export const data = (n) => D[n] ||= fetch(new URL(`../data/${n}.json`, import.meta.url)).then((r) => r.json()).then((o) => o.smoke ? clear(o.smoke) : o);
export const BOOK = { fv: 'The Furbidden Voyd', dp: 'The Divergent Path' };
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Ask for watchwords. Resolves true when the part is proven, false if the reader walks away. */
export function watchwords(book, n) {
  return new Promise(async (done) => {
    const W = await data('watchwords'), key = `${book}:${n}`; let skip = [], q; const el = document.createElement('div'); el.className = 'veil'; document.body.append(el);
    const end = (v) => { el.remove(); removeEventListener('keydown', esc_, true); done(v); }, esc_ = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); end(false); } else if (e.target.closest?.('.veil')) e.stopImmediatePropagation(); }; addEventListener('keydown', esc_, true);
    const show = (msg = '') => {
      const got = S.words[key] ||= [], pool = W.questions.filter((x) => x.book === book && x.bead === n && !got.includes(x.id)); q = pool.find((x) => !skip.includes(x.id)) || pool[0];
      el.innerHTML = `<form class="card words" role="dialog" aria-modal="true" aria-label="Watchwords"><p class="eyebrow">${BOOK[book]} · part ${['one', 'two', 'three'][n - 1]} of three</p><h2>Prove you have read this far</h2><div class="pips">${[0, 1].map((i) => `<i class="${i < got.length ? 'on' : ''}"></i>`).join('')}</div><p class="q">${esc(q.prompt)}</p><input autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer" placeholder="Your answer"><p class="msg" role="status">${msg}</p><div class="row"><button class="btn gold">Say it</button><button type="button" class="btn" data-a="other">Another question</button><button type="button" class="btn ghost" data-a="no">Leave it sealed</button></div></form>`;
      const f = el.firstChild, i = f.querySelector('input'); i.focus(); f.querySelector('[data-a=no]').onclick = () => end(false); f.querySelector('[data-a=other]').onclick = () => { skip.push(q.id); if (skip.length >= pool.length) skip = [q.id]; show(); };
      f.onsubmit = async (e) => { e.preventDefault(); if (await answers(q, i.value)) { got.push(q.id); save(); if (got.length >= W.need) return end(true); show('Right. One more.'); } else { f.classList.remove('no'); void f.offsetWidth; f.classList.add('no'); f.querySelector('.msg').textContent = 'The seal does not move. Try it another way.'; } };
    }; if (bead(book, n)) return end(true); show();
  });
}
