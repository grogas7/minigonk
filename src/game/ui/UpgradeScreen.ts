import type { EventBus } from '../core/EventBus';
import type { Game } from '../core/Game';
import type { PlayerStats } from '../core/PlayerStats';
import type { TomeDefinition } from '../data/tomes';
import { LAST_RESORT, UPGRADE_CHOICE_COUNT, UPGRADES } from '../data/upgrades';
import type { StatId, UpgradeDefinition } from '../data/upgrades';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import { weaponById } from '../data/weapons';
import type { GameEvents, PlayerEvolution, PlayerProgress } from '../entities/GameEvents';
import { fadeOut, playPick } from './animations';
import { createButton, createElement } from './createElement';
import { createLevelPips } from './createLevelPips';
import { createStatComparison } from './statLines';
import './upgradeScreen.css';

const WEAPON_STATS: readonly StatId[] = ['damage', 'fireRate', 'range', 'projectileCount'];
const KIND_LABELS: Readonly<Record<UpgradeDefinition['kind'], string>> = {
  tome: 'Kitap',
  weapon: 'Silah',
  bonus: 'Bonus',
};

export type UpgradeScreenCallbacks = {
  readonly isAvailable: (upgrade: UpgradeDefinition) => boolean;
  readonly onSelect: (upgrade: UpgradeDefinition) => void;
  /** The weapon has evolved by itself; this only confirms having seen it. */
  readonly onEvolutionConfirmed: () => void;
  readonly onClose: () => void;
};

type CardContent = {
  /** Also decides the color, see `upgradeScreen.css`. */
  readonly kind: UpgradeDefinition['kind'] | 'evolution';
  readonly kindLabel: string;
  readonly icon: string;
  readonly name: string;
  readonly description: string;
  readonly changes: HTMLElement;
  /** What stands in the upper corner. */
  readonly level: string | HTMLElement;
  readonly action: string;
};

/**
 * Pauses the game on level-up until an upgrade is chosen for every level gained. A level that
 * evolves the weapon shows that instead of a choice.
 */
export class UpgradeScreen {
  private readonly element = createElement('div', 'screen screen--overlay upgrade-screen');
  private readonly game: Game;
  private readonly stats: Readonly<PlayerStats>;
  private readonly callbacks: UpgradeScreenCallbacks;
  /** Level-ups still waiting for a choice, including the one on screen. */
  private pendingChoices = 0;
  /** The latest one that the player has reached. */
  private level = 1;
  /** Still to be shown. */
  private evolution: EvolutionDefinition | null = null;
  /** A choice has been made, and its animation has not ended yet. */
  private hasChosen = false;
  private closing: Animation | null = null;

  constructor(
    events: EventBus<GameEvents>,
    game: Game,
    stats: Readonly<PlayerStats>,
    callbacks: UpgradeScreenCallbacks,
  ) {
    this.game = game;
    this.stats = stats;
    this.callbacks = callbacks;
    this.element.hidden = true;
    document.body.append(this.element);

    events.on('player:levelup', this.onLevelUp);
    events.on('player:evolve', this.onEvolve);
  }

  dispose(): void {
    this.element.remove();
  }

  private readonly onLevelUp = ({ level }: PlayerProgress): void => {
    this.level = level;
    this.pendingChoices++;
    // Further level-ups wait until the choice on screen has been made.
    if (this.pendingChoices === 1) {
      this.game.pause();
      this.showChoices();
      this.open();
    }
  };

  private readonly onEvolve = ({ evolution }: PlayerEvolution): void => {
    this.evolution = evolution;
    // Whether the level-up itself arrives before or after this depends on the listeners' order.
    if (this.pendingChoices > 0) {
      this.showChoices();
    }
  };

  private open(): void {
    // The next level can come while the screen is still fading out.
    this.closing?.cancel();
    this.closing = null;
    this.element.inert = false;
    this.element.hidden = false;
  }

  /** The game goes on at once, below the fading screen. */
  private close(): void {
    this.closing = fadeOut(this.element, () => {
      this.element.hidden = true;
      this.closing?.cancel();
      this.closing = null;
    });
    this.game.resume();
    this.callbacks.onClose();
  }

  /** `apply` takes effect right away; only the screen waits for the animation of the card. */
  private choose(card: HTMLElement, apply: () => void): void {
    if (this.hasChosen) {
      return;
    }
    this.hasChosen = true;
    apply();
    playPick(card, () => {
      this.pendingChoices--;
      if (this.pendingChoices > 0) {
        this.showChoices();
      } else {
        this.close();
      }
    });
  }

  /** Builds everything anew, which also restarts the animations. */
  private showChoices(): void {
    this.hasChosen = false;
    const { evolution } = this;
    if (evolution) {
      this.element.replaceChildren(
        createElement('div', 'upgrade-screen__rays'),
        createHeader('Evrim!', `${weaponById(evolution.baseWeapon).name} evrimleşti`),
        createElement('div', 'upgrade-screen__cards', this.createEvolutionCard(evolution)),
      );
      return;
    }
    const cards = this.pickUpgrades().map((upgrade, index) => this.createCard(upgrade, index));
    this.element.replaceChildren(
      createHeader('Seviye Atladın!', `Seviye ${this.level - this.pendingChoices + 1}`),
      createElement('div', 'upgrade-screen__cards', ...cards),
    );
  }

  private pickUpgrades(): readonly UpgradeDefinition[] {
    const available = UPGRADES.filter(this.callbacks.isAvailable);
    return available.length > 0 ? pickSeveral(available, UPGRADE_CHOICE_COUNT) : [LAST_RESORT];
  }

  private createCard(upgrade: UpgradeDefinition, index: number): HTMLButtonElement {
    const after = this.stats.copy();
    after.applyUpgrade(upgrade);
    const shownStats = upgrade.kind === 'weapon' ? WEAPON_STATS : upgrade.shownStats;
    const { kind, icon, name, description } = upgrade;
    const card = createCard(
      {
        kind,
        kindLabel: KIND_LABELS[kind],
        icon,
        name,
        description,
        changes: createStatComparison(shownStats, this.stats, after),
        level: kind === 'tome' ? this.createLevel(upgrade) : 'Yeni',
        action: 'Seç',
      },
      () => this.choose(card, () => this.callbacks.onSelect(upgrade)),
    );
    card.style.setProperty('--index', `${index}`);
    return card;
  }

  private createLevel({ id, maxLevel }: TomeDefinition): HTMLSpanElement {
    const level = this.stats.tomeLevel(id);
    return createElement(
      'span',
      'upgrade-card__level',
      `Lv ${level}/${maxLevel}`,
      createLevelPips(level, maxLevel),
    );
  }

  private createEvolutionCard(evolution: EvolutionDefinition): HTMLButtonElement {
    const before = this.stats.copy();
    before.equipWeapon(weaponById(evolution.baseWeapon));
    const { name, description, evolvedWeapon } = evolution;
    const card = createCard(
      {
        kind: 'evolution',
        kindLabel: 'Evrim',
        icon: weaponById(evolvedWeapon).icon,
        name,
        description,
        changes: createStatComparison(['weapon', ...WEAPON_STATS], before, this.stats),
        level: 'Efsanevi',
        action: 'Al',
      },
      () => {
        this.choose(card, () => {
          this.evolution = null;
          this.callbacks.onEvolutionConfirmed();
        });
      },
    );
    return card;
  }
}

function createHeader(title: string, subtitle: string): HTMLElement {
  return createElement(
    'header',
    'upgrade-screen__header',
    createElement('h1', 'title', title),
    createElement('p', 'subtitle', subtitle),
  );
}

/** The whole card is the button. */
function createCard(content: CardContent, onClick: () => void): HTMLButtonElement {
  const { kind, kindLabel, level, icon, name, description, changes, action } = content;
  const card = createButton(
    `card card--interactive upgrade-card upgrade-card--${kind}`,
    onClick,
    createElement(
      'span',
      'upgrade-card__top',
      createElement('span', 'upgrade-card__kind', kindLabel),
      level,
    ),
    createElement('span', 'card__icon', icon),
    createElement('span', 'card__name', name),
    createElement('span', 'card__description', description),
    changes,
    createElement('span', 'card__action', action),
  );
  card.setAttribute('aria-label', `${action}: ${name}`);
  return card;
}

/** Picks up to `count` different items. */
function pickSeveral<T>(items: readonly T[], count: number): T[] {
  const remaining = [...items];
  const picked: T[] = [];
  while (picked.length < count && remaining.length > 0) {
    picked.push(...remaining.splice(Math.floor(Math.random() * remaining.length), 1));
  }
  return picked;
}
