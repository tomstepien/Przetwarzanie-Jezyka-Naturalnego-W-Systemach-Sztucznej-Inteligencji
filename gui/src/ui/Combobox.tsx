import { ChevronDown } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { fold } from "../lib/text";

export interface ComboOption {
  value: string;
  label: string;
  hint?: string;
  marks?: string[];
}

interface Props {
  id?: string;
  label: string;
  value: string;
  options: ComboOption[];
  onChange: (value: string) => void;
  searchable?: boolean;
  disabled?: boolean;
  placeholder?: string;
  lang?: string;
}

const LIST_HEIGHT = 300;

export default function Combobox({ id, label, value, options, onChange, searchable = false, disabled, placeholder, lang }: Props) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const listId = `${autoId}-list`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [above, setAbove] = useState(false);

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return options;
    return options.filter((o) => fold(o.label).includes(q) || (o.hint ? fold(o.hint).includes(q) : false));
  }, [options, query]);

  const openList = () => {
    if (disabled || open) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    const rect = rootRef.current?.getBoundingClientRect();
    const panel = rootRef.current?.closest(".inspector")?.getBoundingClientRect();
    const bottom = Math.min(window.innerHeight, panel?.bottom ?? Infinity);
    const top = Math.max(0, panel?.top ?? 0);
    setAbove(!!rect && bottom - rect.bottom < LIST_HEIGHT && rect.top - top > bottom - rect.bottom);
    setOpen(true);
  };

  const onFieldMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    const onInput = e.target === inputRef.current;
    if (!onInput) {
      e.preventDefault();
      inputRef.current?.focus();
    }
    if (!open) openList();
    else if (!(onInput && searchable)) close();
  };
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const choose = (option: ComboOption | undefined) => {
    if (option && option.value !== value) onChange(option.value);
    close();
  };

  useEffect(() => {
    if (open) listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active, filtered]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (filtered.length ? (a + step + filtered.length) % filtered.length : 0));
    } else if (e.key === "Home" && open && !searchable) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && open && !searchable) {
      e.preventDefault();
      setActive(filtered.length - 1);
    } else if (e.key === "Enter") {
      if (open) {
        e.preventDefault();
        choose(filtered[active]);
      } else {
        openList();
      }
    } else if (e.key === " " && !searchable) {
      e.preventDefault();
      if (open) choose(filtered[active]);
      else openList();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab" && open) {
      close();
    }
  };

  const editing = open && searchable;
  return (
    <div ref={rootRef} className="combo" data-open={open || undefined} data-disabled={disabled || undefined}
         data-above={(open && above) || undefined} onMouseDown={onFieldMouseDown}
         data-hint={(!editing && !!selected?.hint) || undefined}>
      <input
        ref={inputRef}
        id={inputId}
        className="combo-input"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete={searchable ? "list" : "none"}
        aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        lang={lang}
        disabled={disabled}
        readOnly={!searchable}
        size={Math.max((selected?.label.length ?? 0) + 1, 3)}
        inputMode={searchable ? "search" : "none"}
        value={editing ? query : selected?.label ?? ""}
        placeholder={editing ? selected?.label ?? placeholder : placeholder}
        onChange={(e) => {
          if (open) {
            setQuery(e.target.value);
          } else {
            openList();
            setQuery((e.nativeEvent as InputEvent).data ?? "");
          }
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      {!editing && selected?.hint && <span className="combo-hint" aria-hidden="true">{selected.hint}</span>}
      <ChevronDown className="combo-chevron" size={16} strokeWidth={1.5} aria-hidden="true" />
      {open && (
        <ul ref={listRef} id={listId} className="combo-list" role="listbox" aria-label={label}
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}>
          {filtered.length === 0 && <li className="combo-empty">Brak wyników</li>}
          {filtered.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.value === value}
              data-active={i === active}
              className="combo-option"
              onMouseMove={() => setActive(i)}
              onClick={() => choose(o)}
            >
              <span className="combo-option-label" lang={lang}>{o.label}</span>
              {o.hint && <span className="combo-option-hint">{o.hint}</span>}
              {o.marks?.map((m) => <span key={m} className="mark">{m}</span>)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
