import { DARK, EYE, FULL, mirrored, onBothSides, REST, THORN } from './creatureParts';
import type { CreatureBone, CreatureDefinition } from './creatureParts';
import type { Point, ShapePart } from './shapes';

// Scorpion

const SHELL = 0xc98a3a;
const SHELL_SHADE = 0x9c5f2a;
const STINGER = 0x8bff5a;

/** Half of the legs, which touch the ground in turns: two on one side and one on the other. */
function scorpionLegs(side: 1 | -1): ShapePart[] {
  return ([
    [side, 0.2],
    [-side, 0],
    [side, -0.2],
  ] as const).flatMap(([x, z]): ShapePart[] => [
    {
      form: 'box',
      size: [0.3, 0.06, 0.07],
      at: [x * 0.38, 0.04, z],
      turn: [0, 0, x * 0.45],
      color: SHELL_SHADE,
    },
    {
      form: 'box',
      size: [0.06, 0.3, 0.06],
      at: [x * 0.54, -0.08, z],
      turn: [0, 0, x * 0.25],
      color: SHELL_SHADE,
    },
  ]);
}

const CLAW: readonly ShapePart[] = [
  { form: 'box', size: [0.09, 0.09, 0.34], at: [0.05, 0, 0.12], turn: [0, 0.35, 0], color: SHELL_SHADE },
  { form: 'ball', size: [0.27, 0.2, 0.3], at: [0.12, 0.02, 0.36], color: SHELL },
  { form: 'cone', size: [0.12, 0.3, 0.14], at: [0.19, 0.02, 0.56], turn: [Math.PI / 2, 0, 0.15], color: SHELL },
  { form: 'cone', size: [0.1, 0.24, 0.12], at: [0.04, 0.02, 0.54], turn: [Math.PI / 2, 0, -0.15], color: SHELL_SHADE },
];

export const SCORPION: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.24, 0],
      parts: [
        { form: 'ball', size: [0.62, 0.32, 0.7], color: SHELL },
        { form: 'box', size: [0.4, 0.12, 0.13], at: [0, 0.13, 0.08], color: SHELL_SHADE },
        { form: 'box', size: [0.36, 0.12, 0.13], at: [0, 0.13, -0.12], color: SHELL_SHADE },
      ],
    },
    {
      name: 'head',
      parent: 'hips',
      at: [0, 0.02, 0.34],
      parts: [
        { form: 'ball', size: [0.4, 0.26, 0.28], color: SHELL },
        ...onBothSides({
          form: 'ball',
          size: [0.09, 0.09, 0.07],
          at: [0.1, 0.08, 0.1],
          color: EYE,
          glows: true,
        }),
      ],
    },
    { name: 'handl', parent: 'hips', at: [0.24, 0.02, 0.24], parts: CLAW },
    { name: 'handr', parent: 'hips', at: [-0.24, 0.02, 0.24], parts: CLAW.map(mirrored) },
    { name: 'legsA', parent: 'hips', at: [0, 0, 0], parts: scorpionLegs(1) },
    { name: 'legsB', parent: 'hips', at: [0, 0, 0], parts: scorpionLegs(-1) },
    {
      name: 'spineTail1',
      parent: 'hips',
      at: [0, 0.08, -0.32],
      parts: [
        { form: 'ball', size: [0.27, 0.27, 0.27], at: [0, 0.05, -0.08], color: SHELL },
        { form: 'ball', size: [0.24, 0.26, 0.24], at: [0, 0.24, -0.16], color: SHELL_SHADE },
      ],
    },
    {
      name: 'spineTail2',
      parent: 'spineTail1',
      at: [0, 0.38, -0.16],
      parts: [
        { form: 'ball', size: [0.22, 0.24, 0.22], at: [0, 0.06, 0.02], color: SHELL },
        { form: 'ball', size: [0.2, 0.2, 0.22], at: [0, 0.2, 0.14], color: SHELL_SHADE },
      ],
    },
    {
      name: 'spineTail3',
      parent: 'spineTail2',
      at: [0, 0.24, 0.24],
      parts: [
        { form: 'ball', size: [0.22, 0.2, 0.24], at: [0, 0, 0.06], color: SHELL },
        { form: 'cone', size: [0.13, 0.3, 0.13], at: [0, -0.08, 0.22], turn: [2.3, 0, 0], color: STINGER, glows: true },
      ],
    },
  ],
  clips: {
    idle: {
      duration: 1.6,
      moves: [
        { bone: 'spineTail1', turn: [REST, [0, 0, 0.12], REST, [0, 0, -0.12], REST] },
        { bone: 'handl', turn: [REST, [0, 0.15, 0], REST] },
        { bone: 'handr', turn: [REST, [0, -0.15, 0], REST] },
      ],
    },
    walk: {
      duration: 0.36,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.03, 0], REST, [0, 0.03, 0], REST] },
        { bone: 'legsA', turn: [[0, 0.3, 0.08], [0, -0.3, -0.08], [0, 0.3, 0.08]] },
        { bone: 'legsB', turn: [[0, -0.3, -0.08], [0, 0.3, 0.08], [0, -0.3, -0.08]] },
        { bone: 'spineTail1', turn: [[0, 0, 0.1], [0, 0, -0.1], [0, 0, 0.1]] },
        { bone: 'handl', turn: [[0, 0.12, 0], [0, -0.08, 0], [0, 0.12, 0]] },
        { bone: 'handr', turn: [[0, 0.08, 0], [0, -0.12, 0], [0, 0.08, 0]] },
      ],
    },
    attack: {
      duration: 0.6,
      moves: [
        { bone: 'spineTail1', turn: [REST, [-0.5, 0, 0], [0.75, 0, 0], [0.4, 0, 0], REST] },
        { bone: 'spineTail2', turn: [REST, [-0.3, 0, 0], [0.65, 0, 0], [0.3, 0, 0], REST] },
        { bone: 'handl', turn: [REST, [0, 0.6, 0], [0, -0.3, 0], REST, REST] },
        { bone: 'handr', turn: [REST, [0, -0.6, 0], [0, 0.3, 0], REST, REST] },
      ],
    },
    flinch: {
      duration: 0.35,
      moves: [{ bone: 'spineTail1', turn: [REST, [-0.5, 0, 0.2], REST] }],
    },
    // Onto its back, with the legs in the air.
    death: {
      duration: 0.6,
      moves: [
        { bone: 'hips', turn: [REST, [0, 0, 1.8], [0, 0, Math.PI]], shift: [REST, [0, 0.35, 0], [0, 0.02, 0]] },
        { bone: 'spineTail1', turn: [REST, [-0.9, 0, 0], [-1.5, 0, 0]] },
        { bone: 'spineTail2', turn: [REST, [-0.6, 0, 0], [-0.9, 0, 0]] },
        { bone: 'legsA', scale: [FULL, FULL, [0.7, 1.2, 0.8]] },
        { bone: 'legsB', scale: [FULL, FULL, [0.7, 1.2, 0.8]] },
      ],
    },
  },
};

// Cactus

const CACTUS = 0x6aa84f;
const CACTUS_DARK = 0x4d8240;

/** Rows of thorns around a column. */
function thorns(radius: number, heights: readonly number[], count: number): ShapePart[] {
  return heights.flatMap((y, row) =>
    Array.from({ length: count }, (_, i): ShapePart => {
      const angle = ((i + (row % 2) / 2) / count) * Math.PI * 2;
      return {
        form: 'cone',
        size: [0.07, 0.2, 0.07],
        at: [Math.sin(angle) * radius, y, Math.cos(angle) * radius],
        turn: [Math.PI / 2, angle, 0],
        color: THORN,
        sides: 4,
      };
    }),
  );
}

const CACTUS_ARM: readonly ShapePart[] = [
  { form: 'tube', size: [0.24, 0.36, 0.24], at: [0.16, 0, 0], turn: [0, 0, -Math.PI / 2], color: CACTUS_DARK },
  { form: 'tube', size: [0.25, 0.42, 0.25], at: [0.32, 0.18, 0], color: CACTUS, taper: 0.85 },
  { form: 'ball', size: [0.22, 0.2, 0.22], at: [0.32, 0.4, 0], color: CACTUS },
  { form: 'cone', size: [0.06, 0.18, 0.06], at: [0.48, 0.2, 0], turn: [0, 0, -Math.PI / 2], color: THORN, sides: 4 },
  { form: 'cone', size: [0.06, 0.18, 0.06], at: [0.32, 0.22, 0.15], turn: [Math.PI / 2, 0, 0], color: THORN, sides: 4 },
];

export const CACTUS_CREATURE: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0, 0],
      parts: [
        { form: 'tube', size: [0.84, 0.74, 0.84], at: [0, 0.35, 0], color: CACTUS, taper: 0.88, sides: 9 },
        ...thorns(0.42, [0.2, 0.46], 7),
      ],
    },
    {
      name: 'spine',
      parent: 'hips',
      at: [0, 0.68, 0],
      parts: [
        { form: 'tube', size: [0.74, 0.44, 0.74], at: [0, 0.18, 0], color: CACTUS, taper: 0.92, sides: 9 },
        { form: 'ball', size: [0.7, 0.5, 0.7], at: [0, 0.38, 0], color: CACTUS },
        ...thorns(0.36, [0.5], 6),
        // An angry face.
        ...onBothSides(
          { form: 'ball', size: [0.17, 0.2, 0.1], at: [0.15, 0.26, 0.31], color: EYE, glows: true },
          { form: 'box', size: [0.24, 0.07, 0.1], at: [0.15, 0.4, 0.33], turn: [0, 0, 0.4], color: DARK },
        ),
        { form: 'box', size: [0.3, 0.1, 0.08], at: [0, 0.06, 0.35], color: DARK },
        { form: 'cone', size: [0.08, 0.1, 0.05], at: [0.08, 0.08, 0.39], turn: [Math.PI, 0, 0], color: THORN, sides: 4 },
        { form: 'cone', size: [0.08, 0.1, 0.05], at: [-0.08, 0.08, 0.39], turn: [Math.PI, 0, 0], color: THORN, sides: 4 },
        { form: 'gem', size: [0.3, 0.2, 0.3], at: [0.04, 0.66, 0], color: 0xff6f9f },
        { form: 'gem', size: [0.14, 0.24, 0.14], at: [0.04, 0.68, 0], color: 0xffd24a },
      ],
    },
    { name: 'upperarml', parent: 'spine', at: [0.33, 0.06, 0], parts: CACTUS_ARM },
    { name: 'upperarmr', parent: 'spine', at: [-0.33, 0.16, 0], parts: CACTUS_ARM.map(mirrored) },
  ],
  clips: {
    idle: {
      duration: 2,
      moves: [
        { bone: 'spine', turn: [REST, [0.03, 0, 0.07], REST, [-0.03, 0, -0.07], REST] },
        { bone: 'upperarml', turn: [REST, [0, 0, 0.15], REST] },
        { bone: 'upperarmr', turn: [REST, [0, 0, 0.15], REST] },
      ],
    },
    walk: {
      duration: 2,
      moves: [{ bone: 'spine', turn: [REST, [0.03, 0, 0.07], REST, [-0.03, 0, -0.07], REST] }],
    },
    // Swells before the thorns fly off.
    attack: {
      duration: 0.6,
      moves: [
        { bone: 'spine', scale: [FULL, [0.86, 1.2, 0.86], [1.25, 0.85, 1.25], [0.95, 1.05, 0.95], FULL] },
        { bone: 'upperarml', turn: [REST, [0, 0, 0.5], [0, 0, -0.5], REST, REST] },
        { bone: 'upperarmr', turn: [REST, [0, 0, -0.5], [0, 0, 0.5], REST, REST] },
      ],
    },
    flinch: { duration: 0.35, moves: [{ bone: 'spine', turn: [REST, [-0.35, 0, 0], REST] }] },
    death: {
      duration: 0.6,
      moves: [
        { bone: 'hips', scale: [FULL, [1.1, 0.7, 1.1], [1.25, 0.16, 1.25]] },
        { bone: 'spine', turn: [REST, [-0.5, 0, 0.4], [-1.3, 0, 0.8]] },
      ],
    },
  },
};

// Skeleton ball

const BONE = 0xe8dcc0;
const BONE_SHADE = 0xc4b48f;

export const SKELETON_BALL: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.5, 0],
      parts: [
        { form: 'ball', size: [0.84, 0.84, 0.84], color: BONE_SHADE },
        { form: 'ring', size: [0.98, 0.98, 1.6], turn: [0, 0.5, 0], color: BONE, sides: 6 },
        { form: 'ring', size: [0.98, 0.98, 1.6], turn: [0, -0.7, 0.3], color: BONE, sides: 6 },
        { form: 'ring', size: [0.98, 0.98, 1.6], turn: [Math.PI / 2, 0.2, 0], color: BONE, sides: 6 },
        // The skull that leads the way.
        { form: 'ball', size: [0.56, 0.52, 0.5], at: [0, 0.06, 0.3], color: BONE },
        { form: 'box', size: [0.34, 0.16, 0.24], at: [0, -0.2, 0.4], color: BONE },
        ...onBothSides({ form: 'ball', size: [0.16, 0.17, 0.12], at: [0.13, 0.08, 0.51], color: EYE, glows: true }),
        { form: 'cone', size: [0.09, 0.11, 0.06], at: [0, -0.05, 0.55], color: DARK, sides: 3 },
        // Loose bones that stick out.
        { form: 'tube', size: [0.1, 0.46, 0.1], at: [0.3, 0.3, -0.28], turn: [-0.8, 0, -0.8], color: BONE },
        { form: 'ball', size: [0.18, 0.14, 0.14], at: [0.43, 0.42, -0.4], color: BONE },
        { form: 'tube', size: [0.1, 0.44, 0.1], at: [-0.34, -0.26, -0.24], turn: [2.4, 0, -0.7], color: BONE },
        { form: 'ball', size: [0.18, 0.14, 0.14], at: [-0.44, -0.4, -0.36], color: BONE },
      ],
    },
  ],
  clips: {
    idle: { duration: 1.2, moves: [{ bone: 'hips', turn: [REST, [0.12, 0, 0], REST, [-0.12, 0, 0], REST] }] },
    // One full turn, so that the end meets the beginning.
    walk: {
      duration: 1,
      isEven: true,
      moves: [
        {
          bone: 'hips',
          turn: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((step): Point => [(step / 4) * Math.PI, 0, 0]),
        },
      ],
    },
    attack: { duration: 0.6, moves: [] },
    flinch: { duration: 0.35, moves: [] },
    death: {
      duration: 0.6,
      moves: [
        {
          bone: 'hips',
          turn: [REST, [2.2, 0.8, 0], [3.6, 1.4, 0.4]],
          scale: [FULL, [1.25, 0.8, 1.25], [1.3, 0.15, 1.3]],
          shift: [REST, [0, 0.1, 0], [0, -0.42, 0]],
        },
      ],
    },
  },
};

// Ghost

const SHEET = 0xc4dcee;
const SHEET_SHADE = 0x94b2d0;
const HOLLOW = 0x23233f;

export const GHOST: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.5, 0],
      parts: [
        { form: 'tube', size: [0.84, 0.62, 0.74], color: SHEET, taper: 0.76, sides: 9 },
        // The torn hem.
        ...Array.from({ length: 8 }, (_, i): ShapePart => {
          const angle = (i / 8) * Math.PI * 2;
          return {
            form: 'cone',
            size: [0.27, 0.28 + (i % 2) * 0.14, 0.24],
            at: [Math.sin(angle) * 0.32, -0.36 - (i % 2) * 0.05, Math.cos(angle) * 0.27],
            turn: [Math.PI, 0, 0],
            color: i % 2 === 0 ? SHEET_SHADE : SHEET,
            sides: 5,
          };
        }),
      ],
    },
    {
      name: 'head',
      parent: 'hips',
      at: [0, 0.36, 0],
      parts: [
        { form: 'ball', size: [0.68, 0.66, 0.62], at: [0, 0.12, 0], color: SHEET },
        ...onBothSides({ form: 'ball', size: [0.16, 0.23, 0.1], at: [0.14, 0.15, 0.27], color: HOLLOW }),
        { form: 'ball', size: [0.18, 0.24, 0.1], at: [0, -0.09, 0.28], color: HOLLOW },
      ],
    },
    {
      name: 'upperarml',
      parent: 'hips',
      at: [0.32, 0.12, 0.08],
      parts: [
        { form: 'cone', size: [0.22, 0.42, 0.2], at: [0.06, -0.02, 0.18], turn: [1.9, 0, 0], color: SHEET_SHADE, sides: 6 },
      ],
    },
    {
      name: 'upperarmr',
      parent: 'hips',
      at: [-0.32, 0.12, 0.08],
      parts: [
        { form: 'cone', size: [0.22, 0.42, 0.2], at: [-0.06, -0.02, 0.18], turn: [1.9, 0, 0], color: SHEET_SHADE, sides: 6 },
      ],
    },
  ],
  clips: {
    idle: {
      duration: 2,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.08, 0], REST] },
        { bone: 'head', turn: [REST, [0, 0, 0.08], REST, [0, 0, -0.08], REST] },
      ],
    },
    walk: {
      duration: 1.6,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.1, 0], REST], turn: [[0.16, 0, 0.06], [0.16, 0, -0.06], [0.16, 0, 0.06]] },
        { bone: 'upperarml', turn: [[-0.3, 0, 0], [0.1, 0, 0], [-0.3, 0, 0]] },
        { bone: 'upperarmr', turn: [[0.1, 0, 0], [-0.3, 0, 0], [0.1, 0, 0]] },
      ],
    },
    attack: {
      duration: 0.6,
      moves: [
        { bone: 'head', scale: [FULL, [0.9, 1.1, 0.9], [1.25, 1.3, 1.25], FULL, FULL] },
        { bone: 'upperarml', turn: [REST, [-1.4, 0, 0], [0.4, 0, 0], REST, REST] },
        { bone: 'upperarmr', turn: [REST, [-1.4, 0, 0], [0.4, 0, 0], REST, REST] },
      ],
    },
    flinch: { duration: 0.35, moves: [{ bone: 'head', turn: [REST, [-0.45, 0, 0], REST] }] },
    // Thins out as it rises.
    death: {
      duration: 0.6,
      moves: [
        {
          bone: 'hips',
          shift: [REST, [0, 0.35, 0], [0, 0.9, 0]],
          scale: [FULL, [0.7, 1.4, 0.7], [0.03, 1.9, 0.03]],
          turn: [REST, [0, 1.5, 0], [0, 3.6, 0]],
        },
      ],
    },
  },
};

// Bat

const FUR = 0x4a3566;
const FUR_SHADE = 0x35254c;
const WING = 0x6b3f7a;

const BAT_WING: readonly ShapePart[] = [
  { form: 'box', size: [0.46, 0.03, 0.07], at: [0.24, 0.02, 0.12], color: FUR_SHADE },
  { form: 'box', size: [0.44, 0.02, 0.32], at: [0.24, 0, -0.03], color: WING },
  { form: 'cone', size: [0.32, 0.4, 0.03], at: [0.6, 0, -0.02], turn: [Math.PI / 2, 0, -Math.PI / 2], color: WING, sides: 3 },
  { form: 'cone', size: [0.16, 0.2, 0.03], at: [0.14, 0, -0.26], turn: [-Math.PI / 2, 0, 0], color: WING, sides: 3 },
  { form: 'cone', size: [0.16, 0.2, 0.03], at: [0.36, 0, -0.26], turn: [-Math.PI / 2, 0, 0], color: WING, sides: 3 },
];

export const BAT: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.5, 0],
      parts: [
        { form: 'ball', size: [0.52, 0.5, 0.5], color: FUR },
        ...onBothSides(
          { form: 'cone', size: [0.18, 0.3, 0.1], at: [0.14, 0.32, 0], turn: [0, 0, -0.25], color: FUR_SHADE, sides: 4 },
          { form: 'ball', size: [0.15, 0.16, 0.1], at: [0.11, 0.08, 0.21], color: 0xff5a3a, glows: true },
          { form: 'cone', size: [0.05, 0.1, 0.05], at: [0.06, -0.12, 0.24], turn: [Math.PI, 0, 0], color: THORN, sides: 4 },
        ),
        { form: 'ball', size: [0.3, 0.2, 0.2], at: [0, -0.04, 0.18], color: 0x7c5a96 },
      ],
    },
    { name: 'upperarml', parent: 'hips', at: [0.2, 0.06, 0], parts: BAT_WING },
    { name: 'upperarmr', parent: 'hips', at: [-0.2, 0.06, 0], parts: BAT_WING.map(mirrored) },
  ],
  clips: {
    idle: {
      duration: 0.4,
      moves: [
        { bone: 'upperarml', turn: [[0, 0, 0.35], [0, 0, -0.5], [0, 0, 0.35]] },
        { bone: 'upperarmr', turn: [[0, 0, -0.35], [0, 0, 0.5], [0, 0, -0.35]] },
      ],
    },
    walk: {
      duration: 0.28,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.12, 0], REST], turn: [[0.2, 0, 0], [0.2, 0, 0]] },
        { bone: 'upperarml', turn: [[0, 0, 0.7], [0, 0, -0.75], [0, 0, 0.7]] },
        { bone: 'upperarmr', turn: [[0, 0, -0.7], [0, 0, 0.75], [0, 0, -0.7]] },
      ],
    },
    attack: { duration: 0.6, moves: [] },
    flinch: { duration: 0.35, moves: [] },
    death: {
      duration: 0.6,
      moves: [
        { bone: 'hips', turn: [REST, [1.6, 0.6, 1], [3, 1, 2]], shift: [REST, [0, -0.2, 0], [0, -0.42, 0]] },
        { bone: 'upperarml', turn: [REST, [0, 0, 1.1], [0, 0, 1.4]] },
        { bone: 'upperarmr', turn: [REST, [0, 0, -1.1], [0, 0, -1.4]] },
      ],
    },
  },
};

// Mushrooms

const STEM = 0xe9dcc4;
const STEM_SHADE = 0xcdbb9c;

/** Walks on two short feet. `spots` shine. */
function mushroom(cap: number, capShade: number, spots: number): CreatureDefinition {
  const foot = (side: 1 | -1): CreatureBone => ({
    name: side > 0 ? 'legl' : 'legr',
    parent: 'hips',
    at: [side * 0.15, -0.02, 0],
    parts: [{ form: 'ball', size: [0.2, 0.2, 0.28], at: [0, -0.1, 0.04], color: STEM_SHADE }],
  });
  const arm = (side: 1 | -1): CreatureBone => ({
    name: side > 0 ? 'upperarml' : 'upperarmr',
    parent: 'hips',
    at: [side * 0.27, 0.3, 0],
    parts: [
      { form: 'ball', size: [0.15, 0.26, 0.15], at: [side * 0.05, -0.08, 0.04], color: STEM_SHADE },
    ],
  });
  return {
    bones: [
      {
        name: 'hips',
        at: [0, 0.2, 0],
        parts: [
          { form: 'tube', size: [0.58, 0.56, 0.54], at: [0, 0.24, 0], color: STEM, taper: 0.8, sides: 8 },
          ...onBothSides({ form: 'ball', size: [0.1, 0.16, 0.08], at: [0.12, 0.27, 0.24], color: DARK }),
          { form: 'box', size: [0.16, 0.05, 0.06], at: [0, 0.12, 0.27], color: DARK },
        ],
      },
      foot(1),
      foot(-1),
      arm(1),
      arm(-1),
      {
        name: 'head',
        parent: 'hips',
        at: [0, 0.55, 0],
        parts: [
          { form: 'ball', size: [1.06, 0.62, 1.06], at: [0, 0.12, 0], color: cap },
          { form: 'tube', size: [0.96, 0.1, 0.96], at: [0, 0, 0], color: capShade, taper: 1.04, sides: 9 },
          { form: 'ball', size: [0.22, 0.1, 0.22], at: [0.12, 0.42, 0.12], color: spots, glows: true },
          { form: 'ball', size: [0.18, 0.14, 0.12], at: [-0.26, 0.28, 0.32], turn: [0.6, -0.6, 0], color: spots, glows: true },
          { form: 'ball', size: [0.16, 0.14, 0.12], at: [0.4, 0.22, 0.2], turn: [0.3, 0.9, 0], color: spots, glows: true },
          { form: 'ball', size: [0.2, 0.14, 0.14], at: [-0.1, 0.32, -0.34], turn: [-0.7, 0, 0], color: spots, glows: true },
        ],
      },
    ],
    clips: {
      idle: {
        duration: 1.4,
        moves: [
          { bone: 'hips', scale: [FULL, [1.04, 0.95, 1.04], FULL] },
          { bone: 'head', turn: [REST, [0, 0, 0.06], REST, [0, 0, -0.06], REST] },
        ],
      },
      walk: {
        duration: 0.5,
        moves: [
          { bone: 'hips', shift: [REST, [0, 0.09, 0], REST, [0, 0.09, 0], REST], turn: [[0.08, 0, 0.12], [0.08, 0, -0.12], [0.08, 0, 0.12]] },
          { bone: 'legl', turn: [[0.7, 0, 0], [-0.7, 0, 0], [0.7, 0, 0]] },
          { bone: 'legr', turn: [[-0.7, 0, 0], [0.7, 0, 0], [-0.7, 0, 0]] },
          { bone: 'upperarml', turn: [[-0.6, 0, 0.3], [0.6, 0, 0.3], [-0.6, 0, 0.3]] },
          { bone: 'upperarmr', turn: [[0.6, 0, -0.3], [-0.6, 0, -0.3], [0.6, 0, -0.3]] },
        ],
      },
      attack: {
        duration: 0.6,
        moves: [
          { bone: 'head', turn: [REST, [-0.6, 0, 0], [0.8, 0, 0], [0.3, 0, 0], REST] },
        ],
      },
      flinch: { duration: 0.35, moves: [{ bone: 'head', turn: [REST, [-0.5, 0, 0], REST] }] },
      // Deflates below its cap.
      death: {
        duration: 0.6,
        moves: [
          { bone: 'hips', scale: [FULL, [1.15, 0.6, 1.15], [1.2, 0.12, 1.2]], shift: [REST, [0, -0.05, 0], [0, -0.16, 0]] },
          { bone: 'head', turn: [REST, [0.2, 0.5, 0.2], [0.1, 1.2, 0.1]] },
        ],
      },
    },
  };
}

export const MUSHLING = mushroom(0x9a4fd0, 0x6d3699, 0x7ff0ff);
/** Its spots warn of what is inside. */
export const BOOMCAP = mushroom(0xc8372a, 0x86251f, 0xffb02e);

// Insects

type InsectColors = {
  readonly body: number;
  readonly stripe: number;
  readonly wing: number;
  readonly eyes: number;
};

/** Flies on two pairs of wings. `extras` hang on its tail. */
function insect(
  { body, stripe, wing, eyes }: InsectColors,
  extras: readonly ShapePart[],
): CreatureDefinition {
  const wings: readonly ShapePart[] = [
    { form: 'ball', size: [0.62, 0.03, 0.26], at: [0.32, 0, -0.02], turn: [0, 0.3, 0], color: wing },
    { form: 'ball', size: [0.42, 0.03, 0.2], at: [0.22, -0.02, -0.18], turn: [0, 0.75, 0], color: wing },
  ];
  return {
    bones: [
      {
        name: 'hips',
        at: [0, 0.5, 0],
        parts: [
          { form: 'ball', size: [0.38, 0.36, 0.4], color: body },
          { form: 'ball', size: [0.34, 0.32, 0.28], at: [0, 0.03, 0.26], color: stripe },
          ...onBothSides(
            { form: 'ball', size: [0.15, 0.18, 0.14], at: [0.11, 0.07, 0.33], color: eyes, glows: true },
            { form: 'cone', size: [0.04, 0.24, 0.04], at: [0.07, 0.24, 0.34], turn: [0.6, 0, -0.3], color: DARK, sides: 4 },
            { form: 'box', size: [0.04, 0.22, 0.04], at: [0.12, -0.2, 0.04], turn: [0.3, 0, 0.25], color: DARK },
          ),
        ],
      },
      {
        name: 'spineTail',
        parent: 'hips',
        at: [0, -0.02, -0.16],
        parts: [
          { form: 'ball', size: [0.4, 0.38, 0.32], at: [0, -0.02, -0.12], color: stripe },
          { form: 'ball', size: [0.35, 0.34, 0.3], at: [0, -0.06, -0.27], color: body },
          { form: 'ball', size: [0.27, 0.26, 0.26], at: [0, -0.12, -0.41], color: stripe },
          ...extras,
        ],
      },
      { name: 'upperarml', parent: 'hips', at: [0.1, 0.17, -0.02], parts: wings },
      { name: 'upperarmr', parent: 'hips', at: [-0.1, 0.17, -0.02], parts: wings.map(mirrored) },
    ],
    clips: {
      idle: {
        duration: 0.2,
        moves: [
          { bone: 'upperarml', turn: [[0, 0, 0.5], [0, 0, -0.3], [0, 0, 0.5]] },
          { bone: 'upperarmr', turn: [[0, 0, -0.5], [0, 0, 0.3], [0, 0, -0.5]] },
        ],
      },
      walk: {
        duration: 0.2,
        moves: [
          { bone: 'hips', shift: [REST, [0, 0.05, 0], REST], turn: [[0.25, 0, 0], [0.25, 0, 0]] },
          { bone: 'upperarml', turn: [[0, 0, 0.6], [0, 0, -0.35], [0, 0, 0.6]] },
          { bone: 'upperarmr', turn: [[0, 0, -0.6], [0, 0, 0.35], [0, 0, -0.6]] },
        ],
      },
      attack: { duration: 0.6, moves: [{ bone: 'spineTail', turn: [REST, [-0.4, 0, 0], [1.1, 0, 0], REST, REST] }] },
      flinch: { duration: 0.35, moves: [] },
      death: {
        duration: 0.6,
        moves: [
          { bone: 'hips', turn: [REST, [0, 2, 1.6], [0, 4, 3]], shift: [REST, [0, -0.2, 0], [0, -0.42, 0]] },
          { bone: 'upperarml', turn: [REST, [0, 0, 1.2], [0, 0, 1.4]] },
          { bone: 'upperarmr', turn: [REST, [0, 0, -1.2], [0, 0, -1.4]] },
        ],
      },
    },
  };
}

export const WASP = insect({ body: 0xf2b21c, stripe: 0x2e2230, wing: 0xd6ecf4, eyes: 0xff4a2a }, [
  { form: 'cone', size: [0.1, 0.24, 0.1], at: [0, -0.2, -0.56], turn: [-2, 0, 0], color: 0xfff0c8, sides: 5 },
]);

/** With hind legs to jump, which hang below it. */
export const LOCUST = insect({ body: 0x9db04a, stripe: 0x6f7f34, wing: 0xe6d3a0, eyes: 0xffd24a }, [
  ...onBothSides(
    { form: 'box', size: [0.06, 0.36, 0.07], at: [0.2, 0.08, -0.12], turn: [-0.7, 0, -0.2], color: 0x6f7f34 },
    { form: 'box', size: [0.05, 0.4, 0.05], at: [0.24, 0, -0.34], turn: [0.6, 0, -0.1], color: 0x9db04a },
  ),
]);
