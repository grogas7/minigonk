import * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import {
  DAMAGE_NUMBER_JITTER,
  DAMAGE_NUMBER_LIFETIME,
  MAX_DAMAGE_NUMBERS,
  POISON_NUMBER_COLOR,
} from '../data/effects';
import type { DamageDealt, DamageKind, GameEvents } from '../entities/GameEvents';

const ENEMY_DAMAGE_COLORS: Readonly<Record<DamageKind, string>> = {
  normal: '#fff',
  crit: '#fc3',
  poison: POISON_NUMBER_COLOR,
};
const PLAYER_DAMAGE_COLOR = '#f33';
const DODGE_TEXT = 'ISKA';
const DODGE_COLOR = '#a9f3ff';
/** Multiples of the size at which the pixel font is sharp. */
const FONT_SIZE = '32px';
const CRIT_FONT_SIZE = '48px';

// Identical animations: switching between them restarts a reused element without
// forcing a reflow.
const ANIMATIONS = ['damage-number-a', 'damage-number-b'] as const;
const KEYFRAMES =
  '{from{transform:translate(-50%,-50%);opacity:1}' +
  '50%{opacity:1}' +
  'to{transform:translate(-50%,-50%) translateY(-48px);opacity:0}}';
/** Critical hits pop up before they float away. */
const CRIT_ANIMATIONS = ['crit-number-a', 'crit-number-b'] as const;
const CRIT_KEYFRAMES =
  '{from{transform:translate(-50%,-50%) scale(0.5);opacity:1}' +
  '15%{transform:translate(-50%,-50%) scale(1.3)}' +
  '35%{transform:translate(-50%,-50%) scale(1)}' +
  '60%{opacity:1}' +
  'to{transform:translate(-50%,-50%) translateY(-48px) scale(1);opacity:0}}';

type DamageNumber = {
  /** Follows the hit's position on screen. */
  readonly anchor: HTMLDivElement;
  /** Floats up from the anchor, so the animation and the tracking do not clash. */
  readonly label: HTMLDivElement;
  readonly position: THREE.Vector3;
  animationIndex: 0 | 1;
  visible: boolean;
};

/** Numbers floating up from every hit, drawn from a fixed pool of DOM elements. */
export class DamageNumbers {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly element: HTMLDivElement;
  private readonly numbers: readonly DamageNumber[];
  private readonly projected = new THREE.Vector3();
  private nextIndex = 0;
  // Cached, because reading the size between DOM writes can force a layout per hit.
  private width = window.innerWidth;
  private height = window.innerHeight;

  constructor(events: EventBus<GameEvents>, camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;inset:0;overflow:hidden;contain:strict;pointer-events:none;';

    const style = document.createElement('style');
    style.textContent = [
      ...ANIMATIONS.map((name) => `@keyframes ${name}${KEYFRAMES}`),
      ...CRIT_ANIMATIONS.map((name) => `@keyframes ${name}${CRIT_KEYFRAMES}`),
    ].join('');
    this.element.append(style);

    this.numbers = Array.from({ length: MAX_DAMAGE_NUMBERS }, createDamageNumber);
    this.element.append(...this.numbers.map(({ anchor }) => anchor));
    document.body.append(this.element);

    events.on('damage:dealt', this.show);
    events.on('player:dodged', ({ position }) => {
      this.write(position, DODGE_TEXT, DODGE_COLOR, false, true);
    });
  }

  /** Keeps the numbers at their place in the world while the camera moves. */
  update(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    // The camera has just moved, but its matrices are only refreshed on render.
    this.camera.updateMatrixWorld();
    for (const number of this.numbers) {
      if (number.visible) {
        this.place(number);
      }
    }
  }

  dispose(): void {
    this.element.remove();
  }

  private readonly show = ({ position, amount, target, kind }: DamageDealt): void => {
    const isPlayer = target === 'player';
    // Upgrades produce fractional damage.
    const text = `${Math.round(amount * 10) / 10}`;
    const color = isPlayer ? PLAYER_DAMAGE_COLOR : ENEMY_DAMAGE_COLORS[kind];
    this.write(position, text, color, kind === 'crit', isPlayer);
  };

  private write(
    position: Readonly<THREE.Vector3>,
    text: string,
    color: string,
    isCrit: boolean,
    isImportant: boolean,
  ): void {
    // All numbers live equally long, so the next one is always the oldest. When the pool is
    // exhausted, only what happens to the player is important enough to cut it short.
    const number = this.numbers[this.nextIndex];
    if (!number || (number.visible && !isImportant)) {
      return;
    }
    this.nextIndex = (this.nextIndex + 1) % this.numbers.length;

    number.position.copy(position);
    // Keeps simultaneous hits on one target, such as shotgun pellets, readable.
    number.position.x += THREE.MathUtils.randFloatSpread(2 * DAMAGE_NUMBER_JITTER);
    number.position.z += THREE.MathUtils.randFloatSpread(2 * DAMAGE_NUMBER_JITTER);

    const { anchor, label } = number;
    label.textContent = text;
    label.style.color = color;
    label.style.fontSize = isCrit ? CRIT_FONT_SIZE : FONT_SIZE;
    number.animationIndex = number.animationIndex === 0 ? 1 : 0;
    label.style.animationName = (isCrit ? CRIT_ANIMATIONS : ANIMATIONS)[number.animationIndex];
    // Not hidden behind the other numbers of a crowd.
    anchor.style.zIndex = isCrit ? '1' : '0';
    anchor.style.display = 'block';
    number.visible = true;
    // Not left to `update`, which no longer runs after the hit that ends the run.
    this.place(number);
  }

  private place({ position, anchor }: DamageNumber): void {
    this.projected.copy(position).project(this.camera);
    // Points behind the camera would show up mirrored in front of it.
    anchor.style.visibility = this.projected.z > 1 ? 'hidden' : 'visible';
    const x = (this.projected.x + 1) * 0.5 * this.width;
    const y = (1 - this.projected.y) * 0.5 * this.height;
    anchor.style.transform = `translate(${x}px,${y}px)`;
  }
}

function createDamageNumber(): DamageNumber {
  const anchor = document.createElement('div');
  anchor.style.cssText = 'position:absolute;top:0;left:0;display:none;will-change:transform;';

  const label = document.createElement('div');
  label.style.cssText =
    'position:absolute;white-space:nowrap;font:700 32px/1 var(--font);' +
    'text-shadow:var(--outline);' +
    `animation:${DAMAGE_NUMBER_LIFETIME}s ease-out forwards;`;
  anchor.append(label);

  const number: DamageNumber = {
    anchor,
    label,
    position: new THREE.Vector3(),
    animationIndex: 0,
    visible: false,
  };
  label.addEventListener('animationend', () => {
    anchor.style.display = 'none';
    number.visible = false;
  });
  return number;
}
