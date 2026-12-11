/* THE FLEX CAUTION'S FIX: THE WIDE CASE GOES PAST THE NARROW ONES (Joey 2026-12-11, an under-table build: a 4W drawer hanging
 * from the table with two 2W-0.5H drawers hanging under it, the 4W marked "will bow under load". "Maybe we can have an auto
 * fix for this? reposition the narrower drawers above and wider below").
 *
 * flex.js says the rule: a hanging build (wall, under-table) wants the narrow units at the top and the wide ones lower
 * down; a tabletop build the reverse. The fix moves the flexing wide case PAST the units on its loaded side - below the
 * units hanging from it (hanging), or on top of the units resting on it (tabletop) - and the settle does the rest: the
 * narrow units close up toward the mount into the place the wide one left, and the wide one follows them.
 *
 * Units further from the mount, in the place past them, move on by the case's height (and what they would hit, in turn):
 * the case goes in between, a swap with the units it carried, nothing else reordered. It is offered only when the result
 * is clean: inside the mount's height cap, no structural problem that was not there before, no new empty slot, and the
 * case no longer flexes (nor the build as a whole as much). Otherwise there is no button, and the caution's words say
 * what helps.
 *
 * planFlexFix reads the record and returns the plan or null; applyFlexFix makes the plan's change (Build calls it inside
 * its edit, which settles exactly as the trial here does). `rules(s)` is layoutRules over s with the catalog. */
import { settleToward } from './settle.js';
import { openCells } from './stand.js';
import { flexRisks } from './flex.js';

const clone = (v) => JSON.parse(JSON.stringify(v));
const cols = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w;
const hits = (a, b) => cols(a, b) && a.y < b.y + b.hh && b.y < a.y + a.hh;
const keys = (Rs) => {
  const set = new Set();
  for (const u of Rs.unsupportedUnits()) set.add('u:' + u.id);
  for (const id of Rs.sagRisks()) set.add('s:' + id);
  for (const id of Rs.wallTopHalfHeight()) set.add('w:' + id);
  return set;
};
const LEVEL = { slight: 1, likely: 2, severe: 3 };
const weight = (risks) => risks.reduce((a, f) => a + (LEVEL[f.level] || 0) * 10 + 1, 0);

/* the units on a case's loaded side: hanging from it (hanging builds) or resting on it (tabletop) */
export function loadersOf(s, p) {
  const hanging = s.mount !== 'tabletop';
  return s.placed.filter((u) => u.id !== p.id && cols(u, p) && (hanging ? u.y === p.y + p.hh : u.y + u.hh === p.y));
}

/* the change: the case goes to `y`; a tabletop lifted past the top of its grid gains the rows (everything moves down by
   `lift` half-rows so the build still stands on the table); a hanging build gains the rows below */
function moveIt(s, plan) {
  const p = s.placed.find((u) => u.id === plan.id);
  p.y = plan.y;
  for (const u of s.placed) if ((plan.pushed || []).includes(u.id)) u.y += plan.away;
  if (plan.lift) { for (const u of s.placed) u.y += plan.lift; s.gridH += Math.ceil(plan.lift / 2); }
  s.gridH = Math.max(s.gridH, Math.ceil(Math.max(...s.placed.map((u) => u.y + u.hh)) / 2));
  return s;
}
export function applyFlexFix(s, plan, Rs) {
  const gh0 = s.gridH;
  moveIt(s, plan);
  // the settle here, so the rows a hanging build borrowed below for the move are given back (Sol 01a26394: the cap is the
  // settled build's, not the move's); Build's edit settles again after this, which then moves nothing
  settleToward(s, Rs);
  if (s.mount !== 'tabletop') s.gridH = Math.max(gh0, Math.ceil(Math.max(...s.placed.map((u) => u.y + u.hh)) / 2));
  return s;
}
/* the height the settled build uses, in H: a hanging build from its mount down, a tabletop from the table up */
const usedH = (t) => Math.ceil((t.mount === 'tabletop' ? t.gridH * 2 - Math.min(...t.placed.map((u) => u.y)) : Math.max(...t.placed.map((u) => u.y + u.hh))) / 2);

/* Returns { ok: true, id, y, lift, past: [ids], moved: [ids], t } (`t`: the settled result the judge passed), or
   { ok: false, why }: 'gone' (no such unit), 'none' (nothing on its loaded side), 'taken' (the push still left two units
   overlapping: a unit beside the ones it carried reaches into the place past them),
   'height' (past the mount's height), 'problem' (a new structural problem), 'slot' (a new empty slot), 'flexes' (it
   still flexes), 'worse' (the build as a whole flexes no less). */
export function planFlexFix(s, rules, id) {
  const p = s.placed.find((u) => u.id === id);
  if (!p) return { ok: false, why: 'gone' };
  const hanging = s.mount !== 'tabletop';
  const past = loadersOf(s, p);
  if (!past.length) return { ok: false, why: 'none' };
  const y = hanging ? Math.max(...past.map((u) => u.y + u.hh)) : Math.min(...past.map((u) => u.y)) - p.hh;
  // what already sits in the place past them (more units further from the mount) moves on by the case's height, and what
  // that would hit, transitively: the case goes in BETWEEN, a swap with the units it carried, nothing else reordered
  const away = hanging ? p.hh : -p.hh;
  const foot = { x: p.x, y, w: p.w, hh: p.hh };
  const pushed = new Set(), queue = s.placed.filter((u) => u.id !== id && hits(foot, u)).map((u) => u.id);
  while (queue.length) {
    const k = queue.shift(); if (pushed.has(k)) continue; pushed.add(k);
    const u = s.placed.find((v) => v.id === k), m = { ...u, y: u.y + away };
    for (const v of s.placed) if (v.id !== id && !pushed.has(v.id) && hits(m, v)) queue.push(v.id);
  }
  const shift = [...pushed].map((k) => s.placed.find((u) => u.id === k));
  const top = Math.min(y, ...shift.map((u) => u.y + away));
  const lift = top < 0 ? -top : 0;
  const plan = { id, y, lift, pushed: [...pushed], away };
  // the overlap guard runs on the change before the settle (a settle over overlapping units means nothing)
  const t0 = moveIt(clone(s), plan);
  if (t0.placed.some((u, i) => t0.placed.some((v, j) => j > i && hits(u, v)))) return { ok: false, why: 'taken' };   // a guard: the push clears it
  const t = clone(s); applyFlexFix(t, plan, rules(t));
  if (usedH(t) > rules(t).capH() && usedH(t) > usedH(s)) return { ok: false, why: 'height' };   // the settled build's height
  // the judge, after the settle, as the edit will land it
  const R0 = rules(s), k0 = keys(R0);
  const j = clone(t), Rj = rules(j); Rj.syncTabletopGrid();
  if ([...keys(Rj)].some((k) => !k0.has(k))) return { ok: false, why: 'problem' };
  if (openCells(j, Rj).length > openCells(s, R0).length) return { ok: false, why: 'slot' };
  const after = flexRisks(t);
  if (after.some((f) => f.id === id)) return { ok: false, why: 'flexes' };
  if (weight(after) >= weight(flexRisks(s))) return { ok: false, why: 'worse' };   // the build as a whole is no better
  const moved = s.placed.filter((u) => { const v = t.placed.find((w) => w.id === u.id); return v.y - lift !== u.y; }).map((u) => u.id);
  return { ok: true, id, y, lift, pushed: plan.pushed, away, past: past.map((u) => u.id), moved, t };
}
