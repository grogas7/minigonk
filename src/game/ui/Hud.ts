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
} from '../entities/GameEvents';
import { ComboPopup } from './ComboPopup';
import { formatTime } from './formatTime';
import { SkillIndicator } from './SkillIndicator';
import { Toasts } from './Toasts';
import { toCssColor } from './toCssColor';

// Identical animations: switching between them restarts the pulse without forcing a reflow.
const KILL_PULSES = ['kill-pulse-a', 'kill-pulse-b'] as const;
const KILL_PULSE_KEYFRAMES = '{from{transform:scale(1.25)}to{transform:scale(1)}}';

export class Hud {
  private readonly fill: HTMLDivElement;
  private readonly label: HTMLDivElement;
  private readonly xpFill: HTMLDivElement;
  private readonly levelLabel: HTMLDivElement;
  private readonly weaponLabel: HTMLDivElement;
  private readonly timerLabel: HTMLDivElement;
  private readonly killsLabel: HTMLDivElement;
  private killPulseIndex: 0 | 1 = 0;
  private shownKills = 0;
  /** The kills up to the latest pulse. */
  private pulsedKills = 0;
  private readonly coinsLabel: HTMLDivElement;
  /** The items found during the run. */
  private readonly itemRow: HTMLDivElement;
  /** The labels with the number of copies, by the id of the item. */
  private readonly itemCounts = new Map<string, HTMLSpanElement>();
  private readonly skillIndicator: SkillIndicator;
  private readonly toasts = new Toasts();
  private readonly comboPopup = new ComboPopup();
  private readonly elements: readonly HTMLElement[];

  constructor(
    events: EventBus<GameEvents>,
    initialHealth: PlayerHealth,
    initialProgress: PlayerProgress,
    initialStats: GameStats,
    initialWeapon: PlayerWeapon,
    skillStatus: SkillStatus,
  ) {
    const bar = document.createElement('div');
    bar.style.cssText =
      'position:absolute;top:8px;left:8px;width:200px;height:20px;' +
      'background:rgba(0,0,0,0.5);pointer-events:none;';

    this.fill = document.createElement('div');
    this.fill.style.cssText = 'height:100%;background:#d33;';

    this.label = document.createElement('div');
    this.label.style.cssText =
      'position:absolute;inset:0;color:#fff;font:12px/20px monospace;text-align:center;';

    bar.append(this.fill, this.label);

    // Thin enough to fit above the health bar and the FPS counter.
    const xpBar = document.createElement('div');
    xpBar.style.cssText =
      'position:absolute;top:0;left:0;right:0;height:6px;' +
      'background:rgba(0,0,0,0.5);pointer-events:none;';

    this.xpFill = document.createElement('div');
    this.xpFill.style.cssText = 'height:100%;background:#39f;';
    xpBar.append(this.xpFill);

    this.levelLabel = document.createElement('div');
    this.levelLabel.style.cssText =
      'position:absolute;top:32px;left:8px;padding:4px 8px;color:#fff;' +
      'background:rgba(0,0,0,0.5);font:12px monospace;pointer-events:none;';

    this.weaponLabel = document.createElement('div');
    this.weaponLabel.style.cssText =
      'position:absolute;top:60px;left:8px;padding:4px 8px;color:#fff;' +
      'background:rgba(0,0,0,0.5);font:12px monospace;pointer-events:none;';

    this.timerLabel = document.createElement('div');
    this.timerLabel.style.cssText =
      'position:absolute;top:8px;left:50%;transform:translateX(-50%);padding:4px 12px;' +
      'color:#fff;background:rgba(0,0,0,0.5);font:20px monospace;pointer-events:none;';

    // Below the FPS counter, which occupies the corner itself.
    this.killsLabel = document.createElement('div');
    this.killsLabel.style.cssText =
      'position:absolute;top:36px;right:8px;padding:4px 8px;color:#fff;' +
      'background:rgba(0,0,0,0.5);font:12px monospace;pointer-events:none;' +
      // Grows away from the edge of the screen.
      'transform-origin:right center;animation:0.18s ease-out;';
    const killPulseStyle = document.createElement('style');
    killPulseStyle.textContent = KILL_PULSES.map(
      (name) => `@keyframes ${name}${KILL_PULSE_KEYFRAMES}`,
    ).join('');

    this.coinsLabel = document.createElement('div');
    this.coinsLabel.style.cssText =
      'position:absolute;top:64px;right:8px;padding:4px 8px;color:#fc3;' +
      'background:rgba(0,0,0,0.5);font:12px monospace;pointer-events:none;';

    this.itemRow = document.createElement('div');
    this.itemRow.style.cssText =
      'position:absolute;left:8px;bottom:8px;display:flex;flex-wrap:wrap;gap:6px;' +
      'max-width:30vw;pointer-events:none;';

    this.skillIndicator = new SkillIndicator(skillStatus);

    this.elements = [
      xpBar,
      bar,
      this.levelLabel,
      this.weaponLabel,
      this.timerLabel,
      this.killsLabel,
      this.coinsLabel,
      this.itemRow,
      this.skillIndicator.element,
      this.toasts.element,
      this.comboPopup.element,
      killPulseStyle,
    ];
    document.body.append(...this.elements);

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
    for (const element of this.elements) {
      element.remove();
    }
  }

  private readonly showHealth = ({ hp, maxHp }: PlayerHealth): void => {
    this.fill.style.width = `${(hp / maxHp) * 100}%`;
    // Elites deal fractional damage. Rounded up, so that a living player never shows 0.
    this.label.textContent = `${Math.ceil(hp)} / ${maxHp}`;
  };

  private readonly showProgress = ({ level, xp, xpToNext }: PlayerProgress): void => {
    this.xpFill.style.width = `${(xp / xpToNext) * 100}%`;
    this.levelLabel.textContent = `Lv ${level}`;
  };

  private readonly showWeapon = ({ weapon }: PlayerWeapon): void => {
    this.weaponLabel.textContent = `Silah: ${weapon.name}`;
  };

  private readonly showStats = ({ survivalTime, kills, coins }: GameStats): void => {
    this.timerLabel.textContent = formatTime(survivalTime);
    this.killsLabel.textContent = `Öldürülen: ${kills}`;
    this.shownKills = kills;
    this.coinsLabel.textContent = `Altın: ${coins}`;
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

    let countLabel = this.itemCounts.get(id);
    if (!countLabel) {
      const slot = document.createElement('div');
      slot.style.cssText =
        'position:relative;box-sizing:border-box;width:38px;height:38px;font-size:20px;' +
        'line-height:34px;text-align:center;background:rgba(0,0,0,0.5);border-radius:6px;' +
        `border:2px solid ${toCssColor(color)};`;
      slot.textContent = icon;
      countLabel = document.createElement('span');
      countLabel.style.cssText =
        'position:absolute;right:2px;bottom:0;color:#fff;font:bold 12px monospace;' +
        'text-shadow:0 0 3px #000,0 0 3px #000;';
      slot.append(countLabel);
      this.itemRow.append(slot);
      this.itemCounts.set(id, countLabel);
    }
    countLabel.textContent = count > 1 ? `×${count}` : '';
  };

  private readonly announceSkill = ({ icon, name, description, color }: SkillDefinition): void => {
    this.toasts.show({ icon, title: `Yeni Yetenek: ${name}!`, description, color });
  };
}
