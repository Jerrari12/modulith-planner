/* The printer list (js/catalog/data.js) and the events that say which printers people have (js/ui/setup.js printerEvents).
   Ids ride in share links and saved builds, so a printer that was once listed stays. Plain node, no packages. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { maxW, printerEvents } from '../js/ui/setup.js';

const read = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const GEN2 = vm.runInNewContext(`${read('vendor/requirement-scope.js')}\n${read('catalog/data.js')}\nGEN2`, { console });
const LIST = GEN2.printers.filter((p) => !['any', 'custom'].includes(p.id)), of = (id) => LIST.find((p) => p.id === id);
const WERE = 'coreone coreoneindx coreonel coreonelindx mk4 mini xl bambux1 a1mini a2l h2d h2s x2d p2s h3c k1 k1max k2 k2pro k2plus k3 ender3 ender5plus centauri centauri2 neptune4 neptune4plus neptune4max kobras1 kobrax ad5m creator5 qidiq2 qidiplus4 sv06 sv06plus sv08 snapmakeru1 voronv0 voron250 voron300 voron24 switchwire';     // listed on 2026-12-22

test('every printer has its own id, a bed and a maker, and none that was listed is gone', () => {
  assert.equal(new Set(LIST.map((p) => p.id)).size, LIST.length);
  for (const p of LIST) { assert.match(p.id, /^[a-z0-9]+$/); assert.ok(p.x >= 100 && p.x <= 500 && p.y >= 100 && p.y <= 500, `${p.id}: ${p.x} x ${p.y}`); assert.ok(p.group && p.label, p.id); }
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
  const wide = (id) => [59, 115, 165, 185, 240, 270].map((len) => maxW(len, of(id)));
  assert.deepEqual(wide('rookmk1'), [1, 0, 0, 0, 0, 0]); assert.deepEqual(wide('the100'), [1, 1, 1, 0, 0, 0]); assert.deepEqual(wide('positron'), [2, 2, 2, 0, 0, 0]);
  assert.deepEqual(wide('q1pro'), [2, 2, 2, 2, 2, 0]); assert.deepEqual(wide('vz330'), [3, 3, 3, 3, 3, 3]); assert.deepEqual(wide('qidimax4'), [4, 4, 4, 4, 4, 4]);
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
