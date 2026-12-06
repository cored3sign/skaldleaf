import type { ReactNode } from "react";
import lockup from "../../assets/brand/skaldleaf-lockup-light.png";

export function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="bar">
      <img className="lockup" src={lockup} alt="Skaldleaf" width={128} height={30} />
      {children}
    </header>
  );
}
