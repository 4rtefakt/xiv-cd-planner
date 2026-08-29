// Tests for the category-visibility helpers in web/src/lib/mechVisibility.ts.
// As with the other suites, the (tiny) pure functions are mirrored here so
// `node --test` runs without a TS toolchain. Keep in lockstep with the source.
//
// Contract (retour Discord) : une méca de dégâts (ou de placement) qui a
// une barre de cast est AUSSI un sort du boss — cacher DÉGÂTS en gardant
// SORTS affichés doit la laisser visible ; elle ne disparaît que quand
// TOUTES ses catégories effectives sont cachées.

import { test } from 'node:test';
import assert from 'node:assert/strict';

function mechEffectiveCategories(m) {
  const cats = [m.category];
  if (m.category !== 'cast' && m.cast_time != null && m.cast_time > 0) cats.push('cast');
  return cats;
}

function isMechVisible(m, hiddenCats) {
  if (hiddenCats.length === 0) return true;
  return mechEffectiveCategories(m).some((c) => !hiddenCats.includes(c));
}

const dmg = { category: 'damage' };
const dmgCast = { category: 'damage', cast_time: 3.5 };
const placement = { category: 'placement' };
const placementCast = { category: 'placement', cast_time: 5 };
const cast = { category: 'cast', cast_time: 4 };

test('effective categories : cast_time adds "cast" to damage and placement', () => {
  assert.deepEqual(mechEffectiveCategories(dmg), ['damage']);
  assert.deepEqual(mechEffectiveCategories(dmgCast), ['damage', 'cast']);
  assert.deepEqual(mechEffectiveCategories(placementCast), ['placement', 'cast']);
  // A pure 'cast' mech doesn't double-count its own category.
  assert.deepEqual(mechEffectiveCategories(cast), ['cast']);
  // cast_time 0 / undefined = instant, no extra category.
  assert.deepEqual(mechEffectiveCategories({ category: 'damage', cast_time: 0 }), ['damage']);
});

test('nothing hidden → everything visible', () => {
  for (const m of [dmg, dmgCast, placement, placementCast, cast]) {
    assert.equal(isMechVisible(m, []), true);
  }
});

test('hide damage, keep casts → damage-with-cast stays visible', () => {
  const hidden = ['damage'];
  assert.equal(isMechVisible(dmg, hidden), false);
  assert.equal(isMechVisible(dmgCast, hidden), true);
  assert.equal(isMechVisible(cast, hidden), true);
});

test('hide placement, keep casts → placement-with-cast stays visible', () => {
  const hidden = ['placement'];
  assert.equal(isMechVisible(placement, hidden), false);
  assert.equal(isMechVisible(placementCast, hidden), true);
});

test('hide casts only → damage-with-cast still visible (it is primarily damage)', () => {
  const hidden = ['cast'];
  assert.equal(isMechVisible(dmgCast, hidden), true);
  assert.equal(isMechVisible(cast, hidden), false);
});

test('hide damage AND casts → damage-with-cast disappears', () => {
  const hidden = ['damage', 'cast'];
  assert.equal(isMechVisible(dmgCast, hidden), false);
  assert.equal(isMechVisible(placement, hidden), true);
});

test('hide everything → nothing visible', () => {
  const hidden = ['damage', 'placement', 'cast'];
  for (const m of [dmg, dmgCast, placement, placementCast, cast]) {
    assert.equal(isMechVisible(m, hidden), false);
  }
});
