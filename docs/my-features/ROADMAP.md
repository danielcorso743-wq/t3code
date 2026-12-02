# My Features roadmap

The source of truth for the whole job. Reread it before starting each feature. The status list is updated as each feature finishes. The original request below it is kept word for word.

## Status

| #   | Feature                   | Status     | Notes                                                                                                                                               |
| --- | ------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | My Features page          | ✅ Done    | Merged into `my-features`.                                                                                                                          |
| 2   | Sync with official        | ✅ Done    | Thread details panel. Never pushes. Not done yet: fast-forwarding local `main`.                                                                     |
| 3   | Plain-English Git panel   | ✅ Done    | "My Git" in the thread details panel. Not done yet: picking which files go in a save point.                                                         |
| 4   | Explain this change       | ✅ Done    | A button (on demand, not automatic, to save usage). Uses the text-generation model.                                                                 |
| 5   | Task presets              | ✅ Done    | Buttons above the chat box; edit them in Settings → My Features. T3 Code has no real plan mode, so Plan uses its prompt plus "Supervised".          |
| 6   | Usage warnings            | ✅ Done    | Fable/Opus by name, context ≥80%, limit ≥80%. Not done yet: settings for the thresholds.                                                            |
| 7   | Second opinion button     | ✅ Done    | Section in the thread details panel; you pick the reviewer model. Read-only (runs in an empty temp folder).                                         |
| 8   | Chat app tabs             | ✅ Done    | Launcher in the details panel; one browser profile per app. Desktop not tested by me (check by hand). No mobile. On web, sites may show bot checks. |
| 9   | Prompt improver           | ✅ Done    | "Improve prompt" above the chat box; Use improved / Keep original. Uses the text-generation model.                                                  |
| 10  | Model scorecard           | ✅ Done    | Rate in the details panel; table in Settings → My Features. Ratings stay on this device.                                                            |
| 11  | Just-chat mode            | ⏭️ Skipped | Only Claude can really turn tools off, and that needs core orchestration changes. Reasons and a later plan: `just-chat-mode.md`.                    |
| 12  | Compare mode              | ✅ Done    | Builds on T3 Code's own multi-model send (Shift-click models); adds "Keep this one". Not done yet: a true side-by-side view.                        |
| 13  | Dock launcher             | 🚧 Next    | Round 2.                                                                                                                                            |
| 14  | Update my version         | 🚧 Next    | Round 2.                                                                                                                                            |
| 15  | Start fresh               | 🚧 Next    | Round 2.                                                                                                                                            |
| 16  | Spending meter            | 🚧 Next    | Round 2.                                                                                                                                            |
| —   | Account roles / switching | 🕒 Later   | Waiting for a second Claude account.                                                                                                                |

## Original request

FIRST: save this entire message to docs/my-features/ROADMAP.md and commit it. Treat that file as the source of truth for the whole job. Reread it before starting each feature, and tick off each feature there as it's finished (done, skipped and why, or blocked).

Feature 1 works. Merge feature/my-features-page into my-features and push to GitHub. Then install Playwright's Chromium so you can run browser tests and check the UI yourself from now on.

Then build the rest of my feature list, one feature at a time, working on your own. Don't wait for me between features.

FOR EACH FEATURE, IN ORDER:

1. Reread docs/my-features/ROADMAP.md, and check that my-features still builds and the earlier features still work. Fix anything that broke before moving on.
2. Check whether T3 Code already does it (if so, skip or adapt it and note why).
3. Make a branch feature/<name> from my-features.
4. Write a short plan to docs/my-features/<name>.md.
5. Build it in small steps behind its own switch on the My Features page (OFF by default, registered in the registry), with a save point after each working step.
6. Test it yourself: run vp run check:changed, add or run tests, and use the browser tests to check it works with the switch both on and off.
7. Merge it into my-features, push to GitHub, tick it off in ROADMAP.md, and update docs/my-features/HANDOFF.md (what's done, what's next, anything I should check by hand).
8. Move on to the next feature.

Use helper agents on cheaper models (Sonnet or Haiku) for routine work like searching the code, writing tests and summaries. Keep the planning and tricky parts for yourself.

FEATURES (in this order):

1. My Features page: DONE (merge and push it first, as above).
2. Sync with official: shows how far behind the official repo (upstream) my fork is; a "Sync now" button that makes a backup branch, fetches upstream, merges into my-features, and explains any conflicts in plain English. Never force-push.
3. Plain-English Git panel: shows my branch, unsaved changes and last save point in plain words, with buttons for Save point, Try something risky (new branch), Go back to last save point (with confirmation) and Back up to GitHub.
4. Explain this change: after an AI turn that changes files, a short plain-English summary (what changed, why, what to test, risk level), made with a cheap model.
5. Task presets: Plan / Build / Quick fix / Review / Explain buttons that set the model, effort and permission mode and insert a prompt template. Editable.
6. Usage warnings: warn before expensive sends (Fable, huge context, or near my limit) and offer a cheaper option.
7. Second opinion button: send the current plan and diff to a different model or provider for a read-only critical review.
8. Chat app tabs: claude.ai, chatgpt.com, gemini.google.com and grok.com as tabs inside T3 Code with separate sign-ins per tab, built on the built-in browser.
9. Prompt improver: a button that rewrites my rough request into a clear prompt; I choose the original or the improved version.
10. Model scorecard: thumbs up/down plus task type when I finish a thread, and a page showing which models do best at what.
11. Just-chat mode: a thread type with coding tools off to save usage. Research what each provider allows first; if it can't be done well, write down why and skip it.
12. Compare mode: send one prompt to two models side by side and keep the better result.

LATER (not now): account roles and automatic account switching, once I get my second Claude account.

RULES:

- Follow CLAUDE.local.md and AGENTS.md.
- A feature is only DONE when: it works with its switch on, the app behaves exactly like before with it off, vp run check:changed passes, browser tests pass, and the features already finished still work.
- If a feature turns out much bigger than expected, build the simplest useful version first, note what's left in ROADMAP.md, and move on.
- Only stop and ask me if something is risky, or if you're stuck after two attempts. In that case, write the problem in HANDOFF.md and ROADMAP.md, skip to the next feature, and tell me at the end.
- If you're getting close to a usage limit, update HANDOFF.md and ROADMAP.md first so you can pick up exactly where you left off.
- At the end, give me one short list of things to click through to check everything at once.

## Round 2 request (2026-12-02)

I suggested five more features; the owner replied "Hey Do one through four". The four, as I proposed them:

1. **A Dock icon to start your version.** Double-click "T3 Code (Mine)" and it starts your version with no Terminal to keep open, and no "write EIO" crashes or leftover processes when a Terminal closes.
2. **An "Update my version" button.** A notice in your version ("274 official updates waiting") and one button that syncs (with a backup, like now), then tells you to restart, or restarts it for you.
3. **"Start fresh" for long threads.** When a thread gets long, a button writes a short summary and starts a new thread from it, so later messages don't resend the long history.
4. **A spending meter.** A small always-visible bar showing how much of your Claude limit you've used.

Same process and rules as round 1.
