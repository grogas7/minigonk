import type { StageStatus } from '../entities/GameEvents';
import { createElement } from './createElement';
import { formatTime } from './formatTime';

/** Below the timer: which stage it is, and what the player is waiting for. */
export class StageLabel {
  readonly element = createElement('div', 'hud__stage');

  private readonly status: StageStatus;
  private readonly name = createElement('span', '');
  private readonly goal = createElement('span', 'hud__goal');

  constructor(status: StageStatus) {
    this.status = status;
    this.element.append(this.name, this.goal);
    this.update();
  }

  update(): void {
    const { stage, bossTimeLeft, isPortalOpen } = this.status;
    setText(this.name, `${stage.biome.name} ${stage.number}/${stage.tier.stageCount}`);
    setText(
      this.goal,
      isPortalOpen
        ? 'PORTAL AÇIK'
        : bossTimeLeft > 0
          ? `BOSS ${formatTime(Math.ceil(bossTimeLeft))}`
          : 'BOSS SAVAŞI',
    );
  }
}

/** Only if it has changed, because every write costs a layout. */
function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}
