import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pageCount, parseFountain, type FountainEl } from "../../domain/fountain";
import { GUIDES } from "../../domain/guides";
import { useVault } from "../../state/VaultContext";
import { saveDraft, saveVersion, type Project, type SceneCard } from "../../storage/project";
import { animate, EASE_OUT, motionOK } from "../motion";
import { useToast } from "../Toast";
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
function actOnePages(src: string, scenes: SceneCard[], slugs: FountainEl[]): number {
  const later = slugs.findIndex((_, k) => {
    const act = cardFor(scenes, slugs, k)?.act?.trim().toLowerCase();
    return !!act && !["1", "i", "one", "act 1", "act one"].includes(act);
  });
  if (later < 0) return pageCount(src);
  const offset = src.replace(/\r\n?/g, "\n").split("\n").slice(0, slugs[later].line).join("\n").length;
  return pageCount(src.slice(0, offset));
}

export function Draft({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  if (project.story.format !== "film") return <DraftGuide project={project} />;
  return <FountainDraft project={project} reload={reload} />;
}

function FountainDraft({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const toast = useToast();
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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);

  const els = useMemo(() => parseFountain(text), [text]);
  const slugs = useMemo(() => els.filter((e) => e.t === "slug"), [els]);
  const budget = BUDGET[story.form] ?? 25;
  const pages = actOnePages(text, project.scenes, slugs);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const now = latest.current;
    if (!fs || !config || now === saved.current) return;
    setStatus("Saving…");
    try {
      await saveDraft(fs, config.layout, story, now);
      saved.current = now;
      setError("");
      setStatus("Saved");
    } catch (e) {
      setStatus("");
      setError(`Skaldleaf couldn't save the draft. Your text is still here. ${detail(e)}`);
      throw e;
    }
  }, [fs, config, story]);

  useEffect(
    () => () => {
      if (latest.current !== saved.current) void flush().catch(() => {});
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
      toast(`Saved v${info.n}.`, "check");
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
