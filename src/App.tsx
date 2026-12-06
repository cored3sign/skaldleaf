import type { VaultFs } from "./storage/fs";
import type { VaultConfig } from "./storage/layout";
import { useVault, VaultProvider } from "./state/VaultContext";
import { SetupVault } from "./ui/SetupVault";
import { TopBar } from "./ui/TopBar";
import { MissingVault, Welcome } from "./ui/Welcome";

export function App({ fs, config }: { fs?: VaultFs; config?: VaultConfig }) {
  return (
    <VaultProvider initialFs={fs} initialConfig={config}>
      <Shell />
    </VaultProvider>
  );
}

function Shell() {
  const vault = useVault();
  return (
    <>
      <TopBar>
        {vault.status === "open" && (
          <button type="button" className="bar-btn" onClick={() => void vault.closeVault()}>
            Switch vault
          </button>
        )}
      </TopBar>
      <main id="app">
        {vault.status === "welcome" && <Welcome />}
        {vault.status === "setup" && <SetupVault />}
        {vault.status === "missing" && <MissingVault />}
        {vault.status === "open" && vault.config && (
          // Replaced by the gallery in Task 7.
          <section className="vault-open">
            <h1>{vault.config.name}</h1>
            <ul>
              {vault.stories.map((s) => (
                <li key={s.path}>{s.title}</li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
