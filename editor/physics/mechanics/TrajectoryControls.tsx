import { localizedSheet } from '../localized-sheet'
import { t } from '../../../src/i18n/index'
import { round } from '../../model'
import { useState } from 'react'
import { Toggle } from '../../properties/DialFields'
import { ArrowUpRight, CircleDot, CopyPlus, Trash2, Waypoints } from 'lucide-react'
import { trajectoryLayout } from '../../../src/physics/mechanics/trajectory-geometry'
import {
  trajectoryPart,
  removeTrajectoryPart,
  addTimePoint,
  applyPointStyle,
  addArc,
  setArcMode,
  trajectorySheet,
  sampleTimes,
  symbolNames,
  moveArcEndpoint,
} from '../../../src/physics/mechanics/trajectory-edit'
import type { TrajectoryMark, TrajectoryArc, TrajectorySymbol } from '../../../src/physics/mechanics/trajectory-types'
import { Section, Numeric } from '../../properties/PropertyControls'
import { Pick, controls, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { Spreadsheet } from '../../charts/Spreadsheet'

const modeLabels: [string, string][] = [
  ['free', t('자유 곡선')],
  ['circular', t('원호 운동')],
  ['levelStart', t('수평으로 출발')],
  ['levelEnd', t('수평으로 도착')],
  ['verticalStart', t('수직으로 출발')],
  ['verticalEnd', t('수직으로 도착')],
  ['verticalToLevel', t('수직 출발 → 수평 도착')],
  ['levelToVertical', t('수평 출발 → 수직 도착')],
  ['straight', t('직선 운동')],
]
export function TrajectoryControls(props: ScienceProps<TrajectoryMark>) {
  const { mark: m, update, base, dataTab, selectPart, focusPart } = props
  const fields = controls(props),
    { num, choose, text, set, clear, change } = fields
  const [spacing, spaceBy] = useState<'time' | 'distance'>('time')
  const [steps, count] = useState(5)
  const [symbol, pickSymbol] = useState<TrajectorySymbol>('ghost')
  const { points, curves, fs, sw, defaultRadius } = trajectoryLayout(m)
  const key = focusPart && trajectoryPart(m, focusPart) ? focusPart : 'motion'
  const { kind, i, j } = trajectoryPart(m, key)!
  const { arc, peak, rise, sway, fixedRise, fixedSway } = curves[i],
    path = ['arcs', i],
    focus = 'arcs:' + arc.id
  const pos = points[j],
    p = pos?.p,
    q = ['points', j],
    v = [...q, 'vector']
  const items: [string, string][] = [['motion', t('전체')]]
  for (const { arc: a } of curves) {
    items.push(['arcs:' + a.id, t('{0} 경로', a.id)])
    for (const s of points.filter((s) => s.p.arc === a.id)) {
      const label =
        s.i +
        1 +
        ' · ' +
        (s.p.label?.text || t(symbolNames[s.kind])) +
        ' · ' +
        (s.p.at === 'peak' ? t('최고점') : +(s.time * 100).toFixed(2) + '%')
      items.push(['points:' + s.i, label])
      if (s.arrow) items.push(['vectors:' + s.i, t('{0} · 속도 {1}', s.i + 1, (s.p.vector?.label?.text ?? ''))])
    }
  }
  if (dataTab)
    return (
      <>
        <Spreadsheet title={t('시각별 위치와 속도')} sheet={localizedSheet(trajectorySheet(m, base))} update={update} />
        <p className="science-help">
          {t('시간은 0~100% 또는 ‘최고점’으로 입력합니다. 속도 길이에 음수를 입력하면 화살표가 반대를 향합니다.')}
        </p>
      </>
    )
  const apply = ({ key, mark }: { key: string; mark: TrajectoryMark }) => selectPart(key, mark)
  const body = (at: 0 | 1 | 'peak') => apply(addTimePoint(m, arc.id, at, at === 'peak' ? 'dot' : 'ball'))
  const duplicate = () => apply(addArc(m, { ...setArcMode(arc, 'free'), rise: rise ? rise * 0.55 : fs * 2, sway }))
  const sweep = arc.sweep ?? 180
  const sign = sweep < 0 ? -1 : 1
  const turn = (degrees: number) => set([...path, 'sweep'], degrees)
  const complete = () => apply(addArc(m, { ...arc, start: arc.end, end: arc.start, sweep: sign * 360 - sweep }))
  const link = (end: 'start' | 'end', axis: 'x' | 'y', name: string) => (
    <Numeric
      name={name}
      value={arc[end][axis]}
      bounds={[-8000, 8000, 0.1]}
      change={(v, k) => update([[base, moveArcEndpoint(m, i, end, { ...arc[end], [axis]: v })]], k)}
    />
  )
  const dashFields = (onPoint: boolean) => {
    const target = onPoint ? p : arc
    const fallback = onPoint ? [fs * 0.13, fs * 0.105] : [fs * 0.18, fs * 0.14]
    const dash = target.dash ?? fallback
    const names = onPoint ? [t('윤곽선 길이'), t('윤곽선 공백')] : [t('선 길이'), t('간격')]
    const pathKey = [...base, ...(onPoint ? q : path), 'dash']
    return (
      <details className="science-detail">
        <summary>{onPoint ? t('윤곽선 점선 간격') : t('점선 간격')}</summary>
        {dash.map((n, k) => (
          <Numeric
            key={k}
            name={names[k] ?? t('길이 {0}', (k + 1))}
            value={n}
            bounds={[0.1, 160, 0.1]}
            change={(v, key) => {
              const next = dash.slice()
              next[k] = v
              update([[pathKey, next]], key)
            }}
          />
        ))}
      </details>
    )
  }
  const vector = pos?.arrow
  return (
    <>
      <Section name={t('포물선과 운동 경로')}>
        <Pick label={t('편집 대상')} options={items} value={key} change={(v) => selectPart(v)} />
        {kind === 'motion' && (
          <>
            {num(['x'], t('기준 X'), 0, -8000, 8000)}
            {num(['y'], t('기준 Y'), 0, -8000, 8000)}
            {num(['fontSize'], t('기본 글자 크기'), fs, 1, 200)}
            {num(['strokeWidth'], t('기본 굵기'), sw, 0.05, 20)}
          </>
        )}
      </Section>
      {pos && (
        <>
          <Section name={t('위치 {0}', (j + 1))} key={'p' + j}>
            {curves.length > 1 && (
              <Pick
                label={t('소속 경로')}
                value={p.arc}
                options={curves.map((c) => [c.arc.id, t('{0} 경로', c.arc.id)])}
                change={(v) => set([...q, 'arc'], v)}
              />
            )}
            <Toggle
              label={t('최고점 따라가기')}
              checked={p.at === 'peak'}
              onChange={(v) => set([...q, 'at'], v ? 'peak' : pos.time)}
            />
            {p.at !== 'peak' && (
              <Numeric
                name={t('시간 (%)')}
                value={pos.time * 100}
                bounds={[0, 100, 0.01]}
                change={(v, k) => update([[[...base, ...q, 'at'], v / 100]], k)}
              />
            )}
            <Pick
              label={t('물체 모양')}
              value={pos.kind}
              options={Object.entries(symbolNames).map(([k, v]): [string, string] => [k, t(v)])}
              change={(value) => {
                const next = { ...p, kind: value as TrajectorySymbol }
                if (!['ball', 'ghost', 'outline'].includes(next.kind)) delete next.contact
                if (next.kind !== 'ghost') delete next.dash
                if (next.kind !== 'direction') delete next.reverse
                if (next.kind === 'direction' || pos.kind === 'direction') {
                  delete next.fill
                  delete next.center
                  delete next.radius
                  delete next.strokeWidth
                }
                set(q, next)
              }}
            />
            {pos.kind === 'direction' ? (
              <>
                <Numeric
                  name={t('방향 표시 길이')}
                  value={pos.radius * 2}
                  bounds={[1, 300, 0.1]}
                  change={(n, key) => update([[[...base, ...q, 'radius'], n / 2]], key)}
                />
                {text([...q, 'fill'], t('방향 표시 색상'), '#000000')}
                <div className="science-row">
                  <button onClick={() => set([...q, 'reverse'], !p.reverse)}>{t('진행 방향 반전')}</button>
                </div>
              </>
            ) : (
              pos.kind !== 'none' && (
                <>
                  {num([...q, 'radius'], t('반지름'), defaultRadius(pos.kind), 0.2, 180)}
                  {pos.kind !== 'dot' && (
                    <>
                      <Pick
                        label={t('경로에 맞출 곳')}
                        value={p.contact?.rim ? 'rim' : p.contact ? 'contact' : 'center'}
                        options={[
                          ['center', t('공의 중심')],
                          ['contact', t('공의 접점')],
                          ['rim', t('공의 중심 + 둘레점')],
                        ]}
                        change={(mode) =>
                          mode === 'center'
                            ? clear([...q, 'contact'])
                            : set([...q, 'contact'], {
                                angle: mode === 'rim' ? -90 : 90,
                                dot: p.contact?.dot ?? round(pos.radius * 0.4),
                                ...(mode === 'rim' && { rim: true }),
                              })
                        }
                      />
                      {p.contact && (
                        <>
                          <Toggle
                            label={t('경로를 따라 회전')}
                            checked={!!p.contact.relative}
                            onChange={(on) =>
                              set([...q, 'contact'], {
                                ...p.contact,
                                relative: on,
                                angle: on ? (p.contact?.rim ? -90 : 90) : round(pos.contact?.angle ?? 0),
                              })
                            }
                          />
                          {num(
                            [...q, 'contact', 'angle'],
                            p.contact.relative
                              ? t('접선 기준 (°)')
                              : p.contact.rim
                                ? t('둘레점 방향 (°)')
                                : t('접점 방향 (°)'),
                            90,
                            -360,
                            360,
                          )}
                          <div className="science-row">
                            {p.contact.relative ? (
                              <>
                                <button onClick={() => set([...q, 'contact', 'angle'], 90)}>{t('왼쪽 수직')}</button>
                                <button onClick={() => set([...q, 'contact', 'angle'], -90)}>{t('오른쪽 수직')}</button>
                              </>
                            ) : (
                              (
                                [
                                  [t('위'), 90],
                                  [t('아래'), -90],
                                  [t('왼쪽'), 180],
                                  [t('오른쪽'), 0],
                                ] as const
                              ).map(([label, angle]) => (
                                <button
                                  key={label}
                                  aria-label={
                                    p.contact?.rim ? t('공 {0}에 점 놓기', label) : t('접점 {0}에 공 놓기', label)
                                  }
                                  onClick={() => set([...q, 'contact', 'angle'], angle)}
                                >
                                  {label}
                                </button>
                              ))
                            )}
                          </div>
                          <Toggle
                            label={p.contact.rim ? t('둘레점 표시') : t('접점 표시')}
                            checked={!!p.contact.dot}
                            onChange={(yes) =>
                              yes
                                ? set([...q, 'contact', 'dot'], round(pos.radius * 0.4))
                                : clear([...q, 'contact', 'dot'])
                            }
                          />
                          {p.contact.dot != null &&
                            num(
                              [...q, 'contact', 'dot'],
                              p.contact.rim ? t('둘레점 반지름') : t('접점 반지름'),
                              2,
                              0.1,
                              80,
                            )}
                        </>
                      )}
                    </>
                  )}
                  {num([...q, 'strokeWidth'], t('윤곽선 굵기'), pos.kind === 'dot' ? 0 : sw, 0, 18)}
                  {(pos.kind === 'ghost' || p.dash) && dashFields(true)}
                  {text(
                    [...q, 'fill'],
                    t('면 색상'),
                    pos.kind === 'dot' ? '#000000' : pos.kind === 'ball' ? '#e5e5e5' : '#ffffff',
                  )}
                  <Toggle
                    label={t('중심점')}
                    checked={!!p.center}
                    onChange={(v) => (v ? set([...q, 'center'], pos.radius * 0.32) : clear([...q, 'center']))}
                  />
                  {!!p.center && num([...q, 'center'], t('중심점 반지름'), 2, 0.1, 80)}
                </>
              )
            )}
            {pos.kind !== 'none' && points.some((other) => other.i !== j && other.kind === pos.kind) && (
              <div className="science-row">
                <button
                  onClick={() => change(applyPointStyle(m, j))}
                  data-ui-hint="" aria-description={t('라벨과 속도는 남기고 크기, 색, 윤곽선을 복사합니다.')}
                >
                  <CopyPlus />
                  {t('같은 모양 {0}개에 스타일 적용', points.filter((v) => v.kind === pos.kind).length)}
                </button>
              </div>
            )}
            <OffsetFields
              fields={fields}
              p={[...q, 'label']}
              label={t('위치 표기')}
              value={p.label}
              fs={fs}
              dy={pos.labelDy}
            />
            <div className="science-row">
              {!vector && (
                <button
                  onClick={() =>
                    selectPart('vectors:' + j, {
                      ...m,
                      points: m.points!.map((v, k) => (k === j ? { ...v, vector: { length: fs * 1.6 } } : v)),
                    })
                  }
                >
                  <ArrowUpRight />
                  {t('속도 추가')}
                </button>
              )}
              <button className="remove" onClick={() => selectPart(focus, removeTrajectoryPart(m, 'points:' + j))}>
                <Trash2 />
                {t('위치 삭제')}
              </button>
            </div>
          </Section>
          {vector && (
            <Section name={t('속도 화살표')} key={'v' + j}>
              <Toggle
                label={t('경로의 접선 방향')}
                checked={vector.v.angle === undefined}
                onChange={(a) => (a ? clear([...v, 'angle']) : set([...v, 'angle'], pos.phi))}
              />
              {vector.v.angle !== undefined && num([...v, 'angle'], t('각도 °'), pos.phi, -360, 360)}
              {num([...v, 'length'], t('화살표 길이'), fs * 1.65, -2000, 2000)}
              {num([...v, 'gap'], t('물체와 간격'), pos.radius ? fs * 0.1 : 0, -200, 200)}
              {num([...v, 'strokeWidth'], t('화살표 굵기'), vector.strokeWidth, 0.05, 20)}
              <details className="science-detail">
                <summary>{t('화살촉')}</summary>
                {num([...v, 'headLength'], t('화살촉 길이'), vector.headLength, 1, 60)}
                {num([...v, 'headWidth'], t('화살촉 너비'), vector.headWidth, 1, 60)}
              </details>
              <OffsetFields
                fields={fields}
                p={[...v, 'label']}
                label={t('속도 표기')}
                value={vector.v.label}
                fs={fs}
                dy={-fs * 0.8}
              />
              <div className="science-row">
                <button onClick={() => set([...v, 'length'], -vector.v.length)}>{t('방향 반전')}</button>
                <button
                  className="remove"
                  onClick={() => selectPart('points:' + j, removeTrajectoryPart(m, 'vectors:' + j))}
                >
                  <Trash2 />
                  {t('속도 삭제')}
                </button>
              </div>
            </Section>
          )}
        </>
      )}
      <Section name={t('{0} 경로', arc.id)} key={arc.id + kind}>
        <Pick
          label={t('경로 모양')}
          value={arc.mode ?? 'free'}
          options={modeLabels}
          change={(v) => set(path, setArcMode(arc, v as NonNullable<TrajectoryArc['mode']>))}
        />
        {arc.mode === 'circular' && (
          <>
            {num([...path, 'sweep'], t('중심각 (°)'), sweep, -359, 359)}
            <div className="science-row">
              <button onClick={() => turn(sign * 90)}>{t('¼원')}</button>
              <button onClick={() => turn(sign * 180)}>{t('반원')}</button>
              <button onClick={() => turn(-sweep)}>{t('방향 반전')}</button>
            </div>
            <div className="science-row">
              <button disabled={Math.abs(sweep) < 1 || !curves[i].circle} onClick={complete}>
                <CircleDot />
                {t('나머지 원호 추가')}
              </button>
            </div>
          </>
        )}
        {fixedRise === undefined && num([...path, 'rise'], t('중간 높이'), rise, -8000, 8000)}
        {fixedSway === undefined && num([...path, 'sway'], t('좌우 휨'), sway, -8000, 8000)}
        <details className="science-detail">
          <summary>{t('시작점과 끝점')}</summary>
          {link('start', 'x', t('시작 X'))}
          {link('start', 'y', t('시작 Y'))}
          {link('end', 'x', t('끝 X'))}
          {link('end', 'y', t('끝 Y'))}
        </details>
        {choose([...path, 'line'], t('선 모양'), { dashed: t('점선'), solid: t('실선'), hidden: t('숨김') })}
        {arc.line !== 'hidden' && (
          <>
            {num([...path, 'strokeWidth'], t('경로 굵기'), sw, 0.05, 20)}
            {text([...path, 'stroke'], t('경로 색상'), '#000000')}
            {(!arc.line || arc.line === 'dashed') && dashFields(false)}
          </>
        )}
        <div className="science-row">
          <button onClick={() => body(0)}>
            <CircleDot />
            {t('출발')}
          </button>
          <button onClick={() => body('peak')} disabled={peak === 0 || peak === 1}>
            {t('최고점')}
          </button>
          <button onClick={() => body(1)}>{t('도착')}</button>
        </div>
        <div className="science-row">
          <button onClick={duplicate}>
            <CopyPlus />
            {t('같은 양 끝으로 복제')}
          </button>
          {m.arcs.length > 1 && (
            <button className="remove" onClick={() => selectPart('motion', removeTrajectoryPart(m, focus))}>
              <Trash2 />
              {t('경로 삭제')}
            </button>
          )}
        </div>
        <p className="science-help">
          {arc.mode === 'circular'
            ? t('가운데 원호 손잡이를 끌면 중심각이 바뀝니다. Shift를 누르면 15°씩 움직입니다. 양수는 반시계 방향입니다.')
            : fixedRise !== undefined && fixedSway !== undefined
              ? t('끝점을 움직여도 경로의 모양이 유지됩니다. 가운데를 끌면 자유 곡선으로 바뀝니다.')
              : fixedRise !== undefined
                ? t('가운데 화살표를 좌우로 끌어 휨을 조절하세요. Ctrl/⌘을 누르면 방향 고정이 풀립니다.')
                : t('가운데 화살표로 높이를 조절합니다. Ctrl/⌘과 함께 끌면 좌우로도 휘어집니다.')}
        </p>
      </Section>
      <Section name={t('경로 나누기')}>
        <Pick
          label={t('간격 기준')}
          options={[
            ['time', t('같은 시간')],
            ['distance', t('같은 거리')],
          ]}
          value={spacing}
          change={(v) => spaceBy(v as 'time' | 'distance')}
        />
        <Numeric
          name={spacing === 'time' ? t('시간 구간 수') : t('거리 구간 수')}
          value={steps}
          bounds={[1, 60, 1]}
          change={(v) => count(Math.round(v))}
        />
        <Pick
          label={t('표시 모양')}
          options={Object.entries(symbolNames).filter(([k]) => k !== 'none').map(([k, v]): [string, string] => [k, t(v)])}
          value={symbol}
          change={(v) => pickSymbol(v as TrajectorySymbol)}
        />
        <div className="science-row">
          <button onClick={() => change(sampleTimes(m, arc.id, steps, symbol, spacing))}>
            <Waypoints />
            {t('{0}등분 위치 추가', steps)}
          </button>
        </div>
        <p className="science-help">
          {t('양 끝을 포함해 {0}곳에 놓습니다. 같은 위치와 이어진 끝점의 기존 표시는 유지합니다.', steps + 1)}
        </p>
      </Section>
    </>
  )
}
