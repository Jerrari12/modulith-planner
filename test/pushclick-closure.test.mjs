/* PUSH-CLICK, released 2026-12-18.
 *
 * The third drawer closure, `soon` since the planner was written. It is NOT a printed mechanism: a
 * BOUGHT push-to-open latch (sold as PR-001, and as PR-002 - the maker's drawing covers both) held
 * by three printed pieces. The case's back-wall hole takes the latch as it is: measured 2026-12-18
 * and recorded in the vault (measurements.md), the hole's 8.00 mm channel and 7.20 mm aperture pass
 * the latch's 7.9 x 6.9 body free the whole way.
 *
 * ⚠ WHICH PIECE GOES WHERE was got wrong first time, and the geometry did not catch it: both flat
 * plates are 19.82 x 20.00, so BOTH fit the magnet-insert pocket, and "it fits" was read as "it
 * goes there". Joey's assembly of the real parts (2026-12-18) settled it - the RETAINER is the one
 * in the case's back-wall pocket, holding the latch; the CARRIER clips to the drawer back and
 * carries the striker. The stage cases at the bottom of this file pin that round the right way.
 *
 * What this file holds:
 *   - the BOM bills one printed set and one bought latch PER OPTED-IN DRAWER (not a facing pair,
 *     unlike the magnet clip beside it, which bills 2);
 *   - the printed set is `unreleased` until its listing exists, so its row carries no link;
 *   - ⚠ `noWall` IS ENFORCED ON DECODE. The latch runs out through the case's back hole and stands
 *     proud behind the case, so a wall build cannot take it. The two pickers grey the option out,
 *     but THIS is the gate: mount is fixed for the life of the page, so a mount change reloads and
 *     comes back through sanitizeBuild, and a share link planned on a tabletop and reopened as a
 *     wall build must drop the closure rather than bill hardware that cannot be fitted.
 *   - the magnet closure beside it is unchanged (the BOM edit touched its loop).
 *
 * Plain node, no jsdom: the deploy's unit job has no node_modules.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { computeBom, bomRows } from '../js/rules/bom.js';
import { sanitizeBuild } from '../js/rules/schema.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
const GEN2 = vm.runInContext('GEN2', ctx);

const PRINTED = 'GEN2 Push-Click Hardware';
const LATCH = 'PR-001 push-to-open latch';

/* two 1W decor drawers side by side, both opted in unless told otherwise */
const build = (extra = {}, closure = 'pushclick') => {
  const b = {
    mount: 'tabletop', length: 185, gridH: 2, gridW: 2, nextId: 50,
    placed: [
      { id: 1, x: 0, y: 2, w: 1, hh: 2, fill: 'decor', shelves: 0, closure },
      { id: 2, x: 1, y: 2, w: 1, hh: 2, fill: 'decor', shelves: 0, closure },
    ],
    ...extra,
  };
  sanitizeBuild(b, GEN2);
  return b;
};
// a stub that would give every part a link, so a row with none proves `unreleased`, not a missing map
const everyLink = (name) => ({ printables: 'https://example.invalid/' + encodeURIComponent(name) });
const rows = (b) => bomRows(computeBom(b, GEN2) || [], everyLink);
const row = (b, name) => rows(b).find((r) => r.name === name);

test('the closure is released: no longer `soon`, still `noWall`, and it has parts', () => {
  const pc = GEN2.closures.find((c) => c.id === 'pushclick');
  assert.ok(pc, 'the pushclick closure is still in the catalog');
  assert.equal(pc.soon, undefined, 'released: the `soon` flag is gone');
  assert.equal(pc.noWall, true, 'still noWall: the latch stands proud behind the case');
  assert.equal(pc.parts.length, 2, 'one printed set and one bought latch');
});

/* ⚠ THE LISTING TITLE, pinned (Joey, 2026-12-18: "it should be modulith"). `linkAs` is the string a
   Printables or Thangs page must be titled for this row's link to resolve once `unreleased` comes
   off, and it becomes a LINK_OVERRIDES key then. The ROW's own name stays in the planner's internal
   GEN2 scheme, which partName() strips to "Push-Click Hardware" for display - the same split every
   part released since the rebrand uses (the Chip Drawers are GEN2-named rows pointing at MODULITH
   pages). If this test fails because someone renamed the listing, rename the real page to match or
   the link silently falls back to a search. */
test('the printed set points at a MODULITH listing, while its row keeps the internal GEN2 name', () => {
  const printed = GEN2.closures.find((c) => c.id === 'pushclick').parts[0];
  assert.equal(printed.linkAs, 'MODULITH Push-Click Hardware', 'the marketplace title');
  assert.equal(printed.name(185), 'GEN2 Push-Click Hardware', 'the internal row name');
  assert.notEqual(printed.linkAs, 'GEN2 Hardware', 'not funnelled to the universal hardware pack, which will not carry these');
});

test('a tabletop build bills one printed set and one bought latch per opted-in drawer', () => {
  const b = build();
  assert.equal(b.placed.filter((u) => u.closure === 'pushclick').length, 2, 'both drawers kept the closure');
  assert.equal(row(b, PRINTED).qty, 2, 'one printed set per drawer, not a facing pair');
  assert.equal(row(b, LATCH).qty, 2, 'one bought latch per drawer');
});

test('only the drawers that opted in are billed', () => {
  const b = build();
  delete b.placed[1].closure;
  assert.equal(row(b, PRINTED).qty, 1);
  assert.equal(row(b, LATCH).qty, 1);
});

test('no push-click rows at all when no drawer chose it', () => {
  const b = build({}, 'none');
  assert.equal(row(b, PRINTED), undefined);
  assert.equal(row(b, LATCH), undefined);
});

test('RELEASED (2026-12-19): the printed set links its listing by the MODULITH title, and the latch is purchased', () => {
  /* Joey 2026-12-19: "make sure we have this as a live option in the current planner ... and links to each of the sites
     to download from". The row lost `unreleased`, so it links - through its linkAs, not its internal GEN2 name. */
  const b = build();
  const printed = row(b, PRINTED), latch = row(b, LATCH);
  assert.ok(!printed.unreleased, 'no longer flagged unreleased in js/catalog/data.js');
  assert.equal(printed.links && printed.links.printables, 'https://example.invalid/' + encodeURIComponent('MODULITH Push-Click Hardware'),
    'it links, and by its linkAs');
  // the real resolver lands on the real pages (LINK_OVERRIDES), never a search, on every store that has one
  const real = vm.runInContext('partLinks("MODULITH Push-Click Hardware")', ctx);
  const url = (id) => (real.stores.find((s) => s.id === id) || {}).url;
  assert.equal(url('printables'), 'https://www.printables.com/model/1966699-modulith-push-click-hardware');
  assert.equal(url('thangs'), 'https://thangs.com/designer/Jerrari/3d-model/MODULITH%20Push-Click%20Hardware-1684066');
  assert.equal(url('cults'), 'https://cults3d.com/en/3d-model/tool/modulith-push-click-hardware');
  for (const id of ['printables', 'thangs', 'cults']) assert.ok(real.stores.find((s) => s.id === id).exact, `${id}: an exact page, not a search`);
  // (MakerWorld has no Push-Click page: its row is the store's search, as for every part without one)
  // the bought latch: Joey's AliExpress page (non-affiliate), as the listings carry it
  const buy = vm.runInContext('HARDWARE_BUY', ctx)[LATCH];
  assert.ok(buy && buy.length === 1 && buy[0].url === 'https://www.aliexpress.us/item/3256809080524143.html', 'the latch has its buy link');
  assert.equal(latch.hardware, true, 'bought, not printed');
  assert.equal(latch.links, null, 'hardware rows never link to a model page');
  // the magnet clip beside it DOES link, so the nulls above are the flags, not a broken stub
  const mag = row(build({}, 'magnet'), 'GEN2 Magnet Clip');
  assert.ok(mag.links && mag.links.printables, 'the released closure part still links');
});

test('⚠ a WALL build drops the closure on decode, and bills nothing for it', () => {
  const b = build({ mount: 'wall' });
  assert.equal(b.mount, 'wall');
  assert.deepEqual(b.placed.map((u) => u.closure), [undefined, undefined],
    'sanitizeBuild refused a noWall closure onto a wall record');
  assert.equal(row(b, PRINTED), undefined, 'and nothing is billed');
  assert.equal(row(b, LATCH), undefined);
});

test('a wall build keeps MAGNETS: noWall is the flag, not the mount', () => {
  const b = build({ mount: 'wall' }, 'magnet');
  assert.deepEqual(b.placed.map((u) => u.closure), ['magnet', 'magnet']);
  assert.equal(row(b, 'GEN2 Magnet Clip').qty, 4, '2 per drawer, the facing pair, unchanged');
});

test('an under-table build keeps push-click: only `wall` is refused', () => {
  const b = build({ mount: 'under-table' });
  assert.deepEqual(b.placed.map((u) => u.closure), ['pushclick', 'pushclick']);
  assert.equal(row(b, LATCH).qty, 2);
});

test('the magnet closure is unchanged by the BOM edit beside it', () => {
  const b = build({}, 'magnet');
  assert.equal(row(b, 'GEN2 Magnet Clip').qty, 4);                  // 2 per drawer
  assert.equal(row(b, 'Magnets 10×2mm or 6×2mm').qty, 4);
  /* ⚠ ABSENT, not false. The old planner's closure rows carry no `unreleased` key and
     test/parity/bom-parity.test.mjs compares them deep-equal, so writing `unreleased: false` on
     every closure row broke parity on every magnet build (caught 2026-12-18, before commit). */
  assert.ok(!('unreleased' in row(b, 'GEN2 Magnet Clip')), 'no key at all on a released closure part');
});

/* ---- THE STAGE (js/generate.js) --------------------------------------------------------
   Until 2026-12-18 the manifest had no push-click branch at all, so a push-click drawer
   rendered exactly like a "None" one: billed, pickable, and invisible. These cases are what
   stop that regressing. The placement itself comes from Joey's Blender assembly of the three
   printed pieces plus the bought latch, exported to
   D:\Claude - Output\pushclick-assembly-2026-12-18\poses.json. */
const { generateManifest } = await import(pathToFileURL(join(root, 'js', 'generate.js')).href);
const stage = (b) => {
  const g = generateManifest(b);
  assert.deepEqual(g.errors || [], [], `stage errors: ${(g.errors || []).join(' ')}`);
  return g.manifest;
};
const nodes = (m, re) => m.instances.filter((i) => re.test(i.node));
/* A drawer's striker is ONE of two things: the single folded part, or - on the first push-click drawer,
   whose fold is demonstrated - the two fold halves, which share the striker's frame and so its position.
   FoldA stands for that drawer's striker in the counts and positions below. */
const strikers = (m) => nodes(m, /^PushClick_Striker(_FoldA)?$/);

test('stage: a push-click drawer places all three printed pieces, not none', () => {
  const m = stage(build());
  assert.equal(nodes(m, /^PushClick_Retainer$/).length, 2, 'one retainer per drawer, in the case');
  assert.equal(nodes(m, /^PushClick_Carrier$/).length, 2, 'one carrier per drawer, on the drawer');
  assert.equal(strikers(m).length, 2, 'one striker per drawer, on the drawer');
  assert.equal(nodes(m, /^MagnetClip/).length, 0, 'and nothing from the magnet closure');
});

test('stage: the FIRST push-click drawer carries the fold halves; every later one the single striker', () => {
  const m = stage(build());
  const a = nodes(m, /^PushClick_Striker_FoldA$/), b = nodes(m, /^PushClick_Striker_FoldB$/);
  assert.equal(a.length, 1, 'one demo drawer');
  assert.equal(b.length, 1);
  assert.deepEqual(a[0].pos, b[0].pos, 'the halves share one frame, so they sit at one position');
  assert.equal(a[0].rides, b[0].rides, 'on the same drawer');
  const single = nodes(m, /^PushClick_Striker$/);
  assert.equal(single.length, 1, 'the second drawer carries the single striker');
  assert.notEqual(single[0].rides, a[0].rides);
  // the halves stand exactly where a single striker would: same y and z, one column over
  assert.deepEqual(single[0].pos.slice(1), a[0].pos.slice(1));
});

test('stage: the carrier and striker RIDE the drawer; the retainer stays in the case', () => {
  const m = stage(build());
  for (const n of nodes(m, /^PushClick_(Carrier|Striker|Striker_FoldA|Striker_FoldB)$/)) {
    assert.ok(n.rides && /^drw/.test(n.rides), `${n.node} must ride its drawer, got ${n.rides}`);
  }
  for (const n of nodes(m, /^PushClick_Retainer$/)) {
    assert.ok(!n.rides, 'the retainer is fixed in the case, so it must not ride the drawer');
  }
});

test('stage: the striker reaches BACK from the carrier, toward the latch', () => {
  const m = stage(build());
  for (const s of strikers(m)) {
    const c = nodes(m, /^PushClick_Carrier$/).find((x) => x.rides === s.rides);
    assert.ok(c, `${s.node} has a carrier on its drawer`);
    assert.equal(s.pos[0], c.pos[0], 'same column as its carrier');
    // z runs negative toward the case back, so the striker's centre sits BEHIND the carrier's
    assert.ok(s.pos[2] < c.pos[2], `${s.node} z ${s.pos[2]} should be behind carrier z ${c.pos[2]}`);
  }
  const c = nodes(m, /^PushClick_Carrier$/)[0];
  const s = strikers(m)[0];
  assert.equal(s.pos[0], c.pos[0], 'same column as its carrier');
  // z runs negative toward the case back, so the striker's centre sits BEHIND the carrier's
  assert.ok(s.pos[2] < c.pos[2], `striker z ${s.pos[2]} should be behind carrier z ${c.pos[2]}`);
});

test('stage: the carrier faces the striker: NOT the magnet clip\'s yaw 180, which seats the striker 0.50 mm inside it', () => {
  /* Joey 2026-12-19, on a render: "you have the left clip facing the wrong way, need to rotate it 180 degrees". Measured on the
     GLBs (sampled striker surface tested against the carrier mesh, vault export-and-release.md A5): at yaw 180 the striker sits
     up to 0.50 mm inside the carrier, unturned it meets the channel walls flush (0.02). The magnet clip beside it keeps yaw 180. */
  for (const c of nodes(stage(build()), /^PushClick_Carrier$/)) {
    assert.ok(!c.yaw, `carrier ${c.id} must not be turned (yaw ${c.yaw})`);
  }
  const mag = nodes(stage(build({}, 'magnet')), /^MagnetClip_10x2mm$/).filter((c) => c.rides);
  assert.ok(mag.length && mag.every((c) => c.yaw === 180), 'the drawer-side magnet clip keeps its yaw 180');
});

test('stage: a magnet build is untouched by the push-click branch beside it', () => {
  const m = stage(build({}, 'magnet'));
  assert.equal(nodes(m, /^MagnetClip_10x2mm$/).length, 4, 'case-side + drawer-side, both drawers');
  assert.equal(nodes(m, /^PushClick_/).length, 0);
});

test('stage: a wall build bills and places NOTHING for push-click', () => {
  const m = stage(build({ mount: 'wall' }));
  assert.equal(nodes(m, /^PushClick_/).length, 0, 'noWall is enforced on decode, so nothing reaches the stage');
});

test('stage: the striker is centred on the LATCH, not on its carrier, at every height', () => {
  /* The latch sits in the case aperture, whose centre is 6.76 above the seat the two 20-tall plates
     share (aperture z 42.6, seat z 35.84 - vault measurements.md, the push-click fit check). The
     striker has to hit it. Its GLB is 9.75 tall with its origin at its bottom - pinned on the
     gen2-parts side by derive_pushclick.py's `want` guard. First written centred on the carrier,
     which left it 3.1 mm high; this is the case that would have caught it. */
  for (const hh of [2, 4]) {
    const b = {
      mount: 'tabletop', length: 185, gridH: hh, gridW: 1, nextId: 9,
      placed: [{ id: 1, x: 0, y: hh, w: 1, hh, fill: 'decor', shelves: 0, closure: 'pushclick' }],
    };
    sanitizeBuild(b, GEN2);
    const m = stage(b);
    const ret = nodes(m, /^PushClick_Retainer$/)[0], str = strikers(m)[0];
    const latch = ret.pos[1] + 6.76, centre = str.pos[1] + 9.75 / 2;
    assert.ok(Math.abs(centre - latch) < 0.2,
      `${hh / 2}H: striker centre ${centre.toFixed(2)} should sit on the latch centre ${latch.toFixed(2)}`);
  }
});

/* ---- THE FOLD STEP (2026-12-18, Joey: "animate folding the striker part as well, that might not be clear
   to new users, being sure to get the camera close and focused on the parts") ---------------------- */
const foldStep = (m) => m.steps.find((s) => /fold the striker/i.test(s.title));
// where every instance a step touches ends up, relative to its base: the sum of its enter `at` and move `by`
const netOf = (step) => {
  const net = {};
  const add = (id, v) => { const n = (net[id] ||= [0, 0, 0]); v.forEach((d, k) => { n[k] += d; }); };
  for (const ph of step.phases) {
    for (const e of ph.enter || []) add(e.id, e.at || [0, 0, 0]);
    for (const mv of ph.move || []) add(mv.id, mv.by);
  }
  return net;
};

test('fold step: it exists for a push-click build, and comes before the ordinary drawer step', () => {
  const m = stage(build());
  const f = foldStep(m);
  assert.ok(f, 'a push-click build has a fold step');
  const iFold = m.steps.indexOf(f), iDrawers = m.steps.findIndex((s) => s.title === 'Drawers');
  if (iDrawers !== -1) assert.ok(iFold < iDrawers, 'the fold is shown before the other drawers go in');
  assert.ok(!foldStep(stage(build({}, 'magnet'))), 'and a magnet build has none');
});

test('fold step: the far half ARRIVES flat and is turned home about the pinned hinge', () => {
  const f = foldStep(stage(build()));
  const enters = f.phases.flatMap((ph) => ph.enter || []);
  const b = enters.find((e) => /dsb/.test(e.id));
  assert.ok(b && b.hinge, 'FoldB enters held at a hinge pose');
  assert.equal(b.hinge.from, 180, 'held flat: 180 degrees from its folded rest');
  const turn = f.phases.flatMap((ph) => ph.hinge || []).find((h) => h.id === b.id);
  assert.ok(turn, 'a hinge phase turns it home');
  assert.equal(turn.from, 180);
  assert.deepEqual(turn.axis, [1, 0, 0], 'about X: the web runs across the striker');
  // derive_pushclick.py FOLD_PIVOT_YZ - the planner and the derive must agree
  assert.deepEqual(turn.pivot, [0, 4.87732, -5.15]);
  const a = enters.find((e) => /dsa/.test(e.id));
  assert.ok(a && !a.hinge, 'the near half never turns');
});

test('fold step: every part it moves ends where it started (the player\u2019s after-state rule)', () => {
  // the player computes prev/jump from base positions, so a step whose moves do not cancel leaves a
  // part in one place when played and another when jumped to
  const net = netOf(foldStep(stage(build())));
  assert.ok(Object.keys(net).length >= 4, 'the drawer, its carrier and both halves are all moved');
  for (const [id, v] of Object.entries(net)) {
    assert.ok(v.every((d) => Math.abs(d) < 1e-9), `${id} ends ${JSON.stringify(v)} from its base`);
  }
});

test('fold step: the demo drawer is NOT demonstrated a second time in the ordinary drawer step', () => {
  const m = stage(build());
  const demoDrw = nodes(m, /^PushClick_Striker_FoldA$/)[0].rides;
  const d = m.steps.find((s) => s.title === 'Drawers');
  if (!d) return;
  const touched = d.phases.flatMap((ph) => [...(ph.enter || []), ...(ph.move || []), ...(ph.fade || [])].map((x) => x.id));
  assert.ok(!touched.includes(demoDrw), `${demoDrw} is shown twice`);
});

/* ---- THE LATCH AND THE CYCLE (2026-12-19). Joey's photos, video and caliper of the real assembly settled the
   mechanism: the PR-001 goes through the case's back hole with its flange on the aperture's shoulder and its body
   standing proud behind the case; the carrier-to-retainer gap is 0 pushed fully in, 2.75 latched, 7.00 released.
   generate.js PC_LATCH carries the numbers and where each came from. ----------------------------------------- */
const oneUnit = (hh, fill = 'decor') => {
  const b = { mount: 'tabletop', length: 185, gridH: hh, gridW: 1, nextId: 9,
    placed: [{ id: 1, x: 0, y: hh, w: 1, hh, fill, shelves: 0, closure: 'pushclick' }] };
  sanitizeBuild(b, GEN2);
  return b;
};
const one = (m, re) => { const r = nodes(m, re); assert.equal(r.length, 1, `one ${re}`); return r[0]; };
const TONGUE = 5.40, APEX = -5.15;   // the plunger's tongue tip and the folded striker's apex, each in its own GLB frame

test('latch: every push-click case holds a PR-001, housing and plunger, behind its retainer', () => {
  const m = stage(build());
  assert.equal(nodes(m, /^PR001_Latch_Housing$/).length, 2, 'one latch per opted-in drawer');
  assert.equal(nodes(m, /^PR001_Latch_Plunger$/).length, 2, 'each with its plunger');
  for (const h of nodes(m, /^PR001_Latch_Housing$/)) {
    const ret = m.instances.find((i) => i.id === h.id.replace(/^lh/, 'pr'));
    assert.ok(ret, `${h.id} has its retainer`);
    assert.ok(Math.abs(h.pos[0] - ret.pos[0]) < 1e-9, 'in the retainer\u2019s column');
    // flange on the aperture's shoulder (z -89.60 on a 185), i.e. the flange back face (z 1.437 in its frame)
    assert.ok(Math.abs(h.pos[2] + 1.437 - -89.60) < 0.02, `${h.id}: flange back face ${(h.pos[2] + 1.437).toFixed(2)}, the shoulder is -89.60`);
    // and capped: its flange front (frame z 4.437) sits behind the retainer's back face (centre -85.4, 1.8 deep)
    const gap = (ret.pos[2] - 0.9) - (h.pos[2] + 4.437);
    assert.ok(gap > 0 && gap < 0.5, `flange-to-retainer gap ${gap.toFixed(2)}`);
    // centred on the aperture, 6.76 above the seat; the housing is 6.9 tall with its origin at its bottom
    assert.ok(Math.abs(h.pos[1] + 3.45 - (ret.pos[1] + 6.76)) < 1e-9, 'centred on the aperture');
    assert.equal(h.owner, ret.owner, 'owned by the same drawer, so Remove clears it too');
  }
});

test('latch: the plunger rests OUT, claws open - and with the drawer home the striker sits MEET inside them, 1H and 2H', () => {
  /* Joey 2026-12-19: pushed back to the striker, the plunger's jaws sank into the housing and the latch "looks like it's
     missing the claw part". It rests at full extension, the latch as it comes. The cost is a state with the drawer
     home in which the striker's apex sits inside the open claws; the cycle test below proves it is never on screen. */
  for (const [hh, meet] of [[2, 6.26], [4, 4.26]]) {
    const m = stage(oneUnit(hh));
    const lp = one(m, /^PR001_Latch_Plunger$/), lh = one(m, /^PR001_Latch_Housing$/), s = strikers(m)[0];
    assert.deepEqual(lp.pos, lh.pos, `${hh / 2}H: the plunger at full extension, in the housing's own frame`);
    const tongue = lp.pos[2] + TONGUE, apex = s.pos[2] + APEX;
    assert.ok(Math.abs((tongue - apex) - meet) < 0.02, `${hh / 2}H: with the drawer home the apex is ${(tongue - apex).toFixed(2)} inside the claws, not ${meet}`);
  }
});

test('latch: billed ONCE as bought hardware of its own type; the plunger is named through nodeAlias', () => {
  const m = stage(build());
  const row = m.parts.find((p) => p.node === 'PR001_Latch_Housing');
  assert.ok(row, 'a row for the latch');
  assert.equal(row.label, LATCH, 'the same words as the shared BOM row');
  assert.equal(row.type, 'Latch');
  assert.equal(row.purchased, true, 'bought: colour-locked, no filament picker');
  assert.equal(row.qty, 2);
  assert.ok(!m.parts.some((p) => p.node === 'PR001_Latch_Plunger'), 'the plunger is not a second purchase');
  assert.equal(m.nodeAlias.PR001_Latch_Plunger, 'PR001_Latch_Housing');
  assert.ok(m.colors.Latch, 'its colour rides in with the build');
  assert.ok(!stage(build({}, 'magnet')).colors.Latch, 'and only with a push-click build');
});

test('latch: the case step snaps it in CLOSE UP - body first through the hole, then the retainer dropped over it in one move', () => {
  /* Joey 2026-12-19: "what about assembly into the case, snapping in the parts". On both mounts that take push-click:
     a close camera on the latch's seat; the latch (housing + plunger as one piece) lands IN FRONT of the hole and is
     pushed straight back with a detent click; the retainer comes straight down into its slot in ONE smooth move (Joey
     2026-12-19: a landing above the slot and then a detent press "moves in a jagged motion, like pauses a few times");
     the step's camera comes back; and every offset nets to zero within the step. */
  for (const mount of ['tabletop', 'under-table']) {
    const m = stage(build({ mount }));
    const step = m.steps.find((s) => (s.phases || []).some((ph) => (ph.enter || []).some((e) => /^lh\d/.test(e.id))));
    assert.ok(step, `${mount}: a case step brings the latch in`);
    const P = step.phases;
    const iLatch = P.findIndex((ph) => (ph.enter || []).some((e) => /^lh\d/.test(e.id)));
    const latch = P[iLatch].enter;
    assert.deepEqual(latch.map((e) => e.id.replace(/\d+$/, '')).sort(), ['lh', 'lja', 'ljb', 'lp'], `${mount}: housing, plunger and its two claws together`);
    assert.equal(P[iLatch].sync, true, `${mount}: as one piece`);
    const id = latch[0].id, i = id.slice(2), lh = m.instances.find((x) => x.id === id);
    // the close camera just before, on the seat (plus the step's own offset: the bench stage, or the out-front `at`)
    const cam = P[iLatch - 1].camera;
    assert.ok(cam && cam.r <= 150, `${mount}: a close camera before the latch (r ${cam && cam.r})`);
    const off = (lh.stage ? m.stages[lh.stage] : [0, 0, 0]).map((v, k) => v + (latch[0].at[k] - (k === 2 ? 30 : 0)));
    const seat = [lh.pos[0], lh.pos[1] + 3.45, -84.5 + (lh.pos[2] - -91.04)];
    cam.target.forEach((v, k) => assert.ok(Math.abs(v - (seat[k] + off[k])) < 0.5, `${mount}: the camera aims at the seat (axis ${k}: ${v} vs ${seat[k] + off[k]})`));
    // in front of the hole, then straight back with a click
    const push = P[iLatch + 1].move;
    assert.ok(push && push.length === 4 && push.every((mv) => mv.ease === 'detent' && mv.by[0] === 0 && mv.by[1] === 0 && mv.by[2] < 0), `${mount}: pushed straight back, with a click`);
    assert.ok(latch.every((e) => e.at[2] + push[0].by[2] === (latch[0].at[2] + push[0].by[2])), 'both pieces alike');
    // then the retainer: straight down into its slot, one move - no landing above it, no separate press
    const iRet = P.findIndex((ph) => (ph.enter || []).some((e) => e.id === `pr${i}`));
    assert.equal(iRet, iLatch + 2, `${mount}: the retainer right after the latch is home`);
    const drop = P[iRet].enter.find((e) => e.id === `pr${i}`);
    assert.ok(drop.from[0] === 0 && drop.from[2] === 0 && drop.from[1] > 0, `${mount}: from straight above (${JSON.stringify(drop.from)})`);
    // the very next phase is the camera coming back: no press after it lands (the under-table step's later shared move,
    // which brings every part back from out front, is not a press)
    assert.ok(P[iRet + 1].camera && !(P[iRet + 1].move || []).length, `${mount}: no second move: it lands in its slot in one go, then the step's camera comes back`);
    // nets to zero (the under-table step cancels its own out-front offset with its shared move)
    for (const [nid, v] of Object.entries(netOf(step))) if (/^(lh|lp|pr)\d/.test(nid)) assert.ok(v.every((d) => Math.abs(d) < 1e-9), `${mount}: ${nid} ends ${JSON.stringify(v)} from its base`);
  }
});

const cycleStep = (m) => m.steps.find((s) => /push to latch/i.test(s.title));
/* replay a step's moves phase by phase: where each id stands (z, from its base) after every phase */
const zTrail = (step, id) => {
  let z = 0; const out = [];
  for (const ph of step.phases) { for (const mv of ph.move || []) if (mv.id === id) z += mv.by[2]; out.push(z); }
  return out;
};

test('cycle: it follows the fold step, and every part it moves ends where it started', () => {
  const m = stage(build());
  const c = cycleStep(m);
  assert.ok(c, 'a push-click build shows the cycle');
  assert.equal(m.steps.indexOf(c), m.steps.indexOf(foldStep(m)) + 1, 'right after the fold');
  const net = netOf(c);
  assert.ok(Object.keys(net).length >= 5, 'the drawer, its three riders and the plunger');
  for (const [id, v] of Object.entries(net)) assert.ok(v.every((d) => Math.abs(d) < 1e-9), `${id} ends ${JSON.stringify(v)} from its base`);
  assert.ok(!cycleStep(stage(build({}, 'magnet'))), 'and a magnet build has none');
});

test('cycle: the gaps are Joey\u2019s - 0 at the bottom, 2.75 latched, 7.00 released - and the plunger never passes the striker', () => {
  for (const hh of [2, 4]) {
    const m = stage(oneUnit(hh));
    const c = cycleStep(m);
    const drw = one(m, /^DecorDrawer_/).id;
    const lp = one(m, /^PR001_Latch_Plunger$/), s = strikers(m)[0];
    const carrier = one(m, /^PushClick_Carrier$/), ret = one(m, /^PushClick_Retainer$/);
    // the stage's own gap with the drawer home: the carrier's back face (pos - 1.2: its 2.4 depth is centred, so either facing) to the retainer's front
    const home = (carrier.pos[2] - 1.2) - (ret.pos[2] + 0.9);
    const d = zTrail(c, drw), q = zTrail(c, lp.id);
    const gaps = d.map((v) => +(home + v).toFixed(2));
    assert.ok(gaps.includes(0), `${hh / 2}H: pushed to the bottom, gap 0 (got ${gaps})`);
    assert.ok(gaps.includes(2.75), `${hh / 2}H: latched at 2.75`);
    assert.ok(gaps.includes(7), `${hh / 2}H: released at 7.00`);
    assert.ok(Math.min(...gaps) >= -1e-9, 'the carrier never enters the retainer');
    /* WHILE THE LATCH IS ON SCREEN - from the phase that turns the case see-through to the one that makes it solid again -
       the plunger's tongue is behind the striker's apex or touching it, never through. (With the drawer home the apex sits
       inside the open claws, out of sight; the drawer goes out before the case clears and home only after it is solid.) */
    const tongue0 = lp.pos[2] + TONGUE, apex0 = s.pos[2] + APEX;
    const full = one(m, /^PR001_Latch_Housing$/).pos[2] - lp.pos[2];   // the plunger's offset at full extension
    const iGhost = c.phases.findIndex((ph) => ph.ghost), iSolid = c.phases.findIndex((ph) => ph.solid);
    assert.ok(iGhost > 0 && iSolid > iGhost, 'the case goes see-through and comes back solid');
    for (const k of [iGhost - 1, iSolid]) assert.ok(tongue0 + q[k] <= apex0 + d[k] + 1e-9, `${hh / 2}H: the striker is clear of the claws as the case ${k < iSolid ? 'clears' : 'goes solid'} (phase ${k})`);
    assert.ok(!c.phases.slice(iGhost, iSolid + 1).some((ph) => ph.ghost && ph.move) && !c.phases[iSolid].move, 'no move rides the see-through or solid change itself');
    d.forEach((dv, k) => {
      const t = tongue0 + q[k], a = apex0 + dv;
      if (k >= iGhost && k <= iSolid) assert.ok(t <= a + 1e-9, `${hh / 2}H phase ${k}: tongue ${t.toFixed(2)} is past the apex ${a.toFixed(2)} while on screen`);
      assert.ok(q[k] <= full + 1e-9, `${hh / 2}H phase ${k}: the plunger is ${(q[k] - full).toFixed(2)} beyond full extension`);
      assert.ok(q[k] >= full - 7.0 - 1e-9, `${hh / 2}H phase ${k}: the plunger is past the bottom of its 7.0 travel`);
    });
    // where the plunger moves WITH the drawer it is in contact: same move, same timing, so it cannot drift through
    for (const ph of c.phases) {
      const pm = (ph.move || []).find((mv) => mv.id === lp.id), dm = (ph.move || []).find((mv) => mv.id === drw);
      if (pm && dm) for (const k of ['ease', 'dur', 'hold']) assert.equal(pm[k], dm[k], `${k} differs between the plunger and the drawer`);
    }
  }
});

test('cycle: the world steps aside for it and comes back - vanish/appear, ghost/solid, all paired', () => {
  const m = stage(build());
  const c = cycleStep(m);
  const v = c.phases.find((ph) => ph.vanish), a = c.phases.findIndex((ph) => ph.appear);
  assert.ok(v && a === c.phases.length - 1, 'vanish, and appear last');
  const keep = new Set(v.vanish.keep);
  for (const re of [/^case0$/, /^pr0$/, /^lh0$/, /^lp0$/, /^lja0$/, /^ljb0$/, /^drw0$/, /^dc0$/, /^dsa0$/, /^dsb0$/]) {
    assert.ok([...keep].some((id) => re.test(id)), `${re} stays in view`);
  }
  const ghosted = c.phases.flatMap((ph) => ph.ghost || []).map((g) => g.id);
  const solid = c.phases.flatMap((ph) => ph.solid || []).map((g) => g.id);
  assert.deepEqual(ghosted, ['case0', 'pr0'], 'the case and the retainer go see-through (the closed claws sit behind the retainer)');
  assert.deepEqual(solid, ghosted, 'and comes back solid');
});

test('cycle: a build that ends on it says so; one with more steps after it does not', () => {
  const last = stage(oneUnit(2, 'classic'));
  const c = cycleStep(last);
  assert.equal(last.steps[last.steps.length - 1], c, 'a single classic push-click drawer ends on the cycle');
  assert.match(c.note, /The build is done/);
  assert.doesNotMatch(cycleStep(stage(build())).note, /The build is done/, 'a decor build goes on to its faceplates');
});

test('every id a step names is on the stage, for every push-click build shape', () => {
  /* The player looks each phase id up and throws on a missing one. The demo drawer's striker is the fold halves,
     not `dm`, and the faceplate demo - which moves that same drawer when it is also the first decor drawer - still
     named `dm` until 2026-12-19. */
  const shapes = [build(), oneUnit(2), oneUnit(4), oneUnit(2, 'classic'), build({ mount: 'under-table' })];
  for (const b of shapes) {
    const m = stage(b);
    const have = new Set(m.instances.map((i) => i.id));
    for (const s of m.steps) for (const ph of s.phases || []) {
      const named = ['enter', 'move', 'fade', 'ghost', 'solid', 'pop', 'hinge', 'dip'].flatMap((k) => (ph[k] || []).map((x) => x.id))
        .concat(ph.vanish && ph.vanish.keep ? ph.vanish.keep : []);
      for (const id of named) assert.ok(have.has(id), `${b.mount} ${b.placed.length}x${b.placed[0].hh / 2}H ${b.placed[0].fill}: "${s.title}" names ${id}, which is not on the stage`);
    }
  }
});

test('fold step: the carrier and striker go STRAIGHT DOWN into the drawer back, after sliding over it above its walls', () => {
  /* Joey 2026-12-19: "after sliding into the clip [it] needs to go straight down into the back of the drawer, currently
     it is animated sliding down and back clipping through the drawer body". Every move of the riders is either level
     (over the drawer, above its walls) or purely vertical - never down AND back at once. */
  for (const b of [build(), oneUnit(4)]) {
    const m = stage(b);
    const f = foldStep(m);
    const halves = nodes(m, /^PushClick_Striker_Fold[AB]$/), drw = halves[0].rides;
    const riders = new Set([m.instances.find((i) => i.node === 'PushClick_Carrier' && i.rides === drw).id, ...halves.map((i) => i.id)]);
    const moves = f.phases.flatMap((ph) => (ph.move || []).filter((mv) => riders.has(mv.id) && !/^drw/.test(mv.id)));
    const down = moves.filter((mv) => mv.by[1] < 0);
    assert.ok(down.length >= 3, 'each rider is lowered');
    for (const mv of down) assert.deepEqual([mv.by[0], mv.by[2]], [0, 0], `${mv.id} goes down and sideways/back at once: ${JSON.stringify(mv.by)}`);
    // the slide back comes FIRST, then the drop (reversed, the drop would land in front of the slot and slide through the wall)
    const iPhase = (pred) => f.phases.findIndex((ph) => (ph.move || []).some((mv) => riders.has(mv.id) && pred(mv)));
    const iSlide = iPhase((mv) => mv.by[1] === 0 && mv.by[2] < 0), iDrop = iPhase((mv) => mv.by[1] < 0);
    assert.ok(iSlide >= 0 && iDrop > iSlide, `slide (phase ${iSlide}) before the drop (phase ${iDrop})`);
    /* and while it slides it clears the drawer's back. The riders' lowest point is the carrier's bottom (its GLB is 20 tall
       from 0; the striker starts 1.885 above it), and the carrier's top is the drawer back's top edge, so the clearance is
       the lift less 20 - from the instances, not a constant */
    const carrier = m.instances.find((i) => i.node === 'PushClick_Carrier' && i.rides === drw);
    const striker = halves[0];
    const lift = -down[0].by[1];
    const lowest = Math.min(carrier.pos[1], striker.pos[1]) + lift, backTop = carrier.pos[1] + 20;
    assert.ok(lowest - backTop >= 10, `the slide clears the drawer's back by ${(lowest - backTop).toFixed(2)} mm`);
  }
});

test('fold step: the carrier slides onto the FOLDED striker back to front, point first', () => {
  /* Joey 2026-12-19: "after folding the striker, have the striker clip slide onto it back to front". The carrier starts
     behind the striker's point (-Z, toward the case) and comes forward along Z alone, so the point passes through its
     window until the striker's flat end sits flush in it. It first dropped in from above. */
  const m = stage(build());
  const f = foldStep(m);
  const halves = nodes(m, /^PushClick_Striker_Fold[AB]$/), drw = halves[0].rides;
  const carrier = m.instances.find((i) => i.node === 'PushClick_Carrier' && i.rides === drw).id;
  const iFold = f.phases.findIndex((ph) => (ph.hinge || []).length);
  const iCarrier = f.phases.findIndex((ph) => (ph.enter || []).some((e) => e.id === carrier));
  const iFirstMove = f.phases.findIndex((ph) => (ph.move || []).some((mv) => mv.id === carrier));
  assert.ok(iFold >= 0 && iCarrier > iFold && iCarrier < iFirstMove, `after the fold (${iFold}) and before it moves (${iFirstMove}): ${iCarrier}`);
  const e = f.phases[iCarrier].enter.find((x) => x.id === carrier);
  assert.deepEqual([e.from[0], e.from[1]], [0, 0], `along Z only, not dropped in: ${JSON.stringify(e.from)}`);
  // behind the whole striker: its folded depth (GLB z -5.15..4.95) plus the carrier's own 2.4
  assert.ok(e.from[2] <= -(10.1 + 2.4), `it starts ${e.from[2]} behind, which does not clear the striker's point`);
  // and it lands exactly where the halves were shown, so it slides ON to them
  const h = f.phases.flatMap((ph) => ph.enter || []).find((x) => x.id === halves[0].id);
  assert.deepEqual(e.at, h.at, 'onto the folded striker where it was shown');
});

test('a MIXED build shows both closures\u2019 case sides: magnet first, push-click after, and the other way round', () => {
  /* Terra 01a28f48 (tabletop) and Sol 01a28f58 (under-table): with a magnet case shown first, the push-click latch was
     never seen going in. The latch's INSERTION must play - its close camera and its clicked push - not merely appear. */
  for (const mount of ['tabletop', 'under-table']) for (const order of [['magnet', 'pushclick'], ['pushclick', 'magnet']]) {
    const b = { mount, length: 185, gridH: 2, gridW: 2, nextId: 9,
      placed: order.map((closure, k) => ({ id: k + 1, x: k, y: 2, w: 1, hh: 2, fill: 'decor', shelves: 0, closure })) };
    sanitizeBuild(b, GEN2);
    const m = stage(b);
    const what = `${mount}, ${order.join(' then ')}`;
    const inserts = m.steps.filter((s) => (s.phases || []).some((ph) => (ph.move || []).some((mv) => /^lh\d/.test(mv.id) && mv.ease === 'detent' && mv.by[2] < 0)));
    assert.equal(inserts.length, 1, `${what}: the latch is pushed in, with its click, exactly once`);
    const P = inserts[0].phases, iPush = P.findIndex((ph) => (ph.move || []).some((mv) => /^lh\d/.test(mv.id)));
    assert.ok(P[iPush - 2] && P[iPush - 2].camera && P[iPush - 2].camera.r <= 150, `${what}: under its close camera`);
    // the magnet clip is shown going in on the tabletop either way (under-table shows only the first case's, as before)
    if (mount === 'tabletop') assert.ok(m.steps.some((s) => (s.phases || []).some((ph) => (ph.enter || []).some((e) => /^mc\d/.test(e.id)))), `${what}: the magnet clip is shown going in`);
  }
});

test('cycle: the claws close round the striker as it drives the plunger in, hold through the latch, and spring open on release', () => {
  /* Joey 2026-12-19: "animate the claw part flexing and closing around the striker when it is plugged in". The plunger's two
     claw arms are separate parts in its frame (derive_pushclick.py), turned about Y through the middle of each root. */
  for (const hh of [2, 4]) {
    const m = stage(oneUnit(hh));
    const c = cycleStep(m);
    const lp = one(m, /^PR001_Latch_Plunger$/), ja = one(m, /^PR001_Latch_JawL$/), jb = one(m, /^PR001_Latch_JawR$/);
    assert.deepEqual([ja.pos, jb.pos], [lp.pos, lp.pos], `${hh / 2}H: the claws share the plunger's frame`);
    // they ride every plunger move exactly
    for (const ph of c.phases) {
      const pm = (ph.move || []).find((mv) => mv.id === lp.id);
      for (const j of [ja, jb]) {
        const jm = (ph.move || []).find((mv) => mv.id === j.id);
        assert.deepEqual(jm || null, pm ? { ...pm, id: j.id } : null, `${hh / 2}H: ${j.id} moves exactly with the plunger`);
      }
    }
    // closing in the push to the bottom, with the push; opening on the release, with the release
    const turns = c.phases.map((ph, k) => ({ k, h: ph.hinge || [] })).filter((x) => x.h.length);
    assert.equal(turns.length, 2, `${hh / 2}H: one close and one open`);
    const [shut, open] = turns;
    const pushK = shut.k, pushMove = c.phases[pushK].move.find((mv) => mv.id === lp.id);
    assert.ok(pushMove && pushMove.by[2] < 0, `${hh / 2}H: the claws close in the phase that drives the plunger in`);
    assert.ok(c.phases[open.k].move.find((mv) => mv.id === lp.id).by[2] > 0, `${hh / 2}H: and open in the one that lets it out`);
    const byId = (x, id) => x.h.find((t) => t.id === id);
    assert.deepEqual([byId(shut, ja.id).from, byId(shut, ja.id).to, byId(shut, jb.id).from, byId(shut, jb.id).to], [0, 20, 0, -20], 'the left claw closes +20, the right -20');
    assert.deepEqual([byId(open, ja.id).from, byId(open, ja.id).to, byId(open, jb.id).from, byId(open, jb.id).to], [20, 0, -20, 0], 'and both go home: the step ends at rest');
    for (const t of [...shut.h, ...open.h]) assert.deepEqual(t.axis, [0, 1, 0]);
    // derive_pushclick.py PR001_JAW_PIVOT_X / _CUT_Z - the planner and the derive must agree
    assert.deepEqual([byId(shut, ja.id).pivot, byId(shut, jb.id).pivot], [[-2.508, 0, 5.02], [2.508, 0, 5.02]]);
    // the turn keeps time with the move it rides
    for (const [x, mvK] of [[shut, shut.k], [open, open.k]]) {
      const mv = c.phases[mvK].move.find((q) => q.id === lp.id);
      // each side with the PLAYER's own default length (main.js DUR: a move 600, an eased move 900, a hinge 600 x 1.6), so a turn
      // and a move that both leave `dur` out are not read as equal (Sol 01a29015: they run 960 and 600 ms)
      const hingeMs = (t) => t.dur || 960, moveMs = (m) => m.dur || (m.ease ? 900 : 600);
      for (const t of x.h) assert.deepEqual([t.ease, hingeMs(t), t.hold ?? 0], [mv.ease, moveMs(mv), mv.hold || 0], 'in step with its move');
    }
  }
});

/* THE DEMO DRAWER'S INSERT (2026-12-19, found rebasing onto main's K-cup inserts). The push-click demo drawer skips the
   ordinary drawer demo, where an insert and its cups drop in, so a K-cup insert in that drawer was entered by no step at
   all. The fold step now brings it in with the drawer, popped out, and takes it home with the drawer. */
test('fold step: a K-cup insert in the demo drawer comes in with the drawer and goes home with it', () => {
  const b = { mount: 'tabletop', length: 240, gridW: 4, gridH: 1, nextId: 9,
    placed: [{ id: 1, x: 0, y: 0, w: 2, hh: 2, fill: 'decor', shelves: 0, closure: 'pushclick', insert: 'kcup' },
             { id: 2, x: 2, y: 0, w: 2, hh: 2, fill: 'decor', shelves: 0, closure: 'pushclick', insert: 'kcup' }] };
  sanitizeBuild(b, GEN2);
  const m = stage(b), fold = foldStep(m);
  const ins = m.instances.filter((x) => /^(ins|kc)0(_|$)/.test(x.id)).map((x) => x.id);
  assert.ok(ins.length >= 2, `the demo drawer carries an insert and cups (${ins.join(' ')})`);
  const entered = new Set(m.steps.flatMap((s) => (s.phases || []).flatMap((ph) => (ph.enter || []).map((e) => e.id))));
  for (const id of ins) assert.ok(entered.has(id), `${id} is entered by some step`);
  const inFold = new Set(fold.phases.flatMap((ph) => (ph.enter || []).map((e) => e.id)));
  for (const id of ins) assert.ok(inFold.has(id), `${id} comes in with the fold step's drawer`);
  const net = netOf(fold);
  for (const id of ins) assert.deepEqual(net[id].map((v) => Math.round(v * 100) / 100), [0, 0, 0], `${id} ends where it started`);
});
