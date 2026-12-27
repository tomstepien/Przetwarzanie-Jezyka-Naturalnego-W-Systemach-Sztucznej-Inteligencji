import type { Lexicon, Phrase, Predicate, VerbType } from "../api";

export interface BuilderState {
  subject: Phrase;
  vtype: VerbType;
  predicate: Predicate;
  object: Phrase;
}

export const DEFAULT_STATE: BuilderState = {
  subject: { kind: "np", determiner: "def", noun: "niño", number: "sg", adjective: null, pronoun: "yo", drop: false },
  vtype: "t",
  predicate: { verb: "comer", tense: "presente", form: "affirmative", attach: false },
  object: { kind: "np", determiner: "indef", noun: "manzana", number: "sg", adjective: null, pronoun: "el", drop: false },
};

const encodePhrase = (p: Phrase) =>
  [p.kind, p.determiner, p.noun, p.number, p.adjective ?? "", p.pronoun, p.drop ? 1 : 0].join(".");

function decodePhrase(raw: string | null, fallback: Phrase): Phrase {
  const f = raw?.split(".");
  if (!f || f.length !== 7) return fallback;
  return {
    kind: f[0] === "pronoun" ? "pronoun" : "np",
    determiner: f[1],
    noun: f[2],
    number: f[3] === "pl" ? "pl" : "sg",
    adjective: f[4] || null,
    pronoun: f[5],
    drop: f[6] === "1",
  };
}

export function encodeState(s: BuilderState): string {
  const { verb, tense, form, attach } = s.predicate;
  return new URLSearchParams({
    s: encodePhrase(s.subject),
    v: [s.vtype, verb, tense, form, attach ? 1 : 0].join("."),
    o: encodePhrase(s.object),
  }).toString();
}

export function decodeState(query: string): BuilderState {
  const q = new URLSearchParams(query);
  const v = q.get("v")?.split(".");
  const d = DEFAULT_STATE;
  return {
    subject: decodePhrase(q.get("s"), d.subject),
    object: decodePhrase(q.get("o"), d.object),
    vtype: v && v.length === 5 && (v[0] === "i" || v[0] === "r") ? v[0] : "t",
    predicate: v && v.length === 5 ? { verb: v[1], tense: v[2], form: v[3], attach: v[4] === "1" } : d.predicate,
  };
}

export function sanitizeState(s: BuilderState, lex: Lexicon): BuilderState {
  const has = (list: { value: string }[], value: string) => list.some((x) => x.value === value);
  const phrase = (p: Phrase, fallback: Phrase): Phrase => ({
    ...p,
    determiner: has(lex.determiners, p.determiner) ? p.determiner : fallback.determiner,
    noun: has(lex.nouns, p.noun) ? p.noun : fallback.noun,
    adjective: p.adjective && has(lex.adjectives, p.adjective) ? p.adjective : null,
    pronoun: has(lex.pronouns, p.pronoun) ? p.pronoun : fallback.pronoun,
  });
  const d = DEFAULT_STATE;
  const verb = lex.verbs.find((x) => x.value === s.predicate.verb && x.types.includes(s.vtype));
  return {
    subject: phrase(s.subject, d.subject),
    object: phrase(s.object, d.object),
    vtype: s.vtype,
    predicate: {
      verb: verb ? verb.value : lex.verbs.find((x) => x.types.includes(s.vtype))!.value,
      tense: has(lex.tenses, s.predicate.tense) ? s.predicate.tense : d.predicate.tense,
      form: has(lex.forms, s.predicate.form) ? s.predicate.form : d.predicate.form,
      attach: s.predicate.attach,
    },
  };
}
