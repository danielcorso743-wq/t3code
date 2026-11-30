import { createEnvironmentRpcCommand } from "@t3tools/client-runtime/state/runtime";
import { WS_METHODS } from "@t3tools/contracts";

import { connectionAtomRuntime } from "../../connection/runtime";

export const myFeaturesAiCommand = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "my-features:ai",
  tag: WS_METHODS.myFeaturesAi,
});
