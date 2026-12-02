# Dock launcher

Feature 13. No in-app switch: it's a small app that lives next to the code, not inside T3 Code.

## Does T3 Code already do this?

No. `vp run dev:desktop` has to run in a Terminal that stays open:

- Closing that Terminal crashes the app with "write EIO", because its log output has nowhere to go.
- Quitting the app with Cmd+Q leaves the dev runner, Vite and the server running in the background. The dev Electron script only restarts or stops the window; it never exits on a normal quit. The next start then fails with "Another dev runner already uses ~/.t3/dev".

## What it does

`T3 Code (Mine).app`, built into the repo folder and dragged to the Dock by you.

On click:

1. **Already open?** It brings the window to the front.
2. **Leftover background copy with no window?** It asks "Stop it and start fresh?" first.
3. **Something new to install?** If `pnpm-lock.yaml` changed since the last start (say, after a sync), it runs `vp i` first.
4. **Start:** it runs `node scripts/dev-runner.ts dev:desktop` (what `vp run dev:desktop` runs). Output goes to `.t3/launcher.log` instead of a Terminal, so there's no EIO.
5. **Quit:** when you quit the window with Cmd+Q, it waits a few seconds (the window also closes briefly while the code rebuilds) and then stops the dev runner, which stops everything it started.

Problems come up as a macOS dialog that points to the log.

## Design

- `my-features-launcher/launcher.mjs`: the steps above. Pure decisions live in `launcherLogic.mjs`, with tests.
- `my-features-launcher/build-app.mjs`: writes the `.app` with three things:
  - a bash script with today's `node` and `vp` paths baked in, because apps opened from Finder don't load your shell's PATH
  - an `Info.plist`, hidden from the Dock itself (`LSUIElement`), since the T3 Code (Dev) window shows its own icon
  - the dev app's icon
- The `.app` is ignored via `.git/info/exclude`, a local-only file, so no official file changes.
- It only stops processes it started, or the exact dev runner recorded in `~/.t3/dev/dev-runner-owner.txt` (after checking it is this repo's `dev-runner.ts dev:desktop`, and only after you click Stop).

## Not now

- An "Update" step built into the launcher. Feature 14 does updates.
- Running the web version instead of desktop.
