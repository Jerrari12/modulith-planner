// Where the part GLBs and the part thumbnails live.
//
// They moved out of this repo on 2026-10-12 into Jerrari12/gen2-parts, a GitHub
// Pages site served with `Access-Control-Allow-Origin: *`, so this repo stays
// small (12 MB instead of 130 MB) and the assets deploy on their own. The
// generator still emits repo-relative paths ('parts/<L>/<node>.lib.glb',
// 'img/parts/<name>.png'); `assetUrl` rewrites exactly those two prefixes and
// leaves every other path (kits/, img/plates, img/page) local.
export const ASSET_BASE = 'https://jerrari12.github.io/gen2-parts/';
export const assetUrl = (p) => (typeof p === 'string' && /^(img\/)?parts\//.test(p) ? ASSET_BASE + p : p);

// THE PARTS HELD ONCE (Joey, 2026-12-14: one file per faceplate). The parts library keeps one folder per collection
// length, parts/<L>/, and a part that is the same at every length once, in parts/faceplates/: the 18 Essential
// faceplates, which depend only on their width and height. The library used to keep a byte-identical copy in every
// length folder (94 files for 18 models). `partPath` is the one answer to "which file is this part": the page's loader
// (main.js partUrl) and the node tests both ask it.
export const SHARED_DIR = 'parts/faceplates/';
export const SHARED_PART = /^Faceplate_Essential_\dW-\d+H$/;
export const partPath = (collection, node) => (SHARED_PART.test(node) ? SHARED_DIR : `parts/${collection}/`) + node + '.lib.glb';
