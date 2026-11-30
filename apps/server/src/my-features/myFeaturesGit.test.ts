import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import * as ServerConfig from "../config.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import { makeMyFeaturesGit } from "./myFeaturesGit.ts";

const testLayer = GitVcsDriver.layer.pipe(
  Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "my-features-git-" })),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

const fixture = Effect.fn("test.myFeaturesGitFixture")(function* (options?: {
  readonly withUpstream?: boolean;
}) {
  const fs = yield* FileSystem.FileSystem;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const root = yield* fs.realPath(yield* fs.makeTempDirectoryScoped({ prefix: "t3-my-features-" }));
  const official = `${root}/official`;
  const work = `${root}/work`;
  const run = (cwd: string, args: ReadonlyArray<string>) =>
    git.execute({ operation: "test.fixture", cwd, args }).pipe(Effect.map((r) => r.stdout.trim()));
  const configure = (cwd: string) =>
    run(cwd, ["config", "user.name", "Test"]).pipe(
      Effect.andThen(run(cwd, ["config", "user.email", "test@example.com"])),
      Effect.andThen(run(cwd, ["config", "commit.gpgsign", "false"])),
    );
  const commitFile = Effect.fn("test.commitFile")(function* (
    cwd: string,
    file: string,
    content: string,
  ) {
    yield* fs.writeFileString(`${cwd}/${file}`, content);
    yield* run(cwd, ["add", file]);
    yield* run(cwd, ["commit", "-m", `edit ${file}`]);
  });

  yield* fs.makeDirectory(official, { recursive: true });
  yield* run(official, ["init", "--initial-branch=main"]);
  yield* configure(official);
  yield* commitFile(official, "that-file", "line one\n");
  yield* commitFile(official, "other-file", "other\n");

  yield* run(root, ["clone", official, "work"]);
  yield* configure(work);
  if (options?.withUpstream === false) {
    yield* run(work, ["remote", "remove", "origin"]);
  } else {
    yield* run(work, ["remote", "rename", "origin", "upstream"]);
  }
  yield* run(work, ["checkout", "-b", "my-features"]);

  const feature = yield* makeMyFeaturesGit;
  return {
    fs,
    official,
    work,
    run,
    commitFile,
    feature,
    sync: (cwd = work) => feature.action({ cwd, operation: { _tag: "syncUpstream" } }),
    branchExists: (name: string) =>
      git
        .execute({
          operation: "test.branchExists",
          cwd: work,
          args: ["rev-parse", "--verify", "--quiet", name],
          allowNonZeroExit: true,
        })
        .pipe(Effect.map((r) => r.exitCode === 0)),
  };
});

describe("makeMyFeaturesGit", () => {
  describe("info", () => {
    it.effect("reports a directory that is not a repo", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const dir = yield* fs.makeTempDirectoryScoped({ prefix: "t3-my-features-plain-" });
        const feature = yield* makeMyFeaturesGit;
        expect(yield* feature.info({ cwd: dir })).toEqual({
          isRepo: false,
          branch: null,
          upstream: null,
          changes: [],
          lastSavePoint: null,
        });
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("reports no upstream when the remote is missing", () =>
      Effect.gen(function* () {
        const { feature, work } = yield* fixture({ withUpstream: false });
        expect(yield* feature.info({ cwd: work })).toMatchObject({
          isRepo: true,
          branch: "my-features",
          upstream: null,
          changes: [],
        });
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("counts commits ahead and behind after fetching", () =>
      Effect.gen(function* () {
        const { feature, work, official, commitFile } = yield* fixture();
        yield* commitFile(work, "mine", "mine\n");
        yield* commitFile(official, "new-upstream", "new\n");

        const info = yield* feature.info({ cwd: work, fetchUpstream: true });
        expect(info.branch).toBe("my-features");
        expect(info.upstream).toEqual({ ahead: 1, behind: 1 });
      }).pipe(Effect.provide(testLayer)),
    );
  });

  describe("syncUpstream", () => {
    it.effect("refuses on another branch", () =>
      Effect.gen(function* () {
        const { sync, run, work, official, commitFile } = yield* fixture();
        yield* commitFile(official, "new-upstream", "new\n");
        yield* run(work, ["checkout", "-b", "other"]);
        const head = yield* run(work, ["rev-parse", "HEAD"]);

        const result = yield* sync();
        expect(result.ok).toBe(false);
        expect(result.backupBranch).toBeUndefined();
        expect(yield* run(work, ["rev-parse", "HEAD"])).toBe(head);
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("refuses with uncommitted changes", () =>
      Effect.gen(function* () {
        const { sync, run, work, fs, official, commitFile } = yield* fixture();
        yield* commitFile(official, "new-upstream", "new\n");
        yield* fs.writeFileString(`${work}/that-file`, "dirty\n");
        const head = yield* run(work, ["rev-parse", "HEAD"]);

        const result = yield* sync();
        expect(result.ok).toBe(false);
        expect(result.backupBranch).toBeUndefined();
        expect(yield* run(work, ["rev-parse", "HEAD"])).toBe(head);
        expect(yield* fs.readFileString(`${work}/that-file`)).toBe("dirty\n");
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("merges new official commits and saves a backup branch", () =>
      Effect.gen(function* () {
        const { sync, run, work, official, commitFile, branchExists } = yield* fixture();
        yield* commitFile(work, "mine", "mine\n");
        yield* commitFile(official, "other-file", "changed upstream\n");
        const before = yield* run(work, ["rev-parse", "HEAD"]);
        const upstreamCommit = yield* run(official, ["rev-parse", "HEAD"]);

        const result = yield* sync();
        expect(result.ok).toBe(true);
        expect(result.backupBranch).toMatch(/^backup\/my-features-\d{8}-\d{6}$/);
        expect(yield* run(work, ["rev-parse", result.backupBranch!])).toBe(before);
        expect(yield* branchExists(result.backupBranch!)).toBe(true);
        yield* run(work, ["merge-base", "--is-ancestor", upstreamCommit, "HEAD"]);
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("does nothing when already up to date", () =>
      Effect.gen(function* () {
        const { sync, run, work } = yield* fixture();
        const head = yield* run(work, ["rev-parse", "HEAD"]);

        const result = yield* sync();
        expect(result.ok).toBe(true);
        expect(result.message.toLowerCase()).toContain("up to date");
        expect(result.backupBranch).toBeUndefined();
        expect(yield* run(work, ["branch", "--list", "backup/*"])).toBe("");
        expect(yield* run(work, ["rev-parse", "HEAD"])).toBe(head);
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("undoes a conflicting merge and lists the files", () =>
      Effect.gen(function* () {
        const { sync, run, work, official, fs, commitFile } = yield* fixture();
        yield* commitFile(work, "that-file", "mine\n");
        yield* commitFile(official, "that-file", "theirs\n");
        const head = yield* run(work, ["rev-parse", "HEAD"]);

        const result = yield* sync();
        expect(result.ok).toBe(false);
        expect(result.conflicts).toEqual(["that-file"]);
        expect(yield* run(work, ["rev-parse", "HEAD"])).toBe(head);
        expect(yield* run(work, ["status", "--porcelain"])).toBe("");
        expect(yield* fs.exists(`${work}/.git/MERGE_HEAD`)).toBe(false);
      }).pipe(Effect.provide(testLayer)),
    );
  });
});
