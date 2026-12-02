import type { MyFeaturesGitActionResult, MyFeaturesGitInfo } from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "../../index.css";
import { render } from "../../../test/render";
import { OfficialUpdatesNotice } from "./OfficialUpdatesNotice";
import { UpdateMyVersionCard } from "./UpdateMyVersionCard";

const STORAGE_KEY = "t3code:my-features:official-updates";
// A check time that is never stale, so the notice doesn't check again.
const JUST_CHECKED = Number.MAX_SAFE_INTEGER;

const mocks = vi.hoisted(() => ({
  primaryEnvironmentId: "environment-local" as string | null,
  info: null as MyFeaturesGitInfo | null,
  busy: false,
  lastResult: null as MyFeaturesGitActionResult | null,
  nextResult: { ok: true, message: "" } as MyFeaturesGitActionResult,
  run: vi.fn(),
  check: vi.fn(),
  loadInfo: vi.fn(),
}));

vi.mock("../../state/environments", () => ({
  usePrimaryEnvironmentId: () => mocks.primaryEnvironmentId,
}));
vi.mock("../git/useMyFeaturesGit", () => ({
  useMyFeaturesGit: () => ({
    info: mocks.info,
    error: null,
    busy: mocks.busy,
    lastResult: mocks.lastResult,
    check: mocks.check,
    run: async (operation: unknown) => {
      mocks.run(operation);
      mocks.lastResult = mocks.nextResult;
      return mocks.nextResult;
    },
    clearResult: () => {
      mocks.lastResult = null;
    },
  }),
}));
vi.mock("../../state/use-atom-command", () => ({
  useAtomCommand: () => mocks.loadInfo,
}));

const forkInfo = (behind: number): MyFeaturesGitInfo => ({
  cwd: "/Users/me/Developer/t3code",
  isRepo: true,
  branch: "my-features",
  upstream: { ahead: 3, behind },
  changes: [],
  lastSavePoint: null,
});

// Starts each test with fresh mocks and storage, and clears storage when it ends.
function reset(saved?: object): Disposable {
  localStorage.clear();
  if (saved !== undefined) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  mocks.primaryEnvironmentId = "environment-local";
  mocks.info = null;
  mocks.busy = false;
  mocks.lastResult = null;
  mocks.nextResult = { ok: true, message: "" };
  mocks.run.mockClear();
  mocks.check.mockClear();
  mocks.loadInfo.mockReset();
  mocks.loadInfo.mockReturnValue(new Promise(() => {}));
  return { [Symbol.dispose]: () => localStorage.clear() };
}

const card = () => page.getByTestId("my-features-update-card");
const button = (name: string) => page.getByRole("button", { name, exact: true });

describe("UpdateMyVersionCard", () => {
  it("shows what's waiting and updates only after confirming", async () => {
    using _reset = reset();
    mocks.info = forkInfo(274);
    mocks.nextResult = {
      ok: true,
      backupBranch: "backup/my-features-20261202-120000",
      message: "Merged 274 official updates into my-features.",
    };
    await using screen = await render(<UpdateMyVersionCard />);

    await expect.element(card().getByText("274 official updates waiting.")).toBeVisible();
    await button("Update now").click();
    await expect
      .element(page.getByText("A backup branch is made first", { exact: false }))
      .toBeVisible();
    expect(mocks.run).not.toHaveBeenCalled();

    await button("Yes, update").click();
    expect(mocks.run).toHaveBeenCalledWith({ _tag: "syncUpstream" });
    await screen.rerender(<UpdateMyVersionCard />);
    await expect
      .element(page.getByText("Merged 274 official updates into my-features."))
      .toBeVisible();
    await expect
      .element(page.getByText("To finish, quit T3 Code (Cmd+Q)", { exact: false }))
      .toBeVisible();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")).toMatchObject({ behind: 0 });

    await button("Got it").click();
    await expect
      .element(page.getByText("To finish, quit T3 Code (Cmd+Q)", { exact: false }))
      .not.toBeInTheDocument();
  });

  it("can't update when nothing is waiting", async () => {
    using _reset = reset();
    mocks.info = forkInfo(0);
    await using _screen = await render(<UpdateMyVersionCard />);

    await expect
      .element(page.getByText("Your version is up to date with the official T3 Code."))
      .toBeVisible();
    await expect.element(button("Update now")).toBeDisabled();
    await button("Check again").click();
    expect(mocks.check).toHaveBeenCalled();
  });

  it("explains when the app isn't running from a code folder", async () => {
    using _reset = reset();
    mocks.info = { ...forkInfo(0), cwd: null, isRepo: false, upstream: null };
    await using _screen = await render(<UpdateMyVersionCard />);

    await expect
      .element(
        page.getByText("Updating only works when T3 Code runs from your code folder", {
          exact: false,
        }),
      )
      .toBeVisible();
    await expect.element(button("Update now")).toBeDisabled();
  });

  it("hands a clash to an agent with a ready prompt", async () => {
    using _reset = reset();
    mocks.info = forkInfo(5);
    mocks.lastResult = {
      ok: false,
      backupBranch: "backup/my-features-20261202-120000",
      conflicts: ["apps/web/src/components/ChatView.tsx"],
      message: "The official updates and your own changes both edited the same parts of 1 file.",
    };
    await using _screen = await render(<UpdateMyVersionCard />);

    await expect
      .element(page.getByText("both edited the same parts of 1 file", { exact: false }))
      .toBeVisible();
    await expect
      .element(
        page.getByText("These files conflict: apps/web/src/components/ChatView.tsx", {
          exact: false,
        }),
      )
      .toBeVisible();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toBeNull();
  });
});

describe("OfficialUpdatesNotice", () => {
  const notice = () => page.getByTestId("my-features-updates-notice");

  it("shows a recent count without checking again", async () => {
    using _reset = reset({ checkedAt: JUST_CHECKED, behind: 3, lastUpdate: null });
    await using _screen = await render(<OfficialUpdatesNotice />);

    await expect.element(notice()).toHaveTextContent("3 official updates waiting");
    expect(notice().element().getAttribute("href")).toBe("/settings/my-features");
    expect(mocks.loadInfo).not.toHaveBeenCalled();
  });

  it("checks once when the saved answer is stale, and shows nothing at zero", async () => {
    using _reset = reset({ checkedAt: 0, behind: 0, lastUpdate: null });
    await using _screen = await render(<OfficialUpdatesNotice />);

    await vi.waitFor(() => expect(mocks.loadInfo).toHaveBeenCalledTimes(1));
    expect(mocks.loadInfo).toHaveBeenCalledWith({
      environmentId: "environment-local",
      input: { fetchUpstream: true },
    });
    await expect.element(notice()).not.toBeInTheDocument();
  });

  it("renders nothing before the server connects", async () => {
    using _reset = reset({ checkedAt: JUST_CHECKED, behind: 3, lastUpdate: null });
    mocks.primaryEnvironmentId = null;
    await using _screen = await render(<OfficialUpdatesNotice />);

    await expect.element(notice()).not.toBeInTheDocument();
    expect(mocks.loadInfo).not.toHaveBeenCalled();
  });
});
