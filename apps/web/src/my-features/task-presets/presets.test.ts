import type { ProviderInstanceId, ServerProviderModel } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import type { ProviderInstanceEntry } from "../../providerInstances";
import { applyTemplate, resolvePresetEffort, resolvePresetModel, type TaskPreset } from "./presets";

const model = (slug: string, name: string, isLegacy = false) =>
  ({ slug, name, isLegacy }) as unknown as ServerProviderModel;

const entry = (
  instanceId: string,
  models: ReadonlyArray<ServerProviderModel>,
  overrides: { enabled?: boolean; isAvailable?: boolean } = {},
) =>
  ({
    instanceId,
    driverKind: "claudeAgent",
    enabled: true,
    isAvailable: true,
    models,
    ...overrides,
  }) as unknown as ProviderInstanceEntry;

const preset = (overrides: Partial<TaskPreset>): TaskPreset => ({
  id: "p",
  label: "P",
  instanceId: null,
  model: null,
  effort: null,
  runtimeMode: null,
  template: "{task}",
  ...overrides,
});

const current = "current" as ProviderInstanceId;

describe("applyTemplate", () => {
  it("replaces every {task} with the trimmed typed text", () => {
    expect(applyTemplate("A {task} B {task}", "  fix it \n")).toBe("A fix it B fix it");
  });

  it("appends typed text after a blank line when there is no placeholder", () => {
    expect(applyTemplate("Be careful.", " do x ")).toBe("Be careful.\n\ndo x");
  });

  it("returns the template when nothing was typed and there is no placeholder", () => {
    expect(applyTemplate("Be careful.", "   ")).toBe("Be careful.");
  });
});

describe("resolvePresetModel", () => {
  it("returns null when the preset keeps the current model", () => {
    expect(
      resolvePresetModel(preset({ model: null }), [entry("a", [model("s", "S")])], current),
    ).toBeNull();
  });

  it("matches a hint against name or slug", () => {
    const sonnet = model("claude-sonnet-5-5", "Sonnet 5.5");
    const haiku = model("h-1", "Haiku");
    const entries = [entry("a", [haiku, sonnet])];
    expect(resolvePresetModel(preset({ model: "sonnet" }), entries, current)?.model).toBe(sonnet);
    expect(resolvePresetModel(preset({ model: "HAIKU" }), entries, current)?.model).toBe(haiku);
  });

  it("prefers the currently selected instance", () => {
    const entries = [
      entry("other", [model("sonnet-1", "Sonnet")]),
      entry("current", [model("sonnet-1", "Sonnet")]),
    ];
    expect(
      resolvePresetModel(preset({ model: "sonnet" }), entries, current)?.entry.instanceId,
    ).toBe("current");
  });

  it("skips disabled and unavailable instances", () => {
    const entries = [
      entry("off", [model("sonnet-1", "Sonnet")], { enabled: false }),
      entry("down", [model("sonnet-1", "Sonnet")], { isAvailable: false }),
      entry("ok", [model("sonnet-1", "Sonnet")]),
    ];
    expect(
      resolvePresetModel(preset({ model: "sonnet" }), entries, current)?.entry.instanceId,
    ).toBe("ok");
    expect(
      resolvePresetModel(preset({ model: "sonnet" }), entries.slice(0, 2), current),
    ).toBeNull();
  });

  it("skips legacy models", () => {
    const entries = [entry("a", [model("sonnet-old", "Sonnet old", true)])];
    expect(resolvePresetModel(preset({ model: "sonnet" }), entries, current)).toBeNull();
  });

  it("prefers an exact slug over a substring match", () => {
    const longer = model("sonnet-extended", "Sonnet extended");
    const exact = model("sonnet", "Plain");
    const entries = [entry("a", [longer, exact])];
    expect(resolvePresetModel(preset({ model: "sonnet" }), entries, current)?.model).toBe(exact);
  });

  it("restricts the search to a specific instance", () => {
    const entries = [entry("a", [model("sonnet-1", "Sonnet")]), entry("b", [model("x", "X")])];
    expect(
      resolvePresetModel(preset({ model: "sonnet", instanceId: "b" }), entries, current),
    ).toBeNull();
    expect(
      resolvePresetModel(preset({ model: "sonnet", instanceId: "a" }), entries, current)?.entry
        .instanceId,
    ).toBe("a");
  });

  it("returns null when nothing matches", () => {
    expect(
      resolvePresetModel(preset({ model: "opus" }), [entry("a", [model("s", "S")])], current),
    ).toBeNull();
  });
});

describe("resolvePresetEffort", () => {
  const withDescriptors = (optionDescriptors: ReadonlyArray<unknown>) =>
    ({
      slug: "s",
      name: "S",
      capabilities: { optionDescriptors },
    }) as unknown as ServerProviderModel;
  const reasoning = {
    type: "select",
    id: "thinking",
    role: "reasoning",
    options: [
      { id: "lo", label: "Low" },
      { id: "hi", label: "High" },
    ],
  };

  it("finds a reasoning descriptor and matches a choice by id", () => {
    expect(resolvePresetEffort(withDescriptors([reasoning]), "hi")).toEqual({
      id: "thinking",
      value: "hi",
    });
  });

  it("matches a choice by case-insensitive label", () => {
    expect(resolvePresetEffort(withDescriptors([reasoning]), "low")).toEqual({
      id: "thinking",
      value: "lo",
    });
  });

  it("also finds a descriptor with id effort", () => {
    const effort = { type: "select", id: "effort", options: [{ id: "medium", label: "Medium" }] };
    expect(resolvePresetEffort(withDescriptors([effort]), "medium")).toEqual({
      id: "effort",
      value: "medium",
    });
  });

  it("returns null for no effort, no capabilities, or an unknown effort", () => {
    expect(resolvePresetEffort(withDescriptors([reasoning]), null)).toBeNull();
    expect(resolvePresetEffort(model("s", "S"), "low")).toBeNull();
    expect(resolvePresetEffort(withDescriptors([reasoning]), "max")).toBeNull();
  });
});
