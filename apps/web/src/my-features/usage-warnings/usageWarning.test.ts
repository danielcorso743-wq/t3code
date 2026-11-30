import type { ModelSelection, ServerProviderModel } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import type { ThreadDetailsLimits } from "../../components/chat/ThreadDetailsUsage.logic";
import { computeUsageWarning } from "./usageWarning";

const model = (slug: string, name: string, isLegacy = false) =>
  ({ slug, name, isLegacy }) as unknown as ServerProviderModel;

const select = (slug: string) =>
  ({ instanceId: "claude-main", model: slug }) as unknown as ModelSelection;

const NOW = Date.parse("2026-01-01T12:00:00Z");
const SONNET = model("claude-sonnet-5-5", "Sonnet 5.5");
const HAIKU = model("claude-haiku-5", "Haiku 5");
const FABLE = model("claude-fable-5", "Fable 5");
const OPUS = model("claude-x", "Opus 4");
const models = [FABLE, OPUS, SONNET, HAIKU];

const instanceLimits = (...windows: Array<Record<string, unknown>>) =>
  ({ kind: "instance", limits: { windows } }) as unknown as ThreadDetailsLimits;
const poolLimits = (...windows: Array<Record<string, unknown>>) =>
  ({ kind: "pool", windows }) as unknown as ThreadDetailsLimits;

const compute = (overrides: Partial<Parameters<typeof computeUsageWarning>[0]> = {}) =>
  computeUsageWarning({
    selection: select(SONNET.slug),
    models,
    limits: null,
    contextUsedPercent: null,
    acknowledgedModels: new Set(),
    now: NOW,
    ...overrides,
  });

describe("computeUsageWarning", () => {
  it("returns null for a cheap model with low context and no limits", () => {
    expect(compute({ contextUsedPercent: 10 })).toBeNull();
  });

  it("flags Fable by slug and Opus by name, suggesting Sonnet", () => {
    for (const slug of [FABLE.slug, OPUS.slug]) {
      const warning = compute({ selection: select(slug) });
      expect(warning?.reasons.map((reason) => reason.key)).toEqual(["model"]);
      expect(warning?.cheaper).toEqual({ slug: SONNET.slug, name: SONNET.name });
    }
  });

  it("suggests Haiku when the current Sonnet is near a limit", () => {
    const warning = compute({
      limits: instanceLimits({ label: "Weekly", usedPercent: 90 }),
    });
    expect(warning?.reasons.map((reason) => reason.key)).toEqual(["limit"]);
    expect(warning?.cheaper).toEqual({ slug: HAIKU.slug, name: HAIKU.name });
  });

  it("suppresses only the model reason when the model is acknowledged", () => {
    const acknowledgedModels = new Set([FABLE.slug]);
    expect(compute({ selection: select(FABLE.slug), acknowledgedModels })).toBeNull();
    const warning = compute({
      selection: select(FABLE.slug),
      acknowledgedModels,
      contextUsedPercent: 85,
    });
    expect(warning?.reasons.map((reason) => reason.key)).toEqual(["context"]);
  });

  it("warns about context at 80 percent but not 79, with no cheaper model", () => {
    expect(compute({ contextUsedPercent: 79 })).toBeNull();
    const warning = compute({ contextUsedPercent: 80 });
    expect(warning?.reasons.map((reason) => reason.key)).toEqual(["context"]);
    expect(warning?.cheaper).toBeNull();
  });

  it("reports an instance limit window with its label and percent", () => {
    const warning = compute({ limits: instanceLimits({ label: "Weekly", usedPercent: 85 }) });
    const reason = warning?.reasons.find((entry) => entry.key === "limit");
    expect(reason?.text).toContain("Weekly");
    expect(reason?.text).toContain("85%");
  });

  it("ignores windows that already reset", () => {
    const past = new Date(NOW - 1000).toISOString();
    expect(
      compute({ limits: instanceLimits({ label: "Weekly", usedPercent: 95, resetsAt: past }) }),
    ).toBeNull();
    const future = new Date(NOW + 1000).toISOString();
    expect(
      compute({ limits: instanceLimits({ label: "Weekly", usedPercent: 95, resetsAt: future }) }),
    ).not.toBeNull();
  });

  it("ignores windows that do not cover the model", () => {
    expect(
      compute({
        limits: instanceLimits({ label: "Opus", usedPercent: 95, modelIds: [OPUS.slug] }),
      }),
    ).toBeNull();
    expect(
      compute({
        limits: instanceLimits({ label: "Sonnet", usedPercent: 95, modelIds: [SONNET.slug] }),
      }),
    ).not.toBeNull();
  });

  it("reads pool windows", () => {
    const warning = compute({ limits: poolLimits({ label: "Pool", usedPercent: 90 }) });
    expect(warning?.reasons[0]?.key).toBe("limit");
    expect(warning?.reasons[0]?.text).toContain("90%");
  });

  it("never offers legacy models as cheaper", () => {
    const warning = compute({
      selection: select(FABLE.slug),
      models: [FABLE, model("claude-sonnet-4", "Sonnet 4", true), HAIKU],
    });
    expect(warning?.cheaper).toEqual({ slug: HAIKU.slug, name: HAIKU.name });
    expect(compute({ selection: select(FABLE.slug), models: [FABLE] })?.cheaper).toBeNull();
  });
});
