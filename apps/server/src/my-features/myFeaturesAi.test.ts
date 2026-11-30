import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import { RunId, TextGenerationError, ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as CheckpointDiffQuery from "../checkpointing/CheckpointDiffQuery.ts";
import * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TextGeneration from "../textGeneration/TextGeneration.ts";
import { makeMyFeaturesAi } from "./myFeaturesAi.ts";

const threadId = ThreadId.make("thread-explain");
const runId = RunId.make("run-explain");
const job = { _tag: "explainTurn", threadId, runId, turnCount: 3 } as const;

const diffOf = (...files: ReadonlyArray<string>) =>
  files.map((file) => `diff --git a/${file} b/${file}\n+changed ${file}`).join("\n");

const message = (role: "user" | "assistant", text: string, streaming = false) => ({
  role,
  text,
  streaming,
});

function harness(options: {
  readonly diff: string;
  readonly generate?: Effect.Effect<{ readonly transcription: string }, TextGenerationError>;
}) {
  const prompts: Array<{ readonly prompt: string; readonly modelSelection: unknown }> = [];
  const diffRanges: Array<{ readonly fromTurnCount: number; readonly toTurnCount: number }> = [];
  const layer = Layer.mergeAll(
    Layer.mock(TextGeneration.TextGeneration)({
      generateTranscriptionPostProcessing: (input) => {
        prompts.push({ prompt: input.prompt, modelSelection: input.modelSelection });
        return options.generate ?? Effect.succeed({ transcription: "  What changed: a lot.\n" });
      },
    }),
    Layer.mock(CheckpointDiffQuery.CheckpointDiffQuery)({
      getTurnDiff: (input) => {
        diffRanges.push({ fromTurnCount: input.fromTurnCount, toTurnCount: input.toTurnCount });
        return Effect.succeed({ ...input, diff: options.diff });
      },
    }),
    Layer.mock(ThreadManagementService.ThreadManagementService)({
      getThreadRecords: () =>
        Effect.succeed({
          messages: [
            message("user", "Please add a dark mode toggle"),
            message("assistant", "Streaming draft", true),
            message("assistant", "I added the toggle to settings"),
          ],
        } as never),
    }),
    ServerSettings.layerTest(),
    NodeServices.layer,
  );
  return { layer, prompts, diffRanges };
}

describe("makeMyFeaturesAi explainTurn", () => {
  it.effect("explains a turn from the request, reply and diff", () => {
    const { layer, prompts, diffRanges } = harness({
      diff: diffOf("src/theme.ts", "src/settings.tsx"),
    });
    return Effect.gen(function* () {
      const settings = yield* ServerSettings.ServerSettingsService;
      const expectedSelection = (yield* settings.getSettings).textGenerationModelSelection;
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job });

      expect(result).toEqual({ ok: true, text: "What changed: a lot." });
      expect(diffRanges).toEqual([{ fromTurnCount: 2, toTurnCount: 3 }]);
      expect(prompts).toHaveLength(1);
      const { prompt, modelSelection } = prompts[0]!;
      expect(modelSelection).toEqual(expectedSelection);
      for (const expected of [
        "Please add a dark mode toggle",
        "I added the toggle to settings",
        "src/theme.ts",
        "src/settings.tsx",
        '<changed_files count="2">',
      ]) {
        expect(prompt).toContain(expected);
      }
      expect(prompt).not.toContain("Streaming draft");
    }).pipe(Effect.provide(layer));
  });

  it.effect("says so without calling the model when the turn changed no files", () => {
    const { layer, prompts } = harness({ diff: "  \n" });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job });

      expect(result.ok).toBe(false);
      expect(result.text).toContain("didn't change any files");
      expect(prompts).toHaveLength(0);
    }).pipe(Effect.provide(layer));
  });

  it.effect("reports a model failure in plain words", () => {
    const { layer } = harness({
      diff: diffOf("a.ts"),
      generate: Effect.fail(
        new TextGenerationError({ operation: "explain", detail: "provider offline" }),
      ),
    });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job });

      expect(result.ok).toBe(false);
      expect(result.text.startsWith("Couldn't make an explanation")).toBe(true);
      expect(result.text).toContain("provider offline");
    }).pipe(Effect.provide(layer));
  });

  it.effect("cuts a huge diff down before prompting", () => {
    const { layer, prompts } = harness({ diff: `${diffOf("big.ts")}\n${"x".repeat(50_000)}` });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job });

      expect(result.ok).toBe(true);
      expect(prompts[0]!.prompt).toContain("[…cut for length]");
      expect(prompts[0]!.prompt.length).toBeLessThan(45_000);
    }).pipe(Effect.provide(layer));
  });

  it.effect("declines when the server has none of the services", () =>
    Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job });

      expect(result).toEqual({ ok: false, text: "This server can't make explanations." });
    }),
  );
});

const opinionModel = { instanceId: "opinion-instance", model: "opinion-model" } as never;
const opinionJob = (turnCount: number) =>
  ({ _tag: "secondOpinion", threadId, turnCount, modelSelection: opinionModel }) as never;

const plan = (markdown: string, status: string) => ({
  kind: "proposed_plan",
  status,
  markdown,
});

function opinionHarness(options: {
  readonly plans: ReadonlyArray<unknown>;
  readonly messages: ReadonlyArray<ReturnType<typeof message>>;
  readonly diff?: string;
}) {
  const prompts: Array<{ readonly prompt: string; readonly modelSelection: unknown }> = [];
  const fullDiffCalls: Array<{ readonly toTurnCount: number }> = [];
  const layer = Layer.mergeAll(
    Layer.mock(TextGeneration.TextGeneration)({
      generateTranscriptionPostProcessing: (input) => {
        prompts.push({ prompt: input.prompt, modelSelection: input.modelSelection });
        return Effect.succeed({ transcription: " Verdict: fine \n" });
      },
    }),
    Layer.mock(CheckpointDiffQuery.CheckpointDiffQuery)({
      getFullThreadDiff: (input) => {
        fullDiffCalls.push({ toTurnCount: input.toTurnCount });
        return Effect.succeed({ ...input, diff: options.diff ?? "" } as never);
      },
    }),
    Layer.mock(ThreadManagementService.ThreadManagementService)({
      getThreadRecords: () =>
        Effect.succeed({ messages: options.messages, plans: options.plans } as never),
    }),
    ServerSettings.layerTest(),
    NodeServices.layer,
  );
  return { layer, prompts, fullDiffCalls };
}

describe("makeMyFeaturesAi secondOpinion", () => {
  const messages = [
    message("user", "Please add a dark mode toggle"),
    message("assistant", "ASSISTANT-REPLY"),
  ];

  it.effect("reviews the plan, goal and full diff with the job's model", () => {
    const { layer, prompts, fullDiffCalls } = opinionHarness({
      plans: [plan("PLAN-TEXT", "active")],
      messages,
      diff: diffOf("src/theme.ts", "src/settings.tsx"),
    });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job: opinionJob(2) });

      expect(result).toEqual({ ok: true, text: "Verdict: fine" });
      expect(fullDiffCalls).toEqual([{ toTurnCount: 2 }]);
      expect(prompts).toHaveLength(1);
      expect(prompts[0]!.modelSelection).toEqual(opinionModel);
      for (const expected of [
        "PLAN-TEXT",
        "Please add a dark mode toggle",
        "src/theme.ts",
        "src/settings.tsx",
      ]) {
        expect(prompts[0]!.prompt).toContain(expected);
      }
      expect(prompts[0]!.prompt).not.toContain("ASSISTANT-REPLY");
    }).pipe(Effect.provide(layer));
  });

  it.effect("falls back to the last assistant message when there is no plan", () => {
    const { layer, prompts } = opinionHarness({ plans: [], messages, diff: diffOf("a.ts") });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job: opinionJob(1) });

      expect(result.ok).toBe(true);
      expect(prompts[0]!.prompt).toContain("ASSISTANT-REPLY");
    }).pipe(Effect.provide(layer));
  });

  it.effect("ignores a superseded plan", () => {
    const { layer, prompts } = opinionHarness({
      plans: [plan("PLAN-TEXT", "superseded")],
      messages,
      diff: diffOf("a.ts"),
    });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job: opinionJob(1) });

      expect(result.ok).toBe(true);
      expect(prompts[0]!.prompt).not.toContain("PLAN-TEXT");
      expect(prompts[0]!.prompt).toContain("ASSISTANT-REPLY");
    }).pipe(Effect.provide(layer));
  });

  it.effect("skips the diff when no turn has run yet", () => {
    const { layer, prompts, fullDiffCalls } = opinionHarness({
      plans: [plan("PLAN-TEXT", "active")],
      messages,
    });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job: opinionJob(0) });

      expect(result.ok).toBe(true);
      expect(fullDiffCalls).toHaveLength(0);
      expect(prompts[0]!.prompt).toContain("(no file changes yet)");
    }).pipe(Effect.provide(layer));
  });

  it.effect("says so without calling the model when there is nothing to review", () => {
    const { layer, prompts, fullDiffCalls } = opinionHarness({
      plans: [],
      messages: [message("user", "hello")],
    });
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job: opinionJob(0) });

      expect(result.ok).toBe(false);
      expect(result.text).toContain("There's no plan or change");
      expect(prompts).toHaveLength(0);
      expect(fullDiffCalls).toHaveLength(0);
    }).pipe(Effect.provide(layer));
  });
});

function improveHarness(
  generate?: Effect.Effect<{ readonly transcription: string }, TextGenerationError>,
) {
  const prompts: Array<{ readonly prompt: string; readonly modelSelection: unknown }> = [];
  const layer = Layer.mergeAll(
    Layer.mock(TextGeneration.TextGeneration)({
      generateTranscriptionPostProcessing: (input) => {
        prompts.push({ prompt: input.prompt, modelSelection: input.modelSelection });
        return generate ?? Effect.succeed({ transcription: "  Add a dark mode toggle.\n" });
      },
    }),
    ServerSettings.layerTest(),
    NodeServices.layer,
  );
  return { layer, prompts };
}

describe("makeMyFeaturesAi improvePrompt", () => {
  const improveJob = { _tag: "improvePrompt", text: "make it dark" } as never;

  it.effect("rewrites the rough text with the text-generation model", () => {
    const { layer, prompts } = improveHarness();
    return Effect.gen(function* () {
      const settings = yield* ServerSettings.ServerSettingsService;
      const expectedSelection = (yield* settings.getSettings).textGenerationModelSelection;
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job: improveJob });

      expect(result).toEqual({ ok: true, text: "Add a dark mode toggle." });
      expect(prompts).toHaveLength(1);
      expect(prompts[0]!.modelSelection).toEqual(expectedSelection);
      expect(prompts[0]!.prompt).toContain("<rough_request>\nmake it dark\n</rough_request>");
    }).pipe(Effect.provide(layer));
  });

  it.effect("reports a model failure in plain words", () => {
    const { layer } = improveHarness(
      Effect.fail(new TextGenerationError({ operation: "improve", detail: "provider offline" })),
    );
    return Effect.gen(function* () {
      const ai = yield* makeMyFeaturesAi;
      const result = yield* ai.run({ job: improveJob });

      expect(result.ok).toBe(false);
      expect(result.text.startsWith("Couldn't")).toBe(true);
      expect(result.text).toContain("provider offline");
    }).pipe(Effect.provide(layer));
  });
});
