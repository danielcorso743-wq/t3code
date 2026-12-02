import type { ServerProviderUsageLimits } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { meterTone, meterWindows } from "./meterWindows";

const NOW = Date.parse("2026-12-02T12:00:00Z");

const instance = (limits: Partial<ServerProviderUsageLimits>) => ({
  kind: "instance" as const,
  limits: {
    checkedAt: "2026-12-02T11:59:00Z",
    windows: [],
    ...limits,
  } as ServerProviderUsageLimits,
});

describe("meterWindows", () => {
  it("lists every current limit that applies to the model", () => {
    const limits = instance({
      windows: [
        {
          id: "five",
          kind: "session",
          label: "5-hour",
          usedPercent: 42,
          resetsAt: "2026-12-02T14:00:00Z",
        },
        { id: "week", kind: "weekly", label: "Weekly", usedPercent: 18 },
      ],
    });
    expect(meterWindows(limits, "claude-sonnet-5-5", NOW)).toEqual([
      {
        id: "five",
        label: "5-hour",
        usedPercent: 42,
        resetsAt: Date.parse("2026-12-02T14:00:00Z"),
      },
      { id: "week", label: "Weekly", usedPercent: 18, resetsAt: null },
    ]);
  });

  it("skips limits for other models and limits that already reset", () => {
    const limits = instance({
      windows: [
        {
          id: "fable",
          kind: "weekly",
          label: "Fable weekly",
          usedPercent: 90,
          modelIds: ["claude-fable-5-2"],
        },
        {
          id: "old",
          kind: "session",
          label: "5-hour",
          usedPercent: 99,
          resetsAt: "2026-12-02T11:00:00Z",
        },
        { id: "week", kind: "weekly", label: "Weekly", usedPercent: 18 },
      ],
    });
    expect(meterWindows(limits, "claude-sonnet-5-5", NOW).map((window) => window.id)).toEqual([
      "week",
    ]);
  });

  it("shows nothing while the provider can't report limits", () => {
    expect(meterWindows(null, "any", NOW)).toEqual([]);
    expect(meterWindows(instance({ needsUsageAccess: true }), "any", NOW)).toEqual([]);
    expect(meterWindows(instance({ unavailable: { reason: "probeFailed" } }), "any", NOW)).toEqual(
      [],
    );
  });
});

describe("meterTone", () => {
  it("matches T3 Code's own warning and error cut-offs", () => {
    expect(meterTone(79)).toBe("ok");
    expect(meterTone(80)).toBe("warning");
    expect(meterTone(89.9)).toBe("warning");
    expect(meterTone(90)).toBe("error");
  });
});
