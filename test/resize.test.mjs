/* WIDTH IN THE MIDDLE OF A BUILD (js/rules/resize.js, behind ?widthpush=1, 2026-12-11): the rule Astra recommended, run
   against the real layout rules and settle on hand-made layouts, one per behavior on its list. Plain node: the deploy's unit
   job has no node_modules. y counts half-rows from the top of the grid; a tabletop's floor is the bottom row. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const ctx = vm.createContext({ console });
vm.runInContext(read('js/vendor/requirement-scope.js'), ctx);
vm.runInContext(read('js/vendor/tabletop-completion.js'), ctx);
const { GEN2, GEN2_TABLETOP } = vm.runInContext(read('js/catalog/data.js') + '\n;({ GEN2, GEN2_TABLETOP })', ctx);
const mod = (...p) => import(pathToFileURL(join(root, ...p)).href);
const { layoutRules } = await mod('js', 'rules', 'layout.js');
const { settleToward } = await mod('js', 'rules', 'settle.js');
const { planWidth, applyWidth, hugBuild } = await mod('js', 'rules', 'resize.js');
const rules = (s) => layoutRules(s, GEN2, { tabletop: GEN2_TABLETOP });

const record = (mount, gridH, units, extra = {}) => {
  const s = {
    mount, length: 185, printer: 'any', customBed: { x: null, y: null }, spaceW: null, spaceH: null,
    faceStyle: GEN2.faceplateStyles[0].id, doorStyle: GEN2.doorStyles[0].id, handleStyle: GEN2.handleStyles[0].id,
    gridW: 1, gridH, placed: units.map(([id, x, y, w, hh, fill = 'decor']) => ({ id, x, y, w, hh, fill, shelves: 0 })),
    nextId: units.length + 1, removedStoppers: [], fill: 'decor', selected: { w: 1, h: 1 }, selectedUnit: null, ...extra,
  };
  hugBuild(s); return s;
};
const at = (s, id) => { const p = s.placed.find((q) => q.id === id); return `${p.x},${p.y} ${p.w}W`; };
// what Build's edit does with a plan: apply it, settle, hug - the state the trial judged
const land = (s, r) => { const t = applyWidth(JSON.parse(JSON.stringify(s)), r.plan); settleToward(t, rules(t)); hugBuild(t); return t; };

test('Width + into free space keeps the left end (right first)', () => {
  const s = record('tabletop', 1, [[1, 0, 0, 1, 2]]);
  const r = planWidth(s, rules, 1, 1);
  assert.equal(r.ok, true); assert.equal(r.kind, 'free'); assert.equal(r.side, 'right');
  assert.equal(at(land(s, r), 1), '0,0 2W');
});

test('Width + grows LEFT when growing right would leave an end over nothing, and the left is sound', () => {
  // a 2W on the table, a 1W on its right end: wider to the right hangs over nothing, to the left sits on the 2W
  const s = record('tabletop', 2, [[1, 0, 2, 2, 2], [2, 1, 0, 1, 2]]);
  const r = planWidth(s, rules, 2, 1);
  assert.equal(r.kind, 'free'); assert.equal(r.side, 'left');
  assert.equal(at(land(s, r), 2), '0,0 2W');
});

test('Width + with room only where it would overhang: it widens anyway, and says what is wrong (warn)', () => {
  // a 1W on a 1W, alone: either side hangs over nothing
  const s = record('tabletop', 2, [[1, 0, 2, 1, 2], [2, 0, 0, 1, 2]]);
  const r = planWidth(s, rules, 2, 1);
  assert.equal(r.ok, true); assert.equal(r.kind, 'warn'); assert.equal(r.side, 'right'); assert.ok(['u', 'v'].includes(r.code), r.code);
});

test('both sides taken: the units in the way move one column; the sound direction wins over the one that would strand a unit', () => {
  // two 2H cases on the left under a 2W lid, a 1W in the middle, a 2H case on the right with a 1W on it
  //   left push: the 2H pair moves, the lid is left half over the 1H middle case - a problem, so not taken
  //   right push: the 2H case moves right, the 1W that sat on it settles onto the widened unit - sound
  const s = record('tabletop', 3, [[1, 0, 2, 1, 4], [2, 1, 2, 1, 4], [3, 0, 0, 2, 2], [4, 2, 4, 1, 2], [5, 3, 2, 1, 4], [6, 3, 0, 1, 2]]);
  const r = planWidth(s, rules, 4, 1);
  assert.equal(r.ok, true, JSON.stringify(r.others)); assert.equal(r.kind, 'push'); assert.equal(r.side, 'right');
  assert.deepEqual(r.sideways, [5], 'only the case in the way moved sideways');
  assert.deepEqual(r.moved.slice().sort(), [5, 6], 'and the settle moved the 1W that rode on it (a cascade)');
  assert.equal(r.travel, 2, 'one row down');
  const left = r.others.find((o) => o.side === 'left'); assert.ok(left.code, 'the left push was judged unsound');
  const t = land(s, r);
  assert.equal(at(t, 4), '2,4 2W'); assert.equal(at(t, 5), '4,2 1W'); assert.equal(at(t, 6), '3,2 1W');
});

test('both sides taken, and every push would leave a problem: refused, saying what the push would break', () => {
  // a 1W squeezed between two 2H cases, each carrying a 2W lid that rests on it and a neighbor
  const s = record('tabletop', 3, [[1, 0, 2, 1, 4], [2, 1, 2, 1, 4], [3, 0, 0, 2, 2], [4, 2, 4, 1, 2], [5, 3, 2, 1, 4], [6, 4, 2, 1, 4], [7, 3, 0, 2, 2]]);
  const r = planWidth(s, rules, 4, 1);
  assert.equal(r.ok, false); assert.equal(r.why, 'room'); assert.ok(r.pushWhy);
});

test('(a) a push that would move more than 3 units is not made unasked: refused as "big", the push handed over', () => {
  // nine 1W drawers on the table: widening the middle one pushes four on either side
  const s = record('tabletop', 1, [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => [id, id - 1, 0, 1, 2]));
  const r = planWidth(s, rules, 5, 1);
  assert.equal(r.ok, false); assert.equal(r.why, 'big');
  assert.equal(r.push.moved.length, 4); assert.equal(r.push.kind, 'push');
  const t = land(s, r.push); assert.equal(at(t, 5), '4,0 2W', 'made anyway, it lands as planned');
});

test('(a) a push whose settle would carry a unit more than 2H is not made unasked', () => {
  // both neighbors are 4H towers carrying a 1W on top: pushed aside, the 1W drops 3H onto the widened drawer
  const s = record('tabletop', 5, [[1, 0, 2, 1, 8], [2, 0, 0, 1, 2], [3, 1, 8, 1, 2], [4, 2, 2, 1, 8], [5, 2, 0, 1, 2]]);
  const r = planWidth(s, rules, 3, 1);
  assert.equal(r.ok, false); assert.equal(r.why, 'big');
  assert.equal(r.push.far, 6, 'the 1W would settle 3H');
});

test('(b) a warned widen offers the sound push instead (alt), when the blocked side can make room', () => {
  // the table: a 1W and a 2W; on the 2W, two 1W. Widening the right one: to the right it overhangs (a warning); to the
  // left its neighbor is in the way, and pushing that one onto the 1W is sound
  const s = record('tabletop', 2, [[1, 0, 2, 1, 2], [2, 1, 2, 2, 2], [3, 1, 0, 1, 2], [4, 2, 0, 1, 2]]);
  const r = planWidth(s, rules, 4, 1);
  assert.equal(r.kind, 'warn'); assert.equal(r.side, 'right');
  assert.ok(r.alt, 'a sound push is offered'); assert.equal(r.alt.side, 'left'); assert.deepEqual(r.alt.sideways, [3]);
  const t = land(s, r.alt); assert.equal(at(t, 4), '1,0 2W'); assert.equal(at(t, 3), '0,0 1W');
});

test('(b) no alt when the push on the blocked side would be unsound', () => {
  // a 3W on the table; on it a 2W and a 1W. Widening the 1W: to the right it overhangs; to the left, pushing the 2W one
  // column out would leave it half over nothing (its other end still on the 3W, so the settle cannot drop it)
  const s = record('tabletop', 2, [[1, 0, 2, 3, 2], [2, 0, 0, 2, 2], [3, 2, 0, 1, 2]]);
  const r = planWidth(s, rules, 3, 1);
  assert.equal(r.kind, 'warn'); assert.equal(r.alt, null);
});

test('the mount\'s width cap: a full-width wall build refuses Width + as too wide, pushes included', () => {
  // a wall build capped at 2W by the space asked for (2 x 88 mm)
  const s = record('wall', 1, [[1, 0, 0, 1, 2], [2, 1, 0, 1, 2]], { spaceW: 180 });
  const r = planWidth(s, rules, 1, 1);
  assert.equal(r.ok, false); assert.equal(r.why, 'cap');
});

test('a build already wider than its cap (the space made smaller later) can still narrow a unit, never grow (Sol 01a2635b)', () => {
  // 3W of units on a wall whose space now allows 2W
  const s = record('wall', 1, [[1, 0, 0, 2, 2], [2, 2, 0, 1, 2]], { spaceW: 180 });
  const narrow = planWidth(s, rules, 1, -1);
  assert.equal(narrow.ok, true, JSON.stringify(narrow)); assert.equal(narrow.side, 'right');
  const wider = planWidth(s, rules, 2, 1);
  assert.equal(wider.ok, false); assert.equal(wider.why, 'cap');
});

test('Width - keeps the gap: no neighbor moves in', () => {
  const s = record('tabletop', 1, [[1, 0, 0, 2, 2], [2, 2, 0, 1, 2]]);
  const r = planWidth(s, rules, 1, -1);
  assert.equal(r.kind, 'free'); assert.equal(r.side, 'right'); assert.deepEqual(r.moved, []);
  const t = land(s, r); assert.equal(at(t, 1), '0,0 1W'); assert.equal(at(t, 2), '2,0 1W');
});

test('Width - on a wall: from the right end a 0.5H would settle into the top row (forbidden), so it narrows from the left', () => {
  // the top row: a 2W; hanging under its right column, a 1W 0.5H
  const s = record('wall', 2, [[1, 0, 0, 2, 2], [2, 1, 2, 1, 1]]);
  const r = planWidth(s, rules, 1, -1);
  assert.equal(r.ok, true); assert.equal(r.kind, 'free'); assert.equal(r.side, 'left');
  const t = land(s, r); assert.equal(at(t, 1), '0,0 1W'); assert.equal(at(t, 2), '0,2 1W');
});

test('a new empty slot counts as a problem, though the both-ends rule passes (the generator wants every column held)', () => {
  // a wall: the top row is a 2W, a 1W and a 1W; a 3W hangs under the first three columns. Narrowing the 2W from its right
  // leaves the 3W hanging by both ends with nothing over its middle column ('v'); from its left, its left end hangs free
  const s = record('wall', 3, [[1, 2, 0, 1, 2], [2, 0, 0, 2, 2], [3, 0, 2, 3, 2], [4, 3, 0, 1, 2]]);
  const r = planWidth(s, rules, 2, -1);
  assert.equal(r.ok, true); assert.equal(r.kind, 'warn'); assert.equal(r.side, 'right'); assert.equal(r.code, 'v');
});

test('a left-end edit keeps the stoppers in place: +1 on growing left, -1 on shrinking from the left (the gone column dropped)', () => {
  const s = record('tabletop', 2, [[1, 0, 2, 2, 2], [2, 1, 0, 1, 2]]);
  s.removedStoppers = ['2:0', '1:1'];
  const grown = land(s, planWidth(s, rules, 2, 1));
  assert.deepEqual(grown.removedStoppers.slice().sort(), ['1:1', '2:1']);
  const s2 = record('wall', 2, [[1, 0, 0, 2, 2], [2, 1, 2, 1, 1]]);
  s2.removedStoppers = ['1:0', '1:1'];
  const narrowed = land(s2, planWidth(s2, rules, 1, -1));
  assert.deepEqual(narrowed.removedStoppers, ['1:0']);
});

test('the plan never changes the record it reads', () => {
  const s = record('tabletop', 3, [[1, 0, 2, 1, 4], [2, 1, 2, 1, 4], [3, 0, 0, 2, 2], [4, 2, 4, 1, 2], [5, 3, 2, 1, 4], [6, 3, 0, 1, 2]]);
  const before = JSON.stringify(s);
  planWidth(s, rules, 4, 1); planWidth(s, rules, 4, -1); planWidth(s, rules, 1, 1);
  assert.equal(JSON.stringify(s), before);
});
