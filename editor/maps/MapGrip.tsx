import { PinGaugeGlyph } from './PinGaugeGlyph'
import { WashDial } from './zones/ZoneGlyphs'
import { GaugeGlyph, SiteGlyph } from './routes/RouteGlyphs'
import { LeaderGrip, LeaderTip } from './RegionLeaders'
import { WindGrip } from './wind/WindOverlay'
import { PieGrip } from './PieOverlay'
import { ConnectionGrip, HeadingGrip } from '../diagrams/CardGrip'
import type { MapGripShape } from './map-handles'
import { FrameCorner, NodeGrip, TrackGrip } from '../canvas/GripPrimitives'

export function MapGrip({ shape: s, z }: { shape: MapGripShape; z: number }) {
  const w = s.width * z,
    h = s.height * z,
    turn = 'rotate(' + s.angle + ')'
  switch (s.part) {
    case 'lensMove':
    case 'lensSource':
      return <>
        <circle r={w/2} className="part-detail part-outline" pointerEvents="none" />
        <circle r={w/2} fill="none" pointerEvents="stroke" stroke="transparent" strokeWidth={10} className="lens-ring-hit"/>
        <g transform={'translate(0 ' + (-w/2) + ')'}>
          <circle r={10} className="handle-target" />
          <circle r={6} className="control-surface"/>
          <path className="glyph-line" d={s.part==='lensMove'?'M-3 0H3M0-3V3':'M-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0'}/>
        </g>
      </>
    case 'lensZoom':
      return <>
        <circle r={12} className="handle-target"/>
        <circle className="control-surface" r={7}/>
        <path className="glyph-line" d="M-4-1a3 3 0 1 0 6 0a3 3 0 1 0-6 0M1 1l3 3M-2-1H0M-1-2V0"/>
      </>
    case 'lensRadius':
      return <>
        <circle r={11} className="handle-target" />
        <circle r={6} className="control-surface"/>
        <path className="glyph-line" d="M-3-3L3 3M-3 0V-3H0M0 3H3V0"/>
      </>
    case 'lensPan':
      return null
    case 'wind':
    case 'windKey':
    case 'windValue':
    case 'windRadius':
    case 'windZero':
      return <WindGrip part={s.part} angle={s.angle} stem={s.stem} diameter={w} height={h} />
    case 'pie':
    case 'pieValue':
    case 'pieRadius':
    case 'pieAngle':
    case 'pieHole':
    case 'pieEdge':
    case 'pieKey':
      return <PieGrip part={s.part} w={w} h={h} angle={s.angle} />
    case 'graticuleFrom':
    case 'graticuleTo':
      return (
        <g transform={turn}>
          <circle className="handle-target" r={10} />
          <circle r={4} className="control-surface"/>
          <path className="part-line" d="M-9 -2L-11 0L-9 2M9 -2L11 0L9 2"/>
        </g>
      )
    case 'graticuleAngle':
      return (
        <>
          <circle className="handle-target" r={10}/>
          <path className="part-guide" transform={turn} d={'M'+(-s.dx*16)+' 0H'+(-s.dx*6)} />
          <circle className="control-surface" r={7}/>
          <path className="glyph-line" d="M3 0a3 3 0 1 0-1.15 2.36M.5 0H3V-2.5"/>
        </>
      )
    case 'graticule':
      return (
        <g transform={turn}>
          <circle className="handle-target" r={11} />
          <path className="part-line" d="M-8 0H8 M-3 -4L0 -7L3 -4 M-3 4L0 7L3 4" />
        </g>
      )
    case 'readout':
      return (
        <>
          <rect className="handle-target" x={-w / 2 - 1} y={-h / 2 - 1} width={w + 2} height={h + 2} />
          <rect className="part-detail part-outline" x={-w / 2} y={-h / 2} width={w} height={h} />
          <path
            className="part-line"
            pointerEvents="none"
            d={
              'M' +
              (-w / 2 + 4) +
              ' ' +
              -h / 2 +
              'h-4v' +
              h +
              'h4M' +
              (w / 2 - 4) +
              ' ' +
              -h / 2 +
              'h4v' +
              h +
              'h-4'
            }
          />
        </>
      )
    case 'graticuleLabel':
    case 'placeLabel':
    case 'hubLabel':
    case 'label':
    case 'scale':
    case 'categoryLegend':
    case 'pinLegend':
    case 'legend':
    case 'detailWindow':
    case 'detailSource':
    case 'inset': {
      if (s.dot)
        return (
          <>
            <circle className="handle-target" r={Math.max(10, w / 2 + 5)} />
            <circle className="part-line" r={w / 2 + 3.5} />
            <path d="M0 -11V-6M0 6V11M-11 0H-6M6 0H11" className="part-line" />
          </>
        )
      const box = { x: -w / 2, y: -h / 2, width: w, height: h, rx: s.rounding ? s.rounding * z : undefined }
      const rim = s.part === 'categoryLegend' || s.part === 'inset' || s.part === 'detailSource' || s.part === 'detailWindow'
      return (
        <g transform={s.part==='graticuleLabel'?turn:undefined}>
          {(s.part === 'placeLabel' || s.part === 'label' || s.part === 'hubLabel') && !s.fork && (
            <g className="part-detail">
              <line className="part-guide" x2={-s.dx * z} y2={-s.dy * z} />
              <circle className="part-line" cx={-s.dx * z} cy={-s.dy * z} r={3.25} />
            </g>
          )}
          {rim ? (
            <rect {...box} className="part-hit" style={{ strokeWidth: 10 }} />
          ) : (
            <rect
              className="handle-target"
              x={-Math.max(w / 2 + 2, 7)}
              y={-Math.max(h / 2 + 1, 7)}
              width={Math.max(w + 4, 14)}
              height={Math.max(h + 2, 14)}
            />
          )}
          <rect {...box} className="part-detail part-outline" rx={box.rx ?? 1} />
          {s.part === 'placeLabel' || s.part === 'label' || s.part === 'graticuleLabel' || s.part === 'hubLabel' ? (
            <line x1={-w / 2} x2={w / 2} y1={h / 2} y2={h / 2} className="part-guide" />
          ) : (
            <path
              d={'M' + (-w / 2 - 3) + ',' + (6 - h / 2) + 'v-9h9M' + (w / 2 + 3) + ',' + (h / 2 - 6) + 'v9h-9'}
              className="part-line"
              pointerEvents="none"
            />
          )}
        </g>
      )
    }
    case 'leaderTip':
      return <LeaderTip />
    case 'leaderJoint':
      return <LeaderGrip arms={s.arms} angle={s.angle} fork={s.fork} />
    case 'cardDock':
      return <ConnectionGrip angle={s.angle} />
    case 'zone':
      return (
        <g transform={'scale(' + z + ') translate(' + -s.dx + ' ' + -s.dy + ')'}>
          <svg width={s.clip?.[0]} height={s.clip?.[1]} pointerEvents="none" overflow="hidden">
            <path
              d={s.d}
              fill="#0c8ce9"
              fillOpacity={0.045}
              stroke="#0c8ce9"
              strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
              pointerEvents="fill"
            />
          </svg>
        </g>
      )
    case 'zoneEdge':
    case 'road':
      return (
        <g transform={'scale(' + z + ') translate(' + -s.dx + ' ' + -s.dy + ')'}>
          <svg width={s.clip?.[0]} height={s.clip?.[1]} pointerEvents="none" overflow="hidden">
            <path
              className="part-hit"
              style={{ strokeWidth: Math.max(11, w + 5) }}
              vectorEffect="non-scaling-stroke"
              d={s.d}
            />
            <path
              className="part-detail road-outline"
              pointerEvents="none"
              stroke="currentColor"
              strokeOpacity={0.32}
              fill="none"
              strokeWidth={w + 3}
              vectorEffect="non-scaling-stroke"
              d={s.d}
            />
          </svg>
        </g>
      )
    case 'zoneInk':
      return <WashDial angle={s.angle} arm={(s.stem ?? 0) * z} />
    case 'zoneNode':
    case 'waypoint':
      return <SiteGlyph corner={s.corner} />
    case 'trackGap':
    case 'routeWidth':
      return <GaugeGlyph angle={s.angle} arm={(s.stem ?? 0) * z} gap={s.part === 'trackGap'} />
    case 'districtDock':
      return (
        <g>
          <circle className="handle-target" r={10} />
          <path className="control-surface" d="M0 -5L5 0L0 5L-5 0Z" />
          <circle className="part-line" r={1.6} />
        </g>
      )
    case 'districtBend':
    case 'bend':
      return (
        <g transform={turn}>
          <circle className="handle-target" r={11} />
          <path className="part-line" d="M-11 5Q0 -5 11 5" />
          <path className="part-line part-detail" d="M-3 -7L0 -10L3 -7 M-3 7L0 10L3 7" />
          <NodeGrip r={3.5} />
        </g>
      )
    case 'pinCore':
    case 'pinSize':
      return <PinGaugeGlyph core={s.part === 'pinCore'} stem={s.stem!} angle={s.angle} />
    case 'point': {
      const d = h ? 5 : Math.max(4, w + 2)
      return (
        <>
          {h > 0 && (
            <g transform={`translate(${s.dx * z} ${s.dy * z}) ${turn}`}>
              <ellipse rx={w} ry={h} className="part-hit" style={{ strokeWidth: 10 }} />
              <ellipse rx={w} ry={h} className="part-detail part-line" />
            </g>
          )}
          <circle className="handle-target" r={Math.max(10, d + 1)} />
          <circle r={d} className="part-line" />
          <path d={`M0,${-d - 4}v4M0,${d}v4M${-d - 4},0h4M${d},0h4`} className="part-line" />
        </>
      )
    }
    case 'cardTitleGap':
      return <HeadingGrip height={h} />
    case 'cardWidth':
      return <TrackGrip />
    case 'cardBadge':
      return (
        <>
          <circle r={Math.max(w + 2, 10)} className="handle-target" />
          <circle r={w + 2} className="part-line" />
          <path className="part-detail part-line" d={`M-${w + 6},-4v8m-3,-8v8`} />
        </>
      )
    case 'rx':
    case 'ry':
      return (
        <g transform={turn}>
          <line className="part-detail part-guide" x1={-w} x2={0} />
          <TrackGrip />
          <path className="part-line part-detail" d="M-6,-3l-3,3 3,3 M6,-3l3,3 -3,3" />
        </g>
      )
    case 'rotate':
      return (
        <g transform={turn}>
          <line x1={-23} className="part-guide" />
          <circle className="handle-target" r={11} />
          <NodeGrip r={4.3} />
          <path d="M-5,-7A9,9 0 0 1 9,0L6,-3M9,0L12,-3" className="part-line" />
        </g>
      )
    case 'km':
      return (
        <>
          <rect x={-9} y={-1} width={18} height={15} className="handle-target" />
          <path className="part-detail part-line" d={`M${-w},5v3H0V5`} />
          <path className="control-surface" d="M0,-1L5,5L0,11L-5,5Z" />
        </>
      )
    case 'frame':
      return (
        <>
          <circle r={11} className="handle-target" />
          <FrameCorner />
        </>
      )
    case 'detailZoom':
      return (
        <>
          <circle r={12} className="handle-target" />
          <circle r={5} className="control-surface" />
          <path d="M4 4L10 10M-2 0H2M0 -2V2" className="part-line" />
        </>
      )
    case 'detailRound':
      return (
        <>
          <circle className="handle-target" r={9} />
          <path d="M-6 1Q-6 -6 1 -6" className="part-line" />
          <NodeGrip r={3.4} />
        </>
      )
    case 'categorySize':
    case 'detailCorner':
    case 'corner':
      return (
        <>
          <circle r={12} className="handle-target" />
          <path className="control-surface" d="M-10,-2H-2V-10H2V2H-10Z" />
          <path d="M-3,7L7,-3 M2,8L8,2" className="part-line" />
        </>
      )
  }
}
