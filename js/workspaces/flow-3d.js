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
import { layoutFloor, FLOOR, chipNames } from './flow-layout.js';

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
  /* PCF, not PCFSoft (2026-12-11): three r185 has deprecated PCFSoftShadowMap and swaps it for PCF at the first shadow render -
     after THE FIRST LOAD's background compile, which would compile every program for the soft type, so the first frame
     compiled all of them again (28 programs where 15 are used, measured). The picture is the same: it was drawn with PCF */
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;   // THE FIRST LOAD: the streams flow out by a clipping plane each
  /* every stream always carries one clipping plane - this one, out of reach, when it is not flowing in - so a stream's GPU
     program is the same in every build: without it the first load's streams (clipped) and a filter's redraw (not) needed a
     program each */
  const FAR_PLANE = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e9);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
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

  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.55;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100000, 100000);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.1);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 1.2;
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
  const partDone = (pi) => !!(input && input.done && input.flow.parts[pi] && input.done[pi] >= input.flow.parts[pi].qty);   // every piece of a part in hand (Track my build)
  let tray = [], trayBox = null;   // what is bought, not printed (THE TRAY, in build)
  if (new URLSearchParams(location.search).has('debug')) window.__GEN2_FLOW3D__ = { scene, world, camera, view, renderer, get ready() { return readyFired; }, get parts() { return parts; }, get plan() { return plan; }, get flow() { return input && input.flow; } };   // ?debug=1, as the stage's hook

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
    const keep = shown, drop = (m) => { if (keep) retired.push(m); else m.dispose(); };
    shown = false;
    for (const o of owned) { if (o.isBufferGeometry) o.dispose(); else if (o.isMaterial) { if (o.map) o.map.dispose(); drop(o); } }
    for (const g of spoolGroups) for (const m of (g.userData.spool && g.userData.spool.materials) || []) drop(m);   // disposeSpool's materials
    // the see-through copies go with the scene they dimmed (Terra 01a2530c: kept across rebuilds, a stage material swap grew them)
    for (const d of dimCache.values()) drop(d); dimCache.clear();
    owned = []; parts = []; spoolGroups = []; tray = []; trayBox = null;
    world.clear();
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
  function outlineIfLost(obj, dark, quiet = false) {
    obj.traverse((m) => {
      if (!m.isMesh || !m.material || Array.isArray(m.material) || !m.material.color) return;
      const L = lum(m.material.color);
      if (dark ? L > 0.06 : L < 0.7) return;
      const angle = quiet ? 60 : 38, key = `${m.geometry.uuid}|${angle}`;
      let eg = edgeCache.get(key);
      if (!eg) { eg = new THREE.EdgesGeometry(m.geometry, angle); edgeCache.set(key, eg); }
      const line = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: dark ? 0xa1a1aa : 0x55565c, transparent: true, opacity: quiet ? 0.14 : dark ? 0.5 : 0.45 }));
      line.raycast = () => {}; owned.push(line.material);
      m.add(line);
    });
  }
  /* what the card says about a part drawn larger than life (SMALL PARTS) */
  function displayInfo(p) {
    if (!p || !(p.display > 1.01) || !p.real) return null;
    return { factor: p.display, dims: [p.real.x, p.real.z, p.real.y].map((v) => Math.round(v)) };
  }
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
      if (mine.dark != null) outlineIfLost(m, mine.dark, pl.row != null);
    }
    // the bands and hairlines on the floor
    let lift = LIFT;
    for (const h of plan.hairs) { const m = floorMesh(h.pts, material(D(h.hex)), lift); m.userData.hair = h; owned.push(m.geometry); world.add(m); lift += 0.06; }
    for (const b of plan.bands) {
      const g = flow.groups[b.group];
      const bandMat = b.hex ? material(D(b.hex)) : g.multi && !b.floored ? material('#ffffff', { map: stripeTexture(g.ids.map((id) => D(filament.get(id).hex))) }) : material(mine.dark ? '#a1a1aa' : '#66676d');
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
      if (b.share) {   // the part's strand along the trunk, shown only while that part is picked (THE SPOTLIGHT)
        const shm = material(b.hex ? D(b.hex) : (mine.dark ? '#d4d4d8' : '#4a4b50'));
        // a bus part's strand is several pieces: from the spool, round the corner, down the bus (flow-layout.js busOf)
        const pieces = b.share.list ? b.share.list.map((pts) => floorMesh(pts, shm, lift + 0.4)) : [b.share.pts ? floorMesh(b.share.pts, shm, lift + 0.4) : dashedMesh(b.share.ab[0], b.share.ab[1], b.share.w, shm, lift + 0.4)];
        for (const sm of pieces) { sm.visible = false; sm.userData.shareOf = b.part; owned.push(sm.geometry); world.add(sm); }
      }
      if (b.floored && b.ext != null) { const x = dashedMesh(b.ab[1], [b.ext, b.ab[1][1]], b.w, bandMat, lift); x.userData.band = b; owned.push(x.geometry); world.add(x); }   // its straight run to the second lane
      owned.push(m.geometry); world.add(m); lift += 0.06;
    }
    // a big group's SECTION BAYS (flow-layout.js busOf): a region a shade off the mat under each; a click on it frames it
    // in dark mode the bay floor is a clear step lighter than the mat, so dark parts read as shapes against it
    const bayMat = material(mine.dark ? '#4a4b53' : '#dedce6', { roughness: 0.95 });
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
          o = makeSpool(spoolGeo, D(fl.hex)); o.scale.setScalar(SPOOL_K); spoolGroups.push(o); o.userData.fil = t.id;
          if (ghost) o.traverse((c) => { if (c.isMesh && c.material && c.material.colorWrite !== false) { c.material = c.material.clone(); c.material.transparent = true; c.material.opacity = 0.25; c.material.depthWrite = false; c.castShadow = false; owned.push(c.material); } });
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
      const CELL = 130, HEADH = 64;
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
      const fm = floorMesh([[x0, z0], [x1, z0], [x1, z0 + d], [x0, z0 + d]], material(mine.dark ? '#3a3b42' : '#e2e0ea', { roughness: 0.95 }), 0.4);
      fm.userData.tray = true; owned.push(fm.geometry); world.add(fm);
      const lg = new THREE.BufferGeometry().setFromPoints([[x0, z0], [x1, z0], [x1, z0 + d], [x0, z0 + d], [x0, z0]].map(([x, z]) => new THREE.Vector3(x, 1, z)));
      const lm = new THREE.LineDashedMaterial({ color: mine.dark ? 0xa1a1aa : 0x55565c, dashSize: 14, gapSize: 9 });
      const outline = new THREE.Line(lg, lm); outline.computeLineDistances(); outline.raycast = () => {}; outline.userData.tray = true; owned.push(lg, lm); world.add(outline);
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
        tray.push({ obj: o, hw: i, box: new THREE.Box3().setFromObject(o), cx, cz, shown: o.userData.shown || null });
      });
    }
    // a text summary for screen readers: the canvas itself says nothing (design review #5)
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `3D filament flow: ${flow.filaments.length} filament${flow.filaments.length === 1 ? '' : 's'} on ${flow.spools} spool${flow.spools === 1 ? '' : 's'}, ${Math.round(flow.grams)} g, to ${flow.parts.length} parts (${flow.pieces} pieces). Each part's pill opens its details.`);
    view.box.setFromObject(world);
    const c = view.box.getCenter(new THREE.Vector3()), sz = view.box.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.z);
    floor.scale.set(r * 3, r * 3, 1); floor.position.set(c.x, 0, c.z);
    // the mat under everything, a few shades off the panels; the rim light behind the scene
    mat.scale.set(sz.x + 4e5, sz.z + 4e5, 1); mat.position.set(c.x, 0.2, c.z);   // past every edge of the window at any zoom: the mat IS the background
    mat.material.color.set(mine.dark ? 0x2e2f34 : 0xeceaf2);
    rim.position.set(c.x - r, r * 0.6, c.z - r); rim.target.position.copy(c); rim.intensity = mine.dark ? 1.4 : 0.5;
    sun.position.set(c.x - r * 0.5, r * 1.3, c.z - r * 0.35); sun.target.position.copy(c);
    Object.assign(sun.shadow.camera, { left: -r * 0.8, right: r * 0.8, top: r * 0.8, bottom: -r * 0.8, near: 1, far: r * 4 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  /* ---------- the camera ---------- */
  function placeCamera() {
    camera.position.copy(view.target).addScaledVector(ISO, 20000);
    camera.up.set(0, 1, 0); camera.lookAt(view.target);
    // the frustum is the whole window's, off centre so the target lands at the clear area's centre
    const a = clearArea(), per = (view.frameH / view.zoom) / a.h;
    Object.assign(camera, { left: -a.cx * per, right: (a.W - a.cx) * per, top: a.cy * per, bottom: -(a.H - a.cy) * per });
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  /* the view plane: a world point's x and y as the camera sees them (the camera never turns, so this is fixed) */
  const camQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ISO, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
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
    // each spool tower's label above it
    for (const t of plan.towers) {
      const fl = flow.filaments.find((x) => x.id === t.id);
      const sub = `${fl.small ? 'small amount' : gramsText(fl.grams)} · ${fl.spools} spool${fl.spools === 1 ? '' : 's'}${fl.recommended > fl.spools ? ` (recommend ${fl.recommended})` : ''}`;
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
      const el = pill([picked ? `${Math.round(picked.grams).toLocaleString('en-US')} / ${gramsText(g.grams)}` : g.multi ? `${gramsText(g.grams)} · mixed` : gramsText(g.grams)], 'group' + (picked ? ' share' : ''));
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
       first, then the heaviest: where two tags want one spot, the bigger part keeps it */
    const ordered = parts.slice().sort((p, q) => (focus && focus.part === q.part) - (focus && focus.part === p.part) || input.flow.parts[q.part].grams - input.flow.parts[p.part].grams);
    for (const p of ordered) {
      const fp = flow.parts[p.part], floored = fp.grams * plan.scale < plan.minW;
      const sub = [floored || fp.unpriced ? (fp.unpriced ? 'no estimate' : gramsText(fp.grams)) : null].filter(Boolean).join(' · ');   // no size note here (Joey: it "makes the text bubble much larger"); the card and the hover name say it
      const have = input.done ? input.done[p.part] : 0, all = input.done && have >= fp.qty;
      const q = all ? `✓ ×${fp.qty}` : have ? `${have}/${fp.qty}` : `×${fp.qty}`;
      // a part in a row has one line, "×1 · 67 g", to fit the gap in front of it
      const el = pill(p.row != null ? [sub ? `${q} · ${sub}` : q] : [q, ...(sub ? [sub] : [])], (all ? 'done ' : '') + 'qty' + (p.display > 1.01 ? ' enlarged' : '') + (fp.qty === 1 && !sub ? ' one' : ''));   // a lone ×1 steps back (design review: 13 of 18 pills said ×1)
      el.dataset.part = String(p.part);
      // a dashed band says why here: the notes that said it under the picture are gone (Terra 01a25882)
      if (floored && !fp.unpriced) el.title = 'Its band is dashed: too little filament to draw to scale';
      // a keyboard way in to every part (design review #5): Enter or Space opens its card
      el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${input.nameOf ? input.nameOf(fp) : fp.name} ×${fp.qty}: details`);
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
      const hd = pill([`To buy · ${tray.length} item${tray.length === 1 ? '' : 's'}`], 'group tray');
      hd.title = 'Bought, not printed';
      const a0 = toScreen(new THREE.Vector3(trayBox.x0 + 26, 0, trayBox.z0 + 30));
      place(hd, [[a0.x, a0.y, 'left'], [a0.x, a0.y - 22, 'left']]);
      for (const t of tray) {
        const h = input.hardware[t.hw]; if (!h) continue;
        const el = pill([`×${h.qty}`], 'qty hw');
        el.dataset.hw = String(t.hw); el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${h.name} ×${h.qty}: bought, not printed. Details`);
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
      if (!r && o.userData.shareOf != null) { o.visible = false; continue; }
      let lit = true;
      if (r) {
        if (o.userData.shareOf != null) { o.visible = !!(focus && focus.part === o.userData.shareOf); continue; }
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
      placeCamera(); renderer.render(scene, camera); rendered(); labels(); refreshPop(); updateTrack(); if (focus) applyFocus();
    });
  }
  /* REVEAL (THE FIRST LOAD): spools in the towers' order pop up one after another; each filament's streams then flow out
     from its spool towards the parts - a clipping plane per filament, sweeping along x, on copies of the stream materials
     made for it (left in place after at +infinity, the one-plane program FAR_PLANE keeps for every build); each part and
     tray item pops up as its stream reaches it; the labels come in last. Every step is scaled to fit the whole in about 1.6 s */
  let playState = null;
  const easeBack = (t) => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function stagePlay() {
    const order = plan.towers.map((t) => t.id), idx = new Map(order.map((id, i) => [id, i])), N = Math.max(1, order.length);
    const STEP = Math.min(110, 700 / N), SPOOL_T = 280, FLOW_T = 620, POP_T = 260;
    const items = [], planes = new Map(), span = new Map();
    const filOf = (o) => (o.userData.hair ? o.userData.hair.id : o.userData.band && o.userData.band.ids ? o.userData.band.ids[0] : null);
    const startOf = (id) => (idx.get(id) ?? 0) * STEP + SPOOL_T * 0.55;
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
    for (const g of spoolGroups) pop(g, (idx.get(g.userData.fil) ?? 0) * STEP);
    for (const p of parts) {
      const ids = (input.flow.parts[p.part] && input.flow.parts[p.part].ids) || [], id = ids.find((x) => span.has(x));
      const sp = id != null ? span.get(id) : null;
      const k = sp ? Math.min(1, Math.max(0, (p.box.min.x - sp.x0) / Math.max(1, sp.x1 - sp.x0))) : 1;
      pop(p.obj, (id != null ? startOf(id) : N * STEP + SPOOL_T) + FLOW_T * k - POP_T * 0.4);
    }
    const last = items.reduce((m, it) => Math.max(m, it.t0 + it.dur), 0);
    tray.forEach((t, i) => pop(t.obj, last * 0.55 + i * 45));
    overlay.style.opacity = '0'; leaders.style.opacity = '0';   // the labels and leaders come in at the end
    playState = { items, end: items.reduce((m, it) => Math.max(m, it.t0 + it.dur), 0) };
  }
  const showLabels = () => { overlay.style.opacity = ''; leaders.style.opacity = ''; };
  function runPlay(gen) {
    const st = playState; playState = null;
    if (!st) { loading.classList.add('gone'); showLabels(); draw(); fireReady(); return; }
    let live = true, t0 = null;
    const finish = () => {
      for (const it of st.items) it.end();
      anim = null;
      overlay.style.transition = leaders.style.transition = 'opacity .35s ease';
      overlay.style.opacity = ''; leaders.style.opacity = '';
      draw(); setTimeout(() => { overlay.style.transition = leaders.style.transition = ''; if (gen === buildGen && !gone) fireReady(); }, 360);
    };
    anim = { stop: () => { if (!live) return; live = false; for (const it of st.items) it.end(); anim = null; overlay.style.opacity = ''; leaders.style.opacity = ''; } };
    /* the first frame sends every shape to the GPU (about 0.4 s, measured): drawn while the hint still shows, everything at
       its start, so the play's clock starts on the next one and nothing jumps */
    let warm = true;
    const frame = (now) => {
      if (!live) return;
      if (warm) { warm = false; placeCamera(); renderer.render(scene, camera); rendered(); loading.classList.add('gone'); requestAnimationFrame(frame); return; }
      if (t0 == null) t0 = now;
      const t = now - t0;
      for (const it of st.items) { const k = Math.min(1, Math.max(0, (t - it.t0) / it.dur)); it.set(it.ease(k)); }
      placeCamera(); renderer.render(scene, camera); rendered();
      if (t < st.end + 30) requestAnimationFrame(frame); else { live = false; finish(); }
    };
    requestAnimationFrame(frame);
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
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false, t: view.target.clone() }; canvas.setPointerCapture(e.pointerId); });
  /* a part under the pointer names itself (design review: the parts carry no names, so without this a part was a puzzle until
     clicked); one raycast a frame at most, only while not dragging */
  let hoverQueued = false, hoverEv = null;
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      hoverEv = e;
      if (!hoverQueued) { hoverQueued = true; requestAnimationFrame(() => { hoverQueued = false; hover(hoverEv); }); }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    if (!drag.moved) return;
    const per = (view.frameH / view.zoom) / clearArea().h, [right, up] = axes();
    view.target.copy(drag.t).addScaledVector(right, -dx * per).addScaledVector(up, dy * per);
    clampView(); draw();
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
    canvas.title = pi && input.nameOf ? `${input.nameOf(input.flow.parts[i])} ×${input.flow.parts[i].qty}${pi.display > 1.01 ? ` (shown ${pi.display.toFixed(1)}× life size; actual ${displayInfo(pi).dims.join(' × ')} mm)` : ''}` : '';
  }
  canvas.addEventListener('pointerup', (e) => {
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
    e.preventDefault();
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
    const r = b ? { left: cr.left + b.x, top: cr.top + b.y, right: Math.max(cr.left + b.x + b.w, tb.right), bottom: cr.top + b.y + b.h } : { left: tb.left, top: tb.top, right: tb.right, bottom: tb.bottom };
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
      world.traverse((o) => {   // the streams' one clipping plane (FAR_PLANE)
        if ((o.userData.band || o.userData.hair) && o.material && !Array.isArray(o.material) && !(o.material.clippingPlanes && o.material.clippingPlanes.length)) o.material.clippingPlanes = [FAR_PLANE];
      });
      if (play) stagePlay();
      placeCamera();
      await compileInBackground(() => current() && input === next);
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
    destroy() { gone = true; if (anim) anim.stop(); playState = null; loading.remove(); clear(); flushRetired(); for (const d of dimCache.values()) d.dispose(); for (const eg of edgeCache.values()) eg.dispose(); popEl.remove(); renderer.dispose(); canvas.remove(); overlay.remove(); leaders.remove(); input = null; },
  };
}
