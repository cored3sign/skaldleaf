import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useVault } from "../state/VaultContext";
import { createUniverse, ENTRY_KINDS, KIND_LABELS, linkStory, loadUniverses, saveEntry, type EntryKind, type Universe as UniverseData, type UniverseEntry } from "../storage/universes";
import { FORMAT_TINTS } from "./formats";
import { Markdown } from "./Markdown";
import { drawStroke, useMotionOK } from "./motion";
import { detail } from "./sections/EditBlock";
import { useToast } from "./Toast";
import { layoutMap, MAP_H, MAP_W, type Marker } from "./universeMap";

const MARK_COLOR: Record<EntryKind, string> = { character: "#9c7424", place: "#2e6a86", event: "#4f7d40", lore: "#8a4a6a" };

function Shape({ kind }: { kind: EntryKind }) {
  const c = MARK_COLOR[kind];
  switch (kind) {
    case "character":
      return <circle r="9" fill={c} stroke="#fff" strokeWidth="2" />;
    case "place":
      return <rect x="-8" y="-8" width="16" height="16" fill={c} stroke="#fff" strokeWidth="2" />;
    case "event":
      return <path d="M0 -10 L10 8 L-10 8Z" fill={c} stroke="#fff" strokeWidth="2" />;
    case "lore":
      return <path d="M0 -10 L3 -3 L10 -3 L4.5 2 L6.5 9.5 L0 5 L-6.5 9.5 L-4.5 2 L-10 -3 L-3 -3Z" fill={c} stroke="#fff" strokeWidth="1.5" />;
  }
}

export function Universe() {
  const { fs, config } = useVault();
  const [list, setList] = useState<UniverseData[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!fs || !config) return;
    try {
      setList(await loadUniverses(fs, config.layout));
      setError("");
    } catch (e) {
      setError(`Skaldleaf couldn't read the universes. ${detail(e)}`);
    }
  }, [fs, config]);

  useEffect(() => {
    void load();
  }, [load]);

  const u = list?.find((x) => x.title === current) ?? list?.[0] ?? null;

  return (
    <div className="wrap">
      <div className="ghead">
        <h1>Universes</h1>
        <p>Shared characters, places, events, and lore, and the stories they travel between.</p>
        <div className="ghead-actions">
          <button type="button" className="btn" aria-expanded={creating} onClick={() => setCreating(!creating)}>
            Create a universe
          </button>
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {creating && (
        <CreateForm
          onDone={async (title) => {
            setCreating(false);
            await load();
            setCurrent(title);
          }}
          onCancel={() => setCreating(false)}
        />
      )}
      {list === null ? (
        !error && <p className="sub">Reading the universes…</p>
      ) : !u ? (
        !creating && (
          <div className="empty">
            <p>No universes yet. A universe holds the canon two or more stories share: a character who crosses over, a place they both visit, a rule they both obey.</p>
          </div>
        )
      ) : (
        <>
          {list.length > 1 && (
            <div className="unipick" role="group" aria-label="Universe">
              {list.map((x) => (
                <button key={x.path} type="button" className="chip" aria-pressed={x === u} onClick={() => setCurrent(x.title)}>
                  {x.title}
                </button>
              ))}
            </div>
          )}
          <UniverseMap key={u.path} u={u} reload={load} />
        </>
      )}
    </div>
  );
}

function UniverseMap({ u, reload }: { u: UniverseData; reload: () => Promise<void> }) {
  const { stories } = useVault();
  const moving = useMotionOK();
  const uid = useId().replace(/:/g, "");
  const map = useMemo(() => layoutMap(u, stories), [u, stories]);
  const [selected, setSelected] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const roadsRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!moving) return;
    roadsRef.current?.querySelectorAll<SVGPathElement>(".road").forEach((r, i) => drawStroke(r, { duration: 1100, delay: 200 + i * 140 }));
    // Draw once when the universe opens, not on every hover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [u.path]);

  const focus = hover ?? selected;
  const entry = selected !== null ? u.entries[selected] : null;
  const pick = (m: Marker) => setSelected(m.index === selected ? null : m.index);
  const key = (e: KeyboardEvent, m: Marker) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(m);
    }
  };

  return (
    <>
      {u.about && <Markdown text={u.about} className="md uabout" />}
      <div className="uni">
        <div className={focus !== null ? "mapbox focus" : "mapbox"}>
          <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
            <g role="img" aria-label={`Map of ${u.title}`}>
              <rect className="sea" width={MAP_W} height={MAP_H} />
              <g>
                {Array.from({ length: 12 }, (_, i) => (
                  <path key={i} className="wave" d={`M -20 ${30 + i * 48} ${"q 30 -8 60 0 t 60 0 ".repeat(9)}`}>
                    {moving && <animateTransform attributeName="transform" type="translate" values="0 0; -60 0" dur={`${9 + (i % 3) * 2}s`} repeatCount="indefinite" />}
                  </path>
                ))}
              </g>
              {map.territories.map((t) => (
                <g key={t.story} className="terr">
                  <path className="land" d={t.d} fill={t.format ? FORMAT_TINTS[t.format].tint : "var(--paper)"} />
                  <text x={t.tx} y={t.ty} fontSize={t.size}>
                    {t.label}
                  </text>
                  {t.format && (
                    <text className="fmtlbl" x={t.tx} y={t.ty + t.size}>
                      {stories.find((s) => s.title.toLowerCase() === t.story.toLowerCase())?.form ?? ""}
                    </text>
                  )}
                </g>
              ))}
              <g ref={roadsRef}>
                {map.roads.map((r) => (
                  <path key={r.id} id={`${uid}-${r.id}`} className={focus === r.marker ? "road hot" : "road"} d={r.d} />
                ))}
              </g>
              {moving && (
                <g>
                  {map.roads.map((r, k) => (
                    <circle key={r.id} className="traveler" r="3.5">
                      <animateMotion dur={`${6 + (k % 4) * 1.7}s`} begin={`${1.6 + (k % 5) * 0.8}s`} repeatCount="indefinite" keyPoints="0;1;0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1">
                        <mpath href={`#${uid}-${r.id}`} />
                      </animateMotion>
                    </circle>
                  ))}
                </g>
              )}
            </g>
            {map.markers.map((m) => (
              <g
                key={`${m.index}-${m.title}`}
                className={["mk", m.index === selected ? "sel" : "", focus === m.index ? "hot" : ""].filter(Boolean).join(" ")}
                transform={`translate(${m.x.toFixed(1)} ${m.y.toFixed(1)})`}
                role="button"
                tabIndex={0}
                aria-label={m.title}
                aria-pressed={m.index === selected}
                onClick={() => pick(m)}
                onKeyDown={(e) => key(e, m)}
                onMouseEnter={() => setHover(m.index)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(m.index)}
                onBlur={() => setHover(null)}
              >
                <circle className="halo" r="22" />
                <Shape kind={m.kind} />
                <text x="14" y="5">
                  {m.title}
                </text>
              </g>
            ))}
          </svg>
          <div className="legend">
            {ENTRY_KINDS.map((k) => (
              <span key={k}>
                <svg viewBox="-12 -12 24 24" aria-hidden="true">
                  <Shape kind={k} />
                </svg>
                {KIND_LABELS[k]}
              </span>
            ))}
            <span>Territories are tinted by format</span>
          </div>
        </div>
        <aside className="uside" aria-label="Canon entry">
          <div className="panel">
            {entry ? <EntryPanel entry={entry} /> : <p className="sub">{u.entries.length ? "Choose a marker to see where it appears and what's canon." : "No canon yet. Add the first character, place, event or rule these stories share."}</p>}
            <EntryTools u={u} entry={entry} reload={reload} onSaved={(i) => setSelected(i)} />
          </div>
        </aside>
      </div>
    </>
  );
}

function EntryPanel({ entry }: { entry: UniverseEntry }) {
  const where = Object.entries(entry.appears);
  return (
    <>
      <h2>{entry.title}</h2>
      <p className="sub">{`${KIND_LABELS[entry.kind]} · appears in ${where.length} ${where.length === 1 ? "story" : "stories"}`}</p>
      {where.length > 0 && (
        <ul className="appears">
          {where.map(([story, how]) => (
            <li key={story}>
              <em>{story}</em>
              <span>{how}</span>
            </li>
          ))}
        </ul>
      )}
      {entry.lore.trim() && (
        <div className="lore">
          <b>Canon</b>
          <Markdown text={entry.lore} className="md lore-md" />
        </div>
      )}
    </>
  );
}

function EntryTools({ u, entry, reload, onSaved }: { u: UniverseData; entry: UniverseEntry | null; reload: () => Promise<void>; onSaved: (index: number) => void }) {
  const { fs, stories } = useVault();
  const toast = useToast();
  const [mode, setMode] = useState<"add" | "edit" | null>(null);
  // The entry being edited, fixed when editing starts: picking another marker closes the form instead of retargeting it.
  const [editing, setEditing] = useState<UniverseEntry | null>(null);
  const [linking, setLinking] = useState("");
  const shown = entry?.index ?? null;
  useEffect(() => {
    if (mode === "edit" && editing && editing.index !== shown) setMode(null);
  }, [mode, editing, shown]);
  const [error, setError] = useState("");
  const unlinked = stories.filter((s) => !u.stories.some((t) => t.toLowerCase() === s.title.toLowerCase()));

  const save = async (e: Omit<UniverseEntry, "index">) => {
    if (!fs) return;
    try {
      const index = mode === "edit" && editing ? editing.index : null;
      await saveEntry(fs, u, index, e);
      setMode(null);
      setError("");
      await reload();
      onSaved(index ?? u.entries.length);
    } catch (err) {
      setError(`Skaldleaf couldn't save the entry. ${detail(err)}`);
    }
  };

  const link = async () => {
    const story = stories.find((s) => s.key === linking);
    if (!fs || !story) return;
    try {
      await linkStory(fs, u, story.title);
      setLinking("");
      await reload();
      toast(`${story.title} joined ${u.title}.`, "chain");
    } catch (err) {
      setError(`Skaldleaf couldn't link ${story.title}. ${detail(err)}`);
    }
  };

  return (
    <div className="utools">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {mode ? (
        <EntryForm key={mode === "edit" && editing ? `edit-${editing.index}` : "add"} u={u} initial={mode === "edit" ? editing : null} onSave={save} onCancel={() => setMode(null)} />
      ) : (
        <div className="edit-actions">
          {entry && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEditing(entry);
                setMode("edit");
              }}
            >
              Edit entry
            </button>
          )}
          <button type="button" className="btn" onClick={() => setMode("add")}>
            Add an entry
          </button>
        </div>
      )}
      {unlinked.length > 0 && !mode && (
        <div className="pullrow">
          <label className="sr" htmlFor="link-story">
            Link a story
          </label>
          <select id="link-story" value={linking} onChange={(e) => setLinking(e.target.value)}>
            <option value="">Link a story…</option>
            {unlinked.map((s) => (
              <option key={s.key} value={s.key}>
                {s.title}
              </option>
            ))}
          </select>
          <button type="button" className="btn" disabled={!linking} onClick={() => void link()}>
            Link
          </button>
        </div>
      )}
    </div>
  );
}

function EntryForm({ u, initial, onSave, onCancel }: { u: UniverseData; initial: UniverseEntry | null; onSave: (e: Omit<UniverseEntry, "index">) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [kind, setKind] = useState<EntryKind>(initial?.kind ?? "character");
  const [lore, setLore] = useState(initial?.lore ?? "");
  const [appears, setAppears] = useState<Record<string, string>>(initial?.appears ?? {});
  const names = [...u.stories, ...Object.keys(appears).filter((s) => !u.stories.includes(s))];
  return (
    <form
      className="entryform"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return;
        // Carry what the form doesn't show (a kind Skaldleaf doesn't know, hand-written rows).
        const { index: _index, ...kept } = initial ?? ({} as Partial<UniverseEntry>);
        void onSave({ ...kept, title, kind, lore, appears });
      }}
    >
      <label className="lbl" htmlFor={`${id}-n`}>
        Name
      </label>
      <input id={`${id}-n`} className="field" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="lbl" htmlFor={`${id}-k`}>
        Kind
      </label>
      <select id={`${id}-k`} className="field" value={kind} onChange={(e) => setKind(e.target.value as EntryKind)}>
        {ENTRY_KINDS.map((k) => (
          <option key={k} value={k}>
            {KIND_LABELS[k]}
          </option>
        ))}
      </select>
      <label className="lbl" htmlFor={`${id}-l`}>
        Canon
      </label>
      <textarea id={`${id}-l`} className="mdedit short" rows={4} value={lore} placeholder="What's true about it in every story" onChange={(e) => setLore(e.target.value)} />
      <fieldset className="appears-pick">
        <legend className="lbl">Appears in</legend>
        {names.map((s) => {
          const on = s in appears;
          return (
            <div key={s} className="apick">
              <label>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => {
                    const next = { ...appears };
                    if (on) delete next[s];
                    else next[s] = "Linked";
                    setAppears(next);
                  }}
                />{" "}
                {s}
              </label>
              {on && <input className="field" aria-label={`How it appears in ${s}`} value={appears[s]} onChange={(e) => setAppears({ ...appears, [s]: e.target.value })} />}
            </div>
          );
        })}
      </fieldset>
      <div className="edit-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={!title.trim()}>
          Save entry
        </button>
      </div>
    </form>
  );
}

function CreateForm({ onDone, onCancel }: { onDone: (title: string) => Promise<void>; onCancel: () => void }) {
  const { fs, config, stories } = useVault();
  const [title, setTitle] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState("");
  const create = async () => {
    if (!fs || !config || !title.trim()) return;
    try {
      const u = await createUniverse(fs, config.layout, title, picked);
      await onDone(u.title);
    } catch (e) {
      setError(`Skaldleaf couldn't create ${title.trim()}. ${detail(e)}`);
    }
  };
  return (
    <form
      className="panel createuni"
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <label className="lbl" htmlFor="uni-name">
        Universe name
      </label>
      <input id="uni-name" className="field" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      <fieldset className="appears-pick">
        <legend className="lbl">Stories in it</legend>
        {stories.map((s) => (
          <label key={s.key} className="apick">
            <input type="checkbox" checked={picked.includes(s.title)} onChange={() => setPicked(picked.includes(s.title) ? picked.filter((p) => p !== s.title) : [...picked, s.title])} /> {s.title}
          </label>
        ))}
      </fieldset>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="edit-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={!title.trim()}>
          Create
        </button>
      </div>
    </form>
  );
}
