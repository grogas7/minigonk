/** Along X, Y and Z. */
export type Point = readonly [x: number, y: number, z: number];

/** A solid with flat faces, which is one part of a larger shape. */
export type ShapePart = {
  /** Tubes and cones stand upright. A rock is a ball with fewer faces, and a gem has eight. */
  readonly form: 'box' | 'ball' | 'rock' | 'gem' | 'cone' | 'tube' | 'ring';
  readonly size: Point; // Units.
  /** Of its middle. Defaults to the origin. */
  readonly at?: Point; // Units.
  readonly turn?: Point; // Euler angles in radians.
  readonly color: number;
  /** Shines by itself instead of being lit. */
  readonly glows?: boolean;
  /** Width of the upper end of a tube, as a share of the lower one. Defaults to 1. */
  readonly taper?: number;
  /** Of tubes, cones and rings, around their axis. Defaults to 7. */
  readonly sides?: number;
};

const BARK = 0x4d3b33;
const DEAD_BARK = 0x4b4450;
const CACTUS_GREEN = 0x5c8f45;
const CACTUS_SHADE = 0x4a7a3c;
const PALM_LEAF = 0x5f9a48;
const BONE = 0xe6dcc2;
const GRAVESTONE = 0x8b8d98;
const GRAVESTONE_SHADE = 0x6d6f7c;
const PUMPKIN = 0xd9772a;
const CANDLE = 0xffb52e;
const GLOWCAP = 0x55e0d0;

/** Standing on the ground, with arms on both sides. */
export const CACTUS_PROP: readonly ShapePart[] = [
  { form: 'tube', size: [0.7, 2.6, 0.7], at: [0, 1.3, 0], color: CACTUS_GREEN, taper: 0.86 },
  { form: 'ball', size: [0.62, 0.5, 0.62], at: [0, 2.6, 0], color: CACTUS_GREEN },
  { form: 'tube', size: [0.36, 0.7, 0.36], at: [0.5, 1.25, 0], turn: [0, 0, -1.4], color: CACTUS_SHADE },
  { form: 'tube', size: [0.38, 0.9, 0.38], at: [0.86, 1.75, 0], color: CACTUS_SHADE, taper: 0.8 },
  { form: 'tube', size: [0.32, 0.6, 0.32], at: [-0.46, 1.65, 0], turn: [0, 0, 1.4], color: CACTUS_SHADE },
  { form: 'tube', size: [0.34, 0.7, 0.34], at: [-0.74, 2.05, 0], color: CACTUS_SHADE, taper: 0.8 },
  { form: 'gem', size: [0.26, 0.2, 0.26], at: [0.05, 2.9, 0], color: 0xff7fa8 },
];

function palmLeaf(angle: number, droop: number): ShapePart {
  const reach = 0.85;
  return {
    form: 'cone',
    size: [0.62, 1.9, 0.1],
    at: [Math.sin(angle) * reach, 3.85 - droop * 0.55, Math.cos(angle) * reach],
    // Points away from the trunk, and hangs down at its end.
    turn: [Math.PI / 2 + droop, angle, 0],
    color: PALM_LEAF,
    sides: 4,
  };
}

/** A bent trunk below a crown of leaves. */
export const PALM: readonly ShapePart[] = [
  { form: 'tube', size: [0.44, 1.4, 0.44], at: [-0.16, 0.65, 0], turn: [0, 0, -0.16], color: 0x8a6a44, taper: 0.82 },
  { form: 'tube', size: [0.36, 1.4, 0.36], at: [-0.02, 1.95, 0], turn: [0, 0, -0.06], color: 0x7d5f3d, taper: 0.86 },
  { form: 'tube', size: [0.31, 1.3, 0.31], at: [0.02, 3.2, 0], color: 0x8a6a44, taper: 0.85 },
  ...[0, 1, 2, 3, 4, 5, 6].map((i) => palmLeaf((i / 7) * Math.PI * 2, 0.3 + (i % 2) * 0.25)),
  { form: 'ball', size: [0.26, 0.26, 0.26], at: [0.16, 3.72, 0.12], color: 0x5a3a22 },
  { form: 'ball', size: [0.26, 0.26, 0.26], at: [-0.14, 3.7, -0.1], color: 0x5a3a22 },
];

/** What the sand has left of a large animal. */
export const BONES: readonly ShapePart[] = [
  { form: 'rock', size: [0.62, 0.5, 0.72], at: [0.75, 0.24, 0.1], turn: [0.1, 0.5, 0.1], color: BONE },
  { form: 'box', size: [0.3, 0.16, 0.4], at: [0.92, 0.12, 0.42], turn: [0, 0.5, 0], color: BONE },
  ...[0, 1, 2, 3].map(
    (i): ShapePart => ({
      form: 'ring',
      size: [0.86 - i * 0.12, 0.86 - i * 0.12, 0.6],
      at: [-0.1 - i * 0.34, 0.08, 0],
      turn: [0, Math.PI / 2, 0],
      color: BONE,
    }),
  ),
  { form: 'tube', size: [0.1, 1.7, 0.1], at: [-0.35, 0.48, 0], turn: [0, 0, 1.5], color: BONE, taper: 0.7 },
];

type Branch = {
  readonly at: Point;
  readonly turn: Point;
  readonly length: number;
  readonly width: number;
};

const DEAD_BRANCHES: readonly Branch[] = [
  { at: [0.42, 2.35, 0.05], turn: [0.1, 0, -0.95], length: 1.25, width: 0.17 },
  { at: [-0.46, 2.62, -0.08], turn: [-0.15, 0, 0.85], length: 1.3, width: 0.17 },
  { at: [0.05, 2.75, 0.42], turn: [0.85, 0, 0.1], length: 1.1, width: 0.15 },
  { at: [0.96, 2.98, 0.12], turn: [0.2, 0, -0.25], length: 0.85, width: 0.1 },
  { at: [-0.98, 3.35, -0.14], turn: [-0.1, 0, 0.3], length: 0.9, width: 0.1 },
  { at: [-0.05, 3.25, -0.36], turn: [-0.8, 0, 0], length: 0.9, width: 0.12 },
];

export const DEAD_TREE: readonly ShapePart[] = [
  { form: 'tube', size: [0.62, 1.7, 0.62], at: [0, 0.8, 0], turn: [0, 0, 0.05], color: DEAD_BARK, taper: 0.62 },
  { form: 'tube', size: [0.38, 1.7, 0.38], at: [-0.04, 2.35, 0], turn: [0.05, 0, -0.08], color: DEAD_BARK, taper: 0.55 },
  ...DEAD_BRANCHES.map(
    ({ at, turn, length, width }): ShapePart => ({
      form: 'cone',
      size: [width, length, width],
      at,
      turn,
      color: BARK,
      sides: 5,
    }),
  ),
  // The roots.
  { form: 'cone', size: [0.3, 0.9, 0.24], at: [0.36, 0.1, 0.12], turn: [0.3, 0, -1.25], color: DEAD_BARK, sides: 5 },
  { form: 'cone', size: [0.3, 0.9, 0.24], at: [-0.32, 0.1, 0.2], turn: [0.5, 0, 1.25], color: DEAD_BARK, sides: 5 },
  { form: 'cone', size: [0.26, 0.8, 0.24], at: [0, 0.1, -0.36], turn: [-1.25, 0, 0], color: DEAD_BARK, sides: 5 },
];

/** Leans back a little, with an inscription on its front, toward +Z. */
export const TOMBSTONE: readonly ShapePart[] = [
  { form: 'box', size: [1.05, 0.22, 0.52], at: [0, 0.1, 0], color: GRAVESTONE_SHADE },
  { form: 'box', size: [0.82, 0.86, 0.24], at: [0, 0.62, 0], turn: [-0.06, 0, 0.03], color: GRAVESTONE },
  { form: 'tube', size: [0.82, 0.24, 0.82], at: [0.01, 1.05, -0.03], turn: [Math.PI / 2 - 0.06, 0, 0.03], color: GRAVESTONE, sides: 12 },
  { form: 'box', size: [0.46, 0.06, 0.04], at: [0, 0.98, 0.11], color: GRAVESTONE_SHADE },
  { form: 'box', size: [0.56, 0.05, 0.04], at: [0, 0.8, 0.12], color: GRAVESTONE_SHADE },
  { form: 'box', size: [0.38, 0.05, 0.04], at: [0, 0.64, 0.13], color: GRAVESTONE_SHADE },
];

export const GRAVE_CROSS: readonly ShapePart[] = [
  { form: 'box', size: [0.72, 0.2, 0.5], at: [0, 0.09, 0], color: GRAVESTONE_SHADE },
  { form: 'box', size: [0.22, 1.4, 0.2], at: [0, 0.8, 0], turn: [0, 0, 0.07], color: GRAVESTONE },
  { form: 'box', size: [0.86, 0.21, 0.19], at: [-0.03, 1.08, 0], turn: [0, 0, 0.07], color: GRAVESTONE },
];

/** With a candle inside. The face looks toward +Z. */
export const PUMPKIN_LANTERN: readonly ShapePart[] = [
  { form: 'ball', size: [0.72, 0.58, 0.68], at: [0, 0.27, 0], color: PUMPKIN },
  { form: 'ball', size: [0.42, 0.6, 0.72], at: [0, 0.27, 0.02], color: 0xc4631f },
  { form: 'tube', size: [0.1, 0.2, 0.1], at: [0.02, 0.62, 0], turn: [0, 0, -0.3], color: 0x4a5a32, taper: 0.6 },
  { form: 'cone', size: [0.13, 0.13, 0.08], at: [-0.13, 0.34, 0.34], color: CANDLE, glows: true, sides: 3 },
  { form: 'cone', size: [0.13, 0.13, 0.08], at: [0.13, 0.34, 0.34], color: CANDLE, glows: true, sides: 3 },
  { form: 'box', size: [0.32, 0.07, 0.08], at: [0, 0.18, 0.34], color: CANDLE, glows: true },
];

/** Small mushrooms that shine in the dark. */
export const GLOWCAPS: readonly ShapePart[] = [
  { form: 'tube', size: [0.08, 0.3, 0.08], at: [0, 0.14, 0], color: 0xcfd6dc },
  { form: 'cone', size: [0.32, 0.18, 0.32], at: [0, 0.34, 0], color: GLOWCAP, glows: true },
  { form: 'tube', size: [0.06, 0.18, 0.06], at: [0.2, 0.08, 0.08], color: 0xcfd6dc },
  { form: 'cone', size: [0.22, 0.13, 0.22], at: [0.2, 0.21, 0.08], color: GLOWCAP, glows: true },
];

// Tokens of the structures in `structures.ts`, drawn like the characters.

const GOLD = 0xffc21f;
const GOLD_SHADE = 0xd9930f;
const IRON = 0x6d7787;
const IRON_SHADE = 0x4a5260;

/** Glow in the face of a moai, which `entities/structureBuilders` builds around them. */
export const MOAI_EYES: readonly ShapePart[] = [
  { form: 'box', size: [0.34, 0.16, 0.1], at: [-0.4, 2.62, 0.62], color: 0x5fe6ff, glows: true },
  { form: 'box', size: [0.34, 0.16, 0.1], at: [0.4, 2.62, 0.62], color: 0x5fe6ff, glows: true },
];

function keyShape(metal: number, shade: number, gem: number): readonly ShapePart[] {
  return [
    { form: 'ring', size: [0.62, 0.62, 1.4], at: [0, 0.42, 0], color: metal, sides: 6 },
    { form: 'gem', size: [0.24, 0.24, 0.24], at: [0, 0.42, 0], color: gem, glows: true },
    { form: 'tube', size: [0.13, 0.86, 0.13], at: [0, -0.24, 0], color: metal, sides: 6 },
    { form: 'box', size: [0.24, 0.1, 0.1], at: [0.14, -0.58, 0], color: shade },
    { form: 'box', size: [0.18, 0.1, 0.1], at: [0.12, -0.38, 0], color: shade },
  ];
}

export const GOLDEN_KEY = keyShape(GOLD, GOLD_SHADE, 0xff5a4a);
export const GRAVE_KEY = keyShape(0xaab4c8, 0x7d879c, 0x5f8cff);

/** Around the prisoner, on the floor of the cage. */
export const CAGE_BARS: readonly ShapePart[] = [
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i): ShapePart => {
    const angle = (i / 10) * Math.PI * 2;
    return {
      form: 'tube',
      size: [0.12, 2.6, 0.12],
      at: [Math.sin(angle) * 1.25, 1.3, Math.cos(angle) * 1.25],
      color: IRON,
      sides: 5,
    };
  }),
  { form: 'tube', size: [2.75, 0.16, 2.75], at: [0, 2.62, 0], color: IRON_SHADE, sides: 10 },
  { form: 'cone', size: [2.4, 0.7, 2.4], at: [0, 3.02, 0], color: IRON_SHADE, sides: 10 },
  { form: 'ring', size: [2.72, 2.72, 1.4], at: [0, 0.1, 0], turn: [Math.PI / 2, 0, 0], color: IRON_SHADE },
  { form: 'ring', size: [2.72, 2.72, 1.4], at: [0, 1.35, 0], turn: [Math.PI / 2, 0, 0], color: IRON_SHADE },
  { form: 'box', size: [0.44, 0.44, 0.2], at: [0, 1.3, 1.34], color: GOLD },
  { form: 'ring', size: [0.34, 0.34, 0.9], at: [0, 1.6, 1.34], color: GOLD_SHADE, sides: 5 },
  { form: 'box', size: [0.08, 0.16, 0.06], at: [0, 1.28, 1.45], color: 0x1a1420 },
];

/** Not quite like the other bushes: something is looking out of it. */
export const SUSPICIOUS_BUSH: readonly ShapePart[] = [
  { form: 'ball', size: [1.5, 1.1, 1.4], at: [0, 0.5, 0], color: 0x4f8a35 },
  { form: 'ball', size: [1, 0.9, 1], at: [0.62, 0.42, 0.12], color: 0x5fa03f },
  { form: 'ball', size: [1, 0.85, 1], at: [-0.6, 0.4, -0.1], color: 0x44792e },
  { form: 'ball', size: [0.9, 0.8, 0.9], at: [0.1, 0.42, -0.5], color: 0x5fa03f },
  { form: 'ball', size: [0.9, 0.7, 0.8], at: [-0.1, 0.95, 0], color: 0x66ab45 },
  { form: 'ball', size: [0.2, 0.2, 0.2], at: [0.55, 0.85, 0.35], color: 0xe0384a },
  { form: 'ball', size: [0.18, 0.18, 0.18], at: [-0.72, 0.72, 0.3], color: 0xe0384a },
  { form: 'ball', size: [0.18, 0.18, 0.18], at: [0.12, 1.26, 0.2], color: 0xe0384a },
  { form: 'ball', size: [0.6, 0.26, 0.2], at: [0, 0.62, 0.66], color: 0x16200f },
  { form: 'ball', size: [0.15, 0.18, 0.1], at: [-0.13, 0.63, 0.76], color: 0xffe14a, glows: true },
  { form: 'ball', size: [0.15, 0.18, 0.1], at: [0.13, 0.63, 0.76], color: 0xffe14a, glows: true },
];

export const CRYSTAL: readonly ShapePart[] = [
  { form: 'gem', size: [0.62, 1.25, 0.62], color: 0xffd24a, glows: true },
  { form: 'gem', size: [0.26, 0.5, 0.26], at: [0.5, -0.1, 0.1], color: 0xffe89a, glows: true },
  { form: 'gem', size: [0.22, 0.42, 0.22], at: [-0.46, 0.12, -0.1], color: 0xffe89a, glows: true },
];

/** The surface of the oasis. */
export const WATER: readonly ShapePart[] = [
  { form: 'tube', size: [7.4, 0.08, 6.6], color: 0x3fb4d8, sides: 14 },
  { form: 'tube', size: [5.4, 0.1, 4.8], at: [0.2, 0.01, 0.1], color: 0x63cfe8, sides: 12 },
  { form: 'tube', size: [2.6, 0.12, 2.2], at: [-0.5, 0.01, -0.3], color: 0x9be6f4, sides: 10 },
];

/** Blue, unlike the chests with items. Its lock faces +Z. */
export const WEAPON_CHEST: readonly ShapePart[] = [
  { form: 'box', size: [1.7, 0.62, 1], at: [0, 0.31, 0], color: 0x2d5fa8 },
  { form: 'tube', size: [1, 1.7, 1], at: [0, 0.62, 0], turn: [0, 0, Math.PI / 2], color: 0x3a74c4, sides: 8 },
  { form: 'box', size: [0.16, 0.66, 1.06], at: [-0.58, 0.32, 0], color: GOLD },
  { form: 'box', size: [0.16, 0.66, 1.06], at: [0.58, 0.32, 0], color: GOLD },
  { form: 'tube', size: [1.07, 0.16, 1.07], at: [-0.58, 0.62, 0], turn: [0, 0, Math.PI / 2], color: GOLD, sides: 8 },
  { form: 'tube', size: [1.07, 0.16, 1.07], at: [0.58, 0.62, 0], turn: [0, 0, Math.PI / 2], color: GOLD, sides: 8 },
  { form: 'box', size: [0.34, 0.36, 0.14], at: [0, 0.56, 0.52], color: GOLD },
  { form: 'gem', size: [0.2, 0.2, 0.14], at: [0, 0.56, 0.62], color: 0x6cd0ff, glows: true },
];

export const STORM_ORB: readonly ShapePart[] = [
  { form: 'ball', size: [0.7, 0.7, 0.7], color: 0xffb84d, glows: true },
  { form: 'ring', size: [1.25, 1.25, 1], turn: [1.2, 0.3, 0], color: 0xc98a3a },
  { form: 'ring', size: [1.45, 1.45, 1], turn: [0.4, 1.1, 0], color: 0xe0a85a },
];

export const CRYPT_FLAME: readonly ShapePart[] = [
  { form: 'cone', size: [0.5, 1, 0.5], at: [0, 0.2, 0], color: 0x5f8cff, glows: true, sides: 6 },
  { form: 'ball', size: [0.52, 0.5, 0.52], at: [0, -0.28, 0], color: 0x5f8cff, glows: true },
  { form: 'cone', size: [0.24, 0.6, 0.24], at: [0, 0.02, 0.08], color: 0xcfe0ff, glows: true, sides: 6 },
];

/** One unit wide around its middle. */
export const BOULDER_SHAPE: readonly ShapePart[] = [
  { form: 'rock', size: [1, 0.92, 0.96], color: 0x7f8489 },
  { form: 'rock', size: [0.62, 0.6, 0.6], at: [0.26, 0.2, 0.16], turn: [0.6, 0.4, 0], color: 0x676c72 },
  { form: 'rock', size: [0.56, 0.5, 0.6], at: [-0.28, -0.16, -0.14], turn: [0.2, 0.9, 0.5], color: 0x8f9499 },
];

const OVEN = 0xc9ced2;
const OVEN_DARK = 0x2a2f36;

/** Stands on a table, with its door toward +Z. */
export const MICROWAVE: readonly ShapePart[] = [
  { form: 'box', size: [1.36, 0.76, 0.84], at: [0, 0.44, 0], color: OVEN },
  { form: 'box', size: [1.3, 0.05, 0.78], at: [0, 0.83, 0], color: 0xdfe3e6 },
  { form: 'box', size: [0.88, 0.62, 0.05], at: [-0.18, 0.44, 0.43], color: OVEN_DARK },
  { form: 'box', size: [0.05, 0.5, 0.08], at: [0.28, 0.44, 0.48], color: 0x8f979e },
  { form: 'box', size: [0.3, 0.62, 0.04], at: [0.48, 0.44, 0.43], color: 0x9aa3aa },
  // The clock, which is dark once the light has gone out, and the buttons.
  { form: 'box', size: [0.22, 0.12, 0.03], at: [0.48, 0.65, 0.45], color: OVEN_DARK },
  ...[0, 1, 2, 3, 4, 5].map(
    (i): ShapePart => ({
      form: 'box',
      size: [0.08, 0.08, 0.04],
      at: [0.43 + (i % 2) * 0.11, 0.48 - Math.floor(i / 2) * 0.12, 0.45],
      color: i === 5 ? 0xc9483c : 0x565f68,
    }),
  ),
  ...[-0.55, 0.55].flatMap((x) =>
    [-0.3, 0.3].map(
      (z): ShapePart => ({ form: 'box', size: [0.12, 0.08, 0.12], at: [x, 0.04, z], color: OVEN_DARK }),
    ),
  ),
];

/** What shines while it still works: the window with a plate behind it, and the clock. */
export const MICROWAVE_LIGHT: readonly ShapePart[] = [
  { form: 'box', size: [0.68, 0.42, 0.03], at: [-0.18, 0.44, 0.455], color: 0xffb347, glows: true },
  { form: 'box', size: [0.42, 0.05, 0.02], at: [-0.18, 0.32, 0.475], color: 0x7a4a1c },
  { form: 'box', size: [0.24, 0.13, 0.02], at: [-0.18, 0.41, 0.475], color: 0x5c3212 },
  { form: 'box', size: [0.18, 0.07, 0.02], at: [0.48, 0.65, 0.47], color: 0x58ffa0, glows: true },
];

// Weapons, as they are held and as they fly. While the player aims, X points ahead and Y up.

const STEEL = 0xb4bfca;
const STEEL_SHADE = 0x7d8996;
const WOOD = 0x8a5a34;
const WOOD_SHADE = 0x6b4326;
const BONE_LIGHT = 0xf1e8d2;

/** One unit tall around its middle. */
export const BONE_SHAPE: readonly ShapePart[] = [
  { form: 'tube', size: [0.17, 0.74, 0.17], color: BONE_LIGHT, sides: 6 },
  { form: 'ball', size: [0.25, 0.27, 0.22], at: [0.1, 0.38, 0], color: BONE_LIGHT },
  { form: 'ball', size: [0.25, 0.27, 0.22], at: [-0.1, 0.38, 0], color: 0xddd0b4 },
  { form: 'ball', size: [0.25, 0.27, 0.22], at: [0.1, -0.38, 0], color: 0xddd0b4 },
  { form: 'ball', size: [0.25, 0.27, 0.22], at: [-0.1, -0.38, 0], color: BONE_LIGHT },
];

/** One unit tall around its middle. */
export const FLASK_SHAPE: readonly ShapePart[] = [
  { form: 'ball', size: [0.72, 0.68, 0.72], at: [0, -0.16, 0], color: 0x7be04a, glows: true },
  { form: 'tube', size: [0.74, 0.14, 0.74], at: [0, -0.02, 0], color: 0xcfeccf, taper: 0.9, sides: 9 },
  { form: 'tube', size: [0.26, 0.34, 0.26], at: [0, 0.26, 0], color: 0xcfeccf, sides: 8 },
  { form: 'tube', size: [0.36, 0.08, 0.36], at: [0, 0.38, 0], color: 0xe4f6e4, sides: 8 },
  { form: 'tube', size: [0.22, 0.16, 0.22], at: [0, 0.46, 0], color: WOOD, sides: 6 },
];

export const REVOLVER_SHAPE: readonly ShapePart[] = [
  { form: 'box', size: [0.42, 0.18, 0.13], at: [0.08, 0.14, 0], color: STEEL_SHADE },
  { form: 'tube', size: [0.12, 0.56, 0.12], at: [0.5, 0.19, 0], turn: [0, 0, Math.PI / 2], color: STEEL, sides: 8 },
  { form: 'tube', size: [0.24, 0.24, 0.24], at: [0.16, 0.14, 0], turn: [0, 0, Math.PI / 2], color: STEEL, sides: 6 },
  { form: 'box', size: [0.15, 0.4, 0.14], at: [-0.12, -0.08, 0], turn: [0, 0, -0.32], color: WOOD },
  { form: 'box', size: [0.07, 0.13, 0.06], at: [-0.13, 0.28, 0], turn: [0, 0, 0.5], color: STEEL },
  { form: 'box', size: [0.05, 0.07, 0.04], at: [0.74, 0.28, 0], color: STEEL_SHADE },
  { form: 'ring', size: [0.18, 0.18, 0.6], at: [0.06, 0, 0], color: STEEL_SHADE, sides: 5 },
];

export const LIGHTNING_STAFF_SHAPE: readonly ShapePart[] = [
  { form: 'tube', size: [0.12, 1.5, 0.12], at: [0, 0.35, 0], color: WOOD_SHADE, sides: 6 },
  { form: 'tube', size: [0.2, 0.12, 0.2], at: [0, 1.06, 0], color: 0xffc21f, sides: 6 },
  { form: 'gem', size: [0.32, 0.5, 0.32], at: [0, 1.36, 0], color: 0x8fdcff, glows: true },
  { form: 'cone', size: [0.1, 0.46, 0.1], at: [0.2, 1.28, 0], turn: [0, 0, -0.35], color: 0xffc21f, sides: 4 },
  { form: 'cone', size: [0.1, 0.46, 0.1], at: [-0.2, 1.28, 0], turn: [0, 0, 0.35], color: 0xffc21f, sides: 4 },
];

export const FROST_WAND_SHAPE: readonly ShapePart[] = [
  { form: 'tube', size: [0.1, 0.8, 0.1], at: [0, 0.12, 0], color: 0x5f7ea8, sides: 6 },
  { form: 'tube', size: [0.18, 0.1, 0.18], at: [0, 0.5, 0], color: STEEL, sides: 6 },
  { form: 'gem', size: [0.26, 0.6, 0.26], at: [0, 0.82, 0], color: 0x9fe8ff, glows: true },
  { form: 'gem', size: [0.15, 0.36, 0.15], at: [0.15, 0.68, 0.04], turn: [0, 0, -0.6], color: 0xc8f2ff, glows: true },
  { form: 'gem', size: [0.15, 0.36, 0.15], at: [-0.14, 0.68, -0.05], turn: [0, 0, 0.6], color: 0xc8f2ff, glows: true },
];

/** Stands on the ground. */
export const MINE_SHAPE: readonly ShapePart[] = [
  { form: 'ball', size: [0.72, 0.42, 0.72], at: [0, 0.16, 0], color: 0x4a5160 },
  { form: 'tube', size: [0.78, 0.1, 0.78], at: [0, 0.12, 0], color: 0x343a47, sides: 10 },
  { form: 'tube', size: [0.26, 0.12, 0.26], at: [0, 0.38, 0], color: 0x343a47, sides: 8 },
  { form: 'ball', size: [0.2, 0.18, 0.2], at: [0, 0.45, 0], color: 0xff3a2a, glows: true },
  ...[0, 1, 2, 3, 4, 5].map((i): ShapePart => {
    const angle = (i / 6) * Math.PI * 2;
    return {
      form: 'cone',
      size: [0.11, 0.2, 0.11],
      at: [Math.sin(angle) * 0.38, 0.2, Math.cos(angle) * 0.38],
      turn: [Math.PI / 2 - 0.3, angle, 0],
      color: STEEL,
      sides: 5,
    };
  }),
];

export const TORNADO_ROD_SHAPE: readonly ShapePart[] = [
  { form: 'tube', size: [0.12, 1.2, 0.12], at: [0, 0.25, 0], color: WOOD_SHADE, sides: 6 },
  ...[0, 1, 2, 3].map(
    (i): ShapePart => ({
      form: 'ring',
      size: [0.24 + i * 0.13, 0.24 + i * 0.13, 0.7],
      at: [0, 0.86 + i * 0.13, 0],
      turn: [Math.PI / 2, i * 0.2, 0],
      color: i % 2 === 0 ? 0xe8cf9a : 0xc9a468,
    }),
  ),
];

type WhirlColors = { readonly light: number; readonly dark: number; readonly debris: number };

/** A funnel that stands on the ground, and only looks round because it spins. */
function whirl({ light, dark, debris }: WhirlColors): readonly ShapePart[] {
  const layers = [0, 1, 2, 3, 4, 5].flatMap((i): ShapePart[] => {
    const width = 0.38 + i * 0.27;
    const lean = Math.sin(i * 1.7) * 0.1;
    const reach = width / 2 + 0.1;
    return [
      {
        form: 'tube',
        size: [width, 0.27, width],
        at: [lean, 0.16 + i * 0.31, Math.cos(i * 1.7) * 0.1],
        turn: [0.12, i * 0.7, 0.1],
        color: i % 2 === 0 ? light : dark,
        taper: 1.22,
        sides: 7,
      },
      {
        form: 'box',
        size: [0.16, 0.12, 0.2],
        at: [Math.sin(i * 2.1) * reach, 0.24 + i * 0.31, Math.cos(i * 2.1) * reach],
        turn: [0.4, i, 0.3],
        color: debris,
      },
    ];
  });
  // Seen from above, it has to look hollow.
  const hollow = [
    { width: 1.72, color: dark },
    { width: 1.32, color: light },
    { width: 0.94, color: debris },
    { width: 0.5, color: 0x2a2018 },
  ].map(
    ({ width, color }, i): ShapePart => ({
      form: 'tube',
      size: [width, 0.06, width],
      at: [0.08 + i * 0.04, 1.86 + i * 0.025, 0.03 * i],
      turn: [0.12, i * 0.5, 0.1],
      color,
      sides: 8,
    }),
  );
  return [...layers, ...hollow];
}

export const WHIRL_SHAPE = whirl({ light: 0xe8d6ac, dark: 0xc4a878, debris: 0x9c7b52 });
export const STORM_WHIRL_SHAPE = whirl({ light: 0xd4ecf8, dark: 0x8fbcdc, debris: 0x5a86b0 });
