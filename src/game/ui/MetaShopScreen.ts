import type { MetaProgress } from '../core/MetaProgress';
import { metaUpgradeCost } from '../data/metaUpgrades';
import type { MetaUpgradeDefinition } from '../data/metaUpgrades';
import { playFlash } from './animations';
import { createButton, createElement } from './createElement';
import { createLevelPips } from './createLevelPips';
import './menus.css';

type MetaProgressView = Readonly<Pick<MetaProgress, 'totalCoins' | 'getUpgradeLevel'>>;

/** Sells permanent upgrades between runs; removes itself once the player continues. */
export class MetaShopScreen {
  private readonly element: HTMLDivElement;
  private readonly coinsLabel = createElement('p', 'coins');
  private readonly meta: MetaProgressView;
  private readonly onPurchase: (upgrade: MetaUpgradeDefinition) => void;
  private readonly cardUpdaters: (() => void)[] = [];

  constructor(
    upgrades: readonly MetaUpgradeDefinition[],
    meta: MetaProgressView,
    onPurchase: (upgrade: MetaUpgradeDefinition) => void,
    onStart: () => void,
    onOpenSettings: () => void,
  ) {
    this.meta = meta;
    this.onPurchase = onPurchase;
    this.element = createElement(
      'div',
      'screen screen--menu',
      createElement('h1', 'title', 'Kalıcı Yükseltmeler'),
      this.coinsLabel,
      createElement(
        'div',
        'shop-cards',
        ...upgrades.map((upgrade, index) => this.createCard(upgrade, index)),
      ),
      createButton(
        'button button--primary',
        () => {
          this.element.remove();
          onStart();
        },
        'Başla',
      ),
      createButton('button corner-button', onOpenSettings, '⚙️ Ayarlar'),
    );
    document.body.append(this.element);
    this.refresh();
  }

  private refresh(): void {
    this.coinsLabel.textContent = `🪙 ${this.meta.totalCoins}`;
    for (const updateCard of this.cardUpdaters) {
      updateCard();
    }
  }

  private createCard(upgrade: MetaUpgradeDefinition, index: number): HTMLDivElement {
    const { id, name, icon, description, maxLevel } = upgrade;
    const level = createElement('div', 'shop-card__level');
    const button = createButton(
      'button button--gold shop-card__buy',
      () => {
        const previousLevel = this.meta.getUpgradeLevel(id);
        this.onPurchase(upgrade);
        // A purchase also changes which other upgrades are affordable.
        this.refresh();
        if (this.meta.getUpgradeLevel(id) > previousLevel) {
          playFlash(card);
        }
      },
    );
    button.setAttribute('aria-label', `Al: ${name}`);
    const card = createElement(
      'div',
      'card shop-card',
      createElement('span', 'card__icon', icon),
      createElement(
        'div',
        'shop-card__text',
        createElement('h2', 'card__name', name),
        createElement('p', 'card__description', description),
        level,
      ),
      button,
    );
    card.style.setProperty('--index', `${index}`);

    this.cardUpdaters.push(() => {
      const currentLevel = this.meta.getUpgradeLevel(id);
      const cost = metaUpgradeCost(upgrade, currentLevel);
      const isMaxedOut = currentLevel >= maxLevel;
      level.replaceChildren(
        `Seviye ${currentLevel}/${maxLevel}`,
        createLevelPips(currentLevel, maxLevel),
      );
      button.textContent = isMaxedOut ? 'Maks.' : `🪙 ${cost}`;
      button.disabled = isMaxedOut || cost > this.meta.totalCoins;
    });
    return card;
  }
}
