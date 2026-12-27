import { Bookmark, Copy, Link2, Shuffle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SetStateAction } from "react";
import { api, type Lexicon, type Phrase, type Predicate, type Role, type Sentence, type VerbType } from "../api";
import type { Command, SavedSentence } from "../lib/commands";
import { useLexicon } from "../lib/data";
import { noteMatches } from "../lib/morph";
import { renderNote } from "../lib/notes";
import { plainLabel, splitLabel } from "../lib/text";
import { decodeState, encodeState, sanitizeState, type BuilderState } from "../lib/urlState";
import Combobox from "../ui/Combobox";
import Field from "../ui/Field";
import Segmented from "../ui/Segmented";
import { BackendError, Placeholder } from "../ui/Status";
import Inspector from "./Inspector";
import { PhraseForm, PhraseWords } from "./PhraseStep";
import { ROLE_NAMES } from "./roles";
import { ParseList, SentenceView, type Selection } from "./Sentence";
import SyntaxTree from "./SyntaxTree";

const ATTACH_TENSES = ["continuo", "proximo"];

interface Props {
  command: Command | null;
  onCommandDone: () => void;
  onSave: (entry: SavedSentence) => void;
}

function useDeterminers(enabled: boolean, role: "S" | "O", phrase: Phrase, setPhrase: (u: SetStateAction<Phrase>) => void, retry: number) {
  const key = `${phrase.noun}|${phrase.number}`;
  const [result, setResult] = useState<{ key: string; allowed: string[]; error: string | null }>({ key: "", allowed: [], error: null });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const requested = `${phrase.noun}|${phrase.number}`;
    api.determiners(role, phrase.number, phrase.noun)
      .then(({ allowed }) => {
        if (!alive) return;
        setResult({ key: requested, allowed, error: null });
        setPhrase((p) => (allowed.includes(p.determiner) ? p : { ...p, determiner: allowed[0] }));
      })
      .catch((e: Error) => alive && setResult({ key: requested, allowed: [], error: e.message }));
    return () => {
      alive = false;
    };
  }, [enabled, role, phrase.noun, phrase.number, setPhrase, retry]);
  const current = result.key === key;
  return { allowed: result.allowed, ready: current && !result.error, error: current ? result.error : null };
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function subjectPerson(lex: Lexicon, subject: Phrase): number {
  if (subject.kind === "pronoun") return lex.pronouns.find((p) => p.value === subject.pronoun)?.person ?? 2;
  return subject.number === "pl" ? 5 : 2;
}

export default function Generator({ command, onCommandDone, onSave }: Props) {
  const { data: lex, error: loadError, retry: reloadLexicon } = useLexicon();
  const [state, setState] = useState<BuilderState>(() => decodeState(location.search));
  const [sanitized, setSanitized] = useState(false);
  const [sentence, setSentence] = useState<Sentence | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [randomizing, setRandomizing] = useState(false);
  const [notice, setNotice] = useState("");
  const [selection, setSelection] = useState<Selection>({ role: "V", index: 0 });
  const [sheetOpen, setSheetOpen] = useState(false);
  const requestId = useRef(0);
  const { subject, object, predicate, vtype } = state;

  useEffect(() => {
    if (lex && !sanitized) {
      setState((s) => sanitizeState(s, lex));
      setSanitized(true);
    }
  }, [lex, sanitized]);
  const ready = !!lex && sanitized;

  const setSubject = useCallback((u: SetStateAction<Phrase>) =>
    setState((s) => ({ ...s, subject: typeof u === "function" ? u(s.subject) : u })), []);
  const setObject = useCallback((u: SetStateAction<Phrase>) =>
    setState((s) => ({ ...s, object: typeof u === "function" ? u(s.object) : u })), []);
  const setPredicate = useCallback((patch: Partial<Predicate>) =>
    setState((s) => ({ ...s, predicate: { ...s.predicate, ...patch } })), []);

  const [determinerRetry, setDeterminerRetry] = useState(0);
  const { allowed: allowedS, ready: readyS, error: errorS } = useDeterminers(ready, "S", subject, setSubject, determinerRetry);
  const { allowed: allowedO, ready: readyO, error: errorO } = useDeterminers(ready, "O", object, setObject, determinerRetry);
  const determinerError = (subject.kind === "np" && errorS) || (vtype === "t" && object.kind === "np" && errorO) || null;

  const imperative = predicate.form.startsWith("imperative");
  const withObject = vtype === "t";
  const verbs = useMemo(() => lex?.verbs.filter((v) => v.types.includes(vtype)) ?? [], [lex, vtype]);
  const verb = lex?.verbs.find((v) => v.value === predicate.verb);
  const showAttach = !!verb && (verb.reflexive || (withObject && object.kind === "pronoun")) && !imperative && ATTACH_TENSES.includes(predicate.tense);

  useEffect(() => {
    if (verbs.length && !verbs.some((v) => v.value === predicate.verb)) setPredicate({ verb: verbs[0].value });
  }, [verbs, predicate.verb, setPredicate]);

  useEffect(() => {
    if (!lex || !imperative) return;
    if (subject.kind !== "pronoun" || !lex.imperative_persons.includes(subject.pronoun)) {
      setSubject((s) => ({ ...s, kind: "pronoun", pronoun: lex.imperative_persons.includes(s.pronoun) ? s.pronoun : lex.imperative_persons[0] }));
    }
  }, [lex, imperative, subject.kind, subject.pronoun, setSubject]);

  useEffect(() => {
    if (!withObject && selection.role === "O") setSelection({ role: "V", index: 0 });
  }, [withObject, selection.role]);

  useEffect(() => {
    if (!ready || !lex) return;
    const settled = verbs.some((v) => v.value === predicate.verb)
      && (subject.kind === "pronoun" || (readyS && allowedS.includes(subject.determiner)))
      && (!withObject || object.kind === "pronoun" || (readyO && allowedO.includes(object.determiner)))
      && (!imperative || (subject.kind === "pronoun" && lex.imperative_persons.includes(subject.pronoun)));
    if (!settled) return;
    const id = ++requestId.current;
    const timer = setTimeout(() => {
      api.sentence(subject, predicate, withObject ? object : null)
        .then((s) => {
          if (id !== requestId.current) return;
          setSentence(s);
          setError(null);
        })
        .catch((e: Error) => {
          if (id !== requestId.current) return;
          setSentence(null);
          setError(e.message);
        });
    }, 80);
    return () => clearTimeout(timer);
  }, [ready, lex, verbs, subject, object, predicate, withObject, imperative, allowedS, readyS, allowedO, readyO]);

  useEffect(() => {
    if (!ready) return;
    window.history.replaceState(null, "", `${location.pathname}?${encodeState(state)}${location.hash}`);
  }, [ready, state]);

  const flash = useCallback((text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((n) => (n === text ? "" : n)), 1800);
  }, []);

  const randomize = useCallback(async () => {
    setRandomizing(true);
    try {
      const r = await api.random();
      setState({ vtype: r.vtype, predicate: r.predicate, subject: r.subject, object: r.direct_object });
    } catch (e) {
      setSentence(null);
      setError(`Nie udało się wylosować zdania: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setRandomizing(false);
    }
  }, []);

  const save = useCallback(() => {
    if (!sentence) return;
    onSave({ text: sentence.text, query: encodeState(state) });
    flash("Zapisano");
  }, [sentence, state, onSave, flash]);

  const copy = useCallback(async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(done);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      flash(copied ? done : "Przeglądarka zablokowała kopiowanie");
    }
  }, [flash]);

  useEffect(() => {
    if (!command || !ready || !lex) return;
    if (command.type === "random") randomize();
    else if (command.type === "restore") setState(sanitizeState(decodeState(command.query), lex));
    else if (command.type === "save") {
      if (!sentence) return;
      save();
    } else if (command.type === "copy") {
      if (!sentence) return;
      copy(sentence.text, "Skopiowano zdanie");
    }
    onCommandDone();
  }, [command, ready, lex, sentence, randomize, save, copy, onCommandDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === "r") randomize();
      else if (key === "s") save();
      else if (key === "c" && sentence) copy(sentence.text, "Skopiowano zdanie");
      else if (key === "escape" && sheetOpen) setSheetOpen(false);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [randomize, save, copy, sentence, sheetOpen]);

  const select = useCallback((s: Selection) => {
    setSelection(s);
    setSheetOpen(true);
  }, []);

  if (loadError) return <BackendError message={loadError} onRetry={reloadLexicon} />;
  if (!lex || !ready) return <div className="view"><Placeholder lines={5} label="Ładowanie słownika" /></div>;

  const role = selection.role;
  const token = sentence?.groups.find((g) => g.role === role)?.tokens[selection.index];
  const notes = sentence ? sentence.notes.filter((n) => noteMatches(n, role, token)) : [];
  const firstVisible = (r: Role) => Math.max(0, sentence?.groups.find((g) => g.role === r)?.tokens.findIndex((t) => !t.hidden) ?? 0);
  const adjectiveSelected = !!token && token.tag.startsWith("Adj");

  const sentenceBar = (
    <div className="sentence-bar" role="group" aria-label="Ustawienia całego zdania">
      <span className="bar-title">Całe zdanie</span>
      <Field label="Forma">
        <Combobox label="Forma zdania" value={predicate.form} onChange={(form) => setPredicate({ form })}
                  options={lex.forms.map((f) => ({ value: f.value, label: plainLabel(f.label) }))} />
      </Field>
      <Field label="Czas">
        <Combobox label="Czas" value={predicate.tense} disabled={imperative} onChange={(tense) => setPredicate({ tense })}
                  options={lex.tenses.map((t) => {
                    const { name, description } = splitLabel(t.label);
                    return { value: t.value, label: name, hint: description };
                  })} />
      </Field>
      {imperative && <p className="field-note">Tryb rozkazujący nie ma czasu, a podmiotem jest zaimek osoby, do której mówimy.</p>}
      {showAttach && (
        <label className="check">
          <input type="checkbox" checked={predicate.attach} onChange={(e) => setPredicate({ attach: e.target.checked })} />
          <span>doklej zaimek <span className="muted" lang="es">(voy a verlo)</span></span>
        </label>
      )}
    </div>
  );

  const editor = role === "V" ? (
    <p className="field-note">
      Czasownik wybierasz w bloku „Słowa w zdaniu”, a czas i formę w pasku „Całe zdanie”, bo zmieniają całe zdanie.
      Osobę wyznacza podmiot.
    </p>
  ) : role === "S"
    ? <PhraseForm role="S" lex={lex} phrase={subject} allowedDeterminers={allowedS} imperative={imperative}
                  adjectiveSelected={adjectiveSelected} onChange={setSubject} />
    : <PhraseForm role="O" lex={lex} phrase={object} allowedDeterminers={allowedO} imperative={false}
                  adjectiveSelected={adjectiveSelected} onChange={setObject} />;

  const card = (r: Role, body: ReactNode, canShowForm = true) => (
    <div className="word-card" data-role={r} data-active={role === r || undefined}>
      <div className="word-card-head">
        <span className="dot" aria-hidden="true" />
        {ROLE_NAMES[r]}
        {canShowForm && (
          <button type="button" className="text-button" onClick={() => select({ role: r, index: firstVisible(r) })}>Forma →</button>
        )}
      </div>
      {body}
    </div>
  );

  const words = (
    <section className="words" aria-labelledby="words-title">
      <div className="words-head">
        <h2 id="words-title" className="section-title">Słowa w zdaniu</h2>
        <p className="words-hint">Tu wybierasz, co jest w zdaniu. Formę słowa zmieniasz po kliknięciu go w zdaniu.</p>
      </div>
      <div className="words-grid">
        {card("S", <PhraseWords role="S" lex={lex} phrase={subject} imperative={imperative} onChange={setSubject} />)}
        {card("V", (
          <>
            <Combobox label="Czasownik" searchable lang="es" value={predicate.verb} onChange={(v) => setPredicate({ verb: v })}
                      options={verbs.map((v) => ({ value: v.value, label: v.value, hint: v.gloss, marks: v.irregular ? ["nieregularny"] : undefined }))} />
            <Segmented<VerbType> label="Rodzaj czasownika" value={vtype} onChange={(v) => setState((s) => ({ ...s, vtype: v }))}
                                 options={[
                                   { value: "t", label: "przech.", title: "wymaga dopełnienia bliższego (S V O)" },
                                   { value: "i", label: "nieprzech.", title: "bez dopełnienia (S V)" },
                                   { value: "r", label: "zwrotny", title: "z zaimkiem zwrotnym (se)" },
                                 ]} />
          </>
        ))}
        {card("O", withObject
          ? <PhraseWords role="O" lex={lex} phrase={object} imperative={false} onChange={setObject} />
          : <p className="word-card-empty">Czasownik {vtype === "r" ? "zwrotny" : "nieprzechodni"} nie ma dopełnienia bliższego. Ustaw „przech.” przy czasowniku, żeby je dodać.</p>,
        withObject)}
      </div>
    </section>
  );

  return (
    <div className="view">
      <header className="view-head">
        <p className="crumbs"><span>Generator</span><span aria-hidden="true">/</span><strong>Bieżące zdanie</strong></p>
        <div className="actions">
          <span className="notice" role="status">{notice}</span>
          <button type="button" className="button" onClick={() => copy(location.href, "Skopiowano link")}>
            <Link2 size={15} strokeWidth={1.75} aria-hidden="true" /><span className="button-label">Link</span>
          </button>
          <button type="button" className="button" disabled={!sentence} onClick={() => sentence && copy(sentence.text, "Skopiowano zdanie")}>
            <Copy size={15} strokeWidth={1.75} aria-hidden="true" /><span className="button-label">Kopiuj</span><kbd>C</kbd>
          </button>
          <button type="button" className="button" disabled={!sentence} onClick={save}>
            <Bookmark size={15} strokeWidth={1.75} aria-hidden="true" /><span className="button-label">Zapisz</span><kbd>S</kbd>
          </button>
          <button type="button" className="button primary" disabled={randomizing} onClick={randomize}>
            <Shuffle size={15} strokeWidth={1.75} aria-hidden="true" />Losuj<kbd>R</kbd>
          </button>
        </div>
      </header>

      <div className="generator">
        <main className="generator-main">
          <p className="eyebrow">Hiszpański · kliknij słowo, żeby zmienić jego formę</p>
          <div aria-live="polite">
            {determinerError ? (
              <div className="status" role="alert">
                <p className="status-title">Nie udało się pobrać listy określników</p>
                <p>{determinerError}</p>
                <button type="button" className="button" onClick={() => setDeterminerRetry((n) => n + 1)}>Spróbuj ponownie</button>
              </div>
            ) : error ? (
              <div className="status" role="alert">
                <p className="status-title">Tego zdania nie da się zbudować</p>
                <p>{error}</p>
              </div>
            ) : sentence ? (
              <SentenceView sentence={sentence} selection={selection} onSelect={select} />
            ) : <Placeholder lines={1} label="Budowanie zdania" />}
          </div>

          {sentenceBar}
          {words}

          {sentence && (
            <>
              <div className="generator-grid">
                <section aria-labelledby="parse-title">
                  <h2 id="parse-title" className="section-title">Rozbiór</h2>
                  <ParseList sentence={sentence} selection={selection} onSelect={select} />
                </section>
                <section aria-labelledby="rules-title">
                  <h2 id="rules-title" className="section-title">Zastosowane reguły</h2>
                  <ol className="rules">
                    {sentence.notes.map((n, i) => (
                      <li key={`${i}:${n}`} data-role={role} data-match={notes.includes(n) || undefined}>
                        <span className="rule-number">{String(i + 1).padStart(2, "0")}</span>
                        <span>{renderNote(n)}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
              <section aria-labelledby="tree-title" className="tree-section">
                <h2 id="tree-title" className="section-title">Drzewo składniowe</h2>
                <SyntaxTree sentence={sentence} />
              </section>
            </>
          )}
        </main>

        <Inspector role={role} token={token} notes={notes} editor={editor} verb={predicate.verb}
                   tense={imperative ? "presente" : predicate.tense} person={subjectPerson(lex, subject)}
                   open={sheetOpen} onClose={() => setSheetOpen(false)} />
        {sheetOpen && <button type="button" className="sheet-backdrop" aria-label="Zamknij szczegóły" onClick={() => setSheetOpen(false)} />}
      </div>
      <p className="visually-hidden" aria-live="polite">Zaznaczono: {ROLE_NAMES[role]}{token ? `, ${token.t}` : ""}</p>
    </div>
  );
}
