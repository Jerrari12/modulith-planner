/* THE 2D BOARD'S CAPTIONS STAY INSIDE THEIR UNITS (2026-12-13).

   Joey's S23 showed a 4W x 5H build on the 2D board with every caption ("1W·1H · M3 × 10", ~90 px at 10 px) wider
   than its unit (a 1W column ~30 px on a phone), so the captions ran over their neighbours and each other.
   js/ui/board.js fitCap picks what fits a unit's front: the size and the label, else the label, else the label cut with
   "…" while 3 of its letters show, else the size, else nothing. These pin that order and that nothing it returns is
   wider than the room it was given (at the 0.62 em advance it assumes for IBM Plex Mono at 10 px). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitCap } from '../js/ui/board.js';

const CHAR = 10 * 0.62;

test('a wide front shows the size and the label', () => {
  assert.equal(fitCap('4W·1.5H', 'M5 × 14 · SHCS', 300, 40), '4W·1.5H · M5 × 14 · SHCS');
});

test('a narrower front drops the size before the label, then cuts the label with "…"', () => {
  assert.equal(fitCap('2W·1H', 'M3 × 10', 60, 30), 'M3 × 10');
  assert.equal(fitCap('1W·1H', 'Washers', 36, 30), 'Wash…');
});

test('an unlabelled unit shows its size if it fits; too narrow for that or for 3 letters of a label, nothing', () => {
  assert.equal(fitCap('1W·1H', '', 31, 30), '1W·1H');
  assert.equal(fitCap('1W·1H', '', 20, 30), '');
  assert.equal(fitCap('1W·1H', 'Washers', 20, 30), '');
});

test('a front shorter than the text shows nothing', () => {
  assert.equal(fitCap('2W·0.5H', 'Zip ties', 300, 10), '');
});

test('whatever it returns fits the width it was given', () => {
  for (let w = 0; w <= 200; w += 3) for (const lbl of ['', 'M3 × 8', 'M5 × 14 · SHCS', 'A very long drawer label']) {
    const t = fitCap('2W·1.5H', lbl, w, 30);
    assert.ok(t.length * CHAR <= w, `"${t}" in ${w} px`);
  }
});
