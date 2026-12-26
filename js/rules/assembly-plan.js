/* THE ASSEMBLY PLAN AND ITS SAVED PROGRESS (stage 1 of the Assemble redesign, 2026-12-11). Data and rules only: nothing
   imports this yet, and nothing on screen changes. Later stages fold the steps (a row of cases as one step, drawers by
   size), save check-offs and flag what an edit touched; this module is the contract they share.

   Joey's decisions it implements (the design session's answers, 2026-12-11):
   - "One tap finishes one beat (one case, one drawer). The step is done after its last beat. Save every beat, so a
     refresh mid-row resumes there. Checking is not locked to sequence."
   - "Affected means: a checked step whose own parts changed, plus any checked step physically supported by it (stacked
     above on tabletop, hanging below on wall and under-table). Adding to the open end of a build affects nothing. Compare
     against the build as it was at the last check-off, and only when the user comes back to Assemble. Never uncheck
     silently."
   - "Progress names a part by its place in the build (stage, what it is, where it sits), not by unit."
   - A unit that moves when the build settles after an edit counts as changed (Joey, same day).

   WHAT A SAVED MARK NAMES. A part's node (its model, which carries its size and style) plus its final position in mm, in
   a frame registered against the last check-off - never an instance id (index-based: `drw${i}` shifts when a unit is
   added) and never a step number (folding renumbers steps). Units are compared by place too (reconcile): a unit is
   unchanged where an identical unit stood at the same column and the same distance from the mount. Columns are
   registered by the shift that lines up the most units, because the generator centres x and adding a column anywhere
   moves every x; height is not, because it has a physical anchor, the mount - a tabletop's rows count up from the floor,
   a hanging build's down from its rail or bracket (settle.js) - so a unit that settled to a place where nothing identical
   stood is changed, however many moved with it (Sol 01a266d2: registering height too would have read a whole stack
   dropping onto a removed case as no change at all).

   WHAT IS SAVED, per build: localStorage `gen2-assemble-progress:<buildId>` = the record checkBeat and reconcile return:
     { v: 1,
       frame:  { units: { <unitId>: [x, m, w, hh, fill, caseNode, cx, cy, cz] }, shared: [[node, x, y, z], ...] },
       done:   [[node, x, y, z, unitId|null, t, tag, flagged, stage, open], ...] }
   `frame` is the build as it was at the last check-off (every unit, done or not, and every shared mount part); `done`
   holds a mark per part per beat kind (`tag`: 'place' where the part comes in, 'hang' / 'settle' / 'move' for a step
   that only moves parts already in), with the ms time of the check-off and a persistent "check again" flag (Sol
   01a266d2: a flag is cleared only by "still fine" or by redoing the beat, never by recomputing). `open` = 1 is a part
   the user has seen and not done yet: "still fine" on a beat that gained a part (a back cover behind a checked
   faceplate) records it that way, so the beat reads "partly done" and the flag does not come back (Sol 01a266df). */

export const PROGRESS_VERSION = 1;
export const progressKey = (buildId) => `gen2-assemble-progress:${buildId}`;

const TOL = 1.0;   // mm: a mark matches a part of the same node this close to its registered place
const BASE = new Set(['FootrailL', 'FootrailU', 'Foot', 'FootAdhesive', 'Rail', 'Bracket']);   // shared parts the units stand or hang on
const TOP = new Set(['CoverL', 'CoverU', 'CoverGlass', 'GlassTop']);                          // shared parts that rest on the units
const CABINET = new Set(['CabinetHinge', 'CabinetLatch', 'HingePin']);
const FRONTS = new Set(['Faceplate', 'Accent', 'Label', 'Handle', 'BackCover']);
const MOVES = ['settle', 'land', 'move'];
const ANCHORS = new Set(['Case', 'CaseExtender', 'Drawer']);
const CASE_TYPES = new Set(['Case', 'CaseExtender']);   // a step's main part (with a cabinet door and the shared parts)
const JOINTS = new Set(['Stopper', 'QuickLock']);               // hardware between units: it comes and goes with a neighbour
const HANG_MOUNTS = new Set(['wall', 'under-table']);
const r1 = (v) => Math.round(v * 10) / 10;

/* ---------- the plan: parts, units, support, steps and beats, from a manifest and its build record ---------- */
export function assemblyPlan(manifest, record) {
  const typeByNode = Object.fromEntries((manifest.parts || []).map((p) => [p.node, p.type]));
  const insts = (manifest.instances || []).filter((i) => !i.prop);
  const byId = new Map(insts.map((i) => [i.id, i]));
  const typeOf = (i) => i.type || typeByNode[i.node] || null;
  const mount = record.mount || manifest.mount || 'tabletop';
  const hangs = HANG_MOUNTS.has(mount);
  const pitch = (manifest.pitch && manifest.pitch.x) || 0, pitchY = (manifest.pitch && manifest.pitch.y) || 56;
  const gb = (record.gridH || 0) * 2;

  // units, and which index each case id carries (main.js caseOwnerMap: cases sort by row from the bottom, then column)
  // m: the unit's edge nearest the mount, in half-rows from it (a tabletop's floor at the grid's bottom, a hanging
  // build's rail or bracket at its top; settle.js pulls every unit there)
  const placed = (record.placed || []).map((u) => ({ id: u.id, x: u.x, y: u.y, w: u.w, hh: u.hh, fill: u.fill || null, rowIdx: gb - (u.y + u.hh), m: hangs ? u.y : gb - (u.y + u.hh) }));
  const minCol = placed.length ? Math.min(...placed.map((u) => u.x)) : 0;
  const caseOwner = new Map([...placed].sort((a, b) => a.rowIdx - b.rowIdx || (a.x - minCol) - (b.x - minCol)).map((u, k) => [k, u.id]));
  const unitOf = (i, hops = 0) => {
    if (!i || hops > 4) return null;
    if (i.owner != null) return i.owner;
    if (i.rides) return unitOf(byId.get(i.rides), hops + 1);
    if (typeof i.stopperKey === 'string') { const n = +i.stopperKey.split(':')[0]; if (Number.isFinite(n)) return n; }
    const m = /^case(\d+)$/.exec(i.id) || /^ql(\d+)[LR]$/.exec(i.id);
    if (m) { const id = caseOwner.get(+m[1]); return id == null ? null : id; }
    return null;
  };
  // a drawer or a cabinet door, with the parts riding it, is one beat (Sol 01a266d2: never grouped by unit, or two
  // drawers in one case would check off together)
  const isDoor = (i) => typeOf(i) === 'Faceplate' && !i.rides;
  const carrierOf = (i, hops = 0) => {
    if (!i || hops > 4) return null;
    if (typeOf(i) === 'Drawer' || isDoor(i)) return i.id;
    return i.rides ? carrierOf(byId.get(i.rides), hops + 1) : null;
  };

  const units = new Map(placed.map((u) => [u.id, { ...u, caseId: null, caseNode: null, casePos: null }]));
  for (const i of insts) if (typeOf(i) === 'Case') { const u = units.get(unitOf(i)); if (u && !u.caseId) Object.assign(u, { caseId: i.id, caseNode: i.node, casePos: i.pos }); }

  const parts = new Map();
  for (const i of insts) {
    const unit = unitOf(i), t = typeOf(i), carrier = carrierOf(i);
    let stage;
    if (unit == null) stage = TOP.has(t) ? 'top' : 'base';
    else if (carrier) stage = typeOf(byId.get(carrier)) === 'Drawer' ? (FRONTS.has(t) ? 'fronts' : 'drawers') : 'cabinets';
    else if (CABINET.has(t) || ((t === 'Magnet' || t === 'Screw') && units.get(unit)?.fill === 'cabinet')) stage = 'cabinets';
    else stage = 'cases';
    parts.set(i.id, { id: i.id, node: i.node, pos: i.pos, type: t, unit, carrier, stage, shared: unit == null, mountPart: unit == null && (BASE.has(t) || (t === 'Screw' && !i.rides)) });
  }

  const support = supportGraph([...units.values()]);
  const steps = stepsOf(manifest, parts, units, support, hangs, record);
  return { mount, hangs, pitch, pitchY, parts, units, support, steps, typeOf };
}

/* who holds up whom: a tabletop unit stands on the units right under it, a hanging unit hangs from the units right above
   it - in both, B rests on A when B's mount-side edge is A's far edge (m counted from the mount) and their columns
   overlap. Returns Map<unitId, Set<unitId it holds up>>. */
export function supportGraph(units) {
  const holds = new Map(units.map((u) => [u.id, new Set()]));
  for (const a of units) for (const b of units) if (a !== b && a.x < b.x + b.w && b.x < a.x + a.w && b.m === a.m + a.hh) holds.get(a.id).add(b.id);
  return holds;
}

function stepsOf(manifest, parts, units, support, hangs, record) {
  const seen = new Map();   // part id -> how many beats it has been in, per tag kind
  const heldUp = new Set(); for (const s of support.values()) for (const id of s) heldUp.add(id);
  const firsts = { case: false, stacked: false, mixed: false, extender: false, stagger: false };
  const sameRowNeighbourDiffers = (u) => [...units.values()].some((v) => v !== u && v.hh !== u.hh && v.m === u.m && (v.x + v.w === u.x || u.x + u.w === v.x));
  return (manifest.steps || []).map((step, index) => {
    const entering = [], moving = [];
    let kind = null;
    for (const ph of step.phases || []) {
      for (const e of ph.enter || []) if (parts.has(e.id) && !entering.includes(e.id)) entering.push(e.id);
      for (const e of ph.fade || []) if (parts.has(e.id) && !entering.includes(e.id)) entering.push(e.id);
      for (const k of MOVES) {
        if (!ph[k]) continue;
        kind = kind || (k === 'move' ? (hangs ? 'hang' : 'move') : k);
        const ids = typeof ph[k] === 'string' ? (manifest.instances || []).filter((i) => i.stage === ph[k]).map((i) => i.id) : ph[k].map((m) => (typeof m === 'string' ? m : m.id));
        for (const id of ids) if (parts.has(id) && !moving.includes(id)) moving.push(id);
      }
    }
    const ids = entering.length ? entering : moving;
    const base = entering.length ? 'place' : (kind || 'move');
    // beats: a drawer with what rides it; otherwise a unit (a door and its hardware are its unit's); the shared parts
    let beats = new Map();
    for (const id of ids) {
      const p = parts.get(id);
      const n = seen.get(id + base) || 0; seen.set(id + base, n + 1);
      const tag = n ? base + (n + 1) : base;
      const drawer = p.carrier && parts.get(p.carrier).type === 'Drawer';
      const key = drawer ? 'c:' + p.carrier : p.unit != null ? 'u:' + p.unit : 's:' + p.stage;
      if (!beats.has(key)) beats.set(key, { key: `${index}:${key}`, unit: p.unit, carrier: drawer ? p.carrier : null, parts: [], tags: {}, anchor: null });
      const b = beats.get(key);
      b.parts.push(id); b.tags[id] = tag;
      if (!b.anchor && (ANCHORS.has(p.type) || p.shared || (p.type === 'Faceplate' && !p.carrier))) b.anchor = p;
    }
    /* small parts that come in beside a step's one main part join its beat: a case's stoppers are keyed to the case
       under it but go in as the case above lands, and the stoppers under the lower covers go in with the covers */
    const anchored = [...beats.values()].filter((b) => b.anchor);
    if (anchored.length === 1) for (const [k, b] of beats) if (!b.anchor) {
      for (const id of b.parts) { anchored[0].parts.push(id); anchored[0].tags[id] = b.tags[id]; }
      beats.delete(k);
    }
    const tally = {};
    for (const b of beats.values()) {
      if (b.anchor) b.stage = b.anchor.stage;
      else { const n = {}; for (const id of b.parts) n[parts.get(id).stage] = (n[parts.get(id).stage] || 0) + 1; b.stage = Object.entries(n).sort((x, y) => y[1] - x[1])[0][0]; }
      delete b.anchor;
      tally[b.stage] = (tally[b.stage] || 0) + b.parts.length;
      if (b.stage === 'drawers' && b.carrier) b.repeatGroup = 'drawers:' + parts.get(b.carrier).node;
      // a new kind of move gets its own full step: the first case, the first case on another unit, the first place two
      // heights meet, and the first case that takes an extender or a staggered wall top
      const u = units.get(b.unit);
      if (b.stage === 'cases' && u && base === 'place') {
        const marks = [];
        if (!firsts.case) marks.push('first-case');
        if (!firsts.stacked && heldUp.has(u.id)) marks.push('first-stacked');
        if (!firsts.mixed && sameRowNeighbourDiffers(u)) marks.push('first-mixed-heights');
        if (!firsts.extender && b.parts.some((id) => parts.get(id).type === 'CaseExtender')) marks.push('first-extender');
        if (!firsts.stagger && record.wallStagger && hangs && record.mount === 'wall' && !heldUp.has(u.id)) marks.push('first-staggered-top');
        for (const m of marks) firsts[{ 'first-case': 'case', 'first-stacked': 'stacked', 'first-mixed-heights': 'mixed', 'first-extender': 'extender', 'first-staggered-top': 'stagger' }[m]] = true;
        if (marks.length) b.newMove = marks;
      }
    }
    const stage = Object.keys(tally).length ? Object.entries(tally).sort((x, y) => y[1] - x[1])[0][0] : null;
    const rows = [...beats.values()].map((b) => units.get(b.unit)).filter(Boolean).map((u) => u.m);
    const row = rows.length ? Math.min(...rows) : null;
    const list = [...beats.values()];
    return { index, title: step.title, checklist: !!step.checklist, stage, row, kind: base,
      repeatGroup: stage === 'cases' && row != null ? `cases:row${row}` : null,
      newMove: list.some((b) => b.newMove), beats: list };
  });
}

/* ---------- progress ---------- */
export function emptyProgress() { return { v: PROGRESS_VERSION, frame: { units: {}, shared: [] }, done: [] }; }

function frameOf(plan) {
  const units = {};
  for (const u of plan.units.values()) units[u.id] = [u.x, u.m, u.w, u.hh, u.fill, u.caseNode, ...(u.casePos || [0, 0, 0])];
  const shared = [...plan.parts.values()].filter((p) => p.mountPart).map((p) => [p.node, ...p.pos]);
  return { units, shared };
}

/* a beat's parts checked off together at time t: a mark per part, with the beat's stage; a redo of a flagged beat clears
   its flag (the record must already be reconciled to this plan, as the UI does on arriving at Assemble) */
export function checkBeat(plan, record, beat, t) {
  const rec = record && record.v === PROGRESS_VERSION ? record : emptyProgress();
  const keep = rec.done.filter((e) => !beat.parts.some((id) => sameMark(plan, e, id, beat.tags[id])));
  const add = beat.parts.map((id) => { const p = plan.parts.get(id); return [p.node, ...p.pos, p.unit, t, beat.tags[id], 0, beat.stage, 0]; });
  return { v: PROGRESS_VERSION, frame: frameOf(plan), done: [...keep, ...add] };
}
export function uncheckBeat(plan, record, beat) {
  return { ...record, done: record.done.filter((e) => !beat.parts.some((id) => sameMark(plan, e, id, beat.tags[id]))) };
}
/* "still fine": the beat's flags cleared and its marks kept; a part it gained is recorded as seen, not done */
export function clearFlag(plan, record, beat) {
  const done = record.done.map((e) => (beat.parts.some((id) => sameMark(plan, e, id, beat.tags[id])) ? [...e.slice(0, 7), 0, e[8], e[9] || 0] : e));
  for (const id of beat.parts) if (!done.some((e) => sameMark(plan, e, id, beat.tags[id]))) { const p = plan.parts.get(id); done.push([p.node, ...p.pos, p.unit, 0, beat.tags[id], 0, beat.stage, 1]); }
  return { ...record, done };
}
function sameMark(plan, e, id, tag) {
  const p = plan.parts.get(id);
  return e[0] === p.node && e[6] === tag && Math.abs(e[1] - p.pos[0]) < TOL && Math.abs(e[2] - p.pos[1]) < TOL && Math.abs(e[3] - p.pos[2]) < TOL;
}

/* THE COMPARISON, run when the user comes back to Assemble. Returns the record re-expressed in the current build (flags
   kept), each beat's state, the count of marks whose part is gone with nothing in its place to flag, and the units the
   edit touched.

   UNITS ARE COMPARED BY PLACE, not by id ("progress names a part by its place in the build, not by unit"): a unit is
   unchanged when an identical unit (size, fill, case model) stood at the same place - its column, registered by the
   shift that lines up the most units, and its distance from the mount. So two identical units swapped are no change,
   and a stack of identical cases that dropped onto a removed one reads as one case fewer, which it physically is; a
   unit that moved to a place where nothing identical stood is changed (Sol 01a266d2). */
export function reconcile(plan, record) {
  const rec = record && record.v === PROGRESS_VERSION ? record : emptyProgress();
  const then = rec.frame && rec.frame.units ? rec.frame.units : {};
  const thenUnits = Object.entries(then).map(([id, a]) => ({ id: +id, x: a[0], m: a[1], w: a[2], hh: a[3], fill: a[4], caseNode: a[5], casePos: a.slice(6, 9) }));
  const nowUnits = [...plan.units.values()];
  const sig = (u, dx) => [u.x - dx, u.m, u.w, u.hh, u.fill, u.caseNode].join('|');
  const thenBySig = new Map(thenUnits.map((u) => [sig(u, 0), u]));

  // the column shift that lines up the most identical units (the generator centres x; columns have no physical anchor)
  const cands = [...new Set([0, ...thenUnits.filter((u) => plan.units.has(u.id)).map((u) => plan.units.get(u.id).x - u.x)])].sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
  // (a tie, as among identical units, goes to the shift that keeps the most units at their own ids, then the smallest)
  let tx = 0, best = [-1, -1];
  for (const c of cands) {
    const hits = nowUnits.filter((u) => thenBySig.has(sig(u, c)));
    const n = [hits.length, hits.filter((u) => thenBySig.get(sig(u, c)).id === u.id).length];
    if (n[0] > best[0] || (n[0] === best[0] && n[1] > best[1])) { best = n; tx = c; }
  }
  const nowBySig = new Map(nowUnits.map((u) => [sig(u, tx), u]));

  const seeds = new Set(), moved = new Set();
  for (const u of nowUnits) if (!thenBySig.has(sig(u, tx))) { seeds.add(u.id); if (then[u.id]) moved.add(u.id); }
  // a unit gone from its place unsettles what it held up there
  const thenHolds = supportGraph(thenUnits);
  for (const u of thenUnits) if (!nowBySig.has(sig(u, 0))) for (const id of thenHolds.get(u.id) || []) {
    const dep = thenUnits.find((v) => v.id === id), cur = dep && nowBySig.get(sig(dep, 0));
    if (cur) seeds.add(cur.id);
  }

  // the mm shift of the units that stayed (the column shift in mm, the 10 mm footrail lift and the like)
  const T = modeVec(nowUnits.filter((u) => u.casePos && thenBySig.has(sig(u, tx))).map((u) => u.casePos.map((v, k) => r1(v - thenBySig.get(sig(u, tx)).casePos[k]))));

  // a mount part that is gone or changed unsettles the units standing or hanging on it, across its width
  const shared = [...plan.parts.values()].filter((p) => p.shared);
  const near = (node, pos) => shared.some((p) => p.node === node && Math.abs(p.pos[0] - pos[0]) < TOL && Math.abs(p.pos[1] - pos[1]) < TOL && Math.abs(p.pos[2] - pos[2]) < TOL);
  const heldUp = new Set(); for (const s of plan.support.values()) for (const id of s) heldUp.add(id);
  const mountRow = nowUnits.filter((u) => !heldUp.has(u.id));
  for (const [node, ...pos] of (rec.frame && rec.frame.shared) || []) {
    const at = pos.map((v, k) => v + T[k]);
    if (near(node, at)) continue;
    const half = halfWidth(node, plan.pitch);
    for (const u of mountRow) if (u.casePos && Math.abs(u.casePos[0] - at[0]) < half + (u.w * plan.pitch) / 2) seeds.add(u.id);
  }
  const affected = closure(seeds, plan.support);

  // the marks: matched to today's parts, or rebound to the beat now in their place, or gone
  const beatOf = new Map(); for (const s of plan.steps) for (const b of s.beats) for (const id of b.parts) beatOf.set(id + '|' + b.tags[id], b);
  const all = [...plan.parts.values()];
  const claimed = new Set(), out = [], orphans = [];
  for (const e of rec.done) {
    const [node, x, y, z, unit, t, tag, flagged, stage, open] = e;
    const at = [x + T[0], y + T[1], z + T[2]];
    const hit = all.filter((p) => p.node === node && !claimed.has(p.id + '|' + tag) && beatOf.has(p.id + '|' + tag)
      && Math.abs(p.pos[0] - at[0]) < TOL && Math.abs(p.pos[1] - at[1]) < TOL && Math.abs(p.pos[2] - at[2]) < TOL)
      .sort((a, b) => (a.unit === unit ? 0 : 1) - (b.unit === unit ? 0 : 1))[0];
    if (!hit) { orphans.push({ e, at }); continue; }
    claimed.add(hit.id + '|' + tag);
    const flag = flagged || (hit.unit != null && affected.has(hit.unit)) || (hit.stage === 'top' && restsOnAffected(plan, hit, affected)) ? 1 : 0;
    out.push([hit.node, ...hit.pos, hit.unit, t, tag, open ? 0 : flag, stage, open ? 1 : 0]);
  }
  /* an orphan's beat is the one now in its place (Sol 01a266d2: never left to vanish or to flag forever): a shared
     part's, the shared beat of its stage and kind; a unit's part's, the beat of that stage and kind of the unit whose
     place covers it now (its old unit first: a side cover that came off as a neighbour went in flags its own case).
     That beat comes back flagged; with nothing in the place, the mark is counted as removed. */
  const PY = plan.pitchY / 2;   // mm per half-row
  // inside the unit's span; its own old unit also takes what sits just outside it (a side cover)
  const covers = (u, at, own) => u.casePos && Math.abs(at[0] - u.casePos[0]) <= (u.w * plan.pitch) / 2 + (own ? 40 : 0) && at[1] >= u.casePos[1] - 5 && at[1] < u.casePos[1] + u.hh * PY - 5;
  const beats = plan.steps.flatMap((s) => s.beats);
  let removed = 0;
  const rebound = new Set();
  for (const { e, at } of orphans) {
    const [, , , , unit, t, tag, , stage, open] = e;
    if (open) continue;   // a part seen but not done that is gone: nothing was built there
    const kind = tag.replace(/\d+$/, '');
    const ofKind = (b) => b.stage === stage && Object.values(b.tags).some((g) => g.replace(/\d+$/, '') === kind);
    let beat = null;
    if (unit == null) beat = beats.find((b) => b.unit == null && ofKind(b));
    else {
      const owners = nowUnits.filter((u) => covers(u, at, u.id === unit)).sort((a, b) => (a.id === unit ? -1 : b.id === unit ? 1 : Math.abs(a.casePos[0] - at[0]) - Math.abs(b.casePos[0] - at[0])));
      // the unit's beat of that stage nearest the mark's place (two drawers in one case are two beats; Sol 01a266df)
      const dist = (b) => Math.min(...b.parts.map((id) => { const q = plan.parts.get(id).pos; return Math.hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]); }));
      for (const u of owners) { beat = beats.filter((b) => b.unit === u.id && ofKind(b)).sort((a, b) => dist(a) - dist(b))[0] || null; if (beat) break; }
    }
    if (!beat) { removed++; continue; }
    if (rebound.has(beat.key)) continue;
    rebound.add(beat.key);
    for (const id of beat.parts) {
      const tg = beat.tags[id];
      if (claimed.has(id + '|' + tg)) { const m = out.find((o) => sameMark(plan, o, id, tg)); if (m && !m[9]) m[7] = 1; continue; }
      const p = plan.parts.get(id);
      claimed.add(id + '|' + tg);
      out.push([p.node, ...p.pos, p.unit, t, tg, 1, beat.stage, 0]);
    }
  }
  /* a checked beat that gained a part changed too (Sol 01a266df: a back cover added behind a checked faceplate): beats are
     checked whole, so a beat whose own parts are marked and that now has unmarked ones comes back flagged. Two kinds of
     gain stay "partly done" instead: a new unit's beat that only holds parts already in place under it (the stoppers of
     the case it lands on), and joint hardware that arrives with a new neighbour (the stoppers a case hung below brings
     into the case above it) - new work at the open end, not rework */
  for (const b of beats) {
    const marks = b.parts.map((id) => out.find((o) => sameMark(plan, o, id, b.tags[id])));
    if (marks.every(Boolean) || !marks.some(Boolean)) continue;   // every part known (done, or seen and still to do): nothing new
    const own = b.parts.some((id, k) => marks[k] && !marks[k][9] && plan.parts.get(id).unit === b.unit);
    const gainedOnlyJoints = b.parts.every((id, k) => marks[k] || JOINTS.has(plan.parts.get(id).type));
    if (own && !gainedOnlyJoints) for (const m of marks) if (m && !m[9]) m[7] = 1;
  }
  const next = { v: PROGRESS_VERSION, frame: frameOf(plan), done: out };
  return { record: next, beats: beatStates(plan, next), removed, affectedUnits: affected, movedUnits: moved };
}

/* each beat's state from a reconciled record: 'done', 'flagged' (done, check again), 'partial' or 'open' */
export function beatStates(plan, record) {
  const states = new Map();
  for (const s of plan.steps) for (const b of s.beats) {
    const marks = b.parts.map((id) => record.done.find((e) => sameMark(plan, e, id, b.tags[id])));
    const n = marks.filter((m) => m && !m[9]).length;   // a part seen but not done does not count as done
    // a flag wins: a changed beat that also gained a part is "check again", not "partly done"
    states.set(b.key, marks.some((m) => m && m[7]) ? 'flagged' : n === 0 ? 'open' : n < b.parts.length ? 'partial' : 'done');
  }
  return states;
}

/* ---------- helpers ---------- */
function modeVec(list) {
  if (!list.length) return [0, 0, 0];
  const n = new Map(); for (const v of list) { const k = v.join(','); n.set(k, (n.get(k) || 0) + 1); }
  const mag = (k) => k.split(',').reduce((s, v) => s + Math.abs(+v), 0);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || mag(a[0]) - mag(b[0]))[0][0].split(',').map(Number);
}
function closure(seeds, holds) {
  const out = new Set(seeds), todo = [...seeds];
  while (todo.length) for (const id of holds.get(todo.pop()) || []) if (!out.has(id)) { out.add(id); todo.push(id); }
  return out;
}
function halfWidth(node, pitch) { const m = /-(\d)W\b/.exec(node); return m ? (+m[1] * pitch) / 2 : pitch / 2; }
function restsOnAffected(plan, part, affected) {
  const half = halfWidth(part.node, plan.pitch);
  return [...affected].some((id) => { const u = plan.units.get(id); return u && u.casePos && Math.abs(u.casePos[0] - part.pos[0]) < half + (u.w * plan.pitch) / 2 && !(plan.support.get(id) || new Set()).size; });
}

/* ---------- folding repeated steps (stage 2, behind ?fold=1) ----------
   "Today a 20-drawer build adds about 20 near-identical steps" - in the code it is the CASES that repeat (one step per
   case; the drawers and faceplates are already one step each), so (the design session's answers, 2026-12-11):
   - cases fold by row: a run of case steps on one row becomes one step, each case a beat the user taps through, in
     build order, labelled with its size. A new kind of move always gets its own full step (the first case, the first
     case on another, the first place two heights meet, an extender, a staggered top), so it splits a run;
   - drawers fold by size: the Drawers step becomes one step per drawer size, each drawer a beat ("Drawer 7 of 12"),
     the first drawer of the build keeping the full demonstration; faceplates the same, by faceplate size.
   A folded step keeps every original phase (its `phases` are its beats' phases in order), so the stage's snap to "after
   step i" is unchanged; `beats` lets the player stop after each one. Every step, folded or not, carries `checks`: the
   plan's beats it checks off (stage 3) - a folded step's beats each carry their own. Returns a new steps array; the
   manifest's own is not touched. */
export function foldSteps(manifest, plan) {
  const steps = manifest.steps || [];
  const casesIn = (q) => q.beats.filter((b) => b.parts.some((id) => CASE_TYPES.has(plan.parts.get(id)?.type))).length;
  const caseRows = [...new Set(plan.steps.filter((p) => p.stage === 'cases' && p.row != null).map((p) => p.row))].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    const p = plan.steps[i];
    /* a step that places ONE case folds into its row, however its parts fall into beats: on a wall the top row's cases are
       each "Hang the covered top case" - the case, the top covers that go on it, and the stoppers of the case below it, three
       beats - and stayed eleven full steps on a 60-unit wall (Joey 2026-12-11: "60 drawers creates a ton of steps") */
    const foldable = (q) => q && q.stage === 'cases' && q.kind === 'place' && q.repeatGroup && !q.newMove && casesIn(q) === 1;
    if (foldable(p)) {
      let j = i + 1;
      while (j < steps.length && foldable(plan.steps[j]) && plan.steps[j].repeatGroup === p.repeatGroup) j++;
      if (j - i >= 2) { out.push(rowStep(steps.slice(i, j), caseRows.indexOf(p.row) + 1, plan.steps.slice(i, j))); i = j - 1; continue; }
    }
    if ((p.stage === 'drawers' || p.stage === 'fronts') && p.beats.length >= 2 && p.beats.every((b) => b.carrier)) { out.push(...sizeSteps(steps[i], p, plan, manifest)); continue; }
    out.push({ ...steps[i], checks: p.beats });
  }
  return out;
}
function rowStep(run, rowNo, planRun) {
  const beats = run.map((s, k) => ({ label: s.title, note: s.note || null, camera: s.camera, phases: s.phases || [], checks: planRun[k].beats }));
  return {
    title: `Row ${rowNo} · ${run.length} cases`,
    note: run[0].note || null,
    camera: run[0].camera,
    phases: run.flatMap((s) => s.phases || []),
    fold: { kind: 'row', unit: 'case', row: rowNo },
    beats,
    checks: beats.flatMap((b) => b.checks),
  };
}
const sizeOf = (node) => { const m = /(\d)W(?:-(\d+)H)?/.exec(node || ''); if (!m) return ''; const h = m[2] ? (m[2].length > 1 && m[2].startsWith('0') ? '0.' + m[2].slice(1) : m[2].length > 1 && m[2].endsWith('5') ? m[2].slice(0, -1) + '.5' : m[2]) : null; return h ? `${m[1]}W-${h}H` : `${m[1]}W`; };
function sizeSteps(step, p, plan, manifest) {
  const isDrawers = p.stage === 'drawers';
  const exists = new Set((manifest.instances || []).map((x) => x.id));
  // a drawer's display-only props (the K-cups standing in its insert) are in no plan beat: they ride with their drawer
  /* A FRONT GOES ON ITS DRAWER PULLED OUT (Joey, 2026-12-12: "the drawer never comes out and the faceplate slides down onto
     nothing before moving backwards"). The generator's first front pulls its drawer 40 mm out, builds the front above it,
     sets it down on the drawer and pushes the two home together. The drawer and its clip and magnet are no part of the
     front's beat, so cutting the step down to the beat's parts dropped both their moves. In a front's beat they move with it. */
  const riders = (b) => (isDrawers || !b.carrier ? [] : [b.carrier, ...[...plan.parts.values()].filter((q) => q.carrier === b.carrier).map((q) => q.id)]);
  const idsOf = (b) => new Set([...b.parts, ...riders(b), ...(manifest.instances || []).filter((x) => x.prop && x.rides === b.carrier).map((x) => x.id)]);
  /* A LATER DRAWER DOES WHAT THE FIRST DOES, FASTER (Joey, 2026-12-11: "the magnet clip, instead of attaching to the drawer it
     is just floating inside the case at the back and the drawer just slided back into it"). The generator demonstrates the
     magnet clip on the first drawer only - pulled out, clip and magnet on, pushed home - and fades the others' clips in where
     they end up, which was fine while every drawer landed at once and is wrong one drawer at a time. Each later drawer's beat
     replays the first one's phases with its own parts (the generator names a drawer's parts by its index: drw, dc, dm, ins,
     kc), entries at half time; a part the replay does not cover keeps its own phases. */
  const idx = (id) => { const m = /^drw(\d+)$/.exec(id || ''); return m ? m[1] : null; };
  const replay = (demo, from, to) => {
    if (from == null || to == null) return [];
    const map = (id) => id.replace(new RegExp(`^(drw|dc|dm|ins)${from}$`), `$1${to}`).replace(new RegExp(`^kc${from}_`), `kc${to}_`);
    const out = [];
    for (const ph of demo) {
      const q = {}; let has = false, named = false;
      for (const [k, v] of Object.entries(ph)) {
        const isIds = Array.isArray(v) && v.length && (typeof v[0] === 'string' || (v[0] && typeof v[0] === 'object' && 'id' in v[0]));
        if (!isIds) { if (k !== 'camera') q[k] = v; continue; }
        named = true;
        const kept = v.map((x) => (typeof x === 'string' ? map(x) : { ...x, id: map(x.id) })).filter((x) => exists.has(typeof x === 'string' ? x : x.id));
        if (kept.length) { q[k] = kept; has = true; }
      }
      if (named && has) { if (q.enter) q.pace = (q.pace || 1) * 0.5; out.push(q); }
    }
    return out;
  };
  const unit = isDrawers ? 'drawer' : 'faceplate';
  const keyOf = (b) => { const face = b.parts.map((id) => plan.parts.get(id)).find((q) => q.type === 'Faceplate'); return isDrawers ? plan.parts.get(b.carrier).node : (face ? face.node : plan.parts.get(b.carrier).node); };
  const groups = new Map();
  for (const b of p.beats) { const k = keyOf(b); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
  const first = p.beats[0];
  const many = groups.size > 1;
  const demo = phasesFor(step.phases || [], idsOf(first), true);
  const phasesOf = (b) => {
    if (b === first || !isDrawers) return phasesFor(step.phases || [], idsOf(b), b === first);
    const again = replay(demo, idx(first.carrier), idx(b.carrier));
    const covered = new Set(again.flatMap((ph) => Object.values(ph).filter(Array.isArray).flat().map((x) => (typeof x === 'string' ? x : x && x.id))));
    const rest = [...idsOf(b)].filter((id) => !covered.has(id));
    return again.concat(rest.length ? phasesFor(step.phases || [], new Set(rest), false) : []);
  };
  return [...groups.entries()].map(([key, beats], g) => {
    const list = beats.map((b, k) => ({ label: `${unit[0].toUpperCase() + unit.slice(1)} ${k + 1} of ${beats.length}`, note: null, camera: step.camera,
      phases: phasesOf(b), checks: [b] }));
    const size = sizeOf(key);
    return {
      title: many ? `${step.title} · ${size}` : step.title,
      note: g === 0 ? step.note : null,
      camera: step.camera,
      phases: list.flatMap((b) => b.phases),
      fold: { kind: 'size', unit, size },
      beats: list,
      checks: list.flatMap((b) => b.checks),
    };
  });
}
/* the phases of a step that touch these parts: each id list cut down to them; a phase that names no part (a camera move,
   a stage settling) goes with the first beat */
function phasesFor(phases, ids, first) {
  const out = [];
  for (const ph of phases) {
    const q = {}; let has = false, named = false;
    for (const [k, v] of Object.entries(ph)) {
      const isIds = Array.isArray(v) && v.length && (typeof v[0] === 'string' || (v[0] && typeof v[0] === 'object' && 'id' in v[0]));
      if (!isIds) { q[k] = v; continue; }
      named = true;
      const kept = v.filter((x) => ids.has(typeof x === 'string' ? x : x.id));
      if (kept.length) { q[k] = kept; has = true; }
    }
    if (has || (!named && first)) out.push(q);
  }
  return out;
}

/* ---------- the QuickLocks up close ---------- */
/* THE FIRST QUICKLOCK PAIR GOES IN UP CLOSE, ONE AT A TIME (Joey, 2026-12-12: "we are really zoomed out and quickly install
   them, i'd zoom in more and show how they press into place, plus there is a left and right"). The generator drops a pair in
   together, in one phase, from the step's view. The build's first such pair becomes: the camera comes in on the left wall's
   slot; the L arrives with its tag ("L · Left") and lines up over the slot; it slides in and the last QL_PRESS mm press home
   with a click; then the same on the right; then the camera goes back to the shot the step had (the last camera a phase
   before it set, or 'step', the step's own opening shot). Later pairs drop in as before.
   A pair is a phase that enters exactly one QuickLock-L and one QuickLock-R and nothing else, not `sync` (a case that slides
   in with its pair already fitted). It goes in where it went: the part enters at its old `at` + QL_LIFT and the two moves take
   QL_LIFT back off in the same step, so the step's after-state is unchanged. The parts a step brings in are the same, so the
   plan built from the generator's steps still describes these. The camera aims at where the part seats, found the way the
   player finds it (main.js basePos): its home, plus its stage's offset while that stage has not settled. */
const QL_H = 23.3;                   // mm, the QuickLock GLB's height (generate.js: its tab finishes flush with the case top)
const QL_LIFT = 28, QL_PRESS = 4;    // it lines up QL_LIFT above its seat (clear of the slot), slides in, then presses the last QL_PRESS mm
export function quickLockClose(manifest) {
  const steps = manifest.steps || [];
  const insts = new Map((manifest.instances || []).map((i) => [i.id, i]));
  const hand = (id) => ({ 'QuickLock-L': 'L', 'QuickLock-R': 'R' })[insts.get(id)?.node] || null;
  const settled = new Set();
  for (let s = 0; s < steps.length; s++) {
    const phases = steps[s].phases || [];
    let lastCam = null;
    for (let k = 0; k < phases.length; k++) {
      const ph = phases[k];
      if (ph.camera) lastCam = ph.camera;
      const hands = Array.isArray(ph.enter) && ph.enter.length === 2 && Object.keys(ph).every((key) => key === 'enter') ? ph.enter.map((e) => hand(e.id)) : null;
      if (hands && hands.includes('L') && hands.includes('R')) {
        const demo = [];
        for (const h of ['L', 'R']) {
          const e = ph.enter[hands.indexOf(h)], i = insts.get(e.id), at = e.at || [0, 0, 0];
          const off = i.stage && !settled.has(i.stage) && manifest.stages && manifest.stages[i.stage] ? manifest.stages[i.stage] : [0, 0, 0];
          const seat = [0, 1, 2].map((a) => i.pos[a] + off[a] + at[a] + (a === 1 ? QL_H / 2 : 0));
          demo.push(
            // from the outside of its wall, a little above: the slot in the wall's top and the case's front corner both show
            { camera: { t: h === 'L' ? -38 : 38, p: 50, target: [seat[0], seat[1] + 12, seat[2]], fitAround: 22 } },
            { enter: [{ ...e, at: [at[0], at[1] + QL_LIFT, at[2]], from: [0, 30, 0] }], tag: [{ id: e.id, text: h, sub: h === 'L' ? 'Left' : 'Right', side: h }] },
            { move: [{ id: e.id, by: [0, -(QL_LIFT - QL_PRESS), 0], hold: 300 }] },                 // lined up: in it goes
            { move: [{ id: e.id, by: [0, -QL_PRESS, 0], hold: 250, ease: 'press', dur: 560 }] },   // and the last few mm press home
          );
        }
        demo.push({ camera: lastCam || 'step', untag: true });
        const out = steps.slice();
        out[s] = { ...steps[s], phases: [...phases.slice(0, k), ...demo, ...phases.slice(k + 1)] };
        return out;   // the build's first pair only
      }
      for (const key of ['settle', 'land']) if (typeof ph[key] === 'string') settled.add(ph[key]);
    }
  }
  return steps;
}

/* ---------- the case's closure: said on the card, seen up close ---------- */
/* WHAT GOES IN THE CASE'S BACK WALL NOW (2026-12-25, the UI review). A case whose drawer closes on a magnet or a Push-Click
   latch takes a clip, or the latch, inside its back wall before the next case covers it. The generator says so in the note's
   later sentences ("unreachable after assembly, so now is the time"), which the card keeps behind "Need a hand?", and only on
   the build's first such case. This names it for whichever case a step (or a beat) brings in: 'magnet', 'pushclick' or null.
   The case-side parts are named by the case's index (generate.js: case3, mc3, pr3); a case that only MOVES here (a wall's
   "Hang the top case") had its closure fitted on the bench, a step earlier. */
export function closureDue(manifest, phases) {
  const has = new Set((manifest?.instances || []).map((i) => i.id));
  for (const ph of phases || []) for (const e of ph.enter || []) {
    const m = /^case(\d+)$/.exec(e.id); if (!m) continue;
    if (has.has(`mc${m[1]}`)) return 'magnet';
    if (has.has(`pr${m[1]}`)) return 'pushclick';
  }
  return null;
}
/* THE FIRST MAGNET CLIP GOES IN UP CLOSE (2026-12-25; Joey, December: "zoomed way too far out, so small actions like putting
   magnet clips in the back of a case are tiny"). The QuickLocks' treatment (quickLockClose): the camera comes in on the back
   wall's slot, from the front and above so the slot shows over the case's floor, the clip wears its name while it and its
   magnet go in, and then the camera goes back to the shot the step had. Only the build's first, and nothing a phase enters or moves is
   touched, so the step's after-state is the generator's. Push-Click has a close-up of its own (generate.js latchFit). */
const CLIP_H = 24;   // mm, about the clip's height: the shot aims at its middle
export function clipClose(manifest) {
  const steps = manifest.steps || [];
  const insts = new Map((manifest.instances || []).map((i) => [i.id, i]));
  const settled = new Set();
  for (let s = 0; s < steps.length; s++) {
    const phases = steps[s].phases || [];
    let lastCam = null;
    for (let k = 0; k < phases.length; k++) {
      const ph = phases[k];
      const e = !ph.sync && Array.isArray(ph.enter) ? ph.enter.find((x) => /^mc\d+$/.test(x.id)) : null;
      if (e) {
        const n = e.id.slice(2), own = new RegExp(`^m[cg]${n}$`);
        const touches = (q) => ['enter', 'move'].some((key) => (q[key] || []).some((x) => own.test(typeof x === 'string' ? x : x.id)));
        let end = k; while (end + 1 < phases.length && touches(phases[end + 1])) end++;
        const i = insts.get(e.id), at = e.at || [0, 0, 0];
        const off = i.stage && !settled.has(i.stage) && manifest.stages && manifest.stages[i.stage] ? manifest.stages[i.stage] : [0, 0, 0];
        // its seat: an `at` that a later move of its own takes back (35 above the slot) is a stop on the way, not where it lands
        const back = phases.slice(k, end + 1).flatMap((q) => q.move || []).filter((m) => m.id === e.id).reduce((v, m) => v.map((x, a) => x + (m.by ? m.by[a] : 0)), [0, 0, 0]);
        const seat = [0, 1, 2].map((a) => i.pos[a] + off[a] + at[a] + back[a]);
        // under a table the case stands out front, but a 240 or 270 is longer than that gap: its back wall is still under the rail
        const rails = [...insts.values()].filter((x) => /^UnderTableRail_/.test(x.node)).map((x) => ({ id: x.id }));
        const demo = [
          { camera: { t: 20, p: 46, target: [seat[0], seat[1] + CLIP_H / 2 + 8, seat[2]], fitAround: 40 } },
          { ...ph, tag: [{ id: e.id, text: 'Magnet clip', side: 'R' }], ...(rails.length ? { ghost: rails } : {}) },   // one tag for the pair: the magnet goes into the clip, which keeps the highlight
          ...phases.slice(k + 1, end + 1),
          // back to the step's shot, unless the generator's next phase sets a shot of its own
          { wait: 500 },   // a moment on the clip in its slot: most mounts bring it in seated, with no travel to watch
          phases[end + 1] && phases[end + 1].camera ? { untag: true, ...(rails.length ? { solid: rails } : {}) } : { camera: lastCam || 'step', untag: true, ...(rails.length ? { solid: rails } : {}) },
        ];
        const out = steps.slice();
        // straight on from the QuickLocks' close-up: their pull-back just before this would swing out only to come back in
        const before = phases.slice(0, k), last = before[before.length - 1];
        if (last && last.untag && last.camera && Object.keys(last).length === 2) before[before.length - 1] = { untag: true };
        out[s] = { ...steps[s], phases: [...before, ...demo, ...phases.slice(end + 1)] };
        return out;   // the build's first clip only
      }
      if (ph.camera) lastCam = ph.camera;
      for (const key of ['settle', 'land']) if (typeof ph[key] === 'string') settled.add(ph[key]);
    }
  }
  return steps;
}

/* ---------- the first front up close ---------- */
/* THE FIRST FRONT IS SHOT ON THE PART GOING ON (Joey, 2026-12-23: the handle went on "while the view was very zoomed out", and
   the camera has to go round to the back for the M3 screws). The generator's demo has the shots, sized for the old viewer by a
   sphere round the plate: beside the planner's panels a 2W front filled a quarter of the picture, the two screws were specks on
   screen for under a second, and the way home was the step's whole-build shot, flown in a straight line through the case. In
   the planner the same demo, at the generator's own angles:
     - the plate (and the handle with it) fills the free view while the front is dressed;
     - round to the back (`arc`: the camera goes round, not through), close on the two screws; they go in at half speed and the
       shot rests a moment on them (`wait`); a back cover then gets the whole plate again;
     - back round to the front with the build still away, onto the shot the step opened on ('step'), and then the build returns.
   `fitParts` names what a shot is fitted to and `at` where those parts hover (main.js phaseCam); `tight` on the step's camera
   fits the step's own shot, and each later front's, closer round the front (main.js frameCam). Nothing a phase enters or moves
   is touched, so the step's after-state is the generator's. */
export function frontClose(manifest) {
  const steps = manifest.steps || [];
  const has = new Set((manifest.instances || []).map((i) => i.id));
  for (let s = 0; s < steps.length; s++) {
    const phases = steps[s].phases || [];
    const k = phases.findIndex((ph, n) => ph.vanish === true && ph.camera && /^fp\d+$/.test(phases[n + 1]?.enter?.[0]?.id || ''));
    if (k < 0) continue;
    const plate = phases[k + 1].enter[0], i = plate.id.slice(2), at = plate.at || [0, 0, 0];
    const end = phases.findIndex((ph, n) => n > k && ph.appear);
    if (end < 0) return steps;
    const screws = [0, 1].map((n) => `hs${i}_${n}`).filter((id) => has.has(id));
    const shot = (cam, fitParts, pad) => ({ ...cam, fitParts, at, pad });
    const enters = (ph, id) => (ph.enter || []).some((e) => e.id === id);
    const out = phases.slice(0, k);
    let behind = null;   // the generator's camera behind the plate, once the demo has gone round
    for (const ph of phases.slice(k, end)) {
      if (ph.vanish) out.push({ ...ph, camera: shot(ph.camera, [plate.id], 1.15) });
      else if (ph.camera) { behind = ph.camera; out.push({ ...ph, camera: shot(ph.camera, screws.length ? screws : [plate.id], screws.length ? 2.4 : 1.15), arc: true }); }
      else if (screws.length && enters(ph, screws[0])) out.push({ ...ph, pace: 2 }, { wait: 500 });
      else if (behind && screws.length && enters(ph, `bc${i}`)) out.push({ camera: shot(behind, [plate.id], 1.15) }, ph);
      else out.push(ph);
    }
    const { camera, ...appear } = phases[end];
    if (behind) out.push({ camera: 'step', arc: true }, appear);
    else out.push({ ...appear, camera: 'step' });
    const list = steps.slice();
    list[s] = { ...steps[s], camera: { ...steps[s].camera, tight: true }, phases: [...out, ...phases.slice(end + 1)] };
    return list;   // one demo in a build: the first front
  }
  return steps;
}

/* ---------- check-offs on the steps the player shows (stage 3) ---------- */
/* one state from the plan beats a step or beat checks off: 'flagged' if any is, 'done' if all are, 'open' if none is
   started, else 'partial' (a step with nothing to check off is 'none') */
export function checkState(states, checks) {
  if (!checks || !checks.length) return 'none';
  const s = checks.map((b) => states.get(b.key) || 'open');
  if (s.includes('flagged')) return 'flagged';
  if (s.every((x) => x === 'done')) return 'done';
  if (s.every((x) => x === 'open')) return 'open';
  return 'partial';
}
/* "Next up is simply the first unchecked beat": { step, beat } in the shown steps (beat null on a step without beats),
   or null when everything is checked off */
export function nextUp(steps, states) {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.checklist) continue;
    if (s.beats) { const k = s.beats.findIndex((b) => !['done', 'none'].includes(checkState(states, b.checks))); if (k >= 0) return { step: i, beat: k }; continue; }
    if (!['done', 'none'].includes(checkState(states, s.checks))) return { step: i, beat: null };
  }
  return null;
}
/* check off (or take back) the plan beats of a shown step or beat in one go, at time t */
export function checkOff(plan, record, checks, t) { return (checks || []).reduce((r, b) => checkBeat(plan, r, b, t), record); }
export function takeBack(plan, record, checks) { return (checks || []).reduce((r, b) => uncheckBeat(plan, r, b), record); }
export function stillFine(plan, record, checks) { return (checks || []).reduce((r, b) => clearFlag(plan, r, b), record); }
