import type { ReactNode } from "react";

export function renderNote(note: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /<(b|i)>(.*?)<\/\1>/gs;
  let last = 0;
  for (const match of note.matchAll(pattern)) {
    if (match.index > last) parts.push(note.slice(last, match.index));
    const [, tag, inner] = match;
    const children = renderNote(inner);
    parts.push(tag === "b" ? <strong key={match.index}>{children}</strong> : <em key={match.index} lang="es">{children}</em>);
    last = match.index + match[0].length;
  }
  if (last < note.length) parts.push(note.slice(last));
  return parts;
}
