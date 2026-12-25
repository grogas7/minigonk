import { DARK, EYE, FULL, onBothSides, REST, THORN } from './creatureParts';
import type { CreatureBone, CreatureDefinition } from './creatureParts';
import type { ShapePart } from './shapes';

// Scarab, which hides below its shell.

const CARAPACE = 0x1f8f8a;
const CARAPACE_DARK = 0x156560;
const CHITIN = 0x2f2a3a;
const GOLD = 0xe8b23a;

/** Three of the legs, which touch the ground in turns. */
function scarabLegs(side: 1 | -1): ShapePart[] {
  return ([
    [side, 0.26],
    [-side, 0],
    [side, -0.28],
  ] as const).flatMap(([x, z]): ShapePart[] => [
    { form: 'box', size: [0.3, 0.08, 0.1], at: [x * 0.46, -0.02, z], turn: [0, 0, x * -0.3], color: CHITIN },
    { form: 'box', size: [0.08, 0.26, 0.09], at: [x * 0.58, -0.15, z], turn: [0, 0, x * 0.2], color: CHITIN },
  ]);
}

export const SCARAB: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.3, 0],
      parts: [
        { form: 'ball', size: [0.9, 0.4, 1], at: [0, -0.02, 0], color: CHITIN },
        ...onBothSides(
          { form: 'ball', size: [0.58, 0.62, 0.96], at: [0.19, 0.16, -0.08], turn: [0, 0, -0.18], color: CARAPACE },
          { form: 'box', size: [0.05, 0.05, 0.5], at: [0.26, 0.45, -0.12], turn: [0.1, 0, -0.5], color: GOLD },
        ),
        { form: 'box', size: [0.06, 0.1, 0.8], at: [0, 0.4, -0.1], color: CARAPACE_DARK },
        { form: 'ball', size: [0.76, 0.42, 0.36], at: [0, 0.14, 0.36], color: CARAPACE_DARK },
        { form: 'gem', size: [0.16, 0.12, 0.16], at: [0, 0.36, 0.38], color: 0xff7a2a, glows: true },
      ],
    },
    {
      name: 'head',
      parent: 'hips',
      at: [0, 0.02, 0.5],
      parts: [
        { form: 'ball', size: [0.42, 0.26, 0.28], color: CHITIN },
        { form: 'cone', size: [0.13, 0.46, 0.13], at: [0, 0.2, 0.16], turn: [0.55, 0, 0], color: GOLD, sides: 5 },
        ...onBothSides(
          { form: 'ball', size: [0.1, 0.1, 0.08], at: [0.13, 0.06, 0.1], color: EYE, glows: true },
          { form: 'cone', size: [0.09, 0.26, 0.09], at: [0.12, -0.04, 0.24], turn: [Math.PI / 2, 0, 0.3], color: GOLD, sides: 5 },
        ),
      ],
    },
    { name: 'legsA', parent: 'hips', at: [0, 0, 0], parts: scarabLegs(1) },
    { name: 'legsB', parent: 'hips', at: [0, 0, 0], parts: scarabLegs(-1) },
  ],
  clips: {
    idle: { duration: 1.8, moves: [{ bone: 'hips', scale: [FULL, [1.02, 0.97, 1.02], FULL] }] },
    walk: {
      duration: 0.7,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.03, 0], REST, [0, 0.03, 0], REST], turn: [[0, 0, 0.04], [0, 0, -0.04], [0, 0, 0.04]] },
        { bone: 'legsA', turn: [[0, 0.3, 0.06], [0, -0.3, -0.06], [0, 0.3, 0.06]] },
        { bone: 'legsB', turn: [[0, -0.3, -0.06], [0, 0.3, 0.06], [0, -0.3, -0.06]] },
      ],
    },
    attack: { duration: 0.6, moves: [{ bone: 'head', turn: [REST, [0.5, 0, 0], [-0.8, 0, 0], [-0.3, 0, 0], REST] }] },
    flinch: { duration: 0.35, moves: [{ bone: 'head', shift: [REST, [0, -0.03, -0.12], REST] }] },
    death: {
      duration: 0.6,
      moves: [
        { bone: 'hips', turn: [REST, [0, 0, 1.7], [0, 0, Math.PI]], shift: [REST, [0, 0.4, 0], [0, 0.16, 0]] },
        { bone: 'legsA', scale: [FULL, FULL, [0.6, 1.1, 0.8]] },
        { bone: 'legsB', scale: [FULL, FULL, [0.6, 1.1, 0.8]] },
      ],
    },
  },
};

// Gravewalker: a stone that got up.

const SLAB = 0x8d90a0;
const SLAB_DARK = 0x6a6d7e;
const LICHEN = 0x6f8f4e;
const SPIRIT = 0x6fd8ff;

function stoneFist(side: 1 | -1): CreatureBone {
  return {
    name: side > 0 ? 'upperarml' : 'upperarmr',
    parent: 'hips',
    at: [side * 0.5, 0.5, 0.02],
    parts: [
      { form: 'rock', size: [0.2, 0.32, 0.22], at: [side * 0.02, -0.12, 0], color: SLAB_DARK },
      { form: 'rock', size: [0.32, 0.3, 0.32], at: [side * 0.04, -0.34, 0.04], color: SLAB },
    ],
  };
}

function stoneFoot(side: 1 | -1): CreatureBone {
  return {
    name: side > 0 ? 'legl' : 'legr',
    parent: 'hips',
    at: [side * 0.22, 0.02, 0],
    parts: [{ form: 'box', size: [0.3, 0.24, 0.4], at: [0, -0.1, 0.03], color: SLAB_DARK }],
  };
}

export const GRAVEWALKER: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.22, 0],
      parts: [
        { form: 'box', size: [0.88, 0.82, 0.36], at: [0, 0.42, 0], color: SLAB },
        { form: 'tube', size: [0.88, 0.36, 0.88], at: [0, 0.82, 0], turn: [Math.PI / 2, 0, 0], color: SLAB, sides: 14 },
        { form: 'box', size: [1, 0.16, 0.48], at: [0, 0.06, 0], color: SLAB_DARK },
        // The cross above the face.
        { form: 'box', size: [0.09, 0.36, 0.04], at: [0, 0.98, 0.185], color: SLAB_DARK },
        { form: 'box', size: [0.26, 0.08, 0.04], at: [0, 1.03, 0.185], color: SLAB_DARK },
        ...onBothSides(
          { form: 'box', size: [0.2, 0.16, 0.06], at: [0.2, 0.62, 0.18], turn: [0, 0, 0.25], color: DARK },
          { form: 'ball', size: [0.12, 0.1, 0.06], at: [0.19, 0.61, 0.215], color: SPIRIT, glows: true },
          { form: 'box', size: [0.14, 0.08, 0.05], at: [0.1, 0.33, 0.18], turn: [0, 0, -0.5], color: DARK },
        ),
        { form: 'box', size: [0.12, 0.08, 0.05], at: [0, 0.35, 0.18], color: DARK },
        { form: 'ball', size: [0.4, 0.12, 0.3], at: [-0.26, 1.18, 0.02], turn: [0, 0, 0.5], color: LICHEN },
        { form: 'ball', size: [0.22, 0.2, 0.1], at: [0.36, 0.26, 0.17], color: LICHEN },
      ],
    },
    stoneFist(1),
    stoneFist(-1),
    stoneFoot(1),
    stoneFoot(-1),
  ],
  clips: {
    idle: { duration: 2, moves: [{ bone: 'hips', turn: [REST, [0, 0, 0.03], REST, [0, 0, -0.03], REST] }] },
    walk: {
      duration: 0.9,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.05, 0], REST, [0, 0.05, 0], REST], turn: [[0.05, 0.12, 0.13], [0.05, -0.12, -0.13], [0.05, 0.12, 0.13]] },
        { bone: 'legl', turn: [[-0.5, 0, 0], [0.5, 0, 0], [-0.5, 0, 0]] },
        { bone: 'legr', turn: [[0.5, 0, 0], [-0.5, 0, 0], [0.5, 0, 0]] },
        { bone: 'upperarml', turn: [[0.5, 0, 0], [-0.5, 0, 0], [0.5, 0, 0]] },
        { bone: 'upperarmr', turn: [[-0.5, 0, 0], [0.5, 0, 0], [-0.5, 0, 0]] },
      ],
    },
    attack: {
      duration: 0.6,
      moves: [
        { bone: 'upperarml', turn: [REST, [-2.6, 0, 0], [-0.4, 0, 0], REST, REST] },
        { bone: 'upperarmr', turn: [REST, [-2.6, 0, 0], [-0.4, 0, 0], REST, REST] },
      ],
    },
    flinch: { duration: 0.35, moves: [{ bone: 'upperarml', turn: [REST, [0, 0, 0.5], REST] }, { bone: 'upperarmr', turn: [REST, [0, 0, -0.5], REST] }] },
    // Falls on its back, as if it had never moved.
    death: {
      duration: 0.6,
      moves: [
        { bone: 'hips', turn: [REST, [-0.5, 0, 0.1], [-1.5, 0, 0.1]], shift: [REST, [0, 0.05, -0.05], [0, -0.05, 0]] },
        { bone: 'legl', scale: [FULL, [0.5, 0.5, 0.5], [0.05, 0.05, 0.05]] },
        { bone: 'legr', scale: [FULL, [0.5, 0.5, 0.5], [0.05, 0.05, 0.05]] },
      ],
    },
  },
};

// Those that blow up. Both hop, and shake before they burst.

/** Without arms and legs. */
function hopping(parts: readonly ShapePart[], lid: CreatureBone): CreatureDefinition {
  return {
    bones: [{ name: 'hips', at: [0, 0, 0], parts }, lid],
    clips: {
      idle: { duration: 0.8, moves: [{ bone: 'hips', scale: [FULL, [1.05, 0.95, 1.05], FULL] }] },
      walk: {
        duration: 0.56,
        moves: [
          {
            bone: 'hips',
            shift: [REST, [0, 0.26, 0], [0, 0.3, 0], REST, REST],
            scale: [[1.12, 0.84, 1.12], [0.94, 1.1, 0.94], FULL, [1.12, 0.84, 1.12], [1.12, 0.84, 1.12]],
            turn: [REST, [0.14, 0, 0], [0.1, 0, 0], REST, REST],
          },
          { bone: lid.name, shift: [REST, [0, 0.02, 0], [0, 0.1, 0], REST, REST] },
        ],
      },
      attack: { duration: 0.6, moves: [{ bone: lid.name, shift: [REST, [0, 0.16, 0], [0, 0.3, 0], REST, REST] }] },
      flinch: { duration: 0.35, moves: [{ bone: lid.name, turn: [REST, [0.3, 0, 0.2], REST] }] },
      // Swells until it bursts.
      death: {
        duration: 0.6,
        moves: [
          {
            bone: 'hips',
            scale: [FULL, [1.12, 1.06, 1.12], [1, 0.98, 1], [1.22, 1.16, 1.22], [1.1, 1.05, 1.1], [1.45, 1.35, 1.45]],
            turn: [REST, [0, 0, 0.12], [0, 0, -0.12], [0, 0, 0.12], [0, 0, -0.12], REST],
          },
          { bone: lid.name, shift: [REST, [0, 0.08, 0], [0, 0.04, 0], [0, 0.16, 0], [0, 0.1, 0], [0, 0.4, 0]] },
        ],
      },
    },
  };
}

const CLAY = 0xb8623a;
const CLAY_DARK = 0x86422a;
const FIRE = 0xff9a2e;

export const CURSED_URN = hopping(
  [
    { form: 'tube', size: [0.46, 0.14, 0.46], at: [0, 0.07, 0], color: CLAY_DARK, sides: 9 },
    { form: 'ball', size: [0.9, 0.84, 0.9], at: [0, 0.46, 0], color: CLAY },
    { form: 'tube', size: [0.93, 0.08, 0.93], at: [0, 0.6, 0], color: GOLD, taper: 0.92, sides: 11 },
    { form: 'tube', size: [0.44, 0.2, 0.44], at: [0, 0.88, 0], color: CLAY_DARK, sides: 9 },
    ...onBothSides(
      { form: 'ring', size: [0.34, 0.36, 0.9], at: [0.46, 0.7, 0], color: CLAY_DARK },
      { form: 'cone', size: [0.2, 0.18, 0.08], at: [0.18, 0.46, 0.41], turn: [-0.05, 0, 0.35], color: FIRE, glows: true, sides: 3 },
      { form: 'box', size: [0.14, 0.05, 0.06], at: [0.14, 0.22, 0.38], turn: [0, 0, 0.5], color: FIRE, glows: true },
    ),
    { form: 'box', size: [0.16, 0.05, 0.06], at: [0, 0.19, 0.38], color: FIRE, glows: true },
    { form: 'box', size: [0.04, 0.24, 0.05], at: [-0.34, 0.5, 0.29], turn: [0, -0.8, 0.5], color: FIRE, glows: true },
    { form: 'box', size: [0.04, 0.3, 0.05], at: [0.3, 0.4, -0.33], turn: [0, 0.7, -0.4], color: FIRE, glows: true },
    { form: 'ball', size: [0.34, 0.12, 0.34], at: [0, 0.96, 0], color: 0xffc04a, glows: true },
  ],
  {
    name: 'headLid',
    parent: 'hips',
    at: [0, 1, 0],
    parts: [
      { form: 'tube', size: [0.54, 0.08, 0.54], color: CLAY, taper: 0.8, sides: 9 },
      { form: 'ball', size: [0.16, 0.16, 0.16], at: [0, 0.1, 0], color: GOLD },
    ],
  },
);

const RIND = 0xe07a24;
const RIND_DARK = 0xb85a18;

export const JACK_O_LANTERN = hopping(
  [
    { form: 'ball', size: [0.72, 0.74, 0.72], at: [0, 0.38, 0], color: RIND_DARK },
    ...[0, 1, 2, 3, 4, 5, 6].map((i): ShapePart => {
      const angle = ((i + 0.5) / 7) * Math.PI * 2;
      return {
        form: 'ball',
        size: [0.42, 0.74, 0.46],
        at: [Math.sin(angle) * 0.27, 0.38, Math.cos(angle) * 0.27],
        turn: [0, angle, 0],
        color: i % 2 === 0 ? RIND : RIND_DARK,
      };
    }),
    ...onBothSides(
      { form: 'cone', size: [0.24, 0.2, 0.1], at: [0.19, 0.5, 0.43], turn: [-0.1, 0.3, 0.1], color: 0xffd24a, glows: true, sides: 3 },
      { form: 'box', size: [0.16, 0.08, 0.08], at: [0.2, 0.27, 0.43], turn: [0, 0.35, 0.6], color: 0xffd24a, glows: true },
    ),
    { form: 'box', size: [0.24, 0.09, 0.08], at: [0, 0.21, 0.47], color: 0xffd24a, glows: true },
    { form: 'cone', size: [0.1, 0.1, 0.08], at: [0, 0.4, 0.49], color: 0xffd24a, glows: true, sides: 3 },
  ],
  {
    name: 'headStem',
    parent: 'hips',
    at: [0, 0.72, 0],
    parts: [
      { form: 'tube', size: [0.36, 0.08, 0.36], color: RIND_DARK, taper: 0.8, sides: 8 },
      { form: 'tube', size: [0.14, 0.24, 0.14], at: [0.02, 0.12, 0], turn: [0, 0, -0.3], color: 0x5b7a35, taper: 0.7, sides: 5 },
      { form: 'cone', size: [0.24, 0.3, 0.04], at: [-0.18, 0.06, 0.04], turn: [0.2, 0, 1.3], color: 0x6f9440, sides: 4 },
    ],
  },
);

// Bush beast

const LEAF = 0x5a9a3c;
const LEAF_DARK = 0x3f7030;
const LEAF_LIGHT = 0x74b84e;
const ROOT = 0x6b4a2e;

function vineArm(side: 1 | -1): CreatureBone[] {
  const name = side > 0 ? 'l' : 'r';
  return [
    {
      name: `upperarm${name}`,
      parent: 'hips',
      at: [side * 0.4, 0.2, 0.08],
      parts: [
        { form: 'tube', size: [0.12, 0.42, 0.12], at: [side * 0.14, -0.06, 0.04], turn: [0, 0, side * 0.9], color: ROOT, sides: 6 },
      ],
    },
    {
      name: `hand${name}`,
      parent: `upperarm${name}`,
      at: [side * 0.32, -0.18, 0.06],
      parts: [
        { form: 'ball', size: [0.38, 0.36, 0.38], color: LEAF_DARK },
        { form: 'cone', size: [0.09, 0.24, 0.09], at: [side * 0.1, -0.16, 0.12], turn: [2.6, 0, 0], color: THORN, sides: 5 },
        { form: 'cone', size: [0.09, 0.24, 0.09], at: [side * -0.06, -0.16, 0.14], turn: [2.6, 0, 0], color: THORN, sides: 5 },
      ],
    },
  ];
}

export const BUSH_BEAST: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.5, 0],
      parts: [
        { form: 'ball', size: [0.96, 0.8, 0.86], color: LEAF },
        { form: 'ball', size: [0.56, 0.5, 0.52], at: [0.26, 0.3, -0.1], color: LEAF_LIGHT },
        { form: 'ball', size: [0.6, 0.5, 0.52], at: [-0.24, 0.32, -0.06], color: LEAF_DARK },
        { form: 'ball', size: [0.5, 0.4, 0.46], at: [0.02, 0.46, 0], color: LEAF },
        // The mouth, wide open.
        { form: 'ball', size: [0.6, 0.36, 0.3], at: [0, -0.06, 0.32], color: 0x2a1018 },
        ...onBothSides(
          { form: 'ball', size: [0.17, 0.2, 0.12], at: [0.17, 0.22, 0.38], color: 0xffe14a, glows: true },
          { form: 'box', size: [0.26, 0.07, 0.1], at: [0.17, 0.35, 0.38], turn: [0, 0, 0.45], color: LEAF_DARK },
          { form: 'cone', size: [0.09, 0.15, 0.07], at: [0.08, 0.08, 0.44], turn: [Math.PI, 0, 0], color: THORN, sides: 4 },
          { form: 'cone', size: [0.09, 0.15, 0.07], at: [0.2, 0.06, 0.4], turn: [Math.PI, 0, 0], color: THORN, sides: 4 },
          { form: 'cone', size: [0.09, 0.14, 0.07], at: [0.13, -0.18, 0.42], color: THORN, sides: 4 },
        ),
        { form: 'ball', size: [0.12, 0.12, 0.12], at: [0.38, 0.34, 0.2], color: 0xe0384a },
        { form: 'ball', size: [0.12, 0.12, 0.12], at: [-0.34, 0.5, 0.12], color: 0xe0384a },
        { form: 'ball', size: [0.1, 0.1, 0.1], at: [0.1, 0.64, 0.12], color: 0xe0384a },
      ],
    },
    ...vineArm(1),
    ...vineArm(-1),
    {
      name: 'legsA',
      parent: 'hips',
      at: [0, -0.26, 0],
      parts: [
        { form: 'cone', size: [0.22, 0.42, 0.22], at: [0.26, -0.1, 0.16], turn: [Math.PI - 0.3, 0, 0.35], color: ROOT, sides: 5 },
        { form: 'cone', size: [0.22, 0.42, 0.22], at: [-0.26, -0.1, -0.16], turn: [Math.PI + 0.3, 0, -0.35], color: ROOT, sides: 5 },
      ],
    },
    {
      name: 'legsB',
      parent: 'hips',
      at: [0, -0.26, 0],
      parts: [
        { form: 'cone', size: [0.22, 0.42, 0.22], at: [-0.26, -0.1, 0.16], turn: [Math.PI - 0.3, 0, -0.35], color: ROOT, sides: 5 },
        { form: 'cone', size: [0.22, 0.42, 0.22], at: [0.26, -0.1, -0.16], turn: [Math.PI + 0.3, 0, 0.35], color: ROOT, sides: 5 },
      ],
    },
  ],
  clips: {
    idle: {
      duration: 1.2,
      moves: [
        { bone: 'hips', scale: [FULL, [1.03, 0.97, 1.03], FULL] },
        { bone: 'upperarml', turn: [REST, [0, 0, 0.12], REST] },
        { bone: 'upperarmr', turn: [REST, [0, 0, -0.12], REST] },
      ],
    },
    walk: {
      duration: 0.62,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.07, 0], REST, [0, 0.07, 0], REST], turn: [[0.1, 0, 0.08], [0.1, 0, -0.08], [0.1, 0, 0.08]] },
        { bone: 'legsA', turn: [[0.4, 0, 0], [-0.4, 0, 0], [0.4, 0, 0]] },
        { bone: 'legsB', turn: [[-0.4, 0, 0], [0.4, 0, 0], [-0.4, 0, 0]] },
        { bone: 'upperarml', turn: [[-0.5, 0, 0], [0.5, 0, 0], [-0.5, 0, 0]] },
        { bone: 'upperarmr', turn: [[0.5, 0, 0], [-0.5, 0, 0], [0.5, 0, 0]] },
      ],
    },
    attack: {
      duration: 0.6,
      moves: [
        { bone: 'upperarml', turn: [REST, [-2.4, 0, 0.4], [0.7, 0, 0], REST, REST] },
        { bone: 'upperarmr', turn: [REST, [-2.4, 0, -0.4], [0.7, 0, 0], REST, REST] },
      ],
    },
    flinch: {
      duration: 0.35,
      moves: [
        { bone: 'upperarml', turn: [REST, [0, 0, 0.6], REST] },
        { bone: 'upperarmr', turn: [REST, [0, 0, -0.6], REST] },
      ],
    },
    death: {
      duration: 0.6,
      moves: [
        { bone: 'hips', scale: [FULL, [1.2, 0.7, 1.2], [1.35, 0.14, 1.35]], turn: [REST, [-0.3, 0.3, 0], [-0.1, 0.5, 0]], shift: [REST, [0, -0.1, 0], [0, -0.42, 0]] },
      ],
    },
  },
};

// Golem

const BOULDER = 0x7c8288;
const BOULDER_DARK = 0x5b6066;
const MOSS = 0x5f9440;
const CORE = 0x7dffb0;

function golemArm(side: 1 | -1): CreatureBone[] {
  const name = side > 0 ? 'l' : 'r';
  return [
    {
      name: `upperarm${name}`,
      parent: 'spine',
      at: [side * 0.5, 0.42, 0],
      parts: [
        { form: 'rock', size: [0.36, 0.34, 0.38], at: [side * 0.04, 0.04, 0], color: BOULDER },
        { form: 'rock', size: [0.22, 0.38, 0.24], at: [side * 0.1, -0.2, 0.02], color: BOULDER_DARK },
        { form: 'ball', size: [0.34, 0.12, 0.34], at: [side * 0.04, 0.2, 0], color: MOSS },
      ],
    },
    {
      name: `hand${name}`,
      parent: `upperarm${name}`,
      at: [side * 0.12, -0.42, 0.04],
      parts: [
        { form: 'rock', size: [0.42, 0.46, 0.44], at: [0, -0.12, 0.02], color: BOULDER },
        { form: 'box', size: [0.05, 0.24, 0.05], at: [side * 0.12, -0.1, 0.18], turn: [0.2, 0, side * 0.4], color: CORE, glows: true },
        { form: 'rock', size: [0.18, 0.2, 0.2], at: [side * -0.12, -0.28, 0.14], color: BOULDER_DARK },
      ],
    },
  ];
}

function golemLeg(side: 1 | -1): CreatureBone {
  return {
    name: side > 0 ? 'legl' : 'legr',
    parent: 'hips',
    at: [side * 0.2, 0, 0],
    parts: [
      { form: 'rock', size: [0.28, 0.32, 0.3], at: [0, -0.1, 0], color: BOULDER_DARK },
      { form: 'rock', size: [0.36, 0.24, 0.44], at: [side * 0.02, -0.26, 0.05], color: BOULDER },
    ],
  };
}

/** Rocks around a glowing core, with a small tree that has taken root on its back. */
export const GOLEM: CreatureDefinition = {
  bones: [
    {
      name: 'hips',
      at: [0, 0.38, 0],
      parts: [{ form: 'rock', size: [0.56, 0.34, 0.42], color: BOULDER_DARK }],
    },
    {
      name: 'spine',
      parent: 'hips',
      at: [0, 0.1, 0],
      parts: [
        { form: 'rock', size: [0.94, 0.72, 0.68], at: [0, 0.3, 0], color: BOULDER },
        { form: 'rock', size: [0.5, 0.4, 0.4], at: [0.2, 0.46, -0.16], turn: [0.4, 0.3, 0], color: BOULDER_DARK },
        { form: 'gem', size: [0.26, 0.34, 0.16], at: [0, 0.28, 0.32], color: CORE, glows: true },
        { form: 'box', size: [0.05, 0.26, 0.05], at: [0.22, 0.36, 0.28], turn: [0, 0.4, -0.8], color: CORE, glows: true },
        { form: 'box', size: [0.05, 0.22, 0.05], at: [-0.22, 0.2, 0.28], turn: [0, -0.4, -0.7], color: CORE, glows: true },
        { form: 'ball', size: [0.5, 0.16, 0.4], at: [-0.12, 0.62, -0.08], color: MOSS },
        { form: 'tube', size: [0.07, 0.34, 0.07], at: [-0.2, 0.78, -0.16], turn: [-0.1, 0, 0.15], color: 0x6b4a2e, sides: 5 },
        { form: 'ball', size: [0.34, 0.3, 0.34], at: [-0.23, 1.02, -0.18], color: LEAF },
        { form: 'ball', size: [0.22, 0.2, 0.22], at: [-0.1, 0.94, -0.12], color: LEAF_LIGHT },
      ],
    },
    {
      name: 'head',
      parent: 'spine',
      at: [0, 0.6, 0.2],
      parts: [
        { form: 'rock', size: [0.42, 0.32, 0.38], at: [0, 0.06, 0.04], color: BOULDER },
        { form: 'box', size: [0.4, 0.09, 0.14], at: [0, 0.16, 0.18], turn: [0.2, 0, 0], color: BOULDER_DARK },
        { form: 'box', size: [0.26, 0.1, 0.12], at: [0, -0.08, 0.16], color: BOULDER_DARK },
        ...onBothSides({ form: 'ball', size: [0.1, 0.08, 0.06], at: [0.1, 0.06, 0.23], color: CORE, glows: true }),
      ],
    },
    ...golemArm(1),
    ...golemArm(-1),
    golemLeg(1),
    golemLeg(-1),
  ],
  clips: {
    idle: {
      duration: 2.4,
      moves: [
        { bone: 'spine', scale: [FULL, [1.03, 1.02, 1.03], FULL] },
        { bone: 'upperarml', turn: [REST, [0, 0, 0.08], REST] },
        { bone: 'upperarmr', turn: [REST, [0, 0, -0.08], REST] },
      ],
    },
    walk: {
      duration: 1.2,
      moves: [
        { bone: 'hips', shift: [REST, [0, 0.05, 0], REST, [0, 0.05, 0], REST], turn: [[0.06, 0.14, 0.08], [0.06, -0.14, -0.08], [0.06, 0.14, 0.08]] },
        { bone: 'spine', turn: [[0, -0.2, -0.05], [0, 0.2, 0.05], [0, -0.2, -0.05]] },
        { bone: 'legl', turn: [[-0.6, 0, 0], [0.6, 0, 0], [-0.6, 0, 0]] },
        { bone: 'legr', turn: [[0.6, 0, 0], [-0.6, 0, 0], [0.6, 0, 0]] },
        { bone: 'upperarml', turn: [[0.5, 0, 0], [-0.5, 0, 0], [0.5, 0, 0]] },
        { bone: 'upperarmr', turn: [[-0.5, 0, 0], [0.5, 0, 0], [-0.5, 0, 0]] },
      ],
    },
    // Both fists, from above the head to the ground.
    attack: {
      duration: 1,
      moves: [
        { bone: 'spine', turn: [REST, [-0.35, 0, 0], [0.75, 0, 0], [0.6, 0, 0], REST] },
        { bone: 'upperarml', turn: [REST, [-2.7, 0, -0.3], [-0.9, 0, -0.3], [-0.8, 0, -0.2], REST] },
        { bone: 'upperarmr', turn: [REST, [-2.7, 0, 0.3], [-0.9, 0, 0.3], [-0.8, 0, 0.2], REST] },
        { bone: 'head', turn: [REST, [-0.3, 0, 0], [-0.4, 0, 0], [-0.3, 0, 0], REST] },
      ],
    },
    flinch: { duration: 0.35, moves: [{ bone: 'head', turn: [REST, [-0.35, 0.2, 0], REST] }] },
    // Falls apart into a heap.
    death: {
      duration: 1.2,
      moves: [
        { bone: 'hips', shift: [REST, [0, -0.08, 0], [0, -0.24, 0], [0, -0.26, 0]] },
        { bone: 'spine', turn: [REST, [0.2, 0, 0.1], [0.9, 0.3, 0.3], [1, 0.3, 0.3]], shift: [REST, REST, [0, -0.1, 0.1], [0, -0.14, 0.12]] },
        { bone: 'head', turn: [REST, [0.3, 0, 0.2], [1.2, 0, 1], [1.2, 0, 1.2]], shift: [REST, REST, [0.1, -0.1, 0.1], [0.16, -0.2, 0.2]] },
        { bone: 'upperarml', turn: [REST, [-0.4, 0, 0.5], [-1.4, 0, 1], [-1.5, 0, 1.1]] },
        { bone: 'upperarmr', turn: [REST, [-0.2, 0, -0.5], [-1.2, 0, -1], [-1.3, 0, -1.1]] },
      ],
    },
  },
};
