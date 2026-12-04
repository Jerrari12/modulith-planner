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
 * HOW MUCH (Joey, the same day: "this is not always a big issue ... at most a slight caution ... say you have a 2w on top,
 * then 2 1w below it and a 2w below those, it kind of unites them again. now where it's a huge issue is when its a 3 or 4
 * wide"):
 *   - TIED: the two units either side of a pressing wall are joined again by one unit beyond them that spans the wall (on
 *     their far side from the case). The load is shared, so a tied wall on a 2W is no caution at all - the 2W-5H wall shelf
 *     kits (a 2W shelf, two 1W below it, a 2W drawer below those) are this.
 *   - 'slight': a 2W with an untied wall (Allan's build), or a 3W/4W whose walls are all tied.
 *   - 'likely': a 3W with an untied wall inside its span - the long span bows.
 *   - 'severe': a 4W with an untied wall inside its span (Joey 2026-12-04, the colour ramp: "under a 4w would be red").
 *   The worst case - a case under (or on) the middle of a wide one touching neither of its end walls - is not a caution:
 *   the planner's sag rule already refuses it (layout.js sagRisks, a hard issue, and placement says why).
 *
 * Hand-written; reads the record only. Returns one entry per flexing case:
 *   { id, side: 'top' | 'bottom', level: 'slight' | 'likely' | 'severe', at: [x, ...] (the pressing walls, in columns from the grid's
 *     left; tied ones are left out where they make no caution), by: [id, ...] }
 * `side` is the edge that takes the load: the top on a tabletop build, the bottom on a hanging one. */
export function flexRisks(build) {
  const placed = build && Array.isArray(build.placed) ? build.placed : [];
  const hanging = build && build.mount !== 'tabletop';
  const touches = (u, p) => (hanging ? u.y === p.y + p.hh : u.y + u.hh === p.y);   // u is on p's loaded side
  const overlaps = (u, p) => u.x < p.x + p.w && p.x < u.x + u.w;
  // the far edge of a loading unit (away from the case), and whether a unit sits against it there
  const beyond = (t, u) => (hanging ? t.y === u.y + u.hh : t.y + t.hh === u.y) && overlaps(t, u);
  const out = [];
  for (const p of placed) {
    if (p.w < 2) continue;   // a 1W case has no span between its walls
    // a unit with BOTH its walls inside the span is the sag rule's (layout.js sagRisks, a hard issue), not a caution here:
    // reported twice it read as two problems (Terra 01a23f4c)
    const inside = (u) => u.x > p.x && u.x + u.w < p.x + p.w;
    const loaders = placed.filter((u) => u !== p && touches(u, p) && overlaps(u, p) && !inside(u));
    const walls = new Map();   // wall x -> { left, right } loaders meeting there
    for (const u of loaders) for (const [wx, sideKey] of [[u.x, 'right'], [u.x + u.w, 'left']]) {
      if (wx <= p.x || wx >= p.x + p.w) continue;
      const w = walls.get(wx) || { left: null, right: null }; w[sideKey] = u; walls.set(wx, w);
    }
    if (!walls.size) continue;
    const untied = [], tied = [];
    for (const [wx, { left, right }] of walls) {
      const tie = left && right && placed.some((t) => t !== left && t !== right && t.x < wx && wx < t.x + t.w && beyond(t, left) && beyond(t, right));
      (tie ? tied : untied).push(wx);
    }
    const wide = p.w >= 3;
    if (!untied.length && !wide) continue;   // a 2W whose pressing wall is tied: shared, no caution
    const level = !untied.length || !wide ? 'slight' : p.w >= 4 ? 'severe' : 'likely';
    const at = (untied.length ? untied : tied).sort((a, b) => a - b);
    out.push({ id: p.id, side: hanging ? 'bottom' : 'top', level, at, by: loaders.filter((u) => at.includes(u.x) || at.includes(u.x + u.w)).map((u) => u.id) });
  }
  return out;
}

/* the caution's words, by level and mount: what happens, that it works, and what stiffens it */
export function flexAdvice(build, level = 'slight') {
  const hang = build && build.mount !== 'tabletop';
  const what = hang ? 'A narrower case hangs from the middle of a wider one, between its end walls.' : 'A narrower case rests on the middle of a wider one, between its end walls.';
  const how = level === 'severe'
    ? 'On a 4W span, the load will bow it under weight and make its drawer drag.'
    : level === 'likely'
      ? 'On a span this wide, heavy contents are likely to bow it and make its drawer drag.'
      : 'It works as built; only heavy contents may bow it a little and make its drawer drag.';
  const fix = hang
    ? 'To stiffen it: put the narrower units (more walls) at the top and the wider ones lower down, match widths, or join the narrower ones again with a wider unit below them.'
    : 'To stiffen it: put the narrower units (more walls) at the bottom and the wider ones on top, match widths, or join the narrower ones again with a wider unit above them.';
  return `${what} ${how} ${fix}`;
}
