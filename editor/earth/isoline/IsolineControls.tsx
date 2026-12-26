import { t } from '../../../src/i18n/index'
import {
  Circle,
  CircleDot,
  CopyPlus,
  Compass,
  MapPin,
  Unlink2,
  Plus,
  Ruler,
  Spline,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react'
import { SurveySize, SurveyScaleBar } from './SurveyScale'
import { SurveyPosition, SurveySource } from './SurveyPosition'
import { AreaList, StudyAreaControls } from './StudyAreaControls'
import { ObservationButton } from './ObservationDialog'
import { controls, Pick, type ScienceProps } from '../../properties/ScienceFields'
import { Numeric, Section } from '../../properties/PropertyControls'
import { Toggle } from '../../properties/DialFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { Spreadsheet } from '../../charts/Spreadsheet'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { fieldLayout } from './cachedLayout'
import { labelsOf } from '../../../src/earth/isoline/layout'
import {
  addContourSite,
  addContourValue,
  changeKnot,
  duplicateContours,
  insertContourPoint,
  isoLine,
  isoSite,
  isoValue,
  isolinePart,
  newContour,
  removeIsolinePart,
  replaceLine,
  type FieldEdit,
} from '../../../src/earth/isoline/edit'
import {
  setNorth,
  setScale,
  dashDefaults,
  hatchDefaults,
  bindContourSite,
} from '../../../src/earth/isoline/actions'
import { knotSheet, lineSheet } from '../../../src/earth/isoline/sheets'
import type { Path } from '../../model'

export function IsolineControls(props: ScienceProps<Field>) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const fields = controls(props),
    { num, text, set, toggle, choose, change, clear } = fields
  const part = isolinePart(m, focusPart)
  const g = fieldLayout(m),
    fs = g.fs
  const i = part && 'q' in part ? part.i : -1
  const current = g.lines[i]
  const open = ({ next, key }: FieldEdit) => selectPart(key, next)
  const perc = (name: string, key: Path, value: number, write?: (v: number) => void) => (
    <Numeric
      name={name}
      value={+(value * 100).toFixed(3)}
      bounds={[0, 100, 0.1]}
      change={(v) => (write ? write(v / 100) : set(key, +(v / 100).toFixed(6), true))}
    />
  )
  const list = (
    <Section name={t('등치선 · {0}', g.lines.length)}>
      <div className="science-row">
        <ObservationButton m={m} save={open} />
      </div>
      {m.grid?.geo && <SurveySource grid={m.grid} />}
      <div className="iso-list" role="group" aria-label={t('등치선 목록')}>
        {m.lines.map((l, k) => (
          <button
            key={l.id}
            onClick={() => selectPart(isoLine(k))}
            aria-pressed={k === i}
            aria-label={t('{0}번 등치선 {1}', k + 1, (l.value || t('수치 없음')))}
          >
            <span>{k + 1}</span>
            <svg width={30} height={17} viewBox="0 0 30 17" fill="none" aria-hidden="true">
              <path
                d={l.closed ? 'M3,9C3,-1 28,1 27,8S3,18 3,9Z' : 'M1,12 Q8,0 15,8 T29,4'}
                strokeDasharray={l.dash ? '3 2' : undefined}
                stroke="currentColor"
                strokeWidth={Math.max(0.7, Math.min(2.8, g.lines[k].sw))}
              />
              {l.hachures && <path stroke="currentColor" d="M9 4l2 3 M16 3v3 M23 4l-2 3" />}
            </svg>
            <strong>{l.value || t('수치 없음')}</strong>
            <small>{t('{0}점', l.knots.length)}</small>
          </button>
        ))}
      </div>
      <div className="science-row">
        <button onClick={() => open(newContour(m))}>
          <Spline />
          {t('곡선')}
        </button>
        <button onClick={() => open(newContour(m, true))}>
          <Circle />
          {t('고리')}
        </button>
        <button
          onClick={() =>
            open(
              addContourSite(m, current ? { line: current.q.id, at: 0.45 } : { x: m.width / 2, y: m.height / 2 }),
            )
          }
        >
          <MapPin />
          {t('지점')}
        </button>
      </div>
    </Section>
  )
  if (dataTab)
    return (
      <>
        {list}
        {g.lines.length > 0 && (
          <Section name={t('수치와 굵기')}>
            <p className="science-help">
              {t('위치는 선을 따라 잰 거리입니다. 20, 80을 입력하면 두 곳에 표시합니다. 빈칸은 수치를 숨깁니다.')}
            </p>
            <Spreadsheet title={t('등치선 자료')} sheet={lineSheet(m, base)} update={update} />
          </Section>
        )}
        {current && (
          <Section name={t('{0}번 선 · 제어점', i + 1)}>
            <p className="science-help">{t('왼쪽 위가 (0, 0)입니다. 가로와 세로 좌표를 순서대로 붙여 넣으세요.')}</p>
            <Spreadsheet title={t('등치선 제어점 좌표')} sheet={knotSheet(m, i, base)} update={update} />
          </Section>
        )}
      </>
    )
  function remove(key: string, focus = '') {
    const next = removeIsolinePart(m, key)
    if (next) selectPart(focus, next)
  }
  const partFields = () => {
    if (!part) return null
    if (part.kind === 'isoArea') return <StudyAreaControls {...props} />
    if (part.kind === 'isoNorth' && m.north) {
      const n = m.north
      return (
        <Section name={t('방위표')}>
          {num(['north', 'angle'], t('방위각 (°)'), 0, -360, 360, 0.5)}
          {num(['north', 'height'], t('방위표 높이'), 35, 1)}
          {num(['north', 'width'], t('가로획 너비'), n.height * 0.55, 1)}
          {num(['north', 'strokeWidth'], t('방위표 굵기'), g.sw, 0.1, 25)}
          {toggle(['north', 'boxed'], t('방위표 바탕'))}
          {n.boxed && num(['north', 'paddingX'], t('좌우 여백'), n.height * 0.08, 0)}
          {num(['north', 'x'], t('방위표 X'))}
          {num(['north', 'y'], t('방위표 Y'))}
        </Section>
      )
    }
    if (part.kind === 'isoScale' && g.bar)
      return (
        <Section name={t('축척 막대')}>
          {text(['scaleBar', 'text'], t('거리와 단위'))}
          {m.grid?.geo ? <SurveyScaleBar m={m} change={change} /> : num(['scaleBar', 'width'], t('막대 길이'), 60, 1)}
          {choose(['scaleBar', 'style'], t('모양'), { bar: t('한 줄'), split: t('두 칸') })}
          {toggle(['scaleBar', 'below'], t('숫자를 아래로'))}
          {toggle(['scaleBar', 'hideZero'], t('0 생략'))}
          {toggle(['scaleBar', 'alignValue'], t('숫자 기준 정렬'), g.bar.style === 'split')}
          {toggle(['scaleBar', 'boxed'], t('축척 바탕'))}
          {num(['scaleBar', 'fontSize'], t('축척 글자'), fs * 0.8, 1, 320)}
          {num(['scaleBar', 'strokeWidth'], t('막대 굵기'), (g.bar.fontSize ?? fs * 0.8) * 0.09, 0.1, 30)}
          {num(['scaleBar', 'x'], t('시작 X'))}
          {num(['scaleBar', 'y'], t('시작 Y'))}
        </Section>
      )
    if (part.kind === 'isoSite') {
      const { s, i: k } = part,
        pos = s.position,
        where = ['stations', k],
        bound = 'line' in pos
      return (
        <Section name={t('관측 지점 · {0}', s.id)}>
          <Pick
            label={t('연결된 선')}
            value={bound ? pos.line : ''}
            options={[
              ['', t('자유 이동')],
              ...m.lines.map((l, j): [string, string] => [l.id, t('{0}번 · {1}', j + 1, (l.value || t('수치 없음')))]),
            ]}
            change={(id) => change(bindContourSite(m, k, id))}
          />
          {bound ? (
            perc(t('선 위 위치 %'), [...where, 'position', 'at'], pos.at)
          ) : (
            <>
              {num([...where, 'position', 'x'], t('지점 X'), 0, -5000, 5000)}
              {num([...where, 'position', 'y'], t('지점 Y'), 0, -5000, 5000)}
            </>
          )}
          <SurveyPosition
            m={m}
            point={g.sites[k]}
            move={bound ? undefined : (p) => set([...where, 'position'], { x: p.x, y: p.y }, true)}
          />
          {choose([...where, 'symbol'], t('지점 기호'), { dot: t('관측점'), summit: t('봉우리') })}
          {num([...where, 'radius'], t('점 반지름'), fs * 0.18, 0, 80)}
          <OffsetFields
            fields={fields}
            p={[...where, 'label']}
            value={s.label}
            label={t('지점 이름')}
            fs={fs}
            dy={-fs * 0.9}
            leader
            circle
          />
          <div className="science-row">
            {bound ? (
              <button onClick={() => selectPart(isoLine(m.lines.findIndex((l) => l.id === pos.line)))}>
                {t('연결된 선 선택')}
              </button>
            ) : (
              <button disabled={!m.lines.length} onClick={() => change(bindContourSite(m, k, '*'))}>
                {t('가까운 선에 연결')}
              </button>
            )}
            <button className="remove" onClick={() => remove(isoSite(k))}>
              <Trash2 />
              {t('지점 삭제')}
            </button>
          </div>
        </Section>
      )
    }
    if (!('q' in part) || !current) return null
    const { q, j } = part,
      l = ['lines', i],
      labels = labelsOf(q),
      index = part.kind === 'isoLabel' ? j : 0
    const fraction = labels[index]
    const p = [...l, 'knots', j]
    return (
      <>
        {part.kind === 'isoNode' && (
          <Section name={t('{0}번 선 · {1}번 제어점', i + 1, (j + 1))}>
            {num([...p, 'x'], t('점 X'), 0, -5000, 5000)}
            {num([...p, 'y'], t('점 Y'), 0, -5000, 5000)}
            <SurveyPosition
              m={m}
              point={q.knots[j]}
              move={(v) => set(p, { ...q.knots[j], x: v.x, y: v.y }, true)}
            />
            <Toggle
              label={t('부드러운 접선')}
              checked={!!current.knots[j].smooth}
              onChange={(v) => change(changeKnot(m, i, j, v))}
            />
            <div className="science-row">
              <button onClick={() => change(changeKnot(m, i, j, true))}>
                <Undo2 />
                {t('자동 접선')}
              </button>
              <button disabled={q.knots.length <= 2} onClick={() => remove(focusPart!, isoLine(i))}>
                <Trash2 />{t('점 삭제')}
              </button>
            </div>
          </Section>
        )}
        <Section name={t('{0}번 등치선', i + 1)}>
          {q.gridLevel != null && (
            <div className="science-row">
              <button data-ui-hint="" aria-description={t('관측표를 다시 적용해도 이 선을 유지합니다')} onClick={() => clear([...l, 'gridLevel'])}>
                <Unlink2 />
                {t('관측표에서 분리해 보관')}
              </button>
            </div>
          )}
          {text([...l, 'value'], t('수치'))}
          {num([...l, 'haloWidth'], t('수치 흰 여백'), 0, 0, 50)}
          {q.value && fraction != null && (
            <>
              {labels.length > 1 && (
                <Pick
                  label={t('수치 위치 선택')}
                  options={labels.map((v, k) => [String(k), t('{0}번 · {1}%', k + 1, (v * 100).toFixed(1))])}
                  value={String(index)}
                  change={(k) => selectPart(isoValue(i, +k))}
                />
              )}
              {perc(t('표시 위치 %'), [...l, 'labels', index], fraction, (v) =>
                set(
                  [...l, 'labels'],
                  labels.map((f, k) => (index === k ? +v.toFixed(6) : f)),
                  true,
                ),
              )}
              {num([...l, 'fontSize'], t('수치 크기'), fs, 1, 360)}
              {toggle([...l, 'follow'], t('선 방향으로'), current.follow)}
              {!current.follow && num([...l, 'angle'], t('수치 각도 (°)'), 0, -360, 360, 1)}
              {num([...l, 'dx'], t('수치 간격 X'))}
              {num([...l, 'dy'], t('수치 간격 Y'))}
            </>
          )}
          <div className="science-row">
            <button onClick={() => open(addContourValue(m, i))}>
              <Type />
              {q.value && labels.length ? t('수치 한 곳 더') : t('수치 표시')}
            </button>
            {q.value && fraction != null && (
              <button onClick={() => remove(isoValue(i, index), isoLine(i))}>{t('이 위치 숨김')}</button>
            )}
          </div>
          {num([...l, 'strokeWidth'], t('선 굵기'), g.sw, 0.05, 50)}
          {text([...l, 'stroke'], t('선 색'), 'black')}
          <Toggle
            checked={!!q.dash}
            label={t('파선')}
            onChange={(on) => (on ? set([...l, 'dash'], dashDefaults(m)) : clear([...l, 'dash']))}
          />
          {q.dash && (
            <>
              {num([...l, 'dash', 0], t('파선 길이'), 4, 0.1, 200)}
              {q.dash.length > 1 && num([...l, 'dash', 1], t('파선 간격'), 3, 0.1, 200)}
            </>
          )}
          {toggle([...l, 'smooth'], t('자동 곡선'), true)}
          {q.knots.length >= 3 && toggle([...l, 'closed'], t('닫힌 선'))}
          {q.closed && text([...l, 'fill'], t('안쪽 채움'), 'transparent')}
          <Toggle
            checked={!!q.hachures}
            label={t('함몰지 빗금')}
            onChange={(on) => (on ? set([...l, 'hachures'], hatchDefaults(m)) : clear([...l, 'hachures']))}
          />
          {q.hachures && (
            <>
              {num([...l, 'hachures', 'length'], t('빗금 길이'), 6, 0.1, 500)}
              {num([...l, 'hachures', 'spacing'], t('빗금 간격'), 12, 0.1, 500)}
              {toggle([...l, 'hachures', 'reverse'], t('빗금 반대로'))}
            </>
          )}
          <div className="science-row">
            <button onClick={() => open(duplicateContours(m, [i]))}>
              <CopyPlus />
              {t('다음 선')}
            </button>
            <button onClick={() => open(insertContourPoint(m, i, 0.5))}>
              <Plus />
              {t('중점')}
            </button>
            <button className="remove" onClick={() => remove(isoLine(i))}>
              <Trash2 />{t('선 삭제')}
            </button>
          </div>
          <div className="science-row">
            <button
              onClick={() =>
                change(replaceLine(m, i, { ...q, knots: q.knots.map(({ x, y }) => ({ x, y })), smooth: true }))
              }
            >
              {t('접선 자동 정돈')}
            </button>
          </div>
        </Section>
      </>
    )
  }
  return (
    <>
      {partFields()}
      {list}
      <AreaList {...props} />
      {m.stations?.length ? (
        <Section name={t('관측 지점')}>
          <div className="iso-sites">
            {m.stations.map((s, k) => (
              <button key={s.id} onClick={() => selectPart(isoSite(k))} aria-pressed={focusPart === isoSite(k)}>
                {'line' in s.position ? <CircleDot /> : <Circle />}
                {s.label?.text || s.id}
              </button>
            ))}
          </div>
        </Section>
      ) : null}
      <Section name={t('지도')}>
        <div className="science-row">
          <button onClick={() => (m.north ? selectPart('isoNorth') : open(setNorth(m, true)))}>
            <Compass />
            {m.north ? t('방위표') : t('방위표 추가')}
          </button>
          <button onClick={() => (m.scaleBar ? selectPart('isoScale') : open(setScale(m, true)))}>
            <Ruler />
            {m.scaleBar ? t('축척') : t('축척 추가')}
          </button>
        </div>
        {num(['interval'], t('수치 간격'), 1, -1000000, 1000000, 1)}
        {num(['strokeWidth'], t('기본 선 굵기'), 1.25, 0.05, 50)}
        {num(['fontSize'], t('기본 수치 크기'), 20, 1, 360)}
        {toggle(['follow'], t('기본 선 방향 맞춤'), true)}
        {num(['gap'], t('수치 여백'), fs * 0.1, 0, 300)}
        {num(['frameWidth'], t('테두리 굵기'), Math.min(g.sw, fs * 0.058), 0, 50)}
        {m.grid?.geo ? (
          <SurveySize m={m} change={change} />
        ) : (
          <>
            {num(['width'], t('틀 너비'), 432, 1, 5000, 1)}
            {num(['height'], t('틀 높이'), 266, 1, 5000, 1)}
            <p className="science-help">
              {t('틀 크기는 선을 자르는 범위입니다. 전체 크기는 캔버스의 모서리를 끌어 조절하세요.')}
            </p>
          </>
        )}
      </Section>
    </>
  )
}
