import type { RouteShape } from './handles'
import './grips.css'
export function RouteGrip({ shape: s, z }: { shape: RouteShape; z: number }) {
  const d = s.dir ?? 1
  const target = <circle r={10} className="handle-target" />
  switch (s.part) {
    case 'row':
      return (
        <>
          <g transform={'scale(' + z + ') translate(' + -s.origin!.x + ' ' + -s.origin!.y + ')'}>
            <path d={s.path} className="rs-outline" vectorEffect="non-scaling-stroke" />
            <path
              d={s.path}
              className="rs-hit"
              style={s.open ? { pointerEvents: 'stroke' } : undefined}
              vectorEffect="non-scaling-stroke"
            />
          </g>
          <g className="rs-lift">
            {target}
            <rect x="-6" y="-9" width="12" height="18" rx="4" className="rs-white" />
            {[-4, 0, 4].map((y) => (
              <g key={y} className="rs-dots">
                <circle cx="-2" cy={y} r="1.1" />
                <circle cx="2" cy={y} r="1.1" />
              </g>
            ))}
          </g>
        </>
      )
    case 'leg': {
      const w = (s.width ?? 0) * z,
        h = (s.height ?? 0) * z
      return (
        <>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} className="handle-target" />
          <path
            className="rs-outline"
            d={'M' + -w / 2 + ' ' + -h / 2 + 'h' + w + 'M' + -w / 2 + ' ' + h / 2 + 'h' + w}
          />
        </>
      )
    }
    case 'bend':
      return (
        <>
          {target}
          <path d="M-3 -6V6M1 -6V6" className="rs-white" />
        </>
      )
    case 'hub': {
      const r = (s.radius ?? 0) * z + 1.5
      return (
        <>
          <circle r={Math.max(10, r)} className="handle-target" />
          <circle r={r} className="rs-ring" />
          <g transform={'translate(0 ' + -r + ')'}>
            <rect x="-8.5" y="-4.5" width="17" height="9" rx="4.5" className="rs-white" />
            <path d="M-5 0H5M-2 -2L-5 0 -2 2M2 -2L5 0 2 2" className="rs-icon" />
          </g>
        </>
      )
    }
    case 'stop':
    case 'end': {
      const radius = Math.max(4.4, (s.radius ?? 0) * z + 1.3)
      return (
        <>
          <circle r={Math.max(9, radius + 1.6)} className="handle-target" />
          {s.square ? (
            <rect x={-radius} y={-radius} width={2 * radius} height={2 * radius} rx="1" className="rs-ring" />
          ) : (
            <circle r={radius} className="rs-ring" />
          )}
          {s.part === 'end' ? (
            <rect className="rs-white" x={d * radius - 2.4} y="-5.5" width="4.8" height="11" rx="2.4" />
          ) : (
            <g className="rs-waypoint" transform={s.text ? 'translate(0 ' + -radius + ')' : undefined}>
              <circle className="rs-white" r="3.8" />
              <path d="M-7 -2.7L-10 0 -7 2.7M7 -2.7L10 0 7 2.7" className="rs-arrows" />
            </g>
          )}
        </>
      )
    }
    case 'add':
      return (
        <g className="rs-add">
          {target}
          <path d={'M0 0V' + -12 * d} className="rs-arrows" />
          <circle r="6.65" className="rs-white" />
          <path d="M-3 0H3M0 -3V3" className="rs-icon" />
        </g>
      )
    case 'radius':
      return (
        <>
          {target}
          <circle className="rs-white" r="4.3" />
        </>
      )
    case 'reverse':
      return (
        <>
          {target}
          <circle r="7.5" className="rs-white" />
          <path className="rs-icon" d="M-4 -2H4L1.5 -4.5M4 2H-4L-1.5 4.5" />
        </>
      )
    case 'head':
      return (
        <>
          {target}
          <path className="rs-white" d="M-5 0 0 -5 5 0 0 5Z" />
        </>
      )
    case 'wing':
      return (
        <>
          {target}
          <circle className="rs-white" r="3.6" />
        </>
      )
    case 'shaft':
      return (
        <>
          {target}
          {!!s.height && (
            <path d={'M0 0V' + -s.height * z} stroke="currentColor" strokeDasharray="2 2" pointerEvents="none" />
          )}
          <rect className="rs-white" x="-7.5" y="-2.75" width="15" height="5.5" rx="2.7" />
        </>
      )
    case 'gap':
      return (
        <>
          {target}
          <rect x="-8" y="-8.5" width="16" height="17" rx="5" className="rs-white" />
          <path className="rs-icon" d="M-4 -5H4M-4 5H4M0 -2.7V2.7M-1.5 -1L0 -2.7 1.5 -1M-1.5 1L0 2.7 1.5 1" />
        </>
      )
  }
}
