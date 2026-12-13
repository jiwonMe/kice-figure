import { TrackGrip } from '../canvas/GripPrimitives'
import type { SpectrumShape } from '../canvas/gizmo-shapes'

export function SpectrumGrip({ shape, z }: { shape: SpectrumShape; z: number }) {
  const h = shape.height * z
  switch (shape.kind) {
    case 'spectrumBand': {
      const w = shape.width * z
      return (
        <>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} className="part-outline" strokeDasharray="4 3" />
          <TrackGrip x={w / 2 + 10} angle={90} />
        </>
      )
    }
    case 'wavelength':
      return (
        <>
          <line y1={-7} y2={h + 8} className="part-guide" />
          <line y1={-10} y2={h + 10} className="part-hit" />
          <path d="M-7,-10H7L0,0Z" className="orbit-head" />
          <path d={'M-5,' + (h + 6) + 'h10'} className="part-line" />
        </>
      )
    case 'spectralLine': {
      const r = h / 2,
        w = Math.min(20, Math.max(2, shape.distance * z * 0.98))
      return (
        <>
          <rect x={-w / 2} width={w} y={-r - 5} height={h + 10} className="handle-target" />
          <path d={'M0,' + -r + 'V' + r} fill="none" stroke="currentColor" className="part-line" />
          <path d={'M0,' + (-r - 1) + 'l-4,-5h8ZM0,' + (r + 1) + 'l-4,5h8Z'} className="spectral-ends" />
          <path className="part-line part-detail" d="M-6,0h-10l4,-3m-4,3l4,3M6,0h10l-4,-3m4,3l-4,3" />
        </>
      )
    }
  }
}
