import { t } from '../../../src/i18n/index'
import { useState } from 'react'
import { windKey } from '../../../src/maps/wind/geometry'
import { windControls } from '../../../src/maps/wind/controls'
import { compass, windCaption } from '../../../src/maps/wind/model'
import { changeWind, setWindValue, styleWind } from '../../../src/maps/wind/edit'
import type { WindPart } from '../../../src/maps/wind/drag'
import type { MapItem } from '../../../src/maps/map-labels'
import { pinIndex } from '../../../src/maps/map-labels'
import type { MapTarget } from '../../../src/maps/map-drag'
import type { MapObject } from '../../../src/maps/map-places'
import type { Studio } from '../useMapStudio'
import { detailLabel } from '../detail-items'
import { MapTextInput } from '../MapTextInput'

type Grip = { part: WindPart; angle: number; stem?: number; diameter?: number; height?: number; full?: boolean }
export function WindGrip({ part, angle, stem = 0, diameter = 0, height = 0, full }: Grip) {
  if (part === 'windKey')
    return <rect x={-diameter / 2} y={-height / 2} width={diameter} height={height} className="handle-target" />
  if (part === 'wind')
    return (
      <>
        <circle
          className={full ? 'handle-target' : undefined}
          r={diameter / 2}
          fill={full ? 'transparent' : 'none'}
          stroke="transparent"
          strokeWidth={11}
          pointerEvents={full ? 'all' : 'stroke'}
        />
        <circle r={diameter / 2} fill="none" stroke="currentColor" strokeWidth={1.2} pointerEvents="none" />
      </>
    )
  const field = part === 'windValue'
  return (
    <g transform={'rotate(' + angle + ')'}>
      {stem > 0.4 && (
        <g pointerEvents="none" stroke="currentColor">
          <path d={'M0 0V' + stem} fill="none" opacity={0.62} strokeDasharray={field ? '2 2' : undefined} />
          <circle cy={stem} r={1.6} fill="currentColor" />
        </g>
      )}
      {field ? (
        <circle r={3.65} strokeWidth={1.3} fill="white" stroke="currentColor" />
      ) : part === 'windZero' ? (
        <path d="M-4.5 0 0 -5 4.5 0 0 5Z" stroke="#885bea" fill="#fff" strokeWidth={1.45} />
      ) : (
        <g stroke="currentColor" strokeWidth={1.35} fill="white" strokeLinecap="round" strokeLinejoin="round">
          <rect x={-5} y={-8} width={10} height={16} rx={5} />
          <path d="M-2 -2.5 0 -5 2 -2.5 M-2 2.5 0 5 2 2.5" fill="none" />
        </g>
      )}
      <circle r={field ? 8 : 10} className="handle-target" />
    </g>
  )
}
function Badge({ x, y, value, u }: { x: number; y: number; value: string; u: number }) {
  const width = 24 + value.length * 7.4
  return (
    <g pointerEvents="none" transform={'translate(' + x + ' ' + y + ') scale(' + u + ')'}>
      <rect x={-width / 2} y={-33} width={width} height={21} fill="#0879ca" rx={5} />
      <text y={-19} textAnchor="middle" style={{ fill: 'white', font: '500 11px var(--font)' }}>
        {value}
      </text>
    </g>
  )
}
export function WindOverlay({ s, items, u }: { s: Studio; items: MapItem[]; u: number }) {
  const [focus, aim] = useState('')
  const style = s.m.windStyle
  if (!style || s.tool !== 'select') return null
  return (
    <g className="ms-wind">
      {items.map((q) => {
        if (!q.pin?.windRose) return null
        const selected = s.ids.includes(q.id)
        const { grips } = windControls(style, q.pin.windRose, q, 1 / u)
        const key = (g: (typeof grips)[number]) => q.id + '.' + g.part + '.' + g.tip
        const hot = grips.find((g) => key(g) === focus)
        return (
          <g key={q.id}>
            {grips.map((g) => {
              if (!selected && g.part !== 'wind') return null
              const on = selected || q.id === s.hover
              return (
                <g
                  key={key(g)}
                  data-ms={g.part}
                  data-key={q.id}
                  data-tip={g.tip}
                  className={'diagram-grip' + (on ? ' is-selected' : '')}
                  aria-label={g.title + ' ' + g.value}
                  style={{ cursor: g.cursor, color: on ? '#0d99ff' : 'transparent' }}
                  onPointerEnter={() => aim(key(g))}
                  onPointerLeave={() => aim('')}
                  transform={'translate(' + g.x + ' ' + g.y + ') scale(' + u + ')'}
                >
                  <title>{g.title + ' · ' + g.value + ' · ' + g.hint}</title>
                  <WindGrip part={g.part} angle={g.angle} stem={g.stem} diameter={(g.size ?? 0) / u} full />
                </g>
              )
            })}
            {hot && hot.part !== 'wind' && <Badge x={hot.x} y={hot.y} value={hot.title + ' ' + hot.value} u={u} />}
          </g>
        )
      })}
    </g>
  )
}
export function WindFeedback({ m, hit, at, u }: { m: MapObject; hit: MapTarget; at: MapItem; u: number }) {
  const s = m.windStyle,
    p = m.pins?.[pinIndex(hit.id)]?.windRose
  if (!s || !p) return null
  const { g, grips } = windControls(s, p, at, 1 / u)
  const v = grips.find((q) => q.part === hit.part && q.tip === hit.tip)
  if (!v || v.part === 'wind') return null
  return (
    <g pointerEvents="none">
      <line
        x1={g.x}
        y1={g.y}
        x2={v.x}
        y2={v.y}
        stroke="#0d99ff"
        strokeDasharray="3 2"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={v.x} cy={v.y} r={4 * u} fill="#0d99ff" stroke="white" vectorEffect="non-scaling-stroke" />
      <Badge x={v.x} y={v.y} value={v.title + ' ' + v.value} u={u} />
    </g>
  )
}
export function WindLegendOverlay({ s }: { s: Studio }) {
  const k = windKey(s.m.windStyle)
  if (!k || s.tool !== 'select') return null
  return (
    <rect data-ms="windKey" className="ms-drag-box" {...k.box} vectorEffect="non-scaling-stroke">
      <title>{t('풍향 범례 · 드래그로 이동 · 더블클릭으로 문구 편집')}</title>
    </rect>
  )
}
export function InlineWind({ s, z }: { s: Studio; z: number }) {
  const style = s.m.windStyle
  if (!style) return null
  const [, part, n, ...tail] = s.editId.split(':')
  if (part === 'windKey') {
    const k = windKey(style)
    if (!k) return null
    return (
      <MapTextInput
        title={t('풍향 범례 문구')}
        original={k.l.label ?? windCaption}
        x={k.box.x + k.x}
        y={k.box.y + k.textY + (k.lines.length - 1) * k.fs * 0.62}
        size={k.fs}
        z={z}
        limit={s.m.width}
        finishEdit={(text, ok) => {
          if (ok && text !== k.l.label) s.change(styleWind(s.m, { legend: { ...k.l, label: text } }), s.ids)
          s.edit('')
        }}
      />
    )
  }
  const i = Number(n),
    key = tail.join(':')
  const at = key.startsWith('detail:') ? detailLabel(s.m, key) : s.byId.get(key)
  const p = at?.pin?.windRose
  if (!at || !p) return null
  const grip = windControls(style, p, at, z).grips.find((g) => g.tip === i)
  if (!grip) return null
  return (
    <MapTextInput
      title={t('{0}풍 관측 비율', t(compass(p.values.length)[i]))}
      original={String(p.values[i])}
      x={grip.x}
      y={grip.y}
      z={z}
      size={Math.min(16 / z, style.radius / 3)}
      limit={s.m.width}
      single
      finishEdit={(value, ok) => {
        const text = value.replace(/%$/, '').trim()
        if (ok && (!text || !Number.isFinite(+text) || +text < 0 || +text > 100))
          s.notify(t('관측 비율은 0~100 사이로 입력하세요.'))
        else if (ok && +text !== p.values[i])
          s.change(
            changeWind(s.m, [at.id], (p) => setWindValue(p, i, +text)),
            s.ids,
          )
        s.edit('')
      }}
    />
  )
}
