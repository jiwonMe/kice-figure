import { t as tr } from '../../src/i18n/index'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { Toggle } from '../properties/DialFields'
import type { ChromosomeSetMark } from '../../src/biology/chromosome-types'
import type { OffsetLabel } from '../../src/graphics/diagram-label'
import { chromosomeLayout } from '../../src/biology/chromosome-geometry'
import { directionOf, offsetPoint } from '../../src/graphics/diagram-vector'
import {
  addChromosome,
  appendArmOrLocus,
  chromosomePart,
  chromosomeSheet,
  removeChromosomePart,
} from '../../src/biology/chromosome-edit'
import type { Path } from '../model'
import { controls, Pick, type ScienceProps } from '../properties/ScienceFields'
import { Numeric, Section } from '../properties/PropertyControls'
import { OffsetFields } from '../properties/OffsetFields'
import { Spreadsheet } from '../charts/Spreadsheet'

export function ChromosomeControls(props: ScienceProps<ChromosomeSetMark>) {
  const { mark: m, base, update, focusPart, selectPart, dataTab } = props,
    fields = controls(props)
  const { num, set, clear, optional, text } = fields,
    { items, fs, cell, poles } = chromosomeLayout(m)
  const key = focusPart && chromosomePart(m, focusPart) ? focusPart : 'diagram'
  const { kind, i, j } = chromosomePart(m, key)!
  const item = items[i],
    q = item.spec,
    p = ['chromosomes', i],
    parent = 'chromosomes:' + q.id
  const options: [string, string][] = [['diagram', tr('전체 배치')]]
  if (cell) options.push(['cell', tr('세포막')])
  if (m.spindle) options.push(['spindle', tr('방추사')])
  for (const [n, c] of m.chromosomes.entries()) {
    options.push(['chromosomes:' + c.id, c.id + (c.kind === 'arms' ? tr(' 염색체') : tr(' 염색체 쌍'))])
    if (c.kind === 'arms')
      c.arms.forEach((_, k) => options.push(['arms:' + n + ':' + k, tr('{0} · 팔 {1}', c.id, (k + 1))]))
    else c.loci?.forEach((_, k) => options.push(['loci:' + n + ':' + k, tr('{0} · 유전자좌 {1}', c.id, (k + 1))]))
  }
  for (const { key: side, fibers } of poles)
    for (const f of fibers) {
      options.push([
        'strand:' + side + ':' + f.i,
        tr('{0} · {1} 방추사', m.chromosomes[f.i].id, (side === 'left' ? tr('왼쪽') : tr('오른쪽'))),
      ])
    }
  const apply = ({ key, next }: { key: string; next: ChromosomeSetMark }) => selectPart(key, next)
  const add = (
    <Pick
      label={tr('염색체 추가')}
      value=""
      options={[
        ['', tr('모양 선택…')],
        ['x', tr('X형 · 네 팔')],
        ['v', tr('V형 · 두 팔')],
        ['pair', tr('나란한 한 쌍')],
      ]}
      change={(v) => v && apply(addChromosome(m, v as 'x' | 'v' | 'pair', i))}
    />
  )
  if (dataTab)
    return (
      <>
        {add}
        <Spreadsheet sheet={chromosomeSheet(m, base)} title={tr('염색체 배치')} update={update} />
        <p className="science-help">
          {tr('세포 중심을 기준으로 동원체 위치와 회전을 입력합니다. 팔과 표기도 함께 이동합니다.')}
        </p>
      </>
    )
  function remove(label: string, disabled = false, to = 'diagram') {
    return (
      <div className="science-row">
        <button onClick={() => selectPart(to)}>
          {to === 'diagram' ? tr('전체 배치') : to === 'spindle' ? tr('방추사 편집') : tr('염색체 편집')}
        </button>
        <button
          className="remove"
          disabled={disabled}
          onClick={() => selectPart(to, removeChromosomePart(m, key))}
        >
          <Trash2 />
          {tr('{0} 삭제', label)}
        </button>
      </div>
    )
  }
  function label(path: Path, name: string, value?: OffsetLabel, x = 0, y = 0) {
    return <OffsetFields fields={fields} p={path} value={value} label={name} fs={fs} dx={x} dy={y} circle leader />
  }
  const rx = cell?.rx ?? 6 * fs
  function layout() {
    return (
      <>
        <p className="science-help">
          {tr('염색체를 선택해 동원체를 옮기거나 회전하세요. 팔 끝을 선택하면 굽힘을, 띠를 끌면 유전자 위치를 조절할 수 있습니다.')}
        </p>
        <div className="science-row">
          <button onClick={() => selectPart('cell', cell ? undefined : { ...m, cell: { rx } })}>
            {cell ? tr('세포막 편집') : tr('세포막 추가')}
          </button>
          <button
            onClick={() =>
              selectPart(
                'spindle',
                m.spindle
                  ? undefined
                  : {
                      ...m,
                      spindle: { left: { x: -rx * 0.8, y: 0 }, right: { x: rx * 0.8, y: 0 } },
                      chromosomes: m.chromosomes.map((c) => ({ ...c, fibers: c.fibers ?? 'both' })),
                    },
              )
            }
          >
            {m.spindle ? tr('방추사 편집') : tr('방추사 추가')}
          </button>
        </div>
        {label(['label'], tr('아래 표기'), m.label, 0, fs * 0.76)}
        {num(['fontSize'], tr('글자 크기'), fs, 0.5, 120)}
        {num(['strokeWidth'], tr('기본 선 굵기'), 0.94, 0.1, 16)}
        {num(['x'], tr('중심 X'))}
        {num(['y'], tr('중심 Y'))}
      </>
    )
  }
  function object() {
    return (
      <>
        <div className="science-row">
          <button
            disabled={q.kind === 'arms' && q.arms.length === 4}
            onClick={() => apply(appendArmOrLocus(m, i))}
          >
            <Plus />
            {q.kind === 'arms' ? tr('팔 추가') : tr('유전자좌 추가')}
          </button>
          <button onClick={() => apply(addChromosome(m, 'copy', i))}>
            <Copy />
            {tr('복제')}
          </button>
        </div>
        {label([...p, 'label'], tr('이름'), q.label, 0, -item.extent - fs * 0.64)}
        {num([...p, 'x'], tr('동원체 X'), q.x, -1200, 1200)}
        {num([...p, 'y'], tr('동원체 Y'), q.y, -1200, 1200)}
        {num([...p, 'angle'], tr('회전'), 0, -360, 360)}
        {num(
          [...p, 'width'],
          tr('두께'),
          q.width,
          0.1,
          q.kind === 'pair' && q.centerRadius === undefined ? (Math.min(q.upper, q.lower) - 0.01) / 0.36 : 120,
        )}
        {num(
          [...p, 'centerRadius'],
          tr('동원체 반지름'),
          item.radius,
          0,
          q.kind === 'pair' ? Math.min(q.upper, q.lower) - 0.01 : 65,
        )}
        {q.kind === 'pair' ? (
          <>
            {num([...p, 'upper'], tr('위팔 길이'), q.upper, item.radius + 0.1, 300)}
            {num([...p, 'lower'], tr('아래팔 길이'), q.lower, item.radius + 0.1, 300)}
            <Toggle
              label={tr('염색분체 두 개')}
              checked={q.separation > 0}
              onChange={(v) => set([...p, 'separation'], v ? q.width * 1.2 : 0)}
            />
            {q.separation > 0 && num([...p, 'separation'], tr('염색분체 간격'), q.separation, 0.1, 300)}
          </>
        ) : (
          num([...p, 'neck'], tr('동원체 쪽 두께 비율'), 0.32, 0.01, 1, 0.01)
        )}
        {m.spindle && optional([...p, 'fibers'], tr('방추사 연결'), { left: tr('왼쪽'), right: tr('오른쪽'), both: tr('양쪽') })}
        {text([...p, 'fill'], tr('염색체 색'), 'white')}
        {text([...p, 'centerFill'], tr('동원체 색'), q.kind === 'arms' ? 'white' : '#aaa')}
        {num([...p, 'strokeWidth'], tr('선 굵기'), m.strokeWidth ?? 0.94, 0.1, 16)}
        {remove(tr('염색체'), items.length === 1)}
      </>
    )
  }
  function arm() {
    if (item.kind !== 'arms') return
    const a = item.arms[j],
      b = a.spec.band,
      k = [...p, 'arms', j],
      t = [...k, 'band']
    const origin = { x: 0, y: 0 },
      angle = directionOf(origin, a.spec)
    function polar(deg: number, length: number) {
      const { x, y } = offsetPoint(origin, deg, length)
      update(
        [
          [[...base, ...k, 'x'], +x.toFixed(4)],
          [[...base, ...k, 'y'], +y.toFixed(4)],
        ],
        'arm-' + key,
      )
    }
    return (
      <>
        <p className="science-help">
          {tr('팔 끝을 끌어 길이와 방향을, 옆의 곡선 손잡이로 굽힘을 정합니다. Shift를 누르면 15°씩 회전합니다.')}
        </p>
        <Numeric name={tr('팔 길이')} value={a.length} change={(n) => polar(angle, n)} bounds={[0.5, 300, 0.1]} />
        <Numeric name={tr('팔 방향')} value={angle} change={(deg) => polar(deg, a.length)} bounds={[-180, 180, 0.1]} />
        {num([...k, 'bend'], tr('굽힘'), 0, -150, 150)}
        {num([...k, 'width'], tr('끝 두께'), q.width, 0.1, 100)}
        <Toggle label={tr('유전자 띠')} checked={!!b} onChange={(v) => (v ? set(t, { at: 0.66 }) : clear(t))} />
        {b && (
          <>
            {label([...t, 'label'], tr('띠 표기'), b.label, 0, -fs * 0.68)}
            {num([...t, 'at'], tr('띠 위치'), b.at, 0, 1, 0.001)}
            {num([...t, 'width'], tr('띠 너비'), q.width * 0.44, 0.1, 100)}
            {text([...t, 'fill'], tr('띠 색'), 'black')}
          </>
        )}
        {remove(tr('팔'), item.arms.length <= 1, parent)}
      </>
    )
  }
  function locus() {
    if (item.kind !== 'pair') return
    const l = item.loci[j],
      k = [...p, 'loci', j]
    return (
      <>
        <p className="science-help">
          {tr('보라색 마름모를 끌면 양쪽 표기와 가로선이 함께 움직입니다. 동원체가 0이고 양 끝은 −1과 1입니다.')}
        </p>
        {num([...k, 'at'], tr('위치'), l.spec.at, -1, 1, 0.001)}
        {label([...k, 'left'], tr('왼쪽 표기'), l.spec.left, l.targets[0].dx)}
        {label([...k, 'right'], tr('오른쪽 표기'), l.spec.right, l.targets[1].dx)}
        {num([...k, 'width'], tr('선 굵기'), q.strokeWidth ?? m.strokeWidth ?? 0.94, 0.1, 25)}
        <Toggle
          label={tr('교차한 말단 구분')}
          checked={!!l.spec.tipFill}
          onChange={(v) => (v ? set([...k, 'tipFill'], '#afcaff') : clear([...k, 'tipFill']))}
        />
        {l.spec.tipFill && text([...k, 'tipFill'], tr('말단 색'), l.spec.tipFill)}
        {remove(tr('유전자좌'), false, parent)}
      </>
    )
  }
  function strand() {
    const side = j ? 'right' : 'left',
      k = [...p, 'strands', side]
    const c = poles[j].fibers.find((t) => t.i === i)!.line.curve
    return (
      <>
        <p className="science-help">
          {tr('방추사를 직접 끌어 휘거나 두 원형 접선을 움직여 곡선을 조절합니다. 양 끝은 방추극과 동원체에 연결됩니다.')}
        </p>
        {num([...k, 'out', 'x'], tr('방추극 접선 X'), c.out!.x)}
        {num([...k, 'out', 'y'], tr('방추극 접선 Y'), c.out!.y)}
        {num([...k, 'in', 'x'], tr('동원체 접선 X'), c.in!.x)}
        {num([...k, 'in', 'y'], tr('동원체 접선 Y'), c.in!.y)}
        <div className="science-row">
          <button disabled={!q.strands?.[side]} onClick={() => clear(k)}>
            {tr('자동 곡선 복원')}
          </button>
        </div>
        {remove(tr('방추사 한 가닥'), false, 'spindle')}
      </>
    )
  }
  const s = m.spindle
  return (
    <>
      <Section name={tr('염색체와 핵형')}>
        <Pick label={tr('편집할 부분')} options={options} value={key} change={(v) => selectPart(v)} />
        {add}
      </Section>
      <Section name={options.find((row) => row[0] === key)![1]} key={key}>
        {kind === 'diagram' ? (
          layout()
        ) : kind === 'chromosomes' ? (
          object()
        ) : kind === 'arms' ? (
          arm()
        ) : kind === 'loci' ? (
          locus()
        ) : kind === 'strand' ? (
          strand()
        ) : kind === 'cell' && cell ? (
          <>
            {num(['cell', 'rx'], tr('가로 반지름'), rx, 0.1, 1000)}
            {num(['cell', 'ry'], tr('세로 반지름'), cell.ry, 0.1, 1000)}
            {num(['cell', 'tension'], tr('세포막 곡률'), cell.tension, 0, 1, 0.001)}
            {num(['cell', 'angle'], tr('회전'), 0, -360, 360)}
            {num(['cell', 'strokeWidth'], tr('선 굵기'), 1.19, 0.1, 30)}
            {text(['cell', 'fill'], tr('채우기'), 'none')}
            {remove(tr('세포막'))}
          </>
        ) : (
          s && (
            <>
              <p className="science-help">
                {tr('양쪽 방추극을 끌면 동원체에 연결된 선이 따라옵니다. 각 염색체에서 연결할 극을 정할 수 있습니다.')}
              </p>
              {num(['spindle', 'curvature'], tr('휘어짐'), 0.53, -1, 2, 0.01)}
              {num(['spindle', 'strokeWidth'], tr('선 굵기'), 0.71, 0.1, 10)}
              {text(['spindle', 'stroke'], tr('선 색'), 'black')}
              {(['left', 'right'] as const).map((side) => {
                const k = ['spindle', side],
                  name = side === 'left' ? tr('왼쪽') : tr('오른쪽')
                return (
                  <div key={side}>
                    <Pick
                      label={tr('{0} 방추극', name)}
                      options={[
                        ['centrioles', tr('중심립')],
                        ['rays', tr('방사형')],
                        ['none', tr('표시 안 함')],
                      ]}
                      value={s[side].style ?? 'centrioles'}
                      change={(v) => set([...k, 'style'], v)}
                    />
                    {num([...k, 'size'], tr('{0} 크기', name), fs * 0.46, 0.1, 120)}
                    {num([...k, 'x'], name + ' X')}
                    {num([...k, 'y'], name + ' Y')}
                  </div>
                )
              })}
              {remove(tr('방추사'))}
            </>
          )
        )}
      </Section>
    </>
  )
}
