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

test('an optional part says so in its row, its details and its group; a required one does not (2026-12-22)', () => {
  const flow = flowOf(['P0', 'P1']);
  flow.parts[1].optional = true;
  flow.groups = [{ key: '["a"]', ids: ['a'], multi: false, optional: false, parts: [0], grams: 10 }, { key: 'optional ["a"]', ids: ['a'], multi: false, optional: true, parts: [1], grams: 11 }];
  const w = draw(flow, { open: new Set(), spool: null, row: 'P1' });
  assert.deepEqual(w.querySelectorAll('.pfl-sum').map((s) => s.textContent), ['10 g', '11 g · optional']);
  assert.deepEqual(w.querySelectorAll('.pfl-name').map((s) => s.textContent), ['P0', 'P1Optional']);
  assert.match(w.querySelector('.pfl-detail').textContent, /Optional: not counted in the build’s weight or spools\./);
});

// THE PAGE (2026-12-13): with `page` the list is printed as a page of the manual - light in both themes (data-mode="light" on
// it), the desktop print's headings, a legend entry a spool, the Fig. 1 caption on the whole build's grams, and the bought rows
// in a HARDWARE TO BUY box whose rows open their details as a part's do. A selected bought row is kept by its key like a part.
const hw = [{ key: 'Hardware|M3 nut', name: 'M3 hex nut', qty: 4, thumb: null, have: 0 }, { key: 'Hardware|Magnet', name: 'Magnet', qty: 6, thumb: null, have: 6 }];
const drawPage = (flow, state, page, more = {}) => renderFlowList({ flow, labelOf: (f) => f.name, nameOf: (p) => p.name, thumbOf: () => null, D: (h) => h,
  gramsText: (g) => `${Math.round(g)} g`, page, ...more }, state, () => {});

test('the page: a light page, the two headings, a legend entry a spool, the caption on the whole build, no old note', () => {
  const w = drawPage(flowOf(['P0', 'P1']), { open: new Set(), spool: null, row: null }, { title: 'Garage wall', hardware: [] });
  assert.equal(w.getAttribute('data-mode'), 'light');
  assert.ok(w.classList.contains('paper'));
  assert.equal(w.querySelector('.pfl-title').textContent, 'Garage wall');
  assert.deepEqual(w.querySelectorAll('.pfl-h').map((h) => h.textContent), ['Filaments', 'Printed parts']);
  assert.equal(w.querySelectorAll('.pfl-spools .pfl-chip .nm b').length, 2, 'a legend entry a spool');
  assert.equal(w.querySelector('.pfl-lede').textContent, 'PLA a is most of this build: 100 g of 200 g. Start those prints first.');
  assert.match(w.querySelector('.pfl-fig').textContent, /^Fig\. 1 Where 200 g of filament goes\./);
  assert.equal(w.querySelectorAll('.pfl-note, .pfl-hw').length, 0, 'no old note, and no hardware box with nothing bought');
});

test('the page: HARDWARE TO BUY tallies its rows; a bought row opens its details and stays open by its key', () => {
  const state = { open: new Set(), spool: null, row: 'Hardware|M3 nut' };
  const w = drawPage(flowOf(['P0']), state, { title: null, hardware: hw }, { trackOf: (k) => `track ${k}`, linkOf: (k) => (k === 'Hardware|M3 nut' ? { el: 'Amazon', disclosure: 'As an Amazon Associate I earn from qualifying purchases.' } : null) });
  assert.equal(state.row, 'Hardware|M3 nut', 'a bought row is not cleared as if it had left the build');
  assert.equal(w.querySelector('.pfl-hwbar span').textContent, '2 kinds · 10 pieces');
  const rows = w.querySelectorAll('.pfl-hwrow');
  assert.deepEqual(rows.map((r) => r.querySelector('.pfl-qty').textContent), ['×4', '✓ ×6'], 'counts as the part rows show them');
  assert.ok(rows[0].classList.contains('sel') && rows[1].classList.contains('done'));
  const d = w.querySelector('.pfl-hw .pfl-detail');
  assert.equal(rows[0].getAttribute('aria-controls'), d.id);
  assert.match(d.textContent, /track Hardware\|M3 nut/);
  assert.match(d.textContent, /Amazon.*Amazon Associate/);
  assert.equal(w.querySelectorAll('.pfl-title').length, 0, 'no name, no pencilled title');
  // the bought row gone from the build (a filter, a smaller build): the selection clears
  drawPage(flowOf(['P0']), state, { title: null, hardware: [] });
  assert.equal(state.row, null);
});

test('without the page (?flowlook=classic) the list is as it was: no paper, the old note, no hardware box', () => {
  const w = draw(flowOf(['P0']), { open: new Set(), spool: null, row: null });
  assert.equal(w.getAttribute('data-mode'), null);
  assert.equal(w.querySelectorAll('.pfl-h, .pfl-fig, .pfl-hw').length, 0);
  assert.equal(w.querySelectorAll('.pfl-note').length, 1);
});
