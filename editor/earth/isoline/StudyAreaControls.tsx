import { t } from '../../../src/i18n/index'
import { CircleDashed, Link2Off, MoveUpRight, CopyPlus, Trash2, RotateCcw } from 'lucide-react'
import type { IsolineMapMark as Field } from '../../../src/earth/isoline/types'
import { studyLayout } from '../../../src/graphics/study-area'
import {
  addStudyArea,
  duplicateStudyAreas,
  externalLabel,
  isoArea,
  splitStudyLabels,
} from '../../../src/earth/isoline/areas'
import { isolinePart, removeIsolinePart } from '../../../src/earth/isoline/edit'
import { controls, type ScienceProps } from '../../properties/ScienceFields'
import { Section, Numeric } from '../../properties/PropertyControls'
import { SurveyPosition } from './SurveyPosition'
import { Toggle } from '../../properties/DialFields'

export function AreaList({ mark: m, focusPart, selectPart }: ScienceProps<Field>) {
  const areas = m.areas ?? []
  return (
    <Section name={t('비교 구역 · {0}', areas.length)}>
      {areas.length > 0 && (
        <div className="iso-sites" role="group" aria-label={t('비교 구역 목록')}>
          {areas.map((a, i) => (
            <button key={a.id} onClick={() => selectPart(isoArea(i))} aria-pressed={focusPart === isoArea(i)}>
              <CircleDashed />
              {a.share ? a.id + ' → ' + a.share : a.label?.text || a.id}
            </button>
          ))}
        </div>
      )}
      <div className="science-row">
        <button
          onClick={() => {
            const { next, key } = addStudyArea(m)
            selectPart(key, next)
          }}
        >
          <CircleDashed />
          {t('비교 구역 추가')}
        </button>
      </div>
      <p className="science-help">
        {t('테두리를 Shift로 여러 개 선택한 뒤 우클릭하면 이름표 하나로 연결할 수 있습니다.')}
      </p>
    </Section>
  )
}

export function StudyAreaControls(props: ScienceProps<Field>) {
  const { mark: m, focusPart, selectPart } = props
  const part = isolinePart(m, focusPart)
  if (part?.kind !== 'isoArea') return null
  const { i, area: a } = part,
    areas = m.areas!,
    fs = m.fontSize ?? 20
  const { num, text, toggle, change, set, clear } = controls(props)
  const study = studyLayout(areas, fs),
    r = study.rings[i]
  const p = ['areas', i],
    l = [...p, 'label']
  const host = study.hosts[i],
    joined = study.groups[host].length > 1
  const split = () => change({ ...m, areas: splitStudyLabels(areas, [i]) })
  const showLabel = (inside: boolean) =>
    set(l, {
      ...a.label,
      text: a.label?.text || a.id,
      ...(inside ? { dx: 0, dy: 0 } : externalLabel(m, a)),
      leader: true,
      joint: undefined,
    })
  return (
    <>
      <Section name={t('{0} 비교 구역', a.id)}>
        {num([...p, 'rx'], t('가로 반지름'), 1, 0.1, 5000)}
        {num([...p, 'ry'], t('세로 반지름'), 1, 0.1, 5000)}
        {num([...p, 'angle'], t('구역 회전 (°)'), 0, -360, 360, 1)}
        {num([...p, 'strokeWidth'], t('테두리 굵기'), r.stroke, 0.1, 40)}
        {num([...p, 'haloWidth'], t('흰 테두리 여백'), r.halo, 0, 40)}
        {toggle([...p, 'solid'], t('실선 테두리'))}
        {!a.solid &&
          [t('점선 길이'), t('점선 간격')].map((name, k) => (
            <Numeric
              key={name}
              name={name}
              value={r.dash![k] ?? r.dash![0]}
              bounds={[0.1, 100, 0.1]}
              change={(v) => {
                const dash = [...r.dash!]
                dash[k] = v
                set([...p, 'dash'], dash, true)
              }}
            />
          ))}
        {num([...p, 'x'], t('구역 중심 X'), 0, -5000, 5000)}
        {num([...p, 'y'], t('구역 중심 Y'), 0, -5000, 5000)}
        <SurveyPosition m={m} point={a} move={(v) => set(p, { ...a, x: v.x, y: v.y }, true)} />
        <div className="science-row">
          <button
            onClick={() => {
              const { next, key } = duplicateStudyAreas(m, [i])
              selectPart(key, next)
            }}
          >
            <CopyPlus />
            {t('복제')}
          </button>
          <button onClick={() => selectPart('', removeIsolinePart(m, isoArea(i)))}>
            <Trash2 />
            {t('구역 삭제')}
          </button>
        </div>
      </Section>
      <Section name={t('구역 이름표')}>
        {a.share ? (
          <div className="science-row">
            <button onClick={() => selectPart(isoArea(host))}>{t('{0} 이름표 선택', a.share)}</button>
          </div>
        ) : (
          <>
            {text([...l, 'text'], t('구역 이름'))}
            {a.label && (
              <>
                {num([...l, 'fontSize'], t('이름 크기'), fs, 1, 320)}
                {num([...l, 'dx'], t('이름 가로 이동'), 0, -5000, 5000)}
                {num([...l, 'dy'], t('이름 세로 이동'), 0, -5000, 5000)}
                {num([...l, 'haloWidth'], t('이름 흰 여백'), (a.label.fontSize ?? fs) * 0.23, 0, 100)}
                <Toggle
                  label={t('지시선 자동 연결')}
                  checked={a.label.leader !== false}
                  onChange={(v) => set([...l, 'leader'], v)}
                />
                {a.label.leader !== false &&
                  num([...l, 'strokeWidth'], t('지시선 굵기'), (a.label.fontSize ?? fs) * 0.046, 0.1, 50)}
              </>
            )}
            <div className="science-row">
              <button onClick={() => showLabel(false)}>
                <MoveUpRight />
                {t('바깥에 표기')}
              </button>
              <button onClick={() => showLabel(true)}>{t('구역 가운데')}</button>
            </div>
            {a.label?.joint && (
              <div className="science-row">
                <button onClick={() => clear([...l, 'joint'])}>
                  <RotateCcw />
                  {t('분기점 자동 배치')}
                </button>
              </div>
            )}
          </>
        )}
        {joined && (
          <div className="science-row">
            <button onClick={split}>
              <Link2Off />
              {t('구역 이름표 분리')}
            </button>
          </div>
        )}
        {a.port != null && (
          <div className="science-row">
            <button onClick={() => clear([...p, 'port'])}>
              <RotateCcw />
              {t('연결점 자동 배치')}
            </button>
          </div>
        )}
      </Section>
    </>
  )
}
