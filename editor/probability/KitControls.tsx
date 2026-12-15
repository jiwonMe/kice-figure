import { useState } from 'react'
import { Toggle } from '../properties/DialFields'
import {
  ArrowLeftRight,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  Plus,
  Minus,
  ArrowDown01,
  AlignHorizontalSpaceAround,
  Scaling,
  Trash2,
} from 'lucide-react'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { kitLayout } from '../../src/probability/layout'
import { chairGeometry } from '../../src/probability/chair-geometry'
import {
  itemId,
  itemIndex,
  arrange,
  reshape,
  reflow,
  setCount,
  deleteItem,
  resizeTokens,
} from '../../src/probability/edit'
import { applyKitAction, colorItems, kitText, pasteKit } from '../../src/probability/operations'
import { kitNames, indexLabels } from '../../src/probability/presets'
import { shades } from '../../src/probability/tokens'
import type { Kit } from '../../src/probability/types'
import { axisNames, shadeNames, layouts, borders, vessels } from './options'
import './kit.css'

function Matrix({ m, change }: { m: Kit; change: (m: Kit) => void }) {
  const [draft, write] = useState<string>()
  const [error, report] = useState('')
  const original = kitText(m)
  function save() {
    if (draft == null) return
    try {
      change(pasteKit(m, draft))
      write(undefined)
      report('')
    } catch (e) {
      report((e as Error).message)
    }
  }
  return (
    <Section name="번호와 내용">
      <textarea
        className="kit-data"
        aria-label="카드·공 데이터"
        value={draft ?? original}
        rows={Math.min(8, Math.max(2, kitLayout(m).rows))}
        onChange={(e) => {
          write(e.target.value)
          report('')
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault()
            save()
          }
          if (e.key === 'Escape') {
            e.stopPropagation()
            write(undefined)
            report('')
          }
        }}
      />
      <p className="science-help">
        행은 줄바꿈, 칸은 쉼표나 탭으로 구분합니다. 스프레드시트에서 붙여넣거나 1/2로 분수를 입력하세요. 수식은
        $a^2$처럼 입력합니다.
      </p>
      {error && (
        <p role="alert" className="text-red-300 text-xs">
          {error}
        </p>
      )}
      <div className="science-row">
        {draft !== undefined ? (
          <>
            <button onClick={save}>배열에 적용</button>
            <button
              onClick={() => {
                write(undefined)
                report('')
              }}
            >
              취소
            </button>
          </>
        ) : (
          <>
            <button onClick={() => change(applyKitAction(m, [], 'number'))}>
              <ArrowDown01 />
              연속 번호
            </button>
            <button onClick={() => change(applyKitAction(m, [], 'reverse'))}>
              <ArrowLeftRight />
              순서 뒤집기
            </button>
          </>
        )}
      </div>
    </Section>
  )
}
export function KitControls(props: ScienceProps<Kit>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const { num, choose, text, toggle, set, change, clear } = controls(props)
  const i = itemIndex(focusPart),
    q = m.items[i],
    l = kitLayout(m),
    name = kitNames[m.kind]
  const c = m.container ?? 'none',
    box = c === 'box',
    vessel = box || c === 'bag',
    card = m.kind === 'card' || m.kind === 'tile',
    dice = m.kind === 'die',
    coin = m.kind === 'coin'
  const grid = !m.layout || m.layout === 'grid',
    rows = l.rows,
    cols = l.cols,
    n = m.items.length
  const amount = (name: string, value: number, lo: number, hi: number, fn: (v: number) => Kit) => (
    <Numeric
      name={name}
      value={value}
      bounds={[lo, hi, 1]}
      change={(v, id) =>
        update([[base, fn(Math.max(lo, Math.min(hi, Math.round(v))))]], id ?? base.join('.') + name)
      }
    />
  )
  const itemControls = q && (
    <Section name={name + ' ' + (i + 1) + ' · 선택'}>
      <div className="science-row">
        {m.kind === 'chair' && (
          <button onClick={() => change(applyKitAction(m, [i], 'turn'))} data-ui-hint="" aria-description="의자 180° 돌리기">
            <RotateCw />
            180° 회전
          </button>
        )}
        {(card || coin) && (
          <button onClick={() => change(applyKitAction(m, [i], 'flip'))} aria-pressed={!!q.back}>
            <FlipHorizontal2 />
            {q.back ? '앞면으로' : '뒷면으로'}
          </button>
        )}
        <button onClick={() => change(applyKitAction(m, [i], 'reset'))} data-ui-hint="" aria-description="크기와 위치 초기화">
          <RotateCcw />
          초기화
        </button>
        <button className="remove" onClick={() => selectPart('', deleteItem(m, i))} aria-label="항목 삭제">
          <Trash2 />
        </button>
      </div>
      {!dice && text(['items', i, 'text'], '내용')}
      {m.kind === 'chair' && q.text && chairGeometry(m, l, l.cells[i]).rear && (
        <p className="kit-back-note">등받이 뒤쪽입니다. 의자를 돌리면 번호가 보입니다.</p>
      )}
      {text(['items', i, 'caption'], '아래 설명')}
      {!dice && !coin && (
        <div className="science-row">
          {Object.entries(shadeNames).map(([key, title]) => (
            <button
              className="kit-color"
              key={key}
              data-ui-hint=""
              aria-label={title}
              aria-pressed={q.shade === key}
              onClick={() => change(colorItems(m, [i], key as keyof typeof shades))}
            >
              <i className="kit-spot" style={{ background: shades[key as keyof typeof shades] }} />
            </button>
          ))}
          <button onClick={() => change(colorItems(m, [i]))} aria-pressed={!q.shade}>
            자동
          </button>
        </div>
      )}
      {num(['items', i, 'size'], '선택 크기', m.size, 1, 999)}
      {!dice &&
        num(
          ['items', i, 'fontSize'],
          '선택 글자',
          coin ? (q.back ? 0.44 : 0.145) * l.cells[i].width : l.fs,
          1,
          440,
        )}
      {!dice && !coin && num(['items', i, 'angle'], '회전', 0, -360, 360, 1)}
      {num(['items', i, 'dx'], '가로 이동')}
      {num(['items', i, 'dy'], '세로 이동')}
    </Section>
  )
  const header = (
    <Section name={name + ' 배치'}>
      <div className="science-row">
        <button
          aria-label="한 개 줄이기"
          disabled={n <= (vessel ? 0 : 1)}
          onClick={() => change(setCount(m, n - 1))}
        >
          <Minus />
        </button>
        <span className="science-detail">{n}개</span>
        <button aria-label="한 개 추가" disabled={n >= 100} onClick={() => change(setCount(m, n + 1))}>
          <Plus />
        </button>
        <button onClick={() => change(applyKitAction(m, [], vessel ? 'fit' : 'straighten'))}>
          {vessel ? <Scaling /> : <AlignHorizontalSpaceAround />}
          {vessel ? '안에 맞춤' : '간격 정돈'}
        </button>
      </div>
      <div className="kit-segments">
        {Object.entries(layouts).map(([key, title]) => (
          <button
            key={key}
            aria-pressed={(m.layout ?? 'grid') === key}
            onClick={() => change(arrange(m, key as NonNullable<Kit['layout']>))}
          >
            {title}
          </button>
        ))}
      </div>
      {amount('전체 개수', n, vessel ? 0 : 1, 100, (v) => setCount(m, v))}
      {grid && n > 0 && (
        <>
          {amount('한 줄에', cols, 1, n, (v) => reflow(m, v))}
          {amount('행 수', rows, 1, Math.floor(100 / cols), (v) => reshape(m, v, cols))}
          {num(['gapX'], '가로 간격', l.gx, -0.8 * m.size, 1000)}
          {num(['gapY'], '세로 간격', l.gy, -0.8 * m.size * l.aspect, 1000)}
          {rows > 1 && num(['skew'], '행 기울기', 0)}
          {n % cols !== 0 && toggle(['centerLast'], '마지막 줄 가운데')}
        </>
      )}
      {m.layout === 'ring' && (
        <>
          {num(['radius'], '반지름', l.radius, 0.1, 3000)}
          {num(['start'], '시작 각도', -90, -360, 360, 1)}
          {num(['squash'], '세로 비율', 1, 0.05, 4, 0.01)}
        </>
      )}
      <Numeric
        name={name + ' 크기'}
        value={m.size}
        bounds={[1, 1000, 0.1]}
        change={(v, id) => update([[base, resizeTokens(m, v)]], id ?? JSON.stringify([...base, 'size']))}
      />
      {!dice && !coin && num(['fontSize'], '글자 크기', l.fs, 1, 450)}
      {card && (
        <>
          {choose(['border'], '테두리', borders, m.kind === 'tile' ? 'plain' : 'frame')}
          {num(['corner'], '둥글기', m.size * (m.kind === 'tile' ? 0.012 : 0.05), 0, m.size / 2)}
          {num(['aspect'], '세로 비율', l.aspect, 0.1, 6, 0.01)}
          {num(['shadow'], '그림자', 0, 0, 100)}
          {text(['frameFill'], '안쪽 테두리색', '#d2d2d2')}
        </>
      )}
      {coin && text(['year'], '발행 연도', '2025')}
      {dice &&
        (['윗면', '왼쪽 면', '오른쪽 면'] as const).map((face, j) => (
          <div key={face} className="kit-pips">
            <span>{face}</span>
            {Array.from({ length: 6 }, (_, k) => (
              <button
                key={k}
                aria-label={face + ' ' + (k + 1)}
                aria-pressed={(m.faces ?? [1, 4, 5])[j] === k + 1}
                onClick={() => {
                  const faces = [...(m.faces ?? [1, 4, 5])]
                  faces[j] = k + 1
                  set(['faces'], faces)
                }}
              >
                {String.fromCodePoint(0x2680 + k)}
              </button>
            ))}
          </div>
        ))}
      {num(['tokenStroke'], '윤곽 굵기', l.sw, 0.05, 24, 0.05)}
      {n === 2 && toggle(['flip'], '뒤집기 화살표')}
      <p className="science-help">
        {dice
          ? '주사위를 선택한 뒤 각 면을 클릭하거나 위아래로 끌어 눈을 바꿉니다.'
          : '더블클릭해 입력하고 Tab으로 다음 칸으로 이동합니다. Shift로 여럿을 선택하고 우클릭해 편집하세요.'}
      </p>
    </Section>
  )
  const indexes = grid && (
    <Section name="행·열 이름과 화살표" open={dataTab || !!m.rowLabels || !!m.columnLabels}>
      {(['rowLabels', 'columnLabels'] as const).map((axis) => (
        <div key={axis}>
          <Toggle
            label={axisNames[axis]}
            checked={!!m[axis]}
            onChange={(v) =>
              v ? set([axis], indexLabels(axis, axis === 'rowLabels' ? rows : cols)) : clear([axis])
            }
          />
          {m[axis]?.map((_, j) => text([axis, j, 'text'], j + 1 + (axis === 'rowLabels' ? '행' : '열')))}
        </div>
      ))}
      {(m.rowLabels || m.columnLabels) && (
        <>
          {num(['arrowLength'], '화살표 길이', l.arrowLength, 0, 500)}
          {num(['arrowGap'], '화살표 간격', l.arrowGap, 0, 500)}
          {num(['leading'], '줄 간격', l.leading, 1, 500)}
        </>
      )}
      {num(['indexSize'], '이름 크기', l.indexSize, 1, 300)}
      {num(['captionGap'], '설명 간격', l.captionGap, 0, 500)}
    </Section>
  )
  const contents = (
    <>
      {' '}
      {!dice && <Matrix m={m} change={change} />} {indexes}
    </>
  )
  if (dataTab)
    return (
      <>
        {itemControls}
        {dice && header}
        {contents}
      </>
    )
  return (
    <>
      {itemControls}
      {header}
      <Section name="용기와 위치" open={c !== 'none'}>
        <Pick
          label="용기"
          value={c}
          options={Object.entries(vessels)}
          change={(value) => {
            const container = value as Kit['container']
            const next = { ...m, container }
            if (container === 'none') return change({ ...next, offsetX: 0, offsetY: 0, skew: 0 })
            if (container === 'table') return change(arrange(next, 'ring'))
            return change(arrange(next, 'grid'))
          }}
        />
        {c !== 'none' && (
          <>
            {num(['width'], c === 'table' ? '원탁 지름' : '너비', l.width, 1, 4000)}
            {vessel && num(['height'], '높이', l.height, 1, 4000)}
            {box && (
              <>
                {num(['depthX'], '깊이 X', l.depthX)}
                {num(['depthY'], '깊이 Y', l.depthY, 0.1, 4000)}
              </>
            )}
            {num(['strokeWidth'], '외곽 굵기', l.sw, 0.05, 30, 0.05)}
          </>
        )}
        {num(['offsetX'], '내용 X', l.ox)}
        {num(['offsetY'], '내용 Y', l.oy)}
        {text(['label'], '이름')}
        {m.label && (
          <>
            {num(['labelSize'], '이름 크기', l.labelSize, 1, 300)}
            {num(['labelX'], '이름 X', l.label.x)}
            {num(['labelY'], '이름 Y', l.label.y)}
          </>
        )}
      </Section>
      {contents}
      <Section name="개별 선택">
        <div className="science-row chemical-slots">
          {m.items.map((a, j) => (
            <button
              key={j}
              data-ui-hint="" aria-description={name + ' ' + (j + 1)}
              onClick={() => selectPart(itemId(j))}
              aria-pressed={i === j}
            >
              {a.text || j + 1}
            </button>
          ))}
        </div>
      </Section>
    </>
  )
}
