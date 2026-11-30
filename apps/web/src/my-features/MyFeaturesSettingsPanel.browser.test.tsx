import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../index.css";
import { render } from "../../test/render";
import { MyFeaturesSettingsPanel } from "./MyFeaturesSettingsPanel";

const STORAGE_KEY = "t3code:my-features";

// Starts each test with empty storage and clears it again when the test ends.
function cleanStorage(saved?: string): Disposable {
  localStorage.clear();
  if (saved !== undefined) localStorage.setItem(STORAGE_KEY, saved);
  return { [Symbol.dispose]: () => localStorage.clear() };
}

const toggle = () => page.getByRole("switch", { name: "Hello from my fork" });
const greeting = () => page.getByText(/Hello from my fork! This switch is working\./);

describe("MyFeaturesSettingsPanel", () => {
  it("starts off, turns the greeting on and off, and saves the switch", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(<MyFeaturesSettingsPanel />);

    await expect.element(toggle()).not.toBeChecked();
    await expect.element(greeting()).not.toBeInTheDocument();

    await toggle().click();
    await expect.element(toggle()).toBeChecked();
    await expect.element(greeting()).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"hello-from-my-fork":true}');

    await toggle().click();
    await expect.element(toggle()).not.toBeChecked();
    await expect.element(greeting()).not.toBeInTheDocument();
  });

  it("remembers a switch that was saved before the page opened", async () => {
    using _storage = cleanStorage('{"hello-from-my-fork":true}');
    await using _screen = await render(<MyFeaturesSettingsPanel />);

    await expect.element(toggle()).toBeChecked();
    await expect.element(greeting()).toBeInTheDocument();
  });
});
