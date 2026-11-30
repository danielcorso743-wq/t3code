# Handoff

The current state of my fork's custom features. Read [ROADMAP.md](ROADMAP.md) first.

## Done

- **1. My Features page**: Settings → My Features, with one switch per feature, all off by default.
  - Registry: `apps/web/src/my-features/registry.ts`
  - Helper: `useMyFeature(id)` / `isMyFeatureEnabled(id)` in `apps/web/src/my-features/useMyFeature.ts`
  - Switches are saved per device and per browser (local storage key `t3code:my-features`).
- **2. Sync with official** (switch `sync-with-official`): a section in a chat's details panel (right side), shown for repos with an `upstream` remote.
  - Check fetches `upstream`. Sync now asks for confirmation, then makes `backup/my-features-<date-time>` and merges `upstream/main`. On a clash it undoes the merge, lists the files and gives a prompt to hand to an agent. It never pushes.
  - Server: `apps/server/src/my-features/myFeaturesGit.ts`, through two new RPCs (`myFeatures.gitInfo`, `myFeatures.gitAction`) that only run a fixed list of operations. Feature 3 adds its operations here.
  - The backup branch time is in UTC.

- **3. Plain-English Git panel** (switch `git-panel`): a "My Git" section above Sync with official.
  - It shows the branch, unsaved files and the last save point.
  - Buttons: Save point (commits everything with a note), Try something risky (new branch, changes come along), Go back to last save point (asks first; ignored files like `.env` are kept) and Back up to GitHub (normal push, sets the upstream the first time, never forced).
  - In a fork, Save point and Back up refuse on `main`.

## Next

- 4. Explain this change

## How I test the UI

- Start the dev server with an isolated home: `vp run dev --home-dir <scratch>/t3home --no-seed`. Never pass `~/.t3`, which is the real install.
- The T3 command-line tool gets the same folder: `node apps/server/src/bin.ts project add --base-dir <scratch>/t3home <repo>`, then `thread start --provider devReplay --model showcase` for a free thread.
- Drive it with Playwright scripts (Chromium is installed), using throwaway repos.

## Check by hand

- My Git on a real project: make a small change, then try Save point → Back up to GitHub. Back up uses your normal Git login; my tests only used a local stand-in for GitHub.

- In a chat on the real `t3code` project (on the `my-features` branch), switch on Sync with official and press Check. It should say 11 or more official updates are waiting. Sync only when you're ready: it merges for real (with a backup branch first).
