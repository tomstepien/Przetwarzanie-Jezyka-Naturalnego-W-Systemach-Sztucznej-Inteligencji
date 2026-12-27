import { Grid3x3, Menu, Moon, Search, Sun, TextQuote, Waypoints, X } from "lucide-react";
import type { SavedSentence } from "../lib/commands";
import { href, type View } from "../lib/route";
import type { Theme } from "../lib/useTheme";

interface Props {
  view: View;
  theme: Theme;
  onToggleTheme: () => void;
  saved: SavedSentence[];
  onRestore: (query: string) => void;
  onRemove: (query: string) => void;
  onClear: () => void;
  onOpenPalette: () => void;
  menuOpen: boolean;
  onToggleMenu: () => void;
}

const NAV: { view: View; label: string; Icon: typeof TextQuote }[] = [
  { view: "generator", label: "Generator zdań", Icon: TextQuote },
  { view: "kohonen", label: "Kategorie rzeczowników", Icon: Waypoints },
  { view: "odmiana", label: "Odmiana", Icon: Grid3x3 },
];

export default function Sidebar({ view, theme, onToggleTheme, saved, onRestore, onRemove, onClear, onOpenPalette, menuOpen, onToggleMenu }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">NLP</span>
        <button type="button" className="icon-button" onClick={onToggleTheme}
                aria-label={theme === "dark" ? "Włącz jasny motyw" : "Włącz ciemny motyw"}
                title={theme === "dark" ? "Jasny motyw" : "Ciemny motyw"}>
          {theme === "dark" ? <Sun size={15} strokeWidth={1.75} /> : <Moon size={15} strokeWidth={1.75} />}
        </button>
        <button type="button" className="icon-button menu-button" onClick={onToggleMenu}
                aria-expanded={menuOpen} aria-controls="sidebar-panel" aria-label={menuOpen ? "Zamknij menu" : "Otwórz menu"}>
          {menuOpen ? <X size={18} strokeWidth={1.75} /> : <Menu size={18} strokeWidth={1.75} />}
        </button>
      </div>
      <div className="sidebar-panel" id="sidebar-panel">
        <button type="button" className="search-button" onClick={onOpenPalette}>
          <Search size={14} strokeWidth={2} aria-hidden="true" />
          Szukaj lub komenda
          <kbd>⌘K</kbd>
        </button>
        <nav aria-label="Widoki">
          <ul className="nav">
            {NAV.map(({ view: v, label, Icon }) => (
              <li key={v}>
                <a href={href(v)} aria-current={view === v ? "page" : undefined}>
                  <Icon size={15} strokeWidth={1.75} aria-hidden="true" />{label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <section className="saved" aria-labelledby="saved-title">
          <div className="saved-head">
            <h2 id="saved-title">Zapisane <span className="count">{saved.length}</span></h2>
            {saved.length > 0 && <button type="button" className="text-button" onClick={onClear}>Wyczyść</button>}
          </div>
          {saved.length ? (
            <ul className="saved-list">
              {saved.map((s) => (
                <li key={s.query}>
                  <button type="button" className="saved-item" lang="es" title={s.text} onClick={() => onRestore(s.query)}>{s.text}</button>
                  <button type="button" className="icon-button saved-remove" aria-label={`Usuń: ${s.text}`} onClick={() => onRemove(s.query)}>
                    <X size={13} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="saved-empty">Naciśnij <kbd>S</kbd> w generatorze, żeby zapisać zdanie.</p>
          )}
        </section>      </div>
    </aside>
  );
}
