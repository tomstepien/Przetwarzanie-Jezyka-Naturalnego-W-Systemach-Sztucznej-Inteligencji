import type { KohonenResults } from "../api";

export type Noun = KohonenResults["nouns"][number];
export type Neuron = KohonenResults["neurons"][number];

export interface Model {
  data: KohonenResults;
  neuronById: Map<number, Neuron>;
  members: Map<number, Noun[]>;
  nounByName: Map<string, Noun>;
  verbGloss: (verb: string) => string;
}

export function buildModel(data: KohonenResults): Model {
  const members = new Map<number, Noun[]>(data.neurons.map((n) => [n.id, []]));
  for (const noun of data.nouns) members.get(noun.neuron)?.push(noun);
  members.forEach((list) => list.sort((a, b) => b.activation - a.activation));
  const verbGlosses = data.verb_glosses ?? {};
  return {
    data,
    neuronById: new Map(data.neurons.map((n) => [n.id, n])),
    members,
    nounByName: new Map(data.nouns.map((n) => [n.noun, n])),
    verbGloss: (verb) => verbGlosses[verb] ?? "",
  };
}

export const topVerbs = (neuron: Neuron, n = 3) => neuron.top_verbs.slice(0, n).map((v) => v.verb).join(", ");
