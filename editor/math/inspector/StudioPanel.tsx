import { CodeXml, DraftingCompass, Grid2X2, Layers3, Trash2, X, WandSparkles } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { PropertyPanel, PropertyTools, Section } from '../../properties/PropertyControls'
import { propertyPage } from '../../panel-memory'
import { kindTitle } from '../../../src/math/edit'
import { relationDial } from '../../../src/math/dials'
import { referencePoints } from '../usePointMotions'
import type { MathDraft } from '../useMathDraft'
import type { useStudio } from '../useStudio'
import { MathExamples } from '../MathExamples'
import type { ExamplesPage } from './ExampleIndex'
import { SourceEditor, type SourceView } from './SourceEditor'
import { StudioDivider } from './StudioDivider'
import { FunctionForm } from './FunctionForm'
import { RestoreMenu } from './RestoreMenu'
import { Elements } from './Elements'
import { SceneControls } from './SceneControls'
import { aids, StudioSwitch } from './StudioSwitch'
import { ElementIcon } from './ElementIcon'
import './panel.css'

export type Studio = ReturnType<typeof useStudio>
type Props = { draft: MathDraft; state: Studio }

function SelectionTitle({ draft: d, state: s }: Props) {
  const [restoring, restore] = useState(false)
  const blocked = d.busy || s.changed
  const ids = d.selected
  const q = d.source.byId.get(ids[0])
  const multiple = ids.length > 1
  const kind =
    !q || multiple
      ? ''
      : q.kind === 'FreePoint' && relationDial(d.source, q.id, referencePoints(d.source, d.result)) !== undefined
        ? '조건이 있는 점'
        : kindTitle(q)
  const title = multiple ? ids.length + '개 선택' : (q?.id ?? '작도판')
  return (
    <div
      className="ms-identity"
      onContextMenu={(e) => {
        if (blocked) return
        e.stopPropagation()
        e.preventDefault()
        restore(true)
      }}
    >
      <span aria-hidden="true">{multiple ? <Layers3 /> : q ? <ElementIcon row={q} /> : <DraftingCompass />}</span>
      <b data-ui-hint={title} data-hint-overflow="">
        {title}
      </b>
      {kind && <small>{kind}</small>}
      <span className="ms-space" />
      <RestoreMenu draft={d} disabled={blocked} open={restoring} show={restore} />
      {q ? (
        <>
          <button aria-label="선택한 원문 보기" data-ui-hint="" onClick={() => s.source(q.index)}>
            <CodeXml />
          </button>
          <button
            aria-label="선택한 요소 삭제"
            className="ms-delete"
            data-ui-hint="선택한 요소 삭제 · Delete"
            onClick={() => s.discard(s.remove)}
          >
            <Trash2 />
          </button>
          <button aria-label="선택 해제" data-ui-hint="선택 해제 · Esc" onClick={() => s.selectPanel([])}>
            <X />
          </button>
        </>
      ) : (
        <>
          {!!s.rows.length && (
            <button
              className="ms-arrange"
              aria-label="라벨 정리"
              data-ui-hint="겹친 라벨과 여백을 자동으로 정리"
              disabled={d.busy}
              onClick={() => void d.edit({ dsl: d.mark.dsl, ids }, { arrange: true })}
            >
              <WandSparkles />
              라벨 정리
            </button>
          )}
          <button aria-label="전체 원문 편집" data-ui-hint="" onClick={() => s.source(0)}>
            <CodeXml />
          </button>
        </>
      )}
    </div>
  )
}

export function StudioPanel({ draft: d, state: s, children }: Props & { children: ReactNode }) {
  const [page] = useState(propertyPage)
  const [examples] = useState<ExamplesPage>(() => ({}))
  const [source] = useState<SourceView>(() => ({}))
  const scroll = useRef<HTMLDivElement>(null)
  const focus = s.graph ? 'function' : d.selected.join(' ')
  const design = s.panel === 'design'
  useLayoutEffect(() => {
    page.top = 0
    scroll.current?.scrollTo({ top: 0 })
  }, [focus, page])
  useLayoutEffect(() => {
    const name = s.graph ? '함수식' : s.field
    if (!name || !design) return
    // Repeating a tool or following a moved axis label reopens its controls.
    const input = scroll.current?.querySelector<HTMLInputElement>('input[aria-label="' + CSS.escape(name) + '"]')
    if (!input) return
    input
      .closest('[data-property-section]')
      ?.querySelector<HTMLButtonElement>('[data-section-trigger][aria-expanded="false"]')
      ?.click()
    const handle = requestAnimationFrame(() => {
      input.focus({ preventScroll: true })
      input.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    return () => cancelAnimationFrame(handle)
  }, [s.graph, s.epoch, s.field, design])
  return (
    <>
      <StudioDivider panel={s.panel} />
      {design && <StudioDivider horizontal panel={s.panel} />}
      <PropertyPanel key={s.panel} studio="math" className="ms-side" page={design ? page : undefined}>
        <div className="km-tabs">
          <div role="group" aria-label="작도 패널">
            {(['design', 'source', 'examples'] as const).map((k, i) => (
              <button key={k} aria-pressed={s.panel === k} onClick={() => s.tab(k)}>
                {i === 1 && <CodeXml />}
                {['디자인', '원문', '예제'][i]}
              </button>
            ))}
          </div>
          {design ? <PropertyTools /> : <span className="ms-space" />}
          <button className="ms-mobile" aria-label="작도 패널 닫기" data-ui-hint="" onClick={() => s.show(false)}>
            <X />
          </button>
        </div>
        {s.panel === 'source' ? (
          <SourceEditor draft={d} state={s} page={source} />
        ) : s.panel === 'examples' ? (
          <MathExamples draft={d} load={s.load} page={examples} />
        ) : (
          <>
            <SelectionTitle draft={d} state={s} />
            <div className="scroll ms-scroll" ref={scroll}>
              {s.graph && (
                <Section name="새 함수와 정의역" keepMounted>
                  <FunctionForm model={s.formula} busy={d.busy} />
                </Section>
              )}
              {children}
              <SceneControls
                draft={d}
                initial={d.baseline}
                choose={(ids) => s.selectPanel(ids, { field: '글자 X' })}
              />
              <Section
                name="작도 보조"
                icon={Grid2X2}
                open={false}
                summary={
                  aids(s)
                    .filter((q) => q.checked)
                    .map((q) => q.short)
                    .join(' · ') || '꺼짐'
                }
              >
                {aids(s).map(({ label, checked, hint, onChange }) => (
                  <StudioSwitch key={label} {...{ label, checked, hint, onChange }} />
                ))}
              </Section>
            </div>
            <Elements draft={d} state={s} />
          </>
        )}
      </PropertyPanel>
    </>
  )
}
