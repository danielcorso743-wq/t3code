// MY-FEATURES: decisions for the Dock launcher (feature 13), kept pure so they can be tested.

/** The dev runner's lock file reads like "pid 8031, dev:desktop, server port 13773, ...". */
export function parseOwnerPid(text) {
  const match = /\bpid (\d+)\b/.exec(text);
  return match ? Number(match[1]) : null;
}

/** Rows from `ps -axo pid=,ppid=,command=`. */
export function parseProcessList(stdout) {
  const rows = [];
  for (const line of stdout.split("\n")) {
    const match = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
    if (match) rows.push({ pid: Number(match[1]), ppid: Number(match[2]), command: match[3] });
  }
  return rows;
}

export function descendantsOf(rows, rootPid) {
  const children = new Map();
  for (const row of rows) {
    const list = children.get(row.ppid) ?? [];
    list.push(row);
    children.set(row.ppid, list);
  }
  const found = [];
  const queue = [rootPid];
  while (queue.length > 0) {
    for (const child of children.get(queue.shift()) ?? []) {
      found.push(child);
      queue.push(child.pid);
    }
  }
  return found;
}

/**
 * The T3 Code (Dev) window's main process. The server runs on the same Electron binary
 * (with bin.mjs), and Chromium helpers live in "Electron Helper" binaries, so both are excluded.
 */
export function isDevWindowProcess(command, repo) {
  return (
    command.startsWith(`${repo}/apps/desktop/.electron-runtime/`) &&
    /\/Contents\/MacOS\/Electron( |$)/.test(command) &&
    !command.includes("bin.mjs")
  );
}

export function isDevDesktopRunner(command) {
  return /\bscripts\/dev-runner\.ts dev:desktop\b/.test(command);
}

/**
 * Decides when the window is really gone. It also closes for a moment whenever the app's own code
 * is rebuilt, so only a window missing for `graceMs` counts as quit.
 */
export function watchStep(state, windowAlive, now, graceMs) {
  if (windowAlive) return { seen: true, missingSince: null, quit: false };
  if (!state.seen) return { ...state, quit: false };
  const missingSince = state.missingSince ?? now;
  return { seen: true, missingSince, quit: now - missingSince >= graceMs };
}
