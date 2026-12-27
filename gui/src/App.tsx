import { useCallback, useEffect, useState } from "react";
import ConjugationView from "./conjugation/ConjugationView";
import Generator from "./generator/Generator";
import KohonenView from "./kohonen/KohonenView";
import type { Command, SavedSentence } from "./lib/commands";
import { navigate, useRoute } from "./lib/route";
import { readStored, writeStored } from "./lib/storage";
import { useTheme } from "./lib/useTheme";
import Palette from "./shell/Palette";
import Sidebar from "./shell/Sidebar";

const SAVED_KEY = "nlp-es.history";
const SAVED_LIMIT = 50;

export default function App() {
  const route = useRoute();
  const [theme, toggleTheme] = useTheme();
  const [saved, setSaved] = useState<SavedSentence[]>(() => readStored<SavedSentence[]>(SAVED_KEY, []));
  const [command, setCommand] = useState<Command | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => writeStored(SAVED_KEY, saved), [saved]);
  useEffect(() => setMenuOpen(false), [route.view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const run = useCallback((c: Command) => {
    setCommand(c);
    navigate("generator");
  }, []);

  const save = useCallback((entry: SavedSentence) => {
    setSaved((list) => [entry, ...list.filter((x) => x.query !== entry.query)].slice(0, SAVED_LIMIT));
  }, []);

  return (
    <div className="app" data-menu={menuOpen || undefined}>
      <Sidebar view={route.view} theme={theme} onToggleTheme={toggleTheme} saved={saved}
               onRestore={(query) => run({ type: "restore", query })}
               onRemove={(query) => setSaved((list) => list.filter((x) => x.query !== query))}
               onClear={() => setSaved([])}
               onOpenPalette={() => setPaletteOpen(true)}
               menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((o) => !o)} />
      <div className="app-main">
        {route.view === "generator" && (
          <Generator command={command} onCommandDone={() => setCommand(null)} onSave={save} />
        )}
        {route.view === "kohonen" && <KohonenView noun={route.params.get("noun")} />}
        {route.view === "odmiana" && <ConjugationView verb={route.params.get("verb")} onUse={(query) => run({ type: "restore", query })} />}
      </div>
      {paletteOpen && (
        <Palette onClose={() => setPaletteOpen(false)} onCommand={run} onToggleTheme={toggleTheme} />
      )}
    </div>
  );
}
