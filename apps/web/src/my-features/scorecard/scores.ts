import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";

export const TASK_TYPES = ["Plan", "Build", "Bug fix", "Review", "Explain", "Other"] as const;

const ThreadRatingSchema = Schema.Struct({
  /** `environmentId:threadId`, so a re-rating replaces the earlier one. */
  key: Schema.String,
  title: Schema.String,
  model: Schema.String,
  modelName: Schema.String,
  taskType: Schema.String,
  verdict: Schema.Literals(["up", "down"]),
  ratedAt: Schema.String,
});
export type ThreadRating = typeof ThreadRatingSchema.Type;

const RatingsSchema = Schema.Array(ThreadRatingSchema);
const NO_RATINGS: ReadonlyArray<ThreadRating> = [];

export function useThreadRatings() {
  const [ratings, setRatings] = useLocalStorage(
    "t3code:my-features:scorecard",
    NO_RATINGS,
    RatingsSchema,
  );
  return {
    ratings,
    rate: (rating: ThreadRating) =>
      setRatings((current) => [...current.filter((item) => item.key !== rating.key), rating]),
    clear: () => setRatings(NO_RATINGS),
  };
}

export interface ScoreRow {
  readonly modelName: string;
  readonly taskType: string;
  readonly up: number;
  readonly down: number;
}

/** One row per model and task type, best-rated first, plus an "All tasks" row per model. */
export function summarizeRatings(ratings: ReadonlyArray<ThreadRating>): ReadonlyArray<ScoreRow> {
  const rows = new Map<string, { modelName: string; taskType: string; up: number; down: number }>();
  const add = (modelName: string, taskType: string, verdict: ThreadRating["verdict"]) => {
    const key = `${modelName}\u0000${taskType}`;
    const row = rows.get(key) ?? { modelName, taskType, up: 0, down: 0 };
    if (verdict === "up") row.up += 1;
    else row.down += 1;
    rows.set(key, row);
  };
  for (const rating of ratings) {
    add(rating.modelName, rating.taskType, rating.verdict);
    add(rating.modelName, "All tasks", rating.verdict);
  }
  const share = (row: ScoreRow) => row.up / (row.up + row.down);
  return [...rows.values()].toSorted(
    (left, right) =>
      left.taskType.localeCompare(right.taskType) ||
      share(right) - share(left) ||
      right.up + right.down - (left.up + left.down),
  );
}
