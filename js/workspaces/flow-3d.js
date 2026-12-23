/* THE FILAMENT FLOW IN 3D (Joey, 2026-12-07: of the isometric sketch beside the flat views, "i think this view is more
 * effective than the horizontal view ... Should we try prototyping the 3d view?"; then, of the first try, "those are way
 * too small ... it can totally use the same colors and appearance and 3d rendering style as the rest of the items in the
 * planner").
 *
 * The floor is js/workspaces/flow-layout.js layoutFloor, in real millimetres: each distinct part stands as its own model,
 * cloned from the build on the stage (the planner's materials and colours), turned so its long side runs along the flow;
 * the spools are the planner's spool model (js/scenes/spool.js) at true size, one per kg needed, four high, the recommended
 * extra a ghost; every band is a flat ribbon on the floor as wide as its grams. Lit by a small studio like the stage's.
 * The labels are HTML pills in the dimension labels' style over the scene, placed together each draw: a part's xN on the
 * floor beside it, sliding further out with a short leader only when it must.
 *
 * A fixed isometric camera (Joey: "isometric with limited rotation, if any rotation at all?"): drag to pan, wheel to zoom,
 * Reset view to frame it all. It draws only when something changes.
 */
import * as THREE from 'three';
import { loadSpool, makeSpool, SPOOL } from '../scenes/spool.js';
import { layoutFloor, spoolWords, FLOOR, chipNames } from './flow-layout.js';

const SPOOL_K = FLOOR.SPOOL_D / 200;   // the spool model is 200 mm across
const STACK = SPOOL.half * 2 * SPOOL_K + 12;   // mm between stacked spools: the drum's width and its flanges
const LIFT = 0.8;                       // mm, a band above the floor (each a little more, so none fight)
/* the view: spools at the left, the plan running DOWN the pane (Joey, 2026-12-07: "maybe we have to make it scrollable?").
   From the old 45-degree corner the line of parts ran across the pane; turned this far, it runs down it, still in 3D */
const ISO = new THREE.Vector3(0.36, 1.1, 1).normalize();
const MAX_MM_PX = 4.5;   // the plan opens no smaller than this (the stock kit opens near 3.2 mm a px); a bigger plan scrolls
/* SMALL PARTS (Joey: "should we scale small parts ... or keep them all true to size?"; Astra 01a252b5): a part whose longest
   side is under MIN_SHOW mm is drawn enlarged to it, and says so ("display 2.4x" in its pill, the factor and its real size in
   its card). The mesh only: its band and grams are never scaled. Provisional, to be tuned at overview zoom. */
export const MIN_SHOW = 60;
/* the tray's stand-ins for bought screws and nuts (no model, no photo): every one at this many times life size */
export const HW_K = 5;
/* a colour's relative luminance, for the parts that would vanish against the pane (black on the dark theme) */
const lum = (c) => { const f = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };

function findModel(scene, node) {
  let hit = null;
  scene.traverse((o) => { if (!hit && o.name === node && (o.isMesh || (o.isGroup && o.children.some((c) => c.isMesh)))) hit = o; });
  return hit;
}
/* a copy of the stage's part, its world rotation and scale kept and its translation dropped (the stage's groups scale their
   parts: dropping it drew 2 mm cases). Geometry and materials are shared with the stage, so its colours are the build's */
function cloneModel(src) {
  src.updateWorldMatrix(true, true);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  src.matrixWorld.decompose(p, q, s);
  const c = src.clone(true);
  c.matrixAutoUpdate = true;
  c.position.set(0, 0, 0); c.quaternion.copy(q); c.scale.copy(s);
  c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.visible = true; } });
  const wrap = new THREE.Group();
  wrap.add(c);
  return wrap;
}
function stripeTexture(hexes) {
  const n = hexes.length, cv = document.createElement('canvas');
  cv.width = 8 * n; cv.height = 8;
  const g = cv.getContext('2d');
  hexes.forEach((h, k) => { g.fillStyle = h; g.fillRect(k * 8, 0, 8, 8); });
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.rotation = Math.PI / 4;
  t.repeat.set(1 / (14 * n), 1 / (14 * n));   // a stripe every 14 mm
  return t;
}
/* a ribbon (floor mm, x and z) as a mesh */
/* THE GLOW LOOK's pieces (?flowlook=glow; the handoff from Joey's design session, 2026-12-10, HANDOFF.md stages 1-4) */
const hexOk = (h) => (/^#[0-9a-fA-F]{6}$/.test(String(h)) ? String(h) : '#888888');
const hexLum = (h) => { const n = parseInt(hexOk(h).slice(1), 16), f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
const DARK_LUM = 0.05;   // a filament this dark or darker is "black" (stage 3): its band takes cool edge lines and no glow
/* the spill's cross-section: full in the middle, gone at the edges (a soft falloff, the band's blurred copy on the floor) */
let spillTex = null;
function spillTexture() {
  if (spillTex) return spillTex;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 1;
  const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 1);
  // the alpha map reads the green channel: a gamma-shaped falloff, so the spill is soft at its edges
  const d = g.getImageData(0, 0, 64, 1);
  for (let i = 0; i < 64; i++) { const t = 1 - Math.abs(i / 63 - 0.5) * 2, v = Math.round(255 * t * t); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
  spillTex = new THREE.CanvasTexture(cv);
  return spillTex;
}
/* a strip along a ribbon's centre line, `k` times as wide (at least `min` mm), its uv.x across it: the floor glow under a band */
function spillMesh(pts, k, min, material, lift, past = null) {
  const n = pts.length / 2, top = pts.slice(0, n), bot = pts.slice(n).reverse(), pos = [], uv = [], idx = [];
  for (let i = 0; i < n; i++) {
    const mx = (top[i][0] + bot[i][0]) / 2, mz = (top[i][1] + bot[i][1]) / 2;
    let dx = bot[i][0] - top[i][0], dz = bot[i][1] - top[i][1];
    const len = Math.hypot(dx, dz) || 1, half = past != null ? len / 2 + past : Math.max(min, (len / 2) * k);
    dx /= len; dz /= len;
    pos.push(mx - dx * half, lift, mz - dz * half, mx + dx * half, lift, mz + dz * half);
    uv.push(0, i / (n - 1), 1, i / (n - 1));
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, material); m.renderOrder = -1;
  return m;
}
/* a ribbon's two long edges as line segments (stage 3: a black band's cool edge lines) */
function edgeLines(pts, material, lift) {
  const n = pts.length / 2, top = pts.slice(0, n), bot = pts.slice(n).reverse(), pos = [];
  for (const e of [top, bot]) for (let i = 1; i < n; i++) pos.push(e[i - 1][0], lift, e[i - 1][1], e[i][0], lift, e[i][1]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(geo, material); l.raycast = () => {};
  return l;
}

/* GLOW2 (the design session's second round, IDEAS.md, 2026-12-10): a neutral floor, grey edges only on the filament closest
   to the floor's brightness, a spill a fixed distance past the band and weaker for light colours, clear spool flanges */
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);   // WCAG's ratio of two relative luminances
const LOST = 1.9;   // a band or part this close to the floor's brightness takes a grey edge (and no spill)
const FLOORS = {   // the floor plate's colour (sRGB, none for a floor that is all gradient), around it the stage, `ref` its tone for LOST
  charcoal:   { plate: 0x2a2b30, ref: 0x2a2b30, around: 'night', light: false },
  printbed:   { plate: 0x26282c, ref: 0x26282c, around: 0x0b0c0f, light: false, speckle: true },
  lighttable: { plate: 0xeceef3, ref: 0xeceef3, around: 0x0b0c0f, light: true },
  /* Joey, 2026-12-10: "what if we did the charcoal looking background but, kind of like how the blue/burple background fades to
     a dark shade beyond it's center, like a vignette": the night floor's screen-space gradient in neutral charcoal, no plate */
  vignette:   { plate: null, ref: 0x2c2d32, around: 'vignette', light: false },
};
const NIGHT_STOPS = [0x3a2890, 0x221868, 0x120e3a, 0x0a0824], VIGNETTE_STOPS = [0x323338, 0x2d2e33, 0x26272b, 0x1e1f23];   // Joey: "i think maybe more subtle?"
let radialTex = null;
function radialTexture() {
  if (radialTex) return radialTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#9a9a9a'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  radialTex = new THREE.CanvasTexture(cv);
  return radialTex;
}
let speckleTex = null;
function speckleTexture() {   // the print bed's fine texture: a light speckle on the plate's colour, tiled
  if (speckleTex) return speckleTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'); g.fillStyle = '#26282c'; g.fillRect(0, 0, 256, 256);
  let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2600; i++) { const v = 52 + Math.floor(r() * 38); g.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.35 + r() * 0.45})`; g.fillRect(Math.floor(r() * 256), Math.floor(r() * 256), 1, 1); }
  speckleTex = new THREE.CanvasTexture(cv); speckleTex.wrapS = speckleTex.wrapT = THREE.RepeatWrapping; speckleTex.colorSpace = THREE.SRGBColorSpace;
  return speckleTex;
}
function roundedPlate(x0, z0, x1, z1, rad) {
  const sh = new THREE.Shape(), r = Math.min(rad, (x1 - x0) / 2, (z1 - z0) / 2);
  sh.moveTo(x0 + r, z0); sh.lineTo(x1 - r, z0); sh.quadraticCurveTo(x1, z0, x1, z0 + r); sh.lineTo(x1, z1 - r); sh.quadraticCurveTo(x1, z1, x1 - r, z1);
  sh.lineTo(x0 + r, z1); sh.quadraticCurveTo(x0, z1, x0, z1 - r); sh.lineTo(x0, z0 + r); sh.quadraticCurveTo(x0, z0, x0 + r, z0);
  const geo = new THREE.ShapeGeometry(sh, 8); geo.rotateX(Math.PI / 2);
  return geo;
}

/* one lane of a ribbon (flow-layout.js ribbon: one edge out, the other back): the strip between fractions f0 and f1 of its width.
   `spill` (a trunk's lanes): the branches leave the node `spill` wider than the trunk ends (light parts are drawn at the
   minimum width), so each lane eases out over the ribbon's length to meet its own branch exactly at the node (Terra 01a25b59) */
function lanePts(pts, f0, f1, spill = 0) {
  const n = pts.length / 2, top = pts.slice(0, n), bot = pts.slice(n).reverse();
  const ease = (i) => { const t = n > 1 ? i / (n - 1) : 1; return t * t * (3 - 2 * t); };
  const at = (f) => top.map((p, i) => [p[0] + (bot[i][0] - p[0]) * f, p[1] + (bot[i][1] - p[1]) * f + spill * (f - 0.5) * ease(i)]);
  return at(f0).concat(at(f1).reverse());
}
function floorMesh(pts, material, lift) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), 1);
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, material); m.position.y = lift; m.receiveShadow = true;
  return m;
}
/* a floored line, dashed: every other stretch of a thin band along the same curve */
function dashedMesh(a, b, w, material, lift) {
  const n = 40, dx = b[0] - a[0], pos = [];
  const at = (t) => { const s = 1 - t; return [s * s * s * a[0] + 3 * s * s * t * (a[0] + dx / 2) + 3 * s * t * t * (b[0] - dx / 2) + t * t * t * b[0], s * s * s * a[1] + 3 * s * s * t * a[1] + 3 * s * t * t * b[1] + t * t * t * b[1]]; };
  for (let i = 0; i < n; i += 2) {
    const p0 = at(i / n), p1 = at((i + 1) / n);
    const q = [[p0[0], p0[1] - w / 2], [p1[0], p1[1] - w / 2], [p1[0], p1[1] + w / 2], [p0[0], p0[1] + w / 2]].map((p) => [p[0], lift, p[1]]);
    pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}
/* the studio the parts reflect: a dim room with soft panels, as the stage's own (main.js studioRoom), so physical materials
   read the same here */
function studio(renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x9aa0aa, side: THREE.BackSide })));
  const panel = (k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(5, 9, 9, -7, 7, 5); panel(1.4, 9, 9, 8, 3, 2); panel(2.2, 12, 3, 0, 5, -10); panel(0.8, 16, 16, 0, -9, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  room.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return tex;
}

/* the 3D view in `host`. opts: { stage, spoolUrl, onPick(partIndex, rect), onEmpty() }. draw(input): { flow, nodeOf(part),
   labelOf(fl), D(hex), dark, gramsText } */
export function createFlow3D(host, { stage, spoolUrl = SPOOL.glb, onPick = null, onEmpty = null, onView = null, onSpool = null, onHardware = null, onReady = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  /* SHADOWS ON DEMAND (Joey, 2026-12-12, of the manual look on weaker GPUs: "are we able to try to optimize that for less strain
     on the gpu"). three redraws the sun's shadow map before every frame. The sun and its shadow camera are placed with the build,
     so a pan or a zoom cannot change the map, and redrawing it drew the whole build twice a frame: 200 draw calls and 270k
     triangles a pan frame in the manual look, 104 and 135k without (headless Chrome, the default kit); in software rendering
     2.1 s a frame against 1.8 s. It is redrawn only when the scene changes: a new build (clear), each play-in frame, and a
     spotlight that shows or hides a piece (applyFocus). The contact shadow asks for it itself (needsUpdate) */
  renderer.shadowMap.autoUpdate = false;
  let shadowDirty = true;
  const paint = () => { if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; } renderer.render(scene, camera); };
  // a lost and restored GPU context (a phone backgrounding the tab) has no shadow map: it is drawn again with the next frame
  renderer.domElement.addEventListener('webglcontextrestored', () => { shadowDirty = true; draw(); });
  renderer.localClippingEnabled = true;   // THE FIRST LOAD: the streams flow out by a clipping plane each
  /* every stream always carries one clipping plane - this one, out of reach, when it is not flowing in - so a stream's GPU
     program is the same in every build: without it, the first load's streams (clipped) and a filter's redraw (not) needed a
     program each (the shader-sharing pass) */
  const FAR_PLANE = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e9);
  /* TRIAL (the shader-sharing pass): ?flowplain=1 draws the parts in copies of their materials without the stage's printed
     finish (its layer lines, its silk), whose three programs set the whole load's compile time (2.4 to 2.9 s each,
     measured); a layer line is far below a pixel at the flow's scale. Measured and shown before anything is decided */
  const PLAIN = new URLSearchParams(location.search).get('flowplain') === '1';
  const plainMats = new Map();
  const plainOf = (src) => {
    let c = plainMats.get(src.uuid);
    if (c) return c;
    const silk = !!(src.defines && 'SILK_SHEEN' in src.defines);
    /* silk and glitter keep their finish: their look lives in the finish's shader (silk's own studio reflection, measured:
       without it a Silk Silver hook rendered black and white, whatever the metalness) */
    if ((silk || (src.defines && 'GLITTER' in src.defines)) && !new URLSearchParams(location.search).has('silkm')) { plainMats.set(src.uuid, src); return src; }
    c = src.clone(); c.onBeforeCompile = THREE.Material.prototype.onBeforeCompile; c.customProgramCacheKey = THREE.Material.prototype.customProgramCacheKey;
    c.defines = Object.fromEntries(Object.entries(src.defines || {}).filter(([k]) => k === 'STANDARD' || k === 'PHYSICAL'));   // three's own; the finish's (SILK_*, GLITTER) go with its shader
    /* silk without its shader is a mirror (metalness 0.75, roughness 0.2: black and white at the flow's scale); a soft satin
       metal with a sheen in its own colour stands in for it */
    if (silk && c.isMeshPhysicalMaterial) { const q = new URLSearchParams(location.search); if (q.has('silkm')) c.metalness = +q.get('silkm'); if (q.has('silkr')) c.roughness = +q.get('silkr'); if (q.has('silks')) { c.sheen = +q.get('silks'); c.sheenColor.copy(c.color); } if (q.get('silkenv') === '0') c.envMap = null; }
    plainMats.set(src.uuid, c); owned.push(c);
    return c;
  };
  /* PREVIEW ONLY: ?flowlook=clay (Joey, 2026-12-10, of clay renders: "i like something about this asthetic ... would it be
     possible to try shading it like this"): matte materials, a soft sky fill, a low sun with big blurred shadows (variance
     shadow maps), a mid-grey floor that takes them. No ambient occlusion pass yet: none is vendored */
  const LOOKQ = new URLSearchParams(location.search).get('flowlook');
  const cnumQ = (k, d) => { const v = new URLSearchParams(location.search).get(k); return v !== null && Number.isFinite(+v) ? +v : d; };
  /* THE MANUAL LOOK (Joey, 2026-12-11, with a photo of a flow diagram printed in a book and his design session's brief "Parts
     flow as a page in the manual": "lets try this, it could use most of what we already have designed, basically a new
     background"). The flow is a figure on a page of an open soft-cover manual: a light page in both themes, so black parts
     read as ink; the clay look's lighting, true materials, shadows and 3D fold, on a book instead of paper sheets. See
     manualScene. THE DEFAULT since 2026-12-11 (Joey: "actually make it the main look"): with no ?flowlook= the flow is the
     manual; ?flowlook=classic (any name that is not a look) draws the look it replaced, and ?flowlook=manual still names it */
  const MANUAL = !LOOKQ || LOOKQ === 'manual';
  const CLAY = LOOKQ === 'clay' || MANUAL;
  // the manual is seen at a classic isometric angle, as the brief's sketches are (the other looks keep theirs)
  const ISOV = MANUAL ? new THREE.Vector3(1, 1.05, 1).normalize() : ISO;
  const TRAY_CELL = MANUAL ? cnumQ('hwcell', 190) : 130, TRAY_HEADH = MANUAL ? 84 : 64;   // the hardware's cells: the manual's printed box is roomier
  /* KEY OVER FILL (Joey, 2026-12-10, comparing a clay render: "it still feels really flat ... is it maybe the shadows and lack of
     any highlights"): one strong sun and a weak sky, so each face the camera sees has its own brightness (top bright, the sunlit
     front, the far side dark), and darker, tighter shadows. Tunable for the preview: ?clayk= sun, ?clayf= sky, ?claye= studio,
     ?clays= shadow blur */
  const CQ = new URLSearchParams(location.search), cnum = (k, d) => (Number.isFinite(+CQ.get(k)) && CQ.get(k) !== null ? +CQ.get(k) : d);
  /* ROUND 3 (Joey, 2026-12-11: "yeah lets try it", of the review Sol 01a2637c gave on the images): the parts keep their TRUE
     materials (the matte copies looked the same and threw away the silk and satin finishes; ?claymat=matte brings them back),
     a slightly softer key (sun 2.6, sky 0.3, studio 0.5), a black part lifted to charcoal with more sheen, a soft contact shadow
     under everything that stands on the floor, and smaller shadow maps on a phone. Tunable: ?clayk= ?clayf= ?claye= ?clays=
     as before; ?clayb= the darkest a part may be (sRGB 0-255, 48 = #303030); ?clayc= the contact shadow's strength (0 = off),
     ?claych= how high above the floor a part still darkens it (mm), ?claycb= its blur (mm) */
  const CLAY_K = cnum('clayk', 2.6), CLAY_F = cnum('clayf', 0.3), CLAY_E = cnum('claye', 0.5), CLAY_S = cnum('clays', 5);
  const CLAY_TRUE = CQ.get('claymat') !== 'matte';
  /* BLACK ON CHARCOAL (Joey, 2026-12-11: "the black on charcoal is very low contrast"; Sol 01a26538's smallest trial, D): on the
     dark theme a black part is lifted further (#3c3c3f, ?clayb= still overrides), the floor under the parts is a broad, lighter
     bay (about #48 on screen, fading into the charcoal: ?claypb= its lift, 1 = none), and a ribbon as dark as the floor keeps
     its exact colour inside a faint 1 px neutral edge (?clayre= its opacity, 0 = none) */
  const CLAY_B_DARK = cnum('clayb', 60), CLAY_PB = cnum('claypb', 1.35), CLAY_RE = cnum('clayre', 0.18);
  const CLAY_B = cnum('clayb', 48), CLAY_C = cnum('clayc', 0.6), CLAY_CH = cnum('claych', 24), CLAY_CB = cnum('claycb', 16);
  const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  /* PAPER (Joey, 2026-12-11: "adding like a paper bump texture to the background, as a vector if possible"): the clay floor's
     grain is computed in its shader from the floor position (no image, so it is sharp at any zoom), as a bump the sun lights:
     four octaves of noise, each turned so no grid shows, the finest sized so it is about two pixels across at the fitted view,
     and any octave smaller than a pixel faded out so it never shimmers. ?paper= its depth (0 = off), ?papers= its size */
  const PAPER = cnum('paper', 0.5), PAPER_S = cnum('papers', 1);   // Joey: 2.2, then "maybe lets tone down the paper a little" (1.5), "about half now" (0.75), then "lets tone it down even more, lets try .5" (2026-12-11)
  /* PAPER KINDS (Joey, 2026-12-11, with photos of art papers: "can we also try a few more advanced textures to help it register
     more like paper"): ?paperk= tooth (the first: an even grain), cold (cold-pressed: rounded hollows), laid (fine parallel
     ribs and chain lines), felt (kraft: fibres drawn out along a slant, more flecks). Every kind has paper's soft mottling and
     a scatter of flecks in its colour */
  /* RANDOM FOR NOW (Joey, 2026-12-11, of the four kinds: "i kind of like them all, can we randomize them for now?"): each page
     load deals the floor one kind and the cut sheet another, at random (two different papers, as two real sheets would be);
     ?paperk= / ?sheetpaper= fix either. The two kinds are written small in the corner, so a favourite can be named */
  const PAPER_KINDS = ['tooth', 'cold', 'laid', 'felt'];
  /* NEVER THE SAME PAPER TWICE (Joey, 2026-12-11, of a load that dealt cold-pressed to all three: "maybe don't apply the same
     texture over another, just to create better variation"): the floor, the parts' sheet and the hardware sheet are dealt
     from one shuffled deck, so the three always differ; a kind fixed by its setting is taken out of the deck first */
  const wantKind = ['paperk', 'sheetpaper', 'traypaper'].map((k) => PAPER_KINDS.indexOf(CQ.get(k)));
  // cold-pressed stays out of the deal (Joey, 2026-12-11: "maybe not the pitted looking texture, it's a bit harsh compared to
  // the rest"); ?paperk=cold and the like still show it
  const deck = [0, 2, 3].filter((i) => !wantKind.includes(i));
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const [PAPER_K, SHEET_PK, TRAY_PK] = wantKind.map((w) => (w >= 0 ? w : deck.length ? deck.shift() : Math.floor(Math.random() * PAPER_KINDS.length)));
  /* THE HARDWARE SHEET (Joey, 2026-12-11: "we have the section for hardware, what if we did the same thing and instead of the
     current rectangle use paper to go under that as well to help create a hardware parts zone?" and "if an extra piece is
     added for contrast, have that have a random texture too"): on the dark theme the To buy tray's plate and dashed outline
     give way to a second cut sheet, kraft-tinted (bought, not printed: a parts envelope's paper), its own random kind, its
     own grain angle. ?trayk= its lightness, ?trayt=grey drops the tint */
  const TRAY_K = cnum('trayk', 1.7), TRAY_GREY = CQ.get('trayt') === 'grey';
  /* A TRAY, NOT TAPE (Joey, 2026-12-11: "I'm not a fan of this hardware paper, feels like a piece of ducttape, maybe we can try a
     few other things, maybe a tray?"). ?hwtray= card: a tray folded from white card, low walls on a clean square base (the
     default); metal: a shallow steel tray; sheet: a flat white card; kraft: the brown sheet as it was */
  const HW = ['card', 'metal', 'sheet', 'kraft'].includes(CQ.get('hwtray')) ? CQ.get('hwtray') : 'card';
  /* THE CUT SHEET (Joey, 2026-12-11: "what if we had a cut piece under the dark area to improve contrast, like laying over the
     other paper"): on the dark theme a lighter sheet lies under the parts in place of the bay - crisp cut edges that catch the
     sun on its side and throw a thin shadow on the paper below, its own fibres, a little smoother. Drawn in the floor's shader,
     not as a slab, so the ribbons cross onto it without a step. ?claysheet=0 brings the bay back; ?sheetk= its lightness
     (times the floor's), ?sheett=warm a kraft tint, ?sheetb= its bump (times the floor's) */
  /* LIGHTER PAPER (Joey, 2026-12-11: "this black on charcoal paper is maybe too low contrast, maybe a slightly lighter background
     and also a lighter parts platform"; Sol 01a26675's targets, on screen: the sheet about #78 and barely warm, at least 2:1
     over a black part's lit faces; the floor #3a3a3e at the centre, #29292e at the rim; the vignette darkening the sheet by
     no more than about 12%) */
  const CLAY_SHEET = cnum('claysheet', 1) > 0, SHEET_K = cnum('sheetk', 3.9), SHEET_B = cnum('sheetb', 0.7), SHEET_WARM = CQ.get('sheett') === 'warm';
  /* ITS OWN GRAIN (Joey, 2026-12-11: "can we maybe varry the angle or texture slightly on the different color piece? ... real
     paper where that wouldn't necessarily be aligned"): the sheet's fibres run ?sheeta= degrees (28) off the floor's and its
     grain is ?sheets= (1.15) times as coarse; ?sheettilt= turns the sheet itself a few degrees, as if laid by hand (0) */
  const SHEET_A = cnum('sheeta', 28) * Math.PI / 180, SHEET_S = cnum('sheets', 1.15), SHEET_TILT = cnum('sheettilt', 0) * Math.PI / 180;
  /* CHARCOAL CLAY (Joey, 2026-12-11: "Yeah let's try that for the dark mode too"): on the dark theme the clay floor is charcoal
     (?claydf= its colour, sRGB 0-255) and darkens toward the edges the way the charcoal vignette he liked did (the same stops:
     #323338 at the centre to #1e1f23 at the rim, as fractions of the light), still lit, so the paper, the shadows and the
     contact shadows all stay; dithered, as that floor had to be, so the dark fade does not band. THE TOE: the Neutral tone
     mapping squares a dark value (below 0.08 linear it returns 6.25 x^2), so a #323232 floor came out #121418; the floor is
     given a lighter colour, and the vignette's strength set, so that what lands on screen is the charcoal vignette's own
     stops: measured #39 at the centre, #26 midway, #1e at the rim (the vignette: #32, #26, #1e) */
  const CLAY_DF = cnum('claydf', 72), CLAY_V = cnum('clayv', 0.8);
  const CLAY_FLOOR_L = 0.05;   // the charcoal floor's on-screen luminance, about #40: a ribbon within LOST of it takes the edge
  const CLAY_R = cnum('clayr', 0), CLAY_O = cnum('clayo', 0) > 0;   // ?clayo=1: the flow's faint crease outlines on a lost part (a trial)   // ?clayr= a cool light from behind the plan, for edges (a trial: black on charcoal)   // ?clayv= the vignette's strength (0 = none)
  const paperU = { uGrain: { value: 6 }, uPaper: { value: PAPER }, uCenter: { value: new THREE.Vector2() }, uRadius: { value: 1 }, uVig: { value: 0 },
    uBay: { value: new THREE.Vector4() }, uBayF: { value: 1 }, uBayK: { value: 1 }, uKind: { value: PAPER_K }, uSheetKind: { value: SHEET_PK },
    uSheet: { value: new THREE.Vector4() }, uSheetOn: { value: 0 }, uSheetK: { value: new THREE.Vector3(1, 1, 1) }, uSheetSh: { value: new THREE.Vector2() },
    uSheetSoft: { value: 1 }, uSun: { value: new THREE.Vector2(-0.916, 0.401) }, uSheetBump: { value: SHEET_B },
    uSheetRot: { value: new THREE.Vector3(Math.cos(SHEET_A), Math.sin(SHEET_A), SHEET_S) },
    uTray: { value: new THREE.Vector4() }, uTrayOn: { value: 0 }, uTrayK: { value: new THREE.Vector3(1, 1, 1) }, uTrayKind: { value: TRAY_PK },
    uTrayRot: { value: new THREE.Vector3(Math.cos(-0.35), Math.sin(-0.35), 0.9) },
    uSheetMv: { value: new THREE.Vector4(0, 0, 1, 0) }, uTrayMv: { value: new THREE.Vector4(0, 0, 1, 0) }, uSheetCut: { value: cnum('sheetcut', 1) },
    uCutA: { value: new THREE.Vector4() }, uCutB: { value: new THREE.Vector4() }, uCutC: { value: new THREE.Vector4() },
    uTCutA: { value: new THREE.Vector4() }, uTCutB: { value: new THREE.Vector4() }, uTCutC: { value: new THREE.Vector4() },
    uCutD: { value: new THREE.Vector4() }, uTCutD: { value: new THREE.Vector4() },
    // THE MANUAL (manualScene): the desk's height, the cover, the page block's edge lines, the colours, the spine, the print, the book's shadow
    uDeskY: { value: -20 }, uCoverT: { value: 3 }, uEdgeGap: { value: 1 }, uPageC: { value: new THREE.Color() }, uEdgeC: { value: new THREE.Color() },
    uCoverC: { value: new THREE.Color() }, uSpine: { value: 0 }, uGutter: { value: 40 }, uInk: { value: null }, uInkBox: { value: new THREE.Vector4(0, 0, 1, 1) },
    uBook: { value: new THREE.Vector4() }, uBookSh: { value: new THREE.Vector2() }, uBookSoft: { value: 20 },
    // the left half's curl (its radius, mm; 0 flat) and the page block's thickness
    uCurlR: { value: 0 }, uBlockT: { value: 20 }, uDip: { value: 0 }, uDipW: { value: 1 }, uSheetTilt: { value: new THREE.Vector2(Math.cos(SHEET_TILT), Math.sin(SHEET_TILT)) } };
  /* PCF, not PCFSoft (the shader-sharing pass, 2026-12-11): three r185 has deprecated PCFSoftShadowMap and swaps it for PCF at
     the first shadow render - after THE FIRST LOAD's background compile, which had compiled every program for the soft type,
     so the first frame compiled all of them again (28 programs where 15 are used). The picture is the same: it was PCF */
  renderer.shadowMap.type = CLAY ? THREE.VSMShadowMap : THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  /* PREVIEW ONLY (Joey, 2026-12-10: "what this might look like if we made the color look more like our normal colors, like
     more saturated and less pastel? just want to see before we change it"): ?flowlook=vivid draws the flow with the neutral
     tone mapping, which keeps a material's color as picked where the filmic one lifts and greys it, under softer lights */
  const LOOK = new URLSearchParams(location.search).get('flowlook') || '';
  renderer.toneMapping = LOOK === 'vivid' || LOOK === 'neutral' || LOOK === 'match' || LOOK === 'flat' || LOOK === 'glow' || LOOK === 'glow2' || LOOK === 'clay' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const canvas = renderer.domElement;
  canvas.className = 'pf3-canvas';
  const leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leaders.setAttribute('class', 'pf3-leaders');
  const overlay = document.createElement('div');
  overlay.className = 'pf3-labels';
  // the scroll bar: where the view is along a plan taller than the pane (a click or drag on it moves there)
  const track = document.createElement('div');
  track.className = 'pf3-scroll'; track.hidden = true;
  const thumb = document.createElement('div'); thumb.className = 'thumb'; track.appendChild(thumb);
  host.append(canvas, leaders, overlay, track);
  let fade = null;
  if (MANUAL) {   // SHALLOW FOCUS (the brief: "the far end of the page fades slightly"): a screen overlay, no new effect at load
    fade = document.createElement('div');
    fade.style.cssText = 'position:absolute;inset:0;pointer-events:none;backdrop-filter:blur(1.3px);-webkit-backdrop-filter:blur(1.3px);'
      + 'mask-image:linear-gradient(to bottom,#000 0%,rgba(0,0,0,.55) 12%,transparent 30%);-webkit-mask-image:linear-gradient(to bottom,#000 0%,rgba(0,0,0,.55) 12%,transparent 30%)';
    canvas.after(fade);
  }
  /* THE FADE RESTS WHILE THE PICTURE MOVES (2026-12-12, the GPU pass): the page redoes a backdrop blur every frame the canvas
     under it changes - a still picture costs nothing, a pan pays it every frame. In software rendering (a stand-in for a weak
     GPU) a pan frame took 2.1 s with it and 1.3 s without, its largest single cost. So a drag, a wheel, the scroll bar and the
     play-in hide it (moving), and it comes back 250 ms after the last of them; a single redraw (a hover, a pick) keeps it. By
     what the visitor is doing, not by frame times: on the weak GPU this is for, frames come further apart than any run test */
  let fadeT = 0;
  const moving = () => {
    if (!fade) return;
    if (!fade.hidden) fade.hidden = true;
    clearTimeout(fadeT); fadeT = setTimeout(() => { if (!gone && fade) fade.hidden = false; }, 250);
  };
  /* THE FIRST LOAD (Joey, 2026-12-11: "there's a delay often when loading this page right? should we have a way to hint that
     it's loading? ... can the scene be loaded part by part, like one filament at a time and then once loaded the stream from
     the spool to the parts flows out and the parts apear at the end?" and "maybe the tool tips appear after the load, otherwise
     i try to click them but they are frozen until loaded"). MEASURED (headless Chrome on an RTX A5000 laptop, D3D11): the
     first frame held the page for 3.6 s, every millisecond of it the GPU programs compiling on the page's one thread. So:
     (1) each build's programs compile in the background first (compileInBackground, over the parallel-compile extension),
     the page answering clicks meanwhile, while this hint says it is coming; (2) the first build then plays in - each spool,
     its streams flowing out to the parts, the parts at their ends, the labels last (REVEAL); (3) onReady fires after, and
     the Parts tab starts its tips then. A visitor who asks for reduced motion gets the finished picture at once */
  const loading = document.createElement('div');
  loading.className = 'pf3-loading'; loading.setAttribute('role', 'status');
  loading.innerHTML = '<span class="ring" aria-hidden="true"></span><span>Laying out your filament\u2026</span>';
  host.appendChild(loading);
  const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let hold = true, anim = null, readyFired = false, gone = false;   // held from the start: an empty first frame drew a stray mat
  let buildGen = 0;   // the newest draw(next): a callback scheduled for an older one does nothing (Sol 01a26617)
  const fireReady = () => { if (readyFired) return; readyFired = true; if (onReady) try { onReady(); } catch (e) { console.warn('[flow] onReady', e); } };
  let paperNote = null;
  if (new URLSearchParams(location.search).get('flowlook') === 'clay' && PAPER > 0) {   // PREVIEW: which papers this load dealt (RANDOM FOR NOW)
    const note = paperNote = document.createElement('div');
    note.className = 'pf3-papernote';
    note.style.cssText = 'position:absolute;right:14px;bottom:10px;font:11px/1.3 ui-monospace,monospace;color:rgba(160,164,172,.75);pointer-events:none;z-index:2';
    host.appendChild(note);
  }

  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  // ?flowlook=match: the main stage's High-tier settings (main.js LIGHT_RIG.key and applyQuality): Neutral, a faint sky, the
  // sun and a fill from the other side, the studio at full strength
  const MATCH = LOOK === 'match' || LOOK === 'flat' || LOOK === 'glow' || LOOK === 'glow2';
  scene.environmentIntensity = CLAY ? CLAY_E : MATCH ? 1 : LOOK === 'vivid' ? 0.4 : 0.55;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100000, 100000);
  const hemi = CLAY ? new THREE.HemisphereLight(0xf4f6fa, 0x6f7276, CLAY_F) : new THREE.HemisphereLight(0xffffff, 0x8a8f99, MATCH ? 0.15 : LOOK === 'vivid' ? 0.8 : 1.1);
  const sun = new THREE.DirectionalLight(CLAY ? 0xfff6ea : 0xffffff, CLAY ? CLAY_K : MATCH ? 1.2 : LOOK === 'vivid' ? 1.3 : 1.7);
  if (MATCH) { const fill = new THREE.DirectionalLight(0xffffff, 0.3); fill.position.set(-400, 200, -300); scene.add(fill); }
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 1.2;
  if (CLAY) { const m = PHONE ? 1024 : 2048; sun.shadow.mapSize.set(m, m); sun.shadow.radius = CLAY_S; sun.shadow.blurSamples = 8; sun.shadow.bias = -0.0004; sun.shadow.intensity = cnum('clayshadow', 0.7); }   // softer part shadows (Sol 01a26675: long dark shadows sell heavy rigid objects, not paper)
  scene.add(hemi, sun, sun.target);
  const world = new THREE.Group();
  scene.add(world);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);

  const view = { target: new THREE.Vector3(), zoom: 1, box: new THREE.Box3(), frameH: 1, fitH: 1, span: null, capped: false };
  /* THE CLEAR AREA (Joey, 2026-12-08: the flow is "seamlessly the entire background", not a box): the canvas fills the window
     and the list, the bars and the dock lie over it, so the plan is framed in the part of it they leave clear. `insets` are px
     from the host's edges; the view's target is the point at the clear area's centre, and its height sets the scale */
  let insets = { left: 0, top: 0, right: 0, bottom: 0 };
  const clearArea = () => {
    const W = host.clientWidth || 1, H = host.clientHeight || 1;
    const w = Math.max(160, W - insets.left - insets.right), h = Math.max(160, H - insets.top - insets.bottom);
    return { W, H, w, h, x: insets.left, y: insets.top, cx: insets.left + w / 2, cy: insets.top + h / 2 };
  };
  let input = null, plan = null, parts = [], owned = [], spoolGroups = [], spoolGeo = null;
  const clayMats = new Map();   // the clay look's material copies, by the source material's uuid (THE CLAY LOOK)
  const partDone = (pi) => !!(input && input.done && input.flow.parts[pi] && input.done[pi] >= input.flow.parts[pi].qty);   // every piece of a part in hand (Track my build)
  let tray = [], trayBox = null;   // what is bought, not printed (THE TRAY, in build)
  if (new URLSearchParams(location.search).has('debug')) window.__GEN2_FLOW3D__ = { scene, world, camera, view, renderer, get ready() { return readyFired; }, get book() { return bookDbg; }, get parts() { return parts; }, get plan() { return plan; }, get flow() { return input && input.flow; } };   // ?debug=1, as the stage's hook

  /* RETIRED, NOT DISPOSED (a stress run, 2026-12-11: every tick of Track my build rebuilt the scene and compiled 8 of the flow's
     shader programs again; on a desktop GPU a tick took a median 87-98 ms to draw on a ten-unit build, 36-37 ms without the
     recompiles, and the default kit 129-130 ms against 29-43 ms). three.js drops a program when the last
     material using it is disposed; clear() disposed them all before the new build made its own, so each program went and was
     compiled again from the same source. The old materials now wait here until the new build has drawn its first frame
     (flushRetired, after the render in draw() and in the play-in), so a program the new build shares is never dropped - after
     its first frame, not its background compile, since the frame acquires variants the compile does not. Only a scene that was
     drawn is retired (Terra 01a2679f: ticks that each supersede the last build before it draws would otherwise retire a whole
     scene apiece until one drew); a build superseded before its first frame is disposed at once, as the drawn scene's
     retirees still hold the programs the next build shares (Astra 01a267ba reviewed it) */
  let retired = [], shown = false;
  function flushRetired() { const r = retired; retired = []; for (const m of r) m.dispose(); }
  function rendered() { shown = true; if (retired.length) flushRetired(); }   // after each render of the scene
  function clear() {
    shadowDirty = true;   // a new scene: its shadows are drawn afresh at its first frame (SHADOWS ON DEMAND)
    const keep = shown, drop = (m) => { if (keep) retired.push(m); else m.dispose(); };
    shown = false;
    for (const o of owned) { if (o.isBufferGeometry) o.dispose(); else if (o.isMaterial) { if (o.map) o.map.dispose(); drop(o); } }
    for (const g of spoolGroups) for (const m of (g.userData.spool && g.userData.spool.materials) || []) drop(m);   // disposeSpool's materials
    // the see-through copies go with the scene they dimmed (Terra 01a2530c: kept across rebuilds, a stage material swap grew them)
    for (const d of dimCache.values()) drop(d); dimCache.clear();
    owned = []; parts = []; spoolGroups = []; tray = []; trayBox = null; clayMats.clear(); plainMats.clear();
    steel = null;   // the metal tray's material was in owned: retired with its scene, so the next build makes its own (Sol 01a26833)
    world.clear();
  }
  /* ?flowlook=flat: the stage's lighting for the models and spools, and the filament bands drawn unlit in their exact
     swatch color, as a diagram's would be */
  function bandMaterial(hex, opts = {}) {
    if (CLAY) return material(hexOk(hex), { roughness: 1, envMapIntensity: 0.3, ...opts });
    if (LOOK !== 'flat' && LOOK !== 'glow' && LOOK !== 'glow2') return material(hex, opts);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), side: THREE.DoubleSide, toneMapped: false, ...opts });
    owned.push(m);
    return m;
  }
  function material(hex, opts = {}) {
    // double-sided: a ribbon laid on the floor faces down after its turn
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.7, metalness: 0, side: THREE.DoubleSide, ...opts });
    owned.push(m);
    return m;
  }

  /* A PART LOST AGAINST THE PANE (Joey: "what if the user has a filament color very close to the color of the background such
     as these black parts on this dark grey background"): the build's colours stay true; instead the scene stands on a mat a
     few shades off the pane, a rim light from behind picks out silhouettes, and a part whose colour is within reach of the
     pane's own takes a faint outline of its creases (one EdgesGeometry per shared geometry, cached) */
  const edgeCache = new Map();
  /* `quiet`: a part standing in a section bay, on a floor already lighter than it (Joey, of the big plans: "the outlined
     effect on the black parts is making it kind of hard to see them"): the bay's floor carries the silhouette, so only its
     sharpest creases, faintly */
  let partFloorL = null;   // glow2: the floor's luminance, for the LOST rule on parts (set per draw)
  function outlineIfLost(obj, dark, quiet = false) {
    obj.traverse((m) => {
      if (!m.isMesh || !m.material || Array.isArray(m.material) || !m.material.color) return;
      const L = lum(m.material.color);
      if (partFloorL != null ? contrast(L, partFloorL) >= LOST : dark ? L > 0.06 : L < 0.7) return;
      const angle = quiet ? 60 : 38, key = `${m.geometry.uuid}|${angle}`;
      let eg = edgeCache.get(key);
      if (!eg) { eg = new THREE.EdgesGeometry(m.geometry, angle); edgeCache.set(key, eg); }
      const line = new THREE.LineSegments(eg, new THREE.LineBasicMaterial(partFloorL != null ? { color: partFloorL > 0.4 ? 0x71717a : 0xa1a1aa, transparent: true, opacity: quiet ? 0.3 : partFloorL > 0.4 ? 0.7 : 0.55, toneMapped: false } : glowOn ? { color: 0x7dd3fc, transparent: true, opacity: quiet ? 0.3 : 0.7, toneMapped: false } : { color: dark ? 0xa1a1aa : 0x55565c, transparent: true, opacity: quiet ? 0.14 : dark ? 0.5 : 0.45 }));
      line.raycast = () => {}; owned.push(line.material);
      m.add(line);
    });
  }
  /* what the card says about a part drawn larger than life (SMALL PARTS) */
  function displayInfo(p) {
    if (!p || !(p.display > 1.01) || !p.real) return null;
    return { factor: p.display, dims: [p.real.x, p.real.z, p.real.y].map((v) => Math.round(v)) };
  }
  /* PREVIEW ONLY (Joey, 2026-12-10: "what would it look like on the blue grid floor?"): ?flowfloor=grid stands the flow on the
     main stage's floor - its table color and its 50 mm grid, cyan on the dark stage's navy (main.js STAGE_THEMES) */
  const QS = new URLSearchParams(location.search);
  const GRID_FLOOR = QS.get('flowfloor') === 'grid' && LOOK !== 'glow' && LOOK !== 'glow2';
  // glow2: the floor (?flowfloor=charcoal|printbed|lighttable, charcoal unless named), pools of light (?flowpools=1), and clear
  // spool flanges, which ?flowspool=clear also gives any other look
  const V2 = LOOK === 'glow2', FLOOR2 = FLOORS[QS.get('flowfloor')] ? QS.get('flowfloor') : 'charcoal';
  const POOLS = V2 && QS.get('flowpools') === '1', CLEAR_SPOOLS = V2 || CLAY || QS.get('flowspool') === 'clear';
  /* ACRYLIC FLANGES, on the manual's page (Joey, 2026-12-12: "I also wish these spools had more of a clear acrylic look with like
     a partial sheen or highlighted rim, more like what was in the chat sessions mockup, rather than transparent that gets lost
     on this white page"; the mockup is his design session's night-grid concept, a clear disc round each winding with a lit rim).
     The faint clear flange of 2026-12-10 vanished into the light page. Here the flange's faces stay clear and its walls - the
     flange's cut edge, its slots' walls and the hub - turn a cool slate, with a thin line of it round the face's edge, which
     draws its outline on the paper the way a real acrylic edge does. The walls are picked by the model's own normals, not by
     the view: from the manual's isometric camera a wall facing the camera is seen MORE face on than the top, so a Fresnel rim
     lit the top and lost the edge (the first trial); a little Fresnel stays for the silhouette. A soft band of sheen lies
     across the top face at 45 degrees in the spool's own coordinates, so it turns with the spool and never slides with the
     view. The material's opacity still scales it all, so a filter's dim and the recommended extra's ghost fade it as before.
     Tunable for the preview: ?spoola= the faces, ?spoolrim= the walls' strength, ?spoollip= where the edge line starts (mm from
     the axis; the flange is 100), ?spoolpow= the silhouette, ?spoolsheen= the band, ?spoolrimc= the slate (hex);
     ?spoolacrylic=0 the faint clear flange it replaces */
  const ACRYLIC = MANUAL && QS.get('flowspool') !== 'plain' && QS.get('spoolacrylic') !== '0';
  const ACR = {
    uAcrA: { value: cnum('spoola', 0.12) }, uAcrRimA: { value: cnum('spoolrim', 0.9) }, uAcrPow: { value: cnum('spoolpow', 3) }, uAcrLip: { value: cnum('spoollip', 96) },
    uAcrSheen: { value: cnum('spoolsheen', 0.45) }, uAcrRim: { value: new THREE.Color('#' + (/^[0-9a-f]{6}$/i.test(QS.get('spoolrimc') || '') ? QS.get('spoolrimc') : '5f6b7a')) },
  };
  function acrylic(m, opacity) {
    m.color.set(0xeef2f8); m.roughness = 0.12; m.transparent = true; m.depthWrite = false; m.opacity = opacity;
    m.customProgramCacheKey = () => 'flow-acrylic';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, ACR);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vAcrLocal;
        varying float vAcrNy;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAcrLocal = position; vAcrNy = normal.y;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAcrLocal;
        varying float vAcrNy;
        uniform float uAcrA, uAcrRimA, uAcrPow, uAcrSheen, uAcrLip;
        uniform vec3 uAcrRim;`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        {
          float ndv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
          float fres = pow(1.0 - ndv, uAcrPow);   // the silhouette
          float wall = 1.0 - smoothstep(0.25, 0.7, abs(vAcrNy));   // the flange's edge, its slots' walls and the hub: edge on, as acrylic's cut edges read
          float lip = smoothstep(uAcrLip, uAcrLip + 2.5, length(vAcrLocal.xz)) * (1.0 - wall);   // a thin line round the face's edge
          float rim = clamp(max(wall, lip) + fres * 0.5, 0.0, 1.0);
          float d = (vAcrLocal.x + vAcrLocal.z) * 0.00707;   // -1 to 1 across the 200 mm disc, at 45 degrees
          float sheen = uAcrSheen * smoothstep(0.5, 0.9, vAcrNy) * (1.0 - lip) * (exp(-pow((d - 0.3) / 0.16, 2.0)) + 0.6 * exp(-pow((d - 0.62) / 0.05, 2.0)));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uAcrRim, rim * 0.9) + vec3(sheen);
          gl_FragColor.a = clamp(uAcrA + (uAcrRimA - uAcrA) * rim + sheen, 0.0, 1.0) * diffuseColor.a;
        }`);
    };
    m.needsUpdate = true;
  }
  let v2Objs = [];
  /* THE NIGHT GRID, QUIETER (glow, stage 2): the floor is the stage's sky, lightest at the middle of the clear area and
     falling to the base colour at its edges (#3A2890, #221868, #120E3A, #0A0824), drawn in screen space so it frames the
     view at any zoom; the grid is the stage's cyan at about half the strength of the grid-floor test and fades out toward
     the edges. Both are written as they are (no lights, no tone mapping). Dark theme only */
  let glowOn = false;
  const glowU = { uCenter: { value: new THREE.Vector2() }, uRadius: { value: 1 } };
  const glowFloorMat = new THREE.ShaderMaterial({
    uniforms: { ...glowU, c0: { value: new THREE.Color(0x3a2890) }, c1: { value: new THREE.Color(0x221868) }, c2: { value: new THREE.Color(0x120e3a) }, c3: { value: new THREE.Color(0x0a0824) } },
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 uCenter; uniform float uRadius; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
      void main() { float d = clamp(length(gl_FragCoord.xy - uCenter) / uRadius, 0.0, 1.0);
        vec3 c = d < 0.34 ? mix(c0, c1, d / 0.34) : d < 0.7 ? mix(c1, c2, (d - 0.34) / 0.36) : mix(c2, c3, (d - 0.7) / 0.3);
        /* DITHERED (Joey, 2026-12-10, of the charcoal vignette: "why does it have banding in the gradient"): a dark gradient spans
           only a dozen of the screen's 256 levels, so each level shows as a ring tens of pixels wide; half a level of noise per
           pixel (two hashes, a triangular spread) breaks the rings up and the eye averages it back to a smooth fade */
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(gl_FragCoord.xy, vec2(39.3468, 11.135))) * 24634.6345) - 1.0;
        gl_FragColor = vec4(c + n / 255.0, 1.0); }`,
  });
  // the colours are sRGB as written: a ShaderMaterial's output is not converted, so they are read back raw (THREE.Color would
  // linearise them on the way in): undo that for the uniforms
  const floorStops = (stops) => ['c0', 'c1', 'c2', 'c3'].forEach((k, i) => glowFloorMat.uniforms[k].value.set(stops[i]).convertLinearToSRGB());
  floorStops(NIGHT_STOPS);
  const glowGridMat = new THREE.ShaderMaterial({
    uniforms: { ...glowU, uColor: { value: new THREE.Color(0x2b7f9e).convertLinearToSRGB() }, uAlpha: { value: 0.42 } },
    transparent: true, depthWrite: false,
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 uCenter; uniform float uRadius; uniform vec3 uColor; uniform float uAlpha;
      void main() { float d = length(gl_FragCoord.xy - uCenter) / uRadius; gl_FragColor = vec4(uColor, uAlpha * (1.0 - smoothstep(0.35, 0.95, d))); }`,
  });
  let glowGrid = null;
  let gridLines = null;
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x2c2d31, roughness: 0.95 }));
  mat.rotation.x = -Math.PI / 2; mat.position.y = 0.2; mat.receiveShadow = true;
  scene.add(mat);
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(rim, rim.target);

  async function build() {
    const mine = input;   // a draw that starts while this one waits for the spool model wins; this one then stops
    try { spoolGeo = spoolGeo || await loadSpool(spoolUrl); } catch { spoolGeo = null; }
    if (input !== mine) return;
    clear();
    const { flow, nodeOf, D } = mine;
    glowOn = (LOOK === 'glow' || V2) && !!mine.dark;   // the glow looks are drawn on the dark theme only (the handoff: Day Grid is not designed)
    const F2 = FLOORS[FLOOR2], floorL = V2 ? hexLum('#' + F2.ref.toString(16).padStart(6, '0')) : 0;
    partFloorL = glowOn && V2 ? floorL : null;
    const filament = new Map(flow.filaments.map((x) => [x.id, x]));
    // the parts first: their footprints set the floor plan. Each turned so its long side runs along the flow
    const models = flow.parts.map((p) => { const node = nodeOf(p); const src = node && findModel(stage.scene, node); return src ? cloneModel(src) : null; });
    const sizes = models.map((m) => {
      if (!m) return { w: 70, d: 70 };
      let b = new THREE.Box3().setFromObject(m);
      if (b.max.z - b.min.z > b.max.x - b.min.x) { m.rotation.y = Math.PI / 2; m.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(m); }
      const real = b.getSize(new THREE.Vector3()), longest = Math.max(real.x, real.y, real.z);
      m.userData.real = real.clone(); m.userData.display = 1;
      if (longest > 0 && longest < MIN_SHOW) {   // a small part, enlarged and marked (SMALL PARTS)
        m.userData.display = MIN_SHOW / longest;
        m.scale.multiplyScalar(m.userData.display); m.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(m);
      }
      m.userData.box = b;
      return { w: b.max.x - b.min.x, d: b.max.z - b.min.z };
    });
    // a filter can leave nothing printed and still something bought (the tray below): then there is no floor plan to lay out
    plan = flow.parts.length ? layoutFloor(flow, sizes) : { dir: 'floor', scale: 0, minW: 0, parts: [], towers: [], bands: [], hairs: [], nodes: [], bays: [], rows: [], depth: 0 };
    for (const pl of plan.parts) {
      let m = models[pl.part];
      if (m) {
        const b = m.userData.box;
        m.position.set(pl.x - b.min.x, -b.min.y, pl.cz - (b.min.z + b.max.z) / 2);
      } else {   // no model on the stage: a plain block in its filament, so the part still has a place and a label
        const fl = filament.get(flow.parts[pl.part].ids[0]);
        m = new THREE.Mesh(new THREE.BoxGeometry(70, 24, 70), material(fl ? D(fl.hex) : '#999999'));
        owned.push(m.geometry);
        m.position.set(pl.x + 35, 12, pl.cz);
      }
      m.traverse((c) => { c.userData.partOf = pl.part; });
      world.add(m);
      const box = new THREE.Box3().setFromObject(m);
      parts.push({ obj: m, part: pl.part, box, cz: pl.cz, row: pl.row, display: m.userData.display || 1, real: m.userData.real || null });
      if (mine.dark != null && (!CLAY || CLAY_O || MANUAL)) outlineIfLost(m, MANUAL ? false : mine.dark, pl.row != null);   // the manual's page is light in both themes
    }
    // the bands and hairlines on the floor
    let lift = LIFT;
    /* THE GLOW LOOK (stages 1, 3, 4): a band is its exact swatch (no contrast lift for black: BX); a black one takes thin cool
       edge lines so it reads on the night floor; any other lays a soft spill of its colour on the floor under it, three and a
       half times its width - a copy on the floor, never a glow on the band, which stays exact */
    const BX = glowOn || CLAY ? hexOk : D;
    const glowUnder = (pts, hex, owner) => {
      /* THE MANUAL: a light ribbon is paper with a grey outline; a light hairline too since 2026-12-12 (Joey, of a Silk Silver
         line: "gets lost on the page too. maybe a shadow or outline as well?"), which until then kept only its own colour */
      if (MANUAL && pts && hexLum(hex) > 0.55) {
        const em = new THREE.LineBasicMaterial({ color: 0x8e8e94, toneMapped: false }); owned.push(em);
        const l = edgeLines(pts, em, lift + 0.03); Object.assign(l.userData, owner); owned.push(l.geometry); world.add(l);
        return;
      }
      if (CLAY && !MANUAL && mine.dark && pts && CLAY_RE > 0 && !(owner && owner.hair) && contrast(hexLum(hex), CLAY_FLOOR_L) < LOST) {
        const em = new THREE.LineBasicMaterial({ color: 0xd4d4d8, transparent: true, opacity: CLAY_RE, toneMapped: false }); owned.push(em);
        const l = edgeLines(pts, em, lift + 0.03); Object.assign(l.userData, owner); owned.push(l.geometry); world.add(l);
        return;
      }
      if (!glowOn || !pts) return;
      if (V2) {
        const L = hexLum(hex);
        if (contrast(L, floorL) < LOST) {   // closest to the floor: a grey edge, no spill
          const em = new THREE.LineBasicMaterial({ color: F2.light ? 0x71717a : 0xa1a1aa, transparent: true, opacity: F2.light ? 0.7 : 0.55, toneMapped: false }); owned.push(em);
          const l = edgeLines(pts, em, lift + 0.03); Object.assign(l.userData, owner); owned.push(l.geometry); world.add(l);
          return;
        }
        const sm = F2.light
          ? new THREE.MeshBasicMaterial({ color: new THREE.Color(hexOk(hex)), alphaMap: spillTexture(), transparent: true, opacity: 0.3 * (1 - 0.6 * L), depthWrite: false, toneMapped: false })
          : new THREE.MeshBasicMaterial({ color: new THREE.Color(hexOk(hex)), alphaMap: spillTexture(), transparent: true, opacity: 0.5 * (1 - 0.75 * L), depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
        owned.push(sm);
        const m = spillMesh(pts, 0, 0, sm, 0.5, 9); Object.assign(m.userData, owner); m.raycast = () => {}; owned.push(m.geometry); world.add(m);
        return;
      }
      if (hexLum(hex) <= DARK_LUM) {
        const em = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.6, toneMapped: false }); owned.push(em);
        const l = edgeLines(pts, em, lift + 0.03); Object.assign(l.userData, owner); owned.push(l.geometry); world.add(l);
        return;
      }
      const sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(hexOk(hex)), alphaMap: spillTexture(), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); owned.push(sm);
      const m = spillMesh(pts, 3.5, 7, sm, 0.5); Object.assign(m.userData, owner); m.raycast = () => {}; owned.push(m.geometry); world.add(m);
    };
    for (const h of plan.hairs) { const m = floorMesh(h.pts, glowOn || CLAY ? bandMaterial(BX(h.hex)) : material(D(h.hex)), lift); m.userData.hair = h; owned.push(m.geometry); world.add(m); glowUnder(h.pts, BX(h.hex), { hair: h }); lift += 0.06; }
    for (const b of plan.bands) {
      const g = flow.groups[b.group];
      const bandMat = b.hex ? bandMaterial(BX(b.hex)) : g.multi && !b.floored ? bandMaterial('#ffffff', { map: stripeTexture(g.ids.map((id) => BX(filament.get(id).hex))) }) : bandMaterial(mine.dark ? '#a1a1aa' : '#66676d');
      // the colour a band's glow takes: its own, or a striped band's first colour that is not black
      if (!b.floored && b.pts) glowUnder(b.pts, b.hex ? BX(b.hex) : g.multi ? (g.ids.map((id) => BX(filament.get(id).hex)).find((h) => hexLum(h) > DARK_LUM) || BX(filament.get(g.ids[0]).hex)) : '#a1a1aa', { band: b });
      // a floored bus tail is a run of short dashes along the bus (flow-layout.js), merged into one mesh
      /* TICKED PARTS ALONG THE TRUNK (Joey, 2026-12-09: "it only disables part of the line back to the spool, with this harsh
         break"): with Track my build on, a trunk whose group has parts in hand is drawn as runs of lanes (flow-layout.js
         `lanes`), the parts in hand and the rest, each its own mesh and material, so a part in hand fades from its spool to its
         model in one piece. A trunk whose parts are all in hand fades whole (applyFocus `allDone`) */
      if (b.kind === 'trunk') b.allDone = false;
      if (b.kind === 'trunk' && b.lanes && b.pts && !b.floored && input.done) {
        const runs = [];
        for (const l of b.lanes) { const d = partDone(l.part); const last = runs[runs.length - 1]; if (last && last.done === d) last.f1 = l.f1; else runs.push({ done: d, f0: l.f0, f1: l.f1 }); }
        if (runs.length > 1) {
          for (const run of runs) { const lm = floorMesh(lanePts(b.pts, run.f0, run.f1, b.spill || 0), bandMat.clone(), lift); owned.push(lm.material, lm.geometry); lm.userData.band = b; lm.userData.laneDone = run.done; world.add(lm); }
          lift += 0.06;
          continue;
        }
        if (runs.length === 1 && runs[0].done) b.allDone = true;
      }
      const m = b.dashes ? floorMesh(b.dashes[0], bandMat, lift) : b.floored ? dashedMesh(b.ab[0], b.ab[1], b.w, bandMat, lift) : floorMesh(b.pts, bandMat, lift);
      if (b.dashes) for (const d of b.dashes.slice(1)) { const dm = floorMesh(d, bandMat, 0); dm.userData.band = b; owned.push(dm.geometry); m.add(dm); }
      m.userData.band = b;
      /* A LIGHT DASHED RIBBON, OUTLINED (Joey, 2026-12-12, of a 10 g Silk Silver ribbon: "that silk silver bead gets lost on the
         page too. maybe a shadow or outline as well?"): a band too thin for a ribbon is drawn as dashes, which skipped the grey
         outline the manual gives a light ribbon (glowUnder); each dash of a light one now takes it, in the same grey */
      const lightDashes = MANUAL && (b.floored || b.dashes) && b.hex && hexLum(BX(b.hex)) > 0.55;
      const outlineDashes = (mesh) => {
        const em = new THREE.LineBasicMaterial({ color: 0x8e8e94, toneMapped: false }); owned.push(em);
        const meshes = []; mesh.traverse((c) => { if (c.isMesh) meshes.push(c); });
        for (const c of meshes) { const eg = new THREE.EdgesGeometry(c.geometry, 1); owned.push(eg); const l = new THREE.LineSegments(eg, em); l.position.y = 0.03; l.raycast = () => {}; l.userData.band = b; c.add(l); }
      };
      if (lightDashes) outlineDashes(m);
      if (b.share) {   // the part's strand along the trunk, shown only while that part is picked (THE SPOTLIGHT)
        const shm = bandMaterial(b.hex ? D(b.hex) : (mine.dark ? '#d4d4d8' : '#4a4b50'));
        // a bus part's strand is several pieces: from the spool, round the corner, down the bus (flow-layout.js busOf)
        const pieces = b.share.list ? b.share.list.map((pts) => floorMesh(pts, shm, lift + 0.4)) : [b.share.pts ? floorMesh(b.share.pts, shm, lift + 0.4) : dashedMesh(b.share.ab[0], b.share.ab[1], b.share.w, shm, lift + 0.4)];
        for (const sm of pieces) { sm.visible = false; sm.userData.shareOf = b.part; owned.push(sm.geometry); world.add(sm); }
      }
      if (b.floored && b.ext != null) { const x = dashedMesh(b.ab[1], [b.ext, b.ab[1][1]], b.w, bandMat, lift); x.userData.band = b; if (lightDashes) outlineDashes(x); owned.push(x.geometry); world.add(x); }   // its straight run to the second lane
      owned.push(m.geometry); world.add(m); lift += 0.06;
    }
    // a big group's SECTION BAYS (flow-layout.js busOf): a region a shade off the mat under each; a click on it frames it
    // in dark mode the bay floor is a clear step lighter than the mat, so dark parts read as shapes against it
    const bayMat = glowOn ? new THREE.MeshBasicMaterial({ color: 0x241d64, toneMapped: false }) : material(mine.dark ? '#4a4b53' : '#dedce6', { roughness: 0.95 });
    if (glowOn) owned.push(bayMat);
    (plan.bays || []).forEach((bay, bi) => {
      const m = floorMesh([[bay.x0, bay.z0], [bay.x1, bay.z0], [bay.x1, bay.z1], [bay.x0, bay.z1]], bayMat, 0.4);
      m.userData.bay = bi; owned.push(m.geometry); world.add(m);
    });
    // the spools: true size, towers of four, the recommended extra a ghost
    for (const t of plan.towers) {
      const fl = filament.get(t.id);
      for (const st of t.stacks) for (let lv = 0; lv < st.n; lv++) {
        const i = st.first + lv, ghost = i >= t.spools;
        let o;
        if (spoolGeo) {
          o = makeSpool(spoolGeo, glowOn || CLAY ? hexOk(fl.hex) : D(fl.hex)); o.scale.setScalar(SPOOL_K); spoolGroups.push(o); o.userData.fil = t.id;
          /* CLEAR FLANGES (Joey, 2026-12-10: "i do like the clear filament spool look to better show the filament color"): the
             reel's plastic is a faint clear tint, so the winding shows through it from above */
          if (CLEAR_SPOOLS) { const fm = o.userData.spool.materials[0]; fm.color.set(0xeef2f8); fm.transparent = true; fm.opacity = 0.16; fm.roughness = 0.12; fm.depthWrite = false; }
          const flangeMesh = o.children.find((c) => c.isMesh && c.material === o.userData.spool.materials[0]);
          if (ghost) o.traverse((c) => { if (c.isMesh && c.material && c.material.colorWrite !== false) { c.material = c.material.clone(); c.material.transparent = true; c.material.opacity = 0.25; c.material.depthWrite = false; c.castShadow = false; owned.push(c.material); } });
          if (ACRYLIC && flangeMesh) acrylic(flangeMesh.material, ghost ? 0.25 : 0.99);   // ACRYLIC FLANGES (a ghost's flange is its own copy, made just above)
        } else {
          o = new THREE.Mesh(new THREE.CylinderGeometry(100, 100, 60, 48), material(D(fl.hex), ghost ? { transparent: true, opacity: 0.25 } : {}));
          owned.push(o.geometry);
        }
        o.position.set(st.x, STACK * (lv + 0.5), st.z);
        o.userData.spoolOf = t.id;
        world.add(o);
      }
    }
    /* THE TRAY OF WHAT IS BOUGHT (Joey, 2026-12-09: "since this is the parts tab, should we also include non printed parts on
       the screen, maybe in their own section off to the bottom right?"). The list's hardware rows - screws, magnets, a glass
       board - stand in a tray past the end of the plan, at its right: no band reaches them (nothing is printed), a dashed
       outline says "bought" as the list's dashed chip did, and each wears its count. A part the stage has a model of is that
       model (a small one enlarged to MIN_SHOW, a big one shrunk to its cell, neither to scale); one it has not lies there
       as its catalog photo. The tray is not part of the flow's figures */
    const hw = mine.hardware || [];
    if (hw.length) {
      const CELL = TRAY_CELL, HEADH = TRAY_HEADH;
      const pb = world.children.length ? new THREE.Box3().setFromObject(world) : null;
      /* WHERE IT STANDS (Joey, 2026-12-09, circling the bare floor under the spools: "it would be better if we could position
         the hardware here since these would be more like empty spots because of the layout"). Under the spool column, where
         the layout leaves the floor bare: its top a little below the last spool, as wide as fits (4 across, then 3, 2, 1)
         without touching a band, a part, a spool or a section bay. Only when nothing fits there does it go past the end of
         the plan, at its right, where it used to stand always and made every plan longer */
      /* A BIG ITEM KEEPS SOME OF ITS SIZE (Joey, 2026-12-09, of the glass board shrunk into a screw's cell: "maybe it still
         remains somewhat mid sized"): a bought part whose model is over BIG mm long takes a cell two wide and is drawn up to
         2 x CELL - 40 mm. pack(c) lays the items out c cells across, row by row */
      const BIG = 180;
      const srcs = hw.map((h) => (h.node && findModel(stage.scene, h.node)) || null);
      const spans = srcs.map((src) => { if (!src) return 1; const sz = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3()); return Math.max(sz.x, sz.y, sz.z) > BIG ? 2 : 1; });
      const units = spans.reduce((n, v) => n + v, 0);
      const pack = (c) => { const cells = []; let col = 0, row = 0; spans.forEach((sp0) => { const sp = Math.min(sp0, c); if (col + sp > c) { col = 0; row++; } cells.push({ col, row, span: sp }); col += sp; }); return { cells, rows: row + 1 }; };
      let cols = Math.min(units, 4), x0 = 0, z0 = 0;
      if (pb) {
        const pts = [], boxes = [], bandObjs = []; let spoolMinX = Infinity, spoolMaxZ = -Infinity;
        for (const o of world.children) {
          if (o.userData.band || o.userData.hair || o.userData.shareOf != null) {   // a band's own outline, not its bounding box: a slanted band's box covers bare floor
            bandObjs.push(o);
            o.traverse((m) => { const pa = m.geometry && m.geometry.getAttribute ? m.geometry.getAttribute('position') : null; if (pa) for (let k = 0; k < pa.count; k++) pts.push([pa.getX(k), pa.getZ(k)]); });
          } else {
            const b = new THREE.Box3().setFromObject(o); boxes.push(b);
            if (o.userData.spoolOf != null) { spoolMinX = Math.min(spoolMinX, b.min.x); spoolMaxZ = Math.max(spoolMaxZ, b.max.z); }
          }
        }
        const M = 36;   // mm kept clear around the tray
        /* ...and a band wide enough to pass under the tray with both its edges outside it (Terra 01a258c1): the tray's own
           floor is probed, a 5 x 5 grid of rays straight down onto the bands */
        const probe = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
        const under = (ax0, az0, ax1, az1) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { probe.set(new THREE.Vector3(ax0 + ((ax1 - ax0) * i) / 4, 500, az0 + ((az1 - az0) * j) / 4), down); if (probe.intersectObjects(bandObjs, true).length) return true; } return false; };
        const free = (ax0, az0, ax1, az1) => !pts.some(([x, z]) => x > ax0 - M && x < ax1 + M && z > az0 - M && z < az1 + M)
          && !boxes.some((b) => b.max.x > ax0 - M && b.min.x < ax1 + M && b.max.z > az0 - M && b.min.z < az1 + M)
          && !under(ax0, az0, ax1, az1);
        let found = false;
        if (isFinite(spoolMinX)) for (let c = cols; c >= 1 && !found; c--) {
          const w0 = c * CELL, d0 = HEADH + pack(c).rows * CELL, tx = spoolMinX, tz = spoolMaxZ + 70;
          if (free(tx, tz, tx + w0, tz + d0)) { cols = c; x0 = tx; z0 = tz; found = true; }
        }
        if (!found) { cols = Math.min(units, 4); x0 = Math.max(pb.max.x, pb.min.x + cols * CELL) - cols * CELL; z0 = pb.max.z + 170; }
      }
      const packed = pack(cols), rowsN = packed.rows, w = cols * CELL, d = HEADH + rowsN * CELL, x1 = x0 + w;
      if (!MANUAL && !(CLAY && mine.dark && CLAY_SHEET && PAPER > 0)) {   // the clay look's dark theme lays the tray's paper instead (THE HARDWARE SHEET); the manual prints its box
        const fm = floorMesh([[x0, z0], [x1, z0], [x1, z0 + d], [x0, z0 + d]], material(mine.dark ? '#3a3b42' : '#e2e0ea', { roughness: 0.95 }), 0.4);
        fm.userData.tray = true; owned.push(fm.geometry); world.add(fm);
        const lg = new THREE.BufferGeometry().setFromPoints([[x0, z0], [x1, z0], [x1, z0 + d], [x0, z0 + d], [x0, z0]].map(([x, z]) => new THREE.Vector3(x, 1, z)));
        const lm = new THREE.LineDashedMaterial({ color: mine.dark ? 0xa1a1aa : 0x55565c, dashSize: 14, gapSize: 9 });
        const outline = new THREE.Line(lg, lm); outline.computeLineDistances(); outline.raycast = () => {}; outline.userData.tray = true; owned.push(lg, lm); world.add(outline);
      }
      trayBox = { x0, x1, z0, z1: z0 + d };
      hw.forEach((h, i) => {
        const cell = packed.cells[i], cw = cell.span * CELL;
        const cx = x0 + cell.col * CELL + cw / 2, cz = z0 + HEADH + cell.row * CELL + CELL / 2;
        const src = srcs[i];
        let o;
        if (src) {
          o = cloneModel(src);
          let b = new THREE.Box3().setFromObject(o);
          const sz = b.getSize(new THREE.Vector3()), longest = Math.max(sz.x, sz.y, sz.z), want = Math.min(cw - (cell.span > 1 ? 40 : 34), Math.max(MIN_SHOW, longest));
          if (longest > 0 && Math.abs(want - longest) > 0.5) { o.scale.multiplyScalar(want / longest); o.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(o); }
          // ...and no deeper than its row (a wide pane is deep too: Terra 01a2590a)
          const deep = b.max.z - b.min.z;
          if (deep > CELL - 16) { o.scale.multiplyScalar((CELL - 16) / deep); o.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(o); }
          o.position.set(cx - (b.min.x + b.max.x) / 2, -b.min.y, cz - (b.min.z + b.max.z) / 2);
          /* A SCREW IN STEEL (Joey, 2026-12-12: "the woodscrew looks odd, it's white and not metallic steel looking"): the stage
             paints its bought hardware one fixed light grey (generate.js COLORS Screw #d5dae1) in the plastic finish, which on the
             manual's white page reads as white plastic. A screw, bolt or nut the stage has a model of wears the stand-ins' steel
             below, so every fastener in the tray is the same metal (its copy's materials only: the stage keeps its own) */
          if (/screw|bolt|\bnut\b/i.test(h.name)) { const st = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.85, roughness: 0.35 }); owned.push(st); o.traverse((m) => { if (m.isMesh && m.material && m.material.isMeshStandardMaterial) m.material = st; }); }
        } else if (!h.thumb || /screw|bolt|\bnut\b/i.test(h.name)) {
          /* no model on the stage and no photo (the screws and nuts): a plain stand-in in steel, told by the row's name -
             a screw lying on its side, a hex nut, else a small block. A shape to recognise, not the part's own size */
          const steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.85, roughness: 0.35 }); owned.push(steel);
          const mesh = (g) => { owned.push(g); const m = new THREE.Mesh(g, steel); m.castShadow = true; return m; };
          o = new THREE.Group();
          /* THE SIZE IS THE ROW'S (Joey, 2026-12-09: "are the screws the same length or do they just look that way?" - they
             did: one shape for every screw). A name like "M3×12mm socket head screw" gives the thread and the length; every
             stand-in is drawn at ONE enlargement (HW_K), so an M3×12 is twice an M3×6 and a nut is its thread's nut.
             Head: a socket head is as tall as the thread is wide, a button head about half that. A screw too long for its
             cell is cut to fit (rare: the kit's screws are 6 to 12 mm) */
          const dims = /M(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*mm/i.exec(h.name), thread = /M(\d+(?:\.\d+)?)/i.exec(h.name);
          const dia = thread ? Number(thread[1]) : 3, K = HW_K;
          if (/screw|bolt/i.test(h.name)) {
            const len = Math.min(dims ? Number(dims[2]) * K : 10 * K, CELL - 60), r = (dia / 2) * K, hr = dia * 0.92 * K, hh = (/button/i.test(h.name) ? 0.55 : 1) * dia * K;
            const shaft = mesh(new THREE.CylinderGeometry(r, r, len, 20)), head = mesh(new THREE.CylinderGeometry(hr, hr, hh, 24));
            shaft.rotation.z = Math.PI / 2; head.rotation.z = Math.PI / 2;
            shaft.position.set(hh / 2, hr, 0); head.position.set(-len / 2, hr, 0);   // lying on its side, resting on its head's rim
            o.add(shaft, head); o.rotation.y = -0.5;
            o.userData.shown = K;
          } else if (/\bnut\b/i.test(h.name)) {
            const nr = dia * 1.06 * K, nh = dia * 0.8 * K;   // an M3 nut: 5.5 mm across its flats, 2.4 mm tall
            const nut = mesh(new THREE.CylinderGeometry(nr, nr, nh, 6)); nut.position.y = nh / 2;
            const hole = new THREE.Mesh(new THREE.CircleGeometry((dia / 2) * K, 24), new THREE.MeshBasicMaterial({ color: mine.dark ? 0x1d1e21 : 0x55565c })); hole.rotation.x = -Math.PI / 2; hole.position.y = nh + 0.3;
            owned.push(hole.geometry, hole.material); o.add(nut, hole);
            o.userData.shown = K;
          } else { const blk = mesh(new THREE.BoxGeometry(56, 22, 56)); blk.position.y = 11; o.add(blk); }
          o.position.set(cx, 0, cz);
        } else {   // no model on the stage: its catalog photo lying in the tray (a plain tile if the photo will not load)
          const g = new THREE.PlaneGeometry(92, 92); g.rotateX(-Math.PI / 2);
          const m = new THREE.MeshBasicMaterial({ color: h.thumb ? 0xffffff : (mine.dark ? 0x55565c : 0xb9bcc2) });
          if (h.thumb) new THREE.TextureLoader().load(h.thumb, (t) => { if (input !== mine) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace; m.map = t; m.needsUpdate = true; draw(); }, undefined, () => { m.color.set(mine.dark ? 0x55565c : 0xb9bcc2); draw(); });
          o = new THREE.Mesh(g, m); o.position.set(cx, 1.4, cz); owned.push(g, m);
        }
        o.traverse((c) => { c.userData.hwOf = i; });
        o.userData.tray = true;
        world.add(o);
        tray.push({ obj: o, hw: i, box: new THREE.Box3().setFromObject(o), cx, cz, span: cell.span, shown: o.userData.shown || null });
      });
    }
    // a text summary for screen readers: the canvas itself says nothing (design review #5)
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `3D filament flow: ${flow.filaments.length} filament${flow.filaments.length === 1 ? '' : 's'} on ${flow.spools} spool${flow.spools === 1 ? '' : 's'}, ${Math.round(flow.grams)} g, to ${flow.required} parts (${flow.pieces} pieces)${flow.parts.length > flow.required ? ` and ${flow.parts.length - flow.required} optional` : ''}. Each part's pill opens its details.`);
    view.box.setFromObject(world);
    const c = view.box.getCenter(new THREE.Vector3()), sz = view.box.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.z);
    floor.scale.set(r * 3, r * 3, 1); floor.position.set(c.x, 0, c.z);
    // the mat under everything, a few shades off the panels; the rim light behind the scene
    mat.scale.set(sz.x + 4e5, sz.z + 4e5, 1); mat.position.set(c.x, 0.2, c.z);   // past every edge of the window at any zoom: the mat IS the background
    if (mat.material.color && !CLAY) mat.material.color.set(mine.dark ? 0x2e2f34 : 0xeceaf2);
    if (gridLines) { scene.remove(gridLines); gridLines.geometry.dispose(); gridLines.material.dispose(); gridLines = null; }
    if (GRID_FLOOR) {
      /* the floor and lines as the Build tab RENDERS them (sampled from its dark stage on High: floor ~rgb(20,25,80), lines
         ~rgb(40,112,140); light stage: its table and grid colors), drawn unlit so the flow's own lights cannot brighten them;
         the shadows go on a shadow-only plane above. The cells are 250 mm, about the Build tab's on-screen size at this zoom */
      if (!mat.userData.flat) { mat.material = new THREE.MeshBasicMaterial({ toneMapped: false }); mat.userData.flat = true; }
      mat.material.color.set(mine.dark ? 0x14194f : 0xdadce0);
      floor.position.y = 0.3;
      const cell = 250, size = Math.ceil((Math.max(sz.x, sz.z) + 6000) / (cell * 2)) * cell * 2;
      gridLines = new THREE.GridHelper(size, size / cell, mine.dark ? 0x28708c : 0xc7cad0, mine.dark ? 0x28708c : 0xd4d7db);
      gridLines.material.toneMapped = false;
      gridLines.position.set(Math.round(c.x / cell) * cell, 0.25, Math.round(c.z / cell) * cell);
      gridLines.raycast = () => {};
      scene.add(gridLines);
    }
    if (glowGrid) { scene.remove(glowGrid); glowGrid.geometry.dispose(); glowGrid = null; }
    glowOn = (LOOK === 'glow' || V2) && !!mine.dark;
    for (const o of v2Objs) { scene.remove(o); o.geometry.dispose(); if (o.material.map && o.material.map !== speckleTex) o.material.map.dispose(); o.material.dispose(); }
    v2Objs = [];
    if (glowOn && V2) {
      v2Floor(c, sz);
    } else if (glowOn) {
      floorStops(NIGHT_STOPS);
      mat.material = glowFloorMat; mat.userData.flat = false;
      floor.position.y = 0.3; floor.material.opacity = 0.35;   // the shadows under spools and parts, on top of the gradient
      const cell = 250, half = Math.ceil((Math.max(sz.x, sz.z) + 8000) / (cell * 2)) * cell, x0 = Math.round(c.x / cell) * cell - half, z0 = Math.round(c.z / cell) * cell - half, pos = [];
      for (let k = 0; k <= (half * 2) / cell; k++) { const t = k * cell; pos.push(x0 + t, 0.25, z0, x0 + t, 0.25, z0 + half * 2, x0, 0.25, z0 + t, x0 + half * 2, 0.25, z0 + t); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      glowGrid = new THREE.LineSegments(geo, glowGridMat); glowGrid.raycast = () => {};
      scene.add(glowGrid);
    } else if (mat.material === glowFloorMat) { mat.material = new THREE.MeshStandardMaterial({ color: mine.dark ? 0x2e2f34 : 0xeceaf2, roughness: 0.95 }); mat.receiveShadow = true; floor.material.opacity = 0.2; floor.position.y = 0; }
    rim.position.set(c.x - r, r * 0.6, c.z - r); rim.target.position.copy(c); rim.intensity = mine.dark ? 1.4 : 0.5;
    sun.position.set(c.x - r * 0.5, r * 1.3, c.z - r * 0.35); sun.target.position.copy(c);
    if (CLAY) clayScene(c, r, !!mine.dark);
    Object.assign(sun.shadow.camera, { left: -r * 0.8, right: r * 0.8, top: r * 0.8, bottom: -r * 0.8, near: 1, far: r * 4 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  /* ---------- the camera ---------- */
  function placeCamera() {
    camera.position.copy(view.target).addScaledVector(ISOV, 20000);
    camera.up.set(0, 1, 0); camera.lookAt(view.target);
    // the frustum is the whole window's, off centre so the target lands at the clear area's centre
    const a = clearArea(), per = (view.frameH / view.zoom) / a.h;
    Object.assign(camera, { left: -a.cx * per, right: (a.W - a.cx) * per, top: a.cy * per, bottom: -(a.H - a.cy) * per });
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  /* the view plane: a world point's x and y as the camera sees them (the camera never turns, so this is fixed) */
  const camQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ISOV, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
  const camQi = camQ.clone().invert();
  const plane = (v) => v.clone().applyQuaternion(camQi);
  function extentOf(b) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const q = plane(new THREE.Vector3(x, y, z)); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    return { x0, x1, y0, y1 };
  }
  const setPlaneTarget = (x, y) => { const z = plane(view.target).z; view.target.set(x, y, z).applyQuaternion(camQ); };
  /* THE PLAN'S AXIS: the screen direction the line of parts runs in (world +z as the camera sees it), and across it. A scroll
     follows the plan, not the screen, so the parts stay centred however the view leans */
  const axisOf = () => { const q = plane(new THREE.Vector3(0, 0, 1)); const d = new THREE.Vector2(q.x, q.y).normalize(); const pp = new THREE.Vector2(-d.y, d.x); if (pp.x < 0) pp.negate(); return { d, p: pp }; };
  function alongOf(b) {
    const { d, p } = axisOf(); let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const q = plane(new THREE.Vector3(x, y, z)), s = q.x * d.x + q.y * d.y, t = q.x * p.x + q.y * p.y; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    return { d, p, s0, s1, t0, t1 };
  }
  // the view's centre in axis terms, and back
  const targetST = () => { const { d, p } = axisOf(), q = plane(view.target); return { s: q.x * d.x + q.y * d.y, t: q.x * p.x + q.y * p.y }; };
  const setST = (s, t) => { const { d, p } = axisOf(); setPlaneTarget(d.x * s + p.x * t, d.y * s + p.y * t); };
  // how far along the axis the pane shows: its height over how steeply the axis falls (capped by its width over the run)
  const visAlong = () => { const { d } = axisOf(), c = clearArea(), fh = view.frameH / view.zoom, fw = fh * (c.w / c.h); return Math.min(fh / Math.max(0.2, Math.abs(d.y)), fw / Math.max(0.2, Math.abs(d.x))); };
  /* FRAME: the whole plan when it fits at a readable size (MAX_MM_PX); a bigger plan opens at that size on its start (the
     heaviest group, the top of the flow) and scrolls along its axis (`all` frames everything regardless: Fit all). Margins for
     the pills: more on the right (the xN labels) and the left (the spool labels) */
  /* WHAT IS DRAWN, as the camera sees it: each thing's own box, not one box round them all. On this leaning view the one
     box's far corners are bare floor (above the last part, below the spools), and fitting to it left the plan small in the
     window (Joey, 2026-12-09: "can we autozoom or frame the scene a little better, it feels a bit zoomed out") */
  function sceneExtent() {
    const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }, b = new THREE.Box3();
    for (const o of world.children) {
      if (o.userData.shareOf != null) continue;   // a strand shown only while its part is picked
      b.setFromObject(o); if (b.isEmpty()) continue;
      const q = extentOf(b); e.x0 = Math.min(e.x0, q.x0); e.x1 = Math.max(e.x1, q.x1); e.y0 = Math.min(e.y0, q.y0); e.y1 = Math.max(e.y1, q.y1);
    }
    return isFinite(e.x0) ? e : extentOf(view.box);
  }
  // the margins: room at the right for the parts' tags and at the left and top for the spools' labels
  const FIT_X = 1.2, FIT_Y = 1.1;
  function frame(all = false) {
    const e = sceneExtent(), H = clearArea().h, aspect = clearArea().w / H;
    // the tray alone (a filter that leaves nothing printed) is never framed closer than 600 mm tall: a magnet is not a reason
    // to fill the window. A plan with printed parts is fitted as before (Sol 01a25890: the floor loosened small plans too)
    view.fitH = Math.max(plan && !plan.parts.length ? 600 : 0, (e.y1 - e.y0) * FIT_Y, ((e.x1 - e.x0) * FIT_X) / aspect);
    view.span = alongOf(view.box); view.zoom = 1;
    const a = view.span, wide = ((a.t1 - a.t0) * 1.25) / aspect / Math.max(0.2, Math.abs(a.p.x));   // the plan's width across its run must fit
    const capH = Math.max(MAX_MM_PX * H, wide);
    view.capped = !all && view.fitH > capH + 1e-6;
    if (onView) onView({ capped: view.fitH > capH + 1e-6 });
    if (!view.capped) { view.frameH = view.fitH; setPlaneTarget((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2); draw(); return; }
    view.frameH = capH;
    /* a big group's spools stand beside its middle (flow-layout.js heads): the view opens on them and the join they feed,
       where the flow starts; else on the plan's start */
    const head = plan && plan.towers.find((t) => t.head != null);
    let s0 = a.s0 + visAlong() * 0.46;
    if (head) { const bx = head.stacks.reduce((n, st) => n + st.x, 0) / head.stacks.length, q = plane(new THREE.Vector3((bx + head.exit[0]) / 2, 0, head.cz)); s0 = q.x * a.d.x + q.y * a.d.y; }   // between the block and its join (Terra 01a25389)
    setST(s0, (a.t0 + a.t1) / 2); clampView();
    draw();
  }
  /* frame one box (a section bay, a part a keyboard brought into view): it fills the pane, but never closer than 1.2 m tall */
  function frameBox(b, pad = 1.25) {
    const e = extentOf(b), aspect = clearArea().w / clearArea().h;
    const fh = Math.max(1200, (e.y1 - e.y0) * pad, ((e.x1 - e.x0) * pad) / aspect);
    view.zoom = Math.max(zoomMin(), Math.min(8, view.frameH / fh));
    setPlaneTarget((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2);
    clampView(); draw();
  }
  const zoomMin = () => Math.min(0.6, view.frameH / (view.fitH * 1.05));
  /* keep the view on the plan: a scroll or a drag stops where the plan ends, a margin past it */
  /* the one scroll interval the clamp, the scroll bar and a click on it all use (Sol 01a25338): the view may run up to a
     quarter-view past either end of the plan; null when the plan fits along its run */
  function scrollRange() {
    const a = view.span; if (!a) return null;
    const V = visAlong(), len = a.s1 - a.s0;
    if (V >= len) return null;
    const m = Math.min(V / 4, (len - V) / 2);   // the margin past each end, shrinking to nothing as the plan comes to fit
    return { lo: a.s0 + V / 2 - m, hi: a.s1 - V / 2 + m, V };
  }
  /* THE VIEW GOES ANYWHERE OVER THE PLAN (Joey, 2026-12-08: the dragging "drags diagonally which feels unnatural" and
     "feels really restrictive on where i can drag the view"). Until then a plan that fit along its run was pinned to the
     middle of its axis, so a drag could only slide ACROSS it - a diagonal on this leaning view - and a long plan could only
     run along it. Now the one rule is that the point at the clear area's centre stays over the plan (its box as the camera
     sees it, a tenth more each way), so some of the plan is always in view; inside that a drag moves the view as the hand does */
  function clampView() {
    if (!view.span) return;
    const e = extentOf(view.box), q = plane(view.target), mx = (e.x1 - e.x0) * 0.1, my = (e.y1 - e.y0) * 0.1;
    setPlaneTarget(Math.min(e.x1 + mx, Math.max(e.x0 - mx, q.x)), Math.min(e.y1 + my, Math.max(e.y0 - my, q.y)));
  }
  /* the scroll bar: shown while the plan is longer than the view */
  function updateTrack() {
    /* only for a plan too big to read whole (it opened on its start and runs on past the pane). Zooming in on a plan that
       fits made a bar appear too (Joey: it "feels unnecessary"): a drag moves that view */
    const r = view.capped ? scrollRange() : null; if (!r) { track.hidden = true; return; }
    track.hidden = false;
    const H = track.clientHeight || host.clientHeight, th = Math.max(24, (r.V / (r.V + r.hi - r.lo)) * H);
    const pos = Math.min(1, Math.max(0, (targetST().s - r.lo) / (r.hi - r.lo)));
    thumb.style.height = `${th}px`;
    thumb.style.transform = `translateY(${Math.round(pos * (H - th))}px)`;
  }
  function scrollTo(clientY) {
    moving();
    const r = scrollRange(); if (!r) return;
    const b = track.getBoundingClientRect(), u = Math.min(1, Math.max(0, (clientY - b.top) / b.height));
    setST(r.lo + u * (r.hi - r.lo), targetST().t);
    clampView(); draw();
  }
  track.addEventListener('pointerdown', (ev) => { ev.preventDefault(); track.setPointerCapture(ev.pointerId); scrollTo(ev.clientY); const mv = (e2) => scrollTo(e2.clientY); const up = () => { track.removeEventListener('pointermove', mv); track.removeEventListener('pointerup', up); }; track.addEventListener('pointermove', mv); track.addEventListener('pointerup', up); });

  /* ---------- the labels: pills placed together each draw ---------- */
  const toScreen = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * host.clientWidth, y: (1 - p.y) / 2 * host.clientHeight }; };
  function pill(lines, cls) {
    const el = document.createElement('div');
    el.className = 'pf3-pill' + (cls ? ' ' + cls : '');
    lines.forEach((t, i) => { const s = document.createElement(i ? 'small' : 'b'); s.textContent = t; el.appendChild(s); });
    overlay.appendChild(el);
    return el;
  }
  function labels() {
    // the focused pill is rebuilt with the rest: note which it was, so focus comes back to its successor
    const act = document.activeElement && overlay.contains(document.activeElement) ? document.activeElement : null;
    const was = act ? { part: act.dataset.part, spool: act.dataset.spool, group: act.dataset.group, bay: act.dataset.bay } : null;
    overlay.replaceChildren(); leaders.replaceChildren();
    if (!input || !plan) return;
    const { flow, labelOf, gramsText } = input;
    const chips = chipNames(flow.filaments);
    const W = host.clientWidth, H = host.clientHeight;
    leaders.setAttribute('viewBox', `0 0 ${W} ${H}`); leaders.setAttribute('width', W); leaders.setAttribute('height', H);
    const placed = parts.map((p) => screenBox(p.box));   // the parts themselves are not covered
    // a label goes only in the clear area: under the list or a bar it would not be seen
    const ca = clearArea(), X0 = ca.x, Y0 = ca.y, X1 = ca.x + ca.w, Y1 = ca.y + ca.h;
    const free = (r) => r.x >= X0 + 2 && r.y >= Y0 + 2 && r.x + r.w <= X1 - 2 && r.y + r.h <= Y1 - 2 && !placed.some((o) => r.x < o.x + o.w + 3 && r.x + r.w + 3 > o.x && r.y < o.y + o.h + 2 && r.y + r.h + 2 > o.y);
    const at = (el, r) => { el.style.transform = `translate(${Math.round(r.x)}px, ${Math.round(r.y)}px)`; placed.push(r); return r; };
    /* try spots in order; the first free one wins, else the first on-screen one (marked crowded), so no label is ever dropped */
    /* a part's tag goes only where it is free (`strict`: Joey, "as long as they don't overlap or are too crowded"); without a
       spot it stays OFF, unseen but still a keyboard stop. Spools and group totals always show (Sol 01a25323) */
    const place = (el, spots, anchor, strict = false) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      const rects = spots.map(([x, y, ax]) => ({ x: ax === 'right' ? x - w : ax === 'left' ? x : x - w / 2, y: y - h / 2, w, h }));
      let k = rects.findIndex(free);
      if (k < 0 && strict) return null;
      // no free spot: the first one inside the clear area, over whatever is there, before one under the list or a bar (Sol 01a257c8)
      if (k < 0) { k = Math.max(0, rects.findIndex((r) => r.x >= X0 + 2 && r.y >= Y0 + 2 && r.x + r.w <= X1 - 2 && r.y + r.h <= Y1 - 2)); el.classList.add('crowded'); }
      const r = at(el, rects[k]);
      if (anchor && k > 0) line(anchor, { x: r.x + (spots[k][2] === 'right' ? r.w : 0), y: r.y + r.h / 2 });
      return r;
    };
    // each spool tower's label above it (the manual prints its spools' names on the page: its pills come back only zoomed well out)
    for (const t of plan.towers) {
      const ghost = MANUAL && view.zoom > cnum('pillzoom', 0.7) ? manualNames.get(t.id) : null;
      if (MANUAL && view.zoom > cnum('pillzoom', 0.7) && !ghost) continue;
      const fl = flow.filaments.find((x) => x.id === t.id);
      const sub = spoolWords(fl, gramsText);
      const el = pill([chips[flow.filaments.indexOf(fl)]], 'spool chip');
      const dot = document.createElement('i'); dot.style.background = input.D(fl.hex); el.prepend(dot);
      el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${labelOf(fl)}: ${sub}`);
      el.dataset.spool = t.id; el._details = { name: labelOf(fl), sub, hex: input.D(fl.hex) };
      // a filament the filter has picked is marked, as its chip in the filter's panel is
      if (input.colorsOn && input.colorsOn.has(t.id)) { el.classList.add('on'); el.setAttribute('aria-pressed', 'true'); } else el.setAttribute('aria-pressed', 'false');
      // above the tower at the back (a big group's block, flow-layout.js towerGrid, has towers in front of it); else the last
      const st = t.head != null ? t.stacks.reduce((m, x) => (x.z < m.z || (x.z === m.z && x.x > m.x) ? x : m)) : t.stacks[t.stacks.length - 1];
      const top = toScreen(new THREE.Vector3(st.x, STACK * st.n + 10, st.z));
      const side = toScreen(new THREE.Vector3(st.x - FLOOR.SPOOL_D / 2, 0, st.z));
      // above the tower, else beside it, else climbing up and out to the left until a spot is free
      const spots = [[top.x, top.y - 16], [side.x - 8, side.y, 'right']];
      for (let k = 1; k <= 8; k++) spots.push([side.x - 8 - k * 14, side.y - k * 30, 'right'], [top.x - k * 20, top.y - 16 - k * 30]);
      if (ghost) {   // the manual: the chip lies unseen over the spool's printed name, its click and its hover card the name's
        const cs = [[ghost.x0, ghost.z0], [ghost.x1, ghost.z0], [ghost.x0, ghost.z1], [ghost.x1, ghost.z1]].map(([gx, gz]) => toScreen(new THREE.Vector3(gx, 0.2, gz)));
        const gx0 = Math.min(...cs.map((q) => q.x)), gx1 = Math.max(...cs.map((q) => q.x)), gy0 = Math.min(...cs.map((q) => q.y)), gy1 = Math.max(...cs.map((q) => q.y));
        el.classList.add('ghost'); el.style.width = `${Math.round(gx1 - gx0)}px`; el.style.height = `${Math.round(gy1 - gy0)}px`; el.style.padding = '0';
        at(el, { x: gx0, y: gy0, w: gx1 - gx0, h: gy1 - gy0 });
        continue;
      }
      place(el, spots, top);
    }
    // the group grams beside each node
    plan.nodes.forEach((nd, gi) => {
      const g = flow.groups[gi]; if (!nd || !(g.grams > 0)) return;
      // "143 g · mixed" beside its band, not on it (design review #4); its card and the note say the shares are unknown
      /* with one part picked, its group's label tells that part's share, the strand lit back to the spool (Joey: "that number
         should definitely change"), not the trunk's total */
      const picked = focus && focus.part != null && g.parts.includes(focus.part) ? flow.parts[focus.part] : null;
      // the part's share against its trunk's total (Joey: "118g/1.318g?"), one unit at the end to keep it short
      const el = pill([picked ? `${Math.round(picked.grams).toLocaleString('en-US')} / ${gramsText(g.grams)}` : `${gramsText(g.grams)}${g.multi ? ' · mixed' : ''}${g.optional ? ' · optional' : ''}`], 'group' + (picked ? ' share' : ''));
      if (g.multi) el.title = 'Weighed whole: how much of each color is not known';
      el.dataset.group = String(gi);
      const a = toScreen(new THREE.Vector3(nd.x - 60, 0, nd.z - nd.tw / 2 - 45)), b = toScreen(new THREE.Vector3(nd.x - 60, 0, nd.z + nd.tw / 2 + 45));
      place(el, [[a.x, a.y - 12], [b.x, b.y + 12], [a.x - 70, a.y - 30], [b.x - 70, b.y + 30], [a.x - 140, a.y - 48], [b.x - 140, b.y + 48]]);
    });
    /* THE SECTION BAYS' labels (Sol 01a25323). Zoomed out, a bay is one label, "Drawers / 41 types · 9.2 kg", and its parts'
       tags stay off; zoomed in until its rows are about a tag apart, the bay label shrinks to a heading and each part's own tag
       comes back where it fits (Joey: "if we zoom in would we maybe want it to then split to show individual tags?") */
    const detail = new Set(), bayOf = new Map();
    (plan.bays || []).forEach((bay, bi) => {
      for (const pi of bay.parts) bayOf.set(pi, bi);
      const a = toScreen(new THREE.Vector3(bay.x0, 0, bay.z0)), b = toScreen(new THREE.Vector3(bay.x0, 0, bay.z1));
      const pitch = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, bay.rows || bay.types);   // a row of the bay on screen (two lanes)
      const deep = pitch >= 30;
      if (deep) detail.add(bi);
      if (Math.max(a.y, b.y) < Y0 || Math.min(a.y, b.y) > Y1) return;   // off the clear area
      const name = bay.section || 'Other parts';
      /* parts with no slicer estimate add nothing to the sum, so say so rather than "0 g" (Joey: "why are drawer inserts 0
         grams?": the K-cup inserts have no weight in the grams table yet) */
      const unpriced = bay.parts.filter((pi) => flow.parts[pi].unpriced).length;
      const gText = unpriced === bay.parts.length ? 'no estimate' : unpriced ? `${gramsText(bay.grams)} + ${unpriced} without estimate` : gramsText(bay.grams);
      const el = pill(deep ? [`${name} · ${gText}`] : [name, `${bay.types} types · ${bay.pieces} pieces · ${gText}`], 'bay' + (deep ? ' heading' : ''));
      el.dataset.bay = String(bi); el.tabIndex = 0; el.setAttribute('role', 'button');
      el.setAttribute('aria-label', `${name}: ${bay.types} types, ${bay.pieces} pieces, ${gText}. Show this section`);
      // in the strip at its top (flow-layout.js BAY_HEAD), clear of its parts; a little further in if something sits there
      const at0 = toScreen(new THREE.Vector3(bay.x0 + 24, 0, bay.z0 + FLOOR.BAY_HEAD / 2 + 10));
      const sp = [[at0.x, at0.y, 'left']];
      for (let k = 1; k <= 6; k++) sp.push([at0.x + k * 40, at0.y, 'left'], [at0.x, at0.y + k * 22, 'left']);
      place(el, sp);
    });
    /* each part's xN on the floor beside it, sliding out along the floor with a leader only when it must. The picked part
       first, then the heaviest: where two tags want one spot, the bigger part keeps it, and a required part before an optional one */
    const ordered = parts.slice().sort((p, q) => (focus && focus.part === q.part) - (focus && focus.part === p.part) || !!input.flow.parts[p.part].optional - !!input.flow.parts[q.part].optional || input.flow.parts[q.part].grams - input.flow.parts[p.part].grams);
    for (const p of ordered) {
      const fp = flow.parts[p.part], floored = fp.grams * plan.scale < plan.minW;
      const sub = [floored || fp.unpriced ? (fp.unpriced ? 'no estimate' : gramsText(fp.grams)) : null, fp.optional ? 'optional' : null].filter(Boolean).join(' · ');   // no size note here (Joey: it "makes the text bubble much larger"); the card and the hover name say it
      const have = input.done ? input.done[p.part] : 0, all = input.done && have >= fp.qty;
      const q = all ? `✓ ×${fp.qty}` : have ? `${have}/${fp.qty}` : `×${fp.qty}`;
      // a part in a row has one line, "×1 · 67 g", to fit the gap in front of it
      const el = pill(p.row != null ? [sub ? `${q} · ${sub}` : q] : [q, ...(sub ? [sub] : [])], (all ? 'done ' : '') + 'qty' + (p.display > 1.01 ? ' enlarged' : '') + (fp.qty === 1 && !sub ? ' one' : ''));   // a lone ×1 steps back (design review: 13 of 18 pills said ×1)
      el.dataset.part = String(p.part);
      // a dashed band says why here: the notes that said it under the picture are gone (Terra 01a25882)
      if (floored && !fp.unpriced) el.title = 'Its band is dashed: too little filament to draw to scale';
      // a keyboard way in to every part (design review #5): Enter or Space opens its card
      el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${input.nameOf ? input.nameOf(fp) : fp.name} ×${fp.qty}${fp.optional ? ', optional' : ''}: details`);
      const anchor = toScreen(new THREE.Vector3(p.box.max.x, 0, p.cz));
      const mine = focus && focus.part === p.part, bi = bayOf.get(p.part);
      const off = () => { el.classList.add('off'); el.style.transform = `translate(${Math.round(anchor.x)}px, ${Math.round(anchor.y)}px)`; };
      // a tag whose part is off the pane, or in a bay seen from afar, stays off (the picked part's always tries)
      if (!mine && ((bi != null && !detail.has(bi)) || anchor.x < X0 - 40 || anchor.x > X1 + 40 || anchor.y < Y0 - 40 || anchor.y > Y1 + 40)) { off(); continue; }
      const spots = [];
      /* a part in a row (a big group's bay): its tag just in front of it or right beside it, never slid far with a leader
         across other parts (Joey: tags only "as long as they don't overlap or are too crowded"); else it waits for zoom */
      if (p.row != null && !mine) {
        // measured on the part's own box on screen (its height included), so the tag clears the part it names
        const sb = screenBox(p.box), th = el.offsetHeight || 18;
        spots.push([sb.x + sb.w / 2, sb.y + sb.h + th / 2 + 3], [sb.x + sb.w * 0.25, sb.y + sb.h + th / 2 + 3, 'left'], [sb.x + sb.w + 4, sb.y + sb.h - th / 2, 'left'], [sb.x + sb.w + 4, sb.y + sb.h * 0.55, 'left']);
      } else {
        for (let k = 0; k < 9; k++) { const s = toScreen(new THREE.Vector3(p.box.max.x + 24 + k * 90, 0, p.cz)); spots.push([s.x, s.y, 'left']); }
        // a small part in a crowd: a lane just below or above its slide (the second lane of the sketches)
        for (let k = 0; k < 6; k++) { const s = toScreen(new THREE.Vector3(p.box.max.x + 60 + k * 90, 0, p.cz)); spots.push([s.x, s.y + 24, 'left'], [s.x, s.y - 24, 'left']); }
        // and, in a tight cluster, the other side of the part and the floor below it
        const lft = toScreen(new THREE.Vector3(p.box.min.x - 20, 0, p.cz));
        for (let k = 0; k < 6; k++) spots.push([lft.x - k * 30, lft.y + k * 22, 'right'], [anchor.x + k * 26, anchor.y + 30 + k * 26, 'left']);
      }
      if (!place(el, spots, anchor, !mine)) off();
    }
    /* the tray's heading and each bought item's count (they open its card, as a part's tag does) */
    if (trayBox && tray.length) {
      if (!MANUAL) {   // the manual prints its hardware box's title on the page instead
        const hd = pill([`To buy · ${tray.length} item${tray.length === 1 ? '' : 's'}`], 'group tray');
        hd.title = 'Bought, not printed';
        if (trayInk) hd.style.color = '#2b2c31';
        const a0 = toScreen(new THREE.Vector3(trayBox.x0 + 26, 0, trayBox.z0 + 30));
        place(hd, [[a0.x, a0.y, 'left'], [a0.x, a0.y - 22, 'left']]);
      }
      for (const t of tray) {
        const h = input.hardware[t.hw]; if (!h) continue;
        const el = pill([`×${h.qty}`], 'qty hw');
        el.dataset.hw = String(t.hw); el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${h.name} ×${h.qty}: bought, not printed. Details`);
        if (MANUAL) {   // the manual prints the count in the item's cell: the tag lies unseen over the cell, as a spool's chip over its printed name, so the cell is a click and a keyboard stop that opens the item's card
          /* seen at the iso angle a square is a diamond, and the box inside a diamond is half its outer box's width and height, about
             its middle: the tag is that box for a square of the cell's short side, centred in the cell, so it never reaches over a
             neighbour's cell (the whole outer box did and took the neighbour's clicks; Sol 01a26833: halving a double cell's outer
             box still reached a quarter of a cell past its long sides) */
          // 0.45 of the short side, not 0.5: neighbours' boxes meet at a corner, and whole pixels would make them overlap there
          const m = Math.min((t.span || 1) * TRAY_CELL, TRAY_CELL) * 0.45;
          const cs = [[t.cx - m, t.cz - m], [t.cx + m, t.cz - m], [t.cx - m, t.cz + m], [t.cx + m, t.cz + m]].map(([gx, gz]) => toScreen(new THREE.Vector3(gx, 0.2, gz)));
          const w = (Math.max(...cs.map((q) => q.x)) - Math.min(...cs.map((q) => q.x))) / 2, hh = (Math.max(...cs.map((q) => q.y)) - Math.min(...cs.map((q) => q.y))) / 2;
          const mid = toScreen(new THREE.Vector3(t.cx, 0.2, t.cz));
          el.classList.add('ghost'); el.style.width = `${Math.round(w)}px`; el.style.height = `${Math.round(hh)}px`; el.style.padding = '0';
          at(el, { x: mid.x - w / 2, y: mid.y - hh / 2, w, h: hh });
          continue;
        }
        const sp = toScreen(new THREE.Vector3(t.cx + 44, 0, t.cz + 44));
        place(el, [[sp.x, sp.y, 'left'], [sp.x, sp.y + 22, 'left'], [sp.x - 70, sp.y + 22, 'left']]);
      }
    }
    if (was) {
      const sel = was.part != null ? `[data-part="${was.part}"]` : was.spool != null ? `[data-spool="${CSS.escape(was.spool)}"]` : was.group != null ? `[data-group="${was.group}"]` : was.bay != null ? `[data-bay="${was.bay}"]` : null;
      const n = sel && overlay.querySelector(sel);
      if (n) { n.classList.remove('off'); n.focus({ preventScroll: true }); }
    }
  }
  /* THE SPOOL CHIP'S DETAILS: a popover beside the chip on hover or focus, pinned by a click (touch's way in); the chip never
     grows, so it cannot push a label (Astra 01a252b5) */
  const popEl = document.createElement('div');
  popEl.className = 'pf3-pop'; popEl.hidden = true; host.appendChild(popEl);
  let pinned = null;
  function showPop(chip, pin = false) {
    const d = chip._details; if (!d) return;
    if (pin) pinned = chip.dataset.spool;
    popEl.replaceChildren();
    const h = document.createElement('b'); h.textContent = d.name;
    const i = document.createElement('i'); i.style.background = d.hex; h.prepend(i);
    const sm = document.createElement('small'); sm.textContent = d.sub;
    popEl.append(h, sm); popEl.hidden = false;
    const ca = clearArea(), cr = chip.getBoundingClientRect(), hr = host.getBoundingClientRect(), pw = popEl.offsetWidth, ph = popEl.offsetHeight;
    let x = cr.right - hr.left + 8; if (x + pw > ca.x + ca.w - 4) x = cr.left - hr.left - pw - 8;
    const y = Math.min(Math.max(ca.y + 4, cr.top - hr.top + cr.height / 2 - ph / 2), ca.y + ca.h - ph - 4);
    popEl.style.transform = `translate(${Math.round(Math.max(ca.x + 4, x))}px, ${Math.round(y)}px)`;
  }
  const hidePop = () => { if (!pinned) popEl.hidden = true; };
  overlay.addEventListener('mouseover', (e) => { const c = e.target.closest && e.target.closest('.pf3-pill.chip'); if (c) showPop(c); });
  overlay.addEventListener('mouseout', (e) => { const c = e.target.closest && e.target.closest('.pf3-pill.chip'); if (c && !c.contains(e.relatedTarget)) hidePop(); });
  overlay.addEventListener('focusin', (e) => { const c = e.target.closest && e.target.closest('.pf3-pill.chip'); if (c) showPop(c); });
  overlay.addEventListener('focusout', () => hidePop());
  overlay.addEventListener('keydown', (e) => {
    const c = e.target.closest && e.target.closest('.pf3-pill.chip');
    /* A SPOOL CHIP IS THE COLOR FILTER (Joey, 2026-12-08: "yes make the spool chip the color filter"). Until then a click
       pinned its details and spotlit what the filament prints, which looked like the filter's Color chip and did less. The
       click is the tab's now (onSpool: parts-flow.js toggles the filter and opens the spool's card); hover and focus still
       show its details here */
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); popEl.hidden = true; if (onSpool) onSpool(c.dataset.spool); }
    if (e.key === 'Escape') { pinned = null; popEl.hidden = true; focusOn(null); }
  });
  overlay.addEventListener('click', (e) => {
    const c = e.target.closest && e.target.closest('.pf3-pill.chip');
    if (!c) return;
    popEl.hidden = true;
    if (onSpool) onSpool(c.dataset.spool);
  });
  /* after a redraw (a pan or zoom moves the chips), a pinned popover follows its chip */
  function refreshPop() {
    if (!pinned) { popEl.hidden = true; return; }
    const c = overlay.querySelector(`.pf3-pill.chip[data-spool="${CSS.escape(pinned)}"]`);
    if (c) showPop(c); else { pinned = null; popEl.hidden = true; }
  }

  /* THE SPOTLIGHT (design review #1: a click opened the card, but nothing in the scene said what was picked). A part: it, its
     branch, its group's trunk and hairlines, and the spools they come from stay lit; the rest dims. A spool chip: everything
     that filament prints. Cleared by a click on the floor, Escape or closing the card. The parts share the stage's materials,
     so a dimmed part wears a see-through copy (cached per material) and gets its own back after */
  let focus = null;
  const dimCache = new Map();
  const dimOf = (m, level = 0.14) => { const k = `${m.uuid}|${level}`; let d = dimCache.get(k); if (!d) { d = m.clone(); d.transparent = true; d.opacity = level; d.depthWrite = false; dimCache.set(k, d); } return d; };
  function related() {
    if (!focus || !input || !plan) return null;
    const { flow } = input;
    const r = { parts: new Set(), groups: new Set(), branches: new Set(), spools: new Set(), hairs: new Set() };
    if (focus.part != null) {
      const gi = flow.groups.findIndex((g) => g.parts.includes(focus.part)); if (gi < 0) return null;
      r.parts.add(focus.part); r.groups.add(gi); r.branches.add(focus.part);
      for (const id of flow.groups[gi].ids) { r.spools.add(id); r.hairs.add(`${gi}|${id}`); }
    } else if (focus.spool != null) {
      flow.groups.forEach((g, gi) => { if (!g.ids.includes(focus.spool)) return; r.groups.add(gi); for (const pi of g.parts) { r.parts.add(pi); r.branches.add(pi); } r.hairs.add(`${gi}|${focus.spool}`); });
      r.spools.add(focus.spool);
    }
    return r;
  }
  function setDim(obj, dim, level = 0.14) {
    obj.traverse((m) => {
      if (!m.material || Array.isArray(m.material) || m.material.colorWrite === false) return;
      if (m.isLineSegments) { if (m.userData.opacity == null) m.userData.opacity = m.material.opacity; m.material.transparent = true; m.material.opacity = dim ? Math.min(0.08, level) : m.userData.opacity; return; }   // the original kept before the first dim (Sol 01a25304)
      if (!m.isMesh) return;
      if (m.userData.partOf != null && !m.userData.ownMat) {   // a part: swap to the shared material's see-through copy
        if (dim && m.userData.lit && m.userData.litLevel !== level) { m.material = m.userData.lit; m.userData.lit = null; }
        if (dim && !m.userData.lit) { m.userData.lit = m.material; m.material = dimOf(m.material, level); m.userData.litLevel = level; }
        else if (!dim && m.userData.lit) { m.material = m.userData.lit; m.userData.lit = null; }
        return;
      }
      if (m.userData.baseOpacity == null) m.userData.baseOpacity = m.material.opacity;
      m.material.transparent = dim || m.userData.baseOpacity < 1; m.material.opacity = dim ? Math.min(level, m.userData.baseOpacity) : m.userData.baseOpacity;
      m.material.depthWrite = !dim && m.userData.baseOpacity >= 1; m.material.needsUpdate = true;
    });
  }
  function applyFocus() {
    const r = related();
    /* TICKING PARTS OFF (design review): with Track my build on, a part whose pieces are all in hand, and its branch, fade to
       about a third; a spotlight overrides it */
    const doneAll = (pi) => !!(input && input.done && input.done[pi] >= input.flow.parts[pi].qty);
    for (const o of world.children) {
      if (o.userData.tray) continue;   // the tray of bought parts is outside the flow: no spotlight reaches it, no tick fades it
      if (!r && o.userData.shareOf != null) { if (o.visible) shadowDirty = true; o.visible = false; continue; }
      let lit = true;
      if (r) {
        if (o.userData.shareOf != null) { const v = !!(focus && focus.part === o.userData.shareOf); if (o.visible !== v) shadowDirty = true; o.visible = v; continue; }
        // a picked part lights its own strand, not its group's whole trunk; a picked spool lights the trunks it feeds
        if (o.userData.band) { const b = o.userData.band; lit = b.kind === 'trunk' ? r.groups.has(b.group) && !(focus && focus.part != null) : r.branches.has(b.part); }
        else if (o.userData.hair) lit = r.hairs.has(`${o.userData.hair.group}|${o.userData.hair.id}`);
        else if (o.userData.spoolOf != null) lit = r.spools.has(o.userData.spoolOf);
        else { let pi = null; o.traverse((c) => { if (pi == null && c.userData.partOf != null) pi = c.userData.partOf; }); if (pi != null) lit = r.parts.has(pi); }
      }
      if (!r) {
        // a trunk's lane of parts in hand, or a trunk whose parts are all in hand, fades with them (build: TICKED PARTS)
        if (o.userData.band && o.userData.band.kind === 'trunk') { setDim(o, !!(o.userData.laneDone || (o.userData.band.allDone && input && input.done)), 0.33); continue; }
        let pi = o.userData.band ? (o.userData.band.kind === 'branch' ? o.userData.band.part : null) : null; if (pi == null && !o.userData.band && !o.userData.hair && o.userData.spoolOf == null) o.traverse((c) => { if (pi == null && c.userData.partOf != null) pi = c.userData.partOf; }); setDim(o, pi != null && doneAll(pi), 0.33); continue;
      }
      setDim(o, !lit);
    }
    leaders.style.opacity = r ? '0.25' : '';
    overlay.querySelectorAll('.pf3-pill').forEach((el) => {
      let lit = true;
      if (r) lit = el.dataset.part != null ? r.parts.has(Number(el.dataset.part)) : el.dataset.spool != null ? r.spools.has(el.dataset.spool) : el.dataset.group != null ? r.groups.has(Number(el.dataset.group)) : true;   // with a part picked, its group's label carries that part's share and stays lit
      el.classList.toggle('dim', !lit);
    });
  }
  /* GLOW2's floor: the plate under the plan (a rounded rectangle past its edges), the stage around it, the shadows on top,
     and with ?flowpools=1 a soft pool of light under each spool tower and each part (the spotlit studio) */
  function v2Floor(c, sz) {
    const F = FLOORS[FLOOR2];
    if (F.around === 'night' || F.around === 'vignette') { floorStops(F.around === 'night' ? NIGHT_STOPS : VIGNETTE_STOPS); mat.material = glowFloorMat; mat.userData.flat = false; }
    else { mat.material = new THREE.MeshBasicMaterial({ color: F.around, toneMapped: false }); mat.userData.flat = true; }
    floor.position.y = 0.36; floor.material.opacity = F.light ? 0.22 : 0.4;
    if (F.plate != null) {
      const b = view.box, m = 320, x0 = b.min.x - m, x1 = b.max.x + m, z0 = b.min.z - m, z1 = b.max.z + m;
      const plateMat = F.speckle ? new THREE.MeshBasicMaterial({ map: speckleTexture().clone(), side: THREE.DoubleSide, toneMapped: false }) : new THREE.MeshBasicMaterial({ color: F.plate, side: THREE.DoubleSide, toneMapped: false });
      if (F.speckle) { plateMat.map.needsUpdate = true; plateMat.map.repeat.set((x1 - x0) / 420, (z1 - z0) / 420); }
      const plate = new THREE.Mesh(roundedPlate(x0, z0, x1, z1, 90), plateMat); plate.position.y = 0.3; plate.raycast = () => {};
      if (F.speckle) {   // the plate's uv from its own extent, so the speckle tiles at 420 mm
        const pa = plate.geometry.attributes.position, uv = [];
        for (let i = 0; i < pa.count; i++) uv.push((pa.getX(i) - x0) / (x1 - x0), (pa.getZ(i) - z0) / (z1 - z0));
        plate.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      }
      scene.add(plate); v2Objs.push(plate);
      if (F.light) {   // a light table: brightest in the middle, a step dimmer toward its rim
        const glowM = new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: radialTexture(), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
        const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), glowM); g.position.set((x0 + x1) / 2, 0.32, (z0 + z1) / 2); g.raycast = () => {};
        scene.add(g); v2Objs.push(g);
      }
    }
    if (POOLS && !F.light) {
      const spots = [];
      for (const t of plan.towers) for (const st of t.stacks) spots.push([st.x, st.z, 260]);
      for (const p of parts) { const bb = p.box; spots.push([(bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 1.4 + 80]); }
      const pm = new THREE.MeshBasicMaterial({ color: 0xb8bcc8, alphaMap: radialTexture(), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      for (const [x, z, d] of spots) { const q = new THREE.Mesh(new THREE.PlaneGeometry(d, d).rotateX(-Math.PI / 2), pm); q.position.set(x, 0.33, z); q.raycast = () => {}; scene.add(q); v2Objs.push(q); }
    }
  }
  /* THE CLAY LOOK, per draw: every lit material in the flow swapped for a matte copy (a part's materials are the stage's own, so
     they are copied, never changed; a custom shader - a Chevron strip mix, a silk sheen - comes along), the floor a mid grey
     that takes the shadows, the sun low and to the side so they fall long, no rim light */
  function clayOf(src) {
    let c = clayMats.get(src.uuid);
    if (c) return c;
    c = src.clone();
    if (src.onBeforeCompile) c.onBeforeCompile = src.onBeforeCompile;
    if (src.customProgramCacheKey) c.customProgramCacheKey = src.customProgramCacheKey;
    /* SATIN, NOT MATTE (Joey, 2026-12-10, of the first try: "the black cases look like a void, like musou black"): black shows its
       shape by its sheen, the faces that catch the sky or a light; fully matte it had none. A satin roughness and the studio's
       reflections keep that; and the darkest colours are lifted to a real plastic's black (about 3% reflectance where a #1c1c1e
       swatch is 1%) on the 3D parts only - a band and a swatch stay exact */
    c.roughness = 0.6; c.metalness = 0; c.envMapIntensity = 1;
    if (c.isMeshPhysicalMaterial) { c.clearcoat = 0; c.sheen = 0; c.iridescence = 0; c.specularIntensity = 0.7; }
    if (c.color) { const k = 0.2126 * c.color.r + 0.7152 * c.color.g + 0.0722 * c.color.b; if (k < 0.03) c.color.lerp(new THREE.Color(0.032, 0.032, 0.034), 1 - k / 0.03); }
    clayMats.set(src.uuid, c); owned.push(c);
    return c;
  }
  /* a dark part in its TRUE material (Sol 01a2637c, D: "a controlled charcoal lift is reasonable for 3D readability ... keep
     ribbon and swatch unchanged"; black plastic shows its shape by its reflections, so a little more of them): a colour darker
     than ?clayb= is raised to it, its hue kept (a navy stays navy); the finish and any custom shader come along */
  const linOf = (v) => Math.pow((v / 255 + 0.055) / 1.055, 2.4);   // an sRGB 0-255 grey as a linear luminance
  function trueDarkOf(src, dark) {
    const CLAY_BL = linOf(dark ? CLAY_B_DARK : CLAY_B);
    if (!src.color) return src;
    const k = 0.2126 * src.color.r + 0.7152 * src.color.g + 0.0722 * src.color.b;
    if (k >= CLAY_BL) return src;
    let c = clayMats.get(src.uuid);
    if (c) return c;
    c = src.clone();
    if (src.onBeforeCompile) c.onBeforeCompile = src.onBeforeCompile;
    if (src.customProgramCacheKey) c.customProgramCacheKey = src.customProgramCacheKey;
    if (k < CLAY_BL * 0.08) c.color.setRGB(CLAY_BL, CLAY_BL, CLAY_BL * 1.04);
    else { c.color.multiplyScalar(CLAY_BL / k); c.color.r = Math.min(1, c.color.r); c.color.g = Math.min(1, c.color.g); c.color.b = Math.min(1, c.color.b); }
    c.roughness = Math.min(c.roughness, 0.45); c.envMapIntensity = 0.9;
    if (c.isMeshPhysicalMaterial) c.specularIntensity = 1;
    clayMats.set(src.uuid, c); owned.push(c);
    return c;
  }
  /* 3. THE CONTACT SHADOW (Sol 01a2637c, B: "a cached, top-down depth contact-shadow texture covering the parts region ...
     rebuild only when geometry/layout changes ... exclude ribbons and transparent spool flanges"): an orthographic camera on
     the floor looking up draws every part, spool and tray item's underside into a texture, darker the nearer it is to the
     floor (none above ?claych=); the texture is blurred and laid on the floor. Drawn once per build, not per frame, so a
     redraw costs one textured plane. Anything see-through stays out of it (Sol 01a2637c: "exclude ... transparent spool
     flanges"; left in, the floor under each clear flange went dark and every spool sat in a black pool) */
  const contact = { group: new THREE.Group(), plane: null, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), a: null, b: null, blur: null, quad: null, qcam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), depth: null };
  scene.add(contact.group);
  function contactShadow(box) {
    const C = contact;
    if (!(CLAY_C > 0) || box.isEmpty()) { C.group.visible = false; return; }
    const pad = CLAY_CB * 3, w = box.max.x - box.min.x + pad * 2, d = box.max.z - box.min.z + pad * 2;
    const long = PHONE ? 512 : 1024, tw = Math.max(16, Math.round(w >= d ? long : (long * w) / d)), th = Math.max(16, Math.round(d >= w ? long : (long * d) / w));
    if (!C.a) {
      const opt = { type: THREE.HalfFloatType };
      C.a = new THREE.WebGLRenderTarget(tw, th, opt); C.b = new THREE.WebGLRenderTarget(tw, th, opt);
      C.a.texture.generateMipmaps = C.b.texture.generateMipmaps = false;
      C.depth = new THREE.MeshDepthMaterial({ depthTest: true, depthWrite: true, side: THREE.DoubleSide });
      C.depth.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), 1.0 - fragCoordZ );');
      };
      // the blur: separable, 9 taps, in texels along uDir
      C.blur = new THREE.ShaderMaterial({
        uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2() } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
          void main() { float w[5]; w[0] = 0.2270270; w[1] = 0.1945946; w[2] = 0.1216216; w[3] = 0.0540541; w[4] = 0.0162162;
            vec4 s = texture2D(tMap, vUv) * w[0];
            for (int i = 1; i < 5; i++) { s += texture2D(tMap, vUv + uDir * float(i)) * w[i]; s += texture2D(tMap, vUv - uDir * float(i)) * w[i]; }
            gl_FragColor = s; }`,
        depthTest: false, depthWrite: false,
      });
      C.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), C.blur);
      C.plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, color: 0x000000 }));
      C.plane.scale.y = -1;   // drawn from below, the texture is the floor seen upside down (three's webgl_shadow_contact)
      C.plane.renderOrder = 1; C.plane.raycast = () => {};
      C.cam.rotation.x = Math.PI / 2;   // looking up, from just under the floor: a part's underside is at y = 0
      C.cam.position.y = -0.5; C.plane.position.y = 0.3;   // the plane just over the mat (0.2)
      C.group.add(C.plane, C.cam);
    } else if (C.a.width !== tw || C.a.height !== th) { C.a.setSize(tw, th); C.b.setSize(tw, th); }
    C.group.visible = true;
    C.group.position.set((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2);
    C.plane.geometry.dispose(); C.plane.geometry = new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2);
    Object.assign(C.cam, { left: -w / 2, right: w / 2, top: d / 2, bottom: -d / 2, near: 0, far: CLAY_CH + 0.5 });
    C.cam.updateProjectionMatrix();
    C.plane.material.map = C.a.texture; C.plane.material.opacity = CLAY_C; C.plane.material.needsUpdate = true;
    // what stands on the floor, only: the bands and hairlines lie on it, the mat and the floor ARE it
    const hide = [mat, floor, C.plane, ...flaps.map((f) => f.mesh)];   // a flap moves as its sheet slides in: the sun's shadow covers it
    world.traverse((o) => {
      if (!o.visible) return;
      if (o.userData.band || o.userData.hair || (o.isMesh && [].concat(o.material).some((m) => m && m.transparent))) hide.push(o);
    });
    if (gridLines) hide.push(gridLines);
    const was = hide.map((o) => o.visible);
    for (const o of hide) o.visible = false;
    const bg = scene.background, auto = renderer.shadowMap.autoUpdate, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), tm = renderer.toneMapping;
    scene.background = null; scene.overrideMaterial = C.depth; renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    scene.updateMatrixWorld(true);
    renderer.setRenderTarget(C.a); renderer.clear(); renderer.render(scene, C.cam);
    scene.overrideMaterial = null;
    hide.forEach((o, i) => { o.visible = was[i]; });
    // blur: A -> B across, B -> A down; twice, for a softer, rounder falloff
    const px = CLAY_CB / (w / tw);   // the blur's reach in texels
    const step = Math.max(0.5, px / 4);
    for (let pass = 0; pass < 2; pass++) {
      C.blur.uniforms.tMap.value = C.a.texture; C.blur.uniforms.uDir.value.set(step / tw, 0);
      renderer.setRenderTarget(C.b); renderer.render(C.quad, C.qcam);
      C.blur.uniforms.tMap.value = C.b.texture; C.blur.uniforms.uDir.value.set(0, step / th);
      renderer.setRenderTarget(C.a); renderer.render(C.quad, C.qcam);
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(cc, ca); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = auto; scene.background = bg;
    renderer.shadowMap.needsUpdate = true;
  }
  function paperShader(sh) {
    for (const k of Object.keys(paperU)) sh.uniforms[k] = paperU[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaperW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaperW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPaperW;
        uniform float uGrain; uniform float uPaper; uniform float uKind; uniform float uSheetKind; uniform vec2 uCenter; uniform float uRadius; uniform float uVig;
        uniform vec4 uBay; uniform float uBayF; uniform float uBayK;
        uniform vec4 uSheet; uniform float uSheetOn; uniform vec3 uSheetK; uniform vec2 uSheetSh; uniform float uSheetSoft; uniform vec2 uSun; uniform float uSheetBump; uniform vec3 uSheetRot; uniform vec2 uSheetTilt;
        uniform vec4 uTray; uniform float uTrayOn; uniform vec3 uTrayK; uniform float uTrayKind; uniform vec3 uTrayRot;
        uniform vec4 uSheetMv; uniform vec4 uTrayMv; uniform float uSheetCut;
        uniform vec4 uCutA; uniform vec4 uCutB; uniform vec4 uCutC; uniform vec4 uTCutA; uniform vec4 uTCutB; uniform vec4 uTCutC;
        uniform vec4 uCutD; uniform vec4 uTCutD;
        #ifdef MANUAL
        uniform float uDeskY; uniform float uCoverT; uniform float uEdgeGap; uniform vec3 uPageC; uniform vec3 uEdgeC; uniform vec3 uCoverC;
        uniform float uSpine; uniform float uGutter; uniform sampler2D uInk; uniform vec4 uInkBox; uniform vec4 uBook; uniform vec2 uBookSh; uniform float uBookSoft;
        uniform float uCurlR; uniform float uBlockT; uniform float uDip; uniform float uDipW;
        #endif
        vec4 gCA, gCB, gCC, gCD;   // the sheet being drawn's cut (dealCut): set before each pCut. gCD: each edge ragged (1) or clean (0)
        float gFw;            // mm per pixel here, for the deckle's finest fibres   // SLID IN: a sheet's offset (mm) and turn (cos, sin), still at (0, 0, 1, 0)
        float pHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec2 pHash2(vec2 p) { return vec2(pHash(p), pHash(p + vec2(17.31, 5.17))); }
        float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
          return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x), u.y); }
        float pWorley(vec2 p) { vec2 i = floor(p), f = fract(p); float d = 8.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), r = g + pHash2(i + g) - f; d = min(d, dot(r, r)); }
          return sqrt(d); }
        float pBox(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
        // d from the sheet's centre; cs its turn as it slides in (cos, sin)
        /* HAND-CUT (Joey, 2026-12-11: "Is there a way to make the edges feel more like paper? ... Right now ours just looks like a
           rigid perfect shape", with the paper cut-outs of South Park's first episode; then "cut paper has imperfections, like
           maybe cut slightly crooked or not in a perfect straight line and maybe corners get crunched or folded"). A sheet is
           a quad whose corners are each nudged up to about 5 px, so no edge is quite square; its cut line wanders a little
           (two noise scales, so it never repeats); one corner is crunched - a jagged, crinkled outline - and another folded
           back over the sheet (a real bent flap, foldFlap; Joey: "it looks like a texture right now, like it's not 3D"). JS
           deals the nudges and the corners from the sheet's size (dealCut), so a build always looks the same and the flap's
           geometry and this outline agree. Sizes in grains (about 1.9 px at the fitted view), in the sheet's own frame, so all of it travels
           with the sheet as it slides in. ?sheetcut=0: a clean box with the gentle wander only */
        float pSeed(vec2 b) { return b.x * 0.37 + b.y * 0.11; }
        vec2 pLocal(vec2 d, vec2 cs) { return mat2(cs.x, -cs.y, cs.y, cs.x) * (mat2(uSheetTilt.x, -uSheetTilt.y, uSheetTilt.y, uSheetTilt.x) * d); }
        vec2 pCorner(int i, vec2 b, float seed) {   // the box's corners counter-clockwise from (-,-), each nudged
          vec2 c = vec2((i == 0 || i == 3) ? -b.x : b.x, i < 2 ? -b.y : b.y);
          return c + (i == 0 ? gCA.xy : i == 1 ? gCA.zw : i == 2 ? gCB.xy : gCB.zw) * 2.6 * uGrain;
        }
        float pEdgeD(vec2 q, vec2 a, vec2 c) { vec2 e = normalize(c - a); return dot(q - a, vec2(e.y, -e.x)); }   // outside > 0
        float pQuad(vec2 q, vec2 b, float seed) {
          vec2 P0 = pCorner(0, b, seed), P1 = pCorner(1, b, seed), P2 = pCorner(2, b, seed), P3 = pCorner(3, b, seed);
          return max(max(pEdgeD(q, P0, P1), pEdgeD(q, P1, P2)), max(pEdgeD(q, P2, P3), pEdgeD(q, P3, P0)));
        }
        int pCrunchCorner(float seed) { return int(gCC.x + 0.5); }
        int pFoldCorner(float seed) { return int(gCC.y + 0.5); }   // never the crunched one
        /* CRINKLED HERE AND THERE (Joey, 2026-12-11: "what about a random crinckled or bumped paper edge?"): stretches of every
           edge, a fifth or so of its length, where the cut goes jagged and the paper beside it wrinkles, as the crunched corner */
        float pEdgeMask(vec2 q, float seed) { return smoothstep(0.58, 0.78, pNoise(q / (30.0 * uGrain) + seed + 13.0)); }
        /* ONE RAGGED EDGE (Joey, 2026-12-11: "can we make the paper randomly clean and straight on the 3 of the 4 edges?"): how
           ragged the edge nearest q is (gCD, dealt), blended over two grains round the corners so the change never steps */
        float pRough(vec2 q, vec2 b, float seed) {
          vec2 P0 = pCorner(0, b, seed), P1 = pCorner(1, b, seed), P2 = pCorner(2, b, seed), P3 = pCorner(3, b, seed);
          vec4 d = vec4(pEdgeD(q, P0, P1), pEdgeD(q, P1, P2), pEdgeD(q, P2, P3), pEdgeD(q, P3, P0));
          vec4 wt = smoothstep(vec4(-2.0 * uGrain), vec4(0.0), d - max(max(d.x, d.y), max(d.z, d.w)));
          return dot(wt, gCD) / max(dot(wt, vec4(1.0)), 1e-4);
        }
        // the cut outline without the fold: the quad, the wander, and the crunched corner's jagged crinkle
        float pOutline(vec2 q, vec2 b, float seed) {
          float g = uGrain;
          float base = uSheetCut < 0.5 ? pBox(q, b - 0.8 * g) - 0.8 * g : pQuad(q, b, seed);
          if (abs(base) > 9.0 * g) return base;   // far from the edge none of its wander matters: the noise is skipped
          float wob = 0.45 * g * (2.0 * (0.6 * pNoise(q / (26.0 * g) + seed) + 0.4 * pNoise(q / (14.0 * g) + seed + 5.3)) - 1.0);
          if (uSheetCut < 0.5) return base + wob;
          /* DECKLE (Joey, 2026-12-11, with photos of deckle-edged cardstock: "edges that read better as a paper material"): the
             whole edge ragged with fibres - a bite every few grains, finer fuzz on it (faded out as it nears a pixel, so it never
             shimmers) - and now and then a deeper nick */
          float fine = smoothstep(1.0 * gFw, 2.5 * gFw, 0.9 * g), rough = pRough(q, b, seed);
          wob = rough * (wob + 0.55 * g * (2.0 * (0.6 * pNoise(q / (5.0 * g) + seed + 31.0) + 0.4 * pNoise(q / (2.2 * g) + seed + 17.0)) - 1.0)
               + 0.3 * g * fine * (2.0 * pNoise(q / (0.9 * g) + seed + 7.0) - 1.0)
               + 1.1 * g * smoothstep(0.72, 0.9, pNoise(q / (7.0 * g) + seed + 41.0)));   // the clean edges: straight
          vec2 Pm = pCorner(pCrunchCorner(seed), b, seed);
          float cr = max(gCC.x < -0.5 ? 0.0 : 1.0 - smoothstep(0.0, 8.0 * g, length(q - Pm)), 0.8 * rough * pEdgeMask(q, seed));
          wob += cr * 1.2 * g * (2.0 * (0.65 * pNoise(q / (3.2 * g) + seed + 9.0) + 0.35 * pNoise(q / (1.6 * g) + seed + 4.0)) - 1.0);
          return base + wob;
        }
        // the folded corner: its corner, the direction in from it (to the sheet's middle), and how far in the fold line lies
        void pFold(vec2 b, float seed, out vec2 Pk, out vec2 dir, out float fs) {
          Pk = pCorner(pFoldCorner(seed), b, seed); dir = normalize(-Pk); fs = gCC.z * uGrain;
        }
        // d from the sheet's centre; cs its turn as it slides in (cos, sin). The footprint: the outline, less the folded corner
        float pSheet(vec2 d, vec2 b, vec2 cs) {
          vec2 q = pLocal(d, cs);
          float seed = pSeed(b), sd = pOutline(q, b, seed);
          if (uSheetCut < 0.5 || gCC.z <= 0.0) return sd;   // no fold: its corner was too tight (placeFold)
          vec2 Pk, dir; float fs; pFold(b, seed, Pk, dir, fs);
          return max(sd, fs - dot(q - Pk, dir));
        }
        /* the sheet's shade under the folded flap's edges (foldFlap draws the flap): its footprint, the corner mirrored over the
           crease and foreshortened by the flap's slant (gCC.w its cosine), blurred more the higher the flap stands there */
        float pFlapAO(vec2 q, vec2 b) {
          if (uSheetCut < 0.5 || gCC.z <= 0.0) return 0.0;
          float seed = pSeed(b); vec2 Pk, dir; float fs; pFold(b, seed, Pk, dir, fs);
          float t = dot(q - Pk, dir) - fs;   // in from the crease
          if (t <= 0.0) return 0.0;
          float sv = t / max(gCC.w, 0.2), h = sv * sqrt(max(0.0, 1.0 - gCC.w * gCC.w));   // along the flap, and its height there
          if (sv > 1.6 * fs) return 0.0;
          vec2 Pc = q - (t + sv) * dir;   // the corner's point this part of the flap came from
          float w = 0.5 * uGrain + 0.3 * h;
          return 1.0 - smoothstep(-0.3 * w, w, pOutline(Pc, b, seed));
        }
        float pCrunch(vec2 d, vec2 b, vec2 cs) {   // 1 at the crunched corner, 0 eight grains away
          if (uSheetCut < 0.5 || gCC.x < -0.5) return 0.0;   // -1: no crunched corner (a tray)
          vec2 q = pLocal(d, cs); float seed = pSeed(b);
          return 1.0 - smoothstep(0.0, 8.0 * uGrain, length(q - pCorner(pCrunchCorner(seed), b, seed)));
        }
        vec3 pCut(vec2 pw, vec4 box, float fw, vec4 mv, out vec4 ex) {
          vec2 sc = 0.5 * (box.xy + box.zw) + mv.xy, sz = 0.5 * (box.zw - box.xy);
          float sd = pSheet(pw - sc, sz, mv.zw), inside = 1.0 - smoothstep(-0.5 * fw, 0.5 * fw, sd);
          // a tight shadow whose softness drifts along the edge (+-30%), not a halo of one width all round
          float soft = uSheetSoft * (0.7 + 0.6 * pNoise(pw / (22.0 * uGrain) + 2.7));
          float shade = (1.0 - smoothstep(-soft, soft, pSheet(pw - sc - uSheetSh, sz, mv.zw))) * (1.0 - inside);
          vec2 nrm = normalize(vec2(pSheet(pw + vec2(fw, 0.0) - sc, sz, mv.zw) - sd, pSheet(pw + vec2(0.0, fw) - sc, sz, mv.zw) - sd) + 1e-6);
          vec2 q = pLocal(pw - sc, mv.zw);
          float nearE = uSheetCut > 0.5 ? 1.0 - smoothstep(0.0, 5.0 * uGrain, -sd) : 0.0;
          float crk = max(pCrunch(pw - sc, sz, mv.zw), nearE > 0.0 ? pEdgeMask(q, pSeed(sz)) * pRough(q, sz, pSeed(sz)) * nearE : 0.0);
          float bev = uSheetCut > 0.5 ? 1.0 - smoothstep(0.0, 1.4 * uGrain, -sd) : 0.0;   // CARDSTOCK: the edge rounds down, catching the sun
          ex = vec4(pFlapAO(q, sz), nrm * (0.9 * bev * bev * inside), crk * inside);
          // the cut core: under a pixel wide, on the edges that face the sun only, fading round the corners with the edge's direction
          return vec3(inside, shade, (1.0 - smoothstep(0.0, 0.8 * fw, -sd)) * inside * max(0.0, dot(nrm, uSun)));
        }
        // a feature s mm across, faded out as it nears a pixel (fw: mm per pixel here), so nothing shimmers
        float pAA(float s, float fw) { return smoothstep(1.0 * fw, 2.5 * fw, s); }
        // the tooth every paper has: four octaves down from s0, each 8% as deep as it is wide, each turned 37 degrees
        float pTooth(vec2 p, float fw, float s0) { float h = 0.0, s = s0; mat2 R = mat2(0.8, -0.6, 0.6, 0.8); vec2 q = p;
          for (int i = 0; i < 4; i++) { h += 0.08 * s * pAA(s, fw) * pNoise(q / s); q = R * q; s *= 0.5; } return h; }
        // sharp crests where the noise crosses its middle: what gives paper its crisp tooth (a plain noise is all soft hills)
        float pRidge(vec2 p) { return 1.0 - abs(2.0 * pNoise(p) - 1.0); }
        // fibres: ridged strands s mm wide, drawn out four times along two crossing slants
        float pFibres(vec2 p, float fw, float s) {
          vec2 a = mat2(0.8, 0.6, -0.6, 0.8) * p, b = mat2(0.28, -0.96, 0.96, 0.28) * p; a.x *= 0.25; b.x *= 0.25;
          return pAA(s, fw) * 0.5 * (pRidge(a / s) + pRidge(b / s + 7.3));
        }
        /* the paper's height in mm (uGrain: the finest grain, about two pixels at the fitted view). CRISP, NOT MOON (Joey,
           2026-12-11: "i get a moon surface like feel from it ... it looks more soft and lacks sharp details compared to real
           paper"): the soft rolling keeps a third of its depth, and the slope - what the light shows - comes from crisp fibres
           and a ridged tooth a grain or so across, as a real sheet's does */
        float paperH(vec2 p, float fw, float kind) {
          float g = uGrain;
          // the crisp detail two to four pixels wide at the fitted view (a grain is about 1.9 px there): finer only blurs to grey
          float fine = 0.25 * g * pFibres(p, fw, g * 1.8) + 0.14 * g * pAA(g * 1.2, fw) * pRidge(p / (g * 1.2) + 3.1);
          /* COMPILED, NOT CARRIED (the shader-sharing pass, 2026-12-11): this floor was the clay look's slowest program to compile
             (6.2 s, measured), every kind in it three times over. The soft rolling every kind shares is now worked out once, and
             only the kinds this load dealt are compiled in (PK_* defines, set with the material): cold-pressed's 3 x 3 cell
             search, the costliest part, only when it is asked for */
          float roll = pTooth(p, fw, g * 8.0);
          #if PK_TOOTH
          if (kind < 0.5) return 0.5 * roll + fine;
          #endif
          #if PK_COLD
          if (kind < 1.5) {   // cold pressed: low rounded bumps about four grains across, flat-topped, under the fibres
            float s = g * 4.0;
            return 0.07 * s * pAA(s, fw) * smoothstep(0.15, 0.85, pWorley(p / s)) + 0.15 * roll + fine;
          }
          #endif
          #if PK_LAID
          if (kind < 2.5) {   // laid: ribs three grains apart, wandering a little; a chain line every 30 grains; the fibres
            vec2 q = mat2(0.866, 0.5, -0.5, 0.866) * p; float sp = g * 3.0;
            float wob = (pNoise(q / (g * 22.0)) - 0.5) * sp * 0.6;
            float rib = 0.09 * sp * pAA(sp, fw) * smoothstep(0.0, 1.0, 0.5 + 0.5 * sin((q.y + wob) * 6.28318 / sp));
            float cs = g * 30.0, cl = abs(fract(q.x / cs) - 0.5) * cs;
            return rib - 0.08 * g * pAA(g, fw) * (1.0 - smoothstep(0.0, g * 0.9, cl)) + 0.15 * roll + 0.7 * fine;
          }
          #endif
          #if PK_FELT
          {   // felt / kraft: long fibres all along one slant, stronger, over the soft rolling
            vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * p; q.x *= 0.15;
            return 0.3 * g * pAA(g * 1.6, fw) * pRidge(q / (g * 1.6)) + 0.18 * g * pAA(g * 2.8, fw) * pRidge(q / (g * 2.8) + 5.0)
              + 0.25 * roll + 0.5 * fine;
          }
          #endif
          return 0.5 * roll + fine;
        }
        // the paper's colour, as a factor: soft mottling (+-4%) and a scatter of flecks, mostly dark (felt has four times more)
        float paperA(vec2 p, float fw, float kind) {
          float g = uGrain, m = 0.08 * (0.6 * pNoise(p / (g * 40.0)) + 0.4 * pNoise(p / (g * 13.0)) - 0.5);
          m += 0.07 * pAA(g * 1.2, fw) * (pNoise(p / (g * 1.2) + 11.0) - 0.5) + 0.05 * (pFibres(p, fw, g * 1.8) - 0.5);
          float cs = g * 1.5; vec2 ci = floor(p / cs);
          float f = 0.0;
          if (pHash(ci + 3.7) < (kind > 2.5 ? 0.06 : 0.015)) {
            vec2 c = (ci + 0.25 + 0.5 * pHash2(ci)) * cs; float r = cs * (0.15 + 0.2 * pHash(ci + 9.1));
            f = (1.0 - smoothstep(r * 0.6, r, length(p - c))) * pAA(cs * 0.6, fw) * (pHash(ci + 4.2) < 0.8 ? -0.35 : 0.25);
          }
          return 1.0 + m + f;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 pw = vPaperW.xz; float fw = max(length(fwidth(pw)), 1e-3);
        #ifdef MANUAL
        /* THE MANUAL: one material for the desk, the book and its page, told apart by height (manualScene builds them): the desk
           at uDeskY, the soft cover over it, the page block's stacked edges up to the page at 0.2, a turned-up corner above it.
           The print is a canvas laid over both pages (printManual). Derivatives and the print are taken before any branch */
        float sheetIn = 0.0, yy = vPaperW.y;
        /* THE LEFT HALF CURLS UP (Joey, 2026-12-11: "the page fold, maybe flat for the right page like the image but the left
           page curling up like a folded open page"): left of the spine the book's surface is an arc of radius uCurlR rising from
           the spine. yRel: how far below that surface a fragment is (on the right, below the flat page at 0.2); the print is read
           at the arc's unrolled length, so it bends with the page */
        float uL = max(0.0, uSpine - pw.x), cR = uCurlR > 0.0 ? uCurlR : 1e9, uc = min(uL, 0.999 * cR);
        /* THE FOLD (Joey, 2026-12-11: "Is it possible to model a page fold rather than a sharp seam?"): both pages bend down into
           the spine, a valley uDip deep and uDipW wide on each side (bookSlab builds the same surface) */
        float dU = abs(pw.x - uSpine);
        float yTop = 0.2 + (uCurlR > 0.0 ? cR - sqrt(cR * cR - uc * uc) : 0.0) - uDip * (1.0 - smoothstep(0.0, uDipW, dU));
        float yRel = yTop - yy;
        vec2 pf = vec2(uCurlR > 0.0 && uL > 0.0 ? uSpine - cR * asin(uc / cR) : pw.x, pw.y);
        bool isFlap = yRel < -0.025 && pw.x > uSpine + uDipW;   // the turned-up corner is on the right page, past the fold (the curved strips sit a hair over their curve)
        float et = (uBlockT - yRel) / uEdgeGap, eft = max(fwidth(et), 1e-4);
        vec4 ink = texture2D(uInk, (pf - uInkBox.xy) / (uInkBox.zw - uInkBox.xy));
        if (yy < uDeskY + 0.3) {   // the desk (told by its height alone: the fold and the curl lower and raise only the book), darker under the book: a soft shadow cast away from the sun
          vec2 bc = 0.5 * (uBook.xy + uBook.zw);
          float bd = pBox(pw - bc - uBookSh, 0.5 * (uBook.zw - uBook.xy));
          diffuseColor.rgb *= 1.0 - 0.45 * (1.0 - smoothstep(-0.4 * uBookSoft, uBookSoft, bd));
        } else if (yRel > uBlockT - 0.05) {
          diffuseColor.rgb = uCoverC;   // the soft cover
        } else if (yRel > 0.6) {   // the page block's edges (the curled half is flat strips: its surface sags a little between them): fine lines, one per few pages, gone before they are under two pixels apart
          float ln = (1.0 - smoothstep(0.07, 0.07 + 1.2 * eft, abs(et - floor(et + 0.5)))) * (1.0 - smoothstep(0.22, 0.45, eft));
          diffuseColor.rgb = uEdgeC * (1.0 - 0.28 * ln);
        } else {   // the page: the facing page a shade greyer, both dipping into the spine, then the print
          sheetIn = 1.0;
          float dx = pf.x - uSpine;
          // a gutter is darkest at its bottom (Joey: "the fold looks off, like inverted"): shade both walls down to the spine itself
          diffuseColor.rgb = uPageC * (dx < 0.0 ? 0.95 : 1.0) * (1.0 - 0.34 * exp(-abs(dx) / (0.28 * uDipW))) * (1.0 - 0.08 * exp(-abs(dx) / uDipW));
          if (isFlap) diffuseColor.rgb *= 0.97;   // the turned-up corner: the page's back
          else diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a);
        }
        #else
        float sheetIn = 0.0;
        bool isFlap = vPaperW.y > 0.225;   // the folded flap (foldFlap) is this material on geometry above the mat (0.2)
        if (uBayK != 1.0) {   // the bay: a rounded box round the parts, its albedo lifted, fading over uBayF mm outside it
          vec2 bc = 0.5 * (uBay.xy + uBay.zw);
          diffuseColor.rgb *= mix(1.0, uBayK, 1.0 - smoothstep(-0.25 * uBayF, uBayF, pBox(pw - bc, 0.5 * (uBay.zw - uBay.xy))));
        }
        // the cut sheets: crisp edges, the lit ones catching the sun, a thin shadow on the paper below; the parts' and the tray's
        vec4 e1 = vec4(0.0), e2 = vec4(0.0);
        gFw = fw; gCA = uCutA; gCB = uCutB; gCC = uCutC; gCD = uCutD;
        vec3 c1 = uSheetOn > 0.0 ? pCut(pw, uSheet, fw, uSheetMv, e1) : vec3(0.0);
        gCA = uTCutA; gCB = uTCutB; gCC = uTCutC; gCD = uTCutD;
        vec3 c2 = uTrayOn > 0.0 ? pCut(pw, uTray, fw, uTrayMv, e2) : vec3(0.0);
        diffuseColor.rgb *= (1.0 - 0.28 * c1.y) * (1.0 - 0.28 * c2.y);   // about a quarter darker in the sheet's shadow, as card on paper
        // the crunched corner and the crinkled stretches: their wrinkles shade the paper a few percent either way
        vec4 ef = max(e1, e2);
        if (!isFlap) diffuseColor.rgb *= 1.0 - 0.32 * ef.x;   // the sheet in the flap's shade
        diffuseColor.rgb *= 1.0 + 0.16 * ef.w * (pNoise(pw / (1.4 * uGrain) + 21.0) - 0.5);
        diffuseColor.rgb *= mix(vec3(1.0), uSheetK, c1.x * (1.0 - c2.x)) * (1.0 + 0.3 * c1.z * (1.0 - c2.x));   // the cut core about 10 levels lighter, not a bevel; the hardware's sheet lies over this one
        diffuseColor.rgb *= mix(vec3(1.0), uTrayK, c2.x) * (1.0 + 0.3 * c2.z);
        sheetIn = max(c1.x, c2.x);
        bool onTray = c2.x > 0.5, onSheet = c1.x > 0.5 || onTray;
        vec3 rot = onTray ? uTrayRot : uSheetRot;
        mat2 sR = mat2(rot.x, rot.y, -rot.y, rot.x);
        // each sheet's own fibres: the same paper, turned, rescaled, from elsewhere
        // a sheet's fibres travel with it as it slides in: its paper is read in its own resting frame (q)
        vec4 mv = onTray ? uTrayMv : uSheetMv, bx = onTray ? uTray : uSheet;
        vec2 c0 = 0.5 * (bx.xy + bx.zw);
        mat2 sp = mat2(mv.z, -mv.w, mv.w, mv.z);
        vec2 q = onSheet ? c0 + sp * (pw - mv.xy - c0) : pw;
        vec2 po = onSheet ? sR * q / rot.z + (onTray ? 1913.0 : 731.0) + (isFlap ? 57.3 : 0.0) : pw;
        float fwo = onSheet ? fw / rot.z : fw;
        float pk = onTray ? uTrayKind : onSheet ? uSheetKind : uKind;   // and each its own kind of paper
        diffuseColor.rgb *= paperA(po, fwo, pk);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifndef MANUAL
        if (uPaper > 0.0) {
          float e = uGrain * 0.25, k = uPaper * mix(1.0, uSheetBump, sheetIn) * (1.0 + 2.0 * ef.w);   // the crunched corner crinkles more
          float h0 = paperH(po, fwo, pk), hx = paperH(po + vec2(e, 0.0), fwo, pk), hz = paperH(po + vec2(0.0, e), fwo, pk);
          vec2 gq = vec2(hx - h0, hz - h0) / e;   // the slope in the paper's own coordinates; on the sheet, back to the floor's
          vec2 gw = onSheet ? transpose(sp) * ((transpose(sR) * gq) / rot.z) : gq;
          vec2 ev = e1.yz + e2.yz;   // the sheet edge's rounding: its slope, outward (pCut)
          vec3 nW = isFlap ? normalize(normalize((vec4(normal, 0.0) * viewMatrix).xyz) + vec3(-gw.x * k, 0.0, -gw.y * k))
                           : normalize(vec3(-gw.x * k + ev.x, 1.0, -gw.y * k + ev.y));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }
        #endif`)
      .replace('#include <opaque_fragment>', `if (uVig > 0.0) {
          float d = length(gl_FragCoord.xy - uCenter) / uRadius;
          float vf = pow(d < 0.34 ? mix(1.0, 0.905, d / 0.34) : d < 0.7 ? mix(0.905, 0.78, (d - 0.34) / 0.36) : mix(0.78, 0.63, clamp((d - 0.7) / 0.3, 0.0, 1.0)), uVig);
          outgoingLight *= mix(vf, max(vf, 0.88), sheetIn);   // a sheet darkens by no more than about 12% toward the rim
        }
        #include <opaque_fragment>`);
  }
  /* THE PLATE'S FILM, LEFT OUT (Joey, 2026-12-11, of a black faceplate with a rainbow face: "according to this it's only build with
     black?, maybe the holographic build plate loading odd?"; Sol 01a26675: in a picture of which filament prints which part, a
     rainbow face reads as another material): a part printed on the holographic plate wears plain filament here; the Build tab
     keeps the true print. ?flowfinish=1 shows the film */
  const SHOW_FINISH = CQ.get('flowfinish') === '1';
  const isHolo = (m) => !!(m && ((m.userData && m.userData.faceHolo) || (m.customProgramCacheKey && /bf1h/.test(String(m.customProgramCacheKey.call(m))))));
  function finishless(src) {
    const k = 'nofinish:' + src.uuid;
    let c = clayMats.get(k);
    if (c) return c;
    c = src.clone();   // three's clone drops the patches' own onBeforeCompile and key: the finish goes, the filament stays
    c.defines = Object.fromEntries(Object.entries(src.defines || {}).filter(([d]) => d === 'STANDARD' || d === 'PHYSICAL'));
    if (c.isMeshPhysicalMaterial) { c.clearcoat = 0; c.iridescence = 0; }
    c.userData = Object.assign({}, src.userData, { faceHolo: false });
    clayMats.set(k, c); owned.push(c);
    return c;
  }
  /* THE FOLDED CORNER, IN 3D (Joey, 2026-12-11: "if we're gonna have the folded edge, it looks like a texture right now, like
     it's not 3D. Would it be that hard to just make it slightly 3D?"). Each sheet's cut is dealt here, from its size, so a
     build always looks the same: its corners' nudges (x 2.6 grains), the crunched corner, the folded one (never the crunched),
     the fold's depth (grains) and how far the flap springs back up. The floor shader cuts the corner away (uCutA-C); foldFlap
     lays the corner back over the sheet as a real piece of paper - rolled over at the crease, then rising at a slant to its
     tip - drawn with the floor's own material (one program: the shader knows it by its height), so it takes the light at
     its own angle and casts a real shadow. It travels with its sheet as it slides in (syncFlaps, every frame) */
  const flaps = [];
  function dealCut(box, salt) {
    let a = (Math.round((box.z - box.x) * 13.7) * 31 + Math.round((box.w - box.y) * 7.1) + salt) | 0;
    const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const off = Array.from({ length: 8 }, () => rnd() * 2 - 1);
    const rag = Math.floor(rnd() * 4), crunch = (rag + (rnd() < 0.5 ? 0 : 1)) % 4, fold = (crunch + 1 + Math.floor(rnd() * 3)) % 4;
    const edges = [0, 0, 0, 0]; edges[rag] = 1;   // edge i runs from corner i to corner i + 1
    return { off, crunch, fold, edges, fs: 4.5 + 2.5 * rnd(), beta: (cnum('flapb', 38) + 16 * (rnd() - 0.5)) * Math.PI / 180 };
  }
  /* SMALL, AND CLEAR OF WHAT LIES ON IT (Joey, 2026-12-11, of a fold over the hardware: "calm down the folded corners, to be much
     smaller? this is almost covering the parts"): the fold goes to the corner furthest from anything on the sheet (never the
     crunched one), and no deeper than lets the flap - which reaches twice the fold's depth in from its corner - stop short of
     the nearest thing, nor than a twelfth of the sheet's short side. Too tight a corner: no fold at all */
  function placeFold(cut, box, items, g) {
    const bx = (box.z - box.x) / 2, bz = (box.w - box.y) / 2, cx = (box.x + box.z) / 2, cz = (box.y + box.w) / 2;
    const ct = Math.cos(SHEET_TILT), st = Math.sin(SHEET_TILT);
    const clear = (i) => {
      const qx = ((i === 0 || i === 3) ? -bx : bx) + cut.off[2 * i] * 2.6 * g, qz = (i < 2 ? -bz : bz) + cut.off[2 * i + 1] * 2.6 * g;
      const x = cx + ct * qx - st * qz, z = cz + st * qx + ct * qz;
      let d = Infinity;
      for (const b of items) d = Math.min(d, Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z)));
      return d;
    };
    let best = cut.fold, room = -1;
    for (let i = 0; i < 4; i++) if (i !== cut.crunch) { const c = clear(i); if (c > room) { room = c; best = i; } }
    cut.fold = best;
    cut.fs = Math.min(cut.fs, room / 2.3 / g, (Math.min(bx, bz) * 2) / 12 / g);
    if (cut.fs < 2.5) cut.fs = 0;
  }
  function foldFlap(box, cut, g) {   // in the sheet's own frame (the shader's q): x, z from its centre, y up
    const bx = (box.z - box.x) / 2, bz = (box.w - box.y) / 2;
    const corner = (i) => [((i === 0 || i === 3) ? -bx : bx) + cut.off[2 * i] * 2.6 * g, (i < 2 ? -bz : bz) + cut.off[2 * i + 1] * 2.6 * g];
    const Pk = corner(cut.fold), nx = corner((cut.fold + 1) % 4), pv = corner((cut.fold + 3) % 4);
    const dl = Math.hypot(Pk[0], Pk[1]), dir = [-Pk[0] / dl, -Pk[1] / dl], e = [-dir[1], dir[0]];
    const fs = cut.fs * g, F = [Pk[0] + fs * dir[0], Pk[1] + fs * dir[1]];
    const uOn = (Q) => { const k = fs / ((Q[0] - Pk[0]) * dir[0] + (Q[1] - Pk[1]) * dir[1]); return ((Pk[0] + k * (Q[0] - Pk[0]) - F[0]) * e[0] + (Pk[1] + k * (Q[1] - Pk[1]) - F[1]) * e[1]); };
    const uA = uOn(nx), uB = uOn(pv), beta = cut.beta, y0 = 0.25;
    const rho = Math.min(0.6 * g, (0.45 * fs) / (Math.PI - beta)), sRoll = rho * (Math.PI - beta);
    const at = (sv) => {   // along the paper from the crease: (t inward, y up) and the outward normal
      if (sv <= sRoll) { const f = sv / rho; return [-rho * Math.sin(f), y0 + rho - rho * Math.cos(f), -Math.sin(f), -Math.cos(f)]; }
      const f = Math.PI - beta, L = sv - sRoll;
      return [-rho * Math.sin(f) + L * Math.cos(beta), y0 + rho - rho * Math.cos(f) + L * Math.sin(beta), -Math.sin(beta), Math.cos(beta)];
    };
    const rows = [];
    for (let k = 0; k <= 8; k++) rows.push((sRoll * k) / 8);
    for (let k = 1; k <= 6; k++) rows.push(sRoll + ((fs - sRoll) * k) / 6);
    const M = 4, pos = [], nrm = [], ix = [];
    for (const sv of rows) {
      const [t, y, nt, ny] = at(sv), w = Math.max(0, 1 - sv / fs);
      for (let j = 0; j <= M; j++) {
        const u = (uA + (uB - uA) * (j / M)) * w;
        pos.push(F[0] + u * e[0] + t * dir[0], y, F[1] + u * e[1] + t * dir[1]); nrm.push(nt * dir[0], ny, nt * dir[1]);
      }
    }
    const nv = pos.length / 3, P = (i) => new THREE.Vector3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]), N = (i) => new THREE.Vector3(nrm[3 * i], nrm[3 * i + 1], nrm[3 * i + 2]);
    const tri = (a, b, c) => {   // wound to face its outward normal (three: counter-clockwise is the front)
      const n = P(b).sub(P(a)).cross(P(c).sub(P(a)));
      if (n.dot(N(a).add(N(b)).add(N(c))) < 0) ix.push(a, c, b); else ix.push(a, b, c);
    };
    for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < M; j++) { const v = k * (M + 1) + j, w = v + M + 1; tri(v, w, w + 1); tri(v, w + 1, v + 1); }
    // the paper's other side: the same surface facing in, so the shadow pass (which draws back faces) sees the flap
    for (let i = 0; i < nv; i++) { pos.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); nrm.push(-nrm[3 * i], -nrm[3 * i + 1], -nrm[3 * i + 2]); }
    const nOut = ix.length;
    for (let i = 0; i < nOut; i += 3) ix.push(ix[i] + nv, ix[i + 2] + nv, ix[i + 1] + nv);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
    geo.setIndex(ix);
    return geo;
  }
  function clearFlaps() { for (const f of flaps) { scene.remove(f.mesh); f.mesh.geometry.dispose(); } flaps.length = 0; }
  function addFlap(box, mv, cut, g) { addRider(new THREE.Mesh(foldFlap(box, cut, g), mat.material), box, mv); }
  function syncFlaps() {
    for (const f of flaps) { f.mesh.position.set(f.cx + f.mv.x, 0, f.cz + f.mv.y); f.mesh.rotation.y = -(Math.atan2(f.mv.w, f.mv.z) + SHEET_TILT); }
  }
  function setCut(A, B, C, D, cut) {
    A.value.set(cut.off[0], cut.off[1], cut.off[2], cut.off[3]); B.value.set(cut.off[4], cut.off[5], cut.off[6], cut.off[7]);
    C.value.set(cut.crunch, cut.fold, cut.fs, Math.cos(cut.beta)); D.value.fromArray(cut.edges);
  }
  const SQUARE = { off: [0, 0, 0, 0, 0, 0, 0, 0], crunch: -1, fold: 0, edges: [0, 0, 0, 0], fs: 0, beta: 0 };   // a tray's base: square, clean, whole
  /* the hardware's tray: walls round the tray's box (in its own frame, from its centre), standing on its base. Card: folded
     from the white card, square corners, drawn with the floor's own paper material (the shader knows it by its height); its
     base is the tray sheet, a hair wider than the walls. Steel: rounded corners, a thin floor of its own */
  let steel = null, trayInk = false;
  function trayMeshes(box, kind, g) {
    const w = box.z - box.x, d = box.w - box.y, metal = kind === 'metal';
    const inset = metal ? 0 : 0.6 * g, t = metal ? 1.6 : Math.max(1.6, 0.7 * g), h = metal ? 9 : 11, r = metal ? Math.min(14, 0.07 * Math.min(w, d)) : 0;
    const rect = (P, x0, y0, x1, y1, rad) => {
      if (rad <= 0.01) { P.moveTo(x0, y0); P.lineTo(x1, y0); P.lineTo(x1, y1); P.lineTo(x0, y1); P.lineTo(x0, y0); return P; }
      P.moveTo(x0 + rad, y0); P.lineTo(x1 - rad, y0); P.quadraticCurveTo(x1, y0, x1, y0 + rad); P.lineTo(x1, y1 - rad); P.quadraticCurveTo(x1, y1, x1 - rad, y1);
      P.lineTo(x0 + rad, y1); P.quadraticCurveTo(x0, y1, x0, y1 - rad); P.lineTo(x0, y0 + rad); P.quadraticCurveTo(x0, y0, x0 + rad, y0); return P;
    };
    const ox = w / 2 - inset, oz = d / 2 - inset;
    const ring = rect(new THREE.Shape(), -ox, -oz, ox, oz, r);
    ring.holes.push(rect(new THREE.Path(), -ox + t, -oz + t, ox - t, oz - t, Math.max(0, r - t)));
    const walls = new THREE.ExtrudeGeometry(ring, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, 0.23, 0);
    if (!metal) return [new THREE.Mesh(walls, mat.material)];
    if (!steel) { steel = new THREE.MeshStandardMaterial({ color: 0xcdd2d8, metalness: 0.5, roughness: 0.42, envMapIntensity: 1.6 }); owned.push(steel); }   // brushed, not a mirror: the dark studio makes a mirror a slab
    const floorG = new THREE.ExtrudeGeometry(rect(new THREE.Shape(), -ox, -oz, ox, oz, r), { depth: 0.4, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, 0.2, 0);
    return [new THREE.Mesh(walls, steel), new THREE.Mesh(floorG, steel)];
  }
  function addRider(mesh, box, mv) {   // a mesh that travels with its sheet as it slides in
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.raycast = () => {};
    scene.add(mesh);
    flaps.push({ mesh, mv, cx: (box.x + box.z) / 2, cz: (box.y + box.w) / 2 });
  }
  /* THE MANUAL'S PRINT (the brief: a heading, a figure caption, the hardware box "the way kit manuals list their screws", body
     text on the facing page, a page number): drawn once per build on a canvas laid over both pages, sampled by the floor's
     shader in world x and z, so it lies on the page and slopes with it. Sizes are given in screen pixels at the fitted view
     (mmpx: mm per pixel there). Up on the canvas is away from the reader (-z) */
  /* THE SKETCH'S HAND (Joey, 2026-12-11: "is there a better schetchlike font?"; of Architects Daughter and Caveat side by side,
     "Architects Daughter"): an architect's lettering, self-hosted (css/fonts.css), asked for at once so it is in by the time the
     page is printed */
  const HAND = { family: "'Architects Daughter', cursive", titleW: 400, dimW: 400, k: 1.05, probe: "400 30px 'Architects Daughter'" };
  if (MANUAL && HAND.probe && document.fonts) document.fonts.load(HAND.probe).catch(() => {});
  let inkTex = null, fullBook = null, inkCv = null, inkBlue = null;
  let sketchDone = Promise.resolve();   // the facing page's sketch, drawn or given up (blueprintOnto): the play waits for it (THE PLAY WAITS ITS TURN)
  const manualNames = new Map();   // filament id -> where its printed name lies on the page (world mm)   // fullBook: the whole build's page, kept while a filter is on; inkCv, inkBlue: the print's canvas and where its blueprint goes
  /* THE SPOOLS' NAMES, STACKED (Joey, 2026-12-12: "why don't we stack lock filament names right justified? like Panchroma Orange
     // Panchroma / Orange / PLA"): a spool's colour a word to a line - two short words may share one, three lines at most - and
     its material under it, all ending at the spool. Laid out here once for the page's size (manualScene) and for the print
     (printManual), in the print's own type; widths in world mm. A line of colour is 15 px, the material 14 px under the last */
  const NAME_PAD = 12, NAME_COLOUR = 15, NAME_MAT = 14;
  let bookDbg = null;   // ?debug=1's view of the last print: the spine, the fold's half-width, the names' blocks and the FILAMENTS heading (world mm)
  let nameCtx = null;
  function spoolNameLayout(mmpx) {
    const PK = cnum('printk', 1.45), u = PK * mmpx;   // a print pixel in world mm (printManual's S, without the canvas scale)
    if (!nameCtx) nameCtx = document.createElement('canvas').getContext('2d');
    const c = nameCtx, sans = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const fls = (input && input.flow && input.flow.filaments) || [], short = chipNames(fls), out = [];
    const wrapC = (words, maxW) => { const lines = []; let line = ''; for (const wd of words) { const t = line ? `${line} ${wd}` : wd; if (line && c.measureText(t).width > maxW) { lines.push(line); line = wd; } else line = t; } if (line) lines.push(line); return lines; };
    for (const sg of spoolGroups) {
      const fi = fls.findIndex((f) => f.id === sg.userData.fil); if (fi < 0) continue;
      const lab = short[fi] || '', cut = lab.indexOf(' · ');
      const mat3 = cut > 0 ? lab.slice(0, cut) : '', colour = cut > 0 ? lab.slice(cut + 3) : lab, words = colour.split(/\s+/).filter(Boolean);
      c.font = `700 13px ${sans}`;
      let maxW = Math.max(1, ...words.map((w) => c.measureText(w).width)), lines = wrapC(words, maxW);
      while (lines.length > 3) { maxW *= 1.2; lines = wrapC(words, maxW); }
      let w = Math.max(0, ...lines.map((l) => c.measureText(l).width));
      if (mat3) { c.font = `400 11px ${sans}`; w = Math.max(w, c.measureText(mat3).width); }
      const bb = new THREE.Box3().setFromObject(sg), right = bb.min.x - NAME_PAD * u;
      out.push({ sg, lines, mat3, bb, right, left: right - (w + 4) * u });
    }
    return out;
  }
  /* FILAMENTS over the spools (Joey, 2026-12-12: "what if we had a title about the filaments just like we do for 'PRINTED PARTS'?"):
     the same type and rule, over the spools' column - their names and the spools - from its names' left. The camera looks down
     ISOV, so a stack h tall covers the page h/1.05 beyond it: the rule stands clear of the tallest one's top. World mm; null with
     no spools */
  function filamentsHead(names, mmpx) {
    if (!names.length) return null;
    const u = cnum('printk', 1.45) * mmpx;
    let x0 = Infinity, x1 = -Infinity, top = Infinity;
    for (const n of names) {
      x0 = Math.min(x0, n.left); x1 = Math.max(x1, n.bb.max.x);
      top = Math.min(top, n.bb.min.z - Math.max(0, n.bb.max.y - 0.2) * (ISOV.z / ISOV.y));
    }
    const rule = top - 10 * u;   // as PRINTED PARTS: the rule 10 px over what it heads, the title's baseline 6 px over the rule
    return { x0, x1, rule, base: rule - 6 * u, top: rule - 6 * u - 15 * u };
  }
  function printManual(P, mmpx, spine, page, bay, stats) {
    const tPrint = performance.now();
    const PW = page.z - page.x;   // a page's width (the facing page is as wide)
    const maxT = PHONE ? 2048 : 4096, W = P.z - P.x, D = P.w - P.y, k = Math.min(maxT / W, maxT / D, 3);
    const cv = document.createElement('canvas'); cv.width = Math.ceil(W * k); cv.height = Math.ceil(D * k);
    const x = cv.getContext('2d');
    const PK = cnum('printk', 1.45), X = (wx) => (wx - P.x) * k, Z = (wz) => (wz - P.y) * k, S = (px) => px * PK * mmpx * k;   // ?printk= the print's size
    const css = getComputedStyle(document.documentElement), sans = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const mono = (css.getPropertyValue('--font-mono') || '').trim() || 'ui-monospace, monospace';
    const INK = '#1c1c1f', SOFT = '#5c5d62', font = (w, px, fam = sans, it = '') => `${it}${w} ${S(px).toFixed(1)}px ${fam}`;
    const wrap = (text, maxW) => { const out = []; let line = ''; for (const wd of text.split(' ')) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > maxW && line) { out.push(line); line = wd; } else line = t; } if (line) out.push(line); return out; };
    const total = stats.total, top = stats.top;   // the whole build's, even while a filter is on
    const gtxt = (g) => `${Math.round(g).toLocaleString('en-US')} g`;
    // the facing page: a heading and two short paragraphs, set toward the spine
    const colW = S(250), colR = X(spine) - S(56), colX = colR - colW;
    /* THE FACING PAGE (Joey, 2026-12-11: "what if the left page was mostly a sketched blueprint of the build?", "can we better
       position the sketch too", "can we scale it to fit more of the page too?", "maybe should we add like a hand written
       title if they named the build?"): a named build's name pencilled at the top by the spine, in the dimensions' hand, a
       little askew and underlined; then the sketch, a line drawing traced from the stage's own render of the build
       (blueprintOnto), filling the page (?bpfill=, 0.94); then the page's heading and text under it. The drawing arrives a
       moment after the page: the render is the stage's, queued behind its own work */
    const title = input.title ? String(input.title) : (CQ.get('bptitle') || '');   // ?bptitle= one for the preview (the test builds are not named)
    const hand = HAND.family;
    let top0 = Z(page.y) + S(40);
    if (title) {
      x.font = font(HAND.titleW, 28 * HAND.k, hand); const tw = x.measureText(title).width, tx = colR - tw, ty = Z(page.y) + S(70);   // flush right by the spine, where the fitted view sees the page
      x.save(); x.translate(tx, ty); x.rotate(-0.025);
      x.fillStyle = 'rgba(44,44,48,0.92)'; x.fillText(title, 0, 0);
      x.strokeStyle = 'rgba(44,44,48,0.7)'; x.lineWidth = S(1.6); x.lineCap = 'round';
      x.beginPath(); x.moveTo(-S(4), S(9)); x.quadraticCurveTo(tw * 0.5, S(13), tw + S(10), S(6)); x.stroke();
      x.restore();
      top0 = ty + S(24);
    }
    // the text under the sketch, a compact block across the page: measured first, so the sketch can have the rest
    const pgX0 = X(spine - PW) + S(40), pgX1 = X(spine) - S(40), txW = Math.min(pgX1 - pgX0, S(560));
    x.font = font(400, 12);
    const paras = ['Everything this build needs, sorted by filament. Each ribbon is as wide as the weight it carries, from the spool it leaves to the parts it becomes.'];
    if (top && total > 0) paras.push(`${input.labelOf(top)} is most of this build: ${gtxt(top.grams)} of ${gtxt(total)}. Start those prints first.`);
    const plines = paras.map((para) => wrap(para, txW));
    const textH = S(30) + plines.reduce((n, ls) => n + ls.length * S(17) + S(8), 0);
    const pgY0 = top0, pgY1 = Z(page.w) - S(36) - textH - S(26);
    // AT LEAST TWO THIRDS OF THE PAGE (Joey: "i'd rather the sketch be at least 2/3rds of the page"): the frame is the whole room
    // between the title and the text; the drawing fits it at its own proportions (blueprintOnto)
    const fill = cnum('bpfill', 0.98), bpW = (pgX1 - pgX0) * fill, bpH = (pgY1 - pgY0) * fill;
    const bpX = (pgX0 + pgX1) / 2 - bpW / 2, bpY = (pgY0 + pgY1) / 2 - bpH / 2;
    inkBlue = { x: bpX, y: bpY, w: bpW, h: bpH };
    x.textAlign = 'right';
    const printedNow = printedByKey(), capTxt = printedNow ? `The build, ${Math.round(printedNow.share * 100)}% printed.` : 'The build, assembled.';   // with Track my build: how much is in hand
    x.fillStyle = SOFT; x.font = font(400, 11, sans, 'italic '); x.fillText(capTxt, bpX + bpW, bpY + bpH + S(18));
    const capW = x.measureText(capTxt).width;
    x.fillStyle = INK; x.font = font(800, 12.5, sans, 'italic '); x.fillText('Fig. 0', bpX + bpW - capW - S(8), bpY + bpH + S(18));
    x.textAlign = 'left';
    const txX = X(spine) - S(56) - txW;   // flush right by the spine, as the rest of the page's print
    let y = pgY1 + S(26) + S(22);
    x.fillStyle = INK; x.font = font(800, 20); x.fillText('Parts', txX, y);
    y += S(24); x.fillStyle = SOFT; x.font = font(400, 12);
    for (const ls of plines) { for (const l of ls) { x.fillText(l, txX, y); y += S(17); } y += S(8); }

    /* THE SPOOLS' NAMES, PRINTED (Joey, 2026-12-11, with his design session: the pills covered the spools; "print the names on the
       page ... beside its spool, on the spine side ... right-align it so the text ends just before the spool. No pill, no dot ...
       the color name in bold and the material in lighter type"): lying on the page, a name can never cover a spool */
    manualNames.clear();
    const names = spoolNameLayout(mmpx);   // the chips' short names ("PLA · Mystery Orange"), stacked (THE SPOOLS' NAMES, STACKED)
    for (const n of names) {
      // a block centred on its spool: the colour's lines, then the material (STACKED, Joey: "maybe stack the type too? seems a bit long on one line")
      const rx = X(n.right), cy = Z((n.bb.min.z + n.bb.max.z) / 2), m = n.lines.length - 1;
      const b1 = cy - S(n.mat3 ? (NAME_COLOUR * m + NAME_MAT - 9.5) / 2 : (NAME_COLOUR * m - 9.5) / 2);
      const bLast = b1 + S(NAME_COLOUR * m), b2 = bLast + S(NAME_MAT);
      x.textAlign = 'right';
      x.fillStyle = INK; x.font = font(700, 13); n.lines.forEach((l, i) => x.fillText(l, rx, b1 + S(NAME_COLOUR * i)));
      if (n.mat3) { x.fillStyle = SOFT; x.font = font(400, 11); x.fillText(n.mat3, rx, b2); }
      x.textAlign = 'left';
      // where it lies (world mm), so its spool's chip can lie unseen over it: a click or a hover on the name is the chip's
      const wz = (cz0) => P.y + cz0 / k;
      manualNames.set(n.sg.userData.fil, { x0: n.left, x1: n.right + 4 * PK * mmpx, z0: wz(b1 - S(13)), z1: wz((n.mat3 ? b2 : bLast) + S(4)) });
    }
    const fh = filamentsHead(names, mmpx);
    if (fh) {
      x.fillStyle = INK; x.font = font(800, 15); x.fillText('FILAMENTS', X(fh.x0), Z(fh.base));
      x.fillRect(X(fh.x0), Z(fh.rule), Math.max(X(fh.x1) - X(fh.x0), x.measureText('FILAMENTS').width), S(1.6));
    }
    bookDbg = { spine, names: names.map((n) => ({ lines: n.lines, mat: n.mat3, ...manualNames.get(n.sg.userData.fil) })), head: fh };
    // PRINTED PARTS over the parts, with a rule
    if (bay && !bay.isEmpty()) {
      x.fillStyle = INK; x.font = font(800, 15); x.fillText('PRINTED PARTS', X(bay.min.x), Z(bay.min.z) - S(16));
      x.fillRect(X(bay.min.x), Z(bay.min.z) - S(10), X(bay.max.x) - X(bay.min.x), S(1.6));
    }
    // HARDWARE TO BUY: a black title bar, then a cell per item with its name and count (the models stand in the cells)
    if (trayBox && tray.length) {
      const tb = trayBox, HEADH = TRAY_HEADH, CELL = TRAY_CELL, hwl = input.hardware || [];
      const kinds = tray.length, pieces = tray.reduce((a, t) => a + ((hwl[t.hw] && hwl[t.hw].qty) || 0), 0);
      x.fillStyle = INK; x.fillRect(X(tb.x0), Z(tb.z0), X(tb.x1) - X(tb.x0), Z(tb.z0 + HEADH) - Z(tb.z0));
      // the title and the tally share the bar: both shrink together if the box is narrow
      const title = 'HARDWARE TO BUY', tally = `${kinds} kind${kinds === 1 ? '' : 's'} · ${pieces} piece${pieces === 1 ? '' : 's'}`;
      x.font = font(800, 12.5); const wt = x.measureText(title).width; x.font = font(500, 10.5, mono); const wc = x.measureText(tally).width;
      const fitK = Math.min(1, (X(tb.x1) - X(tb.x0) - S(30)) / (wt + wc));
      x.fillStyle = '#ffffff'; x.textBaseline = 'middle';
      x.font = font(800, 12.5 * fitK); x.fillText(title, X(tb.x0) + S(8), Z(tb.z0 + HEADH / 2));
      x.font = font(500, 10.5 * fitK, mono); x.textAlign = 'right';
      x.fillText(tally, X(tb.x1) - S(8), Z(tb.z0 + HEADH / 2));
      x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      x.strokeStyle = INK; x.lineWidth = S(1.6); x.strokeRect(X(tb.x0), Z(tb.z0), X(tb.x1) - X(tb.x0), Z(tb.z1) - Z(tb.z0));
      x.lineWidth = S(0.8); x.strokeStyle = 'rgba(28,28,31,.55)';
      const shortName = (n) => n.split(/\s+or\s+|\(/)[0].replace(/(\d)\s*mm\b/g, '$1').replace(/\s+screws?$/i, '').replace(/^Countersunk\s+/i, '').replace(/^Magnets\b/, 'Magnet').trim();
      for (const t of tray) {
        const h = hwl[t.hw]; if (!h) continue;
        const cw = (t.span || 1) * CELL, cx0 = t.cx - cw / 2, cz0 = t.cz - CELL / 2;
        x.strokeRect(X(cx0), Z(cz0), X(cx0 + cw) - X(cx0), Z(cz0 + CELL) - Z(cz0));
        // ACROSS THE TOP (the design session: the box's names and counts were "piling up"): the count at the right, the name at
        // the left shrunk to fit beside it (two lines at most), the model below them (manualScene sets it low in its cell)
        x.fillStyle = INK; x.font = font(700, 10.5, mono); x.textAlign = 'right';
        const qty = `×${h.qty}`, qw = x.measureText(qty).width;
        x.fillText(qty, X(cx0 + cw) - S(5), Z(cz0) + S(14));
        x.textAlign = 'left';
        const room = X(cx0 + cw) - X(cx0) - S(14) - qw, full = X(cx0 + cw) - X(cx0) - S(10), nm = shortName(h.name || '');
        const longest = () => Math.max(...nm.split(/\s+/).map((wd) => x.measureText(wd).width));
        const fits = (r) => x.measureText(nm).width <= r * 1.9 && longest() <= r;
        let fs = 9.5, beside = false; x.font = font(600, fs);
        for (fs = 9.5; fs >= 7.5; fs -= 0.5) { x.font = font(600, fs); if (fits(room)) { beside = true; break; } }
        if (!beside) for (fs = 9.5; fs > 6; fs -= 0.5) { x.font = font(600, fs); if (fits(full)) break; }
        const lines = wrap(nm, beside ? room : full).slice(0, 2), ny = Z(cz0) + S(14) + (beside ? 0 : S(13));
        lines.forEach((l, i) => x.fillText(l, X(cx0) + S(5), ny + i * S(fs + 2)));
      }
      // the figure's caption, beside the box
      const capX = X(tb.x1) + S(26), capY = Z(tb.z0) + S(18);
      x.fillStyle = INK; x.font = font(800, 15, sans, 'italic '); x.fillText('Fig. 1', capX, capY);
      x.fillStyle = SOFT; x.font = font(400, 12, sans, 'italic ');
      x.fillText(`Where ${gtxt(total)} of filament goes.`, capX, capY + S(19)); x.fillText('Ribbon width is weight.', capX, capY + S(36));
      if (input.flow.parts.some((p) => p.optional)) x.fillText('Optional parts are drawn apart.', capX, capY + S(53));
    }
    // the page number, toward the near corner
    x.fillStyle = SOFT; x.font = font(400, 12, sans, 'italic '); x.textAlign = 'right';
    x.fillText('13', X(page.z) - S(60), Z(page.w) - S(26)); x.textAlign = 'left';
    if (inkTex) inkTex.dispose();
    inkTex = new THREE.CanvasTexture(cv);
    inkTex.flipY = false; inkTex.colorSpace = THREE.SRGBColorSpace; inkTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    inkCv = cv;
    if (CQ.has('debug')) { window.__GEN2_INKCV__ = { cv, blue: inkBlue }; window.__GEN2_PRINTMS__ = (window.__GEN2_PRINTMS__ || 0) + (performance.now() - tPrint); }   // for the shot tool and the stress run
    blueprintOnto(cv, inkBlue, inkTex);
    return inkTex;
  }
  /* COLOURED IN AS IT IS PRINTED (Joey, 2026-12-11, of the design session's idea "make the sketch fill in as you print": "go ahead
     with the sketch coloring in as you print"): with Track my build on, each part type fills from pencil to its filament colour as
     its pieces are ticked off - all of them, the whole type; some, from the bottom up as far as the share in hand. The stage
     colours by part type (its palette keys) and the parts list by row, so a row is filed under its type by its name, as GEN2
     names them (a door is drawn as a faceplate in the card: its face is the 'Faceplate:FACE' zone, main.js activeHex). Bought
     hardware stays in pencil */
  // hinges and latches first: their names end "...-Hinged Door", which the door pattern would take
  const PART_KEYS = [[/cabinet hinge/i, 'CabinetHinge'], [/latch/i, 'CabinetLatch'], [/case extender/i, 'CaseExtender'], [/\bcase\b/i, 'Case'], [/side cover/i, 'SideCover'], [/drawer/i, 'Drawer'], [/faceplate|\bdoor\b(?!\s*latch)/i, 'Faceplate'],
    [/handle/i, 'Handle'], [/shelf insert/i, 'ShelfInsert'], [/cover upper|\(cu\)/i, 'CoverU'], [/cover lower|\(cl\)/i, 'CoverL'],
    [/foot rail upper|\(fr-u\)/i, 'FootrailU'], [/foot rail lower|\(fr-l\)/i, 'FootrailL'], [/\bfoot\b(?!\s*rail)/i, 'Foot'], [/wall mount|bracket/i, 'Bracket'],
    [/quicklock/i, 'QuickLock'], [/magnet clip/i, 'MagnetClip'], [/stopper/i, 'Stopper']];
  function printedByKey() {
    if (!input || !(input.done || input.progressRows) || !input.flow || !stage || typeof stage.activeHex !== 'function') return null;
    const tot = new Map(), got = new Map();
    const zones = typeof stage.keysInBuild === 'function' ? [...stage.keysInBuild()].map((e) => (typeof e === 'string' ? e : e.key)) : [];
    let pieces = 0, inHand = 0;
    // every printed row, the optional ones too (progressRows: the parts tab's), else the flow's parts
    const rowsIn = input.progressRows || input.flow.parts.map((pt, i) => ({ name: pt.name || pt.key, qty: pt.qty, done: input.done[i] || 0 }));
    rowsIn.forEach((pt) => {
      const d = Math.min(pt.qty, pt.done || 0); pieces += pt.qty; inHand += d;
      const hit = PART_KEYS.find(([re]) => re.test(pt.name || pt.key || ''));
      // the type and every zone of it the build has (a faceplate's face, grip and grip accent; a hinge's pin rides with its hinge)
      if (hit) for (const k of [hit[1], ...zones.filter((z) => z.startsWith(hit[1] + ':')), ...(hit[1] === 'CabinetHinge' ? ['HingePin'] : [])]) { tot.set(k, (tot.get(k) || 0) + pt.qty); got.set(k, (got.get(k) || 0) + d); }
    });
    if (!inHand) return null;
    const keys = [...tot.keys()], frac = new Map(keys.map((k) => [k, got.get(k) / tot.get(k)]));
    const hexOf = (k) => { const h = stage.activeHex(k); return typeof h === 'number' ? '#' + h.toString(16).padStart(6, '0') : String(h); };
    // the marker render: each type its own hue, far apart, so its pixels can be told apart under the card's light; light ones, so a
    // blue's shaded side is still a blue
    const real = {};
    for (const z of [...zones, ...keys]) real[z] = { hex: hexOf(z) };   // every type of the build in its true colour (one left out keeps the stage's own)
    /* WHICH PIXEL IS WHICH TYPE, EXACTLY (Joey, of a 16-type build: "is the sketch really disconnected from the 3d model?" - a hue
       per type crowded the wheel, and the card's light turned one into its neighbour): each tracked type gets a number, 1 up, every
       other type 0, and the build is drawn once per bit of it, a type red where its bit is set, blue where not. Red over blue, or
       blue over red, survives any light or shade, so a pixel's passes spell its type's number */
    const nPass = Math.max(1, Math.ceil(Math.log2(keys.length + 1))), passes = [];
    for (let b = 0; b < nPass; b++) {
      const cols = {};
      for (const z of [...zones, ...keys]) { const code = keys.indexOf(z) + 1; cols[z] = { hex: (code >> b) & 1 ? '#ff1010' : '#1010ff' }; }
      passes.push(cols);
    }
    return { keys, frac, real, passes, share: inHand / Math.max(1, pieces) };
  }
  /* the build's line drawing: the stage renders the build (its Colors tab's look card: a fixed three-quarter view); its edges
     - where the brightness turns, and the outline against the card's background - become blueprint ink, the build itself a
     faint wash of the same blue. Laid onto the print's canvas when it arrives, if that print is still the page */
  /* THE CARDS, CACHED (the stress run, 2026-12-11: on a ten-unit build each tick of Track my build held the page some 0.6 s,
     a third of it re-rendering and reading back the sketch's cards). A tick changes what is printed, never the build or its
     colours, so the cards - the build, its true colours and its coded passes - are kept by what they show: the stage's scene
     revision, its filaments, tier and theme (the Colors workspace's card key, colors.js cardKey) and the look itself. Only a
     new build or palette renders again; another build's cards go when the first card of the next one is asked for */
  const cards = new Map();
  const cardKey = (look, opts) => {
    const fc = typeof stage.filamentsInBuild === 'function' ? stage.filamentsInBuild(look) : null;
    return JSON.stringify([stage.sceneRev, fc && fc.filaments.map((f) => [f.hex, f.name, f.keys]), fc && fc.unpicked.map((u) => [u.key, u.hex]), stage.quality, stage.stageTheme, look, opts.width, opts.height]);
  };
  function cardOf(look, opts) {
    const key = cardKey(look, opts), rev = stage.sceneRev;
    const hit = cards.get(key);
    if (hit) return hit.p;
    for (const [k, v] of cards) if (v.rev !== rev) cards.delete(k);
    /* the stage draws a card when its queue reaches it, not when it is asked for (Astra 01a267ba): if what the key holds has
       changed in between, the card shows the later state - it serves the sketch that asked, and is not kept under the key */
    const forget = () => { if (cards.get(key) && cards.get(key).p === p) cards.delete(key); };
    const p = stage.lookCard(look, opts).then((c) => { if (!c || cardKey(look, opts) !== key) forget(); return c; }, (e) => { forget(); throw e; });
    cards.set(key, { p, rev });
    while (cards.size > 12) cards.delete(cards.keys().next().value);
    return p;
  }
  /* the sketch's analysis of a card, once per card: its pencil trace (the build's edges and outline), the long straight edges
     in it (a Hough transform) and the box round the build */
  const traced = new WeakMap();
  function traceOf(card) {
    let T = traced.get(card);
    if (T) return T;
    const { width: w, height: h, pixels: px } = card;
    const L = new Float32Array(w * h), obj = new Uint8Array(w * h);
    const bg = [px[0], px[1], px[2]];   // a corner: the card's background
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const i = ((h - 1 - yy) * w + xx) * 4, j = yy * w + xx;   // GL rows run bottom-up
      L[j] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      obj[j] = Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 18 ? 1 : 0;
    }
    const oc = document.createElement('canvas'); oc.width = w; oc.height = h;
    const o2 = oc.getContext('2d'), img = o2.createImageData(w, h), d = img.data;
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
      const j = yy * w + xx, a = (dx, dy) => L[j + dy * w + dx];
      const gx = a(1, -1) + 2 * a(1, 0) + a(1, 1) - a(-1, -1) - 2 * a(-1, 0) - a(-1, 1), gy = a(-1, 1) + 2 * a(0, 1) + a(1, 1) - a(-1, -1) - 2 * a(0, -1) - a(1, -1);
      const edge = Math.hypot(gx, gy), rim = obj[j] !== obj[j - 1] || obj[j] !== obj[j + 1] || obj[j] !== obj[j - w] || obj[j] !== obj[j + w];
      const al = rim ? 255 : obj[j] ? Math.max(Math.min(255, (edge - 26) * 4), 26) : 0;
      if (al <= 0) continue;
      const k = j * 4; d[k] = 46; d[k + 1] = 46; d[k + 2] = 50; d[k + 3] = al;   // CHARCOAL (Joey: "can the sketch also be charcoal"), not blueprint blue
    }
    o2.putImageData(img, 0, 0);
    const pts = [];
    for (let j = 0; j < w * h; j++) if (d[j * 4 + 3] > 150) pts.push(j % w, (j / w) | 0);
    const NT = 180, diag = Math.ceil(Math.hypot(w, h)), NR = 2 * diag + 1, acc = new Uint32Array(NT * NR);
    const cs = new Float32Array(NT), sn = new Float32Array(NT);
    for (let t = 0; t < NT; t++) { cs[t] = Math.cos((t * Math.PI) / NT); sn[t] = Math.sin((t * Math.PI) / NT); }
    for (let i = 0; i < pts.length; i += 2) { const px0 = pts[i], py0 = pts[i + 1]; for (let t = 0; t < NT; t++) acc[t * NR + Math.round(px0 * cs[t] + py0 * sn[t]) + diag]++; }
    const lines = [];
    for (let n = 0; n < 16; n++) {
      let best = 0, bi = -1;
      for (let i = 0; i < acc.length; i++) if (acc[i] > best) { best = acc[i]; bi = i; }
      if (best < Math.max(40, 0.06 * Math.min(w, h))) break;
      const t = (bi / NR) | 0, r = (bi % NR) - diag;
      for (let dt = -5; dt <= 5; dt++) for (let dr = -14; dr <= 14; dr++) { const tt = (t + dt + NT) % NT, rr = r + dr + diag; if (rr >= 0 && rr < NR) acc[tt * NR + rr] = 0; }
      // the stretch of it the trace actually draws: its points within 1.5 px, the longest run without a gap over 24 px
      const ux = -sn[t], uy = cs[t], along = [];
      for (let i = 0; i < pts.length; i += 2) if (Math.abs(pts[i] * cs[t] + pts[i + 1] * sn[t] - r) < 1.5) along.push(pts[i] * ux + pts[i + 1] * uy);
      if (along.length < 20) continue;
      along.sort((a2, b2) => a2 - b2);
      let s0 = along[0], b0 = along[0], b1 = along[0], prev = along[0];
      for (const v of along) { if (v - prev > 24) { if (prev - s0 > b1 - b0) { b0 = s0; b1 = prev; } s0 = v; } prev = v; }
      if (prev - s0 > b1 - b0) { b0 = s0; b1 = prev; }
      if (b1 - b0 < 30) continue;
      const ox = r * cs[t], oy = r * sn[t];
      lines.push({ a: [ox + ux * b0, oy + uy * b0], b: [ox + ux * b1, oy + uy * b1], u: [ux, uy], len: b1 - b0 });
    }
    let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
    for (let j = 0; j < w * h; j++) if (obj[j]) { const xx = j % w, yy = (j / w) | 0; if (xx < bx0) bx0 = xx; if (xx > bx1) bx1 = xx; if (yy < by0) by0 = yy; if (yy > by1) by1 = yy; }
    if (bx1 <= bx0) { bx0 = 0; by0 = 0; bx1 = w; by1 = h; }
    T = { obj, img, oc, lines, box: [bx0, by0, bx1, by1] };
    traced.set(card, T);
    return T;
  }
  /* each pixel's printed type from the coded passes (-1 where unsure, or on an edge between types), once per set of cards */
  const decoded = new WeakMap();
  function decodeOf(card, codeCards, n) {
    const hit = decoded.get(codeCards[0]);
    if (hit && hit.card === card && hit.n === n && hit.codes.length === codeCards.length && hit.codes.every((c, i) => c === codeCards[i])) return hit.kOf;
    const { width: w, height: h } = card, { obj } = traceOf(card);
    const raw = new Int16Array(w * h).fill(-1), kOf = new Int16Array(w * h).fill(-1);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const j = yy * w + xx; if (!obj[j]) continue;
      const i = ((h - 1 - yy) * w + xx) * 4;
      let code = 0, sure = true;
      codeCards.forEach((pc, b) => { const r = pc.pixels[i], bl = pc.pixels[i + 2]; if (Math.abs(r - bl) < 18) sure = false; else if (r > bl) code |= 1 << b; });
      if (sure && code > 0 && code <= n) raw[j] = code - 1;
    }
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {   // an edge between types, where the passes mix, stays pencil
      const j = yy * w + xx, k = raw[j]; if (k < 0) continue;
      if (raw[j - 1] === k && raw[j + 1] === k && raw[j - w] === k && raw[j + w] === k) kOf[j] = k;
    }
    decoded.set(codeCards[0], { card, n, codes: codeCards.slice(), kOf });
    return kOf;
  }
  function blueprintOnto(cv, at, tex) {
    sketchDone = Promise.resolve();
    if (!at || !stage || typeof stage.lookCard !== 'function') return;
    const W0 = 960, H0 = 720;
    const printed = printedByKey(), opts = { width: W0, height: H0 }, t0 = performance.now();
    const renders = [cardOf(null, opts)];
    if (printed) renders.push(cardOf({ colors: printed.real }, opts), ...printed.passes.map((cols) => cardOf({ colors: cols }, opts)));   // its true colours, and its types coded
    sketchDone = Promise.all(renders).then(async ([card, colCard, ...codeCards]) => {
      const idCard = codeCards[0] || null;
      if (HAND.probe && document.fonts) await document.fonts.load(HAND.probe).catch(() => {});   // the hand its dimensions are written in
      if (!card || inkCv !== cv || gone) return;
      const tProc = performance.now();
      const { width: w, height: h } = card;
      const T = traceOf(card), { obj, oc, lines } = T, d = T.img.data;   // the trace, its long edges and its crop box: once per card (traceOf)
      const [bx0, by0, bx1, by1] = T.box;
      /* SKETCHED (Joey, 2026-12-11: "can it look more sketched? imperfect, lines extending out like when trying to determine
         perspective"): the trace's long straight edges are found (a Hough transform over its strong lines), each redrawn as two
         slightly wavering pencil strokes that run past both ends, the longest sent on as faint construction rays toward where
         they meet; the trace itself laid down twice, a hair apart. A seeded wobble: the same build, the same sketch */
      let seed = (w * 7919 + h * 104729) | 0;
      const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      // the sketch: a frame larger than the card, so its strokes can run out past the build
      // cropped to the build (the card frames it loosely), with room round it for the dimensions and the construction lines
      const bw = bx1 - bx0, bh = by1 - by0, padX = 0.2 * bw + 34, padY = 0.15 * bh + 34;
      const fw0 = Math.round(bw + 2 * padX), fh0 = Math.round(bh + 2 * padY), offX = padX - bx0, offY = padY - by0;
      const fc = document.createElement('canvas'); fc.width = fw0; fc.height = fh0;
      const f2 = fc.getContext('2d'); f2.lineCap = 'round';
      let darkFill = null;   // where a printed type is filled dark (its pencil goes white over it)
      // the printed types coloured in, under the pencil: each marker pixel to its type by hue, a type part done filled from its bottom
      if (printed && colCard && idCard && colCard.width === w && codeCards.every((pc) => pc && pc.width === w)) {
        const kOf = decodeOf(card, codeCards, printed.keys.length);   // each pixel's type, or -1: once per set of cards (decodeOf)
        if (CQ.has('debug')) { let nc = 0; for (let j = 0; j < w * h; j++) if (kOf[j] >= 0) nc++; window.__GEN2_SKETCHCLS__ = nc; }   // the stress run: how much of the build its tracked types cover
        const cc = document.createElement('canvas'); cc.width = w; cc.height = h;
        const c2 = cc.getContext('2d'), ci = c2.createImageData(w, h), cd = ci.data, filled = new Uint8Array(w * h);
        /* SHADED IN, NOT CUT (Joey, of a third of the faceplates filled from the bottom up as a wedge: "i don't think the coloring in is
           working well"): a type part printed is hatched in its colour - coloured pencil, the strokes thicker the more is in hand -
           inside an outline of the colour; a type all printed is filled solid */
        const HATCH = 24;   // card pixels: some eight on screen once the sketch is on the page, so a stroke is seen, not a tint
        for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
          const j = yy * w + xx, k = kOf[j]; if (k < 0) continue;
          const fr = printed.frac.get(printed.keys[k]); if (!(fr > 0)) continue;
          const edge = kOf[j - 1] !== k || kOf[j + 1] !== k || kOf[j - w] !== k || kOf[j + w] !== k;
          const stroke = fr >= 1 || edge || ((xx + yy) % HATCH) < HATCH * (0.28 + 0.6 * fr);   // a started type: its strokes over a light wash of its colour
          const i = ((h - 1 - yy) * w + xx) * 4, o = j * 4;
          cd[o] = colCard.pixels[i]; cd[o + 1] = colCard.pixels[i + 1]; cd[o + 2] = colCard.pixels[i + 2]; cd[o + 3] = fr >= 1 ? 238 : stroke ? 225 : 70; filled[j] = fr >= 1 ? 1 : 2;
        }
        /* A DARK EDGE ON A LIGHT PART (Joey, 2026-12-11: "add the darker outline for white parts"): white or silver coloured in looks
           much like the pencil's wash, so a light fill gets a darker rim, two pixels in from where its fill stops */
        const lightAt = (o) => 0.299 * cd[o] + 0.587 * cd[o + 1] + 0.114 * cd[o + 2] > 175;
        const rim = new Uint8Array(w * h);
        for (let yy = 2; yy < h - 2; yy++) for (let xx = 2; xx < w - 2; xx++) {
          const j = yy * w + xx; if (filled[j] !== 1 || !lightAt(j * 4)) continue;   // a finished type's fill
          for (let dd = 1; dd <= 2 && !rim[j]; dd++) if (filled[j - dd] !== 1 || filled[j + dd] !== 1 || filled[j - dd * w] !== 1 || filled[j + dd * w] !== 1) rim[j] = dd;
        }
        for (let j = 0; j < w * h; j++) if (rim[j]) { const o = j * 4, f = rim[j] === 1 ? 0.5 : 0.72; cd[o] *= f; cd[o + 1] *= f; cd[o + 2] *= f; cd[o + 3] = 250; }
        darkFill = new Uint8Array(w * h);
        for (let j = 0; j < w * h; j++) if (filled[j] && 0.299 * cd[j * 4] + 0.587 * cd[j * 4 + 1] + 0.114 * cd[j * 4 + 2] < 72) darkFill[j] = 1;
        c2.putImageData(ci, 0, 0);
        f2.drawImage(cc, offX, offY);
        if (CQ.has('debug')) {   // for the shot tool: the three renders and the fill, as images
          const toCv = (cd0) => { const c3 = document.createElement('canvas'); c3.width = w; c3.height = h; const x3 = c3.getContext('2d'), im = x3.createImageData(w, h); for (let yy = 0; yy < h; yy++) im.data.set(cd0.pixels.subarray((h - 1 - yy) * w * 4, (h - yy) * w * 4), yy * w * 4); x3.putImageData(im, 0, 0); return c3; };
          window.__GEN2_SKETCHDBG__ = { line: toCv(card), col: toCv(colCard), id: toCv(idCard), codes: codeCards.map(toCv), fill: cc, keys: printed.keys, frac: [...printed.frac] };
        }
      }
      const INKB = (a3) => `rgba(46,46,50,${a3})`;
      const stroke = (x0, y0, x1, y1, a3, wd) => {   // a pencil line: a gentle bow and a little wander
        const mx = (x0 + x1) / 2 + (rnd() - 0.5) * 3, my = (y0 + y1) / 2 + (rnd() - 0.5) * 3;
        f2.strokeStyle = INKB(a3); f2.lineWidth = wd; f2.beginPath(); f2.moveTo(x0 + offX, y0 + offY); f2.quadraticCurveTo(mx + offX, my + offY, x1 + offX, y1 + offY); f2.stroke();
      };
      const byLen = lines.slice().sort((p2, q2) => q2.len - p2.len);
      byLen.slice(0, 5).forEach((L) => {   // construction rays: on out toward the vanishing points, faint
        const far = Math.hypot(fw0, fh0);
        stroke(L.a[0] - L.u[0] * far * 0.35, L.a[1] - L.u[1] * far * 0.35, L.b[0] + L.u[0] * far * 0.35, L.b[1] + L.u[1] * far * 0.35, 0.16, 1.1);
      });
      for (const L of lines) {   // each edge twice, overshooting both ends by a different amount
        for (let k = 0; k < 2; k++) {
          const e0 = L.len * (0.06 + 0.12 * rnd()), e1 = L.len * (0.06 + 0.12 * rnd()), j0 = (rnd() - 0.5) * 2.4, j1 = (rnd() - 0.5) * 2.4;
          stroke(L.a[0] - L.u[0] * e0 + j0, L.a[1] - L.u[1] * e0 - j0, L.b[0] + L.u[0] * e1 + j1, L.b[1] + L.u[1] * e1 - j1, k ? 0.38 : 0.6, k ? 1.1 : 1.6);
        }
      }
      f2.globalAlpha = 0.55; f2.drawImage(oc, offX + 1.2, offY - 0.8);   // the trace, twice, a hair apart
      f2.globalAlpha = 0.85; f2.drawImage(oc, offX, offY); f2.globalAlpha = 1;
      /* WHITE PENCIL ON A DARK FILL (Joey, of a build whose black side covers and top filled in as one dark slab: "should the side
         covers be covering?" - they should; the charcoal lines were lost in the black): over a dark fill the trace is drawn light,
         so a printed black part keeps its edges and folds */
      if (darkFill) {
        const lt = document.createElement('canvas'); lt.width = w; lt.height = h;
        const l2 = lt.getContext('2d'), li = l2.createImageData(w, h), ld = li.data;
        for (let j = 0; j < w * h; j++) if (darkFill[j] && d[j * 4 + 3] > 40) { const o = j * 4; ld[o] = 236; ld[o + 1] = 236; ld[o + 2] = 232; ld[o + 3] = Math.min(255, d[o + 3] * 1.1); }
        l2.putImageData(li, 0, 0);
        f2.drawImage(lt, offX, offY);
      }
      /* DIMENSIONS, PENCILLED IN (Joey, 2026-12-11: "can we add sketched written dimensions" ... "charcoal color text"): the
         build's width, height and depth (the stage's size of it), each on its own edge of the sketch - the card looks from the
         front right, so the front's bottom edge falls to the right (width), the side's rises to the right (depth), an upright
         is the height - set off from the drawing with extension lines and slashed ticks, the figure written along it by hand,
         in charcoal */
      const size = typeof stage.buildSize === 'function' ? stage.buildSize() : null;
      if (size) {
        let cx = 0, cy = 0, cn = 0;
        for (let j = 0; j < w * h; j += 7) if (obj[j]) { cx += j % w; cy += (j / w) | 0; cn++; }
        cx /= cn || 1; cy /= cn || 1;
        const dirOf = (L) => { let ux = L.u[0], uy = L.u[1]; if (ux < 0 || (Math.abs(ux) < 1e-6 && uy < 0)) { ux = -ux; uy = -uy; } return [ux, uy]; };
        /* the bottom edges from the silhouette itself (Joey: the width "isnt following the correct angle" - in perspective a face's
           top and bottom edges converge, so a top edge's slope is wrong at the bottom): the near corner is the drawing's lowest
           point, the far ones the lowest points at its left and right sides; the height runs up its left side */
        /* the box's corners from its outline (Joey, with the left edge traced: the height "should follow the vertical perspective
           line"): the silhouette's convex hull, its near-straight runs merged, is the box's six outer corners - the near bottom
           (the lowest), the front's bottom-left and top-left, the top's back corners, the side's bottom-right - and its edges are
           the box's: the front's bottom edge, the uprights at the left and the right, the side's bottom edge */
        const edgePts = [];
        for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) { const j = yy * w + xx; if (obj[j] && (!obj[j - 1] || !obj[j + 1] || !obj[j - w] || !obj[j + w])) edgePts.push([xx, yy]); }
        edgePts.sort((p2, q2) => p2[0] - q2[0] || p2[1] - q2[1]);
        const crs = (o, a3, b3) => (a3[0] - o[0]) * (b3[1] - o[1]) - (a3[1] - o[1]) * (b3[0] - o[0]);
        const lo = [], hi = [];
        for (const pt of edgePts) { while (lo.length >= 2 && crs(lo[lo.length - 2], lo[lo.length - 1], pt) <= 0) lo.pop(); lo.push(pt); }
        for (let i = edgePts.length - 1; i >= 0; i--) { const pt = edgePts[i]; while (hi.length >= 2 && crs(hi[hi.length - 2], hi[hi.length - 1], pt) <= 0) hi.pop(); hi.push(pt); }
        let hull = lo.slice(0, -1).concat(hi.slice(0, -1));
        // merge: drop a corner where the outline turns by under 9 degrees, or that sits within 14 px of the next
        for (let pass = 0; pass < 8 && hull.length > 6; pass++) {
          const keep = [];
          for (let i = 0; i < hull.length; i++) {
            const p0 = keep.length ? keep[keep.length - 1] : hull[(i - 1 + hull.length) % hull.length], p1 = hull[i], p2 = hull[(i + 1) % hull.length];
            const a1 = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), a2 = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
            let turn = Math.abs(a2 - a1); if (turn > Math.PI) turn = 2 * Math.PI - turn;
            if (turn < (9 * Math.PI) / 180 || Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 14) continue;
            keep.push(p1);
          }
          if (keep.length < 4) break;
          hull = keep;
        }
        let NC = null, BL = null, BR = null, TL = null, TR = null, xmin = w;
        for (const pt of edgePts) if (pt[0] < xmin) xmin = pt[0];
        if (hull.length >= 4) {
          let ni = 0;
          hull.forEach((pt, i) => { if (pt[1] > hull[ni][1]) ni = i; });
          const at = (i) => hull[(i + hull.length) % hull.length], prev = at(ni - 1), next = at(ni + 1);
          NC = hull[ni];
          const leftIsPrev = prev[0] < next[0];
          BL = leftIsPrev ? prev : next; BR = leftIsPrev ? next : prev;
          TL = leftIsPrev ? at(ni - 2) : at(ni + 2); TR = leftIsPrev ? at(ni + 2) : at(ni - 2);
        }
        /* BETTER: THE BOX ITSELF (Joey, of a low, wide tabletop build: "dimensions look a bit broken on the sketch" - the outline's
           corners are a guess that a short upright or a cover's lip throws off). The card's camera is fixed (main.js lookCardDraw:
           40 degrees, 35 round from the front, 66 down from overhead, back far enough to hold the build's bounding sphere), so the
           build's box - its size from the stage - projects to its corners exactly; the projection is laid over the silhouette's
           extent to take up any difference between the card's bounds and the size's. Front bottom left and right, the back
           bottom right, and the tops above them */
        let FTR = null, BTR = null;
        {
          const cam = new THREE.PerspectiveCamera(40, w / h, 1, 1e7), r = Math.hypot(size.x, size.y, size.z) / 2;
          const vF = THREE.MathUtils.degToRad(40), hF = 2 * Math.atan(Math.tan(vF / 2) * (w / h)), dist = (r / Math.sin(Math.min(vF, hF) / 2)) * 1.02;
          const th = THREE.MathUtils.degToRad(35), ph = THREE.MathUtils.degToRad(66);
          cam.position.set(dist * Math.sin(ph) * Math.sin(th), dist * Math.cos(ph), dist * Math.sin(ph) * Math.cos(th)); cam.lookAt(0, 0, 0);
          cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
          const hx = size.x / 2, hy = size.y / 2, hz = size.z / 2, v3 = new THREE.Vector3();
          const pr = (x3, y3, z3) => { v3.set(x3, y3, z3).project(cam); return [((v3.x + 1) / 2) * w, ((1 - v3.y) / 2) * h]; };
          const all = [];
          for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) all.push(pr(sx * hx, sy * hy, sz * hz));
          const px0 = Math.min(...all.map((q) => q[0])), px1 = Math.max(...all.map((q) => q[0])), py0 = Math.min(...all.map((q) => q[1])), py1 = Math.max(...all.map((q) => q[1]));
          let sx0 = w, sx1 = 0, sy0 = h, sy1 = 0;
          for (let j = 0; j < w * h; j++) if (obj[j]) { const xx = j % w, yy = (j / w) | 0; if (xx < sx0) sx0 = xx; if (xx > sx1) sx1 = xx; if (yy < sy0) sy0 = yy; if (yy > sy1) sy1 = yy; }
          if (px1 > px0 && py1 > py0 && sx1 > sx0 && sy1 > sy0) {
            const fit = (q) => [sx0 + ((q[0] - px0) / (px1 - px0)) * (sx1 - sx0), sy0 + ((q[1] - py0) / (py1 - py0)) * (sy1 - sy0)];
            BL = fit(pr(-hx, -hy, hz)); NC = fit(pr(hx, -hy, hz)); BR = fit(pr(hx, -hy, -hz));
            TL = fit(pr(-hx, hy, hz)); FTR = fit(pr(hx, hy, hz)); BTR = fit(pr(hx, hy, -hz)); TR = BTR;
          }
        }
        const seg = (p0, p1) => { if (!p0 || !p1) return null; const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); return len > 20 ? { a: p0, b: p1, u: [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len], len } : null; };
        const wid = seg(BL, NC), dep = seg(NC, BR), hgt = seg(TL, BL);
        const CH = (a3) => `rgba(44,44,48,${a3})`, hand = HAND.family;
        /* IN THE DRAWING'S OWN PERSPECTIVE (Joey, 2026-12-11: "the height line is a little odd too"): an extension line runs the
           way the drawing does at its corner - under the width and the depth, down along the build's uprights (which lean, the
           card looks down on the build); beside the height, out along the front's top and bottom edges (which converge) - and
           the dimension line joins their ends, so its ticks sit where the edges would meet it */
        const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
        const vL = BL && TL ? unit([BL[0] - TL[0], BL[1] - TL[1]]) : [0, 1], vR = BR && TR ? unit([BR[0] - TR[0], BR[1] - TR[1]]) : [0, 1];
        const vM = FTR && NC ? unit([NC[0] - FTR[0], NC[1] - FTR[1]]) : unit([vL[0] + vR[0], vL[1] + vR[1]]);   // the near upright
        // the front's top edge: the trace's falling line that starts nearest the top-left corner; its bottom edge: the silhouette's
        let dT = null, bestD = 60;
        for (const L of lines) {
          const [ux, uy] = dirOf(L); if (!(uy > 0.04 && ux > 0.45) || !TL) continue;
          const dd = Math.min(Math.hypot(L.a[0] - TL[0], L.a[1] - TL[1]), Math.hypot(L.b[0] - TL[0], L.b[1] - TL[1]));
          if (dd < bestD) { bestD = dd; dT = [-ux, -uy]; }
        }
        const dB = wid ? unit([wid.a[0] - wid.b[0], wid.a[1] - wid.b[1]]) : [-1, 0];
        if (FTR && TL) dT = unit([TL[0] - FTR[0], TL[1] - FTR[1]]);   // the box's own front top edge, when it is known
        if (!dT) dT = dB;
        const dimLine = (A, eA, kA, B, eB, kB, mm) => {
          const off = (pt, e, k) => [pt[0] + e[0] * k + offX, pt[1] + e[1] * k + offY];
          const d0 = off(A, eA, kA), d1 = off(B, eB, kB), lx = d1[0] - d0[0], ly = d1[1] - d0[1], ll = Math.hypot(lx, ly) || 1, ux = lx / ll, uy = ly / ll;
          f2.strokeStyle = CH(0.75); f2.lineWidth = 1.3; f2.lineCap = 'round';
          f2.beginPath();
          for (const [pt, e, k] of [[A, eA, kA], [B, eB, kB]]) { const q0 = off(pt, e, 6), q1 = off(pt, e, k + 10); f2.moveTo(q0[0], q0[1]); f2.lineTo(q1[0] + (rnd() - 0.5) * 1.5, q1[1] + (rnd() - 0.5) * 1.5); }   // extension lines
          const over = 10;
          f2.moveTo(d0[0] - ux * over, d0[1] - uy * over);
          f2.quadraticCurveTo((d0[0] + d1[0]) / 2 + (rnd() - 0.5) * 2, (d0[1] + d1[1]) / 2 + (rnd() - 0.5) * 2, d1[0] + ux * over, d1[1] + uy * over);   // the dimension line, past its ticks
          for (const [q, e] of [[d0, eA], [d1, eB]]) { const t = unit([ux + e[0], uy + e[1]]); f2.moveTo(q[0] - t[0] * 7, q[1] - t[1] * 7); f2.lineTo(q[0] + t[0] * 7, q[1] + t[1] * 7); }   // slashed ticks
          f2.stroke();
          // the figure, written along the line on its outer side, upright, its angle a little off
          const e = unit([eA[0] + eB[0], eA[1] + eB[1]]);
          let ang = Math.atan2(uy, ux); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
          f2.save(); f2.translate((d0[0] + d1[0]) / 2 + e[0] * 22, (d0[1] + d1[1]) / 2 + e[1] * 22); f2.rotate(ang + (rnd() - 0.5) * 0.05);
          f2.font = `${HAND.dimW} ${Math.round(30 * HAND.k)}px ${hand}`; f2.textAlign = 'center'; f2.textBaseline = 'middle';
          f2.fillStyle = CH(0.92); f2.fillText(`${Math.round(mm)} mm`, 0, 0);
          f2.restore();
        };
        const OFF = 30;
        // under the width and the depth: down the uprights, clear of anything that hangs below the edge (a handle), the same distance at both ends
        const clear = (A, eA, B, eB) => {   // how far down past the edge the silhouette still reaches between A and B
          let k = 0;
          for (let t = 0; t <= 1; t += 0.05) {
            const px0 = A[0] + (B[0] - A[0]) * t, py0 = A[1] + (B[1] - A[1]) * t, ex = eA[0] + (eB[0] - eA[0]) * t, ey = eA[1] + (eB[1] - eA[1]) * t;
            for (let kk = k; kk < 140; kk += 2) { const xx = Math.round(px0 + ex * kk), yy = Math.round(py0 + ey * kk); if (xx < 0 || yy < 0 || xx >= w || yy >= h || !obj[yy * w + xx]) break; k = kk; }
          }
          return k;
        };
        if (wid) { const k = clear(wid.a, vL, wid.b, vM) + OFF; dimLine(wid.a, vL, k, wid.b, vM, k, size.x); }
        if (dep) { const k = clear(dep.a, vM, dep.b, vR) + OFF; dimLine(dep.a, vM, k, dep.b, vR, k, size.z); }
        /* beside the height: out along the front's top and bottom edges to a line that leans as the left upright does (Joey: "it
           should follow the vertical perspective line"), just clear of whatever stands out on that side (the hinges) */
        if (TL && BL) {
          let nx = -vL[1], ny = vL[0]; if (nx > 0) { nx = -nx; ny = -ny; }   // square to the upright, pointing out of the drawing
          let reach = 0;
          for (let j = 0; j < w * h; j += 2) if (obj[j]) reach = Math.max(reach, ((j % w) - TL[0]) * nx + (((j / w) | 0) - TL[1]) * ny);
          const P0 = [TL[0] + nx * (reach + OFF), TL[1] + ny * (reach + OFF)];
          const cr = (a3, b3) => a3[0] * b3[1] - a3[1] * b3[0];
          const meet = (A, e) => { const den = cr(e, vL); return Math.abs(den) < 1e-6 ? -1 : cr([P0[0] - A[0], P0[1] - A[1]], vL) / den; };   // how far along e from A the line is
          const kT = meet(TL, dT), kB = meet(BL, dB);
          if (CQ.has('debug')) window.__GEN2_DIMDBG__ = { vL, TL, BL, BR, TR, NC, dT, dB, P0, kT, kB, hull };
          if (kT > 0 && kB > 0) dimLine(TL, dT, kT, BL, dB, kB, size.y);
        }
      }
      // fit it in its frame, aspect kept
      const sc = Math.min(at.w / fw0, at.h / fh0), dw = fw0 * sc, dh = fh0 * sc;
      cv.getContext('2d').drawImage(fc, at.x + (at.w - dw) / 2, at.y + (at.h - dh) / 2, dw, dh);
      if (CQ.has('debug')) {   // for the shot tool and the stress run: the sketch, and what went into it
        window.__GEN2_SKETCH__ = fc;
        let nObj = 0; for (let j = 0; j < w * h; j++) nObj += obj[j];
        window.__GEN2_PROCMS__ = (window.__GEN2_PROCMS__ || 0) + (performance.now() - tProc);
        window.__GEN2_SKETCHSTAMP__ = { at: performance.now(), ms: Math.round(performance.now() - t0), proc: Math.round(performance.now() - tProc), renders: renders.length, tracked: !!printed, keys: printed ? printed.keys.length : 0,
          passes: printed ? printed.passes.length : 0, obj: nObj, classified: window.__GEN2_SKETCHCLS__ || 0, share: printed ? printed.share : 0 };
      }
      tex.needsUpdate = true; draw();
    }).catch(() => {});
  }
  /* THE MANUAL'S SCENE (the brief's sections 2-4). The plan stands on the right-hand page of an open book: the spools along the
     spine, the facing page across it running off the frame, the hardware box and the caption at the near edge. The book is
     real geometry seen from one angle - a page block whose stacked edges show on the near sides, a soft orange cover under it,
     a shadow on the desk - all drawn with the floor's own material (one program: the shader tells them apart by height). The
     desk is light on the Day theme and dark on the Night one, lit like a reading lamp; the page stays light in both, so a
     black part is ink on it. The near corner of the page is turned up (the paper look's 3D fold). The bought hardware is
     drawn larger in its printed cells (up to three times), with its name and count printed beside it */
  /* a slab of one half of the book (side -1 the left, +1 the right): its surface runs out from the spine to length L - on the
     left along an arc of radius R rising from the spine (flat if R is 0), on the right flat - and dips into the spine, dip deep
     over G (THE FOLD). Between depths d0 and d1 below that surface, from z0 to z1; closed, so the sun's shadow pass sees it.
     The surface is sampled closely across the fold, and each vertex has its own normal, so the fold shades smoothly */
  function bookSlab(side, spine, z0, z1, L, R, dip, G, d0, d1) {
    const sm = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
    const at = (sv) => {
      const fold = dip * (1 - sm(sv / G));
      if (side > 0 || !(R > 0)) return [spine + side * sv, 0.2 - fold];
      const th = sv / R; return [spine - R * Math.sin(th), 0.2 + R * (1 - Math.cos(th)) - fold];
    };
    const nrmAt = (sv) => {   // the surface's upward normal, from its slope
      const e = Math.max(0.05, L * 1e-4), p0 = at(Math.max(0, sv - e)), p1 = at(sv + e);
      let nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0]; if (ny < 0) { nx = -nx; ny = -ny; }
      const l = Math.hypot(nx, ny) || 1; return [nx / l, ny / l];
    };
    const ss = [];
    const nf = 18, nr = 36, gEnd = Math.min(G, L);
    for (let k = 0; k <= nf; k++) ss.push((gEnd * k) / nf);
    for (let k = 1; k <= nr; k++) ss.push(gEnd + ((L - gEnd) * k) / nr);
    const pos = [], nrm = [], ix = [];
    const quad = (vs, ns) => { const i = pos.length / 3; for (let j = 0; j < 4; j++) { pos.push(...vs[j]); nrm.push(...ns[j]); } ix.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    for (let k = 0; k < ss.length - 1; k++) {
      const [xa, ya] = at(ss[k]), [xb, yb] = at(ss[k + 1]), [nxa, nya] = nrmAt(ss[k]), [nxb, nyb] = nrmAt(ss[k + 1]);
      const A = [nxa, nya, 0], B = [nxb, nyb, 0], nA = [-nxa, -nya, 0], nB = [-nxb, -nyb, 0];
      quad([[xa, ya - d0, z1], [xa, ya - d0, z0], [xb, yb - d0, z0], [xb, yb - d0, z1]], [A, A, B, B]);       // the surface (or the cover's top)
      quad([[xa, ya - d1, z0], [xa, ya - d1, z1], [xb, yb - d1, z1], [xb, yb - d1, z0]], [nA, nA, nB, nB]);   // the underside
      const pz = [0, 0, 1], mz = [0, 0, -1];
      quad([[xa, ya - d1, z1], [xa, ya - d0, z1], [xb, yb - d0, z1], [xb, yb - d1, z1]], [pz, pz, pz, pz]);   // the near side: the page edges
      quad([[xb, yb - d1, z0], [xb, yb - d0, z0], [xa, ya - d0, z0], [xa, ya - d1, z0]], [mz, mz, mz, mz]);   // the far side
    }
    const [xe, ye] = at(L), [ex, ey] = nrmAt(L), out = [side > 0 ? ey : -ey, side > 0 ? -ex : ex, 0];   // the outer end faces along the page
    quad([[xe, ye - d1, z1], [xe, ye - d1, z0], [xe, ye - d0, z0], [xe, ye - d0, z1]], [out, out, out, out]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
    // wind each triangle to face its normal (three: counter-clockwise is the front)
    const P = geo.attributes.position, Nn = geo.attributes.normal, A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), C3 = new THREE.Vector3(), N3 = new THREE.Vector3();
    for (let i = 0; i < ix.length; i += 3) {
      A3.fromBufferAttribute(P, ix[i]); B3.fromBufferAttribute(P, ix[i + 1]); C3.fromBufferAttribute(P, ix[i + 2]);
      N3.fromBufferAttribute(Nn, ix[i]).add(C3.clone().set(Nn.getX(ix[i + 1]), Nn.getY(ix[i + 1]), Nn.getZ(ix[i + 1])));
      if (B3.sub(A3).cross(C3.sub(A3)).dot(N3) < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    }
    geo.setIndex(ix);
    return geo;
  }
  /* THE INK BARS (the brief: "a short black bar where each ribbon leaves its spool and where it meets its parts", as the nodes
     of a printed flow diagram): across a ribbon where it comes out from under its spool, and where it reaches its part. They
     belong to the ribbon (they fade with it and are revealed with it as the flow plays in) */
  function inkBars(mmpx) {
    const barMat = new THREE.MeshBasicMaterial({ color: 0x141416, side: THREE.DoubleSide }); owned.push(barMat);
    const spools = spoolGroups.map((sg) => { const b = new THREE.Box3().setFromObject(sg); return { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, r: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 }; });
    const boxes = parts.map((p) => p.box), gap = 4 * mmpx, th = 5 * mmpx, BAR_THIN = cnum('inkthin', 6);
    const nearSpool = (q, pad) => spools.some((sp) => Math.hypot(q[0] - sp.x, q[1] - sp.z) < sp.r + pad);
    const nearPart = (q, pad) => boxes.some((b) => q[0] > b.min.x - pad && q[0] < b.max.x + pad && q[1] > b.min.z - pad && q[1] < b.max.z + pad);
    const seen = new Set(), list = [];
    for (const o of world.children) { const b = o.userData.band; if (o.isMesh && b && b.pts && !b.floored && !b.dashes && !seen.has(b)) { seen.add(b); list.push([o, b]); } }
    for (const [o, b] of list) {
      const n = b.pts.length / 2; if (n < 3) continue;
      const top = b.pts.slice(0, n), bot = b.pts.slice(n).reverse(), mid = (i) => [(top[i][0] + bot[i][0]) / 2, (top[i][1] + bot[i][1]) / 2];
      const bar = (i, step) => {
        const P = top[i], Q = bot[i], len = Math.hypot(Q[0] - P[0], Q[1] - P[1]); if (!(len > 0)) return;
        /* NONE ON A THIN RIBBON (Joey, 2026-12-12: "I'm not sure if these small black squares are intended by the spools?", then,
           of bars made at least 18 px long: "those black squares became wider rectangles now and look odd"): on a ribbon under
           BAR_THIN px the 2.5 px overhang and 5 px thickness made a square, and a longer bar dwarfed its ribbon; a bar marks a
           ribbon wide enough to carry it */
        if (len < BAR_THIN * mmpx) return;
        const e = [(Q[0] - P[0]) / len, (Q[1] - P[1]) / len], ext = Math.max(2.5 * mmpx, 0.12 * len);
        const m0 = mid(i), m1 = mid(Math.max(0, Math.min(n - 1, i + step))), al = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) || 1;
        const a = [((m1[0] - m0[0]) / al) * th, ((m1[1] - m0[1]) / al) * th];
        const p0 = [P[0] - e[0] * ext, P[1] - e[1] * ext], p1 = [Q[0] + e[0] * ext, Q[1] + e[1] * ext];
        const mesh = floorMesh([p0, p1, [p1[0] + a[0], p1[1] + a[1]], [p0[0] + a[0], p0[1] + a[1]]], barMat, o.position.y + 0.35);
        mesh.userData.band = b; mesh.raycast = () => {}; owned.push(mesh.geometry); world.add(mesh);
      };
      if (nearSpool(mid(0), 12 * mmpx)) { let i = 0; while (i < n - 2 && nearSpool(mid(i), gap)) i++; bar(i, 1); }
      if (nearPart(mid(n - 1), 14 * mmpx)) { let i = n - 1; while (i > 1 && nearPart(mid(i), gap)) i--; bar(i, -1); }
    }
  }
  function manualScene(c, r, dark) {
    sun.position.set(c.x - r * 0.95, r * 1.15, c.z - r * 0.1); sun.target.position.copy(c);
    const spoolKids = new Set();
    for (const g of spoolGroups) g.traverse((k) => spoolKids.add(k));
    world.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.userData.band || o.userData.hair || spoolKids.has(o)) return;
      if (!(o.material.isMeshStandardMaterial) || o.material.transparent) return;
      if (CLAY_TRUE && !SHOW_FINISH && isHolo(o.material)) o.material = finishless(o.material);
      o.material = CLAY_TRUE ? trueDarkOf(o.material, false) : clayOf(o.material);   // a light page: black stays ink
      o.castShadow = true; o.receiveShadow = true;
    });
    if (!mat.userData.clay) {
      mat.material = new THREE.MeshStandardMaterial({ color: 0xcfcac2, roughness: 1, metalness: 0, envMapIntensity: 0.2, dithering: true });
      mat.material.onBeforeCompile = paperShader;
      mat.material.defines = { MANUAL: 1, PK_TOOTH: 0, PK_COLD: 0, PK_LAID: 0, PK_FELT: 0 };
      mat.userData.clay = true; mat.receiveShadow = true;
    }
    mat.material.color.set(dark ? 0x2a2622 : 0xc9c4bc);   // the desk
    hemi.groundColor.set(dark ? 0x3a3631 : 0xa39e96);
    paperU.uPaper.value = 0; paperU.uSheetOn.value = 0; paperU.uTrayOn.value = 0; paperU.uBayK.value = 1;
    paperU.uVig.value = dark ? cnum('manualvig', 1.7) : 0;   // the Night desk falls off to dark round the lamp's pool
    if (paperNote) paperNote.hidden = true;
    // the hardware, larger in its cells: up to three times, its longest side about half a cell, a little up from the cell's middle for its name
    const CELL = TRAY_CELL;
    for (const t of tray) {
      const b = new THREE.Box3().setFromObject(t.obj), sz = b.getSize(new THREE.Vector3()), big = Math.max(sz.x, sz.z, 1e-3);
      const k = Math.max(1, Math.min(cnum('hwscale', 3), (0.42 * CELL * (t.span || 1)) / big));
      const base = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
      t.obj.position.sub(base).multiplyScalar(k).add(base); t.obj.scale.multiplyScalar(k);
      t.obj.position.z += t.cz + 0.1 * CELL - base.z;   // a little below the cell's middle, clear of the name and count across its top
      t.obj.position.x += t.cx - base.x;
      t.obj.updateMatrixWorld(true); t.box.setFromObject(t.obj);
    }
    // the page: round the spools, the parts and the hardware, with room for the heading above and the caption below
    const g = Math.max(0.5, (r / 450) * PAPER_S);
    // mm per screen pixel at the fitted view, as frame() will fit it (the print's sizes are given in pixels there)
    let mmpx = g / 1.9;
    { const e = sceneExtent(), A = clearArea(), fitH = Math.max((e.y1 - e.y0) * FIT_Y, ((e.x1 - e.x0) * FIT_X) / (A.w / A.h)), h = Math.min(fitH, MAX_MM_PX * A.h) / A.h; if (isFinite(h) && h > 0) mmpx = h; }
    /* THE BOOK HOLDS ITS SIZE (Joey, 2026-12-11, of one filament picked: "selecting one part, the book should stay the same
       dimension and not change to an extreme odd thin size"): the whole build's page size, print scale and figures are kept,
       and a filtered view lays its few parts on the same page (from the spine and the top, as the whole build's start) */
    const fl = input.flow || {}, filtered = !!fl.filtered, whole = fl.filtered ? fl.filtered.of : (fl.parts || []).length;
    const keep = filtered && fullBook && fullBook.parts === whole ? fullBook : null;
    if (keep) mmpx = keep.mmpx;
    const fils = fl.filaments || [], stats = keep ? keep.stats : { total: fils.reduce((a, f) => a + (f.grams || 0), 0), top: fils.slice().sort((a2, b2) => (b2.grams || 0) - (a2.grams || 0))[0] || null };
    paperU.uGrain.value = g;
    const bay = new THREE.Box3();
    for (const p of parts) bay.union(p.box);
    const content = bay.clone();
    for (const sg of spoolGroups) content.expandByObject(sg);
    if (trayBox) content.union(new THREE.Box3(new THREE.Vector3(trayBox.x0, 0, trayBox.z0), new THREE.Vector3(trayBox.x1, 1, trayBox.z1)));
    // BREATHING ROOM (Joey, 2026-12-11: "a little more page width so parts aren't so close to the edge")
    const page = new THREE.Vector4(content.min.x - 175 * mmpx, content.min.z - 96 * mmpx, content.max.x + 115 * mmpx, content.max.z + 96 * mmpx);
    /* ROOM AT THE FOLD (Joey, 2026-12-12: "can we make the pages about 10% wider for a bit more buffer, for instance, we have
       filament names still overlapping the page fold"): a tenth more width, half by the spine and half at the edge; the spine
       then never closer to a printed name than the fold's own width (G, at most 70 px) and 30 px more; and the page's top over
       the FILAMENTS heading with 40 px to spare */
    { const more = 0.1 * (page.z - page.x); page.x -= more / 2; page.z += more / 2; }
    const names = spoolNameLayout(mmpx), fh = filamentsHead(names, mmpx);
    for (const n of names) page.x = Math.min(page.x, n.left - 100 * mmpx);
    if (fh) page.y = Math.min(page.y, fh.top - 40 * mmpx);
    if (trayBox) page.z = Math.max(page.z, trayBox.x1 + 290 * mmpx);   // room for the caption beside the hardware box
    if (keep) { page.z = Math.max(page.z, page.x + keep.W); page.w = Math.max(page.w, page.y + keep.D); }
    else if (!filtered) fullBook = { parts: whole, W: page.z - page.x, D: page.w - page.y, mmpx, stats };
    const W = page.z - page.x, D = page.w - page.y, spine = page.x;
    const both = new THREE.Vector4(spine - W, page.y, page.z, page.w);   // the facing page and this one
    const H = Math.max(10, 0.018 * W), cT = 0.2 * H, cE = 0.45 * H, deskY = 0.2 - H, T = H - cT;
    const curl = cnum('curl', 28) * Math.PI / 180, R = curl > 0.01 ? W / curl : 0;   // the left half: an arc turning ?curl= degrees over its width
    const dip = cnum('fold', 0.3) * H, G = Math.min(0.05 * W, 70 * mmpx);   // THE FOLD: how deep the pages dip into the spine, and over how wide
    paperU.uDeskY.value = deskY; paperU.uCoverT.value = cT; paperU.uEdgeGap.value = T / 26; paperU.uBlockT.value = T; paperU.uCurlR.value = R;
    paperU.uDip.value = dip; paperU.uDipW.value = Math.max(1, G);
    paperU.uPageC.value.set(0xf7f5f0).multiplyScalar(cnum('pagek', 0.86)); paperU.uEdgeC.value.set(0xe9e5dc).multiplyScalar(0.8); paperU.uCoverC.value.set(0xf26a1b);
    paperU.uSpine.value = spine; paperU.uGutter.value = W * 0.03;
    const leftReach = R > 0 ? R * Math.sin(Math.min(1.5, (W + cE) / R)) : W + cE;   // how far the curled half reaches from the spine, seen from above
    paperU.uBook.value.set(spine - leftReach, both.y - cE, both.z + cE, both.w + cE);
    const toSun = new THREE.Vector2(sun.position.x - c.x, sun.position.z - c.z).normalize();
    paperU.uBookSh.value.copy(toSun).multiplyScalar(-H * 1.1); paperU.uBookSoft.value = H * 2.6;
    mat.position.y = deskY;
    mat.receiveShadow = false;   // the desk runs past the sun's shadow map, which would shade it there; the book's shadow on it is drawn (uBook)
    // the book: the page block (its top face is both pages) on the cover, built round the origin and carried to its place
    clearFlaps();
    const zero = new THREE.Vector4(0, 0, 1, 0);
    // the halves, each its pages and its cover: the right flat, the left curled, both folding into the spine (bookSlab)
    const rw = page.z - spine, atOrigin = new THREE.Vector4(-1, -1, 1, 1);   // built in place: the rider's centre is the origin
    for (const geo of [bookSlab(1, spine, page.y, page.w, rw, 0, dip, G, 0, T), bookSlab(1, spine, page.y - cE, page.w + cE, rw + cE, 0, dip, G, T, H),
      bookSlab(-1, spine, page.y, page.w, W, R, dip, G, 0, T), bookSlab(-1, spine, page.y - cE, page.w + cE, W + cE, R, dip, G, T, H)]) {
      const m = new THREE.Mesh(geo, mat.material);
      addRider(m, atOrigin, zero);
      /* the book takes the parts' shadows but casts none (Joey, 2026-12-11: "a weird partial shadow with the seam"): the sun's shadow
         map covers the parts only, so the curled half's shadow on the fold stopped dead where the map ended; its shadow on the
         desk is drawn (uBook) */
      m.castShadow = false;
    }
    // the near corner turned up: the paper look's fold, a twentieth of the page
    const corner = { off: [0, 0, 0, 0, 0, 0, 0, 0], crunch: -1, fold: 2, edges: [0, 0, 0, 0], fs: (cnum('dogear', 0.05) * Math.min(W, D)) / g, beta: 0.75 };
    if (corner.fs > 2.5) addFlap(page, zero, corner, g);
    syncFlaps();
    inkBars(mmpx);
    paperU.uInk.value = printManual(both, mmpx, spine, page, bay, stats);
    if (bookDbg) bookDbg.G = Math.max(1, G);
    paperU.uInkBox.value.copy(both);
    floor.material.opacity = 0;
    rim.intensity = CLAY_R; rim.color.set(0xdfe8ff);
    const onFloor = new THREE.Box3();
    for (const p of parts) onFloor.union(p.box);
    for (const sg of spoolGroups) onFloor.expandByObject(sg);
    for (const t of tray) onFloor.union(t.box);
    contactShadow(onFloor);
  }
  function clayScene(c, r, dark) {
    if (MANUAL) { manualScene(c, r, dark); return; }
    sun.position.set(c.x - r * 0.8, r * 1.0, c.z + r * 0.35); sun.target.position.copy(c);   // first: the sheet's edges read it
    const spoolKids = new Set();   // a spool keeps its own materials: its coil's shader is built for them (spool.js)
    for (const g of spoolGroups) g.traverse((k) => spoolKids.add(k));
    world.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.userData.band || o.userData.hair || spoolKids.has(o)) return;
      if (!(o.material.isMeshStandardMaterial) || o.material.transparent) return;
      if (CLAY_TRUE && !SHOW_FINISH && isHolo(o.material)) o.material = finishless(o.material);
      o.material = CLAY_TRUE ? trueDarkOf(o.material, dark) : clayOf(o.material);
      o.castShadow = true; o.receiveShadow = true;
    });
    if (!mat.userData.clay) {
      mat.material = new THREE.MeshStandardMaterial({ color: 0x74777a, roughness: 1, metalness: 0, envMapIntensity: 0.2, dithering: true });
      if (PAPER > 0) {
        mat.material.onBeforeCompile = paperShader;
        const dealt = new Set([PAPER_K, SHEET_PK, TRAY_PK]);   // COMPILED, NOT CARRIED: only this load's kinds
        mat.material.defines = { PK_TOOTH: dealt.has(0) ? 1 : 0, PK_COLD: dealt.has(1) ? 1 : 0, PK_LAID: dealt.has(2) ? 1 : 0, PK_FELT: dealt.has(3) ? 1 : 0 };
      }
      mat.userData.clay = true; mat.receiveShadow = true;
    }
    if (dark) mat.material.color.setRGB(CLAY_DF / 255, Math.min(255, CLAY_DF + 1) / 255, Math.min(255, CLAY_DF + 6) / 255, THREE.SRGBColorSpace);   // the vignette's cool cast
    else mat.material.color.set(0x74777a);
    hemi.groundColor.set(dark ? 0x2a2b2f : 0x6f7276);   // the bounce off the floor: a dark floor gives back less
    paperU.uVig.value = dark ? CLAY_V : 0;
    const bay = new THREE.Box3();   // the parts, what the ribbons run to (the spools and the tray stand on the plain charcoal)
    for (const p of parts) bay.union(p.box);
    const sheet = dark && CLAY_SHEET && !bay.isEmpty();
    paperU.uBayK.value = dark && !sheet && !bay.isEmpty() ? CLAY_PB : 1;
    if (!bay.isEmpty()) { paperU.uBay.value.set(bay.min.x, bay.min.z, bay.max.x, bay.max.z); paperU.uBayF.value = r * 0.12; }
    paperU.uSheetOn.value = sheet ? 1 : 0;
    const trayAny = dark && CLAY_SHEET && PAPER > 0 && trayBox, traySheet = trayAny && HW !== 'metal', traySteel = trayAny && HW === 'metal';
    trayInk = !!(trayAny && HW !== 'kraft');   // a light tray: its heading in dark ink
    paperU.uTrayOn.value = traySheet ? 1 : 0;
    if (traySheet) {
      paperU.uTray.value.set(trayBox.x0, trayBox.z0, trayBox.x1, trayBox.z1);
      if (HW === 'kraft') paperU.uTrayK.value.set(TRAY_K, TRAY_K, TRAY_K).multiply(TRAY_GREY ? new THREE.Vector3(1, 1, 1) : new THREE.Vector3(1.14, 1, 0.8));
      else { const k = cnum('trayk', 4.6); paperU.uTrayK.value.set(k * 1.04, k, k * 0.95); }   // white card, a little lighter than the parts' sheet (the tint offsets the floor's cool cast)
    }
    if (paperNote) paperNote.textContent = `floor: ${PAPER_KINDS[PAPER_K]} paper` + (sheet ? ` · sheet: ${PAPER_KINDS[SHEET_PK]} paper` : '') + (traySheet ? ` · hardware: ${PAPER_KINDS[TRAY_PK]} paper` : '');
    if (sheet) {
      const m = Math.max(30, r * 0.05);   // the sheet's margin round the parts, mm
      /* UNDER THE SPOOLS TOO (Joey, 2026-12-11: "what if we made the paper under the parts also go under the filament spools?"):
         one sheet from the spools to the parts, the streams between them lying on it; the hardware's sheet over it, if they meet */
      const under = bay.clone();
      for (const sg of spoolGroups) under.expandByObject(sg);
      paperU.uSheet.value.set(under.min.x - m, under.min.z - m, under.max.x + m, under.max.z + m);
      paperU.uSheetK.value.set(SHEET_K, SHEET_K, SHEET_K).multiply(SHEET_WARM ? new THREE.Vector3(1.1, 1, 0.84) : new THREE.Vector3(1.07, 1, 0.89));   // barely warm on screen (the floor's own cast is cool): stock paper, not kraft
      const toSun = new THREE.Vector2(sun.position.x - c.x, sun.position.z - c.z).normalize();   // the sun, seen from above
      paperU.uSun.value.copy(toSun);
      paperU.uSheetSh.value.copy(toSun).multiplyScalar(-(r / 450) * 1.3);   // the edge's shadow: about 2.4 px away from the sun (a grain is ~1.9 px): cardstock stands off the floor
      paperU.uSheetSoft.value = (r / 450) * 1.3;
    }
    paperU.uGrain.value = Math.max(0.5, (r / 450) * PAPER_S);   // mm: the finest grain about two pixels across when the plan is fitted
    clearFlaps();
    const g = paperU.uGrain.value, cutOn = paperU.uSheetCut.value > 0.5 && PAPER > 0;
    if (paperU.uSheetOn.value > 0) {
      const cut = dealCut(paperU.uSheet.value, 11);
      placeFold(cut, paperU.uSheet.value, [...parts.map((p) => p.box), ...spoolGroups.map((sg) => new THREE.Box3().setFromObject(sg))], g);
      setCut(paperU.uCutA, paperU.uCutB, paperU.uCutC, paperU.uCutD, cut); if (cutOn && cut.fs > 0) addFlap(paperU.uSheet.value, paperU.uSheetMv.value, cut, g);
    }
    if (paperU.uTrayOn.value > 0 && HW === 'card') {   // the card tray's base: square, clean, no fold; its walls stand on it
      setCut(paperU.uTCutA, paperU.uTCutB, paperU.uTCutC, paperU.uTCutD, SQUARE);
      for (const m of trayMeshes(paperU.uTray.value, 'card', g)) addRider(m, paperU.uTray.value, paperU.uTrayMv.value);
    } else if (paperU.uTrayOn.value > 0) {
      const cut = dealCut(paperU.uTray.value, 29), tb = trayBox;   // the tray's own heading ("To buy"), top left, counts as a thing on it
      placeFold(cut, paperU.uTray.value, [...tray.map((t) => t.box), { min: { x: tb.x0, z: tb.z0 }, max: { x: tb.x0 + (tb.x1 - tb.x0) * 0.6, z: tb.z0 + 70 } }], g);
      setCut(paperU.uTCutA, paperU.uTCutB, paperU.uTCutC, paperU.uTCutD, cut); if (cutOn && cut.fs > 0) addFlap(paperU.uTray.value, paperU.uTrayMv.value, cut, g);
    }
    if (traySteel) {   // no paper under it: the steel tray stands on whatever is there
      const b = new THREE.Vector4(trayBox.x0, trayBox.z0, trayBox.x1, trayBox.z1);
      for (const m of trayMeshes(b, 'metal', g)) addRider(m, b, paperU.uTrayMv.value);
    }
    syncFlaps();
    floor.material.opacity = 0;   // the floor itself takes the shadows
    rim.intensity = CLAY_R; rim.color.set(0xdfe8ff);
    // the contact shadow covers what stands on the floor: the parts, the spools and the tray
    const onFloor = new THREE.Box3();
    for (const p of parts) onFloor.union(p.box);
    for (const g of spoolGroups) onFloor.expandByObject(g);
    for (const t of tray) onFloor.union(t.box);
    contactShadow(onFloor);
  }
  /* the night floor's centre: the middle of the clear area, in the drawing buffer's pixels (gl_FragCoord: from the bottom) */
  function glowFrame() {
    const dpr = renderer.getPixelRatio(), w = canvas.clientWidth, h = canvas.clientHeight;
    const cx = insets.left + (w - insets.left - insets.right) / 2, cy = insets.top + (h - insets.top - insets.bottom) / 2;
    glowU.uCenter.value.set(cx * dpr, (h - cy) * dpr);
    glowU.uRadius.value = Math.max(w - insets.left - insets.right, h - insets.top - insets.bottom) * 0.75 * dpr;
  }
  function clayFrame() {   // the charcoal clay floor's vignette, centred on the clear area as the night floor's (glowFrame)
    const dpr = renderer.getPixelRatio(), w = canvas.clientWidth, h = canvas.clientHeight;
    const cx = insets.left + (w - insets.left - insets.right) / 2, cy = insets.top + (h - insets.top - insets.bottom) / 2;
    paperU.uCenter.value.set(cx * dpr, (h - cy) * dpr);
    paperU.uRadius.value = Math.max(w - insets.left - insets.right, h - insets.top - insets.bottom) * 0.75 * dpr;
    syncFlaps();
  }
  function focusOn(sel) { focus = sel && (sel.part != null || sel.spool != null) ? sel : null; applyFocus(); draw(); }

  function screenBox(b) {
    const xs = [], ys = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const s = toScreen(new THREE.Vector3(x, y, z)); xs.push(s.x); ys.push(s.y); }
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
  }
  function line(a, b) {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', a.x); l.setAttribute('y1', a.y); l.setAttribute('x2', b.x); l.setAttribute('y2', b.y);
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', a.x); c.setAttribute('cy', a.y); c.setAttribute('r', 2);
    leaders.append(l, c);
  }

  /* ---------- drawing, on demand ---------- */
  let queued = false;
  function draw() {
    if (hold || anim || gone) return;   // THE FIRST LOAD: held while the programs compile; the play-in draws its own frames
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (hold || anim || gone) return;   // a frame queued before a rebuild took the hold draws nothing (Sol 01a26617); the release draws
      placeCamera(); if (glowOn) glowFrame(); if (CLAY) clayFrame(); paint(); rendered(); labels(); refreshPop(); updateTrack(); if (focus) applyFocus();
    });
  }
  /* REVEAL (THE FIRST LOAD): spools in the towers' order pop up one after another; each filament's streams then flow out
     from its spool towards the parts - a clipping plane per filament, sweeping along x, on copies of the stream materials
     made for it (left in place after at +infinity, so the program the background compile made stays the one in use); each
     part and tray item pops up as its stream reaches it; the contact shadows and the labels come in last. Every step is
     scaled to fit the whole in about 1.6 s, then all of it by PLAY_K: 1.8 since 2026-12-12, about 2.9 s (Joey: "could we make
     the animation slower, it feels rushed compared to our earlier version and the rush takes away from the wow factor";
     ?flowplay= tries another factor) */
  const PLAY_K = Math.max(0.2, cnum('flowplay', 1.8));
  let playState = null;
  let unstand = null;   // lets the main stage go (THE STAGE STANDS BACK): set while a play holds it, called by destroy and a superseding build (Terra 01a26b71)
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeBack = (t) => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function stagePlay() {
    const order = plan.towers.map((t) => t.id), idx = new Map(order.map((id, i) => [id, i])), N = Math.max(1, order.length);
    const STEP = Math.min(110, 700 / N) * PLAY_K, SPOOL_T = 280 * PLAY_K, FLOW_T = 620 * PLAY_K, POP_T = 260 * PLAY_K;
    const items = [], planes = new Map(), span = new Map();
    /* SLID IN (Joey, 2026-12-11: "the additional layers of paper, it would be cool to slide those in like sliding paper across
       the surface to land in place"): the cut sheets come first, each pushed in from off its side of the table, turned a
       little, slowing to a stop square in its place - the parts' sheet from the right, the hardware's from the left; the
       spools follow as they settle */
    const sheets = [];
    if (CLAY && paperU.uSheetOn.value > 0) sheets.push({ mv: paperU.uSheetMv.value, from: [1, -0.12], turn: 0.16, t0: 0 });
    if (CLAY && paperU.uTrayOn.value > 0) sheets.push({ mv: paperU.uTrayMv.value, from: [-1, 0.35], turn: -0.22, t0: 140 * PLAY_K });
    const SLIDE_T = 560 * PLAY_K, lead = sheets.length ? 380 * PLAY_K : 0;
    if (sheets.length) {
      const sz = view.box.getSize(new THREE.Vector3()), reach = Math.max(sz.x, sz.z) * 0.75;
      for (const sh of sheets) {
        const set = (k) => { const u = 1 - k; sh.mv.set(sh.from[0] * reach * u, sh.from[1] * reach * u, Math.cos(sh.turn * u), Math.sin(sh.turn * u)); };
        set(0); items.push({ t0: sh.t0, dur: SLIDE_T, set, ease: easeOut, end: () => sh.mv.set(0, 0, 1, 0) });
      }
    }
    const filOf = (o) => (o.userData.hair ? o.userData.hair.id : o.userData.band && o.userData.band.ids ? o.userData.band.ids[0] : null);
    const startOf = (id) => lead + (idx.get(id) ?? 0) * STEP + SPOOL_T * 0.55;
    // the streams: each filament's extent along x, and a clipping plane for it on its own copy of each stream's material
    const box = new THREE.Box3();
    world.traverse((o) => {
      if (!o.material || Array.isArray(o.material) || !(o.userData.band || o.userData.hair)) return;
      const id = filOf(o); if (id == null) return;
      box.setFromObject(o); if (box.isEmpty()) return;
      const sp = span.get(id) || { x0: Infinity, x1: -Infinity };
      sp.x0 = Math.min(sp.x0, box.min.x); sp.x1 = Math.max(sp.x1, box.max.x); span.set(id, sp);
      let pl = planes.get(id);
      if (!pl) { pl = new THREE.Plane(new THREE.Vector3(-1, 0, 0), -1e9); planes.set(id, pl); }
      o.material = o.material.clone(); owned.push(o.material); o.material.clippingPlanes = [pl];
    });
    for (const [id, pl] of planes) { const sp = span.get(id); pl.constant = sp.x0 - 1; items.push({ t0: startOf(id), dur: FLOW_T, set: (k) => { pl.constant = sp.x0 - 1 + (sp.x1 - sp.x0 + 2) * k; }, ease: (t) => t * t * (3 - 2 * t), end: () => { pl.constant = 1e9; } }); }
    // a thing that pops up from its base: scaled about the middle of its foot
    const pop = (o, t0) => {
      const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) return;
      const base = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2), p0 = o.position.clone(), s0 = o.scale.clone();
      const set = (k) => { const f = Math.max(1e-4, k); o.scale.copy(s0).multiplyScalar(f); o.position.copy(base).addScaledVector(p0.clone().sub(base), f); };
      set(0); items.push({ t0, dur: POP_T, set, ease: easeBack, end: () => { o.scale.copy(s0); o.position.copy(p0); } });
    };
    for (const g of spoolGroups) pop(g, lead + (idx.get(g.userData.fil) ?? 0) * STEP);
    for (const p of parts) {
      const ids = (input.flow.parts[p.part] && input.flow.parts[p.part].ids) || [], id = ids.find((x) => span.has(x));
      const sp = id != null ? span.get(id) : null;
      const k = sp ? Math.min(1, Math.max(0, (p.box.min.x - sp.x0) / Math.max(1, sp.x1 - sp.x0))) : 1;
      pop(p.obj, (id != null ? startOf(id) : lead + N * STEP + SPOOL_T) + FLOW_T * k - POP_T * 0.4);
    }
    const last = items.reduce((m, it) => Math.max(m, it.t0 + it.dur), 0);
    tray.forEach((t, i) => pop(t.obj, last * 0.55 + i * 45 * PLAY_K));
    // the contact shadows, and the labels and leaders, come in at the end
    const cs = contact.plane && contact.group.visible ? contact.plane.material : null, csTo = cs ? cs.opacity : 0;
    if (cs) { cs.opacity = 0; items.push({ t0: last * 0.45, dur: last * 0.55, set: (k) => { cs.opacity = csTo * k; }, ease: (t) => t, end: () => { cs.opacity = csTo; } }); }
    overlay.style.opacity = '0'; leaders.style.opacity = '0';
    playState = { items, end: items.reduce((m, it) => Math.max(m, it.t0 + it.dur), 0) };
  }
  const showLabels = () => { overlay.style.opacity = ''; leaders.style.opacity = ''; };
  function runPlay(gen) {
    const st = playState; playState = null;
    if (!st) { loading.classList.add('gone'); showLabels(); draw(); fireReady(); return; }
    let live = true, t0 = null;
    /* the main stage stands back while the play runs (main.js THE STAGE STANDS BACK): its own frames and its background warm-up
       wait, released once whichever way the play ends */
    let held = false;
    const standBack = (on) => { if (held === on || !stage || typeof stage.holdBackground !== 'function') return; held = on; stage.holdBackground(on); unstand = on ? () => standBack(false) : null; };
    standBack(true);
    const finish = () => {
      for (const it of st.items) it.end();
      anim = null; shadowDirty = true;   // everything snapped to its place: the last play frame's shadows were a step short
      overlay.style.transition = leaders.style.transition = 'opacity .35s ease';
      overlay.style.opacity = ''; leaders.style.opacity = '';
      // the stage stands back until the labels are in too: its catch-up (a texture or two, its first frames back) then lands on a still page
      draw(); setTimeout(() => { standBack(false); overlay.style.transition = leaders.style.transition = ''; if (gen === buildGen && !gone) fireReady(); }, 360);
    };
    anim = { stop: () => { standBack(false); if (!live) return; live = false; for (const it of st.items) it.end(); anim = null; shadowDirty = true; overlay.style.opacity = ''; leaders.style.opacity = ''; } };
    /* the first frame sends every shape to the GPU (about 0.4 s, measured): drawn while the hint still shows, everything at
       its start, so the play's clock starts on the next one and nothing jumps */
    let warm = true;
    const frame = (now) => { try { step(now); } catch (e) { standBack(false); throw e; } };   // a frame that throws lets the stage go (Terra 01a26b71)
    const step = (now) => {
      if (!live) return;
      if (warm) { warm = false; placeCamera(); if (glowOn) glowFrame(); if (CLAY) clayFrame(); paint(); rendered(); loading.classList.add('gone'); requestAnimationFrame(frame); return; }
      if (t0 == null) t0 = now;
      const t = now - t0;
      for (const it of st.items) { const k = Math.min(1, Math.max(0, (t - it.t0) / it.dur)); it.set(it.ease(k)); }
      shadowDirty = true; moving();   // the play-in moves things: the pops scale them, the streams' planes sweep
      placeCamera(); if (glowOn) glowFrame(); if (CLAY) clayFrame(); paint(); rendered();
      if (t < st.end + 30) requestAnimationFrame(frame); else { live = false; finish(); }
    };
    requestAnimationFrame(frame);
  }
  /* THE PLAY WAITS ITS TURN (Joey, 2026-12-12: "during the loading everything out animation there is a weird pause halfway through
     and it jumps closer to the finished result, kind of like it's still processing something at that point"). Measured on a
     fresh load (a trace on the A5000): the flow's own frames took 2-4 ms, but two other jobs landed in the play's first second.
     The main stage behind the tab was still on its first draw - compiling its programs a slice a frame, then making its render
     targets and waiting on its last programs (frames of 75 and 185 ms in its own loop) - and the facing page's sketch, whose four
     renders the stage makes once that first draw is done, then traced (a 136 ms task). The play's clock runs on, so after each
     stall it jumped ahead. Now the play starts once the sketch is drawn and the stage holds nothing back, has no program left to
     link and has been calm for three frames; the loading hint stays up meanwhile. At most SETTLE_MS (?flowsettle=), so a stage
     that never settles cannot hold the flow back */
  const SETTLE_MS = cnum('flowsettle', 3500);
  function settleFirst(still) {
    const until = performance.now() + SETTLE_MS;
    let sketched = false; sketchDone.then(() => { sketched = true; }, () => { sketched = true; });
    const quiet = () => !stage || !stage.firstDrawState || typeof stage.programsPending !== 'function' || (!stage.firstDrawState.held && stage.programsPending() === 0);
    return new Promise((resolve) => {
      let calm = 0;
      const check = () => {
        if (!still() || performance.now() > until) { resolve(); return; }
        calm = sketched && quiet() ? calm + 1 : 0;
        if (calm >= 3) resolve(); else requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
  }
  /* the background compile (THE FIRST LOAD): three's compileAsync, made safe. Its poll read each material's program, and
     threw - leaving its promise for ever pending - when a material had gone mid-compile (a rebuild or a closed tab disposed it:
     "Cannot read properties of undefined (reading 'isReady')", the e2e suite). Here a material with no program left counts as
     done, and the wait ends when the build it was for is no longer the one wanted (still) */
  function compileInBackground(still) {
    let mats;
    try { mats = renderer.compile(scene, camera); } catch { return Promise.resolve(); }   // compiled at the first frame instead
    if (!mats || !mats.size || !renderer.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve();
    return new Promise((resolve) => {
      const check = () => {
        if (!still()) { resolve(); return; }
        for (const m of mats) { const pr = renderer.properties.get(m).currentProgram; if (!pr || pr.isReady()) mats.delete(m); }
        if (!mats.size) resolve(); else setTimeout(check, 16);
      };
      check();
    });
  }
  function placeLoading() { const a = clearArea(); loading.style.left = `${a.cx}px`; loading.style.top = `${a.cy}px`; }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    placeLoading();
    renderer.setSize(w, h, false);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    draw();
  }

  /* ---------- pan, zoom, pick ---------- */
  const axes = () => [new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)];
  let drag = null;
  /* TOUCH (Joey, 2026-12-14: "get the 3d parts flow book view to work on mobile"): one finger moves the view as the mouse does,
     two pinch it - the zoom about the point between them, the view following them as they move - and a tap may wobble a
     finger's width (10 px) and still pick. Only a tap with no second finger picks: lifting from a pinch picks nothing */
  const touches = new Map();   // pointerId -> { x, y }, the fingers down on the canvas (or on a label: below)
  let pinch = null;            // { d, mx, my, zoom, t }: the two fingers' spread and middle, the zoom and view, when it began
  const spread = () => { const [a, b] = [...touches.values()]; return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
  const take = (id) => { try { if (!canvas.hasPointerCapture(id)) canvas.setPointerCapture(id); } catch { /* the finger already lifted */ } };
  // both fingers are the view's from here: a finger that landed on a label is taken from it (its tap will not fire)
  const startPinch = () => { const s = spread(); pinch = { ...s, zoom: view.zoom, t: view.target.clone() }; if (drag) drag.moved = true; for (const id of touches.keys()) take(id); };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      if (touches.size >= 2) return;   // a third finger
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) { startPinch(); return; }
    }
    drag = { x: e.clientX, y: e.clientY, moved: false, t: view.target.clone(), slop: e.pointerType === 'touch' ? 10 : 3 };
  });
  function pinchMove() {
    const s = spread(), rect = canvas.getBoundingClientRect(), ca = clearArea(), [right, up] = axes();
    const per0 = (view.frameH / pinch.zoom) / ca.h;
    view.zoom = Math.min(8, Math.max(zoomMin(), pinch.zoom * (s.d / pinch.d)));
    const per = (view.frameH / view.zoom) / ca.h;
    // the point of the plan that was between the fingers stays between them: its offset from the clear area's centre, before and now
    const ax = pinch.mx - rect.left - ca.cx, ay = pinch.my - rect.top - ca.cy, bx = s.mx - rect.left - ca.cx, by = s.my - rect.top - ca.cy;
    view.target.copy(pinch.t).addScaledVector(right, ax * per0 - bx * per).addScaledVector(up, -(ay * per0 - by * per));
    moving(); clampView(); draw();
  }
  const lift = (e) => {
    if (!touches.delete(e.pointerId)) return false;
    if (touches.size < 2 && pinch) {
      pinch = null;
      // the finger left down carries on moving the view, from where it is now; it never picks
      const [rest] = [...touches.values()];
      drag = rest ? { x: rest.x, y: rest.y, moved: true, t: view.target.clone(), slop: 10 } : null;
      return true;
    }
    return false;
  };
  canvas.addEventListener('pointercancel', (e) => { lift(e); if (!touches.size) drag = null; });
  /* A FINGER ON A LABEL (2026-12-15: a pinch with one finger on a spool's name was only a drag of the other, and a drag that
     began on a part's tag moved nothing). A phone's page is dense with tags and names, so a finger that lands on one still
     counts: a second finger makes the two a pinch, and the finger moved past a tap's wobble moves the view. Either way the
     view takes the finger (pointer capture) and the label's tap does not fire; lifted where it landed, it is the label's tap */
  const onLabel = (e) => e.pointerType === 'touch' && e.target !== canvas && overlay.contains(e.target);
  host.addEventListener('pointerdown', (e) => {
    if (!onLabel(e) || touches.size >= 2) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, label: true });
    if (touches.size === 2) startPinch();
  }, true);
  host.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId);
    if (!t || !t.label || e.target === canvas) return;   // the view's already: the canvas's own listener has it
    t.x = e.clientX; t.y = e.clientY;
    if (!pinch && Math.abs(t.x - t.x0) + Math.abs(t.y - t.y0) > 10) {
      take(e.pointerId); t.label = false;
      drag = { x: t.x0, y: t.y0, moved: true, t: view.target.clone(), slop: 10 };
    }
  }, true);
  /* lifted on the label it landed on (a tap, the label's), or cancelled there. Heard on the window: labels are rebuilt each
     draw, and a finger whose label went from under it can lift anywhere - a finger never heard lifting would stay "down" and
     make every later touch half a pinch (Sol 01a27c8b) */
  const offLabel = (e) => { const t = touches.get(e.pointerId); if (t && t.label && e.target !== canvas) touches.delete(e.pointerId); };
  const labelLift = new AbortController();
  addEventListener('pointerup', offLabel, { capture: true, signal: labelLift.signal });
  addEventListener('pointercancel', offLabel, { capture: true, signal: labelLift.signal });
  /* a part under the pointer names itself (design review: the parts carry no names, so without this a part was a puzzle until
     clicked); one raycast a frame at most, only while not dragging */
  let hoverQueued = false, hoverEv = null;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      if (!touches.has(e.pointerId)) return;   // a third finger moves nothing
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch) { pinchMove(); return; }
    }
    if (!drag) {
      hoverEv = e;
      if (!hoverQueued) { hoverQueued = true; requestAnimationFrame(() => { hoverQueued = false; hover(hoverEv); }); }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > (drag.slop || 3)) drag.moved = true;
    if (!drag.moved) return;
    const per = (view.frameH / view.zoom) / clearArea().h, [right, up] = axes();
    view.target.copy(drag.t).addScaledVector(right, -dx * per).addScaledVector(up, dy * per);
    moving(); clampView(); draw();
  });
  function hover(e) {
    if (!e || !input) return;
    const rect = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(parts.map((p) => p.obj), true)[0];
    const i = hit ? hit.object.userData.partOf : null;
    // a bought part in the tray names itself too
    const th = i == null && tray.length ? ray.intersectObjects(tray.map((t) => t.obj), true)[0] : null, hi = th ? th.object.userData.hwOf : null;
    if (hi != null && input.hardware && input.hardware[hi]) { canvas.style.cursor = 'pointer'; canvas.title = `${input.hardware[hi].name} ×${input.hardware[hi].qty} · bought, not printed`; return; }
    canvas.style.cursor = i != null ? 'pointer' : '';
    const pi = i != null ? parts.find((q) => q.part === i) : null;
    canvas.title = pi && input.nameOf ? `${input.nameOf(input.flow.parts[i])} ×${input.flow.parts[i].qty}${input.flow.parts[i].optional ? ' · optional' : ''}${pi.display > 1.01 ? ` (shown ${pi.display.toFixed(1)}× life size; actual ${displayInfo(pi).dims.join(' × ')} mm)` : ''}` : '';
  }
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch' && lift(e)) return;   // the end of a pinch
    if (e.pointerType === 'touch' && touches.size) return;   // a third finger, or one of a pinch already ended
    const d = drag; drag = null;
    if (!d || d.moved) return;
    const rect = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(parts.map((p) => p.obj), true)[0];
    if (hit && onPick) {
      const p = parts.find((q) => q.part === hit.object.userData.partOf), b = screenBox(p.box);
      onPick(p.part, { left: rect.left + b.x, top: rect.top + b.y, right: rect.left + b.x + b.w, bottom: rect.top + b.y + b.h }, displayInfo(p));
    } else if (tray.length && onHardware && ray.intersectObjects(tray.map((t) => t.obj), true)[0]) {
      const t = tray.find((q) => q.hw === ray.intersectObjects(tray.map((x) => x.obj), true)[0].object.userData.hwOf), b = screenBox(t.box);
      focusOn(null); onHardware(t.hw, { left: rect.left + b.x, top: rect.top + b.y, right: rect.left + b.x + b.w, bottom: rect.top + b.y + b.h }, t.shown);
    } else {
      // a click on a section bay frames it (Sol 01a25323: a section is a big target where its parts are small)
      const bayHit = ray.intersectObjects(world.children.filter((o) => o.userData.bay != null), false)[0];
      focusOn(null); pinned = null; popEl.hidden = true; if (onEmpty) onEmpty();
      if (bayHit) frameBay(bayHit.object.userData.bay);
    }
  });
  function bayBox(bi) {
    const bay = plan && plan.bays && plan.bays[bi]; if (!bay) return null;
    const b = new THREE.Box3(new THREE.Vector3(bay.x0, 0, bay.z0), new THREE.Vector3(bay.x1, 60, bay.z1));
    for (const p of parts) if (bay.parts.includes(p.part)) b.union(p.box);
    return b;
  }
  function frameBay(bi) { const b = bayBox(bi); if (b) frameBox(b, 1.15); }
  /* the wheel ZOOMS about the pointer (Joey, 2026-12-08: "I'm not a fan of having to hold ctrl+scroll, i feel like scroll
     should work by itself"), as a trackpad pinch does (it arrives as Ctrl+wheel); drag moves, and so does the scroll bar.
     Shift+wheel still scrolls along the plan (it was the plain wheel from 2026-12-07 to 12-08) */
  // on the pane, not the canvas: a wheel turned over a tag or a label zooms too (the tags take pointer events)
  host.addEventListener('wheel', (e) => {
    if (e.target.closest && e.target.closest('.pf-pop, .pf3-pop')) return;
    e.preventDefault(); moving();
    // every wheel in pixels: a line-mode wheel (Firefox) sends 3 where Chrome sends 100 (Terra 01a2578d)
    const ca = clearArea(), k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? ca.h : 1, per = (view.frameH / view.zoom) / ca.h;
    const sideways = !e.ctrlKey && !e.shiftKey && Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if ((e.shiftKey && !e.ctrlKey) || sideways) {
      // Shift+wheel: a screen pixel of wheel moves the view a pixel down the plan's run (Shift turns a vertical wheel
      // horizontal in some browsers: either way, along the plan). A sideways wheel or swipe pans across, as before
      const { d } = axisOf(), st = targetST();
      if (sideways) setST(st.s, st.t + e.deltaX * k * per);
      else setST(st.s + ((e.deltaY || e.deltaX) * k * per) / Math.max(0.2, Math.abs(d.y)), st.t);
      clampView(); draw();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left - ca.cx, py = e.clientY - rect.top - ca.cy;   // from the view's target, the clear area's centre
    const before = (view.frameH / view.zoom) / ca.h;
    const dy = e.deltaY * k; view.zoom = Math.min(8, Math.max(zoomMin(), view.zoom * Math.exp(-dy * (Math.abs(dy) < 40 ? 0.01 : 0.0015))));   // a pinch sends small steps, a wheel big ones
    const after = (view.frameH / view.zoom) / ca.h, [right, up] = axes();
    view.target.addScaledVector(right, px * (before - after)).addScaledVector(up, -py * (before - after));   // zoom about the pointer
    clampView(); draw();
  }, { passive: false });
  // a bay's label frames the bay
  overlay.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('.pf3-pill.bay'); if (el) frameBay(Number(el.dataset.bay)); });
  overlay.addEventListener('keydown', (e) => { const el = e.target.closest && e.target.closest('.pf3-pill.bay'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); frameBay(Number(el.dataset.bay)); } });
  /* a keyboard user tabbing to a tag that is off (its part scrolled away or in a far bay) brings that part into view */
  overlay.addEventListener('focusin', (e) => {
    const el = e.target.closest && e.target.closest('.pf3-pill.qty.off'); if (!el || el.dataset.hw != null) return;
    const p = parts.find((q) => q.part === Number(el.dataset.part)); if (!p) return;
    frameBox(p.box.clone().expandByScalar(250), 1.4);   // off for want of room or out of view: either way, close in on it (Sol 01a25338)
  });
  // an xN pill is a target too (Astra 01a2522d: a hidden part gets a selectable proxy)
  overlay.addEventListener('keydown', (e) => {
    const el = e.target.closest && e.target.closest('.pf3-pill.qty');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
  });
  overlay.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('.pf3-pill.qty');
    if (el && el.dataset.hw != null) {   // a bought item's count: its card
      const t = tray.find((q) => q.hw === Number(el.dataset.hw)), cr0 = canvas.getBoundingClientRect(), b0 = t ? screenBox(t.box) : null;
      if (t && onHardware) onHardware(t.hw, { left: cr0.left + b0.x, top: cr0.top + b0.y, right: cr0.left + b0.x + b0.w, bottom: cr0.top + b0.y + b0.h }, t.shown);
      return;
    }
    if (!el || !onPick) return;
    // the card goes beside the PART, as for a click on the part itself (beside its tag it covered the part)
    const pp = parts.find((q) => q.part === Number(el.dataset.part)), cr = canvas.getBoundingClientRect(), tb = el.getBoundingClientRect();
    const b = pp ? screenBox(pp.box) : null;
    // and its bottom is the lower of the two: a phone's docked card then clears the tag that was tapped, not the part alone (2026-12-22)
    const r = b ? { left: cr.left + b.x, top: cr.top + b.y, right: Math.max(cr.left + b.x + b.w, tb.right), bottom: Math.max(cr.top + b.y + b.h, tb.bottom) } : { left: tb.left, top: tb.top, right: tb.right, bottom: tb.bottom };
    onPick(Number(el.dataset.part), r, displayInfo(pp));
  });

  return {
    canvas,
    async draw(next) {
      const first = !plan;
      // a redraw starts unspotlit: the build may have changed under a picked part or spool (Sol 01a25304)
      focus = null; pinned = null; popEl.hidden = true;
      input = next;
      const gen = ++buildGen, current = () => gen === buildGen && !gone;
      /* a new build mid play-in: the old scene goes, so does its play - running (anim) or only staged while its programs
         compiled (playState), which had hidden the labels (Sol 01a26617: a redraw then, the fonts' arrival for one, left them hidden) */
      if (anim) anim.stop();
      if (unstand) unstand();   // a play that ended but had not yet let the stage go
      playState = null; showLabels();
      hold = true;   // THE FIRST LOAD: nothing draws until this build's programs are compiled
      resize();
      try { await build(); } catch (e) {
        // a build that fails still lets the tab go on: no hint left spinning, what there is drawn, the tips not kept waiting
        if (current()) { hold = false; loading.classList.add('gone'); draw(); fireReady(); }
        throw e;
      }
      if (!current() || input !== next) return;
      applyFocus();
      /* `refit` (parts-flow.js): the filter changed, so this is another plan: framed afresh, by frame()'s own rule (the whole
         plan when it reads at MAX_MM_PX, else its start, scrolling). Any other redraw keeps the visitor's view */
      if (first || next.refit) frame();
      else {   // the plan may have grown or shrunk under the view: its extent and Fit all's state follow, the view stays put
        const e = sceneExtent(), H = clearArea().h, aspect = clearArea().w / H;
        view.fitH = Math.max((e.y1 - e.y0) * FIT_Y, ((e.x1 - e.x0) * FIT_X) / aspect); view.span = alongOf(view.box);
        const a = view.span, capH = Math.max(MAX_MM_PX * H, ((a.t1 - a.t0) * 1.25) / aspect / Math.max(0.2, Math.abs(a.p.x)));
        if (onView) onView({ capped: view.fitH > capH + 1e-6 });
        clampView(); draw();
      }
      /* THE FIRST LOAD: this build's programs compile in the background while the page stays live; the first build then
         plays in, any other is drawn at once */
      const play = first && !REDUCED && !readyFired;
      if (PLAIN) world.traverse((o) => { if (o.isMesh && o.userData.partOf != null && o.material && !Array.isArray(o.material) && o.material.isMeshStandardMaterial) o.material = plainOf(o.material); });
      world.traverse((o) => {   // the streams' one clipping plane (FAR_PLANE)
        if ((o.userData.band || o.userData.hair) && o.material && !Array.isArray(o.material) && !(o.material.clippingPlanes && o.material.clippingPlanes.length)) o.material.clippingPlanes = [FAR_PLANE];
      });
      if (play) stagePlay();
      placeCamera();
      await compileInBackground(() => current() && input === next);
      if (play) await settleFirst(() => current() && input === next);   // THE PLAY WAITS ITS TURN
      if (!current() || input !== next) return;
      hold = false;
      if (play) runPlay(gen);
      else { loading.classList.add('gone'); showLabels(); draw(); requestAnimationFrame(() => requestAnimationFrame(() => { if (current()) fireReady(); })); }
    },
    frame, resize, frameBay,
    /* the clear area's insets (px from the host's edges). The view keeps its scale and its target, which moves with the clear
       area's centre; the scroll bar stands at the clear area's right edge */
    setInsets(next) {
      const n = { left: Math.max(0, next.left || 0), top: Math.max(0, next.top || 0), right: Math.max(0, next.right || 0), bottom: Math.max(0, next.bottom || 0) };
      if (n.left === insets.left && n.top === insets.top && n.right === insets.right && n.bottom === insets.bottom) return;
      insets = n;
      placeLoading();
      Object.assign(track.style, { top: `${n.top + 8}px`, bottom: `${n.bottom + 8}px`, right: `${n.right + 4}px` });
      if (plan) { clampView(); draw(); }
    },
    focus: (sel) => focusOn(sel),
    /* move the picture by dx, dy screen px, as a drag does (a phone's card made room for its part: parts-flow.js dockCard) */
    panBy(dx, dy) {
      if (!plan) return;
      const per = (view.frameH / view.zoom) / clearArea().h, [right, up] = axes();
      view.target.addScaledVector(right, -dx * per).addScaledVector(up, dy * per);
      clampView(); draw();
    },
    destroy() { gone = true; labelLift.abort(); if (anim) anim.stop(); if (unstand) unstand(); playState = null; loading.remove(); if (paperNote) paperNote.remove(); if (fade) { clearTimeout(fadeT); fade.remove(); } clearFlaps(); if (inkTex) { inkTex.dispose(); inkTex = null; } mat.material.dispose(); mat.geometry.dispose(); if (contact.a) { contact.a.dispose(); contact.b.dispose(); contact.depth.dispose(); contact.blur.dispose(); contact.quad.geometry.dispose(); contact.plane.geometry.dispose(); contact.plane.material.dispose(); } clear(); flushRetired(); for (const d of dimCache.values()) d.dispose(); for (const eg of edgeCache.values()) eg.dispose(); popEl.remove(); renderer.dispose(); canvas.remove(); overlay.remove(); leaders.remove(); input = null; },
  };
}
