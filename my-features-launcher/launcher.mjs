// MY-FEATURES: the Dock launcher (feature 13). Started by "T3 Code (Mine).app" with its output
// going to .t3/launcher.log, so no Terminal has to stay open. See docs/my-features/dock-launcher.md.
import * as NodeChildProcess from "node:child_process";
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import {
  descendantsOf,
  isDevDesktopRunner,
  isDevWindowProcess,
  parseOwnerPid,
  parseProcessList,
  watchStep,
} from "./launcherLogic.mjs";

const repo = NodePath.resolve(import.meta.dirname, "..");
// Only for testing the launcher against throwaway data; normal use leaves it unset.
const testHome = process.env.T3CODE_LAUNCHER_HOME_DIR?.trim() || null;
const stateDir = testHome
  ? NodePath.join(testHome, "userdata")
  : NodePath.join(NodeOS.homedir(), ".t3", "dev");
const logPath = NodePath.join(repo, ".t3", "launcher.log");
const installedLockFile = NodePath.join(repo, ".t3", "launcher-installed-lock.sha256");
const TITLE = "T3 Code (Mine)";
const WINDOW_APP = "T3 Code (Dev)";
const POLL_MS = 2_000;
const QUIT_GRACE_MS = 8_000;
const STOP_WAIT_MS = 20_000;
// The very first start builds everything, which can take several minutes.
const FIRST_WINDOW_TIMEOUT_MS = 15 * 60_000;
const MAX_LOG_BYTES = 5 * 1024 * 1024;

const log = (text) => console.log(`[${new Date().toISOString()}] [launcher] ${text}`);

const appleString = (text) => `"${text.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
const osascript = (script) =>
  NodeChildProcess.spawnSync("osascript", ["-e", script], { encoding: "utf8" });
const notify = (text) =>
  osascript(`display notification ${appleString(text)} with title ${appleString(TITLE)}`);
const alert = (text) =>
  osascript(
    `display alert ${appleString(TITLE)} message ${appleString(text)} as critical buttons {"OK"} default button "OK"`,
  );
/** True only when the person clicks `yes`; Cancel makes osascript fail. */
const ask = (text, yes) => {
  const result = osascript(
    `display dialog ${appleString(text)} with title ${appleString(TITLE)} buttons {"Cancel", ${appleString(yes)}} default button ${appleString(yes)}`,
  );
  return result.status === 0 && result.stdout.includes(yes);
};

const readText = (path) => {
  try {
    return NodeFS.readFileSync(path, "utf8");
  } catch {
    return "";
  }
};

const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
};

const processList = () =>
  parseProcessList(
    NodeChildProcess.spawnSync("ps", ["-axo", "pid=,ppid=,command="], { encoding: "utf8" }).stdout,
  );

const workingDirectoryOf = (pid) => {
  const output = NodeChildProcess.spawnSync("lsof", ["-a", "-p", String(pid), "-d", "cwd", "-Fn"], {
    encoding: "utf8",
  }).stdout;
  return (
    output
      .split("\n")
      .find((line) => line.startsWith("n"))
      ?.slice(1) ?? null
  );
};

const waitForExit = async (pid, timeoutMs) => {
  const deadline = Date.now() + timeoutMs;
  while (isAlive(pid) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return !isAlive(pid);
};

/** Returns false when the launcher should stop here. */
async function handleRunningCopy() {
  const rows = processList();
  if (rows.some((row) => isDevWindowProcess(row.command, repo))) {
    log("Already open; bringing the window to the front.");
    osascript(`tell application ${appleString(WINDOW_APP)} to activate`);
    return false;
  }
  const ownerPid = parseOwnerPid(readText(NodePath.join(stateDir, "dev-runner-owner.txt")));
  const owner = ownerPid === null ? undefined : rows.find((row) => row.pid === ownerPid);
  if (owner === undefined) return true;
  if (!isDevDesktopRunner(owner.command) || workingDirectoryOf(owner.pid) !== repo) {
    if (/\bscripts\/dev-runner\.ts\b/.test(owner.command)) {
      alert(
        "Another developer copy of T3 Code (started from a Terminal) is using the same data. Stop it first (Ctrl+C in its Terminal), then click the Dock icon again.",
      );
      return false;
    }
    return true;
  }
  const stop = ask(
    "An earlier copy of T3 Code is still running in the background, with no window. Stop it and start fresh?",
    "Stop it and start",
  );
  if (!stop) return false;
  log(`Stopping the leftover dev runner (pid ${owner.pid}).`);
  process.kill(owner.pid, "SIGTERM");
  if (await waitForExit(owner.pid, STOP_WAIT_MS)) return true;
  alert(
    `The earlier copy didn't stop. Try again in a minute, or restart your Mac. Details: ${logPath}`,
  );
  return false;
}

function installIfNeeded() {
  const lockHash = NodeCrypto.createHash("sha256")
    .update(readText(NodePath.join(repo, "pnpm-lock.yaml")))
    .digest("hex");
  if (readText(installedLockFile).trim() === lockHash) return true;
  log("pnpm-lock.yaml changed since the last start; running vp i.");
  notify("Installing updates first. This can take a minute or two.");
  const install = NodeChildProcess.spawnSync("vp", ["i"], { cwd: repo, stdio: "inherit" });
  if (install.status !== 0) {
    alert(`Installing updates failed, so T3 Code wasn't started. Details: ${logPath}`);
    return false;
  }
  NodeFS.writeFileSync(installedLockFile, `${lockHash}\n`);
  return true;
}

function startAndWatch() {
  const args = ["scripts/dev-runner.ts", "dev:desktop"];
  if (testHome) args.push("--home-dir", testHome, "--no-seed");
  log(`Starting: node ${args.join(" ")}`);
  notify("Starting your version of T3 Code. The window appears in about a minute.");
  const runner = NodeChildProcess.spawn(process.execPath, args, {
    cwd: repo,
    stdio: ["ignore", "inherit", "inherit"],
  });
  const startedAt = Date.now();
  let state = { seen: false, missingSince: null };
  let stopping = false;

  const stop = (reason) => {
    if (stopping) return;
    stopping = true;
    log(reason);
    runner.kill("SIGTERM");
    setTimeout(() => {
      if (runner.exitCode === null && runner.signalCode === null) runner.kill("SIGKILL");
    }, STOP_WAIT_MS).unref();
  };

  const timer = setInterval(() => {
    const alive = descendantsOf(processList(), runner.pid).some((row) =>
      isDevWindowProcess(row.command, repo),
    );
    state = watchStep(state, alive, Date.now(), QUIT_GRACE_MS);
    if (state.quit) {
      stop("The window was closed; stopping everything the launcher started.");
    } else if (!state.seen && Date.now() - startedAt > FIRST_WINDOW_TIMEOUT_MS) {
      stop("The window never appeared; giving up.");
      alert(`T3 Code didn't open after 15 minutes, so it was stopped. Details: ${logPath}`);
    }
  }, POLL_MS);

  runner.once("exit", (code, signal) => {
    clearInterval(timer);
    log(`Dev runner exited (code ${code}, signal ${signal}).`);
    if (!stopping) alert(`T3 Code stopped unexpectedly. Details: ${logPath}`);
    process.exit(0);
  });
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) {
    process.once(signal, () => stop(`The launcher got ${signal}; stopping.`));
  }
}

try {
  if (NodeFS.statSync(logPath).size > MAX_LOG_BYTES) NodeFS.truncateSync(logPath);
} catch {
  // No log yet.
}
log(`Clicked (repo ${repo}).`);
if ((await handleRunningCopy()) && installIfNeeded()) startAndWatch();
