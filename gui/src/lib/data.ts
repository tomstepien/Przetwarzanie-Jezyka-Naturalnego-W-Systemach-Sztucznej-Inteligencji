import { useCallback, useEffect, useState } from "react";
import { api, type Conjugation, type Lexicon } from "../api";
import { buildModel, type Model } from "../kohonen/model";

function cached<T>(load: () => Promise<T>) {
  let promise: Promise<T> | null = null;
  return {
    get: () => (promise ??= load().catch((e) => {
      promise = null;
      throw e;
    })),
  };
}

const lexicon = cached(api.lexicon);
const kohonen = cached(() => api.kohonen().then(buildModel));
const conjugations = new Map<string, Promise<Conjugation>>();

export function loadConjugation(verb: string): Promise<Conjugation> {
  let p = conjugations.get(verb);
  if (!p) {
    p = api.conjugation(verb).catch((e) => {
      conjugations.delete(verb);
      throw e;
    });
    conjugations.set(verb, p);
  }
  return p;
}

export interface Resource<T> {
  data: T | null;
  error: string | null;
  retry: () => void;
}

function useResource<T>(get: () => Promise<T>, key: string): Resource<T> {
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null }>({ key, data: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    get()
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((e: Error) => alive && setState({ key, data: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [key, attempt]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const current = state.key === key;
  return { data: current ? state.data : null, error: current ? state.error : null, retry };
}

export const useLexicon = () => useResource<Lexicon>(lexicon.get, "lexicon");
export const useKohonen = () => useResource<Model>(kohonen.get, "kohonen");
export const useConjugation = (verb: string) => useResource<Conjugation>(() => loadConjugation(verb), verb);
