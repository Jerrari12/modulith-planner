/* The Assemble workspace - phase 1. The viewer's own step player, cover and outro become the workspace frame
 * (the brief §0 Assemble: a step list with checks, "Skip to the finished build", a bottom step player with
 * Back, pips, Pause, Slow-mo, Replay, Next, and the Part colors / My colors switch, default Part colors; the
 * Dock and the Inspector hide). Layout values are the v4 artboard's.
 *
 * The stage keeps all the behaviour: pages are the viewer's PAGES (0 the cover, 1 the exploded overview, then
 * the numbered steps, last the outro), and this workspace drives `goTo` / `next` / `prev` / `replay` /
 * `setPaused` / `setSlow` and listens to `onPage`. The Done scene (rooms, cameras, lightmaps) is 5b; its first slice,
 * the build in the Home office (js/scenes/done.js), is behind `?done=room` and loads only at Done.
 */
import { el, makeToast } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { topbar } from '../ui/topbar.js';
import { toolbar } from '../ui/toolbar.js';
import { attachHint } from '../ui/hint.js';
import { isPhone, phoneChrome } from '../ui/phone.js';
import { reconcile, beatStates, checkState, nextUp, checkOff, takeBack, stillFine, progressKey } from '../rules/assembly-plan.js';   // stage 3's check-offs (2026-12-11); stamped in pages.yml
import { computeBom, bomRows } from '../rules/bom.js';   // stage 6: the opening's readiness reads the Parts list's own rows; stamped in pages.yml
import { filamentUse } from '../rules/filament-use.js';
import { qrEncode, qrPath } from '../rules/qr.js';   // stage 9: continue on your phone; stamped in pages.yml
import { buildName } from '../ui/names.js';   // the build's one name (re-test N3, 2026-12-13); stamped in pages.yml
import { packJson, isPacked, unpackValue } from '../build-link.js';   // stage 9: the link the code carries, packed; stamped in pages.yml   // stage 8: the done card's filament figure, the Parts list's own sum; stamped in pages.yml

/* THE DONE SCENE (5b's first slice, 2026-10-23, DESIGN.md in D:/Claude - Output/done-scene-2026-10-23): with
   `?done=room` the end of the instructions puts the finished build on a desk in a lit room. ON FOR EVERYONE since Joey's
   go of 2026-10-26 ("turn the room on for everyone: drop the ?done=room flag so every visitor gets the room in Colors and
   the final scene"); `?done=off` turns it off (the e2e cases about other things run so). The module is still not fetched
   until a visitor reaches Done and asks for the scene. */
const DONE_SCENE = new URLSearchParams(location.search).get('done') || 'room';

/* NEED A HAND? (stage 7 of the Assemble redesign, behind ?help=1). Joey writes these per KIND of step (stage.stepKind: base,
   cases, cases-row, cases-hang, cabinets, drawers, fronts, top, ...) once the counts of panel openings show where people
   struggle - launched empty on purpose ("launch without them"). A note: { more: 'the longer explanation', right: 'the right
   way', wrong: 'the usual mistake' } - right and wrong are drawn as two cards, a check and an X, never colour alone. */
const HELP_NOTES = {};

/* STAGE PAYOFF (stage 8, ?payoff=1): the card when a stage is done - what is done, one dry line, what is next. A shop manual's
   voice (brand-and-voice.md: direct, short, no hype); no confetti, points or badges anywhere. A string, or one per mount. */
const PAYOFF_COPY = {
  base: { done: { tabletop: 'The base is down.', wall: 'The brackets are up.', 'under-table': 'The rails are up.' },
          line: { tabletop: 'Everything else stands on it.', wall: 'Everything else hangs on them.', 'under-table': 'Everything else hangs from them.' } },
  cases: { done: 'The cases are on.', line: 'That was the heavy lifting.' },
  top: { done: 'The top is on.', line: 'It is starting to look like furniture.' },
  cabinets: { done: 'The doors are on.', line: 'The fiddly part is over.' },
  drawers: { done: 'The drawers are in.', line: "Pull one out. You've earned it." },
  fronts: { done: 'The fronts are on.', line: 'Now it looks like yours.' },
};
/* the done card (stage 8): its post target, or with no known source the share card and a hashtag. PROVISIONAL: the design
   board's #MyModulith - the hashtag is not chosen yet (handoff 3.8); one constant to change when Joey picks it. */
const HASHTAG = '#MyModulith';
/* CONTINUE ON YOUR PHONE (stage 9, ?qr=1). The code carries the planner link: this build (packed, as the address bar packs
   it) and this step. The handoff's level H with the MODULITH logo in the middle first; a link too long for it steps down
   to Q with the logo, then M and L without (a logo needs the spare correction). Joey's phone read all twelve codes of the
   scan test (tools/qr-scan-test.html, 2026-12-11), up to version 39 at H at 300 px: a 60-unit build with labels and
   colours. Past version 40 at L there is no code: the panel sends the link another way.
   NO LOGO, AND LARGER (the chat's re-test N8, 2026-12-13, Joey's go): the logo needed the spare correction of H, which made
   every code denser - a one-drawer build's 324-character link was 93 modules, 3 px each in 300 px; at M without the logo
   it is 69, 4.7 px each in 360 px. Joey's phone read the dense ones; other phones, further from a laptop screen, get the
   margin. The code is drawn up to 360 px, smaller only as far as a short window needs to keep the panel on screen. */
const QR_LEVELS = ['M', 'L'];
const QR_MAX_PX = 360, QR_MIN_PX = 240, MAILTO_LINK_MAX = 1800;
const NEXT_NOUN = { cases: ['case', 'cases'], drawers: ['drawer', 'drawers'], cabinets: ['cabinet', 'cabinets'], fronts: ['front', 'fronts'] };
const HELP_TO = ['support', 'jerrari3d.com'].join('@');   // the Feedback dialog's address (js/vendor/modulith-feedback.js), put together the same way
const MAILTO_MAX = 1800, LINK_MAX = 1200;                    // the same limits as that dialog: mail apps cut long mailto: links
/* a note's first sentence (the card shows one; the rest is the panel's): a full stop that ends a sentence, not a decimal */
const firstSentence = (t) => { const m = /^(.+?[.!?])\s+(?=[A-Z(])/.exec(t || ''); return m ? { one: m[1], rest: t.slice(m[0].length).trim() } : { one: t || '', rest: '' }; };

/* the camera button's hover hint (js/ui/hint.js; the clip img/hints/assemble-camera.mp4 from tools/hint-clips.mjs). Joey's own
   question of 2026-10-20 ("how do i get it to snap back to the cinematic camera?") is what the clip answers; it sits under
   the toolbar, since beside the chip it would cover the next ones (2026-10-23) */
const CAM_HINT = { title: 'Back to the step’s camera', text: 'After you orbit or zoom, this returns to the guided view. It lights orange while the camera is yours.', video: 'img/hints/assemble-camera.mp4', below: true };

export function mountAssemble(stage, ctx) {
  const ac = new AbortController();
  const signal = ac.signal;
  const steps = stage.manifest?.steps || [];          // steps[0] is the exploded overview page, 1.. the numbered steps
  const last = stage.pageCount - 1;                     // the outro
  const pageOf = { overview: 1, first: 2, finished: last - 1 };
  /* THE BUILD'S ONE NAME (the chat's re-test N3, 2026-12-13): the build store's, as the top bar and the build menu show it.
     The generator names a custom build from its shape ("The Steady Stack Machine", generate.js funName), so the opening card
     said another name than the top bar as soon as a unit was added; a kit's overview already carried the kit's name. A stored
     generated name loses the " · Custom · 185" the top bar adds context with */
  const nameOf = () => {
    const n = ctx && ctx.builds ? ctx.builds.name : null;
    const s = n ? buildName(n).replace(/ · Custom · \d+$/, '').trim() : '';
    return s || String(stage.manifest?.title || 'Your build').split(' · ')[0];
  };
  /* "Done" is the end of the instructions on the finished step's own fitted view, not the viewer's outro cinema
     (Astra: finish on a fitted front three-quarter view of the whole assembly; reaching Done means "End of
     instructions"). The outro page is never entered from here. */
  let done = false;

  const root = el('div', { id: 'ws' });
  document.body.appendChild(root);
  const { say, soon } = makeToast(root);
  /* the toast sits above the player card, whatever that card's height (app.css reads --player-h): the size is observed, so a
     re-render, the end page's extra row and a window that rewraps the card's text all keep it current */
  const trackHeight = (card) => new ResizeObserver(() => root.style.setProperty('--player-h', `${card.offsetHeight}px`)).observe(card);
  root.prepend(topbar(stage, { ...ctx, active: 'assemble', say, soon, signal }));
  const tb = toolbar(stage, { measure: true, explode: () => stage.goTo(pageOf.overview), camTitle: 'Back to the step\u2019s camera \u00b7 after you orbit or zoom, this returns to the guided view' });
  root.appendChild(tb.el);
  attachHint(tb.el.querySelector('.cam'), CAM_HINT, tb.el);

  /* NOT READY TO ASSEMBLE (2026-10-21, Joey: with empty slots "the assembly is not legal until i fill in those gaps"). A
     build the stage shows as an in-progress preview - empty slots under (or above) a case, or a tabletop top not level
     yet - has no instructions, so there is nothing to step through: the workspace says why and sends the visitor to
     Build, where the slots show red and Fill all fills them. The player's frame, without the player. */
  const inc = stage.manifest?.incomplete;
  if (inc) {
    const card = el('div.glass.glass-edge.blocked', { id: 'ws-player', role: 'region', 'aria-label': 'Not ready to assemble' }, [
      el('div.row1', {}, [
        el('span.num', { text: '!' }),
        el('div', {}, [
          el('div.title', { text: 'Not ready to assemble' }),
          el('div.text', { text: inc.voids
            ? 'This build has empty slots, so it has no instructions yet. Fill them in Build: they show red there, and Fill all fills them with 1W cases.'
            : 'Part of the top isn’t level yet, so this build has no instructions. Fill the outlined space in Build with any drawers that fit.' }),
        ]),
      ]),
      el('div.row2', {}, [el('button.key.next.on', { text: 'Go to Build', onclick: () => ctx.switchTo('build') })]),
    ]);
    root.appendChild(card);
    trackHeight(card);
    const safe = () => stage.setSafeArea({ left: 8, right: 8, top: innerWidth < 1280 ? 134 : 90, bottom: 22 + card.offsetHeight + 12 });
    addEventListener('resize', safe, { signal });
    tb.sync(); safe();
    return {
      onPage() { tb.sync(); },
      onCamFree() { tb.sync(); },
      unmount() { ac.abort(); stage.setSafeArea(null); root.remove(); },
    };
  }

  /* CHECK-OFFS (stage 3 of the Assemble redesign, 2026-12-11; behind ?checks=1). "Done, next" checks the beat off and moves
     on in one tap, saved on this device per build before any animation plays (localStorage, rules/assembly-plan.js's
     record); coming back to Assemble compares the saved marks with the build as it is now, so an edit flags the built
     steps it touched ("check again", never unchecked silently), cleared by "Still fine" or by doing the step again; a
     first arrival lands on the first unchecked beat. */
  const asm = stage.assembly;
  const buildId = stage.build && stage.build.buildId;
  let prog = null;   // { record, states, removed, flaggedSeen }
  const saveProg = () => { try { localStorage.setItem(progressKey(buildId), JSON.stringify(prog.record)); } catch { /* private mode: progress lives for the visit */ } };
  if (asm && buildId) {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(progressKey(buildId)) || 'null'); } catch { saved = null; }
    const res = reconcile(asm.plan, saved);
    prog = { record: res.record, states: res.beats, removed: res.removed, dismissed: false };
    if (saved) saveProg();   // the comparison's result is the new last-seen build (flags kept until cleared)
  }
  const checksHere = () => {
    if (!prog) return null;
    const cur = stage.cur, step = cur >= pageOf.first && cur <= pageOf.finished ? steps[cur - 1] : null;
    if (!step || step.checklist) return null;
    const bi = stage.beatInfo ? stage.beatInfo() : null;
    const checks = bi && step.beats ? step.beats[bi.k].checks : step.checks;
    return checks && checks.length ? checks : null;
  };
  const stateOf = (checks) => (prog ? checkState(prog.states, checks) : 'none');
  const changeProg = (fn) => { prog.record = fn(prog.record); prog.states = beatStates(asm.plan, prog.record); saveProg(); };
  const flaggedSteps = () => (prog ? steps.map((s, i) => (stateOf(s.checks) === 'flagged' ? i : -1)).filter((i) => i >= 0) : []);

  /* Part colors by default here, and only here: remember the visitor's own palette switch and put it back on leave */
  const hadOwnColors = !!stage.useCustom;
  let mine = false;
  const setColors = (own) => { mine = own; if (stage.useCustom !== own) { stage.useCustom = own; stage.applyPalette(); } renderPlayer(); };

  /* THE FINAL SCENE (Joey, 2026-10-23: "more than just a step in the instructions but like a final scene that you have to
     make obvious to go into; most of the HUD disappears and black borders appear on top and bottom, like scope in
     cinematic movies or games; a button to return back or change camera view, but don't let them rotate the camera").
     Behind `?done=room`: the End page offers "Watch the final scene" in the Next slot; the scene puts the build in the
     Home office (js/scenes/done.js) with the orbit OFF, fades the HUD and draws the bars (html.cinema, css/app.css), and
     keeps one strip in the lower bar, Back and Next view (the next shot, a cut); Esc is Back. Left on Back, Skip, any
     step, or unmount; a remount lands on the End page, not in the scene. "Your build in real life" shows the visitor's
     own colours, so the Part colors switch is set aside while the scene is on and put back on leave. The handle arrives
     once the room has loaded; a leave before that cancels the load. */
  let room = null;   // { leaveFn, handle, mineWas } while the room is on or loading
  let inScene = false;
  /* THE SHOWCASE (Joey 2026-10-26: "in the color tab, we should somehow also work in the final scene but call it something
     else, like that way after selecting your colors and stuff you can also view it in this way"): Colors' Showcase button
     asks for this scene through ctx.memo.showcase ({ from }), and it opens straight in it; its Back (Esc) goes back where it
     came from, and Assemble's own place (the step a visitor left on) is kept as it was, not moved to Done */
  const showcase = ctx.memo && ctx.memo.showcase ? ctx.memo.showcase : null;
  if (showcase) ctx.memo.showcase = null;
  const keptPlace = showcase ? { page: ctx.memo.assemblePage, done: ctx.memo.assembleDone } : null;
  const backWord = showcase && showcase.from === 'colors' ? 'Colors' : null;
  const bars = el('div', { id: 'cinema-bars', 'aria-hidden': 'true' });   // the black bars, in the workspace's own layer so the strip paints over them
  /* the room's wall and desk colours (Joey 2026-10-25): the scene's own control (done.js roomColoursPanel) in a panel over
     the strip, opened by its button once the room is on; Esc closes it before it leaves the scene */
  const pop = el('div.glass', { id: 'ws-scene-colours', role: 'dialog', 'aria-label': 'Wall and desk colors', hidden: true });
  const colBtn = el('button.key', { text: 'Wall & desk', title: 'The room\'s wall and desk colors', 'aria-expanded': 'false', disabled: true, onclick: () => toggleColours() });
  function toggleColours(open) {
    const want = open != null ? !!open : pop.hidden;
    if (want && !(room && room.handle && room.handle.roomColoursPanel)) return;
    pop.hidden = !want;
    colBtn.setAttribute('aria-expanded', String(want));
    if (want) pop.replaceChildren(room.handle.roomColoursPanel()); else pop.replaceChildren();
  }
  const strip = el('div.glass', { id: 'ws-scene', role: 'toolbar', 'aria-label': 'Final scene' }, [
    el('button.key', { text: backWord ? `← Back to ${backWord}` : '← Back', title: backWord ? `Back to ${backWord} · Esc` : 'Back to the instructions · Esc', onclick: () => leaveScene() }),
    colBtn,
    el('button.key.on', { text: 'Next view →', title: 'The next camera view', onclick: () => { if (room && room.handle) room.handle.nextShot(); } }),
  ]);
  /* THE STRIP RESTS (Joey 2026-10-25: "hide the buttons on the bottom of the screen until the user moves their mouse or
     hits a keyboard button"): html.scene-idle fades the strip and the pointer out once nothing has moved for STRIP_IDLE_MS,
     and any pointer, wheel or key brings them back. Not while the colours panel is open, the pointer is over the strip,
     or a key has focus on one of its buttons. Faded by opacity only (css/app.css), so the buttons stay where they are. */
  const STRIP_IDLE_MS = 2500;
  let idle = { timer: 0, ac: null };
  function stripWake() {
    document.documentElement.classList.remove('scene-idle');
    clearTimeout(idle.timer);
    idle.timer = setTimeout(stripRest, STRIP_IDLE_MS);
  }
  function stripRest() {
    if (!inScene) return;
    if (!pop.hidden || strip.matches(':hover') || strip.querySelector(':focus-visible')) { stripWake(); return; }
    document.documentElement.classList.add('scene-idle');
  }
  /* A SHOWCASE THAT STARTED ITSELF ENDS ON ANY INPUT (Joey 2026-11-01): back where the visitor was, at once. The press or key that ended
     it does nothing else, and nor does the rest of it: a tap's click comes where the finger was, on what is there back in Colors, and
     the Z of a Ctrl+Z that ended on its Ctrl would undo a colour there, however long the Ctrl is held. A mouse counts once it has moved
     3 px: a browser sends a move of nothing when the page changes under a still pointer (its own movement is 0, so the first event
     counts by that, and later ones by the distance from it). */
  function endOnInput(signal) {
    let from = null, ended = false;
    const end = () => { if (!ended && inScene) { ended = true; leaveScene(); } };
    const swallow = (e) => { e.preventDefault(); e.stopPropagation(); };
    const quietClick = () => { window.addEventListener('click', swallow, { capture: true }); setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 600); };
    const quietKeys = () => {
      const off = () => { window.removeEventListener('keydown', swallow, { capture: true }); window.removeEventListener('keyup', up, { capture: true }); clearTimeout(limit); };
      const up = (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) off(); };
      const limit = setTimeout(off, 5000);   // a keyup lost to another window
      window.addEventListener('keydown', swallow, { capture: true }); window.addEventListener('keyup', up, { capture: true });
    };
    window.addEventListener('pointermove', (e) => {
      const far = from ? Math.hypot(e.clientX - from[0], e.clientY - from[1]) : Math.hypot(e.movementX || 0, e.movementY || 0);
      if (!from) from = [e.clientX, e.clientY];
      if (far >= 3) end();
    }, { signal, capture: true, passive: true });
    window.addEventListener('wheel', end, { signal, capture: true, passive: true });
    window.addEventListener('keydown', (e) => { swallow(e); end(); quietKeys(); }, { signal, capture: true });
    window.addEventListener('pointerdown', (e) => { swallow(e); end(); quietClick(); }, { signal, capture: true });
  }
  function enterScene() {
    if (DONE_SCENE !== 'room' || inScene) return;
    inScene = true;
    document.documentElement.classList.add('cinema');
    colBtn.disabled = !(room && room.handle);
    root.append(bars, strip, pop);
    if (done && stage.payoff && !showcase) { doneCard = doneCardEl(); if (doneCard) { doneCard = el('div.glass', { id: 'ws-donecard' }, [doneCard]); root.append(doneCard); } }   // ?payoff=1: the done card beside the room (not over a showcase: nobody just built anything)
    idle.ac = new AbortController();
    for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown']) document.addEventListener(type, stripWake, { signal: idle.ac.signal, passive: true });
    if (showcase && showcase.auto) endOnInput(idle.ac.signal);
    stripWake();
    enterRoom();
    safe();
  }
  function leaveScene() {
    if (!inScene) { leaveRoom(); return; }
    inScene = false;
    if (idle.ac) { idle.ac.abort(); idle.ac = null; }
    clearTimeout(idle.timer);
    document.documentElement.classList.remove('cinema', 'scene-idle');
    toggleColours(false);
    bars.remove(); strip.remove(); pop.remove();
    if (doneCard) { doneCard.remove(); doneCard = null; }
    leaveRoom();
    renderPlayer(); safe();
    if (showcase && showcase.from && !leaving) { leaving = true; ctx.switchTo(showcase.from); }   // the showcase's Back: where it came from
  }
  let leaving = false;   // a showcase's switch back is under way (its unmount leaves the scene again)
  function enterRoom() {
    if (DONE_SCENE !== 'room' || room) return;
    const h = { leaveFn: null, handle: null, mineWas: mine };
    room = h;
    setColors(true);
    import('../scenes/done.js').then(({ enterDoneScene }) => {
      if (room !== h) return;
      const r = enterDoneScene(stage, { say, orbit: false });
      h.leaveFn = r.leave;
      // a room that did not load takes the scene mode with it: the HUD must not stay hidden over an empty stage (Sol 01a16c20)
      r.ready.then((handle) => { if (room !== h) return; h.handle = handle; colBtn.disabled = !handle; if (!handle) { room = null; setColors(h.mineWas); if (inScene) leaveScene(); } renderPlayer(); });
    }).catch((e) => { console.warn('[done scene] the module did not load', e); if (room === h) { room = null; setColors(h.mineWas); if (inScene) leaveScene(); say('The room could not load; the build stays on the stage.'); } });
  }
  function leaveRoom() {
    if (!room) return;
    const h = room; room = null;
    if (h.leaveFn) h.leaveFn();
    setColors(h.mineWas);
  }

  /* ---------------- the step list ---------------- */
  /* THE FOOT STAYS IN VIEW (F4 of the full pass's first-visit addendum, 2026-12-12): the rows scroll in a box of their own and
     "Skip to the finished build" and "Continue on your phone" sit under it, never scrolled away. With the whole list one
     scroller, a 185 wall kit's 11 rows at 1456 x 839 cut Skip in half and hid the phone button below the fold. The three parts
     are made once and only their contents are redrawn, so a scrolled list keeps its place across a page turn (a fresh box
     would start at the top every time) and the phone sheet's handle, prepended once, stays first. */
  const list = el('aside.glass', { id: 'ws-steps', 'aria-label': 'Assembly steps' });
  const listHead = el('div.head'), listRows = el('div.rows'), listFoot = el('div.foot');
  list.append(listHead, listRows, listFoot);
  root.appendChild(list);
  const rows = () => {
    const out = [{ page: pageOf.overview, mark: 'i', name: 'Overview', title: 'All the parts, exploded' }];
    for (let i = 1; i < steps.length; i++) {
      const st = stateOf(steps[i].checks);   // with check-offs on: done shows a check, a step to check again a "!"
      out.push({ page: i + 1, mark: st === 'done' ? '\u2713' : st === 'flagged' ? '!' : String(i), name: steps[i].title, title: steps[i].note || '', st });
    }
    out.push({ page: 'done', mark: '■', name: 'Done', title: 'End of instructions' });
    return out;
  };
  /* the step a page is, as the list numbers it: 1..n on the step pages, 0 on the overview. The phone's sheet title counts the
     same way; it numbered PAGES (the overview "Step 1 of 12", every step one too high, 12 for 11 steps: the UX plugins trial,
     2026-11-17) */
  const stepCount = () => steps.length - 1;
  const stepAt = (cur) => (cur >= pageOf.first && cur <= pageOf.finished ? cur - 1 : 0);
  const stepTitle = () => { const n = stepCount(), k = stepAt(stage.cur); return done ? `Done · ${n} steps` : k ? `Step ${k} of ${n}` : `Overview · ${n} steps`; };
  function renderList() {
    const cur = stage.cur;
    const n = stepCount();
    const shown = stepAt(cur);
    listHead.replaceChildren(el('h2', { text: 'Assembly' }), el('span.count', { text: `${shown} / ${n}` }));
    listRows.replaceChildren();
    /* a row before the current one is PLAYED, not built: the mark stays its number, muted. "Mark as built" and
       project progress are the Parts workspace's, kept apart from playback position (Astra). */
    for (const r of rows()) {
      const isCur = r.page === 'done' ? done : (!done && cur === r.page);
      const past = r.page !== 'done' && (done || cur > r.page);
      const st = r.st && r.st !== 'none' && r.st !== 'open' ? '.' + r.st : '';
      listRows.appendChild(el('button.step' + (isCur ? '.cur' : past ? '.past' : '') + st, { 'aria-current': isCur ? 'step' : null, title: r.st === 'done' ? `${r.name} · checked off` : r.st === 'flagged' ? `${r.name} · your build changed here: check it again` : r.title, onclick: () => (r.page === 'done' ? finish() : stage.goTo(r.page)) },
        [el('span.mark', { text: r.mark }), r.name]));
    }
    listFoot.replaceChildren(
      el('button.skip.key', { text: 'Skip to the finished build', onclick: () => { if (done) stage.setFinished?.(false); done = false; leaveScene(); stage.skipToEnd(); } }),
      ...(stage.qr && !phoneShell ? [el('button.skip.key.phone', { text: 'Continue on your phone', title: 'A code your phone opens at this step', onclick: () => openQr() })] : []));   // ?qr=1, on a computer
    /* the phone sheet's title ("Step 3 of 9", "Done · 9 steps") followed every redraw while this replaced the list's own
       children: phone.js's watcher saw that and re-rendered the handle. They stay now, so the sheet is told - Back from Done
       redraws with no layout pass that would refresh it */
    phoneShell?.refresh();
  }
  /* the end of the instructions: the finished step's fitted view, with the player saying so (and, behind the flag, the way into the scene) */
  function finish() {
    done = true;
    stage.setFinished?.(true);   // the finished build plain (?highlight=1)
    if (stage.cur !== pageOf.finished) stage.goTo(pageOf.finished, { animate: false });
    else { renderList(); renderPlayer(); safe(); }
    if (stage.payoff && DONE_SCENE === 'room') enterScene();   // ?payoff=1: the one long animation - into the room, the done card beside it (Back skips it)
  }

  /* ---------------- the opening (stage 6, ?opening=1) ----------------
     The overview page is the finished build; the player's slider pulls it apart into its stages (the stage moves the blocks),
     each block labelled with its number, name and step count - the contents list, and a click goes to that stage's first step.
     The card says what the build is in one line, names the first job on its one button, and says what can be built today. */
  const info = stage.opening ? stage.openingInfo() : null;
  const labels = info ? el('div', { id: 'ws-blocks', 'aria-label': 'The build\u2019s stages' }) : null;
  if (labels) root.appendChild(labels);
  let labelRaf = 0;
  /* the labels sit in two columns beside the build - each on the side of the build its block is on, spread so no two
     overlap - with a leader line to its block (at their middles the blocks' centres all fell on the build's middle) */
  const lines = labels ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : null;
  if (lines) { lines.setAttribute('class', 'leaders'); labels.appendChild(lines); }
  const placeLabels = () => {
    labelRaf = 0;
    if (!labels) return;
    const on = stage.cur === pageOf.overview && !done && !phoneLayout();
    labels.hidden = !on;
    if (!on) return;
    const list = stage.openingLabels(), chips = [...labels.querySelectorAll('.block')];
    if (!list.length) { chips.forEach((c) => { c.hidden = true; }); lines.replaceChildren(); return; }
    const L = Math.min(...list.map((l) => l.box.l)), R = Math.max(...list.map((l) => l.box.r)), mid = (L + R) / 2;
    const safeL = 300 + 16, safeR = innerWidth - 16, safeT = 120, safeB = innerHeight - (player.offsetHeight + 40);
    const sides = { left: [], right: [] };
    for (const l of list) sides[l.x < mid ? 'left' : 'right'].push(l);
    const svg = [];
    for (const [side, ls] of Object.entries(sides)) {
      ls.sort((p, q) => p.y - q.y);
      let y = safeT;
      for (const l of ls) {
        const chip = chips.find((c) => c.dataset.stage === l.stage);
        if (!chip) continue;
        chip.hidden = false;
        const w = chip.offsetWidth, h = chip.offsetHeight;
        const cy = Math.min(safeB - h / 2, Math.max(y + h / 2, l.y));
        y = cy + h / 2 + 8;
        const x = side === 'left' ? Math.max(safeL, L - 24 - w) : Math.min(safeR - w, R + 24);
        chip.style.left = `${Math.round(x)}px`; chip.style.top = `${Math.round(cy - h / 2)}px`;
        const ax = side === 'left' ? Math.max(l.box.l + 10, Math.min(l.x, l.box.l + 40)) : Math.min(l.box.r - 10, Math.max(l.x, l.box.r - 40));
        svg.push(`<line x1="${side === 'left' ? x + w : x}" y1="${cy}" x2="${ax}" y2="${l.y}"/><circle cx="${ax}" cy="${l.y}" r="3"/>`);
      }
    }
    for (const c of chips) if (!list.some((l) => l.stage === c.dataset.stage)) c.hidden = true;
    lines.innerHTML = svg.join('');
  };
  const queueLabels = () => { if (labels && !labelRaf) labelRaf = requestAnimationFrame(placeLabels); };
  const phoneLayout = () => !!phoneShell;
  let phoneShell = null;   // set once the phone chrome exists (below): on a phone the stages are chips in the card instead
  if (labels) {
    info.stages.forEach((st, k) => labels.appendChild(el('button.block', { 'data-stage': st.stage, title: `Go to ${st.name.toLowerCase()}`, onclick: () => stage.goTo(st.firstPage) },
      [el('span.n', { text: String(k + 1) }), el('b', { text: st.name }), el('small', { text: `${st.steps} step${st.steps > 1 ? 's' : ''}` })])));
    stage.controls.addEventListener('change', queueLabels);
    signal.addEventListener('abort', () => { stage.controls.removeEventListener('change', queueLabels); if (labelRaf) cancelAnimationFrame(labelRaf); });
    addEventListener('resize', queueLabels, { signal });
    // the camera's glide to the opening moves the blocks on screen without a controls event on every frame: follow it a moment
    const follow = (n) => { placeLabels(); if (n > 0) requestAnimationFrame(() => follow(n - 1)); };
    stage.followLabels = () => follow(110);
  }
  /* the tools, from the Parts list's hardware rows (the model draws no tabletop-kit screws, so it alone said "no tools") */
  const bomOf = () => { const G = typeof GEN2 !== 'undefined' ? GEN2 : null; const build = ctx.store && typeof ctx.store.serialize === 'function' ? ctx.store.serialize() : stage.build; try { return bomRows(computeBom(build, G) || [], null); } catch { return []; } };   // eslint-disable-line no-undef
  let toolsCache = null;
  const toolsLine = () => {
    if (toolsCache) return toolsCache;
    const t = [];
    for (const r of bomOf().filter((x) => x.hardware)) {
      if (/wood/i.test(r.name)) { if (!t.includes('a drill')) t.push('a drill'); if (!t.includes('a screwdriver')) t.push('a screwdriver'); }
      else if (/socket head|button head/i.test(r.name)) { if (!t.includes('a hex key')) t.push('a hex key'); }
      else if (/screw/i.test(r.name) && !t.includes('a screwdriver')) t.push('a screwdriver');
    }
    toolsCache = !t.length ? 'no tools' : t.length === 1 ? t[0] : `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}`;
    return toolsCache;
  };
  /* what can be built today, from the Parts list's "Track my build" (its own rows, by section: the rows carry no part model) */
  const STAGE_OF_SECTION = (r) => (r.section === 'Table Top Kit' ? (/Cover/i.test(r.name) ? 'top' : 'base')
    : /Wall|Under.?Table|Rail|Bracket/i.test(r.section) ? 'base'
    : r.section === 'Cases & Extenders' || r.section === 'Hardware' ? 'cases'
    : r.section === 'Drawers' ? 'drawers'
    : r.section === 'Faceplates & Handles' ? 'fronts'
    : r.section === 'Shelves & Cabinets' ? (/Shelf (Insert|Lip)/i.test(r.name) ? 'cases' : 'cabinets') : null);
  const readiness = () => {
    const kit = ctx.kitId || stage.manifest?.id || stage.build?.buildId || 'build';
    let rec = null; try { rec = JSON.parse(localStorage.getItem(`gen2-parts-progress:${kit}`) || 'null'); } catch { rec = null; }
    if (!rec || !rec.tracking) return { text: 'Track printed parts to see what you can build today.', link: 'Track them in Parts' };
    const rows = bomOf();
    const key = (r) => `${r.section}|${r.name}${r.variant ? `|${r.variant}` : ''}`;
    const have = (r) => { const q = (rec.rows || {})[key(r)]; return Math.min(r.qty, q ? (q.had || 0) + (q.made || 0) : 0); };
    const total = rows.reduce((n, r) => n + r.qty, 0), got = rows.reduce((n, r) => n + have(r), 0);
    let ready = 0;
    for (const st of info.stages) { const rs = rows.filter((r) => STAGE_OF_SECTION(r) === st.stage); if (rs.every((r) => have(r) >= r.qty)) ready++; else break; }
    const what = ready === info.stages.length ? 'Everything is in hand.' : ready === 0 ? `Print the ${info.stages[0].name.toLowerCase()} first.` : `You can build stage${ready > 1 ? `s 1 to ${ready}` : ' 1'} today.`;
    return { text: `${got} of ${total} parts in hand. ${what}`, link: ready === info.stages.length ? null : 'Print next' };
  };

  /* ---------------- need a hand? (stage 7, ?help=1) ----------------
     The panel above the player: the rest of the step's note and Joey's note for its kind, then a question to MODULITH (Joey 2026-12-11: "Ask MODULITH", not him by name; the support inbox every tool uses) with the
     step, the part and the build link already in it (shown, the link removable). It sends nothing itself - a static site
     cannot: "Send question" opens the mail app, "Copy message" is for webmail. Every opening is counted per kind of step. */
  const help = stage.helped ? el('div.glass', { id: 'ws-help', role: 'dialog', 'aria-label': 'Need a hand?', hidden: true }) : null;
  if (help) root.appendChild(help);
  // closing hands the focus back to the card's link (the panel's own button, or the field, is gone with it)
  const closeHelp = () => { if (help && !help.hidden) { const had = help.contains(document.activeElement); help.hidden = true; help.replaceChildren(); if (had) player.querySelector('.text .help')?.focus(); } };
  function openHelp() {
    if (!help) return;
    const cur = stage.cur, step = steps[cur - 1];
    if (!step) return;
    const k = stage.stepKind ? stage.stepKind(cur - 1) || 'other' : 'other';
    const bi = stage.beatInfo ? stage.beatInfo() : null;
    stage.track?.(`help:open:${k}`);
    const full = (bi && bi.note) || step.note || '';
    const rest = firstSentence(full).rest, note = HELP_NOTES[k];
    const where = `Step ${cur - 1} of ${steps.length - 1}: ${step.title}`, part = bi ? bi.label : null;
    let withBuild = true;
    const q = el('textarea', { rows: '3', placeholder: 'What is going wrong?', 'aria-label': 'Your question' });
    // typing is not the workspace's keys (a backslash there would hide the workspace); Escape still closes, as a dialog's does
    q.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); closeHelp(); } });
    const compose = () => {
      const link = withBuild ? location.href : null;
      const lines = ['--', 'MODULITH Planner · Assemble', where, part ? `Part: ${part}` : null, `Kind of step: ${k}`,
        link ? (link.length <= LINK_MAX ? `Build: ${link}` : 'Build: too big for an email link - I will attach the build file.') : null].filter(Boolean);
      const subject = `[MODULITH Planner] Help · Assemble step ${cur - 1}`, body = `${q.value.trim() || '(your question)'}\n\n${lines.join('\n')}\n`;
      const mailto = `mailto:${HELP_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return { subject, body, mailto, tooLong: mailto.length > MAILTO_MAX };
    };
    const hint = el('div.hint', { hidden: true });
    const chip = (t, x) => el('span.chip', {}, [t, x ? el('button', { 'aria-label': 'Leave the build link out', title: 'Leave the build link out', text: '\u00d7', onclick: () => { withBuild = false; chipBuild.remove(); } }) : null]);
    const chipBuild = chip('Build link', true);
    help.replaceChildren(
      el('div.head', {}, [el('h3', { text: 'Need a hand?' }), el('button.x', { 'aria-label': 'Close', text: '\u00d7', onclick: closeHelp })]),
      el('div.sec', {}, [el('div.lbl', { text: 'More on this step' }),
        el('p', { text: (note && note.more) || rest || 'Nothing more on this step yet. Ask MODULITH below if something is not clear.' }),
        note && (note.right || note.wrong) ? el('div.cards', {}, [
          note.right ? el('div.card.right', {}, [el('b', { text: '\u2713 Right' }), note.right]) : null,
          note.wrong ? el('div.card.wrong', {}, [el('b', { text: '\u2717 The usual mistake' }), note.wrong]) : null]) : null]),
      el('div.sec', {}, [el('div.lbl', { text: 'Still stuck? Ask MODULITH' }), q,
        el('div.sent', {}, [el('span', { text: 'Sent with your question:' }), chip(`Step ${cur - 1}`), part ? chip(part) : null, chipBuild]),
        hint,
        el('div.acts', {}, [
          el('button.key.on', { text: 'Send question', onclick: () => { const m = compose(); stage.track?.(`help:email:${k}`); if (m.tooLong) { hint.hidden = false; hint.textContent = 'That is too long for an email link: use Copy message and paste it into your email.'; location.href = `mailto:${HELP_TO}?subject=${encodeURIComponent(m.subject)}`; } else location.href = m.mailto; } }),
          el('button.key', { text: 'Copy message', onclick: async () => { const m = compose(); stage.track?.(`help:copy:${k}`); try { await navigator.clipboard.writeText(`To: ${HELP_TO}\nSubject: ${m.subject}\n\n${m.body}`); say('Message copied. Paste it into an email to ' + HELP_TO + '.'); } catch { hint.hidden = false; hint.textContent = `Copy did not work here: write to ${HELP_TO}.`; } } }),
        ]),
      ]),
    );
    help.hidden = false;
    q.focus();
  }

  /* ---------------- the done card (stage 8, ?payoff=1) ----------------
     "BUILT", the build's name, its own numbers, then where to post the make: the store the visitor came from, on the starter kit
     page of the build's mount and length (stage.doneInfo). With no known source (or no kit page for the mount yet) the share
     card leads, carrying the hashtag. Save share card draws a 1200x630 picture of the build as it stands, with its numbers. */
  const kgOf = () => { try { const g = filamentUse(bomOf()).grams; return g > 0 ? g / 1000 : null; } catch { return null; } };
  function doneCardEl() {
    const got = stage.doneInfo ? stage.doneInfo() : null;
    if (!got) return null;
    const d = { ...got, name: nameOf() };   // the card, its picture and its file name carry the build's own name (N3)
    const kg = kgOf();
    const stat = (n, l) => el('div.stat', {}, [el('b', { text: String(n) }), el('span', { text: l })]);
    return el('div.donecard', {}, [
      el('div.lbl', { text: 'Built' }),
      el('h3', { text: d.name }),
      el('p', { text: 'Now put something in it.' }),
      el('div.stats', {}, [stat(d.units, d.units === 1 ? 'unit' : 'units'), stat(d.parts, 'parts'), kg != null ? stat(`${kg.toFixed(1)} kg`, 'filament') : null, stat(d.steps, 'steps')]),
      d.post
        ? el('div.post', {}, [el('div.src', { text: d.store.via === 'entry' ? `You came here from ${d.store.label}.` : `You get your files from ${d.store.label}.` }),
            el('a.key.on.postbtn', { href: d.post.url, target: '_blank', rel: 'noopener', text: `Post your make on ${d.store.label}`, onclick: () => stage.track?.(`done:post:${d.store.id}`) }),
            el('div.where', { text: `It goes on the ${d.post.page} page.` })])
        : el('div.post', {}, [el('div.src', { text: `Share a photo of it with ${HASHTAG}.` })]),
      el('div.acts', {}, [
        el('button.key' + (d.post ? '' : '.on'), { text: 'Save share card', onclick: () => saveShareCard(d, kg) }),
        el('button.key', { text: 'Copy build link', onclick: async () => { stage.track?.('done:link'); try { await navigator.clipboard.writeText(location.href); say('Link copied.'); } catch { say('Copy the address bar to share this build.'); } } }),
      ]),
    ]);
  }
  let doneCard = null;   // the card over the room scene, while it is open
  async function saveShareCard(d, kg) {
    stage.track?.('done:card');
    const W = 1200, H = 630, PIC = 690, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), css = getComputedStyle(document.documentElement);
    const fam = (v, f) => css.getPropertyValue(v).trim() || f, display = fam('--font-display', 'sans-serif'), mono = fam('--font-mono', 'monospace');
    try { await document.fonts.ready; } catch { /* fonts or not, the card is drawn */ }
    g.fillStyle = '#141519'; g.fillRect(0, 0, W, H);
    // the build as the stage shows it: the part of the 3D view the card does not cover, cropped to fill the left side
    const src = document.getElementById('stage'), over = doneCard || player;
    if (src && src.width && src.height) {
      const blob = await new Promise((r) => src.toBlob(r, 'image/png'));   // the stage draws a frame for a read (main.js)
      if (blob) {
        const img = await createImageBitmap(blob), cr = src.getBoundingClientRect(), o = over.getBoundingClientRect(), k = img.width / cr.width;
        let sw = img.width, sh = img.height;
        if (o.left - cr.left > cr.width * 0.45) sw = (o.left - cr.left) * k; else if (o.top - cr.top > cr.height * 0.35) sh = (o.top - cr.top) * k;   // beside the card, or above it
        const sc = Math.max(PIC / sw, H / sh), w = sw * sc, h = sh * sc;
        g.save(); g.beginPath(); g.rect(0, 0, PIC, H); g.clip(); g.drawImage(img, 0, 0, sw, sh, (PIC - w) / 2, (H - h) / 2, w, h); g.restore();
      }
    }
    const X = PIC + 44, maxW = W - X - 44;
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#7BE3B0'; g.font = `600 20px ${mono}`; g.fillText('BUILT', X, 104);
    g.fillStyle = '#ffffff'; g.font = `700 50px ${display}`;
    const words = d.name.split(/\s+/), lines = [];
    for (const wd of words) { const t = lines.length ? lines[lines.length - 1] + ' ' + wd : wd; if (lines.length && g.measureText(t).width <= maxW) lines[lines.length - 1] = t; else lines.push(wd); }
    lines.slice(0, 3).forEach((t, i) => g.fillText(t, X, 166 + i * 58));
    let y = 166 + Math.min(3, lines.length) * 58 + 26;
    g.fillStyle = '#c9cad0'; g.font = `500 24px ${display}`;
    for (const t of [`${d.units} ${d.units === 1 ? 'unit' : 'units'} \u00b7 ${d.parts} parts`, [kg != null ? `${kg.toFixed(1)} kg of filament` : null, `${d.steps} steps`].filter(Boolean).join(' \u00b7 ')]) { g.fillText(t, X, y); y += 36; }
    g.fillStyle = '#ffffff'; g.font = `600 24px ${display}`; g.fillText(HASHTAG, X, H - 112);
    g.fillStyle = '#ff6a1a'; g.font = `800 30px ${display}`; g.fillText('MODULITH', X, H - 64);
    g.fillStyle = '#9a9ba3'; g.font = `500 18px ${mono}`; g.fillText('modulith.systems', X, H - 36);
    const out = await new Promise((r) => cv.toBlob(r, 'image/png'));
    if (!out) { say('The share card could not be drawn here.'); return; }
    const a = el('a', { href: URL.createObjectURL(out), download: `${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'build'}-modulith.png` });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    say('Share card saved.');
  }

  /* ---------------- continue on your phone (stage 9, ?qr=1) ---------------- */
  const qrPanel = stage.qr ? el('div.glass', { id: 'ws-qr', role: 'dialog', 'aria-label': 'Continue on your phone', hidden: true }) : null;
  if (qrPanel) root.appendChild(qrPanel);
  let qrAsk = 0;   // the latest opening: a page change (or a later click) while the link is being packed retires an older one (Sol 01a2682a)
  const closeQr = () => { qrAsk++; if (qrPanel && !qrPanel.hidden) { const had = qrPanel.contains(document.activeElement); qrPanel.hidden = true; qrPanel.replaceChildren(); if (had) list.querySelector('.phone')?.focus(); } };
  /* this page and beat, in an address that opens Assemble there; the build packed (the address may still hold its plain
     form while the store's pack runs) */
  async function continueLink() {
    const u = new URL(location.href), bi = stage.beatInfo ? stage.beatInfo() : null;
    u.searchParams.set('ws', 'assemble');
    u.searchParams.set('at', String(stage.cur) + (bi ? '.' + bi.k : ''));
    const m = /(^#|&)build=([^&]*)/.exec(u.hash);
    if (m && m[2] && !isPacked(m[2])) { try { const v = await packJson(unpackValue(m[2])); if (isPacked(v)) u.hash = u.hash.replace(m[0], m[1] + 'build=' + v); } catch { /* the plain link still opens */ } }
    return u.toString();
  }
  async function openQr() {
    if (!qrPanel) return;
    const cur = stage.cur, step = steps[cur - 1], bi = stage.beatInfo ? stage.beatInfo() : null, ask = ++qrAsk;
    const link = await continueLink();
    if (ask !== qrAsk || stage.cur !== cur || (stage.beatInfo?.()?.k ?? null) !== (bi ? bi.k : null)) return;   // the visitor moved on while it packed
    let code = null;
    for (const ecc of QR_LEVELS) { const c = qrEncode(link, { ecc }); if (c) { code = c; break; } }
    stage.track?.(`qr:open:${code ? code.ecc : 'nocode'}`);
    const where = cur === pageOf.overview || !step ? 'the overview' : `step ${cur - 1}${bi ? ` (${bi.unit || 'part'} ${bi.k + 1} of ${bi.n})` : ''}`;
    let pic = null;
    if (code) {
      const B = 4, W = code.size + 2 * B;
      const svg = `<svg class="qr" width="${QR_MAX_PX}" height="${QR_MAX_PX}" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges" role="img" aria-label="QR code for this build at ${where}"><rect width="${W}" height="${W}" fill="#fff"/><path fill="#000" d="${qrPath(code, B)}"/></svg>`;
      pic = el('div.code'); pic.innerHTML = svg;
    }
    const copy = async () => { stage.track?.('qr:copy'); try { await navigator.clipboard.writeText(link); say('Link copied. Open it on your phone.'); } catch { say('Copy did not work here: use Share, or the address bar.'); } };
    const share = typeof navigator.share === 'function' ? async () => { stage.track?.('qr:share'); try { await navigator.share({ title: 'My MODULITH build', url: link }); } catch { /* the visitor closed the sheet */ } } : null;
    const mail = link.length <= MAILTO_LINK_MAX ? `mailto:?subject=${encodeURIComponent('My MODULITH build')}&body=${encodeURIComponent(link)}` : null;
    qrPanel.dataset.link = link;
    qrPanel.replaceChildren(...[   // no code, no picture: replaceChildren would write a null out as text
      el('div.head', {}, [el('h3', { text: 'Continue on your phone' }), el('button.x', { 'aria-label': 'Close', text: '\u00d7', onclick: closeQr })]),
      pic,
      el('p', { text: code ? `Point your phone's camera at the code. It opens this build at ${where}.` : `This build is too big for a code a phone can read. Send yourself the link: it opens at ${where}.` }),
      el('div.acts', {}, [
        el('button.key' + (code ? '' : '.on'), { text: 'Copy link', onclick: copy }),
        share ? el('button.key', { text: 'Share\u2026', onclick: share }) : null,
        mail ? el('a.key', { href: mail, text: 'Email it to me', onclick: () => stage.track?.('qr:mail') }) : null,
      ]),
    ].filter(Boolean));
    qrPanel.hidden = false;
    // a short window: the code gives up size until the panel's top is on screen again (12 px clear), never below QR_MIN_PX
    const pic2 = qrPanel.querySelector('svg.qr'), over = 12 - qrPanel.getBoundingClientRect().top;
    // from the size it is DRAWN at: a narrow window's CSS may already have scaled it below its 360 px (Sol 01a271c8)
    if (pic2 && over > 0) { const px = Math.max(QR_MIN_PX, Math.floor(pic2.getBoundingClientRect().width - over)); pic2.setAttribute('width', String(px)); pic2.setAttribute('height', String(px)); }
    qrPanel.querySelector('.x').focus({ preventScroll: true });
  }

  /* ---------------- the step player ---------------- */
  const player = el('div.glass.glass-edge', { id: 'ws-player', role: 'region', 'aria-label': 'Step player' });
  root.appendChild(player);
  trackHeight(player);
  /* THE CORNER THUMBNAIL (stage 4 of the redesign, behind ?frame=1): with the camera on the action, the whole build drawn
     once in a corner and a dot where this step or beat happens ("a small thumbnail of the whole build in the corner marks
     where the action is"); hidden where there is no one place (the overview, Done) */
  const thumb = stage.framed ? el('div.glass', { id: 'ws-thumb', role: 'img', 'aria-label': 'Where this step is on the whole build', hidden: true }, [el('div.pic', {}, [el('img', { alt: '' }), el('span.dot')])]) : null;
  let thumbApi = null;
  const placeThumb = () => {
    if (!thumb) return;
    const m = thumbApi && !done ? thumbApi.mark() : null;
    thumb.hidden = !m;
    if (m) { const d = thumb.querySelector('.dot'); d.style.left = `${(m[0] * 100).toFixed(1)}%`; d.style.top = `${(m[1] * 100).toFixed(1)}%`; }
  };
  if (thumb) {
    root.appendChild(thumb);
    stage.assemblyThumb().then((t) => { if (!t || signal.aborted) return; thumbApi = t; thumb.querySelector('img').src = t.url; placeThumb(); }).catch(() => {});
  }
  /* the payoff card (stage 8): shown in the player in place of the step when a stage's last step is done; its one button goes on */
  let payoff = null;   // { list: stage.stagesInfo(), k: the stage just done }
  function renderPayoff() {
    const { list, k } = payoff, e = list[k], nx = list[k + 1], mount = stage.manifest?.mount || 'tabletop';
    const pick = (v) => (typeof v === 'string' ? v : v[mount] || v.tabletop);
    const copy = PAYOFF_COPY[e.stage] || { done: `${e.name}: done.`, line: '' };
    const noun = NEXT_NOUN[nx.stage], st = `${nx.steps} step${nx.steps === 1 ? '' : 's'}`;
    const nextLine = noun && nx.units ? `Next: ${nx.units} ${nx.units === 1 ? noun[0] : noun[1]} in ${st}` : `Next: the ${nx.name.toLowerCase()}, ${st}`;
    player.replaceChildren(el('div.payoff', {}, [
      el('div.pips', { 'aria-hidden': 'true' }, list.map((x, i) => el('span' + (i <= k ? '.on' : '')))),
      el('div.lbl', { text: `Stage ${k + 1} of ${list.length} done` }),
      el('h3', { text: pick(copy.done) }),
      copy.line ? el('p', { text: pick(copy.line) }) : null,
      el('div.nextup', { text: nextLine }),
      el('button.key.next.on', { text: `On to the ${nx.name.toLowerCase()} \u2192`, onclick: () => { payoff = null; stage.next(); } }),
    ]));
    player.querySelector('.payoff .key').focus({ preventScroll: true });
  }
  function renderPlayer() {
    if (payoff) { renderPayoff(); return; }
    const cur = stage.cur;
    const isDone = done, onCover = cur === 0;
    const step = cur >= 1 && cur <= pageOf.finished ? steps[cur - 1] : null;
    const num = isDone ? '■' : cur >= pageOf.first && cur <= pageOf.finished ? String(cur - 1) : 'i';
    const title = isDone ? 'End of instructions' : onCover || cur === pageOf.overview ? nameOf() : (step?.title || '');
    const canScene = DONE_SCENE === 'room';
    // a folded step's beat (?fold=1, stage 2 of the redesign): "Case 2 of 4", that case's size and note, and the way to finish the step at once
    const bi = !isDone && !onCover && stage.beatInfo ? stage.beatInfo() : null;
    const more = !!bi && bi.k < bi.n - 1;
    const checks = !isDone ? checksHere() : null, cs = checks ? stateOf(checks) : 'none';
    const flagged = flaggedSteps();
    // "Done, next": check off what this beat (or step) builds, save, then move on - the save comes first, so no animation blocks it
    const doneNext = () => {
      if (checks && cs !== 'done') changeProg((r) => checkOff(asm.plan, r, checks, Date.now()));
      if (cur === pageOf.finished && !more) { finish(); return; }
      // ?payoff=1: the last step of a stage, and the next page starts the next one - the card first, its button goes on
      const list = !more && stage.payoff && stage.stagesInfo ? stage.stagesInfo() : null;
      const k = list ? list.findIndex((x) => x.lastPage === cur) : -1;
      if (k >= 0 && k < list.length - 1 && list.some((x) => x.firstPage === cur + 1)) {
        payoff = { list, k };
        stage.track?.(`payoff:${list[k].stage}`);
        renderPlayer(); safe(); stage.payoffShow(); placeThumb();   // no action to mark: the corner thumbnail goes with it
        return;
      }
      stage.next();
    };
    const status = checks && (cs === 'done' || cs === 'flagged') ? el('span.check.' + cs, {}, cs === 'done'
      ? ['\u2713 Checked off', el('button.markall', { text: 'Undo', title: 'Take this check-off back', onclick: () => { changeProg((r) => takeBack(asm.plan, r, checks)); renderList(); renderPlayer(); } })]
      : ['Check again: your build changed here', el('button.markall', { text: 'Still fine', title: 'It is still right as built: clear the mark', onclick: () => { changeProg((r) => stillFine(asm.plan, r, checks)); renderList(); renderPlayer(); } })]) : null;
    const isOpening = !!info && !isDone && cur === pageOf.overview;
    const helpOn = !!stage.helped && !isDone && !onCover && cur >= pageOf.first && cur <= pageOf.finished;   // ?help=1: one sentence here, the rest in the panel
    const firstJob = isOpening && info.stages.length ? info.stages[0] : null;
    const text = isOpening ? `${info.stages.length} stage${info.stages.length > 1 ? 's' : ''} \u00b7 ${info.parts} parts \u00b7 ${toolsLine()}` : bi && bi.note ? bi.note : isDone ? (canScene ? 'The whole assembly, finished. Watch the final scene, share the link, or go back to any step.' : 'The whole assembly, finished. Share the link, or go back to any step.') : onCover ? 'Press Next to begin the step-by-step, or skip to the finished build.' : (step?.note || '');
    player.replaceChildren(
      el('div.row1', {}, [
        el('span.num', { text: num }),
        el('div', {}, [el('div.title', { text: title }), bi ? el('div.beat', {}, [
          el('span.count', { text: `${bi.unit ? bi.unit[0].toUpperCase() + bi.unit.slice(1) : 'Part'} ${bi.k + 1} of ${bi.n}` }),
          bi.unit === 'case' ? el('span.beat-size', { text: bi.label.replace(/^.*·\s*/, '') }) : null,
          more ? el('button.markall', { text: 'Mark all done', title: `Finish this step: every ${bi.unit || 'part'} in place`, onclick: () => {
            // with check-offs on, every beat of this step not yet done is checked off too ("Mark all done marks the remaining beats of the current step
            // only"), an earlier one skipped out of order included (Sol 01a26709)
            if (prog) { const rest = steps[cur - 1].beats.filter((b) => stateOf(b.checks) !== 'done').flatMap((b) => b.checks || []); changeProg((r) => checkOff(asm.plan, r, rest, Date.now())); renderList(); }
            stage.markAllDone();
          } }) : null,
        ]) : null, status ? el('div.beat', {}, [status]) : null, el('div.text', {}, helpOn ? [firstSentence(text).one, ' ', el('button.markall.help', { text: 'Need a hand?', onclick: () => openHelp() })] : [text]),
        isOpening ? (() => { const rd = readiness(); return el('div.ready', {}, [el('span', { text: rd.text }), rd.link ? el('button.markall', { text: rd.link, onclick: () => ctx.switchTo('parts') }) : null]); })() : null]),
        el('div.colors', { role: 'group', 'aria-label': 'Model colors', title: 'Part colors give every part type its own color, like LEGO instructions' }, [
          el('button.seg' + (!mine ? '.on' : ''), { text: 'Part colors', 'aria-pressed': String(!mine), onclick: () => setColors(false) }),
          el('button.seg' + (mine ? '.on' : ''), { text: 'My colors', 'aria-pressed': String(mine), onclick: () => setColors(true) }),
        ]),
      ]),
      el('div.row2', {}, [
        el('button.key', { text: '← Back', disabled: cur <= 1 && !isDone, onclick: () => { if (isDone) { done = false; stage.setFinished?.(false); leaveScene(); renderList(); renderPlayer(); } else stage.prev(); } }),
        el('div.pips', {}, rows().map((r) => el('span.pip' + ((r.page === 'done' ? isDone : !isDone && cur === r.page) ? '.cur' : (r.page !== 'done' && (isDone || cur > r.page)) ? '.done' : '')))),
        el('button.key.sq', { 'aria-label': stage.paused ? 'Play' : 'Pause', title: stage.paused ? 'Play' : 'Pause', disabled: isDone, onclick: () => { stage.setPaused(!stage.paused); renderPlayer(); } }, [icon(stage.paused ? 'play' : 'pause', { fill: true })]),
        el('button.key' + (stage.slowmo ? '.on' : ''), { text: 'Slow-mo', 'aria-pressed': String(!!stage.slowmo), title: 'Slow motion · watch each step at study speed', onclick: () => { stage.setSlow(!stage.slowmo); renderPlayer(); } }),
        el('button.key.sq', { 'aria-label': 'Replay step', title: 'Replay this step', disabled: isDone || onCover, onclick: () => stage.replay() }, [icon('arrow-counter-clockwise')]),
        // at the end, the Next slot is the way into the final scene (behind the flag); without it, "Finished", as before
        // inside a folded step "Next case →" / "Next drawer →"; the word goes on a phone, where the beat line already says it
        el('button.key.next' + ((!isDone || canScene) ? '.on' : ''), { disabled: isDone && !canScene, onclick: () => (isDone ? enterScene() : firstJob ? stage.goTo(firstJob.firstPage) : doneNext()) },   // a folded last step plays its beats before Done; with check-offs, Next checks off first; the opening's names the first job
          firstJob ? ['Start', el('span.unit', { text: ` with the ${firstJob.name.toLowerCase()}` }), ' \u2192'] : isDone ? [canScene ? 'Watch the final scene' : 'Finished'] : checks && cs !== 'done' ? ['Done', el('span.unit', { text: ', next' }), more ? el('span.unit', { text: ` ${bi.unit || 'part'}` }) : null, ' →']
            : more ? ['Next', el('span.unit', { text: ` ${bi.unit || 'part'}` }), ' →'] : ['Next →']),
      ]),
    );
    placeThumb();
    // the opening's slider: Together - Apart, driven by the visitor (no explode plays by itself)
    if (isOpening) {
      const range = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round((stage.openingT || 0) * 100)), 'aria-label': 'Pull the build apart into its stages' });
      range.addEventListener('input', () => { stage.setOpening(+range.value / 100); queueLabels(); });
      player.insertBefore(el('div.opening', {}, [el('span', { text: 'Together' }), range, el('span', { text: 'Apart' })]), player.querySelector('.row2'));
      // on a phone the stages are a row of chips here (no room for labels beside the build): the contents list, a tap to each
      if (phoneLayout()) player.insertBefore(el('div.stagechips', {}, info.stages.map((st, k) => el('button.key', { onclick: () => stage.goTo(st.firstPage) }, [el('b', { text: `${k + 1}` }), ` ${st.name} \u00b7 ${st.steps}`]))), player.querySelector('.row2'));
    }
    queueLabels();
    // one banner when an edit touched built steps (or took checked parts away), until dismissed for this visit
    if (prog && !prog.dismissed && (flagged.length || prog.removed)) {
      const words = [flagged.length ? `${flagged.length} built step${flagged.length > 1 ? 's need' : ' needs'} another look` : null,
        prog.removed ? `${prog.removed} checked part${prog.removed > 1 ? 's were' : ' was'} removed` : null].filter(Boolean).join('; ');
      player.prepend(el('div.banner', { role: 'status' }, [
        el('span', { text: `Your build changed. ${words}.` }),
        flagged.length > 0 && stage.cur !== flagged[0] + 1 ? el('button.markall', { text: 'Show me', onclick: () => stage.goTo(flagged[0] + 1) }) : null,   // a bare `0 &&` would hand el() a 0 to append (Sol 01a26709)
        el('button.markall', { text: 'Dismiss', 'aria-label': 'Dismiss the message', onclick: () => { prog.dismissed = true; renderPlayer(); } }),
      ]));
    }
    const dc = isDone && stage.payoff ? doneCardEl() : null;
    if (dc) player.appendChild(dc);   // ?payoff=1: the done card in place of the old end line and its Share
    else if (isDone) {
      player.appendChild(el('div.row3', {}, [
        el('span.hint', { text: 'End of instructions.' }),
        el('button.key.on', { text: 'Share', onclick: async () => { try { await navigator.clipboard.writeText(location.href); say('Link copied.'); } catch { say('Copy the address bar to share this build.'); } } }),
      ]));
    }
  }

  /* ---------------- stage ---------------- */
  const phone = isPhone() ? phoneChrome(root, { ...ctx, active: 'assemble', soon }, { panels: [{ el: list, title: stepTitle, open: false }], dock: () => player.offsetHeight }) : null;
  phoneShell = phone;
  const BAR = 0.07;   // the scene's bars, a fraction of the height: the same figure as css/app.css's html.cinema (7vh)
  const safeArea = () => {
    if (inScene) {
      const bar = Math.round(innerHeight * BAR), side = doneCard && innerWidth > 760 ? doneCard.offsetWidth + 40 : 8, under = doneCard && innerWidth <= 760 ? doneCard.offsetHeight + 16 : 0;
      stage.setSafeArea({ left: 8, right: side, top: bar + 8, bottom: Math.max(bar + 8, under) }); return;   // ?payoff=1: the room's build kept clear of the done card
    }   // the shots are fitted between the bars; the strip sits inside the lower one
    if (phone) { phone.refresh(); stage.setSafeArea({ left: phone.left(), right: phone.right(), top: phone.top(), bottom: phone.bottom() }); return; }
    stage.setSafeArea({ left: 280 + 20 + 8, right: 8, top: innerWidth < 1280 ? 134 : 90, bottom: 22 + player.offsetHeight + 12 });
  };
  const safe = () => { safeArea(); if (room && room.handle) room.handle.refit(); };   // the room's camera is fitted to the free region too
  if (phone) phone.onLayout(safe);
  addEventListener('resize', safe, { signal });
  document.addEventListener('keydown', (e) => { if (e.key === '\\') root.hidden = !root.hidden; if (e.key === 'Escape' && help && !help.hidden) { closeHelp(); return; } if (e.key === 'Escape' && qrPanel && !qrPanel.hidden) { closeQr(); return; } if (e.key === 'Escape' && payoff) { payoff = null; renderPlayer(); safe(); return; } if (e.key === 'Escape' && inScene) { if (!pop.hidden) toggleColours(false); else leaveScene(); } }, { signal });
  stage.setAssembleOpen?.(true);   // stage 4's framing on the landing parts happens only in Assemble (main.js asmOpen, T5 2026-12-12)
  stage.setHighlightOn?.(true);   // the highlight draws only while Assemble is open (main.js hlOn); unmount below turns it off
  setColors(!!stage.highlighted || !!stage.opening);   // the opening is the visitor's own build, in their colours   // ?highlight=1: My colors is the hybrid look (built parts faded, the active one highlighted); Part colors stays a tap away
  // the step a visitor left on comes back after a trip to another workspace (ctx.memo); a first arrival lands on the
  // exploded overview, from the cover (a ?ws=assemble address) AND from the finished step the other workspaces park
  // the stage on (Joey, 2026-10-20: Assemble opened "at the end" when reached from Build)
  const back = ctx.memo?.assemblePage;
  /* ?qr=1: a code's link opens at its page and beat (?at=<page>[.<beat>]), once - the address loses it, so a reload goes on
     from wherever the visitor got to */
  const atQ = stage.qr ? new URLSearchParams(location.search).get('at') : null;
  const at = atQ && /^\d+(\.\d+)?$/.test(atQ) ? atQ.split('.').map(Number) : null;
  if (atQ != null) { const u = new URL(location.href); u.searchParams.delete('at'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
  const up = prog && prog.record.done.some((e) => !e[9]) ? nextUp(steps, prog.states) : null;   // with check-offs saved, a first arrival resumes at the first unchecked beat
  if (at && at[0] >= pageOf.overview && at[0] <= pageOf.finished) { stage.goTo(at[0], at[1] != null ? { beat: at[1] } : {}); stage.track?.('qr:arrive'); }   // counted only when it lands (Sol 01a2682a)
  else if (back != null) { done = !!ctx.memo.assembleDone; stage.goTo(back, { animate: false }); }   // a remembered Done comes back as the End page, not the scene
  else if (up) stage.goTo(up.step + 1, up.beat != null ? { beat: up.beat } : {});
  else if (stage.cur !== pageOf.overview) stage.goTo(pageOf.overview);
  renderList(); renderPlayer(); tb.sync(); safe();
  if (showcase) { finish(); enterScene(); }   // straight into the scene

  return {
    onPage(i) { closeHelp(); closeQr(); payoff = null; if (labels && i !== pageOf.overview) labels.hidden = true;   // the opening's labels leave with it at once, not at the camera's next move (a CI race: 'the labels leave with the opening')
      if (i !== pageOf.finished) { if (done) stage.setFinished?.(false); done = false; leaveScene(); } renderList(); renderPlayer(); tb.sync(); safe(); if (stage.followLabels && i === pageOf.overview) stage.followLabels(); },   // a remount's goTo lands on the finished page, so a remembered Done survives it
    onCamFree() { tb.sync(); },   // the camera taken (an orbit) or given back: the toolbar's camera button lights up or not
    onQuality(tier) { if (room && room.handle) room.handle.onQuality(tier); },   // the room re-aims its lights after the tier's rig reset
    unmount() {
      stage.setHighlightOn?.(false);   // the other workspaces show the build plain
      stage.setAssembleOpen?.(false);   // and whole: a step left framed on its parts goes back to the step's own shot
      leaving = true;
      leaveScene();
      ac.abort();
      if (ctx.memo) { ctx.memo.assemblePage = keptPlace ? keptPlace.page : stage.cur; ctx.memo.assembleDone = keptPlace ? keptPlace.done : done; }   // a showcase keeps Assemble's own place
      stage.setPaused(false);
      if (stage.useCustom !== hadOwnColors) { stage.useCustom = hadOwnColors; stage.applyPalette(); }
      stage.setSafeArea(null);
      if (phone) phone.destroy(); root.remove();
    },
  };
}
