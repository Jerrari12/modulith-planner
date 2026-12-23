/* THE FILAMENT CATALOG'S SHAPE, AND THE ONE INVARIANT EVERYTHING KEYS ON.
 *
 * `filament-db.js` moved out of main.js on 2026-09-05 so the Filament Material
 * Lab could read it. Nothing checked the catalog itself before that - the tests
 * that touch it check what PRESETS do WITH it - so the invariants its own header
 * states were asserted only in prose.
 *
 * ⚠ `label` UNIQUENESS IS LOAD-BEARING, NOT TIDINESS. It is the identity key
 * `customColors` stores, the key `_db()` resolves presets by, and the key the
 * picker's active-ring match compares. A duplicate would not throw: it would
 * silently bind two catalogue entries to one saved palette slot, and the loser
 * would change colour when someone else's row was edited.
 *
 * ⚠ AND `label` IS DERIVED FOR FOUR OF THE SIX BRANDS, by a `.map()` at the end
 * of each block. That is why the pattern is asserted per brand rather than
 * globally: a row appended AFTER the map - or a block whose map is dropped in a
 * refactor - keeps a bare `name` and no `url`, which reads as a working entry
 * right up until a preset cannot resolve it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILAMENT_DB } from '../js/filament-db.js';

/** How each brand's `label` is built. `null` = the rows carry their own. */
const LABEL_PREFIX = {
  'Panchroma™ PLA': 'Panchroma ',
  'Panchroma™ Silk PLA': 'Panchroma ',
  'Panchroma™ Translucent PLA': 'Panchroma ',
  'Panchroma™ Galaxy PLA': 'Panchroma ',   // 2026-11-04
  'PolyFlex™ TPU95': 'Polymaker ',   // the feet's TPU (2026-10-21)
  'PolyFlex™ TPU90': 'Polymaker ',
  PETG: 'Polymaker ',
  'ABS Pro': 'Polymaker ',            // the first ABS (2026-12-22)
  'ABS Max': 'Polymaker ',
  'PLA / PETG': null,                 // Elegoo, explicit per row
  PLA: 'Printed Solid ',
  'Burnt Titanium PLA': null,         // ERYONE, explicit per row
  'Galaxy PLA': 'Prusament ',         // 2026-11-01
  rPLA: 'Prusament rPLA ',            // 2026-11-23, the Chevron strip colours
  'PLA Blend': 'Prusament PLA ',      // 2026-11-23, Prusament's silk line
};
/* a line name two brands share ("PLA": Printed Solid and Polar Filament, 2026-10-26) is told apart by its brand */
const BRAND_LINE_PREFIX = { 'Polar Filament|PLA': 'Polar ', 'Prusament|PLA': 'Prusament PLA ', 'Prusament|PETG': 'Prusament PETG ' };   // Prusament PLA and PETG, 2026-11-23
const prefixOf = (b) => Object.hasOwn(BRAND_LINE_PREFIX, `${b.brand}|${b.line}`) ? BRAND_LINE_PREFIX[`${b.brand}|${b.line}`] : LABEL_PREFIX[b.line];

test('the catalog is the shape main.js reads', () => {
  assert.ok(Array.isArray(FILAMENT_DB), 'FILAMENT_DB is an array');
  assert.equal(FILAMENT_DB.length, 18, 'eighteen brand entries (Polymaker ABS Pro and ABS Max joined 2026-12-22; before them the two PolyFlex TPU lines joined 2026-10-21, Polar Filament PLA 2026-10-26, Prusament Galaxy PLA 2026-11-01, Panchroma Galaxy PLA 2026-11-04, Prusament rPLA, PLA, PLA Blend and PETG 2026-11-23)');

  for (const b of FILAMENT_DB) {
    const where = `${b.brand} / ${b.line}`;
    assert.equal(typeof b.brand, 'string', `${where}: brand`);
    assert.equal(typeof b.line, 'string', `${where}: line`);
    assert.match(b.url, /^https:\/\//, `${where}: brand url is https`);
    assert.ok(Array.isArray(b.colors) && b.colors.length > 0, `${where}: has colours`);
  }
});

test('every colour carries the four fields a consumer may rely on', () => {
  /* ⚠ THE OPTIONAL FIELDS ARE DELIBERATELY NOT REQUIRED. `id` is a storefront
     variant id kept so plain deep links can be restored the day Superfiliate
     supports them, and 25 of the 102 rows have none; `pick` / `pickNote` mark
     Joey's recommendations. Requiring them would make adding an ordinary colour
     fail this test for no reason. */
  let n = 0;
  for (const b of FILAMENT_DB) {
    for (const c of b.colors) {
      n += 1;
      const where = `${b.brand} "${c.name}"`;
      assert.equal(typeof c.name, 'string', `${where}: name`);
      assert.equal(typeof c.label, 'string', `${where}: label`);
      assert.ok(c.label.length > 0, `${where}: label is not empty`);
      assert.match(c.hex, /^#[0-9a-fA-F]{6}$/, `${where}: hex`);
      assert.match(c.url, /^https:\/\//, `${where}: url is https`);
      if ('id' in c) assert.equal(typeof c.id, 'number', `${where}: id is a number`);
      if ('pickNote' in c) assert.ok(c.pick === true, `${where}: pickNote without pick`);
    }
  }
  assert.equal(n, 247, 'two hundred and forty-seven colours (13 ABS Pro and 6 ABS Max joined 2026-12-22; before them: 2 measured Elegoo PLA joined 2026-12-07; before them: Jessie Neon Yellow joined 2026-10-18, ten PolyFlex TPU 2026-10-21, 44 Polar PLA 2026-10-26, 5 Prusament Galaxy PLA 2026-11-01, 6 Panchroma Galaxy PLA 2026-11-04, 4 Prusament rPLA, 22 Prusament PLA, 7 PLA Blend and 16 PETG 2026-11-23)');
});

test('⚔ every label is unique across every brand', () => {
  const seen = new Map();
  const clashes = [];
  for (const b of FILAMENT_DB) {
    for (const c of b.colors) {
      if (seen.has(c.label)) clashes.push(`"${c.label}" in both ${seen.get(c.label)} and ${b.line}`);
      seen.set(c.label, b.line);
    }
  }
  assert.deepEqual(clashes, [], 'labels collide, and customColors keys on them');
  assert.equal(seen.size, 247, 'every colour contributed a distinct label');
});

test('⚔ each brand builds its labels the way its block says it does', () => {
  /* Catches the row appended after the `.map()`, which is the way this breaks. */
  for (const b of FILAMENT_DB) {
    const prefix = prefixOf(b);
    assert.notEqual(prefix, undefined, `${b.line}: unknown brand line - add it to LABEL_PREFIX`);
    if (prefix === null) continue;
    for (const c of b.colors) {
      assert.equal(c.label, prefix + c.name,
        `${b.line} "${c.name}": label should be "${prefix}${c.name}" - was the .map() skipped?`);
    }
  }
});

test('the labels the presets and the Classic faceplate hard-code still resolve', () => {
  /* These four are named as string literals in main.js's PRESETS / CLASSIC_FACE.
     `_db()` degrades to a grey stand-in and a console warning when one is missing,
     so a rename would ship a grey part and a message nobody reads. */
  const all = new Set(FILAMENT_DB.flatMap((b) => b.colors.map((c) => c.label)));
  for (const label of [
    'Elegoo PLA Black',
    'Printed Solid Mystery Orange',
    'Panchroma Silk Silver',
    'ERYONE Burnt Titanium',
    'Polymaker PolyFlex TPU95 Black',   // the feet's default (main.js FEET_TPU)
  ]) assert.ok(all.has(label), `no catalog colour labelled "${label}"`);
});

test('Polymaker ABS Pro and ABS Max (2026-12-22): Joey\'s two links, the shop\'s color codes, and no gradient spool', () => {
  const line = (l) => FILAMENT_DB.find((b) => b.brand === 'Polymaker' && b.line === l), pro = line('ABS Pro'), max = line('ABS Max');
  assert.deepEqual([pro.colors.length, max.colors.length], [13, 6]);
  for (const [b, q] of [[pro, 'polymaker-abs-pro-iqucc4'], [max, 'polymaker-abs-max-joriip']]) for (const u of [b.url, ...b.colors.map((c) => c.url)]) assert.equal(u, `https://shop.polymaker.com/JERRARI?q=${q}`, b.line);
  // one color, one code: the six names both lines sell carry the same published value
  for (const c of max.colors) assert.equal(c.hex, pro.colors.find((p) => p.name === c.name.replace('Max', 'Pro')).hex, c.name);
  assert.deepEqual(pro.colors.filter((c) => c.finish).map((c) => [c.name, c.finish]), [['ABS Pro Galaxy Black', 'glitter'], ['ABS Pro Galaxy Dark Grey', 'glitter']]);
  // Gradient Fire and Gradient Ice change color along the spool: a filament here is one flat color, so they stay out
  assert.deepEqual(pro.colors.filter((c) => /Fire|Ice/.test(c.name)), []);
});
