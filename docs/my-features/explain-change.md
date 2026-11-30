# Explain this change

Feature 4. Switch id: `explain-change`.

## Does T3 Code already do this?

No. T3 Code generates commit messages, PR descriptions and thread titles with a small model, but nothing explains a single turn's changes.

## What it does

Under an assistant reply whose turn changed files, an **Explain this change** button. It asks a cheap model for a short plain-English note:

- **What changed**: which parts of the project, in everyday words
- **Why**: based on what you asked and what the agent said
- **What to test**: two or three things to click or try
- **Risk**: Low, Medium or High, with one reason

It only runs when you press the button, so nothing is spent on turns you don't need explained.

## Model

It uses the model set as T3 Code's text-generation model (Settings → Providers), the same small model that writes commit messages. T3 Code's usual fallbacks apply.

## Design

- One general server action, `myFeatures.ai`, with a list of jobs (`explainTurn` for now). Later features (prompt improver, second opinion, compare) add jobs here without touching official files again. It needs the orchestration-operate permission, because it spends model usage.
- `explainTurn` reads the turn's diff (`CheckpointDiffQuery.getTurnDiff`, from turn n−1 to n) and that run's user and assistant messages, trims them to fit, and calls the text-generation router.
- It reuses the router's `generateTranscriptionPostProcessing` operation: it takes a raw prompt and returns plain text, so no provider code changes. (Its only transcription-specific part is a log label on Codex.)
- Server: `apps/server/src/my-features/myFeaturesAi.ts`. Web: `apps/web/src/my-features/explain/`.

## Official files touched (marked `MY-FEATURES:`)

- `packages/contracts/src/rpc.ts`, `clientRpcPermissions.ts`
- `apps/server/src/observability/RpcInstrumentation.ts`, `apps/server/src/ws.ts`
- One line in the assistant message row that renders the button

## Not now

- Explaining automatically after every turn (it would spend usage on every turn).
- Saving explanations between visits.
