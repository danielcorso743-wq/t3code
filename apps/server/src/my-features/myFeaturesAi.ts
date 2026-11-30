// MY-FEATURES: AI jobs for my fork's features, run with the text-generation model.
import type {
  ModelSelection,
  MyFeaturesAiInput,
  MyFeaturesAiResult,
  RunId,
  ThreadId,
} from "@t3tools/contracts";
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

function buildSecondOpinionPrompt(input: {
  readonly goal: string;
  readonly plan: string;
  readonly diff: string;
}) {
  const files = changedFilesOf(input.diff);
  return [
    "You are a second, independent reviewer. Another AI agent is working on a coding task for a beginner.",
    "Review its plan and the changes so far critically. You can't edit anything; only give your opinion.",
    "Be specific and honest. Disagree where you would. Use plain English (no jargon), under 250 words, in exactly this format:",
    "",
    "Verdict: <Looks good / Mostly good / Has problems / Wrong approach> - <one sentence why>",
    "Biggest risks:",
    "- <risk, and what could go wrong for the user>",
    "What I'd change:",
    "- <concrete suggestion>",
    "Questions to ask the agent:",
    "- <question>",
    "",
    "Return only the review text.",
    "",
    "<goal>",
    clip(input.goal, MAX_MESSAGE_CHARS),
    "</goal>",
    "<plan_or_latest_reply>",
    clip(input.plan, MAX_MESSAGE_CHARS * 2),
    "</plan_or_latest_reply>",
    `<changed_files count="${files.length}">`,
    files.join("\n"),
    "</changed_files>",
    "<diff>",
    input.diff.trim() === "" ? "(no file changes yet)" : clip(input.diff, MAX_DIFF_CHARS),
    "</diff>",
  ].join("\n");
}

function buildImprovePromptPrompt(rough: string) {
  return [
    "Rewrite the rough request below into a clear, well-structured prompt for an AI coding agent.",
    "Keep the person's intent and every detail they gave. Don't invent requirements, files or technologies they didn't mention.",
    "Make it specific: state the goal, the relevant context they gave, any constraints, and what a good result looks like.",
    "If something important is ambiguous, add a short line asking the agent to check with them first instead of guessing.",
    "Keep it short; plain sentences or a few bullets. Write it in the first person, as the person.",
    "Return only the rewritten prompt, with no preamble or quotes.",
    "",
    "<rough_request>",
    clip(rough, MAX_MESSAGE_CHARS),
    "</rough_request>",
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

  const generate = Effect.fn("MyFeaturesAi.generate")(function* (
    prompt: string,
    modelSelection: ModelSelection,
  ) {
    if (Option.isNone(textGeneration) || Option.isNone(fileSystem)) {
      return { ok: false, text: "This server can't run AI jobs." };
    }
    // Providers run in a working directory; a review must not read or change the checkout.
    const cwd = yield* fileSystem.value.makeTempDirectoryScoped({ prefix: "t3-my-features-ai-" });
    // The transcription operation is the router's raw-prompt-to-text channel; reusing it keeps
    // provider code unchanged.
    const generated = yield* textGeneration.value.generateTranscriptionPostProcessing({
      cwd,
      prompt,
      modelSelection,
    });
    const text = generated.transcription.trim();
    return text === ""
      ? { ok: false, text: "The model returned an empty answer. Try again." }
      : { ok: true, text };
  });

  const explainTurn = Effect.fn("MyFeaturesAi.explainTurn")(function* (job: {
    readonly threadId: ThreadId;
    readonly runId: RunId;
    readonly turnCount: number;
  }) {
    if (Option.isNone(diffs) || Option.isNone(threads) || Option.isNone(settings)) {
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
    return yield* generate(
      buildExplainTurnPrompt({ request, reply, diff: turnDiff.diff }),
      modelSelection,
    );
  });

  const secondOpinion = Effect.fn("MyFeaturesAi.secondOpinion")(function* (job: {
    readonly threadId: ThreadId;
    readonly turnCount: number;
    readonly modelSelection: ModelSelection;
  }) {
    if (Option.isNone(diffs) || Option.isNone(threads)) {
      return { ok: false, text: "This server can't get a second opinion." };
    }
    const records = yield* threads.value.getThreadRecords(job.threadId, ["messages", "plans"], {
      messageRoles: ["user", "assistant"],
    });
    const messages = records.messages.filter((message) => !message.streaming);
    const goal = messages.filter((message) => message.role === "user").at(-1)?.text ?? "";
    const plan =
      records.plans.findLast(
        (artifact) => artifact.kind === "proposed_plan" && artifact.status !== "superseded",
      ) ?? null;
    const planText =
      plan !== null && plan.kind === "proposed_plan"
        ? plan.markdown
        : (messages.findLast((message) => message.role === "assistant")?.text ?? "");
    if (planText.trim() === "" && job.turnCount === 0) {
      return { ok: false, text: "There's no plan or change in this thread yet to review." };
    }
    const fullDiff =
      job.turnCount > 0
        ? (yield* diffs.value.getFullThreadDiff({
            threadId: job.threadId,
            toTurnCount: job.turnCount,
          })).diff
        : "";
    return yield* generate(
      buildSecondOpinionPrompt({ goal, plan: planText, diff: fullDiff }),
      job.modelSelection,
    );
  });

  const improvePrompt = Effect.fn("MyFeaturesAi.improvePrompt")(function* (text: string) {
    if (Option.isNone(settings)) return { ok: false, text: "This server can't improve prompts." };
    const modelSelection = (yield* settings.value.getSettings).textGenerationModelSelection;
    return yield* generate(buildImprovePromptPrompt(text), modelSelection);
  });

  const run = (input: MyFeaturesAiInput): Effect.Effect<MyFeaturesAiResult> => {
    const job = input.job;
    const work = (() => {
      switch (job._tag) {
        case "explainTurn":
          return explainTurn(job);
        case "secondOpinion":
          return secondOpinion(job);
        case "improvePrompt":
          return improvePrompt(job.text);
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
