/* The centre toolbar every workspace shares (the brief §2): Reset view and the quality pill everywhere; the rest only
   where it does something (Joey 2026-10-27: a 3D chip with a greyed 2D, an Explode that only toasted "comes with
   Assemble (phase 1)", and a Measure that showed nothing in Colors read as broken). `opts.view` ({ get(), set(v) })
   adds the 3D/2D switch (Build); `opts.measure` adds Measure, the W/H/L callouts (Build, where sizes are chosen;
   Assemble, whose finished step turns them on itself - Colors' room holds them back, Labels and Parts switch them off
   on arrival); `opts.explode` adds Explode, what it does in this workspace (Assemble: the exploded overview);
   `opts.history` ({ undo(), redo(), canUndo, canRedo }) adds Undo/Redo; `opts.eraser` ({ get(), set(on) }) adds
   the remove mode. Returns the element plus `sync()`, which re-reads the stage's measure and quality state and the
   live toggles (call it after any change). */
import { el } from './dom.js';
import { icon } from './icons.js';

/* the tiers' visible names, one short scale (Joey 2026-12-11: under the gauge "Very High" filled the button, and Balanced
   and Fast did not read as steps of one ladder); the keys and the stored values stay veryhigh/high/balanced/fast */
const Q_NAME = { veryhigh: 'X-High', high: 'High', balanced: 'Medium', fast: 'Low' };

export function toolbar(stage, { measure = false, explode = null, view = null, history = null, eraser = null, camTitle = null, reset = null, backdrop = null, flex = null }) {
  const tools = el('div', { id: 'ws-tools', role: 'toolbar', 'aria-label': 'View' });
  /* Measure = the W/H/L callouts (the inventory's "Measure | W/H/L in mm + in"). The stage turns them on by itself
     on the finished page; the button reflects the stage's state and toggles it. */
  const measureBtn = measure ? el('button.chip.icon-btn.measure', { title: 'Measure · W/H/L', 'aria-label': 'Measure', 'aria-pressed': 'false', onclick: () => { stage.setDims(!stage.dimsOn); sync(); } }, [icon('ruler')]) : null;
  /* THE LOAD CHECK (Joey 2026-12-07: "should this be hidden by default and maybe should be a toggled on/off button next to like
     the ruler button ... it highlights maybe with an explanation icon in it's corner in yellow or red, and clicking it would
     show this highlighted potential issue"). `opts.flex` ({ get(), set(on), level() -> null | 'slight' | 'likely' | 'severe',
     count() }): a toggle beside Measure; off by default. When a case may flex, a corner badge in that level's colour says so
     whether the marks are shown or not; turning it on shows the marks on both views (js/rules/flex.js). */
  const flexBadge = flex ? el('span.flex-badge', { 'aria-hidden': 'true', text: '!' }) : null;
  const flexBtn = flex ? el('button.chip.icon-btn.flex', { 'aria-label': 'Load check', 'aria-pressed': 'false', onclick: () => { flex.set(!flex.get()); sync(); } }, [icon('barbell'), flexBadge]) : null;
  /* the tier's name in a span of its own, the word before it a phone's bar has no room for (app.css) */
  const qualityName = el('span');
  const qualityBtn = el('button.chip.quality', { title: 'View quality: how the 3D view looks, not the print · click to cycle' }, [icon('gauge', { size: 16 }), el('span', {}, [el('span.word', { text: 'Quality · ' }), qualityName])]);
  const qualityLabel = () => { const name = Q_NAME[stage.quality] || stage.quality; qualityName.textContent = name; qualityBtn.setAttribute('aria-label', `View quality: ${name}`); };   // the view's, not the print's (the top bar review, 2026-12-11)
  tools.addEventListener('quality', qualityLabel);   // the stage stepped the tier itself (app.js onQuality)
  /* a visitor's pick is kept across reloads and stops the auto-downgrade (setQuality with user: true, as the viewer's own pill
     does); applyQuality alone drew the tier for this page only, and a reload re-probed it (the GPU pass, 2026-10-23) */
  qualityBtn.addEventListener('click', () => { const keys = Object.keys(stage.QUALITY); const next = keys[(keys.indexOf(stage.quality) + 1) % keys.length]; if (stage.setQuality) stage.setQuality(next, { user: true }); else stage.applyQuality(next); sync(); });
  const b3 = view ? el('button', { text: '3D', 'aria-pressed': 'true', onclick: () => { view.set('3d'); sync(); } }) : null;
  const b2 = view ? el('button', { text: '2D', 'aria-pressed': 'false', title: 'The 2D board · the same build as a grid', onclick: () => { view.set('2d'); sync(); } }) : null;
  const undoBtn = history ? el('button.chip.icon-btn', { title: 'Undo · Ctrl+Z', 'aria-label': 'Undo', onclick: () => { history.undo(); sync(); } }, [icon('arrow-counter-clockwise')]) : null;
  const redoBtn = history ? el('button.chip.icon-btn', { title: 'Redo · Ctrl+Y', 'aria-label': 'Redo', onclick: () => { history.redo(); sync(); } }, [icon('arrow-clockwise')]) : null;
  const eraseBtn = eraser ? el('button.chip.icon-btn.erase', { title: 'Remove units · click a unit to remove it · Esc ends', 'aria-label': 'Remove units', 'aria-pressed': 'false', onclick: () => { eraser.set(!eraser.get()); sync(); } }, [icon('trash')]) : null;
  // the camera button: "Reset view" everywhere; the Assemble workspace names it for the guided camera (camTitle) and it
  // lights up while the visitor has the camera (an orbit or zoom during a step), as the viewer's own Resume cam did.
  // `opts.reset` replaces what it does (Colors with the room on: back to the room's shot, not the stage's preset)
  /* `opts.backdrop` ({ get(), set(v) }, 'room' | 'neutral'): what the build stands in, beside 3D/2D since it is a view
     setting too (Colors; Joey 2026-10-26: the switch "moves to the toolbar as Room | Neutral", off the panel, where its
     two buttons read as the panel's own tabs) */
  const bRoom = backdrop ? el('button', { text: 'Room', 'aria-pressed': 'false', title: 'Your build on a desk in a room, in daylight', onclick: () => { backdrop.set('room'); sync(); } }) : null;
  const bNeutral = backdrop ? el('button', { text: 'Neutral', 'aria-pressed': 'false', title: 'A plain, color-accurate stage, for judging the filaments themselves', onclick: () => { backdrop.set('neutral'); sync(); } }) : null;
  const camBtn = el('button.chip.icon-btn.cam', { title: camTitle || 'Reset view', 'aria-label': camTitle ? 'Back to the step\u2019s camera' : 'Reset view', onclick: () => (reset ? reset() : stage.resetView()) }, [icon('cube-focus')]);
  /* THE PHONE ROW (the layout handoff's item 4, Joey 2026-12-10). At 360 px Build's row was 407 px of buttons in 340 px of
     room and scrolled sideways, Remove units cut in half and Quality off the screen. On a phone (html.ws-phone) the row
     never scrolls: 3D | 2D is one button that names the view it shows, and the tools that do not fit go into a "..."
     menu at the row's end, lowest PRIORITY first. Joey's order: 3D/2D, Reset view, Undo, Remove units and Quality stay,
     Measure and Redo go first; Remove stays because his users could not find how to remove a placed unit; when the Load
     check shows, Quality yields to it. The row keeps its order; PRIORITY only decides what leaves. The desktop row is
     unchanged: no "..." and the two-button switch. */
  const viewWord = el('span');
  const viewToggle = view ? el('button.chip.view-toggle', { onclick: () => { view.set(view.get() === '2d' ? '3d' : '2d'); sync(); } }, [viewWord, icon('arrows-left-right', { size: 16 })]) : null;
  const explodeBtn = explode ? el('button.chip.icon-btn.explode', { title: 'Exploded overview', 'aria-label': 'Explode', onclick: explode }, [icon('arrows-out')]) : null;
  const moreBtn = el('button.chip.icon-btn.more', { title: 'More tools', 'aria-label': 'More tools', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, [icon('dots-three')]);
  const moreMenu = el('div.tools-menu.glass', { role: 'menu', 'aria-label': 'More tools', hidden: true });
  const moreWrap = el('div.tools-more', { hidden: true }, [moreBtn, moreMenu]);
  /* what each tool is in the menu: its icon, its words, a toggle's state, Quality's tier; `skip` leaves out a tool that
     does nothing right now (Measure in the 2D view, where the row hides it too) */
  const html = document.documentElement;
  const slots = [
    viewToggle && { el: viewToggle, prio: 0 },
    backdrop && { el: null, prio: 0 },   // filled in below: the Room | Neutral group stays on the row
    flexBtn && { el: flexBtn, prio: 1, ic: 'barbell', say: () => 'Load check', on: () => !!flex.get() },
    eraseBtn && { el: eraseBtn, prio: 2, ic: 'trash', say: () => 'Remove units', on: () => !!eraser.get() },
    undoBtn && { el: undoBtn, prio: 3, ic: 'arrow-counter-clockwise', say: () => 'Undo' },
    { el: camBtn, prio: 4, ic: 'cube-focus', say: () => camTitle || 'Reset view' },
    { el: qualityBtn, prio: 5, ic: 'gauge', say: () => 'Quality', value: () => Q_NAME[stage.quality] || stage.quality, stay: true },
    explodeBtn && { el: explodeBtn, prio: 6, ic: 'arrows-out', say: () => 'Explode' },
    measureBtn && { el: measureBtn, prio: 6, ic: 'ruler', say: () => 'Measure', on: () => !!stage.dimsOn, skip: () => html.classList.contains('ws-2d') },
    redoBtn && { el: redoBtn, prio: 7, ic: 'arrow-clockwise', say: () => 'Redo' },
  ].filter(Boolean);
  const backdropGroup = backdrop ? el('div.chip.view.backdrop', { role: 'group', 'aria-label': 'Backdrop' }, [bRoom, bNeutral]) : null;
  if (backdropGroup) slots.find((s) => s.el === null).el = backdropGroup;
  tools.append(...[
    view ? el('div.chip.view', { role: 'group', 'aria-label': 'View' }, [b3, b2]) : null,
    viewToggle,
    backdropGroup,
    measureBtn,
    flexBtn,
    explodeBtn,
    camBtn,
    undoBtn, redoBtn, eraseBtn,
    qualityBtn,
    moreWrap,
  ].filter(Boolean));   // append(null) would write the text "null" into the bar (seen in Parts)
  const isOpen = () => !moreMenu.hidden;
  function renderMenu() {
    const out = slots.filter((s) => s.el.classList.contains('ovf') && s.say && !(s.skip && s.skip()));
    moreMenu.replaceChildren(...out.map((s, i) => {
      const toggle = !!s.on, on = toggle && s.on();
      // Quality keeps the menu open, so a tap after a tap steps through the tiers as the row's own button does
      const row = el('button.item', { role: toggle ? 'menuitemcheckbox' : 'menuitem', ...(toggle ? { 'aria-checked': String(on) } : {}), onclick: () => { s.el.click(); if (s.stay) { renderMenu(); moreMenu.children[i]?.focus(); } else setMore(false, true); } },
        [icon(s.ic, { size: 18 }), el('span', { text: s.say() }), s.value ? el('span.val', { text: s.value() }) : toggle ? el('span.val', { text: on ? 'On' : 'Off' }) : null].filter(Boolean));
      row.disabled = !!s.el.disabled;
      return row;
    }));
  }
  const outside = (e) => { if (!moreWrap.contains(e.target)) setMore(false); };
  function setMore(open, refocus = false) {
    moreMenu.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open)); moreBtn.classList.toggle('on', open);
    if (open) { renderMenu(); document.addEventListener('pointerdown', outside, true); }
    else { document.removeEventListener('pointerdown', outside, true); if (refocus) moreBtn.focus(); }
  }
  moreBtn.addEventListener('click', (e) => { setMore(!isOpen()); if (isOpen() && e.detail === 0) moreMenu.querySelector('.item:not([disabled])')?.focus(); });   // detail 0: a key, not a tap
  moreWrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { e.preventDefault(); e.stopPropagation(); setMore(false, true); return; }
    if (!isOpen() || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const all = [...moreMenu.querySelectorAll('.item:not([disabled])')]; if (!all.length) return;
    e.preventDefault();
    const i = all.indexOf(document.activeElement), n = all.length;
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' ? (i + 1) % n : i < 0 ? n - 1 : (i - 1 + n) % n;   // from the "..." button: Down the first, Up the last
    all[j].focus();
  });
  /* fit the row: everything back, then (a phone only) out goes the lowest PRIORITY until the row's content fits its box.
     A tool the stylesheet hides here (the Load check on a phone today: the dock's pill carries it) has no box and is not
     counted; if it ever shows, it outranks Quality */
  function fit() {
    for (const s of slots) s.el.classList.remove('ovf');
    moreWrap.hidden = true;
    if (!tools.isConnected || !html.classList.contains('ws-phone')) { if (isOpen()) setMore(false); return; }
    if (tools.scrollWidth <= tools.clientWidth + 0.5) { if (isOpen()) setMore(false); return; }
    moreWrap.hidden = false;
    // a tool that does nothing now (Measure in 2D, held invisible) stays put: moved, it would only leave an empty menu (Terra 01a262b6)
    const order = slots.filter((s) => s.say && !(s.skip && s.skip()) && s.el.getClientRects().length).sort((a, b) => b.prio - a.prio);
    for (const s of order) { if (tools.scrollWidth <= tools.clientWidth + 0.5) break; s.el.classList.add('ovf'); }
    if (isOpen()) renderMenu();
  }
  if (typeof ResizeObserver === 'function') {
    let seen = false;   // the row is built before it is placed: stop watching only once a placed row has left (a remount)
    const ro = new ResizeObserver(() => { if (tools.isConnected) seen = true; else if (seen) { ro.disconnect(); setMore(false); return; } fit(); });
    ro.observe(tools); ro.observe(html);
  }
  function sync() {
    const on = !!stage.dimsOn;
    if (measureBtn) { measureBtn.classList.toggle('on', on); measureBtn.setAttribute('aria-pressed', String(on)); }
    document.documentElement.classList.toggle('ws-measure', on);
    qualityLabel();
    if (flex) {
      const fon = !!flex.get(), lv = flex.level(), k = flex.count();
      const FLEX_SAY = { slight: 'may flex slightly', likely: 'is likely to bow', severe: 'will bow' }, many = { slight: 'may flex slightly', likely: 'are likely to bow', severe: 'will bow' };
      flexBtn.classList.toggle('on', fon); flexBtn.setAttribute('aria-pressed', String(fon));
      flexBtn.replaceChildren(icon('barbell', { fill: fon }), flexBadge);
      flexBadge.hidden = !lv; flexBadge.className = 'flex-badge' + (lv ? ' ' + lv : '');
      const what = lv ? `${k} ${k === 1 ? 'case' : 'cases'} ${k === 1 ? FLEX_SAY[lv] : many[lv]} under heavy load` : 'nothing in this layout should flex';
      flexBtn.title = `Load check · ${what} · ${fon ? 'click to hide' : 'click to show where'}`;
      flexBtn.setAttribute('aria-label', `Load check: ${what}`);
    }
    if (view) { const v = view.get(); b3.classList.toggle('on', v !== '2d'); b2.classList.toggle('on', v === '2d'); b3.setAttribute('aria-pressed', String(v !== '2d')); b2.setAttribute('aria-pressed', String(v === '2d')); if (view.can2d) { const ok = view.can2d(); b2.disabled = !ok; b2.title = ok ? 'The 2D plan' : (view.why2d || 'No room for the plan on this screen'); } }   // can2d: a view that cannot show 2D here (the parts editor on a short phone screen, 2026-11-07)
    if (viewToggle) {   // the phone's one button: it names the view it shows and says what a tap does; it cannot leave 3D where 2D has no room
      const is2d = view.get() === '2d';
      viewWord.textContent = is2d ? '2D' : '3D';
      viewToggle.setAttribute('aria-label', is2d ? 'Showing 2D. Switch to 3D' : 'Showing 3D. Switch to 2D');
      viewToggle.disabled = !is2d && view.can2d ? !view.can2d() : false;
      viewToggle.title = viewToggle.disabled ? (view.why2d || 'No room for the plan on this screen') : is2d ? 'Back to the 3D view' : 'The 2D plan';
    }
    if (history) { undoBtn.disabled = !history.canUndo; redoBtn.disabled = !history.canRedo; }
    if (eraser) { const on2 = !!eraser.get(); eraseBtn.classList.toggle('on', on2); eraseBtn.setAttribute('aria-pressed', String(on2)); }
    if (camTitle) camBtn.classList.toggle('on', !!stage.camFree);
    if (backdrop) { const r = backdrop.get() === 'room'; bRoom.classList.toggle('on', r); bNeutral.classList.toggle('on', !r); bRoom.setAttribute('aria-pressed', String(r)); bNeutral.setAttribute('aria-pressed', String(!r)); }
    fit();   // last, once every button's state is set: a state change can change the row, and an open menu re-reads them all (Terra 01a262b6)
  }
  sync();
  centreUnderTabs(tools);
  return { el: tools, sync };
}

/* THE ROW CENTRED UNDER THE TABS (Joey 2026-10-27: "can we center the icons at the top of the screen better, it looks offset
   after we removed a few"). The CSS gives the row the space the side panels leave (left / right per workspace) and centres
   it there, while the tabs centre in the top bar between its own neighbours: at 1600 px the row sat 72 px right of the tabs
   in Build and 232 px in Assemble. Here the row's buttons move to sit centred under the tabs, as far as that space allows -
   never over a panel. Not on a phone, whose bar lays the row out its own way (app.css). Measured again whenever the row,
   the tabs or the window change size; it stops with the row (a remount builds a new one). */
function centreUnderTabs(tools) {
  if (typeof ResizeObserver !== 'function') return;
  const place = () => {
    if (!tools.isConnected) { ro.disconnect(); return; }
    tools.style.translate = '';
    const tabs = document.getElementById('ws-tabs');
    if (!tabs || matchMedia('(max-width: 1023px)').matches) return;
    const kids = [...tools.children].filter((k) => k.getClientRects().length);
    if (!kids.length) return;
    const box = tools.getBoundingClientRect(), t = tabs.getBoundingClientRect();
    const left = Math.min(...kids.map((k) => k.getBoundingClientRect().left)), right = Math.max(...kids.map((k) => k.getBoundingClientRect().right));
    const dx = Math.max(box.left - left, Math.min(box.right - right, (t.left + t.right) / 2 - (left + right) / 2));
    if (Math.abs(dx) >= 1) tools.style.translate = `${Math.round(dx)}px 0`;
  };
  const ro = new ResizeObserver(() => place());
  ro.observe(tools); ro.observe(document.documentElement);
  requestAnimationFrame(() => { const tabs = document.getElementById('ws-tabs'); if (tabs && tools.isConnected) ro.observe(tabs); place(); });
}
