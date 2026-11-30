# Task presets

Feature 5. Switch id: `task-presets`.

## Does T3 Code already do this?

No. There are prompt suggestions and slash commands, but nothing sets the model, effort and permissions together, or inserts a template.

Also: T3 Code has no working "plan mode". The draft has an interaction-mode field, but every send resets it to default. So the Plan preset works through its prompt (plan only, change nothing yet) plus the "ask before changes" permission.

## What it does

With the switch on, a row of buttons sits above the chat box: **Plan, Build, Quick fix, Review, Explain**. One click:

1. Picks the preset's model, if one is set.
2. Sets the reasoning effort, if the model offers that level.
3. Sets the permission mode (clamped to what the provider supports).
4. Puts the preset's prompt template in the chat box. `{task}` is replaced by whatever you'd already typed.

Nothing is sent. You review, then press send.

## Editable

Settings → My Features → under the Task presets switch. Each preset has a name, a model ("keep current" or a specific one), an effort, a permission mode and a template. There's also a "Reset to defaults" button. Saved per device.

## Defaults

The defaults follow my model rules: Fable for planning, Sonnet for routine work, a small model for explaining. They pick models by name ("fable", "sonnet", "haiku") from whatever your providers list. If no model matches, they keep the current one.

## Design

- `apps/web/src/my-features/task-presets/` holds the presets (schema, defaults, local storage), the bar and the editor.
- One official edit in `ChatComposer.tsx` renders the bar and passes the composer's own model-pick and permission handlers, so presets behave exactly like using the pickers by hand.

## Not now

- Presets per project.
- A real plan mode (it would need changing how sends work).
