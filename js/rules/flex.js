/* WHERE A BUILD MAY FLEX UNDER LOAD (Joey 2026-12-03, after Allan - W6BAZ on Discord, 2026-11-17: two 1W drawers on the top
 * row of a tabletop build, above a 2W drawer, "results in a sagging situation such that the 1H drawers cause drag on the 2W
 * drawers below them", which the planner called valid). Joey's rule: more walls, more support. A tabletop build wants the
 * narrow units (more walls) at the bottom and the wide ones on top; a hanging build (wall, under-table) the reverse, narrow at
 * the top, wide lower down.
 *
 * A case's own walls are its two ends. A unit on its LOADED side - resting on it (tabletop) or hanging from it (wall,
 * under-table) - brings its walls down (or up) onto it; one that lands between the case's ends presses on the middle of its
 * span. That is the flex: the span bows, and the drawer in that case drags. It is a CAUTION, never a refusal (Joey: "we
 * don't stop the user from building it since it does work"), and it replaces the planner's older bow rule (layout.js
 * bowRisks), which flagged only a narrow case wholly inside the span and called a fully covered span safe - Allan's two 1W
 * cover the 2W completely, and their shared wall still lands on its middle.
 *
 * Hand-written; reads the record only. Returns one entry per flexing case:
 *   { id, side: 'top' | 'bottom', at: [x, ...] (the interior wall positions, in columns from the grid's left), by: [id, ...] }
 * `side` is the edge that takes the load: the top on a tabletop build, the bottom on a hanging one. */
export function flexRisks(build) {
  const placed = build && Array.isArray(build.placed) ? build.placed : [];
  const hanging = build && build.mount !== 'tabletop';
  const out = [];
  for (const p of placed) {
    if (p.w < 2) continue;   // a 1W case has no span between its walls
    const at = new Set(), by = [];
    for (const u of placed) {
      if (u === p) continue;
      const touches = hanging ? u.y === p.y + p.hh : u.y + u.hh === p.y;
      if (!touches || u.x >= p.x + p.w || u.x + u.w <= p.x) continue;
      let hit = false;
      for (const wx of [u.x, u.x + u.w]) if (wx > p.x && wx < p.x + p.w) { at.add(wx); hit = true; }
      if (hit) by.push(u.id);
    }
    if (at.size) out.push({ id: p.id, side: hanging ? 'bottom' : 'top', at: [...at].sort((a, b) => a - b), by });
  }
  return out;
}

/* the caution's words, by mount: what happens, that it works, and what stiffens it */
export function flexAdvice(build) {
  return build && build.mount !== 'tabletop'
    ? 'A narrower case hangs from the middle of a wider one, between its end walls. It works as built, but heavy contents can bow the wider case and make its drawer drag. To stiffen it: put the narrower units (more walls) at the top and the wider ones lower down, or match widths.'
    : 'A narrower case rests on the middle of a wider one, between its end walls. It works as built, but heavy contents can bow the wider case and make its drawer drag. To stiffen it: put the narrower units (more walls) at the bottom and the wider ones on top, or match widths.';
}
