/* CHANGING A UNIT'S TYPE (js/rules/retype.js, Joey 2026-12-03): any of the four units from any, the record unchanged in
   shape so every older planner reads the result. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from './parity/lib.mjs';
import { layoutRules } from '../js/rules/layout.js';
import { sanitizeBuild } from '../js/rules/schema.js';
import { planRetype, applyRetype } from '../js/rules/retype.js';
import { generateManifest } from '../js/generate.js';

const { GEN2, GEN2_TABLETOP } = loadCatalog();
const clone = (v) => JSON.parse(JSON.stringify(v));
const rec = (o = {}) => ({ mount: 'tabletop', length: 185, printer: 'any', customBed: {}, faceStyle: 'essential', handleStyle: 'deco',
  doorStyle: 'essential', wallStagger: false, backCover: false, feet: 'tpu', removedStoppers: [], gridW: 2, gridH: 4, nextId: 20, placed: [], ...o });
const rules = (b) => layoutRules(b, GEN2, { tabletop: GEN2_TABLETOP });
const retype = (b, id, to) => { const Rs = rules(b); const plan = planRetype(b, Rs, id, to); return { plan, ids: applyRetype(b, plan) }; };

test('Classic <-> Decor is the swap it always was: a chip drawer stays one, other bodies are Decor’s own', () => {
  const b = rec({ placed: [{ id: 1, x: 0, y: 6, w: 1, hh: 2, fill: 'decor', variant: 'gridfinity', closure: 'magnet' }] });
  const { plan } = retype(b, 1, 'classic');
  assert.equal(plan.kind, 'swap');
  assert.deepEqual(b.placed[0], { id: 1, x: 0, y: 6, w: 1, hh: 2, fill: 'classic', closure: 'magnet', shelves: 0 });
  const c = rec({ placed: [{ id: 1, x: 0, y: 7, w: 1, hh: 1, fill: 'classic', variant: 'chips' }] });
  retype(c, 1, 'decor');
  assert.equal(c.placed[0].variant, 'chips');
});

test('a Classic Open Bin drawer turned Decor loses the variant: there is no Decor Open Bin (2026-12-04)', () => {
  const b = rec({ placed: [{ id: 1, x: 0, y: 6, w: 2, hh: 2, fill: 'classic', variant: 'openBin', closure: 'magnet' }] });
  const { plan } = retype(b, 1, 'decor');
  assert.equal(plan.kind, 'swap');
  assert.deepEqual(b.placed[0], { id: 1, x: 0, y: 6, w: 2, hh: 2, fill: 'decor', closure: 'magnet', shelves: 0 });
  assert.ok(!generateManifest(b).manifest.instances.some((i) => /OpenBin/.test(i.node)), 'the stage draws the Decor drawer');
  const back = clone(b);
  retype(back, 1, 'classic');
  assert.equal(back.placed[0].variant, undefined, 'and it does not come back on the way to Classic');
});

test('a 1H drawer becomes a 1H shelf in place: closure, body and stoppers go; the name and id stay', () => {
  const b = rec({ removedStoppers: ['1:0', '2:0'], placed: [
    { id: 1, x: 0, y: 6, w: 1, hh: 2, fill: 'decor', name: 'Tape', closure: 'magnet', variant: 'gridfinity', insert: GEN2.inserts[0]?.id },
    { id: 2, x: 1, y: 6, w: 1, hh: 2, fill: 'decor' }] });
  const { plan } = retype(b, 1, 'shelf');
  assert.equal(plan.kind, 'swap');
  assert.deepEqual(b.placed[0], { id: 1, x: 0, y: 6, w: 1, hh: 2, fill: 'shelf', name: 'Tape', shelves: 0 });
  assert.deepEqual(b.removedStoppers, ['2:0'], 'only the retyped unit’s stopper keys go');
});

test('a 1.5H drawer becoming a shelf grows to 2H into the free half-row above it (tabletop keeps its bottom edge)', () => {
  const b = rec({ placed: [{ id: 1, x: 0, y: 5, w: 1, hh: 3, fill: 'classic' }] });
  const { plan } = retype(b, 1, 'shelf');
  assert.equal(plan.kind, 'grow');
  assert.deepEqual([b.placed[0].y, b.placed[0].hh], [4, 4]);
});

test('…and is refused, saying why, when there is no free half-row above or below', () => {
  const b = rec({ gridH: 2, placed: [
    { id: 1, x: 0, y: 0, w: 1, hh: 1, fill: 'decor' },
    { id: 2, x: 0, y: 1, w: 1, hh: 3, fill: 'decor' }] });
  const plan = planRetype(b, rules(b), 2, 'cabinet');
  assert.equal(plan.ok, false);
  assert.match(plan.why, /whole heights.*0\.5H more room/);
});

test('a hanging unit grows downward first, and may take one more row at the bottom of the grid', () => {
  const b = rec({ mount: 'wall', gridH: 2, placed: [{ id: 1, x: 0, y: 0, w: 1, hh: 3, fill: 'decor' }, { id: 2, x: 0, y: 3, w: 1, hh: 1, fill: 'decor' }] });
  // the half-row below holds unit 2, nothing above row 0: refused
  assert.equal(planRetype(b, rules(b), 1, 'shelf').ok, false);
  const c = rec({ mount: 'wall', gridH: 2, placed: [{ id: 1, x: 0, y: 2, w: 1, hh: 3, fill: 'decor' }] });
  const { plan } = retype(c, 1, 'shelf');
  assert.equal(plan.kind, 'grow');
  assert.equal(plan.growRows, 2);
  assert.deepEqual([c.gridH, c.placed[0].y, c.placed[0].hh], [3, 2, 4]);
});

test('a shelf taller than any drawer splits into the fewest drawers, as even as they come, the top one keeping the id', () => {
  const b = rec({ gridH: 6, placed: [{ id: 3, x: 0, y: 4, w: 2, hh: 8, fill: 'shelf', name: 'Bins', lip: 'front' }] });
  const { plan, ids } = retype(b, 3, 'decor');
  assert.equal(plan.kind, 'split');
  assert.deepEqual(plan.pieces.map((p) => p.hh / 2), [2, 2]);
  assert.deepEqual(ids, [3, 20]);
  assert.deepEqual(b.placed.map((p) => [p.id, p.y, p.hh, p.fill]), [[3, 4, 4, 'decor'], [20, 8, 4, 'decor']]);
  assert.equal(b.placed[0].lip, undefined, 'the lip goes');
  assert.equal(b.placed[0].name, 'Bins');
  assert.equal(b.nextId, 21);
  const five = rec({ gridH: 6, placed: [{ id: 1, x: 0, y: 2, w: 1, hh: 10, fill: 'cabinet', hinge: 'right' }] });
  assert.deepEqual(retype(five, 1, 'classic').plan.pieces.map((p) => p.hh / 2), [2, 3], 'smallest on top');
  assert.equal(five.placed[0].hinge, undefined, 'the hinge side goes');
});

test('the short collections cap drawers lower: a 59 shelf splits by its own maxDrawerH', () => {
  const cap = GEN2.collectionCases[59]?.maxDrawerH;
  if (!cap || cap >= 3) return;   // nothing to cap
  const b = rec({ length: 59, gridH: 6, placed: [{ id: 1, x: 0, y: 6, w: 1, hh: 6, fill: 'shelf' }] });
  const { plan } = retype(b, 1, 'decor');
  assert.equal(plan.kind, 'split');
  assert.ok(plan.pieces.every((p) => p.hh / 2 <= cap));
});

test('shelf <-> cabinet swaps in place; a cabinet drops its interior going to a shelf', () => {
  const b = rec({ placed: [{ id: 1, x: 0, y: 4, w: 2, hh: 4, fill: 'cabinet', hinge: 'right', interior: [{ x: 0, y: 0, w: 2, h: 2 }] }] });
  retype(b, 1, 'shelf');
  assert.deepEqual(b.placed[0], { id: 1, x: 0, y: 4, w: 2, hh: 4, fill: 'shelf', shelves: 0 });
});

test('BACKWARD COMPATIBLE: every result is a plain record the existing sanitiser keeps whole, and the generator builds', () => {
  const cases = [
    [rec({ placed: [{ id: 1, x: 0, y: 6, w: 1, hh: 2, fill: 'decor', closure: 'magnet' }, { id: 2, x: 1, y: 6, w: 1, hh: 2, fill: 'decor' }] }), 1, 'cabinet'],
    [rec({ placed: [{ id: 1, x: 0, y: 5, w: 2, hh: 3, fill: 'classic' }] }), 1, 'shelf'],
    [rec({ gridH: 6, placed: [{ id: 1, x: 0, y: 4, w: 2, hh: 8, fill: 'shelf', lip: 'front' }] }), 1, 'decor'],
    [rec({ placed: [{ id: 1, x: 0, y: 4, w: 2, hh: 4, fill: 'cabinet', hinge: 'right' }] }), 1, 'classic'],
  ];
  for (const [b, id, to] of cases) {
    assert.equal(sanitizeBuild(b, GEN2), 0, `${to}: the fixture is a clean record to start from`);
    const { plan } = retype(b, id, to);
    assert.ok(plan.ok, `${to}: ${plan.why}`);
    rules(b).syncTabletopGrid();
    const kept = clone(b);
    assert.equal(sanitizeBuild(kept, GEN2), 0, `${to}: the sanitiser drops nothing`);
    assert.deepEqual(kept.placed, b.placed, `${to}: the sanitiser changes no unit`);
    assert.ok(generateManifest(b).manifest, `${to}: the generator builds it`);
  }
});
