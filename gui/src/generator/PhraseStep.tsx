import { X } from "lucide-react";
import { useState } from "react";
import type { Lexicon, Phrase } from "../api";
import { splitLabel } from "../lib/text";
import Combobox, { type ComboOption } from "../ui/Combobox";
import Field from "../ui/Field";
import Segmented from "../ui/Segmented";

interface Props {
  role: "S" | "O";
  lex: Lexicon;
  phrase: Phrase;
  imperative: boolean;
  onChange: (p: Phrase) => void;
}

const GENDER = { m: "r. m.", f: "r. ż." };
const NAME = { S: "podmiotu", O: "dopełnienia" };

function determinerOption(d: Lexicon["determiners"][number]): ComboOption {
  const { name, description } = splitLabel(d.label);
  return description
    ? { value: d.value, label: name, hint: description }
    : { value: d.value, label: d.label.replace(/^[—\s]+|[—\s]+$/g, "") };
}

export function PhraseWords({ role, lex, phrase, imperative, onChange }: Props) {
  const set = (patch: Partial<Phrase>) => onChange({ ...phrase, ...patch });
  const [addingAdjective, setAddingAdjective] = useState(false);
  const name = NAME[role];
  const pronouns = role === "S" && imperative
    ? lex.pronouns.filter((p) => lex.imperative_persons.includes(p.value))
    : lex.pronouns;
  const showAdjective = phrase.adjective !== null || addingAdjective;

  return (
    <>
      <Segmented label={`Rodzaj ${name}`} value={phrase.kind} disabled={role === "S" && imperative}
                 onChange={(kind) => set({ kind })}
                 options={[{ value: "np", label: "rzeczownik" }, { value: "pronoun", label: "zaimek" }]} />
      {phrase.kind === "np" ? (
        <>
          <Combobox label={`Rzeczownik ${name}`} searchable lang="es" value={phrase.noun}
                    onChange={(noun) => set({ noun })}
                    options={lex.nouns.map((n) => ({
                      value: n.value, label: n.value, hint: n.gloss,
                      marks: [GENDER[n.gender], ...(n.person ? ["osoba"] : []), ...(n.uncountable ? ["niepolicz."] : [])],
                    }))} />
          {showAdjective ? (
            <div className="with-remove">
              <Combobox label={`Przymiotnik ${name}`} searchable lang="es" value={phrase.adjective ?? ""}
                        placeholder="wybierz przymiotnik"
                        onChange={(a) => {
                          setAddingAdjective(false);
                          set({ adjective: a || null });
                        }}
                        options={lex.adjectives.map((a) => ({ value: a.value, label: a.value, hint: a.gloss }))} />
              <button type="button" className="icon-button" aria-label={`Usuń przymiotnik ${name}`}
                      onClick={() => {
                        setAddingAdjective(false);
                        set({ adjective: null });
                      }}>
                <X size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button type="button" className="add-button" onClick={() => setAddingAdjective(true)}>+ przymiotnik</button>
          )}
        </>
      ) : (
        <Combobox label={`Zaimek ${name}`} lang="es" value={phrase.pronoun} onChange={(pronoun) => set({ pronoun })}
                  options={pronouns.map((p) => role === "S"
                    ? { value: p.value, label: p.form, hint: p.gloss }
                    : { value: p.value, label: p.obj, hint: `${p.obj_gloss} (${p.form})` })} />
      )}
    </>
  );
}

interface FormProps {
  role: "S" | "O";
  lex: Lexicon;
  phrase: Phrase;
  allowedDeterminers: string[];
  imperative: boolean;
  adjectiveSelected: boolean;
  onChange: (p: Phrase) => void;
}

export function PhraseForm({ role, lex, phrase, allowedDeterminers, imperative, adjectiveSelected, onChange }: FormProps) {
  const set = (patch: Partial<Phrase>) => onChange({ ...phrase, ...patch });
  const name = NAME[role];

  if (phrase.kind === "pronoun") {
    if (role === "S" && !imperative) {
      return (
        <label className="check">
          <input type="checkbox" checked={phrase.drop} onChange={(e) => set({ drop: e.target.checked })} />
          <span>pomiń zaimek <span className="muted">(pro-drop)</span></span>
        </label>
      );
    }
    return <p className="field-note">Zaimek wybierasz w bloku „Słowa w zdaniu”. Jego forma wynika z roli w zdaniu.</p>;
  }

  return (
    <>
      {adjectiveSelected && (
        <p className="field-note">Przymiotnik nie ma własnych ustawień: rodzaj i liczbę bierze od rzeczownika <span lang="es">{phrase.noun}</span>.</p>
      )}
      <Field label="Liczba">
        <Segmented label={`Liczba ${name}`} value={phrase.number} onChange={(number) => set({ number })}
                   options={[{ value: "sg", label: "pojedyncza" }, { value: "pl", label: "mnoga" }]} />
      </Field>
      <Field label="Określnik">
        <Combobox label={`Określnik ${name}`} value={phrase.determiner} onChange={(determiner) => set({ determiner })}
                  options={lex.determiners.filter((d) => allowedDeterminers.includes(d.value)).map(determinerOption)} />
      </Field>
    </>
  );
}
