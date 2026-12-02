# Spending meter

Feature 16. Switch id: `spending-meter`.

## Does T3 Code already do this?

Partly. T3 Code already reads each provider's usage limits, such as Claude's 5-hour and weekly ones. It shows them in three places, but none of them stays on screen while you work:

- the usage rows in a thread's details panel
- the `/usage-limits` banner, on demand
- the Usage page

## What it does

A small meter at the right end of the row above the chat box:

- **Contents:** the gauge icon, then for each limit that applies to the selected model its name, a thin bar and the percentage used.
- **Colours:** the bar turns amber from 80% and red from 90%, the same cut-offs as T3 Code's own usage card.
- **Hover** shows when each limit resets. **Click** opens the Usage page.
- **No data:** if the provider reports no limits (for example the Replay test provider) it says "No usage data". If it can't read them, it says "Usage" and the hover gives T3 Code's own explanation, such as "Allow usage access…".

## Design

- `apps/web/src/my-features/spending-meter/`:
  - `meterWindows.ts`: picks the limits that apply right now (same filtering as the usage warnings), with tests.
  - `SpendingMeter.tsx`: the meter.
- **Data:** the official `resolveThreadDetailsLimits`, the same function the details panel uses, so the numbers always match. Its inputs are the composer's own `providerStatuses` and `selectedModel`, plus the environment's `usageLimitSources`.
- **Official file:** `ChatComposer.tsx` now also passes `meter={{ providers, model }}` to my composer bar, under the existing `MY-FEATURES:` comment.
- **Performance:** no new requests. It re-renders at most once a minute (`useNowMinute`) or when the provider data changes.

## Not now

- Spending in dollars. Providers report percentages of plan limits, not money.
- A meter in the sidebar or title bar.
