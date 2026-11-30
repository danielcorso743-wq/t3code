import type { EnvironmentId } from "@t3tools/contracts";

import { GitPanelSection } from "./git-panel/GitPanelSection";
import { SyncWithOfficialSection } from "./sync/SyncWithOfficialSection";
import { useMyFeature } from "./useMyFeature";

/** My fork's sections in the thread details panel. Renders nothing while every switch is off. */
export function MyFeaturesThreadSections({
  environmentId,
  cwd,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
}) {
  const gitPanel = useMyFeature("git-panel");
  const sync = useMyFeature("sync-with-official");
  const key = `${environmentId}:${cwd}`;
  return (
    <>
      {gitPanel ? (
        <GitPanelSection key={`git-panel:${key}`} environmentId={environmentId} cwd={cwd} />
      ) : null}
      {sync ? (
        <SyncWithOfficialSection key={`sync:${key}`} environmentId={environmentId} cwd={cwd} />
      ) : null}
    </>
  );
}
