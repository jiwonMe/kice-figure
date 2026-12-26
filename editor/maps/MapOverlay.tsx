import { t } from '../../src/i18n/index'
import { categoryKey } from '../../src/maps/categories/key'
import { placeItem } from '../../src/maps/place-label'
import { readoutBox } from '../../src/maps/pin-readout'
import { WindOverlay } from './wind/WindOverlay'
import { PieOverlay } from './PieOverlay'
import { pinLegendLayout } from '../../src/maps/pin-legend'
import { PinGaugeGlyph } from './PinGaugeGlyph'
import { pinGauges } from '../../src/maps/pin-grips'
import { pinCircle } from '../../src/maps/pin-scale'
import { uniqueJunctions, junctionArms } from '../../src/maps/map-junction'
import { hubCaption, bareLeader, leaderJoint, visibleTips } from '../../src/maps/map-leader'
import { LeaderGrip, LeaderTip } from './RegionLeaders'
import { RegionLayer } from './RegionLayer'
import { MapTextInput } from './MapTextInput'
import { GraticuleOverlay } from './GraticuleOverlay'
import { cardDock, dockGrip } from '../../src/diagrams/card-dock'
import { ConnectionGrip, HeadingGrip } from '../diagrams/CardGrip'
import { mapCardLayout } from '../../src/maps/coordinate-label'
import { changeLabels, labelBox, legendBox, type MapItem } from '../../src/maps/map-labels'
import { ScaleOverlay } from './ScaleOverlay'
import { insetTitle } from '../../src/maps/korea-geography'
import type { MapMark } from './map-preview'
import type { Studio } from './useMapStudio'

export function Areas({ s }: { s: Studio }) {
  return (
    <g>
      <RegionLayer paths={s.paths} selected={s.ids} hover={s.hover} />
    </g>
  )
}
function AreaGrips({ q, u }: { q: MapItem; u: number }) {
  if (!q.pin?.area) return null
  const { rx, ry, angle = 0 } = q.pin.area
  return (
    <g transform={'translate(' + q.x + ' ' + q.y + ') rotate(' + angle + ')'} className="ms-grips" data-key={q.id}>
      <ellipse rx={rx} ry={ry} fill="none" />
      <path d={'M0,' + -ry + 'v' + -18 * u} fill="none" />
      <circle data-ms="rx" data-key={q.id} cx={rx} r={4 * u} cursor="ew-resize">
        <title>{t('가로 반경')}</title>
      </circle>
      <circle data-ms="ry" data-key={q.id} cy={ry} r={4 * u} cursor="ns-resize">
        <title>{t('세로 반경')}</title>
      </circle>
      <circle data-ms="rotate" data-key={q.id} cy={-ry - 18 * u} r={5 * u} cursor="grab">
        <title>{t('영역 회전 · Shift 15°')}</title>
      </circle>
    </g>
  )
}
export function Markers({ s, items, u }: { s: Studio; items: MapItem[]; u: number }) {
  const { tool, mode, hover } = s
  const selected = new Set(s.ids)
  const attention = (q: MapItem) => selected.has(q.id) || hover === q.id
  const anchors = items.filter((q) => q.pin || (attention(q) && q.row.label))
  const labels = items.filter((q) => q.row.label || q.row.card || bareLeader(q.row))
  const arms = junctionArms(labels, s.paths)
  const scale = s.m.pinScale
  const target = tool === 'select' && s.points.length === 1 ? items.find((q) => q.id === s.points[0]) : undefined
  const circle = target?.pin && pinCircle(scale, target.pin)
  return (
    <g>
      <WindOverlay s={s} items={items} u={u} />
      <PieOverlay s={s} items={items} u={u} />
      {anchors.map((q) => {
        const pin = q.pin
        const x = q.x + q.dx,
          y = q.y + q.dy
        const r = pin?.area ? 6 * u : Math.max(6 * u, (q.row.radius ?? 0) + 3 * u)
        const active = attention(q) || (s.routeStart !== undefined && q.id === 'pin:' + s.routeStart)
        return (
          <g key={q.id}>
            {active && q.row.label && !q.row.card && !q.row.leaderTips?.[0] && !leaderJoint(q.row, q, q.size) && (
              <g className="ms-origin" pointerEvents="none">
                <line x1={q.x} y1={q.y} x2={x} y2={y} vectorEffect="non-scaling-stroke" />
                <circle cx={q.x} cy={q.y} r={2.8 * u} vectorEffect="non-scaling-stroke" />
              </g>
            )}
            {pin?.area && (
              <ellipse
                data-ms="point"
                data-key={q.id}
                cx={q.x}
                cy={q.y}
                rx={pin.area.rx}
                ry={pin.area.ry}
                transform={'rotate(' + (pin.area.angle ?? 0) + ' ' + q.x + ' ' + q.y + ')'}
                className="ms-area"
                data-active={active || undefined}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {pin &&
              !(
                pin.routeAnchor &&
                s.tool === 'select' &&
                s.road.pick &&
                (s.road.row?.from === Number(q.id.slice(4)) || s.road.row?.to === Number(q.id.slice(4)))
              ) && (
                <circle
                  data-ms="point"
                  data-key={q.id}
                  cx={q.x}
                  cy={q.y}
                  r={r}
                  className="ms-point"
                  data-active={active || undefined}
                  vectorEffect="non-scaling-stroke"
                />
              )}
          </g>
        )
      })}
      {labels.map((q) => {
        const c = hubCaption(q.row, q.size)
        return c?.label ? (
          <rect
            key={'hub:' + q.id}
            data-ms="hubLabel"
            data-key={q.id}
            aria-label={t('{0} 공통 기호', c.label)}
            {...c.box}
            rx={1.4 * u}
            className="ms-label-hit"
            data-active={attention(q) || undefined}
            vectorEffect="non-scaling-stroke"
          />
        ) : null
      })}
      {labels.filter(uniqueJunctions()).map((q) => {
        if (bareLeader(q.row))
          return (
            <circle
              key={q.id}
              data-ms="leaderJoint"
              data-key={q.id}
              cx={q.x + q.dx}
              cy={q.y + q.dy}
              r={10 * u}
              cursor="move"
              fill="transparent"
            />
          )
        const b = labelBox(q)
        return (
          <rect
            key={q.id}
            data-ms="label"
            data-key={q.id}
            aria-label={t('{0} 기호', s.title(q.id))}
            {...b}
            rx={1.4 * u}
            className="ms-label-hit"
            data-active={attention(q) || undefined}
            data-issue={s.issues.has(q.id) || undefined}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
      {items.map((q) => {
        const name = placeItem(q)
        return (
          name && (
            <rect
              key={'place-' + q.id}
              data-ms="placeLabel"
              data-key={q.id}
              aria-label={t('{0} 지명', name.row.label)}
              {...labelBox(name)}
              className="ms-label-hit"
              data-active={attention(q) || undefined}
              data-issue={s.issues.has(q.id) || undefined}
              vectorEffect="non-scaling-stroke"
            >
              <title>{t('끌어서 지명 이동 · Shift 방향 고정 · 두 번 클릭해 지명 수정')}</title>
            </rect>
          )
        )
      })}
      {items.map((q) => {
        const box = readoutBox(q)
        return (
          box && (
            <rect
              key={'readout-' + q.id}
              data-ms="readout"
              data-key={q.id}
              aria-label={t('{0} 수치 상자', s.title(q.id))}
              {...box}
              className="ms-label-hit"
              data-active={attention(q) || undefined}
              data-issue={s.issues.has(q.id) || undefined}
              vectorEffect="non-scaling-stroke"
            >
              <title>{t('수치 상자 이동 · Shift 방향 고정 · 두 번 클릭해 문구 수정')}</title>
            </rect>
          )
        )
      })}
      {tool === 'select' &&
        labels.map((q) => {
          if (!selected.has(q.id) || q.pin || !q.row.leader) return null
          const d = s.paths.find((p) => p.id === q.id)?.d
          return (
            d &&
            visibleTips(q.row, q, d, q.size).map((p, i) => (
              <g
                key={'tip-' + q.id + '-' + i}
                data-ms="leaderTip"
                data-key={q.id}
                data-tip={i}
                cursor="crosshair"
                transform={'translate(' + p.x + ' ' + p.y + ') scale(' + u + ')'}
              >
                <title>{t('지시선 끝점 {0} · 구역 안에서 이동 · Shift 축 고정 · Alt 자동', (i + 1))}</title>
                <LeaderTip studio />
              </g>
            ))
          )
        })}
      {tool === 'select' &&
        labels
          .filter(attention)
          .filter(uniqueJunctions())
          .map((q) => {
            const c = q.row.card
            if (!c) {
              const joint = leaderJoint(q.row, q, q.size)
              if (!joint) return null
              const { elbow, dir } = joint
              return (
                <g
                  key={'leader' + q.id}
                  data-ms="leaderJoint"
                  data-key={q.id}
                  cursor={bareLeader(q.row) ? 'move' : joint.horizontal ? 'ew-resize' : 'ns-resize'}
                  transform={'translate(' + elbow.x + ' ' + elbow.y + ') scale(' + u + ')'}
                >
                  <title>
                    {q.row.leaderHub
                      ? t('함께 옮기기 · Shift 방향 고정 · Alt 한 갈래 분리')
                      : bareLeader(q.row)
                        ? t('갈래 연결점 이동 · Shift 축 고정')
                        : t('지시선 연결점 · Shift ¼씩 · Alt 자동')}
                  </title>
                  <LeaderGrip
                    arms={arms(q)}
                    angle={(Math.atan2(dir.y, dir.x) * 180) / Math.PI}
                    fork={q.row.leaderStyle === 'fork'}
                    studio
                  />
                </g>
              )
            }
            const b = labelBox(q),
              box = mapCardLayout(c, q.row.label ?? '', q.size, q.pin),
              { badge } = box
            const tip = { x: -q.dx, y: -q.dy }
            const dock = q.row.leader !== false && cardDock(c, box, tip)
            const grip = dock && dockGrip(dock, tip, 13 * u)
            return (
              <g key={'card' + q.id} className="ms-grips">
                {box.titleGrip && (
                  <g
                    data-ms="cardTitleGap"
                    data-key={q.id}
                    cursor="ns-resize"
                    transform={
                      'translate(' +
                      (q.x + q.dx + box.titleGrip.x) +
                      ' ' +
                      (q.y + q.dy + box.titleGrip.y) +
                      ') scale(' +
                      u +
                      ')'
                    }
                  >
                    <title>{t('제목 아래 간격 · Shift 정수 · Alt 초기화')}</title>
                    <HeadingGrip height={box.titleGrip.gap / u} studio />
                  </g>
                )}
                <rect
                  data-ms="cardWidth"
                  data-key={q.id}
                  cursor="ew-resize"
                  x={b.x + b.width - 3 * u}
                  y={b.y + b.height / 2 - 7 * u}
                  width={6 * u}
                  height={14 * u}
                  fill="white"
                  rx={3 * u}
                  stroke="var(--ms-blue)"
                  strokeWidth={1.5 * u}
                >
                  <title>{t('카드 너비 · Alt 양쪽')}</title>
                </rect>
                {grip && (
                  <g
                    data-ms="cardDock"
                    data-key={q.id}
                    cursor="grab"
                    transform={`translate(${q.x + q.dx + grip.x} ${q.y + q.dy + grip.y}) scale(${u})`}
                  >
                    <title>{t('지시선 연결 위치 · Shift ¼씩 · Alt 자동')}</title>
                    <ConnectionGrip angle={grip.angle} studio />
                  </g>
                )}
                {badge && (
                  <circle
                    data-ms="cardBadge"
                    data-key={q.id}
                    cursor="move"
                    cx={q.x + q.dx + badge.x}
                    cy={q.y + q.dy + badge.y}
                    r={badge.r + 2 * u}
                    style={{ fill: 'transparent', stroke: 'var(--ms-blue)' }}
                    strokeWidth={1.5 * u}
                  >
                    <title>{t('번호 위치 · Shift 모서리 맞춤')}</title>
                  </circle>
                )}
              </g>
            )
          })}
      {target?.pin &&
        pinGauges(s.m, target.pin, target, u).map((a) => (
          <g
            key={a.part}
            data-ms={a.part}
            data-key={target.id}
            data-x={a.direction.x}
            data-y={a.direction.y}
            cursor={a.cursor}
            transform={'translate(' + [a.at.x, a.at.y] + ') scale(' + u + ')'}
          >
            <title>{t('{0} · Alt 정밀 조절 · {1}', a.title, a.value)}</title>
            <PinGaugeGlyph
              core={a.part === 'pinCore'}
              stem={a.stem}
              angle={(Math.atan2(a.direction.y, a.direction.x) * 180) / Math.PI}
            />
          </g>
        ))}
      {scale && target && circle && circle.radius > 0 && (
        <g
          data-ms="pinRadius"
          data-key={target.id}
          cursor="ew-resize"
          transform={'translate(' + [target.x, target.y] + ') scale(' + u + ')'}
        >
          <title>
            {scale.mode === 'area'
              ? t('모든 비례원의 크기 조절 · Shift 정수 반경')
              : t('같은 구간의 원 크기 조절 · Shift 정수 반경')}
          </title>
          <circle pointerEvents="none" fill="none" stroke="#0d99ff" strokeWidth={1.5} r={circle.radius / u} />
          <g transform={'translate(' + Math.max(12, circle.radius / u + 2) + ' 0)'}>
            <path
              d={'M' + Math.min(-2, circle.radius / u - 12) + ' 0H0'}
              stroke="#0d99ff"
              strokeWidth={1.4}
              pointerEvents="none"
            />
            <circle r={8.5} fill="transparent" pointerEvents="all" />
            <rect x={-4} y={-7.5} width={8} height={15} rx={4} stroke="#0d99ff" strokeWidth={1.5} fill="white" />
            <path d="M0 -3V3" stroke="#0d99ff" strokeWidth={1.5} strokeLinecap="round" />
          </g>
        </g>
      )}
      {tool !== 'route' && anchors.filter(attention).map((q) => <AreaGrips key={q.id} q={q} u={u} />)}
      {mode === 'proof' &&
        labels
          .filter((q) => !q.pin)
          .map((q) => {
            const name = s.title(q.id)
            const h = 18 * u,
              w = (name.length * 10.5 + 13) * u
            const b = labelBox(q)
            const x = Math.max(0, Math.min(s.m.width - w, b.x + b.width / 2 - w / 2)),
              y = b.y > h + 3 * u ? b.y - h - 2 * u : b.y + b.height + 2 * u
            return (
              <g
                pointerEvents="none"
                key={q.id}
                className="ms-proof-tag"
                transform={'translate(' + x + ' ' + y + ')'}
              >
                <rect width={w} height={h} rx={4 * u} />
                <text x={w / 2} y={h / 2} textAnchor="middle" dominantBaseline="central" fontSize={11 * u}>
                  {name}
                </text>
              </g>
            )
          })}
    </g>
  )
}
export function MapFurniture({ m, u, categoryOnly }: { m: MapMark; u: number; categoryOnly?: boolean }) {
  const key = !categoryOnly && pinLegendLayout(m)
  const legend = !categoryOnly && legendBox(m)
  const category = categoryKey(m)?.box
  return (
    <g className="ms-furniture">
      {!categoryOnly && m.type === 'worldMap' && <GraticuleOverlay m={m} u={u} />}
      {!categoryOnly &&
        m.type === 'koreaMap' &&
        m.insets?.map((q) => (
          <g key={q.area} className="ms-inset">
            <rect
              data-ms="inset"
              data-key={q.area}
              x={q.x}
              y={q.y}
              width={q.width}
              height={q.height}
              className="ms-edge"
              vectorEffect="non-scaling-stroke"
            >
              <title>{t('{0} 삽도 이동', t(insetTitle[q.area]))}</title>
            </rect>
            <rect
              x={q.x}
              y={q.y}
              width={q.width}
              height={q.height}
              pointerEvents="none"
              className="ms-ring"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              data-ms="corner"
              data-key={q.area}
              cx={q.x + q.width}
              cy={q.y + q.height}
              r={4.4 * u}
              vectorEffect="non-scaling-stroke"
            >
              <title>{t('삽도 크기 · Shift 자유 비율')}</title>
            </circle>
          </g>
        ))}
      {category && (
        <g className="ms-inset">
          <rect data-ms="categoryLegend" {...category} className="ms-drag-box" vectorEffect="non-scaling-stroke">
            <title>{t('분류 범례 이동 · 더블클릭해 편집')}</title>
          </rect>
          <circle
            data-ms="categorySize"
            cx={category.x + category.width}
            cy={category.y + category.height}
            r={5 * u}
            vectorEffect="non-scaling-stroke"
          >
            <title>{t('분류 범례 크기')}</title>
          </circle>
        </g>
      )}
      {legend && (
        <rect data-ms="legend" {...legend} className="ms-drag-box" vectorEffect="non-scaling-stroke">
          <title>{t('범례 이동')}</title>
        </rect>
      )}
      {key && (
        <rect
          data-ms="pinLegend"
          x={key.x}
          y={key.y}
          width={key.width}
          height={key.height}
          className="ms-drag-box"
          vectorEffect="non-scaling-stroke"
        >
          <title>{t('지점 범례 이동 · Shift 방향 고정')}</title>
        </rect>
      )}
      <ScaleOverlay m={m} u={u} />
    </g>
  )
}
export function InlineLabel({
  s,
  item,
  z,
  badge,
  hub,
}: {
  s: Studio
  item: MapItem
  z: number
  badge: boolean
  hub: boolean
}) {
  const common = hub ? hubCaption(item.row, item.size) : undefined
  const card = item.row.card
  const box = card && mapCardLayout(card, item.row.label ?? '', item.size, item.pin)
  const disc = badge ? box?.badge : undefined
  const textCenter = box && !box.onlyFooter ? -box.footerHeight / 2 : 0
  const original = common?.label ?? (badge ? card?.badge : item.row.label) ?? ''
  return (
    <MapTextInput
      original={original}
      title={common ? t('공통 기호 편집') : badge ? t('지도 카드 번호 편집') : t('지도 기호 편집')}
      x={common?.x ?? item.x + item.dx + (disc?.x ?? 0)}
      y={common?.y ?? item.y + item.dy + (disc?.y ?? textCenter)}
      z={z}
      size={item.size}
      leading={item.row.labelLeading}
      font={item.row.labelFont}
      single={badge}
      limit={s.m.width}
      finishEdit={(label, accept) => {
        if (accept && common && item.row.leaderHub && label !== original) {
          const leaderHub = { ...item.row.leaderHub, label: label || undefined }
          s.change(
            changeLabels(s.m, [item.id], () => ({ leaderHub })),
            s.ids,
          )
        } else if (!common && accept && (label !== original || (label && bareLeader(item.row))))
          s.change(
            changeLabels(s.m, [item.id], () =>
              badge && card ? { card: { ...card, badge: label || undefined } } : { label },
            ),
            [item.id],
          )
        s.edit('')
      }}
    />
  )
}
