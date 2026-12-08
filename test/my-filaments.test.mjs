/* My filaments (js/state/my-filaments.js): the visitor's own filaments kept in this browser. The list's cleaner, each
   change as a re-read and one write (two tabs keep both), the one step back, the backup reminder's counts, and the entry
   a list item makes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MY_KEY, MY_MAX, cleanFields, cleanLibrary, readLibrary, addItem, updateItem, removeItem, duplicateItem, undoLast, refusal, freeName,
  needsBackup, markExported, dismissReminder, toEntry, fromEntry, holds } from '../js/state/my-filaments.js';
import { customOf, finishOf } from '../js/colors/custom-filament.js';
import { cleanFilament } from '../js/rules/schema.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, raw: () => JSON.parse(m.get(MY_KEY) || 'null') }; };
const throwing = { getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } };
const readOnly = (s) => ({ getItem: s.getItem, setItem() { throw new Error('quota'); } });
const BLUE = { name: 'eSun Blue', hex: '#2E8FDC', material: 'PLA', sheen: 'none' };
const COPPER = { name: 'Sunlu Silk Copper', hex: '#b8733a', material: 'PLA', sheen: 'silk' };
const NIGHT = { name: 'Galaxy Night', hex: '#1b1d2a', material: 'PETG', sheen: 'none', flake: 'gold' };

test('cleanFields keeps a whole filament and refuses a broken one outright', () => {
  assert.deepEqual(cleanFields(BLUE), { name: 'eSun Blue', hex: '#2e8fdc', material: 'PLA', sheen: 'none' });
  assert.deepEqual(cleanFields({ ...NIGHT, name: '  Galaxy   Night ', extra: 1 }), { name: 'Galaxy Night', hex: '#1b1d2a', material: 'PETG', sheen: 'none', flake: 'gold' });
  assert.deepEqual(cleanFields({ name: 'X', hex: '#000000', material: 'Nylon', sheen: 'matte', flake: 'red' }), { name: 'X', hex: '#000000', material: 'PLA', sheen: 'none' });
  for (const bad of [null, [], 'x', { name: 'x' }, { hex: '#000000' }, { name: '', hex: '#000000' }, { name: '   ', hex: '#000000' }, { name: 'x', hex: '#000' }, { name: 'x', hex: 'red' }, { name: 'x'.repeat(81), hex: '#000000' }, { name: 7, hex: '#000000' },
    { name: 'Panchroma Silk Gold', hex: '#000000' }, { name: 'elegoo pla black', hex: '#000000' }, Object.create({ name: 'x', hex: '#000000' })]) assert.equal(cleanFields(bad), null, JSON.stringify(bad));
  assert.equal(cleanFields({ name: 'x'.repeat(80), hex: '#000000' }).name.length, 80);
});

test('a storage that throws reads as an empty list, and a write that fails says so and changes nothing', () => {
  assert.deepEqual(readLibrary(throwing), { v: 1, rev: 0, exportedRev: 0, dismissedRev: 0, items: [] });
  assert.equal(addItem(throwing, BLUE).ok, false);
  assert.equal(addItem(throwing, BLUE).why, 'storage');
  const s = mem(); addItem(s, BLUE);
  const r = addItem(readOnly(s), COPPER);
  assert.deepEqual({ ok: r.ok, why: r.why }, { ok: false, why: 'storage' });
  assert.deepEqual(readLibrary(s).items.map((i) => i.name), ['eSun Blue']);
});

test('hostile stored data: garbage, a prototype key, duplicates and an over-long list all come back safe', () => {
  for (const raw of ['', 'null', '{', '[]', '7', '{"v":2,"items":[{"name":"x","hex":"#000000"}]}']) assert.deepEqual(readLibrary(mem({ [MY_KEY]: raw })).items, [], raw);
  const many = Array.from({ length: 80 }, (_, i) => ({ id: 'abcdefgh' + String(i).padStart(2, '0'), name: 'F' + i, hex: '#000000' }));
  const lib = cleanLibrary({ v: 1, rev: 5, exportedRev: 99, dismissedRev: -3, items: [{ name: 'A', hex: '#111111' }, { name: ' a ', hex: '#222222' }, { id: 'sameid0001', name: 'B', hex: '#111111' }, { id: 'sameid0001', name: 'C', hex: '#111111' },
    JSON.parse('{"name":"P","hex":"#333333","__proto__":{"sheen":"silk"}}'), { name: 'bad', hex: 'x' }, ...many] });
  assert.equal(lib.items.length, MY_MAX);
  assert.deepEqual(lib.items.slice(0, 3).map((i) => i.name), ['A', 'B', 'P'], 'a second item of one name or one id is dropped');
  assert.equal(lib.items[2].sheen, 'none');
  assert.equal(lib.exportedRev, 5, 'never ahead of rev');
  assert.equal(lib.dismissedRev, 0);
  assert.ok(lib.items.every((i) => /^[a-z0-9]{8,24}$/.test(i.id)));
  assert.equal(cleanLibrary({ v: 1, items: [], prev: [{ name: 'A', hex: '#111111' }], last: { kind: 'explode' } }).prev, undefined, 'a step back needs a known kind');
});

test('add: newest first, an id of its own, and the refusals by name', () => {
  const s = mem();
  const a = addItem(s, BLUE, 100), b = addItem(s, COPPER, 200);
  assert.equal(a.ok && b.ok, true);
  assert.deepEqual(readLibrary(s).items.map((i) => [i.name, i.t]), [['Sunlu Silk Copper', 200], ['eSun Blue', 100]]);
  assert.notEqual(a.item.id, b.item.id);
  assert.equal(addItem(s, { ...BLUE, name: ' esun  blue ' }).why, 'name');
  assert.equal(addItem(s, { ...BLUE, name: 'Elegoo PLA Black' }).why, 'catalog');
  assert.equal(addItem(s, { ...BLUE, name: 'ELEGOO PLA BLACK' }).why, 'catalog');
  assert.equal(addItem(s, { ...BLUE, hex: 'blue' }).why, 'invalid');
  assert.equal(readLibrary(s).items.length, 2);
  assert.equal(readLibrary(s).rev, 2, 'a refused change is not a change');
  assert.equal(refusal(readLibrary(s).items, BLUE, a.item.id), null, 'an edit may keep its own name');
});

test('the list holds 50, and the 51st is refused with the reason', () => {
  const s = mem();
  for (let i = 0; i < MY_MAX; i++) assert.equal(addItem(s, { name: 'F' + i, hex: '#000000' }).ok, true);
  assert.equal(addItem(s, BLUE).why, 'full');
  assert.equal(duplicateItem(s, readLibrary(s).items[0].id).why, 'full');
  assert.equal(readLibrary(s).items.length, MY_MAX);
});

test('two tabs: each change re-reads storage, so interleaved writers keep both', () => {
  const s = mem();
  const tabA = readLibrary(s), tabB = readLibrary(s);   // both loaded the empty list
  assert.equal(tabA.items.length + tabB.items.length, 0);
  addItem(s, BLUE); addItem(s, COPPER);   // A, then B, each from its own stale view
  const id = readLibrary(s).items.find((i) => i.name === 'eSun Blue').id;
  addItem(s, NIGHT);                      // A adds again
  updateItem(s, id, { ...BLUE, hex: '#0000ff' });   // B edits by id
  assert.deepEqual(readLibrary(s).items.map((i) => [i.name, i.hex]), [['Galaxy Night', '#1b1d2a'], ['Sunlu Silk Copper', '#b8733a'], ['eSun Blue', '#0000ff']]);
});

test('edit keeps the id and the place; delete leaves the rest; each keeps ONE step back, and an add offers none', () => {
  const s = mem();
  addItem(s, BLUE); addItem(s, COPPER); addItem(s, NIGHT);
  const [n, c, b] = readLibrary(s).items;
  assert.equal(readLibrary(s).prev, undefined, 'an add is undone by deleting');
  const e = updateItem(s, c.id, { ...COPPER, name: 'Sunlu Copper', flake: '#FFAA00' });
  assert.equal(e.ok, true);
  assert.deepEqual(readLibrary(s).items.map((i) => i.id), [n.id, c.id, b.id]);
  assert.deepEqual(readLibrary(s).items[1], { id: c.id, name: 'Sunlu Copper', hex: '#b8733a', material: 'PLA', sheen: 'silk', flake: '#ffaa00', t: e.item.t });
  assert.equal(readLibrary(s).last.kind, 'edit');
  assert.equal(updateItem(s, c.id, { ...COPPER, name: 'Galaxy Night' }).why, 'name');
  assert.equal(updateItem(s, 'nosuchid00', BLUE).why, 'gone');
  // undo the edit: the whole list as it was
  assert.equal(undoLast(s).ok, true);
  assert.deepEqual(readLibrary(s).items[1], c);
  assert.equal(readLibrary(s).prev, undefined, 'one step, not a history');
  assert.equal(undoLast(s).why, 'nothing');
  // delete, close the page (a fresh read), undo
  assert.equal(removeItem(s, n.id).ok, true);
  const reopened = readLibrary(mem({ [MY_KEY]: JSON.stringify(s.raw()) }));
  assert.deepEqual([reopened.last.kind, reopened.last.name, reopened.items.length], ['delete', 'Galaxy Night', 2]);
  assert.equal(removeItem(s, n.id).why, 'gone');
  assert.equal(readLibrary(s).last.name, 'Galaxy Night', 'a refused delete does not disturb the step back');
  undoLast(s);
  assert.deepEqual(readLibrary(s).items.map((i) => i.name), ['Galaxy Night', 'Sunlu Silk Copper', 'eSun Blue']);
  // the next change takes the step's place: an add drops it
  removeItem(s, b.id); addItem(s, { name: 'New', hex: '#123456' });
  assert.equal(readLibrary(s).prev, undefined);
});

test('duplicate makes a copy under a free name, first in the list; freeName counts up and fits the cap', () => {
  const s = mem(); addItem(s, COPPER);
  const d1 = duplicateItem(s, readLibrary(s).items[0].id), d2 = duplicateItem(s, d1.item.id);
  assert.deepEqual(readLibrary(s).items.map((i) => i.name), ['Sunlu Silk Copper (3)', 'Sunlu Silk Copper (2)', 'Sunlu Silk Copper']);
  assert.deepEqual([d2.item.sheen, d2.item.hex], ['silk', '#b8733a']);
  assert.equal(freeName('Fresh', ['Other']), 'Fresh');
  assert.equal(freeName('Elegoo PLA Black', []), 'Elegoo PLA Black (2)', 'never a catalog label');
  const long = freeName('x'.repeat(80), ['x'.repeat(80)]);
  assert.equal(long.length, 80); assert.ok(long.endsWith(' (2)'));
});

test('the backup reminder follows the counts: on after a change, off after Download or Dismiss, on again after the next change', () => {
  const s = mem();
  assert.equal(needsBackup(readLibrary(s)), false, 'an empty list has nothing to lose');
  addItem(s, BLUE);
  assert.equal(needsBackup(readLibrary(s)), true);
  assert.equal(markExported(s).ok, true);
  assert.equal(needsBackup(readLibrary(s)), false);
  addItem(s, COPPER);
  assert.equal(needsBackup(readLibrary(s)), true, 'a change after the Download is not in the file');
  dismissReminder(s);
  assert.equal(needsBackup(readLibrary(s)), false);
  assert.equal(readLibrary(s).exportedRev, 1, 'Dismiss does not claim a backup');
  removeItem(s, readLibrary(s).items[0].id);
  assert.equal(needsBackup(readLibrary(s)), true);
  undoLast(s);
  assert.equal(needsBackup(readLibrary(s)), true, 'an undo is a change too');
});

test('toEntry makes the palette entry every cleaner keeps whole; fromEntry and holds read it back', () => {
  const s = mem(); addItem(s, NIGHT); addItem(s, COPPER);
  const [copper, night] = readLibrary(s).items;
  const e = toEntry(night);
  assert.deepEqual(e, { name: 'Galaxy Night', hex: '#1b1d2a', custom: { v: 1, material: 'PETG', sheen: 'none', flake: 'gold' } });
  assert.deepEqual(cleanFilament(e), e);
  assert.deepEqual(customOf(e), e.custom);
  assert.deepEqual(finishOf(toEntry(copper)), { silk: true, glitter: false, flake: null });
  assert.deepEqual(fromEntry(e), NIGHT);
  assert.equal(fromEntry({ name: 'Plain', hex: '#102030' }), null, 'an entry with no block is not one of the visitor\'s own');
  assert.equal(fromEntry({ name: 'Panchroma Silk Gold', hex: '#c9a227', custom: e.custom }), null);
  assert.equal(holds(readLibrary(s), e), true);
  assert.equal(holds(readLibrary(s), { ...e, hex: '#000000' }), false, 'the same name in another color is another filament');
  assert.equal(holds(readLibrary(s), { ...e, custom: { ...e.custom, flake: 'silver' } }), false);
});

/* ---- the file: Download and Upload ---- */
import { exportFile, planImport, importOutcome, applyImport, FILE_MAX } from '../js/state/my-filaments.js';

test('the file holds the filaments and nothing else, and reading it back into the same list changes nothing', () => {
  const s = mem(); addItem(s, BLUE); addItem(s, NIGHT);
  const file = exportFile(readLibrary(s));
  assert.deepEqual(file, { modulith: 'filaments', v: 1, items: [NIGHT, { ...BLUE, hex: '#2e8fdc' }] });
  const plan = planImport(readLibrary(s), JSON.stringify(file));
  assert.deepEqual({ fresh: plan.fresh.length, differs: plan.differs.length, same: plan.same, skipped: plan.skipped }, { fresh: 0, differs: 0, same: 2, skipped: 0 });
  const before = s.raw();
  assert.equal(applyImport(s, plan).why, 'nothing');
  assert.deepEqual(s.raw(), before, 'nothing to add is no write at all');
});

test('a hostile or broken file is refused with a reason, and a bad item is skipped and counted', () => {
  const lib = readLibrary(mem());
  assert.equal(planImport(lib, 'x'.repeat(FILE_MAX + 1)).why, 'size');
  assert.equal(planImport(lib, '{').why, 'parse');
  for (const bad of ['null', '[]', '{"modulith":"filaments","v":2,"items":[]}', '{"modulith":"colors","v":1,"items":[]}', '{"modulith":"filaments","v":1,"items":{}}', '{"gen2Colors":1}']) assert.equal(planImport(lib, bad).why, 'format', bad);
  const plan = planImport(lib, JSON.stringify({ modulith: 'filaments', v: 1, items: [BLUE, { name: 'bad hex', hex: 'red' }, { name: 'x'.repeat(81), hex: '#000000' }, 7, null, { ...BLUE, hex: '#000000' }, { name: 'Elegoo PLA Black', hex: '#111111' }] }).replace('"name":"bad hex"', '"__proto__":{"sheen":"silk"},"name":"bad hex"'));
  assert.deepEqual(plan.fresh.map((f) => f.name), ['eSun Blue']);
  assert.equal(plan.skipped, 5, 'a bad hex, an over-long name, a number, a null, and a second filament of one name');
  assert.deepEqual(plan.catalog, ['Elegoo PLA Black']);
});

test('upload: a new one is added, one that differs is replaced or kept beside as "(2)" by choice, and Undo puts the list back', () => {
  const s = mem(); addItem(s, BLUE, 1); addItem(s, NIGHT, 2);
  const blueId = readLibrary(s).items.find((i) => i.name === 'eSun Blue').id;
  const file = JSON.stringify({ modulith: 'filaments', v: 1, items: [COPPER, { ...NIGHT, hex: '#000011', flake: 'silver' }, { ...BLUE, hex: '#2e8fdc' }, { name: ' ESUN blue ', hex: '#ff0000' }] });
  const plan = planImport(readLibrary(s), file);
  assert.deepEqual({ fresh: plan.fresh.map((f) => f.name), differs: plan.differs.map((f) => f.name), same: plan.same, skipped: plan.skipped }, { fresh: ['Sunlu Silk Copper'], differs: ['Galaxy Night'], same: 1, skipped: 1 });
  // what each choice would do, before anything is written
  assert.deepEqual((({ added, replaced, left }) => ({ added, replaced, left }))(importOutcome(readLibrary(s).items, plan, [])), { added: 2, replaced: 0, left: 0 });
  assert.deepEqual((({ added, replaced, left }) => ({ added, replaced, left }))(importOutcome(readLibrary(s).items, plan, ['galaxy night'])), { added: 1, replaced: 1, left: 0 });
  assert.equal(readLibrary(s).items.length, 2, 'a plan writes nothing');
  // keep both
  const kept = applyImport(s, plan, [], 9);
  assert.deepEqual([kept.ok, kept.added, kept.replaced], [true, 2, 0]);
  assert.deepEqual(readLibrary(s).items.map((i) => [i.name, i.hex]), [['Sunlu Silk Copper', '#b8733a'], ['Galaxy Night (2)', '#000011'], ['Galaxy Night', '#1b1d2a'], ['eSun Blue', '#2e8fdc']]);
  assert.deepEqual(readLibrary(s).last, { kind: 'upload', name: '', added: 2, replaced: 0 });
  assert.equal(needsBackup(readLibrary(s)), true, 'an Upload is not a backup of what the list now holds');
  undoLast(s);
  assert.deepEqual(readLibrary(s).items.map((i) => i.name), ['Galaxy Night', 'eSun Blue']);
  // replace: the item keeps its id and its place, and takes every field (the flake too)
  const nightId = readLibrary(s).items[0].id;
  const rep = applyImport(s, plan, ['Galaxy Night'], 9);
  assert.deepEqual([rep.added, rep.replaced], [1, 1]);
  assert.deepEqual(readLibrary(s).items.map(({ t, ...i }) => i), [{ id: readLibrary(s).items[0].id, ...COPPER }, { id: nightId, ...NIGHT, hex: '#000011', flake: 'silver' }, { id: blueId, ...BLUE, hex: '#2e8fdc' }]);
  // replacing a glitter filament with one that has none drops the flake
  const plain2 = planImport(readLibrary(s), JSON.stringify({ modulith: 'filaments', v: 1, items: [{ name: 'Galaxy Night', hex: '#000011', material: 'PETG', sheen: 'none' }] }));
  applyImport(s, plain2, ['Galaxy Night']);
  assert.equal('flake' in readLibrary(s).items.find((i) => i.name === 'Galaxy Night'), false);
});

test('upload past 50: what fits is added, the rest is counted, and nothing already here is pushed out', () => {
  const s = mem();
  for (let i = 0; i < MY_MAX - 2; i++) addItem(s, { name: 'F' + i, hex: '#000000' });
  const plan = planImport(readLibrary(s), JSON.stringify({ modulith: 'filaments', v: 1, items: [0, 1, 2, 3, 4].map((i) => ({ name: 'N' + i, hex: '#111111' })) }));
  const r = applyImport(s, plan);
  assert.deepEqual([r.added, r.left], [2, 3]);
  const names = readLibrary(s).items.map((i) => i.name);
  assert.equal(names.length, MY_MAX);
  assert.deepEqual(names.slice(0, 2), ['N0', 'N1']);
  assert.ok(names.includes('F0') && names.includes('F' + (MY_MAX - 3)));
});

test('upload re-reads: a filament another tab added after the plan was made is not added twice', () => {
  const s = mem(); addItem(s, BLUE);
  const plan = planImport(readLibrary(s), JSON.stringify({ modulith: 'filaments', v: 1, items: [COPPER] }));
  addItem(s, COPPER);   // the other tab
  assert.equal(applyImport(s, plan).why, 'nothing');
  assert.deepEqual(readLibrary(s).items.map((i) => i.name), ['Sunlu Silk Copper', 'eSun Blue']);
});

test('Download marks the list the file was made from: a change made after it is still unsaved', () => {
  const s = mem(); addItem(s, BLUE);
  const made = readLibrary(s).rev;        // the file is written from this list
  addItem(s, COPPER);                     // another tab, before the mark
  markExported(s, made);
  assert.equal(readLibrary(s).exportedRev, made);
  assert.equal(needsBackup(readLibrary(s)), true);
  markExported(s, 999);
  assert.equal(readLibrary(s).exportedRev, readLibrary(s).rev, 'never ahead of the list');
});

test('the Upload line counts what was written, when the list changed between the summary and the button', () => {
  const s = mem();
  for (let i = 0; i < MY_MAX - 2; i++) addItem(s, { name: 'F' + i, hex: '#000000' });
  const plan = planImport(readLibrary(s), JSON.stringify({ modulith: 'filaments', v: 1, items: [{ name: 'N0', hex: '#111111' }, { name: 'N1', hex: '#111111' }] }));
  assert.equal(importOutcome(readLibrary(s).items, plan).added, 2, 'the summary promised two');
  // another tab takes one of the two free places just before the write: storage that changes between the two reads
  let reads = 0;
  const racy = { getItem: (k) => { if (++reads === 2) addItem(s, { name: 'Other tab', hex: '#222222' }); return s.getItem(k); }, setItem: s.setItem };
  const r = applyImport(racy, plan);
  assert.deepEqual([r.added, r.left], [1, 1]);
  assert.deepEqual(readLibrary(s).last, { kind: 'upload', name: '', added: 1, replaced: 0 });
});

test('a filament saved with the first day\'s "white" flakes opens as silver, and a file that says white matches one that says silver', () => {
  const s = mem({ [MY_KEY]: JSON.stringify({ v: 1, rev: 1, items: [{ id: 'dddddddd01', name: 'Frost', hex: '#102030', material: 'PLA', sheen: 'none', flake: 'white', t: 1 }] }) });
  assert.equal(readLibrary(s).items[0].flake, 'silver');
  const plan = planImport(readLibrary(s), JSON.stringify({ modulith: 'filaments', v: 1, items: [{ name: 'Frost', hex: '#102030', material: 'PLA', sheen: 'none', flake: 'white' }] }));
  assert.deepEqual([plan.same, plan.differs.length, plan.fresh.length], [1, 0, 0]);
});
