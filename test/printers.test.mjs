/* The printer list (js/catalog/data.js) and the events that say which printers people have (js/ui/setup.js printerEvents).
   Ids ride in share links and saved builds, so a printer that was once listed stays. Plain node, no packages. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const GEN2 = vm.runInNewContext(`${read('vendor/requirement-scope.js')}\n${read('catalog/data.js')}\nGEN2`, { console });
globalThis.GEN2 = GEN2;     // the setup sheet reads the page's own
const { fitLine, maxW, printerEvents } = await import('../js/ui/setup.js'), { layoutRules } = await import('../js/rules/layout.js'), { computeBom } = await import('../js/rules/bom.js'), { bedLimits } = await import('../js/generate.js');
const LIST = GEN2.printers.filter((p) => !['any', 'custom'].includes(p.id)), of = (id) => LIST.find((p) => p.id === id);
const WERE = 'coreone coreoneindx coreonel coreonelindx mk4 mini xl bambux1 a1mini a2l h2d h2s x2d p2s h3c k1 k1max k2 k2pro k2plus k3 ender3 ender5plus centauri centauri2 neptune4 neptune4plus neptune4max kobras1 kobrax ad5m creator5 qidiq2 qidiplus4 sv06 sv06plus sv08 snapmakeru1 voronv0 voron250 voron300 voron24 switchwire';     // listed on 2026-12-22

test('every printer has its own id, a bed and a maker, and none that was listed is gone', () => {
  assert.equal(new Set(LIST.map((p) => p.id)).size, LIST.length);
  for (const p of LIST) { assert.match(p.id, /^[a-z0-9]+$/); assert.ok(p.d ? p.d >= 100 && p.d <= 500 && p.x === p.y && p.x === Math.floor(p.d / Math.SQRT2) : p.x >= 100 && p.x <= 500 && p.y >= 100 && p.y <= 500, `${p.id}: ${p.x} x ${p.y}`); assert.ok(p.group && p.label, p.id); }
  assert.deepEqual(WERE.split(' ').filter((id) => !of(id)), []);
});

test('a maker is one heading in the menu, not two', () => {
  const heads = LIST.map((p) => p.group).filter((g, i, all) => g !== all[i - 1]);
  assert.equal(new Set(heads).size, heads.length, heads.join(', '));
});

/* the top bar shows a label up to its first " / ", so that is what the owner reads back */
test('a printer added since then is named on its own in the top bar', () => {
  const short = (p) => p.label.split(' / ')[0], all = LIST.map(short), added = LIST.filter((p) => !WERE.split(' ').includes(p.id));
  for (const p of added) { assert.equal(all.filter((n) => n === short(p)).length, 1, short(p)); assert.ok(short(p).length <= 'Prusa CORE One L + INDX'.length, short(p)); }
  for (const name of ['Positron', 'Micron+', 'Salad Fork 180', 'Ender Extender 400', 'Rat Rig V-Core 400', 'Creality Hi', 'SPARKX i7', 'Bambu X1', 'Bambu P1S', 'Bambu A1', 'Prusa MK4S', 'Prusa MK3S+']) assert.ok(all.includes(name), name);
});

test('the machines that left an entry have the bed they had in it', () => {
  const bed = (id) => [of(id).x, of(id).y];
  for (const id of ['bambup1', 'bambua1']) assert.deepEqual(bed(id), bed('bambux1')); assert.deepEqual(bed('mk3'), bed('mk4'));
});

test('what the smaller beds hold', () => {
  const wide = (id) => [59, 115, 165, 185, 240, 270].map((len) => maxW(len, GEN2.bedOf(id)));
  assert.deepEqual(wide('rookmk1'), [1, 0, 0, 0, 0, 0]); assert.deepEqual(wide('the100'), [1, 1, 1, 0, 0, 0]); assert.deepEqual(wide('positron'), [2, 2, 2, 0, 0, 0]);
  assert.deepEqual(wide('q1pro'), [2, 2, 2, 2, 2, 0]); assert.deepEqual(wide('vz330'), [3, 3, 3, 3, 3, 3]); assert.deepEqual(wide('qidimax4'), [4, 4, 4, 4, 4, 4]);
});

/* ROUND BEDS. The smallest circle round the printed file as it lies on the bed, mm, measured on every file on 2026-12-23: the case
   without its corner disks, the Classic drawer with its handle, the under-table rail; the largest of the heights each comes in */
const CIRCLE = {
  '1W 59': [101.3, 91.1, 109.4], '2W 59': [183.0, 170.2, 187.6], '1W 115': [139.8, 137.7, 145.8], '2W 115': [205.5, 193.9, 206.0],
  '3W 115': [284.5, 272.1, 284.9], '4W 115': [367.7, 354.9, 367.9], '1W 165': [183.1, 184.2, 189.9], '2W 165': [235.2, 227.0, 235.9],
  '3W 165': [306.7, 295.0, 307.2], '4W 165': [385.1, 372.8, 385.5], '1W 185': [201.4, 203.3, 210.7], '2W 185': [249.5, 242.7, 250.2],
  '3W 185': [317.3, 306.0, 317.9], '4W 185': [393.6, 381.5, 394.0], '1W 240': [252.8, 256.5, 253.2], '2W 240': [292.6, 288.6, 293.2],
  '3W 240': [350.8, 341.2, 351.5], '4W 240': [421.1, 409.7, 421.6], '1W 270': [281.5, 285.9, 292.8], '2W 270': [317.6, 315.0, 319.3],
  '3W 270': [371.6, 363.6, 372.3], '4W 270': [438.3, 427.3, 438.8]
};
const round = (d) => ({ x: Math.floor(d / Math.SQRT2), y: Math.floor(d / Math.SQRT2), d }), DELTAS = LIST.filter((p) => p.d);
test('a round bed never takes a part that is longer than it is across, and gives up little', () => {
  assert.equal(DELTAS.map((p) => `${p.id} ${p.d}`).sort().join(', '), 'artemis 290, deltaflyer 110, flsuns1 320, flsunt1 260, flsunv400 300, ht90 300, rostock4 280');
  for (const [key, need] of Object.entries(CIRCLE)) {
    const [w, len] = key.split('W ').map(Number), fits = (bed) => [GEN2.fitsBed(bed, w * 88, len), GEN2.classicFits(bed, w, len), GEN2.railFits(bed, w, len)];
    for (let d = 100; d <= 500; d += 1) fits(round(d)).forEach((yes, i) => assert.ok(!yes || need[i] <= d, `${key} on ${d}: ${['case', 'Classic drawer', 'rail'][i]} needs ${need[i]}`));
    fits(round(Math.ceil(Math.hypot(w * 88, len)) + 18)).forEach((yes, i) => assert.ok(yes, `${key}: ${['case', 'Classic drawer', 'rail'][i]}, 18 mm past the diagonal`));
  }
});
test('the HT90: what the setup sheet, the layout, the parts list and the model say', () => {
  const wide = (id) => [59, 115, 165, 185, 240, 270].map((len) => maxW(len, GEN2.bedOf(id)));
  assert.deepEqual(wide('ht90'), [3, 3, 2, 2, 2, 1]); assert.deepEqual(wide('flsuns1'), [3, 3, 3, 2, 2, 1]); assert.deepEqual(wide('flsunt1'), [2, 2, 2, 2, 1, 0]); assert.deepEqual(wide('deltaflyer'), [1, 0, 0, 0, 0, 0]);
  assert.equal(fitLine(240, 'ht90'), 'Round bed, 300 mm across · at 240 mm you can print cases up to 2W.');
  const kit = JSON.parse(readFileSync(new URL('../builds/240-undertable-3w2h.json', import.meta.url), 'utf8')).build;
  const build = (more) => ({ ...kit, railMaxW: null, length: 240, printer: 'ht90', placed: [{ ...kit.placed[0], id: 1, x: 0, y: 0, w: 2, hh: 2, fill: 'classic' }, { ...kit.placed[0], id: 2, x: 2, y: 0, w: 2, hh: 2, fill: 'decor' }], ...more });
  const R = layoutRules(build(), GEN2); assert.equal(R.fillFits(2, 'classic'), true); assert.equal(R.fillFits(3, 'decor'), false); assert.equal(R.fitProblem(3, 'decor'), 'Case (264×240mm) won\'t fit your 300mm round bed');
  const rails = (b) => computeBom(b, GEN2).flatMap((s) => s.items).filter((i) => /Under Table Rails/.test(i.name)).map((i) => [i.variant, i.qty]);
  assert.deepEqual(bedLimits(build(), GEN2), { rail: 2, bracket: 3 }); assert.deepEqual(rails(build()), [['2W section', 2]]);
  assert.deepEqual(bedLimits(build({ length: 270 }), GEN2), { rail: 1, bracket: 3 }); assert.deepEqual(rails(build({ length: 270 })), [['1W section', 4]]);
  assert.deepEqual(['flsunt1', 'rostock4', 'deltaflyer'].map((id) => GEN2.wallMount.maxW(GEN2.bedOf(id))), [2, 3, 1]);
});
test('a rectangular bed holds what it held', () => {
  for (const p of LIST.filter((q) => !q.d)) for (const w of [1, 2, 3, 4]) for (const len of [59, 115, 165, 185, 240, 270]) {
    const bed = GEN2.bedOf(p.id), was = (a, b) => (a <= p.x && b <= p.y) || (a <= p.y && b <= p.x);
    assert.deepEqual([GEN2.fitsBed(bed, w * 88, len), GEN2.classicFits(bed, w, len), GEN2.railFits(bed, w, len)], [was(w * 88, len), was(w * 88, len + 10), was(w * 88, len)], `${p.id} ${w}W ${len}`);
  }
});

const on = (printer, x = null, y = null) => ({ printer, customBed: { x, y } });
test('a new build says which printer it is for, or that it was skipped', () => {
  assert.deepEqual(printerEvents(on('any'), on('mk4'), true), ['printer:mk4']);
  assert.deepEqual(printerEvents(on('mk4'), on('mk4'), true), ['printer:mk4']);
  assert.deepEqual(printerEvents(on('any'), on('any'), true), ['printer:skipped']);
});
test('an edit says it only when the printer is another one', () => {
  assert.deepEqual(printerEvents(on('mk4'), on('mk4'), false), []);
  assert.deepEqual(printerEvents(on('mk4'), on('xl'), false), ['printer:xl']);
  assert.deepEqual(printerEvents(on('mk4'), on('any'), false), ['printer:any']);
});
test('a typed bed goes out to the nearest 5 mm, and once', () => {
  assert.deepEqual(printerEvents(on('any'), on('custom', '251', '218'), true), ['printer:custom', 'bed:250x220']);
  assert.deepEqual(printerEvents(on('custom', 251, 218), on('custom', '251', '218'), false), []);
  assert.deepEqual(printerEvents(on('custom', 251, 218), on('custom', '300', '218'), false), ['printer:custom', 'bed:300x220']);
});
