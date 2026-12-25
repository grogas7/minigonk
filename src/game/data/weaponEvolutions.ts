import type { TomeId } from './tomes';
import { DRAGON_SHOTGUN, LASER, PLASMA_BEAM, SHOTGUN } from './weapons';

/** Turns a weapon into a stronger one, once a tome has reached a level. */
export type EvolutionDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Ids of weapons, see `weapons.ts`. */
  readonly baseWeapon: string;
  readonly evolvedWeapon: string;
  readonly requiredTome: TomeId;
  /** Low, because a certain tome is only one of a dozen cards that a level-up can offer. */
  readonly requiredTomeLevel: number;
};

export const WEAPON_EVOLUTIONS: readonly EvolutionDefinition[] = [
  {
    id: 'plasma-beam',
    name: PLASMA_BEAM.name,
    description: 'Daha sert, daha hızlı ve daha uzağa ateş eder, 4 düşmanı delip geçer.',
    baseWeapon: LASER.id,
    evolvedWeapon: PLASMA_BEAM.id,
    requiredTome: 'fire-rate',
    requiredTomeLevel: 2,
  },
  {
    id: 'dragon-shotgun',
    name: DRAGON_SHOTGUN.name,
    description: 'Daha geniş alana 8 güçlü saçma atar ve daha sık ateş eder.',
    baseWeapon: SHOTGUN.id,
    evolvedWeapon: DRAGON_SHOTGUN.id,
    requiredTome: 'damage',
    requiredTomeLevel: 2,
  },
];
