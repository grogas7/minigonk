import type { PlayerStats } from '../core/PlayerStats';
import type { SynergyPart } from '../data/synergies';
import { createElement } from './createElement';

/** What an item or a weapon does together with something that the player has. */
export function createSynergyHints(
  part: SynergyPart,
  stats: Readonly<PlayerStats>,
): readonly HTMLElement[] {
  return stats
    .synergiesWith(part)
    .map(({ name, description }) =>
      createElement('span', 'offer__synergy', `Sinerji: ${name} (${description})`),
    );
}
