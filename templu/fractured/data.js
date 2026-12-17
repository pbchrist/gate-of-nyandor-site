// Built by scripts/build-fractured.mjs. Do not edit: change fractured/data.js and rebuild.
// Holds no answers, no contradiction pairings, and no text from the sealed floors.
export const FLOORS = [
 {
  "id": "f1",
  "code": "F1",
  "railName": "Public Reading Room",
  "name": "The Public Reading Room",
  "subtitle": "Ground Floor · Guild Doctrine vs. Stray Heat-Ink",
  "desc": "Every folio on Floor One is officially sanctioned by the Guild. Pin a Guild claim, then sweep the flickering Heat-Ink flame (or check the Survey) to link the contradicting proof.",
  "goalOpen": "Prove the Great Severing Contradiction using the Heat-Ink flame, then decode the 3 First Era claws to name the erased Archmage.",
  "goalDone": "The Guild’s lie is exposed and Denidrata Sol stands unredacted. The stone door to B1 stands open.",
  "nextId": "b1",
  "nextCta": "Descend the spiral stair to B1 · Archivist’s Stacks →",
  "spoilerFree": true,
  "artifacts": [
   {
    "id": "f1-edict",
    "draft": true,
    "tab": "The Edict of Concealment",
    "badge": "Heat-Ink",
    "kind": "dossier",
    "stamp": "SANCTIONED LAW · PUBLIC",
    "ref": "Ratified by the High Council of Faelspire",
    "title": "The Edict of Concealment",
    "ptaxx": [
     "Every word of this was ratified upstairs. Read it once. Then read it again under the candle."
    ],
    "paragraphs": [
     "I. At the Great Severing, Leoran withdrew the spark from the common cat. He restored it to the Felix Magistrae alone, to be held in trust.",
     "II. No cat outside the Magical Guild of Voreath shall practise Voreath, teach it, or seek it.",
     "III. What survived the First Era belongs to the Guild. It shall be kept, and it shall not be spoken of.",
     "IV. A Magician who teaches that the spark lives in common cats breaks the Sanctity Oath, and shall be declaimed.",
     "V. One art shall not be named, written or sought. The Council will not say which. Neither will you."
    ],
    "contraband": {
     "stamp": "STRAY / P’TAXX REALITY · HEAT-INK REVEAL",
     "title": "What the Edict Is For",
     "paragraphs": [
      {
       "struck": "Leoran withdrew the spark from the common cat.",
       "truth": "Nobody withdrew anything. The survivors hid it, and kept it for their own."
      },
      {
       "struck": "It shall be kept, and it shall not be spoken of.",
       "truth": "Kept where? Under the Templu. In a vault. Behind soldiers."
      },
      {
       "struck": "A Magician who teaches it shall be declaimed.",
       "truth": "Declaimed. Or drowned. They let you pick."
      },
      {
       "struck": "One art shall not be named.",
       "truth": "The Voyd. There. Now it has a name."
      }
     ]
    }
   },
   {
    "id": "f1-vulgate",
    "tab": "Unified Vulgate · Decree",
    "badge": "Heat-Ink + Redaction",
    "kind": "dossier",
    "stamp": "SANCTIONED RECORD · PUBLIC",
    "ref": "Unified Vulgate · Book of the Sundering, Ch. III",
    "title": "Official Record of the Great Severing",
    "paragraphs": [
     {
      "quote": "“The hour of the Great Severing brought forth ash and silence. The heavens wept fire, and the very bones of Nyand groaned in anguish. When the burning ceased and the dust lay still upon the land, that which was known had been unmade.”",
      "cite": "The Unified Vulgate, Book of the Sundering, Ch. III, vv. 12–14"
     },
     "Three thousand years ago, [[claim:f1-blame|reckless common cats defied the order of Leoran]], twisting Voreath for selfish ends. In mercy and judgment, Leoran [[claim:f1-decoy-leoran|withdrew the spark from the unwashed masses]] and entrusted its keeping to the Magical Guild of Voreath alone.",
     "No high officer of the First Era bore fault in the Sundering. Records naming the final First Era Archmage, [[redact:sol-name]], are sealed by Council decree and remain closed to uninitiated eyes."
    ],
    "contraband": {
     "stamp": "STRAY / P’TAXX REALITY · HEAT-INK REVEAL",
     "title": "What the Guild Buried Beneath the Vulgate",
     "paragraphs": [
      {
       "struck": "Reckless common cats defied the order of Leoran and caused the Great Severing.",
       "truth": "A three-thousand-year slander. In the First Era, every cat practiced Voreath freely. [[claim:f1-blast-heat|Corruption did not start in the Lower City—it started at the Ziggurat’s peak.]]"
      },
      {
       "struck": "No high officer of the First Era bore fault in the Sundering.",
       "truth": "The final First Era Archmage [[claim:f1-decoy-war|armed King Registus’s unwinnable war]], then punched a Voyd portal open outside the Southwest Gate until it swallowed the entire timeline."
      },
      {
       "struck": "Records naming the final Archmage remain closed.",
       "truth": "Check the stonemason’s survey beside this folio. My brother’s scribes scrubbed the theology and forgot to burn the masonry receipts—three First Era claws are still chiselled into the rim."
      }
     ]
    },
    "ptaxx": [
     "Click the Guild’s claim blaming common cats, then sweep the flickering heat-ink flame over this page (or the Masonry Survey) and click the proof that contradicts it.",
     "Once the contradiction is proven, decode the three First Era claws on the Survey and lift the black bar above."
    ],
    "ptaxxSolved": [
     "There it is. Denidrata Sol. Not common cats—the last Archmage of the First Era, standing at the very peak of this ziggurat.",
     "Hear that click at the far end of the practice hall? Take the spiral stair down to B1."
    ]
   },
   {
    "id": "f1-survey",
    "tab": "Ziggurat Restoration Survey",
    "badge": "Heat-Ink Clue",
    "kind": "dossier",
    "stamp": "MASONRY LEDGER · SECOND ERA",
    "ref": "Templu Works · Folio IV (Unredacted Fragment)",
    "title": "Structural Damage Report: Aard Voreath Templu",
    "paragraphs": [
     "Inspection of the amethyst tiers following the Great Severing confirms [[claim:f1-blast-survey|vitrification and outward blast shear originating at the Ziggurat’s peak]]—not from the Lower City districts below.",
     "Beneath the collapsed Council balcony, masons recovered a cracked obsidian plinth bearing the personal seal of the last First Era Archmage, who weaponized magic in King Registus’s war before attempting a forbidden working outside the Southwest Gate.",
     "The plinth was ordered defaced and buried beneath the lower stacks. Masons recorded only the three First Era claw-marks chiselled into its rim:"
    ],
    "contraband": {
     "stamp": "STRAY / P’TAXX REALITY · MASONRY MARGIN",
     "title": "Why the Blast Melted Amethyst Three Hundred Feet Up",
     "paragraphs": [
      {
       "struck": "The plinth was ordered defaced and buried beneath the lower stacks.",
       "truth": "Outward blast shear from the top balcony. Street riots don’t vitrify amethyst three hundred feet in the air."
      },
      {
       "struck": "Masons recorded only three First Era claw-marks.",
       "truth": "Open the First Era Key at the top right. Match the three claws below: three letters, one surname—the Archmage the Guild still fears naming aloud."
      }
     ]
    },
    "firstEra": {
     "hint": "Decode with the First Era Key (top right) — three letters, the last First Era Archmage’s surname.",
     "codes": [
      83,
      79,
      76
     ]
    },
    "ptaxx": [
     "Click ‘First Era Key’ at the top right if you don’t read claws yet. Match the three marks on the rim, then return to the Vulgate Decree and lift the Guild’s black ink."
    ]
   }
  ]
 },
 {
  "id": "b1",
  "code": "B1",
  "railName": "Archivist’s Stacks",
  "name": "Archivist K’aelen’s Stacks",
  "subtitle": "One Floor Below · Expulsions, Whispers & Heresy",
  "desc": "Sconces cast amber light across violet geode facets. Catch two lies across the House of Tol Roll and M’okto’s Memo by linking Guild claims against the hidden Heat-Ink truth.",
  "goalOpen": "Prove 2 Contradictions across House of Tol & M’okto’s Memo (no typing required—link the conflicting claims directly) to unlock B2.",
  "goalDone": "Both contradictions proven and the Guild’s redactions lifted. B2: The First Fracture awaits below.",
  "nextId": "b2",
  "nextCta": "Descend to B2 · The Guild Rolls, where the Voyd Rift wakes →",
  "spoilerFree": true,
  "artifacts": [
   {
    "id": "b1-tol-roll",
    "tab": "House of Tol · Lineage Roll",
    "badge": "Heat-Ink + 2 Redactions",
    "kind": "dossier",
    "stamp": "GUILD REGISTRY · RESTRICTED",
    "ref": "High Council Rolls · House of Tol",
    "title": "Lineage & Disciplinary Filing: House of Tol",
    "paragraphs": [
     "Head of House: Esteemed Archmage Orachys of Tol, Chair of the High Council. [[claim:b1-decoy-phalyn|Paired to P’halyn of Eastclaw]]. Issue: Sory’n (eldest, Acatdemy Initiate), Y’saris and Myrrha (twins).",
     "Disciplinary Expulsion: Brother to the Archmage, [[redact:ptaxx-name]], formerly seated on the High Council. Status: Declaimed, felix nai gratia. Unwoven from the family tapestry. Spoken name barred on Templu grounds.",
     "Charge: [[claim:b1-guild-charge|Publicly propagating an unlawful heresy incompatible with Guild licensing]]—officially attributed to hereditary instability."
    ],
    "contraband": {
     "stamp": "STRAY / P’TAXX REALITY · UNWOVEN THREAD",
     "title": "They Didn’t Just Banish Me—They Cut Me Out of the Tapestry",
     "paragraphs": [
      {
       "struck": "Succumbed to The Skitters and spoke heresy against the Guild.",
       "truth": "That’s the tale Orachys fed my nieces. I wasn’t mad—[[claim:b1-truth-spark|I proved the Guild’s monopoly is a lie: every cat in Nyandor carries the Common Spark.]]"
      },
      {
       "struck": "Spoken name barred on Templu grounds.",
       "truth": "Read M’okto Spottedlegs’s confidential memo beside this folio. Even the Guild Guardian admits what keeps the High Council awake at night."
      }
     ]
    },
    "ptaxx": [
     "Click the Guild’s official charge against me, then link it to the truth burning underneath—or to M’okto’s memo beside this tab.",
     "Prove both contradictions on this floor and their black ink won’t even hold."
    ],
    "ptaxxSolved": [
     "Every cat. Every single one. The Guild didn’t invent magic—they just put a fence around it and charged admission.",
     "Now go down to B2. Something on Sory’n’s Assessment Roll won’t hold still anymore—the page is splitting along a second axis."
    ]
   },
   {
    "id": "b1-mokto-memo",
    "tab": "M’okto Spottedlegs · Private Memo",
    "badge": "Heat-Ink Clue",
    "kind": "dossier",
    "stamp": "EYES OF THE COUNCIL ONLY",
    "ref": "Guild Guardian Dispatch · Sealed Wax",
    "title": "Memorandum Regarding Lower City Heresy",
    "paragraphs": [
     "To Archivist K’aelen: Kiton informants confirm that the declaimed brother, P’taxx of Tol, continues operating a [[claim:b1-decoy-shop|cluttered bookshop in the Lower City smelling of squid ink and bergamot]].",
     "He tells anyone who will listen that the Guild’s monopoly is a fraud—that [[claim:b1-memo-spark|every feline in Nyandor is born with the Common Spark]], and that the Strays in the Forest Primeval have kept First Era truths alive for three thousand years.",
     "More urgently: [[claim:b1-purge|purge every Initiate primer of references to wellsprings and Nyandic currents]] before Assessment Day. If a curious Initiate puts those two pieces together, we will not survive a second Severing."
    ],
    "contraband": {
     "stamp": "STRAY / P’TAXX REALITY · WHY M’OKTO IS TERRIFIED",
     "title": "The One Honest Cat on the Council",
     "paragraphs": [
      {
       "struck": "Purge every Initiate primer of references to wellsprings and Nyandic currents.",
       "truth": "Bless M’okto. He isn’t cruel—he’s a historian who knows what the endgame looks like. [[claim:b1-matches|The entire world was destroyed once; he’s trying to hide the matches from Orachys.]]"
      },
      {
       "struck": "Declaimed brother operates an unlicensed Lower City shop.",
       "truth": "Link M’okto’s purge order on the surface with the real reason burning right here in heat-ink."
      }
     ]
    },
    "ptaxx": [
     "Look at M’okto’s purge order on the Guild surface, then warm this page with the flame to catch who he’s really terrified of."
    ]
   }
  ]
 },
 {
  "id": "b2",
  "code": "B2",
  "railName": "The Guild Rolls",
  "name": "The Guild Rolls · First Fracture",
  "subtitle": "Two Floors Below · The Voyd Rift Wakes",
  "desc": "The rift opens. Tear it between Book One (blue) and Book Two (copper), then sweep the heat-ink flame and link two impossible facts across the two realities.",
  "goalOpen": "Tear the rift and prove the Same Afternoon contradiction to unlock B3. Readers of the books will find a second case in the heat-ink.",
  "goalDone": "The first fracture is proven across the timestreams. B3: The Chronicles & Faelspire Map is open below.",
  "nextId": "b3",
  "nextCta": "Descend to B3 · The Chronicles & Faelspire Map →",
  "spoilerFree": true,
  "artifacts": [
   {
    "id": "b2-fracture-assessment",
    "tab": "Sory’n’s Assessment Roll",
    "badge": "Rift + Heat-Ink",
    "badgeClass": "is-fracture",
    "kind": "quadrant",
    "title": "Proving Ground Roll: Sory’n of Tol",
    "fvGuild": {
     "stream": "Timestream I · The Furbidden Voyd · Guild Doctrine",
     "verdict": "Assessment: FAILED",
     "verdictClass": "verdict-fail",
     "body": [
      "Candidate Sory’n of Tol [[claim:b2-fv-fail|failed her elemental Assessment before the Witness gallery on Mount Sylvest]]. Construct collapsed mid-trial; candidate collapsed in public disgrace.",
      "Status: [[claim:b2-decoy-expel|Expelled from the Acatdemy]]. No robes issued. Official finding: insufficient discipline and hereditary instability.",
      "Last sighted descending toward the Lower City and the unlawful Forest Primeval."
     ],
     "note": "Guild Registrar’s clean verdict—zero mention of the Archmage’s interference at the Witness table."
    },
    "fvStray": {
     "sealed": true,
     "telling": "fv",
     "bead": 2,
     "stream": "Timestream I · The Furbidden Voyd · Stray / P’taxx Reality"
    },
    "dpGuild": {
     "stream": "Timestream II · The Divergent Path · Guild Doctrine",
     "verdict": "Assessment: PASSED",
     "verdictClass": "verdict-pass",
     "body": [
      "Candidate Sory’n of Tol [[claim:b2-dp-pass|completed her elemental Assessment with distinction]]. Esteemed Archmage Orachys nodded once in approval before the Witness gallery.",
      "Status: Inducted into the Magical Guild of Voreath. Assigned immediately as Research Assistant to the Archmage under the State Security Act.",
      "Note: Routine atmospheric anomaly reported outside the Southwest Gate (‘The Event’). [[claim:b2-decoy-contained|Crown and Guild have matters fully contained]]."
     ],
     "note": "Guild Registrar’s official roll—written as though she never failed a single moment."
    },
    "dpStray": {
     "sealed": true,
     "telling": "dp",
     "bead": 1,
     "stream": "Timestream II · The Divergent Path · Stray / P’taxx Reality"
    }
   }
  ]
 },
 {
  "id": "b3",
  "code": "B3",
  "railName": "The Chronicles",
  "name": "The Chronicles · Cartography",
  "subtitle": "Three Floors Below · Faelspire & The Unmarked Scar",
  "desc": "Long oak map tables hold Chartru’el Duskyfur’s survey of Faelspire and the Guild’s official city chronicles—every district neatly indexed, and every dangerous place beyond the walls left unmarked.",
  "goalOpen": "Inspect Chartru’el’s map and click the unmarked Voyd anomaly beyond the Southwest Gate (bottom-left woods) to reach the B4 Crimson Wax Seal.",
  "goalDone": "The Warped Ashai wellspring is marked on the map. The crimson wax seal to B4: The Forbidden Stacks waits below.",
  "nextId": "b4",
  "nextCta": "Approach the Wax Seal to B4 · The Forbidden Stacks →",
  "spoilerFree": true,
  "artifacts": [
   {
    "id": "b3-faelspire-map",
    "tab": "Chartru’el’s Map of Faelspire",
    "badge": "Interactive Map",
    "badgeClass": "is-fracture",
    "kind": "map-room",
    "title": "The Royal City of Faelspire · Chronicle Survey",
    "pins": [
     {
      "id": "templu",
      "x": 38.8,
      "y": 18.2,
      "name": "Aard Voreath Templu",
      "stamp": "GUILD RECORD · RESTRICTED",
      "body": "The monumental amethyst ziggurat at the foot of Mount Sylvest, seat of the Magical Guild of Voreath. You are currently three floors beneath its ground-level training hall.",
      "ptaxx": "A palace of translucent purple stone built on top of everything the Guild couldn’t burn."
     },
     {
      "id": "tol",
      "x": 68.5,
      "y": 18,
      "name": "Ebon Heights · Tol Manor",
      "stamp": "PUBLIC CHRONICLE",
      "body": "The high ridge overlooking Faelspire, home to the ancient noble houses. Here stands Tol Manor, residence of Esteemed Archmage Orachys, P’halyn, and their daughters.",
      "ptaxx": "My brother keeps a windowless laboratory beneath the manor. Ask him sometime what number his tally counter is up to."
     },
     {
      "id": "palace",
      "x": 49,
      "y": 37.5,
      "name": "The Royal Palace",
      "stamp": "CROWN CHRONICLE",
      "body": "Heart of Faelspire, seat of King Catophilus Greytail and Queen M’areta. Surrounded by the Corpus and guarded by Alaric R’ast’s Royal Kiton.",
      "ptaxx": "The King wants a political victory against Irlandia and a fresh goblet of Antidivinian wine. He has no idea what he signed under the Royal Writ."
     },
     {
      "id": "commerce",
      "x": 21.8,
      "y": 58.5,
      "name": "Lower Commerce · Ink & Alleys",
      "stamp": "CITY WATCH RECORD",
      "body": "Dense warren of markets, Barter Crossing, and Felixia Street hucksters. Guild patrols note persistent unlicensed pamphleting and untaxed bookshops.",
      "ptaxx": "My little shop is tucked three doors off the crossing. Smells of squid ink and bergamot. Stop by if you survive the stairs."
     },
     {
      "id": "forest",
      "x": 73.5,
      "y": 84.5,
      "name": "The Forest Primeval",
      "stamp": "GUILD WARNING · UNSANCTIONED",
      "body": "Untamed woodland wrapping Faelspire’s southern walls. Official decrees classify its inhabitants—the so-called Strays—as unlicensed heretics.",
      "ptaxx": "Three thousand years of survival in the trees, led by Mother Ertree. They kept the truth alive while the Guild rewrote the books."
     },
     {
      "id": "locus",
      "x": 10.5,
      "y": 90.2,
      "isLocus": true,
      "name": "The Warped Ashai · Wellspring Locus",
      "stamp": "UNMARKED ANOMALY · BEYOND SOUTHWEST GATE",
      "body": "Outside the Southwest Gate stands a bare rock outcropping crowned by a violently spiraled Ashai tree—scarred three thousand years ago where Denidrata Sol opened the first Voyd portal over a raw wellspring.",
      "ptaxx": "You found it. A bare rock, a twisted tree, and the Guild’s silence. Remember the shape of it. Below this floor sits the real contraband from both tellings—break the crimson wax seal when you’re ready to go down into B4."
     }
    ],
    "ptaxx": [
     "Chartru’el drew a lovely map—a touch pretentious, naturally—and the Guild stamped every civilized street inside the walls.",
     "Inspect the shadowed edge outside the Southwest Gate at the bottom-left of the map. Find the scar the Guild left off its chronicles."
    ]
   },
   {
    "id": "b3-locus",
    "tab": "Outcropping Survey · Southwest Gate",
    "badge": "Heat-Ink Clue",
    "kind": "dossier",
    "stamp": "SURVEYOR’S SCRAP · UNFILED",
    "ref": "Southwest Gate · Beyond the Western Wall",
    "title": "The Warped Ashai & the Unmarked Wellspring",
    "paragraphs": [
     "Beyond the Southwest Gate, where Faelspire’s lower-left wall meets the outer woods, stands a bare rock outcropping crowned by a single Ashai tree.",
     "Its trunk twists into a violent spiral—branches bent at sharp, unnatural angles. Three thousand years of raw wellspring energy bleeding through the Nyand have scarred the wood into the exact silhouette sketched by Denidrata Sol before the Great Severing.",
     "Ordinary Voreath borrows from nature. Whatever was worked beneath that tree does not borrow. It writes."
    ],
    "contraband": {
     "stamp": "STRAY / P’TAXX REALITY · THE LOCUS",
     "title": "Why Only That Spot Works",
     "paragraphs": [
      {
       "struck": "A single Ashai tree warped by natural wind and soil erosion.",
       "truth": "Not wind. Three thousand years of a raw wellspring bleeding through the Nyand—an antenna recording the exact spot where Sol tore the world open."
      },
      {
       "struck": "Unmarked beyond the Southwest Gate.",
       "truth": "Switch back to Chartru’el’s Map and click the dark anomaly pulsing in the bottom-left woods outside the Southwest Gate."
      }
     ]
    },
    "ptaxx": [
     "Go back to Chartru’el’s Map of Faelspire and click the dark anomaly pulsing outside the Southwest Gate at the bottom-left edge."
    ]
   }
  ]
 },
 {
  "id": "b4",
  "code": "B4",
  "railName": "Forbidden Stacks",
  "name": "The Forbidden Stacks",
  "subtitle": "Four Floors Below · Contraband, Reality Rewrites & Obsession",
  "nextId": "b5",
  "nextCta": "Descend to B5 · The Nekonomicon Chamber →",
  "spoilerFree": false,
  "sealed": true,
  "artifacts": [
   {
    "id": "b4-sol-sketch",
    "tab": "P’taxx’s Copy of Sol’s Sketch",
    "badge": "Interactive Fire Test",
    "badgeClass": "is-fracture",
    "kind": "sol-sketch",
    "telling": "fv"
   },
   {
    "id": "b4-tol-deed",
    "tab": "Tol Manor · Household Deed",
    "badge": "Reality Rewrite",
    "badgeClass": "is-fracture",
    "kind": "quadrant",
    "telling": "both"
   },
   {
    "id": "b4-orachys-counter",
    "tab": "Orachys’s Attempt Counter",
    "badge": "694,473 · Unlock B5",
    "kind": "counter",
    "telling": "fv"
   }
  ]
 },
 {
  "id": "b5",
  "code": "B5",
  "railName": "The Nekonomicon",
  "name": "The Nekonomicon Chamber",
  "subtitle": "Five Floors Underground · The Round Amethyst Room",
  "nextId": "b6",
  "nextCta": "Take the narrower stair to B6 · The Vault of the Archmages →",
  "spoilerFree": false,
  "sealed": true,
  "artifacts": [
   {
    "id": "b5-nekonomicon",
    "tab": "The Nekonomicon · Final Page",
    "badge": "Rift + Heat-Ink",
    "badgeClass": "is-fracture",
    "kind": "quadrant",
    "telling": "both"
   },
   {
    "id": "b5-first-era-secret",
    "tab": "Unreadable First Era Gathering",
    "badge": "Tunic Secret",
    "kind": "cipher-secret",
    "telling": "dp"
   }
  ]
 },
 {
  "id": "b6",
  "code": "B6",
  "railName": "The Vault",
  "name": "The Vault of the Archmages",
  "subtitle": "Six Floors Below · Guarded Fifteen/Nine · The Unwritten Axis",
  "nextId": null,
  "nextCta": null,
  "spoilerFree": false,
  "sealed": true,
  "artifacts": [
   {
    "id": "b6-vault",
    "tab": "Denidrata Sol’s Diary & The Loom",
    "badge": "The Climax",
    "badgeClass": "is-fracture",
    "kind": "vault-loom",
    "telling": "fv"
   },
   {
    "id": "b6-severing",
    "tab": "The Edge of the Web",
    "badge": "The Furbidden Voyd",
    "badgeClass": "is-fracture",
    "kind": "severing-web",
    "telling": "fv"
   }
  ]
 }
];
export const REDACTIONS = {
 "sol-name": {
  "id": "sol-name",
  "label": "Struck Name",
  "prompt": "Who was the last Archmage of the First Era—erased from the Vulgate Decree, yet still marked in First Era claws on the Ziggurat Survey?",
  "unlocksFloor": "b1"
 },
 "ptaxx-name": {
  "id": "ptaxx-name",
  "label": "Struck Brother",
  "prompt": "Name the Archmage’s declaimed brother who runs the Lower City bookshop (check M’okto Spottedlegs’s memo).",
  "unlocksFloor": null
 },
 "common-spark": {
  "id": "common-spark",
  "label": "Struck Heresy",
  "prompt": "What forbidden doctrine did P’taxx preach—the truth that every cat is born magical?",
  "unlocksFloor": "b2"
 }
};
export const CONTRADICTIONS = [
 {
  "id": "f1-case-severing",
  "floor": "f1",
  "title": "The Great Severing Lie",
  "hint": "Link the Vulgate’s blame of common cats against the proof of where the blast actually began (use the Heat-Ink flame or the Ziggurat Survey)."
 },
 {
  "id": "b1-case-heresy",
  "floor": "b1",
  "title": "The Unwoven Brother",
  "hint": "Link the Guild’s official charge on the House of Tol roll with the forbidden truth about every cat in Nyandor (Heat-Ink or M’okto’s Memo)."
 },
 {
  "id": "b1-case-mokto",
  "floor": "b1",
  "title": "Why M’okto Scrubbed the Primers",
  "hint": "On M’okto’s Private Memo, link his purge order on the Guild surface with the real reason burning underneath in Heat-Ink."
 },
 {
  "id": "b2-case-verdict",
  "floor": "b2",
  "title": "Same Afternoon, Opposite Verdicts",
  "hint": "Tear the Voyd Rift between Book I (blue) and Book II (copper) to link Sory’n’s Failed roll against her Passed roll."
 },
 {
  "id": "b2-case-hand",
  "floor": "b2",
  "title": "A case in the heat-ink",
  "hint": "Its evidence is written in a telling you have not proven yet.",
  "sealedTelling": "fv",
  "bead": 2
 }
];
export const CASE_COUNT = 8;
export const CLAIM_LABELS = {
 "f1-blame": "Vulgate: Common cats caused the Severing",
 "f1-decoy-leoran": "Vulgate: Leoran withdrew the spark",
 "f1-blast-heat": "Heat-Ink: Corruption began at the Ziggurat’s peak",
 "f1-blast-survey": "Survey: Outward blast shear at the Ziggurat’s peak",
 "f1-decoy-war": "Heat-Ink: Armed King Registus’s war",
 "b1-decoy-phalyn": "Tol Roll: Paired to P’halyn of Eastclaw",
 "b1-guild-charge": "Tol Roll: Unlawful heresy & instability",
 "b1-truth-spark": "Heat-Ink: Every cat carries the Common Spark",
 "b1-decoy-shop": "Memo: Lower City squid-ink bookshop",
 "b1-memo-spark": "Memo: Every feline born with the Common Spark",
 "b1-purge": "Memo: Purge Initiate primers of wellsprings",
 "b1-matches": "Heat-Ink: Hiding the matches from Orachys",
 "b2-fv-fail": "Book I (Guild): Sory’n FAILED Assessment",
 "b2-decoy-expel": "Book I (Guild): Expelled from Acatdemy",
 "b2-dp-pass": "Book II (Guild): Sory’n PASSED with distinction",
 "b2-decoy-contained": "Book II (Guild): Crown & Guild have it contained"
};
