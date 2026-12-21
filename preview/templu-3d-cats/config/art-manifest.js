// =========================================================================
// ART & MATERIAL MANIFEST — TWEAK EVERYTHING HERE
// =========================================================================
// Drop any custom .webp / .png / .jpg into ./assets/ and set its path below.
// Set any entry to `null` to fall back to the built-in procedural canvas texture.

export const ART_MANIFEST = {
  // Architectural surface PBR textures (albedo + optional normal/roughness maps)
  surfaces: {
    amethyst_polished: './assets/tex-amethyst-wall.webp',
    amethyst_geode: './assets/tex-amethyst-geode.webp',
    amethyst_scorched: './assets/tex-amethyst-scorched.webp',
    amethyst_ancient: './assets/tex-amethyst-wall.webp',
    amethyst_exterior: './assets/tex-amethyst-wall.webp',
    amethyst_normal: './assets/tex-amethyst-wall-normal.webp',
    amethyst_rough: './assets/tex-amethyst-wall-rough.webp',

    floor_amethyst: './assets/tex-amethyst-floor.webp',
    floor_vault: './assets/tex-amethyst-floor.webp',
    floor_normal: './assets/tex-amethyst-floor-normal.webp',
    floor_rough: './assets/tex-amethyst-floor-rough.webp',
    floor_wood: null,

    stacks_scrolls: null,
    stacks_forbidden: null,
    stacks_diaries: null,

    oak_door: './assets/tex-oak-door.webp',
    oak_door_normal: './assets/tex-oak-door-normal.webp',
  },

  // Wall reliefs, frescoes, tapestries & archival plates
  artwork: {
    frieze_illumination: './assets/art-frieze-illumination.webp',
    frieze_binding: './assets/art-frieze-binding.webp',
    frieze_pact: './assets/art-frieze-pact.webp',
    fresco_ascension: './assets/art-fresco-ascension.webp',
    ceiling_shavetail: './assets/art-ceiling-shavetail.webp',
    ceiling_shavetail_normal: './assets/art-ceiling-shavetail-normal.webp',
    frieze_battles: './assets/art-frieze-binding.webp',
    archmage_portrait: './assets/art-archmage-portrait-1.webp',
    archmage_portrait_2: './assets/art-archmage-portrait-2.webp',
    archmage_portrait_3: './assets/art-archmage-portrait-3.webp',
    archmage_portrait_4: './assets/art-archmage-portrait-4.webp',
    archmage_portrait_5: './assets/art-archmage-portrait-5.webp',
    archmage_portrait_6: './assets/art-archmage-portrait-6.webp',
    eye_banner: null,
    faelspire_map: './assets/faelspire-map.webp',
    sol_sketch: './assets/sol-sketch.webp',
    voyd_rift: './assets/voyd-rift.webp',
    chamber_f1: './assets/chamber-f1.webp',
    chamber_b2: './assets/chamber-b2.webp',
    chamber_b5: './assets/chamber-b5.webp',
    chamber_b6: './assets/chamber-b6.webp',
    panorama_faelspire: './assets/pano-faelspire-360.webp',
  },

  // Real sculpted & rigged 3D character models (.glb, generated via Flux + Hunyuan3D-2 + Blender)
  models: {
    cat_bipedal: './assets/models/characters/cat-mage-bipedal.glb',
    cat_quadruped: './assets/models/characters/cat-mage-quadruped.glb',
  },

  lighting: {
    exposure: 1.24,
    ambientIntensity: 1.05,
    brazierGlowColor: 0xffa447,
    geodeGlowColor: 0x9b5eff,
    pyroSconceColor: 0xff6b26,
    goldTrimColor: 0xe6be68,
  },

  navigation: {
    eyeHeight: 1.20,
    crouchEyeHeight: 0.68,
    fov: 64,
    walkSpeed: 5.4,
    wheelStep: 1.25,
    lookSensitivity: 0.0042,
  },
};
