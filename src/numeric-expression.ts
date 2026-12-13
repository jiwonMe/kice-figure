/**
 * Small arithmetic grammar for dimensional input. Limit length to keep even
 * deeply nested parentheses cheap and reject invalid intermediate values.
 */
export function numericExpression(raw: string): number | undefined {
  if (raw.length > 128) return;
  const text = raw.normalize("NFKC").trim().replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-");
  let i = 0;
  const eat = (token: string) => {
    while (i < text.length && /\s/.test(text[i])) i++;
    if (text[i] !== token) return false;
    i++;
    return true;
  };
  const factor = (): number => {
    if (eat("-")) return -factor();
    if (eat("+")) return factor();
    if (eat("(")) {
      const n = sum();
      return eat(")") ? n : NaN;
    }
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i.exec(text.slice(i));
    if (!match) return NaN;
    i += match[0].length;
    return Number(match[0]);
  };
  const product = () => {
    let n = factor();
    while (true) {
      if (eat("*")) n *= factor();
      else if (eat("/")) n /= factor();
      else return n;
      if (!Number.isFinite(n)) return NaN;
    }
  };
  const sum = () => {
    let n = product();
    while (true) {
      if (eat("+")) n += product();
      else if (eat("-")) n -= product();
      else return n;
    }
  };
  const result = sum();
  return i === text.length && Number.isFinite(result) ? result : undefined;
}
