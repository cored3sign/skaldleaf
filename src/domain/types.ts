import type { Format } from "./pipeline";

export interface Story {
  /** Safe name used for {story} in layout patterns. */
  key: string;
  title: string;
  format: Format;
  form: string;
  stage: number;
  logline: string;
  importedFrom?: string;
  /** Vault-relative path of the overview note. */
  path: string;
}

export interface StoryProblem {
  path: string;
  reason: string;
}
