# Update my version

Feature 14. Switch id: `update-my-version`.

## Does T3 Code already do this?

No. T3 Code's own updater downloads the official app. In a dev copy it's off, and if it ran it would replace the fork. Sync with official (feature 2) can already merge official updates, but only inside a thread whose project is the fork's code folder. You also have to think to look there.

## What it does

- **Settings → My Features**, below the switch:
  - "N official updates waiting", **Update now** (asks first) and **Check again**.
  - Update now does the same as Sync now: a backup branch first, then the merge. On a clash it undoes the merge and gives a prompt for an agent. It never pushes.
  - It always works on the code folder this app runs from, with no project to pick.
  - Afterwards it says to quit (Cmd+Q) and reopen from the Dock icon (feature 13), which runs `vp i` when dependencies changed. That message stays until you click **Got it**, even if the app reloads.
- **Above the chat box**, a small "N official updates waiting" link to that card. It checks GitHub at most every 6 hours, and the answer is saved on this device.
- **A packaged app** (not run from a code folder) says updating only works from the code folder.

## Design

- **Server:** `myFeatures.gitInfo` now accepts no `cwd`, meaning "the checkout this server runs from".
  - The server finds it with `git rev-parse --show-toplevel` from its own folder.
  - The answer includes `cwd`, so Update now calls the existing `myFeatures.gitAction` with a real path.
  - That keeps the "no agent is working there" check in `ws.ts`. No official file changed.
- **Web** (`apps/web/src/my-features/update/`):
  - `officialUpdates.ts`: the saved check, plus the "every 6 hours" checker.
  - `UpdateMyVersionCard.tsx`: the Settings card.
  - `OfficialUpdatesNotice.tsx`: the link above the chat box, in `MyFeaturesComposerBar`.

## Not now

- Restarting automatically. The web page can't restart the dev app; the Dock icon does the install-and-restart part.
- Pushing the updated `my-features` to GitHub. Use Back up to GitHub in My Git.
