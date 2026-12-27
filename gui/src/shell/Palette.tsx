import { CornerDownLeft, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Command } from "../lib/commands";
import { useKohonen, useLexicon } from "../lib/data";
import { navigate } from "../lib/route";
import { fold } from "../lib/text";

interface Props {
  onClose: () => void;
  onCommand: (c: Command) => void;
  onToggleTheme: () => void;
}

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  key?: string;
  lang?: string;
  detail?: { title: string; lines: string[] };
  run: () => void;
}

const GROUP_LIMIT = 6;

export default function Palette({ onClose, onCommand, onToggleTheme }: Props) {
  const lex = useLexicon().data;
  const model = useKohonen().data;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  const items = useMemo(() => {
    const q = fold(query.trim());
    const match = (...texts: (string | undefined)[]) => !q || texts.some((t) => t && fold(t).includes(q));
    const base: Item[] = [
      { id: "v:generator", group: "Widoki", label: "Generator zdań", run: () => navigate("generator") },
      { id: "v:kohonen", group: "Widoki", label: "Kategorie rzeczowników", run: () => navigate("kohonen") },
      { id: "v:odmiana", group: "Widoki", label: "Odmiana czasowników", run: () => navigate("odmiana") },
      { id: "c:random", group: "Komendy", label: "Losuj nowe zdanie", key: "R", run: () => onCommand({ type: "random" }) },
      { id: "c:save", group: "Komendy", label: "Zapisz zdanie", key: "S", run: () => onCommand({ type: "save" }) },
      { id: "c:copy", group: "Komendy", label: "Kopiuj zdanie", key: "C", run: () => onCommand({ type: "copy" }) },
      { id: "c:theme", group: "Komendy", label: "Przełącz motyw jasny / ciemny", run: onToggleTheme },
    ].filter((i) => match(i.label));
    const nouns: Item[] = !q || !model ? [] : model.data.nouns
      .filter((n) => match(n.noun, n.gloss ?? undefined))
      .slice(0, GROUP_LIMIT)
      .map((n) => {
        const cat = model.neuronById.get(n.neuron);
        return {
          id: `n:${n.noun}`, group: "Rzeczowniki na mapie", label: n.noun, hint: n.gloss ?? undefined, lang: "es",
          detail: {
            title: n.noun,
            lines: [
              n.gloss ?? "",
              `Kategoria ${n.neuron}: ${cat?.top_verbs.slice(0, 3).map((v) => v.verb).join(" · ") ?? ""}`,
              `Kolokacje: ${n.collocations.slice(0, 3).map((c) => `${c.verb} ${c.count}×`).join(", ")}`,
            ],
          },
          run: () => navigate("kohonen", { noun: n.noun }),
        };
      });
    const verbs: Item[] = !q || !lex ? [] : lex.verbs
      .filter((v) => match(v.value, v.gloss))
      .slice(0, GROUP_LIMIT)
      .map((v) => ({
        id: `verb:${v.value}`, group: "Czasowniki", label: v.value, hint: v.gloss, lang: "es",
        detail: { title: v.value, lines: [v.gloss, v.irregular ? "nieregularny" : "regularny", "Enter otwiera pełną odmianę."] },
        run: () => navigate("odmiana", { verb: v.value }),
      }));
    return [...nouns, ...verbs, ...base];
  }, [query, lex, model, onCommand, onToggleTheme]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (items.length ? (a + step + items.length) % items.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(items[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  const current = items[active];
  let lastGroup = "";

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Paleta komend" onMouseDown={(e) => e.stopPropagation()} onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Search size={17} strokeWidth={2} aria-hidden="true" />
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Szukaj słowa, czasownika lub komendy…"
                 role="combobox" aria-expanded="true" aria-controls="palette-list" aria-label="Szukaj"
                 aria-activedescendant={current ? `palette-${current.id}` : undefined} autoComplete="off" spellCheck={false} />
        </div>
        <div className="palette-body">
          <ul className="palette-list" id="palette-list" role="listbox" ref={listRef} aria-label="Wyniki">
            {items.length === 0 && <li className="palette-empty">Brak wyników</li>}
            {items.map((item, i) => {
              const head = item.group !== lastGroup;
              lastGroup = item.group;
              return (
                <li key={item.id} role="presentation">
                  {head && <p className="palette-group" aria-hidden="true">{item.group}</p>}
                  <div id={`palette-${item.id}`} role="option" aria-selected={i === active} className="palette-item"
                       onMouseMove={() => setActive(i)} onClick={() => choose(item)}>
                    <span lang={item.lang} className="palette-label">{item.label}</span>
                    {item.hint && <span className="palette-hint">{item.hint}</span>}
                    {item.key && <kbd>{item.key}</kbd>}
                  </div>
                </li>
              );
            })}
          </ul>
          {current?.detail && (
            <div className="palette-detail">
              <p className="palette-detail-title" lang="es">{current.detail.title}</p>
              {current.detail.lines.filter(Boolean).map((line) => <p key={line}>{line}</p>)}
            </div>
          )}
        </div>
        <div className="palette-foot">
          <span><kbd>↑↓</kbd> wybór</span>
          <span><kbd><CornerDownLeft size={11} strokeWidth={2} aria-hidden="true" /></kbd> otwórz</span>
          <span className="palette-foot-end"><kbd>esc</kbd> zamknij</span>
        </div>
      </div>
    </div>
  );
}
