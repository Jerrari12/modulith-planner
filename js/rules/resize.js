/* WIDER OR NARROWER IN THE MIDDLE OF A BUILD (the unit card's Width +/-; Joey 2026-12-10, via the usability review: "might
 * get complicated if there are other units above or below, but seems like it should be possible"). Astra's recommendation
 * (gpt-6-astra, thread 01a26341), here so Build and the simulation run the same code; Joey chose it on 2026-12-11 with both
 * refinements ("yes to the recommendations, both a and b"), and it is the default (?widthpush=0 turns it off):
 *
 *   Width +   two candidates, right (keep x) and left (x - 1). Each is applied to a copy, SETTLED as the edit will settle
 *             it, hugged, and judged like a "+" spot: no new problem on any unit (u unsupported, s sag, w wall 0.5H top),
 *             no new empty slot (v), and the generator can show it. A valid one wins, right before left. If neither is
 *             valid but one passes the hard checks (no collision, the mount's cap, the generator), it widens anyway and
 *             the toast says what is wrong (`warn`).
 *             Only when NEITHER side has room (another unit, or the cap): push the units in the way one column outward,
 *             recursively (S1), to the right and to the left. Only a fully valid result is taken; the fewest other units
 *             moved wins (the settle counts), then the least vertical travel, then right. Otherwise it refuses.
 *             (a) A push whose settle carries a unit more than 2H, or that moves more than 3 units, is never made unasked:
 *             it refuses with why 'big' and hands the push over (`push`), which Build offers as "Make room anyway".
 *             (b) A warned widen, where pushing the units on a blocked side would be sound (and not big), carries that
 *             push as `alt`, which Build offers in the warning as "Make room instead".
 *   Width -   right edge, else left edge, valid first; neither valid: the right edge with a warning. Neighbors never move in.
 *
 * Astra's principle: "a direct edit may leave repairable structural warnings; an unsolicited sideways rearrangement must
 * not introduce them" - so a warning is allowed on the unit's own change, never on a push.
 *
 * planWidth reads the record and returns a plan; applyWidth makes the plan's change on a record (Build calls it inside its
 * edit, which then settles and hugs exactly as the trial did). `rules(s)` is layoutRules over s with the catalog; `show(s)`
 * says whether the generator can draw s (optional: the simulation may leave it out). */
import { settleToward } from './settle.js';
import { openCells } from './stand.js';

const clone = (v) => JSON.parse(JSON.stringify(v));
const cols = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w;
const rows = (a, b) => a.y < b.y + b.hh && b.y < a.y + a.hh;
const hits = (a, b) => cols(a, b) && rows(a, b);

/* the structural problems, one key per unit and kind: 'u:7' unit 7 unsupported, 's:7' sag, 'w:7' a wall top-row 0.5H */
export function problemKeys(Rs) {
  const set = new Set();
  for (const u of Rs.unsupportedUnits()) set.add('u:' + u.id);
  for (const id of Rs.sagRisks()) set.add('s:' + id);
  for (const id of Rs.wallTopHalfHeight()) set.add('w:' + id);
  return set;
}
/* Build's hug(): the build starts at column 0 and the grid is exactly its width */
export function hugBuild(s) {
  if (!s.placed.length) return;
  const x0 = Math.min(...s.placed.map((p) => p.x));
  if (x0) for (const p of s.placed) p.x -= x0;
  s.gridW = Math.max(1, Math.max(...s.placed.map((p) => p.x + p.w)));
}

/* the units a widened footprint would hit, and every unit those would hit when shifted `dir` columns, transitively */
export function pushClosure(s, foot, id, dir) {
  const set = new Set(), queue = s.placed.filter((p) => p.id !== id && hits(foot, p)).map((p) => p.id);
  while (queue.length) {
    const k = queue.shift(); if (set.has(k)) continue; set.add(k);
    const p = s.placed.find((q) => q.id === k), moved = { ...p, x: p.x + dir };
    for (const q of s.placed) if (q.id !== id && !set.has(q.id) && hits(moved, q)) queue.push(q.id);
  }
  return [...set];
}

/* the change itself: the pushed units shift, the unit takes its new x and width, the build is moved so it starts at
   column 0 and the grid is its width, and the unit's removed stoppers keep their places (a column number counts from the
   unit's left end: growing left adds one to each, shrinking from the left takes one off and drops the column that went) */
export function applyWidth(s, plan) {
  const u = s.placed.find((p) => p.id === plan.id);
  for (const p of s.placed) if (plan.pushed.includes(p.id)) p.x += plan.pushDir;
  const shift = u.x - plan.x;   // columns it grew to the left (negative: it shrank from the left)
  u.x = plan.x; u.w = plan.w;
  hugBuild(s);
  s.removedStoppers = (s.removedStoppers || []).map((k) => { const [kid, col] = k.split(':').map(Number); return kid === plan.id ? `${kid}:${col + shift}` : k; })
    .filter((k) => { const [kid, col] = k.split(':').map(Number); return kid !== plan.id || (col >= 0 && col < plan.w); });
  return s;
}

/* a trial: apply on a copy, settle as the edit does, hug; then what moved and what the judge says */
function trial(s, rules, plan, before) {
  const t = applyWidth(clone(s), plan);
  settleToward(t, rules(t));
  hugBuild(t);
  // what moved besides the unit: an unmoved unit sits where it was, shifted with the whole build by the hug's shift k
  // (the settle moves units up or down only, so the unit's own x gives k)
  const k = t.placed.find((p) => p.id === plan.id).x - plan.x;
  const moved = [], sideways = [];
  let travel = 0, far = 0;   // the half-rows every unit moved up or down, in all; and the most any one moved
  for (const q of s.placed) {
    if (q.id === plan.id) continue;
    const p = t.placed.find((v) => v.id === q.id);
    const dx = p.x - (q.x + k), dy = p.y - q.y;
    if (dx || dy) moved.push(q.id);
    if (dx) sideways.push(q.id);
    travel += Math.abs(dy); far = Math.max(far, Math.abs(dy));
  }
  // the judge: per unit, a problem that was not there before; a new empty slot; the cap
  // the cap refuses growth past it, not a build that was already wider (a space made smaller later): narrowing one of its
  // units, or widening into a gap inside it, stays possible (Sol 01a2635b)
  const Rt = rules(t);
  if (t.gridW > Rt.capW() && t.gridW > before.span) return { t, moved, sideways, travel, far, code: 'cap' };
  if (t.placed.some((p, i) => t.placed.some((q, j) => j > i && hits(p, q)))) return { t, moved, sideways, travel, far, code: 'fit' };   // never expected: a guard
  const j = clone(t); const Rj = rules(j); Rj.syncTabletopGrid();
  let code = null;
  for (const key of problemKeys(Rj)) if (!before.keys.has(key)) { code = key.split(':')[0]; break; }
  if (!code && openCells(j, Rj).length > before.open) code = 'v';
  return { t, moved, sideways, travel, far, code };
}

/* may the footprint sit there: no other unit in its cells */
const clear = (s, foot, id) => !s.placed.some((p) => p.id !== id && hits(foot, p));

/* Returns { ok: true, plan, kind, code, t, moved, ... } or { ok: false, why }.
   kind: 'free' (it fit beside), 'push' (units were pushed), 'warn' (it fit, with problem `code`).
   why: 'cap' (the mount's width cap), 'room' (no room on either side, and no push left the build sound: `pushWhy` says
   what the best push would have broken), 'gen' (the generator could not draw any of it), 'size' (below 1W). */
export function planWidth(s, rules, id, dw, { show = null, push = true } = {}) {
  const u = s.placed.find((p) => p.id === id);
  if (!u || !dw) return { ok: false, why: 'none' };
  const w = u.w + dw;
  if (w < 1) return { ok: false, why: 'size' };
  const Rs = rules(s);
  const span = Math.max(...s.placed.map((p) => p.x + p.w)) - Math.min(...s.placed.map((p) => p.x));   // the build's own width (a stored gridW may be wider)
  const before = { keys: problemKeys(Rs), open: openCells(s, Rs).length, span };
  const shows = (t) => { if (!show) return true; return show(t); };
  // widening: 'right' keeps x, 'left' starts dw columns earlier; narrowing: 'right' drops the right column(s), 'left' the
  // left ones (x moves right by -dw). Both are u.x and u.x - dw.
  const sides = [['right', u.x], ['left', u.x - dw]];
  const cands = [];
  for (const [side, x] of sides) {
    const plan = { id, x, w, pushed: [], pushDir: 0, side };
    const foot = { x, y: u.y, w, hh: u.hh };
    if (dw > 0 && !clear(s, foot, id)) { cands.push({ side, plan, blocked: 'unit' }); continue; }
    const r = trial(s, rules, plan, before);
    if (r.code === 'cap' || r.code === 'fit') { cands.push({ side, plan, blocked: r.code }); continue; }
    cands.push({ side, plan, ...r });
  }
  const open = cands.filter((c) => !c.blocked);
  // the push on a side another unit blocks: the units in the way move one column on, transitively; sound ones only,
  // fewest units moved first (the settle counts), then the least vertical travel, then right
  const pushOn = (list) => {
    const out = [];
    for (const [side, x] of list) {
      const dir = side === 'right' ? dw : -dw;
      const ids = pushClosure(s, { x, y: u.y, w, hh: u.hh }, id, dir);
      if (!ids.length) continue;
      const plan = { id, x, w, pushed: ids, pushDir: dir, side };
      out.push({ side, plan, ...trial(s, rules, plan, before) });
    }
    return out;
  };
  const soundFirst = (ps) => ps.filter((c) => c.code === null).sort((a, b) => a.moved.length - b.moved.length || a.travel - b.travel || (a.side === 'right' ? -1 : 1));
  // (a) a push that is too big to make on its own (Joey 2026-12-11, "yes to the recommendations, both a and b"): its
  // settle carries a unit more than 2H, or more than 3 units move. It is offered, never made unasked.
  const big = (c) => c.far > BIG.travel || c.moved.length > BIG.units;
  // 1. a valid candidate, right before left
  for (const c of open) if (c.code === null && shows(c.t)) return { ok: true, kind: 'free', code: null, ...pick(c) };
  // 2. room on a side, but a problem: widen (or narrow) anyway, with the warning; (b) where pushing the units on a
  //    blocked side would leave the build sound (and is not too big), the warning offers that instead: `alt`
  for (const c of open) if (shows(c.t)) {
    const alt = dw > 0 ? soundFirst(pushOn(sides.filter(([side]) => cands.find((k) => k.side === side).blocked === 'unit'))).find((p) => !big(p) && shows(p.t)) : null;
    return { ok: true, kind: 'warn', code: c.code, ...pick(c), alt: alt ? { kind: 'push', code: null, ...pick(alt) } : null, others: cands.map(summary) };
  }
  if (open.length) return { ok: false, why: 'gen' };
  // 3. no room on either side: push (widening only)
  if (dw < 0) return { ok: false, why: 'gen' };
  if (cands.every((c) => c.blocked === 'cap')) return { ok: false, why: 'cap' };
  if (!push) return { ok: false, why: 'room', pushWhy: null };
  const pushes = pushOn(sides);
  const sound = soundFirst(pushes).filter((c) => shows(c.t));
  const small = sound.find((c) => !big(c));
  if (small) return { ok: true, kind: 'push', code: null, ...pick(small), others: pushes.map(summary) };
  if (sound.length) return { ok: false, why: 'big', push: { kind: 'push', code: null, ...pick(sound[0]) }, others: pushes.map(summary) };
  const best = pushes.find((c) => c.code && c.code !== 'cap') || pushes[0];
  return { ok: false, why: pushes.every((c) => c.code === 'cap') ? 'cap' : 'room', pushWhy: best ? best.code : null, others: pushes.map(summary) };
}
/* (a)'s limits: half-rows one unit may travel in the settle (2H), and units moved in all */
export const BIG = { travel: 4, units: 3 };
const pick = (c) => ({ plan: c.plan, side: c.side, t: c.t, moved: c.moved, sideways: c.sideways, travel: c.travel, far: c.far });
const summary = (c) => ({ side: c.side, blocked: c.blocked || null, code: c.code ?? null, moved: c.moved ? c.moved.length : null, pushed: c.plan.pushed.length });

/* TALLER OR SHORTER IN THE MIDDLE OF A BUILD (the unit card's Height +/-; Joey 2026-12-11: "does this also include height?",
 * then "yes" to a Height version built the same way). Today's Height path refused every Height + with a unit in the way
 * (1,991 of 3,283 measured clicks) and let Height - leave a problem silently (453 of 2,774). The same rule as Width:
 *
 *   Height +  the unit grows AWAY from the mount (up on a tabletop, down on a wall or under a table); its mount side stays
 *             where it is, so whatever holds it up still does. Room there: applied to a copy, settled, judged like a "+"
 *             spot; valid, it grows; a problem only, it grows anyway with the warning (`warn`). A unit in the way: the units
 *             in the way move away from the mount by the growth, transitively (everything they would then hit moves too);
 *             only a fully valid result is taken. (a) as Width: a push whose settle carries a unit more than 2H, or that
 *             moves more than 3 units, is offered ("Make room anyway"), never made unasked. Past the mount's height cap:
 *             refused, as today.
 *   Height -  the unit shrinks from its far side (its mount side stays); what stood on it settles down after it. Valid, or
 *             else with the warning. Nothing is pushed.
 *
 * There is no (b) here: a unit that has room to grow has nothing in the way to push. */

const hTall = (s) => (Math.max(...s.placed.map((p) => p.y + p.hh)) - Math.min(...s.placed.map((p) => p.y))) / 2;   // the build's own height, in H
/* the grid around the change: a tabletop build that grew above its grid's top gets the rows (every unit moves down with
   them: y counts from the grid's top), and a hanging build that grew below its grid's bottom gets them there */
export function hugRows(s) {
  if (!s.placed.length) return;
  if (s.mount === 'tabletop') {
    const top = Math.min(...s.placed.map((p) => p.y));
    if (top < 0) { const add = Math.ceil(-top / 2); s.gridH += add; for (const p of s.placed) p.y += add * 2; }
  } else s.gridH = Math.max(s.gridH, Math.ceil(Math.max(...s.placed.map((p) => p.y + p.hh)) / 2));
}
/* the units a taller footprint would hit, and every unit those would hit when moved `dir` half-rows, transitively */
export function pushClosureRows(s, foot, id, dir) {
  const set = new Set(), queue = s.placed.filter((p) => p.id !== id && hits(foot, p)).map((p) => p.id);
  while (queue.length) {
    const k = queue.shift(); if (set.has(k)) continue; set.add(k);
    const p = s.placed.find((q) => q.id === k), moved = { ...p, y: p.y + dir };
    for (const q of s.placed) if (q.id !== id && !set.has(q.id) && hits(moved, q)) queue.push(q.id);
  }
  return [...set];
}
/* the change: the pushed units move, the unit takes its new y and height, the grid takes the rows */
export function applyHeight(s, plan) {
  const u = s.placed.find((p) => p.id === plan.id);
  for (const p of s.placed) if (plan.pushed.includes(p.id)) p.y += plan.pushDir;
  u.y = plan.y; u.hh = plan.hh;
  hugRows(s);
  return s;
}
function trialRows(s, rules, plan, before) {
  const t = applyHeight(clone(s), plan);
  settleToward(t, rules(t));
  hugRows(t); hugBuild(t);
  // an unmoved unit sits where it was, shifted with the whole build: the unit's own place gives the shift (its mount
  // side never moves, so it does not settle)
  const me = t.placed.find((p) => p.id === plan.id), kx = me.x - s.placed.find((p) => p.id === plan.id).x, ky = me.y - plan.y;
  const moved = [], sideways = [];
  let travel = 0, far = 0;
  for (const q of s.placed) {
    if (q.id === plan.id) continue;
    const p = t.placed.find((v) => v.id === q.id);
    const dx = p.x - (q.x + kx), dy = p.y - (q.y + ky);
    if (dx || dy) moved.push(q.id);
    if (dx) sideways.push(q.id);
    travel += Math.abs(dy); far = Math.max(far, Math.abs(dy));
  }
  const Rt = rules(t);
  if (hTall(t) > Rt.capH() && hTall(t) > before.tall) return { t, moved, sideways, travel, far, code: 'cap' };
  if (t.placed.some((p, i) => t.placed.some((q, j) => j > i && hits(p, q)))) return { t, moved, sideways, travel, far, code: 'fit' };
  const j = clone(t); const Rj = rules(j); Rj.syncTabletopGrid();
  let code = null;
  for (const key of problemKeys(Rj)) if (!before.keys.has(key)) { code = key.split(':')[0]; break; }
  if (!code && openCells(j, Rj).length > before.open) code = 'v';
  return { t, moved, sideways, travel, far, code };
}
/* Returns { ok: true, plan, kind, code, t, moved, ... } or { ok: false, why } as planWidth does; `hh` is the new height in
   half-rows (the fill's height list decides it, so a step may be more than one half-row). why: 'cap', 'room' (`pushWhy`),
   'big' (with `push`), 'gen'. */
export function planHeight(s, rules, id, hh, { show = null } = {}) {
  const u = s.placed.find((p) => p.id === id);
  if (!u || !hh || hh === u.hh) return { ok: false, why: 'none' };
  const d = hh - u.hh, table = s.mount === 'tabletop';
  const Rs = rules(s);
  const before = { keys: problemKeys(Rs), open: openCells(s, Rs).length, tall: hTall(s) };
  const shows = (t) => !show || show(t);
  const y = table ? u.y + u.hh - hh : u.y;   // the mount side stays: a tabletop unit's bottom, a hanging unit's top
  const plan = { id, y, hh, pushed: [], pushDir: 0, side: table ? 'up' : 'down' };
  const foot = { x: u.x, y, w: u.w, hh };
  const big = (c) => c.far > BIG.travel || c.moved.length > BIG.units;
  if (d < 0 || clear(s, foot, id)) {
    const r = trialRows(s, rules, plan, before);
    if (r.code === 'cap') return { ok: false, why: 'cap' };
    if (r.code === 'fit' || !shows(r.t)) return { ok: false, why: 'gen' };
    return { ok: true, kind: r.code ? 'warn' : 'free', code: r.code, ...pick({ ...r, plan, side: plan.side }) };
  }
  // a unit in the way: push it (and what it would hit) away from the mount by the growth
  const dir = table ? -d : d;
  const ids = pushClosureRows(s, foot, id, dir);
  const p = { ...plan, pushed: ids, pushDir: dir };
  const r = trialRows(s, rules, p, before);
  if (r.code === 'cap') return { ok: false, why: 'cap' };
  if (r.code || !shows(r.t)) return { ok: false, why: r.code === 'fit' || !r.code ? 'gen' : 'room', pushWhy: r.code === 'fit' ? null : r.code };
  const c = { ...r, plan: p, side: plan.side };
  if (big(c)) return { ok: false, why: 'big', push: { kind: 'push', code: null, ...pick(c) } };
  return { ok: true, kind: 'push', code: null, ...pick(c) };
}
