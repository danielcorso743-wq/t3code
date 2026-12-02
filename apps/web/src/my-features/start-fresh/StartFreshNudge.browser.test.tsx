import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../../index.css";
import { render } from "../../../test/render";
import { StartFreshNudge, type StartFreshProps } from "./StartFreshNudge";

const props = (overrides: Partial<StartFreshProps> = {}): StartFreshProps => ({
  threadKey: "thread-a",
  contextUsedPercent: 72,
  freshArmed: false,
  onShrink: vi.fn(),
  onStartFresh: vi.fn(),
  ...overrides,
});

const nudge = () => page.getByTestId("my-features-start-fresh");
const button = (name: string) => page.getByRole("button", { name, exact: true });

describe("StartFreshNudge", () => {
  it("stays hidden while the thread's memory is below 60%", async () => {
    await using _screen = await render(<StartFreshNudge {...props({ contextUsedPercent: 59 })} />);
    await expect.element(nudge()).not.toBeInTheDocument();
  });

  it("stays hidden when the memory use is unknown", async () => {
    await using _screen = await render(
      <StartFreshNudge {...props({ contextUsedPercent: null })} />,
    );
    await expect.element(nudge()).not.toBeInTheDocument();
  });

  it("offers T3 Code's own actions for a long thread", async () => {
    const onShrink = vi.fn();
    const onStartFresh = vi.fn();
    await using _screen = await render(<StartFreshNudge {...props({ onShrink, onStartFresh })} />);

    await expect.element(nudge()).toBeVisible();
    expect(nudge().element().textContent).toContain("memory is 72% full");
    await button("Shrink memory").click();
    expect(onShrink).toHaveBeenCalledTimes(1);
    await button("Start fresh").click();
    expect(onStartFresh).toHaveBeenCalledTimes(1);
  });

  it("shows only the actions that are possible right now", async () => {
    await using _screen = await render(<StartFreshNudge {...props({ onShrink: undefined })} />);

    await expect.element(button("Start fresh")).toBeVisible();
    await expect.element(button("Shrink memory")).not.toBeInTheDocument();
    expect(nudge().element().textContent).not.toContain("sums up");
  });

  it("stays hidden when neither action is possible", async () => {
    await using _screen = await render(
      <StartFreshNudge {...props({ onShrink: undefined, onStartFresh: undefined })} />,
    );
    await expect.element(nudge()).not.toBeInTheDocument();
  });

  it("hides once a fresh session is armed", async () => {
    await using _screen = await render(<StartFreshNudge {...props({ freshArmed: true })} />);
    await expect.element(nudge()).not.toBeInTheDocument();
  });

  it("Not now hides it for that thread only", async () => {
    await using screen = await render(<StartFreshNudge {...props()} />);

    await button("Not now").click();
    await expect.element(nudge()).not.toBeInTheDocument();
    await screen.rerender(<StartFreshNudge {...props({ threadKey: "thread-b" })} />);
    await expect.element(nudge()).toBeVisible();
    await screen.rerender(<StartFreshNudge {...props()} />);
    await expect.element(nudge()).not.toBeInTheDocument();
  });
});
