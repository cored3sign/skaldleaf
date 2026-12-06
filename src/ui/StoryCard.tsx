import type { CSSProperties } from "react";
import { PIPELINES } from "../domain/pipeline";
import type { Story } from "../domain/types";
import { Contours } from "./Contours";
import { FORMAT_TINTS } from "./formats";
import { RouteLine } from "./RouteLine";

export function StoryCard({ story, onOpen }: { story: Story; onOpen: (key: string) => void }) {
  const { tint, deep } = FORMAT_TINTS[story.format];
  return (
    <button type="button" className="t" style={{ "--tint": tint } as CSSProperties} aria-label={`Open ${story.title}`} onClick={() => onOpen(story.key)}>
      <div className="plate">
        <Contours seed={story.key} tint={deep} />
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
          {story.importedFrom && <span>Imported</span>}
        </div>
      </div>
    </button>
  );
}
