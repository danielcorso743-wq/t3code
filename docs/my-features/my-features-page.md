# My Features settings page

Feature 1 of my fork. It's the home for every other custom feature's on/off switch.

## Goal

A "My Features" page in Settings that lists every custom feature with an on/off switch, a one-line description and a short note on what it changes. Switches are remembered after a restart and are all OFF by default. With every switch off, the app behaves exactly like official T3 Code.

## Design

- **Registry:** `apps/web/src/my-features/registry.ts` is the one file where every custom feature is declared (`id`, `name`, `description`, `changes`).
- **Helper:** `apps/web/src/my-features/useMyFeature.ts`
  - `useMyFeature(id)` for React components
  - `isMyFeatureEnabled(id)` for plain code
- **Saving:** switches are stored in the browser's local storage under one key (`t3code:my-features`) with the existing `useLocalStorage` helper. Missing means OFF. This keeps the official settings system and server untouched.
  - Trade-off: switches are remembered per device and per browser (desktop and web are remembered separately). That's fine for now.
- **Page:** `apps/web/src/my-features/MyFeaturesSettingsPanel.tsx`, served at `/settings/my-features` through a new route file.
- **Example feature:** "Hello from my fork". When on, it shows a small greeting at the top of the My Features page itself, so it can't affect anything else.

## Official files touched (marked `MY-FEATURES:`)

- `apps/web/src/components/settings/settingsSearch.ts`: page path, label and nav entry
- `apps/web/src/components/settings/SettingsSidebarNav.tsx`: nav icon
- `apps/web/src/routeTree.gen.ts`: generated automatically from the new route file

## Out of scope

- Mobile app and translations (web and desktop only)
- Server-side switches (add them when a feature needs one)

## Steps

1. Registry and helper.
2. Settings page and route; add it to the settings nav.
3. Run `vp run check:changed`, then test by hand in the dev app.
