/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { EnvironmentId } from "@t3tools/contracts";
import { useState } from "react";

import { ThreadDetailsSection } from "../../components/chat/ThreadDetailsSection";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { useMyFeaturesGit } from "../git/useMyFeaturesGit";

type Prompting = { readonly kind: "savePoint" | "newBranch"; readonly value: string } | null;

const files = (count: number) => `${count} ${count === 1 ? "file" : "files"}`;

export function GitPanelSection({
  environmentId,
  cwd,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
}) {
  const git = useMyFeaturesGit(environmentId, cwd);
  const [prompting, setPrompting] = useState<Prompting>(null);
  const [confirmingGoBack, setConfirmingGoBack] = useState(false);
  const info = git.info;
  if (info !== null && !info.isRepo) return null;

  const changes = info?.changes ?? [];
  const hasChanges = changes.length > 0;

  const submitPrompt = () => {
    if (prompting === null || prompting.value.trim() === "") return;
    const value = prompting.value.trim();
    setPrompting(null);
    void git.run(
      prompting.kind === "savePoint"
        ? { _tag: "savePoint", message: value }
        : { _tag: "newBranch", name: value },
    );
  };

  return (
    <ThreadDetailsSection
      headingId="my-features-git-panel-heading"
      title="My Git"
      data-testid="my-features-git-panel"
    >
      <div className="space-y-2 px-1 text-xs">
        {git.error ? <p className="text-destructive">{git.error}</p> : null}
        {info === null ? (
          git.error ? null : (
            <p className="text-muted-foreground">Checking…</p>
          )
        ) : (
          <div className="space-y-1">
            <p>
              You're on branch <span className="font-medium">{info.branch ?? "(none)"}</span>.
            </p>
            {hasChanges ? (
              <details>
                <summary className="cursor-pointer">
                  {files(changes.length)} with unsaved changes
                </summary>
                <ul className="mt-1 max-h-32 overflow-auto ps-4 font-mono text-muted-foreground">
                  {changes.map((change) => (
                    <li key={change.path}>
                      {change.path} <span className="font-sans">({change.kind})</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="text-muted-foreground">No unsaved changes.</p>
            )}
            <p className="text-muted-foreground">
              {info.lastSavePoint
                ? `Last save point: "${info.lastSavePoint.subject}", ${info.lastSavePoint.when}.`
                : "No save points yet."}
            </p>
          </div>
        )}

        {prompting ? (
          <form
            className="space-y-2 rounded-lg border border-border p-2"
            onSubmit={(event) => {
              event.preventDefault();
              submitPrompt();
            }}
          >
            <label className="block">
              {prompting.kind === "savePoint"
                ? "What did you change? (a short note)"
                : "Name for the new branch (like try-new-layout)"}
              <Input
                size="compact"
                className="mt-1"
                autoFocus
                value={prompting.value}
                onChange={(event) => setPrompting({ ...prompting, value: event.target.value })}
              />
            </label>
            <div className="flex gap-2">
              <Button size="xs" type="submit" disabled={prompting.value.trim() === ""}>
                {prompting.kind === "savePoint" ? "Save" : "Make branch"}
              </Button>
              <Button size="xs" variant="ghost" type="button" onClick={() => setPrompting(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid gap-1.5">
            <Button
              size="xs"
              variant="outline"
              disabled={git.busy || !hasChanges}
              onClick={() => {
                git.clearResult();
                setPrompting({ kind: "savePoint", value: "" });
              }}
            >
              Save point
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={git.busy || info === null}
              onClick={() => {
                git.clearResult();
                setPrompting({ kind: "newBranch", value: "" });
              }}
            >
              Try something risky
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={git.busy || !hasChanges}
              onClick={() => {
                git.clearResult();
                setConfirmingGoBack(true);
              }}
            >
              Go back to last save point
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={git.busy || info?.branch == null}
              onClick={() => {
                git.clearResult();
                void git.run({ _tag: "backup" });
              }}
            >
              {git.busy ? "Working…" : "Back up to GitHub"}
            </Button>
          </div>
        )}

        {git.lastResult ? (
          <p
            role="status"
            className={
              git.lastResult.ok
                ? "rounded-lg border border-border p-2"
                : "rounded-lg border border-destructive/40 p-2"
            }
          >
            {git.lastResult.message}
          </p>
        ) : null}
      </div>

      <AlertDialog open={confirmingGoBack} onOpenChange={setConfirmingGoBack}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>Go back to your last save point?</AlertDialogTitle>
            <AlertDialogDescription>
              This throws away every unsaved change in {files(changes.length)}, and deletes new
              files that were never saved. It can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="max-h-40 overflow-auto px-6 font-mono text-xs text-muted-foreground">
            {changes.map((change) => (
              <li key={change.path}>
                {change.path} <span className="font-sans">({change.kind})</span>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" />}>
              Keep my changes
            </AlertDialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmingGoBack(false);
                void git.run({ _tag: "goBack" });
              }}
            >
              Throw away changes
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </ThreadDetailsSection>
  );
}
