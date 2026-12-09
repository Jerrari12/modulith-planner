// THE FLOW'S MODEL FOR A ROW ITS RENDER DOES NOT FIND (js/workspaces/parts.js flowNodeName). A row with no node draws as a
// plain block in the 3D flow: the Glass Top Cover did (Joey, 2026-12-08: "glass top cover is like a cube?"). Each name here
// must give the node generate.js makes for that part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { flowNodeName, typeOf } from '../js/workspaces/parts.js';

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
