// =========================================================================
// ART & MATERIAL MANIFEST — TWEAK EVERYTHING HERE
// =========================================================================
// Drop any custom .webp / .png / .jpg into ./assets/ and set its path below
// to override the procedural texture for that surface or artwork!
// Set any entry to `null` to use the built-in procedural fallback.

export const ART_MANIFEST = {
  // Architectural surface texture overrides (tileable images)
  surfaces: {
    amethyst_polished: null, // e.g. './assets/my-amethyst-wall.webp'
    amethyst_geode: null,
    amethyst_scorched: null,
    amethyst_ancient: null,
    amethyst_exterior: null,
    floor_amethyst: null,
    floor_vault: null,
    floor_wood: null,
    stacks_scrolls: null,
    stacks_forbidden: null,
    stacks_diaries: null,
    oak_door: null,
  },

  // Wall reliefs, frescoes, tapestries & archival plates
  artwork: {
    frieze_illumination: null,  // F1: Illumination of the First Magicians
    frieze_binding: null,       // F1: Binding of Crown and Guild
    frieze_pact: null,          // F1: Pact of the Nine
    fresco_ascension: null,     // F1 East Refectory: Ascension of Leoran
    ceiling_shavetail: null,    // F6 Apex Ceiling: Battle of Shavetail Gorge
    frieze_battles: null,       // F3 Gallery: Ancient Battles
    archmage_portrait: null,    // F2/F3: Former Archmages
    eye_banner: null,           // F5: Seeing Feline Eye Banner
    faelspire_map: './assets/faelspire-map.webp',
    sol_sketch: './assets/sol-sketch.webp',
    voyd_rift: './assets/voyd-rift.webp',
    chamber_f1: './assets/chamber-f1.webp',
    chamber_b2: './assets/chamber-b2.webp',
    chamber_b5: './assets/chamber-b5.webp',
    chamber_b6: './assets/chamber-b6.webp',
  },

  // Global lighting & mood knobs (tweak freely!)
  lighting: {
    exposure: 1.24,
    ambientIntensity: 1.05,
    brazierGlowColor: 0xffa447,
    geodeGlowColor: 0x9b5eff,
    pyroSconceColor: 0xff6b26,
    goldTrimColor: 0xe6be68,
  },

  // Camera & movement feel
  navigation: {
    eyeHeight: 1.65,
    fov: 64,
    walkSpeed: 5.6,
    wheelStep: 1.25,
    lookSensitivity: 0.0042,
  },
};
