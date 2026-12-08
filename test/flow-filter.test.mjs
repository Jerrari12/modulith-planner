// THE FILTER of the filament flow (js/workspaces/parts-flow.js matchOf, 2026-12-08): Color and Part type chips. Chips of one
// row are alternatives, the two rows narrow each other. The pictures are REDRAWN from the flow of what is in (subFlow; a
// first build faded the rest in place), and the phone's Flow list leaves the rest out (flow-list.js `match`).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
// a fake page, not jsdom: the deploy's unit job installs no packages (test/lib/fake-dom.mjs)
import { installFakeDocument } from './lib/fake-dom.mjs';

let matchOf, matchGrams, subFlow, flowSvg, renderFlowList, layoutTopDown;
before(async () => {
  installFakeDocument();
  ({ matchOf, matchGrams, subFlow, flowSvg } = await import('../js/workspaces/parts-flow.js'));
  ({ renderFlowList } = await import('../js/workspaces/flow-list.js'));
  ({ layoutTopDown } = await import('../js/workspaces/flow-layout.js'));
});

const fil = (id, hex, grams) => ({ id, material: 'PLA', name: `Brand PLA ${id}`, hex, grams, spools: 1, recommended: 1, small: false });
const part = (key, section, ids, grams) => ({ key, name: key, variant: null, section, qty: 1, grams, unpriced: false, ids, body: {} });
/* two drawers in black, a faceplate in black + orange, a clip in orange */
function flow() {
  const parts = [part('D1', 'Drawers', ['black'], 100), part('D2', 'Drawers', ['black'], 50), part('F1', 'Faceplates & Handles', ['black', 'orange'], 30), part('C1', 'Cases & Extenders', ['orange'], 20)];
  return {
    colours: true, grams: 200, spools: 2, pieces: 4, optionalGrams: 0,
    filaments: [fil('black', '#111111', 165), fil('orange', '#ff6a1a', 35)], parts,
    groups: [
      { key: '["black"]', ids: ['black'], multi: false, parts: [0, 1], grams: 150 },
      { key: '["black","orange"]', ids: ['black', 'orange'], multi: true, parts: [2], grams: 30 },
      { key: '["orange"]', ids: ['orange'], multi: false, parts: [3], grams: 20 },
    ],
  };
}
const F = (colors = [], types = []) => ({ colors: new Set(colors), types: new Set(types) });

test('no chip picked is no filter', () => {
  assert.equal(matchOf(flow(), F()), null);
  assert.equal(matchOf(flow(), null), null);
});

test('a color takes every part that wears it, a part in several filaments included', () => {
  assert.deepEqual([...matchOf(flow(), F(['orange']))], [2, 3]);
  assert.deepEqual([...matchOf(flow(), F(['black']))], [0, 1, 2]);
});

test('colors are alternatives, types are alternatives, and a color narrows a type', () => {
  assert.deepEqual([...matchOf(flow(), F(['black', 'orange']))], [0, 1, 2, 3]);
  assert.deepEqual([...matchOf(flow(), F([], ['Drawers', 'Cases & Extenders']))], [0, 1, 3]);
  assert.deepEqual([...matchOf(flow(), F(['orange'], ['Drawers', 'Faceplates & Handles']))], [2]);
  // a filter nothing meets is an empty set, not "no filter"
  assert.deepEqual([...matchOf(flow(), F(['orange'], ['Drawers']))], []);
  assert.equal(matchGrams(flow(), matchOf(flow(), F(['orange']))), 50);
});

test('the flow of what is in: the matching parts under new indexes, their groups re-added, only the filaments they wear', () => {
  const fl = flow(), sub = subFlow(fl, matchOf(fl, F([], ['Drawers', 'Cases & Extenders'])));   // D1, D2 and the clip; the faceplate is out
  assert.deepEqual(sub.parts.map((p) => p.key), ['D1', 'D2', 'C1']);
  // the groups point at the NEW indexes, and a group with nothing in is gone
  assert.deepEqual(sub.groups.map((g) => [g.key, g.parts, g.grams]), [['["black"]', [0, 1], 150], ['["orange"]', [2], 20]]);
  for (const g of sub.groups) for (const i of g.parts) assert.deepEqual(sub.parts[i].ids, g.ids, 'a group holds the parts of its own combination');
  assert.deepEqual([sub.grams, sub.pieces, sub.filtered], [170, 3, { parts: 3, of: 4 }]);
  // the spools are the build's: their grams are not cut down to what is shown
  assert.deepEqual(sub.filaments.map((x) => [x.id, x.grams]), [['black', 165], ['orange', 35]]);
  assert.equal(fl.parts.length, 4, 'the whole flow is left as it was');
});

test('a part found by one color keeps every filament it prints in; a filament nothing shown wears is left out', () => {
  const fl = flow();
  const face = subFlow(fl, matchOf(fl, F(['orange'], ['Faceplates & Handles'])));   // the faceplate alone, found by its orange
  assert.deepEqual(face.parts.map((p) => p.key), ['F1']);
  assert.deepEqual(face.filaments.map((x) => x.id), ['black', 'orange'], 'its black body\'s spool is still drawn');
  assert.deepEqual(face.groups.map((g) => [g.ids, g.multi, g.grams]), [[['black', 'orange'], true, 30]]);
  const drawers = subFlow(fl, matchOf(fl, F([], ['Drawers'])));
  assert.deepEqual(drawers.filaments.map((x) => x.id), ['black'], 'orange prints nothing that is shown');
});

test('the flat drawing of a filtered flow holds only what is in, and nothing faded', () => {
  const fl = flow(), sub = subFlow(fl, matchOf(fl, F(['orange'], ['Cases & Extenders'])));   // the clip alone
  const geom = layoutTopDown(sub, { width: 900, measure: (t) => t.length * 7, label: (x) => x.id });
  const svg = flowSvg({ flow: sub, geom, labelOf: (x) => x.name, nameOf: (p) => p.name, thumbOf: () => null });
  assert.deepEqual([...svg.matchAll(/<g class="pf-tile" data-part="(\d+)"[^>]*aria-label="([^":]+)/g)].map((x) => [Number(x[1]), x[2]]), [[0, 'C1 ×1']]);
  assert.equal([...svg.matchAll(/<g class="pf-spool"/g)].length, 1, 'one spool: the orange one');
  assert.equal(svg.includes('pf-fade'), false);
});

test('a filter nothing meets gives an empty flow, with nothing to lay out', () => {
  const fl = flow(), sub = subFlow(fl, matchOf(fl, F(['orange'], ['Drawers'])));
  assert.deepEqual([sub.parts.length, sub.groups.length, sub.filaments.length, sub.grams], [0, 0, 0, 0]);
});

test('the phone\'s Flow list leaves out what is out, a group with nothing in, and says a group\'s share', () => {
  const fl = flow();
  const draw = (match) => renderFlowList({ flow: fl, labelOf: (f) => f.name, nameOf: (p) => p.name, thumbOf: () => null, D: (h) => h, gramsText: (g) => `${Math.round(g)} g`, match },
    { open: new Set(), spool: null, row: null }, () => {});
  const names = (w) => [...w.querySelectorAll('.pfl-row .pfl-name')].map((n) => n.textContent);
  assert.deepEqual(names(draw(null)), ['D1', 'D2', 'F1', 'C1']);
  const w = draw(new Set([0, 3]));   // D1 and the clip
  assert.deepEqual(names(w), ['D1', 'C1']);
  assert.equal(w.querySelectorAll('.pfl-group').length, 2, 'the faceplates\' group has no row in and is left out');
  assert.match(w.querySelector('.pfl-sum').textContent, /^100 g of 150 g/, 'the black group shows its share of its whole');
  const none = draw(new Set());
  assert.equal(none.querySelectorAll('.pfl-row').length, 0);
  assert.ok(none.querySelector('.pfl-none'), 'an empty result says so');
});
