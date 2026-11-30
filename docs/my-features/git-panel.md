# Plain-English Git panel

Feature 3. Switch id: `git-panel`.

## Does T3 Code already do this?

Partly. The thread details panel already has a branch picker, a Changes row and a "Push & create PR" menu. They use Git terms, and there's no way to go back to the last commit. This feature adds a plain-English version next to them rather than changing them.

## What it does

A **My Git** section in a chat's details panel (above Sync with official), showing:

- "You're on branch X"
- unsaved changes: how many files, with the list
- the last save point: its message and how long ago

It has four buttons:

- **Save point**: asks for a short note, then commits every change.
- **Try something risky**: asks for a name, then makes a new branch and switches to it. Unsaved changes come along.
- **Go back to last save point**: confirms first and lists what will be thrown away, then runs `git reset --hard` + `git clean -fd`. Ignored files (like `.env` and `node_modules`) are kept.
- **Back up to GitHub**: a normal `git push` (sets the upstream the first time). Never forced.

Guard: when the repo has an `upstream` remote (a fork) and the branch is `main`, Save point and Back up refuse. In a fork, `main` mirrors the official repo.

## Design

- Extends feature 2's server action (`apps/server/src/my-features/myFeaturesGit.ts`) with operations `savePoint`, `newBranch`, `goBack` and `backup`. Info gains `changes` and `lastSavePoint`.
- Only my own files change. The official files were already touched by feature 2.
- Web: `apps/web/src/my-features/git-panel/`.

## Not now

- Choosing which files go into a save point (it always saves all).
- Pulling from GitHub. Sync with official covers official updates.
