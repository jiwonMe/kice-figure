import type { SeismicGripShape as Shape } from './handles'
import './grips.css'

function SymbolPath({ part }: { part: Shape['part'] }) {
  switch (part) {
    case 'depth':
      return <path d="M0-5V5M-3-2L0-5 3-2M-3 2L0 5 3 2" />
    case 'distance':
      return <path d="M-5-4V4M5-4V4M-4 0H4M-2-2L-4 0-2 2M2-2L4 0 2 2" />
    case 'size':
      return <path d="M-5 0H5M-2-3L-5 0-2 3M2-3L5 0 2 3" />
    case 'measure':
      return (
        <>
          <path d="M-4-4Q3-4 3 0T-4 4" />
          <circle cx="3" r="1.6" />
        </>
      )
    case 'weight':
      return <path d="M-4-4H4M-4-.5H4M-4 .5H4M-4 3H4M-4 4.5H4" />
    case 'font':
      return <path d="M-4-1V-4H4V-1M0-4V4M-2.5 4H2.5" />
    case 'angle':
      return <path d="M-4 2A4 4 0 1 1 4 2M0 2H4V-2" />
    case 'dip':
      return <path d="M-4-4V4H4M-4-1A5 5 0 0 1 1 4" />
  }
}
export function SeismicGrip({ shape: s, z }: { shape: Shape; z: number }) {
  const part = s.part,
    r = (s.radius ?? 0) * z,
    w = (s.width ?? 0) * z,
    h = (s.height ?? 0) * z
  const to = s.to && { x: s.to.x * z, y: s.to.y * z }
  const rotate = 'rotate(' + (s.angle ?? 0) + ')'
  const components = s.guide?.map((pt, i) => <line x2={pt.x * z} y2={pt.y * z} key={i} />)
  const guide = (
    <g className="q-guides">
      {to && <line x2={to.x} y2={to.y} />}
      {components}
    </g>
  )
  if (part === 'ring' && to)
    return (
      <>
        <circle cx={to.x} cy={to.y} r={r} className="part-hit q-ring-hit" />
        <circle cx={to.x} cy={to.y} r={r} className="q-highlight" />
      </>
    )
  if (part === 'scale' || part === 'card' || part === 'house' || part === 'north')
    return (
      <>
        {guide}
        <rect className="handle-target" width={w} height={h} x={-w / 2} y={-h / 2} />
        <rect className="q-highlight" width={w} height={h} x={-w / 2} y={-h / 2} />
      </>
    )
  if (part === 'station' || part === 'epicentre' || part === 'source' || part === 'candidate') {
    const radius = Math.max(5, r + 2)
    const cross = Math.min(13, radius + 3)
    return (
      <g className={'q-site q-' + part}>
        {guide}
        <circle className="handle-target" r={Math.max(10, radius + 3)} />
        <circle className="q-border" r={radius} />
        {part === 'epicentre' || part === 'source' ? (
          <path
            className="q-focus"
            d={'M0 ' + -cross + 'v5 M0 ' + cross + 'v-5 M' + -cross + ' 0h5 M' + cross + ' 0h-5'}
          />
        ) : part === 'candidate' ? (
          <path className="q-focus" d={'M-' + cross + ' -3v-3h4 M' + cross + ' 3v3h-4'} />
        ) : null}
      </g>
    )
  }
  if (part === 'foot' || part === 'projection')
    return (
      <>
        {guide}
        <circle className="handle-target" r={9} />
        <g transform={rotate}>
          <path className="q-locus" d="M-9 0H9M0-8V0" />
          <circle r={3.75} className="q-knob" />
        </g>
      </>
    )
  if (part === 'radius')
    return (
      <>
        {guide}
        <circle className="handle-target" r={10} />
        <g transform={rotate}>
          <path d="M-5 0 0-5 5 0 0 5Z" className="q-knob" />
          <path d="M-9 0H-5 M5 0H9" className="q-focus" />
        </g>
      </>
    )
  const vertical = part === 'depth' || part === 'angle' || part === 'font'
  return (
    <>
      {guide}
      <circle r={11} className="handle-target" />
      <g
        className={'q-button' + (part === 'depth' ? ' linked' : '')}
        transform={vertical && part !== 'depth' ? '' : rotate}
      >
        <circle r={8.25} />
        <SymbolPath part={part} />
      </g>
    </>
  )
}
