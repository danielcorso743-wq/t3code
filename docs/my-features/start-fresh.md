# Start fresh

Feature 15. Switch id: `start-fresh`.

## Does T3 Code already do this?

Mostly yes, so I adapted it instead of rebuilding it. T3 Code already has three related things:

- **Compact (`/compact`):** the agent sums up the conversation so far and keeps going in the same thread. That's the "summary, then carry on" I proposed, minus a new thread, and it saves usage the same way.
- **Fresh session (`/clear`):** the next message starts with a clean memory in the same thread.
- **A compact offer** when you come back to a thread after a long break.

What's missing for a beginner is knowing these exist and when to use them. Both are slash commands you have to know about.

## What it does

When the open thread's memory (its context window) is 60%+ full, a note appears above the chat box. It says how full the memory is and why that costs more, and offers:

- **Shrink memory**: runs T3 Code's own compact.
- **Start fresh**: arms T3 Code's own fresh session. T3 Code then shows its own "Your next message starts a fresh session" banner, with an undo.
- **Not now**: hides the note for that thread until the app reloads.

Each button only shows when T3 Code allows that action at the moment. For example, compact isn't possible while a turn is running.

The note sits below the 80% Usage warnings threshold, so it shows up before sends start getting interrupted.

## Design

- `apps/web/src/my-features/start-fresh/StartFreshNudge.tsx`, rendered by `MyFeaturesComposerBar`.
- Official files (marked `MY-FEATURES:`):
  - `ChatView.tsx` passes the memory percentage it already computes into the composer, as one new optional prop.
  - `ChatComposer.tsx` passes its existing compact and fresh-session handlers, and whether a fresh session is already armed.
- Nothing new on the server. It reuses T3 Code's own actions.

## Not now

- A new thread seeded with a written summary. Compact covers the same need without leaving the thread.
- A setting for the 60% threshold.
