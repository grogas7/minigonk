import type { EventBus } from '../core/EventBus';
import type { Game } from '../core/Game';
import { UPGRADE_CHOICE_COUNT, UPGRADES } from '../data/upgrades';
import type { UpgradeDefinition } from '../data/upgrades';
import type { GameEvents } from '../entities/GameEvents';

/** Pauses the game on level-up until an upgrade is chosen for every level gained. */
export class UpgradeScreen {
  private readonly element: HTMLDivElement;
  private readonly cards: HTMLDivElement;
  private readonly game: Game;
  private readonly isAvailable: (upgrade: UpgradeDefinition) => boolean;
  private readonly onSelect: (upgrade: UpgradeDefinition) => void;
  private readonly onClose: () => void;
  /** Level-ups still waiting for a choice, including the one on screen. */
  private pendingChoices = 0;

  constructor(
    events: EventBus<GameEvents>,
    game: Game,
    isAvailable: (upgrade: UpgradeDefinition) => boolean,
    onSelect: (upgrade: UpgradeDefinition) => void,
    onClose: () => void,
  ) {
    this.game = game;
    this.isAvailable = isAvailable;
    this.onSelect = onSelect;
    this.onClose = onClose;

    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;inset:0;display:none;flex-direction:column;gap:24px;' +
      'align-items:center;justify-content:safe center;overflow:auto;color:#fff;' +
      'background:rgba(0,0,0,0.7);font:16px monospace;';

    const title = document.createElement('h1');
    title.textContent = 'Seviye Atladın!';
    title.style.cssText = 'margin:0;font-size:32px;';

    this.cards = document.createElement('div');
    this.cards.style.cssText = 'display:flex;flex-wrap:wrap;gap:16px;justify-content:center;';

    this.element.append(title, this.cards);
    document.body.appendChild(this.element);

    events.on('player:levelup', this.onLevelUp);
  }

  dispose(): void {
    this.element.remove();
  }

  private readonly onLevelUp = (): void => {
    this.pendingChoices++;
    // Further level-ups wait until the choice on screen has been made.
    if (this.pendingChoices === 1) {
      this.game.pause();
      this.showChoices();
      this.element.style.display = 'flex';
    }
  };

  private select(upgrade: UpgradeDefinition): void {
    this.onSelect(upgrade);
    this.pendingChoices--;
    if (this.pendingChoices > 0) {
      this.showChoices();
      return;
    }
    this.element.style.display = 'none';
    this.game.resume();
    this.onClose();
  }

  private showChoices(): void {
    const available = UPGRADES.filter(this.isAvailable);
    this.cards.replaceChildren(
      ...pickRandom(available, UPGRADE_CHOICE_COUNT).map((upgrade) => this.createCard(upgrade)),
    );
  }

  private createCard(upgrade: UpgradeDefinition): HTMLDivElement {
    const card = document.createElement('div');
    card.style.cssText =
      'display:flex;flex-direction:column;gap:12px;box-sizing:border-box;width:220px;' +
      'padding:20px;text-align:center;background:#2a2a44;border:2px solid #39f;border-radius:8px;';

    const name = document.createElement('h2');
    name.textContent = upgrade.name;
    name.style.cssText = 'margin:0;font-size:18px;';

    const description = document.createElement('p');
    description.textContent = upgrade.description;
    // Takes the spare height, so the buttons line up across cards.
    description.style.cssText = 'margin:0;flex:1;font-size:14px;';

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Seç';
    button.setAttribute('aria-label', `Seç: ${upgrade.name}`);
    button.style.cssText = 'padding:10px;font:inherit;cursor:pointer;';
    button.addEventListener('click', () => this.select(upgrade));

    card.append(name, description, button);
    return card;
  }
}

/** Picks up to `count` different items. */
function pickRandom<T>(items: readonly T[], count: number): T[] {
  const remaining = [...items];
  const picked: T[] = [];
  while (picked.length < count && remaining.length > 0) {
    picked.push(...remaining.splice(Math.floor(Math.random() * remaining.length), 1));
  }
  return picked;
}
