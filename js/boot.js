// The page's entry (phase 0 of the planner merge, 2026-10-12). index.html loads this module and
// nothing else. app.js decides between the workspace shell and the plain viewer and boots the
// stage into the document. ⚠ Its top-level await does NOT hold the window's load event (measured in
// Chrome 158, 2026-11-30: load fired at 29 ms while a module's await ran to 1.5 s); what keeps
// main.js's load listener (the analytics flush) working is that app.js is a STATIC import, so main.js
// starts before load. Never make it a dynamic import. main.js stays importable without side effects
// (test/stage-import.test.mjs).
// A packed build link (js/build-link.js, 2026-11-30) is unpacked by link-boot.js, synchronously, before app.js runs: every
// reader of the address at the boot sees the plain form it always has, and the boot's order is the same as before. This
// body runs once app.js (and its top-level await) has finished; the address is packed again then, and after every save.
import './link-boot.js';
import './app.js';
import { packAddress } from './build-link.js';

packAddress();
