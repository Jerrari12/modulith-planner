// THE FLOW'S MODEL FOR A ROW ITS RENDER DOES NOT FIND (js/workspaces/parts.js flowNodeName). A row with no node draws as a
// plain block in the 3D flow: the Glass Top Cover did (Joey, 2026-12-08: "glass top cover is like a cube?"). Each name here
// must give the node generate.js makes for that part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { flowNodeName, typeOf, regionsForNode } from '../js/workspaces/parts.js';

const gen = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'js', 'generate.js'), 'utf8');

test('the rows found by name give the node names generate.js uses', () => {
  assert.equal(flowNodeName('GEN2 240 Glass Top Cover - 4W'), 'GlassTopCover_240-4W');
  assert.equal(flowNodeName('GEN2 185 Glass Top Cover - 2W'), 'GlassTopCover_185-2W');
  assert.equal(flowNodeName('GEN2 240 K-cup Insert - 2W'), 'KCupInsert_240-2W');
  assert.equal(flowNodeName('GEN2 Door Latch (1H) - Left-Hinged Door'), 'CabinetLatch_Side_R');
  assert.equal(flowNodeName('GEN2 Essential Decor Faceplate - 1W-0.5H'), 'Faceplate_Essential_1W-05H');
  assert.equal(flowNodeName('GEN2 Case 185 - 2W-1H'), null, 'a row its render finds needs no name rule');
  // the generator still names the glass cover's node this way (the rule above follows it)
  assert.ok(gen.includes('`GlassTopCover_${L}-${u.w}W`'), 'generate.js names the node GlassTopCover_<length>-<width>W');
});

// A CABINET DOOR PRINTS IN THE FACEPLATE'S FILAMENTS (Joey, 2026-12-09, of a Chevron door under the flow's "Not picked" spool:
// "should be the same as the faceplates"). The row's palette type comes from its name; the door's had no rule.
test('a cabinet door row is a Faceplate to the palette; its hinge and latch keep their own types', () => {
  assert.equal(typeOf('GEN2 Chevron Door - 2W-2H'), 'Faceplate');
  assert.equal(typeOf('GEN2 Essential Door - 1W-2H - Right-Hinged'), 'Faceplate');
  assert.equal(typeOf('GEN2 Classic Decor Faceplate - 1W-1H'), 'Faceplate');
  assert.equal(typeOf('GEN2 Door Latch (1H) - Left-Hinged Door'), 'CabinetLatch');
  assert.equal(typeOf('GEN2 Cabinet Hinge (1H) - Right-Hinged Door'), 'CabinetHinge');
  assert.ok(gen.includes('export function paletteKeyOf'), 'generate.js still maps the material of a door to the key of the faceplate');
});

// A 1H CABINET DOOR'S KNOB PRINTS IN THE HANDLES' FILAMENT (Joey, 2026-12-25). The stage bills and colors it as a handle
// (generate.js, type 'Handle'); its row's name had no rule here and read "No filament picked yet" whatever was picked.
test('a cabinet knob row is a Handle to the palette, as the stage has it', () => {
  assert.equal(typeOf('GEN2 Deco Knob'), 'Handle');
  assert.equal(typeOf('GEN2 BlockBar Knob'), 'Handle');
  assert.equal(typeOf('GEN2 Decor Handles - Deco Series'), 'Handle');
  assert.ok(gen.includes("add(knob.node, knob.label, 'Handle'"), 'generate.js still bills a knob as a Handle');
});

// ONE UNIT IN ITS OWN COLOR (Joey, 2026-12-09: "What if you make just one cabinet door a different color?"): a row keeps the
// filaments its own node wears. The stage's filament records say which nodes wear them under which key.
test('a row keeps the filaments its own parts wear: a red door beside a blue faceplate are two rows in two colors', () => {
  const red = { name: 'Red', hex: '#c00', nodes: { Faceplate: { Door_A: 1 } } };
  const blue = { name: 'Blue', hex: '#00c', nodes: { Faceplate: { Face_B: 2 } } };
  const orange = { name: 'Orange', hex: '#f80', nodes: { 'Faceplate:FACE': { Door_A: 1, Face_B: 2 } } };
  const regions = [
    { key: 'Faceplate', zone: '', filaments: [red, blue], bare: null, bareNodes: null },
    { key: 'Faceplate:FACE', zone: 'FACE', filaments: [orange], bare: null, bareNodes: null },
  ];
  const names = (rs) => rs.map((g) => g.filaments.map((f) => f.name).join('+') + (g.bare ? '+bare' : ''));
  assert.deepEqual(names(regionsForNode(regions, 'Door_A')), ['Red', 'Orange']);
  assert.deepEqual(names(regionsForNode(regions, 'Face_B')), ['Blue', 'Orange']);
  assert.equal(regionsForNode(regions, 'Face_B')[1], regions[1], 'an untouched region is the same object');
  // a node the stage names nowhere, or no node at all, keeps the type's regions
  assert.equal(regionsForNode(regions, 'Elsewhere'), regions);
  assert.equal(regionsForNode(regions, null), regions);
  // an unpicked region belongs to the nodes that wear it; a region none of the row's parts has is dropped
  const mixed = [
    { key: 'Faceplate', zone: '', filaments: [red], bare: '#888', bareNodes: { Face_B: true } },
    { key: 'Faceplate:FACE', zone: 'FACE', filaments: [{ name: 'Orange', hex: '#f80', nodes: { 'Faceplate:FACE': { Door_A: 1 } } }], bare: null, bareNodes: null },
  ];
  assert.deepEqual(names(regionsForNode(mixed, 'Door_A')), ['Red', 'Orange']);
  assert.deepEqual(names(regionsForNode(mixed, 'Face_B')), ['+bare']);
  // records without `nodes` (an older stage) are left alone
  const old = [{ key: 'Faceplate', zone: '', filaments: [{ name: 'Red' }, { name: 'Blue' }], bare: null }];
  assert.equal(regionsForNode(old, 'Door_A'), old);
});
