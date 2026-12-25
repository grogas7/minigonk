import type { EventBus } from '../core/EventBus';
import type { Game } from '../core/Game';
import { UPGRADE_CHOICE_COUNT, UPGRADES } from '../data/upgrades';
import type { UpgradeDefinition } from '../data/upgrades';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import { weaponById } from '../data/weapons';
import type { GameEvents, PlayerEvolution } from '../entities/GameEvents';

const EVOLUTION_COLOR = '#fc3';

export type UpgradeScreenCallbacks = {
  readonly isAvailable: (upgrade: UpgradeDefinition) => boolean;
  readonly onSelect: (upgrade: UpgradeDefinition) => void;
  /** The weapon has evolved by itself; this only confirms having seen it. */
  readonly onEvolutionConfirmed: () => void;
  readonly onClose: () => void;
};

/**
 * Pauses the game on level-up until an upgrade is chosen for every level gained. A level that
 * evolves the weapon shows that instead of a choice.
 */
export class UpgradeScreen {
  private readonly element: HTMLDivElement;
  private readonly title: HTMLHeadingElement;
  private readonly cards: HTMLDivElement;
  private readonly game: Game;
  private readonly callbacks: UpgradeScreenCallbacks;
  /** Level-ups still waiting for a choice, including the one on screen. */
  private pendingChoices = 0;
  /** Still to be shown. */
  private evolution: EvolutionDefinition | null = null;

  constructor(events: EventBus<GameEvents>, game: Game, callbacks: UpgradeScreenCallbacks) {
    this.game = game;
    this.callbacks = callbacks;

    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;inset:0;display:none;flex-direction:column;gap:24px;' +
      'align-items:center;justify-content:safe center;overflow:auto;color:#fff;' +
      'background:rgba(0,0,0,0.7);font:16px monospace;';

    this.title = document.createElement('h1');
    this.title.style.cssText = 'margin:0;font-size:32px;';

    this.cards = document.createElement('div');
    this.cards.style.cssText = 'display:flex;flex-wrap:wrap;gap:16px;justify-content:center;';

    this.element.append(this.title, this.cards);
    document.body.appendChild(this.element);

    events.on('player:levelup', this.onLevelUp);
    events.on('player:evolve', this.onEvolve);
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

  private readonly onEvolve = ({ evolution }: PlayerEvolution): void => {
    this.evolution = evolution;
    // Whether the level-up itself arrives before or after this depends on the listeners' order.
    if (this.pendingChoices > 0) {
      this.showChoices();
    }
  };

  private select(upgrade: UpgradeDefinition): void {
    this.callbacks.onSelect(upgrade);
    this.finishChoice();
  }

  private confirmEvolution(): void {
    this.evolution = null;
    this.callbacks.onEvolutionConfirmed();
    this.finishChoice();
  }

  private finishChoice(): void {
    this.pendingChoices--;
    if (this.pendingChoices > 0) {
      this.showChoices();
      return;
    }
    this.element.style.display = 'none';
    this.game.resume();
    this.callbacks.onClose();
  }

  private showChoices(): void {
    if (this.evolution) {
      this.title.textContent = 'Evrim!';
      this.title.style.color = EVOLUTION_COLOR;
      this.cards.replaceChildren(this.createEvolutionCard(this.evolution));
      return;
    }
    this.title.textContent = 'Seviye Atladın!';
    this.title.style.color = '';
    const available = UPGRADES.filter(this.callbacks.isAvailable);
    this.cards.replaceChildren(
      ...pickRandom(available, UPGRADE_CHOICE_COUNT).map((upgrade) => this.createCard(upgrade)),
    );
  }

  private createEvolutionCard(evolution: EvolutionDefinition): HTMLDivElement {
    const card = document.createElement('div');
    card.style.cssText =
      'display:flex;flex-direction:column;gap:20px;box-sizing:border-box;width:min(440px,90vw);' +
      'padding:36px;text-align:center;background:#3a2c08;border-radius:12px;' +
      `border:4px solid ${EVOLUTION_COLOR};box-shadow:0 0 48px ${EVOLUTION_COLOR};`;

    const name = document.createElement('h2');
    name.textContent = evolution.name.toUpperCase();
    name.style.cssText = `margin:0;font-size:34px;color:${EVOLUTION_COLOR};`;

    const origin = document.createElement('p');
    origin.textContent = `${weaponById(evolution.baseWeapon).name} evrimleşti!`;
    origin.style.cssText = 'margin:0;font-size:20px;';

    const description = document.createElement('p');
    description.textContent = evolution.description;
    description.style.cssText = 'margin:0;font-size:14px;';

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Al';
    button.setAttribute('aria-label', `Al: ${evolution.name}`);
    button.style.cssText =
      'padding:14px;font:inherit;font-size:20px;font-weight:bold;cursor:pointer;' +
      `color:#000;background:${EVOLUTION_COLOR};border:0;border-radius:6px;`;
    button.addEventListener('click', () => this.confirmEvolution());

    card.append(name, origin, description, button);
    return card;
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
