import { memo, useId, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, CornerDownLeft, RotateCcw, ScanLine } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../components/ui/dropdown-menu'
import { SearchSelect } from '../../components/ui/search-select'
import { numericExpression } from '../../../src/workspace/numeric-expression'
import { limits, roads, vehicles, vehicleName, suspensionOf, type Road, type SuspensionLabMark as Lab } from '../../../src/physics/suspension/types'
import { fieldLabel, fields, type Parameter } from './measurements'

type Change = (patch: Partial<Lab>, merge?: string) => void
const roadIcons: Record<Road, string> = {
  bump: 'M1 13H8C16 13 12 3 21 3S26 13 34 13H41',
  dip: 'M1 4H8C16 4 12 14 21 14S26 4 34 4H41',
  double: 'M1 13H4C8 13 7 4 12 4S16 13 20 13H22C26 13 25 4 30 4S34 13 38 13H41',
  wave: 'M1 13C5 13 4 4 8 4S11 13 15 13S18 4 22 4S25 13 29 13S32 4 36 4S38 13 41 13',
  flat: 'M1 11H41',
}
function RoadIcon({road}: {road: Road}) {
  return <svg aria-hidden="true" className="lab-profile" viewBox="0 0 42 18" fill="none" stroke="currentColor" strokeWidth={1.5}>
    <path d={roadIcons[road]} />
  </svg>
}

function RoadChoice({m, change}: {m: Lab; change: Change}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="lab-select" aria-label="노면 선택">
        <RoadIcon road={m.road} /><span>{roads[m.road]}</span><ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="lab-menu" aria-label="노면 종류">
        {(Object.keys(roads) as Road[]).map(key =>
          <DropdownMenuItem key={key} onSelect={() => change({road: key})}>
            <RoadIcon road={key} />{roads[key]}{m.road === key && <Check className="ml-auto" />}
          </DropdownMenuItem>,
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Slider({m, field, change}: {m: Lab; field: Parameter; change: Change}) {
  const [, unit, step] = fields[field]
  const name = fieldLabel(field, m)
  const [min, max] = limits[field]
  const value = m[field], label = useId()
  const [draft, write] = useState<string>()
  const cancel = useRef(false)
  const drag = useRef<string>(undefined)
  const digits = field === 'dampingRatio' || +value.toFixed(2) !== value ? 3 :
    step < 1 || !Number.isInteger(value) ? 2 : 0
  const bound = (n: number) => Math.min(max, Math.max(min, +n.toFixed(3)))
  const parsed = draft === undefined ? value : numericExpression(draft)
  const invalid = parsed === undefined || !Number.isFinite(parsed)
  const disabled = m.road === 'flat' && (field === 'heightMm' || field === 'lengthM')
  const reset = () => {
    cancel.current = false
    write(undefined)
  }
  const finish = () => {
    if (!cancel.current && draft !== undefined && !invalid && bound(parsed) !== value) change({[field]: bound(parsed)})
    reset()
  }
  return (
    <div className="lab-parameter" data-disabled={disabled || undefined}>
      <div className="lab-parameter-row">
        <span id={label}>{name}</span>
        {field === 'mass' && <span className="lab-hint" title="한 바퀴가 받치는 차체 질량">한 바퀴 기준</span>}
        {field === 'dampingRatio' && <span className="lab-hint">
          {value === 0 ? '무감쇠' : value === 1 ? '임계 감쇠' : value > 1 ? '과감쇠' : '부족 감쇠'}
        </span>}
        <label className="lab-number" title={min + ' – ' + max + ' ' + unit} data-invalid={invalid || undefined}>
          <input type="text" inputMode="decimal" data-number={field} role="spinbutton" aria-label={name + ' 수치'}
            value={draft ?? value.toFixed(digits)} aria-valuemin={min} aria-valuemax={max}
            aria-valuenow={value} aria-valuetext={value + ' ' + unit} aria-invalid={invalid} disabled={disabled}
            onChange={e => write(e.target.value)}
            onFocus={e => { reset(); e.currentTarget.select() }} onBlur={finish}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault()
                cancel.current = e.key === 'Escape'
                e.currentTarget.blur()
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const delta = step * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1)
                const next = bound((invalid ? value : parsed) + (e.key === 'ArrowUp' ? delta : -delta))
                write(String(next))
                change({[field]: next}, 'key:' + field)
              }
            }} />
          {unit && <span>{unit}</span>}
        </label>
      </div>
      <input type="range" className="lab-range" aria-labelledby={label} aria-valuetext={value + ' ' + unit}
        disabled={disabled} min={min} max={max} step={0.001} value={value}
        style={{'--fill': (value - min) * 100 / (max - min) + '%'} as CSSProperties}
        onPointerDown={e => { drag.current = 'drag:' + field + ':' + e.timeStamp }}
        onPointerUp={() => { drag.current = undefined }}
        onPointerCancel={() => { drag.current = undefined }}
        onKeyDown={e => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
          e.preventDefault()
          const delta = step * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1)
          change({[field]: bound(value + (['ArrowDown', 'ArrowLeft'].includes(e.key) ? -delta : delta))}, 'key:' + field)
        }}
        onChange={e => change({[field]: bound(step * Math.round(e.target.valueAsNumber / step))}, drag.current ?? 'key:' + field)} />
    </div>
  )
}

export const Conditions = memo(function Conditions({m, change, reset}: {m: Lab; change: Change; reset: () => void}) {
  const vehicle = vehicleName(m)
  const defaultRef = vehicleName(m.reference) === '기본형'
  const same = m.mass === m.reference.mass && m.stiffness === m.reference.stiffness && m.dampingRatio === m.reference.dampingRatio
  return (
    <div className="lab-conditions">
      <div className="lab-panel-heading">
        <h3>실험 조건</h3>
        <button className="lab-quiet" onClick={reset} title="실험을 처음 열었을 때의 조건으로 복원"><RotateCcw />초기화</button>
      </div>
      <section>
        <h4>차량 설정</h4>
        <SearchSelect aria-label="차량 설정" className="lab-select" value={vehicle}
          onValueChange={name => change(vehicles[name as keyof typeof vehicles])}>
          {vehicle === '사용자 설정' && <option disabled>사용자 설정</option>}
          {Object.keys(vehicles).map(name => <option key={name}>{name}</option>)}
        </SearchSelect>
        <Slider field="mass" m={m} change={change} />
        <Slider field="stiffness" m={m} change={change} />
        <Slider field="dampingRatio" m={m} change={change} />
      </section>
      <section>
        <h4>주행 조건</h4>
        <RoadChoice m={m} change={change} />
        <Slider field="speed" m={m} change={change} />
        <Slider field="heightMm" m={m} change={change} />
        <Slider field="lengthM" m={m} change={change} />
        {m.road === 'double' && <Slider field="gapM" m={m} change={change} />}
      </section>
      <section className="lab-reference">
        <div className="lab-parameter-row">
          <h4>기준과 비교</h4>
          <button role="switch" className="lab-switch" aria-checked={m.compare} aria-label="기준과 비교"
            onClick={() => change({compare: !m.compare})}><i /></button>
        </div>
        {m.compare && <>
          <p>{vehicleName(m.reference)} · {m.reference.mass} kg · {m.reference.stiffness} kN/m · ζ {m.reference.dampingRatio}</p>
          <div>
            <button disabled={same} onClick={() => change({reference: suspensionOf(m)})} className="lab-quiet">
              {same ? <Check /> : <ScanLine />}{same ? '현재 차량이 기준입니다' : '현재 차량을 기준으로'}
            </button>
            {!defaultRef && <button onClick={() => change({reference: {...vehicles['기본형']}})}
              title="기본형을 비교 기준으로" aria-label="기본형을 비교 기준으로" className="lab-quiet"><CornerDownLeft />기본형</button>}
          </div>
        </>}
      </section>
    </div>
  )
})
