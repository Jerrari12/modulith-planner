/* THE FIRST-RUN TIPS (js/ui/coach.js, 2026-12-07): who sees the first run at all, and how the tips move.
 *
 * The rules a browser case would be slow to cover one by one: a harness page (?debug=) never gets the first run unless
 * it asks (?firstrun=on); a tip goes when its `done` turns true, several at once when the visitor is ahead of them; the
 * closing tip waits for its button; Skip and the last button mark the tips as seen, a workspace unmount (stop) does not.
 */
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

let startCoach, coachSeen, firstRunOff, dom;
before(async () => {
  const { JSDOM } = await import('jsdom');
  dom = new JSDOM('<!doctype html><body><div id="ws"></div></body>', { url: 'https://planner.example/index.html?ws=build' });
  for (const k of ['window', 'document', 'localStorage', 'location', 'innerWidth', 'innerHeight']) Object.defineProperty(globalThis, k, { configurable: true, get: () => dom.window[k] });
  globalThis.addEventListener = dom.window.addEventListener.bind(dom.window);
  globalThis.removeEventListener = dom.window.removeEventListener.bind(dom.window);
  ({ startCoach, coachSeen, firstRunOff } = await import('../js/ui/coach.js'));
});
beforeEach(() => { dom.window.localStorage.clear(); document.getElementById('ws').replaceChildren(); });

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
  flags.c = true; c.sync();
  assert.deepEqual(shown(), { n: null, t: 'last', buttons: ['Got it'] }, 'the closing tip: no count, no Skip');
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
