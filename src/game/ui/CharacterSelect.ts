import type { MetaProgress } from '../core/MetaProgress';
import { PlayerStats } from '../core/PlayerStats';
import type { CharacterDefinition } from '../data/characters';
import { QUESTS } from '../data/quests';
import type { QuestDefinition } from '../data/quests';
import type { StatId } from '../data/upgrades';
import { fadeOut, playPick } from './animations';
import { createButton, createElement } from './createElement';
import { createIcon, createIconBox } from './createIcon';
import { createWindow } from './createWindow';
import { createStatList } from './statLines';
import { toCssColor } from './toCssColor';
import './menus.css';

const SHOWN_STATS: readonly StatId[] = [
  'weapon',
  'maxHp',
  'damage',
  'fireRate',
  'range',
  'moveSpeed',
];

type CharacterProgress = Readonly<Pick<MetaProgress, 'isCompleted' | 'getQuestProgress'>>;

export type CharacterSelectCallbacks = {
  /** Another one is looked at. */
  readonly onLook: () => void;
  /** At once, while the chosen card still blinks. */
  readonly onPick: () => void;
  readonly onSelect: (character: CharacterDefinition) => void;
  readonly onBack: () => void;
};

/**
 * Portraits of all characters next to the details of one of them. Shown before the run exists;
 * removes itself once a character is chosen.
 */
export class CharacterSelect {
  private readonly element: HTMLDivElement;
  private readonly progress: CharacterProgress;
  private readonly callbacks: CharacterSelectCallbacks;
  private readonly portraits = new Map<CharacterDefinition, HTMLButtonElement>();
  private readonly details = createElement('section', 'card character-details');
  private readonly startButton: HTMLButtonElement;
  private character: CharacterDefinition;
  private hasChosen = false;

  constructor(
    [first, ...others]: readonly [CharacterDefinition, ...CharacterDefinition[]],
    progress: CharacterProgress,
    callbacks: CharacterSelectCallbacks,
  ) {
    this.progress = progress;
    this.callbacks = callbacks;
    this.character = first;
    const portraits = [first, ...others].map((character, index) =>
      this.createPortrait(character, index),
    );
    this.startButton = createButton('button button--green', this.start, 'BAŞLA');
    this.element = createElement(
      'div',
      'screen screen--menu',
      createWindow('window--characters', {
        title: 'KARAKTERİNİ SEÇ',
        body: [
          createElement(
            'div',
            'character-select',
            createElement('div', 'portraits', ...portraits),
            this.details,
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
          this.startButton,
        ],
      }),
    );
    document.body.append(this.element);
    this.show(first);
  }

  private readonly start = (): void => {
    // A second click must not start a second run.
    if (this.hasChosen || !this.isUnlocked(this.character)) {
      return;
    }
    this.hasChosen = true;
    this.callbacks.onPick();
    playPick(this.details, () => {
      this.callbacks.onSelect(this.character);
      // Uncovers the arena, which now exists.
      fadeOut(this.element, () => this.element.remove());
    });
  };

  private show(character: CharacterDefinition): void {
    this.character = character;
    for (const [candidate, portrait] of this.portraits) {
      portrait.setAttribute('aria-pressed', `${candidate === character}`);
    }
    const { name, icon, description, passive, color } = character;
    const quest = this.lockOf(character);
    this.details.style.setProperty('--accent', toCssColor(color));
    this.details.replaceChildren(
      createElement(
        'header',
        'character-details__header',
        createIconBox(icon),
        createElement(
          'div',
          'character-details__title',
          createElement('h2', 'card__name', name),
          createElement('p', 'card__description', description),
        ),
      ),
      createElement(
        'div',
        'passive',
        createElement(
          'div',
          'passive__name icon-text',
          createIcon('star'),
          `Pasif: ${passive.name}`,
        ),
        createElement('div', '', passive.description),
      ),
      createStatList(SHOWN_STATS, new PlayerStats(character)),
      ...(quest ? [this.createLock(quest)] : []),
    );
    this.startButton.disabled = quest !== undefined;
  }

  private createPortrait(character: CharacterDefinition, index: number): HTMLButtonElement {
    const { name, icon, color } = character;
    const isUnlocked = this.isUnlocked(character);
    const portrait = createButton(
      isUnlocked
        ? 'card card--interactive portrait'
        : 'card card--interactive portrait portrait--locked',
      () => {
        if (!this.hasChosen && this.character !== character) {
          this.callbacks.onLook();
          this.show(character);
        }
      },
      createIconBox(icon),
      createElement(
        'span',
        'portrait__name icon-text',
        ...(isUnlocked ? [] : [createIcon('lock')]),
        name,
      ),
    );
    portrait.setAttribute('aria-label', isUnlocked ? `Seç: ${name}` : `Kilitli: ${name}`);
    portrait.style.setProperty('--index', `${index}`);
    portrait.style.setProperty('--accent', toCssColor(color));
    this.portraits.set(character, portrait);
    return portrait;
  }

  /** Tells how to unlock the character. */
  private createLock(quest: QuestDefinition): HTMLElement {
    const progress = this.progress.getQuestProgress(quest);
    return createElement(
      'div',
      'character-lock',
      createElement(
        'div',
        'character-lock__title icon-text',
        createIcon('lock'),
        `Görev: ${quest.name}`,
      ),
      createElement('div', '', `${quest.description} (${progress}/${quest.goal})`),
    );
  }

  private isUnlocked(character: CharacterDefinition): boolean {
    return this.lockOf(character) === undefined;
  }

  /** The quest that still has to be completed, if there is one. */
  private lockOf({ id }: CharacterDefinition): QuestDefinition | undefined {
    return QUESTS.find(
      (quest) =>
        quest.unlocks?.kind === 'character' &&
        quest.unlocks.id === id &&
        !this.progress.isCompleted(quest),
    );
  }
}
