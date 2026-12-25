import type { PassiveId } from './upgrades';
import { DRAGON_SHOTGUN, LASER, PLASMA_BEAM, SHOTGUN } from './weapons';

/** Turns a weapon into a stronger one, once a passive has been taken often enough. */
export type EvolutionDefinition = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Ids of weapons, see `weapons.ts`. */
  readonly baseWeapon: string;
  readonly evolvedWeapon: string;
  readonly requiredPassive: PassiveId;
  /** How many times the passive must have been taken during the run. */
  readonly requiredPassiveLevel: number;
};

export const WEAPON_EVOLUTIONS: readonly EvolutionDefinition[] = [
  {
    id: 'plasma-beam',
    name: PLASMA_BEAM.name,
    description: 'Daha sert, daha hızlı ve daha uzağa ateş eder, 4 düşmanı delip geçer.',
    baseWeapon: LASER.id,
    evolvedWeapon: PLASMA_BEAM.id,
    requiredPassive: 'firerate_up',
    requiredPassiveLevel: 3,
  },
  {
    id: 'dragon-shotgun',
    name: DRAGON_SHOTGUN.name,
    description: 'Daha geniş alana 8 güçlü saçma atar ve daha sık ateş eder.',
    baseWeapon: SHOTGUN.id,
    evolvedWeapon: DRAGON_SHOTGUN.id,
    requiredPassive: 'damage_up',
    requiredPassiveLevel: 3,
  },
];
