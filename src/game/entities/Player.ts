import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import type { PlayerStats } from '../core/PlayerStats';
import { GROUND_HEIGHT } from '../data/arena';
import type { BuffDefinition } from '../data/buffs';
import {
  EVOLUTION_FLASH_COLOR,
  EVOLUTION_FLASH_DURATION,
  EVOLUTION_SHAKE,
  LEVEL_UP_SHAKE,
  PLAYER_HIT_SHAKE,
} from '../data/effects';
import type { Poison } from '../data/enemies';
import type { ItemDefinition } from '../data/items';
import type { CharacterDefinition } from '../data/characters';
import { LEFT_HAND, MODELS, RIGHT_HAND } from '../data/models';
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
  POISON_FLASH_COLOR,
  POISON_INTERVAL,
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

const MAX_DT = 1 / 30;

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
  /** Y of the ground below, on which the player stands or would land. */
  groundLevel = GROUND_HEIGHT;

  /** The visible body, which leans and bobs without moving the hit area. */
  private readonly body = new THREE.Group();
  private readonly model: AnimatedModel | null;
  private readonly assets: AssetLoader;
  private heldWeapons: readonly THREE.Object3D[] = [];
  private readonly hasFreeLeftHand: boolean;
  /** Only used without a model. */
  private readonly fallback: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> | null = null;
  private readonly flash: HitFlash;
  private readonly poisonFlash: HitFlash;
  private readonly evolutionFlash: HitFlash;
  private readonly events: EventBus<GameEvents>;
  private readonly isWeaponUnlocked: (weapon: WeaponDefinition) => boolean;
  /** Where the player turns to, as a rotation around Y. */
  private currentHeading = 0;
  private isMoving = false;
  private poisonDamage = 0; // Per second.
  private poisonTimeLeft = 0; // Seconds.
  /** Seconds until it takes HP again. */
  private poisonCooldown = 0;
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
    isWeaponUnlocked: (weapon: WeaponDefinition) => boolean,
  ) {
    this.events = events;
    this.isWeaponUnlocked = isWeaponUnlocked;
    this.stats = stats;
    this.assets = assets;
    this.hasFreeLeftHand = !MODELS[model].attachments?.some(({ bone }) => bone === LEFT_HAND);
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
    this.poisonFlash = new HitFlash(materials, POISON_FLASH_COLOR, PLAYER_HIT_FLASH_DURATION);
    this.evolutionFlash = new HitFlash(
      materials,
      EVOLUTION_FLASH_COLOR,
      EVOLUTION_FLASH_DURATION,
    );
    this.moveToStart();
    events.on('stage:entered', this.moveToStart);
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

  get weapons(): readonly WeaponDefinition[] {
    return this.stats.weapons;
  }

  /** How many more kinds of items there is room for. */
  get itemRoom(): number {
    return Math.max(0, this.stats.itemSlots - this.stats.usedItemSlots);
  }

  get isPoisoned(): boolean {
    return this.poisonTimeLeft > 0;
  }

  takeDamage(amount: number): void {
    // Hits after death must not report it again.
    if (this.isDead || this.isShielded) {
      return;
    }
    if (Math.random() < this.stats.dodgeChance) {
      this.events.emit('player:dodged', this);
      return;
    }
    this.flash.start();
    this.model?.flinch();
    this.loseHp(amount);
    this.events.emit('player:damaged', this);
    this.events.emit('camera:shake', PLAYER_HIT_SHAKE);
    this.reportDeath();
  }

  /** Of several poisons, only the strongest one works, and each of them starts the time anew. */
  poison({ damagePerSecond, duration }: Poison): void {
    if (this.isDead || this.isShielded) {
      return;
    }
    this.poisonDamage = this.isPoisoned
      ? Math.max(this.poisonDamage, damagePerSecond)
      : damagePerSecond;
    if (!this.isPoisoned) {
      this.poisonCooldown = POISON_INTERVAL;
    }
    this.poisonTimeLeft = duration;
  }

  /** Moves the arms for a shot or a pulse of a weapon. */
  attack(weapon: WeaponDefinition): void {
    const duration = Math.min(ATTACK_DURATION, 1 / this.stats.fireRateOf(weapon));
    this.model?.attack(weapon.attack, duration);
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
    this.xp += amount * this.stats.xpGain;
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

  /** Whether the upgrade can be offered at the current level and with the current weapons. */
  canTakeUpgrade(upgrade: UpgradeDefinition): boolean {
    const { stats } = this;
    switch (upgrade.kind) {
      case 'tome':
        return (
          stats.tomeLevel(upgrade.id) < upgrade.maxLevel &&
          (!upgrade.needsProjectiles || stats.weapons.some(({ kind }) => kind !== 'aura'))
        );
      case 'weapon':
        return (
          this.level >= upgrade.minLevel &&
          this.canUseWeapon(weaponById(upgrade.weapon))
        );
      case 'bonus':
        return true;
    }
  }

  /**
   * Whether a weapon can be offered: not one that is there already or still locked. Going back to
   * one that has evolved would be a dead end.
   */
  canUseWeapon(weapon: WeaponDefinition): boolean {
    return (
      this.isWeaponUnlocked(weapon) &&
      !this.stats.weapons.includes(weapon) &&
      !WEAPON_EVOLUTIONS.some(
        (evolution) => evolution.baseWeapon === weapon.id && this.stats.hasEvolved(evolution),
      )
    );
  }

  /** In a free slot, or in place of the weapon in the last one. */
  takeWeapon(weapon: WeaponDefinition): void {
    this.change((stats) => stats.addWeapon(weapon));
    this.holdWeapon();
  }

  applyUpgrade(upgrade: UpgradeDefinition): void {
    this.change((stats) => stats.applyUpgrade(upgrade));
    if (upgrade.kind === 'weapon') {
      this.holdWeapon();
    }
    if (upgrade.kind === 'tome') {
      const level = this.stats.tomeLevel(upgrade.id);
      this.events.emit('tome:learned', { tome: upgrade, level });
    }
  }

  addItem(item: ItemDefinition): void {
    this.change((stats) => stats.addItem(item));
  }

  /** With all of its copies. */
  removeItem(item: ItemDefinition): void {
    this.change((stats) => stats.removeItem(item));
  }

  /** Quests can change what the player starts with, even in the middle of a run. */
  refresh(): void {
    this.change((stats) => stats.refresh());
  }

  setBuff(buff: BuffDefinition, isActive: boolean): void {
    this.change((stats) => stats.setBuff(buff, isActive));
  }

  evolveWeapon(evolution: EvolutionDefinition): void {
    this.change((stats) => stats.evolve(evolution));
    this.holdWeapon();
    this.evolutionFlash.start();
    const { position } = this;
    const weapon = weaponById(evolution.evolvedWeapon);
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

  /** Advances the poison, the hit flash, the pose and the turn toward the heading. */
  update(dt: number): void {
    this.updatePoison(Math.min(dt, MAX_DT));
    this.evolutionFlash.update(dt);
    this.poisonFlash.update(dt);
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

  /** Changes the stats, and reports what follows from that. */
  private change(apply: (stats: PlayerStats) => void): void {
    const before = this.stats.synergies;
    apply(this.stats);
    const after = this.stats.synergies;
    this.events.emit('player:upgraded', this);
    for (const synergy of before.filter((candidate) => !after.includes(candidate))) {
      this.events.emit('synergy:ended', synergy);
    }
    for (const synergy of after.filter((candidate) => !before.includes(candidate))) {
      this.events.emit('synergy:activated', synergy);
    }
  }

  /** Every stage begins in the middle of its arena, on level ground. */
  private readonly moveToStart = (): void => {
    this.mesh.position.set(PLAYER_START.x, PLAYER_START.y, PLAYER_START.z);
    this.groundLevel = GROUND_HEIGHT;
    this.velocityY = 0;
    this.isGrounded = true;
    this.poisonTimeLeft = 0;
  };

  /** Without everything that belongs to a hit, because it happens again and again. */
  private updatePoison(dt: number): void {
    if (!this.isPoisoned || this.isDead) {
      return;
    }
    this.poisonTimeLeft = Math.max(0, this.poisonTimeLeft - dt);
    this.poisonCooldown -= dt;
    if (this.poisonCooldown > 0 || this.isShielded) {
      return;
    }
    this.poisonCooldown += POISON_INTERVAL;
    this.poisonFlash.start();
    this.loseHp(this.poisonDamage * POISON_INTERVAL);
    this.events.emit('player:poisoned', this);
    this.reportDeath();
  }

  private loseHp(amount: number): void {
    const damage = amount * (1 - this.stats.damageReduction);
    const hpLost = Math.min(this.hp, damage);
    this.stats.hp -= hpLost;
    this.events.emit('damage:dealt', {
      position: this.position,
      amount: damage,
      hpLost,
      target: 'player',
      kind: 'normal',
    });
  }

  private reportDeath(): void {
    if (this.isDead) {
      this.events.emit('player:died', this);
    }
  }

  /** Puts the models of the weapons into the hands. Whoever carries a shield only shows one. */
  private holdWeapon(): void {
    for (const weapon of this.heldWeapons) {
      weapon.removeFromParent();
    }
    this.heldWeapons = this.weapons.flatMap(({ model }, slot) => {
      const hand = [RIGHT_HAND, this.hasFreeLeftHand ? LEFT_HAND : null][slot];
      const weapon = hand ? this.assets.get(model) : null;
      if (!hand || !weapon) {
        return [];
      }
      const { position = [0, 0, 0], rotation = [0, 0, 0] } = MODELS[model].grip ?? {};
      weapon.position.set(...position);
      weapon.rotation.set(...rotation);
      this.model?.object.getObjectByName(hand)?.add(weapon);
      return [weapon];
    });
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
