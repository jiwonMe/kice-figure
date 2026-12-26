import { t as tr } from '../../src/i18n/index'
import {
  ArrowRight,
  CopyPlus,
  Eye,
  EyeOff,
  Group,
  LayoutGrid,
  MessagesSquare,
  NotebookPen,
  Trash2,
  Ungroup,
  X,
  type LucideIcon,
} from 'lucide-react'
import { sharedStyle } from '../../src/workspace/layer-selection'
import { label, node, type Document, type Update } from '../model'
import { Numeric, Section } from '../properties/PropertyControls'
import { PaintField } from '../properties/PaintField'
import { LayerIcon } from './Layers'
import { partSelection } from './selection'
import type { Command, SelectionTools } from './useSelection'

const styles = [
  ['fontSize', tr('글자 크기')],
  ['strokeWidth', tr('선 굵기')],
  ['fill', tr('채움 색')],
  ['stroke', tr('선 색')],
] as const

export function SharedStyles({ doc, ids, update }: { doc: Document; ids: string[]; update: Update }) {
  const rows = styles.flatMap(([name, title]) => {
    const field = sharedStyle(doc, ids, name)
    return field ? [{ name, title, field }] : []
  })
  if (!rows.length) return null
  const varied = rows.filter(({ field }) => field.mixed)
  return (
    <Section name={tr('공통 스타일')} summary={varied.length ? tr('혼합 {0}개', varied.length) : tr('{0}개 속성', rows.length)}>
      {rows.map(({ name, title, field }) => {
        const key = ids.join('/') + name
        if (typeof field.value !== 'number')
          return (
            <PaintField
              key={key}
              name={title}
              value={field.value}
              mixed={field.mixed}
              change={(v, merge) => update(field.write(v), merge)}
            />
          )
        const bounds: [number, number, number] = name === 'fontSize' ? [1, 100000, 0.1] : [0.01, 100000, 0.05]
        return (
          <Numeric
            key={key}
            name={title}
            value={field.value}
            bounds={bounds}
            mixed={
              field.range && {
                range: field.range,
                shift: (delta, token) => update(field.shift(delta, bounds[0], bounds[1]), token),
              }
            }
            change={(v, token) => update(field.write(v), token)}
          />
        )
      })}
      {varied.some(({ field }) => field.range) && (
        <p className="science-help">{tr('숫자를 입력하면 같은 값으로 맞춥니다. 이름을 끌면 값의 차이를 유지합니다.')}</p>
      )}
    </Section>
  )
}

export function BatchActions({ tools: t }: { tools: SelectionTools }) {
  const action = (command: Command, label: string, Icon: LucideIcon, hint?: string) => (
    <button
      type="button"
      data-property-kind="action"
      data-property-name={label}
      data-command={command}
      data-ui-hint={hint}
      onClick={() => t.run(command)}
    >
      <Icon />
      {label}
    </button>
  )
  return (
    <Section name={tr('선택 항목 작업')}>
      <div className="multi-actions">
        {t.canGroup && action('group', t.atoms ? tr('입자 묶기') : tr('그룹으로 묶기'), Group)}
        {t.canRelease && action('ungroup', t.atoms ? tr('입자 묶음 해제') : tr('그룹 해제'), Ungroup)}
        {t.canConnect && action('connect', t.atoms ? tr('점선 결합') : tr('연결'), ArrowRight, tr('선택한 순서로 연결'))}
        {t.canArrange && action('arrange', tr('비교·선택지 배치'), LayoutGrid)}
        {t.canWrapDialogue && action('dialogue', tr('대화문으로 감싸기'), MessagesSquare)}
        {t.canWrapPaper && action('paper', tr('자료지로 감싸기'), NotebookPen)}
      </div>
      <div className="multi-actions secondary">
        {(!t.inside || t.canCopyParts) && action(t.inside ? 'partDuplicate' : 'duplicate', tr('복제'), CopyPlus)}
        {!t.inside && action('hide', t.allHidden ? tr('표시') : tr('숨기기'), t.allHidden ? Eye : EyeOff)}
        {action(t.inside ? 'partDelete' : 'delete', tr('삭제'), Trash2)}
      </div>
    </Section>
  )
}

export function SelectionList({ tools: t, doc }: { tools: SelectionTools; doc: Document }) {
  const { ids, parts, inside } = t
  const selected = inside
    ? parts.map((q, j) => ({ key: q.focus, text: t.handles[j]?.label ?? q.label ?? q.focus }))
    : ids.map((id) => ({ key: id, text: label(node(doc, id), Number(id.split('.').at(-1))) }))
  function choose(k: string, keep: boolean) {
    if (inside)
      t.select(
        partSelection(
          ids[0],
          parts.filter((q) => (q.focus === k) === keep),
        ),
      )
    else t.choose(ids.filter((id) => (id === k) === keep))
  }
  return (
    <Section name={tr('선택 목록')} summary={t.count + (inside ? tr('개 요소') : tr('개 레이어'))}>
      <div className="picked-items">
        {selected.map(({ key, text }, i) => (
          <div className="selection-item" key={key}>
            <button onClick={() => choose(key, true)} data-ui-hint={tr('{0}만 선택', text)}>
              <small aria-hidden="true">{i + 1}</small>
              {!inside && <LayerIcon m={node(doc, key)} />}
              <span>{text}</span>
            </button>
            <button data-ui-hint="" aria-label={tr('{0} 선택에서 제외', text)} onClick={() => choose(key, false)}>
              <X />
            </button>
          </div>
        ))}
      </div>
      <div className="multi-footer">
        <span>{tr('Shift 클릭으로 추가·제외')}</span>
        <button
          type="button"
          onClick={() => t.run('clear')}
          data-property-name={tr('선택 해제')}
          data-property-kind="action"
        >
          {tr('선택 해제')}
        </button>
      </div>
    </Section>
  )
}
