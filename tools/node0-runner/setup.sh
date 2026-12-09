#!/usr/bin/env bash
# Install node0's GitHub Actions runners for Jerrari12/modulith-planner (2026-12-09). Run ONCE on node0, as root:
#   sudo bash setup.sh            (asks for the registration token; RUNNERS=<n> overrides how many runners)
# The token: GitHub > the repo > Settings > Actions > Runners > New self-hosted runner, the value after --token
# (valid one hour). It is read without echo and never written to disk.
#
# What it does, and nothing else:
#   1. apt: Google Chrome stable (the browser GitHub's ubuntu-24.04 image gives the suites), Playwright's font set, jq, git.
#   2. a user `ghrunner` with no sudo, no docker, no groups; jerrari's home stays out of its reach.
#   3. the runner (latest release, sha256 checked against the release notes) in /home/ghrunner/runner-<i>, labelled node0.
#   4. a job-started hook (root-owned) that FAILS any job that is not pages.yml on a push to main of this repo, so a fork
#      or a pull request can never run code here, whatever its workflow file says.
#   5. one systemd service per runner, sandboxed: of the devices only the NVIDIA ones (the browser suites draw on the A5000
#      through ANGLE's Vulkan backend, E2E_GPU=vulkan in the runner's .env: test/lib/gpu-args.mjs), no new privileges,
#      read-only system, nice 5 so Ollama/Whisper/Open WebUI stay responsive.
# Re-running it is safe: registered runners are kept, missing ones added (RUNNERS=<n>), the services restarted.
set -euo pipefail
REPO=Jerrari12/modulith-planner
RUNNERS="${RUNNERS:-6}"   # six at once: the full check took 4.2 min that way on 2026-12-09 (16 threads, the A5000)
U=ghrunner
HOOK=/opt/ghrunner-hooks/job-started.sh
[ "$(id -u)" = 0 ] || { echo "run with sudo"; exit 1; }

read -rsp "Runner registration token for $REPO: " TOKEN; echo
[ -n "$TOKEN" ] || { echo "no token"; exit 1; }

echo "== 1. packages"
install -d -m 755 /etc/apt/keyrings
if [ ! -s /etc/apt/keyrings/google-chrome.gpg ]; then
  curl -fsSL https://dl.google.com/linux/linux_signing_key.pub | gpg --dearmor -o /etc/apt/keyrings/google-chrome.gpg
fi
echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/google-chrome.gpg] https://dl.google.com/linux/chrome/deb/ stable main" \
  > /etc/apt/sources.list.d/google-chrome.list
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq google-chrome-stable jq git curl \
  fonts-liberation fonts-noto-color-emoji fonts-ipafont-gothic fonts-wqy-zenhei fonts-tlwg-loma-otf fonts-freefont-ttf >/dev/null
google-chrome --version

echo "== 2. user $U"
id "$U" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash --user-group "$U"
usermod -G "" "$U"            # no supplementary groups: not docker, not sudo, not video/render
chmod 750 "/home/$U"
chmod o-rwx /home/jerrari     # already 750 on 2026-12-09; kept so it cannot drift open

echo "== 3. runner"
REL=$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest)
VER=$(jq -r .tag_name <<<"$REL" | sed 's/^v//')
TGZ="actions-runner-linux-x64-$VER.tar.gz"
SHA=$(jq -r .body <<<"$REL" | grep -oP "(?<=<!-- BEGIN SHA linux-x64 -->)[0-9a-f]{64}(?=<!-- END SHA linux-x64 -->)")
[ -n "$SHA" ] || { echo "no sha256 for $TGZ in the release notes"; exit 1; }
CACHE=/home/$U/.runner-dl; sudo -u "$U" mkdir -p "$CACHE"
[ -s "$CACHE/$TGZ" ] || sudo -u "$U" curl -fsSL -o "$CACHE/$TGZ" "https://github.com/actions/runner/releases/download/v$VER/$TGZ"
echo "$SHA  $CACHE/$TGZ" | sha256sum -c -

echo "== 4. hook"
install -d -m 755 /opt/ghrunner-hooks
cat > "$HOOK" <<'EOF'
#!/usr/bin/env bash
# node0 runs only the planner's deploy workflow on a push to main (tools/node0-runner/setup.sh). Anything else fails here,
# before a single step of the job runs.
want="Jerrari12/modulith-planner/.github/workflows/pages.yml@refs/heads/main"
if [ "${GITHUB_REPOSITORY:-}" != "Jerrari12/modulith-planner" ] || [ "${GITHUB_EVENT_NAME:-}" != "push" ] \
   || [ "${GITHUB_REF:-}" != "refs/heads/main" ] || [ "${GITHUB_WORKFLOW_REF:-}" != "$want" ]; then
  echo "::error title=node0::node0 refuses this job (${GITHUB_EVENT_NAME:-?} ${GITHUB_WORKFLOW_REF:-?})"
  exit 1
fi
echo "node0: pages.yml on a push to main, accepted"
# The GPU for the browser suites: Ollama keeps its models resident (gpt-oss held 13.9 GB of the A5000's 16 on 2026-12-09), and with
# one loaded Chrome's GPU processes ran out of memory, crashed and the shards stalled. Unloaded here, before every job; Ollama
# loads a model again by itself on the next request to it (a request DURING a run would take the memory back).
loaded() { curl -fsS -m 5 http://127.0.0.1:11434/api/ps 2>/dev/null | jq -r '.models[]?.name' 2>/dev/null; }
for m in $(loaded); do
  curl -fsS -m 30 http://127.0.0.1:11434/api/generate -d "{\"model\":\"$m\",\"keep_alive\":0}" >/dev/null && echo "node0: unloaded $m from the GPU" \
    || echo "::warning title=node0::could not unload $m from the GPU"
done
# and checked, since a model left resident starves the browsers of memory and the shards stall rather than fail (Sol 01a25cd3)
left=$(loaded); [ -z "$left" ] || { sleep 3; left=$(loaded); }
[ -z "$left" ] || echo "::warning title=node0::still on the GPU: $left - the browser suites may stall for want of memory"
exit 0
EOF
chmod 755 "$HOOK"

echo "== 5. $RUNNERS runner(s)"
for i in $(seq 1 "$RUNNERS"); do
  D=/home/$U/runner-$i
  if [ -f "$D/svc.sh" ] && [ -f "$D/.service" ]; then (cd "$D" && ./svc.sh stop || true); fi
  sudo -u "$U" mkdir -p "$D"
  [ -x "$D/config.sh" ] || sudo -u "$U" tar xzf "$CACHE/$TGZ" -C "$D"
  # an already registered runner keeps its registration (config.sh refuses to configure twice)
  [ -f "$D/.runner" ] || sudo -u "$U" bash -c "cd '$D' && ./config.sh --unattended --replace --url 'https://github.com/$REPO' \
      --token '$TOKEN' --name 'node0-$i' --labels node0 --work _work"
  printf 'ACTIONS_RUNNER_HOOK_JOB_STARTED=%s\nLANG=C.UTF-8\nE2E_GPU=vulkan\n' "$HOOK" | sudo -u "$U" tee "$D/.env" >/dev/null
  (cd "$D" && { [ -f .service ] || ./svc.sh install "$U"; })
  SVC=$(cat "$D/.service")
  install -d "/etc/systemd/system/$SVC.d"
  cat > "/etc/systemd/system/$SVC.d/sandbox.conf" <<EOF
[Service]
DevicePolicy=closed
DeviceAllow=/dev/nvidiactl rw
DeviceAllow=/dev/nvidia0 rw
DeviceAllow=/dev/nvidia-uvm rw
DeviceAllow=/dev/nvidia-uvm-tools rw
DeviceAllow=/dev/nvidia-modeset rw
NoNewPrivileges=yes
ProtectSystem=full
InaccessiblePaths=/home/jerrari
Nice=5
EOF
done
systemctl daemon-reload
for i in $(seq 1 "$RUNNERS"); do systemctl restart "$(cat /home/$U/runner-$i/.service)"; done
unset TOKEN

echo "== check: Chrome inside the runners' sandbox draws WebGL on the NVIDIA GPU"
# --no-sandbox as Playwright launches it: under NoNewPrivileges Chrome's setuid sandbox cannot start, and without the flag
# Chrome exits (node0, 2026-12-09, "The SUID sandbox helper binary was found, but is not configured correctly"). The match
# skips the page's own script text, which also holds "RENDERER=".
R=$(systemd-run --quiet --wait --pipe --uid="$U" --setenv=HOME="/home/$U" -p DevicePolicy=closed \
  -p DeviceAllow="/dev/nvidiactl rw" -p DeviceAllow="/dev/nvidia0 rw" -p DeviceAllow="/dev/nvidia-uvm rw" \
  -p DeviceAllow="/dev/nvidia-uvm-tools rw" -p DeviceAllow="/dev/nvidia-modeset rw" -p NoNewPrivileges=yes \
  google-chrome --headless=new --no-sandbox --no-first-run --enable-unsafe-swiftshader --use-angle=vulkan --dump-dom \
  'data:text/html,<script>const g=document.createElement("canvas").getContext("webgl2"),d=g&&g.getExtension("WEBGL_debug_renderer_info");document.write("RENDERER="+(g?g.getParameter(d?d.UNMASKED_RENDERER_WEBGL:g.RENDERER):"none"))</script>' \
  2>/dev/null | grep -o 'RENDERER=[^"<][^<]*' || true)
echo "${R:-RENDERER check printed nothing}"
case "$R" in *NVIDIA*) echo "GPU OK";; *) echo "!! NOT ON THE GPU: the suites would draw on SwiftShader here and the room cases would skip. Tell Claude what this printed.";; esac
systemctl --no-pager --lines=0 status 'actions.runner.*' | grep -E '●|Active:'
echo "done: the repo's Settings > Actions > Runners should list node0-1..$RUNNERS as Idle"
