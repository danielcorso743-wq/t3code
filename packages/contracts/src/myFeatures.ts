import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";

// MY-FEATURES: wire schemas for my fork's custom git features (sync with official, git panel).

export const MyFeaturesGitInfoInput = Schema.Struct({
  cwd: TrimmedNonEmptyString,
  fetchUpstream: Schema.optional(Schema.Boolean),
});
export type MyFeaturesGitInfoInput = typeof MyFeaturesGitInfoInput.Type;

export const MyFeaturesUpstreamInfo = Schema.Struct({
  behind: Schema.Number,
  ahead: Schema.Number,
  fetchError: Schema.optional(Schema.String),
});
export type MyFeaturesUpstreamInfo = typeof MyFeaturesUpstreamInfo.Type;

export const MyFeaturesGitInfo = Schema.Struct({
  isRepo: Schema.Boolean,
  branch: Schema.NullOr(Schema.String),
  upstream: Schema.NullOr(MyFeaturesUpstreamInfo),
});
export type MyFeaturesGitInfo = typeof MyFeaturesGitInfo.Type;

export const MyFeaturesGitOperation = Schema.Union([Schema.TaggedStruct("syncUpstream", {})]);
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
