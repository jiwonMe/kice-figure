import { t } from '../../src/i18n/index'
import { useEffect, useState } from 'react'
import { Check, RotateCcw, X } from 'lucide-react'
import {
  dragInputs,
  dragKey,
  hasDragSetting,
  overlapsInput,
  setDragSetting,
} from '../../src/math/motion/drag-settings'
import { controlValues } from '../../src/math/motion/control-values'
import type { Drive, Input, Motion } from '../../src/math/motion/inputs'
import type { Source } from '../../src/math/source'
import { PointPanelHeader } from './PointPanelHeader'
import './drag-settings.css'

type Props = {
  source: Source
  motion: Motion
  current: Drive
  highlight: (id?: string) => void
  close: () => void
  apply: (dsl: string) => void
}

export function DragSettings({ source, motion, current, highlight, close, apply }: Props) {
  const { id } = motion
  const fields = dragInputs(motion)
  const [selected, pick] = useState(() => new Set(current.inputs.map(dragKey)))
  const [issue, warn] = useState('')
  const saved = hasDragSetting(source, id)
  const groups = new Map<string, Input[]>()
  for (const field of fields.values()) {
    const name =
      field.owner === '@' ? '@' + field.field : field.peer ? field.owner + ' · ' + field.peer : field.owner
    const row = groups.get(name) ?? []
    row.push(field)
    groups.set(name, row)
  }
  useEffect(() => () => highlight(), [highlight])
  function toggle(inputs: Input[]) {
    const next = new Set(selected)
    const on = !inputs.every((v) => next.has(dragKey(v)))
    for (const v of inputs) {
      if (on) {
        for (const k of next) {
          const p = fields.get(k)
          if (!p || overlapsInput(v, p)) next.delete(k)
        }
        next.add(dragKey(v))
      } else next.delete(dragKey(v))
    }
    warn('')
    pick(next)
  }
  function save(keys?: string[]) {
    try {
      const dsl = setDragSetting(source, motion, keys)
      close()
      apply(dsl)
    } catch (e) {
      warn((e as Error).message)
    }
  }
  const all = Array.from(fields.values()).filter((v) => !v.peer)
  const everything = all.every((x) => selected.has(dragKey(x)))
  const valid = selected.size > 0 && selected.size <= 24
  return (
    <form
      className="mc-drag-settings"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) save([...selected])
      }}
    >
      <PointPanelHeader>
        <strong>{t('{0} 드래그 설정', id)}</strong>
        <button type="button" aria-label={t('드래그 설정 닫기')} onClick={close}>
          <X />
        </button>
      </PointPanelHeader>
      <div className="mc-drag-intro">
        <span>
          {t('움직일 값 ')}<b>{selected.size}</b>
        </span>
        <button
          type="button"
          onClick={() => {
            pick(new Set(everything ? [] : all.map(dragKey)))
            warn('')
          }}
        >
          {everything ? t('전체 해제') : t('전체 선택')}
        </button>
      </div>
      <div className="mc-drag-options" onPointerLeave={() => highlight()} onBlur={() => highlight()}>
        {[...groups].map(([name, items]) => {
          const first = items[0]
          const owner = first.owner !== '@' ? first.owner : undefined
          const active = items.every((v) => selected.has(dragKey(v)))
          const coords = items.every((v) => v.owner !== '@' && ['x', 'y', 'z'].includes(v.field))
          return (
            <div
              key={name}
              className="mc-drag-row"
              data-coords={coords}
              onPointerEnter={() => highlight(owner)}
              onFocus={() => highlight(owner)}
            >
              {coords && (
                <button
                  type="button"
                  data-ui-hint="" aria-description={t('{0} 좌표 함께 선택', name)}
                  aria-label={t('{0} 좌표 모두', name)}
                  aria-pressed={active}
                  onClick={() => toggle(items)}
                >
                  {name}
                </button>
              )}
              {items.map((v) => {
                const key = dragKey(v),
                  on = selected.has(key)
                const field = controlValues(source, id, { name: '', inputs: [v] })[0]
                const title = coords ? (v.peer ? 'Δ' : '') + v.field.toUpperCase() : field.name
                const label = coords ? name + ' ' + title : title
                const value = String(+field.value.toPrecision(5)) + (field.unit ?? '')
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={label}
                    aria-pressed={on}
                    data-ui-hint="" aria-description={label + ' · ' + value}
                    className="mc-drag-toggle"
                    onClick={() => toggle([v])}
                  >
                    <span className="mc-drag-check">{on && <Check aria-hidden />}</span>
                    <span>{title}</span>
                    <small>{value}</small>
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      <p role="status">
        {issue ||
          (selected.size > 24
            ? t('최대 24개까지 선택할 수 있습니다.')
            : !selected.size
              ? t('움직일 값을 한 개 이상 고르세요.')
              : t('{0}를 끌 때 선택한 값만 조절합니다. 이 설정은 도판과 함께 저장됩니다.', id))}
      </p>
      <footer>
        {saved ? (
          <button type="button" onClick={() => save()}>
            <RotateCcw />
            {t('원래대로')}
          </button>
        ) : (
          <button type="button" onClick={close}>
            {t('취소')}
          </button>
        )}
        <button type="submit" disabled={!valid} className="mc-position-apply">
          {t('설정 저장')}
        </button>
      </footer>
    </form>
  )
}
