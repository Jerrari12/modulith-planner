/* CHANGING A UNIT'S TYPE (Joey 2026-12-03: "i'd love to be able to easily change a drawer into a classic drawer or a shelf
 * or a cabinet"). The inspector's Type row offers all four units - Classic drawer, Decor drawer, Shelf, Cabinet - on every
 * unit, where it used to offer Classic <-> Decor on drawers only. Hand-written (layout.js is generated from the old planner).
 *
 * The record does not change shape: a retyped unit is an ordinary unit of its new type, so every older planner, link,
 * file and Recent entry reads it as it always read that type ("we don't want to break current users builds"). The unit
 * keeps its id, so its name, colour overrides and the undo history stay with it.
 *
 * Sizes do not line up across the types: drawers come in 0.5, 1, 1.5, 2 and 3H (less on the short collections: maxDrawerH),
 * shelves and cabinets in whole heights 1-6H. So a change is one of:
 *   - 'swap':  the same size exists in the new type; only the type changes.
 *   - 'grow':  a 0.5H or 1.5H drawer becoming a shelf or cabinet takes the next whole height, into a free half-row above
 *              or below it (the mount's own side first, as the Height stepper grows). No free half-row: refused, saying so.
 *   - 'split': a shelf or cabinet taller than any drawer of its width becomes a stack of drawers filling the same space
 *              (4H -> 2 x 2H, 5H -> 2H + 3H), the fewest drawers, as even as they come. The top drawer keeps the unit's id.
 * What the new type cannot carry goes: closures, stoppers, drawer bodies and inserts off a drawer; the lip off a shelf; the
 * hinge side and interior off a cabinet. A faceplate label and its assignment stay on the record (as Classic <-> Decor
 * always left them), so turning it back into a Decor drawer finds them again.
 *
 * planRetype only reads; applyRetype changes the record in place. Structure and the generator are the caller's to judge
 * (build.js runs the same trial a placement runs), since a different type can rest differently on what is below it. */
const DRAWERS = ['classic', 'decor'];
export const RETYPE_FILLS = ['classic', 'decor', 'shelf', 'cabinet'];
export const isDrawerFill = (f) => DRAWERS.includes(f);
export const plural = (label) => (/f$/.test(label) ? label.slice(0, -1) + 'ves' : label + 's');   // Shelf -> Shelves

/* the fewest drawers of valid heights (half-H steps) that fill h, as even as possible, smallest on top */
function splitHeights(h, valid) {
  const hv = [...new Set(valid)].filter((x) => x > 0).sort((a, b) => b - a);
  if (!hv.length) return null;
  const units = Math.round(h * 2), vs = hv.map((x) => Math.round(x * 2));
  for (let k = 2; k <= units; k++) {
    let best = null;
    const walk = (left, max, acc) => {
      if (acc.length === k) { if (left === 0 && (!best || spread(acc) < spread(best))) best = acc.slice(); return; }
      for (const v of vs) if (v <= max && v <= left) { acc.push(v); walk(left - v, v, acc); acc.pop(); }
    };
    walk(units, Infinity, []);
    if (best) return best.map((v) => v / 2).sort((a, b) => a - b);
  }
  return null;
}
const spread = (a) => Math.max(...a) - Math.min(...a);

/* What changing unit `id` to `to` would do, without doing it:
     { ok: true, kind: 'swap' | 'grow' | 'split', to, id, pieces: [{ y, hh }], growRows }  (pieces top first; growRows: half-rows
       added to the bottom of a hanging grid for the change)
     { ok: false, why }   (why: a sentence for the person)
   `build` is the record the rules object `Rs` was made over. */
export function planRetype(build, Rs, id, to) {
  const u = (build.placed || []).find((p) => p.id === id);
  if (!u) return { ok: false, why: 'That unit is gone.' };
  if (!RETYPE_FILLS.includes(to)) return { ok: false, why: 'Unknown unit type.' };
  const label = Rs.fillDef(to)?.label || to;
  const h = u.hh / 2;
  if (u.fill === to) return { ok: true, kind: 'swap', to, id, pieces: [{ y: u.y, hh: u.hh }], growRows: 0 };
  const same = { ok: true, kind: 'swap', to, id, pieces: [{ y: u.y, hh: u.hh }], growRows: 0 };
  if (!Rs.fillFits(u.w, to)) return { ok: false, why: Rs.fitProblem(u.w, to) || `A ${u.w}W ${label} won’t print on the selected printer.` };

  if (isDrawerFill(to)) {
    if (isDrawerFill(u.fill)) { const why = Rs.convertProblem(u, to); return why ? { ok: false, why } : same; }
    if (Rs.heightsForFill(to).includes(h) && Rs.sizeExists(u.w, h, to)) return same;
    // a shelf or cabinet with no drawer of its size: a stack of drawers in the same space
    const valid = Rs.heightsForFill(to).filter((x) => Rs.sizeExists(u.w, x, to));
    const hs = splitHeights(h, valid);
    if (!hs) return { ok: false, why: `No ${u.w}W ${label} fits a ${h}H space in the ${build.length} lineup.` };
    let y = u.y;
    const pieces = hs.map((x) => { const p = { y, hh: x * 2 }; y += x * 2; return p; });
    return { ok: true, kind: 'split', to, id, pieces, growRows: 0 };
  }

  // a shelf or a cabinet: whole heights from 1H
  if (!Rs.sizeExists(u.w, Math.max(1, Math.ceil(h)), to)) return { ok: false, why: `${u.w}W ${label} isn’t in the ${build.length} lineup.` };
  if (Number.isInteger(h) && Rs.heightsForFill(to).includes(h)) return same;
  const H = Math.max(1, Math.ceil(h));
  if (!Rs.heightsForFill(to).includes(H)) return { ok: false, why: `${plural(label)} come in ${Rs.heightsForFill(to).join(', ')}H.` };
  const hh = H * 2, d = hh - u.hh;
  // the mount's own side first, as the Height stepper grows: a tabletop unit keeps its bottom edge, a hanging one its top
  const ys = build.mount === 'tabletop' ? [u.y - d, u.y] : [u.y, u.y - d];
  for (const y of ys) if (Rs.canPlace(u.x, y, u.w, hh, u.id)) return { ok: true, kind: 'grow', to, id, pieces: [{ y, hh }], growRows: 0 };
  // a hanging build may take one more row at the bottom, within the mount's space, for a unit on its bottom edge
  if (build.mount !== 'tabletop' && build.gridH < Rs.capH() && u.y + hh > Rs.rows() && u.y + hh <= Rs.rows() + 2) {
    const occ = Rs.occupancy(u.id);
    let free = true;
    for (let dx = 0; dx < u.w && free; dx++) for (let dy = 0; dy < hh; dy++) if (occ.has((u.x + dx) + ',' + (u.y + dy))) { free = false; break; }
    if (free) return { ok: true, kind: 'grow', to, id, pieces: [{ y: u.y, hh }], growRows: 2 };
  }
  return { ok: false, why: `${plural(label)} come in whole heights · this ${h}H unit needs ${d / 2}H more room above or below it. Make room, then try again.` };
}

/* the fields a unit of type `to` cannot carry, removed (the sanitiser would drop them on the next load anyway; here the
   page, the parts list and the model agree at once) */
function shedFor(p, to) {
  if (!isDrawerFill(to)) { delete p.closure; delete p.own; delete p.variant; delete p.insert; delete p.partsLayout; }
  // a chip drawer stays a chip drawer from Classic to Decor and back (both exist); any other body is Decor's own
  else if (to === 'classic' && p.variant !== 'chips') { delete p.variant; delete p.partsLayout; }
  // ...but the Open Bin drawer is Classic's own (2026-12-04: there is no Decor one), so it goes on the way to Decor
  else if (to === 'decor' && p.variant === 'openBin') delete p.variant;
  if (to !== 'shelf') delete p.lip;
  if (to !== 'cabinet') { delete p.hinge; delete p.interior; }
}

/* Make the change `plan` (from planRetype on this record) describes. Returns the ids of the units it leaves (the first is
   the unit's own). Changes `build` in place. */
export function applyRetype(build, plan) {
  if (!plan || !plan.ok) return [];
  const p = build.placed.find((q) => q.id === plan.id);
  if (!p) return [];
  if (plan.growRows) build.gridH += plan.growRows / 2;
  const from = p.fill;
  p.fill = plan.to;
  shedFor(p, plan.to);
  const [first, ...rest] = plan.pieces;
  p.y = first.y; p.hh = first.hh;
  p.shelves = Math.min(Number(p.shelves) || 0, Math.max(0, p.hh / 2 - 1));
  if (isDrawerFill(from) && !isDrawerFill(plan.to))
    build.removedStoppers = (build.removedStoppers || []).filter((k) => Number(k.split(':')[0]) !== p.id);
  const ids = [p.id];
  if (rest.length) {
    const top = Math.max(0, ...build.placed.map((q) => Number(q.id) || 0));
    if (!(build.nextId > top)) build.nextId = top + 1;   // a record whose nextId lags its ids would mint a duplicate
    for (const piece of rest) {
      const id = build.nextId++;
      build.placed.push({ id, x: p.x, y: piece.y, w: p.w, hh: piece.hh, fill: plan.to, shelves: 0 });
      ids.push(id);
    }
  }
  return ids;
}

/* one line for the button's title and the toast: what the change does */
export function describeRetype(plan, Rs) {
  if (!plan.ok) return plan.why;
  const label = Rs.fillDef(plan.to)?.label || plan.to;
  if (plan.kind === 'grow') return `Becomes a ${plan.pieces[0].hh / 2}H ${label}: ${plural(label)} come in whole heights, so it grows into the free half-row beside it`;
  if (plan.kind === 'split') return `Becomes ${plan.pieces.length} ${plural(label)} stacked in the same space (${plan.pieces.map((q) => `${q.hh / 2}H`).join(' + ')})`;
  return `Make this one a ${label}`;
}
