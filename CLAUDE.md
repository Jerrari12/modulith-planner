# CLAUDE.md

Notes for Claude Code sessions working in this repository. README.md covers how the app is laid out, how to run it and how
to test it.

## Working alongside other sessions

Joey runs two or three sessions on the planner at the same time, each on a different part of it. When they all pushed to
`main`, they collided, and fixes went live before he had seen them. These rules keep each session in its own lane and leave
what goes live, and when, to Joey. The order of a change is: branch, fix, test, preview, Joey's go, rebase, test again,
push to `main`.

1. **Never push to `main` without Joey's go.** Not while he is still checking your preview, not with `--force`, not for a
   one-line fix. `main` is the live planner: every push to it is tested and deployed (`.github/workflows/pages.yml`). Only
   Joey telling you, in this session, that this change can go counts as a go.
2. **One branch per session.** Start from the newest `main` (`git fetch origin main`) and create a branch named for the work,
   such as `labels-plate-fix`. Never commit to or push another session's branch.
3. **One checkout per session.** When more than one session works on the same computer, give each its own git worktree
   instead of sharing one folder, so one session's edits and branch switches never land in another's files:
   `git worktree add ../planner-<branch> -b <branch> origin/main`.
4. **Fix only what was asked.** Change what the task asks for and nothing else: no bonus refactors, no tidying of nearby
   code, no fixes to other things you noticed. Write those down in your report for Joey to decide on instead.
5. **Stay in your area.** Keep a session's changes to the part of the planner its task is about (a workspace in
   `js/workspaces/`, the shell in `js/ui/`, the store, the rules, a test). If the work has to reach outside that area, say
   so in your report. If another session is changing the same files, tell Joey before you
   start rather than racing it.
6. **Test it.** The GitHub workflow runs on pushes to `main` only, not on branches or pull requests, so nothing checks your
   work on GitHub before it is live. Run `npm test`, and `npm run e2e:changed` (or the e2e suite) when you touched anything a
   browser test covers.
7. **Show Joey before you push.** Once the fix works and the tests pass, start the planner on Joey's computer from your own
   checkout and give him the link to click, with what to click to see the change. Then stop and wait for his okay. Don't
   push to `main` until he tells you it can go; if he asks for changes, make them and show him again. Preview
   locally only: no Vercel or other hosted previews.
   - **Your own port.** Other sessions may be previewing at the same time, so never use a port another preview might hold.
     Leave 8743 (README.md's, Joey's own) and 8000 (used in tests) alone. Pick a port between 8750 and 8799, start
     `python -m http.server <port> --bind 127.0.0.1` in the background from your checkout's root (without `--bind`,
     Python serves on every network the laptop is on), and if it fails because the port is in use, try the next one. Give
     Joey the address on the port that actually started, such as `http://127.0.0.1:8752/?ws=labels`, and say which branch
     it is serving. Stop the server once Joey has answered.
   - **Reachable from Joey's desktop and phone.** Joey also opens previews from his desktop and phone, which reach the
     laptop over Tailscale. Keep the server itself on 127.0.0.1 and share that same port with the tailnet:
     `tailscale serve --bg --http=<port> http://127.0.0.1:<port>`. Read the laptop's tailnet name from
     `tailscale status --json` (`Self.DNSName`, without the trailing dot); never guess or hard-code it. Then give Joey
     both links: the `127.0.0.1` one and the tailnet one, such as `http://<tailnet name>:8752/?ws=labels`. If
     `tailscale serve` isn't available or fails, start a second `python -m http.server <port> --bind <address>` on the
     laptop's own Tailscale address from `tailscale ip -4` instead. Tailnet only: never `tailscale funnel`, never bind to
     `0.0.0.0` or the home network, and no other tunnels to the internet. When Joey has answered, take the share down
     with `tailscale serve --http=<port> off` (or stop the second server) along with the preview. If Tailscale isn't
     running on the laptop, say so and give the 127.0.0.1 link alone.
   - **Cloud sessions.** Most sessions run on Joey's laptop. If yours runs in the cloud, he can't open your local address:
     push your branch (never `main`) and give him the commands to try it on his computer (`git fetch origin <branch>`,
     `git switch <branch>`, then serve it on a free port as above), and still wait for his go before you push to `main`.
8. **On Joey's go, catch up with `main`.** Run `git fetch origin main` and `git rebase origin/main`, then re-run the tests
   that cover what you changed. Don't merge `main` into your branch. If the rebase hits a conflict or a test fails, stop:
   don't push, and tell Joey what happened. If the rebase changed how your fix behaves, show Joey again and wait for a new
   go.
9. **Push to `main` yourself.** With the rebase clean and the tests passing, push with `git push origin HEAD:main` (never
   `--force`). If the push is refused because `main` moved, fetch, rebase and test again before you retry. Then tell Joey
   it is pushed, with the commit, what changed, and what you ran and what passed. No pull request is needed.
10. **Don't wait on another session's checks.** Since 2026-12-09 the tests run on node0's GPU
    (`tools/node0-runner/README.md`): the first run there went live 6.5 minutes after it started. A run that starts while
    node0 is offline uses GitHub's machines instead and takes about 30 minutes. Don't hold your rebase or your push until
    another session's run finishes: rebase onto whatever `main` is now and carry on. If `main` moves again before you push,
    rebase and test again.
