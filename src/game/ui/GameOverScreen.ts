import type { StageDefinition } from '../data/biomes';
import type { IconId } from '../data/icons';
import type { GameStats } from '../entities/GameEvents';
import { createButton, createElement } from './createElement';
import { createIcon } from './createIcon';
import { createWindow } from './createWindow';
import { formatTime } from './formatTime';
import './menus.css';

export type RunResult = {
  readonly isWon: boolean;
  /** The last one that the player has reached. */
  readonly stage: StageDefinition;
  /** What the run has made available, such as another tier. */
  readonly rewards: readonly string[];
};

/** Shown at the end of a run, whether it is won or lost. */
export class GameOverScreen {
  private readonly element = createElement('div', 'screen screen--overlay');
  private readonly onRestart: () => void;

  constructor(onRestart: () => void) {
    this.onRestart = onRestart;
    this.element.hidden = true;
    document.body.append(this.element);
  }

  show({ survivalTime, kills, level, coins }: GameStats, { isWon, stage, rewards }: RunResult): void {
    const { biome, tier, number } = stage;
    const results = [
      createResult(
        'flag',
        `${biome.name}, Tier ${tier.number}`,
        `Aşama ${number}/${tier.stageCount}`,
      ),
      createResult('clock', 'Hayatta kalma süresi', formatTime(survivalTime)),
      createResult('skull', 'Öldürülen düşman', `${kills}`),
      createResult('star', 'Ulaşılan seviye', `${level}`),
      createResult('coin', 'Kazanılan altın', `${coins}`),
      ...rewards.map((reward) => createResult('check', reward, 'YENİ')),
    ];
    results.forEach((result, index) => result.style.setProperty('--index', `${index}`));
    this.element.classList.add(isWon ? 'victory' : 'game-over');
    this.element.replaceChildren(
      createWindow(isWon ? 'window--victory' : 'window--game-over', {
        title: isWon ? 'ZAFER!' : 'GAME OVER',
        body: [createElement('div', 'results', ...results)],
        footer: [createButton('button button--green', this.onRestart, 'TEKRAR OYNA')],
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
