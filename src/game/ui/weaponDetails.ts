import type { PlayerStats } from '../core/PlayerStats';
import type { StatId } from '../data/upgrades';
import { baseWeaponOf } from '../data/weaponEvolutions';
import type { WeaponDefinition } from '../data/weapons';
import { createElement } from './createElement';
import { createStatComparison, createStatList } from './statLines';
import { createSynergyHints } from './synergyHints';

export const WEAPON_STATS: readonly StatId[] = ['damage', 'fireRate', 'range', 'projectileCount'];

/** What a weapon does, and how it compares to the one whose place it would take. */
export function createWeaponDetails(
  weapon: WeaponDefinition,
  stats: Readonly<PlayerStats>,
): readonly HTMLElement[] {
  const replaced = stats.weaponToReplace;
  const place = replaced ? `${replaced.name} yerine geçer.` : 'Boş yuvaya girer.';
  const values = replaced
    ? createStatComparison(WEAPON_STATS, stats, stats, replaced, weapon)
    : createStatList(WEAPON_STATS, stats, weapon);
  values.classList.add('offer__small-print');
  return [
    createElement('span', 'card__description', `${weapon.description} ${place}`),
    values,
    ...createSynergyHints({ kind: 'weapon', id: baseWeaponOf(weapon.id) }, stats),
  ];
}
