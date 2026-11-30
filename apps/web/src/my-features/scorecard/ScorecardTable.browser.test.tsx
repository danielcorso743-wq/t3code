import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../../index.css";
import { render } from "../../../test/render";
import { ScorecardTable } from "./ScorecardTable";

const STORAGE_KEY = "t3code:my-features:scorecard";

// Starts each test with empty storage and clears it again when the test ends.
function cleanStorage(saved?: unknown): Disposable {
  localStorage.clear();
  if (saved !== undefined) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  return { [Symbol.dispose]: () => localStorage.clear() };
}

const rating = (key: string, modelName: string, taskType: string, verdict: "up" | "down") => ({
  key,
  title: key,
  model: modelName.toLowerCase(),
  modelName,
  taskType,
  verdict,
  ratedAt: "2026-01-01T00:00:00.000Z",
});

describe("ScorecardTable", () => {
  it("says there are no ratings yet when nothing is stored", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(<ScorecardTable />);

    await expect.element(page.getByText("No ratings yet", { exact: false })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Clear all ratings" }))
      .not.toBeInTheDocument();
  });

  it("shows a row per summary row with counts and the share of thumbs up", async () => {
    using _storage = cleanStorage([
      rating("env:a", "Opus", "Build", "up"),
      rating("env:b", "Opus", "Build", "down"),
      rating("env:c", "Opus", "Build", "down"),
    ]);
    await using _screen = await render(<ScorecardTable />);

    // One Build row and one All tasks row, both 1 up and 2 down.
    await expect.element(page.getByRole("row", { name: /^Build Opus 1 2 33%$/ })).toBeVisible();
    await expect.element(page.getByRole("row", { name: /^All tasks Opus 1 2 33%$/ })).toBeVisible();
    await expect.element(page.getByRole("row")).toHaveLength(3);
  });

  it("clears every rating from the Clear all ratings button", async () => {
    using _storage = cleanStorage([rating("env:a", "Opus", "Plan", "up")]);
    await using _screen = await render(<ScorecardTable />);

    await page.getByRole("button", { name: "Clear all ratings" }).click();

    await expect.element(page.getByText("No ratings yet", { exact: false })).toBeVisible();
    await expect.element(page.getByRole("table")).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual([]);
  });
});
