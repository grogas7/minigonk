import { HIGHLAND_HEIGHT } from './arena';
import type { GroundId, HillNoise, PropGroup, Relief } from './arena';

/** The light and the sky, which change from one stage of a biome to the next. */
export type Mood = {
  readonly skyColor: number; // Straight up.
  /** Of the sky at the horizon and of the fog, so that the ground fades into the sky. */
  readonly horizonColor: number;
  /** Of the peaks. Their feet have the color of the horizon, as if they stood in the fog. */
  readonly mountainColors: readonly [back: number, front: number];
  readonly sunColor: number;
  readonly sunIntensity: number;
  /** From above and from below, which makes up for the weak sun. */
  readonly skyLightColor: number;
  readonly groundLightColor: number;
  readonly skyLightIntensity: number;
};

export type RockColors = {
  /** Factors on the colors of the models, which are gray. */
  readonly tint: readonly [red: number, green: number, blue: number];
  /** What covers the level faces. */
  readonly cover: number;
  /** Of the steep sides of the hills. */
  readonly wall: number;
  readonly darkWall: number;
  /** Of the landmarks. */
  readonly stone: number;
  readonly darkStone: number;
};

/** What a biome looks like. */
export type Scenery = {
  readonly ground: GroundId;
  /** Instead of the one of the ground, see `GroundDefinition`. */
  readonly groundTint?: number;
  /** Multiplied with the ground: in the hollows, in between and on the hills. */
  readonly groundColors: { readonly low: number; readonly plain: number; readonly high: number };
  readonly hills: HillNoise;
  /** What rises from the hills. */
  readonly relief: Relief;
  readonly rock: RockColors;
  /** Placed in this order, so the ones that need the most space come first. */
  readonly propGroups: readonly PropGroup[];
  readonly fireflyColor: number;
  /** One for each stage. */
  readonly moods: readonly [Mood, Mood, Mood];
};

export const FOREST_SCENERY: Scenery = {
  ground: 'meadow',
  // Grass and dirt.
  groundColors: { low: 0x8fc27a, plain: 0xffffff, high: 0xc9a27c },
  hills: { height: 2.8, hillSize: 30, octaves: 3, lacunarity: 2.2, gain: 0.3 },
  // Meadows on top of rocky hills, one above the other.
  relief: {
    plateaus: {
      count: 18,
      radius: { min: 6, max: 14 },
      height: { min: 3.4, max: 6 },
      cliffRun: 0.5,
      tierChance: 0.6,
    },
    hilltopLandmarks: 3,
    mounds: { count: 7, radius: { min: 9, max: 14 }, height: { min: 2, max: 3.4 } },
  },
  rock: {
    tint: [1, 1, 1],
    cover: 0x55703c,
    wall: 0x7d7a72,
    darkWall: 0x5a5e60,
    stone: 0x9b9a92,
    darkStone: 0x6f7378,
  },
  propGroups: [
    // The hilltops come first: there is little space on them, and the others fit elsewhere.
    {
      props: ['rock', 'rock', 'crag'],
      count: 43,
      minSize: 3,
      maxSize: 6,
      separation: 5,
      minGround: HIGHLAND_HEIGHT,
    },
    {
      props: ['pine', 'pine', 'pine', 'tree'],
      count: 37,
      minSize: 8,
      maxSize: 15,
      separation: 9,
    },
    {
      props: ['tree', 'tree', 'tree', 'pine'],
      count: 35,
      minSize: 8,
      maxSize: 15,
      separation: 9,
    },
    {
      props: ['rock'],
      count: 43,
      minSize: 3,
      maxSize: 6,
      separation: 5,
    },
    // Between the islands, so that the way from one to the next is not bare.
    {
      props: ['tree', 'pine'],
      count: 180,
      minSize: 1,
      maxSize: 3,
      separation: 5,
    },
    { props: ['pillar'], count: 67, minSize: 1, maxSize: 1, separation: 12 },
    { props: ['bush'], count: 576, minSize: 1, maxSize: 1, separation: 5 },
    { props: ['pebble'], count: 1056, minSize: 1, maxSize: 1 },
    { props: ['grassTuft'], count: 4800, minSize: 1, maxSize: 1, isGroundCover: true },
    {
      props: ['flower'],
      count: 134,
      minSize: 1,
      maxSize: 1,
      separation: 6,
      beside: ['tree', 'pine'],
    },
  ],
  fireflyColor: 0xffd36a,
  moods: [
    {
      skyColor: 0x0a1a3c,
      horizonColor: 0x143f48,
      mountainColors: [0x1e4a57, 0x0a1f29],
      sunColor: 0xffd4a0,
      sunIntensity: 1.2,
      skyLightColor: 0x9dbbe8,
      groundLightColor: 0xd99e4a,
      skyLightIntensity: 2.4,
    },
    // Sunset.
    {
      skyColor: 0x2b1c4e,
      horizonColor: 0x6e3d3c,
      mountainColors: [0x5e3448, 0x261529],
      sunColor: 0xffa468,
      sunIntensity: 1.25,
      skyLightColor: 0xbf9fd4,
      groundLightColor: 0xe0924c,
      skyLightIntensity: 2.3,
    },
    // Night.
    {
      skyColor: 0x040818,
      horizonColor: 0x0f2338,
      mountainColors: [0x17304c, 0x060d1a],
      sunColor: 0xa9c6ff,
      sunIntensity: 1.1,
      skyLightColor: 0x7b98dc,
      groundLightColor: 0x66708e,
      skyLightIntensity: 2.2,
    },
  ],
};

export const DESERT_SCENERY: Scenery = {
  ground: 'sand',
  groundTint: 0xd6bc8a,
  // Damp sand, and the dry one of the dunes.
  groundColors: { low: 0xcf9a6a, plain: 0xffffff, high: 0xffe2a8 },
  // Wide dunes without any small bumps.
  hills: { height: 2, hillSize: 38, octaves: 2, lacunarity: 2.1, gain: 0.22 },
  // Table mountains in a sea of dunes.
  relief: {
    plateaus: {
      count: 12,
      radius: { min: 6, max: 13 },
      height: { min: 4.5, max: 8 },
      cliffRun: 0.42,
      tierChance: 0.5,
    },
    hilltopLandmarks: 2,
    mounds: { count: 0, radius: { min: 1, max: 1 }, height: { min: 0, max: 0 } },
    dunes: { height: 4.6, spacing: 40, windward: 0.7, yaw: 0.6 },
  },
  rock: {
    tint: [2.3, 1.35, 0.66],
    cover: 0xc9a468,
    wall: 0xa9764a,
    darkWall: 0x7d5236,
    stone: 0xc8a67a,
    darkStone: 0x96714e,
  },
  propGroups: [
    {
      props: ['rock', 'rock', 'crag'],
      count: 48,
      minSize: 3,
      maxSize: 6,
      separation: 5,
      minGround: HIGHLAND_HEIGHT,
    },
    // Needles of rock.
    { props: ['crag', 'crag', 'rock'], count: 53, minSize: 3, maxSize: 7, separation: 9 },
    {
      props: ['cactus'],
      count: 77,
      minSize: 3,
      maxSize: 8,
      separation: 8,
    },
    { props: ['rock'], count: 74, minSize: 2, maxSize: 6, separation: 5 },
    // What is left of the halls of the ruins.
    { props: ['pillar'], count: 55, minSize: 2, maxSize: 5, separation: 14 },
    { props: ['palm'], count: 19, minSize: 2, maxSize: 4, separation: 20, maxGround: 0 },
    { props: ['cactus'], count: 180, minSize: 1, maxSize: 1, separation: 5 },
    { props: ['dryBush'], count: 504, minSize: 1, maxSize: 1, separation: 5 },
    { props: ['bones'], count: 72, minSize: 1, maxSize: 1, separation: 14 },
    { props: ['pebble'], count: 1320, minSize: 1, maxSize: 1 },
    { props: ['dryGrass'], count: 2160, minSize: 1, maxSize: 1, isGroundCover: true },
  ],
  fireflyColor: 0xffb060,
  moods: [
    {
      skyColor: 0x2c5688,
      horizonColor: 0xa9764c,
      mountainColors: [0x966441, 0x6b412c],
      sunColor: 0xffdca8,
      sunIntensity: 1.3,
      skyLightColor: 0xc4d2e8,
      groundLightColor: 0xe6a65c,
      skyLightIntensity: 2.3,
    },
    // Sunset.
    {
      skyColor: 0x3a1c48,
      horizonColor: 0x9a4a34,
      mountainColors: [0x7c3a38, 0x3c1a24],
      sunColor: 0xff9a5c,
      sunIntensity: 1.3,
      skyLightColor: 0xc89cc0,
      groundLightColor: 0xe88a4a,
      skyLightIntensity: 2.3,
    },
    // Night.
    {
      skyColor: 0x060b22,
      horizonColor: 0x2b2c4a,
      mountainColors: [0x2e2f52, 0x0f1024],
      sunColor: 0xb4c8ff,
      sunIntensity: 1.1,
      skyLightColor: 0x8c9ce0,
      groundLightColor: 0x86789a,
      skyLightIntensity: 2.2,
    },
  ],
};

export const GRAVEYARD_SCENERY: Scenery = {
  ground: 'grass',
  groundTint: 0xa29fbe,
  // Mud and bare earth.
  groundColors: { low: 0x8a94a0, plain: 0xffffff, high: 0xb09a94 },
  hills: { height: 2.3, hillSize: 27, octaves: 3, lacunarity: 2.2, gain: 0.3 },
  // Burial mounds, and low terraces with graves on them.
  relief: {
    plateaus: {
      count: 14,
      radius: { min: 7, max: 13 },
      height: { min: 2.8, max: 5 },
      cliffRun: 0.55,
      tierChance: 0.4,
    },
    hilltopLandmarks: 3,
    mounds: { count: 29, radius: { min: 6, max: 9 }, height: { min: 2, max: 3 } },
  },
  rock: {
    tint: [0.85, 0.83, 1.02],
    cover: 0x3f4a42,
    wall: 0x5e5a6a,
    darkWall: 0x3f3d4c,
    stone: 0x7e7c8e,
    darkStone: 0x565466,
  },
  propGroups: [
    {
      props: ['rock', 'rock', 'crag'],
      count: 38,
      minSize: 3,
      maxSize: 5,
      separation: 5,
      minGround: HIGHLAND_HEIGHT,
    },
    {
      props: ['deadTree'],
      count: 48,
      minSize: 5,
      maxSize: 11,
      separation: 9,
    },
    {
      props: ['tombstone', 'tombstone', 'graveCross'],
      count: 74,
      minSize: 5,
      maxSize: 12,
      separation: 9,
    },
    {
      props: ['gravePine', 'gravePine', 'deadTree'],
      count: 22,
      minSize: 6,
      maxSize: 11,
      separation: 10,
    },
    { props: ['rock'], count: 34, minSize: 2, maxSize: 5, separation: 5 },
    { props: ['deadTree', 'gravePine'], count: 132, minSize: 1, maxSize: 2, separation: 6 },
    { props: ['tombstone', 'graveCross'], count: 108, minSize: 1, maxSize: 3, separation: 6 },
    { props: ['pillar'], count: 48, minSize: 1, maxSize: 2, separation: 14 },
    { props: ['deadBush'], count: 480, minSize: 1, maxSize: 1, separation: 5 },
    { props: ['pebble'], count: 912, minSize: 1, maxSize: 1 },
    { props: ['deadGrass'], count: 4080, minSize: 1, maxSize: 1, isGroundCover: true },
    {
      props: ['pumpkin'],
      count: 108,
      minSize: 1,
      maxSize: 1,
      separation: 9,
      beside: ['tombstone', 'graveCross'],
    },
    {
      props: ['glowcaps'],
      count: 156,
      minSize: 1,
      maxSize: 1,
      separation: 6,
      beside: ['deadTree', 'gravePine'],
    },
  ],
  fireflyColor: 0x7ce8d8,
  moods: [
    {
      skyColor: 0x0b0e20,
      horizonColor: 0x2a3143,
      mountainColors: [0x2c3448, 0x10131f],
      sunColor: 0xc2ccf2,
      sunIntensity: 1.15,
      skyLightColor: 0xa8b4e0,
      groundLightColor: 0x94889e,
      skyLightIntensity: 2.7,
    },
    // A poisonous haze.
    {
      skyColor: 0x08130f,
      horizonColor: 0x263c30,
      mountainColors: [0x28402f, 0x0d1812],
      sunColor: 0xcfe8b0,
      sunIntensity: 1.1,
      skyLightColor: 0x90c0a4,
      groundLightColor: 0x7c8a5a,
      skyLightIntensity: 2.2,
    },
    // A blood moon.
    {
      skyColor: 0x17040a,
      horizonColor: 0x45181c,
      mountainColors: [0x4a1a22, 0x1a070c],
      sunColor: 0xff9a80,
      sunIntensity: 1.2,
      skyLightColor: 0xc08898,
      groundLightColor: 0xa85a48,
      skyLightIntensity: 2.2,
    },
  ],
};
