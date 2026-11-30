/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { EnvironmentId } from "@t3tools/contracts";
import { useState } from "react";

import { ThreadDetailsSection } from "../../components/chat/ThreadDetailsSection";
import { Button } from "../../components/ui/button";
import { useMyFeaturesGit } from "../git/useMyFeaturesGit";

const updates = (count: number) => `${count} official ${count === 1 ? "update" : "updates"}`;

export function SyncWithOfficialSection({
  environmentId,
  cwd,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
}) {
  const git = useMyFeaturesGit(environmentId, cwd, { fetchUpstreamOnOpen: true });
  const [confirming, setConfirming] = useState(false);
  const upstream = git.info?.upstream ?? null;
  // Only repos with an `upstream` remote (a fork) get the section.
  if (git.info !== null && upstream === null && git.error === null) return null;

  const summary =
    git.error ??
    (git.info === null || upstream === null
      ? "Checking…"
      : upstream.fetchError !== undefined
        ? upstream.fetchError
        : upstream.behind === 0
          ? "Up to date with the official version."
          : `${updates(upstream.behind)} waiting. You have ${upstream.ahead} save ${upstream.ahead === 1 ? "point" : "points"} of your own on top.`);
  const canSync = upstream !== null && upstream.behind > 0 && !git.busy;

  const conflictPrompt =
    git.lastResult?.conflicts && git.lastResult.conflicts.length > 0
      ? `Merge upstream/main into my-features. These files conflict: ${git.lastResult.conflicts.join(", ")}. Keep my custom changes (marked MY-FEATURES:) and the official changes, explain each decision in plain English, then commit.`
      : null;

  return (
    <ThreadDetailsSection
      headingId="my-features-sync-heading"
      title="Sync with official"
      data-testid="my-features-sync"
    >
      <div className="space-y-2 px-1 text-xs">
        <p className="text-muted-foreground">{summary}</p>
        {confirming ? (
          <div className="space-y-2 rounded-lg border border-border p-2">
            <p>
              Merge {upstream ? updates(upstream.behind) : "the official updates"} into my-features?
              A backup branch is made first, and nothing is pushed.
            </p>
            <div className="flex gap-2">
              <Button
                size="xs"
                onClick={() => {
                  setConfirming(false);
                  void git.run({ _tag: "syncUpstream" });
                }}
              >
                Merge now
              </Button>
              <Button size="xs" variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={git.busy}
              onClick={() => void git.check()}
            >
              {git.busy ? "Working…" : "Check"}
            </Button>
            <Button
              size="xs"
              disabled={!canSync}
              onClick={() => {
                git.clearResult();
                setConfirming(true);
              }}
            >
              Sync now
            </Button>
          </div>
        )}
        {git.lastResult ? (
          <div
            role="status"
            className={
              git.lastResult.ok
                ? "rounded-lg border border-border p-2"
                : "rounded-lg border border-destructive/40 p-2"
            }
          >
            <p>{git.lastResult.message}</p>
            {git.lastResult.conflicts && git.lastResult.conflicts.length > 0 ? (
              <>
                <p className="mt-2 font-medium">Files that clash:</p>
                <ul className="list-disc ps-4 font-mono">
                  {git.lastResult.conflicts.map((file) => (
                    <li key={file}>{file}</li>
                  ))}
                </ul>
                {conflictPrompt ? (
                  <>
                    <p className="mt-2">To fix it, ask an agent in this thread:</p>
                    <p className="mt-1 rounded bg-muted p-1.5 font-mono select-all">
                      {conflictPrompt}
                    </p>
                  </>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </ThreadDetailsSection>
  );
}
