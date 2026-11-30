import type { EnvironmentId } from "@t3tools/contracts";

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
  const sync = useMyFeature("sync-with-official");
  return sync ? (
    <SyncWithOfficialSection
      key={`${environmentId}:${cwd}`}
      environmentId={environmentId}
      cwd={cwd}
    />
  ) : null;
}
