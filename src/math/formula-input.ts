import { t } from '../i18n/index.js';
/** Insert an independent parameter without splitting a number, an existing
 * substitution or a function identifier. Parentheses keep negative values
 * well defined under powers. A typed multiplication remains a single '*'. */
export function insertVariable(expr: string, variable: string, from: number, to: number) {
  if (!/^[a-zA-Z_]\w*$/.test(variable)) throw Error(t('변수 이름을 확인하세요.'));
  let start = Math.max(0, Math.min(from, expr.length)),
    end = Math.max(start, Math.min(to, expr.length));
  const prefix = expr.match(/^\s*(?:[yf]|[a-zA-Z_]\w*\(x\))\s*=\s*/)?.[0].length ?? 0;
  if (start < prefix) {
    start = prefix;
    end = Math.max(end, start);
  }
  for (const m of expr.matchAll(/\$\{[^{}]*\}|[A-Za-z_]\w*|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/g)) {
    const pos = m.index,
      limit = pos + m[0].length;
    if (start === end && start === limit && /^[A-Za-z_]/.test(m[0]) && /^\s*\(/.test(expr.slice(limit))) {
      start = end = pos;
      break;
    }
    if (start === end && pos < start && start < limit) {
      if (/^[A-Za-z_]/.test(m[0])) {
        start = end = pos;
        break;
      }
      start = pos;
      end = limit;
      break;
    }
    // A drag can end in the middle of a name or a numeric literal.
    // Replacing a fraction of "1.67" would silently introduce new factors.
    if (start < end && start < limit && end > pos) {
      start = Math.min(start, pos);
      end = Math.max(end, limit);
    }
  }
  const left = expr.slice(0, start),
    right = expr.slice(end);
  const before = /[\w.)}π]\s*$/.test(left) ? "*" : "";
  const after = /^\s*[\w.($π]/.test(right) ? "*" : "";
  const inserted = before + "(${" + variable + "})";
  return {expr: left + inserted + after + right, cursor: left.length + inserted.length};
}
