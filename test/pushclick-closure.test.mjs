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

test('the printed set carries no link until its listing exists, and the latch is purchased', () => {
  const b = build();
  const printed = row(b, PRINTED), latch = row(b, LATCH);
  assert.equal(printed.unreleased, true, 'flagged unreleased in js/catalog/data.js');
  assert.equal(printed.links, null, 'so no link, even though the stub would give every name one');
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

test('latch: the plunger RESTS against its drawer\u2019s striker - never through it - at 1H and at the nudged 2H', () => {
  for (const hh of [2, 4]) {
    const m = stage(oneUnit(hh));
    const lp = one(m, /^PR001_Latch_Plunger$/), lh = one(m, /^PR001_Latch_Housing$/), s = strikers(m)[0];
    const tongue = lp.pos[2] + TONGUE, apex = s.pos[2] + APEX;
    assert.ok(Math.abs(tongue - apex) < 0.02, `${hh / 2}H: tongue ${tongue.toFixed(2)} vs the apex ${apex.toFixed(2)}`);
    // and inside its 7.0 of travel: its back end (frame z -3.563) never past the housing's (frame z -10.563)
    const back = lh.pos[2] - lp.pos[2];
    assert.ok(back > 0 && back <= 7.0, `${hh / 2}H: pushed ${back.toFixed(2)} back of full extension`);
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

test('latch: the case step fits the latch FIRST, pushed in from inside, then drops the retainer over it', () => {
  const m = stage(build());
  const step = m.steps.find((s) => (s.phases || []).some((ph) => (ph.enter || []).some((e) => /^lh\d/.test(e.id))));
  assert.ok(step, 'a case step brings the latch in');
  const iLatch = step.phases.findIndex((ph) => (ph.enter || []).some((e) => /^lh\d/.test(e.id)));
  const iRet = step.phases.findIndex((ph) => (ph.enter || []).some((e) => /^pr\d/.test(e.id)));
  assert.ok(iLatch >= 0 && iRet > iLatch, 'the retainer comes after the latch it caps');
  const ph = step.phases[iLatch];
  const ids = ph.enter.map((e) => e.id).sort();
  assert.deepEqual(ids.map((id) => id.replace(/\d+$/, '')), ['lh', 'lp'], 'housing and plunger together');
  assert.equal(ph.sync, true, 'as one piece');
  for (const e of ph.enter) assert.ok(e.from[2] > 0 && e.from[0] === 0 && e.from[1] === 0, 'from the case\u2019s front, body first');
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
    // the stage's own gap with the drawer home: the carrier's back face (yaw 180: pos - 1.2) to the retainer's front
    const home = (carrier.pos[2] - 1.2) - (ret.pos[2] + 0.9);
    const d = zTrail(c, drw), q = zTrail(c, lp.id);
    const gaps = d.map((v) => +(home + v).toFixed(2));
    assert.ok(gaps.includes(0), `${hh / 2}H: pushed to the bottom, gap 0 (got ${gaps})`);
    assert.ok(gaps.includes(2.75), `${hh / 2}H: latched at 2.75`);
    assert.ok(gaps.includes(7), `${hh / 2}H: released at 7.00`);
    assert.ok(Math.min(...gaps) >= -1e-9, 'the carrier never enters the retainer');
    // the plunger's tongue against the striker's apex after every phase: behind it or touching, never through
    const tongue0 = lp.pos[2] + TONGUE, apex0 = s.pos[2] + APEX;
    const full = one(m, /^PR001_Latch_Housing$/).pos[2] - lp.pos[2];   // the plunger's offset at full extension
    d.forEach((dv, k) => {
      const t = tongue0 + q[k], a = apex0 + dv;
      assert.ok(t <= a + 1e-9, `${hh / 2}H phase ${k}: tongue ${t.toFixed(2)} is past the apex ${a.toFixed(2)}`);
      assert.ok(q[k] <= full + 1e-9, `${hh / 2}H phase ${k}: the plunger is ${(q[k] - full).toFixed(2)} beyond full extension`);
      assert.ok(q[k] >= full - 7.0 - 1e-9, `${hh / 2}H phase ${k}: the plunger is past the bottom of its 7.0 travel`);
    });
    // where the plunger moves WITH the drawer it is in contact: same move, same timing, so it cannot drift through
    for (const ph of c.phases) {
      const pm = (ph.move || []).find((mv) => mv.id === lp.id), dm = (ph.move || []).find((mv) => mv.id === drw);
      if (pm && dm) for (const k of ['ease', 'duration', 'hold']) assert.equal(pm[k], dm[k], `${k} differs between the plunger and the drawer`);
    }
  }
});

test('cycle: the world steps aside for it and comes back - vanish/appear, ghost/solid, all paired', () => {
  const m = stage(build());
  const c = cycleStep(m);
  const v = c.phases.find((ph) => ph.vanish), a = c.phases.findIndex((ph) => ph.appear);
  assert.ok(v && a === c.phases.length - 1, 'vanish, and appear last');
  const keep = new Set(v.vanish.keep);
  for (const re of [/^case0$/, /^pr0$/, /^lh0$/, /^lp0$/, /^drw0$/, /^dc0$/, /^dsa0$/, /^dsb0$/]) {
    assert.ok([...keep].some((id) => re.test(id)), `${re} stays in view`);
  }
  const ghosted = c.phases.flatMap((ph) => ph.ghost || []).map((g) => g.id);
  const solid = c.phases.flatMap((ph) => ph.solid || []).map((g) => g.id);
  assert.deepEqual(ghosted, ['case0'], 'the case goes see-through');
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
