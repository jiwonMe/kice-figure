import { t } from '../../src/i18n/index'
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
import { Section } from '../properties/PropertyControls'
import { rimActions } from '../../src/math/spatial/rims'
import { canBoundFill } from '../../src/math/fill-controls'
import { PointSlot } from './PointInspector'
import { BranchField } from './branches/BranchField'
import { pointKinds, unquote } from '../../src/math/source'
import { parentsOf } from '../../src/math/edit'
import type { MathDraft } from './useMathDraft'
import { Appearance, Values, isAppearance } from './inspector/Appearance'
import { StudioNumber, useStudioDials } from './inspector/StudioNumber'
import { FunctionForm } from './inspector/FunctionForm'
import type { FunctionDraft } from './inspector/useFunctionDraft'
import { usePointView } from './PointView'

type Actions = {
  formula: FunctionDraft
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
          data-ui-hint={t('{0} 선택', id)}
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

export function SelectionPanel({
  formula,
  draft: d,
  source,
  choose,
  construct,
  fill,
}: Actions & { fill?: () => void }) {
  const { selected: ids, source: s } = d
  const { numbers, switches } = useStudioDials()
  const q = s.byId.get(ids[0])
  if (!q) return null

  const { id, kind } = q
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
  const rim = rimActions(s, id)
  return (
    <>
      {!single && (
        <Section name={t('선택한 요소')} icon={Layers3} summary={t('{0}개', ids.length)}>
          <Links ids={ids} choose={choose} />
          {construct && (
            <button className="ms-construct" data-property-name={t('선택으로 작도')} onClick={construct}>
              <DraftingCompass />{t(' 선택으로 작도 ')}<ChevronRight />
            </button>
          )}
          {canBoundFill(s, ids) ? (
            <>
              <div className="km-actions">
                <button className="km-primary" disabled={!fill || d.busy} onClick={fill}>
                  {t('선택한 선으로 채우기')}
                </button>
              </div>
              <p>
                {fill
                  ? t('선택한 선만 경계로 사용합니다. 안쪽의 다른 선과 좌표축은 무시합니다.')
                  : t('색칠할 영역 안쪽을 클릭하세요.')}
              </p>
            </>
          ) : (
            <p>{t('우클릭으로 선택한 점을 잇거나 중점과 원 등을 만들 수 있어요.')}</p>
          )}
        </Section>
      )}
      {rim.length > 0 && (
        <div className="ms-quick">
          {rim.map(({ title, create }) => (
            <button key={title} disabled={d.busy} onClick={() => void d.edit(create, { arrange: true })}>
              {title}
            </button>
          ))}
        </div>
      )}

      {single && graph && (
        <Section name={t('함수식과 정의역')} icon={FunctionSquare} summary={unquote(q.positional[0])} keepMounted>
          <FunctionForm model={formula} busy={d.busy} />
        </Section>
      )}
      {single && location && (
        <Section
          name={t('위치와 조건')}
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
              <span>{t('연결')}</span>
              <Links ids={parents} choose={choose} />
            </div>
          )}
          {!shape.length && !connected && (
            <div className="ms-quick ms-derived" data-property-actions="">
              <button onClick={() => source(q.index)}>
                <CodeXml />
                {t('원문에서 조건 보기')}
              </button>
            </div>
          )}
        </Section>
      )}
      {single && !location && <Values name={t('모양과 크기')} icon={Settings2} values={shape} />}
      <Appearance draft={d} rows={rows} numbers={dials} switches={switches} />
      {related && !location && (
        <Section name={t('연결된 요소')} icon={Link2} summary={parents.join(' · ')}>
          <Links ids={parents} choose={choose} />
        </Section>
      )}
      {single && !related && !shared && !graph && (
        <div className="ms-quick ms-derived" data-property-actions="">
          <button onClick={() => source(q.index)}>
            <CodeXml />
            {t('원문에서 조건 보기')}
          </button>
        </div>
      )}
    </>
  )
}
