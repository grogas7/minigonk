import type { EventBus } from '../core/EventBus';
import type {
  GameEvents,
  GameStats,
  PlayerHealth,
  PlayerProgress,
  PlayerWeapon,
} from '../entities/GameEvents';
import { formatTime } from './formatTime';

export class Hud {
  private readonly fill: HTMLDivElement;
  private readonly label: HTMLDivElement;
  private readonly xpFill: HTMLDivElement;
  private readonly levelLabel: HTMLDivElement;
  private readonly weaponLabel: HTMLDivElement;
  private readonly timerLabel: HTMLDivElement;
  private readonly killsLabel: HTMLDivElement;
  private readonly coinsLabel: HTMLDivElement;
  private readonly elements: readonly HTMLElement[];

  constructor(
    events: EventBus<GameEvents>,
    initialHealth: PlayerHealth,
    initialProgress: PlayerProgress,
    initialStats: GameStats,
    initialWeapon: PlayerWeapon,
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
      'background:rgba(0,0,0,0.5);font:12px monospace;pointer-events:none;';

    this.coinsLabel = document.createElement('div');
    this.coinsLabel.style.cssText =
      'position:absolute;top:64px;right:8px;padding:4px 8px;color:#fc3;' +
      'background:rgba(0,0,0,0.5);font:12px monospace;pointer-events:none;';

    this.elements = [
      xpBar,
      bar,
      this.levelLabel,
      this.weaponLabel,
      this.timerLabel,
      this.killsLabel,
      this.coinsLabel,
    ];
    document.body.append(...this.elements);

    this.showHealth(initialHealth);
    this.showProgress(initialProgress);
    this.showStats(initialStats);
    this.showWeapon(initialWeapon);
    events.on('player:damaged', this.showHealth);
    events.on('player:upgraded', this.showHealth);
    events.on('player:upgraded', this.showWeapon);
    events.on('player:evolve', this.showWeapon);
    events.on('player:xpgained', this.showProgress);
    events.on('stats:changed', this.showStats);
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
    this.coinsLabel.textContent = `Altın: ${coins}`;
  };
}
