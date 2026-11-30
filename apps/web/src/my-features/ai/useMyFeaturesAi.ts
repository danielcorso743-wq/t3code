/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type { EnvironmentId, MyFeaturesAiJob, MyFeaturesAiResult } from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import { AsyncResult } from "effect/reactivity";
import { useState } from "react";

import { useAtomCommand } from "../../state/use-atom-command";
import { myFeaturesAiCommand } from "./myFeaturesAiCommand";

/** Runs one of my fork's AI jobs and keeps its latest answer. */
export function useMyFeaturesAi(environmentId: EnvironmentId) {
  const runJob = useAtomCommand(myFeaturesAiCommand, { reportFailure: false });
  const [result, setResult] = useState<MyFeaturesAiResult | null>(null);
  const [busy, setBusy] = useState(false);

  const run = (job: MyFeaturesAiJob) => {
    setBusy(true);
    return runJob({ environmentId, input: { job } })
      .then((outcome) => {
        if (AsyncResult.isSuccess(outcome)) {
          setResult(outcome.value);
        } else {
          const error = Cause.squash(outcome.cause);
          setResult({
            ok: false,
            text:
              error instanceof Error
                ? error.message
                : "Something went wrong talking to the server.",
          });
        }
      })
      .finally(() => setBusy(false));
  };

  return { result, busy, run, show: setResult, clear: () => setResult(null) };
}
