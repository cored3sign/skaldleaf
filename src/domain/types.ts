import type { Format } from "./pipeline";

export type TaskState = "doing" | "done";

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
}

export interface StoryProblem {
  path: string;
  reason: string;
}
