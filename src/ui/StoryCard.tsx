import type { CSSProperties } from "react";
import { PIPELINES } from "../domain/pipeline";
import { nudgeFor, projectPct, stageStats } from "../domain/nudge";
import type { Story } from "../domain/types";
import { emblemFor } from "../domain/emblems";
import { Contours, hash } from "./Contours";
import { EmblemArt } from "./Emblem";
import { FORMAT_TINTS } from "./formats";
import { RouteLine } from "./RouteLine";

/** A survey-map grid reference (row 1–9, column A–H), stable for a story's key. */
export function gridRef(key: string): string {
  const h = hash(`ref:${key}`) >>> 0;
  return `${(h % 9) + 1}${"ABCDEFGH"[Math.floor(h / 9) % 8]}`;
}

const confirmed = (story: Story) => Object.values(story.tasks).includes("done");

/** How far along a story is: its current stage and the whole project, counting confirmed tasks only. */
export function progressLabel(story: Story, suggested: string[] = []): string {
  const looks = suggested.length ? ` · ${suggested.length} ${suggested.length === 1 ? "task looks" : "tasks look"} done` : "";
  if (story.importedFrom && !confirmed(story)) return `Imported idea${looks}`;
  return `Stage ${story.stage} · ${stageStats(story, suggested).pct}%`;
}

const BADGES = { push: "Worth pushing", backburner: "Back burner" } as const;

export const inDevelopment = (story: Story): boolean => Object.keys(story.tasks).length > 0;

export function StoryCard({ story, onOpen, suggested = [] }: { story: Story; onOpen: (key: string) => void; suggested?: string[] }) {
  const { tint, deep } = FORMAT_TINTS[story.format];
  const badge = story.promise === "push" || story.promise === "backburner" ? BADGES[story.promise] : null;
  const nudge = nudgeFor(story, suggested);
  const imported = story.importedFrom && !confirmed(story);
  return (
    <button type="button" className="t" data-key={story.key} style={{ "--tint": tint } as CSSProperties} aria-label={`Open ${story.title}`} onClick={() => onOpen(story.key)}>
      <div className="plate">
        <Contours seed={story.key} tint={deep} />
        <span className="emblem" style={{ color: deep }}>
          <EmblemArt emblem={emblemFor(story)} />
        </span>
        <span className="ref" aria-hidden="true">{gridRef(story.key)}</span>
        <span className="fmt">{story.form}</span>
        {badge && (
          <span className={`promise ${story.promise}`} title={story.promiseBy === "Claude" ? "Claude's rating (feedback, not a forecast)" : "Your rating"}>
            {badge}
          </span>
        )}
      </div>
      <div className="tbody">
        <h2>{story.title}</h2>
        {story.logline && <p>{story.logline}</p>}
        <RouteLine stage={story.stage} />
        <div className="stage">
          <span>
            Stage {story.stage} · <b>{PIPELINES[story.format][story.stage - 1]}</b>
          </span>
        </div>
        <div className="pcts">
          <span>{progressLabel(story, suggested)}</span>
          {!imported && <span>{`Project ${projectPct(story)}%`}</span>}
        </div>
        {nudge && <p className="nudge">{nudge.text}</p>}
      </div>
    </button>
  );
}
