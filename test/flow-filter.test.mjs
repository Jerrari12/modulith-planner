// THE FILTER of the filament flow (js/workspaces/parts-flow.js matchOf, 2026-12-08): Color and Part type chips. Chips of one
// row are alternatives, the two rows narrow each other. The pictures FADE what is out (flowSvg's pf-fade), the phone's Flow
// list leaves it out (flow-list.js `match`).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
// a fake page, not jsdom: the deploy's unit job installs no packages (test/lib/fake-dom.mjs)
import { installFakeDocument } from './lib/fake-dom.mjs';

let matchOf, matchGrams, flowSvg, renderFlowList, layoutTopDown;
before(async () => {
  installFakeDocument();
  ({ matchOf, matchGrams, flowSvg } = await import('../js/workspaces/parts-flow.js'));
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

test('the flat drawing fades what is out and hides nothing', () => {
  const fl = flow(), geom = layoutTopDown(fl, { width: 900, measure: (t) => t.length * 7, label: (x) => x.id });
  const opts = { flow: fl, geom, labelOf: (x) => x.name, nameOf: (p) => p.name, thumbOf: () => null };
  const plain = flowSvg(opts), m = matchOf(fl, F(['orange'], ['Cases & Extenders']));   // the clip alone
  const faded = flowSvg({ ...opts, match: m });
  const tiles = (svg) => [...svg.matchAll(/<g class="pf-tile([^"]*)" data-part="(\d+)"/g)].map((x) => [Number(x[2]), x[1].includes('pf-fade')]);
  assert.deepEqual(tiles(plain), [[0, false], [1, false], [2, false], [3, false]], 'unfiltered, nothing is faded');
  assert.equal(plain.includes('pf-fade'), false);
  assert.deepEqual(tiles(faded).sort((a, b) => a[0] - b[0]), [[0, true], [1, true], [2, true], [3, false]], 'every tile is still drawn; only the clip is lit');
  // the black spool prints nothing that is in: it fades; the orange one stays
  const spools = [...faded.matchAll(/<g class="pf-spool([^"]*)"/g)].map((x) => x[1].includes('pf-fade'));
  assert.deepEqual(spools.sort(), [false, true]);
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
