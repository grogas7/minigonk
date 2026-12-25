import type { CharacterDefinition } from '../data/characters';

/** Shown before the game exists; removes itself once a character is chosen. */
export class CharacterSelect {
  private readonly element: HTMLDivElement;
  private readonly onSelect: (character: CharacterDefinition) => void;

  constructor(
    characters: readonly CharacterDefinition[],
    onSelect: (character: CharacterDefinition) => void,
  ) {
    this.onSelect = onSelect;

    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;gap:24px;' +
      'align-items:center;justify-content:safe center;overflow:auto;color:#fff;' +
      'background:#1a1a2e;font:16px monospace;';

    const title = document.createElement('h1');
    title.textContent = 'Karakterini Seç';
    title.style.cssText = 'margin:0;font-size:32px;';

    const cards = document.createElement('div');
    cards.style.cssText = 'display:flex;flex-wrap:wrap;gap:16px;justify-content:center;';
    cards.append(...characters.map((character) => this.createCard(character)));

    this.element.append(title, cards);
    document.body.appendChild(this.element);
  }

  private select(character: CharacterDefinition): void {
    this.element.remove();
    this.onSelect(character);
  }

  private createCard(character: CharacterDefinition): HTMLDivElement {
    const color = `#${character.color.toString(16).padStart(6, '0')}`;

    const card = document.createElement('div');
    card.style.cssText =
      'display:flex;flex-direction:column;gap:12px;box-sizing:border-box;width:240px;' +
      `padding:20px;text-align:center;background:#2a2a44;border:2px solid ${color};` +
      'border-radius:8px;';

    const name = document.createElement('h2');
    name.textContent = character.name;
    name.style.cssText = `margin:0;font-size:20px;color:${color};`;

    const description = document.createElement('p');
    description.textContent = character.description;
    // Takes the spare height, so the stats and buttons line up across cards.
    description.style.cssText = 'margin:0;flex:1;font-size:14px;';

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Seç';
    button.setAttribute('aria-label', `Seç: ${character.name}`);
    button.style.cssText = 'padding:10px;font:inherit;cursor:pointer;';
    button.addEventListener('click', () => this.select(character));

    card.append(name, description, createStatList(character), button);
    return card;
  }
}

function createStatList({ baseStats, startingWeapon }: CharacterDefinition): HTMLDListElement {
  const { name, damage, fireRate, range } = startingWeapon;
  const explosion = startingWeapon.kind === 'projectile' ? startingWeapon.explosion : undefined;
  const rows: readonly (readonly [string, string])[] = [
    ['Silah', name],
    ['Can', `${baseStats.maxHp}`],
    ['Hasar', `${damage * (explosion?.damageMultiplier ?? 1)}`],
    ['Atış hızı', `${fireRate}/sn`],
    ['Menzil', `${range} m`],
    ['Hareket hızı', `${baseStats.moveSpeed} m/sn`],
  ];

  const list = document.createElement('dl');
  list.style.cssText =
    'display:grid;grid-template-columns:1fr auto;gap:4px 12px;margin:0;font-size:14px;';
  for (const [label, value] of rows) {
    const term = document.createElement('dt');
    term.textContent = label;
    term.style.textAlign = 'left';
    const detail = document.createElement('dd');
    detail.textContent = value;
    detail.style.cssText = 'margin:0;text-align:right;';
    list.append(term, detail);
  }
  return list;
}
