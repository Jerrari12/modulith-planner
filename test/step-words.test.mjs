/* THE STEP CARD'S WORDS (the chat's re-test of 2026-12-13). N4: step titles printed a half height as the part files spell
   it, "2W-15H"; they read "2W-1.5H" now (generate.js H_TEXT). N5: the Assemble card shows a step note's FIRST SENTENCE and
   keeps the rest behind "Need a hand?" (assemble.js firstSentence), so every note leads with what to do; five led with a
   remark or an optional side task. Real manifests from the generator, plain node (the deploy's unit job has no packages). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const { generateManifest } = await import(new URL('../js/generate.js', import.meta.url).href);
const base = { length: 185, printer: 'xl', faceStyle: 'edgelabel', handleStyle: 'deco', doorStyle: 'essential', wallStagger: false, backCover: false,
  feet: 'tpu', removedStoppers: [], sideCovers: true, nextId: 30 };
const u = (id, x, y, w = 2, hh = 2, fill = 'decor') => ({ id, x, y, w, hh, fill, shelves: 0 });
const gen = (r) => { const out = generateManifest({ ...base, ...r }); assert.ok(out.manifest, `a manifest (${JSON.stringify(out.errors)})`); return out.manifest; };
// the card's own split (js/workspaces/assemble.js firstSentence)
const first = (t) => { const m = /^(.+?[.!?])\s+(?=[A-Z(])/.exec(t || ''); return m ? m[1] : (t || ''); };

test('a half-height case is titled 0.5H and 1.5H, never the file spelling 05H and 15H', () => {
  const builds = {
    tabletop: gen({ mount: 'tabletop', gridW: 4, gridH: 2, placed: [u(1, 0, 1, 2, 3), u(2, 2, 2, 2, 2), u(3, 0, 0, 2, 1), u(4, 2, 0, 2, 2)] }),
    wall: gen({ mount: 'wall', gridW: 4, gridH: 4, placed: [u(1, 0, 0, 2, 2), u(2, 2, 0, 2, 2), u(3, 0, 2, 2, 3), u(4, 2, 2, 2, 1)] }),
  };
  for (const [name, m] of Object.entries(builds)) {
    const titles = m.steps.map((s) => s.title);
    assert.ok(!titles.some((t) => /\dW-(05|15)H/.test(t)), `${name}: no file spelling (${titles.filter((t) => /\dW-\d+H/.test(t)).join(' | ')})`);
    assert.ok(titles.some((t) => /\dW-1\.5H/.test(t)), `${name}: the 1.5H case is titled so (${titles.join(' | ')})`);
    assert.ok(titles.some((t) => /\dW-0\.5H/.test(t)), `${name}: the 0.5H case is titled so`);
  }
  // the control: the part files keep their spelling
  assert.ok(builds.tabletop.instances.some((i) => /-2W-15H_Case$/.test(i.node)), 'the case file is still 185-2W-15H_Case');
});

test('every step note opens with what to do: the five that led with a remark lead with the action', () => {
  const REMARK = /^(The faceplate prints complete|Start at the bench ·|A single bottom case|Before a magnet-closure drawer|The hinges go on)/;
  // every official kit, generated now (the goldens are files: a generator change shows here first)
  const manifests = readdirSync(new URL('../builds/', import.meta.url)).filter((f) => f.endsWith('.json') && f !== 'index.json')
    .map((f) => [f, generateManifest(JSON.parse(readFileSync(new URL(`../builds/${f}`, import.meta.url), 'utf8')).build).manifest]).filter(([, m]) => m);
  assert.ok(manifests.length >= 20, `the kits are there (${manifests.length})`);
  const lone = gen({ mount: 'tabletop', gridW: 2, gridH: 2, placed: [u(1, 0, 1, 2, 3)] });
  const cabinet = gen({ mount: 'tabletop', gridW: 4, gridH: 2, placed: [u(1, 0, 0, 2, 4, 'cabinet'), u(2, 2, 2, 2, 2), u(3, 2, 0, 2, 2)] });
  manifests.push(['lone bottom case', lone], ['cabinet', cabinet]);
  for (const [name, m] of manifests) for (const s of m.steps.slice(1)) if (s.note) assert.doesNotMatch(first(s.note), REMARK, `${name} · ${s.title}: ${first(s.note)}`);
  // the new openings, where the card shows them
  const note = (m, re) => m.steps.find((s) => re.test(s.title))?.note || '';
  assert.match(first(note(lone, /^Bench: bottom case/)), /^Start at the bench: QuickLocks into the outer wall slots/);
  assert.match(first(note(cabinet, /^Cabinet hinge/)), /^Fit the hinges to the case first\./);
  const kit = manifests.find(([f]) => f === "185-wall-3w2h.json")[1];
  assert.match(first(note(kit, /^Drawers$/)), /^Slide each drawer in from the front - a magnet-closure drawer once its clip is in: snap a clip/, 'the clip still comes before its drawer, in the same sentence');
  assert.match(first(note(kit, /^Faceplates/)), /^Pop a drawer out about 40 mm/);
  assert.match(note(kit, /^Faceplates/), /The faceplate prints complete/, 'the remark stays, second');
});
