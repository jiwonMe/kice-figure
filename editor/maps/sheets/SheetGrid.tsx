import { t } from '../../../src/i18n/index'
import { useState, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, ClipboardPaste, GripVertical, Plus, X } from 'lucide-react'
import {
  editSheetField,
  maxFields,
  pasteSheet,
  reorderRegions,
  type MapSheet,
} from '../../../src/maps/sheets/data'

import type { Place } from '../../../src/maps/map-places'

type Props = {
  places: (Place | undefined)[]
  sheet: MapSheet
  names: string[]
  symbols: string[]
  paste: boolean
  show: (v: boolean) => void
  change: (sheet: MapSheet) => void
  error: (message: string) => void
}

export function SheetGrid({ sheet, names, symbols, places, change, error, paste, show }: Props) {
  const [source, grab] = useState<number>()
  const [target, point] = useState<number>()
  const [input, type] = useState('')
  const matrix = sheet.kind === 'matrix',
    trip = sheet.kind === 'trip'
  function load(text: string) {
    try {
      change(pasteSheet(sheet, text, names, symbols, places))
      show(false)
      type('')
    } catch (e) {
      error(e instanceof Error ? e.message : t('표 형식을 확인해 주세요.'))
    }
  }
  function navigate(e: KeyboardEvent<HTMLInputElement>, r: number, c: number) {
    if (e.nativeEvent.isComposing || e.altKey || e.metaKey || e.ctrlKey) return
    const dy = e.key === 'Enter' ? (e.shiftKey ? -1 : 1) : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!dy) return
    e.preventDefault()
    const q = e.currentTarget
      .closest('table')
      ?.querySelector<HTMLInputElement>('[data-cell="' + (r + dy) + '-' + c + '"]')
    if (q) {
      q.focus()
      q.select()
    }
  }
  const move = (from: number, to: number) => change(reorderRegions(sheet, from, to))
  return (
    <div className="msw-grid">
      <div className="msw-grid-title">
        <strong>
          {t('선택 지역 ')}<span>{names.length}</span>
        </strong>
        {!trip && !paste && (
          <button
            disabled={sheet.fields.length >= maxFields}
            onClick={() =>
              change({
                ...sheet,
                fields: [...sheet.fields, { label: '항목 ' + (sheet.fields.length + 1), cells: {} }],
              })
            }
          >
            <Plus />
            {t('항목')}
          </button>
        )}
        <button
          aria-pressed={paste}
          onClick={() => {
            show(!paste)
            error('')
          }}
        >
          {paste ? <X /> : <ClipboardPaste />}
          {paste ? t('입력으로 돌아가기') : t('표 붙여넣기')}
        </button>
      </div>
      {paste ? (
        <div className="msw-paste">
          <p>
            {t('첫 줄에는 항목 이름을, 첫 열에는 지역명이나 기호를 넣으세요. 지역명 없이 수치만 넣으면 아래 순서로 채워집니다.')}
          </p>
          <small>{names.join(' → ')}</small>
          <textarea
            autoFocus
            aria-label={t('지역 자료 붙여넣기')}
            placeholder={[
              t('지역\t{0}', sheet.fields.map((q) => q.label).join('\t')),
              ...names.map(
                (name) =>
                  name + '\t' + sheet.fields.map(() => (matrix ? '○' : trip ? t('활동 내용') : '…')).join('\t'),
              ),
            ].join('\n')}
            value={input}
            onChange={(e) => {
              type(e.target.value)
              error('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.stopPropagation()
                e.preventDefault()
                load(input)
              }
            }}
          />
          <button className="ms-primary" disabled={!input.trim()} onClick={() => load(input)}>
            {t('표 반영')}
          </button>
        </div>
      ) : (
        <>
          <div className="msw-rows">
            <table
              onPaste={(e) => {
                const raw = e.clipboardData.getData('text/plain')
                if (raw.includes('\t') && raw.trimEnd().includes('\n')) {
                  e.preventDefault()
                  load(raw)
                }
              }}
            >
              <thead>
                <tr>
                  <th>{t('지역 · 기호')}</th>
                  {sheet.fields.map((f, j) => (
                    <th key={j} className={matrix ? 'is-toggle' : ''}>
                      <div>
                        <input
                          aria-label={t('{0}번째 항목 이름', j + 1)}
                          value={f.label}
                          onChange={(e) => change(editSheetField(sheet, j, e.target.value))}
                          data-cell={'-1-' + j}
                          onKeyDown={(e) => navigate(e, -1, j)}
                        />
                        {sheet.fields.length > 1 && (
                          <button
                            aria-label={t('{0} 항목 삭제', f.label)}
                            onClick={() => change({ ...sheet, fields: sheet.fields.filter((_, k) => j !== k) })}
                          >
                            <X />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sheet.ids.map((id, i) => (
                  <tr
                    key={id}
                    data-over={target === i || undefined}
                    onDragOver={(e) => {
                      if (source !== undefined) {
                        e.preventDefault()
                        point(i)
                      }
                    }}
                    onDrop={(e) => {
                      if (source !== undefined) {
                        e.preventDefault()
                        move(source, i)
                        point(undefined)
                        grab(undefined)
                      }
                    }}
                  >
                    <th>
                      <div>
                        <span
                          draggable
                          className="msw-grip"
                          data-ui-hint={t('끌어 순서 변경')}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', id)
                            grab(i)
                          }}
                          onDragEnd={() => {
                            grab(undefined)
                            point(undefined)
                          }}
                        >
                          <GripVertical />
                        </span>
                        <strong>{symbols[i]}</strong>
                        <span data-ui-hint={names[i]}>{names[i]}</span>
                        <button disabled={!i} aria-label={t('{0} 위로', names[i])} onClick={() => move(i, i - 1)}>
                          <ArrowUp />
                        </button>
                        <button
                          disabled={i + 1 === names.length}
                          aria-label={t('{0} 아래로', names[i])}
                          onClick={() => move(i, i + 1)}
                        >
                          <ArrowDown />
                        </button>
                      </div>
                    </th>
                    {sheet.fields.map((f, j) => {
                      const name = names[i] + ' ' + f.label
                      const v = f.cells[id] ?? ''
                      const update = (s: string) => change(editSheetField(sheet, j, s, id))
                      return (
                        <td key={j}>
                          {matrix ? (
                            <button
                              className="msw-check"
                              aria-label={name}
                              data-ui-hint="" aria-description={t('클릭하여 ○, ×, 빈칸 전환')}
                              data-state={v}
                              onClick={() => update(v === '○' ? '×' : v === '×' ? '' : '○')}
                            >
                              {v || '·'}
                            </button>
                          ) : trip ? (
                            <textarea
                              rows={2}
                              value={v}
                              aria-label={name}
                              placeholder={t('{0}일 차 활동', i + 1)}
                              onChange={(e) => update(e.target.value)}
                            />
                          ) : (
                            <input
                              aria-label={name}
                              value={v}
                              placeholder="—"
                              onChange={(e) => update(e.target.value)}
                              data-cell={i + '-' + j}
                              onKeyDown={(e) => navigate(e, i, j)}
                            />
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            {matrix
              ? t('칸을 누르면 ○ → × → 빈칸 순으로 바뀝니다.')
              : t('지역을 끌어 순서를 바꿔도 입력값은 지역을 따라갑니다.')}
          </small>
        </>
      )}
    </div>
  )
}
