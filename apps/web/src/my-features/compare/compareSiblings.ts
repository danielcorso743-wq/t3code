import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";

// A multi-model send creates its threads within milliseconds of each other; people don't.
const SAME_SEND_WINDOW_MS = 3_000;

/** Other threads from the same multi-model send: same project, created moments apart. */
export function compareSiblings(
  shells: ReadonlyArray<EnvironmentThreadShell>,
  current: EnvironmentThreadShell,
): ReadonlyArray<EnvironmentThreadShell> {
  const createdAt = Date.parse(current.createdAt);
  return shells.filter(
    (shell) =>
      shell.id !== current.id &&
      shell.environmentId === current.environmentId &&
      shell.projectId === current.projectId &&
      shell.archivedAt === null &&
      Math.abs(Date.parse(shell.createdAt) - createdAt) <= SAME_SEND_WINDOW_MS,
  );
}
