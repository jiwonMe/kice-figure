import type { Constant } from '../../src/math/motion/constants'

/** Show a small neighbourhood so repeated numbers can be distinguished. */
export function ConstantExpression({ item }: { item: Constant }) {
  const { start, expr, text } = item
  const end = start + text.length
  return (
    <code>
      {start > 12 && '…'}
      {expr.slice(Math.max(0, start - 12), start)}
      <b>{text}</b>
      {expr.slice(end, end + 12)}
      {expr.length > end + 12 && '…'}
    </code>
  )
}
