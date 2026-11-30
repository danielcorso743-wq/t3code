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

const plural = (count: number, one: string, other: string) =>
  `${count} ${count === 1 ? one : other}`;

export const makeMyFeaturesGit = Effect.gen(function* () {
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

  /** Returns why the fetch failed, or null when it worked. */
  const fetchUpstream = (cwd: string) =>
    run("fetchUpstream", cwd, ["fetch", "--quiet", UPSTREAM_REMOTE, UPSTREAM_BRANCH], {
      timeoutMs: NETWORK_TIMEOUT_MS,
    }).pipe(
      Effect.match({
        onFailure: (error) => error.detail,
        onSuccess: () => null,
      }),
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

  const info = Effect.fn("MyFeaturesGit.info")(function* (
    input: MyFeaturesGitInfoInput,
  ): Effect.fn.Return<MyFeaturesGitInfo, GitCommandError> {
    const isRepo =
      (yield* tryRun("isRepo", input.cwd, ["rev-parse", "--is-inside-work-tree"])) === "true";
    if (!isRepo) return { isRepo, branch: null, upstream: null };
    const branch = yield* currentBranch(input.cwd);
    if (!(yield* hasUpstreamRemote(input.cwd))) return { isRepo, branch, upstream: null };
    const fetchError = input.fetchUpstream ? yield* fetchUpstream(input.cwd) : null;
    const counts = yield* upstreamCounts(input.cwd);
    const notChecked = counts.known ? null : "Not checked yet. Press Check.";
    const problem = fetchError ?? notChecked;
    return {
      isRepo,
      branch,
      upstream: {
        ahead: counts.ahead,
        behind: counts.behind,
        ...(problem === null ? {} : { fetchError: problem }),
      },
    };
  });

  const syncUpstream = Effect.fn("MyFeaturesGit.syncUpstream")(function* (cwd: string) {
    const refuse = (message: string): MyFeaturesGitActionResult => ({ ok: false, message });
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
      return refuse(`Couldn't download the official updates. Nothing was changed. (${fetchError})`);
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

  const action = Effect.fn("MyFeaturesGit.action")(function* (input: MyFeaturesGitActionInput) {
    switch (input.operation._tag) {
      case "syncUpstream":
        return yield* syncUpstream(input.cwd);
    }
  });

  return { info, action };
});
