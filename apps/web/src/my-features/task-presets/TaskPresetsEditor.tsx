/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { RuntimeMode } from "@t3tools/contracts";
import { useMessages } from "gt-react";

import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Textarea } from "../../components/ui/textarea";
import { runtimeModeConfig, runtimeModeOptions } from "../../components/chat/runtimeModeConfig";
import { type TaskPreset, useTaskPresets } from "./presets";

const KEEP = "keep";

const nextPresetId = (presets: ReadonlyArray<TaskPreset>) => {
  let n = presets.length + 1;
  while (presets.some((preset) => preset.id === `custom-${n}`)) n += 1;
  return `custom-${n}`;
};
const EFFORTS = ["low", "medium", "high", "max"] as const;

function ChoiceSelect({
  label,
  value,
  choices,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly choices: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  readonly onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={(next) => next !== null && onChange(next)}>
      <SelectTrigger size="sm" aria-label={label}>
        <SelectValue>
          {(current: string) => choices.find((choice) => choice.value === current)?.label}
        </SelectValue>
      </SelectTrigger>
      <SelectPopup alignItemWithTrigger={false}>
        {choices.map((choice) => (
          <SelectItem key={choice.value} hideIndicator value={choice.value}>
            {choice.label}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}

/** Edits the task presets, shown under the Task presets switch. */
export function TaskPresetsEditor() {
  const { presets, setPresets, resetPresets } = useTaskPresets();
  const m = useMessages();
  const update = (id: string, patch: Partial<TaskPreset>) =>
    setPresets(presets.map((preset) => (preset.id === id ? { ...preset, ...patch } : preset)));

  return (
    <div className="mt-3 space-y-3" data-testid="my-features-task-presets-editor">
      {presets.map((preset) => (
        <fieldset key={preset.id} className="space-y-2 rounded-lg border border-border p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs">
              Button name
              <Input
                size="sm"
                value={preset.label}
                onChange={(event) => update(preset.id, { label: event.target.value })}
              />
            </label>
            <label className="text-xs">
              Model (a name like sonnet, or empty to keep the current one)
              <Input
                size="sm"
                value={preset.model ?? ""}
                onChange={(event) =>
                  update(preset.id, {
                    model: event.target.value.trim() === "" ? null : event.target.value,
                    instanceId: null,
                  })
                }
              />
            </label>
            <div className="text-xs">
              Effort
              <ChoiceSelect
                label={`${preset.label} effort`}
                value={preset.effort ?? KEEP}
                choices={[
                  { value: KEEP, label: "Keep current" },
                  ...EFFORTS.map((effort) => ({ value: effort, label: effort })),
                ]}
                onChange={(value) => update(preset.id, { effort: value === KEEP ? null : value })}
              />
            </div>
            <div className="text-xs">
              Permissions
              <ChoiceSelect
                label={`${preset.label} permissions`}
                value={preset.runtimeMode ?? KEEP}
                choices={[
                  { value: KEEP, label: "Keep current" },
                  ...runtimeModeOptions.map((mode) => ({
                    value: mode,
                    label: m(runtimeModeConfig[mode].label),
                  })),
                ]}
                onChange={(value) =>
                  update(preset.id, {
                    runtimeMode: value === KEEP ? null : (value as RuntimeMode),
                  })
                }
              />
            </div>
          </div>
          <label className="block text-xs">
            Prompt template ({"{task}"} is replaced by what you typed)
            <Textarea
              rows={3}
              value={preset.template}
              onChange={(event) => update(preset.id, { template: event.target.value })}
            />
          </label>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => setPresets(presets.filter((item) => item.id !== preset.id))}
          >
            Remove {preset.label || "preset"}
          </Button>
        </fieldset>
      ))}
      <div className="flex gap-2">
        <Button
          size="xs"
          variant="outline"
          onClick={() =>
            setPresets([
              ...presets,
              {
                id: nextPresetId(presets),
                label: "New preset",
                instanceId: null,
                model: null,
                effort: null,
                runtimeMode: null,
                template: "{task}",
              },
            ])
          }
        >
          Add preset
        </Button>
        <Button size="xs" variant="ghost" onClick={resetPresets}>
          Reset to defaults
        </Button>
      </div>
    </div>
  );
}
