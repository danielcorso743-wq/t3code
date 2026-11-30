# Compare mode

Feature 12. Switch id: `compare-mode`.

## Does T3 Code already do this?

Half of it. T3 Code already sends one prompt to several models: in a new thread, **Shift-click two or more models** in the model picker. Sending starts one thread per model, each in its own worktree (Git projects, web and desktop). What's missing is seeing them as a group and keeping the winner, so this feature adds only that part.

## What it does

A **Compare models** section in a chat's details panel:

- In a thread from a multi-model send, it lists the other models' threads (Open jumps to each) and says which model this thread used.
- **Keep this one** asks for confirmation, then archives the other threads, using T3 Code's normal archive with its Undo toast. They can be restored in Settings → Archive. A thread that's still working can't be archived, and the section says so.
- In any other thread, it shows a one-line tip on how to start a comparison.

Keeping a result doesn't merge anything. Its changes live in that thread's worktree; use its Git controls (Commit, push & PR) to bring them in.

## How it finds the group

Threads in the same project created within 3 seconds of each other. A multi-model send creates them milliseconds apart (measured: 2 ms), which people never do by hand. Thread data has no "same send" link to use instead.

## Design

- `apps/web/src/my-features/compare/` (`compareSiblings.ts`, `CompareSection.tsx`), using `useThreadActions().archiveThread`. No official files changed.

## Not now

- A true side-by-side split view of two threads.
- Merging the kept thread's branch automatically.
