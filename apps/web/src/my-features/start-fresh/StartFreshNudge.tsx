/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import { useState } from "react";

import { Button } from "../../components/ui/button";

// Below the 80% usage warning, so the nudge comes first and a send isn't interrupted yet.
const LONG_THREAD_PERCENT = 60;

export interface StartFreshProps {
  /** Which thread or draft this is, so "Not now" applies to one thread only. */
  readonly threadKey: string;
  readonly contextUsedPercent: number | null;
  /** True once T3 Code's own fresh session is armed for the next message. */
  readonly freshArmed: boolean;
  /** T3 Code's own compact; absent while compacting isn't possible. */
  readonly onShrink: (() => void) | undefined;
  /** T3 Code's own fresh session (`/clear`); absent while it isn't possible. */
  readonly onStartFresh: (() => void) | undefined;
}

/** Offers T3 Code's own compact and fresh session once a thread's memory gets full. */
export function StartFreshNudge(props: StartFreshProps) {
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
  const percent = props.contextUsedPercent;
  if (
    percent === null ||
    percent < LONG_THREAD_PERCENT ||
    props.freshArmed ||
    dismissed.has(props.threadKey) ||
    (props.onShrink === undefined && props.onStartFresh === undefined)
  ) {
    return null;
  }
  return (
    <div
      className="space-y-2 rounded-lg border border-border bg-card p-2 text-xs"
      data-testid="my-features-start-fresh"
    >
      <p>
        This thread&apos;s memory is {Math.round(percent)}% full. Every message resends all of it,
        so each one uses more of your limit.
      </p>
      <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
        {props.onShrink === undefined ? null : (
          <li>Shrink memory: the agent sums up the conversation so far and keeps going.</li>
        )}
        {props.onStartFresh === undefined ? null : (
          <li>Start fresh: your next message starts with a clean memory. Best for a new topic.</li>
        )}
      </ul>
      <div className="flex flex-wrap gap-2">
        {props.onShrink === undefined ? null : (
          <Button size="xs" onClick={props.onShrink}>
            Shrink memory
          </Button>
        )}
        {props.onStartFresh === undefined ? null : (
          <Button size="xs" variant="outline" onClick={props.onStartFresh}>
            Start fresh
          </Button>
        )}
        <Button
          size="xs"
          variant="ghost"
          onClick={() => setDismissed((current) => new Set(current).add(props.threadKey))}
        >
          Not now
        </Button>
      </div>
    </div>
  );
}
