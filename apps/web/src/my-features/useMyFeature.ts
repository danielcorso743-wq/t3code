import * as Schema from "effect/Schema";

import { readLocalStorageValue, useLocalStorage } from "../hooks/useLocalStorage";
import type { MyFeatureId } from "./registry";

const STORAGE_KEY = "t3code:my-features";
const SwitchesSchema = Schema.Record(Schema.String, Schema.Boolean);
type Switches = typeof SwitchesSchema.Type;
const NO_SWITCHES: Switches = {};

/** For non-React code. Missing or unreadable storage means OFF. */
export function isMyFeatureEnabled(id: MyFeatureId): boolean {
  return readLocalStorageValue(STORAGE_KEY, NO_SWITCHES, SwitchesSchema)[id] === true;
}

export function useMyFeatureSwitches() {
  const [switches, setSwitches] = useLocalStorage(STORAGE_KEY, NO_SWITCHES, SwitchesSchema);
  const isEnabled = (id: MyFeatureId) => switches[id] === true;
  const setEnabled = (id: MyFeatureId, enabled: boolean) =>
    setSwitches((current) => ({ ...current, [id]: enabled }));
  return { isEnabled, setEnabled };
}

export function useMyFeature(id: MyFeatureId): boolean {
  return useMyFeatureSwitches().isEnabled(id);
}
