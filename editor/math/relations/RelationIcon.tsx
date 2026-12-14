import type { RelationKind } from '../../../src/math/relations/spec'

const glyphs: Record<RelationKind, string> = {
  EqualLength: 'M3 6H17M3 14H17M8.5 3v6m3-6v6m-3 2v6m3-6v6',
  RatioLength: 'M2 6H18M2 14H11M2 4v4m16-4v4M2 12v4m9-4v4',
  ParallelConstraint: 'M2 16L9 4M10 16l7-12M3.5 9l3 0.5 1 3m4-3.5l3 .5 1 3',
  PerpendicularConstraint: 'M2 16H18M9 16V3M9 11H14V16',
  FixedAngle: 'M2 16H18M2 16L14 4M10 16Q10 12 7.6 10.4M14 8.5a2 2 0 1 0 4 .01a2 2 0 1 0-4-.01',
  EqualAngle: 'M2 16H10M2 16L8 8M6 16Q6 14 4.5 12.7 M10 11H18M10 11L16 3M14 11Q14 9 12.5 7.7',
}
export function RelationIcon({ kind = 'EqualLength' }: { kind?: RelationKind }) {
  return (
    <svg
      aria-hidden
      width={17}
      height={17}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.45}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={glyphs[kind]} />
    </svg>
  )
}
