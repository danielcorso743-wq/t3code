# Handoff

The current state of my fork's custom features. Read [ROADMAP.md](ROADMAP.md) first.

## Done

- **1. My Features page**: Settings → My Features, with one switch per feature, all off by default.
  - Registry: `apps/web/src/my-features/registry.ts`
  - Helper: `useMyFeature(id)` / `isMyFeatureEnabled(id)` in `apps/web/src/my-features/useMyFeature.ts`
  - Switches are saved per device and per browser (local storage key `t3code:my-features`).

## Next

- 2. Sync with official

## Check by hand

- Nothing new.
