import type { StrataMark } from '../src/strata-types'
import { controls, Pick, type ScienceProps } from './ScienceFields'
import { insertStation, removeStrataPart } from '../src/strata-edit'
import { strataLayout } from '../src/strata-geometry'
import { PatternFields } from './PatternFields'
import { Numeric, Section } from './PropertyControls'
import { OffsetFields } from './OffsetFields'
import { Plus, Trash2 } from 'lucide-react'

type Props = ScienceProps<StrataMark> & {
  kind: 'intrusions' | 'station' | 'texture'
  i: number
  j: number
  beds: [string, string][]
}
export function IntrusionControls(props: Props) {
  const { mark: m, i, j, kind, beds, selectPart, update, base } = props
  const fields = controls(props),
    { set, num, text, toggle } = fields
  const { bodies, sw, fs } = strataLayout(m)
  const { spec, first, last, radius } = bodies[i]
  const q = ['intrusions', i],
    focus = 'intrusions:' + spec.id,
    key = 'texture:' + spec.id
  const active = kind === 'station' ? j : Math.floor((spec.sections.length - 1) / 2)
  const at = spec.sections[active],
    p = [...q, 'sections', active]
  const middle = active > 0 && active + 1 < spec.sections.length
  const pattern = (
    <PatternFields
      fields={fields}
      path={[...q, 'pattern']}
      value={spec.pattern}
      radius={radius}
      editing={kind === 'texture'}
      onDone={() => selectPart(focus)}
      onEdit={() => selectPart(key)}
      onPattern={(next) =>
        next ? set([...q, 'pattern'], next) : spec.pattern && selectPart(focus, removeStrataPart(m, key))
      }
    />
  )
  if (kind === 'texture') return <Section name="암맥 무늬">{pattern}</Section>
  return (
    <>
      <Section name={i + 1 + '번 암맥'}>
        <p className="science-help">
          원을 끌어 중심을 옮기고 양쪽 삼각형으로 폭을 바꿉니다. Shift를 누르면 중심을 유지합니다.
        </p>
        {m.fault && (
          <>
            <Pick
              label="관입 시점"
              value={spec.faulted ? 'before' : 'after'}
              options={[
                ['after', '단층 이후'],
                ['before', '단층 이전'],
              ]}
              change={(v) => {
                const faulted = v === 'before'
                set(q, {
                  ...spec,
                  faulted,
                  first: faulted ? m.fault!.first : m.beds[first].id,
                  last: faulted ? m.fault!.last : m.beds[last].id,
                })
              }}
            />
            {spec.faulted && <p className="science-help">단층과 같은 범위에서 단층을 따라 암맥이 어긋납니다.</p>}
          </>
        )}
        {!(m.fault && spec.faulted) && (
          <>
            <Pick
              label="위쪽 지층"
              value={beds[first][0]}
              options={beds.slice(0, last + 1)}
              change={(v) => set([...q, 'first'], v.slice(5))}
            />
            <Pick
              label="아래쪽 지층"
              value={beds[last][0]}
              options={beds.slice(first)}
              change={(v) => set([...q, 'last'], v.slice(5))}
            />
          </>
        )}
        <OffsetFields fields={fields} value={spec.label} label="암맥 표기" p={[...q, 'label']} fs={fs} leader />
        {text([...q, 'fill'], '암맥 색', 'white')}
        {num([...q, 'strokeWidth'], '윤곽선 굵기', sw, 0, 30, 0.05)}
        {toggle([...q, 'smooth'], '부드럽게 잇기', true)}
      </Section>
      <Section name="위치별 너비">
        <Pick
          label="너비점"
          value={'station:' + i + ':' + active}
          options={spec.sections.map((q, k): [string, string] => [
            'station:' + i + ':' + k,
            k === 0
              ? '위쪽 끝'
              : k + 1 === spec.sections.length
                ? '아래쪽 끝'
                : k + '번 · ' + Number((q.at * 100).toFixed(2)) + '%',
          ])}
          change={(v) => selectPart(v)}
        />
        {num([...p, 'center'], '가로 중심', 0, 0, m.width)}
        {num([...p, 'width'], '암맥 너비', 10, 0.1, m.width * 2)}
        {middle && (
          <Numeric
            name="깊이 (%)"
            value={at.at * 100}
            bounds={[
              spec.sections[active - 1].at * 100 + 0.0001,
              spec.sections[active + 1].at * 100 - 0.0001,
              0.1,
            ]}
            change={(v, merge) => update([[[...base, ...p, 'at'], v / 100]], merge ?? 'intrusion-depth')}
          />
        )}
        <div className="science-row">
          <button
            onClick={() => {
              const r = insertStation(m, i, Math.min(active, spec.sections.length - 2))
              if (r) selectPart(r.key, r.next)
            }}
          >
            <Plus />
            너비점
          </button>
          <button
            onClick={() =>
              set(
                [...q, 'sections'],
                spec.sections.map((s) => ({ ...s, width: at.width })),
              )
            }
          >
            모두 같은 폭
          </button>
          {middle && (
            <button onClick={() => selectPart(focus, removeStrataPart(m, 'station:' + i + ':' + active))}>
              <Trash2 />점 삭제
            </button>
          )}
        </div>
      </Section>
      <Section name="암맥 무늬">{pattern}</Section>
      <div className="science-row">
        <button className="remove" onClick={() => selectPart(beds[first][0], removeStrataPart(m, focus))}>
          <Trash2 />
          암맥 삭제
        </button>
      </div>
    </>
  )
}
