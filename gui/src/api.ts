export type Role = "S" | "V" | "O";
export type VerbType = "t" | "i" | "r";

export interface Option {
  value: string;
  label: string;
}

export interface Lexicon {
  nouns: { value: string; gloss: string; gender: "m" | "f"; person: boolean; uncountable: boolean }[];
  adjectives: { value: string; gloss: string }[];
  determiners: { value: string; label: string; forms: string[] }[];
  pronouns: { value: string; form: string; gloss: string; person: number; obj: string; obj_gloss: string }[];
  verbs: { value: string; gloss: string; types: string; irregular: boolean; reflexive: boolean }[];
  tenses: Option[];
  forms: Option[];
  imperative_persons: string[];
  verb_types: Record<VerbType, string>;
}

export interface Phrase {
  kind: "np" | "pronoun";
  determiner: string;
  noun: string;
  number: "sg" | "pl";
  adjective: string | null;
  pronoun: string;
  drop: boolean;
}

export interface Predicate {
  verb: string;
  tense: string;
  form: string;
  attach: boolean;
}

export interface Token {
  t: string;
  tag: string;
  info: string;
  hidden: boolean;
}

export interface Sentence {
  text: string;
  opening: string;
  closing: string;
  groups: { role: Role; tokens: Token[] }[];
  notes: string[];
}

export interface RandomSentence {
  vtype: VerbType;
  subject: Phrase;
  predicate: Predicate;
  direct_object: Phrase;
}

export interface Conjugation {
  infinitive: string;
  gloss: string;
  participle: string;
  gerund: string;
  irregular: boolean;
  tenses: [string, string][];
  rows: { person: string; forms: Record<string, string | null> }[];
}

export interface KohonenResults {
  stats: { words: number; pairs: number; nouns: number; nouns_trained: number; verbs: number;
           neurons: number; epochs: number; density: number };
  verbs: string[];
  verb_glosses?: Record<string, string>;
  neurons: { id: number; size: number; top_verbs: { verb: string; weight: number }[]; x: number; y: number }[];
  nouns: { noun: string; gloss?: string | null; neuron: number; activation: number; x: number; y: number;
           collocations: { verb: string; count: number }[] }[];
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ApiError("Brak połączenia z backendem", 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof body.detail === "string" ? body.detail : `Błąd serwera (${res.status})`;
    throw new ApiError(detail, res.status);
  }
  return body as T;
}

export const api = {
  lexicon: () => request<Lexicon>("/api/lexicon"),
  determiners: (role: "S" | "O", number: string, noun: string) =>
    request<{ allowed: string[] }>(`/api/determiners?${new URLSearchParams({ role, number, noun })}`),
  sentence: (subject: Phrase, predicate: Predicate, direct_object: Phrase | null) =>
    request<Sentence>("/api/sentence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, predicate, direct_object }),
    }),
  random: () => request<RandomSentence>("/api/random"),
  conjugation: (verb: string) => request<Conjugation>(`/api/conjugation/${encodeURIComponent(verb)}`),
  kohonen: () => request<KohonenResults>("/api/kohonen"),
};
