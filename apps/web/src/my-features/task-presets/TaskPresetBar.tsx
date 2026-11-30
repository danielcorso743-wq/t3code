import type { ProviderInstanceId, RuntimeMode } from "@t3tools/contracts";
import { useRef } from "react";

import { resolveCompatibleRuntimeMode } from "../../components/chat/runtimeModeConfig";
import { useApplyThreadModelPick } from "../../components/chat/useApplyThreadModelPick";
import { Button } from "../../components/ui/button";
import { type ComposerThreadTarget, useComposerDraftStore } from "../../composerDraftStore";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { useMyFeature } from "../useMyFeature";
import {
  applyTemplate,
  resolvePresetEffort,
  resolvePresetModel,
  type TaskPreset,
  useTaskPresets,
} from "./presets";

export interface TaskPresetBarProps {
  readonly composerDraftTarget: ComposerThreadTarget;
  readonly providerInstanceEntries: ReadonlyArray<ProviderInstanceEntry>;
  readonly selectedInstanceId: ProviderInstanceId;
  readonly onProviderModelSelect: (
    instanceId: ProviderInstanceId,
    model: string,
    options?: { focusComposer?: boolean },
  ) => void;
  readonly handleRuntimeModeChange: (mode: RuntimeMode) => void;
  readonly editPrompt: (edit: (prompt: string) => string) => void;
}

/** One-click task setups above the composer. Renders nothing while the switch is off. */
export function TaskPresetBar(props: TaskPresetBarProps) {
  if (!useMyFeature("task-presets")) return null;
  return <Bar {...props} />;
}

function Bar(props: TaskPresetBarProps) {
  const { presets } = useTaskPresets();
  const applyThreadModelPick = useApplyThreadModelPick();
  // Switching presets swaps the template around what was typed, instead of nesting templates.
  const lastApplied = useRef<{ readonly result: string; readonly typed: string } | null>(null);

  const apply = (preset: TaskPreset) => {
    const target = props.composerDraftTarget;
    const resolved = resolvePresetModel(
      preset,
      props.providerInstanceEntries,
      props.selectedInstanceId,
    );
    const entry =
      resolved?.entry ??
      props.providerInstanceEntries.find((item) => item.instanceId === props.selectedInstanceId);
    if (resolved) {
      props.onProviderModelSelect(resolved.entry.instanceId, resolved.model.slug, {
        focusComposer: false,
      });
      const effort = resolvePresetEffort(resolved.model, preset.effort);
      if (effort) {
        const store = useComposerDraftStore.getState();
        const current =
          store.getComposerDraft(target)?.modelSelectionByProvider[resolved.entry.instanceId]
            ?.options ?? [];
        store.setProviderModelOptions(
          target,
          resolved.entry.driverKind,
          [...current.filter((option) => option.id !== effort.id), effort],
          {
            instanceId: resolved.entry.instanceId,
            model: resolved.model.slug,
            persistSticky: true,
          },
        );
        applyThreadModelPick(target);
      }
    }
    if (preset.runtimeMode !== null) {
      props.handleRuntimeModeChange(
        resolveCompatibleRuntimeMode(preset.runtimeMode, entry?.snapshot.supportedRuntimeModes)
          .mode,
      );
    }
    props.editPrompt((current) => {
      const typed =
        lastApplied.current !== null && lastApplied.current.result === current
          ? lastApplied.current.typed
          : current;
      const result = applyTemplate(preset.template, typed);
      lastApplied.current = { result, typed };
      return result;
    });
  };

  if (presets.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-1 pb-1.5" data-testid="my-features-task-presets">
      {presets.map((preset) => (
        <Button key={preset.id} size="xs" variant="outline" onClick={() => apply(preset)}>
          {preset.label}
        </Button>
      ))}
    </div>
  );
}
