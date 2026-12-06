import type { CSSProperties } from "react";
import { progress } from "../domain/guides";
import { PIPELINES } from "../domain/pipeline";
import type { Story } from "../domain/types";
import { Contours, hash } from "./Contours";
import { FORMAT_TINTS } from "./formats";
import { RouteLine } from "./RouteLine";

/** A survey-map grid reference (row 1–9, column A–H), stable for a story's key. */
export function gridRef(key: string): string {
  const h = hash(`ref:${key}`) >>> 0;
  return `${(h % 9) + 1}${"ABCDEFGH"[Math.floor(h / 9) % 8]}`;
}

/** A story's guide progress, or "Imported idea" for an imported note nobody has worked on yet. */
export function progressLabel(story: Story): string {
  if (story.importedFrom && Object.keys(story.tasks).length === 0) return "Imported idea";
  return `${Math.round(progress(story.format, story.tasks) * 100)}%`;
}

export const inDevelopment = (story: Story): boolean => Object.keys(story.tasks).length > 0;

export function StoryCard({ story, onOpen }: { story: Story; onOpen: (key: string) => void }) {
  const { tint, deep } = FORMAT_TINTS[story.format];
  return (
    <button type="button" className="t" data-key={story.key} style={{ "--tint": tint } as CSSProperties} aria-label={`Open ${story.title}`} onClick={() => onOpen(story.key)}>
      <div className="plate">
        <Contours seed={story.key} tint={deep} />
        <span className="ref" aria-hidden="true">{gridRef(story.key)}</span>
        <span className="fmt">{story.form}</span>
      </div>
      <div className="tbody">
        <h2>{story.title}</h2>
        {story.logline && <p>{story.logline}</p>}
        <RouteLine stage={story.stage} />
        <div className="stage">
          <span>
            Stage {story.stage} · <b>{PIPELINES[story.format][story.stage - 1]}</b>
          </span>
          <span>{progressLabel(story)}</span>
        </div>
      </div>
    </button>
  );
}
