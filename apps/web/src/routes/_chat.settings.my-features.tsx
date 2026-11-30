import { createFileRoute } from "@tanstack/react-router";
import { MyFeaturesSettingsPanel } from "../my-features/MyFeaturesSettingsPanel";

// MY-FEATURES: settings page for my fork's custom feature switches.
export const Route = createFileRoute("/_chat/settings/my-features")({
  component: MyFeaturesSettingsPanel,
});
