// MY-FEATURES: server side of my fork's custom git features. Runs a fixed set of git commands;
// the client picks an operation, never git arguments.
import {
  GitCommandError,
  type MyFeaturesGitActionInput,
  type MyFeaturesGitActionResult,
  type MyFeaturesGitInfo,
  type MyFeaturesGitInfoInput,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";

const UPSTREAM_REMOTE = "upstream";
const UPSTREAM_BRANCH = "main";
const UPSTREAM_REF = `${UPSTREAM_REMOTE}/${UPSTREAM_BRANCH}`;
const SYNC_BRANCH = "my-features";
const NETWORK_TIMEOUT_MS = 120_000;
// Commit hooks (formatters, linters) can take a while in big repos.
const COMMIT_TIMEOUT_MS = 300_000;

const lastLines = (text: string) => text.trim().split("\n").slice(-3).join(" ").slice(0, 400);

function describeStatus(code: string): string {
  if (code === "??" || code.includes("A")) return "new";
  if (code.includes("D")) return "deleted";
  if (code.includes("R")) return "renamed";
  return "changed";
}

const plural = (count: number, one: string, other: string) =>
  `${count} ${count === 1 ? one : other}`;

/** `selfDir` is a folder inside the checkout this server runs from. */
export const makeMyFeaturesGitFrom = Effect.fn("MyFeaturesGit.make")(function* (selfDir: string) {
  // Looked up rather than required, so server test layers built without git still compile.
  const git = yield* Effect.serviceOption(GitVcsDriver.GitVcsDriver);

  const run = (
    operation: string,
    cwd: string,
    args: ReadonlyArray<string>,
    options: { readonly allowNonZeroExit?: boolean; readonly timeoutMs?: number } = {},
  ) =>
    Option.isSome(git)
      ? git.value.execute({ operation: `MyFeaturesGit.${operation}`, cwd, args, ...options })
      : Effect.fail(
          new GitCommandError({
            operation: `MyFeaturesGit.${operation}`,
            command: "git",
            cwd,
            detail: "Git isn't available on this server.",
          }),
        );

  const tryRun = (operation: string, cwd: string, args: ReadonlyArray<string>) =>
    run(operation, cwd, args, { allowNonZeroExit: true }).pipe(
      Effect.map((result) => (result.exitCode === 0 ? result.stdout.trim() : null)),
    );

  const currentBranch = (cwd: string) =>
    tryRun("currentBranch", cwd, ["rev-parse", "--abbrev-ref", "HEAD"]).pipe(
      Effect.map((branch) => (branch === null || branch === "HEAD" ? null : branch)),
    );

  const hasUpstreamRemote = (cwd: string) =>
    tryRun("upstreamRemote", cwd, ["remote", "get-url", UPSTREAM_REMOTE]).pipe(
      Effect.map((url) => url !== null),
    );

  const fetchOnce = (cwd: string) =>
    run("fetchUpstream", cwd, ["fetch", "--quiet", UPSTREAM_REMOTE, UPSTREAM_BRANCH], {
      allowNonZeroExit: true,
      timeoutMs: NETWORK_TIMEOUT_MS,
    }).pipe(
      Effect.map((result) =>
        result.exitCode === 0
          ? null
          : lastLines(result.stderr || result.stdout) || "no reason given",
      ),
      Effect.catch((error: GitCommandError) => Effect.succeed(error.detail)),
    );

  /**
   * Returns why the fetch failed, or null when it worked. Retries once: opening a thread starts
   * T3 Code's own git refreshes in the same checkout, which can briefly collide with this one.
   */
  const fetchUpstream = (cwd: string) =>
    fetchOnce(cwd).pipe(
      Effect.flatMap((problem) =>
        problem === null
          ? Effect.succeed(null)
          : Effect.sleep("1500 millis").pipe(Effect.andThen(fetchOnce(cwd))),
      ),
      Effect.map((problem) =>
        problem === null
          ? null
          : `Couldn't reach the official repo just now. Press Check to try again. (Git said: ${problem})`,
      ),
    );

  const upstreamCounts = (cwd: string) =>
    tryRun("upstreamCounts", cwd, [
      "rev-list",
      "--left-right",
      "--count",
      `HEAD...${UPSTREAM_REF}`,
    ]).pipe(
      Effect.map((output) => {
        const [ahead = 0, behind = 0] = (output ?? "").split(/\s+/).map(Number);
        return { ahead, behind, known: output !== null };
      }),
    );

  const refuse = (message: string): MyFeaturesGitActionResult => ({ ok: false, message });

  const changedFiles = (cwd: string) =>
    run("changes", cwd, ["status", "--porcelain=v1", "--untracked-files=all"], {
      allowNonZeroExit: true,
    }).pipe(
      Effect.map((result) =>
        result.exitCode !== 0
          ? []
          : result.stdout
              .split("\n")
              .filter((line) => line.length > 3)
              .map((line) => ({
                kind: describeStatus(line.slice(0, 2)),
                path: line.slice(3).split(" -> ").at(-1) ?? line.slice(3),
              })),
      ),
    );

  const lastSavePoint = (cwd: string) =>
    tryRun("lastSavePoint", cwd, ["log", "-1", "--format=%s%x00%cr"]).pipe(
      Effect.map((output) => {
        if (output === null || output === "") return null;
        const [subject = "", when = ""] = output.split("\0");
        return { subject, when };
      }),
    );

  /** In a fork, `main` mirrors the official repo, so my own work never goes there. */
  const mirrorsOfficial = (cwd: string, branch: string | null) =>
    branch === UPSTREAM_BRANCH ? hasUpstreamRemote(cwd) : Effect.succeed(false);

  // A packaged app runs from inside its .app bundle, which is no git checkout.
  const selfRepo = tryRun("selfRepo", selfDir, ["rev-parse", "--show-toplevel"]).pipe(
    Effect.map((root) => (root === null || root === "" ? null : root)),
  );

  const info = Effect.fn("MyFeaturesGit.info")(function* (
    input: MyFeaturesGitInfoInput,
  ): Effect.fn.Return<MyFeaturesGitInfo, GitCommandError> {
    const cwd = input.cwd ?? (yield* selfRepo);
    const notRepo = {
      cwd,
      isRepo: false,
      branch: null,
      upstream: null,
      changes: [],
      lastSavePoint: null,
    };
    if (cwd === null) return notRepo;
    const isRepo =
      (yield* tryRun("isRepo", cwd, ["rev-parse", "--is-inside-work-tree"])) === "true";
    if (!isRepo) return notRepo;
    const branch = yield* currentBranch(cwd);
    const changes = yield* changedFiles(cwd);
    const savePoint = yield* lastSavePoint(cwd);
    const base = { cwd, isRepo, branch, changes, lastSavePoint: savePoint };
    if (!(yield* hasUpstreamRemote(cwd))) return { ...base, upstream: null };
    const fetchError = input.fetchUpstream ? yield* fetchUpstream(cwd) : null;
    const counts = yield* upstreamCounts(cwd);
    const notChecked = counts.known ? null : "Not checked yet. Press Check.";
    const problem = fetchError ?? notChecked;
    return {
      ...base,
      upstream: {
        ahead: counts.ahead,
        behind: counts.behind,
        ...(problem === null ? {} : { fetchError: problem }),
      },
    };
  });

  const syncUpstream = Effect.fn("MyFeaturesGit.syncUpstream")(function* (cwd: string) {
    const branch = yield* currentBranch(cwd);
    if (branch !== SYNC_BRANCH) {
      return refuse(
        `Sync only runs on the ${SYNC_BRANCH} branch, and this checkout is on ${branch ?? "no branch"}. Switch to ${SYNC_BRANCH} first.`,
      );
    }
    const unsaved = yield* tryRun("status", cwd, ["status", "--porcelain"]);
    if (unsaved !== "") {
      return refuse(
        "You have unsaved changes. Make a save point (commit) first, so they can't get mixed up with the official updates.",
      );
    }
    if (!(yield* hasUpstreamRemote(cwd))) {
      return refuse(
        `This repo has no "${UPSTREAM_REMOTE}" remote, so there's no official version to sync from.`,
      );
    }
    const fetchError = yield* fetchUpstream(cwd);
    if (fetchError !== null) {
      return refuse(`${fetchError} Nothing was changed.`);
    }
    const { behind } = yield* upstreamCounts(cwd);
    if (behind === 0) return { ok: true, message: "Already up to date. Nothing to sync." };

    const stamp = DateTime.formatIso(yield* DateTime.now)
      .replace(/[-:]/g, "")
      .replace("T", "-")
      .slice(0, 15);
    const backupBranch = `backup/${SYNC_BRANCH}-${stamp}`;
    yield* run("backup", cwd, ["branch", backupBranch]);

    const merge = yield* run("merge", cwd, ["merge", "--no-edit", UPSTREAM_REF], {
      allowNonZeroExit: true,
      timeoutMs: NETWORK_TIMEOUT_MS,
    });
    if (merge.exitCode === 0) {
      return {
        ok: true,
        backupBranch,
        message: `Merged ${plural(behind, "official update", "official updates")} into ${SYNC_BRANCH}. How it was before is saved as ${backupBranch}. Nothing was pushed to GitHub yet.`,
      };
    }

    const conflictOutput = yield* tryRun("conflicts", cwd, [
      "diff",
      "--name-only",
      "--diff-filter=U",
    ]);
    const conflicts = (conflictOutput ?? "").split("\n").filter((line) => line.length > 0);
    yield* run("abortMerge", cwd, ["merge", "--abort"], { allowNonZeroExit: true });
    const undone = `Nothing was changed: the merge was undone and your work is exactly as it was. A backup is also saved as ${backupBranch}.`;
    if (conflicts.length === 0) {
      return {
        ok: false,
        backupBranch,
        message: `The merge failed. ${undone} (${merge.stderr.trim() || "git gave no reason"})`,
      };
    }
    return {
      ok: false,
      backupBranch,
      conflicts,
      message: `The official updates and your own changes both edited the same parts of ${plural(conflicts.length, "file", "files")}, so Git can't combine them on its own. ${undone}`,
    };
  });

  const MAIN_REFUSAL = `In your fork, ${UPSTREAM_BRANCH} mirrors the official repo, so your own work doesn't go there. Use "Try something risky" to make a branch first.`;

  const savePoint = Effect.fn("MyFeaturesGit.savePoint")(function* (cwd: string, message: string) {
    const branch = yield* currentBranch(cwd);
    if (yield* mirrorsOfficial(cwd, branch)) return refuse(MAIN_REFUSAL);
    const changes = yield* changedFiles(cwd);
    if (changes.length === 0) {
      return refuse("Nothing to save: there are no changes since your last save point.");
    }
    yield* run("stageAll", cwd, ["add", "-A"]);
    const commit = yield* run("commit", cwd, ["commit", "-m", message], {
      allowNonZeroExit: true,
      timeoutMs: COMMIT_TIMEOUT_MS,
    });
    if (commit.exitCode !== 0) {
      return refuse(
        `The save point wasn't made, and your changes are still there. Git said: ${lastLines(commit.stderr || commit.stdout)}`,
      );
    }
    return {
      ok: true,
      message: `Saved "${message}" with ${plural(changes.length, "file", "files")}.`,
    };
  });

  const newBranch = Effect.fn("MyFeaturesGit.newBranch")(function* (cwd: string, name: string) {
    const valid = yield* tryRun("checkName", cwd, ["check-ref-format", "--branch", name]);
    if (valid === null) {
      return refuse(
        `"${name}" can't be used as a branch name. Use letters, numbers and dashes, like try-new-layout.`,
      );
    }
    const exists = yield* tryRun("branchExists", cwd, [
      "rev-parse",
      "--verify",
      "--quiet",
      `refs/heads/${valid}`,
    ]);
    if (exists !== null)
      return refuse(`A branch called ${valid} already exists. Pick another name.`);
    const from = yield* currentBranch(cwd);
    const changes = yield* changedFiles(cwd);
    yield* run("switchNew", cwd, ["switch", "-c", valid]);
    const carried = changes.length > 0 ? " Your unsaved changes came along." : "";
    const back = from === null ? "" : ` To give up on it, switch back to ${from}.`;
    return {
      ok: true,
      message: `You're now on ${valid}, a copy of ${from ?? "where you were"}.${carried}${back}`,
    };
  });

  const goBack = Effect.fn("MyFeaturesGit.goBack")(function* (cwd: string) {
    const savePointNow = yield* lastSavePoint(cwd);
    if (savePointNow === null) return refuse("There's no save point to go back to yet.");
    const changes = yield* changedFiles(cwd);
    if (changes.length === 0)
      return { ok: true, message: "Nothing to undo. You're already at your last save point." };
    yield* run("resetHard", cwd, ["reset", "--hard", "HEAD"]);
    yield* run("clean", cwd, ["clean", "-fd"]);
    return {
      ok: true,
      message: `Went back to your last save point ("${savePointNow.subject}"). Threw away changes to ${plural(changes.length, "file", "files")}.`,
    };
  });

  const backup = Effect.fn("MyFeaturesGit.backup")(function* (cwd: string) {
    const branch = yield* currentBranch(cwd);
    if (branch === null) return refuse("You're not on a branch, so there's nothing to back up.");
    if (yield* mirrorsOfficial(cwd, branch)) return refuse(MAIN_REFUSAL);
    const origin = yield* tryRun("originRemote", cwd, ["remote", "get-url", "origin"]);
    if (origin === null) return refuse("This repo has no GitHub (origin) remote to back up to.");
    const tracking = yield* tryRun("tracking", cwd, [
      "rev-parse",
      "--abbrev-ref",
      "--symbolic-full-name",
      "@{u}",
    ]);
    const push = yield* run(
      "push",
      cwd,
      tracking === null ? ["push", "-u", "origin", branch] : ["push"],
      { allowNonZeroExit: true, timeoutMs: COMMIT_TIMEOUT_MS },
    );
    if (push.exitCode !== 0) {
      const output = `${push.stderr}\n${push.stdout}`;
      if (/rejected|non-fast-forward|fetch first/.test(output)) {
        return refuse(
          "GitHub has save points this computer doesn't have, so the backup was refused. Nothing was overwritten. Bring those save points in first (for example, ask an agent to pull).",
        );
      }
      return refuse(`The backup didn't work. Git said: ${lastLines(output)}`);
    }
    const unsaved = (yield* changedFiles(cwd)).length;
    const note = unsaved > 0 ? " Unsaved changes aren't included; make a save point first." : "";
    return { ok: true, message: `Backed up ${branch} to GitHub.${note}` };
  });

  const action = Effect.fn("MyFeaturesGit.action")(function* (input: MyFeaturesGitActionInput) {
    switch (input.operation._tag) {
      case "syncUpstream":
        return yield* syncUpstream(input.cwd);
      case "savePoint":
        return yield* savePoint(input.cwd, input.operation.message);
      case "newBranch":
        return yield* newBranch(input.cwd, input.operation.name);
      case "goBack":
        return yield* goBack(input.cwd);
      case "backup":
        return yield* backup(input.cwd);
    }
  });

  return { info, action };
});

export const makeMyFeaturesGit = makeMyFeaturesGitFrom(import.meta.dirname);
