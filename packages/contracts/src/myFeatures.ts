import * as Schema from "effect/Schema";

import { RunId, ThreadId, TrimmedNonEmptyString } from "./baseSchemas.ts";
import { ModelSelection } from "./modelSelection.ts";

// MY-FEATURES: wire schemas for my fork's custom git features (sync with official, git panel).

export const MyFeaturesGitInfoInput = Schema.Struct({
  /** Omitted: the checkout this app itself runs from (Update my version). */
  cwd: Schema.optional(TrimmedNonEmptyString),
  fetchUpstream: Schema.optional(Schema.Boolean),
});
export type MyFeaturesGitInfoInput = typeof MyFeaturesGitInfoInput.Type;

export const MyFeaturesUpstreamInfo = Schema.Struct({
  behind: Schema.Number,
  ahead: Schema.Number,
  fetchError: Schema.optional(Schema.String),
});
export type MyFeaturesUpstreamInfo = typeof MyFeaturesUpstreamInfo.Type;

export const MyFeaturesChangedFile = Schema.Struct({
  path: Schema.String,
  /** Plain English: "changed", "new", "deleted", "renamed". */
  kind: Schema.String,
});
export type MyFeaturesChangedFile = typeof MyFeaturesChangedFile.Type;

export const MyFeaturesSavePoint = Schema.Struct({
  subject: Schema.String,
  /** Git's relative date, such as "5 minutes ago". */
  when: Schema.String,
});
export type MyFeaturesSavePoint = typeof MyFeaturesSavePoint.Type;

export const MyFeaturesGitInfo = Schema.Struct({
  /** The checkout that was read; actions must use it. */
  cwd: Schema.NullOr(Schema.String),
  isRepo: Schema.Boolean,
  branch: Schema.NullOr(Schema.String),
  upstream: Schema.NullOr(MyFeaturesUpstreamInfo),
  changes: Schema.Array(MyFeaturesChangedFile),
  lastSavePoint: Schema.NullOr(MyFeaturesSavePoint),
});
export type MyFeaturesGitInfo = typeof MyFeaturesGitInfo.Type;

export const MyFeaturesGitOperation = Schema.Union([
  Schema.TaggedStruct("syncUpstream", {}),
  Schema.TaggedStruct("savePoint", { message: TrimmedNonEmptyString }),
  Schema.TaggedStruct("newBranch", { name: TrimmedNonEmptyString }),
  Schema.TaggedStruct("goBack", {}),
  Schema.TaggedStruct("backup", {}),
]);
export type MyFeaturesGitOperation = typeof MyFeaturesGitOperation.Type;

export const MyFeaturesGitActionInput = Schema.Struct({
  cwd: TrimmedNonEmptyString,
  operation: MyFeaturesGitOperation,
});
export type MyFeaturesGitActionInput = typeof MyFeaturesGitActionInput.Type;

/** `message` is plain English for the person; `ok: false` means nothing was changed. */
export const MyFeaturesGitActionResult = Schema.Struct({
  ok: Schema.Boolean,
  message: Schema.String,
  backupBranch: Schema.optional(Schema.String),
  conflicts: Schema.optional(Schema.Array(Schema.String)),
});
export type MyFeaturesGitActionResult = typeof MyFeaturesGitActionResult.Type;

// MY-FEATURES: AI jobs for my fork's features. Each job returns plain text for the person.
export const MyFeaturesAiJob = Schema.Union([
  Schema.TaggedStruct("explainTurn", {
    threadId: ThreadId,
    runId: RunId,
    turnCount: Schema.Number,
  }),
  Schema.TaggedStruct("secondOpinion", {
    threadId: ThreadId,
    /** The latest checkpointed turn, or 0 when nothing has changed yet. */
    turnCount: Schema.Number,
    modelSelection: ModelSelection,
  }),
  Schema.TaggedStruct("improvePrompt", { text: TrimmedNonEmptyString }),
]);
export type MyFeaturesAiJob = typeof MyFeaturesAiJob.Type;

export const MyFeaturesAiInput = Schema.Struct({ job: MyFeaturesAiJob });
export type MyFeaturesAiInput = typeof MyFeaturesAiInput.Type;

/** `ok: false` means `text` explains in plain English why there's no answer. */
export const MyFeaturesAiResult = Schema.Struct({ ok: Schema.Boolean, text: Schema.String });
export type MyFeaturesAiResult = typeof MyFeaturesAiResult.Type;
