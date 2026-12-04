/* WHERE A BUILD MAY FLEX (js/rules/flex.js, Joey 2026-12-03 after Allan's report): more walls, more support; a 2W is at
   most a slight caution and none when the units beyond tie it together again; a 3W or 4W span is the one that bows. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flexRisks } from '../js/rules/flex.js';

const u = (id, x, y, w, hh, fill = 'decor') => ({ id, x, y, w, hh, fill });

test('Allan’s tabletop build: two 1W on a 2W, nothing above them to tie them - a slight caution at its middle wall', () => {
  // one 2W section of his build, top first: 1W 1W / 2W / 1W 1W
  const b = { mount: 'tabletop', placed: [u(1, 0, 0, 1, 2), u(2, 1, 0, 1, 2), u(3, 0, 2, 2, 2), u(4, 0, 4, 1, 2), u(5, 1, 4, 1, 2)] };
  assert.deepEqual(flexRisks(b), [{ id: 3, side: 'top', level: 'slight', at: [1], by: [1, 2] }]);
});

test('…and his fix, the 2W on top and the 1W pairs below, flags nothing', () => {
  const b = { mount: 'tabletop', placed: [u(3, 0, 0, 2, 2), u(1, 0, 2, 1, 2), u(2, 1, 2, 1, 2), u(4, 0, 4, 1, 2), u(5, 1, 4, 1, 2)] };
  assert.deepEqual(flexRisks(b), []);
});

test('TIED: a 2W, two 1W, then a 2W beyond them - the wall load is shared, no caution (Joey: "it kind of unites them again")', () => {
  const tabletop = { mount: 'tabletop', placed: [u(9, 0, 0, 2, 2), u(1, 0, 2, 1, 2), u(2, 1, 2, 1, 2), u(3, 0, 4, 2, 2)] };
  assert.deepEqual(flexRisks(tabletop), []);
  const wall = { mount: 'wall', placed: [u(1, 0, 0, 2, 2), u(2, 0, 2, 1, 2), u(3, 1, 2, 1, 2), u(4, 0, 4, 2, 2)] };
  assert.deepEqual(flexRisks(wall), []);
});

test('the six 2W-5H wall shelf kits are tied: no caution on any of them', () => {
  for (const L of [59, 115, 165, 185, 240, 270]) {
    const k = JSON.parse(readFileSync(new URL(`../builds/${L}-wall-2w5h.json`, import.meta.url), 'utf8'));
    assert.deepEqual(flexRisks(k.build || k.record || k), [], `${L}-wall-2w5h`);
  }
});

test('hanging is the reverse: two 1W hanging from a 2W with nothing below them is slight; wide under narrow is fine', () => {
  const bad = { mount: 'wall', placed: [u(1, 0, 0, 2, 2), u(2, 0, 2, 1, 2), u(3, 1, 2, 1, 2)] };
  assert.deepEqual(flexRisks(bad), [{ id: 1, side: 'bottom', level: 'slight', at: [1], by: [2, 3] }]);
  const good = { mount: 'under-table', placed: [u(2, 0, 0, 1, 2), u(3, 1, 0, 1, 2), u(1, 0, 2, 2, 2)] };
  assert.deepEqual(flexRisks(good), []);
});

test('an untied wall inside a 3W span is LIKELY to bow, inside a 4W SEVERE; tied, either drops to slight', () => {
  // a 1W + 2W on a 3W, nothing above
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 0, 0, 1, 2), u(2, 1, 0, 2, 2), u(3, 0, 2, 3, 2)] }), [{ id: 3, side: 'top', level: 'likely', at: [1], by: [1, 2] }]);
  // a 1W + 3W on a 4W, nothing above: SEVERE (Joey: "under a 4w would be red")
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 0, 0, 1, 2), u(2, 1, 0, 3, 2), u(3, 0, 2, 4, 2)] }), [{ id: 3, side: 'top', level: 'severe', at: [1], by: [1, 2] }]);
  // two 2W on a 4W, a 4W above them tying them
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(9, 0, 0, 4, 2), u(1, 0, 2, 2, 2), u(2, 2, 2, 2, 2), u(3, 0, 4, 4, 2)] }), [{ id: 3, side: 'top', level: 'slight', at: [2], by: [1, 2] }]);
});

test('a unit centred on a wide case, touching neither end wall, is the hard sag issue’s alone: no caution here too', () => {
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 1, 0, 1, 2), u(2, 0, 2, 3, 2)] }), []);
  assert.deepEqual(flexRisks({ mount: 'wall', placed: [u(1, 0, 0, 4, 2), u(2, 1, 2, 2, 2)] }), []);
});

test('matched widths flag nothing; a unit overhanging one end with nothing beside it is untied', () => {
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 0, 0, 2, 2), u(2, 0, 2, 2, 2)] }), []);
  // a 2W at x 1-2 on a 2W at x 0-1: its left wall (x 1) is the lower case's middle, with no unit meeting it from the left
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 1, 0, 2, 2), u(2, 0, 2, 2, 2), u(3, 2, 2, 1, 2)] }), [{ id: 2, side: 'top', level: 'slight', at: [1], by: [1] }]);
});

test('an empty or missing record is no risk', () => {
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [] }), []);
  assert.deepEqual(flexRisks(null), []);
});
