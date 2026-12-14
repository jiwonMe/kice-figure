import './glyphs.css'
export function SiteGlyph({ end, corner, show = true }: { end?: boolean; corner?: boolean; show?: boolean }) {
  return (
    <>
      {show && <circle className="handle-target" fill="transparent" r={end ? 9 : 6.5} />}
      {end && <circle className="road-terminal" r={6.1} />}
      {corner ? (
        <path className="road-site" d="M0 -4.5 4.5 0 0 4.5 -4.5 0Z" />
      ) : (
        <circle className="road-site" r={end ? 3.25 : 3.4} />
      )}
    </>
  )
}
export function GaugeGlyph({ arm, angle, gap }: { arm: number; angle: number; gap: boolean }) {
  return (
    <g transform={'rotate(' + angle + ')'}>
      <path className="road-stem" d={'M0 0V' + -arm} />
      <circle className="handle-target" r={12} fill="transparent" />
      <circle className="road-cap" r={8.5} />
      <path
        className="road-chevron"
        d={
          gap
            ? 'M-5 -1.6H5M-5 1.6H5M-2 -4L0 -6 2 -4M-2 4L0 6 2 4'
            : 'M-4 -2.5L0 -6 4 -2.5M-4 2.5L0 6 4 2.5M-5 0h10'
        }
      />
    </g>
  )
}
