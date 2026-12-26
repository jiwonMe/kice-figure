import { t as tr } from '../../src/i18n/index'
import { Plus, ArrowLeftRight, Trash2 } from 'lucide-react'
import type { CladogramMark } from '../../src/biology/living-types'
import { cladeKey, cladeLayout } from '../../src/biology/living-geometry'
import { cladeSheet, flipClade, moveCladeLabel, removeLivingPart, splitClade } from '../../src/biology/living-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

export function CladeControls(props: ScienceProps<CladogramMark>) {
  const { mark: m, base, update, dataTab, focusPart, selectPart } = props
  const { sites, tips, fs, stem, labelGap, horizontal } = cladeLayout(m),
    { num, text, change, choose } = controls(props)
  const q = sites.find((s) => 'node:' + s.key === focusPart),
    key = q ? 'node:' + q.key : 'diagram'
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  for (const s of sites)
    options.push([
      'node:' + s.key,
      typeof s.value === 'string' ? s.from + 1 + ' · ' + s.value : tr('분기 {0}–{1}', (s.from + 1), (s.to + 1)),
    ])
  const split = () => selectPart('node:' + (q?.key ?? '') + '1', splitClade(m, q?.key ?? ''))
  const target = q ?? sites[0]
  const addChild = () => {
    if (typeof target.value === 'string') return
    selectPart('node:' + cladeKey([...target.path, target.value.length]), splitClade(m, target.key, true))
  }
  if (dataTab)
    return (
      <>
        <Spreadsheet title={horizontal ? tr('위에서부터 말단 이름') : tr('왼쪽부터 말단 이름')} sheet={cladeSheet(m, base)} update={update} />
        <div className="science-row">
          <button onClick={split}>
            <Plus />{tr('새 갈래')}
          </button>
        </div>
      </>
    )
  return (
    <>
      <Section name={tr('계통수')}>
        {choose(['layout'], tr('가지 배치'), {diagonal: tr('대각선 · 위쪽'), horizontal: tr('직각 · 오른쪽')})}
        <Pick label={tr('편집 대상')} value={key} change={(v) => selectPart(v)} options={options} />
        {q && typeof q.value === 'string' && (
          <>
            {text(['tree', ...q.path], tr('말단 이름'))}
            <Pick
              label={tr('이름 순서')}
              value={String(q.from)}
              options={tips.map((t, i) => [String(i), i + 1 + ' · ' + t.value])}
              change={(v) => selectPart('node:' + tips[+v].key, moveCladeLabel(m, q.from, +v))}
            />
          </>
        )}
        <p className="science-help">
          {tr('분기점을 누르면 그 아래 갈래가 역순으로 바뀝니다. 말단 이름을 끌면 가지 모양을 유지한 채 순서만 바뀝니다.')}
        </p>
        <div className="science-row">
          <button onClick={split}>
            <Plus />{tr('새 갈래')}
          </button>
          {typeof target.value !== 'string' && (
            <button onClick={addChild}>
              <Plus />{tr('같은 분기점에 추가')}
            </button>
          )}
          {q && typeof q.value !== 'string' && (
            <button onClick={() => change(flipClade(m, q.key))}>
              <ArrowLeftRight />
              {horizontal ? tr('상하 교환') : tr('좌우 교환')}
            </button>
          )}
          {q?.key && (
            <button
              className="remove"
              disabled={removeLivingPart(m, key) === m}
              onClick={() => selectPart('diagram', removeLivingPart(m, key))}
            >
              <Trash2 />
              {tr('갈래 삭제')}
            </button>
          )}
        </div>
      </Section>
      <Section name={tr('분기와 뿌리')}>
        {num(['width'], tr('가로 길이'), m.width, 1, 1200)}
        {num(['height'], tr('분기 높이'), m.height, 1, 860)}
        {num(['stem'], tr('뿌리 길이'), stem, 0, 420)}
        {num(['strokeWidth'], tr('선 굵기'), 1.3, 0.05, 15, 0.05)}
        {num(['fontSize'], tr('글자 크기'), fs, 0.1, 120)}
        {num(['labelGap'], tr('말단 이름 간격'), labelGap, -80, 150)}
        {num(['x'], tr('시작 X'))}
        {num(['y'], tr('시작 Y'))}
      </Section>
    </>
  )
}
