import { t } from '../../src/i18n/index'
import { AlignCenterHorizontal, AlignCenterVertical, Link2, Unlink, Focus } from 'lucide-react'
import { plotLinkSelection, type LinkAction } from '../../src/charts/plot-links'
import type { SignalPlotMark } from '../../src/charts/signal-types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '../components/ui/dropdown-menu'

export type PlotLinks = NonNullable<ReturnType<typeof plotLinkSelection>> & { apply: (a: LinkAction) => void }

export function PlotLinkMenu({ links, nested }: { links: PlotLinks; nested?: boolean }) {
  const { x, y, apply } = links
  const joined = x.linked || y.linked
  const choices = (
    <>
      <DropdownMenuLabel>{x.ready || y.ready ? t('처음 선택한 점 기준') : t('함께 움직이는 좌표')}</DropdownMenuLabel>
      {x.ready && !x.same && (
        <DropdownMenuItem onSelect={() => apply('x')}>
          <AlignCenterVertical />
          {t('X값 연결 · 같은 가로 위치')}
        </DropdownMenuItem>
      )}
      {y.ready && !y.same && (
        <DropdownMenuItem onSelect={() => apply('y')}>
          <AlignCenterHorizontal />
          {t('Y값 연결 · 같은 높이')}
        </DropdownMenuItem>
      )}
      {x.ready && y.ready && !(x.same && y.same) && (
        <DropdownMenuItem onSelect={() => apply('both')}>
          <Focus />{t('한 점으로 연결')}
        </DropdownMenuItem>
      )}
      {x.linked && (
        <DropdownMenuItem onSelect={() => apply('detachX')}>
          <Unlink />
          {t('X값 연결 풀기')}
        </DropdownMenuItem>
      )}
      {y.linked && (
        <DropdownMenuItem onSelect={() => apply('detachY')}>
          <Unlink />
          {t('Y값 연결 풀기')}
        </DropdownMenuItem>
      )}
      {x.linked && y.linked && (
        <DropdownMenuItem onSelect={() => apply('detach')}>
          <Unlink />{t('두 축 모두 풀기')}
        </DropdownMenuItem>
      )}
    </>
  )
  if (nested)
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Link2 />
          {t('좌표 연결')}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="selection-menu">{choices}</DropdownMenuSubContent>
      </DropdownMenuSub>
    )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button data-ui-hint="" aria-description={t('같은 높이나 위치로 함께 이동')} aria-label={t('좌표 연결')} aria-pressed={joined}>
          <Link2 />
          <span>{joined ? t('연결됨') : t('연결')}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="selection-menu" align="start">
        {choices}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function PlotLinkFields({
  mark,
  focus,
  change,
}: {
  mark: SignalPlotMark
  focus: string
  change: (next: SignalPlotMark) => void
}) {
  const links = plotLinkSelection(mark, [focus])
  if (!links) return null
  return (
    <div className="science-row">
      {(['x', 'y'] as const).map((axis) => {
        const group = links[axis]
        if (!group.linked) return null
        const label = t('{0}값', axis.toUpperCase())
        return (
          <button
            key={axis}
            data-ui-hint=""
            aria-label={t('{0} 연결 풀기', label)}
            onClick={() => change(links.change(axis === 'x' ? 'detachX' : 'detachY'))}
          >
            <Unlink />
            {t('{0} 연결 {1}개', label, group.count)}
          </button>
        )
      })}
    </div>
  )
}
