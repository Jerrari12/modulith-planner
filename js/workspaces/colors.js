/* The Colors workspace (phase 4; Astra's redesign in the Colors plan, step 3 on 2026-10-18): click-a-part first, the Studio
 * flow minus the clutter (the brief §0).
 *
 * The palette is the viewer's own (main.js: customColors keyed by part type or Type:zone -> { name, hex, url },
 * useCustom, userPalette, PRESETS), reached through the stage's palette API, so the model, the product previews
 * (which key their cache on the live palette) and the inspector read one source. Every pick is one undo step:
 * the store snapshots the palette beside the build record (createStore's `extra`), and Undo restores both.
 *
 *   left panel   the current look as a CARD (a render of this build wearing it, its name - decision D4 - its filament
 *                count and swatches; Browse looks, Surprise me (step 5), Save, and Download / Upload / Share behind
 *                "more") · Colors in this build (one row per region the build has) · Build plate finish
 *   gallery      over the stage on the left, never touching the camera's safe area: Featured (the presets), My looks
 *                (★ My palette, the saved schemes) and All looks, with a search and a filament-count filter. Every
 *                card is THIS build wearing that look (stage.lookCard, step 2's offscreen renderer), cached per scene
 *                revision and look and drawn one per animation frame; hovering a card shows the look on the model
 *                (previewPalette: never saved, never in the history); a click opens its details
 *   details      in the gallery's place: the big card, the filament list with buy links (Shop this look, moved here
 *                from the old preset rows), the notes, Apply (one undo step), Delete for a saved look
 *   surprise     in the gallery's spot (step 5): a mood, a filament cap, "only filaments I own" (an owned list kept in
 *                this browser, edited here), locks on the regions that drive a look, and three generated candidates
 *                (js/colors/surprise.js, under the preset rules) shown on the model like the tray's finalists; Keep
 *                applies one as a scheme, More like this keeps its shell and face, Try again rolls three more
 *   stage        clicking a part opens the part card above the Dock: name, count, current filament, region chips
 *                (Body + the part's zones), Open the drawer; a chip opens the picker for that region
 *   right        the filament picker replaces the inspector: title, Apply to (all / only this one), search, In this
 *                build, brand groups, a pinned buy footer with the disclosure, Reset
 *   Dock         the filament stack opens "Filaments in this build", a buy link per row
 *   phone        the panel, the picker and the gallery are bottom sheets, one open at a time; the model is the hero
 */
import { icon } from '../ui/icons.js';
import { el, makeToast } from '../ui/dom.js';
import { topbar } from '../ui/topbar.js';
import { toolbar } from '../ui/toolbar.js';
import { attachHint, hideHint } from '../ui/hint.js';
import { FILAMENT_DB, finishOfLabel } from '../filament-db.js';
import { PLATE_FINISHES, PLATE_LABELS } from '../bed-finish.js';
import { isPhone, phoneChrome } from '../ui/phone.js';
import { surprise, LOCKS, CAPS, shortName } from '../colors/surprise.js';
import { STYLES } from '../colors/styles.js';
import { readOwned, writeOwned } from '../state/owned.js';
import { STRIPE_COLOURS } from '../label-look.js';   // a stripe meaning's word (the label palette, 2026-10-28)
import { simplify, worn as wornLook, byFilament, SUMMARY } from '../colors/simplify.js';   // `worn` is this file's palette helper
import { lineMaterials, materialsIn, filterByMaterial, labelMaterials, wordMaterial, brandRows, brandChips } from '../colors/materials.js';
import { customOf, materialOf } from '../colors/custom-filament.js';   // a filament of the visitor's own (2026-12-08); stamped in pages.yml
import { MY_MAX, FILE_MAX, FILE_NAME, readLibrary, addItem, updateItem, removeItem, duplicateItem, undoLast, refusal, toEntry, fromEntry, holds, freeName, needsBackup, markExported, dismissReminder, exportFile, planImport, importOutcome, applyImport } from '../state/my-filaments.js';   // My filaments, kept in this browser
import { filamentForm } from '../ui/filament-form.js';   // the form for one
import { colourWord } from '../colors/words.js';   // a color's word, for the form's screen-reader text
import { finishClass, glitterClass, swatchStyle, sparkleOnScroll } from '../colors/swatch.js';   // a swatch's silk sheen, glitter specks and sparkle
import { dE } from '../colors/colour.js';
import { fNumbers, filamentsAtOnce, stripStep, filamentId, slotOfKey, MAX_STRIPS, STRIP_KEY, BACKER_KEY, STRIP_PALETTES } from '../chevron-mix.js';   // the Chevron strip colours (2026-11-23)

const SCHEMES_KEY = 'gen2-schemes';   // the visitor's own saved looks, in this browser
/* the hover hints (js/ui/hint.js): a bubble beside the panel with a clip of the control in use, img/hints/colors-*.mp4 from
   tools/hint-clips.mjs (Joey 2026-10-23). The control's own title is the touch screen's answer. */
const HINTS = {
  browse: { title: 'Browse looks', text: 'Every look drawn on this build. Resting on a card shows it on the model; a click opens it, and Apply dresses the build.', video: 'img/hints/colors-browse.mp4' },
  surprise: { title: 'Surprise me', text: 'Three colour combinations made for this build under your rules: a style, a filament cap, the filaments you own. Try them on the model first.', video: 'img/hints/colors-surprise.mp4' },
  simplify: { title: 'Simplify', text: 'The same look in fewer filaments: which regions would share one, shown before anything changes. Apply is one undo step.', video: 'img/hints/colors-simplify.mp4' },
};
const TYPE_LABEL = { Case: 'Case', CaseExtender: 'Case extender', SideCover: 'Side cover', Drawer: 'Drawer body', Faceplate: 'Faceplate', Accent: 'Accent', Label: 'Label', Handle: 'Handle', CoverL: 'Cover (lower)', CoverU: 'Cover (upper)', CoverGlass: 'Glass top cover', Insert: 'Drawer insert', FootrailL: 'Foot rail (lower)', FootrailU: 'Foot rail (upper)', Foot: 'Foot', Rail: 'Rail', Bracket: 'Wall bracket', QuickLock: 'QuickLock', CabinetHinge: 'Cabinet hinge', CabinetLatch: 'Door latch', Stopper: 'Stopper', MagnetClip: 'Magnet clip', Magnet: 'Magnet', Screw: 'Screw', ShelfInsert: 'Shelf deck', ShelfLip: 'Shelf lip', BackCover: 'Back cover' };
/* ZONE_LABEL, isPaid and short are exported: the Parts list words a row's zones, filament names and buy links as this tab does */
// a label stripe's zone names its meaning ('STRIPE@sky-blue': label-look.js stripePieceZone) and reads as "Metric stripe"
const stripeWord = (z) => { const c = /^STRIPE@/.test(z) ? STRIPE_COLOURS.find((x) => 'STRIPE@' + x.colour === z) : null; return c ? c.name + ' stripe' : null; };
export const ZONE_LABEL = (z) => /^FACE\/[2-9]$/.test(z) ? `Strip colour ${z.slice(5)}` : z === 'FACE' ? 'Face' : z === 'GRIP' ? 'Grip' : z === 'GRIP ACCENT' ? 'Grip accent' : z === 'TEXT' ? 'Label text' : stripeWord(z) || z.charAt(0) + z.slice(1).toLowerCase();
const keyLabel = (key) => { const [t, z] = key.split(':'); return (TYPE_LABEL[t] || t) + (z ? ' · ' + ZONE_LABEL(z) : ''); };
const TYPE_PLURAL = { Case: 'cases', CaseExtender: 'case extenders', SideCover: 'side covers', Drawer: 'drawer bodies', Faceplate: 'faceplates', Accent: 'accents', Label: 'labels', Handle: 'handles', CoverL: 'lower covers', CoverU: 'upper covers', CoverGlass: 'glass top covers', Insert: 'drawer inserts', FootrailL: 'lower foot rails', FootrailU: 'upper foot rails', Foot: 'feet', Rail: 'rails', Bracket: 'wall brackets', QuickLock: 'QuickLocks', CabinetHinge: 'cabinet hinges', CabinetLatch: 'door latches', Stopper: 'stoppers', MagnetClip: 'magnet clips', Magnet: 'magnets', Screw: 'screws', ShelfInsert: 'shelf decks', ShelfLip: 'shelf lips', BackCover: 'back covers' };
const typePlural = (key) => TYPE_PLURAL[key.split(':')[0]] || (key.split(':')[0].toLowerCase() + 's');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const regionOf = (key) => key.includes(':') ? ZONE_LABEL(key.split(':')[1]) : 'Body';
const FILL_WORD = { classic: 'drawer', decor: 'drawer', shelf: 'shelf', cabinet: 'cabinet' };
const hostOf = (href) => { try { return new URL(href).hostname.toLowerCase(); } catch { return ''; } };
/* every host that pays a commission (the viewer's PAID_HOSTS), and the two named programs among them (its PAID_PROGRAMS): Amazon
   Associates and the Polymaker Ambassador links. A Printed Solid link is plain. Judged per URL, so a line can never misstate one */
/* `link.amazon` (2026-12-07): the short links Amazon's Associates tools hand out now (Joey: "that's just how amazon gave me
   the latest links"). The host is link.amazon, with no dot after "amazon", so the amazon.* rule did not see it and its
   Buy links would have shown no sponsored mark and no Amazon sentence. */
const PAID = [/(^|\.)amazon\./, /(^|\.)amzn\.to$/, /^link\.amazon$/, /(^|\.)shop\.polymaker\.com$/];
const AMAZON = [/(^|\.)amazon\./, /(^|\.)amzn\.to$/, /^link\.amazon$/];
export const isPaid = (href) => PAID.some((re) => re.test(hostOf(href)));
export const isAmazon = (href) => AMAZON.some((re) => re.test(hostOf(href)));
export const isPolymaker = (href) => /(^|\.)shop\.polymaker\.com$/.test(hostOf(href));
/* THE DISCLOSURE WORDING (2026-10-24; the rule the old planner adopted on 2026-09-19, 591e7bb): a buy link keeps its plain label
   and rel=sponsored; ONE plain line next to the links it covers says who they go to; Amazon's sentence is its own words, verbatim
   (the Associates agreement), once per surface. Never "paid link" (Joey: "paid makes it sound like polymaker paid to put their
   filament on here, which it's affiliate links, so nothing has been paid by anyone yet"), and never "affiliate link" alone. The
   Polymaker sentence is the short one Joey picked on 2026-10-27 ("didn't we find a way to shorten this"), alone or after Amazon's */
export const AMAZON_SENTENCE = 'As an Amazon Associate I earn from qualifying purchases.';
export const POLYMAKER_LINE = 'Polymaker links apply the JERRARI discount and earn me a small commission.';
const BOTH_LINE = `${AMAZON_SENTENCE} ${POLYMAKER_LINE}`;
const OTHER_LINE = 'I earn a small commission, at no extra cost to you.';   // a paid host that is neither program (none today)
/* the one line for a set of links: both programs, Polymaker's, Amazon's, the plain line, or '' when every link is plain */
export const disclosureFor = (urls) => { const amazon = urls.some(isAmazon), poly = urls.some(isPolymaker); return amazon && poly ? BOTH_LINE : poly ? POLYMAKER_LINE : amazon ? AMAZON_SENTENCE : urls.some(isPaid) ? OTHER_LINE : ''; };
const n = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
export const short = (name) => String(name).replace('Panchroma ', '');
/* a filament buy link's click handler: the stage's own `buy:filament:<brand-line>` (main.js buyFilamentEvent), so the
   planner's affiliate clicks and the viewer's land on one dashboard row. `pick` is { name } with the catalog's full label;
   none means the generic "Shop filament", which opens FILAMENT_DB[0] and is named for it */
export const buyFilament = (stage, pick) => () => stage.track(stage.buyFilamentEvent(pick));
/* the catalog's translucent filaments: a card renders one as a solid tint (STEP2-GATE.md), so the details say so */
const TRANSLUCENT = new Set(FILAMENT_DB.flatMap((b) => b.colors.filter((c) => c.translucent).map((c) => c.label)));
const palKey = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, o[k]?.name, o[k]?.hex]));
/* a look is the one worn when its colours AND its per-unit layer match (a saved look carries its own layer, D5; a hand
   change to either makes the look "edited"). Sol 01a14f91: comparing colours alone called a saved look "Applied" with its
   per-unit colours gone, and disabled the Apply that would have restored them. */
const overKey = (o) => JSON.stringify(Object.keys(o || {}).sort().map((u) => [u, palKey(o[u])]));
const wears = (p, l) => palKey(p.colors) === palKey(l.colors) && overKey(p.over) === overKey(l.over);

/* ---- the look cards: THIS build wearing a look, from the stage's offscreen renderer (step 2), cached and paced -------
   A card is keyed on everything that changes its picture: the scene revision (the build, its labels, the plate, the relief
   and the styles all move it), the look as this build wears it (the filament of every region it has, overrides included),
   the quality tier (tone mapping) and the stage theme. The cache is module-wide, so it survives a remount (the phone
   breakpoint) and is bounded. Cards are drawn ONE PER ANIMATION FRAME (the plan's pacing rule): the live frame gets its
   turn between cards, and a card whose canvas has gone (the gallery closed or re-rendered) or whose key is stale (the
   build changed) is skipped - that is how rendering cancels on a build change. */
/* "More than 200 colors from 6 brands": what the filament list holds, said on the panel because the list itself opens only from
   a part (2026-12-07). Rounded down to the hundred, so a new color never makes the line false. */
const CATALOG_LINE = (() => { const colors = FILAMENT_DB.reduce((a, b) => a + b.colors.length, 0), brands = new Set(FILAMENT_DB.map((b) => b.brand)).size; return `More than ${Math.floor(colors / 100) * 100} colors from ${brands} brands to choose from. Click any part.`; })();
const CARD = { w: 320, h: 240 }, HERO = { w: 544, h: 408 };   // twice the drawn size, for 2x displays
const cardCache = new Map(); const CARD_CACHE_MAX = 60;
function lookSig(stage, look) { const fc = stage.filamentsInBuild(look); return JSON.stringify([fc.filaments.map((f) => [f.hex, f.name, f.keys]), fc.unpicked.map((u) => [u.key, u.hex])]); }
const cardKey = (stage, look, w, h) => JSON.stringify([stage.sceneRev, lookSig(stage, look), stage.quality, stage.stageTheme, w, h]);
function toCanvas(card) {
  const { width: W, height: H, pixels } = card;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c2 = cv.getContext('2d'); const img = c2.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(pixels.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // GL rows run bottom-up
  c2.putImageData(img, 0, 0);
  return cv;
}
const CARDS_PER_FRAME = 1;   // draws issued per animation frame (2 to 5 ms each on the CPU); their readbacks overlap on the GPU
function cardPump(stage) {
  const queue = []; const inflight = new Map(); let pumping = false;   // inflight: key -> the card's promise, shared by every canvas that wants it
  const stats = [];   // per card: { key: ms to key it, draw, read, canvas } (debug; the pacing harness reads them)
  const paint = (canvas, img) => { canvas.width = img.width; canvas.height = img.height; canvas.getContext('2d').drawImage(img, 0, 0); canvas.classList.add('drawn'); };
  const live = (job) => job.canvas.isConnected && job.canvas.dataset.key === job.key;
  const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
  const remember = (key, img) => { cardCache.set(key, img); if (cardCache.size > CARD_CACHE_MAX) cardCache.delete(cardCache.keys().next().value); };
  async function pump() {
    if (pumping) return; pumping = true;
    try {
      while (queue.length) {
        await nextFrame();   // a few draws per frame; and a canvas asked for while its panel was still being built is in the page by now
        while (stage.regenBusy) await nextFrame();   // the scene is being rebuilt: wait, then see whether these cards still mean anything
        let issued = 0;
        while (queue.length && issued < CARDS_PER_FRAME) {
          const job = queue.shift();
          if (!live(job)) continue;
          const hit = cardCache.get(job.key);
          if (hit) { paint(job.canvas, hit); continue; }
          const tk = performance.now();
          if (job.key !== cardKey(stage, job.look, job.w, job.h)) continue;   // stale: the build changed since it was asked for
          const keyMs = performance.now() - tk;
          let p = inflight.get(job.key);
          if (!p) {
            issued++;
            p = stage.lookCard(job.look, { width: job.w, height: job.h }).then((card) => { if (!card) return null; const tc = performance.now(); const img = toCanvas(card); remember(job.key, img); if (stats.length < 200) stats.push({ key: +keyMs.toFixed(1), snap: +card.ms.snap.toFixed(1), draw: +card.ms.draw.toFixed(1), read: +card.ms.read.toFixed(1), canvas: +(performance.now() - tc).toFixed(1) }); return img; }).finally(() => inflight.delete(job.key));
            inflight.set(job.key, p);
          }
          p.then((img) => { if (img && live(job)) paint(job.canvas, img); }).catch(() => {});
        }
      }
    } finally { pumping = false; }
  }
  return {
    /* draw `look` (null = the live palette) on `canvas`, from the cache at once or from the renderer in its turn */
    want(canvas, look, w, h) {
      const key = cardKey(stage, look, w, h); canvas.dataset.key = key;
      const hit = cardCache.get(key);
      if (hit) { paint(canvas, hit); return; }
      queue.push({ canvas, look, w, h, key }); pump();
    },
    get pending() { return queue.length + inflight.size; },
    get state() { return { queue: queue.length, inflight: inflight.size, pumping, cached: cardCache.size }; },
    get stats() { return stats.slice(); },
  };
}

let lastLook = null;   // the look last chosen by name, for "<look> · edited" (decision D4); kept across remounts
/* THE COMPARE TRAY (the Colors plan's step 4, 2026-10-18): up to three finalists, kept across remounts (the phone breakpoint)
   and across the gallery closing. A finalist is { id, kind, name, colors, over }: `id` names the gallery's look it came from
   (so Apply goes through that look's own apply, a preset's analytics included), or 'current:<time>' for a look taken off
   the model. */
const TRAY_MAX = 3;
let trayLooks = [];
/* SURPRISE ME / FIND YOUR NEXT LOOK (the Colors plan's step 5, Astra's refinement 5b, 2026-10-18): the settings and the
   three candidates, kept across remounts. `style` is a styles.js id; `locks` is role -> filament (see LOCKS: the regions a
   visitor can hold as they are); `like` the accent colour and interpretation "More like this" started from; `cands` the
   looks as the gallery lists them ({ id, kind, name, colors, over }), plus their roles, accent colour and interpretation. */
const sp = { style: 'workshop', cap: 3, ownedOnly: false, locks: {}, like: null, seed: 0, cands: [], short: false };
const LABELS = new Set(FILAMENT_DB.flatMap((b) => b.colors.map((c) => c.label)));
/* MATERIAL TAGS AND THE FEET (Joey, 2026-10-21: "maybe we need to make PETG and PLA and TPU, like colored tags in the menu to
   help differentiate the material types more"; "when selecting the feet, i feel like we should only list TPU filaments").
   A line's materials come from its name (the Elegoo line sells PLA and PETG; colors/materials.js, which the picker's
   material chips share, 2026-10-23); the TPU lines are the feet's alone, so the feet's picker lists only them and every
   other picker none of them (the stage keeps the feet TPU: main.js tpuFeet). */
const materialsOf = (b) => lineMaterials(b.line);
const matTags = (b) => el('span.mats', {}, materialsOf(b).map((m) => el('span.mat.' + m.toLowerCase(), { text: m, title: m === 'TPU' ? 'TPU: flexible, for the feet' : m })));
const MAT_OF = labelMaterials(FILAMENT_DB);   // label -> material: the picker's "In this build" row follows the material chip by it
const materialOfName = (name) => (MAT_OF.has(name) ? MAT_OF.get(name) : wordMaterial(name));   // a palette can name a filament the catalogue lacks: its own words place it (Terra 01a16a51)
const TPU_LABELS = new Set(FILAMENT_DB.filter((b) => /TPU/.test(b.line)).flatMap((b) => b.colors.map((c) => c.label)));
const BRANDS_OPEN = (() => { try { return new URLSearchParams(location.search).get('brands') === 'open'; } catch { return false; } })();   // ?brands=open: every brand open, the list as it was before 2026-12-07
const isFeet = (key) => String(key || '').split(':')[0] === 'Foot';
const storage = () => { try { return localStorage; } catch { return null; } };   // a browser that blocks storage throws on the read itself

const SHOWCASE_HINT_KEY = 'gen2-showcase-hinted', SHOWCASE_HINT_AFTER = 2, SHOWCASE_HINT_MS = 9000;

export function mountColors(stage, ctx) {
  const ac = new AbortController(); const signal = ac.signal;
  const store = ctx.store;
  // scope: 'all' (the build) | 'unit' (the clicked unit only); gallery: false | 'featured' | 'mine' | 'all'; detail: the look
  // whose details are open; fmax: the filament-count filter (0 = any); more: the Download / Upload / Share row shown
  // tray: the compare tray is open; flip: the index of the finalist shown on the model (null = the chosen look)
  // surprise: the Surprise me panel is open; owning: its owned-filaments editor is up (oq its search); sshow: the index of
  // the candidate pinned on the model (null = none)
  const st = { picks: 0, scHint: false, scHintDue: false, key: null, sel: null, expanded: null, query: '', mat: 'all', shop: false, saving: false, scope: 'all', gallery: false, detail: null, gq: '', fmax: 0, more: false, tray: false, flip: null, surprise: false, owning: false, oq: '', sshow: null, ownedWas: '', simp: false, simpTarget: null, swap: null, strips: false, stripSel: 1, stripMore: false };   // swap: the spool whose filament the picker changes everywhere (openSwap); simp: the Simplify panel is open, simpTarget its filament count; strips: the Strip colours panel is open in the picker's place, stripSel the swatch it edits (a slot number or 'backer'), stripMore its count row's 6-9 half
  const root = el('div', { id: 'ws' });
  document.body.appendChild(root);
  const { say, soon } = makeToast(root);
  root.prepend(topbar(stage, { ...ctx, active: 'colors', say, soon, signal }));
  const cards = cardPump(stage);
  const debug = new URLSearchParams(location.search).get('debug');
  if (debug) { window.__GEN2_CARDS__ = cards; window.__GEN2_SURPRISE__ = sp; }   // the pacing check reads what the gallery still owes; the step-5 checks read the candidates

  /* THE ROOM AS A STAGE (Joey, 2026-10-23, after the Done scene: "prototype the room as a Studio / Room stage toggle in
     the Colors workspace, still hero, orbit allowed, no sequence"; the style brief's own "later: offer the same rooms as
     a stage option in Colors, for judging colors in context"). The Done scene's room (js/scenes/done.js) behind the same
     `?done=room` flag: the build on the desk in daylight, so a filament is judged under a room's light and bounce as well
     as the studio's. The studio stays the colour-accurate reference. The choice is remembered across a remount.
     ROOM FIRST (Joey 2026-10-26: "most people arent going to find this. What if when you select color it goes to this view
     instead, and then maybe there is a way to toggle back to the builder-like view if desired?"): Colors opens on Room, and
     a visitor who picks Studio keeps Studio in this browser (STAGE_KEY); a room that fails to load falls back to Studio for
     the session (the memo) without storing anything. */
  const ROOM_FLAG = (new URLSearchParams(location.search).get('done') || 'room') === 'room';   // on for everyone (Joey 2026-10-26); ?done=off turns it off
  const STAGE_KEY = 'gen2-colors-stage';   // 'studio' | 'room', written only by the toggle (the stored word stays 'studio' for Neutral: a visitor's earlier pick keeps meaning the same)
  let room = null;   // { leaveFn, handle } while the room is on or loading
  let syncBar = null;   // the toolbar's sync, once it is made (its Room | Neutral switch follows st.room)
  const storedStage = (() => { try { return storage()?.getItem(STAGE_KEY); } catch { return null; } })();
  /* THE WAY BACK FROM THE SHOWCASE (Joey 2026-11-01: an auto-start ends on any input and "returns them exactly where they were"):
     the camera, whether it is the visitor's to hold, and the panel's scroll. Nothing else can be open: the auto-start waits for
     that, and the button is under a panel that keeps its own state in the store */
  const back = ctx.memo && ctx.memo.colorsBack ? ctx.memo.colorsBack : null;
  if (back) { ctx.memo.colorsBack = null; if (back.free && stage.setCamFree) stage.setCamFree(true); }
  function goShowcase(auto = false) {
    stage.track(auto ? 'showcase:auto' : 'showcase:play');   // whether the dock's button and the auto-start are doing their job: a showing itself counts as done:room either way
    if (ctx.memo) {
      const c = stage.camera.position, t = stage.controls.target;
      ctx.memo.showcase = { from: 'colors', auto };
      ctx.memo.colorsBack = { cam: { position: { x: c.x, y: c.y, z: c.z }, target: { x: t.x, y: t.y, z: t.z }, fov: stage.camera.fov }, free: !!stage.camFree, scroll: panel.scrollTop, sheetUp: !phone || panel.classList.contains('open') };
    }
    ctx.switchTo('assemble');
  }
  st.room = ROOM_FLAG && (ctx.memo && ctx.memo.colorsRoom != null ? !!ctx.memo.colorsRoom : storedStage !== 'studio');
  function enterRoom() {
    if (!ROOM_FLAG || room) return;
    const h = { leaveFn: null, handle: null };
    room = h;
    import('../scenes/done.js').then(({ enterDoneScene }) => {
      if (room !== h) return;
      const r = enterDoneScene(stage, { say, sequence: false, onSpool: (hex) => openSwap(hex), returnCam: back ? back.cam : null });
      h.leaveFn = r.leave;
      r.ready.then((handle) => { if (room === h) { h.handle = handle; if (!handle) { room = null; st.room = false; if (ctx.memo) ctx.memo.colorsRoom = false; } renderPanel(); } });   // a room that came on brings its wall and desk control
    }).catch((e) => { console.warn('[colors] the room did not load', e); if (room === h) { room = null; st.room = false; if (ctx.memo) ctx.memo.colorsRoom = false; renderPanel(); } });   // forgotten too, so a remount does not retry (Terra 01a16b56)
  }
  function leaveRoom() { if (!room) return; const h = room; room = null; if (h.leaveFn) h.leaveFn(); }
  function setRoom(on) {
    st.room = !!on; if (ctx.memo) ctx.memo.colorsRoom = st.room;
    try { storage()?.setItem(STAGE_KEY, st.room ? 'room' : 'studio'); } catch { /* private mode: the session's memo still holds it */ }
    if (st.room) enterRoom(); else leaveRoom(); renderPanel();
  }

  /* ---------------- the palette, as one undo step each ---------------- */
  const pal = () => stage.palette();
  const worn = (key) => { const p = pal(); return p.on && p.colors[key] ? p.colors[key] : null; };
  // the key is the build's own first; the store snapshots the palette with the build. A whole look (a preset, a scheme,
  // ★ My palette, an upload) is always its OWN undo step: the store merges changes made within 350 ms, so the history is
  // flushed on both sides of it (the Colors plan's step 1, 2026-10-18)
  const LOOK = new Set(['preset', 'scheme', 'strips']);   // 'strips': a strip-colour step, count or palette (each its own undo step)
  function commitColors(why, fn) {
    if (ctx.ownPaletteKey) ctx.ownPaletteKey();
    stage.endPreview?.();   // a look being shown never outlives a real change
    if (LOOK.has(why)) store.flush();
    fn(); store.commit(() => {}, why);
    if (LOOK.has(why)) store.flush();
    if (room && room.handle && room.handle.refreshSpools) room.handle.refreshSpools();   // the Room stage's spools wear the new colours (done.js makeSpools)
  }
  const unsub = store.subscribe((state, why) => {
    if (why === 'adopt') return;
    // the build's Undo of an edit that took its parts along puts My filaments back too (relink's note)
    if (why === 'undo' && st.editLink) { const l = st.editLink, lib = readLibrary(storage()); if (lib.rev === l.rev && lib.last && lib.last.kind === 'edit' && !usesOf(l.now) && usesOf(l.was)) { undoLast(storage()); st.editLink = null; } }
    renderAll();
  });
  const unitOfSel = () => { const info = st.sel ? stage.partInfo(st.sel.id) : null; return info && info.owner != null ? info.owner : null; };
  const unitWord = () => { const u = store.state.placed.find((p) => p.id === unitOfSel()); return FILL_WORD[u?.fill] || 'unit'; };
  const unitNo = () => { const i = store.state.placed.findIndex((p) => p.id === unitOfSel()); return i < 0 ? '' : ` (unit ${i + 1})`; };
  function pick(key, f) {
    if (f && ++st.picks === SHOWCASE_HINT_AFTER) showcaseHint();
    const fil = f ? { name: f.label || f.name, hex: f.hex, url: f.url, custom: f.custom } : null;   // `custom`: a filament of the visitor's own (the stage's entryOf keeps a good block)
    if (st.scope === 'unit' && unitOfSel() != null) commitColors('color-unit', () => stage.setOverride(unitOfSel(), key, fil));
    else commitColors('color', () => stage.setColor(key, fil));
  }

  /* ---------------- the looks: the presets, ★ My palette, the saved schemes ---------------- */
  const readSchemes = () => { try { const v = JSON.parse(localStorage.getItem(SCHEMES_KEY) || '[]'); return Array.isArray(v) ? v.filter((s) => s && s.name && s.colors) : []; } catch { return []; } };
  const writeSchemes = (list) => { try { localStorage.setItem(SCHEMES_KEY, JSON.stringify(list)); } catch { /* private mode */ } };
  /* every look the gallery can show: { id, kind, name, colors, over, swatches?, apply(), del?() }. A saved look keeps the
     per-unit colours it was saved with (decision D5); a preset and ★ My palette have none */
  function looksList() {
    const p = pal(); const out = [];
    for (const preset of stage.PRESETS) out.push({ id: 'preset:' + preset.name, kind: 'preset', name: preset.name, colors: preset.colors, over: {}, swatches: preset.swatches, apply: () => commitColors('preset', () => stage.applyPreset(preset)) });
    if (Object.keys(p.user || {}).length) out.push({ id: 'mine', kind: 'mine', name: '★ My palette', colors: p.user, over: {}, apply: () => commitColors('scheme', () => stage.restoreUserPalette()) });
    // deleted by NAME, read fresh: another tab may have saved a look since this list was built (Sol 01a14f91; names are unique, Save dedupes)
    for (const s of readSchemes()) out.push({ id: 'scheme:' + s.name, kind: 'scheme', name: s.name, colors: s.colors, over: s.over || {}, apply: () => commitColors('scheme', () => stage.setPalette({ colors: s.colors, over: s.over || {}, on: true })), del: () => writeSchemes(readSchemes().filter((x) => x.name !== s.name)) });
    return out;
  }
  const asLook = (l) => ({ colors: l.colors, over: l.over || {} });
  const liveLook = (p) => (p.on ? { colors: p.colors, over: p.over } : null);   // null = the live palette as the stage has it (instruction colours)
  /* the current look's name (decision D4): the matching preset or saved look; after a hand change, "<that look> · edited";
     with no source, "Custom look" */
  function lookName(p) {
    if (!p.on || !Object.keys(p.colors).length) return 'Instruction colors';
    const hit = looksList().find((l) => wears(p, l)) || sp.cands.find((c) => wears(p, c));   // a kept Surprise me candidate is a look too
    if (hit) return hit.name;
    return lastLook ? `${lastLook} · edited` : 'Custom look';
  }
  function applyLook(look) { lastLook = look.name; look.apply(); say(`Applied “${look.name}”.`); }

  /* ---------------- left panel ---------------- */
  const panel = el('aside.glass', { id: 'ws-colors', 'aria-label': 'Colors' });
  root.appendChild(panel);
  const strip = (fc) => el('span.strip', {}, [...new Set([...fc.filaments, ...fc.unpicked].map((f) => f.hex))].slice(0, 8).map((h) => el('i', { style: `background:${h}` })));
  function renderPanel() {
    const p = pal();
    hideHint();   // a control under a bubble is about to be rebuilt; a removed button never fires mouseleave
    panel.replaceChildren();
    /* THE LEFT PANEL, RESHAPED (2026-12-07; the usability review's mockup, settled by Joey that day, after a customer wrote
       "I only see a couple options from Elegoo ... the planner is extremely overwhelming": the filament list opens only
       from a part or a row, and the rows began at the panel's bottom edge at 1440 x 900). Top to bottom: the title and
       one line that says what to click; the Look (its name opens Browse looks; Save and the file row are two icon
       buttons on its heading); ONE list, the filaments in use, each a heading with the parts it prints under it and
       "Change everywhere" (the spool swap, openSwap, until now reached only from a spool in the room); and the plate
       finish and the room's colours folded into one row. Gone as duplicates: the thumbnail, the swatch strip, the count
       badge, the separate "filaments used" summary, "Keep this look" (Save), "Review filaments" (the dock's chip, which
       now says Shop) and every loose text link. The switch between the room and the neutral stage is the toolbar's. */
    const roomOn = !!(st.room && room && room.handle && room.handle.roomColoursPanel);
    const head = el('div.head', {}, [el('h2', { text: 'Colors' }), el('span.hint', { text: st.room ? 'Optional. Click a part, a spool on the desk, or a row to change its filament.' : 'Optional. Click a part or a row to change its filament.' })]);
    panel.appendChild(head);
    if (syncBar) syncBar();
    // no Instruction colors / My colors switch here: part colours show only in Assemble's player (style brief v3; Joey
    // 2026-10-16). Opening this tab turns the visitor's colours on (onEnter below).
    const look = el('section.look');
    const fc = stage.filamentsInBuild();
    const name = lookName(p);
    const canSave = p.on && Object.keys(p.colors).length > 0;
    look.appendChild(el('div.lookhead', {}, [
      el('h3.h2', { text: 'Look' }),
      el('div.lacts', {}, [
        el('button.key.sm.iconbtn.save', { title: 'Save this look as one of your own, to reuse on another build', 'aria-label': 'Save this look', 'aria-expanded': String(!!st.saving), disabled: !canSave, onclick: () => { st.saving = !st.saving; renderPanel(); } }, [icon('bookmark-simple', { size: 16 })]),
        el('button.key.sm.iconbtn.more', { text: '⋯', title: 'Download or upload a color file', 'aria-label': 'More', 'aria-expanded': String(st.more), onclick: () => { st.more = !st.more; renderPanel(); panel.querySelector('.iconbtn.more')?.focus({ preventScroll: true }); } }),
      ]),
    ]));
    look.appendChild(el('div.lrow2', {}, [
      attachHint(el('button.key.sm.browse.lookpick', { title: 'Browse looks: every look drawn on this build; rest on one to try it on the model', 'aria-label': `Look: ${name}. Browse looks`, onclick: () => openGallery('featured') }, [icon('image', { size: 16 }), el('b.lname', { text: name, title: name }), icon('caret-down', { size: 14 })]), HINTS.browse, panel),
      attachHint(el('button.key.sm.surprise', { title: 'Three color combinations made for this build under your rules; rest on one to try it on the model', onclick: openSurprise }, [icon('sparkle', { size: 14 }), 'Surprise me']), HINTS.surprise, panel),
    ]));
    if (st.saving) {
      const input = el('input', { type: 'text', placeholder: 'Name this look', maxlength: '40', 'aria-label': 'Look name' });
      // a saved look keeps the per-unit colours too (decision D5); Download and Share stay colours only, for the Studio
      const save = () => { const name2 = input.value.trim(); if (!name2) return; const l = readSchemes().filter((s) => s.name !== name2); const q = pal(); l.unshift({ name: name2, colors: structuredClone(q.colors), over: structuredClone(q.over || {}), t: Date.now() }); writeSchemes(l.slice(0, 20)); st.saving = false; lastLook = name2; say(`Saved “${name2}”.`); renderAll(); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { st.saving = false; renderPanel(); } });
      look.appendChild(el('div.saverow', {}, [input, el('button.key.sm.strong', { text: 'Save', onclick: save }), el('button.key.sm', { text: 'Cancel', onclick: () => { st.saving = false; renderPanel(); } })]));
      setTimeout(() => input.focus(), 0);
    }
    if (st.more) {
      look.appendChild(el('div.row4.morerow', {}, [
        el('button.key.sm', { title: 'The current colors as a file', disabled: !canSave, onclick: downloadScheme }, [icon('download-simple', { size: 14 }), 'Download']),
        el('button.key.sm', { title: 'A color file from this app or the Build Studio', onclick: uploadScheme }, [icon('upload-simple', { size: 14 }), 'Upload']),
      ]));
    }
    panel.appendChild(look);

    /* ONE LIST: the filaments in use, each with the parts that print in it. A part is grouped by the filament it WEARS:
       its own pick, or the pick it follows (a zone its body, a cabinet hinge or latch the QuickLocks: keysInBuild
       `follows`), so a group is what one spool prints. A part with no filament (an instruction colour) keeps its own
       swatch under "No filament picked"; bought hardware comes last. Every part row is the row it always was: one click
       opens that part's filament list. */
    const list = el('section.onelist');
    const ownUnits = Object.values(p.over || {}).filter((o) => o && Object.keys(o).length).length;   // units wearing a colour of their own
    list.appendChild(el('div.lookhead', {}, [
      el('h3.h2', { text: p.on && fc.count ? `Filaments · ${fc.count} in use` : 'Filaments' }),
      p.on && fc.count >= 3 ? attachHint(el('button.key.sm.fewer.simplify', { text: 'Use fewer…', title: 'Print this look in fewer filaments: see what would change first', onclick: openSimplify }), HINTS.simplify, panel) : null,
    ].filter(Boolean)));
    list.appendChild(el('p.note.catline', {}, [CATALOG_LINE, ownUnits ? el('span.sg.own', { text: ` ${cap(n(ownUnits, 'unit'))} with ${ownUnits === 1 ? 'its' : 'their'} own colors.` }) : null].filter(Boolean)));
    const SI = stage.stripInfo ? stage.stripInfo() : null;
    const groups = new Map(), bare = [], bought = [];
    for (const k of stage.keysInBuild()) {
      if (k.slot) continue;   // strip colours 2..n: the Chevron strips row below the Face row stands for them
      const w = worn(k.key);
      const lead = w ? null : p.on && k.zone && !k.ownColor ? k.key.split(':')[0] : p.on && k.follows && !k.zone ? k.follows : null;   // the part whose filament this one follows
      const f = w || (lead ? worn(lead) : null);
      const tag = k.locked ? 'Bought' : w ? '' : f && k.zone ? 'follows Body' : f ? `follows ${keyLabel(k.follows)}` : p.on && k.zone && !k.ownColor ? 'follows Body' : p.on && k.follows && !k.zone ? `follows ${keyLabel(k.follows)}` : 'Instruction color';
      const row = el('button.crow.key' + (st.key === k.key ? '.on' : ''), { disabled: k.locked, title: k.locked ? 'Purchased hardware, not printed · no filament to pick' : `Pick a filament for ${keyLabel(k.key).toLowerCase()}`, onclick: () => openPicker(k.key) }, [
        el('span.sw' + finishClass(f && f.name), { style: swatchStyle(f && f.name, stage.activeHex(k.key)) }),
        el('span.lbl', {}, [el('b', { text: keyLabel(k.key) }), el('span.cnt', { text: ` ×${k.count}` })]),
        el('span.fil', {}, [tag, k.own ? el('span.own', { text: `${k.own} own`, title: `${n(k.own, 'unit')} with ${k.own === 1 ? 'its' : 'their'} own color for this region` }) : null].filter((x) => x !== '' && x != null)),
      ]);
      const rows = [row];
      // the Chevron strips (2026-11-23): one row under the faceplate face, for the strip colours as a set
      if (k.key === STRIP_KEY && SI && SI.parts) rows.push(stripsRow(SI));
      if (k.locked) bought.push(...rows);
      else if (f) { const id = `${f.name}|${String(f.hex).toLowerCase()}`; if (!groups.has(id)) groups.set(id, { f, rows: [] }); groups.get(id).rows.push(...rows); }
      else bare.push(...rows);
    }
    const group = (cls, headKids, rows) => el('div.fgroup' + cls, {}, [el('div.fhead', {}, headKids), el('div.fparts.crows', {}, rows)]);
    for (const { f, rows } of groups.values()) list.appendChild(group('', [
      el('i.sw' + finishClass(f), { style: swatchStyle(f, f.hex), 'aria-hidden': 'true' }),
      el('span.fname', { text: f.name, title: f.name }),
      el('button.key.sm.swapall', { text: 'Change everywhere', title: `Replace ${f.name} in every part that prints in it · one undo step`, 'aria-label': `Change ${f.name} everywhere`, onclick: () => openSwap(f.hex, f.name) }),
    ], rows));
    if (bare.length) list.appendChild(group('.bare', [el('span.fname', { text: p.on ? 'No filament picked' : 'Instruction colors' })], bare));
    if (bought.length) list.appendChild(group('.bought', [el('span.fname', { text: 'Bought, not printed' })], bought));
    panel.appendChild(list);

    /* THE PLATE FINISH AND THE ROOM'S COLOURS, FOLDED (2026-12-07): one row, closed until asked for; in the neutral stage
       it is the plate finish alone and says which one is on. Open, it is the two sections as they were. */
    const buildF = store.state.buildPlate || 'powder';
    const owns = Object.entries(store.state.plateParts || {}).filter(([, f]) => PLATE_FINISHES.includes(f));
    panel.appendChild(el('button.key.foldrow' + (roomOn ? '.room' : ''), { 'aria-expanded': String(!!st.fold), title: roomOn ? 'The build plate finish, and the room’s wall and desk' : 'How the faces printed on the build plate look', onclick: () => { st.fold = !st.fold; renderPanel(); if (phone) phone.refresh?.(); panel.querySelector('.foldrow')?.focus({ preventScroll: true }); } }, [
      el('span.chev', { text: st.fold ? '▾' : '▸', 'aria-hidden': 'true' }),
      el('span.ftitle', { text: roomOn ? 'Plate finish and room colors' : 'Build plate finish' }),
      roomOn ? null : el('span.state', { text: PLATE_LABELS[buildF] + (owns.length ? ` · ${owns.length} with its own` : '') }),
    ].filter(Boolean)));
    if (!st.fold) return;
    // the plate
    const plate = el('section.plate');
    plate.appendChild(el('h3.h2', { text: 'Build plate finish' }));
    plate.appendChild(el('div.track.seg3', { role: 'group', 'aria-label': 'Build plate finish' }, PLATE_FINISHES.map((k) => el('button.seg.sm' + (buildF === k ? '.on' : ''), { text: PLATE_LABELS[k], onclick: async () => { stage.endPreview?.(); store.flush(); await stage.setBuildPlate(k); store.load(stage.build, 'adopt'); store.flush(); renderAll(); } }))));   // its own undo step; app.js hands an undone plate back to the stage
    // the parts with a finish of their own (2026-10-26), each with its way back to the build's
    if (owns.length) plate.appendChild(el('ul.plateown', { 'aria-label': 'Parts with their own finish' }, owns.map(([t, f]) => el('li', {}, [
      el('span', {}, [el('b', { text: cap(typePlural(t)) }), ` · ${PLATE_LABELS[f]}`]),
      el('button.link', { text: 'Use the build’s', title: `Every ${typePlural(t).replace(/s$/, '')} back to the build’s finish, ${PLATE_LABELS[buildF]}`, onclick: () => setOwnPlate(t, null) }),
    ]))));
    plate.appendChild(el('p.note', { text: 'Only changes how the bed faces render · bills nothing. A part can print on its own finish: pick it, then Printed on. Screen colors are approximate; the Day Grid gives the truest read.' }));
    panel.appendChild(plate);
    /* the room's wall and desk, only while the room shows (Joey 2026-10-25: "would it be possible for the user to maybe
       adjust the wall and maybe desk color ... to get a better idea of how the colors look together"): the scene's own
       control (done.js roomColoursPanel), remembered in this browser, the final scene's too */
    if (roomOn) {
      const rs = el('section.roomcols');
      rs.appendChild(el('h3.h2', { text: 'The room' }));
      rs.appendChild(room.handle.roomColoursPanel());
      panel.appendChild(rs);
    }
  }
  /* A part type's own build plate finish (Joey, 2026-10-26: "everything except the faceplate powder-coated, and the
     faceplate holographic"). One undo step, like the build's plate; app.js hands an undone map back to the stage. */
  async function setOwnPlate(type, finish) { stage.endPreview?.(); store.flush(); await stage.setPartPlate(type, finish); store.load(stage.build, 'adopt'); store.flush(); renderAll(); }
  /* the picker's "Printed on" row: the finish this region's part prints on, for every unit of the type (the sheet a part
     printed on, not a colour region: a faceplate's Body and Face share it). Only for a part with a known bed face. */
  function plateRow(key) {
    const type = String(key).split(':')[0];
    if (!stage.hasBedFace?.(key)) return null;
    const own = stage.ownPlateOf(type), wears = stage.plateFinishFor(key), buildF = store.state.buildPlate || 'powder';
    const every = typePlural(key);
    return el('div.platerow', {}, [
      el('div.prh', {}, [el('b', { text: 'Printed on' }), el('span', { text: own ? `own finish · all ${every}` : `the build’s · all ${every}` })]),
      el('div.track.seg3', { role: 'group', 'aria-label': `Build plate finish for all ${every}` }, PLATE_FINISHES.map((f) => el('button.seg.sm' + (wears === f ? '.on' : ''), {
        text: PLATE_LABELS[f], 'aria-pressed': String(wears === f),
        title: f === wears ? (own ? `All ${every} print on ${PLATE_LABELS[f]}, their own finish` : `All ${every} follow the build’s ${PLATE_LABELS[f]} · click to keep it whatever the build’s finish`) : `All ${every} on ${PLATE_LABELS[f]}; the rest of the build stays on ${PLATE_LABELS[buildF]}`,
        onclick: () => { if (own && f === own) return; setOwnPlate(type, f); },   // the inherited finish, clicked, PINS it (Sol 01a178a5): it then stays when the build's changes
      }))),
      own ? el('button.link.plateback', { text: `Use the build’s finish (${PLATE_LABELS[buildF]})`, onclick: () => setOwnPlate(type, null) }) : null,
    ].filter(Boolean));
  }
  function downloadScheme() {
    const p = pal(); const data = { gen2Colors: 1, colors: p.colors, user: p.user };
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: 'modulith-colors.json' }); document.body.appendChild(a); a.click(); a.remove();
  }
  function uploadScheme() {
    const input = el('input', { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', async () => {
      const f = input.files[0]; if (!f) return;
      try {
        const raw = JSON.parse(await f.text());
        const colors = raw.colors || raw;   // this app's file, or the Studio's palette export
        const clean = {};
        for (const [k, v] of Object.entries(colors)) if (v && typeof v === 'object' && /^#[0-9a-f]{6}$/i.test(v.hex || '')) clean[k] = { name: String(v.name || v.hex), hex: v.hex, ...(typeof v.url === 'string' ? { url: v.url } : {}), ...(v.custom ? { custom: v.custom } : {}) };   // no link is no link: until 2026-12-08 a link-less entry was given Polymaker's page; the stage's cleaner checks the rest (setPalette)
        if (!Object.keys(clean).length) { say('That file holds no colours this app understands.'); return; }
        lastLook = f.name.replace(/\.json$/i, '');
        commitColors('scheme', () => stage.setPalette({ colors: clean, on: true }));
        say(`Applied ${n(Object.keys(clean).length, 'colour')} from ${f.name}.`);
      } catch { say('That file is not a colour scheme.'); }
    });
    input.click();
  }
  /* the look's own Share is gone (2026-12-07): the top bar's Share copies the address, which names this tab (?ws=colors) and carries
     the build's look, per-unit colours included (the record's `look`, SHARE-LOOK.md). A #scheme= link still opens (app.js). */

  /* ---------------- the gallery: Browse looks, and a look's details ---------------- */
  const gallery = el('aside.glass', { id: 'ws-gallery', role: 'dialog', 'aria-label': 'Looks', hidden: true });
  root.appendChild(gallery);
  // the gallery and the tray never show together (Astra: contextual panels do not pile up over the model); the tray's looks keep
  function openGallery(tab) { st.gallery = tab || 'featured'; st.detail = null; st.tray = false; st.flip = null; st.surprise = false; st.sshow = null; st.simp = false; stage.endPreview?.(); renderAll(); if (phone) phone.open(gallery); else gallery.querySelector('.gq')?.focus(); }
  function closeGallery() { st.gallery = false; st.detail = null; stage.endPreview?.(); renderAll(); if (phone) { phone.collapse(gallery); phone.open(panel); } }   // the phone comes back to the Colors sheet

  /* ---------------- the compare tray (step 4): two or three finalists, flipped on a still model ---------------- */
  const tray = el('div.glass', { id: 'ws-tray', role: 'dialog', 'aria-label': 'Compare looks', hidden: true });
  root.appendChild(tray);
  const inTray = (l) => trayLooks.some((t) => t.id === l.id);
  function addToTray(l) {
    if (inTray(l)) return false;
    if (trayLooks.length >= TRAY_MAX) { say(`Compare holds ${TRAY_MAX} looks. Remove one first.`); return false; }
    trayLooks.push({ id: l.id, kind: l.kind, name: l.name, colors: l.colors, over: l.over || {} });
    say(`“${l.name}” added to Compare · ${trayLooks.length} of ${TRAY_MAX}.`);
    return true;
  }
  function removeFromTray(id) {
    const i = trayLooks.findIndex((t) => t.id === id); if (i < 0) return;
    trayLooks.splice(i, 1);
    if (st.flip === i) { st.flip = null; stage.endPreview?.(); } else if (st.flip != null && st.flip > i) st.flip--;
  }
  function openTray() { st.gallery = false; st.detail = null; st.surprise = false; st.sshow = null; st.simp = false; st.tray = true; st.flip = null; stage.endPreview?.(); renderAll(); if (phone) phone.open(tray); }
  function closeTray() { st.tray = false; st.flip = null; stage.endPreview?.(); renderAll(); if (phone) { phone.collapse(tray); phone.open(panel); } }   // the phone comes back to the Colors sheet
  /* a flip SHOWS a finalist (previewPalette: never saved, never in the history) and touches nothing else: no renderAll, so
     the safe area is never set and the camera stays where the visitor left it (the plan: "the camera held still") */
  function flipTo(i) {
    if (i == null || i === st.flip) { st.flip = null; stage.endPreview?.(); }
    else { st.flip = i; stage.previewPalette(asLook(trayLooks[i])); }
    renderTray(); if (phone) phone.refresh();
  }
  /* Apply from the tray: through the gallery look it came from when that still exists (a preset's apply sends its event, a
     saved look's its layer), else as a scheme of its own colours; one undo step either way (commitColors flushes around it) */
  function applyFromTray(t) {
    const l = looksList().find((x) => x.id === t.id) || { ...t, apply: () => commitColors('scheme', () => stage.setPalette({ colors: t.colors, over: t.over, on: true })) };
    st.flip = null; applyLook(l); renderAll();
  }
  function renderTray() {
    if (!st.tray) { tray.hidden = true; return; }
    tray.hidden = false; tray.replaceChildren();
    const p = pal();
    const flipped = st.flip != null ? trayLooks[st.flip] : null;
    const row = el('div.trow', { role: 'list' });
    trayLooks.forEach((t, i) => {
      const shown = st.flip === i, worn = p.on && wears(p, t);
      const cv = el('canvas.render', { width: CARD.w, height: CARD.h, 'aria-hidden': 'true' });
      cards.want(cv, asLook(t), CARD.w, CARD.h);
      row.appendChild(el('div.tcard' + (shown ? '.on' : ''), { role: 'listitem' }, [
        el('button.pick', { title: shown ? 'Put the chosen look back' : `Show “${t.name}” on the model`, 'aria-pressed': String(shown), onclick: () => flipTo(i) }, [
          cv,
          el('div.lrow', {}, [el('span.lname', { text: t.name }), worn ? el('span.badge.active', { text: 'ACTIVE' }) : shown ? el('span.badge.shown', { text: 'SHOWN' }) : null]),
        ]),
        el('button.x', { title: 'Remove from Compare', 'aria-label': `Remove ${t.name} from Compare`, onclick: () => { removeFromTray(t.id); renderTray(); if (phone) phone.refresh(); } }, [icon('x', { size: 14 })]),
      ]));
    });
    tray.append(
      el('div.ihead', {}, [el('b', { text: `Compare · ${trayLooks.length} of ${TRAY_MAX}` }), el('span.sub', { text: 'Click a look to see it on the model. The view stays put.' }), el('button.x', { 'aria-label': 'Close Compare', title: 'Close', onclick: closeTray }, [icon('x', { size: 16 })])]),
      trayLooks.length ? row : el('p.note', { text: 'No looks here yet. Browse looks and press + on two or three.' }),
      el('div.tacts', {}, [
        el('button.key.sm.current' + (st.flip == null ? '.on' : ''), { text: 'Current', title: 'The chosen look, as the model wears it', 'aria-pressed': String(st.flip == null), onclick: () => flipTo(null) }),
        el('button.key.sm.strong.apply', { text: flipped ? `Apply “${flipped.name}”` : 'Apply the shown look', disabled: !flipped || (p.on && wears(p, flipped)), title: 'Dress the whole build in the shown look · one undo step', onclick: () => { if (flipped) applyFromTray(flipped); } }),
        el('button.key.sm.browse', { text: 'Browse looks', title: 'Back to the gallery; the tray keeps its looks', onclick: () => openGallery('featured') }),
        p.on && trayLooks.length < TRAY_MAX ? el('button.key.sm.addcur', { text: 'Add current look', title: 'Keep the look the model wears now as a finalist', disabled: trayLooks.some((t) => wears(p, t)), onclick: () => { if (addToTray({ id: 'current:' + Date.now(), kind: 'current', name: lookName(p), colors: p.colors, over: p.over })) renderTray(); } }) : null,
      ]),
    );
  }
  /* a hovered or focused card shows its look on the model; leaving it puts the chosen look back, unless details are open
     (the details keep their look shown while they are up) */
  const show = (look) => { if (!st.detail) stage.previewPalette(asLook(look)); };
  const unshow = () => { if (!st.detail) stage.endPreview?.(); };
  /* the filament rows of a look as THIS build would wear it: a swatch, the name, the parts, a plain "Buy ↗" (rel=sponsored on a
     paid host; the disclosure is the one line under the rows, `disclosure` below) */
  function filamentRows(fc) {
    return [
      ...fc.filaments.map((f) => el('div.frow.well', {}, [el('span.sw' + finishClass(f.name), { style: swatchStyle(f.name, f.hex) }), el('div.col', {}, [el('b', { text: f.name }), el('span.meta', { text: f.keys.map(keyLabel).join(' · ') })]), f.url ? el('a.link', { href: f.url, target: '_blank', rel: isPaid(f.url) ? 'noopener sponsored' : 'noopener', text: 'Buy ↗', onclick: buyFilament(stage, f) }) : null])),
      // printed, but with no filament chosen: a region left on its instruction colour, a label stripe (the label's own colour)
      ...fc.unpicked.map((u) => el('div.frow.well.bare', {}, [el('span.sw', { style: `background:${u.hex}` }), el('div.col', {}, [el('b', { text: u.stripe ? 'Label stripe' : keyLabel(u.key) }), el('span.meta', { text: u.stripe ? `Printed in the label’s own colour, ${u.hex}` : 'No filament picked yet' })])])),
    ];
  }
  /* the one line under the rows: Amazon's sentence, the Polymaker sentence, both, or nothing (disclosureFor, the wording at the top) */
  const disclosure = (fc) => el('span.disc', { text: disclosureFor(fc.filaments.map((f) => f.url)) });
  function renderGallery() {
    document.documentElement.classList.toggle('ws-gallery', (!!st.gallery || st.surprise) && !phone);   // the view tools step aside (app.css); Surprise me takes the gallery's spot
    if (!st.gallery) { gallery.hidden = true; return; }
    gallery.hidden = false;
    gallery.replaceChildren();
    if (st.detail) { renderDetail(); return; }
    const p = pal();
    const all = looksList().map((l) => ({ ...l, count: stage.filamentsInBuild(asLook(l)).count }));
    const tab = st.gallery;
    const grid = el('div.lgrid', { role: 'list' });
    // the grid alone follows the search box, so the box is never rebuilt under the caret (Sol 01a14f91: a rebuilt, refocused
    // input put the caret at the end after every character)
    const fillGrid = () => {
      const q = st.gq.trim().toLowerCase();
      const shown = all.filter((l) => (tab === 'featured' ? l.kind === 'preset' : tab === 'mine' ? l.kind !== 'preset' : true))
        .filter((l) => !st.fmax || l.count <= st.fmax)
        .filter((l) => !q || l.name.toLowerCase().includes(q) || Object.values(l.colors).some((f) => f && f.name && f.name.toLowerCase().includes(q)));
      grid.replaceChildren();
      for (const l of shown) {
        const on = p.on && wears(p, l);
        const cv = el('canvas.render', { width: CARD.w, height: CARD.h, 'aria-hidden': 'true' });
        cards.want(cv, asLook(l), CARD.w, CARD.h);
        const held = inTray(l);
        grid.appendChild(el('div.lwrap', { role: 'listitem' }, [
          el('button.lcard.key' + (on ? '.on' : ''), { title: `${l.name} · ${n(l.count, 'filament')} on this build`, 'aria-label': `${l.name}, ${n(l.count, 'filament')}${on ? ', the current look' : ''}`,
            onpointerenter: () => show(l), onpointerleave: unshow, onfocus: () => show(l), onblur: unshow,
            onclick: () => { st.detail = l; stage.previewPalette(asLook(l)); renderGallery(); gallery.querySelector('.back')?.focus(); } }, [
            cv,
            el('div.lrow', {}, [el('span.lname', { text: l.name }), on ? el('span.badge.active', { text: 'ACTIVE' }) : el('span.lcount', { text: String(l.count), title: n(l.count, 'filament') })]),
          ]),
          // the tray's corner button (step 4): a finalist in, or out again; the head's Compare count follows
          el('button.cmp' + (held ? '.on' : ''), { title: held ? 'Remove from Compare' : 'Add to Compare', 'aria-label': `${held ? 'Remove' : 'Add'} ${l.name} ${held ? 'from' : 'to'} Compare`, 'aria-pressed': String(held), onclick: () => { if (held) removeFromTray(l.id); else if (!addToTray(l)) return; fillGrid(); syncCmp(); } }, [icon(held ? 'check' : 'plus', { size: 14 })]),
        ]));
      }
      if (!shown.length) grid.appendChild(el('p.note', { text: tab === 'mine' && !all.some((l) => l.kind !== 'preset') ? 'No looks of your own yet. Pick a few colours, then Save on the Colors panel.' : 'No look matches.' }));
    };
    const cmpBtn = el('button.key.sm.cmp-open', { title: 'Compare the finalists on the model, one at a time', onclick: openTray });
    const syncCmp = () => { cmpBtn.textContent = trayLooks.length ? `Compare (${trayLooks.length})` : 'Compare'; cmpBtn.disabled = !trayLooks.length; };
    syncCmp();
    gallery.append(
      el('div.head', {}, [el('h2', { text: 'Looks' }), el('span.sub', { text: 'Every look is shown on this build.' }), cmpBtn, el('button.x', { title: 'Close', 'aria-label': 'Close the looks', onclick: closeGallery }, [icon('x', { size: 16 })])]),
      el('div.track.seg3.gtabs', { role: 'tablist', 'aria-label': 'Which looks' }, [['featured', 'Featured'], ['mine', 'My looks'], ['all', 'All looks']].map(([id, label]) => el('button.seg' + (tab === id ? '.on' : ''), { role: 'tab', 'aria-selected': String(tab === id), text: label, onclick: () => { st.gallery = id; renderGallery(); } }))),
      el('div.gfilter', {}, [
        el('input.gq.search', { type: 'search', placeholder: 'Search looks', value: st.gq, 'aria-label': 'Search looks', oninput: (e) => { st.gq = e.target.value; fillGrid(); } }),
        el('div.track.seg4.fmax', { role: 'group', 'aria-label': 'Filaments at most' }, [[0, 'Any'], [2, '≤ 2'], [3, '≤ 3'], [4, '≤ 4']].map(([v, label]) => el('button.seg.sm' + (st.fmax === v ? '.on' : ''), { text: label, title: v ? `Looks this build prints in ${v} filaments or fewer` : 'Every look', onclick: () => { st.fmax = v; renderGallery(); } }))),
      ]),
      grid,
    );
    fillGrid();
  }
  function renderDetail() {
    const l = st.detail; const look = asLook(l);
    const fc = stage.filamentsInBuild(look);
    const p = pal(); const on = p.on && wears(p, l);
    const hero = el('canvas.render', { width: HERO.w, height: HERO.h, 'aria-label': `This build in ${l.name}` });
    cards.want(hero, look, HERO.w, HERO.h);
    const translucent = fc.filaments.filter((f) => TRANSLUCENT.has(f.name)).map((f) => short(f.name));
    gallery.append(...[
      el('div.head', {}, [
        // a candidate's details (step 5b) go back to Find your next look, not to the gallery grid
        el('button.back.key.sm', { title: l.kind === 'surprise' ? 'Back to Find your next look' : 'Back to the looks', onclick: () => { if (l.kind === 'surprise') { st.detail = null; st.gallery = false; openSurprise(); return; } st.detail = null; stage.endPreview?.(); renderGallery(); } }, [l.kind === 'surprise' ? '← Find your next look' : '← Looks']),
        el('h2', { text: l.name }),
        el('button.x', { title: 'Close', 'aria-label': 'Close the looks', onclick: closeGallery }, [icon('x', { size: 16 })]),
      ]),
      el('div.lookcard.well.big', {}, [hero, el('div.lrow', {}, [el('span.lcount.badge', { text: n(fc.count, 'filament') + ' on this build' }), on ? el('span.badge.active', { text: 'ACTIVE' }) : null])]),
      el('div.dacts', {}, [
        el('button.key.sm.strong.apply', { text: on ? 'Applied' : 'Apply this look', disabled: on, title: 'Dress the whole build in this look · one undo step', onclick: () => { st.detail = null; st.gallery = false; applyLook(l); renderAll(); if (phone) { phone.collapse(gallery); phone.open(panel); } } }),   // the phone comes back to the Colors sheet (Terra 01a14f96)
        el('button.key.sm.cmp' + (inTray(l) ? '.on' : ''), { title: inTray(l) ? 'In Compare already' : 'Keep this look as a finalist to flip against the others', disabled: inTray(l), onclick: () => { if (addToTray(l)) renderGallery(); } }, [icon(inTray(l) ? 'check' : 'plus', { size: 14 }), inTray(l) ? 'In Compare' : 'Add to Compare']),
        l.del ? el('button.key.sm.del', { text: 'Delete', title: 'Forget this saved look (the colours on the model stay)', onclick: () => { l.del(); removeFromTray(l.id); st.detail = null; stage.endPreview?.(); say(`Deleted “${l.name}”.`); renderAll(); } }) : null,
      ]),
      el('h3.h2', { text: 'Shop this look' }),
      el('div.frows', {}, filamentRows(fc)),
      disclosure(fc),
      el('p.note', { text: 'Colours on screen are approximate, and the look card is drawn without shadows; the Day Grid plate shows them truest.' }),
      el('p.note', { text: 'Looks only: whether a filament suits a part (strength, heat, flex) is a separate question.' }),
      translucent.length ? el('p.note', { text: `${translucent.join(', ')} ${translucent.length === 1 ? 'is' : 'are'} translucent; the card shows ${translucent.length === 1 ? 'it' : 'them'} solid.` }) : null,
    ].filter(Boolean));   // append(null) writes the word "null": every look without a translucent filament showed it under this footer (Joey saw it live, 2026-10-24)
  }

  /* ---------------- Surprise me (step 5): three looks under the visitor's constraints ---------------- */
  const sur = el('aside.glass', { id: 'ws-surprise', role: 'dialog', 'aria-label': 'Surprise me', hidden: true });
  const ownedSparkle = sparkleOnScroll(sur);
  root.appendChild(sur);
  const owned = () => readOwned(storage(), LABELS);
  // the panel takes the gallery's spot and closes it and the tray (contextual panels do not pile up over the model)
  function openSurprise() { st.gallery = false; st.detail = null; st.tray = false; st.flip = null; st.simp = false; st.surprise = true; st.owning = false; st.sshow = null; stage.endPreview?.(); if (!sp.cands.length || !ownedHolds()) roll(); renderAll(); if (phone) phone.open(sur); }
  function closeSurprise() { if (st.owning) leaveOwned(); st.surprise = false; st.owning = false; st.sshow = null; stage.endPreview?.(); renderAll(); if (phone) { phone.collapse(sur); phone.open(panel); } }   // the phone comes back to the Colors sheet
  /* "only filaments I own" against the candidates and the list as they stand: false when the list has shrunk under them (a
     filament unticked, the list cleared), so the candidates are rolled again rather than kept to be Kept (Sol 01a150df) */
  function ownedHolds() {
    if (!sp.ownedOnly) return true;
    const have = new Set(owned()); if (have.size < 2) return false;
    const held = new Set(Object.values(sp.locks).map((f) => f.name));
    return sp.cands.every((c) => Object.entries(c.colors).every(([k, f]) => k === 'Magnet' || k === 'Screw' || have.has(f.name) || held.has(f.name)));
  }
  /* every way out of the owned editor (its Back, Escape, the close button) goes through here: the switch drops when the list
     is under two, and the candidates are rolled again when the list changed under the switch */
  function leaveOwned() { st.owning = false; if (sp.ownedOnly && owned().length < 2) sp.ownedOnly = false; if (sp.ownedOnly && owned().join('|') !== st.ownedWas) roll(); }
  function enterOwned() { st.owning = true; st.ownedWas = owned().join('|'); renderSurprise(); if (phone) phone.refresh(); }
  /* a roll: the three interpretations of the style for the settings, a new seed each time; "More like this" keeps a
     candidate's accent colour and interpretation on other shells. A roll never touches the safe area (no renderAll), so the
     camera stays (the plan: a look is judged on a still model) */
  function roll(like = null) {
    sp.like = like; sp.seed = (Math.random() * 2 ** 32) >>> 0;
    const r = surprise({ style: sp.style, cap: sp.cap, owned: sp.ownedOnly ? owned() : null, locks: sp.locks, like, seed: sp.seed });
    sp.cands = r.looks.map((l, i) => ({ id: `surprise:${sp.seed}:${i}`, kind: 'surprise', name: l.name, colors: l.colors, over: {}, roles: l.roles, accent: l.accent, slot: l.slot, share: l.share }));
    sp.short = r.short;
    st.sshow = null; stage.endPreview?.();
  }
  const reroll = (like = null) => { roll(like); renderSurprise(); if (phone) phone.refresh(); };
  /* a candidate SHOWN on the model (previewPalette, as a tray flip): hovering shows one while none is pinned; a click pins it */
  function showCand(i) {
    if (i == null || i === st.sshow) { st.sshow = null; stage.endPreview?.(); }
    else { st.sshow = i; stage.previewPalette(asLook(sp.cands[i])); }
    renderSurprise(); if (phone) phone.refresh();
  }
  /* Use this look: the look on the build as a scheme of its own (one undo step; commitColors flushes around it); the panel
     stays and the card reads ACTIVE, so the next one can be compared against it */
  const keepLook = (c) => commitColors('scheme', () => stage.setPalette({ colors: c.colors, over: {}, on: true }));
  function keep(c) { st.sshow = null; applyLook({ name: c.name, apply: () => keepLook(c) }); renderAll(); }
  /* Details: the gallery's look details for a candidate (the filament list with buy links, the notes); its Back comes back here */
  function candDetail(c) { st.detail = { id: c.id, kind: 'surprise', name: c.name, colors: c.colors, over: {}, apply: () => keepLook(c) }; st.gallery = 'featured'; st.surprise = false; st.sshow = null; stage.previewPalette(asLook(c)); renderAll(); if (phone) { phone.collapse(sur); phone.open(gallery); } gallery.querySelector('.back')?.focus(); }
  function renderSurprise() {
    if (!st.surprise) { sur.hidden = true; return; }
    sur.hidden = false; sur.replaceChildren();
    if (st.owning) { renderOwned(); return; }
    const p = pal(); const list = owned();
    const have = new Set(stage.keysInBuild().filter((k) => !k.locked).map((k) => k.key));
    sur.append(
      el('div.head', {}, [el('h2', { text: 'Find your next look' }), el('span.sub', { text: 'Three colour combinations, made for your build.' }), el('button.x', { title: 'Close', 'aria-label': 'Close Find your next look', onclick: closeSurprise }, [icon('x', { size: 16 })])]),
      // the styles as tiles (Astra: "a small palette tile with three swatches, so users can understand the choice without reading")
      el('div.srow.stylerow', {}, [el('span.lbl', { text: 'Style' }), el('div.styles', { role: 'radiogroup', 'aria-label': 'Style' }, STYLES.map((s) => el('button.stile' + (sp.style === s.id ? '.on' : ''), { role: 'radio', 'aria-checked': String(sp.style === s.id), title: s.hint, onclick: () => { if (sp.style !== s.id) { sp.style = s.id; reroll(); } } }, [el('span.sw3', {}, s.swatches.map((h) => el('i', { style: `background:${h}` }))), el('span.sname', { text: s.name })])))]),
      // the cap is the visitor's: the planner cannot know a printer's colour count (the plan)
      el('div.srow', {}, [el('span.lbl', { text: 'Use up to' }), el('div.track.seg3.cap', { role: 'group', 'aria-label': 'Filaments at most' }, CAPS.map((c) => el('button.seg.sm' + (sp.cap === c ? '.on' : ''), { text: `${c} filaments`, title: `At most ${c} filaments, printed · you know your printer's colours`, 'aria-pressed': String(sp.cap === c), onclick: () => { if (sp.cap !== c) { sp.cap = c; reroll(); } } })))]),
      el('div.srow.ownedrow', {}, [
        el('label.chk', { title: list.length < 2 ? 'Tick two or more filaments you own first' : 'Only the filaments on your list' }, [
          el('input.ownedonly', { type: 'checkbox', checked: sp.ownedOnly && list.length >= 2 ? true : null, disabled: list.length < 2, onchange: (e) => { sp.ownedOnly = e.target.checked; reroll(); } }),
          el('span', { text: 'Only filaments I own' }), el('span.cnt', { text: ` (${list.length})` }),
        ]),
        el('button.key.sm.edit', { title: 'Tick the filaments you have', onclick: enterOwned }, [icon('pencil-simple', { size: 14 }), 'Edit']),
      ]),
      // the feet's TPU is every look's, outside the cap and the owned list (surprise.js ROLE_KEYS.feet): a card's count, the
      // one count (D2), is every spool this build prints in, so it can read one above the cap (Joey, 2026-10-21)
      ...(have.has('Foot') ? [el('p.note.feetcap', { text: 'The feet print in TPU95 Black in every look, on top of the cap and the filaments you own.' })] : []),
      // locks: the regions that drive a look and that this build has, each holding the filament it wears now
      el('div.locks', {}, [el('span.lbl', { text: 'Keep these colours', title: 'Hold a region at the filament it wears now; every look keeps it' }), el('div.chips', {}, LOCKS.filter(([key]) => have.has(key)).map(([key, role, label]) => {
        const held = sp.locks[role]; const cur = worn(key) || (key.includes(':') ? worn(key.split(':')[0]) : null); const f = held || cur;
        return el('button.lchip' + (held ? '.on' : ''), { disabled: !held && !cur, 'aria-pressed': String(!!held), title: held ? `${label} stays ${short(held.name)} · click to free it` : cur ? `Keep the ${label.toLowerCase()} ${short(cur.name)} in every look` : `Pick a filament for the ${label.toLowerCase()} first`, onclick: () => { if (held) delete sp.locks[role]; else sp.locks[role] = { name: cur.name, hex: cur.hex, url: cur.url }; reroll(); } }, [icon('lock-simple', { size: 12 }), f ? el('i', { style: `background:${f.hex}` }) : null, label]);
      }))]),
    );
    const cands = el('div.cands', { role: 'list' });
    sp.cands.forEach((c, i) => {
      const on = p.on && wears(p, c); const shown = st.sshow === i;
      const cv = el('canvas.render', { width: CARD.w, height: CARD.h, 'aria-hidden': 'true' });
      cards.want(cv, asLook(c), CARD.w, CARD.h);
      const count = stage.filamentsInBuild(asLook(c)).count;   // the one count (D2): what THIS build prints in under the look
      cands.appendChild(el('div.cand' + (shown ? '.on' : ''), { role: 'listitem' }, [
        el('button.pick', { title: shown ? 'Put the chosen look back' : `Show “${c.name}” on the model`, 'aria-pressed': String(shown),
          onpointerenter: () => { if (st.sshow == null) stage.previewPalette(asLook(c)); }, onpointerleave: () => { if (st.sshow == null) stage.endPreview?.(); }, onclick: () => showCand(i) }, [
          cv,
          el('span.lname', { text: c.name, title: c.name }),
          el('div.lrow', {}, [el('span.lcount', { text: n(count, 'filament') }), on ? el('span.badge.active', { text: 'ACTIVE' }) : shown ? el('span.badge.shown', { text: 'SHOWN' }) : null]),
        ]),
        el('div.cacts', {}, [
          el('button.key.sm.strong.keep', { text: on ? 'In use' : 'Use this look', disabled: on, title: 'Dress the whole build in this look · one undo step', onclick: () => keep(c) }),
          el('button.key.sm.like', { text: 'More like this', title: `Three more with ${shortName(c.accent)} as the accent, on other shells`, onclick: () => reroll({ accent: c.accent, slot: c.slot, notShell: c.roles.shell }) }),
          el('button.key.sm.detail', { text: 'Details', title: 'The filaments of this look, with where to buy them', onclick: () => candDetail(c) }),
        ]),
      ]));
    });
    const fix = ' Free a colour, allow more filaments or add to the filaments you own.';
    if (sp.cands.length) sur.appendChild(cands);
    if (sp.short) sur.appendChild(el('p.note.short', { text: (sp.cands.length ? `Only ${n(sp.cands.length, 'look fits', 'looks fit')} these settings.` : 'No look fits these settings.') + fix }));
    sur.appendChild(el('div.sacts', {}, [el('button.key.sm.strong.again', { title: 'Three more looks in this style', onclick: () => reroll() }, [icon('arrow-clockwise', { size: 14 }), 'Show three more']), el('span.note', { text: 'Hover or tap a look to see it on the model; the view stays put. Looks follow the planner’s colour rules; whether a filament suits a part is a separate question.' })]));
  }
  /* the owned list: every catalog colour by brand, ticked or not; kept in this browser (js/state/owned.js) */
  function renderOwned() {
    const count = el('span.sub.ocount');
    const sync = () => { const l = owned(); count.textContent = n(l.length, 'filament'); clear.disabled = !l.length; };
    const back = () => { leaveOwned(); renderSurprise(); if (phone) phone.refresh(); };
    const clear = el('button.key.sm.clear', { text: 'Clear all', title: 'Untick every filament', onclick: () => { writeOwned(storage(), []); sync(); fill(); } });
    sur.append(
      el('div.head', {}, [el('button.back.key.sm', { title: 'Back to Surprise me', onclick: back }, ['← Surprise me']), el('h2', { text: 'Filaments I own' }), count, el('button.x', { title: 'Close', 'aria-label': 'Close Surprise me', onclick: closeSurprise }, [icon('x', { size: 16 })])]),
      el('input.search.oq', { type: 'search', placeholder: 'Search filaments', value: st.oq, 'aria-label': 'Search filaments', oninput: (e) => { st.oq = e.target.value; fill(); } }),
    );
    const brands = el('div.brands'); sur.appendChild(brands);
    // the brands alone follow the search box, so the box is never rebuilt under the caret (the gallery's lesson, Sol 01a14f91)
    const fill = () => {
      brands.replaceChildren();
      const q = st.oq.trim().toLowerCase(); const have = new Set(owned());
      let any = false;
      for (const brand of FILAMENT_DB) {
        const colors = q ? brand.colors.filter((f) => `${brand.brand} ${brand.line} ${f.label}`.toLowerCase().includes(q)) : brand.colors;
        if (!colors.length) continue;
        any = true;
        const mine = brand.colors.filter((f) => have.has(f.label)).length;
        brands.appendChild(el('div.bhead', {}, [el('span', {}, [brand.brand, el('i', { text: ` ${brand.line} · ${mine ? `${mine} of ${brand.colors.length}` : brand.colors.length}` }), matTags(brand)])]));
        brands.appendChild(el('div.swatches', {}, colors.map((f) => { const on = have.has(f.label); return el('button.sw' + (on ? '.own' : '') + finishClass(f.label), { style: swatchStyle(f.label, f.hex), title: f.label + (on ? ' · owned' : ''), 'aria-label': f.label, 'aria-pressed': String(on), onclick: () => { const cur = owned(); writeOwned(storage(), on ? cur.filter((x) => x !== f.label) : [...cur, f.label]); sync(); fill(); } }); })));
      }
      if (!any) brands.appendChild(el('p.note', { text: 'No filaments match.' }));
      ownedSparkle.sync();
    };
    fill(); sync();
    sur.appendChild(el('div.ofoot', {}, [clear, el('span.note', { text: 'Kept in this browser. With two or more ticked, Surprise me can stay inside your shelf.' })]));
  }

  /* ---------------- Simplify (step 6): the look in fewer filaments, shown before it is applied ---------------- */
  const simp = el('div.glass', { id: 'ws-simplify', role: 'dialog', 'aria-label': 'Simplify', hidden: true });
  root.appendChild(simp);
  // the panel takes the tray's spot and closes the gallery, the tray and Find your next look (panels do not pile up)
  function openSimplify() { st.gallery = false; st.detail = null; st.tray = false; st.flip = null; st.surprise = false; st.sshow = null; st.simp = true; st.simpTarget = Math.max(2, stage.filamentsInBuild().count - 1); stage.endPreview?.(); renderAll(); if (phone) phone.open(simp); }
  function closeSimplify() { st.simp = false; st.simpTarget = null; stage.endPreview?.(); renderAll(); if (phone) { phone.collapse(simp); phone.open(panel); } }   // the phone comes back to the Colors sheet
  const proposal = () => { const p = pal(); return simplify({ colors: p.colors, over: p.over || {}, keys: stage.keysInBuild(), target: st.simpTarget }); };
  /* the regions a change touches, in the summary's words ("Handles, small parts") */
  const regionWords = (keys) => { const words = []; for (const [word, ks] of SUMMARY) if (ks.some((k) => keys.includes(k)) && !words.includes(word)) words.push(word); const extra = keys.filter((k) => !SUMMARY.some(([, ks]) => ks.includes(k))).map(keyLabel); return [...words, ...extra].map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(', '); };
  function renderSimplify() {
    if (!st.simp) { simp.hidden = true; return; }
    simp.hidden = false; simp.replaceChildren();
    const now = stage.filamentsInBuild().count;
    const r = proposal();
    // the rows read original → final per filament, keys grouped, however many steps the proposal took (a filament merged
    // into one that is then merged itself shows once, where it ends up)
    const p0 = pal(); const keys = stage.keysInBuild(); const w0 = wornLook(p0.colors, keys, p0.over || {}), w1 = wornLook(r.colors, keys, r.over);
    const rows = new Map();   // a unit's own pick that moves counts as "an own pick" on its row rather than a region
    for (const k of Object.keys(w0)) if (w1[k] && w1[k].name !== w0[k].name) { const id = w0[k].name + '|' + w1[k].name; let row = rows.get(id); if (!row) rows.set(id, row = { from: w0[k], to: w1[k], keys: [], own: 0 }); if (k.includes('@')) row.own++; else row.keys.push(k); }
    // the proposal is SHOWN on the model while the panel is up (previewPalette: never saved, never in the history), so the
    // visitor sees exactly what would change before saying yes; a proposal with no change shows the look as it is
    if (r.changes.length) stage.previewPalette({ colors: r.colors, over: r.over }); else stage.endPreview?.();
    const after = r.changes.length ? stage.filamentsInBuild({ colors: r.colors, over: r.over }).count : now;
    const targets = []; for (let t = now - 1; t >= 2; t--) targets.push(t);
    simp.append(
      el('div.ihead', {}, [el('b', { text: 'Simplify' }), el('span.sub', { text: `${n(now, 'filament')} now` }), el('button.x', { 'aria-label': 'Close Simplify', title: 'Close', onclick: closeSimplify }, [icon('x', { size: 16 })])]),
      targets.length ? el('div.srow', {}, [el('span.lbl', { text: 'Down to' }), el('div.track.tgt', { role: 'group', 'aria-label': 'Filaments', style: `grid-template-columns: repeat(${targets.length}, minmax(0, 1fr))` }, targets.map((t) => el('button.seg.sm' + (st.simpTarget === t ? '.on' : ''), { text: n(t, 'filament'), 'aria-pressed': String(st.simpTarget === t), onclick: () => { if (st.simpTarget !== t) { st.simpTarget = t; renderSimplify(); if (phone) phone.refresh(); } } })))]) : el('p.note', { text: 'This look already prints in two filaments; a shelf deck or label text needs a colour that reads against its background, so two is the floor.' }),
      rows.size ? el('div.changes', { role: 'list' }, [...rows.values()].map((c) => el('div.chg', { role: 'listitem' }, [el('span.sw' + finishClass(c.from.name), { style: swatchStyle(c.from.name, c.from.hex) }), el('span.arrow', { text: '→' }), el('span.sw' + finishClass(c.to.name), { style: swatchStyle(c.to.name, c.to.hex) }), el('span.what', {}, [el('b', { text: regionWords(c.keys) + (c.own ? (c.keys.length ? ' and ' : '') + n(c.own, 'own pick') : '') }), `: ${shortName(c.from.name)} → ${shortName(c.to.name)}`])]))) : null,
      // what fewer filaments reduces, exactly: spools to own and load, not necessarily colour changes in a print (Astra, 2026-10-19)
      el('p.note.outcome', { text: r.short ? `${r.reason} This look stops at ${n(r.count, 'filament')}.` : r.changes.length ? `${n(after, 'filament')} after this, as the model shows it now. Nothing else changes. Fewer filaments means fewer spools to own and load; colour changes within one print depend on which parts print together.` : 'Nothing to change.' }),
      el('div.tacts', {}, [
        el('button.key.sm.strong.apply', { text: r.changes.length ? `Apply · ${n(after, 'filament')}` : 'Apply', disabled: !r.changes.length, title: 'Make these changes · one undo step', onclick: () => { const q = proposal(); if (!q.changes.length) return; const was = lookName(pal()).replace(/ · edited$/, ''); if (!/^(Custom look|Instruction colors)$/.test(was)) lastLook = was; st.simp = false; st.simpTarget = null; commitColors('scheme', () => stage.setPalette({ colors: q.colors, over: q.over, on: true })); say(`Simplified to ${n(stage.filamentsInBuild().count, 'filament')}.`); renderAll(); if (phone) { phone.collapse(simp); phone.open(panel); } } }),   // the panel then reads "<the look> · edited" (decision D4)
        el('button.key.sm.cancel', { text: 'Cancel', title: 'Keep the look as it is', onclick: closeSimplify }),
      ]),
    );
  }

  /* ---------------- the picker (replaces the inspector) ---------------- */
  const picker = el('aside.glass.glass-edge', { id: 'ws-picker', 'aria-label': 'Filament picker', hidden: true });
  root.appendChild(picker);
  const pickerSparkle = sparkleOnScroll(picker);
  /* THE POLYMAKER OFFER (Joey, 2026-11-04: "is there a way to make purchasing the affiliate filament more noticeable ... like they get
     15% percent off their first order of polymaker ... could we make it so each time they select a polymaker filament maybe something
     pops up? but if they close it or click the link it remembers to go away? it just feels like hidden text at the moment. maybe consult
     on that"). Consulted (Sol 01a1a971): not a pop-up over the colours on every pick, which would make shopping compete with choosing
     them, but a card by the Buy button, worded support first (OFFER_COPY). Closing it or following a Buy retires it in this browser
     (gen2-poly-offer); ignoring it does not. The Buy line is a button for good, offer or not.
     WHERE THE CARD GOES. On a desktop it FLOATS beside the picker, level with the foot's Buy, as the hover hints float beside a panel
     (Joey 2026-11-05, of the card at the swatch list's end: "this feels like it eats up so much realestate when trying to select
     filament ... what if it's a floating modal like how we do those short tutorial video clips on hover? and maybe a small x button to
     make it disapear?", then "Build it"). Nothing in the picker moves for it: the list keeps its height, the foot its plain Buy and
     commission line. It covers a corner of the stage instead, never a card on it (placeFloat). Before it: the 200 px support-first
     card in the fixed foot left a 1366 x 768 laptop 15 px of list, and at the list's end (Sol 01a1aa04) it filled that laptop's
     142 px list once scrolled to. On a phone the foot already ends the sheet's own scroll, where growth moves nothing: the card wraps
     the foot's Buy and the commission line under it, and a pill on the sheet's handle (phone.js badge), in the title's room and clear
     of its ×, brings it into view. No card floats on a phone: the sheet takes the full width, so a card beside it would have to sit
     over the model, and no hint shows on a touch screen either (hint.js). A phone's card that goes leaves its height and layout
     behind until the picker is next built, so a sheet scrolled to its end does not slide under the finger (Sol 01a1aa10).
     Counted: the offer seen (its words or the pill), each line's Buy seen, the pill's tap, the offer's close and click, beside the Buy
     click it always sent. */
  const OFFER_KEY = 'gen2-poly-offer';
  const offer = { retired: (() => { try { return !!localStorage.getItem(OFFER_KEY); } catch { return false; } })(), live: false };
  const retireOffer = (how) => {
    if (offer.retired) return;
    offer.retired = true; offer.live = false;
    stage.track('offer:polymaker:' + how);
    try { localStorage.setItem(OFFER_KEY, how); } catch { /* this page still remembers */ }
    if (floatCard) floatCard.hidden = true;   // a desktop's floating card goes at once,
    if (phone) phone.refresh();   // a phone's pill on the sheet's handle with its card
  };
  const seenOnce = new Set();
  const seenObs = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((es) => { for (const e of es) {
      // the observer also reports a node merely coming into view (Sol 01a1a995) and its first look at a node, whatever the ratio: a sliver is not seen
      if (!e.isIntersecting || e.intersectionRatio < 0.6) { if (!e.target.isConnected) seenObs.unobserve(e.target); continue; }   // a dropped node goes
      const n = e.target.dataset.seen; seenObs.unobserve(e.target);
      if (n && !seenOnce.has(n)) { seenOnce.add(n); stage.track(n); }
    } }, { threshold: 0.6 })
    : null;
  const seen = (node, name) => { if (seenObs && !seenOnce.has(name)) { node.dataset.seen = name; seenObs.observe(node); } return node; };
  /* SUPPORT FIRST, THE DISCOUNT SECOND (Joey, 2026-11-04, asked whether the offer would feel scummy: "I want the user to know about the
     deal but first feel like they would be helping the project first and foremost"; he took the title and the body below, "let's send
     it with the support first wording"). Shortened in his own words 2026-11-05 ("this feels a bit wordy"; "like purchasing this
     filament through this link helps support the Modulith project... rather than saying polymaker pays me"), and the no-pressure line
     dropped ("it's like you are trying to sell filament and then telling them nah you don't need it, i would omit that as it's pretty
     obvious they can select other materials and colors"). So the card says the support and the first-order 15%, and the commission is
     said once, by the line under the Buy (disclosureFor), which stays beside every Buy: under the foot's on a desktop, the card floating
     beside it; inside a phone's card, under the Buy the card wraps. "Supports the project" alone would not tell a buyer that the link
     earns money, and the line does. No pleading. */
  const OFFER_COPY = {
    title: 'Purchasing this filament through this link helps support the MODULITH project.',
    body: 'As a thank-you, your first Polymaker order is 15% off.',
    pill: 'Supports MODULITH',   // the discount is the card's to say; "Supports MODULITH · 15% off" squeezed the S23's sheet title to 25 px
    pillSays: 'Show the offer: buying this filament through this link helps support MODULITH, and your first Polymaker order is 15% off',
  };
  /* a Polymaker Buy names the shop's product (Joey's "Buy Polymaker <filament> →"), in the card and out of it alike, so closing the
     card never relabels a button: the colour's own words without the catalog's brand prefix, and PLA for Panchroma PLA, whose colours
     are bare colour names ("Black"); the other lines' colours carry their line's word already (PETG Black, Silk Black, Galaxy Black) */
  const polyBuyText = (label) => {
    const b = label ? FILAMENT_DB.find((x) => x.colors.some((c) => c.label === label)) : null;
    const c = b ? b.colors.find((x) => x.label === label) : null;
    if (!c) return 'Shop Polymaker filament →';   // no pick: the generic link, FILAMENT_DB[0]'s page
    const nm = c.name.replace(/\bPolymaker /g, '');   // a colour named for the brand ("Polymaker Teal") says it once
    return `Buy Polymaker ${b.line === 'Panchroma™ PLA' ? 'PLA ' : ''}${nm} →`;
  };
  /* A DESKTOP'S CARD, one for the page: shown while the foot's Buy is a live offer's (floatBuy) and there is room beside the picker
     (placeFloat). It follows the picker in the page's order, so the keyboard reaches its × from the foot; × puts the focus back on the
     foot's Buy */
  let floatBuy = null;
  // isPhone(): the same call that makes `phone`, which is made further down
  const floatCard = isPhone() ? null : el('div.glass', { id: 'ws-offer', role: 'group', 'aria-label': 'Supporting MODULITH', hidden: true }, [
    el('div.ohead', {}, [el('b', { text: OFFER_COPY.title }),
      el('button.ox', { type: 'button', title: 'Hide this offer', 'aria-label': 'Hide this offer', onclick: () => { const a = floatBuy; retireOffer('close'); if (a && a.isConnected) a.focus({ preventScroll: true }); } }, [icon('x', { size: 14 })])]),
    el('p.obody', { text: OFFER_COPY.body }),
    el('i.notch', { 'aria-hidden': 'true' }),
  ]);
  if (floatCard) { picker.after(floatCard); seen(floatCard.querySelector('.ohead'), 'offer:polymaker:shown'); }
  /* the foot's Buy, for a region's picker and a spool's alike: `pick` is what buyFilamentEvent names, `url` where it goes */
  function buyArea(url, text, pick) {
    const ev = stage.buyFilamentEvent(pick);
    const live = isPolymaker(url) && !offer.retired;
    offer.live = live;
    if (isPolymaker(url)) text = polyBuyText(pick && pick.name);
    const rel = isPaid(url) ? 'noopener sponsored' : 'noopener';
    const disc = el('span.disc', { text: disclosureFor([url]) });   // the one line under the Buy: Amazon's sentence or the Polymaker sentence
    const follow = () => {
      stage.track(ev);
      if (!live || offer.retired) return;
      retireOffer('click');   // a desktop's floating card goes with it, the Buy itself staying where it is
      // a phone's card gives way once the new tab has its click (moving the link inside its own click handler could cost the
      // navigation) and a keyboard's Enter left the focus on it, which a move would drop (Sol 01a1a995)
      if (phone) setTimeout(() => { const had = document.activeElement === a; dropCard(); if (had) a.focus({ preventScroll: true }); }, 0);
    };
    const a = el('a.buy', { href: url, target: '_blank', rel, text, onclick: follow });
    seen(a, ev.replace(/^buy:/, 'seen:'));
    const area = el('div.buyarea', {}, [a, disc]);
    if (!live) return area;
    if (!phone) { floatBuy = a; return area; }   // the card floats beside it (placeFloat, at renderAll's end)
    const head = el('div.ohead', {}, [el('b', { text: OFFER_COPY.title }),
      el('button.ox', { type: 'button', title: 'Hide this offer', 'aria-label': 'Hide this offer', onclick: () => { retireOffer('close'); dropCard(); a.focus({ preventScroll: true }); } }, [icon('x', { size: 14 })])]);
    const card = el('div.offer', { role: 'group', 'aria-label': 'Supporting MODULITH' }, [head, el('p.obody', { text: OFFER_COPY.body }), a, disc]);   // the commission line stays under the Buy
    seen(head, 'offer:polymaker:shown');
    /* the card goes, its room stays until the picker is next built: the foot keeps the card's height under the Buy and its line, which
       step out of it, and its layout (.held: the reset stays on its own row, not up where the card's × was), so a sheet scrolled to its end
       does not slide under the finger (Sol 01a1aa10: the reset rising to the Buy's row shortened the foot and the sheet slid 127 px) */
    function dropCard() {
      if (!card.isConnected) return;
      area.style.minHeight = area.offsetHeight + 'px'; area.classList.add('held'); card.replaceWith(a, disc);
    }
    area.replaceChildren(card);
    return area;
  }
  /* a phone's pill while the offer shows, on the sheet's handle, the sheet open or swiped down to it: a tap opens the sheet if it has
     to, scrolls it to its end, where the card is, and puts the focus on the card's Buy */
  const offerBadge = () => !offer.live || !phone ? null : seen(el('button.hbadge', { type: 'button', text: OFFER_COPY.pill, title: OFFER_COPY.pillSays.replace(/^Show the offer: b/, 'B'), 'aria-label': OFFER_COPY.pillSays, onclick: (e) => {
    e.stopPropagation();   // the handle's own click would open or close the sheet
    stage.track('offer:polymaker:jump');
    const go = () => {
      const c = picker.querySelector('.offer');
      if (!c) return;
      picker.scrollTo({ top: picker.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      c.querySelector('a.buy').focus({ preventScroll: true });
    };
    if (!picker.classList.contains('open')) { phone.open(picker); requestAnimationFrame(() => requestAnimationFrame(go)); } else go();
  } }), 'offer:polymaker:shown');
  function openPicker(key) { st.pickToken = (st.pickToken || 0) + 1; st.strips = false; st.key = key; st.swap = null; st.query = ''; st.mat = 'all'; renderAll(); if (phone) phone.open(picker); }   // the search and the material chip start afresh per region
  function closePicker() { if (st.form) { cancelAnimationFrame(st.form.raf); st.form = null; stage.endPreview?.(); } st.key = null; st.swap = null; st.strips = false; renderAll(); if (phone) phone.collapse(picker); if (st.scHintDue) { st.scHintDue = false; showcaseHint(); } }
  /* THE SPOOL'S FILAMENT, EVERYWHERE (Joey 2026-10-26: "what if i could select a spool and change it's color, and doing so
     would replace everything in the build that used that same color, kind of a handy feature"). A spool in the room is a
     colour (done.js onSpool); what the build prints in it is every filament picked in that colour and every region still
     in an instruction colour of it (filamentsInBuild; a label's stripe is not a region). The feet's TPU is its own: a
     spool of it lists TPU only and changes the feet only, and no other spool reaches the feet. */
  /* `only` (2026-12-07): a filament's NAME, from the panel's "Change everywhere", whose heading names one filament: then it is
     that filament alone, not another of the same colour and no unpicked region that merely shares it (Sol 01a253a8). A spool
     in the room passes none: a spool is a colour. */
  function swapTarget(hex, only = null) {
    const h = String(hex).toLowerCase(), fc = stage.filamentsInBuild();
    const fil = fc.filaments.filter((f) => f.hex.toLowerCase() === h && (!only || f.name === only)), bare = only ? [] : fc.unpicked.filter((u) => !u.stripe && u.hex.toLowerCase() === h);
    // a label stripe's spool is the label palette's (the Labels workspace), not a Colors pick: never swapped from here
    const keys = [...new Set([...fil.flatMap((f) => f.keys), ...bare.map((u) => u.key)])].filter((k) => !/:STRIPE@/.test(k));
    if (!keys.length) return null;
    const feet = keys.every(isFeet);
    return { hex: h, only, names: fil.map((f) => f.name), bare: bare.map((u) => u.key).filter((k) => isFeet(k) === feet), keys: keys.filter((k) => isFeet(k) === feet), feet, url: fil.length ? fil[0].url : null };
  }
  function openSwap(hex, only = null) {
    const t = swapTarget(hex, only);
    if (!t) {
      const h = String(hex).toLowerCase(), fc = stage.filamentsInBuild();
      /* a spool that prints only label stripes is the LABEL PALETTE's (2026-10-28): its meaning's row opens in Labels, the
         spool's picker open, so the spool is changed where every stripe of that meaning takes it */
      const sp = fc.filaments.find((f) => f.hex.toLowerCase() === h && f.keys.some((k) => /:STRIPE@/.test(k)));
      const ms = sp ? [...new Set(sp.keys.map((k) => (/:STRIPE@([a-z-]+)$/.exec(k) || [])[1]).filter(Boolean))] : [];
      // one meaning: its row's picker; a spool two meanings share: the rows, none guessed (the palette says they share it)
      if (ms.length) { if (ctx.memo) ctx.memo.labelPalette = { pick: ms.length === 1 ? ms[0] : null }; ctx.switchTo('labels'); return; }
      // a stripe in a colour the palette does not hold (one the Label Studio has and the planner does not offer): its own
      if (fc.unpicked.some((u) => u.stripe && u.hex.toLowerCase() === h)) say('That spool prints the label stripes: their colour is set on each label, in Labels.');
      return;
    }
    st.pickToken = (st.pickToken || 0) + 1; st.swap = t; st.key = null; st.strips = false; st.query = ''; st.mat = 'all'; renderAll(); if (phone) phone.open(picker);
  }
  if (new URLSearchParams(location.search).get('debug')) window.__GEN2_SPOOL_TAP__ = openSwap;   // the room's spool tap, for checks (done.js onSpool)
  /* the palette with a spool's parts in another filament: every region that wore it, and its unpicked ones (swapTo; the form's draft) */
  function swapLook(t, fil) {
    const mine = (k, c) => c && t.names.includes(c.name) && isFeet(k) === t.feet;
    const p = pal(), map = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, c]) => [k, mine(k, c) ? { ...fil } : c]));
    return { colors: { ...map(p.colors), ...Object.fromEntries(t.bare.map((k) => [k, { ...fil }])) }, over: Object.fromEntries(Object.entries(p.over || {}).map(([u, o]) => [u, map(o)])) };
  }
  function swapTo(f) {
    const t = st.swap; if (!t) return;
    const fil = { name: f.label || f.name, hex: f.hex, url: f.url, ...(f.custom ? { custom: f.custom } : {}) };
    commitColors('color', () => stage.setPalette({ ...swapLook(t, fil), on: true }));
    st.swap = swapTarget(fil.hex, t.only ? fil.name : null) || null;   // the picker stays on the spool, now in its new filament, for another try
    renderAll();
  }
  /* THE LIST KEEPS ITS PLACE (Joey, 2026-11-23: "when you place a color the filament list scrolls to the top each time, which
     become annoying the larger the list grows"). A pick re-renders the picker, and its scroller is rebuilt with it (the brand
     list on a desktop, the strip panel's body; the sheet itself on a phone, emptied and refilled), so it came back at the top.
     The scroll is carried across a re-render; only opening the picker afresh (another region, spool or the strip panel, each
     through openPicker / openSwap / openStrips) starts it at the top, as before. */
  function renderPicker() {
    // the same opening as the last render drew (no openPicker / openSwap / openStrips since): its scroll carries over
    const same = st.pickToken === st.pickDrawn;
    const at = { picker: picker.scrollTop, brands: picker.querySelector('.brands')?.scrollTop || 0, sbody: picker.querySelector('.sbody')?.scrollTop || 0 };
    renderPickerBody();
    st.pickDrawn = st.pickToken;
    if (!same || picker.hidden) return;
    const b = picker.querySelector('.brands'), sb = picker.querySelector('.sbody');
    if (sb) sb.scrollTop = at.sbody; else if (b) b.scrollTop = at.brands;
    picker.scrollTop = at.picker;
  }
  function renderPickerBody() {
    // the form belongs to the opening it was opened in: another region, spool or the strip panel closes it
    if (st.form && st.form.token !== st.pickToken) { cancelAnimationFrame(st.form.raf); st.form = null; stage.endPreview?.(); }
    // the form is built once and kept: while it is up a re-render leaves it exactly as it is (a half-typed name, the focus)
    if (st.form && !picker.hidden && picker.firstElementChild === st.form.ui.node) return;
    picker.replaceChildren();
    picker.classList.toggle('forming', !!st.form);
    const key = st.key, swap = st.swap;
    // the spool whose picker this is, lit in the room; and a region's row picked, the spool it prints in (Astra's review,
    // brought by Joey 2026-10-28: "selecting its row could also briefly highlight the corresponding spool")
    if (room && room.handle && room.handle.selectSpool) room.handle.selectSpool(swap ? swap.hex : key && stage.activeHex ? stage.activeHex(key) : null);
    offer.live = false; floatBuy = null;   // the foot's buyArea says again whether the offer shows
    if (!key && !swap && !st.strips) { picker.hidden = true; st.offerFor = null; return; }
    // another tab may have retired it since this page loaded: each opening (another region, another spool) reads the browser's word
    // again, once, so no pick inside an opening takes the card away unasked
    const opening = st.strips ? 'strips' : key ? 'key:' + key : 'spool:' + swap.hex;
    if (opening !== st.offerFor) {
      st.offerFor = opening;
      if (!offer.retired) { try { if (localStorage.getItem(OFFER_KEY)) offer.retired = true; } catch { /* storage that throws keeps this page's word */ } }
    }
    picker.hidden = false;
    if (st.form) { picker.appendChild(st.form.ui.node); return; }
    if (st.strips) { renderStrips(); return; }
    if (swap) { renderSwap(swap); return; }
    const keys = stage.keysInBuild(); const k = keys.find((x) => x.key === key); const count = k ? k.count : 0; const own = k ? k.own : 0;
    const uid = unitOfSel(); if (uid == null) st.scope = 'all';
    const unitPick = uid != null ? (pal().on && pal().over[uid] && pal().over[uid][key]) || null : null;
    const w = st.scope === 'unit' ? (unitPick || null) : worn(key);   // what the chosen scope is wearing
    const scopeText = st.scope === 'unit' ? `This ${unitWord()} only${unitNo()}` : `All ${typePlural(key)} · ${count}`;
    /* THE MATERIAL CHIPS (Joey, 2026-10-23: "should we also have a way to filter by material type when applicable?"): one
       chip per material the region's lines offer, All first and pressed; no row when they offer one material only (the
       feet's TPU). A chip narrows the brand groups and the In this build row, combines with the search, holds through a
       pick's re-render and starts at All when a picker opens (openPicker). Buttons with aria-pressed: the keyboard reaches
       them; app.css .mrow puts 8 px between them and scrolls the row sideways on the phone */
    const offered = FILAMENT_DB.filter((b) => /TPU/.test(b.line) === isFeet(key));   // TPU for the feet, and only for the feet
    const mats = materialsIn(offered);
    const matRow = mats.length >= 2 ? el('div.mrow', { role: 'group', 'aria-label': 'Material' }, ['all', ...mats].map((m) => el('button.mchip', { 'data-mat': m, title: m === 'all' ? 'Every material' : m === 'TPU' ? 'TPU only: the flexible filament' : `${m} only`, onclick: () => { if (st.mat === m) return; st.mat = m; syncMats(); renderBrands(); } }, [m === 'all' ? null : el('i.mat-dot.' + m.toLowerCase()), m === 'all' ? 'All' : m]))) : null;
    // the pressed state is set on the chips in place, never by rebuilding them: a rebuilt row drops the keyboard's focus to the document (Terra 01a16a51)
    const syncMats = () => { if (matRow) for (const b of matRow.children) { const on = b.dataset.mat === st.mat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
    syncMats();
    picker.append(...[
      el('div.head', {}, [el('h2.h2', {}, [el('b.region', { text: regionOf(key) }), ` · ${scopeText}`]), el('button.x', { title: 'Close', 'aria-label': 'Close the picker', onclick: closePicker }, [icon('x', { size: 16 })])]),
      el('div.track.seg2', { role: 'group', 'aria-label': 'Apply to' }, [
        el('button.seg' + (st.scope === 'all' ? '.on' : ''), { text: `All ${typePlural(key)} · ${count}`, onclick: () => { st.scope = 'all'; renderAll(); } }),
        el('button.seg' + (st.scope === 'unit' ? '.on' : ''), { text: uid != null ? `This ${unitWord()} only` : 'This unit only', disabled: uid == null, title: uid == null ? 'Click a part of a unit on the model first' : `Only unit ${unitNo().replace(/[() ]|unit /g, '')} keeps this pick; the other ${typePlural(key)} follow the build colour`, onclick: () => { st.scope = 'unit'; renderAll(); } }),
      ]),
      st.scope === 'unit' ? el('p.note', { text: unitPick ? `This ${unitWord()} wears its own ${regionOf(key).toLowerCase()} colour. The build colour for ${typePlural(key)} is ${worn(key) ? short(worn(key).name) : 'the instruction colour'}.` : `Picks here colour this ${unitWord()} alone; the build colour stays for the others.` }) : (own ? el('p.note', { text: `${n(own, 'unit')} keep${own === 1 ? 's' : ''} ${own === 1 ? 'its' : 'their'} own colour for this region; the build colour applies to the rest.` }) : null),
      // the search and the chips: one row on a phone, stacked on a desktop (app.css .find)
      el('div.find', {}, [el('input.search', { type: 'search', placeholder: 'Search filaments', value: st.query, 'aria-label': 'Search filaments', oninput: (e) => { st.query = e.target.value; renderBrands(); } }), matRow].filter(Boolean)),
      isFeet(key) ? el('p.note.feet', { text: 'Feet print in TPU, the flexible filament, so only TPU is listed. PolyFlex TPU95 Black is the default.' }) : null,
    ].filter(Boolean));   // append(null) writes the word "null" (it showed under the scope switch, 2026-10-17)
    const brands = el('div.brands');
    picker.appendChild(brands);
    /* for the form: the color to start from, the button's words, and the look with a draft on what this picker changes */
    const pr = plateRow(key);   // the finish this part prints on: the list's last row, scrolling with it
    const unitScope = st.scope === 'unit' && uid != null;
    const ownForm = { hex: stage.activeHex ? stage.activeHex(key) : null, perMove: !unitScope,
      useLabel: unitScope ? `Save and use on this ${unitWord()}` : `Save and use on all ${typePlural(key)}`,
      draft: (entry) => { const p = pal(); return unitScope ? { colors: p.on ? p.colors : {}, over: { ...(p.on ? p.over : {}), [uid]: { ...((p.on && p.over[uid]) || {}), [key]: entry } } } : { colors: { ...(p.on ? p.colors : {}), [key]: entry }, over: p.on ? p.over : {} }; } };
    const renderBrands = () => fillBrands(brands, { tpu: isFeet(key), active: w ? w.name : null, onPick: (f) => pick(key, f), mat: st.mat, own: ownForm, tail: pr });
    renderBrands();
    const buyUrl = w ? (w.url || (byLabel.get(w.name) || {}).url) : FILAMENT_DB[0].url;   // a catalog color that came without its link (a shared look) buys at the catalog's page
    picker.appendChild(el('div.foot', {}, [
      // a filament with no shop page (one of the visitor's own, or an uploaded color without a link) has nothing to buy here
      w && !buyUrl ? el('span.nobuy', { text: customOf(w) ? 'Your own filament' : 'No shop link for this color' }) : buyArea(buyUrl, w ? `Buy ${short(w.name)} →` : 'Shop filament →', w),
      el('div.resets', {}, st.scope === 'unit'
        ? [el('button.key.sm', { text: 'Use build colour', title: `Drop this ${unitWord()}’s own ${regionOf(key).toLowerCase()} colour · it follows the build again`, disabled: !unitPick, onclick: () => commitColors('color-unit', () => stage.setOverride(uid, key, null)) })]
        : [el('button.key.sm', { text: isFeet(key) ? 'Reset to TPU95 Black' : 'Reset to instruction colour', title: isFeet(key) ? 'Every foot back to PolyFlex TPU95 Black, own colours included' : `Every ${typePlural(key).replace(/s$/, '')} ${regionOf(key).toLowerCase()} back to the kit’s colour, own colours included`, disabled: isFeet(key) ? !!w && w.name === 'Polymaker PolyFlex TPU95 Black' && !own : !w && !own, onclick: () => commitColors('color', () => { stage.setColor(key, null); if (own) stage.clearOverrides(null, key); }) })]),
    ]));
  }

  /* the filaments to pick from: those already in this build, then every brand's, TPU for the feet and only for them;
     `active` the one worn now, `onPick` what a swatch does, `mat` the material chip's (the region picker's; 'all' else) */
  /* ---------------- a filament of the visitor's own: the form (2026-12-08) ----------------
     It opens in the filament list's own place, like the strip panel: Back returns to the list where it was scrolled. The
     form is built ONCE per opening and kept (a re-render of the picker puts the same node back), so a store change while
     it is up never empties a half-typed name. The draft shows on the model through previewPalette, which is never saved and
     never enters the history; every way out ends it. */
  const myWhy = (why) => ({ name: 'You already have a filament with that name.', catalog: 'That name is in the built-in list.', full: `My filaments holds ${MY_MAX}. Delete one to add another.`,
    storage: 'This browser would not save it to My filaments.', gone: 'That filament is no longer in My filaments.', invalid: 'Give it a name and a color.', nothing: 'Nothing to undo.' }[why] || 'That did not work.');
  const catalogLabelOf = (name) => { const k = String(name).trim().toLowerCase(); for (const b of FILAMENT_DB) for (const c of b.colors) if (c.label.toLowerCase() === k) return c; return null; };
  const entryOfFields = (f) => ({ name: f.name, hex: f.hex, custom: { v: 1, material: f.material, sheen: f.sheen, ...(f.flake ? { flake: f.flake } : {}) } });
  /* the look with `entry` on what the form was opened for (own.draft), or with every part that wears `was` wearing it (an edit) */
  function draftLook(form, entry) {
    const p = pal();
    if (form.was) {
      const hit = (c) => wearsItem(c, form.was);
      const map = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, c]) => [k, hit(c) ? { ...entry } : c]));
      return { colors: map(p.colors), over: Object.fromEntries(Object.entries(p.over || {}).map(([u, o]) => [u, map(o)])) };
    }
    return form.own.draft ? form.own.draft(entry) : null;
  }
  /* does this palette entry wear this list item, the same in EVERY field? A build's copy that an earlier edit left behind (the
     same name and color, another finish or material) is its own filament and is not taken along (Sol 01a2561c) */
  const wearsItem = (c, it) => { const m = c && customOf(c); return !!m && c.name === it.name && String(c.hex).toLowerCase() === it.hex && m.material === it.material && m.sheen === it.sheen && (m.flake || '') === (it.flake || ''); };
  /* THE LIST'S UNDO AND THE BUILD'S UNDO ARE ONE ACTION after an edit that took this build's parts along (st.editLink, kept
     while the page is open): Undo in My filaments also puts those parts back, as one undo step of the build; the build's
     own Undo of that step also puts the list back. So the list and the parts never disagree about that edit. */
  function relink(from, to) {
    const p = pal(), swap = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, c]) => [k, wearsItem(c, from) ? toEntry(to) : c]));
    if (!usesOf(from)) return;
    commitColors('scheme', () => stage.setPalette({ colors: swap(p.colors), over: Object.fromEntries(Object.entries(p.over || {}).map(([u, o]) => [u, swap(o)])), on: true }));
  }
  /* the parts this tab can take along: Colors regions. A label stripe's spool is the Labels tab's (the record's label palette),
     so it is not counted in "the N parts" and not promised (Terra 01a2575d) */
  const usesOf = (it) => stage.filamentsInBuild().filaments.filter((f) => wearsItem(f, it)).reduce((s, f) => s + f.keys.filter((k) => !/:STRIPE@/.test(k)).length, 0);
  function openForm({ tpu, onPick, own = {}, id = null }) {
    const item = id ? readLibrary(storage()).items.find((it) => it.id === id) : null;
    if (id && !item) { say(myWhy('gone')); return; }
    const form = { token: st.pickToken, tpu, onPick, own, id, was: item ? { ...item } : null, scroll: picker.querySelector('.brands')?.scrollTop || 0, sheet: picker.scrollTop, raf: 0, ui: null };
    const also = item ? usesOf(item) : 0;
    form.ui = filamentForm({
      title: item ? 'Edit filament' : 'Add your own filament', editing: !!item, also, feet: tpu, icon, word: (hex) => colourWord(hex),
      initial: item || { hex: own.hex || '#2e8fdc', material: tpu ? 'TPU' : 'PLA' },
      useLabel: item ? null : own.useLabel || null,
      problem: (name) => {
        const cat = catalogLabelOf(name);
        if (cat) return { text: 'That name is in the built-in list.', action: (/TPU/.test((FILAMENT_DB.find((b) => b.colors.includes(cat)) || {}).line || '') === tpu) ? { label: 'Use that one', run: () => { closeForm(); onPick(cat); } } : null };
        return refusal(readLibrary(storage()).items, { name, hex: '#000000' }, id) === 'name' ? { text: myWhy('name') } : null;
      },
      onPreview: (fields, commit) => {
        // a unit's own pick is a cloned material per color: shown when a drag ends, not on every move of it
        if (!commit && own.perMove === false) return;
        cancelAnimationFrame(form.raf);
        form.raf = requestAnimationFrame(() => { if (st.form !== form) return; const look = draftLook(form, entryOfFields({ ...fields, name: fields.name || 'New filament' })); if (look) stage.previewPalette(look); });
      },
      onSave: (fields, { use, also: alsoOn }) => {
        const entry = entryOfFields(fields);
        if (item) {
          const r = updateItem(storage(), id, fields);
          if (!r.ok) return myWhy(r.why);
          closeForm();
          // the parts of THIS build that wore it take the whole edited filament, as one undo step; other builds are never touched
          if (alsoOn && also) {
            commitColors('scheme', () => { const look = draftLook(form, entry); stage.setPalette({ ...look, on: true }); });
            // ONE UNDO FOR BOTH: this edit changed the list and the build together, so undoing either puts both back (editLink)
            st.editLink = { rev: r.lib.rev, was: { ...item }, now: { ...r.item } };
          } else st.editLink = null;
          stage.track('colors:custom:edit'); say(`${fields.name} saved.`);
          return null;
        }
        const r = addItem(storage(), fields);
        if (!r.ok && !(r.why === 'storage' && use)) return myWhy(r.why);
        if (r.ok) { try { navigator.storage?.persist?.(); } catch { /* best effort: nothing depends on it */ } }
        closeForm();
        stage.track('colors:custom:save');
        stage.track('colors:custom:finish:' + ([fields.sheen === 'silk' ? 'silk' : '', fields.flake ? 'glitter' : ''].filter(Boolean).join('-') || 'none'));
        if (use) { onPick({ label: entry.name, hex: entry.hex, custom: entry.custom }); stage.track('colors:custom:apply'); }
        // the filament travels in the build's own palette and link either way, so a refused save still uses it
        say(r.ok ? `${fields.name} saved to My filaments.` : 'Used in this build. This browser would not save it to My filaments.');
        return null;
      },
      onBack: () => closeForm(),
    });
    st.form = form; st.mineMenu = null;
    stage.track(item ? 'colors:custom:open:edit' : 'colors:custom:open');
    renderAll();
    if (phone) phone.refresh?.();
    form.ui.focus();
  }
  function closeForm() {
    const form = st.form; if (!form) return;
    cancelAnimationFrame(form.raf);
    st.form = null; stage.endPreview?.(); renderAll();
    const b = picker.querySelector('.brands'); if (b) b.scrollTop = form.scroll;
    picker.scrollTop = form.sheet;
    picker.querySelector('.addown')?.focus({ preventScroll: true });
  }

  /* `tail` (2026-12-08, Joey: "let Printed on scroll with the list"): a node that ends the list and scrolls with it - the
     region picker's "Printed on" row. Pinned under the list it took about a third of the picker's height from the filaments,
     and with My filaments above them one brand row was left in view on a 900 px window. */
  function fillBrands(brands, { tpu, active, onPick, mat = 'all', own = {}, tail = null }) {
    brands.replaceChildren();
    const q2 = st.query.trim().toLowerCase();
    const p = pal();
    /* MY FILAMENTS, FIRST (2026-12-08; state/my-filaments.js): the filaments the visitor added, and the ONE door to the form
       (Joey: "we only need it once"): a dashed + tile, always there. A saved filament picks like any swatch; its ⋯ (shown on
       hover or focus; a long press or a right click opens it too) gives Edit, Duplicate and Delete. Delete does not ask: the
       line under the group says what went and offers Undo, and it is there again whenever the list opens, until the next
       change to My filaments. The search and the material chip narrow the group as they narrow a brand; a TPU of the
       visitor's own lists for the feet and only there. */
    if (st.mineUp && st.mineUp.token !== st.pickToken) st.mineUp = null;   // an upload's summary belongs to the list it was opened in
    const lib = readLibrary(storage());
    const mineAll = lib.items.filter((it) => (it.material === 'TPU') === tpu);
    const mine = mineAll.filter((it) => (!q2 || it.name.toLowerCase().includes(q2)) && (mat === 'all' || it.material === mat));
    const redraw = (focus) => { fillBrands(brands, { tpu, active, onPick, mat, own, tail }); if (focus) brands.querySelector(focus)?.focus({ preventScroll: true }); };
    /* Download and Upload stay on the title line at all times (a browser never says whether a download was kept, so a
       cancelled one is one click to repeat). The file holds the whole list; a saved build file holds only what that build wears. */
    const download = (focus) => {
      const now = readLibrary(storage()); if (!now.items.length) return;
      const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(exportFile(now), null, 2)], { type: 'application/json' })), download: FILE_NAME });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      markExported(storage(), now.rev); stage.track('colors:custom:download'); redraw(focus);
    };
    const upload = () => {
      const input = el('input', { type: 'file', accept: '.json,application/json' });
      input.addEventListener('change', async () => {
        const f = input.files[0]; if (!f) return;
        if (f.size > FILE_MAX) { say('That file is too large to be a filaments file.'); return; }
        let text = ''; try { text = await f.text(); } catch { say('That file could not be read.'); return; }
        const plan = planImport(readLibrary(storage()), text);
        if (!plan.ok) { say(plan.why === 'size' ? 'That file is too large to be a filaments file.' : 'That is not a filaments file. Download makes one.'); return; }
        st.mineUp = { plan, replace: new Set(), file: f.name, token: st.pickToken }; st.mineMenu = null; redraw('.mineup .key');
      });
      input.click();
    };
    brands.appendChild(el('div.bhead.minehead', {}, [
      el('span', {}, ['My filaments', mineAll.length ? el('i', { text: ` · ${mineAll.length}` }) : null].filter(Boolean)),
      el('span.minefile', {}, [
        el('button.key.sm.minedl', { type: 'button', disabled: !lib.items.length, title: lib.items.length ? `Download your ${n(lib.items.length, 'filament')} as a file, to keep or move to another browser` : 'Nothing to download yet', 'aria-label': 'Download my filaments', onclick: () => download('.minedl') }, [icon('download-simple', { size: 14 })]),
        el('button.key.sm.mineul', { type: 'button', title: 'Upload a filaments file you downloaded here', 'aria-label': 'Upload my filaments', onclick: upload }, [icon('upload-simple', { size: 14 })]),
      ]),
    ]));
    brands.appendChild(el('div.swatches.mineline', {}, [
      el('button.sw.addown', { type: 'button', title: 'Add your own filament', 'aria-label': 'Add your own filament', onclick: () => openForm({ tpu, onPick, own }) }, [icon('plus', { size: 14 })]),
      ...mine.map((it) => {
        const e = toEntry(it), menu = () => { st.mineMenu = st.mineMenu === it.id ? null : it.id; redraw(st.mineMenu ? '.minemenu button' : `.minemore[data-id="${it.id}"]`); };
        return el('span.mine', {}, [
          el('button.sw' + (active === it.name ? '.active' : '') + finishClass(e), { type: 'button', style: swatchStyle(e, it.hex), title: `${it.name} · ${it.material} · added by you`, 'aria-label': it.name, onclick: () => onPick({ label: it.name, hex: it.hex, custom: e.custom }), oncontextmenu: (ev) => { ev.preventDefault(); menu(); } }),
          el('button.minemore', { type: 'button', 'data-id': it.id, title: `Edit, duplicate or delete ${it.name}`, 'aria-label': `Edit, duplicate or delete ${it.name}`, 'aria-expanded': String(st.mineMenu === it.id), onclick: menu }, ['⋯']),
        ]);
      }),
    ]));
    if (!lib.items.length) brands.appendChild(el('p.note.minehint', { text: 'Don’t see your filament? Add your own.' }));
    /* THE UPLOAD, BEFORE IT IS WRITTEN: one summary of what the file would do, a choice for each filament that differs from
       one of the same name here, and a button that says what will happen. Cancel changes nothing. */
    if (st.mineUp) {
      const up = st.mineUp, out = importOutcome(lib.items, up.plan, up.replace);
      const parts = [up.plan.fresh.length ? `${up.plan.fresh.length} new` : null, up.plan.same ? `${up.plan.same} already here` : null, up.plan.differs.length ? `${up.plan.differs.length} ${up.plan.differs.length === 1 ? 'differs' : 'differ'}` : null].filter(Boolean);
      const total = out.added + out.replaced + out.left;
      const does = !total ? null : out.left ? `Add ${out.added} of ${out.added + out.left}${out.replaced ? `, replace ${out.replaced}` : ''}` : out.replaced ? (out.added ? `Add ${out.added}, replace ${out.replaced}` : `Replace ${out.replaced}`) : `Add ${n(out.added, 'filament')}`;
      const done = () => { st.mineUp = null; };
      brands.appendChild(el('div.mineup', { role: 'group', 'aria-label': 'Upload my filaments' }, [
        el('b', { text: parts.length ? parts.join(' · ') : 'No filaments in that file.' }),
        ...up.plan.differs.map((f) => { const on = up.replace.has(f.name.toLowerCase()); const set = (v) => { up.replace[v ? 'add' : 'delete'](f.name.toLowerCase()); redraw(`.mineup [data-name="${CSS.escape(f.name)}"] [aria-pressed="true"]`); };
          return el('div.updiff', { 'data-name': f.name }, [
            el('span.upname', {}, [el('i.sw' + finishClass({ name: f.name, custom: toEntry(f).custom }), { style: swatchStyle({ name: f.name, custom: toEntry(f).custom }, f.hex), 'aria-hidden': 'true' }), f.name]),
            el('span.track.seg2', { role: 'group', 'aria-label': `${f.name} is here already, and differs` }, [
              el('button.seg.sm' + (on ? '' : '.on'), { type: 'button', text: 'Keep both', 'aria-pressed': String(!on), title: 'Keep yours and add the file’s as a second one, numbered (2)', onclick: () => set(false) }),
              el('button.seg.sm' + (on ? '.on' : ''), { type: 'button', text: 'Replace', 'aria-pressed': String(on), title: 'Yours takes the file’s color, material and finish', onclick: () => set(true) }),
            ]),
          ]); }),
        out.left ? el('p.note', { text: `My filaments holds ${MY_MAX}. ${out.left} of these will not fit.` }) : null,
        up.plan.catalog.length ? el('p.note', { text: `${up.plan.catalog.length === 1 ? '1 is' : `${up.plan.catalog.length} are`} in the built-in list already and ${up.plan.catalog.length === 1 ? 'is' : 'are'} left out: ${up.plan.catalog.slice(0, 4).join(', ')}${up.plan.catalog.length > 4 ? '…' : ''}.` }) : null,
        up.plan.skipped ? el('p.note', { text: `${up.plan.skipped} could not be read and ${up.plan.skipped === 1 ? 'is' : 'are'} left out.` }) : null,
        el('div.upacts', {}, [
          does ? el('button.key.sm.primary', { type: 'button', text: does, onclick: () => { const r = applyImport(storage(), up.plan, [...up.replace]); done(); if (!r.ok) say(myWhy(r.why)); else stage.track('colors:custom:upload'); redraw(r.ok ? '.mineundo button' : '.mineul'); } }) : null,
          el('button.key.sm', { type: 'button', text: does ? 'Cancel' : 'Close', onclick: () => { done(); redraw('.mineul'); } }),
        ].filter(Boolean)),
      ].filter(Boolean)));
    }
    /* THE REMINDER: while the list has changes no file holds. Never a pop-up, never on a timer; Download or Dismiss puts it
       away until the next change. Nothing here claims a backup exists. */
    if (needsBackup(lib) && !st.mineUp) brands.appendChild(el('p.note.minebackup', {}, [
      'Saved in this browser only. Download your filaments so a cleared browser doesn’t lose them. A saved build file keeps only the filaments that build uses. ',
      el('button.link', { type: 'button', text: 'Download', onclick: () => download('.minedl') }), ' ',
      el('button.link.quiet', { type: 'button', text: 'Dismiss', title: 'Hide this until My filaments changes again', onclick: () => { dismissReminder(storage()); redraw('.addown'); } }),
    ]));
    const menuOf = st.mineMenu ? mine.find((it) => it.id === st.mineMenu) : null;
    if (menuOf) {
      brands.appendChild(el('div.minemenu', { role: 'group', 'aria-label': menuOf.name }, [
        el('b', { text: menuOf.name }),
        el('button.key.sm', { type: 'button', onclick: () => { st.mineMenu = null; openForm({ tpu, onPick, own, id: menuOf.id }); } }, [icon('pencil-simple', { size: 14 }), 'Edit']),
        el('button.key.sm', { type: 'button', onclick: () => { const r = duplicateItem(storage(), menuOf.id); st.mineMenu = null; if (!r.ok) say(myWhy(r.why)); redraw('.mineline .mine .sw'); } }, [icon('copy', { size: 14 }), 'Duplicate']),
        el('button.key.sm', { type: 'button', onclick: () => { const r = removeItem(storage(), menuOf.id); st.mineMenu = null; if (!r.ok) say(myWhy(r.why)); else stage.track('colors:custom:delete'); redraw('.mineundo button'); } }, [icon('trash', { size: 14 }), 'Delete']),
      ]));
    }
    if (lib.last) {
      const uses = stage.filamentsInBuild().filaments.filter((f) => f.custom && f.name === lib.last.name).reduce((s, f) => s + f.keys.length, 0);
      const text = lib.last.kind === 'delete' ? `${lib.last.name} deleted.${uses ? ` The ${n(uses, 'part')} that ${uses === 1 ? 'uses' : 'use'} it ${uses === 1 ? 'keeps its' : 'keep their'} color.` : ''}`
        : lib.last.kind === 'edit' ? `${lib.last.name} changed.` : `Added ${lib.last.added}, replaced ${lib.last.replaced}.`;
      brands.appendChild(el('p.note.mineundo', { role: 'status' }, [text, ' ', el('button.link', { type: 'button', text: 'Undo', title: 'Put My filaments back as it was before that change', onclick: () => { const link = st.editLink && st.editLink.rev === lib.rev ? st.editLink : null; const r = undoLast(storage()); if (!r.ok) say(myWhy(r.why)); else if (link) relink(link.now, link.was); st.editLink = null; redraw('.addown'); } })]));
    }

    const seen = new Map(); for (const c of Object.values(p.colors)) if (c && c.name && c.hex && !seen.has(c.name)) seen.set(c.name, c);
    const isTpuFil = (c) => TPU_LABELS.has(c.name) || materialOf(c) === 'TPU';   // a TPU of the visitor's own is TPU too
    const inBuild = [...seen.values()].filter((c) => (!q2 || c.name.toLowerCase().includes(q2)) && isTpuFil(c) === tpu && (mat === 'all' || (materialOf(c) || materialOfName(c.name)) === mat));
    if (inBuild.length) {
      brands.appendChild(el('div.bhead', { text: 'In this build' }));
      brands.appendChild(el('div.swatches', {}, inBuild.map((c) => el('button.sw' + (active === c.name ? '.active' : '') + finishClass(c), { style: swatchStyle(c, c.hex), title: `${c.name} · already in this build`, 'aria-label': c.name, onclick: () => onPick({ label: c.name, hex: c.hex, url: c.url, custom: c.custom }) }))));
    }
    /* A FILAMENT THAT CAME WITH THE BUILD (a shared link, a file, a cleared browser): it is the build's own copy and not in
       this browser's list. One line each offers to keep it; a name the list already has in another color is kept beside it as "(2)". */
    for (const c of inBuild.filter((x) => customOf(x) && !holds(lib, x)).slice(0, 3)) {
      brands.appendChild(el('p.note.minekeep', {}, [`${c.name} came with this build. `, el('button.link', { type: 'button', text: 'Save to my filaments', onclick: () => {
        const f = fromEntry(c); if (!f) return;
        let r = addItem(storage(), f);
        if (!r.ok && r.why === 'name') r = addItem(storage(), { ...f, name: freeName(f.name, readLibrary(storage()).items.map((it) => it.name), true) });
        if (r.ok) stage.track('colors:custom:import');
        say(r.ok ? `${r.item.name} saved to My filaments.` : myWhy(r.why)); redraw('.mineline .mine .sw');
      } })]));
    }
    let any = inBuild.length > 0;
    /* THE BRANDS, ONE ROW EACH, CLOSED (2026-12-07; colors/materials.js brandRows): the pinned brand first and the rest A to
       Z, a closed row showing six of its colours, its filament types as small headings inside it. The list was every
       product line open at once: 216 swatches in one scroll for a case, and a customer still saw "only a couple options".
       Closed rows put every brand on screen; "Show all colors" is the old list in one click, so nothing is further away
       than that. The brand of the filament the part wears starts open. A search opens what it matches, as before.
       ?brands=open starts them all open (the list as it was: the comparison arm, and the suite's default). */
    const lines = filterByMaterial(FILAMENT_DB.filter((b) => /TPU/.test(b.line) === tpu), mat).map((b) => (q2 ? { ...b, colors: b.colors.filter((f) => `${b.brand} ${b.line} ${f.label}`.toLowerCase().includes(q2)) } : b)).filter((b) => b.colors.length);
    const rows = brandRows(lines);
    const wornBrand = active ? (FILAMENT_DB.find((b) => b.colors.some((c) => c.label === active)) || {}).brand : null;
    /* the rows the visitor opened and closed are kept while the page is open, across pickers; but each picker, opened afresh,
       shows the brand of the filament ITS part wears, whatever was closed before (Sol 01a253d0: a kept set hid the worn
       filament of the next part). Closing it again in this opening holds. */
    if (st.brandsOpen && wornBrand && st.brandsFor !== st.pickToken) st.brandsOpen.add(wornBrand);
    st.brandsFor = st.pickToken;
    const isOpen = (r) => (q2 || rows.length === 1 ? true : st.brandsOpen ? st.brandsOpen.has(r.brand) : BRANDS_OPEN || r.brand === wornBrand);   // a list of one brand (the feet's TPU) is simply open
    const again = () => fillBrands(brands, { tpu, active, onPick, mat, own, tail });
    if (rows.length > 1 && !q2) {
      const allOpen = rows.every(isOpen);
      brands.appendChild(el('div.bhead.ball', {}, [
        el('span', { text: 'Brands' }),
        el('button.key.sm.showall', { text: allOpen ? 'Close all' : 'Show all colors', title: allOpen ? 'Close every brand' : `Open every brand: all ${rows.reduce((n, r) => n + r.count, 0)} colors in one list`, 'aria-pressed': String(allOpen), onclick: () => { st.brandsOpen = new Set(allOpen ? [] : rows.map((r) => r.brand)); again(); brands.querySelector('.showall')?.focus({ preventScroll: true }); } }),
      ]));
    }
    for (const r of rows) {
      any = true;
      const open = isOpen(r);
      brands.appendChild(el('button.bhead.toggle.brand', { 'aria-expanded': String(open), 'data-brand': r.brand, title: `${r.brand} · ${n(r.count, 'color')}`, onclick: () => {
        if (!st.brandsOpen) st.brandsOpen = new Set(rows.filter(isOpen).map((x) => x.brand));
        st.brandsOpen[st.brandsOpen.has(r.brand) ? 'delete' : 'add'](r.brand); again();
        [...brands.querySelectorAll('.bhead.brand')].find((x) => x.dataset.brand === r.brand)?.focus({ preventScroll: true });
      } }, [
        el('span.bname', {}, [r.brand, el('i', { text: ` · ${r.count}` }), el('span.mats', {}, r.materials.map((m) => el('span.mat.' + m.toLowerCase(), { text: m, title: m === 'TPU' ? 'TPU: flexible, for the feet' : m })))]),
        open ? null : el('span.bchips', { 'aria-hidden': 'true' }, brandChips(r).map((f) => el('i' + finishClass(f.label).replace(/\.glitter.*$/, ''), { style: `background:${f.hex}` }))),
        el('span.chev', { text: open ? '▾' : '▸' }),
      ].filter(Boolean)));
      if (!open) continue;
      for (const ty of r.types) {
        if (r.types.length > 1) brands.appendChild(el('div.thead', {}, [ty.type, el('i', { text: ` · ${ty.colors.length}` })]));
        brands.appendChild(el('div.swatches', {}, ty.colors.map((f) => el('button.sw' + (active === f.label ? '.active' : '') + (f.pick ? '.pick' : '') + finishClass(f.label), { style: swatchStyle(f.label, f.hex), title: f.label + (f.pick ? (f.pickNote || ' · ★ Used by Jerrari') : ''), 'aria-label': f.label, onclick: () => onPick(f) }))));
      }
    }
    if (!any) brands.appendChild(el('p.note', { text: 'No filaments match.' }));
    if (tail) brands.appendChild(tail);
    pickerSparkle.sync();
  }
  /* WHERE A DESKTOP'S CARD FLOATS: 12 px off the picker's left edge, as a hover hint sits beside its panel (hint.js), level with the
     foot's Buy and its notch pointing there. Never over a card on the stage (the part card a click on the model opens, the shopping
     list, the compare tray, Simplify), the dock, or the panels on the left: a card in its way lifts it clear above, the notch going
     when the Buy is no longer beside it, and where nothing clears (or it would rise past the picker's top) it waits hidden, still
     live, until there is room. Run at renderAll's end and whenever one of those changes size, appears or goes */
  const FLOAT_CLEAR = '#ws-colors, #ws-gallery, #ws-surprise, #ws-partcard, #ws-shop, #ws-tray, #ws-simplify, #ws-dock';
  /* hidden with the keyboard on its ×, the focus goes to the foot's Buy, not to the page (Sol 01a1ad36: a part card or a window that
     leaves it no room hides it under the keyboard); a closed picker takes its own focus with it, as for any of its controls */
  function hideFloat() {
    const had = floatCard.contains(document.activeElement);
    floatCard.hidden = true;
    if (had && floatBuy && floatBuy.isConnected && !picker.hidden) floatBuy.focus({ preventScroll: true });
  }
  function placeFloat() {
    if (!floatCard) return;
    const buy = offer.live && !offer.retired && !picker.hidden && floatBuy && floatBuy.isConnected ? floatBuy : null;
    if (!buy) { hideFloat(); return; }
    floatCard.hidden = false;
    const P = picker.getBoundingClientRect(), B = buy.getBoundingClientRect(), w = floatCard.offsetWidth, h = floatCard.offsetHeight;
    const x = P.left - w - 12, mid = B.top + B.height / 2;
    let y = Math.min(innerHeight - h - 8, mid - h / 2);
    const blocks = [...root.querySelectorAll(FLOAT_CLEAR)].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0 && q.height > 0);
    const hit = () => blocks.find((q) => x < q.right + 8 && x + w > q.left - 8 && y < q.bottom + 8 && y + h > q.top - 8);
    for (let q = hit(), n = 0; q && n < blocks.length; q = hit(), n++) y = q.top - 8 - h - 4;
    if (hit() || y < P.top || x < 8) { hideFloat(); return; }
    floatCard.style.left = `${Math.round(x)}px`; floatCard.style.top = `${Math.round(y)}px`;
    const notch = floatCard.querySelector('.notch'), at = mid - y;
    notch.hidden = at < 16 || at > h - 16;
    notch.style.top = `${Math.round(at - 6)}px`;
  }
  /* the picker on a spool (swapTarget): what it prints, and one pick changes all of it */
  const swapName = (t) => t.names.length === 1 ? short(t.names[0]) : t.names.length ? t.names.map(short).join(' & ') : 'Instruction colour';
  function renderSwap(t) {
    const name = swapName(t);
    const brands = el('div.brands');
    const own = { hex: t.hex, perMove: true, useLabel: 'Save and use on these parts', draft: (entry) => swapLook(t, entry) };
    const renderBrands = () => fillBrands(brands, { tpu: t.feet, active: t.names[0] || null, onPick: swapTo, own });
    picker.append(...[
      el('div.head', {}, [el('h2.h2', {}, [el('b.region', { text: 'Spool' }), ` · ${name}`]), el('button.x', { title: 'Close', 'aria-label': 'Close the picker', onclick: closePicker }, [icon('x', { size: 16 })])]),
      el('p.note.swapnote', {}, [el('i.sw' + glitterClass(t.names.length === 1 ? t.names[0] : null), { style: swatchStyle(t.names.length === 1 ? t.names[0] : null, t.hex), 'aria-hidden': 'true' }), `Prints ${regionWords(t.keys).toLowerCase()}. Pick a filament and all of it takes it, in one undo step.`]),
      el('div.find', {}, [el('input.search', { type: 'search', placeholder: 'Search filaments', value: st.query, 'aria-label': 'Search filaments', oninput: (e) => { st.query = e.target.value; renderBrands(); } })]),   // as the region picker's: in a sheet a bare input shrank to 19 px
      t.feet ? el('p.note.feet', { text: 'The feet print in TPU, the flexible filament, so only TPU is listed.' }) : null,
      brands,
    ].filter(Boolean));
    renderBrands();
    if (t.url) {
      // the region picker's foot, the same buyArea: a plain label (this one still said "· paid link" after 2026-10-24), the
      // offer while it lives, and the one disclosure line
      picker.appendChild(el('div.foot', {}, [buyArea(t.url, `Buy ${name} →`, { name: t.names[0], url: t.url })]));
    }
  }

  /* ---------------- the Chevron strip colours (2026-11-23) ----------------
     Joey: "I want to be able to assign Prusament rPLA colors like we did in our hero and thumbnail render" (live for
     everyone). The spec is docs/redesign/CHEVRON-STRIP-COLOURS.md: one control with three steps that each say what printing
     takes (One colour / Two-tone / Strip mix), 2 to 9 strip colours, a swatch per strip colour with the slicer's F number,
     palettes and Shuffle. It opens in the picker's place, from a Chevron part's Strips chip or the Chevron strips row.
     The step is read from the colours, never stored (chevron-mix.js stripStep). Every step, count and palette change is
     one undo step; a strip colour or the backer picked from the list is an ordinary colour pick. */
  const stripAside = [];   // strip colours set aside this session, by slot number: stepping down sets the top ones aside, stepping up brings them back
  let stripPrevBacker = null;   // the backer before One colour made it strip colour 1's filament: Two-tone brings it back
  const byLabel = new Map(FILAMENT_DB.flatMap((b) => b.colors.map((c) => [c.label, c])));
  const filOf = (label) => { const c = byLabel.get(label); return c ? { name: c.label, hex: c.hex, url: c.url } : null; };
  // the strip palettes: js/chevron-mix.js STRIP_PALETTES (named catalog filaments; test/chevron-mix.test.mjs checks them)
  const sameFil = (a, b) => !!filamentId(a) && filamentId(a) === filamentId(b);
  const stripState = () => { const S = stage.stripInfo(st.sel ? st.sel.id : null); return { S, slots: S.slots, backer: S.backer, step: stripStep(S.slots, S.backer) }; };
  const stepWord = (step, nslots) => step === 'one' ? 'One colour' : step === 'two' ? 'Two-tone' : `${nslots} colours`;
  function openStrips() { st.pickToken = (st.pickToken || 0) + 1; st.strips = true; st.key = null; st.swap = null; st.query = ''; st.mat = 'all'; st.stripSel = 1; st.stripMore = stripState().slots.length > 5; renderAll(); if (phone) phone.open(picker); }
  function commitStrips(slots, backer) { commitColors('strips', () => stage.setStrips({ slots, backer })); }
  const colorMaterialOf = (b, c) => (lineMaterials(b.line).length <= 1 ? lineMaterials(b.line)[0] : wordMaterial(`${c.name} ${c.label}`));
  /* a new strip colour, in the spec's fill order: a filament already in this build, else the catalog (the rPLA line first),
     never one that looks almost like a colour already there (CIEDE2000 under 10, the Surprise me rule) */
  function nextStripFilament(taken) {
    const used = taken.filter((f) => f && f.hex);
    const far = (f) => used.every((u) => !sameFil(u, f) && dE(u.hex, f.hex) >= 10);
    for (const f of stage.filamentsInBuild().filaments) { if (TPU_LABELS.has(f.name) || materialOfName(f.name) === 'PETG') continue; const g = { name: f.name, hex: f.hex, url: f.url }; if (far(g)) return g; }
    const lines = [...FILAMENT_DB.filter((b) => b.line === 'rPLA'), ...FILAMENT_DB.filter((b) => b.line !== 'rPLA')];
    for (const b of lines) {
      if (/TPU/.test(b.line)) continue;
      for (const c of b.colors) { if (colorMaterialOf(b, c) !== 'PLA') continue; const g = { name: c.label, hex: c.hex, url: c.url }; if (far(g)) return g; }
    }
    return null;
  }
  /* the ladder (the spec's table): One colour puts the backer in strip colour 1's filament; Two-tone keeps a backer that
     differs, else brings back the one One colour replaced, else the first filament in the build unlike strip colour 1;
     Strip mix brings back the strip colours set aside, else adds one (from Two-tone, the backer's filament). Stepping down
     sets strip colours 2..n aside. */
  function setStep(step) {
    const { slots, backer, step: was } = stripState();
    if (step === was) return;
    stage.track('strips:step:' + (step === 'two' ? 'twotone' : step));
    const s1 = slots[0];
    if (step !== 'mix') slots.slice(1).forEach((f, i) => { stripAside[i + 2] = f; });
    if (step === 'one') {
      if (!sameFil(backer, s1)) stripPrevBacker = backer;
      commitStrips([s1], { ...s1 });
      say('One colour · the backer is strip colour 1’s filament.');
    } else if (step === 'two') {
      let b = backer;
      if (sameFil(b, s1)) b = stripPrevBacker && !sameFil(stripPrevBacker, s1) ? stripPrevBacker : (nextStripFilament([s1]) || filOf('Panchroma Black'));
      commitStrips([s1], b);
    } else {
      const back = [];
      for (let i = 2; i <= MAX_STRIPS && stripAside[i]; i++) back.push(stripAside[i]);
      const add = back.length ? back : [was === 'two' && !sameFil(backer, s1) ? backer : nextStripFilament([s1, backer])].filter(Boolean);
      commitStrips([s1, ...add]);
      if (!back.length && !st.mixSeen) { st.mixSeen = true; say('From here, colours change inside every strip layer, so a strip mix needs a printer that switches filament by itself: an MMU, an AMS or several tool heads.'); }
    }
  }
  function setCount(nNew) {
    const { slots, backer } = stripState();
    if (nNew === slots.length) return;
    stage.track('strips:count:' + nNew);
    let next = slots.slice();
    if (nNew < next.length) { next.slice(nNew).forEach((f, i) => { stripAside[nNew + 1 + i] = f; }); next = next.slice(0, nNew); }
    else while (next.length < nNew) {
      const i = next.length + 1, kept = stripAside[i];
      const f = kept && !next.some((g) => sameFil(g, kept)) ? kept : nextStripFilament([...next, backer]);
      if (!f) break;
      next.push(f);
    }
    commitStrips(next);
  }
  /* a strip colour or the backer from the list. Picking a filament another strip colour already has swaps the two, so a
     mix never loses a colour to a duplicate by accident */
  function pickStrip(f) {
    const fil = { name: f.label || f.name, hex: f.hex, url: f.url };
    const { slots } = stripState();
    if (st.stripSel === 'backer') { commitColors('color', () => stage.setStrips({ backer: fil })); return; }
    const i = st.stripSel - 1, next = slots.slice();
    const j = next.findIndex((g, q) => q !== i && sameFil(g, fil));
    if (j >= 0 && !sameFil(next[i], fil)) { next[j] = next[i]; next[i] = fil; commitColors('color', () => stage.setStrips({ slots: next })); say(`Swapped strip colours ${i + 1} and ${j + 1}.`); return; }
    next[i] = fil;
    commitColors('color', () => stage.setStrips({ slots: next }));
  }
  function applyStripPalette(pal0) {
    /* a backer already in a filament that looks like the palette's (another brand's black) stays, and stands in for it
       among the strips too: the palette brings its colours, not a second black spool */
    const cur = stripState().backer, want = pal0.backer ? filOf(pal0.backer) : null;
    const keep = want && cur && cur.name && dE(cur.hex, want.hex) < 10 ? { name: cur.name, hex: cur.hex, url: cur.url } : null;
    const strips = pal0.strips.map((l) => (keep && l === pal0.backer ? keep : filOf(l))).filter(Boolean);
    if (strips.length < 2) return;
    stage.track('strips:palette:' + pal0.id);
    commitStrips(strips, want ? (keep || want) : undefined);
    st.stripSel = 1; st.stripMore = strips.length > 5;
    say(`${pal0.name} strips · Undo to go back.`);
  }
  /* the build's own filaments as strip colours: every one it prints in but the backer and TPU, up to 9 */
  function buildStripColours(backer) {
    return stage.filamentsInBuild().filaments.filter((f) => !TPU_LABELS.has(f.name) && !sameFil(f, backer)).slice(0, MAX_STRIPS).map((f) => ({ name: f.name, hex: f.hex, url: f.url }));
  }
  function shuffleStrips() {
    stage.track('strips:shuffle');
    const cur = store.state.stripSeed || 1;
    let s = cur;
    while (s === cur) s = 1 + Math.floor(Math.random() * 0xFFFFFFFE);
    store.flush(); store.commit((state) => { state.stripSeed = s; }, 'strips'); store.flush();
    say('New strip arrangement · Undo to go back.');
  }
  // a radio group's arrow keys: the next or previous option is chosen and takes the focus, as a native radio group does
  const radioKeys = (e) => {
    const k = e.key; if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(k)) return;
    e.preventDefault();
    const opts = [...e.currentTarget.parentElement.querySelectorAll('[role=radio]:not([disabled])')];
    const i = opts.indexOf(e.currentTarget), to = opts[(i + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length];
    st.focusStrip = to.dataset.v; to.click();
  };
  /* the Colors list's row for the strips as a set: its swatches, the step and the parts */
  function stripsRow(SI) {
    const step = stripStep(SI.slots, SI.backer);
    return el('button.crow.key.stripsrow' + (st.strips ? '.on' : ''), { title: 'Strip colours: one colour, two-tone or a mix of up to 9', onclick: openStrips }, [
      el('span.sws', {}, SI.slots.slice(0, 5).map((f) => el('i.sw' + finishClass(f.name), { style: swatchStyle(f.name, f.hex) }))),
      el('span.lbl', {}, [el('b', { text: 'Chevron strips' }), el('span.cnt', { text: ` ×${SI.parts}` })]),
      el('span.fil', { text: SI.on ? stepWord(step, SI.slots.length) : 'Instruction colour' }),
    ]);
  }
  function renderStrips() {
    const { S, slots, backer, step } = stripState();
    const nS = slots.length;
    if (st.stripSel !== 'backer' && !(st.stripSel >= 1 && st.stripSel <= nS)) st.stripSel = 1;
    const fnum = fNumbers(slots, backer), need = filamentsAtOnce(slots, backer);
    const body = el('div.sbody');
    picker.append(
      el('div.head', {}, [el('h2.h2', {}, [el('b.region', { text: 'Strip colours' }), ` · ${n(S.parts, 'Chevron part')}`]), el('button.x', { title: 'Close', 'aria-label': 'Close strip colours', onclick: closePicker }, [icon('x', { size: 16 })])]),
      body,
    );
    // the ladder: three steps, each saying what printing it takes
    const STEPS = [['one', 'One colour', 'any printer'], ['two', 'Two-tone', 'one filament change'], ['mix', 'Strip mix', 'switches filament by itself']];
    body.appendChild(el('div.sladder', { role: 'radiogroup', 'aria-label': 'How the strips print' }, STEPS.map(([id, t, sub]) => el('button.sstep' + (step === id ? '.on' : ''), {
      role: 'radio', 'aria-checked': String(step === id), tabindex: step === id ? '0' : '-1', 'data-v': id, onclick: () => setStep(id), onkeydown: radioKeys,
    }, [el('b', { text: t }), el('span', { text: sub })]))));
    // the count, in a mix: [2] [3] [4] [5] [More], or [‹] [6] [7] [8] [9]
    if (step === 'mix') {
      const nums = st.stripMore ? [6, 7, 8, 9] : [2, 3, 4, 5];
      const opt = (v) => el('button.scount' + (nS === v ? '.on' : ''), { role: 'radio', 'aria-checked': String(nS === v), 'aria-label': `${v} strip colours`, tabindex: nS === v || (!nums.includes(nS) && v === nums[0]) ? '0' : '-1', 'data-v': 'c' + v, text: String(v), onclick: () => setCount(v), onkeydown: radioKeys });
      const flip = st.stripMore
        ? el('button.scount.more', { text: '‹', 'aria-label': 'Fewer strip colours: 2 to 5', onclick: () => { st.stripMore = false; st.focusStrip = 'c5'; renderPicker(); } })
        : el('button.scount.more', { text: 'More', 'aria-label': 'More strip colours: 6 to 9', onclick: () => { st.stripMore = true; st.focusStrip = 'c6'; renderPicker(); } });
      body.appendChild(el('div.scounts', { role: 'radiogroup', 'aria-label': 'Strip colours' }, st.stripMore ? [flip, ...nums.map(opt)] : [...nums.map(opt), flip]));
      if (st.stripMore) body.appendChild(el('p.note', { text: `Most strip colours: ${MAX_STRIPS} · the smallest faceplate (1W-0.5H) has 10 strips, so all ${MAX_STRIPS} can show. Each extra colour adds filament changes in every strip layer.` }));
    }
    // what it takes
    const takes = step === 'one' ? 'Prints in one filament, on any printer.'
      : step === 'two' ? 'One filament change where the backer starts: the first layer above 2.0 mm (2.2 mm with 0.2 mm layers), on any printer that can pause for it.'
        : `${n(nS, 'strip colour')} with this backer: ${need} filaments at once. It needs a printer that switches filament by itself, such as one with an MMU, an AMS or several tool heads.`;
    body.appendChild(el('p.note.takes', { role: 'status', 'aria-live': 'polite', text: takes }));
    if (S.others) body.appendChild(el('p.note', { text: `The backer and strip colour 1 also colour ${n(S.others, 'other faceplate-shaped part')} in this build.` }));
    if (S.own) body.appendChild(el('p.note', { text: `Mix on ${S.parts - S.own} of ${S.parts} Chevron parts · ${S.own} ${S.own === 1 ? 'has its' : 'have their'} own colour.` }));
    // the swatches: Strip 1 .. Strip n | Backer, each with its F number
    const sw = (sel, f, label, fn) => el('button.sslot' + (st.stripSel === sel ? '.on' : ''), { 'aria-pressed': String(st.stripSel === sel), 'aria-label': `${label}: ${f.name || 'instruction colour'}`, title: `${label}: ${f.name || 'instruction colour'} · pick its filament below`, onclick: () => { st.stripSel = sel; renderPicker(); } }, [
      el('i.sw' + finishClass(f.name), { style: swatchStyle(f.name, f.hex) }), el('span.snm', { text: label }), ...String(fn).split(' = ').map((t, i) => el('span.fnum', { text: i ? '= ' + t : t })),   // "F1 = backer" on two lines: a swatch is 55 px wide
    ]);
    body.appendChild(el('div.sslots', {}, [
      ...slots.map((f, i) => sw(i + 1, f, nS > 1 ? `Strip ${i + 1}` : 'Strips', fnum[i] === 1 ? 'F1 = backer' : `F${fnum[i]}`)),
      sw('backer', backer, 'Backer', 'F1'),
    ]));
    // the notes a mix needs: a duplicate counts once, look-alikes, the finish the preview draws
    if (step === 'mix') {
      const ids = slots.map(filamentId);
      const dup = ids.findIndex((id, i) => ids.indexOf(id) !== i);
      if (dup >= 0) body.appendChild(el('p.note.warn', { text: `Strip colours ${ids.indexOf(ids[dup]) + 1} and ${dup + 1} are the same filament · it counts once.` }));
      let alike = null;
      for (let i = 0; i < nS && !alike; i++) for (let j = i + 1; j < nS && !alike; j++) if (ids[i] !== ids[j] && dE(slots[i].hex, slots[j].hex) < 10) alike = `Strip colours ${i + 1} and ${j + 1} look almost alike.`;
      if (alike) body.appendChild(el('p.note.warn', { text: alike }));
      /* each strip draws its own silk or plain finish (main.js mixMatFor, 2026-11-23); glitter is still strip colour 1's, on every
         strip or on none, so only a mix that glitters in part says so (the catalog's family, not the swatch class's flake tint) */
      const glit = new Set(slots.map((f) => finishOfLabel(f.name) === 'glitter'));
      if (glit.size > 1) body.appendChild(el('p.note', { text: 'Glitter shows as strip colour 1’s in the preview: on every strip or on none.' }));
    }
    // palettes and Shuffle
    const own = buildStripColours(backer);
    const palBtn = (name, title, hexes, on, dis = false) => el('button.spal', { title, disabled: dis, onclick: on }, [el('span.sws', {}, hexes.slice(0, 6).map((h) => el('i', { style: `background:${h}` }))), el('span', { text: name })]);
    body.appendChild(el('div.spals', {}, [
      ...STRIP_PALETTES.filter((pp) => !pp.group).map((pp) => palBtn(pp.name, pp.title, pp.strips.map((l) => (filOf(l) || {}).hex || '#888888'), () => applyStripPalette(pp))),
      palBtn('This build’s colours', own.length >= 2 ? `The ${own.length} filaments this build already prints in, as strip colours` : 'Needs two filaments in the build besides the backer', own.map((f) => f.hex), () => { stage.track('strips:palette:build'); commitStrips(own); st.stripSel = 1; st.stripMore = own.length > 5; say('This build’s colours on the strips · Undo to go back.'); }, own.length < 2),
    ]));
    /* POPULAR COMBOS (2026-11-23): the most liked Coolors palettes as named filaments (chevron-mix.js), behind a disclosure so the
       panel's own palettes stay short; open or shut is remembered for the session */
    const popular = STRIP_PALETTES.filter((pp) => pp.group === 'popular');
    if (popular.length) {
      body.appendChild(el('button.spopular', { 'aria-expanded': String(!!st.popOpen), onclick: () => { st.popOpen = !st.popOpen; renderPicker(); } }, [el('span', { text: `Popular combos · ${popular.length}` }), el('span.chev', { text: st.popOpen ? '▾' : '▸' })]));
      if (st.popOpen) {
        body.appendChild(el('p.note', { text: 'The most liked palettes on Coolors, each colour matched to the nearest filament you can buy.' }));
        body.appendChild(el('div.spals', {}, popular.map((pp) => palBtn(pp.name, pp.title, pp.strips.map((l) => (filOf(l) || {}).hex || '#888888'), () => applyStripPalette(pp)))));
      }
    }
    if (step === 'mix') body.appendChild(el('button.key.sm.shuffle', { title: 'Every Chevron part rolls new strips in the same colours', onclick: shuffleStrips }, [icon('arrow-clockwise', { size: 14 }), 'Shuffle strips']));
    // what a buyer gets
    if (step === 'mix' && S.part) {
      const links = stage.partInfo(S.part.id)?.links || [];
      body.appendChild(el('p.note.buyer', {}, [
        `The planner’s arrangement is a guide. In the slicer you give each strip its filament: ${S.part.strips} strips on this ${S.part.size}${S.part.door ? ' door' : ''}. The Chevron files are Club files, also for sale.`,
        links[0] ? el('a', { href: links[0].url, target: '_blank', rel: 'noopener', text: ` ${links[0].label || 'Chevron files'} ↗` }) : null,
      ]));
    }
    // the filament list, for the swatch being edited
    const selF = st.stripSel === 'backer' ? backer : slots[st.stripSel - 1];
    const selName = st.stripSel === 'backer' ? 'Backer' : nS > 1 ? `Strip colour ${st.stripSel}` : 'Strip colour';
    body.appendChild(el('p.note.editing', {}, [el('b', { text: selName }), ` · ${selF && selF.name ? short(selF.name) : 'instruction colour'}`]));
    body.appendChild(el('div.find', {}, [el('input.search', { type: 'search', placeholder: 'Search filaments', value: st.query, 'aria-label': 'Search filaments', oninput: (e) => { st.query = e.target.value; renderBrands(); } })]));
    const brands = el('div.brands');
    body.appendChild(brands);
    const renderBrands = () => fillBrands(brands, { tpu: false, active: selF ? selF.name : null, onPick: pickStrip, mat: 'all' });
    renderBrands();
    if (selF && selF.url) picker.appendChild(el('div.foot', {}, [buyArea(selF.url, `Buy ${short(selF.name)} →`, selF)]));
    if (st.focusStrip) { const f = picker.querySelector(`[data-v="${st.focusStrip}"]`); st.focusStrip = null; if (f) f.focus(); }
  }

  /* ---------------- the part card on the stage ---------------- */
  const card = el('div.glass', { id: 'ws-partcard', role: 'dialog', 'aria-label': 'Part', hidden: true });
  root.appendChild(card);
  function renderCard() {
    const sel = st.sel;
    card.replaceChildren();
    if (!sel || st.shop || st.tray || st.simp) { card.hidden = true; return; }   // the shopping list, the compare tray or Simplify takes the card's place while it is open (Astra)
    card.hidden = false;
    const info = stage.partInfo(sel.id);
    if (!info) { card.hidden = true; return; }
    const primary = info.primaryKey; const w = worn(primary);
    const total = (stage.keysInBuild().find((k) => k.key === info.type) || {}).count || info.qty;
    const ownPick = info.owner != null ? stage.overrideFor(info.owner, primary) : null;
    const unitIdx = info.owner != null ? store.state.placed.findIndex((p) => p.id === info.owner) + 1 : 0;
    card.append(
      el('div.chead', {}, [
        el('span.sw' + finishClass(ownPick ? (ownPick.name || ownPick.label) : w && w.name), { style: swatchStyle(ownPick ? (ownPick.name || ownPick.label) : w && w.name, ownPick ? ownPick.hex : stage.activeHex(primary)) }),
        el('div.col', {}, [el('b', { text: info.label }), el('span.meta', { text: `${info.qty} of this size · ${n(total, TYPE_PLURAL[info.type] ? TYPE_PLURAL[info.type].replace(/s$/, '') : info.type.toLowerCase(), TYPE_PLURAL[info.type] || info.type.toLowerCase() + 's')} in the build${unitIdx ? ` · unit ${unitIdx}` : ''} · ${info.locked ? 'bought, not printed' : ownPick ? `${ownPick.name} (this ${unitWord()}’s own)` : w ? w.name : 'instruction colour'}` })]),
        el('button.x', { title: 'Deselect', 'aria-label': 'Deselect', onclick: () => stage.setSelected(null) }, [icon('x', { size: 16 })]),
      ]),
    );
    if (!info.locked) {
      const chips = el('div.chips');
      const chip = (label, key) => { const ov = info.owner != null ? stage.overrideFor(info.owner, key) : null; chips.appendChild(el('button.zchip' + (st.key === key ? '.on' : '') + (ov ? '.own' : ''), { title: ov ? `${label} · this ${unitWord()}’s own colour (${ov.name})` : `Pick a filament for the ${label.toLowerCase()}`, onclick: () => openPicker(key) }, [el('i', { style: `background:${ov ? ov.hex : stage.activeHex(key)}` }), label, ov ? el('span.tag', { text: 'OWN' }) : null])); };
      /* a Chevron part's two regions are its backer and its strips (2026-11-23): Backer picks the body's filament as Body does,
         Strips opens the Strip colours panel (one colour, two-tone or a mix) */
      if (stage.isStripPart?.(sel.id)) {
        chip('Backer', info.type);
        const S = stage.stripInfo(sel.id), hexes = S.slots.map((f) => f.hex);
        const fill = hexes.length > 1 ? `linear-gradient(90deg, ${hexes.map((h, i) => `${h} ${Math.round(i / hexes.length * 100)}% ${Math.round((i + 1) / hexes.length * 100)}%`).join(', ')})` : hexes[0];
        chips.appendChild(el('button.zchip.strips' + (st.strips ? '.on' : ''), { title: 'Strip colours: one colour, two-tone or a mix of up to 9', onclick: openStrips }, [el('i', { style: `background:${fill}` }), 'Strips', hexes.length > 1 ? el('span.tag', { text: String(S.k) }) : null]));
        for (const z of info.zones) if (z !== 'FACE') chip(ZONE_LABEL(z), `${info.type}:${z}`);
      } else {
        chip('Body', info.type);
        for (const z of info.zones) chip(ZONE_LABEL(z), `${info.type}:${z}`);
      }
      card.appendChild(chips);
    }
    const acts = el('div.cacts');
    if (info.links && info.links.length) acts.appendChild(el('a.key.sm', { href: info.links[0].url, target: '_blank', rel: 'noopener', text: `${info.links[0].label || 'Download'} ↗` }));
    if (info.owner != null && info.type === 'Drawer' || (info.owner != null && info.ridesDrawer)) acts.appendChild(el('button.key.sm', { text: 'Open the drawer', onclick: () => stage.peekUnit(info.owner, { pills: false }) }));   // no inside sizes here: they are Build's (Joey 2026-10-27)
    if (acts.children.length) card.appendChild(acts);
  }

  /* ---------------- toolbar, dock, the shopping list ---------------- */
  const bar = toolbar(stage, { history: { undo: () => store.undo(), redo: () => store.redo(), get canUndo() { return store.canUndo; }, get canRedo() { return store.canRedo; } },
    reset: () => { if (room) { if (room.handle) room.handle.recenter(); return; } stage.resetView(); },
    backdrop: ROOM_FLAG ? { get: () => (st.room ? 'room' : 'neutral'), set: (v) => setRoom(v === 'room') } : null });   // with the room on, Reset view returns to the room's shot; while it loads, nothing (its entrance places the camera; the stage's preset would fly out of the room: Terra 01a16b56)
  root.appendChild(bar.el);
  syncBar = bar.sync;
  const dock = el('footer.glass', { id: 'ws-dock' });
  root.appendChild(dock);
  /* the one filament count (the Colors plan's decision D2): what this build prints in, from the stage, so the Dock, the
     shopping list and a look's Shop list agree - bought hardware never counts; the label text and stripes do */
  function renderDock() {
    const p = pal(); const fc = p.on ? stage.filamentsInBuild() : null;
    const count = fc ? fc.count : 0;
    const s = stage.buildSize?.(); const dims = s ? `${Math.round(s.x)} × ${Math.round(s.y)} × ${Math.round(s.z)}` : '';
    dock.replaceChildren(
      el('button.status.stack', { title: count ? 'Filaments in this build · the shopping list' : 'No filament picked yet', disabled: !count, onclick: () => { if (st.shop) { st.shop = false; renderShop(); renderCard(); } else openShop(); } }, [el('span.stacks', {}, (fc ? [...fc.filaments, ...fc.unpicked] : []).slice(0, 6).map((f) => el('i', { style: `background:${f.hex}` }))), count ? `${n(count, 'filament')} · Shop` : 'Instruction colors']),
      el('div.group', {}, [el('span.big', { text: String(store.state.placed.length) }), el('span.unit-lbl', { text: 'units' })]),
      el('div.group', {}, [el('span.big', { text: dims }), el('span.unit-lbl', { text: 'mm' })]),
      /* THE SHOWCASE (Joey 2026-10-26: "in the color tab, we should somehow also work in the final scene but call it
         something else, like that way after selecting your colors and stuff you can also view it in this way"): the final
         scene, in these colours, opened from here and back here on its Back (assemble.js THE SHOWCASE). In the dock since
         2026-11-01 (Joey, of making it easier to find: "Yeah all 3"), with its one-time hint over it. NO PARTS LIST BUTTON (Joey,
         the same day: "I just want to not have the get parts list button while in color"): the Showcase is the dock's one orange
         thing, watched or not, and Parts is the tab. With no room to show (?done=off) the dock keeps its button */
      ...(ROOM_FLAG ? [el('div.showcase-at', {}, [
        ...(st.scHint ? [el('button.showcase-hint', { onclick: () => goShowcase() }, ['See it in the room', icon('play', { fill: true, size: 12 })])] : []),
        el('button.cta.showcase', { title: 'Watch your build in its colours, in the room, the way the final scene shows it · Esc comes back here', onclick: () => goShowcase() }, [icon('play', { fill: true, size: 18 }), 'Showcase']),
      ])] : [el('button.cta', { onclick: () => ctx.switchTo('parts') }, ['Get parts list', icon('arrow-right', { size: 20 })])]),
    );
  }
  /* THE HINT, once a browser, after a visitor's second colour (Joey 2026-11-01): a look at the room is the natural next thing. Played
     or not wanted, it stays played; a storage that throws (a private window) reads as played, so it never repeats on every load */
  function showcaseHint() {
    if (!ROOM_FLAG) return;
    if (phone && (st.key || st.swap)) { st.scHintDue = true; return; }   // a phone's picker is a sheet over the dock: seen only once it closes
    const s = storage();
    try { if (!s || s.getItem(SHOWCASE_HINT_KEY) === '1') return; s.setItem(SHOWCASE_HINT_KEY, '1'); } catch { return; }
    st.scHint = true; renderDock();
    setTimeout(() => { st.scHint = false; if (!signal.aborted) renderDock(); }, (debug && window.__SHOWCASE_HINT_MS__) || SHOWCASE_HINT_MS);
  }
  /* THE SHOWCASE STARTS ITSELF (Joey 2026-11-01): after two minutes with no input, nothing open, the page in view; once a visit. A
     desktop on High or Very High, for now: a phone has the button. Never under reduced motion. Any input ends it and comes back
     here (assemble.js). The clock starts over when the page comes back into view: time away is not idle time in front of it. */
  const autoMs = () => (debug && window.__SHOWCASE_IDLE_MS__) || 120000;   // read at each arming: a check shortens it once the page has settled
  let autoTimer = 0;
  const autoAllowed = () => ROOM_FLAG && !phone && !(ctx.memo && ctx.memo.showcaseAutoDone) && matchMedia('(hover: hover) and (pointer: fine)').matches
    && !matchMedia('(prefers-reduced-motion: reduce)').matches && ((debug && window.__SHOWCASE_ANY_TIER__) || ['high', 'veryhigh'].includes(stage.quality)) && store.state.placed.length > 0;   // the hook: a software rasteriser's check draws at Fast, its High being too slow for the runner (e2e showcaseKit)
  const nothingOpen = () => !(st.key || st.swap || st.sel || st.gallery || st.detail || st.tray || st.surprise || st.simp || st.shop || st.saving) && !/^(input|select|textarea)$/i.test(document.activeElement?.tagName || '');
  function autoArm() {
    clearTimeout(autoTimer);
    if (!signal.aborted) autoTimer = setTimeout(autoFire, autoMs());
  }
  function autoFire() {
    if (document.hidden || !nothingOpen() || !autoAllowed()) { autoArm(); return; }
    ctx.memo.showcaseAutoDone = true;
    goShowcase(true);
  }
  const shop = el('div.glass', { id: 'ws-shop', role: 'dialog', 'aria-label': 'Filaments in this build', hidden: true });
  root.appendChild(shop);
  /* the one way the shopping list opens (the Dock's filament stack, the summary's Review filaments): on a phone it is a
     floating card over the collapsed handles, and an open sheet (13) covers it, so the sheets step down first. The Dock's
     path had this since the phone check (2026-10-17); Review filaments, added by step 6 on the desktop, opened the list
     under the Colors sheet, which is up on arrival: the tap seemed to do nothing (the phone journey, 2026-10-19) */
  function openShop() { st.shop = true; if (phone) phone.collapse(); renderShop(); renderCard(); }
  function renderShop() {
    if (!st.shop) { shop.hidden = true; return; }
    const fc = stage.filamentsInBuild();   // the build's own filaments: only the regions the build has, never bought hardware
    shop.hidden = false;
    shop.replaceChildren(
      el('div.ihead', {}, [el('b', { text: 'Filaments in this build' }), el('button.x', { 'aria-label': 'Close', onclick: () => { st.shop = false; renderShop(); renderCard(); } }, [icon('x', { size: 16 })])]),
      ...filamentRows(fc),
      disclosure(fc),
      // the summary's "Review filaments" lands here (step 6): appearance is one question, suitability another (the plan)
      el('p.note', { text: 'Looks only: whether a filament suits a part (strength, heat, flex, the printer) is a separate question.' }),
    );
  }

  /* ---------------- layout ---------------- */
  const narrow = () => innerWidth < 1280;
  const phone = isPhone() ? phoneChrome(root, { ...ctx, active: 'colors', soon }, { panels: [
    { el: panel, title: 'Colors', open: !back || back.sheetUp },
    // the handle stands in for the picker's own title row on a phone (app.css hides that row), so it says what the row
    // said - the unit's number, the spool's filament - and carries the close
    { el: picker, title: () => st.strips ? 'Strip colours' : st.key ? `${regionOf(st.key)} · ${st.scope === 'unit' ? `this ${unitWord()}${unitNo()}` : typePlural(st.key)}` : st.swap ? `Spool · ${swapName(st.swap)}` : 'Filament', badge: offerBadge, close: () => closePicker() },
    { el: gallery, title: () => st.detail ? st.detail.name : 'Looks' },
    { el: tray, title: () => `Compare · ${trayLooks.length} of ${TRAY_MAX}` },
    { el: sur, title: () => st.owning ? 'Filaments I own' : 'Find your next look' },
    { el: simp, title: 'Simplify' },
  ] }) : null;
  if (phone) phone.onLayout(safe);
  /* the gallery never moves the safe area (the plan: a change refits the camera, and a hovered look must be judged on a
     still model); on the phone the sheet manager's heights already include an open sheet */
  /* the open tray lifts the safe area's floor ONCE, when it opens (the stage refits only a camera the visitor has not taken);
     a flip never calls this, so the camera stays where the visitor left it between finalists (step 4) */
  /* on a phone the part card sits over the handles, and the model above it (Joey 2026-10-27, on his S23: Open the drawer
     opened the drawer behind the card) - unless that leaves the model less than 120 px, where the handles' line stands */
  function phoneBottom() {
    const b = phone.bottom(); if (card.hidden) return b;
    const r = card.getBoundingClientRect(), under = Math.round(innerHeight - r.top) + 8;
    return r.height && under > b && innerHeight - phone.top() - under >= 120 ? under : b;
  }
  function safeArea() { if (phone) { stage.setSafeArea({ left: phone.left(), right: phone.right(), top: phone.top(), bottom: phoneBottom() }); return; } stage.setSafeArea({ left: 304 + 28, right: (st.key || st.strips ? 324 : 0) + 28, top: narrow() ? 134 : 90, bottom: st.tray ? 118 + 200 : 118 }); }
  function safe() { safeArea(); if (room && room.handle) room.handle.refit(); }   // the room's shot follows the free region too (the picker opening narrows it)
  function renderAll() { renderPanel(); renderGallery(); renderTray(); renderSurprise(); renderSimplify(); renderPicker(); renderCard(); renderDock(); renderShop(); bar.sync(); if (phone) phone.refresh(); safe(); placeFloat(); }
  addEventListener('resize', safe, { signal });
  if (floatCard) {   // the floating card follows the window, the picker, and the cards it keeps clear of as they come and go (placeFloat)
    addEventListener('resize', placeFloat, { signal });
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => placeFloat());
      for (const e of [picker, ...root.querySelectorAll(FLOAT_CLEAR)]) ro.observe(e);
      signal.addEventListener('abort', () => ro.disconnect());
    }
  }
  for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) document.addEventListener(type, autoArm, { signal, passive: true, capture: true });
  document.addEventListener('visibilitychange', autoArm, { signal });
  signal.addEventListener('abort', () => clearTimeout(autoTimer));
  autoArm();
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && st.form) { e.preventDefault(); closeForm(); return; }   // from its fields too: Escape is the form's Back
    const tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (e.key === '\\') { root.hidden = !root.hidden; return; }
    if (e.key === 'Escape') {
      if (st.detail) { st.detail = null; stage.endPreview?.(); renderGallery(); if (phone) phone.refresh(); return; }
      if (st.gallery) { closeGallery(); return; }
      if (st.surprise) { if (st.owning) { leaveOwned(); renderSurprise(); if (phone) phone.refresh(); return; } closeSurprise(); return; }
      if (st.simp) { closeSimplify(); return; }
      if (st.tray) { closeTray(); return; }
      if (st.shop) { st.shop = false; renderShop(); renderCard(); return; }
      if (st.key) { closePicker(); return; }
      stage.setSelected(null); return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) store.redo(); else store.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); store.redo(); }
  }, { signal });

  /* ---------------- stage ---------------- */
  const steps = stage.manifest?.steps?.length ?? 0;
  if (steps && stage.cur !== steps) stage.goTo(steps, { animate: false });
  stage.setDims(false);
  if (!pal().on && Object.keys(pal().colors).length) commitColors('colors-on', () => stage.setUseCustom(true));   // the tab's job is the visitor's colours
  renderAll();
  if (st.room) enterRoom();   // a remembered Room choice comes back with the workspace
  else if (back) {   // Neutral has no entrance to land the camera: put it back here
    const { position: p, target: t, fov } = back.cam;
    stage.camera.position.set(p.x, p.y, p.z); stage.controls.target.set(t.x, t.y, t.z); stage.camera.fov = fov; stage.camera.updateProjectionMatrix(); stage.controls.update(); stage.invalidateFrame();
  }
  if (back) panel.scrollTop = back.scroll;
  /* ARRIVING TO CHANGE ONE PART'S COLOUR (the Parts tab's filament flow, 2026-12-07: a part's card offers "Change colour"):
     its region's picker opens, when the build has that region and it takes a filament */
  const openKey = ctx.memo && ctx.memo.colorsOpenKey;
  if (openKey) { ctx.memo.colorsOpenKey = null; if (stage.keysInBuild().some((k) => k.key === openKey && !k.locked)) openPicker(openKey); }

  return {
    onQuality(tier) { if (room && room.handle) room.handle.onQuality(tier); },   // the room re-aims its lights after the tier's rig reset
    onSelect(sel) {
      st.sel = sel; if (sel) { const info = stage.partInfo(sel.id); if (info && !info.locked) { st.key = info.primaryKey; st.swap = null; } if (!info || info.owner == null) st.scope = 'all'; }
      /* on a phone a tapped part answers with its card (over the collapsed handles) and the picker's handle, named after
         the region; a tap on a chip or the handle opens the picker. An open sheet covers both (13 over 12), so the sheets
         step down, as Build's inspector does - unless the picker itself is the open sheet: a visitor picking colours taps
         part after part, and the picker follows the tap (the phone journey, 2026-10-19: with the Colors sheet up on
         arrival, a tap on the model lit the part and showed nothing else) */
      if (phone && sel && !phone.isOpen(picker)) phone.collapse();
      renderAll();
    },
    unmount() { if (window.__GEN2_SPOOL_TAP__ === openSwap) delete window.__GEN2_SPOOL_TAP__; leaveRoom(); ac.abort(); unsub(); stage.endPreview?.(); stage.setSelected(null); stage.setSafeArea(null); if (phone) phone.destroy(); document.documentElement.classList.remove('ws-gallery'); root.remove(); },   // a look being shown never outlives the workspace, nor does the room
    get cardsPending() { return cards.pending; },   // for the pacing check: how many cards the gallery still owes
    get tray() { return trayLooks.map((t) => t.name); },   // the finalists, for a check
    get surprise() { return { names: sp.cands.map((c) => c.name), colors: sp.cands.map((c) => c.colors), style: sp.style, cap: sp.cap, ownedOnly: sp.ownedOnly, locks: Object.keys(sp.locks), short: sp.short, seed: sp.seed }; },   // the candidates, for a check
    get simplify() { return st.simp ? { target: st.simpTarget, ...proposal() } : null; },   // the proposal, for a check
  };
}
