/* The Colors list words each part by its type (js/workspaces/colors.js TYPE_LABEL, and TYPE_PLURAL for "All hinge pins · 4").
   A type missing from them showed its code name: the 2026-12-09 phone sweep found "HingePin", "KCup" and "GlassTop" in the
   list beside "Cabinet hinge" and "Door latch". The K-cups have no row since 2026-12-22: a prop (`prop: true`) is no part of the build. colors.js is not importable without a browser, so this reads both tables out
   of the source and checks them against every type the generator makes (an instance's `type:` and a parts-list row's
   add(node, label, type, ...)). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const colors = src('workspaces/colors.js'), gen = src('generate.js');

const table = (name) => {
  const m = new RegExp(`const ${name} = \\{([^}]*)\\};`).exec(colors);
  assert.ok(m, `${name} is found in colors.js`);
  return Object.fromEntries([...m[1].matchAll(/(\w+): '([^']*)'/g)].map((x) => [x[1], x[2]]));
};

const generatorTypes = () => {
  const types = new Set();
  for (const m of gen.matchAll(/\btype: '([A-Z]\w+)'(, prop: true)?/g)) if (!m[2]) types.add(m[1]);
  for (const m of gen.matchAll(/\badd\([^,]+, [^,]+, '([A-Z]\w+)'/g)) types.add(m[1]);
  return types;
};

test('every type the generator makes has a word in the Colors list, singular and plural', () => {
  const label = table('TYPE_LABEL'), plural = table('TYPE_PLURAL'), types = generatorTypes();
  assert.ok(types.size >= 25, `the generator's types are read (${types.size})`);
  for (const t of ['HingePin', 'GlassTop', 'Foot', 'Insert']) assert.ok(types.has(t), `${t} is among them`);
  assert.ok(/type: 'KCup', prop: true/.test(gen) && !types.has('KCup'), 'the K-cup is a prop, and no type of the list');
  assert.deepEqual([label.KCup, plural.KCup], [undefined, undefined], 'so it has no word there');
  const noLabel = [...types].filter((t) => !label[t]), noPlural = [...types].filter((t) => !plural[t]);
  assert.deepEqual(noLabel, [], 'a type with no TYPE_LABEL shows its code name in the list');
  assert.deepEqual(noPlural, [], 'a type with no TYPE_PLURAL reads "All hingepins" in the picker');
});

test('the two the sweep found that have a row read as words', () => {
  const label = table('TYPE_LABEL'), plural = table('TYPE_PLURAL');
  assert.deepEqual([label.HingePin, label.GlassTop], ['Hinge pin', 'Glass cutting board']);
  assert.deepEqual([plural.HingePin, plural.GlassTop], ['hinge pins', 'glass cutting boards']);
});

/* The left panel's part rows stand in four groups (the Colors mockup, 2026-12-22). A type in none of them would still show,
   at the end of Mounting & hardware, but nobody chose that place for it. */
test('every type the generator makes has its place in one group of the Colors panel, the groups in their order', () => {
  const src = /const PART_GROUPS = \[([\s\S]*?)\n\];/.exec(colors); assert.ok(src, 'PART_GROUPS is found in colors.js');
  const groups = [...src[1].matchAll(/id: '(\w+)', label: '([^']+)', types: \[([^\]]*)\]/g)].map((m) => ({ id: m[1], label: m[2], types: [...m[3].matchAll(/'(\w+)'/g)].map((x) => x[1]) }));
  assert.deepEqual(groups.map((g) => g.label), ['Faceplates & handles', 'Drawers & inserts', 'Cases & covers', 'Mounting & hardware']);
  const all = groups.flatMap((g) => g.types);
  assert.equal(new Set(all).size, all.length, 'no type in two groups');
  assert.ok(!all.includes('KCup'), 'a K-cup is a prop: no group has it');
  assert.deepEqual([...generatorTypes()].filter((t) => !all.includes(t)), [], 'a type with no group');
  const of = (t) => groups.find((g) => g.types.includes(t))?.id;
  assert.deepEqual(['Faceplate', 'ShelfInsert', 'BackCover', 'CabinetHinge', 'Foot', 'Magnet'].map(of), ['fronts', 'drawers', 'fronts', 'hardware', 'hardware', 'hardware']);
});
