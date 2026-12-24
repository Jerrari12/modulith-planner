/* THE CATALOG IS THE PLANNER'S, BYTE FOR BYTE, UNTIL CUTOVER - AND THIS REPO'S SINCE.
 *
 * js/catalog/data.js was gen2-planner-main/js/data.js copied verbatim (the approved merge plan,
 * §1.5: "data.js stays verbatim and sha-pinned until cutover makes the merged repo the source").
 * The cutover ran 2026-10-23: the old planner is a forward page, its data.js frozen at 92c055d.
 * From 2026-10-29 (sideCover released) the catalog is edited HERE, and the MODULITH site
 * re-vendors this file. The pin stays as a change detector, so an edit is a deliberate act:
 * edit this file, bump PINNED_SHA256 and SOURCE, re-vendor the site.
 * The old byte comparison against the frozen copy is gone; the BOM parity oracle
 * (test/parity) still runs the old planner, and lists where this catalog moved ahead.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const VENDORED = join(root, 'js', 'catalog', 'data.js');
const PINNED_SHA256 = '9f3417b2dfb8b668f601ebca81c969151b106c1b2add86887f9c02e0c223769a';
const SOURCE = 'this repo, 2026-12-23 (last): under-table rails go by their own length on every bed (railLies), and the bill says when one lies from corner to corner or not at all; before that, 2026-12-23 (later): round beds, the Prusa HT90 and six other deltas, and one rule for what lies on a bed (bedOf, fitsBed, classicFits, railFits); before that, 2026-12-23: seven printer names widened and 46 printers added, hobbyist kits among them, the P1 and A1 out of the X1’s entry; before that, 2026-12-22: the Prusa CORE One/+ INDX joins the printers (coreoneindx, 248 x 205); before that, 2026-12-21 (later): the Case Extenders link Thangs where its page holds them (LINK_OVERRIDES "GEN2 59 Case Extenders": Thangs 1504074; "GEN2 115 Case Extender - 1W-1H" and "- 2W-1H": Thangs 1504075, which has no 3W or 4W); before that, 2026-12-21: the Glass Top Coffee Station Kit links its Thangs page (LINK_OVERRIDES "MODULITH Glass Top Coffee Station Kit 240": Thangs 1666921), so the K-cup Insert and Glass Top Cover rows link it instead of a Thangs search; before that, 2026-12-19: Push-Click links its three store pages (LINK_OVERRIDES "MODULITH Push-Click Hardware": Printables 1966699, Thangs 1684066, Cults 5491944; the row lost `unreleased`) and the PR-001 latch its buy page (HARDWARE_BUY); before that, 2026-12-18: Push-Click released (no longer soon; one printed set + one bought PR-001 latch per drawer; noWall); before that, 2026-12-08: a glass top per top case (a mixed top bills the standard covers over the cases without glass, tabletop mountBom; GEN2.glassTop maxRun, at most three boards side by side); before that, 2026-12-04: the Classic Open Bin Drawers (GEN2.openBin, a Classic 1H drawer variant), released with their six MODULITH pages on Printables, Thangs and Cults; before that, 2026-12-02: Cults 3D pages (`c:`) on the 89 link entries and the one free-to-try entry that have a live MODULITH page on Cults; before that, labelSpec text size up to 18 mm (was 6.5), matching the Label Studio, so labels printed at 10 mm in its first version keep their size';
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

test(`the vendored catalog matches its pin (${SOURCE})`, () => {
  assert.ok(existsSync(VENDORED), 'js/catalog/data.js is missing');
  const actual = sha(VENDORED);
  assert.equal(actual, PINNED_SHA256,
    `js/catalog/data.js changed (sha256 ${actual.slice(0, 16)}…).\n` +
    '  A deliberate edit? Bump PINNED_SHA256 and SOURCE, then re-vendor the MODULITH site.');
});

test('the catalog is a classic script that defines GEN2 with the keys the Build workspace reads', () => {
  const src = readFileSync(VENDORED, 'utf8');
  assert.match(src, /^const GEN2 = \{/m, 'data.js defines `const GEN2`');
  for (const key of ['units', 'drawerWidths', 'drawerHeights', 'unavailableSizes', 'collectionCases', 'fills', 'faceplateStyles', 'lengths', 'printers', 'mounts', 'gridfinity']) {
    assert.match(src, new RegExp(`^  ${key}:`, 'm'), `GEN2.${key} is defined`);
  }
});
