import type * as THREE from 'three';
import type { EventBus } from '../core/EventBus';
import { pickRandom } from '../core/pickRandom';
import type { Terrain } from '../core/Terrain';
import { CHESTS } from '../data/arena';
import { CHEST_OPEN_DISTANCE, CHEST_SKILL_CHANCE, ITEMS, RARITIES } from '../data/items';
import type { ItemDefinition, ItemRarity } from '../data/items';
import { Chest } from '../entities/Chest';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';
import type { Player } from '../entities/Player';
import type { SkillSystem } from './SkillSystem';

const MAX_DT = 1 / 30;

/** Owns the chests, opens them near the player and hands out what is inside. */
export class ItemSystem {
  private readonly scene: THREE.Scene;
  private readonly terrain: Terrain;
  private readonly player: Player;
  private readonly events: EventBus<GameEvents>;
  private readonly skills: SkillSystem;
  private readonly chests: Chest[];
  /** How often each item was found, by its id. */
  private readonly counts = new Map<string, number>();

  constructor(
    scene: THREE.Scene,
    player: Player,
    events: EventBus<GameEvents>,
    terrain: Terrain,
    skills: SkillSystem,
  ) {
    this.scene = scene;
    this.terrain = terrain;
    this.player = player;
    this.events = events;
    this.skills = skills;
    this.chests = CHESTS.map((placement) => new Chest(placement, terrain));
    scene.add(...this.chests.map(({ root }) => root));
    events.on('enemy:died', this.dropChest);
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
        // Includes the height, so that nobody opens a chest from below its platform.
        chest.position.distanceTo(this.player.position) < CHEST_OPEN_DISTANCE
      ) {
        this.open(chest);
      }
    }
  }

  /** Only elites leave chests, and only for lucky players. */
  private readonly dropChest = ({ isElite, position, yaw }: Enemy): void => {
    if (isElite && Math.random() < this.player.stats.luck) {
      const chest = new Chest({ x: position.x, z: position.z, yaw }, this.terrain);
      this.chests.push(chest);
      this.scene.add(chest.root);
    }
  };

  private open(chest: Chest): void {
    chest.open();
    this.events.emit('chest:opened', chest);
    if (Math.random() < CHEST_SKILL_CHANCE) {
      this.skills.grantRandom();
      return;
    }
    const item = pickItem(this.player.stats.luck);
    if (item) {
      this.collect(item);
    }
  }

  private collect(item: ItemDefinition): void {
    const count = (this.counts.get(item.id) ?? 0) + 1;
    this.counts.set(item.id, count);
    this.player.applyItem(item);
    this.events.emit('item:collected', { item, count });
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
