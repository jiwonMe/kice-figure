import { t } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import type { BondOrder, IonFrame } from '../../src/chemistry/chemistry-types'
import type { Path } from '../model'
import { controls } from '../properties/ScienceFields'
import { InspectorText } from '../properties/PropertyControls'

export function Order({ value, onChange }: { value: BondOrder; onChange: (n: BondOrder) => void }) {
  return (
    <div className="science-row" aria-label={t('결합 차수')} role="group">
      {([1, 2, 3] as const).map((n) => (
        <button key={n} aria-pressed={n === value} onClick={() => onChange(n)}>
          <svg viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.4">
            {Array.from({ length: n }, (_, i) => {
              const y = 7 + (i - (n - 1) / 2) * 3
              return <line key={i} x1="1" x2="13" y1={y} y2={y} />
            })}
          </svg>
          {['', t('단일'), t('이중'), t('삼중')][n]}
        </button>
      ))}
    </div>
  )
}
export function IonFields({
  value,
  p,
  size,
  fields,
  label,
}: {
  value?: IonFrame
  p: Path
  size: number
  fields: Pick<ReturnType<typeof controls>, 'num' | 'toggle' | 'set' | 'clear'>
  label: string
}) {
  const { num, toggle, set, clear } = fields
  return (
    <>
      <Toggle label={label} checked={!!value} onChange={(v) => (v ? set(p, { charge: -1 }) : clear(p))} />
      {value && (
        <>
          {num([...p, 'charge'], t('전하'), -1, -8, 8, 1)}
          {toggle([...p, 'brackets'], t('대괄호'), true)}
          {num([...p, 'gap'], t('주변 여백'), size * 0.42, 0, 150)}
          {num([...p, 'inset'], t('좌우 여백'), 0, -10, 100)}
          {num([...p, 'fontSize'], t('전하 크기'), size, 1, 100)}
          <InspectorText
            name={t('이온 이름')}
            value={value.label?.text ?? ''}
            change={(text) => (text ? set([...p, 'label', 'text'], text, true) : clear([...p, 'label']))}
          />
          {value.label && num([...p, 'label', 'gap'], t('이름 간격'), size * 0.95, -50, 200)}
        </>
      )}
    </>
  )
}
