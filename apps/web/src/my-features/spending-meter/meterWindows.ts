import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";

import type { ThreadDetailsLimits } from "../../components/chat/ThreadDetailsUsage.logic";

export interface MeterWindow {
  readonly id: string;
  readonly label: string;
  readonly usedPercent: number;
  /** Epoch ms of the next reset, when known. */
  readonly resetsAt: number | null;
}

export type MeterTone = "ok" | "warning" | "error";

/** Same cut-offs as T3 Code's own usage card: 20% left warns, 10% left is an error. */
export function meterTone(usedPercent: number): MeterTone {
  if (usedPercent >= 90) return "error";
  if (usedPercent >= 80) return "warning";
  return "ok";
}

/** The limits that apply to `model` right now. Empty while the provider reports none. */
export function meterWindows(
  limits: ThreadDetailsLimits | null,
  model: string,
  now: number,
): ReadonlyArray<MeterWindow> {
  if (limits === null) return [];
  if (limits.kind === "pool") {
    return limits.windows.map((window) => ({
      id: window.id,
      label: window.label,
      usedPercent: window.usedPercent,
      resetsAt: window.resets.reduce<number | null>(
        (soonest, reset) => (soonest === null || reset.at < soonest ? reset.at : soonest),
        null,
      ),
    }));
  }
  if (limitsNotice(limits.limits) !== null) return [];
  return limits.limits.windows.flatMap((window) => {
    const resetsAt = window.resetsAt === undefined ? null : Date.parse(window.resetsAt);
    const applies = window.modelIds === undefined || window.modelIds.includes(model);
    const current = resetsAt === null || resetsAt > now;
    return applies && current
      ? [{ id: window.id, label: window.label, usedPercent: window.usedPercent, resetsAt }]
      : [];
  });
}
