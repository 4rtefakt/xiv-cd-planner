/**
 * "Same attack" identity between mechanics — used to propagate edits
 * (tags, category, damage kind, rename) to every occurrence of an
 * attack on the timeline (retour Discord : « répercuter les tags et les
 * changements de type à toutes les occurrences de l'attaque »).
 */

import type { Mechanic } from '../types';

type MechIdent = Pick<Mechanic, 'id' | 'name' | 'game_id'>;

/**
 * Two mechs are occurrences of the same attack when they share a
 * game_id (FFLogs/xivapi action id) or the same display name
 * (case-insensitive — imported names are uppercased anyway). Name is
 * checked even when both ids are set : in FFXIV a boss cast and the
 * damage it deals routinely carry DIFFERENT ability ids while being the
 * same attack for the player (cf. the server-side cast dedup).
 */
export function sameAttack(a: MechIdent, b: MechIdent): boolean {
  if (a.game_id != null && a.game_id === b.game_id) return true;
  return a.name.toUpperCase() === b.name.toUpperCase();
}

/** Every OTHER occurrence of `mech`'s attack among `all`. */
export function findSiblingMechs(mech: MechIdent, all: Mechanic[]): Mechanic[] {
  return all.filter((m) => m.id !== mech.id && sameAttack(mech, m));
}
