# Usage warnings

Feature 6. Switch id: `usage-warnings`.

## Does T3 Code already do this?

Partly. T3 Code shows usage limits and the context gauge, and it handles a limit once it's fully used up. Nothing warns before a send that's likely to be expensive.

## What it does

When you press send, it checks three things:

- **Expensive model**: the model name contains "fable" or "opus". Model metadata has no prices, so this goes by name.
- **Huge context**: the thread's context is at least 80% full, so each message resends a lot.
- **Near a limit**: any usage window for this provider and model is at least 80% used and hasn't reset yet.

If any match, a dialog explains why in plain English and offers:

- **Switch to <cheaper model>** (Sonnet, or Haiku if already on Sonnet, from the same provider). It switches without sending; press send again.
- **Send anyway**. For the rest of the visit, the expensive-model reason isn't repeated for that model. The other reasons are.
- **Cancel**.

Edits of queued messages, preview annotations and background sends are never interrupted.

## Design

- Logic (pure, unit-tested): `apps/web/src/my-features/usage-warnings/usageWarning.ts`.
- `useUsageWarningGate` returns a `beforeSend` check (undefined while the switch is off) and the dialog's state.
- Official edits (marked `MY-FEATURES:`):
  - `useComposerSend.ts`: one optional `beforeSend` input, awaited right after the existing "stranded thread context" check. When it's undefined, nothing changes.
  - `ChatView.tsx`: creates the gate, passes `beforeSend`, and renders the dialog.

## Not now

- Changing the thresholds or patterns in settings.
- Sending automatically after switching models.
