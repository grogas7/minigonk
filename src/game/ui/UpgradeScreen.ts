import type { EventBus } from '../core/EventBus';
import type { Game } from '../core/Game';
import type { PlayerStats } from '../core/PlayerStats';
import type { IconId } from '../data/icons';
import type { StatId, UpgradeDefinition } from '../data/upgrades';
import type { EvolutionDefinition } from '../data/weaponEvolutions';
import { weaponById } from '../data/weapons';
import type {
  GameEvents,
  OfferStatus,
  PlayerEvolution,
  PlayerProgress,
} from '../entities/GameEvents';
import { fadeOut, playBanish, playLeave, playPick } from './animations';
import { createButton, createElement } from './createElement';
import { createIcon, createIconBox } from './createIcon';
import { createWindow } from './createWindow';
import { createStatComparison } from './statLines';
import type { UiEvents } from './UiEvents';
import './upgradeScreen.css';

const WEAPON_STATS: readonly StatId[] = ['damage', 'fireRate', 'range', 'projectileCount'];
const KIND_LABELS: Readonly<Record<UpgradeDefinition['kind'], string>> = {
  tome: 'Kitap',
  weapon: 'Silah',
  bonus: 'Bonus',
};

/** All of them change the offers at once; the screen reads them again afterwards. */
export type UpgradeScreenCallbacks = {
  /** Another level needs offers. */
  readonly onDraw: () => void;
  readonly onSelect: (upgrade: UpgradeDefinition) => void;
  readonly onReroll: () => void;
  readonly onBanish: (upgrade: UpgradeDefinition) => void;
  readonly onClose: () => void;
};

type OfferContent = {
  /** Also decides the colors, see `upgradeScreen.css`. */
  readonly kind: UpgradeDefinition['kind'] | 'evolution';
  readonly kindLabel: string;
  readonly icon: IconId;
  readonly name: string;
  /** In the upper corner. */
  readonly tag: string;
  /** Below the name. */
  readonly details: readonly HTMLElement[];
};

/**
 * Pauses the game on level-up until the player has taken or skipped an offer for every level
 * gained. A level that evolves the weapon shows that instead of the offers.
 */
export class UpgradeScreen {
  private readonly element = createElement('div', 'screen screen--overlay');
  private readonly offerWindow: HTMLElement;
  private readonly hint = createElement('p', 'window__hint');
  private readonly rows = createElement('div', 'offers');
  private readonly coins = createElement('span', '');
  private readonly banishButton: HTMLButtonElement;
  private readonly banishLabel = createElement('span', '');
  private readonly banishCount = createElement('span', 'button__count');
  private readonly rerollButton: HTMLButtonElement;
  private readonly rerollCost = createElement('span', '');

  private readonly uiEvents: EventBus<UiEvents>;
  private readonly game: Game;
  private readonly stats: Readonly<PlayerStats>;
  private readonly status: OfferStatus;
  private readonly callbacks: UpgradeScreenCallbacks;
  /** Level-ups still waiting for a choice, including the one on screen. */
  private pendingChoices = 0;
  /** The latest one that the player has reached. */
  private level = 1;
  /** Still to be shown. */
  private evolution: EvolutionDefinition | null = null;
  /** The next offer that is clicked will be removed instead of taken. */
  private isBanishing = false;
  /** An animation has to end first, and a second click must not do anything twice. */
  private isBusy = false;
  private closing: Animation | null = null;

  constructor(
    events: EventBus<GameEvents>,
    uiEvents: EventBus<UiEvents>,
    game: Game,
    stats: Readonly<PlayerStats>,
    status: OfferStatus,
    callbacks: UpgradeScreenCallbacks,
  ) {
    this.uiEvents = uiEvents;
    this.game = game;
    this.stats = stats;
    this.status = status;
    this.callbacks = callbacks;

    this.banishButton = createButton(
      'button button--red',
      this.toggleBanishing,
      this.banishCount,
      this.banishLabel,
    );
    this.rerollButton = createButton(
      'button button--blue',
      this.reroll,
      createElement('span', 'button__count', createIcon('coin'), this.rerollCost),
      'YENİLE',
    );
    this.offerWindow = createWindow('', {
      title: 'YÜKSELTME TEKLİFLERİ',
      aside: createElement('span', 'icon-text icon-text--gold', createIcon('coin'), this.coins),
      body: [this.hint, this.rows],
      footer: [
        this.banishButton,
        createButton('button button--green', this.skip, 'GEÇ'),
        this.rerollButton,
      ],
    });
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
      this.showNext();
      this.open();
    }
  };

  private readonly onEvolve = ({ evolution }: PlayerEvolution): void => {
    this.evolution = evolution;
    // Whether the level-up itself arrives before or after this depends on the listeners' order.
    if (this.pendingChoices > 0) {
      this.showNext();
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

  /** Shows the evolution that is due, or else new offers. */
  private showNext(): void {
    this.isBusy = false;
    this.isBanishing = false;
    if (this.evolution) {
      this.element.replaceChildren(
        createElement('div', 'rays rays--gold'),
        this.createEvolutionWindow(this.evolution),
      );
      return;
    }
    this.callbacks.onDraw();
    this.showOffers();
    // Added again, which also restarts the animations.
    this.element.replaceChildren(createElement('div', 'rays'), this.offerWindow);
  }

  private readonly finishLevel = (): void => {
    this.pendingChoices--;
    if (this.pendingChoices > 0) {
      this.showNext();
    } else {
      this.close();
    }
  };

  private showOffers(): void {
    this.rows.replaceChildren(
      ...this.status.offers.map((upgrade, index) => this.createOffer(upgrade, index)),
    );
    this.showStatus();
  }

  /** Everything besides the offers themselves. */
  private showStatus(): void {
    const { coins, rerollCost, canReroll, banishesLeft, canBanish } = this.status;
    const { isBanishing } = this;
    this.coins.textContent = `${coins}`;
    this.rerollCost.textContent = `${rerollCost}`;
    this.rerollButton.disabled = !canReroll;
    this.banishCount.textContent = `${banishesLeft}`;
    this.banishLabel.textContent = isBanishing ? 'İPTAL' : 'YOK ET';
    this.banishButton.disabled = !canBanish;
    this.banishButton.setAttribute('aria-pressed', `${isBanishing}`);
    this.rows.classList.toggle('offers--banishing', isBanishing);
    this.hint.classList.toggle('window__hint--warning', isBanishing);
    this.hint.textContent = isBanishing
      ? 'Yok edilecek teklifi seç'
      : `Seviye ${this.level - this.pendingChoices + 1}: bir teklif seç`;
  }

  /** `apply` takes effect right away; only the screen waits for the animation of the card. */
  private take(card: HTMLElement, apply: () => void): void {
    this.isBusy = true;
    this.uiEvents.emit('ui:click', undefined);
    apply();
    playPick(card, this.finishLevel);
  }

  private banish(card: HTMLElement, upgrade: UpgradeDefinition): void {
    const index = this.status.offers.indexOf(upgrade);
    const previousCount = this.status.offers.length;
    this.isBusy = true;
    this.isBanishing = false;
    this.uiEvents.emit('ui:banish', undefined);
    this.callbacks.onBanish(upgrade);
    this.showStatus();
    playBanish(card, () => {
      this.isBusy = false;
      const { offers } = this.status;
      const replacement = offers[index];
      if (replacement && offers.length === previousCount) {
        card.replaceWith(this.createOffer(replacement, 0));
      } else {
        card.remove();
      }
    });
  }

  private readonly toggleBanishing = (): void => {
    if (!this.isBusy) {
      this.uiEvents.emit('ui:click', undefined);
      this.isBanishing = !this.isBanishing;
      this.showStatus();
    }
  };

  private readonly skip = (): void => {
    if (!this.isBusy) {
      this.isBusy = true;
      this.uiEvents.emit('ui:click', undefined);
      this.finishLevel();
    }
  };

  private readonly reroll = (): void => {
    if (this.isBusy) {
      return;
    }
    this.isBusy = true;
    this.isBanishing = false;
    this.uiEvents.emit('ui:purchase', undefined);
    this.callbacks.onReroll();
    this.showStatus();
    playLeave(this.rows, () => {
      this.isBusy = false;
      this.showOffers();
    });
  };

  private createOffer(upgrade: UpgradeDefinition, index: number): HTMLButtonElement {
    const { kind, icon, name } = upgrade;
    const card = createRow(
      {
        kind,
        kindLabel: KIND_LABELS[kind],
        icon,
        name,
        tag: this.tagOf(upgrade),
        details: this.createDetails(upgrade),
      },
      () => {
        if (this.isBusy) {
          return;
        }
        if (this.isBanishing) {
          this.banish(card, upgrade);
        } else {
          this.take(card, () => this.callbacks.onSelect(upgrade));
        }
      },
    );
    card.style.setProperty('--index', `${index}`);
    return card;
  }

  /** The level that a tome would have, unless it is new. */
  private tagOf(upgrade: UpgradeDefinition): string {
    if (upgrade.kind === 'bonus') {
      return '';
    }
    const level = upgrade.kind === 'tome' ? this.stats.tomeLevel(upgrade.id) : 0;
    return upgrade.kind === 'tome' && level > 0 ? `LVL ${level + 1}/${upgrade.maxLevel}` : 'NEW';
  }

  /** A tome shows first what it changes, everything else what it is. */
  private createDetails(upgrade: UpgradeDefinition): readonly HTMLElement[] {
    const after = this.stats.copy();
    after.applyUpgrade(upgrade);
    const shownStats = upgrade.kind === 'weapon' ? WEAPON_STATS : upgrade.shownStats;
    const changes = createStatComparison(shownStats, this.stats, after);
    const description = createElement('span', 'card__description', upgrade.description);
    const [first, second] =
      upgrade.kind === 'tome' ? [changes, description] : [description, changes];
    second.classList.add('offer__small-print');
    return [first, second];
  }

  private createEvolutionWindow(evolution: EvolutionDefinition): HTMLElement {
    const { name, description, evolvedWeapon } = evolution;
    const baseWeapon = weaponById(evolution.baseWeapon);
    const before = this.stats.copy();
    before.equipWeapon(baseWeapon);
    const confirm = (): void => {
      if (!this.isBusy) {
        this.take(card, () => {
          this.evolution = null;
        });
      }
    };
    const card = createRow(
      {
        kind: 'evolution',
        kindLabel: 'Efsanevi',
        icon: weaponById(evolvedWeapon).icon,
        name,
        tag: 'NEW',
        details: [
          createElement('span', 'card__description', description),
          createStatComparison(WEAPON_STATS, before, this.stats),
        ],
      },
      confirm,
    );
    return createWindow('window--evolution', {
      title: 'SİLAHIN EVRİMLEŞTİ!',
      body: [
        createElement('p', 'window__hint', `${baseWeapon.name} artık çok daha güçlü`),
        createElement('div', 'offers', card),
      ],
      footer: [createButton('button button--green', confirm, 'AL')],
    });
  }
}

/** The whole row is the button. */
function createRow(
  { kind, kindLabel, icon, name, tag, details }: OfferContent,
  onClick: () => void,
): HTMLButtonElement {
  const card = createButton(
    `card card--interactive offer offer--${kind}`,
    onClick,
    createElement(
      'span',
      'offer__side',
      createElement('span', 'offer__kind', kindLabel),
      createIconBox(icon),
    ),
    createElement(
      'span',
      'offer__text',
      createElement('span', 'card__name', name),
      ...details,
    ),
    createElement('span', 'offer__tag', tag),
  );
  card.setAttribute('aria-label', `Seç: ${name}`);
  return card;
}
