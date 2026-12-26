/* The Build workspace (phase 3: the Build rules), composed over the unchanged renderer.
 *
 * Layout per the brief §2 and the v4 artboard: top bar, the left Library (Add units / Build style), the right
 * Inspector ("This unit only", hugs its content), the centre toolbar (3D/2D, Measure, Explode, Reset, Undo/Redo,
 * the eraser, quality) and the Build Dock (status → the issue card, units, mm, "Pick colors" and, off a phone, "Get parts list").
 *
 * The record lives in the store (js/state/store.js); every rule is the planner's own, ported by copy
 * (js/rules/layout.js). Editing (Joey's decision 2026-10-12: everything the prototype tried):
 *   - ADD: pick a unit and a size, then click an amber "+" on the stage or on the 2D board - the SAME list
 *     (placementSpots, the board redesign 2026-10-16): spots where the planner's canPlace holds AND the layout stays
 *     showable with no new structural problem, that touch the build; one start spot on an empty build. Past either
 *     edge widens the build within the mount's cap; the grid always hugs the build (hug()).
 *   - MOVE: drag a selected unit on the stage (it snaps to a valid spot) or on the board (any free footprint, past
 *     the build's edges within the cap), the inspector's Move buttons, or the arrow keys; gravity settles anything
 *     left unsupported toward the mount surface
 *     (drop only, never adds parts - Undo puts it back).
 *   - REMOVE: the inspector's Remove, Delete, the eraser mode, or the context menu; gravity follows.
 *   - NEEDED CELLS: red spots where the planner's Fix structure would add a case; one click adds exactly that.
 *   - the issue card: every planner warning (unsupported, sag, bow, wall 0.5H top row, not in collection, won't
 *     print, cabinet interior, tabletop completion), the generator's own refusals, and the 80-unit cap; Show me,
 *     Fix structure, Grow top row to 1H. The problem units wear a dashed amber outline on both views.
 *   - per unit: type (any of the four units, js/rules/retype.js: Classic/Decor through convertProblem, a shelf or cabinet
 *     growing to a whole height or a tall one splitting into a stack of drawers), width/height steppers, closure, stoppers, lip,
 *     Gridfinity, Peek inside, Duplicate, Remove. Build style is build-wide, as before.
 * Product icons are the generated glyphs still (product-faithful previews are the next step of this phase).
 */
import { glyphEl, sizeGlyph, FACEK, DEFAULT_COLORS } from '../ui/glyph.js';
import { icon } from '../ui/icons.js';
import { el, makeToast, trapTab, sizeParts } from '../ui/dom.js';
import { topbar } from '../ui/topbar.js';
import { toolbar } from '../ui/toolbar.js';
import { attachHint, hideHint } from '../ui/hint.js';
import { startCoach, coachSeen } from '../ui/coach.js';   // the first-run tips (2026-12-07)
import { board } from '../ui/board.js';
import { isPhone, phoneChrome } from '../ui/phone.js';
import { buildName } from '../ui/names.js';   // the chip shows the name without GEN2, like the top bar
import { layoutRules } from '../rules/layout.js';
import { refusalReason, standUp, openCells, armedSpots, spotWords } from '../rules/stand.js';   // hand-written: layout.js is generated from the old planner
import { settleToward, settleWord } from '../rules/settle.js';
import { planRetype, applyRetype, describeRetype, isDrawerFill, plural } from '../rules/retype.js';   // the Type row's four units (2026-12-03)
import { flexRisks, flexAdvice } from '../rules/flex.js';   // where a build may flex under load (2026-12-03)
import { planFlexFix, applyFlexFix } from '../rules/flex-fix.js';   // the flex caution's one-click fix (2026-12-11)
import { replaceCandidates } from '../rules/replace.js';   // replace units by placing one (2026-12-03)
import { planWidth, applyWidth, planHeight, applyHeight, BIG } from '../rules/resize.js';   // Width +/- in the middle of a build (2026-12-11)
import { serializeBuild , unitName, cleanUnitName, UNIT_NAME_MAX, OWNABLE, ownsSetting, unitClosure, unitStoppers } from '../rules/schema.js';
import { generateManifest, isGridfinity, chipSizeOk, isChips, openBinSizeOk, isOpenBin, glassPlan, wantsGlass, GLASS_TOP } from '../generate.js';
import { panelBands } from '../ui/safe-area.js';   // the camera's free rectangle, measured from the panels (T5, 2026-12-12); stamped in pages.yml

/* `const GEN2` at a classic script's top level is a global LEXICAL binding: visible to modules by name, absent from globalThis */
// eslint-disable-next-line no-undef
const G = typeof GEN2 !== 'undefined' ? GEN2 : null;
const TT = globalThis.GEN2_TABLETOP;
const INSIDE = { 59: 45, 115: 101, 165: 151, 185: 171, 240: 226, 270: 256 };   // interior length per collection, mm
const FACE_LABEL = Object.fromEntries((G?.faceplateStyles || []).map((f) => [f.id, f.label]));
const CLUB = { edgelabel: 1, classicpro: 1, chevron: 1 };
const GLASS_SIZES = GLASS_TOP.widths.map((w) => w + 'W').join(' and ');   // "2W and 4W": the widths a glass board exists in
const UNIT_CAP = 80;   // the viewer's instruction cap (the plan's risk register: a Build warning, not a refusal)
const VIEWER_UT_LENGTHS = [59, 115, 165, 185, 240, 270];
/* WIDTH IN THE MIDDLE OF A BUILD (js/rules/resize.js, 2026-12-11): the rule Joey chose ("yes to the recommendations, both a
   and b"), on for everyone; ?widthpush=0 gives the old Width +/- back, to compare */
const WIDTH_PUSH = typeof location === 'undefined' || new URLSearchParams(location.search).get('widthpush') !== '0';
/* HEIGHT IN THE MIDDLE OF A BUILD (js/rules/resize.js planHeight, 2026-12-11): Width's rule for Height +/-; ?heightpush=0 gives the old path */
const HEIGHT_PUSH = typeof location === 'undefined' || new URLSearchParams(location.search).get('heightpush') !== '0';
const clone = (v) => JSON.parse(JSON.stringify(v));
const n = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
const sigOf = (m) => { const s = JSON.stringify(m); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16) + ':' + s.length; };
/* the hover hints (js/ui/hint.js): a bubble beside the panel with a clip of the control in use, img/hints/build-*.mp4 from
   tools/hint-clips.mjs (Joey 2026-10-23: "more video animations for when hovering over certain buttons to illustrate how
   they work"). The "+" spots are stage markers, not buttons, so placing is explained on the size tiles, where a visitor
   is before the spots exist. The control's own title is the touch screen's answer. */
/* each unit type in one line, under the type tiles (the Add units review, 2026-12-11): plain words from the catalog's own
   blurbs (G.fills[].blurb, still the tiles' tooltips) */
const TYPE_LINE = { classic: 'Handle printed in place. No assembly.', decor: 'Swappable faceplate and handle or knob.', shelf: 'An open shelf: a case and a shelf insert.', cabinet: 'A shelf with a door, hinges and latches.' };
/* a hint's clip in a window of its own, from "See how" (the Add units review: the hover clip covered the spots it describes,
   and a touch screen never hovers). The setup sheet's video window, with the planner's own clip in it */
function openClip(spec, signal) {
  const ret = document.activeElement;
  const veil = el('div', { id: 'ws-video', role: 'dialog', 'aria-modal': 'true', 'aria-label': spec.title });
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  const close = () => { veil.remove(); window.removeEventListener('keydown', onKey, true); if (ret && typeof ret.focus === 'function' && document.contains(ret)) { try { ret.focus(); } catch { /* gone */ } } };
  window.addEventListener('keydown', onKey, true);
  const video = el('video', { src: spec.video, muted: true, loop: true, autoplay: true, playsinline: true, 'aria-hidden': 'true' }); video.muted = true; video.play?.().catch(() => {});
  const x = el('button.x', { type: 'button', 'aria-label': 'Close the clip', onclick: close }, [icon('x', { size: 16 })]);
  const box = el('div.vbox.glass.clip', {}, [el('div.vhead', {}, [el('b', { text: spec.title }), x]), el('div.vframe', {}, [video]), spec.text ? el('div.vfoot', {}, [el('span', { text: spec.text })]) : null].filter(Boolean));
  veil.appendChild(box);
  veil.addEventListener('click', (e) => { if (e.target === veil) close(); });
  trapTab(veil, box);
  document.body.appendChild(veil);
  signal?.addEventListener('abort', () => { video.pause(); close(); }, { once: true });   // the workspace leaving takes its clip with it (Sol 01a267a0)
  x.focus();
}
const HINTS = {
  place: { title: 'Place a unit', text: 'Click a size, then a yellow + on the model puts one there. Stop placing or Esc ends it.', video: 'img/hints/build-place.mp4' },
  fill: { title: 'Fill all', text: 'A 1W case in every red slot at once, so the build can stand or hang. One Undo takes them out again.', video: 'img/hints/build-fill.mp4' },
  sidecovers: { title: 'Side covers', text: 'The panels on the build’s outer walls. Off leaves the case sides open and takes them off the parts list; On brings them back.', video: 'img/hints/build-sidecovers.mp4' },
};
/* what each Build style heading means, in the builder's words (2026-11-23): the hover bubble and the "?" note show the same
   text. Each one is the parts list's own wording for that part (js/rules/bom.js, js/catalog/data.js), shortened. */
const STYLE_HINTS = {
  drawertype: { title: 'Drawer type', text: 'Classic drawers have their handle printed in place: no assembly, no extra parts. Decor drawers take a separate faceplate and a handle or knob, so they can be restyled. A choice here converts every drawer; one that can’t change says why.' },
  faceplate: { title: 'Decor faceplate', text: 'The front of every Decor drawer. A faceplate fits the same size of Decor drawer in every collection. EdgeLabel and Classic Pro take printed labels.' },
  closures: { title: 'Closures', text: 'Magnets hold each drawer shut: two disc magnets per drawer (10×2 or 6×2 mm), bought separately. Push-Click opens a drawer with a push: a bought PR-001 latch in the case’s back wall and a printed set, one per drawer. Not for wall builds.' },
  stoppers: { title: 'Stoppers', text: 'A Left and Right pair for each 1W of drawer width stops a drawer from pulling all the way out. They snap into the base of the case above. Optional, but recommended.' },
  backcover: { title: 'Back cover', text: 'An optional plate that clips in behind each Decor faceplate to close the open front of the drawer. Take the drawer’s tear-away front out first. Included in the faceplate download.' },
  decordrawers: { title: 'Decor drawers', text: 'Standard is the plain Decor drawer. Gridfinity gives it a base for Gridfinity bins, in the 115 to 270 collections at 1H, 1.5H and 2H. A choice here sets every Decor drawer.' },
  doorstyle: { title: 'Door style', text: 'The door on every cabinet in the build: all cabinets share one style, as all drawers share one faceplate style. Chevron is in the Club, or sold on its own. More styles are coming.' },
  handles: { title: 'Handles and knobs', text: 'The handle on Decor faceplates that take one, and the grip on each cabinet door: a knob on a 1H door, a handle on a taller one. One choice dresses both.' },
  sidecovers: HINTS.sidecovers,
  feet: { title: 'Feet', text: 'Feet for a tabletop build, in the slots under the bottom row. Print them in TPU, or buy adhesive rubber feet instead: the same count, in the same spots.' },
  topcover: { title: 'Top cover', text: 'Standard covers are two printed layers that lock the top cases together. A glass top is a printed frame on a top case with a tempered glass cutting board resting on it, for a 2W or 4W case on a 240 mm tabletop build. Boards are a little wider than their case, so at most 3 sit side by side. Click a case to give only that one glass or covers.' },
};
/* ONE PLAIN LINE UNDER EACH HEADING (2026-12-08, the new-visitor review: every meaning sat behind a "?" or a hover, and a
   hover does not exist on a phone). What the thing is, in a dozen words; the "?" keeps the longer note. */
const STYLE_LINES = {
  drawertype: 'Classic has its handle printed in. Decor takes a faceplate and a handle you can restyle.',
  faceplate: 'The front of every Decor drawer. EdgeLabel and Classic Pro take printed labels.',
  closures: 'Holds each drawer shut.',
  stoppers: 'Stop a drawer pulling all the way out. Recommended.',
  backcover: 'Closes the open front behind the faceplate.',
  decordrawers: 'Standard, or a base for Gridfinity bins.',
  doorstyle: 'The door on every cabinet. Essential is free.',
  handles: 'One choice for every handle and knob.',
  sidecovers: 'Panels on the build’s outer walls.',
  feet: 'Under the bottom row of a tabletop build.',
  topcover: 'What closes the top of the build: printed covers, or glass.',
};
/* THE CLUB, SAID WHERE IT IS CHOSEN (Joey 2026-12-08: "if we have club here we need a clear path for the user to know how to
   get these faceplates, like what does club mean and where do i go to get it?"). A Club design is paid: in the Club
   membership (Printables or Thangs; "cults sells the series individually, no membership there"), or its series bought on
   its own from any of the three stores. The join links are the end card's (index.html); a series' page is the Parts
   list's own (data.js LINK_OVERRIDES through partLinks), keyed by the page title below. */
const CLUB_JOIN = [['Printables', 'https://www.printables.com/@Jerrari#join.@Jerrari.893'], ['Thangs', 'https://thangs.com/designer/Jerrari/memberships']];
const CLUB_SERIES = {
  face: { edgelabel: 'GEN2 Decor - Faceplates - EdgeLabel Series', classicpro: 'GEN2 Decor - Faceplates - Classic Pro Series', chevron: 'GEN2 Decor - Faceplates - Chevron Series' },
  door: { chevron: 'MODULITH Chevron Cabinet Doors' },
};
const STORE_KEY = 'gen2-link-store';   // the Parts list's download-site choice (parts.js), read so "buy it on its own" opens the same store
// eslint-disable-next-line no-undef
const PART_LINKS = typeof partLinks === 'function' ? partLinks : null;   // the catalog's link resolver, a classic-script global
/* the pages a Club series is sold on by itself: the chosen store's first, real pages only (never a search) */
function seriesStores(kind, key) {
  const name = CLUB_SERIES[kind] && CLUB_SERIES[kind][key]; if (!name || !PART_LINKS) return [];
  let list = []; try { list = (PART_LINKS(name).stores || []).filter((x) => x.exact); } catch { list = []; }
  let pick = null; try { pick = localStorage.getItem(STORE_KEY); } catch { /* private mode */ }
  return [...list.filter((x) => x.id === pick), ...list.filter((x) => x.id !== pick)];
}
/* one page by its catalog title (the Glass Top Coffee Station Kit): the chosen store's, else the first real one */
function seriesPage(name) {
  if (!name || !PART_LINKS) return null;
  let list = []; try { list = (PART_LINKS(name).stores || []).filter((x) => x.exact); } catch { list = []; }
  let pick = null; try { pick = localStorage.getItem(STORE_KEY); } catch { /* private mode */ }
  return (list.find((x) => x.id === pick) || list[0] || {}).url || null;
}
/* door styles still being designed that the catalog has no id for yet (Joey 2026-11-23: Classic, Classic Pro and EdgeLabel
   doors are to come); a catalog id, when it is added, takes over the tile */
const DOOR_SOON = [['classic', 'Classic']];

/* the load check's remembered choice (2026-12-07, Joey: "hidden by default"): '1' shows the flex marks, anything else hides them */
const FLEX_KEY = 'gen2-load-check';
const flexPref = () => { try { return localStorage.getItem(FLEX_KEY) === '1'; } catch { return false; } };
const saveFlexPref = (on) => { try { if (on) localStorage.setItem(FLEX_KEY, '1'); else localStorage.removeItem(FLEX_KEY); } catch { /* private mode */ } };

export function mountBuild(stage, ctx) {
  const ac = new AbortController();   // every window/document listener the workspace adds, dropped on unmount
  const signal = ac.signal;
  const store = ctx.store;
  const S = () => store.state;
  const R = () => store.rules();
  const length = Number(S().length || stage.manifest?.collection || 185);
  const st = {
    tab: 'add', collapsed: false,
    unit: S().fill || 'decor', gf: 'standard', addSize: `${S().selected?.w || 1}x${S().selected?.h || 1}`, armed: false, key: null,   // key: which spot the keyboard is on while placing (keyShow)
    view: '3d', eraser: false, sel: null, selId: ctx.memo.buildSel ?? null, issuesOpen: false, stageErrors: null, peeking: null, menu: null, chosen: null, pulse: null,
    flexOn: flexPref(),   // the load check (2026-12-07): off by default, remembered per browser
    explained: new Set(),   // the Build style headings whose "?" note is open, kept across re-renders
    moreOpen: new URLSearchParams(location.search).get('more') === 'open',   // Build style's "More options" fold (a harness opens it: ?more=open)
    clubOpen: false, otherStores: null,   // the Club card opened from its line; the one series ("face:chevron") whose other stores are shown
  };
  /* product icons read the LIVE palette, so the tiles, the inspector thumbnail and the model agree */
  const hex = (key, fallback) => { try { return stage.activeHex(key) || fallback; } catch { return fallback; } };
  const frontFor = (fill) => fill === 'classic' ? hex('Drawer', DEFAULT_COLORS.front) : hex('Faceplate:FACE', hex('Faceplate', DEFAULT_COLORS.front));
  const colors = {   // getters, so `{ ...colors }` spreads live values
    get body() { return hex('Case', DEFAULT_COLORS.body); },
    get front() { return frontFor(st.unit); },
    get handle() { return hex('Handle', DEFAULT_COLORS.handle); },
    get lb() { return hex('Label', DEFAULT_COLORS.lb); },
    get lt() { return DEFAULT_COLORS.lt; },
  };

  const root = el('div', { id: 'ws' });
  document.body.appendChild(root);
  const { say, soon } = makeToast(root);
  /* a product-faithful preview (the stage renders one unit from the real GLBs): the generated glyph stands in until the
     image is ready, and stays when there is no model for it (Cabinet; a part missing from the library) */
  const previews = new WeakMap();   // holder -> its spec, so a new quality tier repaints the pictures in place (onQuality)
  function preview(glyphNode, spec, cls = '') {
    const holder = el('div.pv' + (cls ? '.' + cls : ''), {}, [glyphNode]);
    if (!stage.thumb) return holder;
    previews.set(holder, spec);
    paintPreview(holder, spec);
    return holder;
  }
  function paintPreview(holder, spec) {
    stage.thumb(spec).then((url) => { if (url && holder.isConnected !== false) holder.replaceChildren(el('img', { src: url, alt: '' })); }).catch(() => {});
  }
  const top = topbar(stage, { ...ctx, active: 'build', say, soon, signal });
  root.prepend(top);
  const baseName = () => (ctx.builds ? ctx.builds.name : ctx.kitTitle || stage.manifest?.title || 'Workbench build');   // the build store's name (a rename shows at once)
  const nameEl = top.querySelector('#ws-switch > .chip-btn > span');
  /* THE PARTS DRAWER (M2, 2026-11-05, behind ?partsdrawer=1; js/parts-drawer/editor.js): the third Decor drawer variant, its
     generated body on the stage, and the compartment editor that takes over the Library, the Inspector, the toolbar and the
     Dock while a drawer is being edited. Null without the flag (ctx.partsDrawer, loaded by app.js only with it, 2026-11-08):
     every branch on `pd` below is then the planner as it was. */
  const pd = ctx.partsDrawer ? ctx.partsDrawer.partsDrawerTools(stage, { onStart: editStopped, onStop: editStopped, open: () => st.peeking, store, say, root, length: () => length, edit: (fn, why, o) => edit(fn, why, o), select: (id) => select(id), renderAll: () => renderAll() }) : null;
  const editing = () => !!pd && pd.editing != null;

  /* ---------------- the record ↔ the stage ---------------- */
  let lastSig = null, syncing = false, unmounting = false, queue = Promise.resolve();
  /* Measure is the visitor's: the finished step a regenerate lands on shows the W/H/L callouts by itself (an edit switched
     them on, the phone check, 2026-10-17), so the choice is kept here, from the toolbar's own button, and put back after
     every regenerate; a snapshot taken before the update lost a toggle made while it ran (Sol 01a14b32) */
  let measureOn = false;
  const tryGen = (rec) => { try { return generateManifest(rec); } catch (e) { return { manifest: null, errors: [String((e && e.message) || e)] }; } };
  /* what the STAGE shows (2026-10-21): a build with gaps under part of it is an in-progress preview - ghost slots, no
     instructions - rather than a refusal (generate.js opts.voids). The placement judge below asks the same, and keeps new
     placements from opening a gap of their own by counting the open cells (openCells) */
  const tryShow = (rec) => { try { return generateManifest(rec, { voids: true }); } catch (e) { return { manifest: null, errors: [String((e && e.message) || e)] }; } };
  { const g = tryShow(store.serialize()); lastSig = g.manifest ? sigOf(g.manifest) : null; }   // the stage's own view of it
  /* every settled change: regenerate the scene when the manifest changed; an unshowable layout keeps the last good
     scene and lands its reasons in the issue card (the board always shows the true state) */
  /* A record of another mount or length is not this stage's to show: the parts pool and the mount scene are fixed when
     the page boots (main.js PARTS_BASE, isWallBuild), and the setup sheet reloads the page on exactly these two changes.
     Its commit still reaches this subscriber in the 200 ms before the reload, and until 2026-10-19 the stage was asked to
     rebuild on it - the old pool answered 404 for every part of the new length, the rebuild threw, and skipToEnd stepped
     onto the half-mounted manifest (seen on a throttled software-rendered e2e run). The reload is the answer, so the sync
     waits for it: no update, no issue, lastSig untouched. */
  const otherScene = (rec) => !!stage.build && (rec.mount !== stage.build.mount || +rec.length !== +stage.build.length);
  function syncStage() {
    queue = queue.then(async () => {
      const rec = store.serialize();
      if (otherScene(rec)) { st.stageErrors = null; renderAll(); return; }   // an earlier layout's reasons are not this record's (Terra 01a1557b)
      /* THE BLANK SLATE (2026-12-07): no units is a state, not a layout the 3D view cannot show. Until now the last unit a
         visitor removed stayed drawn under "0 units", and a reload stopped on "Can't show this build yet". The stage hides
         what it holds (main.js setBlank) and the one starting "+" is measured from it; the next unit rebuilds the scene */
      if (!rec.placed.length) {
        st.stageErrors = null; lastSig = null;
        if (!stage.blank || stage.undrawn) { if (st.peeking != null) { stage.unpeek(); st.peeking = null; } measureOn = false; stage.setDims(false); stage.setBlank(true); }
        renderAll(); return;
      }
      const gen = tryShow(rec);
      if (!gen.manifest) { st.stageErrors = gen.errors || ['This layout can’t be shown.']; renderAll(); return; }
      st.stageErrors = null;
      const sig = sigOf(gen.manifest);
      if (sig !== lastSig || stage.undrawn) {   // undrawn: the last one's part files did not come, and its veil says so (main.js showBlocked)
        lastSig = sig; syncing = true;
        /* a peeked drawer stays open across the rebuild (Joey 2026-10-25: Standard -> Gridfinity on an open drawer loaded it
           closed under a "Close it" button that did nothing). The rebuild replaces every instance, so the stage's open
           drawer is let go first (its dims pills come back) and the same unit is peeked again on the new one */
        const peeked = st.peeking;
        if (peeked != null) stage.unpeek();
        try {
          const r = await stage.update(rec, gen);
          if (signal.aborted) { ctx.landed(r.ok, rec); return; }   // another tab is up by now
          if (S().placed.length) stage.setBlank(false);
          if (r.ok) { stage.skipToEnd(); stage.setDims(measureOn); }
          else if (!stage.undrawn) st.stageErrors = r.errors;
          underVeil();
        }
        finally { syncing = false; }
        if (st.selId != null && !stage.selectUnit(st.selId)) { st.selId = null; st.sel = null; }
        // still the peeked unit (a select or a removal during the await may have let it go - Terra 01a175a2); gone, or a
        // shelf now: the button says Peek inside again
        if (peeked != null && st.peeking === peeked) st.peeking = !st.stageErrors && stage.peekUnit(peeked, { hold: true }) ? peeked : null;
        if (pd) pd.afterUpdate();   // the rebuild replaced every drawer: the parts drawers' bodies, and the edited one's open state, go back on
      }
      renderAll();
      if (st.pulse && st.pulse.length) { if (st.view !== '2d') stage.pulseUnits(st.pulse); brd.flash(st.pulse); st.pulse = null; }
    }).catch((e) => { console.error(e); st.stageErrors = [String(e?.message || e)]; renderAll(); });
    return queue;
  }
  function underVeil() { if (phone && stage.undrawn) phone.collapse(); }   // an open sheet leaves its card no room
  const unsub = store.subscribe((state, why) => { if (why === 'adopt') return; renderAll(); syncStage(); });
  /* an option the stage applied itself (Build style's toggles regenerate on their own): take its record back
     into the store as one undo step, without a second regenerate */
  async function adopt() {
    if (stage.blank) return;   // the stage holds a hidden stand-in, not the record (the Build style controls are not offered then)
    const g = tryShow(stage.build); if (g.manifest) lastSig = sigOf(g.manifest);
    const keep = st.selId;
    store.load(stage.build, 'adopt'); st.selId = keep; S().selectedUnit = keep;
    if (signal.aborted) { ctx.landed(!stage.undrawn); return; }   // another tab is up by now
    /* a style swap rebuilds the stage itself, under an open drawer or door ("a remount brings new instances; Build re-opens
       what it was peeking at through peekUnit", main.js), but only syncStage re-opened it: after a faceplate pick the cabinet's
       door stood shut under "Close door" (the full pass's B4, 2026-12-12). Re-open it here too; one that can't be (gone, a
       shelf now) lets the button say Open again */
    if (st.peeking != null) st.peeking = stage.peekUnit(st.peeking, { hold: true }) ? st.peeking : null;
    stage.setDims(measureOn);   // the finished step the rebuild lands on shows the W/H/L callouts by itself: Measure stays the visitor's (as syncStage)
    underVeil();
    renderAll();
  }
  /* SETTLING (Joey, 2026-10-25, replacing the 2026-10-21 "drop only, hold what was already over a gap"): after every
     edit every unit slides toward the mount until it touches the mount or any unit on that side - js/rules/settle.js says
     the model and why nothing is held any more (a held centre column stranded a whole Under-Table build) */
  function settle(s, Rs) { return settleToward(s, Rs); }
  /* every edit is ONE undo step, gravity included (Astra: make the whole action one Undo step and show which units
     moved): the moved units are named in the toast, pulsed on the model and flashed on the board */
  /* THE BOARD HUGS THE BUILD (the 2D board redesign, Joey + Astra 2026-10-16): after every edit the grid is exactly the
     build's width - empty columns at either end are dropped and the build starts at x 0 - so the width cap measures the
     build itself and both views offer the same spots. Nothing downstream reads gridW (the BOM and the generator use the
     placed units); gaps INSIDE the build stay. */
  function hug(s) {
    if (!s.placed.length) return;
    const x0 = Math.min(...s.placed.map((p) => p.x));
    if (x0) for (const p of s.placed) p.x -= x0;
    s.gridW = Math.max(1, Math.max(...s.placed.map((p) => p.x + p.w)));
  }
  let settledNote = '';   // what the last edit's settle moved, for a caller that speaks after it (removeUnit)
  /* A DRAWER ADDED BY ANY EDIT TAKES THE BUILD'S CLOSURE (2026-11-10, a user's report via Joey: Closures was set to Magnets
     on a 3-drawer build, the nine drawers added after it had none, and the Parts list billed 6 magnet clips for 12 drawers).
     Since 2026-12-11 the build keeps its own closure and stoppers (schema.js followBuild), and the store applies them to
     every drawer that does not own its setting after every commit, so a drawer the structure fixer, Fill all or a settle
     adds follows too; duplicate copies its source's settings, own ones included. */
  function edit(fn, why = 'edit', { gravity = true } = {}) {
    let dropped = new Map(); settledNote = '';
    const r = store.commit((s, Rs) => {
      const out = fn(s, Rs);
      if (gravity) dropped = settle(s, Rs);
      hug(s); return out;
    }, why);
    if (dropped.size) {
      const s = S();
      const names = [...dropped.keys()].map((id) => { const u = s.placed.find((p) => p.id === id); return `${u ? `${u.w}W·${u.hh / 2}H` : 'unit'} (unit ${s.placed.indexOf(u) + 1})`; });
      settledNote = `${names.join(', ')} ${settleWord(s)}`;
      say(`Settled · ${settledNote} · one Undo puts it all back.`);
      st.pulse = [...dropped.keys()];
    }
    return r;
  }
  /* a trial on a clone: the layout stays showable, no structural problem appears that is not there already, and
     the unit in question has none (the prototype's rule; bow is advisory and never blocks) */
  const problems = (s, Rs) => { const set = new Set(); for (const u of Rs.unsupportedUnits()) set.add('u:' + u.id); for (const id of Rs.sagRisks()) set.add('s:' + id); for (const id of Rs.wallTopHalfHeight()) set.add('w:' + id); return set; };
  function judge(trialFn, id, selected) { return judgeWhy(trialFn, id, selected) === null; }
  /* the same trial, saying WHY it refuses (2026-10-20, the coworker's question): null when the trial passes, else the
     code refusalReason() takes - 'fit' (the trial itself said no), the first new problem's key prefix ('s' sag, 'u'
     unsupported, 'w' wall-top 0.5H), 'v' (it would open an empty slot: a column with nothing under it, which the
     planner's both-ends rule misses), or 'gen' (the generator could not build it). The generator is asked in the stage's
     mode (voids are slots, not refusals, 2026-10-21), so a build that already has empty slots still offers its spots */
  function judgeWhy(trialFn, id, selected) {
    const s = S(); const before = problems(s, R()); const open = openCells(s, R()).length;
    const t = clone(s); if (selected) t.selected = selected;
    const Rt = layoutRules(t, G, { tabletop: TT });
    if (trialFn(t, Rt) === false) return 'fit';
    Rt.syncTabletopGrid();
    for (const k of problems(t, Rt)) if (!before.has(k) || k.endsWith(':' + id)) return k.split(':')[0];
    if (openCells(t, Rt).length > open) return 'v';
    return tryShow(serializeBuild(t)).manifest ? null : 'gen';
  }
  const spotCache = new Map();
  const cacheKey = (tag) => tag + '|' + JSON.stringify(store.serialize());
  /* BUILDING PAST THE GRID'S EDGES (Joey, 2026-10-15: "I'd like to be able to build to the left of the starting drawer
     too, this was a limitation to our old grid"). A spot may sit up to one unit-width outside either edge. Taking it
     moves the whole build right by the columns it needs on the left (k) and widens the grid to `span`, never past the
     mount's width cap. Spots keep the LIVE grid's x, so a spot left of the build has a negative x. */
  // The growth is measured on what the build WOULD be - the units that stay plus the new footprint (Sol 01a14656): a
  // moving unit's old place does not count, and a stored gridW wider than the build (an older link) does not either.
  // k shifts the trial so the build starts at x 0 (it may be negative: empty columns on the left drop out), span is
  // its width; hug() then keeps the live grid exactly that.
  const grownFor = (x, w, s, Rs, moving = null) => {
    const others = s.placed.filter((p) => p.id !== moving);
    const lo = Math.min(x, ...others.map((p) => p.x)), hi = Math.max(x + w, ...others.map((p) => p.x + p.w));
    return hi - lo <= Rs.capW() ? { k: -lo, span: Math.max(1, hi - lo) } : null;
  };
  /* GROWING DOWN (Joey, 2026-10-21): a hanging build (wall, under the table) hangs from its top row, so a spot may also
     reach below the bottom row; taking it adds the rows it needs, never past the mount's height cap. The rows go on at the
     bottom, so no y moves. tallFor returns the grid height the footprint needs, or null past the cap; lastY is the last
     top row a spot may start on (a hanging build's: the bottom edge). A tabletop grows upward by itself
     (syncTabletopGrid's headroom), so its height never changes here. */
  const tallFor = (y, hh, s, Rs) => {
    const need = Math.ceil((y + hh) / 2);
    if (s.mount === 'tabletop' || need <= s.gridH) return s.gridH;
    return need <= Rs.capH() ? need : null;
  };
  const lastY = (s, hh) => (s.mount === 'tabletop' ? s.gridH * 2 - hh : s.gridH * 2);
  function growTo(t, k, span, gh = t.gridH) { if (k) for (const p of t.placed) p.x += k; t.gridW = span; t.gridH = Math.max(t.gridH, gh); }
  function addSpots(w, hh, fill) {
    const key = cacheKey(`add ${w}x${hh} ${fill}`); if (spotCache.has(key)) return spotCache.get(key);
    const s = S(), Rs = R(); const out = [];
    for (let y = 0; y <= lastY(s, hh); y++) for (let x = -w; x <= s.gridW; x++) {
      const g = grownFor(x, w, s, Rs); if (!g) continue;
      const gh = tallFor(y, hh, s, Rs); if (gh === null) continue;
      if (!g.k && g.span <= s.gridW && gh === s.gridH) {   // inside the grid, as before
        if (!Rs.canPlace(x, y, w, hh)) continue;
        if (judge((t) => { t.placed.push({ id: t.nextId++, x, y, w, hh, fill, shelves: 0 }); }, s.nextId)) out.push({ x, y });
        continue;
      }
      if (judge((t, Rt) => { growTo(t, g.k, g.span, gh); if (!Rt.canPlace(x + g.k, y, w, hh)) return false; t.placed.push({ id: t.nextId++, x: x + g.k, y, w, hh, fill, shelves: 0 }); }, s.nextId)) out.push({ x, y });
    }
    if (spotCache.size > 40) spotCache.clear(); spotCache.set(key, out); return out;
  }
  /* THE REFUSED CELLS (2026-10-20): the cells beside the build where the armed size FITS (canPlace, the cap) but the
     structural judge says no - Joey's coworker put a 1W over the middle of a 3W and got nothing. Each carries `why`
     (refusalReason's sentence), `below` (the unit it would rest on, when there is one) and `ends` (the offered spots at
     that unit's ends, for the chip's "Put it at the left end" action). An empty build has none. Same cache as the "+" list. */
  function refusedSpots(a = armedSize(), fill = st.unit) {
    const s = S(); if (!s.placed.length) return [];
    const key = cacheKey(`no ${a.w}x${a.hh} ${fill}`); if (spotCache.has(key)) return spotCache.get(key);
    const Rs = R(); const rows = s.gridH * 2; const offered = addSpots(a.w, a.hh, fill); const out = []; const occ = Rs.occupancy();
    const fromTop = s.mount !== 'tabletop';
    // only cells that REST on something: the mount surface, or a unit under at least one of the footprint's columns. A
    // cell floating beside the build (half a row up) is refused too, but nobody asks about it, and its disc would sit
    // next to a real "+" (the phone's tap-near-a-plus found that)
    const rests = (x, y) => (fromTop ? y === 0 : y + a.hh === rows) || Array.from({ length: a.w }, (_, i) => occ.has((x + i) + ',' + (fromTop ? y - 1 : y + a.hh))).some(Boolean);
    for (let y = 0; y <= lastY(s, a.hh); y++) for (let x = -a.w; x <= s.gridW; x++) {
      if (!rests(x, y) || offered.some((sp) => sp.x === x && sp.y === y) || !touchesBuild({ x, y }, a.w, a.hh, s.placed)) continue;
      const g = grownFor(x, a.w, s, Rs); if (!g) continue;
      const gh = tallFor(y, a.hh, s, Rs); if (gh === null) continue;   // past the height cap: no spot there in either view
      const why = judgeWhy((t, Rt) => { growTo(t, g.k, g.span, gh); if (!Rt.canPlace(x + g.k, y, a.w, a.hh)) return false; t.placed.push({ id: t.nextId++, x: x + g.k, y, w: a.w, hh: a.hh, fill, shelves: 0 }); }, s.nextId);
      if (why === null || why === 'fit') continue;   // 'fit' is a collision or the cap: no spot there in either view
      // the unit the footprint would rest on: the row toward the mount under the footprint's first cell
      const supRow = fromTop ? y - 1 : y + a.hh;
      const below = s.placed.find((p) => x >= p.x && x < p.x + p.w && supRow >= p.y && supRow < p.y + p.hh) || null;
      const ends = below ? offered.filter((sp) => sp.y === y && (sp.x === below.x || sp.x + a.w === below.x + below.w)).map((sp) => ({ x: sp.x, y: sp.y, side: sp.x === below.x ? 'left' : 'right' })) : [];
      out.push({ x, y, kind: 'no', code: why, why: refusalReason(why, { w: a.w, below: below ? below.w : null, hanging: fromTop }), ends });
    }
    if (spotCache.size > 40) spotCache.clear(); spotCache.set(key, out); return out;
  }
  /* ONE PLACEMENT CALCULATION for both views (Astra, the redesign): may a w x hh footprint sit at (x, y) in the LIVE
     grid's columns, the grid widening past either edge within the mount's cap? `moving` names a unit whose own cells do
     not count. Collisions and the mount's bounds only: a move may leave the build incomplete for a while (gravity
     settles it, the Dock says what is left). Returns the growth { k, span } or null. */
  function fitAt(x, y, w, hh, moving = null, s = S()) {
    const Rs = layoutRules(s, G, { tabletop: TT }); const g = grownFor(x, w, s, Rs, moving); if (!g) return null;
    if (!g.k && g.span <= s.gridW) return Rs.canPlace(x, y, w, hh, moving) ? g : null;
    const t = clone(s); const Rt = layoutRules(t, G, { tabletop: TT }); growTo(t, g.k, g.span);
    return Rt.canPlace(x + g.k, y, w, hh, moving) ? g : null;
  }
  /* a spot touches the build: beside a unit, or on or under one (gaps inside the build touch both sides) */
  const touchesBuild = (sp, w, hh, placed) => placed.some((p) => ((p.x + p.w === sp.x || sp.x + w === p.x) && sp.y < p.y + p.hh && p.y < sp.y + hh)
    || ((p.y === sp.y + hh || p.y + p.hh === sp.y) && sp.x < p.x + p.w && p.x < sp.x + w));
  /* THE "+" SPOTS, the same list for the 3D view and the 2D board: the valid spots (addSpots - the full footprint, support,
     the generator) that touch the build; an empty build gets ONE starting position, the mount edge's first column */
  function placementSpots(a = armedSize(), fill = st.unit) {
    const s = S(); const all = addSpots(a.w, a.hh, fill);
    if (!s.placed.length) {
      const edgeFirst = (p, q) => p.x - q.x || (s.mount === 'tabletop' ? q.y - p.y : p.y - q.y);
      const start = all.filter((sp) => sp.x >= 0).sort(edgeFirst)[0] || all.slice().sort(edgeFirst)[0];
      return start ? [start] : [];
    }
    return all.filter((sp) => touchesBuild(sp, a.w, a.hh, s.placed));
  }
  /* THE REPLACE SPOTS (2026-12-03, js/rules/replace.js; Joey: "replace multiple small drawers with a large cabinet or
     shelf? both in 3d and 2d"): footprints over whole units that the armed size would take the place of, kept where the
     placement's own trial passes with those units gone (structure, no new empty slot, the generator). kind 'swap', with
     `covers` (the ids that go). The same list for both views; a click on its marker replaces, one Undo puts them back. */
  function swapSpots(a = armedSize(), fill = st.unit) {
    const s = S(); if (!s.placed.length) return [];
    const key = cacheKey(`swap ${a.w}x${a.hh} ${fill}`); if (spotCache.has(key)) return spotCache.get(key);
    const out = [];
    for (const c of replaceCandidates(s, a.w, a.hh, fill)) {
      const why = judgeWhy((t) => { t.placed = t.placed.filter((p) => !c.covers.includes(p.id)); t.placed.push({ id: t.nextId++, x: c.x, y: c.y, w: a.w, hh: a.hh, fill, shelves: 0 }); }, s.nextId);
      if (why === null) out.push({ x: c.x, y: c.y, kind: 'swap', covers: c.covers });
    }
    if (spotCache.size > 40) spotCache.clear(); spotCache.set(key, out); return out;
  }
  /* ONE MOVE CHECK for every way of moving (the board's drag preview, the arrow keys and Move buttons, the move itself,
     the 3D drag's targets - Sol 01a14656): collisions and the mount's bounds and width cap (fitAt) - nothing else (Joey,
     2026-10-25: "allow drops anywhere that doesn't collide or leave the board; the settle decides the final position").
     The earlier refusal "it would leave a unit without support" is gone: dragging a top-row unit below the stack now just
     works - everything above settles up and the dropped unit hangs at the bottom. `sel` gives the trial the moving unit's
     own headroom (the 3D drag's frame). Returns { g, rests, y }: `rests` - the settle left the unit where it was put;
     `y` - where it settles (in the trial's frame - the board's drag preview draws there, so the ghost shows the final position). */
  function moveCheck(u, x, y, sel = null) {
    const s0 = sel ? (() => { const t = clone(S()); t.selected = sel; layoutRules(t, G, { tabletop: TT }).syncTabletopGrid(); return t; })() : S();
    if (!grownFor(x, u.w, s0, layoutRules(s0, G, { tabletop: TT }), u.id)) return { why: `The build is already as wide as this mount allows (${R().capW()}W).` };
    // below a hanging build the grid grows down for the move, as it does for a placement there (the height cap says no)
    const gh = tallFor(y, u.hh, s0, layoutRules(s0, G, { tabletop: TT }));
    if (gh === null) return { why: `The build is already as tall as this mount allows (${R().capH()}H).` };
    const s1 = gh > s0.gridH ? (() => { const t = clone(s0); t.gridH = gh; return t; })() : s0;
    const g = fitAt(x, y, u.w, u.hh, u.id, s1); if (!g) return { why: 'Can’t move there · another unit is in the way.' };
    const t = clone(s1); const Rt = layoutRules(t, G, { tabletop: TT });
    if (sel) Rt.syncTabletopGrid();
    growTo(t, g.k, g.span); const p = t.placed.find((q) => q.id === u.id); p.x = x + g.k; p.y = y;
    // the units the drop is put AGAINST on its mount side (hanging: the ones it hangs under; tabletop: the ones it stands on)
    const hanging = t.mount !== 'tabletop';
    const over = (q) => q.id !== u.id && q.x < p.x + p.w && p.x < q.x + q.w;
    const against = t.placed.filter((q) => over(q) && (hanging ? q.y + q.hh === y : q.y === y + u.hh));
    settle(t, Rt);
    // `keeps`: the settle moved things, but the unit still sits against those same units (2026-12-11)
    const keeps = against.length > 0 && against.every((q) => (hanging ? p.y === q.y + q.hh : p.y + p.hh === q.y));
    return { g, gh, rests: p.y === y, keeps, y: p.y };
  }
  /* the moving unit's own headroom (tabletop: room above the build for ITS height), as moveSpots and moveTo's exact
     path use: sel for the trial, delta = the extra half-rows that frame adds on top */
  function dragFrame(u) {
    const sel = { w: u.w, h: u.hh / 2 };
    const t0 = clone(S()); t0.selected = sel; layoutRules(t0, G, { tabletop: TT }).syncTabletopGrid();
    return { sel, delta: t0.gridH * 2 - S().gridH * 2 };
  }
  function moveSpots(u) {
    const key = cacheKey(`move ${u.id}`); if (spotCache.has(key)) return spotCache.get(key);
    const s = S(); const out = [];
    const sel = { w: u.w, h: u.hh / 2 };
    const t0 = clone(s); t0.selected = sel; layoutRules(t0, G, { tabletop: TT }).syncTabletopGrid();   // headroom for the unit's own height
    const rows = t0.gridH * 2; const u0 = t0.placed.find((p) => p.id === u.id);
    const delta = rows - s.gridH * 2;   // the trial grid's extra headroom shifts every y (tabletop); spots are reported in the LIVE grid's y
    // past either edge too, within the mount's cap (the redesign: a drag may take a unit beyond the build); a hanging build
    // also just below its bottom row (the grid grows down, as for a placement there)
    const lastRow = s.mount === 'tabletop' ? rows - u.hh : rows;
    for (let y = 0; y <= lastRow; y++) for (let x = -u.w; x <= t0.gridW; x++) {
      if (x === u0.x && y === u0.y) continue;
      // the shared check. The 3D view draws the spots where the unit rests (it cannot show a drop from above), and since
      // 2026-12-11 (Joey: an under-table 4W could not be dragged below the two 0.5H drawers hanging under it) the ones where
      // the settle moves things but the unit stays against the units it was put under (or on): it goes below them, they
      // close up toward the mount into the place it left
      const c = moveCheck(u, x, y, sel); if (c.g && (c.rests || c.keeps)) out.push({ x, y: y - delta });
    }
    if (spotCache.size > 40) spotCache.clear(); spotCache.set(key, out); return out;
  }
  /* THE EMPTY SLOTS as red spots (the prototype's "needed cells"; 2026-10-21: the cases "Fill all" would add, standUp, which
     keeps the layout and fills each open column, rather than the old Fix structure's gravity): one click adds exactly
     that. A build whose layout floats as a whole has no open cells and keeps the old Fix structure's spots */
  function neededSpots() {
    const s = S();
    if (openCells(s, R()).length) {
      const t = clone(s); const Rt = layoutRules(t, G, { tabletop: TT }); const r = standUp(t, Rt);
      return t.placed.filter((p) => r.ids.includes(p.id)).map((p) => ({ x: p.x, y: p.y, w: p.w, hh: p.hh, kind: 'need' }));
    }
    if (!R().unsupportedUnits().length) return [];
    const t = clone(s); const Rt = layoutRules(t, G, { tabletop: TT }); Rt.fixStructure();
    return t.placed.filter((p) => p.id >= s.nextId).map((p) => ({ x: p.x, y: p.y, w: p.w, hh: p.hh, kind: 'need' }));
  }
  const majorityFill = () => { const c = {}; for (const u of S().placed) if (u.fill === 'classic' || u.fill === 'decor') c[u.fill] = (c[u.fill] || 0) + 1; return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || (st.unit === 'classic' ? 'classic' : 'decor'); };

  /* ---------------- actions ---------------- */
  const armedSize = () => { const [w, h] = st.addSize.split('x').map(Number); return { w, h, hh: h * 2 }; };
  function setPalette(unit, size) {
    st.unit = unit; if (size) st.addSize = size;
    const { w, h } = armedSize();
    store.commit((s, Rs) => { s.fill = unit; s.selected = { w, h }; Rs.growGridForHeight(h); }, 'palette');
  }
  function placeAt(x, y, size = armedSize(), fill = st.unit === 'decor' && st.gf === 'gridfinity' ? 'decor' : st.unit) {
    const Rs = R();
    if (!Rs.selectable(size.w, size.h) && !(size.hh && Rs.sizeExists(size.w, size.hh / 2, fill))) { say('That size is not available here.'); return; }
    const s0 = S(); const g = grownFor(x, size.w, s0, Rs);
    if (!g) { say(`The build is already as wide as this mount allows (${Rs.capW()}W).`); return; }
    const gh = tallFor(y, size.hh, s0, Rs);
    if (gh === null) { say(`The build is already as tall as this mount allows (${Rs.capH()}H).`); return; }
    if (!g.k && g.span <= s0.gridW && gh === s0.gridH) { if (!Rs.canPlace(x, y, size.w, size.hh)) { say('That spot is taken.'); return; } }
    else { const t = clone(s0); const Rt = layoutRules(t, G, { tabletop: TT }); growTo(t, g.k, g.span, gh); if (!Rt.canPlace(x + g.k, y, size.w, size.hh)) { say('That spot is taken.'); return; } }
    let id;
    edit((s) => {
      growTo(s, g.k, g.span, gh);   // past an edge: the build moves right and the grid widens (or, hanging, grows down), in the same undo step
      id = s.nextId++;
      const u = { id, x: x + g.k, y, w: size.w, hh: size.hh, fill, shelves: 0 };
      if (fill === 'decor' && st.gf === 'gridfinity' && s.fill === 'decor') u.variant = 'gridfinity';
      if (pd && fill === 'decor' && st.gf === 'parts' && s.fill === 'decor') u.variant = 'parts';   // the parts drawer (M2): the variant rule's third value
      if (fill === 'shelf') u.lip = 'front';   // a new shelf starts with its front lip (Joey 2026-10-28); the inspector's Lip takes it off
      s.placed.push(u); s.selectedUnit = id;
    }, 'add');
    st.selId = id; ctx.memo.buildSel = id;
  }
  /* replace the units a 'swap' spot covers with one of the armed size (2026-12-03): one undo step. A lone unit's own name
     carries over to what replaces it; what goes with the units (names, faceplate labels, compartment layouts) the toast
     names, so Undo is in reach when it matters */
  function replaceAt(sp, size = armedSize(), fill = st.unit) {
    // the spot must still be one the live build offers (Sol 01a23f20): a unit moved or resized since it was drawn, under the
    // same id, would otherwise be replaced outside the footprint shown, or past the placement's trial
    const same = (q) => q.x === sp.x && q.y === sp.y && q.covers.length === sp.covers.length && q.covers.every((id) => sp.covers.includes(id));
    if (!swapSpots(size, fill).some(same)) { say('Those units have changed · pick the spot again.'); return; }
    const s0 = S(); const gone = s0.placed.filter((p) => sp.covers.includes(p.id));
    if (gone.some((p) => p.id === st.peeking)) { stage.unpeek(); st.peeking = null; }
    const keepName = gone.length === 1 && gone[0].name ? gone[0].name : null;
    const lost = [gone.some((p) => p.label || (s0.labelAssign && s0.labelAssign[p.id])) ? 'labels' : '', gone.some((p) => p.partsLayout) ? 'compartment layouts' : '', !keepName && gone.some((p) => p.name) ? 'names' : ''].filter(Boolean);
    let id;
    edit((s) => {
      s.placed = s.placed.filter((p) => !sp.covers.includes(p.id));
      s.removedStoppers = s.removedStoppers.filter((k) => !sp.covers.includes(Number(k.split(':')[0])));
      if (sp.covers.includes(s.selectedUnit)) s.selectedUnit = null;
      // their faceplate labels go back to waiting for a drawer, now rather than at the next load's reconcile (Sol 01a23f20)
      if (s.labelAssign) for (const k of sp.covers) delete s.labelAssign[k];
      id = s.nextId++;
      const u = { id, x: sp.x, y: sp.y, w: size.w, hh: size.hh, fill, shelves: 0 };
      if (fill === 'decor' && st.gf === 'gridfinity' && s.fill === 'decor') u.variant = 'gridfinity';
      if (pd && fill === 'decor' && st.gf === 'parts' && s.fill === 'decor') u.variant = 'parts';
      if (fill === 'shelf') u.lip = 'front';
      if (keepName) u.name = keepName;
      s.placed.push(u); s.selectedUnit = id;
    }, 'replace');
    st.selId = id; ctx.memo.buildSel = id;
    const label = G.fills.find((f) => f.id === fill)?.label || fill;
    say(`✓ Replaced ${n(gone.length, 'unit')} with a ${size.w}W·${size.hh / 2}H ${label}${lost.length ? ` · their ${lost.join(' and ')} went with them` : ''} · Undo puts them back.`);
  }
  function moveTo(id, x, y, { exact = false } = {}) {
    const u = S().placed.find((p) => p.id === id); if (!u) return;
    // the shared move check first (a 3D drag's spot already passed it, in its own headroom frame)
    if (!exact) { const c = moveCheck(u, x, y); if (!c.g) { say(c.why); return; } }
    edit((s, Rs) => {
      const before = s.gridH * 2;
      if (exact) { s.selected = { w: u.w, h: u.hh / 2 }; Rs.syncTabletopGrid(); }   // headroom for the unit's own height (a stage spot may sit above the live grid)
      const ty = y + (s.gridH * 2 - before);
      const p = s.placed.find((q) => q.id === id);
      const gh = tallFor(ty, p.hh, s, Rs); if (gh === null) { say(`The build is already as tall as this mount allows (${Rs.capH()}H).`); return; }
      s.gridH = Math.max(s.gridH, gh);   // a drop below a hanging build adds its rows in this same undo step
      // the same calculation as the spots: past either edge within the cap; checked BEFORE anything changes
      const g = fitAt(x, ty, p.w, p.hh, p.id, s);
      if (!g) { say(grownFor(x, p.w, s, Rs, p.id) ? 'Can’t move there · another unit is in the way.' : `The build is already as wide as this mount allows (${Rs.capW()}W).`); return; }
      growTo(s, g.k, g.span);
      p.x = x + g.k; p.y = ty;
      if (exact) { const a = armedSize(); s.selected = { w: a.w, h: a.h }; }
    }, 'move');
  }
  function removeUnit(id) {
    const u = S().placed.find((p) => p.id === id); if (!u) return;
    if (st.peeking === id) { stage.unpeek(); st.peeking = null; }
    edit((s) => { s.placed = s.placed.filter((p) => p.id !== id); if (s.selectedUnit === id) s.selectedUnit = null; s.removedStoppers = s.removedStoppers.filter((k) => !k.startsWith(id + ':')); }, 'remove');
    if (st.selId === id) { st.selId = null; st.sel = null; ctx.memo.buildSel = null; stage.setSelected(null); }
    say(settledNote ? `Removed ${u.w}W·${u.hh / 2}H · ${settledNote} · Ctrl+Z puts it all back.` : `Removed ${u.w}W·${u.hh / 2}H · Ctrl+Z puts it back.`);
  }
  function duplicateUnit(id) {
    const u = S().placed.find((p) => p.id === id); if (!u) return;
    const spots = addSpots(u.w, u.hh, u.fill);
    if (!spots.length) { say('No free supported spot for a copy.'); return; }
    const near = spots.slice().sort((a, b) => (Math.abs(a.x - u.x) + Math.abs(a.y - u.y)) - (Math.abs(b.x - u.x) + Math.abs(b.y - u.y)))[0];
    let nid;
    edit((s, Rs) => { s.gridH = Math.max(s.gridH, tallFor(near.y, u.hh, s, Rs) || 0);   // a spot below a hanging build grows the grid down (hug() takes care of the width)
      nid = s.nextId++; const c = { ...clone(u), id: nid, x: near.x, y: near.y }; delete c.label; delete c.labelBadge; s.placed.push(c); s.selectedUnit = nid;
      // stoppers of its own come with it, pair by pair (a copy that follows the build takes the build's: store followBuild)
      if (ownsSetting(u, 'stoppers')) for (const k of [...s.removedStoppers]) { const [kid, col] = k.split(':'); if (+kid === id) s.removedStoppers.push(`${nid}:${col}`); } }, 'duplicate');
    st.selId = nid; ctx.memo.buildSel = nid;
  }
  function nudge(dir) {
    if (st.selId == null) return;
    // left and right go through the move calculation, so a unit can step past the build's edge (the redesign's
    // alternative to dragging: the arrow keys and the inspector's Move buttons); up and down stay the rules' nudge
    if (dir === 'left' || dir === 'right') { const u = S().placed.find((p) => p.id === st.selId); if (u) moveTo(u.id, u.x + (dir === 'left' ? -1 : 1), u.y); return; }
    edit((s, Rs) => { s.selectedUnit = st.selId; return Rs.nudgeSelected(dir); }, 'nudge');
  }
  function fixStructure() {
    const r = edit((s, Rs) => Rs.fixStructure(), 'fix', { gravity: false });
    say(`✓ Structure fixed · ${n(r.moved, 'unit')} moved${r.added ? `, ${n(r.added, 'support case')} added` : ''}.`);
  }
  /* FILL ALL (2026-10-21, Joey: "I don't mind having an auto fix button"): a 1W case in every empty slot, in the build's
     majority drawer type, nothing moved (standUp); one Undo takes them out */
  function fillGaps() {
    const r = edit((s, Rs) => standUp(s, Rs), 'fix', { gravity: false });
    say(`✓ ${n(r.added, 'empty slot')} filled with 1W cases · Undo takes them out.`);
  }
  /* THE FLEX CAUTION'S FIX (js/rules/flex-fix.js; Joey 2026-12-11, an under-table 4W with two 0.5H drawers under it:
     "reposition the narrower drawers above and wider below"): the worst flexing case that can move past the units on its
     loaded side, offered as the caution's button. Pressed, the generator has the last word, then it is one edit (the
     settle closes the narrow ones up toward the mount) and one Undo. */
  // the live record's plans are cached as the spots are (issues() runs several times a render, the inspector once per case)
  const flexPlan = (s, id) => {
    const live = s === S(), key = live ? cacheKey('flexfix ' + id) : null;
    if (live && spotCache.has(key)) return spotCache.get(key);
    const r = planFlexFix(s, (t) => layoutRules(t, G, { tabletop: TT }), id);
    if (live) { if (spotCache.size > 40) spotCache.clear(); spotCache.set(key, r); }
    return r;
  };
  function flexFixAction(s) {
    const order = { severe: 0, likely: 1, slight: 2 };
    for (const f of flexRisks(s).slice().sort((a, b) => order[a.level] - order[b.level])) {
      if (!flexPlan(s, f.id).ok) continue;
      const u = s.placed.find((q) => q.id === f.id);
      return { id: f.id, label: s.mount === 'tabletop' ? `Put the ${u.w}W on top` : `Put the ${u.w}W below them`, run: () => flexFix(f.id) };
    }
    return null;
  }
  function flexFix(id) {
    const s0 = S(); const plan = flexPlan(s0, id);
    if (!plan.ok || !tryShow(serializeBuild(plan.t)).manifest) { say('That can’t be rearranged here any more · the layout changed.'); return; }
    const u = s0.placed.find((q) => q.id === id), size = `${u.w}W·${u.hh / 2}H`, k = plan.past.length;
    edit((s, Rs) => applyFlexFix(s, plan, Rs), 'fix');
    say(s0.mount === 'tabletop'
      ? `✓ The ${size} is on top of the ${n(k, 'unit')} that rested on it now · it no longer bows under them · one Undo puts it back.`
      : `✓ The ${size} hangs below the ${n(k, 'unit')} that hung from it now · it no longer bows under them · one Undo puts it back.`);
    st.pulse = plan.moved;
  }
  function fixWallTops() {
    const r = edit((s, Rs) => Rs.fixWallTops(), 'fix', { gravity: false });
    say(r ? `✓ Top row fixed · ${n(r.grown, 'case')} grown to 1H${r.moved ? `, ${n(r.moved, 'unit')} shifted down` : ''} · names and drawer contents kept.` : '⚠ Can’t grow the top row · the grid is already at its max height. Remove a row below, then try again.');
  }
  function convertAll(to) {
    const plan = R().planConversion(to);
    if (!plan.eligible.length) { say(plan.skipped.length ? `No drawer can change: ${plan.reasons.map((r) => r.text).join('; ')}` : 'Every drawer is already that type.'); return; }
    const ids = new Set(plan.eligible.map((p) => p.id));
    edit((s) => { s.placed.forEach((p) => { if (ids.has(p.id)) p.fill = to; }); }, 'convert', { gravity: false });
    const label = G.fills.find((f) => f.id === to)?.label || to;
    say(`✓ ${n(plan.eligible.length, 'drawer')} converted to ${label}${plan.skipped.length ? ` · ${plan.skipped.length} stay: ${plan.reasons.map((r) => r.text).join('; ')}` : ''}.`);
  }
  /* the Type row (2026-12-03, js/rules/retype.js): any of the four units, from any. Classic <-> Decor is the swap it always
     was (no trial: nothing structural changes). A change to or from a shelf or cabinet runs the placement's own trial
     first - a grown or split unit, or one that rests differently, must leave the build standing and showable */
  function setUnitFill(id, to) {
    const u = S().placed.find((p) => p.id === id); if (!u || u.fill === to) return;
    const plan = planRetype(S(), R(), id, to);
    if (!plan.ok) { say(plan.why); return; }
    const label = G.fills.find((f) => f.id === to)?.label || to;
    if (!(isDrawerFill(u.fill) && isDrawerFill(to))) {
      const code = judgeWhy((t, Rt) => { const p2 = planRetype(t, Rt, id, to); if (!p2.ok) return false; applyRetype(t, p2); }, id);
      if (code) { say(`Can’t make it a ${label} here · ${refusalReason(code, { w: u.w, hanging: S().mount !== 'tabletop' })}`); return; }
    }
    if (to === 'shelf' && st.peeking === id) st.peeking = null;   // a shelf has nothing to open
    // read before the edit: the store's unit is the object the edit changes
    const wasHH = u.hh, wasLabel = G.fills.find((f) => f.id === u.fill)?.label || u.fill;
    // a parts drawer's compartments are work someone did: when the change cannot keep them, the toast says so, Undo in reach
    const lostLayout = !!u.partsLayout && !(to === 'decor' || (to === 'classic' && u.variant === 'chips'));
    // an Open Bin drawer is Classic's own (retype.js drops it on the way to any other type): say so when it was drawn
    const lostBin = to !== 'classic' && isOpenBin(+S().length, u);
    const layoutNote = (lostLayout ? ' · its compartment layout went with it' : '') + (lostBin ? ' · Open Bin drawers are Classic only' : '');
    let ids = [];
    edit((s, Rs) => { const p2 = planRetype(s, Rs, id, to); ids = applyRetype(s, p2); }, 'convert', { gravity: plan.kind !== 'swap' });
    if (plan.kind === 'grow') say(`✓ Now a ${plan.pieces[0].hh / 2}H ${label} · ${plural(label)} come in whole heights, so it grew by ${(plan.pieces[0].hh - wasHH) / 2}H${layoutNote} · Undo puts it back.`);
    else if (plan.kind === 'split') say(`✓ Now ${n(ids.length, label)} stacked (${plan.pieces.map((q) => `${q.hh / 2}H`).join(' + ')})${layoutNote} · Undo puts the ${wasLabel} back.`);
    else if (lostLayout || lostBin) say(`✓ Now a ${label}${layoutNote} · Undo puts it back.`);
  }
  function resize(id, dw, dh) {
    const u = S().placed.find((p) => p.id === id); if (!u) return;
    const Rs = R(); const heights = Rs.heightsForFill(u.fill);
    const w = u.w + dw; let h = u.hh / 2;
    if (dh) { const i = heights.indexOf(h); h = heights[i + dh]; if (h == null) { say('No taller or shorter size for this unit.'); return; } }
    if (w < 1 || w > 4) return;
    if (!Rs.sizeExists(w, h, u.fill)) { say(`${w}W·${h}H ${G.fills.find((f) => f.id === u.fill)?.label || u.fill} isn’t in the ${S().length} lineup.`); return; }
    if (!Rs.fillFits(w, u.fill)) { say(Rs.fitProblem(w, u.fill) || 'That size won’t print on the selected printer.'); return; }
    if (WIDTH_PUSH && dw && !dh) { resizeWidth(u, w, dw); return; }
    if (HEIGHT_PUSH && dh && !dw) { resizeHeight(u, h * 2); return; }
    const hh = h * 2; const y = S().mount === 'tabletop' ? u.y + u.hh - hh : u.y;
    /* WIDER PAST THE BUILD'S EDGE (Joey, 2026-12-10: "i seem to be able to make this cabinet more narrow, but not wider"). The
       grid hugs the build after every edit, so a unit at its edge had no column to grow into and Width + was refused, while
       Width − worked. It is the move calculation's now (fitAt / growTo): the grid widens within the mount's cap, and a
       hanging build (wall, under the table) takes the rows a taller unit needs below it (tallFor), as a move does */
    const s0 = S(), gh = tallFor(y, hh, s0, Rs);
    if (gh === null) { say(`The build is already as tall as this mount allows (${Rs.capH()}H).`); return; }
    const t = clone(s0); t.gridH = Math.max(t.gridH, gh);
    /* wider: to the right, as before, or else to the LEFT when the right is taken and the left is free (Joey, 2026-12-10: a
       drawer at the build's left edge with a cabinet on its right "could just go wider in the opposite direction") */
    let x = u.x, g = fitAt(x, y, w, hh, u.id, t);
    if (!g && dw > 0) { x = u.x - dw; g = fitAt(x, y, w, hh, u.id, t); }
    if (!g) { say(grownFor(u.x, w, t, Rs, u.id) || grownFor(u.x - Math.max(dw, 0), w, t, Rs, u.id) ? 'No room for that size here, on either side · move it, or make room first.' : `The build is already as wide as this mount allows (${Rs.capW()}W).`); return; }
    const left = u.x - x;   // columns it grew to the left: its stoppers' column numbers move with it
    edit((s) => { s.gridH = Math.max(s.gridH, gh); growTo(s, g.k, g.span); const p = s.placed.find((q) => q.id === id); if (pd) pd.resized(p, w, hh); p.x = x + g.k; p.w = w; p.hh = hh; p.y = y;
      s.removedStoppers = s.removedStoppers.map((k) => { const [kid, col] = k.split(':').map(Number); return kid === id ? `${kid}:${col + left}` : k; }).filter((k) => { const [kid, col] = k.split(':').map(Number); return kid !== id || col < w; }); }, 'resize');
  }
  /* ?widthpush=1 (js/rules/resize.js says the rule): the planned change is made in ONE edit, which settles and hugs
     exactly as the plan's trial did, so what was judged is what lands. The toast says what moved and what is wrong, and
     every unit that changed pulses on both views. One Undo puts it all back. */
  function resizeWidth(u, w, dw) {
    const s0 = S(), hanging = s0.mount !== 'tabletop';
    const reason = (code) => refusalReason(code, { w, hanging }).replace(/\.$/, '');   // a clause between the toast's dots
    const r = planWidth(s0, (s) => layoutRules(s, G, { tabletop: TT }), u.id, dw, { show: (t) => !!tryShow(serializeBuild(t)).manifest });
    if (!r.ok) {
      // (a) a push too big to make unasked (Joey 2026-12-11): say what it would move, and offer it
      if (r.why === 'big') {
        const p = r.push, units = p.moved.length;
        const why = p.far > BIG.travel ? `a unit would settle ${p.far / 2}H ${hanging ? 'up' : 'down'}` : `${n(units, 'unit')} would move`;
        const at0 = JSON.stringify(store.serialize());   // the whole record the plan was made on (Sol 01a265af: not the units alone)
        say(`No room for ${w}W beside it · making room would be a big change (${why})`, { label: 'Make room anyway', run: () => {
          // only on the build it was planned for (the toast stays up for 8 s; an edit in between makes the plan stale)
          if (JSON.stringify(store.serialize()) !== at0) { say('The build has changed since · press Width + again.'); return; }
          landWidth(u, w, dw, p, S());
        } });
        return;
      }
      say(r.why === 'cap' ? `The build is already as wide as this mount allows (${R().capW()}W).`
        : r.why === 'room' ? `No room for ${w}W here, on either side${r.pushWhy ? ` · moving the units beside it would leave a problem: ${reason(r.pushWhy)}` : ''} · move it, or make room first.`
          : 'That size can’t be built here.');
      return;
    }
    landWidth(u, w, dw, r, s0);
  }
  /* one width change made: the edit (which settles and hugs as the plan's trial did), then the toast that says what moved
     and what is wrong, and the pulse on every unit that changed. (b) a ⚠ result whose `alt` is a sound push offers it in
     the toast, "Make room instead": that puts this change back (Undo) and makes the push, so one Undo still restores the
     build as it was before the click. */
  function landWidth(u, w, dw, r, s0) {
    const hanging = s0.mount !== 'tabletop';
    const reason = (code) => refusalReason(code, { w, hanging }).replace(/\.$/, '');
    const glassBefore = glassPlan(s0).ids.has(u.id);
    const before = new Map(s0.placed.map((p) => [p.id, `${p.w}W·${p.hh / 2}H`]));
    // its own undo step, never joined to an edit just before it (Sol 01a265af): "Make room instead" undoes exactly this
    store.flush();
    edit((s) => { const p = s.placed.find((q) => q.id === u.id); if (pd) pd.resized(p, w, p.hh); applyWidth(s, r.plan); }, 'resize');
    store.flush();
    const s1 = S(); const glassNow = glassPlan(s1).ids.has(u.id);
    const at1 = JSON.stringify(store.serialize());   // the whole record as this change left it (a snapshot: the store's record may be edited in place)
    const verb = dw > 0 ? 'Widened' : 'Narrowed';
    const bits = [`${verb} to ${w}W`];
    if (r.side === 'left') bits.push(dw > 0 ? 'grew to the left' : 'from its left end');
    if (r.kind === 'push') {
      const dir = r.plan.pushDir > 0 ? 'right' : 'left';
      bits.push(`moved ${r.sideways.map((id) => `${before.get(id)} (unit ${s1.placed.findIndex((p) => p.id === id) + 1})`).join(', ')} ${dir} to make room`);
    }
    const settled = r.moved.filter((id) => !r.sideways.includes(id));
    if (settled.length) bits.push(`${n(settled.length, 'unit')} settled`);
    if (glassNow !== glassBefore) bits.push(glassNow ? 'it takes a glass top now' : `standard covers on it now: glass boards come in ${GLASS_SIZES}`);
    if (r.kind === 'warn') bits.push(reason(r.code));
    const moved = r.moved.length > 0;
    if (r.side === 'left' || moved || r.kind === 'warn' || glassNow !== glassBefore) {
      const alt = r.kind === 'warn' && r.alt ? { label: 'Make room instead', run: () => {
        // only while this change is still the last thing done: Undo puts it back, then the push is made from there
        if (JSON.stringify(store.serialize()) !== at1) { say('The build has changed since · press Width + again.'); return; }
        store.flush(); store.undo(); landWidth(u, w, dw, r.alt, s0);
      } } : null;
      say(`${r.kind === 'warn' ? '⚠ ' : '✓ '}${bits.join(' · ')} · ${moved ? 'one Undo puts it all back' : 'Undo puts it back'}.`, alt);
      st.pulse = [u.id, ...r.moved];
    }
  }
  /* Height +/- (js/rules/resize.js planHeight): Width's rule turned upright. The unit grows away from the mount, pushing what
     is in the way after it; a push too big to make unasked is offered (a); a change that leaves a problem is made with the
     warning, never silently. One edit, one Undo, the same toast and pulse as Width. */
  function resizeHeight(u, hh) {
    const s0 = S(), hanging = s0.mount !== 'tabletop', H = `${hh / 2}H`;
    const reason = (code) => refusalReason(code, { w: u.w, hanging }).replace(/\.$/, '');
    const r = planHeight(s0, (s) => layoutRules(s, G, { tabletop: TT }), u.id, hh, { show: (t) => !!tryShow(serializeBuild(t)).manifest });
    if (!r.ok) {
      if (r.why === 'big') {
        const p = r.push;
        const why = p.far > BIG.travel ? `a unit would move ${p.far / 2}H ${hanging ? 'down' : 'up'}` : `${n(p.moved.length, 'unit')} would move`;
        const at0 = JSON.stringify(store.serialize());
        say(`No room for ${H} here · making room would be a big change (${why})`, { label: 'Make room anyway', run: () => {
          if (JSON.stringify(store.serialize()) !== at0) { say('The build has changed since · press Height + again.'); return; }
          landHeight(u, hh, p, S());
        } });
        return;
      }
      say(r.why === 'cap' ? `The build is already as tall as this mount allows (${R().capH()}H).`
        : r.why === 'room' ? `No room for ${H} here${r.pushWhy ? ` · moving the units ${hanging ? 'below' : 'above'} it would leave a problem: ${reason(r.pushWhy)}` : ''} · move it, or make room first.`
          : 'That size can’t be built here.');
      return;
    }
    landHeight(u, hh, r, s0);
  }
  function landHeight(u, hh, r, s0) {
    const hanging = s0.mount !== 'tabletop';
    const reason = (code) => refusalReason(code, { w: u.w, hanging }).replace(/\.$/, '');
    const glassBefore = glassPlan(s0).ids.has(u.id);
    const before = new Map(s0.placed.map((p) => [p.id, `${p.w}W·${p.hh / 2}H`]));
    const taller = hh > u.hh;
    store.flush();
    edit((s) => { const p = s.placed.find((q) => q.id === u.id); if (pd) pd.resized(p, p.w, hh); applyHeight(s, r.plan); }, 'resize');
    store.flush();
    const s1 = S(); const glassNow = glassPlan(s1).ids.has(u.id);
    const bits = [`${taller ? 'Taller' : 'Shorter'}: ${hh / 2}H`];
    const away = hanging ? 'down' : 'up';
    if (r.kind === 'push') bits.push(`moved ${r.plan.pushed.map((id) => `${before.get(id)} (unit ${s1.placed.findIndex((p) => p.id === id) + 1})`).join(', ')} ${away} to make room`);
    const settled = r.moved.filter((id) => !r.plan.pushed.includes(id));
    if (settled.length) bits.push(`${n(settled.length, 'unit')} settled`);
    if (glassNow !== glassBefore) bits.push(glassNow ? 'it takes a glass top now' : `standard covers on it now: glass boards come in ${GLASS_SIZES}`);
    if (r.kind === 'warn') bits.push(reason(r.code));
    const moved = r.moved.length > 0;
    if (moved || r.kind === 'warn' || glassNow !== glassBefore) {
      say(`${r.kind === 'warn' ? '⚠ ' : '✓ '}${bits.join(' · ')} · ${moved ? 'one Undo puts it all back' : 'Undo puts it back'}.`);
      st.pulse = [u.id, ...r.moved];
    }
  }
  function setUnitOption(id, fn) { edit((s) => { const p = s.placed.find((q) => q.id === id); if (p) fn(p, s); }, 'option', { gravity: false }); }
  /* THE BUILD'S OWN CLOSURE AND STOPPERS (2026-12-11): a pick in Build style sets the build's value, and the store gives it to
     every drawer that follows the build (schema.js followBuild); Apply to all units makes every drawer follow it again */
  const MIXED_OWN = 'Some drawers set their own on their card · a choice below changes only the drawers that follow the build';
  const CLOSURE_WORD = { none: 'None', magnet: 'Magnets', pushclick: 'Push-Click' };
  // a closure as the controls know it: a released id, anything else None ("none" is the field's absence on a drawer)
  const closureWord = (c) => (c === 'magnet' || c === 'pushclick') ? c : 'none';
  const dropOwn = (p, key) => { if (!p.own) return; p.own = p.own.filter((k) => k !== key); if (!p.own.length) delete p.own; };
  function setBuildOpt(key, v) {
    try { stage.track?.(`opt:${key}:${v}`); } catch { /* counting only */ }
    edit((s) => { s[key] = v; }, 'option', { gravity: false });
  }
  function applyAll(key, differ) {
    return el('p.applyall', {}, [`${n(differ, 'drawer')} ${differ === 1 ? 'has' : 'have'} ${key === 'closure' ? 'a closure' : 'stoppers'} of ${differ === 1 ? 'its' : 'their'} own. `,
      el('button.linkish', { type: 'button', text: 'Apply to all units', title: `Every drawer takes the build’s ${key}, and follows it from now on`,
        onclick: () => { try { stage.track?.(`opt:${key}:applyall`); } catch { /* counting only */ } edit((s) => { for (const p of s.placed) dropOwn(p, key); }, 'option', { gravity: false }); } })]);
  }
  /* OWN beside a setting the drawer chose itself: a button that opens one choice, "Use the build's closure (None)" */
  function ownTag(unit, key, word) {
    const what = key === 'closure' ? 'closure' : 'stoppers';
    const use = el('button.key.sm', { type: 'button', text: `Use the build’s ${what} (${word})`, onclick: () => { close(); setUnitOption(unit.id, (p) => dropOwn(p, key)); } });
    const pop = el('div.ownpop', { hidden: true }, [use]);
    const outside = (e) => { if (!wrap.contains(e.target)) close(); };
    const close = () => { pop.hidden = true; tag.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); };
    const tag = el('button.owntag', { type: 'button', text: 'Own', 'aria-expanded': 'false', 'aria-label': `This drawer’s own ${what}`, title: `Set on this drawer · the build’s is ${word}`,
      onclick: () => { if (!pop.hidden) { close(); return; } pop.hidden = false; tag.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', outside, true); use.focus(); } });
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); tag.focus(); } });
    const wrap = el('span.own', {}, [tag, pop]);
    return wrap;
  }
  /* the unit's own name (schema.js unitName; Joey, 2026-11-06: a drawer someone laid out deserves more than "unit 3"): one
     line, committed on Enter or blur as the Part field is, cleared by an empty field. The placeholder suggests a name
     for a parts drawer with parts; a drawer with a faceplate label shows that label's words until a name is typed. */
  let inspRebuilding = false;   // renderInspector is clearing the panel: a blur then is the removal, not the user
  let nameDraft = null;   // { id, value }: a name being typed, kept across a rebuild of the Inspector (a re-render removes a focused input without a blur, so the words would be lost: Sol 01a1b264)
  /* THE NAME UNDER THE TITLE (the layout handoff's item 2, Joey 2026-12-10): the Name row is gone. A unit with no name of its
     own shows "Add a name" under its title; a named unit's title IS its name, and the title is the way to change it. Either
     opens the same field in its place, focused: Enter or leaving it saves, Escape cancels, an empty field clears the name
     and "Add a name" comes back. Returns the title and what goes under it, for the picture's column */
  let naming = null;   // the unit whose name field is open
  let inspScroll = { unit: null, top: 0 };   // where the unit card's middle was scrolled to (renderInspector)
  function nameRow(unit, fill) {
    const parts = pd && pd.isParts(unit) ? pd.partsSummary(unit) : '';
    const typed = typeof unit.name === 'string' ? unit.name : '';
    const draft = nameDraft && nameDraft.id === unit.id ? nameDraft.value : null;
    const title = unitName(unit) || fill?.label || unit.fill;
    const open = (e) => { e?.stopPropagation(); naming = unit.id; renderInspector(); };
    const closedTitle = () => el('h3', {}, [el('button.titlebtn', { type: 'button', title: 'Rename this unit', 'aria-label': `${title} · rename`, onclick: open }, [title])]);
    const addBtn = () => el('button.lnk.addname', { type: 'button', text: 'Add a name', title: 'Name this unit, e.g. M3 screws', onclick: open });
    if (naming !== unit.id && draft == null) return typed ? [closedTitle()] : [el('h3', { text: title }), addBtn()];
    const inp = el('input.namefield', { type: 'text', maxlength: String(UNIT_NAME_MAX), spellcheck: 'false', autocomplete: 'off', value: draft ?? typed, placeholder: typed ? '' : (unitName(unit) || parts || 'e.g. M3 screws'), 'aria-label': 'Name this unit' });
    // a blur from the input being removed (the Inspector rebuilt under it: Chromium fires one) keeps the draft for the next
    // field and commits nothing mid-render; a blur from leaving the field commits and closes it
    /* nothing to save (Escape, or the same words): the field turns back into the title or "Add a name" IN PLACE, not by a
       rebuild, so a Tab or a click that left the field lands where it was aimed (a rebuild removed its target: Terra
       01a262e9); Escape gives the focus to what replaced the field. A new name commits, and the card rebuilds as before */
    let cancelled = false;
    const close = (refocus) => { const back = typed ? closedTitle() : addBtn(); inp.replaceWith(back); if (refocus) (back.querySelector('button') || back).focus(); };
    const commit = () => { if (inspRebuilding || !inp.isConnected) { nameDraft = { id: unit.id, value: inp.value }; return; }
      nameDraft = null; naming = null;
      const v = cleanUnitName(inp.value); if (cancelled || v === typed) { close(cancelled); return; } setUnitOption(unit.id, (p) => { if (v) p.name = v; else delete p.name; }); };
    inp.addEventListener('input', () => { nameDraft = { id: unit.id, value: inp.value }; });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); else if (e.key === 'Escape') { cancelled = true; inp.blur(); } e.stopPropagation(); });
    inp.addEventListener('blur', commit);
    queueMicrotask(() => { if (inp.isConnected) { inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n); } });
    return typed ? [inp] : [el('h3', { text: title }), inp];
  }
  /* a drawer type chosen is a drawer opened, so the choice is seen inside (Joey, 2026-11-06): before the option commits,
     since the rebuild that follows re-opens the drawer it finds in st.peeking */
  function openDrawer(id) { const u = S().placed.find((p) => p.id === id); if (!u || u.fill === 'shelf' || st.peeking === id) return; stage.peekUnit(id, { hold: true }); st.peeking = id; if (pd) pd.sync(); }
  function editStopped() { st.peeking = null; }   // (hoisted: passed to partsDrawerTools above, as onStart and onStop) edit mode's open shuts Build's open drawer, which outlives a pick now and so may be another unit's (Terra 01a20882), and its close shuts the one it opened (editor.js stop): the button must not say Close drawer for a closed one (Sol 01a1b264)
  function gridOp(op) {
    edit((s, Rs) => {
      if (op === 'h+') s.gridH = Math.min(Rs.capH(), s.gridH + 1);
      if (op === 'h-') s.gridH = Math.max(Rs.GRID_LIMITS.hMin, s.gridH - 1);
      const before = s.placed.length; Rs.clampGrid();
      if (s.placed.length < before) say(`${n(before - s.placed.length, 'unit')} fell off the smaller grid · Ctrl+Z puts them back.`);
    }, 'grid', { gravity: false });
  }
  function select(id) { if (id == null) { stage.setSelected(null); st.selId = null; st.sel = null; S().selectedUnit = null; ctx.memo.buildSel = null; renderAll(); return; } if (!stage.selectUnit(id)) { st.selId = id; st.sel = { owner: id }; S().selectedUnit = id; renderAll(); } }
  function togglePeek(id) { if (st.peeking === id) { stage.unpeek(); st.peeking = null; } else { st.peeking = stage.peekUnit(id, { hold: true }) ? id : null; } if (pd) pd.sync(); renderInspector(); renderOverlays(); }   // renderOverlays: a flex mark steps aside while its case is open (flexMarks)   // pd.sync: an open parts drawer wears its compartments, a closed one the shell

  /* ---------------- the issues ---------------- */
  function issues() {
    const s = S(), Rs = R(); const out = []; const fromTop = s.mount !== 'tabletop';
    const sizeOf = (p) => `${p.w}W-${p.hh / 2}H ${G.fills.find((f) => f.id === p.fill)?.label || p.fill}`;
    if (!s.placed.length) return out;
    const uns = Rs.unsupportedUnits();
    /* EMPTY SLOTS (2026-10-21): gaps under a tabletop case (above a hanging one) are slots to fill, shown red here and as
       ghosts on the stage; the build has no instructions until they are filled. They include every unit the both-ends
       rule flags, so that issue only remains for a layout that floats as a whole (nothing on its surface) */
    const open = openCells(s, Rs);
    if (open.length) {
      const openSet = new Set(open.map((c) => c.x + ',' + c.y));
      const over = s.placed.filter((p) => [...Array(p.w).keys()].some((k) => openSet.has((p.x + k) + ',' + (fromTop ? p.y - 1 : p.y + p.hh))));
      const slots = neededSpots().length;
      out.push({ kind: 'gaps', sev: 'hard', ids: over.map((p) => p.id), title: `${n(slots, 'empty slot')} to fill.`, text: fromTop ? 'These cases have nothing above part of them, so the build can’t hang or be assembled yet. Fill the red slots with any case that fits, or Fill all with 1W cases.' : 'These cases have nothing under part of them, so the build can’t stand or be assembled yet. Fill the red slots with any case that fits, or Fill all with 1W cases.', fix: { label: 'Fill all', run: fillGaps } });
    }
    if (uns.length && !open.length) out.push({ kind: 'unsupported', sev: 'hard', ids: uns.map((u) => u.id), title: `${n(uns.length, 'unit')} not supported on both ends.`, text: fromTop ? 'A case QuickLocks to the row above and needs a unit above its left and right edges. Move it to the top row, or fill the gap above the open end.' : 'Tabletop stacks build from the surface, so each case needs a unit below its left and right edges. Move it down, or fill the gap under the open end.', fix: { label: 'Fix structure', run: fixStructure } });
    const sags = Rs.sagRisks();
    if (sags.size) out.push({ kind: 'sag', sev: 'hard', ids: [...sags], title: `${n(sags.size, 'unit')} would sag.`, text: fromTop ? 'This kit hangs from its rails, so rigidity comes from above, and these sit under an open case or drawer with neither side wall meeting a wall above. Align at least one edge with a wall above, or match widths.' : 'A Table Top kit is rigid from the surface up, and these sit over an open span with neither side wall landing on a wall below. Align at least one edge with a wall below, or match widths.' });
    const misfits = s.placed.filter((p) => !Rs.fillFits(p.w, p.fill));
    if (misfits.length) out.push({ kind: 'printer', sev: 'hard', ids: misfits.map((p) => p.id), title: `${n(misfits.length, 'unit')} won’t print on the selected printer.`, text: [...new Set(misfits.map(sizeOf))].join(', ') + '.' });
    const ghosts = s.placed.filter((p) => !Rs.sizeExists(p.w, p.hh / 2, p.fill));
    if (ghosts.length) out.push({ kind: 'lineup', sev: 'hard', ids: ghosts.map((p) => p.id), title: `${n(ghosts.length, 'unit')} not in the ${s.length} collection.`, text: [...new Set(ghosts.map(sizeOf))].join(', ') + ' · swap them for available sizes or pick another length.' });
    /* WHERE IT MAY FLEX (2026-12-03, js/rules/flex.js; replaces the old bow warning, which missed Allan's two 1W on a 2W): a
       CAUTION - the layout is valid and the status says so; the stressed edge wears a mark on both views, with the advice */
    // three levels (Joey 2026-12-03/04): a 2W at most slight; an untied wall in a 3W span likely to bow, in a 4W severe
    // shown only while the load check is on (2026-12-07); the toolbar's badge says when there is something to see. On a
    // phone, whose tool row has no room for the check, the dock's pill carries the badge and the card offers Show where
    const flex = flexRisks(s);
    if (flex.length && (st.flexOn || isPhone())) {   // isPhone(), not `phone`: issues() can run before that is declared
      const count = (lv) => flex.filter((f) => f.level === lv).length;
      const severe = count('severe'), likely = count('likely'), slight = count('slight');
      const worst = severe ? 'severe' : likely ? 'likely' : 'slight';
      const parts = [severe ? `${n(severe, 'wide case')} will bow under load` : '', likely ? `${n(likely, 'wide case')} likely to bow under heavy load` : '', slight ? `${n(slight, 'case')} may flex slightly` : ''].filter(Boolean);
      const title = parts.join(', ') + (severe || likely ? '.' : ' under heavy load.');
      if (st.flexOn) out.push({ kind: 'flex', sev: 'caution', ids: flex.map((f) => f.id), marks: flex, worst, worstCount: count(worst), title, text: flexAdvice(s, worst), fix: { label: 'Hide marks', run: () => setFlex(false) }, alt: flexFixAction(s) });
      else out.push({ kind: 'flex-off', sev: 'caution', ids: [], worst, worstCount: count(worst), title, text: 'Heavy contents could bend a case here. Show where, and what helps.', fix: { label: 'Show where', run: () => setFlex(true) } });
    }
    /* GLASS CHOSEN, COVERS USED (2026-12-08): a caution, as the flex one is - the layout is valid, and the card says which
       cases and why for as long as it is so (a reload and a shared link included: Sol 01a2584a). An unfinished top says it
       in its own guide line below instead. */
    const gp = glassPlan(s);
    if (gp.asked && gp.why === 'build') out.push({ kind: 'glass', sev: 'caution', ids: [], pill: 'no glass top here', title: 'Glass top chosen, standard covers used.', text: glassWhy(s, gp),
      fix: { label: 'Use standard covers', run: async () => { await stage.setTopCover('standard'); await adopt(); } } });
    else if (gp.asked && !gp.why && gp.refused.length) out.push({ kind: 'glass', sev: 'caution', ids: gp.refused.map((r) => r.id), pill: `glass on ${gp.ids.size} of ${gp.asked}`, title: `Glass on ${gp.ids.size} of ${gp.asked} top cases.`, text: glassRefusals(s, gp),
      fix: { label: gp.refused.length > 1 ? 'Use standard covers there' : 'Use standard covers on it', run: () => edit((d) => { const def = d.topCover === 'glass' ? 'glass' : 'standard'; for (const r of gp.refused) { const p = d.placed.find((q) => q.id === r.id); if (p) { if (def === 'standard') delete p.top; else p.top = 'standard'; } } }, 'option', { gravity: false }) } });
    const untiled = s.placed.filter((p) => { const f = Rs.interiorFill(p); return f && !f.complete; });
    if (untiled.length) { const cells = untiled.reduce((k, p) => k + Rs.interiorCellsLeft(p), 0); out.push({ kind: 'cabinet', sev: 'hard', ids: untiled.map((p) => p.id), title: `${n(untiled.length, 'cabinet')} with an unfinished interior.`, text: `Fill the whole cabinet (${n(cells, 'cell')} left).` }); }
    const low = Rs.wallTopHalfHeight();
    if (low.size) out.push({ kind: 'walltop', sev: 'hard', ids: [...low], title: `${n(low.size, 'top-row case')} 0.5H on a Wall Mount.`, text: 'A Wall Mount hangs the top row from a bracket course, and 0.5H cases are too low-profile for wall-mount holes. Grow them to 1H, or cap them with a taller unit above.', fix: { label: 'Grow top row to 1H', run: fixWallTops } });
    if (s.mount === 'tabletop') { const d = Rs.tabletopCompletion(); if (!d.complete) { const k = d.areas.length; out.push({ kind: 'completion', sev: 'guide', ids: [], title: k === 1 ? 'Almost there · one area left to fill.' : 'Finish the top to complete your tabletop kit.', text: `Fill the ${k === 1 ? 'hatched space' : k + ' hatched areas'} so every column supports the top cover · any drawer combination that fits.` + (gp.why === 'level' ? ' The glass top shows once the top is level.' : '') }); } }
    if (s.mount === 'under-table' && !VIEWER_UT_LENGTHS.includes(+s.length)) out.push({ kind: 'ut', sev: 'soft', ids: [], title: `No 3D guide for under-table ${s.length} yet.`, text: 'The rail models aren’t in the 3D part library. You can still plan and print this build.' });
    if (s.placed.length > UNIT_CAP) out.push({ kind: 'cap', sev: 'soft', ids: [], title: `Instructions stop at ${UNIT_CAP} units.`, text: `This build has ${s.placed.length}. The parts list and the board still work; the 3D instructions cover the first ${UNIT_CAP}.` });
    // the generator's own refusal, when no planner rule above already explains it (its floating/hanging checks restate `unsupported`)
    if (st.stageErrors && st.stageErrors.length && !out.some((i) => i.sev === 'hard')) out.push({ kind: 'stage', sev: 'hard', ids: [], title: '3D can’t show this layout yet.', text: st.stageErrors.join(' · ') });
    return out;
  }
  const flaggedIds = (list) => new Set(list.filter((i) => i.sev !== 'guide' && i.sev !== 'caution').flatMap((i) => i.ids));   // a caution marks an edge, not the unit (flexMarks)
  /* the flex caution's marks for the stage: each wall position as a fraction of the case's width */
  /* none while a drawer or door is open (the full pass's B9, 2026-12-12): a mark is drawn on top of everything at its case's
     front, so a drawer slid out past it left the strip floating across the open drawer. The dock's chip still says it, and
     the marks come back when it closes */
  const flexMarks = (list) => (st.peeking != null ? [] : (list.find((i) => i.kind === 'flex')?.marks || []).map((m) => { const p = S().placed.find((q) => q.id === m.id); return p ? { id: m.id, side: m.side, level: m.level, at: m.at.map((x) => (x - p.x) / p.w) } : null; }).filter(Boolean));

  /* ---------------- library ---------------- */
  let coach = null; const coachDid = { type: false };   // the first-run tips (started once the workspace is up, below)
  const lib = el('aside.glass', { id: 'ws-lib', 'aria-label': 'Library' });
  root.appendChild(lib);
  /* the panel is rebuilt whole on every change, which dropped the keyboard's place in it: the control that had the focus ring
     gets it back (the UI review, 2026-12-25). Only a focus the browser shows a ring for; a mouse press leaves none */
  const sameAs = (b) => `${b.closest('section')?.querySelector('h2')?.firstChild?.textContent || ''}|${b.className.split(' ')[0]}|${b.getAttribute('aria-label') || b.textContent}`;   // with its heading: "None" is in Closures and in Stoppers, "Off" in Back cover and in Side covers
  function renderLib() {
    const at = lib.contains(document.activeElement) && document.activeElement.matches('button:focus-visible') ? sameAs(document.activeElement) : null;
    drawLib();
    if (at && document.activeElement === document.body) { const b = [...lib.querySelectorAll('button')].find((q) => sameAs(q) === at); if (b && b.getClientRects().length) { b.focus({ preventScroll: true }); hideHint(); } }   // (no bubble for a focus that never moved)
  }
  function drawLib() {
    hideHint();   // a control under a bubble is about to be rebuilt; a removed button never fires mouseleave
    lib.replaceChildren();
    if (editing()) { lib.classList.remove('rail'); pd.renderLib(lib); return; }   // the drawer tools (M2)
    lib.classList.toggle('rail', st.collapsed);
    if (st.collapsed) {
      lib.append(
        el('button.expand', { title: 'Expand the library', onclick: () => { st.collapsed = false; renderLib(); layout(); } }, [icon('caret-right')]),
        el('button.railbtn.key' + (st.tab === 'add' ? '.on' : ''), { onclick: () => { st.collapsed = false; st.tab = 'add'; renderLib(); layout(); } }, [icon('plus'), 'Add']),
        el('button.railbtn.key' + (st.tab === 'style' ? '.on' : ''), { onclick: () => { st.collapsed = false; st.tab = 'style'; renderLib(); layout(); } }, [icon('sliders-horizontal'), 'Style']),
      );
      return;
    }
    const tabsRow = el('div.tabs', {}, [
      el('div.track', { role: 'tablist' }, [
        el('button.seg' + (st.tab === 'add' ? '.on' : ''), { role: 'tab', 'aria-selected': String(st.tab === 'add'), text: 'Add units', onclick: () => { st.tab = 'add'; renderLib(); } }),
        el('button.seg' + (st.tab === 'style' ? '.on' : ''), { role: 'tab', 'aria-selected': String(st.tab === 'style'), text: 'Build style', onclick: () => { st.tab = 'style'; renderLib(); } }),
      ]),
      el('button.collapse', { title: 'Collapse the library', onclick: () => { st.collapsed = true; renderLib(); layout(); } }, [icon('caret-right', { size: 18 })]),
    ]);
    tabsRow.querySelector('.collapse svg').style.transform = 'rotate(180deg)';
    lib.appendChild(tabsRow);
    if (st.tab === 'add') renderAdd(); else renderStyle();
  }
  const kindOf = (unit) => unit === 'classic' ? 'classicDrawer' : unit === 'shelf' ? 'shelf' : unit === 'cabinet' ? 'cabinet'
    : (st.gf === 'gridfinity' ? 'gridfinity' : (FACEK[stage.currentFaceplateStyle()?.key] || 'edgelabel'));
  /* why a size is greyed (the planner's own reasons, in the brief's words): the lineup, the printer, whole heights, Gridfinity heights */
  function sizeWhy(w, h) {
    const Rs = R(), s = S(); const fill = st.unit; const def = G.fills.find((f) => f.id === fill) || {};
    if (!Rs.sizeExists(w, h, fill)) return G.unavailableSizes.includes(`${w}W-${h}H`) ? 'No single drawer this size · too large to print' : `Not in the ${s.length} lineup`;
    if (def.integerHeightsOnly && !Number.isInteger(h)) return `${def.label}s come in whole heights only`;
    if (def.minHeight && h < def.minHeight) return `${def.label}s start at ${def.minHeight}H`;
    if (!Rs.fillFits(w, fill)) return Rs.fitProblem(w, fill) || 'Won’t fit the selected printer';
    /* an empty wall build has no place for a 0.5H: its first unit is the top row, and a wall's top row is 1H or taller (the
       wall-mount holes; layout.js wallTopHalfHeight). Picked anyway it showed no "+" at all, at the top of the list, where a
       first visitor looks first (Joey, 2026-12-10); greyed with the reason until a taller unit is up, then it goes under it */
    if (s.mount === 'wall' && h === 0.5 && !s.placed.length) return 'A wall build starts with a 1H or taller unit: 0.5H is too low for the wall-mount holes. Place a taller one first, then 0.5H units fit under it';
    if (fill === 'decor' && st.gf === 'gridfinity' && !G.gridfinity.heights.includes(h)) return `Gridfinity drawers come in ${G.gridfinity.heights.join(', ')}H`;
    if (fill === 'decor' && st.gf === 'gridfinity' && !G.gridfinity.lengths.includes(+s.length)) return `No Gridfinity drawers for ${s.length}`;
    if (pd && fill === 'decor' && st.gf === 'parts') { const why = pd.sizeWhy(w, h); if (why) return why; }
    return null;
  }
  function renderAdd() {
    const sec = el('section');
    sec.appendChild(el('h2.h2', { text: 'Unit' }));
    const grid = el('div.units');
    for (const f of (G?.fills || [])) {
      const soonUnit = !!f.soon; const on = st.unit === f.id;
      const b = el('button.unit.key' + (soonUnit ? '.dis' : on ? '.on' : ''), {
        'aria-disabled': soonUnit ? 'true' : null, 'aria-pressed': String(on), title: f.blurb,
        onclick: soonUnit ? null : () => { coachDid.type = true; setPalette(f.id); if (sizeWhy(...st.addSize.split('x').map(Number))) { st.armed = false; } renderAll(); },
      }, [soonUnit ? glyphEl(kindOf(f.id), 36, 24, colors) : preview(glyphEl(kindOf(f.id), 36, 24, colors), { fill: f.id, w: 1, hh: 2, variant: f.id === 'decor' && st.gf === 'gridfinity' ? 'gridfinity' : null, view: 'front' }, 'tile'), el('span', { text: f.label })]);
      if (soonUnit) b.appendChild(el('span.soon', { text: 'SOON' }));
      grid.appendChild(b);
    }
    sec.appendChild(grid);
    /* THE ADD UNITS REVIEW (Joey 2026-12-11, "all five, build it"): the selected type said once under its tiles, one line
       (its tooltip was the only place, and a phone shows no tooltip; one line, so the size grid never moves) */
    sec.appendChild(el('p.typeline', { text: TYPE_LINE[st.unit] || '' }));
    if (st.unit === 'decor') {
      sec.appendChild(el('div.lbl.nextlbl', { text: 'Inside the next drawer', 'aria-hidden': 'true' }));   // the switch is for the drawer you place next, not the ones placed
      sec.appendChild(el('div.track.gf' + (pd ? '.seg3' : ''), { role: 'group', 'aria-label': 'Decor drawer variant: inside the next drawer' }, [
        el('button.seg' + (st.gf === 'standard' ? '.on' : ''), { text: 'Standard', onclick: () => { st.gf = 'standard'; renderAll(); } }),
        el('button.seg' + (st.gf === 'gridfinity' ? '.on' : ''), { text: 'Gridfinity', onclick: () => { st.gf = 'gridfinity'; renderAll(); } }),
        pd ? el('button.seg' + (st.gf === 'parts' ? '.on' : ''), { text: 'Parts drawer', title: 'A Decor drawer with compartments, label holders, scoops and ramps inside, generated to your layout', onclick: () => { st.gf = 'parts'; renderAll(); } }) : null,
      ].filter(Boolean)));
    }
    lib.appendChild(sec);

    const sz = el('section');
    // what W and H measure, on the heading (the tooltips were the only place); the sizes are still drawn to scale
    sz.appendChild(el('h2.h2.sizehead', {}, ['Size', el('small', {}, [el('b', { text: '1W' }), ' 88 mm wide · ', el('b', { text: '1H' }), ' 56 mm tall'])]));
    // how to place, said once, above the sizes where it is read first (below them it sat under the fold at 1280 x 655);
    // placing itself is explained on the stage, beside its spots (renderPlacebar)
    const howText = el('span', { text: !S().placed.length ? `Your build is empty. Pick a size, then ${isPhone() ? 'tap' : 'click'} the + to place your first unit.` : `Pick a size, then ${isPhone() ? 'tap' : 'click'} a + on the ${st.view === '2d' ? 'board' : 'model'}.` });   // the 2D view's spots are on the board (Sol 01a267a0)
    let anyGray = false;   // set by the tiles below: a grayed size there adds how to hear why (a phone shows no tooltip: the UX plugins trial, 2026-11-17)
    // shown while placing too: taken away, the size grid jumped up under the pointer that had just picked a size (seen in the
    // re-recorded Place a unit clip, 2026-12-11)
    sz.appendChild(el('p.howto', {}, [
      howText,
      HINTS.place.video ? el('button.linkish.seehow', { type: 'button', 'aria-label': 'See how placing works: a short clip', onclick: () => openClip(HINTS.place, ac.signal) }, ['▶ See how']) : null,
    ].filter(Boolean)));
    const sizes = el('div.sizes');
    const heights = R().heightsForFill(st.unit);
    for (const h of heights) for (const w of (G?.drawerWidths || [1, 2, 3, 4])) {
      // the sizes no single drawer comes in (3W·3H, 4W·3H) are not shown at all, not even greyed (Joey 2026-10-16: "i
      // don't want to make those or even give the hint that they might be available")
      if (G?.unavailableSizes?.includes(`${w}W-${h}H`) && !R().sizeExists(w, h, st.unit)) continue;
      // lit only while it is being PLACED: the remembered size lit on entry read as "placing already" with no spots on the
      // model (Joey 2026-10-16: "no '+' are shown unless i select a different size")
      const why = sizeWhy(w, h); const id = `${w}x${h}`; const dis = !!why, on = st.armed && st.addSize === id; if (dis) anyGray = true;
      const tile = el('button.size.key' + (dis ? '.dis' : on ? '.on' : ''), {
        title: why || `${w * 88} × ${h * 56} mm · click it, then a yellow + on the model to place one there`, 'aria-disabled': dis ? 'true' : null, 'aria-pressed': String(on),
        // a greyed size says why when pressed too: its title is a hover tooltip, which a phone never shows (the UX
        // plugins trial, 2026-11-17: on a phone with a printer chosen, a tap on a greyed size did nothing)
        onclick: dis ? () => say(`${w}W·${h}H: ${why.replace(/\.$/, '')}.`) : (e) => {
          // a press by keyboard (no pointer: detail 0) starts on the first spot, and the arrows and Enter take it from there (keyShow)
          const byKey = e.isTrusted && e.detail === 0;
          if (byKey && on && st.key != null && st.chosen) { confirmChoice(); return; }   // Space on the size being placed: place it, as Enter does
          setPalette(st.unit, id); st.key = byKey ? 0 : null; st.armed = true; st.eraser = false; renderAll(); if (phone) phone.collapse(lib);
        },
      }, [el('div.holder', {}, [sizeGlyph(kindOf(st.unit), w, h, colors)]), el('span.cap', { text: `${w}W·${h}H` })]);
      sizes.appendChild(dis ? tile : attachHint(tile, HINTS.place, lib));   // a greyed size says why in its title instead
    }
    sz.appendChild(sizes);
    if (anyGray) howText.appendChild(el('span.gray', { text: isPhone() ? ' Tap a grayed size to see why.' : ' Grayed sizes say why on hover or click.' }));
    lib.appendChild(sz);
  }
  /* BUILD STYLE IN THREE GROUPS (2026-11-23, Joey: "i have a decor cabinet door here and i can't figure out how to change it
     to chevron style ... maybe we should have cabinet style under it?"). The tab was one list of drawer settings with the
     build-wide ones mixed in, and no control set the cabinets' door style at all: only a share link could. Now Drawers,
     Cabinets (only when the build has one) and Whole build. The door style is its own explicit choice, with a one-click
     offer to match the faceplates when a door of that style exists: following the faceplates by itself was refused (Sol
     01a20a9f), since every saved build carries doorStyle "essential" whether or not anyone chose it. Handles and knobs sit
     in Whole build, because one choice (build.handleStyle) dresses both the drawers' faceplates and the cabinet doors. A
     section that sets every unit says so, and says Mixed when the units differ; each heading explains itself on hover
     (attachHint) and on a tap of its "?" (Joey: "like back cover to a new user what does that mean, we should explain on
     hover for each of these"). */
  /* the Build style tab, scrolled to one of its sections (the cabinet inspector's "Change in Build style") */
  function openStyleAt(cls) {
    st.collapsed = false; st.tab = 'style'; renderLib(); layout();
    if (lib.querySelector('.morebody section.' + cls) && !st.moreOpen) { st.moreOpen = true; renderLib(); }   // a section in the fold: open it
    if (phone) phone.open(lib);
    requestAnimationFrame(() => lib.querySelector('section.' + cls)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  function head(sec, key, title, { all = false, mixed = false, mixedTitle = 'Not every unit is the same · a choice below sets them all' } = {}) {
    const h = el('h2.h2', {}, [title]);
    if (mixed) h.appendChild(el('span.mixed', { text: 'Mixed', title: mixedTitle }));
    // no tag on a heading that sets every unit (the design critique, 2026-12-08: eight headings each repeating the intro's
    // one sentence was noise, H8); the intro says it once, and Mixed above still marks the one case that needs saying
    void all;
    const line = STYLE_LINES[key] ? el('p.why', { text: STYLE_LINES[key] }) : null;
    const tip = STYLE_HINTS[key];
    if (!tip) { sec.appendChild(h); if (line) sec.appendChild(line); return h; }
    const open = st.explained.has(key);
    const note = el('p.note.explain', { text: tip.text, hidden: !open });
    const q = el('button.qhelp', { type: 'button', text: '?', 'aria-label': `What is ${tip.title}?`, 'aria-expanded': String(open),
      onclick: () => { const on = note.hidden; note.hidden = !on; q.setAttribute('aria-expanded', String(on)); if (on) st.explained.add(key); else st.explained.delete(key); } });
    h.appendChild(q);
    attachHint(h, { ...tip, when: () => note.hidden }, lib);   // the bubble says what the open note says: not both (the full pass, T4)
    sec.appendChild(h);
    if (line) sec.appendChild(line);   // the plain line directly under its heading, the longer note after it (Sol 01a25721)
    sec.appendChild(note);
    return h;
  }
  /* the Club's line and card under a row of tiles (faceplates, doors). `cur` is the style worn now: a Club one shows the
     card by itself; otherwise one line says what the tag means and opens the card */
  /* a panel rebuild drops the pressed button: focus goes to what the press revealed, or the button's replacement */
  const refocus = (sel) => { renderLib(); const n = lib.querySelector(sel); if (n) { try { n.focus({ preventScroll: true }); } catch { /* an older browser */ } } };
  function clubBox(sec, kind, cur, label) {
    const isClub = !!CLUB[cur];
    if (!isClub && !st.clubOpen) {
      sec.appendChild(el('p.clubline', {}, [el('span.clubtag', { text: 'CLUB' }), ' designs are paid. ',
        el('button.lnk', { type: 'button', text: 'How to get them', 'aria-expanded': 'false', onclick: () => { st.clubOpen = true; refocus('.clubcard a'); } })]));
      return;
    }
    const what = kind === 'door' ? 'doors' : 'faceplates';
    const stores = isClub ? seriesStores(kind, cur) : [];
    const key = `${kind}:${cur}`, all = st.otherStores === key;   // "other stores" belongs to one series: another faceplate, or the doors' card, starts closed
    // only the stores that really sell this series are named (Sol 01a25721); with no page known, the Parts list is where its row links
    const names = stores.map((x) => x.label), where = names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names[0];
    const card = el('div.clubcard', { role: 'group', 'aria-label': 'How to get Club designs' }, [
      el('b', { text: isClub ? `${label} is a Club design` : `Club ${what}` }),
      el('p', { text: 'Plan with it now. To print it you need its files, which are paid. Two ways to get them:' }),
      el('ul', {}, [
        el('li', {}, [el('b', { text: 'Join the Club' }), ' on Printables or Thangs: every Club design, plus early access.']),
        el('li', {}, [el('b', { text: isClub ? `Or buy the ${label} ${what}` : 'Or buy one series' }), isClub ? (where ? ` on their own, on ${where}.` : ' on their own: the Parts list links their page.') : ' on its own. Pick a Club design above for its stores.']),
      ]),
      el('div.btns', {}, CLUB_JOIN.map(([name, url]) => el('a.join', { href: url, target: '_blank', rel: 'noopener', text: `Join on ${name} ↗`, onclick: () => { try { stage.track?.('club:join:' + name.toLowerCase()); } catch { /* counting only */ } } }))),
      stores.length ? el('div.btns', {}, [
        ...(all ? stores : stores.slice(0, 1)).map((x) => el('a.buy', { href: x.url, target: '_blank', rel: 'noopener', text: `Buy ${label} on ${x.label} ↗`, onclick: () => { try { stage.track?.('club:buy:' + x.id); } catch { /* counting only */ } } })),
        stores.length > 1 && !all ? el('button.lnk', { type: 'button', text: 'other stores', onclick: () => { st.otherStores = key; refocus(`.${kind === 'door' ? 'doors ' : ''}clubcard a.buy:nth-of-type(2)`); } }) : null,
      ].filter(Boolean)) : null,
      !isClub ? el('button.lnk.close', { type: 'button', text: 'Close', onclick: () => { st.clubOpen = false; refocus('.clubline .lnk'); } }) : null,
    ].filter(Boolean));
    sec.appendChild(card);
  }
  /* THE TOP COVER, SAID WHERE IT IS (2026-12-08, Joey: "i don't know how or when or what makes it show up, or like if i want
     to switch it back to a regular top, we just seem to be lacking controls and rules around it"). The rule is
     generate.js glassPlan; these are its words. What was chosen is always what the switch shows; where glass was chosen
     and cannot be had, the line under it says "standard covers used" and why (no state word such as "paused": Sol
     01a2584a). Three places carry it: Build style (the whole top), a top case's own card (that case), the dock's card. */
  // function declarations, not consts: issues() reads them and can run before a const down here is initialised
  function glassCan(s) { return s.mount === 'tabletop' && GLASS_TOP.lengths.includes(+s.length); }
  function glassWhy(s, plan, unit) {
    if (plan.why === 'build') return `A glass top is for ${GLASS_TOP.lengths.join(', ')} mm Tabletop builds.`;
    if (plan.why === 'level') return 'It shows once the top row is level.';
    const r = unit && plan.refused.find((x) => x.id === unit.id);
    if (!r) return '';
    return r.why === 'width' ? `Glass boards come in ${GLASS_SIZES} only · this case is ${unit.w}W.`
      : `Glass boards are a little wider than their cases, so at most ${GLASS_TOP.maxRun} sit side by side · this one would be the next.`;
  }
  /* the refusals as one sentence for the whole top: each reason once, with its cases counted */
  function glassRefusals(s, plan) {
    const by = (why) => plan.refused.filter((r) => r.why === why).map((r) => s.placed.find((u) => u.id === r.id)).filter(Boolean);
    const wide = by('width'), run = by('run'), out = [];
    if (wide.length) out.push(`The ${[...new Set(wide.map((u) => u.w + 'W'))].join(' and ')} ${wide.length > 1 ? 'cases keep' : 'case keeps'} the standard covers: glass boards come in ${GLASS_SIZES} only.`);
    if (run.length) out.push(`${wide.length ? 'And glass' : 'Glass'} boards are a little wider than their cases, so at most ${GLASS_TOP.maxRun} sit side by side: ${n(run.length, 'case')} past that ${run.length > 1 ? 'keep' : 'keeps'} the standard covers.`);
    return out.join(' ');
  }
  function glassBoards(s, plan) {
    const mix = {}; s.placed.forEach((u) => { if (plan.ids.has(u.id)) mix[u.w] = (mix[u.w] || 0) + 1; });
    const sizes = Object.keys(mix).map(Number).sort((a, b) => a - b);
    return sizes.length === 1 ? `${n(mix[sizes[0]], 'tempered glass cutting board')}, ${GLASS_TOP.board[sizes[0]]}`
      : sizes.map((w) => `${mix[w]} × ${GLASS_TOP.board[w]}`).join(' and ') + ' tempered glass cutting boards';
  }
  /* which refusal the dock's card last opened for: it opens by itself once for each new set of cases (a reload and a shared
     link included), on a desktop, and never again for the same set once closed */
  function glassKey() { const p = glassPlan(S()); return !p.asked ? '' : p.why === 'build' ? 'build' : !p.why && p.refused.length ? p.refused.map((r) => r.id + r.why).join(',') : ''; }
  const setTopOf = (id, v) => setUnitOption(id, (p, s) => { if (v === (s.topCover === 'glass' ? 'glass' : 'standard')) delete p.top; else p.top = v; });
  let glassShow = 0;
  const showRefused = (plan) => { if (plan.refused.length) select(plan.refused[glassShow++ % plan.refused.length].id); };
  /* the whole top's switch: Build style, and the card of a standard cover clicked on the stage */
  function topCoverTrack(s) {
    const top = Math.min(...s.placed.map((u) => u.y)), wishes = s.placed.filter((u) => u.y === top).map((u) => wantsGlass(s, u));
    // (no top case at all reads the build's own choice: an empty list is not "every case asks for glass", Sol 01a25866)
    const wish = !wishes.length ? (s.topCover === 'glass' ? 'glass' : 'standard') : wishes.every(Boolean) ? 'glass' : wishes.some(Boolean) ? null : 'standard', can = glassCan(s);
    return { wish, track: el('div.track.seg2', { role: 'group', 'aria-label': 'Top cover' }, [
      el('button.seg.sm' + (wish === 'standard' ? '.on' : ''), { text: 'Standard covers', 'aria-pressed': String(wish === 'standard'), title: 'Lower and upper covers on every top case, staggered so they tie the cases together',
        onclick: async () => { await stage.setTopCover('standard'); await adopt(); } }),
      el('button.seg.sm' + (wish === 'glass' ? '.on' : ''), { text: 'Glass top', 'aria-pressed': String(wish === 'glass'), disabled: !can && wish !== 'glass',
        title: can ? `A printed frame and a tempered glass cutting board on every ${GLASS_TOP.widths.map((w) => w + 'W').join(' or ')} top case · Club kit` : `A glass top is for ${GLASS_TOP.lengths.join(', ')} mm Tabletop builds`,
        onclick: async () => { await stage.setTopCover('glass'); await adopt(); } }),
    ]) };
  }
  function topCoverLines(sec, s, plan, wish) {
    if (plan.why) {
      sec.appendChild(el('p.note.used', {}, [el('b', { text: 'Glass chosen · standard covers used. ' }), glassWhy(s, plan)]));
    } else if (plan.asked) {
      if (plan.refused.length) sec.appendChild(el('p.note.used', {}, [el('b', { text: `Glass on ${plan.ids.size} of ${plan.asked} top cases. ` }), glassRefusals(s, plan) + ' ',
        el('button.lnk', { type: 'button', text: 'Show me', onclick: () => showRefused(plan) })]));
      if (plan.ids.size) {
        sec.appendChild(el('p.cost', {}, [el('b', { text: 'To buy:' }), ' ' + glassBoards(s, plan)]));
        const row = s.placed.filter((u) => u.y === Math.min(...s.placed.map((q) => q.y))).length;
        sec.appendChild(el('p.note.scope', { text: 'No stoppers under the glass.' + (row > 1 ? ' A frame doesn’t lock to the case beside it · only the foot rails do, so lift the build with care.' : '') }));
      }
    }
    if (glassCan(s) || wish !== 'standard') {
      const page = seriesPage(G?.glassTop?.page);   // the kit's own page on the visitor's store, where it has one
      sec.appendChild(el('p.clubline', {}, [el('span.clubtag', { text: 'CLUB' }), ' The glass frame comes with the Glass Top Coffee Station Kit, a Club design.',
        ...(page ? [' ', el('a.lnk', { href: page, target: '_blank', rel: 'noopener', text: 'Kit page ↗', onclick: () => { try { stage.track?.('club:kit:glasstop'); } catch { /* counting only */ } } })] : [])]));
    }
  }
  function renderStyle() {
    const s = S();
    // nothing to style yet: the controls below act on the units the stage holds
    if (!s.placed.length) { lib.appendChild(el('p.intro', { text: 'Build style applies to every unit in your build. Place a unit first, then choose faceplates, handles and covers here.' })); lib.appendChild(el('button.key.sm', { text: 'Add units', onclick: () => { st.tab = 'add'; renderLib(); } })); return; }
    lib.appendChild(el('p.intro', { text: 'Every choice here applies to the whole build. Colors live in the Colors tab.' }));
    const drawers = s.placed.filter((u) => u.fill === 'classic' || u.fill === 'decor');
    const cabinets = s.placed.filter((u) => u.fill === 'cabinet');
    const group = (name) => lib.appendChild(el('h3.grp', { text: name }));

    group('Drawers');
    const fills = drawers.map((u) => u.fill);
    const typeOn = fills.length && fills.every((f) => f === fills[0]) ? fills[0] : null;
    const types = el('section');
    head(types, 'drawertype', 'Drawer type', { all: true, mixed: drawers.length > 1 && !typeOn });
    types.appendChild(el('div.types', {}, [['classic', 'Classic drawer', 'classicDrawer'], ['decor', 'Decor drawer', FACEK[stage.currentFaceplateStyle()?.key] || 'edgelabel']].map(([id, name, kind]) =>
      el('button.type.key' + (typeOn === id ? '.on' : ''), { title: `Convert every drawer to ${name}s · a drawer that can’t change says why`, onclick: () => convertAll(id) }, [glyphEl(kind, 36, 24, colors), name]))));
    lib.appendChild(types);

    const cur = stage.currentFaceplateStyle();
    const avail = new Set(stage.availableFaceplateStyles().map((x) => x.key));
    const faces = el('section.faceplates');   // a class, so the unit card's Faceplate row can scroll Build style to it
    head(faces, 'faceplate', 'Decor faceplate');
    faces.appendChild(el('div.faces', {}, stage.FACEPLATE_STYLES.map((x) => {
      const ok = avail.has(x.key) && drawers.some((u) => u.fill === 'decor');
      const b = el('button.face.key' + (!ok ? '.dis' : cur?.key === x.key ? '.on' : ''), {
        'aria-disabled': ok ? null : 'true', title: ok ? `${FACE_LABEL[x.key] || x.label}${CLUB[x.key] ? ' · Club, paid' : ' · Core, free'}` : 'Not in this collection, or no Decor drawers',
        onclick: ok ? async () => { await stage.applyFaceplateStyle(x); await adopt(); } : null,
      }, [ok ? preview(glyphEl(FACEK[x.key] || 'essential', 40, 26, colors), { fill: 'decor', w: 1, hh: 2, faceStyle: x.key, view: 'front' }, 'face') : glyphEl(FACEK[x.key] || 'essential', 40, 26, colors), FACE_LABEL[x.key] || x.label]);
      if (CLUB[x.key]) b.appendChild(el('span.clubtag', { text: 'CLUB', title: 'A Club design · paid' }));
      return b;
    })));
    /* ONE CAPTION FOR THE WORN FACEPLATE (the design critique, 2026-12-08): the section had three grey lines stacked under
       its tiles (what a faceplate is, which ones take labels, what CLUB means). Now the tiles are followed by what the worn
       one is - free or Club, and that it takes printed labels when it does - and the Club's line or card */
    if (drawers.some((u) => u.fill === 'decor') && cur?.key) {
      const takes = cur.key === 'edgelabel' || cur.key === 'classicpro';
      faces.appendChild(el('p.worn', {}, [el('b', { text: FACE_LABEL[cur.key] || cur.label }), CLUB[cur.key] ? ' · Club design' : ' · free', takes ? ' · takes printed labels' : '']));
      clubBox(faces, 'face', cur.key, FACE_LABEL[cur.key] || cur.label || '');
    }
    lib.appendChild(faces);

    /* THE BUILD'S CLOSURE (2026-12-11, Joey: "units keep their own setting"): the lit button is the build's own choice; a
       pick changes the drawers that follow the build, never one that set its own on its card. Mixed says some differ, and
       Apply to all units under it gives every drawer the build's choice, the old behavior.
       Push-Click released 2026-12-18 (rebased onto this control 2026-12-19). It is `noWall` (js/catalog/data.js): the
       bought latch runs out through the case's back hole and stands proud behind the case, so a WALL build has nowhere to
       put it and the button is disabled with that as its reason. Greying it here is the courtesy; schema.js's decode is the
       gate, for the build's closure and every drawer's. */
    const noWall = s.mount === 'wall';
    const closures = drawers.map((u) => closureWord(unitClosure(u)));
    const closureOn = closureWord(s.closure);
    // Mixed: some drawer differs from the build's choice (followers never do, so only an own one can); Apply to all units
    // shows while any drawer owns the setting, even one equal to the build's (Sol 01a26734)
    const clMixed = closures.some((c) => c !== closureOn), clOwn = drawers.filter((u) => ownsSetting(u, 'closure')).length;
    const cl = el('section');
    head(cl, 'closures', 'Closures', { all: true, mixed: clMixed, mixedTitle: MIXED_OWN });
    cl.appendChild(el('div.track.seg3', { role: 'group', 'aria-label': 'The build’s closure' }, [
      el('button.seg' + (closureOn === 'none' ? '.on' : ''), { text: 'None', 'aria-pressed': String(closureOn === 'none'), onclick: () => setBuildOpt('closure', 'none') }),
      el('button.seg' + (closureOn === 'magnet' ? '.on' : ''), { text: 'Magnets', 'aria-pressed': String(closureOn === 'magnet'), title: 'Every drawer that follows the build, and each one you add · 2 disc magnets per drawer (10×2 or 6×2 mm) · hardware store', onclick: () => setBuildOpt('closure', 'magnet') }),
      el('button.seg' + (closureOn === 'pushclick' ? '.on' : ''), {
        text: 'Push-Click', 'aria-pressed': String(closureOn === 'pushclick'),
        disabled: noWall || null,
        'aria-disabled': noWall ? 'true' : null,
        title: noWall ? 'Not for wall builds · the latch stands proud behind the case' : 'Push to open · every drawer that follows the build, and each one you add · a bought PR-001 latch and a printed set, one per drawer',
        onclick: noWall ? null : () => setBuildOpt('closure', 'pushclick'),
      }),
    ]));
    if (clOwn) cl.appendChild(applyAll('closure', clOwn));
    // what the choice adds to buy, where it is chosen: a pack of magnets matters more to a newcomer than a part count
    const mags = closures.filter((c) => c === 'magnet').length * 2;
    // a mixed build says which drawers it counts (Terra 01a25753: "(2 per drawer)" read as every drawer)
    if (mags) cl.appendChild(el('p.cost', {}, [el('b', { text: 'To buy:' }), ` ${mags} disc magnets (${mags / 2 === closures.length ? '2 per drawer' : `2 for each of the ${n(mags / 2, 'drawer')} with magnets`}), 10×2 or 6×2 mm`]));
    // Push-Click's bought part, the same way (2026-12-19): one PR-001 latch per drawer that has it; its printed set is on the parts list
    const latches = closures.filter((c) => c === 'pushclick').length;
    if (latches) cl.appendChild(el('p.cost', {}, [el('b', { text: 'To buy:' }), ` ${n(latches, 'PR-001 push-to-open latch', 'PR-001 push-to-open latches')} (${latches === closures.length ? '1 per drawer' : `1 for each of the ${n(latches, 'drawer')} with Push-Click`})`]));
    lib.appendChild(cl);

    /* MORE OPTIONS (2026-12-08): the choices a first build can leave alone, folded. Closed, the row says what each is set
       to, and names anything that must be bought or needs its own filament, so a consequential default is never out of
       sight (Sol 01a25245). The cabinets' doors and the handles stay above it: they are what the build looks like */
    const more = el('div.morebody', { id: 'ws-style-more', hidden: !st.moreOpen });
    const sum = [];   // the closed row's words, in the order the sections are built
    more.appendChild(el('h3.grp', { text: 'Drawers' }));
    // the build's stoppers, as its closure above: the lit one is the build's, Mixed when some drawer has its own
    const stopsOf = drawers.map((u) => unitStoppers(s, u)), stopOn = s.stoppers === 'none' ? 'none' : 'all';
    const stMixed = stopsOf.some((v) => v !== stopOn), stOwn = drawers.filter((u) => ownsSetting(u, 'stoppers')).length;   // "some" is never the build's (Sol 01a26734)
    sum.push(['Stoppers', stMixed ? 'Mixed' : stopOn === 'none' ? 'None' : 'All'], ['Back cover', s.backCover ? 'On' : 'Off']);
    const two = el('div.two');
    const stp = el('section');
    head(stp, 'stoppers', 'Stoppers', { mixed: stMixed, mixedTitle: MIXED_OWN });
    stp.appendChild(el('div.track.seg2', { role: 'group', 'aria-label': 'The build’s stoppers' }, [
      el('button.seg.sm' + (stopOn === 'all' ? '.on' : ''), { text: 'All', 'aria-pressed': String(stopOn === 'all'), onclick: () => setBuildOpt('stoppers', 'all') }),
      el('button.seg.sm' + (stopOn === 'none' ? '.on' : ''), { text: 'None', 'aria-pressed': String(stopOn === 'none'), onclick: () => setBuildOpt('stoppers', 'none') }),
    ]));
    if (stOwn) stp.appendChild(applyAll('stoppers', stOwn));
    const bc = el('section');
    head(bc, 'backcover', 'Back cover');
    bc.appendChild(el('div.track.seg2', { role: 'group' }, [
      el('button.seg.sm' + (!s.backCover ? '.on' : ''), { text: 'Off', onclick: async () => { await stage.setBackCover(false); await adopt(); } }),
      el('button.seg.sm' + (s.backCover ? '.on' : ''), { text: 'On', onclick: async () => { await stage.setBackCover(true); await adopt(); } }),
    ]));
    two.append(stp, bc);
    more.appendChild(two);
    /* the cover's one condition, where it is switched on (v2609: the standard drawer's tear-away front and the cover
       interfere, so the front comes out first; a Gridfinity drawer keeps its front and takes no cover). Gridfinity by
       the generator's own rule: a `variant` kept on a size with no Gridfinity drawer renders the standard drawer and
       takes a cover like one (Terra 01a1594c) */
    if (s.backCover) {
      const std = s.placed.some((u) => u.fill === 'decor' && !isGridfinity(+s.length, u) && !isChips(+s.length, u));
      const grid = s.placed.some((u) => isGridfinity(+s.length, u));
      const chip = s.placed.some((u) => u.fill === 'decor' && isChips(+s.length, u));   // the Decor chip drawer's front is closed
      const words = [std ? "Take each drawer's tear-away front out first - left in, it and the cover interfere." : '',
        grid ? 'Not on the Gridfinity drawers: their tear-away front does the same job.' : '',
        chip ? 'Not on the chip drawers: their front is closed.' : ''].filter(Boolean).join(' ');
      if (words) more.appendChild(el('p.hint.bc-hint', { text: words }));
    }
    const gridable = s.placed.filter((u) => u.fill === 'decor');
    if (gridable.length) {
      const vals = gridable.map((u) => u.variant === 'gridfinity' ? 'gridfinity' : 'standard');
      const on = vals.every((v) => v === vals[0]) ? vals[0] : null;
      const gv = el('section');
      head(gv, 'decordrawers', 'Decor drawers', { all: 'Decor drawer', mixed: !on });
      gv.appendChild(el('div.track.seg2', { role: 'group' }, [
        el('button.seg.sm' + (on === 'standard' ? '.on' : ''), { text: 'Standard', onclick: async () => { await stage.setAllVariant('standard'); await adopt(); } }),
        el('button.seg.sm' + (on === 'gridfinity' ? '.on' : ''), { text: 'Gridfinity', onclick: async () => { await stage.setAllVariant('gridfinity'); await adopt(); } }),
      ]));
      more.appendChild(gv);
      sum.push(['Decor drawers', on === 'gridfinity' ? 'Gridfinity' : on === 'standard' ? 'Standard' : 'Mixed']);
    }

    if (cabinets.length) {
      group('Cabinets');
      const doors = el('section.doors');
      head(doors, 'doorstyle', 'Door style', { all: 'cabinet' });
      const door = s.doorStyle || 'essential';
      const soonDoor = (id) => (G?.unreleased || []).includes('door:' + id);
      const DOOR_LABEL = Object.fromEntries((G?.doorStyles || []).map((d) => [d.id, d.label]));
      // the released styles first, then the ones still being designed; Classic has no door id yet, so its tile is the
      // panel's own (DOOR_SOON) until the catalog lists one
      const ids = (G?.doorStyles || []).map((d) => d.id);
      const order = [...ids.filter((id) => !soonDoor(id)), ...ids.filter(soonDoor)];
      const tiles = order.map((id) => {
        const soon = soonDoor(id), label = DOOR_LABEL[id] || id;
        const b = el('button.face.key' + (soon ? '.dis' : door === id ? '.on' : ''), {
          'aria-disabled': soon ? 'true' : null, 'aria-pressed': soon ? null : String(door === id),
          title: soon ? `${label} doors · coming soon` : `${label} doors on every cabinet${CLUB[id] ? ' · Club, or buy the set separately' : ' · Core, free'}`,
          onclick: soon ? null : async () => { if (await stage.setDoorStyle(id)) await adopt(); },
        }, [soon ? glyphEl('cabinet', 40, 26, colors) : preview(glyphEl('cabinet', 40, 26, colors), { fill: 'cabinet', w: 1, hh: 2, doorStyle: id, view: 'front' }, 'face'), label]);
        if (CLUB[id]) b.appendChild(el('span.clubtag', { text: 'CLUB', title: 'A Club design · paid' }));
        if (soon) b.appendChild(el('span.soon', { text: 'Soon' }));
        return b;
      });
      for (const [id, label] of DOOR_SOON) if (!ids.includes(id)) tiles.push(el('button.face.key.dis', { 'aria-disabled': 'true', title: `${label} doors · coming soon` }, [glyphEl('cabinet', 40, 26, colors), label, el('span.soon', { text: 'Soon' })]));
      doors.appendChild(el('div.faces', {}, tiles));
      // the one-click match: only when the drawers wear a faceplate family that has a released door of its own
      const match = cur?.key && cur.key !== door && ids.includes(cur.key) && !soonDoor(cur.key) && drawers.some((u) => u.fill === 'decor');
      if (match) doors.appendChild(el('p.note.match', {}, [`Your Decor faceplates are ${FACE_LABEL[cur.key] || cur.key}. `,
        el('button.lnk', { type: 'button', text: `Use ${DOOR_LABEL[cur.key]} doors to match`, onclick: async () => { if (await stage.setDoorStyle(cur.key)) await adopt(); } })]));
      // the Club's card for a Club door worn now; the line when the faceplates above did not already say it
      // (a free door on a build with no Decor drawer still gets the line: the faceplates' own is not drawn there, Sol 01a25721)
      if (CLUB[door] || !drawers.some((u) => u.fill === 'decor')) clubBox(doors, 'door', door, DOOR_LABEL[door] || door);
      lib.appendChild(doors);
    }

    // handles and knobs: the faceplates' bolt-on handle and the cabinet doors' knob (1H) or handle (taller) are one choice,
    // build.handleStyle (generate.js, the door's grip), so the section names both when both are in the build
    const drawerHandles = cur?.hasHandle && drawers.some((u) => u.fill === 'decor');
    if (cur?.hasHandle || cabinets.length) {
      group('Whole build');
      const hs = el('section');
      head(hs, 'handles', drawerHandles && cabinets.length ? 'Handles and knobs' : cabinets.length && !drawerHandles ? 'Door knobs and handles' : 'Handle series');
      if (drawerHandles && cabinets.length) hs.appendChild(el('p.note.scope', { text: 'Decor drawers and cabinet doors' }));
      const curH = stage.currentHandleStyle();
      const shape = (label) => /crystal/i.test(label) ? 'crystal' : /block/i.test(label) ? 'blockbar' : 'deco';
      const faceFor = cur?.hasHandle ? cur.key : 'essential';   // the preview shows the handle on a plate that takes one
      hs.appendChild(el('div.handles', {}, stage.HANDLE_STYLES.map((h) => el('button.handle.key' + (curH?.node === h.node ? '.on' : ''), { onclick: async () => { await stage.applyHandleStyle(h); await adopt(); } },
        [preview(el('span.shape.' + shape(h.label), { style: `background:${colors.handle}` }), { fill: 'decor', w: 1, hh: 2, faceStyle: faceFor, handleStyle: h.planner, handle: h, view: 'three', frame: 'handle', fit: 1.0 }, 'handle'), h.label]))));
      lib.appendChild(hs);
    }
    /* the top cover (2026-11-25; out of the fold and per case since 2026-12-08): shown wherever a frame exists at all (a
       tabletop build in its length), and wherever glass is still chosen on a build that cannot carry it, so the choice
       can be seen and taken back */
    const gplan = glassPlan(s);
    if (glassCan(s) || gplan.asked) {
      if (!(cur?.hasHandle || cabinets.length)) group('Whole build');
      const tc = el('section.topcover');
      const { wish, track } = topCoverTrack(s);
      head(tc, 'topcover', 'Top cover', { all: true, mixed: wish === null });
      tc.appendChild(track);
      topCoverLines(tc, s, gplan, wish);
      lib.appendChild(tc);
    }

    // side covers: on every build since 2026-10-17; the toggle (2026-10-20) is the record's own field, off only when
    // switched off here. Beside Feet on a tabletop, alone on the other mounts.
    const sc = el('section');
    head(sc, 'sidecovers', 'Side covers');
    // the hint on the track too, so the bubble (with its clip) stays while the mouse crosses from Off to On
    sc.appendChild(attachHint(el('div.track.seg2', { role: 'group', 'aria-label': 'Side covers', title: 'The panels on the build’s outer walls · Off leaves the case sides open and takes them off the parts list' }, [
      el('button.seg.sm' + (s.sideCovers === false ? '.on' : ''), { text: 'Off', onclick: async () => { await stage.setSideCovers(false); await adopt(); } }),
      el('button.seg.sm' + (s.sideCovers !== false ? '.on' : ''), { text: 'On', onclick: async () => { await stage.setSideCovers(true); await adopt(); } }),
    ]), HINTS.sidecovers, lib));
    more.appendChild(el('h3.grp', { text: 'Whole build' }));
    sum.push(['Side covers', s.sideCovers === false ? 'Off' : 'On']);
    const two2 = el('div.two');
    two2.appendChild(sc);
    if (s.mount === 'tabletop') {
      const ft = el('section');
      head(ft, 'feet', 'Feet');
      ft.appendChild(el('div.track.seg2', { role: 'group' }, [
        el('button.seg.sm' + (s.feet !== 'adhesive' ? '.on' : ''), { text: 'Print TPU', onclick: async () => { await stage.setFeet('tpu'); await adopt(); } }),
        el('button.seg.sm' + (s.feet === 'adhesive' ? '.on' : ''), { text: 'Buy adhesive', onclick: async () => { await stage.setFeet('adhesive'); await adopt(); } }),
      ]));
      // TPU is its own filament, adhesive feet are bought: said where it is chosen, and in the closed row
      ft.appendChild(el('p.cost', {}, s.feet === 'adhesive' ? [el('b', { text: 'To buy:' }), ' adhesive rubber feet'] : [el('b', { text: 'Needs:' }), ' TPU filament']));
      sum.push(['Feet', s.feet === 'adhesive' ? 'Adhesive, to buy' : 'Printed in TPU']);
      two2.appendChild(ft);
    }
    more.appendChild(two2);
    const fold = el('button.more', { type: 'button', 'aria-expanded': String(st.moreOpen), 'aria-controls': 'ws-style-more',
      onclick: () => { st.moreOpen = !st.moreOpen; refocus('.more'); } },
      // closed: each choice on its own row, name left and value right, so it scans as a list (the critique: five items in one
      // run-on sentence over three lines); open, the sections below say it themselves
      [el('span.words', {}, [el('b', { text: 'More options' }), ...(st.moreOpen ? [] : [el('span.sumlist', {}, sum.map(([k, v]) => el('span.srow', {}, [el('span.k', { text: k }), el('span.v', { text: v })])))])]), icon(st.moreOpen ? 'caret-up' : 'caret-down', { size: 18 })]);
    lib.append(fold, more);
  }

  /* ---------------- inspector ---------------- */
  const insp = el('aside.glass.glass-edge', { id: 'ws-insp', 'aria-label': 'This unit only', hidden: true });
  root.appendChild(insp);
  function renderInspector() {
    if (editing()) { pd.renderInspector(insp); return; }   // "This compartment" (M2)
    const sel = st.sel; const s = S();
    // the place it was scrolled to, read from the card on screen now (a scroll's event comes a frame late, after a quick click's
    // rebuild); a card that is not laid out (the stage mid-rebuild) reads 0 and is skipped
    { const old = insp.querySelector(':scope > .ibody'); if (old && old.dataset.unit === String(inspScroll.unit) && old.getClientRects().length) inspScroll.top = old.scrollTop; }
    inspRebuilding = true; insp.replaceChildren(); inspRebuilding = false;   // a blur the clearing fires on a focused field is not the user leaving it (nameRow)
    const unit = st.selId != null ? s.placed.find((u) => u.id === st.selId) : null;
    if (!sel && !unit) { insp.hidden = true; return; }
    insp.hidden = false;
    const closeBtn = el('button.x', { title: 'Deselect', 'aria-label': 'Deselect', onclick: () => select(null) }, [icon('x', { size: 16 })]);
    if (!unit) {
      insp.append(
        el('div.head', {}, [el('h2.h2', { text: 'Build part' }), closeBtn]),
        el('div.ident', {}, [el('div.wellbox.well', {}, [icon('stack', { size: 28 })]), el('div.col', {}, [el('h3', { text: sel.label || sel.node }), el('div.src', { text: 'Covers, rails and feet belong to the whole build, not to one unit.' })])]),
      );
      // a cover is where "what is on top?" gets asked: the whole top's switch, here too (2026-12-08)
      if ((sel.type === 'CoverL' || sel.type === 'CoverU') && s.placed.length) {
        const plan = glassPlan(s);
        if (glassCan(s) || plan.asked) {
          const { wish, track } = topCoverTrack(s);
          const box = el('div.topbox', {}, [el('div.row', {}, ['Top cover', wish === null ? el('span.mixed', { text: 'Mixed' }) : null].filter(Boolean)), track]);
          topCoverLines(box, s, plan, wish);
          box.appendChild(el('p.note.scope', { text: 'Click a case to change only its top.' }));
          insp.appendChild(box);
        }
      }
      return;
    }
    const idx = s.placed.indexOf(unit) + 1;
    const fill = (G?.fills || []).find((f) => f.id === unit.fill);
    const cur = stage.currentFaceplateStyle();
    const kind = unit.fill === 'classic' ? 'classicDrawer' : unit.fill === 'shelf' ? 'shelf' : unit.variant === 'gridfinity' ? 'gridfinity' : (FACEK[cur?.key] || 'edgelabel');
    const wall = G?.interior || { wWall: 17, hWall: 8 };
    // a Club faceplate wears the CLUB pill of the faceplate tiles, not "· ✦ Club" (the layout handoff's item 2, 2026-12-10)
    const srcText = unit.fill === 'decor' ? `${FACE_LABEL[cur?.key] || 'Decor'} faceplate` : unit.fill === 'classic' ? 'Print-in-place handle' : unit.fill === 'cabinet' ? 'Shelf with a door' : 'Open shelf';
    const srcMore = unit.fill === 'decor' ? `${pd && pd.isParts(unit) ? ' · parts drawer' : unit.variant === 'gridfinity' ? ' · Gridfinity' : ''}` : '';
    const srcEl = el('div.src', {}, [srcText, unit.fill === 'decor' && CLUB[cur?.key] ? el('span.clubtag', { text: 'CLUB', title: 'A Club design · paid' }) : null, srcMore || null].filter(Boolean));
    /* THE CARD (the layout handoff's item 2, Joey 2026-12-10): at 1280 x 655 it got 446 px and Move, Duplicate and Remove sat
       below its fold. Now: one header line ("This unit only · 1 of 3"), the picture with the title and "Add a name" (the
       Name row is gone), Width and Height side by side, the settings, and the actions in a footer pinned to the card's
       bottom; on a desktop the part between scrolls when it must. A phone's card is a sheet: the same order, nothing pinned */
    const box = el('div.ibody');
    insp.append(
      el('div.head', {}, [el('h2.h2', {}, ['This unit only', el('span.idx', { text: ` · ${idx} of ${s.placed.length}` })]), closeBtn]),
      box,
    );
    box.append(
      el('div.ident', {}, [
        el('div.wellbox.well', {}, [preview(glyphEl(kind, 79, 50, { ...colors, front: frontFor(unit.fill) }), { fill: unit.fill, w: unit.w, hh: unit.hh, variant: unit.variant || null, lip: unit.lip || null, view: 'three', fit: 1.0, size: 512, unitId: unit.id }, 'insp')]),
        el('div.col', {}, [
          ...nameRow(unit, fill),   // the title, and the unit's own name (2026-11-06) behind "Add a name" or the title itself
          el('div.dims', { text: `${unit.w}W·${unit.hh / 2}H · inside ${unit.w * 88 - wall.wWall} × ${Math.round((unit.hh / 2) * 56 - wall.hWall)} × ${INSIDE[length] ?? length} mm` }),
          srcEl,
        ]),
      ]),
    );
    // the issue card's warning for this unit, repeated here (the brief)
    for (const i of issues()) if (i.kind !== 'glass' && i.ids.includes(unit.id)) box.appendChild(el('div.warnbox', {}, [el('b', { text: i.title + ' ' }), i.text,
      // the flex fix for this case, where there is one (2026-12-11)
      ...(i.kind === 'flex' ? (() => { const p = flexPlan(S(), unit.id); if (!p.ok) return []; return [el('button.key.sm.strong.wfix', { text: S().mount === 'tabletop' ? `Put this ${unit.w}W on top` : `Put this ${unit.w}W below them`, onclick: () => flexFix(unit.id) })]; })() : [])]));
    const Rs = R();
    {
      // the Type row: all four units on every unit (2026-12-03). One this unit cannot become is greyed, never hidden, and
      // stays tappable so a touch screen hears the reason (a disabled button swallows the tap, and a title never shows on
      // touch); one that grows or splits the unit says so on its face - "+0.5H", "2 × 2H" - before the tap, not after
      const TYPES = [['classic', 'Classic'], ['decor', 'Decor'], ['shelf', 'Shelf'], ['cabinet', 'Cabinet']];
      box.appendChild(el('div.track.seg4', { role: 'group', 'aria-label': 'Type' }, TYPES.map(([id, text]) => {
        const on = unit.fill === id, plan = on ? null : planRetype(s, Rs, unit.id, id);
        const note = !plan || !plan.ok ? null : plan.kind === 'grow' ? `+${(plan.pieces[0].hh - unit.hh) / 2}H`
          : plan.kind === 'split' ? (new Set(plan.pieces.map((q) => q.hh)).size === 1 ? `${plan.pieces.length} × ${plan.pieces[0].hh / 2}H` : plan.pieces.map((q) => `${q.hh / 2}H`).join('+')) : null;
        const b = el('button.seg' + (on ? '.on' : ''), { 'data-type': id, 'aria-pressed': String(on), 'aria-disabled': !on && !plan.ok ? 'true' : null,
          title: on ? `This is a ${G.fills.find((f) => f.id === id)?.label || id}` : describeRetype(plan, Rs),
          onclick: () => setUnitFill(unit.id, id) }, [text, note ? el('span.seg-note', { text: note, 'aria-hidden': 'true' }) : null].filter(Boolean));
        return b;
      })));
    }
    // Width and Height side by side, each with its label over its stepper (the layout handoff's item 2)
    const stepper = (label, value, onMinus, onPlus) => el('div.size', { role: 'group', 'aria-label': label }, [el('div.lbl', { text: label, 'aria-hidden': 'true' }), el('div.stepper', {}, [el('button.key', { text: '−', 'aria-label': `${label} smaller`, onclick: onMinus }), el('b.mono', { text: value }), el('button.key', { text: '+', 'aria-label': `${label} larger`, onclick: onPlus })])]);
    box.appendChild(el('div.sizes', {}, [
      stepper('Width', `${unit.w}W`, () => resize(unit.id, -1, 0), () => resize(unit.id, 1, 0)),
      stepper('Height', `${unit.hh / 2}H`, () => resize(unit.id, 0, -1), () => resize(unit.id, 0, 1)),
    ]));
    /* this case's top (2026-12-08): on a top-row case of a build that can carry glass, or one that still asks for it.
       What it asks for is what the switch shows; where that is glass and it gets covers, the line says why */
    if (unit.y === Math.min(...s.placed.map((q) => q.y))) {
      const plan = glassPlan(s), want = wantsGlass(s, unit), got = plan.ids.has(unit.id);
      if (glassCan(s) || want) {
        const fits = glassCan(s) && GLASS_TOP.widths.includes(unit.w);
        box.appendChild(el('div.row.toprow', {}, ['Top', el('div.track.seg2.mini', { role: 'group', 'aria-label': 'Top of this case' }, [
          el('button.seg.sm' + (!want ? '.on' : ''), { text: 'Covers', 'aria-pressed': String(!want), onclick: () => setTopOf(unit.id, 'standard') }),
          el('button.seg.sm' + (want ? '.on' : ''), { text: 'Glass', 'aria-pressed': String(want), disabled: !fits && !want,
            title: fits ? 'A printed frame and a tempered glass cutting board on this case · no stoppers under it' : glassCan(s) ? `Glass boards come in ${GLASS_SIZES} only` : `A glass top is for ${GLASS_TOP.lengths.join(', ')} mm Tabletop builds`,
            onclick: () => setTopOf(unit.id, 'glass') }),
        ])]));
        if (want && !got) box.appendChild(el('p.note.used', {}, [el('b', { text: 'Glass chosen · standard covers used. ' }), glassWhy(s, plan, unit)]));
      }
    }
    if (unit.fill === 'classic' || unit.fill === 'decor') {
      /* FOLLOWS THE BUILD UNLESS CHANGED (the layout handoff's item 2, unblocked by Joey 2026-12-11): a pick here is this
         drawer's own, marked OWN, unless it is the build's choice, which makes it follow the build again. OWN opens "Use the
         build's ..." */
      box.appendChild(el('div.grp', { text: 'Follows the build unless changed' }));
      const pick = (key, apply, isBuilds) => setUnitOption(unit.id, (p, s2) => { apply(p, s2); const own = new Set(p.own || []);
        if (isBuilds(s2)) own.delete(key); else own.add(key); if (own.size) p.own = OWNABLE.filter((k) => own.has(k)); else delete p.own; });
      const cOn = closureWord(unitClosure(unit));
      // a pick equal to the build's own closure follows the build again; Push-Click is refused on a wall build here too (noWall)
      const cWall = s.mount === 'wall';
      box.appendChild(el('div.row', {}, [el('span.rlab', {}, ['Closure', ownsSetting(unit, 'closure') ? ownTag(unit, 'closure', CLOSURE_WORD[closureWord(s.closure)]) : null]), el('div.track.seg3.mini', { role: 'group', 'aria-label': 'This drawer’s closure' }, [
        el('button.seg.sm' + (cOn === 'none' ? '.on' : ''), { text: 'None', 'aria-pressed': String(cOn === 'none'), onclick: () => pick('closure', (p) => { delete p.closure; }, (s2) => closureWord(s2.closure) === 'none') }),
        el('button.seg.sm' + (cOn === 'magnet' ? '.on' : ''), { text: 'Magnets', 'aria-pressed': String(cOn === 'magnet'), onclick: () => pick('closure', (p) => { p.closure = 'magnet'; }, (s2) => s2.closure === 'magnet') }),
        el('button.seg.sm' + (cOn === 'pushclick' ? '.on' : ''), { text: 'Push-Click', 'aria-pressed': String(cOn === 'pushclick'), disabled: cWall || null, 'aria-disabled': cWall ? 'true' : null,
          title: cWall ? 'Not for wall builds · the latch stands proud behind the case' : 'Push to open · a bought PR-001 latch and a printed set',
          onclick: cWall ? null : () => pick('closure', (p) => { p.closure = 'pushclick'; }, (s2) => s2.closure === 'pushclick') }),
      ])]));
      const keys = Array.from({ length: unit.w }, (_, k) => `${unit.id}:${k}`);
      const sOn = unitStoppers(s, unit);
      box.appendChild(el('div.row', {}, [el('span.rlab', {}, ['Stoppers', ownsSetting(unit, 'stoppers') ? ownTag(unit, 'stoppers', s.stoppers === 'none' ? 'None' : 'All') : null]), el('div.track.seg2.mini', { role: 'group', 'aria-label': 'This drawer’s stoppers' }, [
        el('button.seg.sm' + (sOn === 'all' ? '.on' : ''), { text: 'All', 'aria-pressed': String(sOn === 'all'), onclick: () => pick('stoppers', (p, s2) => { s2.removedStoppers = s2.removedStoppers.filter((k) => !keys.includes(k)); }, (s2) => s2.stoppers !== 'none') }),
        el('button.seg.sm' + (sOn === 'none' ? '.on' : ''), { text: 'None', 'aria-pressed': String(sOn === 'none'), onclick: () => pick('stoppers', (p, s2) => { s2.removedStoppers = [...new Set([...s2.removedStoppers, ...keys])]; }, (s2) => s2.stoppers === 'none') }),
      ])]));
      /* the drawer type (2026-11-07): Standard, Gridfinity (Decor, on its sizes) and Chip (Classic and Decor, 1W-0.5H); behind
         ?partsdrawer=1 a Decor drawer also offers main's Parts drawer (merged 2026-11-08). Gridfinity and Parts drawer are greyed
         with the reason on a size that cannot take them. Chip is shown only on a chip size and left out everywhere else (Joey,
         2026-11-23: "can chip only show as an option when it's for a drawer that fits chips, since a majority of all the
         drawers don't have chip versions"). A drawer only wears chips on a chip size (isChips), so the lit button is never the
         one left out. With Standard the only type left, as on a Classic drawer off the chip size, there is nothing to choose
         and the row is not drawn (Joey, asked the same day whether to show Standard alone: "Keep it hidden"). The lit one is
         the body the stage draws: a variant kept on a size without that body renders, and reads, Standard (the generator's
         rule). Choosing one opens the drawer, so its body shows (main's rule, ca110f8).
         Open Bin (2026-12-04) follows Chip's rule: a Classic drawer at 1H only, left out everywhere else, Decor included. */
      const gfOk = unit.fill === 'decor' && Rs.gridfinityOk(unit), chipOk = chipSizeOk(+s.length, unit), binOk = openBinSizeOk(+s.length, unit);
      const pdOn = unit.fill === 'decor' && !!pd, pdOk = pdOn && pd.sizeOk(unit), parts = pdOn && pd.isParts(unit);
      const body = isChips(+s.length, unit) ? 'chips' : isOpenBin(+s.length, unit) ? 'openBin' : parts ? 'parts' : gfOk && unit.variant === 'gridfinity' ? 'gridfinity' : 'standard';
      const choose = (fn) => () => { openDrawer(unit.id); setUnitOption(unit.id, fn); };
      const types = [
        el('button.seg.sm' + (body === 'standard' ? '.on' : ''), { text: 'Standard', onclick: choose((p) => { delete p.variant; }) }),
        unit.fill === 'decor' ? el('button.seg.sm' + (body === 'gridfinity' ? '.on' : ''), { text: 'Gridfinity', disabled: !gfOk,
          title: gfOk ? 'A Gridfinity grid in the floor' : `Gridfinity drawers come in ${G.gridfinity.heights.join(', ')}H for ${G.gridfinity.lengths.join(', ')}`,
          onclick: choose((p) => { p.variant = 'gridfinity'; }) }) : null,
        pdOn ? el('button.seg.sm' + (body === 'parts' ? '.on' : ''), { text: 'Parts drawer', disabled: !pdOk,
          title: pdOk ? 'Compartments, label holders, scoops and ramps inside, generated to your layout' : pd.sizeWhy(unit.w, unit.hh / 2),
          onclick: choose((p) => { p.variant = 'parts'; }) }) : null,
        chipOk ? el('button.seg.sm' + (body === 'chips' ? '.on' : ''), { text: 'Chip',
          title: `Holds up to ${G.chips.lanes * G.chips.slotsPerLane[+s.length]} filament sample chips on edge`,
          onclick: choose((p) => { p.variant = 'chips'; }) }) : null,
        binOk ? el('button.seg.sm' + (body === 'openBin' ? '.on' : ''), { text: 'Open Bin',
          title: 'Open front above the grip, so small parts sit one reach away',
          onclick: choose((p) => { p.variant = 'openBin'; }) }) : null,
      ].filter(Boolean);
      // the unit card review (2026-12-11): what is inside this drawer, under its own label, after what follows the build
      const insideLbl = el('div.grp', { text: 'Inside this drawer' }); let insideShown = false;
      const inside = (row) => { if (!insideShown) { box.appendChild(insideLbl); insideShown = true; } box.appendChild(row); };
      if (types.length > 1) inside(el('div.row', {}, ['Drawer', el('div.track.mini.seg' + types.length, { role: 'group', 'aria-label': 'Drawer type' }, types)]));
      /* the drawer's insert (2026-11-25): a dropdown, because more inserts are planned (Joey). Only on a plain drawer of
         a size an insert exists in; absence IS no insert, so "None" deletes the field. Choosing one opens the drawer. */
      const insOpts = body === 'standard' ? (G.inserts || []).filter((k) => k.lengths.includes(+s.length) && k.widths.includes(unit.w) && k.heights.includes(unit.hh / 2)) : [];
      if (insOpts.length) {
        /* ⚠ a `variant` can be KEPT on a size that has no such body (the generator's rule): the drawer then draws, and
           reads here, Standard, yet the generator and the bill give a drawer with ANY variant no insert. So the picker
           reads None while one is kept, and choosing an insert drops the idle variant - the drawer is plain from then on,
           which is what the visitor was already looking at (Sol 01a214c5). */
        const curIns = !unit.variant && insOpts.some((k) => k.id === unit.insert) ? unit.insert : '';
        const selEl = el('select.ins', { 'aria-label': 'Drawer insert', onchange: (e) => { const v = e.target.value; openDrawer(unit.id);
          setUnitOption(unit.id, (p) => { if (v) { p.insert = v; delete p.variant; } else delete p.insert; }); } },
          [el('option', { value: '', text: 'None' }), ...insOpts.map((k) => el('option', { value: k.id, text: k.label }))]);
        selEl.value = curIns;
        inside(el('div.row', {}, ['Insert', selEl]));
      }
      if (parts) box.appendChild(pd.unitSection(unit));   // the plan thumbnail, the layout code, Edit compartments, the download
      /* EVERY DECOR DRAWER (the unit card review, 2026-12-11): the faceplate is the build's, one for every Decor drawer; named
         here as the cabinet's Door row names the door, under a label that says its reach */
      if (unit.fill === 'decor') {
        box.appendChild(el('div.grp', { text: 'Every Decor drawer' }));
        box.appendChild(el('div.row', {}, ['Faceplate', el('div.doorrow', {}, [el('span.dname', {}, [FACE_LABEL[cur?.key] || cur?.label || 'Decor', CLUB[cur?.key] ? el('span.clubtag', { text: 'CLUB', title: 'A Club design · paid' }) : null].filter(Boolean)),
          el('button.lnk', { type: 'button', text: 'Change in Build style', title: 'Every Decor drawer shares one faceplate', onclick: () => openStyleAt('faceplates') })].filter(Boolean))]));
      }
    }
    if (unit.fill === 'shelf') {
      const stops = [['none', 'None'], ['front', 'Front']]; if (G.shelfMidLipLengths.includes(+s.length)) stops.push(['both', 'Front + mid']);
      const curLip = stops.some(([id]) => id === (unit.lip || 'none')) ? (unit.lip || 'none') : 'front';
      box.appendChild(el('div.row', {}, ['Lip', el('div.track.mini', { role: 'group', style: `grid-template-columns: repeat(${stops.length}, minmax(0, 1fr))` }, stops.map(([id, label]) =>
        el('button.seg.sm' + (curLip === id ? '.on' : ''), { text: label, onclick: () => setUnitOption(unit.id, (p) => { if (id === 'none') delete p.lip; else p.lip = id; }) })))]));
    }
    if (unit.fill === 'cabinet') {
      // the door's hinge side (2026-11-19): absence is left-hinged, so only "right" is ever written
      const hand = unit.hinge === 'right' ? 'right' : 'left';
      box.appendChild(el('div.row', {}, ['Hinge', el('div.track.mini', { role: 'group', 'aria-label': 'Door hinge side', style: 'grid-template-columns: repeat(2, minmax(0, 1fr))' }, [
        el('button.seg.sm' + (hand === 'left' ? '.on' : ''), { text: 'Left', title: 'The door swings open to the left', onclick: () => setUnitOption(unit.id, (p) => { delete p.hinge; }) }),
        el('button.seg.sm' + (hand === 'right' ? '.on' : ''), { text: 'Right', title: 'The door swings open to the right · mirrored door and hardware', onclick: () => setUnitOption(unit.id, (p) => { p.hinge = 'right'; }) }),
      ])]));
      // the door's style is the build's, one for every cabinet (2026-11-23): named here, with the way to it
      const ds = (G?.doorStyles || []).find((d) => d.id === (s.doorStyle || 'essential'));
      box.appendChild(el('div.grp', { text: 'Every cabinet' }));   // its reach, said (the unit card review, 2026-12-11)
      box.appendChild(el('div.row', {}, ['Door', el('div.doorrow', {}, [el('span', { text: (ds?.label || 'Essential') + (CLUB[ds?.id] ? ' ✦' : '') }),
        el('button.lnk', { type: 'button', text: 'Change in Build style', title: 'Every cabinet shares one door style', onclick: () => openStyleAt('doors') })])]));
    }
    /* back as "Open drawer" (Joey 2026-12-11, of a "Peek inside" chip on the card's picture: "that's a weird place for the
       button, and peek inside sounds odd compared to open drawer") */
    /* Open drawer (or door) is the last of the settings: the footer holds what acts on the unit, and the handoff's row had no
       room for a fourth button (about 350 px of them in 289) */
    // none on a shelf (the full pass's B4, 2026-12-12): a disabled "Open drawer" looked like any other button and did nothing
    if (unit.fill !== 'shelf') box.appendChild(el('button.key.peek' + (st.peeking === unit.id ? '.on' : ''), { title: unit.fill === 'cabinet' ? 'Swing the door open on the model' : 'Slide the drawer open on the model', onclick: () => togglePeek(unit.id) },
      // the eject icon beside the words (Joey 2026-12-11: the icon alone was weighed and the words kept)
      [icon('eject', { size: 16 }), unit.fill === 'cabinet' ? (st.peeking === unit.id ? 'Close door' : 'Open door') : (st.peeking === unit.id ? 'Close drawer' : 'Open drawer')]));
    /* THE FOOTER, pinned: Move (the alternative to dragging, Astra: one column at a time, past the build's edge too, within
       the mount's cap), Duplicate, and Remove at the far end in the danger color */
    insp.appendChild(el('div.ifoot', {}, [
      el('div.move', { role: 'group', 'aria-label': 'Move this unit' }, [
        el('button', { 'aria-label': 'Move left', title: 'One column left · ←', onclick: () => { select(unit.id); nudge('left'); } }, [icon('arrow-left', { size: 16 })]),
        el('span.word', { text: 'Move', 'aria-hidden': 'true' }),
        el('button', { 'aria-label': 'Move right', title: 'One column right · →', onclick: () => { select(unit.id); nudge('right'); } }, [icon('arrow-right', { size: 16 })]),
      ]),
      el('button.key', { text: 'Duplicate', title: 'A copy on the nearest valid spot', onclick: () => duplicateUnit(unit.id) }),
      el('button.key.danger', { text: 'Remove', title: 'Remove this unit · Delete', onclick: () => removeUnit(unit.id) }),
    ]));
    /* the card's middle scrolls on a short screen, and every edit rebuilds it: the same unit's card keeps its place. Kept in
       a variable, not read back from the old card: an edit can render the card once with no unit (the stage re-selecting
       after a rebuild), which cleared it */
    /* restored here, and held for two frames: under load Chrome dropped a freshly built card's position back to 0 a frame
       after it was set (measured in the suite, never alone), and that 0 then read as the visitor's own scroll. Scroll events
       in those frames are the restore's, not the visitor's; one from a card already replaced reads 0 and is skipped too */
    let restoring = false;
    if (inspScroll.unit !== unit.id) inspScroll = { unit: unit.id, top: 0 };
    else if (inspScroll.top) {
      const want = inspScroll.top; restoring = true; box.scrollTop = want;
      requestAnimationFrame(() => { if (box.isConnected && inspScroll.unit === unit.id && Math.abs(box.scrollTop - want) > 1) box.scrollTop = want;
        requestAnimationFrame(() => { restoring = false; }); });
    }
    box.dataset.unit = String(unit.id);
    /* MORE BELOW (the unit card review, Joey 2026-12-11): at 1280 x 655 a drawer's card shows one settings row and scrolled
       with no sign of it; while more sits below, a fade at the body's foot and "More below" on the footer's edge (a press
       scrolls there) */
    const foot = insp.querySelector('.ifoot');
    const more = el('button.morecue', { type: 'button', hidden: true, title: 'Scroll to the rest of this unit’s settings', onclick: () => box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }) }, ['More below ', el('span', { text: '↓', 'aria-hidden': 'true' })]);
    if (foot) foot.prepend(more);
    const updMore = () => { if (!box.isConnected) return; const over = box.scrollHeight - box.clientHeight - box.scrollTop > 6;
      // a cue pressed from the keyboard hands it on to the footer before it hides, not to nowhere (Sol 01a2681a)
      if (!over && document.activeElement === more) { try { foot?.querySelector('button:not(.morecue)')?.focus({ preventScroll: true }); } catch { /* gone */ } }
      more.hidden = !over; box.classList.toggle('fade-more', over); };
    box._updMore = updMore;
    requestAnimationFrame(updMore);
    // a row that grows or shrinks later (a font arriving, a section opening) moves the end too; dropped with the card (Sol 01a2681a)
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => { if (!box.isConnected) { ro.disconnect(); return; } updMore(); }); ro.observe(box); for (const ch of box.children) ro.observe(ch); }
    box.addEventListener('scroll', () => { if (box.isConnected && !restoring) inspScroll = { unit: unit.id, top: box.scrollTop }; updMore(); }, { passive: true });
  }

  /* the load check on or off (2026-12-07): the toolbar's button, the card's Show where / Hide marks. On opens the card that
     explains the marks (a touch screen has no hover); off closes it when nothing else is in it */
  function setFlex(on) {
    st.flexOn = on; saveFlexPref(on);
    if (on && flexRisks(S()).length) st.issuesOpen = true;
    else if (!on && !issues().some((i) => i.kind !== 'flex-off')) st.issuesOpen = isPhone() ? st.issuesOpen : false;
    showFlexNote(null); renderAll();
  }
  /* ---------------- toolbar, board, dock, issue card, menu ---------------- */
  const bar = toolbar(stage, {
    measure: true,
    view: { get: () => st.view, set: (v) => { st.view = v; st.armed = st.armed && true; renderAll(); } },
    history: { undo: () => store.undo(), redo: () => store.redo(), get canUndo() { return store.canUndo; }, get canRedo() { return store.canRedo; } },
    eraser: { get: () => st.eraser, set: (on) => { st.eraser = on; if (on) { st.armed = false; select(null); } renderAll(); } },
    // the load check (2026-12-07): on shows the flex marks and opens the card that explains them (a touch screen has no hover)
    flex: {
      get: () => st.flexOn,
      set: (on) => setFlex(on),
      level: () => { const r = flexRisks(S()); return r.some((f) => f.level === 'severe') ? 'severe' : r.some((f) => f.level === 'likely') ? 'likely' : r.length ? 'slight' : null; },
      count: () => { const r = flexRisks(S()), lv = r.some((f) => f.level === 'severe') ? 'severe' : r.some((f) => f.level === 'likely') ? 'likely' : 'slight'; return r.filter((f) => f.level === lv).length; },
    },
  });
  const tools = bar.el;
  tools.querySelector('.measure').addEventListener('click', () => { if (stage.blank) { stage.setDims(false); bar.sync(); say('Nothing to measure yet · place a unit first.'); } measureOn = stage.dimsOn; });   // after the toolbar's own toggle
  root.appendChild(tools);
  const brd = board({
    state: S, colors: () => ({ ...colors }), armed: () => st.armed ? armedSize() : null, selected: () => st.selId,
    // the hatched cells: an unfinished tabletop top always; the empty slots under (or above) a case only as a DRAG preview
    // (Joey, 2026-10-25: after settling no floating gap should remain, so the voids are not a standing warning)
    flagged: () => flaggedIds(issues()), flex: () => { const i = issues().find((x) => x.kind === 'flex'); return i ? { marks: i.marks, text: (level) => flexAdvice(S(), level) } : null; }, deficit: (dragging) => [...(S().mount === 'tabletop' ? R().tabletopCompletion().cells : []), ...(dragging ? openCells(S(), R()) : [])],
    canPlace: (x, y, w, hh, id) => R().canPlace(x, y, w, hh, id), labelOf: (u) => u.label || '',
    // the redesign: the board shows the SAME "+" spots as the 3D view, a drag is judged by the same calculation (past
    // the build's edges within the cap), and the margin either side is the room the cap leaves (3 columns, or the armed width if wider)
    spots: () => (st.armed ? [...placementSpots(), ...refusedSpots(), ...swapSpots()] : []),   // and the replace spots (kind 'swap', 2026-12-03)   // the refused cells too (kind 'no'): the board draws them muted
    onRefused: (sp) => { st.chosen = sp; renderChoice(); },   // a tap on one says why (the chip)
    // judged in the moving unit's OWN headroom frame (as the 3D drag is), so a taller unit can go on top of the build;
    // the answer carries where gravity settles it, which is where the board draws the ghost
    canMove: (id, x, y) => { const u = S().placed.find((p) => p.id === id); if (!u) return { ok: false }; const f = dragFrame(u); const c = moveCheck(u, x, y + f.delta, f.sel); return c.g ? { ok: true, y: c.y - f.delta } : { ok: false, why: c.why }; },
    topRoom: () => { const s = S(); return s.mount === 'tabletop' && s.placed.length ? Math.max(0, Math.max(...s.placed.map((p) => p.hh)) - Math.min(...s.placed.map((p) => p.y))) : 0; },
    sections: () => sectionCount(),   // (defined further down, with the Dock: read at call time)
    margin: () => { const s = S(); const span = s.placed.length ? Math.max(...s.placed.map((p) => p.x + p.w)) - Math.min(...s.placed.map((p) => p.x)) : 0; return Math.max(0, Math.min(R().capW() - span, Math.max(3, st.armed ? armedSize().w : 0))); },   // 3: a drag "three columns over" (Joey)
    onSelect: (id) => { if (st.eraser && id != null) { removeUnit(id); return; } select(id); },
    onPlace: (x, y, sp) => (sp && sp.kind === 'swap' ? replaceAt(sp) : placeAt(x, y)), onGrid: gridOp,
    // the same check as the preview, then the move in that frame (exact: moveTo gives the unit its headroom first)
    onMove: (id, x, y) => { const u = S().placed.find((p) => p.id === id); if (!u) return; const f = dragFrame(u); const c = moveCheck(u, x, y + f.delta, f.sel); if (!c.g) { say(c.why); renderAll(); return; } moveTo(id, x, y, { exact: true }); },
  });
  brd.el.hidden = true;
  root.appendChild(brd.el);

  const dock = el('footer.glass', { id: 'ws-dock' });
  root.appendChild(dock);
  const dims = () => {
    const sz = stage.buildSize?.();
    if (sz && !st.stageErrors) return `${Math.round(sz.x)} × ${Math.round(sz.y)} × ${Math.round(sz.z)}`;
    const placed = S().placed;
    const W = (Math.max(0, ...placed.map((u) => u.x + u.w)) - Math.min(99, ...placed.map((u) => u.x))) * 88, H = (Math.max(0, ...placed.map((u) => u.y + u.hh)) - Math.min(99, ...placed.map((u) => u.y))) * 28;
    return `${Math.max(0, W)} × ${Math.max(0, H)} × ${length}`;
  };
  /* SEPARATE SECTIONS (2026-10-16): columns with a gap between them are separate runs, each finished on its own - the
     tabletop-completion contract, the BOM's rails and covers and the 3D model all treat them so (measured: a gap build's
     parts equal its sections built apart). Said in the Dock and on the board, so a gap reads as a choice. */
  const sectionCount = () => { const cols = [...new Set(S().placed.flatMap((p) => Array.from({ length: p.w }, (_, i) => p.x + i)))].sort((a, b) => a - b); return cols.filter((c, i) => i === 0 || c !== cols[i - 1] + 1).length; };
  const SECTION_WHY = { tabletop: 'its own top covers, foot rails and feet', wall: 'its own wall brackets', 'under-table': 'its own under-table rails' };
  function renderDock() {
    if (editing()) { pd.renderDock(dock); return; }   // compartments, weight, print size, Done (M2)
    /* an empty build (2026-12-07): what to do next, and no way on to a parts list of nothing */
    if (!S().placed.length) {
      dock.replaceChildren(
        el('div.group.empty', {}, [el('span.big', { text: '0' }), el('span.unit-lbl', { text: 'units' })]),
        el('p.next', { text: st.armed ? `${isPhone() ? 'Tap' : 'Click'} the + to place your first unit.` : 'Pick a unit and a size to start.' }),
        // a phone's dock has no room for a button that does nothing yet (360 px: the words alone fill it)
        isPhone() ? '' : el('button.cta', { 'aria-disabled': 'true', title: 'Place a unit first', onclick: () => say('Place a unit first · colors are picked for what is in your build.') }, [icon('palette', { size: 20 }), 'Pick colors']),
      );
      return;
    }
    const list = issues(); const k = list.filter((i) => i.sev !== 'caution').length; const secs = sectionCount();
    // a caution leaves the layout valid (2026-12-03): the pill says so, with the caution beside it, and opens the same card
    const cautions = list.filter((i) => i.sev === 'caution'), c = cautions.reduce((a, i) => a + i.ids.length, 0);
    // the pill names the worst level and its count, in that level's colour (the card lists the rest)
    const fx = cautions.find((i) => i.kind === 'flex'), fxOff = cautions.find((i) => i.kind === 'flex-off'), FLEX_PILL = { severe: 'will bow', likely: 'likely to bow', slight: 'may flex' };
    const gl = cautions.find((i) => i.kind === 'glass');   // glass chosen, covers used (2026-12-08): the flex caution's place when there is none
    // a wide case that will bow, or likely will, leads the pill, in amber (the UI review, 2026-12-25): "Layout valid" in green
    // beside "1 will bow" read as all clear. It is still a caution: nothing is refused, and a slight one stays beside the words
    const bend = !k && fx && (fx.worst === 'severe' || fx.worst === 'likely') ? fx : null;   // the load check on: off, a phone keeps the badge alone (Joey 2026-12-07, hidden by default)
    const bendWord = bend ? `${isPhone() ? bend.worstCount : n(bend.worstCount, 'case')} ${FLEX_PILL[bend.worst]}` : '';
    const cautWord = fx ? `· ${fx.worstCount} ${FLEX_PILL[fx.worst]}` : gl ? `· ${gl.pill}` : `· ${c} may flex`;
    dock.replaceChildren(...[
      el('button.status' + (k ? '.issue' : bend ? '.issue.bend' : (c || gl) ? '.caution' : ''), { title: k ? 'Open the issue card' : (c || gl) ? cautions.map((i) => i.title).join(' ') + ' Open the card for why and what helps.' : 'Every unit is supported and in the collection', 'aria-expanded': String(st.issuesOpen), onclick: () => { st.issuesOpen = !st.issuesOpen; if (st.issuesOpen && phone) phone.collapse(); renderIssues(); renderDock(); } }, [el('span.dot'), k ? n(k, 'issue') : bend ? el('span.caut.' + bend.worst, { text: bendWord }) : 'Layout valid', !k && !bend && (c || gl) && !isPhone() ? el('span.caut.' + (fx ? fx.worst : gl ? 'note' : 'slight'), { text: cautWord }) : null,
        // a phone's pill keeps to the badge beside "Layout valid": words after it widened the dock past a 360 px screen (the S23 shot, 2026-12-07)
        !bend && (fxOff || (fx && isPhone())) ? el('span.flex-badge.' + (fxOff || fx).worst, { text: '!', 'aria-hidden': 'true' }) : null].filter(Boolean)),   // on a phone the card shows over the sheets' handles: an open sheet would cover it
      el('div.group', {}, [el('span.big', { text: String(S().placed.length) }), el('span.unit-lbl', { text: S().placed.length === 1 ? 'unit' : 'units' })]),   // "1 unit" (the full pass, T3)
      el('div.group', { title: 'Width × height × depth' }, [el('span.big', {}, sizeParts(dims())), el('span.unit-lbl', { text: 'mm' })]),
      secs > 1 ? el('div.group.sections', { title: `A gap splits the build into ${secs} separate sections · each gets ${SECTION_WHY[S().mount] || 'its own mounting parts'} (the parts list counts them)` }, [el('span.big', { text: String(secs) }), el('span.unit-lbl', { text: 'sections' })]) : null,
      /* the next step is Colors (2026-12-21, Joey, from the preview: "Pick colors becomes the big orange main button"): Get parts
         list stays, a real button but the quiet one, and on a phone it goes (Parts is in the tab bar) */
      el('button.next-parts', { title: 'The parts list for this build · the Parts tab', onclick: () => ctx.switchTo('parts') }, ['Get parts list', icon('arrow-right', { size: 18 })]),
      el('button.cta', { title: 'Pick colors for this build · the Colors tab', onclick: () => ctx.switchTo('colors') }, [icon('palette', { size: 20 }), 'Pick colors']),
    ].filter(Boolean));
  }
  const card = el('div.glass', { id: 'ws-issues', role: 'dialog', 'aria-label': 'Build issues', hidden: true });
  root.appendChild(card);
  let showIdx = 0;
  const bowed = (list) => list.some((i) => i.kind === 'flex' && i.worst !== 'slight');
  function renderIssues() {
    const list = issues();
    hideHint();   // its Fill all may be under the bubble and is about to be rebuilt
    if (editing() || !st.issuesOpen || !list.length) { card.hidden = true; st.issuesOpen = st.issuesOpen && list.length > 0 && !editing(); return; }
    card.hidden = false;
    const hard = list.filter((i) => i.sev !== 'guide' && i.sev !== 'caution').length;
    // Fill all (the empty slots) takes the hover hint; the other fixes keep their one-line text
    const fixBtn = (i) => i.kind === 'gaps' ? attachHint(el('button.key.sm.strong', { text: i.fix.label, title: 'A 1W case in every red slot at once · one Undo takes them out again', onclick: i.fix.run }), HINTS.fill, card) : el('button.key.sm' + (i.kind === 'flex' ? '' : '.strong'), { text: i.fix.label, onclick: i.fix.run });   // Hide marks fixes nothing: the rearranging button beside it is the main one
    card.replaceChildren(
      el('div.ihead', {}, [el('b', { text: hard ? `${n(hard, 'issue')} to fix before printing` : list.every((i) => i.sev === 'caution') ? (list.some((i) => i.alt && (i.worst === 'severe' || i.worst === 'likely')) ? 'Worth fixing before you print' : bowed(list) ? 'Worth knowing before you print' : 'Layout valid · worth knowing') : list[0].title }), el('button.x', { 'aria-label': 'Close', onclick: () => { st.issuesOpen = false; renderIssues(); renderDock(); } }, [icon('x', { size: 16 })])]),
      ...list.map((i) => el('div.issue.' + i.sev, {}, [el('div.itext', {}, [el('b', { text: i.title + ' ' }), i.text]), el('div.iact', {}, [
        i.ids.length ? el('button.key.sm', { text: 'Show me', onclick: () => { const id = i.ids[showIdx++ % i.ids.length]; select(id); } }) : null,
        i.alt ? el('button.key.sm.strong', { text: i.alt.label, title: 'Rearrange it: the narrower units nearer the mount, the wider one past them · one Undo puts it back', onclick: i.alt.run }) : null,
        i.fix ? fixBtn(i) : null,
      ])])),
    );
  }
  /* the touch path's confirmation (Astra: preview and confirm without a panel covering the target): a chip above the dock */
  const choice = el('div.glass', { id: 'ws-choice', role: 'status', hidden: true });
  root.appendChild(choice);
  /* THE PLACING BAR (the Add units review, Joey 2026-12-11): while a size is picked, on the stage beside the spots it explains:
     what is being placed and what fits inside it, what each spot means (only the kinds showing now), and Stop placing. It
     took the panel's placing line and inside size, which sat under the panel's fold at 1280 x 655 */
  const placebar = el('div.glass', { id: 'ws-placebar', role: 'status', hidden: true });
  root.appendChild(placebar);
  let placebarKey = '';
  /* one Stop placing for the bar's life: a redraw of its words keeps the keyboard on it, and stopping puts the keyboard on the
     size tile it stopped (Sol 01a267a0) */
  const stopBtn = el('button.key.sm', { type: 'button', text: 'Stop placing', onclick: () => {
    const had = document.activeElement === stopBtn; st.armed = false; renderAll();
    if (had) focusTile();
  } });
  function focusTile() { const { w, h } = armedSize(); const t = [...lib.querySelectorAll('button.size')].find((b) => b.querySelector('.cap')?.textContent === `${w}W·${h}H`); try { t?.focus({ preventScroll: true }); hideHint(); } catch { /* gone */ } }
  /* REMOVING UNITS (the top bar review, Joey 2026-12-11): the eraser said it was on only by its toolbar button's color, and
     visitors could not find how to remove a unit; the bar says so, how, and ends it */
  const doneBtn = el('button.key.sm', { type: 'button', text: 'Done', title: 'Stop removing units · Esc', onclick: () => {
    const had = document.activeElement === doneBtn; st.eraser = false; renderAll();
    if (had) { try { document.querySelector('#ws-tools button.erase')?.focus({ preventScroll: true }); } catch { /* gone */ } }
  } });
  function renderPlacebar(spots) {
    if (st.eraser && !editing()) {
      const key = 'erase|' + (isPhone() ? 'tap' : 'click');
      placebar.hidden = false;
      if (key !== placebarKey) { placebarKey = key; placebar.replaceChildren(el('span.what', {}, [el('b', { text: 'Removing units' }), ` · ${isPhone() ? 'tap' : 'click'} a unit to remove it · Undo puts it back`]), doneBtn); }
      placeBar(); return;
    }
    if (!st.armed || editing()) { placebar.hidden = true; placebarKey = ''; return; }   // not over the parts editor (Sol 01a267a0)
    const s = S(), a = armedSize(), wall = G?.interior || { wWall: 17, hWall: 8 };
    const list = spots || [...placementSpots(), ...refusedSpots(), ...swapSpots()];   // the 2D board's own list (its spots getter)
    const has = { add: list.some((x) => !['no', 'swap', 'need'].includes(x.kind)), no: list.some((x) => x.kind === 'no'), swap: list.some((x) => x.kind === 'swap') };
    const name = (G?.fills?.find((f) => f.id === st.unit)?.label || '').replace(/ Drawer$/, '');   // "Decor", as the mockup Joey chose
    const fits = `${a.w * 88 - wall.wWall} × ${Math.round(a.h * 56 - wall.hWall)} × ${INSIDE[+s.length] ?? s.length} mm`;
    const hover = typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches;
    const key = [a.w, a.h, name, fits, has.add, has.no, has.swap, hover].join('|');
    placebar.hidden = false;
    if (key === placebarKey) { placeBar(); return; }   // drawn once per state: a rebuild keeps the bar (and the keyboard on Stop placing)
    placebarKey = key;
    const dot = (k, glyph) => el('i.pdot.' + k, { text: glyph, 'aria-hidden': 'true' });
    [...placebar.children].forEach((c) => { if (c !== stopBtn) c.remove(); });   // (the removing bar's Done goes with them)
    placebar.prepend(
      // on a phone the sheet's handle already says "Placing 2W·1H · tap a spot": the bar there starts at the inside size
      el('span.what', {}, [el('span.lead', {}, ['Placing ', el('b', { text: `${a.w}W·${a.h}H` }), ` ${name} · fits inside `]), el('span.short', { text: 'Fits inside ' }), el('b', { text: fits })]),
      el('span.legend', {}, [
        has.add ? el('span.k', {}, [dot('add', '+'), 'Place here']) : null,
        has.no ? el('span.k', {}, [dot('no', '−'), `Doesn’t fit · ${hover ? 'hover' : 'tap'} for why`]) : null,
        has.swap ? el('span.k', {}, [dot('swap', '⇄'), 'Replaces the units under it']) : null,   // not one unit: all it covers (Sol 01a267a0)
        !has.add && !has.swap ? el('span.k.none', { text: 'No spot takes this size here. Try another size.' }) : null,
      ].filter(Boolean)),
    );
    if (!stopBtn.isConnected) placebar.appendChild(stopBtn);
    placeBar();
  }
  /* centered on the stage's dock, but never over the Add units panel: shifted right of it when they would meet (at 1280 x 655
     the panel reaches down beside the bar). The choice chip over the bar keeps clear the same way (2026-12-25: with the keyboard's
     words in it, it covered the size tiles from 1024 to 1280), and of the unit's card on the right: with less room than it
     needs, its buttons go under its words */
  function placeBar() { clearOfPanels(placebar); clearOfPanels(choice); }
  function clearOfPanels(bar) {
    bar.style.marginLeft = ''; if (bar === choice) { bar.style.width = ''; bar.classList.remove('tight'); }
    if (bar.hidden || isPhone()) return;
    const b = bar.getBoundingClientRect();
    const beside = (p) => { const q = p.isConnected && !p.hidden ? p.getBoundingClientRect() : null; return q && q.width && q.bottom >= b.top && q.top <= b.bottom ? { left: p.offsetLeft, right: p.offsetLeft + p.offsetWidth } : null; };   // where it rests: the card slides in
    const l = beside(lib), r = bar === choice ? beside(insp) : null;
    const from = l ? l.right + 12 : 12, to = r ? r.left - 12 : innerWidth - 12;
    if (bar === choice && b.width > to - from) { bar.classList.add('tight'); bar.style.width = `${to - from}px`; bar.style.marginLeft = `${from - (b.left + b.width / 2) + (to - from) / 2}px`; return; }
    const over = b.left < from ? Math.min(from - b.left, Math.max(0, to - b.right)) : b.right > to ? to - b.right : 0;
    if (over) bar.style.marginLeft = `${over}px`;
  }
  window.addEventListener('resize', () => { placeBar(); document.querySelector('#ws-insp .ibody')?._updMore?.(); }, { signal: ac.signal });   // and the card's More below
  /* the flex note (2026-12-03): the pointer on a case the flex caution marks shows why and what helps; a touch gets the
     same words from the status pill's card and the case's own inspector */
  const flexNote = el('div.glass', { id: 'ws-flexnote', role: 'status', hidden: true });
  root.appendChild(flexNote);
  function showFlexNote(id) {
    const i = id == null ? null : issues().find((x) => x.kind === 'flex' && x.ids.includes(id));
    if (!i || st.chosen) { flexNote.hidden = true; return; }
    const m = i.marks.find((x) => x.id === id), lv = m && ['severe', 'likely'].includes(m.level) ? m.level : 'slight';   // the note speaks for this case's own level
    const head = { severe: 'Will bow under load · ', likely: 'Likely to bow under heavy load · ', slight: 'May flex slightly under heavy load · ' }[lv];
    flexNote.className = 'glass ' + lv;
    flexNote.replaceChildren(el('b', { text: head }), flexAdvice(S(), lv));
    flexNote.hidden = false;
  }
  function renderChoice() { drawChoice(); placeBar(); }
  function drawChoice() {
    const sp = st.chosen;
    if (!sp) { choice.hidden = true; choice.classList.remove('no'); return; }
    const a = armedSize(); const w = sp.w || a.w, hh = sp.hh || a.hh;
    choice.hidden = false; choice.classList.toggle('no', sp.kind === 'no');
    if (sp.kind === 'no') {   // a refused cell: the reason, and the end that IS offered when the rule allows one (2026-10-20)
      // a mouse merely resting on the cell gets the reason alone (a tooltip: moving to a button would leave the cell and
      // close it); a click or a tap pins the chip with its action (Sol 01a15b70)
      const end = (sp.ends || [])[0];
      choice.replaceChildren(
        el('span', { text: sp.why }),
        ...(st.hoverNo ? [] : [
          ...(end ? [el('button.key.sm.strong', { text: `Put it at the ${end.side} end`, onclick: () => { stage.clearSpotChoice(); st.chosen = null; renderChoice(); placeAt(end.x, end.y); } })] : []),
          el('button.key.sm', { text: 'OK', onclick: () => { stage.clearSpotChoice(); st.chosen = null; renderChoice(); } }),
        ]),
      );
      return;
    }
    // a mouse resting on a replace spot: what would go, as words only (the click on its marker does it)
    if (sp.kind === 'swap' && st.hoverNo) { choice.replaceChildren(el('span', { text: `Replaces ${n(sp.covers.length, 'unit')} with the ${w}W·${hh / 2}H ${G.fills.find((f) => f.id === st.unit)?.label || st.unit} · click to swap, Undo puts them back` })); return; }
    choice.replaceChildren(
      el('span', { text: sp.kind === 'need' ? `Add the ${w}W·${hh / 2}H support case here?` : sp.kind === 'swap' ? `Replace ${n(sp.covers.length, 'unit')} with the ${w}W·${hh / 2}H here?` : `Place the ${w}W·${hh / 2}H here?` }),
      ...(st.key != null ? [el('span.where', { text: [`Spot ${st.key + 1} of ${keySpots().length}`, spotWords(sp, S().placed, a.w, a.hh)].filter(Boolean).join(' · ') }), el('span.keys', { text: 'Arrows, then Enter' })] : []),
      el('button.key.sm.strong', { text: sp.kind === 'swap' ? 'Replace' : 'Place', onclick: () => confirmChoice() }),
      el('button.key.sm', { text: 'Cancel', onclick: () => { stage.clearSpotChoice(); st.chosen = null; renderChoice(); } }),
    );
  }
  /* what a picked spot does, whichever way it was picked */
  function pickSpot(sp) {
    st.chosen = null; renderChoice();
    if (sp.kind === 'no') { st.hoverNo = false; st.chosen = sp; renderChoice(); return; }
    if (sp.kind === 'swap') { replaceAt(sp); return; }
    if (sp.kind === 'need') placeAt(sp.x, sp.y, { w: sp.w, h: sp.hh / 2, hh: sp.hh }, majorityFill()); else placeAt(sp.x, sp.y);
    // only the arrows step onto a spot that takes units away: the next Enter after a placement must not replace anything
    if (st.key != null && st.chosen?.kind === 'swap') { const free = keySpots().filter((q) => q.kind !== 'swap').length; if (free) keyShow(free - 1); else { stage.clearSpotChoice(); st.chosen = null; renderChoice(); } }
  }
  /* PLACING BY KEYBOARD (the UI review, 2026-12-25): the "+" spots are drawn on the stage, so Tab never reached them and a size
     picked by keyboard could not be placed. Now a size picked by keyboard starts on the first spot, with the same ghost and
     Place / Cancel chip a finger's first tap gets: the arrows step through the spots, Enter places, Esc stops. The next spot
     is ready after each one placed. A press with a pointer ends it. `st.key` is the index into keySpots(). */
  function keySpots() {
    const a = armedSize(), byRow = (p, q) => p.y - q.y || p.x - q.x;
    const add = st.view === '2d' ? placementSpots() : armedSpots(neededSpots(), placementSpots(), [], a.w, a.hh);
    return [...add.slice().sort(byRow), ...swapSpots().slice().sort(byRow)];   // the ones that take units away come last
  }
  function keyShow(i) {
    const list = keySpots(); if (!list.length) { st.key = null; return; }
    st.key = ((i % list.length) + list.length) % list.length;
    const sp = list[st.key];
    if (st.view === '2d') { brd.showSpot(sp); st.chosen = sp; renderChoice(); } else stage.chooseSpotAt(sp);
  }
  function confirmChoice() { const sp = st.chosen; if (!sp) return; if (st.view === '2d') pickSpot(sp); else stage.confirmSpot(); }
  function stopPlacing() { st.key = null; st.armed = false; stage.clearSpotChoice(); st.chosen = null; renderChoice(); renderAll(); focusTile(); }
  document.addEventListener('pointerdown', (e) => { if (st.key != null && !choice.contains(e.target)) { st.key = null; brd.showSpot(null); stage.clearSpotChoice(); st.chosen = null; renderChoice(); } }, { signal, capture: true });
  /* where the keyboard was last: a press on another control (the card's Height +, Undo) can rebuild or disable it, which leaves the
     focus on the page, and the next Enter was meant for that control. It places a unit only once an arrow has stepped again */
  let keyAway = false;
  document.addEventListener('focusin', (e) => { keyAway = !choice.contains(e.target) && !e.target.closest('#ws-lib .size'); }, { signal });
  const menu = el('div.glass', { id: 'ws-menu', role: 'menu', hidden: true });
  root.appendChild(menu);
  function openMenu(info) {
    const u = S().placed.find((p) => p.id === info.unitId); if (!u) return;
    select(u.id);
    menu.replaceChildren(
      el('div.label', { text: `Unit · ${u.w}W·${u.hh / 2}H ${G.fills.find((f) => f.id === u.fill)?.label || u.fill}` }),
      el('button.item', { role: 'menuitem', text: u.fill === 'cabinet' ? (st.peeking === u.id ? 'Close door' : 'Open door') : (st.peeking === u.id ? 'Close drawer' : 'Open drawer'), disabled: u.fill === 'shelf', onclick: () => { closeMenu(); togglePeek(u.id); } }),
      el('button.item', { role: 'menuitem', text: 'Duplicate', onclick: () => { closeMenu(); duplicateUnit(u.id); } }),
      el('button.item.danger', { role: 'menuitem', text: 'Remove', onclick: () => { closeMenu(); removeUnit(u.id); } }),
    );
    menu.hidden = false;
    const w = 200, h = 150;
    menu.style.left = Math.min(info.x, innerWidth - w - 12) + 'px'; menu.style.top = Math.min(info.y, innerHeight - h - 12) + 'px';
  }
  const closeMenu = () => { menu.hidden = true; };
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); }, { signal, capture: true });

  /* ---------------- the overlays on the stage ---------------- */
  function renderOverlays() {
    const s = S();
    if (st.chosen) { st.chosen = null; st.hoverNo = false; renderChoice(); }   // a choice belongs to the spots being replaced (the board has no setSpots to end it)
    if (editing()) { renderPlacebar(null); stage.setFlags([]); stage.setFlexMarks([]); stage.watchHover(false); stage.setEraser(null); stage.setSpots(null); stage.setDrag(null); return; }   // the editor owns the stage (M2)
    const show3d = st.view !== '2d';
    const iss = issues(), marks = show3d ? flexMarks(iss) : [];
    stage.setFlags(show3d ? [...flaggedIds(iss)] : []);
    stage.setFlexMarks(marks);
    stage.watchHover(marks.length > 0);   // the flex note follows the pointer onto a marked case (onHover below)
    if (!marks.length) showFlexNote(null);
    stage.setEraser(show3d && st.eraser ? (id) => removeUnit(id) : null);
    if (!st.armed) { st.key = null; brd.showSpot(null); }
    if (!show3d || st.eraser) {
      renderPlacebar(null); stage.setSpots(null); stage.setDrag(null);
      if (st.key != null) keyShow(st.key);
      return;
    }
    // a reason chip belongs to the spots being replaced: a rebuild closes it (a touch choice is closed by setSpots itself)
    if (st.chosen && st.chosen.kind === 'no') { st.hoverNo = false; st.chosen = null; renderChoice(); }
    // the red slots; armed, the shared "+" list (placementSpots: the 2D board shows exactly these - every mount: a gap along
    // a wall or table rail comes from moving a unit, and the gap then offers its own spots) and the refused cells, muted (a
    // click or tap says why). Armed, a slot the armed unit's spot covers is not shown (stand.js armedSpots: their markers met
    // and the hover flickered between them, Joey 2026-10-28)
    const a = armedSize();
    const spots = st.armed ? [...armedSpots(neededSpots(), placementSpots(), refusedSpots(), a.w, a.hh), ...swapSpots()] : neededSpots();
    renderPlacebar(st.armed ? spots : null);
    stage.setSpots(spots.length ? { spots, quiet: !st.armed, w: a.w, hh: a.hh, rows: s.gridH * 2,
      onPick: pickSpot,
      onChoose: (sp) => { st.chosen = sp; renderChoice(); },
      // a mouse resting on a refused cell shows its reason without a click; leaving hides it. A pinned chip (clicked or
      // tapped: st.chosen without st.hoverNo) is left alone by hovering (Sol 01a15b70)
      onHover: (sp) => {
        const pinned = st.chosen && !st.hoverNo;
        if (sp && (sp.kind === 'no' || sp.kind === 'swap')) { if (pinned) return; st.hoverNo = true; st.chosen = sp; renderChoice(); }   // a replace spot says what goes (2026-12-03)
        else if (st.hoverNo) { st.hoverNo = false; st.chosen = null; renderChoice(); }
      } } : null);
    if (st.key != null) keyShow(st.key);   // the keyboard's spot, on the markers just drawn
    const u = st.selId != null ? s.placed.find((p) => p.id === st.selId) : null;
    // any unit can be dragged with a mouse or pen, selected or not, even while a size is armed (picking one up stops
    // placing); a finger drags the selected unit (Joey 2026-10-16). The targets are moveSpots: the shared moveCheck.
    stage.setDrag({ unitId: u ? u.id : null, any: true, get rows() { return S().gridH * 2; },
      spots: (id) => { const m = S().placed.find((p) => p.id === id); const sp = m ? moveSpots(m) : []; if (!sp.length) say('No other valid spot for this unit here · the 2D board lets it go anywhere free, and gravity settles it.'); return sp; },
      onStart: (id) => { st.armed = false; st.selId = id; st.sel = { owner: id }; },   // state only: no render mid-carry (it would clear the stage's spots)
      onDrop: (sp, id) => { moveTo(id, sp.x, sp.y, { exact: true }); select(id); }, onCancel: () => renderAll() });
  }

  /* ---------------- layout ---------------- */
  const narrow = () => innerWidth < 1280;
  /* the phone chrome: the library and the inspector are bottom sheets, the tabs a bottom bar. Placing keeps the sheets
     closed so the next spot stays uncovered (Joey, 2026-10-11); the inspector's handle names the selected unit. */
  const phone = isPhone() ? phoneChrome(root, { ...ctx, active: 'build', soon }, { panels: [
    { el: lib, title: () => editing() ? 'Editing compartments' : st.tab === 'add' ? (st.armed ? `Placing ${armedSize().w}W·${armedSize().h}H · tap a spot` : 'Add units') : 'Build style', open: false },   // the parts drawer's tools take the Library while editing   // the model first; the handle opens the library
    { el: insp, title: () => { const u = S().placed.find((p) => p.id === st.selId); return u ? `${unitName(u) || `Unit ${S().placed.indexOf(u) + 1}`} · ${u.w}W·${u.hh / 2}H ${(G?.fills || []).find((f) => f.id === u.fill)?.label || u.fill}` : 'This unit'; } },
  ] }) : null;
  if (phone) phone.onLayout(() => { safe(); if (st.view === '2d') brd.render(); });
  function layout(quiet = false) {
    if (phone) { tools.style.left = ''; brd.el.style.left = ''; brd.el.style.right = ''; phone.refresh(); safe(); if (st.view === '2d') brd.render(); return; }
    const left = st.collapsed ? 88 + 20 : 304 + 40;
    tools.style.left = left + 'px';
    brd.el.style.left = left + 'px';
    brd.el.style.right = (insp.hidden ? 20 : 324 + 40) + 'px';
    if (pd) { pd.toolbar.el.style.left = left + 'px'; pd.plan.el.style.left = left + 'px'; pd.plan.el.style.right = (insp.hidden ? 20 : 324 + 40) + 'px'; }
    safe(quiet);
    if (st.view === '2d') brd.render();
    if (editing() && pd.view === '2d') pd.render2d();
  }
  /* the camera's free rectangle (T5, 2026-12-12): the panels on screen, measured (js/ui/safe-area.js) - Add units or its rail,
     the unit card only while it is open, the top bar, its tabs row on a narrow window, the view tools, the dock. It was fixed
     numbers, the card's 352 px reserved even when no card was open, so a kit link's build sat left of the free space. `quiet`
     (a selection: the card showing or hiding) records the area for the next reset and leaves the camera where it is */
  function safe(quiet = false) {
    if (phone) { stage.setSafeArea({ left: phone.left(), right: phone.right(), top: phone.top(), bottom: phone.bottom() }); return; }
    // the parts drawer's editor frames its open drawer itself (stage.frameUnit), between its panels as they were measured for
    // the fixed bands this used before T5: it keeps them, and the stage follows them without a re-fit (pan: true) - a re-fit
    // would put the whole build back over its shot
    if (editing()) { stage.setSafeArea({ left: (st.collapsed ? 68 + 20 : 304 + 20) + 8, right: (!narrow() || !insp.hidden) ? 324 + 20 + 8 : 8, top: narrow() ? 134 : 90, bottom: 118 }, { pan: true }); return; }
    stage.setSafeArea(panelBands({ left: [lib], right: [insp], top: [document.getElementById('ws-top'), document.getElementById('ws-tabs'), tools], bottom: [dock] },
      { min: { top: narrow() ? 134 : 90 } }), { refit: !quiet });
  }
  let autoCollapsed = false;
  function applyNarrow() {
    if (phone) return;   // sheets, not a rail
    if (narrow() && st.sel && !st.collapsed) { st.collapsed = true; autoCollapsed = true; }
    else if ((!narrow() || !st.sel) && autoCollapsed) { st.collapsed = false; autoCollapsed = false; }
  }
  addEventListener('resize', () => { applyNarrow(); renderLib(); layout(); }, { signal });

  function renderAll() {
    if (pd) pd.sync();   // the parts drawers' bodies follow the record (cached geometry; the edited drawer rebuilds on a shape change)
    { const gk = glassKey(); if (gk !== st.glassKey) { st.glassKey = gk; if (gk && !isPhone() && !editing()) st.issuesOpen = true; } }
    renderLib(); renderInspector(); renderDock(); renderIssues();
    const ed = editing(), v2d = ed ? pd.view === '2d' : st.view === '2d';
    tools.hidden = ed; if (pd) { pd.toolbar.el.hidden = !ed; pd.plan.el.hidden = !(ed && v2d); }
    if (ed) pd.setPanels(); else bar.sync();
    brd.el.hidden = ed || st.view !== '2d'; if (!ed && st.view === '2d') brd.render();
    if (ed && v2d) pd.render2d();
    document.documentElement.classList.toggle('ws-2d', v2d);
    renderOverlays(); layout();
    if (coach) coach.sync();   // the first-run tips follow the page: past what was just done, beside what was just rebuilt
    if (nameEl) nameEl.textContent = buildName(baseName()) + (store.canUndo && !ctx.builds ? ' · edited' : '');   // autosaved builds need no 'edited' mark
  }

  /* ---------------- keys ---------------- */
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (e.key === '\\') { root.hidden = !root.hidden; return; }
    if (pd && pd.key(e)) { e.preventDefault(); return; }   // the editor's keys while a drawer is being edited (M2)
    // placing by keyboard: from the size being placed (or from nothing), never from another control
    if (st.key != null && st.armed && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === 'Escape') { e.preventDefault(); stopPlacing(); return; }
      // the arrows step from any control (the chip says so), never move the unit just placed; a menu with arrows of its own keeps them
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (step) { if (!e.defaultPrevented) { e.preventDefault(); keyAway = false; keyShow(st.chosen ? st.key + step : st.key); } return; }   // after Cancel, the first arrow brings the same spot back
      if (e.target === document.body || e.target.closest?.('#ws-lib .size.on')) {
        if (e.key === 'Enter' && !(keyAway && e.target === document.body)) { e.preventDefault(); if (!e.repeat) confirmChoice(); return; }   // a held Enter places one, not a row of them
      }
    }
    if (e.key === 'Escape') { closeMenu(); stage.cancelDrag(); brd.cancel(); if (st.chosen) { stage.clearSpotChoice(); st.chosen = null; renderChoice(); return; } if (st.armed || st.eraser || st.issuesOpen) { st.armed = false; st.eraser = false; st.issuesOpen = false; } else select(null); renderAll(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && st.selId != null) { e.preventDefault(); removeUnit(st.selId); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) store.redo(); else store.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); store.redo(); return; }
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (dir && st.selId != null) { e.preventDefault(); nudge(dir); }
  }, { signal });

  /* ---------------- stage ---------------- */
  const steps = stage.manifest?.steps?.length ?? 0;
  if (steps) stage.goTo(steps, { animate: false });
  stage.setDims(false);
  // the blank slate follows the record (a remount, a boot on an empty build, a return from another workspace after an Undo
  // there emptied it). A record with units over a blank stage is rebuilt, never just shown: what the stage holds is a stand-in
  if (!S().placed.length) { if (!stage.blank) stage.setBlank(true); } else if (stage.blank || stage.undrawn) { lastSig = null; syncStage(); }
  renderAll();
  /* THE FIRST-RUN TIPS (js/ui/coach.js): the first time this browser meets a blank build, three tips walk to the first unit -
     what to add, its size, the "+" - and a closing one says where the setup lives and where the parts list is. Each goes
     when its thing is done; a visitor who knows the way just does it and they are gone. Not while the setup sheet is up */
  if (!S().placed.length && !coachSeen() && !editing() && !document.getElementById('ws-setup')) {
    const tap = isPhone() ? 'Tap' : 'Click';
    coach = startCoach([
      { title: 'Pick what to add', text: 'A drawer, a shelf or a cabinet. Decor Drawer is selected: keep it or pick another.', button: 'Next',
        target: () => lib.querySelector('.units'), done: () => coachDid.type || st.armed, enter: () => { if (phone) phone.open(lib); } },
      { title: 'Pick a size', text: 'W is the width and H the height: 2W·1H is two wide and one high. Grayed sizes say why.',
        target: () => lib.querySelector('.sizes'), done: () => st.armed || S().placed.length > 0, enter: () => { if (phone) phone.open(lib); } },
      { get title() { return st.key != null ? 'Press Enter to place it' : `${tap} the + to place it`; }, get text() { return st.key != null ? 'The green box is where your first unit goes.' : 'The + is where your first unit goes.'; },   // placing by keyboard: the box stands where the + was
        target: () => { const m = st.view === '2d' ? null : stage.spotScreens()[0]; return m ? { x: m.sx, y: m.sy } : null; }, done: () => S().placed.length > 0 },
      { closing: true, title: 'That’s your first unit', text: `Each + adds another, and ${isPhone() ? 'Stop placing' : 'Esc'} ends placing. Mount and length are up here: ${isPhone() ? 'tap' : 'click'} either to change it. When the build looks right, Pick colors is at the bottom.`, button: 'Got it', side: 'below',
        target: () => top.querySelector('.chip-btn.mount') },
    ], { root, phone: !!phone, onEnd: (how) => { coach = null; try { stage.track?.('firstrun:tips-' + how); } catch { /* counting only */ } } });
    coach.sync();
  }
  if (st.selId != null) stage.selectUnit(st.selId);
  if (ctx.memo.openClub) { ctx.memo.openClub = false; st.clubOpen = true; openStyleAt('faceplates'); requestAnimationFrame(() => requestAnimationFrame(() => lib.querySelector('section.faceplates .clubcard')?.scrollIntoView({ block: 'start' }))); }   // from Labels' "How to get them"
  if (new URLSearchParams(location.search).get('debug')) window.__GEN2_BUILD__ = { addSpots, placeAt, moveTo, moveCheck, placementSpots, refusedSpots, removeUnit, issues };   // the e2e suite reads the spots and places through them

  return {
    onHover(unitId) { if (!unmounting && !editing()) showFlexNote(unitId); },   // the flex note (stage.watchHover is on only while a case is marked)
    onSelect(sel) {
      if (syncing || unmounting || editing()) return;   // the rebuild's own deselect (the selection comes back right after), or the unmount's (the memo keeps it); the editor's taps are its own
      const before = st.selId;
      st.sel = sel; st.selId = sel ? (sel.owner ?? null) : null;
      S().selectedUnit = st.selId; ctx.memo.buildSel = st.selId;
      // an open drawer or door stays open whatever is picked, deselect included (Joey 2026-11-23): the stage keeps it
      // (peekUnit hold, heldDrawer), so st.peeking does too, and coming back to that unit its button says Close
      const was = st.collapsed; applyNarrow(); if (st.collapsed !== was) renderLib();
      renderInspector(); renderOverlays(); layout(true);   // a selection: the card shows or hides, the camera stays (T5)
      // a selection shows as the inspector's handle (its name); a tap on it opens the sheet - never over the model by itself.
      // The same unit selected again (the inspector's own Move re-selects it) leaves the sheet as it was: it closed after
      // every column (the phone check, 2026-10-17)
      if (phone) { if (st.selId !== before) phone.collapse(insp); phone.refresh(); safe(); }
    },
    onContext: openMenu,
    /* Try again, on the veil over an edit whose part did not load (main.js showBlocked) */
    onAgain(changed) { if (changed) lastSig = null; return syncStage(); },
    /* the stage changed its quality tier (the pill, or the auto-downgrade from the render loop): the product previews are
       drawn for a tier, as the model is (it is in stage.thumb's key), so each picture on the page is drawn again for the
       new one. In place: the old picture stays until the new one is ready, and nothing else is rebuilt, so a tier change
       that lands mid-gesture moves no focus and closes no menu (a whole-panel renderAll from an async callback once wiped
       a word being typed, reviewer lesson 01a14ca2) */
    onQuality() {
      if (unmounting) return;
      for (const holder of document.querySelectorAll('.pv')) { const spec = previews.get(holder); if (spec) paintPreview(holder, spec); }
    },
    unmount() {
      unmounting = true;
      if (coach) { coach.stop(); coach = null; }   // not marked as seen: they come back with the next blank build
      ac.abort(); unsub();
      if (pd) pd.destroy();   // leaves edit mode, puts the Decor drawer GLBs back
      stage.setSpots(null); stage.setFlags([]); stage.setFlexMarks([]); stage.watchHover(false); stage.setDrag(null); stage.setEraser(null); stage.cancelDrag(); stage.unpeek(); stage.clearSpotChoice();
      stage.setSelected(null); stage.setSafeArea(null);
      document.documentElement.classList.remove('ws-2d');
      if (phone) phone.destroy();
      root.remove();
    },
  };
}
