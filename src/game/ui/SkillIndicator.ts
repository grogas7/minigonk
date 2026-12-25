import type { SkillStatus } from '../entities/GameEvents';
import { createElement } from './createElement';
import { createIcon } from './createIcon';
import { toCssColor } from './toCssColor';

const KEY_LABEL = 'Q';

/** The skill at hand, with a clock face that uncovers it while the cooldown runs. */
export class SkillIndicator {
  readonly element: HTMLDivElement;

  private readonly status: SkillStatus;
  private readonly icon = createElement('div', 'skill__icon');
  private readonly cover = createElement('div', 'skill__cover');
  private readonly name = createElement('div', '');
  /** Of the cover, in whole degrees. Kept to change the page only when it looks different. */
  private shownAngle = 0;

  constructor(status: SkillStatus) {
    this.status = status;
    this.cover.hidden = true;
    this.element = createElement(
      'div',
      'skill',
      createElement(
        'div',
        'skill__box icon-box',
        this.icon,
        this.cover,
        createElement('kbd', 'key skill__key', KEY_LABEL),
      ),
      this.name,
    );
    // Until there is a skill.
    this.element.hidden = true;
  }

  update(): void {
    const { skill, cooldownLeft } = this.status;
    if (!skill) {
      return;
    }
    const angle = Math.ceil((cooldownLeft / skill.cooldown) * 360);
    if (angle === this.shownAngle) {
      return;
    }
    this.shownAngle = angle;
    this.cover.hidden = angle === 0;
    this.cover.style.background =
      `conic-gradient(transparent ${360 - angle}deg, rgba(0,0,0,0.75) 0)`;
    this.cover.textContent = `${Math.ceil(cooldownLeft)}`;
  }

  /** Shows the skill after it has changed. */
  readonly showSkill = (): void => {
    const { skill } = this.status;
    if (!skill) {
      return;
    }
    this.element.hidden = false;
    this.element.style.setProperty('--accent', toCssColor(skill.color));
    this.icon.replaceChildren(createIcon(skill.icon));
    this.name.textContent = skill.name;
    this.update();
  };
}
