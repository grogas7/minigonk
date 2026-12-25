import type { EventBus } from '../core/EventBus';
import type { MetaProgress } from '../core/MetaProgress';
import { CHARACTERS } from '../data/characters';
import { MILESTONES, QUESTS } from '../data/quests';
import type { MilestoneDefinition, QuestDefinition, Unlock } from '../data/quests';
import { weaponById } from '../data/weapons';
import { FADE_OUT, fadeOut } from './animations';
import { createButton, createElement } from './createElement';
import { createIcon, createIconBox } from './createIcon';
import { createWindow } from './createWindow';
import type { UiEvents } from './UiEvents';
import './menus.css';

type QuestProgress = Readonly<
  Pick<MetaProgress, 'getQuestProgress' | 'isCompleted' | 'completedQuestCount' | 'hasMilestone'>
>;

/** Modal list of all quests and what they lead to; removes itself once closed. */
export class QuestPanel {
  private readonly element: HTMLDialogElement;
  private readonly progress: QuestProgress;

  constructor(progress: QuestProgress, events: EventBus<UiEvents>) {
    this.progress = progress;
    // The completed ones come last, and before them those that are almost done.
    const quests = [...QUESTS].sort((a, b) => this.orderOf(b) - this.orderOf(a));
    const list = createElement('div', 'quests', ...quests.map((quest) => this.createRow(quest)));
    // Reachable with the keyboard, which can scroll it then.
    list.tabIndex = 0;
    // A native dialog keeps the focus inside and closes on Escape.
    this.element = createElement(
      'dialog',
      'dialog',
      createWindow('window--quests', {
        title: 'GÖREVLER',
        aside: createElement(
          'span',
          'icon-text icon-text--gold',
          createIcon('star'),
          `${progress.completedQuestCount}/${QUESTS.length}`,
        ),
        body: [
          createElement(
            'div',
            'milestones',
            ...MILESTONES.map((milestone) => this.createMilestone(milestone)),
          ),
          list,
        ],
        footer: [
          createButton(
            'button button--green',
            () => {
              events.emit('ui:click', undefined);
              this.close();
            },
            'KAPAT',
          ),
        ],
      }),
    );
    this.element.setAttribute('aria-label', 'Görevler');
    this.element.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    // Browsers close the dialog themselves if Escape is pressed again during the animation.
    this.element.addEventListener('close', () => this.element.remove());
    document.body.append(this.element);
    this.element.showModal();
  }

  private close(): void {
    fadeOut(this.element, () => this.element.close());
    this.element.animate([{}, { opacity: 0 }], { ...FADE_OUT, pseudoElement: '::backdrop' });
  }

  private orderOf(quest: QuestDefinition): number {
    return this.progress.isCompleted(quest)
      ? -1
      : this.progress.getQuestProgress(quest) / quest.goal;
  }

  private createRow(quest: QuestDefinition): HTMLElement {
    const { icon, name, description, goal, coins, unlocks } = quest;
    const progress = this.progress.getQuestProgress(quest);
    const isCompleted = this.progress.isCompleted(quest);
    const fill = createElement('div', 'bar__fill');
    fill.style.transform = `translateX(${(progress / goal - 1) * 100}%)`;
    return createElement(
      'div',
      isCompleted ? 'quest quest--completed' : 'quest',
      createIconBox(icon),
      createElement(
        'div',
        'quest__text',
        createElement('h2', 'quest__name', name),
        createElement('p', 'quest__description', description),
        createElement(
          'div',
          'bar bar--quest',
          fill,
          createElement('div', 'bar__label', `${progress}/${goal}`),
        ),
      ),
      createElement(
        'div',
        'quest__reward',
        createElement(
          'span',
          'icon-text icon-text--gold',
          createIcon(isCompleted ? 'check' : 'coin'),
          `${coins}`,
        ),
        ...(unlocks ? [createElement('span', 'quest__unlock', describeUnlock(unlocks))] : []),
      ),
    );
  }

  private createMilestone(milestone: MilestoneDefinition): HTMLElement {
    const { id, name, description, icon, questCount } = milestone;
    const isOpen = this.progress.hasMilestone(id);
    return createElement(
      'div',
      isOpen ? 'milestone milestone--open' : 'milestone',
      createIconBox(icon),
      createElement(
        'div',
        '',
        createElement('div', 'milestone__name', name),
        createElement('div', 'milestone__description', description),
        createElement(
          'div',
          'milestone__state icon-text',
          createIcon(isOpen ? 'check' : 'lock'),
          isOpen ? 'AÇIK' : `${questCount} GÖREV`,
        ),
      ),
    );
  }
}

/** What completing a quest opens. */
export function describeUnlock(unlock: Unlock): string {
  switch (unlock.kind) {
    case 'character':
      return CHARACTERS.find(({ id }) => id === unlock.id)?.name ?? 'Yeni karakter';
    case 'weapon':
      return weaponById(unlock.id).name;
    case 'item-slot':
      return '+1 eşya yuvası';
  }
}
