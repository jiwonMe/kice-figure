import { t } from '../../../src/i18n/index'
import { CodeXml, DraftingCompass, Grid2X2, Layers3, Trash2, X, WandSparkles } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PropertyPanel, PropertyTools, Section } from '../../properties/PropertyControls'
import { propertyPage } from '../../panel-memory'
import type { MathDraft } from '../useMathDraft'
import type { useStudio } from '../useStudio'
import { MathExamples } from '../MathExamples'
import type { ExamplesPage } from './ExampleIndex'
import { SourceEditor, type SourceView } from './SourceEditor'
import { StudioDivider } from './StudioDivider'
import { focusField } from './focusField'
import { FunctionForm } from './FunctionForm'
import { RestoreMenu } from './RestoreMenu'
import { elementRows, Elements, type ElementRows } from './Elements'
import { SceneControls } from './SceneControls'
import { aids, StudioSwitch } from './StudioSwitch'
import { ElementIcon } from './ElementIcon'
import './panel.css'

export type Studio = ReturnType<typeof useStudio>
type Props = { draft: MathDraft; state: Studio }

function SelectionTitle({ draft: d, state: s, rows }: Props & { rows: ElementRows }) {
  const [restoring, restore] = useState(false)
  const blocked = d.busy || s.changed
  const ids = d.selected
  const q = d.source.byId.get(ids[0])
  const multiple = ids.length > 1
  const active = !q || multiple ? undefined : rows.find((row) => row.q.id === q.id)
  const title = multiple ? t('{0}개 선택', ids.length) : (q?.id ?? t('작도판'))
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
      <span aria-hidden="true">
        {multiple ? <Layers3 /> : q ? <ElementIcon row={q} linked={active?.bound} /> : <DraftingCompass />}
      </span>
      <div className="ms-identity-name">
        <b data-ui-hint={title} data-hint-overflow="">
          {title}
        </b>
        {active && (
          <small data-ui-hint={active.kind} data-hint-overflow="">
            {active.kind}
          </small>
        )}
      </div>
      <span className="ms-space" />
      <RestoreMenu draft={d} disabled={blocked} open={restoring} show={restore} />
      {q ? (
        <>
          <button aria-label={t('선택한 원문 보기')} data-ui-hint="" onClick={() => s.source(q.index)}>
            <CodeXml />
          </button>
          <button
            aria-label={t('선택한 요소 삭제')}
            className="ms-delete"
            data-ui-hint={t('선택한 요소 삭제 · Delete')}
            onClick={() => s.discard(s.remove)}
          >
            <Trash2 />
          </button>
          <button aria-label={t('선택 해제')} data-ui-hint={t('선택 해제 · Esc')} onClick={() => s.selectPanel([])}>
            <X />
          </button>
        </>
      ) : (
        <>
          {!!s.rows.length && (
            <button
              className="ms-arrange"
              aria-label={t('라벨 정리')}
              data-ui-hint={t('겹친 라벨과 여백을 자동으로 정리')}
              disabled={d.busy}
              onClick={() => void d.edit({ dsl: d.mark.dsl, ids }, { arrange: true })}
            >
              <WandSparkles />
              {t('라벨 정리')}
            </button>
          )}
          <button aria-label={t('전체 원문 편집')} data-ui-hint="" onClick={() => s.source(0)}>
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
  const rows = useMemo(() => (design ? elementRows(d.source) : []), [d.source, design])
  useLayoutEffect(() => {
    page.top = 0
    scroll.current?.scrollTo({ top: 0 })
  }, [focus, page])
  useLayoutEffect(() => {
    const name = s.graph ? t('함수식') : s.field
    if (!name || !design) return
    // Repeating a tool or following a moved axis label reopens its controls.
    const input = scroll.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      ':is(input,textarea)[aria-label="' + CSS.escape(name) + '"]',
    )
    return focusField(input)
  }, [s.graph, s.epoch, s.field, design])
  return (
    <>
      <StudioDivider panel={s.panel} />
      {design && <StudioDivider horizontal panel={s.panel} />}
      <PropertyPanel key={s.panel} studio="math" className="ms-side" page={design ? page : undefined}>
        <div className="km-tabs">
          <div role="group" aria-label={t('작도 패널')}>
            {(['design', 'source', 'examples'] as const).map((k, i) => (
              <button key={k} aria-pressed={s.panel === k} onClick={() => s.tab(k)}>
                {i === 1 && <CodeXml />}
                {[t('디자인'), t('원문'), t('예제')][i]}
              </button>
            ))}
          </div>
          {design ? <PropertyTools /> : <span className="ms-space" />}
          <button className="ms-mobile" aria-label={t('작도 패널 닫기')} data-ui-hint="" onClick={() => s.show(false)}>
            <X />
          </button>
        </div>
        {s.panel === 'source' ? (
          <SourceEditor draft={d} state={s} page={source} />
        ) : s.panel === 'examples' ? (
          <MathExamples draft={d} load={s.load} page={examples} />
        ) : (
          <>
            <SelectionTitle draft={d} state={s} rows={rows} />
            <div className="scroll ms-scroll" ref={scroll}>
              {s.graph && (
                <Section name={t('새 함수와 정의역')} keepMounted>
                  <FunctionForm model={s.formula} busy={d.busy} />
                </Section>
              )}
              {children}
              <SceneControls
                draft={d}
                initial={d.baseline}
                choose={(ids) => s.selectPanel(ids, { field: t('글자 X') })}
              />
              <Section
                name={t('작도 보조')}
                icon={Grid2X2}
                open={false}
                summary={
                  aids(s)
                    .filter((q) => q.checked)
                    .map((q) => q.short)
                    .join(' · ') || t('꺼짐')
                }
              >
                {aids(s).map(({ label, checked, hint, onChange }) => (
                  <StudioSwitch key={label} {...{ label, checked, hint, onChange }} />
                ))}
              </Section>
            </div>
            <Elements draft={d} state={s} rows={rows} />
          </>
        )}
      </PropertyPanel>
    </>
  )
}
