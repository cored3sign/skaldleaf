import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChainIcon, CheckIcon, FlagIcon } from "./Icons";

type Icon = "check" | "flag" | "chain";
type Toast = (message: string, icon?: Icon) => void;

const ToastContext = createContext<Toast>(() => {});

export const useToast = () => useContext(ToastContext);

/** One polite live region at the foot of the window; each message slides up and leaves after a few seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; icon: Icon; n: number } | null>(null);
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback<Toast>((text, icon = "check") => {
    setMsg((m) => ({ text, icon, n: (m?.n ?? 0) + 1 }));
    setShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(false), 2800);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className={`toast${shown ? " show" : ""}`} role="status" aria-live="polite">
        {msg && (
          <>
            {msg.icon === "flag" ? <FlagIcon size={18} /> : msg.icon === "chain" ? <ChainIcon className="toast-chain" /> : <CheckIcon />}
            <span>{msg.text}</span>
          </>
        )}
      </div>
    </ToastContext.Provider>
  );
}
