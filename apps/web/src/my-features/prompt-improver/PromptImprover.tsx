/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { EnvironmentId } from "@t3tools/contracts";

import { Button } from "../../components/ui/button";
import { type ComposerThreadTarget, useComposerDraftStore } from "../../composerDraftStore";
import { useMyFeaturesAi } from "../ai/useMyFeaturesAi";

/** Rewrites the typed request into a clearer prompt; the person picks which version to keep. */
export function usePromptImprover(input: {
  readonly environmentId: EnvironmentId;
  readonly composerDraftTarget: ComposerThreadTarget;
  readonly editPrompt: (edit: (prompt: string) => string) => void;
}) {
  const ai = useMyFeaturesAi(input.environmentId);
  const typed = () =>
    useComposerDraftStore.getState().getComposerDraft(input.composerDraftTarget)?.prompt ?? "";

  const button = (
    <Button
      size="xs"
      variant="outline"
      disabled={ai.busy}
      onClick={() => {
        const text = typed().trim();
        if (text === "") {
          ai.clear();
          ai.show({ ok: false, text: "Type a rough request first, then press Improve prompt." });
          return;
        }
        void ai.run({ _tag: "improvePrompt", text });
      }}
    >
      {ai.busy ? "Improving…" : "Improve prompt"}
    </Button>
  );

  const card =
    ai.result === null ? null : (
      <div
        className="space-y-2 rounded-lg border border-border bg-background p-2 text-xs"
        data-testid="my-features-improved-prompt"
      >
        {ai.result.ok ? (
          <>
            <p className="font-medium">Improved version</p>
            <p className="max-h-48 overflow-auto whitespace-pre-line">{ai.result.text}</p>
            <div className="flex gap-2">
              <Button
                size="xs"
                onClick={() => {
                  const improved = ai.result?.text ?? "";
                  input.editPrompt(() => improved);
                  ai.clear();
                }}
              >
                Use improved
              </Button>
              <Button size="xs" variant="ghost" onClick={ai.clear}>
                Keep original
              </Button>
            </div>
          </>
        ) : (
          <div className="flex items-start justify-between gap-2">
            <p className="text-destructive">{ai.result.text}</p>
            <Button size="xs" variant="ghost" onClick={ai.clear}>
              Close
            </Button>
          </div>
        )}
      </div>
    );

  return { button, card };
}
