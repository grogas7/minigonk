import * as THREE from 'three';
import type { AssetLoader } from '../core/AssetLoader';
import type { EventBus } from '../core/EventBus';
import type { PlayerStats } from '../core/PlayerStats';
import { LEVEL_UP_SHAKE, PLAYER_HIT_SHAKE } from '../data/effects';
import { PLAYER_TINT_MATERIAL, PLAYER_WEAPON_MOUNT } from '../data/models';
import {
  PLAYER_HIT_COLOR,
  PLAYER_HIT_FLASH_DURATION,
  PLAYER_SIZE,
  PLAYER_START,
  PLAYER_TURN_SHARPNESS,
} from '../data/player';
import type { UpgradeDefinition } from '../data/upgrades';
import { weaponById } from '../data/weapons';
import { xpForLevel } from '../data/xpCurve';
import { AnimatedModel } from './AnimatedModel';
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

  private readonly model: AnimatedModel | null;
  /** Only used without a model. */
  private readonly fallback: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> | null = null;
  private readonly flash: HitFlash;
  private readonly events: EventBus<GameEvents>;
  /** Where the player turns to, as a rotation around Y. */
  private heading = 0;

  constructor(
    events: EventBus<GameEvents>,
    stats: PlayerStats,
    color: number,
    assets: AssetLoader,
  ) {
    this.events = events;
    this.stats = stats;
    this.model = AnimatedModel.create(assets, 'player');
    if (this.model) {
      const { object, materials } = this.model;
      for (const material of materials) {
        if (material.name === PLAYER_TINT_MATERIAL) {
          material.color.set(color);
        }
      }
      // Models stand on their origin.
      object.position.y = -PLAYER_SIZE / 2;
      attachWeapon(object, assets);
      this.model.play('idle');
      this.mesh.add(object);
    } else {
      this.fallback = new THREE.Mesh(
        new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE),
        new THREE.MeshStandardMaterial({ color }),
      );
      this.mesh.add(this.fallback);
    }
    this.flash = new HitFlash(
      this.model?.materials ?? (this.fallback ? [this.fallback.material] : []),
      PLAYER_HIT_COLOR,
      PLAYER_HIT_FLASH_DURATION,
    );
    this.mesh.position.set(PLAYER_START.x, PLAYER_START.y, PLAYER_START.z);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  get hp(): number {
    return this.stats.hp;
  }

  get maxHp(): number {
    return this.stats.maxHp;
  }

  takeDamage(amount: number): void {
    // Hits after death must not report it again.
    if (this.hp <= 0) {
      return;
    }
    this.stats.hp = Math.max(0, this.hp - amount);
    this.flash.start();

    this.events.emit('damage:dealt', { position: this.position, amount, target: 'player' });
    this.events.emit('player:damaged', this);
    this.events.emit('camera:shake', PLAYER_HIT_SHAKE);
    if (this.hp === 0) {
      this.events.emit('player:died', this);
    }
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
  canTakeUpgrade({ minLevel = 1, weaponUnlock }: UpgradeDefinition): boolean {
    return this.level >= minLevel && weaponUnlock !== this.stats.weapon.id;
  }

  applyUpgrade(upgrade: UpgradeDefinition): void {
    upgrade.apply?.(this.stats);
    if (upgrade.weaponUnlock !== undefined) {
      this.stats.equipWeapon(weaponById(upgrade.weaponUnlock));
    }
    this.events.emit('player:upgraded', this);
  }

  /** Moves along the ground plane, showing it with the pose and the direction. */
  move(dx: number, dz: number): void {
    if (dx === 0 && dz === 0) {
      this.model?.play('idle');
      return;
    }
    this.position.x += dx;
    this.position.z += dz;
    this.heading = Math.atan2(dx, dz);
    this.model?.play('walk');
  }

  dispose(): void {
    this.model?.dispose();
    this.fallback?.geometry.dispose();
    this.fallback?.material.dispose();
  }

  /** Advances the hit flash, the animation and the turn toward the heading. */
  update(dt: number): void {
    this.flash.update(dt);
    this.model?.update(dt);

    const { rotation } = this.mesh;
    const difference = this.heading - rotation.y;
    // Wrapped into half a turn either way, so that the player takes the shorter one.
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    rotation.y += turn * (1 - Math.exp(-PLAYER_TURN_SHARPNESS * dt));
  }
}

/** Puts the weapon into the hand. `object` must not be scaled or placed in the scene yet. */
function attachWeapon(object: THREE.Object3D, assets: AssetLoader): void {
  const weapon = assets.get('blaster');
  const bone = object.getObjectByName(PLAYER_WEAPON_MOUNT.bone);
  if (!weapon || !bone) {
    return;
  }
  object.updateMatrixWorld(true);
  // The bones have their own scale, which would otherwise apply to the weapon too.
  const unit = 1 / bone.getWorldScale(new THREE.Vector3()).x;
  weapon.scale.multiplyScalar(unit);
  weapon.position.fromArray(PLAYER_WEAPON_MOUNT.position).multiplyScalar(unit);
  const [x, y, z] = PLAYER_WEAPON_MOUNT.rotation;
  weapon.rotation.set(x, y, z);
  bone.add(weapon);
}
