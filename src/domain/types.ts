import type { Format } from "./pipeline";

export type TaskState = "doing" | "done";
export type PromiseRating = "push" | "develop" | "backburner";
export const PROMISES: readonly PromiseRating[] = ["push", "develop", "backburner"];
export interface Goal {
  /** Finish this stage (1–8). */
  stage: number;
  /** Optional target date, YYYY-MM-DD. */
  by?: string;
}

export interface Story {
  /** Safe name used for {story} in layout patterns. */
  key: string;
  title: string;
  format: Format;
  form: string;
  stage: number;
  logline: string;
  importedFrom?: string;
  genre?: string;
  tone?: string;
  comps?: string;
  /** Pipeline task progress (frontmatter `tasks`); a task that isn't listed hasn't started. */
  tasks: Record<string, TaskState>;
  /** Vault-relative path of the overview note. */
  path: string;
  /** How promising the idea is: feedback, not a forecast (frontmatter `promise`, `promise_by`, `promise_on`). */
  promise?: PromiseRating;
  promiseBy?: string;
  promiseOn?: string;
  /** A milestone goal (frontmatter `goal: { stage, by }`). */
  goal?: Goal;
  /** Frontmatter `created`, YYYY-MM-DD. */
  created?: string;
  /** A drawing the writer chose for the header; unset means automatic. */
  emblem?: string;
}

export interface StoryProblem {
  path: string;
  reason: string;
}
