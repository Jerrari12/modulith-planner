/* THE FILAMENT FLOW in the Parts tab (Joey, 2026-12-07; on for everyone 2026-12-08, off with ?partsflow=0). The plan is in
 * D:\Claude - Output\parts-tab-ideas-2026-12-07\IDEAS.md.
 *
 * IT IS THE TAB'S BACKGROUND (Joey, 2026-12-08: "remove the assembly view from this tab completely and make 3d flow and
 * top-down the main views, not in a modal box but seamlessly the entire background"). The 3D flow or the Top-down drawing
 * fills the window behind the list, the bars and the dock, framed in the area they leave clear; the finished build is not
 * shown on this tab (Build and Assemble show it). Until then it was a glass pane between the panels with a third view,
 * "Assembly", and it stepped aside when the pane was under 520 x 420 px.
 *
 * ONE PICTURE (Joey, 2026-12-09: "i don't think we need the top down view anymore on desktop, it's not very different from
 * this don't you think?"). The 3D flow is the tab's picture; the flat Top-down drawing went, with its switch (it was its own
 * pill beside Filter and Reset view). It drew the same flow without the models, so it added a choice and no information.
 *
 * WHERE: everywhere but a phone, whose sheet covers the screen and has the Flow list (js/workspaces/flow-list.js) instead.
 *
 * Static at rest: the picture is redrawn only when the build, the colours, the list's width or the window change.
 */
import { el } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { filamentFlow, piecesOf } from '../rules/filament-flow.js';
import { chipNames, spoolWeight, spoolWords } from './flow-layout.js';

const gramsText = (g) => `${Math.round(g).toLocaleString('en-US')} g`;
/* a row's weight in words: "283 g for all 4", a single part plain "57 g" (it read "57 g for all 1") */
const rowGrams = (p) => (p.unpriced ? 'no estimate yet' : p.qty > 1 ? `${gramsText(p.grams)} for all ${p.qty}` : gramsText(p.grams));
function shade(hex, k) {
  const n = parseInt((hex || '#888888').slice(1), 16);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)))).map((v) => v.toString(16).padStart(2, '0')).join('');
}
/* A FILAMENT AS DRAWN ON THIS THEME. A black filament on the dark pane (or a white one on the light) filled its bands with the
   pane's own colour, and the bands read as empty outlines (seen 2026-12-07 on the stock kit's black PLA). Only those extremes are
   moved, and only as far as needed to stand off the pane; every other colour is drawn as picked. */
function luminance(hex) {
  const n = parseInt((hex || '#888888').slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function displayHex(hex, mode) {
  // the colour goes into the drawing's markup, and a palette can arrive in a shared build link: only a plain #rrggbb passes
  if (!/^#[0-9a-fA-F]{6}$/.test(String(hex))) return '#888888';
  const L = luminance(hex);
  if (mode === 'dark' && L < 0.03) return shade(hex, 1.2);
  if (mode !== 'dark' && L > 0.8) return shade(hex, 0.86);
  return hex;
}

/* THE FILTER (Joey, 2026-12-08: "build as shown", of the mockup). Two rows of chips, Color (one per filament, with its
   grams) and Part type (one per section of the list, with its row count). Chips of one row are alternatives and the two rows
   narrow each other: a part is in when it wears ANY picked color AND is of ANY picked type. `f` is { colors: Set of filament
   ids, types: Set of section names }; with nothing picked there is no filter (null).
   THE PICTURE IS REDRAWN WITH ONLY WHAT IS IN (Joey, 2026-12-08, after a first build that faded the rest in place: "it would
   look better if it redrew the diagram without the other parts or colors, rather than just greying them out ... that way if
   you wanted to just focus on faceplates you can"; consulted, Sol 01a257e1). So the pictures and the lists agree: all of them
   show only what is in. subFlow() is the flow of what is in, and it is what the views draw. */
export function matchOf(flow, f) {
  if (!f || (!f.colors.size && !f.types.size)) return null;
  const m = new Set();
  flow.parts.forEach((p, i) => { if ((!f.colors.size || p.ids.some((id) => f.colors.has(id))) && (!f.types.size || f.types.has(p.section))) m.add(i); });
  return m;
}
/* the weight of what is in: the required parts', and the optional ones' apart, as the list keeps them */
export const matchGrams = (flow, m, optional = false) => [...m].reduce((n, i) => n + (!!flow.parts[i].optional === optional ? flow.parts[i].grams : 0), 0);
/* the same in words: "412 g", "412 g + 94 g optional", "94 g optional" */
export function shownGrams(flow, m) {
  const opt = [...m].filter((i) => flow.parts[i].optional).length;
  return [opt < m.size || !opt ? gramsText(matchGrams(flow, m)) : null, opt ? `${gramsText(matchGrams(flow, m, true))} optional` : null].filter(Boolean).join(' + ');
}
/* THE FLOW OF WHAT IS IN: the matching parts under new indexes (nothing downstream may use an index of the whole flow), the
   groups they still form with their grams re-added, and the filaments those parts wear. A part keeps EVERY filament it
   prints in, picked or not: a faceplate found by its orange face still shows its black body's spool. A filament no shown
   part wears is left out. The filaments keep their whole-build grams and spools (a spool is bought for the build, not for
   a filter), which the views' note says; `filtered` tells them it is a part of the build. */
export function subFlow(flow, m) {
  const keep = flow.parts.map((_, i) => i).filter((i) => m.has(i)), at = new Map(keep.map((i, k) => [i, k]));
  const parts = keep.map((i) => flow.parts[i]);
  const groups = flow.groups.map((g) => {
    const ps = g.parts.filter((i) => at.has(i));
    return ps.length ? { ...g, parts: ps.map((i) => at.get(i)), grams: ps.reduce((n, i) => n + flow.parts[i].grams, 0), unpriced: ps.some((i) => flow.parts[i].unpriced) } : null;
  }).filter(Boolean);
  const worn = new Set(parts.flatMap((p) => p.ids));
  return { ...flow, parts, groups, filaments: flow.filaments.filter((x) => worn.has(x.id)), grams: matchGrams(flow, m), optionalGrams: matchGrams(flow, m, true),
    pieces: piecesOf(parts), required: parts.filter((p) => !p.optional).length, filtered: { parts: parts.length, of: flow.parts.length } };
}
/* the picked chips' names, colors first, for the line that says what a list is filtered by */
export function filterNames(flow, f) {
  const names = chipNames(flow.filaments);
  return [...flow.filaments.map((fl, i) => (f.colors.has(fl.id) ? names[i] : null)).filter(Boolean), ...f.types];
}
/* the two chip rows, for the flow's bar and the phone's Filter sheet. onToggle('colors' | 'types', id).
   THE COUNTS ARE WHAT A CHIP WOULD GIVE (the design critique, 2026-12-08: a chip said "Drawers 2" and picking it beside an
   orange gave nothing). types: [{ name, count }], count the list rows of that type among the picked colors; liveColors: the
   filaments worn by a row of the picked types (null: all). A chip that would give nothing steps back (.zero) but still
   works; a picked chip carries a tick, so "on" is not told by the orange outline alone (an orange filament's dot sits in it) */
export function filterRows({ flow, f, types, liveColors = null, D, onToggle }) {
  const names = chipNames(flow.filaments);
  const chip = (on, zero, kids, click, full = null) => el('button.pf-fchip' + (on ? '.on' : zero ? '.zero' : ''), { type: 'button', 'aria-pressed': String(on), title: !on && zero ? 'Nothing matches this with the other filter' : full, onclick: click }, [on ? el('span.tick', { 'aria-hidden': 'true', text: '✓' }) : null, ...kids].filter(Boolean));
  return [
    el('div.pf-frow', { role: 'group', 'aria-label': 'Filter by color' }, [el('span.pf-flabel', { text: 'Color' }),
      ...flow.filaments.map((fl, i) => chip(f.colors.has(fl.id), !!liveColors && !liveColors.has(fl.id), [el('i', { style: `background:${D(fl.hex)}` }), el('span.t', { text: names[i] }), el('span.n', { text: spoolWeight(fl, gramsText) })], () => onToggle('colors', fl.id), names[i]))]),
    el('div.pf-frow', { role: 'group', 'aria-label': 'Filter by part type' }, [el('span.pf-flabel', { text: 'Part type' }),
      ...types.map((t) => chip(f.types.has(t.name), !t.count, [el('span.t', { text: t.name }), el('span.n', { text: String(t.count) })], () => onToggle('types', t.name)))]),
  ];
}

/* the pane. opts: { root, toolbarEl, panel, dock, getInput() -> { rows, regionsOf, filaments }, labelOf, nameOf,
   isPhone() }. Returns { update(), layout(), destroy() } */
export function mountPartsFlow({ root, toolbarEl, panel, dock, getInput, labelOf, nameOf, nodeOf = () => null, stage = null, onLocate = null, linkOf = () => null, trackOf = () => null, cardActions = () => [], spoolActions = () => [], spoolPicked = () => false, hardwareOf = () => [], isPhone = () => false, filter = null, rightLimit = () => null, titleOf = () => null, phoneArea = null }) {
  /* hardwareOf(rows) -> [{ key, name, qty, section, thumb, node }]: the bought rows, for the tray of what is bought.
     spoolActions(filament) -> [{ text, title, run }]: a spool's own actions, in its card.
     spoolPicked(filament, on) -> true when the tab took the selection itself (the Parts tab opens its color picker on the spool) */
  /* rightLimit(): the x where something of the tab's own begins on the right (its color picker, open), or null: the clear
     area ends 12 px before it */
  /* phoneArea() -> { left, top, right, bottom } (window px): ON A PHONE (Joey, 2026-12-14: "get the 3d parts flow book view to
     work on mobile"), the room the phone's chrome leaves - under its top bar, over its sheets and tab bar. Given, the flow
     shows on a phone too, framed in it; a card and the filter's panel lie across the room's foot and width (no room beside
     a part on a phone's width) */
  /* filter (THE FILTER, above): { get() -> f, facets() -> { types, liveColors, shown }, toggle(kind, id), clear(), clearColors() }, kept by the Parts tab,
     which filters its own list by it and calls refilter() here when it changes */
  let fits = false;
  let current = null;   // the figures last drawn, for the card
  const pane = el('section', { id: 'ws-flow', 'aria-label': 'Filament flow' });
  /* ONE ROW OVER THE PICTURE (Joey, 2026-12-08, of the titled glass bar under the view switch: it "seems to eat up a lot of
     realestate"; the design critique: the title repeated the switch above it, the figures the list's head, and the view's
     controls sat in two rows). The switch, the picture's buttons and the figures are one row of chips on the background,
     where the switch alone used to sit; there is no title and no panel. `dyn` is the part that is redrawn */
  const head = el('div.pf-head');
  const dyn = el('span.pf-dyn');
  /* NO NOTES UNDER THE PICTURE (Joey, 2026-12-09: "make the controls ... a tool tip, like we did for first time visitors on
     the build tab ... that would eliminate this text box along the bottom and the dedicated ? button"). How to move around
     and what a band's width means are the tab's first-visit tips (js/ui/coach.js, started by parts.js); the caveats are
     where they apply: a filtered picture's in the row's caption, a part's in its card, the build's in the list */
  const host3d = el('div.pf3');   // the 3D flow's canvas and its labels (js/workspaces/flow-3d.js), made on first use
  /* the 3D module (and three.js behind it) loads only when the 3D flow is first shown: a static import made every module that
     imports the Parts tab need three.js, seven test files among them (they failed under node), and every visitor pay for it */
  let flow3d = null, flow3dLoading = null;
  let capped = false;   // the 3D plan is too big to read whole (flow-3d.js frame): Fit all shows
  let readyNow = () => {};
  const ready = new Promise((res) => { readyNow = res; });   // the 3D view has drawn its first build and played it in (flow-3d.js THE FIRST LOAD)
  const ensure3d = () => flow3dLoading || (flow3dLoading = import('./flow-3d.js').then((m) => { if (gone) return null; /* torn down while it loaded (Sol 01a252f4) */ flow3d = m.createFlow3D(host3d, { stage, onPick: (i, r, shown) => { openCardAt(i, r, shown); if (flow3d) flow3d.focus({ part: i }); }, onEmpty: closeCard, onSpool: (id) => pickSpool(id), onHardware: (i, r, shown) => openHardwareCard(i, r, shown), onView: (st) => { capped = st.capped; const fit = pane.querySelector('.pf3-fit'); if (fit) fit.hidden = !capped; }, onReady: () => readyNow() }); return flow3d; }));
  /* THE FILTER'S PANEL (Joey, 2026-12-08, of the chip rows in the bar: "the filter menu eats up so much of our vertical
     realestate, maybe we can only make it appear after clicking a small button, or as a menu on the right side of the screen,
     otherwise it shrinks down the size and detail of the diagram"). The bar keeps one line and a small Filter button; the
     chips are a panel down the right side that the button opens and closes. It stays open while chips are tried, so the
     picture is seen answering; closed, the button carries how many chips are picked and the bar says what is showing */
  const side = el('aside.pf-side.glass', { 'aria-label': 'Filter the parts', hidden: true });
  let filterOpen = false;
  function setFilterOpen(on, focusBack = false) {
    filterOpen = !!on; update(true);   // the bar and the panel alone: the 3D flow is reframed by layout(), not redrawn
    const b = on ? side.querySelector('.pf-fchip') : focusBack ? head.querySelector('.pf-filterbtn') : null;
    if (b) b.focus({ preventScroll: true });
  }
  side.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); setFilterOpen(false, true); } });
  // the empty picture's words (a filter nothing printed meets), in the middle of the clear area
  const none = el('div.pf-nonebox', { hidden: true }, [el('b', { text: 'No printed part matches these filters.' }), el('button.key.sm', { text: 'Clear filters', onclick: () => filter && filter.clear() })]);
  pane.append(host3d, head, side, none);
  root.prepend(pane);   // under the list, the bars and the dock (css: z-index -1 inside #ws)

  /* THE PART'S CARD (Joey: "if the user selects the part it can give the name or maybe that appears in a menu"): a click on a
     part opens it beside the part - the name, the quantity and grams, what it prints in, and Show in list, which scrolls the
     Parts list to the row. Escape, a click elsewhere or a redraw closes it. */
  let card = null;
  function closeCard() { const had = !!card; if (card) { card.remove(); card = null; } if (had && flow3d) flow3d.focus(null); }   // the card's part was the 3D spotlight's
  /* THE CARD'S LINK (Joey, 2026-12-12: "rather than right now it's additional clicks to find the part link, same with regular
     parts, why not link to the part download on the chosen 3d printing model site?"): the link the list's row shows (parts.js
     cardLinkOf: a bought part's Amazon listing, a printed part's page on the chosen download site), first among the card's
     buttons, and under them the one line that discloses it when it earns a commission (colors.js disclosureFor): the list's
     foot, which says it there, is out of view behind the picture. A row with no link (a parts drawer's download, a part not
     released yet) keeps Show in list alone */
  /* THE CARD STAYS OPEN ACROSS A TICK (the counter, parts.js cardTrackOf): a tick redraws the flow, and any redraw closes the
     card (update). A tick from the card marks it, and the redraw opens it again on the same row, where it was, with focus back on
     the button pressed (+ again is one more press away, by mouse or keyboard) */
  let lastOpen = null, reopen = null;
  const ticked = (act) => { if (lastOpen) reopen = { ...lastOpen, act }; };
  function cardLink(key) { const l = linkOf(key); return l ? { a: l.el, note: l.disclosure ? el('div.dim.disclose', { text: l.disclosure }) : null } : { a: null, note: null }; }
  /* the card for part i beside a screen rectangle (a 3D part's projected box) */
  function openCardAt(i, tr, shown = null) {   // shown: { factor, dims } for a part the 3D flow draws enlarged
    const p = current && current.parts[i];
    if (!p) return;
    closeCard();
    const filament = new Map(current.filaments.map((x) => [x.id, x]));
    const g = current.groups.find((gr) => gr.parts.includes(i));
    const prints = p.ids.map((id) => filament.get(id)).filter(Boolean);
    const link = cardLink(p.key);
    lastOpen = { kind: 'part', key: p.key, tr, shown };
    card = el('div.pf-pop', { role: 'dialog', 'aria-label': nameOf(p) }, [
      el('h3', { text: nameOf(p) }),
      el('div.mono', { text: `×${p.qty} · ${rowGrams(p)}${p.optional ? ' · optional' : ''}` }),
      el('div.prints', {}, [prints.length ? 'Prints in ' : 'No filament yet', ...prints.flatMap((fl, k) => [k ? ' + ' : null, el('span.sw', { style: `background:${displayHex(fl.hex, document.documentElement.dataset.mode || 'light')}` }), labelOf(fl)])].filter(Boolean)),
      p.optional ? el('div.dim', { text: 'Not counted in the build’s weight or spools.' }) : null,
      g && g.multi ? el('div.dim', { text: 'Weighed whole: how much of each color is not known.' }) : null,
      shown ? el('div.dim', { text: `Shown ${shown.factor.toFixed(1)}× life size to be visible. Actual size ${shown.dims.join(' × ')} mm.` }) : null,
      trackOf(p.key, { onTick: ticked }),
      el('div.acts', {}, [
        link.a,
        onLocate ? el('button.key.sm', { text: 'Show in list', onclick: () => { onLocate(p.key); closeCard(); } }) : null,
        // the part's other actions (design review: actions live in the card, not a right-click menu nobody finds)
        ...cardActions(p).map((a) => el('button.key.sm', { text: a.text, title: a.title || null, onclick: () => { closeCard(); a.run(); } })),
      ]),
      link.note,
    ].filter(Boolean));
    placeCard(tr);
  }
  /* the card beside what was clicked: to the right of the part (or of its tag), else to its left, kept inside the clear area.
     Until 2026-12-08 it was docked in the clear area's top-left corner so that it could never cover its part, and read as a
     pop-up from somewhere else (Joey: "when i select a part to change a color i get the pop-up showing in the top left") */
  function placeCard(tr) {
    pane.appendChild(card);
    if (phoneArea) { dockCard(); if (lastOpen) lastOpen.tr = makeRoom(tr); return; }
    const pr = pane.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight, c = clear();
    const clampX = (x) => Math.max(c.left + 8, Math.min(x, c.right - cw - 8));
    const beside = tr.right - pr.left + 14 + cw <= c.right - 8 ? tr.right - pr.left + 14 : tr.left - pr.left - cw - 14;
    Object.assign(card.style, { left: `${clampX(beside)}px`, top: `${Math.min(Math.max(c.top + 8, tr.top - pr.top - 8), c.bottom - ch - 8)}px` });
  }
  // on a phone: across the foot of the clear area, over the picture
  function dockCard() {
    const c = clear();
    card.classList.add('docked');
    Object.assign(card.style, { left: `${c.left}px`, width: `${Math.max(0, c.right - c.left)}px`, top: '', bottom: `${Math.max(0, pane.clientHeight - c.bottom)}px` });
  }
  /* the part a docked card names stays in sight: a part the card would cover slides up over it, never past the room's top.
     Returns its rectangle where it now is (a tick's reopen docks the card again from there, and moves nothing) */
  function makeRoom(tr) {
    if (!flow3d || !card) return tr;
    const pr = pane.getBoundingClientRect(), roomTop = pr.top + clear().top + 8, cardTop = card.getBoundingClientRect().top - 12;
    let dy = cardTop - tr.bottom;
    if (dy >= 0) return tr;
    dy = Math.min(0, Math.max(dy, roomTop - tr.top));
    if (!dy) return tr;
    flow3d.panBy(0, dy);
    return { left: tr.left, right: tr.right, top: tr.top + dy, bottom: tr.bottom + dy };
  }
  /* A SPOOL, SELECTED (Joey, 2026-12-08: "make the spool chip the color filter", and "if you select the spool can we get an
     option to change the color there as well?"). A click on a spool's chip turns that filament's
     Color filter on or off, as its chip in the filter's panel does. Turned on, the spool's card opens where a part's does:
     the filament, its grams and spools, the tab's actions for it (Change color: that filament everywhere it is used) and
     the way back to every color. The card closes with any redraw, as a part's does */
  function pickSpool(id) {
    if (!filter) return;
    const on = !filter.get().colors.has(id);
    filter.toggle('colors', id);   // redraws (and closes any card)
    const fl = figures().whole.filaments.find((x) => x.id === id);
    /* selected, the spool's filament list opens at once where the tab has one for it (Joey, 2026-12-08: "select a spool and
       maybe have the filament color appear to be able to swap the entire spool color there"); the card is for a spool the
       tab cannot recolor (a material's own line). Unselected, the tab puts its list away */
    if (on) { if (!(fl && spoolPicked(fl, true))) openSpoolCard(id); } else if (fl) spoolPicked(fl, false);
  }
  function openSpoolCard(id) {
    const { whole, flow } = figures(), fl = whole.filaments.find((x) => x.id === id);
    if (!fl) return;
    closeCard();
    const n = flow.parts.filter((p) => p.ids.includes(id)).length;
    card = el('div.pf-pop.pf-spoolcard', { role: 'dialog', 'aria-label': labelOf(fl) }, [
      el('h3', {}, [el('span.sw', { style: `background:${displayHex(fl.hex, document.documentElement.dataset.mode || 'light')}` }), labelOf(fl)]),
      el('div.mono', { text: spoolWords(fl, gramsText) }),
      el('div.dim', { text: `Showing the ${n} part${n === 1 ? '' : 's'} it prints.` }),
      el('div.acts', {}, [
        ...spoolActions(fl).map((a) => el('button.key.sm', { text: a.text, title: a.title || null, onclick: () => { closeCard(); a.run(); } })),
        // every Color pick goes, not this spool's alone: with two colors picked the words would not be true (Terra 01a25833)
        el('button.key.sm', { text: 'Show every color', onclick: () => { closeCard(); filter.clearColors(); } }),
      ]),
    ]);
    pane.appendChild(card);
    // in the clear area's top-RIGHT corner: the spools stand at the left, and the card must not cover the one it names
    const c = clear();
    if (phoneArea) dockCard();
    else Object.assign(card.style, { left: `${Math.max(c.left + 12, c.right - card.offsetWidth - 12)}px`, top: `${c.top + 12}px` });
    const b = card.querySelector('button'); if (b) b.focus({ preventScroll: true });
  }
  /* a bought part's card (THE TRAY): what it is, how many, its link to buy it and its row in the list */
  let hardwareNow = [];
  function openHardwareCard(i, tr, shown = null) {   // shown: how many times life size the 3D flow draws its stand-in
    const h = hardwareNow[i]; if (!h) return;
    closeCard();
    const link = cardLink(h.key);
    lastOpen = { kind: 'hw', key: h.key, tr, shown };
    card = el('div.pf-pop', { role: 'dialog', 'aria-label': h.name }, [
      el('h3', { text: h.name }),
      el('div.mono', { text: `×${h.qty} · bought, not printed` }),
      shown ? el('div.dim', { text: `Drawn ${shown}× life size, every screw and nut alike, so their sizes compare.` }) : null,
      trackOf(h.key, { onTick: ticked }),
      el('div.acts', {}, [link.a, onLocate ? el('button.key.sm', { text: 'Show in list', onclick: () => { onLocate(h.key); closeCard(); } }) : null]),
      link.note,
    ].filter(Boolean));
    placeCard(tr);
  }
  // Escape closes the card wherever focus is (a click on a 3D part or its pill leaves focus outside the pane)
  const onKey = (e) => { if (e.key === 'Escape' && card) closeCard(); };
  document.addEventListener('keydown', onKey);
  head.append(el('h2.pf-sr', { text: 'Filament flow' }), dyn);

  function sync() {
    pane.hidden = !fits;
    document.documentElement.classList.toggle('ws-flow-top', fits);
  }
  /* THE CLEAR AREA: the window between the list, the toolbar and the dock, measured (so it holds at every width and with the
     list wide), in the pane's own px. The row of chips sits at its top; the picture is framed in what is
     left between them (clear()) and runs on under everything */
  function rect() {
    if (phoneArea) { const a = phoneArea(), left = Math.round(a.left), top = Math.round(a.top), right = Math.round(a.right), bottom = Math.round(a.bottom); return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }; }
    // the row sits where the tab's toolbar is (it is empty on this tab while the flow shows: css html.ws-flow-top)
    const pr = panel.getBoundingClientRect(), tr = toolbarEl ? toolbarEl.getBoundingClientRect() : { top: 90 }, dr = dock.getBoundingClientRect();
    const lim = rightLimit();
    const left = Math.round(pr.right + 12), top = Math.round(Math.max(tr.top, 60)), right = Math.round(lim != null ? lim - 12 : innerWidth - 20), bottom = Math.round(Math.min(dr.top - 12, innerHeight - 20));
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }
  function clear() {
    const r = rect();
    // the filter's panel, while it is open, takes the clear area's right side: the picture and its labels stay beside it
    return { left: r.left, right: r.right - (filterOpen && !side.hidden && !phoneArea ? side.offsetWidth + 10 : 0), top: r.top + (head.offsetHeight || 0) + 8, bottom: r.bottom };   // a phone's panel lies over the picture
  }
  function layout() {
    const r = rect();
    fits = !isPhone() || !!phoneArea;
    pane.classList.toggle('pf-phone', !!phoneArea);
    sync();
    if (!fits) return false;
    Object.assign(head.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
    { const top = r.top + (head.offsetHeight || 0) + 8, bottom = r.bottom;
      Object.assign(side.style, { right: `${Math.max(0, innerWidth - r.right)}px`, left: phoneArea ? `${r.left}px` : '', top: `${top}px`, maxHeight: `${Math.max(120, bottom - top)}px` }); }
    if (card && card.classList.contains('docked')) dockCard();   // the phone's sheet moved: the card keeps to the room's foot
    const c = clear();
    Object.assign(none.style, { left: `${c.left}px`, top: `${c.top}px`, width: `${Math.max(0, c.right - c.left)}px`, height: `${Math.max(0, c.bottom - c.top)}px` });
    if (flow3d) { flow3d.setInsets({ left: c.left, top: c.top, right: innerWidth - c.right, bottom: innerHeight - c.bottom }); flow3d.resize(); }
    return fits;
  }
  let lastFilter = '';
  /* what is drawn: the whole build's flow, or with a filter the flow of what is in (subFlow) */
  function figures() {
    const input = getInput();
    const whole = filamentFlow(input.rows, input.filaments ? { regionsOf: input.regionsOf, filaments: input.filaments } : {});
    const f = filter ? filter.get() : null, match = matchOf(whole, f);
    /* what is bought (THE TRAY): every hardware row with no filter; with one, the rows of the picked types, and none while a
       color is picked (nothing bought prints in a filament) */
    const bought = hardwareOf(input.rows);
    const hardware = !match ? bought : f.colors.size ? [] : bought.filter((h) => !f.types.size || f.types.has(h.section));
    return { input, whole, f, match, hardware, flow: match ? subFlow(whole, match) : whole, facets: filter ? filter.facets() : null };
  }
  /* the bar and the filter's panel, from the figures; the panel opening or closing redraws these alone (`chromeOnly`) */
  function chrome({ whole, flow, f, match, facets, hardware }, progress, theme) {
    const spools = whole.spools;   // the list's own total (filamentUse), never re-added here
    const extra = whole.parts.length - whole.required;   // the optional parts, said after the build's own figures
    /* nothing printed is in: say so, and where the rows are if the list has some (Hardware is bought, so it is never in the
       picture) rather than "Showing 0 of 14 parts · 0 g" (the design critique) */
    // (the tray shows bought rows a filter leaves in: then the picture is not empty, and the caption counts them)
    const boughtOnly = match && !match.size && hardware.length ? `Showing ${hardware.length} bought item${hardware.length === 1 ? '' : 's'} · nothing printed matches` : null;
    const none = match && !match.size && !hardware.length ? `No printed part matches${facets.shown ? ` · ${facets.shown} row${facets.shown === 1 ? '' : 's'} in the list` : ''}` : null;
    /* THE PICTURE'S BUTTONS READ AS BUTTONS (Joey, 2026-12-09: "does the font look odd for the filter and reset view button?
       I'm not a fan of how it looks like one continuous line of text with no division"). They were set in the figures'
       monospace with no shape until hovered, so "Filter Reset view" read as one phrase of the caption beside it. Now each is a
       control as the app's others are (the tabs, Export): the interface face, an icon that anchors its own label, its own hover
       fill, and a hairline between neighbours; the monospace stays with the figures, which are data */
    const act = (cls, text, attrs, kids = null, ic = null) => el('button' + cls, { type: 'button', ...attrs }, [ic ? icon(ic, { size: 15 }) : null, ...(kids || [text])].filter(Boolean));
    dyn.replaceChildren(
      el('div.chip.view.pf-acts', { role: 'group', 'aria-label': 'The picture' }, [
        filter ? act('.pf-filterbtn' + (filterOpen ? '.on' : ''), 'Filter', { 'aria-expanded': String(filterOpen), title: filterOpen ? 'Close the filter' : 'Show only some colors or part types', onclick: () => setFilterOpen(!filterOpen, true) },
          ['Filter', f.colors.size + f.types.size ? el('span.n', { text: String(f.colors.size + f.types.size) }) : null].filter(Boolean), 'sliders-horizontal') : null,
        match ? act('.pf-clear', 'Clear filters', { onclick: () => filter.clear() }, null, 'x') : null,
        // a plan too big to read whole opens on its start; Fit all shows all of it (shown only then)
        !none ? act('.pf3-reset', 'Reset view', { title: 'Back to the start of the flow', onclick: () => flow3d && flow3d.frame() }, null, 'arrow-counter-clockwise') : null,
        !none ? act('.pf3-fit', 'Fit all', { title: 'Show the whole flow at once', hidden: !capped, onclick: () => flow3d && flow3d.frame(true) }, null, 'arrows-out') : null,
      ].filter(Boolean)),
      // the figures, a quiet caption on the row; filtered, they are the filter's, with the caveat that goes with it
      el('span.mono.pf-figs' + (match ? '.on' : ''), { 'aria-live': 'polite', title: match && !none ? 'Band widths are scaled to what is shown; the spool figures are the whole build’s' : null, text: none || boughtOnly || (match ? `Showing ${flow.parts.length} of ${whole.parts.length} parts · ${shownGrams(whole, match)} · widths scaled to this view` : null)
        || `${whole.pieces} required pieces · ${whole.required} parts · ${gramsText(whole.grams)} · ${spools} spool${spools === 1 ? '' : 's'}${progress ? ` · ${progress.done} of ${whole.pieces} in hand` : ''}${extra ? ` · plus ${extra} optional${whole.optionalGrams >= 1 ? `, ${gramsText(whole.optionalGrams)}` : ''}` : ''}` }),
    );
    // the panel's chips are rebuilt with every change: the chip that was pressed keeps the focus
    side.hidden = !(filter && filterOpen);
    if (!side.hidden) {
      const was = side.contains(document.activeElement) ? [...side.querySelectorAll('button')].indexOf(document.activeElement) : -1;
      side.replaceChildren(
        el('div.pf-shead', {}, [el('h3', { text: 'Filter' }), el('button.x', { type: 'button', title: 'Close', 'aria-label': 'Close the filter', onclick: () => setFilterOpen(false, true) }, ['×'])]),
        ...filterRows({ flow: whole, f, types: facets.types, liveColors: facets.liveColors, D: (h) => displayHex(h, theme), onToggle: filter.toggle }),
        el('p.pf-snote', { text: 'The picture and the list show only what you pick here.' }),
      );
      if (was >= 0) { const bs = side.querySelectorAll('button'); if (bs[was]) bs[was].focus({ preventScroll: true }); }
    }
  }
  function update(chromeOnly = false) {
    const ro = chromeOnly ? null : reopen; if (!chromeOnly) reopen = null;   // a tick from the card (THE CARD STAYS OPEN ACROSS A TICK)
    if (!layout()) return;
    const fig = figures(), { input, whole, flow, match, hardware } = fig;
    const theme = document.documentElement.dataset.mode || 'light';
    // Track my build: each part's pieces in hand (capped at what it needs), and the build's total for the header
    const done = input.inHand ? flow.parts.map((p) => Math.min(p.qty, input.inHand(p.key))) : null;
    const progress = input.inHand ? { done: whole.parts.reduce((n, p) => n + (p.optional ? 0 : Math.min(p.qty, input.inHand(p.key))), 0) } : null;
    const empty = !!match && !match.size && !hardware.length;
    chrome(fig, progress, theme);
    if (chromeOnly) { layout(); return; }   // the picture is as it was; the clear area beside the panel or over the notes is not (layout)
    /* THE FILTER CHANGED: another picture, framed afresh (by the 3D flow's own rule). Told by
       the parts that are in, so a redraw for anything else (a tick, a store link) leaves the view where the visitor has it */
    const fkey = match ? JSON.stringify([flow.parts.map((p) => p.key), hardware.map((h) => h.key)]) : '', refit = fkey !== lastFilter;
    lastFilter = fkey;
    // nothing is in: an empty picture that says so, never the whole build behind it (the lists beside it are empty too)
    pane.classList.toggle('pf-none', empty);
    none.hidden = !empty;
    // any redraw closes the card, even one whose drawing is unchanged: the card holds the row's key, which a commit can change
    // without changing the picture (Terra 01a25270)
    closeCard();
    current = flow; hardwareNow = hardware;
    if (ro && !empty) {   // the card a tick came from, open again on its row (the tick moved nothing: same place, same scale)
      const i = ro.kind === 'part' ? flow.parts.findIndex((p) => p.key === ro.key) : hardware.findIndex((h) => h.key === ro.key);
      if (i >= 0) {
        if (ro.kind === 'part') { openCardAt(i, ro.tr, ro.shown); if (flow3d) flow3d.focus({ part: i }); } else openHardwareCard(i, ro.tr, ro.shown);
        const b = card && (card.querySelector(`[data-act="${ro.act}"]:not([disabled])`) || card.querySelector('.ctrack [data-act]:not([disabled])'));
        if (b) b.focus({ preventScroll: true });
      }
    }
    if (empty) { layout(); return; }
    layout();   // the row has its chips now: the clear area under it is final before the first frame
    ensure3d().then((v) => { if (!v || current !== flow || gone) return; layout(); v.draw({ flow, nodeOf, labelOf, nameOf, D: (h) => displayHex(h, theme), dark: theme === 'dark', gramsText, done, refit, colorsOn: fig.f ? fig.f.colors : null, hardware, title: titleOf(),
      // every printed row's pieces in hand, the optional ones (side covers) too: the manual's sketch colours in all of it
      progressRows: input.inHand ? (input.rows || []).filter((r) => !r.hardware && r.qty > 0).map((r) => ({ name: r.name, qty: r.qty, done: Math.min(r.qty, input.inHand(`${r.section}|${r.name}${r.variant ? `|${r.variant}` : ''}`)) })) : null }); });   // the list's rowKey (parts.js)   // title: the build's own name, if it was given one (the manual pencils it over its sketch)
  }
  sync();
  // the theme moves the drawing's extreme colours (displayHex), so a theme switch redraws it
  const themeWatch = typeof MutationObserver === 'function' ? new MutationObserver(() => { if (fits) update(); }) : null;
  if (themeWatch) themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
  // the pills are sized by measured text: measured before the web fonts arrive, they were sized for a fallback face
  let gone = false;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!gone && fits) update(); });
  return {
    update: () => update(), refilter: () => update(),
    /* the 3D view has drawn its first build and played it in (THE FIRST LOAD, flow-3d.js): the tab's tips wait for it */
    ready,
    closeFilter: () => { if (filterOpen) setFilterOpen(false); },
    layout: () => { const was = fits; layout(); if (fits && !was) update(); },   // the 3D view resizes itself in layout()
    get mode() { return fits ? 'flow3d' : null; },
    destroy() { gone = true; closeCard(); document.removeEventListener('keydown', onKey); if (themeWatch) themeWatch.disconnect(); if (flow3d) flow3d.destroy(); pane.remove(); document.documentElement.classList.remove('ws-flow-top'); },
  };
}
