import type { EventBus } from '../core/EventBus';
import { PORTAL_COLOR } from '../data/effects';
import { RARITIES } from '../data/items';
import type { SkillDefinition } from '../data/skills';
import { KEYS } from '../data/structures';
import type { SynergyDefinition } from '../data/synergies';
import type {
  BossStatus,
  BuffStatus,
  GameEvents,
  GameStats,
  ItemCollected,
  PlayerHealth,
  PlayerItems,
  PlayerProgress,
  PlayerWeapons,
  PromptStatus,
  SkillStatus,
  StageStatus,
  TomeLearned,
} from '../entities/GameEvents';
import { BossBar } from './BossBar';
import { BuffRow } from './BuffRow';
import { ComboPopup } from './ComboPopup';
import { createElement } from './createElement';
import { createIcon } from './createIcon';
import { fillBar } from './fillBar';
import { formatTime } from './formatTime';
import { PromptLabel } from './PromptLabel';
import { describeUnlock } from './QuestPanel';
import { SkillIndicator } from './SkillIndicator';
import { SlotRow } from './SlotRow';
import { StageLabel } from './StageLabel';
import { Toasts } from './Toasts';
import { toCssColor } from './toCssColor';
import './hud.css';

const BOSS_COLOR = 0xff6152;
const STANDSTILL_COLOR = 0xa8d8ff;
const STORM_COLOR = 0xffb84d;
const QUEST_COLOR = 0x62e59a;
const SYNERGY_COLOR = 0xff8ad8; // As in `hud.css`.
/** See `hud.css`. */
const KILL_PULSES = ['kill-pulse-a', 'kill-pulse-b'] as const;

/** Read while the game runs. Everything else comes with events. */
export type HudSources = {
  readonly player: PlayerHealth & PlayerProgress & PlayerWeapons & PlayerItems;
  readonly stats: GameStats;
  readonly skill: SkillStatus;
  readonly stage: StageStatus;
  readonly boss: BossStatus;
  readonly buffs: BuffStatus;
  readonly prompt: PromptStatus;
};

export class Hud {
  private readonly element: HTMLDivElement;
  private readonly healthBar: HTMLDivElement;
  private readonly healthFill = createElement('div', 'bar__fill');
  private readonly healthLabel = createElement('div', 'bar__label');
  private readonly xpFill = createElement('div', 'bar__fill');
  private readonly levelLabel = createElement('div', 'hud__level');
  private readonly weaponLabels = createElement('div', 'hud__weapons');
  private readonly timerLabel = createElement('div', 'hud__timer');
  private readonly kills = createElement('span', '');
  private readonly killsLabel = createElement(
    'div',
    'icon-text hud__kills',
    this.kills,
    createIcon('skull'),
  );
  private shownWeapons = '';
  private killPulseIndex: 0 | 1 = 0;
  private shownKills = 0;
  /** The kills up to the latest pulse. */
  private pulsedKills = 0;
  private readonly coins = createElement('span', '');
  /** The synergies that are active, and the tomes and items of the run. */
  private readonly synergies = new SlotRow();
  private readonly tomes = new SlotRow();
  private readonly items = new SlotRow();
  private readonly skillIndicator: SkillIndicator;
  private readonly stageLabel: StageLabel;
  private readonly bossBar: BossBar;
  private readonly buffRow: BuffRow;
  private readonly promptLabel: PromptLabel;
  private readonly toasts = new Toasts();
  private readonly health: PlayerHealth;
  private readonly comboPopup = new ComboPopup();

  constructor(events: EventBus<GameEvents>, sources: HudSources) {
    const { player, stats, skill, stage, boss, buffs, prompt } = sources;
    this.health = player;
    this.skillIndicator = new SkillIndicator(skill);
    this.stageLabel = new StageLabel(stage);
    this.bossBar = new BossBar(boss);
    this.buffRow = new BuffRow(buffs);
    this.promptLabel = new PromptLabel(prompt);
    this.healthBar = createElement(
      'div',
      'bar bar--health',
      this.healthFill,
      this.healthLabel,
    );
    this.element = createElement(
      'div',
      'hud',
      createElement('div', 'bar bar--xp', this.xpFill),
      createElement(
        'div',
        'hud__status',
        this.healthBar,
        this.levelLabel,
        this.weaponLabels,
        this.buffRow.element,
      ),
      this.timerLabel,
      this.stageLabel.element,
      createElement(
        'div',
        'hud__score',
        this.killsLabel,
        createElement('div', 'icon-text icon-text--gold', this.coins, createIcon('coin')),
      ),
      createElement(
        'div',
        'hud__collection',
        this.synergies.element,
        this.tomes.element,
        this.items.element,
      ),
      this.skillIndicator.element,
      this.bossBar.element,
      this.promptLabel.element,
      this.toasts.element,
      this.comboPopup.element,
    );
    document.body.append(this.element);

    this.showHealth(player);
    this.showProgress(player);
    this.showStats(stats);
    this.showWeapons(player);
    this.items.showRoom(player.itemRoom);
    events.on('player:damaged', this.showHealth);
    events.on('player:healed', this.showHealth);
    events.on('player:poisoned', this.showHealth);
    events.on('player:upgraded', this.showHealth);
    events.on('player:upgraded', this.showWeapons);
    events.on('player:upgraded', ({ itemRoom }) => this.items.showRoom(itemRoom));
    events.on('player:xpgained', this.showProgress);
    events.on('stats:changed', this.showStats);
    events.on('item:collected', this.showItem);
    events.on('item:lost', ({ id }) => this.items.remove(id));
    events.on('synergy:activated', this.showSynergy);
    events.on('synergy:ended', ({ id }) => this.synergies.remove(id));
    events.on('tome:learned', this.showTome);
    events.on('streak:reached', this.comboPopup.show);
    events.on('skill:acquired', this.skillIndicator.showSkill);
    events.on('skill:acquired', this.announceSkill);
    events.on('boss:spawned', ({ definition: { name, bossRank } }) => {
      if (bossRank !== 'mini') {
        this.toasts.show({
          icon: 'skull',
          title: `${name} geldi!`,
          description: bossRank === 'stage' ? 'Yolu açmak için onu yen' : 'Yenene büyük ödül',
          color: BOSS_COLOR,
        });
      }
    });
    events.on('portal:opened', () => {
      this.toasts.show({
        icon: 'portal',
        title: 'Portal açıldı!',
        description: 'İçinden geçince sonraki aşama başlar',
        color: PORTAL_COLOR,
      });
    });
    events.on('structure:discovered', ({ name, description, icon, color }) => {
      this.toasts.show({ icon, title: `Gizli alan keşfedildi: ${name}`, description, color });
    });
    events.on('structure:locked', ({ name, description, icon, color }) => {
      this.toasts.show({ icon, title: `${name} kilitli`, description, color });
    });
    events.on('key:gained', ({ key, count }) => {
      const { name, icon, color, needed } = KEYS[key];
      const description = count < needed ? `${count}/${needed} toplandı` : 'Kilidi artık açılır';
      this.toasts.show({ icon, title: `${name} bulundu!`, description, color });
    });
    events.on('buff:gained', ({ name, description, icon, color }) => {
      this.toasts.show({ icon, title: name, description, color });
    });
    events.on('quest:completed', ({ name, icon, coins, unlocks }) => {
      const reward = unlocks ? `+${coins} altın ve ${describeUnlock(unlocks)}` : `+${coins} altın`;
      this.toasts.show({
        icon,
        title: `Görev tamamlandı: ${name}`,
        description: reward,
        color: QUEST_COLOR,
      });
    });
    events.on('standstill:punished', () => {
      this.toasts.show({
        icon: 'storm',
        title: 'Yerinde durma!',
        description: 'Yer değiştirene kadar yıldırımlar güçlenir',
        color: STANDSTILL_COLOR,
      });
    });
    events.on('storm:began', () => {
      this.toasts.show({
        icon: 'storm',
        title: 'Kum fırtınası!',
        description: 'Birkaç saniye önünü göremezsin',
        color: STORM_COLOR,
      });
    });
  }

  /** Only for what changes with time; everything else follows from events. */
  update(dt: number): void {
    this.skillIndicator.update();
    this.stageLabel.update();
    this.bossBar.update();
    this.buffRow.update();
    this.promptLabel.update();
    this.healthBar.classList.toggle('bar--poisoned', this.health.isPoisoned);
    this.toasts.update(dt);
    this.comboPopup.update(dt);
    this.pulseKills();
  }

  dispose(): void {
    this.element.remove();
  }

  private readonly showHealth = ({ hp, maxHp }: PlayerHealth): void => {
    fillBar(this.healthFill, hp / maxHp);
    // Elites deal fractional damage. Rounded up, so that a living player never shows 0.
    const text = `${Math.ceil(hp)} / ${maxHp}`;
    // Lifesteal heals by a fraction in every frame, which must not cause a layout each time.
    if (text !== this.healthLabel.textContent) {
      this.healthLabel.textContent = text;
    }
  };

  private readonly showProgress = ({ level, xp, xpToNext }: PlayerProgress): void => {
    fillBar(this.xpFill, xp / xpToNext);
    this.levelLabel.textContent = `LVL ${level}`;
  };

  private readonly showWeapons = ({ weapons }: PlayerWeapons): void => {
    const names = weapons.map(({ name }) => name).join();
    // Buffs come and go, but the weapons rarely change.
    if (names !== this.shownWeapons) {
      this.shownWeapons = names;
      this.weaponLabels.replaceChildren(
        ...weapons.map(({ icon, name }) =>
          createElement('div', 'icon-text', createIcon(icon), name),
        ),
      );
    }
  };

  private readonly showStats = ({ survivalTime, kills, coins }: GameStats): void => {
    this.timerLabel.textContent = formatTime(survivalTime);
    this.kills.textContent = `${kills}`;
    this.shownKills = kills;
    this.coins.textContent = `${coins}`;
  };

  /** Once per frame: two switches of the animation would cancel each other out. */
  private pulseKills(): void {
    if (this.shownKills === this.pulsedKills) {
      return;
    }
    this.pulsedKills = this.shownKills;
    this.killPulseIndex = this.killPulseIndex === 0 ? 1 : 0;
    this.killsLabel.style.animationName = KILL_PULSES[this.killPulseIndex];
  }

  private readonly showItem = ({ item, count }: ItemCollected): void => {
    const { id, name, description, rarity, icon } = item;
    const { color } = RARITIES[rarity];
    const title = count > 1 ? `Bir tane daha: ${name} ×${count}` : `Yeni eşya: ${name}`;
    this.toasts.show({ icon, title, description, color });
    const slot = this.items.show(id, icon, count > 1 ? `×${count}` : '');
    slot.style.setProperty('--accent', toCssColor(color));
  };

  private readonly showSynergy = ({ id, icon, name, description }: SynergyDefinition): void => {
    this.toasts.show({ icon, title: `Sinerji: ${name}!`, description, color: SYNERGY_COLOR });
    this.synergies.show(id, icon, '').classList.add('slot--synergy');
  };

  private readonly showTome = ({ tome, level }: TomeLearned): void => {
    const slot = this.tomes.show(tome.id, tome.icon, `${level}`);
    slot.classList.add('slot--tome');
    slot.classList.toggle('slot--complete', level >= tome.maxLevel);
  };

  private readonly announceSkill = ({ icon, name, description, color }: SkillDefinition): void => {
    this.toasts.show({ icon, title: `Yeni Yetenek: ${name}!`, description, color });
  };
}
