# Chat app tabs

Feature 8. Switch id: `chat-app-tabs`.

## Does T3 Code already do this?

Mostly the building blocks. The built-in browser already has **browser profiles**, and each profile keeps its own cookies and sign-ins. You can open a tab in a chosen profile from the browser panel's "+" menu. What was missing is a one-click launcher with a ready-made profile per chat app.

## What it does

A **Chat apps** section in a chat's details panel with four buttons: **Claude, ChatGPT, Gemini, Grok**.

Each button opens that site as a tab in the browser panel, in its own profile with a fixed id (for example `my-features-chat-claude`). That means:

- Each site keeps a separate sign-in, so two Google accounts don't clash.
- The profile is created on first use. Clicking again reuses the already-open tab.
- The profiles are ordinary browser profiles: rename, clear or remove them in Settings → Browser (desktop).
- They count toward the 24-profile limit. If the limit is reached, it says so.

## Surfaces

- **Desktop**: a real browser window per tab. Sites behave like in Chrome.
- **Web** (`t3` / app.t3.codes): only if the server offers its headless "server browser". Sign-ins then live on the server, and Cloudflare/Google bot checks are likely. I saw Cloudflare's "verify you are human" on claude.ai in testing.
- **Mobile**: not supported. The mobile app has no profile picker for launching these.

## Design

- `apps/web/src/my-features/chat-apps/ChatAppsSection.tsx`, using `openUrlInPreview(..., profileId)` and `updateClientSettings({ browserProfiles })`. No official files changed. It lives in the same thread-details sections as features 2, 3 and 7.

## Not now

- A launcher inside the browser panel's own "+" menu.
