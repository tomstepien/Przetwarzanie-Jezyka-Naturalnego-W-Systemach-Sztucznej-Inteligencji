import { useMemo, useState } from "react";
import type { Lexicon, VerbType } from "../api";
import { useConjugation, useLexicon } from "../lib/data";
import { splitForm } from "../lib/morph";
import { href } from "../lib/route";
import { fold } from "../lib/text";
import { decodeState, encodeState, sanitizeState } from "../lib/urlState";
import { BackendError, Placeholder } from "../ui/Status";

interface Props {
  verb: string | null;
  onUse: (query: string) => void;
}

const GENERATOR_TENSES = ["presente", "indefinido", "imperfecto", "futuro", "condicional"];

function generatorQuery(lex: Lexicon, verb: string, tense: string, person: number): string | null {
  const entry = lex.verbs.find((v) => v.value === verb);
  if (!entry || !(GENERATOR_TENSES.includes(tense) || tense === "imperativo")) return null;
  const imperative = tense === "imperativo";
  const pronoun = lex.pronouns.find((p) => p.person === person && (!imperative || lex.imperative_persons.includes(p.value)));
  if (!pronoun) return null;
  const base = sanitizeState(decodeState(location.search), lex);
  const vtype = (entry.types.includes(base.vtype) ? base.vtype : entry.types[0]) as VerbType;
  const form = imperative ? "imperative" : base.predicate.form.startsWith("imperative") ? "affirmative" : base.predicate.form;
  return encodeState({
    ...base,
    vtype,
    predicate: { ...base.predicate, verb, form, tense: imperative ? base.predicate.tense : tense },
    subject: { ...base.subject, kind: "pronoun", pronoun: pronoun.value, drop: false },
  });
}

export default function ConjugationView({ verb: routeVerb, onUse }: Props) {
  const { data: lex, error: lexError, retry } = useLexicon();
  const verb = routeVerb ?? "comer";
  const { data, error } = useConjugation(verb);
  const [filter, setFilter] = useState("");
  const [cell, setCell] = useState<{ row: number; tense: string }>({ row: 2, tense: "presente" });

  const verbs = useMemo(() => {
    const q = fold(filter.trim());
    return (lex?.verbs ?? []).filter((v) => !q || fold(v.value).includes(q) || fold(v.gloss).includes(q));
  }, [lex, filter]);

  if (lexError) return <BackendError message={lexError} onRetry={retry} />;

  const row = data?.rows[cell.row];
  const form = row?.forms[cell.tense] ?? null;
  const split = data ? splitForm(data.infinitive, cell.tense, form, data.irregular) : null;
  const tenseLabel = data?.tenses.find(([k]) => k === cell.tense)?.[1] ?? "";
  const query = lex && data && form ? generatorQuery(lex, data.infinitive, cell.tense, cell.row) : null;

  return (
    <div className="view">
      <header className="view-head">
        <p className="crumbs">
          <span>Odmiana</span><span aria-hidden="true">/</span><strong lang="es">{verb}</strong>
          {data && <span>· {data.gloss} · {data.irregular ? "nieregularny" : "regularny"}</span>}
        </p>
      </header>

      <div className="conjugation-layout">
        <nav className="verb-list" aria-label="Czasowniki">
          <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtruj czasowniki…" aria-label="Filtruj czasowniki" />
          <ul>
            {verbs.map((v) => (
              <li key={v.value}>
                <a href={href("odmiana", { verb: v.value })} aria-current={v.value === verb ? "page" : undefined}>
                  <span lang="es">{v.value}</span>
                  <span className="verb-gloss">{v.gloss}</span>
                  {v.irregular && <span className="mark" title="nieregularny">IRR</span>}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <main className="conjugation-main">
          {error ? <p className="status" role="alert">Nie udało się pobrać odmiany: {error}</p> : !data ? <Placeholder lines={6} label="Ładowanie odmiany" /> : (
            <>
              <div className="conjugation-title">
                <h1 lang="es">{data.infinitive}</h1>
                <p>imiesłów <span lang="es">{data.participle}</span> · gerundium <span lang="es">{data.gerund}</span></p>
              </div>
              <div className="table-scroll">
                <table className="conj-grid">
                  <thead>
                    <tr>
                      <th scope="col"><span className="visually-hidden">Osoba</span></th>
                      {data.tenses.map(([k, label]) => <th key={k} scope="col" data-current={k === cell.tense || undefined} lang="es">{label}</th>)}
                    </tr>
                  </thead>
                  <tbody lang="es">
                    {data.rows.map((r, ri) => (
                      <tr key={r.person}>
                        <th scope="row">{r.person}</th>
                        {data.tenses.map(([k]) => {
                          const f = r.forms[k];
                          const parts = splitForm(data.infinitive, k, f, data.irregular);
                          const on = ri === cell.row && k === cell.tense;
                          return (
                            <td key={k}>
                              <button type="button" aria-pressed={on} disabled={!f} onClick={() => setCell({ row: ri, tense: k })}>
                                {parts ? <><span className="stem">{parts[0]}</span><span className="ending">{parts[1]}</span></> : f ?? "—"}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="caption">
                {data.irregular
                  ? "Czasownik nieregularny: formy pokazane w całości, bez podziału na temat i końcówkę."
                  : "Szary — temat, kolor — końcówka. W futuro i condicional końcówka dochodzi do całego bezokolicznika."}
              </p>
            </>
          )}
        </main>

        <aside className="inspector conj-inspector" aria-label="Zaznaczona forma">
          {data && row ? (
            <>
              <div className="inspector-head" data-role="V">
                <p className="inspector-kicker"><span className="dot" aria-hidden="true" /><span lang="es">{tenseLabel}</span> · <span lang="es">{row.person}</span></p>
                <p className="inspector-word" lang="es">{split ? <><span className="stem">{split[0]}</span><span className="ending">{split[1]}</span></> : form ?? "—"}</p>
              </div>
              {split && (
                <dl className="inspector-section props">
                  <dt>Temat</dt><dd lang="es" className="mono">{split[0]}-</dd>
                  <dt>Końcówka</dt><dd lang="es" className="mono ending">-{split[1]}</dd>
                  <dt>Typ</dt><dd>regularna, koniugacja -{data.infinitive.replace(/se$/, "").slice(-2)}</dd>
                </dl>
              )}
              <div className="inspector-section">
                <button type="button" className="button primary wide" disabled={!query} onClick={() => query && onUse(query)}>Użyj w generatorze</button>
                <p className="muted small">
                  {query ? "Ustawi czasownik, czas i osobę podmiotu tak, żeby orzeczenie miało tę formę." : "Tej formy generator nie buduje (subjuntivo albo brak rozkaźnika)."}
                </p>
              </div>
            </>
          ) : <Placeholder lines={3} label="Ładowanie" />}
        </aside>
      </div>
    </div>
  );
}
