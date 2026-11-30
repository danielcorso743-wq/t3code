/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { BROWSER_PROFILE_MAX_COUNT, type EnvironmentId, type ThreadId } from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import { AsyncResult } from "effect/reactivity";
import { useState } from "react";

import { isBrowserSettingsReadError, openUrlInPreview } from "../../browser/openFileInPreview";
import { isPreviewAvailableFor } from "../../browser/previewRuntime";
import { ThreadDetailsSection } from "../../components/chat/ThreadDetailsSection";
import { Button } from "../../components/ui/button";
import { getClientSettings, updateClientSettings } from "../../hooks/useSettings";
import { readThreadPreviewState, setActivePreviewTab } from "../../previewStateStore";
import { useRightPanelStore } from "../../rightPanelStore";
import { previewEnvironment } from "../../state/preview";
import { useAtomCommand } from "../../state/use-atom-command";

/** Fixed profile ids keep each app's sign-in in its own cookie jar across launches. */
const CHAT_APPS = [
  { profileId: "my-features-chat-claude", name: "Claude", url: "https://claude.ai" },
  { profileId: "my-features-chat-chatgpt", name: "ChatGPT", url: "https://chatgpt.com" },
  { profileId: "my-features-chat-gemini", name: "Gemini", url: "https://gemini.google.com" },
  { profileId: "my-features-chat-grok", name: "Grok", url: "https://grok.com" },
] as const;

type ChatApp = (typeof CHAT_APPS)[number];

/** Adds the app's browser profile on first use. False when the profile limit is reached. */
async function ensureProfile(app: ChatApp): Promise<boolean> {
  const profiles = getClientSettings().browserProfiles;
  if (profiles.some((profile) => profile.id === app.profileId)) return true;
  if (profiles.length >= BROWSER_PROFILE_MAX_COUNT) return false;
  await updateClientSettings({
    browserProfiles: [...profiles, { id: app.profileId, name: app.name, kind: "persistent" }],
  });
  return true;
}

export function ChatAppsSection({
  environmentId,
  threadId,
}: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
}) {
  const openPreview = useAtomCommand(previewEnvironment.open, { reportFailure: false });
  const [problem, setProblem] = useState<string | null>(null);
  const available = isPreviewAvailableFor(environmentId);

  const open = async (app: ChatApp) => {
    setProblem(null);
    const threadRef = scopeThreadRef(environmentId, threadId);
    const existing = Object.values(readThreadPreviewState(threadRef).sessions).find(
      (session) => session.profileId === app.profileId,
    );
    if (existing) {
      setActivePreviewTab(threadRef, existing.tabId);
      useRightPanelStore.getState().openBrowser(threadRef, existing.tabId);
      return;
    }
    if (!(await ensureProfile(app))) {
      setProblem(
        `You've reached the browser profile limit (${BROWSER_PROFILE_MAX_COUNT}). Remove one in Settings → Browser.`,
      );
      return;
    }
    const result = await openUrlInPreview({
      threadRef,
      url: app.url,
      openPreview,
      profileId: app.profileId,
    });
    if (AsyncResult.isFailure(result)) {
      setProblem(
        isBrowserSettingsReadError(Cause.squash(result.cause))
          ? "Couldn't read the browser settings."
          : `Couldn't open ${app.name}.`,
      );
    }
  };

  return (
    <ThreadDetailsSection
      headingId="my-features-chat-apps-heading"
      title="Chat apps"
      data-testid="my-features-chat-apps"
    >
      <div className="space-y-2 px-1 text-xs">
        {available ? (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              {CHAT_APPS.map((app) => (
                <Button
                  key={app.profileId}
                  size="xs"
                  variant="outline"
                  onClick={() => void open(app)}
                >
                  {app.name}
                </Button>
              ))}
            </div>
            <p className="text-muted-foreground">
              Each app opens in the browser panel with its own sign-in.
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">
            The built-in browser isn't available here. Use the desktop app, or set up the server
            browser.
          </p>
        )}
        {problem ? <p className="text-destructive">{problem}</p> : null}
      </div>
    </ThreadDetailsSection>
  );
}
