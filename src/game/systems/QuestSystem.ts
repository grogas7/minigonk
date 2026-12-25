import type { EventBus } from '../core/EventBus';
import type { MetaProgress } from '../core/MetaProgress';
import type { CharacterDefinition } from '../data/characters';
import { QUESTS } from '../data/quests';
import type { QuestDefinition, QuestTask } from '../data/quests';
import { baseWeaponOf } from '../data/weaponEvolutions';
import type { Enemy } from '../entities/Enemy';
import type { GameEvents } from '../entities/GameEvents';

const MAX_DT = 1 / 30;
/** Writing to the storage takes a while, and most of the progress comes in tiny steps. */
const SAVE_INTERVAL = 2; // Seconds.

type TaskOf<Kind extends QuestTask['kind']> = Extract<QuestTask, { readonly kind: Kind }>;

/** Counts what the player does toward the quests. `MetaProgress` keeps it and pays the rewards. */
export class QuestSystem {
  /** Those that this run has completed. */
  readonly completed: QuestDefinition[] = [];

  private readonly meta: MetaProgress;
  private readonly events: EventBus<GameEvents>;
  /** Exact, unlike the whole numbers that are saved. */
  private readonly progress = new Map<QuestDefinition, number>();
  private hasChanged = false;
  private saveCooldown = SAVE_INTERVAL;

  constructor(
    meta: MetaProgress,
    events: EventBus<GameEvents>,
    character: CharacterDefinition,
  ) {
    this.meta = meta;
    this.events = events;
    for (const quest of QUESTS) {
      this.progress.set(quest, meta.getQuestProgress(quest));
    }

    events.on('damage:dealt', ({ target, hpLost, kind }) => {
      if (target === 'enemy') {
        this.count('deal-damage', hpLost);
        if (kind === 'crit') {
          this.count('land-crit', 1);
        }
      }
    });
    events.on('enemy:died', (enemy) => {
      this.count('kill', 1, (task) => isWanted(enemy, task));
    });
    events.on('chest:opened', () => this.count('open-chest', 1));
    events.on('item:collected', () => this.count('collect-item', 1));
    events.on('structure:discovered', () => this.count('discover', 1));
    events.on('structure:used', ({ structure }) => {
      this.count('use-structure', 1, (task) => task.structure === structure.id);
    });
    events.on('player:evolve', () => this.count('evolve', 1));
    events.on('synergy:activated', () => this.count('combine', 1));
    events.on('streak:reached', ({ streak }) => this.reach('reach-streak', streak));
    events.on('player:levelup', ({ level }) => this.reach('reach-level', level));
    events.on('run:won', ({ biome, tier }) => {
      this.count(
        'win',
        1,
        (task) =>
          (task.character ?? character.id) === character.id &&
          (task.biome ?? biome.id) === biome.id &&
          (task.tier ?? tier.number) === tier.number,
      );
      this.save();
    });
    events.on('player:died', () => this.save());
  }

  update(dt: number): void {
    this.saveCooldown -= Math.min(dt, MAX_DT);
    if (this.saveCooldown <= 0) {
      this.saveCooldown = SAVE_INTERVAL;
      this.save();
    }
  }

  private count<Kind extends QuestTask['kind']>(
    kind: Kind,
    amount: number,
    matches: (task: TaskOf<Kind>) => boolean = () => true,
  ): void {
    for (const [quest, progress] of this.progress) {
      if (isTaskOf(quest.task, kind) && progress < quest.goal && matches(quest.task)) {
        this.advance(quest, progress + amount);
      }
    }
  }

  /** For quests that count the best value instead of a sum. */
  private reach(kind: 'reach-streak' | 'reach-level', value: number): void {
    for (const [quest, progress] of this.progress) {
      if (quest.task.kind === kind && progress < quest.goal && value > progress) {
        this.advance(quest, value);
      }
    }
  }

  private advance(quest: QuestDefinition, progress: number): void {
    this.progress.set(quest, progress);
    this.hasChanged = true;
    if (this.meta.setQuestProgress(quest, progress)) {
      this.completed.push(quest);
      this.events.emit('quest:completed', quest);
    }
  }

  private save(): void {
    if (this.hasChanged) {
      this.hasChanged = false;
      this.meta.save();
    }
  }
}

function isTaskOf<Kind extends QuestTask['kind']>(
  task: QuestTask,
  kind: Kind,
): task is TaskOf<Kind> {
  return task.kind === kind;
}

function isWanted(
  { isElite, isBoss, definition, lastWeapon }: Enemy,
  { target, weapon }: TaskOf<'kill'>,
): boolean {
  const isTarget =
    target === undefined ||
    (target === 'elite' && isElite) ||
    (target === 'boss' && isBoss) ||
    (target === 'hidden-boss' && definition.bossRank === 'hidden');
  const isWeapon =
    weapon === undefined || (lastWeapon !== null && baseWeaponOf(lastWeapon.id) === weapon);
  return isTarget && isWeapon;
}
