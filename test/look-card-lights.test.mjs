/* THE SMALL PICTURES DRAW WITH THE STAGE'S PROGRAMS, AND LEAVE ITS SHADOWS ALONE (2026-12-22). A look card and a part's
   picture are drawn by the stage's renderer in a scene of their own. Their lights never cast, and the number of shadow casting
   lights is part of every program: on a stage with shadows each picture had programs of its own, so a switch to Holographic
   built three more for them (2.6 s). Now they cast when the stage's do (lookLights), the stage's own shadow map lent to them
   unread, and lookRender keeps three from drawing a map for them and from taking the stage's own request for one. Both are
   lifted out of main.js and run against stubs; the pictures themselves are an e2e case. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'js', 'main.js'), 'utf8').replace(/\r\n/g, '\n');
function takeAt(needle) {
  const start = src.indexOf(needle);
  assert.ok(start >= 0, `could not find "${needle}" in main.js - if it was renamed, update this test rather than deleting it`);
  let depth = 0, opened = false;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if ('([{'.includes(c)) { depth++; if (c === '{') opened = true; }
    else if (')]}'.includes(c)) { depth--; if (opened && depth === 0 && c === '}') return src.slice(start, i + 1); }
  }
  assert.fail(`unterminated "${needle}"`);
}
const light = (over = {}) => ({ intensity: 1, castShadow: false, shadow: { map: null, autoUpdate: true, needsUpdate: false }, ...over });
function lights({ cast, map }) {
  const live = { hemi: { intensity: .4 }, sun: light({ intensity: 2, castShadow: cast, shadow: { map, autoUpdate: true, needsUpdate: true } }), fill: light({ intensity: .5 }) };
  const rig = { hemi: { intensity: 1 }, sun: light(), fill: light() }, scene = { environment: 'room' }, card = { environment: null };
  new Function('lookRig', 'hemi', 'sun', 'fill', 'scene', 'lookScene', takeAt('function lookLights()') + '\nreturn lookLights;')(rig, live.hemi, live.sun, live.fill, scene, card)();
  return { live, rig, card };
}

test('the pictures\' lights cast when the stage\'s do, with the stage\'s own map lent to them', () => {
  const map = { id: 'the stage\'s' }, { live, rig, card } = lights({ cast: true, map });
  assert.equal(rig.sun.castShadow, true, 'the same number of shadow casting lights: the same program');
  assert.equal(rig.sun.shadow.map, map, 'with no map three binds a texture a shadow sampler may not read, and the picture is empty');
  assert.equal(rig.sun.shadow.autoUpdate, false, 'and it is never drawn for them');
  assert.equal(rig.sun.shadow.needsUpdate, false);
  assert.equal(rig.fill.castShadow, false, 'a light that does not cast on the stage does not cast here');
  assert.deepEqual([rig.hemi.intensity, rig.sun.intensity, rig.fill.intensity, card.environment], [.4, 2, .5, 'room'], 'the stage\'s light as it is now');
  assert.deepEqual([live.sun.shadow.autoUpdate, live.sun.shadow.needsUpdate, live.sun.shadow.map], [true, true, map], 'the stage\'s light is only read');
});

test('they do not cast on a stage without shadows, nor before the stage has drawn a map', () => {
  for (const [cast, map] of [[false, null], [false, { stale: 1 }], [true, null]]) {
    const { rig } = lights({ cast, map });
    assert.equal(rig.sun.castShadow, false, `cast ${cast}, map ${!!map}`);
    assert.equal(rig.sun.shadow.map, null, 'and hold no map');
  }
});

test('a picture draws no shadow map, and the stage\'s own request for one is still there after it, even when the draw throws', () => {
  for (const throws of [false, true]) for (const needs of [true, false]) {
    const seen = [], shadowMap = { needsUpdate: needs, autoUpdate: true };
    const renderer = { shadowMap, render: (s, c) => { seen.push([s, c, shadowMap.needsUpdate, shadowMap.autoUpdate]); if (throws) throw new Error('lost'); } };
    const go = new Function('renderer', 'lookScene', 'lookCam', takeAt('function lookRender()') + '\nreturn lookRender;')(renderer, 'cards', 'cam');
    if (throws) assert.throws(go, /lost/); else go();
    assert.deepEqual(seen, [['cards', 'cam', false, false]], 'three has no map to draw while the picture is drawn');
    assert.deepEqual({ ...shadowMap }, { needsUpdate: needs, autoUpdate: true }, 'put back as it was');
  }
});

test('both kinds of picture go through the two of them, with nothing awaited in between', () => {
  for (const f of ['lookCardDraw', 'partCardDraw']) {
    const body = takeAt(`async function ${f}(`), at = body.indexOf('lookLights()'), draw = body.indexOf('lookRender()');
    assert.ok(at > 0 && draw > at, `${f}: the lights, then the draw`);
    assert.doesNotMatch(body.slice(at, draw), /\bawait\b/, `${f}: the stage's map may be gone after a wait`);
    assert.doesNotMatch(body, /renderer\.render\(lookScene/, `${f} draws the cards past lookRender`);
  }
});
