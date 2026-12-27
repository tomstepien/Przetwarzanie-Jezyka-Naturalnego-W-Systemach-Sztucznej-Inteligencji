import type { Role, Sentence } from "../api";
import { ROLE_NAMES } from "./roles";

const Y = { root: 16, group: 64, tag: 112, word: 150 };
const HEIGHT = 164;
const GAP = 12;
const GROUP_GAP = 32;

const wordWidth = (text: string) => text.length * 8.4 + 8;
const tagWidth = (text: string) => text.length * 6.6 + 8;

export default function SyntaxTree({ sentence }: { sentence: Sentence }) {
  const groups: { role: Role; x: number; leaves: { x: number; tag: string; word: string; hidden: boolean }[] }[] = [];
  let x = 4;
  for (const g of sentence.groups) {
    const label = `${g.role} · ${ROLE_NAMES[g.role]}`;
    const widths = g.tokens.map((t) => Math.max(wordWidth(t.t), tagWidth(t.tag), 36));
    const total = widths.reduce((a, b) => a + b, 0) + GAP * (g.tokens.length - 1);
    const block = Math.max(total, label.length * 7.2);
    let lx = x + (block - total) / 2;
    const leaves = g.tokens.map((t, i) => {
      const cx = lx + widths[i] / 2;
      lx += widths[i] + GAP;
      return { x: cx, tag: t.hidden ? "∅" : t.tag, word: t.t, hidden: t.hidden };
    });
    groups.push({ role: g.role, x: x + block / 2, leaves });
    x += block + GROUP_GAP;
  }
  const width = x - GROUP_GAP + 4;
  const rootX = (groups[0].x + groups[groups.length - 1].x) / 2;
  const elbow = (x1: number, y1: number, x2: number, y2: number) => {
    const mid = (y1 + y2) / 2;
    return `M${x1.toFixed(1)} ${y1}V${mid}H${x2.toFixed(1)}V${y2}`;
  };

  return (
    <div className="tree-scroll">
      <svg key={sentence.text} className="tree" viewBox={`0 0 ${width.toFixed(0)} ${HEIGHT}`} role="img"
           style={{ maxWidth: width * 1.3, minWidth: Math.min(width, Math.max(280, width * 0.8)) }}
           aria-label={`Drzewo składniowe zdania: ${sentence.text}`}>
        <g className="tree-lines" fill="none">
          {groups.map((g) => <path key={g.role} d={elbow(rootX, Y.root + 8, g.x, Y.group - 14)} />)}
          {groups.flatMap((g) => g.leaves.map((l, i) => (
            <path key={`${g.role}${i}`} d={elbow(g.x, Y.group + 8, l.x, Y.tag - 14)} />
          )))}
          {groups.flatMap((g) => g.leaves.map((l, i) => (
            <path key={`${g.role}${i}w`} className="tree-dash" d={`M${l.x.toFixed(1)} ${Y.tag + 7}V${Y.word - 16}`} />
          )))}
        </g>
        <text className="tree-root" x={rootX} y={Y.root} textAnchor="middle">Zdanie</text>
        {groups.map((g) => (
          <g key={g.role}>
            <text className="tree-group" data-role={g.role} x={g.x} y={Y.group} textAnchor="middle">
              {g.role} · {ROLE_NAMES[g.role]}
            </text>
            {g.leaves.map((l, i) => (
              <g key={i} opacity={l.hidden ? 0.5 : 1}>
                <text className="tree-tag" x={l.x} y={Y.tag} textAnchor="middle">{l.tag}</text>
                <text className="tree-word" x={l.x} y={Y.word} textAnchor="middle" lang="es">{l.word}</text>
              </g>
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
