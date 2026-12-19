/* PUSH-CLICK, released 2026-12-18.
 *
 * The third drawer closure, `soon` since the planner was written. It is NOT a printed mechanism: a
 * BOUGHT push-to-open latch (sold as PR-001, and as PR-002 - the maker's drawing covers both) held
 * by three printed pieces. The case's back-wall hole takes the latch as it is; measured 2026-12-18
 * and recorded in the vault (measurements.md, "Push-Click: the share file is a carrier for a bought
 * latch"): the hole's 8.00 mm channel and 7.20 mm aperture match the latch's required 8 x 7 panel
 * cutout, and the printed carrier seats in the magnet-insert pocket on the same snap barbs as the
 * magnet insert, in all 95 case STLs.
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
