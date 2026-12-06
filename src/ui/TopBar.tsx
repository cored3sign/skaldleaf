import type { ReactNode } from "react";
import lockup from "../../assets/brand/skaldleaf-lockup-light.png";

export function TopBar({ children, onHome }: { children?: ReactNode; onHome?: () => void }) {
  const mark = <img className="lockup" src={lockup} alt="Skaldleaf" width={128} height={30} />;
  return (
    <header className="bar">
      {onHome ? (
        <button type="button" className="logo" onClick={onHome} aria-label="Skaldleaf, all stories">
          {mark}
        </button>
      ) : (
        mark
      )}
      {children}
    </header>
  );
}
