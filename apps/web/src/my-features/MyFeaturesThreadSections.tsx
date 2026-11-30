import type { EnvironmentId, ThreadId } from "@t3tools/contracts";

import { ChatAppsSection } from "./chat-apps/ChatAppsSection";
import { CompareSection } from "./compare/CompareSection";
import { GitPanelSection } from "./git-panel/GitPanelSection";
import { RateThreadSection } from "./scorecard/RateThreadSection";
import { SecondOpinionSection } from "./second-opinion/SecondOpinionSection";
import { SyncWithOfficialSection } from "./sync/SyncWithOfficialSection";
import { useMyFeature } from "./useMyFeature";

/** My fork's sections in the thread details panel. Renders nothing while every switch is off. */
export function MyFeaturesThreadSections({
  environmentId,
  cwd,
  threadId = null,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  /** Null for a draft that has no server thread yet. */
  readonly threadId?: ThreadId | null;
}) {
  const gitPanel = useMyFeature("git-panel");
  const sync = useMyFeature("sync-with-official");
  const secondOpinion = useMyFeature("second-opinion");
  const chatApps = useMyFeature("chat-app-tabs");
  const scorecard = useMyFeature("model-scorecard");
  const compare = useMyFeature("compare-mode");
  const key = `${environmentId}:${cwd}`;
  return (
    <>
      {gitPanel ? (
        <GitPanelSection key={`git-panel:${key}`} environmentId={environmentId} cwd={cwd} />
      ) : null}
      {sync ? (
        <SyncWithOfficialSection key={`sync:${key}`} environmentId={environmentId} cwd={cwd} />
      ) : null}
      {secondOpinion && threadId !== null ? (
        <SecondOpinionSection
          key={`second-opinion:${environmentId}:${threadId}`}
          environmentId={environmentId}
          threadId={threadId}
        />
      ) : null}
      {compare && threadId !== null ? (
        <CompareSection
          key={`compare:${environmentId}:${threadId}`}
          environmentId={environmentId}
          threadId={threadId}
        />
      ) : null}
      {scorecard && threadId !== null ? (
        <RateThreadSection
          key={`rate:${environmentId}:${threadId}`}
          environmentId={environmentId}
          threadId={threadId}
        />
      ) : null}
      {chatApps && threadId !== null ? (
        <ChatAppsSection environmentId={environmentId} threadId={threadId} />
      ) : null}
    </>
  );
}
