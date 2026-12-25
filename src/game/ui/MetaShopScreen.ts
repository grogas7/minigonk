import type { MetaProgress } from '../core/MetaProgress';
import { metaUpgradeCost } from '../data/metaUpgrades';
import type { MetaUpgradeDefinition } from '../data/metaUpgrades';

type MetaProgressView = Readonly<Pick<MetaProgress, 'totalCoins' | 'getUpgradeLevel'>>;

/** Sells permanent upgrades between runs; removes itself once the player continues. */
export class MetaShopScreen {
  private readonly element: HTMLDivElement;
  private readonly coinsLabel: HTMLParagraphElement;
  private readonly meta: MetaProgressView;
  private readonly onPurchase: (upgrade: MetaUpgradeDefinition) => void;
  private readonly rowUpdaters: (() => void)[] = [];

  constructor(
    upgrades: readonly MetaUpgradeDefinition[],
    meta: MetaProgressView,
    onPurchase: (upgrade: MetaUpgradeDefinition) => void,
    onStart: () => void,
    onOpenSettings: () => void,
  ) {
    this.meta = meta;
    this.onPurchase = onPurchase;

    this.element = document.createElement('div');
    this.element.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;gap:24px;' +
      'align-items:center;justify-content:safe center;overflow:auto;color:#fff;' +
      'background:#1a1a2e;font:16px monospace;';

    const title = document.createElement('h1');
    title.textContent = 'Kalıcı Yükseltmeler';
    title.style.cssText = 'margin:0;font-size:32px;text-align:center;';

    this.coinsLabel = document.createElement('p');
    this.coinsLabel.style.cssText = 'margin:0;font-size:20px;color:#fc3;';

    const rows = document.createElement('div');
    rows.style.cssText =
      'display:flex;flex-direction:column;gap:12px;box-sizing:border-box;' +
      'width:100%;max-width:640px;padding:0 16px;';
    rows.append(...upgrades.map((upgrade) => this.createRow(upgrade)));

    const startButton = document.createElement('button');
    startButton.type = 'button';
    startButton.textContent = 'Başla';
    startButton.style.cssText = 'padding:12px 32px;font:inherit;cursor:pointer;';
    startButton.addEventListener('click', () => {
      this.element.remove();
      onStart();
    });

    const settingsButton = document.createElement('button');
    settingsButton.type = 'button';
    settingsButton.textContent = 'Ayarlar';
    settingsButton.style.cssText =
      'position:absolute;top:16px;right:16px;padding:8px 12px;font:14px monospace;cursor:pointer;';
    settingsButton.addEventListener('click', onOpenSettings);

    this.element.append(title, this.coinsLabel, rows, startButton, settingsButton);
    document.body.appendChild(this.element);
    this.refresh();
  }

  private refresh(): void {
    this.coinsLabel.textContent = `Altın: ${this.meta.totalCoins}`;
    for (const updateRow of this.rowUpdaters) {
      updateRow();
    }
  }

  private createRow(upgrade: MetaUpgradeDefinition): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:16px;padding:12px 16px;' +
      'background:#2a2a44;border:2px solid #39f;border-radius:8px;';

    const text = document.createElement('div');
    text.style.flex = '1';
    const name = document.createElement('h2');
    name.textContent = upgrade.name;
    name.style.cssText = 'margin:0 0 4px;font-size:18px;';
    const description = document.createElement('p');
    description.textContent = upgrade.description;
    description.style.cssText = 'margin:0;font-size:14px;';
    text.append(name, description);

    const status = document.createElement('div');
    status.style.cssText = 'text-align:right;font-size:14px;';
    const levelLabel = document.createElement('div');
    const costLabel = document.createElement('div');
    costLabel.style.color = '#fc3';
    status.append(levelLabel, costLabel);

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Al';
    button.setAttribute('aria-label', `Al: ${upgrade.name}`);
    button.style.cssText = 'padding:10px 16px;font:inherit;';
    button.addEventListener('click', () => {
      this.onPurchase(upgrade);
      // A purchase also changes which other upgrades are affordable.
      this.refresh();
    });

    this.rowUpdaters.push(() => {
      const level = this.meta.getUpgradeLevel(upgrade.id);
      const cost = metaUpgradeCost(upgrade, level);
      const maxedOut = level >= upgrade.maxLevel;
      levelLabel.textContent = `Seviye ${level}/${upgrade.maxLevel}`;
      costLabel.textContent = maxedOut ? 'Maksimum' : `${cost} altın`;
      button.disabled = maxedOut || cost > this.meta.totalCoins;
      button.style.cursor = button.disabled ? 'not-allowed' : 'pointer';
    });

    row.append(text, status, button);
    return row;
  }
}
