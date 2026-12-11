/* THE FIRST-RUN TIPS (2026-12-07; Joey, after a customer called the planner "extremely overwhelming": "a tool tip that has
   them select a unit type, then another tool tip directing them to select a unit size, after they do that then a third tool
   tip directing them to click on the blank slate where a '+' is"). One tip at a time beside the control it is about, numbered
   "1 of 3", each with Skip tips. A tip goes when the visitor DOES the thing (its `done` turns true), not on a timer; the
   workspace calls sync() after every render so the tips follow the page. Nothing here blocks a click: the spotlight is a ring
   whose shadow dims the rest of the page, with no pointer events of its own, so a visitor who ignores the tips can still use
   everything under them. Shown once per browser (KEY), at the first blank build; Skip and the last tip's button both end it. */
import { el } from './dom.js';

const KEY = 'gen2-coach';
/* A HARNESS SEES THE PLANNER WITHOUT ITS FIRST RUN: every check, clip recorder and shot tool opens a new browser profile,
   which is exactly what a first visit looks like, and a sheet or a tip over the page would break a case that never asked for
   one. So with ?debug= the first-run sheet (app.js) and these tips stay away unless the address also says ?firstrun=on;
   ?firstrun=off turns them off for anyone. */
export function firstRunOff(search = (typeof location !== 'undefined' ? location.search : '')) {
  const q = new URLSearchParams(search); const v = q.get('firstrun');
  return v === 'off' || (!!q.get('debug') && v !== 'on');
}
/* `key`: each set of tips is remembered on its own (the Build tab's first unit: KEY; the Parts tab's flow: 'gen2-coach-flow'),
   so having seen one does not hide another */
export const coachSeen = (key = KEY) => { if (firstRunOff()) return true; try { return !!localStorage.getItem(key); } catch { return true; } };   // no storage: never (it would show on every visit)
const markSeen = (key = KEY) => { try { localStorage.setItem(key, '1'); } catch { /* private mode */ } };

const PAD = 6;   // the ring stands this far off its target
const POINT = 30;   // a point target's ring radius (the "+" marker on the stage)

/* steps: [{ title, text, target(): Element | { x, y } | null, done(): boolean, side?: 'right' | 'below', button?: string,
            closing?: true (not counted in "n of m"), enter?(): void }]
   opts: { root (the workspace root the bubble joins), phone: boolean, onEnd(how: 'done' | 'skipped'), key (where "seen" is
           kept; the Build tab's by default), label (the bubble's accessible name) }
   A step with no `done` waits for its button (give it one: "Next").
   returns { sync(), stop(), get step() } */
export function startCoach(steps, { root, phone = false, onEnd = null, key = KEY, label = 'Getting started' } = {}) {
  let i = -1, over = false, timer = 0;
  const counted = steps.filter((s) => !s.closing).length;
  const ring = el('div', { id: 'ws-coach-ring', 'aria-hidden': 'true', hidden: true });
  const bubble = el('div.glass', { id: 'ws-coach', role: 'region', 'aria-label': label, 'aria-live': 'polite' });
  root.append(ring, bubble);

  /* THE CLOSING TIP DIMS NOTHING AND GOES ON THE NEXT CLICK (Joey, 2026-12-10: "i was wondering why it felt dark, i didn't
     realize i had one last tool tip to dismiss"). The steps before it dim the page round their target, because each asks for
     something to be done there; the closing one only says where things are, so its ring keeps a glow without the shade, and a
     click anywhere else (or Escape) is taken as read - the click still lands where it was aimed */
  const away = (e) => { if (!bubble.contains(e.target)) end('done'); };
  const awayKey = (e) => { if (e.key === 'Escape') end('done'); };
  const unhook = () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', awayKey, true); };
  function end(how) {
    if (over) return;
    over = true; clearInterval(timer); markSeen(key); unhook();
    ring.remove(); bubble.remove();
    removeEventListener('resize', place);
    if (onEnd) onEnd(how);
  }
  function show() {
    const s = steps[i];
    if (s.enter) { try { s.enter(); } catch { /* the tip still shows */ } }
    const n = steps.slice(0, i + 1).filter((x) => !x.closing).length;
    ring.classList.toggle('soft', !!s.closing);
    unhook(); if (s.closing) { addEventListener('pointerdown', away, true); addEventListener('keydown', awayKey, true); }
    bubble.replaceChildren(...[
      s.closing ? null : el('div.n', { text: `${n} of ${counted}` }),
      el('b.t', { text: s.title }),
      el('p.d', { text: s.text }),
      el('div.row', {}, [
        s.closing ? null : el('button.lnk', { type: 'button', text: 'Skip tips', onclick: () => end('skipped') }),
        el('span.spacer'),
        s.button ? el('button.key.sm.strong', { type: 'button', text: s.button, onclick: () => { if (s.closing || i === steps.length - 1) end('done'); else go(i + 1); } }) : null,
      ].filter(Boolean)),
    ].filter(Boolean));
    place();
  }
  function go(k) {
    if (over) return;
    if (k >= steps.length) { end('done'); return; }
    i = k; show();
  }
  /* the ring over the target and the bubble beside it; a target that is not on the page (a collapsed panel, a phone's closed
     sheet, the "+" behind a panel) leaves the bubble where it can be read and draws no ring */
  function place() {
    if (over || i < 0) return;
    const s = steps[i];
    let t = null; try { t = s.target ? s.target() : null; } catch { t = null; }
    let r = null;
    if (t && typeof t.getBoundingClientRect === 'function') { const q = t.getBoundingClientRect(); if (q.width > 0 && q.height > 0) r = { left: q.left - PAD, top: q.top - PAD, width: q.width + PAD * 2, height: q.height + PAD * 2, round: 14 }; }
    else if (t && Number.isFinite(t.x) && Number.isFinite(t.y)) r = { left: t.x - POINT, top: t.y - POINT, width: POINT * 2, height: POINT * 2, round: POINT };
    ring.hidden = !r;
    if (r) { ring.style.left = `${Math.round(r.left)}px`; ring.style.top = `${Math.round(r.top)}px`; ring.style.width = `${Math.round(r.width)}px`; ring.style.height = `${Math.round(r.height)}px`; ring.style.borderRadius = `${r.round}px`; }
    if (phone) { bubble.classList.add('pinned'); bubble.style.left = ''; bubble.style.top = ''; return; }   // a phone: one place under the toolbar (app.css)
    const w = bubble.offsetWidth || 280, h = bubble.offsetHeight || 120;
    let x, y;
    if (!r) { x = (innerWidth - w) / 2; y = 150; }
    else if (s.side === 'below') { x = r.left + r.width / 2 - w / 2; y = r.top + r.height + 12; }
    else {
      x = r.left + r.width + 14; y = r.top + r.height / 2 - h / 2;
      if (x + w > innerWidth - 12) x = r.left - w - 14;   // no room on the right: the other side
    }
    bubble.style.left = `${Math.round(Math.max(12, Math.min(innerWidth - w - 12, x)))}px`;
    bubble.style.top = `${Math.round(Math.max(12, Math.min(innerHeight - h - 12, y)))}px`;
  }
  /* after every render of the workspace: past every step that is done, then placed again (the panel may have been rebuilt) */
  function sync() {
    if (over) return;
    if (i < 0) { go(0); if (over) return; }
    let k = i;
    while (k < steps.length && !steps[k].closing && steps[k].done && steps[k].done()) k++;
    if (k !== i) go(k); else place();
  }
  addEventListener('resize', place);
  timer = setInterval(place, 300);   // the "+" moves with the camera, a panel with its scroll: the ring follows
  return { sync, stop: () => { if (!over) { over = true; clearInterval(timer); unhook(); ring.remove(); bubble.remove(); removeEventListener('resize', place); } }, get step() { return over ? -1 : i; } };
}
