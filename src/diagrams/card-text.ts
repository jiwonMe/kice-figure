type Fragment = "blank" | "underline";
const spans = /\[\[[^\]\n]*\]\]|__[^\n]+?__/gu;
const words = (s: string) => s.match(/\s+|\S+/gu) ?? [];
export function* cardTokens(line: string) {
  let i = 0;
  for (const match of line.matchAll(spans)) {
    for (const text of words(line.slice(i, match.index))) yield {text, blank: false, underline: false};
    const raw = match[0],
      text = raw.slice(2, -2);
    if (raw.startsWith("[[")) yield {text: text.trim(), blank: true, underline: false};
    else for (const t of words(text)) yield {text: t, blank: false, underline: true};
    i = match.index + raw.length;
  }
  for (const text of words(line.slice(i))) yield {text, blank: false, underline: false};
}
// DOM textarea offsets are UTF-16 offsets. Leave a selected answer editable
// after applying, removing or changing its decoration.
export function formatCardText(source: string, start: number, end: number, kind: Fragment) {
  const [left, right, placeholder] = kind === "blank" ? ["[[", "]]", "(가)"] : ["__", "__", "단서"];
  let a = start,
    b = end,
    remove = false;
  for (const match of source.matchAll(spans)) {
    const inside = match.index + 2,
      finish = match.index + match[0].length - 2;
    if ((a >= inside && b <= finish) || (a === inside - 2 && b === finish + 2)) {
      a = inside - 2;
      b = finish + 2;
      remove = match[0].startsWith(left);
      break;
    }
  }
  const selected = source.slice(a, b).replace(spans, (s) => s.slice(2, -2)) || placeholder;
  const data = remove
    ? selected
    : selected
        .split("\n")
        .map((line) => (line ? left + line + right : ""))
        .join("\n");
  const skip = remove ? 0 : 2;
  return {text: source.slice(0, a) + data + source.slice(b), start: a + skip, end: a + data.length - skip};
}
