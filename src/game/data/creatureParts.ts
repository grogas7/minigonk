import type { Point, ShapePart } from './shapes';

/** A joint, which everything that hangs on it turns around. */
export type CreatureBone = {
  /**
   * An attack and a flinch only move those whose names begin like the bones above the hips, such as
   * `spine`, `head`, `upperarm` or `hand`; see `core/cutClips`.
   */
  readonly name: string;
  /** Defaults to the creature itself. */
  readonly parent?: string;
  /** Relative to the parent. */
  readonly at: Point; // Units.
  /** Relative to the bone. */
  readonly parts: readonly ShapePart[];
};

/** Poses of a bone, spread evenly over the clip. All of them are relative to how it rests. */
export type CreatureMove = {
  readonly bone: string;
  readonly turn?: readonly Point[]; // Euler angles in radians.
  readonly shift?: readonly Point[]; // Units.
  readonly scale?: readonly Point[]; // Factors.
};

export type CreatureClip = {
  readonly duration: number; // Seconds.
  readonly moves: readonly CreatureMove[];
  /** Goes from pose to pose at an even speed, instead of gently starting and ending each time. */
  readonly isEven?: boolean;
};

export type CreatureClipName = 'idle' | 'walk' | 'attack' | 'flinch' | 'death';

/** An animated model without a file. It faces +Z, and its hit area is one unit wide. */
export type CreatureDefinition = {
  readonly bones: readonly CreatureBone[];
  readonly clips: Readonly<Record<CreatureClipName, CreatureClip>>;
};

export const REST: Point = [0, 0, 0];
export const FULL: Point = [1, 1, 1];
export const EYE = 0xffc02a;
export const DARK = 0x1a1420;
export const THORN = 0xf4ead0;

/** The same part on the other side. */
export function mirrored(part: ShapePart): ShapePart {
  const { at: [x, y, z] = REST, turn: [turnX, turnY, turnZ] = REST } = part;
  return { ...part, at: [-x, y, z], turn: [turnX, -turnY, -turnZ] };
}

export function onBothSides(...parts: readonly ShapePart[]): ShapePart[] {
  return [...parts, ...parts.map(mirrored)];
}
