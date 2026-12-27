import { useEffect, useMemo, useState } from "react";
import { useKohonen } from "../lib/data";
import { formatNumber } from "../lib/text";
import Combobox from "../ui/Combobox";
import { BackendError, Placeholder } from "../ui/Status";
import Details from "./Details";
import NounMap from "./NounMap";

export default function KohonenView({ noun: initialNoun }: { noun: string | null }) {
  const { data: model, error, retry } = useKohonen();
  const [neuron, setNeuron] = useState<number | null>(null);
  const [noun, setNoun] = useState<string | null>(null);

  useEffect(() => {
    if (!model || !initialNoun) return;
    const entry = model.nounByName.get(initialNoun);
    if (entry) {
      setNoun(entry.noun);
      setNeuron(entry.neuron);
    }
  }, [model, initialNoun]);

  const searchOptions = useMemo(() => {
    if (!model) return [];
    return [...model.data.nouns]
      .sort((a, b) => a.noun.localeCompare(b.noun, "es"))
      .map((n) => ({ value: n.noun, label: n.noun, hint: n.gloss ?? undefined, marks: [`kat. ${n.neuron}`] }));
  }, [model]);

  const categories = useMemo(() => (model ? [...model.data.neurons].sort((a, b) => b.size - a.size || a.id - b.id) : []), [model]);

  if (error) return <BackendError message={error} onRetry={retry} />;
  if (!model) return <div className="view"><Placeholder lines={5} label="Ładowanie wyników sieci Kohonena" /></div>;

  const { stats } = model.data;
  const selectNoun = (name: string | null) => {
    setNoun(name);
    setNeuron(name ? model.nounByName.get(name)?.neuron ?? null : null);
  };
  const selectNeuron = (id: number) => {
    setNeuron(id);
    setNoun(null);
  };
  const current = neuron !== null ? model.neuronById.get(neuron) : undefined;

  return (
    <div className="view">
      <header className="view-head">
        <p className="crumbs">
          <span>Kategorie</span><span aria-hidden="true">/</span>
          <strong>{current ? `Kategoria ${current.id}` : "Wszystkie"}</strong>
          {current && <span lang="es">· {current.top_verbs.slice(0, 3).map((v) => v.verb).join(" · ")}</span>}
        </p>
        <p className="head-stats">
          {stats.nouns_trained} rzeczowników · {stats.verbs} czasowników · {formatNumber(stats.pairs)} kolokacji · {stats.neurons} kategorii
        </p>
      </header>

      <div className="kohonen">
        <nav className="category-list" aria-label="Kategorie">
          <p className="panel-title">Kategorie wg liczby słów</p>
          <ul>
            {categories.map((n) => (
              <li key={n.id}>
                <button type="button" aria-pressed={neuron === n.id} onClick={() => selectNeuron(n.id)}>
                  <span className="category-id">{n.id}</span>
                  <span className="category-verbs" lang="es">{n.top_verbs.slice(0, 3).map((v) => v.verb).join(" · ")}</span>
                  <span className="category-size">{n.size}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section className="map-area" aria-labelledby="map-title">
          <h2 id="map-title" className="visually-hidden">Mapa rzeczowników</h2>
          <div className="map-tools">
            <Combobox label="Szukaj rzeczownika" searchable lang="es" value={noun ?? ""}
                      placeholder="Szukaj po hiszpańsku lub po polsku, np. dinero, ból"
                      options={searchOptions} onChange={(v) => selectNoun(v)} />
            {neuron !== null && <button type="button" className="text-button" onClick={() => selectNoun(null)}>Wyczyść wybór</button>}
          </div>
          <NounMap model={model} noun={noun} neuron={neuron} onSelect={selectNoun} />
          <p className="caption">
            Rzut t-SNE: rzeczowniki o podobnych kolokacjach leżą blisko siebie. Przeciągnij, żeby przesunąć; Ctrl + kółko albo przyciski przybliżają.
          </p>
        </section>

        <Details model={model} noun={noun} neuron={neuron} onNoun={selectNoun} />
      </div>
    </div>
  );
}
