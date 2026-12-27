import { topVerbs, type Model } from "./model";

interface Props {
  model: Model;
  noun: string | null;
  neuron: number | null;
  onNoun: (noun: string) => void;
}

const EXAMPLES = ["dinero", "dolor", "felicidad", "novela", "torneo", "idioma"];
const FEW_COLLOCATIONS = 6;

const decimal = (n: number) => n.toFixed(2).replace(".", ",");

function Bars({ rows }: { rows: { label: string; gloss: string; value: number; text: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1e-9);
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="bar-label"><span lang="es">{r.label}</span>{r.gloss && <span className="gloss" lang="pl">{r.gloss}</span>}</span>
          <span className="bar"><span style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }} /></span>
          <span className="bar-value">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

export default function Details({ model, noun, neuron, onNoun }: Props) {
  if (neuron === null) {
    return (
      <aside className="details" aria-label="Szczegóły">
        <h2 className="details-title">Szczegóły</h2>
        <p className="muted">Wybierz kategorię z listy, rzeczownik na mapie albo w wyszukiwarce.</p>
        <p className="muted">Na przykład:</p>
        <ul className="chips" lang="es">
          {EXAMPLES.filter((n) => model.nounByName.has(n)).map((n) => (
            <li key={n}><button type="button" className="chip" onClick={() => onNoun(n)}>{n}</button></li>
          ))}
        </ul>
      </aside>
    );
  }
  const category = model.neuronById.get(neuron)!;
  const members = model.members.get(neuron) ?? [];
  const selected = noun ? model.nounByName.get(noun) : undefined;
  const total = selected?.collocations.reduce((s, c) => s + c.count, 0) ?? 0;
  const positions = new Map<string, number>();
  for (const m of members) positions.set(`${m.x}|${m.y}`, (positions.get(`${m.x}|${m.y}`) ?? 0) + 1);
  const stacked = Math.max(0, ...positions.values());

  return (
    <aside className="details" aria-label="Szczegóły" aria-live="polite">
      {selected ? (
        <>
          <p className="details-kicker">Rzeczownik · kategoria {neuron}</p>
          <h2 className="details-title" lang="es">{selected.noun}</h2>
          {selected.gloss && <p className="details-gloss" lang="pl">{selected.gloss}</p>}
          <ul className="badges">
            <li>dopasowanie {decimal(selected.activation)}</li>
            {total < FEW_COLLOCATIONS && <li data-tone="warn">mało danych: {total} kolokacji</li>}
          </ul>
          <h3>Kolokacje w korpusie</h3>
          <Bars rows={selected.collocations.slice(0, 8).map((c) => ({ label: c.verb, gloss: model.verbGloss(c.verb), value: c.count, text: `${c.count}×` }))} />
        </>
      ) : (
        <>
          <p className="details-kicker">Kategoria {neuron} · {category.size} rzeczowników</p>
          <h2 className="details-title" lang="es">{topVerbs(category, 3).replace(/, /g, " · ")}</h2>
          <p className="details-gloss">{category.top_verbs.slice(0, 3).map((v) => model.verbGloss(v.verb)).filter(Boolean).join(" · ")}</p>
        </>
      )}
      <h3>Wagi czasowników kategorii {neuron}</h3>
      <Bars rows={category.top_verbs.map((v) => ({ label: v.verb, gloss: model.verbGloss(v.verb), value: v.weight, text: decimal(v.weight) }))} />
      <h3>Rzeczowniki kategorii <span className="count">{category.size}</span></h3>
      <ul className="members">
        {members.map((m) => (
          <li key={m.noun}>
            <button type="button" aria-pressed={m.noun === noun} onClick={() => onNoun(m.noun)}>
              <span lang="es">{m.noun}</span>
              {m.gloss && <span className="gloss" lang="pl">{m.gloss}</span>}
              <span className="member-score">{decimal(m.activation)}</span>
            </button>
          </li>
        ))}
      </ul>
      {stacked > 1 && (
        <p className="callout">{stacked} rzeczowników tej kategorii ma identyczny wektor kolokacji, więc na mapie leżą w jednym punkcie.</p>
      )}
    </aside>
  );
}
