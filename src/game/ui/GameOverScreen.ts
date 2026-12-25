import type { GameStats } from '../entities/GameEvents';
import { createButton, createElement } from './createElement';
import { formatTime } from './formatTime';
import './menus.css';

export class GameOverScreen {
  private readonly element: HTMLDivElement;
  private readonly results = createElement('div', 'results');

  constructor(onRestart: () => void) {
    this.element = createElement(
      'div',
      'screen screen--overlay game-over',
      createElement('h1', 'title game-over__title', 'Game Over'),
      this.results,
      createButton('button button--primary game-over__restart', onRestart, 'Tekrar Oyna'),
    );
    this.element.hidden = true;
    document.body.append(this.element);
  }

  show({ survivalTime, kills, level, coins }: GameStats): void {
    this.results.replaceChildren(
      ...[
        createResult('⏱️', formatTime(survivalTime), 'Hayatta kalma süresi'),
        createResult('💀', `${kills}`, 'Öldürülen düşman'),
        createResult('⭐', `${level}`, 'Ulaşılan seviye'),
        createResult('🪙', `${coins}`, 'Kazanılan altın'),
      ].map((card, index) => {
        card.style.setProperty('--index', `${index}`);
        return card;
      }),
    );
    this.element.hidden = false;
  }

  dispose(): void {
    this.element.remove();
  }
}

function createResult(icon: string, value: string, label: string): HTMLDivElement {
  return createElement(
    'div',
    'card result',
    createElement('span', 'result__icon', icon),
    createElement('span', 'result__value', value),
    createElement('span', 'result__label', label),
  );
}
