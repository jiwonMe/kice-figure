import {
  CodeXml,
  FunctionSquare,
  Layers3,
  Link2,
  LocateFixed,
  Settings2,
  DraftingCompass,
  ChevronRight,
} from 'lucide-react'
import { Pick } from '../properties/DialFields'
import { Section } from '../properties/PropertyControls'
import { PointSlot } from './PointInspector'
import { BranchField } from './branches/BranchField'
import { pointKinds, quote, setFields, unquote } from '../../src/math/source'
import { parentsOf } from '../../src/math/edit'
import type { MathDraft } from './useMathDraft'
import { Appearance, Values, isAppearance } from './inspector/Appearance'
import { StudioNumber, useStudioDials } from './inspector/StudioNumber'
import { FunctionForm } from './inspector/FunctionForm'
import { usePointView } from './PointView'

type Actions = {
  draft: MathDraft
  source: (line: number) => void
  choose: (ids: string[]) => void
  construct?: () => void
}

function Links({ ids, choose }: { ids: string[]; choose: Actions['choose'] }) {
  const { highlight } = usePointView()
  return (
    <div className="ms-quick ms-links" onPointerLeave={() => highlight()}>
      {ids.map((id) => (
        <button
          type="button"
          key={id}
          data-ui-hint={id + ' 선택'}
          onPointerEnter={() => highlight(id)}
          onFocus={() => highlight(id)}
          onBlur={() => highlight()}
          onClick={() => {
            highlight()
            choose([id])
          }}
        >
          {id}
        </button>
      ))}
    </div>
  )
}

export function SelectionPanel({ draft: d, source, choose, construct }: Actions) {
  const {
    selected: ids,
    source: s,
    mark: { dsl },
  } = d
  const { numbers, switches } = useStudioDials()
  const q = s.byId.get(ids[0])
  if (!q) return null

  const { id, kind, fields: f } = q
  const rows = ids.flatMap((k) => s.byId.get(k) ?? [])
  const dials = numbers.filter((v) => !v.name.startsWith('변수 '))
  const single = ids.length === 1
  const point = pointKinds.has(kind)
  const graph = kind === 'Function'
  const parents = parentsOf(s, q)
  const shape = dials.filter((v) => !isAppearance(v) && !(graph && ['x 시작', 'x 끝'].includes(v.name)))
  const location = point || kind === 'Text'
  const connected = parents.length > 0
  const shared = dials.length || switches.some((v) => v.name === '점선' || v.name === '빗금')
  const related = single && (connected || location)

  return (
    <>
      {!single && (
        <Section name="선택한 요소" icon={Layers3} summary={ids.length + '개'}>
          <Links ids={ids} choose={choose} />
          {construct && (
            <button className="ms-construct" data-property-name="선택으로 작도" onClick={construct}>
              <DraftingCompass /> 선택으로 작도 <ChevronRight />
            </button>
          )}
          {!shared && <p>우클릭으로 선택한 점을 잇거나 중점과 원 등을 만들 수 있어요.</p>}
        </Section>
      )}

      {single && graph && (
        <Section name="함수식과 정의역" icon={FunctionSquare} summary={unquote(q.positional[0])} keepMounted>
          <FunctionForm key={JSON.stringify([q.positional[0], f.xMin, f.xMax])} q={q} draft={d} close={() => {}} />
          <div className="ms-pair">
            {['startMark', 'endMark'].map((k, i) => (
              <Pick
                key={k}
                label={i ? '끝점' : '시작점'}
                value={unquote(f[k])}
                options={[
                  ['', '없음'],
                  ['open', '○'],
                  ['closed', '●'],
                ]}
                change={(v) =>
                  void d.edit(() => ({ dsl: setFields(dsl, id, { [k]: v ? quote(v) : undefined }), ids }))
                }
              />
            ))}
          </div>
        </Section>
      )}
      {single && location && (
        <Section
          name="위치와 조건"
          icon={LocateFixed}
          summary={connected ? parents.join(' · ') : shape.map((q) => q.value).join(', ')}
          keepMounted
        >
          <PointSlot ids={ids} />
          <BranchField ids={ids} />
          {shape.map(({ chip: _, ...v }) => (
            <StudioNumber
              key={v.name}
              {...v}
              dial={v.name.includes('각') && v.bounds[0] < 0 ? 'angle' : undefined}
            />
          ))}
          {connected && (
            <div className="ms-related">
              <span>연결</span>
              <Links ids={parents} choose={choose} />
            </div>
          )}
          {!shape.length && !connected && (
            <div className="ms-quick ms-derived" data-property-actions="">
              <button onClick={() => source(q.index)}>
                <CodeXml />
                원문에서 조건 보기
              </button>
            </div>
          )}
        </Section>
      )}
      {single && !location && <Values name="모양과 크기" icon={Settings2} values={shape} />}
      <Appearance draft={d} rows={rows} numbers={dials} switches={switches} />
      {related && !location && (
        <Section name="연결된 요소" icon={Link2} summary={parents.join(' · ')}>
          <Links ids={parents} choose={choose} />
        </Section>
      )}
      {single && !related && !shared && !graph && (
        <div className="ms-quick ms-derived" data-property-actions="">
          <button onClick={() => source(q.index)}>
            <CodeXml />
            원문에서 조건 보기
          </button>
        </div>
      )}
    </>
  )
}
