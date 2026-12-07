// Which changes are wins, and how big (momentum design, "What counts as a win, and its size").
// The send is the win, not the yes: a rejection is logged as a step taken.
import type { WinSize } from "../state/MomentumContext";
import type { Submission } from "../storage/project";
import { GUIDES } from "./guides";
import { stageStats } from "./nudge";
import { isResponse, isSent } from "./reach";
import type { Story } from "./types";

export interface WinText {
  size: WinSize;
  text: string;
  toast: string;
}

export function taskWins(before: Story, id: string, after: Story): WinText[] {
  if (after.tasks[id] !== "done" || before.tasks[id] === "done") return [];
  const stages = GUIDES[after.format].stages;
  const task = stages.flatMap((s) => s.tasks).find((t) => t.id === id);
  if (!task) return [];
  const wins: WinText[] = [{ size: "small", text: `Task done: ${task.title}`, toast: `Done: ${task.title}.` }];
  const inStage = stages[after.stage - 1].tasks.some((t) => t.id === id);
  const s = stageStats(after, []);
  if (inStage && s.done === s.total) {
    const name = stages[after.stage - 1].name;
    wins.push({ size: "medium", text: `Stage done: ${name}`, toast: `${name} is done. Next: mark it surveyed.` });
  }
  return wins;
}

export function submissionWins(title: string, before: Submission[], after: Submission[]): WinText[] {
  return after.flatMap((row, i): WinText[] => {
    const prev = before[i];
    const where = row.where.trim() || "A submission";
    const status = row.status.trim();
    if (isSent(status) && !(prev && isSent(prev.status))) return [{ size: "big" as const, text: `Sent: ${where}`, toast: `Sent. ${where} has ${title} now.` }];
    if (prev && isResponse(status) && status.toLowerCase() !== prev.status.trim().toLowerCase()) {
      const toast = status.toLowerCase() === "accepted" ? `Accepted by ${where}. That's the yes you sent it for.` : `Logged: ${where}, ${status.toLowerCase()}. Sending it was the win.`;
      return [{ size: "small" as const, text: `Response: ${where}, ${status.toLowerCase()}`, toast }];
    }
    return [];
  });
}

export interface DraftCount {
  words: number;
  pages: number;
}

/** A writing session's win: at least 50 words added. */
export function sessionWin(start: DraftCount, end: DraftCount): WinText | null {
  const words = end.words - start.words;
  if (words < 50) return null;
  const pages = Math.floor(end.pages) - Math.floor(start.pages);
  const text = pages >= 1 ? `${words} new words, ${pages} new page${pages === 1 ? "" : "s"}` : `${words} new words`;
  return { size: "small", text, toast: `${words} new words this session.` };
}
