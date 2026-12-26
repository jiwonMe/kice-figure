import { t } from '../../src/i18n/index'
import { Slider } from '@/components/ui/slider'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { ScanLine, PenTool, HardDrive, Columns2, Eye, EyeOff, Image, Images, Layers2, Maximize, Minus, Plus, X } from 'lucide-react'
import type { ContourDrawingMark } from '../../src/drawing/contour-types'
import { OutlineTools } from './OutlineTools'
import type { TraceProps } from '../charts/digitize/TraceDialog'
import './reference.css'

const TraceDialog = lazy(() => import('../charts/digitize/TraceDialog'))

export type ReferenceImage = {
  local?: Blob
  keep?: boolean
  caption?: string
  name: string
  src: string
  width: number
  height: number
}
export type Reference = ReferenceImage & {
  mode: 'beside' | 'trace'
  hidden: boolean
  opacity: number
}
export const initialReference = (source: ReferenceImage): Reference => ({
  ...source,
  mode: 'beside',
  hidden: false,
  opacity: 0.3,
})

export async function readReference(file: File): Promise<ReferenceImage> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw new Error(t('PNG, JPEG 또는 WebP 파일을 선택하세요.'))
  const src = URL.createObjectURL(file)
  try {
    const image = new window.Image()
    image.src = src
    await image.decode()
    return {
      local: file.slice(0, file.size, file.type),
      name: file.name.replace(/\.[^.]+$/, ''),
      src,
      width: image.naturalWidth,
      height: image.naturalHeight,
    }
  } catch {
    URL.revokeObjectURL(src)
    throw new Error(t('이미지를 열 수 없습니다.'))
  }
}

/** The reference belongs to the workspace. Neither source pixels nor the viewport
 * enter the figure tree, so a trace can never leak into JSON or SVG output. */
export function CanvasSpace({
  reference: r,
  change,
  replace,
  page,
  insert,
  children,
}: {
  reference?: Reference
  change: (ref?: Reference) => void
  replace: () => void
  page: TraceProps['page']
  insert: (m: Parameters<TraceProps['insert']>[0] | ContourDrawingMark) => Promise<boolean> | undefined
  children: ReactNode
}) {
  const [tracing, trace] = useState(false)
  const pair = useRef<HTMLDivElement>(null)
  const [outline, select] = useState<HTMLImageElement>()
  const overlay = r && !r.hidden && r.mode === 'trace'
  useEffect(() => { select(undefined) }, [overlay, r?.src])
  const patch = (p: Partial<Reference>) => r && change({ ...r, ...p })
  return (
    <div className="canvas-space">
      {tracing && r && (
        <Suspense fallback={null}>
          <TraceDialog key={r.src} source={r.src} page={page} insert={insert} close={() => trace(false)} />
        </Suspense>
      )}
      {overlay && outline ? (
        <div className="reference-tools" role="toolbar" aria-label={t('윤곽 따기')}>
          <OutlineTools key={page.width + 'x' + page.height} image={outline} page={page} insert={insert} close={() => select(undefined)} />
        </div>
      ) : r && (
        <div className="reference-tools" role="toolbar" aria-label={t('참조 이미지')}>
          <button
            className="source-name"
            onClick={replace}
            data-ui-hint="" aria-description={t('{0} · 다른 원본 선택', r.name)}
            aria-label={t('다른 원본 선택')}
          >
            <Images />
            <span>{r.caption ?? r.name}</span>
          </button>
          <div className="reference-modes">
            <button
              aria-label={t('나란히')}
              data-ui-hint="" aria-description={t('원본과 작업물을 나란히 보기')}
              aria-pressed={!r.hidden && r.mode === 'beside'}
              onClick={() => patch({ mode: 'beside', hidden: false })}
            >
              <Columns2 />
              <span>{t('나란히')}</span>
            </button>
            <button
              aria-label={t('겹치기')}
              data-ui-hint="" aria-description={t('작업물 위에 원본 겹치기')}
              aria-pressed={!r.hidden && r.mode === 'trace'}
              onClick={() => patch({ mode: 'trace', hidden: false })}
            >
              <Layers2 />
              <span>{t('겹치기')}</span>
            </button>
          </div>
          <button className="trace-launch" data-ui-hint="" aria-description={t('원본에서 그래프의 선과 점 따기')} aria-label={t('그래프 따기')} onClick={() => trace(true)}>
            <ScanLine /><span>{t('그래프 따기')}</span>
          </button>
          {overlay && (
            <button className="trace-launch" aria-label={t('윤곽 따기')} data-ui-hint="" aria-description={t('원본의 한 부분을 편집 가능한 펜 경로로 따기')}
              onClick={() => select(pair.current?.querySelector<HTMLImageElement>('.trace-image') ?? undefined)}>
              <PenTool /><span>{t('윤곽 따기')}</span>
            </button>
          )}
          {overlay && (
            <label data-ui-hint={t('원본 불투명도')}>
              <Slider
                aria-label={t('원본 불투명도')}
                min={0}
                max={100}
                step={1}
                value={Math.round(100 * r.opacity)}
                onValueChange={(v) => patch({ opacity: v / 100 })}
                onPointerUp={(e) => e.currentTarget.blur()}
              />
              {Math.round(100 * r.opacity)}%
            </label>
          )}
          <button
            data-ui-hint="" aria-description={(r.hidden ? t('원본 표시') : t('원본 숨기기')) + ' (Shift R)'}
            aria-label={r.hidden ? t('원본 표시') : t('원본 숨기기')}
            aria-pressed={r.hidden}
            onClick={() => patch({ hidden: !r.hidden })}
          >
            {r.hidden ? <EyeOff /> : <Eye />}
          </button>
          {r.local && (
            <button
              className="keep-original"
              aria-label={t('원본 이미지도 브라우저에 저장')}
              aria-pressed={!!r.keep}
              data-ui-hint="" aria-description={r.keep ? t('원본 이미지 자동 저장 끄기') : t('이 원본 이미지도 브라우저에 자동 저장')}
              onClick={() => patch({ keep: !r.keep })}
            >
              <HardDrive />
              <span>{r.keep ? t('원본 포함') : t('원본도 저장')}</span>
            </button>
          )}
          <button data-ui-hint="" aria-label={t('원본 닫기')} onClick={() => change()}>
            <X />
          </button>
        </div>
      )}
      <div className="canvas-pair" ref={pair}>
        {r && <ReferencePane source={r} key={r.src} visible={!r.hidden && r.mode === 'beside'} />}
        {children}
      </div>
    </div>
  )
}

const home = { x: 0, y: 0, z: 1 }
function ReferencePane({ source, visible }: { source: ReferenceImage; visible: boolean }) {
  const [pose, set] = useState(home)
  const area = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; pointer: number } | null>(null)
  function zoom(factor: number, x = 0, y = 0) {
    set((p) => {
      const z = Math.min(16, Math.max(0.5, p.z * factor))
      return { z, x: x - ((x - p.x) * z) / p.z, y: y - ((y - p.y) * z) / p.z }
    })
  }
  useEffect(() => {
    const el = area.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const b = el.getBoundingClientRect()
      zoom(
        Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)),
        e.clientX - b.x - b.width / 2,
        e.clientY - b.y - b.height / 2,
      )
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  return (
    <div className="reference-pane" hidden={!visible}>
      <div
        className="reference-image"
        ref={area}
        data-ui-hint={t('휠로 확대 · 드래그로 이동 · 더블클릭으로 맞추기')}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX - pose.x, y: e.clientY - pose.y, pointer: e.pointerId }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (d && e.pointerId === d.pointer) set({ ...pose, x: e.clientX - d.x, y: e.clientY - d.y })
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onDoubleClick={() => set(home)}
      >
        <img
          draggable={false}
          src={source.src}
          alt={t('{0} 원본', source.name)}
          style={{ transform: 'translate(' + pose.x + 'px,' + pose.y + 'px) scale(' + pose.z + ')' }}
        />
      </div>
      <div className="reference-info">
        <Image />
        {t('원본')}
        <span>
          {source.width} × {source.height}
        </span>
        <button data-ui-hint="" aria-label={t('원본 축소')} onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button data-ui-hint="" aria-label={t('원본 맞추기')} onClick={() => set(home)}>
          <Maximize />
        </button>
        <button data-ui-hint="" aria-label={t('원본 확대')} onClick={() => zoom(1.25)}>
          <Plus />
        </button>
      </div>
    </div>
  )
}
