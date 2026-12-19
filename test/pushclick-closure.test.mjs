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

test('stage: a push-click drawer places all three printed pieces, not none', () => {
  const m = stage(build());
  assert.equal(nodes(m, /^PushClick_Retainer$/).length, 2, 'one retainer per drawer, in the case');
  assert.equal(nodes(m, /^PushClick_Carrier$/).length, 2, 'one carrier per drawer, on the drawer');
  assert.equal(nodes(m, /^PushClick_Striker$/).length, 2, 'one striker per drawer, on the drawer');
  assert.equal(nodes(m, /^MagnetClip/).length, 0, 'and nothing from the magnet closure');
});

test('stage: the carrier and striker RIDE the drawer; the retainer stays in the case', () => {
  const m = stage(build());
  for (const n of nodes(m, /^PushClick_(Carrier|Striker)$/)) {
    assert.ok(n.rides && /^drw/.test(n.rides), `${n.node} must ride its drawer, got ${n.rides}`);
  }
  for (const n of nodes(m, /^PushClick_Retainer$/)) {
    assert.ok(!n.rides, 'the retainer is fixed in the case, so it must not ride the drawer');
  }
});

test('stage: the striker reaches BACK from the carrier, toward the latch', () => {
  const m = stage(build());
  const c = nodes(m, /^PushClick_Carrier$/)[0];
  const s = nodes(m, /^PushClick_Striker$/)[0];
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
    const ret = nodes(m, /^PushClick_Retainer$/)[0], str = nodes(m, /^PushClick_Striker$/)[0];
    const latch = ret.pos[1] + 6.76, centre = str.pos[1] + 9.75 / 2;
    assert.ok(Math.abs(centre - latch) < 0.2,
      `${hh / 2}H: striker centre ${centre.toFixed(2)} should sit on the latch centre ${latch.toFixed(2)}`);
  }
});
