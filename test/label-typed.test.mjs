/* The Labels typing prototype (?labelread=1, js/label-typed.js, 2026-12-12): words read by the Part Picker's own reader become
   the Picker's label item, which the planner's part-label rules accept as they accept the Picker's; js/rules/labels.js
   typedOn puts it (or plain words over it) on one drawer in one step. Plain node: no DOM. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { readTyped, itemOf } from '../js/label-typed.js';
import { cleanPartItem } from '../js/label-look.js';
import * as R from '../js/rules/labels.js';

const L = (() => { const mod = { exports: {} }; new Function('module', 'window', readFileSync(new URL('../js/vendor/label-list.js', import.meta.url), 'utf8'))(mod, undefined); return mod.exports; })();
const unit = (id, x, y, fill = 'decor') => ({ id, x, y, w: 1, hh: 2, fill, shelves: 0 });
const build = (over = {}) => ({ mount: 'tabletop', length: 185, faceStyle: 'edgelabel', placed: [unit(1, 0, 0), unit(2, 1, 0), unit(3, 0, 1, 'classic')], ...over });
const apply = (b, r) => { assert.equal(r.ok, true, r.msg); R.applyResult(L, b, r); return b; };

test('words that name a part read as the Picker\'s label item: the size big, the Picker\'s type word, accepted as a part label', () => {
  const cases = [
    ['M3 8 socket', 'Socket cap · M3 × 8', ['M3', '× 8'], 'SHCS'],
    ['M3x12 button head', 'Button head · M3 × 12', ['M3', '× 12'], 'BHCS'],
    ['DIN 912 M3x20', 'Socket cap · M3 × 20', ['M3', '× 20'], 'SHCS'],
    ['M4 nut', 'Hex nut · M4', ['M4'], 'NUT'],
    ['M5 washer', 'Washer · M5', ['M5'], 'WASHER'],
    ['M3 heat set insert', 'Heat-set insert · M3', ['M3'], 'HEAT-SET'],
    ['M3x4T', 'Set screw · M3 × 4', ['M3', '× 4'], 'SET SCREW'],
    ['M8x1x20', 'Socket cap · M8 × 1 × 20', ['M8 × 1', '× 20'], 'SHCS'],   // a fine pitch prints with the size
    ['M8x1.25x20', 'Socket cap · M8 × 20', ['M8', '× 20'], 'SHCS'],       // the coarse pitch does not
  ];
  for (const [words, chip, fields, word] of cases) {
    const r = readTyped(words);
    assert.ok(r.parts.length >= 1, `${words}: read as a part`);
    const { item, chip: c } = r.parts[0];
    assert.equal(c, chip, words);
    assert.deepEqual(item.fields, fields, words);
    assert.equal(item.attributes[0].text, word, words);
    assert.ok(cleanPartItem(item), `${words}: the planner's part-item check accepts it`);
    assert.equal(R.hwNotReady({ hardware: item }), false, `${words}: ready to print`);
    assert.equal(item.typed, words, 'it keeps the words it was read from');
    assert.ok(item.id.length <= 64);
  }
  assert.equal(R.itemWords(readTyped('M3 8 socket').parts[0].item), 'M3 × 8 · SHCS', 'the label\'s words, as a Picker part\'s');
  assert.deepEqual(readTyped('M3nN').parts.map((p) => p.chip), ['Thin nyloc nut · M3', 'Nyloc nut · M3'], 'the reader offers both, never a guess');
});

test('words that name no part, or not enough of one, stay words - with the reason when it is near', () => {
  for (const w of ['BATTERIES', 'zip ties', 'tape', '']) assert.deepEqual(readTyped(w).parts, [], w);
  assert.equal(readTyped('BATTERIES').hint, null);
  assert.match(readTyped('M3 screws').hint, /^Add a length, as in M3 x 8/);
  assert.match(readTyped('heat set inserts').hint, /^Add a size, as in M3 heat-set insert/);
  assert.match(readTyped('1/4-20 x 1').hint, /^Inch sizes come later/);
  assert.equal(itemOf({ family: 'standoff', head: 'hex-ff', system: 'metric', thread: 3, length: 10 }, 'M3 standoff'), null, 'a family not offered yet');
});

test('typedOn: a part read from words goes on the drawer in one step; retyped as words it leaves the build; a Picker part goes back to wait', () => {
  const b = build();
  const item = readTyped('M3 8 socket').parts[0].item;
  apply(b, R.typedOn(L, b, 1, { hardware: item }));
  const l1 = R.labelById(b, b.labelAssign['1']);
  assert.equal(l1.text, 'M3 × 8 · SHCS');
  assert.equal(l1.hardware.typed, 'M3 8 socket');
  assert.equal(b.placed[0].label, 'M3 × 8 · SHCS', 'the drawer\'s mirror is the label\'s words, so the part look applies');
  assert.equal(R.isTypedPart(l1), true);
  // retyped as plain words: the typed part, carried by no other drawer, leaves the build
  apply(b, R.typedOn(L, b, 1, { text: 'Spare screws' }));
  assert.deepEqual(R.labelsOf(b).map((l) => l.text), ['Spare screws']);
  // over a label that is not a typed part (a typed text label here), the old one waits in the list
  apply(b, R.typedOn(L, b, 1, { hardware: item }));
  assert.deepEqual(R.waiting(L, b).map((l) => l.text), ['Spare screws']);
  // a part from the Part Picker (no `typed`) on drawer 2 goes back to wait, its record kept
  const picker = { ...readTyped('M4 nut').parts[0].item, id: 'picker-rec-1' }; delete picker.typed;
  apply(b, R.typedOn(L, b, 2, { hardware: picker }));
  apply(b, R.typedOn(L, b, 2, { hardware: readTyped('M5 washer').parts[0].item }));
  assert.ok(R.waiting(L, b).some((l) => l.hardware && l.hardware.id === 'picker-rec-1'), 'the Picker part waits');
  // a drawer that takes no label is refused
  assert.equal(R.typedOn(L, b, 3, { hardware: item }).ok, false);
});

test('the reader is the Part Picker\'s own: js/vendor/findparse.js and units.js are byte-for-byte its files', { skip: existsSync(new URL('../../GEN2 Part Picker/js/findparse.js', import.meta.url)) ? false : 'Part Picker checkout absent' }, () => {
  for (const f of ['findparse.js', 'units.js']) {
    assert.equal(readFileSync(new URL(`../js/vendor/${f}`, import.meta.url), 'utf8'), readFileSync(new URL(`../../GEN2 Part Picker/js/${f}`, import.meta.url), 'utf8'), f);
  }
});
