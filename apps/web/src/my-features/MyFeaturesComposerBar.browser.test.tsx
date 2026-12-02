import type { EnvironmentId, ProviderInstanceId, ServerProvider } from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../index.css";
import { render } from "../../test/render";
import { DraftId } from "../composerDraftStore";
import type { ProviderInstanceEntry } from "../providerInstances";
import { MyFeaturesComposerBar } from "./MyFeaturesComposerBar";

const SWITCHES_KEY = "t3code:my-features";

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
  environmentId: "environment-local" as EnvironmentId,
  composerDraftTarget: DraftId.make("draft-composer-bar"),
  providerInstanceEntries: entries,
  selectedInstanceId: instanceId,
  onProviderModelSelect: vi.fn(),
  handleRuntimeModeChange: vi.fn(),
  editPrompt: vi.fn(),
});

const bar = () => page.getByTestId("my-features-composer-bar");
const improveButton = () => page.getByRole("button", { name: "Improve prompt", exact: true });
const planButton = () => page.getByRole("button", { name: "Plan", exact: true });

describe("MyFeaturesComposerBar", () => {
  it("renders nothing while every switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(<MyFeaturesComposerBar {...makeProps()} />);

    await expect.element(bar()).not.toBeInTheDocument();
  });

  it("shows only the Improve prompt button when just the improver is on", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"prompt-improver":true}' });
    await using _screen = await render(<MyFeaturesComposerBar {...makeProps()} />);

    await expect.element(improveButton()).toBeVisible();
    await expect.element(planButton()).not.toBeInTheDocument();
    expect(bar().getByRole("button").elements()).toHaveLength(1);
  });

  it("shows only the presets when just task presets are on", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"task-presets":true}' });
    await using _screen = await render(<MyFeaturesComposerBar {...makeProps()} />);

    await expect.element(planButton()).toBeVisible();
    await expect.element(improveButton()).not.toBeInTheDocument();
  });

  it("asks for a rough request first when the draft is empty, and closes the card", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"prompt-improver":true}' });
    await using _screen = await render(<MyFeaturesComposerBar {...makeProps()} />);

    await improveButton().click();

    const card = page.getByTestId("my-features-improved-prompt");
    await expect.element(card).toBeVisible();
    await expect
      .element(card.getByText("Type a rough request first", { exact: false }))
      .toBeVisible();

    await card.getByRole("button", { name: "Close", exact: true }).click();
    await expect.element(card).not.toBeInTheDocument();
  });

  describe("Start fresh", () => {
    const longThread = {
      threadKey: "thread-long",
      contextUsedPercent: 75,
      freshArmed: false,
      onShrink: vi.fn(),
      onStartFresh: vi.fn(),
    };
    const nudge = () => page.getByTestId("my-features-start-fresh");

    it("shows the nudge for a long thread when its switch is on", async () => {
      using _storage = cleanStorage({ [SWITCHES_KEY]: '{"start-fresh":true}' });
      await using _screen = await render(
        <MyFeaturesComposerBar {...makeProps()} startFresh={longThread} />,
      );

      await expect.element(nudge()).toBeVisible();
      await expect.element(planButton()).not.toBeInTheDocument();
    });

    it("shows nothing for a long thread while its switch is off", async () => {
      using _storage = cleanStorage();
      await using _screen = await render(
        <MyFeaturesComposerBar {...makeProps()} startFresh={longThread} />,
      );

      await expect.element(bar()).not.toBeInTheDocument();
      await expect.element(nudge()).not.toBeInTheDocument();
    });
  });

  describe("Spending meter", () => {
    const meterProps = {
      providers: [
        {
          instanceId,
          driver: "claudeAgent",
          auth: { status: "authenticated" },
          usageLimits: {
            checkedAt: "2026-12-02T11:59:00Z",
            windows: [{ id: "five", kind: "session", label: "5-hour", usedPercent: 30 }],
          },
        },
      ] as unknown as ReadonlyArray<ServerProvider>,
      model: "claude-sonnet-5-5",
    };
    const meter = () => page.getByTestId("my-features-spending-meter");

    it("shows the meter when its switch is on", async () => {
      using _storage = cleanStorage({ [SWITCHES_KEY]: '{"spending-meter":true}' });
      await using _screen = await render(
        <MyFeaturesComposerBar {...makeProps()} meter={meterProps} />,
      );

      await expect.element(meter()).toBeVisible();
      expect(meter().element().textContent).toContain("30%");
    });

    it("shows nothing while its switch is off", async () => {
      using _storage = cleanStorage();
      await using _screen = await render(
        <MyFeaturesComposerBar {...makeProps()} meter={meterProps} />,
      );

      await expect.element(bar()).not.toBeInTheDocument();
    });
  });
});
