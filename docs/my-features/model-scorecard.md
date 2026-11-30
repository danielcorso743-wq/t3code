# Model scorecard

Feature 10. Switch id: `model-scorecard`.

## Does T3 Code already do this?

No. There's a feedback upload to the T3 team, but no personal rating of threads or comparison of models.

## What it does

- A **How did this thread go?** section in a chat's details panel. It shows the thread's model; pick a task type (Plan, Build, Bug fix, Review, Explain, Other) and press 👍 Good or 👎 Not good. Rating again replaces the earlier rating for that thread.
- A **scorecard** table under the switch in Settings → My Features: for each task type (and "All tasks"), each model's 👍 and 👎 counts and % good, best first. It has a "Clear all ratings" button.

Ratings are saved on this device (local storage `t3code:my-features:scorecard`) and record the thread's model at the moment you rate.

## "When I finish a thread"

The section is always there while the switch is on, so you can rate at any point. Typically that's when you settle a thread. Hooking into the Settle action would mean editing official sidebar code for little gain.

## Design

- `apps/web/src/my-features/scorecard/` (`scores.ts`, `RateThreadSection.tsx`, `ScorecardTable.tsx`). No server or official-file changes beyond the existing sections hook.

## Not now

- Syncing ratings across devices.
- Asking for a rating automatically on Settle.
