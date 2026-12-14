import { DraftingCompass, Code2, FileDown, FileImage, ImageDown, LayoutGrid, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { MathDiagramMark as Sheet } from '../../src/math/types'
import { readSource } from '../../src/math/source'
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
  const [output, set] = useState<Output>()
  const [error, warn] = useState('')
  const s = readSource(m.dsl)
  const ready = peekMath(m) ?? (output?.dsl === m.dsl && output.scene.width === m.width ? output : undefined)
  useEffect(() => {
    if (peekMath(m)) return
    let live = true
    loadMath(m).then(
      (result) => {
        if (live) set(result)
      },
      (e) => {
        if (live) warn(String(e))
      },
    )
    return () => {
      live = false
    }
  }, [m])
  const status = ready?.scene
  const start = () => math.edit(m, base)
  return (
    <div className="mc-inspector">
      <Section name="수학 작도">
        <button className="mc-primary" onClick={start}>
          <DraftingCompass />
          작도 편집
          <ChevronRight />
        </button>
        <div className="mc-sub">
          {s.rows.filter((q) => q.kind !== 'Annotation').length}개 요소 · 인쇄 폭 {s.mm}mm
          <br />
          {status?.fallback
            ? 'Upmath 연결 지연 · MathJax 대체'
            : status?.renderer === 'mathjax'
              ? 'MathJax · 기기에서 조판'
              : 'Upmath · 수식만 전송'}
        </div>
        {status?.warnings.length ? (
          <button className="mc-warnings" onClick={start}>
            표시 점검 {status.warnings.length}건<ChevronRight />
          </button>
        ) : null}
        {dataTab ? <pre>{m.dsl}</pre> : null}
        <div className="mc-row">
          <button onClick={() => math.edit(m, base, undefined, 'source')}>
            <Code2 />
            원문 편집
          </button>
          <button onClick={() => math.edit(m, base, undefined, 'examples')}>
            <LayoutGrid />
            예제
          </button>
        </div>
      </Section>
      {!dataTab && (
        <Section name="위치와 크기">
          {num(['x'], 'X', 0, -20000, 20000, 1)}
          {num(['y'], 'Y', 0, -20000, 20000, 1)}
          {num(['width'], '너비', 320, 8, 20000, 1)}
          {status && (
            <Numeric
              name="높이"
              value={Number(status.height.toFixed(2))}
              bounds={[6, 20000, 1]}
              change={(v, key) =>
                update([[[...base, 'width'], Number(((m.width * v) / status.height).toFixed(3))]], key)
              }
            />
          )}
        </Section>
      )}
      <Section name="작도 파일">
        <button className="mc-file" onClick={() => exportSource(m)}>
          <FileDown />
          원본 저장 <span>.kicedraw</span>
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
