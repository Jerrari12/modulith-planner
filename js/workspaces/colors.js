/* The Colors workspace (phase 4; Astra's redesign in the Colors plan, step 3 on 2026-10-18): click-a-part first, the Studio
 * flow minus the clutter (the brief §0).
 *
 * The palette is the viewer's own (main.js: customColors keyed by part type or Type:zone -> { name, hex, url },
 * useCustom, userPalette, PRESETS), reached through the stage's palette API, so the model, the product previews
 * (which key their cache on the live palette) and the inspector read one source. Every pick is one undo step:
 * the store snapshots the palette beside the build record (createStore's `extra`), and Undo restores both.
 *
 *   left panel   three jobs (Joey's Colors mockup, 2026-12-22). Looks: a picture of this build in the current look, its name
 *                (decision D4), Save, Import / Export behind "more", Browse looks, Generate looks (step 5's Surprise me).
 *                Filaments in use: a swatch each, which does what its spool in the room does; Use fewer (step 6's
 *                Simplify) opens under them. Customize parts: a row a part type, in groups, in an order that never
 *                changes. Then Build plate finish, and in the room Room colors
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
import { createPicker } from './color-picker.js';   // the filament picker, shared with the Parts tab (stamped in pages.yml)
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
  surprise: { title: 'Generate looks', text: 'Three color combinations made for this build under your rules: a style, a filament cap, the filaments you own. Try them on the model first.', video: 'img/hints/colors-surprise.mp4' },
  simplify: { title: 'Use fewer', text: 'The same look in fewer filaments: which regions would share one, shown before anything changes. Apply is one undo step.', video: 'img/hints/colors-simplify.mp4' },
};
const TYPE_LABEL = { Case: 'Case', CaseExtender: 'Case extender', SideCover: 'Side cover', Drawer: 'Drawer body', Faceplate: 'Faceplate', Accent: 'Accent', Label: 'Label', Handle: 'Handle', CoverL: 'Cover (lower)', CoverU: 'Cover (upper)', CoverGlass: 'Glass top cover', Insert: 'Drawer insert', FootrailL: 'Foot rail (lower)', FootrailU: 'Foot rail (upper)', Foot: 'Foot', Rail: 'Rail', Bracket: 'Wall bracket', QuickLock: 'QuickLock', CabinetHinge: 'Cabinet hinge', CabinetLatch: 'Door latch', Stopper: 'Stopper', MagnetClip: 'Magnet clip', PushClick: 'Push-Click piece', Magnet: 'Magnet', Screw: 'Screw', Latch: 'Push latch', ShelfInsert: 'Shelf deck', ShelfLip: 'Shelf lip', BackCover: 'Back cover', HingePin: 'Hinge pin', GlassTop: 'Glass cutting board' };
// every type the generator makes needs a word in both tables, or the list shows its code name ("HingePin", "GlassTop" until 2026-12-09;
// test/colors-type-labels.test.mjs). Not the K-cups: a prop has no row (Joey 2026-12-22)
/* ZONE_LABEL, isPaid and short are exported: the Parts list words a row's zones, filament names and buy links as this tab does */
// a label stripe's zone names its meaning ('STRIPE@sky-blue': label-look.js stripePieceZone) and reads as "Metric stripe"
const stripeWord = (z) => { const c = /^STRIPE@/.test(z) ? STRIPE_COLOURS.find((x) => 'STRIPE@' + x.colour === z) : null; return c ? c.name + ' stripe' : null; };
export const ZONE_LABEL = (z) => /^FACE\/[2-9]$/.test(z) ? `Strip color ${z.slice(5)}` : z === 'FACE' ? 'Face' : z === 'GRIP' ? 'Grip' : z === 'GRIP ACCENT' ? 'Grip accent' : z === 'TEXT' ? 'Label text' : stripeWord(z) || z.charAt(0) + z.slice(1).toLowerCase();
const keyLabel = (key) => { const [t, z] = key.split(':'); return (TYPE_LABEL[t] || t) + (z ? ' · ' + ZONE_LABEL(z) : ''); };
const TYPE_PLURAL = { Case: 'cases', CaseExtender: 'case extenders', SideCover: 'side covers', Drawer: 'drawer bodies', Faceplate: 'faceplates', Accent: 'accents', Label: 'labels', Handle: 'handles', CoverL: 'lower covers', CoverU: 'upper covers', CoverGlass: 'glass top covers', Insert: 'drawer inserts', FootrailL: 'lower foot rails', FootrailU: 'upper foot rails', Foot: 'feet', Rail: 'rails', Bracket: 'wall brackets', QuickLock: 'QuickLocks', CabinetHinge: 'cabinet hinges', CabinetLatch: 'door latches', Stopper: 'stoppers', MagnetClip: 'magnet clips', PushClick: 'Push-Click pieces', Magnet: 'magnets', Screw: 'screws', Latch: 'push latches', ShelfInsert: 'shelf decks', ShelfLip: 'shelf lips', BackCover: 'back covers', HingePin: 'hinge pins', GlassTop: 'glass cutting boards' };
export const typePlural = (key) => TYPE_PLURAL[key.split(':')[0]] || (key.split(':')[0].toLowerCase() + 's');
/* THE PANEL'S GROUPS (Joey's Colors mockup, 2026-12-22), in its order: every type the generator makes has a place on purpose
   (test/colors-type-labels.test.mjs). A cabinet door is a Faceplate to the palette; a shelf sits where a drawer would; a type
   missing here lands with the hardware. */
const PART_GROUPS = [
  { id: 'fronts', label: 'Faceplates & handles', types: ['Faceplate', 'Handle', 'Accent', 'Label', 'BackCover'] },
  { id: 'drawers', label: 'Drawers & inserts', types: ['Drawer', 'Insert', 'ShelfInsert', 'ShelfLip'] },
  { id: 'cases', label: 'Cases & covers', types: ['Case', 'CaseExtender', 'SideCover', 'CoverU', 'CoverL', 'CoverGlass', 'GlassTop'] },
  { id: 'hardware', label: 'Mounting & hardware', types: ['FootrailU', 'FootrailL', 'Foot', 'Rail', 'Bracket', 'QuickLock', 'CabinetHinge', 'CabinetLatch', 'HingePin', 'Stopper', 'MagnetClip', 'PushClick', 'Magnet', 'Screw', 'Latch'] },
];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const regionOf = (key) => key.includes(':') ? ZONE_LABEL(key.split(':')[1]) : 'Body';
const FILL_WORD = { classic: 'drawer', decor: 'drawer', shelf: 'shelf', cabinet: 'cabinet' };
/* the finishes asked for and not on yet (switchPlate). The page's, not one mount's: a visitor who leaves Colors, comes back and
   picks another part's finish still has the first one coming */
const plateNext = new Map();   // null (the build) or a part type -> the finish asked for
let plateSlow = false;         // the wait is long enough to say so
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
export const n = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
export const short = (name) => String(name).replace('Panchroma ', '');
/* the panel's names (the Colors mockup, 2026-12-22): a filament by its color's own name, its brand added only when two in the
   build would read the same, the whole label when even that is not enough. A filament of the visitor's own keeps its name. */
const CATALOG = new Map(FILAMENT_DB.flatMap((b) => b.colors.map((c) => [c.label, { name: c.name.replace(/^PolyFlex /, ''), brand: b.brand }])));
export function panelNames(names) {
  const plain = (x) => CATALOG.get(x)?.name || short(x), branded = (x) => { const c = CATALOG.get(x); return c ? `${c.brand} ${c.name}` : short(x); };
  const alone = (x, f) => names.filter((y) => f(y) === f(x)).length === 1;
  return new Map(names.map((x) => [x, alone(x, plain) ? plain(x) : alone(x, branded) ? branded(x) : short(x)]));
}
/* a spool's regions in words ("Shells, faces"): the summary groups first, then any region outside them by its own name */
export const regionWords = (keys) => { const words = []; for (const [word, ks] of SUMMARY) if (ks.some((k) => keys.includes(k)) && !words.includes(word)) words.push(word); const extra = keys.filter((k) => !SUMMARY.some(([, ks]) => ks.includes(k))).map(keyLabel); return [...words, ...extra].map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(', '); };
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
const CARD = { w: 320, h: 240 }, HERO = { w: 544, h: 408 };   // twice the drawn size, for 2x displays
/* THE DETAILS' PICTURE AT ITS SHOWN SIZE (Joey, 2026-12-09, on a 4K screen: "this preview image of the preset looks pretty
   low quality or pixelated"). It was drawn at HERO's 544 x 408 with no anti-aliasing and shown 469 CSS px wide, so a 2x
   screen stretched it 1.7 times. It is drawn at its shown width times the screen's pixel ratio now (HERO the floor,
   HERO_MAX_W the ceiling: a 2.7x screen at that width), with 4x MSAA. */
const HERO_MAX_W = 1280, HERO_SAMPLES = 4;
const heroSize = (cssW, dpr) => { const w = Math.round(Math.min(HERO_MAX_W, Math.max(HERO.w, (cssW || 0) * (dpr || 1)))); return { w, h: Math.round(w * 3 / 4) }; };
const cardCache = new Map(); const CARD_CACHE_MAX = 60;
const wornSig = (w) => [w.filaments.map((f) => [f.hex, f.name, f.keys]), w.unpicked.map((u) => [u.key, u.hex])];
function lookSig(stage, look) { return JSON.stringify(wornSig(stage.filamentsInBuild(look))); }
const cardKey = (stage, look, w, h, samples = 0) => JSON.stringify([stage.sceneRev, lookSig(stage, look), stage.quality, stage.stageTheme, w, h, samples]);
function toCanvas(card) {
  const { width: W, height: H, pixels } = card;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c2 = cv.getContext('2d'); const img = c2.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(pixels.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // GL rows run bottom-up
  c2.putImageData(img, 0, 0);
  return cv;
}
/* the same picture without the clear margin around the build */
function trimmed(cv) {
  const { width: W, height: H } = cv, d = cv.getContext('2d').getImageData(0, 0, W, H).data; let l = W, r = -1, t = H, b = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  if (r < l) return cv;
  const out = document.createElement('canvas'); out.width = r - l + 1; out.height = b - t + 1;
  out.getContext('2d').drawImage(cv, -l, -t); return out;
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
          if (job.key !== cardKey(stage, job.look, job.w, job.h, job.samples)) continue;   // stale: the build changed since it was asked for
          const keyMs = performance.now() - tk;
          let p = inflight.get(job.key);
          if (!p) {
            issued++;
            p = stage.lookCard(job.look, { width: job.w, height: job.h, samples: job.samples }).then((card) => { if (!card) return null; const tc = performance.now(); const img = toCanvas(card); remember(job.key, img); if (stats.length < 200) stats.push({ key: +keyMs.toFixed(1), snap: +card.ms.snap.toFixed(1), draw: +card.ms.draw.toFixed(1), read: +card.ms.read.toFixed(1), canvas: +(performance.now() - tc).toFixed(1) }); return img; }).finally(() => inflight.delete(job.key));
            inflight.set(job.key, p);
          }
          p.then((img) => { if (img && live(job)) paint(job.canvas, img); }).catch(() => {});
        }
      }
    } finally { pumping = false; }
  }
  return {
    /* draw `look` (null = the live palette) on `canvas`, from the cache at once or from the renderer in its turn */
    want(canvas, look, w, h, samples = 0) {
      const key = cardKey(stage, look, w, h, samples); canvas.dataset.key = key;
      const hit = cardCache.get(key);
      if (hit) { paint(canvas, hit); return; }
      queue.push({ canvas, look, w, h, samples, key }); pump();
    },
    get pending() { return queue.length + inflight.size; },
    get state() { return { queue: queue.length, inflight: inflight.size, pumping, cached: cardCache.size }; },
    get stats() { return stats.slice(); },
  };
}

/* THE PANEL'S OWN PICTURES (2026-12-22): each part in the colors it wears, and the build in the look it wears. One a frame, from
   a cache keyed on what changes the picture. A panel redrawn before its turn drops the old canvases, so a run of quick picks
   draws the last one only; until a new picture is ready the part keeps its last. A slow renderer rests between pictures. */
const PIC = { w: 88, h: 68 }, LOOK_PIC = { w: 192, h: 144 }, PICS_MAX = 160;
const picCache = new Map(), picLast = new Map();
function picturePump(stage) {
  const queue = []; let pumping = false;
  const paint = (cv, img) => { cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); cv.classList.add('drawn'); };
  const keyOf = (j) => JSON.stringify([stage.sceneRev, j.id, j.sig, stage.quality, stage.stageTheme]);
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  async function pump() {
    if (pumping) return; pumping = true;
    try {
      while (queue.length) {
        await frame(); while (stage.regenBusy) await frame();
        const j = queue.shift(); if (!j.canvas.isConnected) continue;
        const key = keyOf(j);   // read now: the scene may have been rebuilt since it was asked for
        let img = picCache.get(key);
        if (!img) {
          const t = performance.now();
          const card = await (j.type ? stage.partCard(j.type, j.look, { width: PIC.w, height: PIC.h }) : stage.lookCard(j.look, { width: LOOK_PIC.w, height: LOOK_PIC.h, samples: 4 })).catch(() => null);
          if (!card) continue;
          img = j.type ? toCanvas(card) : trimmed(toCanvas(card));
          if (key === keyOf(j)) { picCache.set(key, img); if (picCache.size > PICS_MAX) picCache.delete(picCache.keys().next().value); }
          const took = performance.now() - t; if (took > 60) await new Promise((r) => setTimeout(r, Math.min(1000, took)));
        }
        picLast.set(j.id, img);
        if (j.canvas.isConnected) paint(j.canvas, img);
      }
    } finally { pumping = false; }
  }
  return (canvas, type, look, sig) => {
    const j = { canvas, type, look, sig, id: type || 'look' }, hit = picCache.get(keyOf(j));
    if (hit) { picLast.set(j.id, hit); paint(canvas, hit); return; }
    const old = picLast.get(j.id); if (old) paint(canvas, old);
    queue.push(j); pump();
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
export const materialOfName = (name) => (MAT_OF.has(name) ? MAT_OF.get(name) : wordMaterial(name));   // a palette can name a filament the catalogue lacks: its own words place it (Terra 01a16a51)
export const TPU_LABELS = new Set(FILAMENT_DB.filter((b) => /TPU/.test(b.line)).flatMap((b) => b.colors.map((c) => c.label)));
export const BRANDS_OPEN = (() => { try { return new URLSearchParams(location.search).get('brands') === 'open'; } catch { return false; } })();   // ?brands=open: every brand open, the list as it was before 2026-12-07
export const isFeet = (key) => String(key || '').split(':')[0] === 'Foot';
export const storage = () => { try { return localStorage; } catch { return null; } };   // a browser that blocks storage throws on the read itself

const SHOWCASE_HINT_KEY = 'gen2-showcase-hinted', SHOWCASE_HINT_AFTER = 2, SHOWCASE_HINT_MS = 9000;

export function mountColors(stage, ctx) {
  const ac = new AbortController(); const signal = ac.signal;
  const store = ctx.store;
  // scope: 'all' (the build) | 'unit' (the clicked unit only); gallery: false | 'featured' | 'mine' | 'all'; detail: the look
  // whose details are open; fmax: the filament-count filter (0 = any); more: the Download / Upload / Share row shown
  // tray: the compare tray is open; flip: the index of the finalist shown on the model (null = the chosen look)
  // surprise: the Surprise me panel is open; owning: its owned-filaments editor is up (oq its search); sshow: the index of
  // the candidate pinned on the model (null = none)
  const st = { picks: 0, scHint: false, scHintDue: false, key: null, sel: null, expanded: null, query: '', mat: 'all', shop: false, saving: false, scope: 'all', gallery: false, detail: null, gq: '', fmax: 0, more: false, tray: false, flip: null, surprise: false, owning: false, oq: '', sshow: null, ownedWas: '', simp: false, simpTarget: null, swap: null, strips: false, stripSel: 1, stripMore: false, shut: { hardware: true }, tucked: false, lit: null };   // swap: the spool whose filament the picker changes everywhere (openSwap); simp: the Simplify panel is open, simpTarget its filament count; strips: the Strip colours panel is open in the picker's place, stripSel the swatch it edits (a slot number or 'backer'), stripMore its count row's 6-9 half
  const root = el('div', { id: 'ws' });
  document.body.appendChild(root);
  const { say, soon } = makeToast(root);
  root.prepend(topbar(stage, { ...ctx, active: 'colors', say, soon, signal }));
  const cards = cardPump(stage), picture = picturePump(stage);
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
      const r = enterDoneScene(stage, { say, sequence: false, onSpool: (hex) => openSwap(hex), onSurface: (which) => openRoomColors(which), surfaceReady: () => !roomClickTaken(), returnCam: back ? back.cam : null });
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

  /* A CLICK ON THE DESK OR A WALL (done.js onSurface; Joey, 2026-12-08): the room's colours open on that surface's row, in
     view, the row marked for a moment. While a part is selected or a list or card is open the click is the stage's own, as
     a click on the room always was (it deselects the part): this returns false and opens nothing, so nothing new happens
     to someone clicking away from what they have open. */
  const roomClickTaken = () => !!(st.sel || st.key || st.swap || st.strips || st.form || st.gallery || st.surprise || st.simp || st.tray || st.shop);   // something is open: a click on the room is the stage's
  function openRoomColors(which) {
    if (roomClickTaken()) return false;
    st.roomFold = true; st.roomMark = which; if (st.tucked) tuck(false);
    renderPanel();
    if (phone) { phone.open(panel); phone.refresh?.(); }
    const row = panel.querySelector(`.roomcols .roomc .row[data-key="${which === 'desk' ? 'desk' : 'wall'}"]`);
    if (row) {
      row.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      (row.querySelector('button[aria-pressed="true"]') || row.querySelector('button, input'))?.focus({ preventScroll: true });
      clearTimeout(st.roomMarkT); st.roomMarkT = setTimeout(() => { st.roomMark = null; panel.querySelector('.roomc .row.marked')?.classList.remove('marked'); }, 2400);
    }
    stage.track('colors:room:' + (which === 'desk' ? 'desk' : 'wall') + ':click');
    return true;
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
    spoolsFollow();
  }
  function spoolsFollow() { if (room && room.handle && room.handle.refreshSpools) room.handle.refreshSpools(); }   // the Room stage's spools wear the build's colours (done.js makeSpools)
  const unsub = store.subscribe((state, why) => {
    if (why === 'adopt') return;
    afterStore(why);   // My filaments follows the build's Undo of an edit (color-picker.js)
    renderAll();
    if (why === 'undo' || why === 'redo') spoolsFollow();   // the store puts the palette back itself, past commitColors (2026-12-22)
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
  /* WHAT THE POINTER IS ON, LIT IN THE LIST (the mockup's screen 05): a part's row with the filaments it wears, a filament with
     the rows that wear it, from the panel or from the model (onHover below). A neutral edge: orange is the selection's. */
  const worn4 = new Map();   // type -> the filaments its row shows, from the last render
  function paintLit() {
    const L = st.lit, fils = L && L.type ? worn4.get(L.type) || [] : L && L.fil ? [L.fil] : [];
    for (const b of panel.querySelectorAll('.fsw')) b.classList.toggle('lit', fils.includes(b.dataset.fil));
    for (const b of panel.querySelectorAll('.prow')) b.classList.toggle('lit', !!L && (L.type ? L.type === b.dataset.type : (worn4.get(b.dataset.type) || []).includes(L.fil)));
  }
  const light = (what) => { st.lit = what; paintLit(); };
  const lights = (what) => ({ onpointerenter: (e) => { if (e.pointerType !== 'touch') light(what); }, onpointerleave: () => light(null), onfocus: () => light(what), onblur: () => light(null) });
  /* the panel put away (a desktop's): a chip in its place brings it back */
  const untuck = el('button.glass', { id: 'ws-colors-back', title: 'Show the Colors panel', 'aria-label': 'Show the Colors panel', hidden: true, onclick: () => tuck(false) }, [icon('palette', { size: 18 }), 'Colors', icon('caret-right', { size: 14 })]);
  root.appendChild(untuck);
  function tuck(away) { st.tucked = away; panel.hidden = away; untuck.hidden = !away; safe(); (away ? untuck : panel.querySelector('.tuck'))?.focus({ preventScroll: true }); }
  /* THE LEFT PANEL, THREE JOBS (Joey's Colors mockup, 2026-12-22): the look; the filaments in use, each a swatch that does what
     its spool in the room does; and the parts, one row each with its picture, in groups that never reorder. It replaces the
     one list grouped by filament (2026-12-07), where a part jumped to another heading as its color changed. */
  const swatch = (f, hex = f && f.hex) => el('i.sw' + finishClass(f), { style: swatchStyle(f, hex), 'aria-hidden': 'true' });
  const filId = (f) => `${f.name}|${String(f.hex).toLowerCase()}`;
  /* what a type's parts really wear, its main region's first: { f, hex } each, and whether one region differs between units
     (by the filaments worn, not by who holds a pick of its own: a unit may have picked the build's own color) */
  function wornBy(fc, type, main) {
    const mine = (k) => k.split(':')[0] === type && !/:STRIPE@/.test(k), out = new Map(), seen = new Map(); let mixed = false;
    const add = (keys, f, hex) => {
      const id = f ? filId(f) + '|' + JSON.stringify(f.custom || 0) : 'bare|' + String(hex).toLowerCase();
      for (const k of keys) { if (seen.has(k) && seen.get(k) !== id) mixed = true; seen.set(k, id); }
      const e = out.get(id); if (e) e.keys.push(...keys); else out.set(id, { f, hex, keys: [...keys] });
    };
    for (const f of fc.filaments) { const ks = f.keys.filter(mine); if (ks.length) add(ks, f, f.hex); }
    for (const u of fc.unpicked) if (!u.stripe && mine(u.key)) add([u.key], null, u.hex);
    return { list: [...out.values()].sort((a, b) => b.keys.includes(main) - a.keys.includes(main)), mixed };
  }
  function renderPanel() {
    const p = pal(), top = panel.scrollTop;
    const had = panel.contains(document.activeElement) ? document.activeElement.dataset.f : null;   // a redraw keeps the keyboard's place
    hideHint();   // a control under a bubble is about to be rebuilt; a removed button never fires mouseleave
    panel.replaceChildren();
    const roomOn = !!(st.room && room && room.handle && room.handle.roomColoursPanel);
    panel.appendChild(el('div.head', {}, [
      el('h2', { text: 'Colors' }),
      phone ? null : el('button.tuck', { 'data-f': 'tuck', title: 'Hide the panel', 'aria-label': 'Hide the Colors panel', onclick: () => tuck(true) }, [icon('caret-double-left', { size: 16 })]),
    ].filter(Boolean)));
    if (syncBar) syncBar();
    // no Instruction colors / My colors switch here: part colours show only in Assemble's player (style brief v3; Joey
    // 2026-10-16). Opening this tab turns the visitor's colours on (onEnter below).
    const fc = stage.filamentsInBuild(), live = liveLook(p), name = lookName(p);
    const canSave = p.on && Object.keys(p.colors).length > 0;
    const kept = canSave ? looksList().find((l) => l.kind !== 'mine' && wears(p, l)) : null;
    const sub = !canSave ? null : !kept ? 'Not saved yet' : kept.kind === 'preset' ? 'Featured look' : 'In My looks';

    /* 1 · LOOKS */
    const look = el('section.look'), pic = el('canvas.lpic', { width: LOOK_PIC.w, height: LOOK_PIC.h, 'aria-hidden': 'true' });
    look.appendChild(el('h3.h2', { text: 'Looks' }));
    look.appendChild(el('div.lookcur', {}, [
      pic,
      el('div.lwords', {}, [el('b.lname', { text: name, title: name }), sub ? el('span.lsub', { text: sub }) : null].filter(Boolean)),
      el('div.lacts', {}, [
        el('button.key.sm.iconbtn.save', { 'data-f': 'save', title: 'Save this look as one of your own, to reuse on another build', 'aria-label': 'Save this look', 'aria-expanded': String(!!st.saving), disabled: !canSave, onclick: () => { st.saving = !st.saving; renderPanel(); } }, [icon('bookmark-simple', { size: 16 })]),
        el('button.key.sm.iconbtn.more', { 'data-f': 'more', title: 'Import or export a color file', 'aria-label': 'More', 'aria-expanded': String(st.more), onclick: () => { st.more = !st.more; renderPanel(); panel.querySelector('.iconbtn.more')?.focus({ preventScroll: true }); } }, [icon('dots-three', { size: 18 })]),
        // the two FLOAT under the ⋯ (the full pass's C6, 2026-12-12): shown inline they pushed the whole panel down,
        // so the next click landed on the wrong control; Escape, a click elsewhere or a choice closes it
        st.more ? el('div.morerow', { role: 'menu', 'aria-label': 'Color file' }, [
          el('button.key.sm', { role: 'menuitem', title: 'A color file from this app or the Build Studio', onclick: () => { st.more = false; renderPanel(); uploadScheme(); } }, [icon('upload-simple', { size: 14 }), 'Import colors']),
          el('button.key.sm', { role: 'menuitem', title: 'The current colors as a file', disabled: !canSave, onclick: () => { st.more = false; renderPanel(); downloadScheme(); } }, [icon('download-simple', { size: 14 }), 'Export colors']),
        ]) : null,
      ].filter(Boolean)),
    ]));
    if (st.saving) {
      const input = el('input', { type: 'text', placeholder: 'Name this look', maxlength: '40', 'aria-label': 'Look name' });
      // a saved look keeps the per-unit colours too (decision D5); an exported file stays colours only, for the Studio
      const save = () => { const name2 = input.value.trim(); if (!name2) return; const l = readSchemes().filter((s) => s.name !== name2); const q = pal(); l.unshift({ name: name2, colors: structuredClone(q.colors), over: structuredClone(q.over || {}), t: Date.now() }); writeSchemes(l.slice(0, 20)); st.saving = false; lastLook = name2; say(`Saved “${name2}”.`); renderAll(); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { st.saving = false; renderPanel(); } });
      look.appendChild(el('div.saverow', {}, [input, el('button.key.sm.strong', { text: 'Save', onclick: save }), el('button.key.sm', { text: 'Cancel', onclick: () => { st.saving = false; renderPanel(); } })]));
      setTimeout(() => input.focus(), 0);
    }
    look.appendChild(el('div.lrow2', {}, [
      attachHint(el('button.key.sm.browse', { 'data-f': 'browse', title: 'Every look drawn on this build; rest on one to try it on the model', onclick: () => openGallery('featured') }, [icon('image', { size: 16 }), 'Browse looks']), HINTS.browse, panel),
      attachHint(el('button.key.sm.surprise', { 'data-f': 'generate', title: 'Three color combinations made for this build under your rules; rest on one to try it on the model', onclick: openSurprise }, [icon('sparkle', { size: 14 }), 'Generate looks']), HINTS.surprise, panel),
    ]));
    panel.appendChild(look);

    /* 2 · FILAMENTS IN USE. A swatch opens what its spool in the room opens: by color alone (openSwap(hex)). Only when two
       filaments in use share that color does it name its own, so the one that was clicked is the one that changes. */
    const fils = el('section.fils'), names = panelNames(fc.filaments.map((f) => f.name));
    const nameOf = (f) => names.get(f.name) || short(f.name);
    fils.appendChild(el('div.lookhead', {}, [
      el('h3.h2', { text: 'Filaments in use' }),
      p.on && fc.count >= 3 && !st.simp ? attachHint(el('button.fewlink.simplify', { 'data-f': 'fewer', text: 'Use fewer', title: 'Print this look in fewer filaments: see what would change first', onclick: openSimplify }), HINTS.simplify, panel) : null,
    ].filter(Boolean)));
    if (fc.filaments.length) {
      const sameHex = (f) => fc.filaments.some((o) => o !== f && String(o.hex).toLowerCase() === String(f.hex).toLowerCase());
      const openOf = (t) => [...panel.querySelectorAll('.fsw')].find((b) => b.dataset.fil === `${t.names[0]}|${t.hex}`);   // closed, the focus goes to the swatch those parts wear now
      fils.appendChild(el('p.note', { text: 'Select a spool to replace it everywhere.' }));
      fils.appendChild(el('div.fgrid', {}, fc.filaments.map((f) => {
        const on = !!(st.swap && st.swap.hex === String(f.hex).toLowerCase() && st.swap.names.includes(f.name)), nm = nameOf(f), mat = materialOfName(f.name);
        return el('button.fsw.key' + (on ? '.on' : ''), { 'data-f': 'fil:' + filId(f), 'data-fil': filId(f), 'aria-pressed': String(on), title: f.name, 'aria-label': `Replace ${f.name} everywhere`, onclick: () => openSwap(f.hex, sameHex(f) ? f.name : null, openOf), ...lights({ fil: filId(f) }) }, [
          el('i.sw.reel' + finishClass(f), { style: swatchStyle(f, f.hex), 'aria-hidden': 'true' }, [el('i.hub')]),
          el('span.fname', { text: nm }),
          mat === 'PETG' && !/petg/i.test(nm) ? el('span.mat.petg', { text: 'PETG' }) : null,
        ].filter(Boolean));
      })));
    } else fils.appendChild(el('p.note', { text: 'No filament picked yet. Choose a look, or a part below.' }));
    fils.appendChild(simp);   // Use fewer opens right here, under the swatches (renderSimplify fills it, and hides it while closed)
    panel.appendChild(fils);

    /* 3 · CUSTOMIZE PARTS. One row a part type, in the stage's fixed order; its button opens the region a click on the model
       picks (the Face where there is one), and the part's other regions stand under it. */
    const parts = el('section.parts');
    parts.appendChild(el('h3.h2', { text: 'Customize parts' }));
    const ownUnits = Object.values(p.over || {}).filter((o) => o && Object.keys(o).length).length;   // units wearing a colour of their own
    if (ownUnits) parts.appendChild(el('p.note.ownline', { text: `${cap(n(ownUnits, 'unit'))} with ${ownUnits === 1 ? 'its' : 'their'} own colors.` }));
    const SI = stage.stripInfo ? stage.stripInfo() : null;
    const byType = new Map();
    for (const k of stage.keysInBuild()) { if (k.slot) continue; if (!byType.has(k.type)) byType.set(k.type, []); byType.get(k.type).push(k); }   // strip colours 2..n: the Chevron strips row stands for them
    const placed = new Set(PART_GROUPS.flatMap((g) => g.types));
    const at = (key) => panel.querySelector(`.crow[data-key="${CSS.escape(key)}"]`);
    const partRow = (type, keys) => {
      const main = keys.find((k) => k.zone === 'FACE') || keys.find((k) => !k.zone) || keys[0], { locked, count } = main;
      const w = wornBy(fc, type, main.key), list = locked || !w.list.length ? [{ f: null, hex: stage.activeHex(main.key) }] : w.list;
      const on = st.key ? st.key.split(':')[0] === type : st.strips && type === 'Faceplate', label = cap(typePlural(type));
      const wears = list.map((x) => (x.f ? x.f.name : 'no filament picked')).join(', ');
      const tag = locked ? 'Bought' : w.mixed ? 'Mixed' : !list[0].f ? 'No filament' : null;
      worn4.set(type, list.filter((x) => x.f).map((x) => filId(x.f)));
      const cv = el('canvas.ppic', { width: PIC.w, height: PIC.h, 'aria-hidden': 'true' });
      pics.push(() => picture(cv, type, live, [w.list.map((x) => [x.f ? filId(x.f) : '', x.f?.custom || 0, x.hex, x.keys]), type === 'Faceplate' && SI ? [SI.slots, SI.backer] : 0]));
      const openAt = (key) => openPicker(key, null, () => at(key) || at(main.key));   // a region's own chip goes with the selection: its part's row then takes the focus
      const row = el('button.crow.prow' + (on ? '.on' : ''), { 'data-f': 'row:' + type, 'data-key': main.key, 'data-type': type, disabled: locked, 'aria-pressed': locked ? null : String(on),
        title: locked ? `${label} ×${count} · bought, not printed: no filament to pick` : `${label} ×${count} · ${wears}${w.mixed ? ' · units differ' : ''}`,
        'aria-label': locked ? `${label}: bought, not printed` : `${label}: ${wears}${w.mixed ? ', mixed' : ''}. Change color`,
        onclick: () => openAt(main.key), ...lights({ type }) }, [
        cv, el('span.lbl', { text: label }), tag ? el('span.mix', { text: tag }) : null,
        el('span.psws', {}, list.slice(0, 3).map((x) => swatch(x.f, x.hex))),
      ].filter(Boolean));
      /* the part's other regions (Body, Grip, the Chevron strips): under its row while it is the one selected, always on a
         phone, whose picker covers the panel. The mockup has them in the editor, which is not rebuilt yet. */
      const rest = locked || !(on || phone) ? [] : keys.filter((k) => k !== main).map((k) => {
        const f = worn(k.key) || (p.on && !k.ownColor ? worn(type) : null), own = !worn(k.key) && f, sel = st.key === k.key;
        return el('button.crow.rchip.key' + (sel ? '.on' : ''), { 'data-f': 'row:' + k.key, 'data-key': k.key, 'aria-pressed': String(sel), title: `Pick a filament for ${keyLabel(k.key).toLowerCase()}${own && k.zone ? ' · follows Body' : ''}`, 'aria-label': `${label}, ${regionOf(k.key)}`, onclick: () => openAt(k.key) }, [swatch(f, stage.activeHex(k.key)), el('span.lbl', { text: regionOf(k.key) })]);
      });
      if (type === 'Faceplate' && SI && SI.parts && (on || phone)) rest.push(stripsRow(SI));   // the strip colours as a set (2026-11-23)
      return el('div.part', { role: 'listitem' }, [row, rest.length ? el('div.rchips', { role: 'group', 'aria-label': `More of the ${typePlural(type)}` }, rest) : null].filter(Boolean));
    };
    const pics = []; worn4.clear();
    for (const g of PART_GROUPS) {
      const types = [...byType.keys()].filter((t) => g.types.includes(t) || (g.id === 'hardware' && !placed.has(t)));
      if (!types.length) continue;
      const shut = !!st.shut[g.id], id = 'ws-parts-' + g.id;
      parts.appendChild(el('div.pgroup' + (shut ? '.shut' : ''), { 'data-group': g.id }, [
        el('button.phead', { 'data-f': 'grp:' + g.id, 'aria-expanded': String(!shut), 'aria-controls': shut ? null : id, onclick: () => { st.shut[g.id] = !shut; renderPanel(); if (phone) phone.refresh?.(); } }, [icon(shut ? 'caret-right' : 'caret-down', { size: 12 }), el('span.gname', { text: g.label })]),
        shut ? null : el('div.plist', { id, role: 'list' }, types.map((t) => partRow(t, byType.get(t)))),
      ].filter(Boolean)));
    }
    panel.appendChild(parts);
    picture(pic, null, live, [wornSig(fc), p.over || {}, SI ? [SI.slots, SI.backer] : 0]);
    for (const draw of pics) draw();

    /* THE PLATE FINISH, FOLDED (2026-12-07): one row, closed until asked for, saying which finish is on. It is the build's:
       it stays with the list above. */
    const buildF = store.state.buildPlate || 'powder';
    const owns = Object.entries(store.state.plateParts || {}).filter(([, f]) => PLATE_FINISHES.includes(f));
    panel.appendChild(el('button.foldrow.key.platefold', { 'data-f': 'plate', 'aria-expanded': String(!!st.fold), title: 'How the faces printed on the build plate look', onclick: () => { st.fold = !st.fold; renderPanel(); if (phone) phone.refresh?.(); panel.querySelector('.foldrow.platefold')?.focus({ preventScroll: true }); } }, [
      el('span.ftitle', { text: 'Build plate finish' }),
      el('span.state', { text: plateState() }),
      icon(st.fold ? 'caret-down' : 'caret-right', { size: 12 }),
    ]));
    if (st.fold) {
      const plate = el('section.plate');
      plate.appendChild(el('div.track.seg3', { role: 'group', 'aria-label': 'Build plate finish' }, PLATE_FINISHES.map((k) => el('button.seg.sm' + (buildF === k ? '.on' : '') + plateWaits(null, k), { 'data-plate': '|' + k, 'data-f': 'plate:' + k, text: PLATE_LABELS[k], onclick: () => switchPlate(null, k) }))));   // its own undo step; app.js hands an undone plate back to the stage
      // the parts with a finish of their own (2026-10-26), each with its way back to the build's
      if (owns.length) plate.appendChild(el('ul.plateown', { 'aria-label': 'Parts with their own finish' }, owns.map(([t, f]) => el('li', {}, [
        el('span', {}, [el('b', { text: cap(typePlural(t)) }), ` · ${PLATE_LABELS[f]}`]),
        el('button.link', { text: 'Use the build’s', title: `Every ${typePlural(t).replace(/s$/, '')} back to the build’s finish, ${PLATE_LABELS[buildF]}`, onclick: () => setOwnPlate(t, null) }),
      ]))));
      plate.appendChild(el('p.note', { text: 'Only changes how the bed faces render · bills nothing. A part can print on its own finish: pick it, then Printed on. Screen colors are approximate; the Day Grid gives the truest read.' }));
      panel.appendChild(plate);
    }
    /* THE ROOM, APART FROM THE BUILD (Joey, 2026-12-08: "it took me a while to find the menu to change the desk and room color,
       and it feels a little off merged in with the plate type ... have the room colors under a dividing line, maybe a
       different color or style button, at the moment it feels like part of the build"). The wall and the desk are the
       picture around the build, not something that is printed: they sit under a line of their own, in a row that does not
       look like the build's rows (a desk icon, no key face), and say so. Only while the room shows. The control is the
       scene's own (done.js roomColoursPanel; Joey 2026-10-25), remembered in this browser, the final scene's too. */
    if (roomOn) {
      const rs = el('section.roomcols' + (st.roomFold ? '.open' : ''), { 'aria-label': 'The room around your build' });
      rs.appendChild(el('button.foldrow.room', { 'data-f': 'room', type: 'button', 'aria-expanded': String(!!st.roomFold), title: 'The wall and desk colors of the room. They change the picture, not your build.', onclick: () => { st.roomFold = !st.roomFold; renderPanel(); if (phone) phone.refresh?.(); panel.querySelector('.foldrow.room')?.focus({ preventScroll: true }); } }, [
        icon('desk', { size: 16 }),
        el('span.ftitle', { text: 'Room colors' }),
        el('span.state', { text: 'Wall and desk' }),
        el('span.chev', { text: st.roomFold ? '▾' : '▸', 'aria-hidden': 'true' }),
      ]));
      if (st.roomFold) {
        rs.appendChild(el('p.note', { text: 'The room around your build. These change the picture only: nothing here is printed or saved with the build. You can also click the desk or a wall.' }));
        const rc = room.handle.roomColoursPanel();
        if (st.roomMark) rc.querySelector(`.row[data-key="${st.roomMark}"]`)?.classList.add('marked');   // the surface that was clicked
        rs.appendChild(rc);
      }
      panel.appendChild(rs);
    }
    paintLit();
    if (had) [...panel.querySelectorAll('[data-f]')].find((b) => b.dataset.f === had)?.focus({ preventScroll: true });
    if (panel.scrollTop !== top) panel.scrollTop = top;
  }
  /* A part type's own build plate finish (Joey, 2026-10-26: "everything except the faceplate powder-coated, and the
     faceplate holographic"). One undo step, like the build's plate; app.js hands an undone map back to the stage. */
  const setOwnPlate = (type, finish) => switchPlate(type, finish);
  /* A FINISH IS PREPARED BEFORE IT IS SWITCHED TO (2026-12-22; main.js preparePlate). `type` null is the build's plate. The record
     is not touched until the stage has the finish's programs, so what a visitor does meanwhile - a color, an Undo - is its own
     step on the build as it stands; a later pick for the same part takes this one's place, one for another part waits with it.
     A visitor who has left Colors by then still gets the finish they asked for, as an edit to the record as it is now: adopting
     the stage's copy could undo an edit another tab of the planner has just made. */
  const plateWaits = (type, f) => (plateSlow && plateNext.has(type) && plateNext.get(type) === f ? '.wait' : '');
  const plateState = () => { const own = Object.values(store.state.plateParts || {}).filter((f) => PLATE_FINISHES.includes(f)).length;
    return plateSlow && plateNext.has(null) ? 'Getting ready…' : PLATE_LABELS[store.state.buildPlate || 'powder'] + (own ? ` · ${own} with its own` : ''); };
  async function switchPlate(type, finish) {
    plateNext.delete(type); plateNext.set(type, finish);
    const slow = setTimeout(() => {
      plateSlow = true; if (signal.aborted) return;
      for (const b of root.querySelectorAll('.seg[data-plate]')) { const [t, f] = b.dataset.plate.split('|'); b.classList.toggle('wait', !!plateWaits(t || null, f)); }   // in place: a redraw would drop the keyboard's place
      const state = panel.querySelector('.platefold .state'); if (state && plateNext.has(null)) state.textContent = plateState();
      if (finish) say(`Getting ${PLATE_LABELS[finish]} ready…`);
    }, 200);
    const go = await stage.preparePlate({ plate: plateNext.get(null) || null, parts: Object.fromEntries([...plateNext].filter(([t]) => t !== null)) });
    clearTimeout(slow);
    if (!go) return;   // a later pick took over, this one's with it
    const picks = [...plateNext]; plateNext.clear(); plateSlow = false;
    for (const [t, f] of picks) {
      const put = () => (t === null ? stage.setBuildPlate(f) : stage.setPartPlate(t, f));
      if (signal.aborted) {
        store.flush();   // a color picked just before leaving keeps its own step
        store.commit((s) => { if (t === null) s.buildPlate = f; else { const own = { ...(s.plateParts || {}) }; if (f) own[t] = f; else delete own[t]; s.plateParts = own; } }, 'edit');
        store.flush(); await put(); continue;
      }
      stage.endPreview?.(); store.flush(); await put(); store.load(stage.build, 'adopt'); store.flush();
    }
    if (!signal.aborted) renderAll();
  }
  /* the picker's "Printed on" row: the finish this region's part prints on, for every unit of the type (the sheet a part
     printed on, not a colour region: a faceplate's Body and Face share it). Only for a part with a known bed face. */
  function plateRow(key) {
    const type = String(key).split(':')[0];
    if (!stage.hasBedFace?.(key)) return null;
    const own = stage.ownPlateOf(type), wears = stage.plateFinishFor(key), buildF = store.state.buildPlate || 'powder';
    const every = typePlural(key);
    return el('div.platerow', {}, [
      el('div.prh', {}, [el('b', { text: 'Printed on' }), el('span', { text: own ? `own finish · all ${every}` : `the build’s · all ${every}` })]),
      el('div.track.seg3', { role: 'group', 'aria-label': `Build plate finish for all ${every}` }, PLATE_FINISHES.map((f) => el('button.seg.sm' + (wears === f ? '.on' : '') + plateWaits(type, f), { 'data-plate': type + '|' + f,
        text: PLATE_LABELS[f], 'aria-pressed': String(wears === f),
        title: f === wears ? (own ? `All ${every} print on ${PLATE_LABELS[f]}, their own finish` : `All ${every} follow the build’s ${PLATE_LABELS[f]} · click to keep it whatever the build’s finish`) : `All ${every} on ${PLATE_LABELS[f]}; the rest of the build stays on ${PLATE_LABELS[buildF]}`,
        onclick: () => { if (own && f === own && !plateNext.has(type)) return; setOwnPlate(type, f); },   // the inherited finish, clicked, PINS it (Sol 01a178a5): it then stays when the build's changes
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
        if (!Object.keys(clean).length) { say('That file holds no colors this app understands.'); return; }
        lastLook = f.name.replace(/\.json$/i, '');
        commitColors('scheme', () => stage.setPalette({ colors: clean, on: true }));
        say(`Applied ${n(Object.keys(clean).length, 'color')} from ${f.name}.`);
      } catch { say('That file is not a color scheme.'); }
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
      ...fc.unpicked.map((u) => el('div.frow.well.bare', {}, [el('span.sw', { style: `background:${u.hex}` }), el('div.col', {}, [el('b', { text: u.stripe ? 'Label stripe' : keyLabel(u.key) }), el('span.meta', { text: u.stripe ? `Printed in the label’s own color, ${u.hex}` : 'No filament picked yet' })])])),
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
      if (!shown.length) grid.appendChild(el('p.note', { text: tab === 'mine' && !all.some((l) => l.kind !== 'preset') ? 'No looks of your own yet. Pick a few colors, then Save on the Colors panel.' : 'No look matches.' }));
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
    const hero = el('canvas.render', { width: HERO.w, height: HERO.h, 'aria-label': `This build in ${l.name}` });   // drawn once it is in the page, at its shown size (heroSize)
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
        el('button.key.sm.cmpadd' + (inTray(l) ? '.on' : ''), { title: inTray(l) ? 'In Compare already' : 'Keep this look as a finalist to flip against the others', disabled: inTray(l), onclick: () => { if (addToTray(l)) renderGallery(); } }, [icon(inTray(l) ? 'check' : 'plus', { size: 14 }), inTray(l) ? 'In Compare' : 'Add to Compare']),
        l.del ? el('button.key.sm.del', { text: 'Delete', title: 'Forget this saved look (the colors on the model stay)', onclick: () => { l.del(); removeFromTray(l.id); st.detail = null; stage.endPreview?.(); say(`Deleted “${l.name}”.`); renderAll(); } }) : null,
      ]),
      el('h3.h2', { text: 'Shop this look' }),
      el('div.frows', {}, filamentRows(fc)),
      disclosure(fc),
      el('p.note', { text: 'Colors on screen are approximate, and the look card is drawn without shadows; the Day Grid plate shows them truest.' }),
      el('p.note', { text: 'Looks only: whether a filament suits a part (strength, heat, flex) is a separate question.' }),
      translucent.length ? el('p.note', { text: `${translucent.join(', ')} ${translucent.length === 1 ? 'is' : 'are'} translucent; the card shows ${translucent.length === 1 ? 'it' : 'them'} solid.` }) : null,
    ].filter(Boolean));   // append(null) writes the word "null": every look without a translucent filament showed it under this footer (Joey saw it live, 2026-10-24)
    // in the page now: its shown width (0 while the panel is hidden, as on a folded phone sheet: HERO then) times the pixel ratio
    const hs = heroSize(hero.getBoundingClientRect().width, window.devicePixelRatio);
    hero.width = hs.w; hero.height = hs.h;
    cards.want(hero, look, hs.w, hs.h, HERO_SAMPLES);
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
    return sp.cands.every((c) => Object.entries(c.colors).every(([k, f]) => k === 'Magnet' || k === 'Screw' || k === 'Latch' || have.has(f.name) || held.has(f.name)));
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
      el('div.head', {}, [el('h2', { text: 'Find your next look' }), el('span.sub', { text: 'Three color combinations, made for your build.' }), el('button.x', { title: 'Close', 'aria-label': 'Close Find your next look', onclick: closeSurprise }, [icon('x', { size: 16 })])]),
      // the styles as tiles (Astra: "a small palette tile with three swatches, so users can understand the choice without reading")
      el('div.srow.stylerow', {}, [el('span.lbl', { text: 'Style' }), el('div.styles', { role: 'radiogroup', 'aria-label': 'Style' }, STYLES.map((s) => el('button.stile' + (sp.style === s.id ? '.on' : ''), { role: 'radio', 'aria-checked': String(sp.style === s.id), title: s.hint, onclick: () => { if (sp.style !== s.id) { sp.style = s.id; reroll(); } } }, [el('span.sw3', {}, s.swatches.map((h) => el('i', { style: `background:${h}` }))), el('span.sname', { text: s.name })])))]),
      // the cap is the visitor's: the planner cannot know a printer's colour count (the plan)
      el('div.srow', {}, [el('span.lbl', { text: 'Use up to' }), el('div.track.seg3.cap', { role: 'group', 'aria-label': 'Filaments at most' }, CAPS.map((c) => el('button.seg.sm' + (sp.cap === c ? '.on' : ''), { text: `${c} filaments`, title: `At most ${c} filaments, printed · you know your printer's colors`, 'aria-pressed': String(sp.cap === c), onclick: () => { if (sp.cap !== c) { sp.cap = c; reroll(); } } })))]),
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
      el('div.locks', {}, [el('span.lbl', { text: 'Keep these colors', title: 'Hold a region at the filament it wears now; every look keeps it' }), el('div.chips', {}, LOCKS.filter(([key]) => have.has(key)).map(([key, role, label]) => {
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
    const fix = ' Free a color, allow more filaments or add to the filaments you own.';
    if (sp.cands.length) sur.appendChild(cands);
    if (sp.short) sur.appendChild(el('p.note.short', { text: (sp.cands.length ? `Only ${n(sp.cands.length, 'look fits', 'looks fit')} these settings.` : 'No look fits these settings.') + fix }));
    sur.appendChild(el('div.sacts', {}, [el('button.key.sm.strong.again', { title: 'Three more looks in this style', onclick: () => reroll() }, [icon('arrow-clockwise', { size: 14 }), 'Show three more']), el('span.note', { text: 'Hover or tap a look to see it on the model; the view stays put. Looks follow the planner’s color rules; whether a filament suits a part is a separate question.' })]));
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

  /* ---------------- Use fewer (Simplify, step 6): the look in fewer filaments, shown before it is applied. In the panel, under the
     swatches, since the Colors mockup (2026-12-22); it was a card of its own over the dock, a sheet of its own on a phone ---------------- */
  const simp = el('div', { id: 'ws-simplify', role: 'group', 'aria-label': 'Use fewer filaments', hidden: true });
  // it closes the gallery, the tray, Find your next look and an open picker (panels do not pile up), and a picker opened over it closes it (renderAll)
  function openSimplify() { st.gallery = false; st.detail = null; st.tray = false; st.flip = null; st.surprise = false; st.sshow = null; if (st.key || st.swap || st.strips) { st.opener = null; closePicker(); } if (st.sel) stage.setSelected(null); st.simp = true; st.simpTarget = Math.max(2, stage.filamentsInBuild().count - 1); stage.endPreview?.(); renderAll(); if (phone) phone.open(panel); (simp.querySelector('.seg.on') || simp.querySelector('.x'))?.focus({ preventScroll: true }); simp.scrollIntoView({ block: 'nearest' }); }
  function closeSimplify() { st.simp = false; st.simpTarget = null; stage.endPreview?.(); renderAll(); afterFewer(); }
  const afterFewer = () => (panel.querySelector('.simplify') || panel.querySelector('.fsw'))?.focus({ preventScroll: true });   // the keyboard goes back to what opened it
  /* WHAT A TARGET REACHES (the full pass's C5, 2026-12-12): the chips and Apply count the build's filaments (filamentsInBuild:
     a region with no filament picked and a label stripe count too) while Simplify counts the picked filaments only, so asking
     for 3 could give a look the build counts as 4, and the first target could need no change at all ("Nothing to change.").
     The target Simplify gets is lowered until the build's count reaches the one asked for; a target nothing reaches is
     `reach: false`, and the panel greys it out instead of offering it */
  function proposalFor(t) {
    const p = pal(), keys = stage.keysInBuild(), now = stage.filamentsInBuild().count;
    const countOf = (r) => (r.changes.length ? stage.filamentsInBuild({ colors: r.colors, over: r.over }).count : now);
    let r = null;
    for (let s = t; s >= 1; s--) {
      r = simplify({ colors: p.colors, over: p.over || {}, keys, target: s });
      const after = countOf(r);
      if (after <= t) return { ...r, after, reach: true };
      if (r.short) break;   // Simplify stops here: a smaller target gets no further
    }
    return { ...r, after: countOf(r), reach: false };
  }
  const proposal = () => (st.simpTarget != null ? proposalFor(st.simpTarget) : { changes: [] });
  /* the regions a change touches, in the summary's words ("Handles, small parts") */
  // regionWords: module level since 2026-12-08 (the Parts tab's spool swap words a spool's regions the same way)
  function renderSimplify() {
    if (!st.simp) { simp.hidden = true; return; }
    simp.hidden = false; simp.replaceChildren();
    const now = stage.filamentsInBuild().count;
    const targets = []; for (let t = now - 1; t >= 2; t--) targets.push(t);
    const props = new Map(targets.map((t) => [t, proposalFor(t)]));
    // the target starts (and stays) on one the look can reach: the largest, as before, when the one asked for is out of reach
    if (!props.get(st.simpTarget)?.reach) st.simpTarget = targets.find((t) => props.get(t).reach) ?? null;
    const p0 = pal(); const keys = stage.keysInBuild(); const w0 = wornLook(p0.colors, keys, p0.over || {});
    // the colors no merge touches: a region with no filament picked (the stage's identification color) and a label stripe
    const fixed = Math.max(0, now - simplify({ colors: p0.colors, over: p0.over || {}, keys, target: Infinity }).count);
    const lowest = targets.length ? props.get(targets[targets.length - 1]) : null;
    const whyNot = (q) => (q && q.reason) || 'No filament of this look can be merged into another without breaking a color rule.';
    const fixedWords = fixed ? ` Parts with no filament picked add ${n(fixed, 'color')} that Simplify leaves as ${fixed === 1 ? 'it is' : 'they are'}.` : '';
    const r = st.simpTarget != null ? props.get(st.simpTarget) : { changes: [], colors: p0.colors, over: p0.over || {}, short: true, reason: whyNot(lowest) + fixedWords, count: now, after: now };
    // the rows read original → final per filament, keys grouped, however many steps the proposal took (a filament merged
    // into one that is then merged itself shows once, where it ends up)
    const rowsOf = (q) => {
      const w1 = wornLook(q.colors, keys, q.over);
      const rows = new Map();   // a unit's own pick that moves counts as "an own pick" on its row rather than a region
      for (const k of Object.keys(w0)) if (w1[k] && w1[k].name !== w0[k].name) { const id = w0[k].name + '|' + w1[k].name; let row = rows.get(id); if (!row) rows.set(id, row = { from: w0[k], to: w1[k], keys: [], own: 0 }); if (k.includes('@')) row.own++; else row.keys.push(k); }
      return rows;
    };
    const rows = rowsOf(r);
    // the proposal is SHOWN on the model while the panel is up (previewPalette: never saved, never in the history), so the
    // visitor sees exactly what would change before saying yes; a proposal with no change shows the look as it is
    if (r.changes.length) stage.previewPalette({ colors: r.colors, over: r.over }); else stage.endPreview?.();
    const after = r.after;
    const chip = (t) => {
      const q = props.get(t), on = st.simpTarget === t;
      // out of reach: greyed, still focusable, its reason on hover and to a screen reader (aria-disabled, not disabled, so the
      // tooltip shows and it can be read)
      if (!q.reach) return el('button.seg.sm.out', { text: String(t), 'aria-label': n(t, 'filament'), 'aria-disabled': 'true', 'aria-pressed': 'false', title: `Not with this look: ${whyNot(q)}${fixedWords}` });
      return el('button.seg.sm' + (on ? '.on' : ''), { text: String(t), 'aria-label': n(t, 'filament'), 'aria-pressed': String(on), onclick: () => { if (st.simpTarget !== t) { st.simpTarget = t; renderSimplify(); if (phone) phone.refresh(); simp.querySelector('.seg.on')?.focus({ preventScroll: true }); } } });
    };
    const both = panelNames([...new Set([...rows.values()].flatMap((c) => [c.from.name, c.to.name]))]), nm = (f) => both.get(f.name) || short(f.name);
    simp.append(...[
      el('div.ihead', {}, [el('b', { text: targets.length ? 'Down to' : 'Use fewer' }), el('button.x', { 'aria-label': 'Close Use fewer', title: 'Keep the look as it is', onclick: closeSimplify }, [icon('x', { size: 14 })])]),
      targets.length ? el('div.track.tgt', { role: 'group', 'aria-label': 'Filaments', style: `grid-template-columns: repeat(${targets.length}, minmax(0, 1fr))` }, targets.map(chip)) : el('p.note', { text: 'This look already prints in two filaments; a shelf deck or label text needs a color that reads against its background, so two is the floor.' }),
      rows.size ? el('div.changes', { role: 'list' }, [...rows.values()].map((c) => el('div.chg', { role: 'listitem', title: `${c.from.name} becomes ${c.to.name}` }, [el('span.sw' + finishClass(c.from.name), { style: swatchStyle(c.from.name, c.from.hex) }), icon('arrow-right', { size: 12 }), el('span.sw' + finishClass(c.to.name), { style: swatchStyle(c.to.name, c.to.hex) }), el('span.what', {}, [`${nm(c.from)} becomes ${nm(c.to)}`, el('small', { text: regionWords(c.keys) + (c.own ? (c.keys.length ? ' and ' : '') + n(c.own, 'own pick') : '') })])]))) : null,
      // what fewer filaments reduces, exactly: spools to own and load, not necessarily colour changes in a print (Astra, 2026-10-19)
      el('p.note.outcome', { text: !r.reach ? `${r.reason} This look stops at ${n(r.after, 'filament')}.` : r.changes.length ? `${n(after, 'filament')}. The model shows it now.` : 'Nothing to change.', title: r.reach && r.changes.length ? 'Nothing else changes. Fewer filaments means fewer spools to own and load; color changes within one print depend on which parts print together.' : null }),
      el('button.key.sm.strong.apply', { text: 'Apply', disabled: !r.changes.length, title: 'Make these changes · one undo step', onclick: () => { const q = proposal(); if (!q.changes.length) return; const was = lookName(pal()).replace(/ · edited$/, ''); if (!/^(Custom look|Instruction colors)$/.test(was)) lastLook = was; st.simp = false; st.simpTarget = null; commitColors('scheme', () => stage.setPalette({ colors: q.colors, over: q.over, on: true })); say(`Down to ${n(stage.filamentsInBuild().count, 'filament')}.`); renderAll(); afterFewer(); } }),   // the panel then reads "<the look> · edited" (decision D4)
    ].filter(Boolean));   // Element.append writes a null as the text "null" (the full pass's C5)
  }

  /* ---------------- the picker (replaces the inspector) ----------------
     js/workspaces/color-picker.js since 2026-12-08: the Parts tab opens the same picker for its "Change color". What stays
     this tab's own goes in: its state, the palette's undo steps, the unit a pick can be kept to, the room's spool */
  const { picker, floatCard, FLOAT_CLEAR, offerBadge, openPicker, closePicker, openSwap, openStrips, stripsRow, renderPicker, closeForm, placeFloat, swapName, afterStore } = createPicker({
    stage, ctx, store, st, root, say, pal, worn, commitColors, unitOfSel, unitWord, unitNo, pick, plateRow, showcaseHint, regionWords, renderAll,
    get phone() { return phone; },   // made further down (it lists the picker as a sheet)
    selectSpool: (hex) => { if (room && room.handle && room.handle.selectSpool) room.handle.selectSpool(hex); },
    deselect: () => { if (st.sel) stage.setSelected(null); },
    spoolTap: true,
  });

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
        el('div.col', {}, [el('b', { text: info.label }), el('span.meta', { text: `${info.qty} of this size · ${n(total, TYPE_PLURAL[info.type] ? TYPE_PLURAL[info.type].replace(/s$/, '') : info.type.toLowerCase(), TYPE_PLURAL[info.type] || info.type.toLowerCase() + 's')} in the build${unitIdx ? ` · unit ${unitIdx}` : ''} · ${info.locked ? 'bought, not printed' : ownPick ? `${ownPick.name} (this ${unitWord()}’s own)` : w ? w.name : 'instruction color'}` })]),
        el('button.x', { title: 'Deselect', 'aria-label': 'Deselect', onclick: () => stage.setSelected(null) }, [icon('x', { size: 16 })]),
      ]),
    );
    if (!info.locked) {
      const chips = el('div.chips');
      const chip = (label, key) => { const ov = info.owner != null ? stage.overrideFor(info.owner, key) : null; chips.appendChild(el('button.zchip' + (st.key === key ? '.on' : '') + (ov ? '.own' : ''), { 'data-key': key, title: ov ? `${label} · this ${unitWord()}’s own color (${ov.name})` : `Pick a filament for the ${label.toLowerCase()}`, onclick: () => openPicker(key, null, () => card.querySelector(`.zchip[data-key="${CSS.escape(key)}"]`)) }, [el('i', { style: `background:${ov ? ov.hex : stage.activeHex(key)}` }), label, ov ? el('span.tag', { text: 'OWN' }) : null])); };
      /* a Chevron part's two regions are its backer and its strips (2026-11-23): Backer picks the body's filament as Body does,
         Strips opens the Strip colours panel (one colour, two-tone or a mix) */
      if (stage.isStripPart?.(sel.id)) {
        chip('Backer', info.type);
        const S = stage.stripInfo(sel.id), hexes = S.slots.map((f) => f.hex);
        const fill = hexes.length > 1 ? `linear-gradient(90deg, ${hexes.map((h, i) => `${h} ${Math.round(i / hexes.length * 100)}% ${Math.round((i + 1) / hexes.length * 100)}%`).join(', ')})` : hexes[0];
        chips.appendChild(el('button.zchip.strips' + (st.strips || st.key === `${info.type}:FACE` ? '.on' : ''), { title: 'Strip colors: one color, two-tone or a mix of up to 9', onclick: () => openStrips(() => card.querySelector('.zchip.strips')) }, [el('i', { style: `background:${fill}` }), 'Strips', hexes.length > 1 ? el('span.tag', { text: String(S.k) }) : null]));
        for (const z of info.zones) if (z !== 'FACE') chip(ZONE_LABEL(z), `${info.type}:${z}`);
      } else {
        chip('Body', info.type);
        for (const z of info.zones) chip(ZONE_LABEL(z), `${info.type}:${z}`);
      }
      card.appendChild(chips);
    }
    const acts = el('div.cacts');
    if (info.links && info.links.length) acts.appendChild(el('a.key.sm', { href: info.links[0].url, target: '_blank', rel: 'noopener', text: `${info.links[0].label || 'Download'} ↗`, onclick: () => stage.trackOut?.(info.links[0].url) }));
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
      el('div.group', {}, [el('span.big', { text: String(store.state.placed.length) }), el('span.unit-lbl', { text: store.state.placed.length === 1 ? 'unit' : 'units' })]),
      ...(dims ? [el('div.group', {}, [el('span.big', { text: dims }), el('span.unit-lbl', { text: 'mm' })])] : []),   // none while the last edit is not drawn (stage.buildSize)
      /* THE SHOWCASE (Joey 2026-10-26: "in the color tab, we should somehow also work in the final scene but call it
         something else, like that way after selecting your colors and stuff you can also view it in this way"): the final
         scene, in these colours, opened from here and back here on its Back (assemble.js THE SHOWCASE). In the dock since
         2026-11-01 (Joey, of making it easier to find: "Yeah all 3"), with its one-time hint over it. NO PARTS LIST BUTTON (Joey,
         the same day: "I just want to not have the get parts list button while in color"): the Showcase is the dock's one orange
         thing, watched or not, and Parts is the tab. With no room to show (?done=off) the dock keeps its button */
      ...(ROOM_FLAG ? [el('div.showcase-at', {}, [
        ...(st.scHint ? [el('button.showcase-hint', { onclick: () => goShowcase() }, ['See it in the room', icon('play', { fill: true, size: 12 })])] : []),
        el('button.cta.showcase', { title: 'Watch your build in its colors, in the room, the way the final scene shows it · Esc comes back here', onclick: () => goShowcase() }, [icon('play', { fill: true, size: 18 }), 'Showcase']),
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
    { el: picker, title: () => st.strips ? 'Strip colors' : st.key ? `${regionOf(st.key)} · ${st.scope === 'unit' ? `this ${unitWord()}${unitNo()}` : typePlural(st.key)}` : st.swap ? `Spool · ${swapName(st.swap)}` : 'Filament', badge: offerBadge, close: () => closePicker() },
    { el: gallery, title: () => st.detail ? st.detail.name : 'Looks' },
    { el: tray, title: () => `Compare · ${trayLooks.length} of ${TRAY_MAX}` },
    { el: sur, title: () => st.owning ? 'Filaments I own' : 'Find your next look' },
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
  function safeArea() { if (phone) { stage.setSafeArea({ left: phone.left(), right: phone.right(), top: phone.top(), bottom: phoneBottom() }); return; } stage.setSafeArea({ left: st.tucked ? 28 : 304 + 28, right: (st.key || st.strips ? 324 : 0) + 28, top: narrow() ? 134 : 90, bottom: st.tray ? 118 + 200 : 118 }); }
  function safe() { safeArea(); if (room && room.handle) room.handle.refit(); }   // the room's shot follows the free region too (the picker opening narrows it)
  /* the bright outline goes round the region being colored, whether a click on the model, the card's chip or the panel chose it */
  function markRegion() {
    const info = st.sel ? stage.partInfo(st.sel.id) : null; let zone = null;
    if (info && info.locked) zone = '';   // bought, not printed: the part itself
    else if (info) { const key = st.strips ? `${info.type}:FACE` : st.key; if (key && key.split(':')[0] === info.type) { const z = key.slice(info.type.length + 1); if (!z || info.zones.includes(z)) zone = z; } }
    stage.setSelRegion?.(zone);
  }
  function renderAll() {
    markRegion();
    if (st.simp && (st.key || st.swap || st.strips)) { st.simp = false; st.simpTarget = null; stage.endPreview?.(); }   // a part or a spool picked while Use fewer shows its proposal: one thing at a time
    renderPanel(); renderGallery(); renderTray(); renderSurprise(); renderSimplify(); renderPicker(); renderCard(); renderDock(); renderShop(); bar.sync(); if (phone) phone.refresh(); safe(); placeFloat(); }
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
  // a click outside the ⋯ menu closes it, as a menu does (after the click's own control has had it: the bubbling phase)
  // (no #ws-colors in the test: the ⋯ re-renders the panel on its own click, so by now its old row is detached from the page)
  document.addEventListener('click', (e) => { if (st.more && !e.target.closest?.('section.look .lacts')) { st.more = false; renderPanel(); } }, { signal });
  document.addEventListener('visibilitychange', autoArm, { signal });
  signal.addEventListener('abort', () => clearTimeout(autoTimer));
  autoArm();
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && st.form) { e.preventDefault(); closeForm(); return; }   // from its fields too: Escape is the form's Back
    // the Looks browser opens with its search box focused, so Escape from there closes it (the full pass's C6: it closed
    // nothing); a box with words in it is cleared first, as a search box does by itself
    if (e.key === 'Escape' && st.gallery && e.target.classList?.contains('gq')) { if (!e.target.value) { e.preventDefault(); closeGallery(); } return; }
    // and so does the picker's: with words in it Escape clears them, empty it closes what is on top
    const emptySearch = e.key === 'Escape' && picker.contains(e.target) && e.target.classList.contains('search') && !e.target.value;
    const tag = (e.target.tagName || '').toLowerCase(); if (!emptySearch && (tag === 'input' || tag === 'select' || tag === 'textarea')) return;
    if (e.key === '\\') { root.hidden = !root.hidden; return; }
    if (e.key === 'Escape') {
      if (st.more) { st.more = false; renderPanel(); panel.querySelector('.iconbtn.more')?.focus({ preventScroll: true }); return; }   // the ⋯ menu, the smallest thing open
      if (st.detail) { st.detail = null; stage.endPreview?.(); renderGallery(); if (phone) phone.refresh(); return; }
      if (st.gallery) { closeGallery(); return; }
      if (st.surprise) { if (st.owning) { leaveOwned(); renderSurprise(); if (phone) phone.refresh(); return; } closeSurprise(); return; }
      if (st.simp) { closeSimplify(); return; }
      if (st.tray) { closeTray(); return; }
      if (st.shop) { st.shop = false; renderShop(); renderCard(); return; }
      if (st.key || st.swap || st.strips) { closePicker(); return; }   // a region's, a spool's or the strips'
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
  if (!phone) stage.watchHover?.('part');   // the row of the part under the pointer lights (onHover)
  stage.setRegionPick?.(true);   // a click takes the region it lands on, the grip as well as the face (Joey 2026-12-22)
  /* ARRIVING TO CHANGE ONE PART'S COLOUR (the Parts tab's filament flow, 2026-12-07: a part's card offers "Change colour"):
     its region's picker opens, when the build has that region and it takes a filament */
  const openKey = ctx.memo && ctx.memo.colorsOpenKey;
  if (openKey) { ctx.memo.colorsOpenKey = null; if (stage.keysInBuild().some((k) => k.key === openKey && !k.locked)) openPicker(openKey); }

  return {
    onHover(unitId, type) { light(type ? { type } : null); },
    onQuality(tier) { if (room && room.handle) room.handle.onQuality(tier); },   // the room re-aims its lights after the tier's rig reset
    onSelect(sel) {
      if (st.form && sel && st.sel && st.sel.id === sel.id) return;   // adding a filament for one region: a click on another of the same part leaves the form as it is
      st.sel = sel;
      if (sel) {
        // the region clicked (sel.zone, '' the body); a part selected any other way, or a label's stripe, opens on its main one
        const info = stage.partInfo(sel.id), z = sel.zone, onStrips = !!stage.isStripPart?.(sel.id) && (z === undefined || z === 'FACE');
        if (info && !info.locked) { st.key = z === '' ? info.type : info.zones.includes(z) ? `${info.type}:${z}` : info.primaryKey; const g = PART_GROUPS.find((x) => x.types.includes(info.type)); if (g) st.shut[g.id] = false; } if (!info || info.owner == null) st.scope = 'all';
        // one selection at a time (2026-12-21): the part takes the place of a spool, a bolt's too, and of the strips unless it wears them
        st.swap = null; st.opener = null; if (!onStrips) st.strips = false;
      }
      /* on a phone a tapped part answers with its card (over the collapsed handles) and the picker's handle, named after
         the region; a tap on a chip or the handle opens the picker. An open sheet covers both (13 over 12), so the sheets
         step down, as Build's inspector does - unless the picker itself is the open sheet: a visitor picking colours taps
         part after part, and the picker follows the tap (the phone journey, 2026-10-19: with the Colors sheet up on
         arrival, a tap on the model lit the part and showed nothing else) */
      if (phone && sel && !phone.isOpen(picker)) phone.collapse();
      renderAll();
    },
    unmount() { if (window.__GEN2_SPOOL_TAP__ === openSwap) delete window.__GEN2_SPOOL_TAP__; leaveRoom(); ac.abort(); unsub(); stage.watchHover?.(false); stage.setRegionPick?.(false); stage.endPreview?.(); stage.setSelected(null); stage.setSafeArea(null); if (phone) phone.destroy(); document.documentElement.classList.remove('ws-gallery'); root.remove(); },   // a look being shown never outlives the workspace, nor does the room
    get cardsPending() { return cards.pending; },   // for the pacing check: how many cards the gallery still owes
    get tray() { return trayLooks.map((t) => t.name); },   // the finalists, for a check
    get surprise() { return { names: sp.cands.map((c) => c.name), colors: sp.cands.map((c) => c.colors), style: sp.style, cap: sp.cap, ownedOnly: sp.ownedOnly, locks: Object.keys(sp.locks), short: sp.short, seed: sp.seed }; },   // the candidates, for a check
    get simplify() { return st.simp ? { target: st.simpTarget, ...proposal() } : null; },   // the proposal, for a check
  };
}
