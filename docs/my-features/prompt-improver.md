# Prompt improver

Feature 9. Switch id: `prompt-improver`.

## Does T3 Code already do this?

No. Prompt suggestions (Labs) suggest a next message; nothing rewrites what you typed.

## What it does

An **Improve prompt** button in the row above the chat box, next to the task presets if those are on. Press it after typing a rough request:

1. Your text goes to T3 Code's text-generation model, which writes a clearer version. It keeps your intent, doesn't invent requirements, and asks the agent to check with you on anything ambiguous.
2. The improved version appears in a card above the chat box with **Use improved** and **Keep original**.
3. Nothing is sent. Use improved replaces the text in the chat box; Keep original closes the card.

## Design

- An `improvePrompt` job on `myFeatures.ai` (server: `buildImprovePromptPrompt` in `apps/server/src/my-features/myFeaturesAi.ts`).
- `apps/web/src/my-features/MyFeaturesComposerBar.tsx` now holds the whole row above the composer (task presets and the improver). The one-line `ChatComposer.tsx` edit renders it instead of the preset bar alone.

## Not now

- Editing the improved version inside the card. Use it, then edit in the chat box.
