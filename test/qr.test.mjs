// js/rules/qr.js - the QR encoder behind "Continue on your phone" (stage 9). The decode check against OpenCV is a hand-run
// tool (tools/qr-decode-check.mjs + .py: 170 codes, every level, versions 1-40, all decoded, 2026-12-11); these keep the
// structure honest in plain node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qrEncode, qrPath, byteCapacity, alignment, rawModules } from '../js/rules/qr.js';

test('byte capacities match the standard\'s table (ISO/IEC 18004, byte mode)', () => {
  const table = { 1: [17, 14, 11, 7], 10: [271, 213, 151, 119], 20: [858, 666, 482, 382], 25: [1273, 997, 715, 535], 40: [2953, 2331, 1663, 1273] };
  for (const [v, caps] of Object.entries(table)) ['L', 'M', 'Q', 'H'].forEach((e, i) => assert.equal(byteCapacity(+v, e), caps[i], `v${v} ${e}`));
});

test('alignment centres and data modules for known versions', () => {
  assert.deepEqual(alignment(1), []);
  assert.deepEqual(alignment(2), [6, 18]);
  assert.deepEqual(alignment(7), [6, 22, 38]);
  assert.deepEqual(alignment(32), [6, 34, 60, 86, 112, 138]);
  assert.deepEqual(alignment(40), [6, 30, 58, 86, 114, 142, 170]);
  assert.equal(rawModules(1), 208); assert.equal(rawModules(40), 29648);
});

test('the smallest version that fits is chosen; too long is null; the finders are drawn', () => {
  const c = qrEncode('HELLO', { ecc: 'H' });
  assert.equal(c.version, 1); assert.equal(c.size, 21);
  assert.equal(qrEncode('x'.repeat(byteCapacity(5, 'Q')), { ecc: 'Q' }).version, 5);
  assert.equal(qrEncode('x'.repeat(byteCapacity(5, 'Q') + 1), { ecc: 'Q' }).version, 6);
  assert.equal(qrEncode('x'.repeat(3000), { ecc: 'L' }), null, 'past version 40');
  assert.equal(qrEncode('x'.repeat(200), { ecc: 'M', maxVersion: 5 }), null, 'past the cap asked for');
  assert.equal(qrEncode('x', { minVersion: 41, maxVersion: 41 }), null, 'no version past 40');
  // each finder: a dark 7x7 ring, a light ring, a dark 3x3 core; its separator light
  const big = qrEncode('https://planner.modulith.systems/?ws=assemble#build=z2.' + 'a'.repeat(300), { ecc: 'Q' });
  for (const [ox, oy] of [[0, 0], [big.size - 7, 0], [0, big.size - 7]]) {
    for (let i = 0; i < 7; i++) { assert.ok(big.dark(ox + i, oy) && big.dark(ox + i, oy + 6) && big.dark(ox, oy + i) && big.dark(ox + 6, oy + i)); }
    assert.ok(!big.dark(ox + 1, oy + 1) && big.dark(ox + 3, oy + 3));
  }
  assert.ok(big.dark(8, big.size - 8), 'the dark module');
  // timing row alternates between the finders
  for (let x = 8; x < big.size - 8; x++) assert.equal(big.dark(x, 6), x % 2 === 0);
});

test('the path draws every dark module once, inside the quiet zone', () => {
  const c = qrEncode('MODULITH', { ecc: 'M' });
  const d = qrPath(c, 4);
  let area = 0; for (const m of d.matchAll(/h(\d+)/g)) area += +m[1];
  let dark = 0; for (let y = 0; y < c.size; y++) for (let x = 0; x < c.size; x++) dark += c.dark(x, y) ? 1 : 0;
  assert.equal(area, dark);
  assert.ok(/^M4 4h7/.test(d), 'starts at the top-left finder, four modules in');
});
