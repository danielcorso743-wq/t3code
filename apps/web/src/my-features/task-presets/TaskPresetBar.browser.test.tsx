import type { ProviderInstanceId } from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../../index.css";
import { render } from "../../../test/render";
import { DraftId } from "../../composerDraftStore";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { TaskPresetBar } from "./TaskPresetBar";

const SWITCHES_KEY = "t3code:my-features";
const PRESETS_KEY = "t3code:my-features:task-presets";

// Starts each test with empty storage and clears it again when the test ends.
function cleanStorage(items: Record<string, string> = {}): Disposable {
  localStorage.clear();
  for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  return { [Symbol.dispose]: () => localStorage.clear() };
}

const instanceId = "claude-main" as ProviderInstanceId;
const entries = [
  {
    instanceId,
    driverKind: "claudeAgent",
    enabled: true,
    isAvailable: true,
    snapshot: { supportedRuntimeModes: undefined },
    models: [{ slug: "claude-sonnet-5-5", name: "Sonnet 5.5", isLegacy: false }],
  },
] as unknown as ReadonlyArray<ProviderInstanceEntry>;

const makeProps = () => ({
  composerDraftTarget: DraftId.make("draft-task-presets"),
  providerInstanceEntries: entries,
  selectedInstanceId: instanceId,
  onProviderModelSelect: vi.fn(),
  handleRuntimeModeChange: vi.fn(),
  editPrompt: vi.fn(),
});

const bar = () => page.getByTestId("my-features-task-presets");

describe("TaskPresetBar", () => {
  it("renders nothing while the switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(<TaskPresetBar {...makeProps()} />);

    await expect.element(bar()).not.toBeInTheDocument();
  });

  it("shows the five default presets when the switch is on", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"task-presets":true}' });
    await using _screen = await render(<TaskPresetBar {...makeProps()} />);

    for (const name of ["Plan", "Build", "Quick fix", "Review", "Explain"]) {
      await expect.element(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
    expect(bar().getByRole("button").elements()).toHaveLength(5);
  });

  it("applies model, runtime mode and prompt template when a preset is clicked", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"task-presets":true}' });
    const props = makeProps();
    await using _screen = await render(<TaskPresetBar {...props} />);

    await page.getByRole("button", { name: "Quick fix", exact: true }).click();

    expect(props.onProviderModelSelect).toHaveBeenCalledWith(instanceId, "claude-sonnet-5-5", {
      focusComposer: false,
    });
    expect(props.handleRuntimeModeChange).toHaveBeenCalledWith("auto-accept-edits");
    expect(props.editPrompt).toHaveBeenCalledTimes(1);
    const edit = props.editPrompt.mock.calls[0]![0] as (prompt: string) => string;
    const result = edit("fix the typo");
    expect(result).toContain("fix the typo");
    expect(result).toContain("smallest change");
  });

  it("renders custom presets saved in storage instead of the defaults", async () => {
    using _storage = cleanStorage({
      [SWITCHES_KEY]: '{"task-presets":true}',
      [PRESETS_KEY]: JSON.stringify([
        {
          id: "mine",
          label: "Mine",
          instanceId: null,
          model: null,
          effort: null,
          runtimeMode: null,
          template: "{task}",
        },
      ]),
    });
    await using _screen = await render(<TaskPresetBar {...makeProps()} />);

    await expect.element(page.getByRole("button", { name: "Mine", exact: true })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Plan", exact: true }))
      .not.toBeInTheDocument();
    expect(bar().getByRole("button").elements()).toHaveLength(1);
  });
});
