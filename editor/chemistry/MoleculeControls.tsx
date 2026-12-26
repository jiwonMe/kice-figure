import { t as tr } from '../../src/i18n/index'
import { Toggle } from '../properties/DialFields'
import { Plus, Trash2 } from 'lucide-react'
import type { BondOrder, MoleculeMark } from '../../src/chemistry/chemistry-types'
import { asAtom, asBranch, moleculePanels, pairSides, structureLayout } from '../../src/chemistry/chemistry-geometry'
import {
  atomAt,
  bondedSide,
  bondOrder,
  editAtom,
  formula,
  insertAtom,
  moleculeKey,
  moleculePart,
  removeMoleculePart,
  setBranch,
  setOrder,
  togglePair,
  type MoleculeSelection,
} from '../../src/chemistry/molecule-edit'
import { scienceSheet } from '../../src/science-edit'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { InspectorText, Numeric, Section } from '../properties/PropertyControls'
import { Order, IonFields } from './ChemistryFields'
import { Spreadsheet } from '../charts/Spreadsheet'

type Props = ScienceProps<MoleculeMark>
const sideName = { above: tr('위'), below: tr('아래'), left: tr('왼쪽'), right: tr('오른쪽') }
function Data({ mark, base, update }: Props) {
  return (
    <>
      {moleculePanels(mark).map(({ structure: s }, panel) => {
        const rows = s.chain.map((node, i) => {
          const { symbol, above, below } = asAtom(node)
          return {
            symbol,
            above: above ? asBranch(above).symbol : '',
            below: below ? asBranch(below).symbol : '',
            order: i + 1 < s.chain.length ? bondOrder(s, i) : undefined,
          }
        })
        const sheet = scienceSheet(rows, base, [
          { key: 'symbol', name: tr('원자') },
          { key: 'above', name: tr('위'), optional: true },
          { key: 'below', name: tr('아래'), optional: true },
          { key: 'order', name: tr('오른쪽 결합'), numeric: true, optional: true },
        ])
        return (
          <Spreadsheet
            key={panel}
            title={tr('분자 {0}', (panel + 1))}
            update={update}
            sheet={{
              ...sheet,
              write: (at, matrix) => {
                const values = sheet.write(at, matrix)[0][1] as typeof rows
                const next = structuredClone(mark)
                const t = formula(next, panel)
                values.forEach(({ symbol, above, below, order }, i) => {
                  if (!symbol.trim()) throw Error(tr('원소 기호를 입력하세요.'))
                  if (i === values.length - 1 && order !== undefined)
                    throw Error(tr('마지막 원자의 오른쪽에는 결합이 없습니다.'))
                  if (order !== undefined && ![1, 2, 3].includes(order))
                    throw Error(tr('결합 차수는 1, 2, 3 중 하나입니다.'))
                  const node = asAtom(t.chain[i])
                  node.symbol = symbol
                  for (const key of ['above', 'below'] as const) {
                    const value = key === 'above' ? above : below
                    const old = node[key]
                    if (!value?.trim()) delete node[key]
                    else node[key] = old ? { ...asBranch(old), symbol: value } : value
                  }
                  t.chain[i] = node
                })
                t.orders = values.slice(0, -1).map((v) => v.order ?? 1) as BondOrder[]
                return [[base, next]]
              },
            }}
          />
        )
      })}
    </>
  )
}
export function MoleculeControls(props: Props) {
  const { mark, focusPart, selectPart, dataTab, base, update } = props
  if (dataTab) return <Data {...props} />
  const fields = controls(props)
  const { num, set, clear, change } = fields
  const panels = moleculePanels(mark)
  const sel: MoleculeSelection = moleculePart(mark, focusPart ?? '') ?? { kind: 'atom', panel: 0, i: 0 }
  const { panel, i, branch } = sel,
    key = moleculeKey(sel)
  const s = panels[panel].structure
  const p = 'structures' in mark ? ['structures', panel] : []
  const { fontSize: fs, rowSpacing, distance } = structureLayout(mark, s)
  const atom = atomAt(mark, sel)
  const name = atom.symbol + (branch ? ' ' + sideName[branch] : '')
  const options: [string, string][] = []
  panels.forEach(({ structure }, n) => {
    const { atoms, bonds } = structureLayout(mark, structure)
    const prefix = panels.length === 1 ? '' : n + 1 + ' · '
    for (const a of atoms)
      options.push([
        moleculeKey({ ...a, kind: 'atom', panel: n }),
        prefix + (a.i + 1) + ' ' + a.symbol + (a.branch ? ' ' + sideName[a.branch] : ''),
      ])
    for (const b of bonds)
      options.push([
        moleculeKey({ ...b, kind: 'bond', panel: n }),
        tr('{0}{1} {2}–{3}{4} 결합', prefix, (b.i + 1), b.a.symbol, b.b.symbol, (b.branch ? ' ' + sideName[b.branch] : '')),
      ])
  })
  const patch = (delta: Parameters<typeof editAtom>[2]) =>
    update([[base, editAtom(mark, sel, delta)]], JSON.stringify([base, key, Object.keys(delta)]))
  function addAtom(at: number) {
    selectPart(moleculeKey({ panel, i: at, kind: 'atom' }), insertAtom(mark, panel, at))
  }
  function addPanel() {
    const next = appendMoleculePanel(mark)
    selectPart(moleculeKey({ panel: panels.length, i: 0, kind: 'atom' }), next)
  }
  const b = branch ? asBranch(asAtom(s.chain[i])[branch]!) : undefined
  return (
    <>
      <Section name={tr('분자 구조')}>
        <Pick label={tr('편집 대상')} options={options} value={key} change={(v) => selectPart(v)} />
        <Toggle
          label={tr('루이스 전자점식')}
          checked={!!mark.lewis}
          onChange={(v) => (v ? set(['lewis'], {}) : clear(['lewis']))}
        />
        <p className="science-help">
          {tr('결합선을 누르면 차수가 바뀝니다. 원자를 선택한 뒤 {0}', mark.lewis ? tr('점 두 개를 눌러 비공유 전자쌍을 넣거나 뺍니다.') : tr('＋를 끌어 가지를 추가하세요.'))}
        </p>
      </Section>
      {sel.kind === 'atom' ? (
        <Section name={tr('원자 {0} · {1}', (i + 1), name)}>
          <InspectorText
            key={key}
            name={tr('원소 기호')}
            value={atom.symbol}
            change={(v) => {
              if (v.trim()) patch({ symbol: v })
            }}
          />
          {b && (
            <>
              <Numeric
                name={tr('수평 이동')}
                value={b.dx ?? 0}
                bounds={[-250, 250, 0.1]}
                change={(dx) => patch({ dx })}
              />
              <Numeric
                name={tr('가지 높이')}
                value={b.distance ?? rowSpacing}
                bounds={[1, 250, 0.1]}
                change={(distance) => patch({ distance })}
              />
              <Order value={b.order} onChange={(order) => patch({ order })} />
            </>
          )}
          {!branch && (
            <div className="science-row">
              {(['above', 'below'] as const).map((side) => {
                const exists = asAtom(s.chain[i])[side]
                return (
                  <button
                    key={side}
                    onClick={() =>
                      selectPart(
                        moleculeKey({ ...sel, branch: side }),
                        exists ? undefined : setBranch(mark, panel, i, side, 'H'),
                      )
                    }
                  >
                    {!exists && <Plus />}
                    {tr('{0} 가지{1}', sideName[side], exists ? tr(' 선택') : tr(' 추가'))}
                  </button>
                )
              })}
            </div>
          )}
          {mark.lewis && (
            <>
              <span className="science-help">{tr('비공유 전자쌍')}</span>
              <div className="science-row">
                {pairSides.map((side) => {
                  const pressed = !!atom.lonePairs?.includes(side)
                  return (
                    <button
                      key={side}
                      aria-pressed={pressed}
                      disabled={!pressed && bondedSide(s, i, branch, side)}
                      onClick={() => change(togglePair(mark, sel, side))}
                    >
                      {sideName[side]}
                    </button>
                  )
                })}
              </div>
            </>
          )}
          <div className="science-row">
            {!branch && (
              <>
                <button onClick={() => addAtom(i)}>
                  <Plus />
                  {tr('왼쪽')}
                </button>
                <button onClick={() => addAtom(i + 1)}>
                  <Plus />
                  {tr('오른쪽')}
                </button>
              </>
            )}
            <button
              className="remove"
              disabled={!branch && s.chain.length === 1}
              onClick={() => selectPart('', removeMoleculePart(mark, key))}
            >
              <Trash2 />
              {tr('{0} 삭제', branch ? tr('가지') : tr('원자'))}
            </button>
          </div>
        </Section>
      ) : (
        <Section name={tr('결합 차수')}>
          <Order value={bondOrder(s, i, branch)} onChange={(n) => change(setOrder(mark, sel, n))} />
          <div className="science-row">
            <button onClick={() => selectPart(moleculeKey({ i, panel, kind: 'atom' }))}>
              {tr('{0} 원자', asAtom(s.chain[i]).symbol)}
            </button>
            <button
              onClick={() => selectPart(moleculeKey({ i: branch ? i : i + 1, panel, kind: 'atom', branch }))}
            >
              {tr('{0} 원자', branch ? atom.symbol : asAtom(s.chain[i + 1]).symbol)}
            </button>
          </div>
        </Section>
      )}
      <Section name={tr('분자 {0} · 배치', (panel + 1))}>
        {num(['spacing'], tr('원자 간격'), mark.spacing, 1, 250)}
        {num(['rowSpacing'], tr('세로 간격'), rowSpacing, 1, 250)}
        {num(['bondSpacing'], mark.lewis ? tr('전자쌍 간격') : tr('다중 결합 간격'), fs * 0.145, 0.1, 60)}
        {mark.lewis ? (
          <>
            {num(['lewis', 'dotRadius'], tr('전자 반지름'), fs * 0.075, 0.1, 24)}
            {num(['lewis', 'pairGap'], tr('쌍 안의 간격'), fs * 0.41, 0.1, 100)}
            {num(['lewis', 'distance'], tr('비공유쌍 거리'), distance, 1, 200)}
          </>
        ) : (
          <>
            {num(['strokeWidth'], tr('선 굵기'), 1.25, 0.1, 15)}
            {num(['bondGap'], tr('결합선 여백'), 1, -10, 40)}
          </>
        )}
        {num(['fontSize'], tr('글자 크기'), fs, 1, 200)}
        <InspectorText
          name={tr('설명')}
          value={s.caption?.text ?? ''}
          change={(v) => (v ? set([...p, 'caption', 'text'], v, true) : clear([...p, 'caption']))}
        />
        {s.caption && num([...p, 'caption', 'gap'], tr('설명 간격'), fs * 0.45, -50, 200)}
        <IonFields value={s.ion} p={[...p, 'ion']} fields={fields} size={fs} label={tr('이온 표시')} />
      </Section>
      <Section name={tr('분자 나란히 놓기')}>
        {'structures' in mark && (
          <>
            {num(['panelGap'], tr('분자 간격'), mark.spacing * 2.5, 0, 500)}
            <Toggle
              label={tr('(가), (나) 자동 표시')}
              checked={!!mark.captions}
              onChange={(v) => set(['captions'], v)}
            />
          </>
        )}
        <div className="science-row">
          <button onClick={addPanel}>
            <Plus />
            {tr('분자 추가')}
          </button>
          {'structures' in mark && (
            <button
              className="remove"
              disabled={panels.length <= 1}
              onClick={() =>
                selectPart('', { ...mark, structures: mark.structures.filter((_, n) => panel !== n) })
              }
            >
              <Trash2 />
              {tr('분자 삭제')}
            </button>
          )}
        </div>
      </Section>
      <Section name={tr('전체 위치')} open={false}>
        {num(['x'], tr('중심 X'))}
        {num(['y'], tr('중심 Y'))}
      </Section>
    </>
  )
}
function appendMoleculePanel(mark: MoleculeMark): MoleculeMark {
  const fresh = { chain: ['H', 'H'] }
  if ('structures' in mark) return { ...mark, structures: [...mark.structures, fresh] }
  const { chain, orders, ion, caption, ...layout } = mark
  return { ...layout, structures: [{ chain, orders, ion, caption }, fresh] }
}
