// THE FILAMENT FLOW'S TOP-DOWN GEOMETRY (2026-12-07, js/workspaces/flow-layout.js). What the picture promises, checked on the
// numbers it draws: a band is as wide as its grams or is marked as floored; nothing overlaps (rows, spool blocks, labels); every
// group's grams are said somewhere, on the drawing or on the rail; and the 20-filament case Astra asked for still lays out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { register } from 'node:module';
// the view module imports the 3D flow, written against the import map's 'three': map it as the stage's own tests do
register(new URL('./lib/three-resolve.mjs', import.meta.url));
import { computeBom, bomRows } from '../js/rules/bom.js';
import { sanitizeBuild } from '../js/rules/schema.js';
import { filamentFlow } from '../js/rules/filament-flow.js';
import { layoutTopDown, ribbon, spread, MIN_W, ROW } from '../js/workspaces/flow-layout.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
const GEN2 = vm.runInContext('GEN2', ctx);
const kitRows = (id) => {
  const rec = JSON.parse(JSON.stringify(JSON.parse(readFileSync(join(root, 'builds', `${id}.json`), 'utf8')).build));
  sanitizeBuild(rec, GEN2);
  return bomRows(computeBom(rec, GEN2) || [], null);
};
const measure = (t, kind) => t.length * (kind === 'sub' ? 6.6 : 7);

/* 20 filaments: one 10.9 kg group, twelve light ones, three multi-colour groups (the harness's stress case) */
function stress() {
  const fil = Array.from({ length: 20 }, (_, i) => ({ name: `F${i}`, hex: `#${(0x101010 * (i % 15) + 0x202020).toString(16).slice(-6)}`, url: null, material: i === 19 ? 'PETG' : 'PLA' }));
  const table = {}, rows = [], regions = {};
  const add = (name, qty, g, body, zones = []) => { table[name] = [g, g, null]; rows.push({ section: 'S', name, qty }); regions[name] = [{ zone: '', filaments: body, bare: null }, ...zones.map((z) => ({ zone: 'face', filaments: [z], bare: null }))]; };
  add('Case 4W', 12, 420, [fil[0]]); add('Case 3W', 8, 330, [fil[0]]); add('Drawer 4W', 12, 210, [fil[0]]); add('CU', 3, 160, [fil[0]]); add('FR', 3, 70, [fil[0]]); add('QL', 40, 0.5, [fil[19]]);
  for (let i = 4; i < 16; i++) add(`Insert ${i}`, 1 + (i % 3), 15 + i * 9, [fil[i]]);
  add('Face 4W', 12, 60, [fil[0]], [fil[1], fil[2]]); add('Face 3W', 8, 45, [fil[3]], [fil[16]]); add('Label', 20, 1.2, [fil[17]], [fil[18]]);
  return filamentFlow(rows, { regionsOf: (r) => regions[r.name], filaments: fil, table });
}
/* the stock kit's shape with colours: black cases and drawers, faceplates in black + orange + silver, PETG locks, TPU feet */
function stress4() {
  const f = (name, hex, material = 'PLA') => ({ name, hex, url: null, material });
  const black = f('Black', '#1a1a1a'), orange = f('Orange', '#e8703a'), silver = f('Silver', '#b4b2a9'), petg = f('PETG', '#d85a30', 'PETG'), tpu = f('TPU', '#444441', 'TPU');
  const table = { 'Case 1W': [101, 101, null], 'Case 2W': [151, 151, null], 'Drawer 1W': [70.7, 70.7, null], 'Drawer 2W': [117.6, 117.6, null], 'Face 1W': [23.8, 23.8, null], 'Face 2W': [47.4, 47.4, null], QL: [null, 0.47, null], Foot: [null, null, 1.88] };
  const reg = { 'Face 1W': [{ zone: '', filaments: [black], bare: null }, { zone: 'face', filaments: [orange], bare: null }, { zone: 'accent', filaments: [silver], bare: null }], QL: [{ zone: '', filaments: [petg], bare: null }], Foot: [{ zone: '', filaments: [tpu], bare: null }] };
  reg['Face 2W'] = reg['Face 1W'];
  const rows = [['Case 1W', 4], ['Case 2W', 1], ['Drawer 1W', 4], ['Drawer 2W', 1], ['Face 1W', 4], ['Face 2W', 1], ['QL', 10], ['Foot', 8]].map(([name, qty]) => ({ section: 'S', name, qty }));
  return filamentFlow(rows, { regionsOf: (r) => reg[r.name] || [{ zone: '', filaments: [black], bare: null }], filaments: [black, orange, silver, petg, tpu], table });
}
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

for (const [name, make, width] of [['the stock 185 kit, colours off', () => filamentFlow(kitRows('185-tabletop-3w2h')), 1084], ['the 20-filament stress case', stress, 1076], ['the stress case on a narrow pane', stress, 600]]) {
  test(`${name}: width is grams or marked floored; nothing overlaps; every group's grams said`, () => {
    const flow = make();
    const g = layoutTopDown(flow, { width, measure });
    assert.ok(g.scale > 0 && Number.isFinite(g.height));
    // rows: one per part, in group order, never overlapping, each a full tap target
    assert.equal(g.rows.length, flow.parts.length);
    for (let i = 1; i < g.rows.length; i++) assert.ok(g.rows[i].y >= g.rows[i - 1].y + ROW - 1e-9, 'rows stack without overlap');
    assert.deepEqual(g.rows.map((r) => r.part), flow.groups.flatMap((gr) => gr.parts));
    // bands: a drawn band's end is exactly its grams at the scale; anything under the floor is a marked line
    for (const b of g.bands) {
      const grams = b.kind === 'trunk' ? flow.groups[b.group].grams : flow.parts[b.part].grams;
      const want = grams * g.scale;
      if (b.floored) { assert.ok(want < MIN_W, `floored only under the floor (${want})`); assert.ok(b.d && !b.pts, 'a floored band is a line, never a filled band'); continue; }
      assert.ok(want >= MIN_W - 1e-9);
      const n = b.pts.length / 2;
      const end = Math.abs(b.pts[n][1] - b.pts[n - 1][1]);
      assert.ok(Math.abs(end - want) < 1e-6, `${b.kind} ${b.group}/${b.part}: end ${end} vs ${want}`);
    }
    // no branch wider than its row, so branches never overlap where they meet their tiles
    for (const b of g.bands.filter((x) => x.kind === 'branch' && x.pts)) {
      const n = b.pts.length / 2;
      assert.ok(Math.abs(b.pts[n][1] - b.pts[n - 1][1]) <= ROW - 4 + 1e-6, `branch ${b.part} fits its row`);
    }
    // no trunk wider than three quarters of its own rows
    for (const b of g.bands.filter((x) => x.kind === 'trunk' && x.pts)) {
      const n = b.pts.length / 2;
      assert.ok(Math.abs(b.pts[n][1] - b.pts[n - 1][1]) <= 0.75 * flow.groups[b.group].parts.length * ROW + 1e-6);
    }
    // spool blocks stack apart; labels clear the blocks, the column and each other
    for (let i = 1; i < g.spools.length; i++) assert.ok(g.spools[i].y >= g.spools[i - 1].y + g.spools[i - 1].h, 'spool blocks do not overlap');
    for (const p of g.pills) {
      for (const s of g.spools) assert.ok(!overlap(p, s), 'a label clear of the spools');
      assert.ok(p.x + p.w <= g.partsX, 'a label clear of the parts column');
      for (const q of g.pills) if (q !== p) assert.ok(!overlap(p, q), 'labels apart');
    }
    // every group that weighs something is labelled on the drawing or listed on the rail, never dropped
    const said = new Set([...g.pills.map((p) => p.group), ...g.rail.map((r) => r.group)]);
    flow.groups.forEach((gr, gi) => { if (gr.grams > 0 && gr.ids.length) assert.ok(said.has(gi), `group ${gi} said`); });
    // the strands leave their own spool's edge, and every spool a group needs is there
    for (const gr of flow.groups) for (const id of gr.ids) assert.ok(g.spools.some((s) => s.id === id));
  });
}

test('the 20-filament case: each spool sits level with what it feeds, so strands stay short', () => {
  const flow = stress();
  const g = layoutTopDown(flow, { width: 1076, measure });
  const off = g.spools.map((s) => {
    const gi = flow.groups.findIndex((gr) => gr.ids.length === 1 && gr.ids[0] === s.id);
    return gi < 0 ? 0 : Math.abs(s.exit[1] - g.groupY[gi]);
  });
  assert.ok(Math.max(...off) < 4 * ROW, `the furthest spool is ${Math.round(Math.max(...off))} px from its group`);
  /* the heavy filament also joins a faceplate group; weighed by grams its spool stays beside its own 10.9 kg (a plain mean of
     the two groups put it 60 px off, between them) */
  const heavy = flow.filaments[0], own = flow.groups.findIndex((gr) => gr.ids.length === 1 && gr.ids[0] === heavy.id);
  assert.ok(flow.groups.some((gr) => gr.multi && gr.ids.includes(heavy.id)), 'the case has the heavy filament in a multi-colour group too');
  assert.ok(Math.abs(g.spools.find((s) => s.id === heavy.id).exit[1] - g.groupY[own]) < ROW / 2);
});

test('a ribbon starts at w0 and ends at w1, its cross-sections vertical', () => {
  const pts = ribbon([0, 0], [100, 60], 1.2, 30);
  const n = pts.length / 2;
  assert.ok(Math.abs((pts[2 * n - 1][1] - pts[0][1]) - 1.2) < 1e-9, 'the strand');
  assert.ok(Math.abs((pts[n][1] - pts[n - 1][1]) - 30) < 1e-9, 'the grams');
  for (let i = 0; i < n; i++) assert.equal(pts[i][0], pts[2 * n - 1 - i][0], 'top and bottom share their x');
});

test('the drawing escapes every name and refuses a colour that is not #rrggbb (palettes travel in shared links)', async () => {
  const { flowSvg, displayHex } = await import('../js/workspaces/parts-flow.js');
  const evil = { name: 'Evil <script>"x"</script>', hex: '"/><script>alert(1)</script>', url: null, material: 'PLA' };
  const ok = { name: 'Black & Co', hex: '#111111', url: null, material: 'PLA' };
  const table = { 'Case <b>': [100, 100, null], Face: [20, 20, null] };
  const regions = { 'Case <b>': [{ zone: '', filaments: [evil], bare: null }], Face: [{ zone: '', filaments: [ok], bare: null }, { zone: 'face', filaments: [evil], bare: null }] };
  const flow = filamentFlow([{ section: 'S', name: 'Case <b>', qty: 2 }, { section: 'S', name: 'Face', qty: 1 }], { regionsOf: (r) => regions[r.name], filaments: [evil, ok], table });
  const geom = layoutTopDown(flow, { width: 900, measure });
  const svg = flowSvg({ flow, geom, labelOf: (fl) => fl.name, nameOf: (p) => p.name, thumbOf: () => 'img/a"b.png', mode: 'dark' });
  assert.ok(!svg.includes('<script') && !svg.includes('<b>'), 'no markup from a name or a colour');
  assert.ok(svg.includes('Evil &lt;script&gt;&quot;x&quot;') && svg.includes('Black &amp; Co') && svg.includes('img/a&quot;b.png'));
  assert.equal(displayHex('"/><x>', 'light'), '#888888');
  assert.equal(displayHex('#123456', 'light'), '#123456', 'an ordinary colour is drawn as picked');
  assert.notEqual(displayHex('#0a0a0a', 'dark'), '#0a0a0a', 'a black filament stands off the dark pane');
  assert.notEqual(displayHex('#fafafa', 'light'), '#fafafa', 'a white one off the light pane');
});

test('every part is one tile carrying its name, quantity and grams (the name is not drawn, it is the tile\'s label: Joey 2026-12-07)', async () => {
  const { flowSvg } = await import('../js/workspaces/parts-flow.js');
  const flow = filamentFlow(kitRows('185-tabletop-3w2h'));
  const geom = layoutTopDown(flow, { width: 1000, measure });
  const svg = flowSvg({ flow, geom, labelOf: (fl) => fl.name, nameOf: (p) => p.name, thumbOf: () => null });
  const tiles = [...svg.matchAll(/<g class="pf-tile" data-part="(\d+)" tabindex="0" role="button" aria-label="([^"]*)">/g)];
  assert.equal(tiles.length, flow.parts.length);
  assert.deepEqual(tiles.map((t) => +t[1]).sort((a, b) => a - b), flow.parts.map((_, i) => i));
  for (const [, i, label] of tiles) {
    const p = flow.parts[+i];
    assert.ok(label.startsWith(`${p.name} ×${p.qty}: `), label);
    assert.ok(p.qty > 1 ? label.endsWith(`for all ${p.qty}`) : !label.includes('for all'), `one part reads plain grams: ${label}`);
  }
  assert.ok(!/class="pf-name"/.test(svg), 'no name text in the picture');
});

test('branches leave a node side by side, filling exactly their widths', () => {
  const c = spread(100, [10, 4, 6]);
  assert.deepEqual(c, [95, 102, 107]);
});

/* THE 3D FLOW'S FLOOR (layoutFloor, millimetres; Joey 2026-12-07: "those are way too small", "the filament ... could be
   closer"): the same promises as the flat views, on real sizes */
import { layoutFloor, FLOOR, chipNames, RISE, riser } from '../js/workspaces/flow-layout.js';
for (const [name, make] of [['the stock kit, colours off', () => filamentFlow(kitRows('185-tabletop-3w2h'))], ['the four-filament multi-colour build', () => stress4()], ['the 20-filament stress case', () => stress()]]) {
  test(`floor, ${name}: rows as deep as their parts, width is grams or floored, towers apart and true to the spool counts`, () => {
    const flow = make();
    const sizes = flow.parts.map((p, i) => ({ w: 60 + (i % 5) * 30, d: i % 4 ? 90 : 30 }));
    const g = layoutFloor(flow, sizes);
    assert.deepEqual(g.parts.map((p) => p.part), flow.groups.flatMap((gr) => gr.parts));
    for (const p of g.parts) assert.ok(p.slot >= Math.max(sizes[p.part].d, FLOOR.MIN_SLOT) + FLOOR.GAP - 1e-9, 'a row is at least its part (or the minimum row) plus the gap');
    // two lanes (design review #3): within a lane rows never overlap; a second-lane branch passes the first lane through a gap
    // as wide as it, clear of every first-lane part of its group
    for (const lane of [0, 1]) {
      const ls = g.parts.filter((p) => p.lane === lane).sort((a, b) => a.z - b.z);
      for (let i = 1; i < ls.length; i++) assert.ok(ls[i].z >= ls[i - 1].z + ls[i - 1].slot - 1e-9, `lane ${lane}: rows never overlap`);
    }
    for (const b of g.parts.filter((p) => p.lane === 1)) {
      const w = Math.max(FLOOR.MIN_W, flow.parts[b.part].grams * g.scale);
      assert.ok(b.pass >= w + 2 * FLOOR.PASS_MARGIN - 1e-9, 'the gap holds the branch and its margins');
      for (const a of g.parts.filter((p) => p.lane === 0 && p.group === b.group)) {
        const a0 = a.cz - a.d / 2, a1 = a.cz + a.d / 2, b0 = b.cz - w / 2, b1 = b.cz + w / 2;
        assert.ok(b1 <= a0 + 1e-9 || b0 >= a1 - 1e-9, 'a second-lane branch never runs under a first-lane part');
      }
      assert.ok(b.x > Math.max(...g.parts.filter((p) => p.lane === 0 && p.group === b.group).map((p) => p.w)), 'the second lane beyond the first');
    }
    assert.ok(g.parts.filter((p) => p.lane === 0).every((p) => p.x === 0));
    for (const b of g.bands) {
      const grams = b.kind === 'trunk' ? flow.groups[b.group].grams : flow.parts[b.part].grams, want = grams * g.scale;
      if (b.floored) { assert.ok(want < FLOOR.MIN_W && b.ab && !b.pts); continue; }
      const n = b.pts.length / 2, end = Math.abs(b.pts[n][1] - b.pts[n - 1][1]);
      assert.ok(Math.abs(end - want) < 1e-6, `${b.kind}: ${end} vs ${want}`);
      if (b.kind === 'branch') assert.ok(end <= 0.8 * g.parts.find((p) => p.part === b.part).slot + 1e-6, 'a branch fits its row');
    }
    for (let i = 1; i < g.towers.length; i++) assert.ok(g.towers[i].z >= g.towers[i - 1].z + g.towers[i - 1].h, 'towers never overlap');
    for (const t of g.towers) {
      const fl = flow.filaments.find((x) => x.id === t.id);
      assert.equal(t.stacks.reduce((n, s) => n + s.n, 0), Math.max(fl.spools, fl.recommended), 'one spool per kg plus the recommended extra');
      assert.ok(t.stacks.every((s) => s.n <= FLOOR.PER_TOWER));
      assert.ok(t.exit[0] < g.nodeX && g.nodeX < 0, 'spools, then the split, then the parts at x = 0');
    }
    flow.groups.forEach((gr, gi) => { if (gr.ids.length) assert.ok(g.nodes[gi], `group ${gi} has its node`); });
  });
}
test('spool chips: material and colour word; the brand only where two would read alike; colours off, the material', () => {
  const f = (id, name, material) => ({ id, name, material });
  assert.deepEqual(chipNames([f('a', 'Elegoo PLA Black', 'PLA'), f('b', 'Polymaker PolyFlex TPU95 Black', 'TPU'), f('c', 'Printed Solid Mystery Orange', 'PLA'), f('d', 'Bambu PLA Black', 'PLA'), f('PLA', 'PLA', 'PLA'), { id: 'no-pick', noPick: true }]),
    ['PLA · Black (Elegoo)', 'TPU · Black', 'PLA · Mystery Orange', 'PLA · Black (Bambu)', 'PLA', 'Not picked']);
});
test('floor: a part\'s share of its trunk starts at the trunk and meets its branch at the split, as wide as the part\'s grams', () => {
  const flow = stress4();
  const g = layoutFloor(flow, flow.parts.map(() => ({ w: 120, d: 90 })));
  for (const b of g.bands.filter((x) => x.kind === 'branch')) {
    assert.ok(b.share, 'every branch has its share');
    if (b.floored) { assert.ok(b.share.ab && b.share.w === FLOOR.MIN_W); continue; }
    const n = b.share.pts.length / 2, end = Math.abs(b.share.pts[n][1] - b.share.pts[n - 1][1]);
    assert.ok(Math.abs(end - flow.parts[b.part].grams * g.scale) < 1e-6, 'its width is the part\'s grams');
    assert.ok(Math.abs(b.share.pts[n - 1][0] - g.nodeX) < 1e-6 && Math.abs(b.pts[0][0] - g.nodeX) < 1e-6, 'it ends where the branch begins');
  }
});

/* A BIG GROUP (2026-12-07, the stress test's 114-part build; Joey: "yikes"): more than BUS_MIN parts take a bus down the
   side of their section bays. The bus is as wide as the grams still to deliver, each branch a level band off its edge; the
   bays hold their section's parts in the list's order, never overlap, and the stock kit keeps its fan. */
function bigFlow(n = 30) {
  const secs = ['Drawers', 'Cases & Extenders', 'Faceplates & Handles'];
  const parts = Array.from({ length: n }, (_, i) => ({ key: `k${i}`, name: `P${i}`, section: secs[(i * 7) % 3], qty: 1 + (i % 3), grams: 20 + ((i * 37) % 300), unpriced: false, ids: ['a'], body: { a: 20 + ((i * 37) % 300) } }));
  const grams = parts.reduce((s, p) => s + p.grams, 0);
  return { filaments: [{ id: 'a', hex: '#222222', grams, spools: Math.ceil(grams / 1000), recommended: Math.ceil(grams / 1000), small: false }], parts,
    groups: [{ key: '["a"]', ids: ['a'], multi: false, parts: parts.map((_, i) => i), grams }] };
}
test('floor, a big group: section bays in list order, apart, each around its own parts', () => {
  const flow = bigFlow(), g = layoutFloor(flow, flow.parts.map((_, i) => ({ w: 80 + (i % 4) * 40, d: 60 + (i % 3) * 30 })));
  assert.deepEqual(g.bays.map((b) => b.section), ['Drawers', 'Cases & Extenders', 'Faceplates & Handles'], 'one bay a section, in first-seen order');
  assert.equal(g.bays.reduce((n, b) => n + b.parts.length, 0), flow.parts.length);
  for (let i = 1; i < g.bays.length; i++) assert.ok(g.bays[i].z0 >= g.bays[i - 1].z1, 'bays never overlap');
  for (const b of g.bays) {
    for (const pi of b.parts) { const s = g.parts.find((p) => p.part === pi); assert.equal(flow.parts[pi].section, b.section); assert.ok(s.z >= b.z0 + FLOOR.BAY_HEAD - 1e-9 && s.z + s.slot <= b.z1 + 1e-9, 'a part inside its bay, below its label strip'); }
    assert.equal(b.grams, b.parts.reduce((n, pi) => n + flow.parts[pi].grams, 0));
    assert.equal(b.types, b.parts.length);
  }
});
const spanOf = (pts, k) => { const v = pts.map((p) => p[k]); return Math.max(...v) - Math.min(...v); };
const boxOf = (pts) => ({ x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])) });
const rowGrams = (flow, row) => row.parts.reduce((n, pi) => n + flow.parts[pi].grams, 0);
/* the bus of a side-fed group: its segments up from the join (nearest row first) and down from it, each as wide as what its
   side still has to deliver; returns the rows above and below */
function checkBus(flow, g) {
  const node = g.nodes.find((n) => n && n.join), above = g.rows.filter((r) => r.z + r.w <= node.z), below = g.rows.filter((r) => r.z >= node.z);
  assert.equal(above.length + below.length, g.rows.length, 'every row is above or below the join');
  const up = g.bands.filter((b) => b.bus && !b.row && !b.join && b.up), down = g.bands.filter((b) => b.bus && !b.row && !b.join && !b.up);
  assert.equal(up.length, above.length); assert.equal(down.length, below.length);
  const side = (segs, list) => { let left = list.reduce((n, r) => n + rowGrams(flow, r), 0); segs.forEach((seg, k) => {
    const want = left * g.scale;
    assert.equal(!!seg.floored, want < FLOOR.MIN_W, `floored exactly when under the floor (${k})`);
    if (!seg.floored) assert.ok(Math.abs(spanOf(seg.pts, 0) - want) < 1e-6, `bus ${k}: ${spanOf(seg.pts, 0)} vs ${want}`);
    left -= rowGrams(flow, list[k]);
  }); };
  side(up, above.slice().reverse()); side(down, below);
  return { node, above, below };
}
test('floor, a big group: rows across the floor, fed from the side at the middle; the bus runs both ways as wide as each side still delivers; drops as wide as their part', () => {
  const flow = bigFlow(), g = layoutFloor(flow, flow.parts.map((_, i) => ({ w: 150 + (i % 4) * 90, d: 80 + (i % 3) * 30 })));
  assert.ok(g.rows.length < flow.parts.length / 2, `rows hold several parts (${g.rows.length} rows for ${flow.parts.length})`);
  for (const row of g.rows) {
    const ps = row.parts.map((pi) => g.parts.find((p) => p.part === pi)).sort((a, b) => a.x - b.x);
    assert.ok(ps.length === 1 || ps[ps.length - 1].x + ps[ps.length - 1].w <= FLOOR.ROW_MAX + 1e-9, 'a row no wider than ROW_MAX');
    for (let i = 1; i < ps.length; i++) assert.ok(ps[i].x >= ps[i - 1].x + ps[i - 1].w + FLOOR.COL_GAP - 1e-9, 'parts in a row never overlap');
    for (const p of ps) assert.ok(p.z >= row.z + row.w, 'the parts of a row stand below its band');
    let rl = rowGrams(flow, row);
    g.bands.filter((b) => b.row && b.pts && boxOf(b.pts).z0 === row.z).forEach((rs, j) => { assert.ok(Math.abs(spanOf(rs.pts, 1) - Math.max(FLOOR.MIN_W, rl * g.scale)) < 1e-6, `row segment ${j}`); rl -= flow.parts[row.parts[j]].grams; });
  }
  for (let i = 1; i < g.rows.length; i++) assert.ok(g.rows[i].z >= g.rows[i - 1].top + g.rows[i - 1].d, 'rows never overlap');
  const { node, above, below } = checkBus(flow, g);
  assert.ok(above.length && below.length, 'the join has rows on both sides');
  const top = g.rows[0].z, bottom = g.rows[g.rows.length - 1].top + g.rows[g.rows.length - 1].d;
  assert.ok(Math.abs(node.z - (top + bottom) / 2) < (bottom - top) / 4, 'near the middle of the rows');
  assert.ok(!g.bays.some((b) => node.z > b.z0 && node.z < b.z1), 'between two bays, on open floor');
  for (const b of g.bands.filter((x) => x.kind === 'branch')) {
    const slot = g.parts.find((p) => p.part === b.part), bx = boxOf(b.floored ? b.dashes.flat() : b.pts);
    assert.ok(Math.abs(bx.z1 - slot.z) < 1e-6, 'a drop ends at its part');
    assert.ok(Math.abs((bx.x0 + bx.x1) / 2 - (slot.x + slot.w / 2)) < 1e-6, 'centred on its part');
    if (!b.floored) assert.ok(Math.abs(bx.x1 - bx.x0 - flow.parts[b.part].grams * g.scale) < 1e-6, 'as wide as its grams');
    assert.ok(Math.abs(slot.cz - slot.d / 2 - slot.z) < 1e-6, 'the part stands against its drop (Sol 01a25368)');
    assert.ok(b.share && b.share.list.length === 4, 'its strand: from the spools, round the join, along the bus, along its row');
    const down = boxOf(b.share.list[2]);
    assert.ok(down.x0 >= FLOOR.BUS_R - node.tw - 1e-6 && down.x1 <= FLOOR.BUS_R + 1e-6, 'its strand stays inside the bus');
    for (const o of g.parts) if (o.part !== b.part) assert.ok(bx.x1 <= o.x + 1e-9 || bx.x0 >= o.x + o.w - 1e-9 || bx.z1 <= o.z + 1e-9 || bx.z0 >= o.z + o.slot - 1e-9, 'a drop never crosses another part');
  }
});
test('floor, the spools of a big group stand at its side, centred on its join, two towers wide', () => {
  const flow = bigFlow();
  flow.filaments[0].spools = flow.filaments[0].recommended = 21;   // six towers of four
  const g = layoutFloor(flow, flow.parts.map((_, i) => ({ w: 150 + (i % 4) * 90, d: 80 + (i % 3) * 30 })));
  const t = g.towers.find((x) => x.id === 'a'), node = g.nodes.find((n) => n && n.join);
  assert.equal(t.stacks.length, 6);
  assert.equal(new Set(t.stacks.map((st) => st.x)).size, 2, 'two towers wide');
  assert.equal(t.stacks.reduce((n, st) => n + st.n, 0), 21);
  const zs = t.stacks.map((st) => st.z);
  assert.ok(Math.abs((Math.min(...zs) + Math.max(...zs)) / 2 - node.z) < 1e-6, 'centred on the join, as the other colours on their parts');
  const blockRight = Math.max(...t.stacks.map((st) => st.x)) + FLOOR.SPOOL_D / 2;
  assert.ok(Math.abs(FLOOR.BUS_R - node.tw - FLOOR.BLOCK_X - blockRight) < 1e-6, 'just left of the bus');
  assert.equal(g.bands.filter((b) => b.elbow || b.lead).length, 0, 'no corner at the top');
  assert.equal(g.bands.filter((b) => b.join).length, 2, 'a turn up and a turn down');
  for (const p of g.parts) for (const st of t.stacks) assert.ok(st.x + FLOOR.SPOOL_D / 2 <= p.x + 1e-9, 'no spool on a part');
});
test('floor: a far-column spool never stands in the spool block of a big group, even for a group laid out before it', () => {
  const flow = bigFlow();
  flow.filaments[0].spools = flow.filaments[0].recommended = 21;
  flow.filaments.push({ id: 'b', hex: '#ff6a1a', grams: 50, spools: 1, recommended: 1, small: true });
  flow.parts.push({ key: 'kb', name: 'B', section: 'Hardware', qty: 2, grams: 50, unpriced: false, ids: ['b'], body: { b: 50 } });
  flow.groups.unshift({ key: '["b"]', ids: ['b'], multi: false, parts: [flow.parts.length - 1], grams: 50 });
  const g = layoutFloor(flow, flow.parts.map(() => ({ w: 120, d: 90 })));
  const boxes = (t) => t.stacks.map((st) => ({ x0: st.x - FLOOR.SPOOL_D / 2, x1: st.x + FLOOR.SPOOL_D / 2, z0: st.z - FLOOR.SPOOL_D / 2, z1: st.z + FLOOR.SPOOL_D / 2 }));
  const head = g.towers.find((t) => t.head != null);
  for (const other of g.towers.filter((t) => t !== head)) for (const a of boxes(head)) for (const b of boxes(other)) assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, 'spools never overlap');
});
/* a filament feeding two big groups (Joey, 2026-12-08: "fix the filament feeding two big groups"): its spools stand at the
   first group's side, so its strand to the second, metres down, used to be one long slant. It is routed: level out of the
   spool, a rounded corner, straight down its own lane of the corridor, a corner, level into the join. A short drop keeps its S */
test('floor: a strand to a second big group runs level, straight down its own lane, and level into the join; a short one keeps its S', () => {
  const flow = bigFlow(40);
  flow.filaments.push({ id: 'b', hex: '#00a37a', grams: 400, spools: 1, recommended: 1, small: false });
  const second = Array.from({ length: 25 }, (_, i) => ({ key: `m${i}`, name: `M${i}`, section: 'Faceplates & Handles', qty: 1, grams: 30, unpriced: false, ids: ['a', 'b'], body: { a: 15, b: 15 } }));
  const m0 = flow.parts.length; flow.parts.push(...second);
  flow.groups.push({ key: '["a","b"]', ids: ['a', 'b'], multi: true, parts: second.map((_, i) => m0 + i), grams: 750 });
  const g = layoutFloor(flow, flow.parts.map((_, i) => ({ w: 150 + (i % 4) * 90, d: 80 + (i % 3) * 30 })));
  const hair = g.hairs.find((h) => h.group === 1 && h.id === 'a');
  const [A, B] = hair.ab;
  assert.ok(Math.abs(B[1] - A[1]) > 3 * (B[0] - A[0]), `the case is a long drop (${Math.round(B[1] - A[1])} down, ${Math.round(B[0] - A[0])} across)`);
  assert.ok(hair.lane > A[0] && hair.lane < B[0], 'its lane lies between the spool and the join');
  const R = RISE.R, lo = Math.min(A[1], B[1]) + R + 1, hi = Math.max(A[1], B[1]) - R - 1;
  // cut the outline with level lines between the corners: each crosses it exactly at the lane's two edges
  const cuts = (z) => { const xs = []; hair.pts.forEach((p, i) => { const q = hair.pts[(i + 1) % hair.pts.length]; if ((p[1] - z) * (q[1] - z) < 0) xs.push(p[0] + ((z - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); }); return xs.sort((u, v) => u - v); };
  for (const t of [0.1, 0.5, 0.9]) {
    const xs = cuts(lo + t * (hi - lo));
    assert.equal(xs.length, 2, 'one strand at every depth between the corners');
    assert.ok(Math.abs(xs[0] - (hair.lane - 2.5)) < 1e-6 && Math.abs(xs[1] - (hair.lane + 2.5)) < 1e-6, `vertical in its lane (${xs.map((x) => x.toFixed(1))} vs ${hair.lane})`);
  }
  // its two ends are level: every point within a corner's reach of an end sits within the corners' box, never slanting past
  for (const p of hair.pts) assert.ok(p[0] >= A[0] - 1e-6 && p[0] <= B[0] + 1e-6, 'never outside the spool-to-join span');
  for (const p of hair.pts.filter((q) => Math.abs(q[1] - A[1]) <= 2.5 + 1e-6 && q[0] < hair.lane - R)) assert.ok(Math.abs(p[1] - A[1]) <= 2.5 + 1e-6, 'level out of the spool');
  // the other filament's strand to the same join is short and keeps its gentle S (no lane)
  const near = g.hairs.find((h) => h.group === 1 && h.id === 'b');
  assert.equal(near.lane, undefined, 'a short drop is not routed');
  // two routed strands never share a lane
  const r1 = riser([0, 0], [300, 3000], 0), r2 = riser([0, 0], [300, 3000], 1);
  assert.ok(Math.abs(r1.x - r2.x) >= RISE.STEP - 1e-9, 'lanes step apart');
  // a strand up the floor turns the other way, still level at both ends and vertical between (s = -1)
  const up = riser([0, 3000], [300, 0], 0), zs = up.pts.map((p) => p[1]);
  assert.ok(Math.min(...zs) >= -2.5 - 1e-6 && Math.max(...zs) <= 3000 + 2.5 + 1e-6, 'an upward strand stays within its span');
  assert.ok(up.pts.filter((p) => p[1] > 1000 && p[1] < 2000).length === 0 && up.pts.some((p) => Math.abs(p[0] - up.x) <= 2.5 + 1e-6), 'straight in its lane');
  // a narrow corridor holds as many lanes as fit; the next strand gets none (it keeps its S), never a shared lane
  const lanes = []; for (let k = 0; ; k++) { const r = riser([0, 0], [250, 3000], k); if (!r) break; lanes.push(r.x); }
  assert.ok(lanes.length >= 2 && new Set(lanes).size === lanes.length, `distinct lanes until the corridor is full (${lanes.length})`);
  for (const x of lanes) assert.ok(x >= RISE.R && x <= 250 - RISE.R, 'every lane clear of both corners');
  // a corner flush with the spool leaves no repeated point to pinch the outline
  const flush = riser([0, 0], [RISE.X + RISE.R, 3000], 0);
  for (let i = 1; i < flush.pts.length; i++) assert.ok(Math.hypot(flush.pts[i][0] - flush.pts[i - 1][0], flush.pts[i][1] - flush.pts[i - 1][1]) > 1e-9, 'no repeated outline point');
});
test('floor: the stock kit keeps its fan (no bus, no bays), colours off too', () => {
  const flow = filamentFlow(kitRows('185-tabletop-3w2h'));
  const g = layoutFloor(flow, flow.parts.map(() => ({ w: 100, d: 80 })));
  assert.equal(g.bays.length, 0);
  assert.equal(g.bands.filter((b) => b.bus).length, 0);
});
test('floor, a big group of one section is one bay; a band under the floor is dashed, never a solid claim (Sol 01a25338)', () => {
  const flow = bigFlow(26);
  for (const p of flow.parts) p.section = 'Drawers';
  flow.parts.forEach((p, i) => { p.grams = i ? 30 : 6000; p.body.a = p.grams; }); flow.groups[0].grams = flow.parts.reduce((n, p) => n + p.grams, 0);
  // parts as wide as a row, so each row holds one and each side of the bus steps down part by part
  const g = layoutFloor(flow, flow.parts.map(() => ({ w: 1200, d: 80 })));
  assert.equal(g.rows.length, 26);
  assert.equal(g.bays.length, 1);
  assert.equal(g.bays[0].parts.length, 26);
  checkBus(flow, g);   // floored exactly when under the floor, both ways
  assert.ok(g.bands.some((b) => b.bus && b.floored), 'the case does reach the floor');
  for (const b of g.bands.filter((x) => x.row)) assert.ok(b.floored ? b.dashes.length && !b.pts : b.pts && !b.dashes, 'row bands too');
});
test('floor: a join whose rows above are under the floor keeps its two turns apart (Terra 01a25389)', () => {
  const flow = bigFlow(26);
  for (const p of flow.parts) p.section = 'Drawers';
  // the rows above the middle almost weightless, the rest heavy: the up turn is floored and must not overlap the down turn
  flow.parts.forEach((p, i) => { p.grams = i < 13 ? 1 : 400; p.body.a = p.grams; }); flow.groups[0].grams = flow.parts.reduce((n, p) => n + p.grams, 0);
  const g = layoutFloor(flow, flow.parts.map(() => ({ w: 1200, d: 80 })));
  const up = g.bands.find((b) => b.join === 'up'), down = g.bands.find((b) => b.join === 'down');
  const zMax = Math.max(...(up.pts || up.dashes.flat()).map((p) => p[1])), zMin = Math.min(...(down.pts || down.dashes.flat()).map((p) => p[1]));
  assert.ok(zMax <= zMin + 1e-6, `the turns do not overlap (${zMax} vs ${zMin})`);
});
