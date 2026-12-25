import type { GameStats } from '../entities/GameEvents';
import { formatTime } from './formatTime';

export class GameOverScreen {
  private readonly element: HTMLDivElement;
  private readonly survivalLabel = createLabel();
  private readonly killsLabel = createLabel();
  private readonly levelLabel = createLabel();
  private readonly coinsLabel = createLabel();

  constructor(onRestart: () => void) {
    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;inset:0;display:none;flex-direction:column;gap:16px;' +
      'align-items:center;justify-content:center;color:#fff;' +
      'background:rgba(0,0,0,0.7);font:16px monospace;';

    const title = document.createElement('h1');
    title.textContent = 'Game Over';
    title.style.cssText = 'margin:0;font-size:48px;';

    const restartButton = document.createElement('button');
    restartButton.type = 'button';
    restartButton.textContent = 'Tekrar Oyna';
    restartButton.style.cssText = 'padding:12px 24px;font:inherit;cursor:pointer;';
    restartButton.addEventListener('click', onRestart);

    this.element.append(
      title,
      this.survivalLabel,
      this.killsLabel,
      this.levelLabel,
      this.coinsLabel,
      restartButton,
    );
    document.body.appendChild(this.element);
  }

  show({ survivalTime, kills, level, coins }: GameStats): void {
    this.survivalLabel.textContent = `Hayatta kalma süresi: ${formatTime(survivalTime)}`;
    this.killsLabel.textContent = `Öldürülen düşman: ${kills}`;
    this.levelLabel.textContent = `Ulaşılan seviye: ${level}`;
    this.coinsLabel.textContent = `Kazanılan Altın: ${coins}`;
    this.element.style.display = 'flex';
  }

  dispose(): void {
    this.element.remove();
  }
}

function createLabel(): HTMLParagraphElement {
  const label = document.createElement('p');
  label.style.margin = '0';
  return label;
}
