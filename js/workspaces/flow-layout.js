/* THE FILAMENT FLOW, TOP-DOWN (Joey, 2026-12-07): the geometry of the Parts tab's flat view, from js/rules/filament-flow.js's
 * figures, with no DOM in it so it can be tested. Spools lie on their sides at the left, up to four a row so the count shows
 * (tower height would vanish from above); each filament leaves as a 1.75 mm strand and widens, in one gentle curve, to the
 * grams it carries; at its node it splits into one branch per part, each as wide as that part's grams; the parts stand in a
 * column at the right, one entry per distinct row with its quantity. A group of several filaments (a multi-colour faceplate)
 * takes a hairline from each of its spools, merged into one band sized by the group's total.
 *
 * WIDTH IS GRAMS, and where it cannot be (a 2 g QuickLock beside a 400 g case) the branch is drawn at a minimum width and
 * marked as such (`floored`), never silently widened (Astra 01a251fe: "disclose the floor"). Group gram labels are placed in
 * one pass against everything already drawn, from a short list of spots, with a rail as the fallback, so a label is never
 * dropped (Astra 01a2522d).
 */

/* A PART IS A TILE, NOT A NAMED ROW (Joey, 2026-12-07: "we are not giving the parts name, therefore we are able to batch the
   parts in a tighter bunch ... if the user selects the part it can give the name"). The render, its xN and its grams; the
   name is in the card a click opens and in the hover title. The named rows took 320 px of a 1,100 px pane. The pitch is a
   pointer target: the phone, where 44 px taps rule (Astra 01a2522d), gets the Flow list instead of this view. */
export const ROW = 38;
export const TILE = 34;         // the tile's square
const PARTS_W = 116;            // the column: the tile, its grams beside it
export const GROUP_GAP = 14;    // between groups in the column
export const MIN_W = 1.5;       // the narrowest band drawn; anything thinner is floored and marked
export const STRAND = 1.2;      // the strand leaving a spool: the 1.75 mm bead, drawn
const PAD = 16;
const SPOOL_W = 18, SPOOL_H = 28, SPOOL_STEP = 21, SPOOL_ROW_GAP = 6, PER_ROW = 4;
const PILL_H = 30;              // a spool's pill: name and grams on two lines, beside its spools (above them, a 20-filament
                                // column ran 1,640 px against 1,200 px of parts and the spools drifted far from their groups)
const BLOCK_GAP = 10;
const MAX_TRUNK = 180;          // the heaviest group's band at its node: at 64 px a 40 g cover fell under the floor, and next to
                                // a 10.9 kg group 16 of 21 bands did at 100 px; still never wider than 3/4 of its own rows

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
/* the centre line of the same curve, for a hairline or a floored branch */
export function curve(A, B) {
  const dx = B[0] - A[0];
  return `M${f(A[0])},${f(A[1])} C${f(A[0] + dx * 0.5)},${f(A[1])} ${f(B[0] - dx * 0.5)},${f(B[1])} ${f(B[0])},${f(B[1])}`;
}
const f = (v) => (Math.round(v * 10) / 10).toString();

/* spread widths side by side, centred on c (the branches leaving a node) */
export function spread(c, widths) {
  let y = c - sum(widths) / 2;
  return widths.map((w) => { const m = y + w / 2; y += w; return m; });
}

/* flow: filamentFlow() output. opts: { width, measure(text, font) -> px, label(filament) -> text, pillText(group) -> [lines] }
   Returns { width, height, scale, partsX, spools, bands, hairs, rows, pills, rail } in px, origin top left. */
export function layoutTopDown(flow, { width, measure = (t) => t.length * 7, label = (fl) => fl.name, pillText = null } = {}) {
  const partsW = PARTS_W;
  const partsX = width - PAD - partsW;
  const spoolColW = Math.min(230, Math.max(140, Math.round(width * 0.2)));
  const gramsText = (g) => `${Math.round(g).toLocaleString('en-US')} g`;

  /* the parts column, group after group */
  const rows = [], groupY = [];
  let y = PAD;
  flow.groups.forEach((g, gi) => {
    if (gi) y += GROUP_GAP;
    const ys = [];
    for (const pi of g.parts) { rows.push({ part: pi, group: gi, x: partsX, y, w: partsW, h: ROW, cy: y + ROW / 2 }); ys.push(y + ROW / 2); y += ROW; }
    groupY.push(sum(ys) / ys.length);
  });
  const partsBottom = y;

  /* the scale: the heaviest group's band at MAX_TRUNK, and no band wider than most of its own rows' height */
  let scale = Infinity;
  flow.groups.forEach((g) => { if (g.grams > 0) scale = Math.min(scale, MAX_TRUNK / g.grams, (0.75 * g.parts.length * ROW) / g.grams); });
  // and no branch wider than its tile's row, or neighbouring branches overlap where they meet their tiles (a 405 g case
  // drew 55 px on a 38 px pitch when the rows became tiles)
  for (const p of flow.parts) if (p.grams > 0) scale = Math.min(scale, (ROW - 4) / p.grams);
  if (!isFinite(scale)) scale = 0;
  const gw = (g) => g * scale;

  /* the spools: a block per filament (a pill, then rows of side-on spools); each sits at the height of what it feeds, weighed
     by the grams it carries there (a hairline-only feed counts a little), so the black spool sits beside its 1.3 kg of cases
     rather than half way to the faceplates it only joins; pushed apart where blocks would overlap and pulled back up if the
     last runs past the column */
  const feeds = new Map(flow.filaments.map((fl) => [fl.id, []]));
  flow.groups.forEach((g, gi) => {
    for (const id of g.ids) feeds.get(id)?.push({ gi, grams: g.parts.reduce((n, pi) => n + (flow.parts[pi].body[id] || 0), 0) });
  });
  const pillH = (fl) => (fl.recommended > fl.spools ? PILL_H + 12 : PILL_H);   // "recommend N" on a third line
  const blocks = flow.filaments.map((fl) => {
    const n = Math.max(fl.spools, fl.recommended), rowsN = Math.ceil(n / PER_ROW);
    const h = Math.max(pillH(fl), rowsN * SPOOL_H + (rowsN - 1) * SPOOL_ROW_GAP);
    const at = feeds.get(fl.id) || [];
    const total = sum(at.map((a) => a.grams));
    const wt = (a) => Math.max(a.grams, 0.1 * total, 1e-6);
    // a spool nothing drawn takes from (worn only by an optional part) goes to the bottom of the column
    const want = at.length ? sum(at.map((a) => groupY[a.gi] * wt(a))) / sum(at.map(wt)) : partsBottom + h / 2;
    return { fl, n, rowsN, h, want };
  });
  // stacked in the order of where they want to be (stable: ties keep the figures' order), so the push-apart never carries a
  // spool past one that belongs below it
  blocks.sort((a, b) => a.want - b.want);
  let bottom = PAD;
  for (const b of blocks) { b.y = Math.max(PAD, b.want - b.h / 2, bottom); bottom = b.y + b.h + BLOCK_GAP; }
  const over = bottom - BLOCK_GAP - Math.max(partsBottom, PAD);
  if (over > 0) {
    // pull back up as far as the top allows, keeping the order and the gaps
    let lift = over;
    for (let i = blocks.length - 1; i >= 0 && lift > 0; i--) {
      const floor = i ? blocks[i - 1].y + blocks[i - 1].h + BLOCK_GAP : PAD;
      const can = Math.min(lift, Math.max(0, blocks[i].y - floor));
      for (let j = i; j < blocks.length; j++) blocks[j].y -= can;
      lift -= can;
    }
  }
  /* a block: the pill at the left, right-aligned to the spools, which stand in one column for every filament so the strands
     all leave from the same edge */
  const spoolX = PAD + spoolColW + 8;
  const spools = blocks.map((b) => {
    const items = [];
    for (let i = 0; i < b.n; i++) {
      const r = Math.floor(i / PER_ROW), c = i % PER_ROW;
      items.push({ x: spoolX + c * SPOOL_STEP, y: b.y + r * (SPOOL_H + SPOOL_ROW_GAP), w: SPOOL_W, h: SPOOL_H, ghost: i >= b.fl.spools });
    }
    const rowW = Math.min(b.n, PER_ROW) * SPOOL_STEP - (SPOOL_STEP - SPOOL_W);
    const name = label(b.fl);
    const sub = `${b.fl.small ? 'small amount' : gramsText(b.fl.grams)} · ${b.fl.spools} spool${b.fl.spools === 1 ? '' : 's'}`;
    const lines = [name, sub, ...(b.fl.recommended > b.fl.spools ? [`recommend ${b.fl.recommended}`] : [])];
    const pw = Math.min(spoolColW, Math.max(measure(name, 'name') + 28, ...lines.slice(1).map((t) => measure(t, 'sub') + 16)));   // the name follows a colour dot
    const spoolsH = b.rowsN * SPOOL_H + (b.rowsN - 1) * SPOOL_ROW_GAP;
    const pill = { x: spoolX - 8 - pw, y: b.y, w: pw, h: pillH(b.fl), lines };
    return { id: b.fl.id, hex: b.fl.hex, x: pill.x, y: b.y, w: spoolX + rowW - pill.x, h: b.h, items, exit: [spoolX + rowW + 4, b.y + spoolsH / 2], pill };
  });
  const spoolOf = new Map(spools.map((s) => [s.id, s]));
  const height = Math.max(partsBottom, ...spools.map((s) => s.y + s.h)) + PAD;

  /* the bands */
  const bandX0 = Math.max(...spools.map((s) => s.exit[0]), PAD + 60);
  const span = partsX - bandX0;
  const nodeX = partsX - Math.max(56, span * 0.34);
  const joinX = bandX0 + (nodeX - bandX0) * 0.5;
  const bands = [], hairs = [];
  /* each spool's outflows leave from stacked slots, the upper target from the upper slot, so they never cross at the exit */
  const outflows = new Map(spools.map((s) => [s.id, []]));
  flow.groups.forEach((g, gi) => { for (const id of g.ids) outflows.get(id)?.push(gi); });
  const slotY = (id, gi) => {
    const s = spoolOf.get(id), list = outflows.get(id).slice().sort((a, b) => groupY[a] - groupY[b]);
    const k = list.indexOf(gi);
    return s.exit[1] + (k - (list.length - 1) / 2) * 4;
  };
  const nodes = [];
  flow.groups.forEach((g, gi) => {
    const yc = groupY[gi];
    const tw = Math.max(MIN_W, gw(g.grams));
    const trunkFloored = gw(g.grams) < MIN_W;
    if (!g.ids.length) { nodes.push(null); return; }
    const color = g.multi ? null : spoolOf.get(g.ids[0]).hex;
    const from = g.multi ? [joinX, yc] : [spoolOf.get(g.ids[0]).exit[0], slotY(g.ids[0], gi)];
    // a line keeps its two ends (`ab`) beside its SVG path: the 3D flow builds its own ribbon from them
    if (g.multi) for (const id of g.ids) { const ab = [[spoolOf.get(id).exit[0], slotY(id, gi)], [joinX, yc]]; hairs.push({ d: curve(...ab), ab, hex: spoolOf.get(id).hex, group: gi, id }); }
    // a trunk too light to draw to scale is the floored dashed line, like a floored branch (never a solid band it is not)
    if (trunkFloored) bands.push({ d: curve(from, [nodeX, yc]), ab: [from, [nodeX, yc]], w: MIN_W, hex: color, ids: g.ids, group: gi, kind: 'trunk', floored: true });
    else bands.push({ pts: ribbon(from, [nodeX, yc], g.multi ? STRAND * 2 : STRAND, tw), hex: color, ids: g.ids, group: gi, kind: 'trunk', floored: false });
    const parts = g.parts.map((pi) => flow.parts[pi]);
    const widths = parts.map((p) => Math.max(MIN_W, gw(p.grams)));
    const starts = spread(yc, widths);
    parts.forEach((p, k) => {
      const row = rows.find((r) => r.part === g.parts[k]);
      const floored = gw(p.grams) < MIN_W;
      const item = { hex: color, ids: g.ids, group: gi, part: g.parts[k], kind: 'branch', floored, unpriced: p.unpriced };
      if (floored) bands.push({ ...item, d: curve([nodeX, starts[k]], [partsX, row.cy]), ab: [[nodeX, starts[k]], [partsX, row.cy]], w: MIN_W });
      else bands.push({ ...item, pts: ribbon([nodeX, starts[k]], [partsX, row.cy], widths[k], widths[k]) });
    });
    nodes.push({ x: nodeX, y: yc, tw });
  });

  /* the group gram labels, placed together in one pass: a few spots around each node, tried in order against the spools, the
     column, the labels placed so far and the bands' own extent; a label with no free spot goes to the rail, never away */
  const boxes = spools.map((s) => ({ x: s.x - 4, y: s.y - 4, w: s.w + 8, h: s.h + 8 }));
  boxes.push({ x: partsX - 6, y: 0, w: width - partsX + 6, h: height });
  const occupied = [];
  for (const b of bands) {
    const pts = b.pts || null;
    if (pts) {
      const n = pts.length / 2;
      for (let i = 0; i < n; i += 2) { const t = pts[i], u = pts[pts.length - 1 - i]; occupied.push({ x: t[0] - 3, y: Math.min(t[1], u[1]) - 1, w: 6, h: Math.abs(u[1] - t[1]) + 2 }); }
    }
  }
  const hits = (r, list) => list.some((o) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
  const pills = [], rail = [];
  const text = pillText || ((g) => [g.multi ? `${gramsText(g.grams)} · mixed` : gramsText(g.grams)]);   // as the 3D flow says it (design review #4)
  flow.groups.forEach((g, gi) => {
    const nd = nodes[gi]; if (!nd || !(g.grams > 0)) return;
    const lines = text(g);
    const w = Math.max(...lines.map((t, i) => measure(t, i ? 'sub' : 'name'))) + 16, h = lines.length > 1 ? 32 : 20;
    const above = nd.y - nd.tw / 2 - 6 - h, below = nd.y + nd.tw / 2 + 6;
    const tries = [[nd.x - w - 10, above], [nd.x - w - 10, below], [nd.x - w - 70, above], [nd.x - w - 70, below], [nd.x - w / 2, above - 4], [nd.x - w / 2, below + 4], [nd.x - w - 130, above], [nd.x - w - 130, below]];
    const spot = tries.map(([x, yy]) => ({ x, y: yy, w, h })).find((r) => r.x >= bandX0 && r.y >= 2 && r.y + r.h <= height - 2 && !hits(r, boxes) && !hits(r, pills) && !hits(r, occupied));
    if (spot) pills.push({ ...spot, lines, group: gi });
    else rail.push({ group: gi, lines, hex: g.multi ? null : spoolOf.get(g.ids[0]).hex, ids: g.ids });
  });
  return { width, height, scale, minW: MIN_W, partsX, nodeX, joinX, spools, bands, hairs, rows, pills, rail, groupY };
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
  BUS_MIN: 20, BUS_R: -40, BAY_GAP: 150, BAY_PAD: 40, BAY_HEAD: 120 };
/* A BIG GROUP (the stress test, 2026-12-07: at 114 parts ~95 branches fanned from one node over ten metres, and Joey: "yikes").
   A group of more than BUS_MIN parts (the stock kit's 18, colours off, keep their fan) takes a BUS: its trunk comes to the group's top corner, turns, and runs straight down
   beside its parts, as wide as the grams still to deliver, each part's branch a short level band off its edge (the phone's
   Flow list, laid on the floor). Its parts stand in SECTION BAYS (Drawers, Cases & Extenders, ...; Sol 01a25323), one bay per
   BOM section in the order the list has them, a gap between bays; the widths stay on the plan's one scale. */
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const busOf = (g) => g.ids.length > 0 && g.parts.length > FLOOR.BUS_MIN;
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
  const parts = [], groupZ = [], groupTop = [], orders = [], bays = [];
  let z = 0;
  flow.groups.forEach((g, gi) => {
    if (gi) z += F.GROUP_GAP;
    const bus = busOf(g), secs = [];
    if (bus) for (const pi of g.parts) { const sc = flow.parts[pi].section || ''; if (!secs.includes(sc)) secs.push(sc); }
    const bayed = secs.length > 0;   // a big group of one section is one bay (Sol 01a25338): its label, frame and tag gating
    const order = bayed ? secs.flatMap((sc) => g.parts.filter((pi) => (flow.parts[pi].section || '') === sc)) : g.parts;
    orders.push(order);
    const zs = [], two = lanes > 1 && g.parts.length > 1;
    // each bay starts in lane A: the lanes alternate within a bay
    const laneOf = new Map();
    { let j = 0, prev = null; for (const pi of order) { const sc = bayed ? flow.parts[pi].section || '' : null; if (sc !== prev) { j = 0; prev = sc; } laneOf.set(pi, two && j % 2 === 1 ? 1 : 0); j++; } }
    const laneB = two ? Math.max(...order.filter((pi) => laneOf.get(pi) === 0).map((pi) => slotOf.get(pi).w)) + F.LANE_GAP : 0;
    const top = z, W = bus ? Math.max(F.MIN_W, g.grams * scale) : 0;
    if (bus) z += W + F.GAP;   // the parts start below the corner where the trunk turns down
    let zA = z, zB = z, bay = null;
    order.forEach((pi) => {
      const s = slotOf.get(pi);
      if (bayed && (!bay || bay.section !== (flow.parts[pi].section || ''))) {
        if (bay) { bay.z1 = Math.max(zA, zB); zA = zB = bay.z1 + F.BAY_GAP; }
        bay = { group: gi, section: flow.parts[pi].section || '', parts: [], z0: Math.max(zA, zB) };
        bays.push(bay);
        zA = zB = bay.z0 + F.BAY_HEAD;   // a strip at the bay's top for its label, clear of parts and bands
      }
      if (bay) bay.parts.push(pi);
      if (laneOf.get(pi) === 0) {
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
    if (bay) bay.z1 = Math.max(zA, zB);
    z = Math.max(zA, zB);
    groupZ.push(bus ? top + W / 2 : sum(zs) / zs.length);   // a bus group's spools sit by its top corner, where its trunk arrives
    groupTop.push(top);
  });
  const partsBottom = z;
  const placed = new Map(parts.map((p) => [p.part, p]));
  const gw = (g) => g * scale;
  // the towers: each filament's block at the gram-weighted depth of what it feeds, pushed apart, pulled back up
  const feeds = new Map(flow.filaments.map((fl) => [fl.id, []]));
  flow.groups.forEach((g, gi) => { for (const id of g.ids) feeds.get(id)?.push({ gi, grams: g.parts.reduce((n, pi) => n + (flow.parts[pi].body[id] || 0), 0) }); });
  const blocks = flow.filaments.map((fl) => {
    const n = Math.max(fl.spools, fl.recommended), h = F.SPOOL_D;
    const at = feeds.get(fl.id) || [], total = sum(at.map((a) => a.grams));
    const wt = (a) => Math.max(a.grams, 0.1 * total, 1e-6);
    const want = at.length ? sum(at.map((a) => groupZ[a.gi] * wt(a))) / sum(at.map(wt)) : partsBottom + h / 2;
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
  const exitX = -F.SPOOL_X;
  const towers = blocks.map((b) => {
    const cz = b.z + b.h / 2, count = Math.ceil(b.n / F.PER_TOWER);
    const stacks = Array.from({ length: count }, (_, t) => ({ x: exitX - F.SPOOL_D / 2 - t * (F.SPOOL_D + F.TOWER_GAP), z: cz, n: Math.min(F.PER_TOWER, b.n - t * F.PER_TOWER), first: t * F.PER_TOWER }));
    return { id: b.fl.id, hex: b.fl.hex, z: b.z, h: b.h, cz, stacks, spools: b.fl.spools, total: b.n, exit: [exitX, cz] };
  });
  const towerOf = new Map(towers.map((t) => [t.id, t]));
  const nodeX = -F.NODE_DX, joinX = -F.JOIN_DX;
  const outflows = new Map(towers.map((t) => [t.id, []]));
  flow.groups.forEach((g, gi) => { for (const id of g.ids) outflows.get(id)?.push(gi); });
  const slotZ = (id, gi) => { const t = towerOf.get(id), list = outflows.get(id).slice().sort((a, b) => groupZ[a] - groupZ[b]); return t.exit[1] + (list.indexOf(gi) - (list.length - 1) / 2) * 14; };
  const bands = [], hairs = [], nodes = [];
  flow.groups.forEach((g, gi) => {
    const zc = groupZ[gi];
    if (!g.ids.length) { nodes.push(null); return; }
    const tw = Math.max(F.MIN_W, gw(g.grams)), trunkFloored = gw(g.grams) < F.MIN_W;
    const color = g.multi ? null : towerOf.get(g.ids[0]).hex;
    const from = g.multi ? [joinX, zc] : [exitX, slotZ(g.ids[0], gi)];
    if (g.multi) for (const id of g.ids) { const ab = [[exitX, slotZ(id, gi)], [joinX, zc]]; hairs.push({ ab, pts: ribbon(...ab, 5, 5), hex: towerOf.get(id).hex, group: gi, id }); }
    if (busOf(g)) {   // A BIG GROUP: the trunk to its top corner, then the bus down beside the parts (see busOf)
      const zT = groupTop[gi], L = F.BUS_R - tw, strand = g.multi ? F.STRAND * 2 : F.STRAND;
      const item = { hex: color, ids: g.ids, group: gi };
      if (trunkFloored) bands.push({ ...item, ab: [from, [L, zT + tw / 2]], w: F.MIN_W, kind: 'trunk', floored: true });
      else bands.push({ ...item, pts: ribbon(from, [L, zT + tw / 2], strand, tw), kind: 'trunk', floored: false });
      let R = gw(g.grams), zPrev = zT;
      for (const pi of orders[gi]) {
        const p = flow.parts[pi], slot = placed.get(pi), w = gw(p.grams), floored = w < F.MIN_W, bw = Math.max(F.MIN_W, w);
        const edge = L + Math.max(F.MIN_W, R), zEnd = slot.cz + bw / 2;
        /* the bus's tail, once what is left is under the floor, is drawn at the floor and dashed like any floored band
           (Sol 01a25338: a solid band there claimed grams it does not carry) */
        if (R < F.MIN_W) { const dashes = []; for (let zz = zPrev; zz < zEnd; zz += 24) dashes.push(rect(L, zz, edge, Math.min(zEnd, zz + 12))); bands.push({ ...item, dashes, kind: 'trunk', bus: true, floored: true }); }
        else bands.push({ ...item, pts: rect(L, zPrev, edge, zEnd), kind: 'trunk', bus: true, floored: false });
        const end = slot.x - 14;
        const b = { ...item, part: pi, kind: 'branch', floored, unpriced: p.unpriced };
        /* its share, shown in the spotlight: its strand from the spool, round the corner and down the bus to its branch. Parts
           peel off the bus's outer edge in order, so a part's strand keeps one place across the bus all the way down */
        const sw = bw, off = Math.max(0, gw(g.grams) - R), sx1 = L + Math.max(F.MIN_W, R), sx0 = sx1 - sw;
        b.share = { list: [ribbon(from, [L, zT + off + sw / 2], Math.min(F.STRAND, sw), sw), rect(L, zT + off, sx1, zT + off + sw), rect(sx0, zT + off, sx1, slot.cz + sw / 2)], w: sw };
        if (floored) bands.push({ ...b, ab: [[edge, slot.cz], [end, slot.cz]], w: F.MIN_W });
        else bands.push({ ...b, pts: rect(edge, slot.cz - bw / 2, end, slot.cz + bw / 2) });
        R -= w; zPrev = zEnd;
      }
      nodes.push({ x: L, z: zT + tw / 2, tw, bus: true });
      return;
    }
    if (trunkFloored) bands.push({ ab: [from, [nodeX, zc]], w: F.MIN_W, hex: color, ids: g.ids, group: gi, kind: 'trunk', floored: true });
    else bands.push({ pts: ribbon(from, [nodeX, zc], g.multi ? F.STRAND * 2 : F.STRAND, tw), hex: color, ids: g.ids, group: gi, kind: 'trunk', floored: false });
    const ps = g.parts.map((pi) => flow.parts[pi]);
    const widths = ps.map((p) => Math.max(F.MIN_W, gw(p.grams)));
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
    b.rows = Math.max(...[0, 1].map((ln) => b.parts.filter((pi) => placed.get(pi).lane === ln).length));
    b.grams = sum(b.parts.map((pi) => flow.parts[pi].grams)); b.pieces = sum(b.parts.map((pi) => flow.parts[pi].qty)); b.types = b.parts.length;
  }
  return { dir: 'floor', scale, minW: F.MIN_W, parts, towers, bands, hairs, nodes, bays, groupZ, nodeX, joinX, exitX, depth: Math.max(partsBottom, bottom) };
}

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
