/* CLASSIC OPEN BIN DRAWERS (v2612, 2026-12-04)
 *
 * A per-unit VARIANT of the CLASSIC drawer only (`variant: 'openBin'`; absence = the standard drawer), at 1H, 1W-4W, in
 * every collection (the 59 caps at 2W): the front is opened up above the moulded grip, so small parts sit one reach away.
 * The floor is flat. Only the body, its row and its links change: the envelope is the standard Classic drawer's (the GLB
 * overlay below), so it lands on EXACTLY that drawer's pose, and the case, the back, the magnet insert and the stoppers
 * are billed as for any Classic 1H drawer. There is no Decor one. Released: the six MODULITH pages are live, so the
 * variant ships out of GEN2.unreleased and every row links its own page (planner and stage alike).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { computeBom, bomRows } from '../js/rules/bom.js';
import { sanitizeBuild } from '../js/rules/schema.js';
import { partThumb } from '../js/workspaces/parts.js';
import { worldExtents } from './lib/glb-spans.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { generateManifest, OPEN_BIN, openBinSizeOk, isOpenBin, resolvePartPreview } = await import(pathToFileURL(join(root, 'js', 'generate.js')).href);
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
const GEN2 = vm.runInContext('GEN2', ctx);
const partLinks = vm.runInContext('partLinks', ctx);
const collectionKeyFor = vm.runInContext('collectionKeyFor', ctx);

const LENGTHS = [59, 115, 165, 185, 240, 270];
const widthsOf = (L) => (L === 59 ? [1, 2] : [1, 2, 3, 4]);
/* planner coordinates: `y` is the unit's TOP row in half-units and the floor is at 2 * gridH */
const build = (L, o = {}) => ({
  mount: L === 59 ? 'wall' : 'tabletop', length: L, faceStyle: 'classic', handleStyle: 'deco',
  wallStagger: false, backCover: false, feet: 'tpu', removedStoppers: [], sideCovers: true,
  gridW: 8, gridH: 3, nextId: 9, placed: [], ...o,
});
const drawer = (id, x, fill, w = 1, hh = 2, o = {}) => ({ id, x, y: 6 - hh, w, hh, fill, ...o });
const bin = (id, x, w = 1, o = {}) => drawer(id, x, 'classic', w, 2, { variant: 'openBin', ...o });
const ok = (b, why) => {
  const g = generateManifest(b);
  assert.deepEqual(g.errors || [], [], `${why}: ${(g.errors || []).join(' ')}`);
  return g.manifest;
};
const inst = (m, re) => m.instances.filter((i) => re.test(i.node));
const mrow = (m, re) => m.parts.find((p) => re.test(p.node));
// the bill takes the record as the store keeps it: sanitized (it fills the defaults computeBom reads)
const rows = (b) => { const c = JSON.parse(JSON.stringify(b)); sanitizeBuild(c, GEN2); return bomRows(computeBom(c, GEN2) || [], null); };
const NOTE = /^Open front above the grip, so small parts sit one reach away · swaps in for a standard \dW-1H Classic drawer\.$/;

test('the catalog and the generator carry the same Open Bin table, released', () => {
  // compared as JSON: GEN2 lives in a vm context, whose arrays and objects have that realm's prototypes
  assert.equal(JSON.stringify(GEN2.openBin.lengths), JSON.stringify(OPEN_BIN.lengths));
  assert.equal(JSON.stringify(GEN2.openBin.heights.map((h) => h * 2)), JSON.stringify(OPEN_BIN.hh));
  assert.equal(GEN2.openBin.label, 'Classic Open Bin Drawer');
  assert.ok(!GEN2.unreleased.includes('openBinDrawer'), 'released: the six MODULITH pages are live');
  for (const L of LENGTHS) assert.ok(widthsOf(L).every((w) => w <= (GEN2.lengths.find((x) => x.id === L).maxW || 4)), `${L}: every width a case exists for`);
});

test('an Open Bin unit gets its body, on exactly the standard Classic drawer\'s pose, at every length and width', () => {
  for (const L of LENGTHS) for (const w of widthsOf(L)) {
    const std = ok(build(L, { placed: [drawer('u1', 0, 'classic', w)] }), `${L} ${w}W std`);
    const ob = ok(build(L, { placed: [bin('u1', 0, w)] }), `${L} ${w}W open bin`);
    const a = inst(std, /^ClassicDrawer_/), b = inst(ob, /^ClassicOpenBinDrawer_/);
    assert.equal(b.length, 1, `${L} ${w}W: one open bin drawer`);
    assert.equal(inst(ob, /^ClassicDrawer_/).length, 0, `${L} ${w}W: and no standard body beside it`);
    assert.equal(b[0].node, `ClassicOpenBinDrawer_${L}-${w}W-1H`);
    assert.deepEqual(b[0].pos, a[0].pos, `${L} ${w}W: the pose of the drawer it replaces`);
    assert.equal(b[0].id, a[0].id, 'same instance id, so riders and step phases still find it');
    assert.equal(b[0].owner, 'u1', 'the body names its unit, so the inspector\'s drawer type finds it');
    const strip = (m) => m.instances.filter((i) => !/^Classic(OpenBin)?Drawer_/.test(i.node)).map((i) => [i.id, i.node, i.pos]);
    assert.deepEqual(strip(ob), strip(std), `${L} ${w}W: everything but the body is identical`);
  }
});

test('the bill: the Open Bin row replaces the Classic drawer row, and every other row is the standard Classic 1H drawer\'s', () => {
  for (const L of LENGTHS) for (const w of widthsOf(L)) {
    const std = rows(build(L, { placed: [drawer('u1', 0, 'classic', w, 2, { closure: 'magnet' })] }));
    const r = rows(build(L, { placed: [bin('u1', 0, w, { closure: 'magnet' })] }));
    const name = `GEN2 ${L}-${w}W-1H Classic Open Bin Drawer`;
    const ob = r.find((x) => x.name === name);
    assert.ok(ob, `${L} ${w}W: billed: ${r.map((x) => x.name).join(' | ')}`);
    assert.equal(ob.qty, 1);
    assert.match(ob.note, NOTE);
    assert.doesNotMatch(ob.note, /ramp|slide|tilt/i, 'the floor is flat: never claim the parts come out by themselves');
    assert.equal(ob.unreleased, false);
    assert.ok(!r.some((x) => x.name === `GEN2 ${L}-${w}W-1H Classic Drawer`), `${L} ${w}W: no standard drawer row`);
    const pick = (list) => list.filter((x) => !/Classic( Open Bin)? Drawer$/.test(x.name)).map((x) => [x.name, x.qty, x.optional || false]);
    assert.deepEqual(pick(r), pick(std), `${L} ${w}W: case, back, magnet insert, stoppers and the rest unchanged`);
  }
  const two = rows(build(185, { placed: [bin('u1', 0, 2), bin('u2', 2, 2), drawer('u3', 4, 'classic', 2)] }));
  assert.equal(two.find((x) => x.name === 'GEN2 185-2W-1H Classic Open Bin Drawer').qty, 2, 'counted per size');
  assert.equal(two.find((x) => x.name === 'GEN2 185-2W-1H Classic Drawer').qty, 1, 'beside a standard Classic drawer of the same size');
});

test('the stage\'s row matches: the part, its note, and its own page\'s links', () => {
  const m = ok(build(240, { placed: [bin('u1', 0, 2)] }), '240 open bin');
  const r = mrow(m, /^ClassicOpenBinDrawer_/);
  assert.equal(r.label, 'Classic Open Bin Drawer 240-2W-1H');
  assert.equal(r.type, 'Drawer', 'a drawer like any other: focus, interior dims, glides, closure sync, its colour');
  assert.match(r.note, NOTE);
  assert.doesNotMatch(r.note, /coming soon/);
  assert.equal(r.links.p, 'https://www.printables.com/model/1940657-modulith-240-classic-open-bin-drawers');
  assert.equal(r.links.t, 'https://than.gs/m/1673075');
  assert.equal(r.links.c, 'https://cults3d.com/en/3d-model/tool/modulith-240-classic-open-bin-drawers');
});

test('the stage and the planner link the same six pages (generate.js mirrors LINK_OVERRIDES)', () => {
  for (const L of LENGTHS) {
    const m = ok(build(L, { placed: [bin('u1', 0)] }), `${L} open bin`);
    const r = mrow(m, /^ClassicOpenBinDrawer_/);
    const pl = partLinks(`GEN2 ${L}-1W-1H Classic Open Bin Drawer`);
    const by = Object.fromEntries(pl.stores.map((s) => [s.id, s]));
    assert.ok(by.printables.exact && by.thangs.exact, `${L}: the planner has both pages`);
    assert.equal(r.links.p, by.printables.url, `${L}: Printables`);
    assert.equal(r.links.t, by.thangs.url, `${L}: Thangs`);
    assert.ok(by.cults && by.cults.exact, `${L}: the planner has the Cults page`);
    assert.equal(r.links.c, by.cults.url, `${L}: Cults 3D`);
    assert.match(r.links.p, new RegExp(`^https://www\\.printables\\.com/model/\\d+-modulith-${L}-classic-open-bin-drawers$`), `${L}: its own page`);
    assert.match(r.links.c, new RegExp(`/modulith-${L}-classic-open-bin-drawers$`), `${L}: its own Cults page`);
  }
});

test('an Open Bin variant off its size, or on a Decor or a shelf, renders and bills the standard part', () => {
  const cases = [
    [185, drawer('u1', 0, 'classic', 1, 4, { variant: 'openBin' }), /^ClassicDrawer_185-1W-2H$/, 'openBin'],
    [185, drawer('u1', 0, 'classic', 2, 1, { variant: 'openBin' }), /^ClassicDrawer_185-2W-05H$/, 'openBin'],
    [240, drawer('u1', 0, 'classic', 1, 3, { variant: 'openBin' }), /^ClassicDrawer_240-1W-15H$/, 'openBin'],
    [185, drawer('u1', 0, 'decor', 1, 2, { variant: 'openBin' }), /^DecorDrawer_185-1W-1H$/, undefined],
  ];
  for (const [L, u, re, kept] of cases) {
    assert.equal(isOpenBin(L, u), false);
    const m = ok(build(L, { placed: [u] }), JSON.stringify(u));
    assert.equal(inst(m, /OpenBin/).length, 0);
    assert.equal(inst(m, re).length, 1, `${JSON.stringify(u)}: the standard part`);
    const b = build(L, { placed: [{ ...u }] }); sanitizeBuild(b, GEN2);
    assert.equal(b.placed[0].variant, kept, kept ? 'kept on a Classic unit, so it comes back when the drawer is resized to 1H' : 'there is no Decor Open Bin: dropped');
    assert.ok(!rows(b).some((x) => /Open Bin/.test(x.name)), 'and billed as the standard drawer');
  }
  // the bill's own check holds the same 1W-4W bound as the generator's, even on a record nobody sanitized (Sol/Terra
  // 01a24234 / 01a2423a: the sanitiser drops a 5W unit, so this is the bill's own rule, not a reachable page state)
  const wide = build(185, { gridW: 10, placed: [bin('u1', 0, 4)] }); sanitizeBuild(wide, GEN2);
  wide.placed[0].w = 5;
  assert.equal(openBinSizeOk(185, wide.placed[0]), false);
  assert.ok(!bomRows(computeBom(wide, GEN2) || [], null).some((x) => /Open Bin/.test(x.name)), 'a 5W bills no Open Bin drawer');
  assert.equal(openBinSizeOk(185, { fill: 'classic', w: 3, hh: 2 }), true);
  assert.equal(openBinSizeOk(185, { fill: 'decor', w: 1, hh: 2 }), false, 'Classic only');
  assert.equal(isOpenBin(185, { fill: 'classic', w: 1, hh: 2 }), false, 'absence is the standard drawer');
  assert.equal(isOpenBin(185, { fill: 'classic', w: 1, hh: 2, variant: 'chips' }), false);
  const shelf = build(185, { placed: [{ id: 'u1', x: 0, y: 4, w: 1, hh: 2, fill: 'shelf', variant: 'openBin' }] });
  sanitizeBuild(shelf, GEN2);
  assert.equal(shelf.placed[0].variant, undefined, 'a shelf has no drawer body to swap');
});

test('the Open Bin drawer links its own MODULITH page, never the standard Classic drawer page', () => {
  for (const L of LENGTHS) for (const w of widthsOf(L))
    assert.equal(collectionKeyFor(`GEN2 ${L}-${w}W-1H Classic Open Bin Drawer`), `MODULITH ${L} Classic Open Bin Drawers`);
  const links = partLinks('GEN2 240-2W-1H Classic Open Bin Drawer');
  const std = partLinks('GEN2 240-2W-1H Classic Drawer');
  assert.ok(std.stores.some((s) => s.exact), 'the standard drawer has a page (the control)');
  const binP = links.stores.find((s) => s.id === 'printables'), stdP = std.stores.find((s) => s.id === 'printables');
  assert.ok(binP.exact, 'its own page');
  assert.notEqual(binP.url, stdP.url, 'never the standard Classic drawer page');
  assert.match(binP.url, /-modulith-240-classic-open-bin-drawers$/);
});

test('every Open Bin drawer the generator can name has its GLB in the pool, on the standard Classic drawer\'s envelope', () => {
  for (const L of LENGTHS) for (const w of widthsOf(L)) {
    const node = `ClassicOpenBinDrawer_${L}-${w}W-1H`;
    const file = join(root, 'parts', String(L), `${node}.lib.glb`);
    assert.ok(existsSync(file), `${node}.lib.glb missing from parts/${L}/`);
    const c = worldExtents(file), s = worldExtents(join(root, 'parts', String(L), `ClassicDrawer_${L}-${w}W-1H.lib.glb`));
    // measured 2026-12-04: identical but for the 115 3W/4W depth, 0.05 mm shorter at each end (and the GLBs are quantized)
    for (let i = 0; i < 3; i++) {
      const tol = i === 2 ? 0.07 : 0.02;
      assert.ok(Math.abs(c.lo[i] - s.lo[i]) < tol && Math.abs(c.hi[i] - s.hi[i]) < tol,
        `${node}: axis ${'xyz'[i]} [${c.lo[i].toFixed(2)}, ${c.hi[i].toFixed(2)}] against ClassicDrawer [${s.lo[i].toFixed(2)}, ${s.hi[i].toFixed(2)}]`);
    }
  }
});

test('the parts list and the stage name the same render for each Open Bin drawer', () => {
  for (const L of LENGTHS) for (const w of widthsOf(L)) {
    const want = `img/parts/Classic Open Bin Drawer ${L}-${w}W-1H.png`;
    assert.equal(partThumb(`GEN2 ${L}-${w}W-1H Classic Open Bin Drawer`), want);
    const m = ok(build(L, { placed: [bin('u1', 0, w)] }), `${L} ${w}W`);
    assert.equal(mrow(m, /^ClassicOpenBinDrawer_/).img, want);
  }
  assert.equal(partThumb('GEN2 185-2W-1H Classic Drawer'), 'img/parts/Classic Drawer 185-2W-1H.png', 'the standard drawer keeps its own');
});

// the 256 px BOM thumbnails (2026-12-04), flat on the parts host like the chip drawers'
test('every Open Bin drawer has a thumbnail on the parts host', () => {
  for (const L of LENGTHS) for (const w of widthsOf(L))
    assert.ok(existsSync(join(root, 'img', 'parts', `Classic Open Bin Drawer ${L}-${w}W-1H.png`)), `${L}-${w}W: thumbnail missing`);
});

test('each of the 22 site part pages previews its own Open Bin drawer, and an off-size slug fails closed', () => {
  for (const L of LENGTHS) for (const w of widthsOf(L)) {
    const r = resolvePartPreview(`${L}-classic-open-bin-drawer-${w}w-1h`);
    assert.ok(!r.fail, `${L}-${w}W: ${r.fail && r.fail.message}`);
    assert.equal(r.part.node, `ClassicOpenBinDrawer_${L}-${w}W-1H`);
  }
  assert.ok(resolvePartPreview('185-classic-open-bin-drawer-1w-2h').fail, 'no 2H Open Bin drawer');
});
