// GEN2 Assembly Instructions viewer — build-free, data-driven.
// One kit = one folder under kits/<name>/ holding manifest.json + parts/*.lib.glb.
// The viewer never changes between kits; everything it animates comes from the manifest.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { generateManifest, migrateOfficialBuild, resolvePartPreview, REQUIREMENT as REQ,
  shelfLipModes, SHELF_LIP_LABEL, buildAxisForType, handlePoseKey, doorPoseKey, materialTypeOf, paletteKeyOf, paletteParentOf,
  gridfinitySizeOk, CHIPS } from './generate.js';
import { chipFillGroups, chipFillLayout, buildChipFill, titleTexture } from './chip-fill.js';   // the chips in a chip drawer (2026-11-09); stamped in pages.yml
import { LID_SIZE, LID_LOGOS, LID_FONTS, lidDesignAt, lidTurnAt, drawLid, sizedSvg, lidWrinkles, lidNormals } from './kcup-lid.js';   // the K-cups' foil lids (2026-12-08); stamped in pages.yml
import { resolveEntry, shellWorkspace, entryStore, STORE_PICKED_KEY } from './entry.js';
import { assemblyPlan, foldSteps, quickLockClose, clipClose, frontClose } from './rules/assembly-plan.js';   // the Assemble redesign's step data (2026-12-11); stamped in pages.yml
import { tabTitle, buildName } from './ui/names.js';   // the tab title's shape, shared with app.js (stamped in pages.yml like every main.js import)
import { createPlannerRelay } from './relay-auth.js';
import { faceplateRule, stripIdOf, rollPart, hashSeed, stripSlots, stripPalette, compactStrips, slotKey, filamentId, STRIP_KEY, BACKER_KEY, MAX_STRIPS, MIX_BANDS, MIX_ROWS } from './chevron-mix.js';   // Chevron strip colours (2026-11-23); stamped in pages.yml
import { FILAMENT_DB } from './filament-db.js';
import { partMaterialSpec } from './part-material.js';
import { customOf, carryCustom, shopLink, entryOf, finishOf, finishKey, flakeTint, materialOf } from './colors/custom-filament.js';   // a filament of the visitor's own (2026-12-08); stamped in pages.yml
import { applyLayerDetail, LAYER_DETAIL_DEFAULTS } from './vendor/layer-detail.js';
import { lensDisk, lensShear, lightStride } from './lens.js';   // Very High's thin lens (the Done scene's bokeh); stamped in pages.yml
import { PLATE_FINISHES, PLATE_LABELS, HOLO_OPACITY, plateFinishOf, createBedFinishUniforms, setBedFinish,
  setSettleDetail, settleDetailIsOn, applyBedFinish, bedFaceAttributes } from './bed-finish.js';
import { SEAM_TYPES, createCoverSeamUniforms, applyCoverSeam, seamAttributes } from './cover-seam.js';
import { GLASS_PANE, createGlassPaneUniforms, applyGlassPane } from './glass-pane.js';
import { createSilkUniforms, applySilkAxis, silkTier } from './silk-axis.js';
import { createGlitterUniforms, applyGlitter, glitterArm, glitterWanted, glitterTier, glitterTintOf } from './glitter.js';
import { SKIN_MAP, createSkinMapUniforms, applySkinMap, packAtlas, showsFront, resampleMap, resampleFirstField, resampleField, decodePng, tableRows, firstRows, topRows, surfaceRows } from './skin-map.js';
import { createDimCoverTest } from './dim-cover.js';
import { ASSET_BASE, assetUrl, SHARED_DIR, SHARED_PART } from './config.js';
import { benchBuild, createOrbitBench } from './orbit-bench.js';
import { createSettleBench } from './settle-bench.js';
import { parseSeeInto, parseSeeIntoSkip, parseSeeIntoLattice, createSeeInto } from './see-into.js';
import { LABEL_TEXT_DEFAULTS, LABEL_TEXT_NODES, LABEL_TYPE_OF_NODE, labelFontReady, loadLabelFont, labelGeometry, labelCore, labelIcons,
  labelPartsReady, loadLabelParts, partLabelGeometry, stripeGeometry } from './label-text.js';
import { labelLookOf, labelLooksKey, labelLookNeeds, stripePieceZone, isStripeZone, stripeHexOfKey, stripeMeaningOfKey, STRIPE_MEANING_PREFIX } from './label-look.js';
import { spoolFor, urlFor, cleanLabelPalette } from './label-palette.js';   // the label palette (2026-10-28); stamped in pages.yml
import { LABEL_SPEC, LABEL_TEXT_MAX, cleanLabelText, cleanLabelBadge, cleanLabelStyle } from './label-spec.js';
import { LABEL_STYLE_ROWS, labelOrder, effectiveStyle, labelOptsOf, labelOptsChanges, applyLabelOpts, labelOnlyDiff, copyLabelFields,
  editCommit, styleEdit, iconGroups, badgeStateText, shownBadge, historyKeyOf, labelSnap, labelUndoPatch, rejectionIsMine,
  labelUploadFor, labelUploadOf, syncLabelList, uploadsKey } from './label-panel.js';

/* ⚠ THE STAGE FACTORY (phase 0 of the planner merge, 2026-10-12). Everything below used to run
   at module scope: importing this file queried the document, built the renderer and awaited the
   kit at top level, so nothing could import it (test/stage-import.test.mjs is the proof it now
   can). The whole former body now runs inside createStage(); js/boot.js calls it for the page,
   and the object that was the ?debug=1 hook is what it returns (the hook is still installed on
   window when ?debug=1 is set, unchanged). The body is deliberately NOT re-indented - blame,
   the text pins in test/ and the deploy's sed stamps all still match - and the function closes
   on the last line of the file. `container` and `opts` are reserved for the carve-out that
   follows; the body still reads `document` directly, exactly as before. */
export async function createStage(container = document, opts = {}) {

/* Every entry-routing boolean below is derived by resolveEntry() in entry.js -
   a pure function of (search, hash) with no DOM or network - so the boot
   matrix is testable in node (test/entry-routes.test.mjs). The names here are
   unchanged from when the logic was inline; only where they are COMPUTED
   moved. Read entry.js for the precedence order and the two presence-vs-
   truthiness traps it exists to hold. */
const ENTRY = resolveEntry(location.search, location.hash);
const QS = ENTRY.QS;
const KIT = ENTRY.kit;
const KIT_URL = `kits/${KIT}/`;
// The BARE ROOT is the front door, and until 2026-08-22 it opened a hand-authored
// STATIC demo manifest - which has `build === null`, so it silently withheld the
// whole Build options panel and the Customize CTA. It now opens the canonical
// starter kit instead, so the door demonstrates the generated workflow the rest
// of the site is built on. ROOT_BUILD and the reasoning for 185 live in entry.js.
// #build=<base64> — the planner's own share-link encoding, generated at runtime
const BUILD_HASH = ENTRY.buildHash;
// ?embed=1 — docked inside the planner's split view: slimmer chrome (no top
// bar, no BOM exports — the planner owns those), and a live "preview" landing
// (the finished build, orbitable/colorable) instead of the box-art cover; a
// "Begin the instructions" pill enters the normal page flow. The flag rides
// location.search, so the mount/length-change self-reload keeps it.
const IS_EMBED = ENTRY.isEmbed;
/* FOLDED STEPS (stage 2 of the Assemble redesign, 2026-12-11; behind ?fold=1 until Joey's go): a row of cases is one step
   with a beat per case, the drawers and faceplates one step per size with a beat each (rules/assembly-plan.js foldSteps).
   Next plays the next beat, Back steps back a beat, markAllDone() finishes the step. */
/* THE ASSEMBLE REDESIGN IS ON FOR EVERYONE (Joey, 2026-12-11: "turn on all the stages for everyone") in the planner's
   workspaces (a ?ws= address, or the bare front door: entry.js shellWorkspace). The old viewer - a kit or a build named
   without ?ws=, the part preview, the benchmarks, the embed - keeps the flow it was written for: it has no slider, panels or
   beat controls of its own. ?<stage>=0 turns one stage off (to compare, or to take one back: checks=0 with fold=0 for the
   fold, which check-offs need); ?<stage>=1 still turns one on anywhere. */
const IN_SHELL = shellWorkspace(location.search, location.hash) != null;
const stageFlag = (name) => { const v = new URLSearchParams(location.search).get(name); return v === '1' || (v !== '0' && IN_SHELL); };
const CHECKS = stageFlag('checks');   // stage 3: check-offs, saved on the device (implies FOLD)
const FOLD = CHECKS || stageFlag('fold');
let assembly = null;   // { plan } of the mounted build when FOLD (rules/assembly-plan.js): the progress rules' input
/* FRAMING THE ACTION (stage 4, 2026-12-11; behind ?frame=1): a step's (or a beat's) camera keeps the generator's angle but
   aims at where its parts land and fits them to about half the view - not the whole build, which left a magnet clip at
   the back of a case a speck (Joey). The first of several tiny parts gets a close-up, then the view pulls back to where
   the rest go. Animation start points are left out (Astra 01a2668f: they would drag the framing back out). */
const FRAME = stageFlag('frame');
let curAction = null;   // the current step's or beat's action box (world mm), for the Assemble thumbnail's mark
/* HYBRID COLOURS AND THE HIGHLIGHT (stage 5, 2026-12-11; behind ?highlight=1): with My colors on (Assemble's default under
   the flag), the parts already built show in the visitor's own colours, faded back, and only the part being placed is in the
   highlight colour - the only one at full strength, outlined and moving; "never colour alone". A crisp outline on top, a
   soft glow behind (Night Grid); on the light Day Grid a dark outline and no glow, which washed out there. A build whose part
   is close to orange gets the highlight in cyan. Where an entering part lands is drawn as a dashed box until it has landed.
   Part colors (instruction colours) keeps every part its own colour, with the outline. Nothing here touches the material
   registries: the faded and tinted materials are clones, the outline and glow are meshes of their own in the scene. */
const HIGHLIGHT = stageFlag('highlight');
/* THE OPENING (stage 6, 2026-12-11; behind ?opening=1): the overview page is the finished build in the visitor's colours, and
   one slider (the workspace's) pulls it apart into its stages and back - each stage one block, so nothing drifts from its
   case; no explode plays by itself. Tabletop: the cases stay as the anchor (Joey), the base drops, the doors and drawers come
   forward and the fronts further, the top lifts - each by its block's own size plus a fixed gap, so blocks on one axis stack
   and never overlap. Wall and under-table keep the per-unit explode on the slider until Joey confirms their directions. */
const OPENING = stageFlag('opening');
/* NEED A HAND? (stage 7, 2026-12-11; behind ?help=1): the workspace's help panel on every step - the rest of the step's
   note, the notes Joey writes per KIND of step once the counts show where people struggle, and a question to MODULITH with the
   step, the part and the build already in it. Every opening is counted per kind of step, sent or not. */
const HELP = stageFlag('help');
/* STAGE PAYOFF (stage 8, 2026-12-11; behind ?payoff=1): when the last step of a stage is done, one short card says so over the
   build so far - which stage, one dry line, what is next - and is gone on the next tap. About five a build, never one a step. */
const PAYOFF = stageFlag('payoff');
/* CONTINUE ON YOUR PHONE (stage 9, 2026-12-11; behind ?qr=1): a QR code that carries the build and the step, and the
   arrival that opens Assemble at that step (?at=<page>[.<beat>], read once) */
const QR = stageFlag('qr');
/* THE QUICKLOCKS UP CLOSE (2026-12-12; ?quicklocks=0 turns it off): the build's first QuickLock pair goes in one at a time,
   the camera in on each wall's slot, each with its L or R tag, lined up, slid in and pressed home with a click
   (rules/assembly-plan.js quickLockClose). The player's side: a phase's `tag` and `untag`, `camera: 'step'` (back to the shot
   the step opened on), `fitAround` (a close-up that keeps clear of the workspace's panels) and the `press` move. */
const QLCLOSE = stageFlag('quicklocks');
let opening = null;      // { blocks: [{ stage, offset: Vector3, ids }], byId: Map(id -> offset) } on a tabletop build, else null
let openingT = 0;        // the slider: 0 together, 1 apart
let hl = null;        // { active: Set<id> } as last applied (re-applied after a palette or theme change); declared up here, before
let hlObjs = [];      // anything that can run at boot (applyStageTheme) reads it. hlObjs: the outline/glow hulls and seat boxes in the scene
const hlTints = new Map();   // the faded / highlight clones, keyed by source material, its colour and the tint
/* ASSEMBLE ONLY (Joey, 2026-12-12: "The flow is happening in all tabs which it should only happen in assembly"): in the planner's
   workspaces the highlight draws only while Assemble is open (stage.setHighlightOn, from its mount and unmount). Build, Colors,
   Labels and Parts park the stage on the last step, and with every stage on (2026-12-11) that step drew its highlight there.
   hlApply still records the beat while it is off, so Assemble's arrival shows it at once. The old viewer has no Assemble
   workspace: with ?highlight=1 there it draws as before. */
let hlOn = !IN_SHELL;
/* ASSEMBLE'S FRAMING ONLY IN ASSEMBLE (T5 of the full pass, 2026-12-12): with every stage on, stage 4 (FRAME) framed the last
   step's landing parts on whatever workspace parked the stage there - Build aimed at the last front placed, so a kit link from
   the website (?ws=build&build=<kit>) put the build left of the free area, partly under Add units, and coming back to Build or
   Labels from another tab "framed the build low and right". The other workspaces get the step's whole-build shot; Assemble's
   mount and unmount set this (stage.setAssembleOpen), and closing Assemble re-aims a framed step at the whole build. The old
   viewer has no Assemble workspace: there FRAME frames as before. */
let asmOpen = !IN_SHELL;
document.body.classList.toggle('embed', IS_EMBED);
/* ?bench=orbit - the orbit benchmark (orbit-bench.js, Joey relaying Astra 2026-09-14): its own fixed 80-unit build, a
   warm-up and a timed camera orbit at a locked tier, a PASS/FAIL card. `benchHold` holds the resolution drop and the
   automatic tier change off for the page once a run starts (qualityTick). Both are `var` for the same reason as
   shadowWatch: the render loop and qualityTick read them, and a render can come before a `let` line has run. */
const IS_BENCH = ENTRY.isBench;
/* ?bench=settle (settle-bench.js, 2026-09-16) shares the fixed build, the hold and every guard IS_BENCH carries; it reads the
   settle machinery through the four monotonic counters below (acc.sampleCount, acc.detailCount, ao.passCount,
   refl.renderCount) and a per-frame afterFrame call from the render loop. Nothing else in the viewer reads them. */
var orbitBench = null, settleBench = null, benchHold = false;
/* The see-into translucent filament (see-into.js). ON BY DEFAULT since 2026-09-18 (Joey, after his live check on the showcase
   laptop: "those all are running extremely well", "yeah they look good") for the SUPPORTED components only - a translucent
   filament picked on any faceplate-assembly part (SEE_INTO_TYPES). Nothing is patched and no
   pass runs until such a pick exists (`wanted` below). ⚠ The frosted BACK COVER is a PRESET, not a filament pick, so it stays
   behind `?seeinto=<preset>` (SEE_INTO_COVERS): turning it on by default would change every build's covers whatever the user
   picked. Null only in part-preview mode. `var`: newPartMaterial and the render loop read it, and both can run before a
   `let` line would have. */
var seeInto = null;
const SEE_OWN = 0.40, SEE_OWN_TEXTURED = 0.52;   // see ownSee in createSeeInto's call below
const SEE_INTO_COVERS = parseSeeInto(location.search);   // null = back covers stay ordinary opaque parts
// ?part=<slug>&mode=preview — the MODULITH product-page embed (2026-08-19): a
// TRANSPARENT iframe showing one part, poster-fast, slow idle spin until
// interaction, orbit/zoom/reset and nothing else. The slug is the SITE'S frozen
// /parts/ id — resolution to node names is viewer-owned (resolvePartPreview in
// generate.js). Protocol v1 to the embedding parent, matching the house
// {gen2:...} relay shape: partReady after the first real rendered frame,
// partError on any failure (the site keeps its static poster either way —
// "fail loud, never blank"). `rid` is an optional correlation token the site
// puts in the URL and gets echoed on every message, so a rapid A→B→A size
// switch can't act on a stale iframe's message. Incoming messages are ignored
// in this mode; the parent contract (validate origin+source+part+rid, timeout,
// poster crossfade) lives in the MODULITH repo's integration handoff.
const PART_SLUG = ENTRY.partSlug;
const IS_PART = ENTRY.isPart;
const PART_RID = ENTRY.partRid;
// &plate=<W>x<D> (usable mm, 50-1000 each) — the PRINT-ORIENTATION view: the
// bare part in its confirmed print pose on a true-scale build plate. The dims
// come from the SITE's printer profile (the viewer can't read a cross-origin
// localStorage); which parts have a confirmed pose is viewer-owned
// (resolvePartPreview's whitelist + the support manifest's platePreview).
const PART_PLATE = ENTRY.partPlate;   // parsePlate() in entry.js: 50-1000mm each, else null
document.body.classList.toggle('part-preview', IS_PART);
document.body.classList.toggle('part-plate', !!PART_PLATE); // pill layout: Top view owns the corner on plate boots
function postToEmbedder(msg) {
  if (!IS_PART || window.parent === window) return;
  try {
    window.parent.postMessage({ ...msg, part: PART_SLUG, ...(PART_RID ? { rid: PART_RID } : {}), v: 1 }, '*');
  } catch (e) { /* parent gone — nothing to tell */ }
}
// ?build=<id> — a named OFFICIAL kit. The build data lives in a COMMITTED file
// (builds/<id>.json), not in the URL — that's what makes printed links
// (Printables descriptions, QR codes) permanent: short, un-manglable, and
// fixable after the fact (replace the file; the id stays). Only files in the
// repo resolve, so ids are mintable by commit only — nothing for visitors to
// name or abuse. A #build= hash (the planner hand-off) always wins.
const OFFICIAL_ID = ENTRY.officialId;
const IS_ROOT = ENTRY.isRoot;
// Whether the official branch RUNS, kept separate from what it loads. Branching
// on the target string would send `?build=` (present but empty) down the static
// path instead of the official 404 card - the visitor asked for a kit by name
// and got the demo, silently. Long-standing; the presence test above makes it
// avoidable, so it is fixed rather than inherited.
const WANTS_OFFICIAL = ENTRY.wantsOfficial;
// '' (not null) so the id regex below rejects it and it fails as a bad kit id
const OFFICIAL_TARGET = ENTRY.officialTarget;
let OFFICIAL = null; // {id, title, tagline} once the kit file loads

// ---------- analytics (GoatCounter — cookieless; see the tag in index.html) ----------
// `name` is the event path, in the PLANNER'S vocabulary ("step:4", "out:printables")
// so both apps read the same way on one account. Fails silent and is a no-op when
// the beacon is blocked or absent — analytics must NEVER be able to break the viewer.
// Every name comes from a fixed vocabulary (kit ids, store ids, preset names, brand
// slugs, step numbers): no user-entered values, no colour hexes, no search terms.
// One exception, 2026-12-23: a custom bed's size, rounded to 5 mm (`bed:250x220`, js/ui/setup.js
// printerEvents). It says which printer is missing from the list, and nothing about the person.
//
// Unlike the planner — whose events are all click-driven, long after load — this
// module fires open:/collection:/error: DURING boot, which can beat count.js's async
// load. Those are the highest-value events in the set, so anything sent before the
// beacon exists is queued and flushed once it appears (and dropped, not queued
// forever, if it never does).
const trackQ = [];
let trackSettled = false;           // beacon has either appeared or been given up on
const trackedOnce = new Set();
// Every name fired this session, in order, capped. Exposed on the ?debug=1 hook
// as __GEN2_VIEWER__.trackLog: the ONLY way to check what the viewer reports
// without sending live traffic (count.js skips localhost by design, and forcing
// it would write junk into the real dashboard).
const trackLog = [];
// Installed EARLY — and replaced by the full hook at the end of this file. A
// boot failure throws long before that hook exists, and the error events are
// precisely the ones worth reading back (locally, count.js loads but discards
// localhost hits, so the beacon itself can never be observed in dev).
if (new URLSearchParams(location.search).has('debug')) window.__GEN2_VIEWER__ = { trackLog };
function track(name) {
  if (trackLog.length < 200) trackLog.push(name);
  if (IS_BENCH) return;   // a benchmark run is a test, not a visitor: none of its events reach the dashboard (count.js still counts the page load itself)
  try {
    const gc = window.goatcounter;
    if (gc && gc.count) { paceSend(gc, name); return; }
    if (!trackSettled && trackQ.length < 40) trackQ.push(name);
  } catch (e) { /* ignore — never let tracking throw */ }
}
// GoatCounter's /count allows 4 hits a second ("x-rate-limit-limit: 4", reset 1 s; read off a live response
// 2026-10-16) and the page view itself is one, so a boot that fired 4-5 events at once lost one to a 429 (the UI review
// saw three in the console). Events go out 400 ms apart: at most 3 a second beside the page view.
const PACE_MS = 400;
const paceQ = []; let paceBusy = false;
function paceSend(gc, name) {
  if (paceQ.length < 40) paceQ.push(name);
  if (paceBusy) return;
  paceBusy = true;
  (function next() {
    const n = paceQ.shift();
    if (n === undefined) { paceBusy = false; return; }
    try { (window.goatcounter && window.goatcounter.count ? window.goatcounter : gc).count({ path: n, title: n, event: true }); } catch (e) { /* never let tracking throw */ }
    setTimeout(next, PACE_MS);
  })();
}
// fire at most once per page session: replay, Back and regenerate() all re-enter
// the same code paths, and a step counted twice turns the drop-off curve to noise
function trackOnce(name) { if (!trackedOnce.has(name)) { trackedOnce.add(name); track(name); } }
// our own names (presets, brands, styles) → a safe event token
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
(function flushTrack(tries) {
  if (window.goatcounter && window.goatcounter.count) {
    trackSettled = true;
    for (const n of trackQ.splice(0)) track(n);
  } else if (tries < 75) {
    // 30 s, not 5: count.js is an async third-party script and a cold CDN on a
    // slow phone easily takes longer than a few seconds. Giving up early drops
    // exactly the boot events (open/collection/error) that matter most.
    setTimeout(() => flushTrack(tries + 1), 400);
  } else {
    trackSettled = true;                            // blocked (the endpoint is on
    trackQ.length = 0;                              // EasyPrivacy) — stop queueing
  }
})(0);
// `load` waits on async scripts, so by then count.js has either run or failed —
// a deterministic flush alongside the poll, for whichever arrives first
addEventListener('load', () => { if (!trackSettled) flushTrack2(); });
function flushTrack2() {
  if (!(window.goatcounter && window.goatcounter.count)) return;
  trackSettled = true;
  for (const n of trackQ.splice(0)) track(n);
}

// ---------- tiny tween runner (no lib) ----------
const tweens = new Set();
// slow-motion study mode (🐢 in the controls bar): stretches every step and
// camera tween so an installation can be watched closely. The outro cinema
// drives its own clock and is never slowed.
let slowmo = false;
/* `raw: true` hands onUpdate the UNEASED 0..1 progress. Every tween is
   easeInOutCubic'd by default, which starts AND ends at zero velocity - fine
   for travel, impossible for a mechanism that has to arrive abruptly. A curve
   that owns its own ending (the shelf lip's dovetail snap) cannot be built by
   composing on top of that, because no shaping of a value whose derivative is
   already 0 at k=1 can produce a snap. dip/pop shape the eased value and are
   deliberately left alone - they are mid-travel effects, not arrivals. */
function tween({ duration = 700, delay = 0, onUpdate, onDone, raw = false }) {
  const f = slowmo && !cinema.on ? 2.5 : 1;
  return new Promise(resolve => {
    tweens.add({ t0: performance.now() + delay * f, duration: duration * f, onUpdate, raw, done: () => { onDone?.(); resolve(); } });
  });
}
// pause (⏸ in the controls bar) freezes the tween clock: while paused every
// pending tween's start time shifts forward with real time, so on resume
// everything continues exactly where it stopped. The outro cinema runs its own
// clock and isn't pausable (the button is disabled there).
let paused = false, lastTick = 0;
function stepTweens(now) {
  if (paused) {
    const dt = now - lastTick;
    for (const tw of tweens) tw.t0 += dt;
    lastTick = now;
    return;
  }
  lastTick = now;
  for (const tw of [...tweens]) {
    if (now < tw.t0) continue;
    const k = Math.min(1, (now - tw.t0) / tw.duration);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // easeInOutCubic
    tw.onUpdate(tw.raw ? k : e);
    if (k >= 1) { tweens.delete(tw); tw.done(); }
  }
}
function killTweens() { tweens.clear(); }

// ---------- scene ----------
const canvas = document.getElementById('stage');
// A device with no WebGL used to die here with an uncaught throw, leaving the
// spinner turning forever. bootFail is a hoisted declaration, so it's callable
// this early. (These visitors were completely invisible before — they just left.)
let renderer;
try {
  // alpha: true so ?shot=1 can clear to TRANSPARENT and the gallery card art
  // stops baking a background colour (see captureShot). No effect on normal
  // pages — scene.background is always set there, so it paints over the clear.
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (e) {
  track('error:webgl');
  postToEmbedder({ gen2: 'partError', reason: 'webgl', message: 'WebGL unavailable' });
  bootFail(IS_PART || IS_EMBED ? '<strong>This browser can’t show 3D</strong>' : NO_3D(), 'WebGL unavailable: ' + e.message, IS_PART || IS_EMBED ? null : no3d);
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
/* A SOFTWARE RASTERISER (SwiftShader, llvmpipe, Microsoft's Basic Render Driver): WebGL on the CPU, a browser with no GPU
   or with hardware acceleration off - and the CI runner's. Every pixel costs a CPU's time there, so nothing that only buys
   detail with more pixels runs on it (main.js SUPERSAMPLING: on SwiftShader at 2560 x 1440 a lens burst drew 2 of its
   128 samples in 90 s, 2026-10-26). Read once; the renderer string where the browser gives it. */
const SOFTWARE_GL = (() => {
  try {
    const gl = renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info');
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  } catch { return false; }
})();
// runtime context loss (GPU reset, tab pressure) — the constructor catch above
// can't see it. Only the embed cares: the site restores its poster on partError.
// Failure is TERMINAL for the ready handshake: three's render() returns without
// drawing while the context is lost, so without the flag the loop would post a
// false partReady right after this error (review catch, 2026-08-19).
// lifecycle: loading → ready (posted) | failed — failed is a SINK: once set,
// partReady can never post (context loss / mount failure must leave the site
// on its poster, not hand it a blank canvas)
// ⚠ DECLARED HERE, ABOVE THE LISTENER (2026-12-09). It sat beside the part-preview code, 12,000 lines down, on the
// belief that no event dispatches before it runs. That held for a module; this is createStage, an ASYNC function, and
// the event can land at any of its awaits in between: on node0's NVIDIA GPU (Chrome 159, ANGLE on Vulkan) the context was
// lost at 361 ms, 11 ms before that line ran (restored at 1.37 s), and the listener threw "Cannot access 'partView' before initialization"
// (the smoke test, ?build=185-tabletop-2w2h). A declaration above every listener that reads it cannot be reached early.
const partView = { interacted: false, pose: null, visible: true, posted: false, failed: false };
canvas.addEventListener('webglcontextlost', () => {
  partView.failed = true;
  postToEmbedder({ gen2: 'partError', reason: 'webgl', message: 'WebGL context lost' });
});
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeef0f3);
/* THE MOVING-FRAME SAVINGS (Joey and Astra, 2026-09-14, "Step 1"). Each one is a switch so a harness can run the viewer
   with and without it IN ONE PAGE - to measure it, and to prove the image did not change. Only the ?debug=1 hook
   (`moveOpt`) ever turns one off.
     labels     the dimension labels' cover test walks the parts once per placement pass (dim-cover.js), not once per ray
     shadow     the light stage's shadow map re-renders when a caster or the key light changed (watchShadowCasters),
                not on every frame the camera moves
     grounding  the dark stage's contact map is recomputed only when a part moved, showed or hid (updateGrounding)
     cavity     the drawer cavity fill does nothing while it is off with nothing to restore (updateCavityFill)
   MEASURED before them, on the 80-unit build: vault measurements.md "An 80-unit build: where a moving frame's CPU time
   goes". ⚠ Declared beside the scene because scene.onBeforeRender reads it on every render of the scene. */
const MOVE_OPT = { labels: true, shadow: true, grounding: true, cavity: true };
scene.onBeforeRender = watchShadowCasters;   // after three updates world matrices, before its shadow pass

const camera = new THREE.PerspectiveCamera(40, 1, 1, 8000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.52; // don't go under the table

/* ⚠ THE ORBIT COAST IS STOPPED ONCE IT IS INVISIBLE. With damping on, a released drag keeps turning the camera by a
   shrinking amount every update (x0.95, no time term), and that motion takes ~700 updates to round away to nothing.
   MEASURED 2026-09-13 on the A5000 laptop at 120 Hz (orbit-coast-repro): under half a pixel per frame 0.7 s after
   release, but not exactly still until 5.35 s. Everything that waits for a still camera waited with it - Very High's
   settled image restarts on ANY change of the camera matrices, and the powder grain's detail form and the visible layer
   lines exist only in that image; the AO settle uses the same exact compare. So the wait was set by the FRAME COUNT, not
   the GPU: roughly twice as long at 60 fps, and about a minute on an iGPU (Joey 2026-09-14).
   Once one update's own motion is under COAST_STILL_PX drawing-buffer pixels at the orbit target, the rest of the coast
   is dropped: the camera stops where it is - the unplayed remainder is ~19 updates of that motion, under a pixel -
   rather than jumping to where the coast would have ended. The visible glide is untouched. With a button or finger
   still down the threshold is ten times smaller, so a slow pan is not cut off mid-gesture; and never while
   auto-rotating, where the spin adds its angle to the same delta every update and zeroing it would hold the spin at
   the damping factor's share of its speed. The translucent-filament lab's round-39 preview fix (review 01a09d71). */
const COAST_STILL_PX = 0.05;
const _coastPos = new THREE.Vector3(), _coastQuat = new THREE.Quaternion();
function updateOrbit() {
  _coastPos.copy(camera.position); _coastQuat.copy(camera.quaternion);
  controls.update();
  const delta = controls._sphericalDelta, pan = controls._panOffset;
  if (!controls.enableDamping || controls.autoRotate || !delta || !pan) return;
  const dist = camera.position.distanceTo(controls.target);
  const mmPerPx = 2 * dist * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, renderer.domElement.height);
  _coastQuat.invert().multiply(camera.quaternion);
  const turn = 2 * Math.atan2(Math.hypot(_coastQuat.x, _coastQuat.y, _coastQuat.z), Math.abs(_coastQuat.w));
  const px = Math.max(camera.position.distanceTo(_coastPos), turn * dist) / Math.max(mmPerPx, 1e-9);
  if (px < (controls.state === -1 ? COAST_STILL_PX : COAST_STILL_PX / 10)) { delta.set(0, 0, 0); pan.set(0, 0, 0); }
}

const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f98, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(300, 600, 400);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.5);
fill.position.set(-400, 200, -300);
scene.add(fill);

// table surface + subtle grid, sized generously around any kit
const table = new THREE.Mesh(
  new THREE.CircleGeometry(1400, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xdadce0, roughness: 0.95 })
);
table.position.y = -0.5;
scene.add(table);
const grid = new THREE.GridHelper(2000, 40, 0xc7cad0, 0xd4d7db);
grid.position.y = 0.01;

// wall backdrop for wall-mount builds: a vertical plane just behind the build
// (case backs sit at z ≈ −92.5), shown instead of the table+grid. Toggled once
// the manifest is known (see below).
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(6000, 4000),
  new THREE.MeshStandardMaterial({ color: 0xe6e3dd, roughness: 1 })
);
wall.position.set(0, 600, -95);
wall.visible = false;
scene.add(wall);
scene.add(grid);
/* THE LIT WALL (Joey, 2026-12-10; a prototype behind ?wall=lit until 2026-12-11, now the default: below). A wall build read as a box in a void: the wall plane is a
   flat navy-grey on Night Grid, tuned to sit just above the room (STAGE_THEMES), and shadows are off for wall builds in both
   themes (shadowsWanted: "the studio's wall and slab backdrops catch none"), so only ambient occlusion said it hung on a
   wall - "even on very high there's no shadow cast below it". He asked for a slight texture and for the light to act "like a
   ceiling light and somewhere in front of the wall". With the flag: the key light sits at MOUNT_LIGHT from the build's
   centre (above, in front, a little right; it was a fixed point level with a hanging build, which would cast sideways),
   the parts cast and the wall catches (Balanced and up), and the wall wears a faint coat of paint. ?wl=x,y,z (mm from the
   build's centre) tries another light. */
/* THE DEFAULT since 2026-12-11 (Joey, after the side-by-side pictures: "make them default"): every wall and under-table
   build is lit this way; ?wall=off shows the old stage for a comparison (?wall=lit, the prototype's flag, still works) */
const WALL_LIT = (() => { try { return new URLSearchParams(location.search).get('wall') !== 'off'; } catch { return true; } })();
/* the wall's colour on the dark stages, a TUNING KNOB of the prototype (?wc=RRGGBB; Joey on the first look: the Night Grid
   wall "feels kind of like lavender purple"). The room behind the wall follows it, a third as bright */
// Joey's pick from the candidates, 2026-12-10: "light charcoal for sure" (#55565C); the wall and the under-table slab both
const WALL_TINT = (() => { if (!WALL_LIT) return null; try { const v = new URLSearchParams(location.search).get('wc'); if (v && /^[0-9a-f]{6}$/i.test(v)) return new THREE.Color('#' + v); } catch { /* the default */ } return new THREE.Color('#55565c'); })();
// the room a third as bright, in the colour as SEEN (sRGB): scaled in linear light it came out #303034, lighter than the slab
const wallTint = (theme) => (WALL_TINT && theme !== 'light' ? { wall: WALL_TINT, bg: WALL_TINT.clone().convertLinearToSRGB().multiplyScalar(0.32).convertSRGBToLinear() } : null);
/* the key light, from the build's centre: on a wall above and in front, a ceiling light in the room; UNDER A TABLE in front and
   BELOW, the room's light under the desk, so the build's shadow climbs onto the slab's underside behind it (a light above the
   desk would cast down into nothing). Under the table it is steep (2026-12-11): at (200, -350, 900) it skimmed the slab at
   about 20 degrees and the underside read as one dull tone; at (250, -700, 600) it reads as a lit surface. ?wl=x,y,z (mm)
   tries another for either */
const LIGHT_PARAM = (() => { try { const v = (new URLSearchParams(location.search).get('wl') || '').split(',').map(Number); if (v.length === 3 && v.every(Number.isFinite)) return new THREE.Vector3(v[0], v[1], v[2]); } catch { /* none */ } return null; })();
/* both from the LEFT (Joey 2026-12-11): the default camera looks from the right, so a light on the right threw the shadow
   behind the build and it showed only after an orbit; from the left it falls where that view sees it */
const MOUNT_LIGHT = { wall: new THREE.Vector3(-200, 650, 900), 'under-table': new THREE.Vector3(-250, -700, 600) };
/* the paint (Joey on the first try, 2026-12-10: "looks better but oddly spotty"): the first picture put a 20 mm mottle at up to
   8 % over a per-texel speckle, and on a wall seen from a metre and a half that reads as blotches. Now: a broad unevenness
   (cells of about 300 mm, at most 2.5 %), the way a rolled wall is never quite even, and the paint's own fine grain only in the
   bump map, low, where it catches the key light as a sheen rather than as spots */
const wallPaint = (() => {
  if (!WALL_LIT || typeof document === 'undefined') return null;
  const n = 256, K = 4, mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = n; return cv; };
  const noise = (k) => { const lat = Float32Array.from({ length: k * k }, () => Math.random()), sm = (a) => a * a * (3 - 2 * a), L = (i, j) => lat[((j % k) * k) + (i % k)];
    return (x, y) => { const gx = (x / n) * k, gy = (y / n) * k, i = Math.floor(gx), j = Math.floor(gy), fx = sm(gx - i), fy = sm(gy - j);
      return (L(i, j) * (1 - fx) + L(i + 1, j) * fx) * (1 - fy) + (L(i, j + 1) * (1 - fx) + L(i + 1, j + 1) * fx) * fy; }; };
  const paint = (cv, f) => { const g = cv.getContext('2d'), img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = Math.round(f(x, y)), o = (y * n + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = k; img.data[o + 3] = 255; }
    g.putImageData(img, 0, 0); return cv; };
  const broad = noise(K), fine = noise(64);
  const colour = paint(mk(), (x, y) => 249 + 6 * broad(x, y));                       // 249-255: at most 2.5 % darker
  const grain = paint(mk(), (x, y) => 128 + 40 * fine(x, y) + 24 * (Math.random() - 0.5));   // the grain, for the bump only
  const map = new THREE.CanvasTexture(colour); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(grain); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.colorSpace = THREE.NoColorSpace; bump.anisotropy = 4;
  wall.material.map = map; wall.material.bumpMap = bump; wall.material.bumpScale = 0.15; wall.material.needsUpdate = true;
  const smap = map.clone(), sbump = bump.clone(); smap.needsUpdate = sbump.needsUpdate = true;   // the under-table slab's, put on it where the slab is made (fitSurface sizes them)
  return { map, bump, smap, sbump, tile: 1200, grainTile: 150 };   // the broad picture covers 1.2 m of wall, the grain's 150 mm
})();
/* THE PAINT, COMPUTED (the wall's paint since 2026-12-11; tried behind ?paint=proc, Joey: "Let's try it", then "go with 55%"; after the Parts flow session's notes on
   its paper floor, D:/Claude - Output/parts-flow-looks-2026-12-10/clay/TEXTURE-NOTES.md). The wall's paint drawn in its
   shader from the wall's own plane (world x, y) instead of two canvas pictures, sized in PIXELS: a real roller's orange peel
   is below a pixel at the planner's framing, so the grain is the build's size / 450 (about two pixels at the fitted view,
   fitWall), the finest detail two to four pixels across and every octave faded out as it nears a pixel (pAA), so nothing
   blurs to grey or shimmers. Soft shallow bumps (the peel) and a crisp ridged stipple carry the slope; the large rolling
   keeps only a third of its depth (soft-only noise read as "moon surface"), and no pits (they read "a bit harsh").
   Eggshell (roughness 0.88), colour mottling under 3 %, dithered (a dark wall bands). The bump at 55 % of the first try
   (Joey's pick from full and 55 %). ?paint=canvas shows the canvas paint it replaced; ?pk= scales the bump, ?pm= the
   mottling, ?pg= the grain */
const PAINT_PROC = !!wallPaint && (() => { try { return new URLSearchParams(location.search).get('paint') !== 'canvas'; } catch { return true; } })();
const paintU = (() => {
  const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(); } })();
  const num = (k, d) => { const v = parseFloat(q.get(k)); return Number.isFinite(v) && v >= 0 ? v : d; };
  return { uGrain: { value: 1 }, uPaintK: { value: num('pk', 0.55) }, uMottle: { value: num('pm', 1) }, grainK: num('pg', 1) };
})();
if (PAINT_PROC) {
  const m = wall.material;
  m.map = null; m.bumpMap = null; m.roughness = 0.88; m.dithering = true;
  m.customProgramCacheKey = () => 'wall-paint-proc';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrain = paintU.uGrain; sh.uniforms.uPaintK = paintU.uPaintK; sh.uniforms.uMottle = paintU.uMottle;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaintW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaintW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPaintW;
        uniform float uGrain; uniform float uPaintK; uniform float uMottle;
        // an INTEGER hash of the lattice cell: a float hash (fract(p * 456.21)) runs out of precision thousands of mm from the
        // origin and drew a blocky maze on the room's walls (2026-12-11); integer cells are exact at any distance
        float qHash(ivec2 c) { uvec2 x = uvec2(c); uint n = x.x * 1597334677u ^ x.y * 3812015801u; n = (n ^ (n >> 16u)) * 0x45d9f3bu; n ^= n >> 16u; return float(n) * (1.0 / 4294967295.0); }
        float qNoise(vec2 p) { vec2 fl = floor(p), f = p - fl, u = f * f * (3.0 - 2.0 * f); ivec2 i = ivec2(fl);
          return mix(mix(qHash(i), qHash(i + ivec2(1, 0)), u.x), mix(qHash(i + ivec2(0, 1)), qHash(i + ivec2(1, 1)), u.x), u.y); }
        // a feature s mm across, faded out as it nears a pixel (fw: mm per pixel here)
        float qAA(float s, float fw) { return smoothstep(1.0 * fw, 2.5 * fw, s); }
        float qRidge(vec2 p) { return 1.0 - abs(2.0 * qNoise(p) - 1.0); }
        // the paint's height in mm: the roll's broad waviness (a third deep), the peel's soft shallow bumps, a crisp stipple
        float paintH(vec2 p, float fw) {
          float g = uGrain, h = 0.0, s = g * 8.0; mat2 R = mat2(0.8, -0.6, 0.6, 0.8); vec2 q = p;
          for (int i = 0; i < 3; i++) { h += 0.08 * s * qAA(s, fw) * qNoise(q / s); q = R * q; s *= 0.5; }
          float peel = 0.09 * (g * 3.0) * qAA(g * 3.0, fw) * qNoise(p / (g * 3.0) + 5.3);
          float stip = 0.14 * g * qAA(g * 1.2, fw) * qRidge(p / (g * 1.2) + 3.1) + 0.07 * g * qAA(g * 2.0, fw) * qRidge(R * p / (g * 2.0) + 7.7);
          return 0.33 * h + peel + stip;
        }
        // the colour as a factor: a rolled wall is never quite even, under 3 %, and no flecks
        float paintA(vec2 p) { float g = uGrain; return 1.0 + uMottle * 0.05 * (0.6 * qNoise(p / (g * 260.0)) + 0.4 * qNoise(p / (g * 70.0) + 2.0) - 0.5); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 paintP = vPaintW.xy; float paintFw = max(length(fwidth(paintP)), 1e-4);
        diffuseColor.rgb *= paintA(paintP);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float e = uGrain * 0.25;
          float h0 = paintH(paintP, paintFw), hx = paintH(paintP + vec2(e, 0.0), paintFw), hy = paintH(paintP + vec2(0.0, e), paintFw);
          vec2 gq = vec2(hx - h0, hy - h0) / e;
          vec3 nW = normalize(vec3(-gq.x * uPaintK, -gq.y * uPaintK, 1.0));   // the wall faces +z
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }`);
  };
  m.needsUpdate = true;
}

// mounting-surface slab for under-table builds: the horizontal twin of the wall
// backdrop — the rails screw UP into it and the build hangs below. Sized to the
// build by fitSurface(); hidden whenever the camera rises above its underside so
// the rails/case tops stay inspectable (same rule as the wall's behind-hide).
const surface = new THREE.Mesh(
  new THREE.BoxGeometry(6000, 25, 4000),
  new THREE.MeshStandardMaterial({ color: 0xd9cfc0, roughness: 0.9 })
);
surface.visible = false;
scene.add(surface);
/* the lit slab's finish (?wall=lit): the paint and a satin sheen. Joey, 2026-12-11: "the bottom of the case has that textured
   sheen feel but the table underside looks completely dull or flat" - at roughness 0.9 with the wall's faint grain it took the
   key light as one flat tone. A satin finish (0.6) and a stronger grain give it a soft highlight that moves with the view, as a
   printed case bottom has. ?sr= and ?sb= try another roughness and grain */
if (wallPaint) {
  const q = new URLSearchParams(location.search), num = (k, d) => { const v = parseFloat(q.get(k)); return Number.isFinite(v) && v >= 0 ? v : d; };
  surface.material.map = wallPaint.smap; surface.material.bumpMap = wallPaint.sbump;
  surface.material.roughness = num('sr', 0.6); surface.material.bumpScale = num('sb', 0.4); surface.material.needsUpdate = true;
}
/* THE GHOST TABLE (Joey, 2026-12-11: "maybe when we are above, having a ghost of the table would be nice"; with the lit wall,
   ?wall=lit). The slab hides when the camera rises above its underside, so the rails and case tops can be seen; with the flag
   it stays, as a faint see-through slab with its outline, so the desk is still there from above. Not pickable (picking tests
   the units, the "+" markers and the ghosts only), and it writes no depth, so the build behind it draws whole */
const slabSolid = surface.material;
const slabGhost = new THREE.MeshBasicMaterial({ color: 0xa6a7ae, transparent: true, opacity: 0.1, depthWrite: false });
const slabEdges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xc4c5cc, transparent: true, opacity: 0.5, depthWrite: false }));
slabEdges.visible = false; surface.add(slabEdges);
let slabGhosted = false;
function ghostSlab(on) {
  if (on === slabGhosted) return;
  slabGhosted = on; surface.material = on ? slabGhost : slabSolid; slabEdges.visible = on;
  surface.userData.ghost = on;   // out of the AO and reflection passes, whose override material would draw it opaque (Terra 01a263a3)
  tintGhost();
}
// on Day Grid an ink ghost, on the dark stages a pale one; again on every theme flip (applyStageTheme)
function tintGhost() {
  const light = stageTheme === 'light';
  slabGhost.color.set(light ? 0x1d1e20 : 0xa6a7ae); slabGhost.opacity = light ? 0.07 : 0.1; slabEdges.material.color.set(light ? 0x1d1e20 : 0xc4c5cc); slabEdges.material.opacity = light ? 0.35 : 0.5;
}

/* IN-PROGRESS TABLETOP PREVIEW (2026-08-23). While a tabletop run is still
   being built up, the generator ships the layout with `manifest.incomplete`
   and `manifest.ghosts`: one box per short column, the volume that is still
   missing before the run's top is level. They are VOLUME, never parts: neutral,
   translucent, with the 0.5H grid drawn inside so a 1H box never reads as
   "a 1H drawer goes here" (a 1H, two 0.5H, or any other fit completes it).
   They live in their own group, outside `instances`, so the BOM, the
   dimension callouts, measuring, identify, exports, shadows, AO and the
   reflection never see them; the passes that walk the scene skip
   `userData.ghost`. Shown only on the preview state (goTo). */
const ghostGroup = new THREE.Group();
ghostGroup.visible = false;
scene.add(ghostGroup);
const GHOST_FILL = new THREE.MeshBasicMaterial({ color: 0x9aa3b8, transparent: true, opacity: 0.16, depthWrite: false });
const GHOST_EDGE = new THREE.LineBasicMaterial({ color: 0xc9d0e4, transparent: true, opacity: 0.9 });
const GHOST_GRID = new THREE.LineBasicMaterial({ color: 0xc9d0e4, transparent: true, opacity: 0.35 });
function buildGhosts() {
  for (const o of [...ghostGroup.children]) { ghostGroup.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); }
  for (const g of (manifest.ghosts || [])) {
    const [w, h, d] = g.size;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w - 2, h - 1, d - 2), GHOST_FILL);
    box.position.set(g.pos[0], g.pos[1] + h / 2, g.pos[2]);
    box.userData.ghost = true;
    box.renderOrder = 2; // after the parts, so the translucent fill composites over them correctly
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), GHOST_EDGE);
    edges.userData.ghost = true;
    box.add(edges);
    // the half-row grid inside the volume: every 0.5H a rectangle, so the box
    // reads as "this much space", not as a drawer of this size
    const pts = [];
    for (let r = 1; r < g.halfRows; r++) {
      const y = -h / 2 + r * (h / g.halfRows);
      const x0 = -(w - 2) / 2, x1 = (w - 2) / 2, z0 = -(d - 2) / 2, z1 = (d - 2) / 2;
      pts.push(x0, y, z1, x1, y, z1,  x1, y, z1, x1, y, z0,  x1, y, z0, x0, y, z0,  x0, y, z0, x0, y, z1);
    }
    if (pts.length) {
      const gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const lines = new THREE.LineSegments(gridGeo, GHOST_GRID);
      lines.userData.ghost = true;
      box.add(lines);
    }
    ghostGroup.add(box);
  }
}
/* The status pill + the chrome. body.incomplete hides every instruction
   surface (controls, dots, note, the embed's Begin button) - this is a
   preview of a layout in progress, not step 1 of 1 of anything. */
function setIncomplete(on) {
  const inc = on ? manifest.incomplete : null;
  document.body.classList.toggle('incomplete', !!inc);
  const pill = document.getElementById('incomplete-status');
  if (pill) {
    pill.classList.toggle('hidden', !inc);
    if (inc) {
      const n = inc.areas;
      pill.querySelector('b').textContent = `Previewing an in-progress tabletop kit · ${n === 1 ? 'one area' : n + ' areas'} remaining`;
      pill.querySelector('span').textContent = 'Fill the outlined space in the planner · any drawer combination that fits · the translucent covers attach once the top is level';
    }
  }
  if (inc) trackOnce('incomplete:preview');
}

// ---- stage themes: light / dark mode (retrowave look, 2026-08-08) ----------
// light = the color-accurate default the filament picks are judged against;
// dark = the retrowave showcase stage (navy room, cyan grid). ONLY the room
// is themed — part materials, lights and the identification palette are never
// touched, and shot mode (?shot=1) still forces its own background. The
// planner relays its hero-bar switch here ({gen2:'theme'}, replayed on every
// viewerReady like the palette relay); standalone gets its own topbar switch.
// The 'light' grid entry is null because the light grid keeps GridHelper's
// two-tone vertex colors; dark flattens to one cyan via material.color.
const STAGE_THEMES = {
  light: { bg: 0xeef0f3, bgWall: 0xd7d4ce, table: 0xdadce0, wall: 0xe6e3dd,
           surface: 0xd9cfc0, grid: null, dim: 0x656a73 },
  // ⚠ wall + surface on the dark stage are MEASURED values (2026-08-23, a
  // relayed review said the wall was "slightly too low contrast"; it was
  // worse - the rendered wall (13,4,49) sat DARKER than the room (21,15,48),
  // luminance ratio 0.55, and the under-table slab 0.88). Desaturated navy-
  // greys from a rendered sweep: the wall renders (40,43,75), L* 18.7, +12
  // L* over the room; the slab (seen from below, lit less, and at its full
  // desk size the far reaches are dimmer still) (34,40,70), L* 17, +12.4
  // over its room. A plane you see at once, still far below the parts.
  // Keep them low-chroma: bluer materials rendered as saturated blue here.
  // ⚠ THE FLOOR WAS LIFTED 0x14163a -> 0x282c66 (2026-09-10, Joey's pick from a
  // four-rung sweep). NOT a mood change for its own sake: the near-black floor
  // was the reason two separate contact cues measured as unusable - a black
  // overlay came in under 5 levels at any strength, and attenuating the
  // reflection only removed the one grounding cue that stage had. Both fail for
  // the same reason, no tonal range near the contact, and the stage colour is an
  // artistic choice rather than a constraint. Measured across the sweep: open
  // floor 20.2 -> 35.6 luminance, and the contact darkening it can carry 3.22 ->
  // 4.77 levels. The next rung up (0x343a7e, 47.8) carried more still and was
  // rejected by eye as "noticeably brighter and bluer" - the deep navy is the
  // point of this stage, so this is the brightest rung that keeps it.
  dark:  { bg: 0x0d0e21, bgWall: 0x150f30, table: 0x282c66, wall: 0x50526e,
           surface: 0x6e7090, grid: 0x2b7f9e, dim: 0x8f9ad8 },
  // the workspace shell's night stage (2026-10-12): the dark stage with the grid two steps quieter (0x1f5a70) and the
  // floor reflection halved (refl 0.08), so the product is the focal point under the glass chrome (Astra's review of
  // the first Build screen). REVERSED 2026-10-18: Joey, comparing the old viewer and the planner on his phone, "Is it
  // just me or does the new grid feel darker" ... "I like the old more" - the night stage now matches `dark` exactly;
  // the entry stays so the shell's mode name and a future variant have somewhere to live.
  night: { bg: 0x0d0e21, bgWall: 0x150f30, table: 0x282c66, wall: 0x50526e,
           surface: 0x6e7090, grid: 0x2b7f9e, dim: 0x8f9ad8 },
};
// DARK IS THE DEFAULT (Joey 2026-08-08). Both choices are stored explicitly,
// so "no key" can't mean light and a blocked localStorage fails safe to the
// default. ('retrowave' was the stored value's dev-era name — anything but
// 'light' reads as dark.)
// A nav link from the PLANNER (a separate origin, so no shared localStorage)
// can hand its choice over as ?theme=&tt= — newest stamp wins, the same rule
// the palette and store relays use.
try {
  const q = new URLSearchParams(location.search);
  const v = q.get('theme'), tt = +q.get('tt') || 0;
  if ((v === 'dark' || v === 'light') && tt >= (+localStorage.getItem('gen2-theme:t') || 0)) {
    localStorage.setItem('gen2-theme', v);
    localStorage.setItem('gen2-theme:t', String(tt || Date.now()));
  }
} catch (e) { /* private mode */ }
let stageTheme = 'dark';
try { if (localStorage.getItem('gen2-theme') === 'light') stageTheme = 'light'; } catch (e) { /* private mode */ }
// part-preview iframes always run the LIGHT stage machinery, whatever the
// stored theme: the stage itself is invisible (transparent background, no
// furniture), but 'dark' would substitute DARK_STAGE_PALETTE's light Case
// color into the product palette and turn the light-stage-only shadow gates on.
if (IS_PART) stageTheme = 'light';
/* A WORKSPACE SCENE HOLDS THE STAGE (2026-10-23, the Done room, js/scenes/done.js). While `on`, the background is the
   scene's (none: the room is the backdrop), the environment is the one it gave, the shadow draws whatever the theme,
   the floor mirror stays off, and the camera is the scene's own: the theme flip, the tier change, the resize re-fit and
   the safe-area re-fit leave those alone, as they leave the cinema's alone (Sol 01a169e0: an auto-downgrade must not
   put studioEnv back under the room). `var`, like shadowWatch: applyStageTheme runs at module evaluation and reads it. */
var sceneHold = { on: false, env: null, bg: null };
function sceneEnv() { const q = QUALITY[quality]; if (!q.env) return null; return sceneHold.on ? sceneHold.env : studioEnv(); }
function holdScene(on, { environment = null } = {}) {
  if (!!on === sceneHold.on) { if (on) { sceneHold.env = environment; if (!cinema.on) scene.environment = sceneEnv(); } return; }
  /* ... and no W / H / L callouts while it holds (Joey 2026-10-25: "i don't want the measurements to ever be visible in
     this final scene, if they are on i want them to turn off for it"): setDims under the hold only records the wish (a
     step's own setDims, a drawer focus ending, a rebuild), and the release puts back the last one */
  const dimsHad = dims.on;
  sceneHold.on = !!on; sceneHold.env = on ? environment : null;
  if (on) { dims.want = false; if (dimsHad) setDims(true); }
  else { const w = !!dims.want; dims.want = null; setDims(w); }
  /* ... and the camera is the scene's from here: a stage camera tween still under way (the End page's own move into its
     view) would go on writing the camera under the scene's shots and leave it on the End page's view (the 2026-10-24
     grammar e2e, a cached room entered inside that tween) */
  if (on) { sceneHold.bg = scene.background; scene.background = null; camTweenToken++; }
  else { scene.background = sceneHold.bg && sceneHold.bg.isColor ? sceneHold.bg : new THREE.Color(0xffffff); sceneHold.bg = null; applyStageTheme(stageTheme); }
  if (!cinema.on) scene.environment = sceneEnv();
  applyShadowQuality();
  guardFx('reflection', applyReflectionQuality);
  invalidateFrame();
}
function applyStageTheme(name) {
  perfGrace();   // a theme flip recompiles programs (the shadow map toggles); the stalls are not a frame rate
  stageTheme = STAGE_THEMES[name] ? name : 'light';
  const t = STAGE_THEMES[stageTheme];
  const wallish = typeof manifest !== 'undefined' && manifest && manifest.mount === 'wall';
  // part-preview: the iframe is TRANSPARENT — the embedding page's panel is the
  // background. Applied here (not at module eval): `party` clones the boot
  // Color at init, and this runs first inside mountManifest, safely after that.
  const utish = typeof manifest !== 'undefined' && manifest && manifest.mount === 'under-table', tint = wallTint(stageTheme);
  if (IS_PART) scene.background = null;
  else if (!sceneHold.on) scene.background.set(wallish ? (tint?.bg || t.bgWall) : utish && tint ? tint.bg : t.bg);   // a held scene (the Done room) owns the background
  table.material.color.set(t.table);
  wall.material.color.set(wallTint(stageTheme)?.wall || t.wall);
  slabSolid.color.set(utish && tint ? tint.wall : t.surface);   // the solid slab's, whichever material is on (the ghost from above has its own)
  if (slabGhosted) tintGhost();
  if (t.grid === null) { grid.material.vertexColors = true; grid.material.color.set(0xffffff); }
  else { grid.material.vertexColors = false; grid.material.color.set(t.grid); }
  grid.material.needsUpdate = true;
  // the outro cinema restores "day" from these clones — keep them honest so
  // leaving the outro lands back on the CURRENT stage, not the boot one
  if (typeof party !== 'undefined' && scene.background && scene.background.isColor) { party.bgDay.set(scene.background); party.tableDay.set(t.table); }
  // dim callouts + drawer interior dims rebuild often, but retint any that
  // are alive right now so a theme flip never strands gray-on-navy lines
  for (const g of [typeof dims !== 'undefined' && dims.group, typeof dFocus !== 'undefined' && dFocus.group]) {
    if (g) g.traverse(o => { if (o.isLineSegments) o.material.color.set(t.dim); });
  }
  document.body.classList.toggle('stage-dark', stageTheme !== 'light');
  // Grounding is stage-specific: the light stage gets a contact shadow, the dark
  // stage a faint reflection (a shadow is invisible on a near-black floor, and
  // lifting the floor to fix that costs the retrowave mood). So a theme flip has
  // to re-pick the mechanism. Guarded: this also runs at module eval, before the
  // quality tier exists.
  // (`var` on purpose: it hoists to `undefined` instead of sitting in a TDZ, so
  // this stays safe no matter when applyStageTheme first runs. A `let` here would
  // throw on `typeof` — the same trap that once took the whole boot down.)
  if (qualityReady) { applyShadowQuality(); applyReflectionQuality(); }
  // the dark stage substitutes part of the instruction palette (see
  // DARK_STAGE_PALETTE), so a theme flip has to repaint the materials
  if (typeof manifest !== 'undefined' && manifest && typeof applyPalette === 'function') applyPalette();
  invalidateFrame();   // stage colours, grid, dim lines - all repainted
}
// NB plain getElementById here — this runs at module eval, BEFORE the `$`
// helper below is initialized (a `$(...)` call here dies on the TDZ and takes
// the whole boot with it)
/* Feedback & support (Astra 2026-10-10): the shared MODULITH dialog (js/vendor/modulith-feedback.js, the planner's file). The
   standalone viewer only: #topbar is hidden in the embed, where the planner has its own. The optional build link is this
   page's own address when it shows a build (a #build= link or an official kit); the dialog leaves it out unless ticked. */
function openFeedback(e) {
  if (e) e.preventDefault();
  const F = window.MODULITHFeedback;
  if (!F) { location.href = 'mailto:support@jerrari3d.com?subject=' + encodeURIComponent('[MODULITH 3D Build Studio]'); return; }
  const hasBuild = /^#build=/.test(location.hash) || new URLSearchParams(location.search).has('build');
  F.open({ tool: '3D Build Studio', buildLink: hasBuild ? () => location.href : null,
    attachHint: 'Your build is too big to put in an email link. Open it in the Planner, use Save the build file there and attach that file.',
    track: (n) => track(n) });
}
for (const id of ['btn-feedback', 'outro-feedback']) { const el = document.getElementById(id); if (el) el.addEventListener('click', openFeedback); }
const btnTheme = document.getElementById('btn-theme');
function labelThemeBtn() {
  if (!btnTheme) return;
  btnTheme.setAttribute('aria-checked', stageTheme === 'dark' ? 'true' : 'false');
  btnTheme.title = stageTheme === 'dark' ? 'Light mode — the color-accurate stage' : 'Dark mode';
}
btnTheme?.addEventListener('click', () => {
  const next = stageTheme === 'dark' ? 'light' : 'dark';
  applyStageTheme(next);
  // stamp the choice so a cross-site handoff can tell whose pick is newer
  try { localStorage.setItem('gen2-theme', next); localStorage.setItem('gen2-theme:t', String(Date.now())); } catch (e) { /* private mode */ }
  labelThemeBtn();
  track('theme:' + next);
});
labelThemeBtn();

// ---- render quality tiers (2026-08-10) -------------------------------------
// Measured on an Intel UHD iGPU with EXT_disjoint_timer_query_webgl2 (gl.finish()
// under-reports by 10-40x — see notes). The studio package costs ~2.4x the shipped
// renderer, and FILL RATE is the axis that decides mobile: at devicePixelRatio 2
// the GPU ceiling alone is ~54 fps. So pixelRatio is the strongest lever and it is
// what degrades first.
//
// `fast` is deliberately BYTE-IDENTICAL to the pre-2026-08-10 renderer, so the
// fallback is a known-good state rather than a half-disabled new one.
// ⚠ `relief` IS THE PRINTED-LAYER TERM, AND IT IS ON THE LADDER BECAUSE OF A MEASUREMENT.
// Benched against the deployed baseline under a forced software rasteriser, the candidate ran at
// 0.739x the deployed frame rate at `high` and 0.452x at `fast` — WORSE at the cheap tier, because
// `fast` turns off the environment, tone mapping, the key light, shadows, reflections and AO while
// the relief, a per-fragment cost, kept running. The ladder's own floor was more than twice as
// expensive as it had been, and a device that steps down BECAUSE it is struggling still paid it.
//
// ⚠ AND IT CANNOT BE A UNIFORM. The vendored module's `setMode` has no 'off': `averaged` still runs
// the whole fragment term, band-limited. Taking the cost away means building the material WITHOUT
// the shader patch, which is why `syncRelief` below drops the material cache when this flips rather
// than poking a handle.
//
// balanced KEEPS it: `balanced` is the tier for a machine that is coping but not comfortable, it
// already halves the pixels at dpr 1.5 — and the relief is fill-bound, so that alone takes most of
// the cost — and dropping the appearance improvement at the first sign of trouble spends the whole
// feature to buy a step the resolution drop has usually already bought.
const QUALITY = {
  /* ⚠ VERY HIGH IS `high` PLUS ONE FLAG, DELIBERATELY. It changes nothing about
     a moving frame - same env, same rig, same shadow, same AO, same dpr - so a
     device that copes with High copes with Very High while you orbit. The whole
     difference is what happens once you stop: see accumFrame(). That is also
     why it is safe to leave reachable on the pill rather than gating it behind
     a GPU sniff.
     It is NOT the default, for two reasons. The settle burst is real work; and
     the two RGBA16F targets plus a depth buffer scale with the DRAWING BUFFER,
     which is the canvas area times the square of the device pixel ratio:
         1920x1080 buffer (a 1080p panel, dpr 1)      ~41 MB
         3024x1964 buffer (a retina laptop at dpr 2) ~119 MB
         3840x2160 buffer (a 4K panel at 200%, dpr 2) ~166 MB
     So the worst case is a high-dpr 4K desktop - which is exactly the machine
     most likely to be able to afford it - and an ordinary laptop pays a quarter
     of that. Dropping MSAA from the scene target (see ACC_WARMUP) is what keeps
     the top of that range at 166 MB instead of four times it. */
  /* ⚠ NO `grounding` FLAG ON ANY TIER. The black-overlay version was built,
     laddered and MEASURED not to work (see updateGrounding): darkening a
     near-black floor has no range, exactly as this repo's own render-lab note
     said before it was built. It is left in the file because the CONTACT MAP it
     computes is what the reflection-attenuation experiment consumes - but it
     draws nothing unless a debug session turns it on. "Harmless" is not a reason
     to leave rendering work enabled in a shipping tier. */
  veryhigh: { env: true,  tone: true,  key: true,  shadow: true,  reflect: true,  ao: true,  dpr: 2,   relief: true,  accum: true },
  high:     { env: true,  tone: true,  key: true,  shadow: true,  reflect: true,  ao: true,  dpr: 2,   relief: true },
  balanced: { env: true,  tone: true,  key: true,  shadow: true,  reflect: false, ao: false, dpr: 1.5, relief: true },
  fast:     { env: false, tone: false, key: false, shadow: false, reflect: false, ao: false, dpr: 1,   relief: false },
};
// the auto-downgrade walks this DOWNWARD only, so Very High sitting at index 0
// means a device that cannot hold it steps back to High and stops there
const QUALITY_ORDER = ['veryhigh', 'high', 'balanced', 'fast'];
var qualityReady = false;   // hoisted (see applyStageTheme) — true once a tier has been applied
/* ⚠ VERY HIGH IS THE DEFAULT since 2026-09-18 (Joey: "can we make very high default?", after the translucency live check on the
   showcase laptop). A visitor with no explicit pick starts here; the silent auto-downgrade still steps a device that cannot hold
   it down to High (QUALITY_ORDER), and an explicit pick is still honoured and locks that out. */
let quality = 'veryhigh';
/* SLIGHTLY METALLIC (Joey: "are you able to make the labels slightly metallic maybe?"). Metal shows as the room in the
   foil, so it needs a room: on a tier with an environment the lids are 0.6 metal, and on Fast, which has none and would
   only darken them, 0.3. Set when a lid's material is made and again whenever the tier changes (applyQuality).
   Declared here, beside the tier itself: applyQuality runs at boot, before the lids' own section further down is reached. */
const CUP_LID_METAL = { env: 0.6, none: 0.3 };
const cupLidMats = new Map();   // design id -> material
function tuneCupLids() { const m = QUALITY[quality] && QUALITY[quality].env ? CUP_LID_METAL.env : CUP_LID_METAL.none; for (const mat of cupLidMats.values()) mat.metalness = m; }
let qualityLocked = false;   // an explicit user pick stops the auto-downgrade fighting them
// ⚠ An EXPLICIT pick persists; an AUTO-downgrade does not outlive the tab.
// It shipped persisting both, which meant one bad three-second window — a
// throttled tab, a background app, a thermal blip — permanently cost you the good
// renderer, with no way back on mobile because the pill was hidden under 560px.
// Auto lives in sessionStorage so it doesn't re-jank within a visit but is
// re-judged on the next one. A stored value with no `:set` marker is a stale
// auto-downgrade from the old scheme — drop it.
try {
  const q = localStorage.getItem('gen2-quality');
  if (localStorage.getItem('gen2-quality:set') === '1' && QUALITY[q]) { quality = q; qualityLocked = true; }
  else {
    if (q) localStorage.removeItem('gen2-quality');   // migrate the old sticky auto value away
    const s = sessionStorage.getItem('gen2-quality');
    if (QUALITY[s]) quality = s;
  }
} catch (e) { /* private mode */ }
// ?shot=1 is PINNED: the ten gallery cards must not re-shoot themselves every time
// the user-facing default moves (captureShot already forces its own palette for
// the same reason).
const SHOT_QUALITY = 'high';

// Neutral studio environment. Same PMREM-from-a-tiny-scene trick as partyEnv() —
// no .hdr fetch, so it stays offline-safe. WHITE and asymmetric: white keeps hue
// drift ~0 (measured max 2.4 deg vs a tinted room's 121 deg), the asymmetry is
// what reads as "lit" rather than "brighter".
let studioEnvTex = null;
/* ⚠ THE ROOM IS ITS OWN FUNCTION so that nothing has to describe it TWICE. The
   moment a second consumer needs this lighting - a path tracer, which cannot
   read a PMREM and needs an equirectangular source - the panel table becomes
   the kind of number that exists in two places and drifts. It exists here. The
   caller owns disposing what it gets back.
   ⚠ The PMREM's 0.04 blur is applied by `fromScene` and is NOT part of the room:
   anything rebuilding this lighting from the room alone has to apply the
   equivalent angular blur itself, or it is a different environment. */
const STUDIO_SIGMA = 0.04;
function studioRoom() {
  const room = new THREE.Scene();
  const panel = (hex, boost, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(boost), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  panel(0xffffff, 5.0, 9, 9, -7, 7, 5);      // key
  panel(0xffffff, 1.2, 9, 9, 8, 3, 2);       // fill
  panel(0xffffff, 2.2, 12, 3, 0, 5, -10);    // rim
  panel(0x9aa3b0, 0.7, 16, 16, 0, -9, 0);    // floor bounce
  return room;
}
function studioEnv() {
  if (studioEnvTex) return studioEnvTex;
  const room = studioRoom();
  const pmrem = new THREE.PMREMGenerator(renderer);
  studioEnvTex = pmrem.fromScene(room, STUDIO_SIGMA).texture;
  pmrem.dispose();
  room.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return studioEnvTex;
}
/* THE SILK STUDIO (2026-10-28, Joey's pick: "Try studio reflection"): what a silk part reflects, in place of the room.
   ⚠ AN AUTHORED DEVICE, AND WHY IT EXISTS WAS MEASURED. An upright face of the build mirrors the plain desk in front of
   it, so in the room even the caliper's own settings (metalness 1, roughness 0.1) render a silk front as flat gold
   (D:\Claude - Output\silk-finish-2026-10-28). The caliper reads as metal because it lies flat under the sunlit wall:
   it reflects contrast. So a silk part reflects a photo studio instead - a dim surround ringed with tall soft strips -
   whose bands slide across its faces as the view turns, the way silk shimmers. World-fixed, like any reflection.
   SILK_STUDIO is the art: strip count, the strips' width and height, their brightness, the surround's. */
const SILK_STUDIO = { strips: 5, w: 3, h: 28, r: 9, boost: 4.5, surround: 0x15141a, top: 1.6, sigma: 0.02 };
let silkEnvTex = null;
function silkStudioRoom() {
  const S = SILK_STUDIO, room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: S.surround, side: THREE.BackSide })));
  for (let k = 0; k < S.strips; k++) {
    const a = ((k + 0.5) / S.strips) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(S.boost), side: THREE.DoubleSide }));
    m.position.set(Math.cos(a) * S.r, 0, Math.sin(a) * S.r); m.lookAt(0, 0, 0); room.add(m);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(S.top), side: THREE.DoubleSide }));
  top.position.set(0, S.r, 0); top.lookAt(0, 0, 0); room.add(top);
  return room;
}
function silkEnv() {
  if (silkEnvTex) return silkEnvTex;
  const room = silkStudioRoom();
  const pmrem = new THREE.PMREMGenerator(renderer);
  silkEnvTex = pmrem.fromScene(room, SILK_STUDIO.sigma).texture;
  pmrem.dispose();
  room.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return silkEnvTex;
}
// Shipped light rig vs the key-dominant one. Key-dominant is what makes a shadow
// read at all — with the shipped near-even lighting the shadow is washed out.
const LIGHT_RIG = {
  shipped: { hemi: 1.1, sun: 1.6, fill: 0.5 },
  key:     { hemi: 0.15, sun: 1.2, fill: 0.3 },
};
let baseHemi = LIGHT_RIG.shipped.hemi;   // updateCinema fades FROM this, per tier
/* the light strengths a tier gives the stage: its rig, with the fill the workspace asks for on top (opts.fillBoost,
   2026-10-12: a black shell in the Jerrari palette lost its side faces at the stage's resting fill; the boost reveals the
   shape without changing the filament colour). The product previews read it too (drawThumb), so they are lit as the model is. */
function rigFor(name) {
  const q = QUALITY[name], rig = q.key ? LIGHT_RIG.key : LIGHT_RIG.shipped;
  return { hemi: rig.hemi, sun: rig.sun, fill: rig.fill * ((typeof opts !== 'undefined' && opts.fillBoost) || 1) };
}

function applyQuality(name) {
  /* every tier change and every re-mount (mountManifest calls this) compiles programs on the next frames;
     the auto-downgrade must not read those stalls as the new tier's frame rate */
  perfGrace();
  const was = quality;
  quality = QUALITY[name] ? name : 'high';
  const q = QUALITY[quality];

  renderer.toneMapping = q.tone ? THREE.NeutralToneMapping : THREE.NoToneMapping;
  // the silk light and studio at the strengths this tone mapping can hold (silk-axis.js silkTier); unset on the first call
  if (silkU) { const st = silkTier(!!q.tone); silkU.uSilkLight.value = st.light; silkU.uSilkEnv.value = st.env; }
  if (glitterU) glitterU.uGlitTier.value = glitterTier(!!q.tone);
  if (skinU) skinU.uSMTier.value = q.accum ? 1 : 0;   // the printed layers are Very High's, moving or at rest (skin-map.js)
  // ⚠ NOT ACES. Measured median hue error: none 0.9 deg, Khronos Neutral 2.5 deg,
  // ACES 5.3 deg. Neutral exists for product rendering where colour is a promise.

  const rig = rigFor(quality);
  baseHemi = rig.hemi;
  if (!cinema.on) hemi.intensity = rig.hemi;
  sun.intensity = rig.sun;
  fill.intensity = rig.fill;

  // The outro owns scene.environment while it runs — don't stomp the party room. A held scene's environment stays too.
  if (!cinema.on) scene.environment = sceneEnv();
  tuneCupLids();   // the K-cups' foil is as metallic as the tier has a room to show in it

  qualityReady = true;
  /* ⚠ AFTER the tier is assigned and BEFORE the frame that follows it. syncRelief reads `quality`,
     so calling it earlier would rebuild against the tier being replaced. */
  syncRelief();
  guardFx('grounding', updateGrounding);
  applyShadowQuality();
  guardFx('reflection', applyReflectionQuality);   // also builds the render target
  labelQualityBtn();
  // a NEW tier (the pill, or the auto-downgrade; a re-mount at the same tier is none) tells the workspace, which redraws
  // whatever it drew for a tier: Build's product previews are lit, tone-mapped and keyed per tier (drawThumb)
  if (quality !== was && typeof opts !== 'undefined' && opts.onQuality) opts.onQuality(quality);
}
function setQuality(name, { user = false } = {}) {
  applyQuality(name);
  skinMaps.sync();   // a visitor stepping up to Very High fetches the maps then, not before
  /* a pick is judged afresh: with the flags left on, a phone that had fallen to a ratio of 1 stayed there whatever it
     picked, in a scene whose camera never rests (Joey's phone, 2026-11-02). Only the ratio: a pick still does not hold it */
  if (user) { qualityLocked = true; perf.thrifty = false; perf.shed = false; }
  try {
    if (user) { localStorage.setItem('gen2-quality', quality); localStorage.setItem('gen2-quality:set', '1'); }
    else sessionStorage.setItem('gen2-quality', quality);   // this visit only — see the boot note
  } catch (e) { /* private mode */ }
  if (user) track('quality:' + quality);
}

// ---- contact shadow (light stage) ------------------------------------------
// The build is STATIC between steps, so the shadow map is rendered on demand and
// then left alone — costing nothing per frame until something moves.
// ⚠ Two r185 traps, both silent: PCFSoftShadowMap is DEPRECATED (three warns and
// substitutes PCFShadowMap), and the shadow pass bails at the TOP on
// renderer.shadowMap.needsUpdate — setting light.shadow.needsUpdate alone never
// reaches the per-light loop and you get a valid-looking 1024² map that is never
// sampled.
function shadowsWanted() {
  // part-preview floats the part on a transparent stage — no floor, no catcher
  // a held scene (the Done room) is lit by its own sun, whatever the stage theme, and catches a hanging build's shadow
  // on its own wall and desk (2026-10-25); the studio's wall and slab backdrops catch none
  // THE LIT WALL (?wall=lit, above): a wall build casts onto its wall, an under-table build onto its slab, in both themes
  const mountLit = WALL_LIT && (isWallBuild || isUnderTableBuild) && !sceneHold.on;
  return QUALITY[quality].shadow && (stageTheme === 'light' || sceneHold.on || mountLit) && !cinema.on && (sceneHold.on || mountLit || (!isWallBuild && !isUnderTableBuild)) && !IS_PART;
}
/* the lit mount's key light: at MOUNT_LIGHT (or ?wl=) from the build's centre, re-homed for Very High's light samples
   (setSunHome), on every tier, so Fast lights the parts from the same side as the tiers that draw the shadow */
function aimWallLight() {
  let c, off;
  // before the build exists (a call while the module is still evaluating, when isWallBuild and assembledBox are not declared
  // yet and even typeof throws): nothing to aim at
  try { if (!(isWallBuild || isUnderTableBuild) || sceneHold.on || cinema.on || assembledBox.isEmpty()) return; c = assembledBox.getCenter(new THREE.Vector3()); off = LIGHT_PARAM || MOUNT_LIGHT[isWallBuild ? 'wall' : 'under-table']; } catch { return; }
  const at = c.clone().add(off);
  if (at.distanceToSquared(sun.position) < 1e-6 && c.distanceToSquared(sun.target.position) < 1e-6) return;   // where it is: Very High's samples go on (Terra 01a26357)
  sun.position.copy(at); sun.target.position.copy(c);
  if (!sun.target.parent) scene.add(sun.target);
  sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  try { setSunHome(); } catch { /* the accumulator is not built yet: ensureAcc copies the sun when it is */ }
}
function applyShadowQuality() {
  const on = shadowsWanted();
  if (WALL_LIT) aimWallLight();
  if (renderer.shadowMap.enabled === on && !on) return;
  renderer.shadowMap.enabled = on;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = on;
  for (const inst of instances.values()) setPartShadows(inst.group, on);
  table.receiveShadow = on;
  wall.receiveShadow = on && WALL_LIT && isWallBuild;
  surface.receiveShadow = on && WALL_LIT && isUnderTableBuild;   // the slab catches, never casts (castShadow stays off: it would shade the build)
  if (on) fitShadowCamera();
  // shadowMap.enabled is in the program cache key and three does NOT auto-detect
  // the flip — every material must recompile or nothing changes on screen.
  scene.traverse(o => {
    if (!o.material) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) m.needsUpdate = true;
  });
}
/* A PART CHANGED WHILE NOTHING MOVES ASKS FOR ITS OWN SHADOW RENDER (Joey relaying Astra, 2026-09-14). The map re-renders on
   moving frames (watchShadowCasters) and once when motion settles, so a change made at rest never reached it: Back after
   the user took the camera left the previous step's shadows on screen until the next move (p30, 94,749-189,496 pixels),
   and so did the checklist page and both style swaps (p31). The at-rest writers of what the shadow pass reads call this -
   applyState, applyExploded, computeBounds and the two swaps; every other writer of part transforms or visibility runs
   inside a tween, which the moving gate covers. It changes only frames whose map was stale: a re-render with the same
   casters draws the same map.
   ⚠ NOT by making a snap count as motion: perf.moving also drives the resolution drop and holds Very High's accumulation,
   so frames that are not stale would change too. The swap half reached production first as the 4279c3f hotfix. */
function markShadowDirty() {
  if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
}
/* castShadow + receiveShadow for a part's meshes. The template roots are never flagged, so the clones a handle swap or a
   static kit's faceplate swap adds had neither - the new part cast and received no shadow until the stage or tier was
   re-applied (MEASURED 2026-09-14: 0 of 8 plate meshes, 0 of 4 and 0 of 3 handle meshes; a remembered non-default handle
   lost them again on every regenerate). receiveShadow is a per-object uniform in r185, so a clone sharing a material
   needs no recompile. */
function setPartShadows(root, on) {
  root.traverse(o => { if (o.isMesh) { o.castShadow = on; o.receiveShadow = on; } });
}
const shadowExtra = [], _fitCam = new THREE.OrthographicCamera();   // THE SHADOW BEYOND THE BUILD (below); declared before any fit can run
function fitShadowCamera() {
  if (!sun.castShadow || typeof assembledBox === 'undefined' || assembledBox.isEmpty()) return;
  const size = new THREE.Vector3(), c = new THREE.Vector3();
  assembledBox.getSize(size); assembledBox.getCenter(c);
  /* ⚠ A SPHERE WHEN THE KEY LIGHT MOVES. `high` fits the box for one fixed
     light direction; Very High sweeps the light over a 6-degree disc, and a box
     fit for the centre clips on the outer samples - a clipped frustum drops the
     shadow entirely for those samples, which averages into a pale band rather
     than an obvious error. The bounding sphere is rotation-invariant, so one
     fit covers every sample (review catch, 2026-09-09). */
  const r = QUALITY[quality].accum
    ? size.length() / 2 + 60
    : Math.max(size.x, size.y, size.z) * 0.85 + 40;
  const cam = sun.shadow.camera;
  cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
  cam.near = 1; cam.far = 3000;
  sun.target.position.copy(c);
  if (!sun.target.parent) scene.add(sun.target);
  sun.target.updateMatrixWorld();
  /* Texel density is the FLOOR on the contact sharpness the accumulation can
     deliver: no number of light samples makes a shadow edge finer than one
     shadow-map texel plus the PCF tap. Very High spends the memory. */
  let sm = QUALITY[quality].accum ? 2048 : 1024;
  /* the lit wall (?wall=lit): the shadow lands on the wall BELOW and beside the build, out of the square round it, so the
     wall's patch where it falls goes in as an extra box (on the plane fitWall puts 2 mm behind the case backs): as deep as
     the build stands off the wall, carried along the light */
  const extra = shadowExtra.slice();
  if (WALL_LIT && isWallBuild && !sceneHold.on) {
    const toLight = sun.position.clone().sub(c).normalize(), depth = assembledBox.max.z - assembledBox.min.z, zW = assembledBox.min.z - 2;
    const run = toLight.z > 0.05 ? depth / toLight.z : depth * 4, drop = run * Math.max(0, toLight.y), side = run * Math.abs(toLight.x);
    extra.push(new THREE.Box3(new THREE.Vector3(assembledBox.min.x - side - 40, assembledBox.min.y - drop - 40, zW - 1), new THREE.Vector3(assembledBox.max.x + side + 40, assembledBox.max.y + 40, zW + 1)));
  } else if (WALL_LIT && isUnderTableBuild && !sceneHold.on) {
    // the lit slab: lit from in front and below, the build's shadow climbs onto the desk's underside BEHIND it, as far back as
    // the light carries its bottom edge up to the slab (the slab's underside is the build's top, fitSurface)
    const toLight = sun.position.clone().sub(c).normalize(), height = assembledBox.max.y - assembledBox.min.y, yS = assembledBox.max.y;
    const run = toLight.y < -0.05 ? height / -toLight.y : height * 4, back = run * Math.abs(toLight.z), side = run * Math.abs(toLight.x);
    extra.push(new THREE.Box3(new THREE.Vector3(assembledBox.min.x - side - 40, yS - 1, assembledBox.min.z - back - 40), new THREE.Vector3(assembledBox.max.x + side + 40, yS + 1, assembledBox.max.z + 40)));
  }
  if (extra.length) {   // casters beyond the build (THE SHADOW BEYOND THE BUILD, below), and the lit wall's patch
    const f = shadowFit([assembledBox, ...extra], sun.position, c, QUALITY[quality].accum ? ACC_SUN_HALF_DEG : 0);
    cam.left = f.x0; cam.right = f.x1; cam.bottom = f.y0; cam.top = f.y1; cam.far = Math.max(3000, f.far);
    cam.near = Math.min(1, f.near);   // a stack tall enough toward the sun reaches past the light (Sol 01a17823): an orthographic near may be negative
    const texel = (2 * r) / sm, cap = Math.min(2 * sm, renderer.capabilities.maxTextureSize || 4096);
    sm = Math.max(sm, Math.min(cap, Math.ceil(Math.max(f.x1 - f.x0, f.y1 - f.y0) / texel / 512) * 512));
  }
  cam.updateProjectionMatrix();
  if (sun.shadow.mapSize.x !== sm) {
    sun.shadow.mapSize.set(sm, sm);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }   // three only allocates once
  }
  // world units are MILLIMETRES and parts are 2-3mm thick — normalBias has to be a
  // fraction of a mm, not the ~0.02 a tutorial suggests
  sun.shadow.bias = (-0.0004 * 2999) / (cam.far - cam.near);   // the same 1.2 mm whatever the depth range (exactly -0.0004 at 1..3000; Sol 01a17823)
  sun.shadow.normalBias = 0.6;
  renderer.shadowMap.needsUpdate = true;   // THE flag that matters (see above)
}
/* THE SHADOW BEYOND THE BUILD (2026-10-26, Joey of the Done room's spools: "the shadow is odd and wrong, casted from the
   spools onto the table, also there's a weird shadow on the spools"). The shadow camera is a square round the build, and
   what stands outside it casts and catches nothing, cut off on a straight line: MEASURED, 3 of the spool stack's 8
   corners inside it at High (it reached 1.6 of the square's half-width) and its shadow on the desk 2.6. So a scene that
   puts casters beside the build (setShadowExtent, done.js: the spool groups) has the camera fitted, in the light's own
   view, round the build and those boxes AND where their shadows fall: each corner carried along the light down to the
   level its box stands on. Very High's samples tilt the light by up to ACC_SUN_HALF_DEG, so each point is given room for
   that tilt about the target. The map grows with the area, to keep the square's own texel, up to twice the tier's size.
   The contact shading starts over when those boxes change (ao.rev; 2026-12-21): the spools are no instances of the build, so
   nothing else told it one had gone, and with the visitor holding the camera a removed spool's dark outline stayed on the
   desk and wall. Boxes that stand as they did (a spool only recolored) leave it alone. */
function setShadowExtent(boxes) {
  const next = (boxes || []).filter((b) => b && !b.isEmpty()).map((b) => b.clone());
  const moved = next.length !== shadowExtra.length || next.some((b, i) => !b.equals(shadowExtra[i]));
  shadowExtra.length = 0; shadowExtra.push(...next);
  fitShadowCamera();
  if (moved) ao.rev++;
}
function shadowFit(boxes, from, at, tiltDeg) {
  _fitCam.position.copy(from); _fitCam.lookAt(at); _fitCam.updateMatrixWorld(true);   // as three aims a directional light's shadow camera
  const inv = _fitCam.matrixWorldInverse, L = from.clone().sub(at).normalize(), tilt = Math.sin((tiltDeg * Math.PI) / 180);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, far = 0, near = Infinity;
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  const take = (w) => {
    const room = w.distanceTo(at) * tilt + 20;   // mm: the light's tilt about the target, and a margin
    q.copy(w).applyMatrix4(inv);
    x0 = Math.min(x0, q.x - room); x1 = Math.max(x1, q.x + room); y0 = Math.min(y0, q.y - room); y1 = Math.max(y1, q.y + room); far = Math.max(far, -q.z + 200); near = Math.min(near, -q.z - 200);
  };
  for (const b of boxes) for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
    p.set(x, y, z); take(p);
    if (L.y > 0.05) take(p.clone().addScaledVector(L, -(y - b.min.y) / L.y));   // where that corner's shadow falls on its box's base
  }
  return { x0, x1, y0, y1, far, near };
}

/* THE SHADOW MAP RE-RENDERS WHEN WHAT IT SHOWS CHANGED (MOVE_OPT.shadow, Joey and Astra 2026-09-14).
   It used to re-render on every frame `perf.moving` was true, and a moving CAMERA sets that - so an orbit on the light
   stage drew every caster twice per frame. MEASURED on the 80-unit build at a 4x CPU throttle, High: holding it while
   only the camera moved saved 13.3 ms of a 45 ms frame (20.5 -> 28.0 fps), 2,539 -> 1,271 draw calls.
   What the map holds depends on the casters and the key light, never on the view camera: a directional light fixed in
   the scene, a shadow camera fitted to the assembled bounds (fitShadowCamera). So this compares exactly those against
   the last look and asks for a shadow render when any of them differ:
     each caster (the instance meshes - applyShadowQuality flags exactly those): the mesh itself, its world matrix,
     visible all the way up the tree, castShadow, its layers, its geometry, its material and that material's version;
     the key light: its world matrix, its target's, and its shadow camera's projection.
   It runs from scene.onBeforeRender, which three calls on EVERY render of the scene - after updating every world
   matrix, before the shadow pass - so a part moved this frame (a tween, a snap in applyState, a fade that hides a group)
   is in this frame's shadow.
   ⚠ ONLY ON THE FRAMES THE OLD CODE RE-RENDERED THE MAP ON: `moving` mirrors perf.moving (qualityTick writes it).
   At rest the old code left the map alone and so does this - the walk is not free: MEASURED on the 80-unit build it
   added ~1 ms to every IDLE light-stage frame unthrottled and several ms at a 4x CPU throttle (p29, 2026-09-14), where
   the old code spent nothing. Gated like that, on every moving frame the map holds exactly what the old code's map held.
   A change made AT REST is not the watch's job: the writers that make one ask for the render themselves (markShadowDirty).
   ⚠ `var`, for the same reason as perfGraceUntil: nothing may read a `let`/`const` before its line has run - which is
   also why the gate is a field here and not a read of `perf` (declared far below; a render can precede it). */
var shadowWatch = { n: -1, meshes: [], mats: [], geos: [],
  m: new Float64Array(0), flags: new Uint8Array(0), layers: new Uint32Array(0), ver: new Float64Array(0),
  light: new Float64Array(48), stack: [], vis: [], moving: false };
function watchShadowCasters() {
  if (!renderer.shadowMap.enabled || !MOVE_OPT.shadow || !shadowWatch || !shadowWatch.moving) return;
  if (shadowInputsChanged(shadowWatch)) renderer.shadowMap.needsUpdate = true;
}
/* true when `into[at..at+15]` differed from `elements`; stores them either way */
function storeChanged16(into, at, elements) {
  let changed = false;
  for (let k = 0; k < 16; k++) { const v = elements[k]; if (into[at + k] !== v) { into[at + k] = v; changed = true; } }
  return changed;
}
function shadowInputsChanged(W) {
  let changed = storeChanged16(W.light, 0, sun.matrixWorld.elements);
  if (storeChanged16(W.light, 16, sun.target.matrixWorld.elements)) changed = true;
  if (storeChanged16(W.light, 32, sun.shadow.camera.projectionMatrix.elements)) changed = true;
  // walk every instance's subtree, carrying "visible all the way up" down the stack
  const stack = W.stack, vis = W.vis;
  stack.length = 0; vis.length = 0;
  for (const inst of instances.values()) { stack.push(inst.group); vis.push(true); }
  let j = 0;
  while (stack.length) {
    const o = stack.pop(), shown = vis.pop() && o.visible;
    if (o.isMesh) {
      if (j >= W.n) {   // more meshes than last time: grow and count it as a change
        const n = Math.max(64, (j + 1) * 2);
        const m = new Float64Array(n * 16); m.set(W.m); W.m = m;
        const flags = new Uint8Array(n); flags.set(W.flags); W.flags = flags;
        const layers = new Uint32Array(n); layers.set(W.layers); W.layers = layers;
        const ver = new Float64Array(n); ver.set(W.ver); W.ver = ver;
        W.n = n; changed = true;
      }
      if (W.meshes[j] !== o) { W.meshes[j] = o; changed = true; }
      if (W.mats[j] !== o.material) { W.mats[j] = o.material; changed = true; }
      if (W.geos[j] !== o.geometry) { W.geos[j] = o.geometry; changed = true; }
      const mat = o.material;
      const version = Array.isArray(mat) ? mat.reduce((s, x) => s + (x ? x.version : 0), 0) : (mat ? mat.version : 0);
      if (W.ver[j] !== version) { W.ver[j] = version; changed = true; }
      const flag = (shown ? 1 : 0) | (o.castShadow ? 2 : 0);
      if (W.flags[j] !== flag) { W.flags[j] = flag; changed = true; }
      // three's shadow pass tests each object's layers against the VIEW camera's (renderObject), which nothing changes
      if (W.layers[j] !== o.layers.mask >>> 0) { W.layers[j] = o.layers.mask >>> 0; changed = true; }
      if (storeChanged16(W.m, j * 16, o.matrixWorld.elements)) changed = true;
      j++;
    }
    const children = o.children;
    for (let k = children.length - 1; k >= 0; k--) { stack.push(children[k]); vis.push(shown); }
  }
  if (W.meshes.length !== j) { W.meshes.length = j; W.mats.length = j; W.geos.length = j; changed = true; }
  return changed;
}

/* ⚠ DECLARED HERE, ABOVE THE REFLECTOR, AND THAT POSITION IS LOAD-BEARING.
   ensureReflector() binds these arrays as uniforms and uses GROUND_MAX as a
   shader define, and it can run during module evaluation via applyQuality.
   A `const` referenced before its declaration is a TDZ crash that takes the
   whole boot down - the `#btn-theme` and `lipUnit` lesson, twice already. */
const GROUND_MAX = 24;          // patches per frame; a 6H board's low parts fit easily
const GROUND_H = 90;            // mm above the stage past which a part contributes nothing
const _gv = new THREE.Vector3();
/* ⚠ THE ARRAYS ARE ALLOCATED HERE, NOT IN ensureGrounding(). The reflector's
   material binds them as uniforms when IT is first built, and there is no
   ordering guarantee between the two - a null uniform array is a silently dead
   shader, not an error. */
const ground = {
  mesh: null, mat: null, boxes: null, rev: -1,
  pos: new Float32Array(GROUND_MAX * 2),   // world x, z
  siz: new Float32Array(GROUND_MAX * 2),   // half-extent x, z (already widened by height)
  str: new Float32Array(GROUND_MAX),
  seen: null,   // what the map was last computed from (groundingInputsChanged); null = compute next frame
};
/* Whether the contact MAP is computed. Deliberately separate from whether the
   black overlay is DRAWN (`QUALITY[...].grounding`, off on every shipping tier):
   the reflection-attenuation experiment needs the points and not the overlay. */
const blankState = { on: false };   // the blank slate (setBlank, below the instances): declared here, ahead of the passes that ask
function contactMapWanted() {
  return stageTheme === 'dark' && !cinema.on && !sceneHold.on && !blankState.on
    && !isWallBuild && !isUnderTableBuild && !IS_PART && !fxDead.grounding
    && typeof assembledBox !== 'undefined' && !assembledBox.isEmpty();
}

// ---- planar floor reflection (dark stage) ----------------------------------
// The dark stage cannot use a shadow: the floor is already near-black, so there is
// no luminance range left to darken, and lifting it costs the retrowave mood. A
// faint blurred reflection grounds the build while keeping the deep navy.
// Refreshed only when the camera or the build moves.
const refl = { rt: null, mesh: null, cam: null, tex: new THREE.Matrix4(), key: '', renderCount: 0 };
/* The reflection's resting opacity. A moving camera sets the uniform to 0 and skips the mirror render
   (see updateReflection), so this is the value it comes back to. */
const REFL_OPACITY = 0.16;
const reflOpacity = () => (STAGE_THEMES[stageTheme] && STAGE_THEMES[stageTheme].refl) ?? REFL_OPACITY;   // the night stage asks for less
function reflectionWanted() {
  if (fxDead.reflection || !QUALITY[quality].reflect) return false;
  if (IS_PART) return false; // no floor to reflect in on the preview's clean float
  if (sceneHold.on) return false;   // the Done room's desk is baked: no mirror plane over it
  if (blankState.on) return false;   // nothing on the surface to mirror
  // Both hanging mounts are excluded for the same reason: there is no floor
  // beneath the build to reflect in. A wall build hangs on a backdrop, and an
  // under-table build hangs BELOW its slab — a mirror plane at the build's
  // underside would just be floating in mid-air.
  if (isWallBuild || isUnderTableBuild) return false;
  // The outro fades the room to night in BOTH themes, so the finale is grounded
  // even for someone working on the light stage.
  if (cinema.on) return true;
  return stageTheme !== 'light';
}
function ensureReflector() {
  if (refl.mesh) return refl.mesh;
  const S = 512;                                   // low res IS most of the blur
  refl.rt = new THREE.WebGLRenderTarget(S, S);
  refl.rt.texture.minFilter = THREE.LinearFilter;
  refl.rt.texture.magFilter = THREE.LinearFilter;
  refl.cam = new THREE.PerspectiveCamera();
  /* ⚠⚠ uContact IS AN EXPERIMENT AND DEFAULTS TO OFF (0).
     The reasoning behind it: on the dark stage the only thing with any luminance
     RANGE is this reflection - it is worth up to +47 levels where the build
     stands, while a black overlay measured under 5. So a contact cue has a
     chance if it modulates the reflection instead of painting darkness.
     ⚠ IT IS NOT A PHYSICAL CORRECTION AND MUST NOT BE DESCRIBED AS ONE. A real
     reflection runs right up to the contact point; suppressing it near contact
     is an ARTISTIC grounding device that may read as convincing or may read as a
     dark halo round the feet. The picture decides, and until it has, this is 0.
     ⚠ Deliberately narrow: it scales the existing alpha and touches nothing
     else, so the reflected feet stay recognisable rather than being cut away. */
  const mat = new THREE.ShaderMaterial({
    uniforms: { tRefl: { value: refl.rt.texture }, textureMatrix: { value: refl.tex },
                uOpacity: { value: reflOpacity() }, uBlur: { value: 1.2 },
                uContact: { value: 0 },
                uPos: { value: ground.pos }, uSiz: { value: ground.siz },
                uStr: { value: ground.str }, uCount: { value: 0 } },
    defines: { GROUND_MAX },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vProj; varying vec2 vUv; varying vec2 vXZ;
      void main(){ vUv = uv; vProj = textureMatrix * vec4( position, 1.0 );
        vXZ = ( modelMatrix * vec4( position, 1.0 ) ).xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `
      uniform sampler2D tRefl; uniform float uOpacity, uBlur, uContact;
      uniform vec2 uPos[ GROUND_MAX ]; uniform vec2 uSiz[ GROUND_MAX ];
      uniform float uStr[ GROUND_MAX ]; uniform int uCount;
      varying vec4 vProj; varying vec2 vUv; varying vec2 vXZ;
      void main(){
        vec2 uv = vProj.xy / vProj.w;
        float d = distance( vUv, vec2( 0.5 ) );
        float r = uBlur * ( 0.0015 + d * 0.014 );
        vec3 c = texture2D( tRefl, uv ).rgb * 0.28;
        c += texture2D( tRefl, uv + vec2( r, 0.0 ) ).rgb * 0.18;
        c += texture2D( tRefl, uv - vec2( r, 0.0 ) ).rgb * 0.18;
        c += texture2D( tRefl, uv + vec2( 0.0, r ) ).rgb * 0.18;
        c += texture2D( tRefl, uv - vec2( 0.0, r ) ).rgb * 0.18;
        float a = uOpacity * smoothstep( 0.5, 0.05, d );
        if ( uContact > 0.0 ) {
          float open = 1.0;
          for ( int i = 0; i < GROUND_MAX; i++ ) {
            if ( i >= uCount ) break;
            float rr = length( ( vXZ - uPos[ i ] ) / uSiz[ i ] );
            float k = 1.0 - smoothstep( 0.0, 1.0, rr );
            open *= 1.0 - uStr[ i ] * k * k;
          }
          a *= mix( 1.0, open, clamp( uContact, 0.0, 1.0 ) );
        }
        gl_FragColor = vec4( c, a );
      }`,
    transparent: true, depthWrite: false,
  });
  // ⚠ Geometry stays in its native XY (+Z normal) and the OBJECT is rotated — the
  // reflection maths reads the normal out of the object's rotation, so baking
  // rotateX into the vertices would mirror the scene about the wrong plane.
  refl.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  refl.mesh.rotation.x = -Math.PI / 2;
  refl.mesh.renderOrder = 1;
  refl.mesh.raycast = () => {};      // never a tap-to-identify target
  refl.mesh.visible = false;
  scene.add(refl.mesh);
  return refl.mesh;
}
function applyReflectionQuality() {
  const on = reflectionWanted();
  if (!on) { if (refl.mesh) refl.mesh.visible = false; return; }
  ensureReflector();
  refl.mesh.visible = true;
  fitReflector();
  /* a draw, in the same task, of every part: not while the first frame waits for its programs (THE FIRST FRAME WAITS, below). That
     frame draws the mirror itself: its key has not been seen yet */
  if (!(firstDraw && firstDraw.held)) updateReflection(true);
}
function fitReflector() {
  if (!refl.mesh || typeof assembledBox === 'undefined' || assembledBox.isEmpty()) return;
  const size = new THREE.Vector3(), c = new THREE.Vector3();
  assembledBox.getSize(size); assembledBox.getCenter(c);
  const s = Math.max(size.x, size.z) * 4.0;
  refl.mesh.scale.set(s, s, 1);
  refl.mesh.position.set(c.x, assembledBox.min.y + 0.08, c.z);
  refl.mesh.updateMatrixWorld(true);
}
const _rRw = new THREE.Vector3(), _rCw = new THREE.Vector3(), _rN = new THREE.Vector3(),
      _rRot = new THREE.Matrix4(), _rView = new THREE.Vector3(), _rLook = new THREE.Vector3(),
      _rTgt = new THREE.Vector3();
function updateReflection(force = false, moving = false) {
  if (!refl.mesh || !refl.mesh.visible) return;
  /* ⚠ WHILE THE CAMERA MOVES THE MIRROR IS NOT RENDERED AND THE FLOOR SHOWS NO REFLECTION (Joey and
     Astra, 2026-09-14). The mirror render draws the whole build a second time on every moving frame -
     on an 80-unit build a third of the 3,812 draw calls a High frame made - and a floor reflection is
     not what anyone is watching mid-orbit. It is hidden, not frozen: a mirror image rendered for the
     last still view would slide against the floor as the camera turns. The render loop passes `moving`
     (motionLite); a forced call, from a tier change, always renders. */
  const u = refl.mesh.material.uniforms;
  if (moving && !force) { u.uOpacity.value = 0; refl.key = ''; return; }
  // the resting opacity: the theme's own where it has one (the night stage), else the constant. `typeof` because
  // test/quality-guard.test.mjs runs this function from the source text with only the constant in scope.
  const resting = typeof reflOpacity === 'function' ? reflOpacity() : REFL_OPACITY;
  if (u.uOpacity.value !== resting) { u.uOpacity.value = resting; force = true; }
  const key = camera.position.toArray().concat(controls.target.toArray(), refl.mesh.position.toArray())
    .map(v => v.toFixed(1)).join();
  if (!force && key === refl.key) return;
  refl.key = key;
  _rRw.setFromMatrixPosition(refl.mesh.matrixWorld);
  _rCw.setFromMatrixPosition(camera.matrixWorld);
  _rRot.extractRotation(refl.mesh.matrixWorld);
  _rN.set(0, 0, 1).applyMatrix4(_rRot);
  _rView.subVectors(_rRw, _rCw);
  if (_rView.dot(_rN) > 0) return;                 // camera is below the floor
  _rView.reflect(_rN).negate().add(_rRw);
  _rRot.extractRotation(camera.matrixWorld);
  _rLook.set(0, 0, -1).applyMatrix4(_rRot).add(_rCw);
  _rTgt.subVectors(_rRw, _rLook).reflect(_rN).negate().add(_rRw);
  // ⚠ must be a RIGID transform (reflect position, reflect up, lookAt the reflected
  // target). Building it from a determinant -1 reflection matrix flips winding
  // order and culls every front face.
  const vc = refl.cam;
  vc.position.copy(_rView);
  vc.up.set(0, 1, 0).applyMatrix4(_rRot).reflect(_rN);
  vc.lookAt(_rTgt);
  vc.near = camera.near; vc.far = camera.far;
  vc.updateMatrixWorld();
  vc.projectionMatrix.copy(camera.projectionMatrix);
  refl.tex.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  refl.tex.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse).multiply(refl.mesh.matrixWorld);
  // Reflect the PRODUCT only — grid, dim callouts and measure markers bounced back
  // at the viewer read as clutter, not as depth.
  const hidden = [];
  const hide = o => { if (o.visible) { o.visible = false; hidden.push(o); } };
  hide(refl.mesh); hide(grid);
  scene.traverse(o => { if ((o.isLine || o.isLineSegments || o.isSprite || o.userData.ghost) && o.visible) hide(o); });
  const prevBg = scene.background;
  scene.background = null;
  renderer.setRenderTarget(refl.rt);
  renderer.clear();
  renderer.render(scene, vc);
  renderer.setRenderTarget(null);
  refl.renderCount++;   // the settle benchmark's "the mirror came back" reading (settle-bench.js)
  scene.background = prevBg;
  for (const o of hidden) o.visible = true;
}

// ---- ambient occlusion -----------------------------------------------------
// Hand-rolled half-res SSAO. No EffectComposer: the beauty pass never goes through
// a render target — AO is rendered into its own buffer and laid over the finished
// frame as a fullscreen quad, so the normal render path is untouched.
// Measured cost: ~0.19 ms/frame steady (one bilinear quad); after a settle, a
// ~16-frame accumulation burst at ~1 ms/frame (jittered depth+normals + SSAO
// + half-res bilateral), then EXACTLY zero work until something moves.
//
// ⚠ The scene is REAL MILLIMETRES. AO_RADIUS is in mm (~18mm reads the case seams
// and drawer gaps); a tutorial's 0.5 "units" is a sub-pixel no-op here.
// ⚠ Do NOT composite with MultiplyBlending. Measured: MultiplyBlending and
// NoBlending produced byte-identical frames (the blend mode was ignored and the
// quad simply REPLACED the frame). Black-with-alpha has no such ambiguity.
const AO_N = 24, AO_ACCUM = 16, AO_RADIUS = 18, AO_STRENGTH = 1.15, AO_DEPTH_TOL = 12;
// AO engages only after this much CONTINUOUS quiet (2026-08-24, Joey's
// flicker report): playStep's phase boundaries leave 1-2 tween-free frames
// (the next phase's tweens are scheduled in a microtask after the frame that
// finished the last one), and a single quiet frame used to render AND
// composite pass 1 - a one-frame dark blink between animations (measured on
// the step-7 playback: three flash-frame pairs per step, p99 darkening 37
// luma levels). 300ms also outlasts the ~160ms settle that restores
// pixelRatio, so the burst no longer starts once only to be thrown away by
// the resize.
const AO_ENGAGE_MS = 300;
const ao = { rtN: null, rtAO: null, normalMat: null, aoMat: null, compMat: null,
             quad: null, qScene: null, qCam: null, key: '', busy: false,
             // settle accumulation (2026-08-23): passes = how many jittered
             // SSAO passes the buffer currently averages for THIS camera;
             // accumMax = 16 with a float-renderable target, 1 without (the
             // running mean needs more than 8 bits or late passes quantize
             // away); rev = scene revision, bumped by mountManifest - the
             // old `instances.size + cur` key survived a regenerate that
             // replaced every part, and a stale buffer accumulated 16 passes
             // of confidence in geometry that no longer exists.
             // quietAt = when the current quiet spell began (-1 = not quiet;
             // -Infinity = seeded by a force pass so scripted captures never
             // wait out AO_ENGAGE_MS)
             passes: 0, accumMax: 1, groups: null, rev: 0, rtBlur: null, blurMat: null, quietAt: -1,
             // the wall / under-table slab ride the AO pass, so the cases cast
             // a contact shadow onto what they are mounted to (2026-08-23).
             // The TABLE never does - a floor disc occludes itself into a grey
             // wash at grazing angles. The site's frame capture turns this off
             // for its plain pass (the core's shading must match across mounts).
             backdrops: true, passCount: 0 };
// ⚠ `!tweens.size` is load-bearing, not an optimisation. The AO buffer is
// regenerated off a key built from the CAMERA — but a step animation moves the
// PARTS while the camera sits still, so the key never changes, the stale buffer
// keeps compositing, and the occlusion stays painted where the part used to be.
// That showed up on a real device as a shadow floating behind every moving piece
// (Joey 2026-08-10, worst on the light stage). Parts in motion get no AO at all;
// it comes back on settle, which also drops the cost during the busiest frames.
// !IS_PART: the AO composite is a blurred black-alpha quad — on the preview's
// TRANSPARENT background its half-res bleed draws a dark halo just outside the
// part's silhouette, over the embedding page's panel (2026-08-19 design
// review). And the idle turntable would invalidate it every frame anyway.
/* ⚠ !tweens.size is a LIVE-PERFORMANCE choice (AO skipped while anything
   animates) - and therefore the exact mechanism of the filmed-clip flicker:
   engine-tweened footage ships AO-less frames, then AO pops in at rest. The
   film rig needs AO HELD ON through tweens for consistent frames, so the
   window flag below exists for capture harnesses only. It costs production
   nothing (undefined stays falsy) and replaces the old git-archive-and-patch
   ritual (NEXT-SESSION 2026-08-30) now that this repo owns its own filming. */
function aoWanted() { return QUALITY[quality].ao && !cinema.on && !fxDead.ao && (!tweens.size || window.__FILM_AO_DURING_TWEENS) && !IS_PART; }
/* Every accumulation pass gets its OWN full 24-point golden-angle spiral -
   the shipped kernel's angular quality (max azimuth gap ~20 deg) - rotated by
   an equally-spaced g/groups turn and radius-interleaved by (g+0.5)/groups,
   so the 16-hand union is 384 DISTINCT azimuths and radii. Two designs were
   REJECTED by review before this one (2026-08-23):
   - jittering ONE kernel by golden-RATIO rotations: the kernel's own step is
     0.381966 turns and the golden-ratio conjugate is its negative mod 1, so
     16 passes collapse to ~39 distinct azimuths;
   - stride-dealing one 384-point spiral into 16 hands: 16*goldenAngle is
     ~1/9 turn, so each HAND was nine tight clusters (azimuth gaps 1.1-39
     deg) - and pass 0 is what every MOTION frame and the byte fallback use,
     so single-pass quality had silently regressed below the shipped kernel.
   The g/groups offsets are RATIONAL, the kernel step irrational - no
   resonance, no collisions. */
/* Sub-texel jitter per accumulation pass (in half-res texel units): the
   passes render the SCENE grid shifted by fractions of a texel, so the
   accumulated buffer is grid-SUPERSAMPLED - occlusion terminators (the
   shadow boundary under a drawer lip) come out anti-aliased instead of
   quantized to half-res stairs. Pass 0 is unjittered, so a single-pass
   frame (motion, the byte fallback) is exactly the old picture. */
const AO_JITTER = (() => {
  const j = [new THREE.Vector2(0, 0)];
  for (let i = 1; i < 16; i++) j.push(new THREE.Vector2(((i % 4) - 1.5) / 4, ((i >> 2) - 1.5) / 4));
  return j;
})();
const _aoProj = new THREE.Matrix4(), _aoProjInv = new THREE.Matrix4();

function aoKernelGroups(n, groups) {
  return Array.from({ length: groups }, (_, g) => {
    const k = [];
    for (let i = 0; i < n; i++) {
      const t = (i + (g + 0.5) / groups) / n;             // radius interleave across hands
      const a = (i * 0.381966 + g / groups) * 6.2831853;  // full spiral + equal-spaced hand rotation
      const r = Math.sqrt(t), z = Math.sqrt(Math.max(0, 1 - r * r));
      k.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z)
        .multiplyScalar(0.3 + 0.7 * (t ** 2)));           // cluster near the origin
    }
    return k;
  });
}
/* A complete RGBA16F framebuffer proves renderability, not that the
   constant-alpha running-mean blend behaves. Verify the arithmetic once, on
   the device: write 0.8, blend 0.0 at blendAlpha 0.25, expect 0.6. On any
   failure (bad blend, unreadable float framebuffer) accumulation is turned
   OFF - single-pass AO with the new noise and bilateral chain is the shipped
   fallback, never a silently-shimmering half-working mean. */
function aoBlendProbe() {
  let rt = null, mat = null, quad = null;
  const prevAuto = renderer.autoClear;
  try {
    const gl = renderer.getContext();
    rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    mat = new THREE.ShaderMaterial({
      uniforms: { uV: { value: 0.8 } },
      vertexShader: `void main(){ gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,
      fragmentShader: `uniform float uV; void main(){ gl_FragColor = vec4( vec3( uV ), 1.0 ); }`,
      depthTest: false, depthWrite: false,
    });
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const sc = new THREE.Scene(); sc.add(quad);
    const cam = new THREE.Camera();
    renderer.setRenderTarget(rt);
    mat.blending = THREE.NoBlending;
    renderer.render(sc, cam);
    mat.uniforms.uV.value = 0.0;
    mat.blending = THREE.CustomBlending;
    mat.blendEquation = THREE.AddEquation;
    mat.blendSrc = THREE.ConstantAlphaFactor;
    mat.blendDst = THREE.OneMinusConstantAlphaFactor;
    mat.blendAlpha = 0.25;
    renderer.autoClear = false;
    renderer.render(sc, cam);
    // read one pixel back in whatever float format the device offers
    const fmt = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT);
    const type = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE);
    let r = NaN;
    if (fmt === gl.RGBA && type === gl.FLOAT) {
      const b = new Float32Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, b); r = b[0];
    } else if (fmt === gl.RGBA && type === gl.HALF_FLOAT) {
      const b = new Uint16Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, b);
      const h = b[0], sgn = h >> 15 ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff;
      r = e === 0 ? sgn * f * 2 ** -24 : sgn * (1 + f / 1024) * 2 ** (e - 15);
    }
    renderer.setRenderTarget(null);
    const pass = Math.abs(r - 0.6) < 0.02;
    if (!pass) { console.warn('[gen2] AO accumulation probe failed (read ' + r + ') — single-pass AO only'); track('error:fx-ao-accum'); }
    return pass;
  } catch (e) {
    console.warn('[gen2] AO accumulation probe threw — single-pass AO only', e);
    track('error:fx-ao-accum');
    return false;
  } finally {
    // ⚠ unconditional: a throw between autoClear=false and its inline restore
    // used to leave the MAIN renderer never clearing again (frame trails),
    // with the exception swallowed here so guardFx never saw it (post-work
    // review blocker). State first, disposals after.
    renderer.autoClear = prevAuto;
    renderer.setRenderTarget(null);
    if (rt) rt.dispose();
    if (mat) mat.dispose();
    if (quad) quad.geometry.dispose();
  }
}

/* THE CRACK (2026-10-26, Joey of the final scene: a cover's seam "dashed", the label inserts' lips beaded). Two parts
   that butt leave a hairline gap the colour pass draws, multisampled, as a faint even line; the AO's depth has one sample
   a texel and holds the gap only where it crosses a texel's centre, and each of those texels, deep in the gap, comes out
   fully occluded: a row of dark beads along the seam that crawls as the camera moves. MEASURED: they go with the AO off
   and stay with the seam bevel square, the plate finish Smooth, the shadows off; full-resolution AO only shrinks them,
   four passes a frame change nothing (they are not noise). So a texel deeper than both of its neighbours across, on
   either axis, by AO_CRACK_MM is a crack under a texel and takes no occlusion of its own. Only in a moving frame's single
   pass: at rest the settle's jittered passes average the gap properly, and the resting look is as it was. */
const AO_CRACK_MM = 1.5;
const aoCrack = { on: true };   // the debug hook's aoCrack.set(false) draws the cracks occluded again, for comparison
function ensureAO() {
  if (ao.rtN) return;
  const w = Math.max(2, Math.floor(canvas.width * 0.5)), h = Math.max(2, Math.floor(canvas.height * 0.5));
  ao.rtN = new THREE.WebGLRenderTarget(w, h);
  ao.rtN.depthTexture = new THREE.DepthTexture(w, h);
  ao.rtN.depthTexture.type = THREE.UnsignedIntType;
  /* ⚠ THE JITTERED PASSES GET THEIR OWN TARGET, so rtN always holds an UNSHIFTED depth (2026-09-21, Joey: "the AO shadow
     around the handle seems to flicker"). The see-into's AO weighting compares a translucent part's own depth (pass A,
     unjittered) against this depth with an EXACT compare (sceneDepth in createSeeInto; a tolerance left a band, 2a4e14c).
     With every settle pass rendering rtN at its own +-0.375-texel shift, that compare flipped across the whole face from
     frame to frame: full and reduced occlusion alternating around the handle for the length of every AO burst (filmed,
     results/p70). Pass 0 - every motion frame, and the first of a burst - and the final centred re-render still write rtN;
     passes 1..15 write rtNJ. The SSAO and the bilateral read whichever the pass wrote, so the AO image is unchanged. */
  ao.rtNJ = new THREE.WebGLRenderTarget(w, h);
  ao.rtNJ.depthTexture = new THREE.DepthTexture(w, h);
  ao.rtNJ.depthTexture.type = THREE.UnsignedIntType;
  // The accumulation target must be float-renderable: a running mean in 8 bits
  // quantizes late passes to nothing. EXT_color_buffer_float guarantees
  // RGBA16F renderability (and 16F blending); the completeness probe below
  // catches a driver that advertises the extension and lies - the failure
  // mode is not a throw guardFx could see, it is an incomplete framebuffer
  // that silently renders nothing and composites a full-screen black overlay.
  ao.accumMax = 1;
  if (renderer.extensions.has('EXT_color_buffer_float')) {
    ao.rtAO = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    const gl = renderer.getContext();
    renderer.setRenderTarget(ao.rtAO);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    renderer.setRenderTarget(null);
    if (ok && aoBlendProbe()) ao.accumMax = AO_ACCUM;
    else { ao.rtAO.dispose(); ao.rtAO = null; }
  }
  // fullscreen-quad targets never use depth - the default depthBuffer:true
  // silently costs ~3.5 MB each at dpr 2 (post-work review)
  if (!ao.rtAO) ao.rtAO = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  ao.rtBlur = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });   // denoised copy (8 bits is plenty for display)
  ao.groups = aoKernelGroups(AO_N, AO_ACCUM);
  ao.normalMat = new THREE.MeshNormalMaterial();     // view-space normals in RGB
  ao.aoMat = new THREE.ShaderMaterial({
    defines: { N: AO_N },
    uniforms: {
      tNormal: { value: ao.rtN.texture }, tDepth: { value: ao.rtN.depthTexture },
      uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() },
      uKernel: { value: ao.groups[0] },
      uRadius: { value: AO_RADIUS }, uBias: { value: 0.6 },
      uRes: { value: new THREE.Vector2(w, h) },
      uNoiseOff: { value: new THREE.Vector2(0, 0) }, uJitter: { value: 0 },
      uCrack: { value: 0 },   // THE CRACK: mm, 0 off
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,
    fragmentShader: `
      uniform sampler2D tNormal; uniform sampler2D tDepth;
      uniform mat4 uProj, uProjInv; uniform vec3 uKernel[N];
      uniform float uRadius, uBias, uJitter, uCrack; uniform vec2 uRes, uNoiseOff;
      varying vec2 vUv;
      vec3 viewPos( vec2 uv ){
        float d = texture2D( tDepth, uv ).x;
        vec4 c = uProjInv * vec4( uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0 );
        return c.xyz / c.w;
      }
      void main(){
        float d = texture2D( tDepth, vUv ).x;
        if ( d >= 1.0 ) { gl_FragColor = vec4( 1.0 ); return; }   // background: no AO
        vec3 p = viewPos( vUv );
        // THE CRACK (main.js): deeper than both neighbours across, on either axis - a gap under a texel, no occlusion of its own
        if ( uCrack > 0.0 ) {
          vec2 tx = 1.0 / uRes;
          float zl = viewPos( vUv - vec2( tx.x, 0.0 ) ).z, zr = viewPos( vUv + vec2( tx.x, 0.0 ) ).z;
          float zd = viewPos( vUv - vec2( 0.0, tx.y ) ).z, zu = viewPos( vUv + vec2( 0.0, tx.y ) ).z;
          if ( ( min( zl, zr ) - p.z > uCrack ) || ( min( zd, zu ) - p.z > uCrack ) ) { gl_FragColor = vec4( 1.0 ); return; }
        }
        vec3 n = normalize( texture2D( tNormal, vUv ).xyz * 2.0 - 1.0 );
        // Interleaved gradient noise (Jimenez) over PIXEL coords - even error
        // distribution where the old white-noise hash clumped into speckle.
        // uNoiseOff scrolls the domain per accumulation pass; uJitter adds an
        // unrelated phase (plastic number, NOT the golden ratio - see
        // aoKernelGroups for the resonance this avoids).
        vec2 px = gl_FragCoord.xy + uNoiseOff;
        float ign = fract( 52.9829189 * fract( dot( px, vec2( 0.06711056, 0.00583715 ) ) ) );
        float ang = ( ign + uJitter ) * 6.2831853;
        // branchless orthonormal basis (Duff et al.) - the old tangent
        // projection normalized a near-zero vector when the rotation vector
        // grazed the normal, and ONE NaN pixel in ONE pass poisons the
        // accumulated mean permanently
        float sn = n.z >= 0.0 ? 1.0 : -1.0;
        float ka = -1.0 / ( sn + n.z );
        float kb = n.x * n.y * ka;
        vec3 b1 = vec3( 1.0 + sn * n.x * n.x * ka, sn * kb, -sn * n.x );
        vec3 b2 = vec3( kb, sn + n.y * n.y * ka, -n.y );
        vec3 t = cos( ang ) * b1 + sin( ang ) * b2;
        mat3 tbn = mat3( t, cross( n, t ), n );
        float occ = 0.0;
        for ( int i = 0; i < N; i++ ){
          vec3 sp = p + tbn * uKernel[i] * uRadius;
          vec4 o = uProj * vec4( sp, 1.0 );
          o.xy = ( o.xy / o.w ) * 0.5 + 0.5;
          float sz = viewPos( o.xy ).z;
          float range = smoothstep( 0.0, 1.0, uRadius / max( 0.0001, abs( p.z - sz ) ) );
          occ += ( sz >= sp.z + uBias ? 1.0 : 0.0 ) * range;
        }
        gl_FragColor = vec4( vec3( clamp( 1.0 - occ / float( N ), 0.0, 1.0 ) ), 1.0 );
      }`,
    depthTest: false, depthWrite: false,
  });
  /* Bilateral denoise, HALF-RES, run inside updateAO only when a pass just
     rendered: 3x3 taps, spatial gaussian x linear falloff of |view-Z
     difference|. At half-res every output pixel IS a texel centre, so the
     spatial weights are compile-time constants (1 / .4111 / .169) - the
     full-res version of this ran at ~37% of a whole beauty pass (~1.6 ms,
     measured by timer query) and the design review named this exact split as
     the fallback. View-Z is the scalar near/far reconstruction, never a
     matrix multiply. */
  ao.blurMat = new THREE.ShaderMaterial({
    uniforms: { tAO: { value: ao.rtAO.texture }, tCDepth: { value: ao.rtN.depthTexture },
                uRes: { value: new THREE.Vector2(w, h) },
                uDepthTol: { value: AO_DEPTH_TOL }, uNear: { value: 1 }, uFar: { value: 8000 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,
    fragmentShader: `
      uniform sampler2D tAO; uniform sampler2D tCDepth;
      uniform vec2 uRes; uniform float uDepthTol, uNear, uFar;
      varying vec2 vUv;
      float viewDist( float d ){ return ( uNear * uFar ) / ( uFar - d * ( uFar - uNear ) ); }
      void main(){
        float dc = texture2D( tCDepth, vUv ).x;
        if ( dc >= 1.0 ) { gl_FragColor = vec4( 1.0 ); return; }
        float zc = viewDist( dc );
        float a = 0.0, wsum = 0.0;
        for ( int j = -1; j <= 1; j++ )
        for ( int i = -1; i <= 1; i++ ){
          vec2 uv = vUv + vec2( float( i ), float( j ) ) / uRes;
          float ws = ( i == 0 && j == 0 ) ? 1.0 : ( ( i == 0 || j == 0 ) ? 0.4111 : 0.169 );
          float dz = abs( viewDist( texture2D( tCDepth, uv ).x ) - zc );
          // the 0.12 floor: with HARD rejection every texel is purely one
          // surface and a diagonal silhouette ramps in exactly one texel,
          // which zooms into visible half-res stairs. A few percent of
          // cross-edge weight widens the boundary blend to ~2 texels, which
          // the composite's bilinear then smooths continuously - the last
          // trace of the old bleed, kept deliberately and this small.
          float w = ws * ( 0.12 + 0.88 * max( 0.0, 1.0 - dz / uDepthTol ) );
          a += texture2D( tAO, uv ).r * w;
          wsum += w;
        }
        gl_FragColor = vec4( vec3( wsum > 0.0 ? a / wsum : 1.0 ), 1.0 );
      }`,
    depthTest: false, depthWrite: false,
  });
  /* The composite is ONE bilinear fetch. All edge-awareness lives at half-res
     (the SSAO pass and the bilateral denoise both reject across depth), so
     every rtBlur texel belongs purely to its own surface and plain bilinear
     interpolation ramps between surfaces over exactly one texel - continuous,
     so no stair-steps. Two shapes were tried and REJECTED here first: a
     full-res 3x3 bilateral (correct but ~1.6 ms at dpr 2 - 9x the budget) and
     a 4-tap depth-referenced upsample (cheap but its per-pixel nearest-depth
     reference FLIPS at half-res texel boundaries, drawing stair-steps along
     occlusion silhouettes that the MSAA beauty edge makes obvious). Background
     texels hold AO=1 so alpha fades to 0 within a texel of the silhouette -
     no outward halo beyond a sub-pixel feather.
     ⚠ Output is BLACK with alpha, never MultiplyBlending - measured earlier:
     Multiply was ignored on this quad and REPLACED the frame. */
  /* THE LENS'S WEIGHT (2026-10-24, THE LENS): the overlay is the pinhole camera's, so under a lens it would lay SHARP
     contact shadows over what the lens blurs (a prop in front, the plant behind). It fades instead with the circle of
     confusion, read from the AO pass's own depth: whole up to 1.5 px, gone by 5, so the build in focus keeps its creases
     and contacts. uLensAO: on, 1 / focus, and px per unit of |1/focus - 1/depth|; uLensNF the camera's near and far.
     ⚠ see-into patches this shader by its uniform line and its output line (see-into.js patchAO): both stay verbatim,
     the weight is applied to `a` between them. */
  ao.compMat = new THREE.ShaderMaterial({
    uniforms: { tAO: { value: ao.rtBlur.texture }, uStrength: { value: AO_STRENGTH },
      tLensDepth: { value: ao.rtN.depthTexture }, uLensAO: { value: new THREE.Vector3(0, 0, 0) }, uLensNF: { value: new THREE.Vector2(1, 1000) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`,
    fragmentShader: `
      uniform sampler2D tLensDepth; uniform vec3 uLensAO; uniform vec2 uLensNF;
      uniform sampler2D tAO; uniform float uStrength; varying vec2 vUv;
      float lensAOWeight() {
        if ( uLensAO.x < 0.5 ) return 1.0;
        float z = texture2D( tLensDepth, vUv ).x;
        float d = ( uLensNF.x * uLensNF.y ) / ( uLensNF.y - z * ( uLensNF.y - uLensNF.x ) );
        return 1.0 - smoothstep( 1.5, 5.0, uLensAO.z * abs( uLensAO.y - 1.0 / d ) );
      }
      void main(){
        float a = texture2D( tAO, vUv ).r;
        a = mix( 1.0, a, lensAOWeight() );
        gl_FragColor = vec4( 0.0, 0.0, 0.0, clamp( ( 1.0 - a ) * uStrength, 0.0, 1.0 ) );
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  });
  ao.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ao.aoMat);
  ao.quad.frustumCulled = false;
  ao.qScene = new THREE.Scene(); ao.qScene.add(ao.quad);
  ao.qCam = new THREE.Camera();
}
function aoResize() {
  const w = Math.max(2, Math.floor(canvas.width * 0.5)), h = Math.max(2, Math.floor(canvas.height * 0.5));
  if (ao.rtN.width === w && ao.rtN.height === h) return;
  ao.rtN.setSize(w, h);
  ao.rtN.depthTexture.image.width = w; ao.rtN.depthTexture.image.height = h;
  ao.rtNJ.setSize(w, h);
  ao.rtNJ.depthTexture.image.width = w; ao.rtNJ.depthTexture.image.height = h;
  ao.rtAO.setSize(w, h);
  ao.rtBlur.setSize(w, h);
  ao.aoMat.uniforms.uRes.value.set(w, h);
  ao.blurMat.uniforms.uRes.value.set(w, h);
  ao.key = '';                       // force a regen at the new resolution
  ao.passes = 0;                     // and a fresh accumulation
}
// Regenerated only when the view or the build moved — the whole point of a
// mostly-static viewer.
// ⚠ The AO buffer is only valid for the EXACT camera it was rendered from, so
// the freshness test compares the full world + projection matrices — not a
// rounded position string. A slow glide (an eased tween tailing off, orbit
// damping) or a projection-only change (fov settling, setViewOffset's pan, an
// aspect change) moves the picture while a rounded position stays put; the
// overlay then sits offset from the geometry it is meant to shade, which reads
// as a ghosted second copy of the build.
// ⚠ Float64, NOT Float32 (2026-08-22): Matrix4.elements are doubles, and a
// Float32 copy rounds them, so `_aoCam[i] !== m[i]` was TRUE for any camera
// that was not at a round number - aoCamMoved() reported a moved camera on
// every frame and compositeAO() never drew. Measured: 9 of 32 elements
// mismatched under Float32, 0 under Float64. The high tier's AO had been
// silently invisible in production since the guard landed (d6a5ab5).
const _aoCam = new Float64Array(32);
function aoCamMoved() {
  const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
  for (let i = 0; i < 16; i++) if (_aoCam[i] !== m[i] || _aoCam[16 + i] !== p[i]) return true;
  return false;
}
function aoCamStore() {
  const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
  for (let i = 0; i < 16; i++) { _aoCam[i] = m[i]; _aoCam[16 + i] = p[i]; }
}
function updateAO(force = false) {
  // Coming back from a blocked spell (an animation, the outro) the camera may be
  // exactly where it was, so nothing would look changed and we'd composite the
  // buffer from BEFORE the parts moved. Force one regeneration on resume.
  if (!aoWanted()) { ao.blocked = true; ao.quietAt = -1; return; }
  // the engage delay (see AO_ENGAGE_MS). ⚠ ao.passes is zeroed while waiting:
  // the buffer still holds the PRE-motion image, and if the step's camera
  // returns to the exact stored pose, compositeAO's only other guards
  // (aoCamMoved + passes) would happily lay that stale shading over the
  // moved parts for the whole waiting window.
  if (force) ao.quietAt = -Infinity;
  else {
    const nowQ = performance.now();
    if (ao.quietAt === -1) ao.quietAt = nowQ;
    if (nowQ - ao.quietAt < AO_ENGAGE_MS) { ao.blocked = true; ao.passes = 0; return; }
  }
  if (ao.blocked) { ao.blocked = false; force = true; }
  ensureAO(); aoResize();
  camera.updateMatrixWorld();
  const key = instances.size + '|' + cur + '|' + ao.rev;   // scene identity; the camera is matrix-compared
  const changed = force || key !== ao.key || aoCamMoved();
  // converged and nothing moved: free. Not yet converged: one more jittered
  // pass per frame, averaged into the buffer - the burst after a settle costs
  // one SSAO quad per frame for ~AO_ACCUM frames, exactly when the camera is
  // idle. Motion keeps today's behaviour (a fresh single pass every frame).
  if (!changed && ao.passes >= ao.accumMax) return;
  ao.busy = true;
  const hidden = [], prevBg = scene.background, prevOv = scene.overrideMaterial;
  const prevAuto = renderer.autoClear;
  try {
    if (changed) ao.passes = 0;
    // Every pass renders its OWN depth+normals, at that pass's sub-texel
    // jitter - the projection is shifted by a fraction of a half-res texel
    // (TAA-style, elements 8/9), and the SSAO pass reconstructs with the SAME
    // shifted pair, so each pass is self-consistent and the accumulated mean
    // is a supersampled image on the base grid. The camera's own matrices are
    // restored immediately: aoCamMoved() compares the REAL projection.
    const off = AO_JITTER[ao.passes % AO_ACCUM];
    const rtD = off.x || off.y ? ao.rtNJ : ao.rtN;   // see ensureAO: rtN keeps an unshifted depth for the see-into
    ao.aoMat.uniforms.tNormal.value = rtD.texture; ao.aoMat.uniforms.tDepth.value = rtD.depthTexture;
    ao.blurMat.uniforms.tCDepth.value = rtD.depthTexture;
    _aoProj.copy(camera.projectionMatrix);
    _aoProj.elements[8] += off.x * 2 / ao.rtN.width;
    _aoProj.elements[9] += off.y * 2 / ao.rtN.height;
    _aoProjInv.copy(_aoProj).invert();
    {
      // depth + view-space normals of the PARTS (+ the mounting backdrop when
      // ao.backdrops, for the contact shadow) — never the table: a floor disc
      // occludes itself into a grey wash and it isn't what anyone is inspecting
      scene.traverse(o => {
        if ((o === table || o === grid || (!ao.backdrops && (o === wall || o === surface)) || o.userData.ghost ||
             o.isLine || o.isLineSegments || o.isSprite || o === refl.mesh) && o.visible) {
          o.visible = false; hidden.push(o);
        }
      });
      scene.background = null; scene.overrideMaterial = ao.normalMat;
      const savedProj = camera.projectionMatrix, savedInv = camera.projectionMatrixInverse;
      camera.projectionMatrix = _aoProj; camera.projectionMatrixInverse = _aoProjInv;
      try {
        renderer.setRenderTarget(rtD);
        renderer.clear();
        renderer.render(scene, camera);
      } finally {
        camera.projectionMatrix = savedProj; camera.projectionMatrixInverse = savedInv;
      }
      scene.overrideMaterial = prevOv; scene.background = prevBg;
      while (hidden.length) hidden.pop().visible = true;
      ao.blurMat.uniforms.uNear.value = camera.near;
      ao.blurMat.uniforms.uFar.value = camera.far;
    }
    // one SSAO pass: pass 0 overwrites, later passes blend into the running
    // mean via the blend constant (out = src/(n+1) + dst*n/(n+1)).
    // ⚠ autoClear must be off for the blended passes - renderer.render()
    // clears the BOUND target first, which silently resets the mean every
    // frame and leaves accumulation looking exactly like a single pass
    // (design review). Each pass gets its own stratified kernel group, a
    // scrolled noise domain and an unrelated phase.
    const u = ao.aoMat.uniforms;
    u.uKernel.value = ao.groups[ao.passes % AO_ACCUM];
    u.uNoiseOff.value.set(5.588238 * ao.passes, 5.588238 * ao.passes);
    u.uJitter.value = (ao.passes * 0.754877666) % 1;
    u.uProj.value.copy(_aoProj);
    u.uProjInv.value.copy(_aoProjInv);
    u.uCrack.value = changed && aoCrack.on ? AO_CRACK_MM : 0;   // THE CRACK: a moving frame's single pass only
    if (ao.passes === 0) {
      ao.aoMat.blending = THREE.NoBlending;
    } else {
      ao.aoMat.blending = THREE.CustomBlending;
      ao.aoMat.blendEquation = THREE.AddEquation;
      ao.aoMat.blendSrc = THREE.ConstantAlphaFactor;
      ao.aoMat.blendDst = THREE.OneMinusConstantAlphaFactor;
      ao.aoMat.blendAlpha = 1 / (ao.passes + 1);
    }
    ao.quad.material = ao.aoMat;
    renderer.setRenderTarget(ao.rtAO);
    renderer.autoClear = false;
    renderer.render(ao.qScene, ao.qCam);
    // denoise the running mean into rtBlur (full overwrite, half-res, cheap) -
    // the composite reads only this, so its per-frame cost stays one quad
    ao.quad.material = ao.blurMat;
    renderer.setRenderTarget(ao.rtBlur);
    renderer.render(ao.qScene, ao.qCam);
    // commit identity only after the passes actually rendered
    ao.passes++;
    ao.passCount++;   // monotonic, never reset: the settle benchmark's pass counter (settle-bench.js)
    if (changed) { ao.key = key; aoCamStore(); }
    // The RESTING image must not depend on which jitter happened to come
    // last: the bilateral classifies the accumulated mean against rtN, which
    // holds the LAST pass's +-0.375-texel-shifted depth. On the final pass,
    // re-render depth+normals CENTRED and re-blur - deterministic
    // classification for the frame that then sits on screen for seconds
    // (post-work review: order-dependence at depth edges).
    if (ao.passes === ao.accumMax && ao.accumMax > 1) {
      scene.traverse(o => {
        if ((o === table || o === grid || (!ao.backdrops && (o === wall || o === surface)) || o.userData.ghost ||
             o.isLine || o.isLineSegments || o.isSprite || o === refl.mesh) && o.visible) {
          o.visible = false; hidden.push(o);
        }
      });
      scene.background = null; scene.overrideMaterial = ao.normalMat;
      renderer.setRenderTarget(ao.rtN);
      renderer.autoClear = prevAuto;
      renderer.clear();
      renderer.render(scene, camera);
      scene.overrideMaterial = prevOv; scene.background = prevBg;
      while (hidden.length) hidden.pop().visible = true;
      ao.blurMat.uniforms.tCDepth.value = ao.rtN.depthTexture;   // the centred re-render is what the bilateral reads now
      ao.quad.material = ao.blurMat;
      renderer.setRenderTarget(ao.rtBlur);
      renderer.autoClear = false;
      renderer.render(ao.qScene, ao.qCam);
    }
  } finally {
    // a throw mid-normals-pass must not strand hidden parts, a null background
    // or an override material - guardFx only resets the render target
    renderer.autoClear = prevAuto;
    renderer.setRenderTarget(null);
    scene.overrideMaterial = prevOv;
    scene.background = prevBg;
    while (hidden.length) hidden.pop().visible = true;
    ao.busy = false;
  }
}
// Per-feature kill switch: an optional render effect must never be able to take
// the render loop with it. First throw disables that effect for the session and
// reports it once (error:fx-* so a driver-specific failure is actually visible in
// the telemetry rather than being an invisible "it looked wrong on my phone").
const fxDead = {};
// ⚠ RETURNS THE CALLEE'S VALUE. accumFrame() reports whether it drew the canvas
// itself, and a disabled or thrown effect must report `undefined` - falsy - so
// the caller falls back to the plain render rather than showing nothing.
function guardFx(name, fn) {
  if (fxDead[name]) return;
  try { return fn(); }
  catch (e) {
    fxDead[name] = true;
    if (name === 'ao') { ao.busy = false; scene.overrideMaterial = null; }
    if (name === 'reflection' && refl.mesh) refl.mesh.visible = false;
    renderer.setRenderTarget(null);
    console.warn(`[gen2] ${name} disabled after a render error —`, e);
    track('error:fx-' + name);
  }
}
/* Ambient occlusion waits while the CAMERA moves (see motionLite): the render loop calls this instead
   of updateAO and skips the composite. Its per-frame pass redraws the whole build for depth and
   normals - on an 80-unit build a third of a High frame's draw calls.
   ⚠ `blocked` forces one regeneration on return, because the buffer holds another view.
   ⚠ quietAt -Infinity when nothing is tweening: AO_ENGAGE_MS exists for the one-frame gaps between a
   step's phases, and a camera that has just stopped has already been still for SETTLE_MS - so it
   engages on the frame the debounce ends. A tween still running keeps the normal delay (-1). */
function holdAOForMotion() {
  ao.blocked = true;
  ao.quietAt = tweens.size ? -1 : -Infinity;
}
function compositeAO() {
  if (!aoWanted() || !ao.rtAO || ao.busy || fxDead.ao || !ao.passes) return;
  /* under a lens the overlay fades with the circle of confusion (THE LENS'S WEIGHT, at the material): the depth is the one
     the bilateral blur reads this frame, the AO pass's own for this camera */
  /* ⚠ THE APERTURE OF THE MEAN ON SCREEN, not the lens's: the spiral grows from the centre, so n samples of N are the
     same lens stopped down to sqrt((n - 1) / (N - 1)) of it, and a plain frame (any tier that does not accumulate, or
     the warm-up's hand-back) has no blur at all; the overlay fades as the blur it would sit over grows */
  /* ⚠ accWanted(), not the tier's flag: acc.n is the last burst's count, and it stays put while the accumulator is not
     wanted (a tween, the settle after one), when the frame on screen is the plain one, sharp, and its AO is whole
     (Sol 01a17057) */
  const lu = ao.compMat.uniforms;
  const shown = lens && accWanted() && acc.ok && acc.n > ACC_WARMUP ? Math.sqrt((Math.min(acc.n, lens.samples) - 1) / (lens.samples - 1)) : 0;
  if (shown > 0) {
    lu.tLensDepth.value = ao.blurMat.uniforms.tCDepth.value || ao.rtN.depthTexture;
    lu.uLensAO.value.set(1, 1 / lens.focus, shown * lens.aperture * canvas.clientHeight / Math.tan(camera.fov * Math.PI / 360));
    lu.uLensNF.value.set(camera.near, camera.far);
  } else lu.uLensAO.value.x = 0;
  // safety net: never lay the overlay over a frame drawn from a different camera
  // than the buffer was rendered from. Losing AO for one frame is invisible; a
  // mismatched overlay is a ghost of the build sitting beside the build.
  if (aoCamMoved()) return;
  ao.quad.material = ao.compMat;
  // ⚠ autoClear defaults TRUE — without this the quad WIPES the frame it is
  // meant to shade, and you capture the bare AO buffer on an empty canvas.
  const prev = renderer.autoClear;
  renderer.autoClear = false;
  renderer.render(ao.qScene, ao.qCam);
  renderer.autoClear = prev;
}

/* ==========================================================================
   VERY HIGH - accumulated settle rendering
   ==========================================================================
   The tier's whole idea is the one this viewer has been built on since the AO
   burst landed: it is STATIC almost all the time, so render cheap while moving
   and spend the budget the instant everything settles. AO already spends there.
   Very High spends there on THE FRAME ITSELF.

   Once nothing has moved, ACC_SAMPLES further frames are rendered into a linear
   HDR target and averaged. Each sample jitters two things:

     (a) THE KEY LIGHT'S POSITION, over an equal-area disk about its axis. The
         average of many hard shadows from a disk of directions IS the shadow of
         a disk-shaped source - so the penumbra widens with the distance from
         the occluder to what it lands on, which is the thing a constant-width
         blur (VSM, a blurred shadow map) can never do. Sharp under a foot, soft
         under a drawer 100 mm up. That contact hardening IS the tier.
     (b) THE PROJECTION, by a sub-pixel offset. It rides along for free and
         cleans what MSAA cannot: specular aliasing and the shadow-map edge.

   ⚠ IT IS A DISTANT DISK, NOT A SOFTBOX. Jittering a DirectionalLight's
   direction integrates a distant uniformly-radiating disk emitter. That the
   diffuse shading changes too is not a bug - it is the rest of the same
   integral - but it will not reproduce the travelling highlight of a finite
   rectangular source near the part. The PMREM environment and the fill light
   are NOT jittered, so this is a deliberately hybrid studio model.

   ⚠⚠ WHY NOT copyFramebufferToTexture FROM THE CANVAS. The first design
   accumulated real canvas frames, so every sample would have been tone-mapped
   and encoded by three exactly as `high` does and parity would have been free.
   Rejected on review (2026-09-09): in WebGL2, copyTexSubImage2D from a
   MULTISAMPLED read framebuffer - which is what `antialias: true` gives the
   default framebuffer - is not a portable resolve path and may raise
   INVALID_OPERATION. It would also have made the accumulation input 8-bit and
   POST-tone-map. At a penumbra pixel that computes
       vis * T(ambient + direct) + (1 - vis) * T(ambient)
   where the honest answer is
       T(ambient + vis * direct),
   and Neutral is nonlinear, so mixed lit/shadow pixels come out too dark.
   So the scene renders into an OWNED multisampled HDR target, is averaged in
   LINEAR, and the mean reaches the screen through an ordinary three material -
   which means three's own tone mapping and output encoding run, rather than a
   private clone of NeutralToneMapping that could drift from `high`.

   ⚠ AO IS COMPOSITED ONCE, AFTER THE RESOLVE, AT THE NOMINAL PROJECTION - and
   never into the samples. Compositing one unjittered AO buffer into every
   jittered sample would slide the occlusion against the geometry it darkens,
   which is exactly the drawer gaps, dovetails and feet the product needs crisp.
   It is also cheaper this way. The loop order already does it: blit, then
   compositeAO - the same order in which `high` renders then composites.       */
const ACC_SAMPLES = 24;
/* Half-angle of the emitter disc, in degrees. 6 is a large studio source, not
   the sun (the real sun is 0.27), and that is the point: this is a product
   still and the reference is a softbox two feet away. ⚠ Wider is not free - a
   wide penumbra eventually needs more than ACC_SAMPLES to stop banding into
   separate shadows, which is what the "ghost shadows" failure looks like. */
/* ⚠ `let`, and it is a TUNING KNOB with no measurement behind it yet - 6 looked
   right on the 185 starter and that is the whole provenance. Exposed on the debug
   hook so a softness ladder can be rendered without editing the file. */
let ACC_SUN_HALF_DEG = 6;
/* ⚠⚠ HOW THE BURST AVOIDS ANNOUNCING ITSELF, AND WHY THERE IS NO MSAA ON THE
   SCENE TARGET. The first version gave rtScene `samples: 4` so that sample 0
   looked like the multisampled canvas frame it replaced. MEASURED: an MSAA
   RGBA16F colour buffer plus its multisampled depth is four times the memory,
   and at a 3840x2160 drawing buffer that is ~400 MB of render targets for a
   tier that is supposed to be the SAFE one. Ten times what the whole AO chain
   costs.
   So there is no MSAA, and the pop is solved for free instead: for the first
   ACC_WARMUP frames of a burst the accumulator still takes its samples but does
   NOT put the mean on screen - it reports "I did not draw" and the loop renders
   the ordinary multisampled canvas frame, exactly what was on screen a moment
   earlier while the camera moved. By the time the mean is shown it already
   averages ACC_WARMUP+1 jittered samples, which resolves edges at least as well
   as 4x MSAA and, unlike MSAA, resolves SHADING too. The handover is a small
   improvement rather than a jump. Cost: one extra scene render on each of those
   frames, about 2 ms each on the machine this was built on. */
const ACC_WARMUP = 6;
/* THE LENS (the Done scene's bokeh, 2026-10-24; js/lens.js). `null`, or { focus, aperture, samples } in millimetres and
   samples: while set, every accumulated sample also moves the camera across an aperture of that RADIUS and shears the
   projection so the plane `focus` away (camera-space depth) stays put, and the mean is a thin lens's depth of field,
   with real occlusion because every sample is a real render. It wants more samples than the 24 a soft shadow needs: a
   disc of confusion 20 px across, sampled 24 times, shows its samples as separate copies on a high-contrast edge.
   ⚠ The lens's spiral grows from the centre (lensDisk), so a part-way mean is the same lens stopped down: the blur
   OPENS as a still frame settles, it never shows ghost copies on the way.
   ⚠ The AO overlay is drawn from the pinhole camera after the mean, so under a lens it fades with the circle of
   confusion (THE LENS'S WEIGHT, at ao.compMat): kept on the build in focus, gone where the lens blurs, never a sharp
   contact shadow under a blurred prop. Very High only, and only while still, like everything the accumulator does. */
let lens = null;
const LENS_TURN = 2.4;   // radians: the lens's spiral turned against the light's, so their offsets do not line up
function setLens(l) {
  const next = l && l.aperture > 0 && l.focus > 0
    ? { focus: +l.focus, aperture: +l.aperture, samples: Math.max(ACC_SAMPLES, Math.round(+l.samples || ACC_SAMPLES)) }
    : null;
  const same = (a, b) => (!a && !b) || (!!a && !!b && a.focus === b.focus && a.aperture === b.aperture && a.samples === b.samples);
  if (same(next, lens)) return;
  lens = next;
  invalidateFrame();   // a new lens is a new picture: the mean starts over
}
/* the samples a burst runs to: the lens's while one is set, the soft shadow's otherwise */
const accTotal = () => (lens ? lens.samples : ACC_SAMPLES);
/* ⚠⚠ CAN A BACK COVER BE SEEN AT ALL THIS FRAME? (Astra 2026-09-17: "skip the behind-cover rendering when no eligible
   cover can contribute to the displayed image ... uncertain cases should render normally".) A back cover clips onto the
   BACK of a faceplate, facing into its drawer, so in the finished build with that drawer shut it is enclosed by the
   drawer, the plate and the case. The answer here is therefore about ASSEMBLY STATE, never about the camera - which is
   what makes it right for the floor reflection too: a second camera in the same frame cannot un-hide an enclosed part,
   and a frustum test would have answered "in view" on exactly the whole-build frames that show no cover.
   It returns TRUE (render) for everything it cannot rule out: any tween, a focus/isolation fade, the in-progress
   preview's translucent covers, any page but the finished build, and any cover or drawer not exactly at its resting
   pose. ⚠ It reads no camera and no bounds ON PURPOSE - keep it that way, or the reflection needs its own answer. */
function seeIntoCoversVisible() {
  /* ⚠ A SUPPORTED COMPONENT IS NOT ENCLOSED BY ANYTHING. The rule below reasons about back covers shut inside
     drawers; a faceplate grip faces the room on the front of the build, so whenever one is wearing translucent
     filament and its plate is on screen's page at all, the passes run. Astra 2026-09-17: "The closed-drawer skip
     won't hide these surfaces, so report their actual cost rather than relying on the cover benchmark." */
  /* ...but a filament-driven BACK COVER is enclosed exactly like the reference one, so it alone leaves the rule below to decide */
  if ([...seeIntoDriven].some(k => k.split(':')[0] !== 'BackCover')) {
    for (const inst of instances.values()) {
      const t = typeByNode[inst.cfg.node];
      if (inst.group && inst.group.visible && t !== 'BackCover' && SEE_INTO_TYPES.has(t)) return true;
    }
  }
  if (tweens.size) return true;                                   // anything moving: the enclosure may be opening
  if (fpFocus.id || dFocus.carrier) return true;                  // isolation fades the room / pulls a drawer open
  if (manifest.incomplete) return true;                           // planned covers render translucent
  const page = PAGES[cur];
  if (!page || page.cover || page.outro) return true;
  if (cur !== manifest.steps.length) return true;                 // mid-assembly: parts sit on benches, cases are missing
  /* ⚠ ONE CAMERA CLAUSE, AND IT IS SOUND FOR THE MIRROR TOO: inside the build nothing is enclosed - a camera within a
     case sees the cover directly (p62 measured the whole frame). The floor reflection's camera is the main one mirrored
     through the floor, and the build stands ON the floor, so whenever the real camera is outside this box the mirrored
     one is further outside it. `assembledBox` is the build's own envelope, kept by computeBounds. */
  if (assembledBox && !assembledBox.isEmpty() && assembledBox.containsPoint(camera.position)) return true;
  const atRest = (inst) => !inst.staged && inst.group.position.distanceToSquared(basePos(inst, false)) < 1e-6
    && (!inst.group.children[0] || inst.group.children[0].position.lengthSq() < 1e-6);
  for (const inst of instances.values()) {
    if (!/^BackCover/.test(inst.cfg.node) || !inst.group || !inst.group.visible) continue;   // a hidden cover draws nothing
    if (!atRest(inst)) return true;                               // its own removal ritual is running or stranded
    const carrier = inst.cfg.rides ? instances.get(inst.cfg.rides) : null;
    if (!carrier || !atRest(carrier)) return true;                // the drawer it rides is open (a peek, a deep pull, a cinema glide)
  }
  return false;
}
if (!ENTRY.isPart) seeInto = createSeeInto({
  /* the preset's constants drive the filament-driven components too (they keep their own colour through `own`); 'frosted'
     is the one every grip/face measurement and Joey's live check ran on */
  THREE, renderer, scene, camera, presetKey: SEE_INTO_COVERS || 'frosted',
  lattice: parseSeeIntoLattice(location.search),   // the buried lattice (2026-09-21), on by default since 2026-10-26; ?silattice=off for comparison
  /* A FILAMENT-DRIVEN part's see-through (Joey 2026-09-21: "maybe overall for the polymaker translucent if it could be slightly
     more see-through", and "when the texture build plate is selected it's not nearly as transparent as the real thing").
     The preset's 0.20 stays the reference cover's accepted look; a picked translucent filament now shows 0.40 of what is
     behind it, and 0.52 when its VISIBLE FRONT printed on the textured (Powder) sheet - the face-down Essential and Chevron
     families - where the grain otherwise reads as extra frost. ARTISTIC values from Joey's look, not measured optics. */
  ownSee: () => (PLATE_FAMILIES.has(currentFaceplateStyle()?.key) && plateFinishFor('Faceplate') === 'powder') ? SEE_OWN_TEXTURED : SEE_OWN,
  // every back cover (only behind the switch), one part per instance (hidden meshes draw nothing in the passes)
  parts: () => {
    const out = [];
    for (const inst of instances.values()) {
      if (!inst.group) continue;
      if (SEE_INTO_COVERS && /^BackCover/.test(inst.cfg.node)) {                    // the reference piece: the whole part is translucent
        const meshes = [];
        inst.group.traverse((o) => { if (o.isMesh) meshes.push(o); });
        out.push({ partId: inst.cfg.id, meshes });
        continue;
      }
      /* A supported component is a ZONE of a bigger part, so only its own primitives go in - the plate body and face
         beside it stay opaque and must keep occluding, which is exactly what leaving them out of pass A does. */
      const siType = typeByNode[inst.cfg.node];
      if (seeIntoDriven.size && SEE_INTO_TYPES.has(siType)) {
        const meshes = [];
        inst.group.traverse((o) => {
          if (o.isMesh && seeIntoDriven.has(zoneKey(siType, o.userData.zone || ''))) meshes.push(o);
        });
        if (meshes.length) out.push({ partId: inst.cfg.id + ':zone', meshes });
      }
    }
    return out;
  },
  // Very High only: the tier that spends its budget once the camera stops (Astra's control 2)
  /* ⚠ NOTHING TRANSLUCENT, NOTHING RUNS: without the cover switch and without a driven component there is no part for the
     passes to draw, and seeIntoCoversVisible() still says yes on every moving frame - a whole-scene render for nothing. */
  wanted: () => (!!SEE_INTO_COVERS || seeIntoDriven.size > 0)
    && !!QUALITY[quality].accum && !cinema.on && !renderer.getContext().isContextLost(),
  sceneKey: () => instances.size + '|' + cur + '|' + ao.rev + '|' + accRev + '|' + quality + '|' + stageTheme,
  /* ⚠ ON by default since local integration, `?siskip=off` to disable for diagnosis: the rule below is a STATE rule, not
     a proof of invisibility (a shut drawer's cover still shows through the gap it fills), and Astra accepted that measured
     residual. Without it every behind-cover pass runs, which is what failed the moving-cost limit. */
  coversVisible: parseSeeIntoSkip(location.search) ? seeIntoCoversVisible : null,
  // the scene depth the AO pass already renders, so the AO weighting can tell a visible cover from a hidden one
  sceneDepth: () => (ao.rtN ? ao.rtN.depthTexture : null),
  // the passes swap cover materials and layers; the shadow-caster watch must not read those as moved casters (see-into.js)
  pauseShadowWatch: (on) => { if (on) { shadowWatch.pausedMoving = shadowWatch.moving; shadowWatch.moving = false; } else shadowWatch.moving = shadowWatch.pausedMoving; },
});
const acc = {
  rtScene: null,    // owned MSAA linear-HDR target - one sample renders here
  rtAcc: null,      // single-sample HalfFloat running mean, in LINEAR light
  quad: null, qScene: null, qCam: null,
  accMat: null,     // rtScene -> rtAcc, running mean via the blend constant
  outMat: null,     // rtAcc -> canvas; an ordinary material, so three tone-maps it
  n: 0, key: '', blocked: true, ok: false, probed: false,
  jitter: true,     // debug: off makes sample 0 the exact `high` frame
  sunHome: new THREE.Vector3(), disk: null,
  // monotonic, never reset: samples rendered, and samples rendered with the settle detail on (settle-bench.js)
  sampleCount: 0, detailCount: 0,
  // the lens (THE LENS): its spiral, and the burst's check on itself (accumFrame): the worst NDC error of a point on the
  // plane in focus, and the farthest the camera really moved
  lensDisk: null, lensError: 0, lensSpread: 0,
  /* the light's order under a lens (lens.js lightStride): the stride, the light point accSetSun last took, and the burst's
     sums for the correlation of the lens's radius with the light's (n, x, y, xy, xx, yy; x and y the squared radii) */
  lightStride: 1, lightAt: 0, lightSums: [0, 0, 0, 0, 0, 0],
  // the rest overlays (addAccOverlay): sample 0's depth, unjittered, kept while the mean holds; the canvas frames drawn with them
  rtDepth: null, depthMat: null, depthReady: false, overlayDraws: 0,
};
/* THE REST OVERLAYS (the Done scene's steam; Joey 2026-10-26: "is there any way after the user stop moving the camera and it
   switches over to the detailed render view that it doesn't freeze the coffee steam, maybe it becomes like a post-processing
   overlay or something?"). An overlay is { objects, shown() }: things that move on their own while the camera rests. On
   Very High they are left out of every sample, so the mean holds only what is still, and drawn fresh over the blitted mean
   on each canvas frame, depth-tested against sample 0's depth (the pinhole, unjittered), so the mug and the build still
   hide them. A caller ticking one asks drawNextFrame(): a blit, a depth quad and the overlay, never a new sample. Not under
   a lens: the overlay would be sharp over a blurred picture, so there it stays in the samples, as before. */
const accOverlays = new Set();
function addAccOverlay(o) { accOverlays.add(o); ensureAccDepth(); accRev++; }   // the mean starts over without it
function removeAccOverlay(o) { if (accOverlays.delete(o)) accRev++; }
function accOverlayLive() { return accOverlays.size > 0 && !lens && accWanted() && (!acc.probed || acc.ok); }
function hideOverlays() {
  const was = [];
  for (const o of accOverlays) for (const m of o.objects) { was.push([m, m.visible]); m.visible = false; }
  return was;
}
/* THE GLASS IS A REST OVERLAY TOO (2026-11-28). A settled sample is drawn into a LINEAR target and the mean is tone-mapped
   afterwards, so a see-through part is blended over what is behind it in linear light; an ordinary frame tone-maps and
   encodes the pane in its material and the canvas blends THAT, on the screen's curve. Over a dark part the linear blend is
   far lighter: the glass board went milky on the guide's dark stage the moment the picture settled (found on the live
   planner 2026-11-27, with the glass pane and without it; Joey: "Yes, fix it"). No value the pane could write into the
   target reproduces the screen's blend for every background (tried and refused: Terra 01a222a6, it darkened the pane over
   bright parts), so the pane is not in the samples at all: it is left out like the steam and drawn over the blitted mean
   by the same material an ordinary frame uses, depth-tested against sample 0. That is the ordinary frame's blend, exactly.
   ⚠ It is LIT, where the steam is not: it is drawn by rendering the SCENE with the camera on GLASS_LAYER, which the pane
   and every light are on, so three finds the lights and the environment (renderer.render(mesh) would find neither). The
   shadow maps are the last sample's; they are not drawn again.
   ⚠ Its edge is the canvas's own anti-aliasing against an unjittered depth, not the mean's. And it is blended after the
   mean and in the overlays' order, not depth-sorted against the steam as an ordinary frame sorts them (Terra 01a222b0);
   the two do not overlap in the Done room as it is laid out. Under a lens the overlays are
   off (accOverlayLive) and the pane stays in the samples, as before. */
const GLASS_LAYER = 3;   // 1 is the selection mask's (SEL_LAYER), see-into.js has its own
const glassRest = { objects: [], lit: true, shown: () => glassRest.objects.length > 0 };
function glassRestRefresh() {
  const list = glassRest.objects; list.length = 0;
  scene.traverse((o) => {
    if (o.isLight) o.layers.enable(GLASS_LAYER);
    else if (o.isMesh && o.material && o.material.userData && o.material.userData.glassPane) { o.layers.enable(GLASS_LAYER); list.push(o); }
  });
  if (list.length && !accOverlays.has(glassRest)) addAccOverlay(glassRest);
  else if (!list.length && accOverlays.has(glassRest)) removeAccOverlay(glassRest);
}
function drawLitOverlay() {
  const prevBg = scene.background, prevMask = camera.layers.mask, prevShadow = renderer.shadowMap.autoUpdate;
  try {
    scene.background = null; camera.layers.set(GLASS_LAYER); renderer.shadowMap.autoUpdate = false;
    renderer.render(scene, camera);
  } finally {
    scene.background = prevBg; camera.layers.mask = prevMask; renderer.shadowMap.autoUpdate = prevShadow;
  }
}
/* ⚠ Float64Array, NOT Float32. Matrix4.elements are doubles; a Float32 copy
   rounds, and the comparison then reports a moved camera on EVERY frame. That
   exact mistake silently disabled the AO composite in production for two weeks
   (see the AO section) and this is the same compare. */
const _accCam = new Float64Array(32);
const _accClear = new THREE.Color();
const _lensHome = new THREE.Vector3();   // the camera's place while a lens sample moves it (accumFrame)
const _lensProbe = new THREE.Vector3(), _lensA = new THREE.Vector3(), _lensB = new THREE.Vector3();   // the burst's focus check
function accCamMoved() {
  const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
  for (let i = 0; i < 16; i++) if (_accCam[i] !== m[i] || _accCam[16 + i] !== p[i]) return true;
  return false;
}
function accCamStore() {
  const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
  for (let i = 0; i < 16; i++) { _accCam[i] = m[i]; _accCam[16 + i] = p[i]; }
}
/* Anything that changes the picture WITHOUT moving the camera, the step, the
   instance count or ao.rev has to say so, or the held mean is a FROZEN VIEWER -
   a far worse failure than stale AO, which is only wrong shading over correct
   geometry. `accVerify()` on the debug hook is what turns "did I miss a call
   site" into something testable rather than something hoped. */
/* ⚠ `var`, and the counter lives OUTSIDE `acc`. applyStageTheme runs during
   module evaluation - before `const acc` has initialised - and `typeof` does
   NOT protect a const in its TDZ (the `#btn-theme` lesson, twice). A hoisted
   var is callable from the first line of the file. */
var accRev = 0;
function invalidateFrame() { accRev++; }
/* ONE FRAME, NOTHING ELSE CHANGED (the Done scene's steam, 2026-10-25): a caller that animates at its own rate asks for
   exactly the next frame. invalidateFrame() says the picture changed: Very High's mean starts over, and the idle gate
   draws every frame for IDLE_SETTLE_MS after it, so a wisp that called it 24 times a second held a still High shot at
   the display's rate (120 frames a second on a 120 Hz screen, measured; 5 with the mug hidden). Not for Very High: a
   held mean is blitted, not drawn again, so a change there must invalidate. */
function drawNextFrame() { idle.force = true; }
/* Equal-area disk, deterministic, index 0 at the CENTRE.
   ⚠ NOT random. Sixteen random directions read as sixteen ghost shadows rather
   than one soft one. A golden-angle spiral at r = sqrt(i/(n-1)) covers the disc
   evenly and every PREFIX of it is roughly even too, so a burst interrupted
   part-way still looks like a soft shadow rather than a smear.
   ⚠ Index 0 is the centre so a ONE-sample accumulation is the `high` light
   position exactly - which is what the parity test compares against. */
function accDisk(n) {
  const out = [new THREE.Vector2(0, 0)];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 1; i < n; i++) {
    const r = Math.sqrt(i / (n - 1)), a = i * g;
    out.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  return out;
}
function accWanted() {
  /* ⚠ `!acc.probed || acc.ok`, NOT `acc.ok`. The probe only runs inside
     ensureAcc(), which only runs from accumFrame(), which only runs when this
     returns true - so gating on an `ok` that starts false is a deadlock the
     tier never escapes, and it looks exactly like a tier that does nothing. */
  return !!QUALITY[quality].accum && (!acc.probed || acc.ok) && !fxDead.accum
    && !cinema.on && !IS_PART
    && !tweens.size && !perf.moving
    && fpEnv.k === fpEnv.target;   // the room fade is a per-frame lerp, not a tween
}
function ensureAcc() {
  if (acc.rtScene) return;
  /* The same evidence AO accumulation runs on: a complete float framebuffer
     proves renderability, not that the constant-alpha running mean behaves.
     Reuse the AO probe rather than writing a second one - it IS the identical
     blend. On failure the tier degrades to a plain `high` frame for the
     session; never a silently half-working mean. */
  if (!acc.probed) { acc.probed = true; acc.ok = aoBlendProbe(); }
  if (!acc.ok) return;
  const w = Math.max(1, renderer.domElement.width), h = Math.max(1, renderer.domElement.height);
  // depthBuffer is real here, unlike the AO quads: a scene render needs one.
  // No MSAA - see ACC_WARMUP for what replaces it and why.
  acc.rtScene = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false,
    depthTexture: new THREE.DepthTexture(w, h),   // read once a burst, by the rest overlays' depth copy
  });
  acc.rtAcc = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false,
  });
  /* LINEAR, stated. The mean is light, not a picture: three must not decode it
     as sRGB when the output material samples it. */
  acc.rtScene.texture.colorSpace = THREE.LinearSRGBColorSpace;
  acc.rtAcc.texture.colorSpace = THREE.LinearSRGBColorSpace;
  acc.accMat = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: acc.rtScene.texture } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D( tSrc, vUv ); }',
    depthTest: false, depthWrite: false,
  });
  /* AN ORDINARY MATERIAL ON PURPOSE. MeshBasicMaterial compiles three's own
     <tonemapping_fragment> and <colorspace_fragment>, so the mean reaches the
     canvas through the exact path a `high` frame takes - there is no second
     copy of NeutralToneMapping to drift.

     ⚠⚠ AND IT COMPOSITES, IT DOES NOT REPLACE - because THE STAGE COLOUR IS
     NOT TONE MAPPED AND MUST NOT BECOME SO. A `scene.background` Color is a
     glClearColor: three writes it straight into the canvas in the output colour
     space and the tone mapping chunk, which only runs on drawn geometry, never
     touches it. Rendering into a linear target instead put that same colour
     through the blit's tone mapping and the light stage came out EIGHT LEVELS
     darker - #eef0f3 (238,240,243) landing at (230,232,235). Caught by the
     parity test, which is the entire reason it exists.
     So the accumulator owns only the LIT SCENE: samples render over a
     transparent clear, and the stage colour is laid down here by the renderer's
     own clear, exactly as three lays it down for `high`. The blend is
     premultiplied because that is what an MSAA resolve over a transparent clear
     produces at a silhouette. ⚠ Tone mapping a premultiplied edge texel is
     very slightly wrong; it is sub-pixel and it buys exact stage colour. */
  acc.outMat = new THREE.MeshBasicMaterial({
    map: acc.rtAcc.texture, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  acc.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), acc.accMat);
  acc.quad.frustumCulled = false;
  acc.qScene = new THREE.Scene(); acc.qScene.add(acc.quad);
  acc.qCam = new THREE.Camera();
  acc.disk = accDisk(ACC_SAMPLES);
  acc.sunHome.copy(sun.position);
  if (accOverlays.size) ensureAccDepth();
}
/* The rest overlays' depth (THE REST OVERLAYS), made only once there is one: sample 0's depth in a target with the smallest
   colour attachment three allows (a 4K drawing buffer's depth is ~33 MB, not paid by a page with no overlay), and the quad
   that writes it into a depth buffer. Compiled here, both of its variants (into rtDepth, and onto the canvas, which three
   compiles apart: a render target's colour space is not the canvas's), so its first use is never a cut's frame (the relief
   e2e's "the cut compiled nothing": 46 -> 48 without it). From ensureAcc, or from addAccOverlay once the accumulator is up. */
function ensureAccDepth() {
  if (acc.rtDepth || !acc.rtScene) return;
  const w = acc.rtScene.width, h = acc.rtScene.height;
  acc.rtDepth = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: true, stencilBuffer: false,
    depthTexture: new THREE.DepthTexture(w, h),
  });
  acc.depthMat = new THREE.ShaderMaterial({
    uniforms: { tDepth: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tDepth; varying vec2 vUv; void main() { gl_FragDepth = texture2D(tDepth, vUv).x; gl_FragColor = vec4(0.0); }',
    depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true, colorWrite: false,
  });
  const prevRT = renderer.getRenderTarget(), prevMat = acc.quad.material;
  acc.quad.material = acc.depthMat;
  renderer.setRenderTarget(acc.rtDepth); renderer.compile(acc.qScene, acc.qCam);
  renderer.setRenderTarget(null); renderer.compile(acc.qScene, acc.qCam);
  renderer.setRenderTarget(prevRT);
  acc.quad.material = prevMat;
  acc.depthReady = false;
}
function accResize() {
  if (!acc.rtScene) return;
  const w = Math.max(1, renderer.domElement.width), h = Math.max(1, renderer.domElement.height);
  if (acc.rtScene.width === w && acc.rtScene.height === h) return;
  acc.rtScene.setSize(w, h); acc.rtAcc.setSize(w, h); if (acc.rtDepth) acc.rtDepth.setSize(w, h);
  acc.n = 0; acc.depthReady = false;
}
/* Point the key light at disk sample i and mark its shadow for re-rendering.
   ⚠ THE SHADOW CAMERA IS FITTED TO THE BOUNDING SPHERE, NOT THE BOX, whenever
   this tier is on (see fitShadowCamera). A box fitted for the central direction
   is not valid for a CONE of directions - the margin `high` uses disappears
   when a tall build is seen from 6 degrees off, and a clipped shadow frustum
   drops the shadow entirely on some samples, which averages into a pale band.
   A sphere is rotation-invariant by construction, so one fit covers the disk. */
function accSetSun(i) {
  acc.lightAt = i;   // the light point this sample really takes (the lens's burst check reads it)
  const s = acc.disk[i];
  if (s.x === 0 && s.y === 0) sun.position.copy(acc.sunHome);
  else {
    const axis = new THREE.Vector3().subVectors(acc.sunHome, sun.target.position);
    const d = axis.length();
    const u = new THREE.Vector3(0, 1, 0).cross(axis);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0); else u.normalize();
    const v = new THREE.Vector3().crossVectors(axis, u).normalize();
    const t = Math.tan(ACC_SUN_HALF_DEG * Math.PI / 180) * d;
    sun.position.copy(acc.sunHome).addScaledVector(u, s.x * t).addScaledVector(v, s.y * t);
    // hold the distance constant so the ortho shadow frustum stays centred
    sun.position.sub(sun.target.position).setLength(d).add(sun.target.position);
  }
  sun.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true;
}
/* The sun's HOME is where the samples jitter about and where accSetSun(0) puts it back after each one. ensureAcc copies
   it once, when the accumulator is built, so a scene that re-aims the sun afterwards (the Done room, js/scenes/done.js)
   must re-home it, or Very High lights its shadow from the studio's sun and undoes the aim every sample (Terra 01a16a22). */
function setSunHome() { acc.sunHome.copy(sun.position); acc.blocked = true; }
/**
 * One frame of Very High. Returns true when it has drawn the canvas itself, in
 * which case the caller must NOT render the scene again.
 *
 * Three states:
 *   not wanted   -> false, and the loop renders `high` exactly as before
 *   accumulating -> render one jittered sample, blend it in, blit the mean
 *   converged    -> blit the held mean; ONE fullscreen quad, so a SETTLED Very
 *                   High frame is cheaper than a settled `high` one
 */
function accumFrame() {
  if (!accWanted()) { acc.blocked = true; return false; }
  ensureAcc(); accResize();
  if (!acc.ok || !acc.rtScene) return false;
  camera.updateMatrixWorld();
  const accKey = () => instances.size + '|' + cur + '|' + ao.rev + '|' + accRev + '|' + quality;
  let key = accKey();
  const restart = acc.blocked || key !== acc.key || accCamMoved();
  /* the glass's rest overlay follows the scene: its panes (and the lights) are looked for again on EVERY restart of the
     mean, so a pane whose GLB arrived late, one that left, or one whose material changed is never a stale entry: whatever
     changes the picture restarts the mean, and nothing else can change the list (Terra 01a222b0). Only where a glass
     material has ever been made. Adding or removing the overlay moves accRev, so the key is read again. */
  if (restart && (materials.GlassTop || glassRest.objects.length)) { glassRestRefresh(); key = accKey(); }
  if (restart) {
    acc.blocked = false; acc.n = 0; acc.key = key; accCamStore(); acc.depthReady = false;
    acc.lensError = 0; acc.lensSpread = 0; acc.lightSums.fill(0);
  }
  /* a burst's discs, sized to the samples it runs to (a lens wants more than a soft shadow), rebuilt only between bursts;
     under a lens the light's disc is visited out of step with the lens's (lens.js lightStride), otherwise in order */
  const total = accTotal();
  if (acc.n === 0 && acc.disk.length !== total) acc.disk = accDisk(total);
  if (acc.n === 0 && lens && (!acc.lensDisk || acc.lensDisk.length !== total)) acc.lensDisk = lensDisk(total, LENS_TURN);
  if (acc.n === 0) acc.lightStride = lens ? lightStride(total) : 1;
  /* Only a Color or nothing. A texture or cube background would have to be
     accumulated with the scene rather than cleared, and the outro - the one
     thing here that uses a mesh dome - never accumulates. Anything else falls
     back to the plain frame rather than being rendered wrong. */
  const bg = scene.background;
  if (bg && !bg.isColor) return false;
  const prevAuto = renderer.autoClear;
  if (acc.n < total) {
    const savedProj = camera.projectionMatrix, savedInv = camera.projectionMatrixInverse;
    const jProj = new THREE.Matrix4(), jInv = new THREE.Matrix4();
    const savedClear = renderer.getClearColor(_accClear).clone(), savedAlpha = renderer.getClearAlpha();
    let lensMoved = false, hid = null;
    try {
      accSetSun(acc.jitter ? (acc.n * acc.lightStride) % total : 0);
      // the lit scene only - see the note on outMat
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
      /* ⚠ DERIVED FROM THE COMPOSED PROJECTION EVERY SAMPLE, never mutated in
         place. `camera.setViewOffset` is live in this app - the filament menu
         pans the projection to clear the docked panel - so the jitter has to
         ride whatever offset is current and be dropped cleanly afterwards.
         Elements 8/9 are the perspective form; this camera is always one. */
      jProj.copy(camera.projectionMatrix);
      if (acc.jitter && acc.n > 0) {
        const s = acc.disk[acc.n];
        jProj.elements[8] += s.x / acc.rtScene.width;
        jProj.elements[9] += s.y / acc.rtScene.height;
        /* THE LENS: the camera across its aperture, in its own right/up plane (matrixWorld's first two columns; the camera
           has no parent, so world and local agree), and the projection sheared so the plane in focus stays put. Put
           back in the finally, exactly (a copy, not an inverse move): the next frame compares the matrices bit for bit. */
        if (lens) {
          const [lx, ly] = acc.lensDisk[acc.n];
          const u = lx * lens.aperture, v = ly * lens.aperture, m = camera.matrixWorld.elements;
          const [d8, d9] = lensShear(jProj.elements[0], jProj.elements[5], u, v, lens.focus);
          jProj.elements[8] += d8; jProj.elements[9] += d9;
          _lensHome.copy(camera.position); lensMoved = true;
          /* the burst's check on itself (debug read-outs, the e2e's): an off-axis point ON the plane in focus, projected
             by the pinhole and by this sample, must land in the same place (lensError, NDC), and the camera must really
             have moved (lensSpread, mm, measured from where it went, not from the offset asked for: Sol 01a17057) - a
             shear without its move, or a move without its shear, fails one of them, and no lens at all fails the
             second; and the lens's radius against the light's (lightSums), out of step under a lens */
          _lensProbe.set(m[0] * 37 + m[4] * 21 - m[8] * lens.focus, m[1] * 37 + m[5] * 21 - m[9] * lens.focus, m[2] * 37 + m[6] * 21 - m[10] * lens.focus).add(camera.position);
          _lensA.copy(_lensProbe).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(savedProj);
          camera.position.x += m[0] * u + m[4] * v; camera.position.y += m[1] * u + m[5] * v; camera.position.z += m[2] * u + m[6] * v;
          camera.updateMatrixWorld();
          _lensB.copy(_lensProbe).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(jProj);
          // the anti-aliasing jitter moves EVERY point, the focus plane's too, by -s/size in NDC: what is left is the lens's
          const ex = _lensB.x - _lensA.x + s.x / acc.rtScene.width, ey = _lensB.y - _lensA.y + s.y / acc.rtScene.height;
          acc.lensError = Math.max(acc.lensError, Math.hypot(ex, ey));
          acc.lensSpread = Math.max(acc.lensSpread, camera.position.distanceTo(_lensHome));
          const q = acc.lightSums, lp = acc.disk[acc.lightAt], lr = lx * lx + ly * ly, sr = lp.x * lp.x + lp.y * lp.y;
          q[0]++; q[1] += lr; q[2] += sr; q[3] += lr * sr; q[4] += lr * lr; q[5] += sr * sr;
        }
      }
      jInv.copy(jProj).invert();
      camera.projectionMatrix = jProj; camera.projectionMatrixInverse = jInv;
      /* THE SETTLE-ONLY DETAIL - the one place either is drawn (Joey 2026-09-14: "place it on very
         high for now", and for the layer lines "treated the same way as the powdercoated texture").
         The build plate's powder grain in full: an ordinary frame folds the sub-pixel grain into
         roughness, which reads almost like Smooth. And the visible layer lines (bed-finish.js
         LAYER_LINES), a stripe pattern a single frame could only show as crawling moire. These samples
         (the first at the centre, the rest jittered) average both. Not when the jitter is off:
         unjittered samples would only repeat one aliased pattern, and accVerify('parity') compares
         them against a plain frame. */
      if (acc.jitter) setSettleDetail(bedFinishU, true, renderer.getPixelRatio());
      if (accOverlayLive()) hid = hideOverlays();   // the rest overlays stay out of the mean (THE REST OVERLAYS)
      renderer.autoClear = true;
      renderer.setRenderTarget(acc.rtScene);
      renderer.render(scene, camera);
      if (settleDetailIsOn(bedFinishU)) acc.detailCount++;   // read after the render: the detail really drew (settle-bench.js)
      if (hid && acc.n === 0 && acc.rtDepth) {   // sample 0 is the pinhole, unjittered: its depth is what the overlays test against
        acc.depthMat.uniforms.tDepth.value = acc.rtScene.depthTexture;
        acc.quad.material = acc.depthMat;
        renderer.autoClear = false;
        renderer.setRenderTarget(acc.rtDepth);
        renderer.render(acc.qScene, acc.qCam);
        acc.depthReady = true;
      }
    } finally {
      if (hid) for (const [m, v] of hid) m.visible = v;
      setSettleDetail(bedFinishU, false);   // every frame outside a sample: folded grain, no lines
      camera.projectionMatrix = savedProj; camera.projectionMatrixInverse = savedInv;
      if (lensMoved) { camera.position.copy(_lensHome); camera.updateMatrixWorld(); }
      accSetSun(0);
      scene.background = bg;
      renderer.setClearColor(savedClear, savedAlpha);
      renderer.setRenderTarget(null);
      renderer.autoClear = prevAuto;
    }
    /* blend the sample into the running mean: out = src/(n+1) + dst*n/(n+1).
       ⚠ autoClear OFF, or renderer.render() clears rtAcc first and the "mean"
       is silently just the newest sample, every frame, forever - which looks
       exactly like accumulation that is working. */
    if (acc.n === 0) acc.accMat.blending = THREE.NoBlending;
    else {
      acc.accMat.blending = THREE.CustomBlending;
      acc.accMat.blendEquation = THREE.AddEquation;
      acc.accMat.blendSrc = THREE.ConstantAlphaFactor;
      acc.accMat.blendDst = THREE.OneMinusConstantAlphaFactor;
      acc.accMat.blendAlpha = 1 / (acc.n + 1);
    }
    acc.quad.material = acc.accMat;
    try {
      renderer.autoClear = false;
      renderer.setRenderTarget(acc.rtAcc);
      renderer.render(acc.qScene, acc.qCam);
    } finally {
      renderer.setRenderTarget(null);
      renderer.autoClear = prevAuto;
    }
    acc.n++;
    acc.sampleCount++;
    /* The warm-up hand-back: the samples are banked, but the ordinary canvas
       frame stays on screen until the mean is worth showing. Returning false
       makes the loop render it. */
    if (acc.n <= ACC_WARMUP) return false;
  }
  /* Lay the stage down the way three lays it down - same setClearColor path,
     same conversion - then composite the lit scene over it. */
  const savedClear2 = renderer.getClearColor(_accClear).clone(), savedAlpha2 = renderer.getClearAlpha();
  acc.quad.material = acc.outMat;
  try {
    if (bg) renderer.setClearColor(bg, 1); else renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    renderer.clear();
    renderer.render(acc.qScene, acc.qCam);
    /* the rest overlays over the mean: sample 0's depth into the canvas's depth buffer (a quad writing it, no colour),
       then each overlay drawn with the camera as it stands, its own depth test against that */
    if (acc.depthReady && accOverlayLive()) {
      renderer.clearDepth();
      acc.depthMat.uniforms.tDepth.value = acc.rtDepth.depthTexture;
      acc.quad.material = acc.depthMat;
      renderer.render(acc.qScene, acc.qCam);
      for (const o of accOverlays) if (o.shown()) { if (o.lit) drawLitOverlay(); else for (const m of o.objects) renderer.render(m, camera); }
      acc.overlayDraws++;
    }
  } finally {
    renderer.setClearColor(savedClear2, savedAlpha2);
    renderer.autoClear = prevAuto;
  }
  return true;
}

/* Very High's own tripwire. Two questions, both answered against the real
   canvas, and both otherwise unanswerable by reading state.

     mode 'parity'  - run the accumulation with the jitter OFF, so every sample
                      is the nominal projection and the centre light position,
                      and compare the held mean against a plain `high` frame.
                      They must agree to within rounding. This is the test that
                      catches the whole class of "the mean reaches the screen
                      through a different colour pipeline than the scene does" -
                      a tone-mapping or colour-space mistake shows up here as a
                      flat offset over the entire frame.
     mode 'stale'   - snapshot the mean currently on screen, force a full
                      re-accumulation from the CURRENT scene state, and compare.
                      A missed invalidateFrame() call site is exactly a held
                      mean that no longer matches what the scene would render,
                      and this is what turns "did I miss one" into a number.

   ⚠ Reads happen in the SAME TASK as the render they read. preserveDrawingBuffer
   is false, so any await between them hands back an empty buffer - the trap
   this repo has paid for more than once. */
function accVerify(mode = 'stale') {
  if (!QUALITY[quality].accum) return { error: 'not on a tier that accumulates' };
  renderer.setAnimationLoop(null);
  const c2 = document.createElement('canvas');
  const w = renderer.domElement.width, h = renderer.domElement.height;
  c2.width = w; c2.height = h;
  const ctx = c2.getContext('2d', { willReadFrequently: true });
  const grab = () => { ctx.drawImage(renderer.domElement, 0, 0); return ctx.getImageData(0, 0, w, h).data; };
  const converge = () => {
    acc.blocked = true;                       // force a restart from sample 0
    for (let i = 0; i < accTotal() + 2; i++) { accumFrame(); compositeAO(); }
  };
  const savedJitter = acc.jitter;
  let a, b, label;
  try {
    if (mode === 'parity') {
      acc.jitter = false;
      converge();
      a = grab();                             // the accumulated mean, unjittered
      renderer.render(scene, camera); compositeAO();
      b = grab();                             // the plain `high` frame
      label = 'unjittered mean vs plain frame';
    } else {
      accumFrame(); compositeAO();
      a = grab();                             // whatever is being held right now
      converge();
      b = grab();                             // freshly accumulated from live state
      label = 'held mean vs fresh mean';
    }
  } finally {
    acc.jitter = savedJitter;
    acc.blocked = true;
    renderer.setAnimationLoop(loopTick);   // see the note on renderLoop
  }
  /* ⚠ REPORTED TWICE, AND THE SECOND NUMBER IS THE ONE THAT MEANS SOMETHING.
     There is no MSAA on the scene target (see ACC_WARMUP), so at any pixel with
     FRACTIONAL COVERAGE - a silhouette, a grid line, a dimension callout - the
     two arms are resolving coverage by different methods and are SUPPOSED to
     differ. What must not differ is the colour pipeline, and that shows up on
     flat pixels: background, and the interior of any shaded surface. So the
     flat-pixel figures are the parity test; the overall ones are context. */
  const W = w, H = h;
  const flatAt = (i) => {
    const x = (i / 4) % W, y = ((i / 4) / W) | 0;
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
    const L = (j) => 0.2126 * b[j] + 0.7152 * b[j + 1] + 0.0722 * b[j + 2];
    const c = L(i);
    return Math.abs(L(i - 4) - c) < 2 && Math.abs(L(i + 4) - c) < 2 &&
           Math.abs(L(i - W * 4) - c) < 2 && Math.abs(L(i + W * 4) - c) < 2;
  };
  let max = 0, sum = 0, over1 = 0, over4 = 0;
  let fMax = 0, fSum = 0, fOver1 = 0, fN = 0;
  for (let i = 0; i < a.length; i += 4) {
    const flat = flatAt(i);
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(a[i + k] - b[i + k]);
      if (d > max) max = d;
      sum += d;
      if (d > 1) over1++;
      if (d > 4) over4++;
      if (flat) { if (d > fMax) fMax = d; fSum += d; if (d > 1) fOver1++; fN++; }
    }
  }
  const n = (a.length / 4) * 3;
  return { mode, label, samples: accTotal(), pixels: a.length / 4,
           flatMaxDelta: fMax, flatMeanDelta: +(fSum / Math.max(fN, 1)).toFixed(4),
           flatPctOver1: +(100 * fOver1 / Math.max(fN, 1)).toFixed(3), flatPixels: fN / 3,
           allMaxDelta: max, allMeanDelta: +(sum / n).toFixed(4),
           allPctOver1: +(100 * over1 / n).toFixed(3), allPctOver4: +(100 * over4 / n).toFixed(3) };
}

/* ==========================================================================
   CONTACT GROUNDING - the dark stage's missing occlusion
   ==========================================================================
   MEASURED (2026-09-10): on the dark stage the FLOOR receives no occlusion of
   any kind. No key-light shadow - `shadowsWanted()` gates on the light stage, so
   `shadowMap.enabled` is false and neither directional light casts. And no AO -
   toggling the AO composite moves the floor by 0.00 levels and 0.00 % of its
   pixels, because the AO pass deliberately skips `table` and `grid` (a floor
   disc occludes itself into a grey wash at grazing angles). The BUILD does get
   AO, -5.14 levels over 58 % of its pixels. So the object is grounded only by
   the planar reflection, which BRIGHTENS where the feet touch (+20.6 levels)
   where the light stage goes 47 levels darker.

   THE APPROACH, AND WHY IT IS NOT A RENDER PASS.
   This is not a shadow solver. It is an approximation that uses what GEN2
   already knows: where the parts are, how big their footprints are, and how far
   each one currently sits above the stage. Every low-lying instance contributes
   one soft elliptical patch, and the patch WIDENS and FADES as the part rises -
   which is what a real contact shadow does, and which makes lifting, separating
   and assembly behave correctly for free rather than needing a special case.

   ⚠ WHY IT WILL NOT REPRODUCE THE GREY WASH THAT GOT FLOOR AO EXCLUDED.
     - the plane is sized to the build's own footprint plus a margin, not to the
       table, so there is no far field to wash;
     - strength falls off steeply with height, so only things actually NEAR the
       stage draw anything;
     - contributions combine as 1 - PROD(1 - a). ⚠ THAT SATURATES, IT DOES NOT
       MAKE OVERLAP NEUTRAL, and an earlier version of this comment claimed it
       did. Two overlapping 0.5 masks give 0.75 - darker than either, just never
       past 1. That is the intended behaviour (two parts really do occlude more
       than one) but it is NOT a guarantee against a darker seam, and anything
       relying on one has to say so itself.
   ⚠ AND IT DOES NOT REPLACE THE REFLECTION. Both are on: the reflection says
   "polished surface", the patch says "resting on it". They are different cues.  */
function groundingWanted() {
  return !!QUALITY[quality].grounding && stageTheme === 'dark' && !cinema.on && !blankState.on
    && !isWallBuild && !isUnderTableBuild && !IS_PART && !fxDead.grounding
    && typeof assembledBox !== 'undefined' && !assembledBox.isEmpty();
}
function ensureGrounding() {
  if (ground.mesh) return;
  ground.mat = new THREE.ShaderMaterial({
    uniforms: {
      uPos: { value: ground.pos }, uSiz: { value: ground.siz }, uStr: { value: ground.str },
      uCount: { value: 0 }, uDark: { value: 0.55 },
    },
    defines: { GROUND_MAX },
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        vXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec2 uPos[ GROUND_MAX ];
      uniform vec2 uSiz[ GROUND_MAX ];
      uniform float uStr[ GROUND_MAX ];
      uniform int uCount;
      uniform float uDark;
      varying vec2 vXZ;
      void main() {
        /* Each patch removes a fraction of the light still left, so the total
           SATURATES at 1 instead of running away. ⚠ It does not make overlap
           neutral: two 0.5 patches give 0.75. Seams get darker, bounded. */
        float open = 1.0;
        for ( int i = 0; i < GROUND_MAX; i++ ) {
          if ( i >= uCount ) break;
          vec2 d = ( vXZ - uPos[ i ] ) / uSiz[ i ];
          float r = length( d );
          // squared smoothstep: tight core, soft shoulder, exactly zero at r = 1
          float a = 1.0 - smoothstep( 0.0, 1.0, r );
          open *= 1.0 - uStr[ i ] * a * a;
        }
        float occ = ( 1.0 - open ) * uDark;
        if ( occ < 0.002 ) discard;
        gl_FragColor = vec4( 0.0, 0.0, 0.0, occ );
      }`,
    transparent: true, depthWrite: false, depthTest: true,
  });
  ground.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ground.mat);
  ground.mesh.renderOrder = 1;          // over the grid, under everything solid
  ground.mesh.frustumCulled = false;
  ground.mesh.visible = false;
  ground.mesh.userData.ghost = true;    // keep it out of the AO pass and the reflection
  scene.add(ground.mesh);
}
/* Everything updateGrounding reads, compared against the last computation and stored: the box list (rebuilt with the
   parts), each box's part - shown, and its position (the height test reads it, and its world position IS its position
   while the part hangs straight off the scene and the scene sits at the origin, both checked) - the assembled bounds
   (the plane's placement), and the two materials the counts are written into. true = compute. */
function groundingInputsChanged(boxes) {
  const s = ground.seen || (ground.seen = { boxes: null, mat: null, refl: null, reflMat: null,
    v: new Float64Array(0), bounds: new Float64Array(6), sceneM: new Float64Array(16), first: true });
  let changed = s.first;
  s.first = false;
  if (s.boxes !== boxes) { s.boxes = boxes; changed = true; }
  if (s.mat !== ground.mat) { s.mat = ground.mat; changed = true; }
  const rm = refl.mesh, rmat = rm ? rm.material : null;
  if (s.refl !== rm || s.reflMat !== rmat) { s.refl = rm; s.reflMat = rmat; changed = true; }
  if (storeChanged16(s.sceneM, 0, scene.matrixWorld.elements)) changed = true;
  const b = assembledBox, bb = s.bounds;
  if (bb[0] !== b.min.x || bb[1] !== b.min.y || bb[2] !== b.min.z || bb[3] !== b.max.x || bb[4] !== b.max.y || bb[5] !== b.max.z) {
    bb[0] = b.min.x; bb[1] = b.min.y; bb[2] = b.min.z; bb[3] = b.max.x; bb[4] = b.max.y; bb[5] = b.max.z;
    changed = true;
  }
  if (s.v.length !== boxes.length * 4) { s.v = new Float64Array(boxes.length * 4); changed = true; }
  const v = s.v;
  for (let i = 0; i < boxes.length; i++) {
    const g = boxes[i].inst.group, o = i * 4;
    if (g.parent !== scene) changed = true;   // a part under anything else: its world position is not its position
    const shown = g.visible ? 1 : 0, p = g.position;
    if (v[o] !== shown || v[o + 1] !== p.x || v[o + 2] !== p.y || v[o + 3] !== p.z) {
      v[o] = shown; v[o + 1] = p.x; v[o + 2] = p.y; v[o + 3] = p.z;
      changed = true;
    }
  }
  return changed;
}
/* Each instance's LOCAL bounding box, computed once per scene revision. Calling
   Box3.setFromObject every frame walks the geometry; transforming a cached local
   box by the group matrix does not, and a lift animation needs this per frame. */
function groundingBoxes() {
  if (ground.rev === ao.rev && ground.boxes) return ground.boxes;
  ground.boxes = [];
  for (const inst of instances.values()) {
    if (!inst.group) continue;
    const b = new THREE.Box3();
    inst.group.updateMatrixWorld(true);
    b.setFromObject(inst.group);
    if (b.isEmpty()) continue;
    // store it relative to the group so it can be re-placed cheaply
    ground.boxes.push({ inst, size: b.getSize(new THREE.Vector3()), base: b.min.y - inst.group.position.y });
  }
  ground.rev = ao.rev;
  return ground.boxes;
}
function updateGrounding() {
  const draw = groundingWanted();
  ensureGrounding();
  if (!ground.mesh) return;
  ground.mesh.visible = draw;
  if (!contactMapWanted()) { ground.mat.uniforms.uCount.value = 0; ground.seen = null; return; }

  const boxes = groundingBoxes();
  /* MOVE_OPT.grounding (2026-09-14): the map is where the PARTS are, and a moving camera does not move them - so when
     no part moved, showed or hid since the last computation, the uniforms already hold this frame's answer. */
  if (!MOVE_OPT.grounding) ground.seen = null;
  else if (!groundingInputsChanged(boxes)) return;
  const cand = [];
  for (const e of boxes) {
    const g = e.inst.group;
    if (!g.visible) continue;
    const h = g.position.y + e.base;                       // this part's height above the stage NOW
    if (h > GROUND_H || h < -20) continue;
    /* ⚠ THE PATCH GROWS AND FADES WITH HEIGHT, and that single line is what
       makes assembly, lifting and separation behave without a special case: a
       part carried up leaves a wider, weaker mark and then none at all, instead
       of a hard shadow stuck to the floor under nothing. */
    const k = 1.0 - Math.min(1, Math.max(0, h) / GROUND_H);
    g.getWorldPosition(_gv);
    cand.push({
      x: _gv.x, z: _gv.z,
      sx: e.size.x * 0.5 + 6 + h * 0.55,
      sz: e.size.z * 0.5 + 6 + h * 0.55,
      s: 0.85 * k * k,
    });
  }
  // the strongest contacts win the slots; a 6H board has more low parts than uniforms
  cand.sort((a, b) => b.s - a.s);
  const n = Math.min(GROUND_MAX, cand.length);
  for (let i = 0; i < n; i++) {
    ground.pos[i * 2] = cand[i].x; ground.pos[i * 2 + 1] = cand[i].z;
    ground.siz[i * 2] = cand[i].sx; ground.siz[i * 2 + 1] = cand[i].sz;
    ground.str[i] = cand[i].s;
  }
  ground.mat.uniforms.uCount.value = n;
  ground.mat.uniforms.uPos.value = ground.pos;
  ground.mat.uniforms.uSiz.value = ground.siz;
  ground.mat.uniforms.uStr.value = ground.str;
  ground.mat.uniformsNeedUpdate = true;
  /* the reflector reads the SAME arrays - one contact map, two possible
     consumers, so the two can never disagree about where the contacts are */
  if (refl.mesh) {
    const u = refl.mesh.material.uniforms;
    if (u.uCount) { u.uCount.value = n; u.uniformsNeedUpdate = true; refl.mesh.material.uniformsNeedUpdate = true; }
  }

  // sit the plane on the build's own footprint plus the widest patch, never the table
  const c = assembledBox.getCenter(new THREE.Vector3());
  const s = assembledBox.getSize(new THREE.Vector3());
  const pad = 40 + GROUND_H * 0.55;
  ground.mesh.position.set(c.x, 0.02, c.z);              // above the grid at 0.01
  ground.mesh.scale.set(s.x + pad * 2, 1, s.z + pad * 2);
}

/* ==========================================================================
   DRAWER CAVITY FILL - an assembly-aware approximation of interior bounce
   ==========================================================================
   THE CUE IT BORROWS, and the limits of what was established about it. Against a
   path-traced reference on matched studio lighting, a drawer's interior differed
   from the raster one mainly in COLOUR: normalising both so the red channel
   matched exactly, the traced cavity carried ~60 % more blue (15.2 -> 24.3 of
   255). ⚠ THAT MEASURED A COLOUR DIFFERENCE, NOT AN ISOLATION OF INDIRECT LIGHT -
   material response, specular and the tone curve all move channel ratios too, and
   the baseline is small. Bounce is the most plausible reading, not a proven one.
   ⚠ The traced image is INSPIRATION, NOT A TARGET. This does not try to match it
   numerically; it tries to look better.

   WHAT IT DOES. A drawer's interior gets a small ADDITIVE fill - never a repaint
   of the drawer's own colour, which would throw away the filament the user chose.
   Two components, deliberately not one:
     ROOM   neutral, rises with how far the drawer is out. An open drawer is in
            the room and sees more of it.
     CASE   tinted by the case the drawer sits in, and a PARABOLA in openness,
            peaking half-open. ⚠ This is the part that must not simply increase
            with opening distance: a drawer still inside its case is enclosed by
            the case and sees mostly that; a drawer pulled right out has left the
            cavity behind and sees the room instead.

   ⚠⚠ SCALED BY THE DRAWER'S OWN ALBEDO, WHICH IS WHAT STOPS BLACK PLASTIC
   GLOWING. Bounced light is light a surface REFLECTS; a near-black drawer
   reflects almost none of it. Adding a flat emissive term to every drawer would
   make the black ones glow like lamps - the single most likely artefact of this
   whole idea - so the fill is multiplied by the drawer's own colour channels.
   Black stays black by construction rather than by a tuned exception.        */
const CAVITY = {
  on: false,            // OFF until the matrix below has been judged by eye
  strength: 0.30,       // overall scale
  caseWeight: 0.75,     // how much of the fill is case-tinted vs neutral room
  room: new THREE.Color(0xb9c2d6),   // the studio's own neutral, desaturated
};
const _cavA = new THREE.Color(), _cavB = new THREE.Color(), _cavC = new THREE.Color();
/* ⚠ declared ABOVE the function that reads it, not below - the ordering lesson
   this file has now paid for three times. */
const cavity = { _list: null, _rev: -1, _palRev: -1, clones: false };   // clones: a drawer may still wear a fill clone
/* the drawers this touches, and the case each one sits in - resolved from the
   MANIFEST's own relationships, not from a hardcoded kit */
function cavityDrawers() {
  if (ground.rev === cavity._rev && cavity._list) return cavity._list;
  cavity._list = [];
  for (const inst of instances.values()) {
    if (!/Drawer_/.test(inst.cfg.node) || inst.cfg.rides) continue;
    // the case whose bay this drawer occupies: nearest case centre in x, same row
    let best = null, bestD = Infinity;
    for (const c of instances.values()) {
      if (!/_Case$/.test(c.cfg.node)) continue;
      const dy = Math.abs(c.cfg.pos[1] - inst.cfg.pos[1]);
      if (dy > 40) continue;                       // a different row
      const dx = Math.abs(c.cfg.pos[0] - inst.cfg.pos[0]);
      if (dx < bestD) { bestD = dx; best = c; }
    }
    cavity._list.push({ inst, caseInst: best, z0: inst.cfg.pos[2], mats: null });
  }
  cavity._rev = ground.rev;
  return cavity._list;
}
function cavityFillWanted() { return CAVITY.on && !cinema.on && !IS_PART; }
function updateCavityFill() {
  const on = cavityFillWanted();
  /* MOVE_OPT.cavity (2026-09-14): switched off, with no drawer still wearing a fill clone, the loop below only computes
     two colours per drawer and throws them away - every frame (0.33 ms per unthrottled frame on the 80-unit build in a
     sampled profile, from a session that ran slow; vault measurements.md). */
  if (MOVE_OPT.cavity && !on && !cavity.clones) return;
  const list = cavityDrawers();
  const travel = Math.max(1, drawerStop());
  for (const d of list) {
    const g = d.inst.group;
    if (!g) continue;
    /* openness from the drawer's OWN travel, so it tracks a live slide, a step
       animation and the deep-pull focus without any of them knowing about this */
    const o = Math.min(1, Math.max(0, (g.position.z - d.z0) / travel));
    // the drawer's own colour is the albedo that scales everything
    const key = primaryKey(d.inst.cfg.node);
    _cavA.set(activeHex(key));
    // room term rises with openness; case term is a parabola peaking half-open
    const roomK = o;
    const caseK = 4 * o * (1 - o);
    _cavB.copy(CAVITY.room).multiplyScalar(roomK * (1 - CAVITY.caseWeight));
    if (d.caseInst) {
      _cavC.set(activeHex(primaryKey(d.caseInst.cfg.node)));
      _cavB.add(_cavC.multiplyScalar(caseK * CAVITY.caseWeight));
    }
    // ⚠ times the drawer's own albedo: black plastic cannot glow
    _cavB.multiply(_cavA).multiplyScalar(CAVITY.strength);
    /* ⚠⚠ PER-DRAWER CLONES, BECAUSE THE REGISTRY MATERIAL IS SHARED PER TYPE.
       Writing `emissive` onto what `materialFor` returns would light EVERY
       drawer of that type at once - including the closed ones, whose fronts
       would visibly come up. The fill is per-instance by definition, so it needs
       per-instance materials. `cloneMaterial` is used rather than `.clone()`
       because a bare clone drops onBeforeCompile and would silently lose the
       printed-layer relief on the drawer body.
       ⚠ KNOWN LIMITATION, and the reason this is off by default: the clones are
       re-synced from the registry only when the palette revision moves. A
       production version has to hook applyPalette properly rather than poll. */
    if (on && !d.mats) {
      d.mats = [];
      g.traverse((m) => {
        if (!m.isMesh || !m.material || !m.material.emissive) return;
        const c = cloneMaterial(m.material);
        c.userData.cavityClone = true;
        m.userData.cavityOrig = m.material;
        m.material = c;
        d.mats.push({ mesh: m, mat: c });
      });
      cavity.clones = true;
    }
    if (!on && d.mats) {
      for (const e of d.mats) {
        e.mat.emissive.setRGB(0, 0, 0);
        if (e.mesh.userData.cavityOrig) e.mesh.material = e.mesh.userData.cavityOrig;
        e.mat.dispose();
      }
      d.mats = null;
      continue;
    }
    if (d.mats) for (const e of d.mats) e.mat.emissive.copy(_cavB);
  }
  if (!on) cavity.clones = false;   // the loop just restored every drawer that wore one
}

// ---- the topbar control ----------------------------------------------------
const btnQuality = document.getElementById('btn-quality');
/* The docked (embed) viewer hides #topbar, which took the quality pill with it - so a planner user could not reach Very High
   without popping the studio out (Joey 2026-09-18). In embed the pill moves onto the stage, top-right, above the Parts pill. */
if (IS_EMBED && btnQuality) document.getElementById('stage-wrap')?.appendChild(btnQuality);
const QUALITY_LABEL = { veryhigh: 'X-High', high: 'High', balanced: 'Medium', fast: 'Low' };   // the names the toolbar shows (toolbar.js Q_NAME)
function labelQualityBtn() {
  if (!btnQuality) return;
  btnQuality.textContent = QUALITY_LABEL[quality];
  btnQuality.dataset.q = quality;
  btnQuality.title = `Render quality: ${QUALITY_LABEL[quality]} — click to change`;
}
// returning from a background tab starts a FRESH window — the frames either side
// of the gap describe two different situations. perfFeed also does this per frame (a hidden frame
// resets the window, and the first second back is ignored); the event covers a browser that stops
// rAF entirely while hidden, so no hidden frame ever arrives to do it.
document.addEventListener('visibilitychange', () => {
  perf.lastNow = 0; perf.win.ms = 0; perf.win.n = 0;
  if (document.hidden) perf.wasHidden = true;
});
btnQuality?.addEventListener('click', () => {
  const i = QUALITY_ORDER.indexOf(quality);
  setQuality(QUALITY_ORDER[(i + 1) % QUALITY_ORDER.length], { user: true });
});

// ---- progressive quality + silent auto-downgrade ---------------------------
// This viewer is STATIC almost all the time — only manual orbit and step
// animations move it. So render cheap while moving and spend the budget the
// instant everything settles. pixelRatio is the measured strongest lever, so it
// is what moves; the reflection self-gates on its own view key, and the shadow
// map switches between per-frame and on-demand.
//
// The auto-downgrade is SILENT and ONE-WAY (Joey 2026-08-10): it only ever steps
// DOWN, never back up, so a brief stall can't start the tier oscillating. An
// explicit user pick locks it out entirely.
const perf = { key: '', moving: false, lastChange: 0, dpr: null, checked: 0,
               // the CAMERA alone - no tween count - for the passes that only a camera change invalidates
               camKey: '', cameraMoving: false, camChange: 0,
               // the auto-downgrade's window of accepted frame intervals (perfFeed)
               win: { ms: 0, n: 0 }, lastNow: 0, wasHidden: false, returnGraceUntil: 0,
               log: [],   // why each automatic quality change happened, newest last (debug hook: perf.log)
               thrifty: false,     // one-way: set once the device proves it needs the resolution drop
               shed: false };      // one-way, and the step before it: no more supersampling (superCap)
const SETTLE_MS = 160;

/**
 * A MOVING-CAMERA frame: the floor reflection and ambient occlusion skip their scene renders and come
 * back SETTLE_MS after the camera stops (Joey and Astra, 2026-09-14). MEASURED the same day on an
 * 80-unit build: a moving High frame made 3,812 draw calls against Balanced's 1,271 - the main image,
 * the mirror and the AO depth/normal pass each draw the whole build - and ran at 59.9 fps against 120.5.
 *
 * ⚠ THE CAMERA, NOT perf.moving. perf.moving also flips on a change in the tween count, so a step
 * animation with a still camera would blink the reflection off at every phase boundary; the mirror and
 * the AO buffer are invalidated by the camera, and AO already sits out tweens on its own (aoWanted).
 * ⚠ NOT DURING THE OUTRO, whose reflection is the point and whose camera never stops; and not for a
 * capture harness that holds AO on through motion (window.__FILM_AO_DURING_TWEENS, which the filming
 * rig sets so every frame of a clip is shaded the same).
 * The debounce is SETTLE_MS, inside the 100-200 ms Astra asked for, so small movements and touch inertia
 * do not flip the passes on and off.
 */
function motionLite() {
  return perf.cameraMoving && !cinema.on && !window.__FILM_AO_DURING_TWEENS && !motionFull;
}
/* THE DONE SCENE'S MOVING SHOTS (js/scenes/done.js, the camera grammar, 2026-10-24) are a slow camera move of thirteen
   seconds, and only on High and Very High: there the room's contacts would lose their AO for the whole shot (the at-rest
   AO is 3.4 % of the hero's pixels: the build's base, the desk against the wall, the pot, the mug). The scene opts its
   moving shots out of the lite frame, as the outro and the filming rig do; a fresh AO pass every frame, as before
   motionLite existed. Off again at the shot's end, at a lock-off and at leave. */
let motionFull = false;
function setMotionFull(on) { motionFull = !!on; }

/* ---- the auto-downgrade (rewritten 2026-09-14, Astra's rules) -------------------------------------
   MEASURED before the rewrite: an 80-unit build under a 4x CPU throttle ran High at ~9 fps, and from a
   fresh High the downgrade reached Balanced only after 25.9 s - because every 3 s window holding fewer
   than 30 frames, i.e. anything under 10 fps, was discarded as "untrustworthy". The guard against a
   throttled background tab threw away exactly the case that most needs the downgrade.
   Now:
   - a HIDDEN page is not sampled at all, and its first second back is ignored (the tab-switch case);
   - a single frame interval over PERF_PAUSE_MS is a PAUSE, not a frame rate - a throttled or offscreen
     frame, a compile stall, an alert - and is left out of the window rather than failing it;
   - the second and a half after any quality change, stage-theme change or re-mount is ignored too,
     because each of those compiles programs and the stalls are not the device's frame rate;
   - SEVERE: under PERF_SEVERE.fps over 2 s of accepted frames steps the tier down at once (and turns on
     the resolution drop), and again after the next 2 s window if it is still that slow - that window
     starts when the tier change's 1.5 s grace ends, so a second severe step comes 3.5 s or more after
     the first (in both measured runs of the 80-unit build under a 4x throttle the second step came
     about 5 s after the first, by the moderate rule);
   - MODERATE: the old rule on 3 s windows - under 30 fps the resolution drop, under 24 a tier step;
   - while the frame is supersampled, the first window under either rule only gives that up (perf.shed, SUPERSAMPLING below);
   - the first window after boot is discarded, and nothing ever steps back UP (hysteresis by design:
     one-way, so a recovered frame rate cannot start an oscillation).
   ⚠ RESIDUAL RISK, stated: a page the browser keeps VISIBLE but throttles to between 2 and 15 fps would
   read as a slow device. Hidden pages, paused rAF and 1 Hz throttling (Chrome's background tabs and
   offscreen frames) all fall outside that band. */
const PERF_PAUSE_MS = 500;
const PERF_RETURN_GRACE_MS = 1000;
/* minFrames 4 is what 2 s holds at the slowest rate that is not a pause (500 ms a frame) - a larger
   minimum stretched the severe window past 2 s for exactly the slowest devices (review 01a0a19a) */
const PERF_SEVERE = Object.freeze({ windowMs: 2000, minFrames: 4, fps: 15 });
const PERF_MODERATE = Object.freeze({ windowMs: 3000, minFrames: 30, thriftyFps: 30, stepFps: 24 });
/* ⚠ `var` WITH NO INITIALISER, AND A FUNCTION DECLARATION: applyQuality and applyStageTheme run during
   module evaluation and call perfGrace, long before a `const` here would exist (the #btn-theme lesson).
   An initialiser would also reset the value when this line finally runs. */
var perfGraceUntil;
function perfGrace(ms = 1500) {
  perfGraceUntil = Math.max(perfGraceUntil || 0, performance.now() + ms);
}
/**
 * The verdict on one window of accepted frame intervals, or null while it is too short to judge.
 * Pure: test/quality-guard.test.mjs calls it.
 */
function perfVerdict(win, { thrifty, locked, canStep, canShed }) {
  const fps = win.ms > 0 ? win.n / (win.ms / 1000) : 0;
  if (win.ms >= PERF_SEVERE.windowMs && win.n >= PERF_SEVERE.minFrames && fps < PERF_SEVERE.fps) {
    if (canShed) return { fps, severe: true, shed: true, thrifty: false, step: false };
    return { fps, severe: true, thrifty: !thrifty, step: !locked && canStep };
  }
  if (win.ms < PERF_MODERATE.windowMs) return null;
  if (win.n < PERF_MODERATE.minFrames) return { fps, severe: false, thrifty: false, step: false };
  if (fps < PERF_MODERATE.thriftyFps && canShed) return { fps, severe: false, shed: true, thrifty: false, step: false };
  if (fps < PERF_MODERATE.thriftyFps && !thrifty) return { fps, severe: false, thrifty: true, step: false };
  return { fps, severe: false, thrifty: false, step: fps < PERF_MODERATE.stepFps && !locked && canStep };
}
/**
 * Feed one frame to the window. Returns a verdict when a window closes (with its length in `windowMs`),
 * else null. Touches nothing but `p`, so the test drives it with synthetic timestamps.
 */
function perfFeed(p, now, { hidden, graceUntil, thrifty, locked, canStep, canShed }) {
  if (hidden) { p.lastNow = 0; p.win.ms = 0; p.win.n = 0; p.wasHidden = true; return null; }
  if (p.wasHidden) { p.wasHidden = false; p.returnGraceUntil = now + PERF_RETURN_GRACE_MS; }
  const dt = p.lastNow ? now - p.lastNow : 0;
  p.lastNow = now;
  if (now < Math.max(graceUntil || 0, p.returnGraceUntil || 0)) { p.win.ms = 0; p.win.n = 0; return null; }
  if (!(dt > 0) || dt > PERF_PAUSE_MS) return null;
  p.win.ms += dt; p.win.n++;
  const v = perfVerdict(p.win, { thrifty, locked, canStep, canShed });
  if (!v) return null;
  v.windowMs = p.win.ms;
  p.win.ms = 0; p.win.n = 0;
  if (p.checked++ === 0) return null;   // the first window after boot is boot jank, not a verdict
  return v;
}
function logQuality(line) {
  perf.log.push({ t: Math.round(performance.now()), line });
  if (perf.log.length > 20) perf.log.shift();
  console.info('[gen2] ' + line);
}

/* SUPERSAMPLING, FOR A SCENE WHOSE CAMERA NEVER STOPS (2026-10-26, Joey of the final scene in Brave on the A5000 laptop:
   "I just notice a lot of harsh pixels"; "its very obvious during camera movement because the pixel pop and crawl").
   The canvas HAS 4x MSAA (measured: SAMPLES 4, the full device ratio, no resolution drop). What crawls is detail under a
   pixel that MSAA does not touch: the flanges' notches, a cover's 0.2 mm seam bevel, the label inserts' edges, specular
   on thin faces. Very High's accumulation resolves them only once the camera rests, and the final scene's every shot
   moves. So while it is on (setSupersample, done.js), Very High draws at up to twice the screen's own ratio, inside the
   pixel count a 4K screen at ratio 2 already gets (and its targets already size for). The resolution drop still wins on
   a device that proved slow.
   ⚠ VERY HIGH ONLY, AND NOT THE FIX. Joey: "I'm not sure if that's the ideal solution to improve this if it requires
   greatly raising performance". Measured on the A5000 at 2000x991 vs 4000x1982, a held shot at High: 3.8-4.2 ms a
   frame against 7.6-10.2 (noisy, vsync off). The worst crawl had causes of its own, fixed where they are (spool.js THE
   FLANGES' SHADOW, done-fit.js SPOOL_LEAN, spool.js COIL_FADE); after them a frame at the screen's ratio drew the
   spools' rims as cleanly as one at twice it. What is left for this is finer detail, on the tier that spends for it.
   ⚠ THE EXTRA PIXELS GO FIRST (Joey 2026-11-02, of the Showcase on a phone: "at first it looked outstanding, then it
   became it's usually pixelly appearance"). On a phone at 360 x 675 and a ratio of 2.56 this draws at 5.12, and the
   first slow window took it straight to 1 while the camera moved, which in this scene is always. Now that window only
   gives up the supersampling (perf.shed, perfVerdict), back to the ratio the entrance's verdict was taken at, about 85 %
   fewer pixels there; the drop to 1 and the tier steps wait for a slow window after it. */
const SUPER_PIXELS = 3840 * 2160;
let superOn = false;
function setSupersample(on) { if (superOn === !!on) return; superOn = !!on; invalidateFrame(); }
function superCap(q, cap) {
  if (!superOn || perf.shed || !q.accum || SOFTWARE_GL) return cap;   // never on a software rasteriser (A SOFTWARE RASTERISER, above)
  const css = Math.max(1, canvas.clientWidth * canvas.clientHeight);
  return Math.max(cap, Math.min(2 * devicePixelRatio, Math.sqrt(SUPER_PIXELS / css)));
}
function qualityTick(now) {
  const q = QUALITY[quality];
  const plain = Math.min(q.dpr, devicePixelRatio);
  const cap = superCap(q, plain);
  if (cinema.on) {                       // the outro drives its own camera constantly
    if (perf.dpr !== cap) { perf.dpr = cap; renderer.setPixelRatio(cap); setLayerDetailPixelRatio(cap); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); }
    perf.cameraMoving = false;           // and keeps its reflection (motionLite excludes it anyway)
    return;
  }
  const camKey = camera.position.toArray().concat(controls.target.toArray()).map(v => v.toFixed(2)).join();
  if (camKey !== perf.camKey) { perf.camKey = camKey; perf.camChange = now; perf.cameraMoving = true; }
  else if (perf.cameraMoving && now - perf.camChange > SETTLE_MS) perf.cameraMoving = false;
  const key = camKey + '|' + tweens.size;
  if (key !== perf.key) { perf.key = key; perf.lastChange = now; perf.moving = true; }
  else if (perf.moving && now - perf.lastChange > SETTLE_MS) {
    perf.moving = false;
    if (renderer.shadowMap.enabled) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; }
  }
  /* Before MOVE_OPT.shadow the shadow map re-rendered on every frame this was true, a camera-only move included. With
     it, watchShadowCasters asks for a render when a caster or the light changed; the one refresh on settling stays. */
  if (renderer.shadowMap.enabled) renderer.shadowMap.autoUpdate = perf.moving && !MOVE_OPT.shadow;
  shadowWatch.moving = perf.moving;   // the watch runs on exactly these frames (see shadowWatch)

  // ⚠ The resolution drop is CONDITIONAL — it only engages on a device that has
  // actually shown it needs the help (perf.thrifty). It shipped unconditional and
  // that was wrong: every animation resized the canvas down and back up, and thin
  // geometry — the cyber grid above all — visibly shimmered on each switch (Joey
  // caught it on a phone that never needed the saving). A rescue mechanism should
  // cost nothing on hardware that is coping.
  const want = (perf.thrifty && perf.moving && !benchHold) ? Math.min(1, cap) : cap;
  if (perf.dpr !== want) {
    perf.dpr = want;
    renderer.setPixelRatio(want);
    /* ⚠ BOTH dpr PATHS, AND THERE ARE TWO. The relief's band limit is stated in CSS pixels per
       layer, so it has to be told when the device pixel ratio moves under it — otherwise a tier
       change draws the corrugation at the wrong sampling and nothing says so. The cinema branch
       above is the other one. */
    setLayerDetailPixelRatio(want);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }

  // The sustained-low-fps guard - the rules are above perfVerdict. Both actions are ONE-WAY.
  // 30 not 45 for the resolution drop: it is VISIBLE (thin geometry shimmers as the canvas
  // resizes), so it has to mean "genuinely struggling", not "fine but not a solid 60".
  // ⚠ A BACKGROUNDED TAB IS NOT A SLOW DEVICE - browsers throttle rAF to ~1 Hz (or stop it) when
  // a tab is hidden, and a sampler that believed it would silently cost you the good renderer.
  // perfFeed skips hidden frames, drops intervals over PERF_PAUSE_MS, and waits a second after a
  // return; it no longer discards a slow window, which is the case the downgrade exists for.
  if (quality === 'fast' && perf.thrifty) return;
  if (benchHold) return;   // the orbit benchmark holds the tier and the resolution for the whole run (orbit-bench.js)
  const v = perfFeed(perf, now, { hidden: document.hidden, graceUntil: perfGraceUntil, thrifty: perf.thrifty,
    locked: qualityLocked, canStep: QUALITY_ORDER.indexOf(quality) < QUALITY_ORDER.length - 1, canShed: cap > plain });
  if (!v || !(v.shed || v.thrifty || v.step)) return;
  const units = build && Array.isArray(build.placed) ? ` (${build.placed.length} units)` : '';
  const why = `${v.severe ? 'sustained' : 'averaged'} ${v.fps.toFixed(1)} fps over ${(v.windowMs / 1000).toFixed(1)} s, `
    + `visible tab, ${instances.size} parts${units}`;
  if (v.shed) {
    perf.shed = true; perfGrace(); track('quality:shed');   // the new ratio's first frames are not its frame rate
    logQuality(`auto quality: no more supersampling - ${why}`);
  }
  if (v.thrifty) {
    perf.thrifty = true; track('quality:thrifty');
    logQuality(`auto quality: resolution drop while moving - ${why}`);
  }
  if (v.step) {
    const from = quality, next = QUALITY_ORDER[QUALITY_ORDER.indexOf(quality) + 1];
    setQuality(next); track('quality:auto-' + next);
    logQuality(`auto quality: ${QUALITY_LABEL[from]} → ${QUALITY_LABEL[next]} - ${why}`);
  }
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  // a zero-area canvas (display:none iframe whose rAF still ticks) must never
  // reach setSize/aspect — 0/0 writes a NaN projection and a 0×0 buffer that
  // "renders" successfully showing nothing (the partReady gate also refuses it)
  if (!w || !h) return;
  // ⚠ canvas.width is the DRAWING BUFFER size (device px); clientWidth is the CSS
  // layout size. setPixelRatio(2) makes the buffer twice the CSS width, so
  // comparing them DIRECTLY was never equal on a HiDPI display and this whole body
  // ran every single frame — measured 2026-08-10 by counting setSize calls: 0/sec
  // at devicePixelRatio 1, 39/sec (i.e. every frame) at devicePixelRatio 2. That
  // also re-NaN'd viewInset every frame, so the desktop filament-menu pan snapped
  // instead of lerping, and it is the likely root cause of the old "violent
  // vibration" (the 0↔target oscillation worked around in updateViewInset).
  const dpr = renderer.getPixelRatio();
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewInset.x = viewInset.y = NaN; // canvas size changed — force a re-apply with fresh dims (the lerp treats NaN as "adopt the target instantly")
    // re-fit a whole-build shot to the new aspect (skip during the cinema, which
    // drives the camera itself, and during drawer/faceplate focus, which park
    // the camera on the part)
    if ((curCamPreset?.fit || curCamPreset?.coverBox || curCamPreset?.fitBox) && !cinema.on && !sceneHold.on && !tweens.size && !camOverride && !dFocus.carrier && !fpFocus.id) {
      panArea = safeArea;   // a re-fit takes the panels as they are now (T5)
      const { pos, target } = camPos(curCamPreset);
      camera.position.copy(pos); controls.target.copy(target); controls.update();
    }
    // part-preview: the iframe resizes with the site's media column — keep the
    // part (or the plate scene) fitted until the user has taken the camera over
    if (IS_PART && manifest && !partView.interacted)
      PART_PLATE ? fitPlateCamera(plateStage.top) : fitPartCamera();
  }
}
// Mobile: the step-note panel overlays the top of the canvas (long wall notes
// used to cover half the action — Joey). Pan the camera's PROJECTION down by
// half the covered height (setViewOffset — a pure pan, same aspect), so every
// framing (fit presets, the faceplate cinematic, isolation) centers itself in
// the visible band below the note. Projected labels (dims/pointer/measure) go
// through camera.project(), so they track the shift for free.
/* The workspace's SAFE AREA (2026-10-12): px bands of the canvas covered by its panels on each side, or null.
   When set, updateViewInset pans the projection so the model centres in the free region, and fitDistanceFor
   frames to the free region's size, so a whole-build preset never puts the model under a panel. */
let safeArea = null;
/* the area the picture on screen is framed and panned to (T5, 2026-12-12): safeArea at the last fit. A quiet setSafeArea
   (refit: false - Build's unit card showing or hiding on a click) records the panels for the next fit and leaves this, so
   neither the camera nor the projection's pan moves the model away from the cursor; every fit (camPos: Reset view, a step's
   shot after a new unit, a resize, a tab change) takes safeArea up into it */
let panArea = null;
const sameArea = (a, b) => (!a && !b) || (!!a && !!b && ['left', 'right', 'top', 'bottom'].every(k => a[k] === b[k]));
/* whether the build, as the picture shows it now, reaches into a panel's band of `area` by more than 8 px (its box's corners
   projected through the camera as it is, its pan included) */
function buildUnder(area, b = assembledBox) {
  if (!area || !manifest || b.isEmpty()) return false;
  const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1, v = new THREE.Vector3(), m = 8;
  camera.updateMatrixWorld();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
    if (v.z > 1) return false;
    const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return x0 < area.left - m || x1 > W - area.right + m || y0 < area.top - m || y1 > H - area.bottom + m;
}
/* ROOM FOR WHAT IS ABOUT TO SHOW (the chat's re-test N7, 2026-12-13). The armed size's "+" spots (one past the build's edge)
   and a cabinet door swung open stand outside the build's box, and the camera frames the box: a spot sat half under Add
   units, a door swung out of the picture. When the build with such a box would reach under a panel's band, or off the
   canvas, the guided camera fits both, once (camPos reads fitExtras). A visitor who took the camera keeps it, Assemble frames
   its own shots, a drag in progress is never moved under the pointer, and nothing pulls back when the spots or the door go:
   the next fit is the build's alone. */
const fitExtras = { spots: null, door: null };
function fitExtraBox() { let b = null; for (const x of Object.values(fitExtras)) if (x) b = b ? b.union(x) : x.clone(); return b; }
function makeRoom(kind, box) {
  const was = fitExtras[kind];
  fitExtras[kind] = null;
  if (!box || box.isEmpty() || asmOpen || !safeArea || camOverride || !curCamPreset || !curCamPreset.fit || sceneHold.on || cinema.on || assembledBox.isEmpty()) return false;
  // the box ITSELF against the panels on screen now: a box joined to the build's would stand out where neither is (a door
  // swung out front made the joined box's front corners a full build wide, and they reached the dock's band)
  if (!buildUnder(safeArea, box)) {
    // in view - and, once room was made for it, still framed with the build: a later fit (a panel's change, a resize) must not
    // put the spots it made room for back under a panel (Sol 01a271c8)
    if (was) fitExtras[kind] = box.clone();
    return false;
  }
  fitExtras[kind] = box.clone();
  tweenCamera(curCamPreset, 500, true);
  return true;
}
function setSafeArea(rect, { refit = true, pan = false } = {}) {
  const next = rect ? { left: +rect.left || 0, right: +rect.right || 0, top: +rect.top || 0, bottom: +rect.bottom || 0 } : null;
  safeArea = next;
  placeVeil();
  // pan: true - the area and the picture's pan both follow and the camera stays: a workspace that frames its own shot (the
  // parts drawer's editor, stage.frameUnit) and must not be re-fitted to the whole build under it
  if (pan) { panArea = next; return; }
  // quiet, the picture stays - unless the panel that just opened would cover the build: then it makes room, once (the next
  // click finds the build already clear of the card)
  if (!refit && !buildUnder(next)) return;
  const same = sameArea(next, panArea);
  panArea = next;
  if (same) return;
  // re-fit the guided camera to the new free region; a user who has taken the camera keeps it, and so does a held scene
  if (!camOverride && curCamPreset && !sceneHold.on) tweenCamera(curCamPreset, 500, true);
}
const viewInset = { x: 0, y: 0 }; // APPLIED projection pan in px (lerped toward target each frame)
const _viCorner = new THREE.Vector3(); // scratch — updateViewInset runs every frame
function updateViewInset() {
  // Pan the camera PROJECTION so the model sits in the VISIBLE region of the
  // canvas. A pure presentation pan (setViewOffset): camera pose, orbit target
  // and zoom are never touched, and clearing the offset restores the exact
  // prior framing. Two independent axes:
  // - MOBILE (vertical): center in the band below the note panel and above the
  //   filament bottom sheet (2026-08-07 — the two used to leave a sliver).
  // - DESKTOP (horizontal, 2026-08-07 second UX pass): occlusion-aware only.
  //   While the right-docked picker is up, if the PROJECTED build extends
  //   under the panel, shift the composition left just enough to clear it
  //   (+32px) — and NOT AT ALL when nothing meaningful is covered. The model
  //   is the picker's live feedback, so an unobstructed build is task support,
  //   not aesthetics; the conditionality is what keeps it from reading as a
  //   camera glitch. Sign convention (probed): positive offsetX shifts content
  //   LEFT, 1px = 1px, so base (unshifted) x = measured x + applied offset.
  // Rects and projections re-measure every frame; the applied offset LERPS
  // toward its target (~150-200ms), so panel-open, orbiting and drawer glides
  // all track smoothly instead of snapping.
  let tx = 0, ty = 0;
  if (!cinema.on) {
    const cb = canvas.getBoundingClientRect();
    if (panArea) {
      // centre the composition in the free region the picture was fitted to (panArea: safeArea at the last fit, T5):
      // positive offsetX shifts content LEFT, positive offsetY UP
      tx = (panArea.right - panArea.left) / 2;
      ty = (panArea.bottom - panArea.top) / 2;
    } else if (isMobile()) {
      let top = 0, bottom = 0;
      const note = $('note-panel');
      if (note && !note.classList.contains('hidden') && !note.classList.contains('collapsed')) {
        const nb = note.getBoundingClientRect();
        top = Math.max(0, Math.min(nb.bottom - cb.top, cb.height * 0.5));
      }
      const fm = $('filament-menu');
      if (fm && !fm.classList.contains('hidden')) {
        const mb = fm.getBoundingClientRect();
        bottom = Math.max(0, Math.min(cb.bottom - mb.top, cb.height * 0.5));
      }
      // the identify card grows into a tall sheet while its label editor is open (text field, badge row, the icon picker)
      // - it covers the model the way the filament sheet does, so it pans the camera the same way, re-measured every frame
      const ic = $('identify-card');
      if (document.body.classList.contains('label-edit-open') && ic && !ic.classList.contains('hidden')) {
        const r = ic.getBoundingClientRect();
        bottom = Math.max(bottom, Math.max(0, Math.min(cb.bottom - r.top, cb.height * 0.5)));
      }
      ty = (bottom - top) / 2;
    } else if (document.body.classList.contains('fm-open') && !assembledBox.isEmpty()) {
      const fm = $('filament-menu');
      if (fm && !fm.classList.contains('hidden')) {
        const mb = fm.getBoundingClientRect();
        const panelLeft = mb.left - cb.left;
        if (panelLeft > 120) { // sanity: the panel is genuinely right-docked with room to spare
          let minX = Infinity, maxX = -Infinity, ok = true;
          const b = assembledBox;
          for (let i = 0; i < 8; i++) {
            _viCorner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
            if (_viCorner.z > 1) { ok = false; break; } // a corner behind the camera mirrors — bail rather than shift on garbage
            const sx = (_viCorner.x * 0.5 + 0.5) * cb.width;
            if (sx < minX) minX = sx;
            if (sx > maxX) maxX = sx;
          }
          if (ok) {
            // ⚠ the base-correction MUST read the CAMERA, not viewInset:
            // resize() NaNs the bookkeeping while the projection matrix still
            // carries the offset, and reading the mirror here desynced the
            // two — need flapped across the deadband and the whole scene
            // oscillated 0↔target at full amplitude, once per frame (the
            // "violent vibration": the shifted dim labels changed layout,
            // layout fired resize(), resize() re-armed the desync).
            const applied = camera.view && camera.view.enabled ? camera.view.offsetX : 0;
            const need = (maxX + applied) - (panelLeft - 32);   // clear the panel by 32px
            if (need > 12) // deadband: ignore trivial underlap
              tx = Math.min(need, Math.max(0, (minX + applied) - 16), cb.width * 0.35);
          }
        }
      }
    }
  }
  // lerp the applied offset toward its target; snap the last half-pixel so a
  // zero target genuinely reaches clearViewOffset. After an invalidation the
  // lerp reseeds from the CAMERA's actual offset (same truth-source rule as
  // the base-correction above) — seeding from the target instead turned every
  // resize() into a full-amplitude jump.
  const curX = isFinite(viewInset.x) ? viewInset.x : (camera.view && camera.view.enabled ? camera.view.offsetX : 0);
  const curY = isFinite(viewInset.y) ? viewInset.y : (camera.view && camera.view.enabled ? camera.view.offsetY : 0);
  let nx = curX + (tx - curX) * 0.25;
  let ny = curY + (ty - curY) * 0.25;
  if (Math.abs(nx - tx) < 0.5) nx = tx;
  if (Math.abs(ny - ty) < 0.5) ny = ty;
  if (nx === viewInset.x && ny === viewInset.y) return;
  viewInset.x = nx; viewInset.y = ny;
  if (nx || ny) camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, nx, ny, canvas.clientWidth, canvas.clientHeight);
  else camera.clearViewOffset();
}

// ---------- load manifest + parts ----------
// `build` is the decoded planner build (null for static kits). The options menu
// mutates it and regenerate() re-runs the generator + re-mounts the scene, so
// most manifest-derived state below is (re)built inside mountManifest().
let manifest, PARTS_BASE, build = null, originalBuild = null;
/* a part's GLB (config.js partPath, 2026-12-14): from the build's pool, PARTS_BASE, except a part the parts host holds once
   for every length (an Essential faceplate), which comes from that one shared folder whatever the collection. A static
   kit's own parts/ folder (KIT_URL) keeps its own copies and is read as it is. */
const partUrl = (node) => (PARTS_BASE.startsWith(ASSET_BASE) && SHARED_PART.test(node) ? ASSET_BASE + SHARED_DIR : PARTS_BASE) + node + '.lib.glb';
// set when the ROOT's official kit could not be shown and the static demo took
// over; read once below to report the degraded door
let rootFailure = null;
// The static path, factored out because the root can land here two ways: an
// explicit ?kit=, or the official front door failing. It had NO error handling
// at all — a missing kit folder returns an HTML 404 body, .json() throws, and
// as top-level await that was an unhandled rejection: spinner forever, no
// message, no analytics. On the production root that was a silent total loss.
async function loadStaticKit() {
  try {
    const res = await fetch(KIT_URL + 'manifest.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    manifest = await res.json();
  } catch (e) {
    track('error:kit-not-found');
    bootFail('<strong>This build isn’t available - it may have moved or been renamed.</strong>' +
      '<br><br><a href="https://modulith.systems/builds/">Browse the official kits →</a>', 'static kit "' + KIT + '": ' + e.message);
  }
  PARTS_BASE = KIT_URL + 'parts/';
}
const decodeBuild = h => { const raw = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(h))))); return raw.data || raw; };
// boot failure → the loading overlay becomes the message and the module halts
// (the throw is deliberate: nothing below can run without a manifest)
// THE MESSAGE IS TEXT. A share link's own fields reach the generator's errors (`"${build.mount}" mounts aren't supported`).
// Written into innerHTML raw, a crafted #build= link ran script on this origin (found 2026-10-15, checked on loopback)
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function bootFail(html, log, then) {
  const box = document.getElementById('loading-overlay');
  box.querySelector('.spinner')?.remove();
  document.getElementById('loading-text').innerHTML = html;
  try { then?.(box); } catch { /* the message is up; its extras are not worth losing the reason over */ }
  throw new Error(log);
}
/* A BROWSER WITH NO 3D AT ALL (2026-12-23). It got two gray lines that called this the Build
   Studio, and nowhere to go. It says what to try, and leads to the two places that work without 3D. A frame on another page
   (a product's preview, an embed) keeps one line: the page round it has the rest. Function declarations, both: the renderer
   above asks for them long before this line is reached */
function NO_3D() {
  return `<img src="img/modulith-logo.svg" alt="MODULITH" width="166" height="36">
    <h1>This browser can’t show 3D</h1>
    <p>The MODULITH Planner draws your build in 3D. This browser has that turned off, or doesn’t support it.</p>
    <h2>To get it working</h2>
    <ul><li>Turn on <b>hardware acceleration</b> in the browser’s settings, then restart the browser.</li>
      <li>Update the browser, or try a different one.</li>
      <li>Open this page on your phone or another computer.<button type="button" data-no3d="copy" hidden>Copy the link</button></li></ul>
    <h2>Or keep looking without it</h2>
    <div class="go"><a class="main" data-no3d="builds" href="https://modulith.systems/builds/">See the Starter Builds</a><a data-no3d="catalog" href="https://modulith.systems/catalog/">Browse the Catalog</a></div>`;
}
function no3d(box) {
  box.classList.add('no-3d');
  /* the planner's own theme; the plain viewer, which has none yet at this point, follows the computer */
  box.dataset.mode = document.documentElement.dataset.mode || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  /* nothing behind it is for pressing, by Tab either */
  for (let n = box; n && n !== document.body; n = n.parentElement) for (const other of n.parentElement.children) if (other !== n) other.inert = true;
  for (const n of box.querySelectorAll('[data-no3d]')) n.addEventListener('click', () => track('no3d:' + n.dataset.no3d));
  /* the address holds the build, so the link opens the same one elsewhere */
  const copy = box.querySelector('button'); if (!navigator.clipboard) return;
  copy.hidden = false;
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); copy.textContent = 'Link copied'; } catch { copy.textContent = 'Couldn’t copy it'; } });
}
// A FILE THAT DID NOT COME IS NOT A FILE WE DO NOT HAVE (2026-12-23): the host answers 404 for that, and only then is a part
// missing. No connection, a refusal (the parts host turns away a busy address for a while) or a file cut off halfway may well
// load on the next try
function notThere(e) { return !!e && !!e.response && (e.response.status === 404 || e.response.status === 410); }
if (IS_PART) {
  // product-preview embed: the slug resolves through the REAL generator
  // (resolvePartPreview) into a one-part manifest the normal mount consumes.
  // Every failure posts partError to the embedding page FIRST — the site keeps
  // its static poster ("fail loud, never blank") — then halts with a readable
  // message for anyone looking at the iframe directly.
  let res;
  try {
    // a plate= param that doesn't parse is a hard failure, not a silent
    // fall-through to the product view — the site must keep its poster
    res = (ENTRY.plateRequested && !PART_PLATE)
      ? { fail: { reason: 'unsupported', message: 'Bad plate size (want <width>x<depth> in mm, 50-1000 each).' } }
      : resolvePartPreview(PART_SLUG, { plate: !!PART_PLATE });
  } catch (e) {
    // a resolver THROW is our bug, not a bad slug — the site still needs a
    // typed message so its poster stays up
    res = { fail: { reason: 'load-failed', message: 'preview resolver crashed: ' + ((e && e.message) || e) } };
  }
  if (res.fail) {
    postToEmbedder({ gen2: 'partError', reason: res.fail.reason, message: res.fail.message });
    track('error:part-' + (res.fail.reason === 'unknown-part' ? 'unknown' : 'unsupported'));
    bootFail('<strong>No 3D preview for this part</strong><br><br>• ' + escHtml(res.fail.message),
      'part preview "' + PART_SLUG + '": ' + res.fail.message);
  }
  manifest = res.manifest;
  PARTS_BASE = ASSET_BASE + 'parts/' + (manifest.collection || '185') + '/';
} else if (IS_BENCH) {
  // the orbit benchmark's fixed workload (benchBuild in orbit-bench.js; pinned part for part by test/orbit-bench.test.mjs)
  build = benchBuild();
  originalBuild = structuredClone(build);
  let gen = null;
  try { gen = generateManifest(build); } catch (e) { gen = { manifest: null, errors: [String((e && e.message) || e)] }; }
  if (!gen.manifest) bootFail('<strong>The benchmark build can’t be shown</strong><br><br>' + gen.errors.map(e => '• ' + escHtml(e)).join('<br>'),
    'benchmark build: ' + gen.errors.join('; '));
  manifest = gen.manifest;
  PARTS_BASE = ASSET_BASE + 'parts/' + (manifest.collection || '185') + '/';
} else if (BUILD_HASH) {
  // The message is the same either way, but the EVENT distinguishes three very
  // different problems: a mangled/truncated hash (the link), a build the
  // generator knowingly refuses (a capability gap), and a generator that threw
  // (our bug). Telling them apart in the dashboard is the whole point.
  let gen = null, fail = 'build-damaged';
  const HASH_ERR = { errors: ['This build link is damaged or truncated · try copying it again from the planner.'], manifest: null };
  try {
    build = decodeBuild(BUILD_HASH[1]); // accept raw serializeBuild() or the file export wrapper
    originalBuild = structuredClone(build); // "Reset to original" restores this exact build
  } catch (e) {
    gen = HASH_ERR;
  }
  if (!gen) {
    try {
      // in the planner shell a build with empty slots opens as an in-progress preview (ghost slots, no instructions),
      // never this page's dead end (generate.js opts.voids; Joey, 2026-10-21). The plain viewer stays strict
      gen = generateManifest(build, { voids: !!document.documentElement.dataset.ws });
      if (!gen.manifest) fail = 'build-unsupported';
    } catch (e) {
      gen = HASH_ERR;
      fail = 'build-crash';
    }
  }
  /* A RECORD THAT FLOATS AS A WHOLE (an old link whose tabletop layout sits above the table): the shell slides it onto its
     surface (opts.repair, js/rules/stand.js standRecord; it adds nothing, 2026-10-21) and the page opens on that, saying so
     (opts.onRepaired), instead of on the dead end below. Only a result the generator accepts is used */
  if (!gen.manifest && fail === 'build-unsupported' && typeof opts !== 'undefined' && opts.repair) {
    try {
      const fixed = opts.repair(build);
      const g2 = fixed ? generateManifest(fixed.record, { voids: !!document.documentElement.dataset.ws }) : null;
      if (g2 && g2.manifest) { build = fixed.record; originalBuild = structuredClone(build); gen = g2; if (opts.onRepaired) opts.onRepaired(fixed); }
    } catch { /* the dead end below, as before */ }
  }
  if (!gen.manifest) {
    track('error:' + fail);
    // in the planner, a way out. The stress test, 2026-10-15: a stored build that cannot be shown reopened on every reload,
    // the bare address included, so the page had no exit. A fresh build and the kits never read the stored one
    const way = document.documentElement.dataset.ws
      ? '<br><br><a href="index.html?ws=build&amp;new=1&amp;setup=1">Start a new build →</a> · <a href="https://modulith.systems/builds/">Browse the official kits →</a>' : '';
    bootFail('<strong>Can’t show this build yet</strong><br><br>' + gen.errors.map(e => '• ' + escHtml(e)).join('<br>') + way,
      'unsupported build: ' + gen.errors.join('; '));
  }
  manifest = gen.manifest;
  PARTS_BASE = ASSET_BASE + 'parts/' + (manifest.collection || '185') + '/';   // one self-contained pool per collection (parts/165, parts/185)
} else if (WANTS_OFFICIAL) {
  const GALLERY = '<br><br><a href="https://modulith.systems/builds/">Browse the official kits →</a>';
  // `ev` names the failure for analytics — never the id itself, which at this
  // point is unvalidated visitor input (and a bad id is the whole story anyway:
  // it means a link we printed somewhere is wrong)
  //
  // AT THE ROOT there is no bad link to report and no visitor to blame: the door
  // must open. So a root failure records the same typed error — a broken front
  // door has to be VISIBLE in the dashboard, not silently papered over — and
  // then falls through to the static demo manifest instead of showing a 404
  // card. Everywhere else the 404 card is still exactly right.
  const kitFail = (msg, ev) => {
    track('error:' + ev);
    if (IS_ROOT) { rootFailure = ev; return; }
    bootFail('<strong>' + msg + '</strong>' + GALLERY, 'official kit "' + OFFICIAL_TARGET + '": ' + msg);
  };
  // TRANSACTIONAL: everything lands in locals and the globals (build, OFFICIAL,
  // originalBuild, manifest, PARTS_BASE) are committed only once the kit is
  // known good. A half-committed OFFICIAL on a root fallback would put the
  // static kit's palette in `gen2-colors:official-<id>` and hand it a Customize
  // button pointing at a build it isn't showing.
  let file = null, mBuild = null, mGen = null;
  if (/^[a-z0-9][a-z0-9-]*$/.test(OFFICIAL_TARGET)) {
    try {
      const res = await fetch(`builds/${OFFICIAL_TARGET}.json`);
      if (res.ok) file = await res.json();
    } catch (e) { /* network / parse — falls through to the friendly 404 */ }
  }
  if (!file || !file.build)
    kitFail('This kit link isn’t available - it may have moved or been renamed.', 'kit-not-found');
  else if (file.gen2OfficialBuild !== 1)
    kitFail('This kit was made for a newer version of the Build Studio - refresh the page and try again.', 'kit-version');
  else if (!(mBuild = migrateOfficialBuild(file.build, file.buildVersion ?? 1)))
    kitFail('This kit was made for a newer version of the Build Studio - refresh the page and try again.', 'kit-version');
  else {
    // a THROW here used to be an unhandled top-level-await rejection: no message,
    // no analytics, spinner forever. The #build= path has always caught it; this
    // one never did, and it is the path every printed kit link takes.
    try { mGen = generateManifest(mBuild); } catch (e) { console.error(e); mGen = null; }
    if (!mGen) kitFail('This kit can’t be shown right now - please report it.', 'kit-crash');
    else if (!mGen.manifest) // a committed kit failing to generate is OUR bug, not the user's — say so plainly
      kitFail('This kit can’t be shown right now (' + escHtml(mGen.errors.join(' · ')) + ') - please report it.', 'kit-generate');
    else {
      build = mBuild;
      originalBuild = structuredClone(mBuild);
      OFFICIAL = { id: OFFICIAL_TARGET, title: String(file.title || 'Official kit'), tagline: typeof file.tagline === 'string' ? file.tagline : '' };
      manifest = mGen.manifest;
      PARTS_BASE = ASSET_BASE + 'parts/' + (manifest.collection || '185') + '/';
    }
  }
  if (!manifest) await loadStaticKit();   // root fallback only — kitFail threw otherwise
} else {
  await loadStaticKit();
}
/* ⚠ THE BARE ROOT DELIBERATELY DOES NOT REWRITE THE ADDRESS BAR (Joey,
   2026-08-22, reversing the rewrite that shipped the day before).
   `/` MEANS "open the current recommended starter" - a live promise, not a
   snapshot. An earlier version replaceState'd it to `?build=<ROOT_BUILD>` so a
   copied link would name the real kit; the cost was that everyone who
   bookmarked or shared the rewritten URL was pinned to whatever kit happened
   to be the starter that day, and moving ROOT_BUILD later could never reach
   them. Two link semantics are better than one, so they are now BOTH
   available and each says what it means:
     /                       -> "send me to the currently recommended starter"
     ?build=<id>             -> "always open this exact kit"  (the Share pill)
   Analytics never needed the rewrite: `entry:root` records the door and
   `open:<actual-id>` records what loaded, so both facts are already reported
   correctly and independently of the address bar.
   The other half of the reversal is resilience: the root keeps its fallback
   (a kit that fails to load degrades to the static demo, loudly, via
   `entry:root-fallback`), while an EXPLICIT `?build=` still fails visibly with
   the 404 card rather than silently opening a different build. Someone who
   named a kit must never be quietly given another one.
   Pinned by test/entry-routes.test.mjs - do not reintroduce a rewrite here
   without changing that suite on purpose. */

// Funnel entry — which door they came in by, and what they're building. The
// official id is safe to name here: an unmatched one threw above, so only
// committed kit slugs reach this line (~20 values, not a long tail).
// part previews report ONE row (`open:part`), never the slug: the site's own
// analytics already record which part page was visited, and 458 slug rows
// would bury the dashboard's funnel.
// The DOOR is counted separately from the destination, under its own prefix
// head. It cannot be `open:root`: the dashboard sums the `open:` prefix blindly
// into BUILDS STARTED and the funnel's OPENED stage and lists every `open:*` row
// as a kit, so a second open: on one visit would double-count it and invent a
// kit called "root". `entry:` groups under ENTRY & INTENT instead.
// This also survives changing where the root points: the door keeps its own
// series while `open:` follows the destination.
if (IS_ROOT) {
  track('entry:root');
  if (rootFailure) track('entry:root-fallback'); // door opened, but on the demo kit
}
// ONE open: per visit, naming what actually LOADED - so a root that fell back to
// the static kit reports the static kit, not the official one it failed to show.
track(IS_PART ? (PART_PLATE ? 'open:part-plate' : 'open:part')
  : OFFICIAL ? 'open:' + OFFICIAL.id
  : BUILD_HASH ? (IS_EMBED ? 'open:embed' : 'open:planner-link')
  : IS_BENCH ? 'open:bench'   // never sent (track() stops benchmark events), but the local log should name the page
  : 'open:kit-' + KIT);
track('collection:' + (manifest.collection || '185'));
if (build?.mount) track('mount:' + build.mount);
// NB deliberately NO "returning visitor" event: it would need an
// analytics-only localStorage key, and storing nothing is exactly what lets
// this run without a consent banner. The other gen2-* keys are user settings.

// mount type is fixed for the life of the page (toggles never change it), so the
// backdrop + polar limits are set once here from the first manifest.

// wall builds hang on a wall, not a table — swap the table+grid for the backdrop.
const isWallBuild = manifest.mount === 'wall';
if (isWallBuild) {
  table.visible = false;
  grid.visible = false;
  wall.visible = true;
  scene.background = (wallTint(stageTheme)?.bg || new THREE.Color(STAGE_THEMES[stageTheme].bgWall)).clone(); // slightly deeper than the wall, for depth
  controls.maxPolarAngle = Math.PI * 0.85;      // allow a 3/4 view from below (watch rows hang up under the row above)
}
// under-table builds hang below a surface slab — no floor table/grid (they'd
// read as a second surface), and the camera lives mostly below the horizon.
const isUnderTableBuild = manifest.mount === 'under-table';
if (isUnderTableBuild) {
  table.visible = false;
  grid.visible = false;
  surface.visible = true;
  controls.maxPolarAngle = Math.PI * 0.85;      // the whole build is viewed from a 3/4-below angle
}
// part-preview: a clean float — no furniture, and the DOCUMENT itself goes
// transparent so the iframe shows the embedding page's panel color (the
// renderer already runs alpha:true for ?shot=1; applyStageTheme nulls
// scene.background in this mode). Full orbit: there's no table to dip under.
if (IS_PART) {
  table.visible = false;
  grid.visible = false;
  controls.maxPolarAngle = Math.PI * 0.9;
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

// Materials are keyed by part TYPE ('Faceplate') or a ZONE of one
// ('Faceplate:GRIP'). Zones come from 2-zone GLBs (EdgeLabel body+grip): the
// exporter ships tiny NAMED material stubs whose name tags each primitive —
// the viewer replaces every material, the name is the only thing it reads.
const materials = {};
const fallbackMat = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.6 });
const zoneKey = (type, zone) => zone ? `${type}:${zone}` : type;
function ensureMaterials() { // one shared material per type/zone key (idempotent across re-mounts)
  for (const [key, hex] of Object.entries(manifest.colors))
    if (!materials[key]) materials[key] = glassPatched(key, skinPatched(key, seamPatched(key, seeIntoPatched(key, newPartMaterial(key)))));
}
/* The bought tempered glass board of a glass top (generate.js GLASS_TOP) is the one part drawn see-through: it is
   glass, and the whole point of the top is the view of what is under it. depthWrite stays off so the frame, the
   drawer and the cups behind it are never culled by the pane in front of them.
   What makes it read as glass and not as air is js/glass-pane.js (Joey 2026-11-25: "it feels like air"): its
   reflection at full strength, a mirror at a shallow angle, and a green edge. ?glass=flat draws the plain sheet
   again, for comparison. */
const GLASS_OPACITY = GLASS_PANE.rest;
const glassU = createGlassPaneUniforms({ on: new URLSearchParams(location.search).get('glass') !== 'flat' });
function glassPatched(key, m) {
  if (key !== 'GlassTop') return m;
  // its polish and reflection are its FINISH (part-material.js, 'GlassTop'); here it becomes see-through. The rest
  // opacity is recorded for the step fades (restOf), which would otherwise fade it back in to solid.
  m.transparent = true; m.opacity = GLASS_OPACITY; m.userData.rest = GLASS_OPACITY; m.depthWrite = false;
  return applyGlassPane(m, { uniforms: glassU });
}
/* the see-into experiment's patch on the back cover material, or the material unchanged (see-into.js) */
/* ---------------------------------------------------------------- supported translucent previews (Astra 2026-09-17)
   WHICH COMPONENTS RENDER A TRANSLUCENT FILAMENT AS TRANSLUCENT. This is a RENDERING scope and never a claim about
   what can be printed: any part can be printed in translucent filament, and a part outside this set simply keeps its
   ordinary shading until its component is supported. Astra's order: the faceplate GRIP first, accents next if the
   grip holds up; cases, drawer bodies and structural parts are out of scope. The back cover stays the reference
   piece and is patched by the switch alone, not by a filament pick.
   ⚠ A zone with no pick of its own INHERITS the plate body's (activeLabel), so assigning translucent filament to the
   plate body turns its grip translucent too - which is what a plate printed in that filament would look like. */
/* ⚠ THE SUPPORTED SET IS PER FACEPLATE FAMILY, because the same material key means different geometry in each one
   (Joey 2026-09-18: "On the essential, allow the face, and on the Chevron faceplate allow the faces"). Essential is a
   SINGLE-ZONE plate, so its face IS the plain `Faceplate` key; Chevron's chevrons ship as one `FACE` zone; the three
   families with a grip keep the grip. A flat set could not express that: `Faceplate` is also the BODY key behind
   everything on EdgeLabel and Classic, and `Faceplate:FACE` also exists on Classic - neither of which Joey asked for,
   and neither of which is in Astra's scope for this release. */
/* ⚠ WIDENED 2026-09-21 (Joey, after seeing the grip and faces live: "can we also add translucent material to the accent
   pieces and the classic and classic pro face pieces"). Joey's go outranks Astra's 2026-09-18 scope freeze ("no further
   family expansion, no accents"), which was a release-candidate freeze. Classic's face is its 2 mm FACE layer; Classic
   Pro has no FACE zone - its visible front IS the plate body, so its `Faceplate` key joins (and, as everywhere, zones
   with no pick of their own inherit it). The Accent is its own part (type Accent), shared by EdgeLabel and Classic Pro;
   Classic, Essential and Chevron carry none. */
/* ⚠⚠ AND THEN WIDENED TO THE WHOLE FACEPLATE ASSEMBLY, the same day (Joey: "we limited it to grips mostly because we
   knew there was a limit, but realistically most people will build small builds ... it make sense to take the majority
   of faceplate parts utilize it"). The per-family table is gone: every zone of every part of these TYPES renders a
   translucent pick as translucent - the plate body and each of its zones, the accent, the label, the back cover and the
   handle. The limit that motivated the narrow scope is SEE_INTO_DETAIL_LIMIT below, and it still decides, per build and
   per pick, whether the see-through runs at all. ⚠ A zone with no pick of its own inherits the body's (activeLabel), so
   a translucent BODY makes every unpicked zone translucent too - which is what a plate printed in it looks like.
   ⚠ Two translucent parts one behind the other each show what is behind BOTH (the interior pass leaves out every driven
   part), so a translucent face over a translucent body sees the drawer, not the body - an approximation, not optics. */
const SEE_INTO_TYPES = new Set(['Faceplate', 'Accent', 'Label', 'BackCover', 'Handle']);
/* The keys that exist in the build RIGHT NOW: every (type, zone) a mounted part of those types draws. Asked at a pick, a
   mount or a material build - never per frame. Empty before the first mount (boot order). */
function seeIntoComponentKeys() {
  const keys = new Set();
  try {
    for (const inst of instances.values()) {
      const t = typeByNode[inst.cfg.node];
      if (!inst.group || !SEE_INTO_TYPES.has(t)) continue;
      inst.group.traverse(o => { if (o.isMesh) keys.add(zoneKey(t, o.userData.zone || '')); });
    }
  } catch { return []; }   // called before `instances` exists: nothing is mounted, so nothing is supported
  return [...keys];
}
const TRANSLUCENT_BY_LABEL = new Map(FILAMENT_DB.flatMap(
  b => b.colors.filter(c => c.translucent).map(c => [c.label, c.translucent])));
function translucentFamilyFor(key) {
  const label = activeLabel(key);      // null in instruction-colour mode and in the part embed, so neither previews
  return label ? (TRANSLUCENT_BY_LABEL.get(label) || null) : null;
}
/* ---------------------------------------------------------------- the performance fallback (Joey + Astra 2026-09-17)
   Joey: "after a certain number of transparent models we just make them non transparent?" Astra agreed as a release
   safeguard AND corrected the trigger: "transparent-part count alone isn't enough. In this implementation, even one
   visible translucent part can trigger rendering the entire build behind it. A small transparent-part count on a huge
   build could still be costly. Use a conservative total-build complexity limit, informed by the tests."
   So the limit is on how much the interior pass has to REDRAW, not on how many parts are translucent.

   ⚠⚠ ONE DEFINITION, AND IT IS THE ONE BELOW (Astra 2026-09-17: "'Draw count' has one precise definition matching the
   measured workload; don't interchange it with mesh count or count all renderer passes"). The number is
   `partMeshCount()`: the VISIBLE MESHES OF VISIBLE PLACED PARTS. It is not `renderer.info.render.calls` (that also
   counts the stage and, on an effect frame, the effect's own passes) and it is not the placed-part count. For the
   builds measured here the renderer's own count for one ordinary frame runs exactly 3 higher - the table, the grid and
   the floor - so the two are one explainable step apart, and the rule uses only the first.
   ⚠ Why meshes and not placed parts (Joey's question, 2026-09-18: does a Chevron plate's many printed chevrons count
   once or many times?): a faceplate is ONE placed part whatever it prints as - the chevron strips ship merged into a
   single FACE zone - but a zoned plate draws once per zone, so Classic (4 zones) costs twice what Chevron (2) does at
   the same part count. Counting meshes charges that honestly.

   ⚠ MULTI-ZONE PARTS CONTRIBUTE THE SAME WAY HERE AS THEY DID IN THE MEASUREMENT, and that is checkable rather than
   asserted: every measured build was EdgeLabel, whose plate is two zones, and in all five the mesh count exceeds the
   placed-part count by EXACTLY the number of plates (70-66=4, 200-188=12, 396-372=24, 636-596=40, 1268-1188=80). So a
   zone is one mesh, one plate of N zones is N, and the rule counts what the timings were taken against. A Classic
   plate (4 zones) therefore contributes 4 and an Essential plate (1 zone) contributes 1.

   MEASURED on the Dell Precision 7760 (A5000) at 3,840 x 2,400 uncapped, translucent grips against opaque, EdgeLabel
   grid builds, in THIS unit (p65 cutoff.mjs + confirm.mjs, results integration/results/p65/):
       70 part meshes (4 units, 66 parts)    frame 3.90 ms against 1.35 opaque   (+2.55)
      200 part meshes (12 units, 188)        frame 4.83 ms against 1.65          (+3.18)
      396 part meshes (24 units, 372)        frame 8.10 ms against 2.50          (+5.60)
      636 part meshes (40 units, 596)        frame 11.8 ms against 3.50          (+8.30)   [ONE valid round: the
                                             other recorded no interior pass at all, so it was not the translucent
                                             arm and is EXCLUDED rather than averaged]
     1268 part meshes (80 units, 1188)       frame 26.3 ms against 7.40          (+18.9, 38 fps)
   The 120 Hz internal panel's budget is 8.33 ms a frame; the booth monitor's is 16.7. The limit below keeps the
   translucent frame near 5 ms at 4K - inside the 120 Hz budget with room for the rest of the app - which puts it
   between the 200-mesh build that measures 4.83 ms and the 396-mesh one that already spends the whole 120 Hz budget.
   ⚠⚠ IT IS PROVISIONAL AND IT IS THIS MACHINE'S (Astra: "a reasonable conservative starting point for the tested
   Dell - not a universal performance guarantee. Draw count is a useful proxy, but resolution, geometry and device
   capability still matter"). A weaker GPU, a denser part or a higher resolution can all miss the budget below this
   line, and a stronger one can beat it above. Raise or lower it with new measurements, never by feel. */
const SEE_INTO_DETAIL_LIMIT = 250;     // visible part meshes above which the see-through is simplified away
/* `?sidetail=full` keeps the full effect whatever the build costs (the user override Astra asked for), `simple` forces
   the fallback for diagnosis, anything else is the measured rule. */
function parseSeeIntoDetail(search) {
  const v = new URLSearchParams(search || '').get('sidetail');
  return v === 'full' || v === 'simple' ? v : 'auto';
}
let seeIntoDetailMode = parseSeeIntoDetail(location.search);
let seeIntoSimplified = false;         // true while a driven component is rendering WITHOUT the see-through
/* How many draws the interior pass would carry: every mesh of every visible placed part. Counted at a build change or
   a filament pick, NEVER per frame - Astra: "Decide when the build or filament selection changes, rather than
   switching repeatedly during orbit." */
function partMeshCount() {
  let n = 0;
  for (const inst of instances.values()) {
    if (!inst.group || !inst.group.visible) continue;
    inst.group.traverse(o => { if (o.isMesh && o.visible) n++; });
  }
  return n;
}
/* The decision, and the only place it is made. Returns true when the detailed see-through may run. */
function seeIntoDetailAllowed() {
  if (seeIntoDetailMode === 'full') return true;
  if (seeIntoDetailMode === 'simple') return false;
  return partMeshCount() <= SEE_INTO_DETAIL_LIMIT;
}
let seeIntoDriven = new Set();         // the supported keys wearing a translucent filament RIGHT NOW
const seeIntoDrivenKey = key => !!seeInto && seeIntoComponentKeys().includes(paletteKeyOf(key)) && !!translucentFamilyFor(key)   // a door's material rides its faceplate key
  && !seeIntoSimplified;               // simplified: the filament's colour stays, the extra passes do not run
/* Translucency is STRUCTURAL - it patches the shader and changes the program cache key - so it cannot be moved by
   applyPalette's in-place repaint the way colour and roughness are. When a pick crosses the line in either
   direction the affected faceplate materials are rebuilt and re-assigned, which is `dropFaceplateMaterials`'s own
   job. ⚠ Re-assigning stomps a faceplate isolation fade if one is up; it heals on deselect. */
function syncSeeIntoComponents() {
  if (!seeInto) return false;
  const picked = new Set(seeIntoComponentKeys().filter(k => translucentFamilyFor(k)));
  /* the fallback decision rides HERE, with the pick and the build, so it cannot flip mid-orbit. It is only asked when
     something is actually picked - an opaque build pays nothing for the count. */
  const simplify = picked.size > 0 && !seeIntoDetailAllowed();
  const want = simplify ? new Set() : picked;
  if (simplify === seeIntoSimplified && want.size === seeIntoDriven.size && [...want].every(k => seeIntoDriven.has(k))) return false;
  const noteChanged = simplify !== seeIntoSimplified;
  seeIntoSimplified = simplify;
  seeIntoDriven = want;
  /* ⚠ A BUILD CHANGE DECIDES THIS TOO, and mountManifest renders the panel BEFORE it calls applyPalette - so growing a
     build past the limit in the planner would leave the old note on screen until something else re-rendered it.
     renderOptions is declared below (hoisted) and returns early with no box and on a static kit. */
  if (noteChanged) renderOptions();
  dropFaceplateMaterials(SEE_INTO_TYPES);   // the Accent is its own part type, so it is named here too
  ensureMaterials();
  for (const inst of instances.values()) {
    if (!inst.group || !SEE_INTO_TYPES.has(typeByNode[inst.cfg.node])) continue;
    inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, inst.cfg.id === selectedId, o.userData.zone); });
  }
  seeInto.invalidate();                // the interior was rendered for a scene that shaded differently
  invalidateFrame();
  return true;
}
/* A Chevron face strip is 2 mm deep over its 4.2 mm backer (vault measurements.md, "Chevron faceplate pattern"), so the
   buried lattice crosses far fewer walls in it than in a 6.2 mm Essential plate and read too faint; Joey 2026-10-26: "read
   a little stronger on Chevron strips". Every other part keeps the lab's strength (1). ⚠ An artistic value, set by eye
   against the 2026-10-26 comparison shots, not a measurement. */
const CHEVRON_FACE_LATTICE_GAIN = 2;
const latticeGainFor = (key) => (paletteKeyOf(key) === 'Faceplate:FACE' && currentFaceplateStyle()?.key === 'chevron' ? CHEVRON_FACE_LATTICE_GAIN : 1);
function seeIntoPatched(key, m) {
  if (!seeInto) return m;
  if (key === 'BackCover' && SEE_INTO_COVERS) seeInto.patch(m, buildAxisForKey(key));   // the reference piece: preset look, switch only
  else if (seeIntoDrivenKey(key)) seeInto.patch(m, buildAxisForKey(key), { own: true, latticeGain: latticeGainFor(key) }); // filament-driven: its own colour
  return m;
}
function baseMatFor(type, zone = '') { // shared material per (type, zone) — zones build lazily off the active palette
  const key = zoneKey(type, zone);
  if (!materials[key]) materials[key] = glassPatched(key, skinPatched(key, seamPatched(key, seeIntoPatched(key, newPartMaterial(key)))));
  return materials[key];
}
/* COVER SEAMS (2026-10-21, js/cover-seam.js): the Cover Lower and Cover Upper tiles butt with no gap, so in one filament a
   row read as one slab; their side edges now catch the light as a 0.2 mm chamfer would, drawn at least one device pixel
   wide (Joey's pick, over a drawn hairline and a render-only gap). Shading only - the printable models are unchanged.
   One set of uniforms for every cover material and clone. ?seams=off draws the edges square again, for comparison. */
const seamU = createCoverSeamUniforms({ on: new URLSearchParams(location.search).get('seams') !== 'off' });
function seamPatched(key, m) {
  return SEAM_TYPES.has(key) ? applyCoverSeam(m, { uniforms: seamU }) : m;
}

/* SKIN MAPS (2026-10-25, js/skin-map.js): every part's real printed top layer - the slicer's own lines and perimeter
   loops, baked on node0 from the part's G-code and shipped as parts/skin/<node>.png beside the GLBs - drawn on every
   top-facing skin in every Very High frame. One atlas and one float table serve every node on the stage; a mesh
   names its map by the per-vertex aSkinId its template is stamped with here. The maps are fetched only while the tier is
   Very High (the other tiers never draw them), only for nodes the mounted manifest places, and a map that fails to load
   leaves its part plain. ?skinmap=off draws nothing and fetches nothing, for comparison. */
var skinU = createSkinMapUniforms({ on: new URLSearchParams(location.search).get('skinmap') !== 'off', tier: !!QUALITY[quality].accum });   // `var`: applyQuality reads it, and its first call comes before this line
/* `draw`: the block is compiled in only where the tier draws the maps (skin-map.js AND COMPILE NOTHING OF IT); a tier change
   that turns them on or off rebuilds the part materials (syncRelief) */
const skinDraws = () => !!(skinU && skinU.uSMTier.value > 0.5);
function skinPatched(key, m) {
  return m.userData && m.userData.bedFinish ? applySkinMap(m, { uniforms: skinU, draw: skinDraws() }) : m;
}
const skinMaps = (() => {
  const SLOTS = SKIN_MAP.slots;
  const COLS = SKIN_MAP.tableCols;   // 2 for the top map, 5 for the first layer's vectors (skin-map.js firstRows), 3 for the top skins' (topRows)
  const st = { index: null, indexP: null, atlas: null, atlasPx: 0, atlasData: null, table: null, tableData: new Float32Array(COLS * SLOTS * 4), surf: null,
    sources: new Map(), roots: new Map(), slots: new Map(), loading: new Map(), failed: new Map(), scale: 1, frontScale: 1, rev: 0, syncing: null };
  const wanted = () => skinU.uSMOn.value > 0.5 && !!QUALITY[quality].accum;
  const base = () => assetUrl('parts/skin/');
  const inflate = (bytes) => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then((b) => new Uint8Array(b));
  function loadIndex() {
    if (!st.indexP) {
      st.indexP = fetch(base() + 'index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
        .then((j) => { st.index = j && j.nodes ? j : { nodes: {} }; return st.index; });
    }
    return st.indexP;
  }
  async function load(node) {
    const entry = st.index.nodes[node];
    /* the top skins' field (2026-11-02): a part that has one needs no raster map; a failure falls back to the map */
    let top = null;
    if (entry.top) {
      try {
        const rt = await fetch(base() + entry.top.file);
        if (!rt.ok) throw new Error('HTTP ' + rt.status);
        const pt = await decodePng(new Uint8Array(await rt.arrayBuffer()), inflate);
        if (pt.width !== entry.top.size[0] || pt.height !== entry.top.size[1]) throw new Error(`the field is ${pt.width}x${pt.height}, the index says ${entry.top.size}`);
        top = { w: pt.width, h: pt.height, data: pt.data, meta: entry.top };
      } catch (e) { console.warn(`[skin map] ${node} top skins: ${(e && e.message) || e} - drawn from the map`); }
    }
    let png = { width: 0, height: 0, data: null };
    if (!top) {
      const r = await fetch(base() + entry.file);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      png = await decodePng(new Uint8Array(await r.arrayBuffer()), inflate);
      if (png.width !== entry.size[0] || png.height !== entry.size[1]) throw new Error(`the map is ${png.width}x${png.height}, the index says ${entry.size}`);
    }
    /* the first layer's distance field (2026-10-28), when the node has one: a failure leaves the top map and no first layer */
    let first = null;
    if (entry.first) {
      try {
        const rf = await fetch(base() + entry.first.file);
        if (!rf.ok) throw new Error('HTTP ' + rf.status);
        const pf = await decodePng(new Uint8Array(await rf.arrayBuffer()), inflate);
        if (pf.width !== entry.first.size[0] || pf.height !== entry.first.size[1]) throw new Error(`the field is ${pf.width}x${pf.height}, the index says ${entry.first.size}`);
        first = { w: pf.width, h: pf.height, data: pf.data, meta: entry.first };
      } catch (e) { console.warn(`[skin map] ${node} first layer: ${(e && e.message) || e} - drawn without it`); }
    }
    st.sources.set(node, { w: png.width, h: png.height, data: png.data, q0: entry.q0, pxPerMm: entry.pxPerMm, front: showsFront(node, entry.axis), first, top });
  }
  function ensureTable() {
    if (st.table) return;
    st.table = new THREE.DataTexture(st.tableData, COLS, SLOTS, THREE.RGBAFormat, THREE.FloatType);
    st.table.minFilter = THREE.NearestFilter; st.table.magFilter = THREE.NearestFilter; st.table.generateMipmaps = false;
    st.table.needsUpdate = true;
    skinU.uSMTable.value = st.table;
  }
  function ensureAtlas(px) {
    if (st.atlas && st.atlasPx === px) return;
    if (st.atlas) st.atlas.dispose();
    st.atlasData = new Uint8Array(px * px * 4);
    st.atlas = new THREE.DataTexture(st.atlasData, px, px, THREE.RGBAFormat, THREE.UnsignedByteType);
    st.atlas.minFilter = THREE.LinearMipmapLinearFilter; st.atlas.magFilter = THREE.LinearFilter; st.atlas.generateMipmaps = true;
    st.atlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    st.atlas.flipY = false; st.atlas.colorSpace = THREE.NoColorSpace;
    st.atlas.wrapS = THREE.ClampToEdgeWrapping; st.atlas.wrapT = THREE.ClampToEdgeWrapping;
    st.atlasPx = px; skinU.uSMAtlas.value = st.atlas; skinU.uSMAtlasPx.value = px;
  }
  /* the per-vertex slot on every mesh of a node's template (the instances share the template's geometries) */
  function stamp(node, id) {
    const root = st.roots.get(node);
    if (!root) return;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry, n = g.attributes.position.count, a = g.attributes.aSkinId;
      if (a && a.count === n) { a.array.fill(id); a.needsUpdate = true; }
      else g.setAttribute('aSkinId', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1));
    });
  }
  /* the nodes the stage places and has a decoded map for - the atlas holds exactly these */
  function live() {
    const on = new Set(manifest ? manifest.instances.map((i) => i.node) : []);
    return [...st.sources.keys()].filter((n) => on.has(n) && st.roots.has(n)).sort();
  }
  function repack() {
    const nodes = live();
    const pack = packAtlas(nodes.flatMap((n) => { const s = st.sources.get(n); return [...(s.data ? [{ id: n, w: s.w, h: s.h, front: s.front }] : []), ...(s.first ? [{ id: n + '#first', w: s.first.w, h: s.first.h }] : []), ...(s.top ? [{ id: n + '#top', w: s.top.w, h: s.top.h, front: s.front }] : [])]; }));
    for (const n of st.slots.keys()) stamp(n, 0);
    st.slots.clear();
    if (!nodes.length) { st.rev++; invalidateFrame(); return; }   // nothing on the stage has a map: no atlas is allocated for it
    if (!pack) { console.warn('[skin map] the maps on the stage do not fit the atlas even scaled down - none drawn'); invalidateFrame(); return; }
    ensureTable(); ensureAtlas(pack.size);
    /* the empty atlas reads FLAT - R,G = 128 is a zero normal, B,A = 0 no bead; a zero byte would be a slope of -1 that the
       mipmaps blend into every map's edge when it is minified (Sol 01a174ad) */
    new Uint32Array(st.atlasData.buffer).fill(0x00008080); st.tableData.fill(0);
    let slot = 0;
    const surfaces = [];
    for (const n of nodes) {
      if (slot >= SLOTS) { console.warn('[skin map] more than ' + SLOTS + ' mapped nodes on the stage - the rest stay plain'); break; }
      const s = st.sources.get(n), r = pack.rects.get(n), scale = s.front ? pack.frontScale : pack.scale;
      if (r) {   // a part with a top field has no raster map, and these two columns stay zero
        const data = scale === 1 ? s.data : resampleMap(s.data, s.w, s.h, r.w, r.h);
        for (let y = 0; y < r.h; y++) st.atlasData.set(data.subarray(y * r.w * 4, (y + 1) * r.w * 4), ((r.y + y) * pack.size + r.x) * 4);
        const rows = tableRows(r, s, scale);
        st.tableData.set(rows[0], slot * COLS * 4); st.tableData.set(rows[1], (slot * COLS + 1) * 4);
      }
      const rf = s.first ? pack.rects.get(n + '#first') : null;
      if (rf) {
        const fd = resampleFirstField(s.first.data, s.first.w, s.first.h, rf.w, rf.h, pack.scale);
        for (let y = 0; y < rf.h; y++) st.atlasData.set(fd.subarray(y * rf.w * 4, (y + 1) * rf.w * 4), ((rf.y + y) * pack.size + rf.x) * 4);
      }
      firstRows(rf, s.first && s.first.meta, pack.scale).forEach((row, k) => st.tableData.set(row, (slot * COLS + 2 + k) * 4));
      const rt = s.top ? pack.rects.get(n + '#top') : null;
      if (rt) {
        const td = resampleField(s.top.data, s.top.w, s.top.h, rt.w, rt.h, scale);
        for (let y = 0; y < rt.h; y++) st.atlasData.set(td.subarray(y * rt.w * 4, (y + 1) * rt.w * 4), ((rt.y + y) * pack.size + rt.x) * 4);
        for (const row of s.top.meta.rows) surfaces.push(row);
      }
      topRows(rt, s.top && s.top.meta, scale, rt ? surfaces.length - s.top.meta.rows.length : 0).forEach((row, k) => st.tableData.set(row, (slot * COLS + 7 + k) * 4));
      st.slots.set(n, slot); stamp(n, slot + 1); slot++;
    }
    /* the surface table: one row a surface, for every field on the stage */
    if (st.surf) { st.surf.dispose(); st.surf = null; }
    if (surfaces.length) {
      const cols = SKIN_MAP.surfaceCols, per = SKIN_MAP.surfacesPerRow, tw = cols * per, th = Math.ceil(surfaces.length / per), d = new Float32Array(tw * th * 4);
      surfaces.forEach((row, i) => surfaceRows(row).forEach((c, k) => d.set(c, ((Math.floor(i / per) * tw) + (i % per) * cols + k) * 4)));
      st.surf = new THREE.DataTexture(d, tw, th, THREE.RGBAFormat, THREE.FloatType);
      st.surf.minFilter = THREE.NearestFilter; st.surf.magFilter = THREE.NearestFilter; st.surf.generateMipmaps = false; st.surf.needsUpdate = true;
    }
    skinU.uSMSurf.value = st.surf;
    st.surfaces = surfaces.length;
    st.scale = pack.scale; st.frontScale = pack.frontScale; st.atlas.needsUpdate = true; st.table.needsUpdate = true; st.rev++;
    invalidateFrame();
  }
  /* fetch what the stage needs and repack when the set on stage changed; one run at a time, the next waits for it */
  async function sync() {
    if (!wanted()) return st.rev;
    while (st.syncing) await st.syncing;   // `while`: two waiters must not both go on (Terra 01a1940d)
    st.syncing = (async () => {
      /* the maps' decode and the repack hold the page 0.3 to 0.5 s between them: after the model is up, not before it (THE FIRST FRAME
         WAITS FOR ITS PROGRAMS), and a frame on, so that the first frame is on screen before they start */
      if (firstDrawn()) { await firstDrawn(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); }
      const index = await loadIndex();
      const on = new Set(manifest ? manifest.instances.map((i) => i.node) : []);
      const need = [...st.roots.keys()].filter((n) => on.has(n) && index.nodes[n] && !st.sources.has(n) && !st.loading.has(n) && !st.failed.has(n));
      for (const n of need) {
        st.loading.set(n, load(n).catch((e) => { st.failed.set(n, (e && e.message) || String(e)); console.warn(`[skin map] ${n}: ${(e && e.message) || e} - left plain`); }).finally(() => st.loading.delete(n)));
      }
      await Promise.all([...st.loading.values()]);
      const want = live();
      const same = want.length === st.slots.size && want.every((n) => st.slots.has(n));
      if (!same) repack();
    })();
    try { await st.syncing; } finally { st.syncing = null; }
    return st.rev;
  }
  return {
    uniforms: skinU,
    /* a template that just loaded: remembered, and fetched on the next sync (the mount's) */
    adopt(node, root) { st.roots.set(node, root); const slot = st.slots.get(node); if (slot != null) stamp(node, slot + 1); },
    sync,
    get on() { return skinU.uSMOn.value === 1; },
    set(on) { skinU.uSMOn.value = on ? 1 : 0; invalidateFrame(); if (on) sync(); return !!on; },
    get atlas() { return st.atlas; },
    status() {
      return { wanted: wanted(), on: skinU.uSMOn.value === 1, atlasPx: st.atlasPx, scale: st.scale, frontScale: st.frontScale, fronts: [...st.slots.keys()].filter((n) => st.sources.get(n) && st.sources.get(n).front), tops: [...st.slots.keys()].filter((n) => st.sources.get(n) && st.sources.get(n).top), surfaces: st.surfaces || 0, rev: st.rev,
        slots: Object.fromEntries(st.slots), sources: [...st.sources.keys()], failed: Object.fromEntries(st.failed),
        loading: [...st.loading.keys()], index: st.index ? Object.keys(st.index.nodes).length : null,
        // the slotted nodes whose first layer is drawn (2026-10-28): a live check reads it
        firsts: [...st.slots.keys()].filter((n) => st.sources.get(n) && st.sources.get(n).first) };
    },
  };
})();

// ---- build plate (2026-08-10; every eligible part since 2026-09-14) ----------
// Every printed part's BED-CONTACT FACE takes the finish of the sheet it was
// printed on - viewer/js/bed-finish.js holds the shader and the rules. The
// choice is ONE build-wide field, `build.buildPlate`, and a build that never
// stored one reads as the default, Powder-coated (DEFAULT_PLATE there says why).
// ⚠ It is a FINISH, not a paint: the material's colour still comes from
// activeHex(), so the user's filament pick drives it and the transfer rides on
// top. Never hardcode a colour here.
// ⚠ PER-PART FINISHES (2026-10-26; Joey 2026-09-14 "it could be an option to any
// part", and 2026-10-26 "everything except the faceplate powder-coated, the
// faceplate holographic"): a part TYPE may carry its own finish in
// `build.plateParts` ({ Faceplate: 'holographic' }); every type without one
// inherits `build.buildPlate`. One finish per type, for every unit of it - the
// sheet a part was printed on, not a colour region, so a faceplate's Body and
// Face zones always share it. `plateProfile()` stays the BUILD's finish;
// `plateFinishFor(key)` is what a part's material actually wears.
const PLATE_PROFILES = PLATE_FINISHES.map(key =>
  ({ key, label: PLATE_LABELS[key], holo: key === 'holographic' ? HOLO_OPACITY : 0 }));
const partPlates = () => (build && build.plateParts && typeof build.plateParts === 'object' && !Array.isArray(build.plateParts)) ? build.plateParts : {};
/** the finish a part TYPE stores for itself, or null when it follows the build */
const ownPlateOf = (type) => { type = paletteKeyOf(type); const f = Object.hasOwn(partPlates(), type) ? partPlates()[type] : null; return PLATE_FINISHES.includes(f) ? f : null; };   // a door's material follows the Faceplate's (materialTypeOf)
/** the finish a material key (a type, or type:ZONE) is printed with */
const plateFinishFor = (key) => ownPlateOf(String(key).split(':')[0]) || plateFinishOf(build);
const plateProfileFor = (key) => PLATE_PROFILES.find(p => p.key === plateFinishFor(key));
/* what decides which materials are valid: the build's finish lives in the shared uniforms, but an override decides a
   material's uniforms object (and, for Holographic, its program), so any change of the map rebuilds them (syncBedFinish) */
const partPlatesSig = () => JSON.stringify(Object.keys(partPlates()).sort().map(t => [t, ownPlateOf(t)]).filter(e => e[1]));
// The face-down faceplate families keep the holographic transfer they have had
// since 2026-08-10, UNCHANGED (Astra 2026-09-14, "preserve existing holographic
// behaviour"): their whole material takes the plate's polished spec and
// attachHolo draws the diffraction. Every other eligible part - and these two
// families under Powder or Smooth - goes through the bed-finish contact rule.
const PLATE_FAMILIES = new Set(['essential', 'chevron']); // printed face-down
const plateProfile = () => PLATE_PROFILES.find(p => p.key === plateFinishOf(build));
/* One set of finish uniforms for every part material that carries the finish, so Powder <-> Smooth
   is a uniform write and every clone of every material follows it. */
const bedFinishU = createBedFinishUniforms();
/* A part with a finish of its OWN draws from its own uniforms object, so the build's Powder <-> Smooth write never
   reaches it. It SHARES every other entry with bedFinishU (the same {value} objects): the grain's representation and the
   layer lines are switched for each settle sample on bedFinishU, and an overridden part must follow them exactly as
   every other part does. Only uPC and uBfHoloOp - the two that say WHICH finish - are its own. One per finish, made on
   first use. */
const ownFinishUs = {};
const bedFinishUOf = new WeakMap();   // material -> the uniforms object withBedFinish gave it; a clone shares its source's
function ownFinishUniforms(f) {
  if (!ownFinishUs[f]) ownFinishUs[f] = Object.assign({}, bedFinishU, {
    uPC: { value: f === 'powder' ? 1 : 0 },
    uBfHoloOp: { value: f === 'holographic' ? HOLO_OPACITY : 0 },
  });
  return ownFinishUs[f];
}
const plateSupported = () => !!build && PLATE_FAMILIES.has(currentFaceplateStyle()?.key);
// the face-down faceplate transfer follows the FACEPLATE's finish, its own or the build's
const plateActive = () => plateSupported() && plateProfileFor('Faceplate').holo > 0;
// which key carries the CONTACT face: Chevron's raised strips are its FACE zone
// (the recessed backer never touched the plate — its grooves stay dark, as on
// the real print). Essential was a single-zone plate until 2026-12-08, its base key the face; its models now carry
// the released 3MFs' two volumes (a 0.8 mm FACE on the bed side, split_face_layer.py), so the face that touched the
// plate is its FACE zone. Its base key stays a contact key too: the body's walls and back keep the material they
// always had, a one-zone copy of the model still in a browser's cache keeps its finish, and the contact mask is on
// the normal, so the body (no face of it looks at the plate) shows none of the plate either way.
const plateContactKey = key => {
  const family = currentFaceplateStyle()?.key;
  return family === 'chevron' ? key === 'Faceplate:FACE' : key === 'Faceplate' || (family === 'essential' && key === 'Faceplate:FACE');
};
let holoTex = null;
function holoTexture() {
  if (!holoTex) {
    // plate-space control map derived from a photo of the real plate:
    // R macro flame envelope · G phase · B diffraction amplitude · A fine detail
    holoTex = new THREE.TextureLoader().load('img/plates/holo-pattern.png');
    holoTex.colorSpace = THREE.NoColorSpace;
    holoTex.wrapS = holoTex.wrapT = THREE.MirroredRepeatWrapping;
  }
  return holoTex;
}
// the same plate map for the bed-finish holographic program, as ONE shared uniform
// object - built on first use, so a build that never picks Holographic never loads it
let bedHoloTexU = null;
const bedHoloTexture = () => bedHoloTexU || (bedHoloTexU = { value: holoTexture() });
// planar UVs from each geometry's own bbox — the plate GLBs ship position+normal
// only, and the transfer has to stay pinned to the plate as the drawer slides
/* THE PATTERN'S SIZE, A TRIAL (Joey, 2026-12-08: the holographic plate "feels like they are scaling huge"; "does the size
   and shape of our models stretch and distort the holographic build plate pattern?"). It does: the face-down plates
   below stretch one pattern over each plate's own width and height (a 175 x 55 mm plate draws it three times wider than
   tall), and every other part (bed-finish.js bedFaceAttributes) scales it to its longer side. A real plate's pattern is
   one size, and a part takes the patch it lay on. ?holotile=<mm> (20..1000) draws the pattern's tile that many mm on
   every part instead, for a look at it; without it nothing changes. Not a setting: it becomes a constant once a size is
   picked. */
const HOLO_TILE_MM = (() => { const v = +new URLSearchParams(location.search).get('holotile'); return v >= 20 && v <= 1000 ? v : 0; })();
function ensurePlateUVs() {
  const ws = new THREE.Vector3();
  for (const t of Object.values(templates)) {
    t.updateWorldMatrix(true, true);
    t.traverse(o => {
      if (!o.isMesh || o.geometry.attributes.uv) return;
      const g = o.geometry;
      g.computeBoundingBox();
      o.getWorldScale(ws);   // the GLBs are quantised: a geometry's own units times the node's scale are mm
      const bb = g.boundingBox, sx = HOLO_TILE_MM ? HOLO_TILE_MM / (ws.x || 1) : bb.max.x - bb.min.x || 1, sy = HOLO_TILE_MM ? HOLO_TILE_MM / (ws.y || 1) : bb.max.y - bb.min.y || 1;
      // the trial measures from the MODEL's own origin, not each geometry's corner: a plate's body and face are two
      // geometries with one origin, and their pattern must not break where they meet (Terra 01a258cf)
      const ox = HOLO_TILE_MM ? 0 : bb.min.x, oy = HOLO_TILE_MM ? 0 : bb.min.y;
      const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = (pos.getX(i) - ox) / sx;
        uv[i * 2 + 1] = (pos.getY(i) - oy) / sy;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    });
  }
}
// The shader. Diffraction is ADDITIVE over an ordinary silk PBR base, and every
// term is continuous across the plate — one plate is one contiguous first layer,
// so pattern, phase and hue must not break at the chevron's fold.
// ⚠ Gated by a CONTACT MASK on the object-space normal: chamfers, sidewalls and
// groove walls never touched the plate and stay plain filament.
function attachHolo(m, diffracts) {
  m.onBeforeCompile = sh => {
    sh.uniforms.holoTex = { value: holoTexture() };
    sh.uniforms.uHoloOp = { value: plateProfileFor('Faceplate').holo };   // the face-down faceplates' transfer: the faceplate's finish
    holoUniforms.push(sh.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHUv;\nvarying vec3 vON;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tvON = objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHUv = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHUv;\nvarying vec3 vON;\nuniform sampler2D holoTex;\nuniform float uHoloOp;')
      // print walls are layer-lined, not plate-polished: rougher, less clearcoat
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
\troughnessFactor = mix( 0.55, roughnessFactor, smoothstep( 0.82, 0.94, normalize( vON ).z ) );`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
\tmaterial.clearcoat *= mix( 0.15, 1.0, smoothstep( 0.82, 0.94, normalize( vON ).z ) );
#endif`);
    if (!diffracts) return;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
\tfloat contact = smoothstep( 0.82, 0.94, normalize( vON ).z );
\tfloat hA = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
\tvec4 pat = texture2D( holoTex, vHUv );
\tfloat macro = pat.r, phaseT = pat.g, amp = pat.b, fine = pat.a;
\tfloat ramp = ( abs( vHUv.x - 0.5 ) + vHUv.y * 0.7071 ) * 0.9;
\tfloat gate = pow( smoothstep( 0.09, 0.32, hA ), 1.8 ) * contact;
\tfloat cycC = fract( 0.45 * phaseT + 0.5 * macro + ramp + hA * 2.4 );
\tfloat off = cycC - 0.5;
\tfloat wC = mix( 0.06, 0.55, smoothstep( 0.06, 0.55, hA ) ) * ( 0.9 + 0.4 * macro );
\tfloat band = smoothstep( wC, wC * 0.7, abs( off ) );
\tfloat chroma = band * smoothstep( 0.06, 0.30, amp ) * gate;
\tfloat hue = 6.2832 * ( 0.45 * phaseT + hA * 2.2 ) + off * 6.0 + 3.4;
\tvec3 rainbow = pow( 0.5 + 0.5 * cos( hue + vec3( 0.0, -2.094, -4.188 ) ), vec3( 0.72 ) );
\trainbow /= max( max( rainbow.r, max( rainbow.g, rainbow.b ) ), 1e-3 );
\ttotalEmissiveRadiance += rainbow * chroma * 1.9 * ( 0.8 + fine * 0.35 ) * uHoloOp;
}`);
  };
  m.customProgramCacheKey = () => 'holo' + (diffracts ? 1 : 0);
  return m;
}
const holoUniforms = [];   // live intensity across every holo material
/* ⚠ THE FINISH NUMBERS MOVED TO `part-material.js` ON 2026-09-05, unchanged. Edit them THERE.

   What stays here is everything the spec deliberately does not carry: the
   colour (palette state, and the whole point of the picker), the THREE
   construction, and the holographic shader patch. */
/* ── PRINTED LAYER RELIEF ────────────────────────────────────────────────────────────────────
   Every part in this viewer is a 3D print, and until now none of them looked like one: the
   surface is smooth where a real part carries 0.2 mm bead corrugation, a crown of light along
   each bead crest, and a crest line on convex edges. `vendor/layer-detail.js` is the renderer for
   exactly that, from the Filament Material Lab, ours since the Lab was retired on 2026-11-01.

   Two print facts have to travel with it, because THIS REPO KNOWS NEITHER. There is no layer
   height and no facet tilt anywhere in the viewer - a kit is geometry and a colour, and how it
   was printed has never been part of that. Both were gated from the Lab's side, which is where
   they were measured; see the ⚠ on each. */

/* ⚠ AN ASSUMPTION, AND THE ONLY ONE THE SURFACE RESTS ON. The Lab calls it ASSUMED_LAYER_PITCH_MM
   and derives it from its one preview recipe; nothing in a GEN2 manifest records a layer height,
   so every part here is drawn as if printed at 0.2 mm. A part printed at 0.28 gets bands 40 % too
   close together. That is a real error and it is bounded: it moves the SPACING, never the shape,
   because the relief's amplitude is a slope. */
const LAYER_PITCH_MM = 0.2;

/* ⚠ MEASURED FROM A PRINT, 2026-09-05, not chosen. It is the peak facet tilt of the corrugation
   and it is the ENTIRE amplitude of the relief - the model is a sinusoid whose only magnitude
   term is tan(this). The Lab holds it as ASSUMED_LAYER_TILT_DEG across four sites plus the
   shader's own tan() literal, with a gate that moves them together; this copy is the fifth site
   and their test/unit/layerTiltAgreement.test.ts now reads it from here. */
const LAYER_TILT_DEG = 22;

/* Live handles, one per material that carries the relief, KEYED BY MATERIAL KEY.
   ⚠ A MAP AND NOT AN ARRAY, because the registries they shadow are purged SELECTIVELY: a plate or
   family swap deletes the `Faceplate*` materials and leaves every other one alive, so a flat array
   could only be cleared wholesale — which would strand the surviving materials' handles and stop
   the pixel-ratio ever reaching them again. Keyed, the handles are dropped exactly where their
   materials are. */
const layerHandles = new Map();
function setLayerDetailPixelRatio(dpr) {
  for (const h of layerHandles.values()) h.setPixelRatio(dpr);
  if (glitterU) glitterU.uGlitPx.value = dpr;   // a speck's smallest size is stated in CSS px too (glitter.js), so it hears both dpr paths
}

/**
 * The build axis for a material key, in the part's OWN coordinates, or null when we do not know.
 *
 * ⚠ NULL IS AN ANSWER, NOT A GAP, AND IT IS WHY THIS IS SAFE. Layer bands drawn along a guessed
 * axis are a picture of a print that does not exist — they run the wrong way across every face and
 * look exactly as convincing as correct ones. `buildAxisForType` answers null for a type with no
 * confirmed plate pose AND for a chiral pair whose two nodes grow along opposite axes, and
 * `withLayerDetail` then leaves the material plain.
 *
 * ⚠ THE FACEPLATE FAMILY IS PART OF THE QUESTION, which is why the style is passed. Classic,
 * ClassicPro and EdgeLabel print back-down and grow along +Z; Essential and Chevron print
 * FACE-down and grow along −Z. Same material key, opposite axes, decided by a build option the
 * user can change mid-session — see the invalidation in `dropFaceplateMaterials`.
 */
const faceStyleNow = () =>
  (build && build.faceStyle) || (currentFaceplateStyle() && currentFaceplateStyle().key) || null;
/* ⚠ THE HANDLE'S STYLE IS PART OF THE QUESTION TOO (Joey 2026-09-14: the Deco handle prints top-down;
   2026-11-01: BlockBar B prints front face down; the others have no confirmed pose). Read from the NODE
   NAME (generate.js handlePoseKey) - not from HANDLE_STYLES, which is declared thousands of lines below and
   would be in its TDZ if a material were ever built during module evaluation. */
/* The style the build's handles ARE: the manifest's Handle row, which a handle swap renames in place
   (applyHandleStyle) and every regenerate re-emits - so a swap, a relayed style, a planner layout and
   Reset all answer from the one place that describes what is on screen. */
/* ⚠ A HANDLE ROW, NOT A KNOB ROW (2026-11-25): a 1H cabinet door's knob is billed as a 'Handle' too, and its row comes
   before the drawers' handle rows, so reading the first Handle row found the knob - no pose - and every Deco handle in a
   build with a 1H cabinet lost its finish. The knob draws its own 'Knob' material (generate.js materialTypeOf). */
const handlePoseNow = () => handlePoseKey(manifest?.parts?.find((p) => p.type === 'Handle' && materialTypeOf(p.type, p.node) === 'Handle')?.node);
/* ⚠ AND THE DOOR'S STYLE (2026-11-21): the 'Door' material is the cabinet doors' own (generate.js materialTypeOf), and its
   pose is filed by door style. Read from the build's door rows, the way the handle's is: a build has one door style
   (build.doorStyle), so every door row names it. */
const doorPoseNow = () => doorPoseKey(manifest?.parts?.find((p) => doorPoseKey(p.node))?.node);

function buildAxisForKey(key) {
  return buildAxisForType(key.split(':')[0], faceStyleNow(), handlePoseNow(), doorPoseNow());
}

/* One author for "the faceplate materials are no longer valid", because there are two reasons and
   they used to know about only one. The build PLATE decides the impression on a face-down plate;
   the FAMILY decides which way the plate prints at all, and therefore which way its layers run. */
function dropFaceplateMaterials(types = ['Faceplate']) {
  purgeOverrideMats();   // the per-unit clones die with the shared materials they came from
  purgeLookCards();      // and so do the look cards' (the Colors plan's step 2)
  const drop = new Set(types);   // the see-into rebuild also names 'Accent', a part of its own that a pick can make translucent
  if (drop.has('Faceplate')) drop.add('Door');   // the doors' material is coloured, finished and made translucent as a faceplate's (materialTypeOf)
  if (drop.has('Handle')) drop.add('Knob');      // and the knobs' as a handle's
  for (const k of Object.keys(materials)) if (drop.has(k.split(':')[0])) delete materials[k];
  for (const k of Object.keys(highlightMats)) if (drop.has(k.split(':')[0])) delete highlightMats[k];
  for (const k of [...layerHandles.keys()]) if (drop.has(k.split(':')[0])) layerHandles.delete(k);
}

/**
 * Attach the printed relief, if we know which way the part grew.
 *
 * ⚠ IT MUST RUN AFTER `attachHolo`, NEVER BEFORE, AND NOTHING ABOUT THE RESULT SAYS WHICH.
 * `attachHolo` ASSIGNS `m.onBeforeCompile` and `m.customProgramCacheKey` outright; the Lab's
 * module CHAINS onto whatever is already there. Chain-then-assign silently discards the chain, so
 * a holographic faceplate would render with the rainbow and no layer lines - no error, no warning,
 * and correct-looking everywhere else. Verified by compiling both orders: assign-then-chain gives
 * a cache key of `holo1|ld` and both shader blocks present; the other order gives `holo1` and the
 * layer block simply absent. test/layer-detail-seam.test.mjs is the gate.
 */
/**
 * ⚠ THE KILL SWITCH. Set false and redeploy to take printed-layer relief off every part in the
 * viewer, without reverting anything and without touching the vendored module.
 *
 * It exists because layer detail is the first thing this repo has shipped that changes how EVERY
 * printed surface is drawn, on hardware nobody here has benchmarked — it costs +2.171 ms a frame on
 * an A5000 at DPR 2, and fill rate is what decides mobile. If it is wrong on a real device the
 * answer has to be one line and one deploy, not a revert of a landed port. The flag is read at
 * material construction, so flipping it takes effect on the next build of the scene.
 *
 * ⚠ IT IS A LEVER, NOT A SETTING. There is no UI for it and there should not be: a user-facing
 * toggle would need a persisted preference, a place in the quality tiers and a story about what the
 * comparison in the Lab is then comparing. This is the thing you reach for at 2am.
 */
const LAYER_DETAIL_ENABLED = true;

/**
 * Whether a material built RIGHT NOW should carry the printed relief.
 *
 * ⚠ THE CONSTANT SITS ABOVE THE LADDER, NOT INSIDE IT. `LAYER_DETAIL_ENABLED` false takes the
 * relief off every tier at once and is the thing you reach for at 2am; `QUALITY[tier].relief` is
 * the lever the auto-downgrade can pull on its own, on a device that is struggling. They answer
 * different questions and neither can stand in for the other.
 */
/* THE SCENE'S OVERRIDE (the Done scene, 2026-10-24; PERF.md §5 and done-fit.js reliefResolves): `false` takes the relief
   off whatever the tier says, for a view in which no layer can span the shader's own cutoff (4 CSS px a layer) anywhere
   in the frame, so nothing visible changes and a fifth of a software frame comes back; `null` gives the tier back its
   say. It goes through syncRelief like a tier change, which is a material rebuild: the scene sets it at a cut or a
   landing, never mid-drift. */
let reliefOverride = null;
const reliefWanted = () => LAYER_DETAIL_ENABLED && !!QUALITY[quality].relief && reliefOverride !== false;
function setReliefOverride(v) {
  v = v === false ? false : null;
  if (v === reliefOverride) return;
  reliefOverride = v;
  syncRelief();
  invalidateFrame();
}
/* THE RELIEF COMPILED AHEAD (the Done scene, 2026-10-24). A cut that turns the relief on rebuilds the part materials with
   the shader patch, and the frame after it compiles their programs: on this laptop two programs at High, one frame of 1.2
   to 1.4 s, spent in the black (the dip into the macro shot was 1.6 to 1.8 s of full black at High and 2.9 s at Very
   High, and about 0.4 s, the beat's own, with this; D:/Claude - Output/done-scene-2026-10-23/relief-warm/). This builds
   those programs while the relief is still held off: the relief-on materials go onto the meshes, three compiles them,
   and the relief-off ones come back, all in one task, so no frame draws the relief. The off materials rebuilt last find
   their programs in three's cache, and so does the cut's own rebuild later: three releases a program only when the last
   material using it is disposed, and syncRelief disposes no part material, the per-unit colour clones included (see
   syncRelief: Sol 01a16f55).
   ONE DIRECTION: the scene holds the relief off but for the macro, so the relief-on programs are the ones a cut can lack.
   A tier change during the macro leaves the next cut compiling the new tier's off programs, in the black, as before.
   ⚠ THE VARIANTS THE STAGE WILL DRAW, AND NO MORE. Tone mapping and the output colour space are part of a program, and
   three sets both from whether a render target is bound: the canvas pass is one program, a pass into a target another.
   Two passes draw the parts into a target: Very High's samples and the floor mirror (the AO and outline passes draw an
   override material, and no part material is transmissive, so three's own transmission pass never runs). So the
   target variant is compiled on Very High or with the mirror up, the canvas one always (measured: High's cut compiled
   two programs, Very High's four). And only the meshes that are drawn: the hidden interior never carries the relief on
   screen. All of it is GPU work after the call returns, done during the hero's still hold, so what is not needed is not
   done: six programs at High paused the hero's frames for 0.4 to 0.9 s in 2 runs of 7, its two in none of 4.
   ⚠ compile, NOT compileAsync. compileAsync polls the materials it compiled until each program is ready, and the second
   syncRelief disposes the per-unit colour clones (purgeOverrideMats): a disposed material has no program to poll, and
   the poller throws in a timer. compile only issues the compile and the link; with KHR_parallel_shader_compile they run
   off the main thread, and without it the GPU process runs them behind the still frame the scene called this on.
   Once per tier, plate program, scene revision and target need; a call with nothing to do returns null. */
let reliefWarm = null, warmTarget = null;
function warmRelief() {
  if (reliefOverride !== false || !LAYER_DETAIL_ENABLED || !QUALITY[quality].relief || !instances || !instances.size) return null;
  const into = !!QUALITY[quality].accum || !!(refl.mesh && refl.mesh.visible);
  const key = quality + '|' + bedFinishProgram + '|' + sceneRev + '|' + into;
  if (reliefWarm === key) return null;
  reliefWarm = key;
  const t0 = performance.now(), before = (renderer.info.programs || []).length, prev = renderer.getRenderTarget();
  if (into && !warmTarget) warmTarget = new THREE.WebGLRenderTarget(1, 1);
  try {
    reliefOverride = null; syncRelief();
    for (const rt of into ? [null, warmTarget] : [null]) {
      renderer.setRenderTarget(rt);
      for (const inst of instances.values()) inst.group.traverseVisible((o) => { if (o.isMesh) renderer.compile(o, camera, scene); });
    }
  } finally {
    renderer.setRenderTarget(prev);
    reliefOverride = false; syncRelief();
  }
  return { programs: (renderer.info.programs || []).length - before, targets: into ? 2 : 1, ms: +(performance.now() - t0).toFixed(1) };
}
/* one mesh's programs ahead of its first draw, both variants (the canvas pass and a pass into a target, as above): for a
   material the hero never shows, which would otherwise compile on the first shot that looks at it (done.js's frosted
   pane, the only unlit textured material in the room: measured at High, one program at the cut into the macro). Both
   always, whatever the tier now; the shadow map's state is part of every program, so the scene calls it again on a
   change of tier. */
function compileAhead(obj) {
  if (!warmTarget) warmTarget = new THREE.WebGLRenderTarget(1, 1);
  const prev = renderer.getRenderTarget();
  try { for (const rt of [null, warmTarget]) { renderer.setRenderTarget(rt); renderer.compile(obj, camera, scene); } }
  finally { renderer.setRenderTarget(prev); }
}
/* THE PROGRAMS OF A HELD SCENE, BEFORE IT HOLDS (done.js THE ROOM'S PROGRAMS AHEAD, 2026-10-31): a held scene's shadow map is on
   whatever the theme (shadowsWanted), so on the dark stage every lit material needs a program the studio never asked for, the
   parts' above all (0.7 to 0.9 s each, measured on the A5000 with no driver cache). One object's programs, under the state the
   hold will draw in: put, compiled and put back in this one call, so no frame ever sees it. Later frames find the studio's
   program in the material's own map, a lookup (warmRelief above does the same). The environment is the studio's: a held
   scene's own is another PMREM of the same size, and a program reads only the size. */
function compileForHold(obj, { target = false } = {}) {
  const q = QUALITY[quality], shadow = !!q.shadow && !IS_PART;
  const had = { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, cast: sun.castShadow, env: scene.environment, rt: renderer.getRenderTarget() };
  if (target && !warmTarget) warmTarget = new THREE.WebGLRenderTarget(1, 1);
  try {
    renderer.shadowMap.enabled = shadow; renderer.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = shadow;
    scene.environment = q.env ? studioEnv() : null;
    for (const rt of target ? [null, warmTarget] : [null]) { renderer.setRenderTarget(rt); renderer.compile(obj, camera, scene); }
  } finally {
    renderer.shadowMap.enabled = had.on; renderer.shadowMap.type = had.type; sun.castShadow = had.cast; scene.environment = had.env;
    renderer.setRenderTarget(had.rt);
  }
}
/* ... and as a capture of the scene's own environment draws it (done.js captureEnv): into a target, in a scene of no lights */
const captureCompileScene = new THREE.Scene();
function compileForCapture(obj) {
  if (!warmTarget) warmTarget = new THREE.WebGLRenderTarget(1, 1);
  const prev = renderer.getRenderTarget();
  try { renderer.setRenderTarget(warmTarget); renderer.compile(obj, camera, captureCompileScene); }
  finally { renderer.setRenderTarget(prev); }
}
/* the build's meshes, one for each thing a program reads off a mesh and its material */
function holdPartMeshes() {
  const seen = new Set(), out = [];
  for (const inst of instances.values()) inst.group.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const key = [].concat(o.material).map((m) => m.uuid).join() + '|' + Object.keys(o.geometry.attributes).join() + '|' + (o.isInstancedMesh ? (o.instanceColor ? 'ic' : 'i') : '');
    if (!seen.has(key)) { seen.add(key); out.push({ mesh: o, key }); }
  });
  return out;
}
const programsPending = () => (renderer.info.programs || []).filter((p) => !p.isReady()).length;
/* nothing the visitor would feel a slice of work under: no move or tween, no scene of its own, a tab on screen */
/* THE STAGE STANDS BACK (2026-12-12): a workspace drawing its own animation over the stage (the Parts flow's play-in) holds it,
   so neither the stage's frames nor its background warm-up land in that animation's frames. Measured on a fresh Parts load: with
   the stage's first draw already done, its loop still drew (woken by the Done room's textures loading) and the warm-up uploaded
   two 4096 x 4096 textures 0.26-0.3 s into the play, 24-32 ms each, a 100-133 ms stall. A count, released by the holder;
   a canvas read still forces its frame */
let backHold = 0;
const warmQuiet = () => backHold === 0 && tweens.size === 0 && !perf.moving && !cinema.on && !sceneHold.on && !document.hidden && !firstDraw.held;

/**
 * Rebuild the part materials when the relief crosses the tier boundary.
 *
 * ⚠ THE CACHE IS DROPPED, NOT PATCHED, and it has to be: the relief is a shader injection, so a
 * material that carries it carries it for the life of its program. `materialFor` rebuilds lazily
 * from `newPartMaterial`, which is where `reliefWanted` is read — the same shape as
 * `dropFaceplateMaterials`, which drops a subset for the same reason.
 *
 * ⚠ AND THE LIVE MESHES ARE RE-POINTED, or they keep the material objects that were just orphaned
 * and the tier change does nothing visible until something else happens to rebuild the scene. That
 * loop is `applyState`'s, verbatim, including dropping a highlight — the established idiom for
 * "restore shared materials".
 *
 * ⚠ IT DOES NOT DISPOSE THE OLD MATERIALS, matching `dropFaceplateMaterials`. A tier change is
 * rare and one-way, so the leak is bounded at a few dozen programs per session; disposing while a
 * planned clone still holds a `src` reference is the more expensive mistake.
 *
 * ⚠ NOR THE PER-UNIT COLOUR CLONES (Sol 01a16f55, 2026-10-24). The shared purge disposes those, and
 * three releases a program when the last material using it is disposed: on a build whose drawn parts
 * all carry a unit's own colour the clones are a program's only users, so every flip threw away the
 * programs of the side it left and the next flip compiled them again. The Done scene flips the relief
 * at its cuts, twice a cycle, and compiles it ahead under the hero (warmRelief): measured with every
 * unit coloured and the unit-less covers, rails and feet hidden, the warm-up kept no relief program,
 * the hero compiled one on screen, the cut into the macro one and the next shot three. Dropped from the
 * registry undisposed, a clone is collected like any orphan (three keeps a material's state in a
 * WeakMap); what stays is its programs, the bounded set every flip needs again.
 */
let reliefApplied = null, skinApplied = null;
function syncRelief() {
  /* the relief, and the skin map's block (skin-map.js AND COMPILE NOTHING OF IT): both are compiled into a part's program,
     so a tier change that turns either on or off rebuilds the same way */
  const want = reliefWanted(), skin = skinU ? skinDraws() : null;   // skinU is a `var` the first applyQuality runs before: unknown until then
  if (want === reliefApplied && skin === skinApplied) return;
  reliefApplied = want; skinApplied = skin;
  /* Boot: nothing is built yet, and everything built after this reads the flag anyway. */
  if (!instances || !instances.size) return;
  purgePartMaterials({ keepClones: true });
  for (const inst of instances.values()) {
    inst.group.traverse((o) => {
      if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone);
    });
  }
  applyPalette();
}

/* Every part-material registry emptied, with the live handles that point into it - the one idiom for
   "the shader patch these materials carry is no longer the one wanted". Two callers: the relief's
   tier gate above, and the build plate's program switch below. It does NOT re-point meshes: syncRelief
   does that itself, and the plate switch runs inside mountManifest, whose applyState reassigns every
   mesh from the rebuilt registries. `keepClones`: the relief's flips drop the per-unit clones from
   their registry without disposing them, so their programs stay (see syncRelief). */
function purgePartMaterials({ keepClones = false } = {}) {
  if (keepClones) { for (const k of Object.keys(overrideMats)) delete overrideMats[k]; mixMats.clear(); }
  else purgeOverrideMats();   // the per-unit clones die with the shared materials they came from
  purgeLookCards();      // and so do the look cards' (the Colors plan's step 2)
  for (const map of [materials, highlightMats, altMaterials, altHighlightMats,
    plannedMats, plannedHighlightMats]) {
    for (const k of Object.keys(map)) delete map[k];
  }
  layerHandles.clear();
  holoUniforms.length = 0;
}

/**
 * Drop the part materials whose build axis is no longer the one they were built with, and say which
 * TYPES they were.
 *
 * ⚠ A MATERIAL KEY IS A TYPE, AND TWO TYPES' AXES DEPEND ON A BUILD OPTION: the faceplate FAMILY
 * (back-down +Z, face-down -Z) and the handle's STYLE (Deco prints top-down, BlockBar B front-down; the others
 * have no pose). ensureMaterials is idempotent, so a cached material keeps the axis it was built with - layer
 * lines and a plate finish running the wrong way, or a guessed axis on a family that has none. Each
 * material records its axis when it is built (recordAxis) and this compares. mountManifest runs it on
 * every mount, which is every path that re-emits the build; the in-place handle swap mounts nothing
 * and runs it itself.
 *
 * Every registry, by TYPE - the base key, its zones, and the alternate, planned and highlight clones
 * (keyed `Type`, `Type:ZONE`, `Type|alt`) - so no clone outlives its base.
 *
 * `onlyTypes` narrows the check. The in-place handle swap passes ['Handle']: it changes the handle
 * family and nothing else, so it has no business rebuilding another type - and on a static kit the
 * faceplate family is read from the live instances, an input the swap does not control.
 */
function dropStaleAxisMaterials(onlyTypes = null) {
  const typeOf = (k) => k.split(/[:|]/)[0];
  const stale = new Set();
  for (const [key, m] of Object.entries(materials)) {
    if (m?.userData?.buildAxis === undefined || (onlyTypes && !onlyTypes.includes(typeOf(key)))) continue;
    if (m.userData.buildAxis !== JSON.stringify(buildAxisForKey(key))) stale.add(typeOf(key));
  }
  if (!stale.size) return [];
  for (const map of [materials, highlightMats, altMaterials, altHighlightMats, plannedMats, plannedHighlightMats]) {
    for (const k of Object.keys(map)) if (stale.has(typeOf(k))) delete map[k];
  }
  for (const k of [...layerHandles.keys()]) if (stale.has(typeOf(k))) layerHandles.delete(k);
  purgeLookCards();   // look-card clones of the dropped materials keep the old axis (the per-unit clones' gap, closed here for these)
  return [...stale];
}
/* The axis a part material was built with, as text (null and an array compare as strings), for
   dropStaleAxisMaterials. */
function recordAxis(m, key) {
  m.userData = Object.assign({}, m.userData, { buildAxis: JSON.stringify(buildAxisForKey(key)) });
  return m;
}

/**
 * Point the shared finish uniforms at this build's plate, and purge the materials when the PROGRAM
 * changes.
 *
 * Powder and Smooth are one program with a different uniform, so switching between them rebuilds
 * nothing and compiles nothing. Holographic is a different program on every eligible part (and a
 * different spec on the face-down faceplates), so crossing that boundary purges every registry.
 *
 * ⚠ IT RUNS AT THE TOP OF mountManifest, because every path that can change `build.buildPlate`
 * reaches it: the Build options row, the planner's option relay, a planner layout (which replaces
 * `build` wholesale), Reset to original, and boot.
 */
let bedFinishProgram = null, bedFinishParts = null;
function syncBedFinish() {
  const finish = setBedFinish(bedFinishU, plateFinishOf(build));
  const program = finish === 'holographic' ? 'holographic' : 'profile';
  /* ...and when the per-part finishes change (setPartPlate, an Undo, a loaded or shared build): an overridden part's
     material holds its own uniforms object and, for Holographic, its own program, so every registry is rebuilt -
     the same purge, from the same one place every path reaches */
  const parts = partPlatesSig();
  if ((bedFinishProgram !== null && program !== bedFinishProgram) || (bedFinishParts !== null && parts !== bedFinishParts)) purgePartMaterials();
  bedFinishProgram = program;
  bedFinishParts = parts;
}
/* Debug-hook handles for the finish (?debug=1 only): the shared uniforms - the readback views
   (uBFDbg), the no-profile diagnostic (uBFPlain 0) and the representation hook - and a check that
   every finished mesh was stamped along the axis its material tests against. */
const bedFinishDebug = {
  uniforms: bedFinishU, setBedFinish, plateFinishOf,
  get program() { return bedFinishProgram; },
  check() {
    const out = { meshes: 0, finished: 0, byType: {}, noAttribute: [], axisMismatch: [] };
    for (const inst of instances.values()) inst.group.traverse(o => {
      if (!o.isMesh) return;
      out.meshes++;
      if (!o.material?.userData?.bedFinish) return;
      out.finished++;
      const type = typeByNode[inst.cfg.node];
      out.byType[type] = (out.byType[type] || 0) + 1;
      // against the MATERIAL's key: a door draws the 'Door' material, whatever its row's type (materialTypeOf)
      const stamped = o.geometry.userData.bedAxis, want = buildAxisForKey(zoneKey(materialTypeOf(type, inst.cfg.node), o.userData.zone || ''));
      if (!o.geometry.attributes.aBfMm) out.noAttribute.push(inst.cfg.node);
      else if (!stamped || !want || stamped.some((v, i) => v !== want[i])) out.axisMismatch.push(inst.cfg.node);
    });
    return out;
  },
  /* What every part TYPE on the stage is wearing (2026-10-26, the per-part finishes), read off the live meshes'
     materials: per type, the set of finishes they draw - 'holographic' for the face-down faceplate transfer or the
     holographic program, otherwise the finish its uniforms object holds (its own, or the build's shared one) - and
     whether any carries a finish of its own. A type whose meshes carry no finish is absent. */
  wearing() {
    const out = {};
    for (const inst of instances.values()) inst.group.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const ud = o.material.userData || {};
      if (!ud.faceHolo && !ud.bedFinish) return;
      const type = typeByNode[inst.cfg.node];
      // the object the material was GIVEN; a per-unit clone (not in the map) shares its source's, named by its stamp
      const u = bedFinishUOf.get(o.material) || (ud.plateOwn ? ownFinishUniforms(ud.plateOwn) : bedFinishU);
      const f = ud.faceHolo || ud.bedFinish === 'holographic' ? 'holographic' : u.uPC.value === 1 ? 'powder' : 'smooth';
      const t = out[type] || (out[type] = { finishes: [], own: false });
      if (!t.finishes.includes(f)) t.finishes.push(f);
      if (ud.plateOwn) t.own = true;
    });
    return out;
  },
};

function withLayerDetail(m, key) {
  if (!reliefWanted()) return m;
  const up = buildAxisForKey(key);
  if (!up) return m;
  layerHandles.set(key, applyLayerDetail(m, {
    layerPitchMm: LAYER_PITCH_MM,
    tiltDeg: LAYER_TILT_DEG,
    pixelRatio: renderer.getPixelRatio(),
    printUp: new THREE.Vector3(up[0], up[1], up[2]),
  }));
  return m;
}

/* SILK (2026-10-28, js/silk-axis.js): a catalog silk filament wears part-material.js's SILK_APPROX, whose anisotropy
   needs to know which way the part grew. Every physical part material carries the frame patch - it compiles to nothing
   for a filament that is not silk - so a live pick of a silk filament needs no rebuild, only the scalars and defines.
   ?silk=off renders silk filaments as before (the ordinary finish), ?silk=iso without the anisotropy, ?silk=rot with
   the sheen turned 90 degrees, ?silk=nolight without the silk light, ?silk=nostudio reflecting the room: comparison
   arms, not settings (Sol 01a182f6).
   `var`, like sceneHold: applyQuality runs at module evaluation and sets the tier's strengths on it (silkTier). */
var SILK_ARM = (() => { const v = new URLSearchParams(location.search).get('silk'); return ['off', 'iso', 'rot', 'nolight', 'nostudio'].includes(v) ? v : null; })();
var silkU = createSilkUniforms({ rot: SILK_ARM === 'rot', tone: !!QUALITY[quality].tone });
function withSilkAxis(m, key) {
  // an unknown axis still gets the patch, for the silk light; silkFinish keeps its anisotropy at 0, so the axis is unread
  return applySilkAxis(m, { up: buildAxisForKey(key) || [0, 1, 0], uniforms: silkU });
}
/* GLITTER (2026-10-31, js/glitter.js): the catalog's glitter family wears it. ?glitter=off patches nothing, to compare; =grips adds
   the grip zone whatever it wears, =all every part (the cost bench); ?glitterAmount= scales it. */
var GLITTER_ARM = glitterArm(new URLSearchParams(location.search).get('glitter'));
var glitterU = createGlitterUniforms({ amount: Number(new URLSearchParams(location.search).get('glitterAmount') ?? 1), tone: !!QUALITY[quality].tone, dpr: renderer.getPixelRatio() });
/* The spec as this viewer can draw it: no anisotropy where the build axis is unknown (a direction on a guessed axis is
   a print that does not exist - the relief's rule), and the comparison arms. Every path that paints a finish goes
   through here and then applyFinish, so a repaint can never leave a stale anisotropy behind. */
function silkFinish(key, spec, label = null, flake = null) {
  if (glitterWanted(GLITTER_ARM, key, spec)) spec = { ...spec, glitter: 'approx', glitterTint: glitterTintOf(label) || flakeTint(flake) };   // the catalog's tint, else the filament's own flake color
  if (!spec.silk) return spec;
  if (SILK_ARM === 'off') return spec.glitter ? { ...partMaterialSpec(key), glitter: spec.glitter, glitterTint: spec.glitterTint } : partMaterialSpec(key);
  if (SILK_ARM === 'iso' || !buildAxisForKey(key)) return { ...spec, anisotropy: 0 };
  return spec;
}
/* the scalars a finish carries onto a live material; an absent anisotropy is 0 (a profile replaces silk outright) */
function applyFinish(m, spec) {
  m.roughness = spec.roughness;
  m.metalness = spec.metalness;
  if (!m.isMeshPhysicalMaterial) return;
  m.anisotropy = spec.anisotropy || 0;   // three recompiles by itself when this crosses 0
  // the silk light (silk-axis.js SILK_LIGHT) and the studio's strength, each a define: a program of their own
  const studio = !!spec.silk && SILK_ARM !== 'nostudio';
  setDefine(m, 'SILK_SHEEN', !!spec.silk && SILK_ARM !== 'nolight');
  setDefine(m, 'SILK_ENV', studio);
  if (GLITTER_ARM) { setDefine(m, 'GLITTER', !!spec.glitter); setGlitterTint(m, spec.glitterTint || null); }
  // the silk studio (SILK_STUDIO): a silk part reflects it in place of the scene's environment, on every tier
  const env = studio ? silkEnv() : null;
  if (m.envMap !== env && (env || m.envMap === silkEnvTex)) { if (!m.envMap !== !env) m.needsUpdate = true; m.envMap = env; }
}
function setDefine(m, name, on) {
  if (!!(m.defines && name in m.defines) === on) return;
  const d = { ...(m.defines || {}) };
  if (on) d[name] = ''; else delete d[name];
  m.defines = d; m.needsUpdate = true;
}
/* a filament's flake colour (glitter.js GLITTER_TINTS), a define with a value: a program of its own */
function setGlitterTint(m, tint) {
  if ((m.defines && m.defines.GLITTER_TINT) === (tint || undefined)) return;
  const d = { ...(m.defines || {}) };
  if (tint) d.GLITTER_TINT = tint; else delete d.GLITTER_TINT;
  m.defines = d; m.needsUpdate = true;
}
/* a clone that follows its source's finish (the planned ghosts): the scalars, and the silk light and studio with them */
function copyFinish(dst, src) {
  dst.roughness = src.roughness; dst.metalness = src.metalness;
  if (!dst.isMeshPhysicalMaterial) return;
  dst.anisotropy = src.anisotropy;
  for (const name of ['SILK_SHEEN', 'SILK_ENV', 'GLITTER']) setDefine(dst, name, !!(src.defines && name in src.defines));
  if (GLITTER_ARM) setGlitterTint(dst, (src.defines && src.defines.GLITTER_TINT) || null);
  if (!dst.envMap !== !src.envMap) dst.needsUpdate = true;
  dst.envMap = src.envMap;
}

function newPartMaterial(key) {
  const plateContact = plateContactKey(key);
  const spec = specOf(key, activeFilament(key), plateContact);
  const color = new THREE.Color(activeHex(key));

  if (spec.kind === 'physical') {
    const m = new THREE.MeshPhysicalMaterial({
      color,
      clearcoat: spec.clearcoat, clearcoatRoughness: spec.clearcoatRoughness,
      envMapIntensity: spec.envMapIntensity,
    });
    applyFinish(m, spec);   // roughness, metalness, anisotropy and the silk light, the way every repaint sets them
    /* ⚠ SEPARATE STATEMENTS, NOT ONE NESTED CALL, AND THE ORDER IS THE WHOLE POINT. attachHolo
       ASSIGNS onBeforeCompile; withLayerDetail CHAINS onto it; withBedFinish CHAINS onto that.
       Written as `withLayerDetail(attachHolo(m), key)` the text reads in the opposite order to the
       way it evaluates — which is a bad way to write a constraint whose failure is invisible, and
       it defeats a source-order gate as well. Each mutates and returns the same material, so
       dropping a return changes nothing but the reading order. */
    if (spec.holographic) {
      attachHolo(m, plateContact);
      // the face-down transfer, for bedFinishDebug.wearing: plain strings, so a per-unit clone carries them too
      m.userData = Object.assign({}, m.userData, { faceHolo: true, plateOwn: ownPlateOf(String(key).split(':')[0]) });
    }
    withLayerDetail(m, key);
    recordAxis(m, key);   // withBedFinish merges userData, so the record survives it
    withSilkAxis(m, key);   // chains, and draws after lights_physical_fragment whatever order the patches ran in
    if (GLITTER_ARM) applyGlitter(m, { uniforms: glitterU });
    return withBedFinish(m, key, spec);
  }
  const m = new THREE.MeshStandardMaterial(
    { color, roughness: spec.roughness, metalness: spec.metalness });
  withLayerDetail(m, key);
  recordAxis(m, key);
  return withBedFinish(m, key, spec);
}

/* The contact surface the holographic plate leaves - the faceplate spec's own contact values, read
   once rather than retyped, so a part that is not a faceplate polishes exactly as a faceplate does. */
const HOLO_CONTACT = partMaterialSpec('Faceplate', { holographicPlate: true, plateContact: true });

/**
 * Attach the build plate's finish to a part's bed-contact face, when we know how the part printed.
 *
 * ⚠ AFTER withLayerDetail, NEVER BEFORE. Both chain, so neither discards the other; the order is
 * what the finish's plain restore is written against - it takes the relief's bottom-skin fold and
 * micro-relief OFF a plate-moulded face, and the relief is the patch it is undoing.
 * test/layer-detail-seam.test.mjs gates the order.
 *
 * ⚠ THE FACE-DOWN FACEPLATE TRANSFER IS LEFT ALONE. When the spec says holographic, attachHolo has
 * already given the material the finish it has had since 2026-08-10, and a second contact rule on
 * top would change how it looks.
 *
 * ⚠ NULL AXIS, NO FINISH - the relief's rule. A texture on a guessed bed face is a picture of a
 * print that does not exist.
 */
function withBedFinish(m, key, spec) {
  if (spec.holographic) return m;
  const axis = buildAxisForKey(key);
  if (!axis) return m;
  let holo = null;
  const own = ownPlateOf(String(key).split(':')[0]);   // this part's own finish, or null: it follows the build
  m.userData = Object.assign({}, m.userData, { plateOwn: own });   // read by bedFinishDebug.wearing; a plain string, so a per-unit clone carries it
  if ((own || plateProfile().key) === 'holographic') {
    holo = { texture: bedHoloTexture(), roughness: HOLO_CONTACT.roughness };
    /* the clearcoat lobe has to be COMPILED for contact to wear it; the patch multiplies it by the
       contact weight, so every face that never touched the plate keeps none, as before */
    if (m.isMeshPhysicalMaterial) {
      m.clearcoat = HOLO_CONTACT.clearcoat;
      m.clearcoatRoughness = HOLO_CONTACT.clearcoatRoughness;
    }
  }
  const u = own ? ownFinishUniforms(own) : bedFinishU;
  bedFinishUOf.set(m, u);   // the uniforms object this material really draws from (bedFinishDebug.wearing)
  return applyBedFinish(m, { axis, uniforms: u, holo });
}
/* A material's RESTING opacity. Every fade in this engine used to drive
   opacity from/to a hardcoded 1, which is only true while every part is
   opaque; a part that rests translucent popped fully opaque the moment one
   ran. Each clone stamps its rest value on creation, so the tweens scale by it
   - and for an opaque part rest === 1, leaving every existing animation
   arithmetically identical. No shipped part rests translucent today (the
   adhesive-feet marker that forced this became real geometry on 2026-08-22),
   so it is a currently-inert invariant - KEEP it: it is what makes the next
   translucent part safe, and it costs one property read. */
const restOf = m => (m.userData && m.userData.rest != null) ? m.userData.rest : 1;

/**
 * Clone a part material and KEEP THE TWO THINGS three throws away.
 *
 * ⚠ `Material.copy()` CARRIES NEITHER `onBeforeCompile` NOR `customProgramCacheKey`. Read r185's
 * `Material.copy` — it copies fifty-odd named fields and neither of those is among them, because
 * both are prototype no-ops that a patch overrides per instance. So a cloned material silently
 * renders WITHOUT whatever shader patch its source carried, and with a cache key that no longer
 * distinguishes it.
 *
 * ⚠ AND THE SYMPTOM IS NEVER AN ERROR. Before this helper, three of the eight clone sites in this
 * file hand-copied the pair and five did not:
 *
 *   altMatFor          PERMANENT, and on six tiled types (CoverL/U, FootrailL/U, Bracket, Rail).
 *                      Every second tile rendered with no build-plate transfer and no layer
 *                      relief, beside siblings that had both. A still frame shows it; nothing
 *                      raises.
 *   vanish/ghost/fade  for the duration of a tween, so a part goes smooth mid-animation and snaps
 *   fpFocus            back when the tween restores the real material.
 *
 * The 2026-08-10 comment that used to sit on the highlight clone said exactly this about the build
 * plate, on one of the three sites that already did it right. It is here now because the rule is
 * not about highlights.
 *
 * ⚠ OWN PROPERTIES ONLY. `Material.prototype.onBeforeCompile` is a no-op METHOD, so `src.onBeforeCompile`
 * is truthy on every material ever made and the old `if (src.onBeforeCompile)` guard was vacuous.
 * Copying the prototype's no-op onto a clone is harmless but says something false — that this
 * material is patched. A clone of an unpatched material must stay unpatched.
 *
 * ⚠ THE UNIFORMS ARE SHARED WITH THE SOURCE, DELIBERATELY. The patch closes over its uniform
 * objects and hands the same ones to every shader it compiles, so a clone tracks the source's
 * layer pitch, build axis and pixel ratio. That is what we want: a ghost of a part is the same
 * print as the part.
 */
function cloneMaterial(mat) {
  const m = mat.clone();
  for (const k of ['onBeforeCompile', 'customProgramCacheKey']) {
    if (Object.prototype.hasOwnProperty.call(mat, k)) m[k] = mat[k];
  }
  return m;
}
// Toggling drops the faceplate registry entries (their spec depends on the
// plate) and regenerates; mountManifest's syncBedFinish then points the shared
// finish uniforms at the new plate and purges every other registry only when
// the shader PROGRAM changes (to or from Holographic). The reassignment onto
// meshes rides regenerate()'s normal applyState path like every other build
// option, and so does the relay to the planner.
async function setBuildPlate(key, opts = {}) {
  if (!build || !PLATE_FINISHES.includes(key)) return;
  if (!opts.quiet) track('opt:buildplate:' + key);   // `quiet`: an Undo putting the plate back is not a visitor's pick
  build.buildPlate = key;
  resetPlateMaterials();
  await regenerate();
}
/**
 * Give one part TYPE a finish of its own (`finish` one of PLATE_FINISHES), or hand it back to the build's (`finish`
 * null). Every unit of that type follows; the record's `plateParts` holds only the types that differ from following.
 * A NEW object each time, never an edit in place: the store's undo history keeps the old one.
 * The materials are rebuilt by mountManifest's syncBedFinish, which sees the map change.
 */
async function setPartPlate(type, finish, opts = {}) {
  if (!build || typeof type !== 'string' || !type) return;
  if (finish !== null && !PLATE_FINISHES.includes(finish)) return;
  const next = { ...partPlates() };
  if (finish === null) delete next[type]; else next[type] = finish;
  if (JSON.stringify(next) === JSON.stringify(partPlates())) return;
  if (!opts.quiet) track('opt:partplate:' + type + ':' + (finish || 'build'));   // `quiet`: an Undo is not a visitor's pick
  build.plateParts = next;
  await regenerate();
}
/* the whole map at once, for an Undo or a Redo that moves it (app.js): unknown finishes dropped, as sanitizeBuild does */
async function setPartPlates(map, opts = {}) {
  if (!build) return;
  const next = {};
  if (map && typeof map === 'object' && !Array.isArray(map)) for (const [t, f] of Object.entries(map)) if (PLATE_FINISHES.includes(f)) next[t] = f;
  if (JSON.stringify(next) === JSON.stringify(partPlates())) return;
  if (!opts.quiet) track('opt:partplates');
  build.plateParts = next;
  await regenerate();
}
/* A FINISH'S PROGRAMS BEFORE ITS SWITCH (2026-12-22). Holographic is a program of its own on every eligible part, and the first
   switch to it held the page while each was built, one after another at its first draw (5.8 s in the Room at Very High on the
   A5000, 11.5 s busy). The first load has had the way out since 2026-10-31 (THE FIRST FRAME WAITS FOR ITS PROGRAMS): issue the
   compiles and let the driver's threads work. Here the stage goes on drawing the finish it has meanwhile, so nothing waits.
   preparePlate({ plate, parts }) - the build's finish and, by type, a part's own (null: back to the build's) - resolves true once
   those programs are ready, and false when a later call took its place. It changes no record: the caller switches next, through
   setBuildPlate or setPartPlate as ever, and a switch made without asking waits at first draw as it did. A finish already drawn
   once is ready at once. */
let plateTurn = 0;
async function preparePlate({ plate = null, parts = {} } = {}) {
  const turn = ++plateTurn, by = performance.now() + FIRST_DRAW_WAIT_MS, rest = (ms) => new Promise((r) => setTimeout(r, ms));
  // where the driver compiles off the page's thread; elsewhere preparing gains nothing. While the first load holds, it compiles whatever it finds. `?firstdraw=on` is the CI runner's way in, as it is there
  const ahead = !firstDraw.held && (firstDrawFlag === 'on' || (!SOFTWARE_GL && renderer.extensions.has('KHR_parallel_shader_compile')));
  while (ahead && build && instances.size && performance.now() < by) {
    while (regenBusy && turn === plateTurn) await rest(16);   // never over a build half mounted
    if (turn !== plateTurn) return false;
    let begun = []; try { begun = warmPlate(plate, parts); } catch (e) { console.warn('the finish was not prepared ahead:', e); }   // then the switch waits at first draw, as it did
    if (!begun.length) break;   // asked again after each wait: a color or a tier changed under it brings its own
    while (turn === plateTurn && performance.now() < by && begun.some((p) => !p.isReady())) await rest(40);
  }
  while (regenBusy && turn === plateTurn) await rest(16);
  return turn === plateTurn;
}
/* The programs that finish needs and the stage has not got, begun and returned. The build's meshes are dressed for it, compiled
   and dressed back in one task, so no frame draws it (warmRelief's way): the part materials are made by the same functions from
   a record that differs only in its finishes, in registries emptied for the moment. The materials are dropped undisposed
   (syncRelief says why): their programs are the ones the switch finds. */
function warmPlate(plate, parts) {
  const had = new Set(renderer.info.programs || []), live = build, prev = renderer.getRenderTarget(), worn = [];
  const maps = [materials, highlightMats, altMaterials, altHighlightMats, plannedMats, plannedHighlightMats, overrideMats];
  const kept = maps.map((m) => ({ ...m })), mixes = [...mixMats], handles = [...layerHandles], holos = holoUniforms.slice();
  const into = !!QUALITY[quality].accum || !!(refl.mesh && refl.mesh.visible);   // the passes that will draw it (warmRelief)
  if (into && !warmTarget) warmTarget = new THREE.WebGLRenderTarget(1, 1);
  try {
    for (const m of maps) for (const k of Object.keys(m)) delete m[k];
    mixMats.clear(); layerHandles.clear();
    const own = { ...partPlates() };
    for (const [t, f] of Object.entries(parts)) { if (f) own[t] = f; else delete own[t]; }
    build = { ...live, buildPlate: plate || live.buildPlate, plateParts: own };
    const seen = new Set(), draw = [];
    for (const inst of instances.values()) inst.group.traverseVisible((o) => {
      if (!o.isMesh) return;
      worn.push([o, o.material]); o.material = materialFor(inst, false, o.userData.zone);
      const key = o.material.uuid + '|' + Object.keys(o.geometry.attributes).join();
      if (!seen.has(key)) { seen.add(key); draw.push(o); }
    });
    /* one call a pass, not one a mesh: each call walks the whole scene for its lights, and the Room is a big one. The bag only lists
       the meshes for that walk; they stay where they are (no add, so no parent changes) */
    const bag = new THREE.Object3D(); bag.children = draw;
    for (const rt of into ? [null, warmTarget] : [null]) { renderer.setRenderTarget(rt); renderer.compile(bag, camera, scene); }
  } finally {
    renderer.setRenderTarget(prev);
    build = live;
    for (const [o, m] of worn) o.material = m;
    maps.forEach((m, i) => { for (const k of Object.keys(m)) delete m[k]; Object.assign(m, kept[i]); });
    mixMats.clear(); for (const [k, m] of mixes) mixMats.set(k, m);
    layerHandles.clear(); for (const [k, h] of handles) layerHandles.set(k, h);
    holoUniforms.length = 0; holoUniforms.push(...holos);
  }
  return (renderer.info.programs || []).filter((p) => !had.has(p));
}
/* the plate's materials, for a plate that just changed (setBuildPlate, or a record swap that carries another plate) */
function resetPlateMaterials() {
  holoUniforms.length = 0;
  /* ⚠ THE LAYER HANDLES GO WITH THEM. The faceplate materials below are DELETED and rebuilt
     through newPartMaterial, which pushes fresh handles; keeping the old ones would leave the
     array growing on every plate swap and pointing at materials nothing draws. It sits beside
     holoUniforms because it is the same class of live-handle registry, purged in the same place. */
  dropFaceplateMaterials();
  if (plateActive()) ensurePlateUVs();
}
// Which single colour REPRESENTS a part where only one swatch fits (BOM chip,
// identify-card header)? Not the base type when a zone covers the whole visible
// front: the Classic plate's FACE is the surface you actually look at, while
// BODY sits behind it and barely shows (Joey 2026-07-25). Data-driven off the
// GLB's own zone tags, so any future part with a FACE zone inherits this.
const FRONT_ZONE = 'FACE';
function primaryKey(node) {
  const type = typeByNode[node];
  const t = templates[node];
  if (!t || !type) return type;
  let front = false;
  t.traverse(o => { if (o.isMesh && o.userData.zone === FRONT_ZONE) front = true; });
  return front ? zoneKey(type, FRONT_ZONE) : type;
}

// tiled multi-width types: adjacent same-type tiles alternate a slightly lighter
// shade of the type color, so a 2W landing next to a 1W reads as two parts, not
// one fused piece. Same hue = same identity in the BOM; the lightened variants
// re-derive from the active palette (instruction OR custom filament colors).
const TILED_TYPES = new Set(['FootrailL', 'FootrailU', 'CoverL', 'CoverU', 'Bracket', 'Rail']);
const ALT_LIGHTEN = 0.16;
// The lighter alternate-tile shade is an INSTRUCTION-palette readability aid —
// once the user picks a real filament for the type (hand pick or preset), the
// tiles render UNIFORM in that color (Joey 2026-07-13: his all-black covers
// showed one black + one grey tile). Gate = the same test activeHex uses to
// resolve a custom color, so a type still on instruction colors keeps its
// two-shade tiling even while other types are customized.
const altLerp = type => ((previewLook || useCustom) && (previewLook ? previewLook.colors : customColors)[type] && !colorLocked(type)) ? 0 : ALT_LIGHTEN;
const altMaterials = {};
function altMatFor(type) {
  if (!altMaterials[type]) {
    const m = cloneMaterial(materials[type] || fallbackMat);
    m.color.set(activeHex(type)).lerp(new THREE.Color('#ffffff'), altLerp(type));
    altMaterials[type] = m;
  }
  return altMaterials[type];
}

let typeByNode = {}, partInfoByNode = {};
const propTypes = new Set();   // the types the build only shows (generate.js `prop`: the K-cups); filled where typeByNode is, and it only grows too

// GLB templates are cached across re-mounts — only newly-needed nodes load (e.g.
// turning magnet closure ON pulls in the clip/magnet GLBs the first time).
const templates = {}, arrived = {};   // arrived: read, and waiting for the mount to give them their materials (adoptTemplates)
async function loadTemplates(m) {
  const need = [...new Set(m.instances.map(i => i.node))].filter(n => !templates[n] && !arrived[n]);
  // A missing GLB used to reject the bare Promise.all and HANG the app on the
  // loading spinner forever (2026-07-25: classic 3H drawers on 115/240/270 —
  // the generator guards that gap now, but ANY future asset gap must fail as a
  // readable message, not a hang). Collect every failure and throw ONE error
  // naming the nodes; boot routes it to bootFail, regenerate to showBlocked.
  const missing = [];
  let lost = false;   // one of them is a file that did not come, not one that is not there (notThere)
  await Promise.all(need.map(async node => {
    try { arrived[node] = (await loader.loadAsync(partUrl(node))).scene; }
    catch (e) { missing.push(node); if (!notThere(e)) lost = true; }
  }));
  if (missing.length) {
    track('error:parts-missing'); // covers a real asset gap AND a failed fetch — both leave a broken studio
    /* and WHICH part (Joey 2026-12-22: the count alone never said which file was broken): error:part-missing:<node>, the
       generator's own node name (never a URL), each once a page so a retry does not count it again. Every part when five or
       fewer fail; more at once reads as the parts host or the network, not broken files, so that is one error:part-missing:many
       (a cap that kept the first few would never name a later file - Terra 01a2a061). "part-missing", not "parts-missing", so
       a dashboard that sums error:parts-missing still counts one per failure */
    const named = missing.slice().sort();
    if (named.length <= 5) for (const node of named) trackOnce('error:part-missing:' + String(node).replace(/[^A-Za-z0-9_.-]/g, '-').slice(0, 80));
    else trackOnce('error:part-missing:many');
    throw Object.assign(new Error(`part model${missing.length > 1 ? 's' : ''} missing from the library: ${missing.sort().join(', ')}`), { lost });
  }
}
function adoptTemplates() {
  for (const [node, root] of Object.entries(arrived)) {
    delete arrived[node];
    try { templates[node] = adoptTemplate(root, typeByNode[node], node); }
    catch (e) { throw new Error(`part model that could not be used: ${node} (${(e && e.message) || e})`); }
  }
}
// 2-zone parts (EdgeLabel body+grip) arrive as two primitives carrying named
// material stubs — the NAME is the zone tag, read once here and stamped on the
// mesh (clones inherit it). 'BODY' means "the part's main color" = the plain
// type key (so BOM chip / header swatch / presets all drive it). Material-free
// parts get an unnamed default → no zone.
function adoptTemplate(sceneRoot, type, node) {
  const mt = materialTypeOf(type, node);   // a cabinet door draws its own material (generate.js materialTypeOf)
  sceneRoot.traverse(o => {
    if (!o.isMesh) return;
    const zone = (o.material?.name && o.material.name !== 'BODY') ? o.material.name : '';
    if (zone) o.userData.zone = zone;
    // a Chevron face's strip rule: a door carries its own on the FACE material (GLB extras); a faceplate's is the table's
    if (zone === 'FACE') { const rule = o.material?.userData?.chevronRule || faceplateRule(node); if (rule) o.userData.chevronRule = rule; }
    o.material = baseMatFor(mt, zone);
  });
  // the same rule as the bed finish below: a face whose strips cannot be stamped draws in strip colour 1, it does not fail the load
  try { stampStrips(sceneRoot, node); }
  catch (e) { stripNodes.delete(node); console.warn(`[chevron strips] ${node}: ${(e && e.message) || e} - one colour`); }
  /* ⚠ A PART WHOSE BED FACES CANNOT BE STAMPED STAYS PLAIN, IT DOES NOT FAIL THE LOAD. This runs
     inside a mount (adoptTemplates), and a throw here would stop it halfway. Without the attribute the finish's contact weight reads
     0, so the part simply wears no finish. */
  try { stampBedFaces(sceneRoot, mt, node); }   // the MATERIAL type, so the stamp and the material ask the same pose
  catch (e) { console.warn(`[bed finish] ${node}: ${(e && e.message) || e} - left plain`); }
  /* the same rule for the cover edges: a template that cannot be stamped draws square edges, it does not fail the load
     (the shader reads a missing aSeam as a half-width of 0 and draws no edge) */
  if (SEAM_TYPES.has(type)) {
    try { stampSeams(sceneRoot); }
    catch (e) { console.warn(`[cover seams] ${node}: ${(e && e.message) || e} - left square`); }
  }
  skinMaps.adopt(node, sceneRoot);   // its baked top layer, fetched on the mount's sync while the tier is Very High (skinMaps)
  return sceneRoot;
}
/* aStrip: which Chevron strip each FACE triangle lies on (js/chevron-mix.js stripIdOf), for the strip colours. The strips
   are one material zone, so the rule says where each one is; per TRIANGLE, so the FACE geometry is de-indexed: 0..63 the
   bands left of the seam, 64..127 right of it. Sampled at the triangle's centre 0.3 mm inside the surface, so a strip's side
   wall reads as its own strip (the table's check sampled the same way). Per TEMPLATE, like aSeam: every instance of the
   node shares it. `stripNodes` keeps, per node, the bands its FACE uses on each side: the window the roll covers. */
const stripNodes = new Map();   // node -> { left: [bands], right: [bands] }
function stampStrips(root, node) {
  root.updateMatrixWorld(true);   // the template is not in the scene: its world IS the part frame
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3();
  const left = new Set(), right = new Set();
  let stamped = false;
  root.traverse(o => {
    const rule = o.isMesh && o.userData.chevronRule;
    if (!rule) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const pos = g.attributes.position, out = new Float32Array(pos.count);
    for (let t = 0; t + 2 < pos.count; t += 3) {
      a.fromBufferAttribute(pos, t).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, t + 1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, t + 2).applyMatrix4(o.matrixWorld);
      n.crossVectors(e.subVectors(b, a), f.subVectors(c, a)).normalize();
      const p = a.add(b).add(c).multiplyScalar(1 / 3).addScaledVector(n, -0.3);
      const id = stripIdOf(p.x, p.y, rule);
      out[t] = out[t + 1] = out[t + 2] = id;
      (id < MIX_BANDS ? left : right).add(id % MIX_BANDS);
    }
    g.setAttribute('aStrip', new THREE.BufferAttribute(out, 1));
    if (g !== o.geometry) { o.geometry.dispose(); o.geometry = g; }
    stamped = true;
  });
  if (stamped) stripNodes.set(node, { left: [...left].sort((x, y) => x - y), right: [...right].sort((x, y) => x - y) });
  else stripNodes.delete(node);
}
/* the cover edges' aSeam (js/cover-seam.js): x and the part's half-width, mm, in the part frame. Per TEMPLATE, like
   the bed-finish attributes, so every instance of the node shares it. */
function stampSeams(root) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  const v = new THREE.Vector3();
  const positions = meshes.map(o => {
    const pos = o.geometry.attributes.position, out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      out[3 * i] = v.x; out[3 * i + 1] = v.y; out[3 * i + 2] = v.z;
    }
    return out;
  });
  seamAttributes(positions).forEach((a, i) => meshes[i].geometry.setAttribute('aSeam', new THREE.BufferAttribute(a, 2)));
}
/* The bed-finish attributes for one part template - aBfMm (authored position in mm, shifted so the
   bed plane passes through 0 along the build axis) and aBfUv (the bed-plane coordinates the
   holographic pattern is pinned to); bed-finish.js says how they are read. Per TEMPLATE, so every
   instance of the node shares them. Skipped for a type with no confirmed print pose, whose material
   carries no finish.
   ⚠ THE AXIS IS THE NODE'S OWN. A faceplate node names its family and cannot change how it printed,
   so it is read from the name rather than from the build's current style - which it agrees with
   whenever the node is on screen, because the generator emits the family build.faceStyle names and
   a static-kit swap loads the new family's nodes before it shows them.
   ⚠ `type` IS THE MATERIAL TYPE (materialTypeOf): a cabinet door is stamped as a 'Door', with its own face-down pose,
   because that is the material it draws - stamped as a 'Faceplate' it would take the faceplate FAMILY's axis, and under
   Classic, Classic Pro and EdgeLabel its back would wear the finish (2026-11-21). A cabinet knob is a 'Knob', stamped
   with the knobs' own pose (generate.js PLATE_POSE 'knob', 2026-11-27): as a 'Handle' its node has no handle key, and
   handlePoseNow would have answered for it. */
const faceFamilyOfNode = node => (node && FACEPLATE_STYLES.find(s => node.startsWith(s.node('')))?.key) || null;
function stampBedFaces(root, type, node) {
  const axis = type
    ? buildAxisForType(type, faceFamilyOfNode(node) || faceStyleNow(), handlePoseKey(node) || handlePoseNow(), doorPoseKey(node) || doorPoseNow())
    : null;
  if (!axis) return;
  root.updateMatrixWorld(true);   // the template is not in the scene: its world IS the part frame
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  const v = new THREE.Vector3();
  const positions = meshes.map(o => {
    const pos = o.geometry.attributes.position, out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);   // de-quantised, node transform applied: mm
      out[3 * i] = v.x; out[3 * i + 1] = v.y; out[3 * i + 2] = v.z;
    }
    return out;
  });
  const { mm, uv } = bedFaceAttributes(positions, axis, HOLO_TILE_MM);
  meshes.forEach((o, i) => {
    o.geometry.setAttribute('aBfMm', new THREE.BufferAttribute(mm[i], 3));
    o.geometry.setAttribute('aBfUv', new THREE.BufferAttribute(uv[i], 2));
    o.geometry.userData.bedAxis = axis;
  });
}

// ---------- instances ----------
const instances = new Map(); // id -> { cfg, group, staged, alt }
let tileSeen = {};           // per-type tile counter — every second tile shades lighter
function buildInstances() {
  for (const inst of instances.values()) scene.remove(inst.group); // tear down a previous mount
  instances.clear();
  caseOwnerCache = null;   // the case index -> unit map follows the mount
  clearSelOutline(); setHoverRegion(null);   // the hull references the old meshes
  tileSeen = {};
  for (const cfg of manifest.instances) {
    const group = new THREE.Group();
    group.add(templates[cfg.node].clone(true));
    // yaw (about Y) covers most parts; rot = [rx,ry,rz] degrees adds pitch/roll
    // for the few that need it (under-table screws stand UP into the surface)
    const rot = cfg.rot || [0, cfg.yaw || 0, 0];
    group.rotation.set(THREE.MathUtils.degToRad(rot[0]), THREE.MathUtils.degToRad(rot[1]), THREE.MathUtils.degToRad(rot[2]));
    group.visible = false;
    group.userData.instanceId = cfg.id;
    scene.add(group);
    const type = typeByNode[cfg.node];
    let alt = false;
    if (TILED_TYPES.has(type)) {
      const n = tileSeen[type] = (tileSeen[type] || 0) + 1;
      alt = n % 2 === 0; // tiles are emitted in spatial order, so neighbors alternate
      if (alt) group.traverse(o => { if (o.isMesh) o.material = altMatFor(type); });
    }
    instances.set(cfg.id, { cfg, group, staged: !!cfg.stage, alt });
  }
  if (blankState.on) hideForBlank();   // a rebuild while the record is empty (a theme or quality change) stays blank
}
/* THE BLANK SLATE (2026-12-07): a record with no units has no manifest, so the scene keeps the last build it could
   mount (at boot, a stand-in starter unit: app.js) and its meshes move to a layer no camera reads. Layers, not
   `visible`: sixteen places set a group's visibility as the steps turn, the shadow pass tests layers against the view
   camera's, the reflection's and the outline's cameras read layer 0 or 1, and a ray reads layer 0, so nothing draws,
   shadows or picks, while the hidden cases still give the "+" spots their place in the world (spotWorld). Leaving
   blank is a rebuild on a record with units (updateBuild), whose new meshes are on layer 0 again. */
const BLANK_LAYER = 30, BLANK_MASK = (1 << BLANK_LAYER) | 0;
function hideForBlank() { for (const inst of instances.values()) inst.group.traverse(o => { if (o.layers.mask !== BLANK_MASK) o.layers.mask = BLANK_MASK; }); }
/* and it STAYS hidden: layers are per object, and meshes join an instance's group after the mount (a label's words once
   their font has loaded, a chip drawer's chips, a handle style put back at the end of a regenerate), each born on layer 0.
   So while the stage is blank the render loop puts the layer back every few ticks; a walk that writes nothing when
   nothing joined (Sol 01a253a7) */
let blankTick = 0;
function keepBlank() { if (blankState.on && ++blankTick % 6 === 0) hideForBlank(); }
function setBlank(on) {
  on = !!on;
  if (on && ownVeil) hideBlocked();   // no units: no part is waited for
  if (on === blankState.on) return;
  blankState.on = on;
  if (on) { setSelected(null); hideForBlank(); }
  else for (const inst of instances.values()) inst.group.traverse(o => { o.layers.set(0); });
  ao.rev++; markShadowDirty(); invalidateFrame();   // the occlusion and grounding passes cache per scene revision: a layer move must count as one
}
/* ---- label text (PROTOTYPE, 2026-10-01) ----------------------------------------------------------------------
   Each EdgeLabel label shows the words its drawer is named in the planner, built by the label generator's own code
   (label-text.js -> js/vendor/edgelabel-core.js), icon included. The words are the planner unit's `label`; a label
   instance rides its drawer (`rides`), and the
   drawer body carries the unit's id (`owner`), so the chain needs nothing new from the generator. The text is a child of
   the label's INNER child, so it rides the drawer, the removal ritual and every fade with the label, and it is its own
   colour zone (TEXT): applyState and every fade paint it through materialFor like any zoned part, and the identify card
   offers Body and Text chips for free. Static kits (no `build`) and the ?part= previews show none. */
const LABEL_TEXT_ZONE = 'TEXT';
const LABEL_MESH_NAMES = new Set(['LabelText', 'LabelBadge', 'LabelPiece']);   // what clearLabelText takes off a label
let labelTextTok = 0;
// the planner unit a label instance belongs to: label -> rides -> drawer -> owner -> build.placed
function labelUnitFor(inst) {
  if (!build || !Array.isArray(build.placed)) return null;
  const owner = instances.get(inst.cfg.rides)?.cfg.owner;
  return owner == null ? null : (build.placed.find((p) => p.id === owner) || null);
}
function labelTextFor(inst) {
  const u = labelUnitFor(inst);
  return (u && typeof u.label === 'string') ? u.label.trim() : '';
}
/* ---- part labels and colour stripes (2026-10-10, Joey: part labels in 3D must match the Label Studio, stripes included,
   and any custom label can carry a stripe). label-look.js reads which drawer wears what off the build's label list;
   label-text.js loads the Label Studio's own part-label files (only when a build has a part label or a stripe) and builds:
   - a PART label's ink - the words and the screw / nut drawing the Label Studio lays out - on the TEXT zone, in place of the
     words label-core.js would lay out from the drawer's mirror;
   - a STRIPE: the label body cut into base / band / accent pieces. The base piece is the label's Body (the plain zone, so it
     keeps every finish the Body material has); the band and accent pieces are zones of their own (label-look.js
     stripePieceZone): a meaning's ('STRIPE@sky-blue') is drawn in the spool the build's label palette gives it, any other
     colour ('STRIPE#hex') in its own hex (activeHex). Neither is a part colour pick: no identify-card chip. The GLB's
     own body mesh is hidden while the pieces stand in for it (two coincident skins would z-fight) and shown again when the
     stripe goes (clearLabelText). A label with neither draws exactly what it drew before: no file loads, no mesh changes. */
let labelPartsBroken = false;   // the part-label files failed to load once: the words stand in for the rest of the page's life
const lookNeedOf = (look) => !look ? null : look.kind === 'part' ? { layout: true, bands: true } : { layout: false, bands: true };
const needsLoad = (need) => !!need && (need.layout || need.bands) && !labelPartsBroken && !labelPartsReady(need);
// the part-label files, loaded once; a failure is said once and leaves the words on screen
function loadLabelPartsOnce(need) {
  return loadLabelParts(need).catch((e) => {
    labelPartsBroken = true;
    console.warn(`[label text] ${(e && e.message) || e} - part labels and colour stripes are shown as plain labels`);
  });
}
/* A Classic Pro label has ONE stripe position since 2026-10-28, the bottom edge between its two slits (the Label Studio's
   rule, label-hardware.js): any stripe a label carries there - a typed label's 'end', a part label's setting - is drawn at
   the bottom; a label with none stays plain. A part label is laid out on Classic Pro's own face less that stripe. */
function labelLookFor(inst, words) {
  const u = labelUnitFor(inst);
  const look = u ? labelLookOf(build, u, words) : null;
  return look && look.position && LABEL_TYPE_OF_NODE[inst.cfg.node] === 'classicpro' ? { ...look, position: 'bottom' } : look;
}
function attachLabelTexts() {
  const tok = ++labelTextTok;   // a later mount supersedes a font load still in flight for this one
  if (IS_PART || !build) return;
  const list = [...instances.values()].filter((i) => LABEL_TEXT_NODES.has(i.cfg.node) && labelTextFor(i));
  if (!list.length) return;
  const need = labelLookNeeds(build);
  /* the meshes went in: shade, shadow and settle again, in this branch as in the loading one below. Without it a
     regenerate that changed only the BOM (a part label with a stripe placed: the same instances, the same step) left
     the accumulation key and the idle gate's signature untouched, so on a Very High tier the accumulated image stayed
     the one from before the label, and the label showed only when the NEXT placement's setLabels invalidated a frame
     (Joey 2026-10-20: "they didn't show up until i dragged and dropped the next one ... the third one ... won't show up
     at all"; Terra 01a15aaa). Tiers without the accumulation drew the keepalive frame straight and never showed it. */
  if (labelFontReady() && !needsLoad(need)) { placeLabelTexts(list); ao.rev++; markShadowDirty(); invalidateFrame(); return; }
  Promise.all([loadLabelFont(), needsLoad(need) ? loadLabelPartsOnce(need) : null]).then(() => {
    if (tok !== labelTextTok) return;
    placeLabelTexts(list);
    // the parts were already on screen: shade, shadow and settle again with the text in place
    ao.rev++; markShadowDirty(); invalidateFrame();
  }).catch((e) => console.warn(`[label text] ${(e && e.message) || e} - labels left blank`));
}
function placeLabelTexts(list) {
  for (const inst of list) { const u = labelUnitFor(inst); placeLabelText(inst, labelTextFor(inst), u?.labelBadge, labelUploadFor(build, u), labelLookFor(inst)); }
}
/* ---- the chips in a chip drawer (2026-11-09, Joey: "add some chips that show when the drawer is open, chips for each color
   used in the build and material label chip to organize the different materials used") ---------------------------------
   Every Filament Sample Chip Drawer holds a chip in each filament the build is printed in, behind a title piece per
   material; js/chip-fill.js lays them out on the release's comb. They are children of the drawer body's own (template)
   child, as the label text is of a label's, so every peek, pull and glide carries them. Their materials are their own:
   the stage's per-part painting (materialFor, on every step, fade and highlight) walks every mesh in an instance and would
   paint them the drawer's colour, so each chip mesh pins its material (pinChipMaterial). Rebuilt on every palette change,
   which is where a colour or a filament name moves. The planner's static kits and the ?part= previews show none. */
const CHIP_DRAWER_NODE = /^(Classic|Decor)ChipDrawer_(\d+)-1W-05H$/;
const CHIPS_OFF = new URLSearchParams(location.search).get('chips') === 'off';   // ?chips=off: the empty drawers, for comparison
const chipTitleTex = new Map();   // one canvas per material word, shared by every drawer
let chipTpl = null, chipTplLoading = null, chipFillTok = 0;
const chipTitleTexture = (word) => chipTitleTex.get(word) || chipTitleTex.set(word, titleTexture(THREE, word)).get(word);
function pinChipMaterial(o) {
  const mat = o.material;
  Object.defineProperty(o, 'material', { get: () => mat, set: () => {}, configurable: true });
}
/* the chip's geometry and its transform inside FilamentChip.lib.glb, loaded once (every collection's folder has the file) */
function loadChipTemplate() {
  if (chipTpl) return Promise.resolve(chipTpl);
  return chipTplLoading || (chipTplLoading = loader.loadAsync(`${PARTS_BASE}FilamentChip.lib.glb`).then((gltf) => {
    gltf.scene.updateMatrixWorld(true);
    let mesh = null;
    gltf.scene.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
    if (!mesh) throw new Error('FilamentChip.lib.glb has no mesh');
    return (chipTpl = { geometry: mesh.geometry, matrix: mesh.matrixWorld.clone() });
  }).finally(() => { chipTplLoading = null; }));
}
/* the build's filaments, exactly as Colors counts them ("5 filaments used"): filamentsInBuild walks every placed part's
   regions through the unit's own picks, the label stripes and a look being shown; a region with no filament picked (the
   instruction colours) is its colour alone, once. Each carries the catalogue's material (materialOfFilament). */
function buildFilaments() {
  const fc = filamentsInBuild(previewLook || null);
  const out = fc.filaments.map((f) => ({ hex: f.hex, name: f.name === f.hex ? null : f.name, material: f.material || null, keys: f.keys }));
  /* a region with nothing picked is its colour alone - but a colour and a MATERIAL: a bare TPU foot in a picked PLA part's
     colour is still a TPU chip behind a TPU title (Sol 01a1c166). Colors' count merges them by colour alone. */
  const id = (e) => `${e.hex.toLowerCase()}|${chipMaterialOf(e) || 'PLA'}`;
  const worn = new Set(out.map(id));
  for (const u of fc.unpicked) {
    const e = { hex: u.hex, name: null, material: null, keys: [u.key] };
    if (worn.has(id(e))) continue;
    worn.add(id(e));
    out.push(e);
  }
  return out;
}
/* the feet are TPU whatever the palette says (tpuFeet), so a bare foot colour is TPU too; anything else unnamed is PLA */
function chipMaterialOf(e) { return e.material || (e.keys.some((k) => k.split(':')[0] === 'Foot') ? 'TPU' : null); }
/* ---- the K-cups' foil lids (2026-12-08; js/kcup-lid.js has Joey's words and the drawings) --------------------------------
   A disc on the rim of every cup an insert shows, wearing a blend's lid; one cup in a build wears the GEN2 one. The cups
   are props (never billed, never picked), and so are their lids: children of the cup's own group, so every pull and glide
   of the drawer carries them. Like a chip, a lid pins its material, because the stage's per-part painting walks every
   mesh of an instance and would paint it the cup's colour; so a lid does not fade with its cup in a guide step, it is
   there when the cup is. One texture and one material per design, made once and kept across mounts. The ?part= previews
   show none. ?lids=off: the plain cups, for comparison. A build's rare lid follows its id (kcup-lid.js rareFor);
   ?lidseed=<words> stands in for the id, to see a rare one or to hold a test still. */
const CUP_LIDS_OFF = new URLSearchParams(location.search).get('lids') === 'off';
const CUP_LID_SEED = new URLSearchParams(location.search).get('lidseed');
const CUP_RIM = { y: 44.0, r: 24.9 };   // the cup's rim in its own frame (derive_glass_top.py kcup(): a 51 mm rim, 44 mm tall)
let cupLidKit = null, cupLidTok = 0;   // { geo, mat(design) }, a promise once asked for
function cupLidAssets() {
  if (cupLidKit) return cupLidKit;
  const logo = async ([key, url]) => {
    // the file's text with a size written in (kcup-lid.js sizedSvg), as a data: address: an SVG with only a viewBox is not
    // drawn onto a canvas by every browser
    try {
      const text = sizedSvg(await (await fetch(assetUrl(url))).text());
      const im = new Image(); im.decoding = 'async';
      await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text); });
      return [key, im];
    } catch { return [key, null]; }   // a lid without its logo keeps its words
  };
  // (a browser with no Font Loading API draws in whatever the page has by then: a throw here would not be a promise's to catch, Terra 01a25885)
  const fonts = document.fonts && document.fonts.load ? Promise.all(LID_FONTS.map((f) => document.fonts.load(f).catch(() => null))) : Promise.resolve([]);
  return (cupLidKit = Promise.all([Promise.all(Object.entries(LID_LOGOS).map(logo)), fonts]).then(([pairs]) => {
    const logos = Object.fromEntries(pairs), mats = cupLidMats;
    const geo = new THREE.CircleGeometry(CUP_RIM.r, 64); geo.rotateX(-Math.PI / 2);
    // the foil's wrinkles (kcup-lid.js lidWrinkles): one normal map for every lid, under the print and under the gloss
    const WR = 512, wcv = document.createElement('canvas'); wcv.width = wcv.height = WR;
    wcv.getContext('2d').putImageData(new ImageData(lidNormals(lidWrinkles(WR), WR), WR, WR), 0, 0);
    const wrinkles = new THREE.CanvasTexture(wcv); wrinkles.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const mat = (design) => {
      if (mats.has(design.id)) return mats.get(design.id);
      const cv = document.createElement('canvas'); cv.width = cv.height = LID_SIZE;
      drawLid(cv.getContext('2d'), design, logos);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      /* LAMINATED FOIL (Joey: "can the k-cups have a gloss sheen like a laminated foil?"): a clear coat over the printed
         foil, so the room and the lights show in it as a glossy film while the print under it keeps its own softer shine.
         Little enough metal to keep its colour on Fast, which has no environment to reflect. */
      const m = new THREE.MeshPhysicalMaterial({ map: t, metalness: CUP_LID_METAL.none, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08,
        normalMap: wrinkles, normalScale: new THREE.Vector2(0.6, 0.6), clearcoatNormalMap: wrinkles, clearcoatNormalScale: new THREE.Vector2(0.35, 0.35) });
      m.userData.cupLid = design.id;
      mats.set(design.id, m); tuneCupLids(); return m;
    };
    return { geo, mat };
  }).catch((e) => { cupLidKit = null; throw e; }));
}
/* does the build already wear a Club design, apart from the insert the cups stand in (which is the Club's coffee kit's own,
   so it would make every build with cups one): a Club faceplate on a Decor drawer, a Club door on a cabinet, or glass on top */
const CLUB_STYLES = new Set(['edgelabel', 'classicpro', 'chevron']);
function clubInBuild() {
  if (!build || !Array.isArray(build.placed)) return false;
  if (CLUB_STYLES.has(build.faceStyle) && build.placed.some((u) => u.fill === 'decor')) return true;
  if (CLUB_STYLES.has(build.doorStyle) && build.placed.some((u) => u.fill === 'cabinet')) return true;
  return [...instances.values()].some((i) => i.cfg.type === 'CoverGlass' || /^GlassTopCover_/.test(i.cfg.node));
}
function attachCupLids() {
  const tok = ++cupLidTok;
  if (IS_PART || CUP_LIDS_OFF) return;
  const cups = [...instances.values()].filter((i) => i.cfg.type === 'KCup');   // in the order the generator shows them
  if (!cups.length) return;
  cupLidAssets().then(({ geo, mat }) => {
    if (tok !== cupLidTok) return;   // a later mount took over
    const seed = CUP_LID_SEED != null ? CUP_LID_SEED : (build && build.buildId) || null, club = clubInBuild();
    cups.forEach((inst, k) => {
      if (inst.group.children.some((o) => o.userData.cupLid)) return;
      const design = lidDesignAt(k, seed, { club });
      const lid = new THREE.Mesh(geo, mat(design));
      lid.position.y = CUP_RIM.y + 0.08; lid.rotation.y = THREE.MathUtils.degToRad(lidTurnAt(k));
      lid.userData.cupLid = design.id; lid.receiveShadow = true;
      lid.raycast = () => {};   // an illustration: never what a click or a hover lands on
      pinChipMaterial(lid);
      inst.group.add(lid);
    });
    ao.rev++; markShadowDirty(); invalidateFrame();
  }).catch((e) => console.warn(`[cup lids] ${(e && e.message) || e} - the cups stay plain`));
}
function clearChipFill(inst) {
  const body = inst.group.children[0];
  if (!body) return;
  for (const o of [...body.children]) {
    if (!o.userData.chipFill) continue;
    body.remove(o);
    o.traverse((m) => { if (m.isMesh) { if (m.isInstancedMesh) m.dispose(); if (m.geometry !== chipTpl?.geometry) m.geometry.dispose(); m.material.dispose(); } });
  }
}
function attachChipFills() {
  const tok = ++chipFillTok;
  if (IS_PART || !build || CHIPS_OFF) return;
  const list = [...instances.values()].filter((i) => CHIP_DRAWER_NODE.test(i.cfg.node));
  if (!list.length) return;
  loadChipTemplate().then(() => {
    if (tok !== chipFillTok) return;   // a later mount or repaint took over
    const groups = chipFillGroups(buildFilaments(), chipMaterialOf);
    for (const inst of list) {
      const [, style, L] = inst.cfg.node.match(CHIP_DRAWER_NODE);
      const body = inst.group.children[0];
      if (!body) continue;
      clearChipFill(inst);
      const front = new THREE.Box3().setFromObject(templates[inst.cfg.node]).max.z;
      const layout = chipFillLayout(groups, CHIPS.slotsPerLane[L]);
      body.add(buildChipFill(THREE, { chip: chipTpl, style, front, pitch: CHIPS.pitch[L], layout, textFor: chipTitleTexture,
        pinMaterial: pinChipMaterial }));
    }
    ao.rev++; markShadowDirty(); invalidateFrame();
  }).catch((e) => console.warn(`[chip fill] ${(e && e.message) || e} - chip drawers left empty`));
}
/* One label's meshes: its text + badge from its words, its badge (absent = predicted) and the build's style - label-spec.js
   checks both - or, for a PART label (`look`, label-look.js), the Label Studio's part-label ink; plus a stripe's body pieces.
   Returns labelGeometry's result (its `fits` is the generator's own verdict), the part label's ({ part: true, fits: true }),
   or null when there is nothing to print. Clears the label first, so placing twice never doubles it. */
function placeLabelText(inst, text, badge, upload, look) {
  clearLabelText(inst);
  if (!text) return null;
  let t = null, pieces = null;
  const type = LABEL_TYPE_OF_NODE[inst.cfg.node] || 'edgelabel';   // its label core and frame (label-text.js)
  if (look && look.kind === 'part') {
    const p = partLabelGeometry(look.item, look.position, type);   // null: not loaded, or the part item cannot print - the words stand in
    if (p) { t = { parts: p.parts, fits: true, shown: p.shown, badge: null, part: true }; pieces = p.pieces; }
  }
  if (!t) {
    t = labelGeometry(text, badge, build.labelStyle, upload, type);
    if (!t) return null;
    if (look && look.kind === 'stripe') pieces = stripeGeometry(look.colours, look.position, type);
  }
  const inner = inst.group.children[0];
  if (!t.fits) console.warn(`[label text] "${t.shown}" overflows the label even at the 3 mm floor (the generator warns too)`);
  // shadows follow the label's own meshes (the tier decides those flags; this copies them)
  let cast = false; inner.traverse((o) => { if (o.isMesh && o.castShadow) cast = true; });
  // the text and the badge print in the same second filament (the generator's 3MF puts both on extruder 2): one zone
  for (const p of t.parts) {
    const mesh = new THREE.Mesh(p.geo, materialFor(inst, false, LABEL_TEXT_ZONE));
    mesh.name = p.part === 'badge' ? 'LabelBadge' : 'LabelText';
    mesh.userData.zone = LABEL_TEXT_ZONE;
    mesh.userData.labelText = t.shown;
    if (p.part === 'badge') mesh.userData.labelBadge = t.badge;
    if (p.part === 'ink') mesh.userData.partLabel = true;
    mesh.castShadow = cast; mesh.receiveShadow = cast;
    inner.add(mesh);
  }
  if (pieces) placeLabelPieces(inst, inner, pieces, cast);
  return t;
}
/* A stripe's body pieces onto the label, in place of the GLB's own body mesh (hidden, and marked so clearLabelText shows it
   again). The base piece wears the Body zone; a band or accent piece its meaning's spool or its own colour (stripePieceZone),
   or the Body when its slot is unassigned (hex null - printed in the base colour, as the Label Studio prints it). */
function placeLabelPieces(inst, inner, pieces, cast) {
  stampPieceBedFaces(inst, pieces.map((p) => p.geo));
  for (const o of inner.children) if (o.isMesh && !LABEL_MESH_NAMES.has(o.name) && o.visible) { o.visible = false; o.userData.stripeHidden = true; }
  for (const p of pieces) {
    const zone = stripePieceZone(p.colour, p.hex);
    const mesh = new THREE.Mesh(p.geo, materialFor(inst, false, zone));
    mesh.name = 'LabelPiece';
    if (zone) mesh.userData.zone = zone;
    mesh.userData.labelPiece = p.piece;
    mesh.castShadow = cast; mesh.receiveShadow = cast;
    inner.add(mesh);
  }
}
/* The build-plate finish's attributes on the stripe pieces, computed as stampBedFaces computes them for the label's own GLB
   (the three pieces together ARE the label body, so they share its bed plane and its pattern scale). Per geometry - the
   pieces are shared by every label with the same stripe position and pattern - and again only when the build axis moves. */
function stampPieceBedFaces(inst, geos) {
  const type = typeByNode[inst.cfg.node], node = inst.cfg.node;
  const axis = type ? buildAxisForType(type, faceFamilyOfNode(node) || faceStyleNow(), handlePoseKey(node) || handlePoseNow()) : null;
  if (!axis || geos.every((g) => g.userData.bedAxis && g.userData.bedAxis.every((v, i) => v === axis[i]))) return;
  try {
    const { mm, uv } = bedFaceAttributes(geos.map((g) => g.attributes.position.array), axis, HOLO_TILE_MM);
    geos.forEach((g, i) => {
      g.setAttribute('aBfMm', new THREE.BufferAttribute(mm[i], 3));
      g.setAttribute('aBfUv', new THREE.BufferAttribute(uv[i], 2));
      g.userData.bedAxis = axis;
    });
  } catch (e) { console.warn(`[bed finish] label stripe: ${(e && e.message) || e} - left plain`); }
}
/* Take a label's text, badge and stripe meshes off, and show its own body again. ⚠ Their geometries are NOT disposed:
   labelGeometry / partLabelGeometry / the stripe pieces are cached by key and shared - two drawers named the same share one
   BufferGeometry - so disposing one here would free the other label's buffers (and the cache's) for three to re-upload on
   the next draw. The caches own the geometries; this only owns the meshes. */
function clearLabelText(inst) {
  const inner = inst.group.children[0];
  if (!inner) return;
  for (const o of [...inner.children]) if (LABEL_MESH_NAMES.has(o.name)) inner.remove(o);
  for (const o of inner.children) if (o.userData.stripeHidden) { o.visible = true; delete o.userData.stripeHidden; }
}
/* Rebuild ONE label's text in place - a keystroke in the card, a badge pick, a relayed edit. `draft` ({ text, badge }) shows
   words the card is still typing without writing them into `build` (that happens at commit); without it the unit's stored
   words are shown. No regenerate(): the manifest does not depend on label text, and regenerate() deselects, which would
   close the card under the user's cursor. The selected label keeps its glow (the new meshes come out of materialFor plain,
   refreshSelHighlight re-applies the highlight to the whole group). Returns labelGeometry's result, or null. */
function refreshLabelText(inst, draft) {
  if (IS_PART || !build || !instances.has(inst.cfg.id) || !LABEL_TEXT_NODES.has(inst.cfg.node)) return null;
  const text = draft ? cleanLabelText(draft.text) : labelTextFor(inst);
  // the badge is ALWAYS the unit's live one - a draft carries only the words, so a badge the planner changes while the
  // user is mid-word shows at once under the draft instead of the badge the draft was started with (Sol 01a0fffd, 4)
  const unit = labelUnitFor(inst);
  const badge = unit?.labelBadge, upload = labelUploadFor(build, unit);   // a drawer's uploaded icon lives in the label list
  // a part label or a stripe (label-look.js), for the words on screen: a draft that is no longer the part label's own words
  // shows as an ordinary label, as the planner would make it
  const look = text ? labelLookFor(inst, text) : null;
  const need = lookNeedOf(look);
  if (text && (!labelFontReady() || needsLoad(need))) {
    // first label (or first part label / stripe) on this page: load once, then redraw EVERY label - not only this one, as a
    // second label waiting on the same load would otherwise never be drawn - the card's draft included. Only a remount
    // (attachLabelTexts) supersedes it.
    const tok = labelTextTok;
    Promise.all([loadLabelFont(), needsLoad(need) ? loadLabelPartsOnce(need) : null]).then(() => {
      if (tok !== labelTextTok) return;
      refreshLabelTexts();
      renderLabelEditorState();
    }).catch((e) => console.warn(`[label text] ${(e && e.message) || e} - labels left blank`));
    return null;
  }
  clearLabelText(inst);
  const t = text ? placeLabelText(inst, text, badge, upload, look) : null;
  if (selectedId === inst.cfg.id) refreshSelHighlight();
  ao.rev++; markShadowDirty(); invalidateFrame();
  return t;
}
/* Every label at once - a set-wide style change, or a relayed layout that changed only labels. The card's draft (if any)
   stays on screen: its label is refreshed WITH the draft, the others from `build`. */
function refreshLabelTexts() {
  if (IS_PART || !build) return;
  sceneRev++;   // the label meshes change in place, with no new manifest: the look cards re-snapshot
  for (const inst of instances.values()) {
    if (!LABEL_TEXT_NODES.has(inst.cfg.node)) continue;
    refreshLabelText(inst, labelEdit && labelEdit.inst === inst ? labelEdit.draft : undefined);
  }
}
function basePos(inst, staged) {
  const p = new THREE.Vector3(...inst.cfg.pos);
  if (staged && inst.cfg.stage) p.add(new THREE.Vector3(...manifest.stages[inst.cfg.stage]));
  return p;
}

/* THE MOUNTING FRAME (2026-10-25, the Done scene's wall and under-table builds): where the build meets what it hangs on,
   in stage mm, as fitWall and fitSurface measure it - a wall build's back plane (the case backs, its screw tips left
   out), an under-table build's rail tops and rail fronts (the desk's underside and its front edge). The room scene puts
   its own wall and desk there (stage.mountFrame). */
const mountGeom = { backZ: null, underY: null, frontZ: null };

// size the wall backdrop to the assembled build + a margin, sitting just behind
// it — a "mounting surface" that reads as sized to the kit, not an infinite wall.
function fitWall() {
  if (!isWallBuild) return;
  const box = new THREE.Box3(), one = new THREE.Box3();
  for (const inst of instances.values()) {
    if (inst.cfg.node.startsWith('WoodScrew')) continue; // screw tips sink INTO the wall — ignore for sizing
    inst.group.position.copy(basePos(inst, false));
    inst.group.updateMatrixWorld(true);
    one.setFromObject(inst.group);
    if (!one.isEmpty()) box.union(one);
  }
  if (box.isEmpty()) return;
  mountGeom.backZ = box.min.z;
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  // Sized from the build's bounding SPHERE, not its box + 90 mm (2026-08-23):
  // at the tour's fit framing a box-plus-margin plane showed all four edges
  // and read as a dark board hung behind the model. MEASURED at the tour's
  // final 3/4 preset on a 1440x791 canvas: 6R wide still showed the left
  // edge (the camera sits to the right), 8R cleared it by 18 px, 10R by 165;
  // 7R tall centred ONE RADIUS BELOW the build clears top and bottom - a wall
  // runs down to the floor, not up into the air. Zoom out and the edges
  // return, which is fine for a "mounting surface". The behind-the-wall hide
  // rule (render loop) is what keeps orbiting free, not the plane's size.
  const R = size.length() / 2, margin = 90;
  const w = Math.max(size.x + margin * 2, R * 10), h = Math.max(size.y + margin * 2, R * 7);
  wall.geometry.dispose();
  wall.geometry = new THREE.PlaneGeometry(w, h);
  wall.position.set(ctr.x, ctr.y - R, box.min.z - 2); // just behind the case backs / bracket
  if (PAINT_PROC) paintU.uGrain.value = Math.max(0.05, (R * 2 / 450) * paintU.grainK);   // the computed paint's grain: about two pixels at the fitted view (never 0: ?pg=0 would divide by it)
  if (wallPaint) { wallPaint.map.repeat.set(w / wallPaint.tile, h / wallPaint.tile); wallPaint.bump.repeat.set(w / wallPaint.grainTile, h / wallPaint.grainTile); }   // the lit wall's paint, the same grain on any size of wall
}

// size the surface slab to the assembled build + margin, its underside resting
// on the rail tops (the screws poke INTO the wood — excluded from sizing, same
// as the wall excludes its screw tips). The slab's FRONT edge sits flush with
// the rail fronts — the kit mounts at a desk's front edge, so drawers (and
// their handles) poke out past it; margins only on the back and sides.
let surfaceUnderY = 0;
function fitSurface() {
  if (!isUnderTableBuild) return;
  const box = new THREE.Box3(), rails = new THREE.Box3(), one = new THREE.Box3();
  for (const inst of instances.values()) {
    if (inst.cfg.node.startsWith('WoodScrew')) continue;
    inst.group.position.copy(basePos(inst, false));
    inst.group.updateMatrixWorld(true);
    one.setFromObject(inst.group);
    if (one.isEmpty()) continue;
    box.union(one);
    if (inst.cfg.node.startsWith('UnderTableRail')) rails.union(one);
  }
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  // back + side margins from the bounding sphere (see fitWall): the desk runs
  // off the frame instead of ending 90 mm past the cases. The FRONT edge is
  // still flush with the rail fronts - that edge is the product's own claim.
  const R = size.length() / 2, margin = Math.max(90, R * 4);
  surfaceUnderY = box.max.y;
  const front = rails.isEmpty() ? box.max.z : rails.max.z; // rail front = the desk edge
  mountGeom.underY = surfaceUnderY; mountGeom.frontZ = front;
  const depth = (front - box.min.z) + margin;              // margin on the back only
  surface.geometry.dispose();
  surface.geometry = WALL_LIT ? bevelSlab(size.x + margin * 2, 25, depth, 0.5) : new THREE.BoxGeometry(size.x + margin * 2, 25, depth);
  surface.position.set(ctr.x, surfaceUnderY + 12.5, front - depth / 2);
  // the lit slab's paint: the bevelled slab's UVs are millimetres (ExtrudeGeometry's), so one tile is 1 / tile of a unit
  if (wallPaint) { wallPaint.smap.repeat.set(1 / wallPaint.tile, 1 / wallPaint.tile); wallPaint.sbump.repeat.set(1 / wallPaint.grainTile, 1 / wallPaint.grainTile); }
  if (WALL_LIT) { slabEdges.geometry.dispose(); slabEdges.geometry = new THREE.EdgesGeometry(surface.geometry, 25); }   // the ghost table's outline
}
/* THE SLAB'S EDGES CATCH THE LIGHT (Joey, 2026-12-11: "very slightly bevel the top and bottom edge of the table so that it can
   grab light differently"; 0.5 mm, his size; with the lit wall, ?wall=lit): the footprint extruded through its thickness with a `b` mm chamfer on
   the top and bottom edges all round, laid flat and centred like the box it replaces. The footprint is unchanged, so the
   front edge stays flush with the rail fronts */
function bevelSlab(w, t, d, b) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + b, -d / 2 + b); shape.lineTo(w / 2 - b, -d / 2 + b); shape.lineTo(w / 2 - b, d / 2 - b); shape.lineTo(-w / 2 + b, d / 2 - b); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: t - 2 * b, steps: 1, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2);                  // the extrusion (z, from -b to t - b) stands up as y
  g.translate(0, -(t / 2 - b), 0);         // centred on its thickness, as a BoxGeometry is (ExtrudeGeometry's own normals: flat per face)
  return g;
}

// build bounding sphere, for aspect-aware "fit to view" camera framing (so
// whole-build shots fill the frame on any aspect, not just tall/square ones)
let buildCenter = new THREE.Vector3(), buildRadius = 400;
const assembledBox = new THREE.Box3(); // final-state extents, wood screws excluded — feeds the W/H/L dimension callouts
function computeBounds() {
  const box = new THREE.Box3();
  assembledBox.makeEmpty();
  for (const inst of instances.values()) {
    inst.group.position.copy(basePos(inst, false));
    inst.group.updateMatrixWorld(true);
    if (inst.styleHidden) continue; // style-suppressed (handles under an EdgeLabel plate) — not part of the build
    box.expandByObject(inst.group);
    // screws sink INTO the mounting surface (wall/wood) — not part of the
    // build's physical envelope (same rule as fitWall/fitSurface). FEET DO
    // count, and both kinds do: the bought adhesive foot is the printed one
    // without its dovetail rail, and that rail lives INSIDE the case, so a
    // build stands at the same height either way and the published envelope
    // has to say so. (It briefly did not - 2026-08-21 to -22.)
    if (!inst.cfg.node.startsWith('WoodScrew')) assembledBox.expandByObject(inst.group);
  }
  markShadowDirty();   // every part was just moved to its final place
  if (!box.isEmpty()) {
    box.getCenter(buildCenter);
    buildRadius = box.getSize(new THREE.Vector3()).length() / 2; // ≈ bounding-sphere radius
  }
}
// distance at which a bounding sphere of radius R fits BOTH the vertical and
// horizontal FOV — the max keeps it uncropped on wide (fills height) and narrow
// (fills width) viewports alike.
function fitDistanceFor(R, fovDeg) {
  // frame with the fov the shot will END at (presets default to 40) — reading
  // the live camera.fov here overshot ~4× when dot-jumping from the telephoto
  // cover (fov 9) straight to a fit step.
  const vFov = THREE.MathUtils.degToRad(fovDeg || camera.fov || 40);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (camera.aspect || 1.6));
  if (safeArea) {
    // frame to the FREE region: the fovs that region subtends, never below a tenth of the canvas
    const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1;
    const fw = Math.max(0.1, (W - safeArea.left - safeArea.right) / W), fh = Math.max(0.1, (H - safeArea.top - safeArea.bottom) / H);
    const v2 = 2 * Math.atan(Math.tan(vFov / 2) * fh), h2 = 2 * Math.atan(Math.tan(hFov / 2) * fw);
    return Math.max(R / Math.sin(v2 / 2), R / Math.sin(h2 / 2));
  }
  return Math.max(R / Math.sin(vFov / 2), R / Math.sin(hFov / 2));
}
const fitDistance = (margin, fovDeg) => fitDistanceFor(buildRadius * margin, fovDeg);
// distance that keeps an OFF-CENTRE composition on frame: halfW/halfH are the
// worst-case extents measured from the camera axis (not the build centre), so
// the cover can push the model left of the brand overlay without cropping it.
// halfD (half the depth) matters: the widest thing on screen is the NEAR face,
// which sits halfD closer than the centre and so subtends more angle — ignoring
// it ate the whole margin on a deep 240 build and clipped 3 px off the edge.
function coverDistance({ halfW, halfH, halfD = 0 }, fovDeg, min) {
  const vT = Math.tan(THREE.MathUtils.degToRad(fovDeg || 40) / 2);
  const hT = vT * (camera.aspect || 1.6);
  return Math.max(min || 0, halfW / hT + halfD, halfH / vT + halfD);
}

// ---------- step state (deterministic jump to any step) ----------
// After step i: which instances are visible, which stages are settled.
const afterState = [];
function buildAfterState() {
  afterState.length = 0;
  const visible = new Set(), settled = new Set();
  manifest.steps.forEach(step => {
    for (const ph of step.phases || []) {
      for (const e of ph.enter || []) visible.add(e.id);
      for (const f of ph.fade || []) visible.add(f.id);
      // settle = tween a staged group home; land = mark it home in place (used
      // after explicit move phases already carried it there, e.g. a wall hang).
      if (ph.settle) settled.add(ph.settle);
      if (ph.land) settled.add(ph.land);
    }
    afterState.push({ visible: new Set(visible), settled: new Set(settled) });
  });
}
function applyState(i) { // instant snap to "after step i" (i = -1 for nothing), or to a state object (a beat's: beatState)
  killTweens();
  openDoor = null; fitExtras.door = null;   // the child reset below closes any door the planner had swung open
  heldDrawer = null;   // and the drawer goes back to its seat below
  const st = typeof i === 'object' ? i : i < 0 ? { visible: new Set(), settled: new Set() } : afterState[i];
  for (const inst of instances.values()) {
    inst.group.visible = st.visible.has(inst.cfg.id) && !inst.styleHidden; // styleHidden: bolt-on handles while an EdgeLabel plate is active
    inst.staged = !!inst.cfg.stage && !st.settled.has(inst.cfg.stage);
    inst.group.position.copy(basePos(inst, inst.staged));
    // clear a stranded label lift / mid-spin screw (killed mid-tween)
    if (inst.group.children[0]) { inst.group.children[0].position.set(0, 0, 0); inst.group.children[0].rotation.set(0, 0, 0); }
    // restore shared materials (an interrupted fade leaves per-mesh clones)
    inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); });
  }
  markShadowDirty();   // a snap at rest (Back, a regenerate, a restored page) moves no camera and starts no tween
}

/* a folded step's beats (FOLD): the state before beat k of step i - after step i-1, plus beats 0..k-1, by the same rule
   as buildAfterState */
let beat = 0;   // the beat the current page is on (0 on a page without beats)
function beatState(i, k) {
  const prev = i > 0 ? afterState[i - 1] : { visible: new Set(), settled: new Set() };
  const visible = new Set(prev.visible), settled = new Set(prev.settled);
  for (const b of (manifest.steps[i].beats || []).slice(0, k)) for (const ph of b.phases || []) {
    for (const e of ph.enter || []) visible.add(e.id);
    for (const f of ph.fade || []) visible.add(f.id);
    if (ph.settle) settled.add(ph.settle);
    if (ph.land) settled.add(ph.land);
  }
  return { visible, settled };
}
const beatsOf = (i) => (manifest && manifest.steps[i] && manifest.steps[i].beats) || null;

// ---------- exploded parts preview (checklist step) ----------
// Engine-computed from final positions — no manifest data, works for any kit or generated build.
/* BLOCKS, NOT A RADIAL SPREAD (2026-12-11, a user's report: "the initial frame has things a bit misaligned in the
   'exploded view'"). It used to scale EVERY part's position away from the build's mean (x1.35 / x1.75 / x1.35), so
   anything that did not ride a drawer drifted from its case by its own distance from the middle: rails over the cases
   with their screws scattered above them, hinges floating, feet loose on the floor. Now:
   - a UNIT (unitOf) is one block: its case and everything owned by it keep their places relative to each other, and
     the blocks part by a share of their offset from the middle (SPREAD), so neighbours open up evenly;
   - the parts no unit owns (rails, brackets, footrails, feet, covers, their screws) are joined into blocks by touch
     (a screw through a rail, a foot in its slot, an upper cover on its lower one) and move as one, set off from the
     units above, below or behind them by GAP;
   - inside a block, the per-type pushes below pull a part out of its case along the way it goes in (a drawer and a
     door forward, a side cover outward); riders keep their place on their carrier, plus their own push. */
const exploded = new Map();
const partLocalBox = new Map();   // id -> the part's bounding box about its own origin, filled by buildExploded (FRAME frames with it)
const explodedBox = new THREE.Box3();   // the exploded spread's extents: the overview camera fits it (overviewCam)
function buildExploded() {
  exploded.clear();
  explodedBox.makeEmpty();
  const V = THREE.Vector3;
  const SPREAD = new V(0.3, 0.45, 0);   // of a block's offset from the middle: x parts the columns, y the rows (QuickLocks sit between them)
  const GAP = 70;                       // mm between the units and a shared block above, below or behind them
  const PUSH = {
    QuickLock: [0, 22, 0], Stopper: [0, 22, 0], MagnetClip: [0, 0, -70], PushClick: [0, 0, -70], Magnet: [0, 0, -100], Latch: [0, 0, -100],
    CabinetHinge: [0, 30, 0], CabinetLatch: [0, 30, 0],   // as when they were QuickLock rows (generate.js PALETTE_PARENT)
    Foot: [0, -25, 0], FootAdhesive: [0, -25, 0], Drawer: [0, 0, 170], CoverU: [0, 45, 0], FootrailU: [0, 25, 0],
    Faceplate: [0, 0, 120],   // a cabinet door (its BOM type is Faceplate; a drawer's faceplate rides the drawer instead)
    // the radial spread used to part these from their own case; inside a unit block only a push does
    CaseExtender: [0, 45, 0], ShelfInsert: [0, 0, 110],
  };
  const RIDER_PUSH = { Faceplate: [0, 0, 70], Handle: [0, 0, 115] };
  const RIDER_PUSH_ON_DOOR = { Handle: [0, 0, 40] };
  /* a side cover pushes out along its OWN outward normal, so the push needs the side's sign, unlike the fixed vectors
     above: the GLB faces -X as authored (the left-wall pose) and a right cover is the same part turned 180 about Y */
  const SIDE_PUSH = 60;
  // every part's box where it finally sits: computeBounds (just before this, in mountManifest) put each group home
  const boxOf = new Map();
  partLocalBox.clear();
  for (const inst of instances.values()) {
    const home = basePos(inst, false);
    inst.group.position.copy(home); inst.group.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(inst.group);
    boxOf.set(inst.cfg.id, b);
    if (!b.isEmpty()) partLocalBox.set(inst.cfg.id, b.clone().translate(home.clone().negate()));   // the part's box about its own origin (FRAME)
  }
  // the unit blocks, and the box of all of them (the core) and its middle
  const unitBox = new Map(), loose = [];
  for (const inst of instances.values()) {
    if (inst.cfg.rides) continue;
    const u = unitOf(inst);
    if (u == null) { loose.push(inst); continue; }
    if (!unitBox.has(u)) unitBox.set(u, new THREE.Box3());
    unitBox.get(u).union(boxOf.get(inst.cfg.id));
  }
  const core = new THREE.Box3();
  for (const b of unitBox.values()) core.union(b);
  if (core.isEmpty()) for (const inst of loose) core.union(boxOf.get(inst.cfg.id));   // a kit with no units: one middle for all
  const mid = core.getCenter(new V());
  const spreadOf = (b) => b.getCenter(new V()).sub(mid).multiply(SPREAD);
  const shift = new Map();   // part id -> its block's move
  for (const inst of instances.values()) { const u = unitOf(inst); if (!inst.cfg.rides && u != null) shift.set(inst.cfg.id, spreadOf(unitBox.get(u))); }
  /* the loose parts, joined by touch: boxes shrunk 0.5 mm first, so rails or covers that only butt edge to edge stay
     separate blocks (each follows the units under it) while a screw through a plate or a foot in its slot joins it */
  const parent = loose.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const shrunk = loose.map((inst) => boxOf.get(inst.cfg.id).clone().expandByScalar(-0.5));
  for (let i = 0; i < loose.length; i++) for (let j = i + 1; j < loose.length; j++) if (shrunk[i].intersectsBox(shrunk[j])) parent[root(i)] = root(j);
  const blocks = new Map();
  loose.forEach((inst, i) => { const r = root(i); if (!blocks.has(r)) blocks.set(r, { parts: [], box: new THREE.Box3() }); blocks.get(r).parts.push(inst); blocks.get(r).box.union(boxOf.get(inst.cfg.id)); });
  const topLift = (core.max.y - mid.y) * SPREAD.y, bottomDrop = (core.min.y - mid.y) * SPREAD.y;
  for (const { parts, box } of blocks.values()) {
    const c = box.getCenter(new V()), s = spreadOf(box);
    if (c.y > core.max.y - 1) s.y = topLift + GAP;            // over the units: rails under a table, top covers
    else if (c.y < core.min.y + 1) s.y = bottomDrop - GAP;    // under them: footrails and feet
    else if (c.z < core.min.z + 1) s.z = -GAP;                // behind them: wall brackets
    for (const inst of parts) shift.set(inst.cfg.id, s);
  }
  const eFor = inst => {
    const e = basePos(inst, false).add(shift.get(inst.cfg.id) || new V());
    const type = typeByNode[inst.cfg.node];
    const push = PUSH[type];
    if (push) e.add(new V(...push));
    if (type === 'SideCover') e.add(new V(-SIDE_PUSH, 0, 0).applyAxisAngle(new V(0, 1, 0), THREE.MathUtils.degToRad(inst.cfg.yaw || 0)));
    return e;
  };
  for (const inst of instances.values()) if (!inst.cfg.rides) exploded.set(inst.cfg.id, eFor(inst));
  for (const inst of instances.values()) if (inst.cfg.rides && instances.has(inst.cfg.rides)) {
    const carrier = instances.get(inst.cfg.rides);
    const rel = basePos(inst, false).sub(basePos(carrier, false));
    const e = (exploded.get(carrier.cfg.id) || eFor(carrier)).clone().add(rel);
    // a handle's push clears the faceplate pushed ahead of it on a drawer; a knob rides its door, which has none ahead of it
    const onDrawer = typeByNode[carrier.cfg.node] === 'Drawer';
    const push = (onDrawer ? RIDER_PUSH : RIDER_PUSH_ON_DOOR)[typeByNode[inst.cfg.node]];
    if (push) e.add(new THREE.Vector3(...push));
    exploded.set(inst.cfg.id, e);
  }
  let minY = Infinity;
  for (const v of exploded.values()) minY = Math.min(minY, v.y);
  if (minY < 6) for (const v of exploded.values()) v.y += 6 - minY;
  for (const inst of instances.values()) {
    const e = exploded.get(inst.cfg.id);
    if (!e || inst.styleHidden || inst.cfg.prop) continue;
    explodedBox.union(boxOf.get(inst.cfg.id).clone().translate(e.clone().sub(basePos(inst, false))));
  }
  buildOpening(boxOf);
}
/* the opening's stage blocks (OPENING, tabletop): a part's block is its plan stage, except that hardware fitted INTO the case
   (a cabinet's hinge and latch bodies, no carrier) rides with the cases (Joey: "small hardware rides with the part it is
   installed into") */
const OPENING_GAP = 60;   // mm between a block and the one it leaves
function buildOpening(boxOf) {
  opening = null;
  if (!OPENING || !assembly || !manifest || manifest.mount !== 'tabletop') return;
  const plan = assembly.plan, blocks = new Map();
  for (const inst of instances.values()) {
    const p = plan.parts.get(inst.cfg.id), b = boxOf.get(inst.cfg.id);
    if (!p || !b || b.isEmpty()) continue;
    const stage = p.stage === 'cabinets' && !p.carrier ? 'cases' : p.stage;
    if (!blocks.has(stage)) blocks.set(stage, { stage, ids: [], box: new THREE.Box3() });
    const k = blocks.get(stage); k.ids.push(inst.cfg.id); k.box.union(b);
  }
  const cases = blocks.get('cases');
  if (!cases) return;
  const cb = cases.box;
  for (const k of blocks.values()) k.offset = new THREE.Vector3();
  const fwd = (k, from) => k.offset.set(0, 0, Math.max(0, from - k.box.min.z) + OPENING_GAP);   // out the front, clear of `from`
  if (blocks.get('base')) { const k = blocks.get('base'); k.offset.set(0, -(Math.max(0, k.box.max.y - cb.min.y) + OPENING_GAP), 0); }
  if (blocks.get('top')) { const k = blocks.get('top'); k.offset.set(0, Math.max(0, cb.max.y - k.box.min.y) + OPENING_GAP, 0); }
  if (blocks.get('cabinets')) fwd(blocks.get('cabinets'), cb.max.z);
  if (blocks.get('drawers')) fwd(blocks.get('drawers'), cb.max.z);
  if (blocks.get('fronts')) {   // the fronts stack on the drawers' move: clear of the drawers where they end up
    const d = blocks.get('drawers'), front = d ? d.box.max.z + d.offset.z : cb.max.z;
    fwd(blocks.get('fronts'), front);
  }
  /* the base stays on the floor (moved down it went through it and out of sight): everything above it rises by the same
     amount instead, so the cases are still where the rest moves from */
  const base = blocks.get('base');
  if (base && base.offset.y < 0) { const lift = -base.offset.y; for (const k of blocks.values()) if (k !== base) k.offset.y += lift; base.offset.y = 0; }
  const byId = new Map();
  for (const k of blocks.values()) for (const id of k.ids) byId.set(id, k.offset);
  opening = { blocks: [...blocks.values()], byId };
}
/* the opening at slider position t: the finished build, every block moved t of its way (tabletop), or each part t of the way
   to its per-unit exploded place (wall, under-table) */
function setOpening(t) {
  openingT = Math.max(0, Math.min(1, t));
  for (const inst of instances.values()) {
    inst.group.visible = !inst.styleHidden; inst.staged = false;
    const home = basePos(inst, false);
    if (opening) { const o = opening.byId.get(inst.cfg.id); if (o) home.addScaledVector(o, openingT); }
    else { const e = exploded.get(inst.cfg.id); if (e) home.lerp(e, openingT); }
    inst.group.position.copy(home);
  }
  invalidateFrame(); markShadowDirty();
}
/* the box of the opening fully apart, for its camera: it never leaves the frame as the slider opens */
function openingBox() {
  const box = new THREE.Box3();
  for (const inst of instances.values()) {
    const lb = partLocalBox.get(inst.cfg.id);
    if (!lb || inst.styleHidden || inst.cfg.prop) continue;
    const at = basePos(inst, false);
    if (opening) { const o = opening.byId.get(inst.cfg.id); if (o) at.add(o); } else { const e = exploded.get(inst.cfg.id); if (e) at.copy(e); }
    box.union(lb.clone().translate(at));
  }
  return box;
}
function playOpening(step, animate) {
  killTweens();
  if (HIGHLIGHT) hlClear();
  applyState(manifest.steps.length - 1);   // the finished build, its materials as the palette has them
  setOpening(0);
  const box = openingBox();
  const preset = { ...step.camera, r: undefined, fit: undefined, fitBox: box.isEmpty() ? explodedBox : box, target: (box.isEmpty() ? explodedBox : box).getCenter(new THREE.Vector3()).toArray() };
  tweenCamera(preset, animate ? 1400 : undefined);
}
/* the overview's camera: the step's angle, aimed at the exploded spread's middle and fitted to it at the live aspect
   (camPos fitBox; a resize re-fits it). It used to keep a fixed distance (r at most 2200 mm) at a fixed target, so a big
   build ran off the frame. */
const overviewCam = (preset) => (explodedBox.isEmpty() ? preset
  : { ...preset, r: undefined, fit: undefined, fitBox: explodedBox, target: explodedBox.getCenter(new THREE.Vector3()).toArray() });
function applyExploded() {
  killTweens();
  for (const inst of instances.values()) {
    inst.group.visible = !inst.styleHidden;
    inst.staged = false;
    inst.group.position.copy(exploded.get(inst.cfg.id));
    if (inst.group.children[0]) inst.group.children[0].position.set(0, 0, 0); // clear a stranded label lift
    inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); });
  }
  markShadowDirty();   // the checklist page, snapped at rest
}
// animated variant: parts drift from wherever they are (the finished cover
// assembly) out to the exploded spread while the camera pans in from the cover
function playExploded() {
  killTweens();
  for (const inst of instances.values()) {
    inst.staged = false;
    inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); });
    const e = exploded.get(inst.cfg.id);
    if (!inst.group.visible || inst.styleHidden) { inst.group.visible = !inst.styleHidden; inst.group.position.copy(e); continue; }
    const fromV = inst.group.position.clone();
    tween({ duration: 1000, onUpdate: k => inst.group.position.lerpVectors(fromV, e, k) });
  }
}

// ---------- cover page ----------
// Synthetic page 0: the finished build, shot "telephoto" (tiny FOV, camera far
// away) STRAIGHT-ON at the build's mid-height — faceplates read almost 2D,
// like box-art product photography (Joey) — framed left of center to leave
// room for the brand overlay. Engine-computed — kits and generated builds alike.
function applyCover() {
  killTweens();
  applyState(manifest.steps.length - 1); // the finished assembly
  const box = new THREE.Box3();
  for (const inst of instances.values()) if (inst.group.visible) box.expandByObject(inst.group);
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const spread = Math.max(size.x, size.y * 1.9, size.z);
  if (IS_EMBED) {
    // the dock is a narrow portrait-ish pane: the landscape composition below
    // (fixed telephoto distance + build pushed left to clear the brand
    // overlay) shoves the model off-frame there. Center it and fit for real
    // at the live aspect instead — fov 12 keeps the flat box-art look while
    // halving the telephoto pull-back (capped clear of the 8000 far plane).
    const R = size.length() / 2;
    return { t: 0, p: 90, r: Math.min(7500, fitDistanceFor(R * 1.15, 12)), target: [c.x, c.y, 0], fov: 12 };
  }
  // Box art: straight-on telephoto with the build pushed left of the brand
  // overlay. `spread * 7.2` is Joey's tuned distance but it's WIDTH-BLIND —
  // spread saturates on depth/height, so a 3W+ build kept the same pull-back,
  // sat further left (the offset scales with size.x) and ran off the frame.
  // coverBox states what must stay on screen and camPos only ever pulls FURTHER
  // back, so narrow builds keep the tuned composition exactly.
  const off = size.x * 0.33;
  return { t: 0, p: 90, r: spread * 7.2, target: [c.x + off, c.y, 0], fov: 9,
    coverBox: { halfW: (size.x / 2 + off) * 1.04, halfH: size.y / 2 * 1.12, halfD: size.z / 2 } };
}
// LEGO-box dressing: a thick corner ribbon (collection number + "COLLECTION")
// and stat badges bottom-left (big "ONLY N PARTS" block + drawers / steps /
// real W×H×L). All engine-computed from the manifest/bounds — regenerate-safe.
function renderCoverBadges() {
  const drawers = manifest.parts.filter(p => p.type === 'Drawer').reduce((n, p) => n + p.qty, 0);
  const cases = manifest.parts.filter(p => p.type === 'Case').reduce((n, p) => n + p.qty, 0);
  const steps = manifest.steps.length - 1; // numbered steps (intro is unnumbered)
  const s = assembledBox.isEmpty() ? null : assembledBox.getSize(new THREE.Vector3());
  $('cover-ribbon-num').textContent = manifest.collection || 'GEN2'; // e.g. 185 / 165
  // Hero = the storage you GET (drawers) rather than the raw printed-piece count
  // — small QuickLocks/stoppers made "N parts" read as print labor. Drawer-less
  // builds lead with the case/module count so the hero is never "0". The full
  // print count still lives on the checklist page.
  const hero = drawers
    ? { n: drawers, label: drawers === 1 ? 'drawer' : 'drawers' }
    : { n: cases, label: cases === 1 ? 'case' : 'cases' };
  const chip = (b, l) => `<div class="cv-chip"><b>${b}</b><span>${l}</span></div>`;
  $('cover-badges').innerHTML =
    `<div class="cv-hero"><b>${hero.n}</b><span>${hero.label}</span></div>` +
    chip(steps, 'steps') +
    (s ? chip(`${s.x.toFixed(0)}×${s.y.toFixed(0)}×${s.z.toFixed(0)}`, 'mm · W·H·L') : '');
}

// ---------- step animation ----------
const DUR = { enter: 750, settle: 850, move: 600, fade: 650, stagger: 130, camera: 750, arc: 1100, via: 300, detent: 900 };
/* Named curves a `move` phase can ask for by name, over RAW progress.
   detent: p(k) = k + (A/2pi)*sin(2pi*k), so p'(k) = 1 + A*cos(2pi*k) —
   fast off the mark (1+A), nearly stalled at mid-travel (1-A), fast again into
   the seat (1+A). ⚠ A must stay BELOW 1 or p' goes negative and the part
   visibly reverses mid-slide; 0.85 is the deepest hesitation that stays
   monotone. Endpoints are exact: sin(0) = sin(2pi) = 0, so p(0)=0 and p(1)=1
   and the part rests precisely on its seat. */
const MOVE_EASE = {
  detent: k => k + (0.85 / (2 * Math.PI)) * Math.sin(2 * Math.PI * k),
  /* press: a push that goes 15 % past the seat by 45 % of the time, then springs back onto it with one small damped
     wobble - a part pressed home that clicks (the QuickLocks up close, 2026-12-12). Exact at both ends: p(0) = 0, and
     the wobble is scaled by (1 - u), so p(1) = 1 and the part rests on its seat. */
  press: k => {
    if (k < 0.45) { const u = k / 0.45; return 1.15 * u * u * (3 - 2 * u); }
    const u = (k - 0.45) / 0.55;
    return 1 + 0.15 * (1 - u) * Math.exp(-3 * u) * Math.cos(3 * Math.PI * u);
  },
  /* snap: a spring letting go - full speed off the mark, settling into the stop. p(k) = 1 - (1-k)^3: monotone,
     p(0)=0, p(1)=1 exactly. Give it a short `dur`: the Push-Click latch's spring-backs (2026-12-19). */
  snap: k => 1 - (1 - k) ** 3,
};
const QL_DIP = 3;   // mm a pressed QuickLock tab travels (ground truth: the 2026-08-24 spring video)
/* hinge: turn an instance's INNER CHILD about `axis` through `pivot` - both in the part's own (canonical
   GLB) frame, which is the child's frame because templates keep their root at identity and the
   quantization scale sits on the mesh node below it. Rides the child exactly like `spin`/`dip`, so
   applyState's child-zeroing restores rest, and a part is authored with REST as the hinge's end pose:
   the Push-Click striker's far half is stored FOLDED and animated from +180 (flat) back to 0
   (derive_pushclick.py fold_halves, Joey 2026-12-18). Right-handed, degrees. */
const setHinge = (child, h, deg) => {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...h.axis).normalize(), deg * Math.PI / 180);
  const p = new THREE.Vector3(...h.pivot);
  child.quaternion.copy(q);
  child.position.copy(p).sub(p.clone().applyQuaternion(q));   // keep the pivot where it was
};
let animToken = 0;

const HL_ORANGE = 0xff6a13, HL_CYAN = 0x22d3ee;
/* THE BUILD'S STAGES in the order the steps reach them (the opening's blocks, the payoff cards): each { stage, name, steps,
   firstPage, lastPage, units } - units = how many cases, drawers, cabinets or fronts the stage puts in (one beat each), for
   the payoff's "Next: 16 drawers in 2 steps". A step belongs to the stage most of its parts are in. */
function stageList() {
  const plan = assembly.plan, NAMES = { base: manifest.mount === 'under-table' ? 'Rails' : manifest.mount === 'wall' ? 'Brackets' : 'Base', cases: 'Cases', cabinets: 'Cabinets', drawers: 'Drawers', fronts: 'Fronts', top: 'Top' };
  const stageOfStep = (s, i) => { const cs = s.checks || (!FOLD && plan.steps[i] ? plan.steps[i].beats : null) || []; const n = {}; for (const b of cs) n[b.stage] = (n[b.stage] || 0) + b.parts.length; const e = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : (!FOLD && plan.steps[i] ? plan.steps[i].stage : null); };
  const list = [];
  manifest.steps.forEach((s, i) => { if (s.checklist) return; const st = stageOfStep(s, i); if (!st) return; let e = list.find((x) => x.stage === st); if (!e) list.push(e = { stage: st, name: NAMES[st] || st, steps: 0, firstPage: i + 1, lastPage: i + 1, units: 0 }); e.steps++; e.lastPage = i + 1; });
  for (const e of list) e.units = new Set(plan.steps.flatMap((x) => x.beats || []).filter((b) => b.stage === e.stage).map((b) => (b.carrier != null ? 'c' + b.carrier : b.unit != null ? 'u' + b.unit : 's'))).size;
  return list;
}
function hlClear() { for (const o of hlObjs) { if (o.parent) o.parent.remove(o); if (o.userData.hlOwnGeo) o.geometry.dispose(); if (o.material) o.material.dispose(); } hlObjs = []; }   // the hulls share their part's geometry: only their own materials go
/* what a beat brings in (entering or fading parts); a step that only moves parts already in (a hang, a settle) highlights those */
/* THE FINISHED BUILD IS PLAIN (stage 8, 2026-12-11): the Done page and its room scene, and the payoff card's build so far, show
   every part in its own material - no outline, halo, seat or tint. hlPlain puts them back; hlHeld keeps a colour switch in the
   room (applyPalette -> hlReapply) from bringing the last step's highlight back, until the visitor goes back to a step. */
let hlHeld = false;
function hlPlain() {
  hlClear();
  for (const inst of instances.values()) {
    if (inst.styleHidden) continue;
    inst.group.traverse((o) => { if (o.isMesh && !o.userData.hlExtra) o.material = materialFor(inst, false, o.userData.zone); });
  }
  invalidateFrame(); markShadowDirty();
}
function hlActiveOf(phases) {
  const s = new Set();
  for (const ph of phases || []) { for (const e of ph.enter || []) s.add(e.id); for (const f of ph.fade || []) s.add(f.id); }
  if (!s.size) for (const ph of phases || []) {
    for (const m of ph.move || []) s.add(typeof m === 'string' ? m : m.id);
    for (const k of ['settle', 'land']) if (ph[k]) for (const inst of instances.values()) if (inst.cfg.stage === ph[k]) s.add(inst.cfg.id);
  }
  return s;
}
/* what the parts already in fade toward (2026-12-25, the UI review). On the dark stage that is the stage's own navy, and a black
   part - the usual case and cover filament - came out darker than the floor it stands on: the build so far disappeared under
   the part being placed. So the darker a part's own color, the more it fades toward a slate that shows against the floor.
   Gradual, so two near blacks never land apart; a lighter part, and the light stage, fade as before. */
const HL_SLATE = new THREE.Color(0x4a5170);
function hlFadeTo(base, bg, light) {
  if (light) return bg;
  const c = base.color, lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;   // linear, as three.js holds it
  return bg.clone().lerp(HL_SLATE, Math.min(1, Math.max(0, (0.1 - lum) / 0.08)));
}
function hlTinted(base, color, mix) {
  const key = base.uuid + '|' + base.color.getHexString() + '|' + color.getHexString() + '|' + mix;
  let m = hlTints.get(key);
  if (!m) {
    if (hlTints.size > 600) { for (const x of hlTints.values()) x.dispose(); hlTints.clear(); }
    m = cloneMaterial(base);
    if (mix >= 1) m.color.copy(color); else m.color.lerp(color, mix);
    if (mix < 1 && 'envMapIntensity' in m) m.envMapIntensity = (base.envMapIntensity ?? 1) * (1 - mix * 0.6);   // faded back: less sheen too
    hlTints.set(key, m);
  }
  return m;
}
const hlNearOrange = (c) => { const h = {}; c.getHSL(h); return h.s > 0.45 && h.l > 0.22 && h.l < 0.82 && h.h > 0.02 && h.h < 0.13; };
/* an outline that keeps a constant width on screen: each vertex pushed out along its (position-averaged) normal by `px`
   device pixels, back faces only, so only the rim around the part shows.
   ⚠ A NEAR TRIANGLE THE PUSH TURNS OVER IS NOT RIM (Joey, 2026-12-23: thin lines across the Essential's flat front, corners to
   screw holes). A flat face with a hole is filled with long needles from its corners to the hole's rim. Once two points of the
   rim are closer on screen than the push, the push swaps them, the needle lies on its back, and a back-faces-only hull draws
   it: a white line across the face. Every faceplate family and size has them, some 300 to 1,200 triangles turned over
   from 700 mm and further; the models are sound (no push, no lines). So the shader keeps the place each point had BEFORE the push (vAt) and
   reads which way round the triangle was: a back face still turns its back when drawn, one the push turned over does not. */
function hlSmoothNormals(g) {
  if (g.attributes.smoothNormal) return;
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position, nrm = g.attributes.normal, n = pos.count, acc = new Map(), out = new Float32Array(n * 3);
  const keyOf = (i) => `${Math.round(pos.getX(i) * 1e3)},${Math.round(pos.getY(i) * 1e3)},${Math.round(pos.getZ(i) * 1e3)}`;
  for (let i = 0; i < n; i++) { const k = keyOf(i); const a = acc.get(k) || [0, 0, 0]; a[0] += nrm.getX(i); a[1] += nrm.getY(i); a[2] += nrm.getZ(i); acc.set(k, a); }
  for (let i = 0; i < n; i++) { const a = acc.get(keyOf(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
  g.setAttribute('smoothNormal', new THREE.BufferAttribute(out, 3));
}
function hlHullMat(px, color, opacity, additive) {
  const res = renderer.getDrawingBufferSize(new THREE.Vector2());
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uPx: { value: px * renderer.getPixelRatio() }, uRes: { value: res }, uOpacity: { value: opacity } },
    vertexShader: 'attribute vec3 smoothNormal; uniform float uPx; uniform vec2 uRes; varying vec3 vAt;\nvoid main() { vAt = (modelViewMatrix * vec4(position, 1.0)).xyz; vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * smoothNormal); vec2 d = (projectionMatrix * vec4(n, 0.0)).xy; float l = length(d); if (l > 1e-5) clip.xy += d / l * uPx * 2.0 / uRes * clip.w; gl_Position = clip; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying vec3 vAt;\nvoid main() { if (dot(cross(dFdx(vAt), dFdy(vAt)), vAt) > 0.0) discard; gl_FragColor = vec4(uColor, uOpacity);\n#include <colorspace_fragment>\n}',
    side: THREE.BackSide, transparent: opacity < 1, depthWrite: opacity >= 1, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
function hlHulls(mesh, light) {
  hlSmoothNormals(mesh.geometry);
  /* the outline only: a glow built the same way wrapped every surface of an open case, its inside walls included, and
     stacked into what Joey called fire ("i was thinking more of a subtle glow") - the glow is hlHalo's now */
  const layers = light ? [[1.8, 0x1d1e20, 1, false]] : [[1.6, 0xffffff, 1, false]];
  for (const [px, col, op, add] of layers) {
    const h = new THREE.Mesh(mesh.geometry, hlHullMat(px, col, op, add));
    h.matrixAutoUpdate = false; h.frustumCulled = false; h.castShadow = false; h.receiveShadow = false; h.renderOrder = add ? 1 : 2;
    h.raycast = () => {};   // never picked: a tap goes to the part
    h.userData.hlExtra = true;
    // it follows its part as the part moves (a hull outside the part's group: the step player's material sweeps never reach it)
    h.onBeforeRender = (r) => { let v = true; for (let p = mesh; p; p = p.parent) if (!p.visible) { v = false; break; } if (v) h.matrixWorld.copy(mesh.matrixWorld); else h.matrixWorld.makeScale(0, 0, 0); r.getDrawingBufferSize(h.material.uniforms.uRes.value); };   // the width in pixels holds across a resize
    scene.add(h); hlObjs.push(h);
  }
}
/* the subtle glow (dark stage): a soft oval ring around the part's outline on screen. It is not depth-tested - set behind
   a part on the floor, a halo went under the floor and was cut along it (Joey, 2026-12-11) - and it is clear in the middle,
   so it lights the edge without tinting the part. HALF AS BRIGHT since 2026-12-12 (Joey: "can we make it about 50% as
   bright?"): opacity 0.55 -> 0.28. */
const HL_HALO_OPACITY = 0.28;
let hlHaloTex = null;
function hlHalo(inst, hex) {
  const lb = partLocalBox.get(inst.cfg.id);
  if (!lb) return;
  if (!hlHaloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.6, 'rgba(255,255,255,0)'); grad.addColorStop(0.72, 'rgba(255,255,255,0.34)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    hlHaloTex = new THREE.CanvasTexture(c); hlHaloTex.colorSpace = THREE.SRGBColorSpace;
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: hlHaloTex, color: hex, transparent: true, opacity: HL_HALO_OPACITY, depthWrite: false, depthTest: false }));
  halo.matrixAutoUpdate = false; halo.frustumCulled = false; halo.renderOrder = 0; halo.raycast = () => {};
  halo.userData.hlExtra = true;
  const box = new THREE.Box3(), p = new THREE.Vector3(), c = new THREE.Vector3(), camDir = new THREE.Vector3();
  halo.onBeforeRender = (r, sc, cam) => {
    if (!inst.group.visible) { halo.matrixWorld.makeScale(0, 0, 0); return; }
    inst.group.updateMatrixWorld();
    box.copy(lb).translate(p.setFromMatrixPosition(inst.group.matrixWorld));
    // the part's outline on screen (normalized device units), and the ring sized to frame it
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) { p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    box.getCenter(c);
    const d = cam.getWorldDirection(camDir).dot(p.copy(c).sub(cam.position));   // depth of the part's middle along the view
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * d;
    const sx = (x1 - x0) / 2 * t * cam.aspect * 2 * 1.6, sy = (y1 - y0) / 2 * t * 2 * 1.6;
    // centred on the outline as it is ON SCREEN, at the part's depth (the 3D middle sits off it for a deep part seen at an angle: Terra 01a2675a)
    const z = c.clone().project(cam).z;
    p.set((x0 + x1) / 2, (y0 + y1) / 2, z).unproject(cam);
    halo.matrixWorld.makeScale(Math.max(1, sx), Math.max(1, sy), 1).setPosition(p);
  };
  scene.add(halo); hlObjs.push(halo);
}
/* A PART'S TAG (the QuickLocks up close, 2026-12-12: "plus there is a left and right"): a small pill outside the part's wall -
   its hand big, in the highlight's colour, and the word beside it - that keeps one size on screen and follows the part as it
   moves. Not depth-tested, so the case wall never hides it. A phase's `tag: [{ id, text, sub, side }]` adds one, `untag`
   fades them out; a new step clears them, and one left from a step that is no longer playing draws nothing. */
let stepTags = [];
function tagDrop(s) { if (s.parent) s.parent.remove(s); s.material.map.dispose(); s.material.dispose(); invalidateFrame(); }
function tagsClear(fade) {
  for (const s of stepTags) {
    if (fade) tween({ duration: 250, onUpdate: (k) => { s.material.opacity = 1 - k; }, onDone: () => tagDrop(s) });
    else tagDrop(s);
  }
  if (!fade) for (const s of scene.children.filter((o) => o.userData.stepTag)) tagDrop(s);   // a fade a step change cut short
  stepTags = [];
}
function tagAdd(inst, tg, token) {
  const light = stageTheme === 'light', H = 44, dpr = 3;
  const accent = hlNearOrange(materialFor(inst, false, '').color) ? (light ? '#0e7f93' : '#22d3ee') : (light ? '#d4500a' : '#ff6a13');
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  const head = `800 ${tg.text.length > 1 ? 20 : 28}px ${font}`;   // a letter (L, R) stands large; a word ("Clip", "Magnet") at a word's size
  g.font = head; const W = tg.text.length > 1 ? Math.ceil(g.measureText(tg.text).width) + 28 : 112;   // the box fits its word
  c.width = W * dpr; c.height = H * dpr; g.scale(dpr, dpr);
  g.beginPath(); g.roundRect(1, 1, W - 2, H - 2, 10);
  g.fillStyle = light ? 'rgba(255,255,255,0.96)' : 'rgba(21,23,43,0.94)'; g.fill();
  g.lineWidth = 1; g.strokeStyle = light ? 'rgba(29,30,32,0.22)' : 'rgba(255,255,255,0.22)'; g.stroke();
  g.textBaseline = 'middle';
  g.fillStyle = accent; g.font = head; g.fillText(tg.text, 14, H / 2 + 1);
  const lw = g.measureText(tg.text).width;
  if (tg.sub) { g.fillStyle = light ? '#1d1e20' : '#e8eaf2'; g.font = `600 15px ${font}`; g.fillText(tg.sub, 14 + lw + 9, H / 2 + 1); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false }));
  const outward = tg.side === 'L' ? -1 : 1;
  s.center.set(outward < 0 ? 1 : 0, 0.5);   // anchored at its inner edge: it sits outside the wall the part goes into
  s.matrixAutoUpdate = false; s.frustumCulled = false; s.renderOrder = 5; s.raycast = () => {};
  s.userData.hlExtra = true; s.userData.stepTag = true; s.userData.tagText = tg.text;
  const lb = partLocalBox.get(inst.cfg.id), p = new THREE.Vector3();
  s.onBeforeRender = (r, sc, cam) => {
    if (token !== animToken || !inst.group.visible) { s.matrixWorld.makeScale(0, 0, 0); return; }
    inst.group.updateMatrixWorld();
    p.setFromMatrixPosition(inst.group.matrixWorld);
    if (lb) p.add(new THREE.Vector3(outward < 0 ? lb.min.x - 5 : lb.max.x + 5, (lb.min.y + lb.max.y) / 2, (lb.min.z + lb.max.z) / 2));
    // H css px tall at any distance: a sizeAttenuation-free sprite of height h spans h * P[5] of the 2-unit-tall view
    const sy = (2 * H) / ((r.domElement.clientHeight || 600) * cam.projectionMatrix.elements[5]);
    s.matrixWorld.makeScale(sy * W / H, sy, 1).setPosition(p);
  };
  scene.add(s); stepTags.push(s);
  tween({ duration: 250, onUpdate: (k) => { s.material.opacity = k; } });
}
/* the seat: a dashed box where an entering part lands, from the state the beat starts in */
function hlSeats(phases, st, light) {
  const settled = new Set(st && st.settled ? st.settled : []);
  // a group this beat settles goes home in it: its parts' seat is home, not the staging spot they come in at (a tabletop case
  // enters 170 mm behind its row and settles forward - a seat at the staging spot was a box left behind: Joey, 2026-12-11)
  for (const ph of phases || []) for (const k of ['settle', 'land']) if (ph[k]) settled.add(ph[k]);
  for (const ph of phases || []) for (const e of ph.enter || []) {
    const inst = instances.get(e.id), lb = partLocalBox.get(e.id);
    if (!inst || !lb || inst.styleHidden || inst.cfg.prop) continue;
    // the place it goes, not the stop on the way: many steps land a part beside its seat (`at`: a case in front of it, a side
    // cover above it) and slide it home after - a box at the stop was left behind as the part moved on (Joey, 2026-12-11)
    const at = basePos(inst, !!inst.cfg.stage && !settled.has(inst.cfg.stage));
    const b = lb.clone().translate(at), size = b.getSize(new THREE.Vector3());
    if (size.length() < 1) continue;
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), new THREE.LineDashedMaterial({ color: light ? 0x1d1e20 : 0xffffff, dashSize: 4, gapSize: 3, transparent: true, opacity: 0.85, depthTest: false }));
    box.computeLineDistances(); box.position.copy(b.getCenter(new THREE.Vector3())); box.renderOrder = 3; box.raycast = () => {};
    box.userData.hlExtra = true; box.userData.hlOwnGeo = true; box.userData.hlSeat = true;
    scene.add(box); hlObjs.push(box);
  }
}
/* THE PART IT GOES ON (2026-12-12, Joey: "might need to make the drawer white, it's hard to see there"): a part the beat moves
   but does not place - the drawer pulled out for its front, and while a QuickLock is up close the case it goes into - shows
   light on the dark stage (dark on the light one), not faded into the background with the rest of the build, which drew a
   black drawer in a black case as nothing */
function hlContextOf(phases, active) {
  const s = new Set();
  for (const ph of phases || []) for (const m of ph.move || []) { const id = typeof m === 'string' ? m : m.id; if (!active.has(id)) s.add(id); }
  return s;
}
/* a beat's look as it stands, with no seats (a jump, a beat snapped to its end) */
function hlFor(phases) { const act = hlActiveOf(phases); hlApply(act, null, hlContextOf(phases, act)); }
/* the look for a beat: `active` the parts being placed; `seats` the beat's phases (and its starting state) while they fly in;
   `context` the parts they go on (hlContextOf) */
function hlApply(active, seats, context = new Set()) {
  hlClear();
  hl = { active, seats, context };
  if (!HIGHLIGHT || !manifest || hlHeld || !hlOn) return;   // held plain on the finished build, or Assemble not open: remembered, applied when it lets go
  const light = stageTheme === 'light', hybrid = !!useCustom;
  const bg = new THREE.Color(light ? 0xeceef2 : 0x15172b);
  /* cyan when the BUILD is close to orange (the design's rule; Sol 01a2673d): the part being placed, or a fifth or more of the
     parts on show, in an orange - an orange highlight would sink into it */
  let near = 0, shown = 0, activeNear = false;
  for (const inst of instances.values()) {
    if (inst.styleHidden || inst.cfg.prop) continue;
    const isNear = hlNearOrange(materialFor(inst, false, '').color);
    if (active.has(inst.cfg.id) && isNear) activeNear = true;
    if (inst.group.visible) { shown++; if (isNear) near++; }
  }
  const hex = activeNear || (shown && near / shown >= 0.2) ? HL_CYAN : HL_ORANGE;
  const hc = new THREE.Color(hex), ctxc = new THREE.Color(light ? 0x5d6270 : 0xf2f3f7);
  for (const inst of instances.values()) {
    const on = active.has(inst.cfg.id), ctx = !on && context.has(inst.cfg.id);
    if (inst.styleHidden || (!on && !inst.group.visible)) continue;   // an entering part is still hidden here: its phase shows it, tinted, and its hulls follow
    inst.group.traverse((o) => {
      if (!o.isMesh || o.userData.hlExtra) return;
      const base = materialFor(inst, false, o.userData.zone);
      // the active part keeps its own shading, tinted most of the way to the highlight (a flat fill read as neon)
      if (hybrid) o.material = on ? hlTinted(base, hc, 0.72) : ctx ? hlTinted(base, ctxc, 0.7) : hlTinted(base, hlFadeTo(base, bg, light), 0.55);
      else o.material = base;   // Part colors: every part its own colour; the outline marks the active one
      if (on) hlHulls(o, light);
    });
    if (on && !light) hlHalo(inst, hex);
  }
  if (seats) hlSeats(seats.phases, seats.st, light);
  invalidateFrame(); markShadowDirty();
}
function hlLanded() { for (const o of hlObjs.filter((x) => x.userData.hlSeat)) { o.parent && o.parent.remove(o); o.geometry.dispose(); o.material.dispose(); } hlObjs = hlObjs.filter((x) => !x.userData.hlSeat); if (hl) hlApply(hl.active, null, hl.context); }   // landed: the seats go for good   // a fade phase's clones are gone by now: tint again
function hlReapply() { if (HIGHLIGHT && hl && manifest && instances.size) hlApply(hl.active, hl.seats, hl.context); }   // a colour or theme switch mid-flight keeps the seats (Sol 01a2673d)

/* where a step's (or beat's) phases put their parts: where each entering or fading part lands (not where it starts), and
   both ends of a staged group's settle or a move - from `st`, the state the step starts in ({ settled }: which staged
   groups are already home), so nothing has to be snapped to measure it */
function actionOf(phases, st) {
  const all = new THREE.Box3(), home = new THREE.Box3(), list = [];
  const settled = new Set(st && st.settled ? st.settled : []);   // grows as a phase settles a group, so a part of it entering later lands home (Sol 01a2671c)
  const staged = (inst) => !!inst.cfg.stage && !settled.has(inst.cfg.stage);
  /* a part the step only moves out of the way is not its action (2026-12-23): the 240 mm drawer pulled out for its front was, and the
     front's shot was fitted to the whole drawer. The highlight's own split (hlActiveOf): the parts coming in, or the moved ones
     when none is */
  const active = hlActiveOf(phases);
  const add = (id, at) => {
    const inst = instances.get(id), lb = partLocalBox.get(id);
    if (!inst || !lb || inst.styleHidden || inst.cfg.prop) return;
    const b = lb.clone().translate(at); all.union(b); list.push({ id, box: b });
    home.union(lb.clone().translate(basePos(inst, false)));   // where it ends up in the finished build: the thumbnail's dot
  };
  for (const ph of phases || []) {
    for (const e of ph.enter || []) { const inst = instances.get(e.id); if (!inst) continue; const to = basePos(inst, staged(inst)); add(e.id, to); if (e.at) add(e.id, to.clone().add(new THREE.Vector3(...e.at))); }   // its seat, and the stop beside it it slides home from
    for (const f of ph.fade || []) { const inst = instances.get(f.id); if (inst) add(f.id, basePos(inst, staged(inst))); }
    for (const m of ph.move || []) { const id = typeof m === 'string' ? m : m.id, inst = instances.get(id); if (inst && active.has(id)) add(id, basePos(inst, staged(inst))); }
    // a settle moves a group from where it really sits (the bench) to its place: both ends are the action, not an animation offset
    for (const k of ['settle', 'land']) if (ph[k]) { for (const inst of instances.values()) if (inst.cfg.stage === ph[k]) { add(inst.cfg.id, basePos(inst, true)); add(inst.cfg.id, basePos(inst, false)); } settled.add(ph[k]); }
  }
  return { all, home, list };
}
/* the step's angle aimed at a box, fitted so the box fills about half the free view (its half-extents x1.8 into fitBox,
   which fills FIT_FILL of it) - or about three quarters (x1.15) for several parts spread along a row (18 feet on their
   rails read too small at half) - never tighter than minHalf mm a side. A front (`tight`, frontClose) is not
   padded out to a cube that size: a 175 x 55 x 5 mm plate held to 180 mm of height and depth filled a quarter */
function frameCam(preset, box, minHalf, spread = false) {
  if (preset.tight) minHalf = 50;
  const c = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(spread ? 0.575 : preset.tight ? 0.75 : 0.9).max(new THREE.Vector3(minHalf, minHalf, minHalf));
  return { t: preset.t, p: preset.p, fov: preset.fov, target: c.toArray(), fitBox: new THREE.Box3(c.clone().sub(half), c.clone().add(half)) };
}
/* never further out than the step's own camera: the generator's cabinet steps already shoot the hinge and the latch up close */
const camDist = (preset) => { const { pos, target } = camPos(preset); return pos.distanceTo(target); };
const closer = (cand, preset) => (camDist(cand) <= camDist(preset) * 1.02 ? cand : preset);
/* returns the shot the step settles on (a phase's `camera: 'step'` goes back to it) */
function frameAction(preset, phases, token, st) {
  const { all, home, list } = actionOf(phases, st);
  curAction = home.isEmpty() ? null : home;
  if (all.isEmpty() || preset.t == null || preset.p == null) { tweenCamera(preset); return preset; }
  const V = new THREE.Vector3(), sizes = list.map((x) => x.box.getSize(V).length());
  const spread = new Set(list.map((x) => x.id)).size >= 3 && all.getSize(V).length() > 2.5 * Math.max(...sizes);
  // a step that moves its own camera (the QuickLocks up close) gets no two-shot of its own: the pull-back would cut into it
  const tiny = spread && Math.max(...sizes) < 70 && !(phases || []).some((ph) => ph.camera);
  // a front is framed where it lands: the place it hovers while it is dressed has shots of its own (frontClose)
  const group = closer(frameCam(preset, preset.tight ? home : all, 90, spread), preset);
  if (!tiny) { tweenCamera(group); return group; }
  tweenCamera(closer(frameCam(preset, list[0].box, 45), preset));   // the first one up close, then where the rest go
  setTimeout(async () => { if (token === animToken && await newShot(token)) tweenCamera(group, 900); }, 1500);
  return group;
}
const NO_STATE = { visible: new Set(), settled: new Set() };
const stepCam = (preset, phases, token, st) => (FRAME && asmOpen ? frameAction(preset, phases, token, st) : (tweenCamera(preset), preset));
/* a phase's camera: 'step' is the shot the step opened on; `fitAround: half` (mm) frames a box that size about the target, the
   way frameCam does, so the close-up keeps clear of the workspace's panels (a bare fitR centres on the canvas, under them) */
function phaseCam(cam, open) {
  if (cam === 'step') return open;
  // `fitParts` (frontClose): fitted to those parts where they hover - their seats plus the shot's `at` - with `pad` times their size round them
  if (cam && cam.fitParts) {
    const b = new THREE.Box3();
    for (const id of cam.fitParts) { const inst = instances.get(id), lb = partLocalBox.get(id); if (inst && lb && !inst.styleHidden) b.union(lb.clone().translate(basePos(inst, inst.staged))); }
    if (!b.isEmpty()) {
      const c = b.getCenter(new THREE.Vector3()).add(new THREE.Vector3(...cam.at)), h = b.getSize(new THREE.Vector3()).multiplyScalar(cam.pad / 2);
      return { t: cam.t, p: cam.p, fov: cam.fov, target: c.toArray(), fitBox: new THREE.Box3(c.clone().sub(h), c.clone().add(h)) };
    }
  }
  if (cam && cam.fitAround) { const c = new THREE.Vector3(...cam.target), h = new THREE.Vector3(cam.fitAround, cam.fitAround, cam.fitAround); return { t: cam.t, p: cam.p, fov: cam.fov, target: cam.target, fitBox: new THREE.Box3(c.clone().sub(h), c.clone().add(h)) }; }
  return cam;
}

async function playStep(i) {
  const my = ++animToken;
  const step = manifest.steps[i];
  if (step.checklist && OPENING) { playOpening(step, true); return; }   // the opening: the finished build; the slider is the visitor's
  if (step.checklist) { playExploded(); tweenCamera(overviewCam(step.camera), 1400); return; }
  // a folded step plays one beat: from the state before it, with its own camera and phases
  const bt = step.beats ? step.beats[Math.min(beat, step.beats.length - 1)] : null;
  const before = bt ? beatState(i, Math.min(beat, step.beats.length - 1)) : i > 0 ? afterState[i - 1] : NO_STATE;
  if (HIGHLIGHT) hlClear();   // before the snap's material sweep
  fpEnv.target = 1;   // and the room back: a beat started from inside another's close-up (its room faded out) played in the dark
  applyState(before);
  const openCam = stepCam((bt && bt.camera) || step.camera, bt ? bt.phases : step.phases, my, before);
  if (HIGHLIGHT) { const ph = bt ? bt.phases : step.phases, act = hlActiveOf(ph); hlApply(act, { phases: ph, st: before }, hlContextOf(ph, act)); }
  tagsClear();
  const vanished = new Set(); // ids hidden by a `vanish` phase, restored by `appear`
  const swingRigs = new Map(); // a door held open by `swing ... to` until a later phase of this step swings it back
  let focusFrom = null;        // the step's highlight while a tagged part has it to itself (restored on `untag`)
  for (const ph of (bt ? bt.phases : step.phases) || []) {
    if (my !== animToken) return;
    const jobs = [];
    // a phase can retarget the camera mid-step (e.g. zoom in on the pegs, then
    // zoom back out) — the phase waits for the move like any other job. A new
    // shot takes a taken camera back, once the visitor's hand is off it (newShot).
    if (ph.camera) {
      if (!await newShot(my)) return;
      jobs.push(tweenCamera(phaseCam(ph.camera, openCam), ph.arc ? DUR.arc : DUR.camera, false, !!ph.arc));
    }
    if (ph.wait) jobs.push(tween({ duration: ph.wait, onUpdate: () => {} }));   // `wait`: rest on the picture a moment (it pauses and slows with the rest)
    /* a tagged part is the one being fitted: the highlight goes to it alone while it is up close (the case it goes into was
       lit too, and the QuickLock sank into it), and back to the step's parts when the tags go */
    if (ph.untag) { tagsClear(true); if (focusFrom) { hlApply(focusFrom.active, focusFrom.seats, focusFrom.context); focusFrom = null; } }
    for (const tg of ph.tag || []) { const inst = instances.get(tg.id); if (inst && !inst.styleHidden) tagAdd(inst, tg, my); }
    if (HIGHLIGHT && hl && ph.tag && ph.tag.length) {
      focusFrom = focusFrom || hl;
      const tagged = new Set(ph.tag.map((t) => t.id));   // the rest of the step's parts are what it goes into: the case
      hlApply(tagged, focusFrom.seats, new Set([...focusFrom.active, ...focusFrom.context].filter((id) => !tagged.has(id))));
    }
    // vanish/appear: the step-scripted twin of the faceplate tap-isolation —
    // fade EVERY currently-visible instance to nothing (then hide), and later
    // fade the hidden set back in. `room: 0|1` drives the table/grid/wall fade
    // via the same render-loop lerp the isolation uses (goTo resets it to 1).
    // Both are transient within the step (an `appear` always follows), so
    // prev/jump determinism is untouched; an aborted step never fires the
    // onDone hide (killTweens drops it) and applyState restores everything.
    if (ph.room !== undefined) fpEnv.target = ph.room;
    if (ph.vanish) {
      setDims(false); // the W/H/L callouts would float over the clean stage
      // `vanish: { keep: [ids] }` leaves those standing: the Push-Click cycle isolates one unit's own pieces
      const keep = new Set(ph.vanish.keep || []);
      for (const inst of instances.values()) {
        if (!inst.group.visible || keep.has(inst.cfg.id)) continue;
        const mats = [];
        inst.group.traverse(o => {
          if (!o.isMesh) return;
          // the highlight's look as it stands (an opaque part's tint), so `appear` fades back to it, not to the plain colours
          const m = cloneMaterial(HIGHLIGHT && hl && !o.material.transparent ? o.material : materialFor(inst, false, o.userData.zone));
          m.userData.rest = m.opacity; // 1 for every part shipping today; see restOf()
          m.transparent = true;
          o.material = m; mats.push(m);
        });
        vanished.add(inst.cfg.id);
        jobs.push(tween({
          duration: DUR.fade,
          onUpdate: k => mats.forEach(m => { m.opacity = restOf(m) * (1 - k); }),
          onDone: () => { inst.group.visible = false; },
        }));
      }
    }
    if (ph.appear) {
      setDims(!PAGES[cur]?.cover && !PAGES[cur]?.outro && cur - 1 === manifest.steps.length - 1); // callouts return with the world
      for (const id of vanished) {
        const inst = instances.get(id);
        if (!inst) continue;
        inst.group.visible = true;
        const mats = [];
        inst.group.traverse(o => { if (o.isMesh && o.material.transparent) mats.push(o.material); });
        jobs.push(tween({
          duration: DUR.fade,
          onUpdate: k => mats.forEach(m => { m.opacity = restOf(m) * k; }),
          onDone: () => inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); }),
        }));
      }
      vanished.clear();
    }
    // ghost: fade instances to translucent so you can see through them (e.g. a
    // cover, to reveal the pegs behind it); solid: fade them back opaque.
    (ph.ghost || []).forEach(g => {
      const inst = instances.get(g.id);
      const mats = [];
      inst.group.traverse(o => {
        if (!o.isMesh) return;
        const m = cloneMaterial(materialFor(inst, false, o.userData.zone));
        m.userData.rest = m.opacity;
        m.transparent = true;
        o.material = m; mats.push(m);
      });
      jobs.push(tween({ duration: DUR.fade, onUpdate: k => mats.forEach(m => { const r = restOf(m); m.opacity = r - 0.85 * r * k; }) }));
    });
    (ph.solid || []).forEach(g => {
      const inst = instances.get(g.id);
      const mats = [];
      inst.group.traverse(o => { if (o.isMesh && o.material.transparent) mats.push(o.material); });
      jobs.push(tween({
        duration: DUR.fade,
        onUpdate: k => mats.forEach(m => { const r = restOf(m); m.opacity = r * (0.15 + 0.85 * k); }),
        onDone: () => inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); })
      }));
    });
    // enter items normally stagger (parts arriving one by one). `sync: true`
    // moves them in unison — for a pre-assembled group sliding in as one piece
    // (e.g. a wall case with its QuickLocks already fitted).
    // Multi-tile landings (covers, footrails, brackets, rails) read too fast at
    // full speed and then fuse visually — pace them down so each tile is seen
    // arriving on its own. Manifests can override with an explicit `pace`.
    const tileCount = (ph.enter || []).filter(e => TILED_TYPES.has(typeByNode[instances.get(e.id).cfg.node])).length;
    const pace = ph.pace || (tileCount >= 2 ? 1.6 : 1);
    (ph.enter || []).forEach((e, n) => {
      const inst = instances.get(e.id);
      const to = basePos(inst, inst.staged);
      if (e.at) to.add(new THREE.Vector3(...e.at)); // land at a temporary offset (e.g. onto a popped-out drawer)
      const fromV = to.clone().add(new THREE.Vector3(...e.from));
      inst.group.visible = !inst.styleHidden;
      inst.group.position.copy(fromV);
      // `hinge`: arrive HELD at a hinge pose (a part stored at its end pose, shown first at its start) and
      // stay there until a `hinge` phase turns it home - the striker's far half lands flat, then folds
      if (e.hinge && inst.group.children[0]) setHinge(inst.group.children[0], e.hinge, e.hinge.from);
      // `via`: cumulative deltas from the landing point, glided through as ONE
      // arc-length-continuous motion — an approach + press-on reads as a single
      // swoop instead of easing to a dead stop at every phase boundary (the
      // faceplate dressing looked like it stalled mid-air, Joey 2026-07-13).
      // The eased k maps to distance along the polyline, so the path bends
      // still read as deliberate direction changes — there's just no stop.
      const pts = [fromV, to, ...(e.via || []).map(d => to.clone().add(new THREE.Vector3(...d)))];
      const legs = []; let total = 0;
      for (let s = 1; s < pts.length; s++) { total += pts[s].distanceTo(pts[s - 1]); legs.push(total); }
      // `spin: <turns>`: rotate the part about its own depth axis as it travels
      // — a screw visibly THREADS in rather than sliding (Joey 2026-07-24).
      // Parts are bottom-anchored (base at Y=0) and only X/Z are centred, so
      // spinning group.rotation.z would swing the screw around its base instead
      // of its shank; rotate the inner child about the mesh's own centre by
      // compensating the translation (p → R(p−c)+c). Positive θ reads CLOCKWISE
      // from behind the plate — where the person holding the driver is.
      const child = e.spin ? inst.group.children[0] : null;
      /* a part a held swing has posed (a handle screw threading into a door swung open, 2026-11-19): the spin goes on
         top of that pose - child = P * S, P the rig's pose of the child, S the turn about the part's own centre - and
         lands back on P, so the screw ends turned with the door */
      let rigPart = null;
      if (child) for (const rig of swingRigs.values()) { rigPart = rig.parts.find(q => q.id === e.id && q.P) || null; if (rigPart) break; }
      const S = rigPart ? new THREE.Matrix4() : null, SP = rigPart ? new THREE.Matrix4() : null;
      let pivot = null;
      if (child) {
        child.rotation.set(0, 0, 0); child.position.set(0, 0, 0);
        inst.group.updateMatrixWorld(true);
        pivot = inst.group.worldToLocal(new THREE.Box3().setFromObject(child).getCenter(new THREE.Vector3()));
        if (rigPart) rigPart.P.decompose(child.position, child.quaternion, child.scale);   // no frame shows it unturned
      }
      jobs.push(tween({
        duration: (DUR.enter + DUR.via * (e.via?.length || 0)) * pace, delay: ph.sync ? 0 : n * DUR.stagger * pace,
        onUpdate: k => {
          if (child) {
            // land on a whole number of turns so the resting pose is identity
            const th = k >= 1 ? 0 : e.spin * Math.PI * 2 * k;
            const px = pivot.x - (pivot.x * Math.cos(th) - pivot.y * Math.sin(th)), py = pivot.y - (pivot.x * Math.sin(th) + pivot.y * Math.cos(th));
            if (rigPart) {
              S.makeRotationZ(th).setPosition(px, py, 0);
              SP.copy(rigPart.P).multiply(S).decompose(child.position, child.quaternion, child.scale);
            } else {
              child.rotation.z = th;
              child.position.set(px, py, 0);
            }
          }
          if (!total) { inst.group.position.copy(pts[pts.length - 1]); return; }
          const d = k * total;
          let s = legs.findIndex(L => d <= L); if (s === -1) s = legs.length - 1;
          const prev = s === 0 ? 0 : legs[s - 1];
          const t = legs[s] === prev ? 1 : (d - prev) / (legs[s] - prev);
          inst.group.position.lerpVectors(pts[s], pts[s + 1], t);
        }
      }));
    });
    // dip: spring-loaded QuickLock tabs pressed DOWN while a unit slides over
    // them in THIS phase (enter, settle or move), then HELD until the `pop`
    // phase that must follow in the same step releases them - the mechanism
    // Joey filmed 2026-08-24 (integrated serpentine spring; the tab dips ~3 mm
    // under the slider's channel, then clicks up into the keyhole at full
    // seat). `from` = the fraction of the slide at which the slider's leading
    // edge first covers the tab - the generator computes it from geometry.
    // Rides each instance's INNER CHILD exactly like `spin`, so applyState's
    // child-zeroing self-heals any interruption, and dip+pop always net to
    // zero within the step - after-state math never sees the offset.
    if (ph.dip && ph.dip.length) {
      const nEnter = (ph.enter || []).length;
      const maxVia = Math.max(0, ...(ph.enter || []).map(e => e.via?.length || 0));
      const span = nEnter
        ? (DUR.enter + DUR.via * maxVia) * pace + (ph.sync ? 0 : (nEnter - 1) * DUR.stagger * pace)
        : ph.settle ? DUR.settle : DUR.move;
      ph.dip.forEach(dp => {
        const inst = instances.get(dp.id);
        const child = inst && inst.group.children[0];
        if (!child) return;
        const f0 = dp.from ?? 0.7, lead = Math.min(0.12, f0);
        jobs.push(tween({
          duration: span,
          onUpdate: k => {
            const e = k <= f0 - lead ? 0 : k >= f0 ? 1 : (k - (f0 - lead)) / lead;
            child.position.y = -QL_DIP * e * e * (3 - 2 * e);   // smoothstep press
          }
        }));
      });
    }
    // pop: the spring release - rise from the held dip with a small damped
    // overshoot, landing EXACTLY at 0 (k>=1 clamps, deterministic rest).
    (ph.pop || []).forEach((p, n2) => {
      const inst = instances.get(p.id);
      const child = inst && inst.group.children[0];
      if (!child) return;
      jobs.push(tween({
        duration: 320, delay: n2 * 45,
        onUpdate: k => {
          child.position.y = k >= 1 ? 0 : -QL_DIP * (1 - k) * (1 - k) * Math.cos(5.2 * k);
        }
      }));
    });
    // hinge: turn an inner child about its hinge (see setHinge) from `from` degrees to `to` (both default 0). Home is
    // 0 - the fold's far half goes from 180 to 0 - and a turn that ends at 0 lands EXACTLY on identity (k>=1), so the
    // after-state is rest and needs no bookkeeping, like `pop`. A turn AWAY from rest (`to` not 0: the PR-001's claws
    // closing on the striker, 2026-12-19) holds there until a later hinge phase brings it home within the same step;
    // a step must not end away from rest, because applyState puts every child back at identity. `ease` takes the move
    // curves by name (the claws spring open with the latch's `snap`); `hold` 0 means no delay, not the stagger.
    (ph.hinge || []).forEach((h, n3) => {
      const inst = instances.get(h.id);
      const child = inst && inst.group.children[0];
      if (!child) return;
      const a0 = h.from || 0, a1 = h.to || 0, ease = MOVE_EASE[h.ease];
      jobs.push(tween({
        duration: h.dur || DUR.move * 1.6, delay: h.hold ?? n3 * DUR.stagger, raw: !!ease,   // `dur`: its own length in ms, as a move's
        onUpdate: k => {
          if (k >= 1 && a1 === 0) { child.position.set(0, 0, 0); child.rotation.set(0, 0, 0); return; }
          const e = ease ? ease(Math.min(1, k)) : Math.min(1, k);
          setHinge(child, h, a0 + (a1 - a0) * e);
        }
      }));
    });
    // move: nudge already-placed instances by a delta (net deltas must cancel
    // by the end of the step so prev/jump's computed after-state stays true)
    (ph.move || []).forEach(m => {
      const inst = instances.get(m.id);
      const fromV = inst.group.position.clone();
      const to = fromV.clone().add(new THREE.Vector3(...m.by));
      /* `hold`: wait before starting. Phases run back to back, so without it a
         two-leg install reads as one continuous motion - the beat is what says
         "it is IN the slot now, and THAT was a separate action".
         `ease: 'detent'`: moves off, all but stops at mid-travel, then snaps
         home - a dovetail that catches and clicks (Joey 2026-08-28). */
      const ease = MOVE_EASE[m.ease];
      jobs.push(tween({
        duration: m.dur || (m.ease ? DUR.detent : DUR.move),   // `dur`: a move's own length in ms (the QuickLock's short press)
        delay: m.hold || 0,
        raw: !!ease,
        onUpdate: k => inst.group.position.lerpVectors(fromV, to, ease ? ease(k) : k)
      }));
    });
    /* swing (2026-11-19, the first-look cabinet): turn parts about a VERTICAL axis through a world point - a door on
       its hinge - open by `deg` and back shut within the one phase, so the step's after-state never sees it. The axis
       is given in the `anchor` instance's own frame (`pivot: [x, z]`, the door's), so it follows the anchor wherever a
       stage has put it. Like `spin` and `dip` it drives each part's INNER CHILD - child = G^-1 * W(theta) * G, with G
       the part's rest transform and W the world turn - so a part with its own pose (the handle stands upright) turns
       about the same world axis, and applyState's child-zeroing heals an interrupted swing. */
    (ph.swing || []).forEach(sw => {
      const anchor = instances.get(sw.anchor);
      if (!anchor) return;
      /* `to` holds the door at that fraction of `deg` for the rest of the step (the rig is kept per anchor, so a later
         phase's `to: 0` swings it back from where it is); without `to` it opens and shuts within the phase.
         The rig is taken at REST - each part's group as it stands home, the axis from the anchor's home - and a group
         that an enter or move has put somewhere else keeps that offset in world space on top of the turn: a door
         assembled out front turns about its own hinge edge there, and a rider that enters while the door is held open
         (a latch clip) appears carried round with it, its approach offset in world space.
         `tilt: { at, axis, deg, ids, to }` (the door hooked onto its top hinge first, 2026-11-19) adds a second turn,
         about a world axis through a world point (both in the stage's frame, like `pos`), applied after the swing to
         the listed parts only - the claws stay on the hinge while the door tips. `to` is its fraction, held like the
         swing's until a later phase takes it back to 0. */
      const held = sw.to != null || !!sw.tilt;
      let rig = held ? swingRigs.get(sw.anchor) : null;
      if (!rig) {
        const restWorld = inst => {
          const g = inst.group, was = g.position.clone();
          g.position.copy(basePos(inst, inst.staged)); g.updateMatrixWorld(true);
          const W = g.matrixWorld.clone();
          g.position.copy(was); g.updateMatrixWorld(true);
          return W;
        };
        const pivotW = new THREE.Vector3(sw.pivot[0], 0, sw.pivot[1]).applyMatrix4(restWorld(anchor));
        const parts = (sw.ids || []).map(id => instances.get(id)).filter(Boolean).map(inst => {
          const child = inst.group.children[0];
          child.position.set(0, 0, 0); child.rotation.set(0, 0, 0); child.updateMatrix();
          const G = restWorld(inst);
          // C0 keeps the child's own rest scale in the product, so the turn never rewrites it (closed = C0 exactly)
          return { id: inst.cfg.id, child, C0: child.matrix.clone(), G, Gi: G.clone().invert() };
        });
        rig = { pivotW, parts, open: THREE.MathUtils.degToRad(sw.deg || -100), f: 0, tilt: null, tf: 0 };
        if (held) swingRigs.set(sw.anchor, rig);
      }
      if (sw.tilt) {
        const frame = anchor.group.parent;
        frame.updateMatrixWorld(true);
        rig.tilt = {
          at: frame.localToWorld(new THREE.Vector3(...sw.tilt.at)),
          axis: new THREE.Vector3(...sw.tilt.axis).transformDirection(frame.matrixWorld),
          rad: THREE.MathUtils.degToRad(sw.tilt.deg || 0), ids: new Set(sw.tilt.ids || []),
        };
      }
      const T = new THREE.Matrix4(), R = new THREE.Matrix4(), Ti = new THREE.Matrix4(), W = new THREE.Matrix4(), Wt = new THREE.Matrix4(), M = new THREE.Matrix4();
      const sm = x => x * x * (3 - 2 * x);
      const pose = (f, tf) => {
        const { pivotW, tilt } = rig;
        T.makeTranslation(pivotW.x, pivotW.y, pivotW.z); R.makeRotationY(rig.open * f); Ti.makeTranslation(-pivotW.x, -pivotW.y, -pivotW.z);
        W.copy(T).multiply(R).multiply(Ti);
        if (tilt && tf) {
          T.makeTranslation(tilt.at.x, tilt.at.y, tilt.at.z); R.makeRotationAxis(tilt.axis, tilt.rad * tf); Ti.makeTranslation(-tilt.at.x, -tilt.at.y, -tilt.at.z);
          Wt.copy(T).multiply(R).multiply(Ti).multiply(W);
        }
        for (const p of rig.parts) {
          M.copy(p.Gi).multiply(tilt && tf && tilt.ids.has(p.id) ? Wt : W).multiply(p.G).multiply(p.C0);
          M.decompose(p.child.position, p.child.quaternion, p.child.scale);
          (p.P || (p.P = new THREE.Matrix4())).copy(M);   // kept for a verb that poses the child on top (spin)
        }
        rig.f = f; rig.tf = tf;
      };
      if (held) {
        const f0 = rig.f, f1 = sw.to ?? rig.f, t0 = rig.tf, t1 = sw.tilt ? (sw.tilt.to ?? 1) : rig.tf;
        const span = Math.max(Math.abs(f1 - f0), Math.abs(t1 - t0) * 0.6);
        jobs.push(tween({
          duration: sw.duration || 1300 * Math.max(0.3, span) * (ph.pace || 1), delay: sw.hold || 0,
          onUpdate: k => { const e = k >= 1 ? 1 : sm(k); pose(f0 + (f1 - f0) * e, t0 + (t1 - t0) * e); },
        }));
        return;
      }
      jobs.push(tween({
        duration: sw.duration || 2600, delay: sw.hold || 0,
        // out over the first 40 %, held open to 60 %, back shut by the end; exactly closed at k >= 1
        onUpdate: k => pose(k >= 1 ? 0 : k < 0.4 ? sm(k / 0.4) : k < 0.6 ? 1 : sm(1 - (k - 0.6) / 0.4), 0),
      }));
    });
    // fade: materialize instances at their final position ("…and repeat for
    // the rest") — one demonstrated install + a fade keeps big kits one step
    (ph.fade || []).forEach((f, n) => {
      const inst = instances.get(f.id);
      inst.group.visible = !inst.styleHidden;
      inst.group.position.copy(basePos(inst, inst.staged));
      const mats = [];
      inst.group.traverse(o => {
        if (!o.isMesh) return;
        const m = cloneMaterial(materialFor(inst, false, o.userData.zone));
        m.userData.rest = m.opacity;
        m.transparent = true;
        m.opacity = 0;
        o.material = m;
        mats.push(m);
      });
      jobs.push(tween({
        duration: DUR.fade, delay: n * 80,
        onUpdate: k => mats.forEach(m => { m.opacity = restOf(m) * k; }),
        onDone: () => inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); })
      }));
    });
    if (ph.settle) {
      for (const inst of instances.values()) {
        if (inst.cfg.stage !== ph.settle || !inst.staged) continue;
        const fromV = basePos(inst, true), to = basePos(inst, false);
        jobs.push(tween({
          duration: DUR.settle,
          onUpdate: k => inst.group.position.lerpVectors(fromV, to, k),
          onDone: () => { inst.staged = false; }
        }));
      }
    }
    await Promise.all(jobs);
    // a fade's onDone put materialFor back: tint again now, not at the beat's end (Sol 01a2673d). So do `appear` (the world back
    // after the faceplate's build stage: the drawer the front lands on came back black, 2026-12-12) and `solid` (a ghost undone)
    if (HIGHLIGHT && hl && my === animToken && ((ph.fade && ph.fade.length) || ph.appear || (ph.solid && ph.solid.length))) hlApply(hl.active, hl.seats, hl.context);
    // land: a staged group's own move phases already carried it to final — mark
    // it un-staged (and snap exactly home) so prev/jump matches. No tween.
    if (ph.land) for (const inst of instances.values()) {
      if (inst.cfg.stage !== ph.land) continue;
      inst.staged = false;
      inst.group.position.copy(basePos(inst, false));
    }
  }
  if (HIGHLIGHT && my === animToken) hlLanded();
}

// ---------- camera ----------
/* The workspace's framing (2026-10-12, Astra: "fit the projected model bounds with modest padding, rather than
   treating 'nothing overlaps' as the only success criterion"). The sphere fit above is the start; this walks
   the distance in so the PROJECTED box of the build fills FILL of the free region (the canvas minus the safe
   area's bands), whichever axis is tighter. Three refinements are enough for a perspective camera. */
const FIT_FILL = 0.84;
const _fitProbe = new THREE.PerspectiveCamera(40, 1.6, 1, 1e5);
const _fitV = new THREE.Vector3();
function fitProjected(r, t, p, target, fov, box = assembledBox) {
  const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1;
  const fw = Math.max(0.1, (W - safeArea.left - safeArea.right) / W), fh = Math.max(0.1, (H - safeArea.top - safeArea.bottom) / H);
  const dir = new THREE.Vector3(Math.sin(p) * Math.sin(t), Math.cos(p), Math.sin(p) * Math.cos(t));
  _fitProbe.fov = fov; _fitProbe.aspect = camera.aspect || 1.6; _fitProbe.updateProjectionMatrix();
  const b = box, floor = r * 0.25;   // never closer than a quarter of the sphere fit
  for (let k = 0; k < 3; k++) {
    _fitProbe.position.copy(dir).multiplyScalar(r).add(target); _fitProbe.lookAt(target); _fitProbe.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      _fitV.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(_fitProbe);
      if (_fitV.z > 1) return r;   // a corner behind the probe: keep the sphere fit
      x0 = Math.min(x0, _fitV.x); x1 = Math.max(x1, _fitV.x); y0 = Math.min(y0, _fitV.y); y1 = Math.max(y1, _fitV.y);
    }
    const need = Math.max((x1 - x0) / (2 * fw), (y1 - y0) / (2 * fh)) / FIT_FILL;
    if (!isFinite(need) || need <= 0) return r;
    r = Math.max(floor, r * need);
    if (Math.abs(need - 1) < 0.01) break;
  }
  return r;
}
function camPos(preset) {
  const t = THREE.MathUtils.degToRad(preset.t), p = THREE.MathUtils.degToRad(preset.p);
  let target = new THREE.Vector3(...preset.target);
  /* A WHOLE-BUILD SHOT OUTSIDE ASSEMBLE AIMS AT THE BUILD'S MIDDLE (T5 of the full pass, 2026-12-12). The generator aims its
     whole-build shots at the bottom row (y 117 on a 185 build whose box runs 112 to 247), and fitProjected fits the box's
     EXTENT as if it were centred on the aim: off-centre, the build sat high - an Under-Table kit filled the stage and ran under
     the toolbar and the top bar, a wall kit's top crossed the toolbar's band. In the planner's workspaces (a safe area, Assemble
     closed) the aim is the box's centre, so the fit holds; Assemble's own shots keep the generator's aim. */
  // ...and a box that must show with it (makeRoom: the "+" spots, an open door) widens what is framed (re-test N7)
  const extra = preset.fit && safeArea && !asmOpen && !assembledBox.isEmpty() ? fitExtraBox() : null;
  const fitB = extra ? extra.union(assembledBox) : assembledBox;
  if (preset.fit && safeArea && !asmOpen && !assembledBox.isEmpty()) target = fitB.getCenter(new THREE.Vector3());
  // whole-build presets carry `fit` (a margin) — frame to the actual bounds at
  // the current aspect; `fitR` frames a preset-supplied RADIUS in mm the same
  // aspect-aware way (the faceplate cinematic — a fixed r overfilled portrait
  // phones, whose horizontal fov is tiny); others use their tuned r.
  // `coverBox` frames the cover's OFF-CENTRE composition: a plain `fit` would
  // re-centre the build and throw the box-art layout away, so fit the stated
  // half-extents at the live aspect and never come closer than the tuned r.
  // `fitBox` frames a stated box (the exploded overview, overviewCam) the way `fit` frames the assembled one
  let r = preset.coverBox ? coverDistance(preset.coverBox, preset.fov || 40, preset.r)
    : preset.fitR ? fitDistanceFor(preset.fitR, preset.fov || 40)
    : preset.fitBox ? fitDistanceFor(preset.fitBox.getSize(new THREE.Vector3()).length() / 2, preset.fov || 40)
    : preset.fit ? fitDistance(preset.fit, preset.fov || 40) : preset.r;
  if (safeArea && preset.fit && !assembledBox.isEmpty()) r = fitProjected(r, t, p, target, preset.fov || 40, fitB);
  else if (safeArea && preset.fitBox) r = fitProjected(r, t, p, target, preset.fov || 40, preset.fitBox);
  const pos = new THREE.Vector3(
    r * Math.sin(p) * Math.sin(t),
    r * Math.cos(p),
    r * Math.sin(p) * Math.cos(t)
  ).add(target);
  return { pos, target };
}
// user camera override — orbit/zoom during a step and the guided camera stops
// fighting you (per-phase retargets included). A "resume" button returns to
// wherever the tour camera last wanted to be (google-maps-style re-center).
// The cover and outro reset it (they own the camera); replay keeps it, so an
// installation can be studied up close from any angle. In the planner's Assemble
// the next step or shot takes it back (guideBack, below).
let camOverride = false, interactFrom = null;
function setCamOverride(on) {
  const was = camOverride; camOverride = on;
  document.getElementById('btn-cam').classList.toggle('hidden', !on);
  if (was !== on && typeof opts !== 'undefined' && opts.onCamFree) opts.onCamFree(on);   // the shell's toolbar lights its camera button (Assemble, 2026-10-20)
}
/* A TAKEN CAMERA LASTS UNTIL THE INSTRUCTIONS HAVE SOMETHING NEW TO SHOW (Joey, 2026-12-23: "after I move the camera a little,
   the guided camera never comes back" - one nudge, in Build even, and every later step played from wherever the camera stood,
   the screws behind a faceplate never seen). In Assemble the guide has the camera again at
     - a new step or beat: Next, Back, a step picked in the list, the stage card, arriving from another workspace (guideBack);
     - a new shot inside a step: a phase with a camera of its own, the faceplate's turn round to its screws (newShot).
   Between two shots it stays the visitor's. Nobody is pulled off a drag: the step waits at the shot until they let go. Replay
   keeps their camera for the step's opening, so an installation can still be studied from any angle; its close-ups come.
   Everywhere else a taken camera stays taken: an edit in Build never moves it. */
const guided = () => IN_SHELL && asmOpen;
function guideBack() { if (guided() && camOverride) setCamOverride(false); }
let letGo = [];   // steps waiting at a shot for the visitor's hand to come off the camera; the controls' 'end' lets them on
async function newShot(token) {   // false: the step was left while it waited
  if (guided() && interactFrom) await new Promise((r) => letGo.push(r));
  if (token !== animToken) return false;
  guideBack();
  return true;
}
/* ⚠ A TAP NEVER TAKES THE CAMERA (2026-10-22). `moved` below is the camera's own travel between press and release, and
   a guided move (the boot's fly-in, a layout change's re-frame, the camera button's return) travels by itself: a click
   on a "+" inside one handed the camera to the visitor, and from then on the guide stopped following the build (found
   tracing the refused-cell e2e case; its e2e case measures both). So the press is followed too: one whose pointers all
   stay within TAP_PX of where they went down is a tap, the 6 px the pointerup below uses to tell a tap from an orbit's
   release. A drag or a pinch travels further, and a wheel has no press, so they still take it, mid-flight or not.
   Down and move are caught on the way in, before the controls; a release is dropped on the way out, after the
   controls' document listener has sent 'end'. */
const TAP_PX = 6;
let press = null;   // { at: Map(pointerId -> [x, y]), travel } for the press on the stage in progress
addEventListener('pointerdown', e => {
  if (e.target !== canvas) return;
  if (e.isPrimary || !press) press = { at: new Map(), travel: 0 };
  press.at.set(e.pointerId, [e.clientX, e.clientY]);
}, true);
addEventListener('pointermove', e => { const s = press && press.at.get(e.pointerId); if (s) press.travel = Math.max(press.travel, Math.hypot(e.clientX - s[0], e.clientY - s[1])); }, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (press && press.at.delete(e.pointerId) && !press.at.size) press = null; });
addEventListener('wheel', () => { press = null; }, true);   // a wheel is never a tap, whatever press came before it
controls.addEventListener('start', () => {
  interactFrom = { p: camera.position.clone(), t: controls.target.clone() };
});
controls.addEventListener('end', () => {
  if (letGo.length) { const w = letGo; letGo = []; w.forEach((r) => r()); }   // resolved after this handler: a camera just taken goes back to the shot that waited
  if (!interactFrom || cinema.on) { interactFrom = null; return; }
  const moved = camera.position.distanceTo(interactFrom.p) + controls.target.distanceTo(interactFrom.t);
  const tap = !!press && press.travel <= TAP_PX;
  if (moved > 4 && !tap) setCamOverride(true); // a real orbit/zoom — an identify tap doesn't move the camera, and a guided move under one is not the visitor's
  interactFrom = null;
});

let camTweenToken = 0, curCamPreset = null;
/* `arc`: round the target instead of straight to the new place - front to back in a straight line goes through the part, and home
   again through the build */
function tweenCamera(preset, duration = 900, force = false, arc = false) {
  if (!preset) return Promise.resolve();
  curCamPreset = preset;                 // always record the tour's intent — Resume returns here
  if (camOverride && !force) return Promise.resolve(); // the user owns the camera right now
  const my = ++camTweenToken;
  panArea = safeArea;   // a fit: the picture takes the panels as they are now (a quiet card change included)
  const { pos, target } = camPos(preset);
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const fov0 = camera.fov, fov1 = preset.fov || 40; // cover uses a telephoto fov
  const s0 = arc && new THREE.Spherical().setFromVector3(p0.clone().sub(t0)), s1 = arc && new THREE.Spherical().setFromVector3(pos.clone().sub(target)), s = arc && new THREE.Spherical();
  if (arc) s1.theta = s0.theta + Math.atan2(Math.sin(s1.theta - s0.theta), Math.cos(s1.theta - s0.theta));   // the short way round
  return tween({
    duration,
    onUpdate: k => {
      if (my !== camTweenToken) return;
      controls.target.lerpVectors(t0, target, k);
      if (arc && k < 1) { s.set(s0.radius + (s1.radius - s0.radius) * k, s0.phi + (s1.phi - s0.phi) * k, s0.theta + (s1.theta - s0.theta) * k); camera.position.setFromSpherical(s).add(controls.target); }
      else camera.position.lerpVectors(p0, pos, k);
      if (fov0 !== fov1) {
        camera.fov = fov0 + (fov1 - fov0) * k;
        camera.updateProjectionMatrix();
      }
    }
  });
}

// ---------- UI ----------
// Pages = [cover, ...manifest steps]. The cover is synthetic (page 0); the
// checklist/exploded page is the unnumbered intro; assembly steps count from 1.
const $ = id => document.getElementById(id);
let PAGES = [], dots = [], cur = 0;
function buildPages() {
  PAGES = [{ cover: true }, ...manifest.steps, { outro: true }];
  const wrap = $('step-dots');
  wrap.innerHTML = ''; // rebuilt on re-mount (step count can change)
  dots = PAGES.map((_, i) => {
    const d = document.createElement('div');
    d.className = 'dot';
    // the final ASSEMBLY step (2nd-to-last page) is the finished build — mark
    // it so customizers can jump straight there from anywhere on the timeline
    if (i === PAGES.length - 2) { d.classList.add('finish'); d.title = 'Skip to the finished build'; }
    d.onclick = () => goTo(i);
    wrap.appendChild(d);
    return d;
  });
}

// Every outbound link in the viewer is built here — store buttons, the ▾ menu,
// hardware buy chips, "Get filament", the label-generator pill — so this is the
// one place that needs instrumenting, and any link added later is covered for
// free. `ev` overrides the derived name where the destination host doesn't tell
// the whole story (a filament buy and a magnet buy are both amazon.com).
/* Affiliate clicks all report as `buy:<kind>:<what>` — ONE prefix, so the
   dashboard can group every monetisable click without also sweeping in
   `filament:<brand>`, which is a colour PICK in the designer and means the
   opposite thing (a design choice, not a purchase intent).

   Hardware resolves to the LISTING id from generate.js BUY, so a row reads
   `buy:hardware:magnet-n52-10x2` — which affiliate link converted, not merely
   that one did. Falls back to `unknown` rather than dropping the click, so a
   BUY entry added without an id still counts and shows up as something to fix. */
const buyEvent = b => 'buy:hardware:' + (b.id || 'unknown');

/* Filament reports BRAND + PRODUCT LINE, resolved from FILAMENT_DB by the
   colour the user actually picked. Deliberately NOT the colour label: that is
   a ~70-value long tail that would leave every dashboard row sitting at 1, and
   it's the rule that keeps event names free of user-visible values (same
   reason the pick handler sends brand only). Line is included because it maps
   to a distinct product page — Panchroma PLA and Panchroma Silk are separate
   listings, so "which line sells" is answerable while the tail stays short. */
function buyFilamentEvent(pick) {
  // No pick means the generic "Shop filament →", whose href is FILAMENT_DB[0] —
  // mirror that here so the event names the page the click actually opens.
  const src = pick ? FILAMENT_DB.find(f => f.colors.some(c => c.label === pick.name))
                   : FILAMENT_DB[0];
  return 'buy:filament:' + (src ? slug(src.brand + '-' + src.line) : 'unknown');
}

/* Which hosts pay a commission. HOST-driven so rel=sponsored and the disclosure
   lines can never drift from the truth of an individual URL — the filament
   menu mixes Amazon and Polymaker (paid) with Printed Solid (plain), so a
   blanket label would misstate the relationship in one direction or the other.
   When a store becomes a paid program (e.g. Polymaker tracked links), its host
   joins this list and every surface updates at once. The rule since 2026-10-24
   (Joey; the planner's colors.js carries the same words): a paid link keeps a
   PLAIN label - no "· paid link" suffix anywhere - and the disclosure is one
   plain commission line next to the links plus Amazon's sentence once; never
   "affiliate link" alone (the FTC FAQ's example of an unclear label). */
const PAID_HOSTS = [/(^|\.)amzn\.to$/, /(^|\.)amazon\.[a-z.]+$/, /^link\.amazon$/,   // link.amazon: Amazon's newer short links (2026-12-07; colors.js PAID)
  // Polymaker Ambassador tracked links (2026-08-07) — every FILAMENT_DB
  // Polymaker url routes through /JERRARI, so the whole host is paid now
  /(^|\.)shop\.polymaker\.com$/];
function isPaidLink(href) {
  try { return PAID_HOSTS.some(re => re.test(new URL(href).hostname.toLowerCase())); }
  catch (e) { return false; }
}

function linkEl(text, href, ev) {
  const a = document.createElement('a');
  a.className = 'dl-link';
  a.href = href;
  a.target = '_blank';
  // a paid link carries rel=sponsored (the analytics and #paid-note read it)
  // under its plain label: the disclosure is the caller's one line right under
  // the links (the identify card, the checklist rows) and the #paid-note line.
  // Until 2026-10-24 this added " · paid link" to the label (Joey: "paid" read
  // as if a brand had paid to be listed)
  a.rel = isPaidLink(href) ? 'noopener sponsored' : 'noopener';
  a.textContent = text;
  a.addEventListener('click', () => track(ev || 'out:' + outTarget(href)));
  return a;
}
/* Paid-link disclosure, consolidated 2026-09-18 (Joey: the paragraph in the
   identify card ate the card and read as "super serious"; Astra's layout). Two
   parts, from the sources read that day:
   1. NEAR the paid links: plain link labels with one plain commission line
      right under them (cardDisclosure) - the identify card, the checklist's
      hardware rows and, since 2026-09-19, the parts list. Until 2026-10-24
      linkEl and markFmBuy also put "· paid link" on a link's own label (the
      FTC Endorsement Guides FAQ: "'Paid link' right next to an affiliate link
      should be an adequate disclosure"); Joey dropped that suffix everywhere
      ("paid" read as if a brand had paid to be listed), so the line beside the
      links is the proximate disclosure, and for the filament picker's buy link
      (markFmBuy) it is the #paid-note line below. The same FAQ says a bare
      "affiliate link" may not be understood - never use that alone.
   2. ON THE SITE, clearly: Amazon's own sentence (Associates Operating
      Agreement s.5: "clearly and prominently state ... on your Site ...: 'As an
      Amazon Associate I earn from qualifying purchases.'" - kept VERBATIM, a
      house rule: the agreement also accepts "any substantially similar
      statement previously allowed", but the exact words need no judgement
      call). It lives in ONE shared line, #paid-note, at the bottom of
      the stage while any Amazon link is on screen, instead of in every panel.
      A visible Polymaker link adds the Ambassador sentence there, unless the
      identify card's own line already names Polymaker.
   Visibility is read from the DOM (a[rel~=sponsored], set by linkEl and
   markFmBuy on every paid link), so a new surface is covered without being
   wired in; the interval is the catch-all, schedulePaidNote the fast path.
   ⚠ `var`, not const/let: the hooks that call schedulePaidNote can run during
   the boot's top-level awaits, BEFORE this part of the module has evaluated -
   a let/const read there is a TDZ ReferenceError (the qualityReady lesson). */
var PAID_PROGRAMS = [
  ['amazon',    /(^|\.)(amzn\.to|amazon\.[a-z.]+)$|^link\.amazon$/],
  ['polymaker', /(^|\.)shop\.polymaker\.com$/],
];
// the store a link lands on, for button text ("Get filament on Amazon")
var STORE_PHRASES = [
  [/(^|\.)(amzn\.to|amazon\.[a-z.]+)$|^link\.amazon$/, 'on Amazon'],
  [/(^|\.)shop\.polymaker\.com$/,       'from Polymaker'],
  [/(^|\.)printedsolid\.com$/,          'from Printed Solid'],
];
function hostOf(href) {
  try { return new URL(href).hostname.toLowerCase(); } catch (e) { return ''; }
}
function paidProgramOf(href) {
  if (!isPaidLink(href)) return null;
  const hit = (PAID_PROGRAMS || []).find(([, re]) => re.test(hostOf(href)));
  return hit ? hit[0] : 'other';
}
function storePhrase(href) {
  const hit = (STORE_PHRASES || []).find(([re]) => re.test(hostOf(href)));
  return hit ? hit[1] : '';
}
// the identify card's one line under its paid link(s). Hardware chip labels
// ("10×2 mm") don't name their store, so that line does; the filament button
// already says "on Amazon" / "from Polymaker"
function cardDisclosure(programs, chips) {
  const poly = programs.has('polymaker'), amazon = programs.has('amazon');
  if (poly && !amazon)
    return 'As a Polymaker Ambassador I earn a small commission - it costs you nothing extra.';
  // unreachable today (chips are all Amazon and a card never shows chips with a
  // filament link), but the invariant lives in colour-locking, not here - if it
  // ever breaks, the Polymaker link must still be disclosed where it sits
  if (poly && amazon)
    return 'I earn a small commission on these Amazon links and, as a Polymaker Ambassador, on Polymaker’s - at no extra cost to you.';
  if (chips && amazon)
    return 'Amazon links - I earn a small commission, at no extra cost to you.';
  return 'I earn a small commission - it costs you nothing extra.';
}
// the shared line at the bottom of the stage. Its job is Amazon's site-level
// sentence; Polymaker joins only when nothing on screen names it already (the
// identify card's own line does, and saying it twice was the clutter this
// replaced). An empty string hides the line.
function paidNoteText(programs, polymakerNamed = false) {
  const s = [];
  if (programs.has('amazon')) s.push('As an Amazon Associate I earn from qualifying purchases.');
  if (programs.has('polymaker') && !polymakerNamed)
    // both sentences say "commission": with the "· paid link" suffix gone (2026-10-24) this line is the only
    // disclosure of a Polymaker link shown beside Amazon ones (Sol 01a16c4a)
    s.push(programs.has('amazon') ? 'I’m also a Polymaker Ambassador and earn a commission on Polymaker links.' : 'I’m a Polymaker Ambassador and earn a commission on Polymaker links.');
  if (programs.has('other') && !s.length) s.push('I earn a small commission on these links, at no extra cost to you.');   // a paid host that is neither program (none today)
  return s.join(' ');
}
function linkShown(a) {
  return a.checkVisibility ? a.checkVisibility({ visibilityProperty: true }) : a.getClientRects().length > 0;
}
function updatePaidNote() {
  const note = document.getElementById('paid-note');
  if (!note) return;
  const programs = new Set();
  for (const a of document.querySelectorAll('a[rel~="sponsored"]'))
    if (linkShown(a)) programs.add(paidProgramOf(a.href) || 'other');
  const polymakerNamed = [...document.querySelectorAll('.link-note')]
    .some((n) => linkShown(n) && n.textContent.includes('Polymaker'));
  const text = paidNoteText(programs, polymakerNamed);
  const on = text !== '';
  if (on && note.textContent !== text) note.textContent = text;
  note.classList.toggle('hidden', !on);
  document.body.classList.toggle('paid-note-on', on);
  // the stage's bottom-anchored UI makes room for the line's REAL height - one
  // line on a desktop, two on a narrow phone. Measured only when the text or
  // the width changes: offsetHeight forces a layout, and this runs 4x a second
  const key = on ? text + '|' + innerWidth : '';
  if (on && key !== paidNoteMeasured) {
    document.body.style.setProperty('--paid-note-h', note.offsetHeight + 'px');
    paidNoteMeasured = key;
  }
}
var paidNoteMeasured = '';
var paidNoteQueued = false;
function schedulePaidNote() {
  if (paidNoteQueued) return;
  paidNoteQueued = true;
  requestAnimationFrame(() => { paidNoteQueued = false; updatePaidNote(); });
}
if (!IS_PART) setInterval(updatePaidNote, 250);
// hostname → a fixed short id, so `out:` stays a small closed vocabulary and a
// raw url can never become an event name
const OUT_HOSTS = [
  [/(^|\.)printables\.com$/,            'printables'],
  [/(^|\.)thangs\.com$/,                'thangs'],
  [/(^|\.)than\.gs$/,                   'thangs'],     // the short domain LINKS actually uses
  [/(^|\.)makerworld\.com$/,            'makerworld'],
  [/(^|\.)cults3d\.com$/,               'cults'],
  [/^(edgelabel|classic)\.jerrari3d\.com$/, 'labelgen'],
  [/(^|\.)jerrari3d\.com$/,             'jerrari'],
  [/(^|\.)(amzn\.to|amazon\.[a-z.]+)$/, 'amazon'],
  [/(^|\.)(x\.com|youtube\.com)$/,      'social'],
];
function outTarget(href) {
  try {
    const host = new URL(href, location.href).hostname.toLowerCase();
    for (const [re, id] of OUT_HOSTS) if (re.test(host)) return id;
  } catch (e) { /* malformed href — fall through */ }
  return 'other';
}
/* A model download's event for the workspaces' own links (the Parts list, its "free to try" line, the Colors card):
   out:<store> for Printables, Thangs, MakerWorld or Cults (STORES below), null for any other host, so a hardware or
   filament link (buy:) can never also count as a download. The dashboard's downloads read these names; the old planner
   sent them until the 2026-10-23 cutover, and the merged planner's Parts list never did until now. */
function outEvent(href) {
  const id = outTarget(href);
  return STORE_BY_ID[id] ? 'out:' + id : null;
}

// ---------- model stores (Printables / Thangs / MakerWorld / Cults) ----------
// A part's `links` object carries one url per store key. Rows show ONE button —
// the user's preferred store — plus a ▾ listing the others that actually have
// this part. That keeps a row the same width no matter how many stores exist:
// adding one is a row here plus the url key in generate.js LINKS/LINKS_BY_LEN
// (and the planner's LINK_OVERRIDES — mirror both).
// `order` is the fallback chain when the preferred store doesn't carry a part:
// Printables first, it has the most complete catalog.
const STORES = [
  { id: 'printables', key: 'p', label: 'Printables', host: 'printables.com' },
  { id: 'thangs',     key: 't', label: 'Thangs',     host: 'thangs.com' },
  { id: 'makerworld', key: 'm', label: 'MakerWorld', host: 'makerworld.com' },
  { id: 'cults',      key: 'c', label: 'Cults 3D',   host: 'cults3d.com' },
];
/* MakerWorld is HIDDEN for now (Joey, 2026-10-18: "lets just hide makerworld and cults for now until eventually i
   upload more models there"): few parts have a page there. It stays in STORES so a visitor who arrives from it
   (?from=, the referrer) is still counted, but no link, ▾ entry or picker option shows it.
   Cults 3D is SHOWN again (Joey, 2026-11-27: "we should have another session start adding the cults links to the
   planner and catalog"), once its MODULITH pages were up. A part links Cults only through a real `c:` page in
   generate.js LINKS / LINKS_BY_LEN, never a search; a part without one leaves Cults out of its links, so a Cults
   preference falls through to the next store that has the part (storesFor), and the button names that store. */
const SHOWN_STORES = new Set(['printables', 'thangs', 'cults']);
const STORE_BY_ID = Object.fromEntries(STORES.map(s => [s.id, s]));
const STORE_STORE_KEY = 'gen2-store'; // preference is a VIEWER-wide pref, not per-kit
// Which platform's listing did they arrive from? `?from=` is OUR param, so
// GoatCounter can't read it the way it natively reads `ref`/`utm_source` — and
// it's the attribution that says which listing is actually doing the work.
// (Bare referrers need no event: GoatCounter records those itself.)
{
  const f = (new URLSearchParams(location.search).get('from') || '').toLowerCase();
  if (STORE_BY_ID[f]) track('from:' + f);
}
// Which store did the visitor come from? entry.js entryStore reads `?from=`
// (ours), then `?utm_source=` (the Thangs and Cults descriptions), then the old
// address's forwarded `?ref=`, then document.referrer. Since 2026-12-17 the
// listing WINS FOR THAT VISIT, over a saved pick (Joey's phone: a Thangs link
// opened on Printables), until the visitor picks a store in this tab
// (STORE_PICKED_KEY, set by a local setStorePref and by the Parts list's
// switch). It is never written to the saved preference, so the next untagged
// visit opens on the visitor's own pick.
function storeFromEntry() {
  return entryStore(location.search, document.referrer);
}
function storePickedOver(entry) {   // a pick this tab made over THIS listing (entry.js STORE_PICKED_KEY)
  try { return sessionStorage.getItem(STORE_PICKED_KEY) === entry; } catch (e) { return false; }
}
let storePref = (() => {
  const arrived = storeFromEntry();
  if (arrived && SHOWN_STORES.has(arrived) && !storePickedOver(arrived)) return arrived;
  let saved = null;
  try { saved = localStorage.getItem(STORE_STORE_KEY); } catch (e) { /* private mode */ }
  if (saved && STORE_BY_ID[saved] && SHOWN_STORES.has(saved)) return saved;
  // nothing saved: the listing even after a pick this visit (a pick writes the saved key, so this is private mode);
  // a visitor from a hidden store is still counted (`from:`), but prefers the first shown store
  return arrived && SHOWN_STORES.has(arrived) ? arrived : STORES[0].id;
})();
let storePrefT = 0; // stamp for the planner relay (newest-wins, like colors)
try { storePrefT = +(localStorage.getItem(STORE_STORE_KEY + ':t') || 0) || 0; } catch (e) {}
function persistStorePref() {
  try {
    localStorage.setItem(STORE_STORE_KEY, storePref);
    localStorage.setItem(STORE_STORE_KEY + ':t', String(storePrefT));
  } catch (e) { /* private mode — the relay still works in-session */ }
}
function setStorePref(id, { relay = true } = {}) {
  if (!STORE_BY_ID[id] || !SHOWN_STORES.has(id) || id === storePref) return; // the no-op guard also keeps the event honest; a hidden store (a relay from an older page) is not taken
  // only a LOCAL pick counts — this same function receives the planner's relay,
  // and the planner already tracks its own linksite: choice (double-counting a
  // single decision would make the store split look twice as busy as it is)
  if (relay) track('store-pref:' + id);
  storePref = id;
  if (relay) { storePrefT = Date.now(); postStorePrefToPlanner(); try { sessionStorage.setItem(STORE_PICKED_KEY, storeFromEntry() || 'none'); } catch (e) { /* private mode */ } }   // a local pick outranks the listing for the rest of the visit
  persistStorePref();
  renderChecklist();                                  // BOM rows re-label
  if (selectedId && instances.has(selectedId)) {      // and so does the open card
    const inst = instances.get(selectedId), t = typeByNode[inst.cfg.node];
    renderIdentifyLinks(partInfoByNode[inst.cfg.node], !colorLocked(t) && customColors[t] ? customColors[t] : null);
  }
  renderStorePicker();
}
// every store that actually carries this part, preferred first then fallback order
function storesFor(links) {
  if (!links) return [];
  const have = STORES.filter(s => SHOWN_STORES.has(s.id) && links[s.key]);   // a hidden store never shows (SHOWN_STORES)
  const pref = have.filter(s => s.id === storePref);
  return [...pref, ...have.filter(s => s.id !== storePref)];
}
// Renders the model links for one part: primary button NAMES the store it
// opens (so a Printables-only part under a MakerWorld preference is never a
// surprise), plus a ▾ for the rest. Stores without this part are omitted, not
// greyed — a menu of dead entries is noise.
function appendStoreLinks(box, links) {
  const have = storesFor(links);
  if (!have.length) return;
  const [primary, ...rest] = have;
  box.appendChild(linkEl(primary.label, links[primary.key]));
  if (!rest.length) return;
  const wrap = document.createElement('span');
  wrap.className = 'dl-more';
  const btn = document.createElement('button');
  btn.className = 'dl-more-btn';
  btn.type = 'button';
  btn.textContent = '▾';
  btn.title = 'Other sites for this part';
  btn.setAttribute('aria-label', 'Other sites for this part');
  const menu = document.createElement('div');
  menu.className = 'dl-more-menu hidden';
  for (const s of rest) {
    const a = linkEl(s.label, links[s.key]);
    a.classList.add('dl-more-item'); // ADD to dl-link — replacing it dropped the pill styling (default blue link, Joey's repro)
    // opening a store from the menu makes it your default — the preference is
    // set BY USE, so there's nothing to discover in a settings screen
    a.addEventListener('click', () => setStorePref(s.id));
    menu.appendChild(a);
  }
  btn.onclick = e => { e.stopPropagation(); closeStoreMenus(menu); menu.classList.toggle('hidden'); };
  wrap.append(btn, menu);
  box.appendChild(wrap);
}
function closeStoreMenus(except) {
  for (const m of document.querySelectorAll('.dl-more-menu'))
    if (m !== except) m.classList.add('hidden');
}
addEventListener('click', () => closeStoreMenus(null)); // click-away closes

// Explicit picker for people who'd rather set it up front than discover it via
// the ▾. Lives beside Copy list / Download CSV — where the links already are.
function renderStorePicker() {
  const sel = $('store-select');
  if (!sel) return;
  if (!sel.options.length)
    for (const s of STORES) if (SHOWN_STORES.has(s.id)) sel.appendChild(Object.assign(document.createElement('option'), { value: s.id, textContent: s.label }));
  sel.value = SHOWN_STORES.has(storePref) ? storePref : STORES[0].id;   // a preference for a hidden store shows as the first
}
$('store-select').onchange = e => setStorePref(e.target.value);
renderStorePicker();

// The identify card's link row — shared by setSelected and both style-cycle
// handlers (they rebuild the card in place), so a store-preference change can
// re-render it from one call.
function renderIdentifyLinks(info, filament = null) {
  const linksEl = $('identify-links');
  linksEl.innerHTML = '';
  appendStoreLinks(linksEl, info?.links);
  // Paid links here carry plain labels, ONE plain commission line sits right
  // under them, and the filament button names its store (Astra 2026-09-18;
  // this replaced a four-line paragraph that covered both programs whatever
  // the card showed; since 2026-10-24 every surface reads this way). Amazon's
  // own sentence is the shared #paid-note line. Judged by HOST: a Printed
  // Solid pick is a plain link and brings no line; a Polymaker pick names only
  // Polymaker. A card shows chips OR a filament link, never both - bought
  // hardware is colour-locked.
  const programs = new Set();
  const chips = info?.links?.buy || [];
  // purchased hardware: Amazon affiliate buy options (generate.js BUY)
  for (const b of chips) {
    linksEl.appendChild(linkEl(b.label, b.url, buyEvent(b)));
    const p = paidProgramOf(b.url); if (p) programs.add(p);
  }
  if (filament) {
    const where = storePhrase(filament.url);
    linksEl.appendChild(linkEl(where ? `Get filament ${where}` : 'Get filament', filament.url, buyFilamentEvent(filament)));
    const p = paidProgramOf(filament.url); if (p) programs.add(p);
  }
  if (programs.size) {
    const line = document.createElement('div');
    line.className = 'link-note';
    line.textContent = cardDisclosure(programs, chips.length > 0);
    linksEl.appendChild(line);
  }
  schedulePaidNote();
}

// ---------- build options (generated builds only; static kits skip it) ----------
const drawersInBuild = () => build ? build.placed.filter(u => u.fill === 'decor' || u.fill === 'classic') : [];
const allStopperKeys = () => drawersInBuild().flatMap(u => Array.from({ length: u.w }, (_, k) => `${u.id}:${k}`));
function optSeg(label, options, activeVal, onPick) {
  const row = document.createElement('div'); row.className = 'opt-row';
  const lab = document.createElement('span'); lab.className = 'opt-label'; lab.textContent = label;
  const grp = document.createElement('div'); grp.className = 'opt-seg';
  for (const o of options) {
    const b = document.createElement('button');
    b.textContent = o.label;
    if (o.val === activeVal) b.classList.add('on');
    /* An option can be OFFERED BUT REFUSED here (2026-12-18, Push-Click on a wall build): it is a
       real choice on other builds, so it stays in the row with its reason rather than vanishing -
       a missing control teaches nothing. `title` carries the reason on hover and `aria-disabled`
       to a screen reader; the click is simply not wired. */
    if (o.title) b.title = o.title;
    if (o.disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    else b.onclick = () => onPick(o.val);
    grp.appendChild(b);
  }
  row.append(lab, grp);
  return row;
}
// These three are wired ONLY to the Build options panel — the planner's remote
// sync mutates `build` directly — so tracking here counts local decisions only.
// "none" = the field deleted, as the planner stores it (see the incoming buildOptions handler)
/* ⚠ The third fence on `noWall` (2026-12-18). The pickers grey Push-Click out on a wall build and
   schema.js refuses it on decode; this one sits at the mutation itself, so no later caller can put a
   noWall closure onto a live wall record between decodes. Silent by design - every path that can
   reach it has already told the user why, and a toast from a programmatic setter would surprise. */
async function setAllClosure(val) {
  if (NO_WALL_CLOSURES.has(val) && build?.mount === 'wall') return;
  track('opt:closure:' + val); drawersInBuild().forEach(u => { if (val === 'none') delete u.closure; else u.closure = val; }); await regenerate();
}
async function setAllStoppers(on) { track('opt:stoppers:' + (on ? 'all' : 'none')); build.removedStoppers = on ? [] : allStopperKeys(); await regenerate(); }
// the Decor drawers that have a Gridfinity version; absence of `variant` is the standard drawer
const gridfinityDrawers = () => drawersInBuild().filter(u => gridfinitySizeOk(+build.length, u));
async function setAllVariant(v) {
  track('opt:gridfinity:' + v);
  for (const u of gridfinityDrawers()) { if (v === 'gridfinity') u.variant = v; else delete u.variant; }
  await regenerate();
}
async function resetBuild() { track('opt:reset'); build = structuredClone(originalBuild); activeHandleStyle = null; activeFaceplateStyle = null; await regenerate(); }
/* The Labels block (label plan step 2): the EdgeLabel generator's own SET-WIDE settings - text size / depth / icon size as
   number inputs with the generator's min/max/step, Bold / All caps / Predict icons as Off/On rows - stored in build.labelStyle
   and relayed to the planner. The per-label part (words + icon) lives on the label's identify card. Shown only while the
   build has EdgeLabel plates on Decor drawers, i.e. labels this page can show text on. Validation is cleanLabelStyle: a
   value the generator's inputs would not take (7 mm, blank) is DROPPED and the field snaps back - nothing is clamped. A
   change refreshes every label in place; nothing here regenerates. */
const labelStyleShown = () => !!build && currentFaceplateStyle()?.key === 'edgelabel' && build.placed.some(u => u.fill === 'decor');
function renderLabelStyleRows(box) {
  if (!labelStyleShown()) return;
  const head = document.createElement('div'); head.className = 'section-head opt-labels-head'; head.textContent = 'Labels';
  box.appendChild(head);
  const S = effectiveStyle(build, labelCore()?.DEFAULTS);
  const afterStyle = (key) => { track('label:style:' + key); refreshLabelTexts(); renderLabelEditorState(); syncBuildToPlanner(); };
  for (const r of LABEL_STYLE_ROWS) {
    const [lo, hi] = LABEL_SPEC.limits[r.key];
    const row = document.createElement('div'); row.className = 'opt-row opt-num';
    const lab = document.createElement('label'); lab.className = 'opt-label'; lab.textContent = r.label; lab.htmlFor = 'label-style-' + r.key;
    const wrap = document.createElement('span'); wrap.className = 'opt-num-wrap';
    const input = document.createElement('input');
    input.type = 'number'; input.id = 'label-style-' + r.key; input.min = lo; input.max = hi; input.step = r.step; input.value = S[r.key];
    input.setAttribute('aria-describedby', 'label-style-note');
    const unit = document.createElement('span'); unit.className = 'opt-unit'; unit.textContent = r.unit;
    const commit = () => {
      const v = input.value === '' ? NaN : +input.value;
      if (styleEdit(build, r.key, v)) { afterStyle(r.key); return; }
      input.value = effectiveStyle(build, labelCore()?.DEFAULTS)[r.key];   // dropped, never clamped: the field snaps back
      flashOptNote('label-style-note', `${r.label}: ${lo} to ${hi} ${r.unit}, in steps of ${r.step}.`);
    };
    input.addEventListener('change', commit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
    wrap.append(input, unit); row.append(lab, wrap); box.appendChild(row);
  }
  const onOff = [{ label: 'Off', val: false }, { label: 'On', val: true }];
  for (const [key, label] of [['bold', 'Bold'], ['allCaps', 'All caps'], ['predictIcons', 'Predict icons']]) {
    box.appendChild(optSeg(label, onOff, S[key], v => { if (styleEdit(build, key, v)) { afterStyle(key); renderChecklist(); } }));
  }
  const note = document.createElement('div'); note.className = 'opt-note'; note.id = 'label-style-note';
  /* ⚠ The VERIFIED claim only (Astra, release check 2026-10-03): the settings and limits are the generator's, and the preview
     is laid out by its own vendored label-core.js. Nothing made from these settings has been exported, sliced or printed yet -
     the send-back to the generator is step 3 - so the note must not promise what prints. */
  note.textContent = 'The Label Studio\'s own settings and limits - the preview uses its layout code.';
  note.dataset.base = note.textContent;
  box.appendChild(note);
}
let optNoteTimer = 0;
function flashOptNote(id, text) {
  const n = $(id); if (!n) return;
  n.textContent = text; n.classList.add('opt-note-warn');
  clearTimeout(optNoteTimer);
  optNoteTimer = setTimeout(() => { const m = $(id); if (m) { m.textContent = m.dataset.base || ''; m.classList.remove('opt-note-warn'); } }, 1600);
}
function renderOptions() {
  const box = $('build-options');
  if (!box) return;
  box.innerHTML = '';
  if (!build) { box.classList.add('hidden'); return; } // static kits have no editable build
  box.classList.remove('hidden');
  const title = document.createElement('div'); title.className = 'section-head'; title.textContent = '⚙ Build options';
  box.appendChild(title);
  const drawers = drawersInBuild();
  if (drawers.length) {
    /* Push-Click released 2026-12-18. `noWall` (js/catalog/data.js): its bought latch runs out
       through the case's back hole and stands proud behind the case, so a WALL build cannot take
       it. Shown with the reason rather than hidden. The gate is schema.js's decode, not this. */
    const closureNoWall = build.mount === 'wall';
    const closures = drawers.map(u => (u.closure === 'magnet' || u.closure === 'pushclick') ? u.closure : 'none');
    const closureActive = closures.every(c => c === closures[0]) ? closures[0] : null;
    box.appendChild(optSeg('Drawer close', [
      { label: 'None', val: 'none' },
      { label: 'Magnets', val: 'magnet' },
      { label: 'Push-Click', val: 'pushclick', disabled: closureNoWall,
        title: closureNoWall ? 'Not for wall builds · the latch stands proud behind the case' : 'Push to open · a bought PR-001 latch in a printed carrier, one per drawer' },
    ], closureActive, setAllClosure));
    const removed = new Set(build.removedStoppers || []), keys = allStopperKeys();
    const stopActive = removed.size === 0 ? 'all' : (keys.length && keys.every(k => removed.has(k))) ? 'none' : null;
    box.appendChild(optSeg('Drawer stoppers', [{ label: 'All', val: 'all' }, { label: 'None', val: 'none' }], stopActive, v => setAllStoppers(v === 'all')));
    // Gridfinity Decor drawers (v2609): an all-drawers master over every Decor
    // drawer that HAS a Gridfinity version, beside the per-drawer ◀▶ on the
    // identify card and the planner's per-unit choice. null = they disagree.
    const gridable = gridfinityDrawers();
    if (gridable.length) {
      const vals = gridable.map(u => u.variant === 'gridfinity' ? 'gridfinity' : 'standard');
      box.appendChild(optSeg('Decor drawers', [{ label: 'Standard', val: 'standard' }, { label: 'Gridfinity', val: 'gridfinity' }],
        vals.every(v => v === vals[0]) ? vals[0] : null, setAllVariant));
    }
  }
  if (currentFaceplateStyle() && availableFaceplateStyles().length > 1) {
    const row = document.createElement('div'); row.className = 'opt-row';
    const lab = document.createElement('span'); lab.className = 'opt-label'; lab.textContent = 'Faceplate';
    const grp = document.createElement('div'); grp.className = 'opt-seg opt-cycle';
    const prev = document.createElement('button'); prev.textContent = '◀'; prev.onclick = () => cycleFaceplateStyle(-1);
    const name = document.createElement('span'); name.className = 'opt-cycle-name';
    // 🔩 marks a family whose handle BOLTS ON — i.e. picking it means ordering
    // screws before you can finish. Integrated-grip families print complete, so
    // flipping through the styles shows which ones you can build today.
    const bolts = currentFaceplateStyle().hasHandle;
    name.innerHTML = currentFaceplateStyle().label + (bolts ? ' ' + HW_ICON : '');
    name.title = bolts ? 'Bolt-on handle - needs 2× M3×6 screws per drawer' : 'Handle is printed in - no hardware needed';
    const next = document.createElement('button'); next.textContent = '▶'; next.onclick = () => cycleFaceplateStyle(1);
    grp.append(prev, name, next); row.append(lab, grp); box.appendChild(row);
  }
  // Handle sits under Faceplate (Joey) — it's the plate's accessory, and it
  // only appears while the active family takes a bolt-on handle at all
  if (currentHandleStyleIndex() >= 0 && currentFaceplateStyle()?.hasHandle !== false) { // EdgeLabel prints its grip in — no handle to style
    const row = document.createElement('div'); row.className = 'opt-row';
    const lab = document.createElement('span'); lab.className = 'opt-label'; lab.textContent = 'Handle';
    const grp = document.createElement('div'); grp.className = 'opt-seg opt-cycle';
    const prev = document.createElement('button'); prev.textContent = '◀'; prev.onclick = () => cycleHandleStyle(-1);
    const name = document.createElement('span'); name.className = 'opt-cycle-name';
    const idx = currentHandleStyleIndex(); name.textContent = idx >= 0 ? HANDLE_STYLES[idx].label.replace(' Handle', '') : '?';
    const next = document.createElement('button'); next.textContent = '▶'; next.onclick = () => cycleHandleStyle(1);
    grp.append(prev, name, next); row.append(lab, grp); box.appendChild(row);
  }
  // faceplate back cover — a universal decor-faceplate accessory (every family
  // seats the same SHARED part, both collections); fills the new open-front
  // Decor drawer's gap, off = older closed-front drawers
  if (drawersInBuild().length) {
    box.appendChild(optSeg('Faceplate back cover', [{ label: 'Off', val: false }, { label: 'On', val: true }], !!build.backCover,
      async v => { track('opt:backcover:' + (v ? 'on' : 'off')); build.backCover = v; await regenerate(); }));
    // otherwise "On" with only Gridfinity drawers changes nothing on screen or in the list
    if (build.backCover && gridfinityDrawers().some(u => u.variant === 'gridfinity')) {
      const note = document.createElement('div');
      note.className = 'opt-note';
      note.textContent = 'Not on the Gridfinity drawers: their tear-away front does the same job.';
      box.appendChild(note);
    }
  }
  // tabletop feet: printed TPU feet or purchased adhesive rubber feet - one-
  // for-one alternatives (same count, same spots); the BOM bills the pick.
  // Mirrors the planner's "Feet" control (2026-08-21); the relay carries it.
  if (build.mount === 'tabletop') {
    box.appendChild(optSeg('Feet', [{ label: 'Print TPU', val: 'tpu' }, { label: 'Buy adhesive', val: 'adhesive' }], build.feet === 'adhesive' ? 'adhesive' : 'tpu',
      async v => { track('opt:feet:' + v); build.feet = v; await regenerate(); }));
  }
  // shelf lip — an All/None master over every shelf, the same shape as the
  // planner's per-unit toggle and the Drawer stoppers control here. The lip is
  // a real option: a shelf without one is still a shelf, so "None" is a
  // legitimate finished build, not an unmet obligation.
  const shelves = build.placed.filter(u => u.fill === 'shelf');
  if (shelves.length) {
    /* The stops come from the COLLECTION: only a 240/270 deck carries the
       second slot pair, so 'Front + mid' simply is not offered elsewhere.
       ⚠ 'none' is a STRING sentinel here, not null — optSeg already uses null
       for "the shelves disagree", which is a different state. */
    const SEG = { null: 'None', front: 'Front', both: 'Front + mid' };
    const modes = shelfLipModes(parseInt(manifest.collection, 10) || 185);
    const vals = shelves.map(u => u.lip ?? 'none');
    const active = vals.every(v => v === vals[0]) ? vals[0] : null;
    box.appendChild(optSeg('Shelf lip',
      modes.map(mv => ({ label: SEG[mv], val: mv || 'none' })), active,
      async v => {
        track('opt:shelflip:' + v);
        // absence IS "no lip" — never write `lip: false`, or the build stops
        // round-tripping through a planner share link that never carried it
        for (const u of shelves) { if (v === 'none') delete u.lip; else u.lip = v; }
        await regenerate();
      }));
  }
  if (isWallBuild) {
    box.appendChild(optSeg('Top cover', [{ label: 'Per-column', val: false }, { label: 'Staggered', val: true }], !!build.wallStagger,
      async v => { track('opt:topcover:' + (v ? 'staggered' : 'per-column')); build.wallStagger = v; await regenerate(); }));
  }
  renderLabelStyleRows(box);
  // Build plate - the sheet the whole build printed on. Every part with a
  // confirmed print pose takes its finish on the face that lay on the plate, so
  // the row shows on every generated build and sits last, apart from the
  // part-specific options above. Mirrors the planner's "Build plate" control;
  // the relay carries it.
  const plateRow = optSeg('Build plate', PLATE_PROFILES.map(p => ({ label: p.label, val: p.key })),
    plateProfile().key, setBuildPlate);
  plateRow.classList.add('opt-stack');   // three long names: stacked under the label (viewer.css .opt-stack)
  box.appendChild(plateRow);
  const plateNote = document.createElement('div');
  plateNote.className = 'opt-note';
  plateNote.textContent = {
    powder: 'The powder-coated sheet\'s grain, on every face that printed against the plate.',
    smooth: 'A smooth sheet: plain, untextured faces where parts touched the plate.',
    holographic: 'Simulated - the real effect shifts with lighting and angle.',
  }[plateProfile().key];
  box.appendChild(plateNote);
  /* The translucency fallback's own line, and only when a translucent filament is actually picked on a supported
     component. Astra 2026-09-17: "Show a small explanation: 'Simplified translucency for performance.' Keep a user
     override for the full effect." The override is per session (a URL switch carries it across reloads), and choosing
     it re-decides once - not per frame. */
  if (seeInto && seeIntoComponentKeys().some(k => !!translucentFamilyFor(k))) {
    const note = document.createElement('div');
    note.className = 'opt-note';
    note.textContent = seeIntoSimplified
      ? 'Simplified translucency for performance. The filament\'s color and printed texture are unchanged.'
      : 'Full translucency: this build renders what is behind the part.';
    box.appendChild(note);
    const flip = document.createElement('button');
    flip.className = 'opt-reset';
    flip.textContent = seeIntoSimplified ? 'Use the full effect' : 'Use simplified translucency';
    flip.onclick = () => {
      seeIntoDetailMode = seeIntoSimplified ? 'full' : 'simple';
      track('opt:sidetail:' + seeIntoDetailMode);
      applyPalette();        // its first call is syncSeeIntoComponents, which re-decides and rebuilds the materials
      renderChecklist();     // renders renderOptions(), so the note and the button read the new state
    };
    box.appendChild(flip);
  }
  const reset = document.createElement('button'); reset.className = 'opt-reset'; reset.textContent = '↺ Reset to original';
  reset.onclick = resetBuild; box.appendChild(reset);
}

// "needs bought hardware" wrench — the SAME single-colour glyph the planner
// puts on its option cards (HW_PATH in its app.js): two icons for one idea read
// as two different ideas (Joey 2026-07-24), so keep these in sync. Head is a
// C-ring rather than a circle-minus-notch — see the planner comment for why a
// notch leaves a stray filled square.
/* Human names for the contract's option and basis ids, fed to REQ.explain().
   The ids are the planner's stable vocabulary; these are the words a person
   reads. ⚠ Mirrored in the site (src/lib/requirement-labels.js) - the same id
   must read the same way on a viewer row and on a site card, or "Required
   with magnetic closure" here becomes "Required with magnets" there and the
   two tools look like they disagree about a fact. Keep both in step. */
const OPTION_LABELS = {
  'drawer.closure.magnet': 'magnetic closure',
  'drawer.stoppers': 'drawer stoppers',
  'faceplate.backCover': 'the back cover',
  'mount:tabletop': 'tabletop',
  'mount:under-table': 'under-table',
  'mount:wall': 'wall-mounted',
  'cover.layout:staggered': 'staggered-cover',
  'tabletop.feet:tpu': 'printed-feet',
  'tabletop.feet:adhesive': 'adhesive-feet',
  'fill:classic': 'classic-drawer',
  'fill:decor': 'decor-drawer',
  'fill:shelf': 'shelf',
  'fill:cabinet': 'cabinet',
  'faceplate.family:essential': 'Essential faceplate',
  'faceplate.family:classic': 'Classic faceplate',
  'faceplate.family:edgelabel': 'EdgeLabel faceplate',
  'faceplate.family:classicpro': 'Classic Pro faceplate',
  'faceplate.family:chevron': 'Chevron faceplate',
  'drawer.closure:magnet': 'magnetic-closure',
  'drawer.stoppers:on': 'drawer-stopper',
  // the shelf lip row (generate.js: REQ.option('shelf.retention', 'shelf.lip')), unlabelled until 2026-11-08: it read "shelf.lip"
  'shelf.lip': 'shelf lip',
  'shelf.lip:on': 'shelf-lip',
};
// NB the viewBox is the artwork's ROTATED bounds, not 0 0 24 24: the wrench is
// drawn upright then turned −45°, so inside a square box it only spans ~13.6 of
// 24 units and rendered ~40% smaller than the text beside it (Joey saw it as
// invisible padding). Cropping to the real bounds makes 1em mean 1em of wrench.
const HW_ICON =
  '<svg class="hw-ico" viewBox="3.5 3.5 14.4 14.4" aria-hidden="true"><g transform="rotate(-45 12 12)"><path d="' +
  'M14.02 2.87A4.6 4.6 0 1 1 9.98 2.87L10.95 4.84A2.4 2.4 0 1 0 13.05 4.84Z' +
  'M10.1 9.5L13.9 9.5L13.9 17.1A1.9 1.9 0 0 1 10.1 17.1Z' +
  'M10.65 17.2a1.35 1.35 0 1 0 2.7 0a1.35 1.35 0 1 0 -2.7 0Z"/></g></svg>';

function renderChecklist() {
  renderOptions();
  const rows = $('checklist-rows');
  rows.innerHTML = '';
  let total = 0;
  for (const p of manifest.parts) {
    if (p.styleHidden) continue; // suppressed by the active faceplate style (handles under EdgeLabel)
    if (!p.purchased) total += p.qty; // purchased hardware isn't a print
    const row = document.createElement('div');
    row.className = 'checklist-row';
    const chip = document.createElement('button');
    chip.className = 'chip';
    // one swatch per row, so show the colour you actually SEE on the part
    const pk = primaryKey(p.node);
    chip.style.background = activeHex(pk); // reflects custom filament colors
    if (colorLocked(p.type)) { // purchased hardware: no filament picker
      chip.classList.add('locked');
      chip.title = 'Hardware-store item · shown in its real finish';
    } else {
      const zoned = pk !== p.type;
      chip.title = (useCustom && customColors[pk] ? customColors[pk].name + ' · ' : '') +
        (zoned ? 'click to pick the face filament · tap the part for its other zones'
               : 'click to pick a filament color');
      chip.onclick = () => openFilamentMenu(pk);
    }
    const mid = document.createElement('div');
    mid.className = 'cl-mid';
    const label = document.createElement('span');
    label.textContent = p.label;
    mid.appendChild(label);
    if (p.links) {
      const lnks = document.createElement('span');
      appendStoreLinks(lnks, p.links);
      // purchased hardware: Amazon affiliate buy options (generate.js BUY). As in
      // the identify card, the chips carry their plain labels and ONE line right
      // under them says who they go to and that I earn from them (Joey 2026-09-19:
      // it replaced a "· paid link" suffix on every chip; the planner's parts list
      // reads the same, and since 2026-10-24 so does every other buy link).
      // Judged by host, so a plain store link brings no line.
      const programs = new Set();
      for (const b of p.links.buy || []) {
        lnks.appendChild(linkEl(b.label, b.url, buyEvent(b)));
        const pr = paidProgramOf(b.url); if (pr) programs.add(pr);
      }
      mid.appendChild(lnks);
      if (programs.size) {
        const line = document.createElement('div');
        line.className = 'link-note';
        line.textContent = cardDisclosure(programs, true);
        mid.appendChild(line);
      }
    }
    // optional per-row note (manifest-driven, like the planner's BOM rows):
    // where a row has an alternative or a condition the label can't carry -
    // the static kits use it to name the adhesive-feet option, which has no
    // Build options selector to discover (generated builds have the picker)
    if (p.note) {
      const note = document.createElement('span');
      note.className = 'cl-note';
      note.textContent = p.note;
      mid.appendChild(note);
    }
    /* WHY this row is in the bill, in the contract's own words. Three tiers
       and each must read differently, or the counter above is explaining a
       distinction the list then hides: a core row says nothing (it is the
       build); an option row names what selected it - "Required with magnetic
       closure", never a bare "Required"; an enhancement says "Optional". A
       core row WITH a basis names its variant, so a TPU foot reads "Required
       for printed-feet builds" and the adhesive alternative the same way. */
    if (p.requirement && p.requirement.scope !== 'core' || (p.requirement && p.basis)) {
      const why = document.createElement('span');
      why.className = 'cl-req ' + p.requirement.scope;
      why.textContent = REQ.explain(p, OPTION_LABELS);
      why.title = p.requirement.scope === 'option'
        ? 'Required by an option you selected · turn the option off and this row goes away'
        : p.requirement.scope === 'enhancement'
          ? 'Optional enhancement · the build works without it'
          : 'Core to this build as configured';
      mid.appendChild(why);
    }
    const qty = document.createElement('span');
    qty.className = 'qty';
    qty.textContent = '×' + p.qty + (p.purchased ? ' · buy' : '');
    row.append(chip, mid, qty);
    rows.appendChild(row);
  }
  // Each hardware row carries its own commission line (above); Amazon's own
  // sentence is the page's #paid-note line (updatePaidNote), shown while the
  // chips are on screen. What stays here is the shopping tip.
  if (manifest.parts.some(p => !p.styleHidden && p.links?.buy)) {
    const tip = document.createElement('div');
    tip.className = 'fm-note';
    tip.textContent = 'Any equivalent hardware from any store works.';
    rows.appendChild(tip);
  }
  $('checklist-title').textContent = build ? 'Your build' : 'Parts list';
  // "can I build this today?" rides the counter that was already here rather
  // than adding a row (Joey 2026-07-24): only REQUIRED buys count, so a
  // print-only build simply shows nothing extra — the cleaner line IS the
  // reward. Opt-in magnets never trip it.
  // !styleHidden: the M3 screws are REQUIRED under a bolt-on family but their
  // row hides under an integrated-grip one — the counter must follow (a
  // Classic/EdgeLabel swap on a static kit used to keep saying "8 to buy")
  /* THE HEAD NAMES ITS TIER. Two readings of "to buy" are both true and used
     to collide in one number: "hardware this build cannot be finished without"
     (Joey, 2026-07-24 - opt-in magnets must not trip it, or the starter kits'
     print-and-build-today promise reads as false) and "hardware this plan as
     configured needs" (the contract - instructions must never tell someone to
     skip the magnets they chose). The contract has three tiers precisely so
     that is not a coin-flip: the CORE buys are the minimum, the OPTION buys
     are named for what selected them. Scope is read off the shared contract,
     never off the legacy boolean - `required` is derived from it anyway. */
  const visible = manifest.parts.filter(p => !p.styleHidden);
  const qtyOf = rows => rows.reduce((n, p) => n + p.qty, 0);
  const classified = visible.filter(p => p.requirement);
  const coreBuy = qtyOf(REQ.minimumRows(classified).filter(p => p.purchased));
  // purchased rows an OPTION selected (core + option = selected plan, minus core)
  const optionBuyRows = REQ.selectedPlanRows(classified).filter(p => p.purchased && p.requirement.scope === 'option');
  const optionBuy = qtyOf(optionBuyRows);
  // ⚠ legacy rows (no requirement yet) keep the old rule so the ratchet, not a
  // silent re-classification, decides when they move
  const legacyBuy = qtyOf(visible.filter(p => !p.requirement && p.purchased && p.required));
  const mustBuy = coreBuy + legacyBuy;
  // "with magnetic closure" - the explanation comes from the contract, so it
  // says the same thing here as on the site's cards
  const optionWhy = optionBuyRows.length
    ? REQ.explain(optionBuyRows[0], OPTION_LABELS).replace(/^Required /, '') : '';
  $('parts-head').innerHTML = `🧩 ${total} to print`
    + (mustBuy ? ` · ${HW_ICON} ${mustBuy} to buy` : '')
    + (optionBuy ? ` · ${optionBuy} ${optionWhy}` : '');
  $('checklist-tab').textContent = `Parts · ${total}`;
}

// Narrow screens get the bottom-sheet layout (matches the CSS breakpoint): the
// parts list defaults to minimized and the parts/identify sheets are mutually
// exclusive so they never overlap at the bottom.
const isMobile = () => matchMedia('(max-width: 560px)').matches;

// BOM widget: expanded on the checklist step and the final step, minimized to
// a side tab everywhere else — the user can toggle it on any step.
function setChecklist(open) {
  schedulePaidNote(); // its buy chips show or hide with it
  $('checklist-panel').classList.toggle('hidden', !open);
  $('checklist-tab').classList.toggle('hidden', open);
  document.body.classList.toggle('panel-open', open); // narrow embed: the note yields while the panel is open (CSS one-sheet rule)
}

// Embed "preview" landing (docked split view only): the finished build as a
// live model — orbit, tap-to-identify, recolor — with the step chrome hidden
// (body.embed-preview CSS). It rides the FINAL assembly step's state rather
// than being a new page, so dims/identify/colors all just work; regenerate()
// re-lands on the (new) final step while it's active. One-way for now: "Begin
// the instructions" enters the normal cover → steps flow.
let previewMode = false;
function setPreview(on) {
  previewMode = !!on && IS_EMBED;
  document.body.classList.toggle('embed-preview', previewMode);
}

// ---------- BOM export (mirrors the planner's Copy / CSV actions) ----------
function bomRows() {
  return manifest.parts.filter(p => p.qty > 0 && !p.styleHidden).map(p => ({
    qty: p.qty,
    name: p.label + (p.purchased ? ' (buy)' : ''),
    note: p.note || '',   // an alternative or condition the label can't carry
    printables: p.links?.p || '',
    thangs: p.links?.t || '',
    cults: p.links?.c || '',   // a real Cults page or blank: generate.js carries no Cults search
  }));
}
function copyBom() {
  let txt = `${manifest.title}\n3D assembly instructions · jerrari3d.com\n`;
  for (const r of bomRows()) {
    txt += `\n${r.qty}× ${r.name}\n`;
    if (r.note) txt += `    ${r.note}\n`;
    if (r.printables) txt += `    Printables: ${r.printables}\n`;
    if (r.thangs) txt += `    Thangs:     ${r.thangs}\n`;
    if (r.cults) txt += `    Cults 3D:   ${r.cults}\n`;
  }
  navigator.clipboard.writeText(txt).then(() => { track('bom:copy'); flashBtn('bom-copy', '✓ Copied!'); });
}
function downloadCsv() {
  track('bom:csv');
  const esc = s => `"${String(s).replace(/"/g, '""')}"`;
  let csv = 'Qty,Part,Note,Printables,Thangs,Cults 3D\n';
  for (const r of bomRows()) csv += [r.qty, esc(r.name), esc(r.note), esc(r.printables), esc(r.thangs), esc(r.cults)].join(',') + '\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `gen2-${manifest.collection || 'build'}-parts.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
function flashBtn(id, msg) {
  const b = $(id), prev = b.textContent;
  b.textContent = msg;
  setTimeout(() => { b.textContent = prev; }, 1600);
}
$('bom-copy').onclick = copyBom;
$('bom-csv').onclick = downloadCsv;

function goTo(i, { animate = true, beat: atBeat = null, keepCam = false } = {}) {   // atBeat: play that beat of a folded step (Assemble's "next up"); keepCam: a replay, which leaves a taken camera alone
  if (!keepCam) guideBack();
  setSelected(null); // a highlighted part may hide or move between steps
  curAction = null;  // FRAME: the new page's step (if any) sets its own; the cover, the overview and the outro have none
  if (HIGHLIGHT) { hlClear(); hl = null; }   // HIGHLIGHT: a step page puts its own look back below (or playStep does)
  setPaused(false);  // paging is an implicit resume — a frozen new step reads as broken
  setMeasure(false); // parts move between steps — a measurement would go stale
  fpEnv.target = 1;  // a step-scripted `room: 0` (faceplate cinematic) must not outlive its page
  closeFilamentMenu(false); // parts move on a page change; selection is handled below
  stopCinema();
  // an in-progress layout has exactly one page - its preview - whatever was
  // asked for (the cover, a keyboard Next, a restored index): no cover, no
  // intro, no outro for a kit that is not finished
  if (manifest.incomplete) i = manifest.steps.length;
  cur = Math.max(0, Math.min(PAGES.length - 1, i));
  // the stage's page event (phase 1, the Assemble workspace): which page is now current - 0 the cover,
  // 1..steps the instruction pages (1 is the exploded intro), the last one the outro
  // delivered after goTo has finished every branch (the callouts switch below, the outro's pause lock), so a
  // workspace that re-reads the stage on the event sees the new page's state, not a mix
  if (typeof opts !== 'undefined' && opts.onPage) queueMicrotask(() => opts.onPage(cur));
  ghostGroup.visible = !!manifest.incomplete && cur === manifest.steps.length;
  const page = PAGES[cur];
  const isCover = !!page.cover, isOutro = !!page.outro;
  $('cover-overlay').classList.toggle('hidden', !isCover);
  $('cover-bg').classList.toggle('show', isCover); // premium cover backdrop fades out into the normal bg on page 2
  $('outro-overlay').classList.toggle('hidden', !isOutro);
  $('controls').classList.toggle('hidden', isCover);
  $('note-panel').classList.toggle('hidden', isCover || isOutro);
  $('measure-toggle').classList.toggle('hidden', isCover || isOutro);
  setDims(!isCover && !isOutro && cur - 1 === manifest.steps.length - 1); // W/H/L callouts on the fully-assembled final step
  // the "tap any part" hint only rides the exploded intro page — and once it
  // has been seen there, paging anywhere else counts as dismissal (it never
  // re-appears on a return visit; ✕ and scene interaction dismiss it too)
  const onChecklist = !isCover && !isOutro && !!manifest.steps[cur - 1]?.checklist;
  const showHint = onChecklist && !tapHintDismissed;
  if (tapHintShown && !showHint) tapHintDismissed = true;
  if (showHint) tapHintShown = true;
  $('tap-hint').classList.toggle('hidden', !showHint);
  dots.forEach((d, n) => d.classList.toggle('on', n <= cur));
  updateColorToggle();
  if (isCover) {
    $('step-counter').textContent = '';
    setCamOverride(false); // the cover owns the camera — reset any user override
    setChecklist(false);
    $('checklist-tab').classList.add('hidden'); // cover stays clean
    renderCoverBadges(); // box-art series + stat badges (fresh after a regenerate)
    animToken++;
    camTweenToken++;
    const preset = applyCover();
    // record it like tweenCamera would — otherwise resize() (which ALWAYS
    // fires entering the flow in the embed: the controls footer appears and
    // reshapes the canvas) re-fits to the PREVIOUS page's preset and strands
    // the cover on a mis-aimed telephoto (Joey's dock repro, 2026-07-19)
    curCamPreset = preset;
    panArea = safeArea;   // a fit (T5)
    const { pos, target } = camPos(preset);
    camera.position.copy(pos);
    controls.target.copy(target);
    camera.fov = preset.fov;
    camera.updateProjectionMatrix();
    return;
  }
  if (isOutro) {
    trackOnce('outro'); // they sat through the whole thing
    $('step-counter').textContent = 'Thanks for building';
    setCamOverride(false); // the cinema owns the camera
    $('btn-pause').disabled = true; // the cinema runs its own clock — not pausable
    setChecklist(!isMobile() && !IS_EMBED); // desktop finale shows the full list; mobile AND the narrow dock keep it one tap away (less clutter)
    $('btn-prev').disabled = false;
    $('btn-next').disabled = true;
    animToken++;
    camTweenToken++;
    applyState(manifest.steps.length - 1); // the finished build stars in its own credits
    startCinema();
    return;
  }
  const stepIdx = cur - 1;
  const step = manifest.steps[stepIdx];
  // The drop-off curve: the step where the count falls off a cliff is a broken
  // instruction. Once per page session only — Back, replay and regenerate() all
  // re-enter goTo, and a step counted twice makes the curve meaningless.
  // In the merged planner only Assemble is the instructions: its other workspaces stand the finished build up by going to
  // the last step, which counted every Build/Colors/Labels/Parts visit as a "step:11" and a "complete" (2026-10-16).
  // The old viewer has no workspace, so it counts as before.
  const wsNow = document.documentElement.dataset.ws;
  if (!wsNow || wsNow === 'assemble') {
    trackOnce(step.checklist ? 'step:intro' : 'step:' + stepIdx);
    if (stepIdx === manifest.steps.length - 1) trackOnce('complete');
  }
  $('step-title').textContent = step.title;
  $('step-note').textContent = step.note || '';
  const numbered = !step.checklist; // assembly steps count from 1, intro shows none
  $('step-num').classList.toggle('hidden', !numbered);
  $('step-num').textContent = numbered ? stepIdx : '';
  $('step-counter').textContent = numbered ? `Step ${stepIdx} / ${manifest.steps.length - 1}` : 'Intro';
  // the checklist/final auto-expand is a WIDE-desktop luxury: mobile and the
  // narrow embed dock keep the panel folded to its tab (in the dock the
  // planner's own BOM sits right alongside anyway — Joey's overlap repro)
  setChecklist((!!step.checklist || stepIdx === manifest.steps.length - 1) && !isMobile() && !IS_EMBED);
  $('btn-prev').disabled = false;
  $('btn-next').disabled = cur === PAGES.length - 1;
  $('btn-pause').disabled = false;
  beat = beatsOf(stepIdx) ? (atBeat != null ? Math.max(0, Math.min(beatsOf(stepIdx).length - 1, atBeat)) : animate ? 0 : beatsOf(stepIdx).length - 1) : 0;
  if (animate) playStep(stepIdx);
  else {
    animToken++;
    if (step.checklist && OPENING) playOpening(step, false);
    else if (step.checklist) applyExploded(); else applyState(stepIdx);
    if (step.checklist && !OPENING) { curAction = null; tweenCamera(overviewCam(step.camera)); }
    else if (FRAME) { const bs = beatsOf(stepIdx); stepCam(bs ? (bs[bs.length - 1].camera || step.camera) : step.camera, bs ? bs[bs.length - 1].phases : step.phases, animToken, bs ? beatState(stepIdx, bs.length - 1) : stepIdx > 0 ? afterState[stepIdx - 1] : NO_STATE); }   // framed on the step's (last beat's) action, measured from the state it starts in
    else tweenCamera(step.camera);
    if (HIGHLIGHT && !step.checklist) { const bs = beatsOf(stepIdx); hlFor(bs ? bs[bs.length - 1].phases : step.phases); }
  }
}

/* Next and Back through a folded step's beats first (FOLD): Next plays the next beat, Back shows the state after the
   previous one; past the first or last beat they page as before */
function nextBeatOrPage() {
  const bs = beatsOf(cur - 1);
  if (bs && beat < bs.length - 1) { beat++; guideBack(); playStep(cur - 1); if (typeof opts !== 'undefined' && opts.onPage) opts.onPage(cur); return; }
  goTo(cur + 1);
}
function prevBeatOrPage() {
  const bs = beatsOf(cur - 1);
  if (bs && beat > 0) {
    animToken++;
    if (HIGHLIGHT) hlClear();
    applyState(beatState(cur - 1, beat));   // after beat k-1 is before beat k
    guideBack(); fpEnv.target = 1;
    beat--;
    if (HIGHLIGHT) hlFor(bs[beat].phases);
    if (FRAME) stepCam(bs[beat].camera || manifest.steps[cur - 1].camera, bs[beat].phases, animToken, beatState(cur - 1, beat));
    else tweenCamera(bs[beat].camera || manifest.steps[cur - 1].camera);
    if (typeof opts !== 'undefined' && opts.onPage) opts.onPage(cur);
    return;
  }
  goTo(cur - 1, { animate: false });
}
$('btn-prev').onclick = () => prevBeatOrPage();
$('btn-next').onclick = () => nextBeatOrPage();
// The study tools all report as `tool:<name>`, and — like tool:measure — only
// when TURNED ON. These are "is this feature worth its maintenance and its
// space in the controls row" questions, so a session that used slow-motion
// once counts the same as one that toggled it five times.
$('btn-replay').onclick = () => { track('tool:replay'); if (beatsOf(cur - 1)) playStep(cur - 1); else goTo(cur, { keepCam: true }); };   // a folded step replays its beat
// collapse the step text to its number badge (session-sticky across steps) —
// reclaims the canvas while recoloring/inspecting on small screens
$('note-collapse').onclick = () => {
  const collapsed = $('note-panel').classList.toggle('collapsed');
  if (collapsed) track('tool:note-collapse'); // only the "put it away" direction
  // expanded shows ✕ ("put this text away"), collapsed shows ▸ ("bring it back")
  $('note-collapse').innerHTML = collapsed ? '&#9656;' : '&#10005;';
  $('note-collapse').title = collapsed ? 'Show the step text' : 'Collapse the step text';
};
$('btn-slow').onclick = () => {
  slowmo = !slowmo;
  if (slowmo) track('tool:slow');
  $('btn-slow').classList.toggle('on', slowmo);
};
function setPaused(on) {
  paused = on;
  const b = $('btn-pause');
  b.classList.toggle('on', on);
  b.querySelector('i').textContent = on ? '▶' : '⏸';
  b.querySelector('span').textContent = on ? 'Play' : 'Pause';
}
$('btn-pause').onclick = () => { if (!paused) track('tool:pause'); setPaused(!paused); };
// google-maps-style "re-center": drop the user override and glide back to
// wherever the guided camera last wanted to be.
$('btn-cam').onclick = () => { setCamOverride(false); tweenCamera(curCamPreset, 900, true); };
$('btn-start').onclick = () => { track('start'); goTo(1); }; // cover → intro, camera pans + de-zooms
// customizers' shortcut: straight to the finished build (final assembly step —
// dims + expanded BOM), skipping the step-by-step. Snap, don't replay the step.
$('btn-skip-end').onclick = () => { track('skip-to-end'); goTo(PAGES.length - 2, { animate: false }); };
// Official kits only: "Customize this build" (cover + outro) — the on-ramp to
// the planner. Hands over the CURRENT build (option tweaks ride along) as a
// #build= hash the planner sanitizes + restores, in raw base64.
/* THE PLANNER IS THIS APP (cutover, 2026-10-17): the Build workspace of this same page, no longer
   gen2planner.jerrari3d.com. The kit rides along as ?build=, which the workspace keeps in the address: the build is
   named after it and keeps this page's palette (gen2-colors:official-<id>, the key both read). One origin shares the
   light/dark choice too, so the ?theme=&tt= the other planner needed is gone. */
const plannerHandoffUrl = () => location.pathname + '?ws=build&build=' + encodeURIComponent(OFFICIAL.id) + '#build=' + btoa(unescape(encodeURIComponent(JSON.stringify(build))));
if (OFFICIAL) {
  const cover = $('btn-customize');
  cover.classList.remove('hidden');
  cover.onclick = () => { track('customize:cover'); window.open(plannerHandoffUrl(), '_blank', 'noopener'); };
  const outro = $('outro-customize');
  outro.classList.remove('hidden');
  // anchor: freshen the href as the click starts (build mutates with options)
  outro.addEventListener('click', () => { track('customize:outro'); outro.href = plannerHandoffUrl(); });

  /* THE PINNED LINK. `/` is a live promise ("the current recommended starter")
     and never rewrites itself, so copying the address bar there deliberately
     does NOT give you this kit. This button is the other semantic, offered
     explicitly rather than smuggled into the URL: it always opens THIS id.
     Built from OFFICIAL.id, not from location.search, so it is correct whether
     the visitor arrived at the root or at an explicit ?build=. ?from=/?debug=/
     ?theme= are intentionally dropped - a shared link should carry the kit and
     nothing about the sharer's session or store attribution. */
  const copyBtn = $('btn-copylink');
  copyBtn.classList.remove('hidden');
  /* ⚠ location.origin is the string "null" under file://, which would mint a
     link reading "null/?build=..." - so build the base from href instead and
     strip the query/hash off it. */
  const kitLink = () => location.href.split('#')[0].split('?')[0] + '?build=' + encodeURIComponent(OFFICIAL.id);

  /* ⚠ THE FALLBACK IS A REAL FIELD, NOT BUTTON TEXT. A first version put the
     URL into the button's own label for eight seconds - which is not reliably
     selectable by keyboard or touch, and pressing it again just retried the
     copy instead of selecting anything. navigator.clipboard needs a secure
     context, so plain http and file:// land here routinely; it has to be a
     dead end for nobody. */
  const manual = document.createElement('input');
  manual.type = 'text';
  manual.readOnly = true;
  manual.className = 'copy-fallback hidden';
  manual.setAttribute('aria-label', 'Link to this kit - copy it manually');
  manual.onfocus = () => manual.select();
  copyBtn.insertAdjacentElement('afterend', manual);

  const say = (msg) => {
    copyBtn.textContent = msg;
    clearTimeout(copyBtn._t);
    copyBtn._t = setTimeout(() => { copyBtn.innerHTML = '🔗 Copy link to this kit'; }, 2200);
  };
  copyBtn.onclick = async () => {
    const url = kitLink();
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error('no clipboard');
      await navigator.clipboard.writeText(url);
      manual.classList.add('hidden');
      say('✓ Link copied');
    } catch (e) {
      // hand them the text, focused and selected, so ⌘C/Ctrl-C just works
      manual.value = url;
      manual.classList.remove('hidden');
      manual.focus();
      manual.select();
      say('Copy it from here →');
    }
    track('share:kit-link');
  };
}
// embed preview ⇄ the instruction flow: "Begin" enters at the cover;
// the 🧪 Preview tool (embed-only, controls bar — hidden on the preview
// itself since the whole bar is) re-runs the boot landing from any step.
$('embed-begin').onclick = () => { setPreview(false); goTo(0); };
const enterPreview = () => {
  goTo(PAGES.length - 2, { animate: false }); // the finished build, snapped
  setChecklist(false);
  setPreview(true);
};
$('btn-preview').onclick = enterPreview;   // controls-bar tool (any step)
$('cover-preview').onclick = enterPreview; // the cover's way back (replaces the skip link in embed)
// one-time orbit hint on the embed preview (the tap-hint's quieter cousin);
// dismissed by first touch or a few seconds, remembered per device
if (IS_EMBED) {
  let hintSeen = false;
  try { hintSeen = !!localStorage.getItem('gen2-embed-hint'); } catch (e) { /* private mode */ }
  if (!hintSeen) {
    document.body.classList.add('embed-hint-on');
    const hintOff = () => {
      document.body.classList.remove('embed-hint-on');
      try { localStorage.setItem('gen2-embed-hint', '1'); } catch (e) { /* private mode */ }
      canvas.removeEventListener('pointerdown', hintOff);
    };
    canvas.addEventListener('pointerdown', hintOff);
    setTimeout(hintOff, 9000);
  }
}
$('checklist-tab').onclick = () => { if (isMobile()) setSelected(null); setChecklist(true); };
$('checklist-close').onclick = () => setChecklist(false);
let tapHintDismissed = false, tapHintShown = false;
const dismissTapHint = () => { if (!tapHintDismissed) { tapHintDismissed = true; $('tap-hint').classList.add('hidden'); } };
$('tap-hint-x').onclick = dismissTapHint;
// any interaction with the viewer counts as "got it": the first pointerdown
// anywhere — canvas orbit, the Parts/colors/Measure pills, the panel, the
// controls bar — retires the hint for the session (Joey: it lingered over
// the parts panel in the dock until its ✕ was hunted down)
document.addEventListener('pointerdown', () => { if (tapHintShown) dismissTapHint(); }, { capture: true });
// the moment the user touches the scene — a tap, an orbit, a zoom — they're
// already doing what the hint teaches, so it bows out (controls fires 'start'
// for every pointer/wheel interaction on the canvas)
controls.addEventListener('start', dismissTapHint);
addEventListener('keydown', e => {
  if (IS_PART) return; // the preview has no pages — arrows must not walk into the step machinery
  if (IS_BENCH) return; // nor the benchmark: one stray arrow mid-run would page to the outro and time a different workload
  // a caret moving inside a field (the label editor, a Build-options number) is not a page turn - goTo would deselect
  // and close the card mid-word (the planner's own arrow handler has the same guard)
  const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
  // in the planner only Assemble has pages to turn (the UI review, 2026-12-25): on every other tab the stage waits on the finished
  // build, so a → there (a unit nudged in Build, a stray press in Colors) turned to the old viewer's credits, party lights and all
  const ws = document.documentElement.dataset.ws;
  if (e.defaultPrevented || (ws && (ws !== 'assemble' || (e.key === 'ArrowRight' && cur >= PAGES.length - 2)))) return;   // nor past the finished build in Assemble: the page after it is those credits
  if (e.key === 'ArrowRight') goTo(cur + 1);
  if (e.key === 'ArrowLeft') goTo(cur - 1, { animate: false });
});

// tap a part to identify it: the part lights up and an info card shows its
// name, kit quantity, and download links (tap empty space to dismiss).
// Suppressed when the pointer dragged (= orbiting).
const ray = new THREE.Raycaster();
const DEBUG_ON = !!new URLSearchParams(location.search).get('debug'); // ?debug=1 — same flag as the __GEN2_VIEWER__ hook
let downXY = null, selectedId = null;
const highlightMats = {}, altHighlightMats = {}; // (type | type:zone) -> emissive clone (base / lightened tile)
/* PLANNED parts (2026-08-23): a cover tile the generator marked `planned`
   sits over a column that is not built up yet, so it cannot attach today. It
   renders as a translucent clone of the material it would otherwise wear -
   colour copied from the registry entry on every applyPalette, so a filament
   pick repaints it like any other cover - with its RESTING opacity stamped,
   which is what keeps every fade in this engine honest about it. A separate
   registry, so the shared opaque material is never mutated. */
const PLANNED_OPACITY = 0.35;
const plannedMats = {}, plannedHighlightMats = {}; // cacheKey -> { mat, src }
function plannedMatFor(src, cacheKey) {
  if (!plannedMats[cacheKey]) {
    const m = cloneMaterial(src);
    m.transparent = true; m.opacity = PLANNED_OPACITY; m.userData.rest = PLANNED_OPACITY;
    plannedMats[cacheKey] = { mat: m, src };
  }
  return plannedMats[cacheKey].mat;
}
/* A unit's own pick wins over the palette (phase 4b, "This drawer only"): an exact key, or - for a zone with no
   build-level pick - the unit's Body pick, the way a zone follows its type in activeHex. */
function overrideFor(uid, key) {
  if (uid == null || !(previewLook || useCustom)) return null;
  const o = (previewLook ? previewLook.over : overrides)[uid]; if (!o) return null;   // a look being shown brings its own layer
  if (o[key]) return o[key];
  const up = paletteParentOf(key);   // a zone its body, a cabinet hinge or latch the QuickLocks, while the build has not picked the key
  return (up && !(previewLook ? previewLook.colors : customColors)[key] && o[up]) ? o[up] : null;
}
const overrideMats = {};
// the Chevron strip mix's clones (mixMatFor, 2026-11-23): base uuid | row | k | hexes | strip colour 1's filament -> the base's mixed clone.
// Declared here, beside the per-unit clones it dies with, because the purges can run before the strip block's lines have
const mixMats = new Map();
function purgeOverrideMats() { for (const k of Object.keys(overrideMats)) { overrideMats[k].dispose(); delete overrideMats[k]; } for (const m of mixMats.values()) m.dispose(); mixMats.clear(); }
// the look cards' state (lookCard, the Colors plan's step 2), here because the purges above can run before lookCard is defined
let lookScene = null, lookCam = null, lookItems = null, lookBox = null, lookCmpRT = null, lookRig = null;
let lookQueue = Promise.resolve();   // lookCard runs one card at a time
/* THE SCENE REVISION (the Colors plan's step 3, 2026-10-18): a count of the changes to what the finished build is made of.
   A new manifest bumps it (mountManifest), and so do the changes that alter the build WITHOUT one: the label meshes redrawn
   in place (refreshLabelTexts) and a handle or faceplate style swapped in place. The look cards snapshot the build once per
   revision (lookRev), and the Colors workspace keys its card cache on it, so a card of a build that has since changed is
   never shown (Astra's check: the model, the cards and the inspector agree, after Undo and a build switch too). */
let sceneRev = 0, lookRev = -1;
const lookMats = new Map();   // key|hex|label|alt -> a clone of the live material in the look's colour and finish
/* `key` is the MATERIAL's key (materialFor's mkey: 'Door' for a cabinet door), so the clone carries the axis of the material
   it was made from; the colour is the override's own. */
function overrideMatFor(key, ov, zone, alt) {
  const type = key.split(':')[0];
  const base = (alt && !zone) ? altMatFor(type) : baseMatFor(type, zone);
  const k = key + '|' + ov.hex + '|' + (ov.name || '') + '|' + finishKey(ov) + (alt && !zone ? '|alt' : '');
  if (!overrideMats[k]) {
    const m = cloneMaterial(base); m.color.set(ov.hex);
    applyFinish(m, specOf(key, ov));
    overrideMats[k] = m;
  }
  return overrideMats[k];
}
/* ---- CHEVRON STRIP COLOURS (2026-11-23; js/chevron-mix.js, docs/redesign/CHEVRON-STRIP-COLOURS.md) ----
   With two or more strip colours (the palette's `Faceplate:FACE` and `Faceplate:FACE/2`..`/9`), every Chevron face that
   carries aStrip takes each strip's colour from a table: one row pair per part, rolled from the record's `stripSeed` and
   the part's own key (rollPart), and a palette of the k distinct strip filaments (uMixPal). Only the colour changes: the
   mixed material is a clone of the one the face would wear in strip colour 1, every other patch and property kept; since
   the evening of 2026-11-23 each strip wears its own filament's roughness, metalness and silk (mixMatFor), and only the
   environment map and glitter stay strip colour 1's.
   A part leaves the mix when its unit has its own Face pick ("This drawer only"), and planned (see-through) parts never
   mix. One table per colour count, so a look card with another count than the build's draws its own arrangement. */
const stripTables = new Map();   // k -> { data, tex, rolled: row -> "<part>|<node>|<seed>" }
let stripRows = { rev: -1, map: new Map() };   // part key -> its row pair, for the parts of this scene revision
const stripPals = new Map();     // the hexes, joined -> uMixPal's MAX_STRIPS colours
const stripSeedOf = () => (build && Number.isInteger(build.stripSeed) && build.stripSeed >= 1 ? build.stripSeed : 1);
/* a part's own key, so adding or removing a unit never moves another part's strips: a faceplate by its drawer unit, a door
   by its cabinet unit (one door each); a part with no unit by its instance id */
const stripPartKey = (inst) => { const u = unitOf(inst); return (/^Door_/.test(inst.cfg.node) ? 'd' : 'f') + (u != null ? u : ':' + inst.cfg.id); };
function stripRowOf(pk) {
  if (stripRows.rev !== sceneRev) stripRows = { rev: sceneRev, map: new Map() };
  let r = stripRows.map.get(pk);
  if (r == null) { r = stripRows.map.size % MIX_ROWS; stripRows.map.set(pk, r); }
  return r;
}
function stripTable(k) {
  let t = stripTables.get(k);
  if (!t) {
    const data = new Uint8Array(MIX_BANDS * 2 * MIX_ROWS);
    const tex = new THREE.DataTexture(data, MIX_BANDS, 2 * MIX_ROWS, THREE.RedFormat, THREE.UnsignedByteType);
    tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    stripTables.set(k, t = { data, tex, rolled: new Map() });
  }
  return t;
}
function rollStrips(k, row, pk, node) {
  const t = stripTable(k), seed = stripSeedOf(), sig = `${pk}|${node}|${seed}`;
  if (t.rolled.get(row) === sig) return;
  rollPart(t.data, row, k, hashSeed(seed, pk), stripNodes.get(node) || null);
  t.rolled.set(row, sig); t.tex.needsUpdate = true;
}
function stripPalFor(hexes) {
  const key = hexes.join(',');
  let a = stripPals.get(key);
  if (!a) stripPals.set(key, a = Array.from({ length: MAX_STRIPS }, (_, i) => new THREE.Color(hexes[i % hexes.length])));
  return a;
}
/* EACH STRIP WEARS ITS OWN FILAMENT'S FINISH (2026-11-23, Joey: "the silk silver doesn't appear to shine or reflect like silk
   filament ... on this strip mix", and with Silk Silver as strip colour 1, "they all might be acting a bit like silk ... only the
   silk color should be acting like silk"). A finish lives on a material (roughness, metalness, anisotropy, the SILK_SHEEN light,
   the SILK_ENV studio scale), and the mix is ONE material, a clone of strip colour 1's: so every strip wore strip colour 1's
   finish, a silk among plain strips drew flat and a silk strip colour 1 made every strip metallic. `fins` is each palette
   colour's own finish (stripFins: partMaterialSpec through silkFinish, as any part's), and the patch sets roughness and
   metalness per strip before the plate's and the layers' patches read them, scales the anisotropy per strip (the clone carries
   the strongest), and gates the silk light and the studio scale per strip. Left as strip colour 1's: the environment map
   (a silk strip 1 reflects the silk studio on every strip, at each strip's own roughness and metalness) and glitter.
   `tag` keeps a clone per strip colour 1 filament: the base's finish follows it in place (Sol 01a20b17). */
function mixMatFor(base, row, k, hexes, tag = '', fins = null) {
  const fsig = fins ? fins.map((f) => `${f.roughness}/${f.metalness}/${f.anisotropy || 0}/${f.silk ? 1 : 0}`).join(',') : '';
  const key = base.uuid + '|' + row + '|' + k + '|' + hexes.join(',') + '|' + tag + '|' + fsig;
  let m = mixMats.get(key);
  if (m) return m;
  m = cloneMaterial(base);
  const fin = (i) => (fins && fins[i]) || { roughness: base.roughness, metalness: base.metalness, anisotropy: base.anisotropy || 0, silk: false };
  const aMax = Math.max(0, ...Array.from({ length: k }, (_, i) => fin(i).anisotropy || 0));
  const silky = Array.from({ length: k }, (_, i) => !!fin(i).silk).some(Boolean);
  const arr = (f) => Array.from({ length: MAX_STRIPS }, (_, i) => f(fin(i < k ? i : 0)));
  const own = {
    uMixTab: { value: stripTable(k).tex }, uMixPal: { value: stripPalFor(hexes) }, uMixVar: { value: row },
    uMixRough: { value: arr((f) => f.roughness) }, uMixMetal: { value: arr((f) => f.metalness) },
    uMixAniso: { value: arr((f) => (aMax > 0 ? (f.anisotropy || 0) / aMax : 0)) }, uMixSilk: { value: arr((f) => (f.silk ? 1 : 0)) },
  };
  if (m.isMeshPhysicalMaterial) m.anisotropy = aMax;   // the strongest strip's; the patch scales each strip to its own
  if (silky && SILK_ARM !== 'nolight' && !(m.defines && 'SILK_SHEEN' in m.defines)) m.defines = { ...(m.defines || {}), SILK_SHEEN: '' };
  // chained, as bed-finish.js does: the prior patch and its program key run first, this one adds to them
  const prior = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  const priorKey = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null;
  const priorKeyText = priorKey ? null : (prior ? String(prior) : '');
  m.onBeforeCompile = function (shader, renderer) {
    if (prior) prior.call(this, shader, renderer);
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aStrip;\nvarying float vStrip;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrip = aStrip;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uMixTab;\nuniform vec3 uMixPal[${MAX_STRIPS}];\nuniform float uMixVar;\nvarying float vStrip;\n`
        + `uniform float uMixRough[${MAX_STRIPS}], uMixMetal[${MAX_STRIPS}], uMixAniso[${MAX_STRIPS}], uMixSilk[${MAX_STRIPS}];\nint mixIdx = 0;\nfloat mixSilkW = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ int s = int(vStrip + 0.5); int side = s / ${MIX_BANDS}; int band = s - side * ${MIX_BANDS};\n`
        + '  int idx = int(texelFetch(uMixTab, ivec2(band, int(uMixVar + 0.5) * 2 + side), 0).r * 255.0 + 0.5);\n'
        + `  mixIdx = idx < ${MAX_STRIPS} ? idx : 0; mixSilkW = uMixSilk[mixIdx];\n  diffuseColor.rgb = uMixPal[mixIdx]; }`)
      // the strip's own roughness and metalness, before the plate's and the layers' patches (which read roughnessFactor) run
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = uMixRough[mixIdx];\nmetalnessFactor = uMixMetal[mixIdx];')
      // the strip's own anisotropy: the clone carries the strongest strip's, scaled here (the silk axis sets the direction after)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_ANISOTROPY\nmaterial.anisotropy = saturate( material.anisotropy * uMixAniso[mixIdx] );\nmaterial.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );\n#endif')
      // the silk light and the silk studio's scale, on silk strips only (silk-axis.js FRAG_END; a text that is not there is left as it is)
      .replace('reflectedLight.directSpecular += sNL * uSilkLight * BRDF_GGX', 'reflectedLight.directSpecular += sNL * uSilkLight * mixSilkW * BRDF_GGX')
      .replace('reflectedLight.indirectSpecular *= uSilkEnv;', 'reflectedLight.indirectSpecular *= mix( 1.0, uSilkEnv, mixSilkW );');
  };
  m.customProgramCacheKey = function () { return (priorKey ? priorKey.call(this) : priorKeyText) + '|strips'; };
  m.userData.stripMix = true;
  m.userData.stripFins = Array.from({ length: k }, (_, i) => { const f = fin(i); return { roughness: f.roughness, metalness: f.metalness, anisotropy: f.anisotropy || 0, silk: !!f.silk }; });   // each palette colour's finish, as drawn (the e2e reads it)
  if (mixMats.size >= 1000) { for (const x of mixMats.values()) x.dispose(); mixMats.clear(); }   // palettes tried and gone: the live ones are made again on the next refresh
  mixMats.set(key, m);
  return m;
}
/* the strip palette a part wears under a palette (`colors`, `over`, colours `on`), or null when it draws in one colour:
   no strips stamped, a planned part, colours off, its unit's own Face pick, or fewer than two distinct strip filaments */
function stripsFor(inst, colors, over, on) {
  if (!on || inst.cfg.planned || !stripNodes.has(inst.cfg.node)) return null;
  const uid = unitOf(inst);
  if (uid != null && over && over[uid] && over[uid][STRIP_KEY]) return null;
  const slots = stripSlots(colors || {});
  if (slots.length < 2) return null;
  const p = stripPalette(slots, { hex: identificationHex(STRIP_KEY) });
  return p.k >= 2 ? { ...p, slots } : null;
}
/* each palette colour's own finish, read the way any part's is (overrideMatFor): the filament's spec on this material key, the
   plate's transfer and the silk axis included; an unpicked strip colour 1 (no name) the base's */
const stripTag = (p) => filamentId(p.slots[0]) + '|' + p.fils.map(finishKey).join(',');   // the clone's key: two filaments of one color and another finish are two clones
function stripFins(inst, fils) {
  const mkey = zoneKey(materialTypeOf(typeByNode[inst.cfg.node], inst.cfg.node), 'FACE');
  return fils.map((f) => specOf(mkey, f && f.name ? f : null));
}
/* the live palette's (a look being shown wears its own, as overrideFor reads it) */
const liveStrips = (inst) => stripsFor(inst, previewLook ? previewLook.colors : customColors, previewLook ? previewLook.over : overrides, !!(previewLook || useCustom));
function materialFor(inst, highlighted, zone = '') {
  const m = materialForBase(inst, highlighted, zone);
  if (zone !== 'FACE') return m;
  const p = liveStrips(inst);
  if (!p) return m;
  const pk = stripPartKey(inst), row = stripRowOf(pk);
  rollStrips(p.k, row, pk, inst.cfg.node);
  return mixMatFor(m, row, p.k, p.hexes, stripTag(p), stripFins(inst, p.fils));
}
function materialForBase(inst, highlighted, zone = '') {
  const type = typeByNode[inst.cfg.node];
  const key = zoneKey(type, zone);   // the PALETTE's key: locks and a unit's own colours are filed by the row's type
  /* the MATERIAL's key: the row's type, but 'Door' for a cabinet door (generate.js materialTypeOf), whose print pose is its
     own. Every registry below is keyed by it, so a door never takes a faceplate's clone or a faceplate a door's. */
  const mt = materialTypeOf(type, inst.cfg.node), mkey = zoneKey(mt, zone);
  if (!inst.cfg.planned && !colorLocked(key)) { const ov = overrideFor(unitOf(inst), key); if (ov) return overrideMatFor(mkey, ov, zone, inst.alt); }
  const solid = (inst.alt && !zone) ? altMatFor(mt) : baseMatFor(mt, zone); // zoned types aren't tiled — alt is a body-only concept
  const planned = !!inst.cfg.planned;
  const pKey = mkey + (inst.alt && !zone ? '|alt' : '');
  const base = planned ? plannedMatFor(solid, pKey) : solid;
  if (!highlighted) return base;
  if (planned) {
    if (!plannedHighlightMats[pKey]) {
      const m = cloneMaterial(base);
      m.emissive = new THREE.Color(0xff8a40); m.emissiveIntensity = 0.4;
      plannedHighlightMats[pKey] = { mat: m, src: solid };
    }
    return plannedHighlightMats[pKey].mat;
  }
  const cache = (inst.alt && !zone) ? altHighlightMats : highlightMats;
  if (!cache[mkey]) {
    const m = cloneMaterial(base);
    m.emissive = new THREE.Color(0xff8a40);
    m.emissiveIntensity = 0.4;
    cache[mkey] = m;
  }
  return cache[mkey];
}
// selecting a seated drawer (or anything riding it — faceplate, handle, clip)
// slides it open like a real drawer; deselecting slides it shut
let openCarrier = null;
/* BUILD'S OPEN DRAWER STAYS OPEN (Joey 2026-11-23: "if you click off of an open drawer it doesn't close ... until you select
   close or also try to open another drawer or cabinet", as the cabinet door already behaved). The drawer peekUnit opened with
   { hold: true } - Build's Open drawer - rides every selection change, deselect included, with its inside sizes; only unpeek
   (Close drawer), another peekUnit or a step change shuts it. The Colors card's Open the drawer passes no hold and has no
   Close button, so its drawer still shuts on the next pick. */
let heldDrawer = null;
/* THE STOP (Joey 2026-10-19: "they should open all the way, until the inside back wall of the drawer collides with the
   drawer stopper, so maybe about 95% open-ish"). Measured in the scene (world mm, the GLBs as placed): the stopper's tab
   hangs 1.72 mm below the drawer's rim 2 mm behind the case front (its rear face at z 89 on a 185 whose front is at
   92.5, 131.5 on a 270 whose front is at 135), and the drawer's inner back face sits at rest 10 mm inside the case's
   back (−82.5 on the 185, −125 on the 270; an 8.1 mm gap plus a 2 mm wall). The wall meets the tab after
   collection − 13.5 mm on both: 171.5 of the 185 drawer's 179.3 mm length, Joey's 95 %. The former figure,
   collection − 20 pulled to 90 %, stopped a 185 drawer at 148.5 mm, 23 mm short of its stopper. */
function drawerStop() { return (parseInt(manifest && manifest.collection, 10) || 185) - 13.5; }   // a declaration: updateCavityFill above it runs per frame
function drawerCarrier(inst) {
  if (typeByNode[inst.cfg.node] === 'Drawer') return inst;
  if (inst.cfg.rides && instances.has(inst.cfg.rides)) {
    const c = instances.get(inst.cfg.rides);
    if (typeByNode[c.cfg.node] === 'Drawer') return c;
  }
  return null;
}
/* `pull` { ms, at(k) }: a slide with its own length and curve, for the final scene (done-fit.js drawerOutAt, drawerBackAt; Joey
   2026-11-01: "drawers open way too fast, they feel unnatural"). Without it, a tap's quick answer. A new slide takes over from
   one still running: at these lengths the old tween would outlive it and put the drawer back on its own path. */
function slideDrawer(carrier, open, dist = 40, pull = null) {
  const group = [carrier, ...[...instances.values()].filter(x => x.cfg.rides === carrier.cfg.id)];
  for (const i of group) {
    const to = basePos(i, i.staged);
    if (open) to.z += dist;
    const fromV = i.group.position.clone();
    const mine = (i.slideN = (i.slideN || 0) + 1);
    tween({ duration: pull ? pull.ms : (open ? 380 : 320), raw: !!pull, onUpdate: k => { if (i.slideN === mine) i.group.position.lerpVectors(fromV, to, pull ? pull.at(k) : k); } });
  }
}
// Selection "removal rituals": some parts glide through world-space waypoints
// when selected — the "this part swaps/removes" demo — and back in exact
// reverse on deselect. The tween rides the group's INNER child, so it composes
// with drawer peeks/slides and step motion (those drive the group itself);
// waypoints map through the INVERSE group rotation (accents are group-rotated
// 180°), applyState/applyExploded zero the child as kill-tween self-heal, and
// a PER-INSTANCE token cancels that part's stale chain when its direction
// flips mid-ritual (per-instance, NOT global — switching accent→label runs
// the accent's reseat and the label's lift CONCURRENTLY) — an interrupted
// reattach glides straight home instead of replaying steps it never reached.
const RITUALS = {
  Label:     { path: [[0, 20, 0]],               durs: [420] },      // lift out of its window
  Accent:    { path: [[0, -4, 0], [0, -4, 20]],  durs: [260, 380] }, // drop off its clips, pull away
  BackCover: { path: [[0, 4, 0], [0, 4, -20]],   durs: [240, 380] }, // lift off its hooks, draw back
};
// per-NODE overrides where a family's seat differs from the type default:
// the Classic Pro label lives in an ANGLED slot on the grip slope — it
// removes by sliding 45° up-and-back along the slope (front → back), and
// reseats down-and-forward, matching the cinematic's diagonal (Joey 2026-07-13)
const NODE_RITUALS = {
  Label_ClassicPro: { path: [[0, 16, -16]], durs: [420] },
};
let ritualInst = null; // the part the CURRENT selection popped (selection is single)
async function slideRitual(inst, out, delay = 0) {
  const r = NODE_RITUALS[inst.cfg.node] || RITUALS[typeByNode[inst.cfg.node]];
  const child = inst.group.children[0];
  if (!r || !child) return;
  const my = inst._ritualTok = (inst._ritualTok || 0) + 1;
  const inv = inst.group.quaternion.clone().invert();
  const toLocal = p => new THREE.Vector3(...p).applyQuaternion(inv);
  let targets = r.path, durs = r.durs;
  if (!out) {
    const atEnd = child.position.distanceTo(toLocal(r.path[r.path.length - 1])) < 0.5;
    if (atEnd) { targets = [...r.path.slice(0, -1)].reverse().concat([[0, 0, 0]]); durs = [...r.durs].reverse(); }
    else { targets = [[0, 0, 0]]; durs = [400]; } // interrupted mid-ritual → one clean glide home
  }
  for (let s = 0; s < targets.length; s++) {
    if (my !== inst._ritualTok) return;
    const from = child.position.clone(), to = toLocal(targets[s]);
    await tween({ duration: durs[s], delay: s === 0 ? delay : 0,
      onUpdate: k => { if (my === inst._ritualTok) child.position.lerpVectors(from, to, k); } });
  }
}

// 2-zone parts (EdgeLabel body+grip): the identify card offers one labeled
// swatch per color zone — Body (the base type key) + each named zone (Grip,
// 'Type:ZONE' key) — every chip opening the same filament menu on its own key.
// Single-zone parts hide the row (the header swatch already covers them).
function renderZoneChips(inst) {
  const box = $('identify-zones');
  box.innerHTML = '';
  const type = typeByNode[inst.cfg.node];
  const zones = new Set();
  // a label's colour stripe is not a filament the user picks (label-look.js stripeZone), so it gets no chip
  inst.group.traverse(o => { if (o.isMesh && o.userData.zone && !isStripeZone(o.userData.zone)) zones.add(o.userData.zone); });
  const show = zones.size > 0 && !colorLocked(type);
  box.classList.toggle('hidden', !show);
  if (!show) return;
  const menuOpen = !$('filament-menu').classList.contains('hidden');
  const chip = (label, key, tip) => {
    const b = document.createElement('button');
    b.className = 'zone-chip' + (menuOpen && fmType === key ? ' on' : '');
    const dot = document.createElement('i');
    dot.style.background = activeHex(key);
    b.appendChild(dot);
    b.appendChild(document.createTextNode(label));
    b.title = tip || `Pick a filament color for the ${label.toLowerCase()}`;
    // clicking the chip you're already editing closes the picker (there was no
    // reliable way to dismiss it); any other chip RE-TARGETS without closing
    b.onclick = () => { (menuOpen && fmType === key) ? closeFilamentMenu() : openFilamentMenu(key); };
    box.appendChild(b);
  };
  // Tooltips are STATE-first (Joey 2026-08-07): the chip visibly IS a colour
  // picker, so the hover's job is the one thing you can't see — WHICH filament
  // the zone is wearing. An explicit pick shows its name; an untouched zone
  // says "follows Body" (the one-identification-colour-per-part rule, which
  // read as a bug until it was named — Joey 2026-07-25); static kits' own
  // zone colours and the instruction palette say so honestly.
  const wornName = key => (useCustom && customColors[key]) ? customColors[key].name : null;
  const inherits = [...zones].filter(z => !(useCustom && customColors[zoneKey(type, z)]) && !manifest.colors[zoneKey(type, z)]);
  const bodyName = wornName(type);
  chip('Body', type, [
    bodyName ? `Body - ${bodyName}` : 'Body - instruction color',
    inherits.length
      ? `also repaints the zones you haven’t picked yet (${inherits.map(z => z.toLowerCase()).join(', ')})`
      : 'click to change',
  ].join(' · '));
  for (const z of [...zones].sort()) {
    const key = zoneKey(type, z);
    const label = z.charAt(0) + z.slice(1).toLowerCase();
    const own = wornName(key);
    const tip = own ? `${label} - ${own} · click to change`
      : manifest.colors[key] ? `${label} - this kit’s color · click to pick a filament`
      : bodyName ? `${label} - follows Body (${bodyName}) · click to change`
      : `${label} - instruction color · click to pick a filament`;
    chip(label, key, tip);
  }
}

let selAnchor = new THREE.Vector3(); // selected part's bbox-center offset from its origin
/* THE SELECTION OUTLINE (2026-10-12, the brief: "a 2.5 px orange outline + a soft outer glow"). The viewer's
   highlight is an emissive lift that a chosen filament hides (selGlow returns false once the part wears a
   custom colour), so a quiet select also draws an inverted hull: every mesh of the unit, re-drawn 3% larger
   about the unit's centre with back faces only, in orange. Front faces of the real part occlude the hull's
   interior, leaving a rim. Cleared on deselect and whenever the instances are rebuilt. */
let selOutline = null;
/* two rims: a white inner one that reads against an orange filament, an orange outer one that reads against
   the stage, so the selection is unmistakable whatever the unit wears */
/* ---- the selection silhouette (Astra 2026-10-14: "a thin outer silhouette that preserves the normal material
   appearance") ---------------------------------------------------------------------------------------------------
   Nothing is added to the scene. The selected unit's meshes are tagged into layer 1; each frame, after the
   composite, they are drawn flat into a mask (an override material, the camera seeing layer 1 only), and a
   full-screen pass draws an orange ring where the mask ends, a soft glow outside it and a one-pixel white line
   inside, over the finished frame. The inverted hull it replaces drew its own back faces through a drawer's slots
   and over the plate (Joey: "is the highlight clipping into the drawer?"). */
const SEL_LAYER = 1;
let selMembers = [], selFx = null;
/* ONE REGION OF A PART (Joey 2026-12-22: "it just feels frustrating when i can easily select the grip or obvious parts but it
   defaults to face"). Only while a workspace asks for it (setRegionPick: Colors). A tap says which region it landed on, the
   bright outline goes round the region being colored with the unit's own outline faint behind it, and the region under the
   pointer is lifted slightly with a light edge, so what a click takes is seen first. Both live in the outline's mask, one
   channel each, so nothing in the scene changes and a hover asks for one frame, never a new mean (drawNextFrame).
   A region is a mesh's zone: '' is the part's body, 'FACE', 'GRIP', 'GRIP ACCENT' and so on (the GLB's own names). */
const REGION_LAYER = 4, HOVER_LAYER = 5, THIN_LAYER = 6;   // worn only inside drawSelOutline: 3 is the glass, 29 and up see-into's and the blank slate's
let regionPick = false, selRegion = null, hoverRegion = null;   // the selected part's zone, or null for the whole unit; { id, zone } under the pointer
const _selClear = new THREE.Color();
function ensureSelFx() {
  if (selFx) return selFx;
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
  // laid over the black occluders one channel at a time: red the selection, green the unit behind a selected region, blue the hover
  const maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const occMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });   // everything else, for depth: the outline follows VISIBLE selected surfaces (Astra 2026-10-14)
  const mat = new THREE.ShaderMaterial({
    // sRGB components, not a THREE.Color: a raw shader writes to the canvas unconverted, and Color stores linear (Sol 01a1330b)
    uniforms: { tMask: { value: rt.texture }, uTexel: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Vector3(255 / 255, 106 / 255, 26 / 255) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tMask; uniform vec2 uTexel; uniform vec3 uColor; varying vec2 vUv;
      vec3 m(vec2 o) { return texture2D(tMask, vUv + o * uTexel).rgb; }   // the occluders are black; a channel each for the selection, its unit, the hover
      void main() {
        vec3 c = m(vec2(0.0));
        vec3 near = vec3(0.0), ring = vec3(0.0), g1 = vec3(0.0); float g2 = 0.0, g3 = 0.0, inner = 1.0;
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 0.39269908;
          vec2 d = vec2(cos(a), sin(a));
          vec3 n = m(d * 1.4); near = max(near, n); inner = min(inner, n.r);
          ring = max(ring, m(d * 2.2));
          g1 = max(g1, m(d * 3.4)); g2 = max(g2, m(d * 4.6).r); g3 = max(g3, m(d * 6.0).r);   // the glow fades out in three steps (Sol 01a1330b)
        }
        if (c.r > 0.5) { if (inner < 0.5) gl_FragColor = vec4(1.0, 1.0, 1.0, 0.85); else discard; return; }
        if (c.r > 0.2) { if (c.b > 0.5) gl_FragColor = vec4(1.0, 1.0, 1.0, 0.35); else discard; return; }   // a thin region keeps its own color inside another's outline
        if (ring.r > 0.5) { gl_FragColor = vec4(uColor, 0.95); return; }
        // the region under the pointer: a slight lift, a light edge, and a dark one outside it so it reads on a white part too
        if (c.b > 0.5) { gl_FragColor = vec4(1.0, 1.0, 1.0, 0.12); return; }
        if (near.b > 0.5) { gl_FragColor = vec4(1.0, 1.0, 1.0, 0.8); return; }
        if (g1.r > 0.5) { gl_FragColor = vec4(uColor, 0.3); return; }
        if (ring.b > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.3); return; }
        if (g2 > 0.5) { gl_FragColor = vec4(uColor, 0.16); return; }
        if (c.g < 0.5 && near.g > 0.5) { gl_FragColor = vec4(uColor, 0.5); return; }   // the unit a selected region belongs to
        if (g3 > 0.5) { gl_FragColor = vec4(uColor, 0.06); return; }
        discard;
      }`,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const qScene = new THREE.Scene(); const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  qScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  selFx = { rt, maskMat, occMat, mat, qScene, qCam };
  return selFx;
}
function clearSelOutline() {
  for (const inst of selMembers) inst.group.traverse(o => { if (o.isMesh) o.layers.disable(SEL_LAYER); });
  selMembers = []; selRegion = null;   // the workspace says the region again with each selection
  invalidateFrame();
}
/* which region of the selected part the bright outline is round (its zone, '' the body), or null for the whole unit */
function setSelRegion(zone) { if (selRegion === zone) return; selRegion = zone; drawNextFrame(); }
function setHoverRegion(r) {
  if (r === hoverRegion || (r && hoverRegion && r.id === hoverRegion.id && r.zone === hoverRegion.zone)) return;
  hoverRegion = r; drawNextFrame();
}
/* on: a tap tells onSelect the zone it landed on, another region of the selected part included */
function setRegionPick(on) { regionPick = !!on; if (!on) { setSelRegion(null); setHoverRegion(null); } }
const regionMeshes = (inst, zone) => { const out = []; inst.group.traverse(o => { if (o.isMesh && (o.userData.zone || '') === zone) out.push(o); }); return out; };
function unitMembers(host) {
  // the host and every instance whose `rides` chain reaches it (faceplate, handle, accent, label, cover)
  const out = [host];
  for (const i of instances.values()) {
    if (i === host) continue;
    let o = i, hops = 0;
    while (o && o.cfg.rides && hops++ < 4) { o = instances.get(o.cfg.rides) || null; if (o === host) { out.push(i); break; } }
  }
  return out;
}
function showSelOutline(members) {
  clearSelOutline();
  selMembers = members.filter(Boolean);
  for (const inst of selMembers) inst.group.traverse(o => { if (o.isMesh) o.layers.enable(SEL_LAYER); });
  invalidateFrame();
}
/* drawn after the frame's composite (the loop), never into the accumulation or the AO passes */
function drawSelOutline() {
  const unit = selMembers.length > 0 && selMembers.some(i => i.group.visible);
  const picked = unit && selRegion != null ? instances.get(selectedId) : null, over = hoverRegion ? instances.get(hoverRegion.id) : null;
  const sel = picked && picked.group.visible ? regionMeshes(picked, selRegion) : [];
  const hov = over && over.group.visible && !(sel.length && over === picked && hoverRegion.zone === selRegion) ? regionMeshes(over, hoverRegion.zone) : [];   // the selected region needs no hover
  if (!unit && !hov.length) return;
  // the grip's accent is about as thin as the outline round the grip, which would paint it over: marked, so it is left as it is
  const thin = [...new Set([sel.length && picked, hov.length && over])].flatMap(i => (i ? [...THIN_ZONES].flatMap(z => regionMeshes(i, z)) : [])).filter(o => !sel.includes(o));
  const fx = ensureSelFx();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (fx.rt.width !== size.x || fx.rt.height !== size.y) fx.rt.setSize(size.x, size.y);
  const prevBg = scene.background, prevOv = scene.overrideMaterial, prevAuto = renderer.autoClear, prevMask = camera.layers.mask;
  const prevClear = renderer.getClearColor(_selClear).clone(), prevAlpha = renderer.getClearAlpha();
  const hidden = [];
  try {
    scene.background = null;
    renderer.setRenderTarget(fx.rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = true; renderer.clear();
    /* pass 1: every real part and surface in black, for DEPTH - so a cover in front of the selected unit hides it in the
       mask and the outline never suggests the cover is selected. The overlays, sprites, lines and the reflection are
       not occluders. */
    scene.traverse(o => { if ((o.userData.ghost || o.isSprite || o.isLine || o.isLineSegments || o === refl.mesh) && o.visible) { o.visible = false; hidden.push(o); } });
    scene.overrideMaterial = fx.occMat;
    renderer.render(scene, camera);
    // pass 2: the selected unit, its region and the hovered one, each in its channel, depth-tested against pass 1
    scene.overrideMaterial = fx.maskMat; renderer.autoClear = false;
    const lay = (layer, r, g, b) => { fx.maskMat.color.setRGB(r, g, b); camera.layers.set(layer); renderer.render(scene, camera); };
    for (const o of sel) o.layers.enable(REGION_LAYER);
    for (const o of hov) o.layers.enable(HOVER_LAYER);
    for (const o of thin) o.layers.enable(THIN_LAYER);
    if (unit) lay(SEL_LAYER, sel.length ? 0 : 1, sel.length ? 1 : 0, 0);
    if (sel.length) lay(REGION_LAYER, 1, 0, 0);
    if (hov.length) lay(HOVER_LAYER, 0, 0, 1);
    if (thin.length) lay(THIN_LAYER, 0.35, 0, 0);   // under the shader's half: marked, not selected
  } finally {
    for (const o of sel) o.layers.disable(REGION_LAYER);
    for (const o of hov) o.layers.disable(HOVER_LAYER);
    for (const o of thin) o.layers.disable(THIN_LAYER);
    while (hidden.length) hidden.pop().visible = true;
    scene.background = prevBg; scene.overrideMaterial = prevOv; camera.layers.mask = prevMask;
    renderer.setRenderTarget(null); renderer.setClearColor(prevClear, prevAlpha); renderer.autoClear = prevAuto;
  }
  fx.mat.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
  renderer.autoClear = false;
  try { renderer.render(fx.qScene, fx.qCam); } finally { renderer.autoClear = prevAuto; }
}
/* The shelf whose lip the identify card is editing (null when the selection is
   anything else). Assigned in setSelected, read by cycleLip further down.
   ⚠ DECLARED HERE, ABOVE its assignment, on purpose: setSelected runs during
   boot (regenerate calls it with null), and a `let` still in its temporal dead
   zone throws a ReferenceError that takes the entire boot down — the same trap
   the #btn-theme wiring hit. */
let lipUnit = null;
/* The Decor drawer whose Standard / Gridfinity body the identify card is
   switching (null otherwise). Assigned in setSelected, read by cycleVariant.
   Declared up here for the same TDZ reason as lipUnit. */
let variantUnit = null;
/* The label the identify card is EDITING (label plan step 2): { inst, unit, draft: { text, badge } | null, tracked } -
   null when the selection is anything else. `draft` is what the text field holds while typing, shown on the 3D label but
   NOT yet written into `build`; the unit's stored words are the committed value, and only a commit (Enter / blur / a badge
   pick) writes them and posts to the planner. Declared up here for the same TDZ reason as lipUnit. */
let labelEdit = null;
/* The card's single-slot Undo: { unitId, prev, after, buildId } of the last committed edit, offered for ~6 s - `prev` the words
   and badge before it, `after` the unit's labelSnap right after it (label-panel.js labelUndoPatch only runs while they still
   hold). `lastLabelPost` = the words of the latest label commit and its build, quoted if the planner refuses the post. */
let lastLabelEdit = null, lastLabelPost = null;
let relayRejected = null;   // { buildId, words } while the "not saved" note is up (noteRelayRejected)
const LABEL_REJECTED_STATUS = 'Not saved - see the note at the top';
let labelPreviewTimer = 0, labelStatusTimer = 0, labelUndoTimer = 0, labelMismatchWarned = false;
const LABEL_PREVIEW_MS = 350;   // the draft preview's debounce - see the label-edit-text `input` handler for the measurement

/* ---- the build's units (phase 3, the Build workspace) -------------------------------------------------------
   Which planner unit an instance belongs to: its own `owner` (drawer bodies, extenders, shelf parts, clips), the
   owner of what it rides (faceplate, handle, accent, label), a stopper's key, or - for a case or a QuickLock, which
   the generator names by the unit's index in ITS order (rowIdx, then col; generate.js `units`) - that index mapped
   back to the record. The map is rebuilt per mount (buildInstances clears it). */
let caseOwnerCache = null;
function caseOwnerMap() {
  if (caseOwnerCache) return caseOwnerCache;
  if (!build || !Array.isArray(build.placed) || !build.placed.length) return new Map();
  const gb = build.gridH * 2, minCol = Math.min(...build.placed.map(u => u.x));
  const units = build.placed.map(u => ({ id: u.id, col: u.x - minCol, rowIdx: gb - (u.y + u.hh) })).sort((a, b) => a.rowIdx - b.rowIdx || a.col - b.col);
  caseOwnerCache = new Map(units.map((u, i) => [i, u.id]));
  return caseOwnerCache;
}
function unitOf(inst, hops = 0) {
  if (!inst || hops > 4) return null;
  const c = inst.cfg;
  if (c.owner != null) return c.owner;
  if (c.rides) return unitOf(instances.get(c.rides), hops + 1);
  if (typeof c.stopperKey === 'string') { const n = +c.stopperKey.split(':')[0]; if (Number.isFinite(n)) return n; }
  const m = /^case(\d+)$/.exec(c.id) || /^ql(\d+)[LR]$/.exec(c.id);
  if (m) { const id = caseOwnerMap().get(+m[1]); return id == null ? null : id; }
  return null;
}
function unitInstances(unitId) { const out = []; for (const i of instances.values()) if (unitOf(i) === unitId) out.push(i); return out; }
function unitBox(unitId) {
  const box = new THREE.Box3();
  for (const i of unitInstances(unitId)) if (i.group.visible) { i.group.updateWorldMatrix(true, true); box.expandByObject(i.group); }
  return box;
}
/* the box of a unit's visible parts of the given types (the Done scene's subjects: a drawer's Label, its Handle), empty
   when it has none */
function unitPartBox(unitId, types) {
  const want = new Set(types), box = new THREE.Box3();
  for (const i of unitInstances(unitId)) if (i.group.visible && want.has(typeByNode[i.cfg.node])) { i.group.updateWorldMatrix(true, true); box.expandByObject(i.group); }
  return box;
}
/* where a unit sits on the page (CSS px of its bounding box's centre), for harnesses that drive a pointer - the hint-clip
   recorder (tools/hint-clips.mjs) moves a cursor to a drawer the way a visitor would. null when the unit is not on screen. */
function unitScreen(unitId) {
  const b = unitBox(unitId);
  if (b.isEmpty()) return null;
  // the FRONT face's centre, not the box's: the box centre sits inside the case, and a ray to it can land on a neighbour
  const c = b.getCenter(new THREE.Vector3()); c.z = b.max.z; c.project(camera);
  const r = renderer.domElement.getBoundingClientRect();
  return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height };
}
/* where each "+" marker is on screen, and which one is hovered (the e2e suite moves the pointer marker to marker) */
function spotScreens() {
  const r = renderer.domElement.getBoundingClientRect(); editGroup.updateMatrixWorld(true);
  return editGroup.children.filter((g) => g.userData.spot).map((g) => {
    const c = g.userData.marker.getWorldPosition(new THREE.Vector3()).project(camera);
    return { x: g.userData.spot.x, y: g.userData.spot.y, sx: r.left + (c.x + 1) / 2 * r.width, sy: r.top + (1 - c.y) / 2 * r.height, hovered: spotHover === g };
  });
}
/* what onSelect is told; `zone` only when a tap named one (setRegionPick) */
function selectionOf(inst, zone) {
  const node = inst.cfg.node;
  return { id: inst.cfg.id, node, type: typeByNode[node], owner: unitOf(inst), label: (partInfoByNode[node] || { label: node }).label, ...(zone === undefined ? {} : { zone }) };
}
function setSelected(id, zone) {
  if (selectedId === id) { if (id && zone !== undefined && typeof opts !== 'undefined' && opts.onSelect) opts.onSelect(selectionOf(instances.get(id), zone)); return; }   // the same part, maybe another of its regions
  schedulePaidNote(); // the card's paid links come and go with the selection
  // "did they discover tap-to-identify at all" — once per session, because the
  // answer is a yes/no about the feature, not a per-tap volume metric
  if (id) trackOnce('identify:open');
  if (selectedId && instances.has(selectedId)) {
    const prev = instances.get(selectedId);
    prev.group.traverse(o => { if (o.isMesh) o.material = materialFor(prev, false, o.userData.zone); });
  }
  const prevOpen = openCarrier; openCarrier = null; // may re-pull the SAME drawer further below
  const held = heldDrawer && heldDrawer === prevOpen ? prevOpen : null;   // Build's open drawer: kept whatever is picked
  if (!held) heldDrawer = null;
  selectedId = id;
  closeFilamentMenu(false); // the new selection's own glow is applied just below
  const card = $('identify-card');
  if (ritualInst && (!id || !instances.has(id) || instances.get(id) !== ritualInst)) {
    slideRitual(ritualInst, false); // label/accent/cover reseats in reverse on deselect/switch
    ritualInst = null;
  }
  if (!id) { clearSelOutline(); if (prevOpen && prevOpen !== held) slideDrawer(prevOpen, false); exitFaceplateFocus(); if (held) openCarrier = held; else exitDrawerFocus(); renderLabelEditor(null); card.classList.add('hidden'); $('pointer-line').classList.add('hidden'); if (typeof opts !== 'undefined' && opts.onSelect) opts.onSelect(null); return; }
  if (isMobile() || IS_EMBED) setChecklist(false); // mobile + narrow dock: parts list & identify card are mutually exclusive
  const inst = instances.get(id);
  inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, selGlow(inst), o.userData.zone); });
  selAnchor = new THREE.Box3().setFromObject(inst.group).getCenter(new THREE.Vector3()).sub(inst.group.position);
  const info = partInfoByNode[inst.cfg.node] || { label: inst.cfg.node, qty: '?' };
  const selType = typeByNode[inst.cfg.node];
  // WHICH parts people inspect — "are faceplates even being looked at" is the
  // question the Club upsell rests on. Once per type per session, like
  // identify:open above: that reads as "what share of sessions examined a
  // faceplate", where a raw tap count would just surface whoever clicked most.
  // selType is a fixed vocabulary (the manifest's part types), never user text.
  if (selType) trackOnce('identify:' + String(selType).toLowerCase());
  const selLocked = colorLocked(selType); // purchased hardware: swatch is a plain color dot, not a picker
  const sw = $('identify-swatch');
  const selKey = primaryKey(inst.cfg.node); // the visible front, not the hidden base
  sw.style.background = activeHex(selKey);
  sw.classList.toggle('locked', selLocked);
  sw.title = selLocked
      ? 'Hardware-store item · shown in its real finish'
    : selKey !== selType ? 'Pick the face filament · the chips below cover every zone'
    : 'Pick a filament color';
  renderZoneChips(inst); // 2-zone parts get Body + Grip swatches; others hide the row
  // the swappable label's card links to the label generator (pre-filled with
  // the build's typed labels — the same #labels= handoff the planner's button
  // uses); the 20 mm lift itself starts down in the drawer block, so the
  // drawer peek can glide out FIRST
  const lg = $('identify-label-gen');
  const lgInfo = selType === 'Label' ? labelGenInfo() : null;
  lg.classList.toggle('hidden', !lgInfo);
  if (lgInfo) {
    lg.href = lgInfo.href;
    lg.textContent = `🏷 Design your labels${lgInfo.count ? ` · ${lgInfo.count} ready` : ''} →`;
  }
  $('identify-name').textContent = info.label;
  $('identify-qty').textContent = `×${info.qty} in this kit` +
    (!selLocked && customColors[selType] ? ` · ${customColors[selType].name}` : '');
  // ?debug=1 calibration readout: the instance's MANIFEST position (the exact
  // numbers generate.js placed it with — hand these back to shift a part) +
  // its world bbox size. Complements the measure tool for offset work.
  const dbg = $('identify-debug');
  if (DEBUG_ON) {
    const size = new THREE.Box3().setFromObject(inst.group).getSize(new THREE.Vector3());
    dbg.textContent = `pos [${inst.cfg.pos.map(n => +(+n).toFixed(2)).join(', ')}]` +
      (inst.cfg.yaw ? ` · yaw ${inst.cfg.yaw}°` : '') +
      ` · ${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)} mm`;
    dbg.classList.remove('hidden');
  } else dbg.classList.add('hidden');
  const img = $('identify-img');
  if (info.img) { img.onerror = () => img.classList.add('hidden'); img.src = assetUrl(info.img); img.classList.remove('hidden'); } // hide if the render 404s (e.g. 165 has no renders yet)
  else img.classList.add('hidden');
  renderIdentifyLinks(info, !selLocked && customColors[selType] ? customColors[selType] : null);
  // handles get a style switcher (Deco / BlockBar A–F); faceplates get the
  // family switcher (Essential / EdgeLabel) when this collection has >1 family
  if (typeByNode[inst.cfg.node] === 'Handle') {
    const idx = currentHandleStyleIndex();
    $('style-name').textContent = idx >= 0 ? HANDLE_STYLES[idx].label : '?';
    $('identify-style').classList.remove('hidden');
  } else if (typeByNode[inst.cfg.node] === 'Faceplate' && availableFaceplateStyles().length > 1 && currentFaceplateStyle()) {
    $('style-name').textContent = currentFaceplateStyle().label;
    $('identify-style').classList.remove('hidden');
  } else {
    $('identify-style').classList.add('hidden');
  }
  // Remove button: ONLY the optional hardware — a magnet clip/magnet or a Push-Click piece
  // (removes that drawer's closure) or a drawer stopper (removes the L+R pair for
  // that 1W). Generated builds only; never cases/drawers/rails/etc.
  const rmType = typeByNode[inst.cfg.node];
  const removable = build && (
    ((rmType === 'MagnetClip' || rmType === 'Magnet' || rmType === 'PushClick' || rmType === 'Latch') && inst.cfg.owner != null) ||
    (rmType === 'Stopper' && inst.cfg.stopperKey));
  const rmBtn = $('identify-remove');
  rmBtn.classList.toggle('hidden', !removable);
  // (af64a2f let a push-click piece say "magnet closure" here)
  if (removable) rmBtn.textContent = rmType === 'Stopper' ? '✕ Remove this stopper'
    : rmType === 'PushClick' || rmType === 'Latch' ? '✕ Remove push-click closure' : '✕ Remove magnet closure';
  /* Shelf lip ◀▶ — offered on the insert AND on a lip itself, because the lip
     is the thing you tap when you want rid of it. Generated builds only: a
     static kit has no `build` to mutate. */
  lipUnit = (build && (rmType === 'ShelfInsert' || rmType === 'ShelfLip') && inst.cfg.owner != null)
    ? build.placed.find(p => p.id === inst.cfg.owner && p.fill === 'shelf') : null;
  $('identify-lip').classList.toggle('hidden', !lipUnit);
  if (lipUnit) $('lip-name').textContent = SHELF_LIP_LABEL[lipUnit.lip ?? null];
  /* Standard / Gridfinity ◀▶ — on a Decor drawer BODY whose size has a
     Gridfinity version (115-270, 1H / 1.5H / 2H). The drawer instance names its
     planner unit in `owner`. Generated builds only. */
  variantUnit = (build && rmType === 'Drawer' && inst.cfg.owner != null)
    ? build.placed.find(p => p.id === inst.cfg.owner && gridfinitySizeOk(+build.length, p)) || null : null;
  $('identify-variant').classList.toggle('hidden', !variantUnit);
  if (variantUnit) $('variant-name').textContent = variantUnit.variant === 'gridfinity' ? 'Gridfinity drawer' : 'Standard drawer';
  renderLabelEditor(inst, selType);   // the label's words + icon editor, or the ✎ hand-off from its drawer / faceplate
  card.classList.remove('hidden');
  // drawer-open interaction (assembled scenes only — the drawer must be resting
  // in its FINAL seat, not staged or mid-step). Selecting the drawer BODY pulls
  // it ~90% of the safe travel (case depth − 20 mm rear engagement) so its
  // colour/interior reads clearly; selecting a rider (faceplate/handle/clip/
  // magnet) pulls just 40 mm — enough to expose the body for tapping. prevOpen
  // counts as seated (we opened it from base), so a faceplate→body reselect
  // re-pulls the SAME drawer further instead of snapping it shut first.
  const carrier = drawerCarrier(inst);
  // NB the isolation HIDES fully-faded parts — a carrier hidden by the focus
  // (it's in fpFocus.mats) is still present on this step, unlike one hidden by
  // paging; without this, "Open the drawer" dies once the fade-out completes
  const seatable = carrier && !carrier.staged && (carrier.group.visible || fpFocus.mats.has(carrier.cfg.id)) &&
    (carrier === prevOpen || carrier.group.position.distanceTo(basePos(carrier, false)) < 0.01);
  // faceplates get an ISOLATION view instead of the old 40 mm rider peek: the
  // rest of the build + the room fade away and the camera frames the plate.
  // The card's "Open the drawer" button is the hand-off into the drawer-body
  // focus the peek used to lead to; "Close drawer" is the obvious way back out.
  const isFp = selType === 'Faceplate';
  /* the Build workspace SELECTS a part (highlight, inspector) and never dives in: no drawer glide, no removal
     ritual, no focus camera. Peek inside is the explicit way to open one (the brief, Stage > Selection). */
  const quiet = typeof opts !== 'undefined' && !!opts.quietSelect;
  // tapping the focused plate's own dressing (handle / accent / label / cover)
  // keeps the isolation — those pieces are part of the faceplate there (swap
  // styles / recolor each without leaving)
  const keepIso = !!fpFocus.id && !isFp && fpFocus.mates.has(id);
  $('identify-open-drawer').classList.toggle('hidden', !((isFp || keepIso) && seatable));
  $('identify-close-drawer').classList.toggle('hidden', !(seatable && carrier === inst));
  if (prevOpen && prevOpen !== held && (prevOpen !== carrier || isFp)) slideDrawer(prevOpen, false); // switching drawers (or isolating a plate) → shut the old one; Build's held drawer stays out
  let drawerGliding = false;
  if (!quiet && seatable && !isFp && !keepIso) {
    const travel = drawerStop();
    // back-cover work happens on an OPEN drawer — selecting it must not yank an
    // already-open drawer back to the 40 mm peek (Joey); anything else follows
    // the normal body → deep pull / rider → peek rule
    const keepOpen = selType === 'BackCover' && carrier === prevOpen;
    if (!keepOpen) {
      const dist = carrier === inst ? travel : 40;   // the body: out to the stopper; a rider: the 40 mm peek
      const target = basePos(carrier, false); target.z += dist;
      drawerGliding = carrier.group.position.distanceTo(target) > 1; // a real glide, not a re-target no-op
      slideDrawer(carrier, true, dist);
    }
    openCarrier = carrier;
  }
  // removal rituals (label lift / accent pop / cover pop) — AFTER the drawer
  // glide lands when one is running (Joey: drawer out first, then the part);
  // immediate when nothing moved (isolation tap, exploded page, open drawer)
  if (!quiet && RITUALS[selType] && ritualInst !== inst) {
    slideRitual(inst, true, drawerGliding ? 420 : 0);
    ritualInst = inst;
  }
  // drawer BODY selected → zoom into the open drawer + show its inner dims;
  // faceplate → isolation focus; the focused plate's handle stays inside the
  // isolation; anything else leaves/never enters either focus
  if (quiet) {
    exitFaceplateFocus();   // a quiet select leaves any earlier focus too
    // ...but Build's held drawer stays open with its inside sizes whatever is picked (heldDrawer), and a drawer the Colors
    // card opened stays open while the pick is one of its own parts other than the faceplate; any other pick shut it
    // above, and its sizes go with it
    if (held) openCarrier = held;
    else if (dFocus.peek && prevOpen && prevOpen === dFocus.carrier && carrier === prevOpen && !isFp) openCarrier = prevOpen;
    else exitDrawerFocus();
  } else if (isFp) {
    exitDrawerFocus(true); // keep the saved pose — the faceplate focus adopts it
    enterFaceplateFocus(inst, seatable);
  } else if (!keepIso) {
    exitFaceplateFocus();
    if (seatable && carrier === inst) enterDrawerFocus(carrier);
    else exitDrawerFocus();
  }
  // the highlight emissive, the pointer line and the drawer/faceplate focus all
  // change the picture without moving the camera or the step
  invalidateFrame();
  /* the stage's one outward event so far (phase 0, Build workspace): who is selected, and which unit of the
     build owns it. `typeof opts` because test/shadow-at-rest and swap-shadows slice this function out of the
     source and run it without the factory's parameters. */
  if (typeof opts !== 'undefined' && (opts.onSelect || quiet)) {
    // the owning unit: the part's own `owner`, or the owner of what it rides (a faceplate, accent, label or
    // handle rides its drawer, which carries the unit id); covers, rails, feet and QuickLocks have none
    const owner = unitOf(inst);
    if (quiet) showSelOutline(owner != null ? unitInstances(owner).filter(i => i.group.visible) : [inst]);
    if (opts.onSelect) opts.onSelect(selectionOf(inst, zone));
  }
}

// ---------- drawer focus: camera zoom + INNER dimensions ----------
// Selecting a drawer BODY (the deep pull above) swings the camera to a
// front-above 3/4 on the open drawer — floor and back wall both readable —
// hides the overall build dims, and shows the drawer's usable INTERIOR
// W / L / H with lines drawn inside the cavity (reusing the dim-label pills;
// the build dims are hidden while focused). Deselect tweens the camera back
// to where it was and brings the build dims back. Interior sizes are MEASURED
// live — raycasts from inside the cavity to its walls/floor — so every drawer
// GLB works without data tables; results are cached per node.
const dFocus = { carrier: null, saved: null, group: null, lines: null, cache: new Map(), peek: null };   // peek: { dimsWas } while the planner's peekUnit holds it
function drawerInterior(carrier) {
  const key = carrier.cfg.node;
  if (dFocus.cache.has(key)) return dFocus.cache.get(key);
  const g = carrier.group;
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  const cast = (o, dx, dy, dz) => {
    dimRay.set(o, new THREE.Vector3(dx, dy, dz));
    const h = dimRay.intersectObject(g, true)[0];
    return h ? h.point : null;
  };
  // 1) find the cavity floor: straight down from mid-height center
  const D = cast(new THREE.Vector3(c.x, box.min.y + (box.max.y - box.min.y) * 0.55, c.z), 0, -1, 0);
  if (!D) { dFocus.cache.set(key, null); return null; } // odd geometry — skip inner dims
  // 2) walls: cast from just above the floor, where every wall exists — the
  //    decor drawers' FRONT wall is a low lip (the faceplate is the real
  //    front), so a mid-height forward ray flies straight over it
  const o2 = new THREE.Vector3(c.x, D.y + 6, c.z);
  const R = cast(o2, 1, 0, 0), L = cast(o2, -1, 0, 0), B = cast(o2, 0, 0, -1);
  let F = cast(o2, 0, 0, 1);
  if (!R || !L || !B) { dFocus.cache.set(key, null); return null; }
  if (!F) F = new THREE.Vector3(c.x, o2.y, box.max.z - 2); // truly open front → assume a thin lip at the body's front
  const p = g.position; // drawers are unrotated → local = world − position
  const it = { xL: L.x - p.x, xR: R.x - p.x, yF: D.y - p.y, yT: box.max.y - p.y, zB: B.z - p.z, zF: F.z - p.z };
  it.w = it.xR - it.xL; it.d = it.zF - it.zB; it.h = it.yT - it.yF;
  dFocus.cache.set(key, it);
  return it;
}
/* THE PLANNER'S OPEN DRAWER (2026-10-21, Joey: "we no longer get interior dimensions when opening a drawer like we did in
   the old planner"): peekUnit - Build's Peek inside, the Colors card's Open the drawer - enters this focus with
   { swing: false, peek: true }: the inside W / L / H on the open drawer, with no camera swing (the planner never takes the
   camera unasked), and closing it gives the build's own pills back as they were (dFocus.peek.dimsWas).
   THE PEEK'S PILLS, ONLY ZOOMED IN (Joey 2026-10-27, after his S23 showed the three on a drawer smaller than they were:
   "maybe only make the pills show up in build when they zoom in on the drawer"): `pills` is 'all' (the viewer's own
   focus, its camera swung onto the drawer), 'fit' (Build's Peek inside: while they cover at most PEEK_PILL_COVER of the
   open drawer on the screen, updateDrawerDims) or 'none' (the Colors card). At Build's own framing on a desktop they
   cover 10 % of it, on a phone 37 %, so a phone zooms in first. Every entry sets it, the same drawer again included (Sol
   01a17d58: an entry that returned early kept the last one's) */
function enterDrawerFocus(carrier, { swing = true, peek = false, pills = 'all' } = {}) {
  if (dFocus.carrier === carrier) { dFocus.pills = pills; invalidateFrame(); return; }
  exitDrawerFocus(true); // switching drawers: drop the old lines, keep the saved pose
  const it = drawerInterior(carrier);
  if (!it) { if (dFocus.peek) endPeekFocus(); return; }
  const held = dFocus.peek, wasOn = dims.on; dFocus.peek = null;   // so the setDims below is not read as the ruler taking the pills
  dFocus.carrier = carrier;
  dFocus.pills = pills; dFocus.pillsFit = false;
  // the drawer's own box in its group's frame (drawers are unrotated), for the screen size the pills are weighed against
  dFocus.box = new THREE.Box3().setFromObject(carrier.group).translate(carrier.group.position.clone().negate());
  if (swing && !dFocus.saved) dFocus.saved = { pos: camera.position.clone(), target: controls.target.clone() };
  setDims(false); // the drawer owns the stage — overall dims come back on exit
  if (peek) dFocus.peek = held || { dimsWas: wasOn };   // a hop from one peeked drawer to the next keeps the first one's
  syncPeekClass();
  const mmIn = (mm, axis) => `<b>${axis}</b> ${mm.toFixed(0)} mm<small>${(mm / 25.4).toFixed(1)} in</small>`;
  $('dim-w').innerHTML = mmIn(it.w, 'W');
  $('dim-l').innerHTML = mmIn(it.d, 'L');
  $('dim-h').innerHTML = mmIn(it.h, 'H');
  // interior lines live INSIDE the drawer group, so they ride the slide;
  // spread across the cavity so the three pills never crowd each other:
  // W across the floor near the front, L along the floor near the left wall,
  // H up the back wall right of center
  const t = 6, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const segs = [];
  const line = (a, c2, tickDir) => {
    segs.push(a, c2);
    for (const end of [a, c2]) segs.push(end.clone().addScaledVector(tickDir, -t), end.clone().addScaledVector(tickDir, t));
    return { a, c: c2 };
  };
  const yF = it.yF + 1; // floor lines float 1 mm above the floor (no z-fighting)
  dFocus.lines = {
    'dim-w': line(V(it.xL, yF, it.zB + it.d * 0.68), V(it.xR, yF, it.zB + it.d * 0.68), V(0, 0, 1)),
    'dim-l': line(V(it.xL + it.w * 0.24, yF, it.zB), V(it.xL + it.w * 0.24, yF, it.zF), V(1, 0, 0)),
    'dim-h': line(V(it.xL + it.w * 0.76, it.yF, it.zB + 1), V(it.xL + it.w * 0.76, it.yT, it.zB + 1), V(1, 0, 0)),
  };
  const geo = new THREE.BufferGeometry().setFromPoints(segs);
  dFocus.group = new THREE.Group();
  dFocus.group.visible = pills === 'all';   // a peek's lines wait for their pills (updateDrawerDims), so none flash in the Colors card
  dFocus.group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: STAGE_THEMES[stageTheme].dim, transparent: true, opacity: 0.9 })));
  carrier.group.add(dFocus.group);
  if (!swing) return;
  // camera: frame the drawer's OPEN position from front-above (≈50° down) on
  // whichever side the camera is already on — floor + back wall both visible
  const openPos = basePos(carrier, false); openPos.z += drawerStop();
  const target = new THREE.Vector3(openPos.x + (it.xL + it.xR) / 2, openPos.y + (it.yF + it.yT) / 2, openPos.z + (it.zB + it.zF) / 2);
  const s = Math.max(it.w, it.d);
  const side = Math.sign(camera.position.x - target.x) || 1;
  const pos = target.clone().add(new THREE.Vector3(side * s * 0.45, s * 1.5, s * 1.15));
  const my = ++camTweenToken; // cancels tour tweens; paging cancels this one
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  // settle the fov too — cancelling a cover→step tween mid-flight would
  // otherwise strand the cover's telephoto 9 on the drawer close-up
  const fov0 = camera.fov, fov1 = curCamPreset?.fov || 40;
  tween({ duration: 750, onUpdate: k => {
    if (my !== camTweenToken) return;
    camera.position.lerpVectors(p0, pos, k);
    controls.target.lerpVectors(t0, target, k);
    if (fov0 !== fov1) { camera.fov = fov0 + (fov1 - fov0) * k; camera.updateProjectionMatrix(); }
  } });
}
function exitDrawerFocus(keepPose = false) {
  if (dFocus.group) {
    dFocus.group.parent?.remove(dFocus.group);
    dFocus.group.traverse(o => o.geometry?.dispose());
    dFocus.group = null;
  }
  dFocus.lines = null;
  const was = dFocus.carrier;
  dFocus.carrier = null;
  syncPeekClass();
  if (!was) return;
  for (const id of ['dim-w', 'dim-h', 'dim-l']) $(id).classList.add('hidden');
  if (keepPose) return; // hopping straight to another drawer — no restore yet
  if (dFocus.saved) { // glide back to wherever the user was before the zoom
    const { pos, target } = dFocus.saved;
    dFocus.saved = null;
    const my = ++camTweenToken;
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    tween({ duration: 650, onUpdate: k => {
      if (my !== camTweenToken) return;
      camera.position.lerpVectors(p0, pos, k);
      controls.target.lerpVectors(t0, target, k);
    } });
  }
  if (dFocus.peek) { endPeekFocus(); return; }   // the planner's peek: the build's pills come back as they were
  // overall build dims return (only the final assembly step shows them)
  setDims(!PAGES[cur]?.cover && !PAGES[cur]?.outro && cur - 1 === manifest.steps.length - 1);
}
function endPeekFocus() { const on = dFocus.peek.dimsWas; dFocus.peek = null; syncPeekClass(); setDims(on); }
/* the planner shell shows the W / L / H pills only while its ruler is on (app.css: html[data-ws]:not(.ws-measure) .dim-label);
   a peeked drawer's inside sizes are shown with the ruler off too, so the page says when a peek holds them (live
   2026-10-21: with the ruler off, its default, the opened drawer showed no pills at all) */
function syncPeekClass() { document.documentElement.classList.toggle('ws-drawer-dims', !!(dFocus.peek && dFocus.carrier)); }
/* do the peek's pills fit the open drawer: their area (a hidden pill at a typical 72 x 34) against the drawer's box on the
   screen. Shown up to PEEK_PILL_COVER, hidden again only past 1.2 times it, so a zoom resting on the line does not flicker */
const PEEK_PILL_COVER = 0.2;
const _peekV = new THREE.Vector3();
function peekPillsFit(r, rows) {
  if (dFocus.pills === 'none') return false;
  const b = dFocus.box, p = dFocus.carrier.group.position;
  _peekV.copy(camera.position).sub(p);
  if (b.containsPoint(_peekV)) return (dFocus.pillsFit = true);   // the camera inside the drawer's box: as zoomed in as it gets
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    _peekV.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).add(p).project(camera);
    if (_peekV.z > 1) return (dFocus.pillsFit = false);   // a corner behind the camera (or past the far plane): its box on the screen cannot be read, so none (Sol 01a17d58)
    x0 = Math.min(x0, _peekV.x); x1 = Math.max(x1, _peekV.x); y0 = Math.min(y0, _peekV.y); y1 = Math.max(y1, _peekV.y);
  }
  // only the part on the screen counts: zoomed in on the build with the drawer off its edge is not zoomed in on the drawer
  const c = (v) => Math.min(1, Math.max(-1, v));
  const area = (c(x1) - c(x0)) * r.width / 2 * (c(y1) - c(y0)) * r.height / 2;
  const pills = rows.reduce((s, q) => s + (q.measured ? q.w * q.h : 72 * 34), 0);
  return (dFocus.pillsFit = pills <= PEEK_PILL_COVER * (dFocus.pillsFit ? 1.2 : 1) * area);
}
function updateDrawerDims() { // render-loop: pills track their lines while the drawer slides / camera tweens
  if (!dFocus.lines || !dFocus.carrier) return;
  const r = canvas.getBoundingClientRect();
  /* each pill (centred on its point by translate(-50%, -50%)) stays inside the part of the canvas the workspace's panels
     leave clear (safeArea), 8 px in, and off the pills already placed (2026-10-21: an opened drawer comes toward the
     camera, and its W pill sat half under the Build dock) */
  // every read first (the projections, the pills' sizes), then every write: this runs each frame of a glide
  const rows = Object.entries(dFocus.lines).map(([id, seg]) => {
    const el = $(id);
    const mid = seg.a.clone().add(seg.c).multiplyScalar(0.5).add(dFocus.carrier.group.position).project(camera);
    return { el, mid, w: el.offsetWidth || 120, h: el.offsetHeight || 40, measured: el.offsetWidth > 0 };   // 0 while hidden: larger than any pill (about 70-100 x 34), so one shown on the last frame of a glide cannot overlap (Terra 01a15f9c)
  });
  // the planner's pills only zoomed in (enterDrawerFocus `pills`): none from the Colors card, none while too big for the drawer
  /* the lines go with their pills (Joey 2026-10-27: after a peek in Build with the ruler on, the Colors card's Open the drawer
     showed "lines inside that i know were from the represented measurements" - the card opens a drawer with no pills, and
     the three lines were drawn regardless): no pill shown, no line */
  const linesOn = (on) => { if (dFocus.group && dFocus.group.visible !== on) { dFocus.group.visible = on; invalidateFrame(); } };
  if (dFocus.pills !== 'all' && !peekPillsFit(r, rows)) { for (const q of rows) q.el.classList.add('hidden'); dFocus.remeasure = 0; linesOn(false); return; }
  for (const q of rows) if (q.mid.z > 1) q.el.classList.add('hidden');
  const shown = rows.filter((q) => q.mid.z <= 1);
  linesOn(shown.length > 0);
  const at = placePills(shown.map((q) => ({ x: (q.mid.x + 1) / 2 * r.width, y: (1 - q.mid.y) / 2 * r.height, w: q.w, h: q.h })),
    { width: r.width, height: r.height }, safeArea || { left: 0, right: 0, top: 0, bottom: 0 });
  shown.forEach((q, i) => { q.el.style.left = at[i].x + 'px'; q.el.style.top = at[i].y + 'px'; q.el.classList.remove('hidden'); });
  // a pill shown this frame was placed at a guessed size: one more frame (three at most, so a pill the page keeps hidden
  // cannot hold the idle gate open) places it at its real size (Terra 01a15f9c: the guess could stay on the last frame)
  if (shown.some((q) => !q.measured)) { if ((dFocus.remeasure = (dFocus.remeasure || 0) + 1) <= 3) invalidateFrame(); } else dFocus.remeasure = 0;
}
/* WHERE THE DRAWER FOCUS'S PILLS GO (2026-10-21): each pill, w x h and centred on its point (translate(-50%, -50%)),
   clamped into the canvas less the workspace panels' bands (safeArea), 8 px in - an opened drawer comes toward the camera
   and its W pill sat half under the Build dock - then, when it would overlap a pill already placed, moved to the nearest
   height, above or below, that overlaps none of them (Terra 01a15f9c: moving off one pill could land on an earlier one).
   items: [{ x, y, w, h }] in placing order; box: { width, height }; sa: { left, right, top, bottom }. Returns [{ x, y }].
   Pure, so test/drawer-pills.test.mjs lifts it. */
function placePills(items, box, sa) {
  const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));
  const placed = [];
  return items.map(({ x: px, y: py, w, h }) => {
    const lo = sa.top + h / 2 + 8, hi = box.height - sa.bottom - h / 2 - 8;
    const xlo = sa.left + w / 2 + 8, xhi = box.width - sa.right - w / 2 - 8;
    let x = clamp(px, xlo, xhi);
    const hitsAt = (x, y) => placed.some((p) => Math.abs(p.x - x) < (w + p.w) / 2 + 6 && Math.abs(p.y - y) < (h + p.h) / 2 + 6);
    const hits = (y) => hitsAt(x, y);
    let y = clamp(py, lo, hi);
    if (hits(y)) {
      const step = Math.max(h, ...placed.map((p) => p.h)) + 6;
      const tries = [];
      for (let k = 1; k <= 2 * placed.length + 1; k++) tries.push(y - k * step, y + k * step);
      const free = tries.find((t) => t >= lo && t <= hi && !hits(t));
      if (free !== undefined) y = free;
      else {
        // no free height - a short clear band (a phone over the part card, Joey's S23 2026-10-27: the three pills piled on
        // the drawer they measure) - so beside them, at this height, nearest first: just clear of each placed pill's either
        // side, the edges themselves, so a gap that fits is found whatever the widths (Sol 01a17d42: fixed steps missed one)
        const xs = placed.flatMap((p) => [p.x + (w + p.w) / 2 + 6, p.x - (w + p.w) / 2 - 6]).sort((a, c) => Math.abs(a - x) - Math.abs(c - x));
        const fx = xs.find((t) => t >= xlo && t <= xhi && !hitsAt(t, y));
        if (fx !== undefined) x = fx;
      }
    }
    placed.push({ x, y, w, h });
    return { x, y };
  });
}

// ---------- faceplate focus: isolate + frame the plate ----------
// Selecting a FACEPLATE fades everything else away COMPLETELY — every other
// part fades to nothing (then hides, so the user can orbit clear around the
// plate and read its back side), the table/grid/wall/surface fade out, the
// overall W/H/L dims hide — and the camera frames the plate near straight-on,
// fit to its real bbox at the current aspect (so a 1W-1H fills the view
// exactly like a 4W-2H). The plate's DRESSING is treated as part of the plate
// and stays solid + tappable in isolation: the bolt-on handle (Essential) or
// the accent / label / back cover (EdgeLabel) — swap styles / recolor each
// piece without leaving. The old 40 mm rider peek is skipped for faceplates;
// the identify card's "Open the drawer" button is the explicit hand-off into
// the drawer-body focus (deep pull + interior dims). Deselect restores
// materials, the room, the dims and the camera pose the user started from.
const FP_FADE = 0; // the rest vanishes completely — orbit all the way around the plate, back side included
const FP_COMPANIONS = new Set(['Handle', 'Accent', 'Label', 'BackCover']);
const fpFocus = { id: null, mates: new Set(), saved: null, mats: new Map() }; // mates = the plate's dressing (stays solid); mats: instId -> fade-clone mats
// a companion shares the plate's carrier (generated builds: both ride the
// drawer) or rides the plate itself (the static test kit)
const fpCompanions = inst => [...instances.values()].filter(x =>
  x !== inst && FP_COMPANIONS.has(typeByNode[x.cfg.node]) &&
  ((inst.cfg.rides && x.cfg.rides === inst.cfg.rides) || x.cfg.rides === inst.cfg.id));
// the room fades via a render-loop lerp, NOT tween() — killTweens() on a page
// snap would strand a half-faded table otherwise (part materials don't need
// this: every killTweens caller restores shared materials itself)
const fpEnv = { k: 1, target: 1, meshes: [table, grid, wall, surface] };
function updateFpEnv() {
  if (fpEnv.k === fpEnv.target) return;
  fpEnv.k += Math.sign(fpEnv.target - fpEnv.k) * Math.min(0.05, Math.abs(fpEnv.target - fpEnv.k));
  for (const m of fpEnv.meshes) {
    const t = fpEnv.k < 1; // flipping `transparent` re-bakes the program — needsUpdate or it keeps rendering opaque
    if (m.material.transparent !== t) { m.material.transparent = t; m.material.needsUpdate = true; }
    m.material.opacity = fpEnv.k;
  }
}
function fadeOutInstance(inst) {
  if (fpFocus.mats.has(inst.cfg.id)) return;
  const mats = [];
  inst.group.traverse(o => {
    if (!o.isMesh) return;
    const m = cloneMaterial(materialFor(inst, false, o.userData.zone));
    m.userData.rest = m.opacity;
    m.transparent = true;
    m.userData.fpFade = true; // exit only reclaims meshes that still hold OUR clone
    o.material = m;
    mats.push(m);
  });
  fpFocus.mats.set(inst.cfg.id, mats);
  tween({
    duration: DUR.fade,
    onUpdate: k => mats.forEach(m => { const r = restOf(m); m.opacity = r - (r - FP_FADE) * k; }),
    // fully faded → stop drawing it (an invisible part must not catch taps or
    // occlude anything; skipped if the focus already ended / hopped away)
    onDone: () => { if (fpFocus.id && fpFocus.mats.has(inst.cfg.id)) inst.group.visible = false; },
  });
}
function unfadeInstance(inst) {
  const mats = fpFocus.mats.get(inst.cfg.id);
  if (!mats) return;
  fpFocus.mats.delete(inst.cfg.id);
  inst.group.visible = true; // only instances that were visible at focus time ever get faded
  tween({
    duration: DUR.fade,
    onUpdate: k => mats.forEach(m => { const r = restOf(m); m.opacity = FP_FADE + (r - FP_FADE) * k; }),
    // only reclaim meshes that still hold OUR clone — a step phase, applyState
    // or a handle-style swap may have replaced materials while we faded back
    onDone: () => inst.group.traverse(o => { if (o.isMesh && o.material.userData?.fpFade) o.material = materialFor(inst, false, o.userData.zone); }),
  });
}
function enterFaceplateFocus(inst, seated) {
  if (fpFocus.id === inst.cfg.id) return;
  // the plate's dressing stays solid with it (handle / accent / label / cover)
  const mates = new Set(fpCompanions(inst).filter(x => !x.styleHidden).map(x => x.cfg.id));
  // remember where the user was BEFORE any focus — the drawer focus may already
  // hold that pose (faceplate tapped while a drawer was zoomed)
  if (!fpFocus.saved) {
    fpFocus.saved = dFocus.saved || { pos: camera.position.clone(), target: controls.target.clone() };
    dFocus.saved = null;
  }
  if (!fpFocus.id) { // first entry: fade the rest of the build + the room
    for (const other of instances.values()) if (other !== inst && !mates.has(other.cfg.id) && other.group.visible) fadeOutInstance(other);
    fpEnv.target = 0;
    setDims(false); // the plate owns the stage — overall dims come back on exit
  } else {           // hopping plate → plate (programmatic only — hidden plates can't be tapped): swap the fades
    const prev = instances.get(fpFocus.id);
    if (prev) fadeOutInstance(prev);
    for (const id of fpFocus.mates) if (!mates.has(id) && id !== inst.cfg.id && instances.has(id)) fadeOutInstance(instances.get(id));
    fpFocus.mats.delete(inst.cfg.id); // the new plate is already solid — the selection highlight replaced its fade clone
    inst.group.visible = true;        // (its own earlier fade-out may have hidden it)
    for (const id of mates) if (instances.has(id)) unfadeInstance(instances.get(id));
  }
  fpFocus.id = inst.cfg.id;
  fpFocus.mates = mates;
  // frame the plate where it will REST: a seated drawer that was open is
  // sliding shut right now, so aim at the seat, not the in-flight position;
  // unseated (exploded page / staged bench) plates frame where they float
  const box = new THREE.Box3().setFromObject(inst.group);
  if (seated) box.translate(basePos(inst, inst.staged).sub(inst.group.position));
  const c = box.getCenter(new THREE.Vector3());
  const R = box.getSize(new THREE.Vector3()).length() / 2 * 1.4; // breathing room at any plate size
  const vFov = THREE.MathUtils.degToRad(curCamPreset?.fov || 40);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (camera.aspect || 1.6));
  const dist = Math.max(R / Math.sin(vFov / 2), R / Math.sin(hFov / 2));
  const side = Math.sign(camera.position.x - c.x) || 1; // approach from the side the camera is already on
  const dir = new THREE.Vector3(side * 0.2, 0.16, 1).normalize(); // near straight-on, a hint of 3/4 for depth
  // aim a touch low so the plate rides the upper half of the frame, clear of
  // the identify card (bottom-center) — a fixed fraction of the VIEW height,
  // so 1W-1H and 4W-2H sit at the same spot on screen
  c.y -= dist * Math.tan(vFov / 2) * 0.15;
  const pos = c.clone().addScaledVector(dir, dist);
  const my = ++camTweenToken; // cancels tour tweens; paging cancels this one
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  // settle the fov the fit math assumed — cancelling a cover→step tween
  // mid-flight (skip-to-end, then tap a plate) would strand the telephoto 9
  const fov0 = camera.fov, fov1 = curCamPreset?.fov || 40;
  tween({ duration: 750, onUpdate: k => {
    if (my !== camTweenToken) return;
    camera.position.lerpVectors(p0, pos, k);
    controls.target.lerpVectors(t0, c, k);
    if (fov0 !== fov1) { camera.fov = fov0 + (fov1 - fov0) * k; camera.updateProjectionMatrix(); }
  } });
}
function exitFaceplateFocus() {
  if (!fpFocus.id) return;
  fpFocus.id = null;
  fpFocus.mates = new Set();
  for (const id of [...fpFocus.mats.keys()]) {
    const other = instances.get(id);
    if (other) unfadeInstance(other); else fpFocus.mats.delete(id);
  }
  fpEnv.target = 1;
  // a faceplate-style swap inside the isolation may have suppressed/restored
  // the plate's dressing (handles/accent/label/cover) — those pieces were never
  // part of the fade set, so give them the current page state's visibility
  for (const other of instances.values())
    if (FP_COMPANIONS.has(typeByNode[other.cfg.node])) other.group.visible = pageVisibility(other);
  if (fpFocus.saved) { // glide back to wherever the user was before the zoom
    const { pos, target } = fpFocus.saved;
    fpFocus.saved = null;
    const my = ++camTweenToken;
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    tween({ duration: 650, onUpdate: k => {
      if (my !== camTweenToken) return;
      camera.position.lerpVectors(p0, pos, k);
      controls.target.lerpVectors(t0, target, k);
    } });
  }
  // overall build dims return (only the final assembly step shows them)
  setDims(!PAGES[cur]?.cover && !PAGES[cur]?.outro && cur - 1 === manifest.steps.length - 1);
}
// ---------- filament colors ----------
// The catalog moved to `filament-db.js` on 2026-09-05; values unchanged, and it is
// imported at the top of this file with the other modules. Edit it THERE. See that
// file for the measured shape, and for why it is an ES module rather than JSON.

// ---------- filament presets ----------
// One click sets a filament per part TYPE. Every colour is pulled from
// FILAMENT_DB BY LABEL via _db(), so a preset can no longer drift from the
// catalog — the 2026-08-07 audit found every bare-named entry ('Black',
// 'Dark Grey', 'Prusa Orange PETG', 'Holo Blue'…) silently failing the
// picker's active-ring match, which keys on exact labels. Unknown label =
// loud console warning + a grey stand-in, never a boot failure.
function _db(label) {
  for (const b of FILAMENT_DB) {
    const f = b.colors.find(c => c.label === label);
    if (f) return { name: f.label, hex: f.hex, url: f.url };
  }
  console.warn(`[presets] no catalog colour labelled "${label}"`);
  return { name: label, hex: '#888a90', url: FILAMENT_DB[0].url };
}
/* FEET ARE TPU (Joey, 2026-10-21: "when selecting the feet, i feel like we should only list TPU filaments as an option ...
   default for feet should always be TPU black"). The printed foot is the flexible part (the parts catalogue: "Printed in
   TPU, or bought as adhesive rubber feet"), so whatever a palette says for 'Foot' - a preset, a look, a saved, linked or
   uploaded palette, a reset - it wears a TPU filament, and PolyFlex TPU95 Black when it names none or another material.
   A unit's own Foot pick that is not TPU is dropped. Up here, before PRESETS and the saved palette's load, which use it. */
const FEET_TPU = 'Polymaker PolyFlex TPU95 Black';
const TPU_LABELS = new Set(FILAMENT_DB.filter((b) => /TPU/.test(b.line)).flatMap((b) => b.colors.map((c) => c.label)));
/* A FILAMENT'S MATERIAL, for the final scene's spool tags (Joey 2026-10-27: "a way to identify if they are pla, petg, tpu ...
   at a glance they look identical"; 2026-10-28: "tiny text with brand name? or maybe text defining if it's silk, high temp,
   carbon fiber, etc"): a catalogue label's material, read as colors/materials.js colorMaterial reads it (a line's one
   material; where a line sells two, the one the colour's own name carries), here so main.js imports nothing new; its
   brand and its line (the ™ and the material words off: "Polymaker", "Panchroma"), its colour's own name, and the properties its
   line and name carry (FILAMENT_PROPS). A name the catalogue lacks is read by its own words, with no brand */
const MATERIAL_WORDS = ['PLA', 'PETG', 'ABS', 'TPU'];
const wordsOf = (s) => String(s || '').toUpperCase().split(/[\s/]+/);
const FILAMENT_PROPS = [[/silk/i, 'SILK'], [/matte/i, 'MATTE'], [/translucent|transparent|\bclear\b/i, 'TRANSLUCENT'], [/carbon|\bCF\b/i, 'CARBON FIBER'], [/\bHT\b|high[- ]?temp/i, 'HIGH TEMP'], [/high[- ]?speed|\bHS\b|\bHF\b/i, 'HIGH SPEED'], [/glow/i, 'GLOW'], [/marble/i, 'MARBLE'], [/wood/i, 'WOOD'], [/sparkle|glitter|galaxy/i, 'SPARKLE'], [/dual|tri[- ]?colou?r|rainbow/i, 'MULTICOLOR'], [/TPU\s*(\d{2})A?\b/i, (m) => `${m[1]}A`]];   // "TPU95" and "TPU 95A" alike (Sol 01a1839e)
const propsOf = (text) => FILAMENT_PROPS.map(([re, say]) => { const m = String(text || '').match(re); return m ? (typeof say === 'function' ? say(m) : say) : null; }).filter(Boolean);
// a line's own name, the ™ and the material words off ("Panchroma™ Silk PLA" -> "Panchroma"; "PETG" -> ""); the tag prints
// "BRAND · LINE" (Astra 2026-10-28: "for two black PLAs, the product line becomes more important")
const lineName = (b) => String(b.line).replace(/™/g, '').replace(/\b(PLA|PETG|ABS|TPU\d*|Silk|Translucent)\b/gi, '').replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
const LABEL_MATERIAL = new Map(FILAMENT_DB.flatMap((b) => {
  const ms = /TPU/.test(b.line) ? ['TPU'] : /\bABS\b/.test(b.line) ? ['ABS'] : ['PLA', 'PETG'].filter((m) => b.line.includes(m));
  return b.colors.map((c) => {
    const props = propsOf(`${b.line} ${c.name || ''}`);
    return [c.label, { material: ms.length <= 1 ? ms[0] || null : ms.find((m) => wordsOf(`${c.name || ''} ${c.label || ''}`).includes(m)) || null, silk: props.includes('SILK'), props, brand: b.brand, line: lineName(b) || null, colourName: String(c.name || '').replace(/\b(PLA|PETG|ABS (?:Pro|Max)|TPU\d*|PolyFlex|Silk|Translucent)\b/gi, '').replace(/\s+/g, ' ').trim() || c.name || null }];
  });
}));
const materialOfFilament = (name) => LABEL_MATERIAL.get(name) || { material: MATERIAL_WORDS.find((m) => wordsOf(name).includes(m)) || null, silk: /silk/i.test(name || ''), props: propsOf(name), brand: null, line: null, colourName: null };
/* is this filament TPU: a catalog TPU, or one of the visitor's own that says so (a TPU spool the catalog lacks is still TPU) */
const isTpu = (f) => !!f && (TPU_LABELS.has(f.name) || materialOf(f) === 'TPU');
/* the same for an entry: one of the visitor's own answers from its block (its material - none for "Other" - and SILK or
   SPARKLE from its finish, with no brand line), anything else by its name as before */
const materialOfEntry = (f) => {
  const c = customOf(f);
  if (!c) return materialOfFilament(f && f.name);
  return { material: c.material === 'Other' ? null : c.material, silk: c.sheen === 'silk', props: [c.sheen === 'silk' ? 'SILK' : null, c.flake ? 'SPARKLE' : null].filter(Boolean), brand: null, line: null, colourName: null };
};
function tpuFeet(colors) {
  if (!colors || typeof colors !== 'object') return colors;
  if (!isTpu(colors.Foot)) colors.Foot = { ..._db(FEET_TPU) };
  return colors;
}
function tpuFeetOver(over) {
  if (!over || typeof over !== 'object') return over;
  for (const u of Object.keys(over)) { const m = over[u]; if (m && m.Foot && !isTpu(m.Foot)) { delete m.Foot; if (!Object.keys(m).length) delete over[u]; } }
  return over;
}
// The Classic faceplate's four zones, as one reusable block — Joey's
// 2026-07-25 spec: black body, orange face + grip, silk-silver accent rod.
const CLASSIC_FACE = {
  Faceplate: _db('Elegoo PLA Black'),
  'Faceplate:FACE': _db('Printed Solid Mystery Orange'),
  'Faceplate:GRIP': _db('Printed Solid Mystery Orange'),
  'Faceplate:GRIP ACCENT': _db('Panchroma Silk Silver'),
};
// Every preset themes the WHOLE build (Joey 2026-07-13): faceplate zones
// ('Faceplate:GRIP' drives the EdgeLabel/Classic Pro printed-in grip,
// ':GRIP ACCENT' the Classic Pro rod) + the dressing (Accent/Label/BackCover)
// + Rail. L/U pairs (covers, footrails) share ONE color per preset — the
// two-tone look belongs to the instruction palette only (see applyPalette's
// alt-shade gate). NB Magnet/Screw/Latch entries are inert (colorLocked purchased
// hardware always renders its manifest colour) — kept for completeness.
// LABEL TEXT (the Colors plan's decision D2, Joey 2026-10-18): the text is printed, so every preset names its filament.
// It was the manifest's black #1a1a1a; each preset takes its own black, and Sandstone, which had none, gains Panchroma
// Black - the same look, and a shopping list that says what printing it needs.
const PRESETS = [
  // The Jerrari = the build Joey actually prints: Elegoo black shell,
  // Mystery Orange face/grip, silk-silver rod + handles, Burnt Titanium
  // accent, PETG-orange hardware (real since the Polymaker PETG line landed).
  { name: 'The Jerrari', swatches: ['#1c1d20', '#F56233', '#cdd2d9'], colors: {
    Case: _db('Elegoo PLA Black'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Elegoo PLA Black'), CoverU: _db('Elegoo PLA Black'),
    Bracket: _db('Elegoo PLA Black'), FootrailL: _db('Elegoo PLA Black'),
    FootrailU: _db('Elegoo PLA Black'), Foot: _db(FEET_TPU),
    Rail: _db('Elegoo PLA Black'),
    /* SHELF + EXTENDER COLOUR RULE (Joey 2026-08-30), applied to all four:
       - a case extender IS a case without the bottom, so it takes the CASE's
         filament - a stacked shelf must not read as two different products;
       - the LIP takes the case colour too, so it reads as part of the shell;
       - the DECK "matches the theme yet is higher contrast where the palette
         allows" - it is the surface you have to see things on. MEASURED as a
         luminance contrast ratio against that preset's own case colour, and
         chosen from colours the preset ALREADY uses, so it never leaves the
         theme: Jerrari 14.9:1, Stealth 12.5:1, Signal 8.7:1, Sandstone 5.5:1.
         Stealth previously sat at 1.64:1 (Dark Grey on black) - a deck you
         could not see. test/presets.test.mjs pins a 4.5:1 floor. */
    CaseExtender: _db('Elegoo PLA Black'),
    ShelfInsert: _db('Panchroma Cold White'), ShelfLip: _db('Elegoo PLA Black'),
    /* SIDE COVER COLOUR RULE (Joey 2026-10-09, decisions.md "Side covers"), applied to all four: the core takes the
       CASE colour and the 0.8 mm FACE the accent - read as the preset's faceplate FACE, which is exactly the rule's own
       example here (Elegoo black core, Mystery Orange face). test/presets.test.mjs pins it. */
    SideCover: _db('Elegoo PLA Black'), 'SideCover:FACE': _db('Printed Solid Mystery Orange'),
    ...CLASSIC_FACE, // black body / orange face + grip / silk-silver rod
    Accent: _db('ERYONE Burnt Titanium'), Label: _db('Panchroma Cold White'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Elegoo PLA Black'),
    Handle: _db('Panchroma Silk Silver'),
    QuickLock: _db('Polymaker PETG Orange'), MagnetClip: _db('Polymaker PETG Orange'), PushClick: _db('Polymaker PETG Orange'),
    Stopper: _db('Polymaker PETG Orange'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  { name: 'Stealth', swatches: ['#2b2b2e', '#4a4c51', '#6e7178'], colors: {
    Case: _db('Panchroma Black'), Drawer: _db('Panchroma Dark Grey'),
    CoverL: _db('Panchroma Black'), CoverU: _db('Panchroma Black'),
    Bracket: _db('Panchroma Black'), FootrailL: _db('Panchroma Black'),
    FootrailU: _db('Panchroma Black'), Foot: _db(FEET_TPU),
    Rail: _db('Panchroma Black'), CaseExtender: _db('Panchroma Black'),
    // Silk Silver, not Cold White: Joey wants Stealth to stay stealthy
    // (9.29:1 against its black case - Steel Grey would drop to 2.89:1)
    ShelfInsert: _db('Panchroma Silk Silver'), ShelfLip: _db('Panchroma Black'),
    SideCover: _db('Panchroma Black'), 'SideCover:FACE': _db('Panchroma Dark Grey'),
    // FACE is the Classic plate's front layer — every preset defines all four
    // zones so nothing silently inherits the body (see renderZoneChips)
    Faceplate: _db('Panchroma Steel Grey'), 'Faceplate:FACE': _db('Panchroma Dark Grey'),
    'Faceplate:GRIP': _db('Panchroma Dark Grey'), 'Faceplate:GRIP ACCENT': _db('Panchroma Silk Silver'),
    Accent: _db('Panchroma Black'), Label: _db('Panchroma Cold White'), 'Label:TEXT': _db('Panchroma Black'),
    BackCover: _db('Panchroma Black'),
    Handle: _db('Panchroma Silk Silver'),
    QuickLock: _db('Panchroma Dark Grey'), MagnetClip: _db('Panchroma Dark Grey'), PushClick: _db('Panchroma Dark Grey'),
    Stopper: _db('Panchroma Dark Grey'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  { name: 'Signal', swatches: ['#2b2b2e', '#d23a2e', '#00a5a5'], colors: {
    Case: _db('Panchroma Black'), Drawer: _db('Panchroma Red'),
    CoverL: _db('Panchroma Green'), CoverU: _db('Panchroma Green'),
    FootrailL: _db('Panchroma Blue'), FootrailU: _db('Panchroma Blue'),
    Foot: _db(FEET_TPU), Rail: _db('Panchroma Blue'),
    Bracket: _db('Panchroma Steel Grey'), CaseExtender: _db('Panchroma Black'),
    ShelfInsert: _db('Panchroma Yellow'), ShelfLip: _db('Panchroma Black'),
    SideCover: _db('Panchroma Black'), 'SideCover:FACE': _db('Panchroma Yellow'),
    Faceplate: _db('Panchroma Orange'), 'Faceplate:FACE': _db('Panchroma Yellow'),
    'Faceplate:GRIP': _db('Panchroma Yellow'), 'Faceplate:GRIP ACCENT': _db('Panchroma Polymaker Teal'),
    Accent: _db('Panchroma Aqua Blue'), Label: _db('Panchroma Cold White'), 'Label:TEXT': _db('Panchroma Black'),
    BackCover: _db('Panchroma Steel Grey'),
    Handle: _db('Panchroma Yellow'),
    QuickLock: _db('Panchroma Polymaker Teal'), MagnetClip: _db('Panchroma Brown'), PushClick: _db('Panchroma Brown'),
    Stopper: _db('Panchroma Magenta'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  { name: 'Sandstone', swatches: ['#7a5236', '#c8a97e', '#f1e7cf'], colors: {
    Case: _db('Panchroma Brown'), Drawer: _db('Panchroma Tan'),
    CoverL: _db('Panchroma Cream'), CoverU: _db('Panchroma Cream'),
    Bracket: _db('Panchroma Brown'), FootrailL: _db('Panchroma Brown'),
    FootrailU: _db('Panchroma Brown'), Foot: _db(FEET_TPU),
    Rail: _db('Panchroma Brown'), CaseExtender: _db('Panchroma Brown'),
    ShelfInsert: _db('Panchroma Cream'), ShelfLip: _db('Panchroma Brown'),
    SideCover: _db('Panchroma Brown'), 'SideCover:FACE': _db('Panchroma Brown'),
    Faceplate: _db('Panchroma Orange'), 'Faceplate:FACE': _db('Panchroma Brown'),
    'Faceplate:GRIP': _db('Panchroma Brown'), 'Faceplate:GRIP ACCENT': _db('Panchroma Steel Grey'),
    Accent: _db('Panchroma Tan'), Label: _db('Panchroma Cream'), 'Label:TEXT': _db('Panchroma Black'),
    BackCover: _db('Panchroma Brown'),
    Handle: _db('Panchroma Steel Grey'),
    QuickLock: _db('Panchroma Tan'), MagnetClip: _db('Panchroma Brown'), PushClick: _db('Panchroma Brown'),
    Stopper: _db('Panchroma Tan'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  /* THE PALETTE STUDY'S SEVEN (the Colors plan §2, 2026-10-17; landed with the gallery in step 3, 2026-10-18). Each is a
     real-world palette whose every colour sits within dE00 6 of a catalog filament, and each passes the preset rules above
     (the study: D:\Claude - Output\colors-presets-2026-10-17\palettes.html and results.json; the drafts: presets-draft.js).
     The names stay descriptive; the real-world basis of each is in the study, not in the UI. The label TEXT takes a dark
     filament the look already prints (decision D2: no spool bought for the text alone). Tool-chest red is NOT here: the plan
     admits it only once it is scored as a full palette, and that scoring has not been run.
     THE GRIP WEARS THE FACE COLOUR (Joey 2026-10-18, on the gallery's first cards: "i'm not a fan of the grip being a
     different color from the face"): the four presets above already did; the drafts' split grips were folded into the
     face colour here, and test/presets.test.mjs pins the rule. The GRIP ACCENT (the Classic Pro rod) may still differ.
     THE ACCENT DIFFERS FROM THE FACE (Joey 2026-10-18, on his phone with EdgeLabel faceplates: "I shouldn't have the
     accent color the same as the face for those"): the EdgeLabel family's accent part vanishes into a face of the same
     colour. The four presets above never matched them; four of the seven below did and take another colour the look
     already prints. Pinned by the presets test. */
  // Racing silver & teal: silver bodywork, black carbon, teal flashes
  { name: 'Racing silver & teal', swatches: ['#CDD2D9', '#1C1D20', '#00A5A5'], colors: {
    Case: _db('Panchroma Silk Silver'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Panchroma Silk Silver'), CoverU: _db('Panchroma Silk Silver'),
    Bracket: _db('Panchroma Silk Silver'), FootrailL: _db('Panchroma Silk Silver'),
    FootrailU: _db('Panchroma Silk Silver'), Foot: _db(FEET_TPU),
    Rail: _db('Panchroma Silk Silver'), CaseExtender: _db('Panchroma Silk Silver'),
    ShelfInsert: _db('Elegoo PLA Black'), ShelfLip: _db('Panchroma Silk Silver'),
    SideCover: _db('Panchroma Silk Silver'), 'SideCover:FACE': _db('Elegoo PLA Black'),
    Faceplate: _db('Elegoo PLA Black'), 'Faceplate:FACE': _db('Elegoo PLA Black'),
    'Faceplate:GRIP': _db('Elegoo PLA Black'), 'Faceplate:GRIP ACCENT': _db('Panchroma Silk Silver'),
    Accent: _db('Panchroma Polymaker Teal'), Label: _db('Panchroma Silk Silver'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Panchroma Silk Silver'),
    Handle: _db('Panchroma Silk Silver'),
    QuickLock: _db('Panchroma Polymaker Teal'), MagnetClip: _db('Panchroma Polymaker Teal'), PushClick: _db('Panchroma Polymaker Teal'),
    Stopper: _db('Panchroma Polymaker Teal'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  // Gray & sunlight yellow: a gray shell with a bright yellow face. Renamed from "Grey" for US spelling (Joey, 2026-12-09);
  // `event` keeps its analytics name, so its GoatCounter count stays one row (applyPreset)
  { name: 'Gray & sunlight yellow', event: 'grey-sunlight-yellow', swatches: ['#9A9DA3', '#F8E35A', '#2B2B2E'], colors: {
    Case: _db('Panchroma Grey'), Drawer: _db('Panchroma Grey'),
    CoverL: _db('Panchroma Grey'), CoverU: _db('Panchroma Grey'),
    Bracket: _db('Panchroma Grey'), FootrailL: _db('Panchroma Grey'),
    FootrailU: _db('Panchroma Grey'), Foot: _db(FEET_TPU),
    Rail: _db('Panchroma Grey'), CaseExtender: _db('Panchroma Grey'),
    ShelfInsert: _db('Panchroma Black'), ShelfLip: _db('Panchroma Grey'),
    SideCover: _db('Panchroma Grey'), 'SideCover:FACE': _db('Panchroma Lemon Yellow'),
    Faceplate: _db('Panchroma Grey'), 'Faceplate:FACE': _db('Panchroma Lemon Yellow'),
    'Faceplate:GRIP': _db('Panchroma Lemon Yellow'), 'Faceplate:GRIP ACCENT': _db('Panchroma Black'),
    Accent: _db('Panchroma Black'), Label: _db('Panchroma Cold White'), 'Label:TEXT': _db('Panchroma Black'),
    BackCover: _db('Panchroma Grey'),
    Handle: _db('Panchroma Black'),
    QuickLock: _db('Panchroma Lemon Yellow'), MagnetClip: _db('Panchroma Lemon Yellow'), PushClick: _db('Panchroma Lemon Yellow'),
    Stopper: _db('Panchroma Lemon Yellow'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  // Safety yellow & black: the caution colours, a flammables-cabinet yellow with black marks
  { name: 'Safety yellow & black', swatches: ['#F2C73B', '#1C1D20'], colors: {
    Case: _db('Polymaker PETG Yellow'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Polymaker PETG Yellow'), CoverU: _db('Polymaker PETG Yellow'),
    Bracket: _db('Polymaker PETG Yellow'), FootrailL: _db('Polymaker PETG Yellow'),
    FootrailU: _db('Polymaker PETG Yellow'), Foot: _db(FEET_TPU),
    Rail: _db('Polymaker PETG Yellow'), CaseExtender: _db('Polymaker PETG Yellow'),
    ShelfInsert: _db('Elegoo PLA Black'), ShelfLip: _db('Polymaker PETG Yellow'),
    SideCover: _db('Polymaker PETG Yellow'), 'SideCover:FACE': _db('Elegoo PLA Black'),
    Faceplate: _db('Elegoo PLA Black'), 'Faceplate:FACE': _db('Elegoo PLA Black'),
    'Faceplate:GRIP': _db('Elegoo PLA Black'), 'Faceplate:GRIP ACCENT': _db('Polymaker PETG Yellow'),
    Accent: _db('Polymaker PETG Yellow'), Label: _db('Polymaker PETG Yellow'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Polymaker PETG Yellow'),
    Handle: _db('Elegoo PLA Black'),
    QuickLock: _db('Elegoo PLA Black'), MagnetClip: _db('Elegoo PLA Black'), PushClick: _db('Elegoo PLA Black'),
    Stopper: _db('Elegoo PLA Black'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  // Printer black & red: black printed parts with red accents, the open-source printer look
  { name: 'Printer black & red', swatches: ['#1C1D20', '#EC2F26', '#EEF1F4'], colors: {
    Case: _db('Elegoo PLA Black'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Elegoo PLA Black'), CoverU: _db('Elegoo PLA Black'),
    Bracket: _db('Elegoo PLA Black'), FootrailL: _db('Elegoo PLA Black'),
    FootrailU: _db('Elegoo PLA Black'), Foot: _db(FEET_TPU),
    Rail: _db('Elegoo PLA Black'), CaseExtender: _db('Elegoo PLA Black'),
    ShelfInsert: _db('Panchroma Cold White'), ShelfLip: _db('Elegoo PLA Black'),
    SideCover: _db('Elegoo PLA Black'), 'SideCover:FACE': _db('Printed Solid PS Red'),
    Faceplate: _db('Elegoo PLA Black'), 'Faceplate:FACE': _db('Printed Solid PS Red'),
    'Faceplate:GRIP': _db('Printed Solid PS Red'), 'Faceplate:GRIP ACCENT': _db('Elegoo PLA Black'),
    Accent: _db('Elegoo PLA Black'), Label: _db('Panchroma Cold White'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Elegoo PLA Black'),
    Handle: _db('Elegoo PLA Black'),
    QuickLock: _db('Printed Solid PS Red'), MagnetClip: _db('Printed Solid PS Red'), PushClick: _db('Printed Solid PS Red'),
    Stopper: _db('Printed Solid PS Red'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  // Tri-stripe racing white: a white body with dark blue, light blue and red stripes
  { name: 'Tri-stripe racing white', swatches: ['#EEF1F4', '#23407F', '#5CC6E0'], colors: {
    Case: _db('Panchroma Cold White'), Drawer: _db('Panchroma Cold White'),
    CoverL: _db('Panchroma Cold White'), CoverU: _db('Panchroma Cold White'),
    Bracket: _db('Panchroma Cold White'), FootrailL: _db('Panchroma Cold White'),
    FootrailU: _db('Panchroma Cold White'), Foot: _db(FEET_TPU),
    Rail: _db('Panchroma Cold White'), CaseExtender: _db('Panchroma Cold White'),
    ShelfInsert: _db('Polymaker PETG Dark Blue'), ShelfLip: _db('Panchroma Cold White'),
    SideCover: _db('Panchroma Cold White'), 'SideCover:FACE': _db('Polymaker PETG Dark Blue'),
    Faceplate: _db('Panchroma Cold White'), 'Faceplate:FACE': _db('Polymaker PETG Dark Blue'),
    'Faceplate:GRIP': _db('Polymaker PETG Dark Blue'), 'Faceplate:GRIP ACCENT': _db('Printed Solid PS Red'),
    Accent: _db('Printed Solid PS Red'), Label: _db('Panchroma Cold White'), 'Label:TEXT': _db('Polymaker PETG Dark Blue'),
    BackCover: _db('Panchroma Cold White'),
    Handle: _db('Panchroma Aqua Blue'),
    QuickLock: _db('Polymaker PETG Dark Blue'), MagnetClip: _db('Polymaker PETG Dark Blue'), PushClick: _db('Polymaker PETG Dark Blue'),
    Stopper: _db('Polymaker PETG Dark Blue'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  // Black & gold: deep black with gold pinstripes and lettering
  { name: 'Black & gold', swatches: ['#1C1D20', '#C9A545'], colors: {
    Case: _db('Elegoo PLA Black'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Elegoo PLA Black'), CoverU: _db('Elegoo PLA Black'),
    Bracket: _db('Elegoo PLA Black'), FootrailL: _db('Elegoo PLA Black'),
    FootrailU: _db('Elegoo PLA Black'), Foot: _db(FEET_TPU),
    Rail: _db('Elegoo PLA Black'), CaseExtender: _db('Elegoo PLA Black'),
    ShelfInsert: _db('Panchroma Silk Brass'), ShelfLip: _db('Elegoo PLA Black'),
    SideCover: _db('Elegoo PLA Black'), 'SideCover:FACE': _db('Elegoo PLA Black'),
    Faceplate: _db('Elegoo PLA Black'), 'Faceplate:FACE': _db('Elegoo PLA Black'),
    'Faceplate:GRIP': _db('Elegoo PLA Black'), 'Faceplate:GRIP ACCENT': _db('Panchroma Silk Brass'),
    Accent: _db('Panchroma Silk Brass'), Label: _db('Panchroma Silk Brass'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Elegoo PLA Black'),
    Handle: _db('Panchroma Silk Brass'),
    QuickLock: _db('Elegoo PLA Black'), MagnetClip: _db('Elegoo PLA Black'), PushClick: _db('Elegoo PLA Black'),
    Stopper: _db('Elegoo PLA Black'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  // Flight-team navy & gold: a navy shell with yellow trim and white lettering
  { name: 'Flight-team navy & gold', swatches: ['#23407F', '#FDC230', '#EEF1F4'], colors: {
    Case: _db('Polymaker PETG Dark Blue'), Drawer: _db('Polymaker PETG Dark Blue'),
    CoverL: _db('Polymaker PETG Dark Blue'), CoverU: _db('Polymaker PETG Dark Blue'),
    Bracket: _db('Polymaker PETG Dark Blue'), FootrailL: _db('Polymaker PETG Dark Blue'),
    FootrailU: _db('Polymaker PETG Dark Blue'), Foot: _db(FEET_TPU),
    Rail: _db('Polymaker PETG Dark Blue'), CaseExtender: _db('Polymaker PETG Dark Blue'),
    ShelfInsert: _db('Panchroma Cold White'), ShelfLip: _db('Polymaker PETG Dark Blue'),
    SideCover: _db('Polymaker PETG Dark Blue'), 'SideCover:FACE': _db('Printed Solid Yellow Bird'),
    Faceplate: _db('Polymaker PETG Dark Blue'), 'Faceplate:FACE': _db('Printed Solid Yellow Bird'),
    'Faceplate:GRIP': _db('Printed Solid Yellow Bird'), 'Faceplate:GRIP ACCENT': _db('Panchroma Cold White'),
    Accent: _db('Polymaker PETG Dark Blue'), Label: _db('Panchroma Cold White'), 'Label:TEXT': _db('Polymaker PETG Dark Blue'),   // navy on the yellow face: white faded into it (Terra 01a15087)
    BackCover: _db('Polymaker PETG Dark Blue'),
    Handle: _db('Polymaker PETG Dark Blue'),
    QuickLock: _db('Printed Solid Yellow Bird'), MagnetClip: _db('Printed Solid Yellow Bird'), PushClick: _db('Printed Solid Yellow Bird'),
    Stopper: _db('Printed Solid Yellow Bird'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  /* JOEY'S NEON COMBO, the 2026-10-19 version (replacing the 10-18 one drawn from his 3D Printopia photo, which put the
     neon on the shell): "the body is black like The Jerrari, but the face(s) are silk black, the faceplate body is neon
     yellow, and the side covers are silk black. handles are pla black". So: the shell as The Jerrari's (Elegoo PLA
     Black); faces and grips Panchroma Silk Black; the faceplate BODY, the accents, the deck and the hardware in Jessie
     Neon Yellow; handles plain black. */
  { name: 'Neon yellow & black', swatches: ['#1c1d20', '#E4E202', '#3a3b40'], colors: {
    Case: _db('Elegoo PLA Black'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Elegoo PLA Black'), CoverU: _db('Elegoo PLA Black'),
    Bracket: _db('Elegoo PLA Black'), FootrailL: _db('Elegoo PLA Black'),
    FootrailU: _db('Elegoo PLA Black'), Foot: _db(FEET_TPU),
    Rail: _db('Elegoo PLA Black'), CaseExtender: _db('Elegoo PLA Black'),
    // the deck in the neon (12.7:1 against the black case), the lip the case colour, as the shelf rule says
    ShelfInsert: _db('Printed Solid Neon Yellow'), ShelfLip: _db('Elegoo PLA Black'),
    // the side cover rule gives what Joey asked for by itself: black core, silk-black face
    SideCover: _db('Elegoo PLA Black'), 'SideCover:FACE': _db('Panchroma Silk Black'),
    Faceplate: _db('Printed Solid Neon Yellow'), 'Faceplate:FACE': _db('Panchroma Silk Black'),
    'Faceplate:GRIP': _db('Panchroma Silk Black'), 'Faceplate:GRIP ACCENT': _db('Printed Solid Neon Yellow'),
    Accent: _db('Printed Solid Neon Yellow'), Label: _db('Printed Solid Neon Yellow'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Elegoo PLA Black'),
    Handle: _db('Elegoo PLA Black'),
    QuickLock: _db('Printed Solid Neon Yellow'), MagnetClip: _db('Printed Solid Neon Yellow'), PushClick: _db('Printed Solid Neon Yellow'),
    Stopper: _db('Printed Solid Neon Yellow'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  /* THE CHEVRON STRIP-MIX LOOKS (2026-11-23, Joey: "can we make these presets that have this multi color mode toggled
     on?"). Each carries strip colours 2..5 (`Faceplate:FACE/2`..`/5`, js/chevron-mix.js), so a build with Chevron
     faceplates or doors wears the mix the moment the look is applied; on any other faceplate the extra strip colours are
     not drawn and not counted. A black shell and backer with black strips among the colours, as the hero renders'
     Chevron fronts (category_art.py: black body, coloured strips, a Deco handle). */
  // Coffee station: Joey's coffee station, each strip a Prusament rPLA, on black; the handle black, as the renders'
  { name: 'Coffee station', swatches: ['#1c1d20', '#674B41', '#B37B46', '#CCC9BF', '#5E493F'], colors: {
    Case: _db('Elegoo PLA Black'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Elegoo PLA Black'), CoverU: _db('Elegoo PLA Black'),
    Bracket: _db('Elegoo PLA Black'), FootrailL: _db('Elegoo PLA Black'),
    FootrailU: _db('Elegoo PLA Black'), Foot: _db(FEET_TPU),
    Rail: _db('Elegoo PLA Black'), CaseExtender: _db('Elegoo PLA Black'),
    // the deck in Risotto, a strip colour (10.2:1 against the black case)
    ShelfInsert: _db('Prusament rPLA Risotto'), ShelfLip: _db('Elegoo PLA Black'),
    SideCover: _db('Elegoo PLA Black'), 'SideCover:FACE': _db('Prusament rPLA Algae'),
    Faceplate: _db('Elegoo PLA Black'), 'Faceplate:FACE': _db('Prusament rPLA Algae'),
    'Faceplate:FACE/2': _db('Prusament rPLA Corn'), 'Faceplate:FACE/3': _db('Prusament rPLA Risotto'),
    'Faceplate:FACE/4': _db('Prusament rPLA Wine'), 'Faceplate:FACE/5': _db('Elegoo PLA Black'),
    'Faceplate:GRIP': _db('Prusament rPLA Algae'), 'Faceplate:GRIP ACCENT': _db('Prusament rPLA Corn'),
    Accent: _db('Prusament rPLA Corn'), Label: _db('Prusament rPLA Risotto'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Elegoo PLA Black'),
    Handle: _db('Elegoo PLA Black'),
    QuickLock: _db('Prusament rPLA Corn'), MagnetClip: _db('Prusament rPLA Corn'), PushClick: _db('Prusament rPLA Corn'),
    Stopper: _db('Prusament rPLA Corn'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
  // Teal & orange: Joey's teal / orange / cream / grey Chevron photo as named filaments (the renders' "retro" palette,
  // nearest by CIEDE2000: colors.js STRIP_PALETTES); its brown handle in Prusament rPLA Wine (7.8 from #6B5B4A)
  { name: 'Teal & orange', swatches: ['#1c1d20', '#00a5a5', '#ff8a40', '#ddc9a3', '#cdd2d9'], colors: {
    Case: _db('Elegoo PLA Black'), Drawer: _db('Elegoo PLA Black'),
    CoverL: _db('Elegoo PLA Black'), CoverU: _db('Elegoo PLA Black'),
    Bracket: _db('Elegoo PLA Black'), FootrailL: _db('Elegoo PLA Black'),
    FootrailU: _db('Elegoo PLA Black'), Foot: _db(FEET_TPU),
    Rail: _db('Elegoo PLA Black'), CaseExtender: _db('Elegoo PLA Black'),
    // the deck in Beige, a strip colour (10.4:1 against the black case)
    ShelfInsert: _db('Panchroma Beige'), ShelfLip: _db('Elegoo PLA Black'),
    SideCover: _db('Elegoo PLA Black'), 'SideCover:FACE': _db('Panchroma Polymaker Teal'),
    Faceplate: _db('Elegoo PLA Black'), 'Faceplate:FACE': _db('Panchroma Polymaker Teal'),
    'Faceplate:FACE/2': _db('Panchroma Orange'), 'Faceplate:FACE/3': _db('Panchroma Beige'),
    'Faceplate:FACE/4': _db('Panchroma Silk Silver'), 'Faceplate:FACE/5': _db('Elegoo PLA Black'),   // strip 4 silk (Joey, 2026-11-23: "lets make the strip 4 Panchroma Silk silver")
    'Faceplate:GRIP': _db('Panchroma Polymaker Teal'), 'Faceplate:GRIP ACCENT': _db('Panchroma Orange'),
    Accent: _db('Panchroma Orange'), Label: _db('Panchroma Beige'), 'Label:TEXT': _db('Elegoo PLA Black'),
    BackCover: _db('Elegoo PLA Black'),
    Handle: _db('Prusament rPLA Wine'),
    QuickLock: _db('Panchroma Orange'), MagnetClip: _db('Panchroma Orange'), PushClick: _db('Panchroma Orange'),
    Stopper: _db('Panchroma Orange'),
    Magnet: _db('Panchroma Silk Silver'), Screw: _db('Panchroma Silk Silver'), Latch: _db('Panchroma Silk Silver'),
  } },
];

// official kits get their own palette slot (keyed by kit id) so a saved color
// scheme sticks to THAT kit — planner hand-offs share one 'custom-build' slot
// the benchmark keeps its own key, so a palette saved for the demo kit never repaints the benchmark's build
let COLOR_STORE_KEY = (typeof opts !== 'undefined' && opts && opts.colorStoreKey) || ('gen2-colors:' + (IS_BENCH ? 'bench' : BUILD_HASH ? 'custom-build' : OFFICIAL ? 'official-' + OFFICIAL.id : KIT));   // the workspace shell keys the palette per build (phase 4); setColorStoreKey moves it
let overrides = {};   // per-unit picks on top of the palette: unitId -> { key -> { name, hex, url } } (phase 4b); cleared by a scheme or a preset
let customColors = {}, useCustom = false; // customColors: type -> {name, hex, url}
/* A LOOK SHOWN, NOT CHOSEN (the Colors plan's step 1, 2026-10-18): { colors, over } while the gallery, the compare tray
   or Surprise me shows one, else null. activeHex, activeLabel, altLerp and overrideFor read it in place of the chosen
   palette, so the model and the product previews wear it. Nothing saves it, relays it or snapshots it for Undo, and
   palette() still answers the chosen palette. Every palette change ends it first (previewPalette / endPreview). */
let previewLook = null;
// userPalette = the last palette the user built BY HAND (individual swatch
// picks / per-type resets / file upload). Hand edits mirror the whole working
// state into it; presets never touch it — so one preset click can't destroy
// hours of picking. A "★ My palette" chip (renderPresets) restores it.
let userPalette = {};
let colorsT = 0; // stamp of the last palette save — newest-wins when the planner relays palettes between viewer contexts
// part-preview never reads OR writes saved palettes: its manifest carries the
// product palette, and a user's studio picks must not leak into catalog cards
if (!IS_PART) try {
  const saved = JSON.parse(localStorage.getItem(COLOR_STORE_KEY) || 'null');
  if (saved) {
    customColors = tpuFeet(saved.colors || {});
    overrides = tpuFeetOver((saved.over && typeof saved.over === 'object') ? saved.over : {});
    useCustom = !!saved.on;
    // migration: pre-userPalette saves treat the current colors as hand-picked
    userPalette = saved.user || structuredClone(customColors);
    colorsT = saved.t || 0;
  }
} catch (e) { /* corrupt storage — start fresh */ }
// persist without re-stamping (remote applies adopt the sender's stamp so the
// exchange converges); saveColors = a LOCAL edit → new stamp + tell the planner
let colorsHeld = false;   // the planner's stale-tab guard: another tab saved this build, so this tab's palette is not written (2026-10-22)
const persistColors = () => {
  if (colorsHeld) return;
  try { localStorage.setItem(COLOR_STORE_KEY, JSON.stringify({ colors: customColors, on: useCustom, user: userPalette, over: overrides, t: colorsT })); }
  catch (e) { /* storage unavailable (private mode) — the planner relay still works */ }
};
const saveColors = () => { heldOn = null; colorsT = Date.now(); persistColors(); postColorsToPlanner(); };
/* THE CHOSEN `on`, for a shared look (docs/redesign/SHARE-LOOK.md, 2026-10-28): Assemble shows "Part colors" by setting the
   stage's useCustom without saving it, and sets it back on leave. heldOn remembers the build's chosen value while such a
   temporary view is on (the setter below, its only writer), and every real palette change - each ends in saveColors -
   forgets it. look() and the history read the chosen value, so the temporary view is never shared or undone into. */
let heldOn = null;
function look() { return { v: 1, on: heldOn !== null ? heldOn : useCustom, colors: structuredClone(customColors), over: structuredClone(overrides) }; }
// call after any HAND edit to the palette (never after a preset)
const snapshotUserPalette = () => { userPalette = structuredClone(customColors); };
// purchased hardware (wood screws, magnets — every row of the type is `purchased`)
// isn't printed, so it can't take a filament color: no picker, and any stored/
// preset tint for the type is ignored — it always renders its manifest color.
// A prop is the same (Joey 2026-12-22, of the K-cups: "it's just a prop"): nobody prints one, so a color stored for it
// before then is ignored too, and it draws in its own.
const colorLocked = type => {
  const base = paletteKeyOf(type).split(':')[0]; // zone keys lock with their base type; a door's material with the Faceplate rows
  if (propTypes.has(base)) return true;
  const rows = manifest.parts.filter(p => p.type === base);
  return rows.length > 0 && rows.every(p => p.purchased);
};
// key = a part TYPE ('Faceplate') or a zone of one ('Faceplate:GRIP'). A zone
// with no explicit pick and no manifest color FOLLOWS THE BODY — one
// identification color per part by default; a zone forks only when chosen.
// ⚠ The identification palette paints cases near-black (#34373c — "Joey's one
// rule"), which was chosen against the LIGHT stage. On the dark stage that puts a
// near-black shell on a near-black floor and the largest part in the build — the
// one you are meant to be locating — disappears. So the instruction palette gets a
// dark-stage substitution for exactly those types.
// ONLY the instruction palette: a user's own filament pick is the colour they will
// actually print, and must never be second-guessed by the stage they're viewing on.
const DARK_STAGE_PALETTE = { Case: '#dfe3ec' };
/* THE LABEL PALETTE (2026-10-28, docs/redesign/LABEL-PALETTE.md): the spool each stripe meaning prints in, the record's
   `labelPalette` cleaned (null = the suggested spools, version 1). The stage keeps its OWN copy, handed over by app.js on
   every store change (setLabelPalette), so no record swap (update, setLabels, the kit boot) can leave it stale. */
let labelPalette = null;
const activeHex = key => {
  key = paletteKeyOf(key);   // a cabinet door's material ('Door', 'Door:FACE') is coloured as the faceplate's (generate.js materialTypeOf)
  // a label stripe in one of the six meanings prints in the build's spool for it, in every colour mode: it is the label's
  // own colour, which this build prints in a known spool (label-look.js stripePieceZone)
  const meaning = stripeMeaningOfKey(key);
  if (meaning) return spoolNow(meaning).hex;
  // any other stripe colour is the label's own, drawn as it is: the key carries it
  const stripe = stripeHexOfKey(key);
  if (stripe) return stripe;
  const cc = previewLook ? previewLook.colors : customColors;   // a look being shown stands in for the palette (previewLook)
  if ((previewLook || useCustom) && cc[key] && !colorLocked(key)) return cc[key].hex;
  if (stageTheme !== 'light' && DARK_STAGE_PALETTE[key]) return DARK_STAGE_PALETTE[key];
  if (manifest.colors[key]) return manifest.colors[key];
  const up = paletteParentOf(key);   // a zone its body; a cabinet hinge or latch the QuickLocks (generate.js PALETTE_PARENT)
  return up ? activeHex(up) : '#b9bcc2';
};

/**
 * WHICH FILAMENT THIS KEY IS WEARING, or null when it is not wearing one.
 *
 * ⚠ IT MIRRORS activeHex BRANCH FOR BRANCH, AND IT HAS TO. A profile keys by filament LABEL, and
 * the only branch of activeHex that HAS a label is the first — a custom palette pick, whose entry
 * carries {name, hex, url}. The dark-stage palette and the manifest colours are identification
 * colours: they are a hex and nothing more, and a part painted by one is not wearing a filament.
 * Falling through to a filament there would paint a profile onto a colour the user never chose.
 *
 * ⚠ THE THREE SHARED RULES ARE WHY THIS IS NOT A ONE-LINER. It must honour `colorLocked`, or a
 * purchased part — the adhesive foot — picks up a profile for a filament it was never printed in.
 * It must honour `useCustom`, or turning the palette off leaves the finish behind while the colour
 * reverts. And it must take the `Type:zone -> Type` fallback, or a zone with no pick of its own gets
 * the base type's COLOUR and the base finish, which is the split that makes a grip read as a
 * different material from the face it is moulded into.
 *
 * ⚠ SO IN INSTRUCTION-COLOURS MODE THIS RETURNS NULL FOR EVERYTHING, and so it does in the ?part=
 * embed, which never loads a palette. Those views get the base finish plus layer detail. That is
 * the decision of 2026-09-07, and it is enforced here rather than anywhere else.
 */
/* the spool a meaning's stripe wears NOW: a look being shown may bring one (previewPalette's `spools`), else the build's */
const spoolNow = (meaning) => (previewLook && previewLook.spools && previewLook.spools[meaning]) || spoolFor(labelPalette, meaning);
const activeFilament = key => {
  key = paletteKeyOf(key);   // as activeHex: a door's material wears the faceplate's filament
  const meaning = stripeMeaningOfKey(key);
  if (meaning) return spoolNow(meaning);   // a meaning's stripe wears its spool (activeHex)
  if (stripeHexOfKey(key)) return null;   // any other stripe wears its label's colour, not a filament (activeHex)
  const cc = previewLook ? previewLook.colors : customColors;   // as activeHex: a look being shown stands in for the palette
  if ((previewLook || useCustom) && cc[key] && !colorLocked(key)) return cc[key];
  if (stageTheme !== 'light' && DARK_STAGE_PALETTE[key]) return null;
  if (manifest.colors[key]) return null;
  const up = paletteParentOf(key);   // as activeHex
  return up ? activeFilament(up) : null;
};
/* its label alone (a profile and the catalog's finish key by it). activeFilament is the ENTRY, which a filament of the
   visitor's own needs: its finish is in its `custom` block, not in its name (colors/custom-filament.js) */
const activeLabel = key => { const f = activeFilament(key); return (f && f.name) || null; };
/* THE FINISH AN ENTRY DRAWS ON A KEY, the one place a filament becomes a spec: the catalog's family or the entry's own
   (finishOf), the plate's transfer, the silk axis and the flake's color. `f` null is the base finish. */
const specOf = (key, f, plateContact = plateContactKey(key)) => {
  const label = (f && f.name) || null, fin = finishOf(f);
  return silkFinish(key, partMaterialSpec(key, { holographicPlate: plateActive(), plateContact, label, finish: fin }), label, fin.flake);
};

/**
 * The finish a key should be wearing right now, as a live read rather than a construction-time one.
 *
 * ⚠ THIS IS THE HALF applyPalette WAS MISSING. It has always walked the six material maps setting
 * `.color` AND NOTHING ELSE, which was complete while a finish was a constant. It is not one any
 * more: a filament with a profile carries its own roughness and metalness, so a palette change that
 * moves the colour and leaves the finish renders the new filament at the old material until
 * something happens to rebuild the scene. The part would look right in the picker and wrong on the
 * model, which is the failure this whole transport exists to produce correctly.
 */
const finishFor = key => specOf(key, activeFilament(key));

function applyPalette() {
  /* ⚠ COLOUR AND FINISH, SINCE 2026-09-07. See finishFor. Roughness, metalness and (since 2026-10-28,
     silk) anisotropy move: the first two are plain uniforms, and the anisotropy's frame patch is on every
     part material already (withSilkAxis), so crossing 0 costs one recompile three schedules itself.
     Anything else structural — the clearcoat the holographic plate transfers, the material CLASS — still
     comes from a rebuild, exactly as it did before, because nothing here can change it without one. */
  syncSeeIntoComponents();   // a translucent filament arriving on (or leaving) a supported component rebuilds it first
  const repaint = (type, mat) => {
    mat.color.set(activeHex(type));
    applyFinish(mat, finishFor(type));
  };
  for (const [type, mat] of Object.entries(materials)) repaint(type, mat);
  for (const [type, mat] of Object.entries(highlightMats)) repaint(type, mat);
  // lightened alternate-tile variants track the active palette too — and fall
  // to lerp 0 (identical to base) for types with a custom filament pick, so a
  // preset's covers/footrails render uniform without any material reassignment
  for (const [type, mat] of Object.entries(altMaterials)) { repaint(type, mat); mat.color.lerp(new THREE.Color('#ffffff'), altLerp(type)); }
  for (const [type, mat] of Object.entries(altHighlightMats)) { repaint(type, mat); mat.color.lerp(new THREE.Color('#ffffff'), altLerp(type)); }
  // planned (translucent) clones take their source's colour AND finish, after both moved
  for (const e of Object.values(plannedMats)) { e.mat.color.copy(e.src.color); copyFinish(e.mat, e.src); }
  for (const e of Object.values(plannedHighlightMats)) { e.mat.color.copy(e.src.color); copyFinish(e.mat, e.src); }
  attachChipFills();   // a chip drawer's chips are the build's filaments: a colour or a name just moved
  if (liveStripSig() !== stripSigApplied) refreshMaterials();   // the Chevron strip colours moved: their mix is a material (refreshMaterials)
  renderChecklist();
  updateColorToggle();
  renderPresets(); // keep the active preset / My-palette chip highlight in step
  if (selectedId) {
    const inst = instances.get(selectedId);
    $('identify-swatch').style.background = activeHex(primaryKey(inst.cfg.node));
    renderZoneChips(inst); // keep the Body/Grip dots tracking the live palette
  }
  hlReapply();   // HIGHLIGHT: the faded and highlight clones were cut from the old colours
  invalidateFrame();   // every part material just changed colour
}
function updateColorToggle() {
  const btn = $('color-toggle');
  const any = Object.keys(customColors).length > 0;
  const onContentPage = !PAGES[cur]?.cover && !PAGES[cur]?.outro;
  btn.classList.toggle('hidden', !any || !onContentPage);
  btn.textContent = useCustom ? '🎨 My colors' : '🎨 Instruction colors';
}
$('color-toggle').onclick = () => { useCustom = !useCustom; track('colors:' + (useCustom ? 'mine' : 'instruction')); saveColors(); applyPalette(); };

// preset picker: apply a whole per-type filament set at once, and save/load
// them. Presets only replace the WORKING palette (customColors) — the user's
// hand-built palette survives in userPalette and comes back via its chip.
function applyPreset(p, opts = {}) {
  // `quiet`: the planner's boot dresses the model in the first preset; that is not a visitor's pick (2026-10-16)
  if (!opts.quiet) track('preset:' + (p.event || slug(p.name))); // preset names are OURS — a fixed, tiny vocabulary; `event` keeps a renamed preset's count in one row
  previewLook = null;   // a real choice ends any look being shown (previewLook)
  customColors = {};
  for (const [type, f] of Object.entries(p.colors)) customColors[type] = { ...f };
  tpuFeet(customColors);
  overrides = {};
  useCustom = true;
  saveColors();
  applyPalette();
  refreshMaterials();
}
function restoreUserPalette() {
  track('preset:my-palette');
  previewLook = null;
  customColors = tpuFeet(structuredClone(userPalette));
  useCustom = true;
  saveColors();
  applyPalette();
  refreshMaterials();   // as setColor: a unit's zone that followed its own Body pick stops once the build picks that zone
}
// order-independent palette identity — for highlighting the active chip
const palKey = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]?.name, o[k]?.hex]));
function renderPresets() {
  const box = $('preset-chips');
  box.innerHTML = '';
  const cur = useCustom ? palKey(customColors) : null;
  const chip = (label, swatches, title, onclick, extraClass) => {
    const b = document.createElement('button');
    b.className = 'preset-chip' + (extraClass ? ' ' + extraClass : '');
    b.title = title;
    b.innerHTML = `<span class="preset-sw">${swatches.map(h => `<i style="background:${h}"></i>`).join('')}</span>${label}`;
    b.onclick = onclick;
    box.appendChild(b);
    return b;
  };
  // the user's own hand-built palette leads (only once they've picked something)
  let activeName = '';
  if (Object.keys(userPalette).length) {
    const order = ['Case', 'Drawer', 'Faceplate', 'Handle', 'CoverU'];
    const hexes = [...new Set([...order.filter(t => userPalette[t]), ...Object.keys(userPalette)])]
      .map(t => userPalette[t].hex).slice(0, 3);
    const b = chip('My palette', hexes, 'Your own hand-picked filament colors · presets never overwrite these', restoreUserPalette, 'mine');
    if (cur && cur === palKey(userPalette)) { b.classList.add('on'); activeName = 'My palette'; }
  }
  for (const p of PRESETS) {
    const b = chip(p.name, p.swatches, `Apply the "${p.name}" filament preset`, () => applyPreset(p));
    if (cur && cur === palKey(p.colors)) { b.classList.add('on'); activeName = p.name; }
  }
  // name the active palette in the section head, so the state still reads
  // while the block is collapsed
  $('preset-active').textContent = activeName ? `· ${activeName}`
    : useCustom && Object.keys(customColors).length ? '· custom' : '';
}
function savePreset() {
  track('colors:save');
  const blob = new Blob([JSON.stringify({ gen2Filaments: 1, colors: customColors }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gen2-filament-colors.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
function loadPresetFile(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (d && d.colors && typeof d.colors === 'object') {
        track('colors:load');
        customColors = tpuFeet(cleanPalette(d.colors)); useCustom = true;   // a file is outside data too: its hex reaches the chips' markup (renderPresets)
        snapshotUserPalette(); // an uploaded file is a hand-authored palette
        saveColors(); applyPalette();
      }
    } catch (e) { /* ignore a bad file */ }
  };
  r.readAsText(file);
}
$('preset-save').onclick = savePreset;
$('preset-load').onclick = () => $('preset-file').click();
$('preset-file').onchange = e => { if (e.target.files[0]) loadPresetFile(e.target.files[0]); e.target.value = ''; };
// the preset block collapses (chevron, session-remembered) so a growing preset
// library never crowds the parts panel — the head keeps naming the active
// palette while folded (Joey 2026-07-13)
/* ⚠ STORAGE CAN THROW, and this runs while the module loads: a browser that blocks the site's storage throws on the
   first touch of sessionStorage, which stopped main.js right here - no viewer, no benchmark (found by the p34
   benchmark harness, 2026-09-15). The fold works without it; it is just not remembered. */
const setPresetsOpen = open => {
  try { sessionStorage.setItem('gen2-presets-open', open ? '1' : '0'); } catch (e) { /* storage blocked */ }
  $('preset-chips').classList.toggle('hidden', !open);
  $('preset-io').classList.toggle('hidden', !open);
  $('preset-head').classList.toggle('collapsed', !open);
  $('preset-head').setAttribute('aria-expanded', String(open));
};
$('preset-head').onclick = () => setPresetsOpen($('preset-chips').classList.contains('hidden'));
setPresetsOpen((() => { try { return sessionStorage.getItem('gen2-presets-open'); } catch (e) { return null; } })() !== '0');
renderPresets();

let fmType = null;     // the part type/zone key the filament menu is editing
let fmQuery = '';      // live search filter (cleared on every open)
let fmExpanded = null; // Set of expanded brand+line keys (null → first render expands all)
const secKey = b => `${b.brand} ${b.line}`;
function renderFilamentBrands() {
  // keyed by brand+LINE: one brand can ship several lines (Polymaker Basic PLA
  // and Silk PLA are separate product pages), and they must fold independently
  if (!fmExpanded) fmExpanded = new Set(FILAMENT_DB.map(secKey)); // session default: everything visible
  const box = $('fm-brands');
  box.innerHTML = '';
  const q = fmQuery.trim().toLowerCase();
  // ---- "In this build" — the working palette's picks, deduped by label ----
  // The agreed kernel of the 2026-08-07 UX review (ChatGPT proposed a whole
  // palette-first picker LAYER; the counter was that this app's palette is
  // per-type by construction, so a section — not a second surface — captures
  // the reuse case): open the menu and the colours you already chose sit
  // first, one tap to give this part one of them. Hidden while empty, so a
  // first-run user meets the catalog exactly as before. Works for colours
  // that aren't in FILAMENT_DB at all (uploaded palettes, preset placeholders)
  // because the assignment copies the STORED {name,hex,url}, not a DB row.
  const seen = new Map();
  for (const c of Object.values(customColors))
    if (c && c.name && c.hex && !seen.has(c.name)) seen.set(c.name, c);
  const inBuild = [...seen.values()].filter(c => !q || c.name.toLowerCase().includes(q));
  if (inBuild.length) {
    const sec = document.createElement('div');
    sec.className = 'fm-brand';
    const head = document.createElement('div');
    head.className = 'fm-inbuild-head';
    head.textContent = 'In this build';
    sec.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'fm-swatches';
    for (const c of inBuild) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = c.hex;
      b.title = c.name + ' · already in this build';
      if (customColors[fmType]?.name === c.name) b.classList.add('active');
      b.onclick = () => {
        // same side-effects as a catalog swatch pick, sourced from the stored colour
        customColors[fmType] = { name: c.name, hex: c.hex, url: c.url };
        useCustom = true;
        snapshotUserPalette();
        saveColors();
        applyPalette();
        renderFilamentBrands();
        const buy = $('fm-buy');
        buy.href = c.url || FILAMENT_DB[0].url;
        buy.textContent = `Buy ${c.name.replace('Panchroma ', '')} →`;
        markFmBuy();
        // brand only when the colour resolves to the catalog — reusing an
        // uploaded/unknown colour is a palette action, not a brand signal
        const src = FILAMENT_DB.find(br => br.colors.some(f => f.label === c.name));
        if (src) track('filament:' + slug(src.brand));
      };
      grid.appendChild(b);
    }
    sec.appendChild(grid);
    box.appendChild(sec);
  }
  for (const brand of FILAMENT_DB) {
    const colors = q
      ? brand.colors.filter(f => `${brand.brand} ${brand.line} ${f.label}`.toLowerCase().includes(q))
      : brand.colors;
    if (q && !colors.length) continue;                    // searching: hide brands with no hits
    const key = secKey(brand);
    const open = q ? true : fmExpanded.has(key);          // searching force-opens the matches
    const sec = document.createElement('div');
    sec.className = 'fm-brand';
    const head = document.createElement('button');
    head.className = 'fm-brand-head';
    head.innerHTML = `<span>${brand.brand} <i>${brand.line} · ${colors.length}</i></span><span class="fm-chev">${open ? '▾' : '▸'}</span>`;
    head.onclick = () => { fmExpanded[fmExpanded.has(key) ? 'delete' : 'add'](key); renderFilamentBrands(); };
    sec.appendChild(head);
    if (open) {
      const grid = document.createElement('div');
      grid.className = 'fm-swatches';
      for (const f of colors) {
        const b = document.createElement('button');
        b.style.background = f.hex;
        b.title = f.label + (f.pick ? (f.pickNote || ' · Joey’s budget pick for cases & drawer bodies') : '');
        if (f.pick) b.classList.add('pick');
        if (customColors[fmType]?.name === f.label) b.classList.add('active');
        b.onclick = () => {
          // brand only, never the colour label — which brands the audience runs
          // is the useful signal; a colour name is a user-visible value with a
          // long tail, and the doc's rule is no user values in event names
          track('filament:' + slug(brand.brand));
          customColors[fmType] = { name: f.label, hex: f.hex, url: f.url };
          useCustom = true;
          snapshotUserPalette(); // a hand pick — this IS the user's palette now
          saveColors();
          applyPalette();
          renderFilamentBrands(); // refresh the active ring across sections
          const buy = $('fm-buy');
          buy.href = f.url;
          buy.textContent = `Buy ${f.label} →`; // label, not name — `name` is the bare colour ("Black")
          markFmBuy();
        };
        grid.appendChild(b);
      }
      sec.appendChild(grid);
    }
    box.appendChild(sec);
  }
  if (q && !box.children.length) {
    const none = document.createElement('div');
    none.className = 'fm-none';
    none.textContent = 'No filaments match';
    box.appendChild(none);
  }
}
// Closing must CLEAR fmType. It used to linger, so a swatch clicked after the
// menu had been dismissed still wrote to the last-edited key — picks landing on
// a zone the user was no longer editing (Joey 2026-07-25).
function closeFilamentMenu(refresh = true) {
  if ($('filament-menu').classList.contains('hidden')) return;
  $('filament-menu').classList.add('hidden');
  document.body.classList.remove('fm-open'); // note panel returns as it was
  fmType = null;
  schedulePaidNote();
  if (refresh) { refreshSelHighlight(); syncZoneChips(); }
}
// the zone chips carry the "which key am I editing" ring, so they must be
// rebuilt whenever the picker opens, retargets or closes — applyPalette only
// covers the pick itself
function syncZoneChips() {
  if (selectedId && instances.has(selectedId)) renderZoneChips(instances.get(selectedId));
}
// #fm-buy is a STATIC anchor (markup owns it, href/label swapped in TWO places:
// menu open + colour pick) → linkEl never sees it, so it sets its own rel. One
// helper for both sites, judged by the CURRENT href like everything else —
// Elegoo lands on Amazon and Polymaker is an Ambassador link (both paid),
// Printed Solid is plain. The label stays plain (its " · paid link" suffix went
// on 2026-10-24); the disclosure is the #paid-note line, which reads the rel.
function markFmBuy() {
  const buy = $('fm-buy');
  buy.rel = isPaidLink(buy.href) ? 'noopener sponsored' : 'noopener';
  schedulePaidNote();
}
function openFilamentMenu(type) {
  fmType = type;
  fmQuery = '';
  $('fm-search').value = '';
  renderFilamentBrands();
  const buy = $('fm-buy');
  const sel = customColors[type];
  buy.href = sel ? sel.url : FILAMENT_DB[0].url;
  buy.textContent = sel ? `Buy ${sel.name.replace('Panchroma ', '')} →` : 'Shop filament →';
  markFmBuy();
  $('filament-menu').classList.remove('hidden');
  // body.fm-open: on mobile the note panel hides while the picker is up (the
  // sheet + note left a sliver of model between them, Joey 2026-08-07) — and
  // because it's ONLY a class, the panel returns in whatever state it was in
  // (expanded or ✕-collapsed to its badge); updateViewInset recenters per-frame
  document.body.classList.add('fm-open');
  refreshSelHighlight(); // color mode: drop the emissive glow so picks read true
  syncZoneChips();       // move the active ring to the zone we just targeted
}
// The selection highlight is an emissive orange — it SKEWS the very color the
// user is trying to judge (a blue pick reads pink). While the filament menu is
// open the selected part renders in its plain material; the identify card +
// pointer line still mark it. Glow returns the moment the menu closes.
// Should the selected part wear the emissive glow? The glow SKEWS a colour
// being judged (a blue pick read pink), so it yields twice over:
// - while the filament menu is open (the 2026-07-07 rule), and
// - 2026-08-07 (Joey): whenever the part is wearing a USER-picked filament.
//   Closing the menu used to bring the glow straight back, so the fresh pick
//   read wrong until the part was deselected — the exact problem the menu-open
//   rule solved, one click later. Identification-palette parts keep the glow
//   (finding parts is its job); customized parts are marked by the pointer
//   line + card instead.
function selGlow(inst) {
  if (!$('filament-menu').classList.contains('hidden')) return false;
  if (!useCustom) return true;
  const type = typeByNode[inst.cfg.node];
  return !Object.keys(customColors).some(k => k === type || k.startsWith(type + ':'));
}
function refreshSelHighlight() {
  if (!selectedId || !instances.has(selectedId)) return;
  const inst = instances.get(selectedId);
  const glow = selGlow(inst);
  inst.group.traverse(o => { if (o.isMesh) o.material = materialFor(inst, glow, o.userData.zone); });
}
$('fm-search').oninput = e => { fmQuery = e.target.value; renderFilamentBrands(); };
$('identify-swatch').onclick = () => {
  if (!selectedId) return;
  const node = instances.get(selectedId).cfg.node;
  if (colorLocked(typeByNode[node])) return; // purchased hardware: no filament picker
  // edits the PRIMARY key (the visible front — FACE on a Classic plate, the
  // plain type elsewhere). Toggle, but RE-TARGET when the menu is open on a
  // different key: it used to just close, and the next swatch click then wrote
  // to the stale zone
  const key = primaryKey(node);
  if ($('filament-menu').classList.contains('hidden')) openFilamentMenu(key);
  else if (fmType !== key) openFilamentMenu(key);
  else closeFilamentMenu();
};
$('fm-close').onclick = () => closeFilamentMenu();
$('fm-reset').onclick = () => {
  if (fmType) delete customColors[fmType];
  if (fmType === 'Foot') tpuFeet(customColors);   // the feet's reset is TPU black
  if (!Object.keys(customColors).length) useCustom = false;
  snapshotUserPalette(); // a per-type reset is a hand edit too
  saveColors();
  applyPalette();
  closeFilamentMenu();
};

// ---------- handle style swap ----------
// Every handle style mounts the same way: back face against the faceplate
// front (= faceplate z-center + 2.5, half the plate depth — 97.57 on 185,
// 87.57 on 165), vertically centered on the plate — so swapping is just a
// node change + a reposition from the style's own height/depth. The choice is
// reported back to the planner tab (postMessage) so both stay in sync.
const HANDLE_STYLES = [
  { node: 'Handle_Deco',       label: 'Deco',       planner: 'deco',     h: 9,  d: 24 },
  { node: 'Handle_BlockBar_A', label: 'BlockBar A', planner: 'blockbar', h: 9,  d: 9 },
  { node: 'Handle_BlockBar_B', label: 'BlockBar B', planner: 'blockbar', h: 9,  d: 27 },
  { node: 'Handle_BlockBar_C', label: 'BlockBar C', planner: 'blockbar', h: 11, d: 12 },
  { node: 'Handle_BlockBar_D', label: 'BlockBar D', planner: 'blockbar', h: 9,  d: 9 },
  { node: 'Handle_BlockBar_E', label: 'BlockBar E', planner: 'blockbar', h: 10, d: 24 },
  { node: 'Handle_BlockBar_F', label: 'BlockBar F', planner: 'blockbar', h: 9,  d: 24 },
  // Crystal series (2026-07-20 GLB batch): A standard + B wide, same 44 mm
  // mount spacing; dims from Handles/Crystal/parts_index.csv.
  { node: 'Handle_Crystal_A', label: 'Crystal A',      planner: 'crystal', h: 11.78, d: 19.07 },
  { node: 'Handle_Crystal_B', label: 'Crystal B Wide', planner: 'crystal', h: 11.78, d: 19.07 },
];
const HANDLE_LINKS = {
  deco:     { p: 'https://www.printables.com/model/1044972-gen2-decor-handles-deco-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20Handles%20-%20Deco%20Series-1159960' },
  blockbar: { p: 'https://www.printables.com/model/965604-gen2-decor-handles-blockbar-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Handles%20-%20BlockBar-1116949' },
  crystal:  { p: 'https://www.printables.com/model/1001155-gen2-decor-handles-crystal', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Handles%20-%20Crystal-1134382' },
};
const currentHandleStyleIndex = () => {
  const inst = [...instances.values()].find(i => typeByNode[i.cfg.node] === 'Handle');
  return inst ? HANDLE_STYLES.findIndex(s => s.node === inst.cfg.node) : -1;
};
function faceplateHeightOf(node) {
  const m = node.match(/_(\d)W-(\w+)H$/);
  const hh = m ? { '05': 1, '1': 2, '15': 3, '2': 4, '3': 6 }[m[2]] : 2;
  return (hh || 2) * 28 - 1;
}
let activeHandleStyle = null; // the specific HANDLE_STYLES entry in use (BlockBar_D etc.), re-applied after a regenerate so a variant survives
async function applyHandleStyle(style) {
  ao.rev++;   // static kits swap meshes/visibility in place - no mountManifest to bump it
  sceneRev++;   // and so the look cards re-snapshot
  const prevActive = activeHandleStyle, prevPlanner = build && build.handleStyle;
  activeHandleStyle = style;
  if (build) build.handleStyle = style.planner; // keep the build in sync (regenerate/BOM/reset read this)
  if (!templates[style.node]) {
    try {
      const gltf = await loader.loadAsync(`${PARTS_BASE}${style.node}.lib.glb`);
      /* through adoptTemplate like every other part load, so the node's bed faces are STAMPED. This
         path used to assign the material by hand and skip the stamp - harmless only while no handle
         had a confirmed pose. */
      templates[style.node] = adoptTemplate(gltf.scene, 'Handle', style.node);
    } catch (e) {
      // GLB absent from this kit's folder (static kits carry their own parts/):
      // roll the state back and report `false` so the ▶ cycle can skip past —
      // the un-caught await used to kill the click handler mid-function, which
      // read as a dead button (the 185 kits shipped without Crystal once)
      activeHandleStyle = prevActive;
      if (build) build.handleStyle = prevPlanner;
      console.warn(`Handle style "${style.label}" has no GLB at ${PARTS_BASE}${style.node}.lib.glb - skipped.`);
      return false;
    }
  }
  /* ⚠ A 1H CABINET DOOR'S GRIP IS THE SERIES' KNOB, NOT ITS HANDLE (generate.js CABINET.knobs; a taller door takes the
     handle). The in-place swap below puts style.node on every Handle-typed part, so it turned a 1H door's Deco knob into a
     BlockBar bar, and nothing re-mounted to correct it (seen 2026-11-23, once Build style showed the handles for a cabinet
     build). A generated build with a cabinet goes through the generator instead, as a faceplate family swap does. */
  if (build && build.placed.some(u => u.fill === 'cabinet')) {
    await regenerateLatest();
    const stale = dropStaleAxisMaterials(['Handle']);
    if (stale.length) {
      for (const inst of instances.values()) {
        if (!stale.includes(typeByNode[inst.cfg.node])) continue;
        inst.group.traverse((o) => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); });
      }
      applyPalette();
    }
    syncBuildToPlanner();
    return;
  }
  let oldNode = null;
  for (const inst of instances.values()) {
    if (typeByNode[inst.cfg.node] !== 'Handle') continue;
    oldNode = oldNode || inst.cfg.node;
    const off = inst.group.position.clone().sub(basePos(inst, inst.staged)); // keep open/exploded offsets
    const fp = [...instances.values()].find(x => x.cfg.rides && x.cfg.rides === inst.cfg.rides && typeByNode[x.cfg.node] === 'Faceplate');
    if (fp) {
      const fpH = faceplateHeightOf(fp.cfg.node);
      // faceplate front = its z-center + half the plate's REAL depth (measured
      // off the loaded template — 2.5 for Essential; collection-agnostic, and
      // it stays sane even if the plate family was swapped under the handles)
      inst.cfg.pos = [inst.cfg.pos[0], fp.cfg.pos[1] + (fpH - style.h) / 2 - 0.5, fp.cfg.pos[2] + nodeDepth(fp.cfg.node) / 2 + style.d / 2];
    }
    inst.cfg.node = style.node;
    inst.group.clear();
    inst.group.add(templates[style.node].clone(true));
    setPartShadows(inst.group, renderer.shadowMap.enabled);   // the template was never flagged (see setPartShadows)
    inst.group.position.copy(basePos(inst, inst.staged)).add(off);
  }
  markShadowDirty();   // the swap happens at rest
  if (!oldNode || oldNode === style.node) return;
  typeByNode[style.node] = 'Handle';
  const row = manifest.parts.find(p => p.node === oldNode);
  if (row) {
    row.node = style.node;
    row.label = `${style.label} Handle`;
    row.links = HANDLE_LINKS[style.planner];
    delete partInfoByNode[oldNode];
    partInfoByNode[style.node] = row;
    renderChecklist();
  }
  /* The style can change the handle's BUILD AXIS (Deco prints top-down, BlockBar B front-down; the others have
     no pose), and nothing here re-mounts - so drop the stale materials and put the live meshes of those
     types back on rebuilt ones. After the row rename above: handlePoseNow reads that row. */
  const staleTypes = dropStaleAxisMaterials(['Handle']);
  if (staleTypes.length) {
    for (const inst of instances.values()) {
      if (!staleTypes.includes(typeByNode[inst.cfg.node])) continue;
      inst.group.traverse((o) => { if (o.isMesh) o.material = materialFor(inst, false, o.userData.zone); });
    }
    applyPalette();
  }
  syncBuildToPlanner(); // live-sync the planner tab that opened us (no-op if opened cold)
}
async function cycleHandleStyle(dir) {
  const idx = currentHandleStyleIndex();
  if (idx < 0) return;
  // a style whose GLB is missing from this kit's folder applies as `false`
  // (rolled back) — keep stepping in the same direction so ▶ always lands on
  // a REAL style instead of silently doing nothing on the gap
  let next = null;
  for (let hop = 1; hop <= HANDLE_STYLES.length; hop++) {
    const cand = HANDLE_STYLES[(idx + dir * hop + HANDLE_STYLES.length * hop) % HANDLE_STYLES.length];
    if (await applyHandleStyle(cand) !== false) { next = cand; break; }
  }
  if (!next) return; // nothing but the current style is available
  // name the style LANDED ON, not the direction — "which handles do people
  // actually choose" is the question; ◀ vs ▶ answers nothing (9 fixed values).
  // Tracked here rather than at the two call sites so the identify card and the
  // Build options ◀▶ both count through one place.
  track('style:handle:' + slug(next.label));
  $('style-name').textContent = next.label;
  if (!selectedId) return;
  const inst = instances.get(selectedId);
  if (typeByNode[inst.cfg.node] !== 'Handle') return;
  refreshSelHighlight(); // no glow if the filament menu is open (color mode)
  selAnchor = new THREE.Box3().setFromObject(inst.group).getCenter(new THREE.Vector3()).sub(inst.group.position);
  const info = partInfoByNode[inst.cfg.node] || { label: next.label };
  $('identify-name').textContent = info.label;
  renderIdentifyLinks(info);
}
// ---------- faceplate style swap ----------
// Like the handle swap, but faceplates are PER-SIZE (the whole family swaps,
// each plate keeping its W-H code) and the families mount differently: the
// swap preserves each plate's MOUNTING PLANE (back face against the drawer
// front) by re-deriving z from the two templates' REAL depths — measured off
// the loaded GLBs, never hardcoded (center-mode canonical ⇒ back = −depth/2).
// EdgeLabel prints its grip INTO the plate, so its style SUPPRESSES every
// bolt-on Handle instance + BOM row (inst/row.styleHidden — honored by
// applyState/exploded/phases/computeBounds/checklist/bomRows); switching back
// restores them untouched (their cfg was never edited).
const FACEPLATE_STYLES = [
  // faceplates are SHARED hardware — the same GLBs serve every collection
  // (each parts/<L> pool carries copies; placement shifts −dz per collection,
  // sign included: 240/270 shift outward)
  // img/links mirror generate.js (imgFor + LINKS.fp/fpe, their Cults `c:` included since
  // 2026-12-02) so a static-kit swap dresses its BOM row exactly like a generated build's
  { key: 'essential', label: 'Essential', node: c => `Faceplate_Essential_${c}`, hasHandle: true,  collections: ['185', '165', '59', '115', '240', '270'],
    img: c => 'img/parts/Faceplate-Essential.jpg',
    links: { p: 'https://www.printables.com/model/964559-gen2-decor-faceplates-essential-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplates%20-%20Essential%20Series-1116946', c: 'https://cults3d.com/en/3d-model/home/gen2-decor-faceplates-essential-series' } },
  // the FREE Classic series (2026-07-25) — 4-zone plate (BODY/FACE/GRIP/GRIP
  // ACCENT, a fourth swatch that renderZoneChips discovers for free), grip
  // printed IN and NO dressing at all: the only family that needs zero bought
  // hardware, which is why the official starter kits ship it. NB the node
  // prefix is ClassicDecor_ (the exporter's name) while the family is
  // "Classic" — distinct from Classic Pro below, and neither prefix is a
  // prefix of the other, so currentFaceplateStyle()'s startsWith is safe.
  { key: 'classic', label: 'Classic', node: c => `Faceplate_ClassicDecor_${c}`, hasHandle: false, collections: ['185', '165', '59', '115', '240', '270'],
    img: c => `img/parts/ClassicDecor_${c}.png`, // per-size renders, 2026-07-25 batch
    links: { p: 'https://www.printables.com/model/1280870-gen2-decor-faceplates-classic-series', t: 'https://than.gs/m/1334047', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-faceplates-classic-series' } },
  { key: 'edgelabel', label: 'EdgeLabel', node: c => `Faceplate_EdgeLabel_${c}`, hasHandle: false, collections: ['185', '165', '59', '115', '240', '270'],
    img: c => `img/parts/EdgeLabel_${c}.png`, // per-size renders, 2026-07-08 batch
    links: { p: 'https://www.printables.com/model/1093933-gen2-decor-faceplates-edgelabel-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplate%20-%20EdgeLabel-1215609', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-faceplate-edgelabel-series-jerrari-2' } },
  // 3-zone plate (BODY/GRIP/GRIP ACCENT — the identify card grows a third
  // swatch via the generic renderZoneChips); grip scoop at the top with the
  // tilted label riding its slope
  { key: 'classicpro', label: 'Classic Pro', node: c => `Faceplate_ClassicPro_${c}`, hasHandle: false, collections: ['185', '165', '59', '115', '240', '270'],
    img: c => `img/parts/ClassicPro_${c}.png`, // per-size renders, 2026-07-13 batch
    links: { p: 'https://www.printables.com/model/1291210-gen2-decor-faceplates-classic-pro-series', t: 'https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplates%20-%20Classic%20Pro%20Series-1332444', c: 'https://cults3d.com/en/3d-model/tool/gen2-decor-faceplates-classic-pro-series' } },
  // the PREMIUM Chevron series (2026-08-08, club family) — 2-zone plate
  // (BODY/FACE: the many angled strips ship as ONE recolorable FACE zone)
  // with the Essential-style bolt-on handle.
  { key: 'chevron', label: 'Chevron', node: c => `Faceplate_Chevron_${c}`, hasHandle: true, collections: ['185', '165', '59', '115', '240', '270'],
    img: c => `img/parts/Chevron_${c}.png`, // per-size renders, 2026-08-08 batch
    links: { p: 'https://www.printables.com/model/968654-gen2-decor-faceplates-chevron-series', t: 'https://than.gs/m/1116950', c: 'https://cults3d.com/en/3d-model/tool/modulith-decor-faceplates-chevron-series' } },
];
const fpSizeCode = node => (node.match(/_(\dW-\d+H)$/) || [])[1] || null;
const availableFaceplateStyles = () => FACEPLATE_STYLES.filter(s => s.collections.includes(manifest.collection || '185'));
// label-bearing families link out to their label generator, carrying the
// build's typed drawer labels so they pre-fill there — the SAME
// `#labels=<base64 JSON array>` handoff the planner's own button uses
// (updateLabelGenLink in planner app.js; URLs from its faceplateStyles data).
// EdgeLabel's is the Label Studio's new home; Classic Pro keeps its own address until it moves too.
const LABEL_GEN_URLS = { edgelabel: 'https://labels.modulith.systems/', classicpro: 'https://classic.jerrari3d.com/' };
// The label-gen pill and the filament menu's Buy button are STATIC anchors (the
// markup owns them, only the href is swapped), so they miss linkEl's tracking —
// one listener each, wired once at module level.
$('identify-label-gen').addEventListener('click', () => track('labelgen:' + (currentFaceplateStyle()?.key || 'unknown')));
$('fm-buy').addEventListener('click', () => track(buyFilamentEvent(customColors[fmType])));
function labelGenInfo() {
  const url = LABEL_GEN_URLS[currentFaceplateStyle()?.key];
  if (!url) return null;
  // as typed, in the ONE drawer order every label list uses (the planner's labelOrder: top row first, left to right) - this
  // used to send them in placement order, so the generator's plate came out in that order (Sol 01a0fd07, point 9)
  const labels = build ? labelOrder(build.placed.filter(p => p.fill === 'decor' && cleanLabelText(p.label))).map(p => cleanLabelText(p.label)) : [];
  return { href: url + (labels.length ? '#labels=' + btoa(unescape(encodeURIComponent(JSON.stringify(labels)))) : ''), count: labels.length };
}
/* the faceplate family on the stage: the first instance whose node is a faceplate family's. ⚠ A cabinet door is billed as a
   Faceplate too (its own Door_<Style>_ node, generate.js), so "the first Faceplate-typed instance" was the door whenever a
   cabinet came first, and the family read as none: Build style lit no faceplate tile and hid the handles (2026-11-23,
   Joey's Chevron build with a 2W-2H cabinet). */
const currentFaceplateStyle = () => {
  for (const inst of instances.values()) {
    if (typeByNode[inst.cfg.node] !== 'Faceplate') continue;
    const style = FACEPLATE_STYLES.find(s => inst.cfg.node.startsWith(s.node('')));
    if (style) return style;
  }
  return null;
};
const nodeDepths = {};
const nodeDepth = node => {
  if (!(node in nodeDepths)) nodeDepths[node] = new THREE.Box3().setFromObject(templates[node]).getSize(new THREE.Vector3()).z;
  return nodeDepths[node];
};
// what SHOULD this instance's visibility be right now, per the current page —
// used to reconcile handles after a suppress/restore without a full applyState
function pageVisibility(inst) {
  if (inst.styleHidden) return false;
  const page = PAGES[cur];
  if (!page || page.cover || page.outro) return inst.group.visible;
  const step = manifest.steps[cur - 1];
  if (step?.checklist) return true;
  return !!afterState[cur - 1]?.visible.has(inst.cfg.id);
}
let activeFaceplateStyle = null; // kit-swap memory (generated builds carry the family in build.faceStyle instead)
async function applyFaceplateStyle(style) {
  ao.rev++;   // static kits swap plates/dressing in place - no mountManifest to bump it
  sceneRev++;   // (a generated build regenerates and bumps it again; the static path has only this one)
  /* ⚠ THE FAMILY DECIDES WHICH WAY THE PLATE PRINTS, so it decides which way its layer lines
     run: Classic/ClassicPro/EdgeLabel print back-down and grow along +Z, Essential and Chevron
     print FACE-down and grow along −Z. The Faceplate materials are keyed by type and are NOT
     rebuilt by a style swap - ensureMaterials is idempotent - so without this they keep the
     previous family's axis, and both paths below (generated and static-kit) need it. */
  dropFaceplateMaterials();
  const prevActive = activeFaceplateStyle;
  activeFaceplateStyle = style;
  if (build) {
    // generated builds go through the GENERATOR — it emits the full family
    // natively (EdgeLabel brings its accent + label and drops the handles) and
    // the planner's own `faceStyle` field carries it in share links. Keep the
    // user's selection: the plate ids are deterministic across regenerates.
    build.faceStyle = style.key;
    const keepSel = selectedId;
    await regenerate();
    if (keepSel && instances.has(keepSel)) setSelected(keepSel); // re-isolate the plate the user was on
    return;
  }
  // static kits: in-place mutation (bare plate swap — kits author their own extras)
  const fps = [...instances.values()].filter(i => typeByNode[i.cfg.node] === 'Faceplate');
  if (!fps.length) return;
  // lazy-load every size the scene needs in the new family (zone tags included)
  const codes = [...new Set(fps.map(i => fpSizeCode(i.cfg.node)).filter(Boolean))];
  try {
    await Promise.all(codes.map(async code => {
      const node = style.node(code);
      if (templates[node]) return;
      const gltf = await loader.loadAsync(partUrl(node));
      templates[node] = adoptTemplate(gltf.scene, 'Faceplate', node);
    }));
  } catch (e) {
    // a family size missing from this kit's folder: roll back and report
    // `false` so the ▶ cycle skips past instead of dying silently (same
    // guard as applyHandleStyle — the un-caught await killed the handler)
    activeFaceplateStyle = prevActive;
    console.warn(`Faceplate family "${style.label}" is missing a size GLB in ${PARTS_BASE} - skipped.`);
    return false;
  }
  for (const inst of fps) {
    const code = fpSizeCode(inst.cfg.node);
    if (!code) continue;
    const newNode = style.node(code);
    if (newNode === inst.cfg.node) continue;
    const off = inst.group.position.clone().sub(basePos(inst, inst.staged)); // keep open/exploded offsets
    const back = inst.cfg.pos[2] - nodeDepth(inst.cfg.node) / 2; // the mounting plane stays put
    inst.cfg.pos = [inst.cfg.pos[0], inst.cfg.pos[1], back + nodeDepth(newNode) / 2];
    inst.cfg.node = newNode;
    typeByNode[newNode] = 'Faceplate';
    inst.group.clear();
    inst.group.add(templates[newNode].clone(true));
    setPartShadows(inst.group, renderer.shadowMap.enabled);   // the template was never flagged (see setPartShadows)
    inst.group.position.copy(basePos(inst, inst.staged)).add(off);
  }
  // handles: EdgeLabel's grip is part of the plate print — no bolt-on part.
  // Inside the plate isolation everything is hidden anyway; exitFaceplateFocus
  // runs the same reconcile so restored handles reappear on deselect.
  for (const inst of instances.values()) {
    // the M3 handle screws are bolt-on hardware too (static kits carry them
    // as of 2026-08-08) — they hide and return with the handles
    if (typeByNode[inst.cfg.node] !== 'Handle' && inst.cfg.node !== 'ButtonHeadScrew_M3-6') continue;
    inst.styleHidden = !style.hasHandle;
    if (!fpFocus.id) inst.group.visible = pageVisibility(inst);
    else if (inst.styleHidden) inst.group.visible = false;
  }
  markShadowDirty();   // new plates, and handles hidden or shown, at rest
  // BOM: faceplate rows follow the family; Handle rows hide with the style.
  // The original rows (labels/links/renders) are backed up on first swap so
  // returning to the manifest's own family restores them exactly.
  for (const row of manifest.parts) {
    if (row.type === 'Handle' || row.node === 'ButtonHeadScrew_M3-6') { row.styleHidden = !style.hasHandle; continue; }
    if (row.type !== 'Faceplate') continue;
    const code = fpSizeCode(row.node);
    if (!code) continue;
    row._origFp = row._origFp || { node: row.node, label: row.label, links: row.links, img: row.img };
    const newNode = style.node(code);
    if (newNode === row.node) continue;
    delete partInfoByNode[row.node];
    if (newNode === row._origFp.node) Object.assign(row, row._origFp);
    else {
      row.node = newNode;
      row.label = `${style.label} Faceplate ${code}`;
      row.img = style.img(code);       // per-size renders + Series pages follow
      row.links = style.links;         // the family (public since 2026-07-10)
    }
    partInfoByNode[row.node] = row;
  }
  renderChecklist();
  computeBounds(); // the envelope changed (24 mm plate vs 5 mm plate + handle) — dims/wall sizing follow
  setDims(dims.on); // rebuild the callouts if they're showing
  syncBuildToPlanner(); // no-op if opened cold; carries build.faceplateStyle
}
async function cycleFaceplateStyle(dir) {
  const styles = availableFaceplateStyles();
  const curStyle = currentFaceplateStyle();
  if (styles.length < 2 || !curStyle) return;
  // hop past any family whose GLBs are missing from this kit's folder
  // (applyFaceplateStyle rolls back and reports `false`) — mirrors the
  // handle cycle's skip so ▶ never reads as a dead button
  let next = null;
  const from = Math.max(0, styles.indexOf(curStyle));
  for (let hop = 1; hop <= styles.length; hop++) {
    const cand = styles[(from + dir * hop + styles.length * hop) % styles.length];
    if (cand === curStyle) break;
    if (await applyFaceplateStyle(cand) !== false) { next = cand; break; }
  }
  if (!next) return;
  track('style:faceplate:' + slug(next.label)); // 4 families — the upsell ladder, measured
  $('style-name').textContent = next.label;
  if (!selectedId) return;
  const inst = instances.get(selectedId);
  if (typeByNode[inst.cfg.node] !== 'Faceplate') return;
  refreshSelHighlight(); // no glow if the filament menu is open (color mode)
  renderZoneChips(inst); // EdgeLabel gains the Grip swatch, Essential drops it
  selAnchor = new THREE.Box3().setFromObject(inst.group).getCenter(new THREE.Vector3()).sub(inst.group.position);
  const info = partInfoByNode[inst.cfg.node] || { label: `${next.label} Faceplate` };
  $('identify-name').textContent = info.label;
  $('identify-img').classList.add('hidden');
  if (info.img) { const img = $('identify-img'); img.onerror = () => img.classList.add('hidden'); img.src = assetUrl(info.img); img.classList.remove('hidden'); }
  renderIdentifyLinks(info);
}
// the ◀ ▶ row serves whichever swappable part is selected
const cycleStyle = dir => {
  const inst = selectedId && instances.get(selectedId);
  if (!inst) return;
  const t = typeByNode[inst.cfg.node];
  if (t === 'Handle') cycleHandleStyle(dir);          // both cycles track themselves
  else if (t === 'Faceplate') cycleFaceplateStyle(dir);
};
$('style-prev').onclick = () => cycleStyle(-1);
$('style-next').onclick = () => cycleStyle(1);

/* ⚠ The field's ABSENCE is "no lip" — never write `lip: false`/`null`, or a
   build stops round-tripping through a planner share link that never carried
   the key. Joey's rule is front first, always, so the cycle is
   None → Front → Front + mid and a rear-only shelf is unreachable by design. */
const cycleLip = async (dir) => {
  if (!lipUnit || regenBusy) return;
  const modes = shelfLipModes(parseInt(manifest.collection, 10) || 185);
  const cur = modes.indexOf(lipUnit.lip ?? null);
  const next = modes[((cur < 0 ? 0 : cur) + dir + modes.length) % modes.length];
  if (next) lipUnit.lip = next; else delete lipUnit.lip;
  track('opt:shelflip:' + (next || 'none'));
  const keepUnit = lipUnit, keep = selectedId;   // setSelected reassigns lipUnit
  await regenerate();
  /* Re-open the card on the same part — instance ids are deterministic, so
     without this the card closes on every click and the ◀▶ is unusable.
     ⚠ If the LIP you were looking at is the one that just went away, fall back
     to the shelf INSERT of the same unit: otherwise the control deletes its own
     anchor the first time you cycle to "No lip" and there is no way back. */
  let re = instances.has(keep) ? keep : null;
  if (!re) for (const [id, inst] of instances)
    if (inst.cfg.owner === keepUnit.id && typeByNode[inst.cfg.node] === 'ShelfInsert') { re = id; break; }
  if (re) setSelected(re);
};
$('lip-prev').onclick = () => cycleLip(-1);
$('lip-next').onclick = () => cycleLip(1);

/* Two stops, so ◀ and ▶ both flip it. ⚠ The field's ABSENCE is the standard
   drawer — never write `variant: 'standard'`, for the same share-link reason as
   the lip. The drawer is open and the camera zoomed on it when this runs:
   regenerate() deselects, which starts the zoom-out, and paging lands the step's
   camera. Holding the pose and the pre-zoom view across the swap keeps the new
   body sliding out in the same shot, and closing it still returns to the view
   from before the zoom. */
const cycleVariant = async () => {
  if (!variantUnit || regenBusy) return;
  const next = variantUnit.variant === 'gridfinity' ? 'standard' : 'gridfinity';
  if (next === 'gridfinity') variantUnit.variant = next; else delete variantUnit.variant;
  track('opt:gridfinity:' + next);
  const keep = selectedId;
  const home = dFocus.saved && { pos: dFocus.saved.pos.clone(), target: dFocus.saved.target.clone() };
  const pose = { pos: camera.position.clone(), target: controls.target.clone() };
  await regenerate();
  if (!instances.has(keep)) return;
  ++camTweenToken;                      // the deselect's zoom-out
  camera.position.copy(pose.pos); controls.target.copy(pose.target);
  if (home) dFocus.saved = home;
  setSelected(keep);
};
$('variant-prev').onclick = cycleVariant;
$('variant-next').onclick = cycleVariant;
// remove the selected optional part (magnet closure for its drawer, or a 1W
// stopper pair), then regenerate + update the BOM
$('identify-remove').onclick = async () => {
  const inst = selectedId && instances.get(selectedId);
  if (!inst || !build) return;
  const type = typeByNode[inst.cfg.node];
  if (type === 'Stopper' && inst.cfg.stopperKey) {
    track('opt:remove-stopper');
    build.removedStoppers = [...new Set([...(build.removedStoppers || []), inst.cfg.stopperKey])];
  } else if ((type === 'MagnetClip' || type === 'Magnet' || type === 'PushClick' || type === 'Latch') && inst.cfg.owner != null) {
    track(type === 'PushClick' || type === 'Latch' ? 'opt:remove-pushclick' : 'opt:remove-magnet');
    const d = build.placed.find(u => u.id === inst.cfg.owner);
    if (d) delete d.closure; else return;   // "none" = absence, the planner's rule, whichever closure it was
  } else return;
  setSelected(null);
  await regenerate();
};
// faceplate isolation → drawer hand-off: "Open the drawer" re-selects the
// drawer BODY, which runs the normal deep-pull + interior-dims focus. The
// pre-isolation camera pose transfers to the drawer focus so the final
// deselect still returns to where the user started.
$('identify-open-drawer').onclick = () => {
  const inst = selectedId && instances.get(selectedId);
  const carrier = inst && drawerCarrier(inst);
  if (!carrier) return;
  if (fpFocus.saved && !dFocus.saved) { dFocus.saved = fpFocus.saved; fpFocus.saved = null; }
  openCarrier = carrier; // counts as "seated" even if a shut-slide is still in flight
  setSelected(carrier.cfg.id);
};
// the obvious way OUT of an open drawer (an empty tap still works too)
$('identify-close-drawer').onclick = () => setSelected(null);

/* ---- the label editor on the identify card (label plan step 2, Joey 2026-10-02: "the viewer label panel (name + icon per
   label; size/depth/bold/caps/icon size once per build - the generator's own split)") ------------------------------------
   Anchor: a selected EdgeLabel or Classic Pro label (LABEL_TEXT_NODES; Classic Pro since 2026-10-27, when its words began to
   draw) that belongs to a planner unit, on a generated build. The DRAWER BODY and FACEPLATE cards get one line,
   "✎ Label: TORX BITS ▸", that re-selects that drawer's label - the thing people actually tap.
   Preview = a DRAFT: typing rebuilds that one label's meshes from the field's text without touching `build`; Enter / blur
   commits (the planner's own field commits the same way), a badge pick commits at once. A commit writes `build` through
   editCommit (label-spec's cleaners), refreshes the label in place and posts currentOpts to the planner, which stores it,
   re-renders its board and answers with a layout the echo guard drops. Nothing here regenerates. */
const labelInstOfDrawer = (drawerId) => [...instances.values()].find(i => i.cfg.rides === drawerId && LABEL_TEXT_NODES.has(i.cfg.node)) || null;
function renderLabelEditor(inst, selType) {
  const box = $('identify-label-edit'), go = $('identify-label-go');
  let editInst = null, goInst = null;
  if (inst && build) {
    if (selType === 'Label' && LABEL_TEXT_NODES.has(inst.cfg.node) && labelUnitFor(inst)) editInst = inst;
    else if (selType === 'Drawer') goInst = labelInstOfDrawer(inst.cfg.id);
    else if (selType === 'Faceplate') { const c = drawerCarrier(inst); goInst = c ? labelInstOfDrawer(c.cfg.id) : null; }
  }
  if (goInst && !labelUnitFor(goInst)) goInst = null;
  if (labelEdit && labelEdit.inst !== editInst) {
    // leaving the editor with a draft on screen: the label goes back to its committed words
    clearTimeout(labelPreviewTimer);
    const leaving = labelEdit; labelEdit = null;
    if (leaving.draft && instances.has(leaving.inst.cfg.id)) refreshLabelText(leaving.inst);
  }
  go.classList.toggle('hidden', !goInst);
  if (goInst) {
    const words = cleanLabelText(labelUnitFor(goInst).label);
    go.textContent = words ? `✎ Label: ${labelCapsOn() ? words.toUpperCase() : words} ▸` : '✎ Add a label ▸';
    go.onclick = () => {
      // like "Open the drawer": the pre-isolation view transfers so the final deselect still returns to where the user started
      if (fpFocus.saved && !dFocus.saved) { dFocus.saved = fpFocus.saved; fpFocus.saved = null; }
      setSelected(goInst.cfg.id);
    };
  }
  if (!editInst) { labelEdit = null; box.classList.add('hidden'); document.body.classList.remove('label-edit-open'); return; }
  if (!labelEdit || labelEdit.inst !== editInst) {
    labelEdit = { inst: editInst, unit: labelUnitFor(editInst), draft: null, tracked: false, picker: false };
    if (!lastLabelEdit || lastLabelEdit.unitId !== labelEdit.unit.id) $('label-edit-undo').classList.add('hidden');
    $('label-edit-text').value = labelEdit.unit.label || '';
    $('label-edit-picker').classList.add('hidden');
    $('label-edit-badge').setAttribute('aria-expanded', 'false');
    setLabelStatus('');
  }
  box.classList.remove('hidden');
  document.body.classList.add('label-edit-open');
  if (!labelFontReady()) loadLabelFont().then(() => { if (labelEdit) { renderLabelEditorState(); renderIconPicker(); } }).catch(() => {});
  renderLabelEditorState();
}
const labelCapsOn = () => effectiveStyle(build, labelCore()?.DEFAULTS).allCaps;
/* Everything on the card that reads from state: the field's caps display, the badge button + its state words, the fit verdict,
   the standalone note. Called after every commit, style change and relayed change; `opts.remote` names units the PLANNER
   just changed, so the card can say so when it is one of them. */
function renderLabelEditorState(opts = {}) {
  if (!labelEdit) return;
  const { unit, inst } = labelEdit;
  const field = $('label-edit-text');
  const committed = cleanLabelText(unit.label);
  // the field shows the committed words unless a draft is being typed; a planner change replaces even a focused field
  // (the planner is the source of truth) and says so for a second
  const remote = Array.isArray(opts.remote) && opts.remote.includes(unit.id);
  if (remote) {
    labelEdit.draft = null; clearTimeout(labelPreviewTimer); field.value = unit.label || ''; setLabelStatus('Changed in the planner', 1200);
    // the card's Undo would now restore words from BEFORE the planner's change, as a new edit - the planner's history owns it
    if (lastLabelEdit && lastLabelEdit.unitId === unit.id) { lastLabelEdit = null; clearTimeout(labelUndoTimer); $('label-edit-undo').classList.add('hidden'); }
  }
  else if (!labelEdit.draft && document.activeElement !== field) field.value = unit.label || '';
  field.classList.toggle('caps', labelCapsOn());
  const text = labelEdit.draft ? cleanLabelText(labelEdit.draft.text) : committed;
  const badge = unit.labelBadge;   // live, never snapshotted into the draft (see refreshLabelText)
  const upload = labelUploadFor(build, unit);
  const cat = labelIcons();
  const btn = $('label-edit-badge');
  const worn = shownBadge(text, badge, build.labelStyle, cat, upload);
  btn.classList.toggle('predicted', !!worn.predicted);
  btn.classList.toggle('set', !worn.predicted && worn.type !== 'none');
  btn.disabled = !committed;
  btn.title = committed ? 'Icon or letter for this label' : 'Type a label first';
  if (worn.upload) { btn.textContent = ''; btn.appendChild(svgMaskEl(upload)); }   // an upload is data: a mask, never markup
  else if (worn.type === 'icon') { const it = cat && cat.find(worn.value); btn.innerHTML = it ? it.svg : '+'; }   // the sha-pinned vendored icon catalog, not data
  else if (worn.type === 'char') btn.textContent = labelCapsOn() ? worn.value.toUpperCase() : worn.value;
  else btn.textContent = '+';
  // a PART label (label-look.js) draws the Label Studio's layout of its part, not these words and this icon: the card says so
  const partLook = !!text && labelLookOf(build, unit, text)?.kind === 'part';
  $('label-edit-part').classList.toggle('hidden', !partLook);
  // the words beside the button name the state for the words on screen - a draft included, so typing shows what Auto would pick
  $('label-edit-badge-state').textContent = !text ? '' : partLook ? 'From the part' : badgeStateText(text, badge, build.labelStyle, cat, upload);
  /* Auto ALWAYS means a guess from the words; putting an uploaded icon back is its own button (ChatGPT's second review via
     Joey). An upload with no icon id is worn while the drawer's badge is ABSENT - the same badge Auto writes - so while
     the label has one, Auto cannot ask for a guess: it waits until another choice has replaced the upload (docked, the planner
     then drops the upload from the label; on its own this page keeps it, and Restore brings it back). Restore is offered only
     on its own: docked, any other choice replaces the upload in the planner too, and the card says so before it happens. */
  const upl = labelUploadOf(build, unit);
  const docked = !!plannerWin();
  const autoBtn = $('label-pick-auto');
  autoBtn.disabled = !!upl && !upl.own && (!!upload || !docked);
  autoBtn.title = !autoBtn.disabled ? 'Guess an icon from the words'
    : upload ? 'This label wears its uploaded icon. Choose an icon, a letter or No icon to replace it; Auto then guesses from the words.'
    : "Auto can't guess while this label keeps an uploaded icon in this page - Restore uploaded icon puts it back.";
  $('label-pick-uprow').classList.toggle('hidden', !(upl && !upload && !docked));
  $('label-pick-upnote').classList.toggle('hidden', !(upload && docked));
  // the generator's own verdict, read off the meshes it built for THIS label
  let fits = true;   // (a part label's own layout decides its fit; its words never print through label-core)
  if (text && !partLook && labelFontReady()) { const t = labelGeometry(text, badge, build.labelStyle, upload, LABEL_TYPE_OF_NODE[inst.cfg.node]); if (t && t.fits === false) fits = false; }
  const fitEl = $('label-edit-fit');
  fitEl.textContent = fits ? '' : 'Won\'t fit, even at the 3 mm minimum';
  fitEl.classList.toggle('hidden', fits);
  $('label-edit-note').classList.toggle('hidden', !!plannerWin());
  for (const b of $('label-pick-icons').querySelectorAll('.le-icon')) b.classList.toggle('on', worn.type === 'icon' && b.dataset.icon === worn.value && !worn.predicted && !worn.upload);
  // no words, no icon (a badge dies with its label): the picker closes with the words instead of offering clicks that do nothing
  if (!committed && labelEdit.picker) toggleIconPicker(false);
  if (labelEdit.picker) renderIconPicker();
}
function setLabelStatus(text, ms) {
  const el = $('label-edit-status');
  clearTimeout(labelStatusTimer);
  el.textContent = text;
  el.classList.toggle('hidden', !text);
  if (text && ms) labelStatusTimer = setTimeout(() => { if (el.textContent === text) { el.textContent = ''; el.classList.add('hidden'); } }, ms);
}
/* A commit: write the unit through editCommit, show it, relay it, offer Undo. `patch` is editCommit's. ONE commit = ONE
   post to the planner; `undo: true` marks the Undo button's own commit, which must not refill the slot it just used (an undo
   of an undo is not offered - the planner's history is the real undo). */
function commitLabelEdit(patch, event, { undo = false } = {}) {
  if (!labelEdit || !build) return;
  const { unit, inst } = labelEdit;
  const before = JSON.stringify([unit.label ?? '', unit.labelBadge ?? null]);
  const prev = editCommit(build, unit.id, patch);
  clearTimeout(labelPreviewTimer);
  labelEdit.draft = null;
  if (JSON.stringify([unit.label ?? '', unit.labelBadge ?? null]) === before) { renderLabelEditorState(); return; }
  if (event === 'label:edit') { if (!labelEdit.tracked) { labelEdit.tracked = true; track(event); } } else if (event) track(event);
  if (!undo) lastLabelEdit = { unitId: unit.id, prev, after: labelSnap(unit), buildId: build.buildId || '' };
  lastLabelPost = { buildId: build.buildId || '', words: cleanLabelText(unit.label) };
  if ($('label-edit-status').textContent.startsWith('Not saved')) setLabelStatus('');   // the rejected note's pointer, or what ✕ left
  refreshLabelText(inst);
  renderLabelEditorState();
  renderOptions();          // the Labels block appears with the first label (and its rows read the style)
  if (!undo) offerLabelUndo();
  syncBuildToPlanner();
}
function offerLabelUndo() {
  const el = $('label-edit-undo');
  el.classList.remove('hidden');
  clearTimeout(labelUndoTimer);
  labelUndoTimer = setTimeout(() => el.classList.add('hidden'), 6000);
}
/* The Undo button. labelUndoPatch decides (release check 2026-10-03, Astra item 4): only the words + badge, only on the drawer
   and build the slot came from, and only while the unit still holds exactly what that commit left - a planner edit, a planner
   undo/redo, a Reset or any later edit since means it would write over a newer change, so it does nothing and says so. The
   patch goes through the same commit path, so it relays like any edit - the words AND the badge in ONE commit, one post (Sol
   01a0fffd, 3), which the planner stores as one edit and one step of its own history. */
function undoLastLabelEdit() {
  $('label-edit-undo').classList.add('hidden');
  const slot = lastLabelEdit; lastLabelEdit = null;
  const patch = labelUndoPatch(slot, build, labelEdit && labelEdit.unit.id);
  if (!patch) { if (slot && labelEdit) setLabelStatus(plannerWin() ? 'Changed since - use the planner\'s Undo' : 'Changed since - nothing to undo', 2000); return; }
  commitLabelEdit(patch, 'label:undo', { undo: true });
}
$('label-edit-undo').onclick = undoLastLabelEdit;
// typing: the draft shows on the 3D label ~350 ms after the last keystroke; the unit is untouched until commit. 350, not
// the design's guessed 120: one cache-miss rebuild MEASURED 65-101 ms with no icon, 86-153 ms with a predicted icon and
// 127-263 ms with a letter badge on the main thread (e2e 1d, 3 runs x 9 strings, laptop, 2026-10-03) - a rebuild in every mid-word pause
// would stall the next keystrokes, so it waits for a real pause (typical key gaps are well under 350 ms)
$('label-edit-text').addEventListener('input', e => {
  if (!labelEdit) return;
  labelEdit.draft = { text: e.target.value };   // the words only - the badge stays the unit's live one
  clearTimeout(labelPreviewTimer);
  labelPreviewTimer = setTimeout(() => { if (labelEdit) { refreshLabelText(labelEdit.inst, labelEdit.draft); renderLabelEditorState(); } }, LABEL_PREVIEW_MS);
});
$('label-edit-text').addEventListener('change', e => commitLabelEdit({ label: e.target.value }, 'label:edit'));
// drop the draft: the field AND the 3D label go back to the committed words (a later blur's `change` then finds nothing to commit)
function revertLabelDraft() {
  if (!labelEdit) return;
  $('label-edit-text').value = labelEdit.unit.label || ''; labelEdit.draft = null; clearTimeout(labelPreviewTimer);
  refreshLabelText(labelEdit.inst); renderLabelEditorState();
}
$('label-edit-text').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
  if (e.key === 'Escape' && labelEdit) { revertLabelDraft(); e.target.blur(); }
});
/* Ctrl+Z / Ctrl+Y (review D2, 2026-10-03). The browser keeps ONE text-undo history per page and it outlives a commit: Ctrl+Z
   after saving a label - with the focus on the page or still in the field - put the OLD words back into the field as a fresh
   draft, and the next blur (a click on the planner's own Undo, say) saved them to the planner as a NEW edit, so that Undo then
   seemed to do nothing. Saved label edits are undone by the planner's Undo (or the card's Undo button); in this page Ctrl+Z
   only throws away typing that is not saved yet, and never reaches words from before the last save. Other fields (the
   filament search, a style number being typed) keep the browser's own undo. */
function labelHistoryGuard(e, kind, inField) {
  e.preventDefault();
  if (!labelEdit) return;
  if (kind === 'undo' && labelEdit.draft && inField) { revertLabelDraft(); return; }
  if (plannerWin()) setLabelStatus('Saved edits undo in the planner', 1600);
}
addEventListener('keydown', e => {
  const kind = historyKeyOf(e);
  if (!kind || IS_PART) return;
  const t = e.target, tag = t && t.tagName ? t.tagName.toLowerCase() : '';
  const editable = tag === 'input' || tag === 'textarea' || tag === 'select' || !!(t && t.isContentEditable);
  if (editable && t.id !== 'label-edit-text') return;
  labelHistoryGuard(e, kind, t && t.id === 'label-edit-text');
}, true);
// the same history reached another way (the context menu's Undo, or Ctrl+Z in another field whose undo step is this one's)
$('label-edit-text').addEventListener('beforeinput', e => {
  if (e.inputType !== 'historyUndo' && e.inputType !== 'historyRedo') return;
  labelHistoryGuard(e, e.inputType === 'historyUndo' ? 'undo' : 'redo', document.activeElement === e.target);
});
// the icon picker: a collapsible section INSIDE the card (never a popover - the generator's positions against a desktop
// column); Auto / No icon / a letter / a search / the generator's icon groups, each collapsible like the generator's own
// menu (2026-10-09, Joey: "collapsable groups"). The open groups are remembered for the visit; the current icon's group and
// every group a search finds something in open by themselves.
const LABEL_ICON_GROUPS_KEY = 'gen2-label-icon-groups';
function openLabelIconGroups() {
  try { const v = JSON.parse(sessionStorage.getItem(LABEL_ICON_GROUPS_KEY) || 'null'); return Array.isArray(v) ? v : null; } catch (e) { return null; }
}
function saveLabelIconGroups(ids) {
  try { sessionStorage.setItem(LABEL_ICON_GROUPS_KEY, JSON.stringify(ids)); } catch (e) { /* storage blocked */ }
}
// An uploaded SVG on screen: a CSS mask over the current colour, so nothing in it is ever parsed into the page or run.
function svgMaskEl(svg) {
  const el = document.createElement('span');
  el.className = 'svg-mask';
  // a lone surrogate (valid JSON, so possible in a build link) would make encodeURIComponent throw (Sol 01a1234d)
  let enc = '';
  try { enc = encodeURIComponent(typeof svg.toWellFormed === 'function' ? svg.toWellFormed() : svg); } catch (e) { /* drawn empty */ }
  const url = `url("data:image/svg+xml;charset=utf-8,${enc}")`;
  el.style.webkitMaskImage = url; el.style.maskImage = url;
  return el;
}
/* The line under the icons: the name of the icon under the pointer or keyboard focus, else what the label wears now (a touch
   screen has no hover: the caption and the state line beside the button name it). */
function labelPickCaption(text) { $('label-pick-caption').textContent = text; }
function resetLabelPickCaption() {
  if (!labelEdit) return labelPickCaption('');
  const st = $('label-edit-badge-state').textContent;
  labelPickCaption(st ? `This label: ${st}` : '');
}
function renderIconPicker() {
  const grid = $('label-pick-icons');
  const cat = labelIcons();
  const q = $('label-pick-search').value;
  const worn = labelEdit && cat ? shownBadge(cleanLabelText(labelEdit.unit.label), labelEdit.unit.labelBadge, build.labelStyle, cat, labelUploadFor(build, labelEdit.unit)) : null;
  const current = worn && worn.type === 'icon' && !worn.predicted && !worn.upload ? worn.value : null;
  const groups = iconGroups(cat, q);   // every icon; a near twin sits beside the drawing it is a twin of
  resetLabelPickCaption();
  if (!groups) { grid.innerHTML = ''; grid.textContent = 'Loading icons…'; return; }
  const curGroup = current && cat.find(current) ? cat.find(current).group : null;
  const searching = !!q.trim();
  const saved = openLabelIconGroups();
  grid.textContent = '';
  if (!groups.length) {
    const none = document.createElement('div');
    none.className = 'le-empty'; none.textContent = 'No icon matches - try another word, or a letter.';
    grid.appendChild(none);
  }
  for (const g of groups) {
    const open = searching || (saved ? saved.includes(g.id) : false) || g.id === curGroup;
    const sec = document.createElement('div');
    sec.className = 'le-group' + (open ? ' open' : '');
    const head = document.createElement('button');
    head.type = 'button'; head.className = 'le-ghead'; head.setAttribute('aria-expanded', String(open));
    const caret = document.createElement('span'); caret.className = 'le-caret'; caret.setAttribute('aria-hidden', 'true'); caret.textContent = '\u25b8';
    const nm = document.createElement('span'); nm.className = 'le-gname'; nm.textContent = g.name;
    const ct = document.createElement('span'); ct.className = 'le-gcount'; ct.textContent = String(g.items.length);
    head.append(caret, nm, ct);
    head.onclick = () => {
      const nowOpen = !sec.classList.contains('open');
      sec.classList.toggle('open', nowOpen); head.setAttribute('aria-expanded', String(nowOpen));
      if (!searching) {
        const ids = new Set(openLabelIconGroups() || []);
        if (nowOpen) ids.add(g.id); else ids.delete(g.id);
        saveLabelIconGroups([...ids]);
      }
    };
    const cells = document.createElement('div');
    cells.className = 'le-cells';
    for (const c of g.items) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'le-icon' + (c.id === current ? ' on' : ''); b.dataset.icon = c.id; b.title = c.name; b.setAttribute('aria-label', c.name);
      b.innerHTML = c.svg;   // the vendored icon catalog's own SVG strings (sha-pinned code, not user data)
      const nm = document.createElement('span'); nm.className = 'le-iname'; nm.textContent = c.name;   // shown on touch screens (viewer.css)
      b.appendChild(nm);
      const say = () => labelPickCaption(c.id === current ? `${c.name} (this label's icon)` : c.name);
      b.addEventListener('pointerenter', say); b.addEventListener('focus', say);
      b.addEventListener('pointerleave', resetLabelPickCaption); b.addEventListener('blur', resetLabelPickCaption);
      b.onclick = () => { commitLabelEdit({ labelBadge: { type: 'icon', value: c.id } }, 'label:badge:icon'); };
      cells.appendChild(b);
    }
    sec.append(head, cells);
    grid.appendChild(sec);
  }
  const ch = $('label-pick-char');
  if (document.activeElement !== ch) ch.value = labelEdit && cleanLabelBadge(labelEdit.unit.labelBadge)?.type === 'char' ? labelEdit.unit.labelBadge.value : '';
}
function toggleIconPicker(open) {
  if (!labelEdit) return;
  labelEdit.picker = open ?? !labelEdit.picker;
  $('label-edit-picker').classList.toggle('hidden', !labelEdit.picker);
  $('label-edit-badge').setAttribute('aria-expanded', String(labelEdit.picker));
  if (labelEdit.picker) { $('label-pick-search').value = ''; renderIconPicker(); }
}
$('label-edit-badge').onclick = () => toggleIconPicker();
$('label-pick-search').addEventListener('input', () => renderIconPicker());
$('label-pick-auto').onclick = () => commitLabelEdit({ labelBadge: null }, 'label:badge:auto');
$('label-pick-upload').onclick = () => {
  const up = labelEdit && labelUploadOf(build, labelEdit.unit);
  if (up) commitLabelEdit({ labelBadge: up.own }, 'label:badge:upload');
};
$('label-pick-none').onclick = () => commitLabelEdit({ labelBadge: { type: 'none' } }, 'label:badge:none');
const useLetter = () => { const v = $('label-pick-char').value; if (cleanLabelBadge({ type: 'char', value: v })) commitLabelEdit({ labelBadge: { type: 'char', value: v } }, 'label:badge:char'); };
$('label-pick-use').onclick = useLetter;
$('label-pick-char').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); useLetter(); } });
$('label-edit-picker').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); toggleIconPicker(false); $('label-edit-badge').focus(); } });
/* The planner REFUSED this page's last post: it names a build the planner has left (a popped-out window still on build A after
   the planner tab moved to build B - review D5, release check 2026-10-03, Astra item 2). Nothing was saved, so nothing may look
   saved: the card drops its Undo and says "Not saved", and a note at the top of the stage says why, quotes the words that did not
   reach the planner (they stay on the 3D label and in the field too), and offers "Load the planner's build" - the viewerReady
   handshake, which makes the planner send its current build here. */
function noteRelayRejected(d) {
  if (!rejectionIsMine(build, d)) return;
  trackOnce('relay:rejected');
  const words = lastLabelPost && lastLabelPost.buildId === d.buildId ? lastLabelPost.words : '';
  relayRejected = { buildId: d.buildId, words };
  lastLabelEdit = null; clearTimeout(labelUndoTimer); $('label-edit-undo').classList.add('hidden');
  if (labelEdit) setLabelStatus(LABEL_REJECTED_STATUS);
  $('relay-rejected-text').textContent = 'This window shows an older build than the planner, so the planner did not save your last change.';
  $('relay-rejected-words').textContent = words ? `Your words: \u201c${words}\u201d` : '';
  $('relay-rejected-words').classList.toggle('hidden', !words);
  $('relay-rejected-load').classList.remove('hidden');
  $('relay-rejected').classList.remove('hidden');
}
// after a layout lands: once this page holds another build than the refused one, the note stops offering a reload (and goes
// away when there are no words to keep)
function syncRelayRejected() {
  if (!relayRejected || !build || build.buildId === relayRejected.buildId) return;
  if (labelEdit && $('label-edit-status').textContent.startsWith('Not saved')) setLabelStatus('');
  if (!relayRejected.words) { closeRelayRejected(); return; }
  $('relay-rejected-text').textContent = 'This window now shows the planner\'s current build. Your change was not saved.';
  $('relay-rejected-load').classList.add('hidden');
}
function closeRelayRejected() {
  relayRejected = null; $('relay-rejected').classList.add('hidden');
  // the card must not keep pointing at a note that is gone - it still was not saved
  if (labelEdit && $('label-edit-status').textContent === LABEL_REJECTED_STATUS) setLabelStatus('Not saved');
}
$('relay-rejected-load').onclick = () => {
  const w = plannerWin();
  if (!w || w.closed) { $('relay-rejected-text').textContent = 'The planner window is closed - open the 3D view from the planner again.'; $('relay-rejected-load').classList.add('hidden'); return; }
  plannerRelay.post({ gen2: 'viewerReady' });
};
$('relay-rejected-close').onclick = closeRelayRejected;
// a build id that names another build: drop the message whole, say so once in the console, count it once
function noteBuildMismatch(o) {
  if (!labelMismatchWarned) { labelMismatchWarned = true; console.warn(`[relay] buildOptions for build ${o.buildId} ignored - this page shows ${build.buildId}`); }
  trackOnce('relay:build-mismatch');
}

canvas.addEventListener('pointerdown', e => {
  if (grab) return;   // a press while a target holds the gesture (a second finger, another button) is nothing: not a tap, not a claim (Sol 01a1b227)
  downXY = [e.clientX, e.clientY];
  /* a tap target may CLAIM the press (setTapTargets' optional onDown, 2026-11-06: the parts drawer's wall drag in 3D): it
     answers a handler { move(ray, e), up(e) } and the gesture is its until that pointer and button release, the orbit held
     off as for the carry and the release never read as a tap */
  if (tapTargets && tapTargets.onDown && e.button === 0 && !carry && !eraser) {
    const h = tapTargets.onDown(rayAt(e), e);
    if (h) { grab = { h, pointerId: e.pointerId, button: e.button }; downXY = null; controls.enabled = false; try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic event */ } }
  }
});
let grab = null;   // { h: the target's handler, pointerId, button } while a target holds the gesture
function rayAt(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  return ray;
}
canvas.addEventListener('pointermove', e => { if (grab && e.pointerId === grab.pointerId) grab.h.move(rayAt(e), e); });
// the pointer that pressed, and (for a mouse) the button that pressed, end it; another finger's lift or another button's click does not
const endGrab = (e) => {
  if (!grab || e.pointerId !== grab.pointerId || (e.type === 'pointerup' && e.button !== grab.button)) return;
  const g = grab; grab = null; controls.enabled = true;
  try { canvas.releasePointerCapture(e.pointerId); } catch { /* already released */ }
  g.h.up(e);
};
canvas.addEventListener('pointerup', endGrab); canvas.addEventListener('pointercancel', endGrab);
canvas.addEventListener('lostpointercapture', e => { if (grab && e.pointerId === grab.pointerId) endGrab({ pointerId: e.pointerId, type: 'pointercancel', button: grab.button }); });   // the capture gone (a dialog, a menu): the gesture ends as a cancel, never as a release
canvas.addEventListener('pointerup', e => {
  // the Build workspace's carry (phase 3) ends on release wherever the pointer is: a drop on a spot, else a cancel
  if (carry) { if (!(e.button === 0 || e.pointerType === 'touch')) return; if (endCarry(true)) return; }   // only the button that picked it up ends it; another button's release mid-carry does nothing
  // The cover and outro are PRESENTATION pages (box art / end-credits cinema) —
  // taps there must not identify parts: a stray cover click used to raycast the
  // model and ISOLATE a faceplate underneath the cover chrome (Joey's official-
  // kit repro, 2026-07-23 — latent on every cover; the telephoto framing makes
  // a face-on plate the likeliest hit). Orbit/zoom stay free; identify starts
  // with the instruction pages.
  // part-preview measure is the ONE tap path allowed past the cover guard —
  // identify stays inert there (cur is 0 by design), but the measure pill is
  // a deliberate mode the user switched on (2026-08-20, the site's expanded
  // inspection view)
  if ((PAGES[cur]?.cover || PAGES[cur]?.outro) && !(IS_PART && measure.on)) return;
  if (!downXY || Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]) > TAP_PX) return;
  // a TAP, never an orbit's release (Sol 01a132aa): a spot places, the eraser removes - the Build workspace's overlays
  if (spotSpec) {
    const g = spotAt(e);
    if (g) {
      if (e.pointerType === 'touch' && spotChosen !== g) { chooseSpot(g); return; }   // first tap: show the ghost, offer Place / Cancel (a refused cell: its reason)
      const sp = g.userData.spot; if (sp.kind === 'no' && spotChosen === g) return;   // a second tap on a refused cell keeps its reason up (2026-10-20)
      chooseSpot(null); if (spotSpec.onPick) spotSpec.onPick(sp); return;
    }
    if (spotChosen) { chooseSpot(null); return; }   // a tap elsewhere clears a choice
  }
  if (eraser) { const id = unitAtEvent(e); if (id != null) eraser(id); return; }
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(
    ((e.clientX - r.left) / r.width) * 2 - 1,
    -((e.clientY - r.top) / r.height) * 2 + 1
  ), camera);
  // faceplate isolation: only the plate + its dressing are tappable (mid-fade
  // parts are still technically visible — anything else counts as empty space)
  const pickable = tapParts();
  const hits = ray.intersectObjects(pickable.map(i => i.group), true);
  if (measure.on) { // measure mode swallows taps: surface point, not part identity
    // on a plate boot the slab is a legitimate target too — free points on the
    // plate SURFACE, measured manually (never claimed as an edge-clearance
    // result; that precision is a future automatic callout)
    const targets = pickable.map(i => i.group);
    if (IS_PART && plateStage.group) targets.push(plateStage.group.children[0]);
    const mhits = ray.intersectObjects(targets, true);
    if (mhits.length) addMeasurePoint(mhits[0].point);
    else clearMeasure(); // empty tap wipes the current measurement (stay in mode)
    return;
  }
  // a tap target nearer than the build takes the tap (setTapTargets: the Done room's spools on the Colors stage)
  if (tapTargets && tapTargets.onTap(ray, hits.length ? hits[0].distance : Infinity, e)) return;
  if (!hits.length) { setSelected(null); return; }
  const at = instances.get(instanceIdOf(hits[0].object));
  setSelected(at ? at.cfg.id : null, at && regionPick ? regionNear(e, at, hits[0].object) : undefined);
});
/* the parts a tap may pick: what is on screen, less the props (a mug, the K-cups) and what faceplate isolation set aside */
function tapParts() {
  return [...instances.values()].filter(i => i.group.visible && !i.cfg.prop && (!fpFocus.id || i.cfg.id === fpFocus.id || fpFocus.mates.has(i.cfg.id)));
}
function instanceIdOf(o) { while (o && !o.userData.instanceId) o = o.parent; return o ? o.userData.instanceId : null; }
/* A THIN REGION IS HIT FROM NEAR IT: the grip's accent is a strip about 6 px tall on a 1440 px screen and 3 on a phone, inside a
   grip of about 95 and 21 (measured at the arrival view, 2026-12-22). A pointer this close to it on the same part means it.
   Looked for at half the reach too, or a 3 px strip half a pixel away is stepped over; and only where it can be seen, not
   behind another part (Sol 01a2a13d). The strip alone is cast against first: the whole build only once it is in line. */
const THIN_ZONES = new Set(['GRIP ACCENT']), THIN_REACH_PX = 4;
function regionNear(e, inst, mesh) {
  const zone = mesh.userData.zone || '', thin = THIN_ZONES.has(zone) ? [] : [...THIN_ZONES].flatMap(z => regionMeshes(inst, z));
  if (!thin.length) return zone;
  for (const px of [THIN_REACH_PX / 2, THIN_REACH_PX]) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    castAt({ clientX: e.clientX + dx * px, clientY: e.clientY + dy * px });
    if (!ray.intersectObjects(thin, false).length) continue;
    const h = ray.intersectObjects(tapParts().map(i => i.group), true)[0];
    if (h && thin.includes(h.object)) return h.object.userData.zone;
  }
  return zone;
}
/* { inst, zone } a tap here would select, or null: nothing, or a spool of the room in front of the build (tapTargets.covers) */
function regionAtEvent(e) {
  castAt(e);
  const h = ray.intersectObjects(tapParts().map(i => i.group), true)[0];
  if (!h || (tapTargets && tapTargets.covers && tapTargets.covers(ray, h.distance))) return null;
  const inst = instances.get(instanceIdOf(h.object));
  return inst ? { inst, zone: regionNear(e, inst, h.object) } : null;
}
/* THE TAP TARGETS (2026-10-26, the Done room's spools on the Colors stage; Joey: "what if i could select a spool and change
   it's color"): { onTap(ray, buildDistance, event), onDown?(ray, event) } or null. The owner casts the ray against its own scene (what hides
   its targets is its to know: Sol 01a17823, a mug in front of a spool) and returns true when the tap was its, which then
   selects nothing; false, and the build's nearest hit selects as ever. */
let tapTargets = null;
function setTapTargets(t) { tapTargets = t || null; }

/* ---- the parts drawer (M2, 2026-11-05; docs/parts-drawer/SPEC.md "Planner integration") ------------------------
   What the Build workspace's parts drawer editor (js/parts-drawer/editor.js) needs of the stage, and nothing the
   workspace could do itself: a generated body in a drawer's place, the rest of the build ghosted, a camera framed on
   the open drawer, and the selection outline on objects of the workspace's own. All of it is a no-op until called, so a
   page without the flag runs exactly as before. */
function drawerInstanceOf(unitId) { return unitInstances(unitId).find(i => typeByNode[i.cfg.node] === 'Drawer') || null; }
/* `geometry` (a BufferGeometry in the drawer's own frame: x centred on the outside, up y, the front +z, the frame the GLB
   has) stands in for the drawer's GLB meshes, which are hidden; null puts the GLB back. The stand-in wears the Drawer
   material, so it is painted, outlined and shaded like the part it replaces. A rebuild of the instances drops it; the
   workspace sets it again after every update. Returns the drawer's group, or null when the unit has no drawer. */
function setDrawerBody(unitId, geometry) {
  const d = drawerInstanceOf(unitId); if (!d) return null;
  const g = d.group;
  const old = g.getObjectByName('parts-body');
  if (old && geometry && old.geometry === geometry) return g;   // already wearing it
  if (old) { g.remove(old); }
  let caster = false, layers = null;
  g.traverse(o => {
    if (!o.isMesh || o === old) return;
    if (geometry) { if (o.visible) { o.visible = false; o.userData.partsHidden = true; } if (o.castShadow) caster = true; if (layers === null) layers = o.layers.mask; }
    else if (o.userData.partsHidden) { o.visible = true; delete o.userData.partsHidden; }
  });
  if (geometry) {
    const m = new THREE.Mesh(geometry, baseMatFor('Drawer'));
    m.name = 'parts-body'; m.castShadow = caster || !!(old && old.castShadow); m.receiveShadow = true;
    m.userData.zone = '';
    if (layers !== null) m.layers.mask = layers;   // a unit outlined before its body arrived keeps the outline on the body (the selection layer rides the GLB meshes' mask; Sol 01a1ad82)
    g.add(m);
  }
  markShadowDirty(); invalidateFrame();
  return g;
}
const drawerGroupOf = (unitId) => { const d = drawerInstanceOf(unitId); return d ? d.group : null; };
/* every other unit's parts in one translucent ghost material (the brief's "fades to a faint ghost on one shared
   material"), their shadows off; null restores them. A rebuild restores them by itself (new meshes). */
let isolated = null;
const ghostMats = {};
function ghostMat() {
  const dark = stageTheme !== 'light';
  const key = dark ? 'dark' : 'light';
  if (!ghostMats[key]) ghostMats[key] = new THREE.MeshBasicMaterial({ color: dark ? 0xc9cde0 : 0x5a5c66, transparent: true, opacity: dark ? 0.12 : 0.14, depthWrite: false });
  return ghostMats[key];
}
function isolateUnit(unitId) {
  if (isolated != null) {
    for (const inst of instances.values()) inst.group.traverse(o => { if (o.isMesh && o.userData.ghostedMat) { o.material = o.userData.ghostedMat; delete o.userData.ghostedMat; if (o.userData.ghostedCast) { o.castShadow = true; delete o.userData.ghostedCast; } } });
    isolated = null;
  }
  if (unitId != null) {
    const mat = ghostMat();
    for (const inst of instances.values()) {
      if (unitOf(inst) === unitId || !inst.group.visible) continue;
      inst.group.traverse(o => { if (o.isMesh && !o.userData.ghostedMat) { o.userData.ghostedMat = o.material; o.material = mat; if (o.castShadow) { o.castShadow = false; o.userData.ghostedCast = true; } } });
    }
    isolated = unitId;
  }
  markShadowDirty(); invalidateFrame();
}
/* the camera on a unit's OPEN drawer from above and in front (a top-down 3/4), fitted to the free region; the preset it
   leaves is kept, and endFrameUnit returns to it. Reduced motion snaps. */
let framedFrom = null;
function frameUnit(unitId, { centreX = 0.5 } = {}) {   // centreX: where across the canvas (0..1) the drawer should sit (the editor: the middle of the free region between its panels, 2026-11-06)
  const d = drawerInstanceOf(unitId); if (!d) return false;
  const open = basePos(d, false); open.z += drawerStop();
  const box = new THREE.Box3().setFromObject(d.group).translate(d.group.position.clone().negate());   // the drawer's own box
  if (box.isEmpty()) return false;
  const target = box.getCenter(new THREE.Vector3()).add(open);
  const R = box.getSize(new THREE.Vector3()).length() / 2;
  if (!framedFrom) framedFrom = { preset: curCamPreset, override: camOverride };
  const r = fitDistanceFor(R * 1.12, 40);
  const p = THREE.MathUtils.degToRad(36), t = THREE.MathUtils.degToRad(14);
  const pos = new THREE.Vector3(r * Math.sin(p) * Math.sin(t), r * Math.cos(p), r * Math.sin(p) * Math.cos(t)).add(target);
  if (centreX !== 0.5) {   // camera and target slide sideways together, so the drawer lands at centreX instead of the middle
    const nx = 2 * centreX - 1, half = r * Math.tan(THREE.MathUtils.degToRad(40) / 2) * (canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const shift = new THREE.Vector3().subVectors(target, pos).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(nx * half);
    pos.sub(shift); target.sub(shift);
  }
  setCamOverride(false);
  const my = ++camTweenToken;
  const p0 = camera.position.clone(), t0 = controls.target.clone(), fov0 = camera.fov, fov1 = 40;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const at = (k) => { camera.position.lerpVectors(p0, pos, k); controls.target.lerpVectors(t0, target, k); if (fov0 !== fov1) { camera.fov = fov0 + (fov1 - fov0) * k; camera.updateProjectionMatrix(); } invalidateFrame(); };
  if (still) { at(1); return true; }
  tween({ duration: 700, onUpdate: k => { if (my === camTweenToken) at(k); } });
  return true;
}
function endFrameUnit() {
  if (!framedFrom) return;
  const { preset } = framedFrom; framedFrom = null;
  if (preset) tweenCamera(preset, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600, true);
}
/* the two-rim selection outline around objects of the caller's (meshes on the selection layer alone are drawn by nothing
   else); null clears it. setSelected and a rebuild clear it too, as they clear the unit outline. */
function setOutlineObjects(list) {
  if (!list || !list.length) { clearSelOutline(); return; }
  showSelOutline(list.map(group => ({ group })));
}
// the nearest visible part of the build along a ray (Infinity: none), for an owner's hover that must not see through it
function buildHitDistance(r) { const h = r.intersectObjects([...instances.values()].filter((i) => i.group.visible).map((i) => i.group), true); return h.length ? h[0].distance : Infinity; }

/* ---- editing overlays for the Build workspace (phase 3): spots, flags, the carry, the eraser ----------------
   All of it lives in one group outside `instances`, so the BOM, the callouts, measuring, shadows, AO and the
   reflection never see it (the passes skip userData.ghost like the tabletop ghosts). The workspace decides WHAT is
   valid (the planner's rules); the stage only draws it and reports the pick. */
const editGroup = new THREE.Group(); editGroup.name = 'edit-overlays'; scene.add(editGroup);
const SPOT_COLORS = { add: 0xffcf5a, need: 0xff5a5a, hover: 0x5ad67a, no: 0x8a8f98, nohover: 0xb4b8c0, swap: 0x4f9dff, swaphover: 0x2f7ff0 };   // swap: a replace spot (2026-12-03), blue: it takes units away, so never the placing green   // no: a refused cell (2026-10-20), a bar for a plus, never the green
let spotSpec = null, spotHover = null, flagHelpers = [], carry = null, dragSpec = null, eraser = null, eraseHelper = null, eraseId = null;
function disposeObj(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material && !c.isSprite) c.material.dispose(); }); }   // sprite materials share the marker textures
/* a cell's place in the world comes from a case the scene already holds: 88 mm per column, 28 mm per half row from it.
   Heights are compared as half-rows ABOVE THE MOUNT FRAME (the generator's own normalisation), because the caller's
   grid can differ from this record's (the store's tabletop grid tracks the build; the kit file's does not):
   `rows` is the caller's grid height in half-rows, so a spot's bottom = rows - (y + hh). */
function spotWorld(sp, w, hh, rows) {
  if (!build) return null;
  let ref = null;
  for (const [id, i] of instances) {
    const m = /^case(\d+)$/.exec(id); if (!m || !i.group) continue;
    const uid = caseOwnerMap().get(+m[1]); const u = build.placed.find(p => p.id === uid);
    if (u) { ref = { i, u }; break; }
  }
  if (!ref) return null;
  ref.i.group.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(ref.i.group);
  const depth = box.max.z - box.min.z, zc = (box.min.z + box.max.z) / 2;
  const cx = ref.i.group.position.x + ((sp.x + w / 2) - (ref.u.x + ref.u.w / 2)) * 88;
  const stageRows = build.gridH * 2, callerRows = rows || stageRows;
  const refIdx = stageRows - (ref.u.y + ref.u.hh), spotIdx = callerRows - (sp.y + hh);   // half-rows above the frame
  const bottom = ref.i.group.position.y + (spotIdx - refIdx) * 28;
  return { x: cx, y: bottom + hh * 28 / 2, z: zc, depth };
}
/* a "+" on the top and front faces of a box, so it reads as "add" from the usual camera angles */
function plusMark(w, h, d, opacity = 0.85) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, depthTest: false });
  const L = Math.min(w, h, d) * 0.45, t = Math.max(1.6, Math.min(w, h, d) * 0.1);
  const top1 = new THREE.Mesh(new THREE.BoxGeometry(L, 1.2, t), mat), top2 = new THREE.Mesh(new THREE.BoxGeometry(t, 1.2, L), mat);
  top1.position.y = top2.position.y = h / 2 + 0.6;
  const fr1 = new THREE.Mesh(new THREE.BoxGeometry(L, t, 1.2), mat), fr2 = new THREE.Mesh(new THREE.BoxGeometry(t, L, 1.2), mat);
  fr1.position.z = fr2.position.z = d / 2 + 0.6;
  [top1, top2, fr1, fr2].forEach(m => { m.renderOrder = 999; m.userData.ghost = true; g.add(m); });
  return g;
}
/* A SPOT is a small marker at the centre of the cell it names (Astra: quiet targets, never volumes that overlap and hide
   the build) plus a full-size translucent ghost of the unit that shows only for the hovered or chosen spot. The marker
   is drawn through everything (no depth test) so it is never lost behind a drawer; the ghost is the volume. */
const SPOT_MARK = 26;   // mm, the marker's world size (it always faces the camera)
/* A MARKER IS A BUTTON (the UI review, 2026-12-25): 26 mm is 14 to 18 px on a phone with a whole build in the picture, and
   it shrinks as the build grows. So it keeps a least size on SCREEN (32 px for a finger, 24 for a mouse), taken as each
   frame is drawn, so it holds while the camera moves. It stops growing at what its nearest neighbour leaves it AS SEEN NOW: a row
   turned away from the camera closes up on screen, and there it goes back toward 26 mm. `cap` (mm) is a slot's own size. SPOT_REACH is how far beside a marker a press still counts as on it. */
const SPOT_PX = { touch: 32, mouse: 24 }, SPOT_REACH = { touch: 22, mouse: 12 };
const fingers = () => matchMedia('(pointer: coarse)').matches;   // the pointer, not the layout: a mouse in a narrow window keeps the mouse's size
const _spotV = new THREE.Vector3();
function sizeMarker(renderer, scene, cam) {
  if (!cam.isPerspectiveCamera) return;
  const seen = (o) => _spotV.setFromMatrixPosition(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
  const p = seen(this), z = -p.z, x = p.x / z, y = p.y / z; if (!(z > 0)) return;
  let room = Infinity;   // mm at this marker's depth, to the nearest other one as the camera sees them
  for (const g of editGroup.children) { const o = g.userData.spot && g.userData.marker; if (!o || o === this) continue; const q = seen(o); if (q.z < 0) room = Math.min(room, Math.hypot(q.x / -q.z - x, q.y / -q.z - y) * z); }
  const mmPerPx = 2 * z / (cam.projectionMatrix.elements[5] * (canvas.clientHeight || 1));
  const mm = Math.max(SPOT_MARK, Math.min((fingers() ? SPOT_PX.touch : SPOT_PX.mouse) * mmPerPx, 0.95 * room, this.parent.userData.cap || Infinity));
  if (Math.abs(mm - this.scale.x) < 0.05) return;
  this.scale.set(mm, mm, 1); this.updateMatrixWorld(true);   // this frame's own size: the matrix is read right after this
}
const spotTextures = {};
function spotTexture(hex, glyph = 'plus') {   // a round control with a white plus (or a bar, for a refused cell), drawn once per colour and glyph
  const key = hex + ':' + glyph;
  if (spotTextures[key]) return spotTextures[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  c.beginPath(); c.arc(64, 64, 58, 0, Math.PI * 2); c.fillStyle = '#' + hex.toString(16).padStart(6, '0'); c.fill();
  c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = 12; c.lineCap = 'round';
  c.beginPath();
  if (glyph === 'swap') {   // two arrows, one each way: this spot replaces what is under it (2026-12-03)
    c.lineWidth = 10; c.moveTo(36, 50); c.lineTo(90, 50); c.moveTo(78, 38); c.lineTo(90, 50); c.lineTo(78, 62);
    c.moveTo(92, 78); c.lineTo(38, 78); c.moveTo(50, 66); c.lineTo(38, 78); c.lineTo(50, 90);
  } else { if (glyph === 'plus') { c.moveTo(64, 34); c.lineTo(64, 94); } c.moveTo(34, 64); c.lineTo(94, 64); }
  c.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  spotTextures[key] = t; return t;
}
const spotGlyph = (sp) => (sp && sp.kind === 'no' ? 'bar' : sp && sp.kind === 'swap' ? 'swap' : 'plus');
function spotBox(w, hh, world, color, glyph = 'plus') {
  const d = Math.max(20, world.depth - 6);
  const spot = new THREE.Group();
  spot.position.set(world.x, world.y, world.z);
  const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: spotTexture(color, glyph), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  marker.scale.set(SPOT_MARK, SPOT_MARK, 1); marker.renderOrder = 998; marker.userData.ghost = true; marker.userData.marker = true;
  marker.onBeforeRender = sizeMarker;
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(w * 88 - 6, hh * 28 - 6, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: glyph === 'bar' ? 0.18 : 0.3, depthWrite: false }));
  ghost.renderOrder = 997; ghost.userData.ghost = true; ghost.visible = false;
  ghost.add(new THREE.LineSegments(new THREE.EdgesGeometry(ghost.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthTest: false })));
  spot.add(marker, ghost);
  spot.userData.marker = marker; spot.userData.ghost = ghost;
  return spot;
}
/* spec: { spots: [{ x, y, w?, hh?, kind?: 'add' | 'need' | 'no' }], w, hh, rows, onPick(spot), onChoose?(spot | null), onHover?(spot | null) } | null -
   a 'no' spot is a refused cell (2026-10-20): drawn muted with a bar, never placed (confirmSpot refuses it); onPick/onChoose/onHover tell the workspace to say why.
   `rows` is the caller's grid height in half-rows. On touch a first tap CHOOSES a spot (its ghost shows, onChoose fires,
   the workspace offers Place / Cancel), a second tap on the same marker places; on a mouse, hover shows the ghost and
   a click places. */
let spotChosen = null;
function setSpots(spec) {
  if (spotChosen && spotSpec && spotSpec.onChoose) spotSpec.onChoose(null);   // a rebuild ends a pending choice, and says so (Sol 01a132ce)
  for (const o of [...editGroup.children].filter(o => o.userData.spot)) { editGroup.remove(o); disposeObj(o); }
  spotHover = null; spotChosen = null; spotSpec = spec || null;
  if (spec) for (const sp of spec.spots) {
    const w = sp.w || spec.w, hh = sp.hh || spec.hh;
    const world = spotWorld(sp, w, hh, spec.rows); if (!world) break;
    const g = spotBox(w, hh, world, SPOT_COLORS[sp.kind || 'add'], spotGlyph(sp));
    // a replace spot's ghost stands where units are: drawn over them, or the units would hide it (2026-12-03)
    if (sp.kind === 'swap') { g.userData.ghost.material.depthTest = false; g.userData.ghost.material.opacity = 0.38; }
    g.userData.spot = sp; if (spec.quiet) g.userData.cap = Math.min(w * 88, hh * 28); editGroup.add(g);   // nothing armed: a red slot's marker stays inside its slot, off the units beside it
  }
  // the armed size's spots, ghosts included, in the picture (makeRoom, re-test N7) - never while a drag shows its drop spots
  const spotsBox = new THREE.Box3();
  if (spec && !carry) for (const o of editGroup.children) if (o.userData.spot) spotsBox.expandByObject(o);
  if (!spotsBox.isEmpty()) makeRoom('spots', spotsBox); else fitExtras.spots = null;
  invalidateFrame();
}
function spotStyle() {
  for (const g of editGroup.children) {
    if (!g.userData.spot) continue;
    const sp = g.userData.spot, hov = spotHover === g, chosen = spotChosen === g;
    // a refused cell never turns the placing green: its hover is a lighter grey
    const col = hov || chosen ? (sp.kind === 'no' ? SPOT_COLORS.nohover : sp.kind === 'swap' ? SPOT_COLORS.swaphover : SPOT_COLORS.hover) : SPOT_COLORS[sp.kind || 'add'];
    g.userData.marker.material.map = spotTexture(col, spotGlyph(sp));
    g.userData.ghost.material.color.setHex(col);
    g.userData.ghost.visible = hov || chosen;
    g.userData.marker.visible = !(hov || chosen);
  }
  invalidateFrame();
}
function chooseSpot(g) {
  if (spotChosen === g) return;
  spotChosen = g; spotStyle();
  if (spotSpec && spotSpec.onChoose) spotSpec.onChoose(g ? g.userData.spot : null);
}
/* the marker of the spot `sp` ({ x, y, kind }), chosen as a first tap does (Build's placing by keyboard); false when the stage does not show it (a rebuild) */
function chooseSpotAt(sp) {
  const g = editGroup.children.find((o) => { const q = o.userData.spot; return q && q.x === sp.x && q.y === sp.y && q.kind === sp.kind; });
  if (g) { spotHover = null; chooseSpot(g); }   // one ghost: a mouse left resting on another marker does not keep its own
  return !!g;
}
function confirmSpot() { const g = spotChosen; if (!g || !spotSpec) return false; const sp = g.userData.spot; if (sp.kind === 'no') return false; chooseSpot(null); if (spotSpec.onPick) spotSpec.onPick(sp); return true; }
function castAt(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
}
/* the spot whose centre is nearest the pointer on screen, within `reach` px of it. Every spot counts, the hovered one too:
   its own marker is hidden while its ghost shows, and leaving it out would drop the hover it had just taken */
function nearSpot(e, reach) {
  const r = canvas.getBoundingClientRect(); let best = null, at = reach;
  for (const g of editGroup.children) {
    if (!g.userData.spot) continue;
    const c = g.userData.marker.getWorldPosition(_spotV).project(camera); if (c.z > 1) continue;
    const d = Math.hypot(r.left + (c.x + 1) / 2 * r.width - e.clientX, r.top + (1 - c.y) / 2 * r.height - e.clientY);
    if (d <= at) { at = d; best = g; }
  }
  return best;
}
/* `exact`: only what is under the pointer itself (a press that might be the start of a drag of the unit behind it) */
function spotAt(e, exact = false) {
  if (!spotSpec) return null;
  castAt(e);
  editGroup.updateMatrixWorld(true);   // markers added since the last frame have no world matrix yet (the loop idles while hidden)
  // only what is on screen is a target: the marker, or the ghost while it stands in for it (Sol 01a1330b: a hidden ghost is a hit area with no control shown)
  // The "+" markers come FIRST (Joey 2026-10-16: with a 2W ghost showing, moving onto the neighbouring "+" did not move
  // the green box - the hovered spot's ghost is large, covered the neighbours' markers and caught the ray). A visible
  // marker under the pointer wins; the ghost only holds the hover where no marker is.
  const markers = [], ghosts = [];
  for (const g of editGroup.children) if (g.userData.spot) (g.userData.ghost.visible ? ghosts.push(g.userData.ghost) : markers.push(g.userData.marker));
  const hm = ray.intersectObjects(markers, false);
  // beside a marker counts as on it. A finger is asked first, before the ghost: a chosen spot's ghost covers its neighbours
  // and there is no hover to clear it. A mouse is asked last: while it is on the ghost, the ghost keeps it
  const touch = e.pointerType === 'touch' || fingers();
  const near = exact || spotSpec.quiet ? null : nearSpot(e, touch ? SPOT_REACH.touch : SPOT_REACH.mouse);
  // on a marker, the nearest centre has the pointer, the hovered one's included (its own marker is hidden). Two squares can share a
  // corner (a row seen from the side), and there the hover went back and forth between them
  if (hm.length) return nearSpot(e, Infinity) || hm[0].object.parent;
  if (touch && near) return near;
  const hg = ray.intersectObjects(ghosts, false);
  return hg.length ? hg[0].object.parent : near;
}
/* a short orange pulse around units, for what gravity just moved (Astra: show which units moved) */
let pulseHelpers = [], pulseTimer = 0;
function pulseUnits(ids, ms = 1500) {
  clearTimeout(pulseTimer);   // a pulse that follows another within its window must not be cut short by it (Sol 01a132ce)
  for (const h of pulseHelpers) { editGroup.remove(h); disposeObj(h); } pulseHelpers = [];
  for (const id of ids || []) {
    const box = unitBox(id); if (box.isEmpty()) continue;
    box.expandByScalar(3);
    const h = new THREE.Box3Helper(box, 0xff8a40); h.material.depthTest = false; h.material.transparent = true; h.renderOrder = 999; h.userData.ghost = true;
    editGroup.add(h); pulseHelpers.push(h);
  }
  invalidateFrame();
  if (pulseHelpers.length) pulseTimer = setTimeout(() => { for (const h of pulseHelpers) { editGroup.remove(h); disposeObj(h); } pulseHelpers = []; invalidateFrame(); }, ms);
}
function instanceAtEvent(e) {
  castAt(e);
  const pick = [...instances.values()].filter(i => i.group.visible);
  const hits = ray.intersectObjects(pick.map(i => i.group), true);
  if (!hits.length) return null;
  let o = hits[0].object; while (o && !o.userData.instanceId) o = o.parent;
  return o ? instances.get(o.userData.instanceId) || null : null;
}
function unitAtEvent(e) { const i = instanceAtEvent(e); return i ? unitOf(i) : null; }
/* amber dashed outlines around the units the issue card names (the brief: dashed amber, never orange) */
function setFlags(ids) {
  for (const h of flagHelpers) { editGroup.remove(h); disposeObj(h); } flagHelpers = [];
  for (const id of ids || []) {
    const box = unitBox(id); if (box.isEmpty()) continue;
    box.expandByScalar(2.5);
    const h = new THREE.Box3Helper(box, 0xe3a21a);
    h.geometry = h.geometry.toNonIndexed();
    h.material = new THREE.LineDashedMaterial({ color: 0xe3a21a, dashSize: 8, gapSize: 5, depthTest: false, transparent: true });
    h.computeLineDistances();
    h.renderOrder = 997; h.userData.ghost = true;
    editGroup.add(h); flagHelpers.push(h);
  }
  invalidateFrame();
}
/* WHERE A CASE MAY FLEX (2026-12-03, js/rules/flex.js; redesigned 2026-12-04 after the design critique): a caution, so
   not the issue card's dashed box but a solid PRESSURE BAR on the edge that takes the load (the case's front top edge on a
   tabletop, its bottom edge hanging) and a round badge with a down-chevron at each place a wall from the unit beyond
   presses on the span. Both carry a dark keyline so they read on any drawer colour, and the level shows twice: colour
   (yellow-green, amber, red - never orange, which means selected) and the bar's height (3, 4, 5 mm).
   marks: [{ id, side: 'top' | 'bottom', at: [fraction of the case's width, ...], level: 'slight' | 'likely' | 'severe' }] */
const FLEX_COLORS = { slight: 0xc3dc4e, likely: 0xf5b83d, severe: 0xf0525a };
const FLEX_BAR_MM = { slight: 3, likely: 4, severe: 5 };
const flexBadges = {};
function flexBadgeTexture(level) {   // a disc in the level's colour, a dark ring, a chevron pointing down (rotated per side by the sprite)
  if (flexBadges[level]) return flexBadges[level];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  c.beginPath(); c.arc(64, 64, 54, 0, Math.PI * 2); c.fillStyle = '#' + FLEX_COLORS[level].toString(16).padStart(6, '0'); c.fill();
  c.lineWidth = 9; c.strokeStyle = 'rgba(16,17,20,0.9)'; c.stroke();
  c.strokeStyle = level === 'severe' ? '#ffffff' : '#1d1e20'; c.lineWidth = 13; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(38, 52); c.lineTo(64, 78); c.lineTo(90, 52); c.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  flexBadges[level] = t; return t;
}
let flexHelpers = [];
function setFlexMarks(marks) {
  // a badge's material is its own (its texture is shared): disposeObj leaves sprite materials alone for the spot markers
  for (const h of flexHelpers) { editGroup.remove(h); if (h.isSprite) h.material.dispose(); else disposeObj(h); } flexHelpers = [];
  for (const m of marks || []) {
    // the CASE's box, not the unit's: a drawer's handle stands proud of the front and would float the mark in front of it (Sol 01a23f14)
    let box = unitPartBox(m.id, ['Case', 'CaseExtender']); if (box.isEmpty()) box = unitBox(m.id); if (box.isEmpty()) continue;
    const lv = FLEX_COLORS[m.level] ? m.level : 'slight', col = FLEX_COLORS[lv], bh = FLEX_BAR_MM[lv];
    const y = m.side === 'bottom' ? box.min.y + bh / 2 + 0.5 : box.max.y - bh / 2 - 0.5, z = box.max.z + 1.5;
    const len = Math.max(10, box.max.x - box.min.x - 10);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, bh, 1.5), new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, toneMapped: false }));
    bar.position.set((box.min.x + box.max.x) / 2, y, z);
    const key = new THREE.LineSegments(new THREE.EdgesGeometry(bar.geometry), new THREE.LineBasicMaterial({ color: 0x101114, transparent: true, opacity: 0.9, depthTest: false }));
    key.renderOrder = 998;   // after its own bar, or the bar's fill covers the keyline (Terra 01a23f77)
    bar.add(key);
    const parts = [bar];
    for (const f of m.at || []) {
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: flexBadgeTexture(lv), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      badge.scale.set(17, 17, 1);
      badge.material.rotation = m.side === 'bottom' ? Math.PI : 0;   // the chevron points into the case
      badge.position.set(box.min.x + f * (box.max.x - box.min.x), m.side === 'bottom' ? box.min.y : box.max.y, z + 1);
      parts.push(badge);
    }
    for (const h of parts) { h.renderOrder = 997; h.userData.ghost = true; editGroup.add(h); flexHelpers.push(h); }
  }
  invalidateFrame();
}
/* the eraser: a red box under the cursor, a click hands the unit to the callback */
function eraseBox(id) {
  if (eraseHelper) { editGroup.remove(eraseHelper); disposeObj(eraseHelper); eraseHelper = null; }
  eraseId = id;
  if (id != null) {
    const box = unitBox(id);
    if (!box.isEmpty()) { box.expandByScalar(2); const h = new THREE.Box3Helper(box, 0xf06c5f); h.material.depthTest = false; h.renderOrder = 999; h.userData.ghost = true; editGroup.add(h); eraseHelper = h; }
  }
  invalidateFrame();
}
function setEraser(cb) { eraser = cb || null; eraseBox(null); canvas.style.cursor = ''; }
/* the carry: pointerdown on the dragged unit lifts a white ghost of it; it snaps to the nearest valid spot within
   reach on screen (the workspace supplies the spots when the press starts), else rides the camera plane; release on
   a spot drops it there. Orbit is off for the duration. */
// { unitId, any?, spots(unitId): [{x,y}] | Promise, onStart?(unitId), onDrop(spot, unitId), onCancel() }
// `any` (Joey 2026-10-16: "I'm trying to left click and drag a unit but it does nothing"): with a mouse or pen ANY unit
// can be picked up, selected or not; a finger still drags only the selected unit, so touching the model orbits it
function setDrag(spec) { dragSpec = spec || null; }
canvas.addEventListener('pointerdown', e => {
  if (!dragSpec || e.button !== 0 || carry || eraser || grab) return;   // not while a tap target holds the gesture (a second finger on a wall drag)
  if (spotSpec && spotAt(e, true)) return;   // a "+" under the pointer is a placement, not a unit to pick up (they sit on units)
  const id = unitAtEvent(e); if (id == null) return;
  if (id !== dragSpec.unitId && !(dragSpec.any && e.pointerType !== 'touch')) return;
  const box = unitBox(id); if (box.isEmpty()) return;
  controls.enabled = false;
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const m = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
  m.position.copy(c); m.renderOrder = 1000; m.userData.ghost = true;
  m.visible = false;   // shown once the pointer moves (dragMove): a click flashes nothing
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false })));
  editGroup.add(m);
  carry = { id, mesh: m, origin: c.clone(), moved: false, start: [e.clientX, e.clientY], snap: null };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* no capture */ }
});
function dragMove(e) {
  if (!carry) return;
  if (!carry.moved && Math.hypot(e.clientX - carry.start[0], e.clientY - carry.start[1]) < 4) return;
  if (!carry.moved) {
    // picked up only once it MOVES: a plain click stays a click (it selects, and the placing spots stay). The placing
    // "+" go at once and the move targets replace them BEFORE this move snaps (Terra 01a146a2: a quick one-move drag
    // could not snap, and could snap to a stale placing spot); an async list is matched to THIS carry by its token
    const id = carry.id, tok = carry.tok = (carry.tok || 0) + Math.random();
    if (dragSpec && dragSpec.onStart) dragSpec.onStart(id);
    setSpots(null);
    const show = (spots) => { if (!carry || carry.tok !== tok) return; const u = build.placed.find(p => p.id === id); if (u) setSpots({ spots: spots || [], w: u.w, hh: u.hh, rows: dragSpec.rows }); };
    const got = dragSpec ? dragSpec.spots(id) : [];
    if (Array.isArray(got)) show(got); else Promise.resolve(got).then(show);
  }
  carry.moved = true;
  const r = canvas.getBoundingClientRect();
  let best = null, bd = Infinity;
  for (const g of editGroup.children) {
    if (!g.userData.spot) continue;
    const p = g.position.clone().project(camera); if (!(p.z > -1 && p.z < 1)) continue;
    const sx = r.left + (p.x + 1) / 2 * r.width, sy = r.top + (1 - p.y) / 2 * r.height;
    const d = Math.hypot(sx - e.clientX, sy - e.clientY); if (d < bd) { bd = d; best = g; }
  }
  const snap = best && bd <= 70 ? best : null;
  if (snap !== spotHover) { spotHover = snap; spotStyle(); }
  if (carry.mesh) carry.mesh.visible = !snap;   // on a spot the spot's own ghost stands in for the carried box
  carry.snap = snap;
  if (snap) carry.mesh.position.copy(snap.position);
  else {
    castAt(e);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), carry.origin);
    const hit = new THREE.Vector3(); if (ray.ray.intersectPlane(plane, hit)) carry.mesh.position.copy(hit);
  }
  invalidateFrame();
}
function endCarry(drop) {
  if (!carry) return false;
  const { snap, moved, id } = carry;
  editGroup.remove(carry.mesh); disposeObj(carry.mesh); carry = null; controls.enabled = true;
  if (moved) setSpots(null);   // a click that never moved leaves the spots as they were
  if (drop && moved && snap && dragSpec && dragSpec.onDrop) dragSpec.onDrop(snap.userData.spot, id);
  else if (moved && dragSpec && dragSpec.onCancel) dragSpec.onCancel();
  invalidateFrame();
  return moved;
}
/* the hover watch (the Labels workspace's preview while placing): while on, every pointer move names the unit under the
   pointer through opts.onHover(unitId | null), once per change; off, nothing is cast. Never on touch (no hover there). */
let hoverWatch = false, hoverId = null;
/* 'part' (the Colors panel, 2026-12-22): the part TYPE under the pointer, opts.onHover(unitId, type). One cast a frame at most,
   none while a button is down (an orbit), and a slow cast (a big build) rests ten times as long as it took. */
let partHover = { type: null, at: 0, queued: null };
function hoverPart(e) {
  const first = !partHover.queued; partHover.queued = e;
  if (first) requestAnimationFrame(function look() {
    const rest = partHover.at - performance.now();
    if (rest > 0) { setTimeout(look, rest); return; }   // resting: the newest move is still looked at, after it
    const ev = partHover.queued; partHover.queued = null;
    if (hoverWatch !== 'part' || typeof opts === 'undefined' || !opts.onHover) return;
    let hit = null; const over = ev.type === 'pointermove' && ev.pointerType !== 'touch' && !ev.buttons;
    if (over) {
      const t = performance.now();
      const at = build ? regionAtEvent(ev) : null; hit = at ? at.inst : null;
      if (regionPick) setHoverRegion(at ? { id: hit.cfg.id, zone: at.zone } : null);
      const took = performance.now() - t; if (took > 4) partHover.at = t + took * 11;
    }
    if (!over) setHoverRegion(null);
    const type = hit ? typeByNode[hit.cfg.node] || null : null;
    if (type === partHover.type) return;
    partHover.type = type; opts.onHover(hit ? unitOf(hit) : null, type);
  });
}
function watchHover(on) {
  hoverWatch = on === 'part' ? 'part' : !!on;
  if (hoverWatch !== 'part') { partHover.type = null; setHoverRegion(null); }
  if (!hoverWatch && hoverId != null) { hoverId = null; if (typeof opts !== 'undefined' && opts.onHover) opts.onHover(null); }
}
function hoverAt(e) {
  if (hoverWatch === 'part') { hoverPart(e || { type: 'pointerleave' }); return; }
  if (!hoverWatch || typeof opts === 'undefined' || !opts.onHover) return;
  const id = e && e.pointerType !== 'touch' && build ? unitAtEvent(e) : null;
  if (id === hoverId) return;
  hoverId = id; opts.onHover(id);
  if (!carry && !eraser) canvas.style.cursor = id != null ? 'pointer' : '';
}
canvas.addEventListener('pointermove', e => {
  if (carry) { dragMove(e); return; }
  if (eraser) { const id = unitAtEvent(e); if (id !== eraseId) eraseBox(id); canvas.style.cursor = id != null ? 'pointer' : ''; return; }
  if (spotSpec && e.pointerType !== 'touch') { const g = spotAt(e); if (g !== spotHover) { spotHover = g; spotStyle(); canvas.style.cursor = g ? 'pointer' : ''; if (spotSpec.onHover) spotSpec.onHover(g ? g.userData.spot : null); } }   // onHover: the workspace says why a refused cell is refused (2026-10-20)
  hoverAt(e);
});
canvas.addEventListener('pointerleave', () => { if (spotHover) { spotHover = null; spotStyle(); canvas.style.cursor = ''; if (spotSpec && spotSpec.onHover) spotSpec.onHover(null); } hoverAt(null); });   // a hovered spot ends with the pointer leaving the canvas (Sol 01a15b70)
canvas.addEventListener('pointercancel', () => endCarry(false));
canvas.addEventListener('contextmenu', e => {
  // a touch or pen HOLD arrives as a contextmenu (the system's long-press): held still it opens the menu, as on a phone;
  // a hold that became a drag never does (Joey 2026-10-16: holding brought the menu up instead of moving the unit)
  if (carry) { if (carry.moved) { e.preventDefault(); return; } endCarry(false); }
  if (grab) { e.preventDefault(); return; }   // nor while a tap target holds the gesture: the menu took the capture, and the release never came back (2026-11-06)
  if (typeof opts === 'undefined' || !opts.onContext || !build) return;
  const id = unitAtEvent(e); if (id == null) return;
  e.preventDefault(); opts.onContext({ unitId: id, x: e.clientX, y: e.clientY });
});
/* ---- product-faithful previews (phase 3; Astra's standing requirement, DECISIONS.md 2026-10-12) ---------------
   One unit of the asked size, fill, faceplate family, handle and drawer variant, built by the real generator and
   drawn from the real GLBs with the SAME shared materials the model wears (so a filament pick, the dark-stage
   palette and the plate finish all follow), rendered once into an offscreen target and cached as a PNG data URL.
   Lit, tone-mapped and encoded as the stage draws the model on the current tier (drawThumb), so the colours match too.
   A front view for comparing faceplate styles; a slight three-quarter where depth or grip shape matters. Covers,
   rails, feet, QuickLocks and stoppers are left out: the preview is the unit, not the kit around it. */
const THUMB_TYPES = new Set(['Case', 'CaseExtender', 'Drawer', 'Faceplate', 'Accent', 'Label', 'Handle', 'ShelfInsert', 'ShelfLip']);
const thumbCache = new Map();
let thumbScene = null, thumbCam = null, thumbRT = null, thumbRig = null;
function paletteSig() { return Object.keys(manifest.colors || {}).sort().map(k => k + '=' + activeHex(k)).join(',') + '|' + stageTheme + '|' + (useCustom ? 1 : 0) + '|' + JSON.stringify(overrides); }
/* a preview's spec with its defaults filled in, the handle variant it wears and its cache key. The quality tier is in the
   key: it decides the light rig, the environment and the tone mapping a preview is drawn with, as the model is. */
function thumbSpec(opts = {}) {
  const { fill = 'decor', w = 1, hh = 2, faceStyle = build.faceStyle, handleStyle = build.handleStyle, doorStyle = build.doorStyle, variant = null, lip = null, view = 'front', size = 384, frame = 'unit', fit = 1.08, unitId = null } = opts;
  const handle = opts.handle || (activeHandleStyle && activeHandleStyle.planner === handleStyle ? activeHandleStyle : null);
  const sig = paletteSig(), tier = quality;
  const key = JSON.stringify([build.length, fill, w, hh, faceStyle, handleStyle, doorStyle, variant, lip, view, size, frame, fit, unitId, handle && handle.node, build.buildPlate, partPlatesSig(), sig, tier]);
  return { fill, w, hh, faceStyle, handleStyle, doorStyle, variant, lip, view, size, frame, fit, unitId, handle, sig, tier, key };
}
async function renderThumb(opts = {}) {
  if (!build) return null;
  const s = thumbSpec(opts);
  if (thumbCache.has(s.key)) return thumbCache.get(s.key);
  const job = drawThumb(s).then(thumbPng);
  thumbCache.set(s.key, job);
  job.catch(() => thumbCache.delete(s.key));
  return job;
}
/* one preview drawn, uncached: { width, height, pixels (RGBA, GL rows bottom-up), box (the unit's bounds where it was
   built, as two arrays), cam (the camera it was seen from) }. The box and the camera are for thumbModel. `plain` draws
   into the ordinary render target the previews used before 2026-10-18: the measured control, never a control's choice. */
async function drawThumb(s, { plain = false } = {}) {
  const { fill, w, hh, faceStyle, handleStyle, doorStyle, variant, lip, view, size, frame, fit, unitId, handle, sig, tier } = s;
  const gridH = Math.max(1, Math.ceil(hh / 2));
  const unit = { id: 1, x: 0, y: gridH * 2 - hh, w, hh, fill, shelves: 0 };
  if (variant) unit.variant = variant; if (lip) unit.lip = lip;
  const rec = { mount: 'tabletop', length: build.length, printer: 'any', customBed: { x: null, y: null }, spaceW: null, spaceH: null, faceStyle, doorStyle: doorStyle || build.doorStyle, handleStyle, wallStagger: false, backCover: false, feet: 'tpu', buildPlate: build.buildPlate, removedStoppers: [], gridW: w, gridH, placed: [unit], nextId: 2 };
  const gen = generateManifest(rec);
  if (!gen.manifest) throw new Error((gen.errors || []).join(' · ') || 'no preview');
  const m = gen.manifest;
  for (const part of m.parts) { if (!typeByNode[part.node]) typeByNode[part.node] = part.type; if (!partInfoByNode[part.node]) partInfoByNode[part.node] = part; }
  // a model with no parts-list row of its own names its type on the instance (a cabinet hinge's claws: the hinge prints as one part, billed on its body)
  for (const inst of m.instances) { if (inst.type && !typeByNode[inst.node]) typeByNode[inst.node] = inst.type; if (inst.prop) propTypes.add(inst.type); }
  /* nodeAlias (generate.js): a node drawn as PART of a billed one takes that part's type and info. Without it an
     unbilled node has no type, adoptTemplate throws and the mount fails naming the model - which is exactly how the
     Push-Click fold halves first failed (2026-12-18). */
  for (const [node, target] of Object.entries(m.nodeAlias || {})) {
    if (!typeByNode[node] && typeByNode[target]) typeByNode[node] = typeByNode[target];
    if (!partInfoByNode[node] && partInfoByNode[target]) partInfoByNode[node] = partInfoByNode[target];
  }
  const keep = m.instances.filter(c => THUMB_TYPES.has(typeByNode[c.node]));
  if (handle && !typeByNode[handle.node]) typeByNode[handle.node] = 'Handle';   // a variant the build has never worn (applyHandleStyle does the same)
  const nodes = [...new Set(keep.map(c => c.node).concat(handle ? [handle.node] : []))];
  const missing = [];
  await Promise.all(nodes.filter(n => !templates[n]).map(async node => {
    try { const gltf = await loader.loadAsync(partUrl(node)); templates[node] = adoptTemplate(gltf.scene, typeByNode[node] || 'Handle', node); }
    catch (e) { missing.push(node); }
  }));
  if (missing.length) throw new Error('part models missing: ' + missing.join(', '));
  await firstDrawn();
  if (paletteSig() !== sig) throw new Error('palette changed while loading');   // the shared materials now wear another palette: this key must not cache them (Sol 01a132de)
  if (quality !== tier) throw new Error('quality tier changed while loading');   // and the light, the environment and the tone mapping another tier's
  if (!thumbScene) {
    thumbScene = new THREE.Scene();
    // the stage's lights, placed where the stage places them (the strengths are set per tier below)
    thumbRig = { hemi: new THREE.HemisphereLight(0xffffff, 0x8a8f98, 1.1), sun: new THREE.DirectionalLight(0xffffff, 1.6), fill: new THREE.DirectionalLight(0xffffff, 0.5) };
    thumbRig.sun.position.set(300, 600, 400); thumbRig.fill.position.set(-400, 200, -300);
    thumbScene.add(thumbRig.hemi, thumbRig.sun, thumbRig.fill);
    thumbCam = new THREE.PerspectiveCamera(22, 4 / 3, 1, 6000);
  }
  /* lit as the stage lights the model on this tier (applyQuality): the rig's strengths with the workspace's fill boost, and
     the studio environment where the tier has one. The tier's own numbers, not the live lights': the outro animates those. */
  const rig = rigFor(tier);
  thumbRig.hemi.intensity = rig.hemi; thumbRig.sun.intensity = rig.sun; thumbRig.fill.intensity = rig.fill;
  thumbScene.environment = QUALITY[tier].env ? studioEnv() : null;
  const group = new THREE.Group();
  for (const c of keep) {
    let node = c.node, pos = c.pos;
    if (handle && typeByNode[c.node] === 'Handle') {   // the handle VARIANT in use lives outside the generator (applyHandleStyle)
      const fp = keep.find(x => x.rides && x.rides === c.rides && typeByNode[x.node] === 'Faceplate');
      node = handle.node;
      if (fp && templates[fp.node]) pos = [c.pos[0], fp.pos[1] + (faceplateHeightOf(fp.node) - handle.h) / 2 - 0.5, fp.pos[2] + nodeDepth(fp.node) / 2 + handle.d / 2];
    }
    const g = templates[node].clone(true);
    g.userData.node = node;
    g.position.set(pos[0], pos[1], pos[2]);
    const rot = c.rot || [0, c.yaw || 0, 0];
    g.rotation.set(THREE.MathUtils.degToRad(rot[0]), THREE.MathUtils.degToRad(rot[1]), THREE.MathUtils.degToRad(rot[2]));
    const t = typeByNode[node], mt = materialTypeOf(t, node);   // the palette's type, and the material's (a door's own, materialFor)
    g.traverse(o => { if (o.isMesh) { const z = o.userData.zone || ''; const ov = unitId != null ? overrideFor(unitId, zoneKey(t, z)) : null; o.material = ov ? overrideMatFor(zoneKey(mt, z), ov, z, false) : baseMatFor(mt, z); o.castShadow = false; o.receiveShadow = false; } });
    group.add(g);
  }
  thumbScene.add(group); group.updateWorldMatrix(true, true);
  let box = new THREE.Box3().setFromObject(group);
  const bounds = [box.min.toArray(), box.max.toArray()];
  if (frame === 'handle') {   // Astra: frame the handle, with just enough plate behind it for context
    const hb = new THREE.Box3();
    for (const g of group.children) if (typeByNode[g.userData.node] === 'Handle') hb.expandByObject(g);
    if (!hb.isEmpty()) { const hs = hb.getSize(new THREE.Vector3()); hb.expandByVector(new THREE.Vector3(hs.x * 0.35 + 6, hs.y * 0.9 + 10, 0)); box = hb; }
  }
  const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const W = size, H = Math.round(size * 3 / 4);
  if (!thumbRT || thumbRT.width !== W || thumbRT.height !== H || !!thumbRT.isXRRenderTarget === plain) {
    if (thumbRT) thumbRT.dispose();
    thumbRT = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true });
    thumbRT.texture.colorSpace = THREE.SRGBColorSpace;   // the output transform the canvas gets, so the PNG matches the screen (Sol 01a132de)
    /* ⚠ FLAGGED AS AN XR TARGET AND STORED AS RGBA8, or the preview is not the model. three r185 tone-maps only the screen
       and XR targets, and an ordinary target writes the working colour space: on the tone-mapped tiers (Balanced and up;
       Very High is the default) the previews sat a median 17 to 31 of 255 off the model (PREVIEW-FIDELITY.md, 2026-10-18).
       The flag gives a target the screen's tone mapping and its texture's colour space; RGBA8 storage keeps the sRGB
       texture from being stored as SRGB8_ALPHA8, whose hardware encode would encode it a second time (the Colors step-2
       gate, STEP2-GATE.md). The flag is internal to three ("TODO Remove this when possible", three.module.js line 14372):
       the e2e case "Build: a product preview matches the model ..." pins the match, with the ordinary target as control. */
    if (!plain) { thumbRT.isXRRenderTarget = true; thumbRT.texture.internalFormat = 'RGBA8'; }
  }
  thumbCam.aspect = W / H; thumbCam.updateProjectionMatrix();
  const fovV = THREE.MathUtils.degToRad(thumbCam.fov), fovH = 2 * Math.atan(Math.tan(fovV / 2) * thumbCam.aspect);
  const dir = (view === 'front' ? new THREE.Vector3(0, 0.1, 1) : new THREE.Vector3(0.6, 0.35, 1)).normalize();
  const fitW = view === 'front' ? sz.x : sz.x * 0.85 + sz.z * 0.55;
  const dist = Math.max((sz.y / 2) / Math.tan(fovV / 2), (fitW / 2) / Math.tan(fovH / 2)) * fit + (frame === 'handle' ? 0 : sz.z / 2);
  thumbCam.position.copy(c).add(dir.multiplyScalar(dist)); thumbCam.lookAt(c); thumbCam.updateMatrixWorld(true);
  const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  renderer.setRenderTarget(thumbRT); renderer.setClearColor(0x000000, 0); renderer.clear();
  renderer.render(thumbScene, thumbCam);
  const px = new Uint8Array(W * H * 4);
  renderer.readRenderTargetPixels(thumbRT, 0, 0, W, H, px);
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha);
  thumbScene.remove(group);
  invalidateFrame();
  const cam = { position: thumbCam.position.toArray(), quaternion: thumbCam.quaternion.toArray(), fov: thumbCam.fov, aspect: thumbCam.aspect, near: thumbCam.near, far: thumbCam.far };
  return { width: W, height: H, pixels: px, box: bounds, cam };
}
function thumbPng({ width: W, height: H, pixels: px }) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx2 = cv.getContext('2d'); const img = ctx2.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // GL rows run bottom-up
  ctx2.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}
/* THE PREVIEW AGAINST THE MODEL (debug-only; PREVIEW-FIDELITY.md, 2026-10-18). The live unit `unitId`, its preview parts
   alone (every other object hidden but the lights), drawn through the screen's own path - renderer.render into the
   canvas, so its tone mapping and output encoding - at a drawn preview's size, from the camera that preview `r` was seen
   from, moved onto the live unit. RGB as the screen shows it, over the stage colour; alpha the unit's silhouette, from a
   second draw over a transparent clear. GL rows bottom-up, like drawThumb's pixels. A test-only frame, redrawn at once. */
function thumbModel(r, unitId) {
  const parts = [...instances.values()].filter(i => unitOf(i) === unitId && THUMB_TYPES.has(typeByNode[i.cfg.node]) && i.group.visible && !i.styleHidden);
  if (!parts.length) throw new Error('unit ' + unitId + ' has no preview parts on the stage');
  const box = new THREE.Box3();
  for (const i of parts) { i.group.updateWorldMatrix(true, true); box.expandByObject(i.group); }
  const built = new THREE.Box3(new THREE.Vector3().fromArray(r.box[0]), new THREE.Vector3().fromArray(r.box[1]));
  const d = box.getSize(new THREE.Vector3()).sub(built.getSize(new THREE.Vector3()));
  if (Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)) > 0.5) throw new Error('unit ' + unitId + ' on the stage is not the previewed unit: its bounds differ by ' + d.toArray().map(v => v.toFixed(1)).join(', ') + ' mm');
  const cam = new THREE.PerspectiveCamera(r.cam.fov, r.cam.aspect, r.cam.near, r.cam.far);
  cam.position.fromArray(r.cam.position).add(box.getCenter(new THREE.Vector3()).sub(built.getCenter(new THREE.Vector3())));
  cam.quaternion.fromArray(r.cam.quaternion); cam.updateMatrixWorld(true);
  const keep = new Set(parts.map(i => i.group)), hidden = [];
  for (const o of scene.children) if (o.visible && !o.isLight && !keep.has(o)) { o.visible = false; hidden.push(o); }
  const { width: W, height: H } = r, out = new Uint8Array(W * H * 4);
  const prevRT = renderer.getRenderTarget(), prevSize = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
  const prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha(), prevBg = scene.background;
  const shadowNeeds = renderer.shadowMap.needsUpdate;
  try {
    // the drawing buffer at the preview's size WITHOUT touching the pixel ratio (the relief's band limit is per device
    // pixel); the half pixel keeps the floor three takes from landing one short
    renderer.setSize((W + 0.5) / pr, (H + 0.5) / pr, false);
    if (renderer.domElement.width !== W || renderer.domElement.height !== H) throw new Error('the drawing buffer is ' + renderer.domElement.width + 'x' + renderer.domElement.height + ', not ' + W + 'x' + H);
    renderer.shadowMap.needsUpdate = false;   // the stage's shadow map as it stands, not one of the lone unit
    renderer.setRenderTarget(null); renderer.clear();
    renderer.render(scene, cam);
    const gl = renderer.getContext();
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, out);
    // and once more over a transparent clear: that alpha is the unit's silhouette, and it replaces the stage colour's 255s
    const sil = new Uint8Array(W * H * 4);
    scene.background = null; renderer.setClearColor(0x000000, 0);
    renderer.clear(); renderer.render(scene, cam);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, sil);
    for (let i = 3; i < out.length; i += 4) out[i] = sil[i];
  } finally {
    for (const o of hidden) o.visible = true;
    scene.background = prevBg; renderer.setClearColor(prevClear, prevAlpha);
    renderer.shadowMap.needsUpdate = shadowNeeds;
    renderer.setSize(prevSize.x, prevSize.y, false); renderer.setRenderTarget(prevRT);
    invalidateFrame();
  }
  return out;
}
/* ---- LOOK CARDS: the whole build wearing a look, offscreen (the Colors plan's step 2, 2026-10-18; debug-only) ---------
   The gallery (step 3) wants every card to show THIS build in a look, and the plan's review asked for that to be MEASURED
   before anything is built on it (D:\Claude - Output\colors-presets-2026-10-17\STEP2-GATE.md). So this is a probe:
   - a snapshot of the finished build (the instances visible after the last step, at rest, styleHidden ones left out) is
     cloned once per manifest into its own scene, with the stage's light rig as it stands and its environment;
   - each look swaps materials on the clones: clones of the live materials (cloneMaterial: the same program), never
     newPartMaterial, which registers live handles by key; resolved the way materialFor and activeHex paint;
   - it renders into its own target, flagged as an XR one and stored as RGBA8: the only way three.js r185 tone-maps a
     render target and writes its texture's colour space, so a card takes the screen's program parameters and matches it
     (measured, STEP2-GATE.md: an ordinary target missed the tone mapping, median 28 of 255 off on Very High; the XR flag
     with sRGB storage encoded twice, because setupFrameBufferTexture still stores an sRGB colour texture as SRGB8_ALPHA8,
     median 73 off; XR with RGBA8 storage, median 0). `isXRRenderTarget` is internal to three.js, so the gate's e2e case
     pins the match and an upgrade that breaks it fails there;
   - no invalidateFrame: the main view's accumulation and the idle gate are not woken per card.
   The clones die with the base materials (purgeLookCards beside purgeOverrideMats and dropStaleAxisMaterials). */
function purgeLookCards() {   // (its state is declared beside overrideMats: the purges can run before this line has)
  for (const m of lookMats.values()) m.dispose();
  lookMats.clear();
  lookItems = null;   // the next card re-snapshots (its clones still point at the dead materials)
}
function lookSnapshot() {
  if (lookItems && lookRev === sceneRev) return;
  lookScene = new THREE.Scene();
  lookRig = { hemi: hemi.clone(), sun: sun.clone(), fill: fill.clone() };   // positions and colours; the strengths follow the tier (lookCard)
  lookScene.add(lookRig.hemi, lookRig.sun, lookRig.fill);
  lookCam = lookCam || new THREE.PerspectiveCamera(40, 4 / 3, 1, 20000);
  lookItems = []; lookBox = new THREE.Box3();
  const last = afterState[afterState.length - 1];
  for (const inst of instances.values()) {
    if (!last || !last.visible.has(inst.cfg.id) || inst.styleHidden) continue;
    const g = inst.group.clone(true);   // geometry shared, label text included
    g.position.copy(basePos(inst, false)); g.visible = true;
    if (g.children[0]) { g.children[0].position.set(0, 0, 0); g.children[0].rotation.set(0, 0, 0); }   // no lift, no open drawer
    lookScene.add(g);
    const t = typeByNode[inst.cfg.node], uid = inst.cfg.planned ? null : unitOf(inst);
    const mt = materialTypeOf(t, inst.cfg.node);   // the material's type: a cabinet door's own (materialFor)
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; lookItems.push({ mesh: o, type: t, mt, zone: o.userData.zone || '', uid, alt: !!inst.alt, inst }); } });
    g.updateWorldMatrix(true, true); lookBox.expandByObject(g);
  }
  lookRev = sceneRev;
}
function lookMaterialFor(look, it) {
  const key = zoneKey(it.type, it.zone);   // the palette's key, which a look is filed by
  const mt = it.mt || it.type, mkey = zoneKey(mt, it.zone);   // the material's: a door's own pose (materialFor)
  if (colorLocked(key) || stripeHexOfKey(key) || stripeMeaningOfKey(key)) return (it.alt && !it.zone) ? altMatFor(mt) : baseMatFor(mt, it.zone);   // a stripe is no look's: the live material (its spool, or its own colour)
  const colors = look.colors || {}, over = look.over || {};
  const o = it.uid != null ? over[it.uid] : null;
  const up = paletteParentOf(key);   // a zone its body, a cabinet hinge or latch the QuickLocks (activeHex)
  const f = (o ? (o[key] || (up && !colors[key] && o[up]) || null) : null)
    || colors[key] || (up && !manifest.colors[key] ? colors[up] : null) || null;
  const picked = !!(f && f.hex);   // a filament pick, named or not (altLerp's test is the pick, not its name)
  const hex = picked ? f.hex : identificationHex(key), label = picked ? (f.name || null) : null;
  const alt = !picked && it.alt && !it.zone;   // the identification palette lightens alternate tiles; a filament never does
  const k = mkey + '|' + hex + '|' + (label || '') + '|' + (picked ? finishKey(f) : '') + (picked ? '' : '|id') + (alt ? '|alt' : '');
  let m = lookMats.get(k);
  if (!m) {
    m = cloneMaterial((it.alt && !it.zone) ? altMatFor(mt) : baseMatFor(mt, it.zone));
    m.color.set(hex);
    if (alt) m.color.lerp(new THREE.Color('#ffffff'), ALT_LIGHTEN);
    applyFinish(m, specOf(mkey, picked ? f : null));
    lookMats.set(k, m);
  }
  // a Chevron face in the look's strip mix: its own arrangement, as the stage draws it (materialFor)
  const s = it.zone === 'FACE' && it.inst ? stripsFor(it.inst, colors, over, true) : null;
  if (s) { const pk = stripPartKey(it.inst), row = stripRowOf(pk); rollStrips(s.k, row, pk, it.inst.cfg.node); return mixMatFor(m, row, s.k, s.hexes, stripTag(s), stripFins(it.inst, s.fils)); }
  return m;
}
/* one card: { width, height, pixels (RGBA, GL rows bottom-up), ms: { draw, read }, programs }. `compare` also renders the
   live scene from the same camera for the gate's fidelity check: true into a second target of the same kind, 'canvas' into
   the canvas itself at the card's size (the screen's own path: tone mapping and output encoding; a test-only frame,
   redrawn at once). `xr` and `linear` default to the measured winner; the gate turns them off to show why.
   The DRAWS run one at a time (the snapshot and the look materials are shared), each into a target of its own from a small
   pool; the READBACK of each card is awaited on its own, so the gallery's cards overlap on the GPU instead of each waiting
   for the one before it to come back (step 3, 2026-10-18: a readback fence took 50 to 190 ms a card while the live view
   was settling, so a serial gallery filled at one card per 25 to 66 ms). `sync` reads back at once instead. */
const lookPool = [];   // { rt, busy }: a card's target stays busy until its pixels are back
const LOOK_POOL_MAX = 12;
function lookTarget(width, height, samples, xr, linear) {
  const fits = (e) => e.rt.width === width && e.rt.height === height && e.rt.samples === samples && !!e.rt.isXRRenderTarget === xr && !!e.rt.lookLinear === linear;
  let e = lookPool.find(x => !x.busy && fits(x));
  if (!e) {
    if (lookPool.length >= LOOK_POOL_MAX) { const i = lookPool.findIndex(x => !x.busy); if (i < 0) return null; lookPool[i].rt.dispose(); lookPool.splice(i, 1); }   // a free target of another size gives way
    const n = new THREE.WebGLRenderTarget(width, height, { depthBuffer: true, samples });
    n.texture.colorSpace = THREE.SRGBColorSpace;
    if (xr) n.isXRRenderTarget = true;
    if (linear) { n.texture.internalFormat = 'RGBA8'; n.lookLinear = true; }   // (a render target has no userData)
    lookPool.push(e = { rt: n, busy: false });
  }
  e.busy = true;
  return e;
}
function lookCard(look, opts = {}) {
  const drawn = lookQueue.then(() => lookCardDraw(look, opts));
  lookQueue = drawn.catch(() => {});
  return drawn.then((d) => (d ? lookCardRead(d) : null));
}
/* THE CARDS DRAW WITH THE STAGE'S OWN PROGRAMS (2026-12-22). Whether a light casts is part of every program, and the cards' lights
   never cast: on a stage with shadows (the Room, a light Neutral) each part material needed a second program for the cards
   alone, and the page waited for it at a card's first draw (on the A5000, 1 to 1.5 s each, three for the Holographic plate). So
   the cards' lights cast when the stage's do, and nothing else changes: no card mesh casts or receives (receiveShadow is a
   uniform), no map is drawn for them, and the stage's own request for a shadow render is put back, or the first card after a
   change would answer it with nothing. THE STAGE'S OWN MAP IS LENT TO THEM, unread: with none, three r185 binds a texture a
   shadow sampler may not read, the driver refuses the draw and the card is empty (measured). Before the stage has drawn one the
   cards' lights do not cast, as they never did. */
function lookLights() {
  for (const [l, live] of [[lookRig.hemi, hemi], [lookRig.sun, sun], [lookRig.fill, fill]]) l.intensity = live.intensity;
  for (const [l, live] of [[lookRig.sun, sun], [lookRig.fill, fill]]) { const map = (live.castShadow && live.shadow && live.shadow.map) || null; l.castShadow = !!map; if (l.shadow) { l.shadow.map = map; l.shadow.autoUpdate = false; l.shadow.needsUpdate = false; } }
  lookScene.environment = scene.environment;
}
function lookRender() {
  const sm = renderer.shadowMap, needs = sm.needsUpdate, auto = sm.autoUpdate;
  sm.needsUpdate = false; sm.autoUpdate = false;
  try { renderer.render(lookScene, lookCam); } finally { sm.needsUpdate = needs; sm.autoUpdate = auto; }
}
async function lookCardDraw(look, opts) {
  const { width = 384, height = 288, xr = true, linear = true, samples = 0, compare = false } = opts;
  await firstDrawn();
  if (!manifest || !instances.size) return null;
  const ts = performance.now();
  lookSnapshot();   // once per manifest: its cost is ms.snap (0 when the snapshot stands)
  const t0 = performance.now();
  for (const it of lookItems) it.mesh.material = lookMaterialFor(look || {}, it);
  // a fixed three-quarter view of the snapshot's bounds, independent of the live camera and the safe area
  lookCam.aspect = width / height; lookCam.fov = 40; lookCam.updateProjectionMatrix();
  const c = lookBox.getCenter(new THREE.Vector3()), r = lookBox.getSize(new THREE.Vector3()).length() / 2;
  const vF = THREE.MathUtils.degToRad(lookCam.fov), hF = 2 * Math.atan(Math.tan(vF / 2) * lookCam.aspect);
  const dist = r / Math.sin(Math.min(vF, hF) / 2) * 1.02, th = THREE.MathUtils.degToRad(35), ph = THREE.MathUtils.degToRad(66);
  lookCam.position.set(c.x + dist * Math.sin(ph) * Math.sin(th), c.y + dist * Math.cos(ph), c.z + dist * Math.sin(ph) * Math.cos(th));
  lookCam.lookAt(c); lookCam.updateMatrixWorld(true);
  let slot; while (!(slot = lookTarget(width, height, samples, xr, linear))) await new Promise(r => requestAnimationFrame(r));   // every target is out with a readback: wait a frame
  const cardRT = slot.rt, items = lookItems.length;
  const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  const prevSize = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
  let cmp = null, cmpRT = null, resized = false;
  try {   // the live renderer is put back whatever happens below
    lookLights();   // the tier's light strengths, fill boost and environment as the live scene has them now, after the wait for a target
    renderer.setRenderTarget(cardRT); renderer.setClearColor(0x000000, 0); renderer.clear();
    lookRender();
    if (compare === true) {   // the live scene from the same camera, into a target of the same kind (the gate's path: one card at a time)
      if (lookCmpRT && !(lookCmpRT.width === width && lookCmpRT.height === height && lookCmpRT.samples === samples && !!lookCmpRT.isXRRenderTarget === xr && !!lookCmpRT.lookLinear === linear)) { lookCmpRT.dispose(); lookCmpRT = null; }
      if (!lookCmpRT) { lookCmpRT = new THREE.WebGLRenderTarget(width, height, { depthBuffer: true, samples }); lookCmpRT.texture.colorSpace = THREE.SRGBColorSpace; if (xr) lookCmpRT.isXRRenderTarget = true; if (linear) { lookCmpRT.texture.internalFormat = 'RGBA8'; lookCmpRT.lookLinear = true; } }
      cmpRT = lookCmpRT;
      renderer.setRenderTarget(cmpRT); renderer.clear();
      renderer.render(scene, lookCam);
    }
    if (compare === 'canvas') {   // the screen's own path, at the card's size, read back before anything else draws
      // the drawing buffer at the card's size WITHOUT touching the pixel ratio: the relief's band limit is stated per
      // device pixel (setLayerDetailPixelRatio), so a changed ratio would draw this frame with a stale one
      renderer.setClearColor(prevClear, prevAlpha);
      renderer.setSize(width / pr, height / pr, false); resized = true;
      renderer.setRenderTarget(null); renderer.clear();
      renderer.render(scene, lookCam);
      const gl = renderer.getContext();
      cmp = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, cmp);
    }
  } catch (e) {
    slot.busy = false; throw e;
  } finally {
    if (resized) { renderer.setSize(prevSize.x, prevSize.y, false); invalidateFrame(); }   // the canvas held a test frame: redraw (the gate's path, never the gallery's)
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha);
  }
  const t1 = performance.now();
  return { width, height, slot, cardRT, cmpRT, cmp, sync: !!opts.sync, ms: { snap: t0 - ts, draw: t1 - t0 }, items, t1 };
}
/* ONE PART'S PICTURE, in the colours a look gives it (the Colors panel's rows, 2026-12-22): the look cards' own snapshot, queue,
   materials and targets, with every mesh but one instance's hidden for the draw. The instance is one whose unit has no pick
   of its own for this type when there is one, so the picture shows the build's color; a row says Mixed when units differ. */
function partCard(type, look, opts = {}) {
  const drawn = lookQueue.then(() => partCardDraw(type, look, opts));
  lookQueue = drawn.catch(() => {});
  return drawn.then((d) => (d ? lookCardRead(d) : null));
}
async function partCardDraw(type, look, { width = 88, height = 68, samples = 4 } = {}) {
  await firstDrawn();
  if (!manifest || !instances.size) return null;
  const ts = performance.now();
  lookSnapshot();
  const t0 = performance.now(), over = (look && look.over) || {};
  const plain = (it) => it.uid == null || !Object.keys(over[it.uid] || {}).some((k) => k.split(':')[0] === type);
  const rep = lookItems.find((it) => it.type === type && plain(it)) || lookItems.find((it) => it.type === type);
  if (!rep) return null;
  let slot; while (!(slot = lookTarget(width, height, samples, true, true))) await new Promise(r => requestAnimationFrame(r));
  if (!lookItems || !lookItems.includes(rep)) { slot.busy = false; return null; }   // the snapshot went while a target was awaited: the next ask draws it
  const mine = lookItems.filter((it) => it.inst === rep.inst), box = new THREE.Box3();
  const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
  try {
    lookLights();
    for (const it of lookItems) it.mesh.visible = it.inst === rep.inst;
    for (const it of mine) { it.mesh.material = lookMaterialFor(look || {}, it); box.expandByObject(it.mesh); }
    const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    lookCam.aspect = width / height; lookCam.fov = 24; lookCam.updateProjectionMatrix();
    /* a flat part lying down is seen from higher up, a standing one from the front; a side cover (thin across the build) from
       its own side of the build and further round, or a left one shows the wall it hides */
    let az = 30;
    if (sz.x < Math.min(sz.y, sz.z) * 0.25) { const all = new THREE.Box3(); for (const it of lookItems) if (it.type === 'Case') all.expandByObject(it.mesh); az = !all.isEmpty() && c.x < (all.min.x + all.max.x) / 2 ? -50 : 50; }
    const th = THREE.MathUtils.degToRad(az), ph = THREE.MathUtils.degToRad(sz.y < Math.max(sz.x, sz.z) * 0.25 ? 50 : 70);
    const dir = new THREE.Vector3(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
    // fitted to the box's corners as this camera sees them, so a long thin part fills its picture and none is cut
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right);
    const tV = Math.tan(THREE.MathUtils.degToRad(lookCam.fov) / 2), tH = tV * lookCam.aspect;
    let dist = 1; const q = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      q.set(i & 1 ? sz.x / 2 : -sz.x / 2, i & 2 ? sz.y / 2 : -sz.y / 2, i & 4 ? sz.z / 2 : -sz.z / 2);
      dist = Math.max(dist, q.dot(dir) + Math.max(Math.abs(q.dot(right)) / tH, Math.abs(q.dot(up)) / tV) * 1.06);
    }
    lookCam.position.copy(c).addScaledVector(dir, dist); lookCam.lookAt(c); lookCam.updateMatrixWorld(true);
    renderer.setRenderTarget(slot.rt); renderer.setClearColor(0x000000, 0); renderer.clear();
    lookRender();
  } catch (e) {
    slot.busy = false; throw e;
  } finally {
    for (const it of lookItems) it.mesh.visible = true;   // the next look card draws them all
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha);
  }
  const t1 = performance.now();
  return { width, height, slot, cardRT: slot.rt, cmpRT: null, cmp: null, sync: false, ms: { snap: t0 - ts, draw: t1 - t0 }, items: mine.length, t1 };
}
async function lookCardRead(d) {
  const { width, height, slot, cardRT, cmpRT, sync, t1 } = d;
  let { cmp } = d;
  const pixels = new Uint8Array(width * height * 4);
  try {
    /* `sync` reads the card back at once (readRenderTargetPixels, a pipeline stall): a measurement's choice. The gallery
       awaits the fence, and overlaps its cards' fences (see lookCard). */
    if (sync) renderer.readRenderTargetPixels(cardRT, 0, 0, width, height, pixels);
    else await renderer.readRenderTargetPixelsAsync(cardRT, 0, 0, width, height, pixels);
    if (cmpRT) { cmp = new Uint8Array(width * height * 4); await renderer.readRenderTargetPixelsAsync(cmpRT, 0, 0, width, height, cmp); }
  } finally { slot.busy = false; }
  const t2 = performance.now();
  return { width, height, pixels, cmp, ms: { ...d.ms, read: t2 - t1 }, programs: (renderer.info.programs || []).length, items: d.items, materials: lookMats.size };
}
/* ---- the palette API for the Colors workspace (phase 4) ---------------------------------------------------
   The palette stays the viewer's own (customColors keyed by part type or Type:zone, useCustom, userPalette); the
   workspace reads and writes it through these, so the model, the product previews (keyed on paletteSig) and
   every panel read one source. */
function palette() { return { on: useCustom, colors: structuredClone(customColors), user: structuredClone(userPalette), over: structuredClone(overrides) }; }
/* re-assign every instance's materials (an override came or went; a scheme replaced the layer) */
/* the live strip colours as a signature: a repaint that moves them (applyPalette from any path, the relay's included, which
   repaints without reassigning) reassigns the materials, since a strip mix is a material of its own, not a colour */
let stripSigApplied = '';
const liveStripSig = () => { const on = !!(previewLook || useCustom); const c = previewLook ? previewLook.colors : customColors; return on ? JSON.stringify(stripSlots(c || {}).map((f) => f && f.hex)) : ''; };
function refreshMaterials() {
  stripSigApplied = liveStripSig();
  for (const inst of instances.values()) inst.group.traverse(o => { if (o.isMesh && !(o.material && o.material.userData && o.material.userData.fpFade)) o.material = materialFor(inst, inst.cfg.id === selectedId && selGlow(inst), o.userData.zone); });
  invalidateFrame();
}
function setOverride(uid, key, f) {   // one unit, one region: a filament, or null for "use the build colour"
  if (uid == null) return;
  if (key === 'Foot' && f && !isTpu(f)) f = null;   // a unit's feet are TPU too (tpuFeet): anything else is the build's
  previewLook = null;
  overrides[uid] = overrides[uid] || {};
  if (f) overrides[uid][key] = entryOf(f); else delete overrides[uid][key];
  if (!Object.keys(overrides[uid]).length) delete overrides[uid];
  useCustom = Object.keys(customColors).length > 0 || Object.keys(overrides).length > 0;
  saveColors(); applyPalette(); refreshMaterials();
}
function clearOverrides(uid = null, key = null) {   // every unit's own pick for one key, or one unit's picks, or all
  previewLook = null;
  for (const u of Object.keys(overrides)) {
    if (uid != null && String(u) !== String(uid)) continue;
    if (key) delete overrides[u][key]; else delete overrides[u];
    if (overrides[u] && !Object.keys(overrides[u]).length) delete overrides[u];
  }
  useCustom = useCustom && (Object.keys(customColors).length > 0 || Object.keys(overrides).length > 0);
  saveColors(); applyPalette(); refreshMaterials();
}
/* the build's label palette (the record's `labelPalette`): a repaint, never a regenerate - the stripe zones name meanings,
   so only their colour moves. Returns whether it changed. Only a stripe that is DRAWN wears the palette: with no stripe
   material yet the palette is just kept (a stripe made later takes it in newPartMaterial, through activeHex), so a build
   without stripes - every fresh page, now born on the v2 suggestions - costs the stage nothing. applyPalette is not a plain
   repaint (it re-checks the see-into components); at the boot of every fresh page it was the one stage-side change v2
   made, and two CI cases on fresh pages failed on every run that carried v2 (2026-10-28: the room's entry, and an edit
   never reaching the stage) while passing locally - the suspected cause, not a proven one. */
function setLabelPalette(p) {
  const next = cleanLabelPalette(p);
  if (JSON.stringify(next) === JSON.stringify(labelPalette)) return false;
  labelPalette = next;
  const drawn = (mats) => Object.keys(mats).some((k) => k.includes(':' + STRIPE_MEANING_PREFIX));
  if (drawn(materials) || drawn(highlightMats) || drawn(overrideMats)) { applyPalette(); invalidateFrame(); }
  return true;
}
function setColorStoreKey(key) { if (!key || key === COLOR_STORE_KEY) return; COLOR_STORE_KEY = key; persistColors(); }
function setColor(key, f) {   // one region, build-wide: a filament { name, hex, url }, or null for the instruction colour; units' own picks stay
  previewLook = null;
  if (f) customColors[key] = entryOf(f); else delete customColors[key];
  compactStrips(customColors);   // a cleared strip colour: the later ones move up (chevron-mix.js)
  if (key === 'Foot') tpuFeet(customColors);   // a reset, or a pick that is not TPU, is TPU black
  useCustom = Object.keys(customColors).length > 0 || Object.keys(overrides).length > 0;
  snapshotUserPalette(); saveColors(); applyPalette();
  refreshMaterials();   // a zone that FOLLOWED a unit's Body pick stops following once the build picks that zone (Sol 01a13359)
  if (selectedId && instances.has(selectedId)) refreshSelHighlight();
}
function setPalette(p) {   // the whole working palette (a scheme, an upload, an undo)
  // every entry is checked like a relayed palette (cleanPalette: a real hex colour, an http(s) link or none). A shared
  // #scheme= link and an uploaded file are outside data, and these values reach swatch styles and buy-link hrefs: until
  // 2026-10-17 a crafted link could carry a javascript: "Buy" link or CSS into the Colors workspace
  previewLook = null;
  customColors = tpuFeet(cleanPalette(p && p.colors));
  overrides = tpuFeetOver(cleanOverrides(p && p.over));   // a scheme replaces the layer; an undo restores it
  useCustom = !!(p && p.on) && (Object.keys(customColors).length > 0 || Object.keys(overrides).length > 0);
  if (p && p.user) userPalette = cleanPalette(p.user);
  saveColors(); applyPalette(); refreshMaterials();
}
function setUseCustom(on) { previewLook = null; useCustom = !!on && (Object.keys(customColors).length > 0 || Object.keys(overrides).length > 0); saveColors(); applyPalette(); refreshMaterials(); }
/* THE STRIP COLOURS, AS ONE CHANGE (2026-11-23; js/chevron-mix.js): `slots` the strip colours in order (slot 1, the FACE key,
   may be null for the instruction colour; from slot 2 on the list stops at the first empty one, so the keys never have a
   gap), `backer` the Faceplate key's filament (undefined leaves it, null resets it). One palette write, one save. */
function setStrips({ slots, backer } = {}) {
  previewLook = null;
  const fil = (f) => entryOf({ ...f, name: String(f.name || '') });
  if (Array.isArray(slots)) {
    for (let i = 1; i <= MAX_STRIPS; i++) delete customColors[slotKey(i)];
    if (slots[0] && slots[0].hex) customColors[STRIP_KEY] = fil(slots[0]);
    for (let i = 1; i < Math.min(slots.length, MAX_STRIPS); i++) { if (!slots[i] || !slots[i].hex) break; customColors[slotKey(i + 1)] = fil(slots[i]); }
    compactStrips(customColors);   // no strip colour 1 and a later one: the later ones are the strips
  }
  if (backer !== undefined) { if (backer && backer.hex) customColors[BACKER_KEY] = fil(backer); else delete customColors[BACKER_KEY]; }
  useCustom = Object.keys(customColors).length > 0 || Object.keys(overrides).length > 0;
  snapshotUserPalette(); saveColors(); applyPalette(); refreshMaterials();
  if (selectedId && instances.has(selectedId)) refreshSelHighlight();
}
/* the record's arrangement (`stripSeed`, a uint32 >= 1, or null for the first one): handed over on every store change and
   compared first (app.js), so Shuffle, an Undo of it and a loaded link all redraw the strips; a new arrangement is a new
   look of the finished build, so the look cards re-snapshot */
function setStripSeed(seed) {
  const s = Number.isInteger(seed) && seed >= 1 && seed <= 0xFFFFFFFF ? seed : null;
  if (!build || (build.stripSeed ?? null) === s) return false;
  build.stripSeed = s;
  sceneRev++;
  refreshMaterials();
  return true;
}
/* what the Strip colours panel needs: the Chevron parts on the stage (`parts`; `own` of them with their unit's own Face),
   the strip colours (slot 1 resolved to the colour it shows when unpicked), the backer, k, whether any part mixes now,
   the other faceplate-typed parts the two shared keys also colour, and one part's strip count and size: `instId`'s if it
   is a Chevron part, else the first one's */
function stripInfo(instId = null) {
  const colors = previewLook ? previewLook.colors : customColors, over = previewLook ? previewLook.over : overrides;
  const on = !!(previewLook || useCustom);
  let parts = 0, doors = 0, own = 0, others = 0, mixing = 0, part = null;
  const partOf = (inst) => {
    const w = stripNodes.get(inst.cfg.node), m = /_(\dW-\d+H)(_RH)?$/.exec(inst.cfg.node);
    return { id: inst.cfg.id, node: inst.cfg.node, door: /^Door_/.test(inst.cfg.node), strips: w ? w.left.length + w.right.length : 0, size: m ? m[1].replace('05H', '0.5H').replace('15H', '1.5H') : '' };
  };
  for (const inst of instances.values()) {
    if (!inst.group || inst.cfg.planned) continue;
    const t = typeByNode[inst.cfg.node];
    if (!stripNodes.has(inst.cfg.node)) { if (t === 'Faceplate') others++; continue; }
    parts++;
    if (/^Door_/.test(inst.cfg.node)) doors++;
    const uid = unitOf(inst);
    if (uid != null && over && over[uid] && over[uid][STRIP_KEY]) own++;
    if (stripsFor(inst, colors, over, on)) mixing++;
    if (!part || inst.cfg.id === instId) part = partOf(inst);
  }
  const slots = stripSlots(on ? colors : {});
  const slot1 = slots[0] || { name: '', hex: activeHex(STRIP_KEY) };
  const backer = (on && colors[BACKER_KEY]) || { name: '', hex: activeHex(BACKER_KEY) };
  return { parts, doors, own, others, mixing, on, slots: [slot1, ...slots.slice(1)], picked1: !!slots[0], backer, pickedBacker: !!(on && colors[BACKER_KEY]), k: stripPalette(slots, slot1).k, part, seed: stripSeedOf() };
}
const isStripPart = (instId) => { const inst = instances.get(instId); return !!(inst && stripNodes.has(inst.cfg.node)); };
/* Show a look without choosing it (previewLook): checked like any outside palette, never saved, relayed or put in the
   history. The workspace that shows one ends it before it commits anything or unmounts; a real palette change ends it
   too. Returns whether a look was being shown. */
/* `p.spools` (2026-12-08): label stripe spools shown the same way, { meaning: { name, hex, custom? } } - a draft of a
   filament of the visitor's own on a stripe, before it is chosen. Cleaned as the record's label palette is; the record's
   own palette is untouched, and what the build prints (filamentsInBuild) never reads a preview. */
function previewPalette(p) {
  const sp = p && p.spools ? cleanLabelPalette({ v: 1, spools: p.spools }) : null;
  previewLook = { colors: tpuFeet(cleanPalette(p && p.colors)), over: tpuFeetOver(cleanOverrides(p && p.over)), spools: sp ? sp.spools : null };
  applyPalette(); refreshMaterials();
}
function endPreview() {
  if (!previewLook) return false;
  previewLook = null;
  applyPalette(); refreshMaterials();
  return true;
}
/* every (type, zone) a mounted part draws, with how many parts carry it and whether it is purchased hardware. A prop (a K-cup,
   generate.js `prop`) is no part of the build: it has no row and no color to pick (Joey 2026-12-22) */
function keysInBuild() {
  const out = new Map();
  for (const inst of instances.values()) {
    const t = typeByNode[inst.cfg.node]; if (!t || !inst.group || inst.cfg.prop) continue;
    const zones = new Set(); inst.group.traverse(o => { if (o.isMesh && o.userData.zone && !isStripeZone(o.userData.zone)) zones.add(o.userData.zone); });
    const billed = !inst.cfg.billedOn;   // a model billed on another part (a hinge's claws, on its body: generate.js `billedOn`) is not one more of them
    for (const key of [t, ...[...zones].map(z => zoneKey(t, z))]) { const e = out.get(key) || { key, type: t, zone: key.includes(':') ? key.split(':')[1] : '', follows: paletteParentOf(key), count: 0, locked: colorLocked(t) }; if (!key.includes(':') && billed) e.count++; out.set(key, e); }
  }
  for (const e of out.values()) {
    if (e.zone) e.count = out.get(e.type) ? out.get(e.type).count : 0;
    e.own = useCustom ? Object.values(overrides).filter(o => o && o[e.key]).length : 0;
    e.ownColor = !!(e.zone && manifest.colors[e.key]);   // a zone with a colour of its own (the label text) does not follow its body unpicked
  }
  /* strip colours 2..n while a Chevron face mixes (2026-11-23): a region each, `slot` its number, counted over the parts that
     mix. Always written (never following a body), so every reader that walks the keys (Simplify, the Parts list, the summary)
     sees each strip filament; the Colors list folds them into one Chevron strips row. */
  let mixing = 0, slots = null;
  for (const inst of instances.values()) { if (!inst.group) continue; const s = liveStrips(inst); if (s) { mixing++; slots = s.slots; } }
  if (mixing) for (let i = 2; i <= slots.length; i++) out.set(slotKey(i), { key: slotKey(i), type: 'Faceplate', zone: `FACE/${i}`, follows: null, count: mixing, locked: false, own: 0, ownColor: true, slot: i });
  const order = ['Case', 'CaseExtender', 'SideCover', 'Drawer', 'Faceplate', 'Accent', 'Label', 'Handle', 'ShelfInsert', 'ShelfLip', 'BackCover', 'CoverU', 'CoverL', 'CoverGlass', 'Insert', 'FootrailU', 'FootrailL', 'Foot', 'Rail', 'Bracket', 'QuickLock', 'CabinetHinge', 'CabinetLatch', 'Stopper', 'MagnetClip', 'PushClick', 'Magnet', 'Screw', 'Latch'];
  const rank = k => { const i = order.indexOf(k.split(':')[0]); return (i < 0 ? 99 : i) * 10 + (k.includes(':') ? 1 : 0); };
  return [...out.values()].sort((a, b) => rank(a.key) - rank(b.key) || a.key.localeCompare(b.key));
}
/* the colour a region with no filament pick shows: activeHex's chain past the custom pick (the dark stage's case, then the
   manifest, then a zone's body). The filament count and the look cards read it. */
function identificationHex(key) {
  if (stageTheme !== 'light' && DARK_STAGE_PALETTE[key]) return DARK_STAGE_PALETTE[key];
  if (manifest.colors[key]) return manifest.colors[key];
  const up = paletteParentOf(key);   // as activeHex
  return up ? identificationHex(up) : '#b9bcc2';
}
/* THE FILAMENT COUNT (the Colors plan's decision D2, Joey 2026-10-18): every colour this build is printed in, under a look
   ({ colors, over }) or, with none, the chosen palette, read part by part the way materialFor and activeHex paint them.
   - Bought hardware never counts.
   - A unit's own pick wins over the build's: an exact key, or its Body pick for a zone the build has not picked.
   - A zone with no pick follows its body, unless it has a colour of its own (the label text).
   - A label's stripes count: a meaning's by its spool (the label palette, by name - it merges with any other region printed
     in that spool), any other colour as a bare colour.
   - A region left on an identification colour has no filament to buy, but it is still printed: it is listed in
     `unpicked` (in the colour the stage shows it) and counted once per colour that no picked filament already wears.
   - What the build only shows (a K-cup, generate.js `prop`; Joey, 2026-12-21: nobody prints one) never counts either: it is
     color-locked, as bought hardware is.
   Returns { filaments: [{ name, hex, url, keys }], unpicked: [{ key, hex, stripe }], count }. */
function filamentsInBuild(look = null) {
  const on = look ? true : useCustom;
  const colors = (look ? look.colors : customColors) || {};
  const over = (look ? look.over : overrides) || {};
  const idHex = identificationHex;
  const fil = new Map(), loose = new Map();
  /* WHICH PARTS WEAR IT (Joey, 2026-12-09: "What if you make just one cabinet door a different color?"): each filament
     and each unpicked region also says which nodes wear it under which key (`nodes`), so the Parts tab can give a row the
     filaments of ITS parts. Without it a unit's own pick showed on every row of the type ("Red / Blue" on the door and on
     the other unit's faceplate alike), the grams split between them (parts.js regionsForNode) */
  // a filament of the visitor's own is its name AND its color and block: two that share a name are two rows, never one wrong one
  const wear = (f, key, node) => { const mine = customOf(f); const id = (f.name || f.hex) + (mine ? '|' + String(f.hex).toLowerCase() + '|' + mine.material + '|' + finishKey(f) : ''); let r = fil.get(id); if (!r) fil.set(id, r = { name: f.name || f.hex, hex: f.hex, url: f.url, keys: [], nodes: {}, ...materialOfEntry(f), ...(mine ? { custom: mine } : {}) }); if (!r.keys.includes(key)) r.keys.push(key); if (node) { const by = r.nodes[key] || (r.nodes[key] = {}); by[node] = (by[node] || 0) + 1; } };
  const bare = (key, hex, stripe = false, node = null) => { const id = stripe ? 'stripe:' + hex : key; if (!loose.has(id)) loose.set(id, { key, hex, stripe, nodes: {} }); if (node) loose.get(id).nodes[node] = true; };
  for (const inst of instances.values()) {
    const t = typeByNode[inst.cfg.node]; if (!t || !inst.group || colorLocked(t)) continue;
    const zones = new Set(); inst.group.traverse(o => { if (o.isMesh) zones.add(o.userData.zone || ''); });
    const uid = inst.cfg.planned ? null : unitOf(inst);   // a planned part never takes a unit's own pick (materialFor)
    for (const z of zones) {
      const key = zoneKey(t, z);
      const meaning = stripeMeaningOfKey(key);
      if (meaning) { const sp = spoolFor(labelPalette, meaning); wear({ name: sp.name, hex: sp.hex, url: urlFor(sp.name), custom: sp.custom }, key, inst.cfg.node); continue; }
      const stripe = stripeHexOfKey(key);
      if (stripe) { bare(key, stripe, true, inst.cfg.node); continue; }
      const o = on && uid != null ? over[uid] : null;
      const up = paletteParentOf(key);   // a zone its body, a cabinet hinge or latch the QuickLocks (activeHex)
      const own = o ? (o[key] || (up && !colors[key] && o[up]) || null) : null;
      const pick = own || (on ? (colors[key] || (up && !manifest.colors[key] ? colors[up] : null)) : null);
      if (pick && pick.hex) wear(pick, key, inst.cfg.node);
      else bare(key, idHex(key), false, inst.cfg.node);
      // a Chevron face in a strip mix prints in every strip colour, each counted once by its filament (stripsFor)
      if (key === STRIP_KEY) { const s = stripsFor(inst, colors, over, on); if (s) s.slots.forEach((f, i) => { if (i && f) wear(f, slotKey(i + 1), inst.cfg.node); }); }
    }
  }
  const filaments = [...fil.values()], unpicked = [...loose.values()];
  const worn = new Set(filaments.map(f => f.hex.toLowerCase()));   // a stripe or a bare region in a colour a picked filament already prints is that spool
  const extra = new Set(unpicked.map(u => u.hex.toLowerCase()).filter(h => !worn.has(h)));
  return { filaments, unpicked, count: filaments.length + extra.size };
}
/* what the part card needs about one instance: its name, count, type, zones, the primary key, links, the unit it rides */
function partInfo(instId) {
  const inst = instances.get(instId); if (!inst) return null;
  const type = typeByNode[inst.cfg.node]; const row = partInfoByNode[inst.cfg.node] || { label: inst.cfg.node, qty: 0 };
  const zones = new Set(); inst.group.traverse(o => { if (o.isMesh && o.userData.zone && !isStripeZone(o.userData.zone)) zones.add(o.userData.zone); });
  let host = inst, hops = 0; while (host && host.cfg.owner == null && host.cfg.rides && hops++ < 4) host = instances.get(host.cfg.rides) || null;
  const owner = unitOf(inst);
  return { id: instId, node: inst.cfg.node, type, label: row.label, qty: row.qty, zones: [...zones].sort(), primaryKey: primaryKey(inst.cfg.node), locked: colorLocked(type), links: Array.isArray(row.links) ? row.links : [], owner, ridesDrawer: !!(host && typeByNode[host.cfg.node] === 'Drawer'), own: owner != null && overrides[owner] ? Object.keys(overrides[owner]) : [] };
}
/* swap the record and rebuild the scene (the Build workspace's every edit): the generator judges first, so an
   unshowable layout leaves the last good scene standing and returns its reasons for the issue card */
async function updateBuild(nb, pre) {
  if (!build) return { ok: false, errors: ['This page shows a static kit.'] };
  // the parts pool (PARTS_BASE) and the mount scene (isWallBuild, isUnderTableBuild, the backdrop) are fixed at boot, so a
  // record of another length or mount cannot be rebuilt in place: the planner reloads the page on such a change (its
  // setup sheet; applyRemoteLayout above does the same), and a caller that asks anyway gets the reason, not a scene
  // drawn from the wrong pool (the old pool answered 404 for every part of the new length, 2026-10-19)
  if (nb && (nb.mount !== build.mount || +nb.length !== +build.length))
    return { ok: false, errors: [`This scene is built for the ${build.length} ${build.mount} collection · a ${nb.length} ${nb.mount} build needs the page reloaded on it.`] };
  let gen = pre;
  if (!gen) { try { gen = generateManifest(nb, { voids: !!document.documentElement.dataset.ws }); } catch (err) { return { ok: false, errors: [String((err && err.message) || err)] }; } }
  if (!gen.manifest) return { ok: false, errors: gen.errors && gen.errors.length ? gen.errors : ['This layout can’t be shown.'] };
  while (regenBusy) await new Promise(r => setTimeout(r, 16));
  const plateMoved = (nb.buildPlate || 'powder') !== (build.buildPlate || 'powder');   // the generator never reads the plate
  build = nb; originalBuild = structuredClone(nb);
  if (plateMoved && PLATE_FINISHES.includes(nb.buildPlate || 'powder')) resetPlateMaterials();
  setSpots(null); setFlags([]); setFlexMarks([]);
  const failed = await regenerate(gen);
  return failed ? { ok: false, errors: [failed] } : { ok: true };
}
/* Only the labels changed (the words and badges on the drawers, the label list, the style): copy them into the build and
   redraw the label meshes in place - no regenerate, since the manifest does not depend on them and regenerate() would
   deselect under the visitor's cursor. The Labels workspace (phase 5) calls this after every label commit and on undo; a
   change to the layout itself still goes through update(). */
function setLabels(nb) {
  if (!build || !nb || !Array.isArray(nb.placed)) return false;
  copyLabelFields(nb, build);
  originalBuild = structuredClone(build);
  refreshLabelTexts();
  invalidateFrame();   // new label meshes: the idle gate redraws
  return true;
}
const UNIT_PICK = ['Drawer', 'ShelfInsert', 'Case', 'CaseExtender'];
function selectUnit(unitId) {
  if (unitId == null) { setSelected(null); return false; }
  const rank = i => { const k = UNIT_PICK.indexOf(typeByNode[i.cfg.node]); return k < 0 ? 9 : k; };
  const list = unitInstances(unitId).filter(i => i.group.visible).sort((a, b) => rank(a) - rank(b));
  if (!list.length) return false;
  setSelected(list[0].cfg.id);
  return true;
}
/* ---- a cabinet door, swung open on demand (Build's Open door, 2026-11-19) ----
   The generator gives a door instance `hinge: { pivot: [x, z] in the door's frame, deg }`; every instance that
   `rides` the door (its claws, door clips and grip) turns with it. Same inner-child method as the `swing` phase:
   child = G^-1 * W(theta) * G * C0, so applyState's child reset closes it again on any step change. */
let openDoor = null;   // the rig of the door last swung { door, parts, pivotW, deg, f, token } - kept while it closes, so a reversal starts where it is
function doorRig(door) {
  door.group.updateMatrixWorld(true);
  const pivotW = door.group.localToWorld(new THREE.Vector3(door.cfg.hinge.pivot[0], 0, door.cfg.hinge.pivot[1]));
  const riders = [door, ...[...instances.values()].filter(i => i.cfg.rides === door.cfg.id && i.group.visible)];
  const parts = riders.map(inst => {
    const child = inst.group.children[0];
    child.position.set(0, 0, 0); child.rotation.set(0, 0, 0); child.updateMatrix(); inst.group.updateMatrixWorld(true);
    return { child, C0: child.matrix.clone(), G: inst.group.matrixWorld.clone(), Gi: inst.group.matrixWorld.clone().invert() };
  });
  return { door, parts, pivotW, deg: door.cfg.hinge.deg, f: 0, token: 0 };
}
function poseDoor(rig, f) {
  const T = new THREE.Matrix4().makeTranslation(rig.pivotW.x, rig.pivotW.y, rig.pivotW.z);
  const R = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(rig.deg) * f);
  const Ti = new THREE.Matrix4().makeTranslation(-rig.pivotW.x, -rig.pivotW.y, -rig.pivotW.z);
  const M = new THREE.Matrix4();
  for (const p of rig.parts) { M.copy(p.Gi).multiply(T).multiply(R).multiply(Ti).multiply(p.G).multiply(p.C0); M.decompose(p.child.position, p.child.quaternion, p.child.scale); }
  rig.f = f; markShadowDirty(); invalidateFrame();
}
function swingDoor(rig, to) {
  // only the newest swing of a rig moves it: an older tween still running (a close reversed into an open) goes quiet
  const from = rig.f, tok = ++rig.token, sm = x => x * x * (3 - 2 * x);
  return tween({ duration: 650 * Math.max(0.2, Math.abs(to - from)), onUpdate: k => { if (rig.token === tok) poseDoor(rig, from + (to - from) * sm(Math.min(1, k))); } });
}
function peekUnit(unitId, { pills = true, hold = false } = {}) {   // pills: false - the drawer opens without its inside sizes (the Colors card); hold: Build's, kept open across picks (heldDrawer)
  const d = unitInstances(unitId).find(i => typeByNode[i.cfg.node] === 'Drawer' && i.group.visible);
  if (!d) {
    const door = unitInstances(unitId).find(i => i.cfg.hinge && i.group.visible);
    if (!door) return false;
    // one thing open at a time: a drawer another unit had out goes back in
    if (openCarrier) { slideDrawer(openCarrier, false); openCarrier = null; if (dFocus.peek) exitDrawerFocus(); }
    heldDrawer = null;
    if (openDoor && openDoor.door !== door) { swingDoor(openDoor, 0); openDoor = null; }
    if (!openDoor) openDoor = doorRig(door);
    // where the door will be, fully open (posed for a moment and put back), so the camera can make room for it (re-test N7)
    const f0 = openDoor.f, swung = new THREE.Box3();
    poseDoor(openDoor, 1);
    // precise: the vertices, not the meshes' axis-aligned boxes, which a door turned 100 degrees overstates (it moved the
    // camera for a door already clear of the dock)
    for (const p of openDoor.parts) { p.child.updateMatrixWorld(true); swung.expandByObject(p.child, true); }
    poseDoor(openDoor, f0);
    swingDoor(openDoor, 1);
    makeRoom('door', swung);
    return true;
  }
  fitExtras.door = null;
  if (openDoor) { swingDoor(openDoor, 0); openDoor = null; }   // and a door another unit had open swings shut
  if (openCarrier && openCarrier !== d) slideDrawer(openCarrier, false);
  openCarrier = d; slideDrawer(d, true, drawerStop());   // "Open the drawer": out to the stopper
  heldDrawer = hold ? d : null;
  enterDrawerFocus(d, { swing: false, peek: true, pills: pills ? 'fit' : 'none' });   // its inside W / L / H on the open drawer, the camera left alone
  invalidateFrame();
  return true;
}
function unpeek() { heldDrawer = null; fitExtras.door = null; if (openDoor) swingDoor(openDoor, 0); if (openCarrier) { slideDrawer(openCarrier, false); openCarrier = null; } if (dFocus.peek) exitDrawerFocus(); invalidateFrame(); }
/* The Done room's drawer moment (js/scenes/done.js, 2026-10-23): a unit's drawer slides out a FRACTION of its travel and
   back again - no focus, no dims, no selection (the room shows no callouts). unitHasDrawer says whether a unit has one. */
function unitHasDrawer(unitId) { return unitInstances(unitId).some(i => typeByNode[i.cfg.node] === 'Drawer' && i.group.visible); }
function slideUnitDrawer(unitId, open, fraction = 0.4, pull = null) {
  const d = unitInstances(unitId).find(i => typeByNode[i.cfg.node] === 'Drawer' && i.group.visible);
  if (!d) return false;
  slideDrawer(d, open, drawerStop() * fraction, pull);
  interiorShow(unitId, open, pull ? pull.ms : 320);
  invalidateFrame();
  return true;
}

/* THE INTERIOR HIDDEN (the Done scene's assembled state; Joey 2026-10-24: "hiding drawer bodies after they are closed,
   since they will be covered by the faceplate anyway ... not having to have it cast shadows and compute all the things
   inside the build you can't actually see"; PERF.md §4.6 and §4.8: a sixth of a software frame, a fifth of a CPU-bound
   one, and 0 px of difference from any of the scene's shots). The parts inside an assembled unit: its drawer body, the
   stoppers, the QuickLocks, the magnet clips and magnets. Hidden MESH by mesh, not by group, so unitHasDrawer and
   unitBox (which read group.visible) still answer and slideUnitDrawer still moves the group; each mesh remembers that
   this rule hid it, so a mesh hidden by anything else stays as it was. A unit whose drawer is OUT shows its whole
   interior (the bay's stoppers and magnet clips show through the opening; the drawer body alone left 2 087 px wrong,
   §4.8) until the drawer is back: the slide's length and a margin. The QuickLocks belong to no unit (unitOf is undefined
   for them: they sit at the case joints, not in a bay), so they stay hidden with a drawer out, which is the state the
   probe measured at 0 px (Terra 01a16dbb). Each change is one shadow-map render (markShadowDirty),
   not a per-frame cost. The scene turns it on at entry and off at leave; the Colors stage, with its free orbit, does
   not use it (that check is still to do). */
const INTERIOR_TYPES = new Set(['Drawer', 'Stopper', 'QuickLock', 'MagnetClip', 'PushClick', 'Magnet']);
/* ...and a cabinet's hinges and latches are not in it: they sit on the case's front beside the door, in plain sight. They
   were QuickLock rows until 2026-11-23, when this rule hid them and the final scene drew Joey's Essential cabinet with no
   hinges; they are 'CabinetHinge' and 'CabinetLatch' now (generate.js PALETTE_PARENT). Their magnets keep the rule. */
const isInteriorPart = (inst) => INTERIOR_TYPES.has(typeByNode[inst.cfg.node]);
/* ...and only behind a faceplate. A drawer with none riding it (a Classic drawer, an Open Bin) IS its unit's front: the rule
   hid it and the room drew those bays empty, the share card too (Joey 2026-12-11, "why does it have empty cases"). Such a unit
   keeps its whole interior, as a unit with its drawer out does. A faceplate a style hides covers nothing. */
function frontlessUnits() {
  const faced = new Set(), out = new Set();
  for (const inst of instances.values()) if (typeByNode[inst.cfg.node] === 'Faceplate' && inst.cfg.rides && !inst.styleHidden) faced.add(inst.cfg.rides);
  for (const inst of instances.values()) if (typeByNode[inst.cfg.node] === 'Drawer' && !faced.has(inst.cfg.id)) { const u = unitOf(inst); if (u != null) out.add(u); }
  return out;
}
let interiorHidden = false;
const interiorShown = new Map();   // unit id -> its re-hide timer (0 while the drawer is out)
function applyInterior() {
  const bare = interiorHidden ? frontlessUnits() : null;
  for (const inst of instances.values()) {
    if (!isInteriorPart(inst)) continue;
    const u = unitOf(inst);
    const hide = interiorHidden && !interiorShown.has(u) && !(u != null && bare.has(u));
    inst.group.traverse((o) => {
      if (!o.isMesh) return;
      if (hide) { if (o.visible) { o.visible = false; o.userData.interiorHidden = true; } }
      else if (o.userData.interiorHidden) { o.visible = true; delete o.userData.interiorHidden; }
    });
  }
  markShadowDirty();
  invalidateFrame();
}
function setInteriorHidden(on) {
  on = !!on;
  if (on === interiorHidden) return;
  interiorHidden = on;
  for (const t of interiorShown.values()) clearTimeout(t);
  interiorShown.clear();
  applyInterior();
}
function interiorShow(unitId, open, backMs = 320) {
  if (!interiorHidden) return;
  clearTimeout(interiorShown.get(unitId));
  if (open) { interiorShown.set(unitId, 0); applyInterior(); return; }
  if (!interiorShown.has(unitId)) return;
  interiorShown.set(unitId, setTimeout(() => { if (interiorShown.delete(unitId)) applyInterior(); }, backMs + 40));
}
function interiorState() {
  let hidden = 0, shown = 0;
  for (const inst of instances.values()) if (isInteriorPart(inst)) inst.group.traverse((o) => { if (o.isMesh) { if (o.visible) shown++; else hidden++; } });
  return { on: interiorHidden, hidden, shown, units: [...interiorShown.keys()], frontless: interiorHidden ? [...frontlessUnits()] : [] };
}

// ---------- measure tool ----------
// PrusaSlicer-lite: two taps on part surfaces → markers + a line + a floating
// distance readout. The scene is authored in REAL millimetres (GLBs + every
// generate.js placement number), so the measured distance IS the mm value —
// no scaling. Markers rescale each frame to stay a constant on-screen size.
// Page changes clear it (parts move between steps, measurements go stale).
const measure = { on: false, pts: [], marks: [], line: null };
const measureMat = new THREE.MeshBasicMaterial({ color: 0xff8a40, depthTest: false, transparent: true });
function clearMeasure() {
  measure.pts = [];
  for (const m of measure.marks) scene.remove(m);
  measure.marks = [];
  if (measure.line) { scene.remove(measure.line); measure.line = null; }
  $('measure-label').classList.add('hidden');
}
function setMeasure(on) {
  measure.on = on;
  $('measure-toggle').classList.toggle('on', on);
  if (on) setSelected(null); // identify and measure are mutually exclusive
  else clearMeasure();
}
// only the deliberate tap counts — goTo() calls setMeasure(false) on every page
$('measure-toggle').onclick = () => { if (!measure.on) track('tool:measure'); setMeasure(!measure.on); };
function addMeasurePoint(p) {
  if (measure.pts.length >= 2) clearMeasure(); // 3rd tap starts a fresh measurement
  measure.pts.push(p.clone());
  const mark = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), measureMat);
  mark.position.copy(p);
  mark.renderOrder = 999; // depthTest off → always visible, even inside parts
  scene.add(mark);
  measure.marks.push(mark);
  if (measure.pts.length === 2) {
    const [a, b] = measure.pts;
    measure.line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([a, b]),
      new THREE.LineBasicMaterial({ color: 0xff8a40, depthTest: false, transparent: true }));
    measure.line.renderOrder = 998;
    scene.add(measure.line);
    // Case honesty hint (part-preview only): measured geometry is the PHYSICAL
    // part — a case reads 3mm taller than its installed height because the
    // dovetail nests into the unit above (the locked calibration rule)
    const caseHint = IS_PART && manifest.parts[0]?.type === 'Case'
      ? '<small>physical geometry - a case measures 3mm taller than its installed height (the dovetail nests into the unit above)</small>' : '';
    $('measure-label').innerHTML = `${a.distanceTo(b).toFixed(1)} mm` +
      `<small>&#916;X ${Math.abs(b.x - a.x).toFixed(1)} &middot; &#916;Y ${Math.abs(b.y - a.y).toFixed(1)} &middot; &#916;Z ${Math.abs(b.z - a.z).toFixed(1)}</small>` + caseHint;
  }
}
function updateMeasure() { // render-loop: constant marker screen-size + label tracking
  for (const m of measure.marks) m.scale.setScalar(camera.position.distanceTo(m.position) * 0.006);
  const label = $('measure-label');
  if (measure.pts.length !== 2) return;
  const mid = measure.pts[0].clone().add(measure.pts[1]).multiplyScalar(0.5).project(camera);
  if (mid.z > 1) { label.classList.add('hidden'); return; } // midpoint behind the camera
  const r = canvas.getBoundingClientRect();
  label.style.left = ((mid.x + 1) / 2 * r.width) + 'px';
  label.style.top = ((1 - mid.y) / 2 * r.height) + 'px';
  label.classList.remove('hidden');
}

// ---------- overall dimensions (final assembled step) ----------
// Product-diagram style W / H / L callouts along the assembled build's bounding
// box. True physical envelope (handles/faceplates/bracket included, screws
// excluded), labelled in mm + inches. The edges the lines ride are chosen PER
// CAMERA (Joey: a line that ends up over the build should redraw somewhere
// clear): H hops between the four vertical corners to the screen-OUTERMOST one
// (offset diagonally outward = it can never overlap the model), W and L flip
// to whichever floor edge faces the camera. Geometry rebuilds only when that
// choice changes; labels re-place only when the camera pose changes.
const dims = { on: false, group: null, lines: {}, choice: '', hCorner: null, lastKey: null };
function setDims(on) {
  if (dFocus.peek) { dFocus.peek = null; exitDrawerFocus(true); }   // the ruler (or a workspace) during a peek: the pills are the build's again; the drawer stays open
  if (sceneHold.on) { dims.want = !!on; on = false; }   // a held scene shows none: the wish waits for its release (holdScene)
  dims.on = on && !assembledBox.isEmpty();
  dims.choice = ''; dims.hCorner = null; dims.lastKey = null; invalidateFrame();
  if (dims.group) { scene.remove(dims.group); dims.group.traverse(o => o.geometry?.dispose()); dims.group = null; }
  for (const id of ['dim-w', 'dim-h', 'dim-l']) $(id).classList.add('hidden');
  if (!dims.on) return;
  const size = assembledBox.getSize(new THREE.Vector3());
  const mmIn = (mm, axis) => `<b>${axis}</b> ${mm.toFixed(0)} mm<small>${(mm / 25.4).toFixed(1)} in</small>`;
  $('dim-w').innerHTML = mmIn(size.x, 'W');
  $('dim-h').innerHTML = mmIn(size.y, 'H');
  $('dim-l').innerHTML = mmIn(size.z, 'L');
  // lines + labels materialize in updateDims (they depend on the camera)
}
function buildDimLines(wFront, lRight, hsx, hsz) {
  if (dims.group) { scene.remove(dims.group); dims.group.traverse(o => o.geometry?.dispose()); dims.group = null; }
  const b = assembledBox, size = b.getSize(new THREE.Vector3());
  const gap = Math.max(30, Math.max(size.x, size.y, size.z) * 0.08); // breathing room off the model
  const t = 8; // tick half-length
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const segs = [];
  const line = (a, c, tickDir) => { // main segment + perpendicular end ticks
    segs.push(a, c);
    for (const end of [a, c]) segs.push(end.clone().addScaledVector(tickDir, -t), end.clone().addScaledVector(tickDir, t));
    return { a, c }; // endpoints — updateDims anchors the label ON this line
  };
  // floor lines sit +1 mm above b.min.y so they don't z-fight the table plane
  const floorY = b.min.y + 1;
  const wz = wFront ? b.max.z + gap : b.min.z - gap;  // W: the floor edge facing the camera
  const lx = lRight ? b.max.x + gap : b.min.x - gap;  // L: same, left/right
  const hx = hsx > 0 ? b.max.x + gap : b.min.x - gap; // H: screen-outermost corner, pushed out
  const hz = hsz > 0 ? b.max.z + gap : b.min.z - gap; //    diagonally so it clears the build
  dims.lines = {
    'dim-w': line(V(b.min.x, floorY, wz), V(b.max.x, floorY, wz), V(0, 0, wFront ? 1 : -1)),
    'dim-h': line(V(hx, b.min.y, hz), V(hx, b.max.y, hz), V(hsx, 0, hsz).normalize()),
    'dim-l': line(V(lx, floorY, b.min.z), V(lx, floorY, b.max.z), V(lRight ? 1 : -1, 0, 0)),
  };
  const geo = new THREE.BufferGeometry().setFromPoints(segs);
  dims.group = new THREE.Group();
  // depth-tested (unlike the measure tool): the lines sit OUTSIDE the box, so
  // any segment the model hides is genuinely behind the build — occluding it
  // reads as physical, and nothing draws over the model
  dims.group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: STAGE_THEMES[stageTheme].dim, transparent: true, opacity: 0.85 })));
  scene.add(dims.group);
}
const dimRay = new THREE.Raycaster();
const dimCover = createDimCoverTest(THREE);   // MOVE_OPT.labels: one walk of the parts per placement pass, see dim-cover.js
function updateDims() { // render-loop: pick edges for the camera, then place labels ON their lines
  if (!dims.on) return;
  const r = canvas.getBoundingClientRect();
  // static camera → nothing to do (edge choice + placement both raycast)
  const key = camera.matrixWorld.elements.map(e => e.toFixed(2)).join() + '|' + r.width + 'x' + r.height;
  if (dims.lastKey === key) return;
  dims.lastKey = key;
  // broad-phase: the model's projected-AABB rect. Points OUTSIDE it are visible
  // for free; points inside get a precise raycast (the rect over-covers at 3/4
  // angles — its empty corners are fine places for a label).
  const b = assembledBox, ctr = b.getCenter(new THREE.Vector3());
  let rx0 = Infinity, ry0 = Infinity, rx1 = -Infinity, ry1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
    if (c.z > 1) continue;
    const sx = (c.x + 1) / 2 * r.width, sy = (1 - c.y) / 2 * r.height;
    rx0 = Math.min(rx0, sx); rx1 = Math.max(rx1, sx);
    ry0 = Math.min(ry0, sy); ry1 = Math.max(ry1, sy);
  }
  const cx = (rx0 + rx1) / 2, cy = (ry0 + ry1) / 2;
  // the desktop parts panel overlays the canvas's right side when open — keep
  // the H line (and clamp all labels) clear of it
  const cp = $('checklist-panel'), cpRect = cp.getBoundingClientRect();
  // a panel the stylesheet has removed (the workspace shell hides the viewer's chrome by display:none, which
  // leaves its class list alone) measures 0 wide at x 0: treat it as absent, or every label clamps to the left edge
  let panelLeft = (!cp.classList.contains('hidden') && !isMobile() && cpRect.width > 0)
    ? cpRect.left - r.left : Infinity;
  // the workspace's safe area (2026-10-12): the labels stay inside it, and corners whose label would land under
  // a panel score as if under the parts panel
  let minX = 40, minY = 24, maxY = r.height - 24;
  if (safeArea) { panelLeft = Math.min(panelLeft, r.width - safeArea.right); minX = safeArea.left + 8; minY = safeArea.top + 8; maxY = r.height - safeArea.bottom - 8; }
  // ---- choose the edges for this view --------------------------------------
  const wFront = camera.position.z >= ctr.z;
  const lRight = camera.position.x >= ctr.x;
  // H: score each vertical corner by how far OUT it projects horizontally —
  // the screen-outermost corner clears the silhouette. Penalize corners under
  // the parts panel; 15% hysteresis so the line doesn't flip-flop mid-orbit.
  let hBest = null, hCur = null;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Vector3(sx > 0 ? b.max.x : b.min.x, ctr.y, sz > 0 ? b.max.z : b.min.z).project(camera);
    if (p.z > 1) continue;
    const px = (p.x + 1) / 2 * r.width;
    // penalize corners whose LABEL would have no room before the panel (pill
    // needs ~90px) — not just corners literally under it
    const score = Math.abs(px - cx) * (px > panelLeft - 90 || (safeArea && px < minX + 90) ? 0.25 : 1);   // the left-edge penalty is the workspace's only
    const cand = { sx, sz, score };
    if (!hBest || score > hBest.score) hBest = cand;
    if (dims.hCorner && sx === dims.hCorner.sx && sz === dims.hCorner.sz) hCur = cand;
  }
  if (!hBest) { for (const id of ['dim-w', 'dim-h', 'dim-l']) $(id).classList.add('hidden'); return; }
  const hPick = (hCur && hBest.score < hCur.score * 1.15) ? hCur : hBest;
  dims.hCorner = hPick;
  const choice = `${wFront}|${lRight}|${hPick.sx},${hPick.sz}`;
  if (choice !== dims.choice || !dims.group) { dims.choice = choice; buildDimLines(wFront, lRight, hPick.sx, hPick.sz); }
  // ---- place the labels on their lines -------------------------------------
  const targets = [...instances.values()].filter(i => i.group.visible).map(i => i.group);
  let coverPrepared = false;
  const modelCovers = (ndcX, ndcY, worldPt) => { // is the model IN FRONT of this line point?
    dimRay.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const maxD = camera.position.distanceTo(worldPt) - 2;
    if (!MOVE_OPT.labels) { const hit = dimRay.intersectObjects(targets, true)[0]; return !!hit && hit.distance < maxD; }
    // the same answer without a scene-graph walk per ray: one walk per pass (dim-cover.js, test/dim-cover.test.mjs)
    if (!coverPrepared) { dimCover.prepare(targets); coverPrepared = true; }
    return dimCover.covers(dimRay, maxD);
  };
  // center-out walk: 0.5, ±1/16, ±2/16 … — the label sits at the line's MIDDLE
  // whenever the view allows and only slides along the line as far as needed
  const T = [0]; for (let k = 1; k <= 8; k++) T.push(k, -k);
  const placedRects = []; // labels must not overlap each other either
  for (const [id, seg] of Object.entries(dims.lines)) {
    const el = $(id);
    const hw = el.offsetWidth / 2 + 8, hh = el.offsetHeight / 2 + 6; // pill half-size + breathing room
    let pos = null, fallback = null, fallbackDist = -1;
    for (const off of T) {
      const t01 = 0.5 + off / 16;
      const wp = seg.a.clone().lerp(seg.c, t01);
      const p = wp.clone().project(camera);
      if (p.z > 1) continue;
      const x = (p.x + 1) / 2 * r.width, y = (1 - p.y) / 2 * r.height;
      const collides = placedRects.some(q => x + hw > q.x0 && x - hw < q.x1 && y + hh > q.y0 && y - hh < q.y1);
      if (!collides) {
        const dc = Math.hypot(x - cx, y - cy);
        if (dc > fallbackDist) { fallbackDist = dc; fallback = { x, y } };
        const inRect = x > rx0 - hw && x < rx1 + hw && y > ry0 - hh && y < ry1 + hh;
        if (!inRect || !modelCovers(p.x, p.y, wp)) { pos = { x, y }; break; } // first clear spot walking out from center
      }
    }
    pos = pos || fallback; // whole line covered → least-bad point (farthest from the model, still on the line)
    if (!pos) { el.classList.add('hidden'); continue; } // entire line behind the camera
    // clamp to the viewport (and clear of the parts panel) — the label pins to
    // the edge if a tight crop pushes its line point off-screen
    const maxX = Math.min(r.width - 40, panelLeft - hw);
    const fx = Math.min(Math.max(pos.x, minX), Math.max(minX, maxX)), fy = Math.min(Math.max(pos.y, minY), Math.max(minY, maxY));
    placedRects.push({ x0: fx - hw, x1: fx + hw, y0: fy - hh, y1: fy + hh });
    el.style.left = fx + 'px';
    el.style.top = fy + 'px';
    el.classList.remove('hidden');
  }
  // first pass after setDims runs with hidden labels (offsetWidth 0) — their
  // real sizes exist next frame; force one more placement pass then
  if (['dim-w', 'dim-h', 'dim-l'].some(id => !$(id).offsetWidth)) dims.lastKey = null;
}

// ---------- outro party dressing ----------
// The finale gets stage treatment: the room dims to night, an HDR-style
// emissive "party room" environment (PMREM, no .hdr file — offline-safe)
// puts colored reflections on the plastic, two hue-drifting party lights
// circle the build, and confetti poppers fire on scene cuts. Everything
// mounts in startCinema and unmounts in stopCinema — instruction pages
// never see any of it.
const party = {
  fade: 0, cuts: 0,
  env: null, sky: null, rig: null, spots: [],
  bgDay: scene.background.clone(), bgNight: new THREE.Color(0x14171e),
  tableDay: table.material.color.clone(), tableNight: new THREE.Color(0x252a32),
};
// The outro sky: a retrowave gradient instead of a flat night colour (Joey
// 2026-08-08). A plain Texture assigned to scene.background is drawn stretched
// across the viewport, which is exactly what a gradient wants — and it is
// SEPARATE from scene.environment, so the party room's PMREM keeps lighting and
// reflecting on the plastic exactly as before. Lazy + cached; 2×256 is plenty
// for a vertical ramp (linear filtering does the smoothing).
function partySky() {
  if (party.sky) return party.sky;
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d').createLinearGradient(0, 0, 0, 256);
  // Canvas top maps to the dome's ZENITH (flipY puts image row 0 at v=1), so
  // these stops read top-down and the horizon sits near the middle. The hot
  // band is deliberately just ABOVE 0.5 — the table disc hides everything
  // below the horizon, so a sunset placed at the true bottom is never seen.
  g.addColorStop(0.00, '#05061a');   // deep space overhead
  g.addColorStop(0.30, '#1a0a38');
  g.addColorStop(0.42, '#4d1566');   // violet
  g.addColorStop(0.50, '#a82f70');   // magenta
  g.addColorStop(0.56, '#ff8a40');   // the JERRARI orange sun line, at eye level
  g.addColorStop(0.62, '#2a0f2e');   // falls off fast under the horizon
  g.addColorStop(1.00, '#07061a');
  const ctx = c.getContext('2d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;   // else the ramp renders washed out
  party.sky = tex;
  return tex;
}
// …hung on a big BackSide dome rather than assigned to scene.background, for
// two reasons: it gives a real HORIZON that tracks the camera as the shot
// orbits (a screen-stretched background can't), and being a mesh it has an
// opacity to CROSSFADE with — the room's existing day→night lerp keeps running
// underneath, so the sky arrives without a pop. depthWrite off + renderOrder
// -1 keep it behind everything; radius sits well inside the 8000 far plane.
function partyDome() {
  if (party.dome) return party.dome;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(6000, 32, 24),
    new THREE.MeshBasicMaterial({ map: partySky(), side: THREE.BackSide,
      transparent: true, opacity: 0, depthWrite: false, fog: false }));
  m.renderOrder = -1;
  party.dome = m;
  return m;
}
function partyEnv() { // lazy: tiny room of glowing panels → PMREM environment
  if (party.env) return party.env;
  const room = new THREE.Scene();
  const panel = (hex, boost, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(boost), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xffffff, 5.0, 6, 6, 0, 9, 0);      // key: big soft ceiling bounce
  panel(0xff4f81, 2.5, 8, 5, -10, 3, 2);    // magenta wash
  panel(0x38b6ff, 2.5, 8, 5, 10, 3, -2);    // cyan wash
  panel(0xffb347, 1.8, 10, 4, 0, 2, -11);   // amber back glow
  const pmrem = new THREE.PMREMGenerator(renderer);
  party.env = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  return party.env;
}
function partyRig() {
  if (party.rig) return party.rig;
  party.rig = new THREE.Group();
  for (const hex of [0xff4f81, 0x38b6ff]) {
    const l = new THREE.PointLight(hex, 2.4, 0, 0); // decay 0: plain intensity at any scale
    party.spots.push(l);
    party.rig.add(l);
  }
  return party.rig;
}

// confetti: one InstancedMesh, bits recycled through a free list
const CONFETTI_N = 400;
const CONFETTI_HEX = [0xff8a40, 0x2f9be0, 0xffd23f, 0xff4f81, 0x7bdff2, 0x9b5de5, 0x3ddc84];
const confetti = { mesh: null, bits: [], free: [], m4: new THREE.Matrix4(), q: new THREE.Quaternion(), s3: new THREE.Vector3() };
function confettiInit() { // sized to the build, so it reads at every camera distance
  if (confetti.mesh) return;
  const w = cinema.size * 0.038;
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(w, w * 0.62),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }),
    CONFETTI_N);
  mesh.frustumCulled = false;
  mesh.raycast = () => {}; // never a tap-to-identify target
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const c = new THREE.Color();
  for (let i = 0; i < CONFETTI_N; i++) {
    mesh.setMatrixAt(i, zero);
    mesh.setColorAt(i, c.setHex(CONFETTI_HEX[i % CONFETTI_HEX.length]));
    confetti.free.push(i);
    confetti.bits.push(null);
  }
  mesh.instanceColor.needsUpdate = true;
  confetti.mesh = mesh;
}
function confettiBurst(origin, dir, count, speed) {
  for (let n = 0; n < count && confetti.free.length; n++) {
    const i = confetti.free.pop();
    confetti.bits[i] = {
      p: origin.clone().addScaledVector(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5), cinema.size * 0.05),
      v: dir.clone()
        .addScaledVector(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5), 0.85)
        .normalize().multiplyScalar(speed * (0.45 + Math.random() * 0.8)),
      q: new THREE.Quaternion().random(),
      ax: new THREE.Vector3().randomDirection(),
      av: 4 + Math.random() * 9,
      age: 0, life: 4.5 + Math.random() * 2.5,
      wob: Math.random() * Math.PI * 2,
    };
  }
}
function confettiPop(count) { // popper at a random azimuth, aimed up across the build
  const az = Math.random() * Math.PI * 2;
  const origin = new THREE.Vector3(
    cinema.center.x + Math.sin(az) * cinema.size * 0.85,
    cinema.center.y + cinema.size * 0.25,
    cinema.center.z + Math.cos(az) * cinema.size * 0.85);
  const dir = new THREE.Vector3(-Math.sin(az) * 0.55, 1, -Math.cos(az) * 0.55);
  confettiBurst(origin, dir, count, cinema.size * (1.4 + Math.random() * 0.7));
}
function updateConfetti(dt, t) {
  if (!confetti.mesh) return;
  const g = cinema.size * 0.85, drag = 1 - Math.min(1, 0.9 * dt);
  let any = false;
  for (let i = 0; i < CONFETTI_N; i++) {
    const b = confetti.bits[i];
    if (!b) continue;
    any = true;
    b.age += dt;
    if (b.age >= b.life) {
      confetti.bits[i] = null;
      confetti.free.push(i);
      confetti.mesh.setMatrixAt(i, confetti.m4.makeScale(0, 0, 0));
      continue;
    }
    b.v.y -= g * dt;
    b.v.multiplyScalar(drag);
    b.p.addScaledVector(b.v, dt);
    b.p.x += Math.sin(t * 5 + b.wob) * cinema.size * 0.05 * dt; // paper flutter
    if (b.p.y < 3) { // touched the table: rest briefly, then shrink away
      b.p.y = 3;
      b.v.multiplyScalar(0.2);
      b.life = Math.min(b.life, b.age + 0.8);
    }
    confetti.q.setFromAxisAngle(b.ax, b.av * dt);
    b.q.premultiply(confetti.q);
    const k = Math.min(1, (b.life - b.age) / 0.5); // shrink out at end of life
    confetti.mesh.setMatrixAt(i, confetti.m4.compose(b.p, b.q, confetti.s3.setScalar(k)));
  }
  if (any) confetti.mesh.instanceMatrix.needsUpdate = true;
}

// ---------- outro cinema ----------
// End-credits loop for the finished build. Scene modes, cut every ~9 s:
//   0 close orbit · 1 high sweep · 2 slow-mo explode (random depth)
//   3 lateral truck-pan across the build · 4 starts exploded, pulls together
//   5 macro detail: telephoto close-up creeping in on one part
// Assembled scenes (0/1/3/5) randomly play a drawer opening and closing.
// Sun + fill lights drift the whole time. Random per visit.
// Mode mix (Joey 2026-08-08): the outro is a FINISHED build, so it should
// celebrate what the thing DOES, not take it apart again. The two exploded
// shots (2 = slow explode, 4 = reverse assembly) were 2-in-7 of every cut and
// are now 2-in-13, while mode 6 — open a drawer and work its faceplate's own
// feature — gets a triple share. Macro keeps its double.
const CINEMA_MODES = [0, 0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 6, 6];
const DETAIL_TYPES = new Set(['Handle', 'QuickLock', 'Foot', 'FootAdhesive', 'Faceplate']); // exterior parts only — no macro shots of hidden stoppers/magnets
const cinema = {
  on: false, last: 0, cut: 99, mode: 0,
  az: 0, azV: 0.1, pol: 1.1, r: 800, rV: 0,
  fov: 40, fovV: 0,
  k: 0, kTarget: 0, assembleFast: false,
  tOff: new THREE.Vector3(), tV: new THREE.Vector3(),
  drawer: null, drawerAt: Infinity, popAt: Infinity,
  size: 400, center: new THREE.Vector3(),
};
function startCinema() {
  const box = new THREE.Box3();
  for (const inst of instances.values()) if (inst.group.visible) box.expandByObject(inst.group);
  box.getCenter(cinema.center);
  const s = box.getSize(new THREE.Vector3());
  cinema.size = Math.max(s.x, s.y * 1.4, s.z);
  cinema.on = true;
  cinema.last = performance.now();
  cinema.cut = 99; // force an immediate scene pick
  cinema.k = 0;
  cinema.drawer = null;
  controls.enabled = false;
  camera.fov = 40; // the cinema owns the camera — undo the cover's telephoto if we jumped from there
  camera.updateProjectionMatrix();
  // party dressing on
  party.fade = 0;
  party.cuts = 0;
  // Re-pick the grounding for the finale (Joey 2026-08-10: the outro read as a
  // build floating in space). Tabletop keeps its floor — grid + reflection — and
  // the reflected confetti and sky are the point, not a cost to avoid. Wall builds
  // still get the clean stage: there is no floor under a wall mount to reflect in.
  applyReflectionQuality();
  scene.environment = partyEnv();
  scene.environmentIntensity = 0; // ramps in with the fade
  scene.add(partyRig());
  partyDome().material.opacity = 0; // crossfades in behind everything
  scene.add(partyDome());
  sun.color.set(0xffe0b3); // warm golden sun for the finale
  // The floor stays for tabletop builds so the finale is grounded like every other
  // page. Same rule as a normal page: hanging builds never show the floor grid.
  grid.visible = !isWallBuild && !isUnderTableBuild;
  wall.visible = false;    // clean cinema stage for wall builds — no floor to stand on
  surface.visible = false; // under-table: updateCinema's per-shot `withSlab` owns this
  confettiInit();
  scene.add(confetti.mesh);
}
function stopCinema() {
  if (!cinema.on) return;
  cinema.on = false;
  controls.enabled = true;
  camera.fov = 40; // a cut may leave a telephoto lens behind
  camera.updateProjectionMatrix();
  sun.intensity = 1.6;
  sun.position.set(300, 600, 400);
  sun.color.set(0xffffff);
  fill.intensity = 0.5;
  // party dressing off — instruction pages get the daylight studio back
  hemi.intensity = 1.1;
  scene.background.copy(party.bgDay);
  table.material.color.copy(party.tableDay);
  grid.visible = !isWallBuild && !isUnderTableBuild; // hanging builds never show the floor grid
  wall.visible = isWallBuild;
  surface.visible = isUnderTableBuild;
  // ⚠ restore the QUALITY TIER's environment, not null — otherwise leaving the
  // outro drops the studio lighting and the build goes flat until something else
  // re-applies it (same class of bug as the theme clones this function restores).
  scene.environment = sceneEnv();
  scene.environmentIntensity = 1;
  hemi.intensity = baseHemi;
  applyShadowQuality(); applyReflectionQuality();
  scene.remove(party.rig);
  if (party.dome) { scene.remove(party.dome); party.dome.material.opacity = 0; }
  scene.remove(confetti.mesh);
  const zero = confetti.m4.makeScale(0, 0, 0); // clear airborne bits for a clean return visit
  confetti.bits.forEach((b, i) => {
    if (!b) return;
    confetti.bits[i] = null;
    confetti.free.push(i);
    confetti.mesh.setMatrixAt(i, zero);
  });
  confetti.mesh.instanceMatrix.needsUpdate = true;
}
function cinemaScene() {
  // a cut mid-drawer-glide must not orphan the drawer open — nor a mid-trick
  // label stranded out of its window
  if (cinema.drawer) {
    for (const m of cinema.drawer.members) m.group.position.copy(basePos(m, false));
    for (const f of (cinema.drawer.trick || [])) {
      const kid = f.inst.group.children[0];
      if (kid) kid.position.set(0, 0, 0);
    }
    cinema.drawer = null;
  }
  cinema.featureOn = null;
  cinema.cut = 0;
  const mode = cinema.mode = CINEMA_MODES[Math.floor(Math.random() * CINEMA_MODES.length)];
  cinema.az = Math.random() * Math.PI * 2;
  cinema.azV = (0.05 + Math.random() * 0.09) * (Math.random() < 0.5 ? -1 : 1);
  cinema.pol = [1.25, 0.8, 1.05, 1.18, 1.0, 1.3, 1.32][mode] + (Math.random() - 0.5) * 0.15;
  cinema.r = cinema.size * [1.5, 2.7, 2.1, 1.6, 2.4, 2.2, 1.35][mode]; // macro sits far back — the long lens does the closing in
  cinema.rV = (Math.random() - 0.5) * cinema.size * 0.04;
  cinema.tOff.set(0, 0, 0);
  cinema.tV.set(0, 0, 0);
  cinema.assembleFast = false;
  cinema.kTarget = 0;
  // every cut re-rolls the lens: normal shots jitter around 40, macro goes telephoto
  cinema.fov = 37 + Math.random() * 8;
  cinema.fovV = (Math.random() - 0.5) * 0.3; // barely-there zoom creep
  if (mode === 2) {              // slow-motion explode — depth varies per visit
    cinema.kTarget = 0.15 + Math.random() * 0.75;
    cinema.rV = cinema.size * 0.09;
  } else if (mode === 3) {       // truck-pan: slide sideways across the front
    const dir = Math.random() < 0.5 ? -1 : 1;
    cinema.azV *= 0.15;          // barely any orbit — the pan carries the shot
    cinema.tOff.x = -dir * cinema.size * 0.45;
    cinema.tV.x = dir * cinema.size * 0.11;
    cinema.tV.y = (Math.random() - 0.5) * cinema.size * 0.015;
  } else if (mode === 4) {       // reverse: parts fly home from an exploded start
    cinema.k = 0.55 + Math.random() * 0.4;
    cinema.assembleFast = true;
  } else if (mode === 5) {       // macro detail: long lens on one small part
    const cand = [...instances.values()].filter(i => i.group.visible && DETAIL_TYPES.has(typeByNode[i.cfg.node]));
    const pick = cand.length ? cand[Math.floor(Math.random() * cand.length)] : null;
    if (pick) {
      cinema.tOff.copy(pick.group.position).sub(cinema.center);
      // shoot from the side the part faces, so the build doesn't block the shot
      cinema.az = Math.atan2(cinema.tOff.x, cinema.tOff.z) + (Math.random() - 0.5) * 1.2;
    }
    cinema.fov = 11 + Math.random() * 6;
    cinema.fovV = -(0.15 + Math.random() * 0.3); // slow zoom-in — the "lean closer" feel
    cinema.azV *= 0.3;                           // long lens: tiny moves read big
    cinema.rV = -cinema.size * 0.015;            // gentle push-in
    cinema.tV.set((Math.random() - .5), (Math.random() - .5) * 0.6, (Math.random() - .5))
      .multiplyScalar(cinema.size * 0.012);      // slight frame drift
  } else if (mode === 6) {       // FEATURE: open a drawer and work its faceplate
    // Frame a real drawer three-quarters-on from the FRONT, close enough to
    // read the plate — the glide scheduler below then opens that exact drawer
    // (cinema.featureOn) instead of a random one, and lifts its label.
    const drawers = [...instances.values()].filter(i => typeByNode[i.cfg.node] === 'Drawer' && i.group.visible);
    const pick = drawers.length ? drawers[Math.floor(Math.random() * drawers.length)] : null;
    if (pick) {
      cinema.featureOn = pick;
      cinema.tOff.copy(pick.group.position).sub(cinema.center).multiplyScalar(0.85);
      cinema.az = (Math.random() - 0.5) * 1.15;  // near the front, drawers open toward +Z
    }
    cinema.fov = 26 + Math.random() * 7;
    cinema.azV *= 0.28;                          // hold the framing while it works
    cinema.rV = -cinema.size * 0.02;             // drift in a touch
  }
  // under-table builds: some assembled wide shots dip below the horizon and
  // bring the mounting slab into frame — the build lives under a surface, so
  // show it off from underneath. Explode and macro scenes keep the clean
  // floating stage (exploding parts would clip up through the slab).
  if (isUnderTableBuild) {
    const withSlab = (mode === 0 || mode === 1 || mode === 3) && Math.random() < 0.55;
    surface.visible = withSlab;
    if (withSlab) cinema.pol = 1.8 + Math.random() * 0.35; // ~103°–123°: under the slab, looking up
  }
  camera.fov = cinema.fov;
  camera.updateProjectionMatrix();
  // drawer play only when the build is (or ends up) assembled
  // NB set after the mode chain, so mode 6's short delay lives here or it gets
  // overwritten — the feature shot is the whole point of that cut, so it opens
  // almost immediately rather than after the usual idle beat.
  cinema.drawerAt = mode === 6 ? 0.35
    : (mode === 0 || mode === 1 || mode === 3 || mode === 5) ? 1 + Math.random() * 3 : Infinity;
  cinema.drawer = null;
  // confetti: the first cut gets a two-sided volley, later cuts usually one pop
  if (party.cuts++ === 0) { confettiPop(90); confettiPop(90); }
  else if (Math.random() < 0.7) confettiPop(50 + Math.floor(Math.random() * 40));
  cinema.popAt = 3 + Math.random() * 4; // occasional mid-scene sprinkle
}
const easeSm = t => t * t * (3 - 2 * t);
function updateCinema(now) {
  const dt = Math.min(0.05, (now - cinema.last) / 1000);
  cinema.last = now;
  if ((cinema.cut += dt) > 9) cinemaScene();
  cinema.az += cinema.azV * dt;
  cinema.r += cinema.rV * dt;
  cinema.tOff.addScaledVector(cinema.tV, dt);
  camera.fov = (cinema.fov += cinema.fovV * dt);
  camera.updateProjectionMatrix();
  // explode factor: drifts out slowly, pulls home fast (faster still on cuts)
  const speed = cinema.kTarget > cinema.k ? 0.05 : (cinema.assembleFast ? 0.4 : 0.9);
  cinema.k += Math.sign(cinema.kTarget - cinema.k) * Math.min(Math.abs(cinema.kTarget - cinema.k), speed * dt);
  if (cinema.k > 0.001) {
    for (const inst of instances.values())
      inst.group.position.lerpVectors(basePos(inst, false), exploded.get(inst.cfg.id), cinema.k);
    cinema.kDirty = true;
  } else if (cinema.kDirty) {
    // k just hit zero — settle everything exactly home (the lerp freezes a few
    // mm short otherwise); an active drawer glide re-applies itself below
    cinema.kDirty = false;
    for (const inst of instances.values()) inst.group.position.copy(basePos(inst, false));
  }
  // a random drawer glides open and shut while the build sits assembled.
  // Every glide rolls its own personality: how far it opens (30–95% of the
  // drawer's travel) and how fast it opens, how long it sits open, and how
  // fast it closes — bigger pulls naturally take a little longer.
  if (cinema.cut > cinema.drawerAt && !cinema.drawer && cinema.k < 0.01) {
    const drawers = [...instances.values()].filter(i => typeByNode[i.cfg.node] === 'Drawer' && i.group.visible);
    if (drawers.length) {
      // a feature cut opens the drawer it framed; every other cut picks freely
      const carrier = (cinema.featureOn && drawers.includes(cinema.featureOn))
        ? cinema.featureOn : drawers[Math.floor(Math.random() * drawers.length)];
      const feature = carrier === cinema.featureOn;
      const travel = drawerStop();                                    // the full pull: the back wall at the stopper
      const frac = feature ? 0.55 + Math.random() * 0.25              // enough to read, not a full yank
        : 0.3 + Math.random() * 0.65;                                 // 30%..95% open
      const members = [carrier, ...[...instances.values()].filter(x => x.cfg.rides === carrier.cfg.id)];
      cinema.drawer = {
        members, t: 0,
        span: travel * frac,
        tOpen: 0.6 + frac * 0.9 + Math.random() * 0.6,
        tHold: feature ? 2.6 + Math.random() * 0.8 : 0.4 + Math.random() * 2.0,
        tClose: 0.6 + frac * 0.9 + Math.random() * 0.8,
        // …and the LABEL lifts out of its window while it sits open, exactly
        // the way a tap does. Labels only, deliberately: the accent has a
        // removal ritual too, but a panel detaching reads as the plate coming
        // APART, and this shot is meant to say "your labels swap" — the one
        // feature the finished build actually performs. NODE_RITUALS first, so
        // Classic Pro's angled slot keeps its diagonal for free; a family with
        // no label finds no rider and the shot is a clean deep pull instead.
        trick: feature ? members.filter(m => typeByNode[m.cfg.node] === 'Label').map(m => {
          const path = NODE_RITUALS[m.cfg.node] || RITUALS.Label;
          return { inst: m, to: path.path[path.path.length - 1] };
        }) : [],
      };
    }
    cinema.drawerAt = cinema.cut + 3.5 + Math.random() * 3; // maybe another one later
  }
  if (cinema.drawer) {
    const d = cinema.drawer;
    d.t += dt;
    let off = 0;
    if (d.t < d.tOpen) off = easeSm(d.t / d.tOpen);
    else if (d.t < d.tOpen + d.tHold) off = 1;
    else if (d.t < d.tOpen + d.tHold + d.tClose) off = 1 - easeSm((d.t - d.tOpen - d.tHold) / d.tClose);
    for (const m of d.members) {
      const p = basePos(m, false);
      p.z += d.span * off;
      m.group.position.copy(p);
    }
    // …and while it sits fully open, the dressing performs. Driven straight off
    // the cinema clock (not slideRitual's tweens, which run on the step clock
    // and would fight a cut); the offset rides the group's INNER CHILD, the
    // same place the tap ritual puts it, so nothing else has to know.
    if (d.trick && d.trick.length) {
      const inHold = d.t - d.tOpen;
      const u = inHold <= 0 ? 0
        : inHold < 0.45 ? easeSm(inHold / 0.45)                       // lift
        : inHold < d.tHold - 0.5 ? 1                                  // hold it up
        : inHold < d.tHold ? 1 - easeSm((inHold - (d.tHold - 0.5)) / 0.5)  // reseat
        : 0;
      for (const f of d.trick) {
        const kid = f.inst.group.children[0];
        if (kid) kid.position.set(f.to[0] * u, f.to[1] * u, f.to[2] * u);
      }
    }
    if (d.t >= d.tOpen + d.tHold + d.tClose) {
      for (const f of (d.trick || [])) {           // never strand a lifted label
        const kid = f.inst.group.children[0];
        if (kid) kid.position.set(0, 0, 0);
      }
      cinema.drawer = null;
    }
  }
  const c = cinema.center.clone().add(cinema.tOff);
  camera.position.set(
    c.x + cinema.r * Math.sin(cinema.pol) * Math.sin(cinema.az),
    c.y + cinema.r * Math.cos(cinema.pol),
    c.z + cinema.r * Math.sin(cinema.pol) * Math.cos(cinema.az)
  );
  camera.lookAt(c);
  const t = now / 1000;
  // dimmer, warmer drift than the instruction pages — the party rig carries the color
  sun.intensity = 0.95 + 0.4 * Math.sin(t * 0.35);
  sun.position.set(650 * Math.cos(t * 0.12), 480 + 160 * Math.sin(t * 0.2), 650 * Math.sin(t * 0.12));
  fill.intensity = 0.3 + 0.22 * Math.sin(t * 0.23 + 2);
  // night falls over ~1.1 s while the HDR environment ramps in
  if (party.fade < 1) {
    const f = easeSm(party.fade = Math.min(1, party.fade + dt / 1.1));
    scene.background.lerpColors(party.bgDay, party.bgNight, f);
    if (party.dome) party.dome.material.opacity = f;   // the retrowave sky rides the same fade
    table.material.color.lerpColors(party.tableDay, party.tableNight, f);
    hemi.intensity = baseHemi - (baseHemi * 0.68) * f;   // fade from the TIER's hemi, not a hardcoded 1.1
    scene.environmentIntensity = 0.55 * f;
  }
  // party lights circle in opposite directions, hues slowly drifting apart
  const hue = t * 0.025, pr = cinema.size * 1.7, py = cinema.center.y;
  party.spots[0].color.setHSL(hue % 1, 0.8, 0.55);
  party.spots[1].color.setHSL((hue + 0.45) % 1, 0.8, 0.55);
  party.spots[0].position.set(cinema.center.x + Math.cos(t * 0.31) * pr, py + cinema.size * 1.1, cinema.center.z + Math.sin(t * 0.31) * pr);
  party.spots[1].position.set(cinema.center.x - Math.cos(t * 0.22) * pr, py + cinema.size * 0.9, cinema.center.z - Math.sin(t * 0.22) * pr);
  if (cinema.cut > cinema.popAt) {
    confettiPop(25 + Math.floor(Math.random() * 25));
    cinema.popAt = cinema.cut + 2.5 + Math.random() * 3.5;
  }
  updateConfetti(dt, t);
}

// thin pointer line from the identify card to the selected part, updated every
// frame so it tracks orbiting and the drawer-open slide
function updatePointerLine() {
  const svg = $('pointer-line');
  if (!selectedId) { svg.classList.add('hidden'); return; }
  const inst = instances.get(selectedId);
  const p = inst.group.position.clone().add(selAnchor);
  // track the label lift / accent pop — the child offset is group-local, so
  // rotate it into world space (accents are group-rotated 180°)
  if (inst.group.children[0]) p.add(inst.group.children[0].position.clone().applyQuaternion(inst.group.quaternion));
  p.project(camera);
  if (p.z > 1 || !inst.group.visible) { svg.classList.add('hidden'); return; }
  const wrap = document.getElementById('stage-wrap').getBoundingClientRect();
  const card = $('identify-card').getBoundingClientRect();
  // the card can be selected yet not shown (the dock's open parts panel hides it - one sheet at a time): no line from nowhere
  if (!card.width) { svg.classList.add('hidden'); return; }
  const line = svg.querySelector('line');
  line.setAttribute('x1', card.left - wrap.left + card.width / 2);
  line.setAttribute('y1', card.top - wrap.top);
  line.setAttribute('x2', (p.x + 1) / 2 * wrap.width);
  line.setAttribute('y2', (1 - p.y) / 2 * wrap.height);
  svg.classList.remove('hidden');
}

// ---------- bidirectional planner sync ----------
// The planner opens us with a live opener ref, so option changes round-trip
// both ways. Applying a received change must NOT re-post (loop guard). Static
// kits (no build) never sync.
let applyingRemote = false;
// the only shelf-lip values that may cross the relay - anything else is dropped
const LIP_MODES = new Set(['none', 'front', 'both']);
// the only drawer-body values that may cross the relay (absence of `variant` = 'standard')
const VARIANT_MODES = new Set(['standard', 'gridfinity']);
/* The only drawer-CLOSURE values that may cross the relay (absence of `closure` = 'none').
   ⚠ Added 2026-12-18 with Push-Click. Until then every one of these three places tested
   `=== 'magnet'`, which was the whole truth while magnets were the only released closure; with a
   third value that test SILENTLY FLATTENED Push-Click to "none" on the way out, and made a
   push-click/none change invisible to the echo check. Mirrors js/catalog/data.js's closure list
   the way LIP_MODES and VARIANT_MODES above mirror theirs: the viewer is build-free and has no
   GEN2 to read. A fourth closure goes here too. */
const CLOSURE_MODES = new Set(['magnet', 'pushclick']);
/* Which of them a WALL build cannot take, mirroring `noWall` in js/catalog/data.js: the push-click
   latch runs out through the case's back hole and stands proud behind it. schema.js's decode is the
   real gate; this is the fence at the mutation, so no caller can write one onto a live wall record. */
const NO_WALL_CLOSURES = new Set(['pushclick']);
const closureMode = (u) => CLOSURE_MODES.has(u.closure) ? u.closure : 'none';
function currentOpts() {
  if (!build) return null;
  const closures = {};
  for (const u of build.placed) if (u.fill === 'decor' || u.fill === 'classic') closures[u.id] = closureMode(u);
  // shelf lips ride the same per-unit-map shape as closures, keyed by unit id.
  // Every SHELF gets an entry (true or false) so the receiver can tell "lip
  // turned off" from "this unit is not a shelf" - the map's own absence of a
  // key is what means the latter.
  const lips = {};
  for (const u of build.placed) if (u.fill === 'shelf') lips[u.id] = u.lip ?? 'none';
  // Standard / Gridfinity drawer bodies, the same per-unit-map shape: every DECOR
  // unit gets an entry, whether or not its size has a Gridfinity version - the
  // generator keeps a variant on a size without one and renders the standard body
  const variants = {};
  for (const u of build.placed) if (u.fill === 'decor') variants[u.id] = u.variant === 'gridfinity' ? 'gridfinity' : 'standard';
  // the labels (label plan step 2): `labels` for every DECOR unit ("" = none), `labelBadges` for the labelled ones (null =
  // absent = the generator predicts), the cleaned `labelStyle` - all CLEANED on the way out (label-panel.js labelOptsOf), and
  // `buildId` FIRST when this build has one, so the receiver can refuse a message meant for another build
  const lo = labelOptsOf(build);
  // buildPlate goes out RESOLVED (a build that never stored one sends the default, 'powder'), and LAST, in the
  // same key order as the planner's post - its echo guard compares the two JSON strings
  return { ...(lo.buildId ? { buildId: lo.buildId } : {}), closures, lips, variants, labels: lo.labels, labelBadges: lo.labelBadges, labelStyle: lo.labelStyle,
    removedStoppers: build.removedStoppers || [], wallStagger: !!build.wallStagger, handleStyle: build.handleStyle, faceStyle: build.faceStyle, backCover: !!build.backCover, feet: build.feet === 'adhesive' ? 'adhesive' : 'tpu', buildPlate: plateFinishOf(build) };
}
// The planner window, wherever we live: a popped-out tab talks to its opener,
// the docked split-view iframe talks to its parent.
const plannerWin = () => window.opener || (window.parent !== window ? window.parent : null);
// ⚠ RELAY AUTHENTICATION (2026-10-03): every post to the planner goes through plannerRelay.post (a real target origin, never
// "*"), and the message listener acts only on plannerRelay.trusted(e) - THE planner window, from an allowed origin. See relay-auth.js.
const plannerRelay = createPlannerRelay({ selfLoc: location, referrer: document.referrer, plannerWin });

// ---- palette relay (2026-07-19) ----
// Filament colors persist in VIEWER localStorage, which browsers PARTITION
// when the viewer runs as the planner's cross-site dock iframe — a popped-out
// tab can't see the dock's picks. The planner (first-party storage) relays:
// every local save posts the stamped palette to it; it caches the newest and
// replays it on every viewerReady. Newest-wins by stamp; a viewer holding a
// NEWER palette answers back once so the cache converges (adopting the
// sender's stamp makes the next comparison equal, ending the exchange).
let applyingRemoteColors = false;
function postColorsToPlanner() {
  const pw = plannerWin();
  if (applyingRemoteColors || !build || !pw) return;
  plannerRelay.post({ gen2: 'colors', t: colorsT, colors: customColors, on: useCustom, user: userPalette });
}
// keep only well-formed entries — hex must be a color, and a shop page is the catalog's for that name, never the entry's own
// (palette values end up in material colors, in style attributes and in link hrefs)
function cleanPalette(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;   // a crafted key must not reach `out`'s prototype
    if (!v || typeof v.hex !== 'string' || !/^#[0-9a-fA-F]{3,8}$/.test(v.hex)) continue;
    const e = shopLink({ name: String(v.name || ''), hex: v.hex }, v);
    out[k] = carryCustom(e, v);   // a filament of the visitor's own keeps its block, and then no link (colors/custom-filament.js)
  }
  return compactStrips(out);   // a link, a look or a saved palette with a gap in its strip colours is closed up (chevron-mix.js)
}
// a per-unit layer from outside data (a scheme, an undo entry, a look being shown): unitId -> a palette, each checked
function cleanOverrides(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [u, m] of Object.entries(o)) {
    if (u === '__proto__' || u === 'constructor' || u === 'prototype') continue;
    const c = cleanPalette(m);
    if (Object.keys(c).length) out[u] = c;
  }
  return out;
}
function applyRemoteColors(d) {
  if (typeof d.t !== 'number' || !d.colors || typeof d.colors !== 'object') return;
  if (d.t <= colorsT) { if (colorsT > d.t) postColorsToPlanner(); return; } // ours is newer — teach the cache instead
  applyingRemoteColors = true;
  try {
    previewLook = null;
    customColors = tpuFeet(cleanPalette(d.colors));
    useCustom = !!d.on;
    userPalette = d.user && typeof d.user === 'object' ? cleanPalette(d.user) : structuredClone(customColors);
    colorsT = d.t;
    persistColors();
    applyPalette();
  } finally { applyingRemoteColors = false; }
}
// ---- store-preference relay (2026-07-25) ----
// Rides the SAME newest-wins-by-stamp pattern as the palette, and for the same
// reason: the preference lives in viewer localStorage, which is partitioned in
// the dock iframe. Deliberately NOT on the buildOptions channel — that calls
// regenerate(), and rebuilding the 3D scene because you changed store would be
// absurd. `booted` isn't required: this touches no scene state.
let applyingRemoteStore = false;
function postStorePrefToPlanner() {
  const pw = plannerWin();
  if (applyingRemoteStore || !pw) return;
  plannerRelay.post({ gen2: 'store', t: storePrefT, store: storePref });
}
function applyRemoteStore(d) {
  if (typeof d.t !== 'number' || !STORE_BY_ID[d.store]) return;
  if (d.t <= storePrefT) { if (storePrefT > d.t) postStorePrefToPlanner(); return; } // ours is newer — teach the cache
  applyingRemoteStore = true;
  try {
    storePrefT = d.t;                       // adopt the sender's stamp so the exchange converges
    setStorePref(d.store, { relay: false }); // no re-stamp, no echo
    persistStorePref();
  } finally { applyingRemoteStore = false; }
}
let syncBuildToPlanner = () => {
  const pw = plannerWin();
  if (applyingRemote || !build || !pw) return;
  plannerRelay.post({ gen2: 'buildOptions', opts: currentOpts() });
};
// ---- live layout sync (planner → viewer, 2026-07-19) ----
// The planner posts its FULL serialized build (same shape as the #build= hash)
// whenever units are placed / moved / removed there; options keep riding the
// buildOptions channel below. While the planner reports the layout blocked
// (floating case, non-flat top, … — its own greyed-button reasons), the page
// pauses under #blocked-overlay with the reason; the old scene stays mounted
// so the next legal layout regenerates in place. Mount/length changes reload
// onto the new hash instead (backdrop + parts pool are page-lifetime).
let booted = false, layoutRetryTimer = 0, optsRetryTimer = 0;
/* AN EDIT WHOSE PARTS DID NOT LOAD PUTS THE VEIL UP TOO (regenerate), AND TAKES IT DOWN (2026-12-23). Only a layout from the
   planner's window ever took it down, so in the merged planner it stayed over a build that was drawn again, until a reload.
   ownVeil: it is regenerate's, and its next redraw that works hides it. One the planner's window put up waits for that
   window: a build option can redraw the old layout under it. `lost`: the files did not come (notThere), which is nobody's
   build to fix, so it says that and has Try again */
let ownVeil = false;
const VEIL = { title: $('blocked-title').textContent, hint: $('blocked-hint').textContent };
const LOST = { title: 'Some parts didn’t load', reason: 'Their files didn’t arrive. Check your connection, then try again. If it happens again, wait a few minutes first.', hint: 'Your change is kept, and shows here once the files load.' };
function showBlocked(reason, { own = false, lost = false } = {}) {
  ownVeil = own;
  $('blocked-title').textContent = lost ? LOST.title : VEIL.title;
  $('blocked-reason').textContent = reason;
  $('blocked-hint').textContent = lost ? LOST.hint : VEIL.hint;
  $('blocked-again').classList.toggle('hidden', !lost);
  $('blocked-overlay').classList.remove('hidden');
}
function hideBlocked() { ownVeil = false; $('blocked-overlay').classList.add('hidden'); }
/* the card in the middle of what the workspace's panels leave free, as the build is: on a phone on its side a sheet covers the lower right */
function placeVeil() { const a = safeArea; $('blocked-overlay').style.padding = a ? `${a.top}px ${a.right}px ${a.bottom}px ${a.left}px` : ''; }
/* in the planner the workspaces redraw (app.js onAgain): the record is theirs, and Measure, the selection and an open drawer are
   theirs to put back. The button rests a moment, or a press with no connection would show nothing at all */
$('blocked-again').onclick = async () => {
  const b = $('blocked-again'), had = document.activeElement === b; b.disabled = true;
  const redraw = async () => {
    if (typeof opts !== 'undefined' && opts.onAgain) return opts.onAgain();
    const on = dims.on; await regenerateLatest(); setDims(on);
  };
  try { await Promise.all([redraw(), new Promise(r => setTimeout(r, 600))]); }
  finally { b.disabled = false; if (had && document.activeElement === document.body) b.focus({ preventScroll: true }); }   // a disabled button lets go of the keyboard
};
/* The no-op/echo guard for an incoming layout. WARNING: every per-unit field
   the generator READS must appear here, or a layout that changes only that
   field is misread as an echo and DROPPED. It must also stay in step with the
   planner's own `layoutSig` - that one decides whether a layout is POSTED, this
   one whether it is APPLIED, and a field in one but not the other is a silent
   half-broken channel (exactly how `lip` shipped: the planner posted the
   change, this key ignored it, the toggle did nothing). */
const layoutKey = b => JSON.stringify([b.mount, +b.length, (b.placed || []).map(u =>
  [u.id, u.x, u.y, u.w, u.hh, u.fill, u.shelves || 0, u.label || '', JSON.stringify(u.labelBadge ?? null), u.closure || '', u.lip || '', u.variant || '', JSON.stringify(u.interior ?? null)]),
  // the build's label style re-renders every label (the planner's layoutSig carries it as `ls`)
  JSON.stringify(b.labelStyle ?? null),
  // the build's own id (the planner's layoutSig carries it as `id`): without it a layout differing only in the id is dropped,
  // and a viewer booted from an official kit never learns the id the planner minted - so its relay gate would never engage
  b.buildId || '',
  // the drawers' uploaded icons (the planner's layoutSig carries them as `up`): they live in the label list, not the units
  uploadsKey(b),
  // the drawers' part labels and colour stripes (label-look.js): they live in the label list too, so a layout that changes only
  // a part item, a stripe or its position must still apply. ⚠ The planner's layoutSig carries no such field (2026-10-10): it
  // posts a layout when a drawer's WORDS change - which a different part label nearly always brings - but not for a change to
  // a label's item or stripe alone.
  labelLooksKey(b)]);
async function applyRemoteLayout(nb) {
  if (!booted || !nb || !Array.isArray(nb.placed) || !nb.placed.length) return;
  if (regenBusy) { // mid-regenerate from an earlier message — retry, never drop the newest state
    clearTimeout(layoutRetryTimer);
    layoutRetryTimer = setTimeout(() => applyRemoteLayout(nb), 250);
    return;
  }
  hideBlocked();
  if (layoutKey(nb) === layoutKey(build)) { // no-op/echo (e.g. the viewerReady handshake)
    if (syncLabelList(nb, build) && labelEdit) renderLabelEditorState();   // the planner's label list moved on (an upload replaced there)
    return;
  }
  /* Only the labels (words, badges, style) and/or the build id changed: copy them and refresh the label meshes in place.
     The manifest does not depend on any of them, and the full path's regenerate() would deselect - closing the card the
     user has open on every planner keystroke (and on the one-off layout that hands an official kit its id). */
  if (labelOnlyDiff(nb, build, layoutKey)) {
    applyingRemote = true;
    try {
      const idMoved = !!nb.buildId && nb.buildId !== build.buildId;
      const changedUnits = copyLabelFields(nb, build);
      originalBuild = structuredClone(nb); // the Reset-to-original baseline follows the planner, as on the full path
      // the card is told FIRST: a draft open on a drawer the planner just changed is dropped before the meshes rebuild (refreshing
      // first rebuilt the abandoned draft onto the 3D label - review D3); and a draft typed under another build id belongs to that
      // build, so a new id drops it too - it used to be saved into the new build on the next blur (review D6)
      renderLabelEditorState({ remote: idMoved && labelEdit ? [...changedUnits, labelEdit.unit.id] : changedUnits });
      refreshLabelTexts();
      renderOptions();   // the Labels block mirrors labelStyle
    } finally { applyingRemote = false; }
    return;
  }
  if (nb.mount !== build.mount || +nb.length !== +build.length) {
    location.hash = '#build=' + btoa(unescape(encodeURIComponent(JSON.stringify(nb))));
    location.reload(); // hash-only changes don't navigate — force it
    return;
  }
  let gen;
  try { gen = generateManifest(nb); }
  catch (err) { showBlocked('This layout can’t be shown: ' + ((err && err.message) || err)); return; }
  if (!gen.manifest) { showBlocked((gen.errors || []).join(' · ') || 'This layout can’t be shown.'); return; }
  applyingRemote = true;
  try {
    build = nb;
    originalBuild = structuredClone(nb); // the Reset-to-original baseline follows the planner
    await regenerate();
  } finally { applyingRemote = false; }
}
addEventListener('message', (e) => {
  // part-preview accepts NO incoming messages (v1 protocol is outbound-only) —
  // explicit, not just the !build guard below: this mode lives inside a page we
  // don't control, and the planner relay handlers must be unreachable from it
  if (IS_PART) return;
  // relay authentication: only THE planner window (opener / dock parent) on an allowed origin - anyone else is ignored whole
  if (!plannerRelay.trusted(e)) return;
  onPlannerMessage(e.data);
});
// the relay's handler, reached ONLY through the trust gate above (or its own retry below, with data that already passed it)
async function onPlannerMessage(d) {
  if (!d || !build) return;
  if (d.gen2 === 'layoutBlocked' && typeof d.reason === 'string') { showBlocked(d.reason); return; }
  if (d.gen2 === 'layout' && d.build) { await applyRemoteLayout(d.build); syncRelayRejected(); return; }
  if (d.gen2 === 'buildRejected') { noteRelayRejected(d); return; }
  if (d.gen2 === 'colors') { applyRemoteColors(d); return; }
  if (d.gen2 === 'store') { applyRemoteStore(d); return; }
  if (d.gen2 === 'theme') { // the planner's dark-mode switch, relayed like the palette
    const th = (d.theme === 'dark' || d.theme === 'retrowave') ? 'dark' : 'light';
    if (th !== stageTheme) {
      applyStageTheme(th); // no track() here — the planner already counted its own switch
      try { localStorage.setItem('gen2-theme', th); } catch (e) { /* private mode */ }
      labelThemeBtn();
    }
    return;
  }
  if (d.gen2 !== 'buildOptions' || !d.opts) return;
  if (regenBusy) {
    // mid-regenerate from an earlier message: RETRY, never drop (the layout channel's rule since 2026-07-19). Until 2026-10-03
    // this returned, and a planner change to a build-level option (handle style, back cover, plate...) made during that window
    // was lost for good - the layout that follows does not carry those in its key, so it was dropped as an echo (Sol 01a0fffd, 1).
    // Newest wins: a later message replaces a pending retry, exactly like layoutRetryTimer.
    clearTimeout(optsRetryTimer);
    // ⚠ retried by CALLING the handler: a re-dispatched MessageEvent has no origin/source, so the trust gate would drop it
    optsRetryTimer = setTimeout(() => onPlannerMessage(d), 250);
    return;
  }
  const o = d.opts;
  // a message naming ANOTHER build (both ends have an id and they differ) is dropped whole - a stale popped-out tab must
  // not write into whichever drawer now carries the same unit number. No id on either side = legacy / official kit = accepted.
  const lc = labelOptsChanges(build, o);
  if (lc.mismatch) { noteBuildMismatch(o); return; }
  // ignore a message that matches our current state — this is what breaks the
  // planner↔viewer echo loop (an applied change bounces back identical → dropped)
  let changed = false;
  // compares the WHOLE value, not just magnet-ness (2026-12-18): with Push-Click released, a
  // magnet-only test called a push-click/none swap "unchanged" and dropped the message
  if (o.closures) for (const u of build.placed) if (o.closures[u.id] && o.closures[u.id] !== closureMode(u)) changed = true;
  if (Array.isArray(o.removedStoppers) && [...o.removedStoppers].sort().join(',') !== [...(build.removedStoppers || [])].sort().join(',')) changed = true;
  if (typeof o.wallStagger === 'boolean' && o.wallStagger !== !!build.wallStagger) changed = true;
  if (o.handleStyle && o.handleStyle !== build.handleStyle) changed = true;
  if (o.faceStyle && o.faceStyle !== build.faceStyle) changed = true;
  if (typeof o.backCover === 'boolean' && o.backCover !== !!build.backCover) changed = true;
  if ((o.feet === 'tpu' || o.feet === 'adhesive') && o.feet !== (build.feet === 'adhesive' ? 'adhesive' : 'tpu')) changed = true;
  // compared RESOLVED, so a planner's 'powder' against a build that never stored a plate is no change
  if (PLATE_FINISHES.includes(o.buildPlate) && o.buildPlate !== plateFinishOf(build)) changed = true;
  if (o.lips) for (const u of build.placed)
    if (u.fill === 'shelf' && LIP_MODES.has(o.lips[u.id]) && o.lips[u.id] !== (u.lip ?? 'none')) changed = true;
  if (o.variants) for (const u of build.placed)
    if (u.fill === 'decor' && VARIANT_MODES.has(o.variants[u.id]) &&
        o.variants[u.id] !== (u.variant === 'gridfinity' ? 'gridfinity' : 'standard')) changed = true;
  // the three label booleans are kept APART from `changed`: a message whose only differences are label words, badges and/or
  // the label style refreshes the label meshes in place and never regenerates (regenerate() would deselect, closing the
  // card the planner user's edit was meant to update)
  const labelChanged = lc.text || lc.badge || lc.style;
  if (!changed && !labelChanged) return;
  applyingRemote = true;
  try {
    // "none" is stored as ABSENCE, the planner's own rule (it deletes the field; its layouts never carry "none") - storing
    // the resolved "none" here left layoutKey reading 'none' against the planner's '', so the next layout was never an echo
    // and the label-only path never taken: one planner keystroke regenerated the build and closed the card (e2e, 2026-10-03)
    /* whitelisted on the way IN too (2026-12-18): `else if (c)` took any string the other side sent.
       A wall build refuses a noWall closure here as well - schema.js would strip it on the next
       decode, but a live record should never hold one in between. */
    if (o.closures) for (const u of build.placed) {
      const c = o.closures[u.id];
      if (c === 'none') delete u.closure;
      else if (CLOSURE_MODES.has(c) && !(NO_WALL_CLOSURES.has(c) && build.mount === 'wall')) u.closure = c;
    }
    if (Array.isArray(o.removedStoppers)) build.removedStoppers = o.removedStoppers;
    if (typeof o.wallStagger === 'boolean') build.wallStagger = o.wallStagger;
    if (o.handleStyle) build.handleStyle = o.handleStyle;
    if (o.faceStyle) build.faceStyle = o.faceStyle;
    if (typeof o.backCover === 'boolean') build.backCover = o.backCover;
    if (o.feet === 'tpu' || o.feet === 'adhesive') build.feet = o.feet;
    if (PLATE_FINISHES.includes(o.buildPlate)) build.buildPlate = o.buildPlate;   // anything else is dropped
    if (o.lips) for (const u of build.placed) {
      if (u.fill !== 'shelf' || !LIP_MODES.has(o.lips[u.id])) continue;
      const v = o.lips[u.id];
      if (v === 'none') delete u.lip; else u.lip = v;      // absence IS "no lip"
    }
    if (o.variants) for (const u of build.placed) {
      if (u.fill !== 'decor' || !VARIANT_MODES.has(o.variants[u.id])) continue;
      if (o.variants[u.id] === 'gridfinity') u.variant = 'gridfinity'; else delete u.variant;   // absence IS standard
    }
    const wordsBefore = labelChanged ? new Map(build.placed.map((u) => [u.id, u.label || ''])) : null;
    if (labelChanged) applyLabelOpts(build, o);
    if (changed) await regenerate();                                    // attachLabelTexts runs on the mount, labels included
    else {
      // the drawers whose WORDS the planner changed (its Undo / Redo arrive here): the card first, as on the layout path, so an
      // open draft on one of them is dropped before the meshes rebuild and the card says "Changed in the planner"
      const remote = wordsBefore ? build.placed.filter((u) => (u.label || '') !== wordsBefore.get(u.id)).map((u) => u.id) : [];
      renderLabelEditorState({ remote }); refreshLabelTexts(); renderOptions();
    }
  } finally { applyingRemote = false; }
}

// ---------- (re)mount a manifest ----------
// Builds (or rebuilds) all manifest-derived scene state. Called once at boot and
// again by regenerate() after the options menu mutates `build`. Mount type,
// lights, table/wall/surface and the tween/camera state are page-lifetime and
// live outside this.
async function mountManifest(m) {
  let folded = null;
  if ((FOLD || OPENING || HELP || PAYOFF || QLCLOSE) && build && Array.isArray(build.placed) && build.placed.length && !m.incomplete) {
    if (FRAME && IN_SHELL) try { m = { ...m, steps: frontClose(m) }; } catch (e) { console.warn('front close-up skipped', e); }
    if (QLCLOSE) try { m = { ...m, steps: quickLockClose(m) }; } catch (e) { console.warn('quicklock close-up skipped', e); }
    if (QLCLOSE) try { m = { ...m, steps: clipClose(m) }; } catch (e) { console.warn('clip close-up skipped', e); }   // the same switch: the small parts of the first case
    try { const plan = assemblyPlan(m, build); if (FOLD) m = { ...m, steps: foldSteps(m, plan) }; folded = { plan }; } catch (e) { console.warn('fold skipped', e); }
  }
  // a label's raised text is its own colour zone (label-text.js), dark like the generator's until a filament is picked
  // for it. Set before any material is built, so the zone's first material is already the right colour.
  if (m.instances.some((c) => LABEL_TEXT_NODES.has(c.node)) && !m.colors[zoneKey('Label', LABEL_TEXT_ZONE)]) {
    m.colors[zoneKey('Label', LABEL_TEXT_ZONE)] = LABEL_TEXT_DEFAULTS.hex;
  }

  if (OFFICIAL) {
    // official kits carry their real name — replace the generator's random fun
    // name on the header/tab and brand the intro step. Done here (not at boot)
    // so it survives every regenerate(), which re-runs the generator.
    m.title = OFFICIAL.title;
    const intro = m.steps[0];
    if (intro && intro.checklist) {
      intro.title = buildName(OFFICIAL.title);
      intro.note = (OFFICIAL.tagline ? OFFICIAL.tagline + ' ' : '') +
        (intro.note || '').replace('Your custom build', 'An official kit');
    }
  }
  $('kit-title').textContent = m.title;
  // in the planner (a workspace on <html>) the tab title is the build's, set by app.js (js/ui/names.js tabTitle); every
  // regeneration here had put the generated "… · GEN2 Custom · 185" back (the UI review, 2026-10-16). The plain viewer
  // (the bare address until the cutover) uses the same shape, the build then the product, so a search engine reads
  // "MODULITH Planner" there too and not the generator's bare name (2026-10-19)
  if (!document.documentElement.dataset.ws) document.title = tabTitle(m.title);
  /* ⚠ A MOUNT ADDS THE NEW BUILD'S ROWS TO THESE MAPS; IT NEVER REPLACES THEM. Until loadTemplates has the new GLBs the
     OLD build is still the stage's, its instances and its manifest, and what runs in that window reads their nodes here: a
     Parts tab switch is a goTo, so an applyState over them. Replaced by the new build's maps, an old node the new build no
     longer had found no type, materialFor's colorLocked(zoneKey(undefined)) threw, and the Parts list drew no rows (found
     2026-10-21 deploying the cover seams; the back-cover e2e case flaked on it). And adoptTemplates needs the new rows as
     soon as the files are here. No node changed type across a sweep of 72,480 generated manifests (DECISIONS 2026-10-21),
     so maps that only grow answer for both builds, and a node in both takes the new build's row. drawThumb already adds its
     previews' parts to the same maps. */
  Object.assign(typeByNode, Object.fromEntries(m.parts.map(p => [p.node, p.type])));
  for (const inst of m.instances) { if (inst.type && !typeByNode[inst.node]) typeByNode[inst.node] = inst.type; if (inst.prop) propTypes.add(inst.type); }   // a model billed on another part's row (a hinge's claws)
  Object.assign(partInfoByNode, Object.fromEntries(m.parts.map(p => [p.node, p])));
  // nodeAlias (generate.js), here too: this is the fill adoptTemplates below depends on (see the preview twin above)
  for (const [node, target] of Object.entries(m.nodeAlias || {})) {
    if (typeByNode[target]) typeByNode[node] = typeByNode[target];
    if (partInfoByNode[target]) partInfoByNode[node] = partInfoByNode[target];
  }
  /* THE FILES FIRST, THEN THE SWAP, WITH NO WAIT IN IT (2026-12-23). The manifest used to be the new build's while its files
     loaded, over the old build's instances and pages: a tab opened meanwhile stepped onto a page they had not got and threw,
     and so did everything after a file that never came. Until they are all here, the old build stands whole.
     sceneRev moves before the wait: Colors redraws its panel in the same tick as an Undo of a plate finish, and asks for its
     pictures by that number. They are drawn once the scene is (its pumps wait for regenBusy) */
  sceneRev++;   // a new finished build: the look cards re-snapshot, and the Colors workspace's cached cards are stale
  await loadTemplates(m);
  const atEnd = cur === manifest.steps.length;   // for regenerate: does the stage show the finished build, now that it goes
  assembly = folded;
  manifest = m;
  beat = 0;
  ao.rev++;   // the parts are about to be rebuilt - never accumulate over stale normals
  lookItems = null;   // a look card drawn during the wait took its snapshot of the old parts
  openDoor = null; fitExtras.door = null;   // a remount brings new instances; Build re-opens what it was peeking at through peekUnit
  heldDrawer = null;
  syncBedFinish();   // before any material is built: the plate decides which program they get
  dropStaleAxisMaterials();   // and a faceplate or handle FAMILY change decides which way their layers run
  ensureMaterials();
  adoptTemplates();
  if (plateActive()) ensurePlateUVs();   // plate GLBs ship position+normal only
  buildInstances();
  attachLabelTexts();
  attachChipFills();
  attachCupLids();
  buildGhosts();
  setIncomplete(!!m.incomplete);
  computeBounds();
  // (re)apply the tier now that the build exists — the shadow camera and the
  // reflector plane are both sized off assembledBox, and regenerate() replaces
  // every instance group, so the shadow casters have to be re-flagged too.
  applyQuality(quality);
  skinMaps.sync();   // the maps of the nodes this build places, while the tier is Very High; not awaited - they land into a settled frame
  if (isWallBuild) fitWall();
  if (isUnderTableBuild) fitSurface();
  buildAfterState();
  buildExploded();
  buildPages();
  renderChecklist();
  applyStageTheme(stageTheme); // re-assert the stage (boot, regenerate, and the wall-mount bg path)
  return atEnd;
}

// regenerate: re-run the generator on the (mutated) build and re-mount, keeping
// the current step. Generated builds only — static kits have no `build`.
// Returns why the scene could not be redrawn, when it could not.
let regenBusy = false;
/* a regenerate that waits its turn instead of being dropped: regenerate() returns at once while one is running, so a second
   quick pick of a door style or a handle series changed the record and never drew it, and the workspace's adopt() then
   recorded the undrawn build as shown (Sol 01a20ab3). Waiting, the later call draws the build as it stands by then
   (updateBuild waits the same way). */
async function regenerateLatest() { while (regenBusy) await new Promise(r => setTimeout(r, 16)); await regenerate(); }
async function regenerate(pre) {
  if (!build || regenBusy) return;
  const gen = pre || generateManifest(build, { voids: !!document.documentElement.dataset.ws });   // a build with empty slots still takes a Build style toggle (2026-10-21)
  if (!gen.manifest) return; // valid toggles can't make an unbuildable build; ignore defensively
  regenBusy = true;
  setSelected(null);
  // preview mode always re-lands on the FINISHED build (the new final step) —
  // min(cur, …) would strand it one step short whenever the layout GREW.
  // Counted on the manifest AS MOUNTED (below), not the generator's: mountManifest rewrites the steps for Assemble's stages
  // (the fold, the QuickLock close-up), and a count taken from gen.manifest landed two pages short of the finished build -
  // a faceplate pick in Build then left every faceplate, accent and label hidden (the full pass's B8 / L5, 2026-12-12)
  // And a stage that showed the finished build shows the new one finished, however many steps it grew by (Build's style
  // picks run here with previewMode off: a style that adds a step would otherwise stop one short of it)
  let atEnd = false;
  const keepOf = (n) => (previewMode || atEnd ? n : Math.min(cur, n)); // step indices are stable (deterministic gen)
  // every options toggle lives INSIDE the parts panel, so it's open right now —
  // keep it open through goTo(), whose default policy would close it whenever a
  // toggle changes the step count (e.g. wallStagger restructures the step list
  // so `keep` no longer lands on the auto-open final step).
  const panelOpen = !$('checklist-panel').classList.contains('hidden');
  try {
    atEnd = await mountManifest(gen.manifest);
  } catch (e) {
    // missing GLB mid-regenerate (loadTemplates throws with the node names):
    // veil the stage with the reason instead of hanging — and NEVER leave
    // regenBusy latched, or applyRemoteLayout's retry loop spins forever
    regenBusy = false;
    const lost = !!(e && e.lost), why = lost ? LOST.reason : 'This layout can’t be shown: ' + ((e && e.message) || e);
    if (ownVeil || $('blocked-overlay').classList.contains('hidden')) showBlocked(why, { own: true, lost });
    return lost ? LOST.title + '. ' + why : why;
  }
  if (ownVeil) hideBlocked();
  applyPalette(); // re-tint any custom filament colors onto the fresh materials
  // the generator rebuilds handles as the planner-level default (blockbar → A);
  // re-apply the specific variant the user picked so it survives the regenerate
  if (activeHandleStyle && currentHandleStyleIndex() >= 0 &&
      instances.get([...instances.keys()].find(id => typeByNode[instances.get(id).cfg.node] === 'Handle'))?.cfg.node !== activeHandleStyle.node) {
    await applyHandleStyle(activeHandleStyle);
  }
  // (no faceplate re-apply here: the generator emits the family natively from
  // build.faceStyle, so a regenerate always lands on the right plates)
  goTo(keepOf(manifest.steps.length), { animate: false });
  if (panelOpen) setChecklist(true); // restore the panel the user was just clicking in
  regenBusy = false;
  invalidateFrame();   // the idle gate: a rebuild of the same part count changes nothing it compares
  syncBuildToPlanner(); // keep the opener planner tab in step (no-op if opened cold)
}

// ---------- part-preview mode (?part=&mode=preview) ----------
// Camera: per-TYPE angle table — flat front-facing parts near-frontal, boxes a
// classic 3/4, horizontal tiles (covers/rails) more top-down so the working
// face reads. Distance is aspect-aware off the part's real bounding sphere, so
// the site's square 300px column and a full-width phone both fill correctly.
const PART_CAM = {
  Faceplate: { t: 24, p: 72 }, BackCover: { t: 24, p: 72 },
  CoverL: { t: 30, p: 52 }, CoverU: { t: 30, p: 52 }, CoverGlass: { t: 30, p: 52 },
  FootrailL: { t: 30, p: 52 }, FootrailU: { t: 30, p: 52 }, Rail: { t: 30, p: 52 },
  Bracket: { t: 30, p: 52 }, // wall-bracket sections read like rails (2026-08-20)
  // hardware (2026-08-20): stoppers lie flat — the default 3/4 box angle reads
  // too grazing; the clip stands like a small plate. QuickLock + Foot keep the
  // default box angle.
  Stopper: { t: 30, p: 52 }, MagnetClip: { t: 24, p: 72 }, PushClick: { t: 24, p: 72 },
  // a handle is a horizontal bar, so it takes the tile angle rather than the 3/4 box - and it
  // previews MOUNTED, where the extra height matters twice: it is what shows the bar standing
  // OFF its plate. Picked off rendered sheets across the four shape extremes (2026-09-19), not
  // from the geometry: at the box angle a BlockBar A reads as a stripe painted on the plate.
  Handle: { t: 30, p: 52 },
};
// partView (the preview's lifecycle) is declared above the webglcontextlost listener, near the top of createStage
function fitPartCamera() {
  const a = PART_CAM[manifest.parts[0]?.type] || { t: 33, p: 66 }; // default: 3/4 box
  /* A MOUNTED preview frames the SUBJECT, not the pair. `previewFocus` names the instance to
     frame - the generator sets it only where a preview carries context, which today means a
     handle on its Essential plate. Fitting the PAIR there lets the 87 x 55 plate set the radius
     and leaves the handle a stripe across it; MEASURED on screen 2026-09-19, which is the only
     way this shows up. The 1.55 margin is wide enough that the plate stays in shot as a backdrop
     and tight enough that the bar's profile and its stand-off read; 1.4 clipped the widest
     handle, 1.75 shrank it back. With no focus - every other preview - this is byte-for-byte
     what it was. */
  const focus = manifest.previewFocus && instances.get(manifest.previewFocus);
  let center = buildCenter, radius = buildRadius, margin = 1.12;
  if (focus) {
    const sph = new THREE.Box3().setFromObject(focus.group).getBoundingSphere(new THREE.Sphere());
    center = sph.center; radius = sph.radius; margin = 1.55;
  }
  camera.fov = 38;
  camera.updateProjectionMatrix();
  const { pos, target } = camPos({ t: a.t, p: a.p, fitR: radius * margin, fov: 38, target: center.toArray() });
  camera.position.copy(pos);
  controls.target.copy(target);
  controls.minDistance = radius * 0.9;           // don't fly inside the part
  controls.maxDistance = camera.position.distanceTo(target) * 4;
  controls.update();
  partView.pose = { pos: camera.position.clone(), target: controls.target.clone() };
}
// ---- the &plate= print-orientation stage ----
// True-scale build plate under the part's confirmed PRINT pose (the resolver
// applied the rotation; here the rotated part is SEATED — lifted and
// recentered onto the plate — and the plate itself is drawn: slab, 10 mm
// grid with stronger 50 mm majors, usable-area outline). No turntable — a
// print layout is studied, not admired. A "Top" pill swaps between the high
// 3/4 and a straight-down view.
const plateStage = { group: null, top: false, yawed: false, overhang: null, ringMat: null };
function seatOnPlate() {
  // a plate manifest is the bare PRINT JOB by construction — one body, or a
  // handed pair whose two bodies ship in one STL (the resolver's goldens pin
  // exactly which). Zero instances is a resolver bug; fail CLOSED.
  if (!instances.size) {
    postToEmbedder({ gen2: 'partError', reason: 'load-failed', message: 'plate view got an empty manifest' });
    bootFail('<strong>Plate preview error</strong><br><br>• unexpected part count', 'plate: 0 instances');
  }
  const job = [...instances.values()];
  const unionBox = () => {
    const b = new THREE.Box3();
    for (const i of job) b.union(new THREE.Box3().setFromObject(i.group));
    return b;
  };
  // rotate-to-fit (review catch): the site's fit rule accepts EITHER in-plane
  // orientation, so a part that only fits the bed rotated 90° must be shown
  // rotated — otherwise the plate contradicts a green "Fits" verdict with a
  // fake overhang. A world-Y yaw can never change which face is down. Only
  // yaw when the default does NOT fit and the rotation DOES; if neither fits,
  // the honest overhang stays. A multi-body job is RIGID: every body's
  // orientation AND its offset rotate together about the job's center —
  // yawing bodies around their own origins would break the STL's layout.
  const pre = unionBox();
  const s = pre.getSize(new THREE.Vector3());
  // +0.5mm tolerance: the site's verdict works in integer registry mm, and an
  // exact edge-to-edge part (the 250-deep classic on a 250 bed) must not flap
  // on GLB float noise
  const E = 0.5;
  const fitsAs = s.x <= PART_PLATE.w + E && s.z <= PART_PLATE.d + E;
  const fitsRot = s.z <= PART_PLATE.w + E && s.x <= PART_PLATE.d + E;
  if (!fitsAs && fitsRot) {
    const c = pre.getCenter(new THREE.Vector3());
    for (const i of job) {
      i.group.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), Math.PI / 2); // group.rotation is set once in buildInstances and applyState never touches it
      // +90° about world Y at the job center: (x,z) → (c.x + (z−c.z), c.z − (x−c.x))
      const [x, y, z] = i.cfg.pos;
      i.cfg.pos = [c.x + (z - c.z), y, c.z - (x - c.x)];
    }
    plateStage.yawed = true;
    applyState(0); // reposition from the rotated cfg before the seating measurement
  } else if (!fitsAs) {
    // neither orientation fits: the honest overhang still renders, but LOUDLY
    // (Joey, 2026-08-31, after a 270 rail hung off a 256 bed in silence) —
    // markOverhang() paints the job slicer-red and raises the banner. Ceil to
    // whole mm: the banner quotes a print requirement, not float noise.
    plateStage.overhang = { w: Math.ceil(s.x), d: Math.ceil(s.z) };
  }
  // the print pose rotated each body about its product-pose bottom-center —
  // measure the posed (and possibly yawed) JOB bounds once and BAKE one shared
  // correction into every cfg.pos, so applyState/computeBounds (which
  // re-derive from cfg) stay deterministic and the bodies keep their spacing
  const box = unionBox();
  const c = box.getCenter(new THREE.Vector3());
  for (const i of job)
    i.cfg.pos = [i.cfg.pos[0] - c.x, i.cfg.pos[1] - box.min.y, i.cfg.pos[2] - c.z];
  applyState(0);
  computeBounds();
}
// doesn't-fit treatment, the slicer convention (PrusaSlicer paints the part
// red when it exits the bed): flat red job + a banner naming the footprint the
// print actually needs. The site's fitline already says "Won't fit" before the
// visitor ever opens Plate - this makes the picture agree with the words.
const OVERHANG_MAT = new THREE.MeshStandardMaterial({ color: 0xd8434e, roughness: 0.55 });
function markOverhang() {
  if (!plateStage.overhang) return;
  for (const i of instances.values())
    i.group.traverse(o => { if (o.isMesh) o.material = OVERHANG_MAT; });
  const strip = document.createElement('div');
  strip.id = 'plate-overhang';
  strip.textContent = `✕ Too big for this plate · needs ${plateStage.overhang.w}×${plateStage.overhang.d} mm`;
  document.body.appendChild(strip);
  document.body.classList.add('plate-overhang-on'); // drops the corner pills below the strip
  buildWarnRing();
}
/* the in-scene half of the warning (Joey, 2026-08-31): a red frame on the
   plate PERIMETER, slow-pulsing, so the violation reads while looking at the
   part itself - straight-down top view included, where the banner sits
   outside the eye line. Four butt-jointed strips, never overlapped: the
   material is transparent and stacked corners would double-blend darker.
   MeshBasicMaterial on purpose - a warning is UI, not a lit surface. */
function buildWarnRing() {
  const { w, d } = PART_PLATE;
  const RING = 4;                              // strip width, mm - straddles the edge
  const mat = new THREE.MeshBasicMaterial({ color: 0xd8434e, transparent: true, opacity: 0.7, depthWrite: false });
  const strip = (sx, sz, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.6, sz), mat);
    m.position.set(x, 0.35, z);                // proud of the grid lines (0.15-0.25)
    plateStage.group.add(m);
  };
  strip(w + RING, RING, 0, -d / 2);            // far rail, spans the corners
  strip(w + RING, RING, 0, d / 2);             // near rail
  strip(RING, d - RING, -w / 2, 0);            // left rail, butts between them
  strip(RING, d - RING, w / 2, 0);             // right rail
  // a steady ring for anyone who asked the OS to hold still; the pulse tick
  // reads ringMat, so leaving it null freezes the ring at its base opacity
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) plateStage.ringMat = mat;
}
function updateOverhangPulse(now) {
  if (!plateStage.ringMat) return;
  // ~1.8s sine breath between 0.3 and 0.75 - a slow flash, not an alarm strobe
  plateStage.ringMat.opacity = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin((now * Math.PI * 2) / 1800));
}
function buildPlateStage() {
  const { w, d } = PART_PLATE;
  const g = new THREE.Group();
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(w, 2, d),
    new THREE.MeshStandardMaterial({ color: 0x26282e, roughness: 0.9 }));
  slab.position.y = -1;                       // top face at y=0 — the part sits on it
  g.add(slab);
  // grid drawn CENTER-OUT like a real slicer plate, so 0 is always a line and
  // the pattern stays symmetric on non-multiple-of-10 beds
  const minor = [], major = [];
  const line = (arr, x0, y0, x1, y1) => arr.push(x0, 0, y0, x1, 0, y1);
  for (let x = 0; x <= w / 2; x += 10) {
    const a = x % 50 === 0 ? major : minor;
    line(a, x, -d / 2, x, d / 2);
    if (x) line(a, -x, -d / 2, -x, d / 2);
  }
  for (let z = 0; z <= d / 2; z += 10) {
    const a = z % 50 === 0 ? major : minor;
    line(a, -w / 2, z, w / 2, z);
    if (z) line(a, -w / 2, -z, w / 2, -z);
  }
  const mkLines = (arr, color, opacity, y) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
    l.position.y = y;
    return l;
  };
  g.add(mkLines(minor, 0x3d414b, 0.85, 0.15));
  g.add(mkLines(major, 0x5c6272, 0.95, 0.2));
  // usable-area outline, slightly proud of the grid
  const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const outline = [];
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = corners[i], [x1, z1] = corners[(i + 1) % 4];
    outline.push(x0, 0, z0, x1, 0, z1);
  }
  g.add(mkLines(outline, 0x8b93a5, 1, 0.25));
  scene.add(g);
  plateStage.group = g;
}
function fitPlateCamera(top) {
  plateStage.top = !!top;
  const R = Math.max(buildRadius, Math.hypot(PART_PLATE.w, PART_PLATE.d) / 2);
  // the TOP view is near-telephoto: at fov 38 a tall part's raised rim spills
  // past its flush footprint by parallax, and an exact-fit part reads as
  // overhanging — fov 14 reads near-orthographic, like a slicer's top view
  const fov = top ? 14 : 38;
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const a = top ? { t: 0, p: 3 } : { t: 30, p: 55 };
  const { pos, target } = camPos({ t: a.t, p: a.p, fitR: R * 1.12, fov,
    target: [0, top ? 0 : Math.min(40, assembledBox.max.y / 3), 0] });
  camera.position.copy(pos);
  controls.target.copy(target);
  controls.minDistance = R * 0.4;
  controls.maxDistance = camera.position.distanceTo(controls.target) * 4;
  controls.update();
  partView.pose = { pos: camera.position.clone(), target: controls.target.clone() };
  const tb = $('part-top');
  tb.textContent = top ? '3/4 view' : 'Top view';
  tb.classList.remove('hidden');
}
function startPartIdle() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spin = !still && !PART_PLATE;            // the plate view never turns on its own
  controls.autoRotate = spin;                    // slow turntable until first touch
  controls.autoRotateSpeed = 0.9;
  controls.addEventListener('start', () => {     // any orbit/zoom = the user takes over
    if (!partView.interacted) {
      partView.interacted = true;
      controls.autoRotate = false;
      $('part-reset').classList.remove('hidden');
    }
  });
  $('part-top').onclick = () => fitPlateCamera(!plateStage.top);
  $('part-reset').onclick = () => {
    // zero OrbitControls' residual damping velocity BEFORE restoring the pose —
    // a fling + instant reset otherwise carries leftover sphericalDelta that
    // yanks the camera off the restored framing on the next frames. One
    // NON-damped update() consumes and explicitly ZEROES the deltas (vendored
    // OrbitControls, the non-damping branch) — exact, unlike an iterative
    // drain. It may move the camera wildly, but the recompute below lands
    // before anything renders (all synchronous).
    controls.autoRotate = false;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    // RECOMPUTE the canonical fit for the CURRENT canvas rather than copying
    // the saved pose: the site's expand overlay resizes the iframe, and a pose
    // saved at one aspect restores mis-framed at another (review catch,
    // 2026-08-20). fitPartCamera/fitPlateCamera re-save partView.pose.
    if (PART_PLATE) fitPlateCamera(plateStage.top); else fitPartCamera();
    partView.interacted = false;
    controls.autoRotate = spin;
    $('part-reset').classList.add('hidden');
  };
  // ---- measure (2026-08-20, the site's expanded inspection view) ----
  // The pill drives the EXISTING mm engine; the tap path lets it past the
  // cover guard in this mode. Toggling off clears (setMeasure's own rule), so
  // the pill's Done state is also the visible clear affordance on touch.
  const mBtn = $('part-measure');
  mBtn.classList.remove('hidden');
  mBtn.onclick = () => {
    const on = !measure.on;
    if (on) trackOnce('tool:measure');
    setMeasure(on);
    mBtn.classList.toggle('on', on);
    mBtn.innerHTML = on ? '&#10005; Done' : '&#128207; Measure';
  };
  // Escape must reach the EMBEDDING page even while focus sits inside this
  // cross-origin iframe (it swallows the key) — outbound-only protocol, the
  // site validates origin/source/part/rid before collapsing its overlay.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') postToEmbedder({ gen2: 'partEscape' });
  });
  // offscreen product cards must cost nothing: the render loop skips entirely
  // while the iframe is scrolled out (browsers throttle offscreen-iframe rAF
  // inconsistently — this makes it deterministic)
  if ('IntersectionObserver' in window)
    new IntersectionObserver(es => { partView.visible = es.some(x => x.isIntersecting); }, { threshold: 0.01 }).observe(canvas);
}

/* THE FIRST FRAME WAITS FOR ITS PROGRAMS (Joey 2026-10-31, after the Colors room's: done.js THE ROOM'S PROGRAMS AHEAD; "Yes, fix
   it here"). On a first visit, or after a driver update or a shader this repo changed, the build's first frames held the page
   for several seconds: the driver builds each part program, three waits for it at the first draw, and the same again for the
   floor mirror's or Very High's pass into a target. app.js awaits between this module and the workspace's mount, so those
   frames ran first and the visitor had no interface at all until they finished (D:/Claude - Output/colors-load-2026-10-31).
   So the loop draws nothing until the programs are ready: the workspace mounts and is usable, the loading overlay stays over the
   stage, and the frames that only issue compiles (renderer.compile: KHR_parallel_shader_compile runs them on the driver's
   threads) leave the page its time. It starts once the workspace has mounted (releaseFirstDraw), since the palette the
   workspace applies decides programs too; FIRST_DRAW_RELEASE_MS stands in if nothing ever says so. A read of the canvas draws
   at once, as it always has (idle.force, see READING THE CANVAS). Without the extension nothing is pending and the first draw
   waits on first use, as it did. A software rasteriser, a part preview, a benchmark and a shot keep the old path (`?firstdraw=on`
   is the CI runner's way in, `off` a control arm). */
const FIRST_DRAW_RELEASE_MS = 3000, FIRST_DRAW_WAIT_MS = 20000, FIRST_DRAW_JUDGE_MS = 150, FIRST_DRAW_FEW = 2, FIRST_DRAW_FEW_RETURNING = 5, FIRST_DRAW_QUICK_MS = 4000, FIRST_DRAW_WAITS = 'gen2-first-draw-waits';
const firstDrawFlag = new URLSearchParams(location.search).has('debug') ? new URLSearchParams(location.search).get('firstdraw') : null;
/* `var`, like sceneHold: applyQuality can run before this line, and reads it */
var firstDraw = { held: firstDrawFlag !== 'off' && !IS_PART && !IS_BENCH && !new URLSearchParams(location.search).get('shot') && (!SOFTWARE_GL || firstDrawFlag === 'on'),
  released: false, releaseBy: 0, deadline: 0, seen: new Set(), queue: [], compiled: 0, timedOut: false, done: null, finish: null, marks: {} };
firstDraw.done = new Promise((ok) => { firstDraw.finish = ok; });
/* a draw outside the loop (a product preview, a look card) waits with the first frame, or the page waits on the same programs in it */
const firstDrawn = () => (firstDraw && firstDraw.held ? firstDraw.done : null);
/* what the first frames draw, as this tier and stage draw it: the canvas pass, and a pass into a target where one will come (the
   floor mirror, Very High's samples). Rescanned while the queue is empty: a palette or a build changing under the wait brings its own */
function firstDrawScan() {
  const into = !!QUALITY[quality].accum || !!(refl.mesh && refl.mesh.visible), state = quality + '|' + renderer.shadowMap.enabled + '|' + into;
  scene.traverse((o) => {
    if (!o.material || !(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
    const k = [].concat(o.material).map((m) => m.uuid).join() + '|' + (o.geometry ? Object.keys(o.geometry.attributes).join() : '') + '|' + (o.isInstancedMesh ? (o.instanceColor ? 'ic' : 'i') : '') + '|' + state;
    if (firstDraw.seen.has(k)) return;
    firstDraw.seen.add(k);
    firstDraw.queue.push({ o, into });
  });
}
function firstDrawStep() {
  if (!firstDraw.queue.length) firstDrawScan();
  const t0 = performance.now(), prev = renderer.getRenderTarget();
  try {
    while (firstDraw.queue.length && performance.now() - t0 < 12) {   // a slice, most of a 60 Hz frame with nothing to draw in it: the page and its input go first
      const { o, into } = firstDraw.queue.shift();
      if (into && !warmTarget) warmTarget = new THREE.WebGLRenderTarget(1, 1);
      for (const rt of into ? [null, warmTarget] : [null]) { renderer.setRenderTarget(rt); renderer.compile(o, camera, scene); }
      firstDraw.compiled++;
    }
  } finally { renderer.setRenderTarget(prev); }
}
/* the shortest wait this browser has sat through on each tier with more stragglers than it could take (about what they take here), and how many that buys: see the judgement */
function firstDrawWaits() { try { const m = JSON.parse(localStorage.getItem(FIRST_DRAW_WAITS)); return m && typeof m === 'object' ? m : {}; } catch { return {}; } }
const firstDrawFew = () => (firstDrawWaits()[quality] < FIRST_DRAW_QUICK_MS && !matchMedia('(pointer: coarse)').matches ? FIRST_DRAW_FEW_RETURNING : FIRST_DRAW_FEW);
function firstDrawHeld() {
  if (!firstDraw.held || idle.force) return false;
  const now = performance.now();
  if (!firstDraw.released && now < firstDraw.releaseBy) return true;   // the workspace still mounting: its palette decides programs
  if (!firstDraw.deadline) { firstDraw.deadline = now + FIRST_DRAW_WAIT_MS; firstDraw.marks.start = now; firstDraw.marks.few = firstDrawFew(); }
  firstDrawStep();
  if (firstDraw.queue.length) firstDraw.marks.queued = 0;   // a state change brought more (the Colors room, opened from the address): the moment starts again (Sol 01a1938e)
  else if (!firstDraw.marks.queued) firstDraw.marks.queued = now;
  const pending = programsPending();
  firstDraw.marks.peak = Math.max(firstDraw.marks.peak || 0, pending);
  /* A CACHED VISIT DOES NOT WAIT FOR A STRAGGLER. With the driver's cache warm, everything is ready within a moment of the last
     compile but a program or two: measured on the A5000, a browser kept the program a compile-ahead finished last only once a
     first draw had waited on it itself (Chrome and ANGLE, not this code; seven visits missed the same one at 0.8 s each, model
     at 1.5 s against 0.6 s before this hold; one synchronous visit cured it for good). So one judgement, once the compiles have
     had a moment: this few left is a warm cache, and the frame takes the wait on first use, once, with the interface up. That
     wait is as long as those links take, which a pending count cannot bound (under a second on the A5000): stated, and the old
     path's cost for those programs, on one visit. More than this is a cold browser, and waits for all of them.
     A BROWSER THAT HAS WAITED FOR THIS TIER TAKES MORE OF THEM. Two alone left High over the rule for four to eight visits on the
     live page (left 5, 4, 3, 3, 3, 3, 3, 2; model at 2.0 to 2.9 s against 0.56 to 0.88 s before), and it took its long wait in the
     end anyway. A count cannot tell those from a cold browser (cold, Balanced left 3 and Fast 4; warm, High left 5), but the page
     can remember having waited here, and how long. A count bounds no time, and five on a slower GPU could hold the page for many
     seconds (Terra 01a19477), so the shortest such wait has to be under FIRST_DRAW_QUICK_MS: the wait on stragglers comes near the
     whole of it (five at High on the A5000: one task of 1.88 s, after a wait of 2.2 s). It can come on two visits running (left 4,
     then 2). A slower machine keeps two until its waits have shrunk; the shortest, since this laptop's own first wait read 3.8 to
     5.3 s when busy, and that one visit must not settle it for good. A cache gone behind that memory (a driver update, a changed
     shader) waits at first use the same way where a cold count fits; VH and High left 6 cold, and hold. A touch device keeps two: no phone was measured. */
  if (firstDraw.marks.queued && !firstDraw.marks.judged && now - firstDraw.marks.queued >= FIRST_DRAW_JUDGE_MS) {
    firstDraw.marks.judged = now; firstDraw.marks.left = pending;
    if (pending <= firstDraw.marks.few) firstDraw.stragglersTaken = pending;
  }
  if ((firstDraw.queue.length || pending) && firstDraw.stragglersTaken == null) {
    if (now < firstDraw.deadline) return true;
    firstDraw.timedOut = true;   // a driver that never says ready must not hold the build back for ever: the wait moves to first use, as it was
  }
  firstDraw.marks.done = now;
  const waits = firstDrawWaits();
  if (!firstDraw.timedOut && firstDraw.marks.left > firstDraw.marks.few) { waits[quality] = Math.min(waits[quality] ?? Infinity, Math.round(now - firstDraw.marks.start)); try { localStorage.setItem(FIRST_DRAW_WAITS, JSON.stringify(waits)); } catch { /* private mode: every visit is a first one */ } }
  firstDraw.held = false; firstDraw.seen.clear();
  document.getElementById('loading-overlay')?.remove();
  perfGrace();   // the frames that follow may still upload every buffer and texture: not a frame rate
  firstDraw.finish();
  return false;
}

// ---------- boot ----------
const X_URL = 'https://x.com/jerrari3D';
if (X_URL) { const a = $('outro-x'); a.href = X_URL; a.classList.remove('hidden'); }
const YT_URL = 'https://www.youtube.com/@jerrari3D';
if (YT_URL) { const a = $('outro-yt'); a.href = YT_URL; a.classList.remove('hidden'); }
// Club joins — the conversion event. These are STATIC anchors in index.html
// (markup owns the href), so they never pass through linkEl and would
// otherwise be invisible: the outro is the moment someone has just finished a
// build, which is exactly when a join is most likely. Same names the planner
// fires, and the two apps report to separate GoatCounter sites, so the
// dashboard's PLANNER/STUDIO filter already tells you which one converted.
// NOT trackOnce: a second click is a real second attempt worth seeing.
$('outro-club-printables').addEventListener('click', () => track('club:printables'));
$('outro-club-thangs').addEventListener('click', () => track('club:thangs'));
// The "where else to find us" row under the buttons. Same static-anchor story,
// and the question they answer is "is this row earning its space?" — so they
// share ONE `follow:` prefix and read as a block on the dashboard. jerrari3d.com
// rides it too: it isn't a social follow, but it sits in that row and is judged
// by the same measure. Destination names only, never a URL.
$('outro-site').addEventListener('click', () => track('follow:jerrari3d'));
$('outro-yt').addEventListener('click', () => track('follow:youtube'));
$('outro-x').addEventListener('click', () => track('follow:x'));
try {
  await mountManifest(manifest);
} catch (e) {
  // a mount failure here is almost always a missing GLB (loadTemplates names
  // them) — without this catch the spinner spins forever with no message.
  // The part-preview embed learns of it as a TYPED load-failed (its poster
  // stays); bootFail's throw halts the module either way.
  partView.failed = true;
  postToEmbedder({ gen2: 'partError', reason: 'load-failed', message: (e && e.message) || String(e) });
  bootFail('<strong>Can’t load this build</strong><br><br>• ' + escHtml((e && e.message) || e) +
    '<br><br>Please report it - this is a library gap on our side, not your build.',
    'mount failed: ' + ((e && e.message) || e));
}
applyPalette(); // restore any saved filament colors
if (firstDraw.held) $('loading-text').textContent = 'Preparing the 3D view…';   // the overlay goes with the first frame (firstDrawHeld)
else $('loading-overlay').remove();
if (IS_PART) {
  // product-preview: no pages, no goTo — snap the part in and frame it. cur
  // stays 0 (the cover page), which keeps tap-identify inert for free (the
  // pointerup handler early-returns on cover/outro pages).
  applyState(0);
  if (PART_PLATE) {
    seatOnPlate();
    buildPlateStage();
    markOverhang();
    fitPlateCamera(false);
  } else {
    fitPartCamera();
  }
  startPartIdle();
} else if (IS_EMBED && build) {
  // docked split view: land on the live PREVIEW (finished build, dims on,
  // parts panel minimized to its tab) instead of the box-art cover
  goTo(PAGES.length - 2, { animate: false });
  setChecklist(false);
  setPreview(true);
} else {
  goTo(0); // open on the cover
}
booted = true;
// ?bench=orbit: the benchmark's start card sits over the landing page until Start (orbit-bench.js)
const benchApi = !IS_BENCH ? null : ({
  THREE, camera, controls, renderer,
  goTo, stepCount: () => manifest.steps.length, tweenCount: () => tweens.size,
  applyQuality, applyStageTheme, quality: () => quality, stage: () => stageTheme,
  setHold: (on) => { benchHold = !!on; if (on) { perf.thrifty = false; perf.shed = false; qualityLocked = true; } },
  // stops and restarts the viewer's own loop, so the browser's bare frame cadence can be read (see renderLoop's note)
  pauseLoop: (on) => renderer.setAnimationLoop(on ? null : loopTick),
  closePanel: () => setChecklist(false),
  bounds: () => ({ center: buildCenter, radius: buildRadius }),
  instanceCount: () => instances.size,
  version: new URL(import.meta.url).searchParams.get('v') || 'dev',
});
if (benchApi && ENTRY.benchKind === 'settle') settleBench = createSettleBench({
  ...benchApi,
  // the settle machinery, read after every frame's render (settle-bench.js)
  ACC_SAMPLES, ACC_WARMUP,
  settleState: () => ({ accN: acc.n, sampleCount: acc.sampleCount, detailCount: acc.detailCount, accOk: acc.ok,
    aoPasses: ao.passes, passCount: ao.passCount, aoAccumMax: ao.accumMax,
    reflCount: refl.renderCount, reflOpacity: refl.mesh ? refl.mesh.material.uniforms.uOpacity.value : null,
    shadowOn: renderer.shadowMap.enabled }),
  tierFlags: () => ({ accum: !!QUALITY[quality].accum, ao: !!QUALITY[quality].ao, refl: reflectionWanted() }),
});
else if (benchApi) orbitBench = createOrbitBench(benchApi);
// ?shot=1 (dev-only, like ?debug): capture the FINISHED build as a 3/4 gallery
// thumbnail and download it as <id>.jpg for viewer/builds/img/ — planner-card
// backdrop (--panel #3a3b3f), no table/grid/wall/surface, canvas-only (DOM
// chrome never reaches toDataURL). Repeatable for every future official kit:
// open ?build=<id>&shot=1, save the download, commit. The render loop's own
// resize() restores the canvas on the next frame, so the page stays usable.
// The planner's per-length lineup colors (data.js GEN2.lengths) — card art is
// tinted with them so the kits don't all look identical across collections.
const SHOT_LEN_COLORS = { 59: '#f2f2f2', 115: '#9ea3a8', 165: '#3aa0e8', 185: '#ff8a40', 240: '#3ecfa0', 270: '#e8453c' };
function captureShot() {
  applyState(manifest.steps.length - 1);          // assembled, deterministic
  table.visible = grid.visible = false;
  ghostGroup.visible = false;
  if (isWallBuild) wall.visible = false;
  if (isUnderTableBuild) surface.visible = false;
  // TRANSPARENT, not a baked panel colour (2026-08-08). The art used to carry
  // the gallery's exact card gray so a contain-fit blended edge to edge, which
  // silently made the card art theme-DEPENDENT: retinting the card grew a gray
  // rectangle on every one. With alpha the PNG carries no background at all, so
  // one capture serves light, dark and any future theme — and new kits (wall,
  // under-table) never need re-shooting when the palette moves.
  scene.background = null;
  // Card palette (Joey 2026-07-24): the instruction rainbow made every kit read
  // the same at thumbnail size. Faceplates take the COLLECTION color and the
  // rest of the shell goes graphite, so the length is the thing you see first.
  // Deterministic — it replaces whatever palette the tab happens to be holding.
  const shotHex = SHOT_LEN_COLORS[parseInt(manifest.collection, 10)];
  if (shotHex) {
    const graphite = { name: 'Graphite', hex: '#2b2d31' }, dark = { name: 'Black', hex: '#17181a' };
    customColors = {
      Faceplate: { name: 'Collection', hex: shotHex },
      Handle: dark, Accent: dark, Label: { name: 'White', hex: '#eef0f4' },
      CoverL: graphite, CoverU: graphite, FootrailL: graphite, FootrailU: graphite,
      Foot: dark, QuickLock: graphite, Stopper: graphite, Rail: graphite,
      Drawer: { name: 'Shell', hex: '#3c3f45' },
    };
    useCustom = true;
    applyPalette();
  }
  // PINNED tier: the ten committed gallery cards must not re-shoot themselves
  // every time the user-facing default moves (same reasoning as the forced palette
  // above). The reflection is stage furniture, so it goes too.
  applyQuality(SHOT_QUALITY);
  if (refl.mesh) refl.mesh.visible = false;
  const W = 1200, H = 750;                        // 16:10 — the gallery card's aspect
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = 40;
  camera.updateProjectionMatrix();
  const { pos, target } = camPos({ t: 35, p: 66, fov: 40, fit: 0.95, target: buildCenter.toArray() });
  // gallery-card composition: slide camera + target along screen-left so the
  // build sits right-of-center — the card's text column overlays the empty left
  const right = new THREE.Vector3().subVectors(target, pos).cross(camera.up).normalize();
  const slide = right.multiplyScalar(-buildRadius * 0.5);
  pos.add(slide); target.add(slide);
  camera.position.copy(pos);
  camera.lookAt(target);
  updateAO(true);
  // converge the accumulation synchronously - a capture is one frame, so it
  // takes the full settled quality, not the first pass of the burst
  for (let i = 0; ao.passes < ao.accumMax && i < AO_ACCUM * 2; i++) updateAO();
  renderer.render(scene, camera);
  compositeAO();
  return renderer.domElement.toDataURL('image/png');   // PNG: JPEG has no alpha
}
if (new URLSearchParams(location.search).get('shot')) {
  const a = document.createElement('a');
  a.href = captureShot();
  a.download = (OFFICIAL ? OFFICIAL.id : 'build') + '.png';
  a.click();
}
// introduce this tab to the planner (opener tab OR split-view parent) so live
// layout sync works even after a planner reload (it re-captures our window
// from any gen2 message) — the planner replies with the current layout,
// which no-ops if unchanged.
if (build && plannerWin()) {
  plannerRelay.post({ gen2: 'viewerReady' });
  // …and teach the planner's palette cache our local colors (it keeps the
  // newest; its viewerReady reply may in turn carry something newer for us)
  if (colorsT) postColorsToPlanner();
  if (storePrefT) postStorePrefToPlanner(); // same deal for the store preference
}
// Potato guard, embed only: if we render badly (software GPU, ancient
// hardware) tell the planner once — it offers to collapse the dock. Sampled
// after the boot settle so load-time jank doesn't false-positive.
if (IS_EMBED && build) setTimeout(() => {
  let frames = 0; const t0 = performance.now();
  const tick = () => {
    frames++;
    const dt = performance.now() - t0;
    if (dt < 4000) { requestAnimationFrame(tick); return; }
    const fps = frames / (dt / 1000);
    if (fps < 20) plannerRelay.post({ gen2: 'perfSlow' });
  };
  requestAnimationFrame(tick);
}, 2000);

/* ⚠ A NAMED DECLARATION, not an inline arrow. three r185 has no
   `getAnimationLoop`, so anything that pauses the loop to drive frames by hand
   (accVerify, the film rig, a capture harness) has nothing to put back unless
   the callback has a name. Restoring `null` freezes the viewer permanently. */
/* THE IDLE GATE. A frame is skipped when ALL hold: no tween, no outro cinema, no benchmark; the camera's pose, the
   projection, the canvas size and the scene's identity (accRev, every invalidateFrame(), included) are what they were;
   no input arrived; the progressive passes have converged (AO's jittered passes, Very High's accumulation, a pending
   shadow-map refresh); no pulse is breathing; and the last change is IDLE_SETTLE_MS old. Two safety nets: any input or
   finished load counts as a change, and an idle canvas still draws once every IDLE_KEEPALIVE_MS, so something that
   changed without saying so shows within a second. ?idle=off restores drawing every frame (for diagnosis). */
const IDLE_OFF = new URLSearchParams(location.search).get('idle') === 'off';
const IDLE_SETTLE_MS = 600, IDLE_KEEPALIVE_MS = 1000;
const idle = { sig: '', changedAt: 0, drawnAt: 0, inputRev: 0, skipped: 0, drawn: 0, woken: 0 };   // woken: frames a change drew that the safety net would not have (the e2e's check, 2026-10-20)
let inRenderLoop = false;   // renderLoop's depth (a canvas read inside a frame goes straight through)
for (const ev of ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup', 'resize', 'focus'])
  addEventListener(ev, () => { idle.inputRev++; }, { passive: true, capture: true });
{ const lm = THREE.DefaultLoadingManager; const onP = lm.onProgress, onL = lm.onLoad;
  lm.onProgress = (...a) => { idle.inputRev++; if (onP) onP(...a); }; lm.onLoad = (...a) => { idle.inputRev++; if (onL) onL(...a); }; }
function idleSettling() {
  if (typeof aoWanted === 'function' && aoWanted() && (ao.blocked || ao.passes < (ao.accumMax || 0))) return true;
  if (typeof accWanted === 'function' && accWanted() && acc.ok && acc.n < accTotal()) return true;
  /* a shadow render still owed - but NOT while a converged Very High blits its mean: every accumulated sample ends by
     putting the sun home and flagging the map (accSetSun(0)), and after the last sample no scene render follows to
     consume the flag, so the gate stayed open and Very High on the light stage drew ~120 frames a second at rest
     (measured 2026-10-23, main and the Done room alike; the dark stage has no shadow map, which hid it). The flag is
     honoured by the next plain render, which is the first frame after anything changes. */
  if (renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate
    && !(typeof accWanted === 'function' && accWanted() && acc.ok && acc.n >= accTotal())) return true;
  return false;
}
function idleFrame(now) {
  if (IDLE_OFF || (IS_PART && !partView.posted)) return false;
  const v = camera.view;
  const sig = camera.position.toArray().concat(camera.quaternion.toArray(), [camera.zoom, camera.fov]).map((n) => n.toFixed(4)).join()
    + '|' + (v && v.enabled ? [v.offsetX, v.offsetY, v.width, v.height].join() : '')
    + '|' + canvas.width + 'x' + canvas.height + '|' + accRev + '|' + ao.rev + '|' + instances.size + '|' + cur + '|' + quality + '|' + stageTheme + '|' + idle.inputRev;
  if (sig !== idle.sig) { idle.sig = sig; idle.changedAt = now; }
  const busy = tweens.size > 0 || cinema.on || !!orbitBench || !!settleBench || perf.moving || !!plateStage.ringMat || idleSettling();
  const wake = idle.force || busy || now - idle.changedAt < IDLE_SETTLE_MS;   // what draws a frame, the safety net aside
  if (wake || now - idle.drawnAt >= IDLE_KEEPALIVE_MS) {
    /* drawn by the wake (not the safety net alone) inside a change's settle window - busy and force included, and whether or
       not the safety net was due too (Terra 01a188bb: so not strictly "because of the change"): on the CI runner every frame in an edit's settle window came a second or more after the last draw (inferred from
       its counts: the edit reached the stage, nothing was counted), and a count that asked for an early frame counted none
       (run 40915714215, 2026-10-29). The tick that first sees a change is always inside its window, so it always counts */
    if (wake && now - idle.changedAt < IDLE_SETTLE_MS) idle.woken++;
    idle.force = false; idle.drawnAt = now; idle.drawn++; return false;
  }
  idle.skipped++;
  return true;
}
/* the animation loop's entry: renderLoop's body with its depth marked (a canvas read inside a frame must not re-enter) */
function loopTick(now) { inRenderLoop = true; try { renderLoop(now); } finally { inRenderLoop = false; } }
function renderLoop(now) {
  if (backHold > 0 && !idle.force) return;   // THE STAGE STANDS BACK: another workspace's animation is playing over it
  keepBlank();   // the blank slate: whatever joined the hidden scene since the last look is hidden too
  // offscreen part-preview cards stop rendering entirely (only after the ready
  // frame was posted — the site must never wait on a suspended first frame)
  if (IS_PART && partView.posted && !partView.visible && !idle.force) return;   // (a canvas read forces its frame: Sol 01a14a28)
  resize();
  if (orbitBench) orbitBench.tick(now);   // the benchmark's camera, placed before anything this frame reads it
  if (settleBench) settleBench.tick(now);
  qualityTick(now);
  stepTweens(now);
  if (cinema.on) updateCinema(now); else updateOrbit();
  // the wall is a backdrop, not part of the model — drop it out of the way when
  // the camera orbits behind it, so you can inspect the pegs/case backs freely.
  // A held scene (the Done room) brings its own wall and desk: the backdrops stay out of it (2026-10-25: they stood in
  // front of the room's wall and floated over its desk).
  if (isWallBuild && !cinema.on) wall.visible = !sceneHold.on && camera.position.z > wall.position.z;
  // same rule for the under-table surface: hide it when the camera rises above
  // its underside, so the rails/screw layout can be inspected from the top.
  if (isUnderTableBuild && cinema.on) ghostSlab(false);
  else if (isUnderTableBuild) {
    const above = camera.position.y >= surfaceUnderY;
    if (WALL_LIT) { surface.visible = !sceneHold.on; ghostSlab(above); }   // THE GHOST TABLE: the slab stays from above, see-through
    else surface.visible = !sceneHold.on && !above;
  }
  updateViewInset();
  updatePointerLine();
  updateMeasure();
  updateDims();
  updateDrawerDims();
  updateFpEnv();
  updateOverhangPulse(now);
  if (firstDrawHeld()) return;   // THE FIRST FRAME WAITS FOR ITS PROGRAMS
  // IDLE: nothing on screen can change, so the GPU rests and the canvas keeps showing the last frame (Joey 2026-10-17:
  // the planner held ~40% of a laptop GPU with a still view - measured 120-240 full frames a second, 56 draw calls each
  // on Balanced, with nothing changing). Everything above still runs every frame (damping, tweens, the DOM callouts);
  // only the GPU work below waits.
  if (idleFrame(now)) return;
  // ⚠ AO and the reflection are the only things here touching driver-dependent
  // features (render targets, depth textures, an override material). A throw
  // INSIDE setAnimationLoop kills the whole loop — the screen would freeze
  // entirely, which is far worse than losing an effect. So each one is guarded
  // and disables ITSELF permanently on first failure, degrading to the plain
  // render instead of taking the studio down on some GPU we've never seen.
  guardFx('grounding', updateGrounding);
  guardFx('cavity', updateCavityFill);
  /* ⚠ moving = a TWEEN, not perf.moving: the passes already re-run when the camera matrices change (see-into.js compares them
     exactly), and perf.moving stays true for 160 ms after the camera stops, which re-ran them on frames with an unchanged view.
     A tween moves parts under a still camera, so it must force the re-run itself. */
  if (seeInto) guardFx('seeinto', () => seeInto.prepare({ moving: tweens.size > 0 }));
  // while the camera moves, the floor reflection and ambient occlusion wait (motionLite)
  const lite = motionLite();
  // the see-into experiment's interior belongs to the main camera: a reflected cover drops its see-through (see-into.js)
  guardFx('reflection', () => { const mirror = () => updateReflection(false, lite); return seeInto ? seeInto.withoutSeeThrough(mirror) : mirror(); });
  if (lite) holdAOForMotion(); else guardFx('ao', updateAO);
  // the see-into experiment weights AO on its parts: patch the composite as soon as the AO step above has built it, before it draws
  if (seeInto && ao.compMat) guardFx('seeinto', () => seeInto.patchAO(ao.compMat));
  // Very High puts its own accumulated mean on the canvas and says so; every
  // other tier renders the scene straight to it, exactly as before. A thrown or
  // disabled accumulator returns undefined and we fall back to the plain frame.
  const accDrew = !!guardFx('accum', accumFrame);
  if (!accDrew) renderer.render(scene, camera);
  if (!lite) guardFx('ao', compositeAO);   // laid over the finished frame; no composer in the path
  guardFx('selfx', drawSelOutline);   // the selection silhouette, over everything (phase 3)
  if (settleBench) settleBench.afterFrame({ accDrew, lite });   // the frame's post-render settle state (settle-bench.js)
  // partReady only after a REAL rendered frame exists — posted from inside the
  // loop, not after mount, so the site never drops its poster onto a blank
  // canvas (the parent contract adds a short crossfade on top: render
  // submitted is not render composited)
  if (IS_PART && !partView.posted && !partView.failed &&
      canvas.clientWidth > 0 && canvas.clientHeight > 0 &&
      canvas.width > 0 && canvas.height > 0 &&
      !renderer.getContext().isContextLost() &&
      renderer.info.render.calls > 0) {
    // ready only from a PROVEN frame: nonzero layout AND buffer (a display:none
    // iframe can tick rAF with a 0×0 canvas — render "succeeds" showing
    // nothing), a live context (render() returns without drawing while lost),
    // and actual draw calls this frame. failed is terminal — see partView.
    partView.posted = true;
    postToEmbedder({ gen2: 'partReady' });
  }
}
firstDraw.releaseBy = performance.now() + FIRST_DRAW_RELEASE_MS;
renderer.setAnimationLoop(loopTick);
/* READING THE CANVAS DRAWS IT FIRST. preserveDrawingBuffer is off, so a WebGL canvas read on a frame the idle gate
   skipped returns an EMPTY buffer - the screen keeps showing the last frame, but toDataURL / toBlob do not (the goldens
   read 51 of 60 shots blank, 2026-10-17). A read renders one frame in the same task, so it always gets the picture.
   Inside a frame (a read from a render callback) the buffer is already being drawn, so the read goes straight through:
   no re-entry (Sol 01a14a28). */
for (const m of ['toDataURL', 'toBlob']) {
  const orig = canvas[m].bind(canvas);
  canvas[m] = (...args) => {
    if (!inRenderLoop) {
      idle.force = true;
      try { loopTick(performance.now()); } catch (e) { console.warn('[stage] the frame drawn for a canvas read failed', e); }
    }
    return orig(...args);
  };
}

// the stage's interface - and, with ?debug=1, the dev-only hook it always was (mirrors the planner's
// guarded test-hook convention)
{
  const stage = { THREE, scene, camera, controls, goTo, applyState, instances, manifest, cinema, updateCinema, cinemaScene, party, confetti, confettiPop, fpFocus, fpEnv,
    // The printed-relief handles, keyed by material key. ⚠ THE ONLY WAY TO REACH THE LAYER
    // UNIFORMS FROM OUTSIDE: they live in the vendored module's closure, so a tool that wants to
    // switch the relief off — the floor arm of any comparison against the Lab, and the one arm
    // that says what a statistic reads with NO bands drawn — has no other route. Debug-only, like
    // everything else on this object.
    layerHandles,
    bedFinish: bedFinishDebug,   // the build plate's finish, see bedFinishDebug
    /* THE CRACK (the AO's moving frames): aoCrack.set(false) lets a gap under a texel take its own occlusion again */
    aoCrack: { get on() { return aoCrack.on; }, set(on) { aoCrack.on = !!on; invalidateFrame(); return aoCrack.on; } },
    /* the cover edges (js/cover-seam.js): seams.set(false) draws them square, set(true) puts the edge back */
    seams: {
      uniforms: seamU, get on() { return seamU.uSeamOn.value === 1; },
      set(on) { seamU.uSeamOn.value = on ? 1 : 0; invalidateFrame(); return !!on; },
    },
    /* the baked top layers (js/skin-map.js): skinMap.set(false) draws every top skin plain, status() says what is loaded */
    skinMap: skinMaps,
    wall, surface,   // the mount backdrops, for capture tooling that needs the mounting surface as context
    // where the build meets its mount (THE MOUNTING FRAME): the room scene hangs its wall and desk there
    mountFrame: () => ({ mount: (manifest && manifest.mount) || 'tabletop', ...mountGeom }),
    // the Done scene's handles (2026-10-23, js/scenes/done.js): the lights it re-aims, the hold, the build's envelope
    sun, hemi, fill, holdScene, setSunHome, setSupersample, get supersampled() { return superOn && !perf.shed && !!QUALITY[quality].accum && !SOFTWARE_GL; }, get softwareGL() { return SOFTWARE_GL; }, compileAhead, compileForHold, compileForCapture, holdPartMeshes, programsPending, warmQuiet, releaseFirstDraw() { firstDraw.released = true; }, get firstDrawState() { return { held: firstDraw.held, released: firstDraw.released, compiled: firstDraw.compiled, timedOut: firstDraw.timedOut, marks: { ...firstDraw.marks } }; }, setShadowExtent, get sceneHeld() { return sceneHold.on; }, get assembledBox() { return assembledBox; },
    renderer, table, grid, camPos, captureShot, get buildCenter() { return buildCenter; },
    // render-quality internals (2026-08-10) — the tier, the AO buffers and the
    // reflector, so a rendering question can be answered by reading state instead
    // of squinting at a screenshot
    QUALITY, get quality() { return quality; }, applyQuality, setQuality,
    ao, updateAO, compositeAO, aoWanted, refl, updateReflection, studioEnv,
    // the room itself, so a second renderer can be given THE SAME lighting
    // rather than a description of it (see studioRoom)
    studioRoom, STUDIO_SIGMA, set studioEnvTex(t) { studioEnvTex = t; },
    /* Very High's accumulator (2026-09-09). `accVerify` is the tripwire - the
       parity arm proves the mean reaches the canvas through three's own tone
       mapping, the stale arm proves the invalidation set is complete. Neither
       is answerable by reading state, and both need the drawing buffer read in
       the same task as its render. */
    ground, updateGrounding, groundingWanted, contactMapWanted,
    CAVITY, updateCavityFill, cavityDrawers,
    // the reflection-attenuation experiment's one knob (0 = off, as shipped)
    setContactReflection(v) { if (refl.mesh) refl.mesh.material.uniforms.uContact.value = +v; },
    /* the moving-frame savings' switches (2026-09-14) and what they work on, so a harness can measure the viewer with
       and without each in one page and prove the image unchanged - see MOVE_OPT */
    moveOpt: MOVE_OPT, dimCover, shadowWatch, get cavityClones() { return cavity.clones; },   // ground.seen: see `ground`
    acc, accumFrame, accVerify, invalidateFrame, drawNextFrame, accWanted, addAccOverlay, removeAccOverlay, accOverlayLive, setTapTargets, buildHitDistance,
    get accSamples() { return acc.n; }, ACC_SAMPLES, ACC_WARMUP,
    get sunHalfDeg() { return ACC_SUN_HALF_DEG; },
    setSunHalfDeg(v) { ACC_SUN_HALF_DEG = +v; acc.blocked = true; },
    fxDead, perf, get tweenCount() { return tweens.size; },
    get orbitBench() { return orbitBench; }, get settleBench() { return settleBench; }, get seeInto() { return seeInto; },   // ?bench=orbit's controller (phase, result), for a harness that checks the run
    // the stage half of the render question: the contact shadow is LIGHT-STAGE
    // only, so a shadow measurement that does not state the stage means nothing
    applyStageTheme, get stageTheme() { return stageTheme; },
    get build() { return build; }, regenerate, setSelected, get selectedId() { return selectedId; },
    // the label editor (step 2): its state, the in-place refresh and the relay payload, so an end-to-end check can read what
    // the card holds and what would be posted without guessing
    get labelEdit() { return labelEdit; }, get regenBusy() { return regenBusy; }, refreshLabelTexts, currentOpts, labelFontReady, loadLabelFont, labelCore, labelIcons, labelGeometry,
    // part-preview internals (2026-08-19) — the mode flag, the view state and
    // the resolver, so an embed question is answerable by reading state
    IS_PART, partView, resolvePartPreview, fitPartCamera, PART_PLATE, plateStage,
    // the palette, for the profile transport's end-to-end test (2026-09-07). A profile keys by
    // filament LABEL, so nothing outside can assign one without reaching the picker's own state;
    // these are the two handles it touches. `customColors` is a getter because the binding is
    // REASSIGNED (presets, uploads, relays) - returning the object once would hand out a stale one.
    // Debug-only, like everything else here.
    applyPalette, activeLabel, activeHex, get customColors() { return customColors; },
    // the whole build wearing a look, offscreen: the Colors plan's step-2 probe (STEP2-GATE.md); no control calls it
    lookCard,
    /* ⚠ `useCustom` IS THE GATE, and without it `customColors` is inert. A test
       that assigned customColors and called applyPalette repainted NOTHING and
       produced eighteen identical arms that looked like a working matrix. */
    get useCustom() { return useCustom; }, set useCustom(v) { v = !!v; if (v === useCustom) return; if (heldOn === null) heldOn = useCustom; useCustom = v; if (useCustom === heldOn) heldOn = null; },   // a temporary view (Assemble's Part colors): the chosen value is held (look)
    look,   // the build's colours as chosen, for the record and the history (SHARE-LOOK.md)
    // the relief lever, for the tier gate: `reliefWanted` is the constant AND the tier
    LAYER_DETAIL_ENABLED, reliefWanted,
    // the print pose's axis per material key - a buried-infill experiment needs
    // the LAYER PLANE, and object XY is only that for a part posed identity
    buildAxisForKey,
    /* ⚠ regenerate() TAKES NO ARGUMENTS - it reads module-scope `build`. A
       harness that passed it a mutated copy had the copy silently ignored and
       kept rendering the previous faceplate family. The family swap must go
       through applyFaceplateStyle, which also drops the faceplate materials so
       the new family's BUILD AXIS takes effect.
       ⚠⚠ AND IT TAKES A STYLE *OBJECT*, NOT AN ID. Passing the string
       'edgelabel' set build.faceStyle to `undefined` (it reads style.key), so the
       generator fell back to its default family - a single-zone plate printed
       face-down on -Z, i.e. Essential - while the call returned normally. Pass
       FACEPLATE_STYLES.find(s => s.key === 'edgelabel'). */
    applyFaceplateStyle, FACEPLATE_STYLES,
    // which material keys the translucent preview supports for the ACTIVE faceplate family - a harness cannot read
    // the per-family table any other way, and the answer changes with the family (Joey 2026-09-18)
    seeIntoComponentKeys,
    // the handle swap, so a harness can swap at rest with nothing selected (selecting a handle slides its drawer open,
    // and that motion would hide an at-rest shadow defect). Takes a style OBJECT from HANDLE_STYLES, like the plates.
    applyHandleStyle, HANDLE_STYLES,
    COLOR_STORE_KEY,
    trackLog, track,
    // the affiliate-click names (buy:hardware:<listing id>, buy:filament:<brand-line>), so the workspaces' buy links report
    // the same rows as the viewer's own
    buyEvent, buyFilamentEvent,
    // a model store link's download event (out:<store>, null for any other host), and the click that sends it: the
    // workspaces build their own links, and the store list stays here (OUT_HOSTS, STORES)
    outEvent, trackOut: (href) => { const ev = outEvent(href); if (ev) track(ev); },
    // the Very High accumulation state and the live tier, so a screenshot harness (tools/golden-shots.mjs) can
    // wait for a CONVERGED frame (acc.n reaches ACC_SAMPLES) and prove the tier it asked for is the one drawing
    acc, ACC_SAMPLES, get quality() { return quality; },
    // the silk light's shared uniforms (silk-axis.js), so a comparison harness can set it without a rebuild. The studio
    // has no such hook: it is built once (a rebuild would have to reach every material cache - Sol 01a18343)
    silkU,
    // the silk studio itself, for the Done room's silk spools (scenes/done.js silkSpools): what the parts reflect, they do
    silkEnv,
    // what a probe reads beside the JS heap: the renderer's live resource counts and the camera's place (tools/perf-probe.mjs)
    probe: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: (renderer.info.programs || []).length, camera: camera.position.toArray().map((v) => +v.toFixed(2)) }),
    // for the workspaces (phase 0): select a part by instance id (null deselects), and read the build and selection
    setSelected, get build() { return build; }, get selectedId() { return selectedId; },
    // the build-wide options the viewer's own panel drives, so the Build workspace's "Build style" tab drives the
    // same functions (phase 0 composition; the planner's rules replace these in phase 3)
    setAllClosure, setAllStoppers, setAllVariant, drawersInBuild,
    async setBackCover(v) { track('opt:backcover:' + (v ? 'on' : 'off')); build.backCover = !!v; await regenerate(); },
    async setSideCovers(v) { track('opt:sidecovers:' + (v ? 'on' : 'off')); build.sideCovers = !!v; await regenerate(); },   // the generator reads build.sideCovers === false
    async setFeet(v) { track('opt:feet:' + v); build.feet = v; await regenerate(); },
    // the top cover style: 'glass' or 'standard', the two cover layers (generate.js GLASS_TOP)
    // the build's choice for every top case: it also clears each case's own (u.top), as Closures sets every drawer
    async setTopCover(v) { track('opt:topcover:' + (v === 'glass' ? 'glass' : 'standard')); build.topCover = v === 'glass' ? 'glass' : 'standard'; build.placed.forEach(u => { delete u.top; }); await regenerate(); },
    /* the cabinets' door style (2026-11-23): one per build, like the faceplate family; only a style the catalog lists and
       has released is taken (a "Soon" style would draw the Essential door with a warning, generate.js CABINET.styles) */
    async setDoorStyle(id) {
      const cat = typeof GEN2 !== 'undefined' ? GEN2 : null;   // the planner's catalog (a classic script's global); absent on a bare viewer page
      const def = cat && (cat.doorStyles || []).find((d) => d.id === id);
      if (!def || (cat.unreleased || []).includes('door:' + id) || id === build.doorStyle) return false;
      track('opt:doorstyle:' + id); build.doorStyle = id; await regenerateLatest(); return true;
    },
    currentFaceplateStyle, availableFaceplateStyles,
    currentHandleStyle() { return HANDLE_STYLES.find(h => h.planner === (build && build.handleStyle)) || activeHandleStyle || HANDLE_STYLES[0]; },
    applyStageTheme, get stageTheme() { return stageTheme; }, applyQuality, QUALITY,
    setMeasure, setDims, get dimsOn() { return dFocus.peek ? dFocus.peek.dimsWas : dims.on; }, get dims() { return dims; }, resetView() { $('btn-cam').click(); }, get camFree() { return camOverride; },
    setCamFree(on) { setCamOverride(!!on); if (on) camTweenToken++; },   // a held scene that owns the camera (the Done room's sequence) takes it back after a grab without the stage's return button; a camera taken stops a glide on its way (a stage left for Colors' Neutral had one going, and landed it over the camera put back)
    setSafeArea, get safeArea() { return safeArea; },
    // the step player, for the Assemble workspace (phase 1): the page index, the page count, and the viewer's
    // own controls driven through their buttons so their tracking and state stay in one place
    get cur() { return cur; }, get pageCount() { return PAGES.length; },
    get paused() { return paused; }, setPaused, get slowmo() { return slowmo; },
    setSlow(on) { if (slowmo !== !!on) $('btn-slow').click(); },
    next() { nextBeatOrPage(); }, prev() { prevBeatOrPage(); }, replay() { $('btn-replay').click(); },
    // a folded step's beat (FOLD): where the page is, and the way to finish the step at once
    beatInfo: () => { const bs = beatsOf(cur - 1); return bs ? { k: beat, n: bs.length, label: bs[beat].label, note: bs[beat].note, unit: manifest.steps[cur - 1].fold?.unit || null } : null; },
    markAllDone() { const bs = beatsOf(cur - 1); if (!bs) return; animToken++; beat = bs.length - 1; if (HIGHLIGHT) hlClear(); guideBack(); fpEnv.target = 1; applyState(cur - 1); if (HIGHLIGHT) hlFor(bs[beat].phases); if (FRAME) stepCam(bs[beat].camera || manifest.steps[cur - 1].camera, bs[beat].phases, animToken, beatState(cur - 1, beat)); if (typeof opts !== 'undefined' && opts.onPage) opts.onPage(cur); },
    get folded() { return FOLD; },
    // stage 3 (?checks=1): the mounted build's assembly plan, for the workspace's saved check-offs; null without the flag
    get assembly() { return CHECKS ? assembly : null; },
    // stage 4 (?frame=1): the corner thumbnail - the finished build drawn once (the look cards' renderer, Part colors), and
    // where on it the current step or beat happens, as fractions of the image
    get framed() { return FRAME; },
    get highlighted() { return HIGHLIGHT; },   // stage 5 (?highlight=1): Assemble opens on My colors, the hybrid look
    // stage 7 (?help=1): the help panel, and the kind of step it is counted and noted by
    get helped() { return HELP; },
    /* a step's kind: its main stage (base, cases, cabinets, drawers, fronts, top), "-row" for a folded row of cases, "-hang" or
       "-settle" for a step that only moves parts already in - about a dozen kinds, the key Joey's notes and the counts use */
    stepKind(i) {
      if (!assembly || !manifest) return null;
      const s = manifest.steps[i]; if (!s || s.checklist) return null;
      const plan = assembly.plan, cs = s.checks || (!FOLD && plan.steps[i] ? plan.steps[i].beats : []);
      const n = {}; let tags = [];
      for (const b of cs || []) { n[b.stage] = (n[b.stage] || 0) + b.parts.length; tags = tags.concat(Object.values(b.tags || {})); }
      const st = (Object.entries(n).sort((a, b) => b[1] - a[1])[0] || ['other'])[0];
      if (s.fold && s.fold.kind === 'row') return st + '-row';
      if (tags.length && tags.every((t) => /^hang/.test(t))) return st + '-hang';
      if (tags.length && tags.every((t) => /^(settle|land)/.test(t))) return st + '-settle';
      return st;
    },
    // stage 9 (?qr=1): continue on your phone
    get qr() { return QR; },
    // the QuickLocks up close (?quicklocks=0 turns it off): whether it is on, and the tags on show (their letters, for a test)
    get quicklocks() { return QLCLOSE; },
    get tags() { return stepTags.map((s) => s.userData.tagText); },
    // stage 8 (?payoff=1): the build's stages in order, and the payoff's view of the build so far
    get payoff() { return PAYOFF; },
    // the Done page (with ?highlight=1): the finished build plain; going back to a step brings the highlight back
    setFinished(on) { if (!HIGHLIGHT || hlHeld === !!on) return; hlHeld = !!on; if (on) hlPlain(); else hlReapply(); },
    // Assemble open (its mount) or closed (its unmount): the highlight draws only while it is open, and goes plain when it closes
    setHighlightOn(on) { if (!HIGHLIGHT || hlOn === !!on) return; hlOn = !!on; if (on) hlReapply(); else hlPlain(); },
    /* Assemble open or not (ASSEMBLE'S FRAMING ONLY IN ASSEMBLE, above): closed on a step, the stage goes back to the step's
       whole-build shot - Colors, Labels and Parts keep the page when it is already the last one */
    setAssembleOpen(on) {
      if (asmOpen === !!on) return;
      asmOpen = !!on;
      if (on) guideBack();   // a camera taken in Build is not held through the instructions
      // closed on a step: its own shot again, re-aimed at the build's middle (camPos) - framed on its parts or not (?frame=0:
      // the generator's bottom-row aim), whether or not the next workspace's area differs enough to re-fit (Sol 01a26d5c)
      if (!on) { curAction = null; const s = manifest && manifest.steps[cur - 1]; if (s && s.camera && !s.checklist && !camOverride) tweenCamera(s.camera); }
    },
    // for the end-to-end checks: the outline, glow and seat meshes in the scene, and the meshes wearing a faded or highlight tint
    get highlightDrawn() { const t = new Set(hlTints.values()); let tinted = 0; for (const inst of instances.values()) inst.group.traverse((o) => { if (o.isMesh && t.has(o.material)) tinted++; }); return { extras: hlObjs.length, tinted }; },
    stagesInfo() { return (PAYOFF || OPENING) && assembly ? stageList() : null; },
    /* the payoff's moment: the step's end state snapped (a beat may still be playing), the highlight off (every part is built),
       and the camera on everything built so far, from the step's own angle */
    payoffShow() {
      if (!PAYOFF || !manifest) return;
      const step = manifest.steps[cur - 1]; if (!step) return;
      animToken++;
      guideBack(); fpEnv.target = 1;
      if (HIGHLIGHT) hlPlain();
      applyState(cur - 1);
      const box = new THREE.Box3(), at = new THREE.Vector3();
      for (const inst of instances.values()) {
        if (!inst.group.visible || inst.cfg.prop || inst.styleHidden) continue;
        const lb = partLocalBox.get(inst.cfg.id); if (!lb) continue;
        inst.group.updateMatrixWorld(); box.union(lb.clone().translate(at.setFromMatrixPosition(inst.group.matrixWorld)));
      }
      const preset = step.camera;
      if (box.isEmpty() || !preset || preset.t == null || preset.p == null) return;
      curAction = null;
      const c = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(0.62);
      tweenCamera({ t: preset.t, p: preset.p, fov: preset.fov, target: c.toArray(), fitBox: new THREE.Box3(c.clone().sub(half), c.clone().add(half)) }, 1100);
    },
    /* stage 8's done card: the build's own numbers, and where to post the make - the site the visitor came from (`?from=` or
       the referrer, else the store they picked for buy links), on the starter kit page of the build's mount and length. Only
       the tabletop kits are in the planner's links (the feet row funnels to its length's kit page); wall and under-table
       builds have no starter kit page here yet, so they get no post target: the card falls back to its share card. */
    doneInfo() {
      if (!PAYOFF || !manifest) return null;
      const name = String(manifest.title || 'Your build').split(' \u00b7 ')[0];
      const units = build && Array.isArray(build.placed) ? build.placed.length : 0;
      const parts = (manifest.parts || []).filter((p) => !p.purchased).reduce((n, p) => n + (p.qty || 0), 0);
      const steps = manifest.steps.filter((x) => !x.checklist).length;
      let saved = null; try { saved = localStorage.getItem(STORE_STORE_KEY); } catch (e) { /* private mode */ }
      const entry = storeFromEntry(), from = entry || (STORE_BY_ID[saved] ? saved : null), store = from ? STORE_BY_ID[from] : null;   // a saved pick is not where they came from: the card says which (Sol 01a267bb)
      const kit = manifest.mount === 'tabletop' ? (manifest.parts || []).find((p) => p.links && /tabletop-starter-kit/i.test(p.links.p || '')) : null;
      const url = kit && store ? kit.links[store.key] || null : null;
      return { name, units, parts, steps, store: store ? { id: store.id, label: store.label, via: entry ? 'entry' : 'pick' } : null,
        post: url ? { url, page: `${build && build.length ? build.length + ' ' : ''}Tabletop Starter Kit` } : null };
    },
    // stage 6 (?opening=1): the opening's slider and its stage labels
    get opening() { return OPENING; },
    get openingT() { return openingT; },
    setOpening(t) { if (OPENING && manifest && manifest.steps[cur - 1]?.checklist) setOpening(t); },
    openingInfo() {
      if (!OPENING || !assembly) return null;
      const plan = assembly.plan, list = stageList();
      const tools = [...plan.parts.values()].some((p) => p.type === 'Screw' && p.shared) ? 'a drill and a screwdriver' : [...plan.parts.values()].some((p) => p.type === 'Screw') ? 'a screwdriver' : 'no tools';
      const parts = (manifest.parts || []).filter((p) => !p.purchased).reduce((n, p) => n + (p.qty || 0), 0);
      return { stages: list, tools, parts, tabletop: !!opening };
    },
    /* where each stage block sits on screen now (CSS px in the page), for its label */
    openingLabels() {
      if (!OPENING || !manifest || !manifest.steps[cur - 1]?.checklist) return [];
      const r = canvas.getBoundingClientRect(), out = [];
      const blocks = opening ? opening.blocks : [];
      const toPx = (v) => { const q = v.clone().project(camera); return { x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height, z: q.z }; };
      for (const k of blocks) {
        const b = k.box.clone().translate(k.offset.clone().multiplyScalar(openingT));
        const c = toPx(b.getCenter(new THREE.Vector3()));
        if (c.z > 1) continue;
        let l = Infinity, t = Infinity, rr = -Infinity, bb = -Infinity;   // the block's box on screen
        for (let i = 0; i < 8; i++) { const p = toPx(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); l = Math.min(l, p.x); rr = Math.max(rr, p.x); t = Math.min(t, p.y); bb = Math.max(bb, p.y); }
        out.push({ stage: k.stage, x: c.x, y: c.y, box: { l, t, r: rr, b: bb } });
      }
      return out;
    },
    skipToEnd() { goTo(PAGES.length - 2, { animate: false }); },
    // the filament palette: the presets, the active colour of a part key, and the saved-palette switch
    applyPreset, PRESETS, activeHex, applyPalette,
    // the finished build's overall W×H×L in mm, the number the cover's "mm · W·H·L" chip shows
    buildSize() { return ownVeil || assembledBox.isEmpty() ? null : assembledBox.getSize(new THREE.Vector3()); },
    // the Build workspace's editing surface (phase 3): the record swap, unit identity, the overlays and the carry
    update: updateBuild, setLabels, selectUnit, peekUnit, unpeek, unitHasDrawer, slideUnitDrawer, setInteriorHidden, interiorState, setMotionFull, motionFull: () => motionFull, setReliefOverride, reliefOverride: () => reliefOverride, warmRelief, reliefLive: () => reliefApplied, setLens, lens: () => (lens ? { ...lens } : null), accTotal, accumulates: () => !!QUALITY[quality].accum, unitPartBox, reliefBand: { pitchMm: LAYER_PITCH_MM, cutoffPx: LAYER_DETAIL_DEFAULTS.cutoffPxPerLayer }, unitOf: (instId) => unitOf(instances.get(instId)), unitBox, unitScreen, spotScreens, idleStats: () => ({ skipped: idle.skipped, drawn: idle.drawn, woken: idle.woken }), spotWorld,
    get undrawn() { return ownVeil; },   // the last edit is not drawn, its part files not having come (showBlocked)
    setBlank, get blank() { return blankState.on; },   // the blank slate: a record with no units (2026-12-07)
    setSpots, setFlags, setFlexMarks, setDrag, cancelDrag: () => endCarry(false), setEraser, confirmSpot, chooseSpotAt, clearSpotChoice: () => chooseSpot(null), pulseUnits, watchHover, setRegionPick, setSelRegion, regionMarks: () => ({ sel: selRegion, hover: hoverRegion && { ...hoverRegion } }),
    // the parts drawer (M2, 2026-11-05): a generated body in a drawer's place, the rest ghosted, the camera on the open drawer, outlines on the editor's own objects
    setDrawerBody, drawerGroupOf, isolateUnit, frameUnit, endFrameUnit, setOutlineObjects, partMaterial: (type, zone = '') => baseMatFor(type, zone), selLayer: SEL_LAYER, markShadowDirty,
    unitAt: (clientX, clientY) => (build ? unitAtEvent({ clientX, clientY }) : null),   // the unit under a page point (a drag from a panel ends over the canvas)
    // product-faithful previews: one unit from the real GLBs with the live materials, cached as a data URL
    thumb: renderThumb,
    // and, for the check that they match the model (PREVIEW-FIDELITY.md): one drawn uncached, and the live unit from its camera
    thumbDraw: (o, x) => drawThumb(thumbSpec(o), x), thumbModel,
    // the Colors workspace (phase 4): the palette, its keys, one part's facts, the plate
    palette, setColor, setPalette, setUseCustom, restoreUserPalette, keysInBuild, partInfo, preparePlate, setBuildPlate, setPartPlate, setPartPlates, colorLocked,
    setStrips, setStripSeed, stripInfo, isStripPart,   // the Chevron strip colours (2026-11-23)
    // a part's build plate finish (2026-10-26): the one it wears, its own (null = follows the build), and whether it has a
    // printed bed face at all (no known build axis, no finish - withBedFinish's rule)
    plateFinishFor, ownPlateOf, hasBedFace: (key) => !!build && !!buildAxisForKey(String(key)),
    setOverride, clearOverrides, overrideFor, setColorStoreKey, holdColors: (on) => { colorsHeld = !!on; },
    // a look shown and not chosen, and the filament count (the Colors plan's step 1, 2026-10-18)
    previewPalette, endPreview, get previewing() { return !!previewLook; }, filamentsInBuild,
    // the label palette (2026-10-28): set from the record (app.js), and read back
    setLabelPalette, get labelPalette() { return labelPalette; },
    // the look cards (step 2's probe, now the gallery's renderer; step 3, 2026-10-18) and the scene revision they key on
    lookCard, partCard, get sceneRev() { return sceneRev; },
    // THE STAGE STANDS BACK: hold(true) while a workspace's own animation plays over the stage, hold(false) when it ends (a count)
    holdBackground(on) { backHold = Math.max(0, backHold + (on ? 1 : -1)); if (!backHold) idle.force = true; }, get backHeld() { return backHold; },
    // the glitter's live numbers (glitter.js), for tuning from the console or a harness; invalidateFrame draws them
    glitter: { arm: GLITTER_ARM, uniforms: glitterU },
    get manifest() { return manifest; } };
  if (new URLSearchParams(location.search).get('debug')) window.__GEN2_VIEWER__ = stage;
  return stage;
}
}
