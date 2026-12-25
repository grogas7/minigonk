import type { TomeId } from './tomes';
import {
  AURA,
  BANANARANG,
  BLIZZARD_WAND,
  BONE,
  CLUSTER_MINE,
  DEAD_EYE,
  DRAGON_BONE,
  DRAGON_SHOTGUN,
  FIRESTAFF,
  FROST_WAND,
  FUMA_SHURIKEN,
  GOLDEN_BANANARANG,
  HURRICANE,
  LASER,
  LIGHTNING_STAFF,
  METEOR_STAFF,
  MINE,
  PLAGUE_FLASK,
  PLASMA_BEAM,
  POISON_FLASK,
  REVOLVER,
  SHOTGUN,
  SHURIKEN,
  SUN_HALO,
  THUNDER_STAFF,
  TORNADO,
} from './weapons';
import type { WeaponDefinition } from './weapons';

/** Turns a weapon into a stronger one, once a tome has reached a level. */
export type EvolutionDefinition = {
  readonly id: string;
  /** Ids of weapons, see `weapons.ts`. */
  readonly baseWeapon: string;
  readonly evolvedWeapon: string;
  readonly requiredTome: TomeId;
  readonly requiredTomeLevel: number;
};

/** Low, because a certain tome is only one of many cards that a level-up can offer. */
const REQUIRED_LEVEL = 2;

function evolution(
  base: WeaponDefinition,
  evolved: WeaponDefinition,
  requiredTome: TomeId,
): EvolutionDefinition {
  return {
    id: evolved.id,
    baseWeapon: base.id,
    evolvedWeapon: evolved.id,
    requiredTome,
    requiredTomeLevel: REQUIRED_LEVEL,
  };
}

export const WEAPON_EVOLUTIONS: readonly EvolutionDefinition[] = [
  evolution(AURA, SUN_HALO, 'health'),
  evolution(FIRESTAFF, METEOR_STAFF, 'area'),
  evolution(SHURIKEN, FUMA_SHURIKEN, 'quantity'),
  evolution(SHOTGUN, DRAGON_SHOTGUN, 'damage'),
  evolution(LASER, PLASMA_BEAM, 'fire-rate'),
  evolution(BANANARANG, GOLDEN_BANANARANG, 'luck'),
  evolution(REVOLVER, DEAD_EYE, 'crit'),
  evolution(BONE, DRAGON_BONE, 'armor'),
  evolution(LIGHTNING_STAFF, THUNDER_STAFF, 'fire-rate'),
  evolution(FROST_WAND, BLIZZARD_WAND, 'range'),
  evolution(POISON_FLASK, PLAGUE_FLASK, 'vampire'),
  evolution(MINE, CLUSTER_MINE, 'area'),
  evolution(TORNADO, HURRICANE, 'quantity'),
];

/** Id of the weapon that this one has evolved from, or its own. */
export function baseWeaponOf(id: string): string {
  return WEAPON_EVOLUTIONS.find(({ evolvedWeapon }) => evolvedWeapon === id)?.baseWeapon ?? id;
}
