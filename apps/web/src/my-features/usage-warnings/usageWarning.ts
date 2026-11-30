/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { ModelSelection, ServerProviderModel } from "@t3tools/contracts";

import type { ThreadDetailsLimits } from "../../components/chat/ThreadDetailsUsage.logic";

const EXPENSIVE = /fable|opus/i;
const NEAR_PERCENT = 80;

export interface UsageWarning {
  readonly reasons: ReadonlyArray<{
    readonly key: "model" | "context" | "limit";
    readonly text: string;
  }>;
  readonly cheaper: { readonly slug: string; readonly name: string } | null;
}

const modelName = (models: ReadonlyArray<ServerProviderModel>, slug: string) =>
  models.find((model) => model.slug === slug)?.name ?? slug;

function nearestLimit(
  limits: ThreadDetailsLimits | null,
  model: string,
  now: number,
): { readonly label: string; readonly usedPercent: number } | null {
  if (limits === null) return null;
  const windows =
    limits.kind === "pool"
      ? limits.windows
      : limits.limits.windows.filter(
          (window) =>
            (window.modelIds === undefined || window.modelIds.includes(model)) &&
            (window.resetsAt === undefined || Date.parse(window.resetsAt) > now),
        );
  let worst: { readonly label: string; readonly usedPercent: number } | null = null;
  for (const window of windows) {
    if (worst === null || window.usedPercent > worst.usedPercent) {
      worst = { label: window.label, usedPercent: window.usedPercent };
    }
  }
  return worst;
}

function cheaperModel(models: ReadonlyArray<ServerProviderModel>, current: string) {
  const live = models.filter((model) => !model.isLegacy && model.slug !== current);
  const pick = (pattern: RegExp) =>
    live.find((model) => pattern.test(model.slug) || pattern.test(model.name));
  const choice = /sonnet/i.test(current) ? pick(/haiku/i) : (pick(/sonnet/i) ?? pick(/haiku/i));
  return choice ? { slug: choice.slug, name: choice.name } : null;
}

export function computeUsageWarning(input: {
  readonly selection: ModelSelection;
  readonly models: ReadonlyArray<ServerProviderModel>;
  readonly limits: ThreadDetailsLimits | null;
  readonly contextUsedPercent: number | null;
  readonly acknowledgedModels: ReadonlySet<string>;
  readonly now: number;
}): UsageWarning | null {
  const slug = input.selection.model;
  const name = modelName(input.models, slug);
  const reasons: Array<UsageWarning["reasons"][number]> = [];
  if ((EXPENSIVE.test(slug) || EXPENSIVE.test(name)) && !input.acknowledgedModels.has(slug)) {
    reasons.push({
      key: "model",
      text: `${name} is one of the most expensive models. It's best kept for planning and hard bugs.`,
    });
  }
  if (input.contextUsedPercent !== null && input.contextUsedPercent >= NEAR_PERCENT) {
    reasons.push({
      key: "context",
      text: `This thread's memory is ${Math.round(input.contextUsedPercent)}% full, so every message resends a lot of text. A new thread is much cheaper.`,
    });
  }
  const limit = nearestLimit(input.limits, slug, input.now);
  if (limit !== null && limit.usedPercent >= NEAR_PERCENT) {
    reasons.push({
      key: "limit",
      text: `You've used ${Math.round(limit.usedPercent)}% of your ${limit.label} limit.`,
    });
  }
  if (reasons.length === 0) return null;
  const wantsCheaper = reasons.some((reason) => reason.key !== "context");
  return { reasons, cheaper: wantsCheaper ? cheaperModel(input.models, slug) : null };
}
