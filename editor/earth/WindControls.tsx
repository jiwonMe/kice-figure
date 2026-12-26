import { t } from '../../src/i18n/index'
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { WindFieldMark } from '../../src/earth/wind-types'
import { windLayout } from '../../src/earth/wind-geometry'
import { editWindCell, removeWindPart, resizeWind, windMode, windPart, windSheet } from '../../src/earth/wind-edit'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

export function WindControls(props: ScienceProps<WindFieldMark>) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const {
    rows,
    cols,
    height,
    barb,
    scale,
    anchor,
    staff,
    radius,
    feather,
    featherPitch,
    featherAngle,
    barbUnit,
    divisions,
    reference,
    headSize,
    headWidth,
    sw,
    fs,
  } = windLayout(m)
  const { kind, r, c } = windPart(m, focusPart ?? 'diagram') ?? { kind: 'diagram', r: 0, c: 0 }
  const [page, setPage] = useState(0)
  const f = controls(props),
    { num, set, change, clear } = f
  const cell = (row: number, col: number) => 'cell:' + row + ':' + col
  if (dataTab) {
    const n = Math.ceil((rows * cols) / 250),
      index = Math.min(n - 1, page)
    return (
      <>
        {n > 1 && (
          <Pick
            label={t('관측 지점 범위')}
            options={Array.from({ length: n }, (_, i) => [
              String(i),
              i * 250 + 1 + ' – ' + Math.min(rows * cols, (i + 1) * 250),
            ])}
            value={String(index)}
            change={(v) => setPage(+v)}
          />
        )}
        <p className="science-help">
          {t('오른쪽은 0°, 위는 90°입니다. 방향과 세기를 모두 지우면 빈칸이 됩니다. 운량은 0부터 1까지 입력합니다.')}
        </p>
        <Spreadsheet title={t('관측 자료')} key={index} sheet={windSheet(m, base, index * 250)} update={update} />
      </>
    )
  }
  const options: [string, string][] = [
    ['diagram', t('관측 격자')],
    [cell(r, c), t('관측 지점')],
  ]
  if (reference) options.push(['reference', t('기준 화살표')])
  const sample = m.samples[r][c]
  function edit(k: number, name: string, lo: number, hi: number, step = 0.1) {
    return (
      <Numeric
        name={name}
        value={sample?.[k] ?? 0}
        bounds={[lo, hi, step]}
        change={(v) => set(['samples', r, c], editWindCell(sample, k, v), true)}
      />
    )
  }
  function resize(row: boolean, add: number) {
    const x = rows + (row ? add : 0),
      y = cols + (row ? 0 : add)
    const disabled = x < 1 || y < 1 || x * y > 8192 || x > 256 || y > 256
    return (
      <button disabled={disabled} className={add > 0 ? '' : 'remove'} onClick={() => change(resizeWind(m, x, y))}>
        {add > 0 ? <Plus /> : <Trash2 />}
        {add > 0 ? (row ? t('행 추가') : t('열 추가')) : row ? t('끝 행 삭제') : t('끝 열 삭제')}
      </button>
    )
  }
  return (
    <Section name={t('바람과 해류 관측')}>
      <Pick label={t('편집 대상')} value={kind === 'cell' ? cell(r, c) : kind} options={options} change={selectPart} />
      {kind === 'cell' ? (
        <>
          <Pick
            label={t('관측 행')}
            value={String(r)}
            options={Array.from({ length: rows }, (_, i) => [String(i), t('{0}행', i + 1)])}
            change={(v) => selectPart(cell(+v, c))}
          />
          <Pick
            label={t('관측 열')}
            value={String(c)}
            options={Array.from({ length: cols }, (_, i) => [String(i), t('{0}열', i + 1)])}
            change={(v) => selectPart(cell(r, +v))}
          />
          {sample ? (
            <>
              {edit(0, barb ? t('깃대 방향 °') : t('흐르는 방향 °'), -360, 360)}
              {edit(1, barb ? t('풍속') : t('세기'), 0, barb ? barbUnit * 32 : 5000, barb ? barbUnit / divisions : 0.1)}
              {barb && edit(2, t('운량'), 0, 1, 0.025)}
              {edit(3, t('가로 보정'), -500, 500)}
              {edit(4, t('세로 보정'), -500, 500)}
              <div className="science-row">
                <button onClick={() => set(['samples', r, c], sample.slice(0, 3))}>{t('격자에 맞춤')}</button>
                <button className="remove" onClick={() => change(removeWindPart(m, cell(r, c)))}>
                  <Trash2 />
                  {t('비우기')}
                </button>
              </div>
            </>
          ) : (
            <div className="science-row">
              <button onClick={() => set(['samples', r, c], [0, barb ? barbUnit : 5])}>
                <Plus />
                {t('관측값 추가')}
              </button>
            </div>
          )}
          <p className="science-help">
            {t('오른쪽 0°, 위 90°. Shift로 15°씩 회전합니다. 가운데 십자선을 끌면 이 지점만 이동합니다.')}
          </p>
        </>
      ) : kind === 'reference' && reference ? (
        <>
          {num(['reference', 'speed'], t('기준 세기'), 10, 0.01, 5000)}
          {num(['reference', 'x'], t('가로 위치'))}
          {num(['reference', 'y'], t('세로 위치'))}
          <OffsetFields
            fields={f}
            label={t('기준값 표기')}
            p={['reference', 'label']}
            value={reference.item.label}
            fs={fs}
            dx={fs * 1.7}
          />
        </>
      ) : (
        <>
          <Pick
            label={t('관측 기호')}
            value={m.mode ?? 'arrow'}
            options={[
              ['arrow', t('흐르는 방향 화살표')],
              ['barb', t('불어오는 방향 바람깃')],
            ]}
            change={(v) => change(windMode(m, v as 'arrow' | 'barb'))}
          />
          <p className="science-help">
            {barb
              ? t('깃대 끝을 돌려 풍향을 조절합니다. 선택한 지점에서 깃 손잡이를 안쪽으로 끌면 짧은 깃 하나씩 늘어납니다.')
              : t('화살촉을 끌어 방향과 세기를 조절합니다. 기준 화살촉을 끌면 전체 길이 배율이 달라집니다.')}
          </p>
          {barb ? (
            <>
              {num(['staff'], t('깃대 길이'), staff, 0.2, 500)}
              {num(['radius'], t('운량 원 반지름'), radius, 0.1, 200)}
              {num(['barbUnit'], t('긴 깃 한 개의 풍속'), barbUnit, 0.01, 500)}
              {num(['divisions'], t('긴 깃 하나에 해당하는 짧은 깃 수'), divisions, 2, 10, 1)}
              {num(['feather'], t('깃 길이'), feather, 0.1, 500)}
              {num(['featherPitch'], t('깃 간격'), featherPitch, 0.1, 200)}
              {num(['featherAngle'], t('깃 기울기 °'), featherAngle, -180, 180)}
            </>
          ) : (
            <>
              {num(['scale'], t('세기 배율'), scale, 0.01, 1000, 0.01)}
              {num(['anchor'], t('관측점 위치'), anchor, 0, 1, 0.01)}
              {num(['headSize'], t('화살촉 길이'), headSize, 0.1, 100)}
              {num(['headWidth'], t('화살촉 너비'), headWidth, 0.1, 100)}
              <Toggle
                label={t('기준 화살표')}
                checked={!!reference}
                onChange={(v) =>
                  v
                    ? set(['reference'], { x: 0, y: height + fs * 2, speed: 10, label: { text: '10 m/s' } })
                    : clear(['reference'])
                }
              />
            </>
          )}
          {num(['strokeWidth'], t('선 굵기'), sw, 0.05, 12, 0.05)}
          <p className="science-help">
            {t('{0}행 × {1}열 · 데이터 탭에서 관측값을 한 번에 붙여넣을 수 있습니다.', rows, cols)}
          </p>
          {cols > 1 && num(['pitchX'], t('열 간격'), m.pitchX, 0.1, 2000)}
          {rows > 1 && num(['pitchY'], t('행 간격'), m.pitchY, 0.1, 2000)}
          <div className="science-row">
            {resize(true, 1)}
            {resize(true, -1)}
          </div>
          <div className="science-row">
            {resize(false, 1)}
            {resize(false, -1)}
          </div>
        </>
      )}
      {kind !== 'diagram' && (
        <div className="science-row">
          <button onClick={() => selectPart('diagram')}>{t('관측 격자 편집')}</button>
        </div>
      )}
    </Section>
  )
}
