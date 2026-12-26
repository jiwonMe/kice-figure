import { t } from '../../src/i18n/index'
import { useRef, useState } from 'react'
import { useProperty } from './property-store'
import { parsePaint, PaintButton } from './PaintPicker'

export function PaintField({
  name,
  value,
  change,
  mixed = false,
}: {
  name: string
  value: string
  change: (text: string, key?: string) => void
  mixed?: boolean
}) {
  useProperty({ kind: 'paint', name, value, change, mixed })
  const hex = parsePaint(value)
  const [draft, edit] = useState<string>()
  const cancel = useRef(false)
  const valid = (v: string) => parsePaint(v) ?? (CSS.supports('color', v) && /^[a-zA-Z]+$/.test(v) ? v : undefined)
  return (
    <div
      className="paint-field"
      data-property-name={name}
      data-property-kind="paint"
      data-property-value={mixed ? t('혼합') : (hex ?? value)}
      data-inspector-field=""
    >
      <span>{name}</span>
      <div className="paint-value" data-invalid={(draft !== undefined && !valid(draft)) || undefined}>
        <PaintButton
          className="paint-chip checker"
          label={t('{0} 색상 선택', name)}
          value={value}
          alpha
          change={change}
        >
          <i
            className={mixed ? 'mixed' : hex === 'none' ? 'no-paint' : ''}
            style={{ backgroundColor: !mixed && hex !== 'none' ? value : undefined }}
          />
        </PaintButton>
        <input
          spellCheck={false}
          value={draft ?? (mixed ? '' : hex && hex !== 'none' ? hex.slice(1).toUpperCase() : value)}
          placeholder={t('혼합')}
          aria-label={name}
          onChange={(e) => edit(e.target.value)}
          onFocus={(e) => {
            cancel.current = false
            e.target.select()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              cancel.current = true
              e.stopPropagation()
              e.currentTarget.blur()
            }
            if (e.key === 'Enter' && draft && valid(draft)) e.currentTarget.blur()
          }}
          onBlur={() => {
            const next = draft && valid(draft)
            if (!cancel.current && next && (mixed || next !== (hex ?? value))) change(next)
            edit(undefined)
          }}
        />
      </div>
    </div>
  )
}
