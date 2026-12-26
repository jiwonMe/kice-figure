import { t } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { RotateCcw, Trash2 } from 'lucide-react'
import type { TetrahedralNetMark } from '../../src/earth/tetra-types'
import { tetraLayout } from '../../src/earth/tetra-geometry'
import {
  changeTetra,
  tetraPart,
  removeTetraPart,
  tetraPreset,
  tetraSheet,
  type TetraPreset,
} from '../../src/earth/tetra-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'

const styles = { spheres: t('구 모형'), faces: t('삼각 면과 꼭짓점'), rods: t('막대와 구') }
const tones = {
  light: t('밝은 회색'),
  silver: t('은색'),
  dark: t('짙은 회색'),
  charcoal: t('먹색'),
  black: t('검정'),
  white: t('흰색'),
  gray: t('회색'),
}
const presets: [TetraPreset, string][] = [
  ['single', t('독립 사면체')],
  ['chain', t('단사슬')],
  ['double', t('복사슬')],
  ['sheet', t('판상')],
  ['ring', t('고리')],
  ['cluster', t('육각형 판상')],
]
export function TetraControls(props: ScienceProps<TetrahedralNetMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props,
    fields = controls(props)
  const { choose, num, text } = fields
  const { units, vertices, oxygen, center, dot, sw, faces, rods, fs } = tetraLayout(m)
  const key = focusPart && tetraPart(m, focusPart) ? focusPart : 'diagram',
    sel = tetraPart(m, key)!
  const options: [string, string][] = [['diagram', t('전체 배치')]]
  const shared = vertices.filter((q) => q.units.length > 1).length
  for (const q of units) options.push(['unit:' + q.key, t('{0}줄 {1}단', q.chain + 1, (q.row + 1))])
  for (const q of vertices)
    options.push(['vertex:' + q.key, (q.units.length > 1 ? t('공유 산소 ') : t('산소 ')) + q.key])
  const complete = (next?: TetrahedralNetMark) => selectPart('diagram', next)
  const count = (
    <p className="science-help">
      {t('사면체 {0}개 · 공유 산소 {1}개', units.length, shared)}
    </p>
  )
  if (dataTab)
    return (
      <>
        {count}
        <Spreadsheet title={t('꼭짓점의 산소')} sheet={tetraSheet(m, base)} update={update} />
        <p className="science-help">
          {t('한 꼭짓점을 두 사면체가 공유하면 한 행으로 표시합니다. 이동량은 회전 전의 격자를 기준으로 합니다.')}
        </p>
      </>
    )
  function geometry() {
    return (
      <>
        <p className="science-help">
          {t('겹화살표를 끌면 길이와 줄 수가 달라집니다. 사면체를 클릭해 산소를 옮겨 보세요. 가운데 점이 있는 손잡이는 두 사면체가 공유합니다.')}
        </p>
        <Pick
          label={t('구조 교체')}
          value=""
          options={[['', t('모양 선택…')], ...presets]}
          change={(v) => v && complete(tetraPreset(m, v as TetraPreset))}
        />
        {choose(['style'], t('표현 방식'), styles)}
        {(['rows', 'chains'] as const).map((k) => (
          <Numeric
            key={k}
            name={k === 'rows' ? t('사슬 길이') : t('사슬 줄 수')}
            value={m[k]}
            bounds={[1, k === 'rows' ? 48 : 12, 1]}
            change={(v) => update([[base, changeTetra(m, { [k]: v })]], JSON.stringify([...base, k]))}
          />
        ))}
        <Toggle
          label={t('안쪽에서 시작')}
          checked={!!m.inward}
          onChange={(v) => complete(changeTetra(m, { inward: v }))}
        />
        {m.chains > 2 && m.rows > 2 && (
          <Toggle
            label={t('네 귀퉁이 생략')}
            checked={!!m.trim}
            onChange={(v) => complete(changeTetra(m, { trim: v }))}
          />
        )}
        {num(['radius'], t('사면체 크기'), m.radius, 0.1, 140)}
        {num(['aspect'], t('세로 간격 비율'), 1, 0.05, 3, 0.01)}
        {num(['rotation'], t('회전'), 0, -360, 360)}
        {num(['oxygenRadius'], t('산소 반지름'), oxygen, 0.1, 90)}
        {num(['centerRadius'], t('중심 구 반지름'), center, 0.1, 90)}
        {num(['dotRadius'], t('중심점 반지름'), dot, 0, center)}
        {num(['strokeWidth'], t('윤곽선'), sw, 0.05, 14, 0.05)}
        {rods && num(['rodWidth'], t('막대 굵기'), m.radius * 0.146, 0.1, 20)}
        {faces && (
          <>
            {text(['faceFill'], t('첫째 면 채우기'), '#bebebe')}
            {text(['alternateFill'], t('반대 면 채우기'), 'white')}
          </>
        )}
        {choose(['oxygenTone'], t('산소 명암'), tones, faces ? 'silver' : 'light')}
        {choose(['centerTone'], t('중심 명암'), tones, faces ? 'silver' : 'light')}
        {choose(['alternateTone'], t('반대 면 중심 명암'), tones, faces ? 'light' : (m.centerTone ?? 'light'))}
        <OffsetFields fields={fields} label={t('구조 이름')} value={m.caption} p={['caption']} fs={fs} dy={fs * 0.86} />
        <div className="science-row">
          <button disabled={!m.shifts?.length} onClick={() => complete({ ...m, shifts: [] })}>
            <RotateCcw />
            {t('위치 복원')}
          </button>
          <button disabled={!m.omitted?.length} onClick={() => complete({ ...m, omitted: [] })}>
            {t('삭제한 단위 복원')}
          </button>
        </div>
        {num(['x'], t('기준 X'))}
        {num(['y'], t('기준 Y'))}
      </>
    )
  }
  function detail() {
    if (sel.kind === 'diagram') return geometry()
    if (sel.kind === 'unit') {
      const { unit } = sel
      return (
        <>
          <p className="science-help">{t('세 꼭짓점을 함께 끌어 옮깁니다. 원을 끌면 산소 한 개만 이동합니다.')}</p>
          <div className="science-row">
            {unit.points.map((q, i) => (
              <button key={q.key} onClick={() => selectPart('vertex:' + q.key)}>
                {t('{0}산소 {1}', q.units.length > 1 ? t('공유 ') : '', i + 1)}
              </button>
            ))}
          </div>
          <div className="science-row">
            <button onClick={() => complete()}>{t('전체 배치')}</button>
            <button
              className="remove"
              disabled={units.length < 2}
              onClick={() => complete(removeTetraPart(m, key))}
            >
              <Trash2 />
              {t('단위 삭제')}
            </button>
          </div>
        </>
      )
    }
    const { vertex: v } = sel
    return (
      <>
        <p className="science-help">{t('이 산소를 옮기면 연결된 {0}개의 사면체가 따라옵니다.', v.units.length)}</p>
        {(['x', 'y'] as const).map((k) => (
          <Numeric
            key={k}
            name={k === 'x' ? t('가로 이동') : t('세로 이동')}
            value={v.shift[k]}
            bounds={[-200, 200, 0.1]}
            change={(n) => {
              const next = removeTetraPart(m, key)
              const shift = { u: v.u, v: v.v, x: v.shift.x, y: v.shift.y, [k]: n }
              next.shifts!.push(shift)
              update([[base, next]], JSON.stringify([...base, v.key, k]))
            }}
          />
        ))}
        <div className="science-row">
          {v.units.map((q) => (
            <button key={q} onClick={() => selectPart('unit:' + q)}>
              {options.find(([id]) => id === 'unit:' + q)![1]}
            </button>
          ))}
        </div>
        <div className="science-row">
          <button onClick={() => complete()}>{t('전체 배치')}</button>
          <button onClick={() => fields.change(removeTetraPart(m, key))}>
            <RotateCcw />
            {t('위치 복원')}
          </button>
        </div>
      </>
    )
  }
  return (
    <Section name={t('규산염 사면체')}>
      <Pick label={t('편집 대상')} value={key} options={options} change={(v) => selectPart(v)} />
      {count}
      {detail()}
    </Section>
  )
}
