import type { EnvironmentId, MyFeaturesGitInfo } from "@t3tools/contracts";
import * as Schema from "effect/Schema";
import { AsyncResult } from "effect/reactivity";
import { useEffect, useEffectEvent } from "react";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useAtomCommand } from "../../state/use-atom-command";
import { myFeaturesGitInfoCommand } from "../git/myFeaturesGitCommands";

const STORAGE_KEY = "t3code:my-features:official-updates";
// Checking fetches from GitHub, so the notice above the chat box checks at most this often.
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

const OfficialUpdatesSchema = Schema.Struct({
  checkedAt: Schema.Number,
  behind: Schema.Number,
  lastUpdate: Schema.NullOr(Schema.Struct({ at: Schema.Number, message: Schema.String })),
});
type OfficialUpdates = typeof OfficialUpdatesSchema.Type;
const NEVER_CHECKED: OfficialUpdates = { checkedAt: 0, behind: 0, lastUpdate: null };

/** The last check of this app's own checkout against the official repo, saved on this device. */
export function useOfficialUpdates() {
  const [updates, setUpdates] = useLocalStorage(STORAGE_KEY, NEVER_CHECKED, OfficialUpdatesSchema);
  const recordInfo = (info: MyFeaturesGitInfo) => {
    const upstream = info.upstream;
    if (upstream?.fetchError !== undefined) return;
    setUpdates((current) => ({ ...current, checkedAt: Date.now(), behind: upstream?.behind ?? 0 }));
  };
  const recordUpdate = (message: string) =>
    setUpdates({ checkedAt: Date.now(), behind: 0, lastUpdate: { at: Date.now(), message } });
  const dismissUpdate = () => setUpdates((current) => ({ ...current, lastUpdate: null }));
  return { updates, recordInfo, recordUpdate, dismissUpdate };
}

let checkInFlight = false;

/** How many official updates are waiting; checks again once the saved answer is stale. */
export function useOfficialUpdatesWaiting(environmentId: EnvironmentId): number {
  const { updates, recordInfo } = useOfficialUpdates();
  const loadInfo = useAtomCommand(myFeaturesGitInfoCommand, { reportFailure: false });

  const checkIfStale = useEffectEvent(() => {
    if (checkInFlight) return;
    if (Date.now() - updates.checkedAt < CHECK_EVERY_MS) return;
    checkInFlight = true;
    void loadInfo({ environmentId, input: { fetchUpstream: true } })
      .then((result) => {
        if (AsyncResult.isSuccess(result)) recordInfo(result.value);
      })
      .finally(() => {
        checkInFlight = false;
      });
  });
  // Callers key the component by environment, so this checks once per environment.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks the server for official updates when the composer opens
  useEffect(() => {
    checkIfStale();
  }, []);

  return updates.behind;
}
