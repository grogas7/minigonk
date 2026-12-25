import * as THREE from 'three';
import type { ClipCut } from '../data/models';

/** Frames per second at which the clips are cut. */
const CLIP_RATE = 30;

/** From the hips downward the state's animation goes on, or the feet would slide. */
const UPPER_BODY = /^(spine|chest|head|upperarm|lowerarm|wrist|hand)/;

/** By their sources. Cutting takes a while, and every copy of a model needs the same ones. */
const cuts = new WeakMap<THREE.AnimationClip, Map<string, THREE.AnimationClip>>();

/** A part of a clip for the whole body. */
export function cutClip(clip: THREE.AnimationClip, { from, to }: ClipCut): THREE.AnimationClip {
  const name = `${clip.name}|${from}-${to}`;
  return cached(clip, name, () =>
    THREE.AnimationUtils.subclip(
      clip,
      name,
      Math.round(from * CLIP_RATE),
      Math.round(to * CLIP_RATE),
      CLIP_RATE,
    ),
  );
}

/** A part of a clip that leaves the legs alone. */
export function cutUpperBody(clip: THREE.AnimationClip, cut: ClipCut): THREE.AnimationClip {
  const part = cutClip(clip, cut);
  return cached(clip, `${part.name}|upper`, () => withoutLegs(part.clone()));
}

/** What a clip adds to its first pose, from the hips upward. */
export function cutFlinch(clip: THREE.AnimationClip): THREE.AnimationClip {
  return cached(clip, 'flinch', () => {
    const flinch = withoutLegs(clip.clone());
    return THREE.AnimationUtils.makeClipAdditive(flinch, 0, flinch.clone(), CLIP_RATE);
  });
}

function withoutLegs(clip: THREE.AnimationClip): THREE.AnimationClip {
  const hips = clip.tracks.find(({ name }) => name === 'hips.quaternion');
  clip.tracks = clip.tracks
    .filter(({ name }) => UPPER_BODY.test(name))
    .map((track) => (hips && track.name === 'spine.quaternion' ? turnWith(hips, track) : track));
  return clip;
}

/**
 * The spine hangs on the hips and has to turn for them, or the arms would aim past the target.
 * In the bind pose, the hips do not turn.
 */
function turnWith(hips: THREE.KeyframeTrack, spine: THREE.KeyframeTrack): THREE.KeyframeTrack {
  // Whichever does not move has only two keys.
  const { times } = hips.times.length > spine.times.length ? hips : spine;
  const values = new Float32Array(times.length * 4);
  const turn = new THREE.Quaternion();
  times.forEach((time, i) => {
    rotationAt(hips, time, turn).multiply(rotationAt(spine, time, bend)).toArray(values, i * 4);
  });
  return new THREE.QuaternionKeyframeTrack(spine.name, times, values);
}

const bend = new THREE.Quaternion();
const next = new THREE.Quaternion();

function rotationAt(
  { times, values }: THREE.KeyframeTrack,
  time: number,
  target: THREE.Quaternion,
): THREE.Quaternion {
  const after = times.findIndex((key) => key >= time);
  const end = after === -1 ? times.length - 1 : after;
  const start = Math.max(0, end - 1);
  const span = (times[end] ?? 0) - (times[start] ?? 0);
  const share = span > 0 ? Math.min(1, (time - (times[start] ?? 0)) / span) : 0;
  return target.fromArray(values, start * 4).slerp(next.fromArray(values, end * 4), share);
}

function cached(
  source: THREE.AnimationClip,
  name: string,
  create: () => THREE.AnimationClip,
): THREE.AnimationClip {
  let clips = cuts.get(source);
  if (!clips) {
    clips = new Map();
    cuts.set(source, clips);
  }
  let clip = clips.get(name);
  if (!clip) {
    clip = create();
    clip.name = name;
    clips.set(name, clip);
  }
  return clip;
}
