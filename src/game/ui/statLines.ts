import type { PlayerStats } from '../core/PlayerStats';
import type { StatId } from '../data/upgrades';
import { createElement } from './createElement';

type Stats = Readonly<PlayerStats>;

type StatLine = {
  readonly label: string;
  readonly format: (stats: Stats) => string;
};

const NOTHING = '–';

const STAT_LINES: Readonly<Record<StatId, StatLine>> = {
  weapon: { label: 'Silah', format: ({ weapon }) => weapon.name },
  damage: {
    label: 'Hasar',
    format: ({ weapon, hitDamage }) => {
      const explosion = weapon.kind === 'projectile' ? weapon.explosion : undefined;
      return decimal(hitDamage * (explosion?.damageMultiplier ?? 1));
    },
  },
  fireRate: { label: 'Atış hızı', format: ({ fireRate }) => `${decimal(fireRate)}/sn` },
  range: { label: 'Menzil', format: ({ range }) => `${decimal(range)} m` },
  projectileCount: {
    label: 'Mermi',
    format: ({ projectileCount }) => (projectileCount > 0 ? `${projectileCount}` : NOTHING),
  },
  critChance: { label: 'Kritik şansı', format: ({ critChance }) => percent(critChance) },
  areaSize: { label: 'Boyut', format: ({ areaSize }) => percent(areaSize) },
  hp: { label: 'Can', format: ({ hp }) => `${Math.ceil(hp)}` },
  maxHp: { label: 'Maks. can', format: ({ maxHp }) => `${maxHp}` },
  moveSpeed: { label: 'Hareket hızı', format: ({ moveSpeed }) => `${decimal(moveSpeed)} m/sn` },
  damageReduction: {
    label: 'Hasar azaltma',
    format: ({ damageReduction }) => percent(damageReduction),
  },
  magnetRange: { label: 'XP çekimi', format: ({ magnetRange }) => `${decimal(magnetRange)} m` },
  luck: { label: 'Şans', format: ({ luck }) => percent(luck) },
  lifesteal: { label: 'Can çalma', format: ({ lifesteal }) => percent(lifesteal) },
};

/** One line per stat, with its value. */
export function createStatList(ids: readonly StatId[], stats: Stats): HTMLSpanElement {
  return createList(ids, ({ format }) => [
    createElement('span', 'stat-list__value', format(stats)),
  ]);
}

/** One line per stat, with its value before and after a change. */
export function createStatComparison(
  ids: readonly StatId[],
  before: Stats,
  after: Stats,
): HTMLSpanElement {
  return createList(ids, ({ format }) => {
    const oldValue = format(before);
    const newValue = format(after);
    if (oldValue === newValue) {
      return [createElement('span', 'stat-list__value', newValue)];
    }
    return [
      createElement('span', 'stat-list__old', oldValue),
      createElement('span', 'stat-list__arrow', '→'),
      createElement('span', 'stat-list__new', newValue),
    ];
  });
}

/** Of spans, because the cards are buttons, which cannot contain other lists. */
function createList(
  ids: readonly StatId[],
  createValues: (line: StatLine) => readonly HTMLElement[],
): HTMLSpanElement {
  return createElement(
    'span',
    'stat-list',
    ...ids.map((id) => {
      const line = STAT_LINES[id];
      return createElement(
        'span',
        'stat-list__line',
        createElement('span', 'stat-list__label', line.label),
        ...createValues(line),
      );
    }),
  );
}

/** With at most two decimals, and without trailing zeros. */
function decimal(value: number): string {
  return `${Number(value.toFixed(2))}`;
}

function percent(share: number): string {
  return `%${Math.round(share * 100)}`;
}
