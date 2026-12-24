/* ENTRY ROUTING — which door the visitor came in by, as a PURE function.
 *
 * This lived inline in main.js as a run of interdependent `const`s. That made
 * the single most consequential branch in the app - the one every printed kit
 * link, every planner hand-off and every product-page embed takes - reachable
 * only by loading the whole WebGL viewer in a browser and looking. It was
 * therefore the one path with no test coverage at all, which is how two
 * separate boot bugs shipped: `?build=` (present but empty) silently fell
 * through to the static demo instead of the 404 card, and a root kit whose
 * generateManifest threw hung the spinner forever with no message.
 *
 * Nothing here touches the DOM, `location`, or the network, so node can test
 * every combination. main.js imports the result and keeps its original names.
 *
 * PRECEDENCE, highest first:
 *   1. part preview   ?part=<slug>&mode=preview   (the MODULITH iframe)
 *   2. ?bench=orbit   the orbit benchmark, on its own fixed build (orbit-bench.js); ?bench=settle, the settle benchmark
 *                     on the same build (settle-bench.js)
 *   3. #build=<b64>   the planner hand-off        (wins over any other query)
 *   4. ?build=<id>    a named official kit
 *   5. ?kit=<name>    a hand-authored static kit
 *   6. bare root      the current recommended starter
 */

/* The kit the BARE ROOT opens. 185 is deliberate: the collection the hardware
 * positions were calibrated against, and the standard starter.
 * ⚠ Changing this changes what `/` opens for everyone, immediately and by
 * design - the root does not pin itself into the address bar, precisely so
 * that moving this constant REACHES people. Anyone needing a link to one exact
 * kit uses ?build=<id> (the cover's "Copy link to this kit"). */
export const ROOT_BUILD = '185-tabletop-2w2h';

export const DEFAULT_KIT = 'tabletop-185';

/** Parse &plate=<W>x<D>, the true-scale build plate. Returns null unless both
 *  dimensions are present and inside 50-1000 mm; a bad value must fall back to
 *  the ordinary turntable preview, never to a plate of nonsense size. */
export function parsePlate(raw) {
  const m = String(raw == null ? '' : raw).match(/^(\d{2,4})[xX](\d{2,4})$/);
  if (!m) return null;
  const w = +m[1], d = +m[2];
  return (w >= 50 && w <= 1000 && d >= 50 && d <= 1000) ? { w, d } : null;
}

/**
 * @param {string} search  location.search
 * @param {string} hash    location.hash
 */
export function resolveEntry(search = '', hash = '') {
  const QS = new URLSearchParams(search);

  const partSlug = QS.get('part');
  const isPart = QS.get('mode') === 'preview' && !!partSlug;

  /* ?bench=orbit - the orbit benchmark (orbit-bench.js). ⚠ ITS BUILD IS FIXED: every device must run the same workload,
     so nothing else a URL carries - a planner hash, a kit name - may replace it, and it never takes the front door's
     official path. That is why the hash is dropped here rather than merely outranked below. */
  /* ?bench=settle - the settle benchmark (settle-bench.js, 2026-09-16): the same fixed build and the same rule; it times what
     the viewer spends AFTER the camera stops. benchKind names which one; isBench is true for both. */
  const benchKind = !isPart && ['orbit', 'settle'].includes(QS.get('bench')) ? QS.get('bench') : null;
  const isBench = !!benchKind;

  // the planner hand-off, matched out of the hash rather than parsed as a query
  const buildHash = isBench ? null : (hash || '').match(/build=([^&]+)/);

  /* ?embed=1 only means anything WITH a hash build - the docked planner view.
     ⚠ Gated on !isPart so the MODES ARE MUTUALLY EXCLUSIVE. Ungated (as this
     was), a URL carrying part+mode=preview AND a build hash produced isPart
     AND isEmbed together, which the precedence order says is impossible -
     part preview wins over everything. No producer mints that hybrid, but two
     "modes" both true is the kind of thing that reads as a coin-flip later
     rather than a decision. */
  const isEmbed = !isPart && QS.has('embed') && !!buildHash;

  /* ⚠ ROOT IS TESTED BY PRESENCE, NEVER BY TRUTHINESS. `?kit=` with an empty
     value is still an explicit request for the static path, and `?build=` with
     an empty value is still someone asking for a kit by name; reading either
     as "nothing was asked for" hands them the front door instead of an error. */
  const isRoot = !isPart && !isBench && !buildHash && !QS.has('build') && !QS.has('kit');

  const officialId = !buildHash ? QS.get('build') : null;

  /* ⚠ WHETHER THE OFFICIAL BRANCH RUNS IS A SEPARATE FACT FROM WHAT IT LOADS.
     Branching on the target string sends `?build=` (present, empty) down the
     static path, so a visitor who named a kit silently gets the demo. */
  const wantsOfficial = !isPart && !isBench && !buildHash && (QS.has('build') || isRoot);

  // '' rather than null, so the id regex in main.js rejects it and it fails as
  // a bad kit id (the visible 404 card) instead of resolving to anything
  const officialTarget = officialId || (isRoot ? ROOT_BUILD : '');

  return {
    QS,
    buildHash,
    kit: QS.get('kit') || DEFAULT_KIT,
    partSlug,
    isPart,
    partRid: QS.get('rid') || '',
    /* ⚠ REQUESTED and PARSED are separate facts, and main.js needs both. A
       `plate=` that does not parse is a HARD FAILURE there (the site keeps its
       poster) rather than a silent fall-through to the ordinary turntable
       preview - so "no plate asked for" and "a plate asked for in a size we
       refuse" must stay distinguishable. Collapsing them to `partPlate: null`
       turns a typo in a printer profile into a product view that looks fine
       and answers the wrong question. */
    plateRequested: isPart && QS.has('plate'),
    partPlate: isPart && QS.has('plate') ? parsePlate(QS.get('plate')) : null,
    isEmbed,
    isBench,
    benchKind,
    isRoot,
    officialId,
    wantsOfficial,
    officialTarget,
  };
}

/* THE MERGED PLANNER'S FRONT DOOR (cutover, 2026-10-17): which workspace the page opens, or null for the old viewer.
 * ?ws=<name> opens that workspace (app.js opens Build for a name it does not know). An address WITHOUT ?ws= opens Build
 * when it is the bare root above - nothing a route reads, only riders such as ?from=, ?ref=, ?debug=, a labels link
 * (#labels-add=, which app.js sends to Labels) or a shared #scheme= - so planner.modulith.systems/ is the planner.
 * Every address that names something without ?ws= keeps the old viewer: the site's part preview (?part=&mode=preview),
 * the benchmarks (?bench=), the old planner's dock (?embed=1 with #build=), a kit or a build by name (?build=, ?kit=,
 * #build=). The smoke test, the golden screenshots and the relief and profile checks open the old viewer by those.
 * ⚠ index.html's head script carries the same rule, for the first paint: test/loading-screen.test.mjs holds the two together. */
export function shellWorkspace(search = '', hash = '') {
  const ws = new URLSearchParams(search).get('ws');
  if (ws) return ws;
  return resolveEntry(search, hash).isRoot ? 'build' : null;
}

/* WHICH STORE'S LISTING THE VISITOR CAME FROM (2026-12-17), or null: the Parts list (parts.js readStore) and the viewer
 * (main.js storePref) both open their part links on it for that visit, over a saved choice, until the visitor picks a store
 * in that tab (STORE_PICKED_KEY). Read in order:
 *   1. ?from=<store>         our own rider, printed in the Printables descriptions
 *   2. ?utm_source=<store>   the Thangs and Cults descriptions' links (Joey's phone, 2026-12-17: a Thangs visitor got
 *                            Printables, because only ?from= was read)
 *   3. ?ref=<host>           the old address's forward (gen2planner.jerrari3d.com) puts the visitor's referrer host here,
 *                            since the forward makes the old address this page's document.referrer
 *   4. the referrer's host   a link nobody tagged
 * A value names a store by its id, its host (any subdomain, a scheme allowed), Thangs' short domain than.gs, or "cults3d". A
 * value that names no store falls through to the next; MakerWorld is answered too, and the callers drop it (hidden). */
/* sessionStorage: once the visitor picks a store in this tab, the listing that pick overrode (an entryStore id, or 'none').
   A pick outranks THAT listing only: a later link from another listing, in this tab or in a duplicate of it (which copies
   sessionStorage), wins again (Sol 01a28656). */
export const STORE_PICKED_KEY = 'gen2-store-picked';
const STORE_NAMES = [
  ['printables', /(^|\.)printables\.com$/],
  ['thangs', /(^|\.)(thangs\.com|than\.gs)$/],
  ['makerworld', /(^|\.)makerworld\.com$/],
  ['cults', /(^|\.)cults3d\.com$|^cults3d$/],
];
function storeNamed(value) {
  const v = String(value || '').trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0];
  if (!v) return null;
  for (const [id, re] of STORE_NAMES) if (v === id || re.test(v)) return id;
  return null;
}
export function entryStore(search = '', referrer = '') {
  const q = new URLSearchParams(search);
  for (const k of ['from', 'utm_source', 'ref']) { const id = storeNamed(q.get(k)); if (id) return id; }
  try { return storeNamed(new URL(referrer).hostname); } catch { return null; }
}
