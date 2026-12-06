import { useEffect, useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { loadTemplates, saveTemplate } from "../state/settings";
import { useVault } from "../state/VaultContext";
import { FILE_KINDS, KIND_LABELS, PRESETS, previewTree, validateLayout, type FileKind, type Layout } from "../storage/layout";
import { safeName, vaultTarget } from "../storage/names";

const PRESET_OPTIONS: [string, Layout][] = [
  ["By story", PRESETS.byStory],
  ["By type", PRESETS.byType],
];
/** Two invented stories for the preview. */
const SAMPLE_STORIES = ["Night Ferry", "The Copper Bell"];

export function SetupVault() {
  const { error, createVault, cancelSetup } = useVault();
  const [name, setName] = useState("My Stories");
  const [location, setLocation] = useState("");
  const [selected, setSelected] = useState("By story");
  const [layout, setLayout] = useState<Layout>({ ...PRESETS.byStory });
  const [obsidian, setObsidian] = useState(true);
  const [templates, setTemplates] = useState<Record<string, Layout>>({});
  const [naming, setNaming] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadTemplates().then(setTemplates);
  }, []);

  const options = useMemo(() => [...PRESET_OPTIONS, ...Object.entries(templates)], [templates]);
  const issues = useMemo(() => new Map(validateLayout(layout).map((i) => [i.kind, i.message])), [layout]);
  const folder = safeName(name, new Set());
  const loc = location.trim();
  const fullPath = loc.startsWith("/") || loc === "~" || loc.startsWith("~/");
  const target = vaultTarget(loc, name);
  const inPlace = fullPath && !!name.trim() && target === loc.replace(/\/+$/, "");
  const canCreate = issues.size === 0 && fullPath && !!name.trim() && !busy;
  const templateNameOk = !!templateName.trim() && !PRESET_OPTIONS.some(([n]) => n === templateName.trim());

  const choose = (label: string, l: Layout) => {
    setSelected(label);
    setLayout({ ...l });
  };
  const edit = (kind: FileKind, value: string) => setLayout((l) => ({ ...l, [kind]: value }));
  const pickLocation = async () => {
    const dir = await open({ directory: true, multiple: false, title: "Choose where to create the vault" });
    if (typeof dir === "string") setLocation(dir);
  };
  const storeTemplate = async () => {
    const n = templateName.trim();
    await saveTemplate(n, layout);
    setTemplates(await loadTemplates());
    setSelected(n);
    setNaming(false);
    setTemplateName("");
  };
  const create = async () => {
    setBusy(true);
    await createVault(location.trim(), name, layout, obsidian);
    setBusy(false);
  };

  return (
    <section className="setup">
      <header className="setup-head">
        <h1>Create a vault</h1>
        <p className="lede">Nothing is written until you choose Create vault. Folders appear as you add stories.</p>
      </header>

      <div className="setup-grid">
        <div className="setup-form">
          <div className="field">
            <label htmlFor="vault-name">Vault name</label>
            <input id="vault-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="vault-location">Location</label>
            <div className="field-row">
              <input id="vault-location" value={location} placeholder="Choose a folder" onChange={(e) => setLocation(e.target.value)} />
              <button type="button" className="btn" onClick={() => void pickLocation()}>
                Choose…
              </button>
            </div>
            {loc && !fullPath && <p className="issue">Type a full path starting with / or ~, or use Choose…</p>}
            {fullPath && (
              <p className="hint">
                Skaldleaf will create <code>{target}</code>. It must be new or empty.
                {inPlace && " The folder you chose is already named for the vault, so the vault goes right in it."}
              </p>
            )}
          </div>

          <fieldset className="field layout-choice">
            <legend>Layout</legend>
            {options.map(([label, l]) => (
              <label key={label} className="radio">
                <input type="radio" name="layout" checked={selected === label} onChange={() => choose(label, l)} />
                {label}
              </label>
            ))}
          </fieldset>

          <table className="patterns">
            <thead>
              <tr>
                <th scope="col">File</th>
                <th scope="col">Path pattern</th>
              </tr>
            </thead>
            <tbody>
              {FILE_KINDS.map((kind) => {
                const issue = issues.get(kind);
                return (
                  <tr key={kind}>
                    <th scope="row">
                      <label htmlFor={`pattern-${kind}`}>{KIND_LABELS[kind]}</label>
                    </th>
                    <td>
                      <input
                        id={`pattern-${kind}`}
                        value={layout[kind]}
                        spellCheck={false}
                        aria-invalid={!!issue}
                        aria-describedby={issue ? `issue-${kind}` : undefined}
                        onChange={(e) => edit(kind, e.target.value)}
                      />
                      {issue && (
                        <span className="issue" id={`issue-${kind}`}>
                          {issue}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="hint">
            Use <code>{"{story}"}</code> for the story's name and <code>{"{universe}"}</code> for a shared world. Folders end with <code>/</code>.
          </p>

          <label className="check">
            <input type="checkbox" checked={obsidian} onChange={(e) => setObsidian(e.target.checked)} />
            Show Fountain files in Obsidian
          </label>
        </div>

        <section className="preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading">Preview</h2>
          {issues.size ? (
            <p className="hint">Fix the highlighted paths to see the preview.</p>
          ) : (
            <pre>{`${folder}/\n${previewTree(layout, SAMPLE_STORIES)
              .split("\n")
              .map((line) => `  ${line}`)
              .join("\n")}`}</pre>
          )}
        </section>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <footer className="setup-actions">
        <button type="button" className="btn quiet" onClick={cancelSetup}>
          Back
        </button>
        {naming ? (
          <span className="template-form">
            <label htmlFor="template-name">Template name</label>
            <input id="template-name" value={templateName} autoFocus onChange={(e) => setTemplateName(e.target.value)} />
            <button type="button" className="btn" disabled={!templateNameOk} onClick={() => void storeTemplate()}>
              Save template
            </button>
          </span>
        ) : (
          <button type="button" className="btn" disabled={issues.size > 0} onClick={() => setNaming(true)}>
            Save as template…
          </button>
        )}
        <button type="button" className="btn primary" disabled={!canCreate} onClick={() => void create()}>
          Create vault
        </button>
      </footer>
    </section>
  );
}
