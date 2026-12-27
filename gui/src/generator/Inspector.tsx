import { X } from "lucide-react";
import type { ReactNode } from "react";
import type { Role, Token } from "../api";
import { useConjugation, useKohonen } from "../lib/data";
import { lemmaOf, splitForm } from "../lib/morph";
import { renderNote } from "../lib/notes";
import { href } from "../lib/route";
import { ROLE_NAMES } from "./roles";

interface Props {
  role: Role;
  token: Token | undefined;
  notes: string[];
  editor: ReactNode;
  verb: string;
  tense: string;
  person: number;
  open: boolean;
  onClose: () => void;
}

export default function Inspector({ role, token, notes, editor, verb, tense, person, open, onClose }: Props) {
  const isNoun = !!token && token.tag === "N";
  return (
    <aside className="inspector" data-open={open || undefined} aria-label="Szczegóły zaznaczonego słowa">
      <div className="inspector-head" data-role={role}>
        <p className="inspector-kicker"><span className="dot" aria-hidden="true" />{ROLE_NAMES[role]}{token && ` · ${token.tag}`}</p>
        <p className="inspector-word" lang="es">{token ? token.t : "—"}</p>
        {token && <p className="inspector-info">{token.info}</p>}
        <button type="button" className="icon-button inspector-close" onClick={onClose} aria-label="Zamknij szczegóły">
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>
      <div className="inspector-section inspector-fields">{editor}</div>
      {notes.length > 0 && (
        <div className="inspector-section">
          <h3>Dlaczego ta forma</h3>
          <ul className="inspector-notes">
            {notes.map((n) => <li key={n}>{renderNote(n)}</li>)}
          </ul>
        </div>
      )}
      {role === "V" && <VerbForms verb={verb} tense={tense} person={person} />}
      {isNoun && <NounOnMap noun={lemmaOf(token)} />}
    </aside>
  );
}

const SIMPLE_TENSES = ["presente", "indefinido", "imperfecto", "futuro", "condicional"];

function VerbForms({ verb, tense, person }: { verb: string; tense: string; person: number }) {
  const { data, error } = useConjugation(verb);
  if (error) return <div className="inspector-section muted">Nie udało się pobrać odmiany: {error}</div>;
  if (!data) return <div className="inspector-section muted">Ładowanie odmiany…</div>;
  const key = SIMPLE_TENSES.includes(tense) ? tense : "presente";
  const label = data.tenses.find(([k]) => k === key)?.[1] ?? key;
  return (
    <div className="inspector-section">
      <h3><span lang="es">{label}</span> · temat i końcówka</h3>
      <dl className="mini-conj" lang="es">
        {data.rows.map((row, i) => {
          const form = row.forms[key];
          const split = splitForm(data.infinitive, key, form, data.irregular);
          return (
            <div key={row.person} data-current={i === person || undefined}>
              <dt>{row.person}</dt>
              <dd>{split ? <><span className="stem">{split[0]}</span><span className="ending">{split[1]}</span></> : form ?? "—"}</dd>
            </div>
          );
        })}
      </dl>
      {data.irregular && <p className="muted small">Czasownik nieregularny: formy nie dzielą się na stały temat i końcówkę.</p>}
      <a className="link" href={href("odmiana", { verb })}>Pełna odmiana →</a>
    </div>
  );
}

function NounOnMap({ noun }: { noun: string }) {
  const { data: model } = useKohonen();
  if (!model) return null;
  const entry = model.nounByName.get(noun);
  if (!entry) {
    return <div className="inspector-section muted">Rzeczownika <span lang="es">{noun}</span> nie ma na mapie kategorii: nie ma go w danych sieci Kohonena.</div>;
  }
  const category = model.neuronById.get(entry.neuron);
  const total = entry.collocations.reduce((s, c) => s + c.count, 0);
  return (
    <div className="inspector-section">
      <h3>Na mapie kategorii</h3>
      <p>Kategoria {entry.neuron} · <span lang="es">{category?.top_verbs.slice(0, 3).map((v) => v.verb).join(" · ")}</span></p>
      <p className="muted small">
        Kolokacje: <span lang="es">{entry.collocations.slice(0, 4).map((c) => `${c.verb} ${c.count}×`).join(", ")}</span>
        {total < 6 && " · mało danych"}
      </p>
      <a className="link" href={href("kohonen", { noun })}>Pokaż na mapie →</a>
    </div>
  );
}
