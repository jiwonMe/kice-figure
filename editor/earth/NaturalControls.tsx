import { t } from '../../src/i18n/index'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { NaturalKind, NaturalSymbolsMark } from '../../src/earth/natural-types'
import { naturalLayout, naturalNames, naturalFill } from '../../src/earth/natural-geometry'
import {
  addNatural,
  explodeNatural,
  limitNatural,
  naturalPart,
  naturalSheet,
  removeNaturalPart,
  usedNatural,
} from '../../src/earth/natural-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { InspectorText, Section } from '../properties/PropertyControls'
import { PatternFields } from '../drawing/PatternFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'

export function NaturalControls(props: ScienceProps<NaturalSymbolsMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const fields = controls(props),
    { num, set, clear, text } = fields
  const id = focusPart && naturalPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i } = naturalPart(m, id)!
  const { items, fs, sw } = naturalLayout(m),
    { q, first } = items[i]
  const { tree, crown, variation, rock, width, height } = first
  const p = ['items', i],
    repeat = q.repeat
  const choices = Object.entries(naturalNames).map(([k, v]) => [k, t(v)]) as [NaturalKind, string][]
  function add(type: NaturalKind, copy?: number) {
    const next = addNatural(m, type, copy)
    if (next !== m) selectPart('items:' + items.length, next)
  }
  const insert = (
    <div className="science-row" style={{ flexWrap: 'wrap' }}>
      {choices.map(([k, v]) => (
        <button key={k} disabled={usedNatural(m) >= 2500} onClick={() => add(k)}>
          <Plus />
          {v}
        </button>
      ))}
    </div>
  )
  if (dataTab)
    return (
      <>
        <Spreadsheet title={t('기호와 묶음')} sheet={naturalSheet(m, base)} update={update} />
        <p className="science-help">
          {t('묶음 이름이 같은 기호를 함께 이동할 수 있습니다. 배열은 첫 기호의 좌표로 표시합니다.')}
        </p>
        {insert}
      </>
    )
  const options: [string, string][] = [
    ['diagram', t('전체 배치')],
    ...items.map(({ q, i }): [string, string] => [
      'items:' + i,
      i + 1 + ' · ' + t(naturalNames[q.kind]) + (q.repeat ? ' × ' + q.repeat.count : '') + ' · ' + q.id,
    ]),
  ]
  if (kind === 'outline') options.push([id, t('윤곽 편집 · {0}', q.id)])
  return (
    <>
      <Section name={t('식생과 지형 기호')}>
        <Pick label={t('편집 대상')} value={id} change={(v) => selectPart(v)} options={options} />
        {kind === 'outline' && q.outline ? (
          <>
            <p className="science-help">
              {t('윤곽점을 끌어 모양을 맞추세요. Shift를 누르면 기호의 축에 맞춰 이동합니다. 반복 배열에는 같은 윤곽을 적용합니다.')}
            </p>
            <div className="science-row">
              <button onClick={() => selectPart('items:' + i)}>{t('윤곽 편집 완료')}</button>
              <button
                onClick={() => {
                  const items = m.items.slice()
                  items[i] = { ...q }
                  delete items[i].outline
                  selectPart('items:' + i, { ...m, items })
                }}
              >
                {t('자동 윤곽 복원')}
              </button>
            </div>
          </>
        ) : kind === 'diagram' ? (
          <>
            <p className="science-help">
              {t('기호를 직접 선택해 모양과 크기를 편집하세요. 배열의 원을 끌면 간격이, 끝의 +를 끌면 개수가 바뀝니다.')}
            </p>
            {insert}
          </>
        ) : (
          <>
            <Pick label={t('기호 종류')} value={q.kind} options={choices} change={(k) => set([...p, 'kind'], k)} />
            <div className="science-row">
              <button onClick={() => selectPart('diagram')}>{t('전체 배치')}</button>
              <button onClick={() => add(q.kind, i)} disabled={usedNatural(m) + (repeat?.count ?? 1) > 2500}>
                <Copy />
                {t('복제')}
              </button>
              <button
                className="remove"
                disabled={m.items.length <= 1}
                onClick={() => selectPart('diagram', removeNaturalPart(m, id))}
              >
                <Trash2 />
                {t('삭제')}
              </button>
            </div>
            {num([...p, 'width'], t('폭'), width, 0.1, 600)}
            {num([...p, 'height'], t('높이'), height, 0.1, 600)}
            {num([...p, 'angle'], t('회전각'), 0, -360, 360)}
            {tree && num([...p, 'crown'], t('잎이 덮는 비율'), crown, 0.08, 1, 0.01)}
            {rock && (
              <div className="science-row">
                <button
                  onClick={() => {
                    const items = m.items.slice()
                    items[i] = { ...q, outline: first.outline }
                    selectPart('outline:' + i, q.outline ? undefined : { ...m, items })
                  }}
                >
                  {t('윤곽점 편집')}
                </button>
              </div>
            )}
            {q.kind === 'mineral' && fields.toggle([...p, 'cleavage'], t('결정 안쪽 선'), true)}
            {(!rock || !q.outline) &&
              num([...p, 'variation'], tree ? t('가지 변화') : t('윤곽 굴곡'), variation, 0, 1, 0.01)}
            {(!rock || !q.outline || (q.kind === 'mineral' && q.cleavage !== false)) &&
              num([...p, 'seed'], t('모양 번호'), 1, 0, 99999, 1)}
            <Toggle
              label={t('배열 반복')}
              checked={!!repeat}
              onChange={(on) =>
                on
                  ? set([...p, 'repeat'], { count: Math.min(3, limitNatural(m, i)), dx: width * 0.91, dy: 0 })
                  : clear([...p, 'repeat'])
              }
            />
            {repeat && (
              <>
                {num([...p, 'repeat', 'count'], t('반복 개수'), repeat.count, 1, limitNatural(m, i), 1)}
                {num([...p, 'repeat', 'dx'], t('가로 간격'), repeat.dx, -500, 500)}
                {num([...p, 'repeat', 'dy'], t('세로 간격'), repeat.dy, -500, 500)}
                <div className="science-row">
                  <button onClick={() => selectPart(id, explodeNatural(m, i))}>{t('배열을 개별 기호로 분리')}</button>
                </div>
              </>
            )}
            <InspectorText
              key={id}
              name={t('묶음 이름')}
              value={q.group ?? ''}
              change={(v) => (v.trim() ? set([...p, 'group'], v, true) : clear([...p, 'group']))}
            />
            {q.group && (
              <p className="science-help">
                {t('같은 묶음의 기호가 함께 움직입니다. Shift를 누르고 끌면 선택한 기호만 이동합니다.')}
              </p>
            )}
            <OffsetFields
              fields={fields}
              p={[...p, 'label']}
              value={q.label}
              label={t('기호 이름')}
              fs={fs}
              dy={height * 0.5 + fs * 0.75}
              leader
              circle
            />
            <details className="science-detail">
              <summary>{t('좌표와 색')}</summary>
              {num([...p, 'x'], t('중심 X'), q.x)}
              {num([...p, 'y'], t('중심 Y'), q.y)}
              {text([...p, 'fill'], t('채움색'), naturalFill[q.kind])}
              {text(
                [...p, 'stroke'],
                tree ? t('줄기와 가지 색') : t('윤곽선 색'),
                tree ? '#505050' : rock ? 'black' : '#626262',
              )}
              {!tree && (
                <>
                  {num([...p, 'strokeWidth'], t('선 굵기'), rock ? sw : width * 0.026, 0, 12)}
                  <PatternFields
                    fields={fields}
                    path={[...p, 'pattern']}
                    value={q.pattern}
                    radius={first.radius}
                  />
                </>
              )}
            </details>
          </>
        )}
      </Section>
      <Section name={t('배치와 인쇄')} open={false}>
        {num(['x'], t('원점 X'))}
        {num(['y'], t('원점 Y'))}
        {num(['strokeWidth'], t('기본 선 굵기'), sw, 0.1, 14)}
        {num(['fontSize'], t('글자 크기'), fs, 0.1, 120)}
      </Section>
    </>
  )
}
