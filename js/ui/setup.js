/* THE SETUP SHEET (the spec §0's setup flow): mount, length and printer with the live fit line, and the build's name. New
   build lands here on a fresh kit page; the top bar's Mount · Length and Printer chips reopen it at that step. Mount and
   length decide the scene the stage builds at boot (the table, the wall, the rails), so applying them writes the record
   and reloads the page on it - the one boot path the switcher uses too; a printer or name change applies in place. */
import { el, trapTab } from './dom.js';
import { icon } from './icons.js';
import { layoutRules } from '../rules/layout.js';
import { standUp, slotWords } from '../rules/stand.js';
import { settleToward } from '../rules/settle.js';
import { serializeBuild } from '../rules/schema.js';
import { generateManifest } from '../generate.js';
import { buildName } from './names.js';
import { attachHint, hideHint } from './hint.js';   // the mount cards' hover clips (2026-12-11)

// eslint-disable-next-line no-undef
const G = typeof GEN2 !== 'undefined' ? GEN2 : null;   // the planner's catalog: a classic-script LEXICAL global, not a globalThis property
const MOUNT_NOTE = { 'under-table': 'Needs wood screws', tabletop: 'No tools', wall: 'Needs wood screws · anchors on drywall' };
const MOUNT_ICON = { 'under-table': 'desk', tabletop: 'table', wall: 'wall' };
/* each mount's card wears a photo of the real thing (Joey 2026-12-11: "add background images to each mount method here, we
   could use the 3 mounting methods from my last video"): stills from the Tabletop Kit assembly video, sent by the video
   session, 720 x 480 WebP in img/mount (img/parts is the parts repo's, not this one's) */
/* each step tab wears an icon (Joey 2026-12-11: "those 3 steps above feels almost lost into this menu, can we maybe add icons
   for each of them?"): the mount chosen so far, a ruler for the length, the printer */
const STEP_ICON = { mount: (d) => MOUNT_ICON[d.mount] || 'table', length: () => 'ruler', printer: () => 'printer-3d' };
/* and a short looping clip of each going up, on hover (Joey 2026-12-11: "on hover over the under-table, tabletop and wall mount
   ... short clips that play like a tool tip, looping showing those installation methods"), cut by the video session from the
   same video: 640 x 426, 8 s, muted, the last half second dissolving into the first */
const MOUNT_CLIP = {
  'under-table': { video: 'img/mount/mount-under-table.mp4', text: 'The unit slides onto rails screwed under the table, then the drawers go in.' },
  tabletop: { video: 'img/mount/mount-tabletop.mp4', text: 'It stands on its own on any table or bench.' },
  wall: { video: 'img/mount/mount-wall.mp4', text: 'The cases go straight onto the wall, then the drawers slide in.' },
};
const MOUNT_IMG = { 'under-table': 'img/mount/mount-under-table.webp', tabletop: 'img/mount/mount-tabletop.webp', wall: 'img/mount/mount-wall.webp' };

/* a mount card's hover clip: the bubble sits under the row of cards, centred on the card (beside it, it covered the next one) */
function withClip(m, row, card) {
  const c = MOUNT_CLIP[m.id];
  if (c) attachHint(card, { title: m.label, text: c.text, video: c.video, poster: MOUNT_IMG[m.id], photo: true, below: true }, row);
  // and its line under the card (a link cannot sit inside the card's button): the full video, or the install guide
  const link = mountLink(m);
  return link ? el('div.mcell', {}, [card, link]) : card;
}
/* WATCH THE FULL BUILD (Joey 2026-12-11, via the video session: "should we somehow have a link for users to watch the full
   tabletop build or maybe have it open in a model viewer on the planner?" - a window over the sheet, so a visitor mid-setup
   watches and carries on). Nothing from YouTube loads until the link is pressed (the no-cookie player, as the website plays
   this video); the window keeps "Open on YouTube" for anyone who would rather watch there. The other two mounts have no full
   video yet: their line is the site's install guide. */
const MOUNT_LINK = {
  tabletop: { video: { id: 'Ur0XpESsifs', title: 'Modulith Tabletop Kit: Full Assembly Guide', length: '12:37' } },
  'under-table': { guide: 'https://modulith.systems/instructions/under-table/' },
  wall: { guide: 'https://modulith.systems/instructions/wall-mount/' },
};
function mountLink(m) {
  const l = MOUNT_LINK[m.id];
  if (!l) return null;
  if (l.video) return el('button.mlink.watch', { type: 'button', title: `${l.video.title} · ${l.video.length}`, 'aria-label': `Watch the full build, ${l.video.length}`, onclick: () => openVideo(l.video) }, [el('span.pl', {}, [icon('play', { size: 12, fill: true })]), el('span.mt', { text: 'Watch the full build' }), el('span.ml', { text: l.video.length })]);
  return el('a.mlink', { href: l.guide, target: '_blank', rel: 'noopener' }, [el('span.mt', { text: 'Install guide' }), icon('arrow-square-out', { size: 14 })]);
}
function openVideo(v) {
  const ret = document.activeElement;
  const veil = el('div', { id: 'ws-video', role: 'dialog', 'aria-modal': 'true', 'aria-label': v.title });
  // Escape closes this window only: caught on the window, before the setup sheet's own listener on the document
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  const close = () => { veil.remove(); window.removeEventListener('keydown', onKey, true); if (ret && typeof ret.focus === 'function' && document.contains(ret)) { try { ret.focus(); } catch { /* gone */ } } };
  window.addEventListener('keydown', onKey, true);
  const frame = el('iframe', { src: `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`, title: v.title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
  const x = el('button.x', { type: 'button', 'aria-label': 'Close the video', onclick: close }, [icon('x', { size: 16 })]);
  const box = el('div.vbox.glass', {}, [
    el('div.vhead', {}, [el('b', { text: v.title }), x]),
    el('div.vframe', {}, [frame]),
    el('div.vfoot', {}, [el('span', { text: v.length }), el('a.lnk', { href: `https://youtu.be/${v.id}`, target: '_blank', rel: 'noopener', text: 'Open on YouTube ↗' })]),
  ]);
  veil.appendChild(box);
  veil.addEventListener('click', (e) => { if (e.target === veil) close(); });
  trapTab(veil, box);
  document.body.appendChild(veil);
  x.focus();
}
/* the cards' bars are drawn to scale: the longest length fills its card */
const LONGEST = Math.max(270, ...((G?.lengths || []).map((l) => l.id)));
/* a case seen from the side: its front on the left, the length running front to back under it (a case, not a drawer: Joey
   2026-12-11, "users might be building cabinets or shelving") */
const LENGTH_DIAGRAM = '<svg viewBox="0 0 140 58" width="140" height="58" aria-hidden="true">'
  + '<rect x="18" y="8" width="104" height="26" rx="3" fill="none" stroke="currentColor" stroke-width="2" opacity=".55"/>'
  + '<rect x="12" y="6" width="9" height="30" rx="2" fill="var(--orange)"/>'
  + '<path d="M16 46 H124" stroke="var(--orange)" stroke-width="2"/><path d="M16 46 l6 -4 M16 46 l6 4 M124 46 l-6 -4 M124 46 l-6 4" stroke="var(--orange)" stroke-width="2" fill="none" stroke-linecap="round"/>'
  + '<text x="16" y="57" font-size="8" fill="currentColor" opacity=".75">front</text><text x="124" y="57" font-size="8" fill="currentColor" opacity=".75" text-anchor="end">back</text>'
  + '<text x="70" y="25" font-size="9" font-weight="700" fill="currentColor" text-anchor="middle">length</text></svg>';
const LENGTH_NAME = (l) => (l.tagline || '').split(' · ')[0] || '';
const LENGTH_INSIDE = (l) => ((l.tagline || '').match(/(\d+)mm inside/) || [])[1] || null;
const LENGTH_USE = (l) => (l.tagline || '').split(' · ').slice(2).join(' · ');
const UNIT_W = G?.units?.widthMM || 88;

/* the bed a printer choice means: null = any printer */
export function bedOf(printer, customBed) {
  if (!printer || printer === 'any') return null;
  if (printer === 'custom') { const x = Number(customBed?.x), y = Number(customBed?.y); return x > 0 && y > 0 ? { x, y } : null; }
  const p = (G?.printers || []).find((q) => q.id === printer);
  return p && p.x ? { x: p.x, y: p.y } : null;
}
/* the widest case that prints at this length on this bed (0 = not even 1W); any printer = 4 */
export function maxW(len, bed) {
  if (!bed) return 4;
  for (let k = 4; k >= 1; k--) if ((k * UNIT_W <= bed.x && len <= bed.y) || (k * UNIT_W <= bed.y && len <= bed.x)) return k;
  return 0;
}
export function fitLine(len, printer, customBed) {
  const bed = bedOf(printer, customBed);
  if (!bed) return 'Any printer · every size is available. Pick a printer to gray out the sizes that won’t fit its bed.';
  const k = maxW(len, bed);
  return k ? `Bed ${bed.x}×${bed.y} · at ${len} mm you can print cases up to ${k}W.` : `Bed ${bed.x}×${bed.y} · a ${len} mm case won’t fit this bed even at 1W. Pick a shorter length or another printer.`;
}
/* WHICH PRINTER PEOPLE HAVE, as event names (2026-12-23): this is what decides which machines the list holds. The old planner
   sent `printer:<id>` and the cutover (2026-10-23) lost it. `was` and `now`: { printer, customBed }. A new build always says
   it, 'skipped' when it was left on Any printer; an edit only when the printer or the typed bed is another one. A typed bed
   goes out rounded to 5 mm, enough to see which machine is missing */
export function printerEvents(was, now, fresh) {
  const id = now.printer || 'any', bed = id === 'custom' ? bedOf(id, now.customBed) : null, old = bedOf('custom', was.customBed);
  if (!fresh && id === (was.printer || 'any') && (!bed || (old && old.x === bed.x && old.y === bed.y))) return [];
  const mm = (n) => Math.round(n / 5) * 5;
  return [fresh && id === 'any' ? 'printer:skipped' : `printer:${id}`, ...(bed ? [`bed:${mm(bed.x)}x${mm(bed.y)}`] : [])];
}
/* the units of a record that are not in another length's lineup */
export function strandedAt(record, len) {
  try { const R = layoutRules({ ...record, length: len }, G); return (record.placed || []).filter((p) => !R.sizeExists(p.w, p.hh / 2, p.fill)); } catch { return []; }
}
/* a fresh build's one starter unit: the first drawer size this lineup has, so the model is never empty */
export function starterUnit(record) {
  const R = layoutRules(record, G);
  for (const [w, h] of [[2, 1], [1, 1], [2, 0.5], [1, 0.5], [3, 1]]) if (R.sizeExists(w, h, 'decor')) return { id: 1, x: 0, y: 0, w, hh: h * 2, fill: 'decor', shelves: 0 };
  return { id: 1, x: 0, y: 0, w: 1, hh: 2, fill: 'decor', shelves: 0 };
}
/* THE BLANK SLATE'S STAND-IN (2026-12-07): a record with no units cannot be drawn (the generator needs one), so the stage
   boots on a copy holding one starter unit on its mount's edge, hides it (main.js setBlank) and keeps it only as the place
   the first "+" is measured from. The store keeps the empty record. { record, blank: true, empty } for createStage's
   repair hook, or null when the copy cannot be made. */
export function blankStandIn(record, deps = {}) {
  try {
    const t = JSON.parse(JSON.stringify(record));
    t.placed = [starterUnit(t)]; t.nextId = Math.max(2, Number(t.nextId) || 2);
    const R = layoutRules(t, G, deps);
    if (R.rebaseToMountEdge) R.rebaseToMountEdge();
    if (R.clampGrid) R.clampGrid();
    if (R.syncTabletopGrid) R.syncTabletopGrid();
    return { record: t, blank: true, empty: record };
  } catch { return null; }
}

/* ctx: { store, builds, say }; opts: { step: 'mount' | 'length' | 'printer', fresh: boolean, first: boolean }
   `first` (2026-12-07): the sheet a first-time visitor meets before anything else, over the example build (app.js says
   who that is). It is a fresh setup that can be skipped: Skip, Escape or a click outside leave the example as it is, and
   onSkip tells the caller. Its name starts as "My build", not the example kit's. */
export function openSetup(stage, ctx, { step = 'mount', fresh = false, first = false, onSkip = null } = {}) {
  const store = ctx.store;
  const s0 = store.state;
  // the name as the switcher shows it (names.js buildName: a kit's "GEN2 185 Tabletop …" loses the GEN2, the 2026-10-16
  // no-GEN2 rule; the UX plugins trial found the raw name here, 2026-11-17); Apply renames only when the field was edited
  const shownName = ctx.builds ? buildName(ctx.builds.name) : '';
  const draft = { name: first ? 'My build' : shownName, mount: s0.mount || 'tabletop', length: Number(s0.length) || 185, printer: s0.printer || 'any', customBed: { x: s0.customBed?.x || '', y: s0.customBed?.y || '' }, spaceW: s0.spaceW || '', spaceH: s0.spaceH || '' };
  const STEPS = ['mount', 'length', 'printer'];
  let cur = STEPS.includes(step) ? step : 'mount';
  let refusal = '';   // why the last Apply was refused (the generator's words), shown in the foot until the next one
  const prev = document.getElementById('ws-setup'); if (prev) prev.remove();
  /* TWO JOBS, TWO SHAPES (2026-12-08). A NEW build is walked: numbered steps and Next, as Joey set them. An EXISTING build is
     edited: the same three pages as plain tabs, no Next, one orange "Apply changes" with Cancel beside it, and the
     keyboard starts on the chosen card of the page it opened on, not in the Name field (a stray key renamed the build).
     `fresh` is the difference, and a build stops being fresh the moment it is started. */
  const veil = el('div', { id: 'ws-setup', role: 'dialog', 'aria-modal': 'true', 'aria-label': fresh ? 'Set up your build' : 'Build settings' });
  const box = el('div.glass.setup-box' + (fresh ? '' : '.edit'));   // .edit: an existing build's sheet, compact on a phone (app.css)   // not .sheet: that is the phone's bottom-sheet class (a collapsed peek)
  veil.appendChild(box);
  (document.getElementById('ws') || document.body).appendChild(veil);   // inside the workspace root: the glass rules are scoped to #ws, and its children take pointer events
  const ret = document.activeElement;   // where focus goes back to when the sheet closes
  const close = () => { veil.remove(); document.removeEventListener('keydown', onKey, true); if (ret && typeof ret.focus === 'function' && document.contains(ret)) { try { ret.focus(); } catch { /* gone */ } } };
  trapTab(veil, box);
  const skip = () => { close(); if (onSkip) onSkip(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (first) skip(); else close(); } };
  /* on the way DOWN (capture): Escape belongs to the dialog alone. As a bubbling listener it shared the key with the page
     behind (Build's own Escape closes the issue card and disarms), which nobody saw while the keyboard started in the Name
     field, whose keys that handler skips; with the keyboard on a card, one Escape closed the sheet and the card behind it */
  document.addEventListener('keydown', onKey, true);
  veil.addEventListener('click', (e) => { if (e.target !== veil) return; if (first) skip(); else if (!fresh) close(); });

  const mountDef = (id) => (G?.mounts || []).find((m) => m.id === id);
  const blocked = (len) => draft.mount === 'tabletop' && !!(G?.lengths || []).find((l) => l.id === len)?.noTabletop;
  const stranded = () => (fresh ? [] : strandedAt(s0, draft.length));
  const changesScene = () => fresh || draft.mount !== s0.mount || draft.length !== Number(s0.length);
  /* WHAT APPLY WRITES: the sheet's choices on a record `s` with its rules `R`, as one function, so the committed record, the
     candidate the generator checks first and the count above Apply are the same thing. A CHANGE OF MOUNT ADDS NOTHING
     (Joey, 2026-10-21: "i don't want switching between mounting types to automatically add units"): setMount slides the
     layout against the new surface, and any gap under (or above) part of it stays an empty slot to fill in Build, shown red
     there and as ghosts on the stage, with no instructions until it is filled (Fill all fills them on request). */
  function applyDraft(s, R) {
    s.printer = draft.printer;
    s.customBed = draft.printer === 'custom' ? { x: Number(draft.customBed.x), y: Number(draft.customBed.y) } : null;
    const asks = !!mountDef(draft.mount)?.askSpace;
    s.spaceW = asks && draft.spaceW ? Number(draft.spaceW) : null;
    s.spaceH = asks && draft.spaceH ? Number(draft.spaceH) : null;
    s.length = draft.length;
    // a new build starts EMPTY (2026-12-07, Joey: "should it instead maybe be a blank slate so the user doesn't have to
    // delete it?"): the first unit is the visitor's own choice of type and size, placed on the one "+" the surface shows
    if (fresh) { s.placed = []; s.nextId = 1; s.selectedUnit = null; delete s.labelList; delete s.labelAssign; }
    const switched = draft.mount !== s.mount;
    if (R.setMount) R.setMount(draft.mount); else s.mount = draft.mount;
    // a change of mount settles the layout toward the new surface (js/rules/settle.js, Joey 2026-10-25): moves only, adds nothing.
    // No toast or pulse for it: a mount change reloads the page (the stage's parts pool is fixed at boot), so the board the
    // visitor sees next is already settled (Terra 01a174b5 asked)
    if (switched && !fresh) settleToward(s, R);
    // the starter sits on its mount's edge. setMount rebases only on a CHANGE of mount, and a fresh Tabletop build from a
    // Tabletop kit is not one. The stress test, 2026-10-15: the starter stayed at the top, syncTabletopGrid grew the grid
    // under it, and the page stopped on "A unit is floating", with no way back
    if (fresh && R.rebaseToMountEdge) R.rebaseToMountEdge();
    if (R.clampGrid) R.clampGrid();
    if (R.syncTabletopGrid) R.syncTabletopGrid();
  }
  /* the record Apply would write, built on a copy with the store's own normalising after it (commit() runs
     enforceMountLength and syncTabletopGrid): nothing in the store or its history changes (Sol 01a15c9b: a refused change
     that was committed and undone stayed on the Redo stack, one Redo from the dead end) */
  function candidate() {
    const t = JSON.parse(JSON.stringify(store.state));
    const deps = { tabletop: globalThis.GEN2_TABLETOP };
    const R = layoutRules(t, G, deps);
    applyDraft(t, R);
    R.enforceMountLength(); R.syncTabletopGrid();
    // the empty slots it would have: the cases Build's "Fill all" would add (standUp on a further copy), counted, not added
    const u = JSON.parse(JSON.stringify(t));
    return { record: serializeBuild(t), slots: standUp(u, layoutRules(u, G, deps)).added };
  }
  const slotsAfter = () => { try { return candidate().slots; } catch { return 0; } };

  function render() {
    hideHint();   // a mount card under a clip bubble is about to be rebuilt; a removed card never fires mouseleave (Terra 01a26651)
    /* a press re-renders the sheet, which removes the button that was pressed: the keyboard goes back to where the press
       was (the chosen card after a card, the selected tab after a tab or Back or Next), or Tab would walk out of the
       dialog into the page behind it (Terra 01a25900) */
    const had = document.activeElement && box.contains(document.activeElement) ? (document.activeElement.matches('select.printer') ? 'printer' : document.activeElement.closest('.body') ? 'body' : document.activeElement.closest('.namerow') ? 'name' : 'tab') : null;
    box.replaceChildren();
    box.appendChild(el('div.head', {}, [
      el('div', {}, [el('h2', { text: fresh ? 'Set up your build' : 'Build settings' }), el('p.sub', { text: first ? 'Two choices to start: where it mounts and how long the cases are. You can change both later.' : fresh ? 'Where it mounts and how long the cases are, then your first unit. The printer is optional.' : 'Mount and length rebuild the scene. The printer grays out sizes that won’t fit and sets how long rail sections are.' })]),
      first ? el('button.key.skip', { text: 'Skip', title: 'Look around the example build first · New build in the build menu brings this back', onclick: skip }) : fresh ? null : el('button.x', { title: 'Close', 'aria-label': 'Close', onclick: close }, [icon('x', { size: 18 })]),
    ]));
    const nameIn = el('input.name', { type: 'text', maxlength: '60', value: draft.name, placeholder: 'Build name · e.g. Garage bench', 'aria-label': 'Build name', autocomplete: 'off' });
    nameIn.addEventListener('input', () => { draft.name = nameIn.value; });
    box.appendChild(el('label.namerow', {}, [el('span', { text: 'Name' }), nameIn]));
    // the steps
    const bed = bedOf(draft.printer, draft.customBed);
    const pr = (G?.printers || []).find((p) => p.id === draft.printer);
    const stepVal = { mount: mountDef(draft.mount)?.label || draft.mount, length: `${draft.length} mm`, printer: draft.printer === 'any' ? 'Optional' : draft.printer === 'custom' ? (bed ? `Custom ${bed.x}×${bed.y}` : 'Custom bed') : (pr?.label || '').split(' / ')[0] };
    box.appendChild(el('div.track.steps', { role: 'tablist' }, STEPS.map((id, i) => el('button.seg' + (cur === id ? '.on' : ''), { role: 'tab', 'aria-selected': String(cur === id), onclick: () => { cur = id; render(); } }, [el('span.sico', {}, [icon(STEP_ICON[id] ? STEP_ICON[id](draft) : 'cube', { size: 20 })]), el('span.stx', {}, [el('b', { text: `${fresh ? `${i + 1} · ` : ''}${id === 'mount' ? 'Mount' : id === 'length' ? 'Length' : 'Printer'}` }), el('span', { text: stepVal[id] })])]))));
    const body = el('div.body');
    if (cur === 'mount') {
      const mrow = el('div.cards.mounts', { role: 'group', 'aria-label': 'Mount' });
      body.appendChild(mrow);
      mrow.append(...(G?.mounts || []).map((m) => withClip(m, mrow, el('button.card' + (draft.mount === m.id ? '.on' : '') + (MOUNT_IMG[m.id] ? '.photo' : ''), { 'aria-pressed': String(draft.mount === m.id), style: MOUNT_IMG[m.id] ? `--mimg: url("${new URL(MOUNT_IMG[m.id], location.href).href}")` : null, onclick: () => { if (m.id !== draft.mount) { draft.spaceW = ''; draft.spaceH = ''; } draft.mount = m.id; if (blocked(draft.length)) draft.length = 185; render(); } }, [   // a workable area belongs to the mount it was typed for (Terra 01a13595)
        el('span.ico', {}, [icon(MOUNT_ICON[m.id] || 'table', { size: 28 })]), el('b', { text: m.label }), el('span.blurb', { text: (m.blurb || '').split('. ')[0].replace(/\.$/, '') }), el('span.note', { text: MOUNT_NOTE[m.id] || '' }),
      ]))));
      const m = mountDef(draft.mount);
      if (m?.askSpace) {
        const num = (key, label) => { const i = el('input', { type: 'number', min: '0', step: '10', value: draft[key] || '', placeholder: 'optional', 'aria-label': label }); i.addEventListener('input', () => { draft[key] = i.value; }); return el('label.num', {}, [el('span', { text: label }), i, el('span.unit', { text: 'mm' })]); };
        body.appendChild(el('div.space', {}, [el('p.hint', { text: `Workable area · ${m.spaceHint} The grid can’t outgrow it.` }), el('div.row', {}, [num('spaceW', 'Width'), num('spaceH', 'Height')])]));
      }
      body.appendChild(el('p.tip', { text: m?.planTip || '' }));
    } else if (cur === 'length') {
      /* WHAT LENGTH MEANS (Joey 2026-12-11: "how are new users supposed to know what to select on this page, like what does
         length mean to a new user?"): one plain line, and a side view of a case with the length running front to back */
      body.appendChild(el('div.lenhelp', {}, [
        el('span.lendia', { html: LENGTH_DIAGRAM }),
        el('p', { text: 'Length is how long the cases are, from front to back, the same for every unit in the build. Pick it by what you’ll store, and check it fits your shelf, desk or wall.' }),
      ]));
      body.appendChild(el('div.cards.lengths', { role: 'group', 'aria-label': 'Length' }, (G?.lengths || []).map((l) => {
        const noTab = blocked(l.id), k = maxW(l.id, bed), fits = k >= 1, dis = noTab || !fits;
        const badge = noTab ? 'NO TABLETOP' : !fits ? 'WON’T FIT' : l.id === 185 ? 'RECOMMENDED' : '';
        const lost = fresh ? 0 : strandedAt(s0, l.id).length;
        return el('button.card.len' + (draft.length === l.id ? '.on' : '') + (dis ? '.dis' : ''), { 'aria-pressed': String(draft.length === l.id), 'aria-disabled': dis ? 'true' : null, title: noTab ? l.noTabletop : !fits ? `Even a 1W case won’t fit your bed at ${l.id} mm.` : null, onclick: () => { if (dis) { ctx.say(noTab ? '59 is too shallow for a Tabletop build · use Under-Table or Wall.' : `Even a 1W case won’t fit your bed at ${l.id} mm.`); return; } draft.length = l.id; render(); } }, [
          el('span.stripe', { style: `background:${l.color}; width:${Math.max(18, Math.round(l.id / LONGEST * 100))}%` }), el('div.lrow', {}, [el('b', { text: `${l.label} mm` }), badge ? el('span.badge' + (badge === 'RECOMMENDED' ? '.rec' : '.warn'), { text: badge }) : null]),
          el('span.lname', { text: LENGTH_NAME(l) + (LENGTH_INSIDE(l) ? ` · ${LENGTH_INSIDE(l)} mm inside` : '') }), el('span.use', { text: LENGTH_USE(l) }),
          lost ? el('span.lost', { text: `${lost} of your ${s0.placed.length} units aren’t in this lineup` }) : null,
        ]);
      })));
    } else {
      const sel = el('select.printer', { 'aria-label': 'Printer' });
      const groups = new Map();
      for (const p of G?.printers || []) { const g = p.group || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); }
      for (const [g, list] of groups) {
        const opts = list.map((p) => el('option', { value: p.id, text: p.x ? `${p.label} (${p.x}×${p.y})` : p.label }));
        if (g) sel.appendChild(el('optgroup', { label: g }, opts)); else for (const o of opts) sel.appendChild(o);
      }
      sel.appendChild(el('option', { value: 'custom', text: 'Custom bed size…' }));
      sel.value = draft.printer;
      sel.addEventListener('change', () => { draft.printer = sel.value; render(); });
      body.appendChild(el('label.selrow', {}, [el('span', { text: 'Printer' }), sel]));
      if (draft.printer === 'custom') {
        const num = (key) => { const i = el('input', { type: 'number', min: '50', max: '2000', step: '1', value: draft.customBed[key], placeholder: key.toUpperCase(), 'aria-label': `Bed ${key.toUpperCase()}` }); i.addEventListener('input', () => { draft.customBed[key] = i.value; fit.textContent = fitLine(draft.length, draft.printer, draft.customBed); }); return i; };
        body.appendChild(el('div.row.bed', {}, [el('span', { text: 'Bed' }), num('x'), el('span', { text: '×' }), num('y'), el('span.unit', { text: 'mm' })]));
      }
      /* what the choice does, all of it (2026-12-07): the old line said a printer "only greys out the sizes that won't fit",
         but the bed also sets how the rails and wall sections are split (generate.js bedLimits). And the answer for someone
         with several printers, since a build holds one */
      body.appendChild(el('p.hint', { text: 'Optional. Choose the printer you’ll print this build on, or leave it on Any printer. It limits which sizes you can place and how long the rail and wall-mount sections are.' }));
      body.appendChild(el('p.hint', { text: 'Using several printers? Pick the smallest one you want every part to fit.' }));
    }
    box.appendChild(body);
    const fit = el('p.fit' + (draft.printer === 'any' ? '.any' : ''), { text: fitLine(draft.length, draft.printer, draft.customBed) });   // .any: nothing is limited, so a phone's edit sheet leaves the sentence out
    const lost = stranded();
    const slots = !fresh && draft.mount !== s0.mount ? slotsAfter() : 0;
    const i = STEPS.indexOf(cur);
    box.appendChild(el('div.foot', {}, [
      fit,
      lost.length ? el('p.warn', { text: `${lost.length} of your units aren’t in the ${draft.length} lineup · swap them for sizes it has before changing the length.` }) : null,   // the stage can't show them (2026-10-20: the old promise, "they stay on the board flagged", ended on "Can't show this build yet")
      slots ? el('p.warn.stand', { text: `As a ${mountDef(draft.mount)?.label || draft.mount} build it will have ${slotWords(draft.mount, slots)} · Apply adds nothing: fill ${slots === 1 ? 'it' : 'them'} in Build before it can be assembled.` }) : null,
      refusal ? el('p.warn.refused', { role: 'alert', text: refusal }) : null,
      // what the one button will do, said beside it and not in its label (a label that changes reads as a different button)
      !fresh && changesScene() ? el('p.fit.rebuilds', { text: 'Applying a new mount or length rebuilds the scene.' }) : null,
      /* Next is the orange one until the last step, Apply a plain button beside it (Joey 2026-10-27: the length "is extremely
         easy to overlook ... you instantly want to click the apply button and not the next button"); on Printer, Apply */
      el('div.btns', {}, (() => {
        const last = i === STEPS.length - 1;
        const words = fresh ? 'Start build' : 'Apply changes';
        // an existing build is edited, not walked: no Back or Next, Cancel and the one orange button (see the top of openSetup)
        if (!fresh) return [el('span.spacer'), el('button.key.cancel', { text: 'Cancel', onclick: close }), el('button.cta.apply', { onclick: apply }, [words, icon('arrow-right', { size: 18 })])];
        /* on Length the orange button is the way out and the printer the plain one beside it (2026-12-07): the printer is
           optional, and an orange "Next · Printer" led a newcomer into a list of some fifty printers. Mount keeps its orange
           Next, as before */
        const done = last || cur === 'length';
        return [
          i > 0 ? el('button.key', { text: 'Back', onclick: () => { cur = STEPS[i - 1]; render(); } }) : null,
          el('span.spacer'),
          last ? null : done ? el('button.key.next', { text: 'Next · Printer (optional)', onclick: () => { cur = STEPS[i + 1]; render(); } }) : el('button.key.apply', { text: words, onclick: apply }),
          done ? el('button.cta', { onclick: apply }, [words, icon('arrow-right', { size: 18 })])
            : el('button.cta.next', { onclick: () => { cur = STEPS[i + 1]; render(); } }, [`Next · ${STEPS[i + 1] === 'length' ? 'Length' : 'Printer'}`, icon('arrow-right', { size: 18 })]),
        ];
      })()),
    ]));
    refocus(had);
  }
  // (the printer list goes back to itself: a pick re-renders the sheet, Terra 01a2591c)
  const refocus = (had) => { if (!had || had === 'name') return; const n = (had === 'printer' && box.querySelector('select.printer')) || (had === 'body' && box.querySelector('.body button.card.on, .body button.on')) || box.querySelector('.steps .seg.on'); if (n) { try { n.focus({ preventScroll: true }); } catch { /* jsdom */ } } };
  async function apply() {
    if (blocked(draft.length)) { cur = 'length'; render(); ctx.say('59 is too shallow for a Tabletop build.'); return; }
    const bed = bedOf(draft.printer, draft.customBed);
    if (draft.printer === 'custom' && !bed) { cur = 'printer'; render(); ctx.say('Type both bed sizes, or pick Any printer.'); return; }
    const sceneChange = changesScene();
    refusal = '';
    // never reload into a record the stage cannot show (the boot would stop on "Can't show this build yet"): the generator
    // checks the candidate first, and a refusal leaves the record, its history and the address as they were
    // (asked as the stage asks: a build with empty slots is an in-progress preview, not a refusal - generate.js opts.voids)
    let slots = 0;
    if (sceneChange) {
      // an empty build (a fresh one; or a blank slate whose mount or length is being changed: Sol 01a253a7) is nothing the
      // generator can draw: the check is on what the stage will boot with, its stand-in. The record committed stays empty
      let g = null; try { const c = candidate(); slots = c.slots; const shown = c.record.placed.length ? c.record : blankStandIn(c.record, { tabletop: globalThis.GEN2_TABLETOP })?.record; g = shown ? generateManifest(shown, { voids: true }) : null; } catch { g = null; }
      if (!g || !g.manifest) {
        refusal = `Can’t apply this: ${(g && g.errors.length ? g.errors : ['the parts can’t be built this way.']).join(' ')}`;
        render(); return;
      }
    }
    const mountChange = !fresh && draft.mount !== s0.mount;   // read before the commit: s0 is the live record
    const events = printerEvents(s0, draft, fresh);
    if (first) { try { stage.track?.('firstrun:started'); } catch { /* counting only */ } }
    store.flush();
    store.commit((s, R) => { applyDraft(s, R); }, 'setup');
    store.flush();
    if (mountChange && slots) { try { sessionStorage.setItem('gen2-setup-note', `${mountDef(draft.mount)?.label || draft.mount}: ${slotWords(draft.mount, slots)} to fill · they show red in Build, where Fill all adds 1W cases.`); } catch { /* no storage: no note */ } }
    // an untouched field passes the stored name back, as before: the shown one drops a kit's GEN2, and writing it would rename
    if (ctx.builds && draft.name.trim()) await ctx.builds.rename(!first && draft.name.trim() === shownName.trim() ? ctx.builds.name : draft.name);
    await ctx.builds?.settled?.();   // the save lands first (the stale-tab guard reads it at the reload)
    // refused, because another tab saved this build: the stale notice is up, so the sheet just goes, without its focus
    // return, the remount or "Setup applied." (the guard's review, 2026-10-22)
    if (ctx.builds?.stale) { veil.remove(); document.removeEventListener('keydown', onKey, true); return; }
    close();
    /* events leave 400 ms apart (main.js paceSend) and the reload comes after 200, so the page that comes back sends them (app.js) */
    let kept = false; if (sceneChange && events.length) { try { sessionStorage.setItem('gen2-setup-events', JSON.stringify(events)); kept = true; } catch { /* no storage: sent now, as far as they get */ } }
    if (!kept) for (const n of events) { try { stage.track?.(n); } catch { /* counting only */ } }
    if (sceneChange) { ctx.say('Rebuilding the scene…'); setTimeout(() => location.reload(), 200); }
    else {
      /* a printer change alters the model too since 2026-10-19 (the under-table rails' and wall brackets' sections follow
         the bed, generate.js bedLimits). Build and Labels push every settled record change into the stage themselves;
         from Parts, Assemble or Colors nothing would, and the model would keep the old sections until the next edit */
      if (!['build', 'labels'].includes(document.documentElement.dataset.ws) && stage && typeof stage.update === 'function') {
        try { await stage.update(store.serialize()); } catch { /* the stage keeps its last scene */ }
      }
      if (ctx.remount) ctx.remount(); ctx.say('Setup applied.');   // the top bar's chips are built at mount: a printer or name change shows after a remount
    }
  }
  render();
  // focus moves into the dialog: the name field on a desktop; on a phone the first button, since a focused field raises the
  // keyboard over the sheet before anything was asked for (Joey, 2026-10-18, tapping the mount chip on his phone)
  const phone = typeof matchMedia === 'function' && matchMedia('(max-width: 1023px)').matches;   // (none under jsdom: Terra 01a15096)
  // (an edit starts on the chosen card of its page: the Name field is the last thing an edit came for)
  setTimeout(() => { try { ((fresh ? (phone ? null : box.querySelector('input.name')) : box.querySelector('.body button.card.on, .body button.on')) || box.querySelector('button')).focus({ preventScroll: true }); } catch { /* jsdom */ } }, 0);   // (preventScroll: a card focused while the sheet is still sliding in scrolled the page behind it)
  return { close };
}
