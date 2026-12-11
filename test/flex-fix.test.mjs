/* THE FLEX CAUTION'S FIX (js/rules/flex-fix.js, Joey 2026-12-11): the flexing wide case moves past the units on its loaded
   side - below them on a hanging build, on top of them on a tabletop - and the settle closes the narrow ones up toward the
   mount. Run against the real layout rules, settle and flex rule. Plain node: the deploy's unit job has no node_modules.
   y counts half-rows from the top of the grid; a tabletop's floor is the bottom row, a hanging build's mount the top. */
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
const { flexRisks } = await mod('js', 'rules', 'flex.js');
const { planFlexFix, applyFlexFix } = await mod('js', 'rules', 'flex-fix.js');
const rules = (s) => layoutRules(s, GEN2, { tabletop: GEN2_TABLETOP });

const record = (mount, gridW, gridH, units, extra = {}) => ({
  mount, length: 240, printer: 'any', customBed: { x: null, y: null }, spaceW: null, spaceH: null,
  faceStyle: GEN2.faceplateStyles[0].id, doorStyle: GEN2.doorStyles[0].id, handleStyle: GEN2.handleStyles[0].id,
  gridW, gridH, placed: units.map(([id, x, y, w, hh, fill = 'decor']) => ({ id, x, y, w, hh, fill, shelves: 0 })),
  nextId: units.length + 1, removedStoppers: [], fill: 'decor', selected: { w: 1, h: 1 }, selectedUnit: null, ...extra,
});
const lay = (s) => s.placed.map((p) => `${p.id}:${p.x},${p.y} ${p.w}x${p.hh}`).sort();
// what Build's edit lands: the change, then the settle
const land = (s, plan) => { const t = JSON.parse(JSON.stringify(s)); applyFlexFix(t, plan, rules(t)); settleToward(t, rules(t)); return t; };

test('Joey\'s under-table build: the 4W goes below the two 0.5H drawers, they close up to the table, the caution is gone', () => {
  const s = record('under-table', 4, 2, [[1, 0, 0, 4, 2], [2, 0, 2, 2, 1], [3, 2, 2, 2, 1]]);
  assert.equal(flexRisks(s)[0].level, 'severe');
  const plan = planFlexFix(s, rules, 1);
  assert.equal(plan.ok, true); assert.deepEqual(plan.past.sort(), [2, 3]);
  const t = land(s, plan);
  assert.deepEqual(lay(t), ['1:0,1 4x2', '2:0,0 2x1', '3:2,0 2x1']);
  assert.deepEqual(flexRisks(t), []);
  assert.deepEqual(lay(t), lay(plan.t), 'what the plan judged is what lands');
});

test('a tabletop: the 4W goes on top of the two 2W that rested on it; the build grows up and still stands on the table', () => {
  const s = record('tabletop', 4, 2, [[1, 0, 2, 4, 2], [2, 0, 0, 2, 2], [3, 2, 0, 2, 2]]);
  const plan = planFlexFix(s, rules, 1);
  assert.equal(plan.ok, true); assert.equal(plan.lift, 2);
  const t = land(s, plan);
  assert.equal(t.gridH, 3);
  assert.deepEqual(lay(t), ['1:0,2 4x2', '2:0,4 2x2', '3:2,4 2x2'], 'the 2Ws on the floor (rows 4-5), the 4W on them');
  assert.deepEqual(flexRisks(t), []);
});

test('units already past them move on by the case\'s height: the 4W goes in between, the 4W below it stays below', () => {
  // the 4W at the table, two 0.5H under it, another 4W under those (it ties them: only a slight caution)
  const s = record('under-table', 4, 3, [[1, 0, 0, 4, 2], [2, 0, 2, 2, 1], [3, 2, 2, 2, 1], [4, 0, 3, 4, 2]]);
  assert.equal(flexRisks(s)[0].level, 'slight');
  const plan = planFlexFix(s, rules, 1);
  assert.equal(plan.ok, true, plan.why); assert.deepEqual(plan.pushed, [4]);
  const t = land(s, plan);
  assert.deepEqual(lay(t), ['1:0,1 4x2', '2:0,0 2x1', '3:2,0 2x1', '4:0,3 4x2']);
  assert.deepEqual(flexRisks(t), []);
});

test('no button when the case would still flex after the swap', () => {
  // a 1W hangs under one of the 0.5H drawers: pushed on, it would hang under the 4W's left end, a wall inside its span
  const s = record('under-table', 4, 3, [[1, 0, 0, 4, 2], [2, 0, 2, 2, 1], [3, 2, 2, 2, 1], [4, 0, 3, 1, 2]]);
  assert.equal(planFlexFix(s, rules, 1).why, 'flexes');
});

test('a build that fills its mount\'s height gets the button: the cap is the settled build\'s, not the move\'s (Sol 01a26394)', () => {
  // Joey's under-table build in a 2H space: the move borrows a row below, the settle gives it back
  const s = record('under-table', 4, 2, [[1, 0, 0, 4, 2], [2, 0, 2, 2, 1], [3, 2, 2, 2, 1]], { spaceH: 120 });
  const plan = planFlexFix(s, rules, 1);
  assert.equal(plan.ok, true, plan.why);
  const t = land(s, plan);
  assert.equal(t.gridH, 2, 'the grid is 2H again');
  assert.deepEqual(lay(t), ['1:0,1 4x2', '2:0,0 2x1', '3:2,0 2x1']);
});

test('no button when the result would leave a unit unsupported (a narrow unit under one end only)', () => {
  // a 4W on the wall's top row with a 1W hanging under its left end and another under its middle: below them, the 4W
  // would hang from two 1W, one under its middle - the sag rule's case, a new problem
  const s = record('wall', 4, 2, [[1, 0, 0, 4, 2], [2, 0, 2, 1, 2], [3, 2, 2, 1, 2]]);
  assert.equal(planFlexFix(s, rules, 1).why, 'problem');
});

test('no button for a case with nothing on its loaded side, and the plan never changes its input', () => {
  const s = record('under-table', 4, 2, [[1, 0, 0, 4, 2], [2, 0, 2, 2, 1], [3, 2, 2, 2, 1]]);
  const before = JSON.stringify(s);
  assert.equal(planFlexFix(s, rules, 2).why, 'none');
  planFlexFix(s, rules, 1);
  assert.equal(JSON.stringify(s), before);
});
