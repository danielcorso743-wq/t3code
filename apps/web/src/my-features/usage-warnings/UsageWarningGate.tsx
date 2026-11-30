/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type {
  ModelSelection,
  ProviderInstanceId,
  ServerProvider,
  ServerProviderModel,
  UsageLimitSourceSnapshots,
} from "@t3tools/contracts";
import { useRef, useState } from "react";

import { resolveThreadDetailsLimits } from "../../components/chat/ThreadDetailsUsage.logic";
import {
  AlertDialog,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { useMyFeature } from "../useMyFeature";
import { computeUsageWarning, type UsageWarning } from "./usageWarning";

type Choice = "send" | "cancel" | "switch";

interface Pending {
  readonly warning: UsageWarning;
  readonly selection: ModelSelection;
  readonly resolve: (choice: Choice) => void;
}

/** A pre-send check for the composer, undefined while the Usage warnings switch is off. */
export function useUsageWarningGate(input: {
  readonly providers: ReadonlyArray<ServerProvider>;
  readonly sources: UsageLimitSourceSnapshots;
  readonly contextUsedPercent: number | null;
}) {
  const enabled = useMyFeature("usage-warnings");
  const [pending, setPending] = useState<Pending | null>(null);
  const acknowledged = useRef(new Set<string>());

  const beforeSend = async (
    selection: ModelSelection,
    models: ReadonlyArray<ServerProviderModel>,
  ): Promise<boolean> => {
    const now = Date.now();
    const warning = computeUsageWarning({
      selection,
      models,
      limits: resolveThreadDetailsLimits(
        selection.instanceId,
        selection.model,
        input.providers,
        input.sources,
        now,
      ),
      contextUsedPercent: input.contextUsedPercent,
      acknowledgedModels: acknowledged.current,
      now,
    });
    if (warning === null) return true;
    const choice = await new Promise<Choice>((resolve) =>
      setPending({ warning, selection, resolve }),
    );
    setPending(null);
    if (choice === "send") acknowledged.current.add(selection.model);
    return choice === "send";
  };

  return { beforeSend: enabled ? beforeSend : undefined, pending };
}

export function UsageWarningDialog({
  pending,
  onSwitchModel,
}: {
  readonly pending: Pending | null;
  readonly onSwitchModel: (instanceId: ProviderInstanceId, model: string) => void;
}) {
  const cheaper = pending?.warning.cheaper ?? null;
  return (
    <AlertDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) pending?.resolve("cancel");
      }}
    >
      <AlertDialogPopup data-testid="my-features-usage-warning">
        <AlertDialogHeader>
          <AlertDialogTitle>This message could use a lot of your usage</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>
            <ul className="list-disc space-y-1 ps-4">
              {pending?.warning.reasons.map((reason) => (
                <li key={reason.key}>{reason.text}</li>
              ))}
            </ul>
            {cheaper ? (
              <p className="mt-2">Switching doesn't send. Press send again when you're ready.</p>
            ) : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="ghost" onClick={() => pending?.resolve("cancel")}>
            Cancel
          </Button>
          <Button variant="outline" onClick={() => pending?.resolve("send")}>
            Send anyway
          </Button>
          {pending && cheaper ? (
            <Button
              onClick={() => {
                onSwitchModel(pending.selection.instanceId, cheaper.slug);
                pending.resolve("switch");
              }}
            >
              Switch to {cheaper.name}
            </Button>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
