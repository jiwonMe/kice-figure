import { t as tr } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2 } from 'lucide-react'
import type { ManometerMark, TubeAnchor, TubeSide, PressureFlask } from '../../src/apparatus/manometer-types'
import { manometerLayout } from '../../src/apparatus/manometer-geometry'
import {
  addManometerPart,
  levelRange,
  manometerPart,
  manometerSheet,
  removeManometerPart,
  setTubeLevel,
} from '../../src/apparatus/manometer-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section, Numeric } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { MeasurementFields } from '../properties/MeasurementFields'
import { Spreadsheet } from '../charts/Spreadsheet'
import type { Path } from '../model'

const vessels: Record<PressureFlask['kind'], string> = {
  bulb: tr('둥근바닥 플라스크'),
  cone: tr('삼각 플라스크'),
  round: tr('구형 용기'),
}
const pins = {
  left: tr('왼쪽 액면'),
  right: tr('오른쪽 액면'),
  leftEnd: tr('왼쪽 입구'),
  rightEnd: tr('오른쪽 입구'),
  leftBend: tr('왼쪽 굽이'),
  rightBend: tr('오른쪽 굽이'),
  middle: tr('굽이 중앙'),
  bottom: tr('맨 아래'),
}
const fills = {
  white: tr('흰색'),
  '#eee': tr('아주 밝은 회색'),
  '#d9d9d9': tr('밝은 회색'),
  '#ccc': tr('연회색'),
  '#b3b3b3': tr('회색'),
  '#888': tr('진회색'),
  '#555': tr('짙은 회색'),
}

export function ManometerControls(props: ScienceProps<ManometerMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props
  const fields = controls(props),
    { num, choose, clear, set, toggle, optional } = fields
  const { flasks, tubes, bridges, guides, anchor, fs } = manometerLayout(m)
  const key = focusPart && manometerPart(m, focusPart) ? focusPart : 'scene'
  const { kind, i } = manometerPart(m, key)!
  const options: [string, string][] = [['scene', tr('전체 장치')]]
  tubes.forEach(({ tube: t }) =>
    options.push(
      ['tubes:' + t.id, tr('U자관 {0}', t.id)],
      ['left:' + t.id, tr('{0} · 왼쪽 관', t.id)],
      ['right:' + t.id, tr('{0} · 오른쪽 관', t.id)],
    ),
  )
  const ids = flasks.map(({ flask: f }): [string, string] => [f.id, vessels[f.kind] + ' ' + f.id])
  ids.forEach(([id, name]) => options.push(['flasks:' + id, name]))
  bridges.forEach(({ bridge: b }) => options.push(['bridges:' + b.id, tr('연결 꼭지 {0}', b.id)]))
  guides.forEach((_, k) => options.push(['guides:' + k, tr('보조선 {0}', (k + 1))]))
  const title = options.find(([s]) => s === key)![1]
  const ti = kind === 'tubes' || kind === 'left' || kind === 'right' ? i : 0
  const add = (type: Parameters<typeof addManometerPart>[1]) => {
    const { next, key } = addManometerPart(m, type, ti)
    selectPart(key, next)
  }
  const extras = (
    <>
      <Pick
        label={tr('장치 추가')}
        value=""
        options={[
          ['', tr('종류 선택…')],
          ['tubes', tr('U자관')],
          ['membrane', tr('반투막 U자관')],
          ...(Object.entries(vessels) as [string, string][]),
        ]}
        change={(v) => v && add(v as Parameters<typeof addManometerPart>[1])}
      />
      <div className="science-row">
        <button onClick={() => add('guides')}>
          <Plus />
          {tr('액면 차')}
        </button>
        <button disabled={ids.length < 2} onClick={() => add('bridges')}>
          <Plus />
          {tr('용기 연결')}
        </button>
      </div>
    </>
  )
  const drop = (name: string, disabled = false) => (
    <div className="science-row">
      <button
        className="remove"
        disabled={disabled}
        onClick={() => selectPart('scene', removeManometerPart(m, key))}
      >
        <Trash2 />
        {tr('{0} 삭제', name)}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        {extras}
        <Spreadsheet title={tr('관 위치와 액면 높이')} sheet={manometerSheet(m, base)} update={update} />
        <p className="science-help">
          {tr('액면은 관의 굽이가 시작되는 지점부터 위쪽으로 잰 높이입니다. 연동된 관은 한쪽을 바꾸면 반대쪽이 같은 만큼 움직입니다.')}
        </p>
      </>
    )
  const tube = tubes[ti].tube,
    tp = ['tubes', ti]
  const coupled = toggle([...tp, 'coupled'], tr('양쪽 액면 연동'))
  const level = (side: TubeSide) => {
    const { lo, hi } = levelRange(tube, side)
    const name = side === 'left' ? tr('왼쪽 액면') : tr('오른쪽 액면')
    return hi > lo ? (
      <Numeric
        key={side + lo + ':' + hi}
        name={name}
        bounds={[lo, hi, 0.1]}
        value={tube[side].level}
        change={(v) =>
          update(
            [[[...base, ...tp], setTubeLevel(tube, side, v)]],
            JSON.stringify([...base, ...tp, side, 'level']),
          )
        }
      />
    ) : (
      <p className="science-help">{tr('{0}이 관 끝에 고정되었습니다. 연동을 해제하면 움직일 수 있습니다.', name)}</p>
    )
  }
  function anchorEditor(a: TubeAnchor, p: Path, label: string) {
    const details = typeof a === 'object' && 'tube' in a
    const id = typeof a === 'string' ? a : details ? a.tube : ''
    const tube = tubes.some((t) => t.tube.id === id)
    return (
      <>
        <Pick
          label={label}
          value={id}
          options={[
            ['', tr('직접 배치')],
            ...tubes.map(({ tube: t }): [string, string] => [t.id, tr('U자관 {0}', t.id)]),
            ...ids,
          ]}
          change={(v) =>
            set(
              p,
              !v ? anchor(a) : tubes.some((t) => t.tube.id === v) ? { tube: v, at: details ? a.at : 'middle' } : v,
            )
          }
        />
        {tube && (
          <Pick
            label={tr('{0} 기준점', label)}
            value={details ? a.at : 'middle'}
            options={Object.entries(pins) as [string, string][]}
            change={(at) => set(p, details ? { ...a, at } : { tube: id, at })}
          />
        )}
        {details && (
          <details className="science-detail">
            <summary>{tr('{0} 미세 조정', label)}</summary>
            {num([...p, 'dx'], tr('가로 이동'), 0, -500, 500)}
            {num([...p, 'dy'], tr('세로 이동'), 0, -500, 500)}
          </details>
        )}
        {!id && (
          <>
            {num([...p, 'x'], label + ' X')}
            {num([...p, 'y'], label + ' Y')}
          </>
        )}
      </>
    )
  }
  const position = (p: Path) => (
    <>
      {num([...p, 'x'], tr('위치 X'))}
      {num([...p, 'y'], tr('위치 Y'))}
    </>
  )
  const valve = (p: Path) => (
    <>
      {num([...p, 'at'], tr('꼭지 위치'), 0.5, 0, 1, 0.001)}
      {toggle([...p, 'closed'], tr('닫힘'))}
    </>
  )
  function panel() {
    const p = [kind, i]
    switch (kind) {
      case 'scene':
        return (
          <>
            <p className="science-help">
              {tr('물방울을 위아래로 끌어 액면을 바꾸세요. 꼭지를 클릭해 열고 닫거나 관을 따라 끌어 옮길 수 있습니다.')}
            </p>
            {position([])}
            {num(['fontSize'], tr('기본 글자 크기'), fs, 1, 100)}
            {num(['strokeWidth'], tr('기본 선 굵기'), 1.03, 0.1, 20)}
          </>
        )
      case 'tubes':
        return (
          <>
            {coupled}
            {level('left')}
            {level('right')}
            <div className="science-row">
              <button onClick={() => selectPart('left:' + tube.id)}>{tr('왼쪽 관')}</button>
              <button onClick={() => selectPart('right:' + tube.id)}>{tr('오른쪽 관')}</button>
            </div>
            {position(p)}
            <Numeric
              name={tr('관 간격')}
              value={tube.span}
              bounds={[tube.bore + 0.1, 1000, 0.1]}
              change={(v) => set([...p, 'span'], Math.max(tube.bore + 0.01, v), true)}
            />
            <Numeric
              name={tr('관 굵기')}
              value={tube.bore}
              bounds={[0.1, Math.min(tube.span, 2 * tubes[i].ry) - 0.01, 0.1]}
              change={(v) => set([...p, 'bore'], Math.min(v, Math.min(tube.span, 2 * tubes[i].ry) - 0.01), true)}
            />
            <Toggle
              label={tr('반원 굽이')}
              checked={tube.drop == null}
              onChange={(v) => (v ? clear([...p, 'drop']) : set([...p, 'drop'], tube.span / 2))}
            />
            {tube.drop != null && num([...p, 'drop'], tr('굽이 깊이'), tube.span / 2, tube.bore / 2 + 0.01, 500)}
            <Toggle
              label={tr('반투막')}
              checked={!!tube.membrane}
              onChange={(v) => (v ? set([...p, 'membrane'], fs * 0.12) : clear([...p, 'membrane']))}
            />
            {tube.membrane && num([...p, 'membrane'], tr('막 두께'), fs * 0.12, 0.1, 50)}
            {optional([...p, 'fill'], tr('액체 색'), fills, tr('기본'))}
            {toggle([...p, 'shaded'], tr('액체 명암'))}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label={tr('관 아래 표기')}
              value={tube.label}
              fs={fs * 0.89}
              dy={fs * 1.13}
              leader
            />
            {num([...p, 'strokeWidth'], tr('선 굵기'), m.strokeWidth ?? 1.03, 0.1, 20)}
            {drop(tr('U자관'), tubes.length === 1)}
          </>
        )
      case 'left':
      case 'right': {
        const arm = tube[kind],
          path = [...tp, kind],
          link = arm.link,
          l = [...path, 'link']
        const round = link && flasks.find((f) => f.flask.id === link.flask)?.flask.kind === 'round'
        return (
          <>
            <div className="science-row">
              <button onClick={() => selectPart('tubes:' + tube.id)}>{tr('U자관 전체')}</button>
            </div>
            {coupled}
            {level(kind)}
            {num(
              [...path, 'height'],
              round ? tr('최대 액면 높이') : tr('관 높이'),
              arm.height,
              Math.max(0.1, arm.level),
              900,
            )}
            {choose([...path, 'surface'], tr('액면 모양'), { flat: tr('평면'), ellipse: tr('타원'), white: tr('흰 타원') })}
            <Toggle
              label={tr('눈금')}
              checked={!!arm.ticks}
              onChange={(v) => (v ? set([...path, 'ticks'], 10) : clear([...path, 'ticks']))}
            />
            {arm.ticks && (
              <>
                {num([...path, 'ticks'], tr('눈금 수'), 10, 1, 256, 1)}
                {num([...path, 'tickStep'], tr('눈금 간격'), arm.height / (arm.ticks + 1), 0.1, 100)}
              </>
            )}
            <OffsetFields
              fields={fields}
              p={[...path, 'label']}
              label={tr('입구 표기')}
              value={arm.label}
              fs={fs}
              dy={-fs * 0.87}
              leader
            />
            <Pick
              label={tr('연결 용기')}
              value={link?.flask ?? ''}
              options={[['', tr('연결 안 함')], ...ids]}
              change={(flask) => (flask ? set(l, { ...link, flask }) : clear(l))}
            />
            {!link ? (
              choose([...path, 'end'], tr('입구 모양'), {
                open: tr('열림'),
                flat: tr('평평한 끝'),
                cap: tr('둥근 끝'),
                rim: tr('테두리'),
              })
            ) : (
              <>
                {!round && num([...l, 'offset'], tr('마개 중심에서 X'), 0, -100, 100)}
                {num([...l, 'bend'], tr('연결관 굽이'), Math.min(13, tube.bore * 2), 0, 100)}
                {optional([...l, 'valve'], tr('꼭지 모양'), { clamp: tr('집게'), tap: tr('꼭지'), branch: tr('분기관') })}
                {link.valve && valve(l)}
                <OffsetFields
                  fields={fields}
                  p={[...l, 'label']}
                  label={tr('연결관 표기')}
                  value={link.label}
                  fs={fs * 0.84}
                  dy={fs * 1.63}
                  leader
                />
                <div className="science-row">
                  <button onClick={() => selectPart('flasks:' + link.flask)}>{tr('연결 용기 편집')}</button>
                </div>
              </>
            )}
          </>
        )
      }
      case 'flasks': {
        const { flask: f, h, neck, neckWidth, w } = flasks[i]
        return (
          <>
            {choose([...p, 'kind'], tr('용기 모양'), vessels)}
            {position(p)}
            {num([...p, 'width'], f.kind === 'cone' ? tr('밑면 너비') : tr('지름'), w, 1, 900)}
            {f.kind === 'cone' && num([...p, 'height'], tr('몸체 높이'), h, 0.1, 900)}
            {f.kind !== 'round' && (
              <>
                {num([...p, 'neck'], tr('목 길이'), neck, 0.1, 500)}
                {num([...p, 'neckWidth'], tr('목 너비'), neckWidth, 0.1, w * 0.87)}
              </>
            )}
            <OffsetFields fields={fields} p={[...p, 'gas']} label={tr('기체 표기')} value={f.gas} fs={fs} leader />
            <Toggle
              label={tr('액체 표시')}
              checked={f.level !== undefined}
              onChange={(v) => (v ? set([...p, 'level'], 0.33) : set(p, withoutLiquid(f)))}
            />
            {f.level !== undefined && (
              <>
                {num([...p, 'level'], tr('액체 비율'), 0.33, 0, 1, 0.001)}
                <OffsetFields
                  fields={fields}
                  p={[...p, 'liquid']}
                  label={tr('액체 표기')}
                  value={f.liquid}
                  fs={fs}
                  leader
                />
                {optional([...p, 'fill'], tr('액체 색'), fills, tr('기본'))}
                {toggle([...p, 'shade'], tr('명암'))}
              </>
            )}
            {f.kind === 'cone' && (
              <>
                <Toggle
                  label={tr('입자 표시')}
                  checked={!!f.particles}
                  onChange={(v) => (v ? set([...p, 'particles'], 18) : clear([...p, 'particles']))}
                />
                {f.particles && num([...p, 'particles'], tr('입자 수'), 18, 1, 256, 1)}
              </>
            )}
            <Toggle
              label={tr('깔때기')}
              checked={!!f.funnel}
              onChange={(v) =>
                v ? set([...p, 'funnel'], { height: w * 0.82, width: w * 0.37 }) : clear([...p, 'funnel'])
              }
            />
            {f.funnel && (
              <>
                {num([...p, 'funnel', 'height'], tr('깔때기 높이'), w * 0.82, 0.1, 500)}
                {num([...p, 'funnel', 'width'], tr('깔때기 너비'), w * 0.37, 0.1, 500)}
                {toggle([...p, 'funnel', 'closed'], tr('깔때기 닫힘'))}
                <OffsetFields
                  fields={fields}
                  p={[...p, 'funnel', 'label']}
                  label={tr('깔때기 표기')}
                  value={f.funnel.label}
                  fs={fs}
                  dx={fs * 1.62}
                  leader
                />
              </>
            )}
            {num([...p, 'strokeWidth'], tr('선 굵기'), f.kind === 'cone' ? 1.21 : 1.12, 0.1, 20)}
            {drop(tr('용기'))}
          </>
        )
      }
      case 'bridges': {
        const { bridge: b } = bridges[i]
        return (
          <>
            <Pick
              label={tr('첫 용기')}
              value={b.from}
              options={ids.filter(([id]) => id !== b.to)}
              change={(v) => set([...p, 'from'], v)}
            />
            <Pick
              label={tr('둘째 용기')}
              value={b.to}
              options={ids.filter(([id]) => id !== b.from)}
              change={(v) => set([...p, 'to'], v)}
            />
            {num([...p, 'width'], tr('연결관 굵기'), b.width, 0.1, 100)}
            {valve(p)}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              label={tr('꼭지 표기')}
              value={b.label}
              fs={fs * 0.86}
              dy={fs * 1.6}
              leader
            />
            {drop(tr('연결관'))}
          </>
        )
      }
      case 'guides':
        return (
          <>
            <MeasurementFields
              fields={fields}
              p={p}
              value={m.guides![i]}
              fs={fs}
              ids={ids}
              position={anchor}
              anchorEditor={anchorEditor}
            />
            {drop(tr('보조선'))}
          </>
        )
    }
  }
  return (
    <>
      <Section name={tr('U자관과 압력계')}>
        <Pick label={tr('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        {extras}
      </Section>
      <Section key={key} name={title}>
        {panel()}
      </Section>
    </>
  )
}

function withoutLiquid(f: PressureFlask) {
  const next = { ...f }
  delete next.liquid
  delete next.level
  return next
}
