// THE FILAMENT FLOW'S FIGURES (2026-12-07, js/rules/filament-flow.js). The picture's one promise is that a band is as wide as
// the grams it carries, so its figures must be the Parts list's own: every filament's total and spools equal the list's
// Filament line for it, a row is never split by colour, and every printed row of a kit appears once with its quantity.
// Optional parts are drawn since 2026-12-22, in groups of their own, and change none of those figures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { computeBom, bomRows } from '../js/rules/bom.js';
import { sanitizeBuild } from '../js/rules/schema.js';
import { filamentUse } from '../js/rules/filament-use.js';
import { filamentFlow, MATERIAL_HEX, NO_PICK_HEX } from '../js/rules/filament-flow.js';
import { layoutFloor, spoolWords } from '../js/workspaces/flow-layout.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
const GEN2 = vm.runInContext('GEN2', ctx);
const kitRows = (id) => {
  const rec = JSON.parse(JSON.stringify(JSON.parse(readFileSync(join(root, 'builds', `${id}.json`), 'utf8')).build));
  sanitizeBuild(rec, GEN2);
  return bomRows(computeBom(rec, GEN2) || [], null);
};
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);
const sumBody = (flow, id) => flow.parts.reduce((n, p) => n + (p.optional ? 0 : p.body[id] || 0), 0);

test('every kit: each filament carries the list\'s grams and spools, every printed row once, the groups add up', () => {
  const kits = readdirSync(join(root, 'builds')).filter((n) => n.endsWith('.json') && n !== 'index.json').map((n) => n.slice(0, -5));
  assert.ok(kits.length >= 34, `${kits.length} kits`);
  for (const id of kits) {
    let rows; try { rows = kitRows(id); } catch { continue; }
    const use = filamentUse(rows), flow = filamentFlow(rows);
    const printed = rows.filter((r) => !r.hardware && r.qty > 0 && !r.unreleased), needed = printed.filter((r) => !r.optional);
    assert.equal(flow.parts.length, printed.length, `${id}: one entry per printed row, the optional ones too`);
    assert.equal(flow.required, needed.length, `${id}: the required rows`);
    assert.equal(flow.pieces, needed.reduce((n, r) => n + r.qty, 0), `${id}: the pieces are the required rows' quantities`);
    near(flow.grams, use.grams, `${id}: total`);
    for (const l of use.lines) {
      const f = flow.filaments.find((x) => x.id === l.id);
      assert.ok(f, `${id}: ${l.id} is drawn`);
      near(sumBody(flow, l.id), l.grams, `${id} ${l.id}: the parts' shares add up to the list's line`);
      assert.equal(f.spools, l.spools, `${id} ${l.id}: spools`);
      assert.equal(f.recommended, l.recommended, `${id} ${l.id}: recommended`);
    }
    const weigh = (opt) => flow.groups.filter((g) => g.optional === opt).reduce((n, g) => n + g.grams, 0);
    near(weigh(false), use.grams, `${id}: the required groups add up`);
    near(weigh(true), use.optionalGrams, `${id}: the optional groups add up to the list's optional grams`);
    assert.ok(flow.groups.every((g) => g.parts.every((i) => flow.parts[i].optional === g.optional)), `${id}: no group mixes required and optional parts`);
    assert.deepEqual(flow.groups.flatMap((g) => g.parts).sort((a, b) => a - b), flow.parts.map((_, i) => i), `${id}: every part in exactly one group`);
  }
});

test('the stock 185 3W-2H kit, colours off: 18 rows, 51 pieces, one band a material (the planner\'s figures, 2026-12-07), its 3 optional rows apart', () => {
  const flow = filamentFlow(kitRows('185-tabletop-3w2h'));
  assert.equal(flow.required, 18);
  assert.deepEqual(flow.parts.filter((p) => p.optional).map((p) => [p.name, p.qty]), [['GEN2 185 Side Cover - 1H', 4], ['GEN2 Drawer Stopper - Left', 6], ['GEN2 Drawer Stopper - Right', 6]]);
  assert.equal(flow.pieces, 51);
  assert.deepEqual(flow.filaments.map((f) => f.id), ['PLA', 'TPU', 'PETG']);
  near(flow.filaments[0].grams, 1467.92, 'PLA');
  near(flow.filaments[1].grams, 15.04, 'TPU: 8 feet');
  near(flow.filaments[2].grams, 4.7, 'PETG: 5 QuickLock pairs (the magnet clip has a PLA figure, so it is main filament)');
  assert.deepEqual(flow.filaments.map((f) => [f.spools, f.recommended]), [[2, 2], [1, 1], [1, 1]]);
  assert.deepEqual(flow.filaments.map((f) => f.hex), [MATERIAL_HEX.PLA, MATERIAL_HEX.TPU, MATERIAL_HEX.PETG]);
  assert.ok(flow.groups.every((g) => !g.multi), 'colours off, no part has two filaments');
});

const f = (name, hex, material = 'PLA') => ({ name, hex, url: null, material });
const black = f('Black', '#111'), orange = f('Mystery Orange', '#f60'), silver = f('Silk Silver', '#ccc'), white = f('White', '#eee'), petg = f('Orange PETG', '#d50', 'PETG');
const row = (name, qty, extra = {}) => ({ section: 'S', name, qty, ...extra });
const table = { Case: [100, 110, null], Face: [20, 21, null], Lock: [null, 1, null], Drawer: [50, 55, null], Odd: null };
const regions = {
  Case: [{ zone: '', filaments: [black], bare: null }],
  Drawer: [{ zone: '', filaments: [black], bare: null }],
  Face: [{ zone: '', filaments: [black], bare: null }, { zone: 'face', filaments: [orange], bare: null }, { zone: 'accent', filaments: [silver], bare: null }],
  Lock: [{ zone: '', filaments: [petg], bare: null }],
};
const opts = { regionsOf: (r) => regions[r.name] || null, filaments: [black, orange, silver, petg], table };

test('a multi-colour part is one group of its exact filaments, weighed whole on its body, never split by colour', () => {
  const flow = filamentFlow([row('Case', 4), row('Face', 5), row('Drawer', 2), row('Lock', 10)], opts);
  const fp = flow.groups.find((g) => g.multi);
  assert.deepEqual(fp.ids, ['Black', 'Mystery Orange', 'Silk Silver']);
  assert.equal(fp.grams, 100, 'the faceplates\' whole weight, 5 x 20 g');
  const face = flow.parts[fp.parts[0]];
  assert.deepEqual({ ...face.body }, { Black: 100 },'the weight sits on the body filament; the face and the bar carry none of it');
  assert.equal(flow.filaments.find((x) => x.id === 'Black').grams, 600, 'the black spool carries the faceplates too: 400 + 100 + 100');
  assert.ok(flow.filaments.find((x) => x.id === 'Mystery Orange').small && flow.filaments.find((x) => x.id === 'Silk Silver').small);
  assert.deepEqual(flow.groups.map((g) => g.ids.join('+')), ['Black', 'Black+Mystery Orange+Silk Silver', 'Orange PETG'], 'black-only first, then the faceplates its spool also feeds');
  assert.deepEqual(flow.groups[0].parts.map((i) => flow.parts[i].name), ['Case', 'Drawer'], 'the list\'s order inside a group');
});

test('the spools sit beside what they feed: the faceplate filaments follow the black spool, PETG after them', () => {
  const flow = filamentFlow([row('Case', 4), row('Face', 5), row('Lock', 10)], opts);
  assert.deepEqual(flow.filaments.map((x) => x.id), ['Black', 'Mystery Orange', 'Silk Silver', 'Orange PETG']);
});

test('units wearing different filaments share their row, as in the list, and the row is one group of both', () => {
  const two = { regionsOf: () => [{ zone: '', filaments: [black, white], bare: null }], filaments: [black, white], table };
  const flow = filamentFlow([row('Case', 3)], two);
  assert.equal(flow.groups.length, 1);
  assert.deepEqual(flow.groups[0].ids, ['Black', 'White']);
  assert.deepEqual({ ...flow.parts[0].body }, { Black: 150, White: 150 });
});

test('an unpicked body is said to be; a row with no figure is kept and flagged, never weighed as zero in silence', () => {
  const flow = filamentFlow([row('Case', 1), row('Odd', 3)], { regionsOf: (r) => (r.name === 'Case' ? [{ zone: '', filaments: [], bare: '#abc' }] : null), filaments: [black], table });
  const np = flow.filaments.find((x) => x.id === 'no-pick');
  assert.ok(np && np.noPick && np.hex === NO_PICK_HEX);
  const odd = flow.parts.find((p) => p.name === 'Odd');
  assert.ok(odd.unpriced, 'no figure');
  assert.equal(odd.grams, 0);
  assert.ok(flow.groups.find((g) => g.parts.includes(flow.parts.indexOf(odd))).unpriced);
  const blk = flow.filaments.find((x) => x.id === 'Black');
  assert.ok(blk && blk.small && blk.spools === 1, 'a pick no part wears is still the list\'s spool, drawn with no band (Sol 01a25262)');
  assert.ok(!flow.groups.some((g) => g.ids.includes('Black')));
});

test('palette names cannot corrupt the figures: "__proto__" weighs, and a name holding a separator keeps its own group (Sol 01a25262)', () => {
  const proto = f('__proto__', '#123456'), ab = f('A\u0001B', '#222222'), a = f('A', '#333333'), b = f('B', '#444444');
  const regions2 = { Case: [{ zone: '', filaments: [proto], bare: null }], Drawer: [{ zone: '', filaments: [ab], bare: null }], Face: [{ zone: '', filaments: [a], bare: null }, { zone: 'face', filaments: [b], bare: null }] };
  const flow = filamentFlow([row('Case', 2), row('Drawer', 1), row('Face', 1)], { regionsOf: (r) => regions2[r.name], filaments: [proto, ab, a, b], table });
  const c = flow.parts.find((p) => p.name === 'Case');
  assert.equal(c.grams, 200);
  assert.equal(Object.keys(c.body).length, 1);
  near(flow.groups.reduce((n, g) => n + g.grams, 0), flow.grams, 'the groups add up');
  assert.equal(flow.groups.length, 3, 'three combinations stay three groups');
  assert.ok(flow.groups.find((g) => g.ids.length === 1 && g.ids[0] === 'A\u0001B' && !g.multi));
  assert.ok(flow.groups.find((g) => g.multi && g.ids.join() === 'A,B'));
});

test('a filament worn only by an optional part is the list\'s spool too: the totals match the list', () => {
  const opt = filamentFlow([row('Case', 1), row('Drawer', 4, { optional: true })], { regionsOf: (r) => (r.name === 'Case' ? regions.Case : [{ zone: '', filaments: [white], bare: null }]), filaments: [black, white], table });
  const use = filamentUse([row('Case', 1), row('Drawer', 4, { optional: true })], { regionsOf: (r) => (r.name === 'Case' ? regions.Case : [{ zone: '', filaments: [white], bare: null }]), filaments: [black, white], table });
  assert.equal(opt.spools, use.spools);
  assert.deepEqual(opt.filaments.map((x) => x.id).sort(), use.lines.map((l) => l.id).sort());
});

test('bought hardware and unreleased rows are not in the flow; an optional row is, in a group of its own, its grams apart', () => {
  const flow = filamentFlow([row('Case', 1), row('Case', 2, { optional: true, variant: 'x' }), row('Face', 9, { hardware: true }), row('Face', 9, { unreleased: true }), row('Case', 0)], { table });
  assert.deepEqual(flow.parts.map((p) => [p.name, p.qty, p.optional]), [['Case', 1, false], ['Case', 2, true]]);
  assert.deepEqual([flow.pieces, flow.required, flow.grams, flow.optionalGrams], [1, 1, 100, 200], 'the build\'s figures are the required part\'s');
  assert.deepEqual(flow.groups.map((g) => [g.optional, g.grams]), [[false, 100], [true, 200]], 'the same filament, two groups, the required one first');
});

test('drawing the optional parts moves none of the build\'s figures: with them or without them, the same totals and spools', () => {
  const rows = kitRows('185-tabletop-3w2h'), withOpt = filamentFlow(rows), without = filamentFlow(rows.filter((r) => !r.optional));
  assert.ok(withOpt.parts.length > without.parts.length, 'the control: the kit has optional parts');
  for (const k of ['grams', 'spools', 'recommended', 'pieces', 'required', 'unpriced']) assert.equal(withOpt[k], without[k], k);
  const figures = (fl) => fl.filaments.map((x) => [x.id, x.grams, x.spools, x.recommended]);
  assert.deepEqual(figures(withOpt), figures(without));
  assert.deepEqual(withOpt.groups.filter((g) => !g.optional).map((g) => [g.key, g.grams]), without.groups.map((g) => [g.key, g.grams]));
});

test('a filament only an optional part wears: a spool to leave from, no spool more for the build, and the plan lays out', () => {
  // nothing picked for the optional drawer alone: the list has no "not picked" line, so the band would have had no spool
  const rows = [row('Case', 1), row('Drawer', 4, { optional: true })];
  const o = { regionsOf: (r) => (r.name === 'Case' ? regions.Case : null), filaments: [black], table };
  const flow = filamentFlow(rows, o), np = flow.filaments.find((x) => x.id === 'no-pick');
  assert.ok(np && np.noPick && np.optionalOnly && np.spools === 0 && np.hex === NO_PICK_HEX);
  assert.equal(flow.spools, filamentUse(rows, o).spools, 'the build\'s spools are the list\'s');
  assert.equal(flow.filaments.find((x) => x.id === 'Black').optionalOnly, false);
  const plan = layoutFloor(flow, flow.parts.map(() => ({ w: 60, d: 60 })));
  assert.deepEqual(plan.towers.find((t) => t.id === 'no-pick').stacks.map((s) => s.n), [1], 'one spool stands for it');
  assert.ok(plan.bands.some((b) => b.kind === 'branch' && flow.parts[b.part].optional), 'the optional part has its band');
  const words = (x) => spoolWords(x, (g) => `${Math.round(g)} g`);
  assert.equal(words(np), 'optional parts only');
  // a pick the list does count, worn by the optional part alone: its spool is said, its weight is no "small amount"
  const white2 = filamentFlow(rows, { ...o, regionsOf: (r) => (r.name === 'Case' ? regions.Case : [{ zone: '', filaments: [white], bare: null }]), filaments: [black, white] }).filaments.find((x) => x.id === 'White');
  assert.equal(words(white2), 'optional parts only · 1 spool');
});
