# Aard Voreath Templu: the story game

A third-person story game and a living Index, in one page. You are Leba Whitebelly, the night after the Assessment, and you have until the rolls are bound to put a struck name back.

Not linked from the site. Every page is `noindex`.

## Run it

Serve the repository root (`python3 -m http.server`) and open `/preview/templu-story/`. There is no build step. `#index/<record>` opens an Index page directly, with no 3D.

- **Move** WASD or arrows. **Run** Shift. **Stalk** Q or Ctrl. **Jump** Space.
- **Talk, read, use** E. **Candle** C. **Rift** R. **Sit, loaf, groom** X. **Turn toward the goal** click the goal, top left.
- **Satchel and Casebook** Tab. **Index** I. **Close** Esc. Drag to look. On a phone: a stick, and buttons.

`look.html` shows every cat in every coat. `studio.html` shows the poses.

## Where the words live

All dialogue is **draft copy**. Facts were checked against the books; the lines are new.

| File | What it holds |
| --- | --- |
| `js/film.js` | Camera shots for scenes, the first look at each floor, and the filmed opening and ending |
| `js/story.js` | The tale, floor by floor: goals, scenes, things to notice, heat-ink |
| `js/cast.js` | What every cat says when you walk up to them |
| `js/docs.js` | Loose papers, and how each reads by candle and in the other telling |
| `data/*.json` | Records, folios and cases, built by `tools/build-data.mjs` from what the site already publishes |

Text that belongs to a book stays sealed until the reader answers two watchwords from it. Only hashes of those answers are in the page.

## How it is put together

`main.js` ties it together. `floors.js`, `props.js` and `kit.js` build the rooms from merged pieces, `world.js` lights them and answers collisions, `rift.js` cuts the other telling into a sphere, `cats.js` and `actors.js` are the cats, `tools/sculpt-statues.py` carves the stone ones (`assets/models/statues.glb`), `fx.js` the candle and motes, `folio.js` the papers, satchel and Casebook, `wiki.js` the Index, `audio.js` makes every sound in code.

Coats are repainted by the scripts in `tools/`.

## Credits

- Four-legged rig and its movements: Sphynx cat by animalanimator.com, CC BY 4.0, changed here (new body fit, robes, coats and tails).
- Standing robed cat and coat painting: made with Meshy, then refitted and repainted.
- Three.js, MIT. Typefaces under the SIL Open Font License, and Homemade Apple under the Apache License 2.0.
- Books, world, map and art: Patrick Christell.
