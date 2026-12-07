// Builders for momentum tests. Invented sample data only.
import type { StoryFacts } from "../domain/facts";
import type { Story } from "../domain/types";
import type { Character, Project } from "../storage/project";

export const story = (over: Partial<Story> = {}): Story => ({ key: "Saltglass", title: "Saltglass", format: "film", form: "Feature film", stage: 1, logline: "", tasks: {}, path: "Stories/Saltglass/Saltglass.md", ...over });

export const facts = (over: Partial<StoryFacts> = {}): StoryFacts => ({ words: 0, pages: 0, ended: false, titlePage: false, characters: 0, named: 0, withWant: 0, withNeed: 0, scenes: 0, plotlines: 0, synopsisWords: 0, landmarks: 0, submissions: 0, versions: 0, ...over });

export const character = (title: string, rows: Record<string, string> = {}): Character => ({
  title,
  role: "",
  text: "",
  page: Object.entries(rows).map(([field, value]) => ({ field, value })),
  beneath: [],
  overrides: [],
  detached: false,
  meta: {},
  index: 0,
});

export const project = (over: Partial<Project> = {}): Project => ({
  story: story(),
  synopsis: "",
  landmarks: [],
  landmarksText: "",
  imported: "",
  bible: [],
  characters: [],
  scenes: [],
  plotlines: [],
  notes: [],
  submissions: [],
  draft: null,
  versions: [],
  ...over,
});

export const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
