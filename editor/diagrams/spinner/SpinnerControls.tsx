import { t } from '../../../src/i18n/index'
import { ArrowDown, ArrowUp, Columns2, Crosshair, Plus, Trash2 } from 'lucide-react'
import { onDial, resizeSpinner, spinnerLayout, spinnerLimit, turn } from '../../../src/diagrams/spinner/geometry'
import type { ExamSpinnerMark as Spinner, SpinnerSlice } from '../../../src/diagrams/spinner/types'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { CoordinatePad } from '../../properties/CoordinatePad'
import { Numeric, Section } from '../../properties/PropertyControls'
import { round } from '../../model'
import './spinner.css'

export function SpinnerControls(props: ScienceProps<Spinner>) {
  const { mark: m, base, update, selectPart, focusPart } = props
  const { set, num, text, toggle } = controls(props)
  const { r, pen, sectors, rim, angle, pointer } = spinnerLayout(m)
  const n = sectors.length
  const active = Math.min(n - 1, Number(focusPart?.match(/^slice:(\d+)$/)?.[1] ?? 0))
  const { slice, mid, span, label } = sectors[active]
  const path = ['slices', active]
  const fs = m.fontSize ?? r * 0.112
  function pick(i: number, slices?: SpinnerSlice[]) {
    selectPart('slice:' + i, slices ? { ...m, slices } : undefined)
  }
  function add() {
    const used = new Set(m.slices.map((s) => s.title))
    const title =
      [...'가나다라마바사아자차카타파하'].map((c) => '(' + c + ')').find((s) => !used.has(s)) ?? String(n + 1)
    const slices = m.slices.slice()
    slices.push({ title, text: '새 문구', weight: slice.weight })
    pick(n, slices)
  }
  function move(delta: number) {
    const target = (active + delta + n) % n
    const slices = m.slices.slice()
    const [s] = slices.splice(active, 1)
    slices.splice(target, 0, s)
    pick(target, slices)
  }
  function remove() {
    pick(
      Math.min(active, n - 2),
      m.slices.filter((_, i) => i !== active),
    )
  }
  function pointTo() {
    update([
      [[...base, 'showPointer'], true],
      [[...base, 'pointer'], round(turn(mid))],
    ])
  }
  return (
    <>
      <Section name={t('칸 편집')} summary={t('{0} / {1}칸', active + 1, n)}>
        <div className="spinner-overview">
          <svg viewBox="-61 -61 122 122" aria-hidden="true">
            {sectors.map((q) => {
              const a = onDial(48, q.start),
                b = onDial(48, q.end),
                p = onDial(31, q.mid)
              return (
                <g key={q.i} className="spinner-segment" onClick={() => pick(q.i)} data-active={active === q.i}>
                  <path d={`M0,0 L${a.x},${a.y} A48,48 0 ${q.span > 180 ? 1 : 0} 1 ${b.x},${b.y}Z`} />
                  {q.span >= 24 && (
                    <text x={p.x} y={p.y} dy=".34em" textAnchor="middle">
                      {q.i + 1}
                    </text>
                  )}
                </g>
              )
            })}
            {m.showPointer !== false && (
              <path
                transform={`rotate(${pointer})`}
                d="M-4 -57H4L0 -46Z"
                fill="currentColor"
                pointerEvents="none"
              />
            )}
          </svg>
          <div>
            <strong>
              {t('{0} / {1}칸', active + 1, n)}
            </strong>
            <span>
              {Math.round(span * 10) / 10}° · {Math.round((span / 3.6) * 10) / 10}%
            </span>
            <button onClick={pointTo} title={t('화살표를 선택한 칸의 중심으로 돌립니다')}>
              <Crosshair size={14} />
              {t('여기 가리키기')}
            </button>
          </div>
        </div>
        <div className="spinner-choices" role="group" aria-label={t('편집할 칸')}>
          {sectors.map(({ slice: s, i }) => (
            <button
              key={i}
              aria-label={t('{0}번 칸 편집', i + 1)}
              aria-pressed={active === i}
              title={[s.title, s.text].filter(Boolean).join(' ')}
              onClick={() => pick(i)}
            >
              {s.title || i + 1}
            </button>
          ))}
          <button aria-label={t('칸 추가')} title={t('마지막에 한 칸 추가')} disabled={n >= spinnerLimit} onClick={add}>
            <Plus size={14} />
          </button>
        </div>
        {text([...path, 'title'], t('칸 제목'))}
        {text([...path, 'text'], t('칸 문구'))}
        {num([...path, 'weight'], t('칸 비율'), 1, 0.01, 10000, 0.1)}
        {text([...path, 'fill'], t('칸 배경'), '#ffffff')}
        <div className="science-row spinner-actions">
          <button onClick={() => move(-1)} aria-label={t('이전 순서로')} title={t('이전 순서로')}>
            <ArrowUp />
          </button>
          <button onClick={() => move(1)} aria-label={t('다음 순서로')} title={t('다음 순서로')}>
            <ArrowDown />
          </button>
          <button
            onClick={() =>
              set(
                ['slices'],
                m.slices.map((s) => ({ ...s, weight: 1 })),
              )
            }
          >
            <Columns2 />
            {t('균등 분할')}
          </button>
          <button
            className="remove"
            onClick={remove}
            disabled={n <= 2}
            title={t('선택한 칸 삭제')}
            aria-label={t('칸 삭제')}
          >
            <Trash2 />
          </button>
        </div>
        {label.scale < 0.75 && (
          <p className="science-help">
            {t('문구를 {0}%로 줄였습니다. 줄을 나누거나 칸의 비율을 늘리면 글자가 커집니다.', Math.round(label.scale * 100))}
          </p>
        )}
        <p className="science-help">
          {t('글자를 두 번 눌러 수정하세요. 원 둘레에서 T는 문구를 옮기고, 점은 두 칸의 비율을 바꿉니다.')}
        </p>
      </Section>
      <Section name={t('원판과 화살표')} summary={t('반지름 {0} · {1}°', round(r), round(angle))}>
        <Numeric
          name={t('반지름')}
          value={r}
          bounds={[10, 4000, 0.1]}
          change={(v, key) => update([[base, resizeSpinner(m, v)]], key)}
        />
        {num(['angle'], t('원판 각도'), angle, -360, 360, 1)}
        {toggle(['showPointer'], t('화살표'), true)}
        {m.showPointer !== false && (
          <>
            {num(['pointer'], t('화살표 방향'), pointer, -360, 360, 1)}
            {toggle(['stand'], t('화살표 받침'), true)}
          </>
        )}
        {num(['rim'], t('테두리 폭'), rim, 0, r * 0.3)}
        {num(['shadow'], t('그림자'), 0, 0, r * 0.4)}
        {num(['strokeWidth'], t('선 굵기'), pen, 0.1, 40)}
        {text(['stroke'], t('선 색상'), '#101010')}
      </Section>
      <Section name={t('문구 배치')} summary={t('본문 {0}', round(fs))}>
        {toggle(['fit'], t('칸에 맞춰 축소'), true)}
        {num(['titleSize'], t('제목 크기'), fs * 1.14, 1, 150)}
        {num(['fontSize'], t('본문 크기'), fs, 1, 150)}
        {num(['leading'], t('줄 간격'), fs * 1.25, 1, 300)}
        <CoordinatePad
          name={t('칸 문구 위치 조절')}
          point={{ x: slice.dx ?? 0, y: slice.dy ?? 0 }}
          x={[0, -r, r, 0.1]}
          y={[0, -r, r, 0.1]}
          change={({ x, y }, key) => update([[[...base, ...path], { ...slice, dx: x, dy: y }]], key)}
        >
          {num([...path, 'dx'], t('가로 이동'), 0, -r, r)}
          {num([...path, 'dy'], t('세로 이동'), 0, -r, r)}
        </CoordinatePad>
        <div className="science-row">
          <button onClick={() => set(path, { ...slice, dx: 0, dy: 0 })}>{t('문구 가운데 맞춤')}</button>
        </div>
      </Section>
    </>
  )
}
