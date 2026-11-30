/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { ScopedThreadRef } from "@t3tools/contracts";
import { MessageCircleQuestionIcon } from "lucide-react";
import { use } from "react";

import { TimelineRowCtx } from "../../components/chat/timelineRowContext";
import { Button } from "../../components/ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../../components/ui/popover";
import { useThreadCheckpointSummaries } from "../../state/entities";
import type { ChatMessage } from "../../types";
import { useMyFeaturesAi } from "../ai/useMyFeaturesAi";
import { useMyFeature } from "../useMyFeature";

/** Shown under an assistant reply whose turn changed files, while the switch is on. */
export function ExplainChangeButton({ message }: { readonly message: ChatMessage }) {
  const enabled = useMyFeature("explain-change");
  const { threadRef } = use(TimelineRowCtx);
  if (!enabled || threadRef === null || message.streaming) return null;
  return <ExplainChange message={message} threadRef={threadRef} />;
}

function ExplainChange({
  message,
  threadRef,
}: {
  readonly message: ChatMessage;
  readonly threadRef: ScopedThreadRef;
}) {
  const summaries = useThreadCheckpointSummaries(threadRef);
  const turn = summaries.find((summary) => summary.assistantMessageId === message.id);
  const ai = useMyFeaturesAi(threadRef.environmentId);
  if (turn === undefined || (turn.files.length === 0 && turn.repositories === undefined)) {
    return null;
  }

  return (
    <Popover
      onOpenChange={(open) => {
        if (open && ai.result === null && !ai.busy) {
          void ai.run({
            _tag: "explainTurn",
            threadId: threadRef.threadId,
            runId: turn.runId,
            turnCount: turn.checkpointTurnCount,
          });
        }
      }}
    >
      <PopoverTrigger
        render={<Button size="xs" variant="ghost" />}
        data-testid="my-features-explain-button"
      >
        <MessageCircleQuestionIcon aria-hidden />
        Explain this change
      </PopoverTrigger>
      <PopoverPopup side="top" align="start" width="lg">
        <div className="space-y-2 text-xs" data-testid="my-features-explanation">
          <p className="font-medium text-sm">What this turn changed</p>
          {ai.busy ? (
            <p className="text-muted-foreground">Asking a small model to explain…</p>
          ) : ai.result ? (
            <p className={ai.result.ok ? "whitespace-pre-line" : "text-destructive"}>
              {ai.result.text}
            </p>
          ) : null}
        </div>
      </PopoverPopup>
    </Popover>
  );
}
