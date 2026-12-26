import { t } from '../../../src/i18n/index'
import { useMemo, useState } from 'react'
import { Popover } from 'radix-ui'
import { Plus, X } from 'lucide-react'
import { availableRelations } from '../../../src/math/relations/edit'
import { describeRelation, relations } from '../../../src/math/relations/spec'
import type { Source } from '../../../src/math/source'
import type { MathDiagramMark } from '../../../src/math/types'
import { PointPanelHeader } from '../PointPanelHeader'
import type { Output } from '../math-runtime'
import { RelationForm } from './RelationForm'
import { RelationIcon } from './RelationIcon'
import './relations.css'

export { RelationIcon }

export function useRelations(source: Source, ids: string[], rule?: string) {
  const [opened, set] = useState(false)
  const existing = useMemo(
    () => relations(source).filter((r) => (rule ? r.row.id === rule : ids.every((k) => r.ids.includes(k)))),
    [source, ids.join(','), rule],
  )
  const allow = !rule && availableRelations(ids.length).length > 0
  const visible = !!existing.length || allow
  return {
    visible,
    allow,
    existing,
    opened: visible && opened,
    set: (v: boolean) => set(v),
    width: !visible ? 0 : ids.length === 1 ? 28 : 56,
  }
}

export type RelationProps = {
  state: ReturnType<typeof useRelations>
  ids: string[]
  summary?: string
  source: Source
  output: Output
  mark: MathDiagramMark
  offset: number
  side: 'top' | 'bottom' | 'left' | 'right'
  align: 'start' | 'center' | 'end'
  preview: (draft?: Output) => void
  apply: (dsl: string, ids: string[]) => void
}

export function RelationAction(props: RelationProps) {
  const { state, ids } = props
  const caption = props.summary
    ? t('{0} 작도 조건', props.summary)
    : ids.length === 1
      ? t('{0} 작도 조건', ids[0])
      : t('점 {0}개 작도 조건', ids.length)
  if (!state.visible) return null
  return (
    <Popover.Root open={state.opened} onOpenChange={state.set}>
      <Popover.Trigger asChild>
        <button
          type="button"
          data-slot="point-relations"
          className="mc-rel-trigger"
          style={{ width: state.width }}
          aria-label={caption}
          data-ui-hint="" aria-description={
            state.existing.length
              ? t('{0} · 조건 편집', state.existing.map(describeRelation).join(' · '))
              : t('작도 조건 · 길이와 각도 유지')
          }
        >
          {props.summary && <span>{props.summary}</span>}
          <RelationIcon kind={state.existing[0]?.kind} />
          {ids.length > 1 && t('조건')}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="mc-position-panel mc-construct-panel mc-rel-panel"
          aria-label={caption}
          side={props.side}
          align={props.align}
          sideOffset={props.offset}
          collisionPadding={10}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onEscapeKeyDown={(e) => {
            e.preventDefault()
            state.set(false)
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <RelationPanel key={ids.join(',')} {...props} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function RelationPanel(props: RelationProps) {
  const { state } = props
  const [id, choose] = useState<string | undefined>(state.existing[0]?.row.id)
  const current = state.existing.find((r) => r.row.id === id)
  return (
    <>
      <PointPanelHeader>
        <strong>{t('작도 조건')}</strong>
        {state.allow && state.existing.length > 0 && (
          <button
            type="button"
            aria-label={t('다른 조건 추가')}
            data-ui-hint=""
            onClick={() => choose(undefined)}
          >
            <Plus />
          </button>
        )}
        <button type="button" aria-label={t('조건 편집 닫기')} data-ui-hint="" aria-description={t('닫기 (Esc)')} onClick={() => state.set(false)}>
          <X />
        </button>
      </PointPanelHeader>
      {!!state.existing.length && (
        <div className="mc-rel-list" role="group" aria-label={t('적용한 조건')}>
          {state.existing.map((r) => (
            <button key={r.row.id} type="button" aria-pressed={r === current} onClick={() => choose(r.row.id)}>
              <RelationIcon kind={r.kind} />
              {describeRelation(r)}
            </button>
          ))}
        </div>
      )}
      <RelationForm key={current?.row.id ?? 'new'} {...props} current={current} />
    </>
  )
}
