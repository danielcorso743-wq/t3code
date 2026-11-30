import { afterEach, describe, expect, it } from "vite-plus/test";

import { removeLocalStorageItem, setLocalStorageItem } from "../hooks/useLocalStorage";
import * as Schema from "effect/Schema";
import { MY_FEATURES } from "./registry";
import { isMyFeatureEnabled } from "./useMyFeature";

const Switches = Schema.Record(Schema.String, Schema.Boolean);

describe("isMyFeatureEnabled", () => {
  afterEach(() => removeLocalStorageItem("t3code:my-features"));

  it("treats every feature as off when nothing is saved", () => {
    for (const feature of MY_FEATURES) {
      expect(isMyFeatureEnabled(feature.id)).toBe(false);
    }
  });

  it("reads a saved switch", () => {
    setLocalStorageItem("t3code:my-features", { "hello-from-my-fork": true }, Switches);
    expect(isMyFeatureEnabled("hello-from-my-fork")).toBe(true);
  });
});
