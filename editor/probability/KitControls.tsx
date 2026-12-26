import { t } from '../../src/i18n/index'
import { useState } from 'react'
import { Toggle } from '../properties/DialFields'
import {
  ArrowLeftRight,
  Grid2X2,
  CircleDashed,
  Move,
  ArrowDown01,
  AlignHorizontalSpaceAround,
  Scaling,
} from 'lucide-react'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { usePendingText } from '../properties/PropertyNavigation'
import { kitLayout } from '../../src/probability/layout'
import { KitItemControls } from './KitItemControls'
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
import { applyKitAction, kitText, pasteKit } from '../../src/probability/operations'
import { kitNames, indexLabels } from '../../src/probability/presets'
import type { Kit } from '../../src/probability/types'
import { axisNames, layouts, borders, vessels } from './options'
import './kit.css'

function Matrix({ m, change }: { m: Kit; change: (m: Kit) => void }) {
  const original = kitText(m)
  const pending = usePendingText()
  const [draft, setDraft] = useState(() => {
    const saved = pending?.get('kit')
    return saved?.source === original ? saved.text : undefined
  })
  const [error, report] = useState('')
  function write(value: string | undefined) {
    setDraft(value)
    if (value == null) pending?.delete('kit')
    else pending?.set('kit', { source: original, text: value })
  }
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
    <Section name={t('번호와 내용')} keepMounted summary={t('{0}개', m.items.length)}>
      <textarea
        className="kit-data"
        data-property-kind="text"
        data-property-name={t('카드·공 데이터')}
        aria-label={t('카드·공 데이터')}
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
        {t('행은 줄바꿈, 칸은 쉼표나 탭으로 구분합니다. 스프레드시트에서 붙여넣거나 1/2로 분수를 입력하세요. 수식은 $a^2$처럼 입력합니다.')}
      </p>
      {error && (
        <p role="alert" className="text-red-300 text-xs">
          {error}
        </p>
      )}
      <div className="science-row">
        {draft !== undefined ? (
          <>
            <button onClick={save}>{t('배열에 적용')}</button>
            <button
              onClick={() => {
                write(undefined)
                report('')
              }}
            >
              {t('취소')}
            </button>
          </>
        ) : (
          <>
            <button onClick={() => change(applyKitAction(m, [], 'number'))}>
              <ArrowDown01 />
              {t('연속 번호')}
            </button>
            <button onClick={() => change(applyKitAction(m, [], 'reverse'))}>
              <ArrowLeftRight />
              {t('순서 뒤집기')}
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
    name = t(kitNames[m.kind])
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
      dial="stepper"
      change={(v, id) =>
        update([[base, fn(Math.max(lo, Math.min(hi, Math.round(v))))]], id ?? base.join('.') + name)
      }
    />
  )
  const itemControls = q && (
    <KitItemControls
      mark={m}
      base={base}
      update={update}
      items={[i]}
      remove={() => selectPart('', deleteItem(m, i))}
    />
  )
  const placement = m.layout ?? 'grid'
  const arrangement = t('{0}개 · {1}', n, (grid && n ? t('{0}행 {1}열', rows, cols) : layouts[placement]))
  const header = (
    <Section name={t('배치와 간격')} summary={arrangement}>
      <div className="kit-segments" role="group" aria-label={t('배치 방식')} data-property-actions="">
        {(
          [
            ['grid', Grid2X2],
            ['ring', CircleDashed],
            ['loose', Move],
          ] as const
        ).map(([key, Icon]) => (
          <button
            key={key}
            aria-pressed={placement === key}
            data-ui-hint={t('{0} 배치', layouts[key])}
            onClick={() => {
              if (key !== placement) change(arrange(m, key))
            }}
          >
            <Icon />
            {layouts[key]}
          </button>
        ))}
      </div>
      {amount(t('전체 개수'), n, vessel ? 0 : 1, 100, (v) => setCount(m, v))}
      {grid && n > 0 && (
        <>
          {amount(t('한 줄에'), cols, 1, n, (v) => reflow(m, v))}
          {amount(t('행 수'), rows, 1, Math.floor(100 / cols), (v) => reshape(m, v, cols))}
          {num(['gapX'], t('가로 간격'), l.gx, -0.8 * m.size, 1000)}
          {num(['gapY'], t('세로 간격'), l.gy, -0.8 * m.size * l.aspect, 1000)}
          {rows > 1 && num(['skew'], t('행 기울기'), 0)}
          {n % cols !== 0 && toggle(['centerLast'], t('마지막 줄 가운데'))}
        </>
      )}
      {m.layout === 'ring' && (
        <>
          {num(['radius'], t('반지름'), l.radius, 0.1, 3000)}
          {num(['start'], t('시작 각도'), -90, -360, 360, 1)}
          {num(['squash'], t('원형 세로 비율'), 1, 0.05, 4, 0.01)}
        </>
      )}
      <div className="science-row kit-rearrange">
        <button
          disabled={!n}
          onClick={() => change(applyKitAction(m, [], vessel ? 'fit' : 'straighten'))}
          data-ui-hint={
            vessel ? t('내용이 용기 안에 들어오도록 배치합니다') : t('항목별 이동을 되돌리고 간격을 정돈합니다')
          }
        >
          {vessel ? <Scaling /> : <AlignHorizontalSpaceAround />}
          {vessel ? t('안에 맞춤') : t('간격 정돈')}
        </button>
        <span className="science-detail">{arrangement}</span>
      </div>
    </Section>
  )
  const appearance = (
    <Section name={t('{0} 모양', name)} summary={t('크기 {0}', Number(m.size.toFixed(2)))}>
      <Numeric
        name={t('{0} 크기', name)}
        value={m.size}
        bounds={[1, 1000, 0.1]}
        change={(v, id) => update([[base, resizeTokens(m, v)]], id ?? JSON.stringify([...base, 'size']))}
      />
      {!dice && !coin && num(['fontSize'], t('글자 크기'), l.fs, 1, 450)}
      {card && (
        <>
          {choose(['border'], t('테두리'), borders, m.kind === 'tile' ? 'plain' : 'frame')}
          {num(['corner'], t('둥글기'), m.size * (m.kind === 'tile' ? 0.012 : 0.05), 0, m.size / 2)}
          {num(['aspect'], t('세로 비율'), l.aspect, 0.1, 6, 0.01)}
          {num(['shadow'], t('그림자'), 0, 0, 100)}
          {(m.border ?? (m.kind === 'card' ? 'frame' : 'plain')) === 'frame' &&
            text(['frameFill'], t('안쪽 테두리색'), '#d2d2d2')}
        </>
      )}
      {coin && text(['year'], t('발행 연도'), '2025')}
      {dice &&
        ([t('윗면'), t('왼쪽 면'), t('오른쪽 면')] as const).map((face, j) => (
          <div key={face} className="kit-pips" data-property-actions="">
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
      {num(['tokenStroke'], t('윤곽 굵기'), l.sw, 0.05, 24, 0.05)}
      {n === 2 && toggle(['flip'], t('뒤집기 화살표'))}
      <p className="science-help">
        {dice
          ? t('주사위를 선택한 뒤 각 면을 클릭하거나 위아래로 끌어 눈을 바꿉니다.')
          : t('더블클릭해 입력하고 Tab으로 다음 칸으로 이동합니다. Shift로 여럿을 선택하고 우클릭해 편집하세요.')}
      </p>
    </Section>
  )
  const indexes = grid && (
    <Section
      name={t('행·열 이름과 화살표')}
      open={dataTab}
      summary={[m.rowLabels && t('행'), m.columnLabels && t('열')].filter(Boolean).join(' · ') || t('없음')}
    >
      {(['rowLabels', 'columnLabels'] as const).map((axis) => (
        <div key={axis}>
          <Toggle
            label={axisNames[axis]}
            checked={!!m[axis]}
            onChange={(v) =>
              v ? set([axis], indexLabels(axis, axis === 'rowLabels' ? rows : cols)) : clear([axis])
            }
          />
          {m[axis]?.map((_, j) => text([axis, j, 'text'], j + 1 + (axis === 'rowLabels' ? t('행') : t('열'))))}
        </div>
      ))}
      {(m.rowLabels || m.columnLabels) && (
        <>
          {num(['arrowLength'], t('화살표 길이'), l.arrowLength, 0, 500)}
          {num(['arrowGap'], t('화살표 간격'), l.arrowGap, 0, 500)}
          {num(['leading'], t('줄 간격'), l.leading, 1, 500)}
        </>
      )}
      {num(['indexSize'], t('이름 크기'), l.indexSize, 1, 300)}
      {num(['captionGap'], t('설명 간격'), l.captionGap, 0, 500)}
    </Section>
  )
  const contents = (
    <>
      {!dice && <Matrix m={m} change={change} />}
      {indexes}
    </>
  )
  if (dataTab)
    return (
      <>
        {itemControls}
        {dice && appearance}
        {contents}
      </>
    )
  return (
    <>
      {itemControls}
      {header}
      {appearance}
      <Section name={t('용기와 위치')} open={c !== 'none'} summary={vessels[c]}>
        <Pick
          label={t('용기')}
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
            {num(['width'], c === 'table' ? t('원탁 지름') : t('너비'), l.width, 1, 4000)}
            {vessel && num(['height'], t('높이'), l.height, 1, 4000)}
            {box && (
              <>
                {num(['depthX'], t('깊이 X'), l.depthX)}
                {num(['depthY'], t('깊이 Y'), l.depthY, 0.1, 4000)}
              </>
            )}
            {num(['strokeWidth'], t('외곽 굵기'), l.sw, 0.05, 30, 0.05)}
          </>
        )}
        {num(['offsetX'], t('내용 X'), l.ox)}
        {num(['offsetY'], t('내용 Y'), l.oy)}
        {text(['label'], t('이름'))}
        {m.label && (
          <>
            {num(['labelSize'], t('이름 크기'), l.labelSize, 1, 300)}
            {num(['labelX'], t('이름 X'), l.label.x)}
            {num(['labelY'], t('이름 Y'), l.label.y)}
          </>
        )}
      </Section>
      {contents}
      <Section name={t('개별 선택')} summary={t('{0}개', n)}>
        <div className="science-row chemical-slots kit-slots">
          {m.items.map((a, j) => (
            <button
              key={j}
              aria-label={t('{0} {1} 선택', name, (j + 1))}
              data-ui-hint={name + ' ' + (j + 1) + (a.text ? ' · ' + a.text : '')}
              onClick={() => selectPart(itemId(j))}
              aria-pressed={i === j}
            >
              <span>{a.text || j + 1}</span>
            </button>
          ))}
        </div>
      </Section>
    </>
  )
}
