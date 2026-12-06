import { useEffect, useState } from "react";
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
        </div>
      )}
      <button type="button" className="tweak-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Tweaks
      </button>
    </div>
  );
}
