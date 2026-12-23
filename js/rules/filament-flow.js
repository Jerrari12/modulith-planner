/* THE FILAMENT FLOW (Joey, 2026-12-07; the record is D:\Claude - Output\parts-tab-ideas-2026-12-07\IDEAS.md). The Parts tab's
 * centre view shows every filament leaving its spool as a strand that widens to the grams it carries, then splits into one
 * branch per distinct part ("option B": width = grams). This file is the figures behind that picture, with no drawing in it.
 *
 * ONE SOURCE OF GRAMS. A row is split exactly as js/rules/filament-use.js splits it (the Parts list's Filament lines): its
 * whole weight goes to the filament(s) its BODY prints in, shared evenly when its units wear different ones. So every
 * filament's total here is the list's total for it, and its spools are the list's spools (test/filament-flow.test.mjs).
 *
 * MULTI-COLOUR PARTS ARE NEVER SPLIT BY COLOUR. A faceplate printed in a black body with an orange face and a silver bar has
 * one figure in the slicer table; how much of it is orange is not known. So a part is grouped by its exact combination of
 * filaments (Astra, 2026-12-07: "piles by exact filament combination"): a one-filament group is a band from that spool; a
 * group of several takes a hairline from each of its spools, merged into one band sized by the group's total, and the view
 * says the shares are unknown.
 *
 * One entry per distinct parts-list row with its quantity, so a large build is no bigger here than a small one with the same
 * variety. Bought hardware and unreleased parts are left out.
 *
 * OPTIONAL PARTS ARE DRAWN, AND COUNTED APART (Joey, 2026-12-22, after a user twice missed the side covers: they were in the
 * list, tagged OPTIONAL, and nowhere in the picture, which did not say so). An optional part never shares a group with a
 * required one, so every figure for the build - its pieces, grams and spools, a required group's grams - is the list's
 * required total still, and an optional group is a band of its own that says it is optional.
 */
import { PRINT_GRAMS } from '../catalog/print-grams.js';
import { filamentUse, gramsOf, ownMaterial } from './filament-use.js';

/* the colours a material's band takes while the visitor has picked none: neutral for the main filament, and the QuickLocks' and
   the feet's identification hues for PETG and TPU, the only parts printed in them (js/workspaces/parts.js chipFor) */
export const MATERIAL_HEX = { PLA: '#8E9097', PETG: '#14B8A6', TPU: '#A855F7' };
export const NO_PICK_HEX = '#B9BCC2';

const NO_PICK = 'no-pick';
const rowKey = (r) => `${r.section}|${r.name}${r.variant ? `|${r.variant}` : ''}`;

/* rows: bomRows() output; regionsOf and filaments as filamentUse takes them (both left out while the colours are off).
   Returns {
     colours, grams, spools, recommended, optionalGrams, unpriced, pieces, required,
     filaments: [{ id, name, hex, material, noPick, grams, spools, recommended, small, optionalOnly }]   - in display order (spoolOrder)
     parts:     [{ key, name, variant, section, qty, grams, optional, unpriced, ids, body: { id: grams } }]
     groups:    [{ key, ids, multi, optional, parts: [index into parts], grams, unpriced }]          - in display order
   }
   pieces and required count the required parts alone (their pieces, their rows). optionalOnly: only optional parts wear it */
export function filamentFlow(rows, { regionsOf = null, filaments = null, table = PRINT_GRAMS } = {}) {
  const colours = !!filaments;
  const use = filamentUse(rows, colours ? { regionsOf, filaments, table } : { table });
  const parts = [], met = new Map();   // met: the filaments the drawn parts wear, id -> { name, hex, material, noPick }
  for (const r of rows) {
    if (r.hardware || !(r.qty > 0) || r.unreleased) continue;
    const body = Object.create(null), ids = [];   // keyed by palette names, which a shared link can carry (a "__proto__" one too: Sol 01a25262)
    let unpriced = false;
    const wear = (id, f) => { ids.push(id); if (!met.has(id)) met.set(id, f); };
    const give = (id, material, share) => {
      const g = gramsOf(r, material, table);
      if (g == null) { unpriced = true; return; }
      body[id] = (body[id] || 0) + g * r.qty * share;
    };
    if (!colours) {
      const m = ownMaterial(r, table);
      if (m) { wear(m, { name: m, material: m }); give(m, m, 1); } else unpriced = true;
    } else {
      const regions = regionsOf ? regionsOf(r) : null;
      const b = regions && regions.length ? regions.find((g) => !g.zone) || regions[0] : null;
      const picks = b ? b.filaments : [];
      const shares = picks.length + (b?.bare || !b ? 1 : 0);
      for (const f of picks) { wear(f.name, f); give(f.name, f.material, 1 / shares); }
      if (!b || b.bare) { wear(NO_PICK, { name: NO_PICK, noPick: true }); give(NO_PICK, ownMaterial(r, table), 1 / shares); }
      // the zones that wear something else join the combination with no weight of their own
      for (const g of regions || []) if (g !== b) for (const f of g.filaments) wear(f.name, f);
    }
    const grams = Object.values(body).reduce((n, g) => n + g, 0);
    parts.push({ key: rowKey(r), name: r.name, variant: r.variant || null, section: r.section, qty: r.qty, grams, optional: !!r.optional, unpriced, ids: [...new Set(ids)], body });
  }

  /* the filaments: the list's own lines, every one of them, so the totals and spools are the list's. A filament no drawn part
     wears (worn only by an optional part, or a pick on nothing) is still a spool the list counts, so it is drawn with no band
     (Sol 01a25262: filtering it out left the header a spool short of the list). A filament the list has NO line for, because
     only an optional part wears it (nothing picked for the drawer stoppers alone), stands in the picture with no spools of its
     own: its band needs a spool to leave, and the build's count must not gain one */
  const listed = new Set(use.lines.map((l) => l.id)), needed = new Set(parts.filter((p) => !p.optional).flatMap((p) => p.ids));
  const unlisted = [...met].filter(([id]) => !listed.has(id)).map(([id, f]) => ({ id, name: f.name, material: f.material || null, noPick: !!f.noPick, hex: f.hex || null, grams: 0, spools: 0, recommended: 0 }));
  const lines = [...use.lines, ...unlisted].map((l) => ({
    id: l.id, name: l.name, material: l.material, noPick: !!l.noPick, grams: l.grams, spools: l.spools, recommended: l.recommended, small: !!l.small,
    optionalOnly: met.has(l.id) && !needed.has(l.id),
    hex: l.noPick ? NO_PICK_HEX : l.hex || MATERIAL_HEX[l.material] || NO_PICK_HEX,
  }));
  const rank = new Map(lines.map((l, i) => [l.id, i]));
  for (const p of parts) p.ids.sort((a, b) => (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9));

  /* the groups, by exact combination, the optional parts apart; parts keep the list's order inside a group */
  const byKey = new Map();
  parts.forEach((p, i) => {
    const key = (p.optional ? 'optional ' : '') + JSON.stringify(p.ids);   // never a joined string: a name holding the separator would merge two combinations
    let g = byKey.get(key);
    if (!g) byKey.set(key, g = { key, ids: p.ids, multi: p.ids.length > 1, optional: p.optional, parts: [], grams: 0, unpriced: false });
    g.parts.push(i);
    g.grams += p.grams;
    g.unpriced = g.unpriced || p.unpriced;
  });
  const groups = orderGroups([...byKey.values()], rank);
  const order = spoolOrder(lines, groups);
  return {
    colours, grams: use.grams, spools: use.spools, recommended: use.recommended, optionalGrams: use.optionalGrams, unpriced: use.unpriced,
    pieces: piecesOf(parts), required: parts.filter((p) => !p.optional).length,
    filaments: order.map((id) => lines[rank.get(id)]), parts, groups,
  };
}

/* the pieces the build needs: the required parts', never the optional ones' */
export const piecesOf = (parts) => parts.reduce((n, p) => n + (p.optional ? 0 : p.qty), 0);

/* GROUP ORDER, so the bands cross as little as possible: the filaments heaviest first, each followed by its own one-filament
   group and then the groups of several whose heaviest filament it is, heaviest first, and after them that filament's optional
   groups in the same order. A group with no filament (no figure, no material) goes last. */
export function orderGroups(groups, rank) {
  const lead = (g) => (g.ids.length ? Math.min(...g.ids.map((id) => rank.get(id) ?? 1e9)) : 1e9);
  return groups.slice().sort((a, b) => lead(a) - lead(b) || !!a.optional - !!b.optional || a.ids.length - b.ids.length || b.grams - a.grams || (a.key < b.key ? -1 : 1));
}

/* SPOOL ORDER: each spool sits at the mean position of the groups it feeds (a barycentre), ties broken by weight, so a spool
   is drawn beside what it prints and its hairlines stay short */
export function spoolOrder(lines, groups) {
  const at = new Map();
  groups.forEach((g, i) => { for (const id of g.ids) { const a = at.get(id) || []; a.push(i); at.set(id, a); } });
  const bary = (id) => { const a = at.get(id) || []; return a.length ? a.reduce((n, v) => n + v, 0) / a.length : 1e9; };
  return lines.map((l, i) => ({ id: l.id, b: bary(l.id), i })).sort((a, b) => a.b - b.b || a.i - b.i).map((x) => x.id);
}
