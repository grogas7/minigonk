import * as THREE from 'three';
import type { CreatureClip, CreatureDefinition } from '../data/creatureParts';
import type { Point } from '../data/shapes';
import { createShape } from './createShape';

/** The same as the one at which `cutClips` cuts. */
const FRAMES_PER_SECOND = 30;

export type Creature = {
  readonly scene: THREE.Group;
  readonly animations: readonly THREE.AnimationClip[];
};

/** Builds a creature and its animations. Its parts hang on bones, like those of a model file. */
export function createCreature({ bones, clips }: CreatureDefinition): Creature {
  const scene = new THREE.Group();
  const nodes = new Map<string, THREE.Bone>();
  for (const { name, parent, at, parts } of bones) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(...at);
    bone.add(createShape(parts));
    (parent === undefined ? scene : expect(nodes, parent)).add(bone);
    nodes.set(name, bone);
  }
  return {
    scene,
    animations: Object.entries(clips).map(([name, clip]) => createClip(name, clip, nodes)),
  };
}

function createClip(
  name: string,
  { duration, moves, isEven = false }: CreatureClip,
  bones: ReadonlyMap<string, THREE.Bone>,
): THREE.AnimationClip {
  // Several keys per pose, because the way from one to the next should start and end gently.
  const frames = Math.round(duration * FRAMES_PER_SECOND);
  const times = Array.from({ length: frames + 1 }, (_, frame) => frame / FRAMES_PER_SECOND);
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const tracks = moves.flatMap(({ bone, turn, shift, scale }) => {
    const { position } = expect(bones, bone);
    const sample = (poses: readonly Point[], convert: (pose: Point) => readonly number[]) =>
      times.flatMap((_, frame) => convert(poseAt(poses, frame / frames, isEven)));
    return [
      turn &&
        new THREE.QuaternionKeyframeTrack(
          `${bone}.quaternion`,
          times,
          sample(turn, (pose) => quaternion.setFromEuler(euler.set(...pose)).toArray()),
        ),
      shift &&
        new THREE.VectorKeyframeTrack(
          `${bone}.position`,
          times,
          sample(shift, ([x, y, z]) => [position.x + x, position.y + y, position.z + z]),
        ),
      scale && new THREE.VectorKeyframeTrack(`${bone}.scale`, times, sample(scale, (pose) => pose)),
    ].filter((track) => track !== undefined);
  });
  return new THREE.AnimationClip(name, duration, tracks);
}

/** `share` is the part of the clip that has passed, from 0 to 1. */
function poseAt(poses: readonly Point[], share: number, isEven: boolean): Point {
  const place = share * (poses.length - 1);
  const index = Math.min(Math.floor(place), poses.length - 2);
  const from = poses[index] ?? poses[0];
  const to = poses[index + 1] ?? from;
  if (!from || !to) {
    throw new Error('A move has no poses');
  }
  const blend = isEven ? place - index : THREE.MathUtils.smoothstep(place - index, 0, 1);
  const mix = (a: number, b: number): number => THREE.MathUtils.lerp(a, b, blend);
  return [mix(from[0], to[0]), mix(from[1], to[1]), mix(from[2], to[2])];
}

function expect(bones: ReadonlyMap<string, THREE.Bone>, name: string): THREE.Bone {
  const bone = bones.get(name);
  if (!bone) {
    throw new Error(`There is no bone "${name}"`);
  }
  return bone;
}
