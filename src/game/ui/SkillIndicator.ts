import type { SkillStatus } from '../entities/GameEvents';
import { toCssColor } from './toCssColor';

const KEY_LABEL = 'Q';

/** The skill at hand, with a clock face that uncovers it while the cooldown runs. */
export class SkillIndicator {
  readonly element: HTMLDivElement;

  private readonly status: SkillStatus;
  private readonly box: HTMLDivElement;
  private readonly icon: HTMLDivElement;
  private readonly cover: HTMLDivElement;
  private readonly name: HTMLDivElement;
  /** Of the cover, in whole degrees. Kept to change the page only when it looks different. */
  private shownAngle = 0;

  constructor(status: SkillStatus) {
    this.status = status;
    this.element = document.createElement('div');
    // Hidden until there is a skill.
    this.element.style.cssText =
      'position:absolute;right:16px;bottom:16px;display:none;flex-direction:column;' +
      'align-items:center;gap:6px;color:#fff;font:12px monospace;pointer-events:none;';

    this.box = document.createElement('div');
    this.box.style.cssText =
      'position:relative;box-sizing:border-box;width:68px;height:68px;overflow:hidden;' +
      'background:rgba(0,0,0,0.5);border:3px solid;border-radius:12px;';

    this.icon = document.createElement('div');
    this.icon.style.cssText = 'font-size:34px;line-height:62px;text-align:center;';

    this.cover = document.createElement('div');
    this.cover.style.cssText =
      'position:absolute;inset:0;display:none;font:bold 22px/62px monospace;text-align:center;' +
      'text-shadow:0 0 4px #000;';

    const key = document.createElement('b');
    key.textContent = KEY_LABEL;
    key.style.cssText =
      'position:absolute;left:0;bottom:0;padding:1px 6px;background:rgba(0,0,0,0.75);' +
      'border-top-right-radius:6px;';

    this.name = document.createElement('div');
    this.name.style.cssText = 'padding:2px 6px;background:rgba(0,0,0,0.5);';

    this.box.append(this.icon, this.cover, key);
    this.element.append(this.box, this.name);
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
    this.cover.style.display = angle > 0 ? 'block' : 'none';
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
    this.element.style.display = 'flex';
    this.box.style.borderColor = toCssColor(skill.color);
    this.icon.textContent = skill.icon;
    this.name.textContent = skill.name;
    this.update();
  };
}
