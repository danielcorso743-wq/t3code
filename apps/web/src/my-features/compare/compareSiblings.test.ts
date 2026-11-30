import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { describe, expect, it } from "vite-plus/test";

import { compareSiblings } from "./compareSiblings";

const BASE = Date.parse("2026-01-01T00:00:00.000Z");

const shell = (
  id: string,
  offsetMs: number,
  overrides: { environmentId?: string; projectId?: string; archivedAt?: string | null } = {},
) =>
  ({
    id,
    environmentId: overrides.environmentId ?? "env-1",
    projectId: overrides.projectId ?? "project-1",
    createdAt: new Date(BASE + offsetMs).toISOString(),
    archivedAt: overrides.archivedAt ?? null,
  }) as unknown as EnvironmentThreadShell;

const ids = (shells: ReadonlyArray<EnvironmentThreadShell>) => shells.map((s) => s.id as string);

describe("compareSiblings", () => {
  const current = shell("current", 0);

  it("treats threads created 2 ms apart in the same project as siblings", () => {
    expect(ids(compareSiblings([shell("a", 2)], current))).toEqual(["a"]);
  });

  it("includes a thread exactly 3000 ms away but not 3001 ms", () => {
    expect(ids(compareSiblings([shell("edge", 3000)], current))).toEqual(["edge"]);
    expect(compareSiblings([shell("late", 3001)], current)).toEqual([]);
    expect(ids(compareSiblings([shell("early", -3000)], current))).toEqual(["early"]);
    expect(compareSiblings([shell("tooEarly", -3001)], current)).toEqual([]);
  });

  it("ignores threads from a different project", () => {
    expect(compareSiblings([shell("a", 1, { projectId: "project-2" })], current)).toEqual([]);
  });

  it("ignores threads from a different environment", () => {
    expect(compareSiblings([shell("a", 1, { environmentId: "env-2" })], current)).toEqual([]);
  });

  it("ignores archived threads", () => {
    expect(
      compareSiblings([shell("a", 1, { archivedAt: "2026-01-02T00:00:00.000Z" })], current),
    ).toEqual([]);
  });

  it("never includes the current thread itself", () => {
    expect(compareSiblings([current], current)).toEqual([]);
  });
});
