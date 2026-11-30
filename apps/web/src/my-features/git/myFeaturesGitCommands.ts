import { createEnvironmentRpcCommand } from "@t3tools/client-runtime/state/runtime";
import { WS_METHODS } from "@t3tools/contracts";

import { connectionAtomRuntime } from "../../connection/runtime";

export const myFeaturesGitInfoCommand = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "my-features:git-info",
  tag: WS_METHODS.myFeaturesGitInfo,
});

export const myFeaturesGitActionCommand = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "my-features:git-action",
  tag: WS_METHODS.myFeaturesGitAction,
});
