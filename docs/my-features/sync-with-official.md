# Sync with official

Feature 2. Switch id: `sync-with-official`.

## Does T3 Code already do this?

No. T3 Code can pull a branch's own tracking remote, but it doesn't know about a second `upstream` remote. It also has no merge, backup-branch or merge-abort operations.

## What it does

With the switch on, the thread details panel (right side of a chat) shows a **Sync with official** section for any repo that has an `upstream` remote. The section shows:

- how many official updates (`upstream/main`) the current branch is missing, and how many of my own save points it has on top
- a **Check** button (fetches `upstream`) and a **Sync now** button

Sync now runs on the server, in order:

1. It refuses unless the branch is `my-features`, there are no unsaved changes, and no agent is working in that checkout.
2. Fetch `upstream main`. If nothing is new, it says so and stops.
3. Make a backup branch `backup/my-features-<date-time>`.
4. Run `git merge --no-edit upstream/main`.
5. On a conflict: list the conflicting files, run `git merge --abort` so nothing is left half-merged, and explain in plain English (with a ready-made prompt to ask an agent to do the merge).

It never pushes. Backing up to GitHub is a separate, normal push, never forced.

## Design

- One new server action pair, shared with feature 3 (Git panel):
  - `myFeatures.gitInfo` (read; can fetch upstream)
  - `myFeatures.gitAction` (a fixed list of operations, never arbitrary git arguments)
- Both need the source-control write permission. Schemas live in `packages/contracts/src/myFeatures.ts`; server code lives in `apps/server/src/my-features/`.
- Web: `apps/web/src/my-features/sync/`. The section renders nothing while the switch is off, so the panel is unchanged.

## Official files touched (each marked `MY-FEATURES:`)

- `packages/contracts/src/rpc.ts` (method names, definitions, group)
- `packages/contracts/src/index.ts` (export)
- `packages/contracts/src/clientRpcPermissions.ts` (scope)
- `apps/server/src/observability/RpcInstrumentation.ts` (metric category)
- `apps/server/src/ws.ts` (handlers)
- `apps/web/src/components/chat/ThreadDetailsPanel.tsx` (one line that renders the section)

## Not now

- Also fast-forwarding local `main` to `upstream/main`.
- Resolving conflicts automatically. It hands off to an agent instead.
