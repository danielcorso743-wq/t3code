import type { ModelSelection, ProviderInstanceId, ServerProviderModel } from "@t3tools/contracts";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../../index.css";
import { render } from "../../../test/render";
import { UsageWarningDialog, useUsageWarningGate } from "./UsageWarningGate";

const SWITCHES_KEY = "t3code:my-features";

// Starts each test with empty storage and clears it again when the test ends.
function cleanStorage(items: Record<string, string> = {}): Disposable {
  localStorage.clear();
  for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  return { [Symbol.dispose]: () => localStorage.clear() };
}

const instanceId = "claude-main" as ProviderInstanceId;
const model = (slug: string, name: string) =>
  ({ slug, name, isLegacy: false }) as unknown as ServerProviderModel;
const select = (slug: string) => ({ instanceId, model: slug }) as unknown as ModelSelection;

const SONNET = model("claude-sonnet-5-5", "Sonnet 5.5");
const FABLE = model("claude-fable-5", "Fable 5");
const models = [FABLE, SONNET];

function Harness(props: {
  readonly slug: string;
  readonly contextUsedPercent: number | null;
  readonly onSwitchModel: (instanceId: ProviderInstanceId, model: string) => void;
}) {
  const gate = useUsageWarningGate({
    providers: [],
    sources: [],
    contextUsedPercent: props.contextUsedPercent,
  });
  const [result, setResult] = useState("none");
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          if (!gate.beforeSend) return setResult("undefined");
          void gate.beforeSend(select(props.slug), models).then((ok) => setResult(String(ok)));
        }}
      >
        Try send
      </button>
      <div data-testid="result">{result}</div>
      <UsageWarningDialog pending={gate.pending} onSwitchModel={props.onSwitchModel} />
    </div>
  );
}

const dialog = () => page.getByTestId("my-features-usage-warning");
const result = () => page.getByTestId("result");
const trySend = () => page.getByRole("button", { name: "Try send" }).click();

describe("useUsageWarningGate", () => {
  it("has no beforeSend while the switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(
      <Harness slug={FABLE.slug} contextUsedPercent={null} onSwitchModel={vi.fn()} />,
    );

    await trySend();
    await expect.element(result()).toHaveTextContent("undefined");
  });

  it("asks before sending an expensive model, then remembers the choice", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"usage-warnings":true}' });
    await using _screen = await render(
      <Harness slug={FABLE.slug} contextUsedPercent={null} onSwitchModel={vi.fn()} />,
    );

    await trySend();
    await expect.element(dialog()).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect.element(result()).toHaveTextContent("false");
    await expect.element(dialog()).not.toBeInTheDocument();

    await trySend();
    await page.getByRole("button", { name: "Send anyway" }).click();
    await expect.element(result()).toHaveTextContent("true");

    await trySend();
    await expect.element(result()).toHaveTextContent("true");
    await expect.element(dialog()).not.toBeInTheDocument();
  });

  it("switches to the cheaper model without sending", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"usage-warnings":true}' });
    const onSwitchModel = vi.fn();
    await using _screen = await render(
      <Harness slug={FABLE.slug} contextUsedPercent={null} onSwitchModel={onSwitchModel} />,
    );

    await trySend();
    await page.getByRole("button", { name: /Switch to .*Sonnet/ }).click();

    await expect.element(result()).toHaveTextContent("false");
    expect(onSwitchModel).toHaveBeenCalledWith(instanceId, SONNET.slug);
  });

  it("sends straight away for a cheap model with low context", async () => {
    using _storage = cleanStorage({ [SWITCHES_KEY]: '{"usage-warnings":true}' });
    await using _screen = await render(
      <Harness slug={SONNET.slug} contextUsedPercent={10} onSwitchModel={vi.fn()} />,
    );

    await trySend();
    await expect.element(result()).toHaveTextContent("true");
    await expect.element(dialog()).not.toBeInTheDocument();
  });
});
