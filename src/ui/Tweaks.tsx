import { useEffect, useState } from "react";
import type { Habit } from "../domain/week";
import { useMomentum } from "../state/MomentumContext";
import { loadLook, saveLook, type Look } from "../state/settings";

function apply(look: Look) {
  document.body.dataset.theme = look.theme;
  document.body.dataset.motion = look.motion;
}

/** Day survey / Night chart, and Full / Calm motion. Remembered in app settings, never in a vault. */
export function Tweaks() {
  const [look, setLook] = useState<Look>({ theme: "day", motion: "full" });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let live = true;
    void loadLook().then((l) => {
      if (!live) return;
      setLook(l);
      apply(l);
    });
    return () => {
      live = false;
    };
  }, []);

  const set = (patch: Partial<Look>) => {
    const next = { ...look, ...patch };
    setLook(next);
    apply(next);
    void saveLook(next);
  };
  const opt = (label: string, pressed: boolean, onClick: () => void) => (
    <button type="button" aria-pressed={pressed} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <div className={`tweaks${open ? " open" : ""}`}>
      {open && (
        <div className="box" role="group" aria-label="Tweaks">
          <p className="tl">Atlas</p>
          <div className="opts">
            {opt("Day survey", look.theme === "day", () => set({ theme: "day" }))}
            {opt("Night chart", look.theme === "night", () => set({ theme: "night" }))}
          </div>
          <p className="tl">Motion</p>
          <div className="opts last">
            {opt("Full", look.motion === "full", () => set({ motion: "full" }))}
            {opt("Calm", look.motion === "calm", () => set({ motion: "calm" }))}
          </div>
          <HabitControl />
        </div>
      )}
      <button type="button" className="tweak-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Tweaks
      </button>
    </div>
  );
}

/** An optional weekly habit for this vault: no streaks, and past weeks are never shown as missed. */
function HabitControl() {
  const { ready, habit, setHabit } = useMomentum();
  const [n, setN] = useState(habit ? String(habit.n) : "");
  const [unit, setUnit] = useState<Habit["unit"]>(habit?.unit ?? "pages");
  useEffect(() => {
    setN(habit ? String(habit.n) : "");
    setUnit(habit?.unit ?? "pages");
  }, [habit]);
  if (!ready) return null;
  const value = Math.round(Number(n));
  return (
    <div className="habitbox">
      <p className="tl">
        <label htmlFor="habit-n">Weekly habit</label>
      </p>
      <div className="opts habit-row">
        <input id="habit-n" className="field" inputMode="numeric" value={n} placeholder="3" onChange={(e) => setN(e.target.value.replace(/[^0-9]/g, ""))} />
        <select aria-label="Habit unit" className="field" value={unit} onChange={(e) => setUnit(e.target.value as Habit["unit"])}>
          <option value="pages">pages</option>
          <option value="words">words</option>
        </select>
      </div>
      <div className="opts last">
        <button type="button" disabled={!(value > 0)} onClick={() => void setHabit({ n: value, unit })}>
          Save habit
        </button>
        {habit && (
          <button type="button" onClick={() => void setHabit(null)}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
