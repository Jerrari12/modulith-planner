/* THE FILAMENT FLOW'S GEOMETRY (Joey, 2026-12-07): the Parts tab's 3D flow plan (layoutFloor), from js/rules/filament-flow.js's
 * figures, with no DOM in it so it can be tested. Each filament leaves its spool as a 1.75 mm strand and widens, in one gentle
 * curve, to the grams it carries; at its node it splits into one branch per part, each as wide as that part's grams.
 *
 * WIDTH IS GRAMS, and where it cannot be (a 2 g QuickLock beside a 400 g case) the branch is drawn at a minimum width and
 * marked as such (`floored`), never silently widened (Astra 01a251fe: "disclose the floor").
 *
 * The flat Top-down view this module also laid out (layoutTopDown) went on 2026-12-09 (Joey: "i don't think we need the top
 * down view anymore on desktop, it's not very different from this don't you think?"); the phone keeps its Flow list
 * (flow-list.js).
 */

const smooth = (u) => u * u * (3 - 2 * u);
const sum = (a) => a.reduce((n, v) => n + v, 0);

/* a band from A to B along one gentle curve with level ends (a cubic with horizontal tangents), its width easing from w0 to
   w1 along the way. Cross-sections are vertical, so the edges never pinch where the curve bends (the sketches' lesson).
   Returns the outline as points, top edge then bottom edge reversed. */
export function ribbon(A, B, w0, w1, n = 28) {
  const dx = B[0] - A[0];
  const c1 = [A[0] + dx * 0.5, A[1]], c2 = [B[0] - dx * 0.5, B[1]];
  const top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    const x = s * s * s * A[0] + 3 * s * s * t * c1[0] + 3 * s * t * t * c2[0] + t * t * t * B[0];
    const y = s * s * s * A[1] + 3 * s * s * t * c1[1] + 3 * s * t * t * c2[1] + t * t * t * B[1];
    const w = w0 + (w1 - w0) * Math.pow(smooth(t), 1.6);
    top.push([x, y - w / 2]); bot.push([x, y + w / 2]);
  }
  return top.concat(bot.reverse());
}

/* spread widths side by side, centred on c (the branches leaving a node) */
export function spread(c, widths) {
  let y = c - sum(widths) / 2;
  return widths.map((w) => { const m = y + w / 2; y += w; return m; });
}

/* ---------------- FLOOR: the 3D flow's plan, in millimetres ----------------
   Joey (2026-12-07), of the first 3D try, which stood the column layout up as it was: "those are way too small, looks quite
   a bit different than this" (his isometric mockup). The column's fixed 38 px rows and long bands spread a 185 mm part over
   a four-metre floor. Here every distance is real: each part's row is as deep as the part (turned so its long side runs
   along the flow) plus a gap; the bands are short; the spools are true size (200 mm across, stacked four high), so a spool
   reads beside a case as it does on a desk. Width is still grams or a marked floor, every group still labelled.
   sizes[i]: the part's footprint as it will stand, { w: along the flow (x), d: across it (z) } in mm. */
// the spools close to their parts (Joey: "the filament also looks very far away from the parts, could be closer")
export const FLOOR = { MIN_SLOT: 54, LANE_GAP: 70, PASS_MARGIN: 14, GAP: 36, GROUP_GAP: 110, NODE_DX: 260, JOIN_DX: 470, SPOOL_X: 680, SPOOL_D: 200, TOWER_GAP: 26, BLOCK_GAP: 110, PER_TOWER: 4, MIN_W: 4, STRAND: 3, MAX_TRUNK: 300,
  BUS_MIN: 20, BUS_R: -40, BAY_GAP: 150, BAY_PAD: 40, BAY_HEAD: 120, ELBOW_R: 90, ROW_MAX: 1300, COL_GAP: 80, ROW_GAP: 150, STUB: 36, BLOCK_X: 380, JOIN_PAD: 70 };
/* A BIG GROUP (the stress test, 2026-12-07: at 114 parts ~95 branches fanned from one node over ten metres, and Joey: "yikes").
   A group of more than BUS_MIN parts (the stock kit's 18, colours off, keep their fan) takes a BUS: its trunk comes to the group's top corner, turns, and runs straight down
   beside its parts, as wide as the grams still to deliver, each part's branch a short level band off its edge (the phone's
   Flow list, laid on the floor). Its parts stand in SECTION BAYS (Drawers, Cases & Extenders, ...; Sol 01a25323), one bay per
   BOM section in the order the list has them, a gap between bays; the widths stay on the plan's one scale.
   ROWS (Joey: "what if we just increase the rows, like make it 3 or 4 rows of the black parts"): a bay's parts stand in rows
   across the floor, as many as fit in ROW_MAX; the bus sends one band along each row (as wide as the row's grams), and each
   part takes a short drop off its far edge, so the row band narrows part by part. The trunk reaches the bus through a
   rounded ELBOW, a pipe turning down (Joey: the square corner made "that weird swoosh ... feels a little glitched"). */
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/* a quarter ring: a band turning from running +x to running +z about (cx, cz), radii r0 (inner) to r1 (outer) */
const arcBand = (cx, cz, r0, r1, n = 18) => {
  const o = [], i = [], a0 = Math.max(0, r0);
  for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 + (k / n) * (Math.PI / 2); o.push([cx + r1 * Math.cos(a), cz + r1 * Math.sin(a)]); i.push([cx + a0 * Math.cos(a), cz + a0 * Math.sin(a)]); }
  return o.concat(i.reverse());
};
/* a band under the floor, drawn at the floor and dashed along `axis`: about every 24 mm, the length divided evenly so the
   last dash ends exactly at the band's end (a dashed drop reaches its part) */
const dashRect = (x0, z0, x1, z1, axis) => {
  const [a0, a1] = axis === 'x' ? [x0, x1] : [z0, z1], n = Math.max(1, Math.round((a1 - a0) / 24)), step = (a1 - a0) / n, out = [];
  for (let k = 0; k < n; k++) { const a = a0 + k * step + step / 2, b = a0 + (k + 1) * step; out.push(axis === 'x' ? rect(a, z0, b, z1) : rect(x0, a, x1, b)); }
  return out;
};
/* a quarter ring turning from running +x to running -z (up), about (cx, cz), radii r0 (inner) to r1 (outer) */
const arcUp = (cx, cz, r0, r1, n = 18) => {
  const o = [], i = [], a0 = Math.max(0, r0);
  for (let k = 0; k <= n; k++) { const a = Math.PI / 2 - (k / n) * (Math.PI / 2); o.push([cx + r1 * Math.cos(a), cz + r1 * Math.sin(a)]); i.push([cx + a0 * Math.cos(a), cz + a0 * Math.sin(a)]); }
  return o.concat(i.reverse());
};
/* an outline (one edge, then the other reversed) cut into every other slice: a floored curve, dashed */
const slices = (pts) => { const n = pts.length / 2 - 1, a = pts.slice(0, n + 1), b = pts.slice(n + 1).reverse(), out = []; for (let k = 0; k < n; k += 2) out.push([a[k], a[k + 1], b[k + 1], b[k]]); return out; };
/* A LONG STRAND IS ROUTED, NOT SLANTED (Joey, 2026-12-08: "fix the filament feeding two big groups"). A spool block stands
   level with what it mostly feeds - a big group's own block at that group's side - so its strand to another group further
   down (or up) the floor was one S with level ends over metres: a near-vertical slant, drawn black on a dark floor across the
   corridor. When the drop is long against the run, the strand instead leaves the spool level, turns down a rounded corner,
   runs straight in its own lane of the corridor between the spools and the joins, and turns level into its join.
   `riser` returns the strand's outline (one edge, the other reversed) and its lane's x, or null when the corridor has no lane
   left for it (lane k would come closer than a corner to the spool): that strand keeps its S rather than share a lane (Terra
   01a25771). Every join stands at the same x, so the corridor is one and its lanes are counted across the whole plan. */
export const RISE = { R: 40, X: 90, STEP: 12, STEEP: 2 };   // corner radius; first lane, in from the join; lane pitch; drop:run that routes
export function riser(A, B, k, w = 5, n = 12) {
  const { R, X, STEP } = RISE, s = B[1] > A[1] ? 1 : -1;
  const xr = Math.min(B[0] - R, B[0] - X - k * STEP);
  if (xr < A[0] + R) return null;
  const c = [[A[0], A[1]]];
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI / 2; c.push([xr - R + R * Math.sin(t), A[1] + s * R * (1 - Math.cos(t))]); }
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI / 2; c.push([xr + R - R * Math.cos(t), B[1] - s * R + s * R * Math.sin(t)]); }
  c.push([B[0], B[1]]);
  for (let i = c.length - 1; i > 0; i--) if (Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]) < 1e-6) c.splice(i, 1);   // a corner flush with an end: no zero-length step to pinch the outline
  // each centre-line point offset by half the width along its normal (the tangent averaged over its two neighbours)
  const left = [], right = [];
  c.forEach((p, i) => {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    const nx = -dz / L, nz = dx / L;
    left.push([p[0] + nx * w / 2, p[1] + nz * w / 2]); right.push([p[0] - nx * w / 2, p[1] - nz * w / 2]);
  });
  return { pts: left.concat(right.reverse()), x: xr };
}
export const busOf = (g) => g.ids.length > 0 && g.parts.length > FLOOR.BUS_MIN;
/* A BIG GROUP'S SPOOLS STAND AT ITS SIDE, CENTRED ON IT (Joey: "two columns of spools as well if there becomes too many";
   "centered behind all of the black parts, i guess on the left side then? basically the same as we currently center the
   other colors behind their colored parts"). The one filament of the heaviest single-filament big group stands as a block
   two towers wide just left of the bus, level with the middle of its rows. Its band comes in from the side and JOINS the
   bus there: the part of it for the rows above turns up, the rest turns down, each a quarter turn, and each half of the bus
   narrows away from the join as its rows take their grams. A gap is opened between two rows for the join. */
/* how many spools stand for a filament: at least one, also where only optional parts wear it and the list counts none */
const standing = (fl) => Math.max(1, fl.spools, fl.recommended);
const towerGrid = (n) => { const count = Math.ceil(n / FLOOR.PER_TOWER), cols = Math.min(2, count); return { count, cols, lines: Math.ceil(count / Math.max(1, cols)) }; };
export function layoutFloor(flow, sizes, { lanes = 2 } = {}) {
  const F = FLOOR;
  /* each part's slot: its depth (at least MIN_SLOT, so a small part's pill has room beside it) plus the gap. The scale depends
     only on the slots (a branch within 0.8 of its own, a trunk within 0.75 of its group's and MAX_TRUNK), never on where the
     slots go, so it is fixed before the parts are placed */
  const slotOf = new Map(flow.parts.map((p, pi) => { const s = sizes[pi] || { w: 60, d: 60 }; return [pi, { w: s.w, d: s.d, slot: Math.max(s.d, F.MIN_SLOT) + F.GAP }]; }));
  let scale = Infinity;
  flow.groups.forEach((g) => { if (g.grams > 0) scale = Math.min(scale, F.MAX_TRUNK / g.grams, (0.75 * sum(g.parts.map((pi) => slotOf.get(pi).slot))) / g.grams); });
  flow.parts.forEach((p, pi) => { if (p.grams > 0) scale = Math.min(scale, (0.8 * slotOf.get(pi).slot) / p.grams); });
  if (!isFinite(scale)) scale = 0;
  /* TWO LANES (design review #3: one long file left the pane's corners empty and every part small). Every second part of a
     group stands in a second lane beyond the first; its branch reaches it through a gap left in the first lane exactly as
     wide as the branch plus a margin, so no branch runs under a part. One lane where a group has a single part */
  const parts = [], groupZ = [], groupTop = [], orders = [], bays = [], rows = [];
  const headOf = new Map();   // filament id -> the big group its spools stand beside (the heaviest single-filament one)
  flow.groups.forEach((g, gi) => { if (busOf(g) && !g.multi && g.ids.length === 1) { const o = headOf.get(g.ids[0]); if (o == null || flow.groups[o].grams < g.grams) headOf.set(g.ids[0], gi); } });
  const heads = new Map();    // gi -> { id, grid, depth, zE (the join's centre), r0 and split (row indexes: rows before split are above it) }
  let z = 0;
  flow.groups.forEach((g, gi) => {
    if (gi) z += F.GROUP_GAP;
    const bus = busOf(g), secs = [];
    if (bus) for (const pi of g.parts) { const sc = flow.parts[pi].section || ''; if (!secs.includes(sc)) secs.push(sc); }
    const bayed = secs.length > 0;   // a big group of one section is one bay (Sol 01a25338): its label, frame and tag gating
    const order = bayed ? secs.flatMap((sc) => g.parts.filter((pi) => (flow.parts[pi].section || '') === sc)) : g.parts;
    orders.push(order);
    const top = z, W = bus ? Math.max(F.MIN_W, g.grams * scale) : 0;
    if (bus) {   // A BIG GROUP: its parts in rows, in section bays (see busOf), fed from its side or round an elbow
      const fl0 = g.ids.length === 1 && headOf.get(g.ids[0]) === gi ? flow.filaments.find((x) => x.id === g.ids[0]) : null;
      const r0 = rows.length, b0 = bays.length, p0 = parts.length;
      z = fl0 ? top + F.GAP : top + W + F.ELBOW_R + F.GAP;
      let bay = null, row = null;
      const closeRow = () => {
        if (!row) return;
        const wr = Math.max(F.MIN_W, sum(row.parts.map((pi) => flow.parts[pi].grams)) * scale), ptop = row.z + wr + F.STUB;
        for (const it of row.items) parts.push({ part: it.pi, group: gi, lane: 0, row: rows.length, x: it.x, z: ptop, cz: ptop + it.d / 2, slot: row.d, w: it.w, d: it.d });   // each part against the row's band side, so its drop meets it whatever its depth (Sol 01a25368)
        rows.push({ group: gi, z: row.z, w: wr, parts: row.parts, top: ptop, d: row.d, bay: bays.length - 1 });
        z = ptop + row.d + F.ROW_GAP; row = null;
      };
      for (const pi of order) {
        const s = slotOf.get(pi), sc = flow.parts[pi].section || '';
        if (!bay || bay.section !== sc) {
          closeRow();
          if (bay) { bay.z1 = z - F.ROW_GAP; z = bay.z1 + F.BAY_GAP; }
          bay = { group: gi, section: sc, parts: [], z0: z, rows: 0 }; bays.push(bay);
          z = bay.z0 + F.BAY_HEAD;   // a strip at the bay's top for its label, clear of parts and bands
        }
        bay.parts.push(pi);
        if (row && row.x + s.w > F.ROW_MAX) closeRow();
        if (!row) { row = { z, x: 0, d: 0, parts: [], items: [] }; bay.rows++; }
        row.items.push({ pi, x: row.x, w: s.w, d: s.d }); row.parts.push(pi);
        row.x += s.w + F.COL_GAP; row.d = Math.max(row.d, s.d, F.MIN_SLOT);
      }
      closeRow();
      if (bay) bay.z1 = z - F.ROW_GAP;
      if (fl0) {
        /* the join: in the row gap nearest the middle of the group's rows, widened to hold the two quarter turns; everything
           after it moves down by the widening */
        const mine = rows.slice(r0), mid = (mine[0].z + mine[mine.length - 1].top + mine[mine.length - 1].d) / 2;
        // between two bays where it can (the join then sits on open floor, not stretching a bay), else between two rows
        const gapMid = (k) => (mine[k - 1].top + mine[k - 1].d + mine[k].z) / 2;
        const cands = mine.map((_, k) => k).filter((k) => k > 0 && mine[k].bay !== mine[k - 1].bay);
        const pool = cands.length ? cands : mine.map((_, k) => k).filter((k) => k > 0);
        const split = pool.length ? pool.reduce((m, k) => (Math.abs(gapMid(k) - mid) < Math.abs(gapMid(m) - mid) ? k : m)) : 0;
        /* the join's span: the two turns side by side, each at least the floor (Terra 01a25389: two floored turns sized from W
           alone overlapped) */
        const gSide = (list) => sum(list.flatMap((rw) => rw.parts).map((pi) => flow.parts[pi].grams)) * scale;
        const Wj = Math.max(W, (split > 0 ? Math.max(F.MIN_W, gSide(mine.slice(0, split))) : 0) + Math.max(F.MIN_W, gSide(mine.slice(split))));
        const JG = Wj + 2 * F.ELBOW_R + 2 * F.JOIN_PAD;
        const gap0 = split ? mine[split - 1].top + mine[split - 1].d : top, gap1 = mine[split].z;
        for (let k = split; k < mine.length; k++) { mine[k].z += JG; mine[k].top += JG; }
        for (let q = p0; q < parts.length; q++) if (parts[q].row >= r0 + split) { parts[q].z += JG; parts[q].cz += JG; }
        // bays after the join move down whole; a bay the join falls inside (no bay boundary to use) grows by the widening
        const sb = mine[split].bay, atEdge = split > 0 && mine[split - 1].bay !== sb;
        for (let q = b0; q < bays.length; q++) { if (q > sb || (q === sb && atEdge)) { bays[q].z0 += JG; bays[q].z1 += JG; } else if (q === sb) bays[q].z1 += JG; }
        z += JG;
        const grid = towerGrid(standing(fl0)), depth = grid.lines * F.SPOOL_D + (grid.lines - 1) * F.TOWER_GAP;
        heads.set(gi, { id: fl0.id, grid, depth, zE: (gap0 + gap1 + JG) / 2, r0, split: r0 + split, Wj });
      }
      groupZ.push(fl0 ? heads.get(gi).zE : top + W / 2); groupTop.push(top);   // its spools sit level with where its trunk arrives
      return;
    }
    const zs = [], two = lanes > 1 && g.parts.length > 1;
    const laneB = two ? Math.max(...g.parts.filter((_, k) => k % 2 === 0).map((pi) => slotOf.get(pi).w)) + F.LANE_GAP : 0;
    let zA = z, zB = z;
    g.parts.forEach((pi, k) => {
      const s = slotOf.get(pi);
      if (!two || k % 2 === 0) {
        parts.push({ part: pi, group: gi, lane: 0, x: 0, z: zA, cz: zA + s.slot / 2, slot: s.slot, w: s.w, d: s.d });
        zs.push(zA + s.slot / 2); zA += s.slot;
      } else {
        const pass = Math.max(F.MIN_W, flow.parts[pi].grams * scale) + 2 * F.PASS_MARGIN;   // the gap its branch needs in lane A
        let cz = zA + pass / 2;
        if (cz - s.slot / 2 < zB) cz = zB + s.slot / 2;   // never into the lane-B part before it
        zA = Math.max(zA, cz + pass / 2); zB = cz + s.slot / 2;
        parts.push({ part: pi, group: gi, lane: 1, x: laneB, z: cz - s.slot / 2, cz, slot: s.slot, w: s.w, d: s.d, pass });
        zs.push(cz);
      }
    });
    z = Math.max(zA, zB);
    groupZ.push(sum(zs) / zs.length);
    groupTop.push(top);
  });
  const partsBottom = z;
  const placed = new Map(parts.map((p) => [p.part, p]));
  const gw = (g) => g * scale;
  // the towers: each filament's block at the gram-weighted depth of what it feeds, pushed apart, pulled back up
  const feeds = new Map(flow.filaments.map((fl) => [fl.id, []]));
  flow.groups.forEach((g, gi) => { for (const id of g.ids) feeds.get(id)?.push({ gi, grams: g.parts.reduce((n, pi) => n + (flow.parts[pi].body[id] || 0), 0) }); });
  const headFl = new Set([...heads.values()].map((h) => h.id));
  const blocks = flow.filaments.filter((fl) => !headFl.has(fl.id)).map((fl) => {
    const n = standing(fl), h = F.SPOOL_D;
    const at = feeds.get(fl.id) || [], total = sum(at.map((a) => a.grams));
    const wt = (a) => Math.max(a.grams, 0.1 * total, 1e-6);
    /* a filament feeding a big group sits level with that group's elbow, so its trunk runs straight in (a light group
       elsewhere pulled PLA Black's spools a metre below the turn and the trunk hooked up into it) */
    const busFeed = at.filter((a) => busOf(flow.groups[a.gi])).sort((p, q) => q.grams - p.grams)[0];
    const want = busFeed ? groupZ[busFeed.gi] : at.length ? sum(at.map((a) => groupZ[a.gi] * wt(a))) / sum(at.map(wt)) : partsBottom + h / 2;
    return { fl, n, h, want };
  }).sort((a, b) => a.want - b.want);
  let bottom = 0;
  for (const b of blocks) { b.z = Math.max(b.want - b.h / 2, bottom); bottom = b.z + b.h + F.BLOCK_GAP; }
  const over = bottom - F.BLOCK_GAP - Math.max(partsBottom, 0);
  if (over > 0) {
    let lift = over;
    for (let i = blocks.length - 1; i >= 0 && lift > 0; i--) {
      const fl0 = i ? blocks[i - 1].z + blocks[i - 1].h + F.BLOCK_GAP : -Infinity;
      const can = Math.min(lift, Math.max(0, blocks[i].z - fl0));
      for (let j = i; j < blocks.length; j++) blocks[j].z -= can;
      lift -= can;
    }
  }
  // a big group's own spools: two towers wide, left of its bus, centred on its join
  const headTowers = [];
  for (const [gi, h] of heads) {
    const fl = flow.filaments.find((x) => x.id === h.id), n = standing(fl), W = Math.max(F.MIN_W, flow.groups[gi].grams * scale);
    const pitch = F.SPOOL_D + F.TOWER_GAP, right = F.BUS_R - W - F.BLOCK_X, z0 = h.zE - h.depth / 2, stacks = [];
    for (let t = 0; t < h.grid.count; t++) {
      const line = Math.floor(t / h.grid.cols), col = h.grid.cols - 1 - (t % h.grid.cols);   // the first tower nearest the bus
      stacks.push({ x: right - F.SPOOL_D / 2 - col * pitch, z: z0 + F.SPOOL_D / 2 + line * pitch, n: Math.min(F.PER_TOWER, n - t * F.PER_TOWER), first: t * F.PER_TOWER });
    }
    headTowers.push({ id: fl.id, hex: fl.hex, z: z0, h: h.depth, cz: h.zE, stacks, spools: fl.spools, total: n, exit: [right, h.zE], head: gi });
  }
  /* the far column overlaps a head block in x, so a column block never shares its z: one that would moves below it, and the
     ones after with it */
  if (headTowers.length) {
    const spans = headTowers.map((t) => [t.z - F.BLOCK_GAP, t.z + t.h + F.BLOCK_GAP]).sort((a, b) => a[0] - b[0]);
    let floorZ = -Infinity;
    for (const b of blocks) { b.z = Math.max(b.z, floorZ); for (const [h0, h1] of spans) if (b.z < h1 && b.z + b.h > h0) b.z = h1; floorZ = b.z + b.h + F.BLOCK_GAP; }
  }
  const exitX = -F.SPOOL_X;
  const towers = blocks.map((b) => {
    const cz = b.z + b.h / 2, count = Math.ceil(b.n / F.PER_TOWER);
    const stacks = Array.from({ length: count }, (_, t) => ({ x: exitX - F.SPOOL_D / 2 - t * (F.SPOOL_D + F.TOWER_GAP), z: cz, n: Math.min(F.PER_TOWER, b.n - t * F.PER_TOWER), first: t * F.PER_TOWER }));
    return { id: b.fl.id, hex: b.fl.hex, z: b.z, h: b.h, cz, stacks, spools: b.fl.spools, total: b.n, exit: [exitX, cz] };
  });
  towers.push(...headTowers);
  const towerOf = new Map(towers.map((t) => [t.id, t]));
  const nodeX = -F.NODE_DX, joinX = -F.JOIN_DX;
  const outflows = new Map(towers.map((t) => [t.id, []]));
  flow.groups.forEach((g, gi) => { for (const id of g.ids) outflows.get(id)?.push(gi); });
  const slotZ = (id, gi) => { const t = towerOf.get(id), list = outflows.get(id).slice().sort((a, b) => groupZ[a] - groupZ[b]); return t.exit[1] + (list.indexOf(gi) - (list.length - 1) / 2) * 14; };
  const bands = [], hairs = [], nodes = [];
  let routed = 0;   // the corridor lanes taken by routed strands (see riser)
  flow.groups.forEach((g, gi) => {
    const zc = groupZ[gi];
    if (!g.ids.length) { nodes.push(null); return; }
    const tw = Math.max(F.MIN_W, gw(g.grams)), trunkFloored = gw(g.grams) < F.MIN_W;
    const color = g.multi ? null : towerOf.get(g.ids[0]).hex;
    const from = g.multi ? [joinX, zc] : [towerOf.get(g.ids[0]).exit[0], slotZ(g.ids[0], gi)];
    if (g.multi) for (const id of g.ids) {
      const ab = [[towerOf.get(id).exit[0], slotZ(id, gi)], [joinX, zc]], dx = ab[1][0] - ab[0][0], dz = Math.abs(ab[1][1] - ab[0][1]);
      // a long drop takes a lane of its own (see riser); a short one keeps its gentle S
      const r = dz > RISE.STEEP * dx ? riser(ab[0], ab[1], routed) : null;
      if (r) { routed++; hairs.push({ ab, pts: r.pts, lane: r.x, hex: towerOf.get(id).hex, group: gi, id }); }
      else hairs.push({ ab, pts: ribbon(...ab, 5, 5), hex: towerOf.get(id).hex, group: gi, id });
    }
    if (heads.has(gi)) {   // A BIG GROUP FED FROM ITS SIDE: the trunk, the join (a turn up, a turn down), the bus both ways
      const h = heads.get(gi), W = tw, r = F.ELBOW_R, L = F.BUS_R - W, x0 = L - r, zE = h.zE, zA = zE - h.Wj / 2, zB = zE + h.Wj / 2;
      const item = { hex: color, ids: g.ids, group: gi }, ex = towerOf.get(g.ids[0]).exit;
      const seg = (pts, floored, axis, extra = {}) => { const bx = pts.reduce((m, p) => [Math.min(m[0], p[0]), Math.min(m[1], p[1]), Math.max(m[2], p[0]), Math.max(m[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]); bands.push(floored ? { ...item, kind: 'trunk', bus: true, floored: true, dashes: dashRect(bx[0], bx[1], bx[2], bx[3], axis), ...extra } : { ...item, kind: 'trunk', bus: true, floored: false, pts, ...extra }); };
      const curve = (pts, floored, extra) => bands.push(floored ? { ...item, kind: 'trunk', bus: true, floored: true, dashes: slices(pts), ...extra } : { ...item, kind: 'trunk', bus: true, floored: false, pts, ...extra });
      const mine = rows.filter((rw) => rw.group === gi), above = mine.slice(0, h.split - h.r0), below = mine.slice(h.split - h.r0);
      const gOf = (list) => gw(sum(list.flatMap((rw) => rw.parts).map((pi) => flow.parts[pi].grams)));
      const Wu = gOf(above), Wd = gOf(below);
      if (trunkFloored) bands.push({ ...item, ab: [ex, [x0, zE]], w: F.MIN_W, kind: 'trunk', floored: true });
      else bands.push({ ...item, pts: ribbon(ex, [x0, zE], F.STRAND, W), kind: 'trunk', floored: false });
      // the join: the trunk's upper part turns up (as wide as the rows above take), its lower part turns down
      if (above.length) curve(arcUp(x0, zA - r, r, r + Math.max(F.MIN_W, Wu)), Wu < F.MIN_W, { join: 'up' });
      if (below.length) curve(arcBand(x0, zB + r, r, r + Math.max(F.MIN_W, Wd)), Wd < F.MIN_W, { join: 'down' });
      const rowOut = (row, Rcur, strand) => {   // a row's band off the bus edge, each part's drop off it, each part's share
        const wr = gw(sum(row.parts.map((pi) => flow.parts[pi].grams))), edge = L + Math.max(F.MIN_W, Rcur);
        let Rr = wr, xPrev = edge;
        for (const pi of row.parts) {
          const p = flow.parts[pi], slot = placed.get(pi), w = gw(p.grams), floored = w < F.MIN_W, bw = Math.max(F.MIN_W, w);
          const cx = slot.x + slot.w / 2, xEnd = cx + bw / 2, south = row.z + Math.max(F.MIN_W, Rr);
          seg(rect(xPrev, row.z, xEnd, south), Rr < F.MIN_W, 'x', { row: true });
          const b = { ...item, part: pi, kind: 'branch', floored, unpriced: p.unpriced };
          // its strand: across the bus it keeps the place it has where its row leaves (rows leave the outer edge in turn)
          const sw = Math.min(bw, Math.max(F.MIN_W, Rcur)), sx1 = Math.max(L + sw, L + Rcur - (wr - Rr)), sx0 = sx1 - sw;
          b.share = { list: [...strand(sx0, sx1, sw, south), sx1 > xEnd ? rect(xEnd, south - sw, sx1, south) : rect(sx0, south - sw, xEnd, south)], w: sw };
          if (floored) bands.push({ ...b, dashes: dashRect(cx - bw / 2, south, cx + bw / 2, slot.z, 'z') });
          else bands.push({ ...b, pts: rect(cx - bw / 2, south, cx + bw / 2, slot.z) });
          Rr -= w; xPrev = xEnd;
        }
        return wr;
      };
      // up: the nearest row above first, each taking its grams off the outer edge
      let R = Wu, zPrev = zA - r;
      for (const row of above.slice().reverse()) {
        seg(rect(L, row.z, L + Math.max(F.MIN_W, R), zPrev), R < F.MIN_W, 'z', { up: true });
        R -= rowOut(row, R, (sx0, sx1, sw, south) => { const a = sx0 - L, c = sx1 - L; return [ribbon(ex, [x0, zA + (a + c) / 2], Math.min(F.STRAND, sw), sw), arcUp(x0, zA - r, r + a, r + c), rect(sx0, south - sw, sx1, zA - r)]; });
        zPrev = row.z;
      }
      R = Wd; zPrev = zB + r;
      for (const row of below) {
        seg(rect(L, zPrev, L + Math.max(F.MIN_W, R), row.z + row.w), R < F.MIN_W, 'z');
        R -= rowOut(row, R, (sx0, sx1, sw, south) => { const a = sx0 - L, c = sx1 - L; return [ribbon(ex, [x0, zB - (a + c) / 2], Math.min(F.STRAND, sw), sw), arcBand(x0, zB + r, r + a, r + c), rect(sx0, zB + r, sx1, south)]; });
        zPrev = row.z + row.w;
      }
      nodes.push({ x: x0, z: zE, tw: W, bus: true, join: true });
      return;
    }
    if (busOf(g)) {   // A BIG GROUP: the trunk, the elbow, the bus down beside the bays, a band along each row (see busOf)
      const zT = groupTop[gi], W = tw, r = F.ELBOW_R, L = F.BUS_R - W, x0 = L - r, zc0 = zT + W + r;
      const strand = g.multi ? F.STRAND * 2 : F.STRAND, item = { hex: color, ids: g.ids, group: gi };
      // the trunk widens early and runs level at full width into the elbow (no long horn into a square corner)
      const mid = from[0] + Math.min(260, (x0 - from[0]) * 0.55);
      const seg = (pts, floored, axis, extra = {}) => { const box = pts.reduce((m, p) => [Math.min(m[0], p[0]), Math.min(m[1], p[1]), Math.max(m[2], p[0]), Math.max(m[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]); bands.push(floored ? { ...item, kind: 'trunk', bus: true, floored: true, dashes: dashRect(box[0], box[1], box[2], box[3], axis), ...extra } : { ...item, kind: 'trunk', bus: true, floored: false, pts, ...extra }); };
      if (trunkFloored) bands.push({ ...item, ab: [from, [x0, zT + W / 2]], w: F.MIN_W, kind: 'trunk', floored: true });
      else { bands.push({ ...item, pts: ribbon(from, [mid, zT + W / 2], strand, W), kind: 'trunk', floored: false }); seg(rect(mid, zT, x0, zT + W), false, 'x', { lead: true }); }
      bands.push({ ...item, pts: arcBand(x0, zc0, r, r + W), kind: 'trunk', bus: true, elbow: true, floored: trunkFloored });
      let R = gw(g.grams), zPrev = zc0;
      for (const row of rows.filter((rw) => rw.group === gi)) {
        const wr = gw(sum(row.parts.map((pi) => flow.parts[pi].grams))), edge = L + Math.max(F.MIN_W, R);
        seg(rect(L, zPrev, edge, row.z + row.w), R < F.MIN_W, 'z');   // the bus, as wide as what is still to deliver
        const off0 = gw(g.grams) - R;   // this row's place across the bus, from its outer edge
        let Rr = wr, xPrev = edge;
        for (const pi of row.parts) {
          const p = flow.parts[pi], slot = placed.get(pi), w = gw(p.grams), floored = w < F.MIN_W, bw = Math.max(F.MIN_W, w);
          const cx = slot.x + slot.w / 2, xEnd = cx + bw / 2, south = row.z + Math.max(F.MIN_W, Rr);
          seg(rect(xPrev, row.z, xEnd, south), Rr < F.MIN_W, 'x', { row: true });   // the row band up to this part's drop
          const b = { ...item, part: pi, kind: 'branch', floored, unpriced: p.unpriced };
          /* its share in the spotlight: its strand from the spool, round the elbow, down the bus, along its row to its drop.
             Rows leave the bus's outer edge in order and parts the row band's far edge, so a strand keeps its place */
          // a floored part's strand is drawn at the floor, so it is kept inside the bus and the elbow (Sol 01a25368)
          const sw = Math.min(bw, W), o = Math.min(off0 + (wr - Rr), W - sw), sx1 = L + W - o, sx0 = sx1 - sw;
          b.share = { list: [ribbon(from, [mid, zT + o + sw / 2], Math.min(F.STRAND, sw), sw), rect(mid, zT + o, x0, zT + o + sw), arcBand(x0, zc0, r + W - o - sw, r + W - o), rect(sx0, zc0, sx1, south), rect(sx0, south - sw, xEnd, south)], w: sw };
          if (floored) bands.push({ ...b, dashes: dashRect(cx - bw / 2, south, cx + bw / 2, slot.z, 'z') });
          else bands.push({ ...b, pts: rect(cx - bw / 2, south, cx + bw / 2, slot.z) });   // its drop, as wide as its grams
          Rr -= w; xPrev = xEnd;
        }
        zPrev = row.z + row.w; R -= wr;
      }
      nodes.push({ x: x0, z: zT + W / 2, tw: W, bus: true });
      return;
    }
    const ps = g.parts.map((pi) => flow.parts[pi]);
    const widths = ps.map((p) => Math.max(F.MIN_W, gw(p.grams)));
    /* THE TRUNK'S LANES (Joey, 2026-12-09, of parts ticked off: "it only disables part of the line back to the spool, with this
       harsh break"): each part's share of the trunk, as fractions of its width in the order its branches leave the node, so
       flow-3d.js can fade a part that is in hand all the way back to its spool */
    let acc = 0;
    const total = sum(widths) || 1;
    const lanes = g.parts.map((pi, k) => { const f0 = acc / total; acc += widths[k]; return { part: pi, f0, f1: acc / total }; });
    if (trunkFloored) bands.push({ ab: [from, [nodeX, zc]], w: F.MIN_W, hex: color, ids: g.ids, group: gi, kind: 'trunk', floored: true });
    else bands.push({ pts: ribbon(from, [nodeX, zc], g.multi ? F.STRAND * 2 : F.STRAND, tw), hex: color, ids: g.ids, group: gi, kind: 'trunk', floored: false, lanes, spill: Math.max(0, total - tw) });   // spill: how much wider the branches leave the node than the trunk ends (light parts drawn at MIN_W)
    const starts = spread(zc, widths);
    ps.forEach((p, k) => {
      const slot = placed.get(g.parts[k]);
      const floored = gw(p.grams) < F.MIN_W;
      const item = { hex: color, ids: g.ids, group: gi, part: g.parts[k], kind: 'branch', floored, unpriced: p.unpriced };
      /* its SHARE of the trunk (Joey: a picked part should light "a thinner line, basically continuing that single strand back to
         the spool rather than the whole large mid section"): the trunk's path from its start to where this branch leaves the
         node, as wide as this part's grams, shown only in the spotlight */
      item.share = floored ? { ab: [from, [nodeX, starts[k]]], w: F.MIN_W } : { pts: ribbon(from, [nodeX, starts[k]], Math.min(F.STRAND, widths[k]), widths[k]), w: widths[k] };
      /* a second-lane part: the branch curves to just before the first lane, then runs straight and level through its gap
         (`ext`: where the straight run ends), so it never clips a first-lane part */
      const end = slot.lane ? [-30, slot.cz] : [slot.x - 14, slot.cz];
      const ab = [[nodeX, starts[k]], end], ext = slot.lane ? slot.x - 14 : null;
      if (floored) bands.push({ ...item, ab, ext, w: F.MIN_W });
      else {
        const w = widths[k], pts = ribbon(...ab, w, w), n = pts.length / 2;
        bands.push({ ...item, ext, pts: ext == null ? pts : [...pts.slice(0, n), [ext, slot.cz - w / 2], [ext, slot.cz + w / 2], ...pts.slice(n)] });
      }
    });
    nodes.push({ x: nodeX, z: zc, tw });
  });
  // each bay's region and figures: the floor it covers (beside the bus, past its parts' far edge) and what it holds
  for (const b of bays) {
    const ps = b.parts.map((pi) => placed.get(pi));
    b.x0 = F.BUS_R + 12; b.x1 = Math.max(...ps.map((s) => s.x + s.w)) + F.BAY_PAD;
    b.z0 -= F.BAY_PAD / 2; b.z1 += F.BAY_PAD / 2;
    b.grams = sum(b.parts.map((pi) => flow.parts[pi].grams)); b.pieces = sum(b.parts.map((pi) => flow.parts[pi].qty)); b.types = b.parts.length;
  }
  return { dir: 'floor', scale, minW: F.MIN_W, parts, towers, bands, hairs, nodes, bays, rows, groupZ, nodeX, joinX, exitX, depth: Math.max(partsBottom, bottom) };
}

/* A SPOOL'S FIGURES IN WORDS, one wording for the picture, its card, the filter and the phone's list: "1,468 g", "small amount",
   and "optional parts only" for a filament no required part wears (its weight is in none of the build's totals) */
export const spoolWeight = (fl, gramsText) => (fl.optionalOnly ? 'optional parts only' : fl.small ? 'small amount' : gramsText(fl.grams));
export const spoolWords = (fl, gramsText) => `${spoolWeight(fl, gramsText)}${fl.spools ? ` · ${fl.spools} spool${fl.spools === 1 ? '' : 's'}` : ''}${fl.recommended > fl.spools ? ` (recommend ${fl.recommended})` : ''}`;

/* THE SPOOL CHIP (Joey: the filament titles "eat up a ton of space"; Astra 01a252b5): the material and a colour word,
   "PLA · Black", "TPU · Black"; the full name, grams and spools in a popover on hover, focus or a click. Two chips that would
   read alike take the brand too. Colours off, the material alone */
const MATERIAL_WORD = /^(PLA\+?|PETG|TPU\d*A?|ABS|ASA|PC|PA\d*|Nylon|PolyFlex|PolyTerra|PolyLite|Matte|Basic|HF|Silk\+?)$/i;
export function chipNames(filaments) {
  const base = filaments.map((fl) => {
    if (fl.noPick) return { text: 'Not picked', brand: '' };
    if (fl.id === fl.material) return { text: fl.material, brand: '' };
    const words = String(fl.name).split(/\s+/);
    let k = -1;
    words.forEach((w, i) => { if (MATERIAL_WORD.test(w) && !/^silk/i.test(w)) k = i; });
    const colour = (k >= 0 ? words.slice(k + 1) : words.slice(-2)).join(' ') || fl.name;
    return { text: `${fl.material || 'PLA'} · ${colour}`, brand: words[0] || '' };
  });
  return base.map((b, i) => (base.some((o, j) => j !== i && o.text === b.text) && b.brand ? `${b.text} (${b.brand})` : b.text));
}
