import { t } from '../../src/i18n/index'
import { pieControls, type PiePart } from '../../src/maps/pie-controls'
import { pieKey, pieLayout } from '../../src/maps/pie-geometry'
import { changePies, renameSeries } from '../../src/maps/pie-edit'
import type { MapItem } from '../../src/maps/map-labels'
import { labelBox } from '../../src/graphics/diagram-label'
import { TrackGrip, NodeGrip } from '../canvas/GripPrimitives'
import type { Studio } from './useMapStudio'
import { MapTextInput } from './MapTextInput'
import { detailLabel } from './detail-items'

export function PieGrip({ part, w, h, angle }: { part: PiePart; w: number; h: number; angle: number }) {
  const turn = 'rotate(' + angle + ')'
  switch (part) {
    case 'pie':
      return (
        <>
          <circle className="handle-target" r={w / 2} />
          <circle className="part-outline" pointerEvents="none" r={w / 2} />
        </>
      )
    case 'pieKey':
    case 'pieValue':
      return (
        <>
          <rect className="handle-target" x={-w / 2} y={-h / 2} width={w} height={h} />
          <rect className="part-detail part-outline" x={-w / 2} y={-h / 2} width={w} height={h} />
        </>
      )
    case 'pieAngle':
      return (
        <g transform={turn}>
          <line className="part-guide" x1={0} y1={6} x2={0} y2={h + 6} />
          <circle className="handle-target" r={11} />
          <NodeGrip r={5.8} />
          <path d="M-2.9 0A3 3 0 1 1 0 2.9 M-2.9 -2V0H-.9" className="part-line" pointerEvents="none" />
        </g>
      )
    case 'pieEdge':
      return <TrackGrip angle={angle} />
    case 'pieRadius':
      return (
        <g transform={turn}>
          <circle className="handle-target" r={11} />
          <NodeGrip />
          <path d="M-2 -8L0 -10L2 -8M-2 8L0 10L2 8" className="part-detail part-line" />
        </g>
      )
    case 'pieHole':
      return (
        <>
          <circle className="part-detail part-guide" r={w / 2} cx={-w / 2} />
          <circle className="handle-target" r={9} />
          <circle r={3.6} fill="white" stroke="currentColor" strokeWidth={1.25} />
        </>
      )
  }
}
export function PieOverlay({ s, items, u }: { s: Studio; items: MapItem[]; u: number }) {
  const style = s.m.pieStyle
  if (!style || s.tool !== 'select') return null
  return (
    <g className="ms-pies">
      {items.map((q) => {
        if (!q.pin?.pie) return null
        const selected = s.ids.includes(q.id)
        const grips = pieControls(style, q.pin.pie, q, 1 / u).grips
        return (
          <g key={q.id}>
            {grips.map((g) => {
              if (!selected && g.part !== 'pie' && g.part !== 'pieValue') return null
              const hot = g.part === 'pie' && (selected || q.id === s.hover)
              return (
                <g
                  key={g.part + String(g.tip)}
                  data-ms={g.part}
                  data-key={q.id}
                  data-tip={g.tip}
                  className={'diagram-grip' + (hot ? ' is-selected' : '')}
                  style={{ cursor: g.cursor, color: '#0d99ff' }}
                  transform={'translate(' + g.x + ' ' + g.y + ') scale(' + u + ')'}
                >
                  <title>{g.title + ' · ' + g.value + ' · ' + g.hint}</title>
                  <PieGrip part={g.part} w={(g.width ?? 0) / u} h={(g.height ?? 0) / u} angle={g.angle} />
                </g>
              )
            })}
          </g>
        )
      })}
    </g>
  )
}

export function PieKeyOverlay({ s }: { s: Studio }) {
  const k = pieKey(s.m.pieStyle)
  if (!k || s.tool !== 'select') return null
  return (
    <g>
      <rect {...k.box} data-ms="pieKey" className="ms-drag-box" vectorEffect="non-scaling-stroke" />
      {k.rows.map((q, i) => (
        <rect
          key={i}
          data-ms="pieKey"
          data-tip={i}
          className="ms-drag-box"
          x={k.box.x}
          y={k.mark.y + q.midY - q.h / 2}
          width={k.box.width}
          height={q.h}
          vectorEffect="non-scaling-stroke"
        >
          <title>{t('{0} · 끌어서 범례 이동 · 더블클릭해 편집', q.entry.text)}</title>
        </rect>
      ))}
    </g>
  )
}

export function InlinePie({ s, z }: { s: Studio; z: number }) {
  const style = s.m.pieStyle
  if (!style) return null
  const [, part, n, ...tail] = s.editId.split(':')
  const i = Number(n),
    key = tail.join(':')
  if (part === 'pieKey') {
    const k = pieKey(style),
      q = k?.rows[i]
    if (!q || !k) return null
    return (
      <MapTextInput
        title={t('구성비 항목 이름')}
        original={q.entry.text}
        size={q.size}
        z={z}
        x={k.mark.x + (k.mark.indent! + q.w) / 2}
        y={k.mark.y + q.midY}
        limit={s.m.width}
        finishEdit={(text, ok) => {
          if (ok && text !== q.entry.text) s.change(renameSeries(s.m, i, text), s.ids)
          s.edit('')
        }}
      />
    )
  }
  const item = key.startsWith('detail:') ? detailLabel(s.m, key) : s.byId.get(key)
  const p = item?.pin?.pie
  if (!item || !p) return null
  const l = pieLayout(style, p, item.x, item.y)
  const q = l.arcs.find((a) => a.index === i)
  const b = q?.label && labelBox(q.label, q.anchor, l.fs)
  const original = q?.label?.text ?? p.center?.text ?? ''
  return (
    <MapTextInput
      title={q ? t('원그래프 수치 문구') : t('원그래프 가운데 문구')}
      original={original}
      size={b?.size ?? p.center?.fontSize ?? l.fs}
      z={z}
      limit={s.m.width}
      x={l.center.x + (b?.x ?? 0)}
      y={l.center.y + (b?.y ?? 0)}
      finishEdit={(text, ok) => {
        if (ok && text !== original)
          s.change(
            changePies(s.m, [item.id], (p) =>
              q
                ? { ...p, slices: p.slices.map((a, j) => (j === i ? { ...a, text: text || undefined } : a)) }
                : { ...p, center: { ...p.center, text } },
            ),
            s.ids,
          )
        s.edit('')
      }}
    />
  )
}
