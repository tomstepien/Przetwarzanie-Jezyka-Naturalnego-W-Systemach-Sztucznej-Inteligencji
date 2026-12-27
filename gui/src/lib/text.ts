export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function plainLabel(label: string): string {
  return label.replace(/^[^\p{L}]+/u, "");
}

export function splitLabel(label: string): { name: string; description?: string } {
  const [name, description] = label.split(" — ");
  return { name, description };
}

export const formatNumber = (n: number) => n.toLocaleString("pl-PL");
