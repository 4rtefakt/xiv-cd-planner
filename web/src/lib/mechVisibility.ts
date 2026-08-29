/**
 * Category-visibility helpers for the timeline VIEW toggles.
 *
 * A mech with a cast bar (cast_time > 0) is TECHNICALLY also a boss
 * cast : the players see it on the cast bar exactly like a standalone
 * 'cast' entry. So for the visibility toggles a damage-with-cast (or
 * placement-with-cast) counts as BOTH its own category AND 'cast' —
 * hiding DAMAGE while keeping CASTS shown leaves it on screen, and it
 * only disappears once every category it belongs to is hidden.
 */

import type { MechCategory, Mechanic } from '../types';

type MechLike = Pick<Mechanic, 'category' | 'cast_time'>;

/** Every category a mech belongs to for display purposes : its own
 *  category, plus 'cast' when it carries a cast bar. */
export function mechEffectiveCategories(m: MechLike): MechCategory[] {
  const cats: MechCategory[] = [m.category];
  if (m.category !== 'cast' && m.cast_time != null && m.cast_time > 0) cats.push('cast');
  return cats;
}

/** A mech renders as long as at least ONE of its effective categories
 *  is still visible. */
export function isMechVisible(m: MechLike, hiddenCats: readonly MechCategory[]): boolean {
  if (hiddenCats.length === 0) return true;
  return mechEffectiveCategories(m).some((c) => !hiddenCats.includes(c));
}
