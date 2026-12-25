import type { MetaProgress } from '../core/MetaProgress';
import { metaUpgradeCost } from '../data/metaUpgrades';
import type { MetaUpgradeDefinition } from '../data/metaUpgrades';
import { playFlash } from './animations';
import { createButton, createElement } from './createElement';
import { createIcon, createIconBox } from './createIcon';
import { createLevelPips } from './createLevelPips';
import { createWindow } from './createWindow';
import './menus.css';

type MetaProgressView = Readonly<Pick<MetaProgress, 'totalCoins' | 'getUpgradeLevel'>>;

export type MetaShopCallbacks = {
  readonly onPurchase: (upgrade: MetaUpgradeDefinition) => void;
  readonly onStart: () => void;
  readonly onOpenQuests: () => void;
  readonly onOpenSettings: () => void;
};

/** Sells permanent upgrades between runs; removes itself once the player continues. */
export class MetaShopScreen {
  private readonly element: HTMLDivElement;
  private readonly coinsLabel = createElement('span', '');
  private readonly meta: MetaProgressView;
  private readonly onPurchase: (upgrade: MetaUpgradeDefinition) => void;
  private readonly cardUpdaters: (() => void)[] = [];

  constructor(
    upgrades: readonly MetaUpgradeDefinition[],
    meta: MetaProgressView,
    { onPurchase, onStart, onOpenQuests, onOpenSettings }: MetaShopCallbacks,
  ) {
    this.meta = meta;
    this.onPurchase = onPurchase;
    this.element = createElement(
      'div',
      'screen screen--menu',
      createWindow('window--shop', {
        title: 'KALICI YÜKSELTMELER',
        aside: createElement(
          'span',
          'icon-text icon-text--gold',
          createIcon('coin'),
          this.coinsLabel,
        ),
        body: upgrades.map((upgrade, index) => this.createCard(upgrade, index)),
        footer: [
          createButton('button', onOpenSettings, 'AYARLAR'),
          createButton('button button--blue', onOpenQuests, 'GÖREVLER'),
          createButton(
            'button button--green',
            () => {
              this.element.remove();
              onStart();
            },
            'BAŞLA',
          ),
        ],
      }),
    );
    document.body.append(this.element);
    this.refresh();
  }

  private refresh(): void {
    this.coinsLabel.textContent = `${this.meta.totalCoins}`;
    for (const updateCard of this.cardUpdaters) {
      updateCard();
    }
  }

  private createCard(upgrade: MetaUpgradeDefinition, index: number): HTMLDivElement {
    const { id, name, icon, description, maxLevel } = upgrade;
    const level = createElement('div', 'shop-card__level');
    const price = createElement('span', 'icon-text');
    const button = createButton(
      'button button--gold',
      () => {
        const previousLevel = this.meta.getUpgradeLevel(id);
        this.onPurchase(upgrade);
        // A purchase also changes which other upgrades are affordable.
        this.refresh();
        if (this.meta.getUpgradeLevel(id) > previousLevel) {
          playFlash(card);
        }
      },
      price,
    );
    button.setAttribute('aria-label', `Al: ${name}`);
    const card = createElement(
      'div',
      'card shop-card',
      createIconBox(icon),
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
      price.replaceChildren(...(isMaxedOut ? ['MAKS.'] : [createIcon('coin'), `${cost}`]));
      button.disabled = isMaxedOut || cost > this.meta.totalCoins;
    });
    return card;
  }
}
