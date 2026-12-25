import type { MetaProgress } from '../core/MetaProgress';
import { TIERS } from '../data/biomes';
import type { BiomeDefinition, TierDefinition } from '../data/biomes';
import { playPick } from './animations';
import { createButton, createElement } from './createElement';
import { createIcon, createIconBox } from './createIcon';
import { createWindow } from './createWindow';
import { toCssColor } from './toCssColor';
import './menus.css';

type TierProgress = Readonly<Pick<MetaProgress, 'getCompletedTier'>>;

export type BiomeSelectCallbacks = {
  /** At once, while the chosen card still blinks. */
  readonly onPick: () => void;
  readonly onSelect: (biome: BiomeDefinition, tier: TierDefinition) => void;
  readonly onBack: () => void;
};

/** Where the next run takes place, and how hard it is. Removes itself once that is decided. */
export class BiomeSelect {
  private readonly element: HTMLDivElement;
  private readonly progress: TierProgress;
  private readonly callbacks: BiomeSelectCallbacks;
  private hasChosen = false;

  constructor(
    biomes: readonly BiomeDefinition[],
    progress: TierProgress,
    callbacks: BiomeSelectCallbacks,
  ) {
    this.progress = progress;
    this.callbacks = callbacks;
    this.element = createElement(
      'div',
      'screen screen--menu',
      createWindow('window--biomes', {
        title: 'BÖLGENİ SEÇ',
        body: [
          createElement(
            'div',
            'biome-cards',
            ...biomes.map((biome, index) => this.createCard(biome, index)),
          ),
          createElement(
            'p',
            'window__hint',
            'Her aşamanın sonunda bir boss bekler. Bir kademeyi bitirmek sonrakini açar.',
          ),
        ],
        footer: [
          createButton(
            'button',
            () => {
              if (!this.hasChosen) {
                this.element.remove();
                callbacks.onBack();
              }
            },
            'GERİ',
          ),
        ],
      }),
    );
    document.body.append(this.element);
  }

  private select(biome: BiomeDefinition, tier: TierDefinition, card: HTMLElement): void {
    // A second click must not open the next screen twice.
    if (this.hasChosen) {
      return;
    }
    this.hasChosen = true;
    this.callbacks.onPick();
    playPick(card, () => {
      this.element.remove();
      this.callbacks.onSelect(biome, tier);
    });
  }

  private createCard(biome: BiomeDefinition, index: number): HTMLElement {
    const { id, name, icon, description, color } = biome;
    const completed = this.progress.getCompletedTier(id);
    const card = createElement(
      'section',
      'card biome-card',
      createElement('h2', 'card__name', name),
      createIconBox(icon),
      createElement('p', 'card__description', description),
      createElement(
        'div',
        'biome-card__tiers',
        ...TIERS.map((tier) =>
          this.createTierButton(tier, completed, name, () => this.select(biome, tier, card)),
        ),
      ),
    );
    card.style.setProperty('--index', `${index}`);
    card.style.setProperty('--accent', toCssColor(color));
    return card;
  }

  private createTierButton(
    { number, stageCount }: TierDefinition,
    completed: number,
    biomeName: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const isDone = number <= completed;
    const isOpen = number <= completed + 1;
    const button = createButton(
      isOpen ? 'button button--green tier-button' : 'button tier-button',
      onClick,
      createElement('span', '', `TIER ${number}`),
      createElement('span', 'tier-button__stages', `${stageCount} aşama`),
      createElement(
        'span',
        'tier-button__state',
        ...(isDone ? [createIcon('check')] : isOpen ? [] : [createIcon('lock')]),
      ),
    );
    button.disabled = !isOpen;
    button.setAttribute(
      'aria-label',
      isOpen ? `Seç: ${biomeName} Tier ${number}` : `Kilitli: ${biomeName} Tier ${number}`,
    );
    if (!isOpen) {
      button.title = `Önce Tier ${number - 1} bitirilmeli`;
    }
    return button;
  }
}
