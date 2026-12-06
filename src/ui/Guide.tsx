import { useState } from "react";
import { GUIDES } from "../domain/guides";
import { FORMAT_LABELS, FORMATS, type Format } from "../domain/pipeline";

/** How each format's industry works, with places to research and the vocabulary. */
export function Guide() {
  const [format, setFormat] = useState<Format>("film");
  const g = GUIDES[format];
  return (
    <div className="wrap">
      <div className="ghead">
        <h1>Field guide</h1>
        <p>How each format's industry process works, from first idea to sending it out.</p>
      </div>
      <div className="filters" role="group" aria-label="Format">
        {FORMATS.map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={format === f} onClick={() => setFormat(f)}>
            {FORMAT_LABELS[f]}
          </button>
        ))}
      </div>
      <div className="guide-grid">
        <div>
          {g.field.map((s) => (
            <section key={s.heading}>
              <h2>{s.heading}</h2>
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </section>
          ))}
          <section>
            <h2>Places to research</h2>
            <p className="note">Rules, deadlines and fees change every year. Check each program's own site before you apply.</p>
            <ul className="programs">
              {g.programs.map(([name, note]) => (
                <li key={name}>
                  <b>{name}.</b> {note}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside>
          <h2>Glossary</h2>
          <dl className="glossary">
            {g.glossary.map(([term, meaning]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </div>
  );
}
