import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import type { PlayerStats } from '../core/PlayerStats';
import { GROUND_HEIGHT } from '../data/arena';
import type { PlatformDefinition } from '../data/arena';
import {
  EVOLUTION_FLASH_COLOR,
  EVOLUTION_FLASH_DURATION,
  EVOLUTION_SHAKE,
  LEVEL_UP_SHAKE,
  PLAYER_HIT_SHAKE,
} from '../data/effects';
import type { ItemDefinition } from '../data/items';
import type { CharacterDefinition } from '../data/characters';
import { MODELS, RIGHT_HAND } from '../data/models';
import {
  ATTACK_DURATION,
  DASH_LEAN,
  HOVER_BOB_HEIGHT,
  HOVER_BOB_SPEED,
  HOVER_RING_COLOR,
  HOVER_RING_RADIUS,
  HOVER_RING_THICKNESS,
  PLAYER_HIT_COLOR,
  PLAYER_HIT_FLASH_DURATION,
  PLAYER_POSE_SHARPNESS,
  PLAYER_SIZE,
  PLAYER_START,
  PLAYER_TURN_SHARPNESS,
  SHIELD_COLOR,
  SHIELD_OPACITY,
  SHIELD_RADIUS,
} from '../data/player';
import type { UpgradeDefinition } from '../data/upgrades';
import { WEAPON_EVOLUTIONS } from '../data/weaponEvolutions';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import { weaponById } from '../data/weapons';
import type { WeaponDefinition } from '../data/weapons';
import { xpForLevel } from '../data/xpCurve';
import { AnimatedModel } from './AnimatedModel';
import type { ModelState } from './AnimatedModel';
import type { GameEvents } from './GameEvents';
import { HitFlash } from './HitFlash';

export class Player {
  /** Centered on the player's hit area. */
  readonly mesh = new THREE.Group();
  readonly radius = PLAYER_SIZE / 2;
  readonly stats: PlayerStats;
  level = 1;
  xp = 0;
  xpToNext = xpForLevel(1);
  // Written by MovementSystem.
  velocityY = 0;
  isGrounded = true;
  isHovering = false;
  isDashing = false;
  /** Takes no damage. Written by SkillSystem. */
  isShielded = false;
  /** Y of the surface below, on which the player stands or would land. */
  groundLevel = GROUND_HEIGHT;
  /** The platform below, also while on its ramp; null above the ground. */
  platform: PlatformDefinition | null = null;

  /** The visible body, which leans and bobs without moving the hit area. */
  private readonly body = new THREE.Group();
  private readonly model: AnimatedModel | null;
  private readonly assets: AssetLoader;
  private heldWeapon: THREE.Object3D | null = null;
  /** Only used without a model. */
  private readonly fallback: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> | null = null;
  private readonly flash: HitFlash;
  private readonly evolutionFlash: HitFlash;
  private readonly events: EventBus<GameEvents>;
  /** Where the player turns to, as a rotation around Y. */
  private currentHeading = 0;
  private isMoving = false;
  /** Seconds since the hover began. */
  private hoverTime = 0;
  /** Shown under the feet while hovering. */
  private readonly hoverRing = createHoverRing();
  private readonly shield = createShield();

  constructor(
    events: EventBus<GameEvents>,
    stats: PlayerStats,
    { model, color }: Pick<CharacterDefinition, 'model' | 'color'>,
    assets: AssetLoader,
  ) {
    this.events = events;
    this.stats = stats;
    this.assets = assets;
    this.model = AnimatedModel.create(assets, model);
    if (this.model) {
      const { object } = this.model;
      // Models stand on their origin.
      object.position.y = -PLAYER_SIZE / 2;
      this.holdWeapon();
      this.model.play('idle');
      this.body.add(object);
    } else {
      this.fallback = new THREE.Mesh(
        new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE),
        new THREE.MeshStandardMaterial({ color }),
      );
      this.body.add(this.fallback);
    }
    this.mesh.add(this.body, this.hoverRing, this.shield);
    const materials = this.model?.materials ?? (this.fallback ? [this.fallback.material] : []);
    this.flash = new HitFlash(materials, PLAYER_HIT_COLOR, PLAYER_HIT_FLASH_DURATION);
    this.evolutionFlash = new HitFlash(
      materials,
      EVOLUTION_FLASH_COLOR,
      EVOLUTION_FLASH_DURATION,
    );
    this.mesh.position.set(PLAYER_START.x, PLAYER_START.y, PLAYER_START.z);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  /** Where the player faces or turns to, as a rotation around Y; at 0 it is +Z. */
  get heading(): number {
    return this.currentHeading;
  }

  /** Y of the soles. */
  get feet(): number {
    return this.position.y - PLAYER_SIZE / 2;
  }

  get hp(): number {
    return this.stats.hp;
  }

  get maxHp(): number {
    return this.stats.maxHp;
  }

  get isDead(): boolean {
    return this.hp <= 0;
  }

  get weapon(): WeaponDefinition {
    return this.stats.weapon;
  }

  takeDamage(amount: number): void {
    // Hits after death must not report it again.
    if (this.isDead || this.isShielded) {
      return;
    }
    const damage = amount * (1 - this.stats.damageReduction);
    const hpLost = Math.min(this.hp, damage);
    this.stats.hp -= hpLost;
    this.flash.start();
    this.model?.flinch();

    this.events.emit('damage:dealt', {
      position: this.position,
      amount: damage,
      hpLost,
      target: 'player',
    });
    this.events.emit('player:damaged', this);
    this.events.emit('camera:shake', PLAYER_HIT_SHAKE);
    if (this.isDead) {
      this.events.emit('player:died', this);
    }
  }

  /** Moves the arms for a shot or a pulse of the weapon. */
  attack(): void {
    const duration = Math.min(ATTACK_DURATION, 1 / this.stats.fireRate);
    this.model?.attack(this.weapon.attack, duration);
  }

  heal(amount: number): void {
    // Shots in flight can still hit after the death, but must not bring the player back.
    if (this.isDead) {
      return;
    }
    this.stats.hp = Math.min(this.maxHp, this.hp + amount);
    this.events.emit('player:healed', this);
  }

  gainXp(amount: number): void {
    this.xp += amount;
    // A single large gain can be worth several levels.
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = xpForLevel(this.level);
      this.events.emit('player:levelup', this);
      this.events.emit('camera:shake', LEVEL_UP_SHAKE);
    }
    this.events.emit('player:xpgained', this);
  }

  /** Whether the upgrade can be offered at the current level and with the current weapon. */
  canTakeUpgrade(upgrade: UpgradeDefinition): boolean {
    const { stats } = this;
    switch (upgrade.kind) {
      case 'tome':
        return (
          stats.tomeLevel(upgrade.id) < upgrade.maxLevel &&
          (!upgrade.needsProjectiles || this.weapon.kind === 'projectile')
        );
      case 'weapon':
        return (
          this.level >= upgrade.minLevel &&
          upgrade.weapon !== stats.currentWeaponId &&
          // Going back to a weapon that has already evolved would be a dead end.
          !WEAPON_EVOLUTIONS.some(
            (evolution) =>
              evolution.baseWeapon === upgrade.weapon && stats.hasEvolved(evolution),
          )
        );
      case 'bonus':
        return true;
    }
  }

  applyUpgrade(upgrade: UpgradeDefinition): void {
    this.stats.applyUpgrade(upgrade);
    if (upgrade.kind === 'weapon') {
      this.holdWeapon();
    }
    this.events.emit('player:upgraded', this);
    if (upgrade.kind === 'tome') {
      const level = this.stats.tomeLevel(upgrade.id);
      this.events.emit('tome:learned', { tome: upgrade, level });
    }
  }

  applyItem({ apply }: ItemDefinition): void {
    apply(this.stats);
    this.events.emit('player:upgraded', this);
  }

  evolveWeapon(evolution: EvolutionDefinition): void {
    this.stats.evolve(evolution, weaponById(evolution.evolvedWeapon));
    this.holdWeapon();
    this.evolutionFlash.start();
    const { position, weapon } = this;
    this.events.emit('player:evolve', { evolution, position, weapon });
    this.events.emit('camera:shake', EVOLUTION_SHAKE);
  }

  /** Moves horizontally and turns into that direction. */
  move(dx: number, dz: number): void {
    this.isMoving = dx !== 0 || dz !== 0;
    if (!this.isMoving) {
      return;
    }
    this.position.x += dx;
    this.position.z += dz;
    this.currentHeading = Math.atan2(dx, dz);
  }

  dispose(): void {
    this.model?.dispose();
    this.fallback?.geometry.dispose();
    this.fallback?.material.dispose();
    this.hoverRing.geometry.dispose();
    this.hoverRing.material.dispose();
    this.shield.geometry.dispose();
    this.shield.material.dispose();
  }

  /** Advances the hit flash, the pose and the turn toward the heading. */
  update(dt: number): void {
    this.evolutionFlash.update(dt);
    this.flash.update(dt);
    this.model?.play(this.pose());
    this.model?.update(dt);
    this.updateBody(dt);

    const { rotation } = this.mesh;
    const difference = this.heading - rotation.y;
    // Wrapped into half a turn either way, so that the player takes the shorter one.
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    rotation.y += turn * (1 - Math.exp(-PLAYER_TURN_SHARPNESS * dt));
  }

  /** Puts the model of the current weapon into the hand. */
  private holdWeapon(): void {
    this.heldWeapon?.removeFromParent();
    const weapon = this.assets.get(this.weapon.model);
    if (weapon) {
      const { position = [0, 0, 0], rotation = [0, 0, 0] } = MODELS[this.weapon.model].grip ?? {};
      weapon.position.set(...position);
      weapon.rotation.set(...rotation);
      this.model?.object.getObjectByName(RIGHT_HAND)?.add(weapon);
    }
    this.heldWeapon = weapon;
  }

  private pose(): ModelState {
    if (this.isDead) {
      return 'dead';
    }
    if (this.isDashing) {
      return 'dash';
    }
    if (this.isHovering) {
      return 'idle';
    }
    if (!this.isGrounded) {
      return 'air';
    }
    return this.isMoving ? 'walk' : 'idle';
  }

  private updateBody(dt: number): void {
    this.hoverTime = this.isHovering ? this.hoverTime + dt : 0;
    this.hoverRing.visible = this.isHovering;
    this.shield.visible = this.isShielded;

    const { position, rotation } = this.body;
    const blend = 1 - Math.exp(-PLAYER_POSE_SHARPNESS * dt);
    const lean = this.isDashing ? DASH_LEAN : 0;
    // The sine starts at 0, which is also where the body rests without a hover.
    const bob = Math.sin(this.hoverTime * HOVER_BOB_SPEED) * HOVER_BOB_HEIGHT;
    rotation.x += (lean - rotation.x) * blend;
    position.y += (bob - position.y) * blend;
  }
}

function createHoverRing(): THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial> {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(HOVER_RING_RADIUS, HOVER_RING_THICKNESS, 8, 32),
    new THREE.MeshBasicMaterial({ color: HOVER_RING_COLOR }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -PLAYER_SIZE / 2;
  ring.visible = false;
  return ring;
}

function createShield(): THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> {
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(SHIELD_RADIUS, 24, 16),
    new THREE.MeshBasicMaterial({
      color: SHIELD_COLOR,
      transparent: true,
      opacity: SHIELD_OPACITY,
      // Or it would hide the particles and halos inside.
      depthWrite: false,
    }),
  );
  shield.visible = false;
  return shield;
}
