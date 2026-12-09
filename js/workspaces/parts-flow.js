/* THE FILAMENT FLOW in the Parts tab (Joey, 2026-12-07; on for everyone 2026-12-08, off with ?partsflow=0). The plan is in
 * D:\Claude - Output\parts-tab-ideas-2026-12-07\IDEAS.md.
 *
 * IT IS THE TAB'S BACKGROUND (Joey, 2026-12-08: "remove the assembly view from this tab completely and make 3d flow and
 * top-down the main views, not in a modal box but seamlessly the entire background"). The 3D flow or the Top-down drawing
 * fills the window behind the list, the bars and the dock, framed in the area they leave clear; the finished build is not
 * shown on this tab (Build and Assemble show it). Until then it was a glass pane between the panels with a third view,
 * "Assembly", and it stepped aside when the pane was under FIT_W x FIT_H px.
 *
 * WHERE: everywhere but a phone, whose sheet covers the screen and has the Flow list (js/workspaces/flow-list.js) instead.
 *
 * Static at rest: the picture is redrawn only when the build, the colours, the list's width or the window change.
 */
import { el } from '../ui/dom.js';
import { filamentFlow } from '../rules/filament-flow.js';
import { layoutTopDown, TILE, chipNames } from './flow-layout.js';

/* at 402 px tall (1100 x 700) about 285 px of drawing showed: too little to read. 520 wide since the parts became tiles (the
   named rows needed 560) */
export const FIT_W = 520, FIT_H = 420;
const FONT = { name: "600 12px 'IBM Plex Sans', system-ui, sans-serif", sub: "500 11px 'IBM Plex Mono', ui-monospace, monospace", badge: "700 11px 'IBM Plex Mono', ui-monospace, monospace" };
let ctx2d = null;
export function measure(text, kind = 'name') {
  try { ctx2d = ctx2d || document.createElement('canvas').getContext('2d'); ctx2d.font = FONT[kind] || FONT.name; return ctx2d.measureText(text).width; } catch { return text.length * 7; }
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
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
function fit(text, px, kind) {
  if (measure(text, kind) <= px) return text;
  let s = text;
  while (s.length > 1 && measure(s + '…', kind) > px) s = s.slice(0, -1);
  return s.trimEnd() + '…';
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
export const matchGrams = (flow, m) => [...m].reduce((n, i) => n + flow.parts[i].grams, 0);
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
  return { ...flow, parts, groups, filaments: flow.filaments.filter((x) => worn.has(x.id)), grams: parts.reduce((n, p) => n + p.grams, 0),
    pieces: parts.reduce((n, p) => n + p.qty, 0), filtered: { parts: parts.length, of: flow.parts.length } };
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
      ...flow.filaments.map((fl, i) => chip(f.colors.has(fl.id), !!liveColors && !liveColors.has(fl.id), [el('i', { style: `background:${D(fl.hex)}` }), el('span.t', { text: names[i] }), el('span.n', { text: fl.small ? 'small amount' : gramsText(fl.grams) })], () => onToggle('colors', fl.id), names[i]))]),
    el('div.pf-frow', { role: 'group', 'aria-label': 'Filter by part type' }, [el('span.pf-flabel', { text: 'Part type' }),
      ...types.map((t) => chip(f.types.has(t.name), !t.count, [el('span.t', { text: t.name }), el('span.n', { text: String(t.count) })], () => onToggle('types', t.name)))]),
  ];
}

/* the drawing, as one SVG string. opts: { flow, geom, labelOf, nameOf, thumbOf, uid } */
export function flowSvg({ flow, geom, labelOf, nameOf, thumbOf, uid = 'pf', mode = 'light', colorsOn = null, hardware = [] }) {   // colorsOn: the filaments the filter has picked; hardware: the bought rows, for the tray
  const out = [];
  const D = (hex) => displayHex(hex, mode);
  const defs = [];
  const poly = (pts) => 'M' + pts.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' L') + ' Z';
  const filament = new Map(flow.filaments.map((x) => [x.id, x]));
  const groupLabel = (g) => g.ids.map((id) => labelOf(filament.get(id))).join(' + ');
  /* a group of several filaments: diagonal stripes of its colours, the shares not shown (they are unknown) */
  flow.groups.forEach((g, gi) => {
    if (!g.multi) return;
    const n = g.ids.length, w = 3 * n;
    defs.push(`<pattern id="${uid}-mix-${gi}" width="${w}" height="${w}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${g.ids.map((id, k) => `<rect x="${k * 3}" y="0" width="3" height="${w}" fill="${D(filament.get(id).hex)}"/>`).join('')}</pattern>`);
  });
  // the hairlines first, under the bands
  for (const h of geom.hairs) {
    out.push(`<path class="pf-halo" d="${h.d}"/><path class="pf-hair" d="${h.d}" fill="none" stroke="${D(h.hex)}" stroke-width="1.4" stroke-linecap="round"><title>${esc(`${labelOf(filament.get(h.id))}: part of ${groupLabel(flow.groups[h.group])}`)}</title></path>`);
  }
  for (const b of geom.bands) {
    const g = flow.groups[b.group];
    const fill = b.hex ? D(b.hex) : `url(#${uid}-mix-${b.group})`;
    const title = b.kind === 'trunk'
      ? `${groupLabel(g)}: ${gramsText(g.grams)}${g.multi ? ' in all, color shares unknown' : ''}`
      : (() => { const p = flow.parts[b.part]; return `${nameOf(p)} ×${p.qty}: ${rowGrams(p)}${g.multi ? ' (color shares unknown)' : ''}`; })();
    // a floored line of a group of several filaments is neutral: drawn in one of them it read as that filament alone
    if (b.d) out.push(`<path class="pf-halo" d="${b.d}"/><path class="pf-floor${b.hex ? '' : ' pf-mixline'}" d="${b.d}"${b.hex ? ` stroke="${D(b.hex)}"` : ''} stroke-width="${b.w}"><title>${esc(title)} · drawn wider than to scale</title></path>`);
    /* NO SEAM WHERE A TRUNK MEETS ITS BRANCHES (Joey, 2026-12-08: "is it possible to remove this vertical seam?"): a band's
       outline runs along its two long sides only, not across its ends. A ribbon's points are its top edge then its bottom edge
       back (flow-layout.js ribbon), so the outline is those two halves as open lines over an unstroked fill */
    else { const n = b.pts.length / 2, line = (pts) => 'M' + pts.map((q) => `${f1(q[0])},${f1(q[1])}`).join(' L'); out.push(`<path class="pf-band" d="${poly(b.pts)}" fill="${fill}"><title>${esc(title)}</title></path><path class="pf-edge" d="${line(b.pts.slice(0, n))} ${line(b.pts.slice(n))}"/>`); }
  }
  // the spools, side on, and their pills
  for (const s of geom.spools) {
    const fl = filament.get(s.id);
    for (const it of s.items) {
      if (it.ghost) { out.push(`<rect class="pf-ghost" x="${f1(it.x)}" y="${f1(it.y)}" width="${it.w}" height="${it.h}" rx="2" stroke="${D(s.hex)}"><title>Recommended extra spool</title></rect>`); continue; }
      out.push(`<g class="pf-spool"><rect x="${f1(it.x + 2)}" y="${f1(it.y + 3)}" width="${it.w - 4}" height="${it.h - 6}" fill="${D(s.hex)}"/>`
        + `<rect class="pf-flange" x="${f1(it.x)}" y="${f1(it.y)}" width="3" height="${it.h}" rx="1"/><rect class="pf-flange" x="${f1(it.x + it.w - 3)}" y="${f1(it.y)}" width="3" height="${it.h}" rx="1"/>`
        + `<line class="pf-wind" x1="${f1(it.x + 3)}" y1="${f1(it.y + it.h / 2)}" x2="${f1(it.x + it.w - 3)}" y2="${f1(it.y + it.h / 2)}"/></g>`);
    }
    const p = s.pill;
    out.push(`<g class="pf-pill pf-spoolpill${colorsOn && colorsOn.has(s.id) ? ' on' : ''}" data-spool="${esc(s.id)}" tabindex="0" role="button" aria-pressed="${colorsOn && colorsOn.has(s.id) ? 'true' : 'false'}" aria-label="${esc(`${labelOf(fl)}: show only what it prints`)}"><rect x="${f1(p.x)}" y="${f1(p.y)}" width="${f1(p.w)}" height="${p.h}" rx="7"/><circle cx="${f1(p.x + 10)}" cy="${f1(p.y + 10)}" r="4" fill="${D(s.hex)}" class="pf-dot"/>`
      + `<text class="pf-t1" x="${f1(p.x + 18)}" y="${f1(p.y + 14)}">${esc(fit(p.lines[0], p.w - 24, 'name'))}</text>`
      + p.lines.slice(1).map((t, i) => `<text class="pf-t2" x="${f1(p.x + 8)}" y="${f1(p.y + 26 + i * 12)}">${esc(fit(t, p.w - 14, 'sub'))}</text>`).join('')
      + `<title>${esc(`${labelOf(fl)}: ${p.lines.slice(1).join(', ')}`)}</title></g>`);
  }
  // the group gram labels at their nodes
  for (const p of geom.pills) {
    out.push(`<g class="pf-pill"><rect x="${f1(p.x)}" y="${f1(p.y)}" width="${f1(p.w)}" height="${p.h}" rx="7"/>`
      + p.lines.map((t, i) => `<text class="${i ? 'pf-t2' : 'pf-t1'}" x="${f1(p.x + p.w / 2)}" y="${f1(p.y + 14 + i * 13)}" text-anchor="middle">${esc(t)}</text>`).join('') + '</g>');
  }
  /* the parts: one tile per distinct row, its render with the quantity on a badge and its grams beside it; the name is the
     tile's title and its accessible name, and in the card a click opens (mountPartsFlow) */
  for (const r of geom.rows) {
    const p = flow.parts[r.part];
    const thumb = thumbOf(p);
    const s = TILE, x = r.x, y = r.y + (r.h - s) / 2;
    const q = `×${p.qty}`, bw = Math.max(18, measure(q, 'badge') + 8);
    const grams = p.unpriced ? 'no estimate' : gramsText(p.grams);
    const said = `${nameOf(p)} ×${p.qty}: ${rowGrams(p)}`;
    // the whole row takes the click, not only the painted square and the text (the gap between them missed the tile)
    out.push(`<g class="pf-tile" data-part="${r.part}" tabindex="0" role="button" aria-label="${esc(said)}">`
      + `<rect class="pf-hit" x="${f1(x - 4)}" y="${f1(r.y)}" width="${f1(r.w + 4)}" height="${r.h}"/>`
      + `<rect class="pf-card" x="${f1(x)}" y="${f1(y)}" width="${s}" height="${s}" rx="8"/>`
      + (thumb ? `<image href="${esc(thumb)}" x="${f1(x + 2)}" y="${f1(y + 2)}" width="${s - 4}" height="${s - 4}" preserveAspectRatio="xMidYMid meet"/>` : '')
      + `<rect class="pf-badge" x="${f1(x + s - bw + 7)}" y="${f1(y + s - 11)}" width="${f1(bw)}" height="16" rx="8"/><text class="pf-qty" x="${f1(x + s - bw / 2 + 7)}" y="${f1(y + s + 1)}" text-anchor="middle">${q}</text>`
      + `<text class="pf-grams" x="${f1(x + s + 14)}" y="${f1(r.cy + 4)}">${esc(grams)}</text>`
      + `<title>${esc(said)}</title></g>`);
  }
  // the rail: a group label that found no free spot is listed here, never dropped
  geom.rail.forEach((r, i) => {
    const y = geom.height + 8 + i * 22;
    const g = flow.groups[r.group];
    out.push(`<g class="pf-railrow"><rect x="16" y="${y}" width="12" height="12" rx="3" fill="${r.hex ? D(r.hex) : `url(#${uid}-mix-${r.group})`}"/><text class="pf-t2" x="34" y="${y + 10}">${esc(`${groupLabel(g)}: ${r.lines.join(', ')}`)}</text></g>`);
  });
  let h = geom.height + (geom.rail.length ? geom.rail.length * 22 + 12 : 0);
  /* THE TRAY OF WHAT IS BOUGHT (flow-3d.js has its note): under the flow, a dashed box of the list's hardware rows as tiles,
     each with its count; no band reaches them. A tile opens its card, as a part's does */
  if (hardware.length) {
    // a tile and its name beside it (a bought part's photo is often missing: the name is what tells a nut from a screw)
    const s = TILE, cellW = 250, per = Math.max(1, Math.floor((geom.width - 36) / cellW)), rowsN = Math.ceil(hardware.length / per);
    const y0 = h + 22, boxH = 34 + rowsN * (s + 22);
    out.push(`<g class="pf-tray"><rect class="pf-trayb" x="8" y="${f1(y0)}" width="${f1(geom.width - 16)}" height="${boxH}" rx="10"/><text class="pf-t1" x="22" y="${f1(y0 + 21)}">${esc(`To buy · ${hardware.length} item${hardware.length === 1 ? '' : 's'}`)}</text>`);
    hardware.forEach((hw, i) => {
      const x = 22 + (i % per) * cellW, y = y0 + 32 + Math.floor(i / per) * (s + 22);
      const q = `×${hw.qty}`, bw = Math.max(18, measure(q, 'badge') + 8), said = `${hw.name} ×${hw.qty}: bought, not printed`;
      out.push(`<g class="pf-tile pf-hw" data-hw="${i}" tabindex="0" role="button" aria-label="${esc(said)}"><rect class="pf-hit" x="${f1(x - 4)}" y="${f1(y - 4)}" width="${cellW - 12}" height="${s + 12}"/><rect class="pf-card" x="${f1(x)}" y="${f1(y)}" width="${s}" height="${s}" rx="8"/>`
        + (hw.thumb ? `<image href="${esc(hw.thumb)}" x="${f1(x + 2)}" y="${f1(y + 2)}" width="${s - 4}" height="${s - 4}" preserveAspectRatio="xMidYMid meet"/>` : '')
        + `<rect class="pf-badge" x="${f1(x + s - bw + 7)}" y="${f1(y + s - 11)}" width="${f1(bw)}" height="16" rx="8"/><text class="pf-qty" x="${f1(x + s - bw / 2 + 7)}" y="${f1(y + s + 1)}" text-anchor="middle">${q}</text>`
        + `<text class="pf-t2" x="${f1(x + s + 16)}" y="${f1(y + s / 2 + 4)}">${esc(fit(hw.name, cellW - s - 34, 'sub'))}</text><title>${esc(said)}</title></g>`);
    });
    out.push('</g>');
    h = y0 + boxH + 8;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="pf-svg" width="${geom.width}" height="${f1(h)}" viewBox="0 0 ${geom.width} ${f1(h)}" role="img" aria-label="Filament flow: ${esc(flow.filaments.map((x) => labelOf(x)).join(', '))}"><defs>${defs.join('')}</defs>${out.join('')}</svg>`;
}

/* the pane and the switch. opts: { root, toolbarEl, panel, dock, getInput() -> { rows, regionsOf, filaments }, labelOf, nameOf,
   thumbOf, isPhone() }. Returns { update(), layout(), destroy() } */
export function mountPartsFlow({ root, toolbarEl, panel, dock, getInput, labelOf, nameOf, thumbOf, nodeOf = () => null, stage = null, onLocate = null, cardActions = () => [], spoolActions = () => [], spoolPicked = () => false, hardwareOf = () => [], isPhone = () => false, filter = null, rightLimit = () => null }) {
  /* hardwareOf(rows) -> [{ key, name, qty, section, thumb, node }]: the bought rows, for the tray of what is bought.
     spoolActions(filament) -> [{ text, title, run }]: a spool's own actions, in its card.
     spoolPicked(filament, on) -> true when the tab took the selection itself (the Parts tab opens its color picker on the spool) */
  /* rightLimit(): the x where something of the tab's own begins on the right (its color picker, open), or null: the clear
     area ends 12 px before it */
  /* filter (THE FILTER, above): { get() -> f, facets() -> { types, liveColors, shown }, toggle(kind, id), clear(), clearColors() }, kept by the Parts tab,
     which filters its own list by it and calls refilter() here when it changes */
  /* the views: 3D flow first (Joey 2026-12-07: "this view is more effective") and Top-down */
  let mode = 'flow3d';
  let fits = false;
  let current = null;   // the figures last drawn, for the card
  const pane = el('section', { id: 'ws-flow', 'aria-label': 'Filament flow' });
  /* ONE ROW OVER THE PICTURE (Joey, 2026-12-08, of the titled glass bar under the view switch: it "seems to eat up a lot of
     realestate"; the design critique: the title repeated the switch above it, the figures the list's head, and the view's
     controls sat in two rows). The switch, the picture's buttons and the figures are one row of chips on the background,
     where the switch alone used to sit; there is no title and no panel. `dyn` is the part that is redrawn */
  const head = el('div.pf-head');
  const dyn = el('span.pf-dyn');
  const scroll = el('div.pf-scroll');
  /* NO NOTES UNDER THE PICTURE (Joey, 2026-12-09: "make the controls ... a tool tip, like we did for first time visitors on
     the build tab ... that would eliminate this text box along the bottom and the dedicated ? button"). How to move around
     and what a band's width means are the tab's first-visit tips (js/ui/coach.js, started by parts.js); the caveats are
     where they apply: a filtered picture's in the row's caption, a part's in its card, the build's in the list */
  const host3d = el('div.pf3');   // the 3D flow's canvas and its labels (js/workspaces/flow-3d.js), made on first use
  /* the 3D module (and three.js behind it) loads only when the 3D flow is first shown: a static import made every module that
     imports the Parts tab need three.js, seven test files among them (they failed under node), and every visitor pay for it */
  let flow3d = null, flow3dLoading = null;
  let capped = false;   // the 3D plan is too big to read whole (flow-3d.js frame): Fit all shows
  const ensure3d = () => flow3dLoading || (flow3dLoading = import('./flow-3d.js').then((m) => { if (gone) return null; /* torn down while it loaded (Sol 01a252f4) */ flow3d = m.createFlow3D(host3d, { stage, onPick: (i, r, shown) => { openCardAt(i, r, null, shown); if (flow3d) flow3d.focus({ part: i }); }, onEmpty: closeCard, onSpool: (id) => pickSpool(id), onHardware: (i, r, shown) => openHardwareCard(i, r, null, shown), onView: (st) => { capped = st.capped; const fit = pane.querySelector('.pf3-fit'); if (fit) fit.hidden = !capped; } }); return flow3d; }));
  /* THE FILTER'S PANEL (Joey, 2026-12-08, of the chip rows in the bar: "the filter menu eats up so much of our vertical
     realestate, maybe we can only make it appear after clicking a small button, or as a menu on the right side of the screen,
     otherwise it shrinks down the size and detail of the diagram"). The bar keeps one line and a small Filter button; the
     chips are a panel down the right side that the button opens and closes. It stays open while chips are tried, so the
     picture is seen answering; closed, the button carries how many chips are picked and the bar says what is showing */
  const side = el('aside.pf-side.glass', { 'aria-label': 'Filter the parts', hidden: true });
  let filterOpen = false;
  function setFilterOpen(on, focusBack = false) {
    filterOpen = !!on; update(mode !== 'top');   // the bar and the panel alone; the flat drawing is as wide as the room beside the panel, so it is redrawn
    const b = on ? side.querySelector('.pf-fchip') : focusBack ? head.querySelector('.pf-filterbtn') : null;
    if (b) b.focus({ preventScroll: true });
  }
  side.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); setFilterOpen(false, true); } });
  // the empty picture's words (a filter nothing printed meets), in the middle of the clear area
  const none = el('div.pf-nonebox', { hidden: true }, [el('b', { text: 'No printed part matches these filters.' }), el('button.key.sm', { text: 'Clear filters', onclick: () => filter && filter.clear() })]);
  pane.append(scroll, host3d, head, side, none);
  root.prepend(pane);   // under the list, the bars and the dock (css: z-index -1 inside #ws)

  /* THE PART'S CARD (Joey: "if the user selects the part it can give the name or maybe that appears in a menu"): a click or
     Enter on a tile opens it beside the tile - the name, the quantity and grams, what it prints in, and Show in list, which
     scrolls the Parts list to the row. Escape, a click elsewhere, a scroll or a redraw closes it. */
  let card = null, cardTile = null;
  function closeCard() { const had = !!card; if (card) { card.remove(); card = null; } if (cardTile) { cardTile.classList.remove('sel'); cardTile = null; } if (had && flow3d) flow3d.focus(null); }   // the card's part was the 3D spotlight's
  function openCard(tile) { openCardAt(Number(tile.getAttribute('data-part')), tile.getBoundingClientRect(), tile); }
  /* the card for part i beside a screen rectangle (a tile's, or a 3D part's projected box) */
  function openCardAt(i, tr, tile = null, shown = null) {   // shown: { factor, dims } for a part the 3D flow draws enlarged
    const p = current && current.parts[i];
    if (!p) return;
    if (tile && cardTile === tile) { closeCard(); return; }
    closeCard();
    const filament = new Map(current.filaments.map((x) => [x.id, x]));
    const g = current.groups.find((gr) => gr.parts.includes(i));
    const prints = p.ids.map((id) => filament.get(id)).filter(Boolean);
    card = el('div.pf-pop', { role: 'dialog', 'aria-label': nameOf(p) }, [
      el('h3', { text: nameOf(p) }),
      el('div.mono', { text: `×${p.qty} · ${rowGrams(p)}` }),
      el('div.prints', {}, [prints.length ? 'Prints in ' : 'No filament yet', ...prints.flatMap((fl, k) => [k ? ' + ' : null, el('span.sw', { style: `background:${displayHex(fl.hex, document.documentElement.dataset.mode || 'light')}` }), labelOf(fl)])].filter(Boolean)),
      g && g.multi ? el('div.dim', { text: 'Weighed whole: how much of each color is not known.' }) : null,
      shown ? el('div.dim', { text: `Shown ${shown.factor.toFixed(1)}× life size to be visible. Actual size ${shown.dims.join(' × ')} mm.` }) : null,
      el('div.acts', {}, [
        onLocate ? el('button.key.sm', { text: 'Show in list', onclick: () => { onLocate(p.key); closeCard(); } }) : null,
        // the part's other actions (design review: actions live in the card, not a right-click menu nobody finds)
        ...cardActions(p).map((a) => el('button.key.sm', { text: a.text, title: a.title || null, onclick: () => { closeCard(); a.run(); } })),
      ]),
    ].filter(Boolean));
    placeCard(tr, tile);
  }
  /* the card beside what was clicked */
  function placeCard(tr, tile = null) {
    pane.appendChild(card);
    if (tile) { cardTile = tile; tile.classList.add('sel'); }
    const pr = pane.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight, c = clear();
    // beside its tile in the flat view; in the 3D flow, docked in the clear area's top-left corner, so it never covers the part it names
    /* beside what was clicked: left of its tile in the flat view; in the 3D flow to the right of the part (or of its tag),
       else to its left, kept inside the clear area. Until 2026-12-08 the 3D card was docked in the clear area's top-left
       corner so that it could never cover its part, and read as a pop-up from somewhere else (Joey: "when i select a part
       to change a color i get the pop-up showing in the top left") */
    const in3d = !tile && mode === 'flow3d';
    const clampX = (x) => Math.max(c.left + 8, Math.min(x, c.right - cw - 8));
    const beside = tr.right - pr.left + 14 + cw <= c.right - 8 ? tr.right - pr.left + 14 : tr.left - pr.left - cw - 14;
    const left = in3d ? clampX(beside) : Math.max(c.left + 8, tr.left - pr.left - cw - 10);
    const top = in3d ? Math.min(Math.max(c.top + 8, tr.top - pr.top - 8), c.bottom - ch - 8) : Math.min(Math.max(c.top + 8, tr.top - pr.top - 6), c.bottom - ch - 8);
    Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
  }
  /* A SPOOL, SELECTED (Joey, 2026-12-08: "make the spool chip the color filter", and "if you select the spool can we get an
     option to change the color there as well?"). A click on a spool's chip (3D) or pill (Top-down) turns that filament's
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
      el('div.mono', { text: `${fl.small ? 'small amount' : gramsText(fl.grams)} · ${fl.spools} spool${fl.spools === 1 ? '' : 's'}${fl.recommended > fl.spools ? ` (recommend ${fl.recommended})` : ''}` }),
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
    Object.assign(card.style, { left: `${Math.max(c.left + 12, c.right - card.offsetWidth - 12)}px`, top: `${c.top + 12}px` });
    const b = card.querySelector('button'); if (b) b.focus({ preventScroll: true });
  }
  /* a bought part's card (THE TRAY): what it is, how many, and its row in the list, where its link to buy is */
  let hardwareNow = [];
  function openHardwareCard(i, tr, tile = null, shown = null) {   // shown: how many times life size the 3D flow draws its stand-in
    const h = hardwareNow[i]; if (!h) return;
    if (tile && cardTile === tile) { closeCard(); return; }
    closeCard();
    card = el('div.pf-pop', { role: 'dialog', 'aria-label': h.name }, [
      el('h3', { text: h.name }),
      el('div.mono', { text: `×${h.qty} · bought, not printed` }),
      shown ? el('div.dim', { text: `Drawn ${shown}× life size, every screw and nut alike, so their sizes compare.` }) : null,
      el('div.acts', {}, [onLocate ? el('button.key.sm', { text: 'Show in list', title: 'Its row has the link to buy it', onclick: () => { onLocate(h.key); closeCard(); } }) : null].filter(Boolean)),
    ].filter(Boolean));
    placeCard(tr, tile);
  }
  scroll.addEventListener('click', (e) => {
    const sp = e.target.closest && e.target.closest('[data-spool]');
    if (sp) { pickSpool(sp.getAttribute('data-spool')); return; }
    const hwt = e.target.closest && e.target.closest('[data-hw]');
    if (hwt) { openHardwareCard(Number(hwt.getAttribute('data-hw')), hwt.getBoundingClientRect(), hwt); return; }
    const t = e.target.closest && e.target.closest('[data-part]'); if (t) openCard(t); else closeCard();
  });
  scroll.addEventListener('keydown', (e) => {
    const t = e.target.closest && e.target.closest('[data-part], [data-spool], [data-hw]');
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (t.hasAttribute('data-spool')) pickSpool(t.getAttribute('data-spool')); else if (t.hasAttribute('data-hw')) openHardwareCard(Number(t.getAttribute('data-hw')), t.getBoundingClientRect(), t); else openCard(t); }
  });
  // Escape closes the card wherever focus is (a click on a 3D part or its pill leaves focus outside the pane)
  const onKey = (e) => { if (e.key === 'Escape' && card) { const t = cardTile; closeCard(); if (t) t.focus(); } };
  document.addEventListener('keydown', onKey);
  scroll.addEventListener('scroll', closeCard, { passive: true });
  const b3d = el('button', { text: '3D flow', title: 'Your spools, their filament flowing to every part, in 3D: drag to pan, scroll to zoom, click a part', onclick: () => setMode('flow3d') });
  const bTop = el('button', { text: 'Top-down', title: 'Each filament from its spool to the parts it prints, as wide as the grams it carries', onclick: () => setMode('top') });
  const switcher = el('div.chip.view.flowmode', { role: 'group', 'aria-label': 'Parts view' }, [b3d, bTop]);
  head.append(el('h2.pf-sr', { text: 'Filament flow' }), switcher, dyn);   // the switch stays put through redraws (its focus with it)

  function setMode(m) { mode = m; closeCard(); sync(); update(); }
  function sync() {
    pane.hidden = !fits;
    switcher.hidden = !fits;
    scroll.hidden = mode !== 'top'; host3d.hidden = mode !== 'flow3d';
    document.documentElement.classList.toggle('ws-flow-top', fits);
    for (const [b, m] of [[b3d, 'flow3d'], [bTop, 'top']]) { b.classList.toggle('on', mode === m); b.setAttribute('aria-pressed', String(mode === m)); }
  }
  /* THE CLEAR AREA: the window between the list, the toolbar and the dock, measured (so it holds at every width and with the
     list wide), in the pane's own px. The row of chips sits at its top; the picture is framed in what is
     left between them (clear()) and runs on under everything */
  function rect() {
    // the row sits where the tab's toolbar is (it is empty on this tab while the flow shows: css html.ws-flow-top)
    const pr = panel.getBoundingClientRect(), tr = toolbarEl ? toolbarEl.getBoundingClientRect() : { top: 90 }, dr = dock.getBoundingClientRect();
    const lim = rightLimit();
    const left = Math.round(pr.right + 12), top = Math.round(Math.max(tr.top, 60)), right = Math.round(lim != null ? lim - 12 : innerWidth - 20), bottom = Math.round(Math.min(dr.top - 12, innerHeight - 20));
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }
  function clear() {
    const r = rect();
    // the filter's panel, while it is open, takes the clear area's right side: the picture and its labels stay beside it
    return { left: r.left, right: r.right - (filterOpen && !side.hidden ? side.offsetWidth + 10 : 0), top: r.top + (head.offsetHeight || 0) + 8, bottom: r.bottom };
  }
  function layout() {
    const r = rect();
    fits = !isPhone();
    sync();
    if (!fits) return false;
    Object.assign(head.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
    { const top = r.top + (head.offsetHeight || 0) + 8, bottom = r.bottom;
      Object.assign(side.style, { right: `${Math.max(0, innerWidth - r.right)}px`, top: `${top}px`, maxHeight: `${Math.max(120, bottom - top)}px` }); }
    const c = clear();
    Object.assign(none.style, { left: `${c.left}px`, top: `${c.top}px`, width: `${Math.max(0, c.right - c.left)}px`, height: `${Math.max(0, c.bottom - c.top)}px` });
    // the flat drawing scrolls under the bars: its padding starts it in the clear area
    Object.assign(scroll.style, { paddingLeft: `${c.left}px`, paddingTop: `${c.top}px`, paddingRight: `${Math.max(0, innerWidth - c.right)}px`, paddingBottom: `${Math.max(0, innerHeight - c.bottom)}px` });
    if (flow3d && mode === 'flow3d') { flow3d.setInsets({ left: c.left, top: c.top, right: innerWidth - c.right, bottom: innerHeight - c.bottom }); flow3d.resize(); }
    return fits;
  }
  let last = '', lastFilter = '';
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
    /* nothing printed is in: say so, and where the rows are if the list has some (Hardware is bought, so it is never in the
       picture) rather than "Showing 0 of 14 parts · 0 g" (the design critique) */
    // (the tray shows bought rows a filter leaves in: then the picture is not empty, and the caption counts them)
    const boughtOnly = match && !match.size && hardware.length ? `Showing ${hardware.length} bought item${hardware.length === 1 ? '' : 's'} · nothing printed matches` : null;
    const none = match && !match.size && !hardware.length ? `No printed part matches${facets.shown ? ` · ${facets.shown} row${facets.shown === 1 ? '' : 's'} in the list` : ''}` : null;
    const act = (cls, text, attrs, kids = null) => el('button' + cls, { type: 'button', ...attrs }, kids || [text]);
    dyn.replaceChildren(
      el('div.chip.view.pf-acts', { role: 'group', 'aria-label': 'The picture' }, [
        filter ? act('.pf-filterbtn' + (filterOpen ? '.on' : ''), 'Filter', { 'aria-expanded': String(filterOpen), title: filterOpen ? 'Close the filter' : 'Show only some colors or part types', onclick: () => setFilterOpen(!filterOpen, true) },
          ['Filter', f.colors.size + f.types.size ? el('span.n', { text: String(f.colors.size + f.types.size) }) : null].filter(Boolean)) : null,
        match ? act('.pf-clear', 'Clear filters', { onclick: () => filter.clear() }) : null,
        // a plan too big to read whole opens on its start; Fit all shows all of it (shown only then)
        mode === 'flow3d' && !none ? act('.pf3-reset', 'Reset view', { title: 'Back to the start of the flow', onclick: () => flow3d && flow3d.frame() }) : null,
        mode === 'flow3d' && !none ? act('.pf3-fit', 'Fit all', { title: 'Show the whole flow at once', hidden: !capped, onclick: () => flow3d && flow3d.frame(true) }) : null,
      ].filter(Boolean)),
      // the figures, a quiet caption on the row; filtered, they are the filter's, with the caveat that goes with it
      el('span.mono.pf-figs' + (match ? '.on' : ''), { 'aria-live': 'polite', title: match && !none ? 'Band widths are scaled to what is shown; the spool figures are the whole build’s' : null, text: none || boughtOnly || (match ? `Showing ${flow.parts.length} of ${whole.parts.length} parts · ${gramsText(flow.grams)} · widths scaled to this view` : null)
        || `${whole.pieces} required pieces · ${whole.parts.length} parts · ${gramsText(whole.grams)} · ${spools} spool${spools === 1 ? '' : 's'}${progress ? ` · ${progress.done} of ${whole.pieces} in hand` : ''}` }),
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
    if (!layout()) return;
    const fig = figures(), { input, whole, flow, match, hardware } = fig;
    const theme = document.documentElement.dataset.mode || 'light';
    // Track my build: each part's pieces in hand (capped at what it needs), and the build's total for the header
    const done = input.inHand ? flow.parts.map((p) => Math.min(p.qty, input.inHand(p.key))) : null;
    const progress = input.inHand ? { done: whole.parts.reduce((n, p) => n + Math.min(p.qty, input.inHand(p.key)), 0) } : null;
    const empty = !!match && !match.size && !hardware.length;
    chrome(fig, progress, theme);
    if (chromeOnly) { layout(); return; }   // the picture is as it was; the clear area beside the panel or over the notes is not (layout)
    /* THE FILTER CHANGED: another picture, framed afresh (the 3D flow by its own rule, the flat one back at its top). Told by
       the parts that are in, so a redraw for anything else (a tick, a store link) leaves the view where the visitor has it */
    const fkey = match ? JSON.stringify([flow.parts.map((p) => p.key), hardware.map((h) => h.key)]) : '', refit = fkey !== lastFilter;
    lastFilter = fkey;
    // the 3D flow lays its floor out at one fixed width (it is framed by its camera, not by the pane); the flat view at the pane's
    const room = clear(), width = mode === 'flow3d' ? 1000 : Math.max(FIT_W - 24, room.right - room.left - 24);   // beside the filter's panel when it is open
    // Top-down's spools named as the 3D flow's chips (design review #6); the full name stays in each spool's tooltip
    const chips = chipNames(flow.filaments), chipOf = (fl) => chips[flow.filaments.indexOf(fl)] || labelOf(fl);
    // nothing printed is in but something bought is: the flat drawing is the tray alone
    const geom = empty ? null : flow.parts.length ? layoutTopDown(flow, { width, measure, label: chipOf }) : { width, height: 0, hairs: [], bands: [], spools: [], pills: [], rows: [], rail: [] };
    // nothing is in: an empty picture that says so, never the whole build behind it (the lists beside it are empty too)
    pane.classList.toggle('pf-none', empty);
    none.hidden = !empty;
    // any redraw closes the card, even one whose drawing is unchanged: the card holds the row's key, which a commit can change
    // without changing the picture (Terra 01a25270)
    closeCard();
    current = flow; hardwareNow = hardware;
    if (empty) { last = ''; layout(); return; }
    if (mode === 'flow3d') {
      layout();   // the row has its chips now: the clear area under it is final before the first frame
      ensure3d().then((v) => { if (!v || current !== flow || mode !== 'flow3d' || gone) return; layout(); v.draw({ flow, nodeOf, labelOf, nameOf, D: (h) => displayHex(h, theme), dark: theme === 'dark', gramsText, done, refit, colorsOn: fig.f ? fig.f.colors : null, hardware }); });
      return;
    }
    const svg = flowSvg({ flow, geom, labelOf, nameOf, thumbOf, mode: theme, colorsOn: fig.f ? fig.f.colors : null, hardware });
    if (svg !== last) { scroll.innerHTML = svg; last = svg; }
    if (refit) { scroll.scrollTop = 0; scroll.scrollLeft = 0; }
    layout();   // the row has its chips now
  }
  sync();
  // the theme moves the drawing's extreme colours (displayHex), so a theme switch redraws it
  const themeWatch = typeof MutationObserver === 'function' ? new MutationObserver(() => { if (fits) update(); }) : null;
  if (themeWatch) themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
  // the pills are sized by measured text: measured before the web fonts arrive, they were sized for a fallback face
  let gone = false;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!gone && fits) { last = ''; update(); } });
  return {
    update: () => update(), refilter: () => update(),
    closeFilter: () => { if (filterOpen) setFilterOpen(false); },
    layout: () => { const was = fits; layout(); if (fits && (!was || mode === 'top')) update(); },   // the 3D view resizes itself in layout()
    get mode() { return fits ? mode : null; },
    destroy() { gone = true; closeCard(); document.removeEventListener('keydown', onKey); if (themeWatch) themeWatch.disconnect(); if (flow3d) flow3d.destroy(); pane.remove(); document.documentElement.classList.remove('ws-flow-top'); },
  };
}
