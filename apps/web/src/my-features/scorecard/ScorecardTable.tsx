/* oxlint-disable t3code/no-untranslated-copy -- my fork's own features are English only */
import { Button } from "../../components/ui/button";
import { summarizeRatings, useThreadRatings } from "./scores";

/** Which models did best at which kind of task, shown under the scorecard switch. */
export function ScorecardTable() {
  const { ratings, clear } = useThreadRatings();
  const rows = summarizeRatings(ratings);
  if (rows.length === 0) {
    return (
      <p className="mt-3 text-xs text-muted-foreground" data-testid="my-features-scorecard">
        No ratings yet. Rate a thread in its details panel (right side of a chat).
      </p>
    );
  }
  return (
    <div className="mt-3 space-y-2" data-testid="my-features-scorecard">
      <table className="w-full text-xs">
        <thead className="text-muted-foreground">
          <tr className="text-left">
            <th className="py-1 font-medium">Task</th>
            <th className="py-1 font-medium">Model</th>
            <th className="py-1 text-right font-medium">👍</th>
            <th className="py-1 text-right font-medium">👎</th>
            <th className="py-1 text-right font-medium">Good</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.taskType}:${row.modelName}`} className="border-t border-border">
              <td className="py-1">{row.taskType}</td>
              <td className="py-1">{row.modelName}</td>
              <td className="py-1 text-right tabular-nums">{row.up}</td>
              <td className="py-1 text-right tabular-nums">{row.down}</td>
              <td className="py-1 text-right tabular-nums">
                {Math.round((row.up / (row.up + row.down)) * 100)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button size="xs" variant="ghost" onClick={clear}>
        Clear all ratings
      </Button>
    </div>
  );
}
