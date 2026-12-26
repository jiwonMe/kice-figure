import { t } from '../../src/i18n/index'
import { useMemo, useState } from 'react'
import { Frame, Scaling, Scan, MoveDiagonal2 } from 'lucide-react'
import { pageMotion, edges, contentBox, type PageEdge } from '../../src/workspace/artboard'
import type { LayerBox, LayerBounds } from '../../src/workspace/layer-geometry'
import type { Document, Update } from '../model'
import { Numeric } from '../properties/PropertyControls'
import { Badge, formatSize, FrameCorner } from './GripPrimitives'
import './artboard.css'

export type FitPage = (margin: number, extend?: boolean) => void

export function ArtboardOptions({ doc, update, fit }: { doc: Document; update: Update; fit: FitPage }) {
  const [margin, pad] = useState(12)
  const empty = !doc.marks?.length
  const presets = [
    [t('한 칸'), 330, 330],
    [t('가로'), 660, 353],
    [t('세로'), 353, 660],
    [t('두 칸'), 900, 420],
  ] as const
  return (
    <div className="artboard-options">
      {empty ? (
        <div className="paper-presets">
          {presets.map(([name, w, h]) => (
            <button
              key={name}
              data-ui-hint="" aria-description={w + ' × ' + h}
              aria-pressed={doc.page?.width === w && doc.page.height === h}
              onClick={() =>
                update([
                  [['page', 'width'], w],
                  [['page', 'height'], h],
                ])
              }
            >
              <i style={{ width: Math.min(22, (22 * w) / h), height: Math.min(15, (15 * h) / w) }} />
              {name}
            </button>
          ))}
        </div>
      ) : (
        <>
          <Numeric name={t('바깥 여백')} value={margin} bounds={[0, 1000, 1]} change={pad} />
          <button
            className="fit-command"
            data-ui-hint="" aria-description={t('표시된 모든 레이어에 맞춰 바깥 여백을 정합니다.')}
            onClick={() => fit(margin)}
          >
            <Scan />
            {t('내용에 맞추기')}
          </button>
          <button
            className="fit-command"
            data-ui-hint="" aria-description={t('기존 종이를 유지하며 밖으로 나온 부분까지 늘립니다.')}
            onClick={() => fit(margin, true)}
          >
            <Scaling />
            {t('잘린 부분까지 늘리기')}
          </button>
        </>
      )}
      <p>{t('가장자리를 드래그해 크기를 바꾸세요. Shift는 비율 유지, Alt는 중심 기준입니다.')}</p>
    </div>
  )
}
export function BoardCaption({
  width,
  height,
  select,
  bounds,
  fit,
}: {
  width: number
  height: number
  select: () => void
  bounds: LayerBounds
  fit?: FitPage
}) {
  const content = fit && contentBox(bounds)
  const clipped =
    content && (content.x < 0 || content.y < 0 || content.x + content.w > width || content.y + content.h > height)
  return (
    <>
      <button className="board-label" onClick={select}>
        <Frame />
        {t('아트보드 1')}
        <span>
          {formatSize(width)} × {formatSize(height)}
        </span>
      </button>
      {clipped && fit && (
        <button
          className="page-overflow"
          data-ui-hint="" aria-description={t('아트보드 밖의 요소까지 종이를 늘립니다')}
          onClick={() => fit(8, true)}
        >
          <MoveDiagonal2 />
          {t('잘린 부분까지 늘리기')}
        </button>
      )}
    </>
  )
}
export function PageHandles({ doc, z, draft }: { doc: Document; z: number; draft?: LayerBox }) {
  const page = doc.page!
  const { x, y, w, h } = draft ?? { x: 0, y: 0, w: page.width, h: page.height }
  const canMove = useMemo(() => !!pageMotion(doc), [doc])
  const hint = t('Shift 비율 유지 · Alt 중심 기준 · Ctrl/⌘ 소수 단위')
  return (
    <g className="paper-handles" transform={'translate(' + x * z + ' ' + y * z + ')'}>
      <rect display={draft ? undefined : 'none'} width={w * z} height={h * z}
        fill="#0d99ff09" stroke="currentColor" strokeWidth="1.5" />
      <Badge x={(w * z) / 2} y={h * z + 21} kind="readout" text={draft ? formatSize(w) + ' × ' + formatSize(h) : ''} />
      {(Object.keys(edges) as PageEdge[]).map((side) => {
        const corner = side.length === 2
        if (!canMove && (side.includes('w') || side.includes('n'))) return null
        if (!corner && (side === 'e' || side === 'w' ? h : w) * z < 36) return null
        const u = side.includes('e') ? 1 : side.includes('w') ? 0 : 0.5
        const v = side.includes('s') ? 1 : side.includes('n') ? 0 : 0.5
        const name = t('아트보드 {0} 크기', t(edges[side]))
        const scale = ' scale(' + (u === 1 ? -1 : 1) + ' ' + (v === 1 ? -1 : 1) + ')'
        return (
          <g
            key={side}
            role="button"
            aria-label={name}
            className="paper-edge"
            data-page-edge={side}
            aria-description={hint}
            data-value={formatSize(w) + ' × ' + formatSize(h)}
            transform={
              'translate(' + w * z * u + ' ' + h * z * v + ')' + (corner ? scale : u === 0.5 ? '' : ' rotate(90)')
            }
            style={{ cursor: side + '-resize' }}
          >
            {corner ? (
              <>
                <rect className="handle-target" x={-7} y={-7} width={18} height={18} />
                <FrameCorner />
              </>
            ) : (
              <>
                <rect className="handle-target" x={-17} y={-7} width={34} height={14} />
                <rect
                  className="paper-grip"
                  x={-10}
                  y={-2}
                  width={20}
                  height={4}
                  rx={2}
                  stroke="currentColor"
                  fill="white"
                />
              </>
            )}
          </g>
        )
      })}
    </g>
  )
}
