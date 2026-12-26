/* THE ASSEMBLY PLAN AND ITS SAVED PROGRESS (stage 1 of the Assemble redesign, 2026-12-11): js/rules/assembly-plan.js.
   Real manifests from the generator, every beat checked off, then an edit, then what the comparison flags. Joey's rules
   (the design session's answers): adding at the open end affects nothing; a checked step whose own parts changed, or that
   rests on one that did, comes back "check again"; a unit that moved when the build settled counts as changed; flags
   stay until cleared; one beat per case and per drawer. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { generateManifest } = await import(new URL('../js/generate.js', import.meta.url).href);
const P = await import(new URL('../js/rules/assembly-plan.js', import.meta.url).href);

const record = (o = {}) => ({ mount: 'tabletop', length: 185, printer: 'xl', faceStyle: 'edgelabel', handleStyle: 'deco', doorStyle: 'essential',
  wallStagger: false, backCover: false, feet: 'tpu', removedStoppers: [], sideCovers: true, gridW: 6, gridH: 2, nextId: 20, placed: [], ...o });
const unit = (id, x, y, w = 2, hh = 2, fill = 'decor') => ({ id, x, y, w, hh, fill, shelves: 0 });
const planOf = (rec) => P.assemblyPlan(generateManifest(rec).manifest, rec);
const allBeats = (plan) => plan.steps.flatMap((s) => s.beats);
const checkAll = (plan, t = 1000) => allBeats(plan).reduce((r, b) => P.checkBeat(plan, r, b, t), P.emptyProgress());
const flaggedUnits = (plan, res) => [...new Set(allBeats(plan).filter((b) => res.beats.get(b.key) === 'flagged').map((b) => b.unit))].sort();
const states = (res) => [...res.beats.values()].reduce((n, s) => ({ ...n, [s]: (n[s] || 0) + 1 }), {});

// a 2x2 tabletop of 2W-1H drawers: units 1, 2 on the top row (y 0), 3, 4 on the bottom row (y 2)
const square = () => [unit(1, 0, 0), unit(2, 2, 0), unit(3, 0, 2), unit(4, 2, 2)];

test('the plan: stages, one beat per case and per drawer, rows from the mount, and the new kinds of move', () => {
  const plan = planOf(record({ placed: square() }));
  const cases = plan.steps.filter((s) => s.stage === 'cases');
  assert.ok(cases.length >= 4, `a case step per unit (${plan.steps.map((s) => s.stage).join(' ')})`);
  for (const s of cases) assert.equal(s.beats.filter((b) => b.unit != null).length, 1, `${s.title}: one unit's beat`);
  const drawers = plan.steps.find((s) => s.stage === 'drawers');
  assert.equal(drawers.beats.length, 4, 'one beat per drawer');
  assert.ok(drawers.beats.every((b) => b.carrier && b.repeatGroup === 'drawers:' + plan.parts.get(b.carrier).node), 'drawer beats carry their size group');
  const fronts = plan.steps.find((s) => s.stage === 'fronts');
  assert.equal(fronts.beats.length, 4, 'one beat per faceplate, with its accent and label');
  assert.ok(plan.steps.some((s) => s.stage === 'base'), 'the footrails and feet are a base stage');
  assert.ok(plan.steps.some((s) => s.stage === 'top'), 'the covers are a top stage');
  // rows count from the floor on a tabletop: the bottom row is 0
  assert.equal(plan.units.get(3).m, 0); assert.equal(plan.units.get(1).m, 2);
  assert.deepEqual([...plan.support.get(3)], [1], 'the bottom-left case holds up the one above it');
  const marks = cases.flatMap((s) => s.beats).flatMap((b) => b.newMove || []);
  assert.ok(marks.includes('first-case') && marks.includes('first-stacked'), `new kinds of move: ${marks}`);
});

test('nothing changed: every checked beat stays done, nothing flagged, nothing removed', () => {
  const rec = record({ placed: square() }), plan = planOf(rec);
  const res = P.reconcile(plan, checkAll(plan));
  assert.deepEqual(states(res), { done: allBeats(plan).length });
  assert.equal(res.removed, 0);
});

test('a refresh mid-row resumes there: a checked beat is done and the rest open; unchecking takes it back', () => {
  const rec = record({ placed: square() }), plan = planOf(rec);
  const drawers = plan.steps.find((s) => s.stage === 'drawers');
  let r = P.checkBeat(plan, P.emptyProgress(), drawers.beats[0], 5);
  const res = P.reconcile(plan, JSON.parse(JSON.stringify(r)));   // as it comes back out of localStorage
  assert.equal(res.beats.get(drawers.beats[0].key), 'done');
  assert.equal(res.beats.get(drawers.beats[1].key), 'open');
  r = P.uncheckBeat(plan, res.record, drawers.beats[0]);
  assert.equal(P.beatStates(plan, r).get(drawers.beats[0].key), 'open');
});

test('adding at the open end affects nothing but what physically comes off: a column either side, a case on top', () => {
  const base = record({ placed: square() }), plan0 = planOf(base), done = checkAll(plan0);
  const of = (plan, res, pick) => allBeats(plan).filter(pick).map((b) => res.beats.get(b.key));
  const old = (b) => [1, 2, 3, 4].includes(b.unit);
  // right: two more units at x 4. The lower footrails are staggered by half a case, so the 1W end piece under unit 4
  // becomes a 2W bridge to the new column (generate.js), and units 2 and 4 lose their right side covers: unit 4 has to
  // come up off the rail, with unit 2 on it - both "check again". The far column stays done.
  const planR = planOf(record({ placed: [...square(), unit(5, 4, 0), unit(6, 4, 2)] })), resR = P.reconcile(planR, done);
  assert.ok(of(planR, resR, (b) => [1, 3].includes(b.unit)).every((s) => s === 'done'), `right: the far column stays done (${flaggedUnits(planR, resR)})`);
  assert.deepEqual(of(planR, resR, (b) => [2, 4].includes(b.unit) && b.stage === 'cases'), ['flagged', 'flagged'], 'right: the two cases by the new column');
  // left: the old units move to x 2 and 4 in the store, and every generated x shifts; units 1 and 3 lose their left covers
  const planL = planOf(record({ placed: [unit(5, 0, 0), unit(6, 0, 2), ...square().map((u) => ({ ...u, x: u.x + 2 }))] })), resL = P.reconcile(planL, done);
  assert.deepEqual([...resL.movedUnits], [], 'no unit counts as moved');
  assert.ok(of(planL, resL, (b) => [2, 4].includes(b.unit)).every((s) => s === 'done'), `left: the far column stays done (${flaggedUnits(planL, resL)})`);
  // on top: a 2W case over the left column; the covers over it change (the top stage), nothing under it is affected
  const planU = planOf(record({ gridH: 3, placed: [...square().map((u) => ({ ...u, y: u.y + 2 })), unit(5, 0, 0)] })), resU = P.reconcile(planU, done);
  assert.deepEqual([...resU.movedUnits], [], 'a taller grid moves nothing on a tabletop');
  assert.ok(of(planU, resU, (b) => old(b) && b.stage !== 'top').every((s) => s === 'done'), `on top: the old units' beats stay done (${flaggedUnits(planU, resU)})`);
});

test('a unit that moved where nothing identical stood counts as changed, with what it holds up (Sol 01a266d2: the stack that dropped)', () => {
  // a 1H, a 1.5H and a 1H stacked, only the cases checked; removing the bottom one drops the two above it to places
  // where nothing of their size stood
  const stack = record({ gridW: 2, gridH: 4, placed: [unit(1, 0, 1), unit(2, 0, 3, 2, 3), unit(3, 0, 6)] });
  const plan0 = planOf(stack);
  const done = allBeats(plan0).filter((b) => b.stage === 'cases').reduce((r, b) => P.checkBeat(plan0, r, b, 1), P.emptyProgress());
  const plan1 = planOf(record({ gridW: 2, gridH: 4, placed: [unit(1, 0, 3), unit(2, 0, 5, 2, 3)] }));   // settled: both dropped
  const res = P.reconcile(plan1, done);
  assert.deepEqual([...res.movedUnits].sort(), [1, 2]);
  assert.deepEqual(flaggedUnits(plan1, res).filter((u) => u != null), [1, 2], 'both survivors come back "check again" (and the cover on them)');
});

test('a stack of identical cases that dropped onto a removed one is one case fewer, which it physically is', () => {
  const plan0 = planOf(record({ gridW: 2, gridH: 3, placed: [unit(1, 0, 0), unit(2, 0, 2), unit(3, 0, 4)] }));
  const done = allBeats(plan0).filter((b) => b.stage === 'cases').reduce((r, b) => P.checkBeat(plan0, r, b, 1), P.emptyProgress());
  const plan1 = planOf(record({ gridW: 2, gridH: 3, placed: [unit(1, 0, 2), unit(2, 0, 4)] }));
  const res = P.reconcile(plan1, done);
  assert.deepEqual(flaggedUnits(plan1, res), [], 'nothing to check again');
  assert.ok(res.removed > 0, 'the top case\'s marks are counted as removed');
});

test('a changed unit flags its own beats and everything resting on it, and nothing beside it', () => {
  const plan0 = planOf(record({ placed: square() })), done = checkAll(plan0);
  // the bottom-left unit becomes a shelf of the same size
  const plan1 = planOf(record({ placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 0, 2, 2, 2, 'shelf'), unit(4, 2, 2)] }));
  const res = P.reconcile(plan1, done);
  const f = flaggedUnits(plan1, res);
  assert.ok(f.includes(3) && f.includes(1), `the changed unit and the one on it: ${f}`);
  assert.ok(!f.includes(2) && !f.includes(4), `not the other column: ${f}`);
});

test('under a table, a case added below affects nothing; a changed top case flags what hangs from it', () => {
  const ut = (placed, gridH = 2) => record({ mount: 'under-table', length: 240, printer: 'coreone', gridH, placed });
  const plan0 = planOf(ut([unit(1, 0, 0), unit(2, 2, 0), unit(3, 0, 2)])), done = checkAll(plan0);
  assert.equal(plan0.units.get(1).m, 0, 'rows count down from the rail');
  const below = planOf(ut([unit(1, 0, 0), unit(2, 2, 0), unit(3, 0, 2), unit(4, 0, 4)], 3));
  const resB = P.reconcile(below, done);
  assert.deepEqual(flaggedUnits(below, resB).filter((u) => u != null), [], 'nothing flagged');
  const changed = planOf(ut([unit(1, 0, 0, 2, 3), unit(2, 2, 0), unit(3, 0, 3)], 3));   // the top-left case grows to 1.5H; 3 hangs lower
  const resC = P.reconcile(changed, done);
  const f = flaggedUnits(changed, resC);
  assert.ok(f.includes(1) && f.includes(3) && !f.includes(2), `the grown case and what hangs from it: ${f}`);
});

test('two identical units swapped are the same build: nothing flagged', () => {
  const plan0 = planOf(record({ placed: square() })), done = checkAll(plan0);
  const plan1 = planOf(record({ placed: [unit(2, 0, 0), unit(1, 2, 0), unit(3, 0, 2), unit(4, 2, 2)] }));
  const res = P.reconcile(plan1, done);
  assert.deepEqual(states(res), { done: allBeats(plan1).length });
});

test('a flag stays until it is cleared, and clearing one beat clears only that beat (Sol 01a266d2)', () => {
  const plan0 = planOf(record({ placed: square() })), done = checkAll(plan0);
  const plan1 = planOf(record({ placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 0, 2, 2, 2, 'shelf'), unit(4, 2, 2)] }));
  const res1 = P.reconcile(plan1, done);
  // coming back again with no further edit: the flags are still there
  const res2 = P.reconcile(plan1, JSON.parse(JSON.stringify(res1.record)));
  assert.deepEqual(flaggedUnits(plan1, res2), flaggedUnits(plan1, res1));
  const upper = allBeats(plan1).find((b) => b.unit === 1 && res2.beats.get(b.key) === 'flagged');
  const cleared = P.clearFlag(plan1, res2.record, upper);
  const st = P.beatStates(plan1, cleared);
  assert.equal(st.get(upper.key), 'done', '"still fine" clears it');
  assert.ok(allBeats(plan1).some((b) => b.unit === 3 && st.get(b.key) === 'flagged'), 'the changed unit stays flagged');
});

test('a mark whose unit is gone is counted as removed, never left dangling', () => {
  const plan0 = planOf(record({ placed: square() })), done = checkAll(plan0);
  const plan1 = planOf(record({ placed: [unit(1, 0, 0), unit(3, 0, 2), unit(4, 2, 2)] }));   // the top-right unit removed
  const res = P.reconcile(plan1, done);
  assert.ok(res.removed > 0, 'its marks are counted');
  assert.ok(!res.record.done.some((e) => e[4] === 2), 'and not kept');
  assert.deepEqual(flaggedUnits(plan1, res).filter((u) => [1, 3, 4].includes(u)), [], 'the units around it are untouched');
});

test('the saved record survives JSON and names parts by model and place, never by instance id', () => {
  const plan = planOf(record({ placed: square() })), rec = checkAll(plan);
  const back = JSON.parse(JSON.stringify(rec));
  assert.equal(back.v, P.PROGRESS_VERSION);
  assert.ok(back.done.every((e) => typeof e[0] === 'string' && e.slice(1, 4).every(Number.isFinite) && typeof e[6] === 'string'));
  assert.ok(!JSON.stringify(back).includes('"drw'), 'no instance ids');
  assert.equal(P.progressKey('abc'), 'gen2-assemble-progress:abc');
});

test('every build kind: each part is in a beat, each beat has a stage, and checking all off then coming back reads all done', () => {
  const STAGES = new Set(['base', 'cases', 'cabinets', 'drawers', 'fronts', 'top']);
  const builds = {
    'tabletop, mixed': record({ gridW: 6, gridH: 3, placed: [unit(1, 0, 0, 2, 2), unit(2, 2, 0, 1, 2, 'cabinet'), unit(3, 0, 2, 2, 4, 'shelf'), unit(4, 2, 2, 1, 4, 'cabinet'), unit(5, 3, 2, 2, 4)] }),
    'tabletop, one case, adhesive feet': record({ feet: 'adhesive', gridW: 2, gridH: 1, placed: [unit(1, 0, 0)] }),
    'wall': record({ mount: 'wall', gridW: 4, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0, 2, 2, 'cabinet'), unit(3, 0, 2), unit(4, 2, 2)] }),
    'wall, staggered': record({ mount: 'wall', wallStagger: true, gridW: 4, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 0, 2), unit(4, 2, 2)] }),
    'under-table': record({ mount: 'under-table', length: 240, printer: 'coreone', gridW: 5, gridH: 2, placed: [unit(1, 0, 0, 2, 3), unit(2, 2, 0, 1, 2, 'cabinet'), unit(3, 3, 0, 2, 2, 'cabinet')] }),
  };
  for (const [name, rec] of Object.entries(builds)) {
    const plan = planOf(rec);
    const inBeats = new Set(allBeats(plan).flatMap((b) => b.parts));
    const missing = [...plan.parts.keys()].filter((id) => !inBeats.has(id));
    assert.deepEqual(missing, [], `${name}: parts in no beat`);
    for (const b of allBeats(plan)) assert.ok(STAGES.has(b.stage), `${name}: ${b.key} has stage ${b.stage}`);
    for (const s of plan.steps) assert.ok(s.checklist ? !s.beats.length : s.beats.length > 0, `${name}: step ${s.index} "${s.title}" has ${s.beats.length} beats`);
    const res = P.reconcile(plan, JSON.parse(JSON.stringify(checkAll(plan))));
    assert.deepEqual(states(res), { done: allBeats(plan).length }, `${name}: all done after a round trip`);
  }
});

test('a checked beat that gains a part comes back flagged, not "partly done" (Sol 01a266df: a back cover behind a checked faceplate)', () => {
  const plan0 = planOf(record({ placed: square() })), done = checkAll(plan0);
  const plan1 = planOf(record({ placed: square(), backCover: true }));
  const res = P.reconcile(plan1, done);
  const fronts = allBeats(plan1).filter((b) => b.stage === 'fronts');
  assert.ok(fronts.length && fronts.every((b) => b.parts.some((id) => plan1.parts.get(id).type === 'BackCover')), 'each faceplate beat now has a back cover');
  assert.deepEqual([...new Set(fronts.map((b) => res.beats.get(b.key)))], ['flagged']);
  assert.ok(allBeats(plan1).filter((b) => b.stage === 'drawers' || b.stage === 'cases').every((b) => res.beats.get(b.key) === 'done'), 'the cases and drawers stay done');
});

test('"still fine" on a beat that gained a part keeps it partly done, and the flag does not come back (Sol 01a266df)', () => {
  const plan0 = planOf(record({ placed: square() })), done = checkAll(plan0);
  const plan1 = planOf(record({ placed: square(), backCover: true }));
  const res1 = P.reconcile(plan1, done);
  const front = allBeats(plan1).find((b) => b.stage === 'fronts');
  const ok = P.clearFlag(plan1, res1.record, front);
  assert.equal(P.beatStates(plan1, ok).get(front.key), 'partial', 'the back cover is still to do');
  const res2 = P.reconcile(plan1, JSON.parse(JSON.stringify(ok)));
  assert.equal(res2.beats.get(front.key), 'partial', 'coming back again: still partly done, not flagged');
  const redone = P.checkBeat(plan1, res2.record, front, 9);
  assert.equal(P.beatStates(plan1, redone).get(front.key), 'done', 'checking it off finishes it');
});

/* ---------- stage 2: folding ---------- */
const nine = () => record({ gridW: 8, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 4, 0), unit(4, 6, 0), unit(5, 0, 2), unit(6, 2, 2), unit(7, 4, 2), unit(8, 6, 2, 1, 2), unit(9, 7, 2, 1, 2)] });
const idsOf = (phases) => { const out = new Set(); for (const ph of phases) for (const v of Object.values(ph)) if (Array.isArray(v)) for (const x of v) if (typeof x === 'string' || (x && x.id)) out.add(typeof x === 'string' ? x : x.id); return out; };

test('folding: a row of cases becomes one step with a beat per case, after the step that starts a new kind of move', () => {
  const rec = nine(), m = generateManifest(rec).manifest, plan = P.assemblyPlan(m, rec), f = P.foldSteps(m, plan);
  assert.ok(f.length < m.steps.length, `${m.steps.length} -> ${f.length}`);
  const rows = f.filter((s) => s.fold && s.fold.kind === 'row');
  assert.deepEqual(rows.map((s) => s.beats.length), [4, 3], 'the bottom row after its first case, the top row after its first stacked case');
  assert.deepEqual(rows.map((s) => s.title), ['Row 1 · 4 cases', 'Row 2 · 3 cases']);
  assert.ok(rows[0].beats.some((b) => /1W-1H/.test(b.label)), 'each case labelled with its size');
  // the case that starts a new kind of move is a full step of its own, just before its row
  const k = f.indexOf(rows[0]);
  assert.ok(!f[k - 1].beats && /^Case 1 /.test(f[k - 1].title), `before the row: ${f[k - 1].title}`);
});

test('folding a wall: the top row\'s covered cases fold too, each a beat with its covers and the stoppers below (Joey 2026-12-11)', () => {
  const placed = Array.from({ length: 36 }, (_, k) => unit(k + 1, k % 12, Math.floor(k / 12) * 2, 1, 2));
  const rec = record({ mount: 'wall', gridW: 12, gridH: 6, nextId: 40, placed });
  const m = generateManifest(rec).manifest, plan = P.assemblyPlan(m, rec), f = P.foldSteps(m, plan);
  const covered = m.steps.filter((s) => /^Hang the covered top case/.test(s.title)).length;
  assert.ok(covered >= 10, `the wall's top row hangs its covered cases one step each before the fold (${covered})`);
  assert.equal(f.filter((s) => /^Hang the covered top case/.test(s.title)).length, 0, 'none left as a full step');
  const rows = f.filter((s) => s.fold && s.fold.kind === 'row');
  const top = rows.find((r) => r.beats.some((b) => /^Hang the covered top case/.test(b.label)));
  assert.ok(top && top.beats.length === covered, `the top row is one step with a beat per covered case (${top && top.beats.length})`);
  // each of its beats checks off all three: the case, its covers, the stoppers of the case below
  for (const b of top.beats) assert.ok(b.checks.length === 3 && b.checks.some((c) => c.stage === 'top'), `a beat checks the case, the covers and the stoppers (${b.checks.map((c) => c.stage)})`);
  // the steps that start a new kind of move stay whole
  assert.ok(f.some((s) => /^Cover the top case/.test(s.title) && !s.beats) && f.some((s) => /^Hang the top case on the pegs/.test(s.title) && !s.beats));
  // nothing lost: the folded steps bring in the same parts as before
  const ids = (list) => list.flatMap((s) => (s.phases || []).flatMap((ph) => (ph.enter || []).map((e) => e.id))).sort();
  assert.deepEqual(ids(f), ids(m.steps));
  assert.ok(f.length <= m.steps.length - covered + 1, `${m.steps.length} steps -> ${f.length}`);
});

test('folding: drawers and faceplates split by size, a beat per drawer, the first drawer keeping the demonstration', () => {
  const rec = nine(), m = generateManifest(rec).manifest, plan = P.assemblyPlan(m, rec), f = P.foldSteps(m, plan);
  const drawers = f.filter((s) => s.fold && s.fold.unit === 'drawer');
  assert.deepEqual(drawers.map((s) => [s.fold.size, s.beats.length]), [['2W-1H', 7], ['1W-1H', 2]]);
  assert.equal(drawers[0].beats[1].label, 'Drawer 2 of 7');
  // a later drawer does what the first does, faster (Joey: its magnet clip floated at the back of the case and the drawer slid
  // into it): pulled out, its clip onto it (not into the case), pushed home
  const b2 = drawers[0].beats[1], drw2 = b2.checks[0].carrier, clip = 'dc' + drw2.slice(3);
  assert.ok(b2.phases.some((ph) => (ph.move || []).some((x) => x.id === drw2)), 'the second drawer is pulled out and pushed home');
  assert.ok(b2.phases.filter((ph) => ph.enter).every((ph) => ph.pace === 0.5), 'at half time');
  if (m.instances.some((x) => x.id === clip)) assert.ok(b2.phases.some((ph) => (ph.enter || []).some((e) => e.id === clip && e.at)), 'its magnet clip goes onto the drawer');
  const fronts = f.filter((s) => s.fold && s.fold.unit === 'faceplate');
  assert.deepEqual(fronts.map((s) => s.beats.length), [7, 2]);
});

test('folding loses nothing: every part the steps brought in is still brought in, once, and nothing else moves', () => {
  for (const rec of [nine(), record({ placed: square() }), record({ mount: 'wall', gridW: 6, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 4, 0), unit(4, 0, 2), unit(5, 2, 2), unit(6, 4, 2)] }),
    record({ mount: 'under-table', length: 240, printer: 'coreone', gridW: 6, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 4, 0), unit(4, 0, 2), unit(5, 2, 2)] })]) {
    const m = generateManifest(rec).manifest, f = P.foldSteps(m, P.assemblyPlan(m, rec));
    const before = idsOf(m.steps.flatMap((s) => s.phases || [])), after = idsOf(f.flatMap((s) => s.phases || []));
    assert.deepEqual([...after].sort(), [...before].sort(), `${rec.mount}: the same parts`);
    for (const s of f) if (s.beats) assert.deepEqual(idsOf(s.phases), idsOf(s.beats.flatMap((b) => b.phases)), `${s.title}: its phases are its beats'`);
    assert.equal(f.filter((s) => s.checklist).length, 1, 'the overview stays one page');
  }
});

/* ---------- stage 3: check-offs on the shown steps ---------- */
test('check-offs on folded steps: next up moves beat by beat, a row reads partly done, an edit flags it, "still fine" clears it', () => {
  const rec = nine(), m = generateManifest(rec).manifest, plan = P.assemblyPlan(m, rec), steps = P.foldSteps(m, plan);
  assert.ok(steps.every((s) => s.checklist || s.beats || Array.isArray(s.checks)), 'every step knows what it checks off');
  let r = P.emptyProgress(), states = P.beatStates(plan, r);
  const first = P.nextUp(steps, states);
  assert.deepEqual(first, { step: 1, beat: null }, 'next up starts at step 1 (after the overview)');
  // check off everything before the first row, then the row's first case
  const row = steps.findIndex((s) => s.fold && s.fold.kind === 'row');
  for (let i = 1; i < row; i++) r = P.checkOff(plan, r, steps[i].checks, 1);
  r = P.checkOff(plan, r, steps[row].beats[0].checks, 2);
  states = P.beatStates(plan, r);
  assert.deepEqual(P.nextUp(steps, states), { step: row, beat: 1 }, 'next up is the row\'s second case');
  assert.equal(P.checkState(states, steps[row].checks), 'partial');
  assert.equal(P.checkState(states, steps[row].beats[0].checks), 'done');
  // taking it back
  assert.equal(P.checkState(P.beatStates(plan, P.takeBack(plan, r, steps[row].beats[0].checks)), steps[row].beats[0].checks), 'open');
  // the whole build checked, then the bottom-left case becomes a shelf: its steps come back flagged until "still fine"
  for (const s of steps) r = P.checkOff(plan, r, s.checks, 3);
  assert.equal(P.nextUp(steps, P.beatStates(plan, r)), null, 'nothing left');
  const rec2 = nine(); rec2.placed[4] = { ...rec2.placed[4], fill: 'shelf' };
  const m2 = generateManifest(rec2).manifest, plan2 = P.assemblyPlan(m2, rec2), steps2 = P.foldSteps(m2, plan2);
  const res = P.reconcile(plan2, JSON.parse(JSON.stringify(r)));
  const flagged = steps2.filter((s) => P.checkState(res.beats, s.checks) === 'flagged');
  assert.ok(flagged.length >= 1, 'an edited unit flags its steps');
  let r2 = res.record;
  for (const s of flagged) r2 = P.stillFine(plan2, r2, s.checks);
  const after = P.beatStates(plan2, r2);
  assert.ok(steps2.every((s) => P.checkState(after, s.checks) !== 'flagged'), '"still fine" clears every mark');
});

/* ---------- 2026-12-12: a front on its drawer pulled out; the QuickLocks up close ---------- */
test('a front goes on its drawer pulled out: the first front\'s beat moves the drawer (and its clip) 40 out and home (Joey 2026-12-12)', () => {
  const rec = nine(), m = generateManifest(rec).manifest, f = P.foldSteps(m, P.assemblyPlan(m, rec));
  const fronts = f.filter((s) => s.fold && s.fold.unit === 'faceplate');
  const b1 = fronts[0].beats[0], drw = b1.checks[0].carrier, n = drw.slice(3);
  const zOf = (id) => b1.phases.flatMap((ph) => (ph.move || []).filter((x) => x.id === id).map((x) => x.by[2]));
  assert.deepEqual(zOf(drw), [40, -40], 'the drawer comes out for its front and goes home with it');
  if (m.instances.some((x) => x.id === 'dc' + n)) assert.deepEqual(zOf('dc' + n), [40, -40], 'its magnet clip rides with it');
  assert.ok(!b1.checks[0].parts.includes(drw), 'the drawer is still no part of the front\'s check-off');
  const later = fronts.flatMap((s) => s.beats).filter((b) => b !== b1);
  assert.ok(later.every((b) => !b.phases.some((ph) => (ph.move || []).some((x) => /^drw/.test(x.id)))), 'a later front fades in on its drawer: no drawer moves');
});

test('the QuickLocks up close: the build\'s first pair goes in one at a time, L then R, tagged, lined up and pressed home; nothing else changes (Joey 2026-12-12)', () => {
  const recs = [record({ placed: square() }),
    record({ mount: 'wall', gridW: 6, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 4, 0), unit(4, 0, 2), unit(5, 2, 2), unit(6, 4, 2)] }),
    record({ mount: 'under-table', length: 240, printer: 'coreone', gridW: 6, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 4, 0), unit(4, 0, 2), unit(5, 2, 2)] })];
  const pairs = (steps) => steps.flatMap((s) => s.phases || []).filter((ph) => ph.enter && ph.enter.length === 2 && ph.enter.every((e) => /^ql/.test(e.id))).length;
  for (const rec of recs) {
    const m = generateManifest(rec).manifest, q = P.quickLockClose(m);
    const changed = q.map((s, i) => (s !== m.steps[i] ? i : -1)).filter((i) => i >= 0);
    assert.equal(changed.length, 1, `${rec.mount}: one step changes`);
    assert.equal(pairs(q), pairs(m.steps) - 1,`${rec.mount}: every later pair drops in as before`);
    const s = q[changed[0]], o = m.steps[changed[0]];
    const entered = (phs) => phs.flatMap((ph) => (ph.enter || []).map((e) => e.id)).sort();
    assert.deepEqual(entered(s.phases), entered(o.phases), `${rec.mount}: the same parts come in`);
    assert.deepEqual(s.phases.filter((ph) => ph.tag).map((ph) => ph.tag[0].text), ['L', 'R'], `${rec.mount}: L, then R`);
    for (const ph of s.phases.filter((p) => p.tag)) {
      const id = ph.tag[0].id, k = s.phases.indexOf(ph), inst = m.instances.find((x) => x.id === id);
      assert.equal(inst.node, ph.tag[0].text === 'L' ? 'QuickLock-L' : 'QuickLock-R', `${id}: its tag names its hand`);
      const cam = s.phases[k - 1].camera;
      assert.ok(cam && cam.fitAround <= 30 && Math.abs(cam.target[0] - inst.pos[0]) < 1, `${id}: the camera comes in on its slot first (${JSON.stringify(cam)})`);
      // it lands where it landed: its new stop plus its moves is the old stop
      const e = ph.enter[0], old = o.phases.flatMap((p) => p.enter || []).find((x) => x.id === id);
      const by = [s.phases[k + 1], s.phases[k + 2]].flatMap((p) => (p.move || []).filter((x) => x.id === id).map((x) => x.by));   // its two moves (an under-table case slides back later, with its pair)
      assert.deepEqual([0, 1, 2].map((a) => Math.round((e.at[a] + by.reduce((t, b) => t + b[a], 0)) * 1000) / 1000), (old.at || [0, 0, 0]).map((v) => Math.round(v * 1000) / 1000), `${id}: lands on its old stop`);
      assert.deepEqual(by.map((b) => b[1]), [-24, -4], `${id}: slid in, then pressed the last 4 mm`);
      assert.equal(s.phases.flatMap((p) => p.move || []).find((x) => x.id === id && x.by[1] === -4).ease, 'press');
    }
    const back = s.phases.find((ph) => ph.untag);
    assert.ok(back && back.camera, `${rec.mount}: the camera goes back to the step's shot, the tags go`);
    const beats = (plan) => plan.steps.map((st) => st.beats.map((b) => b.parts.join()).join('|'));
    assert.deepEqual(beats(P.assemblyPlan({ ...m, steps: q }, rec)), beats(P.assemblyPlan(m, rec)), `${rec.mount}: the plan reads it as the same step`);
  }
});

/* ---------- 2026-12-23: the first front up close ---------- */
test('the first front up close: the plate, round the back to its screws, then the back cover, and home with the build still away; nothing the step brings in or moves changes (Joey 2026-12-23)', () => {
  const cases = [['essential', false, true], ['chevron', true, true], ['edgelabel', true, false], ['classic', false, false]];   // family, back cover, screws
  for (const [faceStyle, backCover, screws] of cases) for (const mount of ['tabletop', 'wall', 'under-table']) {
    const what = `${faceStyle}${backCover ? ' + back cover' : ''}, ${mount}`;
    const rec = record({ faceStyle, backCover, mount, placed: square() }), m = generateManifest(rec).manifest, q = P.frontClose(m);
    const changed = q.map((s, i) => (s !== m.steps[i] ? i : -1)).filter((i) => i >= 0);
    assert.equal(changed.length, 1, `${what}: one step changes`);
    const s = q[changed[0]], o = m.steps[changed[0]];
    // the parts: every enter, move, fade and tag of the generator's, in its order, and nothing else
    const acts = (phs) => phs.flatMap((ph) => ['enter', 'move', 'fade'].flatMap((k) => (ph[k] || []).map((e) => [k, e])));
    assert.deepEqual(acts(s.phases), acts(o.phases), `${what}: the same parts come in and move the same way`);
    assert.equal(s.camera.tight, true, `${what}: the step's own shot is fitted close round the front`);
    assert.equal(o.camera.tight, undefined, 'the manifest it was given is not touched');
    const at = (fn) => s.phases.findIndex(fn), plate = o.phases.find((ph) => ph.enter).enter[0].id, i = plate.slice(2);
    const away = at((ph) => ph.vanish), back = at((ph) => ph.appear);
    assert.deepEqual(s.phases[away].camera.fitParts, [plate], `${what}: the stage clears onto the plate`);
    const shots = s.phases.slice(away, back + 1).filter((ph) => ph.camera).map((ph) => (ph.camera === 'step' ? 'step' : ph.camera.fitParts.join()));
    assert.deepEqual(shots, [plate, ...(screws ? [`hs${i}_0,hs${i}_1`] : []), ...(backCover ? [plate] : []), 'step'], `${what}: the shots in order`);
    if (screws) {
      const drive = at((ph) => (ph.enter || []).some((e) => e.id === `hs${i}_0`)), shot = s.phases[drive - 1];
      assert.ok(shot.arc && shot.camera.t > 90, `${what}: the camera has gone round behind before the screws go in`);
      assert.ok(s.phases[drive].pace > 1 && s.phases[drive + 1].wait > 0, `${what}: they go in slowly, and the shot rests on them`);
    }
    if (screws || backCover) assert.ok(s.phases[back - 1].camera === 'step' && s.phases[back - 1].arc && !s.phases[back].camera, `${what}: back round to the front before the build returns`);
    const beats = (plan) => plan.steps.map((st) => st.beats.map((b) => b.parts.join()).join('|'));
    assert.deepEqual(beats(P.assemblyPlan({ ...m, steps: q }, rec)), beats(P.assemblyPlan(m, rec)), `${what}: the plan reads it as the same step`);
    // folded, the first front keeps its shots and every later one its step's close camera
    const fronts = P.foldSteps({ ...m, steps: q }, P.assemblyPlan({ ...m, steps: q }, rec)).filter((x) => x.fold && x.fold.unit === 'faceplate');
    assert.equal(fronts[0].beats[0].phases.filter((ph) => ph.camera).length, shots.length, `${what}: the first front's beat keeps every shot`);
    assert.ok(fronts.every((x) => x.beats.every((b) => b.camera.tight)), `${what}: every front's beat is framed close`);
  }
  const shelf = generateManifest(record({ placed: [unit(1, 0, 2, 2, 2, 'shelf')] })).manifest;
  assert.equal(P.frontClose(shelf), shelf.steps, 'a build with no fronts is left as it is');
});

/* ---------- 2026-12-25: the case's closure, on the card and up close ---------- */
const closing = (placed, closure) => placed.map((p) => ({ ...p, closure }));
const kits = [
  ['tabletop', record({ placed: square() })],
  ['tabletop, one 4W case', record({ gridW: 4, gridH: 2, placed: [unit(1, 0, 2, 4), unit(2, 0, 0), unit(3, 2, 0)] })],
  ['wall', record({ mount: 'wall', gridW: 6, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 4, 0), unit(4, 0, 2), unit(5, 2, 2), unit(6, 4, 2)] })],
  ['under-table', record({ mount: 'under-table', length: 240, printer: 'coreone', gridW: 6, gridH: 2, placed: [unit(1, 0, 0), unit(2, 2, 0), unit(3, 4, 0), unit(4, 0, 2), unit(5, 2, 2)] })],
];

test('the closure is due on every step (or beat) that brings a case in, on every mount, and on no other', () => {
  for (const [what, base] of kits) for (const [closure, want] of [['magnet', 'magnet'], ['pushclick', 'pushclick'], ['none', null]]) {
    if (closure === 'pushclick' && base.mount === 'wall') continue;   // not for wall builds
    const rec = { ...base, placed: closing(base.placed, closure) }, m = generateManifest(rec).manifest;
    const shown = P.foldSteps(m, P.assemblyPlan(m, rec)).flatMap((s) => (s.beats ? s.beats.map((b) => b.phases) : [s.phases]));
    const due = shown.map((ph) => P.closureDue(m, ph)).filter(Boolean);
    assert.deepEqual([...new Set(due)], want ? [want] : [], `${what}, ${closure}: the kind`);
    assert.equal(due.length, want ? rec.placed.length : 0, `${what}, ${closure}: once for each case (${due.length})`);
  }
  assert.equal(P.closureDue(null, null), null, 'nothing to read: nothing due');
});

test('the first magnet clip up close: one step changes, the camera comes in on its slot, one tag, and nothing the step brings in or moves changes', () => {
  for (const [what, base] of kits) {
    const rec = { ...base, placed: closing(base.placed, 'magnet') }, m = generateManifest(rec).manifest;
    const from = { ...m, steps: P.quickLockClose(m) }, q = P.clipClose(from);
    const changed = q.map((s, i) => (s !== from.steps[i] ? i : -1)).filter((i) => i >= 0);
    assert.equal(changed.length, 1, `${what}: one step changes`);
    const s = q[changed[0]], o = from.steps[changed[0]];
    const acts = (phs) => phs.flatMap((ph) => ['enter', 'move', 'fade'].flatMap((k) => (ph[k] || []).map((e) => [k, e])));
    assert.deepEqual(acts(s.phases), acts(o.phases), `${what}: the same parts come in and move the same way`);
    const k = s.phases.findIndex((ph) => ph.tag && ph.tag[0].text === 'Magnet clip');
    assert.ok(k > 0, `${what}: the clip wears its name`);
    assert.equal(s.phases.filter((ph) => ph.tag && !/^[LR]$/.test(ph.tag[0].text)).length, 1, `${what}: one tag for the clip and its magnet`);
    const inst = m.instances.find((x) => x.id === s.phases[k].tag[0].id), cam = s.phases[k - 1].camera;
    assert.match(inst.node, /^MagnetClip/, `${what}: on the clip itself`);
    assert.ok(cam && cam.fitAround <= 45 && Math.abs(cam.target[0] - inst.pos[0]) < 1, `${what}: the camera comes in on its slot first (${JSON.stringify(cam)})`);
    const back = s.phases.slice(k).find((ph) => ph.untag);
    assert.ok(back, `${what}: the tag goes`);
    // under a table a 240 or 270 case still has its back wall under the rail out front: the rails are seen through while the clip goes in (2026-12-26)
    const rails = m.instances.filter((x) => /^UnderTableRail_/.test(x.node)).map((x) => x.id);
    assert.equal(rails.length > 0, base.mount === 'under-table', `${what}: rails under a table only`);
    assert.deepEqual([(s.phases[k].ghost || []).map((x) => x.id), (back.solid || []).map((x) => x.id)], [rails, rails], `${what}: the rails go see-through with the tag and come back solid with it`);
    const after = s.phases[s.phases.indexOf(back) + 1];
    assert.ok(back.camera || (after && after.camera), `${what}: and the camera leaves the slot`);
    assert.equal(s.phases.filter((ph) => ph.untag && ph.camera && s.phases[s.phases.indexOf(ph) + 1]?.camera).length, 0, `${what}: it never swings out only to come back in`);
    const beats = (plan) => plan.steps.map((st) => st.beats.map((b) => b.parts.join()).join('|'));
    assert.deepEqual(beats(P.assemblyPlan({ ...m, steps: q }, rec)), beats(P.assemblyPlan(m, rec)), `${what}: the plan reads it as the same step`);
  }
  const none = { ...kits[0][1], placed: closing(square(), 'none') }, m = generateManifest(none).manifest;
  assert.equal(P.clipClose(m), m.steps, 'a build with no clip is left as it is');
});
