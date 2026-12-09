# node0 as the planner's test runner

The deploy workflow (`.github/workflows/pages.yml`) runs its test jobs (unit, browser, the e2e shards) on node0 when node0
is online, and on GitHub's `ubuntu-24.04` machines when it is not. build, e2e-coverage and deploy always run on GitHub.

## How the choice is made

The workflow's first job, `runner`, runs on GitHub and asks the repo's runner list whether a runner labelled `node0` is
online. It needs the secret `RUNNER_STATUS_TOKEN`: a fine-grained personal access token for this repo only, with
**Administration: read** and nothing else. With no token, an expired token, an API error or node0 offline, the answer is
GitHub, so a missing piece can slow a run down but never stop one. The job's notice says where the tests ran.

Only a push to `main` of `Jerrari12/modulith-planner` is eligible. A manual run (workflow_dispatch) stays on GitHub.

## Why it is safe on a public repo

A self-hosted runner on a public repo is reachable by any workflow file that names its labels, including one in a pull
request from a fork. Three layers keep node0 to Joey's own pushes:

1. pages.yml has no pull-request trigger, and only picks node0 for a push to main.
2. node0's job-started hook (`/opt/ghrunner-hooks/job-started.sh`, root-owned) fails every job that is not
   `pages.yml@refs/heads/main` on a push to this repo, before any step runs, whatever the workflow file says.
3. The repo setting **Settings > Actions > General > Fork pull request workflows**: "Require approval for all external
   contributors" (Joey sets this once).

The runners run as `ghrunner`: no sudo, no docker group, no access to `/home/jerrari`, of the devices only the NVIDIA
ones, a read-only system, nice 5.

## On the GPU, and what that changes

node0's runners set `E2E_GPU=vulkan`, so every browser suite draws on the A5000 through ANGLE's Vulkan backend
(`test/lib/gpu-args.mjs`). Measured 2026-12-09 with six jobs at once, run straight on node0: every test job in **4.2 min** (GitHub: about 30 from push
to live). Through Actions each job also checks out and installs, and the deploy follows; not measured yet. On
SwiftShader node0 would take about 80 min, so the GPU is the reason to use it at all.

- **More is tested on node0.** The 20 room cases that skip on a software rasteriser (`ROOM_SOFT_SKIP`) run there. A run that
  falls back to GitHub skips them, as every run did before.
- **Only `--use-angle=vulkan`.** Chrome's headless-GPU guide also lists `--enable-features=Vulkan`; with it, the compositor
  went to Vulkan too, failed with no window, and the fallback took the page's WebGL context (the old viewer went black).
- **Ollama gives up the GPU first.** The job-started hook unloads Ollama's resident models (gpt-oss held 13.9 GB of the 16);
  with one loaded, Chrome's GPU processes ran out of memory and the shards stalled. Ollama reloads a model on its next
  request, so a request DURING a run can still break that run.
- Chrome is Google Chrome stable from Google's apt repo, as on GitHub's image, plus the font set Playwright installs
  (node0 shipped with DejaVu only, and a layout case failed on it).

## Install, add runners, remove

- Install: copy `setup.sh` to node0 and run `sudo bash setup.sh`. It asks for a registration token (repo > Settings >
  Actions > Runners > New self-hosted runner, the value after `--token`; valid an hour).
- More runners: `sudo RUNNERS=<n> bash setup.sh` (keeps the registered ones).
- Remove one: `sudo /home/ghrunner/runner-<i>/svc.sh uninstall`, then
  `sudo -u ghrunner /home/ghrunner/runner-<i>/config.sh remove --token <token from the Runners page>`.
- Stop using node0 without uninstalling: delete the `RUNNER_STATUS_TOKEN` secret, or stop the services. Runs go to GitHub.

## Timings

See the DECISIONS entry of 2026-12-09 and the report in the session that set this up.
