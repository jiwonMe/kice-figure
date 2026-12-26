import { numberMode } from '../properties/DialAccessories'
import { t } from '../../src/i18n/index'
import {
  DraftingCompass,
  Code2,
  FileDown,
  FileImage,
  ImageDown,
  LayoutGrid,
  ChevronRight,
  Scan,
} from 'lucide-react'
import { PointSlot, useActiveVariables } from './PointInspector'
import { BranchField } from './branches/BranchField'
import { expandFrame } from '../../src/math/edit'
import { marginHint } from './frame-recovery'
import { useEffect, useState } from 'react'
import type { MathDiagramMark as Sheet } from '../../src/math/types'
import { readSource } from '../../src/math/source'
import { referencePoints } from './usePointMotions'
import { dialsFor } from '../../src/math/dials'
import { Toggle } from '../properties/DialFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { controls, type ScienceProps } from '../properties/ScienceFields'
import { useMathActions } from './MathProvider'
import { loadMath, peekMath, type Output } from './math-runtime'
import { exportSource, exportPng, exportSvg } from './files'
import './math-controls.css'

export function MathControls(props: ScienceProps<Sheet>) {
  const { mark: m, base, dataTab, update } = props
  const { num } = controls(props)
  const math = useMathActions()
  const [output, setOutput] = useState<Output>()
  const [error, warn] = useState('')
  const ready = peekMath(m) ?? (output?.dsl === m.dsl && output.scene.width === m.width ? output : undefined)
  useEffect(() => {
    if (peekMath(m)) return
    let live = true
    loadMath(m).then(
      (result) => {
        if (live) setOutput(result)
      },
      (e) => {
        if (live) warn(String(e))
      },
    )
    return () => {
      live = false
    }
  }, [m])
  const dsl = ready?.dsl ?? m.dsl
  const s = readSource(dsl)
  const status = ready?.scene
  const frame = ready?.inspection.frame
  const start = () => math.edit(m, base, math.selected[0])
  const variables = useActiveVariables(math.selected)
  const { numbers, switches, count } = dialsFor(dsl, math.selected, referencePoints(s, ready), variables)
  function set(next: () => string, merge?: string) {
    try {
      update([[[...base, 'dsl'], next()]], merge)
      warn('')
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <div className="mc-inspector">
      <Section name={t('수학 작도')}>
        <button className="mc-primary" onClick={start}>
          <DraftingCompass />
          {t('작도 편집')}
          <ChevronRight />
        </button>
        <div className="mc-sub" data-ui-hint={t('Upmath 우선 설정은 기기에 없는 수식만 전송합니다.')}>
          {t('{0}개 요소 · 인쇄 폭 {1}mm', s.rows.filter((q) => q.kind !== 'Annotation').length, s.mm)}
          <br />
          {status?.fallback
            ? t('Upmath 연결 지연 · MathJax 대체')
            : status?.renderer === 'mathjax'
              ? t('MathJax · 기기에서 조판')
              : t('Upmath · 인쇄 조판')}
        </div>
        {status?.warnings.length ? (
          <button className="mc-warnings" onClick={start}>
            {t('표시 점검 {0}건', status.warnings.length)}<ChevronRight />
          </button>
        ) : null}
        {dataTab ? <pre>{dsl}</pre> : null}
        <div className="mc-row">
          <button onClick={() => math.edit(m, base, undefined, 'source')}>
            <Code2 />
            {t('원문 편집')}
          </button>
          <button onClick={() => math.edit(m, base, undefined, 'examples')}>
            <LayoutGrid />
            {t('예제')}
          </button>
        </div>
      </Section>
      {!dataTab && (numbers.length > 0 || switches.length > 0) && (
        <Section name={count ? t('작도 선택') : t('작도 설정')}>
          <PointSlot ids={math.selected} />
          <BranchField ids={math.selected} />
          {numbers.map((d) => (
            <Numeric
              key={d.name}
              name={d.name.startsWith('변수 ') ? t('변수 {0}', d.chip) : t(d.name)}
              dial={numberMode(d.name, d.bounds)}
              value={d.value}
              bounds={d.bounds}
              mixed={d.mixed && { range: d.mixed.range, shift: (n, k) => set(() => d.mixed!.shift(n), k) }}
              change={(v, k) => set(() => d.set(v), k)}
            />
          ))}
          {switches.map((q) => (
            <Toggle key={q.name} label={t(q.name)} checked={q.active} onChange={(v) => set(() => q.set(v))} />
          ))}
        </Section>
      )}
      {!dataTab && (
        <Section name={t('위치와 크기')}>
          {num(['x'], 'X', 0, -20000, 20000, 1)}
          {num(['y'], 'Y', 0, -20000, 20000, 1)}
          {num(['width'], t('너비'), 320, 8, 20000, 1)}
          {status && (
            <Numeric
              name={t('높이')}
              value={Number(status.height.toFixed(2))}
              bounds={[6, 20000, 1]}
              change={(v, key) =>
                update([[[...base, 'width'], Number(((m.width * v) / status.height).toFixed(3))]], key)
              }
            />
          )}
          {frame && (
            <button className="mc-file" data-ui-hint="" aria-description={marginHint} onClick={() => set(() => expandFrame(dsl, frame))}>
              <Scan />
              {t('여백 늘리기')}<span>{t('범위 +20%')}</span>
            </button>
          )}
        </Section>
      )}
      <Section name={t('작도 파일')}>
        <button className="mc-file" onClick={() => exportSource(m)}>
          <FileDown />
          {t('원본 저장 ')}<span>.kicedraw</span>
        </button>
        {ready && (
          <div className="mc-row">
            <button onClick={() => exportSvg(m, ready)}>
              <FileImage />
              SVG
            </button>
            <button onClick={() => void exportPng(m, ready).catch((e) => warn(String(e)))}>
              <ImageDown />
              PNG
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </Section>
    </div>
  )
}
