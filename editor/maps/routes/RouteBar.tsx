import { t } from '../../../src/i18n/index'
import {
  ArrowLeftRight,
  Check,
  Circle,
  CornerDownRight,
  GitFork,
  Plus,
  Spline,
  Trash2,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import { trackWidth, changeTrack } from '../../../src/graphics/route-stroke'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { MapPart } from '../../../src/maps/map-drag'
import type { RouteStyle } from '../../../src/maps/routes/draw'
import type { Studio } from '../useMapStudio'
import { Measure } from '../MapInputs'

const types = [t('단선'), t('이중선'), t('철도')] as const
const keys = [undefined, 'double', 'rail'] as const
export function TrackChoice({ style, change }: { style: RouteStyle; change: (patch: RouteStyle) => void }) {
  return (
    <div className="ms-stroke-kind" role="group" aria-label={t('노선 종류')}>
      {types.map((name, i) => (
        <button
          key={i}
          type="button"
          aria-label={name}
          data-ui-hint=""
          aria-pressed={style.track === keys[i]}
          onClick={() => change(changeTrack(style, keys[i]))}
        >
          <svg aria-hidden="true" viewBox="0 0 24 18" stroke="currentColor" strokeLinecap="round" fill="none">
            <path d={i === 1 ? 'M3 7H21M3 11H21' : 'M3 9H21'} strokeWidth={i === 0 ? 2 : 1.35} />
            {i === 2 && <path d="M5 5v8m4 -8v8m4 -8v8m4 -8v8" strokeWidth={1.2} />}
          </svg>
        </button>
      ))}
    </div>
  )
}
export function RouteBar({ s }: { s: Studio }) {
  const { tool, pen, road } = s
  const drawing = tool === 'track'
  const style = drawing ? pen.style : road.row!
  const patch = drawing ? pen.patch : road.patch
  const noun = style.boundary ? t('경계선') : t('노선')
  return (
    <div
      className="ms-road-bar"
      role="toolbar"
      aria-label={drawing ? t('{0} 그리기 도구', noun) : t('선택 {0} 도구', noun)}
    >
      <span className="ms-road-count">
        {drawing
          ? t('{0}점', pen.sites.length)
          : road.points.length
            ? t('{0}점 선택', road.points.length)
            : noun + ' ' + (road.index + 1)}
      </span>
      {style.boundary ? (
        <button
          className="mb-pen-dash"
          aria-label={t('경계선 파선')}
          aria-pressed={!!style.dash?.length}
          data-ui-hint="" aria-description={t('실선과 파선 전환')}
          onClick={() => patch({ dash: style.dash?.length ? [] : [3, 3] })}
        >
          <svg viewBox="0 0 24 18">
            <path d="M2 9H22" fill="none" stroke="currentColor" strokeWidth={1.75} strokeDasharray="5 3" />
          </svg>
        </button>
      ) : (
        <TrackChoice style={style} change={patch} />
      )}
      <Measure name={t('굵기')} value={trackWidth(style)} onChange={(strokeWidth, k) => patch({ strokeWidth }, k)} />
      <i />
      {drawing ? (
        <>
          <button
            data-ui-hint="" aria-description={t('직전 점 지우기 · Backspace')}
            aria-label={t('직전 점 지우기')}
            onClick={() => pen.step()}
            disabled={!pen.sites.length}
          >
            <Undo2 />
          </button>
          <button data-ui-hint="" aria-description={t('그리기 취소 · Esc')} aria-label={t('{0} 그리기 취소', noun)} onClick={s.cancelPen}>
            <X />
          </button>
          <button
            className="ms-pen-done"
            data-ui-hint="" aria-description={t('{0} 완료 · Enter', noun)}
            aria-label={t('{0} 완료', noun)}
            onClick={() => pen.complete()}
            disabled={pen.sites.length < 2}
          >
            <Check />
            <span>{t('완료')}</span>
          </button>
        </>
      ) : (
        <>
          {road.inner.length > 0 && (
            <button
              data-ui-hint="" aria-description={t('부드러운 점과 모서리 전환 · Alt+클릭')}
              aria-label={t('경유점 모서리')}
              aria-pressed={road.corner}
              onClick={road.toggleCorner}
            >
              {road.corner ? <CornerDownRight /> : <Spline />}
            </button>
          )}
          {road.inner.length === 1 && (
            <button aria-label={t('분기점으로 나누기')} data-ui-hint="" onClick={road.branch}>
              <GitFork />
            </button>
          )}
          <button aria-label={t('{0} 방향 바꾸기', noun)} data-ui-hint="" onClick={road.reverse}>
            <ArrowLeftRight />
          </button>
          <button aria-label={t('{0} 선택 해제', noun)} data-ui-hint="" onClick={() => s.select([])}>
            <X />
          </button>
        </>
      )}
    </div>
  )
}

export function RouteContext({
  s,
  hit,
  restore,
}: {
  s: Studio
  hit: { part: MapPart; point: MapPoint }
  restore: () => void
}) {
  const { road, pen } = s
  const drawing = s.tool === 'track'
  const noun = (drawing ? pen.style : road.row)?.boundary ? t('경계선') : t('노선')
  function item(Icon: LucideIcon, title: string, fn: () => void, key?: string, disabled = false) {
    return (
      <ContextMenu.Item onSelect={fn} disabled={disabled}>
        <Icon />
        {title}
        {key && <kbd>{key}</kbd>}
      </ContextMenu.Item>
    )
  }
  return (
    <ContextMenu.Portal>
      <ContextMenu.Content
        className="ms-menu"
        collisionPadding={8}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          restore()
        }}
      >
        <ContextMenu.Label>{drawing ? t('{0} 그리기', noun) : noun + ' ' + (road.index + 1)}</ContextMenu.Label>
        {drawing ? (
          <>
            {item(Check, t('{0} 완료', noun), () => pen.complete(), 'Enter', pen.sites.length < 2)}
            {item(Undo2, t('직전 점 지우기'), () => pen.step(), '⌫', !pen.sites.length)}
            {item(X, t('그리기 취소'), s.cancelPen, 'Esc')}
          </>
        ) : (
          <>
            {hit.part === 'road' && item(Plus, t('여기에 경유점 추가'), () => road.insert(road.index, hit.point))}
            {road.inner.length > 0 && (
              <>
                {item(
                  road.corner ? Spline : CornerDownRight,
                  road.corner ? t('부드러운 점으로') : t('모서리로'),
                  road.toggleCorner,
                )}
                {road.inner.length === 1 && item(GitFork, t('분기점으로 나누기'), road.branch)}
                {item(Trash2, t('경유점 {0}개 삭제', road.inner.length), () => road.remove(), '⌫')}
                <ContextMenu.Separator />
              </>
            )}
            {road.row?.via?.length ? item(Circle, t('경유점 모두 선택'), road.selectAll, '⌘A') : null}
            {item(ArrowLeftRight, t('방향 바꾸기'), road.reverse)}
            {road.row?.boundary
              ? item(Spline, t('노선으로 바꾸기'), () => road.boundary(false))
              : item(Spline, t('직접 경계로 바꾸기'), () => road.boundary(true))}
            {item(Trash2, t('{0} 전체 삭제', noun), () => road.remove(true))}
          </>
        )}
      </ContextMenu.Content>
    </ContextMenu.Portal>
  )
}
