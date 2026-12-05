/**
 * How a parallel looks, guessed from its name: a color (or two) and a finish. Manufacturers name
 * parallels "<color> <finish>" ("Gold Refractor", "Red Holo Foil", "Black & Blue"), so a keyword
 * match covers almost every row in the catalog. It drives the illustrated swatches on the rarity
 * guide and in parallel tables; real example photos replace them where we have one.
 *
 * Pure data, no server imports, so client pages can use it too.
 */

export type Finish =
  | "paper"
  | "chrome"
  | "refractor"
  | "foil"
  | "holo"
  | "rainbow"
  | "foilboard"
  | "xfractor"
  | "wave"
  | "geometric"
  | "lava"
  | "sandglitter"
  | "diamante"
  | "sapphire"
  | "superfractor"
  | "prism"
  | "raywave"
  | "pulsar"
  | "mercury"
  | "crackle"
  | "camo"
  | "wood"
  | "canvas"
  | "leather"
  | "plates"
  | "pattern";

export type Look = { finish: Finish; color: string; color2?: string };

export type FinishInfo = { label: string; description: string; examples: string[] };

/** One entry per finish, in the order the guide shows them. */
export const FINISHES: Record<Finish, FinishInfo> = {
  paper: {
    label: "Paper (color border)",
    description:
      "Flagship-style paper cards. The parallel changes the border or a design element to a solid color; the surface stays matte or glossy, no shine.",
    examples: ["Gold", "Black", "Pink", "Turquoise"],
  },
  chrome: {
    label: "Chrome base",
    description:
      "Chrome products print on a mirror-like metallic stock. The base card already has a polished sheen, but it does not throw rainbows like a refractor.",
    examples: ["Base (Topps Chrome)"],
  },
  refractor: {
    label: "Refractor",
    description:
      "The classic chrome parallel. A clear coating splits light into a rainbow that slides across the card as you tilt it. Colored refractors tint the coating and the border.",
    examples: ["Refractor", "Gold Refractor", "Purple Refractor"],
  },
  foil: {
    label: "Foil",
    description:
      "A metallic foil layer stamped onto paper cards, usually on the border or name plate. It reflects like metal, not like a rainbow.",
    examples: ["Gold Foil", "Rose Gold Foil", "Black Foil"],
  },
  holo: {
    label: "Holo foil",
    description: "Holographic foil with a fine sparkle pattern that shifts color under light, tinted with the parallel color.",
    examples: ["Holo Foil", "Blue Holo Foil", "Gold Holo Foil"],
  },
  rainbow: {
    label: "Rainbow foil",
    description: "Foil with diagonal bands of rainbow color across the whole front, often with a colored border on top.",
    examples: ["Rainbow Foil", "Gold Rainbow Foil", "Union Jack Rainbow Foil"],
  },
  foilboard: {
    label: "Foilboard",
    description:
      "The card is printed on foil board, so the entire front (photo included) is metallic. Gold Rainbow Foilboard is a common flagship 1/1.",
    examples: ["Topps Foilboard", "Rainbow Foilboard", "Gold Rainbow Foilboard"],
  },
  xfractor: {
    label: "X-Fractor",
    description: "A refractor with a crosshatched grid of small squares or Xs pressed into the surface.",
    examples: ["X-Fractor", "Lime Green X-Fractor", "Hot Pink X-Fractor"],
  },
  wave: {
    label: "Wave",
    description: "A refractor with rippling wave lines across the card, like water.",
    examples: ["Blue Wave Refractor", "Red Wave", "Gold Wave Refractor"],
  },
  geometric: {
    label: "Geometric",
    description: "A refractor or foil with a repeating pattern of triangles or facets.",
    examples: ["Geometric Refractor", "Black Geometric", "Tie Dye Geometric"],
  },
  lava: {
    label: "Lava",
    description: "Blobby, flowing lava-lamp shapes in the refractor layer.",
    examples: ["Gold Lava Refractor", "Red Lava Refractor"],
  },
  sandglitter: {
    label: "Sandglitter",
    description: "A fine glitter texture, like sand, across the border or the whole front.",
    examples: ["Sandglitter", "Gold Sandglitter", "Red Sandglitter"],
  },
  diamante: {
    label: "Diamante",
    description: "A pattern of small diamond facets that sparkle as you tilt the card.",
    examples: ["Diamante Foil", "Gold Diamante", "Pink Diamante Foil"],
  },
  sapphire: {
    label: "Sapphire",
    description:
      "Topps Chrome Sapphire: deep blue chrome stock with a jewel-like shine. Colored Sapphire parallels swap the blue for the parallel color.",
    examples: ["Gold Sapphire", "Orange Sapphire", "Padparadscha Sapphire"],
  },
  superfractor: {
    label: "SuperFractor",
    description: "The gold swirl refractor that is always a 1/1. Each card in the checklist has exactly one.",
    examples: ["SuperFractor"],
  },
  prism: {
    label: "Prism",
    description: "Refractor broken into wedges of color that fan out like a prism.",
    examples: ["Prism Refractor", "FrozenFractor"],
  },
  raywave: {
    label: "RayWave",
    description: "Light rays burst out from behind the player.",
    examples: ["RayWave", "RayWave Refractor", "Neon Burst Refractor"],
  },
  pulsar: {
    label: "Pulsar",
    description: "Concentric rings pulse out from the center of the card.",
    examples: ["Pulsar", "Pulsar Refractor", "Neon Pulse Refractor"],
  },
  mercury: {
    label: "Molten Mercury",
    description: "Silver, liquid-metal swirls across the chrome.",
    examples: ["Molten Mercury", "Molten Mercury Refractor"],
  },
  crackle: {
    label: "Crackle",
    description: "Foil with a cracked-ice pattern of shards.",
    examples: ["Silver Crackle"],
  },
  camo: {
    label: "Camo",
    description: "A camouflage print on the border or background.",
    examples: ["Camo"],
  },
  wood: {
    label: "Wood",
    description: "A wood-grain border, usually as a nod to a retro design.",
    examples: ["Wood"],
  },
  canvas: {
    label: "Canvas",
    description: "A textured, painted-canvas finish that looks like a print on cloth.",
    examples: ["Canvas"],
  },
  leather: {
    label: "Football / leather",
    description: "A pebbled football-leather texture, sometimes with laces, in the parallel color.",
    examples: ["Football", "Football Leather Gold", "Football Red"],
  },
  plates: {
    label: "Printing plates",
    description:
      "The actual metal plates used to print the card, one each in black, cyan, magenta and yellow. Four 1/1s per card.",
    examples: ["Printing Plates (Black/Cyan/Magenta/Yellow)"],
  },
  pattern: {
    label: "Themed pattern",
    description:
      "Set-specific designs with their own artwork: flags, holidays, logos, landmarks. Ask a seller for a photo if you are not sure what one looks like.",
    examples: ["Independence Day", "Big Ben", "Crown Jewels", "LogoFractor"],
  },
};

/** Named parallel colors. Longest names first so "light blue" wins over "blue". */
const COLORS: [string, string][] = [
  ["padparadscha", "#f38a6b"],
  ["platinum blue", "#8fb3d9"],
  ["night vision", "#3f7d3a"],
  ["club reserve", "#1f4d3a"],
  ["light blue", "#7cc4ec"],
  ["lime green", "#9be22d"],
  ["hot pink", "#ff3fa4"],
  ["rose gold", "#e6a596"],
  ["turquoise", "#22c3b6"],
  ["lavender", "#b9a3e3"],
  ["bronze", "#b0773c"],
  ["indigo", "#4b3fb0"],
  ["purple", "#8a3fd1"],
  ["orange", "#f47a1f"],
  ["yellow", "#f5d300"],
  ["silver", "#c7ccd3"],
  ["green", "#1f9d4a"],
  ["black", "#141414"],
  ["white", "#f4f4f2"],
  ["aqua", "#2cc7e0"],
  ["teal", "#138a8a"],
  ["gold", "#d4a62a"],
  ["pink", "#f472b6"],
  ["gray", "#8b8f96"],
  ["grey", "#8b8f96"],
  ["blue", "#2563eb"],
  ["red", "#dc2626"],
];

/** Keyword → finish, checked in order. */
const FINISH_WORDS: [RegExp, Finish][] = [
  [/printing plate/i, "plates"],
  [/superfractor/i, "superfractor"],
  [/foilboard/i, "foilboard"],
  [/x-?fractor/i, "xfractor"],
  [/sapphire/i, "sapphire"],
  [/rainbow/i, "rainbow"],
  [/holo/i, "holo"],
  [/diamante/i, "diamante"],
  [/sandglitter/i, "sandglitter"],
  [/geometric/i, "geometric"],
  [/lava/i, "lava"],
  [/raywave|burst/i, "raywave"],
  [/wave/i, "wave"],
  [/pulsar|pulse/i, "pulsar"],
  [/mercury/i, "mercury"],
  [/prism|frozenfractor/i, "prism"],
  [/crackle/i, "crackle"],
  [/camo/i, "camo"],
  [/wood/i, "wood"],
  [/canvas/i, "canvas"],
  [/football|leather/i, "leather"],
  [/union jack|independence|tudor|crown jewels|big ben|logofractor|donuts|touchdown|victory|storm|first card|tip off|red white and blue|&/i, "pattern"],
  [/foilfractor|foil/i, "foil"],
  [/refractor|fractor/i, "refractor"],
];

/** Default color per finish when the name has none ("Refractor", "Holo Foil"). */
const FINISH_COLOR: Partial<Record<Finish, string>> = {
  refractor: "#c7ccd3",
  holo: "#c7ccd3",
  rainbow: "#c7ccd3",
  foilboard: "#c7ccd3",
  xfractor: "#c7ccd3",
  diamante: "#c7ccd3",
  sandglitter: "#c7ccd3",
  geometric: "#c7ccd3",
  superfractor: "#d4a62a",
  sapphire: "#1d4ed8",
  mercury: "#c7ccd3",
  crackle: "#c7ccd3",
  camo: "#5b6b3a",
  wood: "#8a5a2b",
  canvas: "#e8dcc2",
  leather: "#7a4a24",
  plates: "#2cc7e0",
  prism: "#c7ccd3",
  raywave: "#c7ccd3",
  pulsar: "#c7ccd3",
  foil: "#c7ccd3",
  chrome: "#c7ccd3",
  pattern: "#6b7280",
};

function colorsIn(name: string): string[] {
  const lower = name.toLowerCase();
  const found: { at: number; hex: string }[] = [];
  let rest = lower;
  for (const [word, hex] of COLORS) {
    const at = rest.indexOf(word);
    if (at >= 0) {
      found.push({ at, hex });
      rest = rest.slice(0, at) + " ".repeat(word.length) + rest.slice(at + word.length);
    }
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.hex);
}

/**
 * The look of a parallel. `chrome` tells a plain colored parallel ("Gold") in a chrome set apart
 * from the same name on a paper set: in chrome products every color parallel is a refractor.
 */
export function parallelLook(name: string, opts: { chrome?: boolean } = {}): Look {
  const special: Record<string, Look> = {
    "night vision": { finish: "paper", color: "#3f7d3a", color2: "#0c1f0b" },
    "club reserve": { finish: "foil", color: "#1f4d3a", color2: "#d4a62a" },
    "gold metal frame": { finish: "foil", color: "#d4a62a" },
    "topps foil pattern": { finish: "foil", color: "#c7ccd3" },
    "red white and blue refractor": { finish: "pattern", color: "#dc2626", color2: "#2563eb" },
    "independence day": { finish: "pattern", color: "#dc2626", color2: "#2563eb" },
  };
  const key = name.toLowerCase().trim();
  if (special[key]) return special[key];

  let finish: Finish | undefined = FINISH_WORDS.find(([re]) => re.test(name))?.[1];
  const [color, color2] = colorsIn(name);
  if (!finish) finish = opts.chrome ? "refractor" : "paper";
  return { finish, color: color ?? FINISH_COLOR[finish] ?? "#c7ccd3", ...(color2 ? { color2 } : {}) };
}

/** Base cards: chrome stock for Chrome/Sapphire sets, white paper otherwise. */
export function baseLook(setName: string): Look {
  if (/sapphire/i.test(setName)) return { finish: "sapphire", color: "#1d4ed8" };
  if (/chrome/i.test(setName)) return { finish: "chrome", color: "#c7ccd3" };
  return { finish: "paper", color: "#f4f4f2" };
}

export const isChromeSet = (setName: string) => /chrome|sapphire/i.test(setName);
