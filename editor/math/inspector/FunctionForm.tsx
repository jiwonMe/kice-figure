import { useState } from 'react'
import { CornerDownLeft } from 'lucide-react'
import { quote, setFields, tidy, unquote, type Declaration } from '../../../src/math/source'
import { makeFunction, setAxes } from '../../../src/math/edit'
import type { MathDraft } from '../useMathDraft'

export function FunctionForm({ draft: d, close, q }: { draft: MathDraft; close: () => void; q?: Declaration }) {
  const f = d.source.frame
  const [expr, write] = useState(q ? unquote(q.positional[0]) : '')
  const range = [
    q?.fields.xMin ?? (f ? tidy(f.x + f.width * 0.15) : -4),
    q?.fields.xMax ?? (f ? tidy(f.x + f.width * 0.85) : 4),
  ]
  const [lo, left] = useState(String(range[0])),
    [hi, right] = useState(String(range[1]))
  const symbolic = q && (!Number.isFinite(+range[0]) || !Number.isFinite(+range[1]))
  return (
    <form
      className="ms-function"
      onSubmit={(e) => {
        e.preventDefault()
        if (!expr.trim()) return
        void d
          .edit(
            () => {
              const dsl = d.mark.dsl
              if (symbolic) return { dsl: setFields(dsl, q.id, {}, [quote(expr)]), ids: [q.id] }
              return makeFunction(
                q || d.source.meta.has('axes') ? dsl : setAxes(dsl, true),
                expr,
                [+lo, +hi],
                q?.id,
              )
            },
            { origin: true },
          )
          .then((r) => {
            if (r) close()
          })
      }}
    >
      <label className="km-field" data-property-name="함수식" data-property-kind="text">
        <span>y =</span>
        <input
          aria-label="함수식"
          autoFocus={!q}
          aria-required
          placeholder="x^2 - 2"
          value={expr}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="ms-quick">
        {['x^2', 'sin(x)', '2^x', 'log(x)', 'sqrt(x)'].map((s) => (
          <button type="button" key={s} onClick={() => write(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="ms-pair">
        <label className="km-field" data-property-name="정의역 시작" data-property-kind="text">
          <span>시작</span>
          <input aria-label="정의역 시작" disabled={symbolic} value={lo} onChange={(e) => left(e.target.value)} />
        </label>
        <label className="km-field" data-property-name="정의역 끝" data-property-kind="text">
          <span>끝</span>
          <input aria-label="정의역 끝" disabled={symbolic} value={hi} onChange={(e) => right(e.target.value)} />
        </label>
      </div>
      {symbolic && <p>정의역은 원문의 변수에 연결되어 있습니다.</p>}
      <div className="km-actions">
        {!q && (
          <button type="button" onClick={close}>
            취소
          </button>
        )}
        <button className="km-primary" type="submit" disabled={d.busy || !expr.trim()}>
          {' '}
          {q ? '함수 수정' : '함수 그리기'} <CornerDownLeft />
        </button>
      </div>
    </form>
  )
}
