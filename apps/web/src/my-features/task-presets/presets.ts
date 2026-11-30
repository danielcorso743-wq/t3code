/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { ProviderInstanceId, ServerProviderModel } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import type { ProviderInstanceEntry } from "../../providerInstances";

const RuntimeModeSchema = Schema.Literals([
  "approval-required",
  "auto-accept-edits",
  "auto",
  "full-access",
]);

export const TaskPresetSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  /** A specific provider instance, or null to search every provider for `model`. */
  instanceId: Schema.NullOr(Schema.String),
  /** An exact model slug, or a word to look for in model names ("sonnet"). Null keeps the current model. */
  model: Schema.NullOr(Schema.String),
  effort: Schema.NullOr(Schema.String),
  runtimeMode: Schema.NullOr(RuntimeModeSchema),
  template: Schema.String,
});
export type TaskPreset = typeof TaskPresetSchema.Type;

const PresetsSchema = Schema.Array(TaskPresetSchema);

const DEFAULT_TASK_PRESETS: ReadonlyArray<TaskPreset> = [
  {
    id: "plan",
    label: "Plan",
    instanceId: null,
    model: "fable",
    effort: "high",
    runtimeMode: "approval-required",
    template:
      "Make a plan first and don't change any files yet.\n\nTask: {task}\n\nExplain the plan in plain English: the steps, which files change, the risks, and what I should test. Wait for my OK before building.",
  },
  {
    id: "build",
    label: "Build",
    instanceId: null,
    model: "sonnet",
    effort: "medium",
    runtimeMode: "auto-accept-edits",
    template:
      "Build this in small steps, with a commit after each step that works.\n\nTask: {task}\n\nRun the relevant checks and tests, then tell me in plain English what changed and what to test.",
  },
  {
    id: "quick-fix",
    label: "Quick fix",
    instanceId: null,
    model: "sonnet",
    effort: "low",
    runtimeMode: "auto-accept-edits",
    template: "Make the smallest change that fixes this, then tell me what you changed.\n\n{task}",
  },
  {
    id: "review",
    label: "Review",
    instanceId: null,
    model: "sonnet",
    effort: "high",
    runtimeMode: "approval-required",
    template:
      "Review the recent changes without editing anything. List real bugs and risks first, most serious first, then smaller suggestions. Explain each in plain English.\n\n{task}",
  },
  {
    id: "explain",
    label: "Explain",
    instanceId: null,
    model: "haiku",
    effort: "low",
    runtimeMode: "approval-required",
    template: "Explain this in plain English for a beginner, without changing any files.\n\n{task}",
  },
];

const STORAGE_KEY = "t3code:my-features:task-presets";

export function useTaskPresets() {
  const [presets, setPresets] = useLocalStorage(STORAGE_KEY, DEFAULT_TASK_PRESETS, PresetsSchema);
  return {
    presets,
    setPresets,
    resetPresets: () => setPresets(DEFAULT_TASK_PRESETS),
  };
}

const matchesHint = (model: ServerProviderModel, hint: string) => {
  const needle = hint.toLowerCase();
  return (
    model.slug.toLowerCase() === needle ||
    model.slug.toLowerCase().includes(needle) ||
    model.name.toLowerCase().includes(needle)
  );
};

/** The provider and model a preset asks for, preferring the provider already in use. */
export function resolvePresetModel(
  preset: TaskPreset,
  entries: ReadonlyArray<ProviderInstanceEntry>,
  currentInstanceId: ProviderInstanceId,
): { readonly entry: ProviderInstanceEntry; readonly model: ServerProviderModel } | null {
  const hint = preset.model;
  if (hint === null) return null;
  const usable = entries.filter((entry) => entry.enabled && entry.isAvailable);
  const candidates =
    preset.instanceId !== null
      ? usable.filter((entry) => entry.instanceId === preset.instanceId)
      : [
          ...usable.filter((entry) => entry.instanceId === currentInstanceId),
          ...usable.filter((entry) => entry.instanceId !== currentInstanceId),
        ];
  for (const entry of candidates) {
    const live = entry.models.filter((model) => !model.isLegacy);
    const exact = live.find((model) => model.slug === hint);
    const model = exact ?? live.find((candidate) => matchesHint(candidate, hint));
    if (model) return { entry, model };
  }
  return null;
}

/** The model's reasoning option and the choice matching `effort`, if it offers one. */
export function resolvePresetEffort(model: ServerProviderModel, effort: string | null) {
  if (effort === null) return null;
  const descriptor = model.capabilities?.optionDescriptors?.find(
    (candidate) =>
      candidate.type === "select" && (candidate.role === "reasoning" || candidate.id === "effort"),
  );
  if (descriptor === undefined || descriptor.type !== "select") return null;
  const choice = descriptor.options.find(
    (option) => option.id === effort || option.label.toLowerCase() === effort.toLowerCase(),
  );
  return choice ? { id: descriptor.id, value: choice.id } : null;
}

export const applyTemplate = (template: string, typed: string) =>
  template.includes("{task}")
    ? template.replaceAll("{task}", typed.trim())
    : typed.trim() === ""
      ? template
      : `${template}\n\n${typed.trim()}`;
