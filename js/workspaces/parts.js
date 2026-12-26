/* The Parts workspace - phase 2. The viewer's checklist and the planner's parts list become one list, with the
 * quantities from the planner's own bill of materials ported by copy (js/rules/bom.js, parity-gated against the
 * live planner). Layout per the v4 artboard: a 440 px list panel (header with the counts, availability, the
 * download-site switch and Track my build, the exports row; grouped rows with a colour chip, quantity, name,
 * note, badge and link), the Inspector as "This unit · parts", the Dock with a progress bar and "Start assembly".
 *
 * Progress semantics (Astra, 2026-10-13; one count since 2026-12-12), never conflated with the Assemble player's position:
 * what the plan REQUIRES (qty), what the owner has PRINTED or BOUGHT toward it, and what REMAINS (required - that, never
 * below 0). Until 2026-12-12 a separate HAD count stood beside printed (Joey: "if you 'have' a part isn't that the same as it
 * already being 'printed'?"): nothing read the two apart (every reader added them), so a part already on hand is counted as
 * printed, and a stored `had` is folded into `made` when read (readProgress). Stored per build id, not per part name, so a
 * second build never inherits the first build's ticks (the inventory's known bug).
 */
import { el, makeToast, sizeParts } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { topbar } from '../ui/topbar.js';
import { toolbar } from '../ui/toolbar.js';
import { attachHint, hideHint } from '../ui/hint.js';
import { glyphEl, FACEK, DEFAULT_COLORS } from '../ui/glyph.js';
import { computeBom, bomRows } from '../rules/bom.js';
import { filamentUse, RECOMMEND_ANOTHER_AT } from '../rules/filament-use.js';
import { layoutRules } from '../rules/layout.js';
import { isPhone, phoneChrome } from '../ui/phone.js';
import { partName, noteText, buildName } from '../ui/names.js';   // shown names: "Case 185 · 2W-1H", the rows keep their GEN2 keys
import { assetUrl } from '../config.js';
import { startCoach, coachSeen } from '../ui/coach.js';   // the first-visit tips (the Build tab's module; stamped in pages.yml)
import { createPicker } from './color-picker.js';   // the Colors tab's filament picker, opened here by a part's Change color (stamped in pages.yml)
import { ZONE_LABEL, isPaid, disclosureFor, short, buyFilament, regionWords } from './colors.js';   // the Colors tab's words for a zone, a filament and a paid link's disclosure, and its click event
// the parts drawer (M3, 2026-11-05): a row of its own with the download, through ctx.partsDrawer (app.js loads it only with the flag, 2026-11-08)
import { unitName } from '../rules/schema.js';
import { entryStore, STORE_PICKED_KEY } from '../entry.js';   // the listing a visit came from (2026-12-17); stamped in pages.yml
/* the filament flow (Joey, 2026-12-07; on for everyone 2026-12-08): its modules (parts-flow.js, flow-list.js,
   rules/filament-flow.js) load with dynamic imports below when the Parts tab mounts, not at boot (the merge review, Sol
   01a256dd: parts.js is in app.js's static graph, so static imports cost every visitor ~26 KB gzip up front) */

// eslint-disable-next-line no-undef
const G = typeof GEN2 !== 'undefined' ? GEN2 : null;
// eslint-disable-next-line no-undef
const LINKS = typeof partLinks === 'function' ? partLinks : null;
// eslint-disable-next-line no-undef
const BUY = typeof HARDWARE_BUY !== 'undefined' ? HARDWARE_BUY : {};
/* MakerWorld is hidden for now (Joey, 2026-10-18: "lets just hide makerworld and cults for now until eventually i upload
   more models there"): few parts have a page there, and choosing it turned most rows into a site search. The catalog
   (js/catalog/data.js) still carries it; this list neither offers nor links it, and a saved choice of it reads as
   Printables (readStore).
   Cults 3D is offered again (Joey, 2026-11-27: "we should have another session start adding the cults links to the
   planner and catalog"). The catalog gives Cults no search builder, so a row's links carry a Cults entry only when the
   part has a real Cults page; a row without one shows the first store in this order that has the part (rowLink),
   named for the store it opens. */
const STORES = [['printables', 'Printables'], ['thangs', 'Thangs'], ['cults', 'Cults 3D']];
const SHOWN = new Set(STORES.map(([id]) => id));
/* the link a part row shows: its page on the chosen download site, else the first shown store that has the part (a Cults
   choice on a part with no Cults page). The label names the store either way (storeLink), so a fallback is never a
   surprise. Exported for the tests. */
export function rowLink(links, site) {
  const stores = links?.stores || [];
  return stores.find((s) => s.id === site) || STORES.map(([id]) => stores.find((s) => s.id === id)).find(Boolean) || null;
}
/* the hover hint on Track my build (js/ui/hint.js): a bubble beside the panel with a clip of the counters in use,
   img/hints/parts-track.mp4 from tools/hint-clips.mjs (Joey 2026-10-23). The button's own title is the touch screen's answer. */
const TRACK_HINT = { title: 'Track my build', text: 'A Printed counter on every row (Bought for hardware) and a progress bar in the dock. The counts stay with this build in this browser.', video: 'img/hints/parts-track.mp4' };
const STORE_KEY = 'gen2-link-store';   // the planner's own preference key, same ids
const VIEWER_STORE_KEY = 'gen2-store';   // the viewer's own key (main.js STORE_STORE_KEY), same ids; a listing's ?from= seeds it
const INSIDE = { 59: 45, 115: 101, 165: 151, 185: 171, 240: 226, 270: 256 };
const CLUB = { edgelabel: 1, classicpro: 1, chevron: 1 };

/* the store the list links to, in the viewer's own order (main.js storePref): the listing the visitor came from this visit
   (below), else a saved choice, else Printables. Of the saved choices the planner's own (the switch above the list writes
   STORE_KEY) wins, a hidden store included, which reads as Printables. With none saved, the viewer's `gen2-store` counts, then the address's `?from=`:
   main.js seeds its preference from `?from=` in memory only and writes `gen2-store` on a pick or a relay, neither of which
   happens on arrival, so without reading the address here a visitor from Thangs got Printables links. */
/* A MARKETPLACE LINK WINS FOR THAT VISIT (2026-12-17): a visitor who arrives from a store's listing (entry.js entryStore:
   ?from=, ?utm_source=, the old address's ?ref=, the referrer) gets that store's links even over a saved choice, until they
   pick a store in this tab (the switch below and main.js setStorePref set STORE_PICKED_KEY in sessionStorage). Joey's
   phone, 2026-12-17: a Thangs listing's ?utm_source=thangs opened the list on Printables. A hidden store's listing
   (MakerWorld) falls through to the saved choice. The saved keys are not written on arrival, so the next untagged visit
   opens on the visitor's own choice again. */
function pickedOver(entry) {
  try { return sessionStorage.getItem(STORE_PICKED_KEY) === entry; } catch { return false; }
}
function arrivedFrom() {
  try { return entryStore(location.search, typeof document !== 'undefined' ? document.referrer : ''); } catch { return null; }
}
export function readStore() {
  const entry = arrivedFrom();
  if (entry && SHOWN.has(entry) && !pickedOver(entry)) return entry;
  try {
    const own = localStorage.getItem(STORE_KEY);
    if (own !== null) return SHOWN.has(own) ? own : 'printables';
    const viewer = localStorage.getItem(VIEWER_STORE_KEY);
    if (SHOWN.has(viewer)) return viewer;
    const from = (new URLSearchParams(location.search).get('from') || '').toLowerCase();
    return SHOWN.has(from) ? from : 'printables';
  } catch { return 'printables'; }
}

/* the Assemble part colours, by name (the artboard's chipFor; the regex order matters) */
export function chipFor(name) {
  // the planner's names carry a "GEN2 <length>" prefix, so match anywhere; the order matters (a stopper is not a drawer)
  if (/Stopper/.test(name)) return '#E040A0';
  if (/Side Cover/.test(name)) return '#c2185b';   // Assemble's own hue for the part (generate.js SIDE_COVER_COLOR)
  if (/QuickLock/.test(name)) return '#14B8A6';
  if (/Cabinet Hinge|Door Latch/.test(name)) return '#14B8A6';   // Assemble draws them in the QuickLock's hue (generate.js PALETTE_PARENT)
  if (/Magnet Clip/.test(name)) return '#8B5CF6';
  if (/Cover Upper/.test(name)) return '#7CC25A';
  if (/Cover Lower|Glass Top Cover/.test(name)) return '#2E9E4F';   // the glass top's frame wears the Cover Lower's hue (generate.js PALETTE_PARENT)
  if (/K-cup Insert/.test(name)) return '#2F4A9E';                   // a drawer insert the drawer's
  if (/Foot ?rail/i.test(name)) return '#3B82F6';
  if (/Faceplate|Back Cover/.test(name)) return '#F28C28';
  if (/Handle/.test(name)) return '#2BB3A3';
  if (/Drawer/.test(name)) return '#2F4A9E';
  if (/Case/.test(name)) return '#E9E9EC';
  if (/Foot|Rail|Bracket|Wall Mount/i.test(name)) return '#A855F7';
  return '#9CA3AF';
}

/* the stage's part TYPE of a row (main.js typeByNode's names, generate.js's `add` calls), so a row can ask the palette what it
   prints in. The names are the planner's BOM names (data.js partNames and bom.js's hardware rows); the order matters as in
   chipFor (a stopper is not a drawer, a back cover is not a faceplate). Bought hardware and a row the stage does not model
   answer null, and keep the identification chip. */
export function typeOf(name) {
  if (/Stopper/.test(name)) return 'Stopper';
  if (/Side Cover/.test(name)) return 'SideCover';
  if (/QuickLock/.test(name)) return 'QuickLock';
  if (/Cabinet Hinge/.test(name)) return 'CabinetHinge';   // chosen apart from the QuickLocks since 2026-11-23 (generate.js PALETTE_PARENT)
  if (/Door Latch/.test(name)) return 'CabinetLatch';
  if (/Magnet Clip/.test(name)) return 'MagnetClip';
  if (/Push-Click/.test(name)) return 'PushClick';   // the printed set; the bought PR-001 latch says push-to-open, so it never matches
  if (/Cover Upper/.test(name)) return 'CoverU';
  if (/Cover Lower/.test(name)) return 'CoverL';
  if (/Glass Top Cover/.test(name)) return 'CoverGlass';
  if (/K-cup Insert/.test(name)) return 'Insert';   // before the Drawer rule: its page name carries no "Drawer", but keep it explicit
  if (/Foot ?rail Upper/i.test(name)) return 'FootrailU';
  if (/Foot ?rail Lower/i.test(name)) return 'FootrailL';
  if (/Back Cover/.test(name)) return 'BackCover';
  if (/Faceplate/.test(name)) return 'Faceplate';
  /* a cabinet door is colored as a faceplate: its row's type is 'Faceplate' and its picks are the faceplate's (generate.js
     paletteKeyOf). The names had no rule here, so a door read as "No filament picked yet" in the list and stood under the
     "Not picked" spool in the flow (Joey, 2026-12-09: "should be the same as the faceplates"). The hinge and the latch,
     whose names also say Door, are matched above */
  if (/^GEN2 (Essential|Chevron) Door - /.test(name)) return 'Faceplate';
  if (/Handle|Knob\b/.test(name)) return 'Handle';   // a 1H cabinet door's knob is billed and painted as one (generate.js), and read as "No filament picked yet" here
  if (/Drawer/.test(name)) return 'Drawer';
  if (/Case Extender/.test(name)) return 'CaseExtender';
  if (/Case/.test(name)) return 'Case';
  if (/Shelf Insert/.test(name)) return 'ShelfInsert';
  if (/Shelf Lip/.test(name)) return 'ShelfLip';
  if (/^GEN2 Foot\b/.test(name)) return 'Foot';
  if (/Wall Mount/i.test(name)) return 'Bracket';
  if (/Rail/i.test(name)) return 'Rail';
  return null;
}
/* WHAT A ROW PRINTS IN (Joey, 2026-10-18, on the Parts tab after choosing colours: "the parts have the instructions colors
   assigned to them, which is kind of confusing after assigning chosen colors to it"). With the visitor's colours on, the
   list reads the stage's palette API, the Colors tab's one source: keysInBuild for the regions of every type (its body,
   then its zones), filamentsInBuild for the filament each region wears, a unit's own pick included, and the identification
   colour where none is picked. Returns Map type -> [{ key, zone, ownColor, filaments: [{ name, hex, url }], bare: hex | null }],
   or null while the colours are off, when the chip stays the identification colour. `ownColor` marks a zone with a colour
   of its own (the label text), which does not follow its body unpicked (keysInBuild). */
/* A ROW'S OWN FILAMENTS (Joey, 2026-12-09: "What if you make just one cabinet door a different color?"). A type's regions
   name every filament any part of the type wears, so a unit's own pick showed on every row of the type: a red door beside
   a blue faceplate read "Red / Blue" on both rows, and their grams were split between the two spools. The stage says which
   nodes wear each filament under each key (main.js filamentsInBuild `nodes`); this keeps, for the row's node, the
   filaments and the unpicked mark its own parts wear, and drops a region none of them has. A row whose node the stage
   does not name anywhere (no node, an older stage, a name that does not match) keeps the type's regions as they were.
   Two units of the SAME row in two colors still share the row: it names both, the grams split evenly. */
export function regionsForNode(regions, node) {
  if (!regions || !node) return regions;
  let known = false;
  const out = [];
  for (const g of regions) {
    const filaments = g.filaments.filter((f) => { const by = f.nodes && f.nodes[g.key]; if (!by) return true; if (by[node]) known = true; return !!by[node]; });
    const mine = !!(g.bare && g.bareNodes && g.bareNodes[node]);
    if (mine) known = true;
    const bare = g.bare && (!g.bareNodes || mine) ? g.bare : null;
    if (filaments.length || bare) out.push(filaments.length === g.filaments.length && bare === g.bare ? g : { ...g, filaments, bare });
  }
  return known && out.length ? out : regions;
}
export function paletteSnapshot(stage) {
  let on = false; try { on = !!stage.palette?.().on; } catch { on = false; }
  if (!on) return null;
  let keys, fc; try { keys = stage.keysInBuild(); fc = stage.filamentsInBuild(); } catch { return null; }
  const byType = new Map();
  for (const k of keys) {
    if (k.locked) continue;
    const filaments = fc.filaments.filter((f) => f.keys.includes(k.key));
    const bare = fc.unpicked.find((u) => u.key === k.key && !u.stripe);
    if (!byType.has(k.type)) byType.set(k.type, []);
    byType.get(k.type).push({ key: k.key, zone: k.zone, ownColor: !!k.ownColor, follows: k.follows || null, filaments, bare: bare ? bare.hex : null, bareNodes: bare ? bare.nodes || null : null });
  }
  /* a label stripe in one of the six meanings prints in its spool (the label palette, 2026-10-28): a region of its own on the
     Label row, named by the spool's identity (filamentsInBuild), never by a hex. keysInBuild leaves stripes out (they are no
     Colors pick), so they come from the filament list */
  for (const f of fc.filaments) for (const key of f.keys) {
    const z = key.split(':')[1] || '', t = key.split(':')[0];
    if (!/^STRIPE@/.test(z) || !byType.has(t)) continue;
    if (!byType.get(t).some((g) => g.key === key)) byType.get(t).push({ key, zone: z, ownColor: true, filaments: [], bare: null });
    byType.get(t).find((g) => g.key === key).filaments.push(f);
  }
  return byType;
}
/* WHAT ONE UNIT'S PART PRINTS IN (2026-10-19; Astra put "inspector colours" first among what was left: they decide whether
   the chosen look matches the finished build). The list's snapshot pools every unit's picks under a type; the inspector's
   "This unit · parts" rows are one unit's, so each region is resolved for THAT unit the way the stage paints it
   (main.js materialFor / filamentsInBuild): the unit's own pick first (stage.overrideFor: an exact key, else its Body pick
   for a zone the build has not picked), else the build's pick for the key (a zone follows its body unless it has a colour
   of its own), else bare in the identification colour. Returns the snapshot's shape for one type, or null (colours off, or
   a type the stage does not model), so the chip, the words and the swatches are the list's own. */
export function unitRegions(stage, pal, uid, type) {
  const regions = pal && type ? pal.get(type) : null;
  if (!regions || !regions.length) return null;
  let colors = {}; try { colors = stage.palette().colors || {}; } catch { colors = {}; }
  const idHex = (key) => { try { return stage.activeHex(key) || '#b9bcc2'; } catch { return '#b9bcc2'; } };
  // a stripe is the label's, not a unit's pick: the type row lists the build's stripes, a unit's row leaves them out
  return regions.filter((g) => !/^STRIPE@/.test(g.zone)).map((g) => {
    let own = null; try { own = uid != null ? stage.overrideFor(uid, g.key) : null; } catch { own = null; }
    const pick = own || colors[g.key] || (g.zone && !g.ownColor ? colors[type] : null) || (!g.zone && g.follows ? colors[g.follows] : null);   // a cabinet hinge or latch follows the QuickLocks until picked (keysInBuild)
    if (pick && pick.hex) return { key: g.key, zone: g.zone, ownColor: g.ownColor, filaments: [{ name: pick.name || pick.hex, hex: pick.hex, url: pick.url || null }], bare: null };
    return { key: g.key, zone: g.zone, ownColor: g.ownColor, filaments: [], bare: g.bare || idHex(g.key) };
  });
}
/* the regions of a row as words: the body's filament(s), then each zone that wears something else -
   [{ zone: '' | 'face', items: [{ name, url, full }] }]; a region with no pick is "no pick yet". `full` is the catalog label
   (`name` is shortened), which the buy link's event resolves its brand and line from */
const NO_PICK = 'no pick yet';
export function printRegions(regions) {
  const items = (g) => [...g.filaments.map((f) => ({ name: short(f.name), url: f.url || null, full: f.name })), ...(g.bare ? [{ name: NO_PICK, url: null }] : [])];
  const body = regions.find((g) => !g.zone) || regions[0];
  const out = [{ zone: '', items: items(body) }];
  const names = (its) => its.map((i) => i.name).join('/');
  for (const g of regions) if (g !== body && names(items(g)) !== names(out[0].items)) out.push({ zone: ZONE_LABEL(g.zone).toLowerCase(), items: items(g) });
  return out;
}
/* "Black · face Mystery Orange" for the exports and titles; "no filament picked yet" when nothing is */
export function printText(regions) {
  const parts = printRegions(regions);
  if (parts.length === 1 && parts[0].items.every((i) => i.name === NO_PICK)) return 'no filament picked yet';
  return parts.map((p) => (p.zone ? p.zone + ' ' : '') + p.items.map((i) => i.name).join(' / ')).join(' · ');
}
/* the distinct colours a row prints in, body first */
export const swatchesOf = (regions) => [...new Set(regions.flatMap((g) => [...g.filaments.map((f) => f.hex), g.bare].filter(Boolean)))];

/* A ROW'S VARIANT IS PART OF ITS NAME (2026-10-19). The sectional mount parts share one product name across their widths
   - "GEN2 Under Table Rails - 270" with the variant "3W section", "GEN2 Wall Mount Kit - Lite - 185" with "2W section" -
   and until now the list showed the name alone: two rows "Under Table Rails - 270", ×3 and ×1, with no way to tell
   which was which (the old planner wrote "name — variant"). A user's report, 2026-10-19, had the list and the model
   disagreeing on the sections; the list has to SAY the sections before the two can be compared. The variant goes into
   the shown name, the copied text and the CSV, and into the progress key, which the two widths used to share (one row's
   tick counted for the other). A row without a variant keeps the key it had, so stored progress survives; a tick made on
   a width row BEFORE this change is not carried over (Terra 01a154c7): the old key never said which width it was for,
   so there is nothing correct to migrate it to, and the tracking is days old. */
const rowName = (r) => partName(r.name) + (r.variant ? ` · ${r.variant}` : '');
/* the four numbers of one row, from the stored progress */
const rowKey = (r) => `${r.section}|${r.name}${r.variant ? `|${r.variant}` : ''}`;
/* SIDE COVERS ARE RELEASED (v2609, 2026-10-10: Printables and Thangs pages live, one per collection; the site ticket
   TICKET-side-covers-2026-10-10.md carries the ids). Since 2026-10-29 the catalog says so too (`sideCover` left
   GEN2.unreleased in js/catalog/data.js), so the row is released on its own; this override now only supplies the
   exact store pages, which the catalog's LINK_OVERRIDES does not carry (without it a row would link a search). The
   Cults 3D pages went up 2026-11-27 (the vault's uploads ledger, Cults 5317478-5317503); generate.js sideCover mirrors them. */
const SIDE_COVER_PAGES = {
  59: { printables: 'https://www.printables.com/model/1872093-modulith-59-side-covers', thangs: 'https://than.gs/m/1619983', cults: 'https://cults3d.com/en/3d-model/tool/modulith-59-side-covers' },
  115: { printables: 'https://www.printables.com/model/1872105-modulith-115-side-covers', thangs: 'https://than.gs/m/1619981', cults: 'https://cults3d.com/en/3d-model/tool/modulith-115-side-covers' },
  165: { printables: 'https://www.printables.com/model/1872112-modulith-165-side-covers', thangs: 'https://than.gs/m/1619978', cults: 'https://cults3d.com/en/3d-model/tool/modulith-165-side-covers' },
  185: { printables: 'https://www.printables.com/model/1872115-modulith-185-side-covers', thangs: 'https://than.gs/m/1619982', cults: 'https://cults3d.com/en/3d-model/tool/modulith-185-side-covers' },
  240: { printables: 'https://www.printables.com/model/1872120-modulith-240-side-covers', thangs: 'https://than.gs/m/1619980', cults: 'https://cults3d.com/en/3d-model/tool/modulith-240-side-covers' },
  270: { printables: 'https://www.printables.com/model/1872123-modulith-270-side-covers', thangs: 'https://than.gs/m/1619979', cults: 'https://cults3d.com/en/3d-model/tool/modulith-270-side-covers' },
};
function releasedOverride(r, length) {
  const m = /^GEN2 (\d+) Side Cover - /.exec(r.name); if (!m) return r;
  const pages = SIDE_COVER_PAGES[+m[1]] || SIDE_COVER_PAGES[length]; if (!pages) return r;
  const stores = [{ id: 'printables', label: 'Printables', url: pages.printables, exact: true }, { id: 'thangs', label: 'Thangs', url: pages.thangs, exact: true },
    ...(pages.cults ? [{ id: 'cults', label: 'Cults 3D', url: pages.cults, exact: true }] : [])];
  return { ...r, unreleased: false, links: { stores, printables: pages.printables, thangs: pages.thangs } };
}
const remaining = (r, p) => Math.max(0, r.qty - (p?.had || 0) - (p?.made || 0));

/* A ROW'S PICTURE (Joey, 2026-10-27: "why not include BOM thumbnail images for each part, we should have them?"). The
   renders are the parts host's flat img/parts/ set (js/config.js assetUrl), the files the Assemble checklist shows by node
   (generate.js imgFor). The vendored catalog's partImage() is the OLD planner's map - img/parts/185/..., GEN2_..._256p -
   a layout the host does not have, so this maps the BOM's own names onto the host's files instead. Dots drop from a size
   (0.5H -> 05H) as in every render name. A row with no render answers null and keeps an empty frame: the Essential
   faceplate has none (below), and a few render batches have gaps (the img onerror empties the frame). BlockBar and
   Crystal show their A style, the series' own render in the generator. */
/* the button heads, each its own length (Joey, 2026-12-21: the website's button-head pictures, from the hardware library's
   ISO 7380-1 masters): the handles' M3 x 6, the cabinet doors' x 8 and x 10; a door style with no recorded length shows the x 6 */
const HW_THUMB = { 'M3×6mm button head screw': 'ButtonHeadScrew_M3-6.png', 'M3×8mm button head screw': 'ButtonHeadScrew_M3-8.png',
  'M3×10mm button head screw': 'ButtonHeadScrew_M3-10.png', 'M3 button head screw': 'ButtonHeadScrew_M3-6.png',
  'Magnets 10×2mm or 6×2mm': 'Magnets.png', 'Countersunk wood screws (#6/#8)': 'WoodScrew_No6-19mm.png',
  // Push-Click's bought latch (2026-12-19): a studio render of the planner's own model, assembled, in a dark grey, not a photograph
  'PR-001 push-to-open latch': 'PR-001 Latch.png',
  /* THE REST OF WHAT IS BOUGHT (Joey, 2026-12-15: "I notice the hardware is missing images?"): tiles cut from the hardware
     library's masters the site's purchased-hardware cards were cut from (2026-11-25) - ISO 4762 socket caps, the ISO 4032
     nut, the adhesive foot - each screw its own length */
  'M3×6mm socket head screw': 'SocketHeadScrew_M3-6.png', 'M3×12mm socket head screw': 'SocketHeadScrew_M3-12.png',
  'M3 hex nut': 'HexNut_M3.png', 'Adhesive rubber feet': 'AdhesiveFeet.png' };
export function partThumb(name, variant) {
  const d = (s) => s.replace(/\./g, '');
  const file = (() => {
    if (HW_THUMB[name]) return HW_THUMB[name];
    let m;
    if ((m = /^GEN2 (\d+)-(\dW-[\d.]+H) (Decor|Classic|Gridfinity Decor) Drawer$/.exec(name))) return `${m[3]} Drawer ${m[1]}-${d(m[2])}.png`;
    // the chip drawers and their universal chip (2026-11-07), named as generate.js imgFor names them
    if ((m = /^GEN2 (\d+)-(\dW-[\d.]+H) (Classic|Decor) Filament Sample Chip Drawer$/.exec(name))) return `${m[3]} Filament Sample Chip Drawer ${m[1]}-${d(m[2])}.png`;
    // the Classic Open Bin drawers (2026-12-04), named as generate.js imgFor names them
    if ((m = /^GEN2 (\d+)-(\dW-[\d.]+H) Classic Open Bin Drawer$/.exec(name))) return `Classic Open Bin Drawer ${m[1]}-${d(m[2])}.png`;
    if (name === 'GEN2 Filament Sample Chip') return 'Filament Sample Chip.png';
    if (name === 'GEN2 Filament Sample Chip Title Pieces') return 'Filament Sample Chip Title Pieces.png';
    if ((m = /^GEN2 (\d+) Case Extender - (\dW)-1H$/.exec(name))) return `Case Extender ${m[1]}-${m[2]}.png`;
    if ((m = /^GEN2 (\d+) Case - (\dW-[\d.]+H)$/.exec(name))) return `Case ${m[1]}-${d(m[2])}.png`;
    if ((m = /^GEN2 (\d+) Side Cover - ([\d.]+H)$/.exec(name))) return `SideCover_${m[1]}-${d(m[2])}.png`;
    // "Classic Pro" before "Classic", as in partImage: the alternation is leftmost-first
    /* Essential has no per-size render, and its card art (Faceplate-Essential.jpg) is a photograph of a Decor drawer half
       open under a desk: never shipped as a part's render (vault decisions.md, 2026-09-13), so its rows keep the empty frame */
    if ((m = /^GEN2 (EdgeLabel|Classic Pro|Classic|Chevron) Decor Faceplate - (.+)$/.exec(name))) {
      const fam = { EdgeLabel: 'EdgeLabel', 'Classic Pro': 'ClassicPro', Classic: 'ClassicDecor', Chevron: 'Chevron' }[m[1]];
      return `${fam}_${d(m[2])}.png`;
    }
    if ((m = /^GEN2 Decor Faceplate Back Cover - (.+)$/.exec(name))) return `BackCover_${d(m[1])}.png`;
    if ((m = /^GEN2 Decor Handles - (\w+) Series$/.exec(name))) return m[1] === 'Deco' ? 'Handle_Deco.png' : `Handle_${m[1]}_A.png`;
    if ((m = /^GEN2 (\d+) Cover (Upper|Lower) \((C[UL])\) - (\dW)$/.exec(name))) return `${m[3]}-${m[1]}-${m[4]}.png`;
    if ((m = /^GEN2 (\d+) Foot Rail (Upper|Lower) \((FR-[UL])\) - (\dW)$/.exec(name))) return `${m[3]}_${m[1]}-${m[4]}.png`;
    if ((m = /^GEN2 (\d+) Shelf Insert - (\dW)$/.exec(name))) return `ShelfInsert_${m[1]}-${m[2]}.png`;
    if ((m = /^GEN2 Shelf Lip - (\dW)$/.exec(name))) return `ShelfLip_${m[1]}.png`;
    /* cabinet doors and door hardware (2026-11-20), named as generate.js imgFor names them. A latch row is a SET, the side
       clip and the door clip; a left-hinged door's hinge is marked L and its latch clips R (data.js partNames) */
    if ((m = /^GEN2 (Essential|Chevron) Door - (\dW-\dH)( - Right-Hinged)?$/.exec(name))) return `Door_${m[1]}_${m[2]}${m[3] ? '_RH' : ''}.png`;
    if ((m = /^GEN2 Cabinet Hinge \(1H\) - (Left|Right)-Hinged Door$/.exec(name))) return `CabinetHinge_${m[1] === 'Left' ? 'L' : 'R'}.png`;
    if ((m = /^GEN2 Door Latch \(1H\) - (Left|Right)-Hinged Door$/.exec(name))) return `CabinetLatch_Set_${m[1] === 'Left' ? 'R' : 'L'}.png`;
    if ((m = /^GEN2 (Deco|BlockBar) Knob$/.exec(name))) return `Knob_${m[1]}.png`;
    const w = /^(\dW) section$/.exec(variant || '');
    if ((m = /^GEN2 Under Table Rails - (\d+)$/.exec(name)) && w) return `Rails ${m[1]}-${w[1]}.png`;
    if (/^GEN2 Wall Mount Kit - Lite - \d+$/.test(name) && w) return `WallMount_Lite_${w[1]}.png`;
    return { 'GEN2 QuickLock - Left': 'QuickLock.png', 'GEN2 QuickLock - Right': 'QuickLock-R.png', 'GEN2 Magnet Clip': 'Magnet Clip.png',
      'GEN2 Drawer Stopper - Left': 'Drawer Stopper.png', 'GEN2 Drawer Stopper - Right': 'Drawer Stopper.png', 'GEN2 Foot (TPU)': 'TPU Foot.png',
      'GEN2 Push-Click Hardware': 'Push-Click Hardware.png' }[name] || null;   // the printed set: retainer, carrier, folded striker (2026-12-19)
  })();
  return file ? `img/parts/${file}` : null;
}
/* the frame beside the chip: the render when there is one, else empty, so every row's name starts at the same place */
function thumbEl(r) {
  const p = partThumb(r.name, r.variant);
  const box = el('span.thumb' + (p ? '' : '.none'));
  if (p) box.appendChild(el('img', { src: assetUrl(p), alt: '', loading: 'lazy', decoding: 'async', onerror() { this.remove(); box.classList.add('none'); } }));
  return box;
}

export function mountParts(stage, ctx) {
  const ac = new AbortController();
  const signal = ac.signal;
  /* the record this list bills: the store's (M3, 2026-11-05), not the stage's copy, which only follows a rebuild of the
     scene - a drawer made a parts drawer rebuilds nothing (its body is generated), so the stage's copy did not know it
     (app.js badges count the record for the same reason); the plain viewer, with no store, keeps the stage's build */
  let build = ctx.store && typeof ctx.store.serialize === 'function' ? ctx.store.serialize() : stage.build;
  const length = Number(build?.length || 185);
  // progress is per BUILD: the kit this page opened with (kept in the address through every edit), else the record's own id
  const buildId = ctx.kitId || stage.manifest?.id || build?.buildId || 'build';
  const PROGRESS_KEY = `gen2-parts-progress:${buildId}`;
  const st = { site: readStore(), tracking: false, progress: readProgress(), sel: null, wide: false, filter: { colors: new Set(), types: new Set() } };
  let flowView = null;   // the filament flow, mounted below (off with ?partsflow=0)
  /* THE FILAMENT FLOW's inputs, shared by the 3D pane (desktop) and the Flow list (phone): the list's own rows and palette, so
     its figures are the Filament lines' (js/rules/filament-flow.js) */
  /* on for everyone since 2026-12-08 (Joey: "turn it on for everyone"); ?partsflow=0 turns it off, to compare or to pull it */
  const FLOW_ON = new URLSearchParams(location.search).get('partsflow') !== '0';
  let FM = null, flowFailed = false;   // the flow's modules, once loaded (or that they did not load)
  const flowReady = FLOW_ON ? Promise.all([import('./parts-flow.js'), import('./flow-list.js'), import('../rules/filament-flow.js')])
    .then(([a, b, c]) => { FM = { ...a, ...b, ...c }; }) : null;
  const FLOW_SPOOL = { PLA: 'PLA · main filament', PETG: 'PETG', TPU: 'TPU' };
  const flowLabelOf = (fl) => (fl.noPick ? 'No filament picked yet' : fl.id === fl.material ? FLOW_SPOOL[fl.material] || fl.material : short(fl.name));
  const flowThumbOf = (p) => { const t = partThumb(p.name, p.variant); return t ? assetUrl(t) : null; };
  function flowInput() {
    let filaments = null; if (pal) { try { filaments = stage.filamentsInBuild().filaments; } catch { filaments = null; } }
    // with Track my build on, how many of a row are in hand (had + printed), so the flow fades what is done
    const inHand = st.tracking ? (key) => { const q = st.progress[key]; return q ? (q.had || 0) + (q.made || 0) : 0; } : null;
    return { rows: rows(), regionsOf: printLook, filaments, inHand };
  }
  /* Show in list: the list scrolled to the row, marked a moment (the flow's keys are the list's rowKey) */
  function locateRow(key) {
    const find = () => [...panel.querySelectorAll('[data-key]')].find((n) => n.getAttribute('data-key') === key);
    let row = find();
    // the filter has the row out of the list (the card of a faded part): the filter gives way, so Show in list always shows it (Sol 01a257d4)
    if (!row && filterOn()) { filterApi.clear(); row = find(); }
    if (!row) return;
    row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    row.classList.remove('pf-flash'); void row.offsetWidth; row.classList.add('pf-flash');
    setTimeout(() => row.classList.remove('pf-flash'), 1800);
  }
  /* THE FILTER (Joey, 2026-12-08; js/workspaces/parts-flow.js matchOf): Color and Part type chips in the flow's bar (desktop)
     and in the phone's Filter sheet. One state for the tab: the pictures fade what is out, this list and the Flow list show
     only what is in. It needs the flow's modules (the filaments are the flow's), so with ?partsflow=0 there is none */
  const flowNow = () => { const input = flowInput(); return { input, flow: FM.filamentFlow(input.rows, input.filaments ? { regionsOf: input.regionsOf, filaments: input.filaments } : {}) }; };
  const filterOn = () => !!FM && (st.filter.colors.size > 0 || st.filter.types.size > 0);

  /* a color or a type the build no longer has drops out of the filter (a recolor, an undo), so no chip stays on unseen */
  function pruneFilter(flow, rs) {
    const ids = new Set(flow.filaments.map((x) => x.id)), secs = new Set(rs.map((r) => r.section));
    for (const id of [...st.filter.colors]) if (!ids.has(id)) st.filter.colors.delete(id);
    for (const t of [...st.filter.types]) if (!secs.has(t)) st.filter.types.delete(t);
  }
  /* is a LIST row in? Its type is its section; its colors are the flow's for that row, and for a row the flow leaves out
     (an unreleased printed part) what the flow would give it. Bought hardware wears no filament */
  function rowFilter(flow, input) {
    const byKey = new Map(flow.parts.map((p) => [p.key, p.ids])), f = st.filter;
    const idsOf = (r) => { const k = rowKey(r); let ids = byKey.get(k); if (!ids) { ids = r.hardware ? [] : (FM.filamentFlow([{ ...r, optional: false, unreleased: false }], input.filaments ? { regionsOf: input.regionsOf, filaments: input.filaments } : {}).parts[0] || { ids: [] }).ids; byKey.set(k, ids); } return ids; };
    const colorOk = (r) => !f.colors.size || idsOf(r).some((id) => f.colors.has(id)), typeOk = (r) => !f.types.size || f.types.has(r.section);
    return Object.assign((r) => typeOk(r) && colorOk(r), { idsOf, colorOk, typeOk });
  }
  /* what each chip would give (parts-flow.js filterRows): every type with its rows among the picked colors, the filaments a
     row of the picked types wears, and how many rows the list shows */
  function facets() {
    const rs = rows(), { input, flow } = flowNow(), ok = rowFilter(flow, input);
    const types = [], live = new Set();
    for (const r of rs) {
      let t = types[types.length - 1];
      if (!t || t.name !== r.section) types.push(t = { name: r.section, count: 0 });
      if (ok.colorOk(r)) t.count++;
      if (ok.typeOk(r)) for (const id of ok.idsOf(r)) live.add(id);
    }
    return { types, liveColors: live, shown: rs.filter(ok).length };
  }
  /* CHANGE COLOR STAYS ON THIS TAB (Joey, 2026-12-08: the Colors picker "on the right side" here, the real one moved into a
     module both tabs share, js/workspaces/color-picker.js). A part's card opens the picker on that part type's body, as the
     Colors tab's row would; a pick is one undo step (the store snapshots the palette with the build), and the list and the
     flow redraw through the store's subscription below. Not on a phone: its Flow list has no card to open it from.
     It was a trip to the Colors tab with that part's picker open (ctx.memo.colorsOpenKey), which is still the way when the
     build cannot take a color for that part here. */
  const pst = { key: null, sel: null, scope: 'all', query: '', mat: 'all', swap: null, strips: false, picks: 0 };   // the picker's own state (its fields are color-picker.js's)
  const cpal = () => stage.palette();
  const LOOK = new Set(['preset', 'scheme', 'strips']);   // a whole look is its own undo step (colors.js commitColors)
  function commitColors(why, fn) {
    if (ctx.ownPaletteKey) ctx.ownPaletteKey();
    stage.endPreview?.();
    if (LOOK.has(why)) ctx.store.flush();
    fn(); ctx.store.commit(() => {}, why);
    if (LOOK.has(why)) ctx.store.flush();
  }
  let picker = null;   // made after the phone's chrome, on a desktop with a store (below)
  const pickerOpen = () => !!picker && !picker.picker.hidden;
  /* the regions ONE ROW's parts wear, for the picker's tabs (color-picker.js regionTabs): every palette key the stage records on
     the row's node (main.js filamentsInBuild `nodes`, with the colours on or off), and whether the node is a Chevron strip
     part. A row with no model on the stage gives null: the picker then offers its type's regions */
  function regionScopeOf(r) {
    const node = r && flowNode(r);
    if (!node) return null;
    let fc; try { fc = stage.filamentsInBuild(); } catch { return null; }
    const keys = new Set();
    for (const f of fc.filaments) for (const [key, by] of Object.entries(f.nodes || {})) if (by && by[node]) keys.add(key);
    for (const u of fc.unpicked) if (!u.stripe && u.nodes && u.nodes[node]) keys.add(u.key);
    if (!keys.size) return null;
    let strips = false;
    try { for (const [id, inst] of stage.instances) if (inst.cfg.node === node) { strips = !!stage.isStripPart(id); break; } } catch { strips = false; }
    return { keys: [...keys], strips };
  }
  function changeColor(key, scope = null) {
    const ok = picker && stage.keysInBuild().some((k) => k.key === key && !k.locked);
    if (!ok) { if (ctx.memo && ctx.switchTo) { ctx.memo.colorsOpenKey = key; ctx.switchTo('colors'); } return; }
    // the visitor's colours come on, as opening the Colors tab does: a pick must show
    if (!cpal().on && Object.keys(cpal().colors).length) commitColors('colors-on', () => stage.setUseCustom(true));
    if (flowView) flowView.closeFilter();   // one panel on the right at a time
    picker.openPicker(key, scope);
    const first = picker.picker.querySelector('input.search, button');
    if (first) first.focus({ preventScroll: true });
  }
  /* A SPOOL'S CHANGE COLOR (Joey, 2026-12-08: "if you select the spool can we get an option to change the color there as
     well?"): the picker's spool swap, the Colors tab's "Change everywhere" - every region that prints in that filament takes
     the pick, in one undo step. A spool selected in the picture is the Color filter on that filament, so the filter FOLLOWS
     the swap to the new filament (followColor), or the picture would fall back to the whole build after the first pick. */
  let followColor = null;
  const canSwap = (fl) => !!picker && !fl.noPick && fl.id !== fl.material && /^#[0-9a-fA-F]{6}$/.test(String(fl.hex));
  function changeSpool(fl) {
    if (!canSwap(fl)) return;
    if (flowView) flowView.closeFilter();
    followColor = st.filter.colors.has(fl.id) ? fl.id : null;
    picker.openSwap(fl.hex, fl.id);   // by its name: that filament alone, not another of the same color
    const first = picker.picker.querySelector('input.search, button');
    if (first && pickerOpen()) first.focus({ preventScroll: true });
  }
  function followSwap() {
    if (!followColor) return;
    if (!pickerOpen() || !pst.swap) { followColor = null; return; }
    const now = pst.swap.names[0];
    if (!now || now === followColor || st.filter.colors.has(now)) return;
    st.filter.colors.delete(followColor); st.filter.colors.add(now); followColor = now;
    filterChanged();
  }
  /* THE EXPORT MENU (the list head's row 1): open, its items are a row of the head; an item, a click elsewhere or Escape closes it */
  function setExport(on, focus = false) {
    st.exportOpen = !!on; renderPanel();
    if (focus) { const b = panel.querySelector(st.exportOpen ? '.pmenu button' : '.pexport'); if (b) b.focus({ preventScroll: true }); }
  }
  const exportItem = (act, text, says, fn, title = null) => el('button.pitem', { type: 'button', role: 'menuitem', 'data-act': act, title, onclick: () => { setExport(false); fn(); } }, [el('b', { text }), el('small', { text: says })]);
  document.addEventListener('click', (e) => { if (st.exportOpen && !(e.target.closest && e.target.closest('.pmenu, .pexport'))) setExport(false); }, { signal });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.exportOpen) { e.stopPropagation(); setExport(false, true); } }, { signal });
  let quiet = false;   // a filter change redraws this list and fades the flow in place (refilter), not rebuilds it
  function filterChanged() { quiet = true; try { renderPanel(); } finally { quiet = false; } if (flowView) flowView.refilter(); }
  const filterApi = {
    get: () => st.filter, facets,
    toggle: (kind, id) => { const s = st.filter[kind]; if (s.has(id)) s.delete(id); else s.add(id); filterChanged(); },
    clear: () => { st.filter.colors.clear(); st.filter.types.clear(); filterChanged(); },
    clearColors: () => { if (!st.filter.colors.size) return; st.filter.colors.clear(); filterChanged(); },   // a spool card's "Show every color"
  };
  /* THE PHONE'S FILTER SHEET: the same two chip rows over a scrim, and a button that says how many parts it leaves */
  /* It is a modal: focus moves into it, Tab stays in it, and closing returns focus to the Filter chip (Sol 01a257d4) */
  let sheet = null;
  function closeSheet() { if (!sheet) return; sheet.remove(); sheet = null; renderPanel(); const b = panel.querySelector('.pfl-bar .pf-fchip'); if (b) b.focus({ preventScroll: true }); }
  function openSheet() {
    if (!FM || sheet) return;
    sheet = el('div', { id: 'ws-pfsheet', onclick: (e) => { if (e.target === sheet) closeSheet(); } });
    const draw = () => {
      const { flow } = flowNow(), theme = document.documentElement.dataset.mode || 'light', fc = facets();
      const m = FM.matchOf(flow, st.filter), n = m ? m.size : flow.parts.length;
      const tog = (kind, id) => { const s = st.filter[kind]; if (s.has(id)) s.delete(id); else s.add(id); draw(); };
      // a redraw rebuilds the chips: focus goes back to the one that was pressed (the first chip when the sheet opens)
      const at = Math.max(0, [...sheet.querySelectorAll('button')].indexOf(document.activeElement));
      requestAnimationFrame(() => { if (!sheet) return; const bs = [...sheet.querySelectorAll('.pf-fchip')]; const b = bs[Math.min(at, bs.length - 1)]; if (b) b.focus({ preventScroll: true }); });
      sheet.replaceChildren(el('div.box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Filter the parts' }, [
        el('h3', { text: 'Filter' }),
        ...FM.filterRows({ flow, f: st.filter, types: fc.types, liveColors: fc.liveColors, D: (h) => FM.displayHex(h, theme), onToggle: tog }),
        el('div.btns', {}, [
          m ? el('button.key', { text: 'Clear', onclick: () => { st.filter.colors.clear(); st.filter.types.clear(); draw(); } }) : null,
          el('button.key.go', { text: n ? `Show ${n} part${n === 1 ? '' : 's'}` : 'No printed part matches', onclick: closeSheet }),
        ].filter(Boolean)),
      ]));
    };
    draw();
    root.appendChild(sheet);
  }
  addEventListener('keydown', (e) => {
    if (!sheet) return;
    if (e.key === 'Escape') { closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const bs = [...sheet.querySelectorAll('button')]; if (!bs.length) return;
    const first = bs[0], last = bs[bs.length - 1], inside = sheet.contains(document.activeElement);
    if (e.shiftKey ? !inside || document.activeElement === first : !inside || document.activeElement === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  }, { signal });

  /* THE FLOW LIST (phone, js/workspaces/flow-list.js): the sheet's second view, "List | Flow"; its state survives redraws */
  const flState = { open: new Set(), spool: null, row: null };
  /* THE PAGE (flow-list.js, 2026-12-13): the list printed as a page of the manual, as the desktop's flow is drawn; with
     ?flowlook=classic (the desktop's way back to the old look) the plain list */
  const FLOW_PAGE = (() => { const q = new URLSearchParams(location.search).get('flowlook'); return !q || q === 'manual'; })();
  // a build someone named (a kit's own "GEN2 …" title and the generated "… · GEN2 Custom · …" are not names they gave it)
  function buildTitle() { const n = ctx.builds && ctx.builds.entry ? ctx.builds.entry.name : null; return n && !/^GEN2 /.test(n) && !/ · GEN2 /.test(n) ? buildName(n) : null; }
  // the bought rows, each as the list names it, with its photo (the flow's tray of what is bought, and the page's box)
  function boughtOf(rs) { return rs.filter((r) => r.hardware && r.qty > 0).map((r) => ({ key: rowKey(r), name: rowName(r), qty: r.qty, section: r.section, thumb: flowThumbOf(r), node: flowNode(r) })); }
  function flowListEl() {
    if (!FM) return el('div.pfl-wait', { text: flowFailed ? 'The flow did not load. Reload the page to try again.' : 'Loading the flow…' });
    const { renderFlowList, displayHex, matchOf, shownGrams } = FM;
    const { input, flow } = flowNow();
    pruneFilter(flow, input.rows);
    const match = matchOf(flow, st.filter), picked = st.filter.colors.size + st.filter.types.size;
    const done = input.inHand ? flow.parts.map((p) => Math.min(p.qty, input.inHand(p.key))) : null;
    // the page is light in both themes, so its colours are the light theme's (black filament reads as ink)
    const theme = FLOW_PAGE ? 'light' : document.documentElement.dataset.mode || 'light';
    /* the page's box of what is bought, as the 3D flow's tray (parts-flow.js figures): every bought row with no filter; with
       one, the rows of the picked part types, and none while a color is picked */
    const bought = boughtOf(input.rows || []), f = st.filter;
    const hardware = !match ? bought : f.colors.size ? [] : bought.filter((h) => !f.types.size || f.types.has(h.section));
    const page = FLOW_PAGE ? { title: buildTitle() || new URLSearchParams(location.search).get('bptitle') || null,   // ?bptitle= one for the preview, as the desktop's
      hardware: hardware.map((h) => ({ ...h, have: input.inHand ? input.inHand(h.key) : 0 })) } : null;
    // the Filter chip above the list (it opens the sheet); filtered, what the list now shows and a way back
    const bar = el('div.pfl-bar', {}, [
      el('button.pf-fchip' + (match ? '.on' : ''), { type: 'button', 'aria-haspopup': 'dialog', onclick: openSheet }, ['Filter', picked ? el('span.n', { text: String(picked) }) : null].filter(Boolean)),
      match ? el('span.mono', { text: match.size ? `Showing ${match.size} of ${flow.parts.length} parts · ${shownGrams(flow, match)}` : 'No printed part matches' }) : null,
      match ? el('button.key.sm', { text: 'Clear', onclick: filterApi.clear }) : null,
    ].filter(Boolean));
    const list = renderFlowList({ flow, labelOf: flowLabelOf, nameOf: (p) => rowName(p), thumbOf: flowThumbOf, D: (h) => displayHex(h, theme), gramsText, done, match,
      colorsOn: st.filter.colors, onColor: (id) => filterApi.toggle('colors', id),   // a spool chip is the Color filter
      onShowInList: (key) => { st.view = 'list'; renderPanel(); requestAnimationFrame(() => locateRow(key)); }, linkOf: cardLinkOf, trackOf: (key) => cardTrackOf(key), page }, flState, () => renderPanel());
    if (!page) { list.prepend(bar); return list; }
    return el('div.pfl-stack', {}, [bar, list]);   // the Filter chip stays the sheet's, above the page
  }

  /* ONE COUNT (2026-12-12): a stored `had` (the separate count before) is folded into `made`, so no tick is lost; `had` stays,
     0, for any reader that still adds the two (assemble.js reads this record) */
  function readProgress() {
    let rows = {};
    try { rows = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}').rows || {}; } catch { return {}; }
    for (const k of Object.keys(rows)) { const q = rows[k] || {}; rows[k] = { had: 0, made: Math.max(0, (q.had || 0) + (q.made || 0)) }; }
    return rows;
  }
  function saveProgress() { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ tracking: st.tracking, rows: st.progress })); } catch { /* private mode */ } }
  try { const v = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}'); st.tracking = !!v.tracking; } catch {}
  // the build's labels, read from the store each time (the record, not this page's copy at mount)
  const labelCount = () => { const b = ctx.store && ctx.store.state; return b && b.labelList && Array.isArray(b.labelList.labels) ? b.labelList.labels.length : 0; };

  const root = el('div', { id: 'ws' });
  document.body.appendChild(root);
  const { say, soon } = makeToast(root);
  root.prepend(topbar(stage, { ...ctx, active: 'parts', say, soon, signal }));
  root.appendChild(toolbar(stage, {}).el);

  /* ---------------- the list ---------------- */
  const sections = () => computeBom(build, G) || [];
  const rows = () => { const base = bomRows(sections(), LINKS).map((r) => releasedOverride(r, length)); return ctx.partsDrawer ? ctx.partsDrawer.withPartsDrawers(base, build, G, length) : base; };
  const counts = () => {
    const rs = rows();
    const print = rs.filter((r) => !r.hardware);
    const printCount = print.reduce((n, r) => n + r.qty, 0), files = print.length;
    const toGo = print.reduce((n, r) => n + remaining(r, st.progress[rowKey(r)]), 0);
    const missing = rs.filter((r) => r.unreleased && !r.optional).length, optMissing = rs.filter((r) => r.unreleased && r.optional).length;
    return { rs, printCount, files, toGo, missing, optMissing };
  };

  const panel = el('aside.glass', { id: 'ws-parts', 'aria-label': 'Parts list' });
  root.appendChild(panel);
  /* PRINT (2026-10-22): the list's Print printed the screen as it was - the 3D scene, the bars and the list cut off at its
     own scroll height (a live check on 0f32d12e: 6 of 25 rows on paper). The print stylesheet (css/app.css) now prints the
     list alone and whole, in black on white, under this line, refreshed as the print starts */
  const printHead = () => `${ctx.builds?.name || 'MODULITH build'} · MODULITH Planner · ${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}`;
  addEventListener('beforeprint', () => { const h = panel.querySelector('.printhead'); if (h) h.textContent = printHead(); }, { signal });
  /* the palette, read once per render (paletteSnapshot); null with the visitor's colours off */
  let pal = null;
  const printLook = (r) => { if (!pal || r.hardware) return null; const t = typeOf(r.name); const regions = t && pal.get(t); return regions && regions.length ? regionsForNode(regions, flowNode(r)) : null; };
  /* the row's chip: the filament(s) it prints in with the identification colour as a ring (colours on), else the
     identification colour alone, as the Assemble instructions paint it; bought hardware keeps its dashed outline */
  /* A ROW'S COLOR SQUARE IS A BUTTON (Joey, 2026-12-09: "I'm not sure what these outline colors on the parts mean around their
     colored square? Selecting those squares make me feel like i should be able to select a color or something"). It is what it
     looks like now: the filament the part prints in, and a click opens Change color for that part type (the picker on this
     tab, or Colors where the tab has none). The ring - the part's identification colour in Assemble - is gone from the list,
     and with it the legend that explained it. Bought hardware wears a cart, not an empty dashed square.
     `plain` is the unit inspector's row (This unit · parts): the older mark, ring and all, and not a button */
  function chipEl(r, regions, plain = false) {
    if (r.hardware) return plain ? el('span.chip.buy', { title: 'Bought, not printed' }) : el('span.chip.buy.cart', { title: 'Bought, not printed' }, [icon('shopping-cart-simple', { size: 15 })]);
    const id = chipFor(r.name), t = typeOf(r.name);
    if (plain) {
      if (!regions) { const c = el('span.chip', { title: 'Part color in Assemble' }); c.style.background = id; return c; }
      const sw = swatchesOf(regions).slice(0, 4);
      const c = el('span.chip.fil' + (sw.length > 1 ? '.multi' : ''), { title: `Prints in ${printText(regions)} · the ring is its color in Assemble` });
      c.style.setProperty('--id', id);
      if (sw.length > 1) for (const h of sw) c.appendChild(el('i', { style: `background:${h}` })); else c.style.background = sw[0] || hex(regions[0].key, id);
      return c;
    }
    const can = !!t && !!ctx.memo && !!ctx.switchTo;
    const sw = regions ? swatchesOf(regions).slice(0, 4) : [];
    const says = regions ? `Prints in ${printText(regions)}` : 'No filament picked yet';
    const c = el((can ? 'button' : 'span') + '.chip.sq' + (regions ? '' : '.none') + (sw.length > 1 ? '.multi' : ''), can
      ? { type: 'button', title: `${says} · change color`, 'aria-label': `${rowName(r)}: ${says}. Change color`, onclick: (e) => { e.stopPropagation(); changeColor(t, regionScopeOf(r)); } }
      : { title: says });
    if (sw.length > 1) for (const h of sw) c.appendChild(el('i', { style: `background:${h}` }));
    else if (regions) c.style.background = sw[0] || hex(regions[0].key, id);
    return c;
  }
  /* "Print in Black · face Mystery Orange" under the name, every filament name the buy link the Colors tab uses for it */
  function printLine(regions) {
    const parts = printRegions(regions);
    if (parts.length === 1 && parts[0].items.every((i) => i.name === NO_PICK)) return el('div.note.printin', { text: 'No filament picked yet' });
    const kids = ['Print in '];
    parts.forEach((p, i) => {
      if (i) kids.push(' · ');
      if (p.zone) kids.push(p.zone + ' ');
      p.items.forEach((it, j) => {
        if (j) kids.push(' / ');
        kids.push(it.url ? el('a', { href: it.url, target: '_blank', rel: isPaid(it.url) ? 'noopener sponsored' : 'noopener', title: `Buy ${it.name} ↗`, text: it.name, onclick: buyFilament(stage, { name: it.full }) }) : it.name);
      });
    });
    return el('div.note.printin', {}, kids);
  }
  /* THE FILAMENT THIS BUILD TAKES (Joey, 2026-11-01: "how many 1kg spools they will need in the BOM"), js/rules/filament-use.js:
     one line a filament, its weight and its spools, above the rows so it is read before anything is bought. With the colours
     off the filaments are not known yet, so the lines are one per material: what must print in PETG or TPU, and the rest */
  function filamentNow(rs) {
    let filaments = null;
    if (pal) { try { filaments = stage.filamentsInBuild().filaments; } catch { filaments = null; } }
    return filamentUse(rs, filaments ? { regionsOf: printLook, filaments } : {});
  }
  const gramsText = (g) => `${Math.round(g).toLocaleString('en-US')} g`;
  const spoolsWord = (n) => `${n} spool${n === 1 ? '' : 's'}`;
  const spoolsText = (u) => spoolsWord(u.spools) + (u.recommended > u.spools ? ` (recommend ${u.recommended})` : '');   // a line or the whole build
  const MATERIAL_LINE = { PLA: 'Main filament', PETG: 'PETG, for the QuickLocks', TPU: 'TPU, for the feet' };
  const lineName = (l) => (l.noPick ? 'No filament picked yet' : l.hex ? short(l.name) : MATERIAL_LINE[l.material] || l.name);
  const lineWeight = (l) => (l.small ? 'small amount' : gramsText(l.grams));
  function filamentBlock(use) {
    const line = (l) => {
      const chip = el('span.chip');
      if (l.hex) chip.style.background = l.hex;
      const name = l.url ? el('a', { href: l.url, target: '_blank', rel: isPaid(l.url) ? 'noopener sponsored' : 'noopener', title: `Buy ${short(l.name)} ↗`, text: short(l.name), onclick: buyFilament(stage, { name: l.name }) }) : lineName(l);
      // the recommended count on a line of its own, under the count: a phone's row has no width for both side by side
      const spools = el('span.mono.fspools', {}, [spoolsWord(l.spools), l.recommended > l.spools ? el('small', { text: `recommend ${l.recommended}` }) : null]);
      return el('div.frow', {}, [chip, el('span.fname', {}, [name]), el('span.mono', { text: lineWeight(l) }), spools]);
    };
    const said = [
      `Slicer estimates for the required parts, on 1 kg spools. From ${RECOMMEND_ANOTHER_AT} g on a spool, one more is recommended to leave room for purge and failed prints.`,
      use.lines.some((l) => l.small) ? 'A small amount is an accent or a label, weighed with its part.' : null,
      use.optionalGrams >= 1 ? `Optional parts add about ${gramsText(use.optionalGrams)}.` : null,
      use.unpriced ? `${use.unpriced} part${use.unpriced === 1 ? ' has' : 's have'} no estimate yet.` : null,
      pal ? null : 'Pick colors to split this by filament: each one is a spool of its own.',
    ];
    return [
      el('h3.fhead', {}, ['Filament', el('span.mono', { text: `${gramsText(use.grams)} · ${spoolsText(use)}` })]),
      el('div.frows', {}, use.lines.map(line)),
      el('p.note.fnote', { text: said.filter(Boolean).join(' ') }),
    ];
  }
  function renderPanel() {
    const { rs, printCount, files, toGo, missing, optMissing } = counts();
    pal = paletteSnapshot(stage);
    hideHint();   // a control under a bubble is about to be rebuilt; a removed button never fires mouseleave
    /* THE LIST KEEPS ITS PLACE (2026-12-09, seen while showing Joey a row's Change color): every redraw rebuilt the list and
       left it at its top, so a color picked from a row far down (or a piece ticked off, or a store link) threw the visitor
       back to the Filament section. The scroll is carried over from the list to the list only: the phone's Flow list is
       another body, and a switch between them starts at the top (Terra 01a25b82); a list that got shorter clamps it */
    const prevBody = panel.querySelector(':scope > .body');
    const keepScroll = prevBody && !prevBody.classList.contains('flowbody') ? prevBody.scrollTop : 0;
    panel.replaceChildren();
    const head = el('div.head');
    head.append(...[
      el('p.printhead', { text: printHead() }),   // on paper only (css/app.css @media print): which build, and when
      /* THE HEAD IS TWO ROWS (Joey, 2026-12-09: the top "feels like a cluster of buttons, some not very related ... a
         selection for printables, thangs, and cults, with no title or reason what that selection does, a green check ...
         and an explanation of chip + and dashed + buy ... then a cluster of other options"; the design critique agreed).
         Row 1: the title, the counts, one Export menu (it was four buttons and a fifth that said it was not ready) and the
         expand. Row 2: where the rows' download links go, SAID ("Download from"), and Track my build as a switch.
         A warning shows only when a part is missing: the green "all available" line said nothing was wrong, for ever. The
         legend is gone with what it explained (the chips: chipEl) */
      el('div.row1', {}, [el('h2', { text: 'Parts list' }), el('span.mono', { text: `${printCount} to print · ${files} files` }),
        el('button.key.pexport' + (st.exportOpen ? '.on' : ''), { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': String(!!st.exportOpen), title: 'Copy, download or print this list',
          onclick: (e) => { e.stopPropagation(); setExport(!st.exportOpen, true); } }, ['Export', icon('caret-down', { size: 14 })]),
        el('button.expand', { title: st.wide ? 'Narrow the list' : 'Expand the list · readable columns for tracking', 'aria-pressed': String(st.wide), onclick: () => { st.wide = !st.wide; panel.classList.toggle('wide', st.wide); document.documentElement.classList.toggle('ws-parts-wide', st.wide); renderPanel(); safe(); } }, [icon(st.wide ? 'arrows-in-simple' : 'arrows-out-simple', { size: 18 })])]),
      /* the menu drops OVER the list (css .pmenu) and each item says what it gives in a visitor's words (Joey, 2026-12-09, of
         a row of bare buttons: "what is copy as text to a new user"): what you get first, how it is used under it */
      st.exportOpen ? el('div.row4.pmenu', { role: 'menu', 'aria-label': 'Export' }, [
        exportItem('copy', 'Copy the list', 'Plain text, to paste into a note or a message', copyText),
        exportItem('csv', 'Download a spreadsheet', 'A CSV file that opens in Excel or Google Sheets', downloadCsv),
        // "Print" alone read as 3D printing on this tab (Joey, 2026-12-09: "maybe it should be print checklist?")
        // the expanded tracking table prints as itself (its Needed / Already have / Printed columns), so it is not promised boxes (Terra 01a25873)
        st.wide && st.tracking ? exportItem('print', 'Print this table', 'On paper: every part with what you need, have and still have to print', () => window.print())
          : exportItem('print', 'Print a checklist', 'On paper: every part with its picture and a box to tick for each piece', () => window.print()),
        // the label print file lives on the Labels workspace's Label plate (labels.js setView('plate')): this opens it there,
        // or Labels itself while the build has none (the UX plugins trial, 2026-11-17)
        exportItem('labels', 'Download labels', labelCount() ? 'The print file for this build’s drawer labels, in Labels' : 'This build has no labels yet: make them in Labels',
          () => { if (ctx.memo) ctx.memo.labelsView = 'plate'; ctx.switchTo('labels'); }, labelCount() ? 'Opens the Label plate in Labels: this build’s labels laid out, with the print file to download' : 'No labels yet · opens Labels, where you make them'),
      ]) : null,
      missing || optMissing ? el('div.row2', {}, [
        missing ? el('span.warn', { text: `⚠ ${missing} required part${missing === 1 ? '' : 's'} not released yet` })
          : el('span.dim', { text: `${optMissing} optional part${optMissing === 1 ? ' is' : 's are'} still in development.` }),
      ]) : null,
      /* THE TWO SETTINGS OF THE LIST, EACH SAID: its name, the control, and a line on what it does (Joey: "what does the
         toggle for the websites do?"). The site is where every row's download link goes; tracking adds the counters */
      el('div.row3', {}, [
        el('span.lbl', { id: 'ws-parts-sites', text: 'Print files from' }),
        el('div.set', {}, [
          el('div.track.sites', { role: 'group', 'aria-labelledby': 'ws-parts-sites' }, STORES.map(([id, name]) =>
            el('button.seg' + (st.site === id ? '.on' : ''), { text: name, 'aria-pressed': String(st.site === id), onclick: () => { const changed = st.site !== id; st.site = id; try { localStorage.setItem(STORE_KEY, id); } catch {} try { sessionStorage.setItem(STORE_PICKED_KEY, arrivedFrom() || 'none'); } catch {} if (changed) stage.track?.('linksite:' + id); renderPanel(); } }))),   // linksite:<store> only for a different store (a restored choice never passes here)
          el('span.say', { text: `Each part’s link opens its page on ${(STORES.find(([id]) => id === st.site) || STORES[0])[1]}.` }),
        ]),
        el('span.lbl', { text: 'Progress' }),
        el('div.set', {}, [
          attachHint(el('button.key.pswitch' + (st.tracking ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': String(st.tracking), title: 'Adds a counter to every row and a progress bar to the dock: how many of each part you have printed or bought (or already had) toward this build',
            onclick: () => { st.tracking = !st.tracking; saveProgress(); renderPanel(); renderDock(); } }, [el('i.knob', { 'aria-hidden': 'true' }), 'Track my build']), TRACK_HINT, panel),
          el('span.say', { text: st.tracking ? 'A counter on every row, and on each part in the picture.' : 'Tick parts off as you print them.' }),
        ]),
      ]),
    ].filter(Boolean));
    // the phone's List | Flow switch (the Flow list is the filament flow on a phone)
    // right under the title, so the Flow list starts on the sheet's first screen; in Flow the list's own controls (store, tracking,
    // exports) step aside (the UX review: on a phone ten controls came before the first row)
    if (FLOW_ON && phone) {
      const sw = el('div.row5', {}, [el('div.track.flowlistseg', { role: 'group', 'aria-label': 'Parts view' }, [['list', 'List'], ['flow', 'Flow']].map(([id, name]) =>
        el('button.seg' + ((st.view || 'list') === id ? '.on' : ''), { text: name, 'aria-pressed': String((st.view || 'list') === id), onclick: () => { st.view = id; renderPanel(); } })))]);
      const r1 = head.querySelector('.row1');
      if (r1) r1.after(sw); else head.prepend(sw);
      if (st.view === 'flow') head.querySelectorAll('.row2, .row3, .row4, .pexport').forEach((n) => n.remove());
    }
    panel.appendChild(head);
    if (FLOW_ON && phone && st.view === 'flow') { const fb = el('div.body.flowbody'); fb.appendChild(flowListEl()); panel.appendChild(fb); return; }
    const body = el('div.body');
    const use = filamentNow(rs);
    // filtered (THE FILTER): only the rows that are in, and a line that says so with the way back. The Filament lines and the
    // head's counts stay the whole build's
    let shown = rs, by = '';
    if (FM) { const { input, flow } = flowNow(); pruneFilter(flow, rs); if (filterOn()) { shown = rs.filter(rowFilter(flow, input)); by = FM.filterNames(flow, st.filter).join(', '); } }
    // the line names what it is filtered by: on a desktop the chips are over the picture, not beside this list
    if (shown !== rs) body.appendChild(el('div.pfilt', { role: 'status' }, [el('span.n', { text: `Showing ${shown.length} of ${rs.length}` }), el('span.dim', { text: by, title: by }), el('button.key.sm', { text: 'Clear', onclick: filterApi.clear })]));
    body.append(...filamentBlock(use));
    if (shown !== rs && !shown.length) body.appendChild(el('p.note', { text: 'Nothing in this build matches these filters.' }));
    let last = null, group = null;
    const table = st.wide && st.tracking;
    for (const r of shown) {
      if (r.section !== last) {
        last = r.section; body.appendChild(el('h3', { text: r.section })); group = el('div.rows' + (table ? '.table' : '')); body.appendChild(group);
        if (table) group.appendChild(el('div.thead', {}, [el('span'), el('span'), el('span', { text: 'Part' }), el('span', { text: 'Needed' }), el('span', { text: 'Printed / bought' }), el('span', { text: 'Remaining' }), el('span')]));
      }
      group.appendChild(table ? renderTableRow(r) : renderRow(r));
    }
    /* THE DISCLOSURE (2026-10-24, the wording the old planner adopted on 2026-09-19, 591e7bb; colors.js has the rule): the links
       keep plain labels and the list says it ONCE, in the foot - the Colors tab's one line (disclosureFor): Amazon's own
       sentence, the short Polymaker sentence when a "Print in" filament link is a Polymaker one, then the shopping tip. The
       mount's section ends the list and the Hardware section comes just before it, so the foot sits right under the hardware
       rows. Until 2026-10-27 a separate "Amazon links - I earn a small commission…" line sat under each hardware group as
       well, and the last one landed directly on the foot (Joey: "didn't we find a way to shorten this"). No "paid link"
       anywhere (Joey: it read as if a brand had paid to be listed) */
    const hwLink = (r) => (r.hardware ? (BUY[r.name] || [])[0] : null);
    const urls = rs.flatMap((r) => { const l = hwLink(r); if (l) return [l.url]; const regions = printLook(r); return regions ? printRegions(regions).flatMap((p) => p.items.map((it) => it.url)).filter(Boolean) : []; }).concat(use.lines.map((l) => l.url).filter(Boolean));
    body.appendChild(el('p.foot', { text: [disclosureFor(urls), 'Any equivalent hardware works.'].filter(Boolean).join(' ') }));
    panel.appendChild(body);
    if (keepScroll) body.scrollTop = keepScroll;
    if (flowView && !quiet) flowView.update();   // the same rows and palette, drawn
    if (coach) coach.sync();   // the tips follow the page (a spool clicked ends the third)
  }
  /* a row's badges, both layouts. A Club part is also sold on its own page (data.js doorStyles: "in the Club and for sale
     on their own", Joey 2026-11-20), so it carries FOR SALE beside CLUB (Joey, 2026-11-23, on the Chevron doors: "its club
     but also for sale"; he chose two badges) */
  function badgesFor(r) {
    return r.club ? [['FOR SALE', 'sale'], ['CLUB', 'club']] : r.unreleased ? [['SOON', '']] : r.hardware ? [['BUY', '']] : r.optional ? [['OPTIONAL', '']] : [];
  }
  const badgeEl = ([text, cls]) => el('span.badge' + (cls ? '.' + cls : ''), { text });
  function renderRow(r) {
    const p = st.progress[rowKey(r)] || { had: 0, made: 0 };
    const left = remaining(r, p);
    const badges = badgesFor(r);
    const row = el('div.prow.well' + (st.tracking && left === 0 ? '.done' : '') + (badges.length > 1 ? '.badges2' : ''), { 'data-key': rowKey(r) });   // the filament flow's Show in list finds it
    const regions = printLook(r);
    row.append(chipEl(r, regions), thumbEl(r), el('span.qty.mono', { text: `×${r.qty}` }));
    /* ON PAPER the list is a checklist (css @media print; Joey, 2026-12-09: "maybe make this more of a checklist? should it
       include part images? why are there links to printables on it but it's a printed paper?"): a box to tick for each piece
       of the row (up to 12, then one box and the count), the part's picture, and no store links. Not shown on screen */
    row.appendChild(el('span.ticks', { 'aria-hidden': 'true' }, r.qty <= 12 ? Array.from({ length: r.qty }, () => el('i')) : [el('i'), el('small', { text: `of ${r.qty}` })]));
    const mid = el('div.mid', {}, [el('div.name', { text: rowName(r) })]);
    if (regions) mid.appendChild(printLine(regions));
    if (r.note) mid.appendChild(el('div.note', { text: noteText(r.note) }));
    const free = tryFreeEl(r); if (free) mid.appendChild(free);
    row.appendChild(mid);
    for (const b of badges) row.appendChild(badgeEl(b));
    if (st.tracking) {
      const counter = (field, label) => {
        const v = p[field] || 0;
        return el('div.counter', { title: label }, [
          el('button', { text: '−', 'aria-label': `${label}: one fewer`, disabled: v <= 0, onclick: () => bump(r, field, -1) }),
          el('span.mono', { text: String(v) }),
          el('button', { text: '+', 'aria-label': `${label}: one more`, disabled: (p.had || 0) + (p.made || 0) >= r.qty, onclick: () => bump(r, field, 1) }),
          el('span.lbl', { text: label }),
        ]);
      };
      row.appendChild(el('div.progress', {}, [counter('made', r.hardware ? 'bought' : 'printed'), el('span.left.mono', { text: left ? `${left} to go` : '✓' })]));
    }
    const link = r.hardware ? (BUY[r.name] || [])[0] : rowLink(r.links, st.site);
    if (r.partsDrawer) row.appendChild(partsDownload(r));
    else if (link) row.appendChild(storeLink(r, link));
    else if (r.unreleased) row.appendChild(el('span.link.dim', { text: 'Not released' }));
    return row;
  }
  /* a row's link, both layouts: bought hardware's Amazon listing, which reports the stage's buy:hardware:<listing id> (main.js
     buyEvent), else the part's page on the chosen download site. A paid host carries rel=sponsored (the analytics read it) and
     a plain label, "Amazon ↗": the "· paid link" mark of 2026-10-21 went on 2026-10-24 (Joey: "paid" read as a brand paying to
     be listed); the foot's one disclosure line, right under the hardware rows (renderPanel), discloses it */
  /* a free size of a paid series (data.js TRY_FREE, Joey 2026-11-20): one plainly labelled line under the name, linking the
     free listing on the chosen download site. The row keeps its CLUB badge and its link to the paid series page */
  function tryFreeEl(r) {
    const f = r.links?.tryFree; if (!f) return null;
    const s = f.find((x) => x.id === st.site) || f.find((x) => SHOWN.has(x.id));
    if (!s) return null;
    return el('div.note.tryfree', {}, ['This size is free to try: ', el('a', { href: s.url, target: '_blank', rel: 'noopener', text: `${s.name} on ${s.label} ↗`, onclick: () => stage.trackOut?.(s.url) })]);
  }
  function storeLink(r, link, tag = 'a.link') {
    return el(tag, { href: link.url, target: '_blank', rel: isPaid(link.url) ? 'noopener sponsored' : 'noopener', text: `${r.hardware ? 'Amazon' : (link.exact ? link.label : link.label + ' search')} ↗`, onclick: r.hardware ? () => stage.track(stage.buyEvent(link)) : () => stage.trackOut?.(link.url) });   // a model page is a download: out:<store> (main.js outEvent), as the old planner sent until the 2026-10-23 cutover
  }
  /* the same link in the flow's card of a part or a bought item, and in a row's details in the phone's flow list (parts-flow.js
     cardLink, flow-list.js): the row's own link as a button, with the one line that discloses it when it earns a commission. A
     parts drawer's row, whose download is the zip below, and a row with no link give none */
  function cardLinkOf(key) {
    const r = rows().find((x) => rowKey(x) === key);
    const link = r && !r.partsDrawer ? (r.hardware ? (BUY[r.name] || [])[0] : rowLink(r.links, st.site)) : null;
    return link ? { el: storeLink(r, link, 'a.key.sm'), disclosure: disclosureFor([link.url]) } : null;
  }
  /* a parts drawer's download (M3): the zip the generator makes for this unit's layout, built in the worker (engine.js) */
  const zipping = new Set();
  function partsDownload(r) {
    const id = r.partsDrawer.unitId;
    return el('button.key.sm', { text: zipping.has(id) ? 'Building…' : 'Download STL + 3MF', disabled: zipping.has(id), title: 'The drawer as the generator makes it for this layout: STL and 3MF, README and layout.json (.zip)', onclick: async () => {
      const u = (build.placed || []).find((p) => p.id === id); if (!u || zipping.has(id)) return;
      zipping.add(id); renderPanel();
      try { const { zipFor } = await import('../parts-drawer/engine.js'); const { bytes, filename } = await zipFor(ctx.partsDrawer.fullLayout(length, u), { bodyHex: stage.activeHex('Drawer'), name: unitName(u) }); ctx.partsDrawer.saveBytes(bytes, filename); say(`Saved ${filename}`); }
      catch (e) { console.error(e); say(`The files could not be built (${e && e.message || e}).`); }
      zipping.delete(id); renderPanel();
    } });
  }
  /* the wide list's row: one column per quantity, the counters readable, a finished row still editable */
  function renderTableRow(r) {
    const p = st.progress[rowKey(r)] || { had: 0, made: 0 };
    const left = remaining(r, p);
    const row = el('div.prow.trow.well' + (left === 0 ? '.done' : ''), { 'data-key': rowKey(r) });
    const regions = printLook(r);
    const chip = chipEl(r, regions);
    const mid = el('div.mid', {}, [el('div.name', {}, [rowName(r), ...badgesFor(r).map(badgeEl)])]);
    if (regions) mid.appendChild(printLine(regions));
    if (r.note) mid.appendChild(el('div.note', { text: noteText(r.note) }));
    const free = tryFreeEl(r); if (free) mid.appendChild(free);
    const counter = (field, label) => {
      const v = p[field] || 0;
      return el('div.counter.big', { title: label }, [
        el('button', { text: '−', 'aria-label': `${label}: one fewer`, disabled: v <= 0, onclick: () => bump(r, field, -1) }),
        el('span.mono', { text: String(v) }),
        el('button', { text: '+', 'aria-label': `${label}: one more`, disabled: (p.had || 0) + (p.made || 0) >= r.qty, onclick: () => bump(r, field, 1) }),
      ]);
    };
    const link = r.hardware ? (BUY[r.name] || [])[0] : rowLink(r.links, st.site);
    row.append(chip, thumbEl(r), mid, el('span.mono.need', { text: String(r.qty) }), counter('made', r.hardware ? 'Bought' : 'Printed'),
      el('span.mono.left' + (left ? '' : '.ok'), { text: left ? String(left) : '✓ done' }),
      link ? storeLink(r, link) : r.unreleased ? el('span.link.dim', { text: 'Not released' }) : el('span'));
    return row;
  }
  function bump(r, field, d) {
    const p = st.progress[rowKey(r)] || { had: 0, made: 0 };
    p[field] = Math.max(0, (p[field] || 0) + d);
    st.progress[rowKey(r)] = p; saveProgress(); renderPanel(); renderDock();
  }
  function setMade(r, n) { st.progress[rowKey(r)] = { had: 0, made: Math.max(0, n) }; saveProgress(); renderPanel(); renderDock(); }
  /* THE COUNTER IN THE CARD (Joey, 2026-12-12: "what if we included the track my build buttons to the menu when selecting the
     part, that way you don't have to hunt it down in the list? a user could simply find the part on the page and check off what
     they have done"): with Track my build on, a part's card in the flow (and a row's details in the phone's Flow list) carries
     the row's counter, "3 of 10", and All, which ticks the rest at once. `onTick(act)` runs before the change (the flow keeps its
     card open across the redraw a tick makes: parts-flow.js). Off, or a row with no count, there is none */
  function cardTrackOf(key, { onTick = null } = {}) {
    if (!st.tracking) return null;
    const r = rows().find((x) => rowKey(x) === key); if (!r || !(r.qty > 0)) return null;
    /* the stored count as it is, as the list's counter shows it: above the need (a build made smaller after the ticks) it says so
       ("7 of 5") and − steps it down one, never to the need at once (Sol 01a26bb4: the extra was dropped) */
    const p = st.progress[key] || { had: 0, made: 0 }, have = (p.had || 0) + (p.made || 0), word = r.hardware ? 'bought' : 'printed';
    const go = (act, fn) => () => { if (onTick) onTick(act); fn(); };
    return el('div.ctrack', {}, [
      el('div.counter', { title: word }, [
        el('button', { type: 'button', text: '−', 'aria-label': `${word}: one fewer`, 'data-act': 'less', disabled: have <= 0, onclick: go('less', () => setMade(r, have - 1)) }),
        el('span.mono', { text: `${have} of ${r.qty}` }),
        el('button', { type: 'button', text: '+', 'aria-label': `${word}: one more`, 'data-act': 'more', disabled: have >= r.qty, onclick: go('more', () => setMade(r, have + 1)) }),
        el('span.lbl', { text: word }),
      ]),
      have < r.qty ? el('button.key.sm', { type: 'button', text: `All ${r.qty} ${word}`, 'data-act': 'all', onclick: go('all', () => setMade(r, r.qty)) }) : el('span.ok', { text: '✓ done' }),
    ]);
  }

  /* ---------------- exports (the planner's formats) ---------------- */
  const meta = () => {
    const m = (G?.mounts || []).find((x) => x.id === build?.mount);
    const f = (G?.faceplateStyles || []).find((s) => s.id === build?.faceStyle);
    const s = stage.buildSize?.();
    return { date: new Date().toISOString().slice(0, 10), mount: m?.label || build?.mount || '', dims: s ? `${Math.round(s.x)} × ${Math.round(s.y)} × ${Math.round(s.z)} mm` : '', faceplate: f?.label || '', link: location.href };
  };
  /* a row's Cults 3D page for the exports: a real page or blank, never a search (the catalog gives Cults none) */
  const cultsPage = (r) => r.links?.stores?.find((s) => s.id === 'cults' && s.exact)?.url || '';
  async function copyText() {
    const m = meta();
    let txt = `MODULITH ${length} · ${m.mount} setup · ${m.date}\nPlanned with the MODULITH Planner (formerly GEN2)\n`;
    if (m.dims) txt += `Overall: ${m.dims} · Faceplate: ${m.faceplate}\n`;
    txt += `Reopen this build: ${m.link}\n\n`;
    const use = filamentNow(rows());
    txt += `[Filament: about ${gramsText(use.grams)}, ${spoolsText(use)} of 1 kg]\n`;
    for (const l of use.lines) txt += `${spoolsText(l)}: ${lineName(l)}, ${l.small ? 'a small amount' : `about ${gramsText(l.grams)}`}\n`;
    let last = '';
    for (const r of rows()) {
      if (r.section !== last) { txt += `\n[${r.section}]\n`; last = r.section; }
      txt += `${r.qty}x ${rowName(r)}${r.optional ? ' (optional)' : ''}${r.unreleased ? ' (coming soon)' : ''}\n`;
      const regions = printLook(r);   // the filament it prints in, as the list shows it (a list without it is the same confusion on paper)
      if (regions) txt += `    Print in:   ${printText(regions)}\n`;
      if (r.links) { txt += `    Printables: ${r.links.printables}\n    Thangs:     ${r.links.thangs}\n`; if (cultsPage(r)) txt += `    Cults 3D:   ${cultsPage(r)}\n`; }
      if (r.links?.tryFree) txt += `    Free to try (${r.links.tryFree[0].name}): ${r.links.tryFree.map((s) => `${s.label} ${s.url}`).join(' · ')}\n`;
    }
    try { await navigator.clipboard.writeText(txt); say('Parts list copied.'); } catch { say('Could not reach the clipboard.'); }
  }
  function downloadCsv() {
    const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const m = meta();
    const lines = [['MODULITH build', `${length} mm`, m.mount, m.date].map(esc).join(','), ['Reopen', m.link].map(esc).join(','), '', ['Section', 'Qty', 'Part', 'Print in', 'Printables', 'Thangs', 'Cults 3D', 'Free to try'].map(esc).join(',')];
    for (const r of rows()) { const regions = printLook(r); lines.push([r.section, r.qty, rowName(r) + (r.optional ? ' (optional)' : '') + (r.unreleased ? ' (coming soon)' : ''), regions ? printText(regions) : '', r.links?.printables || '', r.links?.thangs || '', cultsPage(r), (r.links?.tryFree || []).map((s) => s.url).join(' ')].map(esc).join(',')); }
    lines.push('', ['Filament', 'Estimated weight', '1 kg spools', 'Recommended'].map(esc).join(','));
    for (const l of filamentNow(rows()).lines) lines.push([lineName(l), lineWeight(l), l.spools, l.recommended].map(esc).join(','));
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `modulith-${length}-parts.csv` });
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------------- the inspector: this unit · parts ---------------- */
  const insp = el('aside.glass.glass-edge', { id: 'ws-insp', 'aria-label': 'This unit · parts', hidden: true });
  root.appendChild(insp);
  const hex = (key, fallback) => { try { return stage.activeHex(key) || fallback; } catch { return fallback; } };
  function unitParts(u) {
    const P = G?.partNames; if (!P) return [];
    const h = u.hh / 2, size = `${u.w}W-${h}H`, out = [];
    const fill = (G.fills || []).find((f) => f.id === u.fill);
    if (u.fill === 'classic' || u.fill === 'decor') {
      // a Classic Open Bin drawer (2026-12-04) on a size it comes in names its own body; off it, the standard drawer
      const bin = u.fill === 'classic' && u.variant === 'openBin' && u.w >= 1 && u.w <= 4 && G.openBin && G.openBin.lengths.includes(+length) && G.openBin.heights.includes(h);
      out.push([P.drawer(length, size, ctx.partsDrawer && u.variant === 'parts' ? 'Decor Parts Drawer' : bin ? G.openBin.label : (fill?.label || u.fill)), 1]);
      out.push([P.case(length, size), 1]);
      if (u.fill === 'decor') { const f = (G.faceplateStyles || []).find((s) => s.id === build.faceStyle); out.push([P.faceplate(length, size, f?.label || ''), 1]); }
      out.push(['QuickLock L + R', 2]);
      const removed = new Set(build.removedStoppers || []);
      const kept = Array.from({ length: u.w }, (_, k) => k).filter((k) => !removed.has(`${u.id}:${k}`)).length;
      if (kept) out.push(['Drawer Stopper L + R', 2 * kept]);
      if (u.closure === 'magnet') out.push(['Magnet Clip + Magnet', 2]);
    } else if (u.fill === 'shelf') {
      out.push([P.case(length, `${u.w}W-1H`), 1]);
      if (h > 1) out.push([P.extender(length, u.w), h - 1]);
      out.push([P.shelfInsert(length, u.w), 1]);
      if (u.lip) out.push([P.shelfLip(u.w), u.lip === 'both' ? 2 : 1]);
      out.push(['QuickLock L + R', 2 * h]);
    }
    return out;
  }
  function renderInspector() {
    const sel = st.sel;
    insp.replaceChildren();
    if (!sel || sel.owner == null) { insp.hidden = true; return; }
    const placed = build?.placed || [];
    const unit = placed.find((u) => u.id === sel.owner);
    if (!unit) { insp.hidden = true; return; }
    insp.hidden = false;
    const idx = placed.indexOf(unit) + 1;
    const fill = (G?.fills || []).find((f) => f.id === unit.fill);
    const cur = stage.currentFaceplateStyle();
    const kind = unit.fill === 'classic' ? 'classicDrawer' : unit.fill === 'shelf' ? 'shelf' : (FACEK[cur?.key] || 'edgelabel');
    const colors = { body: hex('Case', DEFAULT_COLORS.body), front: unit.fill === 'classic' ? hex('Drawer', DEFAULT_COLORS.front) : hex('Faceplate:FACE', hex('Faceplate', DEFAULT_COLORS.front)), handle: hex('Handle', DEFAULT_COLORS.handle), lb: hex('Label', DEFAULT_COLORS.lb), lt: DEFAULT_COLORS.lt };
    const wall = G?.interior || { wWall: 17, hWall: 8 };
    insp.append(
      el('div.head', {}, [el('h2.h2', { text: 'This unit · parts' }), el('span.idx', { text: `Unit ${idx} of ${placed.length}` }), el('button.x', { title: 'Deselect', 'aria-label': 'Deselect', onclick: () => stage.setSelected(null) }, [icon('x', { size: 16 })])]),
      el('div.ident', {}, [el('div.wellbox.well', {}, [glyphEl(kind, 79, 50, colors)]), el('div.col', {}, [el('h3', { text: fill?.label || unit.fill }), el('div.dims', { text: `${unit.w}W·${unit.hh / 2}H · inside ${unit.w * 88 - wall.wWall} × ${Math.round((unit.hh / 2) * 56 - wall.hWall)} × ${INSIDE[length] ?? length} mm` })])]),
      /* each row as the list draws its own: the chip is the filament THIS unit's part prints in (its own pick first), the
         identification colour its ring, the filament named under the part with the buy link; colours off, the
         identification chip alone. The rows are one unit's, so the regions are resolved per unit (unitRegions). */
      el('div.uparts', {}, unitParts(unit).map(([name, qty]) => {
        const regions = unitRegions(stage, pal, unit.id, typeOf(name));
        const mid = el('div.mid', {}, [el('div.name', { text: name })]);
        if (regions) mid.appendChild(printLine(regions));
        return el('div.uprow.well', {}, [chipEl({ name, hardware: false }, regions, true), mid, el('span.mono', { text: `×${qty}` })]);
      })),
    );
  }

  /* ---------------- the dock ---------------- */
  const dock = el('footer.glass', { id: 'ws-dock' });
  root.appendChild(dock);
  function renderDock() {
    const { printCount, toGo, missing } = counts();
    const s = stage.buildSize?.();
    const dims = s ? `${Math.round(s.x)} × ${Math.round(s.y)} × ${Math.round(s.z)}` : '';
    /* the status is STRUCTURAL validity (Astra: "Ready to build" beside "40 to go" read as two claims about one thing);
       what is not released is the head line's business, what is still to print the progress bar's */
    let block = null; try { block = build ? layoutRules({ ...build, fill: 'decor', selected: { w: 1, h: 1 }, selectedUnit: null }, G, { tabletop: globalThis.GEN2_TABLETOP }).instructionsBlockReason() : null; } catch { block = null; }
    const bad = block && block.code !== 'cabinet' && block.code !== 'no-ut-rails';
    dock.replaceChildren(
      el('button.status' + (bad ? '.issue' : ''), { text: bad ? 'Fix the layout' : 'Layout valid', title: bad ? block.text : 'Every unit is supported and in the collection', onclick: bad ? () => ctx.switchTo('build') : null }),
      el('div.group', {}, [el('span.big', { text: String(build?.placed?.length ?? 0) }), el('span.unit-lbl', { text: (build?.placed?.length ?? 0) === 1 ? 'unit' : 'units' })]),
      ...(dims ? [el('div.group', { title: 'Width × height × depth' }, [el('span.big', {}, sizeParts(dims)), el('span.unit-lbl', { text: 'mm' })])] : []),   // none while the last edit is not drawn (stage.buildSize)
    );
    dock.firstChild.prepend(el('span.dot'));
    if (st.tracking) {
      const done = printCount - toGo;
      dock.appendChild(el('div.pbar', {}, [el('span.track', {}, [el('span.fill', { style: `width:${printCount ? Math.round(done / printCount * 100) : 0}%` })]), el('span.mono.long', { text: `${done} of ${printCount} in hand · ${toGo} to go` }), el('span.mono.short', { text: `${done} of ${printCount}` })]));
    }
    dock.appendChild(el('button.cta', { onclick: () => { if (ctx.memo) ctx.memo.assemblePage = 1; ctx.switchTo('assemble'); } }, ['Start assembly', icon('arrow-right', { size: 20 })]));
  }

  /* ---------------- stage ---------------- */
  /* THE BOOK ON A PHONE (Joey, 2026-12-14: "I was actually hoping we could find a way to get the 3d parts flow book view to work
     on mobile"): a phone's Parts tab has the 3D flow behind its sheet, as a desktop has it beside its list, framed in the room
     the chrome leaves; the sheet starts down so the book is seen, its handle a tap from the list. ?phonebook=0 keeps the
     build behind the sheet instead, as before */
  const PHONE_BOOK = FLOW_ON && isPhone() && new URLSearchParams(location.search).get('phonebook') !== '0';
  const phone = isPhone() ? phoneChrome(root, { ...ctx, active: 'parts', soon }, { panels: [
    { el: panel, title: () => { const c = counts(); return `Parts · ${c.printCount} to print`; }, open: !PHONE_BOOK },
    { el: insp, title: 'This unit · parts' },
  ] }) : null;
  const safe = () => { if (phone) { stage.setSafeArea({ left: phone.left(), right: phone.right(), top: phone.top(), bottom: phone.bottom() }); if (flowView) flowView.layout(); return; } stage.setSafeArea({ left: (st.wide ? 820 : 440) + 20 + 8, right: 324 + 20 + 8, top: innerWidth < 1280 ? 134 : 90, bottom: 118 }); if (flowView) flowView.layout(); };
  if (phone) phone.onLayout(safe);
  addEventListener('resize', safe, { signal });
  document.addEventListener('keydown', (e) => { if (e.key === '\\') root.hidden = !root.hidden; }, { signal });
  const steps = stage.manifest?.steps?.length ?? 0;
  if (steps && stage.cur !== steps) stage.goTo(steps, { animate: false });
  stage.setDims(false);
  /* THE FILAMENT FLOW (off with ?partsflow=0, js/workspaces/parts-flow.js): the list's own rows and palette, so its figures are the
     Filament lines'. It is the tab's whole background everywhere but a phone, which has the Flow list in its sheet; the
     finished build is not shown here since 2026-12-08 (Joey), so "This unit · parts" opens only on a phone or with the flow off */
  function flowNode(p) {
    const list = stage.manifest?.parts || [], t = partThumb(p.name, p.variant);
    const hit = t && list.find((m) => m.img === t);
    if (hit) return hit.node;
    /* rows with no render of their own, or one the manifest names differently, found by their node's name (the stress test,
       2026-12-07: these drew as plain boxes): Essential faceplates share one photo, a door latch's set render is not the
       side clip the stage shows, and K-cup inserts have no render (flowNodeName, above) */
    /* the glass board of a glass top (a bought row, in the flow's tray): the stage's own pane, GlassTop_<length>-<width>.
       The row names its size in inches (7 x 10 for a 2W, 14 x 10 for a 4W), not the build's length, so the node is found by
       its width (Joey, 2026-12-09, of the plain block it drew as: "what's the cube part in the hardware?") */
    const gb = /^Tempered glass cutting board (7|14) /.exec(p.name);
    if (gb) { const wide = gb[1] === '7' ? '2W' : '4W', pane = list.find((x) => /^GlassTop_\d+-\dW$/.test(x.node) && x.node.endsWith('-' + wide)); if (pane) return pane.node; }
    const node = flowNodeName(p.name);
    return node && list.some((x) => x.node === node) ? node : null;
  }
  const mountFlow = () => FM.mountPartsFlow({
    root, toolbarEl: root.querySelector('#ws-tools'), panel, dock,
    getInput: flowInput, labelOf: flowLabelOf, nameOf: (p) => rowName(p),
    titleOf: buildTitle,   // a build someone named (buildTitle)
    /* the 3D flow's model of a row: the stage's part whose render is the row's thumbnail (the manifest names each node's
       render, img/parts/..., the same file partThumb names), so every printed row of a kit finds the part the build shows */
    stage,
    nodeOf: flowNode,
    // Show in list: on a phone the sheet comes up on the list first
    onLocate: phone ? (key) => { if (st.view === 'flow') { st.view = 'list'; renderPanel(); } phone.open(panel); phone.refresh(); safe(); requestAnimationFrame(() => locateRow(key)); } : locateRow,
    linkOf: cardLinkOf,   // a card's link to download or buy, the row's own (cardLinkOf)
    trackOf: cardTrackOf,   // a card's counter, with Track my build on (cardTrackOf)
    // the bought rows, for the tray of what is bought: each as the list names it, with its photo and, where the stage has one, its model
    hardwareOf: boughtOf,
    // a spool's card: Change color, when the filament is a pick of the visitor's (a material's own line has no one filament to swap)
    spoolActions: (fl) => (canSwap(fl) ? [{ text: 'Change color', title: 'Change this filament everywhere it is used', run: () => changeSpool(fl) }] : []),
    // a spool selected in the picture: its filament list opens on the right at once; unselected, that list closes
    spoolPicked: (fl, on) => {
      if (on) { if (!canSwap(fl)) return false; changeSpool(fl); return pickerOpen(); }
      if (pickerOpen() && pst.swap && pst.swap.names.includes(fl.id)) picker.closePicker();
      return true;
    },
    filter: filterApi,
    // a part's card: Change colour opens Colors on that part type's picker (colors.js reads ctx.memo.colorsOpenKey)
    cardActions: (p) => { const t = typeOf(p.name); return t && ctx.memo && ctx.switchTo ? [{ text: 'Change color', title: 'Pick the filament this part prints in', run: () => changeColor(t, regionScopeOf(rows().find((x) => rowKey(x) === p.key) || null)) }] : []; },
    // the picker, while it is open, takes the right side: the picture is framed beside it
    rightLimit: () => (pickerOpen() ? picker.picker.getBoundingClientRect().left : null),
    isPhone,
    // on a phone (THE BOOK ON A PHONE): the room under the top bar and over the sheets and the tab bar, as the build's own
    phoneArea: PHONE_BOOK ? () => ({ left: phone.left(), top: phone.top(), right: innerWidth - phone.right(), bottom: innerHeight - phone.bottom() - 8 }) : null,
  });
  if (!phone && FLOW_ON && ctx.store) {
    picker = createPicker({
      stage, ctx, store: ctx.store, st: pst, root, say, pal: cpal,
      worn: (key) => { const p = cpal(); return p.on && p.colors[key] ? p.colors[key] : null; },
      commitColors,
      pick: (key, f) => commitColors('color', () => stage.setColor(key, f ? { name: f.label || f.name, hex: f.hex, url: f.url, custom: f.custom } : null)),
      unitOfSel: () => null, unitWord: () => 'unit', unitNo: () => '',   // no part is picked on a model here: a pick is the build's
      plateRow: () => null, showcaseHint: () => {}, regionWords,
      regionTabs: true,   // no region list on this tab: the picker offers the part type's regions itself (color-picker.js regionTabs)
      // the picker opened, closed or changed what it shows: itself, its offer card, and the picture's room beside it
      renderAll: () => { picker.renderPicker(); picker.placeFloat(); followSwap(); if (flowView) flowView.layout(); },
      phone: null,
    });
    addEventListener('resize', () => picker.placeFloat(), { signal });
    // Escape is the form's Back, then the picker's close (as in Colors); the focus goes back to the picture
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !pickerOpen()) return;
      if (pst.form) { e.preventDefault(); picker.closeForm(); return; }
      if (/^(input|select|textarea)$/i.test(e.target.tagName || '') && e.target.value) return;   // a search box clears itself first
      picker.closePicker();
    }, { signal });
  }
  /* THE FLOW'S FIRST-VISIT TIPS (Joey, 2026-12-09; js/ui/coach.js, as the Build tab's first unit): what the picture is, how
     to move in it, what a spool does, where the filter is. One at a time beside what it is about, each with Skip tips; the
     third goes when the visitor clicks a spool. Once per browser ('gen2-coach-flow'); never in a harness (?debug=) unless
     the address says ?firstrun=on. They replaced a block of notes under the picture and its "?" button */
  let coach = null;
  const FLOW_TIPS = 'gen2-coach-flow';
  function startFlowTips() {
    if (coach || phone || !flowView || coachSeen(FLOW_TIPS)) return;
    const q = (sel) => root.querySelector(sel);
    coach = startCoach([
      { title: 'Your build, by filament', text: 'Each spool is a filament in this build. Its band is as wide as the grams it carries, and ends at the parts it prints.', button: 'Next',
        target: () => q('#ws-flow .pf3-pill.chip') },
      { title: 'Move around it', text: 'Drag to move and scroll to zoom. Click a part for its name and weight, and to change its color.', button: 'Next',
        target: () => q('#ws-flow .pf3-pill.qty:not(.off)') },
      { title: 'Click a spool', text: 'A spool shows only the parts it prints, and opens its colors so you can swap that filament everywhere.', button: 'Next',
        target: () => q('#ws-flow .pf3-pill.chip'), done: () => st.filter.colors.size > 0 },
      { closing: true, title: 'Filter and Reset view', text: 'Filter narrows the picture by color or part type; Reset view brings you back to the start. A dashed band is too light to draw to scale: its grams are beside the part.', button: 'Got it', side: 'below',
        target: () => q('#ws-flow .pf-acts') },
    ], { root, phone: false, key: FLOW_TIPS, label: 'How to read the filament flow', onEnd: (how) => { coach = null; try { stage.track?.('firstrun:flowtips-' + how); } catch { /* counting only */ } } });
    coach.sync();
  }
  // the flow's modules arrive after the first draw: the 3D pane mounts then (desktop), the Flow list redraws (phone)
  if (flowReady) flowReady.then(() => {
    if (signal.aborted) return;
    if (!phone || PHONE_BOOK) {
      if (phone && st.view === 'flow') renderPanel();
      flowView = mountFlow(); flowView.update(); safe();
      /* the tips wait for the 3D flow to finish coming in (Joey, 2026-12-11: "maybe the tool tips appear after the load,
         otherwise i try to click them but they are frozen until loaded"); a window too small for it starts them at once */
      if (flowView.mode === 'flow3d' && flowView.ready) flowView.ready.then(() => { if (!signal.aborted) startFlowTips(); });
      else startFlowTips();
    }
    else if (st.view === 'flow') renderPanel();
  }).catch((e) => {   // a phone on Flow says so rather than waiting for ever (Terra 01a25715)
    console.warn('[parts] the filament flow did not load', e); flowFailed = true;
    if (!signal.aborted && phone && st.view === 'flow') renderPanel();
  });
  renderPanel(); renderInspector(); renderDock(); safe();
  /* a commit while this tab is open is a palette change or an undo of one (the store restores the palette beside the
     record): the chips and the "Print in" lines follow it, in the list and in the inspector's rows (renderPanel reads the
     snapshot the inspector's rows resolve against, so it goes first) */
  const unsub = ctx.store?.subscribe ? ctx.store.subscribe((state, why) => { if (why === 'adopt') return; if (picker) picker.afterStore(why); build = ctx.store.serialize(); renderPanel(); renderInspector(); if (picker) { picker.renderPicker(); picker.placeFloat(); } }) : null;

  return {
    onSelect(sel) { st.sel = sel; renderInspector(); if (phone) { if (sel) phone.open(insp); else phone.collapse(insp); phone.refresh(); safe(); } },
    unmount() { ac.abort(); if (coach) { coach.stop(); coach = null; } if (unsub) unsub(); stage.setSelected(null); stage.setSafeArea(null); if (phone) phone.destroy(); if (flowView) flowView.destroy(); root.remove(); },
  };
}

/* THE STAGE'S NODE FOR A ROW THE RENDERS DO NOT FIND (the filament flow's models, mountParts nodeOf): by the row's name,
   as generate.js names its nodes. A row matched by neither its render nor this draws as a plain block.
   The Glass Top Cover joined on 2026-12-08 (Joey, of the 4W in a Bold Workbench build: "glass top cover is like a cube?"):
   its node is GlassTopCover_<length>-<width> (generate.js), and its render is not the one the manifest names. */
export function flowNodeName(name) {
  let m;
  if ((m = /^GEN2 Essential Decor Faceplate - (.+)$/.exec(name))) return `Faceplate_Essential_${m[1].replace(/\./g, '')}`;
  if ((m = /^GEN2 Door Latch \(1H\) - (Left|Right)-Hinged Door$/.exec(name))) return `CabinetLatch_Side_${m[1] === 'Left' ? 'R' : 'L'}`;
  if ((m = /^GEN2 (\d+) K-cup Insert - (\dW)$/.exec(name))) return `KCupInsert_${m[1]}-${m[2]}`;
  if ((m = /^GEN2 (\d+) Glass Top Cover - (\dW)$/.exec(name))) return `GlassTopCover_${m[1]}-${m[2]}`;
  return null;
}

/* for the top bar's Parts badge: the printed-piece count of a build */
export function printCountOf(build) {
  if (!G) return 0;
  return bomRows(computeBom(build, G) || [], null).filter((r) => !r.hardware).reduce((n, r) => n + r.qty, 0);
}
