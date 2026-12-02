import { describe, expect, it } from "vite-plus/test";

import {
  descendantsOf,
  isDevDesktopRunner,
  isDevWindowProcess,
  parseOwnerPid,
  parseProcessList,
  watchStep,
} from "./launcherLogic.mjs";

const repo = "/Users/me/Developer/t3code";
const electron = `${repo}/apps/desktop/.electron-runtime/T3 Code (Dev).app/Contents/MacOS/Electron`;

describe("parseOwnerPid", () => {
  it("reads the pid from the dev runner's lock note", () => {
    expect(parseOwnerPid("pid 8031, dev:desktop, server port 13773, web port 5733")).toBe(8031);
  });

  it("returns null for an empty or unknown note", () => {
    expect(parseOwnerPid("")).toBeNull();
    expect(parseOwnerPid("owner unknown")).toBeNull();
  });
});

describe("process tree", () => {
  const rows = parseProcessList(
    [
      "  100     1 node scripts/dev-runner.ts dev:desktop",
      "  101   100 vp run --filter=@t3tools/desktop dev",
      "  102   101 node scripts/dev-electron.mjs",
      `  103   102 ${electron} --t3code-dev-root=${repo}/apps/desktop dist-electron/main.cjs`,
      `  104   103 ${electron} ${repo}/apps/server/dist/bin.mjs --bootstrap-fd 3`,
      "  200     1 something else",
    ].join("\n"),
  );

  it("finds every process started under the runner, and nothing else", () => {
    expect(descendantsOf(rows, 100).map((row) => row.pid)).toEqual([101, 102, 103, 104]);
  });

  it("picks out the window process, not the server on the same binary", () => {
    const windows = descendantsOf(rows, 100).filter((row) => isDevWindowProcess(row.command, repo));
    expect(windows.map((row) => row.pid)).toEqual([103]);
  });

  it("ignores the same app from a different checkout", () => {
    expect(isDevWindowProcess(electron.replace(repo, "/elsewhere/t3code"), repo)).toBe(false);
  });

  it("recognises only a desktop dev runner", () => {
    expect(isDevDesktopRunner("node scripts/dev-runner.ts dev:desktop")).toBe(true);
    expect(isDevDesktopRunner("/opt/homebrew/bin/node scripts/dev-runner.ts dev:desktop")).toBe(
      true,
    );
    expect(isDevDesktopRunner("node scripts/dev-runner.ts dev")).toBe(false);
  });
});

describe("watchStep", () => {
  const grace = 8_000;
  const start = { seen: false, missingSince: null };

  it("never quits before the window has appeared", () => {
    expect(watchStep(start, false, 60_000, grace)).toEqual({ ...start, quit: false });
  });

  it("rides out the short gap while the app rebuilds and restarts", () => {
    let state = watchStep(start, true, 0, grace);
    state = watchStep(state, false, 1_000, grace);
    state = watchStep(state, false, 3_000, grace);
    expect(state.quit).toBe(false);
    state = watchStep(state, true, 4_000, grace);
    expect(state).toEqual({ seen: true, missingSince: null, quit: false });
  });

  it("quits once the window has been gone for the whole grace period", () => {
    let state = watchStep(start, true, 0, grace);
    state = watchStep(state, false, 1_000, grace);
    expect(watchStep(state, false, 8_999, grace).quit).toBe(false);
    expect(watchStep(state, false, 9_000, grace).quit).toBe(true);
  });
});
