/* THE LOADING SCREEN'S HEAD SCRIPT (2026-12-23). index.html decides before the first paint whether this address is the planner or
   the old viewer, and in which theme, because app.js (a module) says so only once every module has loaded: until then a planner
   page showed the old viewer's menus. It is a second copy of two rules, so this holds it to the first: entry.js shellWorkspace, for
   every kind of address, and app.js initialMode. What it looks like is the e2e case "the loading screen". */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { shellWorkspace } from '../js/entry.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const src = /<script>\s*(\(function \(root\) \{[\s\S]*?\}\)\(document\.documentElement\);)\s*<\/script>/.exec(html);
/** what the script writes on <html> for an address and a stored theme (`storage` a function: it may throw, as in private mode) */
function run(search, hash, storage = () => null) {
  const root = { dataset: {} };
  new Function('document', 'location', 'localStorage', src[1])({ documentElement: root }, { search, hash }, { getItem: (k) => storage(k) });
  return root.dataset;
}

test('the script is on the page, before the first stylesheet: nothing is drawn, and no style waited for, without its answer', () => {
  assert.ok(src, 'found in index.html');
  assert.ok(html.indexOf(src[0]) < html.indexOf('<link rel="stylesheet"'));
});

test('it opens the planner exactly where shellWorkspace does, on every mix of what an address can carry', () => {
  const parts = [['', 'ws=', 'ws=build', 'ws=parts', 'ws=nonsense'], ['', 'build=', 'build=185-tabletop-2w2h'], ['', 'kit=', 'kit=edgelabel-test'],
    ['', 'part=', 'part=185-case-2w-1h'], ['', 'mode=preview', 'mode=x'], ['', 'bench=orbit', 'bench=settle', 'bench=gpu'], ['', 'embed=1', 'from=thangs&debug=1&new=1']];
  const hashes = ['', '#', '#build=', '#build=eyJ4IjoxfQ==', '#build=z2.abc', '#labels-add=eyJ4IjoxfQ==', '#labels-add=eyJ4&build=eyJ4', '#scheme=eyJ4', '#labels-open'];
  const mixes = parts.reduce((all, opts) => all.flatMap((q) => opts.map((o) => [...q, o])), [[]]);
  const seen = { planner: 0, viewer: 0 };
  for (const mix of mixes) for (const hash of hashes) {
    const q = mix.filter(Boolean).join('&'), search = q && '?' + q, want = shellWorkspace(search, hash), got = run(search, hash).ws ?? null;
    if (got !== want) assert.fail(`${search}${hash}: the page says ${got}, shellWorkspace ${want}`);
    seen[want ? 'planner' : 'viewer']++;
  }
  assert.ok(seen.planner > 100 && seen.viewer > 100, `both kinds were tried (${JSON.stringify(seen)})`);
});

test('the theme is the one app.js will set: dark, unless this browser stored light', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const initialMode = new Function('localStorage', /function initialMode\(\) (\{[\s\S]*?\n\})/.exec(app)[1]);
  const priv = () => { throw new Error('private mode'); };
  for (const [name, storage, want] of [['nothing stored', () => null, 'dark'], ['light', (k) => (k === 'gen2-theme' ? 'light' : null), 'light'],
    ['dark', () => 'dark', 'dark'], ['an old name', () => 'retrowave', 'dark'], ['no storage', priv, 'dark']]) {
    assert.equal(run('', '', storage).mode, want, name);
    assert.equal(initialMode({ getItem: storage }), want, `${name}: app.js`);
  }
  assert.deepEqual({ ...run('?build=185-tabletop-2w2h', '', () => 'light') }, {}, 'the old viewer\'s page is left alone');
});
