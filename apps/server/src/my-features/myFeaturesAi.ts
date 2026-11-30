// MY-FEATURES: AI jobs for my fork's features, run with the text-generation model.
import type { MyFeaturesAiInput, MyFeaturesAiResult, RunId, ThreadId } from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";

import * as CheckpointDiffQuery from "../checkpointing/CheckpointDiffQuery.ts";
import * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TextGeneration from "../textGeneration/TextGeneration.ts";

const MAX_DIFF_CHARS = 40_000;
const MAX_MESSAGE_CHARS = 4_000;

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max)}\n[…cut for length]`;

const changedFilesOf = (diff: string) =>
  [...diff.matchAll(/^diff --git a\/.+? b\/(.+)$/gm)].map((match) => match[1]!);

function buildExplainTurnPrompt(input: {
  readonly request: string;
  readonly reply: string;
  readonly diff: string;
}) {
  const files = changedFilesOf(input.diff);
  return [
    "You explain code changes to a beginner who doesn't read code.",
    "Below is what they asked a coding agent, what the agent replied, and the exact changes it made.",
    "Write a short explanation in plain English (under 150 words, no code, no jargon), in exactly this format:",
    "",
    "What changed: <one or two sentences about which parts of the app changed, in everyday words>",
    "Why: <one sentence linking the change to what they asked>",
    "What to test:",
    "- <something concrete to click or try>",
    "- <another>",
    "Risk: <Low, Medium or High> - <one short reason>",
    "",
    "Judge risk by how much could break: Low for text, styling or isolated additions; Medium for changed behavior in one area; High for data, security, settings, deleted code or many areas.",
    "Return only the explanation text.",
    "",
    "<request>",
    clip(input.request, MAX_MESSAGE_CHARS),
    "</request>",
    "<agent_reply>",
    clip(input.reply, MAX_MESSAGE_CHARS),
    "</agent_reply>",
    `<changed_files count="${files.length}">`,
    files.join("\n"),
    "</changed_files>",
    "<diff>",
    clip(input.diff, MAX_DIFF_CHARS),
    "</diff>",
  ].join("\n");
}

const failureText = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  const detail =
    typeof error === "object" && error !== null && "detail" in error
      ? String(error.detail)
      : error instanceof Error
        ? error.message
        : "unknown error";
  return `Couldn't make an explanation. (${detail})`;
};

export const makeMyFeaturesAi = Effect.gen(function* () {
  // Looked up rather than required, so server test layers built without them still compile.
  const textGeneration = yield* Effect.serviceOption(TextGeneration.TextGeneration);
  const diffs = yield* Effect.serviceOption(CheckpointDiffQuery.CheckpointDiffQuery);
  const threads = yield* Effect.serviceOption(ThreadManagementService.ThreadManagementService);
  const settings = yield* Effect.serviceOption(ServerSettings.ServerSettingsService);
  const fileSystem = yield* Effect.serviceOption(FileSystem.FileSystem);

  const explainTurn = Effect.fn("MyFeaturesAi.explainTurn")(function* (job: {
    readonly threadId: ThreadId;
    readonly runId: RunId;
    readonly turnCount: number;
  }) {
    if (
      Option.isNone(textGeneration) ||
      Option.isNone(diffs) ||
      Option.isNone(threads) ||
      Option.isNone(settings) ||
      Option.isNone(fileSystem)
    ) {
      return { ok: false, text: "This server can't make explanations." };
    }
    const turnDiff = yield* diffs.value.getTurnDiff({
      threadId: job.threadId,
      fromTurnCount: Math.max(0, job.turnCount - 1),
      toTurnCount: job.turnCount,
    });
    if (turnDiff.diff.trim() === "") {
      return {
        ok: false,
        text: "This turn didn't change any files, so there's nothing to explain.",
      };
    }
    const records = yield* threads.value.getThreadRecords(job.threadId, ["messages"], {
      messageRunIds: [job.runId],
      messageRoles: ["user", "assistant"],
    });
    const messages = records.messages.filter((message) => !message.streaming);
    const request = messages
      .filter((message) => message.role === "user")
      .map((message) => message.text)
      .join("\n\n");
    const reply = messages.findLast((message) => message.role === "assistant")?.text ?? "";
    const modelSelection = (yield* settings.value.getSettings).textGenerationModelSelection;
    // Providers run in a working directory; an explanation must not read the checkout.
    const cwd = yield* fileSystem.value.makeTempDirectoryScoped({ prefix: "t3-explain-turn-" });
    // The transcription operation is the router's raw-prompt-to-text channel; reusing it keeps
    // provider code unchanged.
    const generated = yield* textGeneration.value.generateTranscriptionPostProcessing({
      cwd,
      prompt: buildExplainTurnPrompt({ request, reply, diff: turnDiff.diff }),
      modelSelection,
    });
    const text = generated.transcription.trim();
    return text === ""
      ? { ok: false, text: "The model returned an empty explanation. Try again." }
      : { ok: true, text };
  });

  const run = (input: MyFeaturesAiInput): Effect.Effect<MyFeaturesAiResult> => {
    const job = input.job;
    const work = (() => {
      switch (job._tag) {
        case "explainTurn":
          return explainTurn(job);
      }
    })();
    return work.pipe(
      Effect.scoped,
      Effect.matchCause({
        onFailure: (cause) => ({ ok: false, text: failureText(cause) }),
        onSuccess: (result) => result,
      }),
    );
  };

  return { run };
});
