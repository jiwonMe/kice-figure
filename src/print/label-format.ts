/** Fraction operands allow the same braced scripts as the label toolbar,
 * e.g. \frac{v_{A}}{10^{−3}}. A bare brace cannot consume the next operand. */
const term = String.raw`(?:[^{}\n]|[_^]\{[^{}\n]+\})`;
export function fractionsInLabel(allowEmpty = false) {
  const body = "(" + term + (allowEmpty ? "*" : "+") + ")";
  return new RegExp("\\\\frac\\{" + body + "\\}\\{" + body + "\\}", "gu");
}

/** A replacement and the next selection, in UTF-16 like a textarea. */
export type LabelStyle = "italic" | "sub" | "sup" | "fraction" | "vector";
export type LabelSpan = {start: number; end: number};
export function formatSelection(value: string, {start, end}: LabelSpan, style: LabelStyle) {
  const [open, close, example] = {
    italic: ["*", "*", "x"],
    sub: ["_{", "}", "1"],
    sup: ["^{", "}", "2"],
    vector: ["\\vec{", "}", "v"],
    fraction: ["\\frac{", "}{b}", "a"],
  }[style];
  const selected = value.slice(start, end);
  const replace = (a: number, b: number, text: string, offset: number, n = 0) => ({
    value: value.slice(0, a) + text + value.slice(b),
    start: a + offset,
    end: a + offset + n,
  });
  // Both selecting a rendered token's source and selecting just its
  // argument should allow a second click to remove the decoration.
  if (style !== "fraction") {
    if (selected.startsWith(open) && selected.endsWith(close) && selected.length > open.length + close.length) {
      const inner = selected.slice(open.length, -close.length);
      return replace(start, end, inner, 0, inner.length);
    }
    if (value.slice(0, start).endsWith(open) && value.slice(end).startsWith(close))
      return replace(start - open.length, end + close.length, selected, 0, selected.length);
  }
  const content = selected || example;
  if (style === "fraction" && selected) {
    const split = /^((?:[^/{}\n]|[_^]\{[^/{}\n]+\})+)\/((?:[^/{}\n]|[_^]\{[^/{}\n]+\})+)$/u.exec(selected);
    if (split) {
      const text = open + split[1] + "}{" + split[2] + "}";
      return replace(start, end, text, text.length);
    }
    const text = open + content + close;
    return replace(start, end, text, text.length - 2, 1);
  }
  return replace(start, end, open + content + close, open.length, content.length);
}

/** Tab through an existing fraction's operands without changing plain-text Tab. */
export function nextOperand(value: string, {start, end}: LabelSpan, reverse = false): LabelSpan | undefined {
  for (const m of value.matchAll(fractionsInLabel(true))) {
    const a = m.index! + 6,
      b = a + m[1].length,
      c = b + 2,
      d = c + m[2].length;
    if (start < a || end > d + 1) continue;
    if (reverse && start >= c) return {start: a, end: b};
    if (!reverse && end <= b) return {start: c, end: d};
    if (!reverse && start >= c && end <= d) return {start: d + 1, end: d + 1};
  }
}
