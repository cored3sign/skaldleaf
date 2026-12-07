import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { pageCountOf, parseFountain, type FountainEl } from "../../domain/fountain";
import { GUIDES } from "../../domain/guides";
import { draftEnded, wordCount } from "../../domain/facts";
import { pageCount } from "../../domain/fountain";
import { sessionWin } from "../../domain/wins";
import { useMomentum } from "../../state/MomentumContext";
import { registerFlush } from "../../state/pending";
import { useVault } from "../../state/VaultContext";
import { readDraft, saveDraft, saveVersion, type Project, type SceneCard } from "../../storage/project";
import { animate, EASE_OUT, motionOK } from "../motion";
import { detail } from "./EditBlock";
import { Sheet } from "./Sheet";

const BUDGET: Record<string, number> = { "Feature film": 25, "TV pilot": 12, Short: 4 };
const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, " ");

/** The scene card for the k-th scene heading: matched by its heading, else by order. */
export function cardFor(scenes: SceneCard[], slugs: FountainEl[], k: number): SceneCard | undefined {
  const slug = slugs[k];
  if (!slug) return undefined;
  return scenes.find((c) => c.slug && norm(c.slug) === norm(slug.s)) ?? (scenes[k]?.slug ? undefined : scenes[k]);
}

/** Pages up to the first scene whose card says it belongs to a later act. */
/** Pages before the first scene whose card is in a later act, from elements already parsed. */
function actOnePages(els: FountainEl[], scenes: SceneCard[], slugs: FountainEl[]): number {
  const later = slugs.findIndex((_, k) => {
    const act = cardFor(scenes, slugs, k)?.act?.trim().toLowerCase();
    return !!act && !["1", "i", "one", "act 1", "act one"].includes(act);
  });
  return pageCountOf(later < 0 ? els : els.filter((e) => e.line < slugs[later].line));
}

export function Draft({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  if (project.story.format !== "film") return <DraftGuide project={project} />;
  return <FountainDraft project={project} reload={reload} />;
}

function FountainDraft({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const { record } = useMomentum();
  const story = project.story;
  const [text, setText] = useState(project.draft ?? "");
  const [scene, setScene] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [stamped, setStamped] = useState<number | null>(null);
  const saved = useRef(project.draft ?? "");
  const latest = useRef(text);
  // The file's text when another app changed it since Skaldleaf last saved; nothing is written until the writer chooses.
  const [conflict, setConflict] = useState<string | null>(null);
  const conflictRef = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);

  // The page preview and budget follow a deferred copy of the text, so typing stays responsive on a long draft.
  const shownText = useDeferredValue(text);
  const els = useMemo(() => parseFountain(shownText), [shownText]);
  const slugs = useMemo(() => els.filter((e) => e.t === "slug"), [els]);
  const budget = BUDGET[story.form] ?? 25;
  const pages = useMemo(() => actOnePages(els, project.scenes, slugs), [els, project.scenes, slugs]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const now = latest.current;
    if (!fs || !config || now === saved.current || conflictRef.current !== null) return;
    setStatus("Saving…");
    try {
      const disk = (await readDraft(fs, config.layout, story)) ?? "";
      if (disk !== saved.current) {
        conflictRef.current = disk;
        setConflict(disk);
        setStatus("");
        // Kept at once, so leaving the Draft before choosing can't lose it.
        await saveVersion(fs, story, now, "Skaldleaf edits, when the draft changed in another app");
        return;
      }
      await saveDraft(fs, config.layout, story, now);
      saved.current = now;
      setError("");
      setStatus("Saved");
      if (!ended.current && draftEnded(now)) {
        ended.current = true;
        await record([{ size: "medium", story: story.title, key: story.key, text: "Draft finished", toast: `FADE OUT. A whole draft of ${story.title}.` }]).catch(() => {});
      }
    } catch (e) {
      setStatus("");
      setError(`Skaldleaf couldn't save the draft. Your text is still here. ${detail(e)}`);
      throw e;
    }
  }, [fs, config, story]);

  // A writing session: counted from when the Draft opened, logged once when the writer leaves, switches vault or quits.
  const count = (t: string) => ({ words: wordCount(t), pages: t.trim() ? pageCount(t) : 0 });
  const session = useRef(count(project.draft ?? ""));
  const ended = useRef(draftEnded(project.draft ?? ""));
  const logSession = useCallback(async () => {
    const end = count(saved.current);
    const win = sessionWin(session.current, end);
    if (!win) return;
    session.current = end;
    await record([{ ...win, story: story.title, key: story.key }]).catch(() => {});
  }, [record, story]);
  const logSessionRef = useRef(logSession);
  logSessionRef.current = logSession;

  useEffect(
    () =>
      registerFlush(async () => {
        await flush().catch(() => {});
        await logSessionRef.current();
      }),
    [flush],
  );

  // A reload (the window regained focus) brings the file's text; take it when nothing here is unsaved.
  useEffect(() => {
    const disk = project.draft ?? "";
    if (disk === saved.current || latest.current !== saved.current || conflictRef.current !== null) return;
    saved.current = disk;
    latest.current = disk;
    setText(disk);
  }, [project.draft]);

  const resolve = async (keep: "mine" | "theirs") => {
    const theirs = conflictRef.current;
    if (!fs || !config || theirs === null) return;
    try {
      const mine = latest.current;
      if (keep === "mine") {
        await saveVersion(fs, story, theirs, "From another app, before keeping the Skaldleaf draft");
        await saveDraft(fs, config.layout, story, mine);
        saved.current = mine;
      } else {
        saved.current = theirs;
        latest.current = theirs;
        setText(theirs);
      }
      conflictRef.current = null;
      setConflict(null);
      setError("");
      setStatus("Saved");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't settle the two versions. Both are still here. ${detail(e)}`);
    }
  };

  useEffect(
    () => () => {
      const pending = latest.current !== saved.current ? flush().catch(() => {}) : Promise.resolve();
      void pending.then(() => logSessionRef.current());
    },
    [flush],
  );

  const follow = useCallback(() => {
    const ta = box.current;
    if (!ta) return;
    const line = ta.value.slice(0, ta.selectionStart).split("\n").length - 1;
    let k = 0;
    slugs.forEach((s, i) => {
      if (s.line <= line) k = i;
    });
    setScene((prev) => (prev === k ? prev : k));
  }, [slugs]);

  useEffect(() => {
    const ta = box.current;
    if (!ta) return;
    const events = ["select", "keyup", "click", "focus"];
    events.forEach((ev) => ta.addEventListener(ev, follow));
    return () => events.forEach((ev) => ta.removeEventListener(ev, follow));
  }, [follow]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const on = preview.current?.querySelector<HTMLElement>(".scene.on");
    on?.scrollIntoView?.({ block: "nearest", behavior: motionOK() ? "smooth" : "auto" });
    animate(card.current, [{ opacity: 0.2, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: EASE_OUT });
  }, [scene]);

  const change = (value: string) => {
    setText(value);
    latest.current = value;
    setStatus("");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush().catch(() => {}), 800);
  };

  const keep = async () => {
    if (!fs) return;
    try {
      await flush();
      const info = await saveVersion(fs, story, latest.current, note);
      setAsking(false);
      setNote("");
      setStamped(info.n);
      await reload();
      await record([{ size: "medium", story: story.title, key: story.key, text: `Version saved: v${info.n}`, toast: `Saved v${info.n}.` }]);
    } catch (e) {
      setError(`Skaldleaf couldn't save a version. ${detail(e)}`);
    }
  };

  const current = cardFor(project.scenes, slugs, scene);
  const v = (x: string) => (x ? <span className="v">{x}</span> : <span className="v blank">Not written yet</span>);

  return (
    <div className="panel">
      <div className="draft">
        <div className="editor">
          <div className="dtools">
            <div className="budget" title="Act one page budget">
              <span>Act 1</span>
              <span className="track">
                <span className="fill" style={{ transform: `scaleX(${Math.min(pages / budget, 1)})` }} />
              </span>
              <span>{`${pages.toFixed(1)} of ${budget} pp`}</span>
            </div>
            <div className="versions">
              {project.versions.map((x) => (
                <span key={x.n} className={x.n === stamped ? "vchip stamp" : "vchip"} title={x.note}>
                  v{x.n}
                </span>
              ))}
            </div>
            <button type="button" className="btn" aria-expanded={asking} onClick={() => setAsking(!asking)}>
              Save a version
            </button>
          </div>
          {asking && (
            <form
              className="vask"
              onSubmit={(e) => {
                e.preventDefault();
                void keep();
              }}
            >
              <label className="lbl" htmlFor="version-note">
                What changed and why
              </label>
              <input id="version-note" className="field" autoFocus value={note} placeholder="For example: cut the ferry scene; the audit comes sooner." onChange={(e) => setNote(e.target.value)} />
              <div className="edit-actions">
                <button type="button" className="btn" onClick={() => setAsking(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn primary">
                  Save version
                </button>
              </div>
            </form>
          )}
          <label className="sr" htmlFor="fountain">
            Screenplay in Fountain format
          </label>
          <textarea
            id="fountain"
            ref={box}
            spellCheck={false}
            value={text}
            placeholder={"INT. HARBOR OFFICE - NIGHT\n\nRain on the windows. A ledger lies open.\n\nWREN\nThat ship isn't due until morning."}
            onChange={(e) => {
              change(e.target.value);
              follow();
            }}
            onBlur={() => void flush().catch(() => {})}
          />
          <p className="dnote">
            Written in Fountain, the plain-text screenplay format. Final Draft, Highland, Fade In and WriterDuet open it.{" "}
            <span aria-live="polite">{status}</span>
          </p>
          {conflict !== null && (
            <div className="error conflict" role="alert">
              <p>This draft changed in another app since Skaldleaf last saved it. Nothing has been overwritten, and your edits are saved under Versions. Keeping yours saves the other app's text there too.</p>
              <div className="edit-actions">
                <button type="button" className="btn primary" onClick={() => void resolve("mine")}>
                  Keep my version
                </button>
                <button type="button" className="btn" onClick={() => void resolve("theirs")}>
                  Use the other app's version
                </button>
              </div>
            </div>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div>
          <div className="pagepreview" ref={preview}>
            <Sheet els={els} current={scene} />
          </div>
          <article className="scard" aria-label={`Scene card ${scene + 1}`} ref={card}>
            <header>{`SCENE ${scene + 1} · ${slugs[scene]?.s ?? "NEW SCENE"}`}</header>
            <div className="b">
              {current ? <h4 className="stitle">{current.title}</h4> : <p className="sub">No card for this scene yet. Add one under Scenes.</p>}
              <div className="frow">
                <span className="k">What happens</span>
                {v(current?.what ?? "")}
              </div>
              <div className="frow beneathrow">
                <span className="k">Beneath</span>
                {v(current?.beneath ?? "")}
              </div>
              <div className="frow">
                <span className="k">Background detail</span>
                {v(current?.detail ?? "")}
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

function DraftGuide({ project }: { project: Project }) {
  const stage = GUIDES[project.story.format].stages[3];
  const tool = project.story.format === "book" ? "manuscript" : "branching script";
  return (
    <div className="panel dguide">
      <h2>Draft</h2>
      <p className="sub">{`A ${tool} editor is on Skaldleaf's roadmap. Until then, write in the tool you like and keep the file in this story's folder. Here's how this stage works.`}</p>
      {stage.tasks.map((t) => (
        <section key={t.id} className="dtask">
          <h3>{t.title}</h3>
          <p>{t.why}</p>
          <ul>
            {t.how.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
