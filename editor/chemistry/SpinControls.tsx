import { localizedSheet } from '../physics/localized-sheet'
import { t as tr } from '../../src/i18n/index'
import { Plus, Trash2 } from 'lucide-react'
import type { OrbitalBoxesMark } from '../../src/chemistry/spin-types'
import { spinLayout } from '../../src/chemistry/spin-geometry'
import { spinPart, removeSpinPart, spinSheet, flipSpin } from '../../src/chemistry/spin-edit'
import { Pick, controls, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Section } from '../properties/PropertyControls'
import { Spreadsheet } from '../charts/Spreadsheet'

export function SpinControls(props: ScienceProps<OrbitalBoxesMark>) {
  const { mark: m, base, focusPart, selectPart, dataTab, update } = props
  const f = controls(props),
    { set, num } = f
  const { fs, sw, groups, head, tip, high, gap, spacing, h } = spinLayout(m)
  if (dataTab)
    return (
      <>
        <Spreadsheet title={tr('스핀 방향')} sheet={localizedSheet(spinSheet(m, base))} update={update} />
        <p className="science-help">
          {tr('한 셀은 오비탈 한 칸입니다. ↑↓ 또는 +− 순으로 입력합니다. 빈 칸은 비워 두세요.')}
        </p>
      </>
    )
  const key = focusPart && spinPart(m, focusPart) ? focusPart : 'diagram'
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  for (const g of groups) {
    options.push(['group:' + g.i, tr('{0}묶음 · {1}', g.i + 1, (g.g.label?.text ?? tr('오비탈')))])
    for (const t of g.boxes) {
      options.push(['box:' + g.i + ':' + t.j, tr('　{0}칸 · {1}', (t.j + 1), (t.value || tr('비어 있음')))])
      for (const u of t.spins)
        options.push(['spin:' + g.i + ':' + t.j + ':' + u.k, tr('　　{0}번 스핀 {1}', (u.k + 1), u.s)])
    }
  }
  if (m.label) options.push(['label', tr('선택지 번호')])
  const { kind, i, j, k } = spinPart(m, key)!,
    g = groups[i].g,
    p = ['groups', i],
    value = g.boxes[j],
    box = [...p, 'boxes', j]
  const overall = kind === 'diagram' || kind === 'label'
  const remove = () => selectPart(kind === 'spin' ? 'box:' + i + ':' + j : 'diagram', removeSpinPart(m, key))
  const count = g.boxes.reduce((sum, b) => sum + b.length, 0)
  const label = (
    <OffsetFields label={tr('선택지 번호')} fields={f} p={['label']} value={m.label} fs={fs} dx={-fs * 1.34} circle />
  )
  return (
    <Section name={tr('오비탈과 스핀')}>
      <Pick label={tr('편집 대상')} value={key} options={options} change={selectPart} />
      <p className="science-help">
        {tr('화살표를 클릭하면 방향이 바뀝니다. 다른 칸으로 끌면 그 칸에 옮겨집니다. 오답 예시도 편집할 수 있습니다.')}
      </p>
      {overall ? (
        <>
          {label}
          {num(['width'], tr('칸 너비'), m.width, 1, 500)}
          {num(['height'], tr('칸 높이'), h, 1, 500)}
          {num(['gap'], tr('묶음 간격'), gap, 0, 300)}
          {num(['spinHeight'], tr('스핀 길이'), high, 0.1, h)}
          {num(['spacing'], tr('스핀 간격'), spacing, 0.1, m.width)}
          {num(['headSize'], tr('화살촉 길이'), head, 0.1, 80)}
          {num(['headWidth'], tr('화살촉 너비'), tip, 0.1, 80)}
          {num(['spinWidth'], tr('화살표 두께'), sw * 1.28, 0.1, 12, 0.05)}
          {num(['strokeWidth'], tr('테두리'), sw, 0.1, 12, 0.05)}
          {num(['fontSize'], tr('글자 크기'), fs, 1, 120)}
          {num(['x'], tr('왼쪽 X'))}
          {num(['y'], tr('중심 Y'))}
        </>
      ) : (
        <>
          <p className="science-help">
            {tr('{0}묶음 · {1}칸 · 전자 {2}개', i + 1, g.boxes.length, count)}
          </p>
          {kind === 'spin' ? (
            <div className="science-row">
              <button onClick={() => set(box, flipSpin(m, i, j, k))}>{tr('{0} 방향 반전', value[k])}</button>
              <button onClick={() => selectPart('box:' + i + ':' + j)}>{tr('칸 편집')}</button>
            </div>
          ) : kind === 'box' ? (
            <>
              <div className="science-row">
                {['', '↑', '↓', '↑↓', '↓↑'].map((s) => (
                  <button key={s} aria-pressed={s === value} onClick={() => set(box, s)}>
                    {s || tr('비우기')}
                  </button>
                ))}
              </div>
              <div className="science-row">
                {['↑', '↓'].map((s) => (
                  <button key={s} disabled={value.length >= 8} onClick={() => set(box, value + s)}>
                    <Plus />
                    {tr('{0} 추가', s)}
                  </button>
                ))}
                <button onClick={() => selectPart('group:' + i)}>{tr('묶음 편집')}</button>
              </div>
            </>
          ) : (
            <>
              <OffsetFields
                label={tr('오비탈 이름')}
                p={[...p, 'label']}
                fields={f}
                value={g.label}
                fs={fs}
                dy={-h / 2 - fs * 0.74}
              />
              {i > 0 && num([...p, 'gapBefore'], tr('앞 간격'), gap, 0, 300)}
              <div className="science-row">
                {g.boxes.map((v, n) => (
                  <button key={n} onClick={() => selectPart('box:' + i + ':' + n)}>
                    {v || tr('빈 칸')}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="science-row">
            <button onClick={() => set([...p, 'boxes'], [...g.boxes, ''])}>
              <Plus />{tr('칸 추가')}
            </button>
            <button
              disabled={m.groups.length === 1 && (kind === 'group' || (kind === 'box' && g.boxes.length === 1))}
              className="remove"
              onClick={remove}
            >
              <Trash2 />
              {tr('{0} 삭제', kind === 'spin' ? tr('스핀') : kind === 'box' ? tr('칸') : tr('묶음'))}
            </button>
            <button onClick={() => selectPart('diagram')}>{tr('전체 배치')}</button>
          </div>
        </>
      )}
      <div className="science-row">
        {[1, 3, 5, 7].map((n, i) => (
          <button
            key={n}
            onClick={() => {
              const group = { label: { text: ['s', 'p', 'd', 'f'][i] }, boxes: Array<string>(n).fill('') }
              selectPart('group:' + m.groups.length, { ...m, groups: [...m.groups, group] })
            }}
          >
            <Plus />
            {tr('{0} {1}칸', ['s', 'p', 'd', 'f'][i], n)}
          </button>
        ))}
      </div>
    </Section>
  )
}
