/* THE PART FINISH, AND THE FACT THAT ONLY ONE FILE STATES IT.
 *
 * `partMaterialSpec` was lifted out of `newPartMaterial` on 2026-09-05, so that
 * nothing else had to type these numbers a second time.
 *
 * So the numbers are asserted here, and `main.js` is asserted NOT to contain
 * them - which is the half that actually keeps the contract, because a copy
 * left behind would keep working and keep drifting.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { partMaterialSpec, baseType } from '../js/part-material.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/* ⚠ NORMALISED, because a Windows working copy holds CRLF and every `\n` anchor
   below would silently miss - the same trap the vendor gates hash around. */
const main = readFileSync(join(root, 'js', 'main.js'), 'utf8').replace(/\r\n/g, '\n');

test('an ordinary printed part is 0.55 / 0.05 physical', () => {
  /* Every case, drawer, shelf and handle in the viewer. This is the surface
     roadmap item 1 proposes to replace, so it is the one that must not move by
     accident.

     ⚠ PHYSICAL SINCE 2026-09-07, ON THE ROADMAP'S GROUNDS. The authored profile
     this viewer is meant to consume was judged on a MeshPhysicalMaterial. The
     16 % measurement first offered for it is WITHDRAWN - that gap was the Lab's
     control arm painting its part twice, and promoting this class moved the
     comparison by nothing. See the Lab's docs/RENDERING.md section 1.4s. */
  for (const key of ['Case', 'Drawer', 'ShelfInsert', 'Handle', 'Case:BODY']) {
    assert.deepEqual(partMaterialSpec(key), {
      kind: 'physical', roughness: 0.55, metalness: 0.05,
      clearcoat: 0, clearcoatRoughness: 0, envMapIntensity: 1,
    }, key);
  }
});

test('⚔ and it gets no clearcoat lobe, which is what made the change free', () => {
  /* ⚠ three defines USE_CLEARCOAT when clearcoat > 0, compiling a second specular
     lobe and a second normal - real per-fragment work, on exactly the fill-bound
     devices this viewer has never been benchmarked on. The class change measured
     at -0.086 ms a frame on the 185 2W-2H at high, unresolved against its own
     spread, by a harness that lands a planted 1.25x-DPR cost at 1.558x against a
     predicted 1.5625x. That number is only true while this stays 0. */
  for (const key of ['Case', 'Drawer', 'ShelfInsert', 'Handle']) {
    assert.equal(partMaterialSpec(key).clearcoat, 0, key);
  }
});

test('the bought adhesive foot stays matte at 0.72', () => {
  assert.deepEqual(partMaterialSpec('FootAdhesive'),
    { kind: 'standard', roughness: 0.72, metalness: 0 });
});

test('a bought magnet is drawn as a metal, not a pale plastic (Joey 2026-11-19)', () => {
  for (const key of ['Magnet', 'Magnet:BODY']) {
    const m = partMaterialSpec(key);
    assert.deepEqual(m, { kind: 'physical', roughness: 0.32, metalness: 0.55, clearcoat: 0, clearcoatRoughness: 0, envMapIntensity: 1.6 }, key);
  }
  assert.equal(partMaterialSpec('MagnetClip').metalness, 0.05, 'the printed magnet clip stays plastic');
});

test('the holographic plate transfers a polished finish, and only where it touched', () => {
  const contact = partMaterialSpec('Faceplate', { holographicPlate: true, plateContact: true });
  assert.deepEqual(contact, {
    kind: 'physical', metalness: 0, roughness: 0.14,
    clearcoat: 1.0, clearcoatRoughness: 0.11, envMapIntensity: 1.15, holographic: true,
  });

  const away = partMaterialSpec('Faceplate:GRIP', { holographicPlate: true, plateContact: false });
  assert.equal(away.roughness, 0.2);
  assert.equal(away.clearcoat, 0.8);
  assert.equal(away.clearcoatRoughness, 0.14);
});

test('⚔ the plate finish reaches faceplates only, and only when a plate is active', () => {
  /* Two ways this has to fail closed. A non-faceplate on a holographic plate is
     an ordinary part; a faceplate with no plate active is an ordinary part.

     ⚠ THIS USED TO ASSERT kind === 'standard', AND THAT WAS THE WRONG THING TO
     ASSERT. It read as "the plate finish did not leak" only for as long as
     ordinary parts happened to be standard - the marker, not the relation. When
     the ordinary part went physical on 2026-09-07 the test went red on a change
     that leaked nothing at all. What it means is that these keys get the ORDINARY
     finish, whatever class that currently is, so that is what it now says. */
  const ordinary = partMaterialSpec('Case');
  assert.deepEqual(partMaterialSpec('Case', { holographicPlate: true, plateContact: true }), ordinary);
  assert.deepEqual(partMaterialSpec('Faceplate', { holographicPlate: false, plateContact: true }), ordinary);
  assert.deepEqual(partMaterialSpec('Faceplate'), ordinary);
  /* and the two things that only the plate finish carries stay behind it */
  for (const spec of [ordinary,
    partMaterialSpec('Case', { holographicPlate: true, plateContact: true })]) {
    assert.equal(spec.holographic, undefined);
    assert.equal(spec.clearcoat, 0);
  }
});

test('a zone key resolves to its base type', () => {
  assert.equal(baseType('Faceplate:GRIP ACCENT'), 'Faceplate');
  assert.equal(baseType('Case'), 'Case');
});

test('⚔ main.js no longer states the finish numbers itself', () => {
  /* THE HALF THAT KEEPS THE CONTRACT. Extracting a module and leaving the old
     literals behind produces two authors and no error - the copy keeps working
     until someone changes one of them. `newPartMaterial` must read the spec.  */
  const fn = main.slice(main.indexOf('function newPartMaterial'));
  const body = fn.slice(0, fn.indexOf('\n}\n') + 2);

  /* through specOf since 2026-12-08, the one place a filament becomes a spec */
  assert.ok(/const spec = specOf\(key, activeFilament\(key\), plateContact\);/.test(body), 'newPartMaterial does not read its spec through specOf');
  assert.ok(/const specOf = \(key, f, plateContact = plateContactKey\(key\)\) => \{[^}]*partMaterialSpec\(/.test(main), 'specOf does not call partMaterialSpec');
  for (const n of ['0.55', '0.05', '0.72', '0.14', '1.15', '0.8']) {
    assert.ok(!body.includes(n),
      `newPartMaterial still hard-codes ${n} - the spec is supposed to be its only source`);
  }
});
