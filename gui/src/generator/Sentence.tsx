import type { Role, Sentence } from "../api";
import { glossOf } from "../lib/morph";
import { ROLE_NAMES } from "./roles";

export interface Selection {
  role: Role;
  index: number;
}

interface Props {
  sentence: Sentence;
  selection: Selection;
  onSelect: (s: Selection) => void;
}

export function SentenceView({ sentence, selection, onSelect }: Props) {
  const words = sentence.groups.flatMap((g) => g.tokens.map((t, index) => ({ t, index, role: g.role })).filter((w) => !w.t.hidden));
  return (
    <p className="sentence" lang="es" aria-label={sentence.text}>
      {words.map((w, i) => {
        const selected = selection.role === w.role && selection.index === w.index;
        return (
          <span key={`${w.role}${w.index}:${w.t.t}`} className="sentence-word">
            {i === 0 && sentence.opening && <span className="sentence-punct" aria-hidden="true">{sentence.opening}</span>}
            <button type="button" className="word" data-role={w.role} aria-pressed={selected}
                    aria-label={`${w.t.t}, ${ROLE_NAMES[w.role].toLowerCase()}`}
                    onClick={() => onSelect({ role: w.role, index: w.index })}>
              <span className="word-text">{w.t.t}</span>
              <span className="word-gloss" lang="pl" aria-hidden="true">{glossOf(w.t) || w.t.tag}</span>
            </button>
            {i === words.length - 1 && <span className="sentence-punct" aria-hidden="true">{sentence.closing}</span>}
          </span>
        );
      })}
    </p>
  );
}

export function ParseList({ sentence, selection, onSelect }: Props) {
  return (
    <ul className="parse" aria-label="Rozbiór zdania">
      {sentence.groups.flatMap((g) => g.tokens.map((t, index) => {
        const selected = selection.role === g.role && selection.index === index;
        return (
          <li key={`${g.role}${index}`}>
            <button type="button" className="parse-row" data-role={g.role} aria-pressed={selected} data-hidden={t.hidden || undefined}
                    onClick={() => onSelect({ role: g.role, index })}>
              <span className="dot" aria-hidden="true" />
              <span className="parse-word" lang="es">{t.t}</span>
              <span className="tag">{t.tag}</span>
              <span className="parse-info">{t.info}</span>
            </button>
          </li>
        );
      }))}
    </ul>
  );
}
