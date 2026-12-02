import type { EnvironmentId } from "@t3tools/contracts";
import { Link } from "@tanstack/react-router";
import { ArrowUpCircleIcon } from "lucide-react";

import { Button } from "../../components/ui/button";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { useOfficialUpdatesWaiting } from "./officialUpdates";

/** A small link above the chat box while official updates are waiting. */
export function OfficialUpdatesNotice() {
  const environmentId = usePrimaryEnvironmentId();
  return environmentId === null ? null : (
    <Notice key={environmentId} environmentId={environmentId} />
  );
}

function Notice({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const behind = useOfficialUpdatesWaiting(environmentId);
  if (behind === 0) return null;
  return (
    <Button
      size="xs"
      variant="ghost"
      render={<Link to="/settings/my-features" />}
      data-testid="my-features-updates-notice"
    >
      <ArrowUpCircleIcon />
      {behind} official {behind === 1 ? "update" : "updates"} waiting
    </Button>
  );
}
