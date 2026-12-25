import type { EventBus } from '../core/EventBus';
import { RARITIES } from '../data/items';
import type { SkillDefinition } from '../data/skills';
import type {
  GameEvents,
  GameStats,
  ItemCollected,
  PlayerHealth,
  PlayerProgress,
  PlayerWeapon,
  SkillStatus,
  TomeLearned,
} from '../entities/GameEvents';
import { ComboPopup } from './ComboPopup';
import { createElement } from './createElement';
import { createIcon } from './createIcon';
import { formatTime } from './formatTime';
import { SkillIndicator } from './SkillIndicator';
import { SlotRow } from './SlotRow';
import { Toasts } from './Toasts';
import { toCssColor } from './toCssColor';
import './hud.css';

/** See `hud.css`. */
const KILL_PULSES = ['kill-pulse-a', 'kill-pulse-b'] as const;

export class Hud {
  private readonly element: HTMLDivElement;
  private readonly healthFill = createElement('div', 'bar__fill');
  private readonly healthLabel = createElement('div', 'bar__label');
  private readonly xpFill = createElement('div', 'bar__fill');
  private readonly levelLabel = createElement('div', 'hud__level');
  private readonly weaponLabel = createElement('div', 'icon-text');
  private readonly timerLabel = createElement('div', 'hud__timer');
  private readonly kills = createElement('span', '');
  private readonly killsLabel = createElement(
    'div',
    'icon-text hud__kills',
    this.kills,
    createIcon('skull'),
  );
  private killPulseIndex: 0 | 1 = 0;
  private shownKills = 0;
  /** The kills up to the latest pulse. */
  private pulsedKills = 0;
  private readonly coins = createElement('span', '');
  /** The tomes and items of the run. */
  private readonly tomes = new SlotRow();
  private readonly items = new SlotRow();
  private readonly skillIndicator: SkillIndicator;
  private readonly toasts = new Toasts();
  private readonly comboPopup = new ComboPopup();

  constructor(
    events: EventBus<GameEvents>,
    initialHealth: PlayerHealth,
    initialProgress: PlayerProgress,
    initialStats: GameStats,
    initialWeapon: PlayerWeapon,
    skillStatus: SkillStatus,
  ) {
    this.skillIndicator = new SkillIndicator(skillStatus);
    this.element = createElement(
      'div',
      'hud',
      createElement('div', 'bar bar--xp', this.xpFill),
      createElement(
        'div',
        'hud__status',
        createElement('div', 'bar bar--health', this.healthFill, this.healthLabel),
        this.levelLabel,
        this.weaponLabel,
      ),
      this.timerLabel,
      createElement(
        'div',
        'hud__score',
        this.killsLabel,
        createElement('div', 'icon-text icon-text--gold', this.coins, createIcon('coin')),
      ),
      createElement('div', 'hud__collection', this.tomes.element, this.items.element),
      this.skillIndicator.element,
      this.toasts.element,
      this.comboPopup.element,
    );
    document.body.append(this.element);

    this.showHealth(initialHealth);
    this.showProgress(initialProgress);
    this.showStats(initialStats);
    this.showWeapon(initialWeapon);
    events.on('player:damaged', this.showHealth);
    events.on('player:healed', this.showHealth);
    events.on('player:upgraded', this.showHealth);
    events.on('player:upgraded', this.showWeapon);
    events.on('player:evolve', this.showWeapon);
    events.on('player:xpgained', this.showProgress);
    events.on('stats:changed', this.showStats);
    events.on('item:collected', this.showItem);
    events.on('tome:learned', this.showTome);
    events.on('streak:reached', this.comboPopup.show);
    events.on('skill:acquired', this.skillIndicator.showSkill);
    events.on('skill:acquired', this.announceSkill);
  }

  /** Only for what changes with time; everything else follows from events. */
  update(dt: number): void {
    this.skillIndicator.update();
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

  private readonly showWeapon = ({ weapon }: PlayerWeapon): void => {
    this.weaponLabel.replaceChildren(createIcon(weapon.icon), weapon.name);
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
    this.toasts.show({ icon, title: `Yeni eşya: ${name}`, description, color });
    const slot = this.items.show(id, icon, count > 1 ? `×${count}` : '');
    slot.style.setProperty('--accent', toCssColor(color));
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

function fillBar(fill: HTMLElement, share: number): void {
  fill.style.transform = `translateX(${(share - 1) * 100}%)`;
}
