import { t } from '../../../src/i18n/index'
import { useMemo, useState } from 'react'
import { Trash2, Check, ArrowRightLeft } from 'lucide-react'
import { availableRelations, editableOrder, addRelation, removeRelation } from '../../../src/math/relations/edit'
import { describeRelation, titles, type Relation, type RelationKind } from '../../../src/math/relations/spec'
import { numericExpression } from '../../../src/workspace/numeric-expression'
import { useMathProposal } from '../useMathProposal'
import type { Output } from '../math-runtime'
import type { RelationProps } from './RelationAction'
import { RelationIcon } from './RelationIcon'

function initialAngle(output: Output, ids: string[]) {
  const [a, v, b] = ids.map((k) => output.inspection.points[k])
  if (!a || !v || !b) return '60'
  const cross = (a.x - v.x) * (b.y - v.y) - (a.y - v.y) * (b.x - v.x)
  const dot = (a.x - v.x) * (b.x - v.x) + (a.y - v.y) * (b.y - v.y)
  return String(+((Math.atan2(Math.abs(cross), dot) * 180) / Math.PI).toFixed(6))
}
export function RelationForm({
  state,
  ids,
  source,
  output,
  mark,
  preview,
  apply,
  current,
}: RelationProps & { current?: Relation }) {
  const [order, reorder] = useState(() => (current ? editableOrder(current.ids) : ids))
  const [slot, pick] = useState<number>()
  const types = availableRelations(order.length)
  const [kind, choose] = useState<RelationKind>(current?.kind ?? types[0])
  const [degree, angle] = useState(() =>
    current?.kind === 'FixedAngle'
      ? String(+((current.value * 180) / Math.PI).toFixed(7))
      : initialAngle(output, order),
  )
  const f = current?.row.fields
  const [n, first] = useState(f?.n ?? f?.r ?? '2')
  const [m, last] = useState(f?.m ?? '1')
  const trial = useMemo(() => {
    try {
      const { dsl, item } = addRelation(
        source,
        {
          kind,
          ids: order,
          degrees: numericExpression(degree),
          ratio: [numericExpression(n) ?? NaN, numericExpression(m) ?? NaN],
        },
        current?.row.id,
      )
      const same =
        !!current &&
        item.kind === current.kind &&
        item.ids.join() === current.ids.join() &&
        Math.abs(current.value - item.value) < 1e-9
      return { item, ...(!same && { edit: { dsl, ids } }) }
    } catch (e) {
      return { item: undefined, edit: undefined, problem: (e as Error).message }
    }
  }, [kind, degree, n, m, order, source, current])
  const { pending, next, error, clipped } = useMathProposal(
    mark,
    trial.edit,
    preview,
    (e) => (e instanceof Error ? e.message.replace(/^\d+행 · \w+ · /, '') : t('이 조건을 만족할 수 없습니다.')),
    false,
    true,
  )
  const problem = trial.problem || (!clipped && error)
  const swap = (i: number, j: number) => {
    const a = order.slice()
    if (j < 0 || j >= a.length) return
    ;[a[i], a[j]] = [a[j], a[i]]
    pick(undefined)
    reorder(a)
  }
  function save(dsl: string) {
    state.set(false)
    apply(dsl, [...new Set([...(current?.ids ?? []), ...order])])
  }
  return (
    <form
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault()
        if (next) save(next.dsl)
      }}
    >
      <div className="mc-rel-order" role="group" aria-label={t('조건의 점 순서')}>
        {order.map((id, i) => (
          <button
            type="button"
            key={i}
            data-bound={trial.item?.target === id || undefined}
            aria-pressed={slot === i}
            aria-label={t('{0}번째 점 {1}', i + 1, id)}
            data-ui-hint="" aria-description={t('두 점을 차례로 눌러 순서 바꾸기')}
            onClick={() => (slot == null ? pick(i) : swap(i, slot))}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                swap(i, i + (e.key === 'ArrowRight' ? 1 : -1))
              }
            }}
          >
            {id}
          </button>
        ))}
        <button
          type="button"
          aria-label={t('조건 순서 뒤집기')}
          data-ui-hint="" aria-description={t('순서 뒤집기')}
          onClick={() => {
            pick(undefined)
            reorder(order.slice().reverse())
          }}
        >
          <ArrowRightLeft />
        </button>
      </div>
      <div className="mc-rel-note">
        {slot == null ? t('위치를 바꿀 두 점을 차례로 누르세요.') : t('{0}와 순서를 바꿀 점을 고르세요.', order[slot])}
      </div>
      <div className="mc-construct-tools mc-rel-tools" role="group" aria-label={t('조건 선택')}>
        {types.map((k) => (
          <button type="button" key={k} aria-pressed={k === kind} onClick={() => choose(k)}>
            <RelationIcon kind={k} />
            {titles[k]}
          </button>
        ))}
      </div>
      {kind === 'FixedAngle' && (
        <div className="mc-rel-degrees">
          <label>
            <input
              type="text"
              aria-label={t('고정 각도')}
              autoComplete="off"
              maxLength={90}
              value={degree}
              onChange={(e) => angle(e.currentTarget.value)}
            />
            °
          </label>
          {[30, 45, 60, 90].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={numericExpression(degree) === n}
              onClick={() => angle(String(n))}
            >
              {n}°
            </button>
          ))}
        </div>
      )}
      {kind === 'RatioLength' && (
        <div className="mc-position-pair">
          <label>
            {t('앞')}
            <input
              aria-label={t('앞 선분 길이 비')}
              value={n}
              maxLength={90}
              onChange={(e) => first(e.currentTarget.value)}
            />
          </label>
          ∶
          <label>
            {t('뒤')}
            <input
              aria-label={t('뒤 선분 길이 비')}
              value={m}
              maxLength={90}
              onChange={(e) => last(e.currentTarget.value)}
            />
          </label>
        </div>
      )}
      <div role="status" className="mc-position-info" data-alert={!!problem || clipped || undefined}>
        {problem ||
          (trial.item && (
            <>
              <b>{describeRelation(trial.item)}</b> ·{' '}
              {pending ? t('확인 중…') : clipped ? t('인쇄 여백 확인') : t('{0} 조절', trial.item.target)}
            </>
          ))}
      </div>
      <footer>
        {current && (
          <button
            type="button"
            className="mc-rel-remove"
            onClick={() => save(removeRelation(source, current.row.id))}
          >
            <Trash2 />
            {t('조건 해제')}
          </button>
        )}
        <button type="button" onClick={() => state.set(false)}>
          {t('취소')}
        </button>
        <button type="submit" className="mc-position-apply" disabled={!next}>
          <Check />
          {clipped ? t('여백 확인') : current ? t('변경') : t('적용')}
        </button>
      </footer>
    </form>
  )
}
