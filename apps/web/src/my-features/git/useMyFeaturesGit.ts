/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type {
  EnvironmentId,
  MyFeaturesGitActionResult,
  MyFeaturesGitInfo,
  MyFeaturesGitOperation,
} from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import { AsyncResult } from "effect/reactivity";
import { useEffect, useEffectEvent, useState } from "react";

import { useAtomCommand } from "../../state/use-atom-command";
import { myFeaturesGitActionCommand, myFeaturesGitInfoCommand } from "./myFeaturesGitCommands";

const failureText = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (typeof error === "object" && error !== null && "detail" in error) {
    return String(error.detail);
  }
  return error instanceof Error ? error.message : "Something went wrong talking to the server.";
};

/**
 * Git info for one checkout, plus a runner for my fork's git operations.
 * A null `cwd` means the checkout the app itself runs from.
 */
export function useMyFeaturesGit(
  environmentId: EnvironmentId,
  cwd: string | null,
  options: {
    readonly fetchUpstreamOnOpen?: boolean;
    readonly onInfo?: (info: MyFeaturesGitInfo) => void;
  } = {},
) {
  const loadInfo = useAtomCommand(myFeaturesGitInfoCommand, { reportFailure: false });
  const runAction = useAtomCommand(myFeaturesGitActionCommand, { reportFailure: false });
  const [info, setInfo] = useState<MyFeaturesGitInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<MyFeaturesGitActionResult | null>(null);

  const refresh = async (fetchUpstream = false) => {
    const result = await loadInfo({
      environmentId,
      input: cwd === null ? { fetchUpstream } : { cwd, fetchUpstream },
    });
    if (AsyncResult.isSuccess(result)) {
      setInfo(result.value);
      options.onInfo?.(result.value);
      setError(null);
    } else {
      setError(failureText(result.cause));
    }
  };

  const withBusy = <A>(work: () => Promise<A>) => {
    setBusy(true);
    return work().finally(() => setBusy(false));
  };

  const check = () => withBusy(() => refresh(true));

  const run = (operation: MyFeaturesGitOperation) =>
    withBusy(async () => {
      const target = cwd ?? info?.cwd ?? null;
      const outcome: MyFeaturesGitActionResult =
        target === null
          ? { ok: false, message: "Couldn't find the code folder. Nothing was changed." }
          : await runAction({ environmentId, input: { cwd: target, operation } }).then((result) =>
              AsyncResult.isSuccess(result)
                ? result.value
                : { ok: false, message: failureText(result.cause) },
            );
      setLastResult(outcome);
      await refresh();
      return outcome;
    });

  // Callers key the component by checkout, so this loads once per checkout.
  const loadOnOpen = useEffectEvent(() => void refresh(options.fetchUpstreamOnOpen ?? false));
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads git info from the server when the section opens
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- state is set only after the server answers
    loadOnOpen();
  }, []);

  return { info, error, busy, lastResult, check, run, clearResult: () => setLastResult(null) };
}
