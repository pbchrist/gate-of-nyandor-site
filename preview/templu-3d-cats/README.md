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
| `js/magic-shader.js` | **Translucent zooming-magic GLSL wall shader** & per-floor Voreath resonance curve (peaks at `B5` Nekonomicon). |
| `js/cats-system.js` | **Articulated feline Mage rig, purple robes, rolling Archive ladders & 5-state locomotion AI** (`QUADRUPED_WALK`, `BIPEDAL_ORB`, `BIPEDAL_STACKS`, `LADDER_CLIMB`, `MEDITATE` / `SEATED`). |
| `js/main.js` | **Controls & HUD logic** — drag-to-look, arrow-key turn/walk, click-floor-to-walk, scroll-wheel move, raycast hover tooltips, lore cards, Diamond Cutaway orbit view, and Web Audio gnotic-well hum. |

## Dropping In Meshy / Rodin Sculpted `.glb` Cats (Three.js — No Unreal Needed)
Three.js natively plays rigged `.glb` skeletal animations at 60 FPS right inside the browser (zero install for readers coming from `thegateofnyandor.com`):
1. **Turnaround sheets:** Generate Front / Side / Back views of a purple-robed cat Mage in an A-pose / T-pose (plus separate plain vs. gold-trimmed robe textures).
2. **Image-to-3D:** Feed into **Meshy** or **Rodin** → export `.glb` (keep under ~15–25k triangles + 1K PBR textures for instant web loading).
3. **Rig & Clips (Blender / Mixamo):** Export 4 looping animation clips inside the `.glb`: `QuadrupedWalk`, `HindLegOrbCast`, `HindLegSearch`, `LadderClimb`.
4. **Drop-in:** Replace `buildCatRig()` in `js/cats-system.js` with Three.js `GLTFLoader` + `THREE.AnimationMixer` crossfading between those 4 clips — the waypoints, rolling ladders, robe rank variants, and lore clicks all stay 100% intact.

## Controls
- **Drag (left mouse):** Look 360° in first-person POV (or orbit in Diamond Cutaway view)
- **Click any floor:** Walk smoothly to that spot
- **Mouse wheel:** Glide forward/back (or zoom in Diamond View)
- **Click stairs / doors / glowing relics:** Ascend/descend floors or inspect canon lore & citations
- **Right-edge Diamond Rail / `M` key:** Jump to any tier or inspect the full 3D Amethyst Diamond cutaway
- **WASD / Arrow keys:** Optional keyboard movement
