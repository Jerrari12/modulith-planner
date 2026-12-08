/* AMAZON'S LINK HOSTS (2026-12-07). The planner decides from a Buy link's host whether it pays a commission: that puts
   rel="sponsored" on it and Amazon's sentence beside it. The rules live in two files (the Colors workspace and the stage)
   and neither is importable here without a browser, so this reads the rules out of the source and checks them against
   the hosts Joey's links really have. Amazon's newer short links are on `link.amazon`, a host with no dot after
   "amazon", which the amazon.* rules did not match: the two Elegoo PLA rows added that day would have shown no
   disclosure. A host that merely contains the words must not pass. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FILAMENT_DB } from '../js/filament-db.js';

const src = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const literals = (text, name) => {
  const at = text.search(new RegExp(`(const|var) ${name} = \\[`));
  assert.ok(at >= 0, `${name} is still declared`);
  const body = text.slice(at, text.indexOf('];', at) + 2);   // with the closing bracket: the last rule is read by what follows it
  return [...body.matchAll(/\/((?:\\.|[^/\\\n])+)\/(?=[,\]\s])/g)].map((m) => new RegExp(m[1]));
};
const colors = src('workspaces/colors.js'), stage = src('main.js');
const AMAZON_RULES = {
  'colors.js PAID': literals(colors, 'PAID'),
  'colors.js AMAZON': literals(colors, 'AMAZON'),
  'main.js PAID_HOSTS': literals(stage, 'PAID_HOSTS'),
  'main.js PAID_PROGRAMS': literals(stage, 'PAID_PROGRAMS').slice(0, 1),   // its first row is Amazon's
  'main.js STORE_PHRASES': literals(stage, 'STORE_PHRASES').slice(0, 1),
};
const hit = (rules, host) => rules.some((re) => re.test(host));

test('every Amazon rule knows the three hosts Amazon links come on', () => {
  for (const [name, rules] of Object.entries(AMAZON_RULES)) {
    assert.ok(rules.length >= 1, `${name}: rules were read`);
    for (const host of ['amzn.to', 'www.amazon.com', 'link.amazon']) assert.ok(hit(rules, host), `${name} matches ${host}`);
  }
});

test('a host that only looks like one is not Amazon', () => {
  for (const [name, rules] of Object.entries(AMAZON_RULES)) {
    // (the older amazon.* rules are loose about what follows "amazon."; that is theirs, and not what this change touches)
    for (const host of ['notlink.amazon', 'evil-link.amazon', 'printedsolid.com', 'us.elegoo.com']) {
      const amazonOnly = name === 'colors.js PAID' || name === 'main.js PAID_HOSTS' ? rules.filter((re) => !/polymaker/.test(re.source)) : rules;
      assert.ok(!hit(amazonOnly, host), `${name} does not match ${host}`);
    }
  }
});

test('every Amazon link in the filament catalog is on a host the rules know', () => {
  const hosts = new Set(FILAMENT_DB.flatMap((b) => [b.url, ...b.colors.map((c) => c.url)]).filter(Boolean).map((u) => new URL(u).hostname).filter((h) => /amazon|amzn/.test(h)));
  assert.ok(hosts.has('link.amazon') && hosts.has('amzn.to'), 'the catalog carries both short forms');
  for (const h of hosts) for (const [name, rules] of Object.entries(AMAZON_RULES)) assert.ok(hit(rules, h), `${name} matches the catalog's ${h}`);
});
