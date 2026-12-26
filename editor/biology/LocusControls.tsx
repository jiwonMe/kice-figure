import { t } from '../../src/i18n/index'
import { Plus, Copy, Trash2 } from 'lucide-react'
import type { LocusTrackMark } from '../../src/biology/living-types'
import { locusLayout } from '../../src/biology/living-geometry'
import {
  addLocus,
  editLocusEdge,
  livingPart,
  locusBounds,
  locusSheet,
  removeLivingPart,
  renameLocus,
  toggleLocus,
  type LocusEdge,
} from '../../src/biology/living-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { InspectorText, Numeric, Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

export function LocusControls(props: ScienceProps<LocusTrackMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const { num, text, change } = controls(props),
    { fs, gap } = locusLayout(m)
  const key = focusPart && livingPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i } = livingPart(m, key)!
  const options: [string, string][] = [
    ['diagram', t('전체 배치')],
    ['promoter', t('프로모터')],
  ]
  m.rows.forEach((q, j) => options.push(['rows:' + j, t('유전자 {0}', q.gene)]))
  m.sites.forEach((s, j) => options.push(['sites:' + j, t('{0} 부위', s)]))
  function edge(key: LocusEdge, name: string) {
    const { v, lo, hi } = locusBounds(m, key)
    return (
      <Numeric
        key={key}
        name={name + ' (%)'}
        value={v * 100}
        bounds={[lo * 100, hi * 100, 0.01]}
        change={(v) => update([[base, editLocusEdge(m, key, v / 100)]], JSON.stringify([...base, key]))}
      />
    )
  }
  const add = (
    <div className="science-row">
      <button onClick={() => selectPart('sites:' + m.sites.length, addLocus(m, 'sites'))}>
        <Plus />
        {t('부위')}
      </button>
      <button onClick={() => selectPart('rows:' + m.rows.length, addLocus(m, 'rows'))}>
        <Plus />
        {t('유전자')}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        <Spreadsheet title={t('유전자별 부위')} sheet={locusSheet(m, base)} update={update} />
        <p className="science-help">
          {t('부위가 있으면 1, 없으면 0을 입력합니다. 여러 행을 한 번에 붙여 넣을 수 있습니다.')}
        </p>
        {add}
      </>
    )
  const siteEditor = kind === 'diagram' || kind === 'sites'
  return (
    <>
      <Section name={t('유전자 위치')}>
        <Pick label={t('편집 대상')} options={options} value={key} change={(v) => selectPart(v)} />
        {kind === 'diagram' && (
          <p className="science-help">
            {t('칸을 눌러 부위를 켜고 끕니다. 위쪽 탭을 끌면 모든 행의 같은 열이 이동합니다.')}
          </p>
        )}
        {kind === 'rows' && (
          <>
            {text(['rows', i, 'gene'], t('유전자 이름'))}
            <div className="science-row">
              {m.sites.map((s, j) => (
                <button
                  key={s}
                  aria-pressed={m.rows[i].sites.includes(s)}
                  onClick={() => change(toggleLocus(m, i, j))}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="science-row">
              <button onClick={() => selectPart('rows:' + m.rows.length, addLocus(m, 'rows', i))}>
                <Copy />{t('행 복제')}
              </button>
              <button
                className="remove"
                disabled={m.rows.length < 2}
                onClick={() => selectPart('diagram', removeLivingPart(m, key))}
              >
                <Trash2 />{t('행 삭제')}
              </button>
            </div>
          </>
        )}
        {kind === 'sites' && (
          <>
            <InspectorText
              name={t('부위 이름')}
              value={m.sites[i]}
              change={(v) => update([[base, renameLocus(m, i, v)]], JSON.stringify([...base, 'sites', i]))}
            />
            <div className="science-row">
              {m.rows.map((r, j) => (
                <button
                  key={j}
                  aria-pressed={r.sites.includes(m.sites[i])}
                  onClick={() => change(toggleLocus(m, j, i))}
                >
                  {r.gene}
                </button>
              ))}
              <button
                className="remove"
                disabled={m.sites.length < 2}
                onClick={() => selectPart('diagram', removeLivingPart(m, key))}
              >
                <Trash2 />{t('열 삭제')}
              </button>
            </div>
          </>
        )}
        {add}
      </Section>
      {siteEditor && (
        <Section name={t('공유 열')}>
          {edge('start', t('첫 열 위치'))}
          {edge('width', t('부위 너비'))}
          {m.sites.length > 1 && edge('pitch', t('반복 간격'))}
          {text(['siteFill'], t('부위 색'), '#e4e4e4')}
        </Section>
      )}
      {(kind === 'diagram' || kind === 'promoter') && (
        <Section name={t('프로모터')}>
          {edge('promoter', t('왼쪽 경계'))}
          {edge('end', t('오른쪽 경계'))}
          {text(['promoterFill'], t('프로모터 색'), '#bebebe')}
        </Section>
      )}
      <Section name={t('행과 글자')} open={kind === 'diagram' || kind === 'rows'}>
        {num(['width'], t('가로 길이'), m.width, 1, 1500)}
        {num(['rowHeight'], t('행 높이'), m.rowHeight, 1, 140)}
        {num(['rowGap'], t('행 간격'), gap, 0, 150)}
        {num(['fontSize'], t('글자 크기'), fs, 0.1, 90)}
        {num(['strokeWidth'], t('선 굵기'), 1.25, 0.05, 14, 0.05)}
        {num(['x'], t('시작 X'))}
        {num(['y'], t('시작 Y'))}
      </Section>
    </>
  )
}
