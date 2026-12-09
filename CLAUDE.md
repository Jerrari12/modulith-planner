# CLAUDE.md

Notes for Claude Code sessions working in this repository. README.md covers how the app is laid out, how to run it and how
to test it.

## Working alongside other sessions

Joey often runs several sessions on the planner at the same time. When they all push to `main`, they collide. These rules
keep each session in its own lane, and leave the order things land in to Joey.

1. **Never push to `main`.** Not directly, not with `--force`, not for a one-line fix. `main` is the live planner: every push
   to it is tested and deployed (`.github/workflows/pages.yml`).
2. **One branch per session.** Start from the newest `main` (`git fetch origin main`) and create a branch named for the work,
   such as `labels-plate-fix`. Never commit to or push another session's branch.
3. **One checkout per session.** When more than one session works on the same computer, give each its own git worktree
   instead of sharing one folder, so one session's edits and branch switches never land in another's files:
   `git worktree add ../planner-<branch> -b <branch> origin/main`.
4. **Stay in your area.** Keep a session's changes to the part of the planner its task is about (a workspace in
   `js/workspaces/`, the shell in `js/ui/`, the store, the rules, a test). If the work has to reach outside that area, say
   so in the pull request. If you know another session is changing the same files, tell Joey before you start rather than
   racing it.
5. **Rebase onto `main` before you push.** Just before pushing, run `git fetch origin main` and `git rebase origin/main`,
   resolve any conflicts, and re-run the tests that cover what you changed. Don't merge `main` into your branch.
6. **Open a pull request; Joey merges.** Push your branch and open a pull request against `main`. Don't merge it, turn on
   auto-merge, or approve it: Joey picks which pull request goes in, one at a time, and in what order. After one merges,
   the others rebase onto the new `main` again before they go in.
7. **Test before you open the pull request.** The GitHub workflow runs on pushes to `main` only, not on pull requests, so a
   pull request gets no checks on GitHub. Run `npm test`, and `npm run e2e:changed` (or the e2e suite) when you touched
   anything a browser test covers. Say in the pull request what you ran and what passed.
8. **Don't wait on another session's checks.** The full checks take about 30 minutes on GitHub. Don't hold your rebase or
   your pull request until another session's run finishes: rebase onto whatever `main` is now and carry on. If `main` moves
   again before Joey merges yours, rebase again.
