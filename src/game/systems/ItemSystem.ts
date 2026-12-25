import type * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import type { GroundPoint } from '../core/GroundPoint';
import { pickRandom } from '../core/pickRandom';
import { CHEST_PLACES, LANDMARK_SIZES } from '../data/arena';
import type { ChestPlacement } from '../data/arena';
import { CHEST_GLINT_DISTANCE, CHEST_GLINT_INTERVAL } from '../data/effects';
import { CHEST_OPEN_DISTANCE, CHEST_SKILL_CHANCE, ITEMS, RARITIES } from '../data/items';
import type { ItemDefinition, ItemRarity } from '../data/items';
import type { Arena } from '../entities/Arena';
import { Chest } from '../entities/Chest';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { SkillSystem } from './SkillSystem';

const MAX_DT = 1 / 30;

/** Owns the chests, opens them near the player and hands out what is inside. */
export class ItemSystem {
  private readonly scene: THREE.Scene;
  private readonly arena: Arena;
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly skills: SkillSystem;
  private readonly chests: Chest[] = [];
  /** Seconds until they sparkle again. */
  private glintCooldown = 0;

  constructor(
    scene: THREE.Scene,
    player: Player,
    events: EventBus<GameEvents>,
    arena: Arena,
    skills: SkillSystem,
  ) {
    this.scene = scene;
    this.arena = arena;
    this.player = player;
    this.events = events;
    this.skills = skills;
    this.placeChests();
    events.on('enemy:died', this.dropChest);
    events.on('stage:entered', this.placeChests);
  }

  update(dt: number): void {
    const step = Math.min(dt, MAX_DT);
    // Backwards, because chests are removed during the loop.
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const chest = this.chests[i];
      if (!chest) {
        continue;
      }
      chest.update(step);
      if (chest.isGone) {
        chest.root.removeFromParent();
        this.chests.splice(i, 1);
      } else if (
        !chest.isOpen &&
        // Includes the height, so that nobody opens a chest from below its cliff.
        chest.position.distanceTo(this.player.position) < CHEST_OPEN_DISTANCE
      ) {
        this.open(chest);
      }
    }
    this.glintCooldown -= step;
    if (this.glintCooldown <= 0) {
      this.glintCooldown = CHEST_GLINT_INTERVAL;
      this.glint();
    }
  }

  /** Closed chests sparkle, but only those that the player has almost found. */
  private glint(): void {
    for (const { isOpen, position } of this.chests) {
      if (!isOpen && position.distanceTo(this.player.position) < CHEST_GLINT_DISTANCE) {
        this.events.emit('chest:glinted', { position });
      }
    }
  }

  /**
   * At random places, instead of what is left from the stage before. Nothing points them out: the
   * player has to look for them.
   */
  private readonly placeChests = (): void => {
    for (const { root } of this.chests) {
      root.removeFromParent();
    }
    this.chests.length = 0;
    const { count, hilltopCount, hilltopHeight, minDistance, spacing } = CHEST_PLACES;
    const { clearance, maxSlope } = CHEST_PLACES;
    const { terrain, layout } = this.arena;
    const isFar = (a: GroundPoint, b: GroundPoint, distance: number): boolean =>
      Math.hypot(a.x - b.x, a.z - b.z) > distance;
    for (let i = 0; i < count; i++) {
      const spot = this.arena.pickRandomSpot(
        clearance,
        maxSlope,
        (place) =>
          isFar(place, this.player.position, minDistance) &&
          this.chests.every(({ position }) => isFar(place, position, spacing)) &&
          layout.structures.every((structure) =>
            isFar(place, structure, LANDMARK_SIZES[structure.kind].radius),
          ) &&
          (i >= hilltopCount || terrain.getHeightAt(place.x, place.z) > hilltopHeight),
      );
      if (spot) {
        this.addChest({ ...spot, yaw: Math.random() * Math.PI * 2 });
      }
    }
  };

  /** Elites leave chests for lucky players, and hidden bosses always leave a special one. */
  private readonly dropChest = ({ isElite, position, yaw, definition }: Enemy): void => {
    const placement = { x: position.x, z: position.z, yaw };
    if (definition.bossRank === 'hidden') {
      this.addChest(placement, 'epic');
    } else if (isElite && Math.random() < this.player.stats.luck) {
      this.addChest(placement);
    }
  };

  private addChest(placement: ChestPlacement, rarity: ItemRarity | null = null): void {
    const chest = new Chest(placement, this.arena.terrain, rarity);
    this.chests.push(chest);
    this.scene.add(chest.root);
  }

  private open(chest: Chest): void {
    chest.open();
    this.events.emit('chest:opened', chest);
    if (!chest.rarity && Math.random() < CHEST_SKILL_CHANCE) {
      this.skills.grantRandom();
      return;
    }
    const item = chest.rarity ? pickItemOf(chest.rarity) : pickItem(this.player.stats.luck);
    if (item) {
      this.collect(item);
    }
  }

  /** Adds an item, or lets the player decide if there is no room for it. */
  collect(item: ItemDefinition): void {
    if (!this.player.stats.hasRoomFor(item)) {
      this.events.emit('item:found', item);
      return;
    }
    this.player.addItem(item);
    this.events.emit('item:collected', { item, count: this.player.stats.itemCount(item) });
  }

  /** Gives an item away with all of its copies, and takes another one instead. */
  swap(item: ItemDefinition, given: ItemDefinition): void {
    this.player.removeItem(given);
    this.events.emit('item:lost', given);
    this.collect(item);
  }
}

/** First the rarity by its chance, then any item that has it. */
function pickItem(luck: number): ItemDefinition | undefined {
  let roll = Math.random();
  for (const rarity of ['epic', 'rare'] as const) {
    roll -= RARITIES[rarity].chance * (1 + luck);
    if (roll < 0) {
      return pickItemOf(rarity);
    }
  }
  return pickItemOf('common');
}

function pickItemOf(rarity: ItemRarity): ItemDefinition | undefined {
  return pickRandom(ITEMS.filter((item) => item.rarity === rarity));
}
