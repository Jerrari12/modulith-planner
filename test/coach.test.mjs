/* THE FIRST-RUN TIPS (js/ui/coach.js, 2026-12-07): who sees the first run at all, and how the tips move.
 *
 * The rules a browser case would be slow to cover one by one: a harness page (?debug=) never gets the first run unless
 * it asks (?firstrun=on); a tip goes when its `done` turns true, several at once when the visitor is ahead of them; the
 * closing tip waits for its button; Skip and the last button mark the tips as seen, a workspace unmount (stop) does not.
 */
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

/* a page small enough to write here: the deploy's unit job installs no packages (no jsdom), and the tips need only
   elements with children, classes, a few attributes, listeners and a click */
class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.parent = null; this.attrs = {}; this.style = {}; this.className = ''; this.hidden = false; this.text = ''; this.on = {}; this.rect = null; }
  get id() { return this.attrs.id || ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'hidden') this.hidden = true; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  get classList() { const el = this, has = (c) => el.className.split(' ').includes(c), add = (c) => { if (!has(c)) el.className = (el.className + ' ' + c).trim(); }, remove = (c) => { el.className = el.className.split(' ').filter((x) => x && x !== c).join(' '); };
    return { add, remove, contains: has, toggle: (c, on = !has(c)) => { if (on) add(c); else remove(c); return on; } }; }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.text = String(v); this.children = []; }
  appendChild(c) { if (c.parent) c.remove(); c.parent = this; this.children.push(c); return c; }
  append(...cs) { for (const c of cs) this.appendChild(c); }
  replaceChildren(...cs) { for (const c of this.children) c.parent = null; this.children = []; this.text = ''; this.append(...cs); }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; } }
  addEventListener(t, fn) { (this.on[t] = this.on[t] || []).push(fn); }
  click() { for (const fn of this.on.click || []) fn({ currentTarget: this, target: this }); }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  matches(sel) { return sel.startsWith('#') ? this.id === sel.slice(1) : sel.startsWith('.') ? this.className.split(' ').includes(sel.slice(1)) : this.tagName === sel.toUpperCase(); }
  querySelectorAll(sel) { const [first, ...rest] = sel.trim().split(/\s+/); let found = this.all().filter((n) => n.matches(first)); for (const part of rest) found = found.flatMap((n) => n.all().filter((m) => m.matches(part))); return found; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  getBoundingClientRect() { return this.rect || { left: 0, top: 0, width: 0, height: 0 }; }
  get offsetWidth() { return 0; } get offsetHeight() { return 0; }
}
const body = new El('body'), ws = new El('div'); ws.setAttribute('id', 'ws'); body.appendChild(ws);
const store = new Map();
const page = {
  document: { createElement: (t) => new El(t), createTextNode: (t) => { const n = new El('#text'); n.text = t; return n; }, getElementById: (id) => body.all().find((n) => n.id === id) || null, querySelector: (s) => body.querySelector(s), querySelectorAll: (s) => body.querySelectorAll(s) },
  localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, clear: () => store.clear() },
  location: { search: '?ws=build' }, innerWidth: 1280, innerHeight: 800, addEventListener() {}, removeEventListener() {},
};
let startCoach, coachSeen, firstRunOff;
before(async () => {
  for (const [k, v] of Object.entries(page)) Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: v });
  ({ startCoach, coachSeen, firstRunOff } = await import('../js/ui/coach.js'));
});
beforeEach(() => { store.clear(); ws.replaceChildren(); });

test('the first run stays away from a harness page unless it asks, and ?firstrun=off turns it off for anyone', () => {
  assert.equal(firstRunOff(''), false, 'a visitor');
  assert.equal(firstRunOff('?ws=build'), false);
  assert.equal(firstRunOff('?ws=build&debug=1'), true, 'a harness page');
  assert.equal(firstRunOff('?ws=build&debug=1&firstrun=on'), false, 'a harness page that asks');
  assert.equal(firstRunOff('?firstrun=off'), true);
  assert.equal(firstRunOff('?debug=1&firstrun=off'), true);
});

const tips = (flags) => [
  { title: 'one', text: 'a', done: () => flags.a, button: 'Next', target: () => null },
  { title: 'two', text: 'b', done: () => flags.b, target: () => null },
  { title: 'three', text: 'c', done: () => flags.c, target: () => ({ x: 100, y: 80 }) },
  { closing: true, title: 'last', text: 'd', button: 'Got it', target: () => null },
];
const shown = () => { const b = document.getElementById('ws-coach'); return b ? { n: b.querySelector('.n')?.textContent ?? null, t: b.querySelector('.t').textContent, buttons: [...b.querySelectorAll('button')].map((x) => x.textContent) } : null; };

test('a tip goes when its thing is done, and the count leaves the closing tip out', () => {
  const flags = { a: false, b: false, c: false }; const ended = [];
  const c = startCoach(tips(flags), { root: document.getElementById('ws'), onEnd: (how) => ended.push(how) });
  c.sync();
  assert.deepEqual(shown(), { n: '1 of 3', t: 'one', buttons: ['Skip tips', 'Next'] });
  c.sync();
  assert.equal(shown().t, 'one', 'nothing done: it stays');
  flags.a = true; c.sync();
  assert.deepEqual(shown(), { n: '2 of 3', t: 'two', buttons: ['Skip tips'] }, 'a tip without a button waits for the visitor');
  flags.b = true; c.sync();
  assert.equal(shown().n, '3 of 3');
  const ring = document.getElementById('ws-coach-ring');
  assert.equal(ring.hidden, false, 'a point target gets a ring');
  assert.deepEqual([ring.style.left, ring.style.top, ring.style.width], ['70px', '50px', '60px'], 'centred on the point');
  assert.equal(ring.classList.contains('soft'), false, 'a tip that asks for something shades the page round its ring');
  flags.c = true; c.sync();
  assert.deepEqual(shown(), { n: null, t: 'last', buttons: ['Got it'] }, 'the closing tip: no count, no Skip');
  assert.equal(ring.classList.contains('soft'), true, 'the closing tip has a glow for a ring, no shade (Joey 2026-12-10: the page "felt dark")');
  c.sync();
  assert.equal(shown().t, 'last', 'it waits for its button');
  assert.equal(coachSeen(), false, 'not seen until it ends');
  document.querySelector('#ws-coach button').click();
  assert.equal(shown(), null);
  assert.equal(document.getElementById('ws-coach-ring'), null);
  assert.deepEqual(ended, ['done']);
  assert.equal(coachSeen(), true);
  assert.equal(c.step, -1);
});

test('a visitor ahead of the tips skips past them in one go; the Next button moves one', () => {
  const flags = { a: false, b: false, c: false };
  const c = startCoach(tips(flags), { root: document.getElementById('ws') });
  c.sync();
  [...document.querySelectorAll('#ws-coach button')].find((b) => b.textContent === 'Next').click();
  assert.equal(shown().t, 'two');
  flags.b = true; flags.c = true; c.sync();
  assert.equal(shown().t, 'last', 'two and three were both done');
  c.stop();
});

test('Skip tips ends them for good; a stop (the workspace unmounting) does not', () => {
  const ended = [];
  let c = startCoach(tips({}), { root: document.getElementById('ws'), onEnd: (how) => ended.push(how) });
  c.sync(); c.stop();
  assert.equal(shown(), null);
  assert.equal(coachSeen(), false, 'stopped, not seen: they come back with the next blank build');
  assert.deepEqual(ended, []);
  c = startCoach(tips({}), { root: document.getElementById('ws'), onEnd: (how) => ended.push(how) });
  c.sync();
  [...document.querySelectorAll('#ws-coach button')].find((b) => b.textContent === 'Skip tips').click();
  assert.deepEqual(ended, ['skipped']);
  assert.equal(coachSeen(), true);
  c.sync();
  assert.equal(shown(), null, 'a sync after the end draws nothing');
});

test('a phone pins the tip in one place and still rings what is on the page', () => {
  const c = startCoach(tips({ a: true, b: true }), { root: document.getElementById('ws'), phone: true });
  c.sync();
  const b = document.getElementById('ws-coach');
  assert.ok(b.classList.contains('pinned'));
  assert.equal(b.style.left, '');
  assert.equal(document.getElementById('ws-coach-ring').hidden, false);
  c.stop();
});
