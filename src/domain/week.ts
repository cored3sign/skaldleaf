// This week on the map: many small steps, added up. Weeks start on Monday; an empty week is never a scold.
import { weekOf, type LogEntry } from "./logbook";

export interface WeekSummary {
  week: string;
  steps: number;
  words: number;
  tasks: number;
  cards: number;
  sends: number;
  stages: string[];
  total: number;
}

const num = (text: string, re: RegExp) => Number(re.exec(text)?.[1] ?? 0);
const WORDS = /(\d+) new (?:draft )?words?/;
const PAGES = /(\d+) new (?:draft )?pages?/;
const CARDS = /^(\d+) new (?:characters?|scene cards?|plotlines?|library items?)/;

const thisWeek = (log: LogEntry[], now: string) => {
  const week = weekOf(now);
  return { week, entries: log.filter((e) => weekOf(e.date) === week) };
};

export function weekSummary(log: LogEntry[], now: string): WeekSummary {
  const { week, entries } = thisWeek(log, now);
  const stages: string[] = [];
  let words = 0;
  let tasks = 0;
  let cards = 0;
  let sends = 0;
  for (const { text } of entries) {
    words += num(text, WORDS);
    if (text.startsWith("Task done:")) tasks++;
    if (text.startsWith("Sent:")) sends++;
    if (/^New (character|scene card|plotline|library item)\b/.test(text)) cards++;
    cards += num(text, CARDS);
    const stage = /^Stage (?:done|surveyed): (.+)$/.exec(text)?.[1].trim();
    if (stage && !stages.includes(stage)) stages.push(stage);
  }
  return { week, steps: entries.length, words, tasks, cards, sends, stages, total: log.length };
}

export interface Habit {
  n: number;
  unit: "pages" | "words";
}

export function habitProgress(log: LogEntry[], habit: Habit, now: string): { done: number; goal: number } {
  const re = habit.unit === "pages" ? PAGES : WORDS;
  return { done: thisWeek(log, now).entries.reduce((sum, e) => sum + num(e.text, re), 0), goal: habit.n };
}
