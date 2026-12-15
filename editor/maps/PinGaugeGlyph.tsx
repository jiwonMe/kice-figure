import { coreTrack } from '../../src/maps/pin-grips'

export function PinGaugeGlyph({ core, stem, angle }: { core: boolean; stem: number; angle: number }) {
  const end = core ? 14 + coreTrack - stem : 0
  return (
    <g transform={'rotate(' + angle + ')'} stroke="#0d99ff" strokeWidth={1.4} strokeLinecap="round">
      <g pointerEvents="none">
        <path d={'M' + -stem + ' 0H0'} />
        {core && (
          <>
            <line x2={end} strokeOpacity={0.4} />
            <path d={'M' + (14 - stem) + ' -2v4M' + end + ' -2v4'} />
          </>
        )}
      </g>
      <circle className="handle-target" pointerEvents="all" r={10} fill="transparent" stroke="none" />
      {core ? (
        <>
          <circle r={6} fill="white" />
          <circle r={2.75} fill="#0d99ff" stroke="none" />
        </>
      ) : (
        <>
          <rect x={-4} y={-7} width={8} height={14} rx={4} fill="white" />
          <path d="M0 -2.5V2.5" />
        </>
      )}
    </g>
  )
}
