/* REPLACING UNITS BY PLACING ONE (js/rules/replace.js, Joey 2026-12-03): the geometry of a replace spot. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replaceCandidates } from '../js/rules/replace.js';

const u = (id, x, y, w, hh, fill = 'decor') => ({ id, x, y, w, hh, fill });
const at = (list) => list.map((c) => `${c.x},${c.y}:${c.covers.join('+')}`);

test('four 1W-1H drawers in a 2x2 block are one 2W-2H replace spot, covering all four', () => {
  const b = { gridW: 2, gridH: 2, placed: [u(1, 0, 0, 1, 2), u(2, 1, 0, 1, 2), u(3, 0, 2, 1, 2), u(4, 1, 2, 1, 2)] };
  assert.deepEqual(at(replaceCandidates(b, 2, 4, 'cabinet')), ['0,0:1+2+3+4']);
});

test('never half a unit: a footprint that cuts a unit is not offered', () => {
  // a 2W across the top, two 1W below: a 1W-2H footprint would take half the 2W
  const b = { gridW: 2, gridH: 2, placed: [u(1, 0, 0, 2, 2), u(2, 0, 2, 1, 2), u(3, 1, 2, 1, 2)] };
  assert.deepEqual(at(replaceCandidates(b, 1, 4, 'shelf')), []);
  assert.deepEqual(at(replaceCandidates(b, 2, 2, 'shelf')), ['0,0:1', '0,2:2+3']);
});

test('the same unit by itself is no change; another type of the same size is', () => {
  const b = { gridW: 1, gridH: 1, placed: [u(1, 0, 0, 1, 2, 'decor')] };
  assert.deepEqual(at(replaceCandidates(b, 1, 2, 'decor')), []);
  assert.deepEqual(at(replaceCandidates(b, 1, 2, 'cabinet')), ['0,0:1']);
});

test('empty cells may be taken with the units, while units fill at least three quarters of the footprint', () => {
  // three 1W-1H and a gap in a 2x2: three quarters units - offered; one 1W-1H in a 2x2: a quarter - not
  const three = { gridW: 2, gridH: 2, placed: [u(1, 0, 0, 1, 2), u(2, 1, 0, 1, 2), u(3, 0, 2, 1, 2)] };
  assert.deepEqual(at(replaceCandidates(three, 2, 4, 'shelf')), ['0,0:1+2+3']);
  const one = { gridW: 2, gridH: 2, placed: [u(1, 0, 2, 1, 2)] };
  assert.deepEqual(at(replaceCandidates(one, 2, 4, 'shelf')), []);
  // two 1W-1H side by side under a 2W-2H footprint: half units, half headroom - not offered
  const half = { gridW: 2, gridH: 2, placed: [u(1, 0, 2, 1, 2), u(2, 1, 2, 1, 2)] };
  assert.deepEqual(at(replaceCandidates(half, 2, 4, 'shelf')), []);
});

test('two 0.5H drawers stacked are one 1H spot; the grid bounds the footprint', () => {
  const b = { gridW: 1, gridH: 1, placed: [u(1, 0, 0, 1, 1), u(2, 0, 1, 1, 1)] };
  assert.deepEqual(at(replaceCandidates(b, 1, 2, 'shelf')), ['0,0:1+2']);
  assert.deepEqual(at(replaceCandidates(b, 2, 2, 'shelf')), [], 'wider than the grid');
});

test('nothing to replace in an empty build or for a bad size', () => {
  assert.deepEqual(replaceCandidates({ gridW: 2, gridH: 2, placed: [] }, 1, 2, 'decor'), []);
  assert.deepEqual(replaceCandidates({ gridW: 2, gridH: 2, placed: [u(1, 0, 0, 1, 2)] }, 0, 2, 'decor'), []);
});
