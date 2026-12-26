import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { CircleAlert, ListOrdered, Table2, WandSparkles, Rows3 } from 'lucide-react'
import type { TableChoices, TableMark } from '../../../src/charts/table-types'
import { choiceStart } from '../../../src/charts/choices/layout'
import { completeChoices, choiceIssues, withoutChoiceNumbers } from '../../../src/charts/choices/edit'
import { editTableLine } from '../../../src/charts/table-compose'
import { Numeric, Section } from '../../properties/PropertyControls'
import { SelectControl, Toggle } from '../../properties/DialFields'
import type { Path, Update } from '../../model'
import './choices.css'

type Props = { mark: TableMark; base: Path; update: Update }
export function ChoiceControls({ mark: m, base, update }: Props) {
  const [symbols, setSymbols] = useState('A B C D')
  const [error, notify] = useState('')
  if (!m.rows?.length || m.from) return null
  const write = (mark: TableMark, key?: string) => {
    notify('')
    update([[base, mark]], key)
  }
  const c = m.choices
  if (!c)
    return (
      <div className="science-row">
        <button
          data-ui-hint="" aria-description={t('첫 줄은 머리글, 나머지 행은 번호가 붙은 선택지로 표시합니다')}
          onClick={() => write({ ...m, choices: m.rows!.length === 1 ? { header: false } : {} })}
        >
          <ListOrdered />
          {t('선택지 표로 표시')}
        </button>
      </div>
    )
  const first = choiceStart(c)
  const count = m.rows.length - first
  const fs = m.fontSize ?? 18
  const size = c.numberSize ?? fs * 0.95
  const gap = c.numberGap ?? size * 0.7
  const issues = choiceIssues(m)
  const headings = first > 0
  const h = m.rows[first]?.height ?? m.rowHeight ?? fs * 1.6
  function patch(fields: Partial<TableChoices>, key?: string) {
    write({ ...m, choices: { ...c, ...fields } }, key)
  }
  function fill() {
    try {
      const bank = symbols.includes(',') ? symbols.split(',') : symbols.split(/\s+/)
      write(completeChoices(m, bank))
    } catch (e) {
      notify(e instanceof Error ? e.message : t('기호와 선택지 조합을 확인해 주세요.'))
    }
  }
  return (
    <Section name={t('선택지 {0}개', count)}>
      <p className="science-help">{t('번호를 끌거나 Alt + ↑↓로 순서를 바꾸세요. Shift로 범위를 고를 수 있습니다.')}</p>
      <SelectControl
        label={t('선택지 번호')}
        value={c.numbering ?? 'circled'}
        options={[
          { value: 'circled', label: '①  ②  ③' },
          { value: 'parentheses', label: '(1)  (2)  (3)' },
          { value: 'number', label: '1.  2.  3.' },
          { value: 'latin', label: 'A  B  C' },
        ]}
        onChange={(v) => patch({ numbering: v as TableChoices['numbering'] })}
      />
      <Toggle label={t('첫 행은 머리글')} checked={headings} onChange={(header) => patch({ header })} />
      <Numeric
        name={t('선택지 행 높이')}
        bounds={[2, 500, 0.5]}
        value={h}
        change={(rowHeight, key) =>
          write(
            {
              ...m,
              rowHeight,
              rows: m.rows!.map((r, i) => {
                if (i < first) return { ...r, height: r.height ?? m.rowHeight ?? fs * 1.6 }
                const { height, ...row } = r
                return row
              }),
            },
            key,
          )
        }
      />
      <Numeric
        name={t('번호 간격')}
        bounds={[0, 500, 0.5]}
        value={gap}
        change={(numberGap, key) => patch({ numberGap }, key)}
      />
      <Numeric
        name={t('번호 크기')}
        bounds={[1, 250, 0.5]}
        value={size}
        change={(numberSize, key) => patch({ numberSize }, key)}
      />
      {headings && (
        <>
          <Numeric
            name={t('머리글 밑줄 길이')}
            bounds={[0, 1600, 0.5]}
            value={c.underlineWidth ?? fs * 2.24}
            change={(underlineWidth, key) => patch({ underlineWidth }, key)}
          />
          <Numeric
            name={t('밑줄 위치')}
            bounds={[-200, 200, 0.5]}
            value={c.underlineOffset ?? fs * 0.72}
            change={(underlineOffset, key) => patch({ underlineOffset }, key)}
          />
        </>
      )}
      <div className="choice-bank">
        <label htmlFor="choice-bank">{t('조합에 쓸 기호')}</label>
        <input
          id="choice-bank"
          value={symbols}
          placeholder={t('A B C D 또는 서울, 부산, 대전')}
          onChange={(e) => {
            setSymbols(e.target.value)
            notify('')
          }}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && e.key === 'Enter') {
              e.preventDefault()
              fill()
            }
          }}
        />
        <p className="science-help">{t('띄어쓰기나 쉼표로 구분하세요. 입력한 칸은 유지합니다.')}</p>
        <div className="science-row">
          <button
            onClick={() => {
              try {
                write(editTableLine(m, 'row', m.rows!.length))
              } catch (e) {
                notify(e instanceof Error ? e.message : t('표에 행을 추가할 수 없습니다.'))
              }
            }}
          >
            <Rows3 />
            {t('선택지 추가')}
          </button>
          <button onClick={fill}>
            <WandSparkles />
            {t('빈칸 채우기')}
          </button>
        </div>
      </div>
      {error && (
        <div role="alert" className="choice-warning">
          <CircleAlert />
          {error}
        </div>
      )}
      <div aria-live="polite">
        {issues.slice(0, 3).map((issue) => (
          <div className="choice-warning" key={issue.row}>
            <CircleAlert />
            {issue.message}
          </div>
        ))}
        {issues.length > 3 && <small>{t('확인할 선택지가 {0}개 더 있습니다.', issues.length - 3)}</small>}
      </div>
      <div className="science-row">
        <button onClick={() => write(withoutChoiceNumbers(m))}>
          <Table2 />
          {t('일반 표로 표시')}
        </button>
      </div>
    </Section>
  )
}
