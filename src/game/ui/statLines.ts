import type { PlayerStats } from '../core/PlayerStats';
import type { StatId } from '../data/upgrades';
import type { WeaponDefinition } from '../data/weapons';
import { createElement } from './createElement';

type Stats = Readonly<PlayerStats>;

type StatLine = {
  readonly label: string;
  /** Some of them are about a weapon, and the others about the player. */
  readonly format: (stats: Stats, weapon: WeaponDefinition) => string;
  /** Follows the value, but only the second one of a comparison. */
  readonly unit?: string;
};

const NOTHING = '–';

const STAT_LINES: Readonly<Record<StatId, StatLine>> = {
  weapon: { label: 'Silah', format: (_, { name }) => name },
  damage: {
    label: 'Hasar',
    format: (stats, weapon) => {
      const explosion = weapon.kind === 'projectile' ? weapon.explosion : undefined;
      return decimal(stats.damageOf(weapon) * (explosion?.damageMultiplier ?? 1));
    },
  },
  fireRate: {
    label: 'Atış Hızı',
    format: (stats, weapon) => decimal(stats.fireRateOf(weapon)),
    unit: '/sn',
  },
  range: {
    label: 'Menzil',
    format: (stats, weapon) => decimal(stats.rangeOf(weapon)),
    unit: ' m',
  },
  projectileCount: {
    label: 'Adet',
    format: (stats, weapon) => {
      const count = stats.projectileCountOf(weapon);
      return count > 0 ? `${count}` : NOTHING;
    },
  },
  critChance: { label: 'Kritik Şans', format: ({ critChance }) => percent(critChance) },
  areaSize: { label: 'Boyut', format: ({ areaSize }) => percent(areaSize) },
  hp: { label: 'Can', format: ({ hp }) => `${Math.ceil(hp)}` },
  maxHp: { label: 'Maks. Can', format: ({ maxHp }) => `${maxHp}` },
  moveSpeed: { label: 'Hız', format: ({ moveSpeed }) => decimal(moveSpeed), unit: ' m/sn' },
  damageReduction: {
    label: 'Hasar Azaltma',
    format: ({ damageReduction }) => percent(damageReduction),
  },
  magnetRange: {
    label: 'XP Çekimi',
    format: ({ magnetRange }) => decimal(magnetRange),
    unit: ' m',
  },
  luck: { label: 'Şans', format: ({ luck }) => percent(luck) },
  lifesteal: { label: 'Can Çalma', format: ({ lifesteal }) => percent(lifesteal) },
};

/** One line per stat, with its value. */
export function createStatList(
  ids: readonly StatId[],
  stats: Stats,
  weapon = stats.weapon,
): HTMLSpanElement {
  return createList(ids, ({ format, unit = '' }) => [
    createElement('span', 'stat-list__value', `${format(stats, weapon)}${unit}`),
  ]);
}

/** One line per stat, with its value before and after a change of the stats or the weapon. */
export function createStatComparison(
  ids: readonly StatId[],
  before: Stats,
  after: Stats,
  weaponBefore = before.weapon,
  weaponAfter = after.weapon,
): HTMLSpanElement {
  return createList(ids, ({ format, unit = '' }) => {
    const oldValue = format(before, weaponBefore);
    const newValue = format(after, weaponAfter);
    if (oldValue === newValue) {
      return [createElement('span', 'stat-list__value', `${newValue}${unit}`)];
    }
    return [
      createElement('span', 'stat-list__old', oldValue),
      createElement('span', 'stat-list__arrow', '→'),
      createElement('span', 'stat-list__new', `${newValue}${unit}`),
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
        createElement('span', 'stat-list__label', `${line.label}:`),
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
  return `${Math.round(share * 100)}%`;
}
