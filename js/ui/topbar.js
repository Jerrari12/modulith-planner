/* The top bar every workspace shares (the brief §2): the real MODULITH wordmark, the build switcher, the five
   unnumbered workspace tabs, the mount·length and printer chips, the Day/Night toggle, Feedback & support, Share. The
   active tab is the mounted workspace; a tab whose workspace exists switches in place through ctx.switchTo, the others
   say which phase brings them. */
import { el } from './dom.js';
import { icon } from './icons.js';
import { buildName } from './names.js';   // shown without GEN2; the stored name is untouched
import { packedLink, codeFor, codeSvg, fitCode, MAILTO_LINK_MAX } from './send-panel.js';   // Send this build to myself (F4, 2026-12-13); stamped in pages.yml

const MOUNT_NAME = { 'under-table': 'Under-Table', tabletop: 'Tabletop', wall: 'Wall Mount' };
const MOUNT_ICON = { 'under-table': 'desk', tabletop: 'table', wall: 'wall' };
export const TABS = [['build', 'Build', 'cube'], ['colors', 'Colors', 'palette'], ['labels', 'Labels', 'tag'], ['parts', 'Parts', 'list-checks'], ['assemble', 'Assemble', 'wrench']];
const printerName = (s) => { const id = s?.printer || 'any'; if (id === 'any') return 'Any printer'; if (id === 'custom') return s.customBed?.x ? `Custom ${s.customBed.x}×${s.customBed.y}` : 'Custom bed'; const p = ((typeof GEN2 !== 'undefined' ? GEN2 : null)?.printers || []).find((q) => q.id === id); return p ? p.label.split(' / ')[0] : 'Printer'; };
const lengthColor = (len) => ((typeof GEN2 !== 'undefined' ? GEN2 : null)?.lengths || []).find((l) => l.id === len)?.color || 'currentColor';
const PHASE = { colors: 'phase 4', labels: 'phase 5', parts: 'phase 2', assemble: 'phase 1', build: 'phase 0' };   // what a missing workspace says it waits for
const FEEDBACK = 'Feedback & support';
const STAMP = new URL(import.meta.url).searchParams.get('v');   // the deploy's ?v=<sha> (pages.yml), named in a feedback email; none in local dev

/* ctx: { active, setMode, switchTo(ws), has(ws), say, soon, signal } */
export function topbar(stage, ctx) {
  const build = stage.build;
  const length = Number(build?.length || stage.manifest?.collection || 185);
  const name = ctx.kitTitle || stage.manifest?.title || 'Workbench build';
  const top = el('header', { id: 'ws-top' });
  top.append(
    el('a', { id: 'ws-logo', href: 'https://modulith.systems', title: 'MODULITH' }, [el('img', { src: 'img/modulith-logo.svg', alt: 'MODULITH' })]),
    switcher(),
    el('div.spacer'),
    tabs(),
    el('div.spacer'),
    /* the length wears its own colour (the setup sheet's stripes, GEN2.lengths[].color): a bar in it divides the mount from
       the length in place of the "·" (Joey 2026-10-27, "240 teal ... using the color as a vertical division"); the
       accessible name keeps the words, "Tabletop · 240" */
    /* ONE CHIP, TWO BUTTONS (the layout handoff's item 3, Joey 2026-12-10): the mount opens the setup sheet on Mount, the length
       on Length, with the length's colored bar between them. On 2026-12-08 it was one target that opened on Length ("two
       small targets in one chip are easy to mis-hit and nothing shows they differ", Terra 01a258e1); Joey chose the split, and
       each half is its own hover and its own name ("Mount: Tabletop", "Length: 240 mm"). At 1280-1365 the mount is its icon
       (its word stays in the name); the length says its unit and a caret marks it as something that opens (2026-12-07) */
    (() => { const mount = MOUNT_NAME[build?.mount] || 'Tabletop';
      const go = (step) => (ctx.openSetup ? () => ctx.openSetup(step) : ctx.soon('The setup sheet', 'the next phase-0 step'));
      return el('div.chip.chip-btn.mount', { role: 'group', 'aria-label': `${mount} · ${length} mm`, style: `--len:${lengthColor(length)}` }, [
        el('button.part.mnt', { title: 'Change mount', 'aria-label': `Mount: ${mount}`, 'aria-haspopup': 'dialog', onclick: go('mount') }, [icon(MOUNT_ICON[build?.mount] || 'table'), el('span.lbl', { text: mount })]),
        el('span.lenbar', { 'aria-hidden': 'true' }),
        el('button.part.len', { title: 'Change length', 'aria-label': `Length: ${length} mm`, 'aria-haspopup': 'dialog', onclick: go('length') }, [el('span.mono', { text: String(length) }), el('span.mm', { text: 'mm' }), icon('caret-down', { size: 16 })]),
      ]); })(),
    el('button.chip.chip-btn.printer', { title: 'Printer · optional; grays out sizes that will not fit its bed and sets how long rail sections are', onclick: ctx.openSetup ? () => ctx.openSetup('printer') : ctx.soon('The printer picker', 'the setup sheet') }, [icon('printer-3d'), el('span', { text: printerName(ctx.store?.state) }), el('span.cap', { text: 'Printer', 'aria-hidden': 'true' })]),
    themeToggle(),
    // a word under each icon (the top bar review, Joey 2026-12-11: tooltips alone say nothing on a touch screen): span.cap,
    // shown under the icon where the bar has no room for the word beside it (css/app.css)
    el('button.chip.icon-btn.feedback', { title: FEEDBACK, 'aria-label': FEEDBACK, 'aria-haspopup': 'dialog', onclick: (e) => feedback(e.currentTarget) }, [icon('chat-circle-dots'), el('span.cap', { text: 'Feedback', 'aria-hidden': 'true' })]),
    el('button.chip.chip-btn.share', { onclick: share, title: 'Share a link to this build' }, [icon('share-network'), el('span', { text: 'Share' }), el('span.cap', { text: 'Share', 'aria-hidden': 'true' })]),
  );
  return top;

  function switcher() {
    const wrap = el('div', { id: 'ws-switch' });
    const B = ctx.builds;
    let open = false, renaming = false, confirmId = null, showAll = false;
    const nameEl = el('span', { text: buildName(B ? B.name : name) });
    const btn = el('button.chip.chip-btn.strong', { 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, [icon('folder-simple'), nameEl, icon('caret-down', { size: 16 })]);
    const menu = el('div.menu.glass', { role: 'menu', hidden: true });
    const fileIn = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    fileIn.addEventListener('change', async () => { const f = fileIn.files && fileIn.files[0]; fileIn.value = ''; if (!f || !B) return; const problem = await B.loadFile(f); if (problem === 'cap') { await render(); } else if (problem) ctx.say(problem); });
    /* when a recent build last changed: the time for today ("5:42 PM"), a short date before that ("Dec 9"). "3 h ago" gave
       four copies of one build the same words, and their names were cut to the same ellipsis (the layout handoff, 2026-12-10) */
    const when = (ts) => { const d = new Date(ts); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
    const RECENT_MAX = 5;   // the rest behind "All builds…": with 17 the actions were 666 px of scrolling away
    // counted when the menu opens: the bar outlives the edits ("185 · 3 units" with 4 in the Dock, the phone check, 2026-10-17)
    const units = () => { const k = (ctx.store?.state?.placed ?? build?.placed ?? []).length; return `${k} ${k === 1 ? 'unit' : 'units'}`; };
    const item = (text, onclick, title = null) => el('button.item', { role: 'menuitem', title, onclick }, [el('span', { text })]);
    async function render() {
      const had = menu.contains(document.activeElement);   // a keyboard user inside the menu keeps a place after a rebuild
      const list = B ? await B.list() : [];
      const cur = B ? B.entry : null;
      const cap = B ? B.capPending : null;
      const others = list.filter((e) => !cur || e.id !== cur.id);
      const shown = showAll ? others : others.slice(0, RECENT_MAX);
      /* THE ORDER (the layout handoff's item 1, Joey 2026-12-10): the current build, its actions, the file actions, then the
         recent builds (five, then "All builds…"), then Feedback & support. The recents came first and pushed every action
         out of sight; they are the one part that scrolls when the screen is short, so the actions and Feedback stay put */
      const recentRow = (e) => confirmId === e.id
        ? el('div.item.confirm', {}, [el('span', { text: `Delete “${e.name}”?` }), el('button.key.sm', { text: 'Delete', onclick: async () => { confirmId = null; await B.remove(e.id); ctx.say('Build deleted.'); render(); } }), el('button.key.sm', { text: 'Keep', onclick: () => { confirmId = null; render(); } })])
        : el('div.item.recent', {}, [
          el('button.open', { role: 'menuitem', title: 'Open this build', onclick: () => B.open(e.id) }, [
            el('span.txt', {}, [el('span', { text: buildName(e.name) }), el('span.meta', { text: `${e.length} · ${e.units} ${e.units === 1 ? 'unit' : 'units'}` })]),
            el('span.when', { text: when(e.savedAt) })]),
          el('button.x', { title: 'Delete build', 'aria-label': `Delete ${e.name}`, onclick: () => { confirmId = e.id; render(); } }, [icon('x', { size: 14 })]),
        ]);
      menu.replaceChildren(...[
        el('div.label', { text: 'Current build' }),
        renaming ? (() => { const inp = el('input.rename', { type: 'text', maxlength: '60', value: B.name, 'aria-label': 'Build name', autocomplete: 'off' });
          const done = async () => { const v = inp.value; renaming = false; if (await B.rename(v)) { nameEl.textContent = buildName(B.name); ctx.say('Renamed.'); } await render(); };
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(); } if (e.key === 'Escape') { e.stopPropagation(); renaming = false; render(); } });
          const row = el('div.renamerow', {}, [inp, el('button.key.sm', { text: 'Save', onclick: done })]); setTimeout(() => { inp.focus(); inp.select(); }, 0); return row; })()
          : el('button.item.current', { role: 'menuitem', title: 'Rename', onclick: () => { renaming = true; render(); } }, [el('span', { text: buildName(B ? B.name : name) }),
            // F4: "saved" said, from the first save on (a kit link nobody changed is not saved yet), on the build's own second
            // line - a row of its own pushed Feedback & support out of a 1280 x 655 menu, which fits to the pixel
            el('span.sub', {}, [el('span.meta', { text: `${length} · ${units()}` }),
              cur ? el('span.saved', { text: 'Saved in this browser', title: `Saved in this browser at ${when(cur.savedAt)}. Every change is saved here; to have it anywhere else, send it to yourself or save the build file.` }) : null].filter(Boolean))]),
        el('div.divider'),
        item('New build', () => { set(false); B && B.newBuild(); }, 'A fresh copy of this kit; this build stays in Recent builds (the setup sheet for mount, length and printer comes later)'),
        item('Rename', () => { renaming = true; render(); }),
        item('Duplicate build', async () => { set(false); if (B && !(await B.duplicate())) { set(true); render(); } }, 'A copy of this build, with its colors, as a new Recent build'),
        // in Share link's place (F4): its panel copies the link first, and the bar's Share button still copies it in one click
        el('button.item', { role: 'menuitem', 'aria-haspopup': 'dialog', title: 'A code for your phone, or the link to copy, share or email', onclick: () => openSend() }, [el('span', { text: 'Send this build to myself…' }), icon('share-network', { size: 16 })]),
        el('div.divider'),
        item('Save build file', () => { set(false); B && B.saveFile(); }, 'A .json file of this build, to open anywhere with Load build file. This browser autosaves your builds; a file or a link keeps the ones that matter'),
        item('Load build file…', () => fileIn.click(), 'A build saved from this planner or the old one, or an official kit file'),
        ...(others.length || cap ? [
          el('div.divider'),
          el('div.label', { text: 'Recent builds' }),
          cap ? el('div.notice', {}, [el('p', { text: `Recent builds is full (20). “${cap.drop.name}”, opened longest ago, would be dropped to make room for this one.` }),
            el('div.row', {}, [el('button.key.sm', { text: 'Save it as a file', onclick: () => B.capSave() }), el('button.key.sm', { text: 'Drop it', onclick: () => B.capDrop() }), el('button.key.sm', { text: 'Not now', onclick: () => { B.capKeep(); render(); } })])]) : null,
          shown.length ? el('div.recents', {}, shown.map(recentRow)) : null,
          others.length > shown.length ? el('button.item.all', { role: 'menuitem', title: 'Show every build saved in this browser', onclick: async () => { showAll = true; await render(); menu.querySelectorAll('.recents .open')[RECENT_MAX]?.focus(); } }, [el('span', { text: 'All builds…' }), el('span.meta', { text: String(others.length) })]) : null,
        ] : []),
        el('div.divider'),
        // the phone's only way in (its bar has no room), and a second one on a desktop whose bar hides the button
        el('button.item', { role: 'menuitem', 'aria-haspopup': 'dialog', onclick: () => { set(false); feedback(btn); } }, [el('span', { text: FEEDBACK }), icon('chat-circle-dots', { size: 16 })]),
      ].filter(Boolean));   // replaceChildren would print a null as the word
      if (had && !renaming) focusItem(0);
    }
    const items = () => [...menu.querySelectorAll('button')].filter((x) => !x.disabled && x.offsetParent !== null);
    const focusItem = (i) => { const all = items(); if (all.length) all[((i % all.length) + all.length) % all.length].focus(); };
    let rendering = Promise.resolve();   // the open menu's render in flight: a key pressed before Recent builds are listed waits for it (Terra 01a136de)
    /* the menu is shown at once with its LAST render's rows while render() awaits the Recent list from IndexedDB, so the
       current build's count is refreshed synchronously here: a read right after the click saw the previous count for a
       few ms ("185 · 4 units" with 1 in the store; the phone-check case flaked on it, deploy run 39317757575, 2026-10-19) */
    const freshCount = () => { const m = menu.querySelector('.item.current .meta'); if (m) m.textContent = `${length} · ${units()}`; };
    const set = (v) => { open = v; menu.hidden = !v; btn.setAttribute('aria-expanded', String(v)); if (v) { freshCount(); rendering = render(); return rendering; } renaming = false; confirmId = null;
      /* the next opening starts at five recents again, and SHOWS five from its first frame: the list is drawn only once the
         builds are read (render awaits B.list), so a reopen after All builds showed all 17 until then (node0, 2026-12-11) */
      if (showAll) menu.querySelectorAll('.recents .item.recent').forEach((n, i) => { if (i >= RECENT_MAX) n.remove(); });
      showAll = false; return rendering; };
    btn.addEventListener('click', () => set(!open));
    /* keyboard: Down or Enter on the chip opens with the first item focused; arrows walk the items (the delete marks too),
       Home and End jump, Escape closes and returns to the chip; a Tab leaves the menu as it would any popup */
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || (e.key === 'ArrowUp' && !open)) { e.preventDefault(); const k = e.key; (open ? rendering : set(true)).then(() => focusItem(k === 'ArrowUp' ? -1 : 0)); } });   // render() lists Recent builds first (async)
    menu.addEventListener('keydown', (e) => {
      if (e.target.matches('input')) return;   // the rename field keeps its own keys
      const all = items(), i = all.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(i - 1); }
      else if (e.key === 'Home') { e.preventDefault(); focusItem(0); }
      else if (e.key === 'End') { e.preventDefault(); focusItem(-1); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); set(false); btn.focus(); }
    });
    document.addEventListener('pointerdown', (e) => { if (open && !wrap.contains(e.target)) set(false); }, { signal: ctx.signal });
    /* SEND THIS BUILD TO MYSELF (F4 of the full pass, 2026-12-13). Every change is saved in this browser, and nothing said so
       or offered a way to take the build along. The panel under the chip: the code for a phone (js/ui/send-panel.js, the
       one Assemble's Continue on your phone draws), Copy link, Share, Email, and the plain sentence of what "saved in this
       browser" covers. No code on a touch-first device: a phone cannot read its own screen */
    const send = el('div.glass', { id: 'ws-send', role: 'dialog', 'aria-label': 'Send this build to yourself', hidden: true });
    let sendAsk = 0;   // the latest opening: a close (or a second click) while the link is being packed retires an older one
    const closeSend = (back = true) => { sendAsk++; if (send.hidden) return; const had = send.contains(document.activeElement); send.hidden = true; send.replaceChildren(); if (had && back) btn.focus(); };
    async function openSend() {
      const ask = ++sendAsk;
      set(false);
      const link = await packedLink(location.href);
      if (ask !== sendAsk) return;
      const scan = !matchMedia('(pointer: coarse)').matches;
      const code = scan ? codeFor(link) : null;
      stage.track?.(`send:open:${code ? code.ecc : scan ? 'nocode' : 'touch'}`);
      const copy = async () => { stage.track?.('send:copy'); try { await navigator.clipboard.writeText(link); ctx.say('Link copied. Open it where you want the build.'); } catch { ctx.say('Copy did not work here: use Share, or the address bar.'); } };
      const shareIt = typeof navigator.share === 'function' ? async () => { stage.track?.('send:share'); try { await navigator.share({ title: 'My MODULITH build', url: link }); } catch { /* the visitor closed the sheet */ } } : null;
      const mail = link.length <= MAILTO_LINK_MAX ? `mailto:?subject=${encodeURIComponent('My MODULITH build')}&body=${encodeURIComponent(link)}` : null;
      let pic = null;
      if (code) { pic = el('div.code'); pic.innerHTML = codeSvg(code, 'QR code for this build'); }
      send.dataset.link = link;
      if (code) send.dataset.code = code.text; else delete send.dataset.code;   // what the code itself holds (send-panel.js codeText)
      send.replaceChildren(...[   // no code, no picture: replaceChildren would write a null out as text
        el('div.head', {}, [el('h3', { text: 'Send this build to yourself' }), el('button.x', { 'aria-label': 'Close', text: '×', onclick: () => closeSend() })]),
        pic,
        el('p', { text: code ? 'Point your phone’s camera at the code to open this build there, or send yourself the link.'
          : scan ? 'This build is too big for a code a phone can read. Send yourself the link.' : 'Send yourself the link, to open this build on another device.' }),
        el('div.acts', {}, [
          el('button.key' + (code ? '' : '.on'), { text: 'Copy link', onclick: copy }),
          shareIt ? el('button.key', { text: 'Share…', onclick: shareIt }) : null,
          mail ? el('a.key', { href: mail, text: 'Email it to me', onclick: () => stage.track?.('send:mail') }) : null,
        ].filter(Boolean)),
        // what "saved" covers - and, before the first change, that it is not saved yet (a kit link nobody changed; Sol 01a271eb)
        el('p.fine', { text: B && B.entry ? 'This build is saved in this browser only. Clearing this site’s data, another browser or another device will not have it: keep the link, or use Save build file.'
          : 'This build is not saved in this browser yet: it saves itself at your first change. The link holds it as it is now.' }),
      ].filter(Boolean));
      send.hidden = false;
      fitCode(send);
      send.querySelector('.x').focus({ preventScroll: true });
    }
    send.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSend(); } });
    // a press anywhere but the panel closes it - and retires an opening still packing its link (closeSend bumps sendAsk first;
    // Sol 01a271eb: a click away during the pack let the panel appear after it)
    document.addEventListener('pointerdown', (e) => { if (!send.contains(e.target)) closeSend(false); }, { signal: ctx.signal });
    btn.addEventListener('click', () => closeSend(false));   // the chip opens the menu again: the panel goes
    wrap.append(btn, menu, send, fileIn);
    return wrap;
  }
  function tabs() {
    const nav = el('nav.chip', { id: 'ws-tabs', 'aria-label': 'Workspaces' });
    for (const [id, label, ic] of TABS) {
      const on = id === ctx.active;
      const onclick = on ? null : ctx.has(id) ? () => ctx.switchTo(id) : ctx.soon(`The ${label} workspace`, PHASE[id]);
      nav.appendChild(el('button.tab' + (on ? '.on' : ''), { 'data-ws': id, 'aria-current': on ? 'page' : null, title: on || ctx.has(id) ? null : `${label} comes in ${PHASE[id]}`, onclick },
        [icon(ic, { fill: on }), el('span', { text: label })]));
    }
    /* the badges follow the record (a placement, a label, an undo from any workspace): drawn now and on every store change
       for this mount. Built once per mount before 2026-10-23, so they stood still until the next workspace switch (the
       GPU pass's stale "Parts 77") */
    const draw = () => {
      const badges = (typeof ctx.badges === 'function' ? ctx.badges() : ctx.badges) || {};
      // an empty build: the other workspaces wait for the first unit (app.js switchTo says so on a click), and look it
      const empty = !!ctx.store?.state && Array.isArray(ctx.store.state.placed) && !ctx.store.state.placed.length;
      for (const b of nav.querySelectorAll('.tab')) {
        const wait = empty && b.dataset.ws !== 'build';
        b.classList.toggle('wait', wait); if (wait) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
        const v = badges[b.dataset.ws]; const s = b.querySelector('.badge');
        if (v == null) { if (s) s.remove(); } else if (s) { if (s.textContent !== String(v)) s.textContent = String(v); } else b.appendChild(el('span.badge', { text: String(v) }));
        // the Parts badge says what it counts, to a pointer and a screen reader (the top bar review, 2026-12-11: "43 to print")
        if (b.dataset.ws === 'parts') { const say = v == null ? null : `${v} ${+v === 1 ? 'part' : 'parts'} to print`; if (say) { b.title = say; b.setAttribute('aria-label', `Parts · ${say}`); } else { b.removeAttribute('title'); b.removeAttribute('aria-label'); } }
      }
    };
    draw();
    if (ctx.store?.subscribe) { const off = ctx.store.subscribe(() => draw()); ctx.signal?.addEventListener('abort', off, { once: true }); }
    return nav;
  }
  /* ONE THEME BUTTON (the layout handoff's item 3, 2026-12-10): it was a Day | Night pair on a desktop, two buttons for one
     switch. The icon shows the mode the page is in; the name says what a click does ("Switch to Day Grid"). The phone's bar
     had one button already, showing the other mode's icon: it shows the current one now, as here */
  function themeToggle() {
    const b = el('button.chip.icon-btn', { id: 'ws-theme', onclick: () => { ctx.setMode(document.documentElement.dataset.mode === 'light' ? 'dark' : 'light', stage); sync(); } });
    /* plain words (the top bar review, Joey 2026-12-11): "Light" / "Dark" under the icon for the mode the page is in, and
       "Switch to light mode" for what a click does (it was "Switch to Day Grid") */
    const sync = () => { const day = document.documentElement.dataset.mode === 'light', say = day ? 'Switch to dark mode' : 'Switch to light mode';
      b.replaceChildren(icon(day ? 'sun' : 'moon'), el('span.cap', { text: day ? 'Light' : 'Dark', 'aria-hidden': 'true' })); b.title = say; b.setAttribute('aria-label', say); };
    sync();
    return b;
  }
  async function share() {
    try { await navigator.clipboard.writeText(location.href); ctx.say('Link to this build copied.'); }   // what was copied, said (the top bar review, 2026-12-11)
    catch { ctx.say('Copy the address bar to share this build.'); }
  }
  /* Feedback & support (the cutover parity check's I1, 2026-10-22): the shared MODULITH dialog, js/vendor/modulith-feedback.js
     (a classic script, the old planner's file byte for byte). A link to this build is offered UNCHECKED, and only with units
     placed: the address holds the whole build (the store writes #build= at every save, what Share copies), labels included.
     `back` takes the focus first, so the dialog's close returns it there: Safari does not focus a clicked button, and the
     menu's item is gone with the menu. */
  function feedback(back) {
    const F = window.MODULITHFeedback;
    if (!F) { location.href = 'mailto:support@jerrari3d.com?subject=' + encodeURIComponent('[MODULITH Planner]'); return; }
    back.focus();
    const placed = (ctx.store?.state?.placed ?? build?.placed ?? []).length;
    F.open({ tool: 'Planner', version: STAMP, buildLink: placed ? () => location.href : null,
      attachHint: 'Your build is too big to put in an email link. Use Save build file in the build menu and attach that file to your email.',
      track: (n) => stage.track?.(n) });
    /* the workspaces read keys on the document (Escape deselects, the arrows nudge, Delete removes the selected unit, Ctrl+Z
       undoes) and the stage on the window (the arrows turn the steps), and none of that may happen behind the dialog: held
       at the window's capture phase while it is open. The dialog's own keys are default actions (Escape's close, Tab, Enter
       on a button), which stopPropagation leaves alone. The hold reads `open` on every key: close() clears it at once but only
       queues the close event that removes the hold, and a key in between (the second of two quick Escapes; the deploy
       runner, 2026-10-23) must already reach the build */
    const d = document.querySelector('dialog.mfb-dialog');
    if (d?.open) { const hold = (e) => { if (d.open) e.stopPropagation(); }; addEventListener('keydown', hold, true); d.addEventListener('close', () => removeEventListener('keydown', hold, true), { once: true }); }
  }
}
