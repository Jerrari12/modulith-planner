/* THE GLASS TOP AND DRAWER INSERTS (2026-11-25, Joey; vault decisions.md, "The Glass Top Coffee Station")
 *
 * Two additive record fields, both absent on every older build:
 *   build.topCover === 'glass'   one printed Glass Top Cover per top case, in place of BOTH cover layers, with a bought
 *                                tempered glass cutting board resting on it; a drawer under it takes no stoppers.
 *                                The build's choice for every top case; a case's own `top` ('glass' | 'standard',
 *                                2026-12-08) says otherwise for that case. Drawn and billed only where glassPlan
 *                                allows: a 240 tabletop build with a level top, on a 2W or 4W top case, at most
 *                                three boards side by side.
 *                                Elsewhere the choice is kept and the standard covers are used.
 *   u.insert === 'kcup'          a printed insert in a plain 1H drawer, Classic or Decor, 240-2W or 240-4W.
 * The stage (generate.js) and the bill (rules/bom.js + catalog/data.js) must agree row for row, and a record without
 * either field must bill and draw exactly what it did before.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { computeBom, bomRows } from '../js/rules/bom.js';
import { sanitizeBuild, serializeBuild, BUILD_FIELDS } from '../js/rules/schema.js';
import { typeOf } from '../js/workspaces/parts.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { generateManifest, glassPlan, glassShifts, wantsGlass, cupSpots, insertOf, GLASS_TOP, INSERTS, paletteParentOf } = await import(pathToFileURL(join(root, 'js', 'generate.js')).href);
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
const GEN2 = vm.runInContext('GEN2', ctx);
const partLinks = vm.runInContext('partLinks', ctx);
const HARDWARE_BUY = vm.runInContext('HARDWARE_BUY', ctx);

/* the kit: one 4W-1H drawer over two 2W-1H drawers (Joey, 2026-11-24). `y` is the unit's top row in half-units. */
const kit = (o = {}, units = {}) => ({
  mount: 'tabletop', length: 240, faceStyle: 'chevron', handleStyle: 'deco', wallStagger: false, backCover: false,
  feet: 'tpu', removedStoppers: [], sideCovers: true, gridW: 6, gridH: 4, nextId: 4,
  placed: [
    { id: 1, x: 1, y: 6, w: 2, hh: 2, fill: 'decor', shelves: 0, ...units },
    { id: 2, x: 3, y: 6, w: 2, hh: 2, fill: 'decor', shelves: 0, ...units },
    { id: 3, x: 1, y: 4, w: 4, hh: 2, fill: 'decor', shelves: 0, ...units },
  ], ...o,
});
const clean = (b) => { const d = structuredClone(b); sanitizeBuild(d, GEN2); return d; };
const man = (b) => { const g = generateManifest(b); assert.deepEqual(g.errors || [], []); return g; };
const bill = (b) => bomRows(computeBom(clean(b), GEN2));
const qty = (rows, re) => rows.filter((r) => re.test(r.name || r.label)).reduce((n, r) => n + r.qty, 0);

test('a record without the fields draws and bills the standard covers, with every stopper', () => {
  const { manifest: m } = man(kit());
  assert.equal(qty(m.parts, /^Cover (Lower|Upper)/), 5, 'two layers over a 4W run');
  assert.equal(qty(m.parts, /Drawer Stopper L/), 8);
  assert.ok(!m.parts.some((p) => /Glass|Insert/.test(p.label)));
  assert.ok(!('GlassTop' in m.colors) && !('KCup' in m.colors), 'no colour rides in for parts the build does not have');
  assert.deepEqual(m.steps.map((s) => s.title).filter((t) => /cover|glass/i.test(t)), ['Lower covers', 'Upper covers']);
  const rows = bill(kit());
  assert.equal(qty(rows, /Drawer Stopper - Left/), 8);
  assert.ok(!rows.some((r) => /Glass|Insert/.test(r.name)));
});

test('the glass top: one frame and one board per top case, no standard covers, no stoppers under the glass', () => {
  const { manifest: m, warnings } = man(kit({ topCover: 'glass' }));
  assert.deepEqual(warnings.filter((w) => /glass/i.test(w)), []);
  assert.equal(qty(m.parts, /^Cover (Lower|Upper)/), 0);
  const frame = m.parts.find((p) => p.node === 'GlassTopCover_240-4W'), board = m.parts.find((p) => p.node === 'GlassTop_240-4W');
  assert.equal(frame.qty, 1); assert.equal(frame.type, 'CoverGlass'); assert.ok(!frame.purchased);
  assert.equal(board.qty, 1); assert.equal(board.purchased, true); assert.match(board.label, /14 × 10 in/);
  assert.equal(qty(m.parts, /Drawer Stopper L/), 4, 'only the two lower drawers, whose stoppers sit in the case above');
  // the frame sits where the Cover Lower would, the board on it
  const f = m.instances.find((i) => i.id === 'gtc0'), g = m.instances.find((i) => i.id === 'glass0');
  assert.equal(g.pos[1] - f.pos[1], GLASS_TOP.glassSeat);
  assert.deepEqual(m.steps.map((s) => s.title).filter((t) => /cover|glass/i.test(t)), ['Glass top cover', 'Set the glass']);
  assert.ok('GlassTop' in m.colors && !('CoverGlass' in m.colors), 'the frame has no colour of its own');
  assert.equal(paletteParentOf('CoverGlass'), 'CoverL', 'it wears the Cover Lower\'s, in the guide and in a palette');

  const rows = bill(kit({ topCover: 'glass' }));
  assert.equal(qty(rows, /Cover (Upper|Lower)/), 0);
  assert.equal(qty(rows, /Glass Top Cover - 4W/), 1);
  assert.equal(qty(rows, /Tempered glass cutting board 14 × 10 in/), 1);
  assert.equal(qty(rows, /Drawer Stopper - Left/), 4);
  assert.equal(qty(rows, /Drawer Stopper - Right/), 4);
  assert.ok(!rows.some((r) => /M3×6mm socket head screw/.test(r.name)), 'no cover screws: the frame has no nut pocket row to fill');
  assert.equal(typeOf('GEN2 240 Glass Top Cover - 4W'), 'CoverGlass');
  assert.match(partLinks('MODULITH Glass Top Coffee Station Kit 240').p || JSON.stringify(partLinks('MODULITH Glass Top Coffee Station Kit 240')), /1507379/);
  assert.ok(HARDWARE_BUY['Tempered glass cutting board 14 × 10 in'] && HARDWARE_BUY['Tempered glass cutting board 7 × 10 in'], 'both boards have a buy link');
});

test('two top cases get a frame and a board each, and the step says they tie nothing together', () => {
  const b = kit({ topCover: 'glass' });
  b.placed = [{ id: 1, x: 1, y: 6, w: 2, hh: 2, fill: 'decor', shelves: 0 }, { id: 2, x: 3, y: 6, w: 2, hh: 2, fill: 'decor', shelves: 0 }];
  const { manifest: m } = man(b);
  assert.equal(m.parts.find((p) => p.node === 'GlassTopCover_240-2W').qty, 2);
  assert.equal(m.parts.find((p) => p.node === 'GlassTop_240-2W').qty, 2);
  assert.equal(qty(m.parts, /Drawer Stopper/), 0, 'every drawer is under glass');
  const step = m.steps.find((s) => s.title === 'Glass top covers');
  assert.match(step.note, /don’t tie the cases together/);
  const rows = bill(b);
  assert.equal(qty(rows, /Glass Top Cover - 2W/), 2);
  assert.equal(qty(rows, /Tempered glass cutting board 7 × 10 in/), 2);
  assert.equal(qty(rows, /Drawer Stopper/), 0);
});

test('where no case can carry glass the choice is kept and the standard covers are used, with the reason', () => {
  const one = (w) => { const b = kit({ topCover: 'glass' }); b.placed = [{ id: 1, x: 1, y: 6, w, hh: 2, fill: 'decor', shelves: 0 }]; return b; };
  const cases = {
    'another length': [kit({ topCover: 'glass', length: 185 }), 'build', /glass top exists for 240 mm tabletop/i],
    'a 1W top case': [one(1), null, /1 top case keeps the standard covers/],
    'a 3W top case': [one(3), null, /1 top case keeps the standard covers/],
    // the top is not level: a 2W case on half of a 4W one (the 2W is the only unit with nothing above it, and a 2W passes the width rule)
    'a 2W case on a 4W case': [(() => { const b = kit({ topCover: 'glass' }); b.placed = [{ id: 1, x: 1, y: 6, w: 4, hh: 2, fill: 'decor', shelves: 0 }, { id: 2, x: 1, y: 4, w: 2, hh: 2, fill: 'decor', shelves: 0 }]; return b; })(), 'level', /needs a level top row/],
  };
  for (const [why, [b, planWhy, warn]] of Object.entries(cases)) {
    const plan = glassPlan(b);
    assert.equal(plan.ids.size, 0, why); assert.equal(plan.why, planWhy, why); assert.ok(plan.asked > 0, why + ': it still asks');
    const g = man(b);
    assert.ok(g.warnings.some((w) => warn.test(w)), why + ': the stage says why · ' + g.warnings.join(' | '));
    assert.ok(!g.manifest.parts.some((p) => /Glass/.test(p.label)), why);
    assert.ok(qty(g.manifest.parts, /^Cover Upper/) > 0, why);
    const rows = bill(b);
    assert.ok(!rows.some((r) => /Glass/.test(r.name)), why + ': nor does the bill');
    assert.ok(qty(rows, /Cover Upper/) > 0, why);
    assert.equal(clean(b).topCover, 'glass', why + ': the record still says glass');
  }
  assert.deepEqual(glassPlan(one(3)).refused, [{ id: 1, why: 'width' }]);
  const wall = glassPlan(kit({ topCover: 'glass', mount: 'wall' }));
  assert.equal(wall.ids.size, 0, 'tabletop only'); assert.equal(wall.why, 'build');
  assert.equal(glassPlan(kit()).asked, 0, 'a build that never asked is told nothing');
  assert.deepEqual(man(kit()).warnings.filter((w) => /glass/i.test(w)), []);
});

/* A MIXED TOP (Joey, 2026-12-08: glass on some top cases and the standard covers on others is fine, with care when the
   build is moved). The stage and the bill are compared part for part on every layout below. */
const row = (widths, o = {}, tops = {}) => {
  let x = 0; const placed = widths.map((w, i) => { const u = { id: i + 1, x, y: 6, w, hh: 2, fill: 'decor', shelves: 0, ...(tops[i] ? { top: tops[i] } : {}) }; x += w; return u; });
  return { ...kit(o), gridW: Math.max(6, x), nextId: widths.length + 1, placed };
};
const agree = (b, what) => {
  const { manifest: m } = man(b), rows = bill(b);
  for (const w of [1, 2, 3, 4]) {
    assert.equal(qty(m.parts, new RegExp(`^Cover Lower 240-${w}W$`)), qty(rows, new RegExp(`Cover Lower.* - ${w}W$`)), `${what}: Cover Lower ${w}W`);
    assert.equal(qty(m.parts, new RegExp(`^Cover Upper 240-${w}W$`)), qty(rows, new RegExp(`Cover Upper.* - ${w}W$`)), `${what}: Cover Upper ${w}W`);
    assert.equal(qty(m.parts, new RegExp(`^Glass Top Cover 240-${w}W$`)), qty(rows, new RegExp(`Glass Top Cover - ${w}W$`)), `${what}: Glass Top Cover ${w}W`);
  }
  assert.equal(qty(m.parts, /^Tempered glass/), qty(rows, /^Tempered glass/), what + ': boards');
  assert.equal(qty(m.parts, /Drawer Stopper L/), qty(rows, /Drawer Stopper - Left/), what + ': stoppers');
  return { m, rows };
};

test('a mixed top: glass where it fits, the standard covers over the rest, each stretch tiled on its own', () => {
  const b = row([2, 3], { topCover: 'glass' });
  const plan = glassPlan(b);
  assert.deepEqual([...plan.ids], [1]); assert.deepEqual(plan.refused, [{ id: 2, why: 'width' }]); assert.equal(plan.asked, 2);
  const { m, rows } = agree(b, '2W glass beside a 3W');
  assert.equal(m.parts.find((p) => p.node === 'GlassTopCover_240-2W').qty, 1);
  assert.equal(qty(m.parts, /^Cover Lower/), 2, 'a 3W run: a 2W and a 1W tile'); assert.equal(qty(m.parts, /^Cover Upper/), 2);
  assert.equal(qty(m.parts, /Drawer Stopper L/), 3, 'the 3W drawer keeps its three pairs; the 2W under glass has none');
  // every standard cover sits over the 3W case, none over the glass
  const g = m.instances.find((i) => i.id === 'gtc0'), covers = m.instances.filter((i) => /^c[lu]\d+$/.test(i.id));
  assert.equal(covers.length, 4); assert.ok(covers.every((c) => c.pos[0] > g.pos[0] + 88), 'the covers start past the glass case\'s edge');
  assert.equal(g.owner, 1, 'the frame belongs to its case: a click on it selects the case');
  assert.equal(m.instances.find((i) => i.id === 'glass0').owner, 1);
  assert.deepEqual(m.steps.map((s) => s.title).filter((t) => /cover|glass/i.test(t)), ['Lower covers', 'Upper covers', 'Glass top cover', 'Set the glass']);
  assert.match(m.steps.find((s) => s.title === 'Glass top cover').note, /doesn’t lock into the covers beside it/);
  // each step moves only its own cases' QuickLocks
  const dipped = (title) => m.steps.find((s) => s.title === title).phases.flatMap((ph) => (ph.dip || []).map((d) => d.id));
  assert.ok(dipped('Lower covers').length && dipped('Glass top cover').length);
  assert.ok(!dipped('Lower covers').some((id) => dipped('Glass top cover').includes(id)));
  assert.equal(qty(rows, /M3×6mm socket head screw/), 3, 'cover screws for the 3 columns under covers only');
});

test('one case decides for itself: glass on a standard build, the standard covers on a glass build', () => {
  const some = row([2, 2, 4], {}, { 0: 'glass' });
  assert.equal(wantsGlass(some, some.placed[0]), true); assert.equal(wantsGlass(some, some.placed[1]), false);
  assert.deepEqual([...glassPlan(some).ids], [1]);
  const a = agree(some, 'one glass case');
  assert.equal(qty(a.m.parts, /^Glass Top Cover/), 1); assert.ok(qty(a.m.parts, /^Cover Upper/) > 0);
  const most = row([2, 2, 4], { topCover: 'glass' }, { 1: 'standard' });
  assert.deepEqual([...glassPlan(most).ids], [1, 3]); assert.equal(glassPlan(most).asked, 2);
  const c = agree(most, 'one covered case');
  assert.equal(qty(c.m.parts, /^Glass Top Cover/), 2); assert.equal(qty(c.m.parts, /^Cover Upper 240-2W$/), 1);
  // the record keeps each choice, a shelf's too (any case can be a top case), and drops junk
  const d = clean({ ...most, placed: most.placed.map((u, i) => i === 2 ? { ...u, top: 'mirror' } : u) });
  assert.equal(d.placed[1].top, 'standard'); assert.ok(!('top' in d.placed[0])); assert.ok(!('top' in d.placed[2]), 'junk is dropped');
  assert.equal(clean(some).placed[0].top, 'glass');
  // a choice below the top row waits there: it asks for nothing until its case is a top case
  const under = kit({}, {}); under.placed[0].top = 'glass';
  assert.equal(glassPlan(under).asked, 0); assert.equal(glassPlan(under).ids.size, 0);
});

test('boards side by side push each other outward, laid edge to edge over their row; at most three, and the 4th case keeps the standard covers', () => {
  assert.equal(GLASS_TOP.over, 0.9); assert.equal(GLASS_TOP.maxRun, 3);
  assert.equal(GEN2.glassTop.maxRun, GLASS_TOP.maxRun, 'the catalog mirrors it');
  // Joey, 2026-12-08: "if two are next to each out, each are shift out slightly, centered from where they touch, if 3,
  // then the middle one is centered and the outer two are shifted out slightly"
  const near = (a, b) => assert.ok(a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9), `${a} is not ${b}`);
  near(glassShifts([2]), [0]); near(glassShifts([2, 2]), [-0.9, 0.9]); near(glassShifts([2, 2, 2]), [-1.8, 0, 1.8]);
  near(glassShifts([4, 4]), [-1.8, 1.8]); near(glassShifts([4, 2]), [-0.9, 1.8]); near(glassShifts([4, 4, 4]), [-3.6, 0, 3.6]);
  // on the stage the frame stays on its case and the board moves; the boards then touch edge to edge (a 2W board is 177.8)
  const two = man(row([2, 2], { topCover: 'glass' })).manifest.instances, at = (id) => two.find((i) => i.id === id).pos[0];
  assert.ok(Math.abs(at('glass0') - at('gtc0') + 0.9) < 1e-9 && Math.abs(at('glass1') - at('gtc1') - 0.9) < 1e-9);
  assert.ok(Math.abs((at('glass1') - at('glass0')) - 177.8) < 1e-9, 'edge to edge');
  const three = man(row([2, 2, 2], { topCover: 'glass' })).manifest.instances, at3 = (id) => three.find((i) => i.id === id).pos[0];
  assert.ok(Math.abs(at3('glass1') - at3('gtc1')) < 1e-9, 'the middle one is centered');
  assert.ok(Math.abs(at3('glass0') - at3('gtc0') + 1.8) < 1e-9 && Math.abs(at3('glass2') - at3('gtc2') - 1.8) < 1e-9);
  // "you can only position about up to 3 next to each other", and "max 3" when asked about the 4W boards
  const four = row([2, 2, 2, 2], { topCover: 'glass' });
  assert.deepEqual([...glassPlan(four).ids], [1, 2, 3]); assert.deepEqual(glassPlan(four).refused, [{ id: 4, why: 'run' }]);
  agree(four, 'four 2W');
  const five = row([2, 2, 2, 2, 2], { topCover: 'glass' });
  assert.deepEqual([...glassPlan(five).ids], [1, 2, 3, 5], 'glass, glass, glass, covers, glass');
  assert.equal(glassPlan(five).shift.get(5), 0, 'the board past the covered case starts a row of its own');
  agree(five, 'five 2W');
  // a case that chose the standard covers ends the row, so the boards on each side of it are laid on their own
  // (the board is 12 columns wide at most, so these rows are)
  const split = row([2, 2, 2, 2, 2, 2], { topCover: 'glass' }, { 3: 'standard' });
  assert.deepEqual([...glassPlan(split).ids], [1, 2, 3, 5, 6]); assert.deepEqual(glassPlan(split).refused, []);
  agree(split, 'three, a covered case, two');
  // so does a width no board exists in
  const odd = row([2, 2, 2, 3, 2], { topCover: 'glass' });
  assert.deepEqual([...glassPlan(odd).ids], [1, 2, 3, 5]); assert.deepEqual(glassPlan(odd).refused, [{ id: 4, why: 'width' }]);
  agree(odd, 'three 2W, a 3W, a 2W');
  // the limit is a count of boards, whatever their widths (Joey, "max 3"): three 4W all carry glass, and so does a 2W beside a 4W and a 2W
  for (const [ws, ids, refused] of [[[4, 4], [1, 2], []], [[4, 2], [1, 2], []], [[4, 4, 4], [1, 2, 3], []], [[4, 2, 2], [1, 2, 3], []], [[2, 4, 2], [1, 2, 3], []],
    [[2, 2, 4], [1, 2, 3], []], [[2, 2, 2, 4], [1, 2, 3], [{ id: 4, why: 'run' }]], [[4, 2, 2, 2], [1, 2, 3], [{ id: 4, why: 'run' }]]]) {
    const b = row(ws, { topCover: 'glass' }), plan = glassPlan(b);
    assert.deepEqual([...plan.ids], ids, ws.join('+')); assert.deepEqual(plan.refused, refused, ws.join('+'));
    agree(b, ws.join('+'));
  }
  // three 4W: the middle one centered, the outer two 3.6 mm out, edge to edge (a 4W board is 355.6)
  const wide = man(row([4, 4, 4], { topCover: 'glass' })).manifest.instances, atW = (id) => wide.find((i) => i.id === id).pos[0];
  assert.ok(Math.abs(atW('glass1') - atW('gtc1')) < 1e-9 && Math.abs(atW('glass2') - atW('gtc2') - 3.6) < 1e-9 && Math.abs((atW('glass1') - atW('glass0')) - 355.6) < 1e-9);
});

test('the stage and the bill agree on every mix of widths and choices tried', () => {
  // every row of up to four cases from the four widths, under each build choice, with each single case overriding it
  const widths = [1, 2, 3, 4]; let tried = 0;
  const rowsOf = (n) => n === 0 ? [[]] : rowsOf(n - 1).flatMap((r) => widths.map((w) => [...r, w]));
  for (let n = 1; n <= 4; n++) for (const ws of rowsOf(n)) {
    if (ws.reduce((a, w) => a + w, 0) > 12) continue;
    for (const topCover of ['standard', 'glass']) for (let k = -1; k < ws.length; k++) {
      const b = row(ws, { topCover }, k < 0 ? {} : { [k]: topCover === 'glass' ? 'standard' : 'glass' });
      const { m } = agree(b, `${ws.join('+')} ${topCover} override ${k}`);
      const plan = glassPlan(b);
      assert.equal(qty(m.parts, /^Glass Top Cover/), plan.ids.size);
      // every top column is under exactly one thing: a frame, or one lower and one upper cover tile
      const cols = ws.reduce((a, w) => a + w, 0), glassCols = b.placed.filter((u) => plan.ids.has(u.id)).reduce((a, u) => a + u.w, 0);
      const tile = (re) => m.parts.filter((p) => re.test(p.label)).reduce((a, p) => a + p.qty * +/(\d)W$/.exec(p.label)[1], 0);
      assert.equal(tile(/^Cover Lower/), cols - glassCols, `${ws.join('+')}: lower tiles cover the rest`);
      assert.equal(tile(/^Cover Upper/), cols - glassCols, `${ws.join('+')}: upper tiles cover the rest`);
      tried++;
    }
  }
  assert.ok(tried > 1500, 'tried ' + tried);
});

test('the K-cup insert: one per drawer that chose it, riding its drawer, with a few cups that are never billed', () => {
  const b = kit({}, { insert: 'kcup' });
  const { manifest: m } = man(b);
  assert.equal(m.parts.find((p) => p.node === 'KCupInsert_240-2W').qty, 2);
  assert.equal(m.parts.find((p) => p.node === 'KCupInsert_240-4W').qty, 1);
  assert.equal(m.parts.find((p) => p.node === 'KCupInsert_240-2W').type, 'Insert');
  assert.equal(paletteParentOf('Insert'), 'Drawer');
  assert.ok(!m.parts.some((p) => p.node === 'KCup'), 'a cup is an illustration, not a row');
  const cups = m.instances.filter((i) => i.node === 'KCup');
  assert.equal(cups.length, 2 * INSERTS.kcup.shown[2].length + INSERTS.kcup.shown[4].length);
  assert.ok(cups.every((c) => c.type === 'KCup' && c.prop && /^drw\d+$/.test(c.rides)), 'each has a type, is a prop and rides a drawer');
  for (const i of m.instances.filter((x) => /^ins\d+$/.test(x.id))) assert.match(i.rides, /^drw\d+$/);
  // every insert and cup enters in the Drawers step, and nothing else mentions them
  const ids = new Set(m.instances.filter((i) => /^(ins|kc)\d/.test(i.id)).map((i) => i.id));
  const seen = new Map();
  m.steps.forEach((s) => (s.phases || []).forEach((ph) => [...(ph.enter || []), ...(ph.fade || [])].forEach((e) => { if (ids.has(e.id)) seen.set(e.id, s.title); })));
  assert.equal(seen.size, ids.size, 'none is left invisible');
  assert.deepEqual([...new Set(seen.values())], ['Drawers']);
  assert.match(m.steps.find((s) => s.title === 'Drawers').note, /drop the insert in/);

  const rows = bill(b);
  assert.equal(qty(rows, /K-cup Insert - 2W/), 2);
  assert.equal(qty(rows, /K-cup Insert - 4W/), 1);
  assert.equal(typeOf('GEN2 240 K-cup Insert - 2W'), 'Insert');
});

/* 2026-12-21 (Joey): the K-cup Inserts linked a Thangs SEARCH, because the kit's catalog entry had only its Printables page.
   The kit's Thangs page is 1666921 ("MODULITH Glass Top Coffee Station Kit - 240", K-cup Insert 240-2W/4W among its files).
   The Parts list (the catalog's partLinks) and the stage's rows (generate.js links.glassTop) both link it, exact. */
test('the K-cup Insert rows link the kit\'s own Thangs page, not a Thangs search, in the bill and on the stage', () => {
  const b = kit({}, { insert: 'kcup' });
  const THANGS_KIT = 'https://than.gs/m/1666921';
  const rows = bomRows(computeBom(clean(b), GEN2), partLinks).filter((x) => /K-cup Insert - [24]W/.test(x.name));   // `bill` attaches no links
  assert.equal(rows.length, 2, 'both widths billed');
  for (const r of rows) {
    const t = r.links.stores.find((s) => s.id === 'thangs');
    assert.deepEqual([t.url, t.exact], [THANGS_KIT, true], r.name);
    assert.match(r.links.stores.find((s) => s.id === 'printables').url, /1507379/, r.name + ': Printables unchanged');
  }
  const { manifest: m } = man(b);
  for (const node of ['KCupInsert_240-2W', 'KCupInsert_240-4W']) assert.equal(m.parts.find((p) => p.node === node).links.t, THANGS_KIT, node);
});

test('each drawer has its own cups: how many and where follow the build\'s id and the unit\'s, the same on every regenerate', () => {
  const ins = INSERTS.kcup;
  // no id (a kit's record, the catalog's previews): the fixed list, as before
  assert.deepEqual(cupSpots(ins, { id: 1, w: 2 }, undefined), ins.shown[2]); assert.deepEqual(cupSpots(ins, { id: 1, w: 4 }, ''), ins.shown[4]);
  for (const w of [2, 4]) {
    const holes = ins.holesX[w].length * 4, seen = new Set();
    for (let i = 0; i < 400; i++) {
      const id = 'build' + String(i).padStart(4, '0'), a = cupSpots(ins, { id: 3, w }, id);
      assert.deepEqual(a, cupSpots(ins, { id: 3, w }, id), 'the same drawer, the same cups');
      assert.ok(a.length >= Math.ceil(holes / 4) && a.length <= Math.floor(holes * 3 / 4), `${w}W: ${a.length} of ${holes}`);
      assert.ok(a.length >= 3, 'always a third cup, which is where a rare lid sits');
      assert.equal(new Set(a.map((p) => p.join())).size, a.length, 'no hole twice');
      assert.ok(a.every(([x, y]) => x >= 0 && x < ins.holesX[w].length && y >= 0 && y < 4), 'real holes');
      assert.ok(a.every((p, k) => !k || a[k - 1][1] > p[1] || (a[k - 1][1] === p[1] && a[k - 1][0] < p[0])), 'front row first, left to right: the order the lids are dealt in');
      seen.add(a.length);
    }
    assert.ok(seen.size >= 5, `${w}W: the count varies (${[...seen].sort((x, y) => x - y)})`);
  }
  // another drawer of the same build has another handful
  const differ = Array.from({ length: 50 }, (_, i) => JSON.stringify(cupSpots(ins, { id: 1, w: 4 }, 'abc' + i + 'defgh')) !== JSON.stringify(cupSpots(ins, { id: 2, w: 4 }, 'abc' + i + 'defgh'))).filter(Boolean).length;
  assert.ok(differ >= 48, 'a new drawer, a new handful');
  // and the stage draws exactly those
  const b = kit({ buildId: 'cupsbuild01' }, { insert: 'kcup' });
  const want = b.placed.reduce((n, u) => n + cupSpots(ins, u, 'cupsbuild01').length, 0);
  assert.equal(man(b).manifest.instances.filter((i) => i.node === 'KCup').length, want);
});

test('an insert is for a plain 1H drawer of a size it exists in, Classic or Decor: anywhere else it is kept and not billed', () => {
  const u = (o) => ({ id: 1, x: 1, y: 6, w: 2, hh: 2, fill: 'decor', shelves: 0, insert: 'kcup', ...o });
  assert.ok(insertOf(240, u({})));
  assert.ok(insertOf(240, u({ fill: 'classic' })), 'both drawer families (Joey)');
  assert.ok(insertOf(240, u({ w: 4 })));
  assert.equal(insertOf(240, u({ w: 1 })), null);
  assert.equal(insertOf(240, u({ w: 3 })), null);
  assert.equal(insertOf(240, u({ hh: 4, y: 4 })), null, '1H only');
  assert.equal(insertOf(185, u({})), null, '240 only');
  assert.equal(insertOf(240, u({ variant: 'gridfinity' })), null, 'a Gridfinity drawer has its own floor');
  assert.equal(insertOf(240, u({ fill: 'shelf' })), null);
  const b = kit(); b.length = 185; b.placed = [u({})];
  assert.ok(!man(b).manifest.parts.some((p) => /Insert/.test(p.label)));
  assert.ok(!bill(b).some((r) => /Insert/.test(r.name)));
  assert.equal(clean(b).placed[0].insert, 'kcup', 'the choice survives on the record');
});

test('the record: both fields survive a save and a load, junk does not, and absence stays absence', () => {
  assert.ok(BUILD_FIELDS.includes('topCover'));
  const d = clean(kit({ topCover: 'glass' }, { insert: 'kcup' }));
  assert.equal(d.topCover, 'glass');
  assert.ok(d.placed.every((u) => u.insert === 'kcup'));
  const plain = clean(kit());
  assert.equal(plain.topCover, 'standard', 'an older record reads as the standard covers, so a load clears a previous build\'s glass top');
  assert.deepEqual(Object.keys(serializeBuild(plain)), BUILD_FIELDS, 'every field is written, as the store expects');
  assert.ok(plain.placed.every((u) => !('insert' in u)));
  const junk = clean(kit({ topCover: 'standard' }, { insert: 'espresso' }));
  assert.equal(junk.topCover, 'standard');
  assert.ok(junk.placed.every((u) => !('insert' in u)));
  const shelf = clean({ ...kit(), placed: [{ id: 1, x: 1, y: 6, w: 2, hh: 2, fill: 'shelf', shelves: 0, insert: 'kcup' }] });
  assert.ok(!('insert' in shelf.placed[0]), 'drawers only');
});

test('a stack with a gap in it takes no glass top, on the stage and in the bill alike (Sol 01a214c5)', () => {
  // a drawer with nothing directly above it but the top row far above: under a glass top it would have neither a
  // case nor a Cover Lower to seat its stoppers in, so such a build keeps the standard covers
  const gap = kit({ topCover: 'glass' });
  gap.placed = [{ id: 1, x: 1, y: 2, w: 2, hh: 2, fill: 'classic', shelves: 0 }, { id: 2, x: 1, y: 6, w: 2, hh: 2, fill: 'classic', shelves: 0 }];
  assert.equal(glassPlan(gap).ids.size, 0); assert.equal(glassPlan(gap).why, 'level');
  assert.ok(!bill(gap).some((r) => /Glass/.test(r.name)), 'the bill refuses it too');
  // and on a solid stack the two agree drawer for drawer: no stoppers on the top row, every pair below it
  const solid = kit({ topCover: 'glass' });
  solid.placed = [{ id: 1, x: 1, y: 4, w: 2, hh: 2, fill: 'classic', shelves: 0 }, { id: 2, x: 1, y: 6, w: 2, hh: 2, fill: 'classic', shelves: 0 }];
  const { manifest: m } = man(solid);
  assert.equal(qty(m.parts, /Drawer Stopper L/), 2);
  assert.equal(qty(bill(solid), /Drawer Stopper - Left/), 2);
  assert.ok(m.instances.filter((i) => /^st\d+[LR]$/.test(i.id)).every((i) => m.steps.some((s) => (s.phases || []).some((ph) => (ph.enter || []).some((e) => e.id === i.id)))),
    'every stopper that is drawn is installed in some step');
  // one pair removed by hand drops out of both
  const less = { ...solid, removedStoppers: ['2:0'] };
  assert.equal(qty(man(less).manifest.parts, /Drawer Stopper L/), 1);
  assert.equal(qty(bill(less), /Drawer Stopper - Left/), 1);
});

test('loading a record without the field clears a glass top the previous build had (Sol 01a214c5, checked)', async () => {
  const { createStore } = await import('../js/state/store.js');
  const tctx = vm.createContext({ console });
  for (const f of ['js/vendor/requirement-scope.js', 'js/vendor/tabletop-completion.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), tctx, { filename: f });
  const C = vm.runInContext('({ GEN2, GEN2_TABLETOP })', tctx);
  const store = createStore(C.GEN2, { tabletop: C.GEN2_TABLETOP, onSave: () => {} });
  assert.equal(store.load(kit({ topCover: 'glass' }, { insert: 'kcup' })).ok, true);
  assert.equal(store.state.topCover, 'glass');
  assert.equal(store.load(kit()).ok, true);
  assert.equal(store.state.topCover, 'standard', 'the older record reads as the standard covers');
  assert.ok(store.state.placed.every((u) => !('insert' in u)));
});
