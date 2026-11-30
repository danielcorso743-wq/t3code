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
] as const satisfies ReadonlyArray<MyFeature>;

export type MyFeatureId = (typeof MY_FEATURES)[number]["id"];
