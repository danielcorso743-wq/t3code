import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../index.css";
import { render } from "../../test/render";
import { MyFeaturesThreadSections } from "./MyFeaturesThreadSections";

const STORAGE_KEY = "t3code:my-features";
const environmentId = EnvironmentId.make("environment-test");
const threadId = ThreadId.make("thread-test");

// Starts each test with empty storage and clears it again when the test ends.
function cleanStorage(saved?: string): Disposable {
  localStorage.clear();
  if (saved !== undefined) localStorage.setItem(STORAGE_KEY, saved);
  return { [Symbol.dispose]: () => localStorage.clear() };
}

const section = () => page.getByTestId("my-features-sync");
const secondOpinion = () => page.getByTestId("my-features-second-opinion");
const chatApps = () => page.getByTestId("my-features-chat-apps");
const gitPanel = () => page.getByTestId("my-features-git-panel");
const compare = () => page.getByTestId("my-features-compare");
const rateThread = () => page.getByTestId("my-features-rate-thread");

describe("MyFeaturesThreadSections", () => {
  it("renders nothing while every switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" />,
    );

    await expect.element(section()).not.toBeInTheDocument();
    await expect.element(gitPanel()).not.toBeInTheDocument();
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

  it("shows the My Git section once when its switch is on", async () => {
    using _storage = cleanStorage('{"git-panel":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" />,
    );

    await expect.element(gitPanel()).toBeInTheDocument();
    await expect.element(section()).not.toBeInTheDocument();
    for (const name of [
      "Save point",
      "Try something risky",
      "Go back to last save point",
      "Back up to GitHub",
    ]) {
      await expect.element(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
  });

  it("shows each section exactly once with both switches on", async () => {
    using _storage = cleanStorage('{"git-panel":true,"sync-with-official":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" />,
    );

    await expect.element(gitPanel()).toBeInTheDocument();
    await expect.element(section()).toBeInTheDocument();
    expect(gitPanel().elements()).toHaveLength(1);
    expect(section().elements()).toHaveLength(1);
  });

  it("shows the Second opinion section for a thread when its switch is on", async () => {
    using _storage = cleanStorage('{"second-opinion":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    await expect.element(secondOpinion()).toBeInTheDocument();
    await expect.element(section()).not.toBeInTheDocument();
    await expect.element(gitPanel()).not.toBeInTheDocument();
  });

  it("hides the Second opinion section for a draft with no thread", async () => {
    using _storage = cleanStorage('{"second-opinion":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" threadId={null} />,
    );

    await expect.element(secondOpinion()).not.toBeInTheDocument();
  });

  it("hides the Second opinion section while its switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    await expect.element(secondOpinion()).not.toBeInTheDocument();
  });

  it("hides the Chat apps section while its switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    await expect.element(chatApps()).not.toBeInTheDocument();
  });

  it("shows the Chat apps section as unavailable when the test runtime has no built-in browser", async () => {
    using _storage = cleanStorage('{"chat-app-tabs":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    // No desktop bridge and no server config here, so the preview is unavailable.
    await expect.element(chatApps()).toBeInTheDocument();
    await expect
      .element(page.getByText("The built-in browser isn't available here.", { exact: false }))
      .toBeVisible();
    for (const name of ["Claude", "ChatGPT", "Gemini", "Grok"]) {
      await expect.element(page.getByRole("button", { name, exact: true })).not.toBeInTheDocument();
    }
  });

  it("hides the Chat apps section for a draft with no thread", async () => {
    using _storage = cleanStorage('{"chat-app-tabs":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" threadId={null} />,
    );

    await expect.element(chatApps()).not.toBeInTheDocument();
  });

  it("hides the rating section while the scorecard switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    await expect.element(rateThread()).not.toBeInTheDocument();
  });

  it("hides the rating section for a draft with no thread", async () => {
    using _storage = cleanStorage('{"model-scorecard":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" threadId={null} />,
    );

    await expect.element(rateThread()).not.toBeInTheDocument();
  });

  it("renders no rating section when the thread is missing from the store", async () => {
    using _storage = cleanStorage('{"model-scorecard":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    // No thread shell is seeded, so RateThreadSection returns null.
    await expect.element(rateThread()).not.toBeInTheDocument();
  });

  it("hides the Compare section while its switch is off", async () => {
    using _storage = cleanStorage();
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    await expect.element(compare()).not.toBeInTheDocument();
  });

  it("hides the Compare section for a draft with no thread", async () => {
    using _storage = cleanStorage('{"compare-mode":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections environmentId={environmentId} cwd="/tmp/project" threadId={null} />,
    );

    await expect.element(compare()).not.toBeInTheDocument();
  });

  it("renders no Compare section when the thread is missing from the store", async () => {
    using _storage = cleanStorage('{"compare-mode":true}');
    await using _screen = await render(
      <MyFeaturesThreadSections
        environmentId={environmentId}
        cwd="/tmp/project"
        threadId={threadId}
      />,
    );

    // No thread shell is seeded, so CompareSection returns null.
    await expect.element(compare()).not.toBeInTheDocument();
  });
});
