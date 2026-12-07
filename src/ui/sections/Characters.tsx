import { useEffect, useRef, useState, type FormEvent } from "react";
import { Markdown } from "../Markdown";
import type { Row } from "../../storage/sections";
import { useMomentum } from "../../state/MomentumContext";
import { useVault } from "../../state/VaultContext";
import { clearOverride, detach as detachFromLibrary, overrideField, readLibrary, resolveInstance, type LibraryItem, type Resolved } from "../../storage/library";
import { renderCharacter, saveSection, type Character, type Project } from "../../storage/project";
import { ChainIcon } from "../Icons";
import { animate, drawStroke, EASE_OUT } from "../motion";
import { StrataLines } from "../Strata";
import { useToast } from "../Toast";
import { detail } from "./EditBlock";

type Layer = "page" | "beneath";
const STARTER_PAGE = ["Who", "In public", "Wants"];
const STARTER_BENEATH = ["Needs", "Wound", "Backstory"];
const libraryName = (ref: string) => ref.split("#").pop() || ref;
const lc = (s: string) => s.trim().toLowerCase();

/** The rows rise and the seams draw in when the surface peels back. */
function revealStrata(el: HTMLElement | null) {
  el?.querySelectorAll<SVGPathElement>("svg path").forEach((p, i) => drawStroke(p, { duration: 1200, delay: 120 + i * 60 }));
  el?.querySelectorAll(".frow").forEach((r, i) => animate(r, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: 280 + i * 80, easing: EASE_OUT, fill: "backwards" }));
}

export function Characters({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const { record } = useMomentum();
  const toast = useToast();
  const [current, setCurrent] = useState(0);
  const [layer, setLayer] = useState<Layer>("page");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [lib, setLib] = useState<LibraryItem[] | null>(null);
  const strata = useRef<HTMLDivElement>(null);
  const chars = project.characters;
  const c = chars[Math.min(current, chars.length - 1)];
  const needsLibrary = chars.some((x) => x.instanceOf);

  useEffect(() => {
    if (!fs || !config || !needsLibrary) return;
    let live = true;
    readLibrary(fs, config.layout)
      .then((items) => live && setLib(items))
      .catch((e) => live && setError(`Skaldleaf couldn't read the library. ${detail(e)}`));
    return () => {
      live = false;
    };
  }, [fs, config, needsLibrary, project]);

  const resolved = c && (!c.instanceOf || lib) ? resolveInstance(c, lib ?? []) : null;
  const linked = resolved?.state === "linked" || resolved?.state === "overridden";

  const write = async (next: Character) => {
    if (!fs || !config) return;
    try {
      await saveSection(fs, config.layout, project.story, "characters", next.index, renderCharacter(next));
      setError("");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't save ${next.title}. ${detail(e)}`);
      throw e;
    }
  };

  const pickLayer = (next: Layer) => {
    if (next === layer) return;
    setLayer(next);
    if (next === "beneath") requestAnimationFrame(() => revealStrata(strata.current));
  };

  const addCharacter = async (name: string, role: string) => {
    if (!fs || !config) return;
    const blank = (fields: string[]): Row[] => fields.map((field) => ({ field, value: "" }));
    try {
      await saveSection(fs, config.layout, project.story, "characters", null, renderCharacter({ title: name, role, text: "", page: blank(STARTER_PAGE), beneath: blank(STARTER_BENEATH), overrides: [], detached: false, meta: {} }));
      void record([{ size: "small", story: project.story.title, key: project.story.key, text: `New character: ${name}` }]);
      setCurrent(chars.length);
      setAdding(false);
      setError("");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't add ${name}. ${detail(e)}`);
    }
  };

  const viaLibrary = async (job: () => Promise<void>, what: string) => {
    try {
      await job();
      setError("");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't ${what}. ${detail(e)}`);
      throw e;
    }
  };

  const detach = async (reason: string) => {
    if (!fs || !config || !c) return;
    await viaLibrary(() => detachFromLibrary(fs, config.layout, project.story, c, lib ?? [], reason), `detach ${c.title}`);
    toast(`Detached. ${c.title} is now a one-off for this story.`, "chain");
  };

  /** Sets a value: a linked field the library has becomes an override; anything else is the story's own row. */
  const setValue = async (layer: Layer, i: number, field: string, value: string) => {
    if (!fs || !config || !c || !resolved) return;
    const original = resolved.original;
    if (linked && original && [...original.page, ...original.beneath].some((x) => lc(x.field) === lc(field)))
      return viaLibrary(() => overrideField(fs, config.layout, project.story, c, lib ?? [], field, value), `save ${field}`);
    const own = layer === "page" ? c.page : c.beneath;
    const at = linked ? own.findIndex((x) => lc(x.field) === lc(field)) : i;
    const rows = at >= 0 ? own.map((r, j) => (j === at ? { ...r, value } : r)) : [...own, { field, value }];
    return write({ ...c, ...(layer === "page" ? { page: rows } : { beneath: rows }) });
  };

  const addField = (layer: Layer, field: string) => {
    if (!c) return Promise.resolve();
    const own = layer === "page" ? c.page : c.beneath;
    return write({ ...c, ...(layer === "page" ? { page: [...own, { field, value: "" }] } : { beneath: [...own, { field, value: "" }] }) });
  };

  const toggleOverride = (field: string, on: boolean) => {
    if (!fs || !config || !c) return Promise.resolve();
    return viaLibrary(() => (on ? overrideField(fs, config.layout, project.story, c, lib ?? [], field) : clearOverride(fs, config.layout, project.story, c, lib ?? [], field)), on ? `override ${field}` : `clear the override on ${field}`);
  };

  return (
    <div className="panel">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="chars">
        <div>
          {chars.length > 0 && (
            <ul className="clist" aria-label="Characters">
              {chars.map((x, i) => (
                <li key={`${x.index}-${x.title}`}>
                  <button type="button" aria-current={x === c} onClick={() => setCurrent(i)}>
                    <b>{x.title}</b>
                    <span>
                      {x.role}
                      {x.instanceOf && (x.detached ? " · one-off" : " · linked")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {adding ? <AddCharacter onAdd={addCharacter} onCancel={() => setAdding(false)} /> : (
            <button type="button" className="btn add-char" onClick={() => setAdding(true)}>
              Add character
            </button>
          )}
        </div>
        {c ? (
          <div key={`${c.index}-${c.title}`}>
            <div className="cname">
              <h2>{c.title}</h2>
              {c.role && <span className="crole">{c.role}</span>}
            </div>
            {c.instanceOf && resolved && <LinkBar c={c} state={resolved.state} onDetach={detach} />}
            <div className={layer === "beneath" ? "seg beneath" : "seg"} role="group" aria-label="Layer">
              <span className="thumb" aria-hidden="true" />
              <button type="button" aria-pressed={layer === "page"} onClick={() => pickLayer("page")}>
                On the page
              </button>
              <button type="button" aria-pressed={layer === "beneath"} onClick={() => pickLayer("beneath")}>
                Beneath the surface
              </button>
            </div>
            <span className="layerhint">{layer === "page" ? "What the audience sees" : "Never stated on the page"}</span>
            <div className={layer === "beneath" ? "layers beneath" : "layers"}>
              <div className="strata" ref={strata} data-testid="strata" aria-hidden={layer !== "beneath"} inert={layer !== "beneath"}>
                <StrataLines />
                {resolved && <Rows rows={resolved.rows.beneath} resolved={resolved} linked={linked} layer="beneath" onValue={setValue} onAdd={addField} onOverride={toggleOverride} />}
              </div>
              <div className="surface" data-testid="surface" aria-hidden={layer !== "page"} inert={layer !== "page"}>
                {c.text.trim() && (
                  <div className="ctext">
                    <Markdown text={c.text} />
                  </div>
                )}
                {resolved && <Rows rows={resolved.rows.page} resolved={resolved} linked={linked} layer="page" onValue={setValue} onAdd={addField} onOverride={toggleOverride} />}
              </div>
            </div>
          </div>
        ) : (
          <div className="empty">
            <p>No characters yet. Add the people your story can't do without; each gets what's on the page and what lies beneath it.</p>
          </div>
        )}
      </div>
    </div>
  );
}

type RowsProps = {
  rows: Row[];
  resolved: Resolved;
  linked: boolean;
  layer: Layer;
  onValue: (layer: Layer, i: number, field: string, value: string) => Promise<void>;
  onAdd: (layer: Layer, field: string) => Promise<void>;
  onOverride: (field: string, on: boolean) => Promise<void>;
};

function Rows({ rows, resolved, linked, layer, onValue, onAdd, onOverride }: RowsProps) {
  const [newField, setNewField] = useState<string | null>(null);
  const fromLibrary = (field: string) => !!resolved.original && [...resolved.original.page, ...resolved.original.beneath].some((x) => lc(x.field) === lc(field));

  const addField = async (e: FormEvent) => {
    e.preventDefault();
    const field = (newField ?? "").trim().replace(/[*:]/g, "");
    if (!field) return;
    await onAdd(layer, field).catch(() => {});
    setNewField(null);
  };

  return (
    <div className="rows">
      {rows.map((r, i) => {
        const overridden = resolved.overridden.has(lc(r.field));
        const showLink = linked && fromLibrary(r.field);
        return (
          <div className="frow" key={`${i}-${r.field}`}>
            <span className="k">{r.field}</span>
            <span className="v-wrap">
              <Value field={r.field} value={r.value} onSave={(v) => onValue(layer, i, r.field, v)} />
              {showLink && (
                <span className="ovr">
                  {overridden ? (
                    <>
                      <span className="badge">Overridden here</span>
                      <button type="button" className="linkish" aria-label={`Clear override on ${r.field}`} onClick={() => void onOverride(r.field, false).catch(() => {})}>
                        Clear override
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="badge lib">From library</span>
                      <button type="button" className="linkish" aria-label={`Override ${r.field} for this story`} onClick={() => void onOverride(r.field, true).catch(() => {})}>
                        Override for this story
                      </button>
                    </>
                  )}
                </span>
              )}
            </span>
          </div>
        );
      })}
      {newField === null ? (
        <button type="button" className="linkish add-field" onClick={() => setNewField("")}>
          Add a field
        </button>
      ) : (
        <form className="add-field-form" onSubmit={(e) => void addField(e)}>
          <label className="sr" htmlFor={`new-field-${layer}`}>
            New field name
          </label>
          <input id={`new-field-${layer}`} className="v-edit" autoFocus placeholder="Field name, e.g. Secret" value={newField} onChange={(e) => setNewField(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setNewField(null)} />
          <button type="submit" className="btn">
            Add field
          </button>
        </form>
      )}
    </div>
  );
}

/** A value you click to edit; Enter or leaving the box saves, Escape cancels. */
function Value({ field, value, onSave }: { field: string; value: string; onSave: (v: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const done = useRef(false);
  useEffect(() => setText(value), [value]);

  const commit = async () => {
    if (done.current) return;
    done.current = true;
    const next = text.trim();
    if (next !== value) {
      try {
        await onSave(next);
      } catch {
        done.current = false;
        return;
      }
    }
    setEditing(false);
  };

  if (editing)
    return (
      <input
        className="v-edit"
        aria-label={field}
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") void commit();
          if (e.key === "Escape") {
            done.current = true;
            setText(value);
            setEditing(false);
          }
        }}
      />
    );
  return (
    <button
      type="button"
      className={value ? "v v-btn" : "v v-btn blank"}
      aria-label={`${field}: ${value || "not written yet"}`}
      onClick={() => {
        done.current = false;
        setEditing(true);
      }}
    >
      {value || "Not written yet"}
    </button>
  );
}

function LinkBar({ c, state, onDetach }: { c: Character; state: Resolved["state"]; onDetach: (reason: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const name = libraryName(c.instanceOf ?? "");

  useEffect(() => {
    if (open) setTimeout(() => box.current?.focus(), 300);
  }, [open]);

  const confirm = async () => {
    setBusy(true);
    try {
      await onDetach(why.trim());
      setOpen(false);
    } catch (e) {
      setError(`Skaldleaf couldn't detach ${c.title}. ${detail(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={c.detached ? "linkbar detached" : state === "missing" ? "linkbar missing" : "linkbar"}>
        <ChainIcon />
        {state === "missing" && !c.detached ? (
          <span>
            Linked to <b>{name}</b>, which isn't in the library anymore. This character keeps their own details.
          </span>
        ) : c.detached ? (
          <span>
            <b>One-off for this story.</b> Detached from <em>{name}</em>; library changes no longer reach this character.
            {c.detachNote && <span className="why"> Why: {c.detachNote}</span>}
          </span>
        ) : (
          <span>
            Linked to library character <b>{name}</b>
            {c.overrides.length > 0 && ` · ${c.overrides.length} ${c.overrides.length === 1 ? "detail" : "details"} overridden`}
          </span>
        )}
        <span className="sp" />
        {!c.detached && (
          <button type="button" className="detach-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            Detach for this story…
          </button>
        )}
      </div>
      {!c.detached && (
        <div className={open ? "drawer open" : "drawer"}>
          <div inert={!open}>
            <div className="in">
              <p>
                <b>Detach {c.title} from the library?</b> They keep everything they have now, but future changes to <em>{name}</em> won't reach them. Say why, so you'll remember later. The reason is pinned to Project notes.
              </p>
              <label className="sr" htmlFor="detach-why">
                Reason for detaching
              </label>
              <textarea id="detach-why" ref={box} value={why} placeholder="For example: in this story their backstory diverges." onChange={(e) => setWhy(e.target.value)} />
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <div className="row">
                <button type="button" className="btn" onClick={() => setOpen(false)}>
                  Keep linked
                </button>
                <button type="button" className="btn primary" disabled={!why.trim() || busy} onClick={() => void confirm()}>
                  Detach for this story
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function AddCharacter({ onAdd, onCancel }: { onAdd: (name: string, role: string) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) void onAdd(name.trim().replace(/\r?\n/g, " "), role.trim());
  };
  return (
    <form className="add-char-form" onSubmit={submit}>
      <label className="lbl" htmlFor="char-name">
        Name
      </label>
      <input id="char-name" className="field" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      <label className="lbl" htmlFor="char-role">
        Role
      </label>
      <input id="char-role" className="field" placeholder="Protagonist, mentor, rival…" value={role} onChange={(e) => setRole(e.target.value)} />
      <div className="edit-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={!name.trim()}>
          Add character
        </button>
      </div>
    </form>
  );
}
