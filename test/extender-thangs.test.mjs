/* CASE EXTENDERS ON THANGS (2026-12-21, Joey). Thangs has two Case Extender pages, read in the Thangs API that day:
 *   GEN2 59 - Case Extenders   (1504074)  59-1W-1H and 59-2W-1H, every 59 extender the planner bills
 *   GEN2 115 - Case Extenders  (1504075)  115-1W-1H and 115-2W-1H only (Printables' 115 page has 1W to 4W)
 * So a row links Thangs only where that page holds its file: every 59 extender, and the 115's 1W and 2W. The 115's 3W and
 * 4W and the other four lengths keep a Thangs search in the Parts list (the catalog's partLinks) and no Thangs entry on the
 * stage (generate.js, whose split-button omits a store without a page). Printables and Cults are unchanged everywhere.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
const partLinks = vm.runInContext('partLinks', ctx);
const { generateManifest } = await import(pathToFileURL(join(root, 'js', 'generate.js')).href);

const T59 = 'https://than.gs/m/1504074', T115 = 'https://than.gs/m/1504075';
const PAGES = {
  59: { p: 'https://www.printables.com/model/1563420-gen2-59-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-case-extenders' },
  115: { p: 'https://www.printables.com/model/1563509-gen2-115-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-case-extenders' },
  185: { p: 'https://www.printables.com/model/1706520-gen2-185-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-case-extenders' },
};
const store = (name, id) => partLinks(name).stores.find((s) => s.id === id);

test('the Parts list: the 59 extenders and the 115\'s 1W and 2W link their Thangs page; Printables and Cults are unchanged', () => {
  const cases = [[59, 1, T59], [59, 2, T59], [115, 1, T115], [115, 2, T115]];
  for (const [L, w, t] of cases) {
    const name = `GEN2 ${L} Case Extender - ${w}W-1H`;
    assert.deepEqual([store(name, 'thangs').url, store(name, 'thangs').exact], [t, true], name);
    assert.deepEqual([store(name, 'printables').url, store(name, 'printables').exact], [PAGES[L].p, true], name + ' Printables');
    assert.deepEqual([store(name, 'cults').url, store(name, 'cults').exact], [PAGES[L].c, true], name + ' Cults');
  }
});

test('the Parts list: an extender whose Thangs page does not hold it keeps a Thangs search, never another width\'s page', () => {
  for (const name of ['GEN2 115 Case Extender - 3W-1H', 'GEN2 115 Case Extender - 4W-1H', 'GEN2 185 Case Extender - 2W-1H', 'GEN2 270 Case Extender - 1W-1H']) {
    const t = store(name, 'thangs');
    assert.equal(t.exact, false, name);
    assert.match(t.url, /^https:\/\/thangs\.com\/search\//, name);
  }
  assert.equal(store('GEN2 115 Case Extender - 4W-1H', 'printables').url, PAGES[115].p, 'its Printables page holds 1W to 4W');
});

/* the stage: a shelf taller than its case bills extenders (2026-12-21: generate.js extenderLinks) */
const shelfOn = (length, w) => generateManifest({ mount: 'wall', length, gridW: 4, gridH: 4, nextId: 2, faceStyle: 'essential',
  placed: [{ id: 1, x: 0, y: 0, w, hh: 4, fill: 'shelf', shelves: 0 }] }).manifest;
const extenderRow = (m) => m.parts.find((p) => p.type === 'CaseExtender');

test('the stage: the same rule - Thangs on the 59 and on the 115\'s 1W and 2W, none elsewhere', () => {
  for (const [L, w, t] of [[59, 1, T59], [59, 2, T59], [115, 1, T115], [115, 2, T115], [115, 3, undefined], [115, 4, undefined], [185, 2, undefined]]) {
    const row = extenderRow(shelfOn(L, w));
    assert.ok(row, `${L}-${w}W: a 2H shelf bills an extender`);
    assert.equal(row.links.t, t, `${L}-${w}W Thangs`);
    assert.equal(row.links.p, PAGES[L] ? PAGES[L].p : row.links.p, `${L}-${w}W Printables`);
  }
});
