/* The phone code (js/ui/send-panel.js, Joey 2026-12-14: "a small MODULITH logo in the middle of the QR code on every build;
   shorten the link if needed so long builds still scan with the logo"). Level M with the logo, the build in the QR alphabet
   (q2) to pay for it, and a margin the code checks itself: the logo box must leave LOGO_MIN_FREE of every block free for the
   camera. The decode check of the drawn codes after blur, tilt, noise and glare is the hand-run tools/qr-logo-shots.mjs +
   tools/qr-logo-check.py (ZXing). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeFor, codeText, logoBox, logoFree, LOGO_W, LOGO_MIN_FREE } from '../js/ui/send-panel.js';
import { qrEncode, wordBlocks } from '../js/rules/qr.js';
import { packJson, unpackValue } from '../js/build-link.js';

/* the scan test's builds (tools/qr-scan-test.html): a label and colors on every unit, the heavy case */
const words = ['M3 screws', 'Bits', 'Hex keys', 'Fuses', 'Washers', 'Nozzles', 'Glue sticks', 'Zip ties', 'Resistors', 'LEDs', 'Spare PTFE', 'Sandpaper'];
function rec(n) {
  const cols = Math.min(12, n), placed = [];
  for (let k = 0; k < n; k++) placed.push({ id: k + 1, x: (k % cols), y: Math.floor(k / cols) * 2, w: 1, hh: 2, fill: k % 3 === 2 ? 'classic' : 'decor', shelves: 0, label: words[k % words.length] + ' ' + (k + 1) });
  const over = {}; for (let k = 1; k <= n; k += 3) over[String(k)] = { Faceplate: ['#2b4c8c', '#ff6a1a', '#3ecf8e'][k % 3] };
  return { mount: 'wall', length: 185, printer: 'xl', faceStyle: 'edgelabel', doorStyle: 'essential', handleStyle: 'deco', feet: 'tpu', buildPlate: 'powder', removedStoppers: [], gridW: cols, gridH: Math.ceil(n / cols) * 2, placed, nextId: n + 1, labelStyle: null, buildId: 'scantest' + n, sideCovers: true, plateParts: {}, look: { v: 1, on: true, colors: { Case: '#1c1d20', Drawer: '#e8433a', Faceplate: '#ff6a1a', Accent: '#2b4c8c', Label: '#f2f2f2' }, over } };
}
const linkOf = async (r) => 'https://planner.modulith.systems/?ws=assemble&at=5.1#build=' + await packJson(JSON.stringify(r));
const buildIn = (text) => unpackValue(/#build=([^&]*)/.exec(text)[1]);

test('every build up to 120 labelled units gets a level M code with the logo, holding the same build, never denser than the old code', async () => {
  for (const n of [1, 2, 4, 8, 12, 20, 30, 40, 60, 80, 120]) {
    const link = await linkOf(rec(n)), c = codeFor(link), old = qrEncode(link, { ecc: 'M' });   // the old code: M, no logo, the link as bytes
    assert.equal(c.ecc, 'M', `${n} units`);
    assert.ok(c.logo && c.logo.w === LOGO_W, `${n} units: the logo`);
    assert.ok(logoFree(c, c.logo) >= LOGO_MIN_FREE, `${n} units: the margin`);
    assert.match(c.text, /#build=q2\.[0-9A-Z$*\-./:]+$/);
    assert.equal(buildIn(c.text), buildIn(link), `${n} units: the code holds the same build`);
    assert.equal(c.text.split('#')[0], link.split('#')[0], 'and the same page');
    assert.ok(c.version <= old.version, `${n} units: v${c.version} against the old v${old.version}`);
  }
});

test('at level M the logo keeps its margin at every version a planner link reaches (11-40), one version up at 12, 14, 16 and 36', () => {
  const up = [];
  for (let v = 11; v <= 40; v++) {
    const at = (x) => qrEncode('x', { ecc: 'M', minVersion: x });
    const ok = (c) => logoFree(c, logoBox(c, LOGO_W)) >= LOGO_MIN_FREE;
    if (ok(at(v))) continue;
    up.push(v);
    assert.ok(v + 1 <= 40 && ok(at(v + 1)), `v${v}: one version up keeps the margin`);
  }
  assert.deepEqual(up, [12, 14, 16, 36]);
  // and codeFor takes that step: a link that fits v14 exactly comes out at v15
  let link = 'https://planner.modulith.systems/?ws=build#build=eyJ4';
  while (qrEncode(link + 'A', { ecc: 'M' }).version === 14 || qrEncode(link, { ecc: 'M' }).version < 14) link += 'A';
  assert.equal(qrEncode(link, { ecc: 'M' }).version, 14);
  const c = codeFor(link);
  assert.deepEqual([c.version, !!c.logo], [15, true]);
});

test('the margin counts what the logo covers: a box over the whole code leaves nothing, no box leaves the level\'s whole correction', () => {
  const c = qrEncode('x', { ecc: 'M', minVersion: 20 });
  assert.ok(logoFree(c, { x0: -1, x1: c.size + 1, y0: -1, y1: c.size + 1 }) < 0);
  const { lengths, correct } = wordBlocks(20, 'M');
  assert.equal(logoFree(c, { x0: 0, x1: 0, y0: 0, y1: 0 }), Math.min(...lengths.map((n) => correct / n)));
});

test('past version 40 at M the code goes to L without the logo; a link with no packed build is one byte segment', async () => {
  const at200 = codeFor(await linkOf(rec(200))), link240 = await linkOf(rec(240)), at240 = codeFor(link240);
  assert.ok(at200.ecc === 'M' && at200.logo, '200 labelled units still wear the logo');
  assert.ok(at240 && at240.ecc === 'L' && at240.logo === null, `240 units: ${at240 && at240.ecc}, no logo`);
  assert.equal(qrEncode(link240, { ecc: 'L' }), null, 'where the old code had none at all');
  const plain = 'https://planner.modulith.systems/?ws=build#build=eyJ4IjoxfQ==';
  assert.deepEqual(codeText(plain), { text: plain, segments: [{ mode: 'byte', text: plain }] });
  assert.equal(codeFor('x'.repeat(4000)), null, 'past version 40 at L: no code');
});
