// The app side of the second opinion (src-tauri/src/opinion.rs). The page never sees the API key:
// it hands the key to the Keychain once and afterwards only asks whether one is there.
import { invoke } from "@tauri-apps/api/core";
import { FORMAT_LABELS } from "../domain/pipeline";
import type { PromiseRating, Story } from "../domain/types";

export interface Pitch {
  title: string;
  format: string;
  form: string;
  logline: string;
  genre: string;
  tone: string;
  comps: string;
  synopsis: string;
}

export interface Opinion {
  promise: string;
  strengths: string[];
  risks: string[];
  backers: string[];
  next_step: string;
}

export const PROMISE_LABELS: Record<PromiseRating, string> = { push: "Push", develop: "Develop", backburner: "Back burner" };

/** Exactly the fields the preview shows, and nothing else. */
export const pitchOf = (s: Story, synopsis: string): Pitch => ({
  title: s.title,
  format: FORMAT_LABELS[s.format],
  form: s.form,
  logline: s.logline,
  genre: s.genre ?? "",
  tone: s.tone ?? "",
  comps: s.comps ?? "",
  synopsis,
});

export const PITCH_LABELS: [keyof Pitch, string][] = [
  ["title", "Title"],
  ["format", "Format"],
  ["form", "Form"],
  ["logline", "Logline"],
  ["genre", "Genre"],
  ["tone", "Tone"],
  ["comps", "Comparable titles"],
  ["synopsis", "Synopsis"],
];

export const askOpinion = async (pitch: Pitch): Promise<Opinion> => invoke<Opinion>("opinion_ask", { pitch });
export const saveKey = async (key: string): Promise<void> => invoke<void>("opinion_key_save", { key });
export const keyPresent = async (): Promise<boolean> => !!(await invoke<boolean>("opinion_key_present"));
export const forgetKey = async (): Promise<void> => invoke<void>("opinion_key_forget");

/** Rust errors arrive as "Code: message"; show the message. */
export function errorText(e: unknown): string {
  if (typeof e === "string" && /^[A-Za-z]+: /.test(e)) return `${e.slice(e.indexOf(": ") + 2)}.`;
  return `Skaldleaf couldn't get a second opinion. ${e instanceof Error ? e.message : String(e)}`;
}

const label = (p: string) => PROMISE_LABELS[p as PromiseRating] ?? p;
const join = (xs: string[]) => xs.map((x) => x.trim().replace(/\.$/, "")).filter(Boolean).join("; ");

/** The note written to the overview: tagged as AI-suggested and dated. */
export function assessmentText(o: Opinion, date: string): string {
  return `*AI-suggested:* **Second opinion (${date}):** ${label(o.promise)}. Strengths: ${join(o.strengths)}. Risks: ${join(o.risks)}. Who might back it: ${join(o.backers)}. Next step: ${o.next_step.trim()}`;
}
