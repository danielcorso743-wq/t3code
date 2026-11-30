import { EnvironmentId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../index.css";
import { render } from "../../test/render";
import { MyFeaturesThreadSections } from "./MyFeaturesThreadSections";

const STORAGE_KEY = "t3code:my-features";
const environmentId = EnvironmentId.make("environment-test");

// Starts each test with empty storage and clears it again when the test ends.
function cleanStorage(saved?: string): Disposable {
  localStorage.clear();
  if (saved !== undefined) localStorage.setItem(STORAGE_KEY, saved);
  return { [Symbol.dispose]: () => localStorage.clear() };
}

const section = () => page.getByTestId("my-features-sync");

describe("MyFeaturesThreadSections", () => {
  it("renders nothing while the sync switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" />,
    );

    await expect.element(section()).not.toBeInTheDocument();
    await expect.element(page.getByText("Sync with official")).not.toBeInTheDocument();
  });

  it("shows the Sync with official section when the switch is on", async () => {
    using _storage = cleanStorage('{"sync-with-official":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" />,
    );

    await expect.element(section()).toBeInTheDocument();
    await expect.element(page.getByText("Sync with official")).toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: /^(Check|Working…)$/ })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Sync now" })).toBeDisabled();
  });
});
