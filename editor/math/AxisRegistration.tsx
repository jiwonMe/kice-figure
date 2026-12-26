import { t } from '../../src/i18n/index'
import { useState, type PointerEvent } from 'react'
import type { Vec } from '../../src/math/types'
import { registerAxes } from '../../src/math/tracing'
import type { MathDraft } from './useMathDraft'

/** A transient ruler, kept out of the editable layers and all export formats. */
export function AxisRegistration({ draft, done }: { draft: MathDraft; done: () => void }) {
  const [origin, setOrigin] = useState<Vec>()
  const [cursor, aim] = useState<Vec>()
  const paper = draft.result!.scene
  function position(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.x) / r.width) * paper.width, y: ((e.clientY - r.y) / r.height) * paper.height }
  }
  const o = origin || cursor
  const end = cursor && origin && (Math.abs(cursor.y - origin.y) > Math.abs(cursor.x - origin.x)
    ? { x: origin.x, y: cursor.y } : { x: cursor.x, y: origin.y })
  return (
    <>
      <svg className="ms-register" aria-label={t('좌표축 기준 잡기')}
        viewBox={`0 0 ${paper.width} ${paper.height}`}
        onPointerMove={e => aim(position(e))}
        onPointerDown={e => {
          if (e.button !== 0 || draft.busy) return
          e.preventDefault()
          const p = position(e)
          if (!origin) setOrigin(p)
          else void draft.edit(() => ({dsl: registerAxes(draft.mark.dsl, paper, origin, p), ids: []}))
            .then(result => { if (result) done() })
        }}
      >
        {o && <g pointerEvents="none" stroke="#0875ef" fill="white">
          <path d={`M0 ${o.y}H${paper.width} M${o.x} 0 V${paper.height}`} strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>
          <circle cx={o.x} cy={o.y} r="5" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
          {end && <>
            <line x1={o.x} y1={o.y} x2={end.x} y2={end.y} strokeWidth="2" vectorEffect="non-scaling-stroke"/>
            <circle cx={end.x} cy={end.y} r="5" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
          </>}
        </g>}
      </svg>
      <span role="status" className="ms-ruler-help">
        {t('{0} · Esc 취소', origin ? t('축 위에서 원점과 한 단위 떨어진 곳을 클릭하세요') : t('두 축이 만나는 원점을 클릭하세요'))}
      </span>
    </>
  )
}
