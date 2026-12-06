import { useCallback, useEffect, useState } from "react";
import { useVault } from "../state/VaultContext";
import { loadProject, type Project } from "../storage/project";

const detail = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Everything about one story, read from its files; reloads when the window regains focus so outside edits show up. */
export function useProject(storyKey: string): { project: Project | null; reload: () => Promise<void>; error: string } {
  const { stories, fs, config } = useVault();
  const story = stories.find((s) => s.key === storyKey);
  const layout = config?.layout;
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!fs || !layout || !story) return;
    try {
      setProject(await loadProject(fs, layout, story));
      setError("");
    } catch (e) {
      setError(detail(e));
    }
  }, [fs, layout, story]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  return { project: project && project.story.key === storyKey ? project : null, reload, error };
}
