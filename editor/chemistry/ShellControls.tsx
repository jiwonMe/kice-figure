import { t as tr } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2 } from 'lucide-react'
import type { ElectronShellMark, ElectronRing } from '../../src/chemistry/chemistry-types'
import { ringSlots, shellLayout } from '../../src/chemistry/chemistry-geometry'
import {
  appendShellAtom,
  fillRing,
  removeShellPart,
  resizeRing,
  setRing,
  setShells,
  shellPart,
  toggleSlot,
  turnRing,
} from '../../src/chemistry/shell-edit'
import { scienceSheet } from '../../src/science-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { InspectorText, Numeric, Section } from '../properties/PropertyControls'
import { Order, IonFields } from './ChemistryFields'
import { Spreadsheet } from '../charts/Spreadsheet'

type Props = ScienceProps<ElectronShellMark>
const ringName = (index: number) => tr('{0}번째 껍질', index + 1)
function Data({ mark, base, update }: Props) {
  const { positions } = shellLayout(mark)
  return (
    <>
      <p className="science-help">
        {tr('맨 위부터 시계 방향으로 1, 2, 3…입니다. 전자가 있는 자리 번호를 쉼표로 구분해 입력하세요.')}
      </p>
      {positions.map(({ atom, shells }, i) => {
        const rows = shells.map((ring, j) => {
          const { slots, occupied, phase } = ringSlots(ring)
          return { name: j + 1, slots, occupied: occupied.map((n) => n + 1).join(','), phase }
        })
        const sheet = scienceSheet(rows, base, [
          { key: 'name', name: tr('껍질'), locked: true },
          { key: 'slots', name: tr('자리 수'), numeric: true },
          { key: 'occupied', name: tr('전자 위치') },
          { key: 'phase', name: tr('회전각'), numeric: true },
        ])
        return (
          <Spreadsheet
            key={i}
            title={tr('원자 {0} {1}', (i + 1), (atom.label?.text ?? ''))}
            update={update}
            sheet={{
              ...sheet,
              write: (at, matrix) => {
                const values = sheet.write(at, matrix)[0][1] as typeof rows
                const next = values.map(({ slots, phase, occupied: text }, j): ElectronRing => {
                  if (slots === rows[j].slots && phase === rows[j].phase && text === rows[j].occupied)
                    return shells[j]
                  const occupied = text.trim() ? text.split(',').map((t) => Number(t) - 1) : []
                  if (!Number.isInteger(slots) || slots < 0 || slots > 256)
                    throw Error(tr('자리 수는 0에서 256 사이의 정수입니다.'))
                  if (
                    occupied.some((k) => !Number.isInteger(k) || k < 0 || k >= slots) ||
                    new Set(occupied).size !== occupied.length
                  )
                    throw Error(tr('범위 안의 각 자리에 전자를 하나씩 넣으세요.'))
                  return slots ? { slots, phase, occupied } : { count: 0, phase }
                })
                return [[base, setShells(mark, i, next)]]
              },
            }}
          />
        )
      })}
    </>
  )
}
export function ShellControls(props: Props) {
  const { mark, focusPart, selectPart, dataTab, base, update } = props
  if (dataTab) return <Data {...props} />
  const fields = controls(props)
  const { num, toggle, choose, set, clear } = fields
  const { positions, shared } = shellLayout(mark)
  const { radius: r, fontSize: fs = r * 0.96 } = mark
  const sel = shellPart(mark, focusPart ?? '')
  const i = sel?.i ?? 0
  const { atom, shells, gap } = positions[i]
  const j = sel?.kind === 'ring' || sel?.kind === 'slot' ? sel.j : shells.length - 1
  const ring = shells[j]
  const { slots, phase, occupied } = ringSlots(ring)
  const p = 'atoms' in mark ? ['atoms', i] : []
  const q = [...p, 'sharedBefore'],
    pair = shared.find((pair) => pair.i === i)
  const key = 'ring:' + i + ':' + j
  const edit = (next: ElectronRing, field?: string) =>
    update([[base, setRing(mark, i, j, next)]], field ? JSON.stringify([base, key, field]) : undefined)
  return (
    <>
      <Section name={tr('전자 배치')}>
        <Pick
          label={tr('원자')}
          value={String(i)}
          options={positions.map(({ atom, shells }, n) => [
            String(n),
            tr('{0} {1} · 전자 {2}개', n +
              1, (atom.label?.text ?? ''), shells.reduce<number>((v, s) => v + ringSlots(s).occupied.length, 0)),
          ])}
          change={(v) => selectPart('nucleus:' + v)}
        />
        <Pick
          label={tr('껍질')}
          value={String(j)}
          options={shells.map((s, n) => [String(n), tr('{0} · {1}개', ringName(n), ringSlots(s).occupied.length)])}
          change={(v) => selectPart('ring:' + i + ':' + v)}
        />
        <p className="science-help">
          {tr('원 둘레를 끌어 크기를 바꾸세요. 전자를 끌면 같은 껍질의 전자가 함께 돌고, 자리를 누르면 전자를 채우거나 뺍니다.')}
        </p>
        <Numeric
          name={tr('전자 수')}
          value={occupied.length}
          bounds={[0, Math.max(32, slots), 1]}
          change={(n) => edit(fillRing(ring, n), 'count')}
        />
        <Numeric
          name={tr('자리 수')}
          value={slots}
          bounds={[0, Math.max(32, slots), 1]}
          change={(n) => edit(resizeRing(ring, n), 'slots')}
        />
        <Numeric
          name={tr('회전각')}
          value={phase}
          bounds={[-180, 360, 0.5]}
          change={(n) => edit(turnRing(ring, n), 'phase')}
        />
        {slots > 0 && (
          <div className="science-row chemical-slots" aria-label={tr('전자 위치')} role="group">
            {Array.from({ length: slots }, (_, n) => (
              <button
                key={n}
                aria-pressed={occupied.includes(n)}
                aria-label={tr('{0}번 자리', n + 1)}
                onClick={() =>
                  selectPart('slot:' + i + ':' + j + ':' + n, setRing(mark, i, j, toggleSlot(ring, n)))
                }
              >
                {n + 1}
              </button>
            ))}
          </div>
        )}
        <div className="science-row">
          <button
            onClick={() =>
              selectPart(
                'ring:' + i + ':' + shells.length,
                setShells(mark, i, [...shells, { slots: 8, occupied: [0] }]),
              )
            }
          >
            <Plus />
            {tr('껍질 추가')}
          </button>
          <button
            className="remove"
            disabled={shells.length === 1}
            onClick={() => selectPart('nucleus:' + i, removeShellPart(mark, key))}
          >
            <Trash2 />
            {tr('껍질 삭제')}
          </button>
        </div>
      </Section>
      <Section name={tr('원자 {0}', (i + 1))}>
        <InspectorText
          name={tr('이름')}
          value={atom.label?.text ?? ''}
          change={(v) => (v ? set([...p, 'label', 'text'], v, true) : clear([...p, 'label']))}
        />
        {num([...p, 'charge'], tr('전하'), 0, -8, 8, 1)}
        {atom.label && (
          <>
            {toggle([...p, 'label', 'charge'], tr('이름에 전하 표시'), true)}
            {num(
              [...p, 'label', 'gap'],
              tr('이름 간격'),
              mark.labelGap ?? (atom.label.fontSize ?? mark.labelSize ?? fs) * 0.85,
              -30,
              200,
            )}
          </>
        )}
        {i > 0 && (
          <>
            {num(
              [...p, 'gapBefore'],
              tr('앞 껍질과 간격'),
              gap,
              -positions[i - 1].outer - positions[i].outer + 1,
              300,
            )}
            <Toggle
              label={tr('앞 원자와 전자 공유')}
              checked={!!atom.sharedBefore}
              onChange={(v) => (v ? set(q, { order: 1 }) : clear(q))}
            />
            {atom.sharedBefore && pair && (
              <>
                <Order value={atom.sharedBefore.order} onChange={(v) => set([...q, 'order'], v)} />
                <Toggle
                  label={tr('껍질 교점에 맞춤')}
                  checked={atom.sharedBefore.separation === undefined}
                  onChange={(v) => (v ? clear([...q, 'separation']) : set([...q, 'separation'], pair.height))}
                />
                {atom.sharedBefore.separation !== undefined &&
                  num([...q, 'separation'], tr('두 전자 사이'), pair.height, 1, 300)}
                {atom.sharedBefore.order > 1 && num([...q, 'gap'], tr('전자쌍 사이'), pair.step, 0.1, 80)}
              </>
            )}
          </>
        )}
        <div className="science-row">
          <button onClick={() => selectPart('nucleus:' + positions.length, appendShellAtom(mark))}>
            <Plus />
            {tr('원자 추가')}
          </button>
          <button
            className="remove"
            disabled={positions.length === 1}
            onClick={() => selectPart('', removeShellPart(mark, 'nucleus:' + i))}
          >
            <Trash2 />
            {tr('원자 삭제')}
          </button>
        </div>
      </Section>
      <Section name={tr('모형과 표기')}>
        {num(['radius'], tr('첫 껍질 반지름'), r, 1, 250)}
        {num(['pitch'], tr('껍질 간격'), r, 1, 200)}
        {num(['electronRadius'], tr('전자 반지름'), r * 0.15, 0.1, 40)}
        {num(['nucleusRadius'], tr('원자핵 반지름'), r * 0.32, 0.1, 120)}
        {choose(['nucleus'], tr('원자핵'), { sphere: tr('입체'), disk: tr('원판') })}
        {num(['strokeWidth'], tr('선 굵기'), 1.25, 0.1, 10)}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 160)}
        <Pick
          label={tr('원자 괄호')}
          value={String(mark.brackets ?? 'auto')}
          options={[
            ['auto', tr('이온에만 표시')],
            ['true', tr('항상 표시')],
            ['false', tr('숨기기')],
          ]}
          change={(v) => (v === 'auto' ? clear(['brackets']) : set(['brackets'], v === 'true'))}
        />
        {num(['bracketGap'], tr('괄호 여백'), r * 0.45, -40, 120)}
        {'atoms' in mark && (
          <>
            {num(['atomGap'], tr('기본 원자 간격'), r * 2.5, -50, 450)}
            <IonFields value={mark.enclosure} p={['enclosure']} size={fs} fields={fields} label={tr('전체 이온 표시')} />
          </>
        )}
      </Section>
      <Section name={tr('전체 위치')} open={false}>
        {num(['x'], tr('중심 X'))}
        {num(['y'], tr('중심 Y'))}
      </Section>
    </>
  )
}
