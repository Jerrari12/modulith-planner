/* REPLACING UNITS BY PLACING ONE (Joey 2026-12-03: "what if i want to replace multiple small drawers with a large cabinet or
 * shelf? both in 3d and 2d"). While a size is armed, a footprint over units the new one would replace is offered as a
 * REPLACE spot (kind 'swap'), beside the "+" spots over free cells. This file finds the candidates by geometry alone; Build
 * keeps the ones that pass the placement's own trial (structure and the generator) and draws them on both views.
 *
 * A footprint is a candidate when, inside the grid:
 *   - it covers at least one unit, and every unit it touches lies wholly inside it (never half a unit);
 *   - units fill at least three quarters of it - the rest may be empty cells, which the new unit takes too (a block of
 *     four with one missing); a footprint half over free space is the "+" spots' business (at a half, a second replace
 *     spot sat half over the headroom, its marker crowding the "+" above the build: the first proof shots, 2026-12-03);
 *   - it is not a unit of the same type and size replaced by itself (nothing would change).
 * Returns [{ x, y, covers: [id, ...] }], top rows first, then left to right. The record is read only. */
export function replaceCandidates(build, w, hh, fill) {
  const placed = build && Array.isArray(build.placed) ? build.placed : [];
  if (!placed.length || !(w > 0) || !(hh > 0)) return [];
  const rows = build.gridH * 2, out = [];
  for (let y = 0; y + hh <= rows; y++) for (let x = 0; x + w <= build.gridW; x++) {
    const touch = placed.filter((p) => p.x < x + w && x < p.x + p.w && p.y < y + hh && y < p.y + p.hh);
    if (!touch.length) continue;
    if (touch.some((p) => p.x < x || p.x + p.w > x + w || p.y < y || p.y + p.hh > y + hh)) continue;
    const area = touch.reduce((a, p) => a + p.w * p.hh, 0);
    if (area * 4 < w * hh * 3) continue;
    if (touch.length === 1 && touch[0].fill === fill && touch[0].w === w && touch[0].hh === hh) continue;
    out.push({ x, y, covers: touch.map((p) => p.id) });
  }
  return out;
}
