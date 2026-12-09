/* The Colors list words each part by its type (js/workspaces/colors.js TYPE_LABEL, and TYPE_PLURAL for "All hinge pins · 4").
   A type missing from them showed its code name: the 2026-12-09 phone sweep found "HingePin", "KCup" and "GlassTop" in the
   list beside "Cabinet hinge" and "Door latch". colors.js is not importable without a browser, so this reads both tables out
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
  for (const m of gen.matchAll(/\btype: '([A-Z]\w+)'/g)) types.add(m[1]);
  for (const m of gen.matchAll(/\badd\([^,]+, [^,]+, '([A-Z]\w+)'/g)) types.add(m[1]);
  return types;
};

test('every type the generator makes has a word in the Colors list, singular and plural', () => {
  const label = table('TYPE_LABEL'), plural = table('TYPE_PLURAL'), types = generatorTypes();
  assert.ok(types.size >= 25, `the generator's types are read (${types.size})`);
  for (const t of ['HingePin', 'KCup', 'GlassTop', 'Foot', 'Insert']) assert.ok(types.has(t), `${t} is among them`);
  const noLabel = [...types].filter((t) => !label[t]), noPlural = [...types].filter((t) => !plural[t]);
  assert.deepEqual(noLabel, [], 'a type with no TYPE_LABEL shows its code name in the list');
  assert.deepEqual(noPlural, [], 'a type with no TYPE_PLURAL reads "All hingepins" in the picker');
});

test('the three the sweep found read as words', () => {
  const label = table('TYPE_LABEL'), plural = table('TYPE_PLURAL');
  assert.deepEqual([label.HingePin, label.KCup, label.GlassTop], ['Hinge pin', 'K-cup', 'Glass cutting board']);
  assert.deepEqual([plural.HingePin, plural.KCup, plural.GlassTop], ['hinge pins', 'K-cups', 'glass cutting boards']);
});
