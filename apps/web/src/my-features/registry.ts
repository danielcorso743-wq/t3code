/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
/** Every custom feature in this fork. Each one is OFF until switched on in Settings → My Features. */
export interface MyFeature {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly changes: string;
}

export const MY_FEATURES = [
  {
    id: "hello-from-my-fork",
    name: "Hello from my fork",
    description: "An example switch to show that My Features works.",
    changes: "Shows a small greeting at the top of this page. Nothing else changes.",
  },
  {
    id: "sync-with-official",
    name: "Sync with official",
    description: "See how far behind the official T3 Code your fork is, and pull in the updates.",
    changes:
      "Adds a Sync with official section to a chat's details panel for repos with an upstream remote. Sync now makes a backup branch, then merges upstream/main into my-features; on a clash it undoes the merge and explains. It never pushes.",
  },
  {
    id: "git-panel",
    name: "Plain-English Git panel",
    description:
      "Your branch, unsaved changes and last save point in plain words, with simple buttons.",
    changes:
      "Adds a My Git section to a chat's details panel with Save point, Try something risky (new branch), Go back to last save point (asks first) and Back up to GitHub (never forced).",
  },
  {
    id: "explain-change",
    name: "Explain this change",
    description:
      "A plain-English note on what an AI turn changed, why, what to test and how risky it is.",
    changes:
      "Adds an Explain this change button under replies whose turn changed files. It runs only when pressed, using your text-generation model (Settings → Providers).",
  },
  {
    id: "task-presets",
    name: "Task presets",
    description:
      "Plan, Build, Quick fix, Review and Explain buttons that set up the chat box in one click.",
    changes:
      "Adds a row of buttons above the chat box. Each sets the model, effort and permission mode and fills in a prompt template; nothing is sent until you press send. Edit them below.",
  },
  {
    id: "usage-warnings",
    name: "Usage warnings",
    description: "Warns before a send that could eat your usage, and offers a cheaper model.",
    changes:
      "When you press send with Fable or Opus, a thread whose memory is 80%+ full, or a usage limit 80%+ used, a dialog explains why and offers Switch to a cheaper model, Send anyway or Cancel.",
  },
  {
    id: "second-opinion",
    name: "Second opinion",
    description: "Ask a different model to critically review a thread's plan and changes.",
    changes:
      "Adds a Second opinion section to a chat's details panel. Pick a reviewer model; it reads the latest plan (or reply) and all changes so far, and answers with a verdict, risks and suggestions. It can't edit anything.",
  },
  {
    id: "chat-app-tabs",
    name: "Chat app tabs",
    description: "Open Claude, ChatGPT, Gemini and Grok as browser tabs inside T3 Code.",
    changes:
      "Adds a Chat apps section to a chat's details panel. Each button opens that site in the built-in browser with its own browser profile, so each keeps a separate sign-in. The profiles show up in Settings → Browser.",
  },
  {
    id: "prompt-improver",
    name: "Prompt improver",
    description: "Turns a rough request into a clear prompt; you choose which version to keep.",
    changes:
      "Adds an Improve prompt button above the chat box. It rewrites what you typed with your text-generation model and shows the result with Use improved / Keep original. Nothing is sent.",
  },
  {
    id: "model-scorecard",
    name: "Model scorecard",
    description: "Rate threads 👍/👎 with a task type, and see which models do best at what.",
    changes:
      "Adds a 'How did this thread go?' section to a chat's details panel, and a scorecard table below this switch. Ratings are saved on this device.",
  },
  {
    id: "compare-mode",
    name: "Compare mode",
    description: "Compare one prompt across models and keep the better result.",
    changes:
      "Adds a Compare models section to a chat's details panel. It lists the sibling threads from a multi-model send (Shift-click models in a new thread) with Open buttons, and Keep this one archives the others (restorable in Settings → Archive).",
  },
  {
    id: "update-my-version",
    name: "Update my version",
    description:
      "See when official T3 Code updates are waiting, and bring them in with one button.",
    changes:
      "Shows how many official updates are waiting, below this switch and as a small notice above the chat box (checked at most every 6 hours). Update now makes a backup branch, then merges the official updates into my-features in the code folder this app runs from. Afterwards, quit and reopen from the Dock icon. It never pushes.",
  },
  {
    id: "start-fresh",
    name: "Start fresh",
    description:
      "When a thread gets long, offers to shrink its memory or start fresh, to save usage.",
    changes:
      "Once a thread's memory is 60%+ full, a note above the chat box offers T3 Code's own Shrink memory (compact: sums up the conversation and keeps going) and Start fresh (the next message starts with a clean memory). Not now hides it for that thread.",
  },
  {
    id: "spending-meter",
    name: "Spending meter",
    description: "An always-visible meter of how much of your usage limits you've used.",
    changes:
      "Adds a small meter above the chat box for the selected model: each limit (such as the 5-hour and weekly ones) with a bar and the percentage used, amber from 80% and red from 90%. Hover for reset times; click to open the Usage page. Uses the same numbers as T3 Code's own usage card.",
  },
] as const satisfies ReadonlyArray<MyFeature>;

export type MyFeatureId = (typeof MY_FEATURES)[number]["id"];
