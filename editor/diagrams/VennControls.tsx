import { t as tr } from '../../src/i18n/index'
import { Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { SetDiagramMark } from '../../src/types'
import { encloseSets } from '../../src/diagrams/venn-universe'
import { regionAnchor } from '../../src/diagrams/set-diagram'
import { addRegion, addSet, removeVennPart, replaceSets, vennPart, vennSheet } from '../../src/diagrams/venn-edit'
import { Section, InspectorText } from '../properties/PropertyControls'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'

export function VennControls(props: ScienceProps<SetDiagramMark>) {
  const { mark: m, base, dataTab, focusPart, selectPart, update } = props
  const key = focusPart && vennPart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = vennPart(m, key)!
  const fields = controls(props),
    { num, set, text, clear, change, toggle } = fields
  const fs = m.fontSize ?? 20
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  m.sets.forEach((s, k) => options.push(['set:' + k, tr('{0} 집합', s.name)]))
  m.regions.forEach((r, k) => {
    options.push(['region:' + k, tr('{0} 영역', (r.members.join(' ∩ ') || tr('바깥')))])
    r.notes?.forEach((n, h) =>
      options.push(['note:' + k + ':' + h, '　' + (n.text.replaceAll('\n', ' ') || tr('빈 표기'))]),
    )
  })
  if (m.universe) options.push(['universe', tr('전체집합 테두리')])
  if (m.legend) options.push(['legend', tr('범례')])
  const apply = ({ key, next }: { key: string; next: SetDiagramMark }) => selectPart(key, next)
  const remove = (label: string, disabled = false) => (
    <div className="science-row">
      <button onClick={() => selectPart('diagram')}>{tr('전체 배치')}</button>
      <button
        className="remove"
        disabled={disabled}
        onClick={() => selectPart(kind === 'note' ? 'region:' + i : 'diagram', removeVennPart(m, key))}
      >
        <Trash2 />
        {label}
      </button>
    </div>
  )
  if (dataTab)
    return (
      <>
        <Spreadsheet title={tr('집합의 이름과 타원')} sheet={vennSheet(m, base)} update={update} />
        <p className="science-help">
          {tr('이름을 바꾸면 해당 영역도 함께 바뀝니다. 집합을 지우면 연결된 영역도 지워집니다.')}
        </p>
      </>
    )
  function layout() {
    return (
      <>
        <p className="science-help">
          {tr('원을 선택하고 테두리를 끌어 이동하세요. 반지름을 조절할 때 Shift를 누르면 비율을 유지합니다. 이름은 둘레를 따라 움직입니다.')}
        </p>
        <Toggle
          label={tr('집합 이름 표시')}
          checked={!!m.titles}
          onChange={(v) => (v ? set(['titles'], {}) : clear(['titles']))}
        />
        {m.titles && (
          <>
            {num(['titles', 'fontSize'], tr('이름 크기'), fs, 1, 120)}
            {num(['titles', 'padding'], tr('이름 여백'), 2, 0, 60)}
            {num(['titles', 'dy'], tr('이름 높이 보정'), 0, -100, 100)}
          </>
        )}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 100)}
        {num(['strokeWidth'], tr('테두리'), 1.2, 0, 12, 0.05)}
        {num(['labelPadding'], tr('대표 기호 여백'), 2, 0, 100)}
        {num(['hatchStep'], tr('빗금 간격'), 7, 0.1, 150)}
        {num(['hatchWidth'], tr('빗금 두께'), 1, 0, 12, 0.05)}
        {num(['x'], tr('전체 X'))}
        {num(['y'], tr('전체 Y'))}
        {!m.legend && (
          <div className="science-row">
            <button
              onClick={() =>
                selectPart('legend', {
                  ...m,
                  legend: {
                    x: Math.min(...m.sets.map((s) => s.x - s.rx)),
                    y: Math.max(...m.sets.map((s) => s.y + s.ry)) + fs * 1.5,
                    width: fs * 10,
                  },
                })
              }
            >
              <Plus />
              {tr('범례 추가')}
            </button>
          </div>
        )}
      </>
    )
  }
  function circle() {
    const s = m.sets[i],
      p = ['sets', i]
    const affected = m.regions.filter((q) => q.members.includes(s.name)).length
    return (
      <>
        <InspectorText
          name={tr('집합 이름')}
          value={s.name}
          change={(name) => {
            if (!name.trim() || m.sets.some((t, k) => k !== i && t.name === name)) return
            change(
              replaceSets(
                m,
                m.sets.map((t, k) => (k === i ? { ...s, name } : t)),
              ),
            )
          }}
        />
        {num([...p, 'x'], tr('중심 X'))}
        {num([...p, 'y'], tr('중심 Y'))}
        {num([...p, 'rx'], tr('가로 반지름'), s.rx, 0.1, 900)}
        {num([...p, 'ry'], tr('세로 반지름'), s.ry, 0.1, 900)}
        {m.titles && num([...p, 'titleAngle'], tr('이름 각도'), 0, -360, 360)}
        <details className="science-detail">
          <summary>{tr('기본 빗금')}</summary>
          {num([...p, 'angle'], tr('빗금 기울기'), 45, -180, 180)}
          {num([...p, 'step'], tr('간격'), m.hatchStep ?? 7, 0.1, 150)}
          {num([...p, 'phase'], tr('시작 위치'), 0, -80, 80)}
        </details>
        {affected > 0 && <p className="science-help">{tr('이 집합을 삭제하면 연결된 영역 {0}개도 삭제됩니다.', affected)}</p>}
        {remove(tr('집합 삭제'), m.sets.length === 1)}
      </>
    )
  }
  function region() {
    const r = m.regions[i],
      p = ['regions', i],
      inside = regionAnchor(m.sets, r, m.universe)
    return (
      <>
        <div className="science-row">
          {m.sets.map((s) => {
            const active = r.members.includes(s.name)
            return (
              <button
                key={s.name}
                aria-pressed={active}
                disabled={active && r.members.length === 1 && !m.universe}
                onClick={() =>
                  set([...p, 'members'], active ? r.members.filter((t) => t !== s.name) : [...r.members, s.name])
                }
              >
                {s.name}
              </button>
            )
          })}
        </div>
        <p className="science-help">
          {!r.members.length
            ? tr('어느 집합에도 속하지 않는 영역입니다.')
            : inside
              ? tr('선택한 집합에만 속하는 영역입니다.')
              : tr('선택한 집합에만 속하는 영역이 없습니다. 타원을 옮기면 표기가 다시 나타납니다.')}
        </p>
        <InspectorText
          name={tr('대표 기호')}
          value={r.label ?? ''}
          change={(v) => (v ? set([...p, 'label'], v, true) : clear([...p, 'label']))}
        />
        {(r.notes ?? []).map((n, j) => (
          <div className="science-row" key={j}>
            <button onClick={() => selectPart('note:' + i + ':' + j)}>
              {j + 1} · {n.text || tr('빈 표기')}
            </button>
          </div>
        ))}
        <div className="science-row">
          <button
            onClick={() => {
              const next = structuredClone(m),
                notes = (next.regions[i].notes ??= [])
              notes.push({ text: '표기', dy: ((r.label ? 1 : 0) + notes.length) * fs * 1.4 })
              selectPart('note:' + i + ':' + (notes.length - 1), next)
            }}
          >
            <Plus />
            {tr('표기 추가')}
          </button>
        </div>
        <Pick
          label={tr('영역 무늬')}
          options={[
            ['empty', tr('없음')],
            ['sets', tr('집합별 빗금')],
            ['single', tr('한 방향')],
            ['cross', tr('교차')],
          ]}
          value={!r.angles ? 'sets' : !r.angles.length ? 'empty' : r.angles.length === 1 ? 'single' : 'cross'}
          change={(v) =>
            v === 'sets'
              ? clear([...p, 'angles'])
              : set([...p, 'angles'], v === 'empty' ? [] : v === 'single' ? [45] : [45, -45])
          }
        />
        {r.angles?.map((a, k) => num([...p, 'angles', k], tr('기울기 {0}', (k + 1)), a, -180, 180))}
        {num([...p, 'dx'], tr('표기 묶음 X'))}
        {num([...p, 'dy'], tr('표기 묶음 Y'))}
        {m.legend && (
          <InspectorText
            name={tr('범례 설명')}
            value={r.description ?? ''}
            change={(v) => (v ? set([...p, 'description'], v, true) : clear([...p, 'description']))}
          />
        )}
        {remove(tr('영역 삭제'))}
      </>
    )
  }
  function note() {
    const r = m.regions[i],
      n = r.notes![j],
      p = ['regions', i, 'notes', j]
    return (
      <>
        <div className="science-row">
          <button onClick={() => selectPart('region:' + i)}>{tr('{0} 영역', r.members.join(' ∩ ') || tr('바깥'))}</button>
        </div>
        <OffsetFields label={tr('영역 안 글자')} fields={fields} p={p} value={n} fs={fs} circle leader />
        {remove(tr('표기 삭제'))}
      </>
    )
  }
  function frame() {
    const b = m.universe!
    const outside = m.regions.findIndex((r) => !r.members.length)
    return (
      <>
        <p className="science-help">{tr('바깥을 클릭해 기호나 빗금을 넣습니다. 테두리를 끌면 위치가 바뀝니다.')}</p>
        <div className="science-row">
          <button onClick={() => change({ ...m, universe: { ...encloseSets(m), cornerRadius: b.cornerRadius } })}>
            {tr('집합에 맞추기')}
          </button>
          {outside >= 0 && <button onClick={() => selectPart('region:' + outside)}>{tr('바깥 영역 보기')}</button>}
        </div>
        {num(['universe', 'x'], tr('왼쪽 X'))}
        {num(['universe', 'y'], tr('위쪽 Y'))}
        {num(['universe', 'width'], tr('너비'), b.width, 1, 5000)}
        {num(['universe', 'height'], tr('높이'), b.height, 1, 5000)}
        {num(['universe', 'cornerRadius'], tr('모서리 반경'), 0, 0, Math.min(b.width, b.height) / 2)}
        {outside >= 0 && <p className="science-help">{tr('테두리를 없애려면 바깥 영역을 먼저 삭제하세요.')}</p>}
        {remove(tr('테두리 삭제'), outside >= 0)}
      </>
    )
  }
  function legend() {
    const size = m.legend?.fontSize ?? fs
    return (
      <>
        {toggle(['legend', 'hideTitle'], tr('제목 숨기기'))}
        {!m.legend?.hideTitle && text(['legend', 'title'], tr('제목'), tr('〈범 례〉'))}
        {toggle(['legend', 'membershipLabels'], tr('집합 이름으로 설명 생성'))}
        {num(['legend', 'x'], tr('왼쪽 X'))}
        {num(['legend', 'y'], tr('위쪽 Y'))}
        {num(['legend', 'width'], tr('너비'), size * 10, 1, 1400)}
        {num(['legend', 'fontSize'], tr('글자 크기'), size, 1, 120)}
        {num(['legend', 'rowHeight'], tr('행 간격'), size * 1.4, 1, 150)}
        {remove(tr('범례 삭제'))}
      </>
    )
  }
  return (
    <Section name={tr('벤 다이어그램')}>
      <Pick label={tr('편집 대상')} options={options} value={key} change={selectPart} />
      <div className="science-row">
        <button onClick={() => apply(addSet(m))}>
          <Plus />
          {tr('집합 추가')}
        </button>
        <button onClick={() => apply(addRegion(m, kind === 'set' ? i : 0))}>
          <Plus />
          {tr('영역 추가')}
        </button>
      </div>
      {kind === 'set'
        ? circle()
        : kind === 'region'
          ? region()
          : kind === 'note'
            ? note()
            : kind === 'universe'
              ? frame()
              : kind === 'legend'
                ? legend()
                : layout()}
    </Section>
  )
}
