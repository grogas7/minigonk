import type { IconId } from '../data/icons';
import type { GameStats } from '../entities/GameEvents';
import { createButton, createElement } from './createElement';
import { createIcon } from './createIcon';
import { createWindow } from './createWindow';
import { formatTime } from './formatTime';
import './menus.css';

export class GameOverScreen {
  private readonly element: HTMLDivElement;
  private readonly results = createElement('div', 'results');

  constructor(onRestart: () => void) {
    this.element = createElement(
      'div',
      'screen screen--overlay game-over',
      createWindow('window--game-over', {
        title: 'GAME OVER',
        body: [this.results],
        footer: [createButton('button button--green', onRestart, 'TEKRAR OYNA')],
      }),
    );
    this.element.hidden = true;
    document.body.append(this.element);
  }

  show({ survivalTime, kills, level, coins }: GameStats): void {
    this.results.replaceChildren(
      ...[
        createResult('clock', 'Hayatta kalma süresi', formatTime(survivalTime)),
        createResult('skull', 'Öldürülen düşman', `${kills}`),
        createResult('star', 'Ulaşılan seviye', `${level}`),
        createResult('coin', 'Kazanılan altın', `${coins}`),
      ].map((result, index) => {
        result.style.setProperty('--index', `${index}`);
        return result;
      }),
    );
    this.element.hidden = false;
  }

  dispose(): void {
    this.element.remove();
  }
}

function createResult(icon: IconId, label: string, value: string): HTMLDivElement {
  return createElement(
    'div',
    'result',
    createElement('span', 'result__icon', createIcon(icon)),
    createElement('span', 'result__label', label),
    createElement('span', 'result__value', value),
  );
}
