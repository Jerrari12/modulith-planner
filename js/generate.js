// Planner build → viewer manifest, at runtime. No backend: the planner's
// #build= hash (base64 JSON of its serializeBuild()) is the entire input.
//
// All placement numbers derive from the ground-truth calibration of
// 2026-07-04 (see CLAUDE.md "Placement math"). Rules generalized from the
// 1H ground truth are marked DERIVED; positions Joey tuned by eye are
// marked TUNED. Scope: all six collections (59/115/165/185/240/270) — tabletop
// and wall everywhere; under-table everywhere (all six rail GLB sets landed 2026-07-19). The 59
// is a mini collection: 1W/2W × 05H/1H only, and NO footrails BY DESIGN (Joey
// 2026-07-10: too shallow to be stable on rails) — feet go into every bottom
// case's own underside slots instead.

/* THE REQUIREMENT-SCOPE CONTRACT - resolved, never reimplemented.
   In the browser, viewer/js/vendor/requirement-scope.js is a classic script
   loaded before this module and attaches GEN2_REQ to the global. In node (the
   test suites import this file directly, no DOM) there is no such global, so
   the same vendored file is read and evaluated here. Either way the bytes are
   the planner's, gated by test/requirement-scope-vendor.test.mjs.
   ⚠ FAIL LOUD. A generator that silently ran without the contract would emit
   unclassified rows that every consumer downstream would misread as "never
   migrated" rather than "broken" - the exact silent failure this replaces. */
const REQ = (() => {
  if (typeof globalThis.GEN2_REQ === 'object' && globalThis.GEN2_REQ) return globalThis.GEN2_REQ;
  if (typeof process !== 'undefined' && process.versions && process.versions.node) {
    // node: evaluate the vendored classic script the way a browser would
    const { readFileSync } = process.getBuiltinModule('node:fs');
    const { fileURLToPath } = process.getBuiltinModule('node:url');
    const { join, dirname } = process.getBuiltinModule('node:path');
    const here = dirname(fileURLToPath(import.meta.url));
    (0, eval)(readFileSync(join(here, 'vendor', 'requirement-scope.js'), 'utf8'));
    if (globalThis.GEN2_REQ) return globalThis.GEN2_REQ;
  }
  throw new Error('requirement-scope contract is not loaded: viewer/js/vendor/requirement-scope.js must precede generate.js (see index.html)');
})();
/* Re-exported so main.js reads the SAME resolved contract this generator used,
   rather than reaching for the global on its own. One resolution, one object. */
export { REQ as REQUIREMENT };

/* Which shelf-lip modes a collection can actually build. ONE source for the
   fact: main.js drives its controls off this, so the mid-lip stop only appears
   where the deck carries a second slot pair. `null` is "no lip" - the field's
   absence - and the order IS the cycle order the ◀▶ walks. */
export const shelfLipModes = (L) => (LIP.mid[L] ? [null, 'front', 'both'] : [null, 'front']);
export const SHELF_LIP_LABEL = { null: 'No lip', front: 'Front lip', both: 'Front + mid lip' };

/* THE TABLETOP-COMPLETION CONTRACT (2026-08-23) - which empty cells a tabletop
   run still needs before its top is level. Same vendoring shape as the
   requirement-scope contract above: a classic script in the browser, the
   vendored file evaluated here under node, the bytes pinned by
   test/tabletop-completion-vendor.test.mjs. The planner draws the same cells
   on its board, so what this viewer ghosts and what the board hatches can
   never disagree. */
const TABLETOP = (() => {
  if (typeof globalThis.GEN2_TABLETOP === 'object' && globalThis.GEN2_TABLETOP) return globalThis.GEN2_TABLETOP;
  if (typeof process !== 'undefined' && process.versions && process.versions.node) {
    const { readFileSync } = process.getBuiltinModule('node:fs');
    const { fileURLToPath } = process.getBuiltinModule('node:url');
    const { join, dirname } = process.getBuiltinModule('node:path');
    const here = dirname(fileURLToPath(import.meta.url));
    (0, eval)(readFileSync(join(here, 'vendor', 'tabletop-completion.js'), 'utf8'));
    if (globalThis.GEN2_TABLETOP) return globalThis.GEN2_TABLETOP;
  }
  throw new Error('tabletop-completion contract is not loaded: viewer/js/vendor/tabletop-completion.js must precede generate.js (see index.html)');
})();

const PITCH_X = 88, PITCH_HALF_Y = 28;        // 1W column / half-row pitch
const ROW0_BOTTOM = 17.65;                    // bottom-row case bottom (7.65 + 10.00)
const FRL_Y = 7.65, FRU_Y = 12.75;
const DEPTH = 185;                            // staging/framing baseline (slide-in reach, camera size floor) — NOT placement
let CAM_DEPTH = DEPTH;                        // cam()'s size floor — raised per run for the deeper collections (240/270), set in generateManifest

// Collection depth table. The 165 is the 185 model shortened exactly 20 mm
// overall; every part is exported re-centered on its own bbox (depth_mode:
// center), so in file coordinates each case face moves dz = (185−depth)/2 toward
// center (10 mm for 165). Collection-specific parts (case/drawer/cover/footrail/
// rail) shrank with the case and keep their center-relative Z; SHARED hardware
// (QuickLock, faceplate, handle, stopper, magnet clip, feet, wall bracket/screw)
// is placed against a case face, so its Z shifts ±dz. Wall mount is back-aligned
// (case back meets the bracket) → the bracket + screws shift forward by dz.
// DERIVED, no 165 ground-truth assembly (185 was calibrated against the TableTop
// Assembly Example): QuickLock / stopper / feet / under-table-screw Z. Verify by
// eye against a printed 165 build, same as the non-1H drawers.
const COLL = {
  // railScrewBack = the rail's rear screw-hole row, inset from the rail BACK
  // face (MEASURED per length 2026-07-19, all widths agree; default 36 = the
  // 185 calibration, which 270 matches exactly). See utScrewBackZ below.
  185: { depth: 185, railDepth: 201 },
  165: { depth: 165, railDepth: 179, railScrewBack: 34 },
  // 2026-07-10: the four remaining lengths (cases/drawers/covers landed in the
  // library).
  // ALL hardware Z for these lengths is DERIVED from the 185 calibration via
  // ±dz (same rule that produced the 165) — verify against printed builds.
  // 59: noTabletop mirrors the planner's mountBlocksLength — the mini collection
  // has NO foot rails and NO feet slots (too shallow to be stable), so it only
  // ships as a hanging mount; maxW/maxHH mirror its catalog (1W/2W × 05H/1H).
  // classicDepth: the Classic Drawer's overall depth (body + integrated pull
  // lip). It's case depth + 10 everywhere except 59/115, whose exports run
  // 0.11 shy (parts_index.csv ground truth) — generateManifest defaults the
  // rest to depth + 10.
  59:  { depth: 59, noTabletop: true, maxW: 2, maxHH: 2, classicDepth: 68.89, railDepth: 74.89, railScrewBack: 16.89 },
  // 2026-07-19: 115 + 270 + 240 rail GLBs landed (exported from D:\Render
  // Projects\GEN2 Under-table Rails.blend — facing verified against the
  // canonical 185 front-ridge signature). Depths from parts_index.csv:
  // 115 = 130.9 (115 + 15.9 back overhang), 270 = 286 (270 + 16) — railZ
  // derives to −7.95 / −8.0, matching the 185 calibration. The 240 Lite rail
  // is exactly 240 deep (NO back overhang — Joey's fixed models, later same
  // day) → railZ derives to 0: front-aligned and back-flush. The 59 rails
  // (gen2-ql-rail-*-small, renamed GEN2 Rail - 59-<w>W) landed last: 74.89
  // deep (59 + 15.9 back overhang, railZ −7.945) — EVERY collection has rail
  // GLBs now. ⚠ This block was accidentally REVERTED by fafbad8 (a stale-copy
  // overwrite during the Crystal-handles work) and shipped broken to prod;
  // restored 2026-07-25. railDepth absent would make UT builds error.
  // classicMaxHH capped 115/240/270 at 2H while their Classic Drawer catalogs
  // stopped there (16 GLBs each). CLOSED 2026-08-02 — Joey modelled 1W-3H +
  // 2W-3H for all three, so every length now ships the full 18 and no entry
  // sets the cap. The GUARD ITSELF STAYS (see the per-unit validation below):
  // it costs nothing and is the net that catches the next partial catalog.
  // Removed here in step with the planner's collectionCases[L].maxClassicH —
  // lifting only one side offers a size the other end can't build.
  115: { depth: 115, classicDepth: 124.89, railDepth: 130.9, railScrewBack: 42.4 },
  240: { depth: 240, railDepth: 240, railScrewBack: 20 },
  270: { depth: 270, railDepth: 286 },
};

// The under-table rail fastener — Joey's default, 2026-08-23: a #6 × 3/4"
// (19.05 mm) wood screw. The original 31.8 mm `WoodScrew` stays the WALL
// model on purpose: the right wall fastener or anchor depends on the wall
// material, so the two mounts keep separate guidance. The 31.8 mm model under
// a table put its tip 28.75 mm into the top — through any 25 mm worktop —
// which is what this corrects. GLB canonical like WoodScrew (shank along
// depth, head at +Z, tip at −Z, base at Y=0), 7.13 × 7.15 × 19.05 mm.
// `r` is the GLB's Y half-height: pitched 90° about X, the bottom-anchored
// origin sits that far from the screw's axis, so a MEASURED hole row places
// the instance at axis − r (the old 3.43 was the 31.8 mm model's).
// `bite` = len − the 3.025 mm head seat inside the rail plate = how far the
// tip reaches into the surface; it is what the BOM warning quotes.
const SCREW_UT = {
  node: 'WoodScrew_No6-19mm', label: '#6 × 3/4" wood screw', len: 19.05, r: 3.574, bite: 16.0,
  note: 'Hardware store item · a 3/4" screw reaches about 16 mm into the top - check the surface is thick enough first and choose a length that cannot break through.',
};

// Wall mount — CALIBRATED 2026-07-05 from Joey's case-to-bracket reference
// (see GEN2-Part-Orientation-Notes.md "Case → bracket attachment"). Values in
// viewer/glTF axes; cases centered at Z=0 (back at ~-92.5), Z- = toward wall.
const WALL = {
  bracketH: 56,           // bracket is 1H tall
  bracketZ: -89.45,       // bracket depth-center: back at the wall, nests ~6.5 into the case back
  screwDX: 24,            // 2 screws per 1W column, at ±24 from column center
  screwZ: -101.65,        // screw depth-center (head ~-85.8 at the case back, tip into the wall)
  pegBelowTop: 18.1,      // peg height = flatTop − 18.1  (≈ top-case base + 37.9); screws sit 3 mm lower to align with the bracket holes
  approach: 20,           // top-row hang phase 1: slide −Z toward the wall
  drop: 16,               // top-row hang phase 2: drop −Y onto the pegs (trap depth)
  lowerFwd: DEPTH + 40,   // lower rows appear a full case-depth (+40) in front, then slide straight back (no drop) — reads as a clear slide-in
  benchFwd: 200,          // top rows assemble (case+cover) this far forward, clear of the wall
  coverSlide: 60,         // cover slides onto the case back-to-front at the bench
};

// Under-table rails — CALIBRATED 2026-07-06 from Joey's case-to-rail example
// (Blender Files\Training Examples\GEN2 Under-Table Rails - case to rail
// example.blend, headless extraction; see GEN2-Part-Orientation-Notes.md
// "Under-Table Rails"). The rail screws flat to the underside of a surface and
// becomes the stationary part; the top row's case tops then slide front→back
// into its downward-facing channels. The rail is FRONT-ALIGNED with the case
// (201 vs 185 deep — the extra 16 mm runs past the case back) and its channels
// swallow the case's 3 mm-proud top plus 2 mm: rail bottom = flat-top − 2.
const UT = {
  railH: 8.9,             // rail plate + channel height
  // railZ / screwFrontZ / screwBackZ are now derived PER COLLECTION in
  // generateManifest (railZ, utScrewFrontZ, utScrewBackZ) so the shorter 165
  // rail front-aligns correctly; these 185 values are kept only as documentation.
  railZ: -8.0,            // rail depth-center vs the case column center (front-aligned) — 185; see local railZ
  railBottom: -2.0,       // rail bottom = flatTopY − 2 (channels nest over the case top)
  surface: 6.9,           // table underside = rail top = flatTopY + 6.9
  screwY: 6.9 - 3.025 + SCREW_UT.len / 2, // screw CENTER height above flatTopY = 13.4: head seated 3 mm inside the rail plate (surface 6.9 − 3.025) + half the #6 × 3/4" length → tip 16.0 into the wood. (The 31.8 mm WoodScrew sat at 19.775 with its tip 28.75 into the wood — through a 25 mm top; corrected 2026-08-23.)
  screwFrontZ: 76.93,     // 185 front screw row (z ≈ +80.5 − SCREW_UT.r, the radial offset the pitched GLB carries) — see local utScrewFrontZ
  screwBackZ: -76.07,     // 185 back screw row (z ≈ −72.5 − SCREW_UT.r) — see local utScrewBackZ
  screwInset: 5,          // outer screws 5 mm in from each rail end + one at every 88 mm seam → 2(W+1) per tile = planner railScrews(w)
  fwd: DEPTH + 40,        // cases slide in from a full case-depth out front (same read as the wall's lowerFwd)
};

const H_LABEL = { 1: '05', 2: '1', 3: '15', 4: '2', 6: '3' };
/* the same heights as a visitor reads them: H_LABEL is the files' spelling (Case 185-2W-15H), and the step titles printed it as
   "2W-15H" (the chat's re-test N4, 2026-12-13) */
const H_TEXT = { 1: '0.5', 2: '1', 3: '1.5', 4: '2', 6: '3' };

/* ---- Gridfinity Decor drawers (v2609, 2026-09-18) ---------------------------
   A per-unit VARIANT of the Decor drawer, never a fill: `u.variant ===
   'gridfinity'` on a decor unit, and its ABSENCE is the standard drawer (never
   write `variant: 'standard'` or `null`, or every share link that predates the
   feature starts round-tripping a field it never carried). Only the drawer BODY
   changes: the outer envelope is the standard Decor drawer's to 0.02 mm on all
   sixty (vault measurements.md "Gridfinity Decor drawers (v2609)"), so placement,
   faceplate, handle, magnet clip and stoppers are all the Decor drawer's.
   Two differences the BOM carries:
     - the drawer prints with a TEAR-AWAY FRONT that closes the opening. Left in
       (Joey: "which most people will use") it does the faceplate back cover's
       job and physically blocks one, so a Gridfinity drawer takes NO back cover;
     - four optional 6x2 mm magnet slots per full grid cell - a note, not a row.
   Exists for 115-270 at 1H/1.5H/2H only (no 59, 0.5H or 3H). A value on any
   other unit is KEPT (it survives a later resize back into range, like the shelf
   lip's "both") and simply renders the standard drawer.
   ⚠ Mirrored by the planner (`GEN2.gridfinity` in data.js). Keep both in step. */
export const GRIDFINITY = {
  lengths: [115, 165, 185, 240, 270],
  hh: [2, 3, 4],                                   // 1H, 1.5H, 2H in half-units
  cellsDeep: { 115: 2, 165: 3, 185: 4, 240: 5, 270: 6 },
};
export const gridfinitySizeOk = (L, u) =>
  !!u && u.fill === 'decor' && GRIDFINITY.lengths.includes(+L) && GRIDFINITY.hh.includes(u.hh);
export const isGridfinity = (L, u) => gridfinitySizeOk(L, u) && u.variant === 'gridfinity';

/* GLASS TOP and DRAWER INSERTS (Joey, 2026-11-25; vault decisions.md, "The Glass Top Coffee Station").
   Additive record fields, absent on every build that predates them:
     build.topCover === 'glass'   the build's choice for EVERY top case: one printed Glass Top Cover per top case, in
                                  place of BOTH cover layers, and a bought tempered glass cutting board resting on
                                  it. Anything else, absence included, is the standard covers (the record keeps
                                  'standard').
     u.top === 'glass' | 'standard'   one case's own choice, where it differs from the build's (2026-12-08: Joey, "yes"
                                  to glass on some top cases and standard covers on others). Absence follows the build.
     u.insert === 'kcup'          a printed insert dropped into a 1H drawer. Absence IS no insert.
   ⚠ THE CHOICE IS KEPT, THE PLAN IS WHAT IS DRAWN AND BILLED. glassPlan() below is the one answer to "which top cases
   carry glass": the stage, the guide, the stoppers and the bill (rules/bom.js glassPlan, the same rule step for step)
   all read it, and none reads the fields on its own. A case that asks for glass and cannot have it keeps asking (the
   record is not rewritten), gets the standard covers, and is named in `refused` so the planner can say why.
   A case gets glass when ALL of these hold:
     - the build is a tabletop one in a length the frame exists in;
     - the top is level and solid (every occupied column a stack from the floor to the one top row), so an unfinished
       top shows the standard covers until it is finished;
     - the case is on the top row and asks for glass;
     - it is 2W or 4W wide, the two boards Joey could find ('width');
     - its board still sits on its frame in a side-by-side row ('run'). A board is a little wider than its case (the
       nominal 7 in and 14 in against 176 and 352 mm: `over`, 0.9 mm for every 1W), so boards that touch push each
       other outward: "if two are next to each out, each are shift out slightly, centered from where they touch, if
       3, then the middle one is centered and the outer two are shifted out slightly", and "there's wiggle room in
       the pockets of the cover pieces that allow them to shift over as needed" (Joey, 2026-12-08). The row is laid
       edge to edge and centred over its frames (glassShifts), and "you can only position about up to 3 next to each
       other before they no longer fit well". The limit is a COUNT, `maxRun` boards, whatever their widths: asked
       whether the 4W boards follow a tighter limit (three 4W put the outer two 3.6 mm out, against 1.8 mm for three
       2W), Joey said "max 3" (2026-12-08). An earlier cut of this rule limited the shift to 1.8 mm instead, which
       refused a third 4W and a 2W beside a 4W and a 2W; his answer replaces it. Taken left to right; a case with
       the standard covers, refused ones included, ends the row.
   ⚠ Under glass a drawer takes NO stoppers (they would show through the glass and snag the cups), and a frame
   overlaps nothing, so nothing ties its case to its neighbour across the top, glass or covers: only the foot rails
   do. Both are Joey's, not a simplification here. */
export const GLASS_TOP = {
  lengths: [240], widths: [2, 4],
  over: 0.9,             // mm a board is wider than its case, for every 1W of it (7 in on 176 mm, 14 in on 352 mm)
  maxRun: 3,             // boards side by side, of either width: "max 3" (Joey, 2026-12-08)
  frameH: 8.75,          // the frame's height (release STL)
  glassSeat: 6.0,        // the floor of the frame's corner pockets above its underside: the board's feet stand on it. The board GLB is in
                         // the frame's own X and Z, so one point places both (derive_glass_top.py measures the pockets; 2026-12-08)
  board: { 2: '7 × 10 in', 4: '14 × 10 in' },
};
/* what one case asks for: its own choice, else the build's */
export const wantsGlass = (build, u) => !!build && !!u && (u.top === 'glass' || (u.top !== 'standard' && build.topCover === 'glass'));
/* how far each board of a side-by-side row sits off its own frame, in mm (+ = toward the row's right end): the boards
   lie edge to edge, centred over the row, so a board moves by half the difference between the widths on its two sides */
export function glassShifts(widths) {
  const total = widths.reduce((a, w) => a + w, 0); let left = 0;
  return widths.map(w => { const d = GLASS_TOP.over * (left - (total - left - w)) / 2; left += w; return d; });
}
/* The plan: { ids: the units that carry glass, refused: [{ id, why: 'width' | 'run' }] the top cases that ask and
   cannot, asked: how many top cases ask, why: null | 'build' | 'level' when nothing can carry glass at all,
   shift: Map(unit id -> mm its board sits off its frame) }. */
export function glassPlan(build) {
  const placed = build && Array.isArray(build.placed) ? build.placed : [];
  const plan = { ids: new Set(), refused: [], asked: 0, why: null, shift: new Map() };
  if (!placed.length) return plan;
  const top = Math.min(...placed.map(u => u.y)), floor = Math.max(...placed.map(u => u.y + u.hh));
  const row = placed.filter(u => u.y === top).sort((a, b) => a.x - b.x);
  plan.asked = row.filter(u => wantsGlass(build, u)).length;
  if (!plan.asked) return plan;
  if (build.mount !== 'tabletop' || !GLASS_TOP.lengths.includes(+build.length)) { plan.why = 'build'; return plan; }
  // every occupied column is a SOLID stack from the floor to the one top row: level, and with no gap inside it. A
  // gap would leave a drawer with neither a case nor a Cover Lower above it to seat its stoppers in (Sol 01a214c5).
  const cols = new Map();   // column -> the half-rows its units fill
  for (const u of placed) for (let c = u.x; c < u.x + u.w; c++) cols.set(c, (cols.get(c) || 0) + u.hh);
  if ([...cols.values()].some(h => h !== floor - top)) { plan.why = 'level'; return plan; }
  let run = [], edge = null;   // the side-by-side row being laid
  const close = () => { glassShifts(run.map(u => u.w)).forEach((d, i) => plan.shift.set(run[i].id, d)); run = []; };
  for (const u of row) {
    if (edge !== u.x) close();   // not side by side
    edge = u.x + u.w;
    if (!wantsGlass(build, u)) { close(); continue; }
    if (!GLASS_TOP.widths.includes(u.w)) { plan.refused.push({ id: u.id, why: 'width' }); close(); continue; }
    if (run.length >= GLASS_TOP.maxRun) { plan.refused.push({ id: u.id, why: 'run' }); close(); continue; }
    plan.ids.add(u.id); run.push(u);
  }
  close();
  return plan;
}
/* holes: the cup positions, measured off the release STLs (GLB Pipeline/derive_glass_top.py prints them);
   shown: which of them carry a cup in the guide - "we can show a few, that would illustrate it better" (Joey).
   cavity: the drawer cavity's centre and floor in each drawer GLB's own frame (same script, by rays). */
const KCUP_Z = [-80.5, -27.5, 25.5, 78.5];
export const INSERTS = {
  kcup: {
    label: 'K-cup Insert', lengths: [240], widths: [2, 4], hh: 2,
    node: (L, w) => `KCupInsert_${L}-${w}W`,
    holesX: { 2: [-53, 0, 53], 4: [-132.5, -79.5, -26.5, 26.5, 79.5, 132.5] },
    shown: { 2: [[0, 3], [1, 3], [2, 3], [0, 2], [2, 2]], 4: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [0, 2], [2, 2], [5, 2]] },
    cavity: { decor: { cz: -0.15, floor: 1.8 }, classic: { cz: -8, floor: 2.0 } },
  },
};
/* EACH DRAWER'S OWN CUPS (Joey, 2026-12-08: "can we also randomize the quantity and placement of k-cups as well, each time
   a drawer is added?"). The cups are an illustration, so how many stand in an insert and in which holes is free; a
   drawer that is always the same five in the same holes reads as a stamp. Which holes hold a cup comes from the build's
   id and the unit's id, hashed: every drawer gets its own handful, between a quarter and three quarters of its holes,
   and the SAME handful on every regenerate, reload and shared link (the generator runs on every edit, so a cup that
   moved whenever anything changed would be worse than none moving). A new drawer has a new id, so a new handful.
   A build with no id (the catalog's own previews, a kit's record) shows the fixed `shown` list, as before.
   The order is front row first, left to right: it is the order the lids are dealt in (kcup-lid.js: the 3rd cup, the 7th). */
export function cupSpots(ins, u, buildId) {
  if (!ins || !u) return [];
  const cols = ins.holesX[u.w].length, rows = KCUP_Z.length;
  if (typeof buildId !== 'string' || !buildId) return ins.shown[u.w];
  let h = 0x811c9dc5; const key = buildId + ':' + u.id + ':' + u.w;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  let s = (h >>> 0) || 1; const rand = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const all = []; for (let b = 0; b < rows; b++) for (let a = 0; a < cols; a++) all.push([a, b]);
  const lo = Math.ceil(all.length * 0.25), hi = Math.floor(all.length * 0.75), n = lo + Math.floor(rand() * (hi - lo + 1));
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, n).sort((p, q) => q[1] - p[1] || p[0] - q[0]);
}
export const insertOf = (L, u) => {
  const k = u && INSERTS[u.insert];
  // a plain drawer only: a Gridfinity, chip or parts drawer has its own interior (the planner's insertOf, rules/bom.js)
  return k && (u.fill === 'decor' || u.fill === 'classic') && !u.variant && u.hh === k.hh && k.lengths.includes(+L) && k.widths.includes(u.w) ? k : null;
};

/* ---- Filament Sample Chip Drawers (v2611, 2026-11-07) -----------------------
   A per-unit VARIANT of the Classic AND the Decor drawer, the Gridfinity rule's
   shape: `u.variant === 'chips'`, its ABSENCE is the standard drawer. A 1W-0.5H
   drawer holding filament sample chips on edge in two slotted lanes, in every
   collection. The envelope is the standard 1W-0.5H drawer's (GLB overlay
   2026-11-07: Decor identical, Classic 59/115 0.05 mm longer at each end), so
   it lands on the standard drawer's pose. The Classic keeps its moulded grip;
   the Decor has the Decor Parts Drawer's CLOSED front, so it takes a faceplate
   (and its handle) but no back cover. Exists at 1W-0.5H only: a value on any
   other unit is KEPT and renders the standard drawer.
   `slotsPerLane` and `pitch` are the release's comb (build_chip_drawer_blend.py
   checks every slot against them): slot k's centre is the cavity's inner front
   face + 7.125 + k x pitch, the lanes' chip centre-lines +/-20.125 from the
   width centre, the lane floor 0.5 above the drawer's bottom.
   ⚠ Mirrored by the planner (`GEN2.chips` in data.js). Keep both in step. */
export const CHIPS = {
  lengths: [59, 115, 165, 185, 240, 270],
  slotsPerLane: { 59: 8, 115: 22, 165: 35, 185: 40, 240: 53, 270: 61 },
  pitch: { 59: 4.39286, 115: 4.13095, 165: 4.02206, 185: 4.01923, 240: 4.07212, 270: 4.02917 },
  lanes: 2,
};
export const chipSizeOk = (L, u) =>
  !!u && (u.fill === 'classic' || u.fill === 'decor') && CHIPS.lengths.includes(+L) && u.w === 1 && u.hh === 1;
export const isChips = (L, u) => chipSizeOk(L, u) && u.variant === 'chips';

/* ---- Classic Open Bin Drawers (v2612, 2026-12-04) ---------------------------
   A per-unit VARIANT of the CLASSIC drawer only, the chip rule's shape: `u.variant === 'openBin'`, its ABSENCE is the
   standard drawer. The front is opened up above the moulded grip, so small parts sit one reach away; the floor is flat.
   The envelope is the standard Classic drawer's (GLB overlay 2026-12-04: all 22 identical to 0.05 mm), so it lands on
   that drawer's pose, and everything else about the unit (case, back, magnet insert, stoppers) is the standard Classic
   1H drawer's. 1H only, 1W-4W (the 59 caps at 2W): a value on any other unit is KEPT and renders the standard drawer.
   ⚠ Mirrored by the planner (`GEN2.openBin` in data.js). Keep both in step. */
export const OPEN_BIN = {
  lengths: [59, 115, 165, 185, 240, 270],
  hh: [2],
};
export const openBinSizeOk = (L, u) =>
  !!u && u.fill === 'classic' && OPEN_BIN.lengths.includes(+L) && OPEN_BIN.hh.includes(u.hh) && u.w >= 1 && u.w <= 4;
export const isOpenBin = (L, u) => openBinSizeOk(L, u) && u.variant === 'openBin';

// Shared-hardware pages (same for every collection). Per-length pages live in
// LINKS_BY_LEN below. All URLs mirror the planner's verified LINK_OVERRIDES
// (js/catalog/data.js is the source of truth since 2026-10-29 - the old planner's
// copy froze at the cutover - so update both together). `c:` is the part's live
// MODULITH page on Cults 3D (2026-11-27), present only where one exists: a part
// without one shows no Cults link (main.js storesFor omits it), never a search.
const LINKS = {
  hw:    { p: 'https://www.printables.com/model/1012796-gen2-hardware', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Hardware-1141439', c: 'https://cults3d.com/en/3d-model/tool/modulith-hardware' },
  fp:    { p: 'https://www.printables.com/model/964559-gen2-decor-faceplates-essential-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplates%20-%20Essential%20Series-1116946', c: 'https://cults3d.com/en/3d-model/home/gen2-decor-faceplates-essential-series' },
  fpe:   { p: 'https://www.printables.com/model/1093933-gen2-decor-faceplates-edgelabel-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplate%20-%20EdgeLabel-1215609', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-faceplate-edgelabel-series-jerrari-2' },
  fpc:   { p: 'https://www.printables.com/model/1291210-gen2-decor-faceplates-classic-pro-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplates%20-%20Classic%20Pro%20Series-1332444', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-faceplates-classic-pro-series' },
  // the FREE Classic series — not to be confused with `fpc` (Classic Pro, club)
  fpcl:  { p: 'https://www.printables.com/model/1280870-gen2-decor-faceplates-classic-series', t: 'https://than.gs/m/1334047', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-faceplates-classic-series' },
  // the Chevron series (2026-08-08) — a PREMIUM family (club), not core
  fpch:  { p: 'https://www.printables.com/model/968654-gen2-decor-faceplates-chevron-series', t: 'https://than.gs/m/1116950', c: 'https://cults3d.com/en/3d-model/tool/modulith-decor-faceplates-chevron-series' },
  h:     { p: 'https://www.printables.com/model/1044972-gen2-decor-handles-deco-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20Handles%20-%20Deco%20Series-1159960', c: 'https://cults3d.com/en/3d-model/home/gen2-decor-handles-deco-series' },
  hb:    { p: 'https://www.printables.com/model/965604-gen2-decor-handles-blockbar-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Handles%20-%20BlockBar-1116949', c: 'https://cults3d.com/en/3d-model/home/modulith-decor-handles-blockbar-series' },
  hc:    { p: 'https://www.printables.com/model/1001155-gen2-decor-handles-crystal', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Handles%20-%20Crystal-1134382', c: 'https://cults3d.com/en/3d-model/home/modulith-decor-handles-crystal-series' },
  // fallbacks when a length has no page of its own yet
  kit:   { p: 'https://www.printables.com/model/1118906-gen2-185-tabletop-starter-kit', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20185%20Tabletop%20Starter%20Kit-1231757', c: 'https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-standard' },
  wall:  { p: 'https://www.printables.com/model/1777719-gen2-wall-mount-brackets', t: 'https://than.gs/m/1574321', c: 'https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets' }, // universal brackets page (2026-07-12 — replaced the old -59 placeholder)
  rail:  { p: 'https://www.printables.com/model/1052357-gen2-rails-185-standard', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20185-1163830', m: 'https://makerworld.com/en/models/2199580-gen2-under-table-rails-185', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-under-table-rails' },
};

// The handle fastener. GLB is canonical like WoodScrew (shank along depth,
// base at Y=0), 5.09 × 5.08 × 7.67 mm — `h` is used to convert the handoff's
// centre-relative height offset into the bottom-anchored `pos.y`.
const SCREW_M3 = { node: 'ButtonHeadScrew_M3-6', label: 'M3×6mm Button Head Screw', h: 5.08 };

/* The nine modelled handle variants, keyed by their GLB node - the same list the Build Studio
   cycles with the identify card's arrows (viewer/js/main.js HANDLE_STYLES, which owns the
   swap; this is the generator's copy of the same nine facts). `h` and `d` are PLACEMENT dims,
   the handle's height and how far it stands off the plate, and they differ per variant.

   ⚠ A BUILD NEVER NAMES ONE OF THESE. The Planner picks a FAMILY - deco / blockbar /
   crystal - and a build gets that family's first variant, which is what HANDLE_STYLES inside
   generateManifest still does. `build.handleVariant` is PREVIEW-ONLY: resolvePartPreview sets
   it so a per-variant product page can show its own handle, nothing serializes it, no share
   link carries it, and with it unset every manifest is byte-identical to before this table
   existed (test/handle-preview.test.mjs pins that).

   ⚠ EXPORTED ONLY SO THAT GATE CAN REACH IT - it measures all nine GLBs and checks `h` and
   `d` against these rows, because a mistyped depth would seat a handle off its plate in a
   preview and nothing in the app would notice. Nothing in the app imports it. */
export const HANDLE_VARIANTS = {
  Handle_Deco:       { family: 'deco',     label: 'Deco Handle',           h: 9,     d: 24 },
  Handle_BlockBar_A: { family: 'blockbar', label: 'BlockBar Handle A',     h: 9,     d: 9 },
  Handle_BlockBar_B: { family: 'blockbar', label: 'BlockBar Handle B',     h: 9,     d: 27 },
  Handle_BlockBar_C: { family: 'blockbar', label: 'BlockBar Handle C',     h: 11,    d: 12 },
  Handle_BlockBar_D: { family: 'blockbar', label: 'BlockBar Handle D',     h: 9,     d: 9 },
  Handle_BlockBar_E: { family: 'blockbar', label: 'BlockBar Handle E',     h: 10,    d: 24 },
  Handle_BlockBar_F: { family: 'blockbar', label: 'BlockBar Handle F',     h: 9,     d: 24 },
  Handle_Crystal_A:  { family: 'crystal',  label: 'Crystal Handle A',      h: 11.78, d: 19.07 },
  Handle_Crystal_B:  { family: 'crystal',  label: 'Crystal Handle B Wide', h: 11.78, d: 19.07 },
};

/* ---- Shelf inserts + shelf lips (2026-08-28) ------------------------------
   MEASURED, not derived from a scaling rule: computed off Joey's own
   case-and-insert render scene (`D:\Render Projects\GEN2 Thumbnail Renderer -
   Shelf Inserts.blend`) by taking world bounding boxes and then pairing every
   insert DOWN-facing horizontal face against every case UP-facing one that
   overlaps it in plan.

     · seat      the insert's underside rib plane (insert-local y 7.4) lands on
                 the case's full-width internal ledge (case-local y 5.0) —
                 6,678 mm² of contact at a 0.06 mm gap, with the next-nearest
                 candidate 1.76 mm away. 5.0 − 7.4 = −2.4, so the insert bottom
                 sits 2.4 mm BELOW the case bottom. That overhang is not slop:
                 the insert's INTEGRATED DRAWER STOPPERS poke down through the
                 case floor, which is both how it snaps in and why a drawer in
                 the bay below needs no stopper pair of its own (Joey
                 2026-08-28). See `shelfAbove()`.
     · depth     the insert is (L − 8.8) deep and sits FLUSH AT THE FRONT, so
                 its z-centre is L/2 − (L−8.8)/2 = +4.4 on EVERY collection.
                 No ±dz term — unlike the shared hardware that references a
                 case face, this part's own depth already tracks the length.
     · lip       clips onto the insert's front edge, centred and front-flush,
                 standing exactly 5.0 mm above the shelf surface (it is 7.55
                 tall and 16 deep, and its resting face is 2.55 up from its own
                 base): 9.0 − 2.55 = +6.45 above the case bottom.

   ⚠ DERIVED FROM ONE ARRANGEMENT (185-1W) and NOT from a printed build — the
   same standing as the 165/240/270 hardware. Verify on a print before trusting
   it to the millimetre.
   ⚠ THE 4W INSERTS ARE ~0.38 mm SHALLOWER than (L − 8.8) — measured across all
   six lengths, e.g. 185-4W is 175.82 not 176.20. Held at z 4.4 like every other
   width, a 4W front therefore sits ~0.19 mm inside the case face instead of
   flush. Left alone deliberately: 0.19 mm is invisible at this scale, and a
   per-width correction would encode a number nothing confirms is intentional
   rather than a CAD clearance on the widest part. Do not "fix" it without a
   seated 4W to measure. */
const SHELF = { drop: -2.4, z: 4.4, h: 11.4 };
/* `mid`: how far BEHIND the front lip the second one sits, per collection.
   MEASURED 2026-08-28 by rasterising the deck of every shipped insert and
   locating the openings the lip's two tabs drop through (they pass THROUGH the
   deck - the lip does not clip over the front edge). Every length and width
   puts the front pair at 2.00-12.78 mm from the front edge, centre 7.39. Only
   240 and 270 carry a second pair, and the offset is a round number on both:

       240   86.00-96.78, centre  91.39   ->  84 mm behind the front lip
       270  146.00-156.78, centre 151.39  -> 144 mm behind the front lip

   ⚠ It is an absolute offset, NOT a fraction of the depth - the second lip
   lands 39.5% back on a 240 and 58% back on a 270. Joey's name for it is the
   "mid lip" even so; do not "correct" it to a proportional rule. */
const LIP = { y: 6.45, depth: 16, mid: { 240: 84, 270: 144 } };

/* HOW THE LIP GOES ON. It is a DOVETAIL, not a press-fit: its two tabs drop
   through the WIDE back end of the deck slots and slide FORWARD to lock under
   the narrow front end (Joey 2026-08-28 — and rasterising the deck shows the
   openings widening toward the back, which is the drop-in mouth).

   MEASURED off the shipped parts, and the three numbers close exactly, which is
   what makes them trustworthy rather than merely plausible:

       deck slot        2.00 .. 12.78  from the deck's front edge   (10.78 long)
       tab, SEATED      2.15 ..  7.85                               ( 5.70 long)
       tab, DROPPED IN  7.08 .. 12.78
       0.15 front clearance + 5.70 tab + 4.93 free slot = 10.78  ✓

   So the travel is 4.93 mm FORWARD (+Z — the insert is front-flush, so the
   deck's front edge is the case front), and the tab foot is only 1.42 deep.
   ⚠ That is why `lift` is small. The eased k maps to DISTANCE along the
   polyline, so a tall drop would eat the duration and leave the 4.93 slide —
   the part that actually teaches the dovetail — as a couple of frames. At
   lift 14 the slide is a quarter of the path and reads as a direction change.

   The path shape is the faceplate back cover's (`at` + `from` + `via` = one
   arc-length-continuous eased polyline, no dead stop at the bend), with the
   segments in the order Joey described: DOWN into the holes, then FORWARD. */
const LIP_FIT = { slide: 4.93, lift: 14, hold: 500 };
/* TWO PHASES, not one glide. `via` exists to remove the dead stop at a bend —
   here the stop IS the point: the lip drops into the slots, sits for a beat,
   and only then slides forward and snaps (Joey 2026-08-28). So the drop is an
   `enter` landing at the drop-in point and the slide is its own `move`, which
   carries the hold and the detent curve.
   `base` is any offset the step already needs (the under-table demo case builds
   out front). enter.at + move.by = base, so the step's after-state is untouched
   and the net-cancels rule holds by construction. */
const lipEnter = (id, base = [0, 0, 0]) => ({
  id,
  at: [base[0], base[1], base[2] - LIP_FIT.slide],
  from: [0, LIP_FIT.lift, 0],
});
const lipSlide = (id) => ({ id, by: [0, 0, LIP_FIT.slide], hold: LIP_FIT.hold, ease: 'detent' });
/* THE SHELF INSERT: IN FROM THE FRONT, THEN DOWN (Joey 2026-09-21: "the shelf would be slid in from the front and then
   down into place"; 2026-09-19: it "slides in from the front ... flat surface facing up"). Until then it was LOWERED
   straight in from above, on the reasoning that a tab cannot enter a floor slot sideways. Both are true: it travels in
   from the front held `rise` above the floor, so its built-in stoppers clear, and only then drops into the floor slots.
   Same two-phase shape as the lip, for the same reason - the stop between the slide and the drop IS the point. */
const SHELF_FIT = { slide: 120, rise: 10, hold: 350 };
const shelfEnter = (id, base = [0, 0, 0]) => ({
  id,
  at: [base[0], base[1] + SHELF_FIT.rise, base[2]],
  from: [0, 0, SHELF_FIT.slide],
});
const shelfDrop = (id) => ({ id, by: [0, -SHELF_FIT.rise, 0], hold: SHELF_FIT.hold, ease: 'detent' });
/* A CASE EXTENDER STARTS FULLY BEHIND THE RING IT ENGAGES (Astra 2026-10-03: "show the BEGINNING of the dovetail
   engagement accurately"). It first slid on from WALL.coverSlide (60 mm), so on a 185 it appeared already about two
   thirds overlapped and the start of the engagement was never shown. MEASURED 2026-10-03 off the JSON chunk of all 22
   shipped CaseExtender GLBs and their 1H cases (test/lib/glb-spans.mjs): both span exactly +-L/2 in Z on every length
   and width (worst 0.008 mm), so a ring that starts `depth + EXT_CLEAR` behind has its front face EXT_CLEAR behind the
   back face of the ring below. The slide is ~3x longer, so it is paced EXT_PACE slower (the whole ring phase grows by
   ~0.3 s) rather than left to cross 200 mm at the cover's 750 ms. */
const EXT_CLEAR = 15;
const EXT_PACE = 1.4;
/* ---- Side covers (v2609, released 2026-10-10) -------------------------------
   A clip-on decorative panel for the OUTER side wall of a case: its clips hook into the windows in the wall and it
   slides down to lock, no hardware (knowledge pack rules.md "Side covers"). One per exposed side wall, matched to the
   case's height, any width.
   PLACEMENT is the release handoff's, checked there against the case GLBs and carried in measurements.md "Side covers
   (v2609)": the GLB is exported in the LEFT-wall installed pose (face toward -X, clips toward +X), so a left cover sits
   at [-(W*44) + 0.025, 0.4, +4.0] from its case's origin and a right one mirrors it, turned 180 about Y. The same
   offsets for every length and height; +4.0 puts the front edge flush with the case front, the cover being L - 8 long.
   MEASURED here 2026-10-17 off the JSON of all 27 GLBs and their neighbours (test/lib/glb-spans.mjs): every cover is
   5.05 thick about its own X = 0, so it stands 2.5 proud of the wall, and the covers, foot rails, under-table rails,
   wall brackets and extenders beside it are all exactly W*88 wide - nothing stands proud of the plane it slides on.
   THE INSTALL is two moves, the lip's shape: in off the wall (`out`) held `lift` above the seat until the clips enter
   the windows, a beat, then straight down to lock. 3.8 mm is geometric, the float-clip relief plus the lock clip's
   travel (measurements.md), not a guess; `out` is the handoff's suggested 30. */
const SIDE = { x: 0.025, y: 0.4, z: 4.0, out: 30, lift: 3.8, hold: 450 };
/* ---- CABINETS (2026-11-19) ---------------------------------------------------------------------------------------
   Placed from the parts themselves (MODULITH measurements.md, "cabinet door hardware"; Joey confirmed the mount): the
   hinge body's four pegs and the latch side clip's four go OUTWARD through the side walls' front sockets (3.0 x 10 mm,
   3-6 and 14-17 mm back from the case face, 10-20 and 38-48 mm up a ring - the same in the 115, 185 and 240 cases), the
   plates on the wall's inner face, which is 6 mm in for the front 17 mm. The pin axis is 4 mm in from the hinge-side
   outer wall and 4.7 mm in front of the case face. THE DOOR'S SEAT (corrected 2026-11-19, Joey: the claws' C-clips end
   "flush with the back-side of the door" and their fingers "flex in slightly and snap into position"): each pair of
   prongs slides into a matching pocket in the door's back (2.15 deep, the prongs 2.0 thick) around a thin rib, so the
   door's back sits 0.2 mm in front of the case face, flush with the prongs' backs, and its hinge edge 9.525 mm in from
   the outer wall. Measured on the GLBs (1W-1H, voxel interference at 0.2 mm): zero door-claw interference from 3.0 mm
   (the prong tips reach the pocket ends) to beyond 3.7 mm out from the first placement, and the door clip, which moves
   with the door, runs into the side clip past 3.3 mm - so 3.1, where the two latch clips meet face to face with their
   magnet pockets aligned in height and depth. The first placement (back 2.2, edge 6.425) assumed the claws' holes sat
   at the slots' centres; that left the prongs 2 mm behind the door. Its bottom is 3.85 mm up the stack and its
   top 0.15 mm under the stack's top. Offsets below are for a LEFT-hinged door: x from the outer wall named, y from the
   ring's bottom, z from the case face (+ toward the viewer); a right-hinged door is the mirror in x, with the mirrored
   hardware (its letters swapped). Each part is a canonical GLB (gen2-parts branch cabinet-parts); `c` is where that
   GLB's own origin lands. A 1H door takes a knob on its centre hole (a handle's hole pair would reach into the units
   above and below, Joey 2026-11-18); taller doors take the build's handle upright on two holes 44 mm apart. */
const CABINET = {
  hingeBody: { wall: 'hinge', x: 4.249, y: 6.849, z: -4.651 },
  claws: { wall: 'hinge', x: 10.25, y: 13.349, z: 4.449 },
  sideClip: { wall: 'latch', x: -5.976, y: 9.849, z: -9.001 },
  doorClip: { wall: 'latch', x: -11.20, y: 9.849, z: -4.726 },   // rides the door: moved with it by (+3.1, -2.0)
  hingeEdge: 9.525, doorY: 3.85, doorBack: 0.2, pivot: { x: 4.0, z: 4.7 }, handleIn: 21.5, open: 100,
  // per door style: thickness, and how far its face reaches past the hinge edge (Chevron's strip lip)
  // t thickness, lip = how far the face reaches past the hinge edge, cb = the screw head's seat (counterbore floor) behind the face, screw = M3 length
  styles: { essential: { label: 'Essential', t: 5.0, lip: 0, cb: 3.5, screw: 8 }, chevron: { label: 'Chevron', t: 6.5, lip: 1.148, cb: 5.0, screw: 10 } },
  knobs: { deco: { node: 'Knob_Deco', label: 'Deco Knob', h: 31, d: 24 }, blockbar: { node: 'Knob_BlockBar', label: 'BlockBar Knob', h: 22, d: 9 } },
  /* each latch clip holds a 10x2 mm magnet (Joey 2026-11-19), drawn with Magnet_10x2mm (a disc on Z, 0..10 up) turned
     onto X: its centre in the clip's own GLB frame for a LEFT-hinged door (the R clips; x mirrors), and where it comes
     in from. Measured on the canonical GLBs by section and ray, 2026-11-19: the side clip's pocket (10.2 dia, 2.12
     deep) opens on its wall face, so the wall traps the magnet; the door clip's slot (10.2 wide, 2.2 thick) runs out
     to its door face, so the door traps it. Each has a 4 mm hole through the wall that faces the other clip. */
  magnet: { side: { x: -1.12, y: 12, z: 3.1 }, door: { x: 0.5, y: 12, z: -1.17 } },
  /* the optional hinge pin (Joey 2026-11-19): 1.75 mm filament, PETG slides best, pushed down the barrel's 1.93 mm hole
     and cut flush - it strengthens the hinge, smooths it and stops it squeaking. The hole runs up the pivot axis from a
     1 mm floor to the body's open top (body GLB, rays 2026-11-19), so the pin (HingePin_Filament175) is 47 mm long and
     starts `y` above the body's bottom. */
  pin: { y: 1.0, len: 47 },
};
/* the cabinets the stage can draw: a whole-height shell without the advanced interior */
const isCabinet3D = (u, build) => u.fill === 'cabinet' && !(Array.isArray(u.interior) && u.interior.length);
/* the 27 released sizes: the 59 in 0.5H and 1H, the other five collections in 0.5H/1H/1.5H/2H/3H (in half-rows).
   js/rules/bom.js keeps the same table in its side cover rows; test/side-covers.test.mjs holds the stage to that bill. */
const sideCoverHH = L => (L === 59 ? [1, 2] : [1, 2, 3, 4, 6]);
/* THE COVERS ON ONE EXPOSED SIDE OF A UNIT, bottom first, in half-rows (Joey, 2026-12-09). A cover goes on one unit and never
   across two: two units stacked one on the other each take their own, so they still come apart. Within a unit - a case,
   or a case with extenders on it (a cabinet, a tall shelf), which is not taken apart - the cover is as tall as made
   ("i prefer combining case extenders to cases with a taller side cover where possible, it can also ... reenforce the
   structure to make it a bit stiffer which is nice for cabinets"): one cover of the unit's height where that size is made,
   else the fewest made whole-row covers that add up to it, the most even split first and the tallest at the bottom (a 4H
   unit at 185: two 2H; 5H: 3H and 2H; the 59, whose covers stop at 1H: one 1H a level). A unit with no such split (an odd
   half-row height that no cover is made at) gets none: []. Until 2026-12-09 the bill gave a cabinet one 1H cover a level
   whatever its height while the stage drew one tall cover, so a 2H cabinet's list asked for 1H covers the instructions did
   not show. js/generate.js and js/rules/bom.js keep this function alike; test/side-covers.test.mjs holds them together. */
function coverPieces(u, L) {
  const made = sideCoverHH(L);
  if (made.includes(u.hh)) return [u.hh];
  if (!(u.fill === 'shelf' || u.fill === 'cabinet') || u.hh % 2 || u.hh <= 2) return [];
  const rows = made.filter((h) => h % 2 === 0).sort((a, b) => b - a);
  let best = null;
  const walk = (left, from, acc) => {
    if (best && acc.length > best.length) return;
    if (!left) { if (!best || acc.length < best.length || acc[0] - acc[acc.length - 1] < best[0] - best[best.length - 1]) best = acc.slice(); return; }
    for (let k = from; k < rows.length; k++) if (rows[k] <= left) { acc.push(rows[k]); walk(left - rows[k], k, acc); acc.pop(); }
  };
  walk(u.hh, 0, []);
  return best || [];
}

// Amazon affiliate buy links for purchased hardware (Joey's, 2026-07-12) —
// rendered as extra chips after Printables/Thangs in the BOM checklist +
// identify card (links.buy, main.js). Standard magnets suit most builds; the
// N52s hold noticeably harder (people found the standard ones weak) but can
// be too strong for small drawers. Mirrors the planner's HARDWARE_BUY.
// `id` is the ANALYTICS identity of a listing — it rides the buy:hardware:<id>
// event so the dashboard can say WHICH affiliate link converted, not just that
// one did. Keep it stable when a label is reworded (the label is display text,
// the id is data), and keep it in step with the planner's HARDWARE_BUY ids:
// both apps point at the same amzn.to listings, so matching ids let the two
// GoatCounter sites sum into one row.
const BUY = {
  magnets: [
    { id: 'magnet-10x2', label: '10×2 mm', url: 'https://amzn.to/4sesPKm' },
    { id: 'magnet-6x2', label: '6×2 mm', url: 'https://amzn.to/4aH1ASw' },
    { id: 'magnet-n52-10x2', label: 'N52 10×2 strong', url: 'https://amzn.to/4q4JX3Z' },
    { id: 'magnet-n52-6x2', label: 'N52 6×2 strong', url: 'https://amzn.to/49BZyC0' },
  ],
  // the #6 listing IS the 3/4" screw (Joey, 2026-08-23) — the label says so;
  // the id is the analytics identity and stays as it was
  woodScrews: [
    { id: 'woodscrew-6', label: 'Buy #6 × 3/4"', url: 'https://amzn.to/4s487gc' },
    { id: 'woodscrew-8', label: 'Buy #8', url: 'https://amzn.to/4pTWDuq' },
  ],
  // fastens a bolt-on handle to its faceplate — the one REQUIRED buy on an
  // Essential-faceplate build (integrated-grip families need none)
  handleScrews: [
    { id: 'm3-button-head', label: 'Buy M3×6 button head', url: 'https://amzn.to/4x4opHK' },
  ],
  // the purchased one-for-one alternative to printed TPU feet (2026-08-21,
  // confirmed): same count, same support spots, stuck to the flat pads around
  // the slots. Billed INSTEAD of the TPU feet when build.feet === 'adhesive'.
  // id mirrors the planner's HARDWARE_BUY entry (the analytics identity).
  rubberFeet: [
    { id: 'rubber-feet', label: 'Buy rubber feet', url: 'https://amzn.to/4cEanSB' },
  ],
  // the tempered glass cutting boards a Glass Top Cover seats: the two on the kit's listing (Printables 1507379)
  glassBoard: {
    2: [{ id: 'glass-board-7x10', label: 'Buy 7×10 in board', url: 'https://amzn.to/4iMTHNp' }],
    4: [{ id: 'glass-board-14x10', label: 'Buy 14×10 in board', url: 'https://amzn.to/4a1GRZf' }],
  },
};
// Under-table rails bill ONLY the #6 × 3/4" listing: it is the specific
// recommendation (SCREW_UT), not a gauge choice. Wall rows keep both gauges.
BUY.railScrews = [BUY.woodScrews[0]];

// Per-length product pages (2026-07-11 refresh — every collection has its own
// cases/decor pages now, and covers + foot rails got dedicated pages instead
// of funneling to the Table Top Kit bundle).
const LINKS_BY_LEN = {
  /* Shelf inserts AND shelf lips both resolve here: the lips ship INSIDE each
     length's shelf-insert download, so one page per length serves both rows —
     the same shape as covers, where every CL/CU width row linkAs-es a single
     `GEN2 <L> Covers` page (planner data.js). Empty pending Joey's uploads;
     while it is, `links.shelfInsert` is null, `add()` writes no `links` key and
     the rows read exactly as they do today.
     ⚠ NO 185 FALLBACK, unlike `cases`/`decor`/`extender` below. Those fall back
     because all six lengths exist; here a missing entry means "not published
     for this length", and inheriting 185's page would hand a 240 buyer the
     wrong download. Absent must stay absent. */
  shelfInsert: {
    59:  { p: 'https://www.printables.com/model/1828405-gen2-59-shelf-inserts', t: 'https://than.gs/m/1595944', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-shelf-inserts' },
    115: { p: 'https://www.printables.com/model/1828408-gen2-115-shelf-inserts', t: 'https://than.gs/m/1595952', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-shelf-inserts' },
    165: { p: 'https://www.printables.com/model/1828409-gen2-165-shelf-inserts', t: 'https://than.gs/m/1595957', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-shelf-inserts' },
    185: { p: 'https://www.printables.com/model/1828395-gen2-185-shelf-inserts', t: 'https://than.gs/m/1595956', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-shelf-inserts' },
    240: { p: 'https://www.printables.com/model/1828410-gen2-240-shelf-inserts', t: 'https://than.gs/m/1595955', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-shelf-inserts' },
    270: { p: 'https://www.printables.com/model/1828411-gen2-270-shelf-inserts', t: 'https://than.gs/m/1595953', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-shelf-inserts' },
  },
  cases: {
    59:  { p: 'https://www.printables.com/model/1658749-gen2-59-cases-all', t: 'https://than.gs/m/1535454', m: 'https://makerworld.com/en/models/3092550-gen2-59-cases-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-cases-all' },
    115: { p: 'https://www.printables.com/model/1658744-gen2-115-cases-all', t: 'https://than.gs/m/1535435', m: 'https://makerworld.com/en/models/3092499-gen2-115-cases-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-cases-all' },
    165: { p: 'https://www.printables.com/model/1658722-gen2-165-cases-all', t: 'https://than.gs/m/1535457', m: 'https://makerworld.com/en/models/3092414-gen2-165-cases-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-cases-all' },
    185: { p: 'https://www.printables.com/model/1658700-gen2-185-cases-all', t: 'https://than.gs/m/1535455', m: 'https://makerworld.com/en/models/3092219-gen2-185-cases-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-cases-all' },
    240: { p: 'https://www.printables.com/model/1658608-gen2-240-cases-all', t: 'https://than.gs/m/1535459', m: 'https://makerworld.com/en/models/3091292-gen2-240-cases-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-cases-all' },
    270: { p: 'https://www.printables.com/model/1658688-gen2-270-cases-all', t: 'https://than.gs/m/1535458', m: 'https://makerworld.com/en/models/3092111-gen2-270-cases-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-cases-all' },
  },
  /* Case extenders — the 1H rings a shelf (and, when the doors land, a cabinet)
     stacks above its case to reach height. PUBLISHED products, unlike the shelf
     insert and lip: these carry real links and no "coming soon" note.
     ⚠ THANGS ONLY WHERE A PAGE HOLDS THE FILE. Thangs has two extender pages, both read in the Thangs API
     2026-12-21: GEN2 59 - Case Extenders (1504074: the 59's 1W and 2W, all the 59 bills) and GEN2 115 - Case
     Extenders (1504075: 1W and 2W only, of the 115's four). So the 59 carries `t` here, the 115's 1W and 2W
     take it by width (EXTENDER_THANGS_BY_WIDTH, below), and every other extender has none: inventing one
     would mint a dead Thangs URL. The store split-button omits stores that don't carry a part, so a row honestly
     offers only the stores that have it. Cults 3D carries all six: five since 2026-11-29, the
     59 since 2026-12-02 (its 1W and 2W extenders; the 59 collection has no wider case). */
  extender: {
    59:  { p: 'https://www.printables.com/model/1563420-gen2-59-case-extenders', t: 'https://than.gs/m/1504074', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-case-extenders' },
    115: { p: 'https://www.printables.com/model/1563509-gen2-115-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-case-extenders' },
    165: { p: 'https://www.printables.com/model/1710717-gen2-165-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-case-extenders' },
    185: { p: 'https://www.printables.com/model/1706520-gen2-185-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-case-extenders' },
    240: { p: 'https://www.printables.com/model/1702093-gen2-240-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-case-extenders' },
    270: { p: 'https://www.printables.com/model/1706499-gen2-270-case-extenders', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-case-extenders' },
  },
  decor: {
    59:  { p: 'https://www.printables.com/model/1070454-gen2-59-decor-drawers-all', t: 'https://than.gs/m/1481534', m: 'https://makerworld.com/en/models/2364145-gen2-59-decor-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-decor-drawers-all' },
    115: { p: 'https://www.printables.com/model/1307794-gen2-115-decor-drawers-all', t: 'https://than.gs/m/1158598', m: 'https://makerworld.com/en/models/755457-gen2-115-decor-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-decor-drawers-all' },
    165: { p: 'https://www.printables.com/model/1100978-gen2-165-decor-drawers-all', t: 'https://than.gs/m/1493950', m: 'https://makerworld.com/en/models/861753-gen2-165-decor-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/gen2-165-1w-0-5h-decor-drawer' },
    185: { p: 'https://www.printables.com/model/964551-gen2-185-decor-drawers-all', t: 'https://than.gs/m/1116945', m: 'https://makerworld.com/en/models/1253173-gen2-185-decor-drawers-all', c: 'https://cults3d.com/en/3d-model/home/gen2-decor-drawers-standard' },
    240: { p: 'https://www.printables.com/model/1322479-gen2-240-decor-drawers-all', t: 'https://than.gs/m/1360074', m: 'https://makerworld.com/en/models/1516607-gen2-240-decor-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-decor-drawers-all' },
    270: { p: 'https://www.printables.com/model/1062961-gen2-270-decor-drawers-all', t: 'https://than.gs/m/1171387', m: 'https://makerworld.com/en/models/1938424-gen2-270-decor-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-drawers-large' },
  },
  /* Gridfinity Decor drawers - the first MODULITH-named pages (Joey 2026-09-18):
     `MODULITH <L> Gridfinity Decor Drawers`, one per Collection. EMPTY until they
     are published, and deliberately NO 185 fallback: absent means "not published
     for this length", so the row reads "coming soon" instead of opening the wrong
     download. Fill all five when the Printables URLs exist (mirror the planner's
     LINK_OVERRIDES in the same commit). */
  gridfinity: {},
  /* Filament Sample Chip Drawers (2026-11-07): `MODULITH <L> Classic Filament
     Sample Chip Drawers` and `MODULITH <L> Decor ...`, a page per style per
     collection (Joey: "page per style per length"), each carrying the chip.
     Live 2026-11-09, mirroring the planner's LINK_OVERRIDES; still NO fallback. */
  chipsClassic: {
    59:  { p: 'https://www.printables.com/model/1907113-modulith-59-classic-filament-sample-chip-drawers', t: 'https://than.gs/m/1654495', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-classic-filament-sample-chip-drawers' },
    115: { p: 'https://www.printables.com/model/1907116-modulith-115-classic-filament-sample-chip-drawers', t: 'https://than.gs/m/1654501', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-classic-filament-sample-chip-drawers' },
    165: { p: 'https://www.printables.com/model/1907120-modulith-165-classic-filament-sample-chip-drawers', t: 'https://than.gs/m/1654504', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-classic-filament-sample-chip-drawers' },
    185: { p: 'https://www.printables.com/model/270907-modulith-185-classic-filament-sample-chip-drawers', t: 'https://than.gs/m/1269482', c: 'https://cults3d.com/en/3d-model/tool/gen2-filament-drawer-standard' },
    240: { p: 'https://www.printables.com/model/1347965-modulith-240-classic-filament-sample-chip-drawers', t: 'https://than.gs/m/1378551', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-classic-filament-sample-chip-drawers' },
    270: { p: 'https://www.printables.com/model/1907129-modulith-270-classic-filament-sample-chip-drawers', t: 'https://than.gs/m/1654510', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-classic-filament-sample-chip-drawers' },
  },
  chipsDecor: {
    59:  { p: 'https://www.printables.com/model/1907114-modulith-59-decor-filament-sample-chip-drawers', t: 'https://than.gs/m/1654499', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-decor-filament-sample-chip-drawers' },
    115: { p: 'https://www.printables.com/model/1907118-modulith-115-decor-filament-sample-chip-drawers', t: 'https://than.gs/m/1654502', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-decor-filament-sample-chip-drawers' },
    165: { p: 'https://www.printables.com/model/1907121-modulith-165-decor-filament-sample-chip-drawers', t: 'https://than.gs/m/1654505', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-decor-filament-sample-chip-drawers' },
    185: { p: 'https://www.printables.com/model/1189655-modulith-185-decor-filament-sample-chip-drawers', t: 'https://than.gs/m/1268614', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-filament-drawer-standard' },
    240: { p: 'https://www.printables.com/model/1347927-modulith-240-decor-filament-sample-chip-drawers', t: 'https://than.gs/m/1378535', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-decor-filament-sample-chip-drawers' },
    270: { p: 'https://www.printables.com/model/1907133-modulith-270-decor-filament-sample-chip-drawers', t: 'https://than.gs/m/1654511', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-decor-filament-sample-chip-drawers' },
  },
  /* Classic Open Bin Drawers (2026-12-04): `MODULITH <L> Classic Open Bin Drawers`, one page per collection, live,
     mirroring the planner's LINK_OVERRIDES; NO fallback, as for the chips. */
  openBin: {
    59:  { p: 'https://www.printables.com/model/1940646-modulith-59-classic-open-bin-drawers', t: 'https://than.gs/m/1673067', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-classic-open-bin-drawers' },
    115: { p: 'https://www.printables.com/model/1940653-modulith-115-classic-open-bin-drawers', t: 'https://than.gs/m/1673069', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-classic-open-bin-drawers' },
    165: { p: 'https://www.printables.com/model/1940655-modulith-165-classic-open-bin-drawers', t: 'https://than.gs/m/1673070', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-classic-open-bin-drawers' },
    185: { p: 'https://www.printables.com/model/1940596-modulith-185-classic-open-bin-drawers', t: 'https://than.gs/m/1672784', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-classic-open-bin-drawers' },
    240: { p: 'https://www.printables.com/model/1940657-modulith-240-classic-open-bin-drawers', t: 'https://than.gs/m/1673075', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-classic-open-bin-drawers' },
    270: { p: 'https://www.printables.com/model/1940658-modulith-270-classic-open-bin-drawers', t: 'https://than.gs/m/1673080', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-classic-open-bin-drawers' },
  },
  classic: { // Thangs pages mirrored from the planner 2026-07-12 (240 new); the 59 page since 2026-11-18.
             // `c:` on 115 and 270 since 2026-12-02, when their old GEN2 Cults pages were updated in place
             // to the MODULITH sets (same Cults ids, so the old addresses).
    59:  { p: 'https://www.printables.com/model/234780-gen2-59-classic-drawers-all', t: 'https://than.gs/m/1661209', m: 'https://makerworld.com/en/models/2364890-gen2-59-classic-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-classic-drawers-all' },
    115: { p: 'https://www.printables.com/model/1143243-gen2-115-classic-drawers-all', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20115%20Classic%20Drawers-1069181', m: 'https://makerworld.com/en/models/755424-gen2-115-classic-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/gen2-drawers-medium' },
    165: { p: 'https://www.printables.com/model/625776-gen2-165-classic-drawers-all', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20165%20Classic%20Drawers-1044262', m: 'https://makerworld.com/en/models/922620-gen2-165-classic-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-classic-drawers-all' },
    // no MakerWorld url — the 185 classic-drawers page was withdrawn 2026-07-25
    // (Joey). The row falls back to Printables and MakerWorld is simply omitted
    // from its ▾, which is the designed behaviour for a store without the part.
    185: { p: 'https://www.printables.com/model/278293-gen2-185-classic-drawers-all', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20185%20-%20Classic%20Drawers-1042322', c: 'https://cults3d.com/en/3d-model/tool/gen2-modular-drawers-standard' },
    240: { p: 'https://www.printables.com/model/1324538-gen2-240-classic-drawers-all', t: 'https://than.gs/m/1360091', m: 'https://makerworld.com/en/models/1516621-gen2-240-classic-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-classic-drawers-all' },
    270: { p: 'https://www.printables.com/model/1164306-gen2-270-classic-drawers-all', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Drawers%20-%20Large-1093398', m: 'https://makerworld.com/en/models/1938234-gen2-270-classic-drawers-all', c: 'https://cults3d.com/en/3d-model/tool/gen2-slim-drawers-large' },
  },
  covers: { // Thangs pages added 2026-07-12
    59:  { p: 'https://www.printables.com/model/1777881-gen2-59-cover', t: 'https://than.gs/m/1574324', m: 'https://makerworld.com/en/models/3094116-gen2-59-covers', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-covers' },
    115: { p: 'https://www.printables.com/model/1777837-gen2-115-cover', t: 'https://than.gs/m/1574330', m: 'https://makerworld.com/en/models/3093900-gen2-115-covers', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-covers' },
    165: { p: 'https://www.printables.com/model/1774498-gen2-165-covers', t: 'https://than.gs/m/1574320', m: 'https://makerworld.com/en/models/3094016-gen2-165-covers', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-covers' },
    185: { p: 'https://www.printables.com/model/1777844-gen2-185-cover', t: 'https://than.gs/m/1574319', m: 'https://makerworld.com/en/models/3093827-gen2-185-covers', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-covers' },
    240: { p: 'https://www.printables.com/model/1777846-gen2-240-cover', t: 'https://than.gs/m/1574326', m: 'https://makerworld.com/en/models/3094065-gen2-240-covers', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-covers' },
    270: { p: 'https://www.printables.com/model/1777849-gen2-270-cover', t: 'https://than.gs/m/1574325', m: 'https://makerworld.com/en/models/3094095-gen2-270-covers', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-covers' },
  },
  fr: { // no 59 — that collection has no foot rails. Thangs pages added 2026-07-12
    115: { p: 'https://www.printables.com/model/1777819-gen2-115-foot-rails', t: 'https://than.gs/m/1574331', m: 'https://makerworld.com/en/models/3093882-gen2-115-foot-rails', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-foot-rails' },
    165: { p: 'https://www.printables.com/model/1775386-gen2-165-foot-rails', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20165%20Foot%20Rails-1574329', m: 'https://makerworld.com/en/models/3093999-gen2-165-foot-rails', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-foot-rails' },
    185: { p: 'https://www.printables.com/model/1777823-gen2-185-foot-rails', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20185%20Foot%20Rails-1574328', m: 'https://makerworld.com/en/models/3093787-gen2-185-foot-rails', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-foot-rails' },
    240: { p: 'https://www.printables.com/model/1777826-gen2-240-foot-rails', t: 'https://than.gs/m/1574322', m: 'https://makerworld.com/en/models/3094051-gen2-240-foot-rails', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-foot-rails' },
    270: { p: 'https://www.printables.com/model/1777830-gen2-270-foot-rails', t: 'https://than.gs/m/1574327', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-foot-rails' },
  },
  /* Side covers (v2609): one page per collection on each store, both live 2026-10-10 (the ids are the site ticket
     TICKET-side-covers-2026-10-10.md's and the vault's decisions.md "Side covers"; js/workspaces/parts.js carries the
     same six until the planner's catalog is re-vendored). NO 185 fallback: every length has its own page. */
  sideCover: {
    59:  { p: 'https://www.printables.com/model/1872093-modulith-59-side-covers', t: 'https://than.gs/m/1619983', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-side-covers' },
    115: { p: 'https://www.printables.com/model/1872105-modulith-115-side-covers', t: 'https://than.gs/m/1619981', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-side-covers' },
    165: { p: 'https://www.printables.com/model/1872112-modulith-165-side-covers', t: 'https://than.gs/m/1619978', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-side-covers' },
    185: { p: 'https://www.printables.com/model/1872115-modulith-185-side-covers', t: 'https://than.gs/m/1619982', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-side-covers' },
    240: { p: 'https://www.printables.com/model/1872120-modulith-240-side-covers', t: 'https://than.gs/m/1619980', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-side-covers' },
    270: { p: 'https://www.printables.com/model/1872123-modulith-270-side-covers', t: 'https://than.gs/m/1619979', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-side-covers' },
  },
  // Renamed on BOTH platforms 2026-07-29 ("… Tabletop Starter Kit"); the model
  // ids are unchanged, so the old slugs still 301/resolve — these are canonical.
  kit: {
    115: { p: 'https://www.printables.com/model/1146353-gen2-115-tabletop-starter-kit', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20115%20Tabletop%20Starter%20Kit-1245167', c: 'https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-medium' },
    165: { p: 'https://www.printables.com/model/1124278-gen2-165-tabletop-starter-kit', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20165%20Tabletop%20Starter%20Kit-1233752', c: 'https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-mini' },
    185: { p: 'https://www.printables.com/model/1118906-gen2-185-tabletop-starter-kit', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20185%20Tabletop%20Starter%20Kit-1231757', c: 'https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-standard' },
    240: { p: 'https://www.printables.com/model/1324501-gen2-240-tabletop-starter-kit', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20240%20Tabletop%20Starter%20Kit-1360073', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-tabletop-starter-kit' },
    270: { p: 'https://www.printables.com/model/1163955-gen2-270-tabletop-starter-kit', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20270%20Tabletop%20Starter%20Kit-1253780', c: 'https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-large' },
  },
  // Wall mount: ONE universal brackets page serves every length (2026-07-12,
  // Joey — the 1W/2W/3W sections are shared hardware; per-length pages retired).
  // Kept per-length for shape consistency; LINKS.wall carries the same page.
  wall: {
    59:  { p: 'https://www.printables.com/model/1777719-gen2-wall-mount-brackets', t: 'https://than.gs/m/1574321', c: 'https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets' },
    115: { p: 'https://www.printables.com/model/1777719-gen2-wall-mount-brackets', t: 'https://than.gs/m/1574321', c: 'https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets' },
    165: { p: 'https://www.printables.com/model/1777719-gen2-wall-mount-brackets', t: 'https://than.gs/m/1574321', c: 'https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets' },
    185: { p: 'https://www.printables.com/model/1777719-gen2-wall-mount-brackets', t: 'https://than.gs/m/1574321', c: 'https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets' },
    240: { p: 'https://www.printables.com/model/1777719-gen2-wall-mount-brackets', t: 'https://than.gs/m/1574321', c: 'https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets' },
    270: { p: 'https://www.printables.com/model/1777719-gen2-wall-mount-brackets', t: 'https://than.gs/m/1574321', c: 'https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets' },
  },
  rail: { // all six lengths have real pages (2026-07-12) AND real GLBs — UT
          // GENERATES for every collection (2026-07-19 batches).
          // Thangs renamed all six to "GEN2 Under Table Rails - <L>" 2026-07-29
          // (old names: SMALL/MEDIUM/165/STANDARD/240 Lite/LARGE). Ids unchanged
          // — Thangs resolves by the trailing id, so this is canonicalisation.
          // Printables rails pages were NOT renamed in that cycle.
    59:  { p: 'https://www.printables.com/model/1053797-gen2-rails-59-small', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%2059-1165763', m: 'https://makerworld.com/en/models/3093597-gen2-under-table-rails-59', c: 'https://cults3d.com/en/3d-model/tool/modulith-59-under-table-rails' },
    115: { p: 'https://www.printables.com/model/1053795-gen2-rails-115-medium', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20115-1165720', m: 'https://makerworld.com/en/models/755511-gen2-under-table-rails-115', c: 'https://cults3d.com/en/3d-model/tool/modulith-115-under-table-rails' },
    165: { p: 'https://www.printables.com/model/1053557-gen2-rails-165-mini', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20165-1165793', m: 'https://makerworld.com/en/models/939507-gen2-under-table-rails-165', c: 'https://cults3d.com/en/3d-model/tool/modulith-165-under-table-rails' },
    185: { p: 'https://www.printables.com/model/1052357-gen2-rails-185-standard', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20185-1163830', m: 'https://makerworld.com/en/models/2199580-gen2-under-table-rails-185', c: 'https://cults3d.com/en/3d-model/tool/modulith-185-under-table-rails' },
    240: { p: 'https://www.printables.com/model/1322484-gen2-rails-240', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20240-1360077', m: 'https://makerworld.com/en/models/1516579-gen2-under-table-rails-240', c: 'https://cults3d.com/en/3d-model/tool/modulith-240-under-table-rails' },
    270: { p: 'https://www.printables.com/model/1053793-gen2-rails-270-large', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20270-1165816', m: 'https://makerworld.com/en/models/1938132-gen2-under-table-rails-270', c: 'https://cults3d.com/en/3d-model/tool/modulith-270-under-table-rails' },
  },
};
/* A Case Extender page that holds FEWER widths than its length bills (2026-12-21): Thangs' GEN2 115 - Case Extenders
   (1504075) has the 115's 1W and 2W, not its 3W and 4W (the Thangs API that day). Those two widths take its `t`; the
   others keep the length's links without it. Mirrors the planner's exact-name LINK_OVERRIDES entries in data.js. */
const EXTENDER_THANGS_BY_WIDTH = { 115: { widths: [1, 2], t: 'https://than.gs/m/1504075' } };
function extenderLinks(lengthLinks, L, w) {
  const x = EXTENDER_THANGS_BY_WIDTH[L];
  return x && x.widths.includes(w) ? { ...lengthLinks, t: x.t } : lengthLinks;
}

// Instruction colors are a K'nex-style identification palette: one distinct
// saturated hue per part TYPE so it's obvious what each piece is. Cases stay
// dark (Joey's one rule); L/R mirror pairs are single types so they already
// share a color (QuickLock, Stopper); the two-layer parts sit in a light/dark
// family (CoverL/U green, FootrailL/U blue). Users can still switch to their
// own filament colors via the identify card.
const COLORS = {
  Case: '#34373c',        // dark charcoal — kept ("black")
  Drawer: '#e8433a',      // red
  Faceplate: '#f2911f',   // orange
  Handle: '#f6cf2b',      // yellow
  CoverL: '#34a85a',      // green — lower cover
  CoverU: '#8bd14e',      // lime — upper cover
  FootrailL: '#2f7fd6',   // blue — lower rail
  FootrailU: '#45c8e0',   // cyan — upper rail
  QuickLock: '#12b5a8',   // teal (L & R share)
  Foot: '#8b5cf0',        // purple
  Stopper: '#d84fb0',     // magenta (L & R share)
  MagnetClip: '#b06a3c',  // brown
  Magnet: '#b8bcc4',      // silver
  BackCover: '#5b6ee1',   // indigo — faceplate back cover (optional)
  Accent: '#25316e',      // deep navy — EdgeLabel/Classic Pro accent panel
  Label: '#eef0f4',       // near-white — the universal swap-in label card
  Bracket: '#8792a2',     // steel — wall bracket
  Screw: '#d5dae1',       // light steel — wood screw
  Rail: '#2f7fd6',        // blue — under-table rail (footrails never coexist with it)
};
/* Shelf colours ride in CONDITIONALLY (see the manifest's `colors`), exactly
   like FootAdhesive: a build with no shelf must emit the palette it always did,
   or all ten official-kit goldens move for a part they do not contain.
   Both get their own key rather than borrowing Drawer's — a mixed board lists
   shelves and drawers side by side, and two rows sharing a chip is precisely
   the confusion the identification palette exists to prevent. */
const SHELF_COLORS = {
  ShelfInsert: '#7ad1c0',  // pale teal — the shelf plate
  ShelfLip: '#f26d5b',     // coral — the optional front lip
};
/* The case extender rides in conditionally too, for the same golden-stability
   reason. It gets its OWN type and hue rather than sharing the case's, which
   was the first instinct and is wrong three ways in this codebase: `imgFor`'s
   plate-pose table keys the confirmed CASE print pose off `type === 'Case'`
   (an extender would silently inherit a pose nobody has verified), the part
   preview picks its row by type and FAILS CLOSED on anything but one match (a
   tall shelf would offer two 'Case' rows), and the cover badge sums 'Case'
   quantities, so a 6H shelf would advertise itself as "6 CASES".
   Slate blue-grey: reads as structure next to the dark case without colliding
   with FootrailL/U blue-cyan, QuickLock teal or the insert's pale teal. */
const EXTENDER_COLOR = { CaseExtender: '#7d8496' };
/* The side cover rides in conditionally like the shelf parts. It is a large panel on the outside of the build, so it
   must not read as a case, a cover or a drawer front. Raspberry (Joey, 2026-10-18), replacing the first pink #ff9ec4:
   CIEDE2000 18.3 from the nearest part colour (the stopper's magenta) for normal vision, and at least 9 from every part
   colour under deuteranopia and tritanopia (Machado 2009 simulation), where the pink fell to 2.5 from the shelf insert
   for deuteranopes. Under protanopia it nears the adhesive feet's grey (2.0), a colour only stick-on-feet builds emit.
   Against the light stage it holds 5.1:1 on the background and 4.3:1 on the floor (the pink: 1.7:1 and 1.4:1); the
   dark stage loses some, 3.2:1 and 2.2:1 (the pink: 9.9:1 and 6.7:1). One colour for the whole part: the FACE zone
   follows the body in the identification palette, as every zone does. */
const SIDE_COVER_COLOR = { SideCover: '#c2185b' };
/* a cabinet's optional hinge pin rides in conditionally too: a length of filament, drawn near-black like the PETG Joey
   shows in it (2026-11-19) */
const CABINET_COLORS = { HingePin: '#1d1f24' };
/* Push-Click's three printed pieces share one amber (2026-12-18). It rides in only when a drawer chose push-click,
   like the shelf and side-cover colours above, so a build without it emits exactly the palette it always did and the
   kit goldens hold. af64a2f first put it in COLORS and so churned all 40 goldens by one line; this undoes that.
   Latch is the BOUGHT PR-001 (2026-12-19): purchased hardware like Magnet and Screw, so it is colour-locked and always
   renders this near-black - the real part is black (Joey's photos), and darker than the case's charcoal so it still
   reads against it on the light stage. */
const PUSHCLICK_COLOR = { PushClick: '#c2772e', Latch: '#18191b' };
/* THE PR-001 LATCH IN THE CASE (2026-12-19), in the latch GLBs' shared frame (derive_pushclick.py pr001_parts: plunger
   toward +Z, the case front; the model is the plunger at FULL extension).
   - z: the housing's flange back face (z 1.437 in that frame) seats on the shoulder where the case's 11.0 x 7.2
     aperture steps down to the 8.0 channel, measured in the stage at z -89.60 on a 185 (raycast at the aperture,
     2026-12-19; vault measurements.md: the shoulder is back face - 2.89). So the frame sits at -91.04 + dz.
     Three things agree with that seat and none was fitted to it: the model's snap barbs catch 2.0 behind the
     flange, the channel's own length (2.01); its flange front then sits 0.30 behind the retainer's back face
     (-86.30), so the retainer caps it; and the body stands 9 mm proud of the back face, as in Joey's photos.
   - y: centred on the aperture, 6.76 above the seat the retainer and carrier share (z 42.6 vs 35.84 on a 1H, the
     vault's fit check). The housing is 6.9 tall with its origin at its bottom.
   - the PLUNGER rests at FULL extension, claws out: the latch as it comes, and as it stands whenever the drawer is
     out (Joey 2026-12-19: pushed back it "looks like it's missing the claw part" - its jaws sank into the housing).
     Joey's caliper reads the carrier-to-retainer gap at 0 pushed fully in, 2.75 latched and 7.00 released; the
     stage's drawer-home gap is 0.30, so the plunger's tongue (z 5.40) meets the folded striker's apex 6.26 out from
     home (`meet`). With the drawer home the apex therefore sits inside the open claws - a state nobody can see, inside
     a closed case; the cycle step, which shows the latch through a see-through case, opens the drawer before the
     case clears and closes it only after the case is solid again. The plunger's 7.0 of room in the housing is also
     what the caliper measured end to end. */
const PC_LATCH = { z: -91.04, dy: 6.76 - 3.45, meet: 6.26 };
/* The PR-001's two CLAW ARMS, cut free of the plunger's core (derive_pushclick.py PR001_JAW_CUT_Z / _PIVOT_X: change both
   together) so the cycle can close them on the striker (Joey 2026-12-19: "animate the claw part flexing and closing around
   the striker"). Each turns about Y through the middle of its root. CLOSE 20 deg brings the claws' outside in to
   +-4.03, about the 7.9 body - the latch's closed look in Joey's photo - and the hooks to +-1.52, round the striker's
   narrow neck; the left (-x) arm closes with +CLOSE, the right with -CLOSE. Illustrative, like the model. */
const PC_JAW = { axis: [0, 1, 0], pivots: [[-2.508, 0, 5.02], [2.508, 0, 5.02]], close: 20 };
// the 2H Decor drawer's 2 mm forward nudge (the drawer loop's drwFwd, Joey-verified 2026-07-06); it brings that drawer's
// striker 2 mm nearer the latch, so its cycle meets the plunger 2 mm sooner
const drawerFwdOf = u => (u.fill !== 'classic' && u.hh === 4 ? 2 : 0);

// ---- official-kit build migrations -----------------------------------------
// Official kits (builds/<id>.json) commit a planner build to the repo forever —
// their printed links (Printables descriptions, QR codes) must outlive format
// changes. RULE: changes to the planner build format must be ADDITIVE — new
// optional fields only. Anything else must bump the exporter's buildVersion
// and add a case here that upgrades older committed files in place (each case
// falls through to the next, so v1 → v2 → v3 chains). Returning null = the
// file is NEWER than this viewer knows, which only happens on a stale cached
// deploy → the caller tells the user to refresh. Lives here (not main.js) so
// the golden tests exercise the real migration code.
export function migrateOfficialBuild(b, v) {
  switch (v) {
    case 1: return b;   // current planner serializeBuild() shape
    default: return null;
  }
}

/* THE BED LIMIT ON SECTIONAL PARTS (2026-10-19). The under-table rails and the wall brackets come in interchangeable
   widths and are tiled greedy, biggest-first, over each run - and the parts list (js/rules/bom.js railSections /
   wallSections, the planner's own rule) caps the width at what the chosen printer's bed prints. Until now the generator
   always reached for 4W, so on a Core One L (300 x 300) an 11W under-table row was billed 3W+3W+3W+2W while the model
   showed 4W+4W+3W - a user's report, 2026-10-19 (docs/redesign/DECISIONS.md). The limits are the bill's own rules,
   restated here against the catalog so the three views agree:
     rail    = the widest of railWidths whose section (w x 88 by the length) fits the bed either way round, never
               below 1 (bom.js maxRailW); no bed = 4. A record's own railMaxW caps it further, whatever the bed
               (schema.js BUILD_FIELDS): the under-table kits carry 2 since 2026-10-31.
     bracket = GEN2.wallMount.maxW(bed): 3 with no bed or the diagonal trick, else 2 or 1.
   The foot rails and the covers are NOT bed-limited: they exist in 1W and 2W only and both sides tile them with the
   brick stagger (brickTiling / tilesLower / tilesUpper), so a bed changes nothing there.
   `catalog` is the planner's GEN2 catalog (js/catalog/data.js: printers, railWidths, units.widthMM, wallMount.maxW).
   generateManifest takes it in `opts.catalog`, and reaches for the page's global GEN2 when none is passed (the catalog
   is a classic script every module reads that way); node tests pass theirs, or pass none and get the unlimited tiling
   the goldens were recorded with. */
const UNLIMITED = { rail: 4, bracket: 3 };
export function bedOfBuild(build, catalog) {
  if (!build || !catalog || !build.printer || build.printer === 'any') return null;
  if (build.printer === 'custom') { const x = Number(build.customBed?.x), y = Number(build.customBed?.y); return x > 0 && y > 0 ? { x, y } : null; }
  const p = (catalog.printers || []).find((q) => q.id === build.printer);
  return p && p.x ? { x: p.x, y: p.y } : null;
}
export function bedLimits(build, catalog) {
  const bed = bedOfBuild(build, catalog);
  // a kit file and a #build= link reach the generator unsanitized, so only a whole width counts as a cap: anything else would tile by NaN
  const capped = (limits) => (Number.isInteger(build?.railMaxW) && build.railMaxW >= 1 ? { ...limits, rail: Math.min(limits.rail, build.railMaxW) } : limits);
  if (!bed) return capped({ ...UNLIMITED });
  const len = +build.length || 0, unit = catalog.units?.widthMM || 88;
  const fits = (fw, fl) => (fw <= bed.x && fl <= bed.y) || (fw <= bed.y && fl <= bed.x);
  let rail = 1;
  for (const w of catalog.railWidths || [1, 2, 3, 4]) if (fits(w * unit, len)) rail = Math.max(rail, w);
  const bracket = typeof catalog.wallMount?.maxW === 'function' ? catalog.wallMount.maxW(bed) : UNLIMITED.bracket;
  return capped({ rail, bracket });
}
const pageCatalog = () => (typeof GEN2 !== 'undefined' ? GEN2 : null);   // eslint-disable-line no-undef

export function generateManifest(build, opts = {}) {
  const errors = [], warnings = [];
  if (!build || !Array.isArray(build.placed) || !build.placed.length)
    return { errors: ['This link has no build in it.'], warnings, manifest: null };
  const limits = bedLimits(build, opts.catalog === undefined ? pageCatalog() : opts.catalog);
  const isWall = build.mount === 'wall';
  const isUT = build.mount === 'under-table';
  const hangs = isWall || isUT; // both hang top-down from a mounting surface
  // stoppers the user has removed (viewer options menu / per-part remove). Key
  // = "<plannerUnitId>:<localColumn>" — one key drops the L+R pair for one 1W of
  // a drawer. Shared verbatim with the planner so removals round-trip.
  const removedStoppers = new Set(build.removedStoppers || []);
  const stopperOff = (u, c) => removedStoppers.has(`${u.id}:${c - u.col}`);

  /* REQUIREMENT FACTS this generator knows and the shared classifier does not.
     The policy - what makes a Cover Lower core, option or enhancement - lives
     in the vendored contract and in the planner's buildCoverItems(); this file
     only establishes the FACTS and hands them over:
       - does any top cover run need the staggered two-layer tiling?  A run of
         3W+ tiles 1W+2W with offset seams and the lower layer ties the sections
         together (the same rule the planner's brickTiling() encodes as
         lowerOptional === false). 1W and 2W are a single piece per layer.
       - are there any drawer stoppers? They seat INTO the Cover Lower.
     Both are resolved lazily, after units/runs exist, via coverReq(). */
  const REQ_MOUNT = { 'under-table': 'under-table', wall: 'wall', tabletop: 'tabletop' }[build.mount] || build.mount;
  const mountCore = (obligationId) => ({
    requirement: REQ.core(obligationId),
    basis: REQ.basis('mount', REQ_MOUNT, 'build'),
  });
  let coverFacts = null;   // { staggerRequired, hasStoppers } - filled once units exist
  // stoppers are recommended and removable; omitting them keeps every selected capability intact
  const STOPPER_REQ = { requirement: REQ.enhancement('drawer.retention') };
  const coverReq = (layer) => {
    if (layer === 'upper') return { requirement: REQ.core('top.enclosure') };
    const f = coverFacts || { staggerRequired: false, hasStoppers: false };
    const reasons = [];
    if (f.staggerRequired) reasons.push(Object.assign(REQ.core('top.enclosure'), { basis: REQ.basis('cover.layout', 'staggered', 'build') }));
    if (f.hasStoppers) reasons.push(Object.assign(REQ.option('drawer.stopper.seat', 'drawer.stoppers'), { basis: REQ.basis('drawer.stoppers', 'on', 'build') }));
    if (!reasons.length) reasons.push(REQ.enhancement('top.rigidity'));
    return REQ.resolveReasons(reasons);
  };
  // wallStagger = one connected staggered cover across the whole top row (built
  // and hung as a unit); false = per-column cover on each top case.
  const isStaggered = isWall && !!build.wallStagger;
  if (build.mount !== 'tabletop' && !hangs)
    errors.push(`"${build.mount}" mounts aren't supported yet · tabletop, wall, and under-table builds for now.`);
  // ---- collection depth (165 vs 185) --------------------------------------
  // node names key off L; depth-referenced SHARED hardware shifts by ±dz. See
  // the COLL table comment for the geometry. coll falls back to 185 so an
  // unknown collection reports the error above without crashing the placement.
  const L = build.length;
  if (!COLL[L])
    errors.push(`The ${L} collection isn't in the 3D part library yet · 59, 115, 165, 185, 240 and 270 builds for now.`);
  const coll = COLL[L] || COLL[185];
  const depth = coll.depth;
  const dz = (185 - depth) / 2;                       // 0 for 185, 10 for 165 — each case face moves this toward center (negative for 240/270: faces move outward)
  CAM_DEPTH = Math.max(DEPTH, depth);                 // camera size floor follows the deepest dimension
  // deep collections need a longer runway than the 185-tuned constants: slide
  // offsets must clear the part's own depth or the enter starts inside the
  // final volume. 165/185 keep their calibrated values exactly.
  const slideBack = -Math.max(170, depth - 15);       // covers/FR-U/settle-from-behind reach
  const wallFwd = Math.max(WALL.lowerFwd, depth + 40);// wall lower-row slide-in reach
  const extSlide = depth + EXT_CLEAR;                 // a ring's slide-on: from fully clear behind the ring below (EXT_CLEAR)
  // How far the Drawers step pops the demo drawer forward. The magnet clip
  // rides the drawer's BACK (z −83 + dz), so the pop has to clear the CASE
  // FRONT (depth/2) or you're watching the clip go on inside the case — which
  // is exactly what happened on 240 (40 mm buried) and 270 (70 mm), Joey
  // 2026-07-25. depth + 5 puts the clip a constant 14.5 mm proud of the case
  // face on every collection, and is a straight generalization of the 185
  // calibration (185 + 5 = the 190 this used to hardcode, unchanged).
  const drwPop = depth + 5;
  // tight per-case framing for wall work: size the shot by THE CASE and its
  // hardware, never the whole build — on a wide build cam()'s totalW scaling
  // shrank the actual action to a thumbnail (Joey 2026-07-11: don't crop the
  // wall into view, get close to the small bits being inserted). The wide
  // FIT shots that bookend each step still restore full-build context.
  const caseR = (w, h) => Math.max(430, Math.hypot(w * PITCH_X, h, depth) / 2 * 3.0);
  if (isUT && COLL[L] && !coll.railDepth)
    errors.push(`Under-table rails for the ${L} collection aren't in the 3D part library yet.`);
  // planner mountBlocksLength() greys 59 tabletop out, so this only fires on a
  // hand-built link — same physical reason as the planner's tooltip.
  if (!hangs && coll.noTabletop)
    errors.push(`The ${L} collection can't be table-top mounted · it has no foot rails and no feet slots (too shallow to be stable). Wall-mount builds work.`);
  // Under-table rail: front-aligned with the case front (= depth/2). The rail
  // (railDepth deep) overhangs the case back. Screw rows sit on MEASURED hole
  // rows (2026-07-19, evaluated meshes in the rails render blend — hole-bore
  // face clustering; Joey caught the 59 back screws floating ~18 mm off):
  // FRONT row is 12 mm from the rail front on every length (screw pos = axis
  // − SCREW_UT.r, the radial offset the pitched screw GLB carries → 15.574;
  // it was 15.43 with the 31.8 mm WoodScrew, whose GLB was 0.14 mm slimmer).
  // BACK row inset from the rail back varies per collection (railScrewBack in
  // COLL, default 36 = the 185 calibration; 270 measured 36 too, 165 measured
  // 34 — 2 mm off the old derived value, 115 = 42.4, 240 = 20, 59 = 16.89).
  // Every measured back row carries holes exactly at the end + seam screw Xs.
  const railFrontZ = depth / 2, railBackZ = depth / 2 - (coll.railDepth || 201); // fallback only pads the error path (UT without rails errors above)
  const railZ = (railFrontZ + railBackZ) / 2;         // −8 (185) / −7 (165)
  const utScrewFrontZ = railFrontZ - (12 + SCREW_UT.r);                     // 76.93 (185) / 66.93 (165)
  const utScrewBackZ = railBackZ + (coll.railScrewBack || 36) - SCREW_UT.r; // −76.07 (185) / −66.07 (165)
  // Classic drawer closed Z — DERIVED 2026-07-11 from measured part geometry
  // (no assembled ground truth): the classic's back wall (same 2.6 mm wall +
  // magnet clip slot as the decor) aligns with the calibrated decor back,
  // which lands its main front wall within 0.3 mm of the decor's — same box,
  // back-aligned; the integrated pull lip runs ~18 mm proud of the case face.
  const classicZ = 5.24 + ((coll.classicDepth || depth + 10) - (depth - 5.7)) / 2; // 13.09 on 185
  // Per-length pages where they exist (LINKS_BY_LEN), shared/185 fallbacks
  // otherwise. covers/fr/classic fall back to the 185 page only for safety —
  // every supported length has its own now (fr/kit: except the 59, which
  // never generates foot rails or feet anyway).
  const links = {
    ...LINKS,
    kit:     LINKS_BY_LEN.kit[L] || LINKS.kit,
    cases:   LINKS_BY_LEN.cases[L] || LINKS_BY_LEN.cases[185],
    extender: LINKS_BY_LEN.extender[L] || LINKS_BY_LEN.extender[185],
    shelfInsert: LINKS_BY_LEN.shelfInsert[L] || null,   // no fallback — see the table
    decor:   LINKS_BY_LEN.decor[L] || LINKS_BY_LEN.decor[185],
    gridfinity: LINKS_BY_LEN.gridfinity[L] || null,     // no fallback - see the table
    chipsClassic: LINKS_BY_LEN.chipsClassic[L] || null, // no fallback - see the table
    chipsDecor:   LINKS_BY_LEN.chipsDecor[L] || null,   // no fallback - see the table
    openBin:      LINKS_BY_LEN.openBin[L] || null,      // no fallback - see the table
    classic: LINKS_BY_LEN.classic[L] || LINKS_BY_LEN.classic[185],
    covers:  LINKS_BY_LEN.covers[L] || LINKS_BY_LEN.covers[185],
    fr:      LINKS_BY_LEN.fr[L] || LINKS_BY_LEN.fr[185],
    wall:    LINKS_BY_LEN.wall[L] || LINKS.wall,
    rail:    LINKS_BY_LEN.rail[L] || LINKS.rail,
    sideCover: LINKS_BY_LEN.sideCover[L] || null,       // no fallback - see the table
    // the Glass Top Cover and the K-cup Insert ship on the kit's own page
    glassTop: { p: 'https://www.printables.com/model/1507379-modulith-glass-top-coffee-station-kit-240', t: 'https://than.gs/m/1666921' },   // Thangs 2026-12-21 (data.js LINK_OVERRIDES)
  };
  // ---- faceplate family (planner `faceStyle`, carried in share links) -----
  // essential: flat 5 mm plate + bolt-on handle. classic (2026-07-25): the FREE
  // Classic series — 29.2 mm deep 4-zone plate (BODY/FACE/GRIP/GRIP ACCENT)
  // whose grip is printed IN, so no handle AND no dressing: the only family
  // that needs ZERO bought hardware, which is why the starter kits ship it.
  // edgelabel: 24.1 mm deep 2-zone
  // plate (grip printed in — NO handle) + accent panel (not on 05H) + the
  // universal label card. classicpro (2026-07-13): 29.5 mm deep 3-zone plate
  // (BODY/GRIP/GRIP ACCENT — grip scoop at the TOP with the label TILTED onto
  // its slope) + the same SHARED accents + its own universal label. ALL mount
  // their BACK FACE on the same plane (the drawer front, 92.57 − dz):
  // z-center = plane + depth/2. Extras families carry their label/accent
  // placement as functions so EdgeLabel's expressions stay byte-identical:
  // labelX(cx, plateW) / labelY(bottom, fpH) / labelZ(faceZ, dz) /
  // accentZ(faceZ, dz). The shared accent seats at mounting plane + 4.375 in
  // BOTH families (same window stop). Classic Pro offsets DERIVED 2026-07-13
  // from its exporter blend @1W/2W, EVALUATED meshes (bound_box lies — the
  // label's modifier trims ~0.9 mm off its top): the label is top-anchored —
  // same world spot for every height, top FLUSH with the plate top — and
  // horizontally centered (−0.08 = the label mesh's own bbox skew).
  const FACE_FAMILIES = {
    essential: { key: 'essential', node: c => `Faceplate_Essential_${c}`, z: 95.07, depth: 5.0, hasHandle: true,
                 label: c => `Faceplate Essential ${c}`, extras: false, links: links.fp },
    // z = mounting plane 92.57 + 29.2/2 (canonical center-mode depth from the
    // ClassicDecor parts_index). NB the node prefix is ClassicDecor_ (the
    // exporter's name) while the family/label is "Classic" — and it must never
    // be prefix-matched loosely, or it swallows Faceplate_ClassicPro_*.
    // extras:false + hasHandle:false = a bare plate: no accent, no label, no
    // handle, no screws. It still seats the universal optional back cover
    // (that placement is family-independent).
    classic:   { key: 'classic', node: c => `Faceplate_ClassicDecor_${c}`, z: 107.17, hasHandle: false,
                 label: c => `Classic Faceplate ${c}`, extras: false, links: links.fpcl },
    edgelabel: { key: 'edgelabel', node: c => `Faceplate_EdgeLabel_${c}`, z: 104.62, hasHandle: false,
                 label: c => `EdgeLabel Faceplate ${c}`, extras: true, links: links.fpe, // club family — EdgeLabel Series pages
                 labelNode: 'Label_EdgeLabel', labelName: 'EdgeLabel Label (universal)',
                 // the EdgeLabel window is LEFT-ANCHORED: center 28.5 from the plate's left edge on every width
                 labelX: (cx, plateW) => cx + 0.47 - (plateW - 1) / 2 + 28.5,
                 labelY: (bottom, fpH) => bottom + 3.72 + fpH - 27,
                 labelZ: (faceZ, dz) => faceZ - 6.3 - dz,
                 // vertical window: the label drops straight down into it
                 labelIn: { rise: 20, back: 0 },
                 accentZ: (faceZ, dz) => faceZ - 7.675 - dz },
    // z = mounting plane 92.57 + 6.2/2 (thinnest family: 4.2 backer + 2 mm
    // chevron face). PREMIUM family (planner card: club ✦ + wrench, the first
    // with both). Essential-like: bolt-on handle + M3 screws (the two holes
    // at plate-center ±22 — Joey's 2026-08-08 page retired the knob version).
    // The face strips ship as ONE `FACE` material zone (many print bodies, one
    // recolorable zone) — renderZoneChips gives Body/Face swatches for free.
    chevron:   { key: 'chevron', node: c => `Faceplate_Chevron_${c}`, z: 95.67, depth: 6.2, hasHandle: true,
                 label: c => `Chevron Faceplate ${c}`, extras: false, links: links.fpch },
    classicpro: { key: 'classicpro', node: c => `Faceplate_ClassicPro_${c}`, z: 107.32, hasHandle: false,
                 label: c => `Classic Pro Faceplate ${c}`, extras: true, links: links.fpc, // club family — Classic Pro Series pages
                 labelNode: 'Label_ClassicPro', labelName: 'Classic Pro Label (universal)',
                 // pos.y is the part's BOTTOM (exports are bottom-anchored); the
                 // 18.14-tall tilted label sits TOP-FLUSH with the plate
                 labelX: cx => cx + 0.47 - 0.08,
                 labelY: (bottom, fpH) => bottom + 3.72 + fpH - 18.16,
                 labelZ: (faceZ, dz) => faceZ - 0.71 - dz,
                 // ANGLED slot on the grip slope: the label slides in at 45°,
                 // down + back-to-front (Joey 2026-07-13) — main.js
                 // NODE_RITUALS mirrors the same diagonal for the tap ritual
                 labelIn: { rise: 16, back: 16 },
                 accentZ: (faceZ, dz) => faceZ - 10.375 - dz },
  };
  // faceplates are SHARED hardware (same GLBs, every collection pool carries
  // copies, placed −dz like every other front-face part) — all families serve
  // all six lengths
  const face = FACE_FAMILIES[build.faceStyle] || FACE_FAMILIES.essential;
  if (build.faceStyle && !FACE_FAMILIES[build.faceStyle])
    warnings.push(`Faceplates are shown in the Essential style (your "${build.faceStyle}" style isn't modeled yet).`);
  // faceplate back cover: a UNIVERSAL decor-faceplate accessory (every family
  // seats the same per-size part — the GLB family name is historical, from the
  // EdgeLabel exporter blend). Optional: fills the new open-front Decor
  // drawer's gap; off = older closed-front drawers. Shared hardware → −dz.
  // Since the v2609 release (2026-10-19) the standard Decor drawer prints with
  // the same TEAR-AWAY FRONT as the Gridfinity one, and the GLB carries it (one
  // mesh with the body, so the stage cannot hide it). Joey's rule (vault
  // rules.md "Drawers, faceplates and handles"): the faceplate goes on with the
  // front left in, but the back cover does not - "otherwise they would
  // interfere"; "if you remove the front support piece the back cover of the
  // faceplate does fit fine". So the cover stays optional, and the row and the
  // step say the front comes out first. In the model the cover's volume
  // (z 90.57-95.02 on a 185) holds the whole panel (90.59-92.49), so a cover on
  // the stage already looks like a drawer whose front is out.
  const bcOn = !!build.backCover;
  const BC_NOTE = "Optional · clips in behind the faceplate to close the open-front Decor drawer. Take the drawer's " +
    'tear-away front out first - left in, it and the cover interfere. Included in the faceplate download.';
  // Feet (2026-08-21, confirmed): printed TPU feet OR adhesive rubber feet -
  // one-for-one alternatives with the same count at the same support spots.
  // The planner's build carries the pick (`feet`); the BOM bills ONLY the
  // chosen option.
  //
  // Both are REAL geometry (2026-08-22). Joey confirmed the bought foot has the
  // same external body and the same height as the printed one and differs ONLY
  // by not carrying the upper dovetail rail - the rail is what seats into the
  // case or lower rail, and a stick-on foot has nothing to seat into. So
  // `Adhesive-Foot` is DERIVED from the printed master by cutting at the
  // rail-base plane (GLB Pipeline/derive_adhesive_foot.py; guarded by
  // test/adhesive-foot.test.mjs), and the finished build stands at the same
  // height either way - which is why the adhesive foot contributes to the
  // published W/H/L envelope exactly like the printed one.
  const adhesiveFeet = build.feet === 'adhesive';
  const FOOT_LABEL = adhesiveFeet ? 'Adhesive rubber foot' : 'Tabletop Kit Foot';
  const FOOT_NODE = adhesiveFeet ? 'Adhesive-Foot' : 'Tabletop-Kit-Foot';
  // Its own TYPE is what gives it a matte rubber finish instead of the
  // identification palette: materials/highlights/palette are all type-keyed, so
  // this costs no new registry, and colour-locking falls out of the row being
  // `purchased`. Emitted ONLY on adhesive builds, so the default manifest (and
  // the ten committed kit goldens) stays byte-identical.
  const FOOT_TYPE = adhesiveFeet ? 'FootAdhesive' : 'Foot';

  // ---- normalize units to a bottom-left origin ----------------------------
  const gridBottom = build.gridH * 2; // planner y counts half-rows from the TOP
  const minCol = Math.min(...build.placed.map(u => u.x));
  const units = build.placed.map(u => ({
    ...u,
    col: u.x - minCol,                       // columns from the build's left edge
    rowIdx: gridBottom - (u.y + u.hh),       // half-rows above the frame
    topIdx: gridBottom - u.y,
  })).sort((a, b) => a.rowIdx - b.rowIdx || a.col - b.col);
  const totalW = Math.max(...units.map(u => u.col + u.w));
  const maxTop = Math.max(...units.map(u => u.topIdx));  // top edge, in half-rows
  const colCenter = c => (c + 0.5 - totalW / 2) * PITCH_X;   // center of column c
  const spanCenter = u => (u.col + u.w / 2 - totalW / 2) * PITCH_X;
  /* The wall top-case BENCH has to leave room behind the case for an extender's full slide-on (EXT_CLEAR above), or a
     240/270 ring would start behind the wall plane. A ring starting `extSlide` behind a case benched `wallBench` out has
     its back face exactly where the case back rests on the wall, so wallBench >= extSlide. 185 + 15 = the calibrated
     200, so 59-185 never move, and a build with no extender keeps WALL.benchFwd byte for byte. */
  const wallBench = units.some(u => u.fill === 'shelf' && u.hh > 2) ? Math.max(WALL.benchFwd, extSlide) : WALL.benchFwd;

  // single-case bottom row: no footrails — the case itself takes the feet
  // (rails exist to LINK cases horizontally; one case has nothing to link).
  // Feet then insert into the case's underside slots and the whole stack
  // sits 10 mm lower (no FR-L/FR-U sandwich). NB the 59 never gets here at
  // all — it has no feet slots either (noTabletop errors above).
  const bottomUnits = units.filter(u => u.rowIdx === 0);
  const caseFeet = !hangs && bottomUnits.length === 1;
  // hanging builds (wall brackets / under-table rails) have no feet/footrail
  // sandwich, so the bottom row sits at Y=0. Tabletop lifts onto footrails
  // (or feet-on-case).
  const row0 = hangs ? 0 : (caseFeet ? 7.65 : ROW0_BOTTOM);

  // handle style from the planner build — all three series modeled (Crystal
  // GLBs landed 2026-07-20; starts at Crystal A, B Wide cycles in the studio
  // like the BlockBar variants). Unknown future families still warn + Deco.
  const HANDLE_STYLES = {
    deco:     { node: 'Handle_Deco',       label: 'Deco Handle',     h: 9,     d: 24,    links: links.h },
    blockbar: { node: 'Handle_BlockBar_A', label: 'BlockBar Handle', h: 9,     d: 9,     links: links.hb },
    crystal:  { node: 'Handle_Crystal_A',  label: 'Crystal Handle',  h: 11.78, d: 19.07, links: links.hc },
  };
  const handleFamily = HANDLE_STYLES[build.handleStyle] || HANDLE_STYLES.deco;
  if (build.handleStyle && !HANDLE_STYLES[build.handleStyle])
    warnings.push(`"${build.handleStyle}" handles aren't modeled yet · showing ${handleFamily.label.replace(' Handle', '')} (swap styles by tapping a handle).`);
  /* A PREVIEW may name ONE VARIANT of a family (HANDLE_VARIANTS, module scope): the site sells
     the nine handles as nine products, so /parts/blockbar-handle-b/ must show a BlockBar B and
     not the family's A. The variant brings its own label and placement dims and keeps its
     family's store links - one Printables page carries all six BlockBars. Unset - which is
     every planner build and every share link - leaves handleStyle exactly what it was.
     ⚠ An unknown variant is an ERROR, not a fallback: it can only come from a slug table
     naming a node the library does not have, and silently previewing a DIFFERENT handle on a
     permanent product page is the failure this whole resolver is built to refuse. */
  const handleVariant = build.handleVariant ? HANDLE_VARIANTS[build.handleVariant] : null;
  if (build.handleVariant && !handleVariant)
    errors.push(`"${build.handleVariant}" isn't a handle this viewer models.`);
  const handleStyle = handleVariant
    ? { node: build.handleVariant, label: handleVariant.label, h: handleVariant.h, d: handleVariant.d,
        links: HANDLE_STYLES[handleVariant.family].links }
    : handleFamily;

  // ---- per-unit validation -------------------------------------------------
  /* ⚠ THE LEGAL HEIGHTS ARE PER FILL, and the two domains barely overlap.
     A DRAWER is one printed box, so it can only be a size the drawer catalog
     ships: H_LABEL's own keys (05/1/15/2/3H). A SHELF or CABINET is ASSEMBLED
     from 1H rings — one case plus case extenders — so it reaches WHOLE unit
     heights the drawer catalog never had, up to the planner's maxCaseHeight of
     6H (hh 12). Mirrors the planner's `heightsForFill`: drawerHeights vs
     caseHeights.
     ⚠ Judging both against H_LABEL was the bug this replaces: it stops at hh 6,
     so a perfectly legal 4H-6H shelf the planner offers would have died here as
     "unknown height". Judging stacked fills by "hh is even" ALONE is not enough
     either — it would wave an hh 14 through toward parts that stop at 6H. */
  const isStacked = (fill) => fill === 'shelf' || fill === 'cabinet';
  const MAX_RINGS = 6;                       // planner GEN2.maxCaseHeight
  const ringsOf = (u) => u.hh / 2;           // 1H rings in a stacked unit
  for (const u of units) {
    // stacked fills are ALWAYS built on a 1H case, so their case node never
    // uses the unit's own height label — H here is for the messages only
    const stacked = isStacked(u.fill);
    const H = stacked ? String(ringsOf(u)) : H_LABEL[u.hh];
    if (stacked ? (u.hh % 2 || u.hh < 2 || ringsOf(u) > MAX_RINGS) : !H) {
      errors.push(stacked
        ? `A ${u.fill} unit has an unsupported height (hh=${u.hh}) · shelves and cabinets stack whole 1H rings, 1H to ${MAX_RINGS}H.`
        : `A unit has an unknown height (hh=${u.hh}).`);
      continue;
    }
    // 3W-3H / 4W-3H are DRAWER-only exclusions (no single case that big prints
    // reliably). A shelf of the same footprint is legal in both tools because it
    // is stacked from 1H rings, never one tall case — planner `unavailableSizes`
    // is likewise consulted only for classic/decor.
    if (!stacked && u.w >= 3 && u.hh === 6) errors.push(`${u.w}W-3H doesn't exist (too large to print) · planner shouldn't allow this.`);
    /* ⚠ WIDTH HAS A FLOOR, not just a ceiling. Without this a hand-made or
       corrupted `#build=` hash with w = 0, -1 or 1.5 generated a manifest with
       ZERO errors and zero warnings, referencing GLBs that cannot exist
       (`185-0W-1H_Case`, `ShelfInsert_185--1W`, ...). The planner drops such a
       unit in sanitize, so this was never reachable from the planner - only
       from the hash - and loadTemplates' missing-node error caught it at the
       far end. But "the generator must never emit a node that has no GLB" is
       the whole point of parts-exist.test.mjs, and that test sweeps only LEGAL
       builds, so it could not see this. Found by fuzzing 2026-08-30; it
       affected EVERY fill, not just shelves. */
    if (!Number.isInteger(u.w) || u.w < 1) errors.push(`A unit has an impossible width (w=${u.w}).`);
    if (coll.maxW && u.w > coll.maxW) errors.push(`${u.w}W cases don't exist in the ${L} collection (1W and 2W only).`);
    // ⚠ DRAWER-ONLY, mirroring the planner's `maxDrawerH` — which it applies
    // only to classic/decor for exactly this reason. The 59 ships no case above
    // 1H, but a taller 59 SHELF needs none: it stacks 59 extenders, which exist
    // at every width. Applying this to every fill made the viewer refuse a
    // 59-2W-2H shelf the planner happily offers.
    if (!stacked && coll.maxHH && u.hh > coll.maxHH) errors.push(`${H}H cases don't exist in the ${L} collection (05H and 1H only).`);
    // No length sets classicMaxHH since 2026-08-02 (all six ship 3H classics),
    // but the guard stays armed for the next partial catalog — so the ceiling
    // is read from the cap rather than hardcoded, or it would misreport it.
    if (u.fill === 'classic' && coll.classicMaxHH && u.hh > coll.classicMaxHH)
      errors.push(`Classic Drawers only go up to ${H_LABEL[coll.classicMaxHH]}H in the ${L} collection (no ${H}H model) · switch this drawer to Decor, or pick a smaller size.`);
    /* Cabinets stay refused, but NO LONGER for the extenders — those shipped
       2026-08-29. What is still missing is the door itself and its hardware
       (door / hinge / latch are all in the planner's `unreleased`, and none has
       a GLB). ⚠ The cabinet BOM is also NOT the shelf rule: the planner bills a
       simple cabinet as (1 + shelves) CASES plus the remaining extenders, and an
       advanced one per mixed-width compartment. Do not reach for `ringsOf` here
       when the doors land — read the planner's cabinet branch. */
    if (u.fill === 'cabinet' && !isCabinet3D(u, build)) errors.push('Cabinets with a custom interior are not in 3D yet · a plain cabinet is.');
  }
  // support check: tabletop stacks bottom-up (each column rests on a unit top);
  // hanging mounts go top-down (each column hangs off a unit above). Mount flips it.
  const topAt = (col, level) => units.some(v => v.topIdx === level && col >= v.col && col < v.col + v.w);
  const bottomAt = (col, level) => units.some(v => v.rowIdx === level && col >= v.col && col < v.col + v.w);
  /* A drawer's stoppers seat in the CEILING of its bay — which is the FLOOR of
     whatever sits on top. When that is a SHELF unit, the shelf insert's own
     INTEGRATED stoppers already occupy those slots: they are what snaps it in,
     and they poke through into the bay below (Joey 2026-08-28). So the drawer
     underneath must not also bill a pair — they would fight for one slot. */
  const shelfAbove = (col, level) => units.some(v =>
    v.fill === 'shelf' && v.rowIdx === level && col >= v.col && col < v.col + v.w);
  /* VOIDS (2026-10-21, Joey: switching mounts must not add units; the gaps stay "empty slots I have to fill in", and the
     assembly is not legal until they are filled). With `opts.voids` - the planner's view of a build, never its placement
     judge - an open column under a tabletop case, or above a hanging one up to the top row, is not an error: its cells
     become ghost boxes like an unfinished run's, and the build is incomplete (one preview page, no instructions). A
     tabletop layout with nothing on the table stays refused: there is no surface to fill down to. */
  const occCell = new Set();
  for (const u of units) for (let c = u.col; c < u.col + u.w; c++) for (let r = u.rowIdx; r < u.topIdx; r++) occCell.add(c + ',' + r);
  const voidRuns = [];   // { col, r0, r1 }: open half-rows [r0, r1) in this frame (rowIdx counts up from the grid bottom)
  if (opts.voids && (hangs || units.some(u => u.rowIdx === 0))) {
    const seen = new Set();
    for (const u of units) {
      if (hangs ? u.topIdx >= maxTop : u.rowIdx <= 0) continue;
      for (let c = u.col; c < u.col + u.w; c++) {
        const cells = [];
        for (let r = hangs ? u.topIdx : u.rowIdx - 1; (hangs ? r < maxTop : r >= 0) && !occCell.has(c + ',' + r) && !seen.has(c + ',' + r); r += hangs ? 1 : -1) { cells.push(r); seen.add(c + ',' + r); }
        if (cells.length) voidRuns.push({ col: c, r0: Math.min(...cells), r1: Math.max(...cells) + 1 });
      }
    }
  }
  const voids = voidRuns.length > 0;
  for (const u of units) {
    if (voids) break;   // every open column is a ghost below, not an error
    if (hangs ? u.topIdx === maxTop : u.rowIdx === 0) continue; // top row hangs on brackets/rails / bottom row sits on the surface
    for (let c = u.col; c < u.col + u.w; c++)
      if (hangs ? !bottomAt(c, u.topIdx) : !topAt(c, u.rowIdx)) {
        errors.push(hangs
          ? `A unit has nothing above part of it to hang from · ${isUT ? 'under-table' : 'wall'} builds hang top-down.`
          : 'A unit is floating (nothing under part of it) · tabletop builds stack bottom-up.');
        break;
      }
  }
  // The top. On a HANGING mount it must be flat against the surface (the rail
  // or bracket course is one line) - and an uneven one is a unit with nothing
  // to hang from, which the support check just reported; the error stays for
  // the message. On a TABLETOP build an unfinished run is NOT an error any
  // more (2026-08-23, Joey): every kit passes through "one column shorter than
  // the tallest" while it is being built, so the manifest carries the deficit
  // and the viewer previews the layout as in progress - ghost boxes over the
  // missing volume, covers translucent until their run is level, no
  // instructions. The deficit comes from the SHARED contract (per contiguous
  // run: separate stacks of different heights are each complete), so the
  // planner's board hatches exactly the cells ghosted here.
  const colTop = new Map();
  for (const u of units) for (let c = u.col; c < u.col + u.w; c++)
    colTop.set(c, Math.max(colTop.get(c) || 0, u.topIdx));
  if (hangs && !voids && new Set(colTop.values()).size > 1)
    errors.push(`${isUT ? 'The rails need a flat top row against the surface' : 'The covers need a flat top'} · every column must stack to the same height. Fix the build in the planner first.`);
  const completion = hangs ? null : TABLETOP.completion(build.placed);
  const unfinishedTop = !!completion && !completion.complete;
  const incomplete = unfinishedTop || voids;
  // glassPlan alone decides, as in the bill (rules/bom.js glassPlan): a level top is part of it, so an unfinished
  // top can never pass, and nothing else about the layout changes the answer
  const gPlan = glassPlan(build);
  if (gPlan.why === 'build')
    warnings.push(`A glass top exists for ${GLASS_TOP.lengths.join(', ')} mm tabletop builds · the standard covers are shown instead.`);
  else if (gPlan.why === 'level')
    warnings.push('A glass top needs a level top row · the standard covers are shown until the top is finished.');
  else if (gPlan.refused.length)
    warnings.push(`A glass top needs a ${GLASS_TOP.widths.map(w => w + 'W').join(' or ')} top case, at most ${GLASS_TOP.maxRun} boards side by side · ${gPlan.refused.length} top ${gPlan.refused.length > 1 ? 'cases keep' : 'case keeps'} the standard covers.`);
  // sanity cap: each unit becomes ~9 parts and its own step — beyond this the
  // instructions stop being instructions
  if (units.length > 80)
    errors.push(`This build has ${units.length} units · 3D instructions currently support up to 80. It'll still print and assemble fine; the step-by-step just isn't practical at this size yet.`);
  if (errors.length) return { errors, warnings, manifest: null };

  // ---- build instances + steps ---------------------------------------------
  const inst = [], stages = { base: [0, 110, 0] }, steps = [];
  const bom = new Map(); // node -> {label,type,qty,links,img,purchased}
  // `required` (purchased rows only) = you CANNOT finish the build without it:
  // handle screws, wall/under-table mounting screws. Magnets are excluded on
  // purpose — they're an opt-in closure with "None" right beside it, so a
  // magnet build is still print-and-build-today. That distinction is what the
  // "· N to buy" counter reports (main.js renderChecklist).
  /* `req` is the row's requirement metadata - { requirement, basis?, reasons? }
     built with the SHARED classifiers in GEN2_REQ (viewer/js/vendor/
     requirement-scope.js, vendored byte-for-byte from the planner). This
     generator keeps computing its own geometry, instances and counts; what it
     must never do is restate what core / option / enhancement MEAN. It passes
     the facts it knows (this drawer chose magnets; this build is under-table)
     into the planner-owned constructors and emits whatever comes back.
     ⚠ `required` survives as a DERIVED legacy boolean for readers not yet
     moved, computed by the contract as scope !== 'enhancement' - never set by
     hand here any more, so it cannot disagree with the requirement. */
  // `note`: an optional per-row line the label can't carry (a condition, a
  // warning) — rendered under the label (main.js .cl-note), carried by Copy
  // list + the CSV's Note column, exactly like the static kits' manifest notes.
  const add = (node, label, type, links, n = 1, purchased = false, required = false, req = null, note = null) => {
    if (!bom.has(node)) {
      const img = imgFor(node, type);
      const row = { node, label, type, qty: 0, ...(links ? { links } : {}), ...(img ? { img } : {}),
        ...(purchased ? { purchased } : {}), ...(note ? { note } : {}) };
      if (req && req.requirement) {
        row.requirement = req.requirement;
        // COPY the basis: per-unit rows accumulate selectedCount across calls
        // below, and the caller's object must not be mutated under it. It
        // starts at 0 so the increment after this block counts the first
        // subject exactly once.
        if (req.basis) row.basis = { ...req.basis, ...('selectedCount' in req.basis ? { selectedCount: 0 } : {}) };
        if (req.reasons) row.reasons = req.reasons;
        // the legacy boolean is DERIVED, and `required` passed alongside is ignored
        const derived = REQ.selectedPlanRows([row]).length === 1;
        if (derived) row.required = true;
      } else if (required) {
        row.required = true;   // unmigrated row - the ratchet counts these
      }
      bom.set(node, row);
    }
    const row = bom.get(node);
    row.qty += n;
    // an aggregated per-unit basis keeps counting the subjects that chose it
    if (req && req.basis && typeof req.basis.selectedCount === 'number' && row.basis) {
      row.basis.selectedCount = (row.basis.selectedCount || 0) + req.basis.selectedCount;
    }
  };
  // one foot in the BOM: the printed part, or the purchased alternative
  // (purchased + REQUIRED - a tabletop build cannot stand without its feet)
  const addFoot = () => adhesiveFeet
    ? add(FOOT_NODE, FOOT_LABEL, FOOT_TYPE, { buy: BUY.rubberFeet }, 1, true, true)
    : add(FOOT_NODE, FOOT_LABEL, FOOT_TYPE, links.kit);

  // frame: rails under contiguous bottom-column runs. The two layers use the
  // planner's brickTiling() stagger (data.js) so seams never align and the
  // upper layer ties the lower sections (and the cases) together:
  //   odd ≥3 : one 1W per layer on OPPOSITE ends (upper-left / lower-right)
  //   even ≥4: upper all-2W, lower 1W-capped at both ends
  const tilesLower = n => n <= 2 ? [n] : (n % 2 ? [...Array((n - 1) / 2).fill(2), 1] : [1, ...Array((n - 2) / 2).fill(2), 1]);
  const tilesUpper = n => n <= 2 ? [n] : (n % 2 ? [1, ...Array((n - 1) / 2).fill(2)] : Array(n / 2).fill(2));
  const tileOut = (run, widths) => {
    const out = []; let c = run.c0;
    for (const w of widths) { out.push({ w, col: c, first: c === run.c0 }); c += w; }
    return out;
  };
  const bottomCols = new Set();
  units.filter(u => u.rowIdx === 0).forEach(u => { for (let c = u.col; c < u.col + u.w; c++) bottomCols.add(c); });
  const runs = [];
  for (let c = 0, run = null; c <= totalW; c++) {
    if (bottomCols.has(c)) { if (!run) runs.push(run = { c0: c, c1: c }); else run.c1 = c; }
    else run = null;
  }
  const rails = [], uppers = []; // FR-L tiles (carry the feet) / FR-U tiles (staggered)
  const railX = r => (r.col + r.w / 2 - totalW / 2) * PITCH_X;
  const frlIds = [], feetIds = { back: [], front: [] };
  const bracketIds = [], screwIds = [];       // wall only
  const utIds = [], utScrewIds = [];          // under-table only
  let utJoints = 0;                           // rail sections that sit against the section before them
  const flatTopY = row0 + maxTop * PITCH_HALF_Y;
  if (isUT) {
    // one rail course spans the flat top, tiled biggest-first per contiguous
    // top-row run up to the bed's widest section (limits.rail: 4W with no
    // printer chosen) — the same greedy fill as the parts list's railSections,
    // so the model shows the sections the list bills.
    const topCols = new Set();
    units.filter(u => u.topIdx === maxTop).forEach(u => { for (let c = u.col; c < u.col + u.w; c++) topCols.add(c); });
    const topRuns = [];
    for (let c = 0, run = null; c <= totalW; c++) {
      if (topCols.has(c)) { if (!run) topRuns.push(run = { c0: c, c1: c }); else run.c1 = c; }
      else run = null;
    }
    for (const run of topRuns) for (let c = run.c0; c <= run.c1; ) {
      const w = Math.min(limits.rail, run.c1 - c + 1);
      if (c > run.c0) utJoints++;
      const t = { col: c, w };
      const id = `utr${utIds.length}`;
      utIds.push(id);
      inst.push({ id, node: `UnderTableRail_${L}-${w}W`, pos: [railX(t), flatTopY + UT.railBottom, railZ] });
      add(`UnderTableRail_${L}-${w}W`, `Under-Table Rail ${L}-${w}W`, 'Rail', links.rail, 1, false, false, mountCore('mount.install'));
      // screws: one x-position at each rail end (inset 5) + every internal 88 mm
      // seam, × 2 depth rows (front/back) → 2(W+1) per tile = planner railScrews(w).
      // Pitched 90° about X so they stand tip-up into the surface. The model
      // is the #6 × 3/4" SCREW_UT (not the wall's 31.8 mm WoodScrew — that one
      // went straight through a 25 mm top).
      const xs = [-(44 * w - UT.screwInset)];
      for (let i = 1; i < w; i++) xs.push(-44 * w + 88 * i);
      xs.push(44 * w - UT.screwInset);
      for (const lx of xs) for (const z of [utScrewBackZ, utScrewFrontZ]) {
        const sid = `uts${utScrewIds.length}`;
        utScrewIds.push(sid);
        inst.push({ id: sid, node: SCREW_UT.node, pos: [railX(t) + lx, flatTopY + UT.screwY, z], rot: [90, 0, 0] });
        add(SCREW_UT.node, SCREW_UT.label, 'Screw', { ...links.rail, buy: BUY.railScrews }, 1, true, true, mountCore('mount.install'), SCREW_UT.note); // purchased + core: the rail can't mount without them
      }
      c += w;
    }
  } else if (isWall) {
    // one bracket course spans the flat top, tiled 1/2/3W (no 4W bracket) up to
    // the bed's widest bracket (limits.bracket, the parts list's wallSections cap).
    // Brackets screw to the wall; the top row of cases then hangs on the pegs.
    const bracketBaseY = flatTopY - WALL.bracketH; // base flush with the top-row case base
    const pegY = flatTopY - WALL.pegBelowTop;
    for (let c = 0; c < totalW; ) {
      const w = Math.min(limits.bracket, totalW - c);
      const r = { col: c, w };
      const id = `br${bracketIds.length}`;
      bracketIds.push(id);
      inst.push({ id, node: `WallMount_Lite_${w}W`, pos: [railX(r), bracketBaseY, WALL.bracketZ + dz] });
      add(`WallMount_Lite_${w}W`, `Wall Mount Lite ${w}W`, 'Bracket', links.wall, 1, false, false, mountCore('mount.install'));
      c += w;
    }
    for (let c = 0; c < totalW; c++) for (const dx of [-WALL.screwDX, WALL.screwDX]) {
      const id = `sc${screwIds.length}`;
      screwIds.push(id);
      inst.push({ id, node: 'WoodScrew', pos: [colCenter(c) + dx, pegY, WALL.screwZ + dz] });
      // The wall keeps the 31.8 mm model as an ILLUSTRATION, never a length
      // spec: wall guidance is deliberately separate from the under-table
      // default (Joey, 2026-08-23) because the right screw or anchor depends
      // on the wall material - the note says so on the row.
      add('WoodScrew', 'Wood Screw', 'Screw', { ...links.wall, buy: BUY.woodScrews }, 1, true, true, mountCore('mount.install'),
        'Hardware store item · length and anchors depend on the wall material; the 1-1/4" screw shown is an illustration.'); // purchased + core: nothing hangs without them
    }
  } else if (caseFeet) {
    // feet slide into the bottom case's own underside slots, running LENGTHWISE
    // (front feet snap in back->front, rear feet front->back). Every 1W has a
    // slot pair (11.5 / 76.5 from its left edge, ESTIMATED by symmetry with the
    // rail inset), but a lone case takes ONE FOOT PER CORNER whatever its width
    // (Joey 2026-10-27: with no foot rail, feet past the four corners add
    // nothing). So the outermost slot each side.
    const u0 = bottomUnits[0];
    const leftEdge = (u0.col - totalW / 2) * PITCH_X;
    const slots = [leftEdge + 11.5, leftEdge + (u0.w - 1) * PITCH_X + 76.5];
    for (const x of slots) for (const z of [-73 + dz, 81.15 - dz]) {
      const id2 = `f${inst.length}`;
      feetIds[z < 0 ? 'back' : 'front'].push(id2);
      inst.push({ id: id2, node: FOOT_NODE, pos: [x, 0, z], yaw: z < 0 ? 90 : 270, stage: 'base' });
      addFoot();
    }
  } else {
    for (const r of runs) {
      const n = r.c1 - r.c0 + 1;
      rails.push(...tileOut(r, tilesLower(n)));
      uppers.push(...tileOut(r, tilesUpper(n)));
    }
    uppers.forEach(r => add(`FR-U_${L}-${r.w}W`, `Footrail Upper ${L}-${r.w}W`, 'FootrailU', links.fr));
    rails.forEach((r, i) => {
      const id = `frl${i}`;
      frlIds.push(id);
      inst.push({ id, node: `FR-L_${L}-${r.w}W`, pos: [railX(r), FRL_Y, 0], stage: 'base' });
      add(`FR-L_${L}-${r.w}W`, `Footrail Lower ${L}-${r.w}W`, 'FootrailL', links.fr);
      // foot slots: 2W local x ±76.48 / −0.18, 1W local ±32.5 (DERIVED by symmetry).
      // Junction rule (Joey): where rails meet, install feet on one rail only —
      // a rail with a left neighbor in the same run skips its left slot pair.
      let slots = r.w === 2 ? [-76.48, -0.18, 76.65] : [-32.5, 32.5];
      if (!r.first) slots = slots.slice(1);
      for (const lx of slots) {
        const yaw = (r.first && lx === slots[0]) ? 180 : 0; // outer-left feet point left
        for (const z of [-73 + dz, 81.15 - dz]) {
          const id2 = `f${inst.length}`;
          feetIds[z < 0 ? 'back' : 'front'].push(id2);
          inst.push({ id: id2, node: FOOT_NODE, pos: [railX(r) + lx, 0, z], yaw, stage: 'base' });
          addFoot();
        }
      }
    });
  }

  // cases + per-case hardware
  let firstClipDemo = null, firstDrawerDemo = null, firstShelfDemo = null;
  // each closure TYPE demonstrates its own case side once: a mixed build shows both (Terra 01a28f48: the push-click
  // close-up was skipped whenever a magnet case came first, because they shared firstClipDemo)
  let pushCaseShown = false, magnetCaseShown = false;
  /* The shelf install is IN FROM THE FRONT, THEN DOWN (Joey 2026-09-21, see
     SHELF_FIT): the insert's integrated stoppers pass down through slots in the
     case floor, and a tab cannot enter a floor slot sideways, so it travels in
     raised and drops at the end. Until 2026-09-21 this said it was lowered
     straight in from above. It is still SHOWN while the case's top is open,
     i.e. BEFORE the unit above exists, because that is when it can be seen. Every mount already stages its case somewhere that is true:
     tabletop cases are dressed at the bench then settle from behind, wall top
     cases are assembled at a forward bench, and the under-table demo case is
     built out front. Wall lower rows and the remaining under-table cases arrive
     PRE-ASSEMBLED as one synchronised slide — the same treatment their
     QuickLocks and magnet clips already get — so the insert simply rides in
     with them (it is in `members`). Only the first shelf spells the mechanism
     out; the rest just say the shelf is already in. */
  const shelfWhy = 'Its built-in drawer stoppers drop through the slots in the case floor and snap it home.';
  const shelfText = 'Slide the shelf insert in from the front, flat side up, then press it down into place · ' + shelfWhy.charAt(0).toLowerCase() + shelfWhy.slice(1);
  /* The lip's tabs drop through slots in the deck, so "onto the front edge" is
     wrong however natural it sounds - MEASURED, see the LIP block. */
  /* The lips are DOVETAILED in, so the note has to name both halves of the
     motion — dropping one straight down onto its final spot does not seat it. */
  const lipText = (n) => !n ? ''
    : n > 1 ? ' Then fit the two shelf lips · drop each one into the wide back of its slots and slide it forward until it locks. One sits at the front edge, one part-way back to stop a spool rolling forward.'
    : ' Then fit the shelf lip: drop it into the wide back of the slots at the front edge and slide it forward until it locks.';
  /* Said on the rows that arrive pre-assembled, so the reader is told the shelf
     is already fitted rather than being shown a drop that never happens — the
     case's top is covered by the row above by the time it slides in. */
  const preFittedShelf = (nLips) => 'Fit the shelf insert'
    + (nLips > 1 ? ' and both lips' : nLips ? ' and its lip' : '')
    + ' before this case goes up · once the row above is in place the top is covered.';
  const baseCaseSteps = []; // bench cases (feet-on-case rows) slot into the bench flow before the feet
  let baseSide = null;      // that lone base case's side covers, fitted once it is set down
  const setDownCam = cam(0, 50, totalW, gridBottom, FIT);
  // wall steps play top-down (reversed), so the first top case SHOWN is the last
  // one generated — that's the one that gets the ghost+zoom peg demo.
  const ghostTopIdx = units.reduce((acc, v, idx) => v.topIdx === maxTop ? idx : acc, -1);
  // the push-click case an under-table build SHOWS first - its steps play reversed, so the highest index - assembles out
  // front too, so its latch is seen going in even when the first case shown chose magnets (Sol 01a28f58)
  const utPushShown = units.reduce((acc, v, idx) => ((v.fill === 'decor' || v.fill === 'classic') && v.closure === 'pushclick') ? idx : acc, -1);

  /* ---- side covers: which walls take one ----------------------------------
     EXACTLY THE BILL'S RULE (js/rules/bom.js), so the stage draws what the parts list counts: a run is a span of
     occupied columns at any height, and a unit takes a cover on a side that lies on its run's outer edge. A gap in a
     tabletop makes two sections, each with its own two ends (2026-10-16); an upper unit inset from both edges takes
     none although its end walls show (rules.md). One cover per side at the unit's own height - a shelf's too, as the
     bill counts it. Whether a tall cover's clips meet a stacked shelf's windows is unknown: nobody has measured where a
     case's or an extender's windows sit, and no stacked shelf has worn one (vault known-gaps.md, "Side covers").
     test/side-covers.test.mjs holds the two tools to the same count. */
  const occupied = new Set();
  units.forEach(u => { for (let c = u.col; c < u.col + u.w; c++) occupied.add(c); });
  const sideOf = u => [-1, 1].filter(s => s < 0 ? !occupied.has(u.col - 1) : !occupied.has(u.col + u.w));
  /* A size the bill names but nothing models. A case with extenders takes the made covers that add up to it instead
     (coverPieces), so what is left is a unit with no whole-row split to cover. It is said, never drawn - a GLB that does
     not exist would stop the whole page loading. */
  const sideTooTall = build.sideCovers === false ? [] : units.filter(u => sideOf(u).length && !coverPieces(u, L).length);
  if (sideTooTall.length)
    warnings.push(`Side covers stop at ${L === 59 ? '1H' : '3H'} · the ${[...new Set(sideTooTall.map(u => u.hh / 2 + 'H'))].join(' and ')} shelf ends are shown bare, although the parts list counts a cover for them.`);
  /* The order the steps PLAY in (hanging builds assemble top-down, see caseStepOrder), so the first cover a reader
     meets is the one that spells the fit out. */
  const shownOrder = !hangs ? units.map((_, i) => i)
    : isStaggered ? [...units.keys()].filter(i => units[i].topIdx === maxTop).concat([...units.keys()].filter(i => units[i].topIdx !== maxTop).reverse())
    : [...units.keys()].reverse();
  const firstSide = shownOrder.find(i => sideOf(units[i]).length && coverPieces(units[i], L).length);
  const sideWords = n => n > 2 ? `the ${n} side covers` : n > 1 ? 'both side covers' : 'the side cover';
  /* the fit in words: the release copy's sentence ("Hold the side cover against the outer wall just above its seat,
     press it in so the clips enter the slots, then slide it down to lock"), said in full once */
  const sideHow = n => `hold ${n > 1 ? 'each one' : 'it'} against the outer wall just above its seat, press it in so the clips enter the slots, then slide it down to lock`;
  const sideText = (n, first, lead = 'Then') => ` ${lead} ${sideWords(n)}` + (first ? ` (optional): ${sideHow(n)}.` : ', the same way (optional).');
  /* Said on the rows that arrive PRE-ASSEMBLED (wall lower rows, the under-table cases after the first). Under a row
     the reason is physical: the cover starts 3.8 mm above its seat, and on a hanging mount the unit above an exposed
     lower side stands on the same edge (it must span that outer column, and nothing stands beside it), so its own
     cover is where this one would lift to. */
  const preFittedSide = (n, first, underRow) => ` Fit ${sideWords(n)} before it goes up (optional)` + (first ? `: ${sideHow(n)}` : '')
    + (underRow ? ' · under the row above there is no room to lift it on.' : '.');

  // ---- QuickLock dip-and-pop (ground truth: the 2026-08-24 spring video) ----
  // A seated QuickLock's tab is pressed DOWN while a unit's channel slides
  // over it and springs UP into the keyhole at full seat. `dipFrom(travel)` =
  // the fraction of the slide at which the slider's leading edge first covers
  // a tab: the leading edge always ENDS at depth/2 and the tab sits at qlZ,
  // so the geometry is identical in every mount and for the covers.
  const qlZ = 65.02 - dz;
  const dipFrom = travel => Math.min(0.92, Math.max(0.1, 1 - (depth / 2 - qlZ - 10) / travel));
  const dipItems = (ids, travel) => ids.map(id => ({ id, from: dipFrom(travel) }));
  const popItems = ids => ids.map(id => ({ id }));
  // The QuickLocks DIRECTLY UNDER `u` whose tabs lie inside u's span - the
  // ones u's bottom channel actually presses during its slide. Per-TAB filter:
  // a partially-overlapped supporter can have one tab under u and one outside.
  const qlsUnder = u => {
    const uL = spanCenter(u) - u.w * PITCH_X / 2 - 1, uR = spanCenter(u) + u.w * PITCH_X / 2 + 1;
    const out = [];
    units.forEach((v, j) => {
      if (v.topIdx !== u.rowIdx) return;
      const vL = spanCenter(v) - v.w * PITCH_X / 2, vR = spanCenter(v) + v.w * PITCH_X / 2;
      if (vL + 3.88 >= uL && vL + 3.88 <= uR) out.push(`ql${j}L`);
      if (vR - 3.45 >= uL && vR - 3.45 <= uR) out.push(`ql${j}R`);
    });
    return out;
  };
  const clIds = [], cuIds = [];         // cover ids (wall: filled per top case; tabletop: in the cover section)
  const caseSteps = [];
  // staggered wall: the top row is assembled and hung as ONE unit — collect the
  // per-case bench placements + members here; the cover + hang are built after.
  const topPlacements = [], topMembers = [];
  const stagHang = { title: 'Hang the top row on the pegs', _stoppers: [], phases: [] };
  let stagCoverStep = null;

  /* The cover FACTS, established once before any cover row is emitted. Which
     runs get covers depends on mount: a staggered wall covers the whole top
     row as one run; otherwise each top case is its own run. A run wider than
     2W needs the two-layer stagger (lower layer structurally required). Any
     drawer that keeps at least one stopper pair seats those into the CL. */
  {
    const topUnits = units.filter(u => u.topIdx === maxTop);
    /* ⚠ RUN WIDTH IS THE CONTIGUOUS TOP RUN, NOT THE PER-CASE WIDTH. The first
       version used each top case's own width and classified the 3W starter's
       Cover Lower as option while the planner said core - caught by the
       cross-tool parity check. The planner's ctx.runs spans contiguous top
       columns, and brickTiling(3) on that run is the staggered 1W+2W tiling
       whose lower layer ties the sections together. This generator tiles the
       SAME pieces (CL-2W + CL-1W) but had asked the question per case. The
       fact must be gathered the way the owner of the policy gathers it. */
    const topCols = new Set();
    topUnits.forEach(u => { for (let c = u.col; c < u.col + u.w; c++) topCols.add(c); });
    const contiguousRuns = [];
    for (let c = 0, run = null; c < totalW; c++) {
      if (topCols.has(c)) { if (!run) contiguousRuns.push(run = { w: 1 }); else run.w++; }
      else run = null;
    }
    const runWidths = isStaggered ? [totalW] : contiguousRuns.map(r => r.w);
    const anyDrawerStoppers = units.some(u =>
      (u.fill === 'decor' || u.fill === 'classic') &&
      Array.from({ length: u.w }, (_, k) => u.col + k)
        .some(c => !stopperOff(u, c) && !shelfAbove(c, u.topIdx)));
    coverFacts = {
      staggerRequired: runWidths.some(w => w > 2),
      hasStoppers: anyDrawerStoppers,
    };
  }

  const cabinets = [];   // each cabinet's door + hardware, installed in their own steps after the covers
  const cabBuy = { magnets: 0, knobScrews: 0 };   // what the doors add to the shopping sentence (handles count themselves)
  units.forEach((u, i) => {
    /* A SHELF is ASSEMBLED from 1H rings, never printed as one tall case: a
       case at the bottom (its floor carries the slots the insert's integrated
       stoppers snap through) plus one CASE EXTENDER per further 1H of height.
       So a shelf's case node is ALWAYS 1H whatever the unit's own height —
       exactly the planner's billing, `sizeToken(p.w, 1)` + (h − 1) extenders.
       Every other fill is one printed case at its own size.
       ⚠ Keyed on 'shelf' EXPLICITLY, not on a shared "stacked fill" flag. A
       CABINET is billed differently — the planner gives a simple one
       (1 + shelves) CASES plus the remaining extenders, and an advanced one a
       case/extender/insert stack per mixed-width compartment — so this must not
       silently become the cabinet rule the day the door models land. */
    const isShelfUnit = u.fill === 'shelf' || isCabinet3D(u, build);   // a cabinet's shell stacks the same way
    const rings = isShelfUnit ? u.hh / 2 : 1;     // 1H rings; extenders = rings − 1
    const H = isShelfUnit ? '1' : H_LABEL[u.hh];
    const HT = isShelfUnit ? '1' : H_TEXT[u.hh];   // for the step titles: 1.5, not the file name's 15
    const caseNode = `${L}-${u.w}W-${H}H_Case`;
    const bottom = row0 + u.rowIdx * PITCH_HALF_Y;
    const caseH = u.hh * PITCH_HALF_Y + 3;
    const cx = spanCenter(u);
    const left = cx - u.w * PITCH_X / 2, right = cx + u.w * PITCH_X / 2;
    const isBase = caseFeet && u.rowIdx === 0; // shares the bench stage with its feet
    const isTop = u.topIdx === maxTop;
    // Stages: tabletop non-base cases settle from behind. Wall TOP cases stage
    // at a forward bench (so the cover can be attached, and the two steps —
    // assemble, then hang — each end at a deterministic state). Wall lower rows
    // and ALL under-table cases have no stage (they slide straight in via
    // enter+move). Staggered top cases share one bench stage ('wtop') so the
    // whole row hangs together; per-column top cases each get their own.
    const st = hangs ? (isWall && isTop ? (isStaggered ? 'wtop' : `w${i}`) : null) : (isBase ? 'base' : `c${i}`);
    if (st && !isBase) stages[st] = isWall ? [0, WALL.drop, wallBench] : [0, 0, slideBack];
    const stg = st ? { stage: st } : {};
    inst.push({ id: `case${i}`, node: caseNode, pos: [cx, bottom, 0], ...stg });
    /* The case IS the unit's enclosure, exactly as the extender above it is -
       the planner has tagged it `core("unit.enclosure")` all along, and this
       row carried NO requirement, so the cross-tool parity test could not
       compare it at all (it dropped every row without one). Migrated
       2026-08-29 with the QuickLock pair below. */
    add(caseNode, `Case ${L}-${u.w}W-${H}H`, 'Case', links.cases, 1, false, false,
      { requirement: REQ.core('unit.enclosure') });
    /* ---- case extenders (shelf units above 1H) ----------------------------
       Each ring sits exactly ONE ROW of pitch above the last — the same rule
       that stacks cases, and the reason a stack is dimensionally identical to
       the tall case it replaces: a 1H case occupies 56 mm of pitch and stands
       59 mm (the 3 mm dovetail seats into whatever is above), so case + one
       extender tops out at 115 mm — exactly `caseH` for hh 4. MEASURED: every
       extender GLB is 88·w × 59 × L, bottom-anchored, X/Z centred.
       `owner` names the planner unit the way the insert's and the magnet clip's
       instances do. */
    const extNode = `CaseExtender_${L}-${u.w}W-1H`;
    const extIds = [];
    for (let k = 1; k < rings; k++) {
      const id = `ext${i}_${k}`;
      extIds.push(id);
      inst.push({ id, node: extNode, pos: [cx, bottom + k * PITCH_HALF_Y * 2, 0], owner: u.id, ...stg });
    }
    if (extIds.length)
      /* CORE on `unit.enclosure`, no basis — byte-for-byte the planner's own
         classification. An extender is not an addition to a finished unit; it
         is the interchangeable way a shelf reaches its height, so it is
         enclosure exactly as the case is. */
      add(extNode, `Case Extender ${L}-${u.w}W`, 'CaseExtender', extenderLinks(links.extender, L, u.w),
        extIds.length, false, false, { requirement: REQ.core('unit.enclosure') });
    /* QuickLocks: one handed pair per UNIT, outer walls, hosted by the TOPMOST
       ring, y = unitBottom + caseH − 23.32 (DERIVED from 1H ground truth 35.68;
       the QuickLock GLB is 23.30 tall, so its sprung tab finishes flush with
       that ring's top and engages whatever seats above).
       ⚠ This line needs NO shelf special-case, and that is a real check on the
       stacking rule rather than a coincidence: for hh 4 it resolves to
       bottom + 91.68, and the extender's own bottom is bottom + 56 — putting
       the pair 35.68 above the ring that hosts it, the calibrated offset
       exactly. MEASURED on the GLBs: the extender reproduces 96.9% of the
       case's vertices in that wall window (100% over the top 6 mm), so it
       carries the same QuickLock channel.
       ⚠⚠ OPEN, ASKED OF JOEY 2026-08-29: whether the case↔extender SEAM also
       takes a pair, i.e. one pair per RING rather than per unit. Today's count
       mirrors the planner's (`totalCases`, which excludes extenders), so the
       two tools agree either way; if the answer is per-seam, it is this loop
       and the planner's `totalCases` that change, together. */
    /* ⚠⚠ ONE PAIR PER RING, NOT PER UNIT (Joey 2026-08-29). EVERY seam locks:
       the base case takes a pair AND so does each extender stacked on it, so a
       3H shelf carries three pairs. Asked because both independent reviewers
       flagged that the geometry could not settle it — the extender has the
       channel, but having one does not prove it must be populated. It must.
       A one-printed-piece case is still ONE ring whatever its height (a 2H case
       has a single channel near its top), so `rings` is 1 for every other fill
       and this loop reproduces the old single pair exactly.
       ⚠ THE TOP RING KEEPS THE BARE `ql<i>L/R` IDS. Every dip/pop site names
       them — `qlsUnder`, the wall and under-table slides, the cover benches —
       and the pair those mean is the one a unit or cover slides OVER, which is
       always the topmost. Lower rings get `_<k>` ids. Since 2026-09-21 they DO take a dip: an
       extender slides on like a case (see shelfFit), so the pair beneath it is
       pressed down and pops exactly as the top pair does under a cover. */
    const qlId = (k, hand) => `ql${i}${hand}` + (k === rings - 1 ? '' : `_${k}`);
    const qlIds = [];
    for (let k = 0; k < rings; k++) {
      /* Ring k's own bottom + the calibrated 35.68. The two branches AGREE on a
         shelf (caseH = rings·56 + 3, so caseH − 23.32 = (rings−1)·56 + 35.68);
         the top-ring form is kept verbatim because it is also the ONLY ring on
         every other fill, where caseH may be a tall one-piece case and the old
         calibration must be reproduced byte-for-byte. */
      const qy = k === rings - 1
        ? bottom + caseH - 23.32
        : bottom + k * PITCH_HALF_Y * 2 + 35.68;
      const idL = qlId(k, 'L'), idR = qlId(k, 'R');
      qlIds.push(idL, idR);
      inst.push({ id: idL, node: 'QuickLock-L', pos: [left + 3.88, qy, 65.02 - dz], ...stg });
      inst.push({ id: idR, node: 'QuickLock-R', pos: [right - 3.45, qy, 65.02 - dz], ...stg });
    }
    /* `unit.join` is CORE with no neighbour: a lone case's tabs are still
       engaged by whatever receives it - the Lower cover on tabletop, the bench
       cover on wall, the rails under-table (the dip-and-pop timeline shows
       exactly that). The obligation is "lock this ring to whatever receives
       it", never "lock it to the next case". Matches the planner's own
       reasoning verbatim; no basis on either side. */
    add('QuickLock-L', 'QuickLock L', 'QuickLock', links.hw, rings, false, false,
      { requirement: REQ.core('unit.join') });
    add('QuickLock-R', 'QuickLock R', 'QuickLock', links.hw, rings, false, false,
      { requirement: REQ.core('unit.join') });

    const isDrawer = u.fill === 'decor' || u.fill === 'classic';
    const hasMagnet = isDrawer && u.closure === 'magnet'; // planner "Drawer close = Magnets"
    const hasPushClick = isDrawer && u.closure === 'pushclick'; // planner "Drawer close = Push-Click"
    // move together during a wall hang / under-table slide. Extenders are part
    // of the enclosure, so they ride with it wherever the whole unit travels —
    // and so does EVERY ring's QuickLock pair, not just the topmost.
    const members = [`case${i}`, ...extIds, ...qlIds];
    const clipText = 'Magnet closure: snap the clip into the back-wall slot (magnet pressed in back-to-front, clip lowered) · unreachable after assembly, so now is the time.';
    const pushText = 'Push-Click closure: from inside the case, push the PR-001 latch body-first through the back hole until its barbs click, then press the retainer down into the back-wall slot over its flange · unreachable after assembly, so now is the time. The carrier and its folded striker go on the drawer, not in here.';
    let mcId, mgId, prId, lhId, lpId, ljaId, ljbId, pcSeat = null;
    if (hasMagnet) {
      // magnet clip in the case back: one per drawer bay, LEFT slot on 2W,
      // center on 3W, left-center on 4W (Joey's rule). TUNED y/z for 1H,
      // DERIVED for other heights (clip rides the wall top).
      const slotCol = u.w <= 2 ? 0 : 1;
      const mx = colCenter(u.col + slotCol);
      const mcy = bottom + caseH - 23.2;
      mcId = `mc${i}`; mgId = `mg${i}`;
      inst.push({ id: mcId, node: 'MagnetClip_10x2mm', pos: [mx, mcy, -85.7 + dz], owner: u.id, ...stg });
      inst.push({ id: mgId, node: 'Magnet_10x2mm', pos: [mx, mcy + 4.2, -86 + dz], owner: u.id, ...stg });
      // ⚠ OPTION rows, classified by the SHARED contract, not by this file: they
      // exist only because THIS drawer chose magnetic closure. Per-unit basis,
      // so add() accumulates selectedCount across the drawers that opted in -
      // the shared BOM stores totals; which drawer stays in the instances above.
      const magReq = {
        requirement: REQ.option('drawer.closure', 'drawer.closure.magnet'),
        basis: REQ.basis('drawer.closure', 'magnet', 'unit', 1),
      };
      add('MagnetClip_10x2mm', 'Magnet Clip 10×2', 'MagnetClip', links.hw, 2, false, false, magReq);
      add('Magnet_10x2mm', 'Magnet 10×2 mm', 'Magnet', { buy: BUY.magnets }, 2, true, false, magReq);
      members.push(mcId, mgId);
    } else if (hasPushClick) {
      /* Push-Click puts its RETAINER where the magnet clip's case-side half goes - the same
         back-wall slot, same column rule - because that is where the bought PR-001 latch sits,
         through the case's back hole, and the retainer is what holds it there. The carrier and
         the striker are NOT in here: they ride the drawer (see the drawer loop below). That is
         the opposite of what this file would have assumed from the part names, and it comes
         from Joey's own assembly of the three pieces, 2026-12-18.
         Z: the magnet clip is 2.4 deep centred on -85.7, so its front face is -84.5. The
         retainer is 1.8 deep and shares that face, which puts its centre at -85.4. */
      const slotCol = u.w <= 2 ? 0 : 1;
      const px = colCenter(u.col + slotCol);
      const py = bottom + caseH - 23.2;      // the same seat the magnet clip uses
      prId = `pr${i}`; lhId = `lh${i}`; lpId = `lp${i}`; ljaId = `lja${i}`; ljbId = `ljb${i}`;
      // the bought latch behind it, housing and plunger in one frame (see PC_LATCH): the plunger rests out, claws open
      const ly = py + PC_LATCH.dy;
      pcSeat = [px, ly + 3.45, -84.5 + dz];   // the latch's centre at the retainer's front face: what the close-up aims at
      inst.push({ id: lhId, node: 'PR001_Latch_Housing', pos: [px, ly, PC_LATCH.z + dz], owner: u.id, ...stg });
      inst.push({ id: lpId, node: 'PR001_Latch_Plunger', pos: [px, ly, PC_LATCH.z + dz], owner: u.id, ...stg });
      // its claw arms, in the same frame: they go wherever the plunger goes
      inst.push({ id: ljaId, node: 'PR001_Latch_JawL', pos: [px, ly, PC_LATCH.z + dz], owner: u.id, ...stg });
      inst.push({ id: ljbId, node: 'PR001_Latch_JawR', pos: [px, ly, PC_LATCH.z + dz], owner: u.id, ...stg });
      inst.push({ id: prId, node: 'PushClick_Retainer', pos: [px, py, -85.4 + dz], owner: u.id, ...stg });
      // one printed SET per drawer, unlike the magnet's pair - the shared BOM bills it that way
      const pcReq = {
        requirement: REQ.option('drawer.closure', 'drawer.closure.pushclick'),
        basis: REQ.basis('drawer.closure', 'pushclick', 'unit', 1),
      };
      // ⚠ no store links: the hardware is not published yet, and main.js renders no link block
      // when `links` is absent. The latch has no verified listing either. One row for it: its plunger
      // is the same bought part, named through manifest.nodeAlias.
      add('PushClick_Retainer', 'Push-Click Retainer', 'PushClick', null, 1, false, false, pcReq);
      add('PushClick_Carrier', 'Push-Click Carrier', 'PushClick', null, 1, false, false, pcReq);
      add('PushClick_Striker', 'Push-Click Striker', 'PushClick', null, 1, false, false, pcReq);
      add('PR001_Latch_Housing', 'PR-001 push-to-open latch', 'Latch', null, 1, true, false, pcReq,
        'Bought, not printed · one per drawer. Sold as PR-001, and as PR-002 — the same part.');
      members.push(lhId, lpId, ljaId, ljbId, prId);
    }
    // the closure that this drawer actually chose, for the assembly step notes below
    const closureId = mcId || prId;
    const closureText = hasPushClick ? pushText : clipText;
    // what the closure actually put in the CASE, as ENTRANCE GROUPS in fitting order - one beat each. The magnet's
    // clip and magnet are one beat (the clip from above, the magnet from behind: unchanged since 2026-08). Push-Click
    // is two: the latch, housing and plunger as one piece, pushed in from inside the case (`seat`: straight to its
    // seat, never lifted), THEN the retainer dropped over it. `from: 'up'` takes each step's own lift.
    const closureGroups = hasMagnet ? [[{ id: mcId, from: 'up' }, { id: mgId, from: [0, 0, -30] }]]
      : hasPushClick ? [[lhId, lpId, ljaId, ljbId].map(id => ({ id, from: [0, 0, 30], seat: true })), [{ id: prId, from: 'up' }]]
      : [];
    const closureIds = closureGroups.flat().map(p => p.id);
    const fromOf = (p, up) => (p.from === 'up' ? [0, up, 0] : p.from);
    // one enter phase per group; a latch group moves as one piece
    const closurePhases = (up, at) => closureGroups.map(g => ({
      enter: g.map(p => ({ id: p.id, ...(at ? { at } : {}), from: fromOf(p, up) })),
      ...(g.every(p => p.seat) ? { sync: true } : {}),
    }));
    /* PUSH-CLICK'S CASE SIDE, CLOSE UP (Joey 2026-12-19: "what about assembly into the case, snapping in the parts").
       The first push-click case shows it: a close camera looking into the open case at its back wall; the latch
       (housing, plunger and its two claw arms, one piece) drops in in front of the hole and is pushed BODY FIRST through it - a detent:
       it stalls on its barbs and clicks home; then the retainer comes down into its slot in ONE smooth drop, capping the
       flange (Joey 2026-12-19: landing above the slot and then a detent press "moves in a jagged motion, like pauses a few
       times instead of a single smooth downward movement"). `base` is where the case stands during the step (its bench stage, or the
       under-table step's out-front offset, which that step cancels itself); every offset here is cancelled here. */
    const latchFit = (base, stOff, restore) => {
      const IN = 30, UP = 28, add = (a, b) => a.map((v, k) => v + b[k]);
      const at0 = base || [0, 0, 0];
      const target = add(add(pcSeat, stOff || [0, 0, 0]), at0);
      return [
        { camera: { t: 48, p: 52, r: 120, target } },   // into the open case, from above its front corner
        { enter: [lhId, lpId, ljaId, ljbId].map(id => ({ id, at: add(at0, [0, 0, IN]), from: [0, UP, 0] })), sync: true },
        { move: [lhId, lpId, ljaId, ljbId].map(id => ({ id, by: [0, 0, -IN], ease: 'detent' })) },   // body first: click
        { enter: [{ id: prId, at: at0, from: [0, UP + 20, 0] }] },                          // straight down into its slot, one move
        ...(restore ? [{ camera: restore }] : []),
      ];
    };
    const closureWord = hasPushClick ? 'latch and retainer' : 'magnet clip';
    /* ---- shelf insert (+ its optional lip) --------------------------------
       CORE on `unit.fill`, exactly as the planner bills it: there is no "empty"
       fill, so the insert IS how a shelf unit is filled, not an addition to a
       bare case. The lip is a real OPTION — it has a genuine off state, and a
       shelf without one is still a shelf (Joey 2026-08-28).
       ⚠ NEITHER PART IS PUBLISHED YET, so both rows deliberately carry NO
       store links (main.js renders no link block when `links` is absent) and
       say so in their note — the viewer's honest equivalent of the planner's
       "coming soon" gate. Wire LINKS/LINKS_BY_LEN the day the pages go live. */
    const isShelf = u.fill === 'shelf' || isCabinet3D(u, build);   // a cabinet's bottom insert sits where a shelf's does
    /* 'front' | 'both'; the field's ABSENCE is "no lip". A rear-only shelf is
       deliberately not expressible - Joey's rule is front first, always
       (2026-08-28), so the control is a 3-state cycle and a shelf can never
       end up with an open front edge. ⚠ 'both' CLAMPS to the front lip on a
       collection whose deck has no mid slot, rather than erroring: the choice
       survives if the same build is later switched to a 240/270. */
    const lipMode = isShelf && (u.lip === 'front' || u.lip === 'both') ? u.lip : null;
    const midGap = LIP.mid[L];
    let shId = null, lipIds = [], lipMidZ = SHELF.z;
    if (isShelf) {
      const shNode = `ShelfInsert_${L}-${u.w}W`;
      shId = `sh${i}`;
      // `owner` names the planner unit, the same way a magnet clip names its
      // drawer — it is what lets the identify card find which shelf to retoggle.
      inst.push({ id: shId, node: shNode, pos: [cx, bottom + SHELF.drop, SHELF.z], owner: u.id, ...stg });
      add(shNode, `Shelf Insert ${L}-${u.w}W`, 'ShelfInsert', links.shelfInsert, 1, false, false,
        { requirement: REQ.core('unit.fill'), basis: REQ.basis('fill', 'shelf', 'unit', 1) },
        links.shelfInsert ? null : 'Not published yet · the model is coming soon.');
      members.push(shId);
      if (lipMode) {
        const lipNode = `ShelfLip_${u.w}W`;
        // front-flush like the insert, but the lip's depth is FIXED at 16, so
        // unlike SHELF.z this centre does depend on the collection length.
        const frontZ = depth / 2 - LIP.depth / 2;
        // ONE part, at one or two positions - the same ShelfLip_<w>W either way,
        // so the BOM row simply carries qty 2.
        const spots = lipMode === 'both' && midGap ? [frontZ, frontZ - midGap] : [frontZ];
        spots.forEach((z, k) => {
          const id = `lip${i}${k ? 'm' : ''}`;
          inst.push({ id, node: lipNode, pos: [cx, bottom + LIP.y, z], owner: u.id, ...stg });
          lipIds.push(id);
        });
        /* The lip links to the length's SHELF INSERT page, because that is
           where its STLs live - so the note says so, or the download button
           reads as pointing at the wrong product. Both flip automatically the
           moment LINKS_BY_LEN.shelfInsert is filled in. */
        add(lipNode, `Shelf Lip ${u.w}W`, 'ShelfLip', links.shelfInsert, spots.length, false, false,
          { requirement: REQ.option('shelf.retention', 'shelf.lip'),
            basis: REQ.basis('shelf.lip', 'on', 'unit', 1) },
          links.shelfInsert ? `Included in the ${L} shelf insert download.`
                            : 'Not published yet · the model is coming soon.');
        members.push(...lipIds);
        // centre of the band the lips occupy - the front one, or midway between
        // the pair - so a two-lip shelf frames both rather than one and a gap
        lipMidZ = spots.reduce((a, z) => a + z, 0) / spots.length;
      }
    }
    /* ---- side covers (v2609), on this unit's exposed walls -------------------
       ENHANCEMENT on `unit.side_finish`, byte-for-byte the bill's classification: decorative, and droppable with every
       obligation still met. `owner` names the unit, so a cover selects, drags and takes "this unit only" colours with
       it. Staged only where the case is assembled on a stage it then leaves with (the wall bench): on a tabletop the
       cover goes on after the case has settled home, and the hanging rows that slide in carry it in `members`. */
    /* `sideCovers: false` on the record draws none. No planner record can carry it (sanitizeBuild keeps BUILD_FIELDS
       only, pinned to the old planner); it is for a FIXED workload that must not move with this feature - the orbit
       benchmark's 80-unit build (orbit-bench.js benchBuild), whose 2026-09-14 series compares part for part. */
    const scStaged = isWall && isTop;
    // the covers on each exposed side, bottom first (coverPieces): one as tall as the unit where that size is made, else the
    // made sizes that add up to it, each at its own height up the unit
    const scPieces = build.sideCovers !== false ? coverPieces(u, L) : [];
    const scAt = scPieces.map((h, k) => scPieces.slice(0, k).reduce((a, x) => a + x, 0));   // half-rows up from the unit's bottom
    const scIds = sideOf(u).flatMap(side => scPieces.map((h, k) => {
      const scNode = `SideCover_${L}-${H_LABEL[h]}H`;
      const id = `sc${i}${side < 0 ? 'L' : 'R'}${scPieces.length > 1 ? k : ''}`;
      inst.push({ id, node: scNode, pos: [side < 0 ? left + SIDE.x : right - SIDE.x, bottom + SIDE.y + scAt[k] * PITCH_HALF_Y, SIDE.z], ...(side > 0 ? { yaw: 180 } : {}), owner: u.id, ...(scStaged ? stg : {}) });
      add(scNode, `Side Cover ${L}-${H_LABEL[h]}H`, 'SideCover', links.sideCover, 1, false, false, { requirement: REQ.enhancement('unit.side_finish') });
      return { id, side, x: side < 0 ? left + SIDE.x : right - SIDE.x };
    }));
    if (hangs) members.push(...scIds.map(s => s.id));
    /* ---- cabinet door + hardware ---- */
    const cab = isCabinet3D(u, build) ? (() => {
      const hand = u.hinge === 'right' ? 'right' : 'left';
      const s = hand === 'right' ? -1 : 1;                        // +1: the hinge on the left (-X) wall
      const hw = u.w * PITCH_X / 2, front = depth / 2, h = u.hh / 2;
      const ds = CABINET.styles[build.doorStyle] || CABINET.styles.essential;
      // (a record with no door style at all, an old link's, IS the Essential door: no "undefined doors" line for it)
      if (build.doorStyle && !CABINET.styles[build.doorStyle]) warnings.push(`${build.doorStyle} doors aren't modeled yet · showing the Essential door.`);
      const wallX = (o) => s * (o.wall === 'hinge' ? -hw + o.x : hw + o.x);
      const at = (o, ring) => [cx + wallX(o), bottom + o.y + ring * PITCH_HALF_Y * 2, front + o.z];
      const rings3 = h >= 2 ? [0, rings - 1] : [0];
      const tag = (k) => String.fromCharCode(97 + k);
      const ids = { body: rings3.map((r, k) => `cbh${i}${tag(k)}`), side: rings3.map((r, k) => `cls${i}${tag(k)}`),
                    claws: rings3.map((r, k) => `cbc${i}${tag(k)}`), dclip: rings3.map((r, k) => `cld${i}${tag(k)}`),
                    smag: rings3.map((r, k) => `cms${i}${tag(k)}`), dmag: rings3.map((r, k) => `cmd${i}${tag(k)}`),
                    pin: rings3.map((r, k) => `cbp${i}${tag(k)}`),
                    door: `door${i}`, grip: `dg${i}` };
      const R = hand === 'right';
      const nodes = { body: `CabinetHinge_Body_${R ? 'R' : 'L'}`, claws: `CabinetHinge_Claws_${R ? 'R' : 'L'}`,
                      side: `CabinetLatch_Side_${R ? 'L' : 'R'}`, dclip: `CabinetLatch_Door_${R ? 'L' : 'R'}`,
                      door: `Door_${ds.label}_${u.w}W-${h}H${R ? '_RH' : ''}` };
      rings3.forEach((ring, k) => {
        inst.push({ id: ids.body[k], node: nodes.body, pos: at(CABINET.hingeBody, ring), owner: u.id, ...stg });
        inst.push({ id: ids.side[k], node: nodes.side, pos: at(CABINET.sideClip, ring), owner: u.id, ...stg });
        inst.push({ id: ids.claws[k], node: nodes.claws, pos: at(CABINET.claws, ring), owner: u.id, rides: ids.door, type: 'CabinetHinge', billedOn: ids.body[k], ...stg });   // no row of its own: billed on the body (keysInBuild counts the hinge once)
        inst.push({ id: ids.dclip[k], node: nodes.dclip, pos: at(CABINET.doorClip, ring), owner: u.id, rides: ids.door, ...stg });
        // the magnets: the disc's centre at the clip's pocket (the GLB's origin is its bottom edge, 5 below the centre)
        const mag = (m, clip) => [clip[0] + s * m.x, clip[1] + m.y - 5, clip[2] + m.z];
        inst.push({ id: ids.smag[k], node: 'Magnet_10x2mm', pos: mag(CABINET.magnet.side, at(CABINET.sideClip, ring)), rot: [0, 90, 0], owner: u.id, ...stg });
        inst.push({ id: ids.dmag[k], node: 'Magnet_10x2mm', pos: mag(CABINET.magnet.door, at(CABINET.doorClip, ring)), rot: [0, 90, 0], owner: u.id, rides: ids.door, ...stg });
        // the pin stands on the hinge axis; it turns about its own axis, so it need not ride the door
        const body = at(CABINET.hingeBody, ring);
        inst.push({ id: ids.pin[k], node: 'HingePin_Filament175', pos: [cx + s * (-hw + CABINET.pivot.x), body[1] + CABINET.pin.y, front + CABINET.pivot.z], owner: u.id, type: 'HingePin', ...stg });
      });
      // the door: its hinge edge CABINET.hingeEdge in from the hinge-side wall; a Chevron face's lip reaches past it
      const dw = u.w * PITCH_X - 10, edge = -hw + CABINET.hingeEdge;
      const doorCx = s * (edge - ds.lip + (dw + ds.lip) / 2), doorBack = front + CABINET.doorBack;
      const doorPos = [cx + doorCx, bottom + CABINET.doorY, doorBack + ds.t / 2];
      const pivot = [cx + s * (-hw + CABINET.pivot.x) - doorPos[0], front + CABINET.pivot.z - doorPos[2]];
      // `hinge` lets the stage swing this door on demand (Build's Open door): the axis in the door's frame and the open angle
      inst.push({ id: ids.door, node: nodes.door, pos: doorPos, owner: u.id, hinge: { pivot, deg: -s * CABINET.open }, ...stg });
      // the grip: a knob on a 1H door's centre hole, the build's handle upright on a taller door's two holes
      const holeX = cx + s * (edge + dw - CABINET.handleIn), midY = bottom + CABINET.doorY + (h * PITCH_HALF_Y * 2 - 1) / 2;
      const knob = CABINET.knobs[build.handleStyle] || CABINET.knobs.deco;
      const grip = h === 1
        ? { id: ids.grip, node: knob.node, pos: [holeX, midY - knob.h / 2, doorBack + ds.t + knob.d / 2], owner: u.id, rides: ids.door, ...stg }
        : { id: ids.grip, node: handleStyle.node, pos: [holeX + handleStyle.h / 2, midY, doorBack + ds.t + handleStyle.d / 2], rot: [0, 0, 90], owner: u.id, rides: ids.door, ...stg };
      inst.push(grip);
      /* the grip's M3 screws, driven in from behind: the head on the counterbore floor (ds.cb behind the face), the
         shank toward the front (the screw GLB carries it along depth, head at -Z, 1.65 head + 6 mm shank; the build's
         M3 x 8 / x 10 are drawn with the library's M3 x 6) - one for a knob, two 44 mm apart for a handle */
      const floorZ = doorBack + ds.t - ds.cb;
      const screwYs = h === 1 ? [midY] : [midY - 22, midY + 22];
      const screws = screwYs.map((y, n) => {
        const id = `dsc${i}_${n}`;
        inst.push({ id, node: SCREW_M3.node, pos: [holeX, y - SCREW_M3.h / 2, floorZ + 2.18], owner: u.id, rides: ids.door, type: 'Screw', ...stg });   // billed by the planner as M3 x 8 / x 10
        return id;
      });
      const n = rings3.length, side = R ? 'right' : 'left', mark = R ? 'L' : 'R', otherSide = R ? 'left' : 'right';
      add(nodes.door, `${ds.label} Door ${u.w}W-${h}H${R ? ' (right-hinged)' : ''}`, 'Faceplate', null, 1, false, false, { requirement: REQ.core('unit.fill') }, 'Not published yet.');
      // the hinge PRINTS AS ONE PART (Joey 2026-11-19): body and claws are two models only so the claws can turn with the
      // door - one row, on the body's node
      add(nodes.body, `Cabinet Hinge (${side}-hinged door)`, 'CabinetHinge', null, n, false, false, { requirement: REQ.core('unit.fill') }, 'Prints as one part, body and claws together. Optional: a 47 mm length of 1.75 mm filament (PETG slides best) down its barrel, cut flush.');
      add(nodes.side, `Door Latch (${mark}) - side clip`, 'CabinetLatch', null, n, false, false, { requirement: REQ.core('unit.fill') }, 'Takes a 10×2 mm magnet.');
      add(nodes.dclip, `Door Latch (${mark}) - door clip`, 'CabinetLatch', null, n, false, false, { requirement: REQ.core('unit.fill') }, 'Takes a 10×2 mm magnet.');
      add('Magnet_10x2mm', 'Magnet 10×2 mm', 'Magnet', { buy: BUY.magnets }, 2 * n, true, false, { requirement: REQ.core('unit.fill') }, 'Two per door latch, one in each clip · each pair must attract.');
      cabBuy.magnets += 2 * n; if (h === 1) cabBuy.knobScrews += 1;
      if (h === 1) add(knob.node, knob.label, 'Handle', null, 1, false, false, { requirement: REQ.core('drawer.grip') }, 'Not published yet.');
      else add(handleStyle.node, handleStyle.label, 'Handle', handleStyle.links, 1, false, false, { requirement: REQ.core('drawer.grip') });

      /* ---- the steps (built after the covers, when every case is home) ---- */
      const riders = [ids.door, ...ids.claws, ...ids.dclip, ...ids.dmag, ids.grip, ...screws];   // everything that turns with the door
      const deg = -s * CABINET.open, OPEN = 0.8;               // the door is hung and its clips fitted 80 % open (Joey 2026-11-19)
      const pivotW = [cx + s * (-hw + CABINET.pivot.x), front + CABINET.pivot.z];
      const turn = ([x, y, z], f) => {                                                 // a point carried round the hinge axis
        const a = deg * f * Math.PI / 180, dx = x - pivotW[0], dz = z - pivotW[1];
        return [pivotW[0] + dx * Math.cos(a) + dz * Math.sin(a), y, pivotW[1] - dx * Math.sin(a) + dz * Math.cos(a)];
      };
      const norm = (a) => ((a + 540) % 360) - 180;
      const plus = (p, q, k = 1) => p.map((v, j) => v + k * q[j]);
      const doorH = h * PITCH_HALF_Y * 2 - 1, doorMid = [doorPos[0], doorPos[1] + doorH / 2, doorPos[2]];
      const hingeAt = (k) => { const q = at(CABINET.hingeBody, rings3[k]); return [q[0], q[1] + 24, q[2]]; };
      const sideAt = (k) => { const q = at(CABINET.sideClip, rings3[k]); return [q[0], q[1] + 21, q[2]]; };
      const clipAt = (k) => { const q = at(CABINET.doorClip, rings3[k]); return [q[0], q[1] + 21, q[2]]; };
      const clawsAt = (k) => { const q = at(CABINET.claws, rings3[k]); return [q[0], q[1] + 18, q[2]]; };   // the claws are 36 tall
      // the open door's normals: its front faces nO, its width runs along wO (a world turn of +Z and +X by the open angle)
      const aO = deg * OPEN * Math.PI / 180;
      const nO = [Math.sin(aO), 0, Math.cos(aO)], wO = [Math.cos(aO), 0, -Math.sin(aO)];
      // a wall's inner face is seen through the open front, from the front and across the case - never through the wall
      const camHinge = (k) => ({ t: s * 46, p: 72, fitR: 42, target: hingeAt(k) });
      const camSide = (k) => ({ t: -s * 46, p: 72, fitR: 40, target: sideAt(k) });
      /* the parts that mount on the case's walls come in clear of the wall (Joey 2026-11-19: straight back, their pegs
         would hit the case): held IN mm toward the case's middle, slid back to the front slots, then out against the
         wall so the pegs go into the slots, then down to click. The pegs stand 2.55 mm off the plate. */
      const IN = 5, inHinge = s * IN, inLatch = -s * IN;
      // a latch clip takes its magnet held out in front of its slot, seen from the wall side its pocket opens on
      const ZS = 40;
      const camSideMag = (k) => ({ t: s * 62, p: 74, fitR: 24, target: plus(sideAt(k), [inLatch, SIDE.lift - 9, ZS]) });
      // the door's back in the open pose: from the side it faces, turned 25 degrees toward the front
      const tBack = norm(deg * OPEN + 180 - s * 25);
      const CO = 26;                                            // a door clip is held this far off the door's back for its magnet
      /* and it goes on like the other hardware (Joey 2026-11-20): its two pegs into the door's slots, then slid DOWN to lock.
         The slots are 10 mm tall and the pegs 5.7 (Door_Chevron_1W-1H and CabinetLatch_Door_R raws, sections 2026-11-20);
         seated, the pegs sit 0.15 mm off the slots' bottoms, so they go in 4.0 higher, 0.15 under the tops. */
      const CLIP_SLIDE = 4.0;
      const camGripBack = { t: tBack, p: 74, fitR: h === 1 ? 34 : 58, target: turn([holeX, midY, doorBack], OPEN) };
      // the grip goes on last, the door hung and swung open: its front, seen from the side it faces, turned toward the front
      const camGripFrontOpen = { t: norm(deg * OPEN + s * 25), p: 80, fitR: h === 1 ? 34 : 58, target: turn([holeX, midY, doorBack + ds.t], OPEN) };
      const camDoor = { t: -s * 28, p: 72, fitR: Math.hypot(dw, doorH) / 2 * 1.15, target: doorMid };
      // the claws' fingers going into the door's hinge slots: close, from behind the open door, on the hinge edge
      const camClaws = (k, r = 30) => ({ t: tBack, p: 76, fitR: r, target: turn(clawsAt(k), OPEN) });
      const hingeSpan = rings3.length > 1 ? clawsAt(1)[1] - clawsAt(0)[1] : 0;
      const camHang = { t: tBack, p: 74, fitR: Math.max(62, hingeSpan / 2 + 36), target: turn(rings3.length > 1 ? [clawsAt(0)[0], (clawsAt(0)[1] + clawsAt(1)[1]) / 2, clawsAt(0)[2]] : clawsAt(0), OPEN) };
      /* the door takes its latch clips FIRST, loose on the bench (Joey 2026-11-19): floating DZ in front of its seat, the
         rest of the build faded away (the faceplate cinematic), seen from behind - its back faces the case */
      const DZ = 90;
      const camDoorBench = { t: norm(180 - s * 25), p: 74, fitR: Math.hypot(dw, doorH) / 2 * 1.1, target: plus(doorMid, [0, 0, DZ]) };
      const camClipBench = (k) => ({ t: norm(180 - s * 25), p: 70, fitR: 28, target: plus(clipAt(k), [0, -9, DZ - CO / 2]) });
      /* then it is hung OPEN, and it SLIDES on (Joey 2026-11-19: "whichever angle the c-clips are pointed to, the door
         needs to slide straight onto" them, and they end flush with its back). The claws' fingers run along the door's
         width, from the knuckle into its hinge-edge slots (CabinetHinge_Claws sections, 2026-11-19: fingers x -1.3 to
         10.2 at the back face), so the door stands HA further from the hinge along its own width, s * wO, and slides
         straight back toward it. HA clears the fingers' 11.5 mm. */
      const HA = 26, hangAt = wO.map(v => v * s * HA);
      const doorSet = [ids.door, ...ids.dclip, ...ids.dmag];   // what the door carries when it is hung (the grip comes last)
      /* two hinges (Joey): set both claws to the same angle, hook the door on the TOP one first - it hangs a little
         crooked - then push its bottom onto the lower one and it squares up. The crooked hang is in the door's own
         plane: a turn about its front normal nO through the top claws, its bottom TIP mm further along the slide (a
         right-hand turn about nO carries a point below the axis along +wO, so the sign is s). */
      const TIP = 6, tipDeg = hingeSpan ? s * Math.asin(TIP / hingeSpan) * 180 / Math.PI : 0;
      const tip = (to) => ({ swing: [{ anchor: ids.door, pivot, deg, ids: riders, tilt: { at: turn(clawsAt(1), OPEN), axis: nO, deg: tipDeg, ids: doorSet, to } }] });
      // the pin goes down each hinge's barrel while the hinge is held out in front of the case, seen from above and the front
      const ZH = 45, PIN_UP = 16;
      const camPin = (k) => ({ t: s * 30, p: 58, fitR: 40, target: plus(hingeAt(k), [inHinge, SIDE.lift + 6, ZH]) });
      const ring2 = n > 1;
      const pl = ring2 ? 's' : '';
      const gripWords = h === 1 ? `the ${knob.label.toLowerCase()} (one M3 x ${ds.screw} screw)` : `the ${handleStyle.label.toLowerCase()} (two M3 x ${ds.screw} screws)`;
      // polarity, said once where the first magnet goes in and referred to after
      const polarity = `Polarity matters: the two magnets of a latch must attract, or they push the door open. Let each pair snap together and mark the two faces that touch, then fit each magnet with its mark showing through the small hole in its pocket - the holes face each other across the latch, so the marked faces meet.`;
      const steps = () => [
        {
          title: ring2 ? 'Cabinet hinges' : 'Cabinet hinge',
          note: `Fit the hinges to the case first. Each prints as one part, body and claws together. Optional, but it makes the hinge stronger, smoother and quieter: push a length of 1.75 mm filament (PETG slides best) down the hole in its barrel, twisting it back and forth and swinging the hinge a little as you work it in, then cut it flush with the top. From inside the case, hold the hinge a little in from the ${side} wall, slide it back to the front of the wall, then out against it so its four pegs go into the mini-dovetail slots, and push it down to lock${ring2 ? ' · one near the bottom, one near the top' : ''}.`,
          camera: camPin(0),
          phases: rings3.flatMap((r, k) => {
            const hinge = [ids.body[k], ids.claws[k], ids.pin[k]];
            return [
              ...(k ? [{ camera: camPin(k) }] : []),
              { sync: true, enter: [ids.body[k], ids.claws[k]].map(id => ({ id, at: [inHinge, SIDE.lift, ZH], from: [0, 0, 50] })) },
              // the filament: in from above, most of the way, then worked down the rest (it is cut flush at the top)
              { enter: [{ id: ids.pin[k], at: [inHinge, SIDE.lift + PIN_UP, ZH], from: [0, 40, 0] }], pace: 1.3 },
              { move: [{ id: ids.pin[k], by: [0, -PIN_UP, 0], ease: 'detent' }] },
              // back to the front slots clear of the wall, out against it (the pegs into the slots), down to click
              { camera: camHinge(k), move: hinge.map(id => ({ id, by: [0, 0, -ZH] })) },
              { move: hinge.map(id => ({ id, by: [-inHinge, 0, 0] })) },
              { move: hinge.map(id => ({ id, by: [0, -SIDE.lift, 0], hold: SIDE.hold, ease: 'detent' })) },
            ];
          }),
        },
        {
          title: ring2 ? 'Latch clips on the case' : 'Latch clip on the case',
          note: `Press a 10×2 mm magnet into the round pocket on the back of ${ring2 ? 'each' : 'the'} latch clip marked ${mark} - the face that meets the wall, which traps it. ${polarity} Then the clip${pl} go${ring2 ? '' : 'es'} on the ${otherSide} wall like the hinges: held a little in from the wall, slid back to its front, out against it so the pegs go into the slots, then pushed down to lock.`,
          camera: camSideMag(0),
          phases: rings3.flatMap((r, k) => [
            ...(k ? [{ camera: camSideMag(k) }] : []),
            { enter: [{ id: ids.side[k], at: [inLatch, SIDE.lift, ZS], from: [0, 0, 50] }] },
            // the magnet presses in along its own axis from the wall side, where the pocket opens
            { enter: [{ id: ids.smag[k], at: [inLatch, SIDE.lift, ZS], from: [s * 16, 0, 0] }] },
            { camera: camSide(k), move: [ids.side[k], ids.smag[k]].map(id => ({ id, by: [0, 0, -ZS] })) },
            { move: [ids.side[k], ids.smag[k]].map(id => ({ id, by: [-inLatch, 0, 0] })) },
            { move: [ids.side[k], ids.smag[k]].map(id => ({ id, by: [0, -SIDE.lift, 0], hold: SIDE.hold, ease: 'detent' })) },
          ]),
        },
        {
          title: ring2 ? 'Latch clips, then the door' : 'Latch clip, then the door',
          note: `While the door is loose, fit the latch clip${pl} marked ${mark} to its back at the closing edge: slide a 10×2 mm magnet into ${ring2 ? 'each' : 'the'} clip's slot from the face that meets the door, which traps it - its mark showing through the small hole, toward the case magnet - then put the clip's two pegs into the slots in the door and slide it down to lock. Then turn the hinges' C-clips to face outward and slide the door straight onto them, the way their fingers point: they go into the slots in its back from the hinge edge and end flush with it${ring2 ? '. Hook it on the top hinge first, where it hangs a little crooked, then push its bottom onto the lower hinge and it squares up' : ''}. Swing it shut to check: the magnets pull it closed.`,
          camera: camDoorBench,
          phases: [
            { vanish: true, room: 0, camera: camDoorBench },
            { enter: [{ id: ids.door, at: [0, 0, DZ], from: [0, 30, 0] }] },
            ...rings3.flatMap((r, k) => [
              { camera: camClipBench(k) },
              // held off the door's back, high by the slide; the magnet slides into the slot from the door side, then both go
              // on, the pegs into the slots, and slide down to lock
              { enter: [{ id: ids.dclip[k], at: [0, CLIP_SLIDE, DZ - CO], from: [0, 0, -24] }] },
              { enter: [{ id: ids.dmag[k], at: [0, CLIP_SLIDE, DZ - CO], from: [0, 0, 16] }] },
              { move: [ids.dclip[k], ids.dmag[k]].map(id => ({ id, by: [0, 0, CO] })) },
              { move: [ids.dclip[k], ids.dmag[k]].map(id => ({ id, by: [0, -CLIP_SLIDE, 0], hold: SIDE.hold, ease: 'detent' })) },
            ]),
            // back in the room: the claws turn about 80 % open, and the door out front turns with them on its own hinge edge
            { appear: true, room: 1, camera: camHang, swing: [{ anchor: ids.door, pivot, deg, ids: riders, to: OPEN }] },
            // it comes round to stand off the claws (tipped, with two hinges)
            { move: doorSet.map(id => ({ id, by: plus(hangAt, [0, 0, DZ], -1) })), ...(ring2 ? tip(1) : {}) },
            { camera: camClaws(ring2 ? 1 : 0) },
            { move: doorSet.map(id => ({ id, by: hangAt.map(v => -v), ease: 'detent' })) },
            ...(ring2 ? [{ camera: camClaws(0) }, { ...tip(0), pace: 1.4 }] : []),
            { camera: camDoor, swing: [{ anchor: ids.door, pivot, deg, ids: riders, to: 0 }] },
          ],
        },
        {
          // the grip last (Joey 2026-11-19), on the hung door swung open: on from the front, its screws in from behind
          title: h === 1 ? 'Knob' : 'Handle',
          note: `Last, swing the door open and bolt on ${gripWords}: hold it on the front and drive the screw${h === 1 ? '' : 's'} in from behind, until the head${h === 1 ? '' : 's'} sit${h === 1 ? 's' : ''} in the counterbore. Close the door: the magnets hold it shut.`,
          camera: camDoor,
          phases: [
            { camera: camGripFrontOpen, swing: [{ anchor: ids.door, pivot, deg, ids: riders, to: OPEN }] },
            { enter: [{ id: ids.grip, from: nO.map(v => v * 30) }] },
            { camera: camGripBack },
            { enter: screws.map(id => ({ id, from: nO.map(v => -v * 30), spin: 3 })), sync: true },
            { camera: camDoor, swing: [{ anchor: ids.door, pivot, deg, ids: riders, to: 0 }] },
          ],
        },
      ];
      const all = [...ids.body, ...ids.claws, ...ids.pin, ...ids.side, ...ids.smag, ids.door, ids.grip, ...screws, ...ids.dclip, ...ids.dmag];
      return { ids, steps, all };
    })() : null;
    if (cab) cabinets.push(cab);
    /* Close on EACH cover from its own outer side, where no neighbour stands between the camera and it: the 3.8 mm
       slide is the whole lesson, and at a step's own framing it is a few pixels. Framed on the FRONT part of the
       cover, where its top edge passes the case's: the whole cover at 1.15 of its own sphere measured ~6 px of slide
       on a 1280 x 800 Assemble (2026-10-17, the recorded clip); this is about twice that, the approach still in frame.
       `fitR` is aspect-aware like the faceplate cinematic. `off` is where the cover is assembled: the wall bench's
       stage, or the under-table demo case's spot out front. */
    const scLen = depth - 8, scTall = u.hh * PITCH_HALF_Y - 0.4;
    const sideCam = (sc, off) => ({
      t: sc.side * 55, p: 66,
      fitR: Math.hypot(scLen * 0.55, scTall + SIDE.lift, SIDE.out) / 2,
      target: [sc.x + sc.side * SIDE.out / 2 + off[0], bottom + SIDE.y + scTall / 2 + off[1], SIDE.z + scLen / 4 + off[2]],
    });
    const sideFit = ({ at = [0, 0, 0], restore = null } = {}) => {
      const so = (scStaged && st && stages[st]) || [0, 0, 0];
      const off = [so[0] + at[0], so[1] + at[1], so[2] + at[2]];
      const out = [];
      for (const sc of scIds) {
        out.push({ camera: sideCam(sc, off) });
        out.push({ enter: [{ id: sc.id, at: [at[0], at[1] + SIDE.lift, at[2]], from: [sc.side * SIDE.out, 0, 0] }] });
        out.push({ move: [{ id: sc.id, by: [0, -SIDE.lift, 0], hold: SIDE.hold, ease: 'detent' }] });
      }
      if (scIds.length && restore) out.push({ camera: restore });
      return out;
    };
    /* Close on the SHELF while it goes in. Framed by the DECK, not the case:
       the whole install is a 14 mm drop and a 4.93 mm slide, which measured
       6.2 px at the step's own whole-case framing - honest, and nearly
       invisible (Joey 2026-08-28: "it feels really zoomed out"). Sizing off the
       deck's own diagonal puts the slide at roughly 2% of frame width instead.
       ⚠ `p` is SMALLER than the standard 58 because smaller means HIGHER here
       (camUp uses 116 for below) - the camera has to look down INTO the open
       case to see the deck at all.
       ⚠⚠ IT MUST AIM AT THE STAGED POSITION, NOT THE FINAL ONE. The install
       happens while the case is still on its bench, and every mount stages that
       bench somewhere else: tabletop's base sits 110 mm UP (`stages.base`), a
       non-base tabletop case sits `slideBack` BEHIND, a wall top case sits at
       `WALL.benchFwd` in front. Aiming at the resting position pointed the
       camera at empty stage a metre below the action - caught by measuring
       where the deck actually projected, not by reading the code.
       `zBase` covers the one mount with NO stage: the under-table demo case,
       which is moved out front by its own enter offsets instead. */
    const stgOff = (st && stages[st]) || [0, 0, 0];
    const shelfCam = (zBase = 0) => ({
      t: 30, p: 44,
      r: Math.max(300, Math.hypot(u.w * PITCH_X, depth) / 2 * 2.3),
      target: [
        cx + stgOff[0],
        bottom + SHELF.h + stgOff[1],
        stgOff[2] + zBase + (lipIds.length ? lipMidZ : SHELF.z),
      ],
    });
    /* Frame the WHOLE slide-on of the rings: each starts fully behind the ring below (extSlide), and that start is
       the point (Astra 2026-10-03). Measured off the frames: at the wall bench's close shot the start sat behind the
       already-hung neighbours and cut by the frame top, and on the under-table demo the rings played inside the shelf
       close-up, out of frame. `fitR` is the bounding SPHERE of everything the rings travel through - the ring below,
       every ring's start and its seat - so main.js's aspect-aware fit keeps the start on screen at any window shape.
       Viewed from the unit's OUTER side (t sign follows cx), where no neighbour stands between the camera and it, and
       from above (p 55) so the dovetail travel reads along the case walls. */
    const ringCam = (zBase = 0) => {
      const z0 = stgOff[2] + zBase, y0 = bottom + stgOff[1];
      const lenZ = depth + extSlide, tall = rings * PITCH_HALF_Y * 2 + 3;
      return {
        t: cx > 0 ? 35 : -35, p: 55,
        fitR: Math.hypot(lenZ, tall, u.w * PITCH_X) / 2 * 1.05,
        target: [cx + stgOff[0], y0 + tall / 2, z0 + depth / 2 - lenZ / 2],
      };
    };
    /* Everything a SHELF unit adds to whatever bench assembles it, in PHYSICAL
       order: the insert is lowered into the still-open case, its lip dovetails
       in, and only then do the extender rings stack on top.
       ⚠ ONE helper for ALL FOUR assembly paths — tabletop bench, wall
       per-column bench, staggered wall top row, and the under-table demo case.
       That matters, because the staggered row assembled its case and QuickLocks
       and then RETURNED: since the inserts shipped (2026-08-28) a staggered
       wall shelf has been placing its insert and lip as instances no phase ever
       entered. Sharing the sequence is what stops a fifth path repeating it.
       ⚠ QuickLocks are deliberately NOT included. They seat in the TOPMOST
       ring, so every caller enters them AFTER these phases — which is why the
       shelf paths below break the usual case→QuickLocks adjacency. */
    const shelfFit = ({ drop = 45, at = null, restore = null, zBase = 0 } = {}) => {
      const out = [], off = at ? { at } : {};
      if (shId) {
        out.push({ camera: shelfCam(zBase) });
        out.push({ enter: [shelfEnter(shId, at || [0, 0, 0])] });
        out.push({ move: [shelfDrop(shId)] });
        if (lipIds.length) {
          out.push({ enter: lipIds.map(id => lipEnter(id, at || [0, 0, 0])) });
          out.push({ move: lipIds.map(id => lipSlide(id)) });
        }
        // with rings to come, the shot goes to ringCam instead and `restore` waits until they are on
        if (restore && !extIds.length) out.push({ camera: restore });
      }
      if (extIds.length) out.push({ camera: ringCam(zBase) });
      /* Then the rings. ⚠ AN EXTENDER GOES ON EXACTLY AS A CASE DOES (Joey
         2026-09-21: "it should be exactly the same animation as a case ...
         sliding forward onto the case back to front"; "extenders follow the
         same rules as a case, it's no different than stacking a case on top of
         a case other than the bottom lattice structure is removed"). Until
         then each ring DROPPED straight on, which no dovetail allows. So it
         slides on from behind over the pair already seated in the ring below,
         pressing those tabs down (dip) and letting them spring into its
         keyholes at full seat (pop). It starts FULLY behind the ring below (extSlide =
         depth + EXT_CLEAR, Astra 2026-10-03), so the start of the engagement is shown.
         Each ring is then given its own QuickLock pair — every seam locks
         (Joey 2026-08-29), so the pair that belongs to ring k is fitted while
         ring k is still the open top. Doing all the rings first and all the
         pairs after would show a pair being dropped into a channel already
         capped by the ring above it. `drop` still sets how far the PAIRS fall. */
      extIds.forEach((id, n) => {
        const below = [qlId(n, 'L'), qlId(n, 'R')];
        // from fully clear behind the ring below (extSlide, EXT_CLEAR), paced so the longer slide still reads
        out.push({ pace: EXT_PACE, enter: [{ id, ...off, from: [0, 0, -extSlide] }], dip: dipItems(below, extSlide) });
        out.push({ pop: popItems(below) });
        out.push({ enter: [
          { id: qlId(n + 1, 'L'), ...off, from: [0, drop, 0] },
          { id: qlId(n + 1, 'R'), ...off, from: [0, drop, 0] },
        ] });
      });
      if (extIds.length && restore) out.push({ camera: restore });
      return out;
    };
    // the note that explains the rings, said once per shelf that has them
    /* ⚠ Says "its own QuickLocks" because EVERY ring locks (Joey 2026-08-29):
       a 3H shelf takes three pairs, one per ring, not one for the unit. */
    const extText = extIds.length
      ? ` Then slide ${extIds.length === 1 ? 'the case extender'
          : extIds.length === 2 ? 'both case extenders'
          : `all ${extIds.length} case extenders`} on from the back, just as a case goes on, to bring the shelf up to ${rings}H · each ring gets its own QuickLock pair before the next one goes on.`
      : '';
    const step = {
      title: isBase ? `Bench: bottom case · ${u.w}W-${HT}H` : `Case ${i + 1} · ${u.w}W-${HT}H`,
      note: null,
      // wall lower rows — and every under-table case — are viewed from a
      // 3/4-below angle so you can watch them slide in under the surface/row
      // above; everything else is the standard preset. Wall shots frame THE
      // CASE (caseR), not the whole build.
      camera: isBase ? cam(cx, 125, totalW, gridBottom)
        : isUT ? camUp(cx, bottom + caseH / 2, totalW, gridBottom)
        : isWall && !isTop ? { ...camUp(cx, bottom + caseH / 2, totalW, gridBottom), r: caseR(u.w, caseH) }
        : cam(cx, bottom + caseH / 2, totalW, gridBottom),
      _stoppers: [], // stoppers hosted by THIS case's floor (filled below)
    };
    if (isWall && isTop && isStaggered) {
      // Staggered: each top case is just LINED UP on the shared bench here; the
      // one connected cover + the hang come after the whole row is placed.
      const benchCam = { ...cam(0, flatTopY - 10, totalW, gridBottom), target: [0, flatTopY - 10, wallBench] };
      const n = topPlacements.length + 1;
      topPlacements.push({
        title: `Top case ${n} · ${u.w}W-${HT}H`,
        note: 'On the bench, line this top case up with the rest of the top row: QuickLocks into the outer wall slots (L left, R right)'
          + (closureId ? `, ${closureWord} into the back slot` : '') + '. The cover slides on across the whole row next.'
          + (shId ? ' ' + (firstShelfDemo === null ? shelfText : 'Fit this case\'s shelf insert the same way.') + lipText(lipIds.length) : '')
          + extText
          + (scIds.length ? sideText(scIds.length, i === firstSide) : ''),
        camera: benchCam,
        phases: [
          { enter: [{ id: `case${i}`, from: [0, 45, 0] }] },
          { enter: [{ id: qlId(0, 'L'), from: [0, 45, 0] }, { id: qlId(0, 'R'), from: [0, 45, 0] }] },
          ...(closureId ? closurePhases(35) : []),
          // ⚠ the shelf fit had been MISSING here entirely — see shelfFit
          ...shelfFit({ restore: benchCam }),
          // the side covers before anything caps the case (the release rule: after the case, before what stacks on top)
          ...sideFit({ restore: benchCam }),
        ],
      });
      if (shId && firstShelfDemo === null) firstShelfDemo = i;
      topMembers.push(...members);
      caseSteps.push(stagHang); // floor stoppers (row below) drop in after the whole row hangs
      if (closureId && firstClipDemo === null) firstClipDemo = i;
      return;
    }
    if (isWall && isTop) {
      // Top cases carry their own cover, attached at a forward bench (staged)
      // BEFORE the case meets the wall — covers slide on back-to-front, so they
      // can't go on once the case is against the wall. The drawer stoppers drop
      // into the Cover LOWER before the Cover UPPER caps them (otherwise the CU
      // would clip them). Then the whole assembly hangs onto the pegs and drops.
      const run = { c0: u.col, c1: u.col + u.w - 1 };
      const clLocal = [], cuLocal = [];
      for (const t of tileOut(run, tilesLower(u.w))) {
        const id = `cl${clIds.length}`; clIds.push(id); clLocal.push(id);
        inst.push({ id, node: `CL-${L}-${t.w}W`, pos: [railX(t), flatTopY, 0], ...stg });
        add(`CL-${L}-${t.w}W`, `Cover Lower ${L}-${t.w}W`, 'CoverL', links.covers, 1, false, false, coverReq('lower'));
      }
      for (const t of tileOut(run, tilesUpper(u.w))) {
        const id = `cu${cuIds.length}`; cuIds.push(id); cuLocal.push(id);
        inst.push({ id, node: `CU-${L}-${t.w}W`, pos: [railX(t), flatTopY + 4.3, 0], ...stg });
        add(`CU-${L}-${t.w}W`, `Cover Upper ${L}-${t.w}W`, 'CoverU', links.covers, 1, false, false, coverReq('upper'));
      }
      const coverIds = [...clLocal, ...cuLocal];
      // a top-row drawer's own stoppers go into its CL (handled here, so the
      // generic stopper loop skips top-row drawers)
      const stopIds = [];
      if (isDrawer) for (let c = u.col; c < u.col + u.w; c++) {
        if (stopperOff(u, c)) continue; // user removed this 1W's stopper pair
        const lx = colCenter(c), idL = `tst${i}c${c}L`, idR = `tst${i}c${c}R`, sk = `${u.id}:${c - u.col}`;
        inst.push({ id: idL, node: 'Drawer_Stoppers_L', pos: [lx - 12.6, flatTopY - 2, 76.5 - dz], stopperKey: sk, ...stg });
        inst.push({ id: idR, node: 'Drawer_Stoppers_R', pos: [lx + 12.4, flatTopY - 2, 76.5 - dz], stopperKey: sk, ...stg });
        add('Drawer_Stoppers_L', 'Drawer Stopper L', 'Stopper', links.hw, 1, false, false, STOPPER_REQ);
        add('Drawer_Stoppers_R', 'Drawer Stopper R', 'Stopper', links.hw, 1, false, false, STOPPER_REQ);
        stopIds.push(idL, idR);
      }
      members.push(...coverIds, ...stopIds); // all ride the hang together

      // ⚠ HOISTED above the bench array (2026-08-28): the shelf close-up has to
      // restore this shot before the Cover Lower goes on, and `const` in its
      // temporal dead zone threw on every wall shelf build.
      const benchCam = { t: 30, p: 58, r: caseR(u.w, caseH), target: [cx, bottom + caseH / 2 + WALL.drop, wallBench] };
      // bench assembly, in physical order (CL → stoppers → CU)
      // the BASE ring's pair, right after the case as always; shelfFit adds each
      // further ring's own pair as that ring goes on
      const bench = [
        { enter: [{ id: `case${i}`, from: [0, 45, 0] }] },
        { enter: [{ id: qlId(0, 'L'), from: [0, 45, 0] }, { id: qlId(0, 'R'), from: [0, 45, 0] }] },
      ];
      if (closureId) bench.push(...closurePhases(35));
      // the shelf drops in BEFORE the Cover Lower — the CL caps the case top,
      // so this is the last moment the insert can be lowered in
      // back out before the cover — the CL caps the case top, so this is the
      // last moment the insert can be lowered in
      if (shId) bench.push(...shelfFit({ restore: benchCam }));
      // the side covers before the Cover Lower caps the case (after the case, before what stacks on top)
      bench.push(...sideFit({ restore: benchCam }));
      bench.push({ enter: clLocal.map(id => ({ id, from: [0, 0, -WALL.coverSlide] })), dip: dipItems([`ql${i}L`, `ql${i}R`], WALL.coverSlide) });
      bench.push({ pop: popItems([`ql${i}L`, `ql${i}R`]) });
      if (stopIds.length) bench.push({ enter: stopIds.map(id => ({ id, from: [0, 35, 0] })) });
      bench.push({ enter: cuLocal.map(id => ({ id, from: [0, 0, -WALL.coverSlide] })) });

      const back = { move: members.map(id => ({ id, by: [0, 0, -wallBench] })) }; // bench → wall (pegs enter the back slots)
      const drop = { move: members.map(id => ({ id, by: [0, -WALL.drop, 0] })) };     // drop onto the pegs
      const land = { land: st };
      const base = cam(cx, bottom + caseH / 2, totalW, gridBottom, FIT); // frames the hung (final) build
      // the bench assembly sits WALL.benchFwd toward the camera — frame THAT
      // case up close (caseR), not the whole build
      const benchNote = 'On the bench, before it goes near the wall: QuickLocks in, '
        + (shId ? 'shelf insert' + (lipIds.length ? (lipIds.length > 1 ? ' and both lips' : ' and lip') : '') + ' down into the case, ' : '')
        + (scIds.length ? `${sideWords(scIds.length)} on (optional), ` : '')
        + 'slide the Cover Lower on'
        + (isDrawer ? ', drop the drawer stoppers into it,' : ',') + ' then cap it with the Cover Upper · the cover can only slide on now, not once the case is on the wall.'
        + (closureId && firstClipDemo === null ? ' ' + closureText : '')
        + (shId && firstShelfDemo === null ? ' ' + shelfWhy : '')
        + (scIds.length && i === firstSide ? ` A side cover goes on like this: ${sideHow(1)}.` : '');

      if (i === ghostTopIdx) {
        // the first top case shown is split into two steps (there's a lot going
        // on), and its hang ghosts the cover + zooms to reveal the pegs.
        const pegCam = { t: 24, p: 40, r: Math.max(380, caseR(u.w, caseH) * 0.7), target: [cx, flatTopY - 18, -30] };
        const assembleStep = { title: `Cover the top case · ${u.w}W-${HT}H`, note: benchNote, camera: benchCam, phases: bench };
        const hangStep = {
          title: 'Hang the top case on the pegs',
          note: 'Now hang the covered case: push it straight back so the bracket pegs enter the case-back slots, then drop it 16 mm to lock. (The cover is ghosted so you can see the pegs.)',
          camera: benchCam, _stoppers: [], // arrive framing the bench, then zoom to the pegs
          phases: [{ camera: pegCam, ghost: coverIds.map(id => ({ id })) }, back, drop, { camera: base, solid: coverIds.map(id => ({ id })) }, land],
        };
        // wall steps are reversed for top-down order, so push hang→assemble to
        // land assemble→hang in the final sequence.
        steps.push(hangStep, assembleStep);
        caseSteps.push(hangStep); // one caseSteps entry per unit; floor stoppers (row below) merge into the hang
        if (closureId && firstClipDemo === null) firstClipDemo = i;
        if (shId && firstShelfDemo === null) firstShelfDemo = i;
        return;
      }
      step.title = `Hang the covered top case · ${u.w}W-${HT}H`;
      step.camera = benchCam;                        // start framing the bench…
      step.phases = [...bench, { camera: base, move: back.move }, drop, land]; // …pan to the wall as it hangs
      step.note = benchNote + ' Then hang it: push it straight back onto the pegs and drop 16 mm to lock.';
      if (closureId && firstClipDemo === null) firstClipDemo = i;
      if (shId && firstShelfDemo === null) firstShelfDemo = i;
    } else if (isUT) {
      // under-table: EVERY case slides straight back from out front, one piece —
      // the top row's case tops ride into the rail channels; lower rows hang
      // under the row above (front→back, then the QuickLocks click).
      step.title = isTop ? `Slide the case into the rails · ${u.w}W-${HT}H` : `Hang case · ${u.w}W-${HT}H`;
      if (i === ghostTopIdx || i === utPushShown) {
        // (the condition: the first case shown, and the first push-click case shown - see utPushShown)
        // the first case shown assembles out front (QuickLocks, clip) before it
        // slides home — enter `at` the forward offset; the move cancels it, so
        // prev/jump's computed after-state stays true. The camera rises to an
        // overhead 3/4 for the QuickLock install (looking down into the open
        // case so BOTH outer-wall slots are visible on any size, 1W-05H..4W-2H;
        // r scales with the case width), then glides back to the below view in
        // its own phase BEFORE the slide-in starts.
        /* With extenders, the demo stands far enough out that a ring's whole slide-on (extSlide) starts in front of
           the rail: the rail is front-aligned (its front face at depth/2), so the ring's start back face
           (F - extSlide - depth/2) clears it by 5 mm when F = depth + extSlide + 5. At UT.fwd a ring would start
           under the rail plate and emerge from it. Without extenders nothing moves. */
        const F = extIds.length ? Math.max(UT.fwd, depth + extSlide + 5) : UT.fwd;
        const above = { t: 26, p: 36, r: Math.max(430, u.w * PITCH_X * 2.4), target: [cx, bottom + caseH / 2, F] };
        step.phases = [
          { enter: [{ id: `case${i}`, at: [0, 0, F], from: [0, 0, 60] }] },
          { camera: above },                                   // rise above the bench
          { enter: [{ id: qlId(0, 'L'), at: [0, 0, F], from: [0, 45, 0] }, { id: qlId(0, 'R'), at: [0, 0, F], from: [0, 45, 0] }] },
          ...(i === utPushShown ? latchFit([0, 0, F], null, above) : closureId ? closurePhases(30, [0, 0, F]) : []),
          // the shelf drops in while the camera is still overhead and the case
          // is out front — the `at` is cancelled by the shared move below, so
          // the step's net offset still comes back to zero. Extenders take the
          // same `at`, and ride the same cancelling move via `members`.
          ...shelfFit({ at: [0, 0, F], zBase: F }),
          // the side covers too, out front: they ride the same cancelling move via `members`
          ...sideFit({ at: [0, 0, F] }),
          { camera: camUp(cx, bottom + caseH / 2, totalW, gridBottom) }, // back below before the slide
          { move: members.map(id => ({ id, by: [0, 0, -F] })), dip: dipItems([`ql${i}L`, `ql${i}R`], F) },
          { pop: popItems([`ql${i}L`, `ql${i}R`]) },
        ];
        step.note = 'Fit the QuickLocks first (L left, R right)' + (closureId ? `, snap in the ${closureWord},` : ',')
          + ' then slide the case straight back under the surface · its top rails ride into the rail channels until it stops.';
        if (shId) {
          step.note += ' ' + shelfText + lipText(lipIds.length);
          if (firstShelfDemo === null) firstShelfDemo = i;
        }
        if (scIds.length) step.note += sideText(scIds.length, i === firstSide, 'Before the slide, fit');
      } else {
        // pre-assembled one-piece slide-in, same read as wall lower rows
        step.phases = [
          { sync: true, enter: members.map(id => ({ id, from: [0, 0, UT.fwd] })), dip: dipItems([`ql${i}L`, `ql${i}R`], UT.fwd) },
          { pop: popItems([`ql${i}L`, `ql${i}R`]) },
        ];
        step.note = (isTop
          ? 'QuickLocks in, then slide the case straight back · its top rails ride into the rail channels until it stops.'
          : 'Slide the case straight back under the row above · its top rails engage the case above and the QuickLocks click home.');
        if (scIds.length) step.note += preFittedSide(scIds.length, i === firstSide, !isTop);
      }
      if (isTop && isDrawer) step.note += ' (No drawer stoppers needed up here · the rail has them built in.)';
      if (closureId && firstClipDemo === null) { firstClipDemo = i; if (i !== ghostTopIdx && i !== utPushShown) step.note += ' ' + closureText; }
      if (shId && firstShelfDemo !== i) step.note += ' ' + preFittedShelf(lipIds.length);
    } else if (isWall) {
      // lower rows: the assembled case (with quicklocks + clip) slides straight
      // back from ~40 mm in front — no drop, so it can't clip the case above.
      step.title = `Hang case · ${u.w}W-${HT}H`;
      // sync: the case + its QuickLocks (+ clip) slide in together as one piece,
      // not staggered (they're pre-assembled, not arriving separately).
      step.phases = [
        { sync: true, enter: members.map(id => ({ id, from: [0, 0, wallFwd] })), dip: dipItems([`ql${i}L`, `ql${i}R`], wallFwd) },
        { pop: popItems([`ql${i}L`, `ql${i}R`]) },
      ];
      step.note = 'Slide the case straight back toward the wall from just in front · its top rails engage the case above and the QuickLocks click home.';
      if (closureId && firstClipDemo === null) { firstClipDemo = i; step.note += ' ' + closureText; }
      if (shId) step.note += ' ' + preFittedShelf(lipIds.length);
      if (scIds.length) step.note += preFittedSide(scIds.length, i === firstSide, true);
    } else {
      // tabletop: case + quicklocks drop in on the bench, then settle from behind
      // the BASE ring's pair; shelfFit gives each further ring its own
      step.phases = [
        { enter: [{ id: `case${i}`, from: [0, 60, 0] }] },
        { enter: [{ id: qlId(0, 'L'), from: [0, 55, 0] }, { id: qlId(0, 'R'), from: [0, 55, 0] }] },
      ];
      // the action first: the step card shows the first sentence, the rest waits behind "Need a hand?" (the chat's re-test N5)
      if (isBase) step.note = 'Start at the bench: QuickLocks into the outer wall slots, L left, R right. A single bottom case needs no footrails · it takes the feet directly.';
      if (hasPushClick && !pushCaseShown) {
        pushCaseShown = true;
        if (firstClipDemo === null) firstClipDemo = i;
        // on its bench stage: the base case stands raised with its feet, a later case behind its final place
        step.phases.push(...latchFit(null, st ? stages[st] : null, step.camera));
        step.note = isBase
          ? step.note + ' ' + closureText
          : `QuickLocks go in the outer wall slots: L left, R right. ${closureText} Then slide the case on from the back until it clicks.`;
      } else if (hasMagnet && !magnetCaseShown) {
        magnetCaseShown = true;
        if (firstClipDemo === null) firstClipDemo = i;
        // each case-side piece drops in on its own beat, then they settle together
        step.phases.push(
          // a seated group (the latch) goes straight in on one beat; every other piece is shown 35 above its seat
          // on its own beat, and the lifted ones settle together (the magnet's two, as since 2026-08)
          ...closureGroups.flatMap(g => (g.every(p => p.seat)
            ? [{ enter: g.map(p => ({ id: p.id, from: fromOf(p, 30) })), sync: true }]
            : g.map(p => ({ enter: [{ id: p.id, at: [0, 35, 0], from: fromOf(p, 30) }] })))),
          { move: closureGroups.flat().filter(p => !p.seat).map(p => ({ id: p.id, by: [0, -35, 0] })) },
        );
        step.note = isBase
          ? step.note + ' ' + closureText
          : `QuickLocks go in the outer wall slots: L left, R right. ${closureText} Then slide the case on from the back until it clicks.`;
      } else if (closureId) {
        step.phases.push({ fade: closureIds.map(id => ({ id })) });
      }
      if (shId) {
        // its own phase, not folded into the enter: the UT peg demo sets the
        // precedent - move the camera, THEN act, so the action is not half
        // missed while the shot is still travelling
        step.phases.push(...shelfFit({ drop: 55, restore: step.camera }));
        step.note = (step.note ? step.note + ' ' : '')
          + (firstShelfDemo === null ? shelfText : 'Fit this case\'s shelf insert in the same way.')
          + lipText(lipIds.length) + extText;
        if (firstShelfDemo === null) firstShelfDemo = i;
      }
    }
    if (hangs) steps.push(step);
    else if (!isBase) {
      // the settle is the back-to-front slide over the row below: that row's
      // QuickLock tabs dip under this case's channel and click up at full seat
      const dips = qlsUnder(u);
      if (dips.length) {
        step.phases.push({ settle: st, dip: dipItems(dips, Math.abs(slideBack)) }, { pop: popItems(dips) });
      } else step.phases.push({ settle: st });
      /* the side covers go on once the case has settled home - after the case, before what stacks on top. Held
         for the stopper pass below, which appends them AFTER the floor stoppers so the phases and the words keep
         one order. */
      if (scIds.length) step._side = { phases: sideFit({ restore: step.camera }), note: sideText(scIds.length, i === firstSide) };
      steps.push(step);
    }
    else {
      baseCaseSteps.push(step); // slots into the bench flow before the feet
      // a lone bottom case takes its covers once it is set down where the kit will live (setDownStep)
      if (scIds.length) baseSide = { phases: sideFit({ restore: setDownCam }), note: sideText(scIds.length, i === firstSide) };
    }
    caseSteps.push(step);
  });

  // staggered wall: one connected cover across the whole top row, then hang the
  // whole row as a unit (all top cases + cover + stoppers share the 'wtop' stage)
  if (isStaggered && topPlacements.length) {
    const run = { c0: 0, c1: totalW - 1 };
    const clLocal = [], cuLocal = [], stopIds = [];
    for (const t of tileOut(run, tilesLower(totalW))) {
      const id = `cl${clIds.length}`; clIds.push(id); clLocal.push(id);
      inst.push({ id, node: `CL-${L}-${t.w}W`, pos: [railX(t), flatTopY, 0], stage: 'wtop' });
      add(`CL-${L}-${t.w}W`, `Cover Lower ${L}-${t.w}W`, 'CoverL', links.covers, 1, false, false, coverReq('lower'));
    }
    for (const t of tileOut(run, tilesUpper(totalW))) {
      const id = `cu${cuIds.length}`; cuIds.push(id); cuLocal.push(id);
      inst.push({ id, node: `CU-${L}-${t.w}W`, pos: [railX(t), flatTopY + 4.3, 0], stage: 'wtop' });
      add(`CU-${L}-${t.w}W`, `Cover Upper ${L}-${t.w}W`, 'CoverU', links.covers, 1, false, false, coverReq('upper'));
    }
    // stoppers into the CL for each top-row drawer column (before the CU caps them)
    units.filter(u => u.topIdx === maxTop && (u.fill === 'decor' || u.fill === 'classic')).forEach(u => {
      for (let c = u.col; c < u.col + u.w; c++) {
        if (stopperOff(u, c)) continue; // user removed this 1W's stopper pair
        const lx = colCenter(c), idL = `tst${c}L`, idR = `tst${c}R`, sk = `${u.id}:${c - u.col}`;
        inst.push({ id: idL, node: 'Drawer_Stoppers_L', pos: [lx - 12.6, flatTopY - 2, 76.5 - dz], stopperKey: sk, stage: 'wtop' });
        inst.push({ id: idR, node: 'Drawer_Stoppers_R', pos: [lx + 12.4, flatTopY - 2, 76.5 - dz], stopperKey: sk, stage: 'wtop' });
        add('Drawer_Stoppers_L', 'Drawer Stopper L', 'Stopper', links.hw, 1, false, false, STOPPER_REQ);
        add('Drawer_Stoppers_R', 'Drawer Stopper R', 'Stopper', links.hw, 1, false, false, STOPPER_REQ);
        stopIds.push(idL, idR);
      }
    });
    const coverIds = [...clLocal, ...cuLocal];
    const allMembers = [...topMembers, ...coverIds, ...stopIds];
    const benchCam = { ...cam(0, flatTopY - 10, totalW, gridBottom), target: [0, flatTopY - 10, wallBench] };
    stagCoverStep = {
      title: 'Cover the top row',
      note: 'Slide the staggered Cover Lower across the whole top row'
        + (stopIds.length ? ', drop the drawer stoppers into it,' : ',') + ' then cap it with the staggered Cover Upper · the offset seams tie all the top cases together before it goes on the wall.',
      camera: benchCam,
      phases: (() => {
        const topQls = [];
        units.forEach((v, j) => { if (v.topIdx === maxTop) topQls.push(`ql${j}L`, `ql${j}R`); });
        return [
          { enter: clLocal.map(id => ({ id, from: [0, 0, -WALL.coverSlide] })), dip: dipItems(topQls, WALL.coverSlide) },
          { pop: popItems(topQls) },
          ...(stopIds.length ? [{ enter: stopIds.map(id => ({ id, from: [0, 35, 0] })) }] : []),
          { enter: cuLocal.map(id => ({ id, from: [0, 0, -WALL.coverSlide] })) },
        ];
      })(),
    };
    const base = cam(0, flatTopY - 30, totalW, gridBottom, FIT);
    const pegCam = { t: 24, p: 40, r: base.r * 0.62, target: [0, flatTopY - 18, -30] };
    stagHang.camera = benchCam;
    stagHang.note = 'Now hang the whole top row: push it straight back so the bracket pegs enter the case-back slots, then drop it 16 mm to lock. (The cover is ghosted so you can see the pegs.)';
    stagHang.phases = [
      { camera: pegCam, ghost: coverIds.map(id => ({ id })) },
      { move: allMembers.map(id => ({ id, by: [0, 0, -wallBench] })) },
      { move: allMembers.map(id => ({ id, by: [0, -WALL.drop, 0] })) },
      { camera: base, solid: coverIds.map(id => ({ id })) },
      { land: 'wtop' },
    ];
  }

  // stoppers: protect each drawer bay from the surface above (case floor or CL)
  // bottom = covering surface bottom − 2 = 17.65 + topIdx·28 − 2 (identical
  // whether the cover is a case or the CL — the 2 mm tab hang is the same).
  let stopN = 0;
  const coverStoppers = [];
  units.forEach(u => {
    if (u.fill !== 'decor' && u.fill !== 'classic') return;
    // wall top-row drawers' stoppers are handled inline (into their CL, before
    // the CU); under-table top-row drawers need none at all — the rail has
    // stoppers built in (planner note).
    if (hangs && u.topIdx === maxTop) return;
    if (gPlan.ids.has(u.id)) return;   // no stoppers under glass (GLASS_TOP)
    const sy = row0 + u.topIdx * PITCH_HALF_Y - 2;
    for (let c = u.col; c < u.col + u.w; c++) {
      if (stopperOff(u, c)) continue; // user removed this 1W's stopper pair
      if (shelfAbove(c, u.topIdx)) continue; // the shelf insert above brings its own
      const lx = colCenter(c);
      const idL = `st${stopN}L`, idR = `st${stopN}R`, sk = `${u.id}:${c - u.col}`;
      stopN++;
      inst.push({ id: idL, node: 'Drawer_Stoppers_L', pos: [lx - 12.6, sy, 76.5 - dz], stopperKey: sk });
      inst.push({ id: idR, node: 'Drawer_Stoppers_R', pos: [lx + 12.4, sy, 76.5 - dz], stopperKey: sk });
      add('Drawer_Stoppers_L', 'Drawer Stopper L', 'Stopper', links.hw, 1, false, false, STOPPER_REQ);
      add('Drawer_Stoppers_R', 'Drawer Stopper R', 'Stopper', links.hw, 1, false, false, STOPPER_REQ);
      const host = units.findIndex(v => v.rowIdx === u.topIdx && c >= v.col && c < v.col + v.w);
      const entry = { enter: [{ id: idL, from: [0, 55, 0] }, { id: idR, from: [0, 55, 0] }] };
      // a drawer's stoppers drop into the floor of the case above it (that case's
      // step). Tabletop top-row drawers have no case above — their stoppers go
      // into the covers (a later step, coverStoppers).
      if (host >= 0) caseSteps[host]._stoppers.push(entry);
      else coverStoppers.push(entry);
    }
  });
  // unique — a staggered top row's cases all point their floor stoppers at the
  // single shared hang step, so the same object appears in caseSteps repeatedly.
  [...new Set(caseSteps)].forEach(s => {
    if (s._stoppers.length) {
      const merged = { enter: s._stoppers.flatMap(e => e.enter) };
      s.phases.push(merged);
      s.note = (s.note || 'QuickLocks in, slide the case on from the back until it clicks.') +
        ' Then drop the drawer stoppers into its floor slots · they stop the drawer BELOW from being pulled all the way out (optional).';
    } else if (!s.note) {
      s.note = 'QuickLocks in (L left, R right), then slide the case on from the back until it clicks.';
    }
    delete s._stoppers;
    // a tabletop case's side covers, after its floor stoppers (see the case loop)
    if (s._side) { s.phases.push(...s._side.phases); s.note += s._side.note; }
    delete s._side;
  });

  // covers: contiguous column runs sharing the same exposed top height. On WALL
  // builds the covers were already generated per top case (they must attach
  // before the case hangs); under-table builds have NO covers (the rail course
  // is the top) — so this whole section is tabletop-only.
  const topOf = c => Math.max(0, ...units.filter(v => c >= v.col && c < v.col + v.w).map(v => v.topIdx));
  // A run is a contiguous span of occupied columns; its covers sit at the
  // run's TARGET top (its tallest column). On a level run that is every
  // column's top, exactly as before; on an in-progress run it is the intended
  // flat top, and every tile whose footprint touches a short column is
  // `planned` - the viewer renders it translucent, because it cannot attach
  // until that column is built up (a tile wholly over level columns stays
  // normal; it is installable today).
  const shortCols = new Set(unfinishedTop ? completion.columns.map(c => c.x - minCol) : []);   // voids alone (opts.voids) leave every cover as it is
  const coverRuns = [];
  for (let c = 0, run = null; !hangs && c < totalW; c++) {
    const t = bottomCols.size ? topOf(c) : 0;
    // a column under glass has no covers: it ends the run on either side of it (GLASS_TOP)
    const occupied = units.some(v => c >= v.col && c < v.col + v.w) && !units.some(v => gPlan.ids.has(v.id) && c >= v.col && c < v.col + v.w);
    if (occupied && run && run.c1 === c - 1) { run.c1 = c; run.top = Math.max(run.top, t); }
    else if (occupied) coverRuns.push(run = { c0: c, c1: c, top: t });
    else run = null;
  }
  const plannedTile = t => [...Array(t.w).keys()].some(k => shortCols.has(t.col + k));
  const gtcIds = [], glassIds = [];
  units.filter(u => gPlan.ids.has(u.id)).forEach(u => {
    // one frame per top case, where the Cover Lower would sit, and the board on it. No brick stagger: a frame
    // is as wide as its case and overlaps nothing. Both belong to their case (`owner`): a click on the glass selects
    // the case, whose card has the switch back to the standard covers.
    const i = gtcIds.length, y = row0 + maxTop * PITCH_HALF_Y, x = spanCenter(u);
    inst.push({ id: `gtc${i}`, node: `GlassTopCover_${L}-${u.w}W`, pos: [x, y, 0], owner: u.id });
    // the board, moved off its frame by what its row needs: boards that touch push each other outward (glassShifts)
    inst.push({ id: `glass${i}`, node: `GlassTop_${L}-${u.w}W`, pos: [x + (gPlan.shift.get(u.id) || 0), y + GLASS_TOP.glassSeat, 0], owner: u.id });
    gtcIds.push(`gtc${i}`); glassIds.push(`glass${i}`);
    add(`GlassTopCover_${L}-${u.w}W`, `Glass Top Cover ${L}-${u.w}W`, 'CoverGlass', links.glassTop, 1, false, false,
      { requirement: REQ.core('top.enclosure') });
    add(`GlassTop_${L}-${u.w}W`, `Tempered glass cutting board ${GLASS_TOP.board[u.w]}`, 'GlassTop', { buy: BUY.glassBoard[u.w] }, 1, true, false,
      { requirement: REQ.core('top.enclosure') }, 'About 3 mm thick · its own rubber feet sit in the frame’s grooves.');
  });
  coverRuns.forEach(r => {
    const n = r.c1 - r.c0 + 1;
    const clY = row0 + r.top * PITCH_HALF_Y;
    // CL/CU brick-stagger like the rails: seams offset so the CU ties the CLs
    // (and the cases under them) together — planner brickTiling() rule.
    for (const t of tileOut(r, tilesLower(n))) {
      const i = clIds.length;
      inst.push({ id: `cl${i}`, node: `CL-${L}-${t.w}W`, pos: [railX(t), clY, 0], ...(plannedTile(t) ? { planned: true } : {}) });
      clIds.push(`cl${i}`);
      add(`CL-${L}-${t.w}W`, `Cover Lower ${L}-${t.w}W`, 'CoverL', links.covers, 1, false, false, coverReq('lower'));
    }
    for (const t of tileOut(r, tilesUpper(n))) {
      const i = cuIds.length;
      inst.push({ id: `cu${i}`, node: `CU-${L}-${t.w}W`, pos: [railX(t), clY + 4.3, 0], ...(plannedTile(t) ? { planned: true } : {}) });
      cuIds.push(`cu${i}`);
      add(`CU-${L}-${t.w}W`, `Cover Upper ${L}-${t.w}W`, 'CoverU', links.covers, 1, false, false, coverReq('upper'));
    }
  });

  // drawers + faceplates + handles (decor gets a plate + dressing; the classic
  // prints its front + pull lip into the body — drawer instance only)
  const drawerPhases = [], drawerFades = [], fpDemo = [], fpFades = [];
  /* The first Push-Click drawer is demonstrated in steps of its own (fold the striker, fit it, then
     the latch / release cycle - Joey 2026-12-18) instead of the ordinary drawer demo, so it is kept
     out of drawerPhases and recorded here. Every later push-click drawer is an ordinary drawer. */
  let pushDemo = null;
  // the striker's fold hinge in its canonical frame: derive_pushclick.py FOLD_PIVOT_YZ (pinned there; change both)
  const PC_HINGE = { axis: [1, 0, 0], pivot: [0, 4.87732, -5.15] };
  // overall build height (also used by the step-list cameras below) + the
  // faceplate step's own camera — hoisted so the EdgeLabel cinematic's final
  // phase can glide back to exactly this preset
  const H_MM = row0 + maxTop * PITCH_HALF_Y + 10;
  const fpStepCam = { ...cam(0, H_MM * 0.5, totalW, gridBottom, FIT), t: 15, p: isUT ? 99 : 66 };
  // demo owners: the first drawer of EITHER fill runs the pop-in (+ clip/magnet)
  // demo in the Drawers step; the faceplate cinematic keys off the first DECOR
  // drawer separately, so a classic-first build doesn't lose it.
  let classicCount = 0, firstFpDemo = null;
  units.forEach((u, i) => {
    if (u.fill !== 'decor' && u.fill !== 'classic') return;
    const isClassic = u.fill === 'classic';
    if (isClassic) classicCount += 1;
    const H = H_LABEL[u.hh];
    const bottom = row0 + u.rowIdx * PITCH_HALF_Y;
    const cx = spanCenter(u);
    const drwH = u.hh * PITCH_HALF_Y - 6;
    const fpH = u.hh * PITCH_HALF_Y - 1;
    const slotCol = u.w <= 2 ? 0 : 1;
    const dx = colCenter(u.col + slotCol) + 0.16;
    const hasMag = u.closure === 'magnet'; // per-drawer magnet clip only when chosen
    const hasPush = u.closure === 'pushclick'; // Push-Click's drawer half: the carrier and its folded striker
    // The 2H DecorDrawer model seats its body 2mm too deep (z-center 5.24 is
    // ground-truth at 1H) — leaving a gap behind the correctly-placed faceplate.
    // Push the 2H drawer (and its back-wall clip/magnet) forward 2mm to close it
    // (Joey-verified 2026-07-06). Other non-1H heights are still derived (warned).
    // Classic bodies are their own exports placed off their measured back — no nudge.
    const drwFwd = drawerFwdOf(u);
    // Gridfinity: same envelope as the Decor drawer it replaces (0.02 mm), so
    // the same pos and the same 2H nudge; only the body, its row and its
    // links change - and it takes no back cover (its tear-away front is one)
    const grid = !isClassic && isGridfinity(L, u);
    // a chip drawer (either fill, 1W-0.5H): the same pose too, and the Decor one's
    // closed front leaves no opening for a back cover
    const chips = isChips(L, u);
    // a Classic Open Bin drawer (Classic 1H only): the standard Classic drawer's envelope and pose, its front opened up
    const openBin = isOpenBin(L, u);
    const hasBc = bcOn && !grid && !chips;
    const drwNode = chips ? `${isClassic ? 'Classic' : 'Decor'}ChipDrawer_${L}-${u.w}W-${H}H`
      : openBin ? `ClassicOpenBinDrawer_${L}-${u.w}W-${H}H`
      : isClassic ? `ClassicDrawer_${L}-${u.w}W-${H}H`
      : grid ? `GridfinityDecorDrawer_${L}-${u.w}W-${H}H` : `DecorDrawer_${L}-${u.w}W-${H}H`;
    // `owner` names the planner unit, like the drawer's magnet clip: the identify
    // card's Standard / Gridfinity switch finds the unit to change through it
    inst.push({ id: `drw${i}`, node: drwNode, pos: [cx + 0.16, bottom + 5.72, (isClassic ? classicZ : 5.24) + drwFwd], owner: u.id });
    if (grid) {
      const across = 2 * u.w - 1, deep = GRIDFINITY.cellsDeep[L];
      add(drwNode, `Gridfinity Decor Drawer ${L}-${u.w}W-${H}H`, 'Drawer', links.gridfinity, 1, false, false, null,
        `${across} x ${deep} Gridfinity grid plus a half-grid channel · up to ${4 * across * deep} optional 6x2 mm magnets` +
        ` (4 per cell) · tear-away front: leave it in and no back cover is needed.` +
        (links.gridfinity ? '' : ' Not published yet · the model is coming soon.'));
    } else if (chips) {
      const holds = CHIPS.lanes * CHIPS.slotsPerLane[L], page = isClassic ? links.chipsClassic : links.chipsDecor;
      add(drwNode, `${isClassic ? 'Classic' : 'Decor'} Filament Sample Chip Drawer ${L}-${u.w}W-${H}H`, 'Drawer', page, 1, false, false, null,
        `Holds up to ${holds} filament sample chips on edge in two slotted lanes · swaps in for a standard ${u.w}W-${u.hh / 2}H drawer` +
        (isClassic ? '.' : ' · closed front: it takes a faceplate and no back cover.') +
        (page ? '' : ' Not published yet · the model is coming soon.'));
    } else if (openBin) {
      add(drwNode, `Classic Open Bin Drawer ${L}-${u.w}W-${H}H`, 'Drawer', links.openBin, 1, false, false, null,
        `Open front above the grip, so small parts sit one reach away · swaps in for a standard ${u.w}W-${u.hh / 2}H Classic drawer.` +
        (links.openBin ? '' : ' Not published yet · the model is coming soon.'));
    } else {
      add(drwNode, `${isClassic ? 'Classic' : 'Decor'} Drawer ${L}-${u.w}W-${H}H`, 'Drawer', isClassic ? links.classic : links.decor);
    }
    if (hasMag) {
      // the clip + magnet are already counted once per magnet drawer in the case
      // loop (qty 2 covers this drawer-side clip and the case-back clip); no add.
      // Backs align across both fills, so the clip Z holds for the classic too.
      inst.push({ id: `dc${i}`, node: 'MagnetClip_10x2mm', pos: [dx, bottom + 5.72 + drwH - 20, -83 + dz + drwFwd], yaw: 180, rides: `drw${i}`, owner: u.id });
      inst.push({ id: `dm${i}`, node: 'Magnet_10x2mm', pos: [dx, bottom + 5.72 + drwH - 15, -84 + dz + drwFwd], rides: `drw${i}`, owner: u.id });
    } else if (hasPush) {
      /* Push-Click's drawer half. The CARRIER is a drop-in for the drawer-side magnet clip -
         same 19.82 x 20.00 x 2.4 envelope, confirmed against MagnetClip_10x2mm's own world
         bounds - so it takes that position, but NOT the clip's yaw 180: turned that way it faced
         backwards (Joey 2026-12-19, on a render: "you have the left clip facing the wrong way, need to
         rotate it 180 degrees") and the striker sat up to 0.50 mm inside it; unturned, the striker meets
         its channel walls flush (0.02 mm; sampled-surface test, vault export-and-release.md A5).
         The STRIKER bolts to its front face and projects back toward the latch: 9.9 deep, with
         its front face flush to the carrier's, which puts its centre 4.95 behind that face.
         HEIGHT: it is centred on the LATCH, not on the carrier - it has to hit the latch. The
         latch sits in the case aperture, whose centre (z 42.6) is 6.76 above the seat both
         20-tall plates share (z 35.84; vault measurements.md, the push-click fit check). The
         striker is 9.75 tall with its origin at its bottom, so it starts 6.76 - 9.75/2 = 1.885
         above the carrier's bottom. (First written as +5.1, which centred it on the CARRIER and
         left it 3.1 mm high at every height; the stage test now pins it to the latch.)
         Both are billed once per drawer in the case loop above; no add here. */
      const dcy = bottom + 5.72 + drwH - 20;
      const sPos = [dx, dcy + 1.885, -86.75 + dz + drwFwd];
      inst.push({ id: `dc${i}`, node: 'PushClick_Carrier', pos: [dx, dcy, -83 + dz + drwFwd], rides: `drw${i}`, owner: u.id });
      if (pushDemo === null) {
        /* THE demo drawer: its striker is the two FOLD HALVES, which share the folded striker's frame,
           so placed at the striker's own position they ARE the striker (FoldB is stored folded; the
           fold step shows it flat first and turns it home). Later drawers carry the single part. */
        inst.push({ id: `dsa${i}`, node: 'PushClick_Striker_FoldA', pos: sPos, rides: `drw${i}`, owner: u.id });
        inst.push({ id: `dsb${i}`, node: 'PushClick_Striker_FoldB', pos: sPos, rides: `drw${i}`, owner: u.id });
        pushDemo = { i, dx, sPos, carrierPos: [dx, dcy, -83 + dz + drwFwd], drwPop, drw: `drw${i}`,
          carrier: `dc${i}`, halves: [`dsa${i}`, `dsb${i}`],
          // the case-side half, placed by the case loop under the same unit index
          caseId: `case${i}`, retainer: `pr${i}`, housing: `lh${i}`, plunger: `lp${i}`, jaws: [`lja${i}`, `ljb${i}`],
          // how far out from home this drawer's striker meets the plunger at full extension (its rest, see PC_LATCH)
          meet: PC_LATCH.meet - drwFwd, fwd: drwFwd };
      } else {
        inst.push({ id: `dm${i}`, node: 'PushClick_Striker', pos: sPos, rides: `drw${i}`, owner: u.id });
      }
    }
    // the demo push-click drawer has its own steps; nothing below may add it to the ordinary drawer demo
    const isPushDemo = !!pushDemo && pushDemo.i === i;
    // whatever the chosen closure parked on this drawer, so every drawer move carries it along. The push-click demo
    // drawer's striker is the two fold halves, not `dm` - the faceplate demo moves this drawer too, and naming a `dm`
    // that does not exist there threw in the player (caught in review prep, 2026-12-19)
    const magIds = (hasMag ? [`dc${i}`, `dm${i}`] : hasPush ? [`dc${i}`, ...(isPushDemo ? pushDemo.halves : [`dm${i}`])] : [])
      .map(id => ({ id }));
    // a drawer insert drops onto the drawer's floor and rides it; a few cups stand in it for illustration
    const ins = insertOf(L, u), insIds = [];
    if (ins) {
      const cav = ins.cavity[isClassic ? 'classic' : 'decor'];
      const ix = cx + 0.16, iy = bottom + 5.72 + cav.floor, iz = (isClassic ? classicZ : 5.24) + drwFwd + cav.cz;
      inst.push({ id: `ins${i}`, node: ins.node(L, u.w), pos: [ix, iy + 0.1, iz], rides: `drw${i}`, owner: u.id });
      insIds.push(`ins${i}`);
      add(ins.node(L, u.w), `${ins.label} ${L}-${u.w}W`, 'Insert', links.glassTop, 1, false, false, {
        requirement: REQ.option('drawer.insert', `drawer.insert.${u.insert}`),
        basis: REQ.basis('drawer.insert', u.insert, 'unit', 1),
      });
      cupSpots(ins, u, build.buildId).forEach(([a, b], k) => {
        inst.push({ id: `kc${i}_${k}`, node: 'KCup', pos: [ix + ins.holesX[u.w][a], iy, iz + KCUP_Z[b]], rides: `drw${i}`, type: 'KCup', prop: true });   // no row of its own: an illustration, never billed
        insIds.push(`kc${i}_${k}`);
      });
    }
    const cupIds = insIds.slice(1);
    // the push-click demo drawer skips the drawer demo below, so its fold step brings its insert in with it (2026-12-19:
    // a K-cup insert in that drawer was never entered, once main's inserts met Push-Click)
    if (isPushDemo) pushDemo.inserts = insIds;
    if (isPushDemo) {
      /* nothing here: the fold step enters this drawer and its riders */
    } else if (firstDrawerDemo === null) {
      firstDrawerDemo = i;
      drawerPhases.push({ enter: [{ id: `drw${i}`, at: [0, 0, drwPop], from: [0, 0, 60] }] });
      if (hasMag || hasPush) drawerPhases.push(
        { enter: [{ id: `dc${i}`, at: [0, 35, drwPop], from: [0, 30, 0] }] },
        { enter: [{ id: `dm${i}`, at: [0, 35, drwPop], from: [0, 0, 30] }] },
        { move: [{ id: `dc${i}`, by: [0, -35, 0] }, { id: `dm${i}`, by: [0, -35, 0] }] },
      );
      if (ins) drawerPhases.push(
        { enter: [{ id: insIds[0], at: [0, 0, drwPop], from: [0, 70, 0] }] },
        { enter: cupIds.map(id => ({ id, at: [0, 0, drwPop], from: [0, 60, 0] })) },
      );
      drawerPhases.push({ move: [{ id: `drw${i}`, by: [0, 0, -drwPop] }, ...[...magIds.map(m => m.id), ...insIds].map(id => ({ id, by: [0, 0, -drwPop] }))] });
    } else {
      if (hasMag || hasPush) drawerFades.push({ id: `dc${i}` }, { id: `dm${i}` });
      insIds.forEach(id => drawerFades.push({ id }));
      drawerPhases._laterDrawers = (drawerPhases._laterDrawers || []).concat({ id: `drw${i}`, from: [0, 0, drwPop + 10] });
    }
    if (isClassic) return; // the classic drawer IS its own front — no plate, no dressing
    // faceplate: Essential ground-truth z-center 95.07 (front face 97.57, where
    // the handle mounts); EdgeLabel 104.62 — both = mounting plane + depth/2.
    // Correct at every height — the faceplate does NOT move with the above
    // drawer-body nudge (it's placed to sit flush regardless).
    const code = `${u.w}W-${H}H`;
    inst.push({ id: `fp${i}`, node: face.node(code), pos: [cx + 0.47, bottom + 3.72, face.z - dz], rides: `drw${i}` });
    // per DRAWER from here on: a Gridfinity drawer's tear-away front blocks the
    // cover (every `bcOn` below this line in the loop is `hasBc`)
    if (hasBc) {
      // back cover: seats in the drawer-front gap BEHIND the plate — z-center =
      // the mounting plane (fp back face, 92.57) + 0.225, bottom = fp bottom
      // + 7.22 (DERIVED from the EdgeLabel B blend @1W-1H — verify on a print;
      // works under every plate family since the mounting plane never moves)
      inst.push({ id: `bc${i}`, node: `BackCover_EdgeLabel_${u.w}W-${H}H`, pos: [cx + 0.47, bottom + 3.72 + 7.22, 92.795 - dz], rides: `drw${i}` });
      // the cover files ship inside every faceplate series download (v2602+),
      // so the row links the active family's page — mirrors the planner's linkAs
      add(`BackCover_EdgeLabel_${u.w}W-${H}H`, `Faceplate Back Cover ${u.w}W-${H}H`, 'BackCover', face.links, 1, false, false, null, BC_NOTE);
    }
    if (face.extras) {
      // EdgeLabel dressing (offsets DERIVED from the EdgeLabel B blend @1W-1H,
      // relative to the plate): accent panel — bottom +0.05, z-center −7.675
      // from the plate center — fills the face below the label band, so 05H
      // (where the band IS the whole plate) has none. The universal label card
      // is LEFT-ANCHORED: its center sits 28.5 from the plate's LEFT edge on
      // EVERY width (the window doesn't move as plates widen — a center-based
      // −15 was off by half a pitch on 2W, Joey measured the 44 mm). Bottom
      // + plate height − 27 (top band), z-center −6.3. All ride the drawer.
      if (u.hh !== 1) {
        // the accent GLBs exported UPSIDE DOWN (blend pose) — counter-rotate 180°
        // about Z (the depth axis): top↔bottom + left↔right, face still forward
        // (an X flip showed the accent's BACK — Joey). Bottom-anchored parts hang
        // below their origin when flipped, so place at their TOP (bottom + accent
        // height, = fpH − 27.2 label band) to keep the flip centered on itself.
        inst.push({ id: `fa${i}`, node: `Accent_EdgeLabel_${code}`, rot: [0, 0, 180], pos: [cx + 0.47, bottom + 3.77 + (fpH - 27.2), face.accentZ(face.z, dz)], rides: `drw${i}` });
        add(`Accent_EdgeLabel_${code}`, `EdgeLabel Accent ${code}`, 'Accent', null);
      }
      inst.push({ id: `fl${i}`, node: face.labelNode, pos: [face.labelX(cx, u.w * PITCH_X), face.labelY(bottom, fpH), face.labelZ(face.z, dz)], rides: `drw${i}` });
      add(face.labelNode, face.labelName, 'Label', null);
    }
    if (face.hasHandle) {
      // handle: back face against the faceplate front, vertically centered on
      // the plate — the mounting rule that holds for every style (from the Deco
      // ground truth: bottom = fp + 22.49, z-center 109.57 for h9 × d24).
      // EdgeLabel prints its grip into the plate — no bolt-on handle at all.
      /* ⚠ THE FRONT FACE IS THE FAMILY'S OWN (Joey 2026-09-22: "the deco handles are sunk into the chevron faceplate
         there, maybe a mm or so"). It used to be the Essential plate's 97.57 for every family, and Chevron's plate is
         6.2 mm deep against Essential's 5 - so its front sits 1.2 further out and every handle sank by exactly that.
         front = the family's z-centre + half its depth, which IS 97.57 on Essential, so that family is unchanged. */
      const fpFront = face.z + face.depth / 2;
      inst.push({ id: `h${i}`, node: handleStyle.node, pos: [cx + 0.46, bottom + 3.72 + (fpH - handleStyle.h) / 2 - 0.5, fpFront - dz + handleStyle.d / 2], rides: `drw${i}` });
      // 2× M3-6 button head, driven in from BEHIND the plate to fasten the
      // handle. Offsets are faceplate-CENTRE-relative, DERIVED from the posed
      // Essential 1W-1H reference (2026-07-24 handoff): ±22 mm apart (the
      // handle's mount-hole pitch), vertically centred +0.49, and 1.88 mm
      // behind the plate's depth centre so the heads sit proud of the back
      // face — where the optional back cover then hides them. `pos` is
      // [x-centre, y-BOTTOM, z-centre] and the GLB carries its shank along
      // depth like WoodScrew, so no rotation is needed.
      // …then nudged onto the holes by eye in the viewer (Joey 2026-07-24):
      // 1.5 down, 4 forward from the handoff's derived numbers.
      const fpMidY = bottom + 3.72 + fpH / 2, fpMidZ = face.z - dz;
      for (const [n, sx] of [[0, -21.99], [1, 22.02]])
        inst.push({ id: `hs${i}_${n}`, node: SCREW_M3.node,
          pos: [cx + 0.47 + sx, fpMidY - 1.01 - SCREW_M3.h / 2, fpMidZ + 2.12], rides: `drw${i}` });
    }
    add(face.node(code), face.label(code), 'Faceplate', face.links);
    if (face.hasHandle) {
      add(handleStyle.node, handleStyle.label, 'Handle', handleStyle.links);
      // purchased hardware: excluded from the print count, "×N · buy",
      // color-locked steel (main.js colorLocked) — mirrors WoodScrew/magnets
      add(SCREW_M3.node, SCREW_M3.label, 'Screw', { buy: BUY.handleScrews }, 2, true, true); // REQUIRED: no screws, no handle
    }
    if (firstFpDemo === null) {
      firstFpDemo = i;
      const hasAccent = face.extras && u.hh !== 1;
      const homeMove = { move: [ // everyone glides home together at the end
        { id: `drw${i}`, by: [0, 0, -40] }, ...magIds.map(m => ({ id: m.id, by: [0, 0, -40] })),
        ...(hasBc ? [{ id: `bc${i}`, by: [0, 0, -40] }] : []),
        { id: `fp${i}`, by: [0, 0, -40] },
        ...(hasAccent ? [{ id: `fa${i}`, by: [0, 0, -40] }] : []),
        ...(face.extras ? [{ id: `fl${i}`, by: [0, 0, -40] }] : []),
        ...(face.hasHandle ? [{ id: `h${i}`, by: [0, 0, -40] },
          ...[0, 1].map(n => ({ id: `hs${i}_${n}`, by: [0, 0, -40] }))] : []),
      ] };
      // Joey's faceplate cinematic (2026-07-08, BOTH families — assembly-first):
      // pop the drawer, fade the WHOLE WORLD away (vanish + room 0 — the step
      // twin of the tap isolation), then build the plate UNIT hovering above
      // its seat: plate in, dressing attaches (Essential: handle presses on;
      // EdgeLabel: accent + label with their removal rituals reversed), camera
      // swings BEHIND for the back cover when one is on, then the camera
      // glides home, the world fades back, the ASSEMBLED unit slides DOWN
      // onto the popped drawer, and everyone pushes home. Every at-offset +
      // move nets to zero → prev/jump stays deterministic.
      const HOV = 45; // the unit assembles hovering this far above its seat
      const plateW = u.w * PITCH_X - 1;
      const pc = [cx + 0.47, bottom + 3.72 + fpH / 2 + HOV, face.z - dz + 40]; // plate center at the assembly hover
      // fitR = the plate's half-diagonal (+ dressing depth allowance) × margin —
      // the VIEWER turns it into an aspect-aware distance (a fixed r overfilled
      // portrait phones, whose horizontal fov is a third of a desktop's)
      const fitR = Math.hypot(plateW, fpH, 30) / 2 * 1.5;
      const camFront = { t: 12, p: 82, fitR, target: pc };
      // Behind-the-plate shot for the handle screws + back cover. Was near
      // straight-on (t 168), which flattened the screws into discs — a 3/4
      // angle shows the threads and the plate's back detail (Joey 2026-07-24),
      // and the tighter fitR brings the hardware close enough to read.
      const camBack = { t: 143, p: 76, fitR: fitR * 0.72, target: pc };
      const unit = [ // the plate + its dressing — everything that slides down as one
        { id: `fp${i}` },
        ...(face.hasHandle ? [{ id: `h${i}` }, ...[0, 1].map(n => ({ id: `hs${i}_${n}` }))] : []),
        ...(hasAccent ? [{ id: `fa${i}` }] : []),
        ...(face.extras ? [{ id: `fl${i}` }] : []),
        ...(hasBc ? [{ id: `bc${i}` }] : []),
      ];
      fpDemo.push(
        { move: [{ id: `drw${i}`, by: [0, 0, 40] }, ...magIds.map(m => ({ id: m.id, by: [0, 0, 40] }))] },
        { vanish: true, room: 0, camera: camFront },                              // world away → the assembly stage
        { enter: [{ id: `fp${i}`, at: [0, HOV, 40], from: [0, 30, 0] }] },        // the bare plate floats in
        // Each dressing piece is ONE continuous swoop (enter + `via` waypoints,
        // arc-length eased in main.js): approach and press-on used to be
        // separate phases, and easing to a dead stop between them read as a
        // weird mid-air stall (Joey 2026-07-13). The `at` + via net still
        // lands each piece exactly at the unit hover, so nothing downstream
        // (unit slide-down, homeMove) changes.
        ...(face.hasHandle ? [
          // handle arrives out front and presses on (2× M3)
          { enter: [{ id: `h${i}`, at: [0, HOV, 55], from: [0, 0, 30], via: [[0, 0, -15]] }] },
        ] : []),
        ...(hasAccent ? [
          // accent arrives riding low, in 20 (its removal ritual, reversed), up 4 onto its clips
          { enter: [{ id: `fa${i}`, at: [0, HOV - 4, 60], from: [0, 0, 30], via: [[0, 0, -20], [0, 4, -20]] }] },
        ] : []),
        ...(face.extras ? [
          // label hovers over its seat (up `rise`, and `back` behind it for the
          // Classic Pro slope slot), then slides in — straight down for the
          // EdgeLabel window, a 45° down-and-forward glide for Classic Pro
          { enter: [{ id: `fl${i}`, at: [0, HOV + face.labelIn.rise, 40 - face.labelIn.back], from: [0, 25, 0], via: [[0, -face.labelIn.rise, face.labelIn.back]] }] },
        ] : []),
        // Behind the plate: the handle screws go in, then the back cover that
        // hides their heads. One camera swing serves both (Joey 2026-07-24) —
        // the screws are the reason a bolt-on handle needs bought hardware, so
        // the step shows them rather than leaving the handle magically fixed.
        ...(face.hasHandle || hasBc ? [{ camera: camBack }] : []),
        ...(face.hasHandle ? [
          // both screws drive forward 30 mm into the plate, together. `at` is
          // the same [0, HOV, 40] every other dressing piece lands on (the
          // drawer is popped 40 forward while the unit assembles) — miss it and
          // the step's net stops cancelling and prev/jump lands them 40 back.
          // `spin` turns each screw about its own shank on the way in, so it
          // reads as threading rather than sliding into place
          { enter: [0, 1].map(n => ({ id: `hs${i}_${n}`, at: [0, HOV, 40], from: [0, 0, -30], spin: 3 })), sync: true },
        ] : []),
        ...(hasBc ? [
          // cover arrives behind riding high, forward 20 against the plate back, down 4 onto its hooks
          { enter: [{ id: `bc${i}`, at: [0, HOV + 4, 20], from: [0, 0, -35], via: [[0, 0, 20], [0, -4, 20]] }] },
        ] : []),
        { appear: true, room: 1, camera: fpStepCam },                             // world returns, camera glides home
        { move: unit.map(p => ({ id: p.id, by: [0, -HOV, 0] })), sync: true },    // the ASSEMBLED unit slides DOWN onto the drawer
        homeMove,
      );
    } else {
      if (hasBc) fpFades.push({ id: `bc${i}` });
      fpFades.push({ id: `fp${i}` });
      if (face.extras && u.hh !== 1) fpFades.push({ id: `fa${i}` });
      if (face.extras) fpFades.push({ id: `fl${i}` });
      if (face.hasHandle) {
        fpFades.push({ id: `h${i}` });
        for (const n of [0, 1]) fpFades.push({ id: `hs${i}_${n}` });
      }
    }
  });

  if (classicCount) warnings.push('Classic drawers are placed from measured part geometry (back-aligned with the calibrated Decor drawer) - no assembled ground truth yet · verify the fit on a printed build.');
  if (units.some(u => u.fill === 'decor' && u.hh !== 2)) warnings.push('Non-1H drawers use some derived (not-yet-calibrated) sizing · double-check the tall drawers and report anything that looks off.');

  // ---- assemble the step list ----------------------------------------------
  // (H_MM is hoisted above the drawer/faceplate loop — the cinematic needs it)
  const wide = cam(0, H_MM * 0.45, totalW, gridBottom);

  const magnetTotal = bom.get('Magnet_10x2mm')?.qty || 0;
  const handleTotal = bom.get(handleStyle.node)?.qty || 0;
  let printTotal = 0;
  for (const p of bom.values()) if (!p.purchased) printTotal += p.qty;

  const nFeet = feetIds.back.length + feetIds.front.length;
  const setDownStep = {
    title: 'Set the base down',
    note: 'Flip the base feet-down and set it where the kit will live.' + (baseSide ? baseSide.note : ''),
    camera: setDownCam,
    phases: [{ settle: 'base' }, ...(baseSide ? baseSide.phases : [])],
  };
  // a fun, deterministic name for the custom build (same build = same name)
  const ADJ = ['Mighty', 'Tidy', 'Trusty', 'Grand', 'Clever', 'Bold', 'Steady', 'Nimble'];
  const NOUN = ['Workbench Commander', 'Drawer Vault', 'Parts Palace', 'Sorting Station', 'Bit Bunker', 'Hardware Haven', 'Stack Machine', 'Organizer Rig'];
  const drawerCount = units.filter(u => u.fill === 'decor' || u.fill === 'classic').length;
  const seed = units.length * 31 + totalW * 7 + maxTop * 3;
  const funName = `The ${ADJ[seed % ADJ.length]} ${NOUN[(seed >> 3) % NOUN.length]}`;

  // what to buy besides the prints, as one sentence. The old concatenation read "… on the right. and 6× …" with magnets but no
  // handle screws, and ended "..": with neither; "on the right" pointed at the old viewer's parts panel, which the planner
  // hides (its quantities are the Parts tab's); "tap" was said on a desktop too (the UX plugins trial, 2026-11-17)
  const extras = [];
  if (handleTotal) extras.push(`${handleTotal * 2}× M3 screws for the handles`);
  if (cabBuy.knobScrews) extras.push(`${cabBuy.knobScrews}× M3 screw${cabBuy.knobScrews > 1 ? 's' : ''} for the knob${cabBuy.knobScrews > 1 ? 's' : ''}`);
  if (magnetTotal - cabBuy.magnets) extras.push(`${magnetTotal - cabBuy.magnets} disc magnets (10×2 mm or 6×2 mm) for the optional magnet closures`);
  if (cabBuy.magnets) extras.push(`${cabBuy.magnets} disc magnets (10×2 mm) for the door latches`);
  const preSteps = [
    {
      title: funName,
      note: `Your custom build · ${units.length} unit${units.length > 1 ? 's' : ''}, ${drawerCount} drawer${drawerCount === 1 ? '' : 's'}, ${totalW} column${totalW > 1 ? 's' : ''} wide. Drag to orbit, click or tap any part to identify it. ` +
        `${printTotal} prints · the Parts list has the quantities.` +
        (extras.length ? ` You'll also need ${extras.join(' and ')} (hardware store items).` : '') +
        (warnings.length ? ' ⚠ ' + warnings.join(' ⚠ ') : ''),
      // the exploded preview spreads parts past the assembled bounds, so it
      // keeps a fixed (looser) r rather than fitting the bounding sphere.
      camera: { ...wide, fit: undefined, r: Math.min(2200, wide.r * 1.35), target: [0, H_MM * 0.55, 50] }, checklist: true,
    },
  ];
  if (isUT) {
    preSteps.push({
      title: utIds.length > 1 ? 'Screw the rails to the surface' : 'Screw the rail to the surface',
      note: 'Hold each rail flat against the underside · channels facing down, the long overhang toward the back · and drive the #6 × 3/4" wood screws up through the plate: one at each end and at every seam line, in the front and back rows. ' +
        (utJoints ? 'Butt the rails edge to edge where they meet, so the cases line up across the joint. ' : '') +
        'A 3/4" screw reaches about 16 mm into the top, so check the surface is thick enough first. The rail is the stationary part; every case slides into it.',
      camera: { ...camUp(0, flatTopY, totalW, gridBottom), fit: FIT },
      phases: [
        { enter: utIds.map(id => ({ id, from: [0, -70, 0] })) },      // lift the rail up against the surface
        { enter: utScrewIds.map(id => ({ id, from: [0, -45, 0] })) }, // drive the screws up into the wood
      ],
    });
  } else if (isWall) {
    preSteps.push({
      title: bracketIds.length > 1 ? 'Mount the wall brackets' : 'Mount the wall bracket',
      note: `Screw the bracket${bracketIds.length > 1 ? 's' : ''} flat to the wall · 2 wood screws per 1W column, into a stud wherever you can, with wall anchors in drywall with no stud. The pegs are raised sleeves on the bracket and each screw seats fully inside its sleeve: a screw head left standing out stops the case going on.`,
      camera: cam(0, flatTopY, totalW, gridBottom, FIT),
      phases: [
        { enter: bracketIds.map(id => ({ id, from: [0, 0, 70] })) },       // hold the bracket to the wall
        { enter: screwIds.map(id => ({ id, from: [0, 0, 55] })) },          // drive the screws in (−Z into the wall)
      ],
    });
  } else if (caseFeet) {
    preSteps.push(...baseCaseSteps);
    preSteps.push({
      title: adhesiveFeet ? `Bench: stick on the ${nFeet} feet` : `Bench: insert the ${nFeet} feet`,
      note: (adhesiveFeet
        ? 'Adhesive rubber feet: peel each one and press it onto the flat pad around each slot, same count and same spots as the printed feet. The bought foot is the printed one without its dovetail rail, so the build stands at exactly the same height.'
        : 'Feet slide into the slots under the case, lengthwise: front feet snap in back-to-front, rear feet front-to-back.') +
        (bottomUnits[0].w > 1 ? ' Where the middle slots sit close together, fill just one per row.' : ''),
      camera: cam(spanCenter(bottomUnits[0]), 125, totalW, gridBottom, FIT),
      // adhesive feet are PRESSED ON, not slid in - they have no rail to enter a
      // slot with, so they rise straight onto the pad. (The whole base is staged
      // 110 mm up at this step, so there is nothing below to clip.)
      phases: adhesiveFeet ? [
        { enter: feetIds.back.map(id => ({ id, from: [0, -18, 0] })) },
        { enter: feetIds.front.map(id => ({ id, from: [0, -18, 0] })) },
      ] : [
        { enter: feetIds.back.map(id => ({ id, from: [0, 0, 35] })) },
        { enter: feetIds.front.map(id => ({ id, from: [0, 0, -35] })) },
      ],
    });
    preSteps.push(setDownStep);
  } else {
    preSteps.push(
    {
      title: rails.length > 1 ? 'Bench: lower footrails' : 'Bench: lower footrail',
      // the action first (re-test N5): the card shows one sentence, and "Start at the bench" told no one what to do
      note: `Lay out the lower footrail${rails.length > 1 ? 's' : ''} on the bench · ${rails.length > 1 ? 'they are' : 'it is'} shown raised so you can see the foot slots on the underside${rails.length > 1 ? 's' : ''}.`,
      camera: cam(0, 115, totalW, gridBottom, FIT),
      phases: [{ enter: frlIds.map(id => ({ id, from: [0, 90, 0] })) }],
    },
    {
      title: adhesiveFeet ? `Bench: stick on the ${nFeet} feet` : `Bench: insert the ${nFeet} feet`,
      note: (adhesiveFeet
        ? 'Adhesive rubber feet: peel each one and press it onto the flat pad around each lower-rail slot, same count and same spots as the printed feet. The bought foot is the printed one without its dovetail rail, so the build stands at exactly the same height.'
        : 'Pointy end slides in first · outer feet toward the rail ends, middle feet left to right.') +
        (rails.length > 1 ? ' Where two rails meet, install that slot pair on ONE rail only.' : ''),
      camera: cam(0, 115, totalW, gridBottom, FIT),
      // pressed on, not slid in - see the case-feet step above
      phases: adhesiveFeet ? [
        { enter: feetIds.back.map(id => ({ id, from: [0, -18, 0] })) },
        { enter: feetIds.front.map(id => ({ id, from: [0, -18, 0] })) },
      ] : [
        { enter: feetIds.back.map((id, n) => ({ id, from: [n === 0 ? 30 : -30, 0, 0] })) },
        { enter: feetIds.front.map((id, n) => ({ id, from: [n === 0 ? 30 : -30, 0, 0] })) },
      ],
    },
    setDownStep,
    {
      title: uppers.length > 1 ? 'Upper footrails' : 'Upper footrail',
      note: 'Each upper footrail slides on from the back, all the way forward until it stops.' +
        (uppers.length > 1 ? ' The upper sections are staggered brick-style over the lower ones, tying the base together.'
        // narrow builds tile ONE piece per layer, so the two-layer design reads as
        // pointless doubling-up ("why not one thick rail?" — Joey's most-asked
        // question). Name the real reason instead of leaving it unexplained.
          : ' The two layers are one system: the lower rail holds the feet, the upper caps them and carries the case dovetails - and on wider builds their seams offset brick-style to tie sections together.'),
      camera: cam(0, 30, totalW, gridBottom, FIT),
      phases: [{ enter: uppers.map((r, i) => {
        inst.push({ id: `fru${i}`, node: `FR-U_${L}-${r.w}W`, pos: [railX(r), FRU_Y, 0] });
        return { id: `fru${i}`, from: [0, 0, slideBack] };
      }) }],
    });
  }

  // tabletop covers slide on from the back as their own two steps at the end.
  // wall covers were already attached to the top cases (before hanging), so they
  // aren't a separate step here.
  const postSteps = [];
  // a mixed top (2026-12-08) has both: the standard covers over their cases first, then the frames and the glass. Each
  // step dips and pops only the QuickLocks of the cases it covers.
  const topQlsOf = glassed => { const a = []; units.forEach((v, j) => { if (v.topIdx === maxTop && gPlan.ids.has(v.id) === glassed) a.push(`ql${j}L`, `ql${j}R`); }); return a; };
  if (!hangs && clIds.length) {
    postSteps.push({
      title: clIds.length > 1 ? 'Lower covers' : 'Lower cover',
      note: 'The lower covers slide over the top from the back · the top cases’ QuickLocks lock them.' +
        (coverStoppers.length ? ' Then drop the remaining stoppers into the covers’ slots to protect the top-row drawers.' : ''),
      camera: cam(0, H_MM, totalW, gridBottom, FIT),
      phases: (() => {
        const topQls = topQlsOf(false);
        return [
          { enter: clIds.map(id => ({ id, from: [0, 0, slideBack] })), dip: dipItems(topQls, Math.abs(slideBack)) },
          { pop: popItems(topQls) },
          ...(coverStoppers.length ? [{ enter: coverStoppers.flatMap(e => e.enter) }] : []),
        ];
      })(),
    });
    postSteps.push({
      title: cuIds.length > 1 ? 'Upper covers' : 'Upper cover',
      note: 'The upper covers slide in from the back, onto the lower covers’ dovetails.' +
        (cuIds.length > 1 ? ' Their seams are staggered brick-style over the lower covers’ seams, locking the sections together.'
        // same rule as the upper footrail note above — at ≤2W both layers are a
        // single tile, so spell out why the cover is two parts
          : ' They’re not a doubling-up: the lower cover carries the stopper slots and dovetails, and this one locks them in - on wider builds the two layers’ seams also offset to tie sections together.'),
      camera: cam(0, H_MM, totalW, gridBottom, FIT),
      phases: [{ enter: cuIds.map(id => ({ id, from: [0, 0, slideBack] })) }],
    });
  }
  if (gtcIds.length) {
    const topQls = topQlsOf(true);
    postSteps.push({
      title: gtcIds.length > 1 ? 'Glass top covers' : 'Glass top cover',
      // Joey's words where he has them (the kit video, uploaded 2025-12-10, transcribed 2026-11-25): "our frame for our
      // tempered glass ... you slide this on and snaps in place"
      note: (gtcIds.length > 1 ? 'Slide a frame for the tempered glass onto each top case from the back until it snaps in place.'
        : 'Slide the frame for the tempered glass onto the top from the back until it snaps in place.') +
        ' One frame takes the place of both the lower and the upper cover, and the drawer under it gets no stoppers.' +
        (gtcIds.length > 1 ? ' The frames don’t overlap, so they don’t tie the cases together across the top · only the foot rails do.' : '') +
        // where a frame meets the standard covers nothing bridges that seam either (Joey, 2026-12-08: "takes a little more care")
        (clIds.length ? ' A frame doesn’t lock into the covers beside it · only the foot rails hold those cases together, so lift the finished build with care.' : ''),
      camera: cam(0, H_MM, totalW, gridBottom, FIT),
      phases: [
        { enter: gtcIds.map(id => ({ id, from: [0, 0, slideBack] })), dip: dipItems(topQls, Math.abs(slideBack)) },
        { pop: popItems(topQls) },
      ],
    });
    postSteps.push({
      title: 'Set the glass',
      // "it's got the indents for the rubber feet on the cutting board ... It's just sitting on there and it's not going
      // anywhere unless you take it off ... If the feet don't match ... they're just stuck on there" (Joey, same video)
      note: (glassIds.length > 1 ? 'Set a tempered glass cutting board on each frame' : 'Set the tempered glass cutting board on the frame') +
        ', feet down · its rubber feet sit in the frame’s indents. It just sits there and is not going anywhere unless you take it off.' +
        ' If the feet on your board don’t line up, they are only stuck on: peel them off and move them.',
      camera: cam(0, H_MM, totalW, gridBottom, FIT),
      phases: [{ enter: glassIds.map(id => ({ id, from: [0, 60, 0] })) }],
    });
  }
  /* the cabinets' doors (2026-11-19): every case is home by now, so each shot frames a part where it finally sits -
     the first cabinet shown part by part, any others in one beat */
  if (cabinets.length) {
    postSteps.push(...cabinets[0].steps());
    if (cabinets.length > 1) postSteps.push({
      title: 'The other cabinets',
      note: 'Fit the hinges, latch clips, door and handle on every other cabinet the same way.',
      camera: cam(0, H_MM, totalW, gridBottom, FIT),
      phases: [{ fade: cabinets.slice(1).flatMap(c => c.all).map(id => ({ id })) }],
    });
  }
  if (pushDemo) {
    /* PUSH-CLICK, STEP 1 - FOLD THE STRIKER (Joey 2026-12-18: "that might not be clear to new users,
       being sure to get the camera close and focused on the parts"). On the popped-out demo drawer:
       the two halves arrive FLAT above its back, the far half folds over at the hinge, the carrier
       joins them, all three drop onto the drawer back, and the drawer slides home. The fold turns
       about X, so the close camera looks along X (t 90) to see the arc face-on. */
    const { dx: px, sPos, drwPop: pop, drw, carrier, halves, inserts = [] } = pushDemo;
    /* where the parts are shown: LIFT above the popped drawer's back, and FWD out over the drawer so the case's
       front edge is not in the close shot (the first capture had the case top filling half the frame) */
    const LIFT = 35, FWD = 40, PC_SLIDE = 20;
    const at = [0, LIFT, pop + FWD];
    // aim at the HINGE, which stays put while the far half turns: the striker's mid-height, its apex end
    const sAt = [px, sPos[1] + LIFT + PC_HINGE.pivot[1], sPos[2] + pop + FWD + PC_HINGE.pivot[2]];
    const riders = [carrier, ...halves];
    postSteps.push({
      title: 'Push-Click · fold the striker',
      note: 'Fold the striker at its thin hinge so it folds over onto itself into a point. Slide the carrier onto it ' +
        'from behind, point first, until the striker\u2019s flat end sits flush in it. Then press the carrier straight ' +
        'down into the slot in the drawer\u2019s back. Every push-click drawer gets one.',
      camera: { t: 100, p: 62, r: 220, target: [px, sPos[1] + LIFT / 2, sPos[2] + pop + FWD / 2] },
      phases: [
        // the drawer comes in popped out, with whatever insert it carries already in it
        { enter: [drw, ...inserts].map(id => ({ id, at: [0, 0, pop], from: [0, 0, 60] })) },
        { camera: { t: 90, p: 74, r: 58, target: sAt } },        // close, side on: the fold reads as an arc
        { enter: [
          { id: halves[0], at, from: [0, 30, 0] },
          { id: halves[1], at, from: [0, 30, 0], hinge: { ...PC_HINGE, from: 180 } },   // arrives FLAT
        ], sync: true },
        { hinge: [{ id: halves[1], ...PC_HINGE, from: 180, hold: 250 }] },          // ...and folds over
        /* the carrier slides onto the folded striker BACK TO FRONT, still in the close side-on shot (Joey 2026-12-19: "have
           the striker clip slide onto it back to front"): it starts behind the striker's point and comes forward, so
           the point passes through its window until the striker's flat end sits flush in it. SLIDE clears the folded
           striker's 10.1 depth plus the carrier's 2.4, with room to see the gap. (It first dropped in from above.) */
        { enter: [{ id: carrier, at, from: [0, 0, -PC_SLIDE] }] },
        { camera: { t: 115, p: 60, r: 150, target: [px, sPos[1] + LIFT / 2, sPos[2] + pop + FWD / 2] } },
        // over the slot first, high enough to clear the drawer's walls, THEN straight down into the drawer's back. One
        // diagonal move cut the carrier and striker through the drawer body (Joey 2026-12-19)
        { move: riders.map(id => ({ id, by: [0, 0, -FWD] })) },
        { move: riders.map(id => ({ id, by: [0, -LIFT, 0], ease: 'detent' })) },  // clip onto the drawer back
        { camera: { t: 30, p: 64, r: 420, target: [px, sPos[1], 0] } },
        { move: [drw, ...riders, ...inserts].map(id => ({ id, by: [0, 0, -pop] })) },   // and home
      ],
    });
    /* PUSH-CLICK, STEP 2 - THE CYCLE (Joey 2026-12-19: "show the full cycle, latch then release"), timed off his
       video and placed by his caliper: the carrier-to-retainer gap is 0 pushed fully in, 2.75 latched, 7.00 released,
       against 0.30 (+ the 2H nudge) with the drawer home. In drawer offsets from home:
         open, OPEN -> the striker meets the plunger at full extension, MEET -> both on to the BOTTOM -> let go: they
         spring back together and LATCH -> push again to the bottom -> let go: RELEASE, the plunger springs to full
         extension and the drawer pops on to POPPED -> pull it open -> close it home.
       The plunger rests at full extension (PC_LATCH), moves only while the striker drives it or it springs, and every
       move nets to zero. With the drawer home the striker's apex sits inside its open claws, so the drawer goes OUT
       before the case turns see-through and back HOME only after it is solid again: that overlap is never on screen.
       The latch sits inside a closed case, so the rest of the world fades away for the step (vanish, keeping this
       unit's own pieces), the case ghosts, and the camera looks along X at the mechanism from just behind the
       drawer's back: the in-and-out runs across the frame, and no wall of the drawer stands in front of it. */
    const { caseId, retainer, housing, plunger, jaws, meet: MEET, fwd } = pushDemo;
    const OPEN = 18, BOTTOM = -0.30 - fwd, LATCHED = 2.45 - fwd, POPPED = 6.70 - fwd;
    const slide = [drw, ...riders];
    const r2 = v => Math.round(v * 100) / 100;   // 2-decimal steps, so the nets cancel exactly
    const drawerBy = (by, o = {}) => slide.map(id => ({ id, by: [0, 0, r2(by)], ...o }));
    // the plunger and its two claw arms move as one
    const plungerBy = (by, o = {}) => [plunger, ...jaws].map(id => ({ id, by: [0, 0, r2(by)], ...o }));
    const together = (by, o = {}) => [...drawerBy(by, o), ...plungerBy(by, o)];
    // the claws: closed round the striker as it drives the plunger in, held through the latched rest, sprung open on release
    const jaw = (k, from, to, o) => ({ id: jaws[k], axis: PC_JAW.axis, pivot: PC_JAW.pivots[k], from, to, ...o });
    const clawsClose = o => [jaw(0, 0, PC_JAW.close, o), jaw(1, 0, -PC_JAW.close, o)];
    const clawsOpen = o => [jaw(0, PC_JAW.close, 0, o), jaw(1, -PC_JAW.close, 0, o)];
    // the striker's apex is the latch's centre: the hinge, at home
    const apex = [px, sPos[1] + PC_HINGE.pivot[1], sPos[2] + PC_HINGE.pivot[2]];
    // close, from the left and HIGH: the drawer's back is edge-on, so nothing of the drawer stands in front of the gap;
    // the in-and-out runs across the frame, and from 50 deg up the claws' sideways close reads too (dead side-on, at
    // 14 deg up, it ran along the line of sight; a first try from 14 deg behind put the drawer's back across half the frame)
    const mechCam = { t: 270, p: 40, r: 66, target: [px, apex[1], apex[2] + 8] };
    const wideCam = { t: 236, p: 64, r: 300, target: [px, apex[1], apex[2] + 20] };
    const snap = { ease: 'snap', dur: 340 };   // `dur`: a move's own length (the player, main.js)
    postSteps.push({
      title: 'Push-Click · push to latch, push again to release',
      note: 'Push the drawer in until it stops: the striker drives the latch to the bottom, and when you let go it ' +
        'springs back a few millimeters and holds. That is closed. Push again and let go: the latch lets go and pops ' +
        'the drawer out about 7 mm, enough to pull it open. The case is shown see-through so you can watch the latch.' +
        // a build whose only drawer is this one, with no faceplate step after it, ends here
        (firstDrawerDemo === null && firstFpDemo === null ? ' The build is done · tap any part to see its name and download links.' : ''),
      camera: wideCam,
      phases: [
        { vanish: { keep: [caseId, retainer, housing, plunger, ...jaws, ...slide] }, camera: mechCam },   // just this unit's pieces
        { move: drawerBy(OPEN) },                                              // the drawer out, the case still solid
        // then see through the case AND the retainer: pushed in, the closed claws sit behind the retainer's plate
        { ghost: [{ id: caseId }, { id: retainer }] },                         // ...claws open
        { move: drawerBy(MEET - OPEN) },                                       // in, until the striker meets it
        { move: together(BOTTOM - MEET), hinge: clawsClose({ hold: 0, dur: 600 }) },   // push: to the bottom, claws close
        { move: together(LATCHED - BOTTOM, { ...snap, hold: 250 }) },          // let go: back a little, LATCHED
        { move: together(BOTTOM - LATCHED, { hold: 1100 }) },                  // push again
        { move: [...drawerBy(POPPED - BOTTOM, { ...snap, hold: 250 }), ...plungerBy(MEET - BOTTOM, { ...snap, hold: 250 })],
          hinge: clawsOpen({ ...snap, hold: 250 }) },                          // let go: RELEASED, the claws spring open
        { move: drawerBy(OPEN - POPPED, { hold: 700 }) },                      // free: pull it open
        { camera: wideCam, move: drawerBy(MEET - OPEN) },                      // close it again, to the claws
        { solid: [{ id: caseId }, { id: retainer }] },                         // the case solid first...
        { move: drawerBy(-MEET) },                                             // ...then home, out of sight
        { appear: true },
      ],
    });
  }
  if (firstDrawerDemo !== null) {
    const later = drawerPhases._laterDrawers || [];
    delete drawerPhases._laterDrawers;
    const anyMagnet = units.some(u => (u.fill === 'decor' || u.fill === 'classic') && u.closure === 'magnet');
    postSteps.push({
      title: 'Drawers',
      note: (anyMagnet
        // one sentence, the action first (re-test N5): the card shows only the first, and the clip must still come before its drawer
        ? 'Slide each drawer in from the front - a magnet-closure drawer once its clip is in: snap a clip into its back-wall slot and press in the magnet, front to back.'
        : 'Slide each drawer in from the front.') +
        (units.some(u => insertOf(L, u)) ? ' A drawer with an insert gets it first: drop the insert in, holes up, then stand the cups in it.' : '') +
        // classic-only builds end here — no faceplate step follows
        (firstFpDemo === null ? ' The build is done · tap any part to see its name and download links.' : ''),
      // under-table drawers live below eye level — shoot from just under the horizon
      camera: { ...cam(0, H_MM * 0.45, totalW, gridBottom, FIT), t: 12, p: isUT ? 97 : 68 },
      phases: [
        ...drawerPhases,
        ...(drawerFades.length ? [{ fade: drawerFades }] : []),
        ...(later.length ? [{ enter: later }] : []),
      ],
    });
  }
  if (firstFpDemo !== null) {
    // What the user actually assembles before the plate goes on: dressing
    // (EdgeLabel / Classic Pro), or a bolt-on handle (Essential), or NOTHING —
    // the free Classic family prints its grip in and takes no dressing, so it
    // has no assembly step to describe. With nothing to assemble the
    // "Assemble the faceplate first:" preamble becomes an empty sentence and
    // there is no "assembled" unit to slide on, so both are replaced rather
    // than left dangling. The three dressed families stay byte-identical.
    const dress = face.extras
      ? (face.key === 'classicpro'
        ? 'press the accent panel into the face and lay the label onto the grip slope'
        : 'press the accent panel into the face and slide the label into its window')
      // the screws are shown going in from behind, so the note says where
      // plastic threads strip easily — say so where the screws go in
      : face.hasHandle
        ? `hold the ${handleStyle.label} against the front and thread 2× M3×6 button head screws in from behind the faceplate · go gently and stop as soon as they seat, the screws bite straight into plastic and will strip if you overtighten`
        : '';
    // on a bare plate the back cover IS the whole sub-assembly, so it leads.
    // Per drawer since the Gridfinity drawers: their tear-away front does the
    // cover's job, so the clause is about the standard Decor drawers only, and
    // a build of nothing but Gridfinity drawers never mentions the cover.
    const anyBc = bcOn && units.some(v => v.fill === 'decor' && !isGridfinity(L, v) && !isChips(L, v));
    const gridBc = bcOn && units.some(v => isGridfinity(L, v));
    const chipBc = bcOn && units.some(v => v.fill === 'decor' && isChips(L, v));   // a closed front: nothing to cover
    // the v2609 drawer's tear-away front and the cover interfere (Joey), so the
    // front comes out before the cover goes in - said here, where the cover is fitted
    const bcClause = anyBc ? (dress ? ", then take the drawer's tear-away front out and clip the back cover in from behind"
      : "take the drawer's tear-away front out and clip the back cover in from behind") +
      (gridBc ? ' (not on the Gridfinity drawers - leave their tear-away front in instead)' : '') +
      (chipBc ? ' (not on the chip drawers - their front is closed)' : '') : '';
    // with nothing to assemble, the slide-on leads and the remark follows it (re-test N5: the card shows the first sentence,
    // and "The faceplate prints complete" told no one what to do)
    const prep = dress || bcClause ? `Assemble the faceplate first: ${dress}${bcClause}. ` : '';
    const complete = prep ? '' : " The faceplate prints complete - its grip is part of the faceplate, so there's nothing to bolt on and no hardware to buy.";
    postSteps.push({
      title: face.hasHandle ? 'Faceplates & handles' : 'Faceplates',
      // assembly-first (Joey): build the plate unit, THEN slide it onto the
      // drawer — the note follows each family's dressing in demo order
      note: prep +
        `Pop a drawer out about 40 mm, slide the ${dress || bcClause ? 'assembled ' : ''}faceplate DOWN onto the drawer front until it snaps, then push the drawer home.` +
        complete +
        ` Repeat for every ${classicCount ? 'Decor drawer' : 'drawer'} · the build is done. Tap any part to see its name and download links.`,
      camera: fpStepCam,
      phases: [
        ...fpDemo,
        ...(fpFades.length ? [{ fade: fpFades }] : []),
      ],
    });
  }

  // hanging builds assemble top-down (top row onto the brackets/rails first);
  // the case steps are generated bottom-up, so reverse them (their steps have
  // their own descriptive titles). Tabletop keeps its bottom-up "Case N" order.
  // Staggered wall: the top row (place each case → cover the row → hang the
  // row) leads, then the lower rows reversed.
  const caseStepOrder = isStaggered
    ? [...topPlacements, stagCoverStep, stagHang, ...[...steps].reverse()]
    : hangs ? [...steps].reverse() : steps;
  const manifest = {
    title: `${funName} · GEN2 Custom · ${L}`,
    collection: String(L),
    generated: true,
    mount: build.mount,
    pitch: { x: PITCH_X, y: 56 },
    // FootAdhesive rides in only when it exists, so a printed-feet build emits
    // exactly the colours it always did. Dark neutral RUBBER, not the
    // identification purple: it is a bought item shown in its real finish.
    // PICKED OFF A RENDER LADDER on both stages (#33353b / #3f424a / #4a4d56 /
    // #565a63): the two darkest vanish against the dark stage's floor, the
    // lightest starts reading as grey plastic, and this one is dark rubber on
    // the light stage while staying legible on the dark one. Faking it via
    // DARK_STAGE_PALETTE was rejected - that would contradict the "shown in its
    // real finish" promise the colour-locked tooltip makes about a bought item.
    // Shelf colours follow the same rule for the same reason — a build with no
    // shelf emits exactly the palette it always did, so the kit goldens hold.
    colors: {
      ...COLORS,
      ...(adhesiveFeet ? { FootAdhesive: '#4a4d56' } : {}),
      // a cabinet is a shelf unit under its door: its bottom insert and its extenders are the shelf's parts
      ...(units.some(u => u.fill === 'shelf' || u.fill === 'cabinet') ? { ShelfInsert: SHELF_COLORS.ShelfInsert } : {}),
      ...(units.some(u => u.fill === 'shelf' && (u.lip === 'front' || u.lip === 'both')) ? { ShelfLip: SHELF_COLORS.ShelfLip } : {}),
      // only a shelf ABOVE 1H stacks extenders, so a board of 1H shelves still
      // emits no extender colour
      ...(units.some(u => (u.fill === 'shelf' || u.fill === 'cabinet') && u.hh > 2) ? EXTENDER_COLOR : {}),
      // only when a cover is drawn: a build whose exposed ends are all too tall for one emits no colour for it
      ...(inst.some(i => i.node.startsWith('SideCover_')) ? SIDE_COVER_COLOR : {}),
      ...(cabinets.length ? CABINET_COLORS : {}),
      // the bought glass board and the illustration cups ride in conditionally too, shown as what they are. The
      // printed frame and the insert carry NO colour of their own: they follow the Cover Lower and the drawer body
      // (PALETTE_PARENT), in the guide's colours and in a palette alike (Joey: "use the cl instruction color").
      ...(gPlan.ids.size ? { GlassTop: '#cfe9ee' } : {}),
      ...(units.some(u => insertOf(L, u)) ? { KCup: '#f1ede4' } : {}),
      ...(inst.some(i => i.node.startsWith('PushClick_')) ? PUSHCLICK_COLOR : {}),
    },
    /* nodeAlias: a node drawn AS PART of a billed one, with no BOM row of its own. The viewer gives it the target's
       type (so it loads, colours and themes like it) and part info (so a tap names it). The Push-Click fold halves
       are the demo drawer's striker; the PR-001's plunger is the latch's. Emitted only when used, so every other
       manifest is unchanged. */
    ...(pushDemo ? { nodeAlias: { PushClick_Striker_FoldA: 'PushClick_Striker', PushClick_Striker_FoldB: 'PushClick_Striker',
      PR001_Latch_Plunger: 'PR001_Latch_Housing', PR001_Latch_JawL: 'PR001_Latch_Housing', PR001_Latch_JawR: 'PR001_Latch_Housing' } } : {}),
    parts: [...bom.values()],
    instances: inst,
    stages,
    steps: [...preSteps, ...caseStepOrder, ...postSteps],
  };
  if (incomplete) {
    /* IN-PROGRESS PREVIEW (2026-08-23). The layout is valid but one or more
       runs are not level yet. The manifest carries:
       - `incomplete`: the deficit in the planner's own terms - `areas` is the
         count a person sees (4-connected regions of missing cells, from the
         shared contract), never the number of boxes it takes to draw them;
       - `ghosts`: one translucent box per short COLUMN, in viewer millimetres,
         with `halfRows` so the viewer can draw the 0.5H grid inside it (the
         volume reads as space to fill, never as a particular drawer - a 1H, two
         0.5H or any other fit all complete it). Not parts: never in `parts`,
         `instances`, the bounds or a raycast;
       - ONE step that simply places everything (no motion, no assembly). The
         viewer hides every instruction surface in this mode, so this is a
         state carrier, not a page anyone reads as "step 1 of 1". Staged
         subassemblies are un-staged so each part's `pos` is final. */
    const ghosts = (unfinishedTop ? completion.columns : []).map(c => {
      const col = c.x - minCol, n = c.y1 - c.y0;
      return {
        pos: [colCenter(col), row0 + (gridBottom - c.y1) * PITCH_HALF_Y, 0],
        size: [PITCH_X, n * PITCH_HALF_Y, depth],
        halfRows: n,
      };
    });
    // the open columns of a build with voids (opts.voids, 2026-10-21): the same box, from the run's lowest open half-row
    for (const v of voidRuns) ghosts.push({ pos: [colCenter(v.col), row0 + v.r0 * PITCH_HALF_Y, 0], size: [PITCH_X, (v.r1 - v.r0) * PITCH_HALF_Y, depth], halfRows: v.r1 - v.r0 });
    for (const i of inst) delete i.stage;
    // the parts list still bills the intended covers (they are the kit's), but a
    // row with a planned tile says so - the same `note` line the feet rows use
    for (const p of manifest.parts)
      if (inst.some(i => i.node === p.node && i.planned)) p.note = 'Planned · attaches once every column in its run reaches the top';
    const areas = (unfinishedTop ? completion.areas.length : 0) + voidRuns.length;
    manifest.incomplete = { areas, cells: (unfinishedTop ? completion.cells.length : 0) + voidRuns.reduce((k, v) => k + v.r1 - v.r0, 0), columns: ghosts.length, ...(voids ? { voids: voidRuns.length } : {}) };   // an unfinished top alone keeps its 2026-08-23 shape
    manifest.ghosts = ghosts;
    manifest.steps = [{
      title: voids ? 'Fill the gaps' : 'Finish the top',
      note: voids
        ? `This layout is still in progress · fill the outlined ${voidRuns.length === 1 ? 'slot' : voidRuns.length + ' slots'} in the planner so every case ${hangs ? 'hangs from a case above it or the top row' : 'rests on a case below it or the table'} - any case that fits completes it. There are no instructions until then.`
        : `This layout is still in progress · fill the outlined space in the planner (${completion.areas.length === 1 ? 'one area' : completion.areas.length + ' areas'}) so every column supports the top cover - any drawer combination that fits. The translucent covers attach once their run is level.`,
      camera: { ...cam(0, H_MM * 0.45, totalW, gridBottom, FIT) },
      preview: true,
      phases: [{ enter: inst.map(i => ({ id: i.id, from: [0, 0, 0] })), sync: true }],
    }];
  }
  return { errors, warnings, manifest };
}

// part image for the identify card / checklist — same renders as the planner BOM
function imgFor(node, type) {
  let m;
  // Case / decor renders are per-collection — ALL six lengths copied from the
  // planner's per-length batches (2026-07-10). The identify card's <img>
  // onerror (main.js) hides any stray gap rather than showing a wrong photo.
  /* Case extenders: the render is WIDTH-ONLY (every extender is 1H), matching
     the planner's own `Case Extender <L>-<w>W.png` batch, 18 of which are
     copied in flat. ⚠ 165 HAS NO RENDERS — they were never made (there is no
     "165 Case Extenders" folder in D:\Render Projects, unlike the other five),
     so the path is emitted anyway and main.js's <img> onerror hides it. Drop
     the four files in and they light up with no code change.
     ⚠ Anchored, and it must stay that way: a loose `Case` match would swallow
     these — the same trap the planner documents for its own link rules
     ("Extender before Case so 'Case Extender - ' never matches 'Case - '"). */
  if ((m = node.match(/^CaseExtender_(\d+)-(\d)W-1H$/))) return `img/parts/Case Extender ${m[1]}-${m[2]}W.png`;
  if ((m = node.match(/^(\d+)-(\d)W-(\w+)H_Case$/))) return `img/parts/Case ${m[1]}-${m[2]}W-${m[3]}H.png`;
  if ((m = node.match(/^DecorDrawer_(\d+)-(\d)W-(\w+)H$/))) return `img/parts/Decor Drawer ${m[1]}-${m[2]}W-${m[3]}H.png`;
  // Gridfinity Decor drawers (2026-09-18 batch: each length's own Decor Drawer
  // render scene, validated to reproduce a shipped Decor Drawer thumbnail exactly)
  if ((m = node.match(/^GridfinityDecorDrawer_(\d+)-(\d)W-(\w+)H$/))) return `img/parts/Gridfinity Decor Drawer ${m[1]}-${m[2]}W-${m[3]}H.png`;
  // Filament Sample Chip Drawers (2026-11-07): the parts list's names, flat like the Gridfinity set; the chip is universal
  if ((m = node.match(/^(Classic|Decor)ChipDrawer_(\d+)-(\d)W-(\w+)H$/))) return `img/parts/${m[1]} Filament Sample Chip Drawer ${m[2]}-${m[3]}W-${m[4]}H.png`;
  if (node === 'FilamentChip') return 'img/parts/Filament Sample Chip.png';
  // Classic Open Bin Drawers (2026-12-04): the parts list's names, flat like the chip set
  if ((m = node.match(/^ClassicOpenBinDrawer_(\d+)-(\d)W-(\w+)H$/))) return `img/parts/Classic Open Bin Drawer ${m[1]}-${m[2]}W-${m[3]}H.png`;
  // classic drawers: per-length renders for all six lengths (2026-07-11 batch)
  if ((m = node.match(/^ClassicDrawer_(\d+)-(\d)W-(\w+)H$/))) return `img/parts/Classic Drawer ${m[1]}-${m[2]}W-${m[3]}H.png`;
  // covers + foot rails (2026-07-10 batch, all six lengths): the render files
  // ARE the library part codes, so the node name maps straight to a PNG
  if (/^C[LU]-\d+-\dW$/.test(node) || /^FR-[LU]_\d+-\dW$/.test(node)) return `img/parts/${node}.png`;
  // wall brackets: per-width renders (2026-07-11 batch), universal across lengths
  if ((m = node.match(/^WallMount_Lite_(\dW)$/))) return `img/parts/WallMount_Lite_${m[1]}.png`;
  // under-table rails: per-length + per-width renders (2026-07-19 batch, all six
  // lengths) — flat "Rails <L>-<w>W.png", same art as the planner's BOM rows
  if ((m = node.match(/^UnderTableRail_(\d+)-(\d)W$/))) return `img/parts/Rails ${m[1]}-${m[2]}W.png`;
  // decor handles: per-variant renders named by node (2026-07-20 batch —
  // Deco, BlockBar A–F, Crystal A/B) — lights up the handle BOM rows
  if (node.startsWith('Handle_')) return `img/parts/${node}.png`;
  // shelf inserts (per length + width) and shelf lips (per width, universal):
  // the 2026-08-28 batch was copied in NAMED BY NODE, so both map straight
  // through. Inserts wear their collection's brand colour, lips are Case Black.
  if (/^ShelfInsert_\d+-\dW$/.test(node) || /^ShelfLip_\dW$/.test(node)) return `img/parts/${node}.png`;
  // side covers (v2609): the 27 BOM thumbnails of the release (D:\Render Projects\Side Covers\BOM Thumbnails, the
  // planner's iso look, each in its collection's colour), copied to the parts host NAMED BY NODE
  if (/^SideCover_\d+-\d+H$/.test(node)) return `img/parts/${node}.png`;
  // cabinet doors and door hardware (2026-11-20): universal like the faceplates, so one set serves every collection, in the
  // 185 plastic by the BOM-thumbnail recipe (D:\Render Projects\Cabinet Doors\cabinet_thumbs.py), named by node. The hinge
  // prints as one part, so its render is the whole hinge, on the body's node (the row's); the claws have no row
  if (/^Door_(Essential|Chevron)_\dW-\dH(_RH)?$/.test(node) || /^CabinetLatch_(Side|Door)_[LR]$/.test(node) || /^Knob_(Deco|BlockBar)$/.test(node)) return `img/parts/${node}.png`;
  if ((m = node.match(/^CabinetHinge_Body_([LR])$/))) return `img/parts/CabinetHinge_${m[1]}.png`;
  // mirror parts: the R render is the L one flipped horizontally (2026-07-10)
  if (node === 'QuickLock-R') return 'img/parts/QuickLock-R.png';
  if (node.startsWith('QuickLock')) return 'img/parts/QuickLock.png';
  if (node.startsWith('Drawer_Stoppers')) return 'img/parts/Drawer Stopper.png';
  if (node === 'MagnetClip_10x2mm') return 'img/parts/Magnet Clip.png';
  // Push-Click (2026-12-19): each printed piece by node, for the identify card; the bought PR-001 latch assembled. The fold
  // halves take the striker's through nodeAlias, the plunger and its claw arms the housing's
  if (/^PushClick_(Retainer|Carrier|Striker)$/.test(node)) return `img/parts/${node}.png`;
  if (node === 'PR001_Latch_Housing') return 'img/parts/PR-001 Latch.png';
  if (node === 'Magnet_10x2mm') return 'img/parts/Magnets.png';
  // TPU foot — ONE universal render: the foot is length-agnostic (it seats in
  // the foot rail / case underside slots, which are the same on every
  // collection), so there's no per-length set like the cases or drawers.
  if (node === 'Tabletop-Kit-Foot') return 'img/parts/TPU Foot.png';
  // The bought adhesive foot has no photograph yet, and the printed foot's
  // render is the wrong product under the label "Adhesive rubber foot". Returning
  // null degrades gracefully - the BOM row omits img, the identify card hides
  // its <img> - and matches the MODULITH site, which also shows no stand-in.
  if (node === 'Adhesive-Foot') return null;
  // handle fastener (2026-07-24) — rendered at full thread detail, unlike the
  // deliberately decimated GLB
  if (node === 'ButtonHeadScrew_M3-6') return 'img/parts/ButtonHeadScrew_M3-6.png';
  // the under-table rail screw (2026-08-23) — same recipe: full-detail render
  // of the #6 × 3/4" model, from the Screws exporter blend's TrueIsoCam rig
  if (node === SCREW_UT.node) return `img/parts/${SCREW_UT.node}.png`;
  if (node.startsWith('Faceplate_Essential')) return 'img/parts/Faceplate-Essential.jpg';
  // EdgeLabel plates have per-size renders (2026-07-08 batch) — shared
  // hardware, so one 18-file set serves every collection
  if ((m = node.match(/^Faceplate_EdgeLabel_(\dW-\d+H)$/))) return `img/parts/EdgeLabel_${m[1]}.png`;
  // Classic Pro plates have per-size renders too (2026-07-13 batch)
  if ((m = node.match(/^Faceplate_ClassicPro_(\dW-\d+H)$/))) return `img/parts/ClassicPro_${m[1]}.png`;
  // the free Classic series (2026-07-25 batch). ANCHORED on purpose — a loose
  // startsWith('Faceplate_Classic') would swallow the Classic Pro plates above
  if ((m = node.match(/^Faceplate_ClassicDecor_(\dW-\d+H)$/))) return `img/parts/ClassicDecor_${m[1]}.png`;
  // the free Chevron series (2026-08-08 batch)
  if ((m = node.match(/^Faceplate_Chevron_(\dW-\d+H)$/))) return `img/parts/Chevron_${m[1]}.png`;
  // universal faceplate back covers: per-size renders (2026-07-13 batch) —
  // the node's family name is historical, the render set serves every family
  if ((m = node.match(/^BackCover_EdgeLabel_(\dW-\d+H)$/))) return `img/parts/BackCover_${m[1]}.png`;
  return null;
}

// camera preset scaled to the build's size. Pass `fit` (a margin, e.g. 1.18) on
// WHOLE-BUILD shots: the viewer reframes them to the real bounds at the current
// aspect, so 16:9 fullscreen isn't zoomed out (r is the fallback). Leave it off
// for per-case / staged-bench shots, whose action sits away from the bounds.
function cam(tx, ty, totalW, gridBottom, fit) {
  const size = Math.max(totalW * PITCH_X, gridBottom * PITCH_HALF_Y + 30, CAM_DEPTH);
  const p = { t: 30, p: 58, r: Math.min(1800, Math.max(620, size * 3.1)), target: [tx, ty, 0] };
  if (fit) p.fit = fit;
  return p;
}
const FIT = 1.18; // whole-build framing margin

// 3/4 view from BELOW the build — for wall lower rows, so you watch the case
// slide up under the row above (polar > 90° needs the wall build's relaxed
// maxPolarAngle, set in main.js).
function camUp(tx, ty, totalW, gridBottom) {
  return { ...cam(tx, ty, totalW, gridBottom), p: 116, target: [tx, ty + 15, 0] };
}

// ---- ?part= product-preview resolver (2026-08-19) ---------------------------
// The MODULITH site embeds this viewer per part page (?part=<slug>&mode=preview,
// iframe). The URL carries the SITE'S frozen /parts/ slug — never a GLB node
// name (node names have a rename history; the slugs are frozen by the site's
// URL-permanence law). Resolution is viewer-owned and derived from the REAL
// generator: each slug maps to a minimal PROBE build, generateManifest runs on
// it, and the part is picked out of the resulting BOM by TYPE — so node names,
// labels, links, renders and validation all flow from the same code that mints
// them for instructions, and can never drift from it. The full catalog output
// is pinned by test/golden/part-previews.json (the official-kits durability
// mechanism): a generator change that alters any preview fails npm test as a
// reviewable diff, never ships silently.
//
// Fail-closed rules (2026-08-19 design review): a lookup must land on EXACTLY
// one BOM row or it fails; assembly context (pos/stage/rides/yaw) is stripped —
// the preview shows the part's canonical GLB pose at the origin, because an
// installation transform is not a product pose. Unsupported-on-purpose: case
// extenders (no GLBs exist) and the 6 hardware slugs (pair-vs-single product
// composition needs Joey's call — 'unsupported' keeps the site on its poster).
const H_FROM_SLUG = { '0-5': 1, '1': 2, '1-5': 3, '2': 4, '3': 6 }; // site h token → planner hh

/* The site's nine handle product pages (slugs minted 2026-09-19 by the site session, permanent
   once published). An EXPLICIT table rather than a grammar, for two reasons: the names do not
   follow one - `deco-handle` carries no letter and `crystal-handle-b-wide` carries the "Wide"
   the site and the print-cost tables both use - and a published slug can never be corrected,
   so the mapping is worth reading rather than deriving. */
const HANDLE_SLUGS = {
  'deco-handle':           'Handle_Deco',
  'blockbar-handle-a':     'Handle_BlockBar_A',
  'blockbar-handle-b':     'Handle_BlockBar_B',
  'blockbar-handle-c':     'Handle_BlockBar_C',
  'blockbar-handle-d':     'Handle_BlockBar_D',
  'blockbar-handle-e':     'Handle_BlockBar_E',
  'blockbar-handle-f':     'Handle_BlockBar_F',
  'crystal-handle-a':      'Handle_Crystal_A',
  'crystal-handle-b-wide': 'Handle_Crystal_B',
};
// Collection colors for collection-scoped parts — the site's poster renders are
// tinted per collection (planner lineup palette; siblings: main.js
// SHOT_LEN_COLORS, planner data.js GEN2.lengths), and the poster→3D swap must
// not change the part's color family.
const PREVIEW_LEN_COLORS = { 59: '#f2f2f2', 115: '#9ea3a8', 165: '#3aa0e8', 185: '#ff8a40', 240: '#3ecfa0', 270: '#e8453c' };
function previewColors(L) {
  const lc = PREVIEW_LEN_COLORS[parseInt(L, 10)] || '#ff8a40';
  return {
    ...COLORS,
    // collection-scoped families wear the collection color, like their posters.
    // CaseExtender is one of them (`CaseExtender_<L>-<w>W-1H`) — it is sold per
    // collection and its poster is tinted like the case's.
    Case: lc, CaseExtender: lc, Drawer: lc, CoverL: lc, CoverU: lc, FootrailL: lc, FootrailU: lc, Rail: lc,
    // ShelfInsert is collection-scoped like the extender (`ShelfInsert_<L>-<w>W`);
    // the universal lip wears its poster render's navy-slate body hue
    ShelfInsert: lc, ShelfLip: '#313d4f',
    // SideCover is collection-scoped too (`SideCover_<L>-<h>H`) and its poster wears the collection hue (2026-10-29)
    SideCover: lc,
    // the Glass Top Coffee Station Kit's printed parts are 240-only and sold with it (2026-12-07): the collection hue, as
    // their parents (the cover, the drawer) wear it
    CoverGlass: lc, Insert: lc,
    // universal parts wear their poster-render hues (faceplates: dark
    // navy-charcoal body + the render palette's orange grip/face + silver rod)
    Faceplate: '#31333f',
    'Faceplate:GRIP': '#ff6f1b', 'Faceplate:FACE': '#ff6f1b', 'Faceplate:GRIP ACCENT': '#8d939e',
    BackCover: '#c25c28', Label: '#eef0f4',
    // hardware wears the poster orange too (the site's card art) — the K'nex
    // identification palette is an instructions affordance, not a product shot
    QuickLock: '#ff6f1b', Stopper: '#ff6f1b', MagnetClip: '#ff6f1b', PushClick: '#ff6f1b', Foot: '#ff6f1b', CabinetHinge: '#ff6f1b', CabinetLatch: '#ff6f1b',
    // the handle is the SUBJECT of its own product page and previews mounted on a plate, so it
    // takes the poster orange and leaves the Faceplate above in its dark hue: the eye finds the
    // part being sold without a caption. In a build it stays identification yellow.
    Handle: '#ff6f1b',
  };
}
// Hardware previews (Joey's composition decision 2026-08-20): a handed pair is
// ONE product — "they function exactly the same and are typically both
// needed" — so the set previews AND prints together, exactly as each STL
// ships both hands in one file. All numbers below are STL GROUND TRUTH,
// measured from the v2608 files (per-body bboxes + centers): `dx` is the
// body-center spacing, `stl` the combined print footprint W×D the site's fit
// verdict judges — the plate must reproduce the real print job, never invent
// a layout that could contradict a green Fits. `plateRot` maps the GLB
// assembly pose flat onto the bed ([] = already flat as authored); rotation
// AXES are derived from measured spans, SIGNS (which face is down) go through
// Joey's eye-gate like every plate pose. quicklock-b and the 6x2 insert have
// NO GLB in the library and stay unsupported (fail closed) until one lands.
const HARDWARE_PREVIEW = {
  'quicklock-a-v1-11': {
    label: 'QuickLock (Left + Right)', type: 'QuickLock',
    nodes: ['QuickLock-L', 'QuickLock-R'],
    dx: 25.11, stl: [48.41, 18.42],
    // 3.9mm thickness lies on GLB X (installed upright) → swing flat. PER-NODE
    // and MIRRORED on purpose: L and R are chiral twins, and the rotation that
    // lays L on its correct face lays the mirror twin on its WRONG face —
    // Joey's live check caught R resting on its snap tab (2026-08-20). For a
    // mirror image, the corrective rotation mirrors too: Rz(+90) ↔ Rz(−90).
    plateRot: { 'QuickLock-L': [0, 0, 90], 'QuickLock-R': [0, 0, -90] },
    // ⚠ QuickLock B (Bi-Directional) prints in EXACTLY this orientation too
    // (Joey, 2026-08-31). It has no GLB in the part library yet, so there is
    // nothing to pose - carry the same ±90 chirality onto its entry the day
    // its model lands, and its plate view lights with zero new confirmation.
    // the GLBs are BOTTOM-ANCHORED, so a ±90° swing displaces each body's
    // center by half its 23.3mm width to opposite sides of its anchor —
    // without this compensation the mirrored poses silently widened the pair
    // to a ~25mm gap (Joey caught it on the live plate; the file's gap is
    // 1.81mm). plateCenterOff = the rotated body-center's X offset from the
    // instance anchor; plate positions subtract it so BODY centers, not
    // anchors, sit dx apart.
    plateCenterOff: { 'QuickLock-L': -11.65, 'QuickLock-R': 11.65 },
  },
  'drawer-stoppers': {
    label: 'Drawer Stoppers (Left + Right)', type: 'Stopper',
    nodes: ['Drawer_Stoppers_L', 'Drawer_Stoppers_R'],
    dx: 25.6, stl: [45.18, 28.0],
    // the GLB lies flat (4.5mm on Y) but on the WRONG face — Joey's plate
    // check: flip 180° to print flat. A COMMON flip for both hands (same
    // authored orientation, same correction — unlike the QuickLock ±90
    // chirality case); footprint and spacing are untouched (x stays, z
    // mirrors about center).
    plateRot: [180, 0, 0],
  },
  'magnet-insert-10x2mm': {
    label: 'Magnet Clip (10×2mm)', type: 'MagnetClip',
    nodes: ['MagnetClip_10x2mm'],
    dx: 0, stl: [19.82, 20.0],
    plateRot: [90, 0, 0],   // 2.4mm thickness lies on GLB Z (clips face forward) → lay flat
  },
  'tpu-foot': {
    label: 'TPU Foot', type: 'Foot',
    nodes: ['Tabletop-Kit-Foot'],
    dx: 0, stl: [20.6, 20.6],
    plateRot: [],           // prints upright as authored (20.6 × 20.6 footprint, 10.6 tall)
  },
};
/* THE CABINET HINGES' AND LATCHES' PRINT JOBS (2026-11-25; Joey: "add print views for the hinges and latches"). Each is
   one STL of two bodies, printed as supplied (knowledge pack print-orientation.md): the hinge's "mounting plate on the bed
   with its four pegs up, and the claws flat beside it around the barrel", printed in place; the latch's side clip "with
   its plate on the bed and its pegs up, and the door clip standing beside it". That is the pose of the test plates Joey
   printed (farm plates 64 and 72), not words of his. So the print view shows the RELEASE FILE's own layout, piece by piece:
   - MEASURED 2026-11-25, not chosen: each piece's GLB registered onto the release STL in the model library
     (`GEN2/Hardware/Cabinet Door Hardware/`: `Cabinet Hinge (1H) - Left-Hinged Door.stl` and `... - Right-Hinged Door.stl`,
     the right one as replaced on 2026-11-23; `Door Latch (1H) - Left-Hinged Door.stl` and `... - Right-Hinged Door.stl`)
     over the 24 axis-aligned rotations, bounding boxes aligned. Each piece took exactly one of its STL's two bodies, with
     a mean surface distance of 0.22-0.25 mm (the sampling) and every point within 0.9 mm (the loose clips), and the
     next-best body scored 1.6 mm or more.
   - `rot` is three's Euler XYZ in degrees with the plate's up +Y; `pos` is where the piece's GLB origin sits in the STL's
     frame turned Y-up (x, z, -y). The plate view lifts and centres the job as one rigid body (main.js seatOnPlate), so
     only the pieces' offsets from each other matter.
   - A left-hinged door's latch is the R pair, as in the build (the generator's `mark`).
   The STL footprints (x by z on the plate, then the height): hinge 48.0 x 39.2, 8.5 tall; latch 59.4 x 42.0, 14.55 tall.
   test/part-preview.test.mjs holds the resolved job to them, and each piece to its STL body's box. */
const HARDWARE_PLATE_JOBS = {
  'cabinet-hinge-left-hinged-door': {
    CabinetHinge_Body_L: { rot: [0, 0, -90], pos: [0, 4.25, -25.85] },
    CabinetHinge_Claws_L: { rot: [-90, 0, -90], pos: [6.5, 4.25, -10.25] },
  },
  'cabinet-hinge-right-hinged-door': {
    CabinetHinge_Body_R: { rot: [0, 0, 90], pos: [48, 4.25, -25.85] },
    CabinetHinge_Claws_R: { rot: [-90, 0, 90], pos: [41.5, 4.25, -10.25] },
  },
  'door-latch-left-hinged-door': {
    CabinetLatch_Side_R: { rot: [0, 0, 90], pos: [42, 2.525, -9] },
    CabinetLatch_Door_R: { rot: [-90, 0, 0], pos: [53.2, 7.275, 0] },
  },
  'door-latch-right-hinged-door': {
    CabinetLatch_Side_L: { rot: [0, 0, -90], pos: [0, 2.525, -9] },
    CabinetLatch_Door_L: { rot: [-90, 0, 0], pos: [53.2, 7.275, 0] },
  },
};
// slug → { build: <probe planner-build>, pick: {type, suffix?} } | { fail }
function previewProbe(slug) {
  const s = String(slug || '').toLowerCase();
  const un = (message) => ({ fail: { reason: 'unsupported', message } });
  const unit = (w, hh, fill) => ({ id: 'u1', x: 0, y: 0, w, hh, fill });
  // single-unit probe. Mount is WALL on purpose: it serves all six collections
  // with one code path (the 59 forbids tabletop — noTabletop), and wall builds
  // emit cases, drawers, faceplates, back covers AND per-top-case covers alike.
  const one = (L, w, hh, fill = 'decor', extra = {}) =>
    ({ mount: 'wall', length: L, gridH: hh / 2, placed: [unit(w, hh, fill)], ...extra });
  let m;
  const H = '(0-5|1|1-5|2|3)';
  // recognized-but-unsupported families first (the site falls back to its poster)
  if (/^(quicklock-b-bi-directional-optional|magnet-insert-6x2mm)$/.test(s))
    return un("This hardware part doesn't have a 3D model in the part library yet.");
  // the filament sample chip (2026-11-07): no build places one yet (the stage bills no chip row until "show chips"), so
  // there is nothing for a probe to pick; the site shows its poster
  if (s === 'filament-sample-chip')
    return un('The chip has no 3D preview yet: no build places one.');
  // its title pieces (2026-11-08): a set shipped as 3MFs, with no GLB and no place on the stage
  if (s === 'filament-sample-chip-title-pieces')
    return un('The title pieces have no 3D preview: they ship as ready-to-print 3MFs.');
  // Push-Click (released 2026-12-19, site slug `push-click-hardware`): the stage draws it in a build and its assembly
  // guide, but no product-page probe picks the three pieces out yet, so the site shows its picture
  if (s === 'push-click-hardware')
    return un('Push-Click has no product-page 3D preview yet: see it in a build in the Planner.');
  /* The cabinet doors (site slugs minted 2026-11-20, `<style>-cabinet-door-<w>w-<h>h[-right-hinged]`, 96 of them; Joey
     2026-11-23: "we will need to get the 3d and print views available on the catalog pages for the essential and chevron
     doors"). A door is universal, like a faceplate, so the probe is one wall cabinet of the door's size and hand on the
     calibrated 185. A cabinet bills its door as a 'Faceplate' row (the door's colour and parts-list row are the
     faceplates') and no other faceplate, and the pick demands the door's exact node back, as the handles' does: a door
     style the generator had not modelled would draw the Essential door with a warning, and the exact node fails closed
     there rather than show an Essential door on another style's page. The print view is the door's own face-down pose
     (PLATE_POSE 'door:<style>'), reached through materialTypeOf in platePoseFor. A style listed in GEN2.unreleased
     ('door:chevron' until its release) previews all the same: that list gates only the parts list's links. */
  if ((m = s.match(/^(essential|chevron)-cabinet-door-([1-4])w-([1-6])h(-right-hinged)?$/))) {
    const style = m[1], w = +m[2], h = +m[3], right = !!m[4];
    return { build: { mount: 'wall', length: 185, gridH: h, doorStyle: style,
                      placed: [{ ...unit(w, h * 2, 'cabinet'), ...(right ? { hinge: 'right' } : {}) }] },
             pick: { type: 'Faceplate', node: `Door_${CABINET.styles[style].label}_${w}W-${h}H${right ? '_RH' : ''}` } };
  }
  /* The door hardware (site slugs minted 2026-11-20; Joey 2026-11-24: "add 3D previews for the hinges, latches and
     knobs"). Each is picked out of the same one-cabinet probe as the doors, a 1W-1H wall cabinet on the 185 with the
     Essential door, in the hand the slug names, and shown AS INSTALLED, THE DOOR SHUT - the build's own offsets, no
     layout invented here:
     - A hinge is its body and the claws billed on it (one row: it prints as one part, body and claws together), so the
       pick demands the claws back with the body (`with`).
     - A latch is its side clip and door clip, two rows of one product, so the pick demands both. A left-hinged door's
       latch is the R pair (the generator's `mark`): its clips sit on the right wall.
     - A knob goes on a 1H door's centre hole, so the 1H probe places exactly one, in the build's handle style (a
       taller door takes a handle instead). It previews mounted on that door, as a handle page shows its handle on a
       faceplate (`context` in resolvePartPreview).
     The magnets, the optional filament pin and the knob's screw are bought or optional, not in the download, and stay
     out. The hinges and latches print as their release STLs lay them out (HARDWARE_PLATE_JOBS, `pick.plate`); a knob
     prints alone, on its side as its release STL lies (PLATE_POSE 'knob', 2026-11-27; until then it failed closed on
     ?plate=), reached through its 'Knob' material type in platePoseFor. */
  if ((m = s.match(/^(cabinet-hinge|door-latch)-(left|right)-hinged-door$/)) || (m = s.match(/^(deco|blockbar)-knob$/))) {
    const right = m[2] === 'right';
    const build = { mount: 'wall', length: 185, gridH: 1, doorStyle: 'essential',
                    placed: [{ ...unit(1, 2, 'cabinet'), ...(right ? { hinge: 'right' } : {}) }] };
    if (m[1] === 'cabinet-hinge') {
      const k = right ? 'R' : 'L';
      return { build, pick: { type: 'CabinetHinge', node: `CabinetHinge_Body_${k}`, with: [`CabinetHinge_Claws_${k}`], plate: HARDWARE_PLATE_JOBS[s] } };
    }
    if (m[1] === 'door-latch') {
      const k = right ? 'L' : 'R';
      return { build, pick: { type: 'CabinetLatch', node: `CabinetLatch_Side_${k}`, with: [`CabinetLatch_Door_${k}`], label: `Door Latch (${k})`, plate: HARDWARE_PLATE_JOBS[s] } };
    }
    return { build: { ...build, handleStyle: m[1] }, pick: { type: 'Handle', node: CABINET.knobs[m[1]].node } };
  }
  // hardware (sets + singles) — the probe mounts are chosen so the REAL
  // generator bills exactly the expected rows: a wall single-unit emits the
  // QuickLock pair AND the stopper pair (bench covers carry the stopper
  // slots); the magnet clip needs the unit's closure opted in; feet exist
  // only on a tabletop frame. All probe on the calibrated 185.
  if (HARDWARE_PREVIEW[s]) {
    const hw = HARDWARE_PREVIEW[s];
    const build = s === 'tpu-foot'
      ? { mount: 'tabletop', length: 185, gridH: 1, placed: [unit(1, 2, 'decor')] }
      : s === 'magnet-insert-10x2mm'
        ? { mount: 'wall', length: 185, gridH: 1, placed: [{ ...unit(1, 2, 'decor'), closure: 'magnet' }] }
        : one(185, 1, 2);
    return { build, hw };
  }
  /* Case extenders (GLBs landed 2026-08-29). ⚠ The probe is a 2H SHELF, not a
     case: the extender only exists as the ring a shelf stacks, so a 2H shelf
     bills exactly one 1H case plus exactly one extender. Picking by the
     'CaseExtender' type — its own, not 'Case' — is what keeps that single match
     unambiguous; sharing 'Case' would give this probe TWO rows and fail closed.
     ⚠ 59-3W/4W are in the site's catalog and their GLBs exist in the library,
     but the 59's cases stop at 2W in BOTH tools, so the probe errors and the
     slug reports unsupported. That is correct, not a gap: there is no 59-3W
     case for the ring to stack on. It must go on being tested. */
  if ((m = s.match(/^(\d+)-case-extender-([1-4])w-1h$/)))
    return { build: one(+m[1], +m[2], 4, 'shelf'), pick: { type: 'CaseExtender' } };
  /* Shelf inserts (released 2026-08-29; site slugs landed 2026-08-30). The
     probe is a 1H shelf unit: it bills exactly one case and exactly one
     ShelfInsert row, so the type pick is unambiguous - and 1H exists in every
     collection, 59 included. Width caps flow from the generator itself: the
     site only mints slugs for widths whose case exists, so no 59-3W arm is
     needed the way the extenders' comment explains. */
  if ((m = s.match(/^(\d+)-shelf-insert-([1-4])w$/)))
    return { build: one(+m[1], +m[2], 2, 'shelf'), pick: { type: 'ShelfInsert' } };
  /* Side covers (v2609, released 2026-10-10; site slugs `<L>-side-cover-<h>h`, 27 of them). A cover fits any width,
     so the probe is a 1W unit of that height: both its walls are exposed and the bill folds the two covers into ONE
     SideCover row (qty 2), which keeps the type pick unambiguous. A height the collection's covers do not come in
     (sideCoverHH: the 59 stops at 1H) is refused by the generator or bills no cover, so the slug fails closed. */
  if ((m = s.match(new RegExp(`^(\\d+)-side-cover-${H}h$`))))
    return { build: one(+m[1], 1, H_FROM_SLUG[m[2]]), pick: { type: 'SideCover' } };
  if ((m = s.match(new RegExp(`^(\\d+)-case-([1-4])w-${H}h$`))))
    return { build: one(+m[1], +m[2], H_FROM_SLUG[m[3]]), pick: { type: 'Case' } };
  if ((m = s.match(new RegExp(`^(\\d+)-(classic|decor)-drawer-([1-4])w-${H}h$`))))
    return { build: one(+m[1], +m[3], H_FROM_SLUG[m[4]], m[2]), pick: { type: 'Drawer' } };
  /* Gridfinity Decor drawers (site slugs landed 2026-09-18). Not a fill of their own: the
     probe is a Decor unit wearing `variant: 'gridfinity'`, picked by the Decor drawer's own
     'Drawer' type - plus a node PREFIX. ⚠ The prefix and the size check both matter: outside
     the family (a 59, a 0.5H, a 3H) the generator KEEPS the variant and quietly renders the
     standard drawer, so a type-only pick would put a Decor drawer on a Gridfinity page. */
  if ((m = s.match(new RegExp(`^(\\d+)-gridfinity-decor-drawer-([1-4])w-${H}h$`)))) {
    const L = +m[1], hh = H_FROM_SLUG[m[3]];
    if (!GRIDFINITY.lengths.includes(L) || !GRIDFINITY.hh.includes(hh))
      return un('Gridfinity Decor Drawers come in the 115, 165, 185, 240 and 270 Collections, at 1H, 1.5H and 2H.');
    return { build: { mount: 'wall', length: L, gridH: hh / 2, placed: [{ ...unit(+m[2], hh, 'decor'), variant: 'gridfinity' }] },
             pick: { type: 'Drawer', prefix: 'GridfinityDecorDrawer_' } };
  }
  /* Filament Sample Chip Drawers (v2611; site slugs minted 2026-11-07, `<L>-<style>-filament-sample-chip-drawer-<w>w-<h>h`,
     twelve of them, vendored into test/site-slugs.json before the site mints the pages, as the side covers were). The
     Gridfinity arm's shape: a Classic or Decor unit wearing `variant: 'chips'`, picked by 'Drawer' plus the chip body's
     node PREFIX, since off 1W-0.5H the generator keeps the variant and draws the standard drawer. */
  if ((m = s.match(new RegExp(`^(\\d+)-(classic|decor)-filament-sample-chip-drawer-([1-4])w-${H}h$`)))) {
    const L = +m[1], fill = m[2], w = +m[3], hh = H_FROM_SLUG[m[4]];
    if (!chipSizeOk(L, { fill, w, hh })) return un('Filament Sample Chip Drawers are 1W-0.5H, in every collection.');
    return { build: { mount: 'wall', length: L, gridH: hh / 2, placed: [{ ...unit(w, hh, fill), variant: 'chips' }] },
             pick: { type: 'Drawer', prefix: `${fill === 'classic' ? 'Classic' : 'Decor'}ChipDrawer_` } };
  }
  /* Classic Open Bin Drawers (v2612, 2026-12-04; site slugs `<L>-classic-open-bin-drawer-<w>w-1h`, 22 of them). The
     chip arm's shape: a Classic unit wearing `variant: 'openBin'`, picked by 'Drawer' plus the body's node PREFIX, since
     off 1H the generator keeps the variant and draws the standard Classic drawer. */
  if ((m = s.match(new RegExp(`^(\\d+)-classic-open-bin-drawer-([1-4])w-${H}h$`)))) {
    const L = +m[1], w = +m[2], hh = H_FROM_SLUG[m[3]];
    if (!openBinSizeOk(L, { fill: 'classic', w, hh })) return un('Classic Open Bin Drawers are 1H, 1W to 4W, in every collection.');
    return { build: { mount: 'wall', length: L, gridH: hh / 2, placed: [{ ...unit(w, hh, 'classic'), variant: 'openBin' }] },
             pick: { type: 'Drawer', prefix: 'ClassicOpenBinDrawer_' } };
  }
  /* The Glass Top Coffee Station Kit's two printed parts (site slugs minted 2026-12-07, `<L>-k-cup-insert-<w>w` and
     `<L>-glass-top-cover-<w>w`, 240 2W/4W; Joey 2026-12-07: "Those 4 parts should be in the catalog too"). The insert is
     picked out of a 1H Decor drawer wearing it; the cover out of a one-case 240 tabletop build with the glass top (a single
     case is a level top, the rule glassTopOk keeps). Both by their exact node, so a size the generator did not model fails
     closed rather than show another. */
  if ((m = s.match(/^(\d+)-k-cup-insert-([1-4])w$/))) {
    const L = +m[1], w = +m[2], ins = INSERTS.kcup;
    if (!ins.lengths.includes(L) || !ins.widths.includes(w)) return un(`K-cup Inserts come in ${ins.widths.join('W and ')}W, for the ${ins.lengths.join(', ')}.`);
    return { build: { mount: 'wall', length: L, gridH: ins.hh / 2, placed: [{ ...unit(w, ins.hh, 'decor'), insert: 'kcup' }] }, pick: { type: 'Insert', node: ins.node(L, w) } };
  }
  if ((m = s.match(/^(\d+)-glass-top-cover-([1-4])w$/))) {
    const L = +m[1], w = +m[2];
    if (!GLASS_TOP.lengths.includes(L) || !GLASS_TOP.widths.includes(w)) return un(`Glass Top Covers come in ${GLASS_TOP.widths.join('W and ')}W, for the ${GLASS_TOP.lengths.join(', ')}.`);
    return { build: { mount: 'tabletop', length: L, gridH: 1, topCover: 'glass', placed: [unit(w, 2, 'decor')] }, pick: { type: 'CoverGlass', node: `GlassTopCover_${L}-${w}W` } };
  }
  if ((m = s.match(/^(\d+)-cover-(lower|upper)-([12])w$/)))
    return { build: one(+m[1], +m[3], 2), pick: { type: m[2] === 'lower' ? 'CoverL' : 'CoverU' } };
  if ((m = s.match(/^(\d+)-foot-rail-(lower|upper)-([12])w$/))) {
    // foot rails only exist on a TABLETOP frame, and a single-unit build takes
    // feet in the case instead (caseFeet) — so the probe is a bottom ROW: two
    // 1W cases tile [2W] on both layers; three tile [2W,1W]/[1W,2W], which is
    // the only shape that yields a 1W rail. The pick disambiguates by the
    // library's universal -<w>W size suffix.
    const w = +m[3], n = w === 2 ? 2 : 3;
    const placed = Array.from({ length: n }, (_, i) => ({ id: 'u' + (i + 1), x: i, y: 0, w: 1, hh: 2, fill: 'decor' }));
    return { build: { mount: 'tabletop', length: +m[1], gridH: 1, placed },
             pick: { type: m[2] === 'lower' ? 'FootrailL' : 'FootrailU', suffix: `-${w}W` } };
  }
  if ((m = s.match(/^(\d+)-under-table-rail-([1-4])w$/))) {
    // a ROW of 1W cases, not one w-wide case: rails tile biggest-first over the
    // top run (a w-wide run → exactly one <w>W rail), and the 59 collection
    // sells 3W/4W rails while its cases stop at 2W — the production slug sweep
    // caught a single-case probe failing exactly there.
    const w = +m[2];
    const placed = Array.from({ length: w }, (_, i) => ({ id: 'u' + (i + 1), x: i, y: 0, w: 1, hh: 2, fill: 'decor' }));
    return { build: { mount: 'under-table', length: +m[1], gridH: 1, placed }, pick: { type: 'Rail' } };
  }
  // universal families (no length prefix on the site): probe on the calibrated 185
  if ((m = s.match(new RegExp(`^(essential|classic|classicpro|edgelabel|chevron)-faceplate-([1-4])w-${H}h$`))))
    return { build: one(185, +m[2], H_FROM_SLUG[m[3]], 'decor', { faceStyle: m[1] }), pick: { type: 'Faceplate' } };
  if ((m = s.match(new RegExp(`^faceplate-back-cover-([1-4])w-${H}h$`))))
    return { build: one(185, +m[1], H_FROM_SLUG[m[2]], 'decor', { backCover: true }), pick: { type: 'BackCover' } };
  /* The nine bolt-on handles. A handle is not a Planner BOM row of its own - the Planner picks
     a FAMILY for the whole build and the Build Studio cycles the variants - so the probe names
     the variant through the preview-only `handleVariant` field, and the pick then DEMANDS that
     exact node back. That round trip is the guard: a build that ignored the variant would bill
     the family's first handle and a type-only pick would happily preview it on the wrong
     product page, which is what a Gridfinity drawer outside its family does silently.
     The probe is an ESSENTIAL 1W-1H unit - Essential and Chevron are the families that take a
     bolt-on handle, and the Essential plate is also the mounted context the preview shows. */
  if (HANDLE_SLUGS[s]) {
    const node = HANDLE_SLUGS[s];
    return { build: one(185, 1, 2, 'decor',
               { faceStyle: 'essential', handleStyle: HANDLE_VARIANTS[node].family, handleVariant: node }),
             pick: { type: 'Handle', node } };
  }
  // shelf lips are universal like the faceplates (no length in the name), so
  // they probe on the calibrated 185: a 1H shelf with lip:'front' bills the
  // ShelfLip_<w>W node exactly once (the mid slot stays empty - 'both' would
  // double the qty on 240/270, never the node)
  if ((m = s.match(/^shelf-lip-([1-4])w$/)))
    return { build: { mount: 'wall', length: 185, gridH: 1, placed: [{ ...unit(+m[1], 2, 'shelf'), lip: 'front' }] }, pick: { type: 'ShelfLip' } };
  // wall-mount bracket sections (2026-08-20, the site's hardware restructure):
  // a single w-wide wall case tiles exactly one <w>W bracket course, so the
  // pick is unambiguous. Turntable only - no confirmed print pose yet, so the
  // plate view fails closed like every unpoosed family.
  if ((m = s.match(/^wall-mount-bracket-([1-3])w$/)))
    return { build: one(185, +m[1], 2), pick: { type: 'Bracket' } };
  return { fail: { reason: 'unknown-part', message: "This part id isn't recognized." } };
}
// Print-orientation whitelist for the ?plate= view (Joey's confirmations,
// 2026-08-19): cases and both drawer fills print AS AUTHORED; the three
// integrated-grip faceplate families print BACK-DOWN (grip up: rot -90° about
// X maps the product pose's -Z back face onto the plate); Essential and
// Chevron print FACE-DOWN by preference (+90° about X - it transfers the
// build-plate texture onto the face). Everything else has NO confirmed print
// pose and gets no plate view until Joey confirms one - fail closed, never
// guess an orientation onto a permanent product page.
const PLATE_POSE = {
  case: [],
  /* The Gridfinity Decor drawer rides this entry too: its body is a 'Drawer'. Its print pose
     is the Decor drawer's - all 60 v2609 STLs are exported upright, floor on the bed (measured
     2026-09-19: height on the up axis at 50/78/106 mm, and 9-22x more floor facing down at
     the bottom plane than rim facing up at the top), and the listing says "Print the drawer
     upright, as oriented". */
  drawer: [],
  'faceplate:edgelabel': [-90, 0, 0],
  'faceplate:classic': [-90, 0, 0],
  'faceplate:classicpro': [-90, 0, 0],
  'faceplate:essential': [90, 0, 0],
  'faceplate:chevron': [90, 0, 0],
  /* Joey's confirmations, 2026-08-31, in his installed-orientation language:
     "in the final build of a table top kit, the Cover Lowers, Footrail
     Uppers and Footrail Lowers are all facing the correct print
     orientation" - installed pose IS the print pose, so they ride as
     authored. The Cover Upper is the exception he called out separately:
     its INSTALLED TOP prints against the plate (the visible face takes the
     build-sheet finish - the same rationale as Essential/Chevron printing
     face-down), so it flips. */
  coverUpper: [180, 0, 0],
  coverLower: [],
  footrailUpper: [],
  footrailLower: [],
  /* Joey, 2026-08-31, second group: under-table rails "print top down of a
     build plate, the top being the side that makes contact with the
     underside of the table" - installed they hang table-contact-face UP,
     so they flip. Case extenders print "same as a case" - as authored. */
  rail: [180, 0, 0],
  caseExtender: [],
  /* Joey, 2026-08-31, third group: "shelves in the final build, print top
     down onto the build plate, same with the shelf lips" - both flip. Back
     covers: "the side facing towards the back of the build, that surface
     needs to print face down" - the same swing that lays a faceplate's
     back on the plate lays the back cover's rear-facing surface down. */
  shelfInsert: [180, 0, 0],
  shelfLip: [180, 0, 0],
  /* Joey, 2026-12-08 ("yes confirmed, turn on the print views"), the Glass Top Coffee Station Kit's two printed parts,
     measured first against their release STLs (vault measurements.md, the faces at the bottom and top planes): the K-cup
     Insert's STL lies deck down, the reverse of the installed part (2W: 15,781 mm2 down, 92 mm2 of leg tips up; installed
     92 down, 15,781 up), so it flips like the shelf insert; the Glass Top Cover's STL lies as installed (4W: 9,610 down,
     10,477 up in both). */
  insert: [180, 0, 0],
  coverGlass: [],
  backCover: [-90, 0, 0],
  /* Joey, 2026-08-31, the LAST family: "the side that faces back that makes
     contact with the wall, that back side prints face down on the bed for
     all wall mount brackets" - installed the back is vertical against the
     wall, so the same back-down swing as the back covers lays it flat.
     With this, every preview-capable part has a confirmed pose; a FUTURE
     family still boots fail-closed until its own words arrive, because
     platePoseFor answers null for any type not named here. */
  bracket: [-90, 0, 0],
  /* Joey, 2026-09-14: the EdgeLabel accent - a separate print from its
     faceplate, shared with Classic Pro - "prints face-down", its front on the
     plate, so the front carries the build plate's texture (knowledge pack
     family-print-settings.md, MODULITH cbd6fca). The same swing that lays an
     Essential plate face-down. The accent's authored front is +Z: the
     instance's corrective rot [0,0,180] turns about Z and leaves it there.
     ⚠ NO SITE SLUG POSES AN ACCENT, so this entry reaches no plate preview and
     no exported registry row - only the renderer's build axis. */
  accent: [90, 0, 0],
  /* Joey, 2026-09-21, of the EdgeLabel label: "they are printed with their backside facing down" - the back
     face (the one that sits into the plate's label window, -Z as authored) on the plate, so the visible front
     is the last layer, not the plate-textured face. The faceplate's own back-down swing. KEYED BY FAMILY like
     the faceplates and handles, because the 'Label' material type is shared: the Classic Pro label (tilted as
     installed) has no confirmed pose and stays plain. No site slug poses a label, so like the accent this
     reaches only the renderer's build axis. */
  'label:edgelabel': [-90, 0, 0],
  /* Joey, 2026-09-14, of the Deco handle: "The way they are right now in the viewer, the side
     facing up, that side prints face-down on the build plate." Installed, the handle's top faces
     up, so it takes the Cover Upper's swing - the installed top onto the plate - and that top face
     carries the plate's finish. KEYED BY HANDLE (handlePoseKey), like the faceplates: the handle material is
     one TYPE shared by every style, and a style with no confirmed pose stays plain - on the renderer AND,
     since the nine handle product pages landed (2026-09-19), on the plate view: `deco-handle` and
     `blockbar-handle-b` are plate-capable and the seven other pages fail closed. */
  'handle:deco': [180, 0, 0],
  /* Joey, 2026-11-01: "Orient blockbar B front face down". Its front (+Z as authored, the end that stands out
     from the drawer) on the plate, so it grows from the front back to its mounting face: authored -Z. Of B alone:
     the other BlockBars are other shapes and keep no pose until Joey's own words arrive. */
  'handle:blockbar_b': [90, 0, 0],
  /* Side covers (v2609) "print face-down" (the release's print notes: face-down, no supports; the FACE zone is the
     bed-contact face, decisions.md "Side covers"). The GLB is the left-wall installed pose, its face toward -X, so
     +90 about Z lays that face on the plate and the part grows face first, clips last: authored +X. The first pose
     here that turns about Z - buildAxisFromEuler's Z terms, which no shipped entry exercised before. */
  sideCover: [0, 0, 90],
  /* Cabinet doors (Joey, 2026-11-20: "The essential and Chevron doors will print face down only"; knowledge pack
     family-print-settings.md, rows `Essential Cabinet Door` and `Chevron Cabinet Door`), so the face takes the plate's
     finish. A door GLB is authored as hung, its face toward +Z (the FACE zone is the part's top along Z on all 528 door
     files, measured 2026-11-21), so the Essential faceplate's swing lays that face on the plate and the door grows
     face first, back last: authored -Z, [0, 0, -1]. KEYED BY DOOR STYLE (doorPoseKey), like the handles: a door style
     with no words of its own stays plain. 'Door' is the MATERIAL type main.js gives a door (materialTypeOf); its BOM
     row stays a 'Faceplate', so the door's colour and its parts-list row follow the faceplates while its print pose is
     its own, whichever family the faceplates are. No site slug poses a door, so like the accent this reaches only the
     renderer's build axis. */
  'door:essential': [90, 0, 0],
  'door:chevron': [90, 0, 0],
  /* The cabinet knobs (Joey, 2026-11-27, "Yes, bake them", to "Bake both knobs lying on their side, as their release files
     lay them?"): each prints lying on its side, 9 mm tall, as its release STL lies (model library `GEN2/Decor Handles/`:
     `Deco/Deco Knob - Self-Tapping.stl`, whose PrusaSlicer 3MF lays it the same way, and `BlockBar/BlockBar Knob.stl`).
     MEASURED, not chosen: each knob GLB registered onto its STL over the 24 axis-aligned rotations (skin-geometry
     matchRotation) lands with the STL's +Z, its growth, on the GLB's -X, and the STL turned Y-up (x, z, -y) is then Rz(-90)
     for BOTH knobs, so one entry serves the 'Knob' material they share (materialTypeOf). Each grows from its +X side to its
     -X side; a half turn about its depth axis maps either side onto the other within 0.33 mm (0.39 on the BlockBar), so
     either side down prints nearly the same, and the file's side is the one taken. A knob added to CABINET.knobs would
     take this pose with the material, so test/bed-finish.test.mjs pins the knob list to these two until the next one's
     words arrive. */
  knob: [0, 0, -90],
};
/* Every hardware entry, reachable by the TYPE it poses. Built once from the same table
   platePoseFor reads, so the two cannot name different entries for one type. */
const HW_BY_TYPE = {};
for (const hw of Object.values(HARDWARE_PREVIEW)) if (hw.type) HW_BY_TYPE[hw.type] = hw;

/**
 * What a handle's pose is filed under, from its node: 'deco', 'blockbar_b', 'crystal_a'. By style and not by family,
 * because a pose is confirmed one shape at a time. Null for anything that is not a handle.
 */
export function handlePoseKey(node) {
  const m = /^Handle_([A-Za-z]+)(?:_([A-Z]))?$/.exec(node || '');
  return m ? (m[2] ? `${m[1]}_${m[2]}` : m[1]).toLowerCase() : null;
}

/**
 * What a cabinet door's pose is filed under, from its node: 'essential' for `Door_Essential_2W-2H`, 'chevron' for
 * `Door_Chevron_1W-3H_RH`. Null for anything that is not a door. By style, as the handles are: a door style's print
 * pose is confirmed one style at a time.
 */
export function doorPoseKey(node) {
  const m = /^Door_([A-Za-z]+)_\d+W-\d+H(?:_RH)?$/.exec(node || '');
  return m ? m[1].toLowerCase() : null;
}

/**
 * THE MATERIAL TYPE OF A PART, which is its BOM type except for a cabinet door and a cabinet knob.
 *
 * The door was added as a 'Faceplate' row (2026-11-19) so that it is listed, billed and coloured as one: one filament
 * pick paints the faceplates and the doors, and the Colors workspace shows no region of its own for it. But the
 * renderer's materials are shared per type, and a faceplate's print pose is its FAMILY's - Classic, Classic Pro and
 * EdgeLabel print back-down - so a door drawing the faceplate material under those families wore the plate's finish on
 * its back and left its face plain (Joey 2026-11-21: "we don't seem to have a build plate texture on the essential
 * door face yet?"). A door prints face-down whatever the faceplates are, so it draws a material of its own, 'Door',
 * whose build axis is the door's (PLATE_POSE 'door:<style>').
 *
 * THE KNOB (2026-11-25) is the same case the other way round. A 1H door's knob is billed as a 'Handle' row (CABINET.knobs),
 * so it is listed and coloured with the handles, and it drew the shared 'Handle' material, whose build axis is the
 * build's handle style's (handlePoseNow in main.js reads it off the first Handle row). The knob row comes before the
 * drawers' handle rows, so in any build with a 1H cabinet that read found the knob, which has no pose, and every Deco
 * handle in the build lost its confirmed print finish (seen 2026-11-25: a Decor drawer beside a 1H cabinet, Deco
 * handles, High: the handle material carried no axis and no finish; without the cabinet it carries [0, -1, 0]). Reading
 * past the knob would have handed the knob the Deco handle's axis instead, and no knob had a confirmed print pose. So a
 * knob draws a material of its own, 'Knob', coloured as a handle. It drew plain until Joey confirmed the knobs' pose
 * (2026-11-27, PLATE_POSE 'knob'): both knobs share it, so the one material carries it.
 *
 * THE HINGE AND LATCH PIECES (2026-11-27; Joey: "add print beads for the hinges, latches and knobs"). A cabinet hinge is
 * a 'CabinetHinge' row with two pieces, body and claws, and a latch a 'CabinetLatch' row with two, the side clip and the
 * door clip; each prints in a pose of its own (HARDWARE_PLATE_JOBS, the release STLs' layout). The pieces do not grow
 * along one axis: the body and the side clip stand on their mounting plate, so the left hand's grows along -X and the
 * right hand's along +X, while the claws and the door clip grow along +Z. One shared material per type could carry none
 * of those, so each piece draws a material NAMED FOR ITS NODE ('CabinetHinge_Body_L'), whose pose is that piece's own
 * (PIECE_PLATE_ROT, read in plateRotForType): it then wears the build plate's finish on its bed face, layer lines along
 * its axis, and its baked print beads (parts/skin). Until then all eight drew plain.
 *
 * ⚠ ONLY THE MATERIAL. typeByNode, the parts list, the palette, the per-unit colours, the per-part plate finishes and
 * the Colors regions all keep the row's 'Faceplate', 'Handle', 'CabinetHinge' or 'CabinetLatch'; paletteKeyOf maps a
 * material key back to the palette's key, and every colour or finish read of a material key goes through it.
 */
const KNOB_NODES = new Set(Object.values(CABINET.knobs).map((k) => k.node));
/* each hinge and latch piece's plate rotation, by node, from the one table the plate view draws (HARDWARE_PLATE_JOBS), so
   the stage's layer lines and the part page's print view cannot disagree about a piece */
const PIECE_PLATE_ROT = Object.freeze(Object.fromEntries(
  Object.values(HARDWARE_PLATE_JOBS).flatMap((job) => Object.entries(job).map(([node, p]) => [node, p.rot]))));
export function materialTypeOf(type, node) {
  if (type === 'Faceplate' && doorPoseKey(node)) return 'Door';
  if (type === 'Handle' && KNOB_NODES.has(node)) return 'Knob';
  if ((type === 'CabinetHinge' || type === 'CabinetLatch') && Object.hasOwn(PIECE_PLATE_ROT, node)) return node;
  return type;
}

/** The palette key a material key is coloured by: 'Door' -> 'Faceplate', 'Door:FACE' -> 'Faceplate:FACE', 'Knob' ->
    'Handle', 'Knob:FACE' -> 'Handle:FACE', a hinge or latch piece's ('CabinetHinge_Claws_R') -> its row's
    ('CabinetHinge'), else itself. */
export function paletteKeyOf(key) {
  const s = String(key);
  if (s === 'Door' || s.startsWith('Door:')) return 'Faceplate' + s.slice(4);
  if (s === 'Knob' || s.startsWith('Knob:')) return 'Handle' + s.slice(4);
  const i = s.indexOf(':'), head = i < 0 ? s : s.slice(0, i);
  if (Object.hasOwn(PIECE_PLATE_ROT, head)) return head.split('_')[0] + s.slice(head.length);
  return s;
}

/* THE KEY A PALETTE KEY FOLLOWS WHILE IT HAS NO PICK OF ITS OWN. A zone follows its part's body ('Faceplate:FACE' ->
   'Faceplate'). A cabinet's hinges and door latches are rows of their own, 'CabinetHinge' and 'CabinetLatch', so a
   visitor can colour them apart from the QuickLocks (Joey 2026-11-23: "because they are more visible, especially the
   hinges are always visible and the closure hardware are only visible once opened"); until they do, both follow the
   QuickLocks, so every palette, preset and look that never named them paints them as it did when they were QuickLock
   rows. No identification colour of their own either: the guide shows them in the QuickLock's. Null: follows nothing. */
export const PALETTE_PARENT = { CabinetHinge: 'QuickLock', CabinetLatch: 'QuickLock',
  // a glass top's printed frame is a cover and a drawer's insert is drawer plastic (2026-11-25): each follows that
  // part until it is picked apart, and the guide shows it in that part's colour
  CoverGlass: 'CoverL', Insert: 'Drawer' };
export function paletteParentOf(key) {
  const s = String(key), i = s.indexOf(':');
  return i > 0 ? s.slice(0, i) : (Object.hasOwn(PALETTE_PARENT, s) ? PALETTE_PARENT[s] : null);
}

/**
 * The plate pose for a part TYPE — an [x,y,z] Euler triple in degrees, a per-node map of them for
 * a chiral pair, or null when this type has no confirmed pose.
 *
 * ⚠ EXTRACTED FROM `platePoseFor` SO THERE IS ONE AUTHOR OF THE TYPE MAPPING. The plate preview
 * asks per PART and the renderer asks per MATERIAL, and a material is keyed by type; two copies of
 * this switch would drift the day a family is added, and the symptom would be layer lines running
 * the wrong way on one screen and the right way on the other.
 */
export function plateRotForType(type, faceStyle, handleStyle, doorStyle) {
  if (HW_BY_TYPE[type]) return HW_BY_TYPE[type].plateRot;
  if (Object.hasOwn(PIECE_PLATE_ROT, type)) return PIECE_PLATE_ROT[type];   // a hinge or latch piece's own material (materialTypeOf)
  const k = type === 'Case' ? 'case'
    : type === 'Drawer' ? 'drawer'
    : type === 'Faceplate' ? 'faceplate:' + faceStyle
    : type === 'Door' ? 'door:' + doorStyle
    : type === 'Handle' ? 'handle:' + handleStyle
    : type === 'Knob' ? 'knob'
    : type === 'CoverU' ? 'coverUpper'
    : type === 'CoverL' ? 'coverLower'
    : type === 'FootrailU' ? 'footrailUpper'
    : type === 'FootrailL' ? 'footrailLower'
    : type === 'Rail' ? 'rail'
    : type === 'CaseExtender' ? 'caseExtender'
    : type === 'ShelfInsert' ? 'shelfInsert'
    : type === 'ShelfLip' ? 'shelfLip'
    : type === 'Insert' ? 'insert'
    : type === 'CoverGlass' ? 'coverGlass'
    : type === 'BackCover' ? 'backCover'
    : type === 'Bracket' ? 'bracket'
    : type === 'Accent' ? 'accent'
    : type === 'Label' ? 'label:' + faceStyle
    : type === 'SideCover' ? 'sideCover'
    : null;
  return k != null && k in PLATE_POSE ? PLATE_POSE[k] : null;
}

/**
 * The direction the part GREW, in its own authored coordinates — what a layer-line renderer needs.
 *
 * The plate pose R takes authored coordinates onto the plate, and the plate's up is +Y there. The
 * axis we want is the direction that MAPS to plate-up, which is R⁻¹·(0,1,0); for a rotation the
 * inverse is the transpose, so it is the SECOND ROW of R. Written out below rather than built with
 * a matrix because this module has no dependencies and their node tests rely on that.
 *
 * ⚠ THE ROW EXPANSION IS three's 'XYZ' EULER CONVENTION AND NOTHING ELSE. It is retyped here, so
 * the Filament Material Lab (retired 2026-11-01) gated it against three's own Matrix4/Euler over every pose in this
 * table plus a deterministic sweep of arbitrary triples — an agreement test, because a
 * hand-expanded rotation matrix is exactly the kind of thing that is wrong in one quadrant and
 * right everywhere anyone looked.
 *
 * ⚠ EXPORTED ONLY SO THAT GATE CAN REACH IT. Every pose this repo shipped until 2026-10-17 was a
 * rotation about X alone, so the Y and Z terms below were exercised by no shipped data; a gate that
 * could only go through buildAxisForType would have to restate the expansion to sweep them, and
 * would then be comparing two copies of the same guess. The side cover's pose turns about Z (its
 * face is authored toward -X), so the Z terms now carry one shipped answer, [1, 0, 0], which
 * test/side-covers.test.mjs checks against the part's own thickness. Nothing here calls it directly.
 */
export function buildAxisFromEuler(rot) {
  if (!Array.isArray(rot)) return null;
  const [rx = 0, ry = 0, rz = 0] = rot.map(d => (d * Math.PI) / 180);
  const c1 = Math.cos(rx), s1 = Math.sin(rx);
  const c2 = Math.cos(ry), s2 = Math.sin(ry);
  const c3 = Math.cos(rz), s3 = Math.sin(rz);
  const snap = n => (Math.abs(n) < 1e-12 ? 0 : Math.round(n * 1e12) / 1e12);
  return [
    snap(c1 * s3 + c3 * s1 * s2),
    snap(c1 * c3 - s1 * s2 * s3),
    snap(-c2 * s1),
  ];
}

/**
 * The build axis for a TYPE, or null when this type does not have exactly one.
 *
 * ⚠ NULL IS A REAL ANSWER AND TWO DIFFERENT FACTS PRODUCE IT.
 *
 *   no confirmed pose   the type is not in the table — the same fail-closed answer platePoseFor
 *                       gives, so a new family renders plain until its own words arrive.
 *   a CHIRAL PAIR       QuickLock-L and QuickLock-R are mirror twins posed Rz(+90) and Rz(−90),
 *                       so they grow along OPPOSITE axes, [1,0,0] and [−1,0,0] — and they share
 *                       one material, because materials here are keyed by type. There is no single
 *                       axis to give that material. Detected by comparing the derived axes rather
 *                       than by naming QuickLock, so the next chiral family fails closed too.
 *
 * The FAMILY arguments matter to one type each: `faceStyle` to a Faceplate (Classic, ClassicPro and
 * EdgeLabel print back-down, Essential and Chevron face-down), `handleStyle` to a Handle (handlePoseKey:
 * only 'deco' and 'blockbar_b' have a confirmed pose), `doorStyle` to a Door (doorPoseKey: 'essential' and
 * 'chevron', both face-down). 'Door' is a material type, not a BOM type - see materialTypeOf.
 */
export function buildAxisForType(type, faceStyle, handleStyle, doorStyle) {
  const rot = plateRotForType(type, faceStyle, handleStyle, doorStyle);
  if (rot == null) return null;
  const poses = Array.isArray(rot) ? [rot] : Object.values(rot);
  if (!poses.length) return null;
  const axes = poses.map(buildAxisFromEuler);
  if (axes.some(a => a === null)) return null;
  const first = axes[0];
  for (const a of axes) {
    if (a[0] !== first[0] || a[1] !== first[1] || a[2] !== first[2]) return null;
  }
  return first;
}

function platePoseFor(probe) {
  // hardware poses live on the entry ([] = as authored); the probe already found it, and
  // plateRotForType would find the same one by type.
  if (probe.hw) return probe.hw.plateRot;
  // a set of pieces brings its own print job, each piece posed and placed (HARDWARE_PLATE_JOBS)
  if (probe.pick.plate) return probe.pick.plate;
  // the handle's style matters as much as the faceplate family does: only Deco and BlockBar B have
  // a confirmed print pose, so the seven other handle pages ship turntable-only and fail closed on
  // ?plate= - and without this argument even Deco would, which is what it did until handles
  // had product pages to reach it.
  // and a cabinet door, billed as a 'Faceplate' row, prints in its own pose, not the faceplate family's: its material
  // type is 'Door' (materialTypeOf, from the picked node), filed by the build's door style
  // a pick that names its node is posed by THAT node: a cabinet knob is a 'Handle' row probed in the 'deco' or
  // 'blockbar' handle style, and the build's style would hand the Deco knob the Deco handle's pose; handlePoseKey of
  // a knob is null, and the knob is posed by its 'Knob' material type instead (PLATE_POSE 'knob')
  const handleKey = probe.pick.node ? handlePoseKey(probe.pick.node)
    : handlePoseKey(probe.build.handleVariant) || probe.build.handleStyle;
  return plateRotForType(materialTypeOf(probe.pick.type, probe.pick.node), probe.build.faceStyle,
    handleKey, probe.build.doorStyle);
}

export function resolvePartPreview(slug, opts = {}) {
  const probe = previewProbe(slug);
  if (probe.fail) return { fail: probe.fail };
  const platePose = platePoseFor(probe);
  if (opts.plate && !platePose)
    return { fail: { reason: 'unsupported', message: "This part doesn't have a confirmed print orientation yet." } };
  const gen = generateManifest(probe.build);
  // the generator is the validator: per-collection size caps, illegal sizes and
  // library gaps all surface here with their real user-facing messages
  if (!gen.manifest)
    return { fail: { reason: 'unsupported', message: gen.errors.join(' · ') } };
  if (probe.hw) {
    const hw = probe.hw;
    // exact node-set membership, both directions: every expected node has a
    // BOM row, and NO OTHER row of the type exists — never pick by row order
    const rows = hw.nodes.map(n => gen.manifest.parts.find(p => p.node === n));
    if (rows.some(r => !r))
      return { fail: { reason: 'unsupported', message: 'Hardware row missing from the probe BOM.' } };
    const typeNodes = gen.manifest.parts.filter(p => p.type === hw.type).map(p => p.node).sort().join('|');
    if (typeNodes !== [...hw.nodes].sort().join('|'))
      return { fail: { reason: 'unsupported', message: `Hardware set membership was ambiguous (${typeNodes}).` } };
    const L = gen.manifest.collection;
    // a pair sits at the STL's own body spacing, centered — instances are
    // SYNTHESIZED from the rows (a probe places 2-6 physical copies; insertion
    // order must never pick the canonical one)
    const off = hw.nodes.length === 2 ? [-hw.dx / 2, hw.dx / 2] : [0];
    return {
      part: { node: hw.nodes[0], label: hw.label, type: hw.type,
              platePreview: !!platePose,
              ...(hw.nodes.length > 1 ? { set: hw.nodes } : {}) },
      manifest: {
        title: hw.label,
        collection: L,
        generated: true,
        preview: true,
        mount: 'tabletop',
        pitch: { x: PITCH_X, y: 56 },
        colors: previewColors(L),
        parts: rows.map(r => ({ ...r, qty: 1 })),
        ...(opts.plate ? { platePose: true } : {}),
        instances: hw.nodes.map((n, i) => {
          // plateRot is one array for the whole job, or per-node for chiral sets
          const r = Array.isArray(platePose) ? platePose : platePose[n];
          // on the plate, anchors shift so rotated BODY centers sit dx apart
          const x = off[i] - (opts.plate && hw.plateCenterOff ? hw.plateCenterOff[n] || 0 : 0);
          return { id: 'p' + i, node: n, pos: [x, 0, 0],
            ...(opts.plate && r && r.length ? { rot: r } : {}) };
        }),
        stages: {},
        steps: [{ title: hw.label, note: '', camera: { t: 32, p: 64, r: 600, target: [0, 0, 0] },
                  phases: [{ enter: hw.nodes.map((n, i) => ({ id: 'p' + i, from: [0, 0, 0] })) }] }],
      },
    };
  }
  const rows = gen.manifest.parts.filter(p => p.type === probe.pick.type &&
    (!probe.pick.node || p.node === probe.pick.node) &&
    (!probe.pick.suffix || p.node.endsWith(probe.pick.suffix)) &&
    (!probe.pick.prefix || p.node.startsWith(probe.pick.prefix)));
  // fail CLOSED on anything but exactly one match — never guess which physical
  // part a permanent product page means
  if (rows.length !== 1)
    return { fail: { reason: 'unsupported', message: `Part lookup was ambiguous (${rows.length} matches).` } };
  const row = rows[0];
  const primary = gen.manifest.instances.find(i => i.node === row.node);
  if (!primary)
    return { fail: { reason: 'unsupported', message: 'Part has no placed instance in the probe build.' } };
  // Extras families (EdgeLabel / Classic Pro) preview DRESSED — accent panel +
  // label in their windows — because that is the product as sold (both ship in
  // the series download) and the site's posters render them dressed; a bare
  // plate shows an open label window and reads as a regression at the
  // poster→3D swap. The offsets are PLATE-relative (product geometry, not
  // installation context), and the accent keeps its generator-minted
  // corrective rot (the GLB exports upside down).
  const typeOf = Object.fromEntries(gen.manifest.parts.map(p => [p.node, p.type]));
  // the PLATE view shows only the primary print body: extras (accent/label)
  // have no confirmed individual print poses or plate arrangement yet
  const extras = row.type === 'Faceplate' && !opts.plate
    ? gen.manifest.instances.filter(i => i.rides === primary.rides &&
        (typeOf[i.node] === 'Accent' || typeOf[i.node] === 'Label'))
    : [];
  /* A HANDLE previews MOUNTED on the Essential 1W-1H plate it was probed against: a 75 mm bar
     alone on a transparent stage reads as nothing, which is what the site's old handle
     thumbnails looked like. That is a DIFFERENT claim from the dressed faceplate above and is
     reported under its own key: the plate is CONTEXT, it is NOT in the handle's download, and
     nothing else is carried over - the two M3 screws that fasten it are purchased hardware and
     would be hidden behind the plate anyway. The handle wears the poster orange against the
     plate's dark poster hue (previewColors), so the subject reads with no caption; `context`
     is there for the site to caption it anyway. */
  /* A cabinet KNOB (2026-11-24) rides its door rather than sharing a rider with a plate, and the door is its
     'Faceplate' row, so the knob is mounted on the door it rides by the same rule. A drawer handle rides its drawer,
     which is no faceplate, so this adds nothing to a handle page. */
  const context = row.type === 'Handle' && !opts.plate
    ? gen.manifest.instances.filter(i => typeOf[i.node] === 'Faceplate' &&
        (i.rides === primary.rides || (primary.rides && i.id === primary.rides)))
    : [];
  /* A PRODUCT OF SEVERAL MODELS (2026-11-24): a cabinet hinge is its body and the claws billed on it (one row, one
     print), a door latch its side clip and door clip (two rows, one product). `pick.with` names the other models, and
     the pick fails closed unless the whole product, and only it, is there: the primary and each named model placed
     exactly once, a model with no row of its own billed on the primary, and every row of the pick's type the primary
     or a named model. They keep their build offsets from the primary - the product as installed. A third claim beside
     `extras` and `context`: these ARE the product. On the plate they need a print arrangement of their own (the hinge
     prints with its claws laid flat beside the body, not as installed): `pick.plate` gives every piece its pose and its
     place in the release STL (HARDWARE_PLATE_JOBS), and a set without one fails closed there, even if a pose for its
     type is added later. */
  const assembled = [];
  if (probe.pick.with) {
    const placed = (n) => gen.manifest.instances.filter(i => i.node === n);
    const refuse = (message) => ({ fail: { reason: 'unsupported', message } });
    if (opts.plate && !probe.pick.plate) return refuse("This part's pieces don't have a confirmed print arrangement yet.");
    if (probe.pick.plate && Object.keys(probe.pick.plate).sort().join('|') !== [row.node, ...probe.pick.with].sort().join('|'))
      return refuse('Part set print job does not name exactly its pieces.');
    if (placed(row.node).length !== 1) return refuse(`Part set lookup was ambiguous (${placed(row.node).length} ${row.node}).`);
    for (const n of probe.pick.with) {
      const xs = placed(n);
      if (xs.length !== 1) return refuse(`Part set lookup was ambiguous (${xs.length} ${n}).`);
      const ownRow = gen.manifest.parts.some(p => p.node === n && p.type === row.type);
      if (!ownRow && xs[0].billedOn !== primary.id) return refuse(`Part set member ${n} is not billed on ${row.node}.`);
      assembled.push(xs[0]);
    }
    const strays = gen.manifest.parts.filter(p => p.type === row.type && p.node !== row.node && !probe.pick.with.includes(p.node));
    if (strays.length) return refuse(`Part set membership was ambiguous (${strays.map(p => p.node).join('|')}).`);
  }
  // one list for the geometry - only one of the three is ever non-empty - three keys for the claim
  const withPart = [...extras, ...context, ...assembled];
  const rowOf = (n) => gen.manifest.parts.find(p => p.node === n);
  // a set is named for the product, not for its primary's row ('Door Latch (R)', not '... - side clip')
  const label = probe.pick.label || row.label;
  const job = opts.plate && probe.pick.with ? probe.pick.plate : null;   // checked above: names exactly the set's pieces
  const L = gen.manifest.collection;
  /* MOUNTED CONTEXT READS AS CONTEXT: only the subject wears the poster orange. A faceplate's zones are orange in the
     poster palette (its face and grip are the subject on its own page), and a cabinet door carries a FACE zone where
     the Essential faceplate under a handle carries none (GLBs 2026-11-24: Door_Essential_1W-1H has BODY and FACE
     materials, Faceplate_Essential_1W-1H none), so a knob's door wore an orange face behind an orange knob. Under
     context, the zones take the body's dark hue; a zoneless faceplate looks as it did. */
  const colors = previewColors(L);
  if (context.length)
    for (const k of Object.keys(colors)) if (k.startsWith('Faceplate:')) colors[k] = colors.Faceplate;
  return {
    part: { node: row.node, label, type: row.type,
            platePreview: !!platePose && (!probe.pick.with || !!probe.pick.plate),
            ...(extras.length ? { extras: extras.map(x => x.node) } : {}),
            ...(context.length ? { context: context.map(x => x.node) } : {}),
            ...(assembled.length ? { assembled: assembled.map(x => x.node) } : {}) },
    manifest: {
      title: label,
      collection: L,
      generated: true,
      preview: true,
      // 'tabletop' regardless of the probe's mount: the preview stage is a clean
      // float and must not trigger main.js's wall/under-table backdrop machinery
      mount: 'tabletop',
      pitch: { x: PITCH_X, y: 56 },
      colors,
      // one row per node that has one: a hinge's claws are billed on its body and add none
      parts: [{ ...row, qty: 1 }, ...withPart.filter(x => rowOf(x.node)).map(x => ({ ...rowOf(x.node), qty: 1 }))],
      // canonical pose: the primary sits identity at the origin (parts are
      // bottom-anchored, X/Z-centered). Assembly context — pos, stage, rides,
      // owner, yaw — is deliberately NOT inherited; every previewable family's
      // canonical pose is its GLB pose. Extras keep their PLATE-relative
      // offsets (+ any corrective rot) — that is product geometry. A plate
      // boot instead applies the confirmed PRINT pose to the bare primary;
      // main.js seats the rotated part on the plate (bbox lift + recenter).
      ...(opts.plate ? { platePose: true } : {}),
      // a MOUNTED preview frames its subject, not the pair - see fitPartCamera. Only set where
      // there IS context to be out-framed by; a dressed faceplate's extras sit inside the plate's
      // own bounds, so naming a focus there would change nothing and claim something.
      ...(context.length ? { previewFocus: 'p0' } : {}),
      // a set's print job places every piece where its release STL has it; otherwise the primary sits at the origin and
      // its companions keep their build offsets from it
      instances: [
        { id: 'p0', node: row.node, pos: job ? job[row.node].pos : [0, 0, 0],
          ...(job ? { rot: job[row.node].rot } : opts.plate && platePose.length ? { rot: platePose } : {}) },
        ...withPart.map((x, n) => ({ id: 'p' + (n + 1), node: x.node,
          pos: job ? job[x.node].pos : [x.pos[0] - primary.pos[0], x.pos[1] - primary.pos[1], x.pos[2] - primary.pos[2]],
          ...(job ? { rot: job[x.node].rot } : x.rot ? { rot: x.rot } : {}),
          // a model with no row is typed by its instance, as in a build (main.js reads inst.type)
          ...(!rowOf(x.node) && x.type ? { type: x.type } : {}) })),
      ],
      stages: {},
      steps: [{ title: row.label, note: '', camera: { t: 32, p: 64, r: 600, target: [0, 0, 0] },
                phases: [{ enter: [{ id: 'p0', from: [0, 0, 0] },
                                   ...withPart.map((x, n) => ({ id: 'p' + (n + 1), from: [0, 0, 0] }))] }] }],
    },
  };
}
