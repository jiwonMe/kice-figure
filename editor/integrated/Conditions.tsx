import {memo, useId, useRef, useState} from 'react'
import {ArrowLeftRight, Bookmark, ChevronDown, RotateCcw, Search, X} from 'lucide-react'
import {Slider} from '../components/ui/slider'
import {SearchSelect} from '../components/ui/search-select'
import {numericExpression} from '../../src/workspace/numeric-expression'
import {course, definition, experimentIds, initialSettings, topic, type Control, type ExperimentId, type LabState} from '../../src/integrated/catalog'
import {boundControl, valueLabel, type Tune} from './Paper'

export const Navigator = memo(function Navigator({id, choose}: {
  id: ExperimentId; choose: (id: ExperimentId) => void
}) {
  const [query, search] = useState('')
  const [book, select] = useState(course(id))
  const term = query.replace(/\s/g, '').toLowerCase()
  const ids = experimentIds.filter(key => {
    if (!term) return course(key) === book
    const {title, terms} = definition(key)
    return (title + topic(key) + terms).replace(/\s/g, '').toLowerCase().includes(term)
  })
  function go(key: ExperimentId) {
    choose(key)
    select(course(key))
    search('')
  }
  return <nav className="science-nav" aria-label="실험 목록">
    <div className="science-search"><Search />
      <input type="text" value={query} aria-label="실험 검색" placeholder="실험 검색" onChange={e => search(e.target.value)}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter' && ids[0]) { e.preventDefault(); go(ids[0]) }
          if (e.key === 'Escape') { e.preventDefault(); search(''); e.currentTarget.blur() }
        }} />
      {query && <button onClick={() => search('')} aria-label="검색어 지우기"><X /></button>}
    </div>
    <div className="science-books">
      {[1,2].map(n => <button key={n} aria-pressed={!term && n === book}
        onClick={() => { select(n); search('') }}>통합과학 {n}</button>)}
    </div>
    <div className="science-list">
      {ids.map((key, i) => <div key={key}>
        {(!i || topic(ids[i - 1]) !== topic(key)) && <h4>{term && course(key) + ' · '}{topic(key)}</h4>}
        <button aria-current={id === key ? 'true' : undefined} onClick={() => go(key)}>
          {definition(key).title}
        </button>
      </div>)}
      {!ids.length && <p>일치하는 실험이 없습니다.</p>}
    </div>
  </nav>
})

function Parameter({control: c, value, tune}: {control: Control; value: number; tune: Tune}) {
  const id = useId()
  const [draft, type] = useState<string>()
  const cancel = useRef(false)
  const parsed = draft === undefined ? value : numericExpression(draft)
  const invalid = parsed === undefined || !Number.isFinite(parsed)
  if (c.options) return <div data-field={c.key} className="science-choice">
    <label htmlFor={id}>{c.label}</label>
    <SearchSelect id={id} aria-label={c.label} value={value} onValueChange={v => tune(c.key, +v)} className="lab-select">
      {c.options.map((text, i) => <option key={text} value={i}>{text}</option>)}
    </SearchSelect>
  </div>
  return <div data-field={c.key} className="lab-parameter">
    <div className="lab-parameter-row">
      <label htmlFor={id}>{c.label}</label>
      <label className="lab-number" data-invalid={invalid || undefined} data-ui-hint={c.min + ' – ' + c.max + ' ' + c.unit}>
        <input id={id} type="text" inputMode="decimal" role="spinbutton" aria-label={c.label + ' 수치'}
          aria-valuenow={value} aria-valuemin={c.min} aria-valuemax={c.max} aria-invalid={invalid}
          value={draft ?? value} onChange={e => type(e.target.value)}
          onFocus={e => { cancel.current = false; e.currentTarget.select() }}
          onBlur={() => {
            if (!cancel.current && draft !== undefined && !invalid) tune(c.key, boundControl(c, parsed))
            type(undefined)
          }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape' || e.key === 'Enter') {
              e.preventDefault()
              cancel.current = e.key === 'Escape'
              e.currentTarget.blur()
            }
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              const delta = c.step * (e.shiftKey ? 10 : 1)
              const next = boundControl(c, (invalid ? value : parsed) + (e.key === 'ArrowUp' ? delta : -delta))
              tune(c.key, next, 'key:' + c.key)
              type(String(next))
            }
          }} />
        {c.unit && <span>{c.unit}</span>}
      </label>
    </div>
    <Slider className="lab-range" min={c.min} max={c.max} step={c.step} value={value}
      aria-label={c.label + ' 슬라이더'} aria-valuetext={valueLabel(c, value)}
      onValueChange={(v, key) => tune(c.key, boundControl(c, v), key ? 'drag:' + key : 'key:' + c.key)} />
  </div>
}

export type Change = (patch: Partial<LabState>, gesture?: string) => void
export function Conditions({lab, change, tune}: {lab: LabState; change: Change; tune: Tune}) {
  const id = lab.experiment, {controls, assumptions, comparison, tryIt} = definition(id)
  const {settings, baseline} = lab
  const differences = baseline && controls.filter(c => baseline[c.key] !== settings[c.key])
  return <aside className="science-controls" aria-label="실험 조건">
    <div className="lab-panel-heading">
      <h3>실험 조건</h3>
      <button className="lab-quiet" aria-label="실험 조건 초기화" data-ui-hint="조건 초기화"
        onClick={() => change({settings: initialSettings(id), baseline: undefined})}>
        <RotateCcw />초기화
      </button>
    </div>
    <section>{controls.map(c => <Parameter key={c.key} control={c} value={settings[c.key]} tune={tune} />)}</section>
    <section className="science-compare">
      <div><h4>조건 비교</h4>
        {baseline && <button className="lab-quiet" onClick={() => change({baseline: undefined})}>비교 해제</button>}
      </div>
      {!baseline ? <>
        <p>현재 설정을 기준으로 저장하고 한 가지 조건을 바꿔 보세요.</p>
        <div><button onClick={() => change({baseline: settings})}><Bookmark />기준 저장</button>
          <button onClick={() => change({baseline: {...settings, ...comparison}})}>예시 비교</button></div>
      </> : <>
        {differences?.length ? differences.map(c => <p key={c.key}>{c.label}
          <strong>{valueLabel(c, baseline[c.key])} → {valueLabel(c, settings[c.key])}</strong></p>) :
          <p>기준을 저장했습니다. 조건을 바꾸면 두 그래프에 기준선이 남습니다.</p>}
        <div><button onClick={() => change({baseline: settings})}><Bookmark />기준 갱신</button>
          <button disabled={!differences?.length} onClick={() => change({settings: baseline, baseline: settings})}>
            <ArrowLeftRight />맞바꾸기</button></div>
      </>}
    </section>
    <section className="science-guide">
      <h4>탐구 안내</h4><p>{tryIt}</p>
      <details><summary>계산 가정<ChevronDown /></summary><p>{assumptions}</p></details>
    </section>
  </aside>
}
