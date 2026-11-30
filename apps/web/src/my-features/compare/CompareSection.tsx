/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { ThreadDetailsSection } from "../../components/chat/ThreadDetailsSection";
import { Button } from "../../components/ui/button";
import { useThreadActions } from "../../hooks/useThreadActions";
import { ensureLocalApi } from "../../localApi";
import { useThreadShell, useThreadShells } from "../../state/entities";
import { useEnvironmentProviders } from "../../state/environments";
import { buildThreadRouteParams } from "../../threadRoutes";
import { compareSiblings } from "./compareSiblings";

export function CompareSection({
  environmentId,
  threadId,
}: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
}) {
  const current = useThreadShell(scopeThreadRef(environmentId, threadId));
  const shells = useThreadShells();
  const providers = useEnvironmentProviders().get(environmentId) ?? [];
  const navigate = useNavigate();
  const { archiveThread } = useThreadActions();
  const [message, setMessage] = useState<string | null>(null);
  if (current === null) return null;
  const siblings = compareSiblings(shells, current);

  const modelName = (shell: EnvironmentThreadShell) =>
    providers
      .find((provider) => provider.instanceId === shell.modelSelection.instanceId)
      ?.models.find((model) => model.slug === shell.modelSelection.model)?.name ??
    shell.modelSelection.model;

  const keepThis = async () => {
    const confirmed = await ensureLocalApi().dialogs.confirm(
      `Keep this ${modelName(current)} result and archive the other ${siblings.length === 1 ? "thread" : `${siblings.length} threads`}? You can restore them in Settings → Archive.`,
    );
    if (!confirmed) return;
    const failures: string[] = [];
    for (const sibling of siblings) {
      const result = await archiveThread(scopeThreadRef(sibling.environmentId, sibling.id));
      if (result._tag === "Failure") failures.push(modelName(sibling));
    }
    setMessage(
      failures.length === 0
        ? "Kept this one. To bring its changes into your main branch, use its Git controls (Commit, push & PR)."
        : `Couldn't archive ${failures.join(", ")}. A thread that's still working can't be archived; try again when it finishes.`,
    );
  };

  return (
    <ThreadDetailsSection
      headingId="my-features-compare-heading"
      title="Compare models"
      data-testid="my-features-compare"
    >
      <div className="space-y-2 px-1 text-xs">
        {siblings.length === 0 ? (
          <p className="text-muted-foreground">
            To compare, start a new thread and Shift-click two or more models in the model picker.
            Each model gets its own thread with the same prompt, and they'll be listed here.
          </p>
        ) : (
          <>
            <p className="text-muted-foreground">
              Same prompt, {siblings.length + 1} models. This one:{" "}
              <span className="text-foreground">{modelName(current)}</span>
            </p>
            <ul className="space-y-1">
              {siblings.map((sibling) => (
                <li key={sibling.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">{modelName(sibling)}</span>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() =>
                      void navigate({
                        to: "/$environmentId/$threadId",
                        params: buildThreadRouteParams(
                          scopeThreadRef(sibling.environmentId, sibling.id),
                        ),
                      })
                    }
                  >
                    Open
                  </Button>
                </li>
              ))}
            </ul>
            <Button size="xs" onClick={() => void keepThis()}>
              Keep this one
            </Button>
          </>
        )}
        {message ? (
          <p role="status" className="text-muted-foreground">
            {message}
          </p>
        ) : null}
      </div>
    </ThreadDetailsSection>
  );
}
