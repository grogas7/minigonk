import type { BossStatus } from '../entities/GameEvents';
import { createElement } from './createElement';
import { fillBar } from './fillBar';

/** At the lower edge of the screen: the name and the HP of a boss, for as long as one is alive. */
export class BossBar {
  readonly element: HTMLDivElement;

  private readonly status: BossStatus;
  private readonly name = createElement('div', 'boss-bar__name');
  private readonly fill = createElement('div', 'bar__fill');
  private shownShare = -1;

  constructor(status: BossStatus) {
    this.status = status;
    this.element = createElement(
      'div',
      'boss-bar',
      this.name,
      createElement('div', 'bar bar--boss', this.fill),
    );
    this.update();
  }

  update(): void {
    const { boss } = this.status;
    this.element.hidden = boss === null;
    if (!boss) {
      return;
    }
    const { name } = boss.definition;
    if (this.name.textContent !== name) {
      this.name.textContent = name;
    }
    const share = boss.hp / boss.maxHp;
    if (share !== this.shownShare) {
      this.shownShare = share;
      fillBar(this.fill, share);
    }
  }
}
