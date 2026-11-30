import { describe, expect, it } from "vite-plus/test";

import { summarizeRatings, type ThreadRating } from "./scores";

let counter = 0;
const rating = (
  modelName: string,
  taskType: string,
  verdict: ThreadRating["verdict"],
): ThreadRating => {
  counter += 1;
  return {
    key: `env:thread-${counter}`,
    title: `Thread ${counter}`,
    model: modelName.toLowerCase(),
    modelName,
    taskType,
    verdict,
    ratedAt: "2026-01-01T00:00:00.000Z",
  };
};

describe("summarizeRatings", () => {
  it("returns no rows when there are no ratings", () => {
    expect(summarizeRatings([])).toEqual([]);
  });

  it("counts up and down votes per model and task type, plus an All tasks row", () => {
    const rows = summarizeRatings([
      rating("Opus", "Build", "up"),
      rating("Opus", "Build", "down"),
      rating("Opus", "Plan", "up"),
    ]);

    expect(rows).toHaveLength(3);
    expect(rows).toContainEqual({ modelName: "Opus", taskType: "Build", up: 1, down: 1 });
    expect(rows).toContainEqual({ modelName: "Opus", taskType: "Plan", up: 1, down: 0 });
    expect(rows).toContainEqual({ modelName: "Opus", taskType: "All tasks", up: 2, down: 1 });
  });

  it("keeps each model's counts separate", () => {
    const rows = summarizeRatings([
      rating("Opus", "Build", "up"),
      rating("Haiku", "Build", "down"),
    ]);

    expect(rows).toContainEqual({ modelName: "Opus", taskType: "Build", up: 1, down: 0 });
    expect(rows).toContainEqual({ modelName: "Haiku", taskType: "Build", up: 0, down: 1 });
    expect(rows).toContainEqual({ modelName: "Opus", taskType: "All tasks", up: 1, down: 0 });
    expect(rows).toContainEqual({ modelName: "Haiku", taskType: "All tasks", up: 0, down: 1 });
  });

  it("sorts by task type, then share of thumbs up, then volume", () => {
    const rows = summarizeRatings([
      rating("Low", "Build", "down"),
      rating("Low", "Build", "up"),
      rating("High", "Build", "up"),
      rating("Busy", "Build", "up"),
      rating("Busy", "Build", "up"),
      rating("Plan model", "Plan", "up"),
    ]);

    expect(rows.map((row) => `${row.taskType}:${row.modelName}`)).toEqual([
      "All tasks:Busy",
      "All tasks:High",
      "All tasks:Plan model",
      "All tasks:Low",
      "Build:Busy",
      "Build:High",
      "Build:Low",
      "Plan:Plan model",
    ]);
  });
});
