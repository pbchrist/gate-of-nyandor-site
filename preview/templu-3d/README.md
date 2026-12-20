# Aard Voreath Templu — 3D First-Person POV Walkthrough

Modular, mouse-navigable 3D walkthrough of **all 13 tiers of the Aard Voreath Templu** (*The Amethyst Diamond* — 6 tiers above ground, the ground-floor waist & exterior Door Guardians, and 6 subterranean Archive tiers down to the Vault), built strictly from *The Divergent Path*, *The Furbidden Voyd*, and `templu-archives/`.

## Modular Architecture — Where to Tweak Everything

Zero build step required — edit any file and refresh the browser:

| File | What to tweak |
|---|---|
| `config/art-manifest.js` | **Swap any art or texture** (amethyst walls, floors, scroll stacks, friezes, portraits, banners, maps, chamber plates), global lighting exposure/colors, and camera/walk speed. Drop any `.webp`/`.png`/`.jpg` into `assets/` and point its key here. |
| `js/floors-data.js` | **Edit floor names, lore descriptions, book citations, fog mood, diamond tier widths, and stair links** (`upTo` / `downTo`). |
| `js/textures.js` | **Procedural PBR canvas textures** (amethyst facets, dark veins, gold-leaf friezes, scroll racks, diaries). Automatically bypassed whenever you set an image override in `config/art-manifest.js`. |
| `js/room-builder.js` | **3D room layouts & props** — each floor (`EXT`, `F1`–`F6`, `B1`–`B6`) is an isolated block (`else if (floorId === 'B5')`) plus `buildDiamondOverview()`. Easy to resize rooms, move props, or drop in GLTF/3D models. |
| `js/main.js` | **Controls & HUD logic** — drag-to-look, click-floor-to-walk, scroll-wheel move, raycast hover tooltips, lore cards, Diamond Cutaway orbit view, and Web Audio gnotic-well hum. |

## Controls
- **Drag (left mouse):** Look 360° in first-person POV (or orbit in Diamond Cutaway view)
- **Click any floor:** Walk smoothly to that spot
- **Mouse wheel:** Glide forward/back (or zoom in Diamond View)
- **Click stairs / doors / glowing relics:** Ascend/descend floors or inspect canon lore & citations
- **Right-edge Diamond Rail / `M` key:** Jump to any tier or inspect the full 3D Amethyst Diamond cutaway
- **WASD / Arrow keys:** Optional keyboard movement
