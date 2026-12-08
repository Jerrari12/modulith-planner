/* The color field's math (js/ui/color-field.js): a typed hex, and hex <-> hue / strength / brightness both ways. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHex, hexToRgb, rgbToHex, hexToHsv, hsvToHex } from '../js/ui/color-field.js';

test('parseHex takes 3 or 6 digits with or without #, and nothing else', () => {
  assert.equal(parseHex('#2E8FDC'), '#2e8fdc');
  assert.equal(parseHex('2e8fdc'), '#2e8fdc');
  assert.equal(parseHex('  #abc '), '#aabbcc');
  assert.equal(parseHex('F00'), '#ff0000');
  for (const bad of ['', '#', '#12', '#1234', '#12345', '#1234567', 'red', '#ggg', '12 34 56', null, undefined, 7, 'url(x)', '#fff;x']) assert.equal(parseHex(bad), null, String(bad));
});

test('rgb and hex agree, and out-of-range numbers are held to 0-255', () => {
  assert.deepEqual(hexToRgb('#2e8fdc'), [46, 143, 220]);
  assert.equal(rgbToHex(46, 143, 220), '#2e8fdc');
  assert.equal(rgbToHex(-5, 300, 'x'), '#00ff00');
  assert.deepEqual(hexToRgb('nonsense'), [0, 0, 0]);
});

test('hex -> hsv -> hex is the same color for every step of a coarse sweep, and the corners are right', () => {
  for (let r = 0; r < 256; r += 17) for (let g = 0; g < 256; g += 17) for (let b = 0; b < 256; b += 17) {
    const hex = rgbToHex(r, g, b);
    assert.equal(hsvToHex(hexToHsv(hex)), hex, hex);
  }
  assert.deepEqual(hexToHsv('#ff0000'), { h: 0, s: 1, v: 1 });
  assert.deepEqual(hexToHsv('#000000'), { h: 0, s: 0, v: 0 });
  assert.deepEqual(hexToHsv('#ffffff'), { h: 0, s: 0, v: 1 });
  assert.equal(Math.round(hexToHsv('#0000ff').h), 240);
  assert.equal(hsvToHex({ h: 120, s: 1, v: 1 }), '#00ff00');
  assert.equal(hsvToHex({ h: 359.999, s: 1, v: 1 }), '#ff0000');
});
