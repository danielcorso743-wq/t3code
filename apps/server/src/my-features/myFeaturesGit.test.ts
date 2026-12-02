import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import type { MyFeaturesGitActionInput } from "@t3tools/contracts";
import * as ServerConfig from "../config.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import { makeMyFeaturesGit, makeMyFeaturesGitFrom } from "./myFeaturesGit.ts";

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
    root,
    configure,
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
          cwd: dir,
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

    it.effect("without a cwd, reads the checkout the app runs from", () =>
      Effect.gen(function* () {
        const { work, fs, official, commitFile } = yield* fixture();
        yield* fs.makeDirectory(`${work}/apps/server`, { recursive: true });
        yield* commitFile(official, "new-upstream", "new\n");
        const feature = yield* makeMyFeaturesGitFrom(`${work}/apps/server`);

        const info = yield* feature.info({ fetchUpstream: true });
        expect(info).toMatchObject({ cwd: work, isRepo: true, branch: "my-features" });
        expect(info.upstream).toEqual({ ahead: 0, behind: 1 });
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("without a cwd, reports no repo when the app isn't run from a checkout", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const dir = yield* fs.makeTempDirectoryScoped({ prefix: "t3-my-features-packaged-" });
        const feature = yield* makeMyFeaturesGitFrom(dir);
        expect(yield* feature.info({})).toMatchObject({ cwd: null, isRepo: false });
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

const actionOf = (operation: MyFeaturesGitActionInput["operation"]) => operation;

const remoteFixture = Effect.fn("test.myFeaturesGitRemoteFixture")(function* () {
  const base = yield* fixture({ withUpstream: false });
  const { root, work, run, configure } = base;
  const bare = `${root}/bare.git`;
  yield* run(root, ["init", "--bare", "--initial-branch=main", "bare.git"]);
  yield* run(work, ["remote", "add", "origin", bare]);
  return {
    ...base,
    bare,
    backup: () => base.feature.action({ cwd: work, operation: actionOf({ _tag: "backup" }) }),
    secondClone: Effect.fn("test.secondClone")(function* () {
      const clone = `${root}/second`;
      yield* run(root, ["clone", bare, "second"]);
      yield* configure(clone);
      return clone;
    }),
  };
});

describe("makeMyFeaturesGit git panel", () => {
  describe("info", () => {
    it.effect("lists changed, new and deleted files and the last save point", () =>
      Effect.gen(function* () {
        const { feature, work, fs, run } = yield* fixture({ withUpstream: false });
        yield* fs.writeFileString(`${work}/that-file`, "edited\n");
        yield* fs.writeFileString(`${work}/brand-new`, "new\n");
        yield* fs.remove(`${work}/other-file`);
        const info = yield* feature.info({ cwd: work });
        expect(info.changes).toContainEqual({ path: "that-file", kind: "changed" });
        expect(info.changes).toContainEqual({ path: "brand-new", kind: "new" });
        expect(info.changes).toContainEqual({ path: "other-file", kind: "deleted" });
        const subject = yield* run(work, ["log", "-1", "--format=%s"]);
        expect(info.lastSavePoint?.subject).toBe(subject);
        expect(info.lastSavePoint?.when.length).toBeGreaterThan(0);
      }).pipe(Effect.provide(testLayer)),
    );
  });

  describe("savePoint", () => {
    it.effect("commits changes and leaves the tree clean", () =>
      Effect.gen(function* () {
        const { feature, work, fs, run } = yield* fixture({ withUpstream: false });
        yield* fs.writeFileString(`${work}/that-file`, "edited\n");
        yield* fs.writeFileString(`${work}/brand-new`, "new\n");
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "savePoint", message: "my save" }),
        });
        expect(result.ok).toBe(true);
        expect(yield* run(work, ["log", "-1", "--format=%s"])).toBe("my save");
        expect(yield* run(work, ["status", "--porcelain"])).toBe("");
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("refuses when there are no changes", () =>
      Effect.gen(function* () {
        const { feature, work, run } = yield* fixture({ withUpstream: false });
        const head = yield* run(work, ["rev-parse", "HEAD"]);
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "savePoint", message: "my save" }),
        });
        expect(result.ok).toBe(false);
        expect(yield* run(work, ["rev-parse", "HEAD"])).toBe(head);
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("refuses on main when an upstream remote exists", () =>
      Effect.gen(function* () {
        const { feature, work, fs, run } = yield* fixture();
        yield* run(work, ["checkout", "main"]);
        yield* fs.writeFileString(`${work}/that-file`, "edited\n");
        const head = yield* run(work, ["rev-parse", "HEAD"]);
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "savePoint", message: "my save" }),
        });
        expect(result.ok).toBe(false);
        expect(yield* run(work, ["rev-parse", "HEAD"])).toBe(head);
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("allows main when there is no upstream remote", () =>
      Effect.gen(function* () {
        const { feature, work, fs, run } = yield* fixture({ withUpstream: false });
        yield* run(work, ["checkout", "main"]);
        yield* fs.writeFileString(`${work}/that-file`, "edited\n");
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "savePoint", message: "my save" }),
        });
        expect(result.ok).toBe(true);
        expect(yield* run(work, ["log", "-1", "--format=%s"])).toBe("my save");
      }).pipe(Effect.provide(testLayer)),
    );
  });

  describe("newBranch", () => {
    const create = (
      feature: Effect.Success<ReturnType<typeof fixture>>["feature"],
      cwd: string,
      name: string,
    ) => feature.action({ cwd, operation: actionOf({ _tag: "newBranch", name }) });

    it.effect("creates the branch and keeps uncommitted changes", () =>
      Effect.gen(function* () {
        const { feature, work, fs, run } = yield* fixture({ withUpstream: false });
        yield* fs.writeFileString(`${work}/that-file`, "edited\n");
        const result = yield* create(feature, work, "try-it");
        expect(result.ok).toBe(true);
        expect(yield* run(work, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe("try-it");
        expect(yield* fs.readFileString(`${work}/that-file`)).toBe("edited\n");
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("rejects an invalid name", () =>
      Effect.gen(function* () {
        const { feature, work, run } = yield* fixture({ withUpstream: false });
        const result = yield* create(feature, work, "bad name..lock");
        expect(result.ok).toBe(false);
        expect(yield* run(work, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe("my-features");
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("rejects an existing branch name", () =>
      Effect.gen(function* () {
        const { feature, work, run } = yield* fixture({ withUpstream: false });
        const result = yield* create(feature, work, "main");
        expect(result.ok).toBe(false);
        expect(yield* run(work, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe("my-features");
      }).pipe(Effect.provide(testLayer)),
    );
  });

  describe("goBack", () => {
    it.effect("restores tracked files, removes untracked ones and keeps ignored ones", () =>
      Effect.gen(function* () {
        const { feature, work, fs, commitFile } = yield* fixture({ withUpstream: false });
        yield* commitFile(work, ".gitignore", ".env\n");
        yield* fs.writeFileString(`${work}/.env`, "SECRET=1\n");
        yield* fs.writeFileString(`${work}/that-file`, "edited\n");
        yield* fs.writeFileString(`${work}/loose`, "x\n");
        yield* fs.makeDirectory(`${work}/newdir`, { recursive: true });
        yield* fs.writeFileString(`${work}/newdir/inner`, "x\n");
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "goBack" }),
        });
        expect(result.ok).toBe(true);
        expect(yield* fs.readFileString(`${work}/that-file`)).toBe("line one\n");
        expect(yield* fs.exists(`${work}/loose`)).toBe(false);
        expect(yield* fs.exists(`${work}/newdir`)).toBe(false);
        expect(yield* fs.readFileString(`${work}/.env`)).toBe("SECRET=1\n");
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("says there is nothing to undo when clean", () =>
      Effect.gen(function* () {
        const { feature, work } = yield* fixture({ withUpstream: false });
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "goBack" }),
        });
        expect(result.ok).toBe(true);
        expect(result.message).toContain("Nothing to undo");
      }).pipe(Effect.provide(testLayer)),
    );
  });

  describe("backup", () => {
    it.effect("pushes the first time and again after another commit", () =>
      Effect.gen(function* () {
        const { backup, bare, work, run, commitFile } = yield* remoteFixture();
        expect((yield* backup()).ok).toBe(true);
        expect(yield* run(bare, ["--git-dir=.", "rev-parse", "refs/heads/my-features"])).toBe(
          yield* run(work, ["rev-parse", "HEAD"]),
        );
        yield* commitFile(work, "later", "later\n");
        expect((yield* backup()).ok).toBe(true);
        expect(yield* run(bare, ["--git-dir=.", "rev-parse", "refs/heads/my-features"])).toBe(
          yield* run(work, ["rev-parse", "HEAD"]),
        );
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("fails without an origin remote", () =>
      Effect.gen(function* () {
        const { feature, work } = yield* fixture({ withUpstream: false });
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "backup" }),
        });
        expect(result.ok).toBe(false);
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("refuses a rejected push without forcing", () =>
      Effect.gen(function* () {
        const { backup, bare, work, run, commitFile, secondClone } = yield* remoteFixture();
        expect((yield* backup()).ok).toBe(true);
        const clone = yield* secondClone();
        yield* run(clone, ["checkout", "my-features"]);
        yield* commitFile(clone, "remote-only", "r\n");
        yield* run(clone, ["push", "origin", "my-features"]);
        const remoteHead = yield* run(bare, ["--git-dir=.", "rev-parse", "refs/heads/my-features"]);
        yield* commitFile(work, "local-only", "l\n");

        const result = yield* backup();
        expect(result.ok).toBe(false);
        expect(result.message).toContain("refused");
        expect(yield* run(bare, ["--git-dir=.", "rev-parse", "refs/heads/my-features"])).toBe(
          remoteHead,
        );
      }).pipe(Effect.provide(testLayer)),
    );

    it.effect("refuses on main when an upstream remote exists", () =>
      Effect.gen(function* () {
        const { feature, work, run } = yield* fixture();
        yield* run(work, ["remote", "add", "origin", `${work}/../official`]);
        yield* run(work, ["checkout", "main"]);
        const result = yield* feature.action({
          cwd: work,
          operation: actionOf({ _tag: "backup" }),
        });
        expect(result.ok).toBe(false);
      }).pipe(Effect.provide(testLayer)),
    );
  });
});
