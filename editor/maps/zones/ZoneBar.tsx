import {
  Check,
  Undo2,
  X,
  Copy,
  Trash2,
  CornerDownRight,
  Spline,
  Plus,
  Waves,
  Blend,
  Layers,
  BringToFront,
  SendToBack,
  UnfoldHorizontal,
  type LucideIcon,
} from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import { coordinateGrid } from '../../../src/maps/coordinate-grid'
import type { MapPoint } from '../../../src/maps/map-edit'
import type { MapPart } from '../../../src/maps/map-drag'
import type { Studio } from '../useMapStudio'
import { zoneName } from './ZoneGlyphs'

export function ZoneBar({ s }: { s: Studio }) {
  const { pen, zone } = s,
    drawing = s.tool === 'zone'
  const z = drawing ? pen.wash : zone.row!
  const patch = drawing ? pen.shade : zone.patch
  const hint = drawing
    ? pen.sites.length + '점'
    : zone.points.length
      ? zone.points.length + '점 선택'
      : zone.ids.length > 1
        ? zone.ids.length + '개 영역'
        : '영역 ' + (zone.index + 1)
  const plane = s.m.type === 'worldMap' && coordinateGrid(s.m)
  const land = z.clip !== 'none'
  return (
    <div
      className="ms-road-bar ms-wash-bar"
      role="toolbar"
      aria-label={drawing ? '영역 그리기 도구' : '선택 영역 도구'}
    >
      <span className="ms-road-count">{hint}</span>
      {!plane && (
        <button
          aria-label="육지만 채우기"
          aria-pressed={land}
          data-ui-hint="" aria-description="육지만 채우기 · 해안선에 맞춰 자릅니다"
          onClick={() => patch({ clip: land ? 'none' : 'land' })}
        >
          <Waves />
          <span>{land ? '육지만' : '바다 포함'}</span>
        </button>
      )}
      <button
        aria-label="영역 빗금"
        data-ui-hint="" aria-description="빗금 켜기 또는 끄기"
        aria-pressed={z.pattern?.kind === 'hatch'}
        onClick={() =>
          patch(
            z.pattern?.kind === 'hatch'
              ? { pattern: undefined, fill: z.fill === '#ffffff' ? '#999999' : z.fill }
              : {
                  pattern: { kind: 'hatch', angle: 45, spacing: 6, size: 1, color: '#111111' },
                  fill: '#ffffff',
                  feather: undefined,
                },
          )
        }
      >
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M2 6L6 2 M2 11L11 2 M2 16L16 2 M7 16L16 7 M12 16L16 12" />
          <rect x="2" y="2" width="14" height="14" rx="2" />
        </svg>
      </button>
      <button
        aria-label="영역 번짐"
        aria-pressed={!!z.feather}
        data-ui-hint="" aria-description="부드럽게 번지는 음영"
        onClick={() =>
          patch(
            z.feather
              ? { feather: undefined }
              : { feather: 9, pattern: undefined, fill: z.fill === '#ffffff' ? '#999999' : z.fill },
          )
        }
      >
        <Blend />
      </button>
      <i />
      {drawing ? (
        <>
          <button
            data-ui-hint="" aria-description="직전 점 지우기 · Backspace"
            aria-label="직전 점 지우기"
            onClick={() => pen.step()}
            disabled={!pen.sites.length}
          >
            <Undo2 />
          </button>
          <button data-ui-hint="" aria-description="그리기 취소 · Esc" aria-label="영역 그리기 취소" onClick={s.cancelPen}>
            <X />
          </button>
          <button
            className="ms-pen-done"
            data-ui-hint="" aria-description="영역 완료 · Enter"
            aria-label="영역 완료"
            disabled={pen.sites.length < 3}
            onClick={() => pen.complete()}
          >
            <Check />
            <span>완료</span>
          </button>
        </>
      ) : (
        <>
          {!!zone.points.length && (
            <button
              data-ui-hint="" aria-description="모서리와 곡선 전환 · Alt+클릭"
              aria-label="꼭짓점 모서리"
              aria-pressed={zone.corner}
              onClick={zone.toggleCorner}
            >
              {zone.corner ? <CornerDownRight /> : <Spline />}
            </button>
          )}
          <button
            data-ui-hint=""
            aria-label="같은 스타일로 그리기"
            onClick={() => s.setTool('zone', zone.wash())}
          >
            <Plus />
          </button>
          <button data-ui-hint="" aria-description="영역 복제 · Ctrl/⌘+D" aria-label="영역 복제" onClick={zone.duplicate}>
            <Copy />
          </button>
          <button
            data-ui-hint="" aria-description={zone.points.length ? '선택한 꼭짓점 삭제' : '선택한 영역 삭제'}
            aria-label="선택 삭제"
            onClick={() => zone.remove()}
          >
            <Trash2 />
          </button>
          <button data-ui-hint="" aria-description="선택 해제" aria-label="영역 선택 해제" onClick={() => s.select([])}>
            <X />
          </button>
        </>
      )}
    </div>
  )
}
export function ZoneContext({
  s,
  hit,
  restore,
}: {
  s: Studio
  hit: { point: MapPoint; part: MapPart }
  restore: () => void
}) {
  const { zone: z, pen } = s
  const drawing = s.tool === 'zone'
  function item(Icon: LucideIcon, title: string, act: () => void, key?: string, disabled = false) {
    return (
      <ContextMenu.Item onSelect={act} disabled={disabled}>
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
        <ContextMenu.Label>
          {drawing ? '영역 그리기' : z.ids.length > 1 ? z.ids.length + '개 영역' : zoneName(z.row!, z.index)}
        </ContextMenu.Label>
        {drawing ? (
          <>
            {item(Check, '영역 완료', () => pen.complete(), 'Enter', pen.sites.length < 3)}
            {item(Undo2, '직전 점 지우기', () => pen.step(), '⌫', !pen.sites.length)}
            {item(X, '그리기 취소', s.cancelPen, 'Esc')}
          </>
        ) : (
          <>
            {hit.part === 'zoneEdge' && item(Plus, '여기에 꼭짓점 추가', () => z.insert(z.index, hit.point))}
            {!!z.points.length && (
              <>
                {item(
                  z.corner ? Spline : CornerDownRight,
                  z.corner ? '부드러운 점으로' : '모서리로',
                  z.toggleCorner,
                )}
                {item(
                  Trash2,
                  '꼭짓점 ' + z.points.length + '개 삭제',
                  () => z.remove(),
                  '⌫',
                  z.row!.vertices.length - z.points.length < 3,
                )}
                <ContextMenu.Separator />
              </>
            )}
            {item(UnfoldHorizontal, '꼭짓점 모두 선택', z.selectAll, '⌘A')}
            {item(Layers, '같은 스타일로 그리기', () => s.setTool('zone', z.wash()))}
            {item(Copy, '영역 복제', z.duplicate, '⌘D')}
            {z.ids.length === 1 && (
              <>
                {item(
                  BringToFront,
                  '앞으로 한 단계',
                  () => z.layer(1),
                  undefined,
                  z.index === s.m.zones!.length - 1,
                )}
                {item(SendToBack, '뒤로 한 단계', () => z.layer(-1), undefined, !z.index)}
              </>
            )}
            <ContextMenu.Separator />
            {item(Trash2, '영역 전체 삭제', () => z.remove(true))}
          </>
        )}
      </ContextMenu.Content>
    </ContextMenu.Portal>
  )
}
