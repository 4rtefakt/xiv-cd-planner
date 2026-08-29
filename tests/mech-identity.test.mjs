// Tests for the "same attack" identity helpers in web/src/lib/mechIdentity.ts.
// As with the other suites, the (tiny) pure functions are mirrored here so
// `node --test` runs without a TS toolchain. Keep in lockstep with the source.

import { test } from 'node:test';
import assert from 'node:assert/strict';

function sameAttack(a, b) {
  if (a.game_id != null && a.game_id === b.game_id) return true;
  return a.name.toUpperCase() === b.name.toUpperCase();
}

function findSiblingMechs(mech, all) {
  return all.filter((m) => m.id !== mech.id && sameAttack(mech, m));
}

test('same game_id → same attack, whatever the names', () => {
  const a = { id: '1', name: 'FUITE D IONS', game_id: 42 };
  const b = { id: '2', name: 'RENAMED BY USER', game_id: 42 };
  assert.equal(sameAttack(a, b), true);
});

test('same name (case-insensitive) → same attack even without game_id', () => {
  assert.equal(
    sameAttack({ id: '1', name: 'Mega Beam' }, { id: '2', name: 'MEGA BEAM' }),
    true,
  );
});

test('same name but different game_id → still same attack (cast vs damage ids differ)', () => {
  // In FFXIV a boss cast and the damage it deals routinely carry
  // different ability ids — the display name is the stable join key.
  const castMech = { id: '1', name: 'MEGA BEAM', game_id: 13109 };
  const dmgMech = { id: '2', name: 'MEGA BEAM', game_id: 13111 };
  assert.equal(sameAttack(castMech, dmgMech), true);
});

test('different name and no shared game_id → different attacks', () => {
  assert.equal(
    sameAttack({ id: '1', name: 'AKH MORN', game_id: 1 }, { id: '2', name: 'TIDAL WAVE', game_id: 2 }),
    false,
  );
});

test('missing game_id on one side never matches by id (null != undefined trap)', () => {
  assert.equal(
    sameAttack({ id: '1', name: 'A' }, { id: '2', name: 'B', game_id: 7 }),
    false,
  );
  // Both undefined must NOT match via game_id equality.
  assert.equal(sameAttack({ id: '1', name: 'A' }, { id: '2', name: 'B' }), false);
});

test('findSiblingMechs excludes self and keeps every other occurrence', () => {
  const all = [
    { id: '1', name: 'AKH MORN', game_id: 10 },
    { id: '2', name: 'AKH MORN', game_id: 10 },
    { id: '3', name: 'AKH MORN' },
    { id: '4', name: 'TIDAL WAVE' },
  ];
  const sibs = findSiblingMechs(all[0], all);
  assert.deepEqual(sibs.map((m) => m.id), ['2', '3']);
});
