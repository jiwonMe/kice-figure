import { t } from '../../../src/i18n/index'
import { Plus, Trash2, Spline, MoveUpRight, Wind } from 'lucide-react'
import type { TerrainProfileMark as Profile, ElevationLevel } from '../../../src/earth/profile/types'
import { maxSites, maxLevels } from '../../../src/earth/profile/types'
import { dragHeightDigits, elevation, profileGeometry, round } from '../../../src/earth/profile/geometry'
import { profileLabels, dotSize } from '../../../src/earth/profile/layout'
import { profileSheet } from '../../../src/earth/profile/sheet'
import { addLevel } from '../../../src/earth/profile/edit'
import { splitSlope } from '../../../src/earth/profile/topology'
import { addWind } from '../../../src/earth/profile/wind-edit'
import { levelKey, shapeSlope, siteKey, profilePart } from '../../../src/earth/profile/parts'
import { Spreadsheet } from '../../charts/Spreadsheet'
import { Section } from '../../properties/PropertyControls'
import { SelectControl, Toggle } from '../../properties/DialFields'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { OffsetFields } from '../../properties/OffsetFields'
import { SiteFields } from './SiteFields'
import { WindFields } from './WindFields'
import './profile.css'
type Props = ScienceProps<Profile>

function SlopeFields({ i, ...props }: Props & { i: number }) {
  const { mark: m, selectPart } = props,
    { change } = controls(props)
  const next = addWind(m, i)
  return (
    <Section name={t('{0}–{1} 경사면', m.points[i].id, m.points[i + 1].id)}>
      <div className="science-row">
        <button onClick={() => change(shapeSlope(m, i, false))}>
          <Spline />
          {t('곡선')}
        </button>
        <button onClick={() => change(shapeSlope(m, i, true))}>
          <MoveUpRight />
          {t('직선')}
        </button>
      </div>
      <div className="science-row">
        <button
          disabled={m.points.length >= maxSites}
          onClick={() => selectPart(siteKey(i + 1), splitSlope(m, i))}
        >
          <Plus />
          {t('중간점 추가')}
        </button>
        <button disabled={next === m} data-ui-hint="" aria-description={t('비탈의 빈 구간에 화살표 추가')} onClick={() => change(next)}>
          <Wind />
          {t('바람 추가')}
        </button>
      </div>
    </Section>
  )
}
function LevelFields({ i, ...props }: Props & { i: number }) {
  const { mark: m, selectPart } = props,
    fields = controls(props),
    { num, change } = fields
  const l = m.levels![i],
    path = ['levels', i],
    fs = m.fontSize ?? 21
  const update = (item: ElevationLevel) => change({ ...m, levels: m.levels!.map((a, j) => (i === j ? item : a)) })
  const txt = profileLabels(m).find((n) => n.path[0] === 'levels' && n.path[1] === i)
  const point = m.points.findIndex((p) => p.id === l.site)
  const h = elevation(m, l)
  return (
    <Section name={t('고도선 {0}', (i + 1))}>
      <SelectControl
        label={t('기준')}
        value={String(point)}
        options={[
          { value: '-1', label: t('고도 고정') },
          ...m.points.map((p, j) => ({ value: String(j), label: t('{0} 지점에 연결', p.id) })),
        ]}
        onChange={(v) => {
          const { site, elevation, reach, ...appearance } = l
          update(
            +v < 0
              ? { ...appearance, elevation: h, reach: reach ?? 'last' }
              : { ...appearance, site: m.points[+v].id },
          )
        }}
      />
      {num(
        point < 0 ? [...path, 'elevation'] : ['points', point, 'elevation'],
        t('고도'),
        h,
        m.datum ?? 0,
        m.ceiling,
        m.ceiling - (m.datum ?? 0) > 100 ? 1 : 0.01,
      )}
      <OffsetFields
        fields={fields}
        p={[...path, 'label']}
        value={l.label}
        fs={fs}
        label={t('고도선 이름')}
        dx={txt?.dx}
        dy={txt?.dy}
      />
      {fields.optional(
        [...path, 'reach'],
        t('선 끝'),
        { first: t('첫 교점'), last: t('마지막 교점'), edge: t('오른쪽 끝') },
        point < 0 ? t('자동') : t('연결 지점'),
      )}
      {num([...path, 'strokeWidth'], t('고도선 굵기'), m.guideWidth ?? fs * 0.042, 0.1, 12)}
      <div className="science-row">
        <button onClick={() => selectPart('', { ...m, levels: m.levels!.filter((_, j) => i !== j) })}>
          <Trash2 />
          {t('고도선 삭제')}
        </button>
      </div>
    </Section>
  )
}

export function ProfileControls(props: Props) {
  const { mark: m, base, focusPart, selectPart, update, dataTab } = props
  const fields = controls(props),
    { num, set, change, clear, toggle, text } = fields
  const part = profilePart(m, focusPart)
  const fs = m.fontSize ?? 21,
    datum = m.datum ?? 0
  const levels = m.levels ?? []
  const lo = Math.min(...m.points.map((p) => p.elevation), ...levels.map((l) => elevation(m, l)))
  const hi = Math.max(...m.points.map((p) => p.elevation), ...levels.map((l) => elevation(m, l)))
  const current = part?.kind === 'site' || part?.kind === 'measure' || part?.kind === 'text' ? part.i : -1
  const level =
    part?.kind === 'level'
      ? part.i
      : part?.kind === 'text' && part.path[0] === 'levels'
        ? Number(part.path[1])
        : -1
  const arrow = part?.kind === 'wind' ? part.arrow : undefined
  const add = () => {
    const slopes = profileGeometry(m).slopes
    const i = slopes.reduce((best, s, j) => (s.ruler.length > slopes[best].ruler.length ? j : best), 0)
    selectPart(siteKey(i + 1), splitSlope(m, i))
  }
  if (dataTab)
    return (
      <>
        <Spreadsheet title={t('단면 지점표')} sheet={profileSheet(m, base)} update={update} />
        <p className="science-help">
          {t('가로 위치는 왼쪽 0%에서 오른쪽 100%까지 순서대로 입력합니다. 고도 범위는 {0}~{1}입니다. 이름을 비워 지점 표시를 생략할 수 있습니다.', datum, m.ceiling)}
        </p>
      </>
    )
  const sites = (
    <Section name={t('단면 지점 {0}개', m.points.length)}>
      <div className="profile-list">
        {m.points.map((p, j) => (
          <button
            key={p.id}
            data-ui-hint="" aria-description={t('{0} 지점 선택', p.id)}
            aria-pressed={j === current}
            onClick={() => selectPart(siteKey(j))}
          >
            <span>{p.label?.text || p.id}</span>
            <small>{+p.elevation.toFixed(2)}</small>
          </button>
        ))}
        <button
          data-ui-hint="" aria-description={t('가장 긴 비탈에 점 추가')}
          aria-label={t('단면 지점 추가')}
          disabled={m.points.length >= maxSites}
          onClick={add}
        >
          <Plus />
        </button>
      </div>
      {!part && (
        <p className="science-help">
          {t('점은 끌어서 이동합니다. 경사면을 더블클릭하면 모양을 유지한 채 점을 추가합니다.')}
        </p>
      )}
    </Section>
  )
  const guides = (
    <Section name={t('고도선과 축')}>
      <div className="profile-list">
        {levels.map((l, j) => (
          <button
            key={j}
            data-ui-hint="" aria-description={t('고도선 {0} 선택', (j + 1))}
            aria-pressed={level === j}
            onClick={() => selectPart(levelKey(j))}
          >
            <span>{l.site ?? t('선 {0}', (j + 1))}</span>
            <small>{+elevation(m, l).toFixed(2)}</small>
          </button>
        ))}
        <button
          aria-label={t('고도선 추가')}
          data-ui-hint=""
          disabled={levels.length >= maxLevels}
          onClick={() => {
            const h = [datum, m.ceiling, ...levels.map((l) => elevation(m, l))].sort((a, b) => a - b)
            const j = h.slice(1).reduce((j, b, k) => (b - h[k] > h[j + 1] - h[j] ? k : j), 0)
            selectPart(levelKey(levels.length), addLevel(m, round((h[j] + h[j + 1]) / 2)))
          }}
        >
          <Plus />
          {!levels.length && t('고도선 추가')}
        </button>
      </div>
      <Toggle
        label={t('고도축')}
        checked={!!m.axis}
        onChange={(on) =>
          on ? set(['axis'], { title: { text: '고\n도' }, zero: { text: '{고도}' } }) : clear(['axis'])
        }
      />
      {m.axis && (
        <>
          <OffsetFields
            fields={fields}
            p={['axis', 'title']}
            value={m.axis.title}
            label={t('축 제목')}
            fs={fs}
            dx={-fs * 1.65}
            dy={fs * 0.76}
          />
          <OffsetFields
            fields={fields}
            p={['axis', 'zero']}
            value={m.axis.zero}
            label={t('기준값')}
            fs={fs}
            dx={-fs * 0.56}
          />
        </>
      )}
      <OffsetFields fields={fields} p={['groundLabel']} value={m.groundLabel} label={t('기준선 설명')} fs={fs} />
    </Section>
  )
  const axis = part?.kind === 'text' && ['groundLabel', 'axis'].includes(String(part.path[0]))
  return (
    <>
      {current >= 0 && <SiteFields {...props} i={current} key={'site' + current} />}
      {level >= 0 && <LevelFields {...props} i={level} key={'level' + level} />}
      {part?.kind === 'slope' && <SlopeFields {...props} i={part.i} />}
      {arrow && <WindFields {...props} arrow={arrow} />}
      {axis && guides}
      {sites}
      {!axis && guides}
      {!arrow && <WindFields {...props} />}
      <Section name={t('단면 크기와 범위')}>
        {num(['width'], t('단면 너비'), 392, 1, 20000)}
        {num(['height'], t('단면 높이'), 176, 1, 20000)}
        {num(['datum'], t('기준 고도'), 0, -100000, Math.min(lo, m.ceiling - 0.0001), 0.1)}
        {num(['ceiling'], t('상한 고도'), 2000, Math.max(hi, datum + 0.0001), 100000, 0.1)}
        <SelectControl
          label={t('고도 소수 자릿수')}
          value={String(m.labelDigits ?? 'auto')}
          options={[
            { value: 'auto', label: t('자동 · 최대 {0}자리', Math.max(3, dragHeightDigits(m))) },
            ...Array.from({ length: 7 }, (_, n) => ({ value: String(n), label: n ? t('{0}자리', n) : t('정수') })),
          ]}
          onChange={(v) => (v === 'auto' ? clear(['labelDigits']) : set(['labelDigits'], Number(v)))}
        />
      </Section>
      <Section name={t('선과 음영')}>
        {toggle(['ground'], t('기준선 표시'), true)}
        {m.ground !== false && (
          <Toggle
            label={t('지점 사이 점선')}
            checked={!!m.groundDash}
            onChange={(v) => (v ? set(['groundDash'], [fs * 0.22, fs * 0.13]) : clear(['groundDash']))}
          />
        )}
        {num(['strokeWidth'], t('능선 굵기'), 1.15, 0, 16)}
        {num(['guideWidth'], t('보조선 굵기'), fs * 0.042, 0.1, 16)}
        {num(['dotRadius'], t('점 반지름'), dotSize(m), 0.1, 50)}
        {num(['fontSize'], t('기본 글자 크기'), 21, 2, 140)}
        <Toggle
          label={t('산 채우기')}
          checked={m.fill !== 'none'}
          onChange={(on) => change({ ...m, fill: on ? '#dedede' : 'none' })}
        />
        {m.fill !== 'none' && (
          <>
            {text(['fill'], t('채우기 색'), '#dedede')}
            {toggle(['shade'], t('산지 명암'))}
          </>
        )}
      </Section>
    </>
  )
}
