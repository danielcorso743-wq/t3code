import type { EnvironmentId } from "@t3tools/contracts";

import { usePromptImprover } from "./prompt-improver/PromptImprover";
import { TaskPresetBar, type TaskPresetBarProps } from "./task-presets/TaskPresetBar";
import { OfficialUpdatesNotice } from "./update/OfficialUpdatesNotice";
import { useMyFeature } from "./useMyFeature";

/** My fork's row above the composer. Renders nothing while every switch is off. */
export function MyFeaturesComposerBar(
  props: TaskPresetBarProps & { readonly environmentId: EnvironmentId },
) {
  const presets = useMyFeature("task-presets");
  const improver = useMyFeature("prompt-improver");
  const updates = useMyFeature("update-my-version");
  if (!presets && !improver && !updates) return null;
  return <Bar {...props} improver={improver} updates={updates} />;
}

function Bar({
  environmentId,
  improver,
  updates,
  ...props
}: TaskPresetBarProps & {
  readonly environmentId: EnvironmentId;
  readonly improver: boolean;
  readonly updates: boolean;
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
    </div>
  );
}
