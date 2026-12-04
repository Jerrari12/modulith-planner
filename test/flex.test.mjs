/* WHERE A BUILD MAY FLEX (js/rules/flex.js, Joey 2026-12-03 after Allan's report): more walls, more support. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flexRisks } from '../js/rules/flex.js';

const u = (id, x, y, w, hh, fill = 'decor') => ({ id, x, y, w, hh, fill });

test('Allan’s tabletop build: two 1W on a 2W flag the 2W at its middle wall, though they cover it completely', () => {
  // one 2W section of his build, top first: 1W 1W / 2W / 1W 1W
  const b = { mount: 'tabletop', placed: [u(1, 0, 0, 1, 2), u(2, 1, 0, 1, 2), u(3, 0, 2, 2, 2), u(4, 0, 4, 1, 2), u(5, 1, 4, 1, 2)] };
  assert.deepEqual(flexRisks(b), [{ id: 3, side: 'top', at: [1], by: [1, 2] }]);
});

test('…and his fix, the 2W on top and the 1W pairs below, flags nothing', () => {
  const b = { mount: 'tabletop', placed: [u(3, 0, 0, 2, 2), u(1, 0, 2, 1, 2), u(2, 1, 2, 1, 2), u(4, 0, 4, 1, 2), u(5, 1, 4, 1, 2)] };
  assert.deepEqual(flexRisks(b), []);
});

test('hanging is the reverse: narrow under wide flags the wide case’s bottom; wide under narrow is fine', () => {
  const bad = { mount: 'wall', placed: [u(1, 0, 0, 2, 2), u(2, 0, 2, 1, 2), u(3, 1, 2, 1, 2)] };
  assert.deepEqual(flexRisks(bad), [{ id: 1, side: 'bottom', at: [1], by: [2, 3] }]);
  const good = { mount: 'under-table', placed: [u(2, 0, 0, 1, 2), u(3, 1, 0, 1, 2), u(1, 0, 2, 2, 2)] };
  assert.deepEqual(flexRisks(good), []);
});

test('matched widths and aligned walls flag nothing; a 3W under a 1W + 2W flags the one interior wall', () => {
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 0, 0, 2, 2), u(2, 0, 2, 2, 2)] }), []);
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 0, 0, 1, 2), u(2, 1, 0, 2, 2), u(3, 0, 2, 3, 2)] }), [{ id: 3, side: 'top', at: [1], by: [1, 2] }]);
});

test('a unit that only overhangs the end, or sits beside, is not a load on the span', () => {
  // a 2W at x 1-2 on top of a 2W at x 0-1: its left wall (x 1) is the lower case's middle; its right wall is past it
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 1, 0, 2, 2), u(2, 0, 2, 2, 2), u(3, 2, 2, 1, 2)] }), [{ id: 2, side: 'top', at: [1], by: [1] }]);
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [u(1, 0, 0, 2, 2), u(2, 2, 0, 1, 2)] }), []);
});

test('an empty or missing record is no risk', () => {
  assert.deepEqual(flexRisks({ mount: 'tabletop', placed: [] }), []);
  assert.deepEqual(flexRisks(null), []);
});
