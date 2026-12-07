import { useEffect, useState } from "react";
import { today } from "../domain/dates";
import type { PromiseRating, Story } from "../domain/types";
import { loadOpinionOn } from "../state/settings";
import { useVault } from "../state/VaultContext";
import { askOpinion, assessmentText, errorText, PITCH_LABELS, pitchOf, PROMISE_LABELS, type Opinion } from "../storage/opinion";
import { addOverviewNote } from "../storage/project";
import { setPromise } from "../storage/stories";

type Step = { at: "idle" } | { at: "preview" } | { at: "asking" } | { at: "done"; opinion: Opinion; rated: boolean };

/** Off until turned on in Tweaks. Shows exactly what will be sent and sends nothing until the writer confirms. */
export function SecondOpinion({ story, synopsis, reload }: { story: Story; synopsis: string; reload: () => Promise<void> }) {
  const { fs, refresh } = useVault();
  const [on, setOn] = useState(false);
  const [step, setStep] = useState<Step>({ at: "idle" });
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    void loadOpinionOn().then((v) => live && setOn(v));
    return () => {
      live = false;
    };
  }, []);

  if (!on) return null;
  const pitch = pitchOf(story, synopsis);

  const send = async () => {
    if (!fs) return;
    setError("");
    setStep({ at: "asking" });
    try {
      const opinion = await askOpinion(pitch);
      await addOverviewNote(fs, story, assessmentText(opinion, today()));
      await reload();
      setStep({ at: "done", opinion, rated: false });
    } catch (e) {
      setError(errorText(e));
      setStep({ at: "preview" });
    }
  };

  const useRating = async (opinion: Opinion) => {
    if (!fs) return;
    try {
      await setPromise(fs, story, opinion.promise as PromiseRating, "Claude");
      await refresh();
      setStep({ at: "done", opinion, rated: true });
    } catch (e) {
      setError(errorText(e instanceof Error ? e : String(e)));
    }
  };

  return (
    <section className="opinion" aria-label="Second opinion">
      <h3>Second opinion</h3>
      {step.at === "idle" && (
        <>
          <p className="sub">Claude reads the pitch and says candidly what's strong, what's familiar, and who might back it.</p>
          <button type="button" className="btn" onClick={() => setStep({ at: "preview" })}>
            Ask for a second opinion
          </button>
        </>
      )}
      {(step.at === "preview" || step.at === "asking") && (
        <section className="opinion-preview" aria-label="What will be sent to Claude">
          <p>
            <b>This is everything that will be sent to Claude, using your API key.</b> Nothing else leaves this Mac.
          </p>
          <dl>
            {PITCH_LABELS.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{pitch[key].trim() || <i>Not written yet</i>}</dd>
              </div>
            ))}
          </dl>
          <div className="edit-actions">
            <button type="button" className="btn" disabled={step.at === "asking"} onClick={() => setStep({ at: "idle" })}>
              Cancel
            </button>
            <button type="button" className="btn primary" disabled={step.at === "asking"} onClick={() => void send()}>
              {step.at === "asking" ? "Asking Claude…" : "Send to Claude"}
            </button>
          </div>
        </section>
      )}
      {step.at === "done" && (
        <div className="opinion-result">
          <p>
            <b>{`Claude's read: ${PROMISE_LABELS[step.opinion.promise as PromiseRating] ?? step.opinion.promise}.`}</b> Feedback, not a forecast. It's saved in this story's notes.
          </p>
          <p>{`Next step: ${step.opinion.next_step}`}</p>
          {step.rated ? (
            <p className="sub">Rating updated.</p>
          ) : story.promise === step.opinion.promise ? null : (
            <div className="edit-actions">
              <button type="button" className="btn" onClick={() => setStep({ at: "idle" })}>
                {story.promise ? "Keep mine" : "Not now"}
              </button>
              <button type="button" className="btn primary" onClick={() => void useRating(step.opinion)}>
                Use this rating
              </button>
            </div>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
