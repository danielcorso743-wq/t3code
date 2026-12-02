/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import { Switch } from "../components/ui/switch";
import {
  SettingsPageContainer,
  SettingsRow,
  SettingsSection,
} from "../components/settings/settingsLayout";
import { MY_FEATURES } from "./registry";
import { ScorecardTable } from "./scorecard/ScorecardTable";
import { TaskPresetsEditor } from "./task-presets/TaskPresetsEditor";
import { UpdateMyVersionCard } from "./update/UpdateMyVersionCard";
import { useMyFeature, useMyFeatureSwitches } from "./useMyFeature";

export function MyFeaturesSettingsPanel() {
  const { isEnabled, setEnabled } = useMyFeatureSwitches();
  return (
    <SettingsPageContainer>
      <HelloFromMyFork />
      <SettingsSection id="my-features" title="My Features">
        {MY_FEATURES.map((feature) => (
          <SettingsRow
            key={feature.id}
            id={`my-feature-${feature.id}`}
            title={feature.name}
            description={feature.description}
            devicePreference
            control={
              <Switch
                checked={isEnabled(feature.id)}
                onCheckedChange={(checked) => setEnabled(feature.id, Boolean(checked))}
                aria-label={feature.name}
              />
            }
          >
            <p className="mt-1 text-xs text-muted-foreground">What it changes: {feature.changes}</p>
            {feature.id === "task-presets" && isEnabled(feature.id) ? <TaskPresetsEditor /> : null}
            {feature.id === "model-scorecard" && isEnabled(feature.id) ? <ScorecardTable /> : null}
            {feature.id === "update-my-version" && isEnabled(feature.id) ? (
              <UpdateMyVersionCard />
            ) : null}
          </SettingsRow>
        ))}
      </SettingsSection>
    </SettingsPageContainer>
  );
}

function HelloFromMyFork() {
  if (!useMyFeature("hello-from-my-fork")) return null;
  return (
    <p className="rounded-lg border border-border px-4 py-3 text-sm text-foreground">
      👋 Hello from my fork! This switch is working.
    </p>
  );
}
