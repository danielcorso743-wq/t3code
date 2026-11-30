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

- **4. Explain this change** (switch `explain-change`): an "Explain this change" button in the row under a reply whose turn changed files. It opens a pop-over with What changed / Why / What to test / Risk.
  - It runs only when pressed, using T3 Code's text-generation model (Settings → Providers). On this Mac, Codex isn't installed, so T3 Code falls back to Claude's small model.
  - Server: `apps/server/src/my-features/myFeaturesAi.ts`, through `myFeatures.ai`, a general "AI job" action. Later features add jobs there without touching official files.

- **5. Task presets** (switch `task-presets`): Plan / Build / Quick fix / Review / Explain buttons above the chat box. Each sets the model (matched by name: fable / sonnet / haiku), the effort and the permission mode, and wraps what you typed in a template. Nothing is sent automatically. Edit them under the switch in Settings → My Features (saved per device).
  - T3 Code has no working plan mode (sends reset it), so "Plan" relies on its prompt plus Supervised permissions.

- **6. Usage warnings** (switch `usage-warnings`): when you press send, a dialog appears if the model is Fable/Opus, the thread's memory is 80%+ full, or a usage limit is 80%+ used. It offers Switch to a cheaper model (doesn't send), Send anyway (the model reason isn't repeated for that model this visit) or Cancel. Edits of queued messages, annotations and background sends are never interrupted.

- **7. Second opinion** (switch `second-opinion`): a section in the details panel. Pick a reviewer model (defaults to a strong one), press Get a second opinion, and you get a Verdict / Biggest risks / What I'd change / Questions. It reads the latest plan (or reply) plus all changes so far and can't edit anything. It's a `secondOpinion` job on `myFeatures.ai`.

- **8. Chat app tabs** (switch `chat-app-tabs`): a "Chat apps" section in the details panel with Claude / ChatGPT / Gemini / Grok buttons. Each opens in the browser panel in its own fixed profile (`my-features-chat-<app>`), so sign-ins stay separate. Clicking again reuses the open tab. Works on desktop, and on web only with the server's headless browser (bot checks likely there). Not on mobile.

- **9. Prompt improver** (switch `prompt-improver`): an "Improve prompt" button in the row above the chat box (shared with task presets in `MyFeaturesComposerBar.tsx`). It rewrites what you typed with the text-generation model and shows a card with Use improved / Keep original. Nothing is sent. It's an `improvePrompt` job on `myFeatures.ai`.

- **10. Model scorecard** (switch `model-scorecard`): a "How did this thread go?" section in the details panel (task type + 👍/👎, re-rating replaces), and a scorecard table under the switch in Settings → My Features. Ratings are stored on this device.
- **11. Just-chat mode**: skipped after research. See `just-chat-mode.md` for why and a Claude-only plan for later.

## Next

- 12. Compare mode

## How I test the UI

- Start the dev server with an isolated home: `vp run dev --home-dir <scratch>/t3home --no-seed`. Never pass `~/.t3`, which is the real install.
- The T3 command-line tool gets the same folder: `node apps/server/src/bin.ts project add --base-dir <scratch>/t3home <repo>`, then `thread start --provider devReplay --model showcase` for a free thread.
- Drive it with Playwright scripts (Chromium is installed), using throwaway repos.

## Check by hand

- **Chat app tabs on the desktop app**: I could only test the web version (headless server browser, where claude.ai showed a Cloudflare check). On desktop, open each app, sign in, restart T3 Code, and check you're still signed in and that each app has its own account.

- Second opinion defaults to a strong (expensive) model. Pick a cheaper one if you just want a quick check.

- Usage warnings near a real limit: the limit part was only tested with made-up numbers, because my test setup has no real usage data.

- Explain this change on a real turn. Check which text-generation model is set in Settings → Providers, because that's what it uses.

- My Git on a real project: make a small change, then try Save point → Back up to GitHub. Back up uses your normal Git login; my tests only used a local stand-in for GitHub.

- In a chat on the real `t3code` project (on the `my-features` branch), switch on Sync with official and press Check. It should say 11 or more official updates are waiting. Sync only when you're ready: it merges for real (with a backup branch first).
