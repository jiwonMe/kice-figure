import { t as tr } from '../../../src/i18n/index'
import { useEffect, useState } from 'react'
import {
  Axis3d,
  ChartSpline,
  ChartScatter,
  Check,
  Focus,
  Minus,
  Redo2,
  ScanLine,
  Trash2,
  Undo2,
  X,
  Plus,
  Waypoints,
  LoaderCircle,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { metric } from '../../workspace/analytics'
import { maxEdge, readInk, type Ink } from '../../../src/charts/digitize/ink'
import { tracedPlot, type Paper, type PlotScale } from '../../../src/charts/digitize/chart'
import type { SignalPlotMark } from '../../../src/charts/signal-types'
import { TraceCanvas } from './TraceCanvas'
import { useTracing } from './useTracing'
import './trace.css'

export type TraceProps = {
  source: string
  page: Paper
  insert: (m: SignalPlotMark) => Promise<boolean> | undefined
  close: () => void
}

async function loadInk(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  const factor = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  const w = (canvas.width = Math.round(image.naturalWidth * factor)),
    h = (canvas.height = Math.round(image.naturalHeight * factor))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error()
  ctx.drawImage(image, 0, 0, w, h)
  return readInk(ctx.getImageData(0, 0, w, h))
}
const tools = [
  ['curve', tr('곡선'), ChartSpline],
  ['line', tr('직선'), Minus],
  ['points', tr('점'), ChartScatter],
  ['axes', tr('축 맞춤'), Focus],
] as const
const modes = [
  ['arrows', tr('화살표')],
  ['frame', tr('사각 틀')],
  ['hidden', tr('축 숨김')],
] as const

function Studio({ source, page, insert, close, ink }: { ink: Ink } & TraceProps) {
  const t = useTracing(ink)
  const {
    step: { traces, partial, box, mode },
    tool,
  } = t
  const [saving, busy] = useState(false)
  const [limits, set] = useState(['0', '100', '0', '100'])
  const values = limits.map((n) => (n.trim() ? Number(n) : NaN))
  const [xMin, xMax, yMin, yMax] = values
  const scale: PlotScale | undefined =
    values.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e9) && xMax - xMin >= 1e-8 && yMax - yMin >= 1e-8
      ? { x: { min: xMin, max: xMax }, y: { min: yMin, max: yMax } }
      : undefined
  const hasPath = partial.length > 1
  const ready = !!scale && !saving && !partial.length && (mode !== 'hidden' || !!traces.length)
  const help =
    tool === 'axes'
      ? tr('파란 모서리를 끌어 축의 양 끝에 맞추세요.')
      : tool === 'points'
        ? tr('원본의 점을 차례로 찍으세요. 같은 계열에 모입니다.')
        : !partial.length
          ? tool === 'curve'
            ? tr('선을 따라 옮길 구간의 시작점과 끝점을 찍으세요.')
            : tr('직선으로 이을 두 점을 찍으세요.')
          : t.more
            ? tr('경유점을 찍고 마지막에 선 완성을 누르세요.')
            : tr('끝점을 찍으면 완성됩니다. Shift를 누르면 경유점이 됩니다.')
  async function submit() {
    if (!ready || !scale) return
    busy(true)
    try {
      const mark = tracedPlot(ink, page, box, traces, mode, scale)
      if (await insert(mark)) {
        metric('Trace Plot', { action: traces.length ? 'add' : 'axes' })
        close()
      } else t.tell(tr('그래프를 추가하지 못했습니다. 축 범위와 선택한 점을 확인해 주세요.'))
    } catch (e) {
      t.tell(e instanceof Error ? e.message : tr('그래프를 추가하지 못했습니다.'))
    } finally {
      busy(false)
    }
  }
  return (
    <DialogContent
      showCloseButton={false}
      className="trace-studio"
      onEscapeKeyDown={(e) => {
        if (partial.length || saving) {
          e.preventDefault()
          t.cancel()
        }
      }}
      onPointerDownOutside={(e) => {
        if (saving || partial.length || traces.length) e.preventDefault()
      }}
      onKeyDown={(e) => {
        if ((e.target as Element).closest('input,[role="combobox"]')) return
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          t.undo(e.shiftKey)
        }
        if (e.key === 'Backspace') {
          e.preventDefault()
          t.undo()
        }
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          void submit()
        } else if (e.key === 'Enter' && hasPath && !(e.target as Element).closest('button')) {
          e.preventDefault()
          t.finish()
        }
      }}
    >
      <header>
        <DialogTitle>
          <ScanLine />
          {tr('그래프 따기')}
        </DialogTitle>
        <DialogDescription>{tr('원본에서 선을 찾아 편집 가능한 그래프로 옮깁니다.')}</DialogDescription>
        <button aria-label={tr('되돌리기')} data-ui-hint="" aria-description={tr('되돌리기 (Ctrl / ⌘ Z)')} disabled={!t.canUndo} onClick={() => t.undo()}>
          <Undo2 />
        </button>
        <button
          aria-label={tr('다시 실행')}
          data-ui-hint="" aria-description={tr('다시 실행 (Ctrl / ⌘ Shift Z)')}
          disabled={!t.canRedo}
          onClick={() => t.undo(true)}
        >
          <Redo2 />
        </button>
        <button aria-label={tr('그래프 따기 닫기')} data-ui-hint="" aria-description={tr('닫기')} disabled={saving} onClick={close}>
          <X />
        </button>
      </header>
      <div className="trace-main">
        <section className="trace-work">
          <div className="trace-toolbar" role="toolbar" aria-label={tr('그래프 따기 도구')}>
            {tools.map(([key, title, Icon]) => (
              <button key={key} aria-pressed={tool === key} onClick={() => t.select(key)}>
                <Icon />
                {title}
              </button>
            ))}
            {(tool === 'curve' || tool === 'line') && (
              <>
                <i />
                <button
                  aria-label={tr('경유점 계속 추가')}
                  data-ui-hint="" aria-description={tr('여러 구간을 이어서 그리기 (Shift)')}
                  aria-pressed={t.more}
                  onClick={() => t.via(!t.more)}
                >
                  <Waypoints />
                  <span>{tr('경유점')}</span>
                </button>
              </>
            )}
            {tool === 'points' && (
              <button aria-label={tr('새 점 계열')} data-ui-hint="" onClick={() => t.focus('')}>
                <Plus />
                <span>{tr('새 계열')}</span>
              </button>
            )}
          </div>
          <TraceCanvas source={source} ink={ink} trace={t} scale={scale} />
          <div className="trace-prompt" data-error={!!t.notice}>
            <span role={t.notice ? 'alert' : 'status'}>{t.notice || help}</span>
            {!!partial.length && (
              <button onClick={t.cancel} data-ui-hint="" aria-description={tr('현재 선 취소 (Esc)')}>
                {tr('취소')}
              </button>
            )}
            {hasPath && (
              <button className="trace-apply" onClick={() => t.finish()}>
                <Check />{tr('선 완성')}
              </button>
            )}
          </div>
        </section>
        <aside>
          <section className="trace-results">
            <h3>
              {tr('옮긴 계열 ')}<b>{traces.length}</b>
            </h3>
            {!traces.length && <p>{tr('원본은 저장하지 않고 축, 곡선, 점만 도판에 추가합니다.')}</p>}
            {traces.map((s, i) => (
              <div className="trace-result" key={s.id} data-active={s.id === t.focused}>
                <button data-ui-hint="" aria-description={tr('점 위치 조절')} onClick={() => t.focus(s.id)}>
                  {s.method === 'points' ? <ChartScatter /> : s.method === 'curve' ? <ChartSpline /> : <Minus />}
                  {s.id}
                  <small>{tr('{0}점', s.knots.length)}</small>
                </button>
                {s.method !== 'points' && (
                  <button
                    data-ui-hint="" aria-description={tr('점선으로 표시')}
                    aria-label={tr('{0} 점선', s.id)}
                    aria-pressed={!!s.dashed}
                    onClick={() => t.patch(s.id, { dashed: !s.dashed })}
                  >
                    <svg viewBox="0 0 16 16" fill="none">
                      <path d="M1 8H15" stroke="currentColor" strokeDasharray="3 2" strokeWidth="2" />
                    </svg>
                  </button>
                )}
                <button data-ui-hint="" aria-description={tr('계열 삭제')} aria-label={tr('{0}번 계열 삭제', i + 1)} onClick={() => t.patch(s.id)}>
                  <Trash2 />
                </button>
              </div>
            ))}
            {!!traces.length && <p>{tr('파란 점을 끌어 보정하세요. 이름과 접선은 추가 후에도 바꿀 수 있습니다.')}</p>}
          </section>
          <section>
            <h3>
              <Axis3d />
              {tr('좌표축')}
              <button onClick={t.resetBox} data-ui-hint="" aria-description={tr('원본에서 다시 찾기')}>
                {tr('축 다시 찾기')}
              </button>
            </h3>
            <div className="trace-segment">
              {modes.map(([key, name]) => (
                <button key={key} aria-pressed={mode === key} onClick={() => t.record({ mode: key })}>
                  {name}
                </button>
              ))}
            </div>
            <div className="trace-scale">
              <span />
              <span>{tr('최솟값')}</span>
              <span>{tr('최댓값')}</span>
              {(['X', 'Y'] as const).map((axis, i) => (
                <div key={axis}>
                  <b>{axis}</b>
                  {[tr('최솟값'), tr('최댓값')].map((name, j) => {
                    const k = 2 * i + j
                    return (
                      <input
                        key={k}
                        aria-label={axis + ' ' + name}
                        type="text"
                        inputMode="decimal"
                        spellCheck={false}
                        value={limits[k]}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) =>
                          set(limits.map((v, index) => (k === index ? e.target.value.replaceAll('−', '-') : v)))
                        }
                      />
                    )
                  })}
                </div>
              ))}
            </div>
            {scale ? (
              <p>{tr('기본값은 0~100의 상대 좌표입니다. 실제 눈금 범위를 알면 입력하세요.')}</p>
            ) : (
              <p role="alert">{tr('각 축의 최댓값을 최솟값보다 큰 숫자로 입력하세요.')}</p>
            )}
          </section>
        </aside>
      </div>
      <footer>
        <span>{tr('이미지는 이 브라우저에서만 분석합니다.')}</span>
        <button disabled={saving} onClick={close}>
          {tr('닫기')}
        </button>
        <button className="trace-apply" disabled={!ready} data-ui-hint="" aria-description="Ctrl / ⌘ + Enter" onClick={() => void submit()}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Plus />}
          {traces.length ? tr('그래프 추가') : tr('좌표축만 추가')}
        </button>
      </footer>
    </DialogContent>
  )
}

export default function TraceDialog(props: TraceProps) {
  const [ink, ready] = useState<Ink | null>()
  useEffect(() => {
    let stale = false
    metric('Trace Plot', { action: 'start' })
    void loadInk(props.source)
      .then((img) => {
        if (!stale) ready(img)
      })
      .catch(() => {
        if (!stale) ready(null)
      })
    return () => {
      stale = true
    }
  }, [props.source])
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) props.close()
      }}
    >
      {ink ? (
        <Studio {...props} ink={ink} />
      ) : (
        <DialogContent className="trace-loading">
          <DialogTitle>{tr('그래프 따기')}</DialogTitle>
          <DialogDescription>
            {ink === null ? tr('원본을 분석할 수 없습니다. 다른 원본을 선택해 주세요.') : tr('축과 선을 찾고 있습니다…')}
          </DialogDescription>
        </DialogContent>
      )}
    </Dialog>
  )
}
