import type { Role, Token } from "../api";
import { fold } from "./text";

export function lemmaOf(token: Token): string {
  return token.info.split(" — ")[0].trim();
}

const NO_GLOSS = new Set(["participio", "gerundio", "bezokolicznik"]);
const GLOSSED = /^(N|Adj|Pron|V|Cl·O)/;

export function glossOf(token: Token): string {
  if (!GLOSSED.test(token.tag)) return "";
  const match = token.info.match(/^[^—]+—\s*([^·]+)/);
  const gloss = match ? match[1].trim() : "";
  return NO_GLOSS.has(gloss) ? "" : gloss;
}

const ROLE_WORDS: Record<Role, RegExp> = {
  S: /podmiot/i,
  V: /orzeczeni|czasownik|przeczeni|pytanie|rozkazując/i,
  O: /dopełnieni/i,
};

export function noteMatches(note: string, role: Role, token: Token | undefined): boolean {
  if (token) {
    const bold = [...note.matchAll(/<b>(.*?)<\/b>/g)].map((m) => fold(m[1]));
    const word = fold(token.t);
    const lemma = fold(lemmaOf(token));
    if (bold.some((b) => b === word || b === lemma)) return true;
  }
  return ROLE_WORDS[role].test(note);
}

export function splitForm(infinitive: string, tense: string, form: string | null, irregular: boolean): [string, string] | null {
  if (!form || irregular) return null;
  const base = infinitive.endsWith("se") ? infinitive.slice(0, -2) : infinitive;
  const stem = tense === "futuro" || tense === "condicional" ? base : base.slice(0, -2);
  return form.startsWith(stem) && form.length > stem.length ? [stem, form.slice(stem.length)] : null;
}
