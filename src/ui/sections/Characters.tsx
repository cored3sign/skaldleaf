import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Row } from "../../storage/sections";
import { useVault } from "../../state/VaultContext";
import { addNote, renderCharacter, saveSection, type Character, type Project } from "../../storage/project";
import { ChainIcon } from "../Icons";
import { animate, drawStroke, EASE_OUT } from "../motion";
import { StrataLines } from "../Strata";
import { useToast } from "../Toast";
import { detail } from "./EditBlock";

type Layer = "page" | "beneath";
const STARTER_PAGE = ["Who", "In public", "Wants"];
const STARTER_BENEATH = ["Needs", "Wound", "Backstory"];
const libraryName = (ref: string) => ref.split("#").pop() || ref;

/** The rows rise and the seams draw in when the surface peels back. */
function revealStrata(el: HTMLElement | null) {
  el?.querySelectorAll<SVGPathElement>("svg path").forEach((p, i) => drawStroke(p, { duration: 1200, delay: 120 + i * 60 }));
  el?.querySelectorAll(".frow").forEach((r, i) => animate(r, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: 280 + i * 80, easing: EASE_OUT, fill: "backwards" }));
}

export function Characters({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const toast = useToast();
  const [current, setCurrent] = useState(0);
  const [layer, setLayer] = useState<Layer>("page");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const strata = useRef<HTMLDivElement>(null);
  const chars = project.characters;
  const c = chars[Math.min(current, chars.length - 1)];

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
      setCurrent(chars.length);
      setAdding(false);
      setError("");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't add ${name}. ${detail(e)}`);
    }
  };

  const detach = async (reason: string) => {
    if (!fs || !config || !c) return;
    await write({ ...c, detached: true, detachNote: reason });
    await addNote(fs, config.layout, project.story, { where: `Detached: ${c.title}`, text: reason });
    await reload();
    toast(`Detached. ${c.title} is now a one-off for this story.`, "chain");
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
            {c.instanceOf && <LinkBar c={c} onDetach={detach} />}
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
                <Rows c={c} layer="beneath" write={write} />
              </div>
              <div className="surface" data-testid="surface" aria-hidden={layer !== "page"} inert={layer !== "page"}>
                {c.text.trim() && <p className="ctext">{c.text}</p>}
                <Rows c={c} layer="page" write={write} />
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

function Rows({ c, layer, write }: { c: Character; layer: Layer; write: (next: Character) => Promise<void> }) {
  const rows = layer === "page" ? c.page : c.beneath;
  const linked = !!c.instanceOf && !c.detached && layer === "page";
  const [newField, setNewField] = useState<string | null>(null);

  const setRows = (next: Row[], extra: Partial<Character> = {}) => write({ ...c, ...(layer === "page" ? { page: next } : { beneath: next }), ...extra });
  const setValue = (i: number, value: string) => setRows(rows.map((r, j) => (j === i ? { ...r, value } : r)));
  const toggleOverride = (field: string, on: boolean) => write({ ...c, overrides: on ? [...c.overrides, field] : c.overrides.filter((f) => f.toLowerCase() !== field.toLowerCase()) });

  const addField = async (e: FormEvent) => {
    e.preventDefault();
    const field = (newField ?? "").trim().replace(/[*:]/g, "");
    if (!field) return;
    await setRows([...rows, { field, value: "" }]).catch(() => {});
    setNewField(null);
  };

  return (
    <div className="rows">
      {rows.map((r, i) => {
        const overridden = c.overrides.some((f) => f.toLowerCase() === r.field.toLowerCase());
        return (
          <div className="frow" key={`${i}-${r.field}`}>
            <span className="k">{r.field}</span>
            <span className="v-wrap">
              <Value field={r.field} value={r.value} onSave={(v) => setValue(i, v)} />
              {linked && (
                <span className="ovr">
                  {overridden ? (
                    <>
                      <span className="badge">Overridden here</span>
                      <button type="button" className="linkish" aria-label={`Clear override on ${r.field}`} onClick={() => void toggleOverride(r.field, false).catch(() => {})}>
                        Clear override
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="badge lib">From library</span>
                      <button type="button" className="linkish" aria-label={`Override ${r.field} for this story`} onClick={() => void toggleOverride(r.field, true).catch(() => {})}>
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

function LinkBar({ c, onDetach }: { c: Character; onDetach: (reason: string) => Promise<void> }) {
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
      <div className={c.detached ? "linkbar detached" : "linkbar"}>
        <ChainIcon />
        {c.detached ? (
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
