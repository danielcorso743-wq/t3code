import type { EnvironmentId } from "@t3tools/contracts";

import { usePromptImprover } from "./prompt-improver/PromptImprover";
import { StartFreshNudge, type StartFreshProps } from "./start-fresh/StartFreshNudge";
import { TaskPresetBar, type TaskPresetBarProps } from "./task-presets/TaskPresetBar";
import { OfficialUpdatesNotice } from "./update/OfficialUpdatesNotice";
import { useMyFeature } from "./useMyFeature";

/** My fork's row above the composer. Renders nothing while every switch is off. */
type ComposerBarProps = TaskPresetBarProps & {
  readonly environmentId: EnvironmentId;
  readonly startFresh?: StartFreshProps;
};

export function MyFeaturesComposerBar(props: ComposerBarProps) {
  const presets = useMyFeature("task-presets");
  const improver = useMyFeature("prompt-improver");
  const updates = useMyFeature("update-my-version");
  const startFresh = useMyFeature("start-fresh");
  if (!presets && !improver && !updates && !startFresh) return null;
  return <Bar {...props} improver={improver} updates={updates} showStartFresh={startFresh} />;
}

function Bar({
  environmentId,
  improver,
  updates,
  showStartFresh,
  startFresh,
  ...props
}: ComposerBarProps & {
  readonly improver: boolean;
  readonly updates: boolean;
  readonly showStartFresh: boolean;
}) {
  const prompt = usePromptImprover({
    environmentId,
    composerDraftTarget: props.composerDraftTarget,
    editPrompt: props.editPrompt,
  });
  return (
    <div className="space-y-1.5 px-1 pb-1.5" data-testid="my-features-composer-bar">
      <div className="flex flex-wrap gap-1.5">
        <TaskPresetBar {...props} />
        {improver ? prompt.button : null}
        {updates ? <OfficialUpdatesNotice /> : null}
      </div>
      {improver ? prompt.card : null}
      {showStartFresh && startFresh !== undefined ? <StartFreshNudge {...startFresh} /> : null}
    </div>
  );
}
