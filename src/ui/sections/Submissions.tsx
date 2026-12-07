import { useId, useState } from "react";
import { useVault } from "../../state/VaultContext";
import { saveSubmissions, today, type Project, type Submission } from "../../storage/project";
import { detail } from "./EditBlock";

const STATUSES = ["Planning", "Submitted", "Under review", "Accepted", "Declined", "Withdrawn"];
const FINAL = new Set(["accepted", "declined", "withdrawn"]);
const TYPES = ["Contest", "Fellowship", "Lab", "Grant", "Manager", "Agent", "Producer", "Publisher", "Festival", "Hosting site"];
const BLANK: Submission = { where: "", type: "", status: "Planning", sent: "", deadline: "", response: "", followUp: "" };

const dayNumber = (iso: string) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso.trim());
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 : null;
};

/** Days from today to a YYYY-MM-DD date; null when there's no readable date. */
export function daysLeft(deadline: string, now = today()): number | null {
  const d = dayNumber(deadline);
  const t = dayNumber(now);
  return d === null || t === null ? null : d - t;
}

const countdown = (n: number) => (n > 1 ? `${n} days left` : n === 1 ? "1 day left" : n === 0 ? "Due today" : `Closed ${-n} ${n === -1 ? "day" : "days"} ago`);

export function Submissions({ project, reload }: { project: Project; reload: () => Promise<void> }) {
  const { fs, config } = useVault();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [error, setError] = useState("");
  const rows = project.submissions;
  const order = rows
    .map((r, i) => ({ r, i, d: daysLeft(r.deadline) }))
    .sort((a, b) => (a.d === null ? 1 : 0) - (b.d === null ? 1 : 0) || (a.d ?? 0) - (b.d ?? 0) || a.i - b.i);

  const save = async (index: number | null, next: Submission) => {
    if (!fs || !config) return;
    try {
      await saveSubmissions(fs, config.layout, project.story, index === null ? [...rows, next] : rows.map((r, i) => (i === index ? next : r)));
      setEditing(null);
      setError("");
      await reload();
    } catch (e) {
      setError(`Skaldleaf couldn't save the submission. ${detail(e)}`);
    }
  };

  return (
    <div className="panel">
      <h2>Submissions</h2>
      <p className="sub">Where the work has gone, what came back, and what's due next. Rows sort by deadline; anything due in the next two weeks is marked.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {rows.length > 0 ? (
        <table className="subtable">
          <thead>
            <tr>
              <th scope="col">Where</th>
              <th scope="col">Type</th>
              <th scope="col">Status</th>
              <th scope="col">Sent</th>
              <th scope="col">Deadline</th>
              <th scope="col">Response</th>
              <th scope="col">Follow-up</th>
              <th scope="col">
                <span className="sr">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {order.map(({ r, i, d }) => {
              const soon = d !== null && d >= 0 && d <= 14 && !FINAL.has(r.status.trim().toLowerCase());
              return (
                <tr key={i} className={soon ? "soon" : undefined}>
                  <td>{r.where}</td>
                  <td>{r.type}</td>
                  <td>{r.status}</td>
                  <td>{r.sent}</td>
                  <td>
                    {r.deadline}
                    {d !== null && <span className="left">{countdown(d)}</span>}
                  </td>
                  <td>{r.response}</td>
                  <td>{r.followUp}</td>
                  <td>
                    <button type="button" className="linkish" aria-label={`Edit ${r.where || "submission"}`} onClick={() => setEditing(i)}>
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className="empty">
          <p>Nothing sent yet. When you enter a contest, apply to a lab or query someone, add it here so follow-ups don't slip.</p>
        </div>
      )}
      {editing === null ? (
        <button type="button" className="btn add-sub" onClick={() => setEditing("new")}>
          Add a submission
        </button>
      ) : (
        <SubForm key={String(editing)} initial={editing === "new" ? BLANK : rows[editing]} onSave={(next) => save(editing === "new" ? null : editing, next)} onCancel={() => setEditing(null)} />
      )}
    </div>
  );
}

function SubForm({ initial, onSave, onCancel }: { initial: Submission; onSave: (s: Submission) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const [s, setS] = useState(initial);
  const input = (key: Exclude<keyof Submission, "extra">, label: string, type = "text", list?: string) => (
    <div className="ffield">
      <label className="lbl" htmlFor={`${id}-${key}`}>
        {label}
      </label>
      <input id={`${id}-${key}`} className="field" type={type} list={list} value={s[key]} onChange={(e) => setS({ ...s, [key]: e.target.value })} />
    </div>
  );
  return (
    <form
      className="subform"
      onSubmit={(e) => {
        e.preventDefault();
        if (s.where.trim()) void onSave(s);
      }}
    >
      <div className="subgrid">
        {input("where", "Where")}
        {input("type", "Type", "text", `${id}-types`)}
        <datalist id={`${id}-types`}>
          {TYPES.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <div className="ffield">
          <label className="lbl" htmlFor={`${id}-status`}>
            Status
          </label>
          <select id={`${id}-status`} className="field" value={s.status} onChange={(e) => setS({ ...s, status: e.target.value })}>
            {[...new Set([...STATUSES, s.status].filter(Boolean))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {input("sent", "Sent", "date")}
        {input("deadline", "Deadline", "date")}
        {input("response", "Response")}
        {input("followUp", "Follow-up")}
      </div>
      <div className="edit-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={!s.where.trim()}>
          Save submission
        </button>
      </div>
    </form>
  );
}
