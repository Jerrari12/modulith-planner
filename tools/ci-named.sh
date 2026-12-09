#!/usr/bin/env bash
# Run one npm script on the CI runner so that a failure NAMES ITSELF in the run's annotations, which the Actions API serves
# without signing in (2026-10-16: three runs failed and the log - sign-in only - could not be read): the failing tests,
# then their messages, with workflow-command escaping for % and carriage returns (Terra 01a146f2). Moved here unchanged
# from the deploy workflow's inline named() on 2026-10-25, so the split steps and the e2e shards share one copy, and it now
# also reports the script's slowest cases as one notice (tools/tap-durations.mjs).
#   usage: bash tools/ci-named.sh <npm script>
s="$1"
# the logs go in the job's own temp folder (RUNNER_TEMP): on node0 several runners share one machine, and a shared /tmp/e2e.log
# would mix their shards (2026-12-09). /tmp stays the fallback outside a runner.
T="${RUNNER_TEMP:-/tmp}"
npm run "$s" 2>&1 | tee "$T/$s.log"; status=${PIPESTATUS[0]}
if [ "$status" -ne 0 ]; then
  # without a terminal node --test reports in TAP ("not ok N - name", "error: ..."), not the spec reporter's
  # "✖" (f10b245's run matched nothing); and anything else ends with the log's last lines
  { grep -E '^\s*(not ok|✖)' "$T/$s.log" | sort -u | head -5; grep -E "AssertionError|TimeoutError|Timeout [0-9]+ms|Error:|error: |within|expected|actual" "$T/$s.log" | head -5; } > "$T/$s.why"
  [ -s "$T/$s.why" ] || tail -n 8 "$T/$s.log" > "$T/$s.why"
  # and what stopped an action: which line of the case, and what lay over the control (three cases have run out of time on a
  # click that no annotation could name: 2026-10-31 and 2026-11-01)
  grep -E "intercepts pointer events|waiting for locator|element is not|not stable|workspaces\.mjs:[0-9]+:[0-9]+" "$T/$s.log" | awk '!seen[$0]++' | head -10 >> "$T/$s.why"
  sed -e 's/%/%25/g' -e 's/\r/%0D/g' "$T/$s.why" | while IFS= read -r l; do echo "::error title=$s::$l"; done
fi
node tools/tap-durations.mjs "$T/$s.log" "$s" || true
exit "$status"
