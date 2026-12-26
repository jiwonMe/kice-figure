import { t } from '../../src/i18n/index'
import type { SignalPointStyle, SignalPlotMark } from '../../src/charts/signal-types'
import { arrangePlotLabels } from '../../src/charts/plot-label-layout'
import { Toggle } from '../properties/DialFields'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { at, type Path } from '../model'

export function nextSpotLabel(m: SignalPlotMark, circled: boolean) {
  const names = new Set(
    m.series.flatMap((s) =>
      s.kind === 'steps' ? [] : (s.kind === 'curve' ? s.knots : (s.probes ?? [])).map((k) => k.label?.text),
    ),
  )
  const letters = circled ? 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  return [...letters].find((s) => !names.has(s)) ?? String(names.size + 1)
}

export function PointEmphasis({
  point,
  path,
  props,
  fill,
  radius,
}: {
  point: SignalPointStyle
  path: Path
  props: ScienceProps<SignalPlotMark>
  fill: string
  radius: number
}) {
  const { mark: m } = props,
    fs = m.fontSize ?? 26
  const { set, clear, num, text, toggle } = controls(props)
  const { highlight: h, label } = point,
    p = [...path, 'highlight']
  const sample = { rx: 1.05 * fs, ry: 0.73 * fs, dash: [fs * 0.21, fs * 0.13] }
  const spot = (circled: boolean) => {
    const next = structuredClone(m)
    Object.assign(at(next, path), {
      highlight: h ?? sample,
      label: {
        text: nextSpotLabel(m, circled),
        ...(circled ? { circle: fs * 0.54, fontSize: fs * 0.86 } : {}),
        dx: circled ? fs * 1.82 : 0,
        dy: -fs * 1.96,
        leader: true,
      },
    })
    const spaced = arrangePlotLabels(next, { i: Number(path[1]), j: Number(path[3]) })
    set(path, at(spaced, path))
  }
  return (
    <>
      {radius > 0 && (
        <>
          {text([...path, 'dotFill'], t('이 점 채움색'), fill)}
          {point.dotFill && (
            <div className="science-row">
              <button onClick={() => clear([...path, 'dotFill'])}>{t('계열 색으로 복원')}</button>
            </div>
          )}
        </>
      )}
      <Toggle label={t('지점 강조')} checked={!!h} onChange={(v) => (v ? set(p, sample) : clear(p))} />
      {!label && (
        <div className="science-row">
          <button onClick={() => spot(false)}>{t('A로 강조')}</button>
          <button onClick={() => spot(true)}>{t('㉠으로 강조')}</button>
        </div>
      )}
      {h && (
        <>
          <p className="science-help">
            {t('타원 테두리를 끌어 위치를 맞추고 양옆과 위아래 손잡이로 크기를 조절합니다.')}
          </p>
          {label?.leader && toggle([...p, 'arrow'], t('화살표 지시선'))}
          {num([...p, 'rx'], t('가로 반경'), fs, 0.1, 2000)}
          {num([...p, 'ry'], t('세로 반경'), fs, 0.1, 2000)}
          {num([...p, 'angle'], t('타원 회전'), 0, -360, 360, 1)}
          <details>
            <summary>{t('강조선과 위치')}</summary>
            {text([...p, 'stroke'], t('강조선 색'), 'black')}
            {num([...p, 'strokeWidth'], t('강조선 굵기'), fs * 0.078, 0.1, 40)}
            <Toggle
              label={t('강조 점선')}
              checked={!!h.dash}
              onChange={(v) => (v ? set([...p, 'dash'], sample.dash) : clear([...p, 'dash']))}
            />
            {h.dash && (
              <>
                {num([...p, 'dash', 0], t('강조선 길이'), sample.dash[0], 0.1, 100)}
                {num([...p, 'dash', 1], t('강조선 간격'), sample.dash[1], 0.1, 100)}
              </>
            )}
            {num([...p, 'dx'], t('가로 이동'), 0, -2000, 2000)}
            {num([...p, 'dy'], t('세로 이동'), 0, -2000, 2000)}
            <div className="science-row">
              <button onClick={() => set(p, { ...h, dx: 0, dy: 0, angle: 0 })}>{t('점에 맞추기')}</button>
            </div>
          </details>
        </>
      )}
    </>
  )
}
