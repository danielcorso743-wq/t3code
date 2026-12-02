/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { EnvironmentId, MyFeaturesGitInfo } from "@t3tools/contracts";
import { useState } from "react";

import { Button } from "../../components/ui/button";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { useMyFeaturesGit } from "../git/useMyFeaturesGit";
import { useOfficialUpdates } from "./officialUpdates";

const updatesText = (count: number) => `${count} official ${count === 1 ? "update" : "updates"}`;

function statusText(info: MyFeaturesGitInfo | null, error: string | null): string {
  if (error !== null) return error;
  if (info === null) return "Checking for official updates…";
  if (!info.isRepo) {
    return "Updating only works when T3 Code runs from your code folder, as it does when you start it from the Dock icon or with vp run dev:desktop.";
  }
  const upstream = info.upstream;
  if (upstream === null) {
    return `Your code folder (${info.cwd}) isn't linked to the official T3 Code (no "upstream" remote), so there's nothing to update from.`;
  }
  if (upstream.fetchError !== undefined) return upstream.fetchError;
  if (upstream.behind === 0) return "Your version is up to date with the official T3 Code.";
  return `${updatesText(upstream.behind)} waiting.`;
}

/** Below the Update my version switch in Settings → My Features. */
export function UpdateMyVersionCard() {
  const environmentId = usePrimaryEnvironmentId();
  if (environmentId === null) {
    return (
      <p className="mt-2 text-xs text-muted-foreground">
        Waiting for the T3 Code server to connect…
      </p>
    );
  }
  return <Card key={environmentId} environmentId={environmentId} />;
}

function Card({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const { updates, recordInfo, recordUpdate, dismissUpdate } = useOfficialUpdates();
  const git = useMyFeaturesGit(environmentId, null, {
    fetchUpstreamOnOpen: true,
    onInfo: recordInfo,
  });
  const [confirming, setConfirming] = useState(false);
  const behind = git.info?.upstream?.behind ?? 0;
  const result = git.lastResult;
  const conflictPrompt =
    result?.conflicts && result.conflicts.length > 0
      ? `Merge upstream/main into my-features. These files conflict: ${result.conflicts.join(", ")}. Keep my custom changes (marked MY-FEATURES:) and the official changes, explain each decision in plain English, then commit.`
      : null;

  const update = async () => {
    setConfirming(false);
    const outcome = await git.run({ _tag: "syncUpstream" });
    if (outcome.ok && outcome.backupBranch !== undefined) recordUpdate(outcome.message);
  };

  return (
    <div className="mt-2 space-y-2 text-xs" data-testid="my-features-update-card">
      {updates.lastUpdate === null ? null : (
        <div className="space-y-2 rounded-lg border border-border p-2">
          <p>{updates.lastUpdate.message}</p>
          <p className="font-medium">
            To finish, quit T3 Code (Cmd+Q) and open it again from the Dock icon. It installs
            anything new first.
          </p>
          <Button size="xs" variant="outline" onClick={dismissUpdate}>
            Got it
          </Button>
        </div>
      )}
      <p className="text-muted-foreground">{statusText(git.info, git.error)}</p>
      {confirming ? (
        <div className="space-y-2 rounded-lg border border-border p-2">
          <p>
            Bring in {updatesText(behind)}? A backup branch is made first, and nothing is pushed to
            GitHub.
          </p>
          <div className="flex gap-2">
            <Button size="xs" onClick={() => void update()}>
              Yes, update
            </Button>
            <Button size="xs" variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="xs"
            disabled={behind === 0 || git.busy}
            onClick={() => {
              git.clearResult();
              setConfirming(true);
            }}
          >
            {git.busy ? "Working…" : "Update now"}
          </Button>
          <Button size="xs" variant="outline" disabled={git.busy} onClick={() => void git.check()}>
            Check again
          </Button>
        </div>
      )}
      {result === null || (result.ok && result.backupBranch !== undefined) ? null : (
        <p className={result.ok ? "text-muted-foreground" : "text-destructive"}>{result.message}</p>
      )}
      {conflictPrompt === null ? null : (
        <div className="space-y-1">
          <p>Ask an agent in your t3code project to do the merge by hand, with this prompt:</p>
          <p className="rounded-md bg-muted p-2 font-mono select-all">{conflictPrompt}</p>
        </div>
      )}
    </div>
  );
}
