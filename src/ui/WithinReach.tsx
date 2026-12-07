import { today } from "../domain/dates";
import { withinReach } from "../domain/reach";
import { useMomentum } from "../state/MomentumContext";
import { useVault } from "../state/VaultContext";
import { FlagIcon } from "./Icons";

/** The stories closest to their next milestone, and what the next step is. */
export function WithinReach({ onOpen }: { onOpen: (key: string) => void }) {
  const { stories } = useVault();
  const { ready, suggested, deadlines, log } = useMomentum();
  if (!ready) return null;
  const items = withinReach({ stories, suggested, deadlines, log, now: today() });
  return (
    <section className="reach" aria-label="Within reach">
      <h2>Within reach</h2>
      {items.length === 0 ? (
        <p className="sub">Nothing's close to a milestone yet. Tick a task in any story and it will show up here.</p>
      ) : (
        <ol>
          {items.map((item) => (
            <li key={item.story.key}>
              <button type="button" onClick={() => onOpen(item.story.key)}>
                <FlagIcon />
                <span>
                  <b>{item.line}</b>
                  {item.nudge && !item.deadline && <em>{item.nudge.text}</em>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

const SUFFIX = / \(written outside Skaldleaf\)$/;

/** What changed in other apps since the last visit. Never counts absence. */
export function WelcomeBack() {
  const { welcome, dismissWelcome } = useMomentum();
  if (welcome === null) return null;
  const label = welcome.length ? "Since you were last here" : "Welcome back";
  return (
    <section className="welcome-back" aria-label={label}>
      {welcome.length ? (
        <>
          <p>
            <b>Since you were last here:</b>
          </p>
          <ul>
            {welcome.map((e, i) => (
              <li key={i}>{`${e.story}: ${e.text.replace(SUFFIX, "")}`}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          <b>Welcome back.</b>
        </p>
      )}
      <button type="button" className="btn" onClick={dismissWelcome}>
        Got it
      </button>
    </section>
  );
}
