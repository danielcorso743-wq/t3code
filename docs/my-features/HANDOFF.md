# Handoff

The current state of my fork's custom features. Read [ROADMAP.md](ROADMAP.md) first. Each feature has its own plan file in this folder.

## Status

Features 1–10 and 12–16 are done, merged into `my-features` and pushed. Feature 11 (Just-chat mode) was researched and skipped; see `just-chat-mode.md`. Every in-app feature has its own switch in **Settings → My Features**, all off by default. With every switch off, no custom UI renders. I checked this in the real app across several threads. Feature 13 (Dock launcher) is a small app next to the code, not a switch.

## Where things are

- Registry of switches: `apps/web/src/my-features/registry.ts`. The `useMyFeature(id)` helper lives in `useMyFeature.ts`.
- Web code: `apps/web/src/my-features/<feature>/`. Server code: `apps/server/src/my-features/`. Wire schemas: `packages/contracts/src/myFeatures.ts`.
- Two shared mount points cover most features:
  - `MyFeaturesThreadSections.tsx`: sections in a chat's details panel (right side). Holds My Git, Sync with official, Second opinion, Compare models, How did this thread go? and Chat apps.
  - `MyFeaturesComposerBar.tsx`: the row above the chat box. Holds Task presets, Improve prompt, the official-updates notice, the Spending meter and the Start fresh note.
- Dock launcher: `my-features-launcher/` (`launcher.mjs`, `launcherLogic.mjs`, `build-app.mjs`). Its log is `.t3/launcher.log`.
- Two server actions (official files touched once):
  - `myFeatures.gitInfo` / `myFeatures.gitAction`: a fixed list of git operations, never arbitrary commands.
  - `myFeatures.ai`: AI jobs (explainTurn, secondOpinion, improvePrompt) that run through T3 Code's text-generation router in an empty temp folder.
- Official files changed, each marked `MY-FEATURES:` (find them with `git grep -n "MY-FEATURES"`):
  - settings nav and search
  - `rpc.ts`, `clientRpcPermissions.ts`, contracts `index.ts`
  - `RpcInstrumentation.ts`, `ws.ts`
  - `ThreadDetailsPanel.tsx`, `TimelineAssistantRows.tsx`, `ChatComposer.tsx` (composer bar props), `useComposerSend.ts` (one optional `beforeSend`), `ChatView.tsx` (usage gate; memory percent for Start fresh)
  - `routeTree.gen.ts` (generated)

## Done

1. **My Features page**: Settings → My Features. Switches are saved per device and per browser.
2. **Sync with official** (`sync-with-official`): shows how far behind `upstream/main` you are. Sync now makes a backup branch first, then merges. On a clash it undoes the merge, lists the files and gives a prompt for an agent. It never pushes.
3. **Plain-English Git panel** (`git-panel`): "My Git" with Save point / Try something risky / Go back to last save point (asks first; keeps ignored files like `.env`) / Back up to GitHub (never forced). It refuses to save or push on `main` in a fork.
4. **Explain this change** (`explain-change`): a button under replies whose turn changed files, giving What changed / Why / What to test / Risk. Runs only when pressed.
5. **Task presets** (`task-presets`): Plan / Build / Quick fix / Review / Explain set the model, effort and permissions and wrap your text in a template. Editable in Settings → My Features. Plan uses its prompt plus Supervised, because T3 Code has no working plan mode.
6. **Usage warnings** (`usage-warnings`): a dialog before sending with Fable/Opus, a thread whose memory is 80%+ full, or a limit 80%+ used. Offers Switch to cheaper / Send anyway / Cancel.
7. **Second opinion** (`second-opinion`): a reviewer model of your choice critiques the plan and all changes. Read-only.
8. **Chat app tabs** (`chat-app-tabs`): Claude / ChatGPT / Gemini / Grok in the browser panel, each in its own profile with a separate sign-in.
9. **Prompt improver** (`prompt-improver`): rewrites your rough request; you choose Use improved or Keep original.
10. **Model scorecard** (`model-scorecard`): rate threads 👍/👎 with a task type; the table is in Settings → My Features.
11. **Just-chat mode**: skipped. Only Claude can really turn tools off, and that needs core changes. See `just-chat-mode.md`.
12. **Compare mode** (`compare-mode`): for threads from a multi-model send (Shift-click models in a new thread), lists the siblings and offers Keep this one, which archives the others (restorable).
13. **Dock launcher** (no switch): `T3 Code (Mine).app` in the repo folder.
    - Starts your version with no Terminal, and logs to `.t3/launcher.log`.
    - Brings an open copy to the front; asks before stopping a leftover background copy.
    - Runs `vp i` when `pnpm-lock.yaml` changed.
    - Stops everything once the window is quit.
14. **Update my version** (`update-my-version`): "N official updates waiting" in Settings → My Features, and as a notice above the chat box (checked at most every 6 hours).
    - Update now: backup branch, then merge, in the code folder the app runs from. Never pushes.
    - Then quit and reopen from the Dock icon.
15. **Start fresh** (`start-fresh`): at 60%+ thread memory, a note offers T3 Code's own compact (Shrink memory) and fresh session (Start fresh). Adapted from a "summary thread" because T3 Code already had both.
16. **Spending meter** (`spending-meter`): the selected model's usage limits above the chat box, with bars. It uses the same numbers as T3 Code's usage card and opens the Usage page.

## Next

- **LATER (from the roadmap)**: account roles and automatic account switching, once there's a second Claude account.
- Possible follow-ups are listed under "Not now" in each feature's plan file.

## How I test the UI

- Start an isolated dev server: `vp run dev --home-dir <scratch>/t3home --no-seed`. Never pass `~/.t3`, which is the real install.
- The CLI gets the same folder: `node apps/server/src/bin.ts project add --base-dir <scratch>/t3home <repo>`, then `thread start --provider devReplay --model showcase` for free turns. To get a turn with file changes, edit files while a replay turn runs.
- Drive it with Playwright scripts (Chromium is installed), using throwaway repos.

## Round 2 check (2026-12-02)

- **Automated:** `vp run check:changed` and all 142 my-features tests pass (97 web, 36 server, 9 launcher).
- **Real app** (isolated web dev server, throwaway data):
  - All off: no custom UI. The 3 new switches are listed and off.
  - Update card: "602 official updates waiting" for the real checkout. Update now asks first, and Cancel changes nothing. Yes, update was not clicked on the real checkout.
  - Notice above the chat box opens Settings → My Features.
  - Meter: "No usage data" for Replay and Codex. Real Claude numbers for Sonnet: Weekly 43%, Weekly · Fable 4%, with reset times. It opens the Usage page.
  - Switched back off: no custom UI.
- **Not tried in the app:** Start fresh needs a thread with 60%+ memory, which would cost real usage. Its browser tests cover it, and it only calls T3 Code's own compact and fresh session.
- **Dock launcher:** "already open, bring to front" checked. For the full start-and-quit check, see below.

## Last sync with official (2026-11-30)

- Merged 30 official updates into `my-features` (28, plus 2 that landed during the work). Backup branch: `backup/my-features-20261130-234538`, also on GitHub.
- No conflicts: none of the updated files are ones my features change.
- Afterwards:
  - `vp i` (no package changes), `vp run check:changed` and all 106 my-features tests pass.
  - The full in-app check passed again with all switches on, and with all off the app is unchanged.
- Testing found and fixed one bug in Sync with official: its first check when a thread opens could fail with "Git command exited with a non-zero status", colliding with T3 Code's own git refresh. It now retries once and explains in plain English.
- Next sync: the "Sync with official" section in a thread on this repo, or ask an agent.

## Full end-to-end check (2026-11-30)

- **Automated:** all 106 tests for my features pass, and `vp run check:changed` passes.
- **Web app:** checked by hand in a real dev app on throwaway data.
  - All switches off: no custom UI, and normal sends work.
  - My Features page: switches remembered, findable in settings search and the command palette.
  - Sync: clean merge with a backup branch; on a clash, merge undone and files listed.
  - My Git: all four buttons.
  - Explain this change, all five presets plus the editor, usage-warning Cancel and Switch.
  - Second opinion, prompt improver (Use improved and Keep original), scorecard, Chat apps.
  - Compare: a fresh two-model send, then Keep this one.
- **Desktop app:** dev mode on throwaway data.
  - All switches off: no custom UI. All on: every section shows.
  - Chat apps opened claude.ai's real sign-in page (no bot check) in its own profile, which shows in Settings → Browser.
- **Your real `t3code` checkout:** only the read-only Check was run. It showed 27 official updates waiting.

## Check by hand

Each of these needs your accounts or would make real changes:

- **Dock icon:**
  1. Drag `T3 Code (Mine).app` from the t3code folder into the Dock.
  2. Click it with no copy running; the window appears in about a minute.
  3. Quit with Cmd+Q; after about 10 seconds nothing is left running.
- **Update now** on your real checkout. It merges for real (backup first). Afterwards, reopen from the Dock icon.
- **Start fresh** on a long real thread (60%+ memory): try Shrink memory and Start fresh.

- **Sync now on your real checkout.** It merges for real, with a backup branch first. The demo merges and clashes worked.
- **Back up to GitHub with your real login.** My tests pushed to a local stand-in for GitHub.
- **Chat apps sign-ins.** Sign in to each app in the desktop app, restart T3 Code, and check you stay signed in, each with its own account.
- **Usage warnings near a real limit.** Only tested with made-up numbers.
- **Second opinion** defaults to a strong (expensive) model. Pick a cheaper one for quick checks.
