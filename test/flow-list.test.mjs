// THE FLOW LIST's state rules (js/workspaces/flow-list.js, the filament flow on a phone, 2026-12-07). The caller keeps the open
// groups, the spotlighted spool and the selected row across redraws; after the build changes, that state must not point at a
// different part (a row is kept by its key, not its index) or dim every group for a spool that is gone. Also the collapse rule:
// a group shows 6 rows and "N more", but a group of 7 shows all 7 (a "1 more" button would cost as much space as the row).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
// a fake page, not jsdom: the deploy's unit job installs no packages (test/lib/fake-dom.mjs)
import { installFakeDocument } from './lib/fake-dom.mjs';

let renderFlowList;
before(async () => {
  installFakeDocument();
  ({ renderFlowList } = await import('../js/workspaces/flow-list.js'));
});

const fil = (id, hex) => ({ id, material: 'PLA', name: `PLA ${id}`, hex, grams: 100, spools: 1, recommended: 1, small: false });
function flowOf(names, { filaments = [fil('a', '#111111'), fil('b', '#ff6a1a')] } = {}) {
  const parts = names.map((n, i) => ({ key: n, name: n, variant: '', qty: 1, grams: 10 + i, unpriced: false, ids: ['a'], body: ['a'] }));
  const grams = parts.reduce((s, p) => s + p.grams, 0);
  return { filaments, parts, groups: [{ key: '["a"]', ids: ['a'], multi: false, parts: parts.map((_, i) => i), grams }] };
}
const draw = (flow, state) => renderFlowList({ flow, labelOf: (f) => f.name, nameOf: (p) => p.name, thumbOf: () => null, D: (h) => h,
  gramsText: (g) => `${Math.round(g)} g` }, state, () => {});
const names = (n) => Array.from({ length: n }, (_, i) => `P${i}`);

test('a selected row is its part, by key: reordering the build keeps the same part open', () => {
  const state = { open: new Set(), spool: null, row: 'P2' };
  let w = draw(flowOf(['P0', 'P1', 'P2']), state);
  assert.equal(w.querySelector('.pfl-row.sel .pfl-name').textContent, 'P2');
  w = draw(flowOf(['P2', 'P0', 'P1']), state);   // the same parts, another order: index 2 is now P1
  assert.equal(w.querySelector('.pfl-row.sel .pfl-name').textContent, 'P2');
  const sel = w.querySelector('.pfl-row.sel');
  assert.ok(w.querySelector(`#${sel.getAttribute('aria-controls')}.pfl-detail`), 'the row names the details it opens');
});

test('a selected part that left the build clears; it does not open another part', () => {
  const state = { open: new Set(), spool: null, row: 'P2' };
  const w = draw(flowOf(['P0', 'P1']), state);
  assert.equal(state.row, null);
  assert.equal(w.querySelectorAll('.pfl-row.sel, .pfl-detail').length, 0);
});

test('a spotlighted spool that left the build clears, so no group stays dimmed with nothing to untap', () => {
  const state = { open: new Set(), spool: 'gone', row: null };
  const w = draw(flowOf(['P0']), state);
  assert.equal(state.spool, null);
  assert.equal(w.querySelectorAll('.pfl-group.dim').length, 0);
  state.spool = 'b';   // a spool still in the build that prints nothing here dims the group, and its chip is pressed
  const w2 = draw(flowOf(['P0']), state);
  assert.equal(w2.querySelectorAll('.pfl-group.dim').length, 1);
  assert.equal(w2.querySelector('.pfl-chip.on').getAttribute('aria-pressed'), 'true');
});

test('collapse: 7 rows show whole; 8 show 6 and "2 more" with the grams they hide; opened, "Show fewer"', () => {
  const s7 = { open: new Set(), spool: null, row: null };
  const w7 = draw(flowOf(names(7)), s7);
  assert.equal(w7.querySelectorAll('.pfl-row').length, 7);
  assert.equal(w7.querySelectorAll('.pfl-more').length, 0);
  const s8 = { open: new Set(), spool: null, row: null };
  const w8 = draw(flowOf(names(8)), s8);
  assert.equal(w8.querySelectorAll('.pfl-row').length, 6);
  assert.equal(w8.querySelector('.pfl-more').textContent, '2 more parts · 33 g');   // P6 16 g + P7 17 g
  s8.open.add('["a"]');
  const open = draw(flowOf(names(8)), s8);
  assert.equal(open.querySelectorAll('.pfl-row').length, 8);
  assert.equal(open.querySelector('.pfl-more').textContent, 'Show fewer');
});
