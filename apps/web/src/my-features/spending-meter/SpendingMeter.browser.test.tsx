import type {
  EnvironmentId,
  ProviderInstanceId,
  ServerProvider,
  ServerProviderUsageLimits,
} from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../../index.css";
import { render } from "../../../test/render";
import { SpendingMeter } from "./SpendingMeter";

// No server in this test: the providers passed in carry their own limits.
vi.mock("../../state/environments", () => ({ useEnvironment: () => null }));

const instanceId = "claude-main" as ProviderInstanceId;
const environmentId = "environment-local" as EnvironmentId;

const provider = (usageLimits: Partial<ServerProviderUsageLimits> | undefined) =>
  ({
    instanceId,
    driver: "claudeAgent",
    auth: { status: "authenticated" },
    usageLimits:
      usageLimits === undefined
        ? undefined
        : { checkedAt: "2026-12-02T11:59:00Z", windows: [], ...usageLimits },
  }) as unknown as ServerProvider;

const meter = () => page.getByTestId("my-features-spending-meter");

describe("SpendingMeter", () => {
  it("shows each limit with its percentage and links to the usage page", async () => {
    await using _screen = await render(
      <SpendingMeter
        environmentId={environmentId}
        instanceId={instanceId}
        model="claude-sonnet-5-5"
        providers={[
          provider({
            windows: [
              { id: "five", kind: "session", label: "5-hour", usedPercent: 42 },
              { id: "week", kind: "weekly", label: "Weekly", usedPercent: 85.4 },
            ],
          }),
        ]}
      />,
    );

    await expect.element(meter()).toBeVisible();
    const text = meter().element().textContent ?? "";
    expect(text).toContain("5-hour42%");
    expect(text).toContain("Weekly85%");
    expect(meter().element().getAttribute("href")).toBe("/usage");
    expect(meter().element().getAttribute("title")).toContain("Weekly: 85% used");
    expect(page.getByText("85%").element().className).toContain("text-warning");
  });

  it("says so when the provider reports no limits", async () => {
    await using _screen = await render(
      <SpendingMeter
        environmentId={environmentId}
        instanceId={instanceId}
        model="dev-replay"
        providers={[provider(undefined)]}
      />,
    );

    await expect.element(meter()).toBeVisible();
    expect(meter().element().textContent).toContain("No usage data");
  });

  it("explains when the limits can't be read", async () => {
    await using _screen = await render(
      <SpendingMeter
        environmentId={environmentId}
        instanceId={instanceId}
        model="claude-sonnet-5-5"
        providers={[provider({ needsUsageAccess: true })]}
      />,
    );

    await expect.element(meter()).toBeVisible();
    expect(meter().element().getAttribute("title")).toContain("Allow usage access");
  });
});
