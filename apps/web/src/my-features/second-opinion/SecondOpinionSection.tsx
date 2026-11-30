/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ServerProvider, ThreadId } from "@t3tools/contracts";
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
import { useThreadCheckpointSummaries } from "../../state/entities";
import { useEnvironmentProviders } from "../../state/environments";
import { useMyFeaturesAi } from "../ai/useMyFeaturesAi";

interface ModelChoice {
  readonly key: string;
  readonly instanceId: ServerProvider["instanceId"];
  readonly model: string;
  readonly label: string;
}

const STRONG = /fable|opus|gpt-6(?!-luna)/i;

function modelChoices(providers: ReadonlyArray<ServerProvider>): ModelChoice[] {
  return providers
    .filter((provider) => provider.enabled && provider.installed)
    .flatMap((provider) =>
      provider.models
        .filter((model) => !model.isLegacy && model.supportsTextGeneration !== false)
        .map((model) => ({
          key: `${provider.instanceId}\u0000${model.slug}`,
          instanceId: provider.instanceId,
          model: model.slug,
          label: `${provider.displayName ?? provider.driver} · ${model.name}`,
        })),
    );
}

export function SecondOpinionSection({
  environmentId,
  threadId,
}: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
}) {
  const providers = useEnvironmentProviders().get(environmentId) ?? [];
  const choices = modelChoices(providers);
  const [picked, setPicked] = useState<string | null>(null);
  const fallback = choices.find((choice) => STRONG.test(choice.model)) ?? choices[0] ?? null;
  const choice = choices.find((item) => item.key === picked) ?? fallback;
  const summaries = useThreadCheckpointSummaries(scopeThreadRef(environmentId, threadId));
  const turnCount = summaries.reduce(
    (latest, summary) => Math.max(latest, summary.checkpointTurnCount),
    0,
  );
  const ai = useMyFeaturesAi(environmentId);

  return (
    <ThreadDetailsSection
      headingId="my-features-second-opinion-heading"
      title="Second opinion"
      data-testid="my-features-second-opinion"
    >
      <div className="space-y-2 px-1 text-xs">
        <p className="text-muted-foreground">
          Another model reviews this thread's plan and changes. It can't change anything.
        </p>
        {choices.length === 0 ? (
          <p className="text-muted-foreground">No models available for a review.</p>
        ) : (
          <>
            <Select value={choice?.key ?? null} onValueChange={(key) => setPicked(key)}>
              <SelectTrigger size="sm" aria-label="Reviewer model">
                <SelectValue>
                  {(key: string | null) => choices.find((item) => item.key === key)?.label}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup alignItemWithTrigger={false}>
                {choices.map((item) => (
                  <SelectItem key={item.key} hideIndicator value={item.key}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            <Button
              size="xs"
              disabled={ai.busy || choice === null}
              onClick={() => {
                if (choice === null) return;
                void ai.run({
                  _tag: "secondOpinion",
                  threadId,
                  turnCount,
                  modelSelection: { instanceId: choice.instanceId, model: choice.model },
                });
              }}
            >
              {ai.busy ? "Reviewing…" : "Get a second opinion"}
            </Button>
          </>
        )}
        {ai.result ? (
          <p
            role="status"
            className={
              ai.result.ok
                ? "max-h-96 overflow-auto whitespace-pre-line rounded-lg border border-border p-2"
                : "rounded-lg border border-destructive/40 p-2"
            }
          >
            {ai.result.text}
          </p>
        ) : null}
      </div>
    </ThreadDetailsSection>
  );
}
