/* HEIGHT IN THE MIDDLE OF A BUILD (js/rules/resize.js planHeight, 2026-12-11): the Width rule's Height twin, run against
   the real layout rules and settle on hand-made layouts. Plain node: the deploy's unit job has no node_modules. y counts
   half-rows from the top of the grid; a tabletop's floor is the bottom row, a hanging build's mount is row 0. */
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
const { planHeight, applyHeight, hugBuild, hugRows } = await mod('js', 'rules', 'resize.js');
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
// what Build's edit does with a plan: apply it, settle, hug - the state the trial judged
const land = (s, r) => { const t = applyHeight(JSON.parse(JSON.stringify(s)), r.plan); settleToward(t, rules(t)); hugRows(t); hugBuild(t); return t; };
// each unit as [id, x, half-rows from the mount to its mount side, hh]: the same numbers on a tabletop and a hanging build
const lay = (t) => t.placed.map((p) => [p.id, p.x, t.mount === 'tabletop' ? t.gridH * 2 - p.y - p.hh : p.y, p.hh]);

test('Height + with room: a tabletop unit grows UP, its bottom stays on the table', () => {
  const s = record('tabletop', 2, [[1, 0, 2, 1, 2]]);
  const r = planHeight(s, rules, 1, 4);
  assert.equal(r.ok, true); assert.equal(r.kind, 'free');
  assert.deepEqual(lay(land(s, r)), [[1, 0, 0, 4]]);
});

test('Height + with a unit on top: the unit on top is pushed up by the growth, and stays on it', () => {
  const s = record('tabletop', 2, [[1, 0, 2, 1, 2], [2, 0, 0, 1, 2]]);
  const r = planHeight(s, rules, 1, 4);
  assert.equal(r.ok, true); assert.equal(r.kind, 'push'); assert.deepEqual(r.moved, [2]);
  assert.deepEqual(lay(land(s, r)), [[1, 0, 0, 4], [2, 0, 4, 2]]);
});

test('Height + on a wall: the unit grows DOWN from the mount and the unit hanging under it moves down', () => {
  const s = record('wall', 2, [[1, 0, 0, 1, 2], [2, 0, 2, 1, 2]]);
  const r = planHeight(s, rules, 1, 4);
  assert.equal(r.ok, true); assert.equal(r.kind, 'push'); assert.deepEqual(r.moved, [2]);
  const t = land(s, r);
  assert.deepEqual(lay(t), [[1, 0, 0, 4], [2, 0, 4, 2]]);
  assert.ok(t.gridH >= 3, 'the grid took the rows below');
});

test('Height + pushes the whole stack above, transitively', () => {
  const s = record('tabletop', 3, [[1, 0, 4, 1, 2], [2, 0, 2, 1, 2], [3, 0, 0, 1, 2]]);
  const r = planHeight(s, rules, 1, 3);
  assert.equal(r.ok, true); assert.equal(r.kind, 'push'); assert.deepEqual([...r.moved].sort(), [2, 3]);
  assert.deepEqual(lay(land(s, r)), [[1, 0, 0, 3], [2, 0, 3, 2], [3, 0, 5, 2]]);
});

test('(a) a push that moves more than 3 units is offered, never made unasked', () => {
  const s = record('tabletop', 5, [[1, 0, 8, 1, 2], [2, 0, 6, 1, 2], [3, 0, 4, 1, 2], [4, 0, 2, 1, 2], [5, 0, 0, 1, 2]]);
  const r = planHeight(s, rules, 1, 4);
  assert.equal(r.ok, false); assert.equal(r.why, 'big'); assert.equal(r.push.kind, 'push'); assert.equal(r.push.moved.length, 4);
});

test('a push that would leave a problem is refused, and says which', () => {
  // a 2W lid on two 1W: Height + on one of them pushes the lid up on one side only - it would rest on one end
  const s = record('tabletop', 2, [[1, 0, 2, 1, 2], [2, 1, 2, 1, 2], [3, 0, 0, 2, 2]]);
  const r = planHeight(s, rules, 1, 4);
  assert.equal(r.ok, false); assert.equal(r.why, 'room'); assert.ok(r.pushWhy, 'it names the problem');
});

test('Height - : the unit shrinks from its far side and what stood on it settles down with it', () => {
  const s = record('tabletop', 3, [[1, 0, 2, 1, 4], [2, 0, 0, 1, 2]]);
  const r = planHeight(s, rules, 1, 2);
  assert.equal(r.ok, true); assert.equal(r.kind, 'free'); assert.deepEqual(r.moved, [2]);
  assert.deepEqual(lay(land(s, r)), [[1, 0, 0, 2], [2, 0, 2, 2]]);
});

test('Height - that leaves a problem shrinks anyway and says what is wrong (warn), as today but no longer silent', () => {
  // a 2W lid over a 2H and a 2H: one of them shrinks to 1H, the lid now rests on one end
  const s = record('tabletop', 3, [[1, 0, 2, 1, 4], [2, 1, 2, 1, 4], [3, 0, 0, 2, 2]]);
  const r = planHeight(s, rules, 1, 2);
  assert.equal(r.ok, true); assert.equal(r.kind, 'warn'); assert.ok(r.code);
});

test('Height + past the mount\'s height cap is refused as today', () => {
  const s = record('wall', 2, [[1, 0, 0, 1, 4]], { spaceH: 2 * GEN2.units.heightMM + 1 });
  assert.equal(rules(s).capH(), 2, 'the space allows 2H');
  const r = planHeight(s, rules, 1, 6);
  assert.equal(r.ok, false); assert.equal(r.why, 'cap');
});
