import { useVault } from "../state/VaultContext";

const baseName = (p: string) => p.replace(/\/+$/, "").split("/").pop() || p;

export function Welcome() {
  const { recent, error, startSetup, openVault } = useVault();
  return (
    <section className="welcome">
      <h1>Start a Skaldleaf vault</h1>
      <p className="lede">A Skaldleaf vault is a folder of plain Markdown and Fountain files, laid out the way you choose. It opens in Obsidian too.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" className="btn primary" onClick={startSetup}>
          Create a vault
        </button>
        <button type="button" className="btn" onClick={() => void openVault()}>
          Open a vault
        </button>
      </div>
      {recent.length > 0 && (
        <section className="recent" aria-labelledby="recent-heading">
          <h2 id="recent-heading">Recent</h2>
          <ul>
            {recent.map((p) => (
              <li key={p}>
                <button type="button" onClick={() => void openVault(p)} title={p}>
                  <span className="recent-name">{baseName(p)}</span>
                  <span className="recent-path">{p}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}

export function MissingVault() {
  const { missingPath, missingMessage, error, openVault, forgetRecent } = useVault();
  const findIt = async () => {
    if (missingPath && (await openVault())) await forgetRecent(missingPath);
  };
  return (
    <section className="welcome">
      <h1>Vault not found</h1>
      <p className="lede">{missingMessage}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="button" className="btn primary" onClick={() => void findIt()}>
          Find it
        </button>
        <button type="button" className="btn" onClick={() => missingPath && void forgetRecent(missingPath)}>
          Remove from recent
        </button>
      </div>
    </section>
  );
}
