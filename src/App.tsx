import { useState } from "react";
import { flushSync } from "react-dom";
import type { VaultFs } from "./storage/fs";
import type { VaultConfig } from "./storage/layout";
import { useVault, VaultProvider } from "./state/VaultContext";
import { Gallery } from "./ui/Gallery";
import { SetupVault } from "./ui/SetupVault";
import { TopBar } from "./ui/TopBar";
import { MissingVault, Welcome } from "./ui/Welcome";
import { ProjectShell } from "./ui/ProjectShell";

export function App({ fs, config }: { fs?: VaultFs; config?: VaultConfig }) {
  return (
    <VaultProvider initialFs={fs} initialConfig={config}>
      <Shell />
    </VaultProvider>
  );
}

/** Swaps views inside a View Transition when the webview supports it. */
function transition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (doc.startViewTransition && !reduce) doc.startViewTransition(() => flushSync(update));
  else update();
}

function Shell() {
  const vault = useVault();
  const [current, setCurrent] = useState<string | null>(null);
  const story = vault.status === "open" ? current : null;
  return (
    <>
      <TopBar>
        {vault.status === "open" && vault.config && <span className="vault-name">{vault.config.name}</span>}
        {vault.status === "open" && (
          <button type="button" className="bar-btn" onClick={() => {
              setCurrent(null);
              void vault.closeVault();
            }}>
            Switch vault
          </button>
        )}
      </TopBar>
      <main id="app">
        {vault.status === "open" && vault.error && (
          <p className="error banner" role="alert">
            {vault.error}
          </p>
        )}
        {vault.status === "welcome" && <Welcome />}
        {vault.status === "setup" && <SetupVault />}
        {vault.status === "missing" && <MissingVault />}
        {vault.status === "open" && !story && <Gallery onOpen={(key) => transition(() => setCurrent(key))} />}
        {story && <ProjectShell storyKey={story} onBack={() => transition(() => setCurrent(null))} />}
      </main>
    </>
  );
}
