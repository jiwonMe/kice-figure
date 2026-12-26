import { t as tr } from '../../src/i18n/index'
import {
  Check,
  CornerUpLeft,
  ArrowLeftRight,
  PenTool,
  Spline,
  Scissors,
  Combine,
  MousePointer2,
  Unlink2,
  Hexagon,
  MoveDiagonal2,
  type LucideIcon,
} from 'lucide-react'
import { DropdownMenuItem, DropdownMenuShortcut, DropdownMenuSeparator } from '../components/ui/dropdown-menu'
import type { SelectionTools } from '../canvas/useSelection'
import type { StrokeAction } from '../../src/drawing/path-edit'
import './path-tools.css'

const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'
type PathChoice = {
  action: StrokeAction | 'continue'
  title: string
  short?: string
  icon: LucideIcon
  hint?: string
  key?: string
}
function actions(t: SelectionTools) {
  const path = t.path
  const list: PathChoice[] = []
  if (t.joinPaths || path?.join)
    list.push({
      action: 'join',
      title: tr('두 경로 잇기'),
      short: tr('잇기'),
      icon: Combine,
      key: mod + 'J',
      hint: tr('가까운 끝점을 잇고 먼저 선택한 선의 모양을 사용합니다.'),
    })
  if (!path) return list
  if (!t.parts.length) {
    list.push({ action: 'edit', title: tr('경로 편집'), icon: MousePointer2, key: 'Enter' })
  }
  if (path.canExtend)
    list.push({
      action: 'continue',
      title: tr('이어 그리기'),
      icon: PenTool,
      hint: path.fromStart ? tr('첫 점에서 이어 그립니다.') : tr('마지막 점에서 이어 그립니다.'),
    })
  if (path.points) {
    list.push(
      {
        action: 'smooth',
        title: tr('부드러운 점으로'),
        short: tr('부드럽게'),
        icon: Spline,
        hint: tr('접선을 만들고 양쪽 방향을 맞춥니다.'),
      },
      {
        action: 'corner',
        title: tr('모서리 점으로'),
        short: tr('모서리'),
        icon: CornerUpLeft,
        hint: tr('이 점의 양쪽 접선을 없앱니다.'),
      },
      {
        action: 'free',
        title: tr('접선 분리'),
        icon: Unlink2,
        hint: tr('Alt를 누르고 접선을 끌어도 양쪽을 따로 움직일 수 있습니다.'),
      },
    )
  }
  if (path.canCut) list.push({ action: 'split', title: tr('이 점에서 자르기'), icon: Scissors, short: tr('자르기') })
  if (path.canClose)
    list.push({ action: 'close', title: tr('경로 닫기'), short: tr('닫기'), icon: Hexagon, key: mod + 'J' })
  if (path.one && !path.points) {
    if (path.s.closed)
      list.push({
        action: 'open',
        title: tr('경로 열기'),
        short: tr('열기'),
        icon: Unlink2,
        hint: tr('마지막 점과 첫 점 사이의 구간을 없앱니다.'),
      })
    list.push({ action: 'reverse', title: tr('경로 방향 반전'), short: tr('방향 반전'), icon: ArrowLeftRight })
  }
  if (path.same)
    list.push({ action: 'all', title: tr('이 경로의 모든 점 선택'), short: tr('모든 점'), icon: MoveDiagonal2 })
  return list
}
export function PathMenu({ tools: t }: { tools: SelectionTools }) {
  const list = actions(t)
  if (!list.length) return null
  return (
    <>
      {list.map(({ action, title, icon: Icon, key, hint }) => (
        <DropdownMenuItem key={action} data-ui-hint={hint} onSelect={() => t.changePath(action)}>
          <Icon />
          {title}
          {key && <DropdownMenuShortcut>{key}</DropdownMenuShortcut>}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
    </>
  )
}
export function PathBar({ tools: t }: { tools: SelectionTools }) {
  const path = t.path
  if (!t.joinPaths && (!path || !t.parts.length)) return null
  const list = actions(t).filter((a) => a.action !== 'free' && a.action !== 'all')
  if (!list.length) return null
  return (
    <div
      className="float draw-hint path-tools"
      aria-label={tr('경로 도구')}
      role="toolbar"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <strong>{path?.points ? tr('{0}개 점', t.parts.length) : (path?.s.title ?? tr('경로'))}</strong>
      {list.map(({ action, title, short, icon: Icon, hint, key }) => (
        <button
          key={action}
          aria-label={title}
          data-ui-hint="" aria-description={title + (key ? '  ' + key : '') + (hint ? '\n' + hint : '')}
          onClick={() => t.changePath(action)}
        >
          <Icon />
          <span>{short ?? title}</span>
        </button>
      ))}
      {path && (
        <button data-ui-hint="" aria-description={tr('점 편집 종료')} aria-label={tr('경로 편집 완료')} onClick={() => t.choose(t.ids)}>
          <Check />
          <span>{tr('완료')}</span>
        </button>
      )}
    </div>
  )
}
