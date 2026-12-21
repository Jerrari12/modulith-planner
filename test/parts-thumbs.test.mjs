/* A RENDER ON EVERY PARTS ROW (Joey, 2026-10-27: "why not include BOM thumbnail images for each part, we should have them?").
 * The browser-free half: every row name the BOM can bill, over every mount, length, faceplate and handle style, drawer kind
 * and size, maps through parts.js partThumb to a file the parts host has (img/parts/ here is that pool: a junction locally,
 * CI's checkout of Jerrari12/gen2-parts), except the Essential faceplates and the render batches' known gaps - which this
 * test also keeps honest: a gap that gets its render fails until it leaves the list. Every bought part has its render since
 * 2026-12-15 (the socket screws, the nut and the adhesive feet: parts.js HW_THUMB). The e2e suite
 * (e2e/workspaces.mjs) proves the renders load in the page, on a desktop and in the phone sheet. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { computeBom, bomRows } from '../js/rules/bom.js';
import { sanitizeBuild } from '../js/rules/schema.js';
import { partThumb } from '../js/workspaces/parts.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console });
for (const f of ['js/vendor/requirement-scope.js', 'js/catalog/data.js']) vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
const GEN2 = vm.runInContext('GEN2', ctx);

/* the renders the host lacks */
/* the 59's 2H and 3H side covers left this list 2026-11-08: no such cover is made, and a tall 59 shelf now bills a 1H per level */
const KNOWN_GAPS = new Set(['img/parts/Decor Drawer 270-4W-1H.png']);

/* the axes each name depends on, crossed only where it depends on them (the full product took 39 s): every unit kind and
   size on every mount and length; every faceplate style at every size; every style, handle and foot on every mount and length */
function allRows() {
  const out = new Map();
  const bill = (mount, length, w, h, kind, { faceStyle = 'edgelabel', handleStyle = 'deco', feet = 'tpu', doorStyle = 'essential', hinge = 'left', closure = 'magnet' } = {}) => {
    // 'chips-classic' / 'chips-decor' (2026-11-07): the chip drawer variant on either fill, which also bills the chip's own row
    // 'openBin' (2026-12-04): the Classic Open Bin drawer variant, a classic unit
    const chips = kind.startsWith('chips-');
    const unit = { id: 1, x: 0, y: 2, w, hh: h * 2, fill: kind === 'gridfinity' ? 'decor' : chips ? kind.slice(6) : kind === 'openBin' ? 'classic' : kind, closure,
      ...(kind === 'gridfinity' ? { variant: 'gridfinity' } : chips ? { variant: 'chips' } : kind === 'openBin' ? { variant: 'openBin' } : {}), ...(kind === 'shelf' ? { lip: 'both' } : {}),
      ...(kind === 'cabinet' ? { hinge } : {}) };
    const b = { mount, length, fill: unit.fill, faceStyle, handleStyle, doorStyle, feet, backCover: true, sideCovers: true, gridH: 14, gridW: 5, nextId: 50,
      placed: [unit, { id: 2, x: w, y: 2, w: 1, hh: 2, fill: 'decor' }] };   // a second bottom case: the foot rails
    sanitizeBuild(b, GEN2);
    for (const r of bomRows(computeBom(b, GEN2) || [], null)) out.set(`${r.name}|${r.variant || ''}`, r);
  };
  const W = [1, 2, 3, 4], H = [0.5, 1, 1.5, 2, 3];
  for (const mount of GEN2.mounts.map((m) => m.id)) for (const len of GEN2.lengths) {
    if (mount === 'tabletop' && len.noTabletop) continue;
    for (const kind of ['decor', 'classic', 'shelf', 'gridfinity']) for (const w of W) for (const h of H) bill(mount, len.id, w, h, kind);
    for (const kind of ['chips-classic', 'chips-decor']) bill(mount, len.id, 1, 0.5, kind);   // the only size a chip drawer comes in
    for (const w of W) bill(mount, len.id, w, 1, 'openBin');   // an Open Bin drawer is 1H, every width (the 59's cap applies)
    for (const faceStyle of GEN2.faceplateStyles.map((s) => s.id)) for (const handleStyle of GEN2.handleStyles.map((s) => s.id)) for (const feet of ['tpu', 'adhesive']) bill(mount, len.id, 2, 1, 'decor', { faceStyle, handleStyle, feet });
  }
  for (const faceStyle of GEN2.faceplateStyles.map((s) => s.id)) for (const w of W) for (const h of H) bill('tabletop', 185, w, h, 'decor', { faceStyle });
  /* cabinets (2026-11-20): the two modelled door styles, both hands, every size; a 1H door takes a knob (every knob series),
     a taller one the handle. The door and its hardware are universal, so one length shows them all */
  for (const doorStyle of ['essential', 'chevron']) for (const hinge of ['left', 'right']) for (const w of W) for (const h of [1, 2, 3, 4, 5, 6])
    for (const handleStyle of h === 1 ? GEN2.doorHardware.knobSeries : ['deco']) bill('tabletop', 185, w, h, 'cabinet', { doorStyle, hinge, handleStyle });
  // Push-Click (2026-12-19): its printed set and its bought PR-001 latch, universal like the magnet clip, so one drawer shows both
  bill('tabletop', 185, 1, 1, 'decor', { closure: 'pushclick' });
  return [...out.values()];
}

test('every BOM row maps to a render the parts host has, but the Essential faceplates and the known gaps', () => {
  const rows = allRows();
  assert.ok(rows.length > 500, `the enumeration reaches the catalog (${rows.length} rows)`);
  const unmapped = rows.filter((r) => !partThumb(r.name, r.variant)).map((r) => r.name);
  const essential = unmapped.filter((n) => /^GEN2 Essential Decor Faceplate - /.test(n));
  assert.equal(new Set(essential).size, 18, 'the 18 Essential faceplates have no render (their card art is a photograph of a drawer)');
  assert.deepEqual([...new Set(unmapped.filter((n) => !essential.includes(n)))], [], 'every other row has a render, the bought parts too');
  const absent = [...new Set(rows.map((r) => partThumb(r.name, r.variant)).filter(Boolean).filter((p) => !existsSync(join(root, p))))].sort();
  assert.deepEqual(absent, [...KNOWN_GAPS].sort(), 'every mapped file is on the host, but the known gaps (a gap that got its render leaves the list)');
});

test('the names map as the host spells its files', () => {
  assert.equal(partThumb('GEN2 185-2W-0.5H Decor Drawer'), 'img/parts/Decor Drawer 185-2W-05H.png');
  assert.equal(partThumb('GEN2 Classic Pro Decor Faceplate - 2W-1H'), 'img/parts/ClassicPro_2W-1H.png', 'Classic Pro is not Classic');
  assert.equal(partThumb('GEN2 Classic Decor Faceplate - 2W-1.5H'), 'img/parts/ClassicDecor_2W-15H.png');
  assert.equal(partThumb('GEN2 185 Case Extender - 3W-1H'), 'img/parts/Case Extender 185-3W.png', 'an extender is not a case');
  assert.equal(partThumb('GEN2 Under Table Rails - 270', '3W section'), 'img/parts/Rails 270-3W.png', 'the section picks the width');
  assert.equal(partThumb('GEN2 Wall Mount Kit - Lite - 185', '2W section'), 'img/parts/WallMount_Lite_2W.png');
  assert.equal(partThumb('GEN2 Decor Handles - BlockBar Series'), 'img/parts/Handle_BlockBar_A.png');
  // the bought parts (2026-12-15): each socket screw its own length, the nut, the adhesive feet
  assert.equal(partThumb('M3×6mm socket head screw'), 'img/parts/SocketHeadScrew_M3-6.png');
  assert.equal(partThumb('M3×12mm socket head screw'), 'img/parts/SocketHeadScrew_M3-12.png');
  assert.equal(partThumb('M3 hex nut'), 'img/parts/HexNut_M3.png');
  assert.equal(partThumb('Adhesive rubber feet'), 'img/parts/AdhesiveFeet.png');
  assert.equal(partThumb('GEN2 Essential Decor Faceplate - 1W-1H'), null, 'never the Essential photograph');
  // the cabinets (2026-11-20): the door by style, size and hand; a latch row is the set; a left-hinged door's hinge is marked L
  assert.equal(partThumb('GEN2 Chevron Door - 2W-4H - Right-Hinged'), 'img/parts/Door_Chevron_2W-4H_RH.png');
  assert.equal(partThumb('GEN2 Essential Door - 1W-1H'), 'img/parts/Door_Essential_1W-1H.png');
  // Push-Click (2026-12-19): the printed set by its row's name, the bought latch by its own
  assert.equal(partThumb('GEN2 Push-Click Hardware'), 'img/parts/Push-Click Hardware.png');
  assert.equal(partThumb('PR-001 push-to-open latch'), 'img/parts/PR-001 Latch.png');
  assert.equal(partThumb('GEN2 Cabinet Hinge (1H) - Left-Hinged Door'), 'img/parts/CabinetHinge_L.png');
  assert.equal(partThumb('GEN2 Door Latch (1H) - Left-Hinged Door'), 'img/parts/CabinetLatch_Set_R.png', 'a left-hinged door takes the R clips');
  assert.equal(partThumb('GEN2 BlockBar Knob'), 'img/parts/Knob_BlockBar.png');
  // the button heads, each its own length (2026-12-21); a door style with no recorded length shows the x 6
  assert.equal(partThumb('M3×8mm button head screw'), 'img/parts/ButtonHeadScrew_M3-8.png');
  assert.equal(partThumb('M3×10mm button head screw'), 'img/parts/ButtonHeadScrew_M3-10.png');
  assert.equal(partThumb('M3 button head screw'), 'img/parts/ButtonHeadScrew_M3-6.png');
});
