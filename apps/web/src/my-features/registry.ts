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
] as const satisfies ReadonlyArray<MyFeature>;

export type MyFeatureId = (typeof MY_FEATURES)[number]["id"];
