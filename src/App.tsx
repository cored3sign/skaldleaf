import { useState } from "react";
import { flushSync } from "react-dom";
import type { VaultFs } from "./storage/fs";
import type { VaultConfig } from "./storage/layout";
import { MomentumProvider } from "./state/MomentumContext";
import { useVault, VaultProvider } from "./state/VaultContext";
import { Gallery } from "./ui/Gallery";
import { Guide } from "./ui/Guide";
import { Library } from "./ui/Library";
import { motionOK } from "./ui/motion";
import { ProjectShell } from "./ui/ProjectShell";
import { SetupVault } from "./ui/SetupVault";
import { ToastProvider } from "./ui/Toast";
import { TopBar } from "./ui/TopBar";
import { Tweaks } from "./ui/Tweaks";
import { Universe } from "./ui/Universe";
import { MissingVault, Welcome } from "./ui/Welcome";

export function App({ fs, config }: { fs?: VaultFs; config?: VaultConfig }) {
  return (
    <VaultProvider initialFs={fs} initialConfig={config}>
      <ToastProvider>
        <MomentumProvider>
          <Shell />
          <Tweaks />
        </MomentumProvider>
      </ToastProvider>
    </VaultProvider>
  );
}

/** Swaps views inside a View Transition when the webview supports it and motion is on. */
function transition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && motionOK()) doc.startViewTransition(() => flushSync(update));
  else update();
  if (typeof window.scrollTo === "function" && !navigator.userAgent.includes("jsdom")) window.scrollTo({ top: 0 });
}

export type View = "gallery" | "library" | "universe" | "guide";
const NAV: [View, string][] = [
  ["gallery", "Stories"],
  ["library", "Library"],
  ["universe", "Universes"],
  ["guide", "Guide"],
];

function Shell() {
  const vault = useVault();
  const [view, setView] = useState<View>("gallery");
  const [current, setCurrent] = useState<string | null>(null);
  const open = vault.status === "open";
  const story = open ? current : null;
  const go = (v: View) => transition(() => {
    setCurrent(null);
    setView(v);
  });
  return (
    <>
      <TopBar onHome={open ? () => go("gallery") : undefined}>
        {open && (
          <nav className="nav" aria-label="Main">
            {NAV.map(([v, label]) => (
              <button key={v} type="button" aria-current={view === v ? "page" : undefined} onClick={() => go(v)}>
                {label}
              </button>
            ))}
          </nav>
        )}
        {open && vault.config && (
          <span className="vault-name">
            <i aria-hidden="true" />
            {vault.config.name}
          </span>
        )}
        {open && (
          <button type="button" className="bar-btn" onClick={() => {
              setCurrent(null);
              setView("gallery");
              void vault.closeVault();
            }}>
            Switch vault
          </button>
        )}
      </TopBar>
      <main id="app">
        {open && vault.error && (
          <p className="error banner" role="alert">
            {vault.error}
          </p>
        )}
        {vault.status === "welcome" && <Welcome />}
        {vault.status === "setup" && <SetupVault />}
        {vault.status === "missing" && <MissingVault />}
        {open && !story && view === "gallery" && <Gallery onOpen={(key) => transition(() => setCurrent(key))} />}
        {open && !story && view === "library" && <Library />}
        {open && !story && view === "universe" && <Universe />}
        {open && !story && view === "guide" && <Guide />}
        {story && <ProjectShell storyKey={story} onBack={() => transition(() => setCurrent(null))} />}
      </main>
    </>
  );
}
