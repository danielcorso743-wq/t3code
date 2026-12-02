/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import type {
  EnvironmentId,
  ProviderInstanceId,
  ServerProvider,
  UsageLimitSourceSnapshots,
} from "@t3tools/contracts";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";
import { Link } from "@tanstack/react-router";
import { GaugeIcon } from "lucide-react";

import { resolveThreadDetailsLimits } from "../../components/chat/ThreadDetailsUsage.logic";
import { Button } from "../../components/ui/button";
import { useNowMinute } from "../../hooks/useNowMinute";
import { cn } from "../../lib/utils";
import { useEnvironment } from "../../state/environments";
import { meterTone, meterWindows, type MeterWindow } from "./meterWindows";

const NO_SOURCES: UsageLimitSourceSnapshots = [];

export interface SpendingMeterProps {
  readonly environmentId: EnvironmentId;
  readonly providers: ReadonlyArray<ServerProvider>;
  readonly instanceId: ProviderInstanceId;
  readonly model: string;
}

function resetsIn(resetsAt: number | null, now: number): string {
  if (resetsAt === null) return "";
  const minutes = Math.max(1, Math.round((resetsAt - now) / 60_000));
  if (minutes < 60) return `, resets in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `, resets in ${hours} h`;
  return `, resets in ${Math.round(hours / 24)} days`;
}

/** Always-visible usage for the selected model, from the same data as T3 Code's usage card. */
export function SpendingMeter(props: SpendingMeterProps) {
  const sources =
    useEnvironment(props.environmentId)?.serverConfig?.usageLimitSources ?? NO_SOURCES;
  const now = Date.parse(`${useNowMinute()}:00Z`);
  const limits = resolveThreadDetailsLimits(
    props.instanceId,
    props.model,
    props.providers,
    sources,
    now,
  );
  const windows = meterWindows(limits, props.model, now);
  const notice = limits?.kind === "instance" ? limitsNotice(limits.limits) : null;
  const summary =
    windows.length > 0
      ? windows
          .map(
            (window) =>
              `${window.label}: ${Math.round(window.usedPercent)}% used${resetsIn(window.resetsAt, now)}`,
          )
          .join(". ")
      : (notice ?? "This model's provider doesn't report usage limits.");

  return (
    <Button
      size="xs"
      variant="ghost"
      render={<Link to="/usage" />}
      title={`${summary.replace(/\.$/, "")}. Click for details.`}
      aria-label={`Usage: ${summary}`}
      data-testid="my-features-spending-meter"
    >
      <GaugeIcon />
      {windows.length > 0 ? (
        windows.map((window) => <MeterBar key={window.id} window={window} />)
      ) : (
        <span className="text-muted-foreground">{notice === null ? "No usage data" : "Usage"}</span>
      )}
    </Button>
  );
}

function MeterBar({ window }: { readonly window: MeterWindow }) {
  const tone = meterTone(window.usedPercent);
  const used = Math.round(window.usedPercent);
  return (
    <span className="flex items-center gap-1">
      <span className="max-w-20 truncate text-muted-foreground">{window.label}</span>
      <span className="relative h-[3px] w-8 rounded-full bg-muted-foreground/30 dark:bg-muted-foreground/20">
        {used > 0 ? (
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              tone === "error"
                ? "bg-error"
                : tone === "warning"
                  ? "bg-warning"
                  : "bg-foreground/80",
            )}
            style={{ width: `max(${used}%, 4px)` }}
          />
        ) : null}
      </span>
      <span
        className={cn(
          "tabular-nums",
          tone === "error" ? "text-error" : tone === "warning" ? "text-warning" : undefined,
        )}
      >
        {used}%
      </span>
    </span>
  );
}
