/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useState } from "react";

import { ThreadDetailsSection } from "../../components/chat/ThreadDetailsSection";
import { Button } from "../../components/ui/button";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { useThreadShell } from "../../state/entities";
import { useEnvironmentProviders } from "../../state/environments";
import { TASK_TYPES, type ThreadRating, useThreadRatings } from "./scores";

export function RateThreadSection({
  environmentId,
  threadId,
}: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
}) {
  const shell = useThreadShell(scopeThreadRef(environmentId, threadId));
  const providers = useEnvironmentProviders().get(environmentId) ?? [];
  const { ratings, rate } = useThreadRatings();
  const key = `${environmentId}:${threadId}`;
  const existing = ratings.find((rating) => rating.key === key) ?? null;
  const [taskType, setTaskType] = useState<string>(existing?.taskType ?? "Build");
  if (shell === null) return null;

  const model = shell.modelSelection.model;
  const modelName =
    providers
      .find((provider) => provider.instanceId === shell.modelSelection.instanceId)
      ?.models.find((item) => item.slug === model)?.name ?? model;

  const submit = (verdict: ThreadRating["verdict"]) =>
    rate({
      key,
      title: shell.title,
      model,
      modelName,
      taskType,
      verdict,
      ratedAt: new Date().toISOString(),
    });

  return (
    <ThreadDetailsSection
      headingId="my-features-rate-thread-heading"
      title="How did this thread go?"
      data-testid="my-features-rate-thread"
    >
      <div className="space-y-2 px-1 text-xs">
        <p className="text-muted-foreground">
          Model: <span className="text-foreground">{modelName}</span>
        </p>
        <Select value={taskType} onValueChange={(next) => next !== null && setTaskType(next)}>
          <SelectTrigger size="sm" aria-label="Task type">
            <SelectValue>{(value: string) => `Task: ${value}`}</SelectValue>
          </SelectTrigger>
          <SelectPopup alignItemWithTrigger={false}>
            {TASK_TYPES.map((type) => (
              <SelectItem key={type} hideIndicator value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
        <div className="flex gap-1.5">
          <Button
            size="xs"
            variant={existing?.verdict === "up" ? "default" : "outline"}
            aria-pressed={existing?.verdict === "up"}
            onClick={() => submit("up")}
          >
            👍 Good
          </Button>
          <Button
            size="xs"
            variant={existing?.verdict === "down" ? "default" : "outline"}
            aria-pressed={existing?.verdict === "down"}
            onClick={() => submit("down")}
          >
            👎 Not good
          </Button>
        </div>
        {existing ? (
          <p className="text-muted-foreground" role="status">
            Saved: {existing.verdict === "up" ? "good" : "not good"} for {existing.taskType}. See
            the scorecard in Settings → My Features.
          </p>
        ) : null}
      </div>
    </ThreadDetailsSection>
  );
}
