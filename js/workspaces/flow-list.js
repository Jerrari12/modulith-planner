/* THE FLOW LIST (the filament flow on a phone; IDEAS.md "Phones", Astra 01a2522d; Joey 2026-12-07: "start the phone flow").
 * On a phone the Parts sheet itself becomes the diagram: the spools as chips across the top, the parts grouped by their exact
 * filament combination, and in a bounded gutter at the left one trunk per group running down past its rows, a branch into
 * each row as thick as that row's grams (width = grams, on one scale for the whole list; a branch too light for its floor is
 * dashed, its grams written in the row). A group of several filaments wears the striped band, its shares unknown.
 * Text is ordinary list text, so nothing overlaps at any width, and every row is a 44 px target.
 *   - A long group shows its first rows and "N more parts · X g", a separate target from the rows (Astra: expand and select
 *     are separate taps).
 *   - Tapping a spool chip spotlights the groups it prints (their headers say how many rows match); tapping again clears it.
 *   - Tapping a row opens its details in place (what it prints in, Show in list).
 *
 * THE PAGE (Joey, 2026-12-13: "Yeah", to making the phone's Flow list a page of the manual - the desktop flow's look since
 * 2026-12-11, which a phone never loads): with `page`, the list is printed on a light page in both themes, as the desktop's
 * book is - the build's name pencilled at the top when it has one, a line on the heaviest filament, a FILAMENTS heading over
 * the spools (each a printed legend entry: the colour in bold, the material and grams under it) and a PRINTED PARTS heading
 * over the groups, each ruled as the desktop's; the ribbons keep their widths and gain the desktop's short ink bars where a
 * ribbon leaves its spool and where it meets its part; the note becomes the Fig. 1 caption; and the bought rows follow in a
 * HARDWARE TO BUY box, a black title bar over rows that open their details as a part's do (the counter, the Amazon link and
 * its one line, Show in list). Plain HTML and CSS: nothing for the phone's GPU to compile. Without `page` (?flowlook=classic)
 * the list is as it was.
 */
import { el } from '../ui/dom.js';
import { chipNames, spoolWords } from './flow-layout.js';

export const GUTTER = 30;        // px: the trunks' lane
const TRUNK_MAX = 18;            // px: the heaviest group's trunk
const BRANCH_MAX = 16;           // px: the heaviest row's branch
const BRANCH_MIN = 2;            // px: the floor; under it the branch is dashed
const SHOW = 6;                  // rows a group shows before "N more"

/* opts: { flow, labelOf(fl), nameOf(part), thumbOf(part) -> url | null, D(hex), gramsText, onShowInList(key), linkOf(key) -> { el, disclosure } | null } plus state
   kept by the caller across redraws: { open: Set of group keys expanded, spool: id | null, row: part key | null } (keys, not
   indexes, so a changed build cannot open another part's details; a spool no longer in the build clears itself) */
/* `match` (the filter, js/workspaces/parts.js): a Set of part indexes, or null. A list shows what matches and leaves out the
   rest (the 3D flow fades it instead, to keep its picture still); a group's band then carries only its matching rows */
/* `colorsOn` + `onColor(id)` (2026-12-08, Joey: "make the spool chip the color filter"): the tab's Color filter. With them a
   spool chip is pressed while its filament is picked and a tap toggles it; without them (the tests' older rule) a chip
   spotlights the groups it prints, kept in state.spool */
/* `page` (THE PAGE): { title: the build's own name or null, hardware: [{ key, name, qty, thumb, have }] as the filter leaves them } */
export function renderFlowList({ flow, labelOf, nameOf, thumbOf, D, gramsText, onShowInList = null, linkOf = null, trackOf = null, done = null, match = null, colorsOn = null, onColor = null, page = null }, state, redraw) {
  const chips = chipNames(flow.filaments);
  const fl = new Map(flow.filaments.map((x, i) => [x.id, { ...x, chip: chips[i] }]));
  if (onColor) state.spool = null;   // the filter does the chip's work
  if (state.spool && !flow.filaments.some((x) => x.id === state.spool)) state.spool = null;
  const hardware = page && Array.isArray(page.hardware) ? page.hardware : [];
  if (state.row != null && !flow.parts.some((p) => p.key === state.row) && !hardware.some((h) => h.key === state.row)) state.row = null;
  const maxG = Math.max(1e-9, ...flow.groups.map((g) => g.grams)), maxP = Math.max(1e-9, ...flow.parts.map((p) => p.grams));
  const trunkW = (g) => Math.max(BRANCH_MIN, (g / maxG) * TRUNK_MAX);
  const branchW = (g) => (g / maxP) * BRANCH_MAX;
  // a row's link and, when it earns a commission, the line that says so (the phone's version of the desktop card's link)
  const detailLink = (key) => { const l = linkOf ? linkOf(key) : null; return l ? [l.el, l.disclosure ? el('div.dim.disclose', { text: l.disclosure }) : null] : []; };
  const paint = (g, node) => {
    if (g.multi) node.style.background = `repeating-linear-gradient(45deg, ${g.ids.map((id, k) => `${D(fl.get(id).hex)} ${k * 4}px ${(k + 1) * 4}px`).join(', ')})`;
    else node.style.background = g.ids.length ? D(fl.get(g.ids[0]).hex) : 'var(--ink-3)';
  };
  // THE PAGE is a light page in both themes: the light theme's tokens hold inside it, so its buttons and counters read on paper
  const wrap = el('div.pfl' + (page ? '.paper' : ''), page ? { 'data-mode': 'light' } : {});
  // the whole build's figures, even while a filter is on (as the desktop's page)
  const total = flow.filaments.reduce((n, x) => n + (x.grams || 0), 0);
  if (page) {
    if (page.title) wrap.appendChild(el('p.pfl-title', { text: page.title }));
    const top = flow.filaments.filter((x) => !x.noPick).sort((a, b) => (b.grams || 0) - (a.grams || 0))[0];
    if (top && total > 0 && flow.filaments.length > 1) wrap.appendChild(el('p.pfl-lede', { text: `${labelOf(top)} is most of this build: ${gramsText(top.grams)} of ${gramsText(total)}. Start those prints first.` }));
    wrap.appendChild(el('h4.pfl-h', { text: 'Filaments' }));
  }
  // the spools across the top: a chip each, its spool count; a tap spotlights what it prints
  // (on THE PAGE a printed legend entry: the colour in bold, the material, grams and spools under it, as the desktop stacks them)
  const entry = (x, f) => {
    const lab = f.chip || '', cut = lab.indexOf(' · '), mat = cut > 0 ? lab.slice(0, cut) : '', colour = cut > 0 ? lab.slice(cut + 3) : lab;
    const under = [mat, x.optionalOnly ? 'optional parts only' : x.small ? 'a little' : gramsText(x.grams), x.spools ? `${x.spools} spool${x.spools === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ');
    return [el('i', { style: `background:${D(x.hex)}` }), el('span.nm', {}, [el('b', { text: colour }), el('small', { text: under })])];
  };
  wrap.appendChild(el('div.pfl-spools', { role: 'group', 'aria-label': 'Filaments' }, flow.filaments.map((x) => {
    const f = fl.get(x.id), on = onColor ? !!colorsOn && colorsOn.has(x.id) : state.spool === x.id;
    const b = el('button.pfl-chip' + (on ? '.on' : ''), { 'aria-pressed': String(on), title: `${labelOf(x)}: ${spoolWords(x, gramsText)}`,
      onclick: () => { if (onColor) { onColor(x.id); return; } state.spool = on ? null : x.id; redraw(); } }, page ? entry(x, f) : [el('i', { style: `background:${D(x.hex)}` }), f.chip, x.spools ? el('span.n', { text: `×${x.spools}` }) : null].filter(Boolean));
    return b;
  })));
  if (page) wrap.appendChild(el('h4.pfl-h', { text: 'Printed parts' }));
  const lit = (g) => !state.spool || g.ids.includes(state.spool);
  for (const [gi, g0] of flow.groups.entries()) {
    const kept = match ? g0.parts.filter((pi) => match.has(pi)) : g0.parts;
    if (match && !kept.length) continue;
    // the group as filtered: its matching rows and their grams (the whole group's stay in the header, "412 g of 851 g")
    const g = match ? { ...g0, parts: kept, grams: kept.reduce((n, pi) => n + flow.parts[pi].grams, 0), whole: g0.grams } : g0;
    const key = g.key, open = state.open.has(key), on = lit(g);
    const sec = el('section.pfl-group' + (on ? '' : '.dim'));
    const head = el('div.pfl-head');
    const band = el('span.pfl-trunk.head', { style: `width:${trunkW(g.grams).toFixed(1)}px` }); paint(g, band);
    head.append(el('span.pfl-gut', {}, [band]),
      el('span.pfl-names', {}, g.ids.length ? g.ids.map((id) => el('span.pfl-tag', {}, [el('i', { style: `background:${D(fl.get(id).hex)}` }), fl.get(id).chip])) : [el('span.pfl-tag', { text: 'No estimate yet' })]),
      el('span.pfl-sum', { text: `${gramsText(g.grams)}${g.optional ? ' · optional' : g.multi ? ' · mixed' : ''}${g.whole != null && Math.round(g.whole) !== Math.round(g.grams) ? ` of ${gramsText(g.whole)}` : ''}${state.spool && on ? ` · ${g.parts.length} part${g.parts.length === 1 ? '' : 's'}` : ''}` }));
    sec.appendChild(head);
    const shown = open || g.parts.length <= SHOW + 1 ? g.parts : g.parts.slice(0, SHOW);
    const list = el('div.pfl-rows');
    /* the trunk carries what is still to deliver: past each row it is thinner by that row's grams (a Sankey's trunk, down the gutter) */
    let left = g.grams;
    for (const pi of shown) {
      const p = flow.parts[pi], w = branchW(p.grams), floored = w < BRANCH_MIN, sel = state.row === p.key, detailId = `pfl-d-${gi}-${pi}`;
      const have = done ? done[pi] : 0, all = done && have >= p.qty;
      const branch = el('span.pfl-branch' + (floored ? '.floored' : ''), { style: `height:${Math.max(BRANCH_MIN, w).toFixed(1)}px` }); paint(g, branch);
      if (floored) branch.style.borderTopColor = g.ids.length ? D(fl.get(g.ids[0]).hex) : 'var(--ink-3)';   // the dash keeps its filament's color
      const thumb = thumbOf(p);
      const row = el('button.pfl-row' + (sel ? '.sel' : '') + (all ? '.done' : ''), { 'aria-expanded': String(sel), ...(sel ? { 'aria-controls': detailId } : {}), onclick: () => { state.row = sel ? null : p.key; redraw(); } }, [
        el('span.pfl-gut', {}, [el('span.pfl-trunk', { style: `width:${trunkW(left).toFixed(1)}px` }), branch]),
        el('span.pfl-thumb', {}, thumb ? [el('img', { src: thumb, alt: '', loading: 'lazy' })] : []),
        el('span.pfl-name', {}, [nameOf(p), p.optional ? el('small', { text: 'Optional' }) : null].filter(Boolean)),
        el('span.pfl-qty', { text: all ? `✓ ×${p.qty}` : have ? `${have}/${p.qty}` : `×${p.qty}` }),
        el('span.pfl-g', { text: p.unpriced ? 'no estimate' : gramsText(p.grams) }),
      ]);
      row.querySelectorAll('.pfl-trunk').forEach((t) => paint(g, t));
      left = Math.max(0, left - p.grams);
      list.appendChild(row);
      if (sel) {   // the row's details in place
        list.appendChild(el('div.pfl-detail', { id: detailId }, [
          el('div', {}, [p.ids.length ? 'Prints in ' : 'No filament yet', ...p.ids.flatMap((id, k) => [k ? ' + ' : null, el('i.sw', { style: `background:${D(fl.get(id).hex)}` }), labelOf(fl.get(id))])].filter(Boolean)),
          g.multi ? el('div.dim', { text: 'Weighed whole: how much of each color is not known.' }) : null,
          `×${p.qty} · ${p.unpriced ? 'no estimate yet' : p.qty > 1 ? `${gramsText(p.grams)} for all ${p.qty}` : gramsText(p.grams)}`,
          p.optional ? el('div.dim', { text: 'Optional: not counted in the build’s weight or spools.' }) : null,
          trackOf ? trackOf(p.key) : null,   // with Track my build on, the row's counter (parts.js cardTrackOf)
          ...detailLink(p.key),   // the row's download link first, as the desktop's card (parts-flow.js cardLink)
          onShowInList ? el('button.key.sm', { text: 'Show in list', onclick: (e) => { e.stopPropagation(); onShowInList(p.key); } }) : null,
        ].filter(Boolean)));
      }
    }
    if (shown.length < g.parts.length) {   // a separate target that expands the group (the grams of what it hides, so the widths still add up)
      const rest = g.parts.slice(SHOW), restG = rest.reduce((n, pi) => n + flow.parts[pi].grams, 0);
      list.appendChild(el('button.pfl-more', { onclick: () => { state.open.add(key); redraw(); } }, [el('span.pfl-gut', {}, [el('span.pfl-trunk', { style: `width:${trunkW(left).toFixed(1)}px` })]), `${rest.length} more part${rest.length === 1 ? '' : 's'} · ${gramsText(restG)}`]));
      list.lastChild.querySelectorAll('.pfl-trunk').forEach((t) => paint(g, t));
    } else if (open && g.parts.length > SHOW + 1) list.appendChild(el('button.pfl-more.less', { onclick: () => { state.open.delete(key); redraw(); } }, [el('span.pfl-gut'), 'Show fewer']));
    sec.appendChild(list);
    wrap.appendChild(sec);
  }
  if (match && !wrap.querySelector('.pfl-group')) wrap.appendChild(el('p.pfl-none', { text: 'No printed part matches these filters.' }));
  if (!page) {
    wrap.appendChild(el('p.pfl-note', { text: 'Bands are as thick as the grams they carry (slicer estimates). Dashed: too little to draw to scale. Tap a filament to see what it prints.' }));
    return wrap;
  }
  // the figure's caption, as the desktop's Fig. 1 (and the old note's key to the drawing)
  wrap.appendChild(el('p.pfl-fig', {}, [el('b', { text: 'Fig. 1' }), ` Where ${gramsText(total)} of filament goes.${flow.parts.some((p) => p.optional) ? ' Optional parts are drawn apart and not counted in it.' : ''} Ribbon width is weight (slicer estimates); a dashed one is too light to draw to scale. ${onColor ? 'Tap a filament to show only its parts.' : 'Tap a filament to see what it prints.'}`]));
  // HARDWARE TO BUY: the desktop's box, a black title bar with the tally, then a row per bought item that opens its details
  if (hardware.length) {
    const pieces = hardware.reduce((n, h) => n + h.qty, 0);
    const box = el('section.pfl-hw', { 'aria-label': 'Hardware to buy' }, [
      el('div.pfl-hwbar', {}, [el('h4', { text: 'Hardware to buy' }), el('span', { text: `${hardware.length} kind${hardware.length === 1 ? '' : 's'} · ${pieces} piece${pieces === 1 ? '' : 's'}` })]),
    ]);
    hardware.forEach((h, i) => {
      const sel = state.row === h.key, detailId = `pfl-h-${i}`, have = Math.min(h.qty, h.have || 0), all = have >= h.qty;
      box.appendChild(el('button.pfl-hwrow' + (sel ? '.sel' : '') + (all ? '.done' : ''), { 'aria-expanded': String(sel), ...(sel ? { 'aria-controls': detailId } : {}), onclick: () => { state.row = sel ? null : h.key; redraw(); } }, [
        el('span.pfl-thumb', {}, h.thumb ? [el('img', { src: h.thumb, alt: '', loading: 'lazy' })] : []),
        el('span.pfl-name', { text: h.name }),
        el('span.pfl-qty', { text: all ? `✓ ×${h.qty}` : have ? `${have}/${h.qty}` : `×${h.qty}` }),
      ]));
      if (sel) box.appendChild(el('div.pfl-detail', { id: detailId }, [
        `×${h.qty} · bought, not printed`,
        trackOf ? trackOf(h.key) : null,
        ...detailLink(h.key),
        onShowInList ? el('button.key.sm', { text: 'Show in list', onclick: (e) => { e.stopPropagation(); onShowInList(h.key); } }) : null,
      ].filter(Boolean)));
    });
    wrap.appendChild(box);
  }
  wrap.appendChild(el('span.pfl-folio', { 'aria-hidden': 'true', text: '13' }));   // the desktop page's number
  return wrap;
}
